# Document 2 (Suite Doc 5): Desktop UI/UX Design Specification & Deep Emerald Brand System (V2.1)

## 1. Brand Logo & Deep Emerald Gradient Identity
- **Mark:** Rounded hexagonal shield combining geometric "A" + workforce grid nodes in `145deg` Deep Emerald gradient (`#04231D -> #064E3B -> #047857 -> #10B981`).
- **Wordmark:** `AqionWorkforce` (`Aqion` `#0E1421` light / `#F4F6FC` dark; `Workforce` `#047857` light / `#34D399` dark) + uppercase `ENTERPRISE ERP` (`#4B5568` / `#A9B4CC`).
- **Zero Legacy Blue/Indigo:** Completely replace `#0C1A45`, `#3257BC`, `#4B73D7`, and `#6E5CF6` with Deep Emerald tokens.

## 2. Five Non-Negotiable Design Laws
1. **Evidence First:** Tabs 2–6 display strictly verified records, audit timelines, geofence coordinates, receipts, and balanced ledger lines. Zero decorative 3D/stock filler.
2. **Text + Color Status:** Always pair a `6px` circular dot with an explicit label (`Verified`, `Review`, `Blocked`, `Match`).
3. **Floating 44px Capsule Chrome:** 3 discrete floating pills (`h: 44px`, `r: 9999px`) over canvas; center capsule strictly capped at 6 tabs (`Overview`, `Workforce`, `Camps`, `Attendance`, `Payroll`, `Finance`).
4. **Pixel-Locked Bento Grid:** On wide desktop (`>=1280px`, `max-width: 1680px`), Mode A Row 1 & Row 2 share the exact `1.68fr : 1fr` (62.5% / 37.5%) vertical seam with `16px` gutters and `24px` outer radii.
5. **UAE Bilingual & Tabular Craft:** Self-hosted `DM Sans` + `IBM Plex Sans Arabic`, `tabular-nums` on all numerals/currency/GST timestamps, right-aligned native Arabic (`16-17px`) + inline `EN:` gloss, and `<span dir="ltr">` isolation on IDs/IBANs/phones/GPS/cheques.

## 3. Drop-In Production CSS Tokens (`src/styles/aqion-tokens.css`)
```css
:root {
  --aq-canvas: #EFF1F5;
  --aq-pane-warm: #FAF9F7;
  --aq-surface: #FFFFFF;
  --aq-ink: #0E1421;
  --aq-obsidian: #0B101A;
  --aq-ink-secondary: #4B5568;
  --aq-ink-muted: #7C869B;
  --aq-border: #E2E6EC;

  --aq-hero-grad: linear-gradient(145deg, #04231D 0%, #064E3B 38%, #047857 68%, #10B981 100%);
  --aq-cta-grad: linear-gradient(135deg, #047857 0%, #10B981 100%);
  --aq-deck-back: #34D399;
  --aq-deck-mid: #A7F3D0;
  --aq-surface-tint: #ECFDF5;
  --aq-accent: #047857;
  --aq-accent-hover: #065F46;
  --aq-accent-soft: #D1FAE5;

  --aq-status-match: #047857;    --aq-status-match-bg: #D1FAE5;
  --aq-status-verified: #15803D; --aq-status-verified-bg: #DCFCE7;
  --aq-status-review: #B45309;   --aq-status-review-bg: #FEF3C7;
  --aq-status-stop: #BE123C;     --aq-status-stop-bg: #FFE4E6;

  --aq-r-card: 24px;
  --aq-r-deck-front: 20px;
  --aq-r-inner: 16px;
  --aq-r-tooltip: 14px;
  --aq-r-control: 10px;
  --aq-r-pill: 9999px;
  --aq-gutter: 16px;
  --aq-nav-h: 44px;
  --aq-rail-w: 64px;
  --aq-queue-w: 272px;
  --aq-inspector-w: 360px;
  --aq-max-w: 1680px;
  --aq-font-sans: 'DM Sans', system-ui, -apple-system, sans-serif;
  --aq-font-ar: 'IBM Plex Sans Arabic', 'Noto Sans Arabic', sans-serif;
  --aq-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
}

[data-theme="obsidian"] {
  --aq-canvas: #090B14;
  --aq-pane-warm: #0F1221;
  --aq-surface: #161A2E;
  --aq-surface-tint: #102A24;
  --aq-ink: #F4F6FC;
  --aq-ink-secondary: #A9B4CC;
  --aq-ink-muted: #7A86A1;
  --aq-border: #252C48;

  --aq-accent: #10B981;
  --aq-accent-hover: #34D399;
  --aq-accent-glow: rgba(16, 185, 129, 0.22);
  --aq-cta-grad: linear-gradient(135deg, #059669 0%, #10B981 100%);
  --aq-status-match: #34D399;    --aq-status-match-bg: rgba(52, 211, 153, 0.14);
  --aq-status-verified: #10B981; --aq-status-verified-bg: rgba(16, 185, 129, 0.14);
  --aq-status-review: #F59E0B;   --aq-status-review-bg: rgba(245, 158, 11, 0.14);
  --aq-status-stop: #F43F5E;     --aq-status-stop-bg: rgba(244, 63, 94, 0.14);
}
```

## 4. Mode A (Tab 1) & Mode B (Tabs 2–6) Architecture
- **Mode A (`Overview`):** Header row + `1.68fr : 1fr` Row 1 (Hero Attendance Telemetry with rescaled `2,200–2,500` lollipop stems + Hero 3-Layer Stacked Review Deck) + `1.68fr : 1fr` Row 2 (`Recent activity` + 2x2 Micro-KPI sparkline cards).
- **Mode B (Tabs 2–6):** Consistent 4-card top KPI strip + viewport-locked 4-column execution shell (`64px` Icon Rail + `272px` Active Queue with pill filter counts & auto-height cards + fluid `1fr` Evidence Canvas with pinned emerald Statutory Verification Bar + `360px` sticky scrollable Decision Inspector with 1 dynamic primary emerald CTA).

## 5. Responsive Matrix & 7-Point Pre-Ship UI Gate
- Breakpoints: Wide (`>=1280px`), Compact (`1101–1279px`), Tablet (`801–1100px`, inspector slide-over), Small Tablet (`621–800px`, queue slide-over), Mobile (`320–620px`, see Doc 3).
- Pre-Ship Gates: (1) Floating Top Shell parity, (2) Zero Blue/Indigo residue, (3) `1.68fr : 1fr` Bento seam lock, (4) Dual-Theme WCAG AA contrast, (5) Self-hosted fonts + `tabular-nums` + RTL BiDi safety, (6) Evidence-only Mode B views, (7) Persistent `Demo Sandbox · Sample data` badge + zero overflow across all breakpoints.
