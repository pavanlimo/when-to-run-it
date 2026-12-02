import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { applyMigrations, openDatabase } from '@when-to-run-it/db'
import { buildApp } from './app.ts'
import type { AppOptions } from './app.ts'
import { MockPriceProvider, MockWeatherProvider } from './providers/index.ts'

export async function testApp(options: Partial<Omit<AppOptions, 'db'>> = {}) {
  const folder = await mkdtemp(join(tmpdir(), 'wtri-api-'))
  const { client, db } = await openDatabase(pathToFileURL(join(folder, 'test.sqlite')).href)
  await applyMigrations(db)
  const app = buildApp({
    db, price: new MockPriceProvider(), weather: new MockWeatherProvider(),
    now: () => Date.parse('2026-01-14T00:00:00Z'), ...options,
  })
  return {
    app, db,
    async close() {
      await app.close()
      client.close()
      await rm(folder, { recursive: true, force: true })
    },
  }
}
