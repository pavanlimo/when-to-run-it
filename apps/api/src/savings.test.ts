import { appliances, plans, planSlots } from '@when-to-run-it/db'
import { afterEach, expect, test } from 'vitest'
import { testApp } from './test-app.ts'

let fixture: Awaited<ReturnType<typeof testApp>> | undefined
afterEach(async () => { await fixture?.close(); fixture = undefined })

test('uses the earliest immutable baseline, counts unmatched actuals, and uses Auckland months', async () => {
  fixture = await testApp()
  const { app, db } = fixture
  const appliance = {
    id: 'a', name: 'Dryer', powerKw: 1, durationMins: 30, earliestTime: '00:00', latestTime: '24:00',
    createdAt: '2026-01-14T12:00:00+13:00',
  }
  await db.insert(appliances).values(appliance)
  const date = '2026-02-01'
  const plannedStart = '2026-02-01T00:00:00+13:00'
  const original = { date, generatedAt: '2026-01-31T10:00:00+13:00', stale: false, engineVersion: '1' }
  await db.insert(plans).values([
    { ...original, id: 'b' }, { ...original, id: 'a' },
    { ...original, id: '0', generatedAt: '2026-01-31T10:00:01+13:00' },
  ])
  const slot = { applianceId: 'a', startInstant: plannedStart, startInterval: 0, endInterval: 1, costCents: 10, reason: 'original' }
  await db.insert(planSlots).values([
    { ...slot, planId: 'b', savingCents: 15 }, { ...slot, planId: 'a', savingCents: 10 },
    { ...slot, planId: '0', savingCents: 40 },
  ])
  const run = {
    applianceId: 'a', plannedStart, status: 'done',
    actualStart: '2026-02-01T00:01:00+13:00', actualEnd: '2026-02-01T00:31:00+13:00', actualCostCents: 25,
  }
  const send = (payload: object) => app.inject({ method: 'POST', url: '/api/runs', payload })
  for (const outcome of [
    run, { ...run, plannedStart: '2026-02-01T03:00:00+13:00', actualCostCents: 50 },
    { ...run, plannedStart: '2026-01-31T23:30:00+13:00', actualStart: '2026-01-31T23:59:59+13:00' },
    { applianceId: 'a', status: 'missed', plannedStart: '2026-02-01T04:00:00+13:00' },
  ]) expect((await send(outcome)).statusCode).toBe(201)

  const expected = {
    month: '2026-02', actualCostCents: 25, baselineCostCents: 20,
    savingCents: -5, completedRuns: 2, runsWithoutBaseline: 1,
  }
  expect((await app.inject('/api/savings?month=2026-02')).json()).toEqual(expected)
  expect((await app.inject({
    method: 'PUT', url: '/api/appliances/a',
    payload: { name: 'Dryer', powerKw: 2, durationMins: 30, earliestTime: '00:00', latestTime: '24:00' },
  })).statusCode).toBe(200)
  expect((await app.inject({ method: 'POST', url: '/api/plan/refresh?date=' + date })).statusCode).toBe(200)
  expect((await app.inject('/api/savings?month=2026-02')).json()).toEqual(expected)
  expect((await app.inject('/api/savings?month=2026-13')).statusCode).toBe(400)
  expect((await app.inject('/api/savings?month=2026-03')).json()).toEqual({
    month: '2026-03', actualCostCents: 0, baselineCostCents: 0,
    savingCents: 0, completedRuns: 0, runsWithoutBaseline: 0,
  })
})
