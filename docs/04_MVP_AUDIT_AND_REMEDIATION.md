# Document 4: Live MVP Audit & UI/UX Remediation Guide (`workforce.aqionlabs.ai`)

## 1. P0 Critical Functional & Data Bugs (Fix First)
- **P0-1 (`Attendance`):** Top KPI shows `2,355 Present today`, but `Daily Muster Roll` shows `Dubai Marina MEP Tower: 3` and 11/12 sites at `0 Present / 0 Timesheets`. -> **Fix:** Hydrate all 12 sites directly from the 2,500-employee attendance seed so site totals sum to `2,355`.
- **P0-2 (`Payroll`):** Opens to empty uncalculated state (`Net payroll: —`, *"No payroll register yet"*). -> **Fix:** Auto-compute the December 2026 2,500-worker batch during initial seed hydration (`~AED 6.42M` + 3 clearable exceptions); keep `Recalculate 2,500-Worker Batch` for live Web Worker demos.
- **P0-3 (`Finance`):** `Chart of Accounts` displays bare numbers (`1002`, `1003`, `1200`, `2000`, `2003`, `2200`, `3000`, `4000`, `5100`, `6100`) without account names, and clicking `JV-0001` in the queue does not update the center table. -> **Fix:** Render `Code · Account Name` everywhere and sync the center canvas to the selected sub-view & queue record.
- **P0-4 (`Workforce`):** `Active Queue` caps at `All (40)` and stretches the entire viewport vertically. -> **Fix:** Virtualize all 2,500 employees with `@tanstack/react-virtual` inside a viewport-locked pane (`height: calc(100vh - 196px); overflow-y: auto`).

## 2. P1 Visual Craft & CSS Fixes
- **`Overview`:** Rescale 30-day lollipop Y-axis to `2,200–2,500` (eliminating flat uniform bars). Render smooth cubic-Bezier emerald SVG sparklines + terminal dots on all 4 Micro-KPI cards (`Sites Active`, `WPS Ready`, `PDC Vault`, `Camp Capacity`).
- **`Workforce`:** Fix unreadable dark-on-dark selected row (`Sanjay Ahmed · EMP-0001`) using `#ECFDF5` bg + `#0E1421` text (`#102A24` + `#F4F6FC` dark). Compact the 7-document compliance pills (`py-1 px-2.5 text-xs flex-wrap gap-1.5`).
- **`Camps` & `Attendance`:** Remove hardcoded height from `Active Queue` cards (`height: auto; min-height: 84px; gap: 10px`) to fix overlapping cards (`Transfer: EMP-1042`, `Overtime · Amal Al-Mansoori`). Add `overflow-y: auto; padding-bottom: 24px` to `Decision Inspector` so `Export camp headcount PDF` is never clipped. Add matching 4-card KPI strip to `Camps`.
- **`Payroll`:** Replace the 7 stacked sidebar buttons with 1 dynamic primary Deep Emerald CTA + a compact grouped `Exports` bar (`.SIF`, Split `.SIF`, Bilingual Payslip PDF).
- **Mode B Depth:** Apply `#FAF9F7` Warm Alabaster panes with `1px solid #E2E6EC` borders in Light Mode and `#090B14` / `#0F1221` / `#161A2E` / `#10B981` in Obsidian Dark Mode.

## 3. Drop-In Reference CSS Fixes
```css
.aq-workspace-shell {
  display: grid;
  grid-template-columns: 64px 272px minmax(0, 1fr) 360px;
  gap: 16px;
  height: calc(100vh - 196px);
  min-height: 620px;
}
.aq-pane-scroll {
  height: 100%;
  overflow-y: auto;
  padding-bottom: 24px;
}
.aq-queue-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.aq-queue-card {
  height: auto;
  min-height: 84px;
  padding: 12px 14px;
  border-radius: 16px;
  border: 1px solid var(--aq-border);
  overflow: visible;
}
.aq-table-row[data-selected="true"] {
  background: var(--aq-surface-tint);
  color: var(--aq-ink);
  box-shadow: inset 3px 0 0 var(--aq-accent);
}
```
