/** Frozen demo clock. All expiry, PDC, payroll and dashboard dates use this instant. */
export const DEMO_TIMEZONE = 'Asia/Dubai'
export const DEMO_TODAY = '2026-12-31'
export const DEMO_NOW_ISO = '2026-12-31T10:31:00+04:00'
export const DEMO_MONTH = '122026'
export const DEMO_PAY_START = '2026-12-01'
export const DEMO_PAY_END = '2026-12-31'
export const TENANT_ID = 'tenant-aqion-demo'

export function demoDate(): Date {
  return new Date(`${DEMO_TODAY}T12:00:00+04:00`)
}

export function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso}T00:00:00Z`)
  const to = Date.parse(`${toIso}T00:00:00Z`)
  return Math.round((to - from) / 86_400_000)
}

export const TRANSFER_REQUEST_GST = '2026-12-31T11:30:14+04:00'

export function receiptAfterRequest(requestIso: string, minutesLater = 40): string {
  const at = new Date(Date.parse(requestIso) + minutesLater * 60_000)
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: DEMO_TIMEZONE, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(at)
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '00'
  return `${pick('hour')}:${pick('minute')}:${pick('second')} GST`
}

export function addDays(iso: string, days: number): string {
  const t = Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000
  return new Date(t).toISOString().slice(0, 10)
}

export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(y!, (m! - 1) + months, d!))
  return date.toISOString().slice(0, 10)
}

const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

export function formatDubaiShort(isoDate = DEMO_TODAY, locale: 'en' | 'ar' = 'en'): string {
  const date = new Date(`${isoDate}T12:00:00+04:00`)
  if (locale === 'ar') {
    const parts = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      timeZone: DEMO_TIMEZONE,
    }).formatToParts(date)
    const day = parts.find((part) => part.type === 'day')?.value ?? ''
    const month = Number(parts.find((part) => part.type === 'month')?.value ?? '1')
    const year = parts.find((part) => part.type === 'year')?.value ?? ''
    return `${day} ${AR_MONTHS[month - 1]} ${year}`
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: DEMO_TIMEZONE,
  }).format(date)
}

export function formatChartTick(isoDate: string, locale: 'en' | 'ar' = 'en', withYear = true): string {
  const full = formatDubaiShort(isoDate, locale)
  return withYear ? full : full.replace(/ \d{4}$/, '')
}

export function formatDubaiLong(isoDate = DEMO_TODAY): string {
  const date = new Date(`${isoDate}T12:00:00+04:00`)
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: DEMO_TIMEZONE,
  }).format(date)
}
