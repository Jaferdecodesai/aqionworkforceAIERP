import { computePayrollBatch, type PayrollEmployeeInput } from '../engines/payrollEngine'
import { buildCombinedSif, buildSifFiles, type SifEmployeeLine } from '../engines/wpsSifGenerator'
import type { WpsGateConfig } from '../config/wpsGateConfig'

self.onmessage = (event: MessageEvent<{
  employees: PayrollEmployeeInput[]
  sifLines?: SifEmployeeLine[]
  sifMode?: 'combined' | 'split'
  gate: WpsGateConfig
  sifMeta: { employerId: string; employerRouting: string; fileDate: string; fileTime: string; salaryMonth: string; employerRef: string; payStart?: string; payEnd?: string; daysInPeriod?: number }
}>) => {
  const started = performance.now()
  const lines = computePayrollBatch(event.data.employees, event.data.gate)
  let sifLines = event.data.sifLines ?? []
  if (!sifLines.length && event.data.sifMode) {
    const byId = new Map(event.data.employees.map((e) => [e.employeeId, e]))
    sifLines = lines.map((line) => {
      const emp = byId.get(line.employeeId)!
      return {
        mohrePersonId: emp.mohrePersonId,
        routingCode: emp.routingCode,
        iban: emp.iban,
        payStart: event.data.sifMeta.payStart ?? '2026-12-01',
        payEnd: event.data.sifMeta.payEnd ?? '2026-12-31',
        daysInPeriod: event.data.sifMeta.daysInPeriod ?? 31,
        fixedFils: line.proratedFixedFils,
        variableFils: line.variableFils,
        unpaidLeaveDays: 0,
        housingFils: emp.housingFils,
        conveyanceFils: emp.transportFils,
        overtimeFils: line.otTotalFils,
        establishmentId: emp.establishmentId,
        bankCode: emp.bankCode || 'ENBD',
        netPayFils: line.netPayFils,
      }
    })
  }
  const files = sifLines.length
    ? (event.data.sifMode === 'combined' ? [buildCombinedSif(sifLines, event.data.sifMeta)] : buildSifFiles(sifLines, event.data.sifMeta))
    : []
  self.postMessage({ lines, files, elapsedMs: performance.now() - started })
}
