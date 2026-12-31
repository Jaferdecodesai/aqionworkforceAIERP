import { describe, expect, it } from 'vitest'
import { createMemoryRepo } from '../../src/db/indexedDbAdapter'
import { balanceSheet } from '../../src/engines/accounting'

function sheet(repo: Awaited<ReturnType<typeof createMemoryRepo>>) {
  return repo.getSnapshot().then((snap) => balanceSheet(snap.journals.map((j) => ({ ...j, locked: true }))))
}

describe('balance sheet equation', () => {
  it('keeps assets equal to liabilities plus equity through payroll and the bounce', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const opening = await sheet(repo)
    expect(opening.differenceFils).toBe(0)

    const pay = { role: 'Payroll Officer' as const, userId: 'pay', employeeId: null }
    await repo.clearPayrollExceptions(pay)
    await repo.lockTimeCards(pay)
    await repo.runPayroll(pay)
    await repo.buildSif(pay)
    await repo.postPayrollGl(pay)
    const afterPayroll = await sheet(repo)
    expect(afterPayroll.differenceFils).toBe(0)
    console.log(`after_payroll assets=${afterPayroll.assetsFils} liabilities=${afterPayroll.liabilitiesFils} equity=${afterPayroll.equityFils}`)

    const books = { role: 'Accountant' as const, userId: 'acc', employeeId: null }
    await repo.transitionPdc(books, 'PDC-45000', 'Bounced')
    const afterBounce = await sheet(repo)
    expect(afterBounce.differenceFils).toBe(0)
    console.log(`after_bounce assets=${afterBounce.assetsFils} liabilities=${afterBounce.liabilitiesFils} equity=${afterBounce.equityFils}`)
  })
})
