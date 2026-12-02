import { fileURLToPath } from 'node:url'
import SwaggerParser from '@apidevtools/swagger-parser'
import { expect, test } from 'vitest'

test('documents lifecycle, provider fallback, retries and historical savings', async () => {
  const document = await SwaggerParser.validate(fileURLToPath(new URL('../openapi.yaml', import.meta.url)))
  expect(document.paths?.['/api/appliances']?.get?.description).toMatch(/inactive.*deleted/)
  expect(document.paths?.['/api/appliances/{id}']?.delete?.responses?.['204']).toMatchObject({
    description: expect.stringMatching(/history/),
  })
  expect(document.paths?.['/api/plan']?.get?.description).toMatch(/partial/)
  expect(document.paths?.['/api/plan/refresh']?.post?.description).toMatch(/both providers/)
  expect(document.paths?.['/api/runs']?.post?.responses).toMatchObject({
    '201': { description: expect.stringMatching(/original/), content: { 'application/json': { schema: { required: ['id'] } } } },
    '400': { description: expect.stringContaining('RUN_OUTCOME_CONFLICT') },
    '404': { description: expect.stringMatching(/appliance/) },
  })
  expect(document.paths?.['/api/savings']?.get?.description).toMatch(/earliest.*lowest plan ID/)
  expect(document).toMatchObject({ components: { schemas: { AucklandTimestamp: { description: expect.stringMatching(/offset.*instant/) } } } })
})
