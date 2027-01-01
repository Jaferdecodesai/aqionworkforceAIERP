import type { Actor, IAqionWorkforceRepo } from './repository'
import type {
  DailySiteReportRecord, DailyTask, Employee, EmployeeDocument, EssRequest, ExitCase, JournalEntry,
  PdcRecord, PayrollLine, PayrollRun, PurchaseRequisition, PurchaseStatus, SeedSnapshot, Settings,
  SiteMusterRecord, TaskStatus, Timesheet, Transfer,
} from './schema'
import type { PdcState } from '../engines/pdcAccounting'

/**
 * Profile 2 stub. Same signatures as the IndexedDB adapter.
 * Profile 1 never calls a network API; this class exists so a later Hono client can drop in.
 */
export class ApiAdapter implements IAqionWorkforceRepo {
  private unsupported(): never {
    throw new Error('Profile 2 API adapter is a stub in this MVP')
  }
  bootstrap(): Promise<{ snapshot: SeedSnapshot; hydratedMs: number; reseeded: boolean }> { return this.unsupported() }
  resetDemo(actor: Actor): Promise<SeedSnapshot> { void actor; return this.unsupported() }
  getSnapshot(): Promise<SeedSnapshot> { return this.unsupported() }
  getEmployee(actor: Actor, id: string): Promise<Employee | undefined> { void actor; void id; return this.unsupported() }
  listEmployees(actor: Actor): Promise<Employee[]> { void actor; return this.unsupported() }
  upsertEmployee(actor: Actor, employee: Employee): Promise<Employee> { void actor; void employee; return this.unsupported() }
  reviseCompensation(actor: Actor, employeeId: string, trade: string, basicFils: number): Promise<Employee> { void actor; void employeeId; void trade; void basicFils; return this.unsupported() }
  decideRoleRevision(actor: Actor, revisionId: string, decision: 'Approved' | 'Rejected'): Promise<Employee> { void actor; void revisionId; void decision; return this.unsupported() }
  approvePendingEmployee(actor: Actor, employeeId: string): Promise<Employee> { void actor; void employeeId; return this.unsupported() }
  importEmployees(actor: Actor, csv: string, mapping?: { name_en: string; name_ar: string; trade: string; nationality: string; basic_aed: string }): Promise<{ accepted: number; duplicates: string[]; rejected: { line: number; reason: string }[] }> { void actor; void csv; void mapping; return this.unsupported() }
  renewDocument(actor: Actor, documentId: string, expiryDate: string): Promise<EmployeeDocument> { void actor; void documentId; void expiryDate; return this.unsupported() }
  assignSupervisor(actor: Actor, campId: string, supervisors: number): Promise<void> { void actor; void campId; void supervisors; return this.unsupported() }
  approveTransfer(actor: Actor, transferId: string): Promise<Transfer> { void actor; void transferId; return this.unsupported() }
  submitEss(actor: Actor, request: EssRequest): Promise<EssRequest> { void actor; void request; return this.unsupported() }
  decideEss(actor: Actor, requestId: string, decision: 'Approved' | 'Rejected'): Promise<EssRequest> { void actor; void requestId; void decision; return this.unsupported() }
  addTimesheet(actor: Actor, sheet: Timesheet): Promise<Timesheet> { void actor; void sheet; return this.unsupported() }
  submitDsr(actor: Actor, input: Omit<DailySiteReportRecord, 'id' | 'tenant_id' | 'submitted_at_gst'> & { createPurchase?: boolean }): Promise<DailySiteReportRecord> { void actor; void input; return this.unsupported() }
  confirmSiteMuster(actor: Actor, input: { siteId: string; date: string; halfDay: number; otHours: number }): Promise<SiteMusterRecord> { void actor; void input; return this.unsupported() }
  reassignWorkerSite(actor: Actor, employeeId: string, toSiteId: string): Promise<Employee> { void actor; void employeeId; void toSiteId; return this.unsupported() }
  updateTaskStatus(actor: Actor, taskId: string, status: TaskStatus, escalate?: boolean): Promise<DailyTask> { void actor; void taskId; void status; void escalate; return this.unsupported() }
  createPurchaseRequisition(actor: Actor, input: Omit<PurchaseRequisition, 'id' | 'tenant_id' | 'status' | 'requested_by' | 'requested_at'>): Promise<PurchaseRequisition> { void actor; void input; return this.unsupported() }
  transitionPurchaseRequisition(actor: Actor, id: string, to: PurchaseStatus, postApCommitment?: boolean): Promise<PurchaseRequisition> { void actor; void id; void to; void postApCommitment; return this.unsupported() }
  clearPayrollExceptions(actor: Actor): Promise<void> { void actor; return this.unsupported() }
  getPayrollLines(actor: Actor): Promise<PayrollLine[]> { void actor; return this.unsupported() }
  lockTimeCards(actor: Actor): Promise<void> { void actor; return this.unsupported() }
  runPayroll(actor: Actor): Promise<{ run: PayrollRun; lines: PayrollLine[]; elapsedMs: number }> { void actor; return this.unsupported() }
  buildSif(actor: Actor, mode?: 'combined' | 'split'): Promise<{ files: { filename: string; content: string; watermark: string }[]; elapsedMs: number }> { void actor; void mode; return this.unsupported() }
  postPayrollGl(actor: Actor): Promise<JournalEntry> { void actor; return this.unsupported() }
  transitionPdc(actor: Actor, pdcId: string, to: PdcState): Promise<PdcRecord> { void actor; void pdcId; void to; return this.unsupported() }
  postJournal(actor: Actor, journal: JournalEntry): Promise<JournalEntry> { void actor; void journal; return this.unsupported() }
  reverseJournal(actor: Actor, journalId: string): Promise<JournalEntry> { void actor; void journalId; return this.unsupported() }
  initiateExit(actor: Actor, employeeId: string): Promise<ExitCase> { void actor; void employeeId; return this.unsupported() }
  updateClearance(actor: Actor, exitId: string, dept: keyof ExitCase['clearance']): Promise<ExitCase> { void actor; void exitId; void dept; return this.unsupported() }
  settleExit(actor: Actor, exitId: string): Promise<ExitCase> { void actor; void exitId; return this.unsupported() }
  rejoin(actor: Actor, employeeId: string, newJoinDate: string): Promise<Employee> { void actor; void employeeId; void newJoinDate; return this.unsupported() }
  purgeLocationPings(actor: Actor): Promise<number> { void actor; return this.unsupported() }
  updateSettings(actor: Actor, patch: Partial<Settings>): Promise<Settings> { void actor; void patch; return this.unsupported() }
  search(query: string): Promise<{ id: string; label: string; route: string }[]> { void query; return this.unsupported() }
}
