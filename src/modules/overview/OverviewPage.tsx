import { useMemo, useState } from 'react'
import { formatDubaiLong, formatDubaiShort } from '../../config/demoClock'
import { dailyPresentSeries } from '../../db/metrics'
import type { SeedSnapshot } from '../../db/schema'
import { formatAedCompact } from '../../engines/money'
import { StatusPill } from '../../shell/StatusPill'
import { Kpi } from '../../shell/Kpi'
import { formatCount } from '../../shell/format'
import { download } from '../../shell/download'

const Y_MIN = 2200
const Y_MAX = 2500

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
  locale: 'en' | 'ar'
  onReview: () => void
  onApprove: (id: string) => Promise<void>
  onReject: () => void
}) {
  const ar = props.locale === 'ar'
  const item = props.pending[props.deck % Math.max(props.pending.length, 1)]
  const emp = props.snap.employees.find((e) => e.id === item?.employee_id)
  const series = useMemo(() => dailyPresentSeries(props.snap, 30), [props.snap])
  const [hover, setHover] = useState(series.length - 2)
  const beds = props.snap.camps.reduce((s, c) => s + c.capacity_beds, 0)
  const occupied = props.snap.rooms.reduce((s, r) => s + r.occupied_beds, 0)
  const selected = series[hover] ?? series[series.length - 1]!
  const occupancySeries = props.snap.camps.map((c, i) => 88 + ((c.capacity_beds + i * 7) % 9))
  const sitesSeries = [12, 12, 11, 12, 12, 12, 12, 11, 12, 12]
  const wpsSeries = [97.2, 97.8, 98.1, 98.6, 99.0, 99.2, 99.4, 99.6]
  const vaultSeries = props.snap.pdcs
    .filter((p) => p.state === 'Held' || p.state === 'Deposited')
    .map((p) => p.amount_fils)
    .sort((a, b) => a - b)
  const smoothVault = vaultSeries.length > 2
    ? vaultSeries.map((value, i, all) => {
      const prev = all[Math.max(0, i - 1)]!
      const next = all[Math.min(all.length - 1, i + 1)]!
      return Math.round((prev + value + next) / 3)
    })
    : [props.vault.amountFils * 0.92, props.vault.amountFils * 0.96, props.vault.amountFils]

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{formatDubaiLong()} · {ar ? 'دبي' : 'Dubai'}</p>
          <h1>{ar ? 'نظرة عامة على القوى العاملة' : 'Workforce overview'}</h1>
        </div>
      </div>
      <section className="bento">
        <article className="card hero-soft">
          <div className="hero-top">
            <div className="hero-copy">
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="micro">{ar ? 'إجمالي القوى العاملة النشطة' : 'TOTAL ACTIVE WORKFORCE'}</div>
                <span className="glass" data-testid="attendance-kpi">+<bdi dir="ltr">{((props.snap.attendancePresentToday / Math.max(props.snap.employees.length, 1)) * 100).toFixed(1)}%</bdi> {ar ? 'حضور' : 'attendance'}</span>
              </div>
              <div className="hero-num tabular-nums"><bdi dir="ltr">{formatCount(props.active)}</bdi></div>
              <div className="hero-sub"><bdi dir="ltr">{formatCount(props.snap.attendancePresentToday)}</bdi> {ar ? 'حاضرون اليوم' : 'present today'} · <bdi dir="ltr">{formatCount(props.snap.employees.length)}</bdi> {ar ? 'إجمالي' : 'headcount'}</div>
            </div>
            <div className="hero-tools">
              <button className="period-pill">{ar ? 'آخر 30 يوماً ▾' : 'Last 30 days ▾'}</button>
              <button
                className="circle-btn circle-btn-soft"
                aria-label="Export attendance"
                onClick={() => {
                  const csv = ['date,present', ...series.map((point) => `${point.date},${point.present}`)].join('\n')
                  download(new TextEncoder().encode(csv), 'attendance-30d-SAMPLE.csv')
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10" /><path d="M8 10l4 4 4-4" /><path d="M5 19h14" /></svg>
              </button>
            </div>
          </div>
          <div className="chart-wrap">
            <div className="chart-scale" aria-hidden="true">
              <span><bdi dir="ltr">{formatCount(Y_MAX)}</bdi></span>
              <span><bdi dir="ltr">{formatCount(Math.min(...series.map((p) => p.present)))}</bdi>–<bdi dir="ltr">{formatCount(Math.max(...series.map((p) => p.present)))}</bdi></span>
              <span><bdi dir="ltr">{formatCount(Y_MIN)}</bdi></span>
            </div>
            <div className="bars" role="img" aria-label="30 day attendance">
              <span className="headcount-line" style={{ bottom: `${((2500 - Y_MIN) / (Y_MAX - Y_MIN)) * 100}%` }}><bdi dir="ltr">2,500</bdi></span>
              {series.map((point, i) => {
                const height = Math.max(8, Math.round(((point.present - Y_MIN) / (Y_MAX - Y_MIN)) * 100))
                return (
                  <button
                    key={point.date}
                    type="button"
                    className={`bar ${i === hover ? 'on' : ''}`}
                    style={{ height: `${height}%` }}
                    aria-label={`${formatCount(point.present)} present ${formatDubaiShort(point.date)}`}
                    onClick={() => setHover(i)}
                    onMouseEnter={() => setHover(i)}
                  />
                )
              })}
            </div>
            <div className="chart-ticks">
              {[0, 9, 19, 29].map((i) => <span key={series[i]!.date}>{formatDubaiShort(series[i]!.date)}</span>)}
            </div>
          </div>
          <div className="tooltip"><bdi dir="ltr">{formatCount(selected.present)}</bdi> present<br />{formatDubaiShort(selected.date)}</div>
        </article>
        <article className="hero hero-grid">
          <div className="hero-top">
            <div>
              <div className="micro">{ar ? 'الموافقات المعلقة' : 'PENDING APPROVALS'}</div>
              <div className="hero-num" data-testid="pending-count"><bdi dir="ltr">{props.pendingCount}</bdi> <span style={{ fontSize: 22, fontWeight: 400 }}>{ar ? 'معلق' : 'pending'}</span></div>
            </div>
            <button className="cta-dark" onClick={props.onReview}>{ar ? 'مراجعة القائمة ↗' : 'Review queue ↗'}</button>
          </div>
          <div className="deck">
            <div className="deck-back" />
            <div className="deck-mid" />
            <div className="deck-front">
              <div className="card-top">
                <strong>Camp Transfer · <bdi dir="ltr">{item?.employee_id}</bdi></strong>
              </div>
              <div className="deck-route">
                <span>Al Muhaisnah Camp A</span>
                <span aria-hidden="true">→</span>
                <span>Al Quoz Camp B</span>
              </div>
              <div className="deck-meta">{emp?.name_en} · {emp?.trade}</div>
              <div className="muted">Room 14B → Bed 3A · Site: Downtown</div>
              <div className="deck-actions">
                <button className="cta" disabled={!item || item.status !== 'Pending'} onClick={() => item && void props.onApprove(item.id)}>{ar ? 'اعتماد' : 'Approve'}</button>
                <button className="secondary" onClick={props.onReject}>{ar ? 'رفض' : 'Reject'}</button>
                <button className="secondary" onClick={props.onReview}>{ar ? 'فتح' : 'Open'}</button>
              </div>
              <div className="pager">
                <button aria-label="Previous approval" onClick={() => props.setDeck(Math.max(0, props.deck - 1))}>‹</button>
                <bdi dir="ltr">{Math.min(props.deck + 1, Math.max(props.pendingCount, 1))} of {props.pendingCount}</bdi>
                <button aria-label="Next approval" onClick={() => props.setDeck(props.deck + 1)}>›</button>
              </div>
            </div>
          </div>
        </article>
        <article className="card">
          <div className="page-head"><h2>{ar ? 'النشاط الأخير' : 'Recent activity'}</h2><span>{ar ? 'عرض الكل →' : 'View all →'}</span></div>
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
          <Kpi icon="camp" label={ar ? 'سعة السكن' : 'Camp Capacity'} value={`${beds ? ((occupied / beds) * 100).toFixed(1) : '0'}%`} sub={ar ? 'الأسرّة المشغولة' : 'Occupied beds / camp beds'} series={occupancySeries} />
          <Kpi icon="site" label={ar ? 'المواقع النشطة' : 'Sites Active'} value={formatCount(props.snap.settings.site_count)} sub={ar ? 'تشغيل كامل' : '100% operational'} series={sitesSeries} />
          <Kpi icon="wps" label={ar ? 'جاهز لنظام حماية الأجور' : 'WPS Ready'} value={`${((props.ready / props.snap.employees.length) * 100).toFixed(1)}%`} sub={`${formatCount(props.ready)} / ${formatCount(props.snap.employees.length)} staff`} series={wpsSeries} />
          <Kpi icon="pdc" label={ar ? 'خزينة الشيكات' : 'PDC Vault'} value={formatAedCompact(props.vault.amountFils)} sub={`${props.vault.count} cheques held`} series={smoothVault} />
        </div>
      </section>
    </main>
  )
}
