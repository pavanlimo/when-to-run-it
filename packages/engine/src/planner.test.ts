import { describe, expect, test } from 'vitest'
import type { ApplianceInput } from '@when-to-run-it/shared'
import { rankSlots } from './index.ts'
import type { EngineInput } from './index.ts'

function appliance(overrides: Partial<EngineInput['appliances'][number]> = {}) {
  const defaults: ApplianceInput = {
    name: 'Dishwasher',
    powerKw: 2,
    durationMins: 30,
    earliestTime: '00:00',
    latestTime: '24:00',
  }
  return { ...defaults, id: 'washer', ...overrides }
}

function fixture(prices: Record<number, number> = {}, fallBack = false): EngineInput {
  const date = fallBack ? '2026-04-05' : '2026-01-15'
  const nextDate = fallBack ? '2026-04-06' : '2026-01-16'
  const count = fallBack ? 50 : 48
  function boundary(index: number) {
    const afterChange = fallBack && index >= 6
    const wallIndex = afterChange ? index - 2 : index
    const hours = String(Math.floor(wallIndex / 2)).padStart(2, '0')
    const mins = wallIndex % 2 === 0 ? '00' : '30'
    const offset = afterChange ? '+12:00' : '+13:00'
    return index === count
      ? `${nextDate}T00:00:00${offset}`
      : `${date}T${hours}:${mins}:00${offset}`
  }
  const intervals = Array.from({ length: count }, (_, index) => ({
    index,
    start: boundary(index),
    end: boundary(index + 1),
  }))
  return {
    date,
    intervals,
    appliances: [appliance()],
    pricePoints: intervals.map(({ index }) => ({
      intervalIndex: index,
      priceCentsPerKwh: prices[index] ?? 30,
    })),
    weatherPoints: intervals.map(({ index }) => ({
      intervalIndex: index,
      irradianceWm2: 0,
      tempC: 15,
    })),
    constraints: { solarBonusCents: 0 },
  }
}

function winner(input: EngineInput, applianceId = 'washer') {
  return rankSlots(input).find((result) => result.applianceId === applianceId)?.slots[0]
}

describe('Core Planner engine acceptance', () => {
  test('chooses the cheapest contiguous window', () => {
    expect(winner(fixture({ 0: 2, 1: 100, 4: 6, 5: 7 }))?.startInterval).toBe(0)
    const input = fixture({ 0: 2, 1: 100, 4: 6, 5: 7 })
    input.appliances = [appliance({ durationMins: 60 })]
    expect(winner(input)?.startInterval).toBe(4)
  })

  test('honors earliest start and latest finish', () => {
    const input = fixture({ 0: 1, 2: 6, 3: 6, 4: 5, 5: 1 })
    input.appliances = [appliance({ earliestTime: '01:00', latestTime: '02:30', durationMins: 60 })]
    expect(winner(input)).toMatchObject({ startInterval: 3, endInterval: 5 })
  })

  test('honors mustFinishBy and explains when no window fits', () => {
    const input = fixture({ 2: 10, 3: 1 })
    input.appliances = [appliance({ mustFinishBy: '01:30' })]
    expect(winner(input)).toMatchObject({ startInterval: 2, endInterval: 3 })
    input.appliances = [appliance({ earliestTime: '01:30', mustFinishBy: '01:30' })]
    expect(rankSlots(input)).toEqual([{ applianceId: 'washer', slots: [], reason: 'no-window' }])
  })

  test('reserves same-circuit intervals in ID order', () => {
    const input = fixture({ 2: 4, 3: 6 })
    input.appliances = [
      appliance({ id: 'b', sameCircuit: true }),
      appliance({ id: 'a', sameCircuit: true }),
      appliance({ id: 'c' }),
    ]
    expect(winner(input, 'a')?.startInterval).toBe(2)
    expect(winner(input, 'b')?.startInterval).toBe(3)
    expect(winner(input, 'c')?.startInterval).toBe(2)
  })

  test('uses solar above 400 W/m² to rank while preserving cost', () => {
    const input = fixture({ 0: 10, 1: 12, 2: 12 })
    input.constraints = { solarBonusCents: 5 }
    input.weatherPoints = input.weatherPoints.map((point) => {
      if (point.intervalIndex === 1) return { ...point, irradianceWm2: 400 }
      if (point.intervalIndex === 2) return { ...point, irradianceWm2: 401 }
      return point
    })
    expect(winner(input)).toMatchObject({ startInterval: 2, costCents: 12 })
  })

  test('breaks equal scores by earlier interval', () => {
    expect(winner(fixture({ 5: 10, 7: 10 }))?.startInterval).toBe(5)
  })

  test('distinguishes repeated half-hours on an Auckland fall-back day', () => {
    const input = fixture({ 5: 1, 6: 1 }, true)
    input.appliances = [appliance({ earliestTime: '02:00', latestTime: '03:00', durationMins: 60 })]
    expect(winner(input)).toMatchObject({
      startInterval: 5,
      endInterval: 7,
      start: '2026-04-05T02:30:00+13:00',
      end: '2026-04-05T02:30:00+12:00',
    })
  })

  test('explains a missing price block in the only candidate', () => {
    const input = fixture()
    input.appliances = [appliance({ earliestTime: '01:00', latestTime: '02:00', durationMins: 60 })]
    input.pricePoints = input.pricePoints.filter((point) => point.intervalIndex !== 3)
    expect(rankSlots(input)).toEqual([{ applianceId: 'washer', slots: [], reason: 'price-missing' }])
  })

  test('sums before rounding to integer cents', () => {
    const input = fixture({ 0: 3, 1: 3 })
    input.appliances = [appliance({ powerKw: 1, durationMins: 60 })]
    expect(winner(input)?.costCents).toBe(3)
    input.appliances = [appliance({ powerKw: 1 })]
    expect(winner(input)?.costCents).toBe(2)
  })
})

test('accepts zero readings and reports weather missing only after checking price', () => {
  const input = fixture({ 2: 0 })
  input.appliances = [appliance({ earliestTime: '01:00', latestTime: '01:30' })]
  expect(winner(input)?.costCents).toBe(0)
  input.weatherPoints = input.weatherPoints.filter((point) => point.intervalIndex !== 2)
  expect(rankSlots(input)).toEqual([{ applianceId: 'washer', slots: [], reason: 'weather-missing' }])
  input.pricePoints = input.pricePoints.filter((point) => point.intervalIndex !== 2)
  expect(rankSlots(input)).toEqual([{ applianceId: 'washer', slots: [], reason: 'price-missing' }])
})

test('rounds signed costs once and explains offsetting tariffs', () => {
  const input = fixture({ 0: -3, 1: 3 })
  input.appliances = [appliance({ powerKw: 1, earliestTime: '00:00', latestTime: '01:00', durationMins: 60 })]
  expect(winner(input)).toMatchObject({ costCents: 0, savingCentsVsPeak: 30, reason: expect.stringMatching(/offsetting tariffs/) })
  input.appliances = [appliance({ powerKw: 1, earliestTime: '00:00', latestTime: '00:30' })]
  expect(winner(input)?.costCents).toBe(-2)
  input.appliances = [appliance({ powerKw: 0.001, earliestTime: '00:00', latestTime: '00:30' })]
  expect(winner(input)?.costCents).toBe(-1)
})

test('applies the solar fraction and flexibility penalty before an exact tie-break', () => {
  const input = fixture({ 0: 10, 1: 10, 2: 12, 3: 12 })
  input.appliances = [appliance({ durationMins: 60, latestTime: '02:00' })]
  input.weatherPoints = input.weatherPoints.map((point) => ({ ...point, irradianceWm2: point.intervalIndex === 2 ? 401 : 400 }))
  input.constraints = { solarBonusCents: 8, flexibilityPenaltyCentsByStart: { 1: 4 } }
  expect(winner(input)).toMatchObject({ startInterval: 0, costCents: 20, savingCentsVsPeak: 40 })
})

test('preserves covered candidates when other eligible windows have missing blocks', () => {
  const input = fixture({ 0: 1, 1: 4, 2: 2 })
  input.appliances = [appliance({ latestTime: '01:30' })]
  input.pricePoints = input.pricePoints.filter(({ intervalIndex }) => intervalIndex !== 0)
  input.weatherPoints = input.weatherPoints.filter(({ intervalIndex }) => intervalIndex !== 2)
  expect(rankSlots(input)[0]?.slots.map(({ startInterval }) => startInterval)).toEqual([1])
})
