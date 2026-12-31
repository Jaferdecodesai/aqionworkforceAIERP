import { mkdirSync } from 'node:fs'
import { test, expect } from '@playwright/test'

const artifacts = process.env.ARTIFACTS_DIR ?? 'test-artifacts'
mkdirSync(artifacts, { recursive: true })

test('overview and camps render with sandbox pill', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('http://127.0.0.1:4173/')
  await expect(page.getByText('Demo Sandbox · Sample data')).toBeVisible({ timeout: 20000 })
  await expect(page.getByRole('heading', { name: 'Workforce overview' })).toBeVisible()
  await expect(page.getByTestId('attendance-kpi')).toContainText('94.2%')
  await expect(page.getByText('2,355')).toBeVisible()
  await expect(page.getByText('Occupied beds / camp beds')).toBeVisible()
  await page.getByRole('button', { name: 'Toggle Arabic' }).click()
  await expect(page.locator('bdi[dir="ltr"]').filter({ hasText: '2,355' })).toBeVisible()
  await page.getByRole('button', { name: 'Toggle Arabic' }).click()
  await page.screenshot({ path: `${artifacts}/overview-light.png`, fullPage: true })

  await page.getByRole('button', { name: 'Camps', exact: true }).click()
  await expect(page.getByTestId('queue-pending')).toContainText('14')
  await expect(page.getByText('Review · MR 122/2026')).toBeVisible()
  await expect(page.getByText('Review · Bed Move')).toBeVisible()
  await expect(page.getByText('ممكن تحويلي إلى سكن القوز ب لقرب موقع العمل؟')).toBeVisible()
  await expect(page.getByText('Could you transfer me to Al Quoz Camp B closer to work site?')).toBeVisible()
  await page.screenshot({ path: `${artifacts}/camps-dark.png`, fullPage: true })
})

test('responsive widths do not overflow the document', async ({ page }) => {
  for (const width of [1440, 1100, 800, 620, 390, 375, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('http://127.0.0.1:4173/')
    await expect(page.getByText('Demo Sandbox · Sample data')).toBeVisible({ timeout: 20000 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, `overflow at ${width}`).toBeLessThanOrEqual(1)
  }
})
