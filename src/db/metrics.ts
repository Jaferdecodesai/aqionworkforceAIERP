import { DEMO_TODAY, daysBetween } from '../config/demoClock'
import type { Camp, Employee, EmployeeDocument, PdcRecord, SeedSnapshot, Transfer, EssRequest } from './schema'

export function campHeadcount(employees: Employee[], campId: string): number {
  return employees.filter((e) => e.camp_id === campId && e.status !== 'Exited' && e.status !== 'Deceased').length
}

export function activeWorkforce(employees: Employee[]): number {
  return employees.filter((e) => e.status !== 'Exited' && e.status !== 'Deceased').length
}

export function supervisorAlert(camp: Camp, employees: Employee[], ratio: number): boolean {
  const heads = campHeadcount(employees, camp.id)
  return camp.supervisors_assigned > 0 && heads / camp.supervisors_assigned > ratio
}

export function pendingApprovals(snapshot: Pick<SeedSnapshot, 'transfers' | 'ess' | 'pdcs' | 'documents'>): number {
  const transfers = snapshot.transfers.filter((t: Transfer) => t.status === 'Pending').length
  const ess = snapshot.ess.filter((e: EssRequest) => e.status === 'Pending').length
  const docs = snapshot.documents.filter((d: EmployeeDocument) => d.status === 'Review').length
  const pdcs = snapshot.pdcs.filter((p: PdcRecord) => p.state === 'Held' || p.state === 'Deposited' || p.state === 'Bounced').length
  return transfers + ess + docs + pdcs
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
  return employees.filter((e) => e.status !== 'Exited' && /^\d{14}$/.test(e.mohre_person_id) && e.iban.startsWith('AE')).length
}
