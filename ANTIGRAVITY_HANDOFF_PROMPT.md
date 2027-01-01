# Master Prompt for Google Antigravity (Hydrogen Extra High) — AqionWorkforce ERP MVP Takeover & Refinement

Use **Extra High reasoning effort** and follow Antigravity's **Explore → Implementation Plan Artifact → Execute → Browser Subagent Verification → Walkthrough Artifact** workflow.

You are taking over active development and refinement of **AqionWorkforce ERP** from a prior AI build (Grok). Your mission is to audit `https://github.com/Jaferdecodesai/aqionworkforceAIERP` (clone it if not already open in the workspace), bring it into 100% alignment with `@GEMINI.md`, `@.agent/rules/aqionworkforce-guardrails.md`, and all five authoritative specs in `@docs/`, fix every P0 functional/data bug and P1 UI/UX defect found on `https://workforce.aqionlabs.ai`, deliver pixel-faithful **Deep Emerald V2.1** desktop + mobile (`390x844`) parity, and visually verify the running build using Antigravity's **Browser Subagent** before producing a final **Walkthrough Artifact**.

---

## Phase 1 — Deep Exploration & Implementation Plan Artifact (Before Editing Code)
1. Ensure you are on a clean git branch: `git checkout -b antigravity/v2.1-mvp-refinement`.
2. Read all workspace specifications in full:
   - `@GEMINI.md`
   - `@.agent/rules/aqionworkforce-guardrails.md`
   - `@docs/01_PRD_MVP_SPEC.md`
   - `@docs/02_UIUX_DESKTOP_V2_1_EMERALD.md`
   - `@docs/03_UIUX_MOBILE_EMERALD.md`
   - `@docs/04_MVP_AUDIT_AND_REMEDIATION.md`
   - `@docs/05_SITE_OPS_25_USER_WORKFLOWS.md`
3. Inspect `package.json`, `wrangler.jsonc` / `wrangler.toml`, CSS token files, seed data, UAE statutory engines, Web Workers, and existing tests. Run `npm ci`, `npm run typecheck` (or `npx tsc --noEmit`), tests, and `npm run build` to map every baseline issue.
4. Create a structured **Implementation Plan Artifact** listing exact root causes, affected files, test additions, and visual QA checkpoints—then execute systematically through Phases 2–6.

---

## Phase 2 — Fix All P0 Functional & Data Hydration Blockers (`@docs/04_MVP_AUDIT_AND_REMEDIATION.md`)
1. **Attendance (`P0-1`):** Hydrate all 12 UAE project sites in `Attendance / Daily Muster Roll` directly from the 2,500-employee attendance seed so present counts and timesheets across all 12 sites sum cleanly to the top KPI (`2,355 Present today`)—zero ghost `0`-count sites.
2. **Payroll (`P0-2`):** Pre-compute the December 2026 2,500-worker payroll batch automatically during initial seed hydration (`~AED 6.42M` gross/net totals, 2,500 lines, 3 clearable MR 340/2026 & IBAN exceptions) so `Payroll` never opens blank. Keep `Recalculate 2,500-Worker Batch` wired to the Web Worker (`<200ms`).
3. **Finance (`P0-3`):** Display full `Code · Account Name` labels across `Chart of Accounts` and all financial views (`1002 · Bank Account (AED)`, `1003 · PDC Receivable`, `1200 · Accounts Receivable`, `2000 · Accounts Payable`, `2003 · PDC Payable`, `2200 · Payroll Clearing`, `3000 · Owner's Equity`, `4000 · Manpower Supply Revenue`, `5100 · Direct Salary Expense`, `6100 · Bank & Return Fees`). Bind the center Evidence Canvas dynamically so clicking any queue record (`JV-0001`, PDCs, Purchases) renders its exact debit/credit lines and actions.
4. **Workforce (`P0-4`):** Remove the 40-row cap in `Active Queue` and virtualize all 2,500 employees smoothly via `@tanstack/react-virtual` inside a viewport-locked 4-column Mode B shell (`height: calc(100vh - 196px); overflow-y: auto` per pane).

---

## Phase 3 — Fix All P1 Desktop UI/UX & Deep Emerald V2.1 Parity (`@docs/02` + `@docs/04`)
- **Purge Legacy Blue/Indigo:** Replace every leftover Sapphire Blue (`#0C1A45`, `#3257BC`, `#4B73D7`) and Indigo (`#6E5CF6`) token across Light Bento (`#EFF1F5`), Obsidian Dark (`#090B14`), sparklines, active pills, glow borders, and CTAs with the Deep Emerald V2.1 system (`#04231D -> #064E3B -> #047857 -> #10B981`, mint deck `#34D399`/`#A7F3D0`/`#ECFDF5`, dark tint `#102A24`).
- **Overview Tab (Mode A Bento):** Rescale the 30-day attendance lollipop chart Y-axis domain strictly to `2,200–2,500` (fixing the flat uniform bars). Render smooth cubic-Bezier `2px` emerald SVG sparklines with glowing terminal dots on all 4 Micro-KPI cards (`Camp Capacity`, `Sites Active`, `WPS Ready`, `PDC Vault`).
- **Workforce Tab:** Fix dark-on-dark selected row contrast using `--aq-surface-tint` (`#ECFDF5` light / `#102A24` dark), `--aq-ink` (`#0E1421` light / `#F4F6FC` dark), and `inset 3px 0 0 var(--aq-accent)`. Compact the 7-document compliance pills (`py-1 px-2.5 text-xs flex-wrap gap-1.5`).
- **Camps & Attendance Tabs:** Remove hardcoded pixel heights from `Active Queue` cards (`height: auto; min-height: 84px; gap: 10px`) so multi-line cards (`Transfer: EMP-1042`, `Overtime · Amal Al-Mansoori`) never collide. Add `overflow-y: auto; padding-bottom: 24px` to `Decision Inspector` so the bottom `Export camp headcount PDF` button is never clipped. Add the matching 4-card top KPI strip to `Camps`.
- **Payroll Tab:** Declutter `Decision Inspector` into 1 dynamic primary Deep Emerald CTA (`Run / Recalculate 2,500-Worker Batch` -> `Clear 3 Exceptions` -> `Post Payroll to Finance ->`) plus a compact grouped `Exports` bar (`.SIF`, Split `.SIF`, Bilingual Payslip PDF).
- **Mode B Visual Depth:** Apply `#FAF9F7` Warm Alabaster pane contrast with `1px solid #E2E6EC` borders in Light Mode and full `#090B14` / `#0F1221` / `#161A2E` / `#10B981` Obsidian Dark parity when toggled.

---

## Phase 4 — Full Mobile Dashboard Parity (`320px–620px`, `390x844` Baseline — `@docs/03`)
- Implement the mobile `Overview` dashboard modeled on the AqionVox mobile reference in Deep Emerald:
  - Sticky `56px` translucent header (`AqionWorkforce / ENTERPRISE ERP`, Search, `• Sandbox`, Theme, `ع`).
  - Date eyebrow + `Workforce overview` H1 + `#0B101A` `Review queue ↗` pill.
  - Deep Emerald Hero Card 1 (`Active attendance`, `2,355 / 2,500`, `↗ 94.2%`, `Last 30 days ▾`, export button, rescaled `2,200–2,500` touch-scrubbable lollipop chart + floating white tooltip).
  - Deep Emerald Hero Card 2 (`Review queue`, `1 / 14`, `< / >` circles, `14 pending`, flush-bottom 3-layer mint swipeable Review Deck).
  - Peeking pure-white `Recent activity` card + 2x2 emerald Micro-KPI grid.
  - Fixed `68px` (+ `env(safe-area-inset-bottom)`) frosted 6-tab bottom navigation bar (`Overview`, `Workforce`, `Camps`, `Attendance`, `Payroll`, `Finance`) with `#ECFDF5` / `#047857` active pill.
- Collapse Mode B Tabs 2–6 cleanly on `<801px`: horizontal scrollable sub-view pill bar, full-width auto-height virtualized queue (zero card overlap), slide-in Evidence Detail view, and sticky bottom emerald CTA + draggable `75vh` Decision Inspector bottom sheet.

---

## Phase 5 — Wire the 6 Daily-Driver 25-Supervisor Construction Workflows (`@docs/05`)
Ensure all 25 site supervisors operate end-to-end without requiring logins for the 2,500 construction workers (while preserving the switchable ESS portal for full-suite demos):
1. Daily Site Report (DSR) submission, history, IndexedDB persistence & printable PDF.
2. Site-Wise Bulk Labour Attendance Muster Roll across all 12 sites.
3. Total Worksites & Assigned Labour Register with trade quotas & 1-click site reassignment.
4. Assigned Work Tracker per site (`% complete`, crew, target dates).
5. Major Pending Work / Blockers vs. Finished Work split filters & executive rollup.
6. Purchases Required & Major Purchases requisition/approval queue linked into Finance.

---

## Phase 6 — Automated Tests, Browser Subagent Visual Audit & Walkthrough Artifact
1. Verify/add comprehensive unit tests covering:
   - FDL 33/2021 Overtime (1.25x/1.50x, Ramadan 6h, 144h/21-day cap) and Art. 51 Gratuity (`AED 21,729.45` gratuity / `AED 22,329.45` net settlement fixture).
   - MR 340/2026 `>=85%` check, Emirati `AED 6,000` guard, MOD-97 IBAN validator, and strict 10-field CRLF `.SIF` (`EDR`/`EVP`/`SCR`).
   - MR 122/2026 camp density (`3.7 m2/bed` Dubai / `3.0 m2/bed` Federal) & `1:200` supervisor rule.
   - 6-state UAE PDC double-entry accounting (`Sum(Debits) === Sum(Credits)` and `AED 0.00` Trial Balance delta).
2. Run `npm run typecheck`, `npm test`, and `npm run build` with zero errors.
3. Launch the local preview server (`npm run preview`) and use Antigravity's **Browser Subagent** to visually inspect and exercise all 6 closed-loop acceptance scripts from `@docs/01_PRD_MVP_SPEC.md` across `1440px`, `1280px`, `800px`, `390px`, and `375px` in **Light Mode**, **Obsidian Dark Mode**, and **Arabic RTL (`dir="rtl"`)**. Verify:
   - Zero console errors and zero third-party font network requests (`DM Sans` & `IBM Plex Sans Arabic` served locally).
   - Zero horizontal overflow (`scrollWidth <= innerWidth`) and zero overlapping queue cards.
   - BiDi `dir="ltr"` isolation on IDs, IBANs, phone numbers, GPS coordinates, and cheque numbers in RTL mode.
   - Persistent `Demo Sandbox · Sample data` pill and working one-click `Reset Demo Data`.
4. Confirm `wrangler.jsonc` targets Cloudflare Workers with Static Assets (`not_found_handling: "single-page-application"`) ready for `npx wrangler deploy` (do not deploy without explicit credentials).
5. Deliver a concise **Walkthrough Artifact** summarizing root causes fixed, files changed, unit test outputs, and Browser Subagent visual verification screenshots across Desktop Light, Desktop Dark, Arabic RTL, and Mobile `390x844`.
