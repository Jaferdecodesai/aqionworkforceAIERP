export type Role =
  | 'Super Admin'
  | 'HR Manager'
  | 'Camp Supervisor'
  | 'Site Manager'
  | 'Payroll Officer'
  | 'Accountant'
  | 'Executive Viewer'
  | 'ESS Employee'

export type Action =
  | 'overview.read'
  | 'workforce.read'
  | 'workforce.write'
  | 'camps.read'
  | 'camps.write'
  | 'camps.supervise'
  | 'attendance.read'
  | 'attendance.write'
  | 'attendance.approve_ot'
  | 'attendance.approve_leave'
  | 'payroll.read'
  | 'payroll.write'
  | 'payroll.clear_exceptions'
  | 'finance.read'
  | 'finance.write'
  | 'ess.self'
  | 'demo.reset'
  | 'settings.write'
  | 'reports.export'

const MATRIX: Record<Role, Action[]> = {
  'Super Admin': [
    'overview.read', 'workforce.read', 'workforce.write', 'camps.read', 'camps.write', 'camps.supervise',
    'attendance.read', 'attendance.write', 'attendance.approve_ot', 'attendance.approve_leave', 'payroll.read', 'payroll.write', 'payroll.clear_exceptions',
    'finance.read', 'finance.write', 'demo.reset', 'settings.write', 'reports.export',
  ],
  'HR Manager': [
    'overview.read', 'workforce.read', 'workforce.write', 'camps.read', 'attendance.read', 'attendance.approve_leave', 'reports.export',
  ],
  'Camp Supervisor': [
    'overview.read', 'camps.read', 'camps.supervise',
  ],
  'Site Manager': [
    'overview.read', 'camps.read', 'camps.write', 'attendance.read', 'attendance.write', 'attendance.approve_ot',
  ],
  'Payroll Officer': [
    'overview.read', 'workforce.read', 'attendance.read', 'attendance.write', 'attendance.approve_ot', 'payroll.read', 'payroll.write', 'payroll.clear_exceptions', 'reports.export',
  ],
  Accountant: [
    'overview.read', 'payroll.read', 'finance.read', 'finance.write', 'reports.export',
  ],
  'Executive Viewer': [
    'overview.read', 'reports.export',
  ],
  'ESS Employee': [
    'ess.self',
  ],
}

export function can(role: Role, action: Action): boolean {
  return MATRIX[role]?.includes(action) ?? false
}

export function assertCan(role: Role, action: Action): void {
  if (!can(role, action)) throw new Error(`Role ${role} cannot ${action}`)
}

/** ESS employees may only read their own employee id. */
export function canReadEmployee(role: Role, actorEmployeeId: string | null, targetEmployeeId: string): boolean {
  if (role === 'ESS Employee') return actorEmployeeId === targetEmployeeId
  return can(role, 'workforce.read') || can(role, 'payroll.read') || can(role, 'attendance.read') || can(role, 'camps.read') || role === 'Super Admin'
}

export const ROLE_SEATS: Record<Exclude<Role, 'ESS Employee'>, number> = {
  'Super Admin': 2,
  'HR Manager': 3,
  'Camp Supervisor': 5,
  'Site Manager': 6,
  'Payroll Officer': 3,
  Accountant: 4,
  'Executive Viewer': 2,
}
