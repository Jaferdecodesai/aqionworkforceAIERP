/** Integer fils. 1 AED = 100 fils. Never use floats for money. */

export type Fils = number

export function filsFromAed(aedWhole: number, filsPart = 0): Fils {
  if (!Number.isInteger(aedWhole) || !Number.isInteger(filsPart)) {
    throw new Error('AED inputs must be integers')
  }
  return aedWhole * 100 + filsPart
}

export function assertFils(value: number, label = 'amount'): Fils {
  if (!Number.isInteger(value)) {
    throw new Error(`${label} must be integer fils, got ${value}`)
  }
  return value
}

/** Round half away from zero to integer fils. */
export function roundFils(value: number): Fils {
  if (!Number.isFinite(value)) throw new Error('non-finite money')
  return value < 0 ? -Math.round(-value) : Math.round(value)
}

export function formatAed(fils: Fils, withSymbol = true): string {
  assertFils(fils)
  const sign = fils < 0 ? '-' : ''
  const abs = Math.abs(fils)
  const whole = Math.floor(abs / 100)
  const frac = String(abs % 100).padStart(2, '0')
  const grouped = whole.toLocaleString('en-AE')
  return `${sign}${withSymbol ? 'AED ' : ''}${grouped}.${frac}`
}

export function formatAedCompact(fils: Fils): string {
  assertFils(fils)
  const aed = fils / 100
  if (Math.abs(aed) >= 1_000_000) return `AED ${(aed / 1_000_000).toFixed(1)}M`
  if (Math.abs(aed) >= 1_000) return `AED ${(aed / 1_000).toFixed(1)}K`
  return formatAed(fils)
}

export function sumFils(values: Fils[]): Fils {
  let total = 0
  for (const v of values) total += assertFils(v)
  return total
}
