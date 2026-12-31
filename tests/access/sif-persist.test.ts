import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createIndexedDbRepo } from '../../src/db/indexedDbAdapter'

describe('sif persistence', () => {
  it('keeps sif_built after a reload from IndexedDB', async () => {
    const repo = createIndexedDbRepo()
    await repo.bootstrap()
    const pay = { role: 'Payroll Officer' as const, userId: 'pay', employeeId: null }
    await repo.clearPayrollExceptions(pay)
    await repo.lockTimeCards(pay)
    await repo.runPayroll(pay)
    await repo.buildSif(pay)
    expect((await repo.getSnapshot()).payrollRuns[0]?.sif_built).toBe(true)

    const reloaded = createIndexedDbRepo()
    const boot = await reloaded.bootstrap()
    expect(boot.reseeded).toBe(false)
    expect(boot.snapshot.payrollRuns[0]?.sif_built).toBe(true)
  })
})
