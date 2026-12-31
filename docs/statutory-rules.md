# Statutory rules

Every rule used by the demo lives in `src/config/statutoryRules.ts`. Status is `VERIFIED` only when the cited text is Federal Decree-Law No. 33 of 2021, No. 45 of 2021, or No. 50 of 2022 and was checked against the official publication. All other rules stay `UNVERIFIED`. The UI does not claim a legal basis for unverified rules.

| ID | Topic | Status | Citation |
| --- | --- | --- | --- |
| hours-normal | 8h/day or 48h/week | VERIFIED | FDL 33/2021 Art. 17(1) |
| ot-daily-cap | 2h ordinary overtime/day | VERIFIED | FDL 33/2021 Art. 19(1) |
| ot-144h | 144h every 3 weeks | VERIFIED | FDL 33/2021 Art. 19(1) |
| ot-day | +25% basic | VERIFIED | FDL 33/2021 Art. 19(2) |
| ot-night | +50% basic, 10pm–4am | VERIFIED | FDL 33/2021 Art. 19(3) |
| ot-rest | substitute day or +50% | VERIFIED | FDL 33/2021 Art. 19(4) |
| probation | 6 months, once | VERIFIED | FDL 33/2021 Art. 9 |
| annual-leave | 30 days / 2 days per month | VERIFIED | FDL 33/2021 Art. 29 |
| maternity-leave | 45 full + 15 half | VERIFIED | FDL 33/2021 Art. 30 |
| sick-leave | 15 / 30 / unpaid | VERIFIED | FDL 33/2021 Art. 31 |
| parental-leave | 5 working days | VERIFIED | FDL 33/2021 Art. 32 |
| gratuity | 21/30 day formula, 2-year cap | VERIFIED | FDL 33/2021 Art. 51 |
| final-dues-14d | 14 days | VERIFIED | FDL 33/2021 Art. 53 |
| pdpl-consent | consent, purpose, minimisation | VERIFIED | FDL 45/2021 Arts. 4–6 |
| pdc-due-date | payable on stated date | VERIFIED | FDL 50/2022 Art. 648(1) |
| pdc-presentment | 6 months | VERIFIED | FDL 50/2022 Art. 649 |
| wps-85 | configurable demo floor | UNVERIFIED | No legal basis claimed |
| ot-daily-config | product cap flag, default 2h | UNVERIFIED | Config flag; FDL text is cited separately |
| emirati-min-wage | AED 6,000 check | UNVERIFIED | PRD figure |
| camp-supervisor | 200:1 warn | UNVERIFIED | PRD figure |
| camp-density | 3.7 / 3.0 m2 | UNVERIFIED | PRD figure |
| camp-threshold | 50 workers / AED 1,500 | UNVERIFIED | PRD figure |
| ramadan-hours | 6h toggle | UNVERIFIED | Left to implementing regulation |
| payroll-denominator | 30-day / 240-hour | UNVERIFIED | PRD convention |
| sif-format | 10-field SIF | UNVERIFIED | PRD bank-file layout |

Sources checked:
- https://uaelegislation.gov.ae/en/legislations/1541
- https://uaelegislation.gov.ae/en/legislations/1972
- https://uaelegislation.gov.ae/en/legislations/1610
