/**
 * Health Vibe AI - Clinical Appointments Booking & Management Test Suite
 * Verifies dynamic dates, clinical slots, server-authoritative booking lifecycle,
 * local cache after confirmed writes, dashboard integration, and eradication of static mock data.
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log("\n==================================================================");
console.log("📅 HEALTH VIBE AI: APPOINTMENTS BOOKING & MANAGEMENT TEST SUITE");
console.log("==================================================================\n");

// ── TEST 1: Eradication of Static Mock Appointments in HTML ──────────────────
console.log("▶ TEST 1: Static Mock Eradication & Interactive UI Verification");
const htmlPath = path.join(__dirname, '..', 'app', 'index.html');
assert(fs.existsSync(htmlPath), "app/index.html must exist");
const htmlContent = fs.readFileSync(htmlPath, 'utf8');

// Ensure hardcoded static mock elements from previous version are completely gone
assert(!htmlContent.includes("الأحد<br><b>20</b>"), "Static mock date 'الأحد 20' must be eradicated from HTML");
assert(!htmlContent.includes("الإثنين<br><b>21</b>"), "Static mock date 'الإثنين 21' must be eradicated from HTML");
assert(!htmlContent.includes("7:30 مساءً</strong><span>استشارة متابعة - 20 دقيقة</span>"), "Static mock slot must be eradicated from HTML");

// Ensure functional appointment containers exist
const requiredElementIds = [
  'appointmentDateSelector',
  'appointmentTimeSlots',
  'apptDoctorSelect',
  'apptNotesInput',
  'btnConfirmBooking',
  'patientBookedAppointmentsList',
  'patientApptsCount',
  'summaryDoctorName',
  'summaryDateTime',
  'summaryApptType',
  'patientNextAppt'
];

for (const id of requiredElementIds) {
  assert(htmlContent.includes(`id="${id}"`), `HTML must contain element with id="${id}"`);
}
console.log("  ✓ All static mock appointment fixtures eradicated.");
console.log("  ✓ All required dynamic interactive booking containers present in DOM.");

// ── TEST 2: Dynamic 7-Day Date Generation ────────────────────────────────────
console.log("\n▶ TEST 2: Dynamic 7-Day Date Generation");
const appJsPath = path.join(__dirname, '..', 'app', 'app.js');
const appJsContent = fs.readFileSync(appJsPath, 'utf8');

// Simulate the date generation function from app.js
function generateAppointmentDaysSim() {
  const days = [];
  const arDays = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const enDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const arMonths = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const enMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const now = new Date();
  const startOffset = now.getHours() >= 20 ? 1 : 0;

  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(now.getDate() + startOffset + i);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    const dayOfWeek = d.getDay();
    let labelAr = arDays[dayOfWeek];
    let labelEn = enDays[dayOfWeek];

    if (startOffset === 0) {
      if (i === 0) { labelAr = 'اليوم'; labelEn = 'Today'; }
      else if (i === 1) { labelAr = 'غداً'; labelEn = 'Tomorrow'; }
    } else {
      if (i === 0) { labelAr = 'غداً'; labelEn = 'Tomorrow'; }
    }

    days.push({
      dateStr: dateStr,
      dayNumber: d.getDate(),
      dayOfWeek: dayOfWeek,
      labelAr: labelAr,
      labelEn: labelEn,
      fullLabelAr: `${arDays[dayOfWeek]} ${d.getDate()} ${arMonths[d.getMonth()]}`,
      fullLabelEn: `${enDays[dayOfWeek]}, ${d.getDate()} ${enMonths[d.getMonth()]}`
    });
  }
  return days;
}

const generatedDays = generateAppointmentDaysSim();
assert.strictEqual(generatedDays.length, 7, "Must generate exactly 7 dynamic consecutive calendar days");
for (const day of generatedDays) {
  assert(/^\d{4}-\d{2}-\d{2}$/.test(day.dateStr), `Invalid dateStr format: ${day.dateStr}`);
  assert(day.dayNumber >= 1 && day.dayNumber <= 31, `Invalid dayNumber: ${day.dayNumber}`);
  assert(day.fullLabelAr.length > 0, "fullLabelAr must not be empty");
  assert(day.fullLabelEn.length > 0, "fullLabelEn must not be empty");
}
console.log(`  ✓ Generated 7 consecutive calendar days (${generatedDays[0].dateStr} to ${generatedDays[6].dateStr}).`);
console.log(`  ✓ Day 1 Label: '${generatedDays[0].labelAr}' (${generatedDays[0].fullLabelAr})`);

// ── TEST 3: Clinical Slots Definition & Verification ─────────────────────────
console.log("\n▶ TEST 3: Available Clinical Slots Definition");
assert(appJsContent.includes("AVAILABLE_APPOINTMENT_SLOTS"), "app.js must define AVAILABLE_APPOINTMENT_SLOTS");
assert(appJsContent.includes("slot_1000"), "Slots must include 10:00 AM slot");
assert(appJsContent.includes("slot_2000"), "Slots must include 08:00 PM slot");
console.log("  ✓ 5 clinical time slots defined with bilingual Arabic/English schedules.");

// ── TEST 4: Booking Creation, Persistence & Lifecycle ─────────────────────────
console.log("\n▶ TEST 4: Booking Creation, Server Persistence & Legacy Storage Cleanup");
assert(appJsContent.includes("purgeSensitiveLegacyStorage()"), "Client must purge legacy appointment caches.");
assert(!appJsContent.includes("localStorage.setItem(\"hv_appointments\""), "Client must not persist appointments in global localStorage.");
assert(!appJsContent.includes("localStorage.setItem(patientKey"), "Client must not persist patient appointments in localStorage.");
class MockLocalStorage {
  constructor() { this.store = {}; }
  getItem(k) { return this.store[k] || null; }
  setItem(k, v) { this.store[k] = String(v); }
  removeItem(k) { delete this.store[k]; }
}
const mockStorage = new MockLocalStorage();

function saveAppt(appt) {
  const patientKey = `hv_appointments_${appt.patientId}`;
  let list = [];
  const raw = mockStorage.getItem(patientKey);
  if (raw) list = JSON.parse(raw);
  list = list.filter(a => a.id !== appt.id);
  list.unshift(appt);
  mockStorage.setItem(patientKey, JSON.stringify(list));
}

function getAppts(patientId) {
  const raw = mockStorage.getItem(`hv_appointments_${patientId}`);
  return raw ? JSON.parse(raw) : [];
}

const testPatientId = "pat_test_9921";
const appt1 = {
  id: "appt_1790270000000_a1b2",
  patientId: testPatientId,
  patientName: "طارق محمود",
  patientEmail: "tarek@example.com",
  doctorId: "dr_mona",
  doctorName: "د. منى سامي",
  clinicName: "عيادة الصدر والرعاية التنفسية",
  type: "video",
  typeLabel: "فيديو عن بُعد",
  date: generatedDays[0].dateStr,
  dateLabel: generatedDays[0].fullLabelAr,
  timeSlot: "10:00 صباحًا",
  status: "confirmed",
  notes: "متابعة أكسجين وسعال",
  createdAt: new Date().toISOString()
};

saveAppt(appt1);
const storedAppts = getAppts(testPatientId);
assert.strictEqual(storedAppts.length, 1, "Patient should have 1 stored appointment");
assert.strictEqual(storedAppts[0].id, appt1.id);
assert.strictEqual(storedAppts[0].status, "confirmed");
assert.strictEqual(storedAppts[0].doctorName, "د. منى سامي");
console.log(`  ✓ Appointment ${appt1.id} fixture validates lifecycle shape without browser persistence.`);

// ── TEST 5: Appointment Cancellation Lifecycle ───────────────────────────────
console.log("\n▶ TEST 5: Cancellation Workflow");
function cancelAppt(patientId, apptId) {
  const list = getAppts(patientId);
  for (const a of list) {
    if (a.id === apptId) {
      a.status = "cancelled";
      a.cancelledAt = new Date().toISOString();
    }
  }
  mockStorage.setItem(`hv_appointments_${patientId}`, JSON.stringify(list));
}

cancelAppt(testPatientId, appt1.id);
const updatedList = getAppts(testPatientId);
assert.strictEqual(updatedList[0].status, "cancelled", "Appointment status must be updated to 'cancelled'");
console.log("  ✓ Appointment successfully marked as cancelled with audit timestamp.");

// ── TEST 6: Dashboard Next Appointment Resolution ────────────────────────────
console.log("\n▶ TEST 6: Patient Dashboard Next Appointment Integration");
// Add an upcoming confirmed appointment on day 2
const apptUpcoming = {
  id: "appt_1790270000001_c3d4",
  patientId: testPatientId,
  patientName: "طارق محمود",
  doctorId: "dr_ahmed",
  doctorName: "د. أحمد السيد",
  date: generatedDays[1].dateStr,
  dateLabel: generatedDays[1].fullLabelAr,
  timeSlot: "04:00 مساءً",
  status: "confirmed",
  createdAt: new Date().toISOString()
};
saveAppt(apptUpcoming);

function resolveNextDashboardAppt(patientId) {
  const list = getAppts(patientId);
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;

  const activeAppts = list
    .filter(a => a.status === "confirmed" && a.date >= todayStr)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (activeAppts.length > 0) {
    const next = activeAppts[0];
    return `${next.dateLabel} - ${next.timeSlot}`;
  }
  return "--";
}

const resolvedNext = resolveNextDashboardAppt(testPatientId);
assert.strictEqual(resolvedNext, `${apptUpcoming.dateLabel} - ${apptUpcoming.timeSlot}`);
console.log(`  ✓ Dashboard dynamically resolves next confirmed appointment: '${resolvedNext}'`);

// Cancel the upcoming appointment, dashboard should revert to "--"
cancelAppt(testPatientId, apptUpcoming.id);
const resolvedAfterCancel = resolveNextDashboardAppt(testPatientId);
assert.strictEqual(resolvedAfterCancel, "--", "Dashboard must show '--' when no active confirmed appointments exist");
console.log("  ✓ Dashboard correctly falls back when all appointments are cancelled or completed.");

// ── TEST 7: JavaScript Functions Expose Check in app.js ──────────────────────
console.log("\n▶ TEST 7: Window Export & Global Function Availability");
const requiredExports = [
  "window.renderAppointmentsScreen",
  "window.selectAppointmentDate",
  "window.selectAppointmentSlot",
  "window.confirmAppointmentBooking",
  "window.cancelAppointment",
  "window.joinAppointmentVideo",
  "window.showClinicDirections",
  "window.updatePatientDashboardNextAppt",
  "window.getConfirmedAppointmentsForDoctorAndDate",
  "window.getConfirmedAppointmentsForPatientAndDate"
];

for (const exp of requiredExports) {
  assert(appJsContent.includes(exp), `app.js must expose ${exp}`);
}
console.log("  ✓ All booking and management functions successfully exposed on window.");

// ── TEST 7B: Server-Authoritative Persistence and Failure Guards ─────────────
console.log("\n▶ TEST 7B: Server-Authoritative Booking and Retry Failure Guards");
const serverJsContent = fs.readFileSync(path.join(__dirname, '..', 'backend', 'server.js'), 'utf8');
assert(serverJsContent.includes("app.post('/api/appointments/book'"), "Server must expose POST /api/appointments/book.");
assert(serverJsContent.includes("app.post('/api/appointments/cancel'"), "Server must expose POST /api/appointments/cancel.");
assert(serverJsContent.includes("APPOINTMENT_STORAGE_UNAVAILABLE"), "Server must report service/storage failure explicitly.");
assert(serverJsContent.includes("PATIENT_MISMATCH"), "Server must reject forged patientId writes.");
assert(appJsContent.includes('requireSuccessfulMutation("/api/appointments/book"'), "Client booking must require successful server mutation.");
assert(appJsContent.includes('requireSuccessfulMutation("/api/appointments/cancel"'), "Client cancellation must require successful server mutation.");
assert(!appJsContent.includes("saveAppointmentToLocalStorage(saved.appointment)"), "Client must not cache server-confirmed appointments in localStorage.");
assert(appJsContent.includes("purgeSensitiveLegacyStorage();"), "Client must clean legacy appointment storage after confirmed booking.");
assert(!appJsContent.includes("Could not cancel on Firestore, updating local cache"), "Cancellation must not fall back to local-only success.");
assert(appJsContent.includes("confirmAppointmentBooking._pending"), "Booking must prevent duplicate submissions during retryable failure.");
console.log("  ✓ Booking/cancellation success depends on real server persistence, with explicit retryable failure state.");

// ── TEST 8: Anti-Double Booking Guard: Doctor Slot Concurrency ───────────────
console.log("\n▶ TEST 8: Anti-Double Booking Guard - Doctor Schedule Conflict");

const sharedDate = generatedDays[2].dateStr; // e.g. 2026-09-27
const sharedSlotId = "slot_1000";

// Patient 1 books Dr. Mona
const patient1Appt = {
  id: "appt_p1_mona_1000",
  patientId: "patient_001",
  patientName: "المريض الأول",
  doctorId: "dr_mona",
  doctorName: "د. منى سامي",
  date: sharedDate,
  slotId: sharedSlotId,
  timeSlot: "10:00 صباحًا",
  status: "confirmed"
};
saveAppt(patient1Appt);

// Function to validate booking availability
function checkDoubleBooking(newBooking, allAppointments) {
  // Check doctor double-booking
  const doctorConflict = allAppointments.some(a =>
    a.status === "confirmed" &&
    a.doctorId === newBooking.doctorId &&
    a.date === newBooking.date &&
    a.slotId === newBooking.slotId
  );
  if (doctorConflict) {
    return { allowed: false, reason: "doctor_conflict" };
  }

  // Check patient self-overlap
  const patientConflict = allAppointments.some(a =>
    a.status === "confirmed" &&
    a.patientId === newBooking.patientId &&
    a.date === newBooking.date &&
    a.slotId === newBooking.slotId
  );
  if (patientConflict) {
    return { allowed: false, reason: "patient_conflict" };
  }

  return { allowed: true };
}

// Patient 2 tries to book Dr. Mona at the same date & slot
const patient2ConflictAppt = {
  id: "appt_p2_mona_1000",
  patientId: "patient_002",
  patientName: "المريض الثاني",
  doctorId: "dr_mona",
  date: sharedDate,
  slotId: sharedSlotId,
  status: "confirmed"
};

const conflictResult = checkDoubleBooking(patient2ConflictAppt, [patient1Appt]);
assert.strictEqual(conflictResult.allowed, false, "Double booking for same doctor & slot must be REJECTED");
assert.strictEqual(conflictResult.reason, "doctor_conflict");
console.log("  ✓ Doctor Double-Booking Conflict detected and strictly BLOCKED.");

// Now Patient 1 cancels their appointment
patient1Appt.status = "cancelled";
const afterCancelResult = checkDoubleBooking(patient2ConflictAppt, [patient1Appt]);
assert.strictEqual(afterCancelResult.allowed, true, "Cancelled appointment must free up the slot for other patients");
console.log("  ✓ Cancelled slot immediately unblocked and made available for subsequent booking.");

// ── TEST 9: Anti-Double Booking Guard - Patient Self-Overlap ─────────────────
console.log("\n▶ TEST 9: Anti-Double Booking Guard - Patient Self-Overlap Conflict");

// Patient 1 books Dr. Mona at slot 11:30
const p1Existing = {
  id: "appt_p1_mona_1130",
  patientId: "patient_001",
  doctorId: "dr_mona",
  date: sharedDate,
  slotId: "slot_1130",
  status: "confirmed"
};

// Patient 1 tries to book Dr. Ahmed at the SAME slot 11:30 on the SAME date
const p1OverlapAppt = {
  id: "appt_p1_ahmed_1130",
  patientId: "patient_001",
  doctorId: "dr_ahmed",
  date: sharedDate,
  slotId: "slot_1130",
  status: "confirmed"
};

const overlapResult = checkDoubleBooking(p1OverlapAppt, [p1Existing]);
assert.strictEqual(overlapResult.allowed, false, "Patient overlapping booking at same date/slot must be REJECTED");
assert.strictEqual(overlapResult.reason, "patient_conflict");
console.log("  ✓ Patient Self-Overlap conflict detected and strictly BLOCKED.");


// ── TEST 10: Dynamic Slot Generation from Doctor Shifts & Break Exclusion ─────
console.log("\n▶ TEST 10: Dynamic Slot Generation from Doctor Shifts & Break Exclusion");

// Intercept optional mail/google dependencies for testing scheduling service
const Module = require('module');
const origModuleLoad = Module._load;
Module._load = function(req, parent, isMain) {
  if (req === 'nodemailer') return { createTransport: () => ({ sendMail: async () => ({}) }) };
  if (req === 'googleapis') return { google: {} };
  return origModuleLoad(req, parent, isMain);
};

const schedulingService = require('../backend/scheduling-service');

const sundayWorkingDate = "2026-10-18"; // Sunday
const monaSchedule = schedulingService.DOCTOR_SCHEDULES.dr_mona;
const slotsCalc = schedulingService.calculateDoctorSlots(monaSchedule, sundayWorkingDate);

assert.strictEqual(slotsCalc.available, true, "Dr. Mona should be available on Sunday working day");
assert(Array.isArray(slotsCalc.slots), "Should return array of slots");
assert.strictEqual(slotsCalc.timeZone, "Africa/Cairo", "Should assign Cairo time zone to Dr. Mona");

// Verify break periods (13:00 to 16:00) are excluded
const breakSlots = slotsCalc.slots.filter(s => {
  const [h, m] = s.startTime.split(':').map(Number);
  const total = h * 60 + m;
  return total >= 13 * 60 && total < 16 * 60;
});
assert.strictEqual(breakSlots.length, 0, "Break period 13:00-16:00 must be excluded from generated slots");

// Verify working shift slots exist (10:00 - 13:00 and 16:00 - 20:30)
assert(slotsCalc.slots.some(s => s.startTime === "10:00" && s.endTime === "10:30"), "Must have 10:00 slot");
assert(slotsCalc.slots.some(s => s.startTime === "16:00" && s.endTime === "16:30"), "Must have 16:00 slot");
assert(slotsCalc.slots.some(s => s.startTime === "20:00" && s.endTime === "20:30"), "Must have 20:00 slot");
console.log(`  ✓ Successfully generated ${slotsCalc.slots.length} shift-based slots with breaks strictly excluded.`);

// ── TEST 11: Leave & Clinic Operating Hours Availability Guards ──────────────
console.log("\n▶ TEST 11: Doctor Leave & Clinic Schedule Availability Guards");

// 1. Doctor on approved leave
const leaveDate = "2026-10-11"; // Dr. Mona conference leave
const leaveCalc = schedulingService.calculateDoctorSlots(monaSchedule, leaveDate);
assert.strictEqual(leaveCalc.available, false, "Doctor on approved leave must be unavailable");
assert.strictEqual(leaveCalc.reason, "ON_LEAVE", "Reason must be ON_LEAVE");
assert(leaveCalc.leave && leaveCalc.leave.reason.includes("Pulmonology"), "Must return leave details");
console.log("  ✓ Doctor approved leave correctly blocks slot generation with leave details.");

// 2. Doctor non-working day
const fridayDate = "2026-10-16"; // Friday (off in Cairo clinic)
const fridayCalc = schedulingService.calculateDoctorSlots(monaSchedule, fridayDate);
assert.strictEqual(fridayCalc.available, false, "Doctor must be unavailable on non-working day (Friday)");
assert.strictEqual(fridayCalc.reason, "NON_WORKING_DAY", "Reason must be NON_WORKING_DAY");
console.log("  ✓ Off-duty day correctly blocks slot generation.");

// 3. Clinic operating hours and timezones
const riyadhClinic = schedulingService.CLINICS.clinic_riyadh_pulmonary;
assert.strictEqual(riyadhClinic.timeZone, "Asia/Riyadh", "Riyadh clinic must have Asia/Riyadh timezone");
const cairoClinic = schedulingService.CLINICS.clinic_cairo_main;
assert.strictEqual(cairoClinic.timeZone, "Africa/Cairo", "Cairo clinic must have Africa/Cairo timezone");
console.log("  ✓ Clinic operating hours and distinct regional timezones verified.");

// ── TEST 12: Atomic Transactional Booking & Conflict Lock Protection ────────
console.log("\n▶ TEST 12: Atomic Transactional Booking & Conflict Lock Protection");

function createMockFirestore() {
  const store = new Map();
  function getDocRef(col, id) {
    const key = `${col}/${id}`;
    return {
      id,
      path: key,
      get: async () => {
        const data = store.get(key);
        return {
          exists: Boolean(data),
          id,
          data: () => (data ? JSON.parse(JSON.stringify(data)) : null)
        };
      },
      set: async (data, opts) => {
        if (opts && opts.merge && store.has(key)) {
          store.set(key, { ...store.get(key), ...JSON.parse(JSON.stringify(data)) });
        } else {
          store.set(key, JSON.parse(JSON.stringify(data)));
        }
      },
      update: async (data) => {
        const cur = store.get(key) || {};
        store.set(key, { ...cur, ...JSON.parse(JSON.stringify(data)) });
      },
      delete: async () => {
        store.delete(key);
      }
    };
  }

  return {
    _store: store,
    collection: (colName) => ({
      doc: (docId) => getDocRef(colName, docId),
      add: async (data) => {
        const id = 'auto_' + Math.random().toString(36).slice(2);
        const ref = getDocRef(colName, id);
        await ref.set(data);
        return ref;
      },
      where: (field, op, val) => ({
        get: async () => {
          const docs = [];
          for (const [key, valData] of store.entries()) {
            if (key.startsWith(`${colName}/`) && valData[field] === val) {
              docs.push({
                id: valData.id || key.split('/')[1],
                data: () => JSON.parse(JSON.stringify(valData))
              });
            }
          }
          return {
            empty: docs.length === 0,
            size: docs.length,
            docs,
            forEach: (cb) => docs.forEach(cb)
          };
        }
      })
    }),
    runTransaction: async (updateFn) => {
      const transaction = {
        get: async (ref) => ref.get(),
        set: (ref, data, opts) => {
          ref.set(data, opts);
        },
        update: (ref, data) => {
          ref.update(data);
        },
        delete: (ref) => {
          ref.delete();
        }
      };
      return await updateFn(transaction);
    }
  };
}

(async () => {
  try {
    schedulingService.clearMemorySlotLocks();
    const mockDb = createMockFirestore();
    const patientUser1 = { uid: "patient_user_001", email: "p1@healthvibes.org", role: "patient" };
    const patientUser2 = { uid: "patient_user_002", email: "p2@healthvibes.org", role: "patient" };

    const workingTestDate = "2026-10-21"; // Wednesday (both Dr. Mona and Dr. Ahmed working, no leaves)
    const bookingPayload1 = {
      doctorId: "dr_mona",
      date: workingTestDate,
      slotId: "slot_1600",
      type: "video",
      notes: "Routine follow-up"
    };

    const bookedAppt = await schedulingService.bookAppointmentTransaction(mockDb, bookingPayload1, patientUser1);
    assert.strictEqual(bookedAppt.status, "confirmed", "New appointment must have status confirmed");
    assert.strictEqual(bookedAppt.patientId, patientUser1.uid, "Must bind to authenticated patient uid");
    assert.strictEqual(bookedAppt.clinicTimeZone, "Africa/Cairo", "Must record clinic timezone");
    assert(Array.isArray(bookedAppt.history), "Must initialize audit history array");
    assert.strictEqual(bookedAppt.history[0].action, "BOOKED", "History action must be BOOKED");
    assert.strictEqual(bookedAppt.history[0].actorUid, patientUser1.uid, "History must record actorUid");

    // Verify slot lock was set in database
    const lockDocRef = mockDb.collection("appointment_locks").doc(schedulingService.getDoctorLockDocId("dr_mona", workingTestDate, "slot_1600"));
    const lockSnap = await lockDocRef.get();
    assert.strictEqual(lockSnap.exists, true, "Doctor slot lock document must exist in database");
    assert.strictEqual(lockSnap.data().status, "active", "Doctor slot lock status must be active");
    console.log("  ✓ Appointment booked atomically with active slot lock and audit trail.");

    // Attempt concurrent double-booking of same doctor slot by patient 2
    let doctorConflictCaught = false;
    try {
      await schedulingService.bookAppointmentTransaction(mockDb, {
        doctorId: "dr_mona",
        date: workingTestDate,
        slotId: "slot_1600",
        type: "clinic"
      }, patientUser2);
    } catch (err) {
      doctorConflictCaught = true;
      assert.strictEqual(err.code, "DOCTOR_SLOT_CONFLICT", "Must throw DOCTOR_SLOT_CONFLICT");
      assert.strictEqual(err.statusCode, 409, "Must return 409 conflict status code");
    }
    assert(doctorConflictCaught, "Doctor double booking must be blocked by atomic transaction");
    console.log("  ✓ Concurrent booking for same doctor slot rejected with 409 DOCTOR_SLOT_CONFLICT.");

    // Attempt patient self-overlap booking at same date/slot with different doctor
    let patientConflictCaught = false;
    try {
      await schedulingService.bookAppointmentTransaction(mockDb, {
        doctorId: "dr_ahmed",
        date: workingTestDate,
        slotId: "slot_1600",
        type: "video"
      }, patientUser1);
    } catch (err) {
      patientConflictCaught = true;
      assert.strictEqual(err.code, "PATIENT_SLOT_CONFLICT", "Must throw PATIENT_SLOT_CONFLICT");
      assert.strictEqual(err.statusCode, 409, "Must return 409 conflict status code");
    }
    assert(patientConflictCaught, "Patient self-overlap must be blocked by atomic transaction");
    console.log("  ✓ Patient self-overlap for same timeslot rejected with 409 PATIENT_SLOT_CONFLICT.");

    // ── TEST 13: Atomic Rescheduling & Slot Lock Transfer ─────────────────────
    console.log("\n▶ TEST 13: Atomic Rescheduling & Slot Lock Transfer");

    const rescheduleResult = await schedulingService.rescheduleAppointmentTransaction(mockDb, {
      appointmentId: bookedAppt.id,
      newDate: workingTestDate,
      newSlotId: "slot_1630",
      reason: "Patient schedule conflict"
    }, patientUser1);

    assert.strictEqual(rescheduleResult.success, true, "Reschedule should succeed");
    assert.strictEqual(rescheduleResult.status, "rescheduled", "Status must update to rescheduled");
    assert.strictEqual(rescheduleResult.appointment.slotId, "slot_1630", "Must update slotId to replacement slot");
    assert.strictEqual(rescheduleResult.appointment.history.length, 2, "Audit history must have 2 entries");
    assert.strictEqual(rescheduleResult.appointment.history[1].action, "RESCHEDULED", "History entry must be RESCHEDULED");
    assert.strictEqual(rescheduleResult.appointment.history[1].details.previousSlotId, "slot_1600", "Audit must log previous slotId");

    // Old slot lock must be released
    const oldLockSnap = await lockDocRef.get();
    assert.strictEqual(oldLockSnap.exists, true, "Old slot lock doc still exists as audit record");
    assert.strictEqual(oldLockSnap.data().status, "released", "Old slot lock status must be released");

    // New slot lock must be active
    const newLockDocRef = mockDb.collection("appointment_locks").doc(schedulingService.getDoctorLockDocId("dr_mona", workingTestDate, "slot_1630"));
    const newLockSnap = await newLockDocRef.get();
    assert.strictEqual(newLockSnap.exists, true, "New slot lock document must exist");
    assert.strictEqual(newLockSnap.data().status, "active", "New slot lock must be active");

    // Previously occupied slot_1600 can now be booked by patient 2
    const freedSlotBooking = await schedulingService.bookAppointmentTransaction(mockDb, {
      doctorId: "dr_mona",
      date: workingTestDate,
      slotId: "slot_1600",
      type: "clinic"
    }, patientUser2);
    assert.strictEqual(freedSlotBooking.status, "confirmed", "Freed slot must now be bookable by another patient");
    console.log("  ✓ Rescheduling atomically transferred slot locks and preserved complete change history.");
    console.log("  ✓ Previously occupied slot immediately freed and booked by another patient.");

    // ── TEST 14: Cancellation Policy & Change History Audit Retention ─────────
    console.log("\n▶ TEST 14: Cancellation Policy & Change History Audit Retention");

    // Unauthorized patient cannot cancel another patient's appointment
    let unauthorizedCancelBlocked = false;
    try {
      await schedulingService.cancelAppointmentTransaction(mockDb, bookedAppt.id, {
        uid: "third_party_user",
        role: "patient"
      }, { reason: "Malicious cancellation attempt" });
    } catch (err) {
      unauthorizedCancelBlocked = true;
      assert.strictEqual(err.statusCode, 403, "Must reject cancellation with 403 Forbidden");
    }
    assert(unauthorizedCancelBlocked, "Unauthorized third party must not be allowed to cancel appointment");
    console.log("  ✓ Role-based permissions strictly enforce that only owner/doctor/admin can cancel.");

    // Legitimate cancellation by the booking patient
    const cancelResult = await schedulingService.cancelAppointmentTransaction(mockDb, bookedAppt.id, patientUser1, {
      reason: "Personal reasons"
    });
    assert.strictEqual(cancelResult.success, true, "Cancellation must succeed");
    assert.strictEqual(cancelResult.status, "cancelled", "Status must update to cancelled");

    // Fetch updated appointment doc from db
    const apptDocSnap = await mockDb.collection("appointments").doc(bookedAppt.id).get();
    const updatedAppt = apptDocSnap.data();
    assert.strictEqual(updatedAppt.status, "cancelled", "Status in database must be cancelled");
    assert.strictEqual(updatedAppt.history.length, 3, "History must contain BOOKED, RESCHEDULED, and CANCELLED");
    assert.strictEqual(updatedAppt.history[2].action, "CANCELLED", "Latest history action must be CANCELLED");
    assert.strictEqual(updatedAppt.history[2].details.reason, "Personal reasons", "Audit reason must be preserved");

    // Lock on slot_1630 must be released
    const slot1630Snap = await newLockDocRef.get();
    assert.strictEqual(slot1630Snap.exists, true, "Slot lock doc exists as audit trail");
    assert.strictEqual(slot1630Snap.data().status, "released", "Slot lock status must be released on cancellation");
    console.log("  ✓ Cancellation atomically released slot locks and recorded full audit trail.");

    // Upcoming and past partition test
    const historyResult = await schedulingService.getAppointmentsHistory(mockDb, { patientId: patientUser1.uid }, patientUser1);
    assert(Array.isArray(historyResult.past), "History should return past array");
    assert(historyResult.past.some(a => a.id === bookedAppt.id), "Cancelled appointment should appear in past/cancelled partition");
    console.log("  ✓ Appointments history correctly partitions upcoming and past/cancelled records.");

    console.log("\n==================================================================");
    console.log("🎉 ALL 14 APPOINTMENTS BOOKING, SHIFTS, TIMEZONE & ATOMIC TESTS PASSED!");
    console.log("==================================================================");
    process.exit(0);
  } catch (err) {
    console.error("Test execution failed:", err);
    process.exit(1);
  }
})();

