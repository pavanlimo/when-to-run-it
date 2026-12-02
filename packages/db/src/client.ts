import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import * as schema from '../schema.ts'

export async function openDatabase(databaseUrl = process.env.WHEN_TO_RUN_IT_DB_URL ?? new URL('../local.sqlite', import.meta.url).href) {
  const client = createClient({ url: databaseUrl })
  try {
    await client.execute('PRAGMA foreign_keys = ON')
    return { client, db: drizzle(client, { schema }) }
  } catch (error) {
    client.close()
    throw error
  }
}
