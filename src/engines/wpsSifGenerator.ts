import { ibanMod97 } from './iban'
import type { Fils } from './money'

export const SIF_WATERMARK = 'SAMPLE - not for bank submission'

export interface SifEmployeeLine {
  mohrePersonId: string
  routingCode: string
  iban: string
  payStart: string
  payEnd: string
  daysInPeriod: number
  fixedFils: Fils
  /** Net variable / net pay components. SCR uses net pay = fixed + variable paid. */
  variableFils: Fils
  unpaidLeaveDays: number
  housingFils: Fils
  conveyanceFils: Fils
  overtimeFils: Fils
  establishmentId: string
  bankCode: string
  netPayFils: Fils
}

export interface SifFile {
  filename: string
  establishmentId: string
  bankCode: string
  content: string
  edrCount: number
  totalNetFils: Fils
  watermark: string
}

function aed(fils: Fils): string {
  const sign = fils < 0 ? '-' : ''
  const abs = Math.abs(fils)
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

function assertLine(line: SifEmployeeLine): void {
  if (!/^\d{14}$/.test(line.mohrePersonId)) throw new Error('EDR person id')
  if (!/^\d{9}$/.test(line.routingCode)) throw new Error('EDR routing')
  if (!ibanMod97(line.iban)) throw new Error(`IBAN MOD-97 failed for ${line.mohrePersonId}`)
  if (line.payEnd < line.payStart) throw new Error('pay end before start')
  if (line.fixedFils < 0 || line.variableFils < 0 || line.netPayFils < 0) throw new Error('negative amount')
}

/**
 * Build split SIF files keyed by establishment + bank.
 * EDR fixed/variable are scaled so fixed + variable = net pay, and SCR-08 equals the sum of those net amounts.
 */
export function buildCombinedSif(
  lines: SifEmployeeLine[],
  opts: { employerId: string; employerRouting: string; fileDate: string; fileTime: string; salaryMonth: string; employerRef: string },
): SifFile {
  const files = buildSifFiles(lines.map((line) => ({ ...line, establishmentId: opts.employerId, bankCode: 'ALL' })), opts)
  const file = files[0]
  if (!file) throw new Error('No SIF lines')
  return { ...file, establishmentId: opts.employerId, bankCode: 'ALL', edrCount: lines.length }
}

export function buildSifFiles(
  lines: SifEmployeeLine[],
  opts: { employerId: string; employerRouting: string; fileDate: string; fileTime: string; salaryMonth: string; employerRef: string },
): SifFile[] {
  const groups = new Map<string, SifEmployeeLine[]>()
  for (const line of lines) {
    assertLine(line)
    const key = `${line.establishmentId}|${line.bankCode}`
    const bucket = groups.get(key) ?? []
    bucket.push(line)
    groups.set(key, bucket)
  }

  const yymmdd = opts.fileDate.slice(2).replace(/-/g, '')
  const hhmmss = `${opts.fileTime}00`.slice(0, 6)
  const files: SifFile[] = []

  for (const [key, group] of groups) {
    const [establishmentId, bankCode] = key.split('|')
    const rows: string[] = []
    let totalNet = 0
    for (const line of group) {
      const gross = line.fixedFils + line.variableFils
      let fixedOut = line.fixedFils
      let variableOut = line.variableFils
      if (gross !== line.netPayFils) {
        // Keep the SIF payable equal to net pay. Deductions reduce fixed first, then variable.
        const deduction = gross - line.netPayFils
        if (deduction < 0) throw new Error('net exceeds gross')
        if (deduction <= fixedOut) fixedOut -= deduction
        else {
          variableOut -= deduction - fixedOut
          fixedOut = 0
        }
      }
      if (fixedOut + variableOut !== line.netPayFils) throw new Error('net split mismatch')
      totalNet += line.netPayFils
      rows.push([
        'EDR',
        line.mohrePersonId,
        line.routingCode,
        line.iban,
        line.payStart,
        line.payEnd,
        String(line.daysInPeriod),
        aed(fixedOut),
        aed(variableOut),
        String(line.unpaidLeaveDays),
      ].join(','))
      if (variableOut > 0) {
        rows.push([
          'EVP',
          line.mohrePersonId,
          line.routingCode,
          aed(line.housingFils),
          aed(line.conveyanceFils),
          '0.00',
          '0.00',
          aed(Math.min(line.overtimeFils, variableOut)),
          aed(Math.max(0, variableOut - Math.min(line.overtimeFils, variableOut))),
          '0.00',
        ].join(','))
      }
    }
    rows.push([
      'SCR',
      opts.employerId.padStart(13, '0'),
      opts.employerRouting,
      opts.fileDate,
      opts.fileTime,
      opts.salaryMonth,
      String(group.length),
      aed(totalNet),
      'AED',
      opts.employerRef.slice(0, 35),
    ].join(','))

    const content = `${rows.join('\r\n')}\r\n`
    files.push({
      filename: `${establishmentId!.padStart(13, '0')}${yymmdd}${hhmmss}-${bankCode}-SAMPLE.SIF`,
      establishmentId: establishmentId!,
      bankCode: bankCode!,
      content,
      edrCount: group.length,
      totalNetFils: totalNet,
      watermark: SIF_WATERMARK,
    })
  }
  return files
}

function filsFromAedField(value: string): number {
  const negative = value.startsWith('-')
  const [whole, frac] = (negative ? value.slice(1) : value).split('.')
  if (!whole || !/^\d+$/.test(whole) || frac == null || !/^\d{2}$/.test(frac)) throw new Error(`SIF amount must be AED with 2 decimals: ${value}`)
  const fils = Number(whole) * 100 + Number(frac)
  if (!Number.isInteger(fils)) throw new Error('SIF amount is not integer fils')
  return negative ? -fils : fils
}

export function validateSif(content: string): { edrCount: number; totalFils: number; scrCount: number; scrTotalFils: number } {
  if (!content.endsWith('\r\n')) throw new Error('SIF must use CRLF')
  if (content.includes('SAMPLE - not for bank submission')) throw new Error('Watermark must stay out of the SIF body')
  const rows = content.trimEnd().split('\r\n')
  let edrCount = 0
  let totalFils = 0
  let scrCount = -1
  let scrTotalFils = -1
  for (const row of rows) {
    const cols = row.split(',')
    if (cols.length !== 10) throw new Error(`expected 10 fields: ${row}`)
    if (cols[0] === 'EDR') {
      edrCount += 1
      totalFils += filsFromAedField(cols[7]!) + filsFromAedField(cols[8]!)
    } else if (cols[0] === 'SCR') {
      scrCount = Number(cols[6])
      scrTotalFils = filsFromAedField(cols[7]!)
    }
  }
  if (scrCount !== edrCount) throw new Error('SCR count mismatch')
  if (scrTotalFils !== totalFils) throw new Error('SCR total mismatch')
  return { edrCount, totalFils, scrCount, scrTotalFils }
}

export function sumSplitTotals(files: SifFile[]): { edrCount: number; totalNetFils: number } {
  return files.reduce(
    (acc, file) => {
      const parsed = validateSif(file.content)
      return { edrCount: acc.edrCount + parsed.edrCount, totalNetFils: acc.totalNetFils + parsed.totalFils }
    },
    { edrCount: 0, totalNetFils: 0 },
  )
}
