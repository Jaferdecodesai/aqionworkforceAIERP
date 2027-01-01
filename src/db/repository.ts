import type { Role } from '../rbac/can'
import type {
  DailySiteReportRecord, DailyTask, Employee, EmployeeDocument, EssRequest, ExitCase, JournalEntry,
  PdcRecord, PayrollLine, PayrollRun, PurchaseRequisition, PurchaseStatus, SeedSnapshot, Settings,
  SiteMusterRecord, TaskStatus, Timesheet, Transfer,
} from './schema'
import type { PdcState } from '../engines/pdcAccounting'

export interface Actor {
  role: Role
  userId: string
  employeeId: string | null
  campId?: string | null
  siteId?: string | null
}

export interface IAqionWorkforceRepo {
  bootstrap(): Promise<{ snapshot: SeedSnapshot; hydratedMs: number; reseeded: boolean }>
  resetDemo(actor: Actor): Promise<SeedSnapshot>
  getSnapshot(): Promise<SeedSnapshot>
  getEmployee(actor: Actor, id: string): Promise<Employee | undefined>
  listEmployees(actor: Actor): Promise<Employee[]>
  upsertEmployee(actor: Actor, employee: Employee): Promise<Employee>
  reviseCompensation(actor: Actor, employeeId: string, trade: string, basicFils: number): Promise<Employee>
  decideRoleRevision(actor: Actor, revisionId: string, decision: 'Approved' | 'Rejected'): Promise<Employee>
  approvePendingEmployee(actor: Actor, employeeId: string): Promise<Employee>
  importEmployees(actor: Actor, csv: string, mapping?: { name_en: string; name_ar: string; trade: string; nationality: string; basic_aed: string }): Promise<{ accepted: number; duplicates: string[]; rejected: { line: number; reason: string }[] }>
  renewDocument(actor: Actor, documentId: string, expiryDate: string): Promise<EmployeeDocument>
  assignSupervisor(actor: Actor, campId: string, supervisors: number): Promise<void>
  approveTransfer(actor: Actor, transferId: string): Promise<Transfer>
  submitEss(actor: Actor, request: EssRequest): Promise<EssRequest>
  decideEss(actor: Actor, requestId: string, decision: 'Approved' | 'Rejected'): Promise<EssRequest>
  addTimesheet(actor: Actor, sheet: Timesheet): Promise<Timesheet>
  submitDsr(actor: Actor, input: Omit<DailySiteReportRecord, 'id' | 'tenant_id' | 'submitted_at_gst'> & { createPurchase?: boolean }): Promise<DailySiteReportRecord>
  confirmSiteMuster(actor: Actor, input: { siteId: string; date: string; halfDay: number; otHours: number }): Promise<SiteMusterRecord>
  reassignWorkerSite(actor: Actor, employeeId: string, toSiteId: string): Promise<Employee>
  updateTaskStatus(actor: Actor, taskId: string, status: TaskStatus, escalate?: boolean): Promise<DailyTask>
  createPurchaseRequisition(actor: Actor, input: Omit<PurchaseRequisition, 'id' | 'tenant_id' | 'status' | 'requested_by' | 'requested_at'>): Promise<PurchaseRequisition>
  transitionPurchaseRequisition(actor: Actor, id: string, to: PurchaseStatus, postApCommitment?: boolean): Promise<PurchaseRequisition>
  clearPayrollExceptions(actor: Actor): Promise<void>
  getPayrollLines(actor: Actor): Promise<PayrollLine[]>
  lockTimeCards(actor: Actor): Promise<void>
  runPayroll(actor: Actor): Promise<{ run: PayrollRun; lines: PayrollLine[]; elapsedMs: number }>
  buildSif(actor: Actor, mode?: 'combined' | 'split'): Promise<{ files: { filename: string; content: string; watermark: string }[]; elapsedMs: number }>
  postPayrollGl(actor: Actor): Promise<JournalEntry>
  transitionPdc(actor: Actor, pdcId: string, to: PdcState): Promise<PdcRecord>
  postJournal(actor: Actor, journal: JournalEntry): Promise<JournalEntry>
  reverseJournal(actor: Actor, journalId: string): Promise<JournalEntry>
  initiateExit(actor: Actor, employeeId: string): Promise<ExitCase>
  updateClearance(actor: Actor, exitId: string, dept: keyof ExitCase['clearance']): Promise<ExitCase>
  settleExit(actor: Actor, exitId: string): Promise<ExitCase>
  rejoin(actor: Actor, employeeId: string, newJoinDate: string): Promise<Employee>
  purgeLocationPings(actor: Actor): Promise<number>
  updateSettings(actor: Actor, patch: Partial<Settings>): Promise<Settings>
  search(query: string): Promise<{ id: string; label: string; route: string }[]>
}
