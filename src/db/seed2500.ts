import { DEMO_TODAY, TENANT_ID, addDays, addMonths } from '../config/demoClock'
import { makeSyntheticIban } from '../engines/iban'
import { findTransition, bounceFeeJournal } from '../engines/pdcAccounting'
import { ROLE_SEATS, type Role } from '../rbac/can'
import { mulberry32, pick } from './prng'
import type {
  ActivityItem, AuditEntry, Camp, CampRoom, DailySiteReportRecord, DailyTask, Employee, EmployeeDocument, EssRequest,
  ExitCase, JournalEntry, Loan, LocationPing, PdcRecord, PurchaseRequisition, SeedSnapshot, Settings, SiteMusterRecord, SystemUser,
  Timesheet, Transfer, WorkSite,
} from './schema'

const FIRST_EN = ['Omar', 'Hassan', 'Yousef', 'Ravi', 'Imran', 'Sanjay', 'Bilal', 'Karim', 'Naveed', 'Faisal', 'Tariq', 'Anil', 'Suresh', 'Rahul', 'Vikram']
const LAST_EN = ['Khalid', 'Rahman', 'Hussain', 'Nair', 'Patel', 'Singh', 'Ahmed', 'Malik', 'Khan', 'Das', 'Iqbal', 'Menon', 'Reddy', 'Shah']
const FIRST_AR = ['عمر', 'حسن', 'يوسف', 'رافي', 'عمران', 'سانجاي', 'بلال', 'كريم', 'نافيد', 'فيصل', 'طارق', 'أنيل', 'سوريش', 'راهول', 'فيكرام']
const LAST_AR = ['خالد', 'رحمن', 'حسين', 'نائر', 'باتيل', 'سينغ', 'أحمد', 'مالك', 'خان', 'داس', 'إقبال', 'مينون', 'ريدي', 'شاه']
const TRADES = ['Electrician', 'Mason', 'HVAC Technician', 'Steel Fixer', 'Plumber', 'Helper', 'Supervisor']
const NATIONALITIES = ['IN', 'PK', 'BD', 'NP', 'PH', 'EG', 'AE']

const CAMP_PLAN = [
  { id: 'CAMP-A', name: 'Al Muhaisnah Camp A', emirate: 'Dubai' as const, headcount: 612, supervisors: 4, beds: 640 },
  { id: 'CAMP-B', name: 'Al Quoz Camp B', emirate: 'Dubai' as const, headcount: 290, supervisors: 2, beds: 320 },
  { id: 'CAMP-C', name: 'Jebel Ali Camp C', emirate: 'Dubai' as const, headcount: 380, supervisors: 2, beds: 400 },
  { id: 'CAMP-D', name: 'Mussafah ICAD Camp D', emirate: 'Abu Dhabi' as const, headcount: 480, supervisors: 2, beds: 520 },
  { id: 'CAMP-E', name: 'Sajja Industrial Camp E', emirate: 'Sharjah' as const, headcount: 738, supervisors: 4, beds: 780 },
]

const SITE_NAMES = [
  'Dubai Marina MEP Tower', 'Downtown Facade', 'JAFZA Logistics Hub', 'Abu Dhabi Saadiyat Villas',
  'Mussafah Substation', 'Sharjah Airport Cargo', 'Business Bay MEP', 'Dubai South Warehouse',
  'Yas Island Villas', 'KIZAD Fabrication', 'Al Quoz Workshop', 'Silicon Oasis FM',
]

const TASK_SCOPES = [
  'Main LV switchgear termination & megger test',
  'Chilled water riser copper header installation',
  'Structural raft slab reinforcement & rebar tie-off',
  'Curtain-wall mullion bracket anchoring (Levels 14–18)',
  'High-bay ducting insulation & pressure test',
  'Substation trenching & HV conduit sleeving',
  'Potable water booster pump skid commissioning',
  'Fire-rated masonry blockwork & lintel curing',
  'Roof HVAC package unit rigging & vibration pads',
  'Steel truss gusset welding & NDT ultrasonic scan',
  'MEP workshop pre-fab manifold assembly',
  'District cooling valve chamber flushing',
]

function empId(n: number): string {
  return `EMP-${String(n).padStart(4, '0')}`
}

function mohreId(n: number): string {
  return `00915${String(n).padStart(9, '0')}`
}

export function generateSeed(seed = 20261231): SeedSnapshot {
  const rand = mulberry32(seed)
  const camps: Camp[] = CAMP_PLAN.map((c, i) => ({
    tenant_id: TENANT_ID,
    id: c.id,
    name: c.name,
    emirate: c.emirate,
    mohre_reg_no: `MOHRE-CAMP-${1000 + i}`,
    supervisors_assigned: c.supervisors,
    capacity_beds: c.beds,
  }))

  const rooms: CampRoom[] = []
  for (const camp of CAMP_PLAN) {
    const roomCount = Math.ceil(camp.beds / 4)
    for (let r = 0; r < roomCount; r++) {
      const maxBeds = Math.min(4, camp.beds - r * 4)
      rooms.push({
        tenant_id: TENANT_ID,
        id: `${camp.id}-R${String(r + 1).padStart(3, '0')}`,
        camp_id: camp.id,
        block: r < roomCount / 2 ? 'Block A' : 'Block B',
        room_no: String(100 + (r % 40)),
        area_sqm: camp.emirate === 'Dubai' ? 16 : 14,
        max_beds: maxBeds,
        occupied_beds: 0,
      })
    }
  }

  const sites: WorkSite[] = SITE_NAMES.map((name, i) => ({
    tenant_id: TENANT_ID,
    id: `SITE-${String(i + 1).padStart(2, '0')}`,
    name,
    client_name: i % 2 === 0 ? 'Sample Client LLC' : 'Demo Contracting LLC',
    lat: 24.3 + i * 0.02,
    lng: 54.4 + i * 0.03,
    geofence_radius_m: 250,
    trade_quotas: { Electrician: 38, Mason: 34, 'HVAC Technician': 28, 'Steel Fixer': 30, Plumber: 24, Helper: 42, Supervisor: 12 },
  }))

  const employees: Employee[] = []
  const campCursor = CAMP_PLAN.map((c) => ({ id: c.id, left: c.headcount }))
  const roomByCamp = new Map<string, CampRoom[]>()
  for (const room of rooms) {
    const list = roomByCamp.get(room.camp_id) ?? []
    list.push(room)
    roomByCamp.set(room.camp_id, list)
  }

  for (let n = 1; n <= 2500; n++) {
    const slot = campCursor.find((c) => c.left > 0)!
    slot.left -= 1
    const campRooms = roomByCamp.get(slot.id)!
    const room = campRooms.find((r) => r.occupied_beds < r.max_beds) ?? campRooms[0]!
    room.occupied_beds += 1
    const fi = Math.floor(rand() * FIRST_EN.length)
    const li = Math.floor(rand() * LAST_EN.length)
    const nationality = n % 17 === 0 ? 'AE' : pick(rand, NATIONALITIES.filter((x) => x !== 'AE'))
    const basic = nationality === 'AE' ? 650_000 : 160_000 + Math.floor(rand() * 8) * 10_000
    employees.push({
      tenant_id: TENANT_ID,
      id: empId(n),
      mohre_person_id: mohreId(n),
      name_en: `${FIRST_EN[fi]} ${LAST_EN[li]}`,
      name_ar: `${FIRST_AR[fi]} ${LAST_AR[li]}`,
      nationality,
      gender: rand() > 0.92 ? 'F' : 'M',
      trade: pick(rand, TRADES),
      department: 'Operations',
      basic_fils: basic,
      transport_fils: 30_000,
      food_fils: 30_000,
      housing_fils: 0,
      iban: makeSyntheticIban(n),
      routing_code: '033000001',
      camp_id: slot.id,
      room_id: room.id,
      bed_id: `${room.id}-B${room.occupied_beds}`,
      site_id: sites[n % sites.length]!.id,
      join_date: addDays('2019-01-15', Math.floor(rand() * 2000)),
      status: 'Active',
      establishment_id: n % 11 === 0 ? '0000000445777' : '0000000445776',
      bank_code: n % 5 === 0 ? 'DIB' : 'ENBD',
      pdpl_consent: n % 23 !== 0,
      phone: `+97150${String(1000000 + n).slice(-7)}`,
      emirates_id: `784-1990-${String(1000000 + n).slice(-7)}-1`,
      wps_ready: n > 9,
    })
  }

  // Named demo personas matching the mockups and release scripts.
  const amal = employees[1041]!
  Object.assign(amal, {
    name_en: 'Amal Al-Mansoori',
    name_ar: 'أمل المنصوري',
    trade: 'HVAC Technician',
    basic_fils: 180_000,
    transport_fils: 30_000,
    food_fils: 30_000,
    camp_id: 'CAMP-A',
    room_id: rooms.find((r) => r.camp_id === 'CAMP-A')!.id,
    site_id: 'SITE-02',
    mohre_person_id: '00915012345663',
    bank_code: 'ENBD',
    establishment_id: '0000000445776',
    pdpl_consent: true,
  })
  const omar = employees[481]!
  Object.assign(omar, { name_en: 'Omar Khalid', name_ar: 'عمر خالد', trade: 'Electrician' })
  const haris = employees[1903]!
  Object.assign(haris, { name_en: 'Muhammad Haris', name_ar: 'محمد حارس' })

  // Exiting supervisor: 2325 days before 2026-12-31.
  const exitJoin = addDays(DEMO_TODAY, -2325)
  const supervisor = employees[2209]!
  Object.assign(supervisor, {
    name_en: 'Sample Exit Supervisor',
    name_ar: 'مشرف خروج تجريبي',
    trade: 'Supervisor',
    basic_fils: 450_000,
    transport_fils: 150_000,
    food_fils: 150_000,
    housing_fils: 0,
    join_date: exitJoin,
    status: 'Exited',
    nationality: 'IN',
  })

  const documents: EmployeeDocument[] = []
  const docTypes = ['Passport', 'Visa', 'Emirates ID', 'Labour Card', 'Medical Fitness', 'IBAN Proof', 'PDPL GPS Notice']
  let docSeq = 1
  for (const emp of employees) {
    for (const docType of docTypes) {
      documents.push({
        tenant_id: TENANT_ID,
        id: `DOC-${docSeq++}`,
        employee_id: emp.id,
        doc_type: docType,
        doc_no: `${docType.slice(0, 3).toUpperCase()}-${emp.id}`,
        expiry_date: addMonths(DEMO_TODAY, 14),
        status: 'Verified',
      })
    }
  }
  // 38 expiring within 30 days: 14 visas, 12 EIDs, 7 passports, 5 labour cards.
  const expiryPlan: [string, number][] = [['Visa', 14], ['Emirates ID', 12], ['Passport', 7], ['Labour Card', 5]]
  let expiryCursor = 10
  for (const [docType, count] of expiryPlan) {
    for (let i = 0; i < count; i++) {
      const emp = employees[expiryCursor++]!
      const doc = documents.find((d) => d.employee_id === emp.id && d.doc_type === docType)!
      doc.expiry_date = addDays(DEMO_TODAY, 5 + (i % 20))
      doc.status = 'Review'
    }
  }
  // Script 5 renews EMP-0010's visa. Keep the 0-30 day bucket at the PRD count of 38.
  const script5 = documents.find((d) => d.employee_id === 'EMP-0010' && d.doc_type === 'Visa')!
  script5.expiry_date = addDays(DEMO_TODAY, 12)
  script5.status = 'Review'
  const extraReview = documents.find((d) => d.status === 'Review' && d.employee_id !== 'EMP-0010' && d.doc_type === 'Visa')
  if (extraReview && documents.filter((d) => d.status === 'Review' && d.expiry_date && d.expiry_date <= addDays(DEMO_TODAY, 30)).length > 38) {
    extraReview.status = 'Verified'
    extraReview.expiry_date = addMonths(DEMO_TODAY, 14)
  }

  // 22 missing documents.
  for (let i = 0; i < 22; i++) {
    const emp = employees[200 + i]!
    const doc = documents.find((d) => d.employee_id === emp.id && d.doc_type === 'Medical Fitness')!
    doc.status = 'Missing'
    doc.expiry_date = null
  }

  const tasks: DailyTask[] = []
  sites.forEach((site, i) => {
    const siteCrew = employees.filter((e) => e.site_id === site.id)
    const status: DailyTask['status'] = i % 3 === 0 ? 'Finished' : i % 3 === 1 ? 'Pending / Blocked' : 'In Progress'
    const progress = status === 'Finished' ? 100 : status === 'Pending / Blocked' ? 35 + (i * 5) % 25 : 55 + (i * 7) % 35
    tasks.push({
      tenant_id: TENANT_ID,
      id: `TASK-${i + 1}`,
      site_id: site.id,
      date: DEMO_TODAY,
      start_date: addDays(DEMO_TODAY, -6),
      target_date: addDays(DEMO_TODAY, i % 3 === 0 ? 0 : 4 + (i % 5)),
      task_code: `WO-${100 + i}`,
      trade: TRADES[i % 6]!,
      scope: TASK_SCOPES[i % TASK_SCOPES.length]!,
      progress_pct: progress,
      status,
      crew_ids: siteCrew.slice(0, 14).map((e) => e.id),
      crew_size: 12 + (i % 7) * 2,
      blocker_note: status === 'Pending / Blocked' ? 'Awaiting consultant MEP clearance & copper header delivery' : undefined,
      completed_at_gst: status === 'Finished' ? '2026-12-31T09:40:00+04:00' : undefined,
      escalated: status === 'Pending / Blocked' && i < 5,
    })
  })
  // Add 6 secondary work orders for high-volume sites
  for (let k = 0; k < 6; k++) {
    const site = sites[k]!
    const status: DailyTask['status'] = k % 2 === 0 ? 'In Progress' : 'Finished'
    tasks.push({
      tenant_id: TENANT_ID,
      id: `TASK-${13 + k}`,
      site_id: site.id,
      date: DEMO_TODAY,
      start_date: addDays(DEMO_TODAY, -3),
      target_date: addDays(DEMO_TODAY, 6),
      task_code: `WO-${210 + k}`,
      trade: TRADES[(k + 2) % 6]!,
      scope: TASK_SCOPES[(k + 4) % TASK_SCOPES.length]!,
      progress_pct: status === 'Finished' ? 100 : 72,
      status,
      crew_ids: employees.filter((e) => e.site_id === site.id).slice(14, 24).map((e) => e.id),
      crew_size: 10 + k,
      completed_at_gst: status === 'Finished' ? '2026-12-30T17:15:00+04:00' : undefined,
    })
  }

  const dsrReports: DailySiteReportRecord[] = [
    {
      tenant_id: TENANT_ID,
      id: 'DSR-20261231-01',
      date: DEMO_TODAY,
      site_id: 'SITE-01',
      supervisor_name: 'Site Manager 1',
      present_count: 190,
      absent_count: 16,
      half_day_count: 2,
      ot_hours: 23,
      work_completed: 'Completed Level 12 main LV riser termination and megger insulation test.',
      pending_blockers: 'Chilled water riser copper header awaiting crane hoist slot.',
      materials_required: 'HVAC Copper Piping (60m)',
      remarks: 'All PPE checks verified during morning toolbox talk.',
      submitted_at_gst: '2026-12-31T08:30:00+04:00',
    },
    {
      tenant_id: TENANT_ID,
      id: 'DSR-20261231-02',
      date: DEMO_TODAY,
      site_id: 'SITE-02',
      supervisor_name: 'Site Manager 2',
      present_count: 201,
      absent_count: 8,
      half_day_count: 0,
      ot_hours: 26,
      work_completed: 'Installed 32 curtain-wall mullion brackets on Levels 14–16.',
      pending_blockers: 'Safety harness recertification pending for 4 facade technicians.',
      materials_required: 'Safety PPE Harnesses (12 sets)',
      remarks: 'Zero near-miss incidents reported.',
      submitted_at_gst: '2026-12-31T09:15:00+04:00',
    },
  ]

  const musterRecords: SiteMusterRecord[] = sites.slice(0, 4).map((site, i) => ({
    tenant_id: TENANT_ID,
    site_id: site.id,
    date: DEMO_TODAY,
    half_day: i % 3 === 0 ? 2 : 0,
    ot_hours: 20 + i * 3,
    confirmed: true,
    confirmed_by: `Site Manager ${i + 1}`,
    confirmed_at_gst: `2026-12-31T07:${String(15 + i * 5).padStart(2, '0')}:00+04:00`,
  }))

  const purchaseRequisitions: PurchaseRequisition[] = [
    {
      tenant_id: TENANT_ID,
      id: 'PR-1001',
      site_id: 'SITE-02',
      item: 'Rebar Steel B500B · 16mm Bundle',
      category: 'Structural Steel',
      quantity: '14 Tons',
      urgency: 'Critical',
      estimated_cost_fils: 4_820_000,
      status: 'Requested',
      requested_by: 'Site Manager 2',
      requested_at: '2026-12-31T08:15:00+04:00',
    },
    {
      tenant_id: TENANT_ID,
      id: 'PR-1002',
      site_id: 'SITE-01',
      item: 'HVAC Copper Piping & Insulated Fittings',
      category: 'MEP Materials',
      quantity: '60 Meters',
      urgency: 'Urgent',
      estimated_cost_fils: 2_450_000,
      status: 'Requested',
      requested_by: 'Site Manager 1',
      requested_at: '2026-12-31T08:40:00+04:00',
      dsr_id: 'DSR-20261231-01',
    },
    {
      tenant_id: TENANT_ID,
      id: 'PR-1003',
      site_id: 'SITE-05',
      item: 'Scaffold Couplers & Galvanized Planks',
      category: 'Access Equipment',
      quantity: '250 Units',
      urgency: 'Routine',
      estimated_cost_fils: 1_275_000,
      status: 'Approved',
      requested_by: 'Site Manager 5',
      requested_at: '2026-12-30T15:20:00+04:00',
    },
    {
      tenant_id: TENANT_ID,
      id: 'PR-1004',
      site_id: 'SITE-01',
      item: 'Site Generator Diesel Fuel',
      category: 'Fuel & Consumables',
      quantity: '2,000 Liters',
      urgency: 'Urgent',
      estimated_cost_fils: 640_000,
      status: 'Ordered',
      requested_by: 'Site Manager 1',
      requested_at: '2026-12-30T11:00:00+04:00',
    },
    {
      tenant_id: TENANT_ID,
      id: 'PR-1005',
      site_id: 'SITE-03',
      item: 'Safety PPE Helmets, Vests & Harnesses',
      category: 'HSE Safety PPE',
      quantity: '80 Sets',
      urgency: 'Routine',
      estimated_cost_fils: 960_000,
      status: 'Requested',
      requested_by: 'Site Manager 3',
      requested_at: '2026-12-31T09:10:00+04:00',
    },
    {
      tenant_id: TENANT_ID,
      id: 'PR-1006',
      site_id: 'SITE-07',
      item: 'GI Cable Trays & Fire-Rated Conduits',
      category: 'Electrical',
      quantity: '180 Meters',
      urgency: 'Routine',
      estimated_cost_fils: 1_520_000,
      status: 'Delivered',
      requested_by: 'Site Manager 4',
      requested_at: '2026-12-29T14:00:00+04:00',
    },
  ]

  const pings: LocationPing[] = [
    {
      tenant_id: TENANT_ID,
      id: 'PING-1',
      employee_id: 'EMP-1042',
      site_id: 'SITE-02',
      timestamp_gst: '2026-12-31T06:14:00+04:00',
      lat: 25.1972,
      lng: 55.2744,
      distance_m: 18,
      within_shift_window: true,
      status: 'Verified',
    },
    {
      tenant_id: TENANT_ID,
      id: 'PING-2',
      employee_id: 'EMP-1904',
      site_id: 'SITE-05',
      timestamp_gst: '2026-12-30T09:12:00+04:00',
      lat: 24.3412,
      lng: 54.4981,
      distance_m: 860,
      within_shift_window: true,
      status: 'Review',
    },
  ]

  const destRoom = rooms.find((r) => r.camp_id === 'CAMP-B' && r.occupied_beds < r.max_beds)!
  const transfers: Transfer[] = [
    {
      tenant_id: TENANT_ID,
      id: 'TR-1042',
      employee_id: 'EMP-1042',
      from_camp_id: 'CAMP-A',
      to_camp_id: 'CAMP-B',
      to_room_id: destRoom.id,
      to_bed: 'Bed 3',
      from_site_id: 'SITE-02',
      to_site_id: 'SITE-02',
      effective_date: DEMO_TODAY,
      status: 'Pending',
      mohre_sync_flag: false,
      reason: 'Site trade reassignment',
      message_ar: 'ممكن تحويلي إلى سكن القوز ب لقرب موقع العمل؟',
      gloss_en: 'Could you transfer me to Al Quoz Camp B closer to work site?',
      requested_at: '2026-12-31T11:30:14+04:00',
    },
  ]
  for (let i = 0; i < 3; i++) {
    const emp = employees[300 + i]!
    transfers.push({
      tenant_id: TENANT_ID,
      id: `TR-EXTRA-${i + 1}`,
      employee_id: emp.id,
      from_camp_id: 'CAMP-D',
      to_camp_id: 'CAMP-A',
      to_room_id: destRoom.id,
      to_bed: 'Bed 1',
      from_site_id: emp.site_id,
      to_site_id: emp.site_id,
      effective_date: DEMO_TODAY,
      status: 'Pending',
      mohre_sync_flag: false,
      reason: 'Camp balancing',
      message_ar: 'ممكن تحويلي إلى سكن المحيصنة أ لقرب موقع العمل؟',
      gloss_en: 'Could you transfer me to Al Muhaisnah Camp A closer to work site?',
    })
  }

  const timesheets: Timesheet[] = []
  // EMP-1042: prior approved pattern within the 2h daily OT cap. Script 2 adds a fresh 4h request.
  for (let d = 1; d <= 10; d++) {
    timesheets.push({
      tenant_id: TENANT_ID,
      id: `TS-1042-${d}`,
      employee_id: 'EMP-1042',
      work_date: `2026-12-${String(d).padStart(2, '0')}`,
      site_id: 'SITE-02',
      status: 'Present',
      reg_hrs: 8,
      ot_day_hrs: d <= 5 ? 2 : 0,
      ot_night_hrs: 0,
      ot_rest_hrs: 0,
      is_ramadan: false,
      approved: true,
    })
  }
  // Three workers seeded just over the 144h / 21-day cap.
  for (let w = 0; w < 3; w++) {
    const id = empId(50 + w)
    for (let d = 1; d <= 21; d++) {
      timesheets.push({
        tenant_id: TENANT_ID,
        id: `TS-CAP-${w}-${d}`,
        employee_id: id,
        work_date: addDays('2026-12-11', d - 1),
        site_id: 'SITE-01',
        status: 'Present',
        reg_hrs: 8,
        ot_day_hrs: 0,
        ot_night_hrs: 0,
        ot_rest_hrs: 0,
        is_ramadan: false,
        approved: true,
      })
    }
  }
  for (let i = 0; i < 6; i++) {
    timesheets.push({
      tenant_id: TENANT_ID,
      id: `TS-RAM-${i}`,
      employee_id: empId(80 + i),
      work_date: '2026-03-10',
      site_id: 'SITE-03',
      status: 'Present',
      reg_hrs: 6,
      ot_day_hrs: 0,
      ot_night_hrs: 0,
      ot_rest_hrs: 0,
      is_ramadan: true,
      approved: true,
    })
  }

  const ess: EssRequest[] = [
    {
      tenant_id: TENANT_ID,
      id: 'ESS-OT-1042',
      employee_id: 'EMP-1042',
      type: 'Overtime',
      message_ar: 'أطلب اعتماد ساعتين إضافيتين نهاريتين.',
      gloss_en: 'Request approval for 2 hours of daytime overtime.',
      payload: { hours: 2, kind: 'day', date: '2026-12-30' },
      status: 'Pending',
      approver_id: null,
    },
  ]
  for (let i = 0; i < 3; i++) {
    ess.push({
      tenant_id: TENANT_ID,
      id: `ESS-LV-${i + 1}`,
      employee_id: empId(120 + i),
      type: 'Leave',
      message_ar: 'أطلب إجازة سنوية.',
      gloss_en: 'Request annual leave.',
      payload: { days: 2 },
      status: 'Pending',
      approver_id: null,
    })
  }
  for (let i = 0; i < 3; i++) {
    ess.push({
      tenant_id: TENANT_ID,
      id: `ESS-FLAG-${i + 1}`,
      employee_id: empId(140 + i),
      type: i === 2 ? 'Ticket' : 'Overtime',
      message_ar: 'طلب مراجعة.',
      gloss_en: 'Review flag.',
      payload: { hours: 2, kind: 'day' },
      status: 'Pending',
      approver_id: null,
    })
  }

  const journals: JournalEntry[] = []
  let jv = 1
  const post = (date: string, memo: string, lines: JournalEntry['lines']) => {
    const id = `JV-${String(jv++).padStart(4, '0')}`
    journals.push({ tenant_id: TENANT_ID, id, date, memo, lines, locked: true })
    return id
  }

  // Opening balanced books so statements have substance. Amounts in fils.
  post('2026-11-15', 'Locked November accrual', [
    { account: '5100', debitFils: 100_000, creditFils: 0 },
    { account: '2200', debitFils: 0, creditFils: 100_000 },
  ])
  post('2026-12-01', 'Opening capital', [
    { account: '1002', debitFils: 500_000_000, creditFils: 0 },
    { account: '3000', debitFils: 0, creditFils: 500_000_000 },
  ])
  post('2026-12-05', 'Client invoice sample (incl. 5% UAE VAT)', [
    { account: '1200', debitFils: 8_400_000, creditFils: 0 },
    { account: '4000', debitFils: 0, creditFils: 8_000_000 },
    { account: '2105', debitFils: 0, creditFils: 400_000 },
  ])

  const pdcs: PdcRecord[] = []
  const receive = (id: string, party: string, amount: number, chequeDate: string, invoice: string | null) => {
    const jid = post(DEMO_TODAY, `Receive ${id}`, findTransition('Received', 'Received', 'Held').lines(amount))
    pdcs.push({
      tenant_id: TENANT_ID,
      id,
      direction: 'Received',
      party,
      amount_fils: amount,
      cheque_date: chequeDate,
      state: 'Held',
      security: false,
      invoice_id: invoice,
      history: [{ at: DEMO_TODAY, from: 'Received', to: 'Held', journal_id: jid }],
    })
  }

  receive('PDC-08821', 'Al Jaber Group', 4_500_000, '2027-01-15', 'INV-1001')
  for (let i = 0; i < 10; i++) {
    receive(`PDC-R-${i + 1}`, `Customer ${i + 1}`, (i === 0 ? 112_800_000 : 1_200_000 + i * 50_000), addDays(DEMO_TODAY, 10 + i), null)
  }
  // Script 4 cheque: received, deposited, still deposited, AED 45,000.
  receive('PDC-45000', 'Sample Customer LLC', 4_500_000, '2026-12-20', 'INV-45000')
  const script4 = pdcs.find((p) => p.id === 'PDC-45000')!
  const depJv = post('2026-12-21', 'Deposit PDC-45000', findTransition('Received', 'Held', 'Deposited').lines(script4.amount_fils))
  script4.state = 'Deposited'
  script4.history.push({ at: '2026-12-21', from: 'Held', to: 'Deposited', journal_id: depJv })

  // Bounced cheque with receipt, deposit, bounce, and AED 100 fee.
  receive('PDC-BOUNCE', 'Sample Bounced LLC', 2_200_000, '2026-11-02', 'INV-BOUNCE')
  const bounced = pdcs.find((p) => p.id === 'PDC-BOUNCE')!
  const bDep = post('2026-11-03', 'Deposit PDC-BOUNCE', findTransition('Received', 'Held', 'Deposited').lines(bounced.amount_fils))
  bounced.history.push({ at: '2026-11-03', from: 'Held', to: 'Deposited', journal_id: bDep })
  const bBounce = post('2026-11-10', 'Bounce PDC-BOUNCE', findTransition('Received', 'Deposited', 'Bounced').lines(bounced.amount_fils))
  const bFee = post('2026-11-10', 'Bounce fee PDC-BOUNCE', bounceFeeJournal())
  bounced.state = 'Bounced'
  bounced.history.push({ at: '2026-11-10', from: 'Deposited', to: 'Bounced', journal_id: bBounce })
  bounced.history.push({ at: '2026-11-10', from: 'Bounced', to: 'Bounced', journal_id: bFee })

  // Stale-window cheque: issue date more than 5 months before demo today.
  receive('PDC-STALE', 'Sample Stale LLC', 900_000, '2026-07-15', null)

  // Security Deposit Cheque (lodgement blocked by FDL 50/2022 & Vault rules).
  const secJv = post(DEMO_TODAY, 'Security Cheque PDC-SEC-01', [
    { account: '1004', debitFils: 2_500_000, creditFils: 0 },
    { account: '2001', debitFils: 0, creditFils: 2_500_000 },
  ])
  pdcs.push({
    tenant_id: TENANT_ID,
    id: 'PDC-SEC-01',
    direction: 'Received',
    party: 'Camp Lease Security Deposit',
    amount_fils: 2_500_000,
    cheque_date: '2027-06-30',
    state: 'Held',
    security: true,
    invoice_id: null,
    history: [{ at: DEMO_TODAY, from: 'Received', to: 'Held', journal_id: secJv }],
  })

  for (let i = 0; i < 5; i++) {
    const amount = 800_000 + i * 25_000
    const jid = post(DEMO_TODAY, `Issue PDC-I-${i + 1}`, findTransition('Issued', 'Held', 'Held').lines(amount))
    pdcs.push({
      tenant_id: TENANT_ID,
      id: `PDC-I-${i + 1}`,
      direction: 'Issued',
      party: `Supplier ${i + 1}`,
      amount_fils: amount,
      cheque_date: addDays(DEMO_TODAY, 20 + i),
      state: 'Held',
      security: false,
      invoice_id: null,
      history: [{ at: DEMO_TODAY, from: 'Held', to: 'Held', journal_id: jid }],
    })
  }

  const loans: Loan[] = [
    { tenant_id: TENANT_ID, id: 'LOAN-2210', employee_id: 'EMP-2210', principal_fils: 120_000, emi_fils: 20_000, balance_fils: 120_000, status: 'Open' },
    { tenant_id: TENANT_ID, id: 'LOAN-1042', employee_id: 'EMP-1042', principal_fils: 80_000, emi_fils: 10_000, balance_fils: 40_000, status: 'Open' },
  ]

  const exits: ExitCase[] = [
    {
      tenant_id: TENANT_ID,
      id: 'EXIT-2210',
      employee_id: 'EMP-2210',
      kind: 'Resignation',
      exit_date: DEMO_TODAY,
      notice: true,
      clearance: { site: false, camp: false, hr: false, finance: false },
      unpaid_leave_days: 15,
      unused_leave_days: 12,
      loan_fils: 120_000,
      settled: false,
    },
    {
      tenant_id: TENANT_ID,
      id: 'EXIT-DECEASED',
      employee_id: 'EMP-2300',
      kind: 'Deceased',
      exit_date: DEMO_TODAY,
      notice: false,
      clearance: { site: false, camp: false, hr: false, finance: false },
      unpaid_leave_days: 0,
      unused_leave_days: 0,
      loan_fils: 0,
      settled: false,
    },
  ]

  const users: SystemUser[] = []
  let u = 1
  for (const [role, seats] of Object.entries(ROLE_SEATS) as [Exclude<Role, 'ESS Employee'>, number][]) {
    for (let i = 0; i < seats; i++) {
      users.push({
        tenant_id: TENANT_ID,
        id: `USR-${String(u++).padStart(2, '0')}`,
        name: `${role} ${i + 1}`,
        role,
        camp_id: role === 'Camp Supervisor' ? CAMP_PLAN[i % CAMP_PLAN.length]!.id : undefined,
        site_id: role === 'Site Manager' ? (i === 0 ? 'SITE-02' : sites[i % sites.length]!.id) : undefined,
      })
    }
  }

  const activity: ActivityItem[] = [
    { tenant_id: TENANT_ID, id: 'ACT-1', actor: 'Amal Al-Mansoori · EMP-1042', summary: 'Camp Transfer: Al Muhaisnah → Al Quoz', status: 'Review', at: '10:31 GST', route: '/camps/transfers/TR-1042' },
    { tenant_id: TENANT_ID, id: 'ACT-2', actor: 'Omar Khalid · EMP-0482', summary: 'Timesheet: Dubai Marina MEP · 8.5 hrs', status: 'Verified', at: '10:24 GST', route: '/attendance/timesheets/EMP-0482' },
    { tenant_id: TENANT_ID, id: 'ACT-3', actor: 'WPS Batch DEC2026', summary: 'Payroll: 2,500 staff · SIF Generated', status: 'Verified', at: '09:53 GST', route: '/payroll/sif' },
    { tenant_id: TENANT_ID, id: 'ACT-4', actor: 'Muhammad Haris · EMP-1904', summary: 'Geofence Exception: Mussafah Substation', status: 'Blocked', at: '09:12 GST', route: '/camps/location/PING-2' },
    { tenant_id: TENANT_ID, id: 'ACT-5', actor: 'Cheque #08821 · Al Jaber Group', summary: 'PDC Received: Customer Payment · AED 45,000', status: 'Verified', at: '08:45 GST', route: '/finance/pdc/PDC-08821' },
  ]

  const audit: AuditEntry[] = [
    { tenant_id: TENANT_ID, id: 'AUD-1', at: DEMO_TODAY, actor: 'seed', action: 'seed', entity: 'system', detail: 'Deterministic demo seed hydrated' },
  ]

  const settings: Settings = {
    tenant_id: TENANT_ID,
    camp_count: camps.length,
    site_count: sites.length,
    trade_count: TRADES.length,
    ot_daily_cap_hours: 2,
    supervisor_ratio: 200,
    supervisor_ratio_mode: 'warn',
    wps_floor_bps: 8500,
    wps_denominator: 'gross_earned',
    wps_behaviour: 'block',
    sandbox: true,
    time_cards_locked: false,
    import_salary_cap_aed: 50_000,
  }

  return {
    employees,
    documents,
    camps,
    rooms,
    sites,
    tasks,
    dsrReports,
    musterRecords,
    purchaseRequisitions,
    pings,
    transfers,
    timesheets,
    ess,
    journals,
    pdcs,
    audit,
    users,
    loans,
    exits,
    activity,
    settings,
    attendancePresentToday: 2355,
    payrollRuns: [],
    payrollLines: [],
    lockedPeriods: ['2026-11'],
    payrollExceptions: [
      { employee_id: 'EMP-0007', advance_fils: 200_000 },
      { employee_id: 'EMP-0008', advance_fils: 180_000 },
      { employee_id: 'EMP-0009', iban: 'AE000000000000000000000' },
    ],
    roleRevisions: [],
  }
}

export function seedFingerprint(snapshot: SeedSnapshot): string {
  const ids = snapshot.employees.map((e) => `${e.id}:${e.name_en}:${e.mohre_person_id}`).join('|')
  let hash = 2166136261
  for (let i = 0; i < ids.length; i++) {
    hash ^= ids.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16)
}
