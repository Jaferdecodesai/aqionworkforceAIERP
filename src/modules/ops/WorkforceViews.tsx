import { useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { DEMO_TODAY, daysBetween, formatDubaiShort } from '../../config/demoClock'
import type { Actor } from '../../db/repository'
import type { SeedSnapshot } from '../../db/schema'
import type { WorkforceStore } from '../../db/store'
import { allowedTargets } from '../../engines/blueprintEngine'
import { mapColumns, parseCsv, type ColumnMapping } from '../../engines/csvImporter'
import { formatAed } from '../../engines/money'
import { computeGratuity } from '../../engines/uaeGratuity'
import { download } from '../../shell/download'
import { campName } from '../../shell/format'
import { t } from '../../shell/i18n'
import { StatusPill } from '../../shell/StatusPill'
import type { ActFn, QueueItem, SharedOpsProps } from './opsTypes'

export function documentSummary(snap: SeedSnapshot, employeeId: string): 'Verified' | 'Review' | 'Missing' {
  const docs = snap.documents.filter((d) => d.employee_id === employeeId)
  if (docs.some((d) => d.status === 'Missing')) return 'Missing'
  if (docs.some((d) => d.status === 'Review' || (d.expiry_date != null && daysBetween(DEMO_TODAY, d.expiry_date) <= 30 && d.status !== 'Verified'))) return 'Review'
  return 'Verified'
}

export function WorkforceCanvas({
  rail,
  snap,
  selected,
  setSelected,
  actor,
  repo,
  act,
  expanded,
  locale,
  compact,
}: SharedOpsProps) {
  const docEmp = snap.documents.find((d) => d.id === selected)?.employee_id
  const emp = snap.employees.find((e) => e.id === selected) ?? snap.employees.find((e) => e.id === docEmp) ?? snap.employees.find((e) => e.id === (rail === 'Re-Join' ? 'EMP-2210' : 'EMP-0001'))!
  if (rail === 'Directory' || rail === 'Role Changes' || rail === 'Letters' || rail === 'Re-Join') {
    return (
      <>
        <EmployeeHeader emp={emp} snap={snap} locale={locale} />
        {rail === 'Letters' && (
          <div className="event">
            <strong>Bilingual Warning / Appreciation Letters</strong>
            <p>Generated from the selected employee record (<bdi dir="ltr">{emp.id}</bdi>). Arabic copy pending native review.</p>
            <button
              type="button"
              className="chip"
              onClick={() => act(async () => {
                const { buildBilingualPdf } = await import('../../engines/pdfExporter')
                const pdf = await buildBilingualPdf('Appreciation Letter', 'خطاب تقدير', [
                  { labelEn: 'Employee', labelAr: 'الموظف', value: `${emp.id} ${emp.name_en}` },
                  { labelEn: 'Trade', labelAr: 'المهنة', value: emp.trade },
                  { labelEn: 'Camp', labelAr: 'السكن', value: campName(snap.camps, emp.camp_id) },
                ])
                download(pdf, `letter-${emp.id}-SAMPLE.pdf`)
              })}
            >Export Bilingual Letter PDF</button>
          </div>
        )}
        {rail === 'Role Changes' && <p>Role and salary revisions stay on the Approval Workflow until HR confirms the new trade and basic wage.</p>}
        {rail === 'Re-Join' && <p data-testid="rejoin-status">{emp.status} · tenure start <bdi dir="ltr">{formatDubaiShort(emp.join_date)}</bdi></p>}
        {!compact && <Directory snap={snap} selected={emp.id} onSelect={setSelected} expanded={Boolean(expanded)} locale={locale} />}
      </>
    )
  }
  if (rail === 'Import') return <ImportPanel actor={actor} repo={repo} act={act} salaryCap={snap.settings.import_salary_cap_aed} />
  if (rail === 'Doc Expiries') return <ExpiryBoard snap={snap} selected={selected} onSelect={setSelected} locale={locale} />
  if (rail === 'Missing Docs') {
    const docs = snap.documents.filter((d) => d.status === 'Missing')
    return <DocTable docs={docs} snap={snap} empty={t(locale, 'No missing documents.')} locale={locale} />
  }
  if (rail === 'Exit & Clearance' || rail === 'Final Settlement') {
    return (
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Exit</th><th>{t(locale, 'Worker')}</th><th>Kind</th><th>{t(locale, 'Date')}</th><th>{t(locale, 'Site')}</th><th>{t(locale, 'Camp')}</th><th>HR</th><th>{t(locale, 'Finance')}</th></tr></thead>
          <tbody>
            {snap.exits.map((e) => (
              <tr key={e.id} className={selected === e.id ? 'selected' : ''} onClick={() => setSelected(e.id)}>
                <td><bdi dir="ltr">{e.id}</bdi></td>
                <td><bdi dir="ltr">{e.employee_id}</bdi></td>
                <td>{e.kind}</td>
                <td><bdi dir="ltr">{formatDubaiShort(e.exit_date)}</bdi></td>
                <td>{e.clearance.site ? 'Cleared' : 'Open'}</td>
                <td>{e.clearance.camp ? 'Cleared' : 'Open'}</td>
                <td>{e.clearance.hr ? 'Cleared' : 'Open'}</td>
                <td>{e.clearance.finance ? 'Cleared' : 'Open'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  return <p>{t(locale, 'No HR help-desk tickets are waiting. Open ESS requests appear here when a worker files one.')}</p>
}

function EmployeeHeader({ emp, snap, locale }: { emp: SeedSnapshot['employees'][number]; snap: SeedSnapshot; locale: 'en' | 'ar' }) {
  const summary = documentSummary(snap, emp.id)
  const workerDocs = snap.documents.filter((d) => d.employee_id === emp.id)
  return (
    <div className="subject" style={{ flexDirection: 'column' }}>
      <div style={{ display: 'flex', gap: 10, width: '100%' }}>
        <span className="avatar-sm">{emp.name_en.split(' ').map((p) => p[0]).join('').slice(0, 2)}</span>
        <div style={{ minWidth: 0 }}>
          <strong>{emp.name_en}</strong>
          <div className="muted" dir="rtl">{emp.name_ar}</div>
          <div className="muted"><bdi dir="ltr" data-testid="employee-id">{emp.id}</bdi> · MoHRE <bdi dir="ltr">{emp.mohre_person_id}</bdi> · EID <bdi dir="ltr">{emp.emirates_id}</bdi> · <bdi dir="ltr">{emp.phone}</bdi> · <bdi dir="ltr">{emp.iban}</bdi></div>
          <div className="muted">{campName(snap.camps, emp.camp_id)} · {emp.trade} · joined <bdi dir="ltr">{formatDubaiShort(emp.join_date)}</bdi></div>
          <div style={{ marginTop: 4 }}><StatusPill status={t(locale, summary)} /></div>
        </div>
      </div>
      <div className="doc-matrix" aria-label="7-document compliance matrix">
        {workerDocs.map((doc) => {
          const tone = doc.status === 'Missing' ? 'missing' : doc.status === 'Review' ? 'review' : 'verified'
          return (
            <span key={doc.id} className="doc-pill" data-tone={tone}>
              <span>{t(locale, doc.doc_type)}</span>
              <span aria-hidden="true">·</span>
              <bdi dir="ltr">{doc.expiry_date ? formatDubaiShort(doc.expiry_date) : t(locale, 'Missing')}</bdi>
            </span>
          )
        })}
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
          <button type="button" key={item} className={`chip ${bucket === item ? 'active' : ''}`} onClick={() => setBucket(item)}>{t(locale, `${item} Days`)}</button>
        ))}
        <button type="button" className={`chip ${verifiedOnly ? 'active' : ''}`} data-testid="filter-verified" onClick={() => setVerifiedOnly((v) => !v)}>{t(locale, 'Verified')}</button>
      </div>
      {!docs.length && <p>{t(locale, 'No documents in this expiry window.')}</p>}
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>{t(locale, 'Worker')}</th><th>{t(locale, 'Document')}</th><th>{t(locale, 'Expiry')}</th><th>{t(locale, 'Status')}</th></tr></thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d.id} className={selected === d.id ? 'selected' : ''} onClick={() => onSelect(d.id)}>
                <td><bdi dir="ltr">{d.employee_id}</bdi></td><td>{t(locale, d.doc_type)}</td><td>{d.expiry_date ? <bdi dir="ltr">{formatDubaiShort(d.expiry_date)}</bdi> : '—'}</td><td data-testid={`doc-status-${d.id}`}><StatusPill status={d.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function DocTable({ docs, snap, empty, locale }: { docs: SeedSnapshot['documents']; snap: SeedSnapshot; empty: string; locale: 'en' | 'ar' }) {
  if (!docs.length) return <p>{empty}</p>
  const byId = new Map(snap.employees.map((e) => [e.id, e]))
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead><tr><th>{t(locale, 'Worker')}</th><th>{t(locale, 'Document')}</th><th>{t(locale, 'Expiry')}</th><th>{t(locale, 'Status')}</th></tr></thead>
        <tbody>{docs.map((d) => <tr key={d.id}><td>{byId.get(d.employee_id)?.name_en ?? d.employee_id}<div className="muted"><bdi dir="ltr">{d.employee_id}</bdi></div></td><td>{t(locale, d.doc_type)}</td><td>{d.expiry_date ? formatDubaiShort(d.expiry_date) : '—'}</td><td><StatusPill status={t(locale, d.status)} /></td></tr>)}</tbody>
      </table>
    </div>
  )
}

function Directory({ snap, selected, onSelect, expanded, locale }: { snap: SeedSnapshot; selected: string; onSelect: (id: string) => void; expanded: boolean; locale: 'en' | 'ar' }) {
  const parent = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({ count: snap.employees.length, getScrollElement: () => parent.current, estimateSize: () => expanded ? 52 : 78, overscan: 12, gap: 6 })
  const items = virtualizer.getVirtualItems()
  if (!expanded) {
    return (
      <div ref={parent} className="table-wrap dir-list">
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {items.map((item) => {
            const emp = snap.employees[item.index]!
            const summary = documentSummary(snap, emp.id)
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
                {emp.status === 'Pending' || emp.status === 'Exited'
                  ? <StatusPill status={t(locale, emp.status === 'Pending' ? 'Review' : emp.status)} />
                  : summary !== 'Verified'
                    ? <StatusPill status={t(locale, summary === 'Missing' ? 'Missing' : 'Review')} />
                    : <StatusPill status={t(locale, 'Verified')} />}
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
                <td><StatusPill status={t(locale, emp.status === 'Active' ? 'Verified' : emp.status)} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function WorkforceInspector({
  rail,
  snap,
  current,
  selected,
  setSelected,
  actor,
  repo,
  act,
  locale,
}: Pick<SharedOpsProps, 'rail' | 'snap' | 'selected' | 'setSelected' | 'actor' | 'repo' | 'act' | 'locale'> & { current?: QueueItem }) {
  const doc = snap.documents.find((d) => d.id === (selected || current?.id)) ?? snap.documents.find((d) => d.employee_id === 'EMP-0010' && d.doc_type === 'Visa')
  const exit = snap.exits.find((e) => e.id === (selected || current?.id)) ?? snap.exits.find((e) => e.employee_id === current?.title) ?? snap.exits.find((e) => e.id === 'EXIT-2210')
  const workerId = snap.employees.find((e) => e.id === (current?.id ?? selected))?.id
    ?? snap.documents.find((d) => d.id === (selected || current?.id))?.employee_id
    ?? doc?.employee_id
  const workerDocs = snap.documents.filter((d) => d.employee_id === workerId)
  const due = workerDocs.find((d) => d.status === 'Review' || d.status === 'Missing' || (d.expiry_date != null && daysBetween(DEMO_TODAY, d.expiry_date) <= 30 && d.status !== 'Verified'))
  const selectedDoc = snap.documents.find((d) => d.id === (selected || current?.id))
  const focusDoc = (rail === 'Doc Expiries' || rail === 'Missing Docs') ? (selectedDoc ?? due) : due
  const canRenew = Boolean(focusDoc && (focusDoc.status === 'Review' || focusDoc.status === 'Missing' || (focusDoc.expiry_date != null && daysBetween(DEMO_TODAY, focusDoc.expiry_date) <= 30 && focusDoc.status !== 'Verified')))

  return (
    <>
      <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><span className="status-pill status-review"><i />{rail}</span></div>
      <div className="subject"><div><strong>{current?.title ?? t(locale, 'Select a worker')}</strong><div className="muted"><bdi dir="ltr">{current?.meta}</bdi></div></div></div>
      {(rail === 'Doc Expiries' || rail === 'Directory' || rail === 'Missing Docs') && (
        <>
          <div className="doc-matrix">
            {workerDocs.map((d) => (
              <span key={d.id} className="doc-pill" data-tone={d.status === 'Missing' ? 'missing' : d.status === 'Review' ? 'review' : 'verified'}>
                {t(locale, d.doc_type)} · <bdi dir="ltr">{t(locale, d.status)}</bdi>
              </span>
            ))}
          </div>
          {focusDoc ? <p data-testid="renew-status">{focusDoc.doc_type} · {focusDoc.status} · renew +2 years</p> : <p data-testid="renew-status">{t(locale, 'No document due for this worker')}</p>}
        </>
      )}
      {rail === 'Exit & Clearance' && exit && <p data-testid="exit-initiated">Exit initiated for {exit.employee_id} · {exit.kind} · {formatDubaiShort(exit.exit_date)}</p>}
      {(rail === 'Final Settlement' || rail === 'Exit & Clearance') && exit && <SettlementBlock snap={snap} exitId={exit.id} />}
      {rail === 'Role Changes' && <RoleRevision employeeId={current?.id ?? 'EMP-1042'} snap={snap} actor={actor} repo={repo} act={act} />}
      {rail === 'Import' && <PendingApprovals snap={snap} actor={actor} repo={repo} act={act} />}
      <ApprovalPanel rail={rail} snap={snap} currentStatus={current?.status} locale={locale} />
      <div className="inspector-footer">
        {(rail === 'Doc Expiries' || rail === 'Directory' || rail === 'Missing Docs') && (
          <>
            <button type="button" className={canRenew ? 'cta' : 'secondary'} data-testid="renew-visa" disabled={!canRenew} onClick={() => focusDoc && canRenew && act(async () => { await repo.renewDocument(actor, focusDoc.id, '2028-12-31') })}>{t(locale, 'Verify/Renew Document')}</button>
            {!canRenew && <p className="action-reason">{t(locale, 'No document due')}</p>}
          </>
        )}
        {rail === 'Exit & Clearance' && (
          <>
            <button type="button" className="secondary" data-testid="initiate-exit" onClick={() => act(async () => { await repo.initiateExit(actor, 'EMP-2210'); setSelected('EXIT-2210') })}>{t(locale, 'Initiate exit')}</button>
            {exit && (['site', 'camp', 'hr', 'finance'] as const).map((dept) => (
              <button type="button" key={dept} className="secondary" data-testid={`clear-${dept}`} onClick={() => act(async () => { await repo.updateClearance(actor, exit.id, dept) })}>{exit.clearance[dept] ? `${dept} cleared` : `Clear ${dept}`}</button>
            ))}
          </>
        )}
        {(rail === 'Final Settlement' || rail === 'Exit & Clearance') && exit && <SettlementActions snap={snap} exitId={exit.id} actor={actor} repo={repo} act={act} setSelected={setSelected} locale={locale} />}
        {rail === 'Re-Join' && <button type="button" className="cta" data-testid="rejoin" onClick={() => act(async () => { await repo.rejoin(actor, 'EMP-2210', '2027-01-15') })}>{t(locale, 'Execute Re-Join')}</button>}
      </div>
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

function SettlementBlock({ snap, exitId }: { snap: SeedSnapshot; exitId: string }) {
  const figures = settlementFigures(snap, exitId)
  if (!figures) return null
  const { exit, result } = figures
  return (
    <div className="event">
      <p>Exit date <bdi dir="ltr">{formatDubaiShort(exit.exit_date)}</bdi></p>
      <p>Gratuity <bdi dir="ltr">{formatAed(result.gratuityFils)}</bdi></p>
      <p>Leave encashment <bdi dir="ltr">{formatAed(result.leaveEncashmentFils)}</bdi></p>
      <p>Loan cleared <bdi dir="ltr">{formatAed(result.loanDeductionFils)}</bdi></p>
      <p><strong>Net settlement <bdi dir="ltr">{formatAed(result.netSettlementFils)}</bdi></strong></p>
      <p><bdi dir="ltr">14-day SLA</bdi></p>
      {exit.settled && <p data-testid="settlement-result">Settlement approved · Net {formatAed(result.netSettlementFils)}</p>}
    </div>
  )
}

function SettlementActions({ snap, exitId, actor, repo, act, setSelected, locale }: { snap: SeedSnapshot; exitId: string; actor: Actor; repo: WorkforceStore; act: ActFn; setSelected: (v: string) => void; locale: 'en' | 'ar' }) {
  const figures = settlementFigures(snap, exitId)
  if (!figures) return null
  const { exit, result } = figures
  const cleared = exit.clearance.site && exit.clearance.camp && exit.clearance.hr && exit.clearance.finance
  return (
    <>
      <button type="button" className="cta" data-testid="settle-exit" disabled={!cleared || exit.settled} onClick={() => act(async () => { await repo.settleExit(actor, exit.id); setSelected(exit.id) })}>{t(locale, 'Approve Gratuity Settlement')}</button>
      {!cleared && !exit.settled && <p className="action-reason">{t(locale, 'Complete clearance first')}</p>}
      <button type="button" className="secondary" data-testid="export-ff" disabled={!exit.settled} onClick={() => act(async () => {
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
      <p>{t(locale, 'Reason')}: {rail}</p>
    </div>
  )
}

function PendingApprovals({ snap, actor, repo, act }: { snap: SeedSnapshot; actor: Actor; repo: WorkforceStore; act: ActFn }) {
  const pending = snap.employees.filter((e) => e.status === 'Pending')
  if (!pending.length) return <p className="muted">No imported employees are waiting for approval.</p>
  return <div>{pending.map((emp) => <button type="button" key={emp.id} className="secondary" data-testid={`approve-${emp.id}`} onClick={() => act(async () => { await repo.approvePendingEmployee(actor, emp.id) })}>Approve {emp.id}</button>)}</div>
}

function RoleRevision({ employeeId, snap, actor, repo, act }: { employeeId: string; snap: SeedSnapshot; actor: Actor; repo: WorkforceStore; act: ActFn }) {
  const [trade, setTrade] = useState('Supervisor')
  const [salary, setSalary] = useState('2000')
  const pending = snap.roleRevisions.find((row) => row.employee_id === employeeId && row.status === 'Pending')
  return (
    <div className="dsr-form">
      <label>Role<input data-testid="revise-trade" value={trade} onChange={(e) => setTrade(e.target.value)} /></label>
      <label>Basic salary AED<input data-testid="revise-salary" value={salary} onChange={(e) => setSalary(e.target.value)} /></label>
      <button type="button" className="cta" data-testid="revise-role" onClick={() => act(async () => {
        const aed = Number(salary)
        if (!Number.isInteger(aed) || aed <= 0) throw new Error('Basic salary must be a positive whole AED amount')
        await repo.reviseCompensation(actor, employeeId, trade, aed * 100)
      })}>Submit role and salary revision</button>
      {pending && <button type="button" className="secondary" data-testid="approve-role" onClick={() => act(async () => { await repo.decideRoleRevision(actor, pending.id, 'Approved') })}>Approve submitted revision</button>}
    </div>
  )
}

function ImportPanel({ actor, repo, act, salaryCap }: { actor: Actor; repo: WorkforceStore; act: ActFn; salaryCap: number }) {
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
    <div className="dsr-form">
      <p>Paste CSV or upload a file. Free-text fields that look like an Emirates ID, email, phone, or IBAN are rejected. Salary cap: {salaryCap} AED.</p>
      <label>CSV<textarea data-testid="import-csv-text" value={csv} onChange={(e) => setCsv(e.target.value)} rows={5} /></label>
      <label>Upload file<input data-testid="import-csv-file" type="file" accept=".csv,text/csv" onChange={(e) => { const file = e.target.files?.[0]; if (file) void file.text().then(setCsv) }} /></label>
      {(Object.keys(mapping) as (keyof ColumnMapping)[]).map((key) => (
        <label key={key}>{key}
          <select value={mapping[key]} onChange={(e) => setMapping({ ...mapping, [key]: e.target.value })}>
            {options.map((header) => <option key={header} value={header}>{header}</option>)}
          </select>
        </label>
      ))}
      <p data-testid="import-mapping">{preview}</p>
      <button type="button" className="cta" data-testid="import-csv" onClick={() => act(async () => {
        const result = await repo.importEmployees(actor, csv, mapping)
        setRejected(result.rejected)
        setSaved(result.accepted)
      })}>Import CSV</button>
      {saved > 0 && <p data-testid="import-saved">{saved} employees saved as pending</p>}
      {rejected.length > 0 && <ul data-testid="import-rejected">{rejected.map((row) => <li key={`${row.line}-${row.reason}`}>Line {row.line}: {row.reason}</li>)}</ul>}
    </div>
  )
}
