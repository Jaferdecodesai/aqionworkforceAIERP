import { mkdirSync } from 'node:fs'
import { test } from '@playwright/test'

const base = 'http://127.0.0.1:4173'
const artifacts = process.env.ARTIFACTS_DIR ?? 'test-artifacts'
mkdirSync(artifacts, { recursive: true })

test('capture run 2 screens', async ({ page }) => {
  for (const width of [1440, 1024]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`${base}/`)
    await page.getByRole('heading', { name: 'Workforce overview' }).waitFor()
    await page.screenshot({ path: `${artifacts}/overview-${width}.png`, fullPage: true })
    await page.goto(`${base}/camps`)
    await page.getByText('Evidence Canvas').waitFor()
    await page.screenshot({ path: `${artifacts}/camps-${width}.png`, fullPage: true })
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const [path, name] of [['/workforce', 'workforce'], ['/attendance', 'attendance'], ['/payroll', 'payroll'], ['/finance', 'finance']] as const) {
    await page.goto(`${base}${path}`)
    await page.locator('.queue, .queue-card').first().waitFor()
    await page.screenshot({ path: `${artifacts}/${name}-1440.png`, fullPage: true })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${base}/ess`)
  await page.getByText('Latest net salary').waitFor()
  await page.screenshot({ path: `${artifacts}/ess-390.png`, fullPage: true })
})
