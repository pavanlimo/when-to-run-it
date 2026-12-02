import { sql } from 'drizzle-orm'
import { check, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const appliances = sqliteTable('appliances', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  powerKw: real('power_kw').notNull(),
  durationMins: integer('duration_mins').notNull(),
  earliestTime: text('earliest_time').notNull(),
  latestTime: text('latest_time').notNull(),
  mustFinishBy: text('must_finish_by'),
  sameCircuit: integer('same_circuit', { mode: 'boolean' }).notNull().default(false),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
  deletedAt: text('deleted_at'),
}, (table) => [
  check('appliances_positive_power', sql`${table.powerKw} > 0`),
  check('appliances_duration_half_hour', sql`${table.durationMins} > 0 AND ${table.durationMins} % 30 = 0`),
  check('appliances_ordered_window', sql`${table.earliestTime} < ${table.latestTime}`),
])

export const pricePoints = sqliteTable('price_points', {
  date: text('date').notNull(),
  intervalIndex: integer('interval_index').notNull(),
  priceCentsPerKwh: integer('price_cents_per_kwh').notNull(),
  source: text('source').notNull(),
  fetchedAt: text('fetched_at').notNull(),
}, (table) => [
  primaryKey({ columns: [table.date, table.intervalIndex] }),
  check('price_points_interval_range', sql`${table.intervalIndex} BETWEEN 0 AND 49`),
])

export const weatherPoints = sqliteTable('weather_points', {
  date: text('date').notNull(),
  intervalIndex: integer('interval_index').notNull(),
  tempC: real('temp_c').notNull(),
  irradianceWm2: real('irradiance_w_m2').notNull(),
  source: text('source').notNull(),
  fetchedAt: text('fetched_at').notNull(),
}, (table) => [
  primaryKey({ columns: [table.date, table.intervalIndex] }),
  check('weather_points_interval_range', sql`${table.intervalIndex} BETWEEN 0 AND 49`),
])

export const plans = sqliteTable('plans', {
  id: text('id').primaryKey(),
  date: text('date').notNull(),
  generatedAt: text('generated_at').notNull(),
  stale: integer('stale', { mode: 'boolean' }).notNull(),
  engineVersion: text('engine_version').notNull(),
})

export const planSlots = sqliteTable('plan_slots', {
  planId: text('plan_id').notNull().references(() => plans.id),
  applianceId: text('appliance_id').notNull().references(() => appliances.id),
  startInterval: integer('start_interval').notNull(),
  startInstant: text('start_instant').notNull(),
  endInterval: integer('end_interval').notNull(),
  costCents: integer('cost_cents').notNull(),
  savingCents: integer('saving_cents').notNull(),
  reason: text('reason').notNull(),
}, (table) => [
  primaryKey({ columns: [table.planId, table.applianceId] }),
  index('plan_slots_appliance_start').on(table.applianceId, table.startInstant),
  check('plan_slots_interval_range', sql`${table.startInterval} >= 0
    AND ${table.startInterval} < ${table.endInterval} AND ${table.endInterval} <= 50`),
])

export const runs = sqliteTable('runs', {
  id: text('id').primaryKey(),
  applianceId: text('appliance_id').notNull().references(() => appliances.id),
  plannedStart: text('planned_start').notNull(),
  actualStart: text('actual_start'),
  actualEnd: text('actual_end'),
  status: text('status', { enum: ['done', 'missed'] }).notNull(),
  actualCostCents: integer('actual_cost_cents'),
}, (table) => [
  uniqueIndex('runs_appliance_planned_start').on(table.applianceId, table.plannedStart),
  check('runs_status_and_actuals', sql`
    (${table.status} = 'done' AND ${table.actualStart} IS NOT NULL
      AND ${table.actualEnd} IS NOT NULL AND ${table.actualCostCents} IS NOT NULL)
    OR (${table.status} = 'missed' AND ${table.actualStart} IS NULL
      AND ${table.actualEnd} IS NULL AND ${table.actualCostCents} IS NULL)`),
])

export const providerAttempts = sqliteTable('provider_attempts', {
  date: text('date').notNull(),
  kind: text('kind', { enum: ['price', 'weather'] }).notNull(),
  complete: integer('complete', { mode: 'boolean' }).notNull(),
  stale: integer('stale', { mode: 'boolean' }).notNull(),
}, (table) => [primaryKey({ columns: [table.date, table.kind] })])
