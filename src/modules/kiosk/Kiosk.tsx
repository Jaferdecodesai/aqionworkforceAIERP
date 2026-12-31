import { Logo } from '../../brand/Logo'

export function Kiosk() {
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
