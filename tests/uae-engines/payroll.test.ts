import { describe, expect, it } from 'vitest'
import { computePayrollLine, PAYROLL_WORKED_BASE } from '../../src/engines/payrollEngine'
import { computeGratuity, GRATUITY_WORKED_EXAMPLE } from '../../src/engines/uaeGratuity'
import { computeOvertime } from '../../src/engines/uaeOvertime'
import { evaluateWpsGate } from '../../src/engines/wpsGate'
import { makeSyntheticIban, ibanMod97 } from '../../src/engines/iban'
import { buildSifFiles, sumSplitTotals, SIF_WATERMARK } from '../../src/engines/wpsSifGenerator'
import { generateSeed, seedFingerprint } from '../../src/db/seed2500'
import { pdcVault } from '../../src/db/metrics'
import { trialBalance } from '../../src/engines/accounting'
import { can, canReadEmployee } from '../../src/rbac/can'
import { createMemoryRepo } from '../../src/db/indexedDbAdapter'

describe('PRD worked examples', () => {
  it('matches overtime and payroll fils for the camp electrician', () => {
    const ot = computeOvertime({ basicFils: 180_000, dayHours: 10, nightHours: 4, restHours: 8 })
    expect(ot.dayPayFils).toBe(9_375)
    expect(ot.nightPayFils).toBe(4_500)
    expect(ot.restPayFils).toBe(9_000)
    expect(ot.totalOtFils).toBe(22_875)
    const line = computePayrollLine({ ...PAYROLL_WORKED_BASE, iban: makeSyntheticIban(1042) })
    expect(line.proratedFixedFils).toBe(224_000)
    expect(line.grossEarnedFils).toBe(246_875)
    expect(line.netPayFils).toBe(196_875)
    expect(line.wpsStatus).toBe('Blocked')
    const pass = computePayrollLine({ ...PAYROLL_WORKED_BASE, iban: makeSyntheticIban(1042), advanceDeductionFils: 30_000 })
    expect(pass.netPayFils).toBe(216_875)
    expect(pass.wpsStatus).toBe('Verified')
  })

  it('matches gratuity and net settlement', () => {
    const result = computeGratuity(GRATUITY_WORKED_EXAMPLE)
    expect(result.gratuityFils).toBe(2_172_945)
    expect(result.leaveEncashmentFils).toBe(180_000)
    expect(result.netSettlementFils).toBe(2_232_945)
  })

  it('uses a configurable 85% gate with gross-earned denominator and block behaviour', () => {
    const gate = evaluateWpsGate({
      grossEarnedFils: 246_875,
      fixedFils: 240_000,
      netPayFils: 196_875,
      nationality: 'IN',
      mohrePersonId: '00915000001042',
      routingCode: '033000001',
      ibanValid: true,
    })
    expect(gate.passesFloor).toBe(false)
    expect(gate.status).toBe('Blocked')
    expect(gate.formula).toContain('gross earned')
  })
})

describe('seed, vault, sif, access', () => {
  it('is deterministic and excludes bounced cheques from the vault', () => {
    const a = generateSeed()
    const b = generateSeed()
    expect(a.employees).toHaveLength(2500)
    expect(a.employees[0]?.id).toBe('EMP-0001')
    expect(a.employees[2499]?.id).toBe('EMP-2500')
    expect(seedFingerprint(a)).toBe(seedFingerprint(b))
    expect(seedFingerprint(a)).toBe('936dea96')
    expect(a.employees[1041]?.name_en).toBe('Amal Al-Mansoori')
    expect(ibanMod97(a.employees[1041]!.iban)).toBe(true)
    const vault = pdcVault(a.pdcs)
    expect(a.pdcs.some((p) => p.state === 'Bounced')).toBe(true)
    expect(vault.count).toBe(a.pdcs.filter((p) => !p.security && (p.state === 'Held' || p.state === 'Deposited')).length)
  })

  it('builds split SIF totals from net pay with valid IBANs', () => {
    const iban = makeSyntheticIban(7)
    const files = buildSifFiles([
      {
        mohrePersonId: '00915000000007',
        routingCode: '033000001',
        iban,
        payStart: '2026-12-01',
        payEnd: '2026-12-31',
        daysInPeriod: 31,
        fixedFils: 220_000,
        variableFils: 10_000,
        unpaidLeaveDays: 0,
        housingFils: 0,
        conveyanceFils: 30_000,
        overtimeFils: 10_000,
        establishmentId: '0000000445776',
        bankCode: 'ENBD',
        netPayFils: 200_000,
      },
      {
        mohrePersonId: '00915000000008',
        routingCode: '033000001',
        iban: makeSyntheticIban(8),
        payStart: '2026-12-01',
        payEnd: '2026-12-31',
        daysInPeriod: 31,
        fixedFils: 220_000,
        variableFils: 0,
        unpaidLeaveDays: 0,
        housingFils: 0,
        conveyanceFils: 30_000,
        overtimeFils: 0,
        establishmentId: '0000000445777',
        bankCode: 'DIB',
        netPayFils: 220_000,
      },
    ], {
      employerId: '0000000445776',
      employerRouting: '033000001',
      fileDate: '2026-12-31',
      fileTime: '0930',
      salaryMonth: '122026',
      employerRef: 'SAMPLE-NOT-FOR-BANK',
    })
    expect(files).toHaveLength(2)
    expect(files.every((f) => f.watermark === SIF_WATERMARK)).toBe(true)
    const totals = sumSplitTotals(files)
    expect(totals.edrCount).toBe(2)
    expect(totals.totalNetFils).toBe(420_000)
  })

  it('keeps trial balance at zero on the seed ledger', () => {
    const seed = generateSeed()
    const tb = trialBalance(seed.journals.map((j) => ({ ...j, locked: true })))
    expect(tb.deltaFils).toBe(0)
  })

  it('restricts ESS to its own employee record', () => {
    expect(can('Executive Viewer', 'workforce.write')).toBe(false)
    expect(can('Executive Viewer', 'camps.write')).toBe(false)
    expect(canReadEmployee('ESS Employee', 'EMP-1042', 'EMP-1042')).toBe(true)
    expect(canReadEmployee('ESS Employee', 'EMP-1042', 'EMP-0001')).toBe(false)
  })

  it('renews a visa and changes the 0-30 day count', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const before = (await repo.getSnapshot()).documents.filter((d) => d.status === 'Review' && d.expiry_date && d.expiry_date <= '2027-01-30').length
    const doc = (await repo.getSnapshot()).documents.find((d) => d.employee_id === 'EMP-0010' && d.doc_type === 'Visa')!
    await repo.renewDocument({ role: 'HR Manager', userId: 'hr', employeeId: null }, doc.id, '2028-12-31')
    const afterSnap = await repo.getSnapshot()
    const renewed = afterSnap.documents.find((d) => d.id === doc.id)!
    expect(renewed.status).toBe('Verified')
    const after = afterSnap.documents.filter((d) => d.status === 'Review' && d.expiry_date && d.expiry_date <= '2027-01-30').length
    expect(after).toBe(before - 1)
  })
})
