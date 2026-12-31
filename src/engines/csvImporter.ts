export interface ColumnMapping {
  name_en: string
  name_ar: string
  trade: string
  nationality: string
  basic_aed: string
}

export interface ImportRow {
  name_en: string
  name_ar: string
  trade: string
  nationality: string
  basic_fils: number
  employee_id: string
}

export interface ImportResult {
  accepted: ImportRow[]
  duplicates: string[]
  rejected: { line: number; reason: string }[]
}

const REQUIRED: (keyof ColumnMapping)[] = ['name_en', 'name_ar', 'trade', 'nationality', 'basic_aed']

export function mapColumns(headers: string[], mapping: ColumnMapping): Record<keyof ColumnMapping, number> {
  const index = {} as Record<keyof ColumnMapping, number>
  for (const key of REQUIRED) {
    const at = headers.findIndex((h) => h.trim().toLowerCase() === mapping[key].trim().toLowerCase())
    if (at < 0) throw new Error(`Missing column ${mapping[key]}`)
    index[key] = at
  }
  return index
}

export function nextEmployeeId(existing: string[]): string {
  let max = 0
  for (const id of existing) {
    const n = Number(id.replace('EMP-', ''))
    if (Number.isInteger(n) && n > max) max = n
  }
  return `EMP-${String(max + 1).padStart(4, '0')}`
}

export function parseCsv(text: string): string[][] {
  return text.trim().split(/\r?\n/).map((line) => line.split(',').map((cell) => cell.trim()))
}

/** Two-tier onboarding: map columns, reject duplicates, then assign rule-code employee IDs. */
const PII_PATTERNS: { label: string; pattern: RegExp; compact?: boolean }[] = [
  { label: 'Emirates ID', pattern: /(?<!\d)784\d{4}\d{7}\d(?!\d)/, compact: true },
  { label: 'email', pattern: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i },
  { label: 'phone number', pattern: /(?<!\d)(?:\+?971|00971|0)?5\d{8}(?!\d)/, compact: true },
  { label: 'IBAN', pattern: /\bAE\d{2}[A-Z0-9]{19}\b/i },
]

export function piiReason(value: string): string | null {
  const compact = value.replace(/[\s-]/g, '')
  for (const item of PII_PATTERNS) {
    const haystack = item.compact ? compact : value
    if (item.pattern.test(haystack)) return `Free-text field contains a ${item.label}`
  }
  return null
}

export function importEmployees(csv: string, mapping: ColumnMapping, existing: { id: string; name_en: string; name_ar: string }[], salaryCapAed = 50_000): ImportResult {
  const rows = parseCsv(csv)
  const headers = rows[0] ?? []
  const cols = mapColumns(headers, mapping)
  const accepted: ImportRow[] = []
  const duplicates: string[] = []
  const rejected: { line: number; reason: string }[] = []
  const seen = new Set(existing.map((e) => `${e.name_en.toLowerCase()}|${e.name_ar}`))
  const ids = existing.map((e) => e.id)

  rows.slice(1).forEach((row, i) => {
    const line = i + 2
    const name_en = row[cols.name_en] ?? ''
    const name_ar = row[cols.name_ar] ?? ''
    const trade = row[cols.trade] ?? ''
    const nationality = row[cols.nationality] ?? ''
    const basic = Number(row[cols.basic_aed])
    const pii = [name_en, name_ar, trade, nationality].map(piiReason).find(Boolean)
    if (pii) {
      rejected.push({ line, reason: pii })
      return
    }
    if (!name_en || !name_ar || !trade || !nationality) {
      rejected.push({ line, reason: 'Required field missing' })
      return
    }
    if (!Number.isInteger(basic) || basic <= 0) {
      rejected.push({ line, reason: 'Basic salary must be a positive whole AED amount' })
      return
    }
    if (basic > salaryCapAed) {
      rejected.push({ line, reason: `Basic salary exceeds the ${salaryCapAed} AED import cap` })
      return
    }
    const key = `${name_en.toLowerCase()}|${name_ar}`
    if (seen.has(key)) {
      duplicates.push(name_en)
      return
    }
    seen.add(key)
    const employee_id = nextEmployeeId([...ids, ...accepted.map((r) => r.employee_id)])
    accepted.push({ name_en, name_ar, trade, nationality, basic_fils: basic * 100, employee_id })
  })

  return { accepted, duplicates, rejected }
}
