import { useState } from 'react'
import { Logo } from '../../brand/Logo'
import type { SeedSnapshot } from '../../db/schema'
import type { WorkforceStore } from '../../db/store'
import { formatAed } from '../../engines/money'
import { StatusPill } from '../../shell/StatusPill'

export function EssApp(props: { snap: SeedSnapshot; repo: WorkforceStore; locale: 'en' | 'ar'; setLocale: (v: 'en' | 'ar') => void; onExit: () => void; refresh: () => Promise<void>; workerFallback?: string | null }) {
  const emp = props.snap.employees.find((e) => e.id === 'EMP-1042')!
  const loan = props.snap.loans.find((l) => l.employee_id === 'EMP-1042')
  const line = props.snap.payrollLines.find((l) => l.employee_id === 'EMP-1042')
  const [view, setView] = useState('home')
  const [msg, setMsg] = useState('')
  return (
    <div className="app ess">
      {props.workerFallback && <p className="banner" role="status">Worker fallback: {props.workerFallback}</p>}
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
            <div className="hero-num">{line ? formatAed(line.net_fils) : 'AED —'}</div>
            <p>December 2026 · {emp.name_en}</p>
            <p>Loan payment {loan ? formatAed(loan.emi_fils) : 'none'} · Annual leave on file</p>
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
          const hours = Number(data.get('hours') ?? 2)
          try {
            await props.repo.submitEss({ role: 'ESS Employee', userId: 'EMP-1042', employeeId: 'EMP-1042' }, {
              tenant_id: emp.tenant_id,
              id: `ESS-${props.snap.ess.length + 1}-20261231`,
              employee_id: 'EMP-1042',
              type: 'Overtime',
              message_ar: String(data.get('ar') ?? ''),
              gloss_en: `Request approval for ${hours} hour${hours === 1 ? '' : 's'} of daytime overtime.`,
              payload: { hours, kind: 'day', date: '2026-12-29' },
              status: 'Pending',
              approver_id: null,
            })
            await props.refresh()
            setMsg('Request sent for approval')
          } catch (err) {
            setMsg(err instanceof Error ? err.message : 'Request could not be submitted')
          }
        }}>
          <label className="ess-field">Hours <input name="hours" defaultValue="4" inputMode="numeric" /></label>
          <label className="ess-field">Arabic note <textarea name="ar" dir="auto" defaultValue="أطلب اعتماد 4 ساعات إضافية نهارية." /></label>
          <label className="ess-field">English gloss <input name="en" defaultValue="Request approval for 4 hours of daytime overtime." /></label>
          <button className="cta" data-testid="submit-ot">Submit overtime</button>
          {msg && <p role="status">{msg}</p>}
          <p>Arabic copy pending native review.</p>
        </form>
      )}
      {view === 'payslips' && <article className="card"><p>{line ? `Net ${formatAed(line.net_fils)}` : 'No payslip available yet.'}</p></article>}
      {view === 'circulars' && <article className="card"><p>Unread · Sample circular</p></article>}
      <nav className="pill" style={{ position: 'fixed', bottom: 12, insetInline: 12, justifyContent: 'space-around' }}>
        {['home', 'payslips', 'requests', 'circulars'].map((item) => (
          <button key={item} className="tab" aria-current={view === item ? 'page' : undefined} onClick={() => setView(item)}>{item}</button>
        ))}
      </nav>
      <button className="secondary" onClick={props.onExit}>Sign out</button>
    </div>
  )
}
