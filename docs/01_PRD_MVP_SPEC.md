# Document 1: AqionWorkforce ERP — Product Requirements Document (PRD) & Live Demo Specification

## Executive Summary & Governance
- **Product:** AqionWorkforce ERP (`AqionWorkforce / ENTERPRISE ERP`), standalone AqionLabs FZ-LLC product.
- **Scale:** 2,500 active employees managed by 25 back-office system users + free switchable ESS portal for all 2,500 workers.
- **Design Standard:** AqionLabs Unified Dashboard UI/UX Standard V2.1 (Deep Emerald).
- **Regulatory Baseline (Dec 2026):** UAE FDL 33/2021 (as amended), MR 340/2026 WPS, MR 122/2026 Camps, FDL 45/2021 PDPL, FDL 50/2022 PDCs.
- **Hosting:** Cloudflare Workers with Static Assets (`wrangler.jsonc`, `not_found_handling: "single-page-application"`).
- **Persistence:** Profile 1 Deterministic Seed (`mulberry32(20261231)`) + Browser IndexedDB (`Dexie.js`) with 1-click Demo Reset; Profile 2 / Production Hono Edge API + Cloudflare D1 SQLite + R2 Document Vault via unified `IAqionWorkforceRepo` interface.

## Engineering Performance Targets
- Seed Hydration (2,500 staff): `< 150ms` cold start into IndexedDB.
- Global `Cmd/Ctrl+K` Bilingual Search: `< 15ms` across 2,500 staff, camps, sites, PDCs.
- 2,500-Worker Monthly Payroll & WPS `.SIF`: `< 200ms` off main thread (Web Worker).
- Virtualized Table Scrolling: 60 FPS (`@tanstack/react-virtual`, `< 30` active DOM rows).
- Accounting & Statutory Accuracy: `AED 0.00` Trial Balance delta; 100% CBUAE 10-field CRLF `.SIF` validity.
- Sovereignty: 0 third-party font CDN requests.

## 1. User Roles (25 Back-Office Seats + Free ESS Demo View)
1. **Super Admin (2):** All 6 tabs, RBAC/Blueprints, statutory rules, Demo Reset.
2. **HR Manager (3):** `Workforce` CRUD, CSV bulk import (rule-code IDs), Doc Expiries, Missing Docs, Role Changes, Bilingual Mail-Merge Warning/Appreciation PDFs, 4-Dept Exit Clearance, Final Settlement, Re-Join, HR Help Desk.
3. **Camp Supervisor (5):** `Camps` bed allocation, MR 122/2026 checklists, headcount reports, camp transfers, camp petty cash.
4. **Site Manager (6):** `Camps` & `Attendance` site quotas, Daily Site Reports (DSR), daily tasks (Assigned/Pending/Finished), geofence review, bulk muster roll/Kiosk Mode, timesheets, L1 OT approval, purchase requisitions.
5. **Payroll Officer (3):** `Payroll` & `Attendance` time cards, salary components/formulas/corrections, advances/loans, 2,500-worker monthly & off-cycle runs, MR 340/2026 gate, multi-bank `.SIF`, bilingual PDF payslips, GL post.
6. **Accountant (4):** `Finance` COA, append-only journals/reversals, AP/AR & 5% VAT, purchases, petty cash reconciliation, bank rec, 6-state UAE PDCs + Security Cheques, Daybook/TB/P&L/BS PDFs.
7. **Executive Viewer (2):** Read-only `Overview` Bento, consolidated reports, escalated approvals.
8. **ESS Employee Portal (Free for all 2,500 via `/ess` & Persona Switcher):** Profile, Bilingual Payslips, Loan EMI Ledger, Leave/Loan/Ticket/OT Requests (Arabic + EN gloss), Timesheets, Onboarding/Exit forms, HR Circulars.

## 2. Core Functional Requirements (FR-IDs)
- `FR-OVR-01/02`: Mode A Bento telemetry (`2,200–2,500` Y-axis), 3-layer stacked Review Deck (`1 / 14`), Recent Activity feed, 2x2 emerald Micro-KPI sparklines.
- `FR-WRK-01..06`: Virtualized 2,500-employee master, bulk CSV import, 7-document checklist & expiry buckets (`Expired` Blocked, `0-30d` Review, `31-60d`, `61-90d`), Role Change, Bilingual Warning/Appreciation PDFs, Resignation/Termination/Deceased 4-dept Clearance & FDL 33/2021 Gratuity, Re-Join guard (paid F&F, zero loans, DOJ after exit month), HR Help Desk.
- `FR-CMP-01..04`: 4-level Camp->Block->Room->Bed register enforcing `3.7 m2/bed` (Dubai) / `3.0 m2/bed` (Federal) & `<=200:1` supervisor ratio; 12-site manpower quotas & daily tasks (Assigned/Pending/Finished); PDPL shift-locked geofence evidence; atomic Blueprint camp/site transfers flagging MoHRE registry update.
- `FR-ATT-01..03` & `FR-ESS-01..02`: Daily muster roll across all 12 sites (summing to active present count), Kiosk Mode, biometric CSV import, task-linked timesheets blocking overlaps & `>144h/21-day` cap, FDL 33/2021 leaves (30d Annual, 15/30/45d Sick, 45+15d Maternity, 5d Parental), interactive bilingual ESS portal.
- `FR-PAY-01..03`: Salary components isolating Basic from Allowances, Scheduled Earnings, Formula & Correction Components, Advances/Loans & Salary Withhold, pre-calculated Dec 2026 2,500-staff Web Worker batch (`<200ms`), MR 340/2026 `>=85%` gate & Emirati `AED 6,000` check, multi-bank/establishment 10-field CRLF `.SIF`, bilingual PDF payslips, atomic GL posting.
- `FR-FIN-01..04`: IFRS UAE COA with full Account Codes + Names (`1002 Bank Account (AED)`, `1003 PDC Receivable`, `1004 PDC Held - Security Deposit`, `1105 VAT Input (5%)`, `1200 Accounts Receivable`, `2000 Accounts Payable`, `2001 Security Deposits Payable`, `2003 PDC Payable`, `2105 VAT Output (5%)`, `2200 Payroll Clearing`, `2300 EOSB Gratuity Provision`, `3000 Owner's Equity`, `4000 Manpower Supply Revenue`, `5100 Direct Salary Expense`, `6100 Bank & Return Fees`), append-only journals (reversals & period locks), AP/AR 5% VAT, site purchases/requisitions, camp petty cash, bank rec, 6-state UAE PDCs + 6-month stale alerts, live Daybook/TB/P&L/BS.

## 3. UAE Statutory Calculation Formulas & Unit Test Fixtures
### Overtime & Working Hours (FDL 33/2021)
- Standard: `8h/day` (`48h/week`), Ramadan: `6h/day`, hard cap: `144h` rolling 21 days.
- `R_day_basic = B / 30`, `R_hr_basic = B / 240`.
- `OT_pay = (H_day * 1.25 + H_night * 1.50 + H_rest * 1.50) * R_hr_basic`.
- `HolidayWork_pay = D_hol * ((W_fixed / 30) + 0.50 * R_day_basic)`.

### Worked Test 1 — Monthly Payroll & MR 340/2026 Gate
- Basic `1,800.00` (`7.50/hr`) + Transport `300.00` + Food `300.00` = Fixed `2,400.00` (`80.00/day`).
- 2 unpaid leave days (`-160.00` -> Prorated Fixed `2,240.00`) + 10h Day OT (`93.75`) + 4h Night OT (`45.00`) + 8h Rest OT (`90.00`; Total OT `228.75`) = Gross `2,468.75`.
- Advance `500.00` -> Net `1,968.75` (`79.75%` -> triggers MR 340/2026 `<85%` warning).
- Advance `300.00` -> Net `2,168.75` (`87.85%` -> `Verified`).

### Worked Test 2 — Article 51 End-of-Service Gratuity
- `Y_net = (Days_employed - Unpaid_days) / 365`.
- `< 1 yr`: `0`; `1–5 yrs`: `Y_net * 21 * (B/30)`; `> 5 yrs`: `(105 + (Y_net - 5) * 30) * (B/30)`; capped at `24 * W_fixed`.
- Fixture: Basic `4,500.00` (`150/day`), Gross `7,500.00`, `2,325` days employed, `15` unpaid days (`2,310` net days = `6.3288` yrs) -> Gratuity **`AED 21,729.45`** + 12 unused annual leave days (`1,800.00`) - loan (`1,200.00`) = Net Settlement **`AED 22,329.45`** + 14-day SLA countdown.

### CBUAE WPS `.SIF` Specification
- Plain ASCII, NO header row, strictly **10 comma-separated fields per line**, CRLF (`\r\n`), filename `[13d zero-padded Employer ID][YYMMDD][HHMMSS].SIF`.
- `EDR`: `EDR,14d_MoHRE_ID,9d_Routing,IBAN_or_Card,YYYY-MM-DD,YYYY-MM-DD,Days,Fixed_0.00,Var_0.00,UnpaidDays`
- `EVP` (EI/DIB when Var > 0): `EVP,14d_MoHRE_ID,9d_Routing,Housing,Conveyance,Medical,Passage,OT,Other,LeaveEncash` (`Sum === EDR-09`)
- `SCR`: `SCR,13d_Employer_ID,9d_BankRouting,YYYY-MM-DD,HHMM,MMYYYY,EDR_Count,Total_0.00,AED,Ref`

### 6-State UAE PDC Double-Entry Rules (FDL 50/2022)
1. Receive Customer PDC: `Dr 1003 PDC Receivable / Cr 1200 Accounts Receivable`
2. Issue Supplier/Rent PDC: `Dr 2000 Accounts Payable / Cr 2003 PDC Payable`
3. Clear Received PDC: `Dr 1002 Bank Account / Cr 1003 PDC Receivable`
4. Clear Issued PDC: `Dr 2003 PDC Payable / Cr 1002 Bank Account`
5. Bounce Received (Pre-Deposit): `Dr 1200 Accounts Receivable / Cr 1003 PDC Receivable`
6. Bounce Received (Post-Deposit): `Dr 1200 Accounts Receivable / Cr 1002 Bank Account` + separate bank return-fee JV (`Dr 6100 / Cr 1002`).

## 4. Deterministic 2,500-Employee Seed (`mulberry32(20261231)`)
- **5 Camps:** Al Muhaisnah Camp A (Dubai), Al Quoz Camp B (Dubai), Jebel Ali Camp C (Dubai), **Mussafah ICAD Camp D (Abu Dhabi — 480 residents, 2 supervisors -> live MR 122/2026 Review alert requiring 3)**, Sajja Industrial Camp E (Sharjah).
- **12 Project Sites:** Dubai Marina MEP Tower, Downtown Facade, JAFZA Logistics Hub, Abu Dhabi Saadiyat Villas, Mussafah Substation, Sharjah Airport Cargo, Business Bay MEP, Dubai South Warehouse, Yas Island Villas, KIZAD Fabrication, Al Quoz Workshop, Silicon Oasis FM (all 12 populated with present attendance summing to `2,355` + active tasks + purchases).
- **Review Deck:** 14 pending approvals across transfers, ESS requests, OT/geofence flags, and PDCs.
- **Expiries & Docs:** 38 expiring (`<30d`), 22 missing docs.
- **Payroll:** Pre-computed December 2026 batch (`~AED 6.42M`, 2,500 staff) with 2 sub-85% flags + 1 malformed IBAN ready to resolve.
- **Finance:** Balanced COA + JVs (`Delta = AED 0.00`) + 18 PDCs (10 Received, 8 Issued; 1 bounced post-deposit, 1 nearing 6-month stale limit).

## 5. Six Closed-Loop Acceptance Verification Scripts
1. **Camp Transfer & MR 122/2026:** Assign 3rd supervisor to Mussafah ICAD Camp D (`Review` -> `Verified`) & approve atomic transfer `EMP-1042`; verify room counts update, GST receipt & MoHRE flag appear, Review Deck drops by 1.
2. **ESS OT -> Approval -> Payroll -> `.SIF` -> GL Post:** Submit 4h Daytime OT as ESS `EMP-1042` with Arabic note -> approve as Payroll Officer -> clear 3 exceptions -> download valid 10-field CRLF `.SIF` (`SCR-07 = 2500`) -> Post Payroll to Finance -> Trial Balance delta stays `AED 0.00`.
3. **Exit Clearance, Gratuity & Re-Join:** Complete 4-dept clearance for seeded 6.33-yr supervisor -> unlock Final Settlement (`AED 21,729.45` gratuity / `AED 22,329.45` net + 14d SLA) -> PDF export -> Re-Join guard.
4. **PDC Post-Deposit Bounce:** Mark deposited `AED 45,000` customer PDC bounced (+ `AED 100` fee) -> verify `Dr 1200 / Cr 1002` + fee JV, reopened AR aging, balanced Balance Sheet.
5. **Doc Expiry Persistence:** Renew visa in `0-30 Days` -> flips to `Verified` -> persists across full browser reload (`F5`).
6. **Theme, Arabic RTL, Keyboard & Responsive Sweep:** Verify Light/Obsidian Dark, `ع` RTL (`dir="ltr"` on IDs/IBANs/phones), `Cmd+K`, and zero overflow at `1440px`, `1280px`, `1100px`, `800px`, `620px`, `390px`, `375px`.
