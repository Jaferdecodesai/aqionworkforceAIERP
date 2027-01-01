import { describe, expect, it } from 'vitest'
import { DEMO_TODAY } from '../../src/config/demoClock'
import { createMemoryRepo } from '../../src/db/indexedDbAdapter'
import { musterRoll } from '../../src/db/metrics'
import { trialBalance } from '../../src/engines/accounting'
import { buildDailySiteReportPdf, buildFinancialStatementsPdf } from '../../src/engines/pdfExporter'

describe('25-supervisor construction workflows (@docs/05)', () => {
  it('submits Daily Site Report, logs Recent Activity, creates linked Purchase Requisition, and generates PDF', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const siteMgr = { role: 'Site Manager' as const, userId: 'Site Manager 1', employeeId: null, siteId: 'SITE-01' }
    const dsr = await repo.submitDsr(siteMgr, {
      date: DEMO_TODAY,
      site_id: 'SITE-01',
      supervisor_name: 'Site Manager 1',
      present_count: 190,
      absent_count: 16,
      half_day_count: 2,
      ot_hours: 24,
      work_completed: 'Completed chilled water branch testing',
      pending_blockers: 'Valve chamber cover pending',
      materials_required: 'Butterfly Valves DN150 (6 pcs)',
      remarks: 'All crew compliant',
      createPurchase: true,
    })
    const snap = await repo.getSnapshot()
    expect(snap.dsrReports[0]?.id).toBe(dsr.id)
    expect(snap.activity[0]?.summary).toContain('190 Present')
    expect(snap.purchaseRequisitions[0]?.item).toBe('Butterfly Valves DN150 (6 pcs)')
    expect(snap.purchaseRequisitions[0]?.dsr_id).toBe(dsr.id)

    const pdf = await buildDailySiteReportPdf({
      id: dsr.id,
      date: dsr.date,
      siteName: 'Dubai Marina MEP Tower',
      supervisor: dsr.supervisor_name,
      present: dsr.present_count,
      absent: dsr.absent_count,
      halfDay: dsr.half_day_count,
      otHours: dsr.ot_hours,
      workCompleted: dsr.work_completed,
      pendingBlockers: dsr.pending_blockers,
      materialsRequired: dsr.materials_required,
      remarks: dsr.remarks,
    })
    expect(pdf.byteLength).toBeGreaterThan(400)
  })

  it('confirms 12-site bulk muster roll summing to 2,355 present and reassigns site crew', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const siteMgr = { role: 'Site Manager' as const, userId: 'Site Manager 5', employeeId: null, siteId: 'SITE-05' }
    await repo.confirmSiteMuster(siteMgr, { siteId: 'SITE-05', date: DEMO_TODAY, halfDay: 1, otHours: 22 })
    const snapAfterMuster = await repo.getSnapshot()
    const rows = musterRoll(snapAfterMuster)
    expect(rows).toHaveLength(12)
    expect(rows.reduce((sum, r) => sum + r.present, 0)).toBe(2355)
    expect(rows.find((r) => r.site.id === 'SITE-05')?.confirmed).toBe(true)

    const admin = { role: 'Super Admin' as const, userId: 'Super Admin 1', employeeId: null }
    const moved = await repo.reassignWorkerSite(admin, 'EMP-0001', 'SITE-04')
    expect(moved.site_id).toBe('SITE-04')
  })

  it('updates task progress/escalation and posts AP commitments from Purchase Requisitions cleanly', async () => {
    const repo = createMemoryRepo()
    await repo.bootstrap()
    const admin = { role: 'Super Admin' as const, userId: 'Super Admin 1', employeeId: null }
    const finished = await repo.updateTaskStatus(admin, 'TASK-2', 'Finished')
    expect(finished.status).toBe('Finished')
    expect(finished.progress_pct).toBe(100)
    expect(finished.completed_at_gst).toBeTruthy()

    const escalated = await repo.updateTaskStatus(admin, 'TASK-3', 'Pending / Blocked', true)
    expect(escalated.escalated).toBe(true)

    const acc = { role: 'Accountant' as const, userId: 'Accountant 1', employeeId: null }
    const approvedPr = await repo.transitionPurchaseRequisition(acc, 'PR-1001', 'Approved', true)
    expect(approvedPr.status).toBe('Approved')
    expect(approvedPr.ap_journal_id).toBe('JV-PR-1001-AP')
    const orderedPr = await repo.transitionPurchaseRequisition(acc, 'PR-1001', 'Ordered')
    expect(orderedPr.status).toBe('Ordered')

    const snap = await repo.getSnapshot()
    const tb = trialBalance(snap.journals.map((j) => ({ ...j, locked: true })))
    expect(tb.deltaFils).toBe(0)

    const packPdf = await buildFinancialStatementsPdf({
      date: DEMO_TODAY,
      trialDeltaFils: tb.deltaFils,
      assetsFils: 500_000_000,
      liabilitiesFils: 10_000_000,
      equityFils: 490_000_000,
      revenueFils: 8_000_000,
      expenseFils: 5_000_000,
      netProfitFils: 3_000_000,
    })
    expect(packPdf.byteLength).toBeGreaterThan(400)
  })
})
