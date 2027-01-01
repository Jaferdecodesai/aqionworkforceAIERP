# Document 5: 25-Supervisor Construction Site Operations Workflows (Addendum)

## Operational Context
For UAE construction and manpower supply clients, the **2,500 employees are field construction workers who do not need system logins** for daily operations. Instead, **25 site supervisors and back-office operators** run all daily site tracking centrally (while retaining the switchable ESS portal for full-suite demos).

## Six Daily-Driver Views Required for the 25 System Users
1. **Daily Site Report (DSR)** (`Attendance > Daily Report` & `Overview` quick action):
   - One-screen daily form per worksite: Date, Site, Supervisor, Present/Absent/OT labor summary, Work Completed Today, Major Pending Work / Blockers, Materials / Purchases Required, and Remarks.
   - Saves to IndexedDB, updates Recent Activity, and exports a clean printable PDF Daily Site Report.
2. **Site-Wise Labour Attendance Muster Roll** (`Attendance > Daily Muster Roll`):
   - Shows all 12 worksites populated with assigned labor, present today, absent, half-day, and OT hours summing accurately to the global attendance KPI (`2,355 / 2,500`).
   - Allows fast 1-click bulk shift confirmation per site without worker logins.
3. **Total Worksites & Assigned Labour Register** (`Camps > Site Manpower Quotas`):
   - Lists all 12 active worksites with planned quota vs. currently assigned construction workers broken down by trade (Electrician, Mason, HVAC Tech, Steel Fixer, Plumber, Helper).
   - Supports one-click worker reassignment between sites with live headcount recalculation.
4. **Assigned Work Tracker** (`Camps > Daily Work & Tasks`):
   - Per-site work order table: Task Code, Site, Trade, Scope Description, Assigned Crew Size, Start/Target Date, `% Complete`, and Status (`In Progress`, `Pending / Blocked`, `Finished`).
5. **Major Pending Work vs. Finished Work Rollup** (`Camps > Daily Work & Tasks` filter tabs + `Overview` digest):
   - Instant toggle filters: `All Tasks`, `Major Pending / Blockers`, `Finished / Signed Off`.
   - Allows supervisors to mark a task Finished (with GST completion timestamp) or escalate a Pending blocker directly into the Review Queue.
6. **Purchases Required & Major Purchases** (`Finance > Purchases` + linked from Daily Site Report):
   - Site Material Requisition queue: Requisition ID, Site, Item / Category (e.g., HVAC Copper Piping, Rebar Steel, Safety PPE, Diesel Fuel), Quantity, Urgency (`Routine`, `Urgent`, `Critical`), Estimated Cost (AED), Status (`Requested`, `Approved`, `Ordered`, `Delivered`).
   - Approving a major purchase in the Decision Inspector logs an immutable audit entry and optionally posts an AP bill/commitment in Finance.
