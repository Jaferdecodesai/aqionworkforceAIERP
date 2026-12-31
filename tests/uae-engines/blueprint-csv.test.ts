import { describe, expect, it } from 'vitest'
import { dwellHours, guardTransition } from '../../src/engines/blueprintEngine'
import { importEmployees, nextEmployeeId } from '../../src/engines/csvImporter'

describe('approval workflow engine', () => {
  it('allows a site manager to approve a pending transfer and blocks a second approval', () => {
    expect(guardTransition({ kind: 'transfer', state: 'Pending', openedAt: '2026-12-31T07:30:00+04:00' }, 'Approved', 'Site Manager').ok).toBe(true)
    expect(guardTransition({ kind: 'transfer', state: 'Approved', openedAt: '2026-12-31T07:30:00+04:00' }, 'Approved', 'Site Manager').ok).toBe(false)
    expect(guardTransition({ kind: 'leave', state: 'Pending', openedAt: '2026-12-31T07:30:00+04:00' }, 'Approved', 'Site Manager').ok).toBe(false)
    expect(guardTransition({ kind: 'leave', state: 'Pending', openedAt: '2026-12-31T07:30:00+04:00' }, 'Approved', 'HR Manager').ok).toBe(true)
    expect(dwellHours('2026-12-31T07:30:00+04:00', '2026-12-31T10:30:00+04:00')).toBe(3)
  })
})

describe('csv importer', () => {
  it('maps columns, skips duplicates, and assigns the next rule-code id', () => {
    const csv = [
      'English,Arabic,Trade,Nation,Basic',
      'Amal Al-Mansoori,أمل المنصوري,HVAC Technician,AE,1800',
      'New Worker,عامل جديد,Mason,IN,1600',
      'Bad Row,,Mason,IN,1600',
    ].join('\n')
    const result = importEmployees(csv, {
      name_en: 'English',
      name_ar: 'Arabic',
      trade: 'Trade',
      nationality: 'Nation',
      basic_aed: 'Basic',
    }, [{ id: 'EMP-2500', name_en: 'Amal Al-Mansoori', name_ar: 'أمل المنصوري' }])
    expect(result.duplicates).toEqual(['Amal Al-Mansoori'])
    expect(result.rejected).toHaveLength(1)
    expect(result.accepted[0]?.employee_id).toBe('EMP-2501')
    expect(result.accepted[0]?.basic_fils).toBe(160_000)
    expect(nextEmployeeId(['EMP-0009', 'EMP-0010'])).toBe('EMP-0011')
  })

  it('rejects PII patterns and salaries above the cap', () => {
    const csv = [
      'English,Arabic,Trade,Nation,Basic',
      'Call 0501234567,عامل,Mason,IN,1600',
      'Spaced 784 1990 1234567 1,عامل,Mason,IN,1600',
      'Hyphen phone 050-123-4567,عامل,Mason,IN,1600',
      'Mail me@example.com,عامل,Mason,IN,1600',
      'ID 784-1990-1234567-1,عامل,Mason,IN,1600',
      'IBAN AE070331234567890123456,عامل,Mason,IN,1600',
      'High Pay,أجر عال,Mason,IN,90000',
      'Ok Worker,عامل مقبول,Mason,IN,1600',
    ].join('\n')
    const result = importEmployees(csv, {
      name_en: 'English', name_ar: 'Arabic', trade: 'Trade', nationality: 'Nation', basic_aed: 'Basic',
    }, [], 50_000)
    expect(result.rejected.map((row) => row.reason)).toEqual([
      'Free-text field contains a phone number',
      'Free-text field contains a Emirates ID',
      'Free-text field contains a phone number',
      'Free-text field contains a email',
      'Free-text field contains a Emirates ID',
      'Free-text field contains a IBAN',
      'Basic salary exceeds the 50000 AED import cap',
    ])
    expect(result.accepted).toHaveLength(1)
  })
})
