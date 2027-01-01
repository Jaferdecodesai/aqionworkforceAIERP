import { useId, type ReactNode } from 'react'

export function Kpi({ label, value, sub, icon, series }: { label: string; value: ReactNode; sub: ReactNode; icon: string; series?: number[] }) {
  const uid = useId().replace(/:/g, '')
  const points = series && series.length > 1 ? sparkPath(series) : null
  return (
    <article className="card kpi">
      <div className="kpi-label"><span className="kpi-icon" aria-hidden="true"><KpiIcon name={icon} /></span><span>{label}</span></div>
      <div>
        <div className="num tabular-nums"><bdi dir="ltr">{value}</bdi></div>
        <div className="muted">{sub}</div>
      </div>
      {points && (
        <svg className="spark" viewBox="0 0 120 36" aria-hidden="true">
          <defs>
            <filter id={`glow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path d={points.d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx={points.x} cy={points.y} r="6" fill="currentColor" fillOpacity="0.22" />
          <circle cx={points.x} cy={points.y} r="3" fill="currentColor" filter={`url(#glow-${uid})`} />
        </svg>
      )}
    </article>
  )
}

function sparkPath(series: number[]): { d: string; x: number; y: number } {
  const min = Math.min(...series)
  const max = Math.max(...series)
  const span = Math.max(1, max - min)
  const coords = series.map((value, i) => {
    const x = 4 + (i * 108) / (series.length - 1)
    const y = 30 - ((value - min) / span) * 24
    return { x, y }
  })
  let d = `M${coords[0]!.x.toFixed(1)} ${coords[0]!.y.toFixed(1)}`
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i === 0 ? i : i - 1]!
    const p1 = coords[i]!
    const p2 = coords[i + 1]!
    const p3 = coords[i + 2] ?? p2
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = p2.y - (p3.y - p1.y) / 6
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
  }
  const last = coords[coords.length - 1]!
  return { d, x: last.x, y: last.y }
}

function KpiIcon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    camp: 'M4 18V9l8-5 8 5v9H4z',
    site: 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11z',
    wps: 'M4 7h16v10H4zM4 11h16',
    pdc: 'M5 6h14v12H5zM8 10h8',
    people: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.5-5 5-5s5 2 5 5',
    docs: 'M7 4h7l4 4v12H7z',
    alert: 'M12 4l9 16H3z',
    clock: 'M12 7v5l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
    pay: 'M12 4v16M8 8h6a2 2 0 1 1 0 4H9a2 2 0 1 0 0 4h7',
    ledger: 'M5 5h14v14H5zM5 9h14',
  }
  return <svg viewBox="0 0 24 24"><path d={paths[name] ?? paths.people} /></svg>
}
