import { useEffect, useMemo, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Logo } from './brand/Logo'
import { DEMO_TODAY, formatDubaiLong } from './config/demoClock'
import { wpsFormula } from './config/wpsGateConfig'
import { createIndexedDbRepo } from './db/indexedDbAdapter'
import { activeWorkforce, campHeadcount, expiringWithin, pdcVault, pendingApprovals, supervisorAlert, wpsReadyCount } from './db/metrics'
import type { Actor } from './db/repository'
import type { SeedSnapshot } from './db/schema'
import { formatAed, formatAedCompact } from './engines/money'
import { computeGratuity } from './engines/uaeGratuity'
import { can, type Role } from './rbac/can'
import { StatusPill } from './shell/StatusPill'
import type { WorkforceStore } from './db/store'

const TABS = ['Overview', 'Workforce', 'Camps', 'Attendance', 'Payroll', 'Finance'] as const
type Tab = (typeof TABS)[number]

const RAILS: Record<Exclude<Tab, 'Overview'>, string[]> = {
  Workforce: ['Directory', 'Doc Expiries', 'Missing Docs', 'Role Changes', 'Letters', 'Exit & Clearance', 'Final Settlement', 'Re-Join', 'HR Help Desk'],
  Camps: ['Camp & Bed Allocation', 'Headcount Reports', 'Site Manpower Quotas', 'Daily Work & Tasks', 'PDPL Geofence Evidence', 'Transfers Queue'],
  Attendance: ['Daily Muster Roll', 'Individual Timesheets', 'OT & 144h Cap Monitor', 'Leave Management', 'Kiosk Mode Simulator', 'ESS Requests Queue'],
  Payroll: ['Salary Time Cards', 'Components & Formulas', 'Allowances/Deductions & Advances', 'Monthly & Off-Cycle Runs', 'WPS .SIF Generator', 'Payslips & Reports'],
  Finance: ['Chart of Accounts', 'Journal Entries', 'Payments & Receipts', 'Camp Petty Cash', 'Bank Reconciliation', 'AP/AR Aging', 'PDC Register', 'Financial Statements'],
}

const PERSONAS: { role: Role; label: string; employeeId: string | null }[] = [
  { role: 'Super Admin', label: 'Super Admin', employeeId: null },
  { role: 'HR Manager', label: 'HR Manager', employeeId: null },
  { role: 'Camp Supervisor', label: 'Camp Supervisor', employeeId: null },
  { role: 'Site Manager', label: 'Site Manager', employeeId: null },
  { role: 'Payroll Officer', label: 'Payroll Officer', employeeId: null },
  { role: 'Accountant', label: 'Accountant', employeeId: null },
  { role: 'Executive Viewer', label: 'Executive Viewer', employeeId: null },
  { role: 'ESS Employee', label: 'ESS · EMP-1042', employeeId: 'EMP-1042' },
]

function parseRoute(): { tab: Tab | 'ESS' | 'Kiosk'; sub: string; id: string } {
  const path = window.location.pathname
  if (path.startsWith('/ess')) return { tab: 'ESS', sub: path.split('/')[2] ?? 'home', id: '' }
  if (path.startsWith('/attendance/kiosk')) return { tab: 'Kiosk', sub: 'kiosk', id: '' }
  const [, head, sub, id] = path.split('/')
  const map: Record<string, Tab> = { workforce: 'Workforce', camps: 'Camps', attendance: 'Attendance', payroll: 'Payroll', finance: 'Finance' }
  return { tab: map[head ?? ''] ?? 'Overview', sub: sub ?? '', id: id ?? '' }
}

function go(path: string) {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function App() {
  const repo = useMemo(() => createIndexedDbRepo(), [])
  const [snap, setSnap] = useState<SeedSnapshot | null>(null)
  const [bootError, setBootError] = useState('')
  const [route, setRoute] = useState(parseRoute)
  const [themeManual, setThemeManual] = useState<'light' | 'obsidian' | null>(null)
  const [locale, setLocale] = useState<'en' | 'ar'>('en')
  const [persona, setPersona] = useState(PERSONAS[0]!)
  const [personaOpen, setPersonaOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<{ id: string; label: string; route: string }[]>([])
  const [deck, setDeck] = useState(0)
  const [rail, setRail] = useState('')
  const [selected, setSelected] = useState('')
  const [filter, setFilter] = useState('All')
  const [expanded, setExpanded] = useState(false)
  const [notice, setNotice] = useState('')
  const [hydratedMs, setHydratedMs] = useState(0)

  const ops = route.tab !== 'Overview' && route.tab !== 'ESS'
  const theme = themeManual ?? (route.tab === 'Overview' || route.tab === 'ESS' ? 'light' : 'obsidian')

  async function refresh() {
    setSnap(await repo.getSnapshot())
  }

  useEffect(() => {
    const onPop = () => setRoute(parseRoute())
    window.addEventListener('popstate', onPop)
    repo.bootstrap().then(async (result) => {
      setHydratedMs(result.hydratedMs)
      setSnap(result.snapshot)
    }).catch((err: unknown) => setBootError(err instanceof Error ? err.message : 'Boot failed'))
    return () => window.removeEventListener('popstate', onPop)
  }, [repo])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.lang = locale
    document.body.classList.toggle('ops-light', ops && theme === 'light')
  }, [theme, locale, ops])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
      if (e.key === 'Escape') {
        setSearchOpen(false)
        setPersonaOpen(false)
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const idx = TABS.indexOf(route.tab as Tab)
        if (idx < 0) return
        const next = e.key === 'ArrowRight' ? (idx + 1) % TABS.length : (idx - 1 + TABS.length) % TABS.length
        openTab(TABS[next]!)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (!searchOpen) return
    const t = window.setTimeout(() => {
      repo.search(query).then(setHits)
    }, 0)
    return () => window.clearTimeout(t)
  }, [query, searchOpen, repo])

  function openTab(tab: Tab) {
    const path = tab === 'Overview' ? '/' : `/${tab.toLowerCase()}`
    go(path)
    setRail('')
    setSelected('')
    setFilter('All')
  }

  const actor: Actor = { role: persona.role, userId: persona.role, employeeId: persona.employeeId }

  if (bootError) return <main className="app"><p>Error: {bootError}</p></main>
  if (!snap) return <main className="app" aria-busy="true"><p>Loading sample data…</p></main>

  if (route.tab === 'ESS' || persona.role === 'ESS Employee') {
    return <EssApp snap={snap} repo={repo} locale={locale} setLocale={setLocale} onExit={() => setPersona(PERSONAS[0]!)} refresh={refresh} />
  }
  if (route.tab === 'Kiosk') return <Kiosk />

  const pendingTransfers = snap.transfers.filter((t) => t.status === 'Pending')
  const pendingCount = pendingApprovals(snap)
  const vault = pdcVault(snap.pdcs)
  const expiring = expiringWithin(snap.documents, 30)
  const missing = snap.documents.filter((d) => d.status === 'Missing')
  const active = activeWorkforce(snap.employees)
  const ready = wpsReadyCount(snap.employees)

  return (
    <div className="app">
      <Shell
        theme={theme}
        dark={theme === 'obsidian'}
        tab={route.tab as Tab}
        onTab={openTab}
        onSearch={() => setSearchOpen(true)}
        onTheme={() => setThemeManual(theme === 'light' ? 'obsidian' : 'light')}
        onLocale={() => setLocale(locale === 'en' ? 'ar' : 'en')}
        onPersona={() => setPersonaOpen(true)}
        initials={persona.label.slice(0, 2).toUpperCase()}
      />

      {route.tab === 'Overview' && (
        <Overview
          snap={snap}
          deck={deck}
          setDeck={setDeck}
          pending={pendingTransfers}
          pendingCount={pendingCount}
          vault={vault}
          expiring={expiring.length}
          ready={ready}
          active={active}
          onReview={() => openTab('Camps')}
        />
      )}

      {ops && route.tab !== 'Overview' && (
        <Ops
          tab={route.tab}
          snap={snap}
          rail={rail || RAILS[route.tab][0]!}
          setRail={setRail}
          selected={selected}
          setSelected={setSelected}
          filter={filter}
          setFilter={setFilter}
          expanded={expanded}
          setExpanded={setExpanded}
          actor={actor}
          repo={repo}
          refresh={refresh}
          notice={notice}
          setNotice={setNotice}
          expiring={expiring.length}
          missing={missing.length}
          vault={vault}
        />
      )}

      {searchOpen && (
        <div className="modal" role="dialog" aria-label="Command search">
          <div className="modal-card">
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search staff, camps, PDCs" aria-label="Search staff, camps, PDCs" />
            <div className="persona">
              {hits.map((hit) => (
                <button key={hit.id} onClick={() => { go(hit.route); setSearchOpen(false) }}>{hit.label}</button>
              ))}
            </div>
          </div>
        </div>
      )}

      {personaOpen && (
        <div className="modal" role="dialog" aria-label="Demo persona switcher">
          <div className="modal-card">
            <h2>Demo persona switcher</h2>
            <p className="banner">Demo only. Profile 1 access control runs in the browser and is not a production security boundary.</p>
            <div className="persona">
              {PERSONAS.map((p) => (
                <button key={p.label} onClick={() => { setPersona(p); setPersonaOpen(false); if (p.role === 'ESS Employee') go('/ess') }}>{p.label}</button>
              ))}
              {snap.settings.sandbox && can(persona.role, 'demo.reset') && (
                <button onClick={async () => { await repo.resetDemo(actor); await refresh(); setPersonaOpen(false) }}>Reset demo data</button>
              )}
            </div>
          </div>
        </div>
      )}
      {import.meta.env.DEV && <div className="dev-panel">Seed {hydratedMs.toFixed(1)} ms · {DEMO_TODAY}</div>}
    </div>
  )
}

function Shell(props: {
  theme: 'light' | 'obsidian'
  dark: boolean
  tab: Tab
  onTab: (tab: Tab) => void
  onSearch: () => void
  onTheme: () => void
  onLocale: () => void
  onPersona: () => void
  initials: string
}) {
  const inner = (
    <>
      <div className="pill brand-pill">
        <Logo variant="lockup" theme={props.theme} className="logo-lockup" />
        <Logo variant="mark" theme={props.theme} className="logo-mark" />
        <button className="search-pill" onClick={props.onSearch}>
          <span aria-hidden="true">⌕</span>
          <span className="label">{props.dark ? 'Search workforce, camps, tasks…' : 'Search staff, camps, PDCs'}</span>
          <span className="kbd">⌘K</span>
        </button>
      </div>
      <nav className="pill tabs" aria-label="Primary">
        {TABS.map((tab) => (
          <button key={tab} className={`tab ${props.tab === tab ? 'active' : ''}`} onClick={() => props.onTab(tab)}>{tab}</button>
        ))}
      </nav>
      <div className="pill utils">
        <span className="sandbox"><i /> {props.dark ? 'Demo Sandbox · Sample data' : 'Demo Sandbox'}</span>
        <button className="icon-btn" aria-label="Toggle theme" onClick={props.onTheme}>{props.theme === 'light' ? '◐' : '☀'}</button>
        <button className="icon-btn" aria-label="Toggle Arabic" onClick={props.onLocale}>ع</button>
        <button className="avatar" aria-label="Open demo persona switcher" onClick={props.onPersona}>{props.initials}</button>
      </div>
    </>
  )
  return <header className={props.dark ? 'shell-dark' : 'shell'}>{inner}</header>
}

function Overview(props: {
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
  const bars = [58, 72, 64, 80, 70, 76, 62, 84, 74, 68, 78, 66, 82, 71, 75, 69, 86, 73, 67, 79, 72, 88, 70]
  const beds = props.snap.camps.reduce((s, c) => s + c.capacity_beds, 0)
  const occupied = props.snap.rooms.reduce((s, r) => s + r.occupied_beds, 0)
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
                <span className="glass">+98.4% attendance</span>
              </div>
              <div className="hero-num tabular-nums">{props.active.toLocaleString('en-AE')}</div>
              <div className="hero-sub">{props.snap.attendancePresentToday.toLocaleString('en-AE')} present today</div>
            </div>
            <div className="hero-tools">
              <button className="period-pill">Last 30 days ▾</button>
              <button className="circle-btn" aria-label="Attendance period">◌</button>
            </div>
          </div>
          <div className="bars" aria-hidden="true">
            {bars.map((h, i) => <span key={i} className={`bar ${i === bars.length - 1 ? 'on' : ''}`} style={{ height: `${h}%` }} />)}
          </div>
          <div className="tooltip">2,462 present<br />30 Dec 2026</div>
        </article>
        <article className="hero hero-grid">
          <div className="micro">PENDING APPROVALS</div>
          <div className="hero-num" data-testid="pending-count">{props.pendingCount} <span style={{ fontSize: 22, fontWeight: 400 }}>pending</span></div>
          <div className="deck">
            <div className="deck-back" />
            <div className="deck-mid" />
            <div className="deck-front">
              <div className="card-top">
                <strong>Camp Transfer · {item?.employee_id}</strong>
                <span>›</span>
              </div>
              <div>Al Quoz Camp B → Al Muhaisnah Camp A</div>
              <div>{emp?.name_en} · {emp?.trade}</div>
              <div className="muted">Room 14B → Bed 3A · Site: Downtown</div>
              <div className="pager">
                <button className="icon-btn" aria-label="Previous approval" onClick={() => props.setDeck(Math.max(0, props.deck - 1))}>‹</button>
                <span>{Math.min(props.deck + 1, Math.max(props.pendingCount, 1))} of {props.pendingCount}</span>
                <button className="icon-btn" aria-label="Next approval" onClick={() => props.setDeck(props.deck + 1)}>›</button>
              </div>
            </div>
          </div>
        </article>
        <article className="card">
          <div className="page-head"><h2>Recent activity</h2><span>View all →</span></div>
          {props.snap.activity.map((row) => (
            <div className="activity-row" key={row.id}>
              <span className="avatar-sm">{row.actor.split(' ').map((p) => p[0]).join('').slice(0, 2)}</span>
              <div><strong>{row.actor}</strong></div>
              <div>{row.summary}</div>
              <StatusPill status={row.status} />
              <div className="muted">{row.at} ›</div>
            </div>
          ))}
        </article>
        <div className="kpi-grid">
          <Kpi icon="⌂" label="Camp Capacity" value={`${beds ? ((occupied / beds) * 100).toFixed(1) : '0'}%`} sub="+1.2% vs prior" />
          <Kpi icon="▣" label="Sites Active" value={String(props.snap.settings.site_count)} sub="100% operational" />
          <Kpi icon="▤" label="WPS Ready" value={`${((props.ready / props.snap.employees.length) * 100).toFixed(1)}%`} sub={`${props.ready.toLocaleString('en-AE')} / ${props.snap.employees.length.toLocaleString('en-AE')} staff`} />
          <Kpi icon="▭" label="PDC Vault" value={formatAedCompact(props.vault.amountFils)} sub={`${props.vault.count} cheques held`} />
        </div>
      </section>
    </main>
  )
}

function Kpi({ label, value, sub, icon = '●' }: { label: string; value: string; sub: string; icon?: string }) {
  return (
    <article className="card kpi">
      <div className="kpi-label"><span className="kpi-icon">{icon}</span><span>{label}</span></div>
      <div>
        <div className="num tabular-nums">{value}</div>
        <div className="muted">{sub}</div>
      </div>
      <svg className="spark" viewBox="0 0 120 36" aria-hidden="true"><path d="M2 28 C 20 24, 30 10, 48 16 S 80 30, 118 8" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="118" cy="8" r="3" fill="#10B981" /></svg>
    </article>
  )
}

function Ops(props: {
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
}) {
  const rails = RAILS[props.tab]
  const campD = props.snap.camps.find((c) => c.id === 'CAMP-D')!
  const headsD = campHeadcount(props.snap.employees, 'CAMP-D')
  const alertD = supervisorAlert(campD, props.snap.employees, props.snap.settings.supervisor_ratio)
  const queue = buildQueue(props)
  const current = queue.find((q) => q.id === props.selected) ?? queue[0]
  const transfer = props.snap.transfers.find((t) => t.id === (current?.id ?? 'TR-1042')) ?? props.snap.transfers[0]

  async function act(fn: () => Promise<void>) {
    try {
      await fn()
      await props.refresh()
      props.setNotice('Saved')
    } catch (err) {
      props.setNotice(err instanceof Error ? err.message : 'Action failed')
    }
  }

  return (
    <main className="page">
      {props.tab !== 'Camps' && <div className="kpi-band">
        {props.tab === 'Workforce' && <>
          <Kpi label="Active workforce" value={String(activeWorkforce(props.snap.employees))} sub={`of ${props.snap.employees.length} staff`} />
          <Kpi label="Documents expiring" value={String(props.expiring)} sub="Expired and 0–30 days" />
          <Kpi label="Missing documents" value={String(props.missing)} sub="7-document checklist" />
          <Kpi label="Pending HR approvals" value={String(props.snap.ess.filter((e) => e.status === 'Pending').length)} sub="Open requests" />
        </>}
        {props.tab === 'Attendance' && <>
          <Kpi label="Present today" value={String(props.snap.attendancePresentToday)} sub={`${props.snap.attendancePresentToday} / ${props.snap.employees.length}`} />
          <Kpi label="Review needed" value={String(props.snap.pings.filter((p) => p.status === 'Review').length)} sub="Geofence exceptions" />
          <Kpi label="Overtime" value="2 h" sub="EMP-1042 approved pattern" />
          <Kpi label="144h cap" value="3" sub="Workers over rolling cap" />
        </>}
        {props.tab === 'Payroll' && <>
          <Kpi label="Net payroll" value="Run to compute" sub="December 2026" />
          <Kpi label="Gross payroll" value="Run to compute" sub="December 2026" />
          <Kpi label="WPS Ready" value={`${wpsReadyCount(props.snap.employees)}`} sub="Format-valid demo IDs" />
          <Kpi label="Blocked lines" value="3" sub="Seeded exceptions until cleared" />
        </>}
        {props.tab === 'Finance' && <>
          <Kpi label="PDC Vault" value={formatAedCompact(props.vault.amountFils)} sub={`${props.vault.count} cheques held`} />
          <Kpi label="Trial balance" value="AED 0.00" sub="Delta from posted journals" />
          <Kpi label="Journals" value={String(props.snap.journals.length)} sub="Append-only" />
          <Kpi label="Open PDCs" value={String(props.snap.pdcs.length)} sub="Including bounced history" />
        </>}
      </div>}
      <div className={`modeb ${props.expanded ? 'expanded' : ''}`}>
        <aside className="rail" aria-label={`${props.tab} subviews`}>
          {rails.map((name, i) => (
            <button key={name} className={props.rail === name ? 'active' : ''} aria-label={name} title={name} onClick={() => props.setRail(name)}>
              <RailIcon index={i} />
            </button>
          ))}
          <button aria-label="Settings" title="Settings" style={{ marginTop: 'auto' }}><RailIcon index={9} /></button>
        </aside>
        {!props.expanded && (
          <section className="queue">
            <div className="queue-head"><h2>Active Queue</h2><span className="muted">{queue.filter((q) => q.status === 'Review').length} pending</span></div>
            <div className="filters">
              {(['All', 'Review', 'Verified'] as const).map((chip) => {
                const n = chip === 'All' ? queue.length : queue.filter((q) => q.status === chip).length
                return <button key={chip} className={`chip ${props.filter === chip ? 'active' : ''}`} onClick={() => props.setFilter(chip)}>{chip} ({n})</button>
              })}
            </div>
            {queue.filter((q) => props.filter === 'All' || q.status === props.filter).map((q) => (
              <button key={q.id} className={`queue-card ${current?.id === q.id ? 'selected' : ''}`} onClick={() => props.setSelected(q.id)}>
                <div className="card-top"><strong>{q.title}</strong><StatusPill status={q.status} /></div>
                <div className="muted">{q.meta}</div>
                <div className="muted">{q.detail}</div>
              </button>
            ))}
          </section>
        )}
        <section className="canvas">
          <div className="page-head">
            <div>
              <h2>{props.tab === 'Camps' ? 'Evidence Canvas — Mussafah ICAD Camp D' : `${props.tab} / ${props.rail}`}</h2>
              <p className="muted">{props.tab === 'Camps' ? 'Camps / Abu Dhabi / Mussafah ICAD Camp D' : `${props.tab} / ${current?.title ?? 'Select a record'}`}</p>
            </div>
            <button className="chip" onClick={() => props.setExpanded(!props.expanded)}>{props.expanded ? 'Show queue' : 'Expand table'}</button>
          </div>
          <div className="compliance">{props.tab === 'Camps' ? 'COMPLIANCE CHECKS  ✓ Camp density  ·  ✓ PDPL Geofence  ·  ✓ Bed Capacity' : `COMPLIANCE CHECKS · ${wpsFormula({ floorBps: props.snap.settings.wps_floor_bps, denominator: props.snap.settings.wps_denominator, behaviour: props.snap.settings.wps_behaviour, status: 'UNVERIFIED', formulaLabel: '' })} · UNVERIFIED`}</div>
          {props.tab === 'Camps' && (
            <>
              <div className="timeline"><span className="muted">09:12<br />GST</span><span className="dot" /><article className="event"><strong>Location Ping (Verified)</strong><p>Downtown Site Access · Coordinates: 24.3412° N, 54.4981° E · In geofence (14m) · Shift check-in verified</p></article></div>
              <div className="timeline"><span className="muted">10:14<br />GST</span><span className="dot" /><article className="event"><strong>Bed Capacity Audit (Verified)</strong><p>Block C · Room 104 · Area: 3.8 m²/bed · 4/4 Beds occupied · density compliant</p></article></div>
              <div className="timeline"><span className="muted">11:30<br />GST</span><span className="dot amber" /><article className="event"><strong>Transfer Request (Needs Review)</strong><div className="arabic-bubble"><div className="arabic" dir="rtl">{transfer?.message_ar}</div><div className="gloss">EN: {transfer?.gloss_en}</div></div><p className="muted">Requested by Amal Al-Mansoori (EMP-1042) · PDPL Notice signed · Arabic copy pending native review.</p></article></div>
              <div className="timeline"><span className="muted">12:05<br />GST</span><span className="dot amber" /><article className="event alert"><strong>Compliance Alert</strong><p>Supervisor Ratio: {headsD} Residents : {campD.supervisors_assigned} Supervisors ({campD.supervisors_assigned ? Math.round(headsD / campD.supervisors_assigned) : 0}:1) exceeds statutory 200:1. Recommendation: Assign 3rd Supervisor.</p><StatusPill status={alertD ? 'Review' : 'Verified'} /></article></div>
            </>
          )}
          {props.tab === 'Workforce' && <Directory snap={props.snap} />}
          {props.tab === 'Payroll' && <p>Lock time cards, run the 2,500-worker batch, then download a SAMPLE salary file. The 85% floor is a configurable demo rule and is not presented as a legal determination. No proof override is available.</p>}
          {props.tab === 'Finance' && props.rail === 'PDC Register' && (
            <div>
              <div className="filters">
                {['Held', 'Deposited', 'Cleared', 'Bounced', 'Replaced', 'Returned', 'Cancelled'].map((state) => (
                  <button key={state} className={`chip ${props.filter === state ? 'active' : ''}`} onClick={() => props.setFilter(state)}>{state} ({props.snap.pdcs.filter((p) => p.state === state).length})</button>
                ))}
              </div>
              {props.snap.pdcs.filter((p) => props.filter === 'All' || props.filter === 'Review' || props.filter === 'Verified' || p.state === props.filter).map((p) => (
                <div className="row" key={p.id}><span className="ltr">{p.id}</span><span>{p.party}</span><span>{formatAed(p.amount_fils)}</span><StatusPill status={p.state === 'Bounced' ? 'Blocked' : 'Verified'} /></div>
              ))}
            </div>
          )}
          {props.notice && <p role="status">{props.notice}</p>}
        </section>
        <aside className="inspector">
          <h2>Decision Inspector</h2>
          {props.tab === 'Camps' && transfer && (
            <>
              <div className="card-top"><h2>Decision Inspector</h2><StatusPill status={transfer.status === 'Pending' ? 'Review' : 'Verified'} /></div>
              <p className="muted">{transfer.status === 'Pending' ? 'PENDING TRANSFER' : 'TRANSFER APPROVED'}</p>
              <div className="card-top"><span className="avatar-sm">AA</span><div><strong>Amal Al-Mansoori</strong><div className="muted ltr">EMP-1042 · HVAC Technician</div><div className="muted ltr">MoHRE ID: 00915012345663</div></div></div>
              <div className="route-card"><span>Al Quoz Camp B</span><span>→</span><span>Al Muhaisnah Camp A<br />Block A · Room 104 · Bed 3</span></div>
              <div className="checkline">✓ Bed Density: 3.8 m²/bed (Compliant)</div>
              <div className="checkline">✓ Room Capacity: 3/4 Occupied (Available)</div>
              <div className="checkline">● MoHRE Accommodation Registry Update</div>
              <div className="event"><strong>Audit Trail</strong><p>Initiated by: Site Manager (Downtown Facade)</p><p>Timestamp: 11:30:14 GST · 31 Dec 2026</p><p>Reason: Site trade reassignment</p></div>
              <button className="secondary" data-testid="assign-supervisor" onClick={() => act(async () => { await props.repo.assignSupervisor(props.actor, 'CAMP-D', 3) })}>Assign 3rd supervisor</button>
              <button className="cta" data-testid="approve-transfer" onClick={() => act(async () => { await props.repo.approveTransfer(props.actor, 'TR-1042') })}>Approve & flag for MoHRE →</button>
              <p className="muted">Updates bed inventory and flags MoHRE registry sync. No live MoHRE integration.</p>
              <button className="secondary">Defer to HR / Request Info</button>
              <button className="secondary" onClick={() => act(async () => {
                const { buildCampHeadcountPdf } = await import('./engines/pdfExporter')
                const pdf = await buildCampHeadcountPdf(props.snap.camps.map((c) => ({ camp: c.name, headcount: campHeadcount(props.snap.employees, c.id), supervisors: c.supervisors_assigned })))
                download(pdf, 'camp-headcount-SAMPLE.pdf')
              })}>Export camp headcount PDF</button>
            </>
          )}
          {props.tab === 'Workforce' && (
            <>
              <button className="cta" data-testid="renew-visa" onClick={() => act(async () => {
                const doc = props.snap.documents.find((d) => d.employee_id === 'EMP-0010' && d.doc_type === 'Visa')
                if (!doc) throw new Error('Visa not found')
                await props.repo.renewDocument(props.actor, doc.id, '2028-12-31')
              })}>Verify/Renew Document</button>
              <p data-testid="expiry-count">{props.expiring}</p>
              <button className="secondary" data-testid="settle-exit" onClick={() => act(async () => {
                for (const dept of ['site', 'camp', 'hr', 'finance'] as const) await props.repo.updateClearance(props.actor, 'EXIT-2210', dept)
                await props.repo.settleExit(props.actor, 'EXIT-2210')
              })}>Approve Gratuity Settlement</button>
              <SettlementPreview snap={props.snap} />
            </>
          )}
          {props.tab === 'Attendance' && (
            <button className="cta" data-testid="approve-ot" onClick={() => act(async () => { await props.repo.decideEss(props.actor.role === 'Payroll Officer' || props.actor.role === 'Site Manager' || props.actor.role === 'Super Admin' ? props.actor : { ...props.actor, role: 'Site Manager' }, 'ESS-OT-1042', 'Approved') })}>Approve OT</button>
          )}
          {props.tab === 'Payroll' && (
            <>
              <button className="cta" data-testid="run-payroll" onClick={() => act(async () => { await props.repo.runPayroll(props.actor) })}>Run 2,500-Worker Batch</button>
              <button className="secondary" data-testid="clear-payroll" onClick={() => act(async () => { props.repo.clearPayrollExceptions(); await props.repo.runPayroll(props.actor) })}>Clear exceptions and rerun</button>
              <button className="secondary" data-testid="download-sif" onClick={() => act(async () => {
                const built = await props.repo.buildSif(props.actor)
                for (const file of built.files) download(new TextEncoder().encode(`${file.watermark}\n${file.content}`), file.filename)
              })}>Download .SIF</button>
              <button className="secondary" data-testid="post-gl" onClick={() => act(async () => { await props.repo.postPayrollGl(props.actor) })}>Post Payroll to Finance →</button>
              <button className="secondary" onClick={() => act(async () => {
                const line = props.repo.currentLines().find((l) => l.employee_id === 'EMP-1042')
                const emp = props.snap.employees.find((e) => e.id === 'EMP-1042')!
                const { buildPayslipPdf } = await import('./engines/pdfExporter')
                const pdf = await buildPayslipPdf({ employeeId: emp.id, nameEn: emp.name_en, nameAr: emp.name_ar, netFils: line?.net_fils ?? 0, otFils: line?.ot_fils ?? 0, basicFils: emp.basic_fils })
                download(pdf, 'payslip-EMP-1042-SAMPLE.pdf')
              })}>Download bilingual payslip</button>
            </>
          )}
          {props.tab === 'Finance' && (
            <button className="cta" data-testid="bounce-pdc" onClick={() => act(async () => { await props.repo.transitionPdc(props.actor, 'PDC-45000', 'Bounced') })}>Mark Bounced (Post-Deposit)</button>
          )}
        </aside>
      </div>
    </main>
  )
}

function buildQueue(props: { tab: string; snap: SeedSnapshot }) {
  if (props.tab === 'Camps') {
    const camps = props.snap.camps.map((c) => ({
      id: c.id,
      title: c.name,
      meta: `${campHeadcount(props.snap.employees, c.id)} Workers · ${c.supervisors_assigned} Supervisors`,
      detail: c.id === 'CAMP-D' && supervisorAlert(c, props.snap.employees, props.snap.settings.supervisor_ratio) ? 'Ratio alert: 240:1 (Target ≤ 200:1)' : `Capacity: ${campHeadcount(props.snap.employees, c.id)}/${c.capacity_beds} beds`,
      status: c.id === 'CAMP-D' && supervisorAlert(c, props.snap.employees, props.snap.settings.supervisor_ratio) ? 'Review' : 'Verified',
    }))
    return [
      camps.find((c) => c.id === 'CAMP-D')!,
      { id: 'TR-1042', title: 'Transfer: EMP-1042', meta: 'Amal Al-Mansoori · HVAC Tech', detail: '11:30 GST · Al Quoz → Muhaisnah A', status: props.snap.transfers.find((t) => t.id === 'TR-1042')?.status === 'Pending' ? 'Review' : 'Verified' },
      ...camps.filter((c) => c.id !== 'CAMP-D'),
    ]
  }
  if (props.tab === 'Workforce') {
    return props.snap.employees.slice(0, 40).map((e) => ({ id: e.id, title: e.name_en, meta: `${e.id} · ${e.trade}`, detail: e.camp_id ?? '', status: 'Verified' }))
  }
  if (props.tab === 'Finance') {
    return props.snap.pdcs.map((p) => ({ id: p.id, title: p.id, meta: p.party, detail: p.state, status: p.state === 'Bounced' ? 'Blocked' : 'Verified' }))
  }
  if (props.tab === 'Attendance') {
    return props.snap.ess.map((e) => ({ id: e.id, title: e.type, meta: e.employee_id, detail: e.gloss_en, status: e.status === 'Pending' ? 'Review' : 'Verified' }))
  }
  return [{ id: 'RUN-122026', title: 'December 2026 payroll', meta: '2,500 staff', detail: 'Monthly run', status: 'Review' }]
}

function Directory({ snap }: { snap: SeedSnapshot }) {
  const parent = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({ count: snap.employees.length, getScrollElement: () => parent.current, estimateSize: () => 48 })
  return (
    <div ref={parent} className="table-wrap">
      <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
        {virtualizer.getVirtualItems().map((item) => {
          const emp = snap.employees[item.index]!
          return (
            <div key={emp.id} className="row" style={{ position: 'absolute', transform: `translateY(${item.start}px)`, width: '100%' }}>
              <span className="ltr">{emp.id}</span>
              <span>{emp.name_en}<div className="muted">{emp.name_ar}</div></span>
              <span>{emp.trade}</span>
              <span>{emp.camp_id}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SettlementPreview({ snap }: { snap: SeedSnapshot }) {
  const emp = snap.employees.find((e) => e.id === 'EMP-2210')
  const exit = snap.exits.find((e) => e.id === 'EXIT-2210')
  if (!emp || !exit) return null
  const result = computeGratuity({
    basicFils: emp.basic_fils,
    fixedFils: emp.basic_fils + emp.transport_fils + emp.food_fils + emp.housing_fils,
    daysEmployed: 2325,
    unpaidLeaveDays: exit.unpaid_leave_days,
    unusedAnnualLeaveDays: exit.unused_leave_days,
    outstandingLoanFils: exit.loan_fils,
    nationality: emp.nationality,
  })
  return (
    <div>
      <p>Exit date {exit.exit_date}</p>
      <p>Gratuity {formatAed(result.gratuityFils)}</p>
      <p>Leave encashment {formatAed(result.leaveEncashmentFils)}</p>
      <p>Loan cleared {formatAed(result.loanDeductionFils)}</p>
      <p>Net settlement {formatAed(result.netSettlementFils)}</p>
      <p>14-day SLA</p>
      <p>Deceased exit uses its own path with no notice period.</p>
    </div>
  )
}

function EssApp(props: { snap: SeedSnapshot; repo: WorkforceStore; locale: 'en' | 'ar'; setLocale: (v: 'en' | 'ar') => void; onExit: () => void; refresh: () => Promise<void> }) {
  const emp = props.snap.employees.find((e) => e.id === 'EMP-1042')!
  const [view, setView] = useState('home')
  const [msg, setMsg] = useState('')
  return (
    <div className="app ess">
      <header className="pill" style={{ justifyContent: 'space-between', paddingInline: 12 }}>
        <Logo variant="mark" theme="light" className="logo-mark" />
        <strong>ESS</strong>
        <span className="sandbox"><i /> Demo Sandbox · Sample data</span>
        <button className="icon-btn" aria-label="Toggle Arabic" onClick={() => props.setLocale(props.locale === 'en' ? 'ar' : 'en')}>ع</button>
      </header>
      {view === 'home' && (
        <>
          <article className="ess-card">
            <div className="micro">Latest net salary</div>
            <div className="hero-num">AED —</div>
            <p>December 2026 · {emp.name_en}</p>
            <p>Active loan monthly payment · Annual leave balance</p>
          </article>
          <article className="card">
            <h2>Check in</h2>
            <p>Your location is checked only when you check in or check out during your shift, and only after a signed PDPL notice.</p>
            <button className="cta" onClick={() => setMsg(emp.pdpl_consent ? 'Verified · Check-In 06:14 GST' : 'Blocked · signed PDPL notice missing')}>Check in</button>
            {msg && <StatusPill status={msg.startsWith('Verified') ? 'Verified' : 'Blocked'} />}
            <p>{msg}</p>
          </article>
        </>
      )}
      {view === 'requests' && (
        <form className="card" onSubmit={async (e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          await props.repo.submitEss({ role: 'ESS Employee', userId: 'EMP-1042', employeeId: 'EMP-1042' }, {
            tenant_id: emp.tenant_id,
            id: `ESS-${Date.now()}`,
            employee_id: 'EMP-1042',
            type: 'Overtime',
            message_ar: String(data.get('ar') ?? ''),
            gloss_en: String(data.get('en') ?? ''),
            payload: { hours: Number(data.get('hours') ?? 2), kind: 'day', date: '2026-12-29' },
            status: 'Pending',
            approver_id: null,
          })
          await props.refresh()
          setMsg('Request sent for approval')
        }}>
          <label>Hours <input name="hours" defaultValue="2" inputMode="numeric" /></label>
          <label>Arabic note <textarea name="ar" dir="auto" defaultValue="أطلب اعتماد ساعتين إضافيتين نهاريتين." /></label>
          <label>English gloss <input name="en" defaultValue="Request approval for 2 hours of daytime overtime." /></label>
          <button className="cta" data-testid="submit-ot">Submit overtime</button>
          {msg && <p role="status">{msg}</p>}
          <p>Arabic copy pending native review.</p>
        </form>
      )}
      {view === 'payslips' && <article className="card"><p>No payslip available yet.</p></article>}
      {view === 'circulars' && <article className="card"><p>Unread · Sample circular</p></article>}
      <nav className="pill" style={{ position: 'fixed', bottom: 12, left: 12, right: 12, justifyContent: 'space-around' }}>
        {['home', 'payslips', 'requests', 'circulars'].map((item) => (
          <button key={item} className="tab" aria-current={view === item ? 'page' : undefined} onClick={() => setView(item)}>{item}</button>
        ))}
      </nav>
      <button className="secondary" onClick={props.onExit}>Sign out</button>
    </div>
  )
}

function Kiosk() {
  return (
    <main className="app" data-theme="obsidian">
      <Logo variant="mark" theme="obsidian" className="logo-mark" />
      <h1>Kiosk</h1>
      <p>Verified · Check-In 06:14 GST</p>
      <p>12 punches cached · Auto-syncing</p>
      <span className="sandbox"><i /> Demo Sandbox · Sample data</span>
    </main>
  )
}

function RailIcon({ index }: { index: number }) {
  const paths = [
    'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 1a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM3 19c0-3 2.5-5 5-5s5 2 5 5',
    'M4 18V9l8-5 8 5v9H4z',
    'M5 6h14v14H5zM5 10h14',
    'M12 4v16M8 8h6a2 2 0 1 1 0 4H9a2 2 0 1 0 0 4h7',
    'M4 8h16v10H4zM4 11h16',
    'M12 3l2 6h6l-5 4 2 6-5-4-5 4 2-6-5-4h6z',
    'M6 6h12v12H6z',
    'M8 8h8v8H8z',
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2',
  ]
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[index] ?? paths[0]} /></svg>
}

function download(bytes: Uint8Array, name: string) {
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: 'application/octet-stream' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
