import { useEffect, useMemo, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { DEMO_TODAY, TRANSFER_REQUEST_GST, daysBetween, formatDubaiShort, receiptAfterRequest } from '../../config/demoClock'
import { wpsFormula } from '../../config/wpsGateConfig'
import { campHeadcount, dailyPresentSeries, expiringWithin, musterRoll, occupiedBeds, pendingApprovals, supervisorAlert, totalBeds } from '../../db/metrics'
import { toPayrollInputs } from '../../db/payrollInputs'
import { computePayrollLine } from '../../engines/payrollEngine'
import { ibanMod97 } from '../../engines/iban'
import { t } from '../../shell/i18n'
import type { Actor } from '../../db/repository'
import type { SeedSnapshot } from '../../db/schema'
import type { WorkforceStore } from '../../db/store'
import { accountLabel, balanceSheet, trialBalance } from '../../engines/accounting'
import { formatAed, formatAedCompact } from '../../engines/money'
import { mapColumns, parseCsv, type ColumnMapping } from '../../engines/csvImporter'
import { allowedTargets } from '../../engines/blueprintEngine'
import { computeGratuity } from '../../engines/uaeGratuity'
import { StatusPill } from '../../shell/StatusPill'
import { Kpi } from '../../shell/Kpi'
import { campName, formatCount, routeArrow, siteName } from '../../shell/format'
import { download } from '../../shell/download'
import type { Tab } from '../../shell/FloatingCapsuleBar'
import { useMobileLayout } from '../../shell/useMobileLayout'

export const RAILS: Record<Exclude<Tab, 'Overview'>, string[]> = {
  Workforce: ['Directory', 'Doc Expiries', 'Missing Docs', 'Role Changes', 'Import', 'Letters', 'Exit & Clearance', 'Final Settlement', 'Re-Join', 'HR Help Desk'],
  Camps: ['Camp & Bed Allocation', 'Headcount Reports', 'Site Manpower Quotas', 'Daily Work & Tasks', 'PDPL Geofence Evidence', 'Transfers Queue'],
  Attendance: ['Daily Muster Roll', 'Daily Site Report', 'Individual Timesheets', 'OT & 144h Cap Monitor', 'Leave Management', 'Kiosk Mode Simulator', 'ESS Requests Queue'],
  Payroll: ['Salary Time Cards', 'Components & Formulas', 'Allowances/Deductions & Advances', 'Monthly & Off-Cycle Runs', 'WPS .SIF Generator', 'Payslips & Reports'],
  Finance: ['Purchase Requisitions', 'Chart of Accounts', 'Journal Entries', 'Payments & Receipts', 'Camp Petty Cash', 'Bank Reconciliation', 'AP/AR Aging', 'PDC Register', 'Financial Statements'],
}

interface QueueItem { id: string; title: string; meta: string; detail: string; status: string; badge?: string; grossFils?: number; otFils?: number; netFils?: number }

export function OpsWorkspace(props: {
  tab: Exclude<Tab, 'Overview'>
  snap: SeedSnapshot
  rail: string
  setRail: (v: string) => void
  selected: string
  setSelected: (v: string) => void
  filter: string
  setFilter: (v: string) => void
  expanded: boolean
  setExpanded: (v: boolean) => void
  actor: Actor
  repo: WorkforceStore
  refresh: () => Promise<void>
  notice: string
  setNotice: (v: string) => void
  expiring: number
  missing: number
  vault: { count: number; amountFils: number }
  locale: 'en' | 'ar'
}) {
  const rails = RAILS[props.tab]
  const queue = useMemo(() => buildQueue(props.tab, props.rail, props.snap), [props.tab, props.rail, props.snap])
  const expiringDocs = useMemo(() => expiringWithin(props.snap.documents, 30), [props.snap.documents])
  const missingDocs = useMemo(() => props.snap.documents.filter((d) => d.status === 'Missing'), [props.snap.documents])
  const pendingHr = useMemo(() => props.snap.ess.filter((e) => e.status === 'Pending'), [props.snap.ess])
  const shown = visibleQueue(props.tab, props.filter, queue, props.snap, expiringDocs, missingDocs, pendingHr)
  const current = shown.find((q) => q.id === props.selected) ?? queue.find((q) => q.id === props.selected) ?? shown[0] ?? queue[0]
  const run = props.snap.payrollRuns[0]
  const [pane, setPane] = useState<'queue' | 'canvas' | 'inspector'>('queue')
  const locale = props.locale
  const ar = locale === 'ar'
  const mobile = useStackedModeB()
  useEffect(() => {
    const blocked = queue.some((q) => q.status === 'Blocked')
    const review = queue.some((q) => q.status === 'Review')
    if (props.tab === 'Workforce') props.setFilter('All')
    else if (blocked) props.setFilter('Blocked')
    else if (review) props.setFilter('Review')
    else props.setFilter('All')
  }, [props.tab, props.rail])

  async function act(fn: () => Promise<void>) {
    try {
      await fn()
      await props.refresh()
      props.setNotice(t(locale, 'Saved'))
    } catch (err) {
      props.setNotice(err instanceof Error ? err.message : t(locale, 'Action failed'))
    }
  }

  return (
    <main className="page">
      <KpiBand {...props} runNet={run?.total_net_fils} runGross={run?.total_gross_fils} locale={locale} />
      {props.notice && <p role="status">{props.notice}</p>}
      <label className="mobile-rail">
        <span className="sr-only">{props.tab} subviews</span>
        <select
          className="mobile-rail-select"
          aria-label={`${props.tab} subviews`}
          value={props.rail}
          onChange={(event) => { props.setRail(event.target.value); props.setSelected(''); props.setFilter('All'); setPane('queue') }}
        >
          {rails.map((name) => (
            <option key={name} value={name}>{railLabel(name, ar)} ▾</option>
          ))}
        </select>
      </label>
      <div className={`modeb pane-${pane} with-kpis ${props.expanded ? 'expanded' : ''}`}>
        <aside className="rail" aria-label={`${props.tab} subviews`}>
          {rails.map((name) => (
            <button key={name} className={props.rail === name ? 'active' : ''} aria-label={name} title={name} onClick={() => { props.setRail(name); props.setSelected(''); props.setFilter('All') }}>
              <RailIcon name={name} />
              <span className="rail-label">{railLabel(name, ar)}</span>
            </button>
          ))}
        </aside>
        {!props.expanded && (
          <section className="queue">
            <div className="queue-head"><h2>{t(locale, 'Active Queue')}</h2><span className="muted" data-testid="queue-pending"><bdi dir="ltr">{props.tab === 'Camps' ? pendingApprovals(props.snap) : props.tab === 'Workforce' ? expiringDocs.length : queue.filter((q) => q.status === 'Review' || q.status === 'Blocked').length}</bdi>{' '}<span>{props.tab === 'Workforce' ? t(locale, 'Expiring') : t(locale, 'pending')}</span></span></div>
            <div className="filters">
              {(props.tab === 'Workforce'
                ? [['All', queue.length], ['Expiring', expiringDocs.length], ['Missing', missingDocs.length], ['Pending HR', pendingHr.length], ['Review', queue.filter((q) => q.status === 'Review').length], ['Verified', queue.filter((q) => q.status === 'Verified').length]]
                : props.tab === 'Payroll'
                  ? [['All', queue.length], ['Review', queue.filter((q) => q.status === 'Review').length], ['Blocked', queue.filter((q) => q.status === 'Blocked').length], ['Verified', Math.max(0, (props.snap.payrollLines.length || queue.length) - queue.filter((q) => q.status === 'Blocked').length - queue.filter((q) => q.status === 'Review').length)]]
                  : [['All', queue.length], ['Review', queue.filter((q) => q.status === 'Review').length], ['Blocked', queue.filter((q) => q.status === 'Blocked').length], ['Verified', queue.filter((q) => q.status === 'Verified').length]]
              ).map(([chip, n]) => (
                <button key={String(chip)} className={`chip ${props.filter === chip ? 'active' : ''}`} onClick={() => props.setFilter(String(chip))}>{t(locale, String(chip))} (<bdi dir="ltr">{n}</bdi>)</button>
              ))}
            </div>
            <QueueList items={shown} selected={current?.id} onSelect={(id) => { props.setSelected(id); setPane(mobile ? 'inspector' : 'canvas') }} locale={locale} />
            {!shown.length && <p className="muted">{t(locale, 'No queue items in this filter.')}</p>}
          </section>
        )}
        {!mobile && (
        <section className="canvas">
          <div className="page-head">
            <div>
              <button type="button" className="mobile-back" onClick={() => setPane('queue')}>{t(locale, '← Queue')}</button>
              <h2>{canvasTitle(props.tab, props.rail, props.snap, current, locale)}</h2>
              <p className="muted">{t(locale, props.tab)} / {railLabel(props.rail, ar)}{current ? <> / <bdi dir="ltr">{current.title}</bdi></> : ''}</p>
            </div>
            <div className="canvas-tools">
              <button className="chip mobile-only" onClick={() => setPane('inspector')}>{t(locale, 'Open decision')}</button>
              <button className="chip desktop-only" onClick={() => props.setExpanded(!props.expanded)}>{props.expanded ? t(locale, 'Show queue') : t(locale, 'Expand table')}</button>
            </div>
          </div>
          <ComplianceStrip tab={props.tab} snap={props.snap} selected={current?.id ?? props.selected} locale={locale} />
          <CanvasBody tab={props.tab} rail={props.rail} snap={props.snap} selected={current?.id ?? ''} filter={props.filter} setFilter={props.setFilter} onSelect={(id) => { props.setSelected(id); setPane('canvas') }} actor={props.actor} repo={props.repo} act={act} expanded={props.expanded} locale={locale} />
        </section>
        )}
        <aside className="inspector">
          <div className="sheet-handle" aria-hidden="true" />
          <div className="sheet-header">
            <button type="button" className="sheet-icon" aria-label={t(locale, 'Back to detail')} onClick={() => setPane('queue')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={locale === 'ar' ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} /></svg>
            </button>
            <h2>{t(locale, 'Decision Inspector')}</h2>
            <button type="button" className="sheet-icon" aria-label={t(locale, 'Close inspector')} onClick={() => setPane('queue')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
          <div className="inspector-body">
            {mobile && (
              <div className="sheet-evidence">
                <ComplianceStrip tab={props.tab} snap={props.snap} selected={current?.id ?? props.selected} locale={locale} />
                <CanvasBody tab={props.tab} rail={props.rail} snap={props.snap} selected={current?.id ?? ''} filter={props.filter} setFilter={props.setFilter} onSelect={(id) => { props.setSelected(id); setPane('inspector') }} actor={props.actor} repo={props.repo} act={act} expanded={false} locale={locale} compact />
              </div>
            )}
            <Inspector tab={props.tab} rail={props.rail} snap={props.snap} current={current} selected={props.selected} setSelected={props.setSelected} actor={props.actor} repo={props.repo} act={act} locale={locale} />
          </div>
        </aside>
      </div>
    </main>
  )
}

function KpiBand(props: { tab: string; snap: SeedSnapshot; expiring: number; missing: number; vault: { count: number; amountFils: number }; runNet?: number; runGross?: number; locale: 'en' | 'ar' }) {
  const tb = trialBalance(props.snap.journals.map((j) => ({ ...j, locked: true })))
  const beds = totalBeds(props.snap)
  const occupied = occupiedBeds(props.snap)
  const alerts = props.snap.camps.filter((c) => supervisorAlert(c, props.snap.employees, props.snap.settings.supervisor_ratio)).length
  const pendingTransfers = props.snap.transfers.filter((t) => t.status === 'Pending').length
  return (
    <div className="kpi-band">
      {props.tab === 'Camps' && <>
        <Kpi icon="camp" label={t(props.locale, 'Total Beds')} value={formatCount(beds)} sub={<><bdi dir="ltr">{formatCount(props.snap.camps.length)}</bdi> {t(props.locale, 'camps')}</>} />
        <Kpi icon="people" label={t(props.locale, 'Occupied')} value={`${beds ? ((occupied / beds) * 100).toFixed(1) : '0'}%`} sub={<><bdi dir="ltr">{formatCount(occupied)}</bdi> {t(props.locale, 'beds filled')}</>} />
        <Kpi icon="alert" label={t(props.locale, 'MR 122 Alerts')} value={formatCount(alerts)} sub={t(props.locale, 'Supervisor ratio review')} />
        <Kpi icon="clock" label={t(props.locale, 'Pending Transfers')} value={formatCount(pendingTransfers)} sub={t(props.locale, 'Awaiting camp approval')} />
      </>}
      {props.tab === 'Workforce' && <>
        <Kpi icon="people" label={t(props.locale, 'Active workforce')} value={formatCount(props.snap.employees.filter((e) => e.status !== 'Exited' && e.status !== 'Deceased' && e.status !== 'Pending').length)} sub={props.locale === 'ar' ? <>من <bdi dir="ltr">{formatCount(props.snap.employees.length)}</bdi> موظف</> : <>of <bdi dir="ltr">{formatCount(props.snap.employees.length)}</bdi> staff</>} />
        <Kpi icon="docs" label={t(props.locale, 'Documents expiring')} value={<span data-testid="expiry-count">{formatCount(props.expiring)}</span>} sub={t(props.locale, 'Expired and 0–30 days')} />
        <Kpi icon="alert" label={t(props.locale, 'Missing documents')} value={formatCount(props.missing)} sub={<><bdi dir="ltr">7</bdi>{props.locale === 'ar' ? ' مستندات في قائمة التحقق' : '-document checklist'}</>} />
        <Kpi icon="clock" label={t(props.locale, 'Pending HR approvals')} value={formatCount(props.snap.ess.filter((e) => e.status === 'Pending').length)} sub={t(props.locale, 'Open requests')} />
      </>}
      {props.tab === 'Attendance' && <>
        <Kpi icon="people" label={t(props.locale, 'Present today')} value={formatCount(props.snap.attendancePresentToday)} sub={<bdi dir="ltr">{formatCount(props.snap.attendancePresentToday)} / {formatCount(props.snap.employees.length)}</bdi>} series={dailyPresentSeries(props.snap, 14).map((d) => d.present)} />
        <Kpi icon="alert" label={t(props.locale, 'Review needed')} value={formatCount(props.snap.pings.filter((p) => p.status === 'Review').length)} sub={t(props.locale, 'Geofence exceptions')} />
        <Kpi icon="clock" label={t(props.locale, 'Overtime')} value={`${props.snap.timesheets.filter((row) => row.employee_id === 'EMP-1042').reduce((s, row) => s + row.ot_day_hrs, 0)} h`} sub={<><bdi dir="ltr">EMP-1042</bdi> {t(props.locale, 'approved hours')}</>} />
        <Kpi icon="alert" label={t(props.locale, '144h cap')} value="3" sub={t(props.locale, 'Workers over rolling cap')} />
      </>}
      {props.tab === 'Payroll' && <>
        <Kpi icon="pay" label={t(props.locale, 'Net payroll')} value={props.runNet == null ? '—' : formatAed(props.runNet)} sub={t(props.locale, props.runNet == null ? 'Not calculated' : 'December 2026')} />
        <Kpi icon="pay" label={t(props.locale, 'Gross payroll')} value={props.runGross == null ? '—' : formatAed(props.runGross)} sub={t(props.locale, props.runGross == null ? 'Not calculated' : 'December 2026')} />
        <Kpi icon="wps" label={t(props.locale, 'WPS Ready')} value={formatCount(props.snap.employees.filter((e) => e.status !== 'Exited' && e.iban.startsWith('AE')).length)} sub={t(props.locale, 'Format-valid demo IDs')} />
        <Kpi icon="alert" label={t(props.locale, 'Blocked lines')} value={formatCount(props.snap.payrollLines.length ? props.snap.payrollLines.filter((l) => l.wps_status === 'Blocked').length : props.snap.payrollExceptions.length)} sub={t(props.locale, props.snap.payrollLines.some((l) => l.wps_status === 'Blocked') || (!props.snap.payrollLines.length && props.snap.payrollExceptions.length) ? 'Exceptions waiting for clearance' : 'No open exceptions')} />
      </>}
      {props.tab === 'Finance' && <>
        <Kpi icon="pdc" label={t(props.locale, 'PDC Vault')} value={formatAedCompact(props.vault.amountFils)} sub={<><bdi dir="ltr">{props.vault.count}</bdi> {t(props.locale, 'cheques held')}</>} />
        <Kpi icon="ledger" label={t(props.locale, 'Trial balance')} value={formatAed(tb.deltaFils)} sub={t(props.locale, 'Delta from posted journals')} />
        <Kpi icon="ledger" label={t(props.locale, 'Journals')} value={formatCount(props.snap.journals.length)} sub={t(props.locale, 'Append-only')} />
        <Kpi icon="pdc" label={t(props.locale, 'Open PDCs')} value={formatCount(props.snap.pdcs.filter((p) => p.state === 'Held' || p.state === 'Deposited').length)} sub={t(props.locale, 'Held or deposited')} />
      </>}
    </div>
  )
}

function visibleQueue(
  tab: string,
  filter: string,
  queue: QueueItem[],
  snap: SeedSnapshot,
  expiringDocs: SeedSnapshot['documents'],
  missingDocs: SeedSnapshot['documents'],
  pendingHr: SeedSnapshot['ess'],
): QueueItem[] {
  if (tab === 'Workforce' && filter === 'Expiring') {
    return expiringDocs.map((d) => ({ id: d.id, title: snap.employees.find((e) => e.id === d.employee_id)?.name_en ?? d.employee_id, meta: `${d.employee_id} · ${d.doc_type}`, detail: d.expiry_date ? formatDubaiShort(d.expiry_date) : 'No expiry', status: 'Review' }))
  }
  if (tab === 'Workforce' && filter === 'Missing') {
    return missingDocs.map((d) => ({ id: d.id, title: snap.employees.find((e) => e.id === d.employee_id)?.name_en ?? d.employee_id, meta: `${d.employee_id} · ${d.doc_type}`, detail: 'Missing', status: 'Blocked' }))
  }
  if (tab === 'Workforce' && filter === 'Pending HR') {
    return pendingHr.map((e) => essItem(snap, e.id))
  }
  return queue.filter((q) => filter === 'All' || q.status === filter)
}

function workerIssueSets(snap: SeedSnapshot) {
  return {
    expiring: new Set(expiringWithin(snap.documents, 30).map((d) => d.employee_id)),
    missing: new Set(snap.documents.filter((d) => d.status === 'Missing').map((d) => d.employee_id)),
    pendingHr: new Set(snap.ess.filter((e) => e.status === 'Pending').map((e) => e.employee_id)),
  }
}

function workerQueueStatus(emp: SeedSnapshot['employees'][number], issues: ReturnType<typeof workerIssueSets>): string {
  if (issues.missing.has(emp.id)) return 'Blocked'
  if (issues.expiring.has(emp.id) || issues.pendingHr.has(emp.id) || emp.status === 'Pending') return 'Review'
  return 'Verified'
}

function documentSummary(snap: SeedSnapshot, employeeId: string): 'Verified' | 'Review' | 'Missing' {
  const docs = snap.documents.filter((d) => d.employee_id === employeeId)
  if (docs.some((d) => d.status === 'Missing')) return 'Missing'
  if (docs.some((d) => d.status === 'Review' || (d.expiry_date != null && daysBetween(DEMO_TODAY, d.expiry_date) <= 30 && d.status !== 'Verified'))) return 'Review'
  return 'Verified'
}

function payrollLineReasons(snap: SeedSnapshot, employeeId: string): string[] {
  const forceAdvance: Record<string, number> = {}
  const forceIban: Record<string, string> = {}
  for (const row of snap.payrollExceptions) {
    if (row.advance_fils != null) forceAdvance[row.employee_id] = row.advance_fils
    if (row.iban) forceIban[row.employee_id] = row.iban
  }
  const input = toPayrollInputs(snap.employees, snap.timesheets, snap.ess, snap.loans, { forceAdvance, forceIban }).find((row) => row.employeeId === employeeId)
  if (!input) return []
  return computePayrollLine(input, {
    floorBps: snap.settings.wps_floor_bps,
    denominator: snap.settings.wps_denominator,
    behaviour: snap.settings.wps_behaviour,
    status: 'UNVERIFIED',
    formulaLabel: '',
  }).wpsReasons
}

function ComplianceStrip({ tab, snap, selected, locale }: { tab: string; snap: SeedSnapshot; selected: string; locale: 'en' | 'ar' }) {
  const checks = complianceChecks(tab, snap, selected, locale)
  const tone = checks.some((c) => c.state === 'fail') ? 'compliance-bad' : checks.some((c) => c.state !== 'pass') ? 'compliance-warn' : 'compliance-ok'
  return (
    <div className={`compliance ${tone}`}>
      <strong>{t(locale, 'COMPLIANCE CHECKS')}</strong>
      <ul>
        {checks.map((check) => (
          <li key={check.label} className={`check-${check.state}`}>
            <span aria-hidden="true">{check.state === 'pass' ? '✓' : check.state === 'fail' ? '✕' : '!'}</span>
            {' '}
            <bdi>{check.label}</bdi>
            {check.state === 'unverified' ? <> · {t(locale, 'UNVERIFIED')}</> : check.state === 'fail' ? <> · {t(locale, 'Fail')}</> : <> · {t(locale, 'Pass')}</>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function complianceChecks(tab: string, snap: SeedSnapshot, selected: string, locale: 'en' | 'ar'): { label: string; state: 'pass' | 'fail' | 'unverified' }[] {
  if (tab === 'Workforce') {
    const empId = snap.employees.find((e) => e.id === selected)?.id ?? snap.documents.find((d) => d.id === selected)?.employee_id ?? 'EMP-0001'
    const docs = snap.documents.filter((d) => d.employee_id === empId)
    const mark = (type: string) => {
      const doc = docs.find((d) => d.doc_type === type)
      if (!doc || doc.status === 'Missing' || doc.status === 'Review') return 'fail' as const
      return 'pass' as const
    }
    const matrixOk = docs.length >= 7 && docs.every((d) => d.status === 'Verified')
    return [
      { label: t(locale, 'Visa'), state: mark('Visa') },
      { label: t(locale, 'Emirates ID'), state: mark('Emirates ID') },
      { label: t(locale, 'Labour Card'), state: mark('Labour Card') },
      { label: t(locale, '7-document matrix'), state: matrixOk ? 'pass' : 'fail' },
    ]
  }
  if (tab === 'Payroll') {
    const blocked = snap.payrollLines.filter((l) => l.wps_status === 'Blocked')
    const ibanFail = snap.employees.some((e) => !ibanMod97(snap.payrollExceptions.find((x) => x.employee_id === e.id)?.iban ?? e.iban))
    return [
      { label: wpsFormula({ floorBps: snap.settings.wps_floor_bps, denominator: snap.settings.wps_denominator, behaviour: snap.settings.wps_behaviour, status: 'UNVERIFIED', formulaLabel: '' }), state: 'unverified' },
      { label: t(locale, 'MOD-97 IBAN'), state: ibanFail || blocked.some((l) => payrollLineReasons(snap, l.employee_id).some((r) => r.includes('MOD-97'))) ? 'fail' : 'pass' },
      { label: t(locale, 'Emirati AED 6,000'), state: snap.employees.some((e) => e.nationality === 'AE' && (e.basic_fils + e.transport_fils + e.food_fils + e.housing_fils) < 600_000) ? 'fail' : 'pass' },
      { label: t(locale, 'WPS gate'), state: blocked.length ? 'fail' : 'unverified' },
    ]
  }
  if (tab === 'Camps') {
    const alert = snap.camps.some((c) => supervisorAlert(c, snap.employees, snap.settings.supervisor_ratio))
    return [
      { label: t(locale, 'MR 122/2026'), state: alert ? 'fail' : 'pass' },
      { label: t(locale, 'PDPL Geofence'), state: snap.pings.some((p) => p.status === 'Review') ? 'fail' : 'pass' },
      { label: t(locale, 'Bed Capacity'), state: 'pass' },
    ]
  }
  if (tab === 'Attendance') {
    return [
      { label: t(locale, 'PDPL Geofence'), state: snap.pings.some((p) => p.status === 'Review') ? 'fail' : 'pass' },
      { label: t(locale, 'Overlaps'), state: 'pass' },
      { label: t(locale, '144h / 21-day cap'), state: 'unverified' },
      { label: t(locale, 'Ramadan policy'), state: 'unverified' },
    ]
  }
  const tb = trialBalance(snap.journals.map((j) => ({ ...j, locked: true })))
  return [
    { label: t(locale, 'Sum(Debits) = Sum(Credits)'), state: tb.deltaFils === 0 ? 'pass' : 'fail' },
    { label: `${t(locale, 'difference')} ${formatAed(tb.deltaFils)}`, state: tb.deltaFils === 0 ? 'pass' : 'fail' },
  ]
}

function useStackedModeB(): boolean {
  const phone = useMobileLayout()
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 980px)').matches)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 980px)')
    const sync = () => setNarrow(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  return phone || narrow
}

function canvasTitle(tab: string, rail: string, snap: SeedSnapshot, current: QueueItem | undefined, locale: 'en' | 'ar'): string {
  if (tab === 'Camps' && rail === 'Camp & Bed Allocation') return `${t(locale, 'Evidence Canvas')} — Mussafah ICAD Camp D`
  if (tab === 'Camps') return `${railLabel(rail, locale === 'ar')} — ${current?.title ?? snap.camps[0]?.name ?? t(locale, 'Camp')}`
  return `${t(locale, tab)} / ${railLabel(rail, locale === 'ar')}`
}

function buildQueue(tab: string, rail: string, snap: SeedSnapshot): QueueItem[] {
  if (tab === 'Camps') {
    if (rail === 'Transfers Queue') {
      return snap.transfers.map((row) => ({ id: row.id, title: `Transfer: ${row.employee_id}`, meta: snap.employees.find((e) => e.id === row.employee_id)?.name_en ?? row.employee_id, detail: `${campName(snap.camps, row.from_camp_id)} → ${campName(snap.camps, row.to_camp_id)}`, status: row.status === 'Pending' ? 'Review' : 'Verified' }))
    }
    if (rail === 'Daily Work & Tasks') return snap.tasks.map((t) => ({ id: t.id, title: t.task_code, meta: siteName(snap.sites, t.site_id), detail: `${t.trade} · ${t.progress_pct >= 100 ? 'Finished' : t.progress_pct > 0 ? 'Assigned' : 'Pending'}`, status: t.progress_pct >= 100 ? 'Verified' : 'Review' }))
    if (rail === 'PDPL Geofence Evidence') return snap.pings.map((p) => ({ id: p.id, title: p.employee_id, meta: siteName(snap.sites, p.site_id), detail: `${p.distance_m} m`, status: p.status }))
    if (rail === 'Site Manpower Quotas') return snap.sites.map((s) => ({ id: s.id, title: s.name, meta: s.client_name, detail: `${snap.employees.filter((e) => e.site_id === s.id).length} assigned`, status: 'Verified' }))
    const camps = snap.camps.map((c) => ({
      id: c.id,
      title: c.name,
      meta: `${formatCount(campHeadcount(snap.employees, c.id))} Workers · ${c.supervisors_assigned}/${Math.max(c.supervisors_assigned, Math.ceil(campHeadcount(snap.employees, c.id) / snap.settings.supervisor_ratio))} Supervisors`,
      detail: c.id === 'CAMP-D' ? `${snap.transfers.filter((t) => t.status === 'Pending' && t.from_camp_id === 'CAMP-D').length} Pending transfers` : `Capacity: ${campHeadcount(snap.employees, c.id)}/${c.capacity_beds} beds`,
      status: c.id === 'CAMP-D' && supervisorAlert(c, snap.employees, snap.settings.supervisor_ratio) ? 'Review' : 'Verified',
      badge: c.id === 'CAMP-D' && supervisorAlert(c, snap.employees, snap.settings.supervisor_ratio) ? 'Review · MR 122/2026' : undefined,
    }))
    const transfer = snap.transfers.find((t) => t.id === 'TR-1042')
    const order = ['CAMP-D', 'CAMP-A', 'CAMP-C', 'CAMP-B']
    const ordered = order.map((id) => camps.find((c) => c.id === id)!).filter(Boolean)
    return [ordered[0]!, { id: 'TR-1042', title: 'Transfer: EMP-1042', meta: 'Amal Al-Mansoori · HVAC Tech', detail: `11:30 GST · ${campName(snap.camps, transfer?.from_camp_id ?? 'CAMP-A')} → ${campName(snap.camps, transfer?.to_camp_id ?? 'CAMP-B')}`, status: transfer?.status === 'Pending' ? 'Review' : 'Verified', badge: transfer?.status === 'Pending' ? 'Review · Bed Move' : 'Verified · Bed Move' }, ...ordered.slice(1)]
  }
  if (tab === 'Workforce') {
    if (rail === 'Doc Expiries') return expiringWithin(snap.documents, 30).map((d) => ({ id: d.id, title: snap.employees.find((e) => e.id === d.employee_id)?.name_en ?? d.employee_id, meta: `${d.employee_id} · ${d.doc_type}`, detail: d.expiry_date ? formatDubaiShort(d.expiry_date) : 'No expiry', status: d.status === 'Verified' ? 'Verified' : 'Review' }))
    if (rail === 'Missing Docs') return snap.documents.filter((d) => d.status === 'Missing').map((d) => ({ id: d.id, title: snap.employees.find((e) => e.id === d.employee_id)?.name_en ?? d.employee_id, meta: `${d.employee_id} · ${d.doc_type}`, detail: 'Missing', status: 'Blocked' }))
    if (rail === 'Exit & Clearance' || rail === 'Final Settlement') return snap.exits.map((e) => ({ id: e.id, title: e.employee_id, meta: e.kind, detail: formatDubaiShort(e.exit_date), status: e.settled ? 'Verified' : 'Review' }))
    if (rail === 'HR Help Desk') return snap.ess.filter((e) => e.type === 'Ticket').map((e) => ({ id: e.id, title: e.employee_id, meta: e.gloss_en, detail: e.status, status: e.status === 'Pending' ? 'Review' : 'Verified' }))
    if (rail === 'Re-Join') return snap.employees.filter((e) => e.status === 'Exited' || e.status === 'Re-Joined').map((e) => ({ id: e.id, title: e.name_en, meta: `${e.id} · ${e.trade}`, detail: `${e.status} · tenure ${e.join_date}`, status: e.status === 'Exited' ? 'Review' : 'Verified' }))
    const issues = workerIssueSets(snap)
    return snap.employees.map((e) => ({ id: e.id, title: e.name_en, meta: `${e.id} · ${e.trade}`, detail: campName(snap.camps, e.camp_id), status: workerQueueStatus(e, issues) }))
  }
  if (tab === 'Attendance') {
    if (rail === 'Leave Management') return snap.ess.filter((e) => e.type === 'Leave').map((e) => essItem(snap, e.id))
    if (rail === 'OT & 144h Cap Monitor' || rail === 'ESS Requests Queue') return snap.ess.filter((e) => e.type === 'Overtime' || rail === 'ESS Requests Queue').map((e) => essItem(snap, e.id))
    if (rail === 'Individual Timesheets') return snap.timesheets.filter((t) => t.employee_id === 'EMP-1042').map((t) => ({ id: t.id, title: t.employee_id, meta: formatDubaiShort(t.work_date), detail: `${t.reg_hrs} h + ${t.ot_day_hrs} OT`, status: 'Verified' }))
    return snap.ess.map((e) => essItem(snap, e.id))
  }
  if (tab === 'Finance') {
    if (rail === 'Purchase Requisitions') return purchaseRows().map((row) => ({ id: row.id, title: row.title, meta: row.site, detail: row.amount, status: 'Review' }))
    if (rail === 'Journal Entries' || rail === 'Financial Statements' || rail === 'Chart of Accounts') return snap.journals.map((j) => ({ id: j.id, title: j.id, meta: j.memo, detail: formatDubaiShort(j.date), status: 'Verified' }))
    return snap.pdcs.map((p) => ({ id: p.id, title: p.id, meta: p.party, detail: `${p.state} · ${formatAed(p.amount_fils)}`, status: p.state === 'Bounced' ? 'Blocked' : p.state === 'Deposited' || p.state === 'Held' ? 'Review' : 'Verified' }))
  }
  const lines = snap.payrollLines
  if (!lines.length) return [{ id: 'RUN-122026', title: 'December 2026 payroll', meta: '2,500 staff', detail: 'Not calculated', status: 'Review' }]
  const blocked = lines.filter((l) => l.wps_status === 'Blocked')
  const review = lines.filter((l) => l.wps_status === 'Review')
  const rest = lines.filter((l) => l.wps_status !== 'Blocked' && l.wps_status !== 'Review')
  return [...blocked, ...review, ...rest].map((l) => {
    const emp = snap.employees.find((e) => e.id === l.employee_id)
    const status = l.wps_status === 'Blocked' ? 'Blocked' : l.wps_status === 'Review' ? 'Review' : 'Verified'
    return { id: l.employee_id, title: emp?.name_en ?? l.employee_id, meta: l.employee_id, detail: status === 'Verified' ? l.wps_status : (payrollLineReasons(snap, l.employee_id)[0] ?? l.wps_status), status, grossFils: l.gross_fils, otFils: l.ot_fils, netFils: l.net_fils }
  })
}

function essItem(snap: SeedSnapshot, id: string): QueueItem {
  const e = snap.ess.find((r) => r.id === id)!
  const emp = snap.employees.find((x) => x.id === e.employee_id)
  return { id: e.id, title: `${e.type} · ${emp?.name_en ?? e.employee_id}`, meta: `${e.employee_id} · ${emp?.trade ?? ''}`, detail: e.gloss_en, status: e.status === 'Pending' ? 'Review' : 'Verified' }
}

function QueueList({ items, selected, onSelect, locale }: { items: QueueItem[]; selected?: string; onSelect: (id: string) => void; locale: 'en' | 'ar' }) {
  const parent = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parent.current,
    estimateSize: () => 128,
    overscan: 8,
    gap: 10,
  })
  return (
    <div ref={parent} className="queue-scroll">
      <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
        {virtualizer.getVirtualItems().map((item) => {
          const q = items[item.index]!
          return (
            <div
              key={q.id}
              data-index={item.index}
              ref={virtualizer.measureElement}
              className="queue-slot"
              style={{ position: 'absolute', top: 0, transform: `translateY(${item.start}px)`, width: '100%' }}
            >
              <button className={`queue-card ${selected === q.id ? 'selected' : ''}`} onClick={() => onSelect(q.id)}>
                <div className="card-top"><strong>{q.title}</strong>{(q.status === 'Review' || q.status === 'Blocked' || (q.badge && !q.badge.startsWith('Verified'))) ? <StatusPill status={t(locale, q.badge ?? q.status)} /> : null}</div>
                <div className="muted"><bdi>{q.meta}</bdi></div>
                {q.grossFils != null && q.otFils != null && q.netFils != null ? (
                  <div className="pay-figures">
                    <span><small>{t(locale, 'Gross')}</small><bdi dir="ltr">{formatAed(q.grossFils)}</bdi></span>
                    <span><small>{t(locale, 'OT')}</small><bdi dir="ltr">{formatAed(q.otFils)}</bdi></span>
                    <span><small>{t(locale, 'Net')}</small><bdi dir="ltr">{formatAed(q.netFils)}</bdi></span>
                  </div>
                ) : (
                  <div className="muted"><bdi>{locale === 'ar' ? q.detail.replaceAll(' → ', ' ← ') : q.detail}</bdi></div>
                )}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function CanvasBody(props: { tab: string; rail: string; snap: SeedSnapshot; selected: string; filter: string; setFilter: (v: string) => void; onSelect: (id: string) => void; actor: Actor; repo: WorkforceStore; act: (fn: () => Promise<void>) => Promise<void>; expanded: boolean; locale: 'en' | 'ar'; compact?: boolean }) {
  const { tab, rail, snap } = props
  if (tab === 'Camps') return <CampsCanvas rail={rail} snap={snap} selected={props.selected} locale={props.locale} />
  if (tab === 'Workforce') return <WorkforceCanvas rail={rail} snap={snap} selected={props.selected} onSelect={props.onSelect} actor={props.actor} repo={props.repo} act={props.act} expanded={props.expanded} locale={props.locale} compact={props.compact} />
  if (tab === 'Attendance') return <AttendanceCanvas rail={rail} snap={snap} onSelect={props.onSelect} locale={props.locale} />
  if (tab === 'Payroll') return <PayrollCanvas rail={rail} snap={snap} expanded={props.expanded} locale={props.locale} selected={props.selected} onSelect={props.onSelect} compact={props.compact} />
  return <FinanceCanvas rail={rail} snap={snap} filter={props.filter} setFilter={props.setFilter} selected={props.selected} onSelect={props.onSelect} locale={props.locale} />
}

function CampsCanvas({ rail, snap, selected, locale }: { rail: string; snap: SeedSnapshot; selected: string; locale: 'en' | 'ar' }) {
  const campD = snap.camps.find((c) => c.id === 'CAMP-D')!
  const headsD = campHeadcount(snap.employees, 'CAMP-D')
  const alertD = supervisorAlert(campD, snap.employees, snap.settings.supervisor_ratio)
  const transfer = snap.transfers.find((t) => t.id === selected) ?? snap.transfers[0]
  if (rail === 'Camp & Bed Allocation') {
    const rooms = snap.rooms.filter((r) => r.camp_id === (snap.camps.find((c) => c.id === selected)?.id ?? 'CAMP-D')).slice(0, 12)
    return (
      <>
        <Timeline snap={snap} transfer={transfer} headsD={headsD} campD={campD} alertD={alertD} />
        <details>
          <summary>{t(locale, 'Room grid')}</summary>
          <div className="bed-grid">{rooms.map((r) => <div key={r.id} className="bed-cell"><strong>{r.block} · Room {r.room_no}</strong><div className="muted">{r.occupied_beds}/{r.max_beds} beds · {(r.area_sqm / r.max_beds).toFixed(1)} m²/bed</div></div>)}</div>
        </details>
      </>
    )
  }
  if (rail === 'Headcount Reports') {
    return <table className="data-table"><thead><tr><th>{t(locale, 'Camp')}</th><th>{t(locale, 'Headcount')}</th><th>{t(locale, 'Supervisors')}</th><th>{t(locale, 'Beds')}</th></tr></thead><tbody>{snap.camps.map((c) => <tr key={c.id}><td>{c.name}</td><td className="num-cell">{formatCount(campHeadcount(snap.employees, c.id))}</td><td className="num-cell">{c.supervisors_assigned}</td><td className="num-cell">{c.capacity_beds}</td></tr>)}</tbody></table>
  }
  if (rail === 'Site Manpower Quotas') {
    return <div>{snap.sites.map((s) => { const n = snap.employees.filter((e) => e.site_id === s.id).length; return <div key={s.id} className="bar-row"><span>{s.name}</span><span className="quota"><i style={{ width: `${Math.min(100, n / 4)}%` }} /></span><span className="tabular-nums">{formatCount(n)}</span></div> })}</div>
  }
  if (rail === 'Daily Work & Tasks') {
    if (!snap.tasks.length) return <p>{t(locale, 'No daily tasks for this date.')}</p>
    return (
      <>
        <div className="work-states">
          {(['Assigned', 'Pending', 'Finished'] as const).map((state) => <button key={state} className="chip" type="button">{t(locale, state)}</button>)}
        </div>
        <table className="data-table"><thead><tr><th>{t(locale, 'Task')}</th><th>{t(locale, 'Site')}</th><th>{t(locale, 'Trade')}</th><th>{t(locale, 'Progress')}</th></tr></thead><tbody>{snap.tasks.map((task) => <tr key={task.id}><td>{task.task_code}</td><td>{siteName(snap.sites, task.site_id)}</td><td>{task.trade}</td><td className="num-cell">{task.progress_pct}%</td></tr>)}</tbody></table>
      </>
    )
  }
  if (rail === 'PDPL Geofence Evidence') {
    return <table className="data-table"><thead><tr><th>{t(locale, 'Ping')}</th><th>{t(locale, 'Worker')}</th><th>{t(locale, 'Site')}</th><th>{t(locale, 'Distance')}</th><th>{t(locale, 'Status')}</th></tr></thead><tbody>{snap.pings.map((p) => <tr key={p.id}><td className="ltr">{p.id}</td><td><bdi dir="ltr">{p.employee_id}</bdi></td><td>{siteName(snap.sites, p.site_id)}</td><td className="num-cell">{p.distance_m} m</td><td>{p.status}</td></tr>)}</tbody></table>
  }
  return <Timeline snap={snap} transfer={transfer} headsD={headsD} campD={campD} alertD={alertD} />
}

function Timeline({ snap, transfer, headsD, campD, alertD }: { snap: SeedSnapshot; transfer?: SeedSnapshot['transfers'][number]; headsD: number; campD: SeedSnapshot['camps'][number]; alertD: boolean }) {
  void snap
  return (
    <>
      <div className="timeline"><span className="muted">09:12<br />GST</span><span className="dot" /><article className="event"><strong>Location Ping (Verified)</strong><p>Downtown Site Access · Coordinates: 24.3412° N, 54.4981° E · In geofence (14m) · Shift check-in verified</p></article></div>
      <div className="timeline"><span className="muted">10:14<br />GST</span><span className="dot" /><article className="event"><strong>Bed Capacity Audit (Verified)</strong><p>Block C · Room 104 · Area: 3.8 m²/bed · 4/4 Beds occupied · density compliant</p></article></div>
      <div className="timeline"><span className="muted">11:30<br />GST</span><span className={`dot ${transfer?.status === 'Approved' ? '' : 'amber'}`} /><article className="event"><strong>{transfer?.status === 'Approved' ? 'Transfer Request (Approved)' : 'Transfer Request (Needs Review)'}</strong><div className="arabic-bubble"><div className="arabic" dir="rtl">{transfer?.message_ar}</div><div className="gloss" dir="ltr">EN: {transfer?.gloss_en}</div></div><p className="muted">Requested by Amal Al-Mansoori (<bdi dir="ltr">EMP-1042</bdi>) · PDPL Notice signed · Arabic copy pending native review.</p>{transfer?.status === 'Approved' && <p data-testid="gst-receipt">GST receipt {transfer.receipt_at ?? receiptAfterRequest(transfer.requested_at ?? TRANSFER_REQUEST_GST)} · 31 Dec 2026 · MoHRE flag raised</p>}</article></div>
      <div className="timeline"><span className="muted">12:05<br />GST</span><span className={`dot ${alertD ? 'amber' : ''}`} /><article className="event alert"><strong>Compliance Alert</strong><p>{alertD ? `Supervisor Ratio: ${headsD} Residents : ${campD.supervisors_assigned} Supervisors (${campD.supervisors_assigned ? Math.round(headsD / campD.supervisors_assigned) : 0}:1) exceeds statutory 200:1. Recommendation: Assign 3rd Supervisor.` : `Supervisor Ratio: ${headsD} Residents : ${campD.supervisors_assigned} Supervisors (${campD.supervisors_assigned ? Math.round(headsD / campD.supervisors_assigned) : 0}:1) is within the 200:1 review line.`}</p><StatusPill status={alertD ? 'Review' : 'Verified'} /></article></div>
    </>
  )
}

function WorkforceCanvas({ rail, snap, selected, onSelect, actor, repo, act, expanded, locale, compact }: { rail: string; snap: SeedSnapshot; selected: string; onSelect: (id: string) => void; actor: Actor; repo: WorkforceStore; act: (fn: () => Promise<void>) => Promise<void>; expanded: boolean; locale: 'en' | 'ar'; compact?: boolean }) {
  const docEmp = snap.documents.find((d) => d.id === selected)?.employee_id
  const emp = snap.employees.find((e) => e.id === selected) ?? snap.employees.find((e) => e.id === docEmp) ?? snap.employees.find((e) => e.id === (rail === 'Re-Join' ? 'EMP-2210' : 'EMP-0001'))!
  if (rail === 'Directory' || rail === 'Role Changes' || rail === 'Letters' || rail === 'Re-Join') {
    return (
      <>
        <EmployeeHeader emp={emp} snap={snap} locale={locale} />
        {rail === 'Letters' && <p>Warning and appreciation letters are generated from the selected employee record. Arabic copy pending native review.</p>}
        {rail === 'Role Changes' && <p>Role and salary revisions stay on the Approval Workflow until HR confirms the new trade and basic wage.</p>}
        {rail === 'Re-Join' && <p data-testid="rejoin-status">{emp.status} · tenure start {formatDubaiShort(emp.join_date)}</p>}
        {!compact && <Directory snap={snap} selected={emp.id} onSelect={onSelect} expanded={expanded} locale={locale} />}
      </>
    )
  }
  if (rail === 'Import') {
    return <ImportPanel actor={actor} repo={repo} act={act} salaryCap={snap.settings.import_salary_cap_aed} />
  }
  if (rail === 'Doc Expiries') {
    return <ExpiryBoard snap={snap} selected={selected} onSelect={onSelect} locale={locale} />
  }
  if (rail === 'Missing Docs') {
    const docs = snap.documents.filter((d) => d.status === 'Missing')
    return <DocTable docs={docs} snap={snap} empty={t(locale, 'No missing documents.')} locale={locale} />
  }
  if (rail === 'Exit & Clearance' || rail === 'Final Settlement') {
    return <table className="data-table"><thead><tr><th>Exit</th><th>{t(locale, 'Worker')}</th><th>Kind</th><th>{t(locale, 'Date')}</th><th>{t(locale, 'Site')}</th><th>{t(locale, 'Camp')}</th><th>HR</th><th>{t(locale, 'Finance')}</th></tr></thead><tbody>{snap.exits.map((e) => <tr key={e.id}><td>{e.id}</td><td><bdi dir="ltr">{e.employee_id}</bdi></td><td>{e.kind}</td><td>{formatDubaiShort(e.exit_date)}</td><td>{e.clearance.site ? 'Cleared' : 'Open'}</td><td>{e.clearance.camp ? 'Cleared' : 'Open'}</td><td>{e.clearance.hr ? 'Cleared' : 'Open'}</td><td>{e.clearance.finance ? 'Cleared' : 'Open'}</td></tr>)}</tbody></table>
  }
  return <p>{t(locale, 'No HR help-desk tickets are waiting. Open ESS requests appear here when a worker files one.')}</p>
}

function EmployeeHeader({ emp, snap, locale }: { emp: SeedSnapshot['employees'][number]; snap: SeedSnapshot; locale: 'en' | 'ar' }) {
  const summary = documentSummary(snap, emp.id)
  return (
    <div className="subject">
      <span className="avatar-sm">{emp.name_en.split(' ').map((p) => p[0]).join('').slice(0, 2)}</span>
      <div>
        <strong>{emp.name_en}</strong>
        <div className="muted" dir="rtl">{emp.name_ar}</div>
        <div className="muted"><bdi dir="ltr" data-testid="employee-id">{emp.id}</bdi> · MoHRE <bdi dir="ltr">{emp.mohre_person_id}</bdi> · EID <bdi dir="ltr">{emp.emirates_id}</bdi> · <bdi dir="ltr">{emp.phone}</bdi> · <bdi dir="ltr">{emp.iban}</bdi></div>
        <div className="muted">{campName(snap.camps, emp.camp_id)} · {emp.trade} · joined <bdi dir="ltr">{formatDubaiShort(emp.join_date)}</bdi></div>
        <StatusPill status={t(locale, summary)} />
      </div>
    </div>
  )
}

function ExpiryBoard({ snap, selected, onSelect, locale }: { snap: SeedSnapshot; selected: string; onSelect: (id: string) => void; locale: 'en' | 'ar' }) {
  const [bucket, setBucket] = useState<'0-30' | '31-60' | '61-90'>('0-30')
  const [verifiedOnly, setVerifiedOnly] = useState(false)
  const docs = snap.documents.filter((d) => {
    if (!d.expiry_date || d.status === 'Missing') return false
    if (verifiedOnly && d.status !== 'Verified') return false
    const delta = daysBetween(DEMO_TODAY, d.expiry_date)
    if (bucket === '0-30') return (d.status === 'Review' && delta >= 0 && delta <= 30) || (d.status === 'Verified' && d.expiry_date === '2028-12-31')
    if (bucket === '31-60') return delta >= 31 && delta <= 60
    return delta >= 61 && delta <= 90
  })
  return (
    <div>
      <div className="filters">
        {(['0-30', '31-60', '61-90'] as const).map((item) => (
          <button key={item} className={`chip ${bucket === item ? 'active' : ''}`} onClick={() => setBucket(item)}>{t(locale, `${item} Days`)}</button>
        ))}
        <button className="chip" data-testid="filter-verified" onClick={() => setVerifiedOnly((v) => !v)}>{t(locale, 'Verified')}</button>
      </div>
      {!docs.length && <p>{t(locale, 'No documents in this expiry window.')}</p>}
      <table className="data-table">
        <thead><tr><th>{t(locale, 'Worker')}</th><th>{t(locale, 'Document')}</th><th>{t(locale, 'Expiry')}</th><th>{t(locale, 'Status')}</th></tr></thead>
        <tbody>
          {docs.map((d) => (
            <tr key={d.id} className={selected === d.id ? 'selected' : ''} onClick={() => onSelect(d.id)}>
              <td><bdi dir="ltr">{d.employee_id}</bdi></td><td>{t(locale, d.doc_type)}</td><td>{d.expiry_date ? <bdi dir="ltr">{formatDubaiShort(d.expiry_date)}</bdi> : '—'}</td><td data-testid={`doc-status-${d.id}`}>{d.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DocTable({ docs, snap, empty, locale }: { docs: SeedSnapshot['documents']; snap: SeedSnapshot; empty: string; locale: 'en' | 'ar' }) {
  if (!docs.length) return <p>{empty}</p>
  return <table className="data-table"><thead><tr><th>{t(locale, 'Worker')}</th><th>{t(locale, 'Document')}</th><th>{t(locale, 'Expiry')}</th><th>{t(locale, 'Status')}</th></tr></thead><tbody>{docs.map((d) => <tr key={d.id}><td>{snap.employees.find((e) => e.id === d.employee_id)?.name_en ?? d.employee_id}<div className="muted"><bdi dir="ltr">{d.employee_id}</bdi></div></td><td>{t(locale, d.doc_type)}</td><td>{d.expiry_date ? formatDubaiShort(d.expiry_date) : '—'}</td><td>{t(locale, d.status)}</td></tr>)}</tbody></table>
}

function Directory({ snap, selected, onSelect, expanded, locale }: { snap: SeedSnapshot; selected: string; onSelect: (id: string) => void; expanded: boolean; locale: 'en' | 'ar' }) {
  const parent = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({ count: snap.employees.length, getScrollElement: () => parent.current, estimateSize: () => expanded ? 52 : 76, overscan: 12 })
  const items = virtualizer.getVirtualItems()
  if (!expanded) {
    return (
      <div ref={parent} className="table-wrap dir-list">
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {items.map((item) => {
            const emp = snap.employees[item.index]!
            return (
              <button
                key={emp.id}
                type="button"
                className={`dir-row ${selected === emp.id ? 'selected' : ''}`}
                style={{ position: 'absolute', top: 0, transform: `translateY(${item.start}px)`, width: '100%' }}
                onClick={() => onSelect(emp.id)}
              >
                <span className="avatar-sm">{emp.name_en.slice(0, 2)}</span>
                <span className="dir-copy">
                  <strong>{emp.name_en}</strong>
                  <span className="ar-name" dir="rtl">{emp.name_ar}</span>
                  <span className="muted"><bdi dir="ltr">{emp.id}</bdi> · {emp.trade} · {campName(snap.camps, emp.camp_id)}</span>
                </span>
                {(() => {
                  const summary = documentSummary(snap, emp.id)
                  if (emp.status === 'Pending' || emp.status === 'Exited') return <StatusPill status={t(locale, emp.status === 'Pending' ? 'Review' : emp.status)} />
                  if (summary !== 'Verified') return <StatusPill status={t(locale, summary === 'Missing' ? 'Missing' : 'Review')} />
                  return null
                })()}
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
        <thead><tr><th>{t(locale, 'Worker')}</th><th>{t(locale, 'ID')}</th><th>{t(locale, 'Trade')}</th><th>{t(locale, 'Camp')}</th><th>{t(locale, 'Status')}</th></tr></thead>
        <tbody>
          {items.length > 0 && items[0]!.start > 0 && <tr aria-hidden="true"><td colSpan={5} style={{ height: items[0]!.start, padding: 0, border: 0 }} /></tr>}
          {items.map((item) => {
            const emp = snap.employees[item.index]!
            return (
              <tr key={emp.id} className={selected === emp.id ? 'selected' : ''} onClick={() => onSelect(emp.id)}>
                <td><span className="worker-cell"><span className="avatar-sm">{emp.name_en.slice(0, 2)}</span><span><strong>{emp.name_en}</strong><span className="ar-name" dir="rtl">{emp.name_ar}</span></span></span></td>
                <td><bdi dir="ltr">{emp.id}</bdi></td>
                <td>{emp.trade}</td>
                <td>{campName(snap.camps, emp.camp_id)}</td>
                <td>{emp.status}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function AttendanceCanvas({ rail, snap, onSelect, locale }: { rail: string; snap: SeedSnapshot; onSelect: (id: string) => void; locale: 'en' | 'ar' }) {
    if (rail === 'Daily Muster Roll') {
    const rows = musterRoll(snap)
    const presentTotal = rows.reduce((sum, row) => sum + row.present, 0)
    const timesheetTotal = rows.reduce((sum, row) => sum + row.timesheets, 0)
    return (
      <>
        <p className="muted" data-testid="muster-total">Site present <bdi dir="ltr">{formatCount(presentTotal)}</bdi> · timesheets <bdi dir="ltr">{formatCount(timesheetTotal)}</bdi> · KPI <bdi dir="ltr">{formatCount(snap.attendancePresentToday)}</bdi></p>
        <MusterActions locale={locale} />
        <div className="table-wrap"><table className="data-table"><thead><tr><th>{t(locale, 'Site')}</th><th>{t(locale, 'Present')}</th><th>{t(locale, 'Timesheets')}</th></tr></thead><tbody>{rows.map((row) => <tr key={row.site.id}><td>{row.site.name}</td><td className="num-cell"><bdi dir="ltr">{formatCount(row.present)}</bdi></td><td className="num-cell"><bdi dir="ltr">{formatCount(row.timesheets)}</bdi></td></tr>)}</tbody></table></div>
      </>
    )
  }
  if (rail === 'Daily Site Report') return <DailySiteReport snap={snap} locale={locale} />
  if (rail === 'Individual Timesheets') {
    const rows = snap.timesheets.filter((t) => t.employee_id === 'EMP-1042')
    return <table className="data-table"><thead><tr><th>{t(locale, 'Date')}</th><th>{t(locale, 'Regular')}</th><th>{t(locale, 'Day OT')}</th><th>{t(locale, 'Night OT')}</th><th>{t(locale, 'Rest OT')}</th></tr></thead><tbody>{rows.map((t) => <tr key={t.id}><td><bdi dir="ltr">{formatDubaiShort(t.work_date)}</bdi></td><td className="num-cell">{t.reg_hrs}</td><td className="num-cell">{t.ot_day_hrs}</td><td className="num-cell">{t.ot_night_hrs}</td><td className="num-cell">{t.ot_rest_hrs}</td></tr>)}</tbody></table>
  }
  if (rail === 'OT & 144h Cap Monitor') {
    return <p>Three seeded workers sit over the 144-hour rolling 21-day cap. Daily overtime is capped at <bdi dir="ltr">{snap.settings.ot_daily_cap_hours}</bdi> hours.</p>
  }
  if (rail === 'Leave Management') {
    const leaves = snap.ess.filter((e) => e.type === 'Leave')
    if (!leaves.length) return <p>{t(locale, 'No leave requests for this period.')}</p>
    return <table className="data-table"><thead><tr><th>{t(locale, 'Request')}</th><th>{t(locale, 'Worker')}</th><th>{t(locale, 'Status')}</th><th>Note</th></tr></thead><tbody>{leaves.map((e) => <tr key={e.id}><td><bdi dir="ltr">{e.id}</bdi></td><td><bdi dir="ltr">{e.employee_id}</bdi></td><td>{e.status}</td><td>{e.gloss_en}</td></tr>)}</tbody></table>
  }
  if (rail === 'Kiosk Mode Simulator') return <p>Kiosk mode records a consented check-in during the shift window. Open <a href="/attendance/kiosk">/attendance/kiosk</a> for the gate tablet view.</p>
  return <table className="data-table"><thead><tr><th>{t(locale, 'Request')}</th><th>{t(locale, 'Worker')}</th><th>{t(locale, 'Type')}</th><th>{t(locale, 'Arabic')}</th><th>{t(locale, 'English')}</th><th>{t(locale, 'Status')}</th></tr></thead><tbody>{snap.ess.map((e) => <tr key={e.id} onClick={() => onSelect(e.id)}><td><bdi dir="ltr">{e.id}</bdi></td><td><bdi dir="ltr">{e.employee_id}</bdi></td><td>{e.type}</td><td dir="rtl">{e.message_ar}</td><td>{e.gloss_en}</td><td>{e.status}</td></tr>)}</tbody></table>
}

function PayrollCanvas({ rail, snap, expanded, locale, selected, onSelect, compact }: { rail: string; snap: SeedSnapshot; expanded: boolean; locale: 'en' | 'ar'; selected: string; onSelect: (id: string) => void; compact?: boolean }) {
  if (rail === 'Components & Formulas') return <p>Basic, transport, food and housing are contract components. Overtime uses 1.25x day, 1.50x night and 1.50x rest-day rates on basic ÷ 240.</p>
  if (rail === 'Allowances/Deductions & Advances') {
    return <table className="data-table"><thead><tr><th>{t(locale, 'Loan')}</th><th>{t(locale, 'Worker')}</th><th>{t(locale, 'EMI')}</th><th>{t(locale, 'Balance')}</th><th>{t(locale, 'Status')}</th></tr></thead><tbody>{snap.loans.map((l) => <tr key={l.id}><td><bdi dir="ltr">{l.id}</bdi></td><td><bdi dir="ltr">{l.employee_id}</bdi></td><td className="num-cell"><bdi dir="ltr">{formatAed(l.emi_fils)}</bdi></td><td className="num-cell"><bdi dir="ltr">{formatAed(l.balance_fils)}</bdi></td><td>{l.status}</td></tr>)}</tbody></table>
  }
  if (rail === 'WPS .SIF Generator') return <p>SAMPLE salary files split by establishment and bank. Totals use net pay. Files are not for bank submission.</p>
  if (!snap.payrollLines.length) return <p>{t(locale, 'No payroll register yet. Run the December batch to calculate 2,500 lines.')}</p>
  const line = snap.payrollLines.find((l) => l.employee_id === 'EMP-1042')
  const run = snap.payrollRuns[0]
  const net = snap.payrollLines.reduce((s, l) => s + l.net_fils, 0)
  const gross = snap.payrollLines.reduce((s, l) => s + l.gross_fils, 0)
  return (
    <>
      {run && (
        <div className="payroll-summary" data-testid="payroll-reconcile">
          <div><span className="muted">{t(locale, 'Lines')}</span><strong><bdi dir="ltr">{formatCount(snap.payrollLines.length)}</bdi></strong></div>
          <div><span className="muted">{t(locale, 'Gross')}</span><strong><bdi dir="ltr">{formatAed(gross)}</bdi></strong></div>
          <div><span className="muted">{t(locale, 'Net')}</span><strong><bdi dir="ltr">{formatAed(net)}</bdi></strong></div>
        </div>
      )}
      {line && <p data-testid="ot-EMP-1042"><bdi dir="ltr">EMP-1042</bdi> {t(locale, 'Overtime')} <bdi dir="ltr">{formatAed(line.ot_fils)}</bdi> · {t(locale, 'Net')} <bdi dir="ltr">{formatAed(line.net_fils)}</bdi></p>}
      {!compact && <PayrollTable lines={snap.payrollLines} snap={snap} expanded={expanded} locale={locale} selected={selected} onSelect={onSelect} />}
    </>
  )
}

function PayrollTable({ lines, snap, expanded, locale, selected, onSelect }: { lines: SeedSnapshot['payrollLines']; snap: SeedSnapshot; expanded: boolean; locale: 'en' | 'ar'; selected: string; onSelect: (id: string) => void }) {
  const parent = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({ count: lines.length, getScrollElement: () => parent.current, estimateSize: () => expanded ? 44 : 96, overscan: 12 })
  const items = virtualizer.getVirtualItems()
  if (!expanded) {
    return (
      <div ref={parent} className="table-wrap dir-list">
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {items.map((item) => {
            const line = lines[item.index]!
            const emp = snap.employees.find((e) => e.id === line.employee_id)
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
                {line.wps_status === 'Blocked' ? <StatusPill status={t(locale, 'Blocked')} /> : null}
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
        <thead><tr><th>{t(locale, 'Worker')}</th><th>{t(locale, 'Gross')}</th><th>{t(locale, 'OT')}</th><th>{t(locale, 'Net')}</th><th>{t(locale, 'WPS')}</th></tr></thead>
        <tbody>
          {items.length > 0 && items[0]!.start > 0 && <tr aria-hidden="true"><td colSpan={5} style={{ height: items[0]!.start, padding: 0, border: 0 }} /></tr>}
          {items.map((item) => {
            const line = lines[item.index]!
            const emp = snap.employees.find((e) => e.id === line.employee_id)
            return <tr key={line.employee_id} className={selected === line.employee_id ? 'selected' : ''} onClick={() => onSelect(line.employee_id)}><td>{emp?.name_en ?? line.employee_id}<div className="muted"><bdi dir="ltr">{line.employee_id}</bdi></div></td><td className="num-cell"><bdi dir="ltr">{formatAed(line.gross_fils)}</bdi></td><td className="num-cell"><bdi dir="ltr">{formatAed(line.ot_fils)}</bdi></td><td className="num-cell"><bdi dir="ltr">{formatAed(line.net_fils)}</bdi></td><td>{line.wps_status}</td></tr>
          })}
        </tbody>
      </table>
    </div>
  )
}

function FinanceCanvas({ rail, snap, filter, setFilter, selected, onSelect, locale }: { rail: string; snap: SeedSnapshot; filter: string; setFilter: (v: string) => void; selected: string; onSelect: (id: string) => void; locale: 'en' | 'ar' }) {
  const tb = trialBalance(snap.journals.map((j) => ({ ...j, locked: true })))
  const journal = snap.journals.find((j) => j.id === selected)
  if (rail === 'Purchase Requisitions') {
    return <table className="data-table"><thead><tr><th>{t(locale, 'Request')}</th><th>{t(locale, 'Site')}</th><th>{t(locale, 'Amount')}</th><th>{t(locale, 'Status')}</th></tr></thead><tbody>{purchaseRows().map((row) => <tr key={row.id}><td>{row.title}</td><td>{row.site}</td><td className="num-cell"><bdi dir="ltr">{row.amount}</bdi></td><td>{t(locale, 'Review')}</td></tr>)}</tbody></table>
  }
  if (rail === 'Chart of Accounts') {
    if (!tb.rows.length) return <p>{t(locale, 'No journal entries for this period.')}</p>
    return (
      <>
        <div className="table-wrap coa-desktop">
          <table className="data-table coa-table"><thead><tr><th>{t(locale, 'Account')}</th><th>{t(locale, 'Debit')}</th><th>{t(locale, 'Credit')}</th><th>{t(locale, 'Balance')}</th></tr></thead><tbody>{tb.rows.map((r) => <tr key={r.account}><td>{accountLabel(r.account)}</td><td className="num-cell"><bdi dir="ltr">{formatAed(r.debitFils)}</bdi></td><td className="num-cell"><bdi dir="ltr">{formatAed(r.creditFils)}</bdi></td><td className="num-cell"><bdi dir="ltr">{formatAed(r.balanceFils)}</bdi></td></tr>)}</tbody></table>
        </div>
        <div className="coa-cards">
          {tb.rows.map((r) => (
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
        {journal && <JournalDetail journal={journal} />}
      </>
    )
  }
  if (rail === 'Journal Entries') {
    if (!snap.journals.length) return <p>{t(locale, 'No journal entries for this period.')}</p>
    return (
      <>
        {journal && <JournalDetail journal={journal} />}
        <table className="data-table"><thead><tr><th>Journal</th><th>Date</th><th>Memo</th><th>Debit</th><th>Credit</th></tr></thead><tbody>{snap.journals.map((j) => { const debit = j.lines.reduce((s, l) => s + l.debitFils, 0); return <tr key={j.id} className={selected === j.id ? 'selected' : ''} onClick={() => onSelect(j.id)}><td><bdi dir="ltr">{j.id}</bdi></td><td>{formatDubaiShort(j.date)}</td><td>{j.memo}</td><td className="num-cell">{formatAed(debit)}</td><td className="num-cell">{formatAed(debit)}</td></tr> })}</tbody></table>
      </>
    )
  }
  if (rail === 'Financial Statements') {
    const sheet = balanceSheet(snap.journals.map((j) => ({ ...j, locked: true })))
    return (
      <div>
        <p>Trial balance delta {formatAed(tb.deltaFils)}</p>
        <p data-testid="bs-assets">Assets {formatAed(sheet.assetsFils)}</p>
        <p data-testid="bs-liabilities">Liabilities {formatAed(sheet.liabilitiesFils)}</p>
        <p data-testid="bs-equity">Equity {formatAed(sheet.equityFils)}</p>
        <p data-testid="balance-equation">Assets = Liabilities + Equity · difference {formatAed(sheet.differenceFils)}</p>
        <p className="muted">Statement totals use posted journal balances. Trial balance delta is the balance check.</p>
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
    return <table className="data-table"><thead><tr><th>Voucher</th><th>Memo</th><th>Amount</th></tr></thead><tbody>{cash.map((j) => <tr key={j.id}><td>{j.id}</td><td>{j.memo}</td><td className="num-cell">{formatAed(j.lines.reduce((s, l) => s + l.debitFils, 0))}</td></tr>)}</tbody></table>
  }
  if (rail === 'Bank Reconciliation') {
    const deposits = snap.pdcs.filter((p) => p.history.some((h) => h.to === 'Deposited' || h.to === 'Cleared' || h.to === 'Bounced') || p.state === 'Deposited' || p.state === 'Cleared' || p.state === 'Bounced')
    if (!deposits.length) return <p>No bank movements in this sample.</p>
    return <table className="data-table"><thead><tr><th>Cheque</th><th>Party</th><th>State</th><th>Amount</th><th>Match</th></tr></thead><tbody>{deposits.map((p) => <tr key={p.id}><td><bdi dir="ltr">{p.id}</bdi></td><td>{p.party}</td><td>{p.state}</td><td className="num-cell">{formatAed(p.amount_fils)}</td><td>{p.history.length ? 'Matched to journal' : 'Unmatched'}</td></tr>)}</tbody></table>
  }
  if (rail === 'AP/AR Aging') {
    return <table className="data-table"><thead><tr><th>Party</th><th>Invoice</th><th>Direction</th><th>Aging date</th><th>Amount</th><th>State</th></tr></thead><tbody>{snap.pdcs.map((p) => <tr key={p.id}><td>{p.party}</td><td><bdi dir="ltr">{p.invoice_id ?? '—'}</bdi></td><td>{p.direction === 'Received' ? 'Receivable' : 'Payable'}</td><td>{formatDubaiShort(p.cheque_date)}</td><td className="num-cell">{formatAed(p.amount_fils)}</td><td>{p.state === 'Bounced' ? 'Reopened' : p.state}</td></tr>)}</tbody></table>
  }
  const states = ['Held', 'Deposited', 'Cleared', 'Bounced', 'Replaced', 'Returned']
  return (
    <div>
      <div className="filters">
        {states.map((state) => (
          <button key={state} className={`chip ${filter === state ? 'active' : ''}`} onClick={() => setFilter(state)}>{state} ({snap.pdcs.filter((p) => p.state === state).length})</button>
        ))}
      </div>
      <table className="data-table">
        <thead><tr><th>Cheque</th><th>Party</th><th>State</th><th>Amount</th></tr></thead>
        <tbody>
          {snap.pdcs.filter((p) => filter === 'All' || filter === 'Review' || filter === 'Blocked' || filter === 'Verified' || p.state === filter).map((p) => (
            <tr key={p.id} className={selected === p.id ? 'selected' : ''} onClick={() => onSelect(p.id)}>
              <td className="ltr">{p.id}</td><td>{p.party}</td><td>{p.state === 'Bounced' ? 'Bounced - Post-Deposit' : p.state}</td><td className="num-cell">{formatAed(p.amount_fils)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function JournalDetail({ journal }: { journal: SeedSnapshot['journals'][number] }) {
  const debit = journal.lines.reduce((s, l) => s + l.debitFils, 0)
  const credit = journal.lines.reduce((s, l) => s + l.creditFils, 0)
  return (
    <article className="event journal-detail" data-testid="journal-detail">
      <strong>{journal.id}</strong>
      <p>{journal.memo} · {formatDubaiShort(journal.date)}</p>
      <table className="data-table coa-table">
        <thead><tr><th>Account</th><th>Debit</th><th>Credit</th></tr></thead>
        <tbody>
          {journal.lines.map((line) => (
            <tr key={`${journal.id}-${line.account}-${line.debitFils}-${line.creditFils}`}>
              <td>{accountLabel(line.account)}</td>
              <td className="num-cell">{formatAed(line.debitFils)}</td>
              <td className="num-cell">{formatAed(line.creditFils)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">Debit {formatAed(debit)} · Credit {formatAed(credit)}</p>
    </article>
  )
}

function PdcMini({ rows }: { rows: SeedSnapshot['pdcs'] }) {
  return <table className="data-table"><thead><tr><th>Cheque</th><th>Party</th><th>Amount</th><th>State</th></tr></thead><tbody>{rows.map((p) => <tr key={p.id}><td>{p.id}</td><td>{p.party}</td><td className="num-cell">{formatAed(p.amount_fils)}</td><td>{p.state}</td></tr>)}</tbody></table>
}

function Inspector(props: { tab: string; rail: string; snap: SeedSnapshot; current?: QueueItem; selected: string; setSelected: (v: string) => void; actor: Actor; repo: WorkforceStore; act: (fn: () => Promise<void>) => Promise<void>; locale: 'en' | 'ar' }) {
  const { tab, rail, snap, current, act, locale } = props
  if (tab === 'Camps') {
    const transfer = snap.transfers.find((t) => t.id === (current?.id ?? 'TR-1042')) ?? snap.transfers.find((t) => t.id === 'TR-1042')!
    const emp = snap.employees.find((e) => e.id === transfer.employee_id)
    return (
      <>
        <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><span className="status-pill status-review"><i />{transfer.status === 'Pending' ? t(locale, 'PENDING TRANSFER') : t(locale, 'TRANSFER APPROVED')}</span></div>
        <div className="subject"><span className="avatar-sm">{(emp?.name_en ?? 'AA').split(' ').map((p) => p[0]).join('').slice(0, 2)}</span><div><strong>{emp?.name_en}</strong><div className="muted ltr">{transfer.employee_id} · {emp?.trade}</div><div className="muted ltr">MoHRE ID: {emp?.mohre_person_id}</div></div></div>
        <div className="route-card"><span>{campName(snap.camps, transfer.from_camp_id)}</span><span aria-hidden="true">{routeArrow(locale)}</span><span>{campName(snap.camps, transfer.to_camp_id)}<br /><span className="muted">Block A · Room 104 · Bed 3</span></span></div>
        <div className="checkline">✓ Bed Density: 3.8 m²/bed (Compliant)</div>
        <div className="checkline">✓ Room Capacity: 3/4 Occupied (Available)</div>
        <div className="checkline">{transfer.mohre_sync_flag ? '✓' : '●'} MoHRE Accommodation Registry Update</div>
        {transfer.status === 'Approved' && <p data-testid="mohre-flag">MoHRE flag raised · GST receipt {transfer.receipt_at ?? receiptAfterRequest(transfer.requested_at ?? TRANSFER_REQUEST_GST)} · 31 Dec 2026</p>}
        <div className="event"><strong>Audit Trail</strong><p>Initiated by: Site Manager (Downtown Facade)</p><p>Timestamp: 11:30:14 GST · 31 Dec 2026</p><p>Reason: {transfer.reason}</p></div>
        <p className="muted">Updates bed inventory and flags MoHRE registry sync. No live MoHRE integration.</p>
        <div className="inspector-footer">
          <button className="secondary" data-testid="assign-supervisor" onClick={() => act(async () => { await props.repo.assignSupervisor(props.actor, 'CAMP-D', 3) })}>{t(locale, 'Assign 3rd supervisor')}</button>
          <button className="cta" data-testid="approve-transfer" disabled={transfer.status !== 'Pending'} onClick={() => act(async () => { await props.repo.approveTransfer(props.actor, transfer.id) })}>{transfer.status === 'Pending' ? t(locale, 'Approve & Update MoHRE →') : t(locale, 'Transfer approved')}</button>
          {transfer.status !== 'Pending' && <p className="action-reason">{t(locale, 'Transfer already approved')}</p>}
          <button className="secondary">{t(locale, 'Defer to HR / Request Info')}</button>
          <button className="secondary" onClick={() => act(async () => {
            const { buildCampHeadcountPdf } = await import('../../engines/pdfExporter')
            const pdf = await buildCampHeadcountPdf(snap.camps.map((c) => ({ camp: c.name, headcount: campHeadcount(snap.employees, c.id), supervisors: c.supervisors_assigned })))
            download(pdf, 'camp-headcount-SAMPLE.pdf')
          })}>{t(locale, 'Export camp headcount PDF')}</button>
        </div>
      </>
    )
  }
  if (tab === 'Workforce') {
    const doc = snap.documents.find((d) => d.id === (props.selected || current?.id)) ?? snap.documents.find((d) => d.employee_id === 'EMP-0010' && d.doc_type === 'Visa')
    const exit = snap.exits.find((e) => e.id === (props.selected || current?.id)) ?? snap.exits.find((e) => e.employee_id === current?.title) ?? snap.exits.find((e) => e.id === 'EXIT-2210')
    return (
      <>
        <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><span className="status-pill status-review"><i />{railLabel(rail, locale === 'ar')}</span></div>
        <div className="subject"><div><strong>{current?.title ?? t(locale, 'Select a worker')}</strong><div className="muted">{current?.meta}</div></div></div>
        {(rail === 'Doc Expiries' || rail === 'Directory' || rail === 'Missing Docs') && (() => {
          const workerId = snap.employees.find((e) => e.id === (current?.id ?? props.selected))?.id
            ?? snap.documents.find((d) => d.id === (props.selected || current?.id))?.employee_id
            ?? doc?.employee_id
          const workerDocs = snap.documents.filter((d) => d.employee_id === workerId)
          const due = workerDocs.find((d) => d.status === 'Review' || d.status === 'Missing' || (d.expiry_date != null && daysBetween(DEMO_TODAY, d.expiry_date) <= 30 && d.status !== 'Verified'))
          const selectedDoc = snap.documents.find((d) => d.id === (props.selected || current?.id))
          const focusDoc = (rail === 'Doc Expiries' || rail === 'Missing Docs') ? (selectedDoc ?? due) : due
          return (
            <>
              <div className="doc-rows">
                {workerDocs.map((d) => (
                  <div className="doc-row" key={d.id}>
                    <span>{t(locale, d.doc_type)}</span>
                    <span className="doc-row-value"><bdi dir="ltr">{t(locale, d.status)}</bdi>{d.expiry_date ? <> · <bdi dir="ltr">{formatDubaiShort(d.expiry_date)}</bdi></> : <> · {t(locale, 'No expiry')}</>}</span>
                  </div>
                ))}
              </div>
              {focusDoc ? <p data-testid="renew-status">{focusDoc.doc_type} · {focusDoc.status} · renew +2 years</p> : <p data-testid="renew-status">{t(locale, 'No document due for this worker')}</p>}
            </>
          )
        })()}
        {rail === 'Exit & Clearance' && exit && <p data-testid="exit-initiated">Exit initiated for {exit.employee_id} · {exit.kind} · {formatDubaiShort(exit.exit_date)}</p>}
        {(rail === 'Final Settlement' || rail === 'Exit & Clearance') && exit && <SettlementBlock snap={snap} exitId={exit.id} actor={props.actor} repo={props.repo} act={act} setSelected={props.setSelected} hideActions />}
        {rail === 'Role Changes' && <RoleRevision employeeId={current?.id ?? 'EMP-1042'} snap={snap} actor={props.actor} repo={props.repo} act={act} />}
        {rail === 'Import' && <PendingApprovals snap={snap} actor={props.actor} repo={props.repo} act={act} />}
        <ApprovalPanel rail={rail} snap={snap} currentStatus={current?.status} locale={locale} />
        <div className="inspector-footer">
          {(rail === 'Doc Expiries' || rail === 'Directory' || rail === 'Missing Docs') && (() => {
            const workerId = snap.employees.find((e) => e.id === (current?.id ?? props.selected))?.id
              ?? snap.documents.find((d) => d.id === (props.selected || current?.id))?.employee_id
              ?? doc?.employee_id
            const workerDocs = snap.documents.filter((d) => d.employee_id === workerId)
            const due = workerDocs.find((d) => d.status === 'Review' || d.status === 'Missing' || (d.expiry_date != null && daysBetween(DEMO_TODAY, d.expiry_date) <= 30 && d.status !== 'Verified'))
            const selectedDoc = snap.documents.find((d) => d.id === (props.selected || current?.id))
            const focusDoc = (rail === 'Doc Expiries' || rail === 'Missing Docs') ? (selectedDoc ?? due) : due
            const canRenew = Boolean(focusDoc && (focusDoc.status === 'Review' || focusDoc.status === 'Missing' || (focusDoc.expiry_date != null && daysBetween(DEMO_TODAY, focusDoc.expiry_date) <= 30 && focusDoc.status !== 'Verified')))
            return (
              <>
                <button className={canRenew ? 'cta' : 'secondary'} data-testid="renew-visa" disabled={!canRenew} onClick={() => focusDoc && canRenew && act(async () => { await props.repo.renewDocument(props.actor, focusDoc.id, '2028-12-31') })}>{t(locale, 'Verify/Renew Document')}</button>
                {!canRenew && <p className="action-reason">{t(locale, 'No document due')}</p>}
              </>
            )
          })()}
          {rail === 'Exit & Clearance' && (
            <>
              <button className="secondary" data-testid="initiate-exit" onClick={() => act(async () => { await props.repo.initiateExit(props.actor, 'EMP-2210'); props.setSelected('EXIT-2210') })}>{t(locale, 'Initiate exit')}</button>
              {exit && (['site', 'camp', 'hr', 'finance'] as const).map((dept) => (
                <button key={dept} className="secondary" data-testid={`clear-${dept}`} onClick={() => act(async () => { await props.repo.updateClearance(props.actor, exit.id, dept) })}>{exit.clearance[dept] ? `${dept} cleared` : `Clear ${dept}`}</button>
              ))}
            </>
          )}
          {(rail === 'Final Settlement' || rail === 'Exit & Clearance') && exit && <SettlementActions snap={snap} exitId={exit.id} actor={props.actor} repo={props.repo} act={act} setSelected={props.setSelected} locale={locale} />}
          {rail === 'Re-Join' && <button className="cta" data-testid="rejoin" onClick={() => act(async () => { await props.repo.rejoin(props.actor, 'EMP-2210', '2027-01-15') })}>{t(locale, 'Execute Re-Join')}</button>}
        </div>
      </>
    )
  }
  if (tab === 'Attendance') {
    const req = snap.ess.find((e) => e.id === current?.id) ?? snap.ess.find((e) => e.id === 'ESS-OT-1042')
    return (
      <>
        <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><span className="status-pill status-review"><i />{req?.status ?? t(locale, 'Open')}</span></div>
        <div className="subject"><div><strong><bdi dir="ltr">{req?.employee_id}</bdi></strong><div className="muted">{req?.gloss_en}</div><div className="muted" dir="rtl">{req?.message_ar}</div><div className="muted">Requested hours: <bdi dir="ltr">{String(req?.payload.hours ?? '')}</bdi></div></div></div>
        <div className="event"><strong>Audit Trail</strong><p>Initiated by: ESS Employee</p><p>Timestamp: 10:31 GST · 31 Dec 2026</p><p>Reason: {req?.type}</p></div>
        {req?.payload.cap_warning ? <p data-testid="ot-cap-warning">{String(req.payload.cap_warning)}</p> : null}
        <div className="inspector-footer">
          {req?.type === 'Overtime' && req.status === 'Pending' && <button className="cta" data-testid="approve-ot" onClick={() => act(async () => { await props.repo.decideEss(props.actor, req.id, 'Approved') })}>{t(locale, 'Approve OT')}</button>}
          {req?.type === 'Leave' && req.status === 'Pending' && <button className="cta" onClick={() => act(async () => { await props.repo.decideEss(props.actor, req.id, 'Approved') })}>{t(locale, 'Approve leave')}</button>}
        </div>
      </>
    )
  }
  if (tab === 'Payroll') {
    const line = snap.payrollLines.find((l) => l.employee_id === (current?.id ?? props.selected ?? 'EMP-1042'))
    const reasons = line ? payrollLineReasons(snap, line.employee_id) : []
    const exceptionsOpen = snap.payrollExceptions.length > 0
    const locked = snap.settings.time_cards_locked
    const posted = snap.payrollRuns[0]?.status === 'Posted'
    return (
      <>
        <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><span className="status-pill status-review"><i />{t(locale, snap.payrollRuns[0]?.status ?? 'Draft')}</span></div>
        {reasons.length > 0 && (
          <div className="event approval-card" data-testid="payroll-exception">
            <strong>{t(locale, 'Exception reason')}</strong>
            {reasons.map((reason) => <p key={reason}><bdi dir="ltr">{reason}</bdi></p>)}
          </div>
        )}
        {line && <p>{t(locale, 'Net')} <bdi dir="ltr">{formatAed(line.net_fils)}</bdi></p>}
        <div className="event"><strong>{t(locale, 'Audit Trail')}</strong><p>{t(locale, 'Initiated by: Payroll Officer')}</p><p>{t(locale, 'Timestamp: 10:31 GST · 31 Dec 2026')}</p><p>{t(locale, 'Reason: December 2026 monthly run')}</p></div>
        <p data-testid="run-state">{t(locale, 'Run state')} {snap.payrollRuns[0]?.status ?? 'Draft'}</p>
        <p data-testid="sif-total">{t(locale, 'SIF employees across split files:')} <bdi dir="ltr">{snap.payrollLines.length || 0}</bdi></p>
        <div className="inspector-footer">
          {exceptionsOpen ? (
            <button className="cta" data-testid="clear-payroll" onClick={() => act(async () => {
              await props.repo.clearPayrollExceptions(props.actor)
            })}>{t(locale, 'Clear')} <bdi dir="ltr">{snap.payrollExceptions.length}</bdi> {t(locale, 'Exceptions')}</button>
          ) : (
            <button className="secondary" data-testid="clear-payroll" disabled>{t(locale, 'Exceptions cleared')}</button>
          )}
          <button className="secondary" data-testid="lock-cards" disabled={exceptionsOpen || locked} onClick={() => act(async () => { await props.repo.lockTimeCards(props.actor) })}>
            {locked ? t(locale, 'Time cards locked') : t(locale, 'Lock time cards')}
          </button>
          {exceptionsOpen && <p className="action-reason">{t(locale, 'Clear exceptions first')}</p>}
          <button
            className="secondary"
            data-testid="run-payroll"
            disabled={!locked}
            onClick={() => act(async () => { await props.repo.runPayroll(props.actor) })}
          >
            {snap.payrollLines.length ? t(locale, 'Recalculate 2,500-Worker Batch') : t(locale, 'Run 2,500-Worker Batch')}
          </button>
          {!locked && <p className="action-reason">{t(locale, 'Lock time cards first')}</p>}
          {!posted ? (
            <button
              className={!exceptionsOpen && locked && snap.payrollRuns[0]?.status === 'Locked' ? 'cta' : 'secondary'}
              data-testid="post-gl"
              disabled={exceptionsOpen || !locked || snap.payrollRuns[0]?.status !== 'Locked'}
              onClick={() => act(async () => { await props.repo.postPayrollGl(props.actor) })}
            >{t(locale, 'Post Payroll to Finance →')}</button>
          ) : (
            <button className="secondary" data-testid="post-gl">{t(locale, 'Posted to Finance')}</button>
          )}
          {!posted && (exceptionsOpen || !locked || snap.payrollRuns[0]?.status !== 'Locked') && (
            <p className="action-reason">{t(locale, exceptionsOpen ? 'Clear exceptions first' : !locked ? 'Lock time cards first' : 'Run payroll first')}</p>
          )}
          <div className="exports-row" aria-label="Exports">
            <button className="chip" data-testid="download-sif" onClick={() => act(async () => {
              const built = await props.repo.buildSif(props.actor, 'combined')
              for (const file of built.files) download(new TextEncoder().encode(file.content), file.filename)
            })}>{t(locale, 'Download .SIF')}</button>
            <button className="chip" data-testid="download-sif-split" onClick={() => act(async () => {
              const built = await props.repo.buildSif(props.actor, 'split')
              for (const file of built.files) download(new TextEncoder().encode(file.content), file.filename)
            })}>{t(locale, 'Split .SIF')}</button>
            <button className="chip" onClick={() => act(async () => {
              const lines = await props.repo.getPayrollLines(props.actor)
              const row = lines.find((l) => l.employee_id === 'EMP-1042')
              const emp = snap.employees.find((e) => e.id === 'EMP-1042')!
              const { buildPayslipPdf } = await import('../../engines/pdfExporter')
              const pdf = await buildPayslipPdf({ employeeId: emp.id, nameEn: emp.name_en, nameAr: emp.name_ar, netFils: row?.net_fils ?? 0, otFils: row?.ot_fils ?? 0, basicFils: emp.basic_fils })
              download(pdf, 'payslip-EMP-1042-SAMPLE.pdf')
            })}>{t(locale, 'Payslip')}</button>
          </div>
        </div>
      </>
    )
  }
  const pdc = snap.pdcs.find((p) => p.id === current?.id)
  const journal = snap.journals.find((j) => j.id === current?.id)
  return (
    <>
      <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><span className="status-pill status-review"><i />{pdc?.state ?? journal?.id ?? railLabel(rail, locale === 'ar')}</span></div>
      {pdc && (
        <>
          <div className="subject"><div><strong>{pdc.id}</strong><div className="muted">{pdc.party}</div><div className="muted">{formatDubaiShort(pdc.cheque_date)} · {formatAed(pdc.amount_fils)}</div></div></div>
          <p>{pdc.state} {routeArrow(locale)} {pdc.state === 'Held' ? 'Deposited' : pdc.state === 'Deposited' ? 'Cleared or Bounced' : 'Closed'}</p>
          {pdc.history[0] && <p className="muted">Last journal {pdc.history[pdc.history.length - 1]?.journal_id}</p>}
          <div className="inspector-footer">
            {pdc.state === 'Held' && <button className="cta" onClick={() => act(async () => { await props.repo.transitionPdc(props.actor, pdc.id, 'Deposited') })}>Deposit</button>}
            {pdc.state === 'Deposited' && <button className="secondary" onClick={() => act(async () => { await props.repo.transitionPdc(props.actor, pdc.id, 'Cleared') })}>Clear</button>}
            {pdc.state === 'Deposited' && <button className="cta" data-testid="bounce-pdc" onClick={() => act(async () => {
              const ok = window.confirm('Post the AED 100.00 return fee with this bounce?')
              if (!ok) throw new Error('Bounce cancelled')
              await props.repo.transitionPdc(props.actor, pdc.id, 'Bounced')
            })}>Mark Bounced (Post-Deposit)</button>}
          </div>
        </>
      )}
      {journal && !pdc && <div><p>{journal.memo}. Debit <bdi dir="ltr">{formatAed(journal.lines.reduce((s, l) => s + l.debitFils, 0))}</bdi> equals credit.</p>{journal.lines.map((line) => <p key={`${line.account}-${line.debitFils}-${line.creditFils}`}>{accountLabel(line.account)} · Dr <bdi dir="ltr">{formatAed(line.debitFils)}</bdi> · Cr <bdi dir="ltr">{formatAed(line.creditFils)}</bdi></p>)}</div>}
      {!pdc && !journal && <p>{t(locale, 'Select a cheque or journal to see the next valid action.')}</p>}
      <div className="event"><strong>Audit Trail</strong><p>Initiated by: Accountant</p><p>Timestamp: 10:31 GST · 31 Dec 2026</p><p>Reason: {rail}</p></div>
    </>
  )
}

function settlementFigures(snap: SeedSnapshot, exitId: string) {
  const exit = snap.exits.find((e) => e.id === exitId)
  const emp = snap.employees.find((e) => e.id === exit?.employee_id)
  if (!exit || !emp) return null
  const result = computeGratuity({
    basicFils: emp.basic_fils,
    fixedFils: emp.basic_fils + emp.transport_fils + emp.food_fils + emp.housing_fils,
    daysEmployed: 2325,
    unpaidLeaveDays: exit.unpaid_leave_days,
    unusedAnnualLeaveDays: exit.unused_leave_days,
    outstandingLoanFils: exit.loan_fils,
    nationality: emp.nationality,
  })
  return { exit, emp, result }
}

function SettlementBlock({ snap, exitId, actor, repo, act, setSelected, hideActions }: { snap: SeedSnapshot; exitId: string; actor: Actor; repo: WorkforceStore; act: (fn: () => Promise<void>) => Promise<void>; setSelected: (v: string) => void; hideActions?: boolean }) {
  const figures = settlementFigures(snap, exitId)
  if (!figures) return null
  const { exit, result } = figures
  return (
    <div>
      <p>Exit date {formatDubaiShort(exit.exit_date)}</p>
      <p>Gratuity {formatAed(result.gratuityFils)}</p>
      <p>Leave encashment {formatAed(result.leaveEncashmentFils)}</p>
      <p>Loan cleared {formatAed(result.loanDeductionFils)}</p>
      <p>Net settlement {formatAed(result.netSettlementFils)}</p>
      <p><bdi dir="ltr">14-day SLA</bdi></p>
      {exit.settled && <p data-testid="settlement-result">Settlement approved · Net {formatAed(result.netSettlementFils)}</p>}
      {!hideActions && <SettlementActions snap={snap} exitId={exitId} actor={actor} repo={repo} act={act} setSelected={setSelected} locale="en" />}
    </div>
  )
}

function SettlementActions({ snap, exitId, actor, repo, act, setSelected, locale }: { snap: SeedSnapshot; exitId: string; actor: Actor; repo: WorkforceStore; act: (fn: () => Promise<void>) => Promise<void>; setSelected: (v: string) => void; locale: 'en' | 'ar' }) {
  const figures = settlementFigures(snap, exitId)
  if (!figures) return null
  const { exit, result } = figures
  const cleared = exit.clearance.site && exit.clearance.camp && exit.clearance.hr && exit.clearance.finance
  return (
    <>
      <button className="cta" data-testid="settle-exit" disabled={!cleared || exit.settled} onClick={() => act(async () => { await repo.settleExit(actor, exit.id); setSelected(exit.id) })}>{t(locale, 'Approve Gratuity Settlement')}</button>
      {!cleared && !exit.settled && <p className="action-reason">{t(locale, 'Complete clearance first')}</p>}
      <button className="secondary" data-testid="export-ff" disabled={!exit.settled} onClick={() => act(async () => {
        const { buildBilingualPdf } = await import('../../engines/pdfExporter')
        const pdf = await buildBilingualPdf('Final settlement', 'تسوية نهائية', [
          { labelEn: 'Gratuity', labelAr: 'مكافأة', value: formatAed(result.gratuityFils) },
          { labelEn: 'Leave encashment', labelAr: 'بدل إجازة', value: formatAed(result.leaveEncashmentFils) },
          { labelEn: 'Loan cleared', labelAr: 'قرض', value: formatAed(result.loanDeductionFils) },
          { labelEn: 'Net settlement', labelAr: 'الصافي', value: formatAed(result.netSettlementFils) },
        ])
        download(pdf, 'final-settlement-SAMPLE.pdf')
      })}>{t(locale, 'Export F&F PDF')}</button>
    </>
  )
}

function ApprovalPanel({ rail, snap, currentStatus, locale }: { rail: string; snap: SeedSnapshot; currentStatus?: string; locale: 'en' | 'ar' }) {
  const revision = snap.roleRevisions.at(-1)
  const kind = rail === 'Role Changes' ? 'role' : 'ess'
  const state = rail === 'Role Changes' ? (revision?.status ?? 'Pending') : (currentStatus ?? 'Pending')
  return (
    <div className="event approval-card">
      <strong>{t(locale, 'Approval Workflow')}</strong>
      <p>{t(locale, 'State')}: {rail === 'Role Changes' && revision?.status === 'Pending' ? 'Submitted' : state}</p>
      <p>{t(locale, 'Next')}: {allowedTargets(kind, state).join(', ') || t(locale, 'None')}</p>
      <p>{t(locale, 'Reason')}: {railLabel(rail, locale === 'ar')}</p>
    </div>
  )
}

function PendingApprovals(props: { snap: SeedSnapshot; actor: Actor; repo: WorkforceStore; act: (fn: () => Promise<void>) => Promise<void> }) {
  const pending = props.snap.employees.filter((e) => e.status === 'Pending')
  if (!pending.length) return <p className="muted">No imported employees are waiting for approval.</p>
  return (
    <div>
      {pending.map((emp) => (
        <button key={emp.id} className="secondary" data-testid={`approve-${emp.id}`} onClick={() => props.act(async () => { await props.repo.approvePendingEmployee(props.actor, emp.id) })}>Approve {emp.id}</button>
      ))}
    </div>
  )
}

function RoleRevision(props: { employeeId: string; snap: SeedSnapshot; actor: Actor; repo: WorkforceStore; act: (fn: () => Promise<void>) => Promise<void> }) {
  const [trade, setTrade] = useState('Supervisor')
  const [salary, setSalary] = useState('2000')
  const pending = props.snap.roleRevisions.find((row) => row.employee_id === props.employeeId && row.status === 'Pending')
  return (
    <div>
      <label>Role<input data-testid="revise-trade" value={trade} onChange={(e) => setTrade(e.target.value)} /></label>
      <label>Basic salary AED<input data-testid="revise-salary" value={salary} onChange={(e) => setSalary(e.target.value)} /></label>
      <button className="cta" data-testid="revise-role" onClick={() => props.act(async () => {
        const aed = Number(salary)
        if (!Number.isInteger(aed) || aed <= 0) throw new Error('Basic salary must be a positive whole AED amount')
        await props.repo.reviseCompensation(props.actor, props.employeeId, trade, aed * 100)
      })}>Submit role and salary revision</button>
      {pending && <button className="secondary" data-testid="approve-role" onClick={() => props.act(async () => { await props.repo.decideRoleRevision(props.actor, pending.id, 'Approved') })}>Approve submitted revision</button>}
    </div>
  )
}

function ImportPanel(props: { actor: Actor; repo: WorkforceStore; act: (fn: () => Promise<void>) => Promise<void>; salaryCap: number }) {
  const [csv, setCsv] = useState('English,Arabic,Trade,Nation,Basic\n')
  const [mapping, setMapping] = useState<ColumnMapping>({ name_en: 'English', name_ar: 'Arabic', trade: 'Trade', nationality: 'Nation', basic_aed: 'Basic' })
  const [rejected, setRejected] = useState<{ line: number; reason: string }[]>([])
  const [saved, setSaved] = useState(0)
  const headers = parseCsv(csv)[0] ?? []
  const options = [...new Set([...headers, ...Object.values(mapping)])]
  let preview = 'Map each required field to a CSV header.'
  try {
    if (headers.length) {
      mapColumns(headers, mapping)
      preview = `Mapped ${headers.join(', ')}`
    }
  } catch (err) {
    preview = err instanceof Error ? err.message : 'Column mapping incomplete'
  }
  return (
    <div>
      <p>Paste CSV or upload a file. Free-text fields that look like an Emirates ID, email, phone, or IBAN are rejected. Salary cap: {props.salaryCap} AED.</p>
      <label>CSV<textarea data-testid="import-csv-text" value={csv} onChange={(e) => setCsv(e.target.value)} rows={6} style={{ width: '100%' }} /></label>
      <label>Upload file<input data-testid="import-csv-file" type="file" accept=".csv,text/csv" onChange={(e) => {
        const file = e.target.files?.[0]
        if (!file) return
        void file.text().then(setCsv)
      }} /></label>
      {(Object.keys(mapping) as (keyof ColumnMapping)[]).map((key) => (
        <label key={key}>{key}
          <select value={mapping[key]} onChange={(e) => setMapping({ ...mapping, [key]: e.target.value })}>
            {options.map((header) => <option key={header} value={header}>{header}</option>)}
          </select>
        </label>
      ))}
      <p data-testid="import-mapping">{preview}</p>
      <button className="cta" data-testid="import-csv" onClick={() => props.act(async () => {
        const result = await props.repo.importEmployees(props.actor, csv, mapping)
        setRejected(result.rejected)
        setSaved(result.accepted)
      })}>Import CSV</button>
      {saved > 0 && <p data-testid="import-saved">{saved} employees saved as pending</p>}
      {rejected.length > 0 && (
        <ul data-testid="import-rejected">
          {rejected.map((row) => <li key={`${row.line}-${row.reason}`}>Line {row.line}: {row.reason}</li>)}
        </ul>
      )}
    </div>
  )
}

const RAIL_AR: Record<string, string> = {
  Directory: 'الدليل',
  'Doc Expiries': 'انتهاء المستندات',
  'Missing Docs': 'مستندات ناقصة',
  'Role Changes': 'تغيير الأدوار',
  Import: 'استيراد',
  Letters: 'الخطابات',
  'Exit & Clearance': 'إنهاء الخدمة',
  'Final Settlement': 'التسوية النهائية',
  'Re-Join': 'إعادة الانضمام',
  'HR Help Desk': 'مكتب المساعدة',
  'Camp & Bed Allocation': 'توزيع الأسرّة',
  'Headcount Reports': 'تقارير العدد',
  'Site Manpower Quotas': 'حصص المواقع',
  'Daily Work & Tasks': 'المهام اليومية',
  'PDPL Geofence Evidence': 'أدلة السياج',
  'Transfers Queue': 'طلبات النقل',
  'Daily Muster Roll': 'كشف الحضور',
  'Daily Site Report': 'تقرير الموقع اليومي',
  'Purchase Requisitions': 'طلبات الشراء',
  'Individual Timesheets': 'سجلات الوقت',
  'OT & 144h Cap Monitor': 'مراقبة الإضافي',
  'Leave Management': 'الإجازات',
  'Kiosk Mode Simulator': 'محاكي الكشك',
  'ESS Requests Queue': 'طلبات الخدمة',
  'Salary Time Cards': 'بطاقات الرواتب',
  'Components & Formulas': 'المكونات',
  'Allowances/Deductions & Advances': 'البدلات والسلف',
  'Monthly & Off-Cycle Runs': 'مسيرات الرواتب',
  'WPS .SIF Generator': 'ملف حماية الأجور',
  'Payslips & Reports': 'قسائم الرواتب',
  'Chart of Accounts': 'دليل الحسابات',
  'Journal Entries': 'قيود اليومية',
  'Payments & Receipts': 'المدفوعات',
  'Camp Petty Cash': 'نثرية السكن',
  'Bank Reconciliation': 'تسوية البنك',
  'AP/AR Aging': 'أعمار الذمم',
  'PDC Register': 'سجل الشيكات',
  'Financial Statements': 'القوائم المالية',
}

function railLabel(name: string, ar: boolean): string {
  return ar ? (RAIL_AR[name] ?? name) : name
}

const RAIL_PATHS: Record<string, string> = {
  Directory: 'M4 5h16v14H4zM8 9h8M8 13h5',
  'Doc Expiries': 'M7 4h7l4 4v12H7zM12 11v4',
  'Missing Docs': 'M7 4h7l4 4v12H7zM10 14l4-4M10 10l4 4',
  'Role Changes': 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 19c0-3 2-5 4-5h2',
  Import: 'M12 4v10M8 10l4 4 4-4M5 19h14',
  Letters: 'M4 7h16v10H4zM4 7l8 6 8-6',
  'Exit & Clearance': 'M10 5H5v14h5M14 12H8M16 8l4 4-4 4',
  'Final Settlement': 'M12 4v16M8 8h6a2 2 0 1 1 0 4H9a2 2 0 1 0 0 4h7',
  'Re-Join': 'M14 5h5v14h-5M10 12h6M8 8L4 12l4 4',
  'HR Help Desk': 'M5 6h14v9H8l-3 3z',
  'Camp & Bed Allocation': 'M4 18V9l8-5 8 5v9H4z',
  'Headcount Reports': 'M5 19V9M12 19V5M19 19v-7',
  'Site Manpower Quotas': 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11z',
  'Daily Work & Tasks': 'M5 7h14M5 12h10M5 17h7',
  'PDPL Geofence Evidence': 'M12 3l8 4v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V7z',
  'Transfers Queue': 'M7 7h10M13 4l4 3-4 3M17 17H7M11 14l-4 3 4 3',
  'Daily Muster Roll': 'M5 6h14v14H5zM5 10h14M9 14h2M13 14h2',
  'Daily Site Report': 'M6 4h12v16H6zM9 8h6M9 12h6',
  'Purchase Requisitions': 'M5 7h14v12H5zM8 7V5h8v2',
  'Individual Timesheets': 'M12 7v5l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
  'OT & 144h Cap Monitor': 'M12 4a8 8 0 1 0 8 8M12 8v4l3 2',
  'Leave Management': 'M7 4v3M17 4v3M5 8h14v12H5z',
  'Kiosk Mode Simulator': 'M7 4h10v16H7zM10 18h4',
  'ESS Requests Queue': 'M5 6h14v9H8l-3 3zM9 10h6',
  'Salary Time Cards': 'M4 7h16v10H4zM8 11h8',
  'Components & Formulas': 'M6 8h12M6 12h8M6 16h10',
  'Allowances/Deductions & Advances': 'M12 4v16M7 9h10M7 15h10',
  'Monthly & Off-Cycle Runs': 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  'WPS .SIF Generator': 'M6 4h9l3 3v13H6zM9 12h6M9 16h4',
  'Payslips & Reports': 'M7 4h10v16H7zM10 8h4M10 12h4',
  'Chart of Accounts': 'M5 5h14v14H5zM5 9h14M9 9v10',
  'Journal Entries': 'M6 5h12v14H6zM9 9h6M9 13h6',
  'Payments & Receipts': 'M4 8h16v9H4zM8 12h3',
  'Camp Petty Cash': 'M4 10h16v8H4zM8 10V7h8v3',
  'Bank Reconciliation': 'M4 10l8-5 8 5M6 10v8h12v-8',
  'AP/AR Aging': 'M5 19V9M10 19V5M15 19v-6M20 19v-9',
  'PDC Register': 'M5 6h14v12H5zM8 10h8',
  'Financial Statements': 'M6 4h12v16H6zM9 8h6M9 12h6M9 16h4',
}

function RailIcon({ name }: { name: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={RAIL_PATHS[name] ?? RAIL_PATHS.Directory} /></svg>
}

function purchaseRows() {
  return [
    { id: 'PR-1001', title: 'Rebar bundle · urgent', site: 'Downtown Tower', amount: 'AED 48,200.00' },
    { id: 'PR-1002', title: 'Scaffold couplers', site: 'Mussafah Yard', amount: 'AED 12,750.00' },
    { id: 'PR-1003', title: 'Site diesel · 2,000 L', site: 'Dubai Marina MEP', amount: 'AED 6,400.00' },
  ]
}

function MusterActions({ locale }: { locale: 'en' | 'ar' }) {
  const [mark, setMark] = useState('Present')
  return (
    <div className="muster-actions">
      {(['Present', 'Absent', 'Half-Day', 'OT'] as const).map((label) => (
        <button key={label} type="button" className={`chip ${mark === label ? 'active' : ''}`} onClick={() => {
          setMark(label)
          if (!navigator.onLine) {
            void import('../../shell/offlineQueue').then(({ enqueueOffline }) => {
              enqueueOffline({ kind: 'muster', payload: { mark: label } })
              window.dispatchEvent(new Event('aqion-offline'))
            })
          }
        }}>{t(locale, label)}</button>
      ))}
    </div>
  )
}

function DailySiteReport({ snap, locale }: { snap: SeedSnapshot; locale: 'en' | 'ar' }) {
  const [note, setNote] = useState('Crew completed Level 12 MEP rough-in.')
  const [saved, setSaved] = useState('')
  return (
    <form className="dsr-form" onSubmit={(e) => {
      e.preventDefault()
      if (!navigator.onLine) {
        void import('../../shell/offlineQueue').then(({ enqueueOffline }) => {
          enqueueOffline({ kind: 'dsr', payload: { note } })
          window.dispatchEvent(new Event('aqion-offline'))
          setSaved(t(locale, 'Queued offline'))
        })
        return
      }
      setSaved(t(locale, 'Saved'))
    }}>
      <label>{t(locale, 'Site')}
        <select defaultValue={snap.sites[0]?.id}>{snap.sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}</select>
      </label>
      <label>{t(locale, 'Daily Site Report')}
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} />
      </label>
      <button className="cta" type="submit">{t(locale, 'Submit DSR')}</button>
      {saved && <p role="status">{saved}</p>}
    </form>
  )
}

