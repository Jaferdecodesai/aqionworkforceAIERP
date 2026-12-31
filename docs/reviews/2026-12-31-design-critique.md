# AqionWorkforce ERP — design critique, 31 December 2026

**Fix First** — Overview and Camps have the right overall structure and brand, but the other operational tabs leave most of their evidence and decision panels blank or mismatched, and Camps' Arabic request is unreadable in light mode.

Top 10: 3 blocker, 7 worth fixing, 0 minor. 4 additional findings are listed after the top 10.

**Scope:** Live site https://workforce.aqionlabs.ai, rendered in Chrome via Playwright at 1440×900 for all six tabs, plus Camps in light mode and Arabic mode, and Overview at 390px. Read-only; no sign-in was required. Compared with Jafer's two mockups, doc5-uiux.txt (V2.1) and design-direction-4tabs-ess.md. The live site changed during the review; the measurements below are from the refreshed build (`index-y9FIK-Hk.js`, `index-CCQUWS4d.css`). The click-through of every rail subview was done on the immediately preceding build; the refreshed default screens show the same missing content. Live values are computed styles; mockup descriptions are visual.

**Polish pass:** The refreshed build puts Overview activity rows on one line, removes the duplicate Camps "Decision Inspector" heading, and tightens the KPI layout. Two side effects are recorded: truncated cheque amounts (WF-011) and very small filter text, which is part of WF-007.

Screenshots: `/workspace/critique/aqionworkforce-2026-12-31/`.

## Top 10

### WF-001 · blocker · Camps, Workforce, Attendance, Payroll, Finance / dark

- **Element:** `.rail` subviews and `.canvas`
- **What's off:** The rail mostly changes only the canvas title. Attendance / Daily Muster Roll and all six Attendance subviews show nothing below the compliance strip; Finance is blank except for PDC Register, and clicking "Expand table" on Chart of Accounts does not add content. All nine Workforce subviews repeat the same 12-row directory, and all six Camps subviews repeat the same evidence timeline. Payroll / Salary Time Cards shows only the paragraph "Lock time cards, run the 2,500-worker batch…".
- **Target:** Render distinct content for every rail item (doc5 §6 and design-direction §3): Camps → Block → Room → Bed occupancy grid, 12-site variance bars and geofence evidence, while retaining the mockup's evidence timeline; Workforce employee statutory header and 7-document matrix; Attendance muster matrix and timesheet bars; Payroll time-card and payroll registers; Finance IFRS account tree, journal table and financial statements. Where a subview genuinely has no records, show the specified one-sentence empty state, such as "No journal entries for this period."

### WF-002 · blocker · Workforce, Attendance, Payroll, Finance / dark

- **Element:** `.canvas` headings and `.inspector`
- **What's off:** Canvas and inspector are disconnected. "Attendance / Daily Muster Roll" has the breadcrumb "Attendance / Overtime" and only an "Approve OT" button. "Finance / Chart of Accounts" shows "Finance / PDC-08821"; for that Held cheque the only action is an enabled primary "Mark Bounced (Post-Deposit)". Workforce shows an unexplained "39" under "Verify/Renew Document", followed by a gratuity settlement, with no employee summary. Payroll lists five actions without run totals or an audit trail.
- **Target:** Set the breadcrumb and queue from the active subview and selected record. Build every inspector to doc5 §5.3: heading + status pill, subject card, impact/diff card, pre-flight checklist, audit trail (Initiated by, Timestamp GST, Reason), one 44px primary CTA with 10px radius and helper caption, then a secondary action. For a Held PDC show cheque, party, bank, date and amount, current → next state, Dr/Cr lines, and state-appropriate actions (Deposit / Clear / Bounce). Show gratuity only in Workforce Final Settlement. Label the "39" count with the documents it refers to.

### WF-003 · blocker · Camps / light

- **Element:** `.arabic-bubble`, `.arabic`, `.gloss`
- **What's off:** After switching Camps to light, the worker's Arabic request is rendered in #0E1421 and its "EN: Could you transfer me to Al Muhaisnah Camp A…" gloss in #4B5568 on a fixed #252B41 bubble. Contrast is 1.32:1 for the Arabic and 1.86:1 for the English; both lines are effectively unreadable.
- **Target:** In light mode set `.arabic-bubble` to #EFF1F5, `.arabic` to #0E1421 (16.28:1) and `.gloss` to #4B5568 (6.64:1). Keep the dark combination #252B41 / #F4F6FC / #A9B4CC. Minimum text contrast is 4.5:1 (doc5 §7.2).

### WF-004 · worth fixing · All operational tabs / dark

- **Element:** `.modeb`, `.queue`, `.canvas`, `.inspector`
- **What's off:** Columns grow with the queue instead of scrolling independently, contrary to doc5 §5.3. Workforce's 40 queue cards stretch the workspace to 3,585px tall (page 3,844px); Finance stretches it to 1,607px. The centre and inspector are mostly empty below the first screen, and rail Settings sits at the very bottom of the page. The inspector computes to `position: static`.
- **Target:** At ≥1280px give `.modeb` a fixed height equal to 100vh minus the header, summary band and margins (for example `calc(100vh - 128px)` on Camps, adjusted for the KPI band on other tabs). Set `.queue`, `.canvas` and `.inspector` to `min-height:0; overflow-y:auto`, pin `.compliance` at the top of the canvas, and keep the 360px inspector actions visible. Use @tanstack/react-virtual for the 2,500-row directory and payroll lists.

### WF-005 · worth fixing · Workforce, Attendance, Payroll, Finance; Camps / dark

- **Element:** `.compliance`
- **What's off:** Every Workforce, Attendance, Payroll and Finance subview repeats "COMPLIANCE CHECKS · Net pay ÷ gross earned ≥ 85% · UNVERIFIED". Camps has relevant checks, but its strip is untinted #161A2E with a white "COMPLIANCE CHECKS" label, whereas the mockup uses a dark emerald fill and an emerald label.
- **Target:** Use module-specific checks with 6px dot + text or explicit check labels: Workforce document, visa and contract checks; Attendance PDPL Geofence, overlaps, 144h/3-week cap and Ramadan policy; Payroll MR 340/2026 ≥85%, MOD-97 IBAN and Emirati AED 6,000; Finance Sum(Debits) = Sum(Credits) with the actual difference. Dark strip: emerald tint and #34D399 label "COMPLIANCE CHECKS:"; light strip: #ECFDF5 fill; both with the emerald gradient outline, pinned at the top.

### WF-006 · worth fixing · Camps and all operational tabs / dark

- **Element:** `.modeb`, `.queue`, `.canvas`, `.inspector`, `.queue-card`, `.event`, `.subject`, `.route-card`
- **What's off:** The column widths match (64 / 272 / 668 / 360px), but the dark layering does not. Queue, canvas and inspector are all #161A2E with 20px radii, and inner queue and evidence cards are transparent with 14px radii, so cards lose the separation seen in the mockup. The gap is 12px. Pane headers have no divider. Camps `.subject` is a bare flex row, and `.route-card` wraps "Al Muhaisnah Camp A" and its room details into four lines.
- **Target:** Set `.modeb` gap to 16px. Set outer panes to #0F1221 with 24px radius and 1px #252C48 border; set inner cards to #161A2E with 16px radius. Add a full-width 1px divider under each pane header. Make `.subject` an inner 16px card with a #262B41 initials avatar. For `.route-card`, use `grid-template-columns: minmax(0,1fr) auto minmax(0,1.25fr)` with names at 14px/600 and the room line "Block A · Room 104 · Bed 3" at 12–13px #A9B4CC, matching the mockup's hierarchy.

### WF-007 · worth fixing · All tabs / light and dark

- **Element:** `.modeb h2`, body text, `.chip`, `.muted`
- **What's off:** The pages mostly ignore the doc5 §4.1 type scale. Queue and canvas h2s are 24px/700, while the Camps inspector h2 is 15px/700; no card heading uses the specified 600 weight. Most body and table text is 16px/400, titles are 16px/700, line heights are `normal`, and KPI numerals on both Overview and operational tabs are 28px. Queue filter chips are 10px, as is the inspector's "PENDING TRANSFER" badge. Selected-card metadata such as "480 Workers · 2 Supervisors" is #7A86A1 on #102A24, 4.17:1, and the ratio alert uses that same grey.
- **Target:** Pane headings 18px/600, line-height 1.30, −0.015em; queue titles and table primary text 14px/500–600, line-height 1.45; metadata 12–13px/400, line-height 1.40; chips and badges 12–13px for filters and 11px/500 for badges (never below 11px); KPI numerals 32–36px/500. Put Micro-KPI values and sparklines on separate lines or give the value a full-width row if needed to fit "AED 251.5K" at 32px. Use #A9B4CC for selected dark metadata (7.32:1) and #F59E0B plus a 6px dot for the ratio alert.

### WF-008 · worth fixing · Overview / light

- **Element:** `.hero-grid`, `.bars`, `.bar`, `.tooltip`, `.deck-*`, `.pager`
- **What's off:** The review deck shows only one pale card: `.deck-back` and `.deck-mid` sit 18px and 10px below the top of the 165px front card and are completely hidden; later CSS also overrides their green fills with translucent white. The "Last 30 days" chart has 23 bars, 14px wide at 55% white, with 4px bottom corners. The tooltip overlaps the upper part of the bars, and the faint grid visible in the mockup is barely visible because the opaque hero gradient is painted over it. The "1 of 14" pager text still sits above the vertical centre of its two arrows.
- **Target:** Place the rear layers above the front: e.g. front card 28px down within `.deck`, mid layer 14px above the front and back layer 28px above, inset 4px and 8px per side; remove the later overrides and use #679389 / #ADC9C5 / #E4F0EC per the mockup (or spec #34D399 / #A7F3D0 / #ECFDF5). Render 30 daily stems, 3–4px wide, `rgba(255,255,255,0.75)`, fully rounded both ends, active day #FFFFFF. Put the 14px-radius tooltip above the active stem without covering neighbouring bars. Paint the 28px grid layers before the gradient so the grid is visible. Add `align-items:center` to the later `.pager` rule, which currently overrides the earlier aligned rule.

### WF-009 · worth fixing · All tabs / light and dark

- **Element:** `.kpi .spark`, `.kpi-icon`, `.kpi .num`, Workforce director rows
- **What's off:** All 20 KPI cards across the six tabs use the same upward sparkline, including Payroll's "Run to compute" and Finance's "Trial balance" "AED 0.00". Every operational KPI icon is a generic "●" on a pale #DDF5EC square in dark mode; Overview icons are text glyphs (⌂, ▣, ▤, ▭). Counts appear as "2500" and "2462", Workforce shows "Exit date 2026-12-31" and "CAMP-A", and Payroll carries internal copy such as "Seeded exceptions until cleared".
- **Target:** Draw each 2px sparkline from that KPI's actual history (#047857 light, #10B981 dark, 3px-radius terminal dot); omit the sparkline when no history exists, per design-direction §1.6. Use distinct 18px outline SVG icons; dark icon squares #102A24 with #10B981 icons. Format counts with thousands separators ("2,500"), dates as "31 Dec 2026", and camps by name ("Al Muhaisnah Camp A"). Show uncomputed payroll as "—" with "Not calculated" beneath, then full AED values with two decimals in registers. Replace internal demo wording with operator-facing labels.

### WF-010 · worth fixing · Workforce and Finance / dark

- **Element:** `.table-wrap`, `.row`, Arabic employee names
- **What's off:** Workforce Directory and Finance PDC Register are headerless four-column div grids, with no indication of which centre row is selected. Every displayed Workforce row shows the raw code "CAMP-A", and Arabic names such as "سانجاي أحمد" are small 12px metadata. In the PDC Register, cheques are marked "Verified" with no lifecycle state in the table, and amounts are left-aligned. The register also shows seven state chips, starting "Held (15)", rather than the six specified states.
- **Target:** Use semantic tables with 12–13px/400 #A9B4CC headers and 14px primary cells separated by 1px #252C48 hairlines; mark the selected row #102A24 with an inset #10B981 edge. Workforce: employee initials, English name and Arabic name, EMP-XXXX, trade, named camp/room/bed, and status; render Arabic at a more readable size using IBM Plex Sans Arabic with `dir="rtl"`. Finance: right-align AED amounts with two decimals and use neutral dot + text pills for lifecycle states such as "Held" and "Deposited". Use the six states Held, Deposited, Cleared, Bounced - Pre-Deposit, Bounced - Post-Deposit, and Replaced / Returned.

## Additional findings

### WF-011 · worth fixing · Overview / light, desktop and 390px

- **Element:** `.activity-action` (new polish build)
- **What's off:** The latest polish makes activity rows single-line by truncating them with an ellipsis. The last row reads "PDC Received: Customer Payment · AED 45,…" on desktop and "PDC Received: Customer Payment · AED …" at 390px; the content is 355px wide in a 334px desktop cell.
- **Target:** Give the context column enough width across shared columns, reduce context text to the specified 14px, and never truncate an amount: keep "PDC Received: Customer Payment · AED 45,000" fully visible. At 390px allow this text to wrap (`white-space: normal`).

### WF-012 · worth fixing · Overview / light, 390px

- **Element:** `header.shell`, `.logo-mark`, mobile `.activity-row .status-pill`
- **What's off:** There is no page-level horizontal overflow (document width 390px; the tab strip scrolls internally, as specified). However, the header is three stacked rows, 192px tall, and the 36×36px mobile logo element renders entirely white. Activity status pills such as "Review" stretch to the full 312px row width.
- **Target:** Use the compact mobile top bar in doc5 §7.1: emblem + Sandbox + ع + avatar. Restore a visible 24–36px emblem in `.logo-mark`, cropped from the original logo. Add `justify-self:start` to `.activity-row .status-pill`.

### WF-013 · minor · Camps / dark, Arabic mode

- **Element:** `.gloss`, `.compliance`, rail active indicator
- **What's off:** Arabic mode mirrors the page, but interface labels remain English. The English gloss reads "?EN: Could you transfer me…" with the question mark moved to the left, because the gloss inherits RTL. Some English spans, including "2 pending", appear as "pending 2".
- **Target:** Set the English gloss to `dir="ltr"` and retain `dir="rtl"` on the Arabic. Wrap counts, IDs and other isolated LTR values in `<span dir="ltr" class="tabular-nums">`, translate primary UI labels, and mirror the rail's active bar to the inline-start edge.

### WF-014 · minor · Overview / light

- **Element:** `.sandbox`
- **What's off:** The light header shows only "Demo Sandbox", consistent with the light mockup but shorter than the persistent label required by doc5 §8. Dark Camps already shows the full label.
- **Target:** Use "Demo Sandbox · Sample data" in both themes.

## Per-tab notes

- **Overview (light):** The 1.68fr : 1fr grid, 16px gutters, aligned seams, 24px cards and emerald gradient match the spec. Remaining drift is the hidden review-deck layers, the chart, generic KPI icons and identical sparklines. KPI values differ from the mockup's sample figures; the design handoff says live counts should come from the repository, so those differences are not graded as errors.
- **Camps (dark):** Closest operational tab to its mockup. It keeps the four-column shell, selected emerald queue card, chronological GST timeline and bilingual request in dark mode. Surface layering, typography, missing subview content and the light-mode Arabic block still need work. The darker CTA gradient is an intentional contrast adjustment documented in the design handoff.
- **Workforce (dark):** The directory duplicates the queue and lacks the statutory employee header and document matrix. The queue says "0 pending" and "Review (0)" while the summary cards show 39 expiring documents, 22 missing documents and 7 pending HR approvals.
- **Attendance (dark):** All six subviews have an empty canvas. The queue repeats generic entries such as "Leave", "EMP-0120" and "Review flag." without worker names or bilingual request details.
- **Payroll (dark):** No time cards, register or multi-bank SIF preview are visible before a payroll run. The honesty about SAMPLE files is good, but the instructions replace the working table.
- **Finance (dark):** PDC Register is the only populated subview. Journal Entries stays blank even though the summary card reports 23 journals. The queue reports "All (17)", "Review (0)" and "Verified (16)".

## What's working well

- Correct default themes: Overview opens light and the other five tabs open in Obsidian Dark. Canvas colours match the spec (#EFF1F5 and #090B14), and the emerald brand replaces the legacy blue palette.
- The six-tab navigation and the main desktop grid proportions follow the mockups and spec. Fonts are self-hosted, and tabular numerals are applied globally.
- Most statuses pair a 6px dot with a text label. Camps' dark Arabic request is right-aligned with an English gloss, and financial table amounts use AED with two decimals where shown.
- No unstyled native form controls were visible on the reviewed screens. The first keyboard focus stop has a visible 2px emerald outline. Mobile Overview at 390px has no document-level horizontal overflow.

## What I couldn't judge

- Approval, payroll-run, posting and other write actions, and the states that follow them, because the review was read-only.
- Other user roles, the mobile ESS and kiosk experiences, and operational tabs at tablet or mobile widths.
- Real-device Safari and screen-reader behaviour.
- Whether every identical sparkline is backed by identical historical data; the rendered SVG paths examined were identical.
