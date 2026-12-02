import { expect, test } from '@playwright/test'

test('submits appliance and run forms through the API and shows validation and savings', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-01-14T08:00:00Z'))
  await page.goto('/')
  const appliance = page.getByRole('form', { name: 'Appliance details' })
  await appliance.getByLabel('Name', { exact: true }).fill('Browser heater')
  await appliance.getByLabel('Power (kW)').fill('0')
  await appliance.getByRole('button', { name: 'Add appliance' }).click()
  await expect(appliance.getByRole('alert')).toContainText('0.001 kW')
  await appliance.getByLabel('Power (kW)').fill('1.2')
  await appliance.getByRole('button', { name: 'Add appliance' }).click()
  await expect(appliance.getByText('Appliance added')).toBeVisible()
  const slot = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Browser heater', exact: true }) }).last()
  await expect(slot.getByText(/Estimated cost/)).toBeVisible()
  await expect(slot.getByText(/vs peak/)).toBeVisible()
  await slot.getByRole('button', { name: 'Record run' }).click()
  const run = page.getByRole('form', { name: 'Run outcome' })
  await run.getByLabel('Actual cost (cents)').fill('1.5')
  await run.getByRole('button', { name: 'Save run' }).click()
  await expect(run.getByRole('alert')).toContainText('integer')
  await run.getByLabel('Actual cost (cents)').fill('8')
  await run.getByRole('button', { name: 'Save run' }).click()
  await expect(run.getByText('Run saved')).toBeVisible()
  await expect(page.getByText(/completed run/)).toBeVisible()
})

test('uses the Auckland date and distinguishes empty, stale, unschedulable and API failure states', async ({ page }) => {
  let state: 'empty' | 'stale' | 'offline' = 'empty'
  await page.route('**/api/appliances', (route) => route.fulfill({ json: [{ id: 'a', name: 'Dryer' }] }))
  await page.route('**/api/savings?*', (route) => route.fulfill({
    json: { month: '2026-01', savingCents: -5, completedRuns: 2, runsWithoutBaseline: 1 },
  }))
  await page.route('**/api/plan?*', (route) => {
    if (state === 'offline') return route.abort()
    const date = new URL(route.request().url()).searchParams.get('date')
    return route.fulfill({
      json: {
        date, stale: state === 'stale', slots: [],
        unschedulable: state === 'stale' ? [{ applianceId: 'a', reason: 'weather-missing' }] : [],
      },
    })
  })
  await page.clock.setFixedTime(new Date('2026-01-14T10:59:59Z'))
  await page.goto('/')
  await expect(page.getByLabel('Plan date')).toHaveValue('2026-01-15')
  await expect(page.getByText('No active appliances')).toBeVisible()
  await expect(page.getByText('−$0.05')).toBeVisible()
  await expect(page.getByText('1 without a baseline')).toBeVisible()

  state = 'stale'
  await page.clock.setFixedTime(new Date('2026-01-14T11:00:00Z'))
  await page.reload()
  await expect(page.getByLabel('Plan date')).toHaveValue('2026-01-16')
  await expect(page.getByText('Some provider data is stale')).toBeVisible()
  await expect(page.getByText('Weather data is missing')).toBeVisible()
  await expect(page.getByText('No active appliances')).toHaveCount(0)
  state = 'offline'
  await page.reload()
  await expect(page.getByText('Could not load the plan')).toBeVisible()
  await expect(page.getByText('No active appliances')).toHaveCount(0)
})
