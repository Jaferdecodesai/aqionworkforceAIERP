import type { Tab } from './FloatingCapsuleBar'
import { TABS } from './FloatingCapsuleBar'

const ICONS: Record<Tab, string> = {
  Overview: 'M4 13h7V4H4zm9 7h7V4h-7zM4 20h7v-5H4z',
  Workforce: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 1a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM3 19c0-3 2.5-5 5-5s5 2 5 5',
  Camps: 'M4 18V9l8-5 8 5v9H4z',
  Attendance: 'M12 7v5l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
  Payroll: 'M12 4v16M8 8h6a2 2 0 1 1 0 4H9a2 2 0 1 0 0 4h7',
  Finance: 'M5 5h14v14H5zM5 9h14',
}

export function BottomTabBar(props: { tab: Tab; locale: 'en' | 'ar'; onTab: (tab: Tab) => void }) {
  const labels: Record<Tab, string> = props.locale === 'ar'
    ? { Overview: 'نظرة عامة', Workforce: 'القوى العاملة', Camps: 'السكن', Attendance: 'الحضور', Payroll: 'الرواتب', Finance: 'المالية' }
    : { Overview: 'Overview', Workforce: 'Workforce', Camps: 'Camps', Attendance: 'Attendance', Payroll: 'Payroll', Finance: 'Finance' }
  return (
    <nav className="bottom-tabs" aria-label={props.locale === 'ar' ? 'التنقل الرئيسي' : 'Primary mobile'}>
      {TABS.map((tab) => (
        <button key={tab} className={props.tab === tab ? 'active' : ''} aria-label={labels[tab]} onClick={() => props.onTab(tab)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[tab]} /></svg>
          <span>{labels[tab]}</span>
        </button>
      ))}
    </nav>
  )
}
