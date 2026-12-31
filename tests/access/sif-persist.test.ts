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

  it('reseeds cleanly when the stored seed version is older', async () => {
    const repo = createIndexedDbRepo()
    await repo.bootstrap()
    const pay = { role: 'Payroll Officer' as const, userId: 'pay', employeeId: null }
    await repo.lockTimeCards(pay)
    expect((await repo.getSnapshot()).settings.time_cards_locked).toBe(true)

    const Dexie = (await import('dexie')).default
    const db = new Dexie('aqionworkforce-erp')
    db.version(6).stores({ meta: 'key', blobs: 'key' })
    await db.table('meta').put({ key: 'seed_version', value: '6' })
    db.close()

    const reloaded = createIndexedDbRepo()
    const boot = await reloaded.bootstrap()
    expect(boot.reseeded).toBe(true)
    expect(boot.snapshot.settings.time_cards_locked).toBe(false)
    expect(boot.snapshot.employees).toHaveLength(2500)
  })
})
