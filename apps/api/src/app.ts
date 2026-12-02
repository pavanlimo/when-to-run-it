import Fastify from 'fastify'
import type { Health } from '@when-to-run-it/shared'
import { registerApplianceRoutes } from './appliances.ts'

import { registerSavingsRoutes } from './savings.ts'
import { registerRunRoutes } from './runs.ts'
import { registerPlanRoutes } from './plans.ts'
import { createWriter, RequestError } from './service.ts'
import type { AppOptions } from './service.ts'
export type { AppOptions } from './service.ts'

export function buildApp(options?: AppOptions) {
  const app = Fastify()
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof RequestError) {
      return reply.code(error.statusCode).send({ code: error.code, message: error.message })
    }
    if (typeof error === 'object' && error && 'statusCode' in error && error.statusCode === 400) {
      return reply.code(400).send({ code: 'BAD_REQUEST', message: 'Malformed request' })
    }
    request.log.error(error)
    return reply.code(500).send({ code: 'INTERNAL_ERROR', message: 'Unexpected server error' })
  })
  app.get<{ Reply: Health }>('/api/health', async () => ({ status: 'ok' }))
  if (options) {
    const write = createWriter(options.db)
    registerPlanRoutes(app, options, write)
    registerApplianceRoutes(app, options, write)
    registerRunRoutes(app, write)
    registerSavingsRoutes(app, options.db)

  }
  return app
}
