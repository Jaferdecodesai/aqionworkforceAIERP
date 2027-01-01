import { DEMO_NOW_ISO, DEMO_PAY_END, DEMO_PAY_START, DEMO_TODAY, TENANT_ID, TRANSFER_REQUEST_GST, addDays, daysBetween, receiptAfterRequest } from '../config/demoClock'
import { assertBalanced, trialBalance } from '../engines/accounting'
import { computeGratuity } from '../engines/uaeGratuity'
import { breachesRollingCap, rangesOverlap } from '../engines/uaeOvertime'
import { findTransition, bounceFeeJournal, assertNotSecurityDeposit, type PdcState } from '../engines/pdcAccounting'
import { computePayrollBatch } from '../engines/payrollEngine'
import { buildCombinedSif, buildSifFiles, SIF_WATERMARK } from '../engines/wpsSifGenerator'
import { assertCan, can, canReadEmployee, type Action } from '../rbac/can'
import { guardTransition } from '../engines/blueprintEngine'
import { toPayrollInputs, toSifLines } from './payrollInputs'
import { buildSearchIndex, searchIndex, type SearchHit } from './searchIndex'
import { generateSeed } from './seed2500'
import { payrollWorker, runWorker, seedWorker } from '../workers/runWorker'
import type { PayrollLineResult } from '../engines/payrollEngine'
import type { SifEmployeeLine, SifFile } from '../engines/wpsSifGenerator'
import { DEFAULT_WPS_GATE } from '../config/wpsGateConfig'
import type { Actor, IAqionWorkforceRepo } from './repository'
import type {
  AuditEntry, DailySiteReportRecord, DailyTask, Employee, EmployeeDocument, EssRequest, ExitCase, JournalEntry, PdcRecord,
  PayrollLine, PayrollRun, PurchaseRequisition, PurchaseStatus, SeedSnapshot, Settings, SiteMusterRecord, TaskStatus, Timesheet, Transfer,
} from './schema'
import { SEED_VERSION } from './schema'

export interface PersistPort {
  load(): Promise<{ version: number; snapshot: SeedSnapshot } | null>
  save(snapshot: SeedSnapshot, version: number): Promise<void>
  clear(): Promise<void>
}

function clone<T>(value: T): T {
  return structuredClone(value)
}

export class WorkforceStore implements IAqionWorkforceRepo {
  private snapshot: SeedSnapshot | null = null
  private index: SearchHit[] = []
  private payrollDirty = false
  private persist: PersistPort | null
  workerFallback: string | null = null

  constructor(persist: PersistPort | null = null) {
    this.persist = persist
  }

  private require(): SeedSnapshot {
    if (!this.snapshot) throw new Error('Store not bootstrapped')
    return this.snapshot
  }

  private async commit(reindex = false): Promise<void> {
    const snap = this.require()
    if (reindex) this.index = buildSearchIndex(snap)
    if (this.persist) await this.persist.save(snap, SEED_VERSION)
  }

  private guard(actor: Actor, action: Action): void {
    assertCan(actor.role, action)
  }

  async bootstrap(): Promise<{ snapshot: SeedSnapshot; hydratedMs: number; reseeded: boolean }> {
    const started = performance.now()
    const loaded = this.persist ? await this.persist.load() : null
    let reseeded = false
    if (loaded && loaded.version === SEED_VERSION) {
      this.snapshot = loaded.snapshot
    } else {
      const generated = await runWorker<{ snapshot: SeedSnapshot }>(seedWorker, { seed: 20261231 })
      this.workerFallback = generated.fallbackReason
      this.snapshot = generated.result?.snapshot ?? generateSeed()
      reseeded = true
    }
    this.snapshot.roleRevisions ??= []
    this.snapshot.dsrReports ??= []
    this.snapshot.musterRecords ??= []
    this.snapshot.purchaseRequisitions ??= []
    const payrollHydrated = this.hydrateDemoPayroll()
    this.index = buildSearchIndex(this.snapshot)
    this.payrollDirty = false
    this.purgeExpiredPings()
    if (reseeded || payrollHydrated) await this.commit()
    return { snapshot: clone(this.snapshot), hydratedMs: performance.now() - started, reseeded }
  }

  private purgeExpiredPings(): void {
    const snap = this.require()
    snap.pings = snap.pings.filter((p) => daysBetween(p.timestamp_gst.slice(0, 10), DEMO_TODAY) <= 90)
  }

  async resetDemo(actor: Actor): Promise<SeedSnapshot> {
    this.guard(actor, 'demo.reset')
    if (!this.require().settings.sandbox) throw new Error('Demo reset is available only in sandbox mode')
    const generated = await runWorker<{ snapshot: SeedSnapshot }>(seedWorker, { seed: 20261231 })
    this.workerFallback = generated.fallbackReason
    this.snapshot = generated.result?.snapshot ?? generateSeed()
    this.hydrateDemoPayroll()
    this.payrollDirty = false
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'demo.reset', entity: 'system', detail: generated.usedWorker ? 'Demo data reset via seed worker' : `Demo data reset; ${generated.fallbackReason}` })
    await this.commit(true)
    return clone(this.snapshot)
  }

  async getSnapshot(): Promise<SeedSnapshot> {
    return clone(this.require())
  }

  async getEmployee(actor: Actor, id: string): Promise<Employee | undefined> {
    if (!canReadEmployee(actor.role, actor.employeeId, id)) throw new Error('ESS employees can only read their own record')
    return clone(this.require().employees.find((e) => e.id === id))
  }

  async listEmployees(actor: Actor): Promise<Employee[]> {
    if (actor.role === 'ESS Employee') {
      const self = this.require().employees.find((e) => e.id === actor.employeeId)
      return self ? [clone(self)] : []
    }
    this.guard(actor, 'workforce.read')
    return clone(this.require().employees)
  }

  async upsertEmployee(actor: Actor, employee: Employee): Promise<Employee> {
    this.guard(actor, 'workforce.write')
    const snap = this.require()
    const idx = snap.employees.findIndex((e) => e.id === employee.id)
    if (idx >= 0) snap.employees[idx] = employee
    else snap.employees.push(employee)
    this.payrollDirty = true
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'employee.upsert', entity: employee.id, detail: employee.name_en })
    await this.commit(true)
    return clone(employee)
  }

  async renewDocument(actor: Actor, documentId: string, expiryDate: string): Promise<EmployeeDocument> {
    this.guard(actor, 'workforce.write')
    const doc = this.require().documents.find((d) => d.id === documentId)
    if (!doc) throw new Error('Document not found')
    doc.expiry_date = expiryDate
    doc.status = 'Verified'
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'document.renew', entity: documentId, detail: expiryDate })
    await this.commit()
    return clone(doc)
  }

  private assertCampScope(actor: Actor, campId: string): void {
    if (actor.role !== 'Camp Supervisor') return
    if (!actor.campId) throw new Error('Camp Supervisor has no assigned camp')
    if (actor.campId !== campId) throw new Error('Camp Supervisor is limited to the assigned camp')
  }

  private assertSiteScope(actor: Actor, siteId: string): void {
    if (actor.role !== 'Site Manager') return
    if (!actor.siteId) throw new Error('Site Manager has no assigned site')
    if (actor.siteId !== siteId) throw new Error('Site Manager is limited to the assigned site')
  }

  async assignSupervisor(actor: Actor, campId: string, supervisors: number): Promise<void> {
    this.guard(actor, 'camps.supervise')
    this.assertCampScope(actor, campId)
    const camp = this.require().camps.find((c) => c.id === campId)
    if (!camp) throw new Error('Camp not found')
    camp.supervisors_assigned = supervisors
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'camp.supervisor', entity: campId, detail: String(supervisors) })
    await this.commit()
  }

  async approveTransfer(actor: Actor, transferId: string): Promise<Transfer> {
    if (!can(actor.role, 'camps.write') && !can(actor.role, 'camps.supervise')) throw new Error(`Role ${actor.role} cannot approve transfers`)
    const snap = this.require()
    const transfer = snap.transfers.find((t) => t.id === transferId)
    if (!transfer || transfer.status !== 'Pending') throw new Error('Transfer not pending')
    const transferGate = guardTransition({ kind: 'transfer', state: transfer.status, openedAt: DEMO_NOW_ISO }, 'Approved', actor.role)
    if (!transferGate.ok) throw new Error(transferGate.reason)
    this.assertCampScope(actor, transfer.from_camp_id)
    if (actor.role === 'Site Manager') this.assertSiteScope(actor, transfer.from_site_id ?? '')
    const emp = snap.employees.find((e) => e.id === transfer.employee_id)
    if (!emp) throw new Error('Employee missing')
    const fromRoom = snap.rooms.find((r) => r.id === emp.room_id)
    const toRoom = snap.rooms.find((r) => r.id === transfer.to_room_id)
    if (!toRoom) throw new Error('Destination room missing')
    const minSqm = (snap.camps.find((c) => c.id === toRoom.camp_id)?.emirate === 'Dubai' ? 3.7 : 3.0)
    if (toRoom.area_sqm / toRoom.max_beds < minSqm) throw new Error('Destination density below minimum')
    if (toRoom.occupied_beds >= toRoom.max_beds) throw new Error('Destination room is full')
    if (fromRoom) fromRoom.occupied_beds = Math.max(0, fromRoom.occupied_beds - 1)
    toRoom.occupied_beds += 1
    emp.camp_id = transfer.to_camp_id
    emp.room_id = toRoom.id
    emp.bed_id = transfer.to_bed
    if (transfer.to_site_id) emp.site_id = transfer.to_site_id
    transfer.status = 'Approved'
    transfer.mohre_sync_flag = true
    transfer.receipt_at = receiptAfterRequest(transfer.requested_at ?? TRANSFER_REQUEST_GST)
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'transfer.approve', entity: transfer.id, detail: 'Flagged for MoHRE; no external registry call' })
    await this.commit()
    return clone(transfer)
  }

  async submitEss(actor: Actor, request: EssRequest): Promise<EssRequest> {
    this.guard(actor, 'ess.self')
    if (actor.employeeId !== request.employee_id) throw new Error('ESS can submit only own requests')
    const emp = this.require().employees.find((e) => e.id === request.employee_id)
    if (!emp?.pdpl_consent && request.type === 'Overtime') {
      // OT itself is not location tracking; consent gate applies to location only.
    }
    if (request.type === 'Overtime') {
      const hours = Number(request.payload.hours ?? 0)
      if (hours > this.require().settings.ot_daily_cap_hours) {
        request.payload = { ...request.payload, cap_warning: 'exceeds configured daily OT cap (UNVERIFIED rule)' }
      }
    }
    this.require().ess.push(request)
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'ess.submit', entity: request.id, detail: request.type })
    await this.commit()
    return clone(request)
  }

  async decideEss(actor: Actor, requestId: string, decision: 'Approved' | 'Rejected'): Promise<EssRequest> {
    const req = this.require().ess.find((r) => r.id === requestId)
    if (!req) throw new Error('Request not found')
    if (req.status !== 'Pending') throw new Error('Request is not pending')
    this.guard(actor, req.type === 'Leave' ? 'attendance.approve_leave' : 'attendance.approve_ot')
    const siteId = this.require().employees.find((e) => e.id === req.employee_id)?.site_id ?? ''
    this.assertSiteScope(actor, siteId)
    const essGate = guardTransition({ kind: req.type === 'Leave' ? 'leave' : 'overtime', state: req.status, openedAt: DEMO_NOW_ISO }, decision, actor.role)
    if (!essGate.ok) throw new Error(essGate.reason)
    let sheet: Timesheet | null = null
    if (decision === 'Approved' && req.type === 'Overtime') {
      sheet = {
        tenant_id: TENANT_ID,
        id: `TS-${req.id}`,
        employee_id: req.employee_id,
        work_date: String(req.payload.date ?? DEMO_TODAY),
        site_id: this.require().employees.find((e) => e.id === req.employee_id)?.site_id ?? 'SITE-01',
        status: 'Present',
        reg_hrs: 8,
        ot_day_hrs: String(req.payload.kind ?? 'day') === 'day' ? Number(req.payload.hours ?? 0) : 0,
        ot_night_hrs: String(req.payload.kind) === 'night' ? Number(req.payload.hours ?? 0) : 0,
        ot_rest_hrs: String(req.payload.kind) === 'rest' ? Number(req.payload.hours ?? 0) : 0,
        is_ramadan: false,
        approved: true,
      }
      this.assertTimesheet(sheet)
    }
    req.status = decision
    req.approver_id = actor.userId
    if (sheet) {
      this.require().timesheets.push(sheet)
      this.payrollDirty = true
    }
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'ess.decide', entity: requestId, detail: decision })
    await this.commit()
    return clone(req)
  }

  private sheetRange(sheet: Timesheet): { start: number; end: number } {
    const start = sheet.start_min ?? 8 * 60
    const hours = sheet.reg_hrs + sheet.ot_day_hrs + sheet.ot_night_hrs + sheet.ot_rest_hrs
    return { start, end: sheet.end_min ?? start + Math.round(hours * 60) }
  }

  private assertTimesheet(sheet: Timesheet): void {
    const sameDay = this.require().timesheets.filter((t) => t.employee_id === sheet.employee_id && t.work_date === sheet.work_date)
    const dayOt = [...sameDay, sheet].reduce((sum, row) => sum + row.ot_day_hrs + row.ot_night_hrs + row.ot_rest_hrs, 0)
    if (dayOt > this.require().settings.ot_daily_cap_hours) {
      sheet.status = 'Review'
    }
    const range = this.sheetRange(sheet)
    for (const other of sameDay) {
      const otherRange = this.sheetRange(other)
      if (range.start === otherRange.start && range.end === otherRange.end) throw new Error('Duplicate timesheet range')
      if (rangesOverlap(range.start, range.end, otherRange.start, otherRange.end)) throw new Error('Overlapping timesheet')
    }
    const existing = this.require().timesheets.filter((t) => t.employee_id === sheet.employee_id)
    if (breachesRollingCap([...existing, sheet].map((t) => ({ workDate: t.work_date, regHrs: t.reg_hrs, otDayHrs: t.ot_day_hrs, otNightHrs: t.ot_night_hrs, otRestHrs: t.ot_rest_hrs })), sheet.work_date)) {
      throw new Error('Rolling 144h cap exceeded')
    }
  }

  async addTimesheet(actor: Actor, sheet: Timesheet): Promise<Timesheet> {
    this.guard(actor, 'attendance.write')
    this.assertSiteScope(actor, sheet.site_id)
    try {
      this.assertTimesheet(sheet)
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Timesheet rejected'
      await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'timesheet.reject', entity: sheet.id, detail: reason })
      await this.commit()
      throw err
    }
    this.require().timesheets.push(sheet)
    this.payrollDirty = true
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'timesheet.add', entity: sheet.id, detail: sheet.work_date })
    await this.commit()
    return clone(sheet)
  }

  async submitDsr(
    actor: Actor,
    input: Omit<DailySiteReportRecord, 'id' | 'tenant_id' | 'submitted_at_gst'> & { createPurchase?: boolean },
  ): Promise<DailySiteReportRecord> {
    this.guard(actor, 'attendance.write')
    this.assertSiteScope(actor, input.site_id)
    const snap = this.require()
    const site = snap.sites.find((s) => s.id === input.site_id)
    if (!site) throw new Error('Worksite not found')
    const id = `DSR-${input.date.replace(/-/g, '')}-${String(snap.dsrReports.length + 1).padStart(2, '0')}`
    const record: DailySiteReportRecord = {
      tenant_id: TENANT_ID,
      id,
      date: input.date,
      site_id: input.site_id,
      supervisor_name: input.supervisor_name || actor.userId,
      present_count: input.present_count,
      absent_count: input.absent_count,
      half_day_count: input.half_day_count,
      ot_hours: input.ot_hours,
      work_completed: input.work_completed,
      pending_blockers: input.pending_blockers,
      materials_required: input.materials_required,
      remarks: input.remarks,
      submitted_at_gst: DEMO_NOW_ISO,
    }
    snap.dsrReports.unshift(record)
    snap.activity.unshift({
      tenant_id: TENANT_ID,
      id: `ACT-DSR-${snap.activity.length + 1}`,
      actor: `${record.supervisor_name} · ${site.name}`,
      summary: `DSR Filed: ${record.present_count} Present · ${record.ot_hours}h OT`,
      status: record.pending_blockers.trim() ? 'Review' : 'Verified',
      at: '10:31 GST',
      route: `/attendance/dsr/${record.id}`,
    })
    if (input.createPurchase && input.materials_required.trim()) {
      snap.purchaseRequisitions.unshift({
        tenant_id: TENANT_ID,
        id: `PR-${1001 + snap.purchaseRequisitions.length}`,
        site_id: input.site_id,
        item: input.materials_required.trim(),
        category: 'Site Material (DSR)',
        quantity: '1 Lot',
        urgency: 'Urgent',
        estimated_cost_fils: 850_000,
        status: 'Requested',
        requested_by: record.supervisor_name,
        requested_at: DEMO_NOW_ISO,
        dsr_id: record.id,
      })
    }
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'dsr.submit', entity: record.id, detail: site.name })
    await this.commit()
    return clone(record)
  }

  async confirmSiteMuster(actor: Actor, input: { siteId: string; date: string; halfDay: number; otHours: number }): Promise<SiteMusterRecord> {
    this.guard(actor, 'attendance.write')
    this.assertSiteScope(actor, input.siteId)
    const snap = this.require()
    const site = snap.sites.find((s) => s.id === input.siteId)
    if (!site) throw new Error('Worksite not found')
    const existingIdx = snap.musterRecords.findIndex((m) => m.site_id === input.siteId && m.date === input.date)
    const record: SiteMusterRecord = {
      tenant_id: TENANT_ID,
      site_id: input.siteId,
      date: input.date,
      half_day: input.halfDay,
      ot_hours: input.otHours,
      confirmed: true,
      confirmed_by: actor.userId,
      confirmed_at_gst: DEMO_NOW_ISO,
    }
    if (existingIdx >= 0) snap.musterRecords[existingIdx] = record
    else snap.musterRecords.push(record)
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'muster.confirm', entity: input.siteId, detail: `${input.date} · OT ${input.otHours}h` })
    await this.commit()
    return clone(record)
  }

  async reassignWorkerSite(actor: Actor, employeeId: string, toSiteId: string): Promise<Employee> {
    if (!can(actor.role, 'camps.write') && !can(actor.role, 'workforce.write')) {
      throw new Error(`Role ${actor.role} cannot reassign worker sites`)
    }
    const snap = this.require()
    const emp = snap.employees.find((e) => e.id === employeeId)
    if (!emp) throw new Error('Employee not found')
    const site = snap.sites.find((s) => s.id === toSiteId)
    if (!site) throw new Error('Destination site not found')
    const fromSiteId = emp.site_id ?? 'Unassigned'
    if (actor.role === 'Site Manager' && emp.site_id) this.assertSiteScope(actor, emp.site_id)
    emp.site_id = toSiteId
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'site.reassign', entity: employeeId, detail: `${fromSiteId} -> ${toSiteId}` })
    await this.commit()
    return clone(emp)
  }

  async updateTaskStatus(actor: Actor, taskId: string, status: TaskStatus, escalate = false): Promise<DailyTask> {
    if (!can(actor.role, 'camps.write') && !can(actor.role, 'attendance.write')) {
      throw new Error(`Role ${actor.role} cannot update task status`)
    }
    const snap = this.require()
    const task = snap.tasks.find((t) => t.id === taskId)
    if (!task) throw new Error('Task not found')
    this.assertSiteScope(actor, task.site_id)
    task.status = status
    if (status === 'Finished') {
      task.progress_pct = 100
      task.completed_at_gst = DEMO_NOW_ISO
      task.escalated = false
    } else if (status === 'Pending / Blocked') {
      if (escalate) task.escalated = true
      task.completed_at_gst = undefined
    } else {
      task.completed_at_gst = undefined
    }
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: escalate ? 'task.escalate' : 'task.status', entity: task.task_code, detail: status })
    await this.commit()
    return clone(task)
  }

  async createPurchaseRequisition(
    actor: Actor,
    input: Omit<PurchaseRequisition, 'id' | 'tenant_id' | 'status' | 'requested_by' | 'requested_at'>,
  ): Promise<PurchaseRequisition> {
    if (!can(actor.role, 'finance.write') && !can(actor.role, 'camps.write') && !can(actor.role, 'attendance.write')) {
      throw new Error(`Role ${actor.role} cannot create purchase requisition`)
    }
    if (!Number.isInteger(input.estimated_cost_fils) || input.estimated_cost_fils <= 0) {
      throw new Error('Estimated cost must be positive integer fils')
    }
    const snap = this.require()
    const pr: PurchaseRequisition = {
      tenant_id: TENANT_ID,
      id: `PR-${1001 + snap.purchaseRequisitions.length}`,
      site_id: input.site_id,
      item: input.item,
      category: input.category,
      quantity: input.quantity,
      urgency: input.urgency,
      estimated_cost_fils: input.estimated_cost_fils,
      status: 'Requested',
      requested_by: actor.userId,
      requested_at: DEMO_NOW_ISO,
      dsr_id: input.dsr_id,
    }
    snap.purchaseRequisitions.unshift(pr)
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'purchase.create', entity: pr.id, detail: pr.item })
    await this.commit()
    return clone(pr)
  }

  async transitionPurchaseRequisition(actor: Actor, id: string, to: PurchaseStatus, postApCommitment = false): Promise<PurchaseRequisition> {
    if (!can(actor.role, 'finance.write') && !can(actor.role, 'camps.write')) {
      throw new Error(`Role ${actor.role} cannot transition purchase requisitions`)
    }
    const snap = this.require()
    const pr = snap.purchaseRequisitions.find((p) => p.id === id)
    if (!pr) throw new Error('Purchase requisition not found')
    const allowed: Record<PurchaseStatus, PurchaseStatus[]> = {
      Requested: ['Approved'],
      Approved: ['Ordered'],
      Ordered: ['Delivered'],
      Delivered: [],
    }
    if (!allowed[pr.status].includes(to)) {
      throw new Error(`Cannot move purchase ${pr.id} from ${pr.status} to ${to}`)
    }
    if (postApCommitment && !pr.ap_journal_id) {
      this.guard(actor, 'finance.write')
      const jvId = `JV-${pr.id}-AP`
      const lines = [
        { account: '5200', debitFils: pr.estimated_cost_fils, creditFils: 0 },
        { account: '2000', debitFils: 0, creditFils: pr.estimated_cost_fils },
      ]
      assertBalanced(lines)
      snap.journals.push({
        tenant_id: TENANT_ID,
        id: jvId,
        date: DEMO_TODAY,
        memo: `AP Commitment · ${pr.id} · ${pr.item}`,
        lines,
        locked: true,
      })
      pr.ap_journal_id = jvId
    }
    pr.status = to
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'purchase.transition', entity: pr.id, detail: `${to}${pr.ap_journal_id ? ` · ${pr.ap_journal_id}` : ''}` })
    await this.commit()
    return clone(pr)
  }

  async lockTimeCards(actor: Actor): Promise<void> {
    this.guard(actor, 'payroll.write')
    this.require().settings.time_cards_locked = true
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'payroll.lock_cards', entity: '122026', detail: 'Time cards locked' })
    await this.commit()
  }

  private payrollGate(snap: SeedSnapshot) {
    return {
      floorBps: snap.settings.wps_floor_bps,
      denominator: snap.settings.wps_denominator,
      behaviour: snap.settings.wps_behaviour,
      status: 'UNVERIFIED' as const,
      formulaLabel: '',
    }
  }

  private mapPayrollLines(snap: SeedSnapshot, computed: PayrollLineResult[]): PayrollLine[] {
    const basicById = new Map<string, number>()
    for (const e of snap.employees) basicById.set(e.id, e.basic_fils)
    return computed.map((line) => ({
      tenant_id: TENANT_ID,
      run_id: 'RUN-122026',
      employee_id: line.employeeId,
      basic_fils: basicById.get(line.employeeId) ?? 0,
      fixed_fils: line.proratedFixedFils,
      ot_fils: line.otTotalFils,
      unpaid_fils: line.unpaidDeductionFils,
      advance_fils: line.advanceDeductionFils,
      gross_fils: line.grossEarnedFils,
      net_fils: line.netPayFils,
      wps_status: line.wpsStatus,
    }))
  }

  private writePayrollRun(snap: SeedSnapshot, lines: PayrollLine[], status: PayrollRun['status'] = 'Locked'): PayrollRun {
    let totalGross = 0
    let totalNet = 0
    for (const l of lines) {
      totalGross += l.gross_fils
      totalNet += l.net_fils
    }
    const run: PayrollRun = {
      tenant_id: TENANT_ID,
      id: 'RUN-122026',
      month: '122026',
      status,
      total_gross_fils: totalGross,
      total_net_fils: totalNet,
      sif_built: false,
    }
    snap.payrollRuns = [run]
    snap.payrollLines = lines
    return run
  }

  /** Seed-time December batch so Payroll opens populated. Recalculate still uses runPayroll. */
  private hydrateDemoPayroll(): boolean {
    const snap = this.require()
    if (snap.payrollLines.length && snap.payrollRuns[0]) return false
    const inputs = toPayrollInputs(snap.employees, snap.timesheets, snap.ess, snap.loans, this.exceptionOpts(snap))
    const computed = computePayrollBatch(inputs, this.payrollGate(snap))
    this.writePayrollRun(snap, this.mapPayrollLines(snap, computed), 'Draft')
    return true
  }

  async runPayroll(actor: Actor): Promise<{ run: PayrollRun; lines: PayrollLine[]; elapsedMs: number }> {
    this.guard(actor, 'payroll.write')
    if (!this.require().settings.time_cards_locked) throw new Error('Lock time cards before running payroll')
    const started = performance.now()
    const snap = this.require()
    const inputs = toPayrollInputs(snap.employees, snap.timesheets, snap.ess, snap.loans, this.exceptionOpts(snap))
    const gate = this.payrollGate(snap)
    const workerResult = await runWorker<{ lines: PayrollLineResult[] }>(payrollWorker, {
      employees: inputs,
      sifLines: [],
      gate,
      sifMeta: { employerId: '0000000445776', employerRouting: '033000001', fileDate: DEMO_TODAY, fileTime: '0930', salaryMonth: '122026', employerRef: 'SAMPLE-NOT-FOR-BANK' },
    })
    this.workerFallback = workerResult.fallbackReason
    const computed = workerResult.result?.lines ?? computePayrollBatch(inputs, gate)
    const lines = this.mapPayrollLines(snap, computed)
    const run = this.writePayrollRun(snap, lines, 'Locked')
    this.payrollDirty = false
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'payroll.run', entity: run.id, detail: String(lines.length) })
    await this.commit()
    return { run: { ...run }, lines: lines.map((l) => ({ ...l })), elapsedMs: performance.now() - started }
  }

  private exceptionOpts(snap: SeedSnapshot): { forceAdvance: Record<string, number>; forceIban: Record<string, string> } {
    const forceAdvance: Record<string, number> = {}
    const forceIban: Record<string, string> = {}
    for (const row of snap.payrollExceptions) {
      if (row.advance_fils != null) forceAdvance[row.employee_id] = row.advance_fils
      if (row.iban) forceIban[row.employee_id] = row.iban
    }
    return { forceAdvance, forceIban }
  }

  async clearPayrollExceptions(actor: Actor): Promise<void> {
    this.guard(actor, 'payroll.clear_exceptions')
    const snap = this.require()
    snap.payrollExceptions = []
    if (snap.payrollLines.length) {
      const inputs = toPayrollInputs(snap.employees, snap.timesheets, snap.ess, snap.loans, this.exceptionOpts(snap))
      const computed = computePayrollBatch(inputs, this.payrollGate(snap))
      this.writePayrollRun(snap, this.mapPayrollLines(snap, computed), snap.payrollRuns[0]?.status === 'Posted' ? 'Posted' : 'Draft')
    }
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'payroll.clear_exceptions', entity: 'payroll', detail: 'cleared' })
    await this.commit()
  }

  async buildSif(actor: Actor, mode: 'combined' | 'split' = 'combined'): Promise<{ files: { filename: string; content: string; watermark: string }[]; elapsedMs: number }> {
    this.guard(actor, 'payroll.write')
    if (!this.require().payrollRuns[0]) await this.runPayroll(actor)
    const started = performance.now()
    const snap = this.require()
    const sifMeta = {
      employerId: '0000000445776',
      employerRouting: '033000001',
      fileDate: DEMO_TODAY,
      fileTime: '0930',
      salaryMonth: '122026',
      employerRef: 'SAMPLE-NOT-FOR-BANK',
      payStart: DEMO_PAY_START,
      payEnd: DEMO_PAY_END,
      daysInPeriod: 31,
    }
    const run = snap.payrollRuns[0]
    const reuseLockedLines = !this.payrollDirty && (run?.status === 'Locked' || run?.status === 'Posted') && snap.payrollLines.length > 0 && !snap.payrollExceptions.length
    let sifLines: SifEmployeeLine[]
    let files: SifFile[]
    if (reuseLockedLines) {
      if (snap.payrollLines.some((l) => l.wps_status === 'Blocked')) {
        const count = snap.payrollLines.filter((l) => l.wps_status === 'Blocked').length
        throw new Error(`WPS gate blocked ${count} lines`)
      }
      sifLines = toSifLines(snap.employees, snap.payrollLines.map((l) => ({
        employeeId: l.employee_id,
        proratedFixedFils: l.fixed_fils,
        variableFils: l.ot_fils,
        netPayFils: l.net_fils,
        otTotalFils: l.ot_fils,
      })))
      const workerResult = await runWorker<{ files: SifFile[] }>(payrollWorker, {
        employees: [],
        sifLines,
        sifMode: mode,
        gate: DEFAULT_WPS_GATE,
        sifMeta,
      })
      this.workerFallback = workerResult.fallbackReason
      files = workerResult.result?.files?.length
        ? workerResult.result.files
        : (mode === 'split' ? buildSifFiles(sifLines, sifMeta) : [buildCombinedSif(sifLines, sifMeta)])
    } else {
      const inputs = toPayrollInputs(snap.employees, snap.timesheets, snap.ess, snap.loans, this.exceptionOpts(snap))
      const workerResult = await runWorker<{ lines: PayrollLineResult[]; files: SifFile[] }>(payrollWorker, {
        employees: inputs,
        sifMode: mode,
        gate: DEFAULT_WPS_GATE,
        sifMeta,
      })
      this.workerFallback = workerResult.fallbackReason
      const computed = workerResult.result?.lines ?? computePayrollBatch(inputs, DEFAULT_WPS_GATE)
      const blocked = computed.filter((l) => l.wpsStatus === 'Blocked')
      if (blocked.length) throw new Error(`WPS gate blocked ${blocked.length} lines`)
      if (workerResult.result?.files?.length) {
        files = workerResult.result.files
      } else {
        sifLines = toSifLines(snap.employees, computed)
        files = mode === 'split' ? buildSifFiles(sifLines, sifMeta) : [buildCombinedSif(sifLines, sifMeta)]
      }
    }
    if (snap.payrollRuns[0]) snap.payrollRuns[0].sif_built = true
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'payroll.sif', entity: snap.payrollRuns[0]?.id ?? 'RUN-122026', detail: 'sif_built' })
    await this.commit()
    return {
      files: files.map((f) => ({ filename: f.filename, content: f.content, watermark: SIF_WATERMARK })),
      elapsedMs: performance.now() - started,
    }
  }

  async postPayrollGl(actor: Actor): Promise<JournalEntry> {
    this.guard(actor, 'payroll.write')
    const run = this.require().payrollRuns[0]
    if (!run) throw new Error('Run payroll first')
    if (!this.require().settings.time_cards_locked) throw new Error('Lock time cards before posting payroll')
    if (this.require().payrollExceptions.length) throw new Error('Clear payroll exceptions before posting')
    if (run.status !== 'Locked' && run.status !== 'Posted') throw new Error('Recalculate payroll after locking time cards')
    const existing = this.require().journals.find((j) => j.id === 'JV-PAY-122026')
    if (existing) return clone(existing)
    const net = run.total_net_fils
    const journal: JournalEntry = {
      tenant_id: TENANT_ID,
      id: 'JV-PAY-122026',
      date: DEMO_TODAY,
      memo: 'Payroll accrual December 2026',
      lines: [
        { account: '5100', debitFils: net, creditFils: 0 },
        { account: '2200', debitFils: 0, creditFils: net },
      ],
      locked: true,
    }
    assertBalanced(journal.lines)
    this.require().journals.push(journal)
    run.status = 'Posted'
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'payroll.post', entity: journal.id, detail: String(net) })
    await this.commit()
    return clone(journal)
  }

  async transitionPdc(actor: Actor, pdcId: string, to: PdcState): Promise<PdcRecord> {
    this.guard(actor, 'finance.write')
    const pdc = this.require().pdcs.find((p) => p.id === pdcId)
    if (!pdc) throw new Error('PDC not found')
    assertNotSecurityDeposit(pdc.security, to)
    const transition = findTransition(pdc.direction, pdc.state, to)
    const lines = transition.lines(pdc.amount_fils)
    if (lines.length) {
      assertBalanced(lines)
      const journal: JournalEntry = {
        tenant_id: TENANT_ID,
        id: `JV-${pdc.id}-${to}`,
        date: DEMO_TODAY,
        memo: transition.label,
        lines,
        locked: true,
      }
      this.require().journals.push(journal)
      pdc.history.push({ at: DEMO_TODAY, from: pdc.state, to, journal_id: journal.id })
    }
    if (to === 'Bounced' && pdc.state === 'Deposited') {
      const fee = bounceFeeJournal()
      assertBalanced(fee)
      this.require().journals.push({
        tenant_id: TENANT_ID,
        id: `JV-${pdc.id}-FEE`,
        date: DEMO_TODAY,
        memo: 'PDC bounce fee AED 100.00',
        lines: fee,
        locked: true,
      })
    }
    pdc.state = to
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'pdc.transition', entity: pdcId, detail: to })
    await this.commit()
    return clone(pdc)
  }

  private async rejectWrite(actor: Actor, action: string, entity: string, reason: string): Promise<never> {
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action, entity, detail: reason })
    await this.commit()
    throw new Error(reason)
  }

  async postJournal(actor: Actor, journal: JournalEntry): Promise<JournalEntry> {
    this.guard(actor, 'finance.write')
    if (this.require().journals.some((j) => j.id === journal.id)) await this.rejectWrite(actor, 'journal.reject', journal.id, 'Duplicate journal id')
    if (journal.lines.some((l) => !Number.isInteger(l.debitFils) || !Number.isInteger(l.creditFils))) await this.rejectWrite(actor, 'journal.reject', journal.id, 'Journal amounts must be integer fils')
    if (this.require().lockedPeriods.includes(journal.date.slice(0, 7))) await this.rejectWrite(actor, 'journal.reject', journal.id, 'Period locked')
    assertBalanced(journal.lines)
    journal.locked = true
    this.require().journals.push(journal)
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'journal.post', entity: journal.id, detail: journal.memo })
    await this.commit()
    return clone(journal)
  }

  async reverseJournal(actor: Actor, journalId: string): Promise<JournalEntry> {
    this.guard(actor, 'finance.write')
    const original = this.require().journals.find((j) => j.id === journalId)
    if (!original) await this.rejectWrite(actor, 'journal.reverse.reject', journalId, 'Journal not found')
    const found = original!
    if (this.require().lockedPeriods.includes(found.date.slice(0, 7)) || this.require().lockedPeriods.includes(DEMO_TODAY.slice(0, 7))) {
      await this.rejectWrite(actor, 'journal.reverse.reject', journalId, 'Period locked')
    }
    if (this.require().journals.some((j) => j.reversal_of === journalId)) await this.rejectWrite(actor, 'journal.reverse.reject', journalId, 'Journal already reversed')
    const reversal: JournalEntry = {
      tenant_id: TENANT_ID,
      id: `${journalId}-REV`,
      date: DEMO_TODAY,
      memo: `Reversal of ${journalId}`,
      lines: found.lines.map((l) => ({ account: l.account, debitFils: l.creditFils, creditFils: l.debitFils })),
      locked: true,
      reversal_of: journalId,
    }
    this.require().journals.push(reversal)
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'journal.reverse', entity: reversal.id, detail: journalId })
    await this.commit()
    return clone(reversal)
  }

  async initiateExit(actor: Actor, employeeId: string): Promise<ExitCase> {
    this.guard(actor, 'workforce.write')
    const existing = this.require().exits.find((e) => e.employee_id === employeeId)
    if (existing) return clone(existing)
    const exit: ExitCase = {
      tenant_id: TENANT_ID,
      id: `EXIT-${employeeId}`,
      employee_id: employeeId,
      kind: 'Resignation',
      exit_date: DEMO_TODAY,
      notice: true,
      clearance: { site: false, camp: false, hr: false, finance: false },
      unpaid_leave_days: 0,
      unused_leave_days: 0,
      loan_fils: 0,
      settled: false,
    }
    this.require().exits.push(exit)
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'exit.initiate', entity: exit.id, detail: employeeId })
    await this.commit()
    return clone(exit)
  }

  async updateClearance(actor: Actor, exitId: string, dept: keyof ExitCase['clearance']): Promise<ExitCase> {
    this.guard(actor, 'workforce.write')
    const exit = this.require().exits.find((e) => e.id === exitId)
    if (!exit) throw new Error('Exit not found')
    exit.clearance[dept] = true
    const emp = this.require().employees.find((e) => e.id === exit.employee_id)
    if (emp && exit.kind !== 'Deceased') emp.status = 'Notice Period'
    if (emp && exit.kind === 'Deceased') emp.status = 'Deceased'
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'exit.clearance', entity: exitId, detail: dept })
    await this.commit()
    return clone(exit)
  }

  async settleExit(actor: Actor, exitId: string): Promise<ExitCase> {
    this.guard(actor, 'workforce.write')
    const exit = this.require().exits.find((e) => e.id === exitId)
    if (!exit) throw new Error('Exit not found')
    const clear = exit.clearance
    if (!clear.site || !clear.camp || !clear.hr || !clear.finance) throw new Error('Final settlement locked until 4 departments clear')
    const emp = this.require().employees.find((e) => e.id === exit.employee_id)!
    const fixed = emp.basic_fils + emp.transport_fils + emp.food_fils + emp.housing_fils
    const result = computeGratuity({
      basicFils: emp.basic_fils,
      fixedFils: fixed,
      daysEmployed: daysBetween(emp.join_date, exit.exit_date),
      unpaidLeaveDays: exit.unpaid_leave_days,
      unusedAnnualLeaveDays: exit.unused_leave_days,
      outstandingLoanFils: exit.loan_fils,
      nationality: emp.nationality,
    })
    const loan = this.require().loans.find((l) => l.employee_id === emp.id && l.status === 'Open')
    if (loan) {
      loan.balance_fils = 0
      loan.status = 'Cleared'
    }
    exit.settled = true
    emp.status = exit.kind === 'Deceased' ? 'Deceased' : 'Exited'
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'exit.settle', entity: exitId, detail: String(result.netSettlementFils) })
    await this.commit()
    return clone(exit)
  }

  async rejoin(actor: Actor, employeeId: string, newJoinDate: string): Promise<Employee> {
    this.guard(actor, 'workforce.write')
    const emp = this.require().employees.find((e) => e.id === employeeId)
    if (emp?.status === 'Deceased') throw new Error('Deceased employees cannot re-join')
    if (!emp || emp.status !== 'Exited') throw new Error('Only exited employees can re-join')
    const openLoan = this.require().loans.some((l) => l.employee_id === employeeId && l.status === 'Open' && l.balance_fils > 0)
    if (openLoan) throw new Error('Re-join blocked: pending loan')
    const exit = this.require().exits.find((e) => e.employee_id === employeeId)
    if (!exit?.settled) throw new Error('Re-join blocked: final settlement incomplete')
    if (newJoinDate.slice(0, 7) <= exit.exit_date.slice(0, 7)) throw new Error('New join date must be after the exit month')
    emp.status = 'Re-Joined'
    emp.join_date = newJoinDate
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'employee.rejoin', entity: employeeId, detail: newJoinDate })
    await this.commit()
    return clone(emp)
  }

  async reviseCompensation(actor: Actor, employeeId: string, trade: string, basicFils: number): Promise<Employee> {
    this.guard(actor, 'workforce.write')
    if (!Number.isInteger(basicFils) || basicFils <= 0) throw new Error('Basic salary must be integer fils')
    const emp = this.require().employees.find((e) => e.id === employeeId)
    if (!emp) throw new Error('Employee not found')
    const revision = {
      tenant_id: TENANT_ID,
      id: `ROLE-${employeeId}-${this.require().roleRevisions.length + 1}`,
      employee_id: employeeId,
      trade,
      basic_fils: basicFils,
      status: 'Pending' as const,
    }
    this.require().roleRevisions.push(revision)
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'employee.revise.submit', entity: revision.id, detail: `${trade}:${basicFils}` })
    await this.commit()
    return clone(emp)
  }

  async decideRoleRevision(actor: Actor, revisionId: string, decision: 'Approved' | 'Rejected'): Promise<Employee> {
    this.guard(actor, 'workforce.write')
    const revision = this.require().roleRevisions.find((row) => row.id === revisionId)
    if (!revision) throw new Error('Role revision not found')
    const gate = guardTransition({ kind: 'role', state: revision.status, openedAt: DEMO_NOW_ISO }, decision, actor.role)
    if (!gate.ok) throw new Error(gate.reason)
    const emp = this.require().employees.find((e) => e.id === revision.employee_id)
    if (!emp) throw new Error('Employee not found')
    revision.status = decision
    if (decision === 'Approved') {
      emp.trade = revision.trade
      emp.basic_fils = revision.basic_fils
    }
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'employee.revise.decide', entity: revision.id, detail: decision })
    await this.commit()
    return clone(emp)
  }

  async approvePendingEmployee(actor: Actor, employeeId: string): Promise<Employee> {
    this.guard(actor, 'workforce.write')
    const emp = this.require().employees.find((e) => e.id === employeeId)
    if (!emp || emp.status !== 'Pending') throw new Error('Only pending imported employees can be approved')
    emp.status = 'Active'
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'employee.approve', entity: employeeId, detail: 'Pending import approved' })
    await this.commit(true)
    return clone(emp)
  }

  async importEmployees(actor: Actor, csv: string, mapping?: { name_en: string; name_ar: string; trade: string; nationality: string; basic_aed: string }): Promise<{ accepted: number; duplicates: string[]; rejected: { line: number; reason: string }[] }> {
    this.guard(actor, 'workforce.write')
    const { importEmployees } = await import('../engines/csvImporter')
    const existing = this.require().employees
    const result = importEmployees(
      csv,
      mapping ?? { name_en: 'English', name_ar: 'Arabic', trade: 'Trade', nationality: 'Nation', basic_aed: 'Basic' },
      existing,
      this.require().settings.import_salary_cap_aed,
    )
    for (const row of result.accepted) {
      existing.push({
        tenant_id: TENANT_ID,
        id: row.employee_id,
        mohre_person_id: '',
        name_en: row.name_en,
        name_ar: row.name_ar,
        nationality: row.nationality,
        gender: 'M',
        trade: row.trade,
        department: 'Unassigned',
        basic_fils: row.basic_fils,
        transport_fils: 0,
        food_fils: 0,
        housing_fils: 0,
        iban: '',
        routing_code: '',
        camp_id: null,
        room_id: null,
        bed_id: null,
        site_id: null,
        join_date: DEMO_TODAY,
        status: 'Pending',
        establishment_id: '',
        bank_code: '',
        pdpl_consent: false,
        phone: '',
        emirates_id: '',
        wps_ready: false,
      })
    }
    await this.appendAudit({ at: DEMO_NOW_ISO, actor: actor.userId, action: 'employee.import', entity: 'csv', detail: `${result.accepted.length} accepted, ${result.rejected.length} rejected` })
    await this.commit(true)
    return { accepted: result.accepted.length, duplicates: result.duplicates, rejected: result.rejected }
  }

  async purgeLocationPings(actor: Actor): Promise<number> {
    this.guard(actor, 'camps.read')
    const snap = this.require()
    const before = snap.pings.length
    snap.pings = snap.pings.filter((p) => daysBetween(p.timestamp_gst.slice(0, 10), DEMO_TODAY) <= 90)
    await this.commit()
    return before - snap.pings.length
  }

  private async appendAudit(entry: Omit<AuditEntry, 'id' | 'tenant_id'>): Promise<void> {
    if (!entry.actor || !entry.action) throw new Error('Audit entry requires actor and action')
    const snap = this.require()
    snap.audit.push({ tenant_id: TENANT_ID, id: `AUD-${snap.audit.length + 1}`, ...entry })
  }

  async updateSettings(actor: Actor, patch: Partial<Settings>): Promise<Settings> {
    this.guard(actor, 'settings.write')
    Object.assign(this.require().settings, patch)
    await this.commit()
    return clone(this.require().settings)
  }

  async search(query: string): Promise<{ id: string; label: string; route: string }[]> {
    return searchIndex(this.index, query).map(({ id, label, route }) => ({ id, label, route }))
  }

  trialBalanceDelta(): number {
    return trialBalance(this.require().journals.map((j) => ({ id: j.id, date: j.date, memo: j.memo, lines: j.lines, locked: j.locked }))).deltaFils
  }

  async getPayrollLines(actor: Actor): Promise<PayrollLine[]> {
    this.guard(actor, 'payroll.read')
    return clone(this.require().payrollLines)
  }
}

export function addYears(iso: string, years: number): string {
  return addDays(iso, years * 365)
}
