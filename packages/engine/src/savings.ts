import { compareAucklandInstants } from './calendar.ts'
import type { Savings } from '@when-to-run-it/shared'

type Baseline = { planId: string; generatedAt: string; costCents: number; savingCents: number }

export interface SavingsRow {
  runId: string
  actualCostCents: number
  baseline?: Baseline
}

function earlier(candidate: Baseline, current: Baseline): boolean {
  const time = compareAucklandInstants(candidate.generatedAt, current.generatedAt)
  return time < 0 || (time === 0 && candidate.planId < current.planId)
}

export function summarizeSavings(month: string, rows: readonly SavingsRow[]): Savings {
  const runs = new Map<string, SavingsRow>()
  for (const row of rows) {
    const current = runs.get(row.runId)
    if (!current || (row.baseline && (!current.baseline || earlier(row.baseline, current.baseline)))) {
      runs.set(row.runId, row)
    }
  }
  let actual = 0n
  let peak = 0n
  let runsWithoutBaseline = 0
  for (const { actualCostCents, baseline } of runs.values()) {
    if (baseline) {
      actual += BigInt(actualCostCents)
      peak += BigInt(baseline.costCents) + BigInt(baseline.savingCents)
    } else {
      runsWithoutBaseline++
    }
  }
  return {
    month, actualCostCents: Number(actual), baselineCostCents: Number(peak), savingCents: Number(peak - actual),
    completedRuns: runs.size, runsWithoutBaseline,
  }
}
