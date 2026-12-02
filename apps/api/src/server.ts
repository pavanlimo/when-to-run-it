import { applyMigrations, openDatabase } from '@when-to-run-it/db'
import { buildApp } from './app.ts'
import { MockPriceProvider, MockWeatherProvider, OpenMeteoWeatherProvider } from './providers/index.ts'

const { db, client } = await openDatabase()
try {
  await applyMigrations(db)
  const lat = process.env.WEATHER_LATITUDE || undefined
  const lon = process.env.WEATHER_LONGITUDE || undefined
  const latitude = Number(lat)
  const longitude = Number(lon)
  if ((lat !== undefined || lon !== undefined) && (!lat || !lon || !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180)) {
    throw new Error('Set both WEATHER_LATITUDE and WEATHER_LONGITUDE to valid coordinates')
  }
  const weather = lat && lon ? new OpenMeteoWeatherProvider({ latitude, longitude }) : new MockWeatherProvider()
  const app = buildApp({ db, price: new MockPriceProvider(), weather, now: Date.now })
  app.addHook('onClose', async () => client.close())
  const port = Number(process.env.PORT ?? 3000)
  const address = await app.listen({ port, host: '127.0.0.1' })
  console.log(`API listening at ${address}`)
} catch (error) {
  client.close()
  throw error
}
