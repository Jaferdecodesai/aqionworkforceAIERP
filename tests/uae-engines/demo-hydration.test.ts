import { describe, expect, it } from 'vitest'
import { createMemoryRepo } from '../../src/db/indexedDbAdapter'
import { musterRoll } from '../../src/db/metrics'
import { computePayrollBatch } from '../../src/engines/payrollEngine'
import { toPayrollInputs } from '../../src/db/payrollInputs'
import { trialBalance } from '../../src/engines/accounting'

describe('demo seed hydration', () => {
  it('rolls the 12-site muster up to the present KPI', async () => {
    const repo = createMemoryRepo()
    const { snapshot } = await repo.bootstrap()
    const rows = musterRoll(snapshot)
    expect(rows).toHaveLength(12)
    expect(rows.every((row) => row.present > 0 && row.timesheets === row.present)).toBe(true)
    expect(rows.reduce((sum, row) => sum + row.present, 0)).toBe(snapshot.attendancePresentToday)
    expect(snapshot.attendancePresentToday).toBe(2355)
  })

  it('opens payroll populated and reconciled with the engine', async () => {
    const repo = createMemoryRepo()
    const { snapshot } = await repo.bootstrap()
    expect(snapshot.payrollLines).toHaveLength(2500)
    expect(snapshot.payrollRuns[0]?.total_net_fils).toBe(snapshot.payrollLines.reduce((sum, line) => sum + line.net_fils, 0))
    expect(snapshot.payrollRuns[0]?.total_gross_fils).toBe(snapshot.payrollLines.reduce((sum, line) => sum + line.gross_fils, 0))
    expect(snapshot.payrollExceptions).toHaveLength(3)
    expect(snapshot.payrollLines.filter((line) => line.wps_status === 'Blocked')).toHaveLength(3)
    const inputs = toPayrollInputs(snapshot.employees, snapshot.timesheets, snapshot.ess, snapshot.loans, {
      forceAdvance: { 'EMP-0007': 200_000, 'EMP-0008': 180_000 },
      forceIban: { 'EMP-0009': 'AE000000000000000000000' },
    })
    const engine = computePayrollBatch(inputs, {
      floorBps: snapshot.settings.wps_floor_bps,
      denominator: snapshot.settings.wps_denominator,
      behaviour: snapshot.settings.wps_behaviour,
      status: 'UNVERIFIED',
      formulaLabel: '',
    })
    expect(engine.reduce((sum, line) => sum + line.netPayFils, 0)).toBe(snapshot.payrollRuns[0]?.total_net_fils)
    const tb = trialBalance(snapshot.journals.map((j) => ({ ...j, locked: true })))
    expect(tb.deltaFils).toBe(0)
  })
})
