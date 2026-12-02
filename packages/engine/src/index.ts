import { boundaryIndex } from './calendar.ts'
import type { Interval } from './calendar.ts'
export { aucklandIntervals, aucklandTimestamp, isLocalDate, tomorrow, normalizeAucklandTimestamp, compareAucklandInstants } from './calendar.ts'

import type { ApplianceInput, PlanSlot, PricePoint, UnschedulableReason, WeatherPoint } from '@when-to-run-it/shared'

export interface EngineInput {
  date: string
  appliances: readonly (ApplianceInput & { id: string })[]
  intervals: readonly Interval[]
  pricePoints: readonly PricePoint[]
  weatherPoints: readonly WeatherPoint[]
  constraints: {
    solarBonusCents: number
    flexibilityPenaltyCentsByStart?: Readonly<Record<number, number>>
  }
}

export interface RankedSlot extends PlanSlot {
  startInterval: number
  endInterval: number
}

export interface ApplianceRanking {
  applianceId: string
  slots: RankedSlot[]
  reason?: UnschedulableReason
}

function cents(totalTariff: bigint, watts: bigint): number {
  const numerator = totalTariff * watts
  if (numerator === 0n) return 0
  const magnitude = numerator < 0n ? -numerator : numerator
  const rounded = (magnitude + 1000n) / 2000n
  return Number((rounded || 1n) * (numerator < 0n ? -1n : 1n))
}

export function rankSlots(input: EngineInput): ApplianceRanking[] {
  const { intervals, constraints } = input
  const prices = new Map(input.pricePoints.map((point) => [point.intervalIndex, point.priceCentsPerKwh]))
  const weather = new Map(input.weatherPoints.map((point) => [point.intervalIndex, point.irradianceWm2]))
  const peak = prices.size ? Math.max(...prices.values()) : 0
  const reservations: RankedSlot[] = []
  const appliances = input.appliances.filter(({ isActive }) => isActive !== false)
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

  return appliances.map((appliance): ApplianceRanking => {
    const applianceId = appliance.id
    const rejected = (reason: UnschedulableReason) => ({ applianceId, slots: [], reason })
    const blocks = appliance.durationMins / 30
    const earliest = boundaryIndex(intervals, appliance.earliestTime, 'earliest')
    const latest = boundaryIndex(intervals, appliance.latestTime, 'latest')
    const deadline = appliance.mustFinishBy ? boundaryIndex(intervals, appliance.mustFinishBy, 'latest') : intervals.length
    const limit = Math.min(latest, deadline)
    const candidates = intervals.slice(earliest, limit).flatMap((interval) => {
      const end = interval.index + blocks
      if (end > limit || blocks < 1) return []
      if (appliance.sameCircuit && reservations.some((slot) => interval.index < slot.endInterval && end > slot.startInterval)) return []
      return [{ interval, end, indices: intervals.slice(interval.index, end).map(({ index }) => index) }]
    })
    if (!candidates.length) return rejected('no-window')
    const priced = candidates.filter(({ indices }) => indices.every((index) => prices.has(index)))
    if (!priced.length) return rejected('price-missing')
    const covered = priced.filter(({ indices }) => indices.every((index) => weather.has(index)))
    if (!covered.length) return rejected('weather-missing')

    const watts = BigInt(Math.round(appliance.powerKw * 1000))
    const peakCents = cents(BigInt(peak) * BigInt(blocks), watts)
    const ranked = covered.map(({ interval, end, indices }) => {
      const tariffs = indices.map((index) => prices.get(index)!)
      const costCents = cents(tariffs.reduce((total, price) => total + BigInt(price), 0n), watts)
      const solarBlocks = indices.filter((index) => weather.get(index)! > 400).length
      const penalty = constraints.flexibilityPenaltyCentsByStart?.[interval.index] ?? 0
      const score = (BigInt(costCents) + BigInt(penalty)) * BigInt(blocks)
        - BigInt(constraints.solarBonusCents) * BigInt(solarBlocks)
      const reason = costCents === 0 && tariffs.some((tariff) => tariff !== 0)
        ? 'Zero net cost from offsetting tariffs.'
        : solarBlocks && constraints.solarBonusCents > 0
          ? 'Solar eligibility improved this window’s score.'
          : covered.length === 1 ? 'The only eligible window.' : 'Ranked by electricity cost and scheduling constraints.'
      const slot: RankedSlot = {
        applianceId, start: interval.start, end: intervals[end - 1]!.end,
        startInterval: interval.index, endInterval: end, costCents, savingCentsVsPeak: peakCents - costCents, reason,
      }
      return { score, slot }
    }).sort((a, b) => a.score === b.score ? a.slot.startInterval - b.slot.startInterval : a.score < b.score ? -1 : 1)
    const slots = ranked.map(({ slot }) => slot)
    if (appliance.sameCircuit && slots[0]) reservations.push(slots[0])
    return { applianceId, slots }
  })
}

export { summarizeSavings } from './savings.ts'
