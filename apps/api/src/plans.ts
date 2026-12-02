import { randomUUID } from 'node:crypto'
import { and, eq, isNull } from 'drizzle-orm'
import { appliances, plans, planSlots, pricePoints, providerAttempts, weatherPoints } from '@when-to-run-it/db'
import { aucklandIntervals, aucklandTimestamp, isLocalDate, rankSlots } from '@when-to-run-it/engine'
import type { Plan } from '@when-to-run-it/shared'
import type { FastifyInstance } from 'fastify'
import { invalid } from './service.ts'
import type { AppOptions, Database, Transaction, Write } from './service.ts'

type Reader = Database | Transaction
type Point = { intervalIndex: number }
type Kind = 'price' | 'weather'

function normalizePoints<T extends Point>(points: T[], intervalCount: number, valid: (point: T) => boolean) {
  const selected = new Map<number, T>()
  const duplicates = new Set<number>()
  for (const point of points) {
    if (!Number.isInteger(point.intervalIndex) || point.intervalIndex < 0 || point.intervalIndex >= intervalCount || !valid(point)) continue
    if (selected.has(point.intervalIndex)) duplicates.add(point.intervalIndex)
    selected.set(point.intervalIndex, point)
  }
  for (const duplicate of duplicates) selected.delete(duplicate)
  return [...selected.values()]
}

async function fetchSource<T extends Point>(options: {
  db: Database
  write: Write
  date: string
  kind: Kind
  intervalCount: number
  refresh: boolean
  fetch: () => Promise<T[]>
  load: (db: Reader) => Promise<T[]>
  replace: (tx: Transaction, points: T[]) => Promise<void>
  valid: (point: T) => boolean
}) {
  const { db, write, date, kind, intervalCount, refresh, load } = options
  const key = and(eq(providerAttempts.date, date), eq(providerAttempts.kind, kind))
  const cached = await load(db)
  if (!refresh && cached.length) {
    const [attempt] = await db.select().from(providerAttempts).where(key)
    return { points: cached, stale: attempt?.stale ?? cached.length !== intervalCount }
  }

  let fetched: T[]
  try {
    fetched = normalizePoints(await options.fetch(), intervalCount, options.valid)
  } catch {
    fetched = []
  }

  return write(async (tx) => {
    const current = await load(tx)
    const fresh = fetched.length === intervalCount
    const replace = fresh || (current.length !== intervalCount && fetched.length > 0)
    if (replace) await options.replace(tx, fetched)
    const points = replace ? fetched : current
    const state = { date, kind, complete: points.length === intervalCount, stale: !fresh }
    await tx.insert(providerAttempts).values(state).onConflictDoUpdate({
      target: [providerAttempts.date, providerAttempts.kind], set: state,
    })
    return { points, stale: state.stale }
  })
}

function generationTimestamp(instant: number): string {
  const whole = aucklandTimestamp(instant)
  const millis = ((instant % 1000) + 1000) % 1000
  return millis ? whole.slice(0, 19) + '.' + String(millis).padStart(3, '0') + whole.slice(19) : whole
}

export function registerPlanRoutes(app: FastifyInstance, options: AppOptions, write: Write) {
  const { db, now } = options

  async function plan(rawDate: unknown, refresh: boolean): Promise<Plan> {
    if (typeof rawDate !== 'string' || !isLocalDate(rawDate)) throw invalid('date must be a valid Auckland calendar date')
    const date = rawDate
    const intervals = aucklandIntervals(date)
    const fetchedAt = aucklandTimestamp(now())
    const base = { db, write, date, intervalCount: intervals.length, refresh }

    const [price, weather] = await Promise.all([
      fetchSource({
        ...base, kind: 'price',
        fetch: () => options.price.getPrices(intervals),
        load: (reader) => reader.select().from(pricePoints).where(eq(pricePoints.date, date)),
        valid: (point) => Number.isSafeInteger(point.priceCentsPerKwh),
        async replace(tx, points) {
          await tx.delete(pricePoints).where(eq(pricePoints.date, date))
          await tx.insert(pricePoints).values(points.map((point) => ({ ...point, date, source: options.price.source ?? 'price', fetchedAt })))
        },
      }),
      fetchSource({
        ...base, kind: 'weather',
        fetch: () => options.weather.getWeather(intervals),
        load: (reader) => reader.select().from(weatherPoints).where(eq(weatherPoints.date, date)),
        valid: (point) => Number.isFinite(point.tempC) && Number.isFinite(point.irradianceWm2) && point.irradianceWm2 >= 0,
        async replace(tx, points) {
          await tx.delete(weatherPoints).where(eq(weatherPoints.date, date))
          await tx.insert(weatherPoints).values(points.map((point) => ({ ...point, date, source: options.weather.source ?? 'weather', fetchedAt })))
        },
      }),
    ])

    return write(async (tx) => {
      const current = await tx.select().from(appliances).where(and(isNull(appliances.deletedAt), eq(appliances.isActive, true)))
      const ranking = rankSlots({
        date, intervals, appliances: current, pricePoints: price.points, weatherPoints: weather.points,
        constraints: { solarBonusCents: options.solarBonusCents ?? 5 },
      })
      const chosen = ranking.flatMap(({ slots }) => slots[0] ? [slots[0]] : [])
      const stale = price.stale || weather.stale
      const id = randomUUID()
      const previous = await tx.select({ timestamp: plans.generatedAt }).from(plans).where(eq(plans.date, date))
      const instant = previous.reduce((max, row) => Math.max(max, Date.parse(row.timestamp) + 1), now())
      await tx.insert(plans).values({ id, date, generatedAt: generationTimestamp(instant), stale, engineVersion: '1' })
      if (chosen.length) {
        await tx.insert(planSlots).values(chosen.map((slot) => ({
          planId: id, applianceId: slot.applianceId, startInstant: slot.start,
          startInterval: slot.startInterval, endInterval: slot.endInterval,
          costCents: slot.costCents, savingCents: slot.savingCentsVsPeak, reason: slot.reason,
        })))
      }
      return {
        date, stale,
        slots: chosen.map(({ applianceId, start, end, costCents, savingCentsVsPeak, reason }) => ({
          applianceId, start, end, costCents, savingCentsVsPeak, reason,
        })),
        unschedulable: ranking.flatMap(({ applianceId, reason }) => reason ? [{ applianceId, reason }] : []),
      }
    })
  }

  app.get<{ Querystring: { date?: string } }>('/api/plan', (request) => plan(request.query.date, false))
  app.post<{ Querystring: { date?: string } }>('/api/plan/refresh', (request) => plan(request.query.date, true))
}
