import type { ApplianceInput, PlanSlot, PricePoint, UnschedulableReason, WeatherPoint } from '@when-to-run-it/shared'

export interface EngineInput {
  date: string
  appliances: readonly (ApplianceInput & { id: string })[]
  intervals: readonly { index: number; start: string; end: string }[]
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

// Feature 001 B1 implements ranking against the acceptance tests.
export function rankSlots({ appliances }: EngineInput): ApplianceRanking[] {
  return appliances.map(({ id }) => ({ applianceId: id, slots: [] }))
}
