import { useMemo, useState } from 'react'
import { formatChartTick, formatDubaiLong, formatDubaiShort } from '../../config/demoClock'
import { dailyPresentSeries } from '../../db/metrics'
import type { SeedSnapshot } from '../../db/schema'
import { formatAedCompact } from '../../engines/money'
import { StatusPill } from '../../shell/StatusPill'
import { Kpi } from '../../shell/Kpi'
import { formatCount, routeArrow } from '../../shell/format'
import { download } from '../../shell/download'
import { t } from '../../shell/i18n'
import { useMobileLayout } from '../../shell/useMobileLayout'
import { MobileOverview } from './MobileOverview'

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
  onOpen?: (id: string) => void
}) {
  const mobile = useMobileLayout()
  const locale = props.locale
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

  if (mobile) {
    return (
      <MobileOverview
        snap={props.snap}
        deck={props.deck}
        setDeck={props.setDeck}
        pending={props.pending}
        pendingCount={props.pendingCount}
        vault={props.vault}
        ready={props.ready}
        locale={props.locale}
        onReview={props.onReview}
        onOpen={props.onOpen ?? (() => props.onReview())}
      />
    )
  }

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{locale === 'ar' ? 'الخميس، 31 ديسمبر 2026' : formatDubaiLong()} · {t(locale, 'Dubai')}</p>
          <h1>{t(locale, 'Workforce overview')}</h1>
        </div>
      </div>
      <section className="bento">
        <article className="card hero-soft">
          <div className="hero-top">
            <div className="hero-copy">
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="micro">{t(locale, 'TOTAL ACTIVE WORKFORCE')}</div>
                <span className="glass" data-testid="attendance-kpi">+<bdi dir="ltr">{((props.snap.attendancePresentToday / Math.max(props.snap.employees.length, 1)) * 100).toFixed(1)}%</bdi> {t(locale, 'attendance')}</span>
              </div>
              <div className="hero-num tabular-nums"><bdi dir="ltr">{formatCount(props.active)}</bdi></div>
              <div className="hero-sub"><bdi dir="ltr">{formatCount(props.snap.attendancePresentToday)}</bdi> {t(locale, 'present today')} · <bdi dir="ltr">{formatCount(props.snap.employees.length)}</bdi> {t(locale, 'headcount')}</div>
            </div>
            <div className="hero-tools">
              <button className="period-pill">{t(locale, 'Last 30 days ▾')}</button>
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
          <div className="chart-wrap" dir="ltr">
            <div className="chart-scale" aria-hidden="true">
              <span><bdi dir="ltr">{formatCount(Y_MAX)}</bdi></span>
              <span><bdi dir="ltr">2,350</bdi></span>
              <span><bdi dir="ltr">{formatCount(Y_MIN)}</bdi></span>
            </div>
            <div className="bars" role="img" aria-label={t(locale, '30 day attendance')}>
              <span className="headcount-line" style={{ bottom: `${((2500 - Y_MIN) / (Y_MAX - Y_MIN)) * 100}%` }}><bdi dir="ltr">2,500</bdi></span>
              {series.map((point, i) => {
                const height = Math.max(8, Math.round(((point.present - Y_MIN) / (Y_MAX - Y_MIN)) * 100))
                return (
                  <button
                    key={point.date}
                    type="button"
                    className={`bar ${i === hover ? 'on' : ''}`}
                    style={{ height: `${height}%` }}
                    aria-label={`${formatCount(point.present)} ${t(locale, 'present')} ${formatDubaiShort(point.date, locale)}`}
                    onClick={() => setHover(i)}
                    onMouseEnter={() => setHover(i)}
                  />
                )
              })}
            </div>
            <div className="chart-ticks">
              {[0, 9, 19, 29].map((i) => <span key={series[i]!.date}><bdi dir={locale === 'ar' ? 'rtl' : 'ltr'}>{formatChartTick(series[i]!.date, locale)}</bdi></span>)}
            </div>
          </div>
          <div className="tooltip"><bdi dir="ltr">{formatCount(selected.present)}</bdi> {t(locale, 'present')}<br /><bdi dir={locale === 'ar' ? 'rtl' : 'ltr'}>{formatDubaiShort(selected.date, locale)}</bdi></div>
        </article>
        <article className="hero hero-grid">
          <div className="hero-top">
            <div>
              <div className="micro">{t(locale, 'PENDING APPROVALS')}</div>
              <div className="hero-num" data-testid="pending-count"><bdi dir="ltr">{props.pendingCount}</bdi> <span style={{ fontSize: 22, fontWeight: 400 }}>{t(locale, 'pending')}</span></div>
            </div>
            <button className="cta-dark" onClick={props.onReview}>{t(locale, 'Review queue ↗')}</button>
          </div>
          <div className="deck">
            <div className="deck-back" />
            <div className="deck-mid" />
            <div className="deck-front">
              <div className="card-top">
                <strong>{t(locale, 'Camp Transfer')} · <bdi dir="ltr">{item?.employee_id}</bdi></strong>
              </div>
              <div className="deck-route">
                <span>Al Muhaisnah Camp A</span>
                <span aria-hidden="true">{routeArrow(locale)}</span>
                <span>Al Quoz Camp B</span>
              </div>
              <div className="deck-meta">{emp?.name_en} · {emp?.trade}</div>
              <div className="muted">Room 14B {routeArrow(locale)} Bed 3A · Site: Downtown</div>
              <div className="deck-actions">
                <button className="cta" disabled={!item || item.status !== 'Pending'} onClick={() => item && void props.onApprove(item.id)}>{t(locale, 'Approve')}</button>
                <button className="secondary" onClick={props.onReject}>{t(locale, 'Reject')}</button>
                <button className="secondary" onClick={props.onReview}>{t(locale, 'Open')}</button>
              </div>
              <div className="pager">
                <button aria-label={t(locale, 'Previous approval')} onClick={() => props.setDeck(Math.max(0, props.deck - 1))}>‹</button>
                <bdi dir="ltr">{Math.min(props.deck + 1, Math.max(props.pendingCount, 1))} of {props.pendingCount}</bdi>
                <button aria-label={t(locale, 'Next approval')} onClick={() => props.setDeck(props.deck + 1)}>›</button>
              </div>
            </div>
          </div>
        </article>
        <article className="card">
          <div className="page-head"><h2>{t(locale, 'Recent activity')}</h2><span>{t(locale, 'View all →')}</span></div>
          {props.snap.activity.map((row) => {
            const amountAt = row.summary.lastIndexOf(' · AED ')
            const description = amountAt >= 0 ? row.summary.slice(0, amountAt) : row.summary
            const amount = amountAt >= 0 ? row.summary.slice(amountAt + 3) : ''
            return (
              <div className="activity-row" key={row.id}>
                <span className="avatar-sm">{row.actor.split(' ').map((p) => p[0]).join('').slice(0, 2)}</span>
                <div className="activity-name"><strong>{row.actor}</strong></div>
                <div className="activity-action"><span className="activity-desc">{description}</span>{amount && <span className="activity-amount"> · <bdi dir="ltr">{amount}</bdi></span>}</div>
                <StatusPill status={t(locale, row.status)} />
                <div className="muted"><bdi dir="ltr">{row.at}</bdi> ›</div>
              </div>
            )
          })}
        </article>
        <div className="kpi-grid">
          <Kpi icon="camp" label={t(locale, 'Camp Capacity')} value={`${beds ? ((occupied / beds) * 100).toFixed(1) : '0'}%`} sub={t(locale, 'Occupied beds / camp beds')} series={occupancySeries} />
          <Kpi icon="site" label={t(locale, 'Sites Active')} value={formatCount(props.snap.settings.site_count)} sub={t(locale, '100% operational')} series={sitesSeries} />
          <Kpi icon="wps" label={t(locale, 'WPS Ready')} value={`${((props.ready / props.snap.employees.length) * 100).toFixed(1)}%`} sub={<><bdi dir="ltr">{formatCount(props.ready)} / {formatCount(props.snap.employees.length)}</bdi> {t(locale, 'staff')}</>} series={wpsSeries} />
          <Kpi icon="pdc" label={t(locale, 'PDC Vault')} value={formatAedCompact(props.vault.amountFils)} sub={<><bdi dir="ltr">{props.vault.count}</bdi> {t(locale, 'cheques held')}</>} series={smoothVault} />
        </div>
      </section>
    </main>
  )
}
