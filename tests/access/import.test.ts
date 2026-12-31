import { describe, expect, it } from 'vitest'
import { createMemoryRepo } from '../../src/db/indexedDbAdapter'

describe('csv import records', () => {
  it('creates pending employees without copying another worker identity', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const hr = { role: 'HR Manager' as const, userId: 'hr', employeeId: null }
    const before = (await repo.getSnapshot()).employees[0]!
    const result = await repo.importEmployees(hr, 'English,Arabic,Trade,Nation,Basic\nImported Worker,عامل مستورد,Mason,IN,1600\nBad,عامل,Mason,IN,90000')
    expect(result.accepted).toBe(1)
    expect(result.rejected[0]?.reason).toMatch(/import cap/)
    const imported = (await repo.getSnapshot()).employees.find((e) => e.name_en === 'Imported Worker')!
    expect(imported.status).toBe('Pending')
    expect(imported.pdpl_consent).toBe(false)
    expect(imported.iban).toBe('')
    expect(imported.emirates_id).toBe('')
    expect(imported.mohre_person_id).toBe('')
    expect(imported.phone).toBe('')
    expect(imported.bed_id).toBeNull()
    expect(imported.iban).not.toBe(before.iban)
  })
})
