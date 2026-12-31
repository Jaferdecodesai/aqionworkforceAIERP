import { Logo } from '../brand/Logo'
import { t } from './i18n'

const TABS = ['Overview', 'Workforce', 'Camps', 'Attendance', 'Payroll', 'Finance'] as const
export type Tab = (typeof TABS)[number]

export function FloatingCapsuleBar(props: {
  theme: 'light' | 'obsidian'
  dark: boolean
  tab: Tab
  onTab: (tab: Tab) => void
  onSearch: () => void
  onTheme: () => void
  onLocale: () => void
  onPersona: () => void
  initials: string
  locale?: 'en' | 'ar'
}) {
  const ar = props.locale === 'ar'
  const tabLabel: Record<Tab, string> = ar
    ? { Overview: 'نظرة عامة', Workforce: 'القوى العاملة', Camps: 'السكن', Attendance: 'الحضور', Payroll: 'الرواتب', Finance: 'المالية' }
    : { Overview: 'Overview', Workforce: 'Workforce', Camps: 'Camps', Attendance: 'Attendance', Payroll: 'Payroll', Finance: 'Finance' }
  const inner = (
    <>
      <div className="pill brand-pill">
        <Logo variant="lockup" theme={props.theme} className="logo-lockup" />
        <Logo variant="mark" theme={props.theme} className="logo-mark" />
        <span className="logo-word">AqionWorkforce</span>
        <button className="search-pill" onClick={props.onSearch} aria-label="Open search">
          <svg className="search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16.5 20 20.5" /></svg>
          <span className="label">{t(ar ? 'ar' : 'en', 'Search staff, camps, PDCs')}</span>
          <span className="kbd">⌘K</span>
        </button>
      </div>
      <nav className="pill tabs" aria-label="Primary">
        {TABS.map((tab) => (
          <button key={tab} className={`tab ${props.tab === tab ? 'active' : ''}`} onClick={() => props.onTab(tab)}>{tabLabel[tab]}</button>
        ))}
      </nav>
      <div className="pill utils">
        <span className="sandbox" aria-label={t(ar ? 'ar' : 'en', 'Demo Sandbox · Sample data')}><i /><span className="sandbox-full">{t(ar ? 'ar' : 'en', 'Demo Sandbox · Sample data')}</span><span className="sandbox-short">{t(ar ? 'ar' : 'en', 'Demo')}</span></span>
        <button className="icon-btn" aria-label="Toggle theme" onClick={props.onTheme}>{props.theme === 'light' ? '◐' : '☀'}</button>
        <button className="icon-btn" aria-label="Toggle Arabic" onClick={props.onLocale}>ع</button>
        <button className="avatar" aria-label="Open demo persona switcher" onClick={props.onPersona}>{props.initials}</button>
      </div>
    </>
  )
  return <header className={props.dark ? 'shell-dark' : 'shell'}>{inner}</header>
}

export { TABS }
