import { describe, expect, it } from 'vitest'
import { can, canReadEmployee, type Action, type Role } from '../../src/rbac/can'
import { createMemoryRepo } from '../../src/db/indexedDbAdapter'

const ROLES: Role[] = ['Super Admin', 'HR Manager', 'Camp Supervisor', 'Site Manager', 'Payroll Officer', 'Accountant', 'Executive Viewer', 'ESS Employee']
const ACTIONS: Action[] = [
  'overview.read', 'workforce.read', 'workforce.write', 'camps.read', 'camps.write', 'camps.supervise',
  'attendance.read', 'attendance.write', 'attendance.approve_ot', 'attendance.approve_leave',
  'payroll.read', 'payroll.write', 'payroll.clear_exceptions', 'finance.read', 'finance.write',
  'ess.self', 'demo.reset', 'settings.write', 'reports.export',
]

const ALLOWED: Record<Role, Action[]> = {
  'Super Admin': ACTIONS.filter((a) => a !== 'ess.self'),
  'HR Manager': ['overview.read', 'workforce.read', 'workforce.write', 'camps.read', 'attendance.read', 'attendance.approve_leave', 'reports.export'],
  'Camp Supervisor': ['overview.read', 'camps.read', 'camps.supervise'],
  'Site Manager': ['overview.read', 'camps.read', 'camps.write', 'attendance.read', 'attendance.write', 'attendance.approve_ot'],
  'Payroll Officer': ['overview.read', 'workforce.read', 'attendance.read', 'attendance.write', 'attendance.approve_ot', 'payroll.read', 'payroll.write', 'payroll.clear_exceptions', 'reports.export'],
  Accountant: ['overview.read', 'payroll.read', 'finance.read', 'finance.write', 'reports.export'],
  'Executive Viewer': ['overview.read', 'reports.export'],
  'ESS Employee': ['ess.self'],
}

describe('role matrix', () => {
  it('matches the published permission matrix for every role and action', () => {
    for (const role of ROLES) {
      for (const action of ACTIONS) {
        expect(can(role, action), `${role} ${action}`).toBe(ALLOWED[role].includes(action))
      }
    }
    expect(can('Camp Supervisor', 'finance.read')).toBe(false)
    expect(can('HR Manager', 'attendance.approve_ot')).toBe(false)
    expect(can('Executive Viewer', 'workforce.write')).toBe(false)
  })

  it('lets an ESS employee read only their own record', async () => {
    expect(canReadEmployee('ESS Employee', 'EMP-1042', 'EMP-1042')).toBe(true)
    expect(canReadEmployee('ESS Employee', 'EMP-1042', 'EMP-0001')).toBe(false)
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const ess = { role: 'ESS Employee' as const, userId: 'EMP-1042', employeeId: 'EMP-1042' }
    expect((await repo.getEmployee(ess, 'EMP-1042'))?.id).toBe('EMP-1042')
    await expect(repo.getEmployee(ess, 'EMP-0001')).rejects.toThrow(/own record/)
  })
})

describe('store access and ledger guards', () => {
  it('rejects OT approval from HR and rejects a second decision', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    await expect(repo.decideEss({ role: 'HR Manager', userId: 'hr', employeeId: null }, 'ESS-OT-1042', 'Approved')).rejects.toThrow(/cannot/)
    const site = { role: 'Site Manager' as const, userId: 'site', employeeId: null, siteId: 'SITE-02' }
    await repo.decideEss(site, 'ESS-OT-1042', 'Approved')
    await expect(repo.decideEss(site, 'ESS-OT-1042', 'Approved')).rejects.toThrow(/not pending/)
  })

  it('counts approved overtime from the timesheet once', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const site = { role: 'Site Manager' as const, userId: 'site', employeeId: null, siteId: 'SITE-02' }
    const pay = { role: 'Payroll Officer' as const, userId: 'pay', employeeId: null }
    await repo.decideEss(site, 'ESS-OT-1042', 'Approved')
    await repo.clearPayrollExceptions(pay)
    await repo.lockTimeCards(pay)
    const first = await repo.runPayroll(pay)
    const line = first.lines.find((l) => l.employee_id === 'EMP-1042')!
    expect(line.ot_fils).toBe(11_250)
    const second = await repo.runPayroll(pay)
    expect(second.lines.find((l) => l.employee_id === 'EMP-1042')?.ot_fils).toBe(11_250)
    expect((await repo.getSnapshot()).payrollLines.find((l) => l.employee_id === 'EMP-1042')?.ot_fils).toBe(11_250)
  })

  it('posts payroll GL once and reverses a journal once', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const pay = { role: 'Payroll Officer' as const, userId: 'pay', employeeId: null }
    const books = { role: 'Accountant' as const, userId: 'acc', employeeId: null }
    await repo.clearPayrollExceptions(pay)
    await repo.lockTimeCards(pay)
    await repo.runPayroll(pay)
    const first = await repo.postPayrollGl(pay)
    const again = await repo.postPayrollGl(pay)
    expect(again.id).toBe(first.id)
    expect((await repo.getSnapshot()).journals.filter((j) => j.id === 'JV-PAY-122026')).toHaveLength(1)
    await repo.reverseJournal(books, first.id)
    await expect(repo.reverseJournal(books, first.id)).rejects.toThrow(/already reversed/)
    await expect(repo.postJournal(books, {
      tenant_id: 'tenant-aqion-demo',
      id: 'JV-LOCK',
      date: '2026-11-15',
      memo: 'locked',
      lines: [
        { account: '5100', debitFils: 100, creditFils: 0 },
        { account: '2200', debitFils: 0, creditFils: 100 },
      ],
      locked: false,
    })).rejects.toThrow(/locked/)
    const rejected = (await repo.getSnapshot()).audit.filter((row) => row.action === 'journal.reject')
    expect(rejected.some((row) => row.detail === 'Period locked')).toBe(true)
    await expect(repo.reverseJournal(books, 'JV-0001')).rejects.toThrow(/Period locked/)
    expect((await repo.getSnapshot()).audit.some((row) => row.action === 'journal.reverse.reject' && row.detail === 'Period locked')).toBe(true)
  })

  it('audits a rejected overlapping timesheet and accepts a split shift', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const site = { role: 'Site Manager' as const, userId: 'site', employeeId: null, siteId: 'SITE-01' }
    const base = {
      tenant_id: 'tenant-aqion-demo',
      employee_id: 'EMP-0100',
      work_date: '2026-12-15',
      site_id: 'SITE-01',
      status: 'Present',
      ot_day_hrs: 0,
      ot_night_hrs: 0,
      ot_rest_hrs: 0,
      is_ramadan: false,
      approved: true,
    }
    await repo.addTimesheet(site, { ...base, id: 'TS-AM', reg_hrs: 4, start_min: 8 * 60, end_min: 12 * 60 })
    const afternoon = await repo.addTimesheet(site, { ...base, id: 'TS-PM', reg_hrs: 4, start_min: 13 * 60, end_min: 17 * 60 })
    expect(afternoon.id).toBe('TS-PM')
    await expect(repo.addTimesheet(site, { ...base, id: 'TS-DUP', reg_hrs: 4, start_min: 8 * 60, end_min: 12 * 60 })).rejects.toThrow(/Duplicate timesheet range/)
    await expect(repo.addTimesheet({ ...site, siteId: 'SITE-02' }, {
      ...base,
      id: 'TS-OVER',
      employee_id: 'EMP-1042',
      work_date: '2026-12-01',
      site_id: 'SITE-02',
      reg_hrs: 8,
      start_min: 9 * 60,
      end_min: 12 * 60,
    })).rejects.toThrow(/Overlapping/)
    const audit = (await repo.getSnapshot()).audit
    expect(audit.some((row) => row.action === 'timesheet.reject' && row.detail === 'Overlapping timesheet')).toBe(true)
    expect(audit.some((row) => row.action === 'timesheet.reject' && row.detail === 'Duplicate timesheet range')).toBe(true)
  })

  it('rejects split-shift overtime that exceeds the daily cap across the day', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const site = { role: 'Site Manager' as const, userId: 'site', employeeId: null, siteId: 'SITE-01' }
    const base = {
      tenant_id: 'tenant-aqion-demo',
      employee_id: 'EMP-0100',
      work_date: '2026-12-16',
      site_id: 'SITE-01',
      status: 'Present',
      reg_hrs: 4,
      ot_night_hrs: 0,
      ot_rest_hrs: 0,
      is_ramadan: false,
      approved: true,
    }
    await repo.addTimesheet(site, { ...base, id: 'TS-OT-AM', ot_day_hrs: 2, start_min: 8 * 60, end_min: 14 * 60 })
    await expect(repo.addTimesheet(site, { ...base, id: 'TS-OT-PM', ot_day_hrs: 2, start_min: 15 * 60, end_min: 21 * 60 })).rejects.toThrow(/Daily overtime cap exceeded/)
    const audit = (await repo.getSnapshot()).audit
    expect(audit.some((row) => row.action === 'timesheet.reject' && row.entity === 'TS-OT-PM' && row.detail === 'Daily overtime cap exceeded')).toBe(true)
    expect((await repo.getSnapshot()).timesheets.some((row) => row.id === 'TS-OT-PM')).toBe(false)
  })

  it('scopes camp supervisors and rejects deceased rejoin', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    await expect(repo.assignSupervisor({ role: 'Camp Supervisor', userId: 'camp', employeeId: null, campId: 'CAMP-A' }, 'CAMP-D', 3)).rejects.toThrow(/assigned camp/)
    await expect(repo.assignSupervisor({ role: 'Camp Supervisor', userId: 'camp', employeeId: null }, 'CAMP-A', 3)).rejects.toThrow(/no assigned camp/)
    await expect(repo.decideEss({ role: 'Site Manager', userId: 'site', employeeId: null, siteId: 'SITE-01' }, 'ESS-OT-1042', 'Approved')).rejects.toThrow(/assigned site/)
    await expect(repo.decideEss({ role: 'Site Manager', userId: 'site', employeeId: null }, 'ESS-OT-1042', 'Approved')).rejects.toThrow(/no assigned site/)
    const hr = { role: 'HR Manager' as const, userId: 'hr', employeeId: null }
    const submitted = await repo.reviseCompensation(hr, 'EMP-1042', 'Supervisor', 200_000)
    expect(submitted.trade).not.toBe('Supervisor')
    const revision = (await repo.getSnapshot()).roleRevisions[0]!
    expect(revision.status).toBe('Pending')
    const approved = await repo.decideRoleRevision(hr, revision.id, 'Approved')
    expect(approved.trade).toBe('Supervisor')
    expect((await repo.getSnapshot()).audit.some((row) => row.action === 'employee.revise.decide')).toBe(true)
  })
})


