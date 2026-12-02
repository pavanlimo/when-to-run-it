export interface Health {
  status: 'ok'
}

export interface ApplianceInput {
  name: string
  powerKw: number
  durationMins: number
  earliestTime: string
  latestTime: string
  mustFinishBy?: string | null
  sameCircuit?: boolean
  isActive?: boolean
}

export interface Appliance extends ApplianceInput {
  id: string
  mustFinishBy: string | null
  sameCircuit: boolean
  isActive: boolean
  createdAt: string
}

export interface PricePoint {
  intervalIndex: number
  priceCentsPerKwh: number
}

export interface WeatherPoint {
  intervalIndex: number
  tempC: number
  irradianceWm2: number
}

export type UnschedulableReason = 'no-window' | 'price-missing' | 'weather-missing'

export interface PlanSlot {
  applianceId: string
  start: string
  end: string
  costCents: number
  savingCentsVsPeak: number
  reason: string
}

export interface Plan {
  date: string
  stale: boolean
  slots: PlanSlot[]
  unschedulable: { applianceId: string; reason: UnschedulableReason }[]
}

interface RunReference {
  applianceId: string
  plannedStart: string
}

export type RunInput = RunReference & (
  | { status: 'done'; actualStart: string; actualEnd: string; actualCostCents: number }
  | { status: 'missed' }
)

export type Run = RunInput & { id: string }

export interface Savings {
  month: string
  actualCostCents: number
  baselineCostCents: number
  savingCents: number
  completedRuns: number
  runsWithoutBaseline: number
}
