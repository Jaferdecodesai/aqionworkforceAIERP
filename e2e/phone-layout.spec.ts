import { test, expect, type Page } from '@playwright/test'

const base = 'http://127.0.0.1:4173'

async function assertPhoneLayout(page: Page, label: string) {
  await expect(page.locator('.sandbox')).toBeVisible({ timeout: 20000 })
  await expect(page.locator('.bottom-tabs')).toBeVisible()
  await expect(page.locator('.tabs')).toBeHidden()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, `overflow at ${label}`).toBeLessThanOrEqual(1)

  const headerRows = await page.locator('.shell, .shell-dark').evaluate((header) => {
    const kids = [...header.children].filter((node) => getComputedStyle(node).display !== 'none')
    const tops = kids.map((node) => Math.round(node.getBoundingClientRect().top))
    return new Set(tops).size
  })
  expect(headerRows, `header rows at ${label}`).toBe(1)

  const period = page.locator('.period-pill')
  if (await period.count()) {
    const wrap = await period.evaluate((node) => {
      const style = getComputedStyle(node)
      const range = document.createRange()
      range.selectNodeContents(node)
      return {
        whiteSpace: style.whiteSpace,
        textLines: range.getClientRects().length,
      }
    })
    expect(wrap.whiteSpace, `period pill wrap at ${label}`).toBe('nowrap')
    expect(wrap.textLines, `period pill wrapped at ${label}`).toBe(1)
  }
}

for (const width of [430, 480, 540, 600, 767]) {
  test(`phone layout holds at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`${base}/`)
    await assertPhoneLayout(page, `${width}px`)
  })
}

test('phone layout holds at 390px with 125% text zoom', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${base}/`)
  await expect(page.locator('.sandbox')).toBeVisible({ timeout: 20000 })
  await page.evaluate(() => {
    document.documentElement.style.setProperty('zoom', '1.25')
  })
  await assertPhoneLayout(page, '390px at 125% text zoom')
})
