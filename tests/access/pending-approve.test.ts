import { describe, expect, it } from 'vitest'
import { createMemoryRepo } from '../../src/db/indexedDbAdapter'

describe('pending import approval', () => {
  it('approves a pending imported employee and audits the change', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const hr = { role: 'HR Manager' as const, userId: 'hr', employeeId: null }
    await repo.importEmployees(hr, 'English,Arabic,Trade,Nation,Basic\nImported Worker,عامل مستورد,Mason,IN,1600\nBad,,Mason,IN,1600')
    const imported = (await repo.getSnapshot()).employees.find((e) => e.name_en === 'Imported Worker')!
    expect(imported.status).toBe('Pending')
    await expect(repo.approvePendingEmployee({ role: 'Executive Viewer', userId: 'exec', employeeId: null }, imported.id)).rejects.toThrow(/cannot/)
    const approved = await repo.approvePendingEmployee(hr, imported.id)
    expect(approved.status).toBe('Active')
    expect((await repo.getSnapshot()).audit.some((row) => row.action === 'employee.approve' && row.entity === imported.id)).toBe(true)
  })
})
