import { useMemo, useState } from 'react'
import { formatChartTick, formatDubaiLong, formatDubaiShort } from '../../config/demoClock'
import { dailyPresentSeries, type ReviewDeckEntry } from '../../db/metrics'
import type { SeedSnapshot } from '../../db/schema'
import { formatAedCompact } from '../../engines/money'
import { StatusPill } from '../../shell/StatusPill'
import { Kpi } from '../../shell/Kpi'
import { formatCount } from '../../shell/format'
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
  deckItems: ReviewDeckEntry[]
  pendingCount: number
  vault: { count: number; amountFils: number }
  expiring: number
  ready: number
  active: number
  locale: 'en' | 'ar'
  onReview: (entry?: ReviewDeckEntry) => void
  onApprove: (id: string) => Promise<void>
  onReject: (entry?: ReviewDeckEntry) => void
  onOpen: (entry: ReviewDeckEntry) => void
  onOpenDsr: () => void
  onOpenTasks: (filter: string) => void
}) {
  const mobile = useMobileLayout()
  const locale = props.locale
  const count = Math.max(props.deckItems.length, 1)
  const index = ((props.deck % count) + count) % count
  const item = props.deckItems[index]
  const series = useMemo(() => dailyPresentSeries(props.snap, 30), [props.snap])
  const [hover, setHover] = useState(series.length - 2)
  const beds = props.snap.camps.reduce((s, c) => s + c.capacity_beds, 0)
  const occupied = props.snap.rooms.reduce((s, r) => s + r.occupied_beds, 0)
  const selected = series[hover] ?? series[series.length - 1]!
  const occupancySeries = props.snap.camps.map((c, i) => 88 + ((c.capacity_beds + i * 7) % 9))
  const sitesSeries = [12, 12, 11, 12, 12, 12, 12, 11, 12, 12]
  const wpsSeries = [97.2, 97.8, 98.1, 98.6, 99.0, 99.2, 99.4, 99.6]
  const vaultSeries = props.snap.pdcs
    .filter((p) => !p.security && (p.state === 'Held' || p.state === 'Deposited'))
    .map((p) => p.amount_fils)
    .sort((a, b) => a - b)
  const smoothVault = vaultSeries.length > 2
    ? vaultSeries.map((value, i, all) => {
      const prev = all[Math.max(0, i - 1)]!
      const next = all[Math.min(all.length - 1, i + 1)]!
      return Math.round((prev + value + next) / 3)
    })
    : [props.vault.amountFils * 0.92, props.vault.amountFils * 0.96, props.vault.amountFils]

  const pendingTasksCount = props.snap.tasks.filter((task) => task.status === 'Pending / Blocked').length
  const finishedTasksCount = props.snap.tasks.filter((task) => task.status === 'Finished').length
  const openPrCount = props.snap.purchaseRequisitions.filter((pr) => pr.status === 'Requested').length

  if (mobile) {
    return (
      <MobileOverview
        snap={props.snap}
        deck={props.deck}
        setDeck={props.setDeck}
        deckItems={props.deckItems}
        pendingCount={props.pendingCount}
        vault={props.vault}
        ready={props.ready}
        locale={props.locale}
        onReview={() => props.onReview(item)}
        onOpen={props.onOpen}
      />
    )
  }

  const tooltipLeftPct = Math.min(86, Math.max(14, ((hover + 0.5) / series.length) * 100))

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{locale === 'ar' ? 'الخميس، 31 ديسمبر 2026' : formatDubaiLong()} · {t(locale, 'Dubai')}</p>
          <h1>{t(locale, 'Workforce overview')}</h1>
        </div>
        <button className="cta-dark" onClick={() => props.onReview(item)}>{t(locale, 'Review queue ↗')}</button>
      </div>
      <section className="bento">
        <article className="hero hero-grid">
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
              <button type="button" className="period-pill">{t(locale, 'Last 30 days ▾')}</button>
              <button
                type="button"
                className="circle-btn"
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
              <span className="headcount-line" style={{ bottom: `${((2500 - Y_MIN) / (Y_MAX - Y_MIN)) * 100}%` }} />
              {series.map((point, i) => {
                const height = Math.max(10, Math.round(((point.present - Y_MIN) / (Y_MAX - Y_MIN)) * 100))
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
              <div className="tooltip" style={{ left: `${tooltipLeftPct}%` }}>
                <strong><bdi dir="ltr">{formatCount(selected.present)}</bdi> {t(locale, 'present')}</strong>
                <bdi dir={locale === 'ar' ? 'rtl' : 'ltr'}>{formatDubaiShort(selected.date, locale)}</bdi>
              </div>
            </div>
            <div className="chart-ticks">
              {[0, 9, 19, 29].map((i) => <span key={series[i]!.date}><bdi dir={locale === 'ar' ? 'rtl' : 'ltr'}>{formatChartTick(series[i]!.date, locale)}</bdi></span>)}
            </div>
          </div>
        </article>
        <article className="hero hero-grid hero-deck">
          <div className="hero-top">
            <div>
              <div className="micro">{t(locale, 'PENDING APPROVALS')}</div>
              <div className="hero-num" data-testid="pending-count"><bdi dir="ltr">{props.pendingCount}</bdi> <span style={{ fontSize: 20, fontWeight: 400 }}>{t(locale, 'pending')}</span></div>
            </div>
            <button type="button" className="period-pill" onClick={() => props.onReview(item)}>{t(locale, 'Open')} ↗</button>
          </div>
          <div className="deck">
            <div className="deck-back" />
            <div className="deck-mid" />
            <div className="deck-front">
              <div className="card-top">
                <strong><bdi dir="ltr">{item?.title ?? t(locale, 'Camp Transfer')}</bdi></strong>
                <StatusPill status={t(locale, 'Review')} />
              </div>
              <div className="deck-route">
                <span>{item?.subtitle ?? 'Al Muhaisnah Camp A → Al Quoz Camp B'}</span>
              </div>
              <div className="deck-meta">{item?.detail ?? ''}</div>
              <div className="deck-actions">
                <button
                  type="button"
                  className="cta"
                  disabled={!item?.canQuickApprove}
                  onClick={() => item?.canQuickApprove && void props.onApprove(item.targetId)}
                >{t(locale, 'Approve')}</button>
                <button type="button" className="secondary" onClick={() => props.onReject(item)}>{t(locale, 'Reject')}</button>
                <button type="button" className="secondary" onClick={() => item && props.onOpen(item)}>{t(locale, 'Open')}</button>
              </div>
              <div className="pager">
                <button type="button" aria-label={t(locale, 'Previous approval')} onClick={() => props.setDeck(Math.max(0, index - 1))}>‹</button>
                <bdi dir="ltr">{Math.min(index + 1, Math.max(props.pendingCount, 1))} of {props.pendingCount}</bdi>
                <button type="button" aria-label={t(locale, 'Next approval')} onClick={() => props.setDeck((index + 1) % count)}>›</button>
              </div>
            </div>
          </div>
        </article>
        <article className="card">
          <div className="page-head" style={{ marginBottom: 8 }}>
            <h2>{t(locale, 'Recent activity')}</h2>
            <button type="button" className="chip" onClick={props.onOpenDsr}>{t(locale, 'Daily Site Report')} ↗</button>
          </div>
          {props.snap.activity.slice(0, 5).map((row) => {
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
          <div className="overview-digest">
            <span className="muted">Site Ops Rollup · {props.snap.dsrReports.length} DSRs filed today</span>
            <div className="digest-pills">
              <button type="button" className="chip" onClick={() => props.onOpenTasks('Pending / Blocked')}>
                <bdi dir="ltr">{pendingTasksCount}</bdi> {t(locale, 'Major Pending / Blockers')}
              </button>
              <button type="button" className="chip" onClick={() => props.onOpenTasks('Finished')}>
                <bdi dir="ltr">{finishedTasksCount}</bdi> {t(locale, 'Finished / Signed Off')}
              </button>
              <button type="button" className="chip" onClick={() => props.onReview({ id: 'PR', kind: 'pdc', title: '', subtitle: '', detail: '', routeTab: 'Finance', routeRail: 'Purchase Requisitions', targetId: 'PR-1001', initials: 'PR', timestamp: '', canQuickApprove: false })}>
                <bdi dir="ltr">{openPrCount}</bdi> {t(locale, 'Purchase Requisitions')}
              </button>
            </div>
          </div>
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
