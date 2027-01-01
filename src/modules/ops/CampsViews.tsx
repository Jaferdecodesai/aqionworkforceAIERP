import { useMemo, useState } from 'react'
import { TRANSFER_REQUEST_GST, formatDubaiShort, receiptAfterRequest } from '../../config/demoClock'
import { attendanceEligible, campHeadcount, supervisorAlert } from '../../db/metrics'
import type { SeedSnapshot, TaskStatus } from '../../db/schema'
import { download } from '../../shell/download'
import { campName, formatCount, routeArrow, siteName } from '../../shell/format'
import { t } from '../../shell/i18n'
import { StatusPill } from '../../shell/StatusPill'
import type { QueueItem, SharedOpsProps } from './opsTypes'

const TRADES = ['Electrician', 'Mason', 'HVAC Technician', 'Steel Fixer', 'Plumber', 'Helper', 'Supervisor'] as const

export function CampsCanvas({
  rail,
  snap,
  selected,
  setSelected,
  locale,
}: Pick<SharedOpsProps, 'rail' | 'snap' | 'selected' | 'setSelected' | 'locale'>) {
  const [taskFilter, setTaskFilter] = useState<'All' | 'Pending / Blocked' | 'Finished' | 'In Progress'>('All')
  const campD = snap.camps.find((c) => c.id === 'CAMP-D')!
  const headsD = campHeadcount(snap.employees, 'CAMP-D')
  const alertD = supervisorAlert(campD, snap.employees, snap.settings.supervisor_ratio)
  const selectedCamp = snap.camps.find((c) => c.id === selected)
  const transfer = snap.transfers.find((tr) => tr.id === selected) ?? snap.transfers.find((tr) => tr.id === 'TR-1042') ?? snap.transfers[0]

  const tradeCountsBySite = useMemo(() => {
    const map = new Map<string, Record<string, number>>()
    for (const site of snap.sites) {
      map.set(site.id, Object.fromEntries(TRADES.map((tr) => [tr, 0])))
    }
    for (const emp of snap.employees) {
      if (!emp.site_id || !attendanceEligible(emp)) continue
      const counts = map.get(emp.site_id)
      if (counts) counts[emp.trade] = (counts[emp.trade] ?? 0) + 1
    }
    return map
  }, [snap.employees, snap.sites])

  if (rail === 'Camp & Bed Allocation') {
    const focusCamp = selectedCamp ?? (transfer && selected === transfer.id ? snap.camps.find((c) => c.id === transfer.from_camp_id) : campD) ?? campD
    const focusHeads = campHeadcount(snap.employees, focusCamp.id)
    const focusAlert = supervisorAlert(focusCamp, snap.employees, snap.settings.supervisor_ratio)
    const rooms = snap.rooms.filter((r) => r.camp_id === focusCamp.id).slice(0, 12)
    return (
      <>
        {selectedCamp && selectedCamp.id !== 'CAMP-D' ? (
          <div className="event">
            <strong>{focusCamp.name} · {focusCamp.emirate}</strong>
            <p>MoHRE Reg: <bdi dir="ltr">{focusCamp.mohre_reg_no}</bdi> · Occupancy: <bdi dir="ltr">{formatCount(focusHeads)}/{formatCount(focusCamp.capacity_beds)}</bdi> beds · Supervisors: <bdi dir="ltr">{focusCamp.supervisors_assigned}</bdi></p>
            <StatusPill status={t(locale, focusAlert ? 'Review' : 'Verified')} />
          </div>
        ) : null}
        <Timeline transfer={transfer} headsD={headsD} campD={campD} alertD={alertD} />
        <details open={Boolean(selectedCamp && selectedCamp.id !== 'CAMP-D')}>
          <summary>{t(locale, 'Room grid')} ({focusCamp.name})</summary>
          <div className="bed-grid">
            {rooms.map((r) => (
              <div key={r.id} className="bed-cell">
                <strong>{r.block} · Room {r.room_no}</strong>
                <div className="muted"><bdi dir="ltr">{r.occupied_beds}/{r.max_beds}</bdi> beds · <bdi dir="ltr">{(r.area_sqm / r.max_beds).toFixed(1)}</bdi> m²/bed</div>
              </div>
            ))}
          </div>
        </details>
      </>
    )
  }

  if (rail === 'Headcount Reports') {
    return (
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t(locale, 'Camp')}</th>
              <th>Emirate</th>
              <th className="num-cell">{t(locale, 'Headcount')}</th>
              <th className="num-cell">{t(locale, 'Supervisors')}</th>
              <th className="num-cell">{t(locale, 'Beds')}</th>
              <th>MR 122 Ratio</th>
            </tr>
          </thead>
          <tbody>
            {snap.camps.map((c) => {
              const heads = campHeadcount(snap.employees, c.id)
              const ratio = c.supervisors_assigned ? Math.round(heads / c.supervisors_assigned) : heads
              const breach = supervisorAlert(c, snap.employees, snap.settings.supervisor_ratio)
              return (
                <tr key={c.id} className={selected === c.id ? 'selected' : ''} onClick={() => setSelected(c.id)}>
                  <td>{c.name}</td>
                  <td>{c.emirate}</td>
                  <td className="num-cell"><bdi dir="ltr">{formatCount(heads)}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{c.supervisors_assigned}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{c.capacity_beds}</bdi></td>
                  <td><StatusPill status={`${ratio}:1 · ${breach ? 'Review' : 'Verified'}`} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  if (rail === 'Site Manpower Quotas') {
    return (
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t(locale, 'Site')}</th>
              <th className="num-cell">Assigned / Quota</th>
              <th className="num-cell">Elec</th>
              <th className="num-cell">Mason</th>
              <th className="num-cell">HVAC</th>
              <th className="num-cell">Steel</th>
              <th className="num-cell">Plumb</th>
              <th className="num-cell">Helper</th>
            </tr>
          </thead>
          <tbody>
            {snap.sites.map((s) => {
              const byTrade = tradeCountsBySite.get(s.id) ?? {}
              const assigned = Object.values(byTrade).reduce((acc, v) => acc + v, 0)
              const quotaTotal = Object.values(s.trade_quotas).reduce((acc, v) => acc + v, 0)
              return (
                <tr key={s.id} className={selected === s.id ? 'selected' : ''} onClick={() => setSelected(s.id)}>
                  <td><strong>{s.name}</strong><div className="muted">{s.client_name}</div></td>
                  <td className="num-cell"><bdi dir="ltr">{formatCount(assigned)} / {formatCount(quotaTotal)}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{byTrade.Electrician ?? 0}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{byTrade.Mason ?? 0}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{byTrade['HVAC Technician'] ?? 0}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{byTrade['Steel Fixer'] ?? 0}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{byTrade.Plumber ?? 0}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{byTrade.Helper ?? 0}</bdi></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  if (rail === 'Daily Work & Tasks') {
    const filtered = snap.tasks.filter((task) => taskFilter === 'All' || task.status === taskFilter)
    const pendingCount = snap.tasks.filter((task) => task.status === 'Pending / Blocked').length
    const finishedCount = snap.tasks.filter((task) => task.status === 'Finished').length
    const inProgressCount = snap.tasks.filter((task) => task.status === 'In Progress').length
    return (
      <>
        <div className="work-states">
          <button type="button" className={`chip ${taskFilter === 'All' ? 'active' : ''}`} onClick={() => setTaskFilter('All')}>{t(locale, 'All Tasks')} (<bdi dir="ltr">{snap.tasks.length}</bdi>)</button>
          <button type="button" className={`chip ${taskFilter === 'Pending / Blocked' ? 'active' : ''}`} onClick={() => setTaskFilter('Pending / Blocked')}>{t(locale, 'Major Pending / Blockers')} (<bdi dir="ltr">{pendingCount}</bdi>)</button>
          <button type="button" className={`chip ${taskFilter === 'Finished' ? 'active' : ''}`} onClick={() => setTaskFilter('Finished')}>{t(locale, 'Finished / Signed Off')} (<bdi dir="ltr">{finishedCount}</bdi>)</button>
          <button type="button" className={`chip ${taskFilter === 'In Progress' ? 'active' : ''}`} onClick={() => setTaskFilter('In Progress')}>{t(locale, 'In Progress')} (<bdi dir="ltr">{inProgressCount}</bdi>)</button>
        </div>
        {!filtered.length ? <p>{t(locale, 'No daily tasks for this date.')}</p> : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t(locale, 'Task')}</th>
                  <th>{t(locale, 'Site')}</th>
                  <th>{t(locale, 'Trade')}</th>
                  <th>Scope</th>
                  <th className="num-cell">Crew</th>
                  <th>Dates</th>
                  <th className="num-cell">{t(locale, 'Progress')}</th>
                  <th>{t(locale, 'Status')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((task) => (
                  <tr key={task.id} className={selected === task.id ? 'selected' : ''} onClick={() => setSelected(task.id)}>
                    <td><bdi dir="ltr">{task.task_code}</bdi></td>
                    <td>{siteName(snap.sites, task.site_id)}</td>
                    <td>{task.trade}</td>
                    <td>{task.scope}{task.blocker_note ? <div className="muted">{task.blocker_note}</div> : null}</td>
                    <td className="num-cell"><bdi dir="ltr">{task.crew_size}</bdi></td>
                    <td><bdi dir="ltr">{formatDubaiShort(task.start_date)} → {formatDubaiShort(task.target_date)}</bdi></td>
                    <td className="num-cell"><bdi dir="ltr">{task.progress_pct}%</bdi></td>
                    <td><StatusPill status={task.status === 'Finished' ? 'Verified' : task.status === 'Pending / Blocked' ? 'Blocked' : 'Review'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </>
    )
  }

  if (rail === 'PDPL Geofence Evidence') {
    return (
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>{t(locale, 'Ping')}</th><th>{t(locale, 'Worker')}</th><th>{t(locale, 'Site')}</th><th>GPS (PDPL Shift-Locked)</th><th className="num-cell">{t(locale, 'Distance')}</th><th>{t(locale, 'Status')}</th></tr></thead>
          <tbody>
            {snap.pings.map((p) => (
              <tr key={p.id} className={selected === p.id ? 'selected' : ''} onClick={() => setSelected(p.id)}>
                <td className="ltr"><bdi dir="ltr">{p.id}</bdi></td>
                <td><bdi dir="ltr">{p.employee_id}</bdi></td>
                <td>{siteName(snap.sites, p.site_id)}</td>
                <td><bdi dir="ltr">{p.lat.toFixed(4)}° N, {p.lng.toFixed(4)}° E</bdi></td>
                <td className="num-cell"><bdi dir="ltr">{p.distance_m} m</bdi></td>
                <td><StatusPill status={t(locale, p.status)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  return <Timeline transfer={transfer} headsD={headsD} campD={campD} alertD={alertD} />
}

function Timeline({ transfer, headsD, campD, alertD }: { transfer?: SeedSnapshot['transfers'][number]; headsD: number; campD: SeedSnapshot['camps'][number]; alertD: boolean }) {
  return (
    <>
      <div className="timeline"><span className="muted">09:12<br />GST</span><span className="dot" /><article className="event"><strong>Location Ping (Verified)</strong><p>Downtown Site Access · Coordinates: <bdi dir="ltr">24.3412° N, 54.4981° E</bdi> · In geofence (14m) · Shift check-in verified</p></article></div>
      <div className="timeline"><span className="muted">10:14<br />GST</span><span className="dot" /><article className="event"><strong>Bed Capacity Audit (Verified)</strong><p>Block C · Room 104 · Area: 3.8 m²/bed · 4/4 Beds occupied · density compliant</p></article></div>
      <div className="timeline"><span className="muted">11:30<br />GST</span><span className={`dot ${transfer?.status === 'Approved' ? '' : 'amber'}`} /><article className="event"><strong>{transfer?.status === 'Approved' ? 'Transfer Request (Approved)' : 'Transfer Request (Needs Review)'}</strong><div className="arabic-bubble"><div className="arabic" dir="rtl">{transfer?.message_ar}</div><div className="gloss" dir="ltr">EN: {transfer?.gloss_en}</div></div><p className="muted">Requested by Amal Al-Mansoori (<bdi dir="ltr">{transfer?.employee_id ?? 'EMP-1042'}</bdi>) · PDPL Notice signed · Arabic copy pending native review.</p>{transfer?.status === 'Approved' && <p data-testid="gst-receipt">GST receipt {transfer.receipt_at ?? receiptAfterRequest(transfer.requested_at ?? TRANSFER_REQUEST_GST)} · 31 Dec 2026 · MoHRE flag raised</p>}</article></div>
      <div className="timeline"><span className="muted">12:05<br />GST</span><span className={`dot ${alertD ? 'amber' : ''}`} /><article className="event alert"><strong>Compliance Alert</strong><p>{alertD ? `Supervisor Ratio: ${headsD} Residents : ${campD.supervisors_assigned} Supervisors (${campD.supervisors_assigned ? Math.round(headsD / campD.supervisors_assigned) : 0}:1) exceeds statutory 200:1. Recommendation: Assign 3rd Supervisor.` : `Supervisor Ratio: ${headsD} Residents : ${campD.supervisors_assigned} Supervisors (${campD.supervisors_assigned ? Math.round(headsD / campD.supervisors_assigned) : 0}:1) is within the 200:1 review line.`}</p><StatusPill status={alertD ? 'Review' : 'Verified'} /></article></div>
    </>
  )
}

export function CampsInspector({
  rail,
  snap,
  current,
  actor,
  repo,
  act,
  locale,
}: Pick<SharedOpsProps, 'rail' | 'snap' | 'actor' | 'repo' | 'act' | 'locale'> & { current?: QueueItem }) {
  const [reassignEmpId, setReassignEmpId] = useState('EMP-0001')
  const [reassignSiteId, setReassignSiteId] = useState(snap.sites[1]?.id ?? 'SITE-02')

  if (rail === 'Daily Work & Tasks') {
    const task = snap.tasks.find((item) => item.id === current?.id) ?? snap.tasks[0]
    if (!task) return <p>{t(locale, 'No daily tasks for this date.')}</p>
    const moveStatus = (next: TaskStatus, escalate = false) => act(async () => {
      await repo.updateTaskStatus(actor, task.id, next, escalate)
    })
    return (
      <>
        <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><StatusPill status={task.status === 'Finished' ? 'Verified' : task.status === 'Pending / Blocked' ? 'Blocked' : 'Review'} /></div>
        <div className="subject">
          <div>
            <strong><bdi dir="ltr">{task.task_code}</bdi> · {task.trade}</strong>
            <div className="muted">{siteName(snap.sites, task.site_id)} · Crew <bdi dir="ltr">{task.crew_size}</bdi></div>
            <div className="muted">{task.scope}</div>
          </div>
        </div>
        <div className="event">
          <strong>Work Order Status</strong>
          <p>Progress: <bdi dir="ltr">{task.progress_pct}%</bdi> · Status: {task.status}</p>
          {task.blocker_note && <p>Blocker: {task.blocker_note}</p>}
          {task.completed_at_gst && <p>Signed off: <bdi dir="ltr">{task.completed_at_gst}</bdi></p>}
          {task.escalated && <p>Escalated to Review Queue</p>}
        </div>
        <div className="inspector-footer">
          <button type="button" className="cta" disabled={task.status === 'Finished'} onClick={() => moveStatus('Finished')}>{t(locale, 'Mark Finished')}</button>
          <button type="button" className="secondary" disabled={task.escalated} onClick={() => moveStatus('Pending / Blocked', true)}>{task.escalated ? 'Escalated to Review Queue' : t(locale, 'Escalate Blocker')}</button>
        </div>
      </>
    )
  }

  if (rail === 'Site Manpower Quotas') {
    const site = snap.sites.find((s) => s.id === current?.id) ?? snap.sites[0]!
    const assignedCount = snap.employees.filter((e) => e.site_id === site.id && attendanceEligible(e)).length
    return (
      <>
        <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><StatusPill status={t(locale, 'Verified')} /></div>
        <div className="subject">
          <div>
            <strong>{site.name}</strong>
            <div className="muted">{site.client_name} · <bdi dir="ltr">{formatCount(assignedCount)}</bdi> assigned crew</div>
          </div>
        </div>
        <div className="dsr-form">
          <label>Worker ID to Reassign
            <select value={reassignEmpId} onChange={(e) => setReassignEmpId(e.target.value)}>
              {snap.employees.slice(0, 40).map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.id} · {emp.name_en} ({emp.trade})</option>
              ))}
            </select>
          </label>
          <label>Target Worksite
            <select value={reassignSiteId} onChange={(e) => setReassignSiteId(e.target.value)}>
              {snap.sites.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="inspector-footer">
          <button type="button" className="cta" onClick={() => act(async () => { await repo.reassignWorkerSite(actor, reassignEmpId, reassignSiteId) })}>{t(locale, 'Reassign Site')}</button>
        </div>
      </>
    )
  }

  const transfer = snap.transfers.find((tr) => tr.id === (current?.id ?? 'TR-1042')) ?? snap.transfers.find((tr) => tr.id === 'TR-1042')!
  const emp = snap.employees.find((e) => e.id === transfer.employee_id)
  return (
    <>
      <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><span className="status-pill status-review"><i />{transfer.status === 'Pending' ? t(locale, 'PENDING TRANSFER') : t(locale, 'TRANSFER APPROVED')}</span></div>
      <div className="subject"><span className="avatar-sm">{(emp?.name_en ?? 'AA').split(' ').map((p) => p[0]).join('').slice(0, 2)}</span><div><strong>{emp?.name_en}</strong><div className="muted ltr"><bdi dir="ltr">{transfer.employee_id}</bdi> · {emp?.trade}</div><div className="muted ltr">MoHRE ID: <bdi dir="ltr">{emp?.mohre_person_id}</bdi></div></div></div>
      <div className="route-card"><span>{campName(snap.camps, transfer.from_camp_id)}</span><span aria-hidden="true">{routeArrow(locale)}</span><span>{campName(snap.camps, transfer.to_camp_id)}<br /><span className="muted">Block A · Room 104 · {transfer.to_bed}</span></span></div>
      <div className="checkline">✓ Bed Density: 3.8 m²/bed (Compliant)</div>
      <div className="checkline">✓ Room Capacity: 3/4 Occupied (Available)</div>
      <div className="checkline">{transfer.mohre_sync_flag ? '✓' : '●'} MoHRE Accommodation Registry Update</div>
      {transfer.status === 'Approved' && <p data-testid="mohre-flag">MoHRE flag raised · GST receipt {transfer.receipt_at ?? receiptAfterRequest(transfer.requested_at ?? TRANSFER_REQUEST_GST)} · 31 Dec 2026</p>}
      <div className="event"><strong>{t(locale, 'Audit Trail')}</strong><p>Initiated by: Site Manager (Downtown Facade)</p><p>Timestamp: 11:30:14 GST · 31 Dec 2026</p><p>Reason: {transfer.reason}</p></div>
      <p className="muted">Updates bed inventory and flags MoHRE registry sync. No live MoHRE integration.</p>
      <div className="inspector-footer">
        <button type="button" className="secondary" data-testid="assign-supervisor" onClick={() => act(async () => { await repo.assignSupervisor(actor, 'CAMP-D', 3) })}>{t(locale, 'Assign 3rd supervisor')}</button>
        <button type="button" className="cta" data-testid="approve-transfer" disabled={transfer.status !== 'Pending'} onClick={() => act(async () => { await repo.approveTransfer(actor, transfer.id) })}>{transfer.status === 'Pending' ? t(locale, 'Approve & Update MoHRE →') : t(locale, 'Transfer approved')}</button>
        {transfer.status !== 'Pending' && <p className="action-reason">{t(locale, 'Transfer already approved')}</p>}
        <button type="button" className="secondary">{t(locale, 'Defer to HR / Request Info')}</button>
        <button type="button" className="secondary" onClick={() => act(async () => {
          const { buildCampHeadcountPdf } = await import('../../engines/pdfExporter')
          const pdf = await buildCampHeadcountPdf(snap.camps.map((c) => ({ camp: c.name, headcount: campHeadcount(snap.employees, c.id), supervisors: c.supervisors_assigned })))
          download(pdf, 'camp-headcount-SAMPLE.pdf')
        })}>{t(locale, 'Export camp headcount PDF')}</button>
      </div>
    </>
  )
}
