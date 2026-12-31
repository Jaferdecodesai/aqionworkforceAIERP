import { test, expect, type Page } from '@playwright/test'

const base = 'http://127.0.0.1:4173'
const tabs = ['/workforce', '/attendance', '/payroll', '/finance'] as const

async function persona(page: Page, label: string) {
  await page.getByRole('button', { name: 'Open demo persona switcher' }).click()
  await page.getByRole('button', { name: label, exact: true }).click()
}

async function assertOneLineKpis(page: Page) {
  const nums = page.locator('.kpi-band .num')
  await expect(nums.first()).toBeVisible()
  const broken = await nums.evaluateAll((nodes) => nodes.flatMap((node) => {
    const style = getComputedStyle(node)
    const lineHeight = Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.2
    const rects = node.getClientRects().length
    const text = node.textContent?.trim() ?? ''
    if (!text) return [`empty KPI`]
    if (rects !== 1 && node.getBoundingClientRect().height > lineHeight + 1) return [`${text} wrapped`]
    if (node.scrollWidth > node.clientWidth + 1) return [`${text} clipped`]
    return []
  }))
  expect(broken).toEqual([])
}

async function openOps(page: Page, path: string, dir: 'ltr' | 'rtl') {
  await page.goto(`${base}${path}`)
  await expect(page.locator('.kpi-band')).toBeVisible({ timeout: 20000 })
  if (dir === 'rtl') {
    await page.getByRole('button', { name: 'Toggle Arabic' }).click()
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  }
}

for (const width of [320, 375, 390]) {
  for (const dir of ['ltr', 'rtl'] as const) {
    test(`KPI values stay on one line at ${width} ${dir}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(`${base}/workforce`)
      await expect(page.locator('.sandbox')).toBeVisible({ timeout: 20000 })
      for (const tab of tabs) {
        await openOps(page, tab, dir)
        await assertOneLineKpis(page)
      }

      await openOps(page, '/payroll', dir)
      await persona(page, 'Payroll Officer')
      const decision = page.getByRole('button', { name: /^(Decision|القرار)$/ })
      if (await decision.isVisible()) await decision.click()
      await page.getByTestId('clear-payroll').click()
      await page.getByTestId('lock-cards').click()
      await expect(page.getByTestId('lock-cards')).toContainText(/Time cards locked|بطاقات الوقت مقفلة/)
      await page.getByTestId('run-payroll').click()
      await expect(page.locator('.kpi').filter({ hasText: /Net payroll|صافي/ })).not.toContainText('—')
      await assertOneLineKpis(page)
    })
  }
}
