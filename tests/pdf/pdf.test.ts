import { describe, expect, it } from 'vitest'
import { buildCampHeadcountPdf, buildPayslipPdf } from '../../src/engines/pdfExporter'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const artifacts = process.env.ARTIFACTS_DIR ?? 'test-artifacts'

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
    mkdirSync(artifacts, { recursive: true })
    writeFileSync(join(artifacts, 'payslip-EMP-1042-SAMPLE.pdf'), payslip)
    writeFileSync(join(artifacts, 'camp-headcount-SAMPLE.pdf'), camps)
  })
})
