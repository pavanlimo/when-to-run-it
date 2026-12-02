import { appliances, planSlots, runs } from '@when-to-run-it/db'
import { afterEach, expect, test } from 'vitest'
import { testApp } from './test-app.ts'

let fixture: Awaited<ReturnType<typeof testApp>> | undefined
afterEach(async () => { await fixture?.close(); fixture = undefined })

const appliance = {
  id: 'a', name: 'Dryer', powerKw: 1, durationMins: 30, earliestTime: '00:00', latestTime: '24:00',
  createdAt: '2026-01-14T12:00:00+13:00',
}
const done = {
  applianceId: 'a', plannedStart: '2026-04-05T02:30:00+13:00', status: 'done',
  actualStart: '2026-04-05T02:30:00.0100+13:00', actualEnd: '2026-04-05T02:30:00+12:00',
  actualCostCents: 5,
}

test('deduplicates concurrent equivalent retries and distinguishes the repeated wall time', async () => {
  fixture = await testApp()
  const { app, db } = fixture
  await db.insert(appliances).values(appliance)
  const send = (payload: object) => app.inject({ method: 'POST', url: '/api/runs', payload })
  const [first, retry] = await Promise.all([send(done), send({
    ...done, plannedStart: '2026-04-05T02:30:00.0000+13:00', actualStart: '2026-04-05T02:30:00.01+13:00',
  })])
  if (first.statusCode !== 201) throw new Error(first.body)
  expect(retry.statusCode).toBe(201)
  expect(retry.json()).toEqual(first.json())
  expect(first.json().actualStart).toBe('2026-04-05T02:30:00.01+13:00')
  const conflict = await send({ ...done, actualCostCents: 0 })
  expect(conflict.statusCode).toBe(400)
  expect(conflict.json().code).toBe('RUN_OUTCOME_CONFLICT')
  const missed = await send({ applianceId: 'a', status: 'missed', plannedStart: '2026-04-05T02:30:00+12:00' })
  expect(missed.statusCode).toBe(201)
  expect(missed.json()).not.toHaveProperty('actualStart')
  expect(await db.select().from(runs)).toHaveLength(2)
})

test('rejects invalid run timestamps and allows retained appliance history without changing predictions', async () => {
  fixture = await testApp()
  const { app, db } = fixture
  await db.insert(appliances).values(appliance)
  await app.inject('/api/plan?date=2026-04-05')
  const before = await db.select().from(planSlots)
  expect(before).toHaveLength(1)
  await app.inject({ method: 'DELETE', url: '/api/appliances/a' })
  const send = (payload: object) => app.inject({ method: 'POST', url: '/api/runs', payload })
  expect((await send({ ...done, applianceId: 'unknown' })).statusCode).toBe(404)
  expect((await send({ ...done, actualEnd: '2026-04-05T02:30:00.001+13:00' })).statusCode).toBe(400)
  expect((await send({ ...done, actualStart: '2026-01-01T08:30:00+12:00' })).statusCode).toBe(400)
  expect((await send({ ...done, status: 'missed' })).statusCode).toBe(400)
  expect(await db.select().from(runs)).toHaveLength(0)
  expect((await send(done)).statusCode).toBe(201)
  expect(await db.select().from(planSlots)).toEqual(before)
})
