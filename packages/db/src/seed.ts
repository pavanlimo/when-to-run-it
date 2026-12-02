import { mockPricePoint, mockWeatherPoint } from '@when-to-run-it/shared/fixtures'
import { appliances, pricePoints, weatherPoints } from '../schema.ts'
import { openDatabase } from './client.ts'
import { applyMigrations } from './migrations.ts'

const date = '2026-01-15'
const timestamp = '2026-01-14T12:00:00+13:00'
const common = { createdAt: timestamp, earliestTime: '08:00', latestTime: '22:00' }
const applianceRows = [
  { ...common, id: 'seed-dishwasher', name: 'Dishwasher', powerKw: 1.2, durationMins: 90, sameCircuit: true },
  { ...common, id: 'seed-washer', name: 'Washing machine', powerKw: 0.7, durationMins: 60, sameCircuit: true },
  { ...common, id: 'seed-dryer', name: 'Clothes dryer', powerKw: 2.1, durationMins: 60, mustFinishBy: '19:00' },
]
const cache = { date, source: 'mock', fetchedAt: timestamp }
const prices = Array.from({ length: 48 }, (_, index) => ({ ...cache, ...mockPricePoint(index) }))
const weather = Array.from({ length: 48 }, (_, index) => ({ ...cache, ...mockWeatherPoint(index) }))

const { client, db } = await openDatabase()
try {
  await applyMigrations(db)
  await db.batch([
    db.insert(appliances).values(applianceRows).onConflictDoNothing(),
    db.insert(pricePoints).values(prices).onConflictDoNothing(),
    db.insert(weatherPoints).values(weather).onConflictDoNothing(),
  ])
  console.log(`Offline seed ready for ${date}`)
} finally {
  client.close()
}
