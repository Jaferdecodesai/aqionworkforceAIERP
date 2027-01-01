import { useMemo, useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { toPayrollInputs } from '../../db/payrollInputs'
import type { SeedSnapshot } from '../../db/schema'
import { formatAed } from '../../engines/money'
import { computePayrollLine } from '../../engines/payrollEngine'
import { download } from '../../shell/download'
import { formatCount } from '../../shell/format'
import { t } from '../../shell/i18n'
import { StatusPill } from '../../shell/StatusPill'
import type { QueueItem, SharedOpsProps } from './opsTypes'

export function payrollLineReasons(snap: SeedSnapshot, employeeId: string): string[] {
  const emp = snap.employees.find((e) => e.id === employeeId)
  if (!emp) return []
  const forceAdvance: Record<string, number> = {}
  const forceIban: Record<string, string> = {}
  for (const row of snap.payrollExceptions) {
    if (row.advance_fils != null) forceAdvance[row.employee_id] = row.advance_fils
    if (row.iban) forceIban[row.employee_id] = row.iban
  }
  const input = toPayrollInputs([emp], snap.timesheets.filter((ts) => ts.employee_id === employeeId), snap.ess, snap.loans.filter((l) => l.employee_id === employeeId), { forceAdvance, forceIban })[0]
  if (!input) return []
  return computePayrollLine(input, {
    floorBps: snap.settings.wps_floor_bps,
    denominator: snap.settings.wps_denominator,
    behaviour: snap.settings.wps_behaviour,
    status: 'UNVERIFIED',
    formulaLabel: '',
  }).wpsReasons
}

export function PayrollCanvas({
  rail,
  snap,
  expanded,
  locale,
  selected,
  setSelected,
  compact,
}: Pick<SharedOpsProps, 'rail' | 'snap' | 'expanded' | 'locale' | 'selected' | 'setSelected' | 'compact'>) {
  if (rail === 'Components & Formulas') {
    return (
      <div className="event">
        <strong>UAE FDL 33/2021 Statutory Salary Structure</strong>
        <p>Basic wage is strictly isolated from Transport, Food, and Housing allowances. Overtime uses 1.25x daytime and 1.50x night/rest-day multipliers on Basic ÷ 240 hourly wage.</p>
      </div>
    )
  }
  if (rail === 'Allowances/Deductions & Advances') {
    return (
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>{t(locale, 'Loan')}</th><th>{t(locale, 'Worker')}</th><th className="num-cell">{t(locale, 'EMI')}</th><th className="num-cell">{t(locale, 'Balance')}</th><th>{t(locale, 'Status')}</th></tr></thead>
          <tbody>{snap.loans.map((l) => <tr key={l.id}><td><bdi dir="ltr">{l.id}</bdi></td><td><bdi dir="ltr">{l.employee_id}</bdi></td><td className="num-cell"><bdi dir="ltr">{formatAed(l.emi_fils)}</bdi></td><td className="num-cell"><bdi dir="ltr">{formatAed(l.balance_fils)}</bdi></td><td><StatusPill status={t(locale, l.status === 'Cleared' ? 'Verified' : 'Review')} /></td></tr>)}</tbody>
        </table>
      </div>
    )
  }
  if (rail === 'WPS .SIF Generator') {
    return (
      <div className="event">
        <strong>CBUAE MR 340/2026 Multi-Establishment .SIF Export</strong>
        <p>Produces strict 10-field CRLF ASCII files (`EDR` / `EVP` / `SCR`) split by MoHRE Establishment ID and Agent Bank (`ENBD` / `DIB`). Files carry non-bank SAMPLE metadata and never contain header rows.</p>
      </div>
    )
  }
  if (!snap.payrollLines.length) return <p>{t(locale, 'No payroll register yet. Run the December batch to calculate 2,500 lines.')}</p>
  const line = snap.payrollLines.find((l) => l.employee_id === 'EMP-1042')
  const run = snap.payrollRuns[0]
  const net = run?.total_net_fils ?? snap.payrollLines.reduce((s, l) => s + l.net_fils, 0)
  const gross = run?.total_gross_fils ?? snap.payrollLines.reduce((s, l) => s + l.gross_fils, 0)
  return (
    <>
      {run && (
        <div className="payroll-summary" data-testid="payroll-reconcile">
          <div><span className="muted">{t(locale, 'Lines')}</span><strong><bdi dir="ltr">{formatCount(snap.payrollLines.length)}</bdi></strong></div>
          <div><span className="muted">{t(locale, 'Gross')}</span><strong><bdi dir="ltr">{formatAed(gross)}</bdi></strong></div>
          <div><span className="muted">{t(locale, 'Net')}</span><strong><bdi dir="ltr">{formatAed(net)}</bdi></strong></div>
        </div>
      )}
      {line && <p data-testid="ot-EMP-1042" style={{ margin: '0 0 8px' }}><bdi dir="ltr">EMP-1042</bdi> {t(locale, 'Overtime')} <bdi dir="ltr">{formatAed(line.ot_fils)}</bdi> · {t(locale, 'Net')} <bdi dir="ltr">{formatAed(line.net_fils)}</bdi></p>}
      {!compact && <PayrollTable lines={snap.payrollLines} snap={snap} expanded={Boolean(expanded)} locale={locale} selected={selected} onSelect={setSelected} />}
    </>
  )
}

function PayrollTable({ lines, snap, expanded, locale, selected, onSelect }: { lines: SeedSnapshot['payrollLines']; snap: SeedSnapshot; expanded: boolean; locale: 'en' | 'ar'; selected: string; onSelect: (id: string) => void }) {
  const parent = useRef<HTMLDivElement>(null)
  const empById = useMemo(() => new Map(snap.employees.map((e) => [e.id, e])), [snap.employees])
  const virtualizer = useVirtualizer({ count: lines.length, getScrollElement: () => parent.current, estimateSize: () => expanded ? 44 : 96, overscan: 12, gap: 6 })
  const items = virtualizer.getVirtualItems()
  if (!expanded) {
    return (
      <div ref={parent} className="table-wrap dir-list">
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {items.map((item) => {
            const line = lines[item.index]!
            const emp = empById.get(line.employee_id)
            return (
              <button type="button" key={line.employee_id} className={`dir-row ${selected === line.employee_id ? 'selected' : ''}`} style={{ position: 'absolute', top: 0, transform: `translateY(${item.start}px)`, width: '100%' }} onClick={() => onSelect(line.employee_id)}>
                <span className="avatar-sm">{(emp?.name_en ?? line.employee_id).slice(0, 2)}</span>
                <span className="dir-copy">
                  <strong>{emp?.name_en ?? line.employee_id}</strong>
                  <span className="muted"><bdi dir="ltr">{line.employee_id}</bdi></span>
                  <span className="pay-figures">
                    <span><small>{t(locale, 'Gross')}</small><bdi dir="ltr">{formatAed(line.gross_fils)}</bdi></span>
                    <span><small>{t(locale, 'OT')}</small><bdi dir="ltr">{formatAed(line.ot_fils)}</bdi></span>
                    <span><small>{t(locale, 'Net')}</small><bdi dir="ltr">{formatAed(line.net_fils)}</bdi></span>
                  </span>
                </span>
                {line.wps_status === 'Blocked' ? <StatusPill status={t(locale, 'Blocked')} /> : <StatusPill status={t(locale, 'Verified')} />}
              </button>
            )
          })}
        </div>
      </div>
    )
  }
  return (
    <div ref={parent} className="table-wrap">
      <table className="data-table dir-table">
        <thead><tr><th>{t(locale, 'Worker')}</th><th className="num-cell">{t(locale, 'Gross')}</th><th className="num-cell">{t(locale, 'OT')}</th><th className="num-cell">{t(locale, 'Net')}</th><th>{t(locale, 'WPS')}</th></tr></thead>
        <tbody>
          {items.length > 0 && items[0]!.start > 0 && <tr aria-hidden="true"><td colSpan={5} style={{ height: items[0]!.start, padding: 0, border: 0 }} /></tr>}
          {items.map((item) => {
            const line = lines[item.index]!
            const emp = empById.get(line.employee_id)
            return <tr key={line.employee_id} className={selected === line.employee_id ? 'selected' : ''} onClick={() => onSelect(line.employee_id)}><td>{emp?.name_en ?? line.employee_id}<div className="muted"><bdi dir="ltr">{line.employee_id}</bdi></div></td><td className="num-cell"><bdi dir="ltr">{formatAed(line.gross_fils)}</bdi></td><td className="num-cell"><bdi dir="ltr">{formatAed(line.ot_fils)}</bdi></td><td className="num-cell"><bdi dir="ltr">{formatAed(line.net_fils)}</bdi></td><td><StatusPill status={t(locale, line.wps_status)} /></td></tr>
          })}
        </tbody>
      </table>
    </div>
  )
}

export function PayrollInspector({
  snap,
  current,
  selected,
  actor,
  repo,
  act,
  locale,
}: Pick<SharedOpsProps, 'snap' | 'selected' | 'actor' | 'repo' | 'act' | 'locale'> & { current?: QueueItem }) {
  const line = snap.payrollLines.find((l) => l.employee_id === (current?.id ?? selected ?? 'EMP-1042'))
  const emp = snap.employees.find((e) => e.id === line?.employee_id)
  const reasons = line ? payrollLineReasons(snap, line.employee_id) : []
  const exceptionsOpen = snap.payrollExceptions.length > 0
  const locked = snap.settings.time_cards_locked
  const runStatus = snap.payrollRuns[0]?.status ?? 'Draft'
  const posted = runStatus === 'Posted'
  const activeStep: 'clear' | 'lock' | 'run' | 'post' | 'done' = exceptionsOpen
    ? 'clear'
    : !locked
      ? 'lock'
      : runStatus !== 'Locked' && !posted
        ? 'run'
        : !posted
          ? 'post'
          : 'done'

  return (
    <>
      <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><span className="status-pill status-review"><i />{t(locale, runStatus)}</span></div>
      {line && (
        <div className="subject">
          <div>
            <strong>{emp?.name_en ?? line.employee_id} · <bdi dir="ltr">{line.employee_id}</bdi></strong>
            <div className="muted">Gross <bdi dir="ltr">{formatAed(line.gross_fils)}</bdi> · OT <bdi dir="ltr">{formatAed(line.ot_fils)}</bdi> · {t(locale, 'Net')} <bdi dir="ltr">{formatAed(line.net_fils)}</bdi></div>
          </div>
        </div>
      )}
      {reasons.length > 0 && (
        <div className="event approval-card" data-testid="payroll-exception">
          <strong>{t(locale, 'Exception reason')}</strong>
          {reasons.map((reason) => <p key={reason}><bdi dir="ltr">{reason}</bdi></p>)}
        </div>
      )}
      <div className="event">
        <strong>{t(locale, 'Audit Trail')}</strong>
        <p>{t(locale, 'Initiated by: Payroll Officer')}</p>
        <p>{t(locale, 'Timestamp: 10:31 GST · 31 Dec 2026')}</p>
        <p>{t(locale, 'Reason: December 2026 monthly run')}</p>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
        <span data-testid="run-state">{t(locale, 'Run state')} {runStatus}</span>
        <span data-testid="sif-total">{t(locale, 'SIF employees across split files:')} <bdi dir="ltr">{snap.payrollLines.length || 0}</bdi></span>
      </div>

      <div className="inspector-footer">
        <div className="pipeline-steps" aria-label="Payroll pipeline">
          <span className="pipeline-step" data-done={!exceptionsOpen} data-active={activeStep === 'clear'}>1. Exceptions</span>
          <span className="pipeline-step" data-done={locked} data-active={activeStep === 'lock'}>2. Lock Cards</span>
          <span className="pipeline-step" data-done={runStatus === 'Locked' || posted} data-active={activeStep === 'run'}>3. Batch Run</span>
          <span className="pipeline-step" data-done={posted} data-active={activeStep === 'post'}>4. Post GL</span>
        </div>

        {/* Dynamic Single Primary Deep Emerald CTA */}
        {activeStep === 'clear' && (
          <button type="button" className="cta" data-testid="clear-payroll" onClick={() => act(async () => { await repo.clearPayrollExceptions(actor) })}>
            {t(locale, 'Clear')} <bdi dir="ltr">{snap.payrollExceptions.length}</bdi> {t(locale, 'Exceptions')}
          </button>
        )}
        {activeStep === 'lock' && (
          <button type="button" className="cta" data-testid="lock-cards" onClick={() => act(async () => { await repo.lockTimeCards(actor) })}>
            {t(locale, 'Lock time cards')}
          </button>
        )}
        {activeStep === 'run' && (
          <button type="button" className="cta" data-testid="run-payroll" onClick={() => act(async () => { await repo.runPayroll(actor) })}>
            {snap.payrollLines.length ? t(locale, 'Recalculate 2,500-Worker Batch') : t(locale, 'Run 2,500-Worker Batch')}
          </button>
        )}
        {activeStep === 'post' && (
          <button type="button" className="cta" data-testid="post-gl" onClick={() => act(async () => { await repo.postPayrollGl(actor) })}>
            {t(locale, 'Post Payroll to Finance →')}
          </button>
        )}
        {activeStep === 'done' && (
          <button type="button" className="secondary" data-testid="post-gl" disabled>{t(locale, 'Posted to Finance')}</button>
        )}

        {/* Compact Secondary Step Controls (preserving workflow guards & test IDs cleanly) */}
        <div className="exports-row">
          {activeStep !== 'clear' && (
            <button type="button" className="chip" data-testid="clear-payroll" disabled>{t(locale, 'Exceptions cleared')}</button>
          )}
          {activeStep !== 'lock' && (
            <button type="button" className="chip" data-testid="lock-cards" disabled={exceptionsOpen || locked} onClick={() => act(async () => { await repo.lockTimeCards(actor) })}>
              {locked ? t(locale, 'Time cards locked') : t(locale, 'Lock time cards')}
            </button>
          )}
          {activeStep !== 'run' && (
            <button type="button" className="chip" data-testid="run-payroll" disabled={!locked} onClick={() => act(async () => { await repo.runPayroll(actor) })}>
              {t(locale, 'Recalculate 2,500-Worker Batch')}
            </button>
          )}
          {activeStep !== 'post' && activeStep !== 'done' && (
            <button type="button" className="chip" data-testid="post-gl" disabled>{t(locale, 'Post Payroll to Finance →')}</button>
          )}
        </div>

        <div className="exports-row" aria-label="Exports">
          <button type="button" className="chip" data-testid="download-sif" onClick={() => act(async () => {
            const built = await repo.buildSif(actor, 'combined')
            for (const file of built.files) download(new TextEncoder().encode(file.content), file.filename)
          })}>{t(locale, 'Download .SIF')}</button>
          <button type="button" className="chip" data-testid="download-sif-split" onClick={() => act(async () => {
            const built = await repo.buildSif(actor, 'split')
            for (const file of built.files) download(new TextEncoder().encode(file.content), file.filename)
          })}>{t(locale, 'Split .SIF')}</button>
          <button type="button" className="chip" onClick={() => act(async () => {
            const { buildPayslipPdf } = await import('../../engines/pdfExporter')
            const lines = await repo.getPayrollLines(actor)
            const targetId = line?.employee_id ?? 'EMP-1042'
            const row = lines.find((l) => l.employee_id === targetId)
            const targetEmp = snap.employees.find((e) => e.id === targetId) ?? snap.employees.find((e) => e.id === 'EMP-1042')!
            const pdf = await buildPayslipPdf({ employeeId: targetEmp.id, nameEn: targetEmp.name_en, nameAr: targetEmp.name_ar, netFils: row?.net_fils ?? 0, otFils: row?.ot_fils ?? 0, basicFils: targetEmp.basic_fils })
            download(pdf, `payslip-${targetEmp.id}-SAMPLE.pdf`)
          })}>{t(locale, 'Payslip')}</button>
        </div>
      </div>
    </>
  )
}
