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
  for (const req of ess) {
    if (req.employee_id !== employeeId || req.type !== 'Overtime' || req.status !== 'Approved') continue
    const hours = Number(req.payload.hours ?? 0)
    const kind = String(req.payload.kind ?? 'day')
    if (kind === 'night') night += hours
    else if (kind === 'rest') rest += hours
    else day += hours
  }
  return { day, night, rest }
}

export function toPayrollInputs(
  employees: Employee[],
  timesheets: Timesheet[],
  ess: EssRequest[],
  loans: Loan[],
  opts?: { forceAdvance?: Record<string, number>; forceIban?: Record<string, string> },
): PayrollEmployeeInput[] {
  return employees
    .filter((e) => e.status !== 'Exited' && e.status !== 'Deceased')
    .map((e) => {
      const ot = approvedOtHours(timesheets, ess, e.id)
      const loan = loans.find((l) => l.employee_id === e.id && l.status === 'Open')
      return {
        employeeId: e.id,
        basicFils: e.basic_fils,
        transportFils: e.transport_fils,
        foodFils: e.food_fils,
        housingFils: e.housing_fils,
        unpaidLeaveDays: 0,
        dayOtHours: ot.day,
        nightOtHours: ot.night,
        restOtHours: ot.rest,
        advanceDeductionFils: opts?.forceAdvance?.[e.id] ?? (loan ? Math.min(loan.emi_fils, 10_000) : 0),
        nationality: e.nationality,
        mohrePersonId: e.mohre_person_id,
        routingCode: e.routing_code,
        iban: opts?.forceIban?.[e.id] ?? e.iban,
        establishmentId: e.establishment_id,
        bankCode: e.bank_code,
      }
    })
}

export function toSifLines(employees: Employee[], lines: { employeeId: string; proratedFixedFils: number; variableFils: number; netPayFils: number; otTotalFils: number }[]): SifEmployeeLine[] {
  return lines.map((line) => {
    const emp = employees.find((e) => e.id === line.employeeId)!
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
      bankCode: emp.bank_code,
      netPayFils: line.netPayFils,
    }
  })
}
