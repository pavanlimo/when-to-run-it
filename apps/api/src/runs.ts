import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { appliances, runs } from '@when-to-run-it/db'
import { compareAucklandInstants, normalizeAucklandTimestamp } from '@when-to-run-it/engine'
import type { Run, RunInput } from '@when-to-run-it/shared'
import type { FastifyInstance } from 'fastify'
import { fields, invalid, missingAppliance, RequestError } from './service.ts'
import type { Write } from './service.ts'

function timestamp(value: unknown, name: string): string {
  const canonical = typeof value === 'string' && normalizeAucklandTimestamp(value)
  if (!canonical) throw invalid(`${name} must be a valid Auckland timestamp with its offset`)
  return canonical
}

function runInput(body: unknown): RunInput {
  const values = fields(body, ['applianceId', 'plannedStart', 'status', 'actualStart', 'actualEnd', 'actualCostCents'])
  const { applianceId, plannedStart, status, actualStart, actualEnd, actualCostCents } = values
  if (typeof applianceId !== 'string' || !applianceId) throw invalid('applianceId is required')
  const reference = { applianceId, plannedStart: timestamp(plannedStart, 'plannedStart') }
  if (status === 'missed') {
    if (['actualStart', 'actualEnd', 'actualCostCents'].some((name) => Object.hasOwn(values, name))) {
      throw invalid('A missed run cannot include actual values')
    }
    return { ...reference, status }
  }
  if (status !== 'done' || typeof actualCostCents !== 'number' || !Number.isSafeInteger(actualCostCents)) {
    throw invalid('A completed run requires an integer actualCostCents')
  }
  const start = timestamp(actualStart, 'actualStart')
  const end = timestamp(actualEnd, 'actualEnd')
  if (compareAucklandInstants(start, end) >= 0) throw invalid('actualEnd must follow actualStart')
  return { ...reference, status, actualStart: start, actualEnd: end, actualCostCents }
}

function outcomeMatches(input: RunInput, saved: typeof runs.$inferSelect): boolean {
  return input.status === saved.status && (
    input.status === 'missed' ||
    (input.actualStart === saved.actualStart && input.actualEnd === saved.actualEnd && input.actualCostCents === saved.actualCostCents)
  )
}

function publicRun(row: typeof runs.$inferSelect): Run {
  const { id, applianceId, plannedStart, status, actualStart, actualEnd, actualCostCents } = row
  const reference = { id, applianceId, plannedStart }
  if (status === 'missed') return { ...reference, status }
  return { ...reference, status, actualStart: actualStart!, actualEnd: actualEnd!, actualCostCents: actualCostCents! }
}

export function registerRunRoutes(app: FastifyInstance, write: Write) {
  app.post('/api/runs', async (request, reply) => {
    const input = runInput(request.body)
    const { applianceId, plannedStart } = input
    const result = await write(async (tx) => {
      const [known] = await tx.select({ id: appliances.id }).from(appliances).where(eq(appliances.id, applianceId))
      if (!known) throw missingAppliance()
      const [added] = await tx.insert(runs).values({ ...input, id: randomUUID() }).onConflictDoNothing({
        target: [runs.applianceId, runs.plannedStart],
      }).returning()
      if (added) return added
      const [saved] = await tx.select().from(runs)
        .where(and(eq(runs.applianceId, applianceId), eq(runs.plannedStart, plannedStart)))
      if (!saved) throw new Error('Run conflict without a stored outcome')
      if (!outcomeMatches(input, saved)) {
        throw new RequestError(400, 'RUN_OUTCOME_CONFLICT', 'A different outcome has already been recorded for this run')
      }
      return saved
    })
    return reply.code(201).send(publicRun(result))
  })
}
