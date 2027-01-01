# GEMINI.md — AqionWorkforce ERP (Google Antigravity Workspace Context)

## Product Identity & Strict Boundaries
- **Product:** AqionWorkforce ERP (`AqionWorkforce / ENTERPRISE ERP`), a 100% standalone proprietary AqionLabs FZ-LLC product.
- **Scale:** 2,500 construction & enterprise employees across 5 UAE labor camps and 12 active worksites managed centrally by 25 back-office/site system users (plus free switchable ESS worker portal).
- **Hard Exclusions:** Zero Zoho APIs, zero Zoho branding, zero Deluge references, zero third-party font CDNs (bundle `@fontsource/dm-sans` and `@fontsource/ibm-plex-sans-arabic` locally into `./dist/assets/`).

## Design System (AqionLabs V2.1 — Deep Emerald)
- **Light Bento Mode (Tab 1 Default):** Canvas `#EFF1F5` | Warm Alabaster Pane `#FAF9F7` | Card `#FFFFFF` | Ink `#0E1421` | Obsidian CTA/Nav `#0B101A` | Border `#E2E6EC`.
- **Obsidian Dark Mode (Tabs 2–6 Parity):** Canvas `#090B14` | Pane `#0F1221` | Card `#161A2E` | Active Emerald Tint `#102A24` | Border `#252C48`.
- **Deep Emerald Identity (Purge All Legacy Sapphire Blue `#3257BC`/`#4B73D7`/`#0C1A45` & Indigo `#6E5CF6`):**
  - Hero Gradient: `linear-gradient(145deg, #04231D 0%, #064E3B 38%, #047857 68%, #10B981 100%)`
  - Mobile Hero Gradient: `linear-gradient(155deg, #04231D 0%, #064E3B 38%, #047857 72%, #10B981 100%)`
  - Primary CTA Gradient: `linear-gradient(135deg, #047857 0%, #10B981 100%)`
  - Stacked Review Deck Layers: Back `#34D399` · Mid `#A7F3D0` · Front `#ECFDF5` (Dark `#102A24`)
  - Accent: `#047857` (Light) / `#10B981` (Dark)
- **Five Non-Negotiable Laws:** Evidence First · Text + 6px Color Dot Status · Floating 44px Capsule Chrome (strictly 6 tabs) · Pixel-Locked `1.68fr : 1fr` Bento Grid · Self-Hosted Bilingual Typography (`tabular-nums` + `dir="ltr"` BiDi isolation on IDs, IBANs, phone numbers, GPS, and cheque numbers).

## UAE Statutory Engines (Dec 2026 Baseline)
- **FDL 33/2021:** 8h/day (6h Ramadan), hard 144h/21-day cap, OT `1.25x` day / `1.50x` night & rest on basic hourly (`Basic/240`), Art. 51 Gratuity (21d yrs 1–5, 30d yrs 5+, capped at 24 months total wage, 14-day settlement SLA). Worked fixture: `AED 21,729.45` gratuity / `AED 22,329.45` net settlement.
- **MR 340/2026 WPS:** Unified payday 1st of month, zero grace period, `>=85%` net transfer floor, Emirati `AED 6,000` minimum check, strict 10-field CRLF `.SIF` (`EDR`/`EVP`/`SCR`), MOD-97 IBAN validator, 14-digit MoHRE Person ID.
- **MR 122/2026 Camps:** `>=3.7 m2/bed` (Dubai), `>=3.0 m2/bed` (Federal), `<=200:1` resident-to-supervisor ratio (`Mussafah ICAD Camp D` seeded at `480:2` to trigger live Review alert).
- **FDL 45/2021 PDPL:** Shift-window-only geofence capture, signed privacy notice check, 90-day coordinate purge.
- **FDL 50/2022 PDCs & GL:** Append-only posted journals (reversals only), closed-period locks, 6-state UAE PDC register (`1003`/`2003` strictly separate from `1002 Bank Account`), 6-month stale alerts, `AED 0.00` Trial Balance delta.

## Antigravity Verification Loop
Always verify every milestone using:
1. Terminal checks: `npm run typecheck`, `npm run test:uae-engines` (or `npm test`), `npm run build`.
2. Integrated Browser / Browser Subagent visual verification against the local Vite dev server across `1440px`, `1280px`, `1024px`, `800px`, `390px`, and `375px` in Light Mode, Obsidian Dark Mode, and Arabic RTL (`dir="rtl"`).
3. Attach verification screenshots and test outputs to a final **Walkthrough Artifact**.
