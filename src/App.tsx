import { useEffect, useMemo, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Logo } from './brand/Logo'
import { DEMO_TODAY, formatDubaiLong } from './config/demoClock'
import { wpsFormula } from './config/wpsGateConfig'
import { createIndexedDbRepo } from './db/indexedDbAdapter'
import { activeWorkforce, campHeadcount, expiringWithin, pdcVault, supervisorAlert, wpsReadyCount } from './db/metrics'
import type { Actor } from './db/repository'
import type { SeedSnapshot } from './db/schema'
import { formatAed, formatAedCompact } from './engines/money'
import { computeGratuity } from './engines/uaeGratuity'
import { buildCampHeadcountPdf, buildPayslipPdf } from './engines/pdfExporter'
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
      <p className="banner">Seed hydration {hydratedMs.toFixed(1)} ms · Demo clock {DEMO_TODAY} Asia/Dubai</p>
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
        <button className="search-trigger" onClick={props.onSearch}>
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
        <span className="sandbox"><i /> Demo Sandbox · Sample data</span>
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
  vault: { count: number; amountFils: number }
  expiring: number
  ready: number
  active: number
  onReview: () => void
}) {
  const item = props.pending[props.deck % Math.max(props.pending.length, 1)]
  const emp = props.snap.employees.find((e) => e.id === item?.employee_id)
  const bars = [62, 70, 66, 74, 80, 72, 68, 76, 84, 78, 71, 69, 75, 82, 77, 73, 79, 85, 80, 74, 70, 76, 81, 77, 72, 78, 83, 79, 88, 74]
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
        <article className="hero">
          <div className="hero-copy">
            <div className="micro">TOTAL ACTIVE WORKFORCE</div>
            <div className="hero-num tabular-nums">{props.active.toLocaleString('en-AE')}</div>
            <div className="hero-sub">{props.snap.attendancePresentToday.toLocaleString('en-AE')} present today</div>
            <span className="glass">+98.4% attendance</span>
          </div>
          <div className="lollipops" aria-hidden="true">
            {bars.map((h, i) => <span key={i} className={`stem ${i === bars.length - 2 ? 'active' : ''}`} style={{ height: `${h}%` }} />)}
          </div>
          <div className="tooltip">2,462 present<br />30 Dec 2026</div>
        </article>
        <article className="hero">
          <div className="hero-copy">
            <div className="micro">PENDING APPROVALS</div>
            <div className="hero-num">{props.pending.length} <span style={{ fontSize: 22 }}>pending</span></div>
          </div>
          <div className="deck">
            <div className="deck-back" />
            <div className="deck-mid" />
            <div className="deck-front">
              <strong>Camp Transfer · {item?.employee_id}</strong>
              <div>Al Quoz Camp B → Al Muhaisnah Camp A</div>
              <div>{emp?.name_en}</div>
              <div className="muted">Room 14B → Bed 3A · Site: Downtown</div>
              <div className="pager">
                <button className="icon-btn" aria-label="Previous approval" onClick={() => props.setDeck(Math.max(0, props.deck - 1))}>‹</button>
                <span>{Math.min(props.deck + 1, props.pending.length)} of {props.pending.length}</span>
                <button className="icon-btn" aria-label="Next approval" onClick={() => props.setDeck(props.deck + 1)}>›</button>
              </div>
            </div>
          </div>
        </article>
        <article className="card">
          <div className="page-head"><h2>Recent activity</h2><span>View all →</span></div>
          {props.snap.activity.map((row) => (
            <div className="activity-row" key={row.id}>
              <div><strong>{row.actor}</strong></div>
              <div>{row.summary}</div>
              <StatusPill status={row.status} />
              <div className="muted">{row.at} ›</div>
            </div>
          ))}
        </article>
        <div className="kpi-grid">
          <Kpi label="Camp Capacity" value="94.2%" sub="+1.2% vs prior" />
          <Kpi label="Sites Active" value={String(props.snap.settings.site_count)} sub="100% operational" />
          <Kpi label="WPS Ready" value={`${((props.ready / props.snap.employees.length) * 100).toFixed(1)}%`} sub={`${props.ready.toLocaleString('en-AE')} / ${props.snap.employees.length.toLocaleString('en-AE')} staff`} />
          <Kpi label="PDC Vault" value={formatAedCompact(props.vault.amountFils)} sub={`${props.vault.count} cheques held`} />
        </div>
      </section>
      <p className="banner">Document expiries in 30 days: {props.expiring}. Counts are computed from the demo repository.</p>
    </main>
  )
}

function Kpi({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <article className="card kpi">
      <div className="muted">{label}</div>
      <div className="num tabular-nums">{value}</div>
      <div className="muted">{sub}</div>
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
      <div className="kpi-band">
        {props.tab === 'Workforce' && <>
          <Kpi label="Active workforce" value={String(activeWorkforce(props.snap.employees))} sub={`of ${props.snap.employees.length} staff`} />
          <Kpi label="Documents expiring" value={String(props.expiring)} sub="Expired and 0–30 days" />
          <Kpi label="Missing documents" value={String(props.missing)} sub="7-document checklist" />
          <Kpi label="Pending HR approvals" value={String(props.snap.ess.filter((e) => e.status === 'Pending').length)} sub="Open requests" />
        </>}
        {props.tab === 'Camps' && props.snap.camps.slice(0, 4).map((camp) => (
          <Kpi key={camp.id} label={camp.name} value={String(campHeadcount(props.snap.employees, camp.id))} sub={`${camp.supervisors_assigned} supervisors`} />
        ))}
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
      </div>
      <div className={`modeb ${props.expanded ? 'expanded' : ''}`}>
        <aside className="rail" aria-label={`${props.tab} subviews`}>
          {rails.map((name) => (
            <button key={name} className={props.rail === name ? 'active' : ''} aria-label={name} title={name} onClick={() => props.setRail(name)}>{name.slice(0, 1)}</button>
          ))}
        </aside>
        {!props.expanded && (
          <section className="queue">
            <h2>Active Queue</h2>
            <div className="filters">
              {['All', 'Review', 'Verified'].map((chip) => (
                <button key={chip} className={`chip ${props.filter === chip ? 'active' : ''}`} onClick={() => props.setFilter(chip)}>{chip}</button>
              ))}
            </div>
            {queue.filter((q) => props.filter === 'All' || q.status === props.filter).map((q) => (
              <button key={q.id} className={`queue-card ${current?.id === q.id ? 'selected' : ''}`} onClick={() => props.setSelected(q.id)}>
                <strong>{q.title}</strong>
                <div className="muted">{q.meta}</div>
                <StatusPill status={q.status} />
              </button>
            ))}
          </section>
        )}
        <section className="canvas">
          <div className="page-head">
            <div>
              <h2>{props.tab} / {props.rail}</h2>
              <p className="muted">{props.tab} / {current?.title ?? 'Select a record'}</p>
            </div>
            <button className="chip" onClick={() => props.setExpanded(!props.expanded)}>{props.expanded ? 'Show queue' : 'Expand table'}</button>
          </div>
          <div className="compliance">COMPLIANCE CHECKS · PDPL consent · density · supervisor ratio · WPS floor · {wpsFormula({ floorBps: props.snap.settings.wps_floor_bps, denominator: props.snap.settings.wps_denominator, behaviour: props.snap.settings.wps_behaviour, status: 'UNVERIFIED', formulaLabel: '' })} · UNVERIFIED</div>
          {props.tab === 'Camps' && (
            <>
              <article className="event">
                <strong>Mussafah ICAD Camp D</strong>
                <p>{headsD} workers · {campD.supervisors_assigned} supervisors</p>
                {alertD && <p>Ratio alert: {(headsD / campD.supervisors_assigned).toFixed(0)}:1 vs target ≤ {props.snap.settings.supervisor_ratio}:1</p>}
                <StatusPill status={alertD ? 'Review' : 'Verified'} />
              </article>
              <article className="event">
                <div className="arabic" dir="rtl">{transfer?.message_ar}</div>
                <div className="gloss">EN: {transfer?.gloss_en}</div>
                <p className="muted">Arabic copy pending native review.</p>
              </article>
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
              <StatusPill status={transfer.status === 'Pending' ? 'Review' : 'Verified'} />
              <p>{props.snap.employees.find((e) => e.id === transfer.employee_id)?.name_en}</p>
              <p className="ltr">{transfer.employee_id}</p>
              <div className="route-card"><span>Al Quoz Camp B</span><span>→</span><span>Al Muhaisnah Camp A</span></div>
              <button className="cta" onClick={() => act(async () => { await props.repo.assignSupervisor(props.actor, 'CAMP-D', 3) })}>Assign 3rd supervisor</button>
              <button className="cta" onClick={() => act(async () => { await props.repo.approveTransfer(props.actor, transfer.id) })}>Approve & flag for MoHRE</button>
              <p className="muted">MVP raises a flag only. No MoHRE integration.</p>
              <button className="secondary">Defer to HR / Request Info</button>
              <button className="secondary" onClick={() => act(async () => {
                const pdf = await buildCampHeadcountPdf(props.snap.camps.map((c) => ({ camp: c.name, headcount: campHeadcount(props.snap.employees, c.id), supervisors: c.supervisors_assigned })))
                download(pdf, 'camp-headcount-SAMPLE.pdf')
              })}>Export camp headcount PDF</button>
            </>
          )}
          {props.tab === 'Workforce' && (
            <>
              <button className="cta" onClick={() => act(async () => {
                const doc = props.snap.documents.find((d) => d.employee_id === 'EMP-0010' && d.doc_type === 'Visa')
                if (!doc) throw new Error('Visa not found')
                await props.repo.renewDocument(props.actor, doc.id, '2028-12-31')
              })}>Verify/Renew Document</button>
              <button className="secondary" onClick={() => act(async () => {
                for (const dept of ['site', 'camp', 'hr', 'finance'] as const) await props.repo.updateClearance(props.actor, 'EXIT-2210', dept)
                await props.repo.settleExit(props.actor, 'EXIT-2210')
              })}>Approve Gratuity Settlement</button>
              <SettlementPreview snap={props.snap} />
            </>
          )}
          {props.tab === 'Attendance' && (
            <button className="cta" onClick={() => act(async () => { await props.repo.decideEss({ ...props.actor, role: 'Site Manager' }, 'ESS-OT-1042', 'Approved') })}>Approve OT</button>
          )}
          {props.tab === 'Payroll' && (
            <>
              <button className="cta" onClick={() => act(async () => { await props.repo.runPayroll(props.actor) })}>Run 2,500-Worker Batch</button>
              <button className="secondary" onClick={() => act(async () => { props.repo.clearPayrollExceptions(); await props.repo.runPayroll(props.actor) })}>Clear exceptions and rerun</button>
              <button className="secondary" onClick={() => act(async () => {
                const built = await props.repo.buildSif(props.actor)
                for (const file of built.files) download(new TextEncoder().encode(`${file.watermark}\n${file.content}`), file.filename)
              })}>Download .SIF</button>
              <button className="secondary" onClick={() => act(async () => { await props.repo.postPayrollGl(props.actor) })}>Post Payroll to Finance →</button>
              <button className="secondary" onClick={() => act(async () => {
                const line = props.repo.currentLines().find((l) => l.employee_id === 'EMP-1042')
                const emp = props.snap.employees.find((e) => e.id === 'EMP-1042')!
                const pdf = await buildPayslipPdf({ employeeId: emp.id, nameEn: emp.name_en, nameAr: emp.name_ar, netFils: line?.net_fils ?? 0, otFils: line?.ot_fils ?? 0, basicFils: emp.basic_fils })
                download(pdf, 'payslip-EMP-1042-SAMPLE.pdf')
              })}>Download bilingual payslip</button>
            </>
          )}
          {props.tab === 'Finance' && (
            <button className="cta" onClick={() => act(async () => { await props.repo.transitionPdc(props.actor, 'PDC-45000', 'Bounced') })}>Mark Bounced (Post-Deposit)</button>
          )}
        </aside>
      </div>
    </main>
  )
}

function buildQueue(props: { tab: string; snap: SeedSnapshot }) {
  if (props.tab === 'Camps') {
    return props.snap.camps.map((c) => ({
      id: c.id === 'CAMP-B' ? 'TR-1042' : c.id,
      title: c.id === 'CAMP-B' ? 'Transfer: EMP-1042' : c.name,
      meta: `${campHeadcount(props.snap.employees, c.id)} workers`,
      status: c.id === 'CAMP-D' && supervisorAlert(c, props.snap.employees, props.snap.settings.supervisor_ratio) ? 'Review' : 'Verified',
    }))
  }
  if (props.tab === 'Workforce') {
    return props.snap.employees.slice(0, 40).map((e) => ({ id: e.id, title: e.name_en, meta: `${e.id} · ${e.trade}`, status: 'Verified' }))
  }
  if (props.tab === 'Finance') {
    return props.snap.pdcs.map((p) => ({ id: p.id, title: p.id, meta: p.party, status: p.state === 'Bounced' ? 'Blocked' : 'Verified' }))
  }
  if (props.tab === 'Attendance') {
    return props.snap.ess.map((e) => ({ id: e.id, title: e.type, meta: e.employee_id, status: e.status === 'Pending' ? 'Review' : 'Verified' }))
  }
  return [{ id: 'RUN-122026', title: 'December 2026 payroll', meta: '2,500 staff', status: 'Review' }]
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
          <button className="cta">Submit overtime</button>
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

function download(bytes: Uint8Array, name: string) {
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: 'application/octet-stream' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
