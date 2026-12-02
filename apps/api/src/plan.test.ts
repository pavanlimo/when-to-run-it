import { appliances, plans, planSlots } from '@when-to-run-it/db'
import { afterEach, expect, test, vi } from 'vitest'
import { testApp } from './test-app.ts'
import { MockPriceProvider, MockWeatherProvider } from './providers/index.ts'

let fixture: Awaited<ReturnType<typeof testApp>> | undefined
afterEach(async () => { await fixture?.close(); fixture = undefined })

const date = '2026-01-15'
const getPlan = '/api/plan?date=' + date
const refresh = '/api/plan/refresh?date=' + date
const appliance = {
  id: 'a', name: 'Dryer', powerKw: 1, durationMins: 30, earliestTime: '00:00', latestTime: '00:30',
  createdAt: '2026-01-14T12:00:00+13:00',
}

test('retains usable same-date partial data, then protects complete snapshots and recovers', async () => {
  const prices = new MockPriceProvider()
  const getPrices = vi.fn(prices.getPrices.bind(prices))
  getPrices.mockResolvedValueOnce([{ intervalIndex: 0, priceCentsPerKwh: 4 }])
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementationOnce(prices.getPrices.bind(prices))
    .mockResolvedValueOnce([{ intervalIndex: 0, priceCentsPerKwh: 8 }])
  const weather = new MockWeatherProvider()
  const getWeather = vi.fn(weather.getWeather.bind(weather))
  fixture = await testApp({ price: { getPrices }, weather: { getWeather } })
  const { app, db } = fixture
  await db.insert(appliances).values(appliance)

  const first = await app.inject(getPlan)
  expect(first.statusCode).toBe(200)
  expect(first.json()).toMatchObject({ stale: true, slots: [{ costCents: 2 }], unschedulable: [] })
  expect((await app.inject(getPlan)).json()).toMatchObject({ stale: true })
  expect(getPrices).toHaveBeenCalledTimes(1)
  expect((await app.inject({ method: 'POST', url: refresh })).json()).toMatchObject({ stale: true, slots: [{ costCents: 2 }] })
  expect((await app.inject({ method: 'POST', url: refresh })).json()).toMatchObject({ stale: false, slots: [{ costCents: 9 }] })
  expect((await app.inject({ method: 'POST', url: refresh })).json()).toMatchObject({ stale: true, slots: [{ costCents: 9 }] })
  expect(getWeather).toHaveBeenCalledTimes(4)
  expect(await db.select().from(plans)).toHaveLength(5)
  expect((await db.select().from(planSlots)).map(({ costCents }) => costCents)).toEqual([2, 2, 2, 9, 9])
})

test('returns per-appliance reasons when providers fail and rejects invalid dates', async () => {
  const getPrices = vi.fn().mockRejectedValue(new Error('offline'))
  const getWeather = vi.fn().mockRejectedValue(new Error('offline'))
  fixture = await testApp({ price: { getPrices }, weather: { getWeather } })
  const { app, db } = fixture
  expect((await app.inject('/api/plan?date=2026-02-30')).statusCode).toBe(400)
  expect((await app.inject(getPlan)).json()).toMatchObject({ stale: true, slots: [], unschedulable: [] })
  await db.insert(appliances).values([appliance, { ...appliance, id: 'disabled', isActive: false }])
  expect((await app.inject(getPlan)).json()).toMatchObject({
    date, stale: true, slots: [], unschedulable: [{ applianceId: 'a', reason: 'price-missing' }],
  })
})

test('keeps the other date’s cache separate and reports weather missing with complete prices', async () => {
  const weather = new MockWeatherProvider()
  const getWeather = vi.fn(weather.getWeather.bind(weather))
    .mockResolvedValueOnce([{ intervalIndex: 0, tempC: 15, irradianceWm2: 0 }])
    .mockRejectedValueOnce(new Error('offline'))
  fixture = await testApp({ weather: { getWeather } })
  const { app, db } = fixture
  await db.insert(appliances).values(appliance)
  expect((await app.inject(getPlan)).json()).toMatchObject({ stale: true, slots: [{ applianceId: 'a' }] })
  expect((await app.inject('/api/plan?date=2026-01-16')).json()).toMatchObject({
    stale: true, slots: [], unschedulable: [{ applianceId: 'a', reason: 'weather-missing' }],
  })
})
