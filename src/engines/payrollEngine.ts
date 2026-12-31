import { RULE } from '../config/statutoryRules'
import { DEFAULT_WPS_GATE, type WpsGateConfig } from '../config/wpsGateConfig'
import { computeOvertime, unpaidLeaveDeductionFils } from './uaeOvertime'
import { evaluateWpsGate } from './wpsGate'
import { ibanMod97, makeSyntheticIban } from './iban'
import type { Fils } from './money'

export interface PayrollEmployeeInput {
  employeeId: string
  basicFils: Fils
  transportFils: Fils
  foodFils: Fils
  housingFils: Fils
  unpaidLeaveDays: number
  dayOtHours: number
  nightOtHours: number
  restOtHours: number
  advanceDeductionFils: Fils
  nationality: string
  mohrePersonId: string
  routingCode: string
  iban: string
  establishmentId: string
  bankCode: string
}

export interface PayrollLineResult {
  employeeId: string
  fixedFils: Fils
  proratedFixedFils: Fils
  unpaidDeductionFils: Fils
  otDayFils: Fils
  otNightFils: Fils
  otRestFils: Fils
  otTotalFils: Fils
  grossEarnedFils: Fils
  advanceDeductionFils: Fils
  netPayFils: Fils
  variableFils: Fils
  wpsStatus: 'Verified' | 'Review' | 'Blocked'
  wpsReasons: string[]
  establishmentId: string
  bankCode: string
}

export function fixedWageFils(emp: Pick<PayrollEmployeeInput, 'basicFils' | 'transportFils' | 'foodFils' | 'housingFils'>): Fils {
  return emp.basicFils + emp.transportFils + emp.foodFils + emp.housingFils
}

export function computePayrollLine(emp: PayrollEmployeeInput, gate: WpsGateConfig = DEFAULT_WPS_GATE): PayrollLineResult {
  const fixedFils = fixedWageFils(emp)
  const unpaidDeductionFils = unpaidLeaveDeductionFils(fixedFils, emp.unpaidLeaveDays)
  const proratedFixedFils = fixedFils - unpaidDeductionFils
  const ot = computeOvertime({
    basicFils: emp.basicFils,
    dayHours: emp.dayOtHours,
    nightHours: emp.nightOtHours,
    restHours: emp.restOtHours,
  })
  const grossEarnedFils = proratedFixedFils + ot.totalOtFils
  const netPayFils = grossEarnedFils - emp.advanceDeductionFils
  const wps = evaluateWpsGate({
    grossEarnedFils,
    fixedFils,
    netPayFils,
    nationality: emp.nationality,
    mohrePersonId: emp.mohrePersonId,
    routingCode: emp.routingCode,
    ibanValid: ibanMod97(emp.iban),
  }, gate)
  return {
    employeeId: emp.employeeId,
    fixedFils,
    proratedFixedFils,
    unpaidDeductionFils,
    otDayFils: ot.dayPayFils,
    otNightFils: ot.nightPayFils,
    otRestFils: ot.restPayFils,
    otTotalFils: ot.totalOtFils,
    grossEarnedFils,
    advanceDeductionFils: emp.advanceDeductionFils,
    netPayFils,
    variableFils: ot.totalOtFils,
    wpsStatus: wps.status,
    wpsReasons: wps.reasons,
    establishmentId: emp.establishmentId,
    bankCode: emp.bankCode,
  }
}

export function computePayrollBatch(employees: PayrollEmployeeInput[], gate: WpsGateConfig = DEFAULT_WPS_GATE): PayrollLineResult[] {
  return employees.map((emp) => computePayrollLine(emp, gate))
}

/** PRD worked example. Advance 500.00 fails the default gross-earned floor; 300.00 passes. */
export const PAYROLL_WORKED_BASE: PayrollEmployeeInput = {
  employeeId: 'EMP-WORKED',
  basicFils: 180_000,
  transportFils: 30_000,
  foodFils: 30_000,
  housingFils: 0,
  unpaidLeaveDays: 2,
  dayOtHours: 10,
  nightOtHours: 4,
  restOtHours: 8,
  advanceDeductionFils: 50_000,
  nationality: 'IN',
  mohrePersonId: '00915000001042',
  routingCode: '033000001',
  iban: makeSyntheticIban(1042),
  establishmentId: '0000000445776',
  bankCode: 'ENBD',
}

export function workedExampleIban(): string {
  return PAYROLL_WORKED_BASE.iban
}

export { RULE }
