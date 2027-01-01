---
description: Take over AqionWorkforce ERP MVP from Grok, resolve all P0/P1 audit bugs, implement Deep Emerald Desktop + Mobile parity, and visually verify via Browser Subagent
---

# Workflow: `/refine-mvp` — AqionWorkforce ERP V2.1 Takeover

1. **Explore & Baseline (Read-Only):**
   - Inspect repository structure, `package.json`, `wrangler.jsonc`, CSS token files, seed generator, UAE engines, Web Worker, and tests.
   - Create branch `antigravity/v2.1-mvp-refinement`.
   - Run `npm ci`, `npm run typecheck` (or `npx tsc --noEmit`), existing tests, and `npm run build` to capture baseline errors.
   - Produce a concise **Implementation Plan Artifact** mapping exact files to change for Steps 2–5. Pause only if an architectural ambiguity requires confirmation; otherwise proceed cleanly.

2. **Resolve P0 Functional & Data Hydration Blockers (`@docs/04_MVP_AUDIT_AND_REMEDIATION.md`):**
   - `P0-1 Attendance`: Hydrate all 12 UAE worksites in `Daily Muster Roll` directly from the 2,500-employee seed so site totals sum to `2,355` (zero ghost `0`-count sites).
   - `P0-2 Payroll`: Pre-compute the December 2026 2,500-worker payroll batch on seed hydration (`~AED 6.42M` + 3 clearable exceptions); keep `Recalculate 2,500-Worker Batch` wired to the Web Worker (`<200ms`).
   - `P0-3 Finance`: Render `Code · Account Name` across `Chart of Accounts` and all ledgers; bind the center Evidence Canvas dynamically to selected queue items (`JV-0001`, PDCs, Purchases).
   - `P0-4 Workforce`: Remove the 40-row cap and virtualize all 2,500 employees with `@tanstack/react-virtual` inside a viewport-locked 3-pane shell (`height: calc(100vh - 196px); overflow-y: auto`).

3. **Resolve P1 Desktop UI/UX & Deep Emerald Parity (`@docs/02_UIUX_DESKTOP_V2_1_EMERALD.md` + `@docs/04`):**
   - Purge all legacy Sapphire Blue (`#3257BC`, `#4B73D7`, `#0C1A45`) and Indigo (`#6E5CF6`) tokens.
   - Rescale `Overview` 30-day lollipop Y-axis to `2,200–2,500`; add smooth cubic-Bezier emerald SVG sparklines + terminal dots on all 4 Micro-KPI cards.
   - Fix `Workforce` dark-on-dark selected row contrast (`#ECFDF5` / `#0E1421` light; `#102A24` / `#F4F6FC` dark) and compact the 7-doc compliance pills.
   - Set `height: auto; min-height: 84px` on all `Active Queue` cards (`Camps`, `Attendance`), add `overflow-y: auto; pb-6` to `Decision Inspector`, and add the 4-card KPI strip to `Camps`.
   - Declutter `Payroll` inspector to 1 dynamic primary emerald CTA + grouped `Exports` bar.

4. **Implement Mobile Dashboard Parity (`390x844` Baseline — `@docs/03_UIUX_MOBILE_EMERALD.md`):**
   - Match the AqionVox mobile reference in Deep Emerald: sticky `56px` header, title + `Review queue ↗` pill, Hero Card 1 (`Active attendance`, rescaled `2,200–2,500` scrubbable lollipop chart + floating white tooltip), Hero Card 2 (`Review queue`, flush-bottom 3-layer mint swipeable deck), peeking `Recent activity` + 2x2 Micro-KPI grid, and fixed `68px` (+ safe-area) 6-tab frosted bottom navigation bar.
   - Collapse Mode B Tabs 2–6 cleanly on `<801px`: horizontal sub-view pills, auto-height virtualized queue, slide-in detail view, sticky bottom emerald CTA + `75vh` inspector bottom sheet.

5. **Wire the 6 Construction Supervisor Workflows (`@docs/05_SITE_OPS_25_USER_WORKFLOWS.md`):**
   - Daily Site Report (DSR) + PDF export, Site-Wise Muster Roll, Total Worksites & Assigned Labour Register, Assigned Work Tracker, Major Pending vs. Finished Work filters, and Purchases Required / Major Purchases linked to Finance.

6. **Automated Unit Tests + Browser Subagent Visual QA:**
   - Run `npm run typecheck`, `npm run test:uae-engines` (verifying FDL 33/2021 OT & Gratuity `AED 21,729.45`/`22,329.45`, MR 340/2026 `.SIF` 10-field CRLF + MOD-97 IBAN, MR 122/2026 `1:200` & density, 6-state PDC GL balance `AED 0.00`), and `npm run build`.
   - Start local preview server (`npm run preview`) and use the **Browser Subagent** to verify all 6 acceptance scripts and inspect screenshots at `1440px`, `1280px`, `800px`, `390px`, and `375px` across Light Mode, Obsidian Dark Mode, and Arabic RTL (`dir="rtl"`), checking DevTools for zero console errors and zero third-party font requests.
   - Generate a complete **Walkthrough Artifact** containing test results, visual verification evidence, changed files, and Cloudflare deployment readiness (`npx wrangler deploy`).
