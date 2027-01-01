# Document 3 (Suite Doc 6): Mobile Dashboard UI/UX Design Specification (Deep Emerald Edition)

## 1. Visual Benchmark & Translation (`390x844` Baseline, `320px–620px`)
Modeled directly on the AqionVox mobile dashboard layout with 100% Deep Emerald V2.1 token replacement:
1. **Sticky Top Bar (`height: 56px`, `padding: 0 16px`):** Translucent `#EFF1F5` (`rgba(239,241,245,0.92)`, blur `12px`). Left: `28x28px` emerald hexagonal emblem + `AqionWorkforce` (`15px` Bold) / `ENTERPRISE ERP` (`10px`). Right: 4 touch-friendly controls (`40x40px` hit areas): Search (`Cmd+K` sheet), `• Sandbox` status pill (opens Persona Switcher / shows `• Offline` when disconnected), Theme toggle, `ع` Arabic RTL toggle.
2. **Title & CTA Row (`padding: 12px 16px 14px`):** Date eyebrow (`Thursday, 31 December 2026 · Dubai`) + H1 `Workforce overview` (`30px` Medium) on left; `#0B101A` pill `Review queue ↗` (`h: 40px`) on right.
3. **Hero Card 1 — Workforce Attendance Telemetry (`margin: 0 16px 14px`, `r: 24px`, `p: 20px`):**
   - Deep Emerald gradient (`155deg: #04231D -> #064E3B -> #047857 -> #10B981`).
   - Top strip: `Active attendance` left; frosted `Last 30 days ▾` + `36x36px` CSV/PDF export circle right.
   - Metric: `2,355` (`44px` Medium `tabular-nums`) + `/ 2,500`; frosted pill `↗ 94.2%` + `vs prior period`.
   - **Rescaled Lollipop Chart (`h: 164px`):** Y-axis strictly `2,200–2,500` (ticks `2,500/2,400/2,300/2,200`), 30 rounded-cap white stems (`3px` wide, `11px` touch columns), touch-scrubbable active stem with `8px` white dot and floating white tooltip (`r: 14px`, `2,355 present / 31 Dec 2026`).
4. **Hero Card 2 — 3-Layer Stacked Review Queue (`margin: 0 16px 14px`, `r: 24px`, `p: 20px 16px 0`):**
   - Same Deep Emerald gradient, top strip `Review queue` + `1 / 14` + two `38x38px` `< / >` circular buttons.
   - Headline `14 pending` + `Awaiting your review`.
   - Flush-bottom 3-layer swipeable deck: Back peek (`84%` width, `#34D399` 50%), Mid peek (`92%`, `#A7F3D0` 78%), Foreground card (`100%`, `#ECFDF5` light / `#102A24` dark, `r: 20px 20px 0 0`, `p: 18px`) showing avatar `AM`, `Amal Al-Mansoori`, `Camp transfer · Al Quoz -> Al Muhaisnah`, `↗`, divider, `Requested today · 11:30 GST` + 3 circular module badges.
5. **Below the Fold (`margin: 0 16px 92px`):** Peeking pure-white `Recent activity` card (`24–36px` visible above bottom nav on `390x844`) + 2x2 emerald Micro-KPI Sparkline Grid (`Camp Capacity 94.0%`, `Sites Active 12`, `WPS Ready 99.6%`, `PDC Vault AED 1.4M`).
6. **Fixed 6-Tab Bottom Navigation Bar (`height: 68px + safe-area-inset-bottom`):** Frosted white (`rgba(255,255,255,0.96)`) / Obsidian Dark (`rgba(15,18,33,0.94)`), 6 equal columns (`Overview`, `Workforce`, `Camps`, `Attendance`, `Payroll`, `Finance`), `>=48px` tap targets, active tile `#ECFDF5` + `#047857` (Dark `rgba(16,185,129,0.16)` + `#34D399`).

## 2. Mobile Collapse Pattern for Mode B (Tabs 2–6 on `<801px`)
- `64px` Icon Rail -> Sticky horizontal scrollable sub-view pill bar (`h: 40px`).
- `272px` Active Queue -> Full-width auto-height virtualized card list (`height: auto; min-height: 80px; gap: 10px`).
- Evidence Canvas -> Full-screen slide-in Record Detail view (`← Back`) with pinned emerald Statutory Verification Strip & GST timeline.
- `360px` Decision Inspector -> Sticky bottom emerald CTA bar + draggable `75vh` Bottom Sheet for full audit trail & secondary actions.

## 3. Drop-In Mobile CSS (`src/styles/mobile-emerald.css`)
```css
:root {
  --aq-m-canvas: #EFF1F5;
  --aq-m-surface: #FFFFFF;
  --aq-m-surface-glass: rgba(255, 255, 255, 0.96);
  --aq-m-ink: #0E1421;
  --aq-m-obsidian: #0B101A;
  --aq-m-ink-secondary: #4B5568;
  --aq-m-ink-muted: #7C869B;
  --aq-m-border: #E2E6EC;
  --aq-m-hero-grad: linear-gradient(155deg, #04231D 0%, #064E3B 38%, #047857 72%, #10B981 100%);
  --aq-m-cta-grad: linear-gradient(135deg, #047857 0%, #10B981 100%);
  --aq-m-deck-back: rgba(52, 211, 153, 0.50);
  --aq-m-deck-mid: rgba(167, 243, 208, 0.78);
  --aq-m-deck-front: #ECFDF5;
  --aq-m-deck-divider: #D1FAE5;
  --aq-m-active-bg: #ECFDF5;
  --aq-m-active-ink: #047857;
  --aq-m-tooltip-shadow: 0 10px 28px rgba(4, 35, 29, 0.32);
  --aq-m-header-h: 56px;
  --aq-m-nav-h: 68px;
}

[data-theme="obsidian"] {
  --aq-m-canvas: #090B14;
  --aq-m-surface: #161A2E;
  --aq-m-surface-glass: rgba(15, 18, 33, 0.94);
  --aq-m-ink: #F4F6FC;
  --aq-m-ink-secondary: #A9B4CC;
  --aq-m-ink-muted: #7A86A1;
  --aq-m-border: #252C48;
  --aq-m-deck-front: #102A24;
  --aq-m-deck-divider: #1D453B;
  --aq-m-active-bg: rgba(16, 185, 129, 0.16);
  --aq-m-active-ink: #34D399;
}

.aq-mobile-page {
  background: var(--aq-m-canvas);
  min-height: 100dvh;
  padding-bottom: calc(var(--aq-m-nav-h) + env(safe-area-inset-bottom) + 20px);
}

.aq-mobile-bottom-nav {
  position: fixed;
  inset-inline: 0;
  bottom: 0;
  height: calc(var(--aq-m-nav-h) + env(safe-area-inset-bottom));
  padding: 6px 6px calc(6px + env(safe-area-inset-bottom));
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 2px;
  background: var(--aq-m-surface-glass);
  backdrop-filter: blur(14px);
  border-top: 1px solid var(--aq-m-border);
  z-index: 50;
}

.aq-mobile-nav-item[data-active="true"] {
  background: var(--aq-m-active-bg);
  color: var(--aq-m-active-ink);
  border-radius: 14px;
  font-weight: 600;
}
```
