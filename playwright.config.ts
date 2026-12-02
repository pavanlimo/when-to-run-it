import { defineConfig } from '@playwright/test'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const baseURL = 'http://127.0.0.1:4173'
export default defineConfig({
  testDir: './apps/web/e2e',
  use: { baseURL },
  webServer: {
    command: 'pnpm dev',
    url: baseURL + '/api/health',
    env: {
      PORT: '4300',
      WEB_PORT: '4173',
      WEATHER_LATITUDE: '',
      WEATHER_LONGITUDE: '',
      WHEN_TO_RUN_IT_DB_URL: pathToFileURL(join(tmpdir(), `when-to-run-it-e2e-${process.pid}.sqlite`)).href,
    },
  },
})
