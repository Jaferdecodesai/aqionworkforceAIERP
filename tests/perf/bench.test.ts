import { describe, expect, it } from 'vitest'
import { generateSeed } from '../../src/db/seed2500'
import { buildSearchIndex, searchIndex } from '../../src/db/searchIndex'
import { createMemoryRepo } from '../../src/db/indexedDbAdapter'

describe('benchmarks', () => {
  it('searches 2,500 employees under 15ms after the index is built', () => {
    const index = buildSearchIndex(generateSeed())
    const started = performance.now()
    const hits = searchIndex(index, 'EMP-1042')
    const elapsed = performance.now() - started
    expect(hits[0]?.id).toBe('EMP-1042')
    expect(elapsed).toBeLessThan(15)
    console.log(`search_ms=${elapsed.toFixed(3)}`)
  })

  it('runs payroll calculation and SIF build under 200ms', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    await repo.clearPayrollExceptions({ role: 'Payroll Officer', userId: 'pay', employeeId: null })
    const actor = { role: 'Payroll Officer' as const, userId: 'pay', employeeId: null }
    await repo.lockTimeCards(actor)
    const started = performance.now()
    await repo.runPayroll(actor)
    const sif = await repo.buildSif(actor)
    const elapsed = performance.now() - started
    expect(sif.files.length).toBeGreaterThan(0)
    expect(elapsed).toBeLessThan(200)
    console.log(`payroll_sif_ms=${elapsed.toFixed(1)} files=${sif.files.length}`)
  })

  it('shows payroll totals for 2,500 employees in under 500ms of compute', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    await repo.clearPayrollExceptions({ role: 'Payroll Officer', userId: 'pay', employeeId: null })
    const actor = { role: 'Payroll Officer' as const, userId: 'pay', employeeId: null }
    await repo.lockTimeCards(actor)
    const started = performance.now()
    const result = await repo.runPayroll(actor)
    const elapsed = performance.now() - started
    expect(result.lines).toHaveLength(2500)
    expect(result.run.total_net_fils).toBeGreaterThan(0)
    expect(elapsed).toBeLessThan(500)
    console.log(`payroll_totals_ms=${elapsed.toFixed(1)}`)
  })
})
