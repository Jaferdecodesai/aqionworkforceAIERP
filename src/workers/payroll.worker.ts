import { computePayrollBatch, type PayrollEmployeeInput } from '../engines/payrollEngine'
import { buildSifFiles, type SifEmployeeLine } from '../engines/wpsSifGenerator'
import type { WpsGateConfig } from '../config/wpsGateConfig'

self.onmessage = (event: MessageEvent<{
  employees: PayrollEmployeeInput[]
  sifLines: SifEmployeeLine[]
  gate: WpsGateConfig
  sifMeta: { employerId: string; employerRouting: string; fileDate: string; fileTime: string; salaryMonth: string; employerRef: string }
}>) => {
  const started = performance.now()
  const lines = computePayrollBatch(event.data.employees, event.data.gate)
  const files = buildSifFiles(event.data.sifLines, event.data.sifMeta)
  self.postMessage({ lines, files, elapsedMs: performance.now() - started })
}
