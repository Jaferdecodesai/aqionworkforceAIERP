import type { Fils } from './money'

export type PdcDirection = 'Received' | 'Issued'
export type PdcState =
  | 'Received'
  | 'Held'
  | 'Deposited'
  | 'Cleared'
  | 'Bounced'
  | 'Replaced'
  | 'Returned'
  | 'Cancelled'

export interface JournalLine {
  account: string
  debitFils: Fils
  creditFils: Fils
}

export interface PdcTransition {
  direction: PdcDirection
  from: PdcState
  to: PdcState
  lines: (amount: Fils) => JournalLine[]
  label: string
}

const dr = (account: string, amount: Fils): JournalLine => ({ account, debitFils: amount, creditFils: 0 })
const cr = (account: string, amount: Fils): JournalLine => ({ account, debitFils: 0, creditFils: amount })

/** One transition table for received and issued cheques. Every transition posts a balanced journal. */
export const PDC_TRANSITIONS: PdcTransition[] = [
  {
    direction: 'Received',
    from: 'Received',
    to: 'Held',
    label: 'Receive customer PDC',
    lines: (amount) => [dr('1003', amount), cr('1200', amount)],
  },
  {
    direction: 'Received',
    from: 'Held',
    to: 'Deposited',
    label: 'Deposit received PDC',
    lines: (amount) => [dr('1002', amount), cr('1003', amount)],
  },
  {
    direction: 'Received',
    from: 'Deposited',
    to: 'Cleared',
    label: 'Clear received PDC',
    lines: () => [],
  },
  {
    direction: 'Received',
    from: 'Held',
    to: 'Bounced',
    label: 'Bounce received PDC before deposit',
    lines: (amount) => [dr('1200', amount), cr('1003', amount)],
  },
  {
    direction: 'Received',
    from: 'Deposited',
    to: 'Bounced',
    label: 'Bounce received PDC after deposit',
    lines: (amount) => [dr('1200', amount), cr('1002', amount)],
  },
  {
    direction: 'Received',
    from: 'Bounced',
    to: 'Replaced',
    label: 'Replace bounced received PDC',
    lines: (amount) => [dr('1003', amount), cr('1200', amount)],
  },
  {
    direction: 'Received',
    from: 'Held',
    to: 'Returned',
    label: 'Return received PDC',
    lines: (amount) => [dr('1200', amount), cr('1003', amount)],
  },
  {
    direction: 'Received',
    from: 'Held',
    to: 'Cancelled',
    label: 'Cancel received PDC',
    lines: (amount) => [dr('1200', amount), cr('1003', amount)],
  },
  {
    direction: 'Issued',
    from: 'Held',
    to: 'Held',
    label: 'Issue supplier PDC',
    lines: (amount) => [dr('2000', amount), cr('2003', amount)],
  },
  {
    direction: 'Issued',
    from: 'Held',
    to: 'Cleared',
    label: 'Clear issued PDC',
    lines: (amount) => [dr('2003', amount), cr('1002', amount)],
  },
  {
    direction: 'Issued',
    from: 'Held',
    to: 'Cancelled',
    label: 'Cancel issued PDC',
    lines: (amount) => [dr('2003', amount), cr('2000', amount)],
  },
  {
    direction: 'Issued',
    from: 'Held',
    to: 'Returned',
    label: 'Return issued PDC',
    lines: (amount) => [dr('2003', amount), cr('2000', amount)],
  },
]

export const BOUNCE_FEE_FILS = 10_000

export function bounceFeeJournal(): JournalLine[] {
  return [dr('6100', BOUNCE_FEE_FILS), cr('1002', BOUNCE_FEE_FILS)]
}

export function findTransition(direction: PdcDirection, from: PdcState, to: PdcState): PdcTransition {
  const found = PDC_TRANSITIONS.find((t) => t.direction === direction && t.from === from && t.to === to)
  if (!found) throw new Error(`No PDC transition ${direction} ${from} -> ${to}`)
  return found
}

export function journalBalances(lines: JournalLine[]): boolean {
  const drTotal = lines.reduce((s, l) => s + l.debitFils, 0)
  const crTotal = lines.reduce((s, l) => s + l.creditFils, 0)
  return drTotal === crTotal
}

/** Security cheques cannot be deposited. */
export function assertNotSecurityDeposit(isSecurity: boolean, to: PdcState): void {
  if (isSecurity && (to === 'Deposited' || to === 'Cleared')) {
    throw new Error('Security cheques are blocked from lodgement')
  }
}
