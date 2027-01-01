import { useMemo, useRef, useState } from 'react'
import { formatChartTick, formatDubaiLong, formatDubaiShort } from '../../config/demoClock'
import { dailyPresentSeries, occupiedBeds, totalBeds } from '../../db/metrics'
import type { SeedSnapshot } from '../../db/schema'
import { formatAedCompact } from '../../engines/money'
import { StatusPill } from '../../shell/StatusPill'
import { Kpi } from '../../shell/Kpi'
import { campName, formatCount, routeArrow } from '../../shell/format'
import { download } from '../../shell/download'
import { t } from '../../shell/i18n'

const Y_MIN = 2200
const Y_MAX = 2500
const Y_TICKS = [2500, 2400, 2300, 2200]

export function MobileOverview(props: {
  snap: SeedSnapshot
  deck: number
  setDeck: (n: number) => void
  pending: SeedSnapshot['transfers']
  pendingCount: number
  vault: { count: number; amountFils: number }
  ready: number
  locale: 'en' | 'ar'
  onReview: () => void
  onOpen: (id: string) => void
}) {
  const locale = props.locale
  const series = useMemo(() => dailyPresentSeries(props.snap, 30), [props.snap])
  const [hover, setHover] = useState(series.length - 1)
  const selected = series[hover] ?? series[series.length - 1]!
  const count = Math.max(props.pending.length, 1)
  const index = ((props.deck % count) + count) % count
  const item = props.pending[index]
  const emp = props.snap.employees.find((e) => e.id === item?.employee_id)
  const beds = totalBeds(props.snap)
  const occupied = occupiedBeds(props.snap)
  const swipeX = useRef<number | null>(null)
  const chartRef = useRef<HTMLDivElement>(null)

  function cycle(delta: number) {
    props.setDeck((index + delta + count) % count)
  }

  function scrub(clientX: number) {
    const box = chartRef.current?.getBoundingClientRect()
    if (!box || !series.length) return
    const ratio = Math.min(1, Math.max(0, (clientX - box.left) / box.width))
    const next = Math.min(series.length - 1, Math.round(ratio * (series.length - 1)))
    if (next !== hover) {
      setHover(next)
      navigator.vibrate?.(8)
    }
  }

  const occupancySeries = props.snap.camps.map((c, i) => 88 + ((c.capacity_beds + i * 7) % 9))
  const sitesSeries = [12, 12, 11, 12, 12, 12, 12, 11, 12, 12]
  const wpsSeries = [97.2, 97.8, 98.1, 98.6, 99.0, 99.2, 99.4, 99.6]
  const vaultSeries = props.snap.pdcs.filter((p) => p.state === 'Held' || p.state === 'Deposited').map((p) => p.amount_fils)

  return (
    <main className="aq-mobile-page">
      <div className="aq-mobile-title">
        <div>
          <p className="eyebrow">{locale === 'ar' ? 'الخميس، 31 ديسمبر 2026' : formatDubaiLong()} · {t(locale, 'Dubai')}</p>
          <h1>{t(locale, 'Workforce overview')}</h1>
        </div>
        <button className="aq-mobile-cta" onClick={props.onReview}>{t(locale, 'Review queue ↗')}</button>
      </div>

      <article className="aq-mobile-hero-card">
        <div className="aq-mobile-hero-strip">
          <strong>{t(locale, 'Active attendance')}</strong>
          <div className="hero-tools">
            <button className="period-pill aq-mobile-period">{t(locale, 'Last 30 days ▾')}</button>
            <button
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
        <div className="aq-mobile-metric">
          <bdi dir="ltr">{formatCount(props.snap.attendancePresentToday)}</bdi>
          <span>/ <bdi dir="ltr">{formatCount(props.snap.employees.length)}</bdi></span>
        </div>
        <div className="aq-mobile-delta">
          <span className="glass" data-testid="attendance-kpi">↗ <bdi dir="ltr">{((props.snap.attendancePresentToday / Math.max(props.snap.employees.length, 1)) * 100).toFixed(1)}%</bdi></span>
          <span>{t(locale, 'vs prior period')}</span>
        </div>
        <div className="aq-lollipop" dir="ltr">
          <div className="aq-lollipop-scale" aria-hidden="true">
            {Y_TICKS.map((tick) => <span key={tick}><bdi dir="ltr">{formatCount(tick)}</bdi></span>)}
          </div>
          <div
            ref={chartRef}
            className="aq-lollipop-plot"
            role="img"
            aria-label={t(locale, '30 day attendance')}
            onPointerDown={(e) => scrub(e.clientX)}
            onPointerMove={(e) => { if (e.buttons) scrub(e.clientX) }}
          >
            {Y_TICKS.map((tick) => (
              <i key={tick} className="aq-lollipop-grid" style={{ bottom: `${((tick - Y_MIN) / (Y_MAX - Y_MIN)) * 100}%` }} />
            ))}
            {series.map((point, i) => {
              const height = Math.max(8, Math.round(((point.present - Y_MIN) / (Y_MAX - Y_MIN)) * 100))
              return (
                <button
                  key={point.date}
                  type="button"
                  className={`aq-lollipop-stem ${i === hover ? 'on' : ''}`}
                  style={{ height: `${height}%` }}
                  aria-label={`${formatCount(point.present)} ${t(locale, 'present')} ${formatDubaiShort(point.date, locale)}`}
                  onClick={() => setHover(i)}
                />
              )
            })}
            <div className="aq-lollipop-tooltip" data-testid="chart-tooltip">
              <strong><bdi dir="ltr">{formatCount(selected.present)}</bdi> <span>{t(locale, 'present')}</span></strong>
              <div><bdi dir={locale === 'ar' ? 'rtl' : 'ltr'}>{formatDubaiShort(selected.date, locale)}</bdi></div>
            </div>
          </div>
          <div className="chart-ticks">
            {[0, 10, 20, 29].map((i) => <span key={series[i]!.date}><bdi dir={locale === 'ar' ? 'rtl' : 'ltr'}>{formatChartTick(series[i]!.date, locale, false)}</bdi></span>)}
          </div>
        </div>
      </article>

      <article
        className="aq-mobile-hero-card aq-mobile-deck-card"
        onTouchStart={(e) => { swipeX.current = e.changedTouches[0]?.clientX ?? null }}
        onTouchEnd={(e) => {
          if (swipeX.current == null) return
          const dx = (e.changedTouches[0]?.clientX ?? swipeX.current) - swipeX.current
          swipeX.current = null
          if (Math.abs(dx) < 40) return
          const rtl = locale === 'ar'
          cycle(dx < 0 ? (rtl ? -1 : 1) : (rtl ? 1 : -1))
        }}
      >
        <div className="aq-mobile-hero-strip">
          <strong>{t(locale, 'Review queue')}</strong>
          <div className="aq-deck-controls">
            <bdi dir="ltr">{index + 1} / {props.pendingCount}</bdi>
            <button type="button" className="circle-btn" aria-label={t(locale, 'Previous approval')} onClick={() => cycle(-1)}>‹</button>
            <button type="button" className="circle-btn" aria-label={t(locale, 'Next approval')} onClick={() => cycle(1)}>›</button>
          </div>
        </div>
        <div className="aq-mobile-metric" data-testid="pending-count">
          <bdi dir="ltr">{props.pendingCount}</bdi> <span>{t(locale, 'pending')}</span>
        </div>
        <p className="aq-mobile-await">{t(locale, 'Awaiting your review')}</p>
        <div className="aq-deck">
          <div className="aq-deck-back" />
          <div className="aq-deck-mid" />
          <button type="button" className="aq-deck-front" onClick={() => item && props.onOpen(item.id)}>
            <div className="aq-deck-top">
              <span className="aq-deck-avatar">{(emp?.name_en ?? 'AM').split(' ').map((p) => p[0]).join('').slice(0, 2)}</span>
              <span className="aq-deck-copy">
                <strong>{emp?.name_en ?? t(locale, 'Camp Transfer')}</strong>
                <span>{t(locale, 'Camp transfer')} · {campName(props.snap.camps, item?.from_camp_id)} {routeArrow(locale)} {campName(props.snap.camps, item?.to_camp_id)}</span>
              </span>
              <span aria-hidden="true">↗</span>
            </div>
            <div className="aq-deck-rule" />
            <div className="aq-deck-foot">
              <span>{t(locale, 'Requested today')} · <bdi dir="ltr">11:30 GST</bdi></span>
              <span className="aq-deck-badges" aria-hidden="true"><i>C</i><i>S</i><i>M</i></span>
            </div>
          </button>
        </div>
        <p className="muted aq-deck-of"><bdi dir="ltr">{index + 1} of {props.pendingCount}</bdi></p>
      </article>

      <article className="aq-mobile-activity">
        <div className="page-head"><h2>{t(locale, 'Recent activity')}</h2><span>{t(locale, 'View all →')}</span></div>
        {props.snap.activity.map((row) => (
          <div className="aq-activity-row" key={row.id}>
            <span className={`aq-dot ${row.status.toLowerCase()}`} />
            <div>
              <strong>{row.actor}</strong>
              <div className="muted">{row.summary}</div>
            </div>
            <StatusPill status={t(locale, row.status)} />
            <div className="muted"><bdi dir="ltr">{row.at}</bdi></div>
          </div>
        ))}
      </article>

      <div className="kpi-grid aq-mobile-kpis">
        <Kpi icon="camp" label={t(locale, 'Camp Capacity')} value={`${beds ? ((occupied / beds) * 100).toFixed(1) : '0'}%`} sub={<><bdi dir="ltr">{formatCount(occupied)} / {formatCount(beds)}</bdi> {t(locale, 'beds')}</>} series={occupancySeries} />
        <Kpi icon="site" label={t(locale, 'Sites Active')} value={formatCount(props.snap.settings.site_count)} sub={t(locale, '100% operational')} series={sitesSeries} />
        <Kpi icon="wps" label={t(locale, 'WPS Ready')} value={`${((props.ready / props.snap.employees.length) * 100).toFixed(1)}%`} sub={<><bdi dir="ltr">{formatCount(props.ready)} / {formatCount(props.snap.employees.length)}</bdi> {t(locale, 'staff')}</>} series={wpsSeries} />
        <Kpi icon="pdc" label={t(locale, 'PDC Vault')} value={formatAedCompact(props.vault.amountFils)} sub={<><bdi dir="ltr">{props.vault.count}</bdi> {t(locale, 'cheques held')}</>} series={vaultSeries.length > 1 ? vaultSeries : [props.vault.amountFils * 0.92, props.vault.amountFils]} />
      </div>
    </main>
  )
}
