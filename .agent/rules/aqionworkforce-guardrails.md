---
trigger: always_on
description: AqionWorkforce ERP V2.1 Deep Emerald UI/UX, UAE Statutory Engines, and Verification Guardrails
---

# AqionWorkforce ERP — Always-On Workspace Rules

1. **Read Authoritative Specs First:** Before modifying architecture, UI tokens, or statutory logic, consult `@docs/01_PRD_MVP_SPEC.md`, `@docs/02_UIUX_DESKTOP_V2_1_EMERALD.md`, `@docs/03_UIUX_MOBILE_EMERALD.md`, `@docs/04_MVP_AUDIT_AND_REMEDIATION.md`, and `@docs/05_SITE_OPS_25_USER_WORKFLOWS.md`.
2. **Strict Deep Emerald Palette:** Never introduce or leave Sapphire Blue (`#0C1A45`, `#3257BC`, `#4B73D7`) or Indigo (`#6E5CF6`) accents. All hero gradients, sparklines, active states, glow borders, and primary CTAs must use Deep Emerald V2.1 tokens (`#04231D -> #064E3B -> #047857 -> #10B981`, dark tint `#102A24`).
3. **Zero Layout Collisions:**
   - Desktop Mode B (`>=1280px`) must lock to a viewport-height 4-column shell (`64px 272px minmax(0,1fr) 360px`, `height: calc(100vh - 196px)`) with independent scrolling panes and `padding-bottom: 24px`.
   - Active Queue cards must always use `height: auto; min-height: 84px` so multi-line bilingual records never overlap.
   - Selected table rows must guarantee WCAG AA contrast (`#ECFDF5` bg + `#0E1421` ink in Light Mode; `#102A24` bg + `#F4F6FC` ink in Obsidian Dark).
4. **No Empty or Contradictory Demo States:**
   - All 12 UAE sites in `Attendance / Daily Muster Roll` must sum cleanly to the headline `Present today` KPI (`2,355`).
   - December 2026 2,500-worker Payroll must pre-calculate on seed hydration (never an empty screen).
   - Finance `Chart of Accounts` must display `Code · Account Name` and sync the center canvas to the selected queue item.
   - `Overview` 30-day attendance lollipop Y-axis must scale to `2,200–2,500` (never `0–2,500`).
5. **Deterministic Statutory Logic & Local Fonts:** Keep all UAE calculation engines pure, strictly typed, and unit-tested. Never load Google Fonts or third-party CDNs in `index.html` or CSS.
6. **Mandatory Visual & Automated Verification:** Never declare completion without passing `typecheck`, unit tests, production `vite build`, and inspecting live rendered desktop (`1440px`) + mobile (`390x844`) screenshots via Antigravity's Browser Subagent.
