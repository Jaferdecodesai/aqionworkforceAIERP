import { useState } from 'react'
import { DEMO_TODAY, formatDubaiShort } from '../../config/demoClock'
import { musterRoll } from '../../db/metrics'
import { download } from '../../shell/download'
import { formatCount, siteName } from '../../shell/format'
import { t } from '../../shell/i18n'
import { enqueueOffline } from '../../shell/offlineQueue'
import { StatusPill } from '../../shell/StatusPill'
import type { QueueItem, SharedOpsProps } from './opsTypes'

export function AttendanceCanvas({
  rail,
  snap,
  selected,
  setSelected,
  actor,
  repo,
  act,
  locale,
}: Pick<SharedOpsProps, 'rail' | 'snap' | 'selected' | 'setSelected' | 'actor' | 'repo' | 'act' | 'locale'>) {
  const rows = musterRoll(snap)
  if (rail === 'Daily Muster Roll') {
    const presentTotal = rows.reduce((sum, row) => sum + row.present, 0)
    const assignedTotal = rows.reduce((sum, row) => sum + row.assigned, 0)
    const otTotal = rows.reduce((sum, row) => sum + row.otHours, 0)
    const selectedRow = rows.find((r) => r.site.id === selected) ?? rows[0]!
    return (
      <>
        <p className="muted" data-testid="muster-total">
          Assigned <bdi dir="ltr">{formatCount(assignedTotal)}</bdi> · Site present <bdi dir="ltr">{formatCount(presentTotal)}</bdi> · timesheets <bdi dir="ltr">{formatCount(presentTotal)}</bdi> · OT <bdi dir="ltr">{formatCount(otTotal)}h</bdi> · KPI <bdi dir="ltr">{formatCount(snap.attendancePresentToday)}</bdi>
        </p>
        <div className="muster-actions">
          <button
            type="button"
            className="chip active"
            data-testid="confirm-site-shift"
            onClick={() => act(async () => {
              if (!navigator.onLine) {
                enqueueOffline({ kind: 'muster', payload: { siteId: selectedRow.site.id, date: DEMO_TODAY } })
                window.dispatchEvent(new Event('aqion-offline'))
                return
              }
              await repo.confirmSiteMuster(actor, {
                siteId: selectedRow.site.id,
                date: DEMO_TODAY,
                halfDay: selectedRow.halfDay,
                otHours: selectedRow.otHours,
              })
            })}
          >
            {selectedRow.confirmed ? `${t(locale, 'Shift Confirmed')} · ${selectedRow.site.name}` : `${t(locale, 'Confirm Site Shift')} · ${selectedRow.site.name}`}
          </button>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t(locale, 'Site')}</th>
                <th className="num-cell">Assigned</th>
                <th className="num-cell">{t(locale, 'Present')}</th>
                <th className="num-cell">{t(locale, 'Absent')}</th>
                <th className="num-cell">{t(locale, 'Half-Day')}</th>
                <th className="num-cell">{t(locale, 'OT')}</th>
                <th className="num-cell">{t(locale, 'Timesheets')}</th>
                <th>{t(locale, 'Status')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.site.id} className={selectedRow.site.id === row.site.id ? 'selected' : ''} onClick={() => setSelected(row.site.id)}>
                  <td>{row.site.name}</td>
                  <td className="num-cell"><bdi dir="ltr">{formatCount(row.assigned)}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{formatCount(row.present)}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{formatCount(row.absent)}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{formatCount(row.halfDay)}</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{formatCount(row.otHours)} h</bdi></td>
                  <td className="num-cell"><bdi dir="ltr">{formatCount(row.timesheets)}</bdi></td>
                  <td><StatusPill status={row.confirmed ? t(locale, 'Verified') : t(locale, 'Review')} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )
  }

  if (rail === 'Daily Site Report') {
    return <DailySiteReportPanel snap={snap} rows={rows} actor={actor} repo={repo} act={act} locale={locale} />
  }

  if (rail === 'Individual Timesheets') {
    const tsRows = snap.timesheets.filter((row) => row.employee_id === 'EMP-1042')
    return (
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>{t(locale, 'Date')}</th><th>{t(locale, 'Regular')}</th><th>{t(locale, 'Day OT')}</th><th>{t(locale, 'Night OT')}</th><th>{t(locale, 'Rest OT')}</th></tr></thead>
          <tbody>{tsRows.map((row) => <tr key={row.id}><td><bdi dir="ltr">{formatDubaiShort(row.work_date)}</bdi></td><td className="num-cell">{row.reg_hrs}</td><td className="num-cell">{row.ot_day_hrs}</td><td className="num-cell">{row.ot_night_hrs}</td><td className="num-cell">{row.ot_rest_hrs}</td></tr>)}</tbody>
        </table>
      </div>
    )
  }

  if (rail === 'OT & 144h Cap Monitor') {
    return <p>Three seeded workers sit over the 144-hour rolling 21-day cap. Daily overtime is capped at <bdi dir="ltr">{snap.settings.ot_daily_cap_hours}</bdi> hours.</p>
  }

  if (rail === 'Leave Management') {
    const leaves = snap.ess.filter((e) => e.type === 'Leave')
    if (!leaves.length) return <p>{t(locale, 'No leave requests for this period.')}</p>
    return (
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>{t(locale, 'Request')}</th><th>{t(locale, 'Worker')}</th><th>{t(locale, 'Status')}</th><th>Note</th></tr></thead>
          <tbody>{leaves.map((e) => <tr key={e.id} className={selected === e.id ? 'selected' : ''} onClick={() => setSelected(e.id)}><td><bdi dir="ltr">{e.id}</bdi></td><td><bdi dir="ltr">{e.employee_id}</bdi></td><td><StatusPill status={t(locale, e.status === 'Pending' ? 'Review' : 'Verified')} /></td><td>{e.gloss_en}</td></tr>)}</tbody>
        </table>
      </div>
    )
  }

  if (rail === 'Kiosk Mode Simulator') {
    return <p>Kiosk mode records a consented check-in during the shift window. Open <a href="/attendance/kiosk">/attendance/kiosk</a> for the gate tablet view.</p>
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead><tr><th>{t(locale, 'Request')}</th><th>{t(locale, 'Worker')}</th><th>{t(locale, 'Type')}</th><th>{t(locale, 'Arabic')}</th><th>{t(locale, 'English')}</th><th>{t(locale, 'Status')}</th></tr></thead>
        <tbody>
          {snap.ess.map((e) => (
            <tr key={e.id} className={selected === e.id ? 'selected' : ''} onClick={() => setSelected(e.id)}>
              <td><bdi dir="ltr">{e.id}</bdi></td>
              <td><bdi dir="ltr">{e.employee_id}</bdi></td>
              <td>{e.type}</td>
              <td dir="rtl">{e.message_ar}</td>
              <td>{e.gloss_en}</td>
              <td><StatusPill status={t(locale, e.status === 'Pending' ? 'Review' : 'Verified')} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DailySiteReportPanel({
  snap,
  rows,
  actor,
  repo,
  act,
  locale,
}: Pick<SharedOpsProps, 'snap' | 'actor' | 'repo' | 'act' | 'locale'> & { rows: ReturnType<typeof musterRoll> }) {
  const [siteId, setSiteId] = useState(snap.sites[0]?.id ?? 'SITE-01')
  const siteMuster = rows.find((r) => r.site.id === siteId) ?? rows[0]!
  const [supervisor, setSupervisor] = useState(actor.userId || 'Site Manager 1')
  const [workCompleted, setWorkCompleted] = useState('Completed Level 12 MEP rough-in and LV cable pulling.')
  const [pendingBlockers, setPendingBlockers] = useState('Chilled water riser copper header awaiting crane slot.')
  const [materials, setMaterials] = useState('HVAC Copper Piping (60m)')
  const [remarks, setRemarks] = useState('Zero safety incidents; toolbox talk completed at 06:30 GST.')
  const [createPurchase, setCreatePurchase] = useState(true)

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <form
        className="dsr-form"
        onSubmit={(e) => {
          e.preventDefault()
          void act(async () => {
            if (!navigator.onLine) {
              enqueueOffline({ kind: 'dsr', payload: { siteId, workCompleted } })
              window.dispatchEvent(new Event('aqion-offline'))
              return
            }
            await repo.submitDsr(actor, {
              date: DEMO_TODAY,
              site_id: siteId,
              supervisor_name: supervisor,
              present_count: siteMuster.present,
              absent_count: siteMuster.absent,
              half_day_count: siteMuster.halfDay,
              ot_hours: siteMuster.otHours,
              work_completed: workCompleted,
              pending_blockers: pendingBlockers,
              materials_required: materials,
              remarks,
              createPurchase,
            })
          })
        }}
      >
        <div className="dsr-grid-2">
          <label>{t(locale, 'Site')}
            <select data-testid="dsr-site" value={siteId} onChange={(e) => setSiteId(e.target.value)}>
              {snap.sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}
            </select>
          </label>
          <label>Supervisor
            <input data-testid="dsr-supervisor" value={supervisor} onChange={(e) => setSupervisor(e.target.value)} />
          </label>
        </div>
        <div className="dsr-summary-band">
          <div><span className="muted">Present</span><strong><bdi dir="ltr">{siteMuster.present}</bdi></strong></div>
          <div><span className="muted">Absent</span><strong><bdi dir="ltr">{siteMuster.absent}</bdi></strong></div>
          <div><span className="muted">Half-Day</span><strong><bdi dir="ltr">{siteMuster.halfDay}</bdi></strong></div>
          <div><span className="muted">OT Hours</span><strong><bdi dir="ltr">{siteMuster.otHours} h</bdi></strong></div>
        </div>
        <label>Work Completed Today
          <textarea data-testid="dsr-work" value={workCompleted} onChange={(e) => setWorkCompleted(e.target.value)} rows={2} />
        </label>
        <div className="dsr-grid-2">
          <label>Major Pending Work / Blockers
            <textarea data-testid="dsr-blockers" value={pendingBlockers} onChange={(e) => setPendingBlockers(e.target.value)} rows={2} />
          </label>
          <label>Materials / Purchases Required
            <textarea data-testid="dsr-materials" value={materials} onChange={(e) => setMaterials(e.target.value)} rows={2} />
          </label>
        </div>
        <label>Remarks
          <input value={remarks} onChange={(e) => setRemarks(e.target.value)} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <input type="checkbox" checked={createPurchase} onChange={(e) => setCreatePurchase(e.target.checked)} />
          <span>Auto-link Materials Required into Finance Purchase Requisitions</span>
        </label>
        <button className="cta" type="submit" data-testid="submit-dsr">{t(locale, 'Submit DSR')}</button>
      </form>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>DSR ID</th>
              <th>{t(locale, 'Site')}</th>
              <th>Supervisor</th>
              <th className="num-cell">Present / OT</th>
              <th>Work Completed</th>
              <th>PDF</th>
            </tr>
          </thead>
          <tbody>
            {snap.dsrReports.map((dsr) => (
              <tr key={dsr.id}>
                <td><bdi dir="ltr">{dsr.id}</bdi></td>
                <td>{siteName(snap.sites, dsr.site_id)}</td>
                <td>{dsr.supervisor_name}</td>
                <td className="num-cell"><bdi dir="ltr">{dsr.present_count} · {dsr.ot_hours}h</bdi></td>
                <td>{dsr.work_completed}</td>
                <td>
                  <button
                    type="button"
                    className="chip"
                    onClick={() => act(async () => {
                      const { buildDailySiteReportPdf } = await import('../../engines/pdfExporter')
                      const pdf = await buildDailySiteReportPdf({
                        id: dsr.id,
                        date: dsr.date,
                        siteName: siteName(snap.sites, dsr.site_id),
                        supervisor: dsr.supervisor_name,
                        present: dsr.present_count,
                        absent: dsr.absent_count,
                        halfDay: dsr.half_day_count,
                        otHours: dsr.ot_hours,
                        workCompleted: dsr.work_completed,
                        pendingBlockers: dsr.pending_blockers,
                        materialsRequired: dsr.materials_required,
                        remarks: dsr.remarks,
                      })
                      download(pdf, `${dsr.id}-SAMPLE.pdf`)
                    })}
                  >{t(locale, 'Export DSR PDF')}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function AttendanceInspector({
  snap,
  current,
  actor,
  repo,
  act,
  locale,
}: Pick<SharedOpsProps, 'snap' | 'actor' | 'repo' | 'act' | 'locale'> & { current?: QueueItem }) {
  const req = snap.ess.find((e) => e.id === current?.id) ?? snap.ess.find((e) => e.id === 'ESS-OT-1042')
  return (
    <>
      <div className="card-top"><h2>{t(locale, 'Decision Inspector')}</h2><span className="status-pill status-review"><i />{req?.status ?? t(locale, 'Open')}</span></div>
      <div className="subject">
        <div>
          <strong><bdi dir="ltr">{req?.employee_id}</bdi></strong>
          <div className="muted">{req?.gloss_en}</div>
          <div className="muted" dir="rtl">{req?.message_ar}</div>
          <div className="muted">Requested hours: <bdi dir="ltr">{String(req?.payload.hours ?? '')}</bdi></div>
        </div>
      </div>
      <div className="event"><strong>{t(locale, 'Audit Trail')}</strong><p>Initiated by: ESS Employee</p><p>Timestamp: 10:31 GST · 31 Dec 2026</p><p>Reason: {req?.type}</p></div>
      {req?.payload.cap_warning ? <p data-testid="ot-cap-warning">{String(req.payload.cap_warning)}</p> : null}
      <div className="inspector-footer">
        {req?.type === 'Overtime' && req.status === 'Pending' && <button type="button" className="cta" data-testid="approve-ot" onClick={() => act(async () => { await repo.decideEss(actor, req.id, 'Approved') })}>{t(locale, 'Approve OT')}</button>}
        {req?.type === 'Leave' && req.status === 'Pending' && <button type="button" className="cta" onClick={() => act(async () => { await repo.decideEss(actor, req.id, 'Approved') })}>{t(locale, 'Approve leave')}</button>}
      </div>
    </>
  )
}
