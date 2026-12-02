import { openDatabase } from './client.ts'
import { applyMigrations } from './migrations.ts'

const { client, db } = await openDatabase()
try {
  await applyMigrations(db)
  console.log('SQLite migrations applied')
} finally {
  client.close()
}
