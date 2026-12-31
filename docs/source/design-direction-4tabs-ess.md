# AqionWorkforce ERP MVP: Design Direction for Workforce, Attendance, Payroll, Finance and ESS

Author: Picasso, Head of Design. Audience: Aqion WorkforceERP and the frontend developer. Local design handoff only.

## 0. Sources and precedence

| Code | File in /workspace/aqionworkforce/docs/ | Use |
| --- | --- | --- |
| S | doc5-uiux.txt (also doc5-uiux-design-spec.pdf) | Deep Emerald V2.1 UI/UX spec |
| P | doc1-prd.txt (also doc1-prd.pdf) | Modules, fields, roles, ESS scope and validation rules |
| OL | mock-overview-light.jpg | Light visual source of truth, Mode A |
| CD | mock-camps-dark.jpg | Dark visual source of truth, Mode B |
| LG | logo.png; logo-lockup.png | Original logo and cropped lockup |

Jafer wants the logo and dashboards to match his mockups exactly. Reproduce Overview and Camps against OL and CD. For the other tabs, the mockups decide the visual treatment; an explicit functional rule in S or P decides behaviour and data. Conflicts are listed in section 1.10.

Anything not defined by these sources is marked **Proposed, confirm with Jafer**. Every number, person, cheque and amount quoted below is sample data from the mockups or the deterministic demo seed, unless it is a stated rule or a design measurement. Keep the environment pill **Demo Sandbox · Sample data** visible in all demo views. Add a visible "Sample data" caption to any static design preview. Live counts must come from the repository; do not hardcode them.

Measurement basis: both mockups are 2688 × 1512 px JPEGs with no declared CSS viewport. Measurements marked "img px" are source-image pixels; other pixel values are CSS values. JPEG samples vary by a few values per channel. Use the S token when the sample differs only by compression; use the mockup when the visible design differs.

## 1. Extracted visual language

### 1.1 Colour tokens: light and dark

| Token / role | Light: build value | Dark: build value | Source and sampled evidence |
| --- | --- | --- | --- |
| --aq-canvas | #EFF1F5 | #090B14 | S 3.1, 3.2. OL #F0F1F6; CD #0A0D16 |
| --aq-pane-warm (rail and Mode B panes) | #FAF9F7 | #0F1221 | S 3.1, 3.2. CD panes #101322 to #111423 |
| --aq-surface | #FFFFFF | #161A2E | S 3.1, 3.2. OL #FEFEFE; CD inner cards #151A2C to #171A2E |
| --aq-surface-tint (selected card, review deck) | #ECFDF5 | #102A24 | S 3.2. OL deck front #E4F0EC; CD selected queue #0F2C30 to #122B31 |
| --aq-ink | #0E1421 | #F4F6FC | S 3.2. OL H1 #070C17; CD title #F3F6FE |
| --aq-ink-secondary | #4B5568 | #A9B4CC | S 3.2. OL date #4B505A; CD body #A1A8BA |
| --aq-ink-muted | #7C869B, decorative only; see 5.3 | #7A86A1, restricted; see 5.3 | S 3.2 |
| --aq-border | #E2E6EC | #252C48 | S 3.2. OL divider #E5E6EA; CD borders sampled up to #323548 |
| --aq-obsidian | #0B101A | #0B101A | S 3.2. OL active nav and Review queue CTA #0A0E19 to #0E121E |
| --aq-accent | #047857 | #10B981 | S 3.2 |
| --aq-accent-hover | #065F46 | #34D399 | S 3.2 |
| --aq-accent-soft | #D1FAE5 | #102A24 | S 3.2; dark value reuses dark tint |
| --aq-accent-glow | Not defined in S | rgba(16,185,129,0.22) | S 3.2; CD selected card, active nav and primary CTA glows |
| Operator avatar | #0B101A | #1E233D | S 5.1. CD avatar #2F3553 |
| Nested Arabic evidence surface | #EFF1F5 | #252B41 | Dark sampled from CD Arabic block; light reuses S canvas token (**Proposed, confirm with Jafer**) |
| Initials avatar | #ECEDF3 | #262B41 | Sampled OL activity avatars and CD inspector avatar |

Emerald and status tokens:

| Token / role | Light | Dark | Source and sampled evidence |
| --- | --- | --- | --- |
| --aq-hero-grad | linear-gradient(145deg, #04231D 0%, #064E3B 38%, #047857 68%, #10B981 100%) | Same | S 3.2. OL hero: top-left #062620, top-right #0D5C47, bottom-left #0A5743, bottom-right #16B380. Approval card follows the same direction |
| --aq-cta-grad | linear-gradient(135deg, #047857 0%, #10B981 100%) | linear-gradient(135deg, #059669 0%, #10B981 100%) | S 3.2. CD CTA runs left to right #037554 → #0C8E6A → #10B686. Replace for text-bearing buttons with the accessible gradient in 5.3 |
| Active top tab | #0B101A, white text | #046752, white text | OL and S 5.1 for light; CD sampled for dark. S specifies a brighter dark gradient; CD wins |
| Review deck back / mid / front | Sampled: #679389 / #ADC9C5 / #E4F0EC | No dark mockup | OL. S 3.2 gives more saturated #34D399 / #A7F3D0 / #ECFDF5. Use OL sampled values for fidelity |
| KPI icon square | Background sampled #DDF5EC; icon S #047857 | #102A24 background, #10B981 icon | OL; dark equivalent **Proposed, confirm with Jafer**, reusing S tokens |
| Sparkline | #047857 | #10B981 | S; OL sparkline samples #2AA37B |
| Verified | #15803D; bg #DCFCE7 | #10B981; bg rgba(16,185,129,.14) | S 3.2. OL verified bg #D4F3E8, text #0D3A2E, dot #16A675 |
| Match | #047857; bg #D1FAE5 | #34D399; bg rgba(52,211,153,.14) | S 3.2 |
| Review / Pending | #B45309; bg #FEF3C7 | #F59E0B; bg rgba(245,158,11,.14) | S 3.2. OL review bg #FCEDC4, text #7E521A, dot #DD8700; CD pending badge #342922 |
| Blocked / Stop | #BE123C; bg #FFE4E6 | #F43F5E on rgba(244,63,94,.14); text needs a fix | S 3.2. OL blocked bg #FDDEDC, text #701D25, dot #F74751 |
| Compliance strip | #ECFDF5 fill with S emerald gradient outline | Fill sampled #0D2B2E; label sampled #3AA78C; border sampled #29685F | S 5.3; dark samples from CD. Use S #34D399 for the dark compliance label |

Logo samples (LG, logo.png, fully opaque pixels): emblem top-right #38BC8A, top #2AA57A, right #27A277, left #0C5648, bottom-left #0E4240, bottom #0C4540. Wordmark "Aqion" #0D1523, "Workforce" #077456, subtitle #445166. The logo emblem is brightest at the upper right and darkest at the lower left. Keep the artwork unchanged and do not repaint the dashboards to match it.

Do not introduce other colours. Remove the legacy blue and indigo tokens still present in P 4.1, including the old Match colour #284EA8, Sapphire #3257BC and #4B73D7, and Indigo #6E5CF6.

### 1.2 Typography

Use self-hosted DM Sans and IBM Plex Sans Arabic, weights 400, 500, 600 and 700 (S 4). OL and CD use a geometric sans with medium-weight, tightly tracked headings and heavier card titles, consistent with DM Sans. No serif appears. Apply tabular-nums to all KPIs, AED values, IDs, percentages and Dubai timestamps (GST).

| Role | Size / weight | Line-height / tracking | Use |
| --- | --- | --- | --- |
| Hero KPI | 48 to 56px / 500 | 1.05 / -0.03em | Overview hero; ESS latest net salary |
| Page H1 | 34 to 40px / 500 | 1.12 / -0.03em | Mode A heading under the date eyebrow |
| Micro-KPI | 32 to 36px / 500 | 1.10 / -0.025em | KPI cards |
| Card / pane H2 | 16 to 18px / 600 | 1.30 / -0.015em | Active Queue, Evidence Canvas, Decision Inspector |
| Arabic evidence | 16 to 17px / 500 | 1.55 / 0 | Worker submissions |
| Body / table primary | 14px / 500 to 600 | 1.45 / 0 | Employee names, nav, queue titles, ledger lines |
| Metadata / eyebrow | 12 to 13px / 400 | 1.40 / 0 | Breadcrumbs, dates, EN gloss, pager |
| Micro-label / badge | 11px / 500 | 1.30 / +0.02em | Status pills, axis labels, Cmd+K |

Source: S 4.1. The hero numeral in OL is the largest text, followed by the page heading and the micro-KPIs; preserve that hierarchy. The implementation should follow the explicit S type scale. Arabic UI uses IBM Plex Sans Arabic with no negative tracking. Do not go below 11px in the back office.

### 1.3 Geometry, radii and spacing

OL geometry:

- Content runs from x≈84 to x≈2605, with outer margins of about 84 img px.
- The left column ends at x≈1642 and the right column starts at x≈1677, ending at x≈2605. Widths are about 1558 and 928 img px: **1.68 : 1**. The same seam continues through the lower row.
- Hero row y≈375 to 889 (about 514 img px tall). Lower row y≈924 to 1455 (about 531 img px tall). Gaps between cards are about 35 img px in both directions.
- KPI cards occupy x≈1677 to 2125 and x≈2158 to 2605; the two rows split between y≈1173 and y≈1210.
- Hero corners curve over roughly 30 to 36 img px; KPI and review deck corners are slightly tighter.

CD geometry:

- Rail x≈56 to 172; queue x≈208 to 839; evidence canvas x≈875 to 1890; inspector x≈1927 to 2632. All start at y≈239 and end near y≈1455.
- Gaps between columns are about 35 img px. Inner cards are inset about 35 to 40 img px from their pane edges.
- Each pane header is separated from its content by a full-width hairline at y≈384.

Build with the explicit S tokens: outer card radius 24px, review deck front 20px, inner card 16px, tooltip 14px, controls 10px, pills 9999px; gutter 16px; nav height 44px; rail 64px; queue 272px; inspector 360px; maximum content width 1680px. Use spacing values of 4px (nav inset), 8px, 12px, 16px, 20px (KPI padding) and 24px (hero padding). The 8px, 12px and 24px steps are **Proposed, confirm with Jafer**.

OL has a very soft shadow under floating capsules and cards. CD relies on thin borders, with emerald glows on active elements. Keep cards mostly flat.

### 1.4 Shell: navigation, rail and header

**Light shell (OL).** Three separate floating white capsules in one row.

1. Start: logo lockup, followed by an inner search capsule, "Search staff, camps, PDCs", with a Cmd+K keycap.
2. Centre: exactly six tabs, **Overview · Workforce · Camps · Attendance · Payroll · Finance**. The active tab is an obsidian pill with white text; inactive tabs are grey text.
3. End: environment status with a green dot, theme toggle, circular ع language toggle, and circular initials avatar.

**Dark shell (CD).** The same three zones sit inside one wide, rounded, dark bordered container. Search reads "Search workforce, camps, tasks...". The theme control is a paired moon/sun capsule. The active Camps tab is dark emerald with a soft glow. Section 1.10 reconciles the two shells.

**Theme toggle.** Switch between Light Bento and Obsidian Dark instantly, preserving tab, subview, filters and selected record. S 5.3 makes Mode B default to Obsidian Dark; OL shows Overview in light. Both themes must work on every tab. Give the toggle an accessible name.

**Headers.** OL has a date eyebrow ("Thursday, 31 December 2026 · Dubai"), an H1 beneath it, and an obsidian pill CTA at the end ("Review queue ↗"). CD has no separate page header. For the four operational tabs, use the Camps canvas header: title plus breadcrumb, for example "Payroll / December 2026", with at most one module-level action at the end.

**Rail (CD).** A narrow rounded vertical panel with thin outline icons. The active icon is emerald on a dark emerald rounded square, with a 3px luminous emerald bar on the rail's outer edge (S 5.3). The settings/filter button is anchored at the bottom. OL has no rail. Workforce has nine and Finance has eight subviews in S, more than the five shown in CD, so let the rail's icon list scroll vertically while the bottom button stays fixed. Show tooltips on hover and keyboard focus, and give every icon an accessible name.

### 1.5 Card types

| Card | Anatomy | Source | Reuse |
| --- | --- | --- | --- |
| Hero telemetry | Emerald gradient, faint square grid, uppercase tracked eyebrow, translucent pill, large white number, sub-line, period filter, rounded white chart bars, white tooltip | OL | Overview; ESS home summary card |
| Review deck | Emerald gradient card, "PENDING APPROVALS", large count and lighter "pending", two rear layers above a pale mint front card; route, person, detail, end chevron, centred ‹ 1 of 14 › pager | OL | Overview; no additional gradient decks in operational tabs |
| Operational pane | 24px rounded outer pane, hairline border, heading row, divider, independent scroll | CD | All four tabs |
| Queue card | 16px inner card; title and status pill; two or three metadata lines; amber inline alert when needed; selected state with emerald border, tint and glow | CD | All four tabs |
| Timeline evidence card | Time and GST in a narrow start column; coloured dot; title; detail; optional nested bilingual block | CD | All four tabs |
| Inspector cards | Subject card, origin → destination card, pre-flight checklist, audit trail, full-width CTA, helper caption, secondary button | CD | All four tabs |
| Activity list and KPI | See 1.6 and 1.8 | OL | All four tabs |

### 1.6 KPI pattern

Use the same KPI card as the Overview mockup: white surface in light, 24px radius, 20px padding, hairline border. Top line: 32px mint rounded-square icon (10px radius) with a thin line icon, followed by the label. Below: large medium-weight tabular value, a 12 to 13px sub-metric, and a smooth 2px emerald sparkline at the end side finishing in a small glowing dot. OL arranges these in a 2 × 2 grid with 16px gaps.

Render a sparkline only when a real historical series exists. Otherwise omit it; do not draw invented trends. For ratios, state the denominator in the sub-metric, as in OL "2,491 / 2,500 staff". If a KPI filters the current view, make the whole card a button with a visible focus ring.

### 1.7 Chart pattern

- **Hero chart (OL):** rounded-cap vertical white bars on a very faint white grid, without axis lines. The selected bar is solid white; the others are translucent. A white rounded tooltip above the selected bar has two lines: value ("2,462 present") and date ("30 Dec 2026"). The period selector is a translucent pill at the upper end ("Last 30 days ▾").
- **Sparkline (OL):** no axes, no fill and no legend; one smooth curve and a terminal dot.
- **Operational tabs:** draw charts inside normal pane surfaces using the Overview sparkline colour (#047857 light, #10B981 dark), rounded bar ends, hairline grid, direct value labels and the same rounded tooltip. In dark mode the tooltip uses #161A2E with a #252C48 border (**Proposed, confirm with Jafer**). Use amber or rose only for threshold breaches, always with a text label.
- Give each chart a text summary or an accessible data table.

### 1.8 Tables, lists and pills

**Activity list (OL).** Header "Recent activity" with "View all →" at the end. Each row contains a circular initials avatar with name and ID, a context summary, a status pill, and an end-aligned GST time with a chevron. Rows are about 89 img px tall and separated by 1px hairlines. No zebra stripes.

**Tables.** Use the OL activity-row treatment inside the CD evidence pane: no zebra stripes, 1px hairlines, 12 to 13px secondary header labels, 14px primary cells, and an initials avatar or module initials badge in the first column. Align amounts to the end of the line. A selected row uses the CD selected-card treatment: emerald tint and an inset emerald edge. Minimum row height 44px; two-line rows 48 to 56px (**Proposed, confirm with Jafer**). Virtualize tables over 100 rows with @tanstack/react-virtual (P 6.1).

**Filter chips (CD).** Rounded pills: "All (52)", "Review (14)", "Verified". The active chip has a lighter fill and border; Review carries an amber dot. Use the same chips with live counts in every queue.

**Status pills.** Fully rounded, with a 6px circular dot and explicit text (S 2.1). OL uses dark text on pale green, amber or rose. CD uses translucent dark backgrounds with lighter text. For a qualifier, follow CD: "Review · MR 122/2026". Add a dot to standalone badges such as CD's rectangular "PENDING TRANSFER", because S 2.1 explicitly requires dot plus text.

Lifecycle states that do not by themselves indicate compliance (for example On Leave, Held or Deposited) use a neutral pill with the same dot and label, in secondary ink (**Proposed, confirm with Jafer**).

### 1.9 Logo usage

- Both mockups place the original horizontal lockup at the start of the top shell: hexagonal emblem with the A and connected nodes, then **AqionWorkforce** and tracked **ENTERPRISE ERP** underneath. The logo never sits on the emerald gradient.
- OL: lockup about 255 × 49 img px. CD: emblem about 60 img px tall. The CD rail contains no logo.
- OL wordmark: near-black "Aqion", emerald "Workforce", grey subtitle. CD: near-white "Aqion", lighter green "Workforce", light grey-blue subtitle; emblem unchanged.
- Use logo.png without redrawing, retracing, stretching or adding shadows. Its visible artwork occupies roughly x 171 to 1876, y 751 to 1295 within a 2048 × 2048 transparent canvas, so crop it for display. logo-lockup.png is a 1000 × 342 crop on an opaque white background; use it only on white.
- Crop the compact emblem directly from logo.png (approximately x 171 to 657, y 751 to 1295) for the ESS header, mobile top bar, favicon and PWA icon.
- S 1.2: horizontal lockup minimum height 28px digital or 10mm print; clearspace at least half the emblem height; compact emblem minimum 24 × 24px; favicon 32/180px. S also specifies monochrome #0E1421 or #064E3B for print, but no monochrome file is supplied.
- No dark-background logo asset is supplied. The light logo's "Aqion" is effectively invisible on dark. Ask Jafer for the official dark lockup. Until then, place the original light lockup inside a white capsule. Recolouring only the wordmark pixels to S #F4F6FC, #34D399 and #A9B4CC would need Jafer's approval.
- PDF payslips and reports use the original light lockup on white (S 1.2).

### 1.10 Conflicts between the spec and mockups

| Topic | Spec / PRD | Mockup | Decision |
| --- | --- | --- | --- |
| Top shell | S 2.1 and 5.1: three discrete 44px floating capsules; full-width slab headers prohibited | OL: three discrete capsules. CD: all zones inside one wide rounded container | Use three discrete capsules in both themes for the new tabs, because S 2.1 is an explicit non-negotiable law. Confirm with Jafer because CD differs |
| Touch targets | S 5.1: 44px nav with 36px circular controls. S 7.2: every interactive control at least 44 × 44px | Visual controls are smaller than their capsules | Preserve the visual design on desktop where possible; expand hit areas. On touch screens let the shell grow so every target is 44 × 44px |
| Environment label | S and P: "Demo Sandbox · Sample data" | OL: "Demo Sandbox". CD: "Sandbox · Sample data" | S 8 and P explicitly require the full label. Use it |
| Dark active tab | S 5.1: #047857 to #10B981 gradient, white text | CD: darker emerald, about #046752 | Follow CD; it also passes contrast |
| Theme defaults | S: Overview light, tabs 2 to 6 dark. P 6.2 config: DEFAULT_THEME=light | OL light, CD dark | Follow S and the mockups unless Jafer decides otherwise. Persist a manual choice across tabs (**Proposed, confirm with Jafer**) |
| Light operational canvas | S 5.3: Mode B light switches to Warm Alabaster #FAF9F7 | OL light canvas #EFF1F5 with white cards | Use #EFF1F5 canvas and #FFFFFF cards in all light views for consistency. Apply #FAF9F7 to Mode B pane shells if S 5.3 is treated as explicit. Ask Jafer |
| Review deck colours | S: #34D399, #A7F3D0, #ECFDF5 | OL: muted rear layers and pale #E4F0EC front | Follow OL |
| Hero chart count | S and P: 30 daily stems, 3 to 4px | OL: 24 thicker rounded bars | S and P explicitly define a 30-day chart. Keep 30 data points with the mockup's rounded-cap appearance |
| Status and dark tint | S 3.2 differs slightly between its own descriptions; P 4.1 has legacy Match colours and dark tint #1E233D | OL and CD samples differ slightly | Use S 3.2 CSS, including dark tint #102A24, plus the contrast fixes |
| Gradients in operational tabs | S 5.3 specifies an emerald gradient CTA; P 5.3 limits gradients more strictly | CD has an emerald gradient approval CTA | Keep the gradient only for the single primary confirmation CTA in an inspector |
| Rail logo | S 1.2 places the compact emblem on the Mode B rail | CD rail has no emblem | Follow CD |
| Sample employee detail | No conflict in requirements | OL: Amal Al-Mansoori · Helper. CD: EMP-1042 · HVAC Technician | Illustrative sample inconsistency; render from one seed record |
| Transfer direction | P 7.1 script 1: Al Muhaisnah Camp A → Al Quoz Camp B | OL and CD: Al Quoz Camp B → Al Muhaisnah Camp A | Render the stored record; align the demo script if needed |

## 2. Shared pattern for the four operational tabs

All four tabs use the **Camps dark mockup shell**: 64px rail, 272px Active Queue, fluid Evidence Canvas and 360px sticky Decision Inspector. Each column scrolls independently. Put subviews only in the rail; do not add stacked horizontal sub-navigation (S 2.1).

~~~text
[ logo + search ]   [ Overview | Workforce | Camps | Attendance | Payroll | Finance ]   [ status | theme | ع | avatar ]
[ KPI card ] [ KPI card ] [ KPI card ] [ KPI card ]          Proposed compact summary band
[ rail | Active Queue   | Evidence Canvas                       | Decision Inspector ]
       | title + count  | Title / breadcrumb            action   | title       status |
       | filter chips   | Compliance checks                      | subject            |
       | queue cards    | Table, chart or timeline               | change / impact    |
       |                |                                        | checklist + audit  |
       |                |                                        | primary + secondary|
~~~

**Summary band: Proposed, confirm with Jafer.** Neither mockup combines a KPI row with Mode B. Put four compact versions of the OL KPI card in one row above the operational columns, aligned to the same outer edges. At 1280px the centre canvas is roughly 450 to 550px wide, too narrow for four currency cards. Reduce compact KPI padding to 12px 16px and use a 32px value. If Jafer prefers the exact Camps frame, remove this band.

**Wide tables: Proposed, confirm with Jafer.** For Workforce Directory, Daily Muster Roll, Payroll Register, Journal Entries and Financial Statements, add an "Expand table" control to the canvas header. It temporarily moves the queue into the same drawer used on tablets, giving the table more width. The inspector shows the selected row. This stays within the existing screen.

**Inspector anatomy (CD).** Heading and status pill; subject card with initials, name, EMP-XXXX and relevant identifier; impact card in the origin → destination format; pre-flight checklist; audit trail (Initiated by, Timestamp GST, Reason); full-width primary CTA; prerequisite helper caption; secondary action. S specifies a 44px CTA with 10px radius.

Shared states are **Proposed, confirm with Jafer**, because S does not define empty, loading or error visuals:

| State | Behaviour |
| --- | --- |
| Default / selected | CD queue and panes. Selecting a row updates the inspector without losing scroll position |
| Empty, no records | Keep the pane header. Show one plain sentence and, if the role permits, the relevant primary action. No illustrations |
| Empty, filtered | "No records match these filters." with "Clear filters". Keep filter chips and counts |
| Loading | Preserve pane dimensions. Show flat placeholders in existing surface and border colours; set aria-busy. Never replace loading data with zero |
| Error | Status pill "Error", a plain explanation and "Retry". Keep filters, selection and unsent input. Never show a failed financial action as successful |
| Approval-needed | Review pill in queue and inspector; show before/after impact and checklist. After a decision, update the pill, counts and audit trail, and announce the result |
| Blocked | Blocked pill and a written reason. Disable the primary action and associate the reason with it using aria-describedby. Link to the record that needs correction where possible |
| Saving / submitted | Disable repeated submission; button text names the operation, such as "Posting...". Show the GST timestamp on success |
| Read-only / restricted | Show authorized data without mutation controls. Do not expose salary, bank or identity data to unauthorized roles |

Roles (P 1.3): Super Admin has full access. HR Manager controls Workforce and reads Camps and Attendance. Camp Supervisor is scoped to assigned camps. Site Manager is scoped to assigned sites in Camps and Attendance. Payroll Officer controls Payroll and Attendance and reads Workforce. Accountant controls Finance and reads Payroll GL summaries. Executive Viewer is read-only, with executive override on escalated settlements and transfers. Apply these permissions throughout.

## 3. Per-tab direction

The selected KPI sets below are assembled from documented fields. The choice of which four metrics appear is **Proposed, confirm with Jafer**. All example figures are sample data.

### 3.1 Workforce

**Purpose.** Give HR one record for each of about 2,500 employees: statutory identity, documents, assignment, role changes and exit. Main roles: HR Manager and Super Admin; Payroll Officer reads.

**Layout.** Same four-column shell as the Camps mockup, route /workforce/:subview?/:employeeId? (P 6.1). Rail subviews from S 6:

1. Directory (2,500 virtualized)
2. Doc Expiries
3. Missing Docs
4. Role Changes
5. Warning/Appreciation Letters
6. Exit & Clearance
7. Final Settlement
8. Re-Join
9. HR Help Desk

Queue cards follow CD: employee initials, English name, Arabic name, EMP-XXXX, trade, camp or site, and a status pill. Directory selection shows that employee in the centre. For list-heavy work, use the expanded table option from section 2.

**Hero/KPI row.** No filled hero; the four tabs remain evidence-first. Use four compact versions of the **same KPI card as Overview mockup**:

- Active workforce: active employee count against total staff (sample: 2,500 active employees).
- Documents expiring: count in Expired and 0-30 Days buckets (sample: 38 expiring within 30 days).
- Missing documents: count against the 7-document checklist (sample: 22 missing documents).
- Pending HR approvals: count of role/salary changes and other HR items awaiting a decision.

**Main views.**

- **Directory:** OL activity-row table. Columns: employee (initials, English name with Arabic name beneath), EMP-XXXX, trade and department, camp/room/bed, work site, lifecycle status. Department tree filtering can sit in the existing search/filter area (**Proposed placement, confirm with Jafer**).
- **Employee statutory header:** at the top of the canvas when an employee is selected, an inner 16px card like the CD inspector subject card. Show 14-digit MoHRE Person ID, Emirates ID, visa and fixed-term contract dates (S 6). Additional employee master fields from P 2.1: nationality, gender, date of birth, passport, labour card, reporting manager, emirate/location policy group, probation end date, bank routing code/IBAN. Show sensitive fields only to permitted roles.
- **Doc Expiries:** filter chips for Expired (Blocked), 0-30 Days (Review), 31-60 Days and 61-90 Days. Cover passport, visa, Emirates ID, labour card, medical fitness and site HSE certificates. Rows show document type, document number, expiry date and status.
- **Missing Docs:** seven-row compliance checklist in a CD inner card: Signed MoHRE Contract, Passport Scan, Visa Copy, Emirates ID, Medical Fitness, IBAN/Salary Card Proof, Signed PDPL GPS Notice. Each row has a status pill: Verified, Review, Blocked or Missing (P 5.1). Provide the same documents across employees in a matrix only through horizontal scrolling inside that matrix; keep employee names pinned at the start (**Proposed, confirm with Jafer**).
- **Role Changes:** CD origin → destination card showing prior designation, site, Basic and allowances → new values, with effective date. State that historical payslips remain unchanged.
- **Warning/Appreciation Letters:** CD chronological timeline. Each letter shows type, GST timestamp and action to open the bilingual PDF. Arabic content sits in the CD nested right-aligned block with the EN gloss below.
- **Exit & Clearance:** exit type (Resignation, Termination, Deceased), lifecycle status, and four clearance rows: Site Manager (tools/PPE), Camp Supervisor (room/locker/bed release), HR (visa/EID cancellation), Finance (petty cash/advance recovery).
- **Final Settlement:** CD checklist plus a line breakdown of gratuity, unused leave encashment, outstanding loan and net settlement, with the 14-day SLA. Sample data from P: net settlement AED 22,329.45.
- **Re-Join:** pre-flight checklist for completed final settlement, zero pending loans, and a new joining date strictly after the termination month.
- **HR Help Desk:** queue cards for grievances and certificate requests, showing category owner, SLA clock and status pill.

**Chart.** An optional document-expiry bar chart using the same four expiry buckets, drawn with rounded emerald bars and labelled counts, is **Proposed, confirm with Jafer**. The filter chips already carry these counts, so it can be omitted.

**States.** Apply section 2 shared states.

- Empty: "No documents in this expiry bucket." or "No missing documents for this employee."
- Loading: placeholder employee header, seven document rows and timeline cards.
- Error: failed document upload or import keeps the selected file and mapping where possible. For CSV import, show duplicate and invalid rows before committing; use the documented template, column mapping and duplicate detection.
- Approval-needed: Role Changes show Review; inspector CTA **Approve Role/Salary Change**. Final Settlement remains Blocked until all four departments clear, then enables **Approve Gratuity Settlement**. Re-Join is Blocked if any guard fails.

**Data and primary actions.** Data: employee master, documents, lifecycle history, letters, clearances, settlements and help desk tickets listed above. Primary actions: add employee; bulk import Excel/CSV; **Verify/Renew Document**; **Approve Role/Salary Change**; **Export Bilingual Mail-Merge PDF**; **Sign Clearance**; **Approve Gratuity Settlement**; **Execute Re-Join**. Export CSV/PDF roster as defined in P.

**Light/dark notes.** Dark follows CD exactly. In light, employee header and document cards are white, with selected employee rows in #ECFDF5 and a #047857 border. Expired documents use the same Blocked pill in both themes. Do not use a green gradient behind identity fields.

### 3.2 Attendance

**Purpose.** Record daily presence by site, verify check-in evidence, approve timesheets, overtime and leave, and handle worker requests before payroll. Main roles: Site Manager, Payroll Officer and Super Admin; HR Manager reads.

**Layout.** Same Camps mockup shell, route /attendance/:subview?/:recordId?. Rail subviews from S 6: Daily Muster Roll; Individual Timesheets; OT & 144h Cap Monitor; Leave Management; Kiosk Mode Simulator; ESS Requests Queue.

Queue: one CD card per site for the muster roll (site name, work date, pending count), or one card per worker/request in the other subviews.

**Hero/KPI row.** Same KPI card as Overview mockup, compact:

- Present today: with the sub-metric present / expected, using attendance records.
- Review needed: out-of-radius geofence events and regularization requests.
- Overtime: total overtime hours for the selected period.
- 144h cap: workers exceeding 144 hours in a rolling 3-week period (sample: 3 workers).

**Main views.**

- **Daily Muster Roll:** site bulk matrix (S 6). Rows are employees; columns are the attendance date or dates being confirmed, with status choices **Present, Absent, Unpaid, Sick, Annual, Rest Day, Public Holiday** (P FR-ATT-01). Use a labelled select or a compact status pill control in each cell, not colour-only cells. Show the Ramadan 6h policy indicator. Show the offline-queue badge when supervisor entries are cached, using the same wording pattern as the kiosk: count cached and sync state.
- **Individual Timesheets:** employee and date rows allocating hours to site and task, with Regular, Daytime OT, Night OT and Rest/Holiday buckets (P 2.1). S 6 specifies task-linked daily timesheet bars. Draw these as horizontal rounded bars in the OL sparkline emerald, with hours printed beside each bar. Distinguish buckets by text labels or distinct patterns as well as colour.
- **OT & 144h Cap Monitor:** table of worker, site, rolling 21-day hours, and a horizontal bar with a marked 144h limit. Above 144h: Blocked pill and the CD-style inline alert. P allows Super Admin override; record it in the audit trail.
- **Leave Management:** OL-style rows showing worker, leave type, dates, balance effect and approval status. Show balances for Annual, Sick, Maternity and Parental leave using the P 2.1 accruals.
- **ESS Requests Queue:** CD queue cards and the CD bilingual evidence block. Show the worker's Arabic text right-aligned at 16 to 17px, EN gloss beneath, and Dubai GST timestamp. Include Leave, Loan, Ticket and Overtime requests as defined in S 6.
- **Kiosk Mode Simulator:** open or embed the existing /attendance/kiosk experience defined in S 6: high-contrast dark full-screen view, Dubai GST clock, EMP-XXXX/QR/facial capture frame, bilingual confirmation and offline sync badge, touch targets at least 64px. Do not create a separate kiosk design.

**Evidence and inspector.** Pin a compliance strip above the selected record: for example PDPL Geofence, overlapping entries, 144h/3-week cap and Ramadan policy. Show each check with text. Geofence evidence uses the CD timeline: latitude, longitude, accuracy, distance from site and timestamp GST. Display location only for shift check-in/out events; state when signed PDPL notice is missing.

Inspector subject is the worker. Impact card shows the requested change, for example existing attendance → requested correction, or requested overtime hours → applicable rate (1.25x or 1.50x). Include checklist and audit trail.

**States.** Apply section 2 shared states.

- Empty: "No attendance recorded for this site and date." Offer the existing muster or biometric import action if permitted.
- Loading: placeholder matrix with the employee column retained; keep the selected date visible.
- Error: if bulk confirmation fails, keep unsynced entries and show them as cached or failed. If an import fails, identify the invalid rows. Do not mark cached punches as Verified.
- Overlap: when a timesheet overlaps another entry, mark both affected entries as Blocked and name the conflicting time range.
- Approval-needed: Review pill; inspector offers **Approve OT**, **Substitute Rest Day**, **Resolve Out-of-Radius Geofence**, or approval of Leave/Loan/Ticket, depending on the record.

**Data and primary actions.** Data from attendance_timesheets and location_pings (P 5.1): employee, work date, site, task, status, regular hours, day/night/rest overtime, Ramadan flag, rolling 21-day hours, and check-in coordinates. Primary actions: **Bulk Confirm Shift**, import biometric CSV, resolve geofence exceptions, approve overtime or substitute rest day, approve leave, attendance regularization and ESS requests.

**Light/dark notes.** In dark, matrix lines use #252C48 and selected cells use #102A24. In light, use white matrix cells, #E2E6EC lines and #ECFDF5 selection. Keep attendance status text legible in both themes; do not tint entire rows so strongly that status pills lose distinction.

### 3.3 Payroll

**Purpose.** Lock approved time, calculate monthly and off-cycle payroll, clear UAE WPS compliance checks, issue pay documents and post the result to Finance. Main roles: Payroll Officer and Super Admin. Accountant sees only read-only Payroll GL summaries (P 1.3).

**Layout.** Same Camps mockup shell, route /payroll/:subview?/:runId?. Rail subviews from S 6: Salary Time Cards; Components & Formulas; Allowances/Deductions & Advances; Monthly & Off-Cycle Runs; WPS .SIF Generator; Payslips & Reports.

Queue: pay runs by month or off-cycle in the two run-oriented views; employee or component cards in the other views (**Proposed grouping within existing subviews, confirm with Jafer**). Queue card lines: run or employee, period, count or net amount, status pill.

**Hero/KPI row.** Same KPI card as Overview mockup, compact:

- Net payroll: total net for the selected run, in AED.
- Gross payroll: total gross for the selected run, in AED.
- WPS Ready: same KPI and wording as Overview mockup (sample: 99.6%, 2,491 / 2,500 staff).
- Blocked payroll lines: count failing the MR 340/2026 gate.

**Main views.**

- **Salary Time Cards:** virtualized table of employee, period, regular hours, overtime buckets and lock status. Locked rows show a text lock status and cannot be edited in place.
- **Components & Formulas:** table separating **Basic Wage** from Housing, Transport, Food and Site Allowances. Columns: component, type, value or formula, pro-rata setting and reporting tag. Component types from P: Fixed/Variable Earnings, Scheduled Earnings, Benefits, One-Time/Recurring Deductions, Formula Components, Reporting Tags and immutable One-Time Correction Components.
- **Allowances/Deductions & Advances:** table for salary revisions and arrears, withhold/release, bonuses, and loan/advance EMI schedules. Loan detail reuses the P fields: Loan No., Disbursement Date, Monthly EMI, Repaid Amount, Remaining Balance, Next Installment Date, Closing Date.
- **Monthly & Off-Cycle Runs:** virtualized 2,500-worker payroll register (S 6). Columns: employee, basic, allowances, overtime, unpaid deduction, advance deduction, net pay, compliance status (P 5.1). Keep a totals row at the bottom of the register, styled with a stronger top hairline and 600-weight values (**Proposed, confirm with Jafer**).
- **Compliance gate:** pin the CD compliance strip above the register: MR 340/2026 net transfer floor of at least 85%, Emirati AED 6,000 minimum wage, 14-digit MoHRE Person ID, 9-digit CBUAE routing code, MOD-97 IBAN. Failed checks change the relevant check to Review or Blocked text.
- **WPS .SIF Generator:** multi-establishment, multi-bank and multi-frequency split summary (S 6). Table columns: MoHRE Establishment ID, agent bank/exchange house, pay schedule (monthly or weekly), employee count, total AED and filename. Selecting a file opens a preview of EDR, EVP and SCR lines in the system monospace font. Keep the preview LTR.
- **Payslips & Reports:** employee list with bilingual PDF download. Reports from P: Salary Details, F&F, Gratuity Liability, GPSSA/ADPF Social Security, Deductions, Loans, Salary Revisions, Salary Withhold, Payroll Journal.

No additional payroll chart is required. If a comparison is needed, use the totals row. A rounded horizontal bar showing net pay against the 85% floor inside the inspector is **Proposed, confirm with Jafer**.

**Inspector.** For a payroll line, show the worker subject card and a breakdown ending in net pay. For a whole run, show run totals, multi-level approval status and the resulting journal preview. For a sub-85% line, show the percentage and allow **Attach Sub-85% Deduction Proof**. Do not specify whether attaching proof alone permits export; that rule is not explicit in the docs.

**States.** Apply section 2 shared states.

- Empty: "No payroll run for this period." Offer existing actions to lock time cards and run payroll, according to role.
- Loading: running the Web Worker batch disables a second run and shows "Calculating payroll..." in the canvas. Keep the previous register visible only if clearly marked as the previous result.
- Validation: show each failing worker in a Review or Blocked row. Selecting the compliance failure filters to affected rows (**Proposed interaction, confirm with Jafer**). Sample data: two sub-85% deduction flags and one malformed IBAN.
- Error: failed WPS validation blocks download and lists the failed fields. Failed posting to Finance leaves the run unposted and allows retry without creating a duplicate journal.
- Approval-needed: multi-level pay run approval appears as a Review pill and the CD checklist. Once approved, show the approver and GST timestamp.
- Completed: after posting, show the Finance journal reference and remove repeated posting actions.

**Data and primary actions.** Data from payroll_runs and payroll_lines (P 5.1). Primary actions: **Lock Time Cards**, **Run 2,500-Worker Web Worker Batch**, **Attach Sub-85% Deduction Proof**, approve pay run, **Download .SIF & Bilingual PDF Payslips**, **Post Payroll to Finance →**.

**Light/dark notes.** Use full AED amounts with two decimals in registers and inspectors in both themes; compact values such as OL "AED 1.4M" are only for KPI cards. Dark monetary text stays #F4F6FC; deductions are written with a minus sign and a label, not only in red. In light mode, totals and selected rows use #ECFDF5.

### 3.4 Finance

**Purpose.** Let accountants record balanced double-entry transactions, reconcile banks, manage post-dated cheques and export financial statements. Main roles: Accountant and Super Admin. Camp Supervisors may submit camp petty cash vouchers within their scope (P 1.3).

**Layout.** Same Camps mockup shell, route /finance/:subview?/:voucherId?. Rail subviews from S 6: Chart of Accounts; Journal Entries; Payments & Receipts; Camp Petty Cash; Bank Reconciliation; AP/AR Aging; 6-State PDC Register; Financial Statements.

**Hero/KPI row.** Same KPI card as Overview mockup, compact:

- PDC Vault: same KPI as Overview mockup (sample: AED 1.4M, 18 cheques held).
- Trial Balance difference: sum of debits minus sum of credits, with Balanced or Out of balance text.
- Outstanding AR: total from the accounts receivable ledger.
- Outstanding AP: total from the accounts payable ledger.

Use only documented aggregates. Never include security cheques in cash forecasts, and never count a held PDC as cash.

**Main views.**

- **Chart of Accounts:** IFRS UAE tree grouped into Assets (1xxx), Liabilities (2xxx), Equity (3xxx), Revenue (4xxx), Direct Manpower Costs (5xxx) and Operating Expenses (6xxx). Rows show account code, name and balance. Use indentation with expand/collapse chevrons; rows retain OL hairlines.
- **Journal Entries:** append-only voucher table: JV ID, post date, description, debit, credit, status. Expand a voucher to show its lines. A posted voucher has no edit or delete action; the inspector offers **Reverse Journal** and shows the reversal reference.
- **Payments & Receipts:** invoices, supplier bills, payments and receipts with party, date, currency, amount, 5% UAE VAT and approval status. Include FTA tax-invoice PDF and recurring retainers as defined in P.
- **Camp Petty Cash:** CD queue cards per camp/site imprest, showing custodian ceiling and current balance where recorded. Selected voucher shows receipt evidence in the CD timeline and the approval action.
- **Bank Reconciliation:** two aligned tables, bank-account ledger lines and imported statement lines. Matching is shown with a **Match** pill. If the canvas is narrow, stack the two tables vertically (**Proposed layout, confirm with Jafer**).
- **AP/AR Aging:** party rows and columns for 30, 60 and 90+ days. Use labelled horizontal rounded bars beside the amounts if a chart is needed; this chart is **Proposed, confirm with Jafer**.
- **6-State PDC Register:** S 6 describes a lifecycle board. Use the six states **Held, Deposited, Cleared, Bounced - Pre-Deposit, Bounced - Post-Deposit, Replaced / Returned**. Render a compact row of six count chips matching CD filter chips, then a register table for the selected state. Six full board columns would not fit inside the Camps canvas at common desktop widths; this chip-and-register adaptation is **Proposed, confirm with Jafer**. If Jafer wants the literal board, use six horizontally scrollable columns within the canvas, with CD queue-card cheques.
- **Security Cheques:** separate filter within the PDC Register. Label them "Security Cheque · Lodgement blocked".
- **Financial Statements:** Daybook, Trial Balance, Profit & Loss and Balance Sheet, selected within this rail subview. Show date range/period, totals, and a compliance-style verification strip reading Assets = Liabilities + Equity or Sum(Debits) = Sum(Credits), with the actual difference.

**PDC inspector.** Subject card: cheque number, party, bank, cheque date, amount and direction (Received or Issued). Impact card: current state → next state, followed by the exact debit and credit lines from P 3.3. Show stale alerts relative to the six-month presentation deadline. Primary actions depend on state: Deposit, Clear or Bounce. For a bounced cheque, show the reopened receivable or bank reversal before confirmation.

**States.** Apply section 2 shared states.

- Empty: "No journal entries for this period." or "No cheques in this state."
- Loading: preserve accounting columns and show placeholder rows; do not display a zero balance while loading.
- Validation: an unbalanced journal shows Blocked and the difference; Post Journal is disabled. A locked period shows Blocked with "Period locked" and prevents posting or backdated edits.
- Error: preserve the draft voucher or matching selection. If a PDC transition fails, keep the cheque in its previous state and show the error.
- Approval-needed: pending sales/purchase approvals and petty cash vouchers use Review pills. Show the voucher and impact in the inspector.
- Success: show the posted JV ID and timestamp. Downstream trial balance and statements update from posted entries.

**Data and primary actions.** Data from coa_accounts, journal_entries, pdc_register, ap_ar, petty_cash and bank_txns (P 5.1). Primary actions: **Post or Reverse Journal**, **Approve Petty Cash**, **Match Bank Statement Line**, **Transition PDC (Deposit / Clear / Bounce)**, approve sales/purchase items, **Export Financial PDF Pack** (also CSV/PDF statements per P).

**Light/dark notes.** Debit and credit columns use primary ink in both themes. Use the Match pill for reconciled lines and the Blocked pill for bounced or unbalanced items. Keep the emerald gradient only on the posting or approval CTA. PDF exports remain light, white documents with the original logo, regardless of the screen theme.

## 4. ESS mobile view

### 4.1 Scope and 390px layout

ESS (/ess) is included free for all 2,500 workers. S 6 defines four bottom-navigation items: **Home · Payslips · Requests · Circulars**. The Home summary shows Latest Net Salary, Active Loan EMI Progress and Annual Leave Balance. P 2.1 also defines Employee Profile, Loan & Advance EMI Ledger, Leave/Loan/Ticket/Overtime requests, Timesheets, Onboarding/Exit Forms and bilingual HR Circulars with read receipts.

At 390px:

- Single column, 16px side margins, 16px between cards, 358px content width.
- Header: original cropped emblem (at least 24px), the screen title, and the circular ع language control. Add a profile control that opens Employee Profile (**Proposed placement, confirm with Jafer**). Header controls are at least 44 × 44px.
- Keep a small, visible **Demo Sandbox · Sample data** label in demo mode.
- Content scrolls as one page. Add bottom padding equal to the bottom bar height plus env(safe-area-inset-bottom), so the bar never covers content or actions.
- Bottom bar: four equal items from S, **Home · Payslips · Requests · Circulars**. Each item has a line icon above a visible label. Icons and labels use the same thin outline style as the CD rail. Minimum label size **11px**; recommended **12 to 13px**. Each target is at least **44 × 44px**; at 390px each of four items is about 97px wide. Use a minimum bar content height of 64px.
- Active bottom item: emerald icon and label on a mint tint, echoing the CD active rail item. In light use #047857 on #ECFDF5; in dark use #34D399 on #102A24. Mark it with aria-current="page".
- At 320px, keep all four labels; allow two-line labels and increase bar height instead of shrinking text below 11px.

### 4.2 Labour-camp workforce needs

- Use short, plain sentences and verbs: "Download payslip", "Request leave", "Check in". Avoid internal terms such as WPS, SIF, EMI or MOD-97 in worker-facing labels; say "monthly loan payment" or "salary file" where appropriate. Keep official terms only where the worker needs them.
- Pair every icon with a visible text label. Do not use icon-only actions.
- **Proposed larger type, confirm with Jafer:** ESS body 16 to 17px, card headings 18 to 20px, metadata minimum 14px, bottom-nav labels 12 to 13px. Primary actions 52 to 56px high. These sizes help workers reading outdoors or on small phones.
- Languages documented: **English and Arabic only**. Neither S nor P specifies Hindi, Urdu, Bengali or another language. P mentions multilingual worker rights notices in camps but does not name the languages. Ship English and Arabic, and ask Jafer before adding languages.
- Low bandwidth (**Proposed measures, confirm with Jafer**, based on the existing local-asset and PWA support): use the cropped, appropriately sized logo raster; inline SVG UI icons; CSS gradients; no photos, video or 3D. Load only the needed font subsets and weights, self-hosted. Load PDFs on demand when the worker opens one. Show paginated or limited recent lists.
- Preserve form input when the connection drops and show clearly whether a request was sent. Do not claim a request was submitted until the server or local repository confirms it. Offline caching is documented for supervisor muster rolls and the kiosk; offline ESS submission is **Proposed, confirm with Jafer**.
- Workers may share devices. Do not add automatic persistence of sensitive payslip or identity data beyond what the existing authentication design requires; provide a clear sign-out action in the profile area (**Proposed, confirm with Jafer**).

### 4.3 ESS screens

**Sign-in.** Required authentication state, not a new module. Use the original logo and two labelled fields: Employee ID and mobile OTP, as in S 6. Use numeric input mode for OTP and autocomplete attributes that support one-time codes. Show errors in plain language. Keep identifiers LTR.

**Home.**

1. Deep Emerald summary card, using the **Overview mockup hero**: eyebrow "Latest net salary", large AED amount, pay month, and the same rounded geometry. Below it, within the card, show Active Loan EMI Progress and Annual Leave Balance. Use solid white text and the contrast treatment in section 5.3.
2. Four request shortcuts in a 2 × 2 grid, using the **same KPI card as Overview mockup** but with a labelled icon and short action text: Leave, Loan, Ticket, Overtime. These correspond to the documented request types.
3. A short list of the worker's recent requests, using OL activity rows with status pills (**Proposed placement, confirm with Jafer**).
4. Links from Home or Profile to Employee Profile, Timesheets and Onboarding/Exit Forms. Keep these within /ess/:subview? rather than adding bottom-nav items.

**Attendance and check-in.** P defines mobile GPS geofenced check-in as an attendance method, but does not explicitly place a check-in control inside ESS. ESS does support submitting Timesheets. **Proposed, confirm with Jafer:** place one check-in/check-out card on Home, above or below the summary card, with a single large button labelled "Check in" or "Check out".

- Before: explain "Your location is checked only when you check in or check out during your shift."
- Success: Verified pill, site and time, for example the kiosk pattern "Verified · Check-In 06:14 GST".
- Outside the site radius: Review pill and "Check-in sent to your supervisor for review."
- Outside shift window or missing signed PDPL notice: Blocked pill and a plain explanation; do not capture location.
- Permission denied: explain how to allow location access and offer no invented alternative workflow.
- Do not show continuous tracking or a map tile service.
- Timesheets: list daily entries by date, site and task, with Regular, Daytime OT, Night OT and Rest/Holiday hours. Let the worker submit a timesheet as P defines. Block overlapping entries with a plain message.

**Payslips.** List available payslips by month using OL activity rows. Selecting one opens the PDF payslip viewer (S 6). Provide **Download payslip** for the bilingual PDF. Show net salary as the main value and a simple breakdown of Basic, allowances, overtime and deductions. Mask or omit bank details in the list. If no payslip exists: "No payslip available yet."

**Loans.** Open from the Active Loan EMI Progress area on Home. Show the full ledger defined in P: Loan No., Disbursement Date, Monthly EMI, Repaid Amount, Remaining Balance, Next Installment Date, Closing Date and repayment history. Use a rounded emerald progress bar with the repaid and remaining amounts written in text. No active loan: "You have no active loan."

**Requests, including leave.** The Requests tab lists submitted requests and lets the worker start a one-tap form (S 6).

- Leave: show the current balance before requesting. Keep fields to what the documented leave workflow needs: leave type, dates and an optional or worker-provided note. Exact ESS form fields are not specified; **Proposed, confirm with Jafer**.
- Loan, Ticket and Overtime: use the same form layout with only the fields required by that request. For Overtime, use hours and type, consistent with the demo's submission of daytime overtime.
- All forms accept Arabic or English with dir="auto". Use persistent labels, 16px or larger inputs, and full-width controls.
- Before final submission, show the entered details on the same screen or in a short review step (**Proposed, confirm with Jafer**). On success, show a Review pill and say the request was sent for approval.
- Submission routes directly into the Mode B operator queues and the Overview Review Deck (P FR-ESS-02). Show the same status to the worker.
- Include access to digital Onboarding/Exit Forms from Requests or Profile (**Proposed placement, confirm with Jafer**).

**Circulars.** OL-style list of bilingual HR circulars, with title, date and a status pill reading "Unread" or "Acknowledged". Open the circular, view its PDF, and acknowledge it. Store the signed read receipt timestamp in GST (P FR-ESS-01). Use text labels rather than an unread dot alone.

**Employee Profile.** Read-only view of the worker's own profile, using the CD subject card and inner detail cards. Show only the worker's own data. Do not add profile editing unless Jafer confirms it.

**ESS states.** Apply the shared empty, loading and error patterns with larger text.

| State | ESS treatment |
| --- | --- |
| Empty | One sentence and one relevant action, such as "No requests yet." and "New request" |
| Loading | Flat placeholders matching the summary card and list rows |
| Error | Plain explanation, preserved input and "Try again". If a PDF fails, offer "Download again" |
| Approval-needed | Worker sees Review / Pending approval; cannot approve their own request |
| Blocked | Explain the reason and what the worker can do, without exposing back-office notes |

### 4.4 ESS light/dark and RTL

- Default ESS theme is not specified. **Proposed, confirm with Jafer:** default to light, matching the Overview mockup, and support dark with the same tokens. The labour-camp kiosk remains dark as S defines.
- Arabic flips the whole ESS view to RTL, including header order, bottom navigation order, back arrows and list chevrons.
- Keep amounts, employee IDs, phone numbers and loan numbers isolated as LTR.
- Write Arabic labels with the same weight and a comfortable line height. Do not rely on uppercase styling for Arabic eyebrows.
- Use native Arabic translations for all four bottom labels. The spec does not supply the Arabic UI strings, so translation approval is an open question.

## 5. Responsive, RTL and accessibility

### 5.1 Responsive back-office rules

Follow S 7.1.

| Width | Four operational tabs | Overview / any Mode A bento |
| --- | --- | --- |
| ≥1280px | 64px rail + 272px queue + fluid canvas + 360px sticky inspector; max width 1680px | 1.68fr : 1fr, 16px gutters |
| 1101 to 1279px | 64px rail + 248px queue + fluid canvas + 320px sticky inspector | 1.5fr : 1fr, 20px outer padding; search narrows to 180px |
| 801 to 1100px | Inspector becomes a slide-over drawer opened by **Inspect** | Hero cards stack; 2 × 2 KPIs span full width below Recent Activity |
| 621 to 800px | Queue becomes a slide-over drawer; active record header stays sticky | Single-column bento; centre tabs scroll horizontally inside their capsule |
| 320 to 620px | Bottom docked navigation, targets ≥44px; preserve active record across tab switches | Compact top bar: emblem + Sandbox + ع + avatar; KPIs 2-up or 1-up |

Additional rules (**Proposed, confirm with Jafer**):

- Collapse the proposed four-card summary band to 2 × 2 below 1101px and to one column only if currency values would overflow.
- Back-office mobile still needs access to six tabs. S does not define how six tabs fit into the bottom bar. At 320 to 390px, use a 2-row grid of three labelled items, or a labelled navigation button that opens all six. Do not compress six labels into targets narrower than 44px.
- Subviews must remain reachable when the rail collapses. Put the current tab's subviews in a labelled control at the top of the active record area.
- Wide tables scroll inside their own container with a visible indication of horizontal scrolling. The page itself must not scroll horizontally. On mobile, render secondary details as stacked label/value lines using OL activity rows.
- Drawers trap focus while open, close on Esc, and return focus to the control that opened them. Keep sticky headers from covering focused elements.

### 5.2 RTL rules for the back office

- The ع control sets document.documentElement.dir="rtl" and lang="ar", and switches the primary font to IBM Plex Sans Arabic. English restores dir="ltr" and lang="en".
- Mirror the top capsule order, rail, queue, inspector, drawer entry sides and table column order with CSS logical properties: padding-inline, margin-inline, border-inline-start, inset-inline-start.
- Mirror directional arrows, chevrons, pager controls, the rail's active bar and route arrows. Do not mirror the logo, clock, check marks or search icon.
- Use <bdi dir="ltr"> or <span dir="ltr" class="tabular-nums"> for EMP-XXXX, 14-digit MoHRE Person IDs, Emirates IDs, IBANs, phone numbers, GPS coordinates, cheque numbers, journal IDs, account codes and SIF filenames. Isolate AED amounts as complete units.
- Worker-submitted Arabic text: right-aligned, native rtl, 16 to 17px, with EN: gloss underneath and Dubai GST timestamp, as in CD.
- Flip ArrowLeft/ArrowRight behaviour for top tabs if needed to follow visual order; keep keyboard order logical.
- Time charts may keep chronological order or mirror it, but choose one convention and document it. **Proposed, confirm with Jafer:** preserve left-to-right chronological time in charts and label the dates clearly.
- The hero gradient may stay in its original physical direction in RTL so it still matches the mockup; confirm during visual review.

### 5.3 WCAG 2.2 AA contrast checks

Calculated with the WCAG relative-luminance formula. Normal text needs 4.5:1; large text (at least 24px regular or about 18.66px bold) and meaningful non-text graphics need 3:1. Translucent colours are composited over the stated surface. Decorative hairline dividers do not need 3:1, but boundaries required to identify inputs and controls do.

| Pair | Ratio | Result |
| --- | --- | --- |
| Light #0E1421 on #EFF1F5 / #FFFFFF | 16.28 / 18.41 | Pass |
| Light #4B5568 on #EFF1F5 / #FFFFFF | 6.64 / 7.50 | Pass |
| Light muted #7C869B on #EFF1F5 / #FFFFFF / #ECFDF5 | 3.24 / 3.66 / 3.47 | **Fail** for text |
| Dark #F4F6FC on #161A2E | 15.91 | Pass |
| Dark #A9B4CC on #161A2E / #102A24 | 8.26 / 7.32 | Pass |
| Dark muted #7A86A1 on #090B14 / #0F1221 / #161A2E | 5.38 / 5.10 / 4.71 | Pass on these surfaces |
| Dark muted #7A86A1 on #102A24 / #252B41 | 4.17 / 3.83 | **Fail** |
| White on #04231D / #064E3B / #047857 | 16.62 / 9.72 / 5.48 | Pass |
| White on #059669 | 3.77 | **Fail** for normal text |
| White on #10B981 / mock #16B380 | 2.54 / 2.69 | **Fail** |
| White on CD dark active tab #046752 | 6.85 | Pass |
| White on OL active tab #0B101A | 19.03 | Pass |
| Light accent #047857 on #FFFFFF / #EFF1F5 / #D1FAE5 | 5.48 / 4.85 / 4.84 | Pass |
| Dark accent #10B981 on #161A2E | 6.78 | Pass |
| Dark accent #10B981 on light #FFFFFF | 2.54 | **Fail**; never use dark-theme accent text in light mode |
| Light Verified #15803D on #DCFCE7 | 4.57 | Pass, narrow margin |
| Light Match #047857 on #D1FAE5 | 4.84 | Pass |
| Light Review #B45309 on #FEF3C7 | 4.51 | Pass, very narrow margin |
| Light Blocked #BE123C on #FFE4E6 | 5.24 | Pass |
| Dark Verified, Match, Review on their tints over #161A2E | 5.46 / 6.82 / 6.33 | Pass |
| Dark Blocked #F43F5E on its tint over #090B14 | 4.75 | Pass, narrow margin |
| Dark Blocked #F43F5E on its tint over #0F1221 / #161A2E / #102A24 | 4.45 / 4.09 / 3.72 | **Fail** |
| OL sparkline #2AA37B on #FFFFFF | 3.17 | Pass for graphics, narrow margin |
| OL status dots: review #DD8700, verified #16A675, blocked #F74751 on their OL pill backgrounds | 2.39 / 2.64 / 2.79 | Low contrast; use S dot colours |
| Focus #10B981 on light #FFFFFF / #EFF1F5 | 2.54 / 2.24 | **Fail** |
| Focus #10B981 on dark #161A2E | 6.78 | Pass |
| Light borders #E2E6EC on #FFFFFF; dark borders #252C48 on #161A2E | 1.25 / 1.25 | Acceptable for decorative dividers; **Fail** if used as the only boundary of an input |
| Light logo "Aqion" #0D1523 on dark #0F1221 | 1.02 | **Fail** |
| Dark logo text S #F4F6FC / #34D399 / #A9B4CC on #0F1221 | 17.22 / 9.68 / 8.94 | Pass; S requires 7:1 for dark logo |


**Required contrast fixes.** Every replacement colour comes from S or the mockups.

1. **Light muted text:** use #4B5568 for all light timestamps, sub-metrics, axis labels, placeholders and helper text (6.64:1 on #EFF1F5). Keep #7C869B only for decorative elements or control boundaries, where it still reaches 3:1 on white (3.66:1).
2. **Dark muted text:** use #A9B4CC for text on selected, tinted, nested or status surfaces. It is 7.32:1 on #102A24 and 6.72:1 on #252B41.
3. **Primary CTAs:** replace both text-bearing CTA gradients with **linear-gradient(135deg, #047857 0%, #065F46 100%)** and white text in both themes. Minimum white contrast is 5.48:1; maximum is 7.68:1. This visibly reduces the bright end of the CD button, so show Jafer the before and after. Keep #10B981 for decorative glows and outlines.
4. **Dark active top tab:** use the CD sampled #046752 with white text, 6.85:1.
5. **Hero gradients:** preserve the original hero gradient in Overview to keep visual fidelity, but place all text over areas no brighter than #047857. In LTR, keep text at the upper left as in OL. In RTL and on narrow mobile screens, the text area changes, so add a local backing layer derived from #04231D or use the accessible hero treatment below.
   - Recommended accessible implementation for new ESS hero and for any hero where text crosses the bright area: keep the same four colours, and add an overlay of #04231D at 55% opacity behind text. Even over #10B981 this gives approximately #09664A, with white text at **6.97:1**. The overlay changes the appearance; confirm with Jafer.
   - Alternative: end the accessible hero gradient at #047857, for example **linear-gradient(145deg, #04231D 0%, #064E3B 38%, #047857 100%)**, keeping the original gradient token only for decorative regions. White text is then at least 5.48:1.
   - Make hero subtitles and eyebrows solid #FFFFFF. Translucent white at 75% falls to 3.80:1 even on #047857.
   - For hero filter pills near the bright upper-right corner, use a #04231D background at 55% opacity or darker, rather than a translucent white fill.
   - Chart bars carry information. White bars at 75% opacity fall to 2.01:1 on #10B981. Use solid white bars and keep the bright corner limited, or apply the darker backing behind the chart. Provide the chart values in an accessible table as well.
6. **Dark Blocked pills:** keep the #F43F5E tint and dot, and change the label to **#FFE4E6** (S light Blocked background colour). On the dark card tint this is 12.51:1; the dot remains at least 3.72:1 on the listed surfaces.
7. **Light status pills with narrow margins:** keep S backgrounds and dots, but use **#0E1421** for light Review and Verified labels if any hover or nested background could reduce contrast. #0E1421 is 16.76:1 on the light Verified background. Alternatively leave the current values unchanged, since both technically pass.
8. **Focus rings:** use 2px **#065F46** in light mode (6.79:1 on #EFF1F5) and 2px **#34D399** or #10B981 in dark mode. Add a 2px offset. Around emerald hero cards, use a double ring: an inner #FFFFFF ring and an outer #04231D ring, or offset the ring onto the surrounding canvas.
9. **Control boundaries:** give inputs, selects and checkboxes a distinguishable boundary: #7C869B in light mode on white (3.66:1), or #4B5568 for more definition; #7A86A1 in dark mode (4.71:1 on #161A2E). Keep #E2E6EC and #252C48 for decorative card and row dividers.
10. **Logo:** use the official dark logo asset once supplied; do not place the unmodified light wordmark directly on a dark surface.

### 5.4 Other WCAG 2.2 AA requirements

- Every status uses a dot and text. Errors also appear as text near the field.
- Keyboard: Cmd/Ctrl+K opens command search; arrow keys, Home and End navigate tabs; ArrowUp/ArrowDown move through queues; Esc closes drawers and dialogs (S 7.2).
- Focus must not be hidden behind sticky headers, inspectors or the ESS bottom bar (WCAG 2.4.11).
- Provide alternatives to dragging for PDC transitions and bank matching, using buttons or menus (WCAG 2.5.7).
- Meet the project's 44 × 44px touch target requirement, which is stricter than WCAG 2.5.8's 24 × 24px minimum.
- Do not require workers to transcribe or solve a cognitive test during sign-in; support OTP autofill and paste (WCAG 3.3.8).
- Support 200% zoom and text resizing without loss of content or function.
- Motion: 160 to 220ms with cubic-bezier(0.2, 0.8, 0.2, 1); initial stagger 30 to 45ms. Disable nonessential motion with prefers-reduced-motion: reduce.
- Use semantic tables, labels, headings and live regions for save, error and approval results.

## 6. Build checklist for the developer

- [ ] Build one shared token set from section 1, for light and [data-theme="obsidian"], and apply the fixes in section 5.3.
- [ ] Confirm which dark top-shell treatment Jafer wants; implement the shared shell once for all six tabs.
- [ ] Keep exactly six top tabs: Overview · Workforce · Camps · Attendance · Payroll · Finance.
- [ ] Compare Overview and Camps side by side with OL and CD before building the remaining tabs.
- [ ] Use the original logo.png crops; no retracing, stretching or logo shadows. Resolve the missing dark logo asset.
- [ ] Self-host DM Sans and IBM Plex Sans Arabic. Verify there are no third-party font requests.
- [ ] Use tabular numerals for every KPI, ID, currency amount and GST timestamp.
- [ ] Build the four tabs on the Camps Mode B shell with the rail subviews listed in section 3.
- [ ] Reuse shared KPI, status pill, filter chip, queue card, table, timeline, compliance strip and inspector components.
- [ ] Implement empty, filtered-empty, loading, error, blocked, approval-needed, saving and read-only states in each tab.
- [ ] Enforce P role permissions, including Payroll and Finance restrictions and camp/site scopes.
- [ ] Keep posted journals reversal-only; never present held PDCs or security cheques as cash.
- [ ] Build ESS at /ess with Home, Payslips, Requests and Circulars, plus access to profile, loans, timesheets and onboarding/exit forms.
- [ ] Verify ESS bottom-nav labels are at least 11px and every touch target is at least 44 × 44px at 320, 375 and 390px.
- [ ] Verify ESS submissions appear in the relevant operator queue and the Overview Review Deck.
- [ ] Verify English/Arabic switching, mirrored layout, LTR isolation of identifiers and Arabic evidence blocks.
- [ ] Check contrast in both themes on actual rendered components, including gradients, hover, selected and focus states.
- [ ] Complete keyboard-only navigation and reduced-motion checks.
- [ ] Test 1440, 1280, 1100, 800, 620, 390, 375 and 320px for horizontal overflow and clipped content.
- [ ] Virtualize lists over 100 rows.
- [ ] Search the build for legacy blue/indigo accents and remove them.
- [ ] Keep **Demo Sandbox · Sample data** visible throughout sandbox mode; label any preview data as sample data.
- [ ] Submit desktop and mobile screenshots in light, dark and Arabic RTL for design review. Do not deploy without Jafer's approval.

## 7. Open questions for Jafer

1. **Dark top shell:** should dark mode use the single enclosing container shown in the Camps mockup, or the three separate capsules required by the spec and shown in Overview?
2. **Default theme:** should Overview start light and the other tabs start dark, as the spec and mockups suggest, or should the whole app start light, as the PRD deployment configuration says? Should a manual theme choice persist across tabs?
3. **Light operational background:** should the four tabs use the Overview light canvas (#EFF1F5) or the spec's Warm Alabaster (#FAF9F7)?
4. **Dark logo:** can you provide the official dark-background logo file? If not, may the developer recolour only the wordmark pixels of the original file?
5. **Contrast changes:** do you approve darker CTA gradients and darker hero areas behind text where the original bright emerald fails WCAG AA?
6. **KPI band:** do you approve the proposed compact KPI row above the four operational workspaces, or should those tabs keep the exact Camps frame?
7. **Wide tables:** do you approve expanding the centre table by temporarily collapsing the queue?
8. **Review deck:** keep the muted deck colours in the Overview mockup or the more saturated deck tokens in the spec?
9. **ESS languages:** are English and Arabic sufficient, or should Hindi, Urdu or other languages used in the labour camps be added?
10. **ESS check-in:** should ESS Home include mobile GPS check-in/check-out? The PRD defines mobile check-in but does not explicitly place it in ESS.
11. **ESS theme and offline use:** which theme should ESS open in, and should workers be able to draft or submit requests while offline?
12. **ESS form fields:** which exact fields should each leave, loan, ticket, overtime, timesheet and onboarding/exit form collect?
13. **Arabic copy:** who will provide or approve Arabic translations for navigation, buttons and worker-facing messages?
14. **Finance PDC view:** is a state-filter register acceptable, or is the six-column lifecycle board required?
15. **Payroll deductions:** does attaching proof for a deduction below the 85% floor allow the payroll line to be exported, or must the deduction always be corrected?
16. **Module scope:** the PRD refers to 39 ERP sub-capabilities, but a separate Applicable ERP Modules specification is not in this folder. Is there another document the developer should check before building?
