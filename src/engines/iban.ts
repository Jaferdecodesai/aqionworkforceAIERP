/** UAE IBAN MOD-97. Demo IBANs are format-valid and obviously synthetic. */

export function ibanMod97(iban: string): boolean {
  const compact = iban.replace(/\s+/g, '').toUpperCase()
  if (!/^AE\d{21}$/.test(compact)) return false
  const rearranged = compact.slice(4) + compact.slice(0, 4)
  let expanded = ''
  for (const ch of rearranged) {
    const code = ch.charCodeAt(0)
    expanded += code >= 65 && code <= 90 ? String(code - 55) : ch
  }
  let remainder = 0
  for (const digit of expanded) {
    remainder = (remainder * 10 + Number(digit)) % 97
  }
  return remainder === 1
}

export function makeSyntheticIban(seq: number): string {
  const bank = '033'
  const account = String(9000000000000000 + (seq % 1_000_000_000_000)).slice(-16)
  const bban = bank + account
  const checkBase = bban + 'AE00'
  let expanded = ''
  for (const ch of checkBase) {
    const code = ch.charCodeAt(0)
    expanded += code >= 65 && code <= 90 ? String(code - 55) : ch
  }
  let remainder = 0
  for (const digit of expanded) remainder = (remainder * 10 + Number(digit)) % 97
  const check = String(98 - remainder).padStart(2, '0')
  const iban = `AE${check}${bban}`
  if (!ibanMod97(iban)) throw new Error('synthetic IBAN failed MOD-97')
  return iban
}

export function isNineDigitRouting(code: string): boolean {
  return /^\d{9}$/.test(code)
}

export function isFourteenDigitMohre(id: string): boolean {
  return /^\d{14}$/.test(id)
}
