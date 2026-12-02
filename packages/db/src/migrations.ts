import { fileURLToPath } from 'node:url'
import { sql } from 'drizzle-orm'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { aucklandIntervals, compareAucklandInstants, normalizeAucklandTimestamp } from '@when-to-run-it/engine'
import type { openDatabase } from './client.ts'

type Database = Awaited<ReturnType<typeof openDatabase>>['db']
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]

async function backfillHistory(tx: Transaction) {
  await tx.run(sql`CREATE TEMP TABLE slot_start_backfill (
    plan_id TEXT NOT NULL, appliance_id TEXT NOT NULL, start_instant TEXT NOT NULL,
    PRIMARY KEY (plan_id, appliance_id)
  )`)
  const slots = await tx.all<{ plan_id: string; appliance_id: string; date: string; start_interval: number; end_interval: number }>(
    sql`SELECT s.plan_id, s.appliance_id, p.date, s.start_interval, s.end_interval
        FROM plan_slots s JOIN plans p ON p.id = s.plan_id`,
  )
  for (const row of slots) {
    const intervals = aucklandIntervals(row.date)
    const start = intervals[row.start_interval]?.start
    if (!start || !intervals[row.end_interval - 1]) throw new Error('Invalid historical plan slot interval')
    await tx.run(sql`INSERT INTO slot_start_backfill VALUES (${row.plan_id}, ${row.appliance_id}, ${start})`)
  }
  const runs = await tx.all<{ id: string; appliance_id: string; planned_start: string; actual_start: string | null; actual_end: string | null }>(
    sql`SELECT id, appliance_id, planned_start, actual_start, actual_end FROM runs`,
  )
  const keys = new Set<string>()
  for (const row of runs) {
    const planned = normalizeAucklandTimestamp(row.planned_start)
    const start = row.actual_start === null ? null : normalizeAucklandTimestamp(row.actual_start)
    const end = row.actual_end === null ? null : normalizeAucklandTimestamp(row.actual_end)
    if (!planned || start === undefined || end === undefined || (start && end && compareAucklandInstants(start, end) >= 0)) {
      throw new Error('Invalid historical run timestamp')
    }
    const key = JSON.stringify([row.appliance_id, planned])
    if (keys.has(key)) throw new Error('Historical runs have a duplicate planned start')
    keys.add(key)
    await tx.run(sql`UPDATE runs SET planned_start = ${planned}, actual_start = ${start}, actual_end = ${end} WHERE id = ${row.id}`)
  }
}

export async function applyMigrations(db: Database) {
  const migrations = readMigrationFiles({
    migrationsFolder: fileURLToPath(new URL('../migrations/', import.meta.url)),
  })
  await db.transaction(async (tx) => {
    await tx.run(sql`CREATE TABLE IF NOT EXISTS __drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)`)
    const [last] = await tx.all<{ created_at: number }>(sql`SELECT created_at FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 1`)
    for (const [index, migration] of migrations.entries()) {
      if (last && Number(last.created_at) >= migration.folderMillis) continue
      if (index === 1) await backfillHistory(tx)
      for (const statement of migration.sql) await tx.run(sql.raw(statement))
      await tx.run(sql`INSERT INTO __drizzle_migrations (hash, created_at) VALUES (${migration.hash}, ${migration.folderMillis})`)
    }
  })
}
