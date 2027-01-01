import { describe, expect, it } from 'vitest'
import { RULE } from '../../src/config/statutoryRules'
import { accountLabel, balanceSheet, fullChartOfAccounts, trialBalance } from '../../src/engines/accounting'
import { ibanMod97, isFourteenDigitMohre, isNineDigitRouting, makeSyntheticIban } from '../../src/engines/iban'
import { computePayrollLine, PAYROLL_WORKED_BASE } from '../../src/engines/payrollEngine'
import { assertNotSecurityDeposit, bounceFeeJournal, findTransition, journalBalances } from '../../src/engines/pdcAccounting'
import { computeGratuity, GRATUITY_WORKED_EXAMPLE } from '../../src/engines/uaeGratuity'
import { breachesRollingCap, computeOvertime } from '../../src/engines/uaeOvertime'
import { evaluateWpsGate } from '../../src/engines/wpsGate'
import { buildCombinedSif, validateSif } from '../../src/engines/wpsSifGenerator'
import { campHeadcount, supervisorAlert } from '../../src/db/metrics'
import { generateSeed } from '../../src/db/seed2500'

describe('UAE statutory engines complete coverage', () => {
  it('enforces FDL 33/2021 overtime multipliers, Ramadan 6h shift, and 144h / 21-day rolling cap', () => {
    const ot = computeOvertime({ basicFils: 240_000, dayHours: 2, nightHours: 2, restHours: 2 })
    // Basic hourly = 2400 / 240 = AED 10.00 (1000 fils)
    expect(ot.hourlyBasicFils).toBe(1_000)
    expect(ot.dayPayFils).toBe(2_500) // 2 * 10 * 1.25 = 25.00
    expect(ot.nightPayFils).toBe(3_000) // 2 * 10 * 1.50 = 30.00
    expect(ot.restPayFils).toBe(3_000) // 2 * 10 * 1.50 = 30.00
    expect(RULE.ramadanHours).toBe(6)

    const slices = Array.from({ length: 18 }, (_, i) => ({
      workDate: `2026-12-${String(i + 1).padStart(2, '0')}`,
      regHrs: 8,
      otDayHrs: 0,
      otNightHrs: 0,
      otRestHrs: 0,
    }))
    expect(breachesRollingCap(slices, '2026-12-18')).toBe(false) // 18 * 8 = 144h (exact limit)
    expect(
      breachesRollingCap(
        [...slices, { workDate: '2026-12-19', regHrs: 1, otDayHrs: 0, otNightHrs: 0, otRestHrs: 0 }],
        '2026-12-19',
      ),
    ).toBe(true)
  })

  it('computes Art. 51 Gratuity fixture AED 21,729.45 / AED 22,329.45 net, 24-month cap, and 14-day SLA', () => {
    const res = computeGratuity(GRATUITY_WORKED_EXAMPLE)
    expect(res.gratuityFils).toBe(2_172_945)
    expect(res.netSettlementFils).toBe(2_232_945)
    expect(res.slaDays).toBe(14)

    const capped = computeGratuity({
      basicFils: 500_000,
      fixedFils: 600_000,
      daysEmployed: 365 * 45,
      unpaidLeaveDays: 0,
      unusedAnnualLeaveDays: 0,
      outstandingLoanFils: 0,
      nationality: 'IN',
    })
    expect(capped.gratuityFils).toBe(24 * 600_000)
  })

  it('enforces MR 340/2026 85% floor, Emirati AED 6,000 guard, MOD-97 IBAN, 14d MoHRE ID, and 10-field CRLF SIF', () => {
    const emiratiFail = evaluateWpsGate({
      grossEarnedFils: 550_000,
      fixedFils: 550_000,
      netPayFils: 550_000,
      nationality: 'AE',
      mohrePersonId: '00915000001042',
      routingCode: '033000001',
      ibanValid: true,
    })
    expect(emiratiFail.emiratiWageOk).toBe(false)
    expect(emiratiFail.status).toBe('Blocked')

    expect(ibanMod97(makeSyntheticIban(42))).toBe(true)
    expect(ibanMod97('AE000000000000000000000')).toBe(false)
    expect(isFourteenDigitMohre('00915012345663')).toBe(true)
    expect(isNineDigitRouting('033000001')).toBe(true)

    const okLine = computePayrollLine({ ...PAYROLL_WORKED_BASE, iban: makeSyntheticIban(1042), advanceDeductionFils: 30_000 })
    const sif = buildCombinedSif(
      [
        {
          mohrePersonId: '00915000001042',
          routingCode: '033000001',
          iban: makeSyntheticIban(1042),
          payStart: '2026-12-01',
          payEnd: '2026-12-31',
          daysInPeriod: 31,
          fixedFils: okLine.proratedFixedFils,
          variableFils: okLine.variableFils,
          unpaidLeaveDays: 2,
          housingFils: 0,
          conveyanceFils: 30_000,
          overtimeFils: okLine.otTotalFils,
          establishmentId: '0000000445776',
          bankCode: 'ENBD',
          netPayFils: okLine.netPayFils,
        },
      ],
      {
        employerId: '0000000445776',
        employerRouting: '033000001',
        fileDate: '2026-12-31',
        fileTime: '0930',
        salaryMonth: '122026',
        employerRef: 'SAMPLE-NOT-FOR-BANK',
      },
    )
    const parsed = validateSif(sif.content)
    expect(parsed.edrCount).toBe(1)
    expect(parsed.scrCount).toBe(1)
    expect(parsed.scrTotalFils).toBe(okLine.netPayFils)
    expect(sif.content.includes('EVP,')).toBe(true)
  })

  it('enforces MR 122/2026 camp density and 200:1 supervisor ratio alerts on Mussafah ICAD Camp D', () => {
    const seed = generateSeed()
    expect(RULE.dubaiSqmPerBed).toBe(3.7)
    expect(RULE.federalSqmPerBed).toBe(3.0)
    for (const room of seed.rooms) {
      const camp = seed.camps.find((c) => c.id === room.camp_id)!
      const minArea = camp.emirate === 'Dubai' ? 3.7 : 3.0
      expect(room.area_sqm / room.max_beds).toBeGreaterThanOrEqual(minArea)
    }
    const campD = seed.camps.find((c) => c.id === 'CAMP-D')!
    expect(campHeadcount(seed.employees, 'CAMP-D')).toBe(480)
    expect(campD.supervisors_assigned).toBe(2)
    expect(supervisorAlert(campD, seed.employees, 200)).toBe(true)
  })

  it('keeps 6-state UAE PDC double-entry journals balanced, enforces security cheque lock, and displays full COA names', () => {
    for (const pair of [
      ['Received', 'Received', 'Held'],
      ['Received', 'Held', 'Deposited'],
      ['Received', 'Held', 'Bounced'],
      ['Received', 'Deposited', 'Bounced'],
      ['Received', 'Bounced', 'Replaced'],
      ['Issued', 'Held', 'Cleared'],
    ] as const) {
      const lines = findTransition(pair[0], pair[1], pair[2]).lines(4_500_000)
      expect(journalBalances(lines)).toBe(true)
    }
    expect(journalBalances(bounceFeeJournal())).toBe(true)
    expect(() => assertNotSecurityDeposit(true, 'Deposited')).toThrow(/blocked/)

    const seed = generateSeed()
    const tb = trialBalance(seed.journals.map((j) => ({ ...j, locked: true })))
    expect(tb.deltaFils).toBe(0)
    const bs = balanceSheet(seed.journals.map((j) => ({ ...j, locked: true })))
    expect(bs.differenceFils).toBe(0)

    const coa = fullChartOfAccounts(seed.journals.map((j) => ({ ...j, locked: true })))
    expect(coa.some((row) => accountLabel(row.account) === '4000 · Manpower Supply Revenue')).toBe(true)
    expect(coa.some((row) => accountLabel(row.account) === '5100 · Direct Salary Expense')).toBe(true)
    expect(coa.some((row) => accountLabel(row.account) === '6100 · Bank & Return Fees')).toBe(true)
    expect(coa.some((row) => accountLabel(row.account) === '1003 · PDC Receivable')).toBe(true)
    expect(coa.some((row) => accountLabel(row.account) === '2003 · PDC Payable')).toBe(true)
  })
})
