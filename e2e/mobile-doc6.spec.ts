import { test, expect, type Page } from '@playwright/test'

const base = 'http://127.0.0.1:4173'
const widths = [320, 375, 390, 430, 600] as const

async function boot(page: Page, path = '/') {
  await page.goto(`${base}${path}`)
  await expect(page.locator('.sandbox')).toBeVisible({ timeout: 20000 })
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

async function assertTargets(page: Page) {
  const boxes = await page.locator('.bottom-tabs button, .aq-mobile-cta, .search-pill, .icon-btn, .avatar').evaluateAll((nodes) =>
    nodes.filter((node) => (node as HTMLElement).offsetParent !== null).map((node) => {
      const rect = node.getBoundingClientRect()
      return { w: rect.width, h: rect.height, label: (node.getAttribute('aria-label') || node.textContent || '').trim() }
    }),
  )
  for (const box of boxes) {
    expect(box.h, box.label).toBeGreaterThanOrEqual(44)
    expect(box.w, box.label).toBeGreaterThanOrEqual(44)
  }
}

for (const width of widths) {
  for (const dir of ['ltr', 'rtl'] as const) {
    for (const theme of ['light', 'obsidian'] as const) {
      test(`doc6 checklist ${width} ${dir} ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 })
        await boot(page)
        if (theme === 'obsidian') await page.getByRole('button', { name: 'Toggle theme' }).click()
        if (dir === 'rtl') await page.getByRole('button', { name: 'Toggle Arabic' }).click()
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
        await expect(page.locator('.bottom-tabs')).toBeVisible()
        await expect(page.locator('.tabs')).toBeHidden()
        expect(await overflow(page), `overflow ${width} ${dir} ${theme}`).toBeLessThanOrEqual(1)
        await assertTargets(page)

        const nav = await page.locator('.bottom-tabs').boundingBox()
        const activity = await page.locator('.aq-mobile-activity').boundingBox()
        expect(nav && activity).toBeTruthy()
        expect((activity!.y + activity!.height) - nav!.y, 'activity clears or peeks above nav').toBeGreaterThan(-40)

        const before = await page.locator('.aq-deck-controls bdi').innerText()
        await page.getByRole('button', { name: dir === 'rtl' ? 'الموافقة التالية' : 'Next approval' }).click()
        await expect(page.locator('.aq-deck-controls bdi')).not.toHaveText(before)

        await page.locator('.aq-lollipop-stem').nth(4).click()
        await expect(page.getByTestId('chart-tooltip')).toBeVisible()
        await expect(page.getByTestId('chart-tooltip')).toContainText(/present|حاضر/)

        await page.getByRole('button', { name: dir === 'rtl' ? 'القوى العاملة' : 'Workforce', exact: true }).click()
        expect(await overflow(page)).toBeLessThanOrEqual(1)
        await expect(page.locator('.kpi-band')).toBeHidden()
        await expect(page.locator('select.mobile-rail-select')).toBeVisible()
        const card = page.locator('.queue-card').first()
        await expect(card).toBeVisible()
        const cardBox = await card.boundingBox()
        expect(cardBox?.height ?? 0).toBeGreaterThanOrEqual(80)
        expect(cardBox?.y ?? 999).toBeLessThan(844 * 0.25)
      })
    }
  }
}
