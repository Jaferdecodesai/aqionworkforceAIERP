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

export const ACCOUNT_NAMES: Record<string, string> = {
  '1001': 'Petty Cash',
  '1002': 'Bank Account (AED)',
  '1003': 'PDC Receivable',
  '1200': 'Accounts Receivable',
  '2000': 'Accounts Payable',
  '2003': 'PDC Payable',
  '2200': 'Payroll Clearing',
  '3000': "Owner's Equity",
  '3100': 'Retained Earnings',
  '4000': 'Revenue',
  '5100': 'Salary Expense',
  '6100': 'Bank Charges',
}

export function accountName(account: string): string {
  return ACCOUNT_NAMES[account] ?? account
}

export function accountLabel(account: string): string {
  const name = ACCOUNT_NAMES[account]
  return name ? `${account} · ${name}` : account
}

export function balanceSheet(journals: PostedJournal[]): { assetsFils: Fils; liabilitiesFils: Fils; equityFils: Fils; differenceFils: Fils } {
  const tb = trialBalance(journals)
  const assetsFils = tb.rows.filter((r) => r.account.startsWith('1')).reduce((s, r) => s + r.debitFils - r.creditFils, 0)
  const liabilitiesFils = tb.rows.filter((r) => r.account.startsWith('2')).reduce((s, r) => s + r.creditFils - r.debitFils, 0)
  const capitalFils = tb.rows.filter((r) => r.account.startsWith('3')).reduce((s, r) => s + r.creditFils - r.debitFils, 0)
  const revenueFils = tb.rows.filter((r) => r.account.startsWith('4')).reduce((s, r) => s + r.creditFils - r.debitFils, 0)
  const expenseFils = tb.rows.filter((r) => r.account.startsWith('5') || r.account.startsWith('6')).reduce((s, r) => s + r.debitFils - r.creditFils, 0)
  const equityFils = capitalFils + revenueFils - expenseFils
  return { assetsFils, liabilitiesFils, equityFils, differenceFils: assetsFils - liabilitiesFils - equityFils }
}

export function assertBalanced(lines: JournalLine[]): void {
  const debit = lines.reduce((s, l) => s + l.debitFils, 0)
  const credit = lines.reduce((s, l) => s + l.creditFils, 0)
  if (debit !== credit) throw new Error(`Unbalanced journal ${debit} != ${credit}`)
  if (lines.some((l) => l.debitFils < 0 || l.creditFils < 0)) throw new Error('Negative journal line')
}
