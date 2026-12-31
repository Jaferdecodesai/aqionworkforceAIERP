import { test, expect, type Page } from '@playwright/test'

const base = 'http://127.0.0.1:4173'
const tabs = [
  { path: '/workforce', values: ['2,500'] },
  { path: '/attendance', values: ['2,462'] },
  { path: '/payroll', values: ['—'] },
  { path: '/finance', values: ['AED'] },
] as const

async function assertKpis(page: Page, expected: readonly string[]) {
  const nums = page.locator('.kpi-band .num')
  await expect(nums.first()).toBeVisible()
  const texts = await nums.allInnerTexts()
  for (const value of expected) expect(texts.some((text) => text.includes(value))).toBe(true)
  const clipped = await nums.evaluateAll((nodes) => nodes.some((node) => node.scrollWidth > node.clientWidth + 1 || node.textContent?.trim() === ''))
  expect(clipped).toBe(false)
}

for (const width of [320, 375, 390]) {
  for (const dir of ['ltr', 'rtl'] as const) {
    test(`KPI values stay complete at ${width} ${dir}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(`${base}/workforce`)
      await expect(page.getByText('Demo Sandbox · Sample data')).toBeVisible({ timeout: 20000 })
      if (dir === 'rtl') await page.getByRole('button', { name: 'Toggle Arabic' }).click()
      for (const tab of tabs) {
        await page.goto(`${base}${tab.path}`)
        await expect(page.locator('.kpi-band')).toBeVisible({ timeout: 20000 })
        if (dir === 'rtl') {
          await page.getByRole('button', { name: 'Toggle Arabic' }).click()
          await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
        }
        await assertKpis(page, tab.values)
      }
    })
  }
}
