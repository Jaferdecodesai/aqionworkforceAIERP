import { test, expect, type Page } from '@playwright/test'

const base = 'http://127.0.0.1:4173'

async function boot(page: Page, path = '/') {
  await page.goto(`${base}${path}`)
  await expect(page.getByText('Demo Sandbox · Sample data')).toBeVisible({ timeout: 20000 })
}

async function persona(page: Page, label: string) {
  await page.getByRole('button', { name: 'Open demo persona switcher' }).click()
  await page.getByRole('button', { name: label, exact: true }).click()
}

test('script 1 camp transfer and supervisor alert', async ({ page }) => {
  await boot(page)
  const before = await page.getByTestId('pending-count').innerText()
  await page.getByRole('button', { name: 'Camps', exact: true }).click()
  await expect(page.getByText('Ratio alert')).toBeVisible()
  await page.getByTestId('assign-supervisor').click()
  await expect(page.getByText('Verified').first()).toBeVisible()
  await page.getByTestId('approve-transfer').click()
  await expect(page.getByText('TRANSFER APPROVED')).toBeVisible()
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  const after = await page.getByTestId('pending-count').innerText()
  expect(Number(after.split(' ')[0])).toBe(Number(before.split(' ')[0]) - 1)
})

test('script 2 ESS overtime through payroll and GL', async ({ page }) => {
  await boot(page, '/ess')
  await page.getByRole('button', { name: 'requests' }).click()
  await page.getByTestId('submit-ot').click()
  await expect(page.getByText('Request sent for approval')).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await boot(page, '/attendance')
  await persona(page, 'Site Manager')
  await page.getByTestId('approve-ot').click()
  await page.getByRole('button', { name: 'Payroll', exact: true }).click()
  await persona(page, 'Payroll Officer')
  await page.getByTestId('clear-payroll').click()
  await expect(page.getByTestId('ot-EMP-1042')).toContainText('11250 fils')
  await page.getByTestId('download-sif').click()
  await page.getByTestId('post-gl').click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await page.goto('http://127.0.0.1:4173/finance')
  await page.getByRole('button', { name: 'Journal Entries' }).click()
  await expect(page.getByText('JV-PAY-122026')).toBeVisible()
  await expect(page.getByText(/difference AED 0.00/)).toBeVisible()
})

test('script 3 exit settlement amounts', async ({ page }) => {
  await boot(page, '/workforce')
  await persona(page, 'HR Manager')
  await page.getByRole('button', { name: 'Final Settlement' }).click()
  await expect(page.getByText('AED 21,729.45')).toBeVisible()
  await expect(page.getByText('AED 22,329.45')).toBeVisible()
  await expect(page.getByText('Exit date 31 Dec 2026')).toBeVisible()
  await page.getByTestId('settle-exit').click()
  await expect(page.getByRole('status')).toContainText('Saved')
})

test('script 4 PDC bounce', async ({ page }) => {
  await boot(page, '/finance')
  await persona(page, 'Accountant')
  await page.getByRole('button', { name: 'PDC Register' }).click()
  await page.getByRole('row', { name: /PDC-45000/ }).click()
  await expect(page.getByText('Deposited → Cleared or Bounced')).toBeVisible()
  await page.getByTestId('bounce-pdc').click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await expect(page.getByRole('row', { name: /PDC-45000/ })).toContainText('Bounced')
})

test('script 5 document expiry renew persists', async ({ page }) => {
  await boot(page, '/workforce')
  await persona(page, 'HR Manager')
  const before = Number(await page.getByTestId('expiry-count').innerText())
  await page.getByTestId('renew-visa').click()
  await expect(page.getByRole('status')).toContainText('Saved')
  const after = Number(await page.getByTestId('expiry-count').innerText())
  expect(after).toBe(before - 1)
  await page.reload()
  await expect(page.getByTestId('expiry-count')).toHaveText(String(after))
})

test('script 6 theme, rtl, search, keyboard, widths', async ({ page }) => {
  await boot(page)
  await page.getByRole('button', { name: 'Toggle theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian')
  await page.getByRole('button', { name: 'Toggle Arabic' }).click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await page.keyboard.press('Control+K')
  await page.getByLabel('Search staff, camps, PDCs').fill('EMP-1042')
  await expect(page.getByRole('button', { name: /EMP-1042/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByText('Demo Sandbox · Sample data')).toBeVisible()
  for (const width of [1720, 1440, 1100, 800, 620, 390, 375, 320]) {
    await page.setViewportSize({ width, height: 900 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, `overflow at ${width}`).toBeLessThanOrEqual(1)
  }
})

test('directory virtualization keeps fewer than 30 rows', async ({ page }) => {
  await boot(page, '/workforce')
  const rows = await page.locator('.table-wrap tr.row').count()
  expect(rows).toBeGreaterThan(0)
  expect(rows).toBeLessThan(30)
})
