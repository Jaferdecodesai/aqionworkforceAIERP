import { DEMO_TODAY, addDays, daysBetween, formatDubaiShort } from '../config/demoClock'
import { formatAed } from '../engines/money'
import type { Camp, Employee, EmployeeDocument, EssRequest, PdcRecord, SeedSnapshot, Transfer, WorkSite } from './schema'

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
  const pdcs = snapshot.pdcs.filter((p: PdcRecord) => p.state === 'Bounced' || p.state === 'Deposited' || (p.state === 'Held' && !p.security && p.cheque_date <= '2026-12-31')).length
  return transfers + ess + pdcs
}

export interface ReviewDeckEntry {
  id: string
  kind: 'transfer' | 'ess' | 'pdc'
  title: string
  subtitle: string
  detail: string
  routeTab: 'Camps' | 'Attendance' | 'Finance'
  routeRail: string
  targetId: string
  initials: string
  timestamp: string
  canQuickApprove: boolean
}

export function buildReviewDeck(snap: SeedSnapshot): ReviewDeckEntry[] {
  const empById = new Map(snap.employees.map((e) => [e.id, e]))
  const campById = new Map(snap.camps.map((c) => [c.id, c.name]))
  const siteById = new Map(snap.sites.map((s) => [s.id, s.name]))
  const items: ReviewDeckEntry[] = []

  for (const tr of snap.transfers.filter((t) => t.status === 'Pending')) {
    const emp = empById.get(tr.employee_id)
    items.push({
      id: tr.id,
      kind: 'transfer',
      title: `Camp Transfer · ${tr.employee_id}`,
      subtitle: `${campById.get(tr.from_camp_id) ?? tr.from_camp_id} → ${campById.get(tr.to_camp_id) ?? tr.to_camp_id}`,
      detail: `${emp?.name_en ?? tr.employee_id} · ${emp?.trade ?? ''} · ${tr.to_bed} · Site: ${siteById.get(tr.to_site_id ?? '') ?? 'Unassigned'}`,
      routeTab: 'Camps',
      routeRail: 'Transfers Queue',
      targetId: tr.id,
      initials: (emp?.name_en ?? 'AA').split(' ').map((p) => p[0]).join('').slice(0, 2),
      timestamp: tr.requested_at ? 'Requested today · 11:30 GST' : 'Requested today · 09:45 GST',
      canQuickApprove: true,
    })
  }

  for (const req of snap.ess.filter((e) => e.status === 'Pending')) {
    const emp = empById.get(req.employee_id)
    items.push({
      id: req.id,
      kind: 'ess',
      title: `${req.type} Request · ${req.employee_id}`,
      subtitle: emp?.name_en ?? req.employee_id,
      detail: `${req.gloss_en} (${emp?.trade ?? 'Crew'})`,
      routeTab: 'Attendance',
      routeRail: 'ESS Requests Queue',
      targetId: req.id,
      initials: (emp?.name_en ?? 'ES').split(' ').map((p) => p[0]).join('').slice(0, 2),
      timestamp: 'Today · 10:31 GST',
      canQuickApprove: false,
    })
  }

  for (const pdc of snap.pdcs.filter((p) => p.state === 'Bounced' || p.state === 'Deposited' || (p.state === 'Held' && !p.security && p.cheque_date <= '2026-12-31'))) {
    items.push({
      id: pdc.id,
      kind: 'pdc',
      title: `PDC ${pdc.state} · ${pdc.id}`,
      subtitle: pdc.party,
      detail: `${formatAed(pdc.amount_fils)} · Due ${formatDubaiShort(pdc.cheque_date)}`,
      routeTab: 'Finance',
      routeRail: 'PDC Register',
      targetId: pdc.id,
      initials: pdc.party.split(' ').map((p) => p[0]).join('').slice(0, 2),
      timestamp: 'Today · 08:45 GST',
      canQuickApprove: false,
    })
  }

  return items
}

/** PDC vault: held or deposited cheques only (excluding security deposits). */
export function pdcVault(pdcs: PdcRecord[]): { count: number; amountFils: number } {
  const held = pdcs.filter((p) => !p.security && (p.state === 'Held' || p.state === 'Deposited'))
  return { count: held.length, amountFils: held.reduce((s, p) => s + p.amount_fils, 0) }
}

export function isPdcStaleAlert(pdc: PdcRecord, today = DEMO_TODAY): boolean {
  if (pdc.state === 'Cleared' || pdc.state === 'Cancelled' || pdc.state === 'Returned') return false
  return daysBetween(pdc.cheque_date, today) >= 150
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

export function attendanceEligible(employee: Employee): boolean {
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
  absent: number
  halfDay: number
  otHours: number
  timesheets: number
  confirmed: boolean
  confirmedAtGst?: string
}

/** Daily muster rolled up from the 2,500-employee roster so site totals equal the Present KPI. */
export function musterRoll(
  snapshot: Pick<SeedSnapshot, 'employees' | 'sites' | 'attendancePresentToday' | 'timesheets'> & { musterRecords?: SeedSnapshot['musterRecords'] },
  date = DEMO_TODAY,
): SiteMusterRow[] {
  const presentIds = presentEmployeeIds(snapshot.employees, date, presentCountOn(snapshot.employees, date, snapshot.attendancePresentToday))
  const otBySite = new Map<string, number>()
  for (const ts of snapshot.timesheets) {
    if (ts.approved && ts.work_date === date) {
      otBySite.set(ts.site_id, (otBySite.get(ts.site_id) ?? 0) + ts.ot_day_hrs + ts.ot_night_hrs + ts.ot_rest_hrs)
    }
  }
  const confBySite = new Map((snapshot.musterRecords ?? []).filter((m) => m.date === date).map((m) => [m.site_id, m]))
  return snapshot.sites.map((site, idx) => {
    const assignedList = snapshot.employees.filter((e) => e.site_id === site.id && attendanceEligible(e))
    const assigned = assignedList.length
    const present = assignedList.filter((e) => presentIds.has(e.id)).length
    const conf = confBySite.get(site.id)
    const halfDay = conf?.half_day ?? (idx % 3 === 0 ? 2 : 0)
    const absent = Math.max(0, assigned - present - halfDay)
    const otHours = conf?.ot_hours ?? (otBySite.get(site.id) ?? 0) + Math.round(present * 0.12)
    return {
      site,
      assigned,
      present,
      absent,
      halfDay,
      otHours,
      timesheets: present,
      confirmed: Boolean(conf?.confirmed),
      confirmedAtGst: conf?.confirmed_at_gst,
    }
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
