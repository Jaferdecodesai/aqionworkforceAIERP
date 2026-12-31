import { Logo } from '../../brand/Logo'

export function Kiosk({ workerFallback }: { workerFallback?: string | null }) {
  return (
    <main className="app" data-theme="obsidian">
      {workerFallback && <p className="banner" role="status">Worker fallback: {workerFallback}</p>}
      <Logo variant="mark" theme="obsidian" className="logo-mark" />
      <h1>Kiosk</h1>
      <p>Verified · Check-In 06:14 GST</p>
      <p>12 punches cached · Auto-syncing</p>
      <span className="sandbox"><i /> Demo Sandbox · Sample data</span>
    </main>
  )
}
