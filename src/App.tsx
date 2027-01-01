import { useEffect, useMemo, useState } from 'react'
import { DEMO_TODAY } from './config/demoClock'
import { createIndexedDbRepo } from './db/indexedDbAdapter'
import { activeWorkforce, buildReviewDeck, expiringWithin, pdcVault, pendingApprovals, wpsReadyCount } from './db/metrics'
import type { Actor } from './db/repository'
import type { SeedSnapshot } from './db/schema'
import { can, type Role } from './rbac/can'
import { t } from './shell/i18n'
import { FloatingCapsuleBar, TABS, type Tab } from './shell/FloatingCapsuleBar'
import { BottomTabBar } from './shell/BottomTabBar'
import { OverviewPage } from './modules/overview/OverviewPage'
import { OpsWorkspace, RAILS } from './modules/ops/OpsWorkspace'
import { EssApp } from './modules/ess/EssApp'
import { Kiosk } from './modules/kiosk/Kiosk'
import { clearOfflineQueue, readOfflineQueue } from './shell/offlineQueue'

const THEME_KEY = 'aqion-theme'

function readStoredTheme(): 'light' | 'obsidian' {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'obsidian' || saved === 'light') return saved
  } catch {
    /* private mode */
  }
  return 'light'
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

function routeSubToRail(tab: Tab | 'ESS' | 'Kiosk', sub: string): string {
  const byTab: Partial<Record<Tab, Record<string, string>>> = {
    Workforce: { directory: 'Directory', expiries: 'Doc Expiries', missing: 'Missing Docs', exit: 'Exit & Clearance', settlement: 'Final Settlement', rejoin: 'Re-Join' },
    Camps: { allocation: 'Camp & Bed Allocation', headcount: 'Headcount Reports', sites: 'Site Manpower Quotas', tasks: 'Daily Work & Tasks', transfers: 'Transfers Queue' },
    Attendance: { muster: 'Daily Muster Roll', dsr: 'Daily Site Report', ess: 'ESS Requests Queue' },
    Payroll: { cards: 'Salary Time Cards', sif: 'WPS .SIF Generator' },
    Finance: { requisitions: 'Purchase Requisitions', coa: 'Chart of Accounts', journals: 'Journal Entries', pdc: 'PDC Register', statements: 'Financial Statements' },
  }
  return (tab !== 'ESS' && tab !== 'Kiosk' ? byTab[tab]?.[sub] : undefined) ?? ''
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
  const [theme, setTheme] = useState<'light' | 'obsidian'>(readStoredTheme)
  const [locale, setLocale] = useState<'en' | 'ar'>('en')
  const [persona, setPersona] = useState(() => {
    const saved = localStorage.getItem('aqion-persona')
    return PERSONAS.find((p) => p.label === saved) ?? PERSONAS[0]!
  })
  const [personaOpen, setPersonaOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<{ id: string; label: string; route: string }[]>([])
  const [deck, setDeck] = useState(0)
  const [rail, setRail] = useState(() => {
    const initial = parseRoute()
    return routeSubToRail(initial.tab, initial.sub)
  })
  const [selected, setSelected] = useState(() => parseRoute().id)
  const [filter, setFilter] = useState('All')
  const [expanded, setExpanded] = useState(false)
  const [notice, setNotice] = useState('')
  const [hydratedMs, setHydratedMs] = useState(0)
  const [offlineQueued, setOfflineQueued] = useState(() => (typeof navigator !== 'undefined' && !navigator.onLine ? Math.max(readOfflineQueue().length, 1) : 0))

  const ops = route.tab !== 'Overview' && route.tab !== 'ESS' && route.tab !== 'Kiosk'

  async function refresh() {
    setSnap(await repo.getSnapshot())
  }

  useEffect(() => {
    const onPop = () => {
      const next = parseRoute()
      setRoute(next)
      setRail(routeSubToRail(next.tab, next.sub))
      setSelected(next.id || '')
    }
    window.addEventListener('popstate', onPop)
    repo.bootstrap().then((result) => {
      setHydratedMs(result.hydratedMs)
      setSnap(result.snapshot)
    }).catch((err: unknown) => setBootError(err instanceof Error ? err.message : 'Boot failed'))
    return () => window.removeEventListener('popstate', onPop)
  }, [repo])

  useEffect(() => {
    const sync = () => {
      if (!navigator.onLine) {
        setOfflineQueued(Math.max(readOfflineQueue().length, 1))
        return
      }
      if (readOfflineQueue().length) clearOfflineQueue()
      setOfflineQueued(0)
    }
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    window.addEventListener('aqion-offline', sync)
    sync()
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
      window.removeEventListener('aqion-offline', sync)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.lang = locale
    document.body.classList.toggle('ops-light', theme === 'light')
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      /* private mode */
    }
  }, [theme, locale])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
      if (e.key === 'Escape') {
        setSearchOpen(false)
        setPersonaOpen(false)
      }
      if (!typing && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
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
    const timer = window.setTimeout(() => {
      repo.search(query).then(setHits)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [query, searchOpen, repo])

  function openTab(tab: Tab) {
    const path = tab === 'Overview' ? '/' : `/${tab.toLowerCase()}`
    go(path)
    setRail('')
    setSelected('')
    setFilter('All')
  }

  const seat = snap?.users.find((user) => user.role === persona.role)
  const actor: Actor = { role: persona.role, userId: persona.role, employeeId: persona.employeeId, campId: seat?.camp_id ?? null, siteId: seat?.site_id ?? null }

  if (bootError) return <main className="app boot-state" role="alert"><p>{t(locale, 'Error')}: {bootError}</p></main>
  if (!snap) return <main className="app boot-state" aria-busy="true"><p>{t(locale, 'Loading sample data…')}</p></main>

  if (route.tab === 'ESS' || persona.role === 'ESS Employee') {
    return <EssApp snap={snap} repo={repo} locale={locale} setLocale={setLocale} onExit={() => { localStorage.setItem('aqion-persona', PERSONAS[0]!.label); setPersona(PERSONAS[0]!); go('/') }} refresh={refresh} workerFallback={repo.workerFallback} />
  }
  if (route.tab === 'Kiosk') return <Kiosk workerFallback={repo.workerFallback} />

  const deckItems = buildReviewDeck(snap)
  const pendingCount = pendingApprovals(snap)
  const vault = pdcVault(snap.pdcs)
  const expiring = expiringWithin(snap.documents, 30)
  const missing = snap.documents.filter((d) => d.status === 'Missing')

  return (
    <div className="app">
      <FloatingCapsuleBar
        theme={theme}
        dark={theme === 'obsidian'}
        tab={route.tab as Tab}
        onTab={openTab}
        onSearch={() => setSearchOpen(true)}
        onTheme={() => setTheme(theme === 'light' ? 'obsidian' : 'light')}
        onLocale={() => setLocale(locale === 'en' ? 'ar' : 'en')}
        onPersona={() => setPersonaOpen(true)}
        initials={persona.role === 'Super Admin' ? 'LN' : persona.label.slice(0, 2).toUpperCase()}
        locale={locale}
        offlineQueued={offlineQueued}
      />

      {route.tab === 'Overview' && (
        <OverviewPage
          snap={snap}
          deck={deck}
          setDeck={setDeck}
          deckItems={deckItems}
          pendingCount={pendingCount}
          vault={vault}
          expiring={expiring.length}
          ready={wpsReadyCount(snap.employees)}
          active={activeWorkforce(snap.employees)}
          locale={locale}
          onReview={(entry) => {
            const target = entry ?? deckItems[0]
            go(`/${(target?.routeTab ?? 'Camps').toLowerCase()}`)
            setRail(target?.routeRail ?? 'Transfers Queue')
            setSelected(target?.targetId ?? '')
            setFilter('All')
          }}
          onOpen={(entry) => {
            go(`/${entry.routeTab.toLowerCase()}`)
            setRail(entry.routeRail)
            setSelected(entry.targetId)
            setFilter('All')
          }}
          onApprove={async (id) => { await repo.approveTransfer(actor, id); await refresh() }}
          onReject={(entry) => {
            go(`/${(entry?.routeTab ?? 'Camps').toLowerCase()}`)
            setRail(entry?.routeRail ?? 'Transfers Queue')
            setSelected(entry?.targetId ?? '')
            setFilter('All')
          }}
          onOpenDsr={() => {
            go('/attendance')
            setRail('Daily Site Report')
            setSelected('')
            setFilter('All')
          }}
          onOpenTasks={(taskFilter) => {
            go('/camps')
            setRail('Daily Work & Tasks')
            setSelected('')
            setFilter(taskFilter === 'Pending / Blocked' ? 'Review' : 'Verified')
          }}
        />
      )}

      {ops && route.tab !== 'Overview' && (
        <OpsWorkspace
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
          locale={locale}
        />
      )}

      <BottomTabBar tab={route.tab as Tab} locale={locale} onTab={openTab} />

      {searchOpen && (
        <div className="modal" role="dialog" aria-label={t(locale, 'Command search')}>
          <div className="modal-card">
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) { go(hits[0].route); setSearchOpen(false) } }} placeholder={t(locale, 'Search staff, camps, PDCs')} aria-label={t(locale, 'Search staff, camps, PDCs')} />
            <div className="persona">
              {hits.map((hit) => (
                <button key={hit.id} onClick={() => { go(hit.route); setSearchOpen(false) }}><bdi dir="ltr">{hit.label}</bdi></button>
              ))}
            </div>
          </div>
        </div>
      )}

      {personaOpen && (
        <div className="modal" role="dialog" aria-label={t(locale, 'Demo persona switcher')}>
          <div className="modal-card">
            <h2>{t(locale, 'Demo persona switcher')}</h2>
            <p className="banner">Demo only. Profile 1 access control runs in the browser and is not a production security boundary.</p>
            <div className="persona">
              {PERSONAS.map((p) => (
                <button key={p.label} onClick={() => { localStorage.setItem('aqion-persona', p.label); setPersona(p); setPersonaOpen(false); if (p.role === 'ESS Employee') go('/ess') }}>{p.label}</button>
              ))}
              {snap.settings.sandbox && can(persona.role, 'demo.reset') && (
                <button onClick={async () => { await repo.resetDemo(actor); await refresh(); setPersonaOpen(false) }}>{t(locale, 'Reset demo data')}</button>
              )}
            </div>
          </div>
        </div>
      )}
      {repo.workerFallback && <p className="banner" role="status">Worker fallback: {repo.workerFallback}</p>}
      {import.meta.env.DEV && <div className="dev-panel">Seed {hydratedMs.toFixed(1)} ms · {DEMO_TODAY}</div>}
    </div>
  )
}
