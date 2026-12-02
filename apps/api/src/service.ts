import type { openDatabase } from '@when-to-run-it/db'
import type { PriceProvider, WeatherProvider } from './providers/index.ts'

export type Database = Awaited<ReturnType<typeof openDatabase>>['db']
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]

export interface AppOptions {
  db: Database
  price: PriceProvider
  weather: WeatherProvider
  now: () => number
  solarBonusCents?: number
}

export function createWriter(db: Database) {
  let pending = Promise.resolve()
  return function write<T>(operation: (tx: Transaction) => Promise<T>): Promise<T> {
    const next = pending.then(() => db.transaction(operation))
    pending = next.then(() => undefined, () => undefined)
    return next
  }
}

export type Write = ReturnType<typeof createWriter>

export class RequestError extends Error {
  readonly statusCode: number
  readonly code: string

  constructor(statusCode: number, code: string, message: string) {
    super(message)
    this.statusCode = statusCode
    this.code = code
  }
}

export function invalid(message: string) {
  return new RequestError(400, 'BAD_REQUEST', message)
}

export function missingAppliance() {
  return new RequestError(404, 'APPLIANCE_NOT_FOUND', 'Appliance does not exist')
}

export function fields(input: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some((key) => !allowed.includes(key))) throw invalid('Invalid request fields')
  return input as Record<string, unknown>
}
