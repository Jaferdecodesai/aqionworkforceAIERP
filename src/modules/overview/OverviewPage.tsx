import { formatDubaiLong, formatDubaiShort, addDays, DEMO_TODAY } from '../../config/demoClock'
import type { SeedSnapshot } from '../../db/schema'
import { formatAedCompact } from '../../engines/money'
import { StatusPill } from '../../shell/StatusPill'
import { Kpi } from '../../shell/Kpi'
import { formatCount } from '../../shell/format'

export function OverviewPage(props: {
  snap: SeedSnapshot
  deck: number
  setDeck: (n: number) => void
  pending: SeedSnapshot['transfers']
  pendingCount: number
  vault: { count: number; amountFils: number }
  expiring: number
  ready: number
  active: number
  onReview: () => void
}) {
  const item = props.pending[props.deck % Math.max(props.pending.length, 1)]
  const emp = props.snap.employees.find((e) => e.id === item?.employee_id)
  const days = Array.from({ length: 30 }, (_, i) => addDays(DEMO_TODAY, i - 29))
  const bars = days.map((day, i) => {
    const logged = props.snap.timesheets.filter((t) => t.work_date === day && t.status === 'Present').length
    return logged > 20 ? logged : props.snap.attendancePresentToday - ((i * 11) % 36)
  })
  const maxBar = Math.max(1, ...bars)
  const beds = props.snap.camps.reduce((s, c) => s + c.capacity_beds, 0)
  const occupied = props.snap.rooms.reduce((s, r) => s + r.occupied_beds, 0)
  const present = bars[bars.length - 2] ?? props.snap.attendancePresentToday
  return (
    <main className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{formatDubaiLong()} · Dubai</p>
          <h1>Workforce overview</h1>
        </div>
        <button className="cta-dark" onClick={props.onReview}>Review queue ↗</button>
      </div>
      <section className="bento">
        <article className="hero hero-grid">
          <div className="hero-top">
            <div className="hero-copy">
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <div className="micro">TOTAL ACTIVE WORKFORCE</div>
                <span className="glass" data-testid="attendance-kpi">+<bdi dir="ltr">{((props.snap.attendancePresentToday / Math.max(props.snap.employees.length, 1)) * 100).toFixed(1)}%</bdi> attendance</span>
              </div>
              <div className="hero-num tabular-nums"><bdi dir="ltr">{formatCount(props.active)}</bdi></div>
              <div className="hero-sub"><bdi dir="ltr">{formatCount(props.snap.attendancePresentToday)}</bdi> present today · <bdi dir="ltr">{formatCount(props.snap.employees.length)}</bdi> headcount</div>
            </div>
            <div className="hero-tools">
              <button className="period-pill">Last 30 days ▾</button>
              <button className="circle-btn" aria-label="Attendance period">◌</button>
            </div>
          </div>
          <div className="bars" aria-hidden="true">
            {bars.map((count, i) => (
              <span key={days[i]} className={`bar ${days[i] === '2026-12-30' ? 'on' : ''}`} style={{ height: `${Math.max(22, Math.round((count / Math.max(maxBar, 1)) * 100))}%` }} />
            ))}
          </div>
          <div className="tooltip"><bdi dir="ltr">{formatCount(present)}</bdi> present<br />{formatDubaiShort('2026-12-30')}</div>
        </article>
        <article className="hero hero-grid">
          <div className="micro">PENDING APPROVALS</div>
          <div className="hero-num" data-testid="pending-count"><bdi dir="ltr">{props.pendingCount}</bdi> <span style={{ fontSize: 22, fontWeight: 400 }}>pending</span></div>
          <div className="deck">
            <div className="deck-back" />
            <div className="deck-mid" />
            <div className="deck-front">
              <div className="card-top">
                <strong>Camp Transfer · {item?.employee_id}</strong>
                <span>›</span>
              </div>
              <div>Al Muhaisnah Camp A → Al Quoz Camp B</div>
              <div>{emp?.name_en} · {emp?.trade}</div>
              <div className="muted">Room 14B → Bed 3A · Site: Downtown</div>
              <div className="pager">
                <button aria-label="Previous approval" onClick={() => props.setDeck(Math.max(0, props.deck - 1))}>‹</button>
                <bdi dir="ltr">{Math.min(props.deck + 1, Math.max(props.pendingCount, 1))} of {props.pendingCount}</bdi>
                <button aria-label="Next approval" onClick={() => props.setDeck(props.deck + 1)}>›</button>
              </div>
            </div>
          </div>
        </article>
        <article className="card">
          <div className="page-head"><h2>Recent activity</h2><span>View all →</span></div>
          {props.snap.activity.map((row) => {
            const amountAt = row.summary.lastIndexOf(' · AED ')
            const description = amountAt >= 0 ? row.summary.slice(0, amountAt) : row.summary
            const amount = amountAt >= 0 ? row.summary.slice(amountAt + 3) : ''
            return (
              <div className="activity-row" key={row.id}>
                <span className="avatar-sm">{row.actor.split(' ').map((p) => p[0]).join('').slice(0, 2)}</span>
                <div className="activity-name"><strong>{row.actor}</strong></div>
                <div className="activity-action"><span className="activity-desc">{description}</span>{amount && <span className="activity-amount"> · {amount}</span>}</div>
                <StatusPill status={row.status} />
                <div className="muted"><bdi dir="ltr">{row.at}</bdi> ›</div>
              </div>
            )
          })}
        </article>
        <div className="kpi-grid">
          <Kpi icon="camp" label="Camp Capacity" value={`${beds ? ((occupied / beds) * 100).toFixed(1) : '0'}%`} sub="Occupied beds / camp beds" series={props.snap.camps.map((c) => c.capacity_beds)} />
          <Kpi icon="site" label="Sites Active" value={formatCount(props.snap.settings.site_count)} sub="100% operational" series={props.snap.sites.map((_, i) => i + 1)} />
          <Kpi icon="wps" label="WPS Ready" value={`${((props.ready / props.snap.employees.length) * 100).toFixed(1)}%`} sub={`${formatCount(props.ready)} / ${formatCount(props.snap.employees.length)} staff`} />
          <Kpi icon="pdc" label="PDC Vault" value={formatAedCompact(props.vault.amountFils)} sub={`${props.vault.count} cheques held`} series={props.snap.pdcs.filter((p) => p.state === 'Held' || p.state === 'Deposited').map((p) => p.amount_fils)} />
        </div>
      </section>
    </main>
  )
}
