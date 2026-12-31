import { describe, expect, it } from 'vitest'
import { buildCampHeadcountPdf, buildPayslipPdf } from '../../src/engines/pdfExporter'
import { mkdirSync, writeFileSync } from 'node:fs'

describe('pdf output', () => {
  it('writes a bilingual payslip and camp headcount report', async () => {
    const payslip = await buildPayslipPdf({
      employeeId: 'EMP-1042',
      nameEn: 'Amal Al-Mansoori',
      nameAr: 'أمل المنصوري',
      netFils: 216_875,
      otFils: 1_875,
      basicFils: 180_000,
    })
    const camps = await buildCampHeadcountPdf([{ camp: 'Mussafah ICAD Camp D', headcount: 480, supervisors: 2 }])
    expect(payslip.byteLength).toBeGreaterThan(400)
    expect(camps.byteLength).toBeGreaterThan(400)
    mkdirSync('/opt/cursor/artifacts', { recursive: true })
    writeFileSync('/opt/cursor/artifacts/payslip-EMP-1042-SAMPLE.pdf', payslip)
    writeFileSync('/opt/cursor/artifacts/camp-headcount-SAMPLE.pdf', camps)
  })
})
