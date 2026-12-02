import { execFileSync } from 'node:child_process'

import { readMigrationFiles } from 'drizzle-orm/migrator'
import { expect, test } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { openDatabase } from './client.ts'
import { applyMigrations } from './migrations.ts'

async function existingDatabase() {
  const folder = await mkdtemp(join(tmpdir(), 'wtri-migration-'))
  const connection = await openDatabase(pathToFileURL(join(folder, 'fixture.sqlite')).href)
  const initial = readMigrationFiles({ migrationsFolder: fileURLToPath(new URL('../migrations', import.meta.url)) })[0]!
  await connection.client.batch([
    'CREATE TABLE __drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)',
    ...initial.sql,
    { sql: 'INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)', args: [initial.hash, initial.folderMillis] },
    "INSERT INTO appliances (id, name, power_kw, duration_mins, earliest_time, latest_time, created_at) VALUES ('a','Dryer',1,30,'00:00','24:00','2026-01-01T00:00:00+13:00')",
    "INSERT INTO plans VALUES ('p','2026-04-05','2026-04-04T12:00:00+13:00',0,'v0')",
    "INSERT INTO plan_slots VALUES ('p','a',7,8,10,20,'Original')",
    "INSERT INTO runs (id, appliance_id, planned_start, status) VALUES ('r1','a','2026-04-05T02:30:00.00+12:00','missed')",
  ], 'write')
  return { ...connection, cleanup: () => rm(folder, { recursive: true, force: true }) }
}

test('backfills DST slot timestamps and normalizes existing run keys', async () => {
  const { client, db, cleanup } = await existingDatabase()
  try {
    await applyMigrations(db)
    await applyMigrations(db)
    expect((await client.execute('SELECT deleted_at FROM appliances')).rows[0]?.deleted_at).toBeNull()
    expect((await client.execute('SELECT start_instant FROM plan_slots')).rows[0]?.start_instant).toBe('2026-04-05T02:30:00+12:00')
    expect((await client.execute('SELECT planned_start FROM runs')).rows[0]?.planned_start).toBe('2026-04-05T02:30:00+12:00')
    await expect(client.execute("INSERT INTO runs (id, appliance_id, planned_start, status) VALUES ('r2','a','2026-04-05T02:30:00+12:00','missed')")).rejects.toThrow(/UNIQUE/)
  } finally {
    client.close()
    await cleanup()
  }
})

test('rolls back a migration when normalized historical keys collide', async () => {
  const { client, db, cleanup } = await existingDatabase()
  try {
    await client.execute("INSERT INTO runs (id, appliance_id, planned_start, status) VALUES ('r2','a','2026-04-05T02:30:00+12:00','missed')")
    await expect(applyMigrations(db)).rejects.toThrow(/duplicate planned start/)
    expect((await client.execute('SELECT planned_start FROM runs ORDER BY id')).rows.map((row) => row.planned_start))
      .toEqual(['2026-04-05T02:30:00.00+12:00', '2026-04-05T02:30:00+12:00'])
    expect((await client.execute('PRAGMA table_info(appliances)')).rows.some((row) => row.name === 'deleted_at')).toBe(false)
  } finally {
    client.close()
    await cleanup()
  }
})

test('seed leaves an existing partial snapshot intact', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'wtri-existing-cache-'))
  const url = pathToFileURL(join(folder, 'fixture.sqlite')).href
  const { client, db } = await openDatabase(url)
  try {
    await applyMigrations(db)
    await client.execute("INSERT INTO price_points VALUES ('2026-01-15', 0, 7, 'fixture', '2026-01-14T12:00:00+13:00')")
    const seed = fileURLToPath(new URL('./seed.ts', import.meta.url))
    execFileSync(process.execPath, [seed], { env: { ...process.env, WHEN_TO_RUN_IT_DB_URL: url } })
    const result = await client.execute('SELECT price_cents_per_kwh FROM price_points')
    expect(result.rows.map((row) => row.price_cents_per_kwh)).toEqual([7])
  } finally {
    client.close()
    await rm(folder, { recursive: true, force: true })
  }
})
