import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { formatAed, type Fils } from './money'

export interface PdfLine {
  labelEn: string
  labelAr: string
  value: string
}

async function loadArabicFont(): Promise<Uint8Array> {
  if (typeof window === 'undefined') {
    const { readFile } = await import('node:fs/promises')
    const fsPath = new URL('../../public/fonts/ibm-plex-sans-arabic-400.ttf', import.meta.url)
    return new Uint8Array(await readFile(fsPath))
  }
  const res = await fetch('/fonts/ibm-plex-sans-arabic-400.ttf')
  if (!res.ok) throw new Error('Arabic font failed to load')
  return new Uint8Array(await res.arrayBuffer())
}

export async function buildBilingualPdf(titleEn: string, titleAr: string, lines: PdfLine[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  const page = doc.addPage([595, 842])
  const latin = await doc.embedFont(StandardFonts.Helvetica)
  const latinBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const arabic = await doc.embedFont(await loadArabicFont())
  page.drawText('AqionWorkforce  ENTERPRISE ERP', { x: 40, y: 800, size: 12, font: latinBold, color: rgb(0.02, 0.3, 0.23) })
  page.drawText('SAMPLE - demo sandbox, synthetic data', { x: 40, y: 782, size: 9, font: latin, color: rgb(0.3, 0.3, 0.3) })
  page.drawText(titleEn, { x: 40, y: 750, size: 16, font: latinBold })
  page.drawText(titleAr, { x: 360, y: 750, size: 14, font: arabic })
  let y = 710
  for (const line of lines) {
    const text = `${line.labelEn}: ${line.value}`
    page.drawText(text.slice(0, 74), { x: 40, y, size: 11, font: latin })
    page.drawText(line.labelAr, { x: 420, y, size: 11, font: arabic })
    y -= 22
    if (y < 60) break
  }
  return doc.save()
}

export async function buildPayslipPdf(input: { employeeId: string; nameEn: string; nameAr: string; netFils: Fils; otFils: Fils; basicFils: Fils }): Promise<Uint8Array> {
  return buildBilingualPdf('Payslip December 2026', 'قسيمة راتب ديسمبر 2026', [
    { labelEn: 'Employee', labelAr: 'الموظف', value: `${input.employeeId} ${input.nameEn}` },
    { labelEn: 'Basic', labelAr: 'الأساسي', value: formatAed(input.basicFils) },
    { labelEn: 'Overtime', labelAr: 'العمل الإضافي', value: formatAed(input.otFils) },
    { labelEn: 'Net pay', labelAr: 'صافي الراتب', value: formatAed(input.netFils) },
  ])
}

export async function buildCampHeadcountPdf(rows: { camp: string; headcount: number; supervisors: number }[]): Promise<Uint8Array> {
  return buildBilingualPdf('Camp headcount report', 'تقرير عدد العاملين في السكن', rows.map((r) => ({
    labelEn: r.camp,
    labelAr: 'السكن',
    value: `${r.headcount} workers · ${r.supervisors} supervisors`,
  })))
}

export async function buildDailySiteReportPdf(dsr: {
  id: string
  date: string
  siteName: string
  supervisor: string
  present: number
  absent: number
  halfDay: number
  otHours: number
  workCompleted: string
  pendingBlockers: string
  materialsRequired: string
  remarks: string
}): Promise<Uint8Array> {
  return buildBilingualPdf('Daily Site Report (DSR)', 'تقرير الموقع اليومي', [
    { labelEn: 'Report ID / Date', labelAr: 'التاريخ', value: `${dsr.id} · ${dsr.date}` },
    { labelEn: 'Worksite', labelAr: 'الموقع', value: dsr.siteName },
    { labelEn: 'Supervisor', labelAr: 'المشرف', value: dsr.supervisor },
    { labelEn: 'Labour Summary', labelAr: 'العمالة', value: `Present ${dsr.present} · Absent ${dsr.absent} · Half ${dsr.halfDay} · OT ${dsr.otHours}h` },
    { labelEn: 'Work Completed', labelAr: 'المنجز', value: dsr.workCompleted },
    { labelEn: 'Pending / Blockers', labelAr: 'المعلق', value: dsr.pendingBlockers || 'None' },
    { labelEn: 'Materials Needed', labelAr: 'المواد', value: dsr.materialsRequired || 'None' },
    { labelEn: 'Remarks', labelAr: 'ملاحظات', value: dsr.remarks || '—' },
  ])
}

export async function buildFinancialStatementsPdf(input: {
  date: string
  trialDeltaFils: Fils
  assetsFils: Fils
  liabilitiesFils: Fils
  equityFils: Fils
  revenueFils: Fils
  expenseFils: Fils
  netProfitFils: Fils
}): Promise<Uint8Array> {
  return buildBilingualPdf('UAE IFRS Financial Pack', 'القوائم المالية', [
    { labelEn: 'As Of Date', labelAr: 'التاريخ', value: input.date },
    { labelEn: 'Trial Balance Delta', labelAr: 'فرق الميزان', value: formatAed(input.trialDeltaFils) },
    { labelEn: 'Total Assets', labelAr: 'الأصول', value: formatAed(input.assetsFils) },
    { labelEn: 'Total Liabilities', labelAr: 'الالتزامات', value: formatAed(input.liabilitiesFils) },
    { labelEn: 'Total Equity', labelAr: 'حقوق الملكية', value: formatAed(input.equityFils) },
    { labelEn: 'Revenue', labelAr: 'الإيرادات', value: formatAed(input.revenueFils) },
    { labelEn: 'Direct & Operating Costs', labelAr: 'التكاليف', value: formatAed(input.expenseFils) },
    { labelEn: 'Net Profit', labelAr: 'صافي الربح', value: formatAed(input.netProfitFils) },
  ])
}
