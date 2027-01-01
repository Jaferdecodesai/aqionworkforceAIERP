import { useState } from 'react'
import { DEMO_TODAY, formatDubaiShort } from '../../config/demoClock'
import { isPdcStaleAlert } from '../../db/metrics'
import type { PurchaseUrgency, SeedSnapshot } from '../../db/schema'
import { accountGroup, accountLabel, balanceSheet, fullChartOfAccounts, profitAndLoss, trialBalance } from '../../engines/accounting'
import { formatAed } from '../../engines/money'
import { download } from '../../shell/download'
import { routeArrow, siteName } from '../../shell/format'
import { t } from '../../shell/i18n'
import { StatusPill } from '../../shell/StatusPill'
import type { QueueItem, SharedOpsProps } from './opsTypes'

const PDC_FILTER_CHIPS = [
  { key: 'All', label: 'All' },
  { key: 'Held', label: 'Held' },
  { key: 'Deposited', label: 'Deposited' },
  { key: 'Cleared', label: 'Cleared' },
  { key: 'Bounced-Pre', label: 'Bounced - Pre-Deposit' },
  { key: 'Bounced-Post', label: 'Bounced - Post-Deposit' },
  { key: 'Replaced', label: 'Replaced / Returned' },
  { key: 'Security', label: 'Security Cheques' },
] as const

export function FinanceCanvas({
  rail,
  snap,
  filter,
  setFilter,
  selected,
  setSelected,
  actor,
  repo,
  act,
  locale,
}: SharedOpsProps) {
  const [stmtTab, setStmtTab] = useState<'Balance Sheet' | 'Trial Balance' | 'Profit & Loss' | 'Daybook'>('Balance Sheet')
  const [showPrForm, setShowPrForm] = useState(false)
  const [prSite, setPrSite] = useState(snap.sites[0]?.id ?? 'SITE-01')
  const [prItem, setPrItem] = useState('')
  const [prQty, setPrQty] = useState('10 Units')
  const [prCostAed, setPrCostAed] = useState('5000')
  const [prUrgency, setPrUrgency] = useState<PurchaseUrgency>('Urgent')

  const lockedJournals = snap.journals.map((j) => ({ ...j, locked: true }))
  const tb = trialBalance(lockedJournals)
  const coa = fullChartOfAccounts(lockedJournals)
  const journal = snap.journals.find((j) => j.id === selected) ?? snap.journals[0]
  const touchedAccounts = new Set(journal?.lines.map((l) => l.account) ?? [])

  if (rail === 'Purchase Requisitions') {
    return (
      <>
        <div className="muster-actions" style={{ justifyContent: 'space-between' }}>
          <span className="muted">Construction Material & Major Purchase Queue ({snap.purchaseRequisitions.length})</span>
          <button type="button" className="chip active" onClick={() => setShowPrForm((v) => !v)}>
            {showPrForm ? 'Close Form' : '+ New Requisition'}
          </button>
        </div>
        {showPrForm && (
          <form
            className="event dsr-form"
            onSubmit={(e) => {
              e.preventDefault()
              void act(async () => {
                const aed = Math.round(Number(prCostAed))
                await repo.createPurchaseRequisition(actor, {
                  site_id: prSite,
                  item: prItem || 'Site Material Order',
                  category: 'Site Materials',
                  quantity: prQty,
                  urgency: prUrgency,
                  estimated_cost_fils: aed * 100,
                })
                setPrItem('')
                setShowPrForm(false)
              })
            }}
          >
            <div className="dsr-grid-2">
              <label>{t(locale, 'Site')}
                <select value={prSite} onChange={(e) => setPrSite(e.target.value)}>{snap.sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
              </label>
              <label>Urgency
                <select value={prUrgency} onChange={(e) => setPrUrgency(e.target.value as PurchaseUrgency)}>
                  <option value="Routine">Routine</option>
                  <option value="Urgent">Urgent</option>
                  <option value="Critical">Critical</option>
                </select>
              </label>
            </div>
            <div className="dsr-grid-2">
              <label>Item / Material<input required value={prItem} onChange={(e) => setPrItem(e.target.value)} placeholder="e.g. Copper Cable 4x16mm" /></label>
              <label>Quantity<input value={prQty} onChange={(e) => setPrQty(e.target.value)} /></label>
            </div>
            <label>Estimated Cost (AED)<input type="number" min="1" value={prCostAed} onChange={(e) => setPrCostAed(e.target.value)} /></label>
            <button type="submit" className="cta">Submit Purchase Requisition</button>
          </form>
        )}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Req ID</th>
                <th>{t(locale, 'Site')}</th>
                <th>Item / Category</th>
                <th>Qty</th>
                <th>Urgency</th>
                <th className="num-cell">{t(locale, 'Amount')}</th>
                <th>{t(locale, 'Status')}</th>
              </tr>
            </thead>
            <tbody>
              {snap.purchaseRequisitions.map((pr) => (
                <tr key={pr.id} className={selected === pr.id ? 'selected' : ''} onClick={() => setSelected(pr.id)}>
                  <td><bdi dir="ltr">{pr.id}</bdi></td>
                  <td>{siteName(snap.sites, pr.site_id)}</td>
                  <td><strong>{pr.item}</strong><div className="muted">{pr.category}{pr.dsr_id ? ` · ${pr.dsr_id}` : ''}</div></td>
                  <td>{pr.quantity}</td>
                  <td><StatusPill status={pr.urgency === 'Critical' ? 'Blocked' : pr.urgency === 'Urgent' ? 'Review' : 'Verified'} /></td>
                  <td className="num-cell"><bdi dir="ltr">{formatAed(pr.estimated_cost_fils)}</bdi></td>
                  <td><StatusPill status={pr.status === 'Delivered' || pr.status === 'Approved' ? 'Verified' : 'Review'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )
  }

  if (rail === 'Chart of Accounts') {
    return (
      <>
        {journal && <JournalDetail journal={journal} />}
        <div className="table-wrap coa-desktop">
          <table className="data-table coa-table">
            <thead>
              <tr>
                <th>{t(locale, 'Account')}</th>
                <th>Group</th>
                <th className="num-cell">{t(locale, 'Debit')}</th>
                <th className="num-cell">{t(locale, 'Credit')}</th>
                <th className="num-cell">{t(locale, 'Balance')}</th>
              </tr>
            </thead>
            <tbody>
              {coa.map((r) => (
                <tr key={r.account} className={touchedAccounts.has(r.account) ? 'selected' : ''}>
                  <td>{accountLabel(r.account)}</td>
                  <td className="muted">{accountGroup(r.account)}</td>
                  <td className="num-cell"><bdi dir="ltr">{formatAed(r.debitFils)}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{formatAed(r.creditFils)}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{formatAed(r.balanceFils)}</bdi></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="coa-cards">
          {coa.map((r) => (
            <article key={r.account} className="coa-card">
              <strong>{accountLabel(r.account)}</strong>
              <dl>
                <div><dt>{t(locale, 'Debit')}</dt><dd><bdi dir="ltr">{formatAed(r.debitFils)}</bdi></dd></div>
                <div><dt>{t(locale, 'Credit')}</dt><dd><bdi dir="ltr">{formatAed(r.creditFils)}</bdi></dd></div>
                <div><dt>{t(locale, 'Balance')}</dt><dd><bdi dir="ltr">{formatAed(r.balanceFils)}</bdi></dd></div>
              </dl>
            </article>
          ))}
        </div>
      </>
    )
  }

  if (rail === 'Journal Entries') {
    if (!snap.journals.length) return <p>{t(locale, 'No journal entries for this period.')}</p>
    return (
      <>
        {journal && <JournalDetail journal={journal} />}
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Journal</th><th>{t(locale, 'Date')}</th><th>Memo</th><th className="num-cell">{t(locale, 'Debit')}</th><th className="num-cell">{t(locale, 'Credit')}</th></tr></thead>
            <tbody>
              {snap.journals.map((j) => {
                const debit = j.lines.reduce((s, l) => s + l.debitFils, 0)
                return (
                  <tr key={j.id} className={selected === j.id ? 'selected' : ''} onClick={() => setSelected(j.id)}>
                    <td><bdi dir="ltr">{j.id}</bdi></td>
                    <td><bdi dir="ltr">{formatDubaiShort(j.date)}</bdi></td>
                    <td>{j.memo}</td>
                    <td className="num-cell"><bdi dir="ltr">{formatAed(debit)}</bdi></td>
                    <td className="num-cell"><bdi dir="ltr">{formatAed(debit)}</bdi></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </>
    )
  }

  if (rail === 'Financial Statements') {
    const sheet = balanceSheet(lockedJournals)
    const pnl = profitAndLoss(lockedJournals)
    return (
      <div style={{ display: 'grid', gap: 12 }}>
        <div className="muster-actions" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['Balance Sheet', 'Trial Balance', 'Profit & Loss', 'Daybook'] as const).map((tabName) => (
              <button type="button" key={tabName} className={`chip ${stmtTab === tabName ? 'active' : ''}`} onClick={() => setStmtTab(tabName)}>{tabName}</button>
            ))}
          </div>
          <button
            type="button"
            className="chip"
            onClick={() => act(async () => {
              const { buildFinancialStatementsPdf } = await import('../../engines/pdfExporter')
              const pdf = await buildFinancialStatementsPdf({
                date: DEMO_TODAY,
                trialDeltaFils: tb.deltaFils,
                assetsFils: sheet.assetsFils,
                liabilitiesFils: sheet.liabilitiesFils,
                equityFils: sheet.equityFils,
                revenueFils: pnl.totalRevenueFils,
                expenseFils: pnl.totalExpenseFils,
                netProfitFils: pnl.netProfitFils,
              })
              download(pdf, 'financial-pack-DEC2026-SAMPLE.pdf')
            })}
          >{t(locale, 'Export Financial Pack PDF')}</button>
        </div>

        <div className="event">
          <p data-testid="bs-assets">Assets <bdi dir="ltr">{formatAed(sheet.assetsFils)}</bdi></p>
          <p data-testid="bs-liabilities">Liabilities <bdi dir="ltr">{formatAed(sheet.liabilitiesFils)}</bdi></p>
          <p data-testid="bs-equity">Equity <bdi dir="ltr">{formatAed(sheet.equityFils)}</bdi></p>
          <p data-testid="balance-equation">Assets = Liabilities + Equity · difference <bdi dir="ltr">{formatAed(sheet.differenceFils)}</bdi></p>
        </div>

        {stmtTab === 'Trial Balance' && (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>{t(locale, 'Account')}</th><th className="num-cell">{t(locale, 'Debit')}</th><th className="num-cell">{t(locale, 'Credit')}</th><th className="num-cell">{t(locale, 'Balance')}</th></tr></thead>
              <tbody>
                {tb.rows.map((r) => (
                  <tr key={r.account}>
                    <td>{accountLabel(r.account)}</td>
                    <td className="num-cell"><bdi dir="ltr">{formatAed(r.debitFils)}</bdi></td>
                    <td className="num-cell"><bdi dir="ltr">{formatAed(r.creditFils)}</bdi></td>
                    <td className="num-cell"><bdi dir="ltr">{formatAed(r.balanceFils)}</bdi></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {stmtTab === 'Profit & Loss' && (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>P&amp;L Account</th><th className="num-cell">{t(locale, 'Amount')}</th></tr></thead>
              <tbody>
                {pnl.revenueRows.map((r) => <tr key={r.account}><td>{accountLabel(r.account)}</td><td className="num-cell"><bdi dir="ltr">{formatAed(r.creditFils - r.debitFils)}</bdi></td></tr>)}
                {pnl.expenseRows.map((r) => <tr key={r.account}><td>{accountLabel(r.account)}</td><td className="num-cell"><bdi dir="ltr">-{formatAed(r.debitFils - r.creditFils)}</bdi></td></tr>)}
                <tr><td><strong>Net Profit / (Loss)</strong></td><td className="num-cell"><strong><bdi dir="ltr">{formatAed(pnl.netProfitFils)}</bdi></strong></td></tr>
              </tbody>
            </table>
          </div>
        )}

        {stmtTab === 'Daybook' && (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>JV</th><th>{t(locale, 'Date')}</th><th>Memo</th><th className="num-cell">{t(locale, 'Amount')}</th></tr></thead>
              <tbody>{snap.journals.map((j) => <tr key={j.id}><td><bdi dir="ltr">{j.id}</bdi></td><td><bdi dir="ltr">{formatDubaiShort(j.date)}</bdi></td><td>{j.memo}</td><td className="num-cell"><bdi dir="ltr">{formatAed(j.lines.reduce((s, l) => s + l.debitFils, 0))}</bdi></td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
    )
  }

  if (rail === 'Payments & Receipts') {
    const receipts = snap.pdcs.filter((p) => p.direction === 'Received')
    const payments = snap.pdcs.filter((p) => p.direction === 'Issued')
    return <><h3>Receipts</h3><PdcMini rows={receipts} /><h3>Payments</h3>{payments.length ? <PdcMini rows={payments} /> : <p>No issued payments in this sample.</p>}</>
  }

  if (rail === 'Camp Petty Cash') {
    const cash = snap.journals.filter((j) => j.lines.some((l) => l.account === '1001' || l.account.startsWith('6')))
    if (!cash.length) return <p>No petty-cash vouchers for this period.</p>
    return <div className="table-wrap"><table className="data-table"><thead><tr><th>Voucher</th><th>Memo</th><th className="num-cell">{t(locale, 'Amount')}</th></tr></thead><tbody>{cash.map((j) => <tr key={j.id}><td><bdi dir="ltr">{j.id}</bdi></td><td>{j.memo}</td><td className="num-cell"><bdi dir="ltr">{formatAed(j.lines.reduce((s, l) => s + l.debitFils, 0))}</bdi></td></tr>)}</tbody></table></div>
  }

  if (rail === 'Bank Reconciliation') {
    const deposits = snap.pdcs.filter((p) => p.history.some((h) => h.to === 'Deposited' || h.to === 'Cleared' || h.to === 'Bounced') || p.state === 'Deposited' || p.state === 'Cleared' || p.state === 'Bounced')
    if (!deposits.length) return <p>No bank movements in this sample.</p>
    return <div className="table-wrap"><table className="data-table"><thead><tr><th>Cheque</th><th>Party</th><th>{t(locale, 'Status')}</th><th className="num-cell">{t(locale, 'Amount')}</th><th>Match</th></tr></thead><tbody>{deposits.map((p) => <tr key={p.id}><td><bdi dir="ltr">{p.id}</bdi></td><td>{p.party}</td><td><StatusPill status={p.state} /></td><td className="num-cell"><bdi dir="ltr">{formatAed(p.amount_fils)}</bdi></td><td>{p.history.length ? 'Matched to journal' : 'Unmatched'}</td></tr>)}</tbody></table></div>
  }

  if (rail === 'AP/AR Aging') {
    return <div className="table-wrap"><table className="data-table"><thead><tr><th>Party</th><th>Invoice</th><th>Direction</th><th>Aging date</th><th className="num-cell">{t(locale, 'Amount')}</th><th>{t(locale, 'Status')}</th></tr></thead><tbody>{snap.pdcs.map((p) => <tr key={p.id}><td>{p.party}</td><td><bdi dir="ltr">{p.invoice_id ?? '—'}</bdi></td><td>{p.direction === 'Received' ? 'Receivable' : 'Payable'}</td><td><bdi dir="ltr">{formatDubaiShort(p.cheque_date)}</bdi></td><td className="num-cell"><bdi dir="ltr">{formatAed(p.amount_fils)}</bdi></td><td>{p.state === 'Bounced' ? 'Reopened' : p.state}</td></tr>)}</tbody></table></div>
  }

  const matchesPdcFilter = (p: SeedSnapshot['pdcs'][number]) => {
    if (filter === 'All' || filter === 'Review' || filter === 'Blocked' || filter === 'Verified') return true
    if (filter === 'Security') return p.security
    if (filter === 'Bounced-Pre') return p.state === 'Bounced' && !p.history.some((h) => h.to === 'Deposited')
    if (filter === 'Bounced-Post') return p.state === 'Bounced' && p.history.some((h) => h.to === 'Deposited')
    if (filter === 'Replaced') return p.state === 'Replaced' || p.state === 'Returned'
    return p.state === filter && !p.security
  }
  const filteredPdcs = snap.pdcs.filter(matchesPdcFilter)

  return (
    <div>
      <div className="filters">
        {PDC_FILTER_CHIPS.map((chip) => (
          <button type="button" key={chip.key} className={`chip ${filter === chip.key ? 'active' : ''}`} onClick={() => setFilter(chip.key)}>
            {chip.label}
          </button>
        ))}
      </div>
      {!filteredPdcs.length ? <p>No cheques in this state.</p> : (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>{t(locale, 'Cheque')}</th><th>{t(locale, 'Party')}</th><th>{t(locale, 'Status')}</th><th className="num-cell">{t(locale, 'Amount')}</th></tr></thead>
            <tbody>
              {filteredPdcs.map((p) => {
                const postDep = p.state === 'Bounced' && p.history.some((h) => h.to === 'Deposited')
                const stale = isPdcStaleAlert(p)
                return (
                  <tr key={p.id} className={selected === p.id ? 'selected' : ''} onClick={() => setSelected(p.id)}>
                    <td className="ltr"><bdi dir="ltr">{p.id}</bdi></td>
                    <td>
                      {p.party}
                      {p.security && <div className="muted">Security Cheque · Lodgement blocked</div>}
                      {stale && <div className="muted">6-month stale alert (FDL 50/2022 Art. 649)</div>}
                    </td>
                    <td><StatusPill status={p.state === 'Bounced' ? (postDep ? 'Bounced - Post-Deposit' : 'Bounced - Pre-Deposit') : p.state} /></td>
                    <td className="num-cell"><bdi dir="ltr">{formatAed(p.amount_fils)}</bdi></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function JournalDetail({ journal }: { journal: SeedSnapshot['journals'][number] }) {
  const debit = journal.lines.reduce((s, l) => s + l.debitFils, 0)
  const credit = journal.lines.reduce((s, l) => s + l.creditFils, 0)
  return (
    <article className="event journal-detail" data-testid="journal-detail">
      <strong><bdi dir="ltr">{journal.id}</bdi></strong>
      <p>{journal.memo} · <bdi dir="ltr">{formatDubaiShort(journal.date)}</bdi></p>
      <table className="data-table coa-table">
        <thead><tr><th>Account</th><th className="num-cell">Debit</th><th className="num-cell">Credit</th></tr></thead>
        <tbody>
          {journal.lines.map((line) => (
            <tr key={`${journal.id}-${line.account}-${line.debitFils}-${line.creditFils}`}>
              <td>{accountLabel(line.account)}</td>
              <td className="num-cell"><bdi dir="ltr">{formatAed(line.debitFils)}</bdi></td>
              <td className="num-cell"><bdi dir="ltr">{formatAed(line.creditFils)}</bdi></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">Debit <bdi dir="ltr">{formatAed(debit)}</bdi> · Credit <bdi dir="ltr">{formatAed(credit)}</bdi></p>
    </article>
  )
}

function PdcMini({ rows }: { rows: SeedSnapshot['pdcs'] }) {
  return <div className="table-wrap"><table className="data-table"><thead><tr><th>Cheque</th><th>Party</th><th className="num-cell">Amount</th><th>State</th></tr></thead><tbody>{rows.map((p) => <tr key={p.id}><td><bdi dir="ltr">{p.id}</bdi></td><td>{p.party}</td><td className="num-cell"><bdi dir="ltr">{formatAed(p.amount_fils)}</bdi></td><td>{p.state}</td></tr>)}</tbody></table></div>
}

export function FinanceInspector({
  rail,
  snap,
  current,
  actor,
  repo,
  act,
  locale,
}: Pick<SharedOpsProps, 'rail' | 'snap' | 'actor' | 'repo' | 'act' | 'locale'> & { current?: QueueItem }) {
  const pr = snap.purchaseRequisitions.find((item) => item.id === current?.id)
  if (rail === 'Purchase Requisitions' && pr) {
    return (
      <>
        <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><StatusPill status={pr.status === 'Delivered' || pr.status === 'Approved' ? 'Verified' : 'Review'} /></div>
        <div className="subject">
          <div>
            <strong><bdi dir="ltr">{pr.id}</bdi> · {pr.item}</strong>
            <div className="muted">{siteName(snap.sites, pr.site_id)} · {pr.quantity} · {pr.urgency}</div>
            <div className="muted">Estimated: <bdi dir="ltr">{formatAed(pr.estimated_cost_fils)}</bdi></div>
          </div>
        </div>
        <div className="event">
          <strong>{t(locale, 'Audit Trail')}</strong>
          <p>Requested by: {pr.requested_by}</p>
          <p>Status: {pr.status}{pr.ap_journal_id ? ` · AP Journal ${pr.ap_journal_id}` : ''}</p>
        </div>
        <div className="inspector-footer">
          {pr.status === 'Requested' && (
            <>
              <button type="button" className="cta" onClick={() => act(async () => { await repo.transitionPurchaseRequisition(actor, pr.id, 'Approved', true) })}>
                {t(locale, 'Approve Purchase')} &amp; {t(locale, 'Post AP Commitment')}
              </button>
              <button type="button" className="secondary" onClick={() => act(async () => { await repo.transitionPurchaseRequisition(actor, pr.id, 'Approved', false) })}>
                {t(locale, 'Approve Purchase')}
              </button>
            </>
          )}
          {pr.status === 'Approved' && (
            <button type="button" className="cta" onClick={() => act(async () => { await repo.transitionPurchaseRequisition(actor, pr.id, 'Ordered') })}>{t(locale, 'Mark Ordered')}</button>
          )}
          {pr.status === 'Ordered' && (
            <button type="button" className="cta" onClick={() => act(async () => { await repo.transitionPurchaseRequisition(actor, pr.id, 'Delivered') })}>{t(locale, 'Mark Delivered')}</button>
          )}
        </div>
      </>
    )
  }

  const pdc = snap.pdcs.find((p) => p.id === current?.id)
  const journal = snap.journals.find((j) => j.id === current?.id)
  const canReverse = Boolean(journal && !snap.lockedPeriods.includes(journal.date.slice(0, 7)) && !snap.lockedPeriods.includes(DEMO_TODAY.slice(0, 7)) && !snap.journals.some((j) => j.reversal_of === journal.id))

  return (
    <>
      <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><span className="status-pill status-review"><i />{pdc?.state ?? journal?.id ?? rail}</span></div>
      {pdc && (
        <>
          <div className="subject">
            <div>
              <strong><bdi dir="ltr">{pdc.id}</bdi></strong>
              <div className="muted">{pdc.party}</div>
              <div className="muted"><bdi dir="ltr">{formatDubaiShort(pdc.cheque_date)}</bdi> · <bdi dir="ltr">{formatAed(pdc.amount_fils)}</bdi></div>
              {pdc.security && <div className="muted">Security Cheque · Lodgement blocked</div>}
              {isPdcStaleAlert(pdc) && <div className="muted">Alert: Approaching 6-month presentment limit</div>}
            </div>
          </div>
          <p>{pdc.state} {routeArrow(locale)} {pdc.state === 'Held' ? (pdc.security ? 'Lodgement Blocked' : 'Deposited') : pdc.state === 'Deposited' ? 'Cleared or Bounced' : 'Closed'}</p>
          {pdc.history[0] && <p className="muted">Last journal <bdi dir="ltr">{pdc.history[pdc.history.length - 1]?.journal_id}</bdi></p>}
          <div className="inspector-footer">
            {pdc.state === 'Held' && <button type="button" className="cta" disabled={pdc.security} onClick={() => act(async () => { await repo.transitionPdc(actor, pdc.id, 'Deposited') })}>{t(locale, 'Deposit')}</button>}
            {pdc.state === 'Deposited' && <button type="button" className="secondary" onClick={() => act(async () => { await repo.transitionPdc(actor, pdc.id, 'Cleared') })}>{t(locale, 'Clear')}</button>}
            {pdc.state === 'Deposited' && (
              <button type="button" className="cta" data-testid="bounce-pdc" onClick={() => act(async () => {
                const ok = window.confirm('Post the AED 100.00 return fee with this bounce?')
                if (!ok) throw new Error('Bounce cancelled')
                await repo.transitionPdc(actor, pdc.id, 'Bounced')
              })}>{t(locale, 'Mark Bounced (Post-Deposit)')}</button>
            )}
          </div>
        </>
      )}
      {journal && !pdc && (
        <>
          <div className="event">
            <p>{journal.memo}. Debit <bdi dir="ltr">{formatAed(journal.lines.reduce((s, l) => s + l.debitFils, 0))}</bdi> equals credit.</p>
            {journal.lines.map((line) => (
              <p key={`${line.account}-${line.debitFils}-${line.creditFils}`}>
                {accountLabel(line.account)} · Dr <bdi dir="ltr">{formatAed(line.debitFils)}</bdi> · Cr <bdi dir="ltr">{formatAed(line.creditFils)}</bdi>
              </p>
            ))}
          </div>
          {rail === 'Journal Entries' && (
            <div className="inspector-footer">
              <button type="button" className="secondary" disabled={!canReverse} onClick={() => act(async () => { await repo.reverseJournal(actor, journal.id) })}>
                {t(locale, 'Reverse Journal')}
              </button>
              {!canReverse && <p className="action-reason">Locked period or already reversed (append-only ledger)</p>}
            </div>
          )}
        </>
      )}
      {!pdc && !journal && <p>{t(locale, 'Select a cheque or journal to see the next valid action.')}</p>}
      <div className="event"><strong>{t(locale, 'Audit Trail')}</strong><p>Initiated by: Accountant</p><p>Timestamp: 10:31 GST · 31 Dec 2026</p><p>Reason: {rail}</p></div>
    </>
  )
}
