import type { Fils } from './money'
import type { JournalLine } from './pdcAccounting'

export interface PostedJournal {
  id: string
  date: string
  memo: string
  lines: JournalLine[]
  locked: boolean
  reversalOf?: string
}

export interface AccountBalance {
  account: string
  debitFils: Fils
  creditFils: Fils
  balanceFils: Fils
}

export function trialBalance(journals: PostedJournal[]): { rows: AccountBalance[]; debitFils: Fils; creditFils: Fils; deltaFils: Fils } {
  const map = new Map<string, AccountBalance>()
  for (const jv of journals) {
    for (const line of jv.lines) {
      const row = map.get(line.account) ?? { account: line.account, debitFils: 0, creditFils: 0, balanceFils: 0 }
      row.debitFils += line.debitFils
      row.creditFils += line.creditFils
      row.balanceFils = row.debitFils - row.creditFils
      map.set(line.account, row)
    }
  }
  const rows = [...map.values()].sort((a, b) => a.account.localeCompare(b.account))
  const debitFils = rows.reduce((s, r) => s + r.debitFils, 0)
  const creditFils = rows.reduce((s, r) => s + r.creditFils, 0)
  return { rows, debitFils, creditFils, deltaFils: debitFils - creditFils }
}

export function assertBalanced(lines: JournalLine[]): void {
  const debit = lines.reduce((s, l) => s + l.debitFils, 0)
  const credit = lines.reduce((s, l) => s + l.creditFils, 0)
  if (debit !== credit) throw new Error(`Unbalanced journal ${debit} != ${credit}`)
  if (lines.some((l) => l.debitFils < 0 || l.creditFils < 0)) throw new Error('Negative journal line')
}
