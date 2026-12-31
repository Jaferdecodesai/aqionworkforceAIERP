# Traceability matrix

The PRD executive summary says “10 client requirements” and “39 ERP sub-capabilities”. The numbered lists in Document 1 section 2 are the source used here. Counting those lists gives **11 HR + 10 Payroll + 7 ESS + 12 Finance = 40** named ERP items, not 39. The mismatch is flagged rather than forced. Leave Management also appears in the attendance module narrative.

## 10 client requirements

| # | PRD wording | Route | Data | Repo method | Test |
| --- | --- | --- | --- | --- | --- |
| 1 | employee database management | /workforce/directory | employees | listEmployees, upsertEmployee | seed snapshot |
| 2 | individual timesheets | /attendance | timesheets | addTimesheet | OT unit test |
| 3 | daily work and task tracking | /camps | daily_tasks | getSnapshot | seed |
| 4 | employee location tracking | /camps, /ess | location_pings | purgeLocationPings | consent gate in ESS |
| 5 | camp-wise allocation | /camps | camps, rooms | approveTransfer | script path |
| 6 | camp-wise staff headcount and detailed reports | /camps | camps | getSnapshot | camp PDF test |
| 7 | site-wise manpower allocation and reporting | /camps | work_sites | getSnapshot | seed site count |
| 8 | daily attendance/working hours/overtime tracking | /attendance | timesheets | decideEss, runPayroll | payroll worked example |
| 9 | inter-camp and inter-site transfers | /camps | transfers | approveTransfer | seed direction |
| 10 | customized consolidated dashboards | / | all | getSnapshot | live counts |

## ERP sub-capabilities as listed in PRD section 2

### Workforce and HR Management
1. Employee DB (2,500)
2. Employee Info & Documents
3. Document Expiry Reminders
4. Missing Documents Tracking
5. Leave Management
6. Final Settlement
7. Role Change
8. Clearance List
9. Warning/Appreciation Letters
10. Employee Re-Join
11. HR Reports [PDF]

### Payroll Management
12. Salary Time Cards
13. Component Management
14. Salary Structure
15. Allowance/Deduction
16. Advance Management
17. WPS Generation
18. Monthly Payroll
19. Payslips
20. Attendance Management
21. Payroll Reports [PDF]

### Employee Self Service
22. Employee Profile
23. Payroll
24. Leave/Loan Requests
25. Timesheets
26. Ticket/Overtime Requests
27. Onboarding/Exit Forms
28. HR Circulars [PDF]

### Financial Accounting
29. Chart of Accounts
30. Journal Entries
31. Payments
32. Receipts
33. Petty Cash
34. Bank Reconciliation
35. Accounts Payable/Receivable
36. PDC Management
37. Daybook
38. Trial Balance
39. Profit & Loss
40. Balance Sheet [PDF]

Each item is reachable from the matching tab rail or ESS view. Several finance and HR actions are present as working repository operations; some report PDFs beyond payslip and camp headcount are still thin. See the final report for gaps.

ASSUMPTION: the missing “Applicable ERP Modules” document is not in the repo, so the section 2 lists are treated as the 39-capability source and the count mismatch is reported.
