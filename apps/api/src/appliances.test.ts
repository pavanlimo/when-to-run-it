import { appliances, plans, planSlots, runs } from '@when-to-run-it/db'
import { afterEach, expect, test } from 'vitest'
import { testApp } from './test-app.ts'

let fixture: Awaited<ReturnType<typeof testApp>> | undefined
afterEach(async () => { await fixture?.close(); fixture = undefined })

const base = {
  name: 'Dryer', powerKw: 1.001, durationMins: 30, earliestTime: '08:00', latestTime: '24:00', mustFinishBy: null,
}

test('validates and stores appliance changes without mutating rejected writes', async () => {
  fixture = await testApp()
  const { app, db } = fixture
  const create = (payload: object) => app.inject({ method: 'POST', url: '/api/appliances', payload })
  for (const patch of [
    { name: '' }, { powerKw: 0 }, { powerKw: -1 }, { powerKw: 1.0001 }, { durationMins: 45 },
    { earliestTime: '08:15' }, { earliestTime: '24:00' }, { latestTime: '08:00' }, { latestTime: '07:30' },
  ]) {
    expect((await create({ ...base, ...patch })).statusCode).toBe(400)
  }
  expect(await db.select().from(appliances)).toEqual([])
  const added = await create(base)
  expect(added.statusCode).toBe(201)
  const initial = added.json()
  expect(initial).toMatchObject({ ...base, isActive: true, sameCircuit: false })
  expect(initial).not.toHaveProperty('deletedAt')
  const url = '/api/appliances/' + initial.id
  expect((await app.inject({ method: 'PUT', url, payload: { ...base, durationMins: 15 } })).statusCode).toBe(400)
  expect((await app.inject('/api/appliances')).json()).toEqual([initial])
  expect((await app.inject({ method: 'PUT', url, payload: { ...base, name: 'Washer' } })).json()).toMatchObject({ name: 'Washer', id: initial.id })
})

test('retains inactive appliances in the list and retains deleted appliance history', async () => {
  fixture = await testApp()
  const { app, db } = fixture
  const add = (payload: object) => app.inject({ method: 'POST', url: '/api/appliances', payload })
  const inactive = (await add({ ...base, isActive: false })).json()
  const removed = (await add({ ...base, name: 'Washer' })).json()
  const date = '/api/plan?date=2026-01-15'
  expect((await app.inject(date)).json().slots).toMatchObject([{ applianceId: removed.id }])
  const planned = (await db.select().from(planSlots))[0]!
  const recorded = await app.inject({
    method: 'POST', url: '/api/runs',
    payload: { applianceId: removed.id, plannedStart: planned.startInstant, status: 'missed' },
  })
  expect(recorded.statusCode).toBe(201)
  const url = '/api/appliances/' + removed.id
  expect((await app.inject({ method: 'DELETE', url })).statusCode).toBe(204)
  expect((await app.inject('/api/appliances')).json()).toEqual([inactive])
  expect((await app.inject(date)).json()).toMatchObject({ slots: [], unschedulable: [] })
  expect(await db.select().from(plans)).toHaveLength(2)
  expect(await db.select().from(planSlots)).toMatchObject([{ applianceId: removed.id }])
  expect(await db.select().from(runs)).toMatchObject([{ applianceId: removed.id, status: 'missed' }])
  expect((await app.inject({ method: 'DELETE', url })).statusCode).toBe(404)
  expect((await app.inject({ method: 'PUT', url, payload: base })).statusCode).toBe(404)
})
