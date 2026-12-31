import { DEMO_TODAY, addDays, daysBetween } from '../config/demoClock'
import type { Camp, Employee, EmployeeDocument, PdcRecord, SeedSnapshot, Transfer, EssRequest, WorkSite } from './schema'

export function campHeadcount(employees: Employee[], campId: string): number {
  return employees.filter((e) => e.camp_id === campId && e.status !== 'Exited' && e.status !== 'Deceased').length
}

export function activeWorkforce(employees: Employee[]): number {
  return employees.filter((e) => e.status !== 'Exited' && e.status !== 'Deceased' && e.status !== 'Pending').length
}

export function supervisorAlert(camp: Camp, employees: Employee[], ratio: number): boolean {
  const heads = campHeadcount(employees, camp.id)
  return camp.supervisors_assigned > 0 && heads / camp.supervisors_assigned > ratio
}

export function pendingApprovals(snapshot: Pick<SeedSnapshot, 'transfers' | 'ess' | 'pdcs' | 'documents'>): number {
  const transfers = snapshot.transfers.filter((t: Transfer) => t.status === 'Pending').length
  const ess = snapshot.ess.filter((e: EssRequest) => e.status === 'Pending').length
  const pdcs = snapshot.pdcs.filter((p: PdcRecord) => p.state === 'Bounced' || p.state === 'Deposited' || (p.state === 'Held' && p.cheque_date <= '2026-12-31')).length
  return transfers + ess + pdcs
}

/** PDC vault: held or deposited cheques only. Bounced, cleared, cancelled and returned are excluded. */
export function pdcVault(pdcs: PdcRecord[]): { count: number; amountFils: number } {
  const held = pdcs.filter((p) => !p.security && (p.state === 'Held' || p.state === 'Deposited'))
  return { count: held.length, amountFils: held.reduce((s, p) => s + p.amount_fils, 0) }
}

export function expiringWithin(documents: EmployeeDocument[], days: number, today = DEMO_TODAY): EmployeeDocument[] {
  return documents.filter((d) => {
    if (!d.expiry_date || d.status === 'Missing') return false
    const delta = daysBetween(today, d.expiry_date)
    return delta >= 0 && delta <= days
  })
}

export function wpsReadyCount(employees: Employee[]): number {
  return employees.filter((e) => e.wps_ready && /^\d{14}$/.test(e.mohre_person_id) && e.iban.startsWith('AE')).length
}

function attendanceEligible(employee: Employee): boolean {
  return employee.status !== 'Exited' && employee.status !== 'Deceased' && employee.status !== 'Pending'
}

function attendanceRank(employeeId: string, date: string): number {
  let hash = 2166136261
  const key = `${employeeId}:${date}`
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Present headcount for a demo date. 31 Dec 2026 is locked to the KPI of 2,355. */
export function presentCountOn(_employees: Employee[], date: string, lockedToday = 2355): number {
  if (date === DEMO_TODAY) return lockedToday
  if (date === '2026-12-30') return 2462
  const span = 2480 - 2310
  return 2310 + (attendanceRank('DAY', date) % (span + 1))
}

export function presentEmployeeIds(employees: Employee[], date: string, presentCount: number): Set<string> {
  const eligible = employees.filter(attendanceEligible)
  const ranked = [...eligible].sort((a, b) => attendanceRank(a.id, date) - attendanceRank(b.id, date) || a.id.localeCompare(b.id))
  const take = Math.min(presentCount, ranked.length)
  return new Set(ranked.slice(0, take).map((e) => e.id))
}

export interface SiteMusterRow {
  site: WorkSite
  assigned: number
  present: number
  timesheets: number
}

/** Daily muster rolled up from the 2,500-employee roster so site totals equal the Present KPI. */
export function musterRoll(snapshot: Pick<SeedSnapshot, 'employees' | 'sites' | 'attendancePresentToday'>, date = DEMO_TODAY): SiteMusterRow[] {
  const presentIds = presentEmployeeIds(snapshot.employees, date, presentCountOn(snapshot.employees, date, snapshot.attendancePresentToday))
  return snapshot.sites.map((site) => {
    const assigned = snapshot.employees.filter((e) => e.site_id === site.id && attendanceEligible(e))
    const present = assigned.filter((e) => presentIds.has(e.id)).length
    return { site, assigned: assigned.length, present, timesheets: present }
  })
}

export function dailyPresentSeries(snapshot: Pick<SeedSnapshot, 'employees' | 'attendancePresentToday'>, days = 30): { date: string; present: number }[] {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(DEMO_TODAY, i - (days - 1))
    return { date, present: presentCountOn(snapshot.employees, date, snapshot.attendancePresentToday) }
  })
}

export function occupiedBeds(snapshot: Pick<SeedSnapshot, 'rooms'>): number {
  return snapshot.rooms.reduce((sum, room) => sum + room.occupied_beds, 0)
}

export function totalBeds(snapshot: Pick<SeedSnapshot, 'camps'>): number {
  return snapshot.camps.reduce((sum, camp) => sum + camp.capacity_beds, 0)
}
