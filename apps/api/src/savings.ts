import { and, eq, sql } from 'drizzle-orm'
import { plans, planSlots, runs } from '@when-to-run-it/db'
import { summarizeSavings } from '@when-to-run-it/engine'
import type { FastifyInstance } from 'fastify'
import { invalid } from './service.ts'
import type { Database } from './service.ts'

export function registerSavingsRoutes(app: FastifyInstance, db: Database) {
  app.get<{ Querystring: { month?: string } }>('/api/savings', async (request) => {
    const { month } = request.query
    if (typeof month !== 'string' || !/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month) || month.startsWith('0000')) {
      throw invalid('month must be a valid Auckland calendar month')
    }
    const rows = await db.select({
      runId: runs.id, actualCostCents: runs.actualCostCents,
      match: {
        planId: planSlots.planId, generatedAt: plans.generatedAt,
        costCents: planSlots.costCents, savingCents: planSlots.savingCents,
      },
    }).from(runs)
      .leftJoin(planSlots, and(eq(planSlots.applianceId, runs.applianceId), eq(planSlots.startInstant, runs.plannedStart)))
      .leftJoin(plans, eq(plans.id, planSlots.planId))
      .where(and(eq(runs.status, 'done'), sql`substr(${runs.actualStart}, 1, 7) = ${month}`))
    return summarizeSavings(month, rows.map(({ runId, actualCostCents, match }) => ({
      runId, actualCostCents: actualCostCents!,
      baseline: match?.generatedAt && match.planId && match.costCents !== null && match.savingCents !== null
        ? { planId: match.planId, generatedAt: match.generatedAt, costCents: match.costCents, savingCents: match.savingCents }
        : undefined,
    })))
  })
}
