# AqionWorkforce acceptance QA — live site — 31 Dec 2026

Site: https://workforce.aqionlabs.ai (synthetic demo data)
Scripts: PRD section 7.1, /workspace/aqionworkforce/docs/doc1-prd.txt
Method: Python Playwright, headless Google Chrome (/usr/bin/google-chrome), fresh browser context per script. 1440×900 desktop, and 390×844 with iPhone user agent and touch.
Scope: testing only. Nothing was built, edited, committed, pushed or deployed.

## Results

| Script | 1440×900 | 390×844 |
|---|---|---|
| 1 — Atomic Camp-to-Site Transfer & MR 122/2026 Compliance | FAIL | FAIL (blocked: action controls not rendered) |
| 2 — ESS OT -> Approval -> Monthly Payroll -> WPS .SIF -> GL Post | FAIL | FAIL (blocked: action controls not rendered) |
| 3 — Exit Clearance, FDL 33/2021 Gratuity & Employee Re-Join | FAIL | FAIL (blocked: action controls not rendered) |
| 4 — PDC Bounce Reversal & Financial Statements | FAIL | FAIL (blocked: action controls not rendered) |
| 5 — Document Expiry & Missing Docs Remediation | FAIL | FAIL (blocked: action controls not rendered) |
| 6 — Dual-Theme, Arabic RTL, Keyboard & Responsive Sweep | FAIL | FAIL |

390 limitation: at 390px the Active Queue (`.queue`) and Decision Inspector (`.inspector`) are `display:none` on Workforce, Camps, Attendance, Payroll and Finance. The buttons those scripts need (Assign 3rd supervisor, Approve & flag for MoHRE, Approve OT, payroll actions, Mark Bounced, Verify/Renew Document) have zero size and are hidden. "Expand table" does not bring them back; it shifts the canvas so its left side is clipped. I did not click hidden controls with scripted force-clicks, because a user cannot reach them. So the 390 runs of scripts 1–5 are FAIL because the steps cannot be performed on mobile. I did not step through each 390 script beyond confirming this. Script 6 at 390 was covered by the responsive sweep.

Console errors, page errors and HTTP 4xx/5xx: none on page loads. The only page error seen was "Daily overtime cap exceeded", thrown when submitting 4h OT (issue 2.1). Document-level horizontal overflow was 0 at every width checked (1440, 1100, 800, 620, 390, 375). Content is still clipped inside the canvas on mobile (issue M1).

## Issues

### Mobile (all scripts)
- **M1 — Script 1–5, 390.** Expected: the scripts are "MVP Exit Criteria" and script 6 requires a "Responsive Sweep" with "active-record preservation". Happened: on Workforce, Camps, Attendance, Payroll and Finance at 390px, the Active Queue and Decision Inspector are `display:none`. The action buttons cannot be reached. The canvas is wider than its container (Camps canvas scrollWidth 621 vs clientWidth 272), and titles are clipped ("Evidence Canvas — Mu…", "Demo Sandbox · Sampl…"). Severity: blocker for mobile. Screenshot: /workspace/aqionworkforce/qa/2026-12-31/mobile-camps-full-390.png, mobile-camps-expand-390.png, mobile-camps-expand-scrolled-390.png

### Script 1
- **1.1 — step "immutable GST receipt + MoHRE flag appear", 1440.** Expected: "immutable GST receipt + MoHRE flag appear". Happened: after "Approve & flag for MoHRE →", the inspector changes to "TRANSFER APPROVED". No receipt appears anywhere (0 matches for "receipt"). The "MoHRE Accommodation Registry Update" line was already shown before approval, and the button still reads "Approve & flag for MoHRE →". The evidence entry still says "Transfer Request (Needs Review)". Severity: major. Screenshot: s1-5-1440.png
- **1.2 — transfer direction, 1440.** Expected: "approve a pending Camp Transfer from Al Muhaisnah Camp A to Al Quoz Camp B". Happened: the only pending transfer (EMP-1042) runs Al Quoz Camp B → Al Muhaisnah Camp A. Occupancy moved correctly for that direction: Al Quoz 291→290, Al Muhaisnah 612→613. Severity: minor (seed data or PRD wording disagree; the flow itself works). Screenshot: s1-2-1440.png
- **1.3 — after assigning the 3rd supervisor, 1440.** Expected: Camp D flips to Verified. Happened: it does flip to Verified with 3 supervisors, but the Compliance Alert still reads "480 Residents : 3 Supervisors (160:1) exceeds statutory 200:1. Recommendation: Assign 3rd Supervisor." Severity: minor. Screenshot: s1-3-1440.png
- Passing checks at 1440: Camp D starts as Review, 480 workers, 2 supervisors. After approval the Review Deck went from 14 to 13 pending. No console or network errors.

### Script 2
- **2.1 — "submit 4h Daytime OT with Arabic note", 1440.** Expected: "Switch to ESS worker EMP-1042, submit 4h Daytime OT with Arabic note". Happened: submitting 4h (and 3h) throws an uncaught page error "Daily overtime cap exceeded". Nothing is submitted and no message is shown on screen. PRD 3.1 itself says ordinary overtime is "capped at 2 hours/day", so the PRD contradicts itself here. A 2h fallback submission succeeded ("Request sent for approval"). Severity: major. Screenshot: s2-2-4h-1440.png
- **2.2 — ESS request content, 1440.** Expected: the submitted 4h request with its Arabic note. Happened: a 1h submission was also stored as "Request approval for 2 hours of daytime overtime." The hours entered do not appear in the request text. The approver view shows no Arabic note and no RTL text or EN gloss (0 `[dir=rtl]` nodes). Severity: major. Screenshot: s2-4b-sitemanager-selected-1440.png
- **2.3 — ESS "Sign out", 1440.** Expected: switch from ESS back to a back-office persona. Happened: clicking Sign out on /ess leaves the page on /ess. I continued by opening the root URL directly, where the persona switcher works. Severity: minor. Screenshot: s2-3-signout-1440.png
- **2.4 — "switch to Payroll Officer, approve OT (verify RTL + EN gloss)", 1440.** Expected: Payroll Officer approves the OT. Happened: "Role Payroll Officer cannot attendance.approve_ot". The queue stays at 8 pending. The PRD storyboard (Act 4) gives L1 OT approval to the Site Manager. As Site Manager, approving worked: the first EMP-1042 OT became Verified. The newly submitted EMP-1042 request at the bottom of the queue stayed in Review. Severity: major. Screenshot: s2-4-1440.png
- **2.5 — "run Dec 2026 Monthly Payroll for 2,500 staff (< 500ms)", 1440.** Expected: the run computes payroll. Happened: after "Run 2,500-Worker Batch" the page shows "Saved", but Net payroll and Gross payroll stay "Run to compute" and the run stays Review. There is no Lock time cards control. "< 500ms" could not be verified because no result appeared. Severity: blocker. Screenshot: s2-5-1440.png
- **2.6 — "clear pre-seeded sub-85% deduction and IBAN alerts", 1440.** Expected: the 3 seeded exceptions are cleared. Happened: "Clear exceptions and rerun" shows "Saved", but "Blocked lines" stays at 3 ("Seeded exceptions until cleared"). Severity: major. Screenshot: s2-6-1440.png
- **2.7 — "download .SIF" / "Exported .SIF passes strict 10-field CRLF validation (SCR-07 = 2500, SCR-08 === Sum(EDR Fixed + Variable))", 1440.** Expected: SCR-07 = 2500. Happened: the file downloaded (0000000445776261231093000-ENBD.SIF). It starts with a line "SAMPLE - not for bank submission" followed by LF, not CRLF, although PRD 3.2 says "no header row". It has 1,818 EDR rows, and SCR-07 = 1818, not 2500. Every line has 10 fields and CRLF endings. SCR-08 = 5129531.25 equals the sum of EDR fixed + variable. Severity: major. File: s2-download-1440.sif
- **2.8 — "click Post Payroll to Finance" / "balanced Payroll Accrual JV posts into Finance", 1440.** Expected: the Payroll Accrual JV is visible in Finance. Happened: after Post, the Finance "Journals" KPI went from 23 to 24, but the payroll run still shows Review. Finance > Journal Entries shows an empty canvas, so the JV and its balance cannot be seen. Trial Balance delta shows AED 0.00. Severity: major. Screenshot: s2-9-Journal-1440.png

### Script 3
- **3.1 — "Initiate exit for seeded 6.33-yr supervisor … and complete all 4 department clearances", 1440.** Expected: that step. Happened: Workforce > Exit & Clearance shows the same directory of 40 employees. There is no Initiate exit control and no clearance rows (0 matches for "clearance" or "Initiate"). Severity: blocker. Screenshot: s3-1-1440.png
- **3.2 — "Final Settlement unlocks only after clearance", 1440.** Expected: settlement locked until clearance. Happened: "Approve Gratuity Settlement" is enabled from the start, before any exit or clearance. Clicking it produced no visible change, no "Saved" and no download. The amounts shown are correct: Gratuity AED 21,729.45, Leave encashment AED 1,800.00, Net settlement AED 22,329.45, "14-day SLA". Severity: major. Screenshot: s3-5-approve-settlement-1440.png
- **3.3 — "exports printable PDF, and supports Employee Re-Join with fresh tenure start date", 1440.** Expected: PDF export and Re-Join. Happened: there is no PDF export. The Re-Join sub-view shows the same directory and inspector, with no Re-Join action. Severity: major. Screenshot: s3-4-rejoin-1440.png

### Script 4
- **4.1 — "execute Mark Bounced (Post-Deposit) with AED 100 return fee", 1440.** Expected: a return fee of AED 100. Happened: there is no fee prompt or input. The bounce applies immediately. PDC-45000 (Sample Customer LLC, AED 45,000, Deposited) changes to Bounced/Blocked. Deposited goes 1→0 and Bounced 1→2. The Journals KPI goes 23→25 and the PDC Vault goes from AED 251.5K to AED 206.5K. Severity: major. Screenshot: s4-3-1440.png
- **4.2 — "Posts Dr Accounts Receivable 45,000 / Cr Bank Account 45,000 + bank-charge JV, reopens original AR invoice with original aging date, updates Bank Reconciliation, and preserves Assets = Liabilities + Equity", 1440.** Happened: Journal Entries, Bank Reconciliation, AP/AR Aging and Financial Statements all show an empty canvas (breadcrumb "Finance / PDC-45000"). None of these outcomes can be verified in the UI. Trial Balance delta shows AED 0.00. Severity: major. Screenshot: s4-4-Journal-1440.png, s2-9-Journal-expanded-1440.png
- Note: the default selected PDC-08821 (Al Jaber Group, AED 45,000) is Held, not Deposited. The deposited AED 45,000 cheque is PDC-45000.

### Script 5
- **5.1 — "Filter Workforce > Document Expiries to 0-30 Days", 1440.** Expected: a 0–30 day filter. Happened: Doc Expiries shows the directory (All (40), all Verified). There are no bucket filter chips and no document rows, so no document status is shown. Severity: major. Screenshot: s5-1-1440.png
- **5.2 — "renew Residency Visa (+2 years) in Decision Inspector" / "Status flips from Blocked/Review to Verified", 1440.** Happened: "Verify/Renew Document" shows "Saved", and Documents expiring and the inspector counter go from 39 to 38. No visa, renewal period or status change is shown. The count stays 38 after F5 reload, but the reload resets the persona to SU. The seeded counter is 39, while PRD 5.2 says 38. Severity: major. Screenshot: s5-2-1440.png

### Script 6
- **6.1 — "all tap targets >= 44px", 1440 and 390.** Happened: the six top tab buttons and the search pill are 36px tall at every width. Severity: minor. Screenshot: s6-5-1440-Overview-1440.png
- **6.2 — "IDs/IBANs/phones remain dir="ltr" inside RTL", 1440.** Happened: Arabic mode sets dir=rtl and lang=ar. No ID text node has dir="ltr" or `<bdi>`. On Overview and Workforce, EMP-IDs compute to direction rtl. In the Camps inspector, EMP-1042 and the MoHRE ID compute to ltr. No IBAN or phone was visible on the screens checked. RTL also reorders mixed text visually, for example "1 of 14" shows as "of 14 1", "14-day SLA" as "day SLA-14", and "pending 0". Labels stay in English in Arabic mode. Severity: major. Screenshot: s6-2-arabic-overview-1440.png, s6-2-arabic-Workforce-1440.png
- **6.3 — "test Cmd/Ctrl+K (EMP-1042, Sonapur, PDC)", 1440.** Happened: EMP-1042 returns Amal Al-Mansoori. PDC returns the PDC list. "Sonapur" returns all 5 camps, not only Al Muhaisnah Camp A (Sonapur). Severity: minor. Screenshot: s6-3-cmdk-fresh-Sonapur-1440.png
- Passing checks: Light (#EFF1F5) ↔ Obsidian (#090B14) toggles both ways. Arrow keys move between tabs (Overview→Workforce→Camps→Attendance, and back). Document overflow is 0 at 1440, 1100, 800, 620, 390 and 375. The Bento seam is aligned at 1440 (868 : 516 ≈ 1.68 : 1) and at 1100. Below that the layout stacks.

## Not tested / ambiguous
- 390 step-by-step runs of scripts 1–5: blocked because the queue and inspector are not rendered (M1).
- Payroll run time "< 500ms": no run result appeared.
- Journal lines, AR invoice reopening, Bank Reconciliation and Assets = Liabilities + Equity: the Finance sub-views render empty.
- Script 2 says the Payroll Officer approves OT, but the storyboard and role table give L1 OT approval to the Site Manager.
- Script 2 asks for 4h OT, but PRD 3.1 caps ordinary OT at 2h/day.
- IBAN and phone dir in RTL: no IBAN or phone was displayed on the screens checked.
