import { randomUUID } from 'node:crypto'
import { and, asc, eq, isNull } from 'drizzle-orm'
import { appliances } from '@when-to-run-it/db'
import { aucklandTimestamp } from '@when-to-run-it/engine'
import type { ApplianceInput } from '@when-to-run-it/shared'
import type { FastifyInstance } from 'fastify'
import { fields, invalid, missingAppliance } from './service.ts'
import type { AppOptions, Write } from './service.ts'

const wallTime = /^(?:[01]\d|2[0-3]):(?:00|30)$/
const isDeadline = (value: unknown): value is string =>
  typeof value === 'string' && (value === '24:00' || wallTime.test(value))

function applianceInput(body: unknown): ApplianceInput {
  const { name, powerKw, durationMins, earliestTime, latestTime, mustFinishBy, sameCircuit, isActive } = fields(body, [
    'name', 'powerKw', 'durationMins', 'earliestTime', 'latestTime', 'mustFinishBy', 'sameCircuit', 'isActive',
  ])
  if (typeof name !== 'string' || !name.trim()) throw invalid('name is required')
  if (typeof powerKw !== 'number' || powerKw < 0.001 || !Number.isSafeInteger(Math.round(powerKw * 1000)) ||
      Number(powerKw.toFixed(3)) !== powerKw) throw invalid('powerKw must be positive in 0.001 kW increments')
  if (typeof durationMins !== 'number' || !Number.isSafeInteger(durationMins) ||
      durationMins < 30 || durationMins % 30) throw invalid('durationMins must be a positive multiple of 30')
  if (typeof earliestTime !== 'string' || !wallTime.test(earliestTime) || !isDeadline(latestTime) ||
      earliestTime >= latestTime) throw invalid('earliestTime and latestTime must be ordered half-hour times')
  if (mustFinishBy != null && !isDeadline(mustFinishBy)) throw invalid('mustFinishBy must be a half-hour deadline')
  if (sameCircuit !== undefined && typeof sameCircuit !== 'boolean' ||
      isActive !== undefined && typeof isActive !== 'boolean') throw invalid('Activity and circuit flags must be booleans')
  return { name, powerKw, durationMins, earliestTime, latestTime, mustFinishBy: mustFinishBy ?? null, sameCircuit, isActive }
}

function publicAppliance(row: typeof appliances.$inferSelect) {
  const { deletedAt, ...appliance } = row
  void deletedAt
  return appliance
}

export function registerApplianceRoutes(app: FastifyInstance, { db, now }: AppOptions, write: Write) {
  const current = isNull(appliances.deletedAt)
  const currentById = (id: string) => and(current, eq(appliances.id, id))

  app.get('/api/appliances', async () => {
    const rows = await db.select().from(appliances).where(current).orderBy(asc(appliances.createdAt), asc(appliances.id))
    return rows.map(publicAppliance)
  })

  app.post('/api/appliances', async (request, reply) => {
    const input = applianceInput(request.body)
    const row = await write(async (tx) => {
      const [added] = await tx.insert(appliances).values({
        ...input, id: randomUUID(), createdAt: aucklandTimestamp(now()),
      }).returning()
      return added!
    })
    return reply.code(201).send(publicAppliance(row))
  })

  app.put<{ Params: { id: string } }>('/api/appliances/:id', async (request) => {
    const input = applianceInput(request.body)
    return write(async (tx) => {
      const [row] = await tx.update(appliances).set(input).where(currentById(request.params.id)).returning()
      if (!row) throw missingAppliance()
      return publicAppliance(row)
    })
  })

  app.delete<{ Params: { id: string } }>('/api/appliances/:id', async (request, reply) => {
    await write(async (tx) => {
      const [row] = await tx.update(appliances).set({ deletedAt: aucklandTimestamp(now()) })
        .where(currentById(request.params.id)).returning({ id: appliances.id })
      if (!row) throw missingAppliance()
    })
    return reply.code(204).send()
  })
}
