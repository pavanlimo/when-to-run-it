import Fastify from 'fastify'
import type { Health } from '@when-to-run-it/shared'

export function buildApp() {
  const app = Fastify()
  app.get<{ Reply: Health }>('/api/health', async () => ({ status: 'ok' }))
  return app
}
