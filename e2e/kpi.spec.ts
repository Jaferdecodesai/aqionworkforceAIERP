import { test, expect } from '@playwright/test'

const base = 'http://127.0.0.1:4173'

test('desktop keeps the KPI strip', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${base}/workforce`)
  await expect(page.locator('.kpi-band')).toBeVisible({ timeout: 20000 })
  await expect(page.locator('.kpi-band .kpi')).toHaveCount(4)
})

for (const width of [320, 375, 390]) {
  test(`mobile Mode B hides KPI cards at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(`${base}/workforce`)
    await expect(page.locator('.sandbox')).toBeVisible({ timeout: 20000 })
    await expect(page.locator('.kpi-band')).toBeHidden()
    await expect(page.locator('select.mobile-rail-select')).toBeVisible()
    await expect(page.getByRole('button', { name: /^(Queue|Evidence|Decision|القائمة|التفاصيل|القرار)$/ })).toHaveCount(0)
    const card = page.locator('.queue-card').first()
    await expect(card).toBeVisible()
    const box = await card.boundingBox()
    expect(box?.y ?? 999).toBeLessThan(844 * 0.25)
  })
}
