import { fileURLToPath } from 'node:url'
import SwaggerParser from '@apidevtools/swagger-parser'
import { expect, test } from 'vitest'
import { buildApp } from './app.ts'

test('validates the OpenAPI document and serves the contracted health response', async () => {
  const contract = await SwaggerParser.validate(fileURLToPath(new URL('../openapi.yaml', import.meta.url)))
  const operation = contract.paths?.['/api/health']?.get
  expect(operation?.operationId).toBe('getHealth')
  expect(operation?.responses?.['200']).toMatchObject({
    content: {
      'application/json': {
        schema: {
          additionalProperties: false,
          required: ['status'],
          properties: { status: { enum: ['ok'] } },
        },
      },
    },
  })
  const app = buildApp()
  try {
    const response = await app.inject({ method: 'GET', url: '/api/health' })
    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toMatch(/^application\/json/)
    expect(response.json()).toEqual({ status: 'ok' })
  } finally {
    await app.close()
  }
})
