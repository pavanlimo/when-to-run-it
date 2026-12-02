import { expect, test } from '@playwright/test'

test('shows a successful API connection through the dev proxy', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'When To Run It' })).toBeVisible()
  await expect(page.getByRole('status', { name: 'API connection' })).toHaveText('API connected')
})

test('shows an unavailable API', async ({ page }) => {
  await page.route('**/api/health', (route) => route.fulfill({ status: 503 }))
  await page.goto('/')
  await expect(page.getByRole('status', { name: 'API connection' })).toHaveText('API unavailable')
})
