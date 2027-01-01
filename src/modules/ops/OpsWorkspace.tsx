import { useEffect, useMemo, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { formatDubaiShort } from '../../config/demoClock'
import { wpsFormula } from '../../config/wpsGateConfig'
import { campHeadcount, dailyPresentSeries, expiringWithin, occupiedBeds, pendingApprovals, supervisorAlert, totalBeds } from '../../db/metrics'
import type { Actor } from '../../db/repository'
import type { SeedSnapshot } from '../../db/schema'
import type { WorkforceStore } from '../../db/store'
import { trialBalance } from '../../engines/accounting'
import { ibanMod97 } from '../../engines/iban'
import { formatAed, formatAedCompact } from '../../engines/money'
import type { Tab } from '../../shell/FloatingCapsuleBar'
import { campName, formatCount, siteName } from '../../shell/format'
import { t } from '../../shell/i18n'
import { Kpi } from '../../shell/Kpi'
import { StatusPill } from '../../shell/StatusPill'
import { useMobileLayout } from '../../shell/useMobileLayout'
import { AttendanceCanvas, AttendanceInspector } from './AttendanceViews'
import { CampsCanvas, CampsInspector } from './CampsViews'
import { FinanceCanvas, FinanceInspector } from './FinanceViews'
import type { QueueItem } from './opsTypes'
import { PayrollCanvas, PayrollInspector, payrollLineReasons } from './PayrollViews'
import { WorkforceCanvas, WorkforceInspector } from './WorkforceViews'

export const RAILS: Record<Exclude<Tab, 'Overview'>, string[]> = {
  Workforce: ['Directory', 'Doc Expiries', 'Missing Docs', 'Role Changes', 'Import', 'Letters', 'Exit & Clearance', 'Final Settlement', 'Re-Join', 'HR Help Desk'],
  Camps: ['Camp & Bed Allocation', 'Headcount Reports', 'Site Manpower Quotas', 'Daily Work & Tasks', 'PDPL Geofence Evidence', 'Transfers Queue'],
  Attendance: ['Daily Muster Roll', 'Daily Site Report', 'Individual Timesheets', 'OT & 144h Cap Monitor', 'Leave Management', 'Kiosk Mode Simulator', 'ESS Requests Queue'],
  Payroll: ['Salary Time Cards', 'Components & Formulas', 'Allowances/Deductions & Advances', 'Monthly & Off-Cycle Runs', 'WPS .SIF Generator', 'Payslips & Reports'],
  Finance: ['Purchase Requisitions', 'Chart of Accounts', 'Journal Entries', 'Payments & Receipts', 'Camp Petty Cash', 'Bank Reconciliation', 'AP/AR Aging', 'PDC Register', 'Financial Statements'],
}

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
  const [sheetDragY, setSheetDragY] = useState(0)
  const dragStart = useRef<number | null>(null)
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
      <nav className="mobile-subview-bar" aria-label={`${props.tab} subviews`}>
        {rails.map((name) => (
          <button
            key={name}
            type="button"
            className={`mobile-subview-pill ${props.rail === name ? 'active' : ''}`}
            onClick={() => { props.setRail(name); props.setSelected(''); props.setFilter('All'); setPane('queue') }}
          >
            {railLabel(name, ar)}
          </button>
        ))}
      </nav>
      <div className={`modeb pane-${pane} with-kpis ${props.expanded ? 'expanded' : ''}`}>
        <aside className="rail" aria-label={`${props.tab} subviews`}>
          {rails.map((name) => (
            <button key={name} type="button" className={props.rail === name ? 'active' : ''} aria-label={name} title={name} onClick={() => { props.setRail(name); props.setSelected(''); props.setFilter('All') }}>
              <RailIcon name={name} />
              <span className="rail-label">{railLabel(name, ar)}</span>
            </button>
          ))}
          <button type="button" className="rail-settings" aria-label={`${props.tab} settings`} title="Module rules">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" /></svg>
            <span className="rail-label">{ar ? 'قواعد الوحدة' : 'Module rules'}</span>
          </button>
        </aside>
        {!props.expanded && (
          <section className="queue">
            <div className="queue-head">
              <h2>{t(locale, 'Active Queue')}</h2>
              <span className="muted" data-testid="queue-pending">
                <bdi dir="ltr">{props.tab === 'Camps' ? pendingApprovals(props.snap) : props.tab === 'Workforce' ? expiringDocs.length : queue.filter((q) => q.status === 'Review' || q.status === 'Blocked').length}</bdi>{' '}
                <span>{props.tab === 'Workforce' ? t(locale, 'Expiring') : t(locale, 'pending')}</span>
              </span>
            </div>
            <div className="filters">
              {(props.tab === 'Workforce'
                ? [['All', queue.length], ['Expiring', expiringDocs.length], ['Missing', missingDocs.length], ['Pending HR', pendingHr.length], ['Review', queue.filter((q) => q.status === 'Review').length], ['Verified', queue.filter((q) => q.status === 'Verified').length]]
                : props.tab === 'Payroll'
                  ? [['All', queue.length], ['Review', queue.filter((q) => q.status === 'Review').length], ['Blocked', queue.filter((q) => q.status === 'Blocked').length], ['Verified', Math.max(0, (props.snap.payrollLines.length || queue.length) - queue.filter((q) => q.status === 'Blocked').length - queue.filter((q) => q.status === 'Review').length)]]
                  : [['All', queue.length], ['Review', queue.filter((q) => q.status === 'Review').length], ['Blocked', queue.filter((q) => q.status === 'Blocked').length], ['Verified', queue.filter((q) => q.status === 'Verified').length]]
              ).map(([chip, n]) => (
                <button type="button" key={String(chip)} className={`chip ${props.filter === chip ? 'active' : ''}`} onClick={() => props.setFilter(String(chip))}>{t(locale, String(chip))} (<bdi dir="ltr">{n}</bdi>)</button>
              ))}
            </div>
            <QueueList items={shown} selected={current?.id} onSelect={(id) => { props.setSelected(id); setPane('canvas') }} locale={locale} />
            {!shown.length && <p className="muted">{t(locale, 'No queue items in this filter.')}</p>}
          </section>
        )}
        <section className="canvas">
          <div className="page-head">
            <div>
              <button type="button" className="mobile-back" onClick={() => setPane('queue')}>{t(locale, '← Queue')}</button>
              <h2>{canvasTitle(props.tab, props.rail, props.snap, current, locale)}</h2>
              <p className="muted">{t(locale, props.tab)} / {railLabel(props.rail, ar)}{current ? <> / <bdi dir="ltr">{current.title}</bdi></> : ''}</p>
            </div>
            <div className="canvas-tools">
              <button type="button" className="chip mobile-only" onClick={() => setPane('inspector')}>{t(locale, 'Open decision')}</button>
              <button type="button" className="chip desktop-only" onClick={() => props.setExpanded(!props.expanded)}>{props.expanded ? t(locale, 'Show queue') : t(locale, 'Expand table')}</button>
            </div>
          </div>
          <ComplianceStrip tab={props.tab} snap={props.snap} selected={props.selected || current?.id || ''} locale={locale} />
          {props.tab === 'Camps' && <CampsCanvas rail={props.rail} snap={props.snap} selected={props.selected || current?.id || ''} setSelected={(id) => { props.setSelected(id); setPane('canvas') }} locale={locale} />}
          {props.tab === 'Workforce' && <WorkforceCanvas rail={props.rail} snap={props.snap} selected={props.selected || current?.id || ''} setSelected={(id) => { props.setSelected(id); setPane('canvas') }} filter={props.filter} setFilter={props.setFilter} actor={props.actor} repo={props.repo} act={act} expanded={props.expanded} locale={locale} />}
          {props.tab === 'Attendance' && <AttendanceCanvas rail={props.rail} snap={props.snap} selected={props.selected || current?.id || ''} setSelected={(id) => { props.setSelected(id); setPane('canvas') }} actor={props.actor} repo={props.repo} act={act} locale={locale} />}
          {props.tab === 'Payroll' && <PayrollCanvas rail={props.rail} snap={props.snap} expanded={props.expanded} locale={locale} selected={props.selected || current?.id || ''} setSelected={(id) => { props.setSelected(id); setPane('canvas') }} />}
          {props.tab === 'Finance' && <FinanceCanvas rail={props.rail} snap={props.snap} filter={props.filter} setFilter={props.setFilter} selected={props.selected || current?.id || ''} setSelected={(id) => { props.setSelected(id); setPane('canvas') }} actor={props.actor} repo={props.repo} act={act} locale={locale} />}
        </section>

        {mobile && pane === 'canvas' && (
          <div className="mobile-sticky-cta">
            <button type="button" className="cta" onClick={() => setPane('inspector')}>{t(locale, 'Open Decision Inspector ⌃')}</button>
          </div>
        )}
        {mobile && pane === 'inspector' && (
          <div className="sheet-backdrop" onClick={() => setPane('canvas')} aria-hidden="true" />
        )}

        <aside
          className="inspector"
          style={mobile && pane === 'inspector' && sheetDragY > 0 ? { transform: `translateY(${sheetDragY}px)` } : undefined}
        >
          <div
            className="sheet-handle"
            aria-hidden="true"
            onTouchStart={(e) => { dragStart.current = e.touches[0]?.clientY ?? null }}
            onTouchMove={(e) => {
              if (dragStart.current == null) return
              const dy = (e.touches[0]?.clientY ?? dragStart.current) - dragStart.current
              if (dy > 0) setSheetDragY(dy)
            }}
            onTouchEnd={() => {
              if (sheetDragY > 90) setPane('canvas')
              setSheetDragY(0)
              dragStart.current = null
            }}
          />
          <div className="sheet-header">
            <button type="button" className="sheet-icon" aria-label={t(locale, 'Back to detail')} onClick={() => setPane('canvas')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={locale === 'ar' ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} /></svg>
            </button>
            <h2>{t(locale, 'Decision Inspector')}</h2>
            <button type="button" className="sheet-icon" aria-label={t(locale, 'Close inspector')} onClick={() => setPane('queue')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
          <div className="inspector-body">
            {props.tab === 'Camps' && <CampsInspector rail={props.rail} snap={props.snap} current={current} actor={props.actor} repo={props.repo} act={act} locale={locale} />}
            {props.tab === 'Workforce' && <WorkforceInspector rail={props.rail} snap={props.snap} current={current} selected={props.selected} setSelected={props.setSelected} actor={props.actor} repo={props.repo} act={act} locale={locale} />}
            {props.tab === 'Attendance' && <AttendanceInspector snap={props.snap} current={current} actor={props.actor} repo={props.repo} act={act} locale={locale} />}
            {props.tab === 'Payroll' && <PayrollInspector snap={props.snap} current={current} selected={props.selected} actor={props.actor} repo={props.repo} act={act} locale={locale} />}
            {props.tab === 'Finance' && <FinanceInspector rail={props.rail} snap={props.snap} current={current} actor={props.actor} repo={props.repo} act={act} locale={locale} />}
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
  const pendingTransfers = props.snap.transfers.filter((tr) => tr.status === 'Pending').length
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
        <Kpi icon="pdc" label={t(props.locale, 'Open PDCs')} value={formatCount(props.snap.pdcs.filter((p) => !p.security && (p.state === 'Held' || p.state === 'Deposited')).length)} sub={t(props.locale, 'Held or deposited')} />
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
  const empById = new Map(snap.employees.map((e) => [e.id, e]))
  if (tab === 'Workforce' && filter === 'Expiring') {
    return expiringDocs.map((d) => ({ id: d.id, title: empById.get(d.employee_id)?.name_en ?? d.employee_id, meta: `${d.employee_id} · ${d.doc_type}`, detail: d.expiry_date ? formatDubaiShort(d.expiry_date) : 'No expiry', status: 'Review' }))
  }
  if (tab === 'Workforce' && filter === 'Missing') {
    return missingDocs.map((d) => ({ id: d.id, title: empById.get(d.employee_id)?.name_en ?? d.employee_id, meta: `${d.employee_id} · ${d.doc_type}`, detail: 'Missing', status: 'Blocked' }))
  }
  if (tab === 'Workforce' && filter === 'Pending HR') {
    return pendingHr.map((e) => essItem(snap, empById, e.id))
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
  if (tab === 'Camps' && rail === 'Camp & Bed Allocation') {
    const selectedCamp = snap.camps.find((c) => c.id === current?.id)
    return `${t(locale, 'Evidence Canvas')} — ${selectedCamp?.name ?? 'Mussafah ICAD Camp D'}`
  }
  if (tab === 'Camps') return `${railLabel(rail, locale === 'ar')} — ${current?.title ?? snap.camps[0]?.name ?? t(locale, 'Camp')}`
  return `${t(locale, tab)} / ${railLabel(rail, locale === 'ar')}`
}

function buildQueue(tab: string, rail: string, snap: SeedSnapshot): QueueItem[] {
  const empById = new Map(snap.employees.map((e) => [e.id, e]))
  if (tab === 'Camps') {
    if (rail === 'Transfers Queue') {
      return snap.transfers.map((row) => ({ id: row.id, title: `Transfer: ${row.employee_id}`, meta: empById.get(row.employee_id)?.name_en ?? row.employee_id, detail: `${campName(snap.camps, row.from_camp_id)} → ${campName(snap.camps, row.to_camp_id)}`, status: row.status === 'Pending' ? 'Review' : 'Verified' }))
    }
    if (rail === 'Daily Work & Tasks') {
      return snap.tasks.map((task) => ({
        id: task.id,
        title: task.task_code,
        meta: `${siteName(snap.sites, task.site_id)} · ${task.trade}`,
        detail: `${task.progress_pct}% · ${task.status}`,
        status: task.status === 'Finished' ? 'Verified' : task.status === 'Pending / Blocked' ? 'Blocked' : 'Review',
      }))
    }
    if (rail === 'PDPL Geofence Evidence') return snap.pings.map((p) => ({ id: p.id, title: p.employee_id, meta: siteName(snap.sites, p.site_id), detail: `${p.distance_m} m`, status: p.status }))
    if (rail === 'Site Manpower Quotas') {
      const counts = new Map<string, number>()
      for (const e of snap.employees) if (e.site_id) counts.set(e.site_id, (counts.get(e.site_id) ?? 0) + 1)
      return snap.sites.map((s) => ({ id: s.id, title: s.name, meta: s.client_name, detail: `${counts.get(s.id) ?? 0} assigned`, status: 'Verified' }))
    }
    const camps = snap.camps.map((c) => ({
      id: c.id,
      title: c.name,
      meta: `${formatCount(campHeadcount(snap.employees, c.id))} Workers · ${c.supervisors_assigned}/${Math.max(c.supervisors_assigned, Math.ceil(campHeadcount(snap.employees, c.id) / snap.settings.supervisor_ratio))} Supervisors`,
      detail: c.id === 'CAMP-D' ? `${snap.transfers.filter((tr) => tr.status === 'Pending' && tr.from_camp_id === 'CAMP-D').length} Pending transfers` : `Capacity: ${campHeadcount(snap.employees, c.id)}/${c.capacity_beds} beds`,
      status: c.id === 'CAMP-D' && supervisorAlert(c, snap.employees, snap.settings.supervisor_ratio) ? 'Review' : 'Verified',
      badge: c.id === 'CAMP-D' && supervisorAlert(c, snap.employees, snap.settings.supervisor_ratio) ? 'Review · MR 122/2026' : undefined,
    }))
    const transfer = snap.transfers.find((tr) => tr.id === 'TR-1042')
    const order = ['CAMP-D', 'CAMP-A', 'CAMP-C', 'CAMP-B']
    const ordered = order.map((id) => camps.find((c) => c.id === id)!).filter(Boolean)
    return [ordered[0]!, { id: 'TR-1042', title: 'Transfer: EMP-1042', meta: 'Amal Al-Mansoori · HVAC Tech', detail: `11:30 GST · ${campName(snap.camps, transfer?.from_camp_id ?? 'CAMP-A')} → ${campName(snap.camps, transfer?.to_camp_id ?? 'CAMP-B')}`, status: transfer?.status === 'Pending' ? 'Review' : 'Verified', badge: transfer?.status === 'Pending' ? 'Review · Bed Move' : 'Verified · Bed Move' }, ...ordered.slice(1)]
  }
  if (tab === 'Workforce') {
    if (rail === 'Doc Expiries') return expiringWithin(snap.documents, 30).map((d) => ({ id: d.id, title: empById.get(d.employee_id)?.name_en ?? d.employee_id, meta: `${d.employee_id} · ${d.doc_type}`, detail: d.expiry_date ? formatDubaiShort(d.expiry_date) : 'No expiry', status: d.status === 'Verified' ? 'Verified' : 'Review' }))
    if (rail === 'Missing Docs') return snap.documents.filter((d) => d.status === 'Missing').map((d) => ({ id: d.id, title: empById.get(d.employee_id)?.name_en ?? d.employee_id, meta: `${d.employee_id} · ${d.doc_type}`, detail: 'Missing', status: 'Blocked' }))
    if (rail === 'Exit & Clearance' || rail === 'Final Settlement') return snap.exits.map((e) => ({ id: e.id, title: e.employee_id, meta: e.kind, detail: formatDubaiShort(e.exit_date), status: e.settled ? 'Verified' : 'Review' }))
    if (rail === 'HR Help Desk') return snap.ess.filter((e) => e.type === 'Ticket').map((e) => ({ id: e.id, title: e.employee_id, meta: e.gloss_en, detail: e.status, status: e.status === 'Pending' ? 'Review' : 'Verified' }))
    if (rail === 'Re-Join') return snap.employees.filter((e) => e.status === 'Exited' || e.status === 'Re-Joined').map((e) => ({ id: e.id, title: e.name_en, meta: `${e.id} · ${e.trade}`, detail: `${e.status} · tenure ${e.join_date}`, status: e.status === 'Exited' ? 'Review' : 'Verified' }))
    const issues = workerIssueSets(snap)
    return snap.employees.map((e) => ({ id: e.id, title: e.name_en, meta: `${e.id} · ${e.trade}`, detail: campName(snap.camps, e.camp_id), status: workerQueueStatus(e, issues) }))
  }
  if (tab === 'Attendance') {
    if (rail === 'Leave Management') return snap.ess.filter((e) => e.type === 'Leave').map((e) => essItem(snap, empById, e.id))
    if (rail === 'OT & 144h Cap Monitor' || rail === 'ESS Requests Queue') return snap.ess.filter((e) => e.type === 'Overtime' || rail === 'ESS Requests Queue').map((e) => essItem(snap, empById, e.id))
    if (rail === 'Individual Timesheets') return snap.timesheets.filter((ts) => ts.employee_id === 'EMP-1042').map((ts) => ({ id: ts.id, title: ts.employee_id, meta: formatDubaiShort(ts.work_date), detail: `${ts.reg_hrs} h + ${ts.ot_day_hrs} OT`, status: 'Verified' }))
    return snap.ess.map((e) => essItem(snap, empById, e.id))
  }
  if (tab === 'Finance') {
    if (rail === 'Purchase Requisitions') {
      return snap.purchaseRequisitions.map((pr) => ({
        id: pr.id,
        title: `${pr.id} · ${pr.item}`,
        meta: siteName(snap.sites, pr.site_id),
        detail: `${pr.status} · ${formatAed(pr.estimated_cost_fils)}`,
        status: pr.status === 'Delivered' || pr.status === 'Approved' ? 'Verified' : pr.urgency === 'Critical' ? 'Blocked' : 'Review',
      }))
    }
    if (rail === 'Journal Entries' || rail === 'Financial Statements' || rail === 'Chart of Accounts') return snap.journals.map((j) => ({ id: j.id, title: j.id, meta: j.memo, detail: formatDubaiShort(j.date), status: 'Verified' }))
    return snap.pdcs.map((p) => ({ id: p.id, title: p.id, meta: p.party, detail: `${p.state} · ${formatAed(p.amount_fils)}`, status: p.state === 'Bounced' ? 'Blocked' : p.state === 'Deposited' || p.state === 'Held' ? 'Review' : 'Verified' }))
  }
  const lines = snap.payrollLines
  if (!lines.length) return [{ id: 'RUN-122026', title: 'December 2026 payroll', meta: '2,500 staff', detail: 'Not calculated', status: 'Review' }]
  const blocked = lines.filter((l) => l.wps_status === 'Blocked')
  const review = lines.filter((l) => l.wps_status === 'Review')
  const rest = lines.filter((l) => l.wps_status !== 'Blocked' && l.wps_status !== 'Review')
  return [...blocked, ...review, ...rest].map((l) => {
    const emp = empById.get(l.employee_id)
    const status = l.wps_status === 'Blocked' ? 'Blocked' : l.wps_status === 'Review' ? 'Review' : 'Verified'
    return {
      id: l.employee_id,
      title: emp?.name_en ?? l.employee_id,
      meta: l.employee_id,
      detail: status === 'Verified' ? l.wps_status : (payrollLineReasons(snap, l.employee_id)[0] ?? l.wps_status),
      status,
      grossFils: l.gross_fils,
      otFils: l.ot_fils,
      netFils: l.net_fils,
    }
  })
}

function essItem(snap: SeedSnapshot, empById: Map<string, SeedSnapshot['employees'][number]>, id: string): QueueItem {
  const e = snap.ess.find((r) => r.id === id)!
  const emp = empById.get(e.employee_id)
  return { id: e.id, title: `${e.type} · ${emp?.name_en ?? e.employee_id}`, meta: `${e.employee_id} · ${emp?.trade ?? ''}`, detail: e.gloss_en, status: e.status === 'Pending' ? 'Review' : 'Verified' }
}

function QueueList({ items, selected, onSelect, locale }: { items: QueueItem[]; selected?: string; onSelect: (id: string) => void; locale: 'en' | 'ar' }) {
  const parent = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parent.current,
    estimateSize: () => 118,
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
              <button type="button" className={`queue-card ${selected === q.id ? 'selected' : ''}`} onClick={() => onSelect(q.id)}>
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
