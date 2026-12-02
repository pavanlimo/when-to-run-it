import { fileURLToPath } from 'node:url'
import { migrate } from 'drizzle-orm/libsql/migrator'
import type { openDatabase } from './client.ts'

export async function applyMigrations(db: Awaited<ReturnType<typeof openDatabase>>['db']) {
  await migrate(db, {
    migrationsFolder: fileURLToPath(new URL('../migrations/', import.meta.url)),
  })
}
