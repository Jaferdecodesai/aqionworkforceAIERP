import { test, expect, type Page, type Download } from '@playwright/test'
import { readFileSync } from 'node:fs'

const base = 'http://127.0.0.1:4173'

async function boot(page: Page, path = '/') {
  await page.goto(`${base}${path}`)
  await expect(page.locator('.sandbox')).toBeVisible({ timeout: 20000 })
}

async function persona(page: Page, label: string) {
  await page.getByRole('button', { name: 'Open demo persona switcher' }).click()
  await page.getByRole('button', { name: label, exact: true }).click()
}

async function dismissSheet(page: Page) {
  const closeBtn = page.getByRole('button', { name: /Close inspector|إغلاق لوحة القرار/ })
  if (await closeBtn.isVisible()) {
    await closeBtn.click()
    return
  }
  const backBtn = page.getByRole('button', { name: /Back to detail|العودة إلى التفاصيل/ })
  if (await backBtn.isVisible()) await backBtn.click()
}

async function openRail(page: Page, name: string) {
  await expect(page.locator('.sandbox')).toBeVisible({ timeout: 20000 })
  await dismissSheet(page)
  await page.getByRole('button', { name, exact: true }).click()
}

async function openRecord(page: Page, name?: RegExp | string) {
  const inspector = page.locator('.inspector')
  if (await inspector.isVisible()) return
  const canvas = page.locator('.canvas')
  if (!(await canvas.isVisible())) {
    const card = name
      ? page.locator('.queue-card').filter({ hasText: name }).first()
      : page.locator('.queue-card').first()
    if (await card.isVisible()) await card.click()
    await expect(canvas).toBeVisible()
  }
  const openBtn = page.locator('.mobile-sticky-cta button')
  if (await openBtn.isVisible()) {
    await openBtn.click()
    await expect(inspector).toBeVisible()
  }
}

async function decision(page: Page) {
  await openRecord(page)
}

async function evidence(page: Page) {
  const canvas = page.locator('.canvas')
  if (await canvas.isVisible()) {
    const sheetClose = page.getByRole('button', { name: /Back to detail|العودة إلى التفاصيل/ })
    if (await sheetClose.isVisible()) await sheetClose.click()
    return
  }
  const card = page.locator('.queue-card').first()
  if (await card.isVisible()) await card.click()
  await expect(canvas).toBeVisible()
}

async function readDownload(download: Download): Promise<string> {
  const path = await download.path()
  return readFileSync(path!, 'utf8')
}

for (const width of [1440, 390] as const) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } })

    test('script 1 camp transfer and supervisor compliance', async ({ page }) => {
      await boot(page)
      const before = Number((await page.getByTestId('pending-count').innerText()).split(' ')[0])
      await page.getByRole('button', { name: 'Camps', exact: true }).click()
      await expect(page.getByText('480 Workers · 2/3 Supervisors')).toBeVisible()
      await expect(page.getByText('3 Pending transfers')).toBeVisible()
      await decision(page)
      await page.getByTestId('assign-supervisor').click()
      await expect(page.getByTestId('assign-supervisor')).toBeVisible()
      await evidence(page)
      await expect(page.getByText(/within the 200:1 review line/)).toBeVisible()
      await decision(page)
      await expect(page.locator('.inspector').getByText('Al Muhaisnah Camp A').first()).toBeVisible()
      await expect(page.locator('.inspector').getByText('Al Quoz Camp B').first()).toBeVisible()
      await page.getByTestId('approve-transfer').click()
      await expect(page.getByText('TRANSFER APPROVED', { exact: true })).toBeVisible()
      await expect(page.getByTestId('mohre-flag')).toContainText('GST receipt')
      const receipt = await page.getByTestId('mohre-flag').innerText()
      expect(receipt).toMatch(/1[2-9]:\d{2}:\d{2} GST/)
      await evidence(page)
      await expect(page.getByText('Transfer Request (Approved)')).toBeVisible()
      await expect(page.getByTestId('gst-receipt')).toContainText('12:10:14 GST')
      await page.getByRole('button', { name: 'Overview', exact: true }).click()
      const after = Number((await page.getByTestId('pending-count').innerText()).split(' ')[0])
      expect(after).toBe(before - 1)
    })

    test('script 2 ESS overtime payroll SIF and GL', async ({ page }) => {
      await boot(page, '/ess')
      await page.getByRole('button', { name: 'requests' }).click()
      await page.getByLabel('Hours').fill('4')
      await page.getByLabel('Arabic note').fill('أطلب اعتماد 4 ساعات إضافية نهارية.')
      await page.getByTestId('submit-ot').click()
      await expect(page.getByRole('status')).toContainText('Request sent for approval')
      await page.getByRole('button', { name: 'Sign out' }).click()
      await expect(page).toHaveURL(/\/$/)
      await page.getByRole('button', { name: 'Attendance', exact: true }).click()
      await persona(page, 'Payroll Officer')
      await openRail(page, 'ESS Requests Queue')
      await evidence(page)
      const otRow = page.getByRole('row', { name: /4 hours of daytime overtime/ })
      if (await otRow.isVisible()) await otRow.click()
      else await openRecord(page, /4 hours of daytime overtime|Overtime/)
      await decision(page)
      await expect(page.locator('.inspector').getByText('أطلب اعتماد 4 ساعات إضافية نهارية.').first()).toBeVisible()
      await expect(page.locator('.inspector').getByText('Request approval for 4 hours of daytime overtime.').first()).toBeVisible()
      await expect(page.getByText('Requested hours: 4')).toBeVisible()
      await expect(page.getByTestId('ot-cap-warning')).toHaveText('exceeds configured daily OT cap (UNVERIFIED rule)')
      await page.getByTestId('approve-ot').click()
      await expect(page.getByRole('status')).toContainText('Saved')
      await expect(page.getByTestId('approve-ot')).toHaveCount(0)
      await dismissSheet(page)
      await page.getByRole('button', { name: 'Payroll', exact: true }).click()
      await persona(page, 'Payroll Officer')
      await decision(page)
      await expect(page.getByTestId('lock-cards')).toBeDisabled()
      await expect(page.getByTestId('payroll-exception')).toBeVisible()
      await page.getByTestId('clear-payroll').click()
      if (width === 1440) await expect(page.locator('.kpi').filter({ hasText: 'Blocked lines' })).toContainText('0')
      else {
        await page.getByRole('button', { name: /Close inspector|إغلاق لوحة القرار/ }).click()
        await expect(page.getByRole('button', { name: /Blocked|موقوف/ })).toContainText('0')
        await page.locator('.filters').getByRole('button', { name: /^(All|الكل)/ }).click()
        await openRecord(page)
      }
      await expect(page.getByTestId('lock-cards')).toBeEnabled()
      await page.getByTestId('lock-cards').click()
      await expect(page.getByTestId('lock-cards')).toContainText('Time cards locked')
      await page.getByTestId('run-payroll').click()
      await expect(page.getByTestId('run-state')).toContainText('Locked')
      if (width === 1440) {
        await expect(page.getByText('Net payroll')).toBeVisible()
        await expect(page.locator('.kpi').filter({ hasText: 'Net payroll' })).not.toContainText('—')
      } else {
        await expect(page.getByTestId('run-state')).toContainText('Locked')
      }
      await expect(page.getByTestId('ot-EMP-1042')).toContainText('AED')
      const downloads: Download[] = []
      page.on('download', (item) => downloads.push(item))
      await page.getByTestId('download-sif').click()
      await expect.poll(() => downloads.length).toBe(1)
      const text = await readDownload(downloads[0]!)
      expect(text.startsWith('SAMPLE')).toBe(false)
      expect(text.includes('SAMPLE - not for bank submission')).toBe(false)
      expect(text.endsWith('\r\n')).toBe(true)
      const rows = text.trimEnd().split('\r\n')
      const count = rows.filter((row) => row.startsWith('EDR,')).length
      const scr = rows.find((row) => row.startsWith('SCR,'))!
      expect(Number(scr.split(',')[6])).toBe(2500)
      expect(count).toBe(2500)
      await page.getByTestId('post-gl').click()
      await expect(page.getByTestId('run-state')).toContainText('Posted')
      await page.goto(`${base}/finance`)
      await openRail(page, 'Journal Entries')
      await evidence(page)
      await expect(page.getByText('JV-PAY-122026')).toBeVisible()
      await expect(page.getByText(/difference AED 0.00/)).toBeVisible()
    })

    test('script 3 exit clearance settlement and rejoin', async ({ page }) => {
      await boot(page, '/workforce')
      await persona(page, 'HR Manager')
      await openRail(page, 'Exit & Clearance')
      await decision(page)
      await page.getByTestId('initiate-exit').click()
      await expect(page.getByTestId('exit-initiated')).toContainText('EMP-2210')
      await expect(page.getByTestId('settle-exit')).toBeDisabled()
      for (const dept of ['site', 'camp', 'hr', 'finance']) await page.getByTestId(`clear-${dept}`).click()
      await openRail(page, 'Final Settlement')
      await decision(page)
      await expect(page.getByText('AED 21,729.45')).toBeVisible()
      await expect(page.getByText('AED 1,800.00')).toBeVisible()
      await expect(page.getByText('AED 22,329.45')).toBeVisible()
      await expect(page.getByText('14-day SLA')).toBeVisible()
      await expect(page.getByTestId('settle-exit')).toBeEnabled()
      await page.getByTestId('settle-exit').click()
      await expect(page.getByTestId('settlement-result')).toContainText('AED 22,329.45')
      const pdf = page.waitForEvent('download')
      await page.getByTestId('export-ff').click()
      expect((await pdf).suggestedFilename()).toContain('final-settlement')
      await openRail(page, 'Re-Join')
      await expect(page.getByRole('button', { name: /Sample Exit Supervisor/ })).toBeVisible()
      await decision(page)
      await page.getByTestId('rejoin').click()
      await expect(page.getByTestId('rejoin-status')).toContainText('Re-Joined')
      await expect(page.getByTestId('rejoin-status')).toContainText('15 Jan 2027')
    })

    test('script 4 PDC bounce and statements', async ({ page }) => {
      await boot(page, '/finance')
      await persona(page, 'Accountant')
      await openRail(page, 'PDC Register')
      await evidence(page)
      const pdcRow = page.getByRole('row', { name: /PDC-45000/ })
      if (await pdcRow.isVisible()) await pdcRow.click()
      else await openRecord(page, /PDC-45000/)
      await decision(page)
      page.once('dialog', (dialog) => dialog.accept())
      await page.getByTestId('bounce-pdc').click()
      await expect(page.locator('.inspector')).toContainText('Bounced')
      await openRail(page, 'Journal Entries')
      await evidence(page)
      await expect(page.getByText('JV-PDC-45000-Bounced')).toBeVisible()
      await expect(page.getByText('JV-PDC-45000-FEE')).toBeVisible()
      await expect(page.getByText('AED 100.00').first()).toBeVisible()
      await openRail(page, 'Bank Reconciliation')
      await evidence(page)
      await expect(page.getByRole('row', { name: /PDC-45000/ })).toContainText('Bounced')
      await openRail(page, 'Journal Entries')
      await evidence(page)
      const feeRow = page.getByRole('row', { name: /JV-PDC-45000-FEE/ })
      if (await feeRow.isVisible()) await feeRow.click()
      else await openRecord(page, /JV-PDC-45000-FEE/)
      await decision(page)
      await expect(page.locator('.inspector')).toContainText('Bank & Return Fees')
      await expect(page.locator('.inspector')).toContainText('Bank Account')
      await openRail(page, 'AP/AR Aging')
      await evidence(page)
      await expect(page.getByRole('row', { name: /INV-45000/ })).toContainText('Reopened')
      await expect(page.getByRole('row', { name: /INV-45000/ })).toContainText('INV-45000')
      await openRail(page, 'Financial Statements')
      await expect(page.getByTestId('balance-equation')).toContainText('difference AED 0.00')
      const assets = await page.getByTestId('bs-assets').innerText()
      const liabilities = await page.getByTestId('bs-liabilities').innerText()
      const equity = await page.getByTestId('bs-equity').innerText()
      expect(assets && liabilities && equity).toBeTruthy()
    })

    test('script 5 document expiry renew persists', async ({ page }) => {
      await boot(page, '/workforce')
      await persona(page, 'HR Manager')
      await openRail(page, 'Doc Expiries')
      await evidence(page)
      await page.getByRole('button', { name: '0-30 Days' }).click()
      await expect(page.getByRole('button', { name: '31-60 Days' })).toBeVisible()
      await expect(page.getByRole('button', { name: '61-90 Days' })).toBeVisible()
      const before = await page.locator('tbody tr').count()
      expect(before).toBe(38)
      const expiryRow = page.getByRole('row', { name: /EMP-0010/ })
      if (await expiryRow.isVisible()) await expiryRow.click()
      else await openRecord(page, /EMP-0010/)
      await decision(page)
      await expect(page.getByTestId('expiry-count')).toHaveText('38')
      await expect(page.getByTestId('renew-status')).toContainText('Review')
      await page.getByTestId('renew-visa').click()
      await expect(page.getByTestId('renew-status')).toContainText('Verified')
      await evidence(page)
      await expect(page.getByRole('row', { name: /EMP-0010/ })).toContainText('Verified')
      if (width === 1440) await expect(page.getByTestId('expiry-count')).toHaveText('37')
      await page.getByTestId('filter-verified').click()
      await evidence(page)
      await expect(page.getByRole('row', { name: /EMP-0010/ })).toContainText('Verified')
      await expect(page.locator('tbody tr').filter({ hasText: 'Review' })).toHaveCount(0)
      if (width !== 1440) {
        await page.getByRole('button', { name: /← Queue|← القائمة/ }).click()
        await expect(page.getByRole('button', { name: /Expiring|قارب/ })).toContainText('37')
      }
      await page.reload()
      await expect(page.getByRole('button', { name: 'Open demo persona switcher' })).toHaveText('HR')
      await openRail(page, 'Doc Expiries')
      if (width === 1440) {
        await evidence(page)
        await expect(page.getByTestId('expiry-count')).toHaveText('37')
      } else {
        await expect(page.getByRole('button', { name: /Expiring|قارب/ })).toContainText('37')
      }
    })

    test('script 6 theme rtl search keyboard overflow', async ({ page }) => {
      await boot(page)
      await page.getByRole('button', { name: 'Toggle theme' }).click()
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'obsidian')
      await page.getByRole('button', { name: 'Toggle theme' }).click()
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
      for (const name of ['Overview', 'Toggle theme', 'Toggle Arabic', 'Export attendance']) {
        const box = await page.getByRole('button', { name, exact: true }).boundingBox()
        expect(box?.height ?? 0, name).toBeGreaterThanOrEqual(44)
        expect(box?.width ?? 0, name).toBeGreaterThanOrEqual(44)
      }
      const period = await page.getByRole('button', { name: 'Last 30 days ▾' }).boundingBox()
      expect(period?.height ?? 0).toBeGreaterThanOrEqual(44)
      expect(period?.width ?? 0).toBeGreaterThanOrEqual(44)
      const searchBox = await page.locator('.search-pill').boundingBox()
      expect(searchBox?.height ?? 0).toBeGreaterThanOrEqual(44)
      await page.keyboard.press('ArrowRight')
      await expect(page.getByRole('button', { name: 'Workforce', exact: true })).toHaveClass(/active/)
      await page.getByRole('button', { name: 'Toggle Arabic' }).click()
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      await expect(page.getByRole('button', { name: 'نظرة عامة' })).toBeVisible()
      await page.getByRole('button', { name: 'نظرة عامة' }).click()
      await expect(page.locator('bdi[dir="ltr"]').filter({ hasText: width === 1440 ? 'of' : '/' }).first()).toBeVisible()
      await page.getByRole('button', { name: 'القوى العاملة' }).click()
      await evidence(page)
      await expect(page.locator('bdi[dir="ltr"]').filter({ hasText: 'EMP-0001' }).first()).toBeVisible()
      await expect(page.locator('bdi[dir="ltr"]').filter({ hasText: /^AE/ })).toBeVisible()
      await expect(page.locator('bdi[dir="ltr"]').filter({ hasText: '+971' })).toBeVisible()
      await page.keyboard.press('Control+K')
      await page.getByLabel(/Search staff, camps, PDCs|ابحث عن الموظفين أو السكن أو الشيكات/).fill('EMP-1042')
      await expect(page.getByRole('button', { name: /EMP-1042/ })).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog', { name: /Command search|بحث الأوامر/ })).toHaveCount(0)
      await page.keyboard.press('Control+K')
      await page.getByLabel(/Search staff, camps, PDCs|ابحث عن الموظفين أو السكن أو الشيكات/).fill('Sonapur')
      const searchDialog = page.getByRole('dialog', { name: /Command search|بحث الأوامر/ })
      await expect(searchDialog.getByRole('button', { name: 'Al Muhaisnah Camp A' })).toBeVisible()
      await expect(searchDialog.getByRole('button', { name: 'Al Quoz Camp B' })).toHaveCount(0)
      await page.keyboard.press('Escape')
      for (const sweep of [1440, 1100, 800, 620, 375]) {
        await page.setViewportSize({ width: sweep, height: 900 })
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(overflow, `overflow at ${sweep}`).toBeLessThanOrEqual(1)
      }
    })
  })
}
