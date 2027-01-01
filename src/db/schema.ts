import type { Role } from '../rbac/can'
import type { PdcDirection, PdcState } from '../engines/pdcAccounting'
import type { Fils } from '../engines/money'

export type StatusTone = 'Verified' | 'Review' | 'Blocked' | 'Match'

export interface Employee {
  tenant_id: string
  id: string
  mohre_person_id: string
  name_en: string
  name_ar: string
  nationality: string
  gender: 'M' | 'F'
  trade: string
  department: string
  basic_fils: Fils
  transport_fils: Fils
  food_fils: Fils
  housing_fils: Fils
  iban: string
  routing_code: string
  camp_id: string | null
  room_id: string | null
  bed_id: string | null
  site_id: string | null
  join_date: string
  status: 'Active' | 'Pending' | 'Probation' | 'On Leave' | 'Notice Period' | 'Suspended' | 'Exited' | 'Re-Joined' | 'Deceased'
  establishment_id: string
  bank_code: string
  pdpl_consent: boolean
  phone: string
  emirates_id: string
  wps_ready: boolean
}

export interface EmployeeDocument {
  tenant_id: string
  id: string
  employee_id: string
  doc_type: string
  doc_no: string
  expiry_date: string | null
  status: StatusTone | 'Missing'
}

export interface Camp {
  tenant_id: string
  id: string
  name: string
  emirate: 'Dubai' | 'Abu Dhabi' | 'Sharjah'
  mohre_reg_no: string
  supervisors_assigned: number
  capacity_beds: number
}

export interface CampRoom {
  tenant_id: string
  id: string
  camp_id: string
  block: string
  room_no: string
  area_sqm: number
  max_beds: number
  occupied_beds: number
}

export interface WorkSite {
  tenant_id: string
  id: string
  name: string
  client_name: string
  lat: number
  lng: number
  geofence_radius_m: number
  trade_quotas: Record<string, number>
}

export type TaskStatus = 'In Progress' | 'Pending / Blocked' | 'Finished'

export interface DailyTask {
  tenant_id: string
  id: string
  site_id: string
  date: string
  start_date: string
  target_date: string
  task_code: string
  trade: string
  scope: string
  progress_pct: number
  status: TaskStatus
  crew_ids: string[]
  crew_size: number
  blocker_note?: string
  completed_at_gst?: string
  escalated?: boolean
}

export interface DailySiteReportRecord {
  tenant_id: string
  id: string
  date: string
  site_id: string
  supervisor_name: string
  present_count: number
  absent_count: number
  half_day_count: number
  ot_hours: number
  work_completed: string
  pending_blockers: string
  materials_required: string
  remarks: string
  submitted_at_gst: string
}

export interface SiteMusterRecord {
  tenant_id: string
  site_id: string
  date: string
  absent_override?: number
  half_day: number
  ot_hours: number
  confirmed: boolean
  confirmed_by?: string
  confirmed_at_gst?: string
}

export type PurchaseUrgency = 'Routine' | 'Urgent' | 'Critical'
export type PurchaseStatus = 'Requested' | 'Approved' | 'Ordered' | 'Delivered'

export interface PurchaseRequisition {
  tenant_id: string
  id: string
  site_id: string
  item: string
  category: string
  quantity: string
  urgency: PurchaseUrgency
  estimated_cost_fils: Fils
  status: PurchaseStatus
  requested_by: string
  requested_at: string
  dsr_id?: string
  ap_journal_id?: string
}

export interface LocationPing {
  tenant_id: string
  id: string
  employee_id: string
  site_id: string
  timestamp_gst: string
  lat: number
  lng: number
  distance_m: number
  within_shift_window: boolean
  status: StatusTone
}

export interface Transfer {
  tenant_id: string
  id: string
  employee_id: string
  from_camp_id: string
  to_camp_id: string
  to_room_id: string
  to_bed: string
  from_site_id: string | null
  to_site_id: string | null
  effective_date: string
  status: 'Pending' | 'Approved' | 'Deferred'
  mohre_sync_flag: boolean
  reason: string
  message_ar: string
  gloss_en: string
  requested_at?: string
  receipt_at?: string
}

export interface Timesheet {
  tenant_id: string
  id: string
  employee_id: string
  work_date: string
  site_id: string
  status: string
  reg_hrs: number
  ot_day_hrs: number
  ot_night_hrs: number
  ot_rest_hrs: number
  is_ramadan: boolean
  approved: boolean
  start_min?: number
  end_min?: number
}

export interface EssRequest {
  tenant_id: string
  id: string
  employee_id: string
  type: 'Leave' | 'Loan' | 'Ticket' | 'Overtime' | 'Profile' | 'Onboarding' | 'Exit'
  message_ar: string
  gloss_en: string
  payload: Record<string, string | number>
  status: 'Pending' | 'Approved' | 'Rejected'
  approver_id: string | null
}

export interface PayrollLine {
  tenant_id: string
  run_id: string
  employee_id: string
  basic_fils: Fils
  fixed_fils: Fils
  ot_fils: Fils
  unpaid_fils: Fils
  advance_fils: Fils
  gross_fils: Fils
  net_fils: Fils
  wps_status: StatusTone
}

export interface PayrollRun {
  tenant_id: string
  id: string
  month: string
  status: 'Draft' | 'Locked' | 'Posted'
  total_gross_fils: Fils
  total_net_fils: Fils
  sif_built: boolean
}

export interface JournalEntry {
  tenant_id: string
  id: string
  date: string
  memo: string
  lines: { account: string; debitFils: Fils; creditFils: Fils }[]
  locked: boolean
  reversal_of?: string
}

export interface PdcRecord {
  tenant_id: string
  id: string
  direction: PdcDirection
  party: string
  amount_fils: Fils
  cheque_date: string
  state: PdcState
  security: boolean
  invoice_id: string | null
  history: { at: string; from: PdcState; to: PdcState; journal_id: string }[]
}

export interface AuditEntry {
  tenant_id: string
  id: string
  at: string
  actor: string
  action: string
  entity: string
  detail: string
}

export interface SystemUser {
  tenant_id: string
  id: string
  name: string
  role: Role
  camp_id?: string
  site_id?: string
}

export interface Loan {
  tenant_id: string
  id: string
  employee_id: string
  principal_fils: Fils
  emi_fils: Fils
  balance_fils: Fils
  status: 'Open' | 'Cleared'
}

export interface ExitCase {
  tenant_id: string
  id: string
  employee_id: string
  kind: 'Resignation' | 'Termination' | 'Deceased'
  exit_date: string
  notice: boolean
  clearance: { site: boolean; camp: boolean; hr: boolean; finance: boolean }
  unpaid_leave_days: number
  unused_leave_days: number
  loan_fils: Fils
  settled: boolean
}

export interface ActivityItem {
  tenant_id: string
  id: string
  actor: string
  summary: string
  status: StatusTone
  at: string
  route: string
}

export interface Settings {
  tenant_id: string
  camp_count: number
  site_count: number
  trade_count: number
  ot_daily_cap_hours: number
  supervisor_ratio: number
  supervisor_ratio_mode: 'warn' | 'block'
  wps_floor_bps: number
  wps_denominator: 'gross_earned' | 'fixed_contract'
  wps_behaviour: 'block' | 'warn'
  sandbox: boolean
  time_cards_locked: boolean
  import_salary_cap_aed: number
}

export interface RoleRevision {
  tenant_id: string
  id: string
  employee_id: string
  trade: string
  basic_fils: Fils
  status: 'Pending' | 'Approved' | 'Rejected'
}

export interface SeedSnapshot {
  employees: Employee[]
  documents: EmployeeDocument[]
  camps: Camp[]
  rooms: CampRoom[]
  sites: WorkSite[]
  tasks: DailyTask[]
  dsrReports: DailySiteReportRecord[]
  musterRecords: SiteMusterRecord[]
  purchaseRequisitions: PurchaseRequisition[]
  pings: LocationPing[]
  transfers: Transfer[]
  timesheets: Timesheet[]
  ess: EssRequest[]
  journals: JournalEntry[]
  pdcs: PdcRecord[]
  audit: AuditEntry[]
  users: SystemUser[]
  loans: Loan[]
  exits: ExitCase[]
  activity: ActivityItem[]
  settings: Settings
  attendancePresentToday: number
  payrollRuns: PayrollRun[]
  payrollLines: PayrollLine[]
  lockedPeriods: string[]
  payrollExceptions: { employee_id: string; advance_fils?: number; iban?: string }[]
  roleRevisions: RoleRevision[]
}

export const SEED_VERSION = 12
export const SCHEMA_VERSION = 6
