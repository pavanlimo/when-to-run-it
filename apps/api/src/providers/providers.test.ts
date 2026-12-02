import { expect, test, vi } from 'vitest'
import { EmiPriceProvider, MockPriceProvider, OpenMeteoWeatherProvider } from './index.ts'

const intervals = [
  { index: 5, start: '2026-04-05T02:30:00+13:00' },
  { index: 6, start: '2026-04-05T02:00:00+12:00' },
  { index: 7, start: '2026-04-05T02:30:00+12:00' },
]

test('mock prices are deterministic and use the supplied interval indices', async () => {
  const provider = new MockPriceProvider()
  const prices = await provider.getPrices(intervals)
  expect(prices).toEqual(await provider.getPrices(intervals))
  expect(prices).toEqual([5, 6, 7].map((intervalIndex) => ({ intervalIndex, priceCentsPerKwh: 18 })))
})

test('the EMI stub fails without attempting network access', async () => {
  await expect(new EmiPriceProvider().getPrices()).rejects.toThrow('EMI prices are not configured')
})

test('Open-Meteo maps distinct UTC hours across a repeated Auckland hour', async () => {
  const firstHour = Date.parse('2026-04-04T13:00:00Z') / 1000
  const fetchForecast = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
    hourly: {
      time: [firstHour, firstHour + 3600, firstHour + 7200],
      temperature_2m: [13, 12, 11],
      shortwave_radiation: [120, 100, 80],
    },
  }))
  const provider = new OpenMeteoWeatherProvider({ latitude: -36.85, longitude: 174.76 }, fetchForecast)

  expect(await provider.getWeather(intervals)).toEqual([
    { intervalIndex: 5, tempC: 13, irradianceWm2: 100 },
    { intervalIndex: 6, tempC: 12, irradianceWm2: 80 },
    { intervalIndex: 7, tempC: 12, irradianceWm2: 80 },
  ])
  const url = new URL(String(fetchForecast.mock.calls[0]?.[0]))
  expect(url.hostname).toBe('api.open-meteo.com')
  expect(url.searchParams.get('timezone')).toBe('UTC')
  expect(url.searchParams.get('timeformat')).toBe('unixtime')
  expect(url.searchParams.get('start_date')).toBe('2026-04-04')
})

test('Open-Meteo rejects an upstream HTTP error so orchestration can use the cache', async () => {
  const fetchForecast = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }))
  const provider = new OpenMeteoWeatherProvider({ latitude: -36.85, longitude: 174.76 }, fetchForecast)
  await expect(provider.getWeather(intervals)).rejects.toThrow('Open-Meteo returned HTTP 503')
})
