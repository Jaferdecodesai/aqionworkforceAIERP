import { DEMO_PAY_END, DEMO_PAY_START } from '../config/demoClock'
import type { PayrollEmployeeInput } from '../engines/payrollEngine'
import type { SifEmployeeLine } from '../engines/wpsSifGenerator'
import type { Employee, EssRequest, Loan, Timesheet } from './schema'

export function approvedOtHours(timesheets: Timesheet[], ess: EssRequest[], employeeId: string): { day: number; night: number; rest: number } {
  let day = 0
  let night = 0
  let rest = 0
  for (const ts of timesheets) {
    if (ts.employee_id !== employeeId || !ts.approved) continue
    if (ts.work_date < DEMO_PAY_START || ts.work_date > DEMO_PAY_END) continue
    day += ts.ot_day_hrs
    night += ts.ot_night_hrs
    rest += ts.ot_rest_hrs
  }
  void ess
  return { day, night, rest }
}

/** Single-pass O(E + T + L) builder for 2,500-worker payroll calculation. */
export function toPayrollInputs(
  employees: Employee[],
  timesheets: Timesheet[],
  ess: EssRequest[],
  loans: Loan[],
  opts?: { forceAdvance?: Record<string, number>; forceIban?: Record<string, string> },
): PayrollEmployeeInput[] {
  void ess
  const otByEmp = new Map<string, { day: number; night: number; rest: number }>()
  const unpaidByEmp = new Map<string, number>()
  for (const ts of timesheets) {
    if (ts.work_date < DEMO_PAY_START || ts.work_date > DEMO_PAY_END) continue
    if (ts.status === 'Unpaid') {
      unpaidByEmp.set(ts.employee_id, (unpaidByEmp.get(ts.employee_id) ?? 0) + 1)
    }
    if (ts.approved && (ts.ot_day_hrs || ts.ot_night_hrs || ts.ot_rest_hrs)) {
      const acc = otByEmp.get(ts.employee_id) ?? { day: 0, night: 0, rest: 0 }
      acc.day += ts.ot_day_hrs
      acc.night += ts.ot_night_hrs
      acc.rest += ts.ot_rest_hrs
      otByEmp.set(ts.employee_id, acc)
    }
  }

  const loanByEmp = new Map<string, number>()
  for (const loan of loans) {
    if (loan.status === 'Open' && !loanByEmp.has(loan.employee_id)) {
      loanByEmp.set(loan.employee_id, loan.emi_fils)
    }
  }

  const inputs: PayrollEmployeeInput[] = []
  for (const e of employees) {
    if (e.status === 'Pending') continue
    const ot = otByEmp.get(e.id) ?? { day: 0, night: 0, rest: 0 }
    inputs.push({
      employeeId: e.id,
      basicFils: e.basic_fils,
      transportFils: e.transport_fils,
      foodFils: e.food_fils,
      housingFils: e.housing_fils,
      unpaidLeaveDays: unpaidByEmp.get(e.id) ?? 0,
      dayOtHours: ot.day,
      nightOtHours: ot.night,
      restOtHours: ot.rest,
      advanceDeductionFils: opts?.forceAdvance?.[e.id] ?? loanByEmp.get(e.id) ?? 0,
      nationality: e.nationality,
      mohrePersonId: e.mohre_person_id,
      routingCode: e.routing_code,
      iban: opts?.forceIban?.[e.id] ?? e.iban,
      establishmentId: e.establishment_id,
      bankCode: e.bank_code,
    })
  }
  return inputs
}

/** O(N) SIF mapper using Map index by employee ID. */
export function toSifLines(
  employees: Employee[],
  lines: { employeeId: string; proratedFixedFils: number; variableFils: number; netPayFils: number; otTotalFils: number }[],
): SifEmployeeLine[] {
  const empById = new Map<string, Employee>()
  for (const emp of employees) empById.set(emp.id, emp)
  return lines.map((line) => {
    const emp = empById.get(line.employeeId)!
    return {
      mohrePersonId: emp.mohre_person_id,
      routingCode: emp.routing_code,
      iban: emp.iban,
      payStart: DEMO_PAY_START,
      payEnd: DEMO_PAY_END,
      daysInPeriod: 31,
      fixedFils: line.proratedFixedFils,
      variableFils: line.variableFils,
      unpaidLeaveDays: 0,
      housingFils: emp.housing_fils,
      conveyanceFils: emp.transport_fils,
      overtimeFils: line.otTotalFils,
      establishmentId: emp.establishment_id,
      bankCode: eOrBank(emp.bank_code),
      netPayFils: line.netPayFils,
    }
  })
}

function eOrBank(code: string): string {
  return code || 'ENBD'
}
