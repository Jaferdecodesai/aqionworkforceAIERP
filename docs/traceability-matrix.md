# Traceability matrix

PRD section 2 lists 11 HR + 10 Payroll + 7 ESS + 12 Finance = 40 named items, while the executive summary says 39. The mismatch is flagged, not forced.

Status: **working** means a screen, repository method, and automated test exist. **partial** means the screen and data exist but the workflow is thinner than the PRD.

## ASSUMPTION

- Daily OT cap stays configurable at 2 hours and is an UNVERIFIED rule. A request above the cap shows “exceeds configured daily OT cap (UNVERIFIED rule)” and is accepted after supervisor approval, so PRD Script 2 can submit 4 hours.
- The default WPS export is one combined sample `.SIF` whose SCR count is 2,500. Split-by-bank export remains optional. Neither file is for bank submission.
- Transfer direction follows the PRD: Al Muhaisnah Camp A to Al Quoz Camp B. Queue and activity text use that direction.
- Camp E stays in the seed because the PRD specifies 5 camps, and it is omitted from the default Camps queue so that queue follows the mock order.

## 10 client requirements

| # | PRD wording | Screen | Repo method | Test | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | employee database management | /workforce | listEmployees, upsertEmployee | seed snapshot | working |
| 2 | individual timesheets | /attendance | addTimesheet | OT unit test | working |
| 3 | daily work and task tracking | /camps | getSnapshot | seed tasks | partial |
| 4 | employee location tracking | /camps, /ess | purgeLocationPings | ESS consent copy | partial |
| 5 | camp-wise allocation | /camps | approveTransfer | Playwright script 1 | working |
| 6 | camp-wise staff headcount and detailed reports | /camps | getSnapshot | camp PDF test | working |
| 7 | site-wise manpower allocation and reporting | /camps | getSnapshot | seed site count | partial |
| 8 | daily attendance/working hours/overtime tracking | /attendance | decideEss, runPayroll | Playwright script 2 | working |
| 9 | inter-camp and inter-site transfers | /camps | approveTransfer | Playwright script 1 | working |
| 10 | customized consolidated dashboards | / | getSnapshot | Playwright overview | working |

## ERP items

| # | Item | Screen | Repo method | Test | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Employee DB (2,500) | /workforce | listEmployees | virtualization Playwright | working |
| 2 | Employee Info & Documents | /workforce | getEmployee | access test | working |
| 3 | Document Expiry Reminders | /workforce | renewDocument | Playwright script 5 | working |
| 4 | Missing Documents Tracking | /workforce | getSnapshot | seed missing count | partial |
| 5 | Leave Management | /attendance, /ess | submitEss, decideEss | seed ESS leave | partial |
| 6 | Final Settlement | /workforce | settleExit | Playwright script 3 | working |
| 7 | Role Change | /workforce | upsertEmployee | access matrix | partial |
| 8 | Clearance List | /workforce | updateClearance | Playwright script 3 | working |
| 9 | Warning/Appreciation Letters | /workforce | getSnapshot | PDF payslip path reused | partial |
| 10 | Employee Re-Join | /workforce | rejoin | repo guard | partial |
| 11 | HR Reports [PDF] | /workforce | getSnapshot | camp/payslip PDF tests | partial |
| 12 | Salary Time Cards | /payroll | runPayroll | payroll benchmark | working |
| 13 | Component Management | /payroll | getSnapshot | payroll engine | partial |
| 14 | Salary Structure | /payroll | runPayroll | worked example | working |
| 15 | Allowance/Deduction | /payroll | runPayroll | worked example | working |
| 16 | Advance Management | /payroll | clearPayrollExceptions | Playwright script 2 | working |
| 17 | WPS Generation | /payroll | buildSif | SIF unit + script 2 | working |
| 18 | Monthly Payroll | /payroll | runPayroll | benchmark | working |
| 19 | Payslips | /payroll, /ess | buildSif | PDF test | working |
| 20 | Attendance Management | /attendance | addTimesheet | script 2 | working |
| 21 | Payroll Reports [PDF] | /payroll | runPayroll | PDF test | partial |
| 22 | Employee Profile | /ess | getEmployee | ESS self-only | working |
| 23 | Payroll | /ess | getSnapshot | ESS screen | partial |
| 24 | Leave/Loan Requests | /ess | submitEss | seed loans | partial |
| 25 | Timesheets | /ess | addTimesheet | OT test | partial |
| 26 | Ticket/Overtime Requests | /ess | submitEss | Playwright script 2 | working |
| 27 | Onboarding/Exit Forms | /ess | getSnapshot | ESS requests view | partial |
| 28 | HR Circulars [PDF] | /ess | getSnapshot | ESS circulars view | partial |
| 29 | Chart of Accounts | /finance | getSnapshot | trial balance test | partial |
| 30 | Journal Entries | /finance | postJournal, reverseJournal | trial balance | working |
| 31 | Payments | /finance | postJournal | journal balance | partial |
| 32 | Receipts | /finance | postJournal | journal balance | partial |
| 33 | Petty Cash | /finance | postJournal | finance screen | partial |
| 34 | Bank Reconciliation | /finance | getSnapshot | finance screen | partial |
| 35 | Accounts Payable/Receivable | /finance | transitionPdc | script 4 | partial |
| 36 | PDC Management | /finance | transitionPdc | Playwright script 4 | working |
| 37 | Daybook | /finance | getSnapshot | journal list | partial |
| 38 | Trial Balance | /finance | getSnapshot | delta 0 test | working |
| 39 | Profit & Loss | /finance | getSnapshot | journal seed | partial |
| 40 | Balance Sheet [PDF] | /finance | getSnapshot | trial balance | partial |
