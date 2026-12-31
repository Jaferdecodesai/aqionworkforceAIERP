import { can, type Role } from '../rbac/can'

export type WorkflowKind = 'transfer' | 'exit' | 'role' | 'ess' | 'leave' | 'overtime'

export interface WorkflowRecord {
  kind: WorkflowKind
  state: string
  openedAt: string
}

const TRANSITIONS: Record<WorkflowKind, Record<string, string[]>> = {
  transfer: { Pending: ['Approved', 'Deferred'], Approved: [], Deferred: ['Pending'] },
  exit: { Open: ['Clearance', 'Settled'], Clearance: ['Settled'], Settled: [] },
  role: { Pending: ['Approved', 'Rejected'], Approved: [], Rejected: [] },
  ess: { Pending: ['Approved', 'Rejected'], Approved: [], Rejected: [] },
  leave: { Pending: ['Approved', 'Rejected'], Approved: [], Rejected: [] },
  overtime: { Pending: ['Approved', 'Rejected'], Approved: [], Rejected: [] },
}

const ACTION: Record<WorkflowKind, Parameters<typeof can>[1]> = {
  transfer: 'camps.write',
  exit: 'workforce.write',
  role: 'workforce.write',
  ess: 'attendance.approve_ot',
  leave: 'attendance.approve_leave',
  overtime: 'attendance.approve_ot',
}

export function allowedTargets(kind: WorkflowKind, state: string): string[] {
  return TRANSITIONS[kind][state] ?? []
}

export function guardTransition(record: WorkflowRecord, to: string, role: Role): { ok: true } | { ok: false; reason: string } {
  if (!can(role, ACTION[record.kind]) && !(record.kind === 'transfer' && can(role, 'camps.supervise'))) {
    return { ok: false, reason: `Role ${role} cannot move ${record.kind}` }
  }
  if (!allowedTargets(record.kind, record.state).includes(to)) {
    return { ok: false, reason: `Cannot move ${record.kind} from ${record.state} to ${to}` }
  }
  return { ok: true }
}

export function dwellHours(openedAt: string, nowIso: string): number {
  return Math.max(0, (Date.parse(nowIso) - Date.parse(openedAt)) / 3_600_000)
}
