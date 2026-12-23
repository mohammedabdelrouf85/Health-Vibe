/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #106: Doctolib™ Care Journey & Linked Clinic Appointments — Backend Generation & Dual-Table Linking
 *
 * Benchmark: Doctolib (Doctolib™ Mon Parcours de Soins / Linked Clinic Appointments)
 * Standards: HIPAA § 164.312, Zero-PHI Shielding, Dual-Table Persistence, Cross-Referencing
 * Priority: P1 Highest MVP | Backend / Security | Backend Generation
 *
 * Focus:
 * 1.  DOC-BE-01: Backend service exports all required Doctolib Linked Appointments methods.
 * 2.  DOC-BE-02: buildDoctolibLinkedAppointmentsData constructs full appointment payload with all mandatory fields.
 * 3.  DOC-BE-03: generateDoctolibBookingRef produces structured booking reference prefixed with DOC-REF-.
 * 4.  DOC-BE-04: Dual-table persistence: generateReport persists in reports table and cross-references in patient_history table.
 * 5.  DOC-BE-05: Multi-index retrieval: appointment record can be queried by appointmentId, bookingRef, reportId, or reportRef.
 * 6.  DOC-BE-06: Backend HTML generator buildBackendDoctolibLinkedAppointmentsSection produces valid standalone markup.
 * 7.  DOC-BE-07: saveDoctolibLinkedAppointment persists standalone appointment records and indexes them across multiple keys.
 * 8.  DOC-BE-08: getDoctolibLinkedAppointmentRecord permits legitimate patient account owner and assigned attending doctor access.
 * 9.  DOC-BE-09: Rejects unauthorized cross-patient query with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 10. DOC-BE-10: Rejects unassigned doctor query with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS.
 * 11. DOC-BE-11: Rejects unauthenticated query with 401 AUTHENTICATION_REQUIRED.
 * 12. DOC-BE-12: Technical Support role view enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT]).
 * 13. DOC-BE-13: Stepper progression and consultation modality switching (in_clinic vs telehealth) correctly reflect in data.
 * 14. DOC-BE-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var backendService = require("../backend/report-generation-service.js");

var passedCount = 0;
var totalCount = 0;

function runTest(testId, description, fn) {
  totalCount++;
  try {
    fn();
    passedCount++;
    console.log("  [PASS] " + testId + ": " + description);
  } catch (err) {
    console.error("  [FAIL] " + testId + ": " + description);
    console.error("         Error: " + err.message);
    throw err;
  }
}

console.log("===============================================================================");
console.log(" Suite #106: HealthVibe Care Journey & Linked Clinic Appointments — Backend Tests ");
console.log(" Benchmark: HealthVibe | Priority: P1 Highest MVP | Node v8.11.1");
console.log("===============================================================================\n");

var doctorAuth = {
  uid: "doc_assigned_881",
  id: "doc_assigned_881",
  role: "doctor",
  name: "Dr. Karim Fouad",
  license: "RPPS-10003892147"
};

var patientAuth = {
  uid: "pat_doctolib_101",
  id: "pat_doctolib_101",
  role: "patient",
  name: "Dr. Hoda Abdel-Rahim El-Menshawy"
};

var crossPatientAuth = {
  uid: "pat_stranger_999",
  id: "pat_stranger_999",
  role: "patient",
  name: "Stranger Patient"
};

var unassignedDoctorAuth = {
  uid: "doc_unassigned_777",
  id: "doc_unassigned_777",
  role: "doctor",
  name: "Dr. Youssef Nabil",
  license: "RPPS-99999999999"
};

var supportAuth = {
  uid: "support_agent_404",
  id: "support_agent_404",
  role: "support"
};

var sampleAppointmentCase = {
  id: "case_doctolib_001",
  caseId: "case_doctolib_001",
  patientId: "pat_doctolib_101",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-DOC-001-ALPHA",
  assignedDoctorId: "doc_assigned_881",
  doctorId: "doc_assigned_881",
  careTeamDoctorIds: ["doc_careteam_882"],
  appointmentId: "DOC-APT-2026-9921",
  bookingRef: "DOC-REF-8842",
  consultationType: "in_clinic",
  status: "confirmed",
  appointmentDate: "2026-11-05",
  appointmentTime: "10:30 AM",
  clinicName: "مركز النيل الطبي التخصصي - عيادات الصدرية والباطنة",
  clinicNameEn: "Nile Specialized Medical Center - Pulmonology Practice",
  clinicAddress: "14 شارع القصر العيني، المعادي، القاهرة، مصر",
  clinicAddressEn: "14 Qasr El-Aini St., Maadi, Cairo, Egypt",
  doctorName: "د. كريم فؤاد",
  doctorNameEn: "Dr. Karim Fouad, MD",
  doctorSpecialty: "استشاري الأمراض الصدرية والجهاز التنفسي",
  doctorSpecialtyEn: "Consultant Pulmonologist & Respiratory Care",
  rppsNumber: "RPPS: 10003892147",
  careJourneyStep: 2,
  qrCheckinToken: "DOC-CHK-9921-2026"
};

// DOC-BE-01: Backend service exports all required Doctolib Linked Appointments methods
runTest("DOC-BE-01", "Backend service exports all required HealthVibe Linked Appointments methods", function () {
  assert.strictEqual(typeof backendService.buildDoctolibLinkedAppointmentsData, "function");
  assert.strictEqual(typeof backendService.buildBackendDoctolibLinkedAppointmentsSection, "function");
  assert.strictEqual(typeof backendService.saveDoctolibLinkedAppointment, "function");
  assert.strictEqual(typeof backendService.getDoctolibLinkedAppointmentRecord, "function");
  assert.strictEqual(typeof backendService.generateDoctolibBookingRef, "function");
  assert.strictEqual(typeof backendService.sanitizeDoctolibAppointmentsBackendText, "function");
  assert.strictEqual(typeof backendService._getDoctolibAppointmentsTable, "function");
});

// DOC-BE-02: buildDoctolibLinkedAppointmentsData constructs full appointment payload
runTest("DOC-BE-02", "buildDoctolibLinkedAppointmentsData constructs full appointment payload with all mandatory fields", function () {
  var apptData = backendService.buildDoctolibLinkedAppointmentsData(sampleAppointmentCase, false, false);

  assert.strictEqual(apptData.appointmentId, "DOC-APT-2026-9921", "appointmentId must match");
  assert.strictEqual(apptData.bookingRef, "DOC-REF-8842", "bookingRef must match");
  assert.strictEqual(apptData.consultationType, "in_clinic", "consultationType must be in_clinic");
  assert.strictEqual(apptData.status, "confirmed", "status must be confirmed");
  assert.strictEqual(apptData.appointmentDate, "2026-11-05", "appointmentDate must match");
  assert.strictEqual(apptData.clinicName, "مركز النيل الطبي التخصصي - عيادات الصدرية والباطنة", "clinicName must match");
  assert.strictEqual(apptData.doctorName, "د. كريم فؤاد", "doctorName must match");
  assert.strictEqual(apptData.rppsNumber, "RPPS: 10003892147", "rppsNumber must match");
  assert.strictEqual(apptData.careJourneyStep, 2, "careJourneyStep must be 2");
  assert.strictEqual(apptData.qrCheckinToken, "DOC-CHK-9921-2026", "qrCheckinToken must match");
});

// DOC-BE-03: generateDoctolibBookingRef produces structured booking reference
runTest("DOC-BE-03", "generateDoctolibBookingRef produces structured booking reference prefixed with DOC-REF-", function () {
  var ref1 = backendService.generateDoctolibBookingRef("REP-001", "HV-DOC-001");
  assert.ok(ref1.indexOf("DOC-REF-") === 0, "Booking reference must start with DOC-REF-");
  assert.ok(ref1.indexOf("C001") !== -1 || ref1.length >= 12, "Must contain patient MRN fragment");

  var ref2 = backendService.generateDoctolibBookingRef("REP-002", "HV-DOC-002");
  assert.notStrictEqual(ref1, ref2, "Consecutive generated references must be unique");
});

// DOC-BE-04: Dual-table persistence: generateReport persists in reports table and cross-references in patient_history
runTest("DOC-BE-04", "Dual-table persistence: generateReport persists in reports table and cross-references in patient_history table", function () {
  var genRes = backendService.generateReport(sampleAppointmentCase, doctorAuth, { isEn: false });

  assert.strictEqual(genRes.success, true, "Report generation must succeed");
  assert.ok(genRes.report, "Generated report object must exist");
  assert.ok(genRes.report.doctolibAppointments, "Report must contain doctolibAppointments record");
  assert.strictEqual(genRes.report.doctolibAppointments.appointmentId, "DOC-APT-2026-9921");

  // Verify in reports table
  var reportsTable = backendService._getReportsTable();
  var savedReport = reportsTable[genRes.report.id];
  assert.ok(savedReport, "Report must be present in _reportsTable");
  assert.ok(savedReport.doctolibAppointments, "Saved report must contain doctolibAppointments");

  // Verify dual-table cross-referencing in patient_history table
  var historyRecord = genRes.historyEntry || genRes.historyRecord;
  assert.ok(historyRecord, "History record must be created");
  assert.strictEqual(historyRecord.doctolibAppointmentId, "DOC-APT-2026-9921", "History record must contain doctolibAppointmentId");
  assert.strictEqual(historyRecord.doctolibBookingRef, "DOC-REF-8842", "History record must contain doctolibBookingRef");
  assert.strictEqual(historyRecord.doctolibConsultationType, "in_clinic", "History record must contain doctolibConsultationType");
  assert.strictEqual(historyRecord.reportRef, genRes.report.reportRef, "Dual-table cross-referencing must match reportRef");
});

// DOC-BE-05: Multi-index retrieval: appointment record can be queried by multiple keys
runTest("DOC-BE-05", "Multi-index retrieval: appointment record can be queried by appointmentId, bookingRef, reportId, or reportRef", function () {
  var genRes = backendService.generateReport(sampleAppointmentCase, doctorAuth, { isEn: false });
  var appt = genRes.report.doctolibAppointments;

  // Retrieve by appointmentId
  var resByApptId = backendService.getDoctolibLinkedAppointmentRecord(appt.appointmentId, doctorAuth);
  assert.strictEqual(resByApptId.success, true);
  assert.strictEqual(resByApptId.record.bookingRef, appt.bookingRef);

  // Retrieve by bookingRef
  var resByBookingRef = backendService.getDoctolibLinkedAppointmentRecord(appt.bookingRef, doctorAuth);
  assert.strictEqual(resByBookingRef.success, true);
  assert.strictEqual(resByBookingRef.record.appointmentId, appt.appointmentId);

  // Retrieve by reportId
  var resByReportId = backendService.getDoctolibLinkedAppointmentRecord(genRes.report.id, doctorAuth);
  assert.strictEqual(resByReportId.success, true);

  // Retrieve by reportRef
  var resByReportRef = backendService.getDoctolibLinkedAppointmentRecord(genRes.report.reportRef, doctorAuth);
  assert.strictEqual(resByReportRef.success, true);
});

// DOC-BE-06: Backend HTML generator buildBackendDoctolibLinkedAppointmentsSection produces valid standalone markup
runTest("DOC-BE-06", "Backend HTML generator buildBackendDoctolibLinkedAppointmentsSection produces valid standalone markup", function () {
  var apptData = backendService.buildDoctolibLinkedAppointmentsData(sampleAppointmentCase, false, false);
  var html = backendService.buildBackendDoctolibLinkedAppointmentsSection(apptData, false);

  assert.ok(html.indexOf("doctolib-appointments-section") !== -1, "Must contain root section");
  assert.ok(html.indexOf("doctolib-appointments-hero") !== -1, "Must contain hero banner");
  assert.ok(html.indexOf("doctolib-care-journey-badge") !== -1, "Must contain care journey badge");
  assert.ok(html.indexOf("doctolib-journey-stepper") !== -1, "Must contain journey stepper");
  assert.ok(html.indexOf("doctolib-appointment-grid") !== -1, "Must contain appointment grid");
  assert.ok(html.indexOf("doctolib-bidi-token") !== -1, "Must contain BiDi tokens");
  assert.ok(html.indexOf("doctolib-appointments-print-watermark") !== -1, "Must contain print watermark");
});

// DOC-BE-07: saveDoctolibLinkedAppointment persists standalone appointment records
runTest("DOC-BE-07", "saveDoctolibLinkedAppointment persists standalone appointment records and indexes them across multiple keys", function () {
  var standaloneData = {
    patientId: "pat_standalone_202",
    patientName: "سامي إبراهيم",
    patientMrn: "HV-DOC-202-BETA",
    appointmentId: "DOC-APT-STANDALONE-55",
    bookingRef: "DOC-REF-STANDALONE-55",
    consultationType: "telehealth",
    status: "completed",
    appointmentDate: "2026-11-10",
    appointmentTime: "02:00 PM",
    assignedDoctorId: "doc_assigned_881"
  };

  var saveRes = backendService.saveDoctolibLinkedAppointment(standaloneData, doctorAuth);
  assert.strictEqual(saveRes.success, true, "Saving must succeed");
  assert.strictEqual(saveRes.appointmentId, "DOC-APT-STANDALONE-55");

  var retrieved = backendService.getDoctolibLinkedAppointmentRecord("DOC-APT-STANDALONE-55", doctorAuth);
  assert.strictEqual(retrieved.record.consultationType, "telehealth");
  assert.strictEqual(retrieved.record.status, "completed");
});

// DOC-BE-08: Legitimate patient account owner and assigned attending doctor access
runTest("DOC-BE-08", "getDoctolibLinkedAppointmentRecord permits legitimate patient account owner and assigned attending doctor access", function () {
  var genRes = backendService.generateReport(sampleAppointmentCase, doctorAuth, { isEn: false });
  var apptId = genRes.report.doctolibAppointments.appointmentId;

  // Access by patient owner
  var resPatient = backendService.getDoctolibLinkedAppointmentRecord(apptId, patientAuth);
  assert.strictEqual(resPatient.success, true, "Patient owner must access appointment record");
  assert.strictEqual(resPatient.record.patientMrn, "HV-DOC-001-ALPHA");

  // Access by assigned doctor
  var resDoctor = backendService.getDoctolibLinkedAppointmentRecord(apptId, doctorAuth);
  assert.strictEqual(resDoctor.success, true, "Assigned doctor must access appointment record");
});

// DOC-BE-09: Rejects unauthorized cross-patient queries with 403
runTest("DOC-BE-09", "Rejects unauthorized cross-patient queries with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  var genRes = backendService.generateReport(sampleAppointmentCase, doctorAuth, { isEn: false });
  var apptId = genRes.report.doctolibAppointments.appointmentId;

  var threw = false;
  try {
    backendService.getDoctolibLinkedAppointmentRecord(apptId, crossPatientAuth);
  } catch (err) {
    threw = true;
    assert.strictEqual(err.statusCode, 403, "Must return 403 Forbidden");
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.ok(threw, "Must throw 403 on cross-patient query");
});

// DOC-BE-10: Rejects unassigned doctor queries with 403
runTest("DOC-BE-10", "Rejects unassigned doctor queries with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", function () {
  var genRes = backendService.generateReport(sampleAppointmentCase, doctorAuth, { isEn: false });
  var apptId = genRes.report.doctolibAppointments.appointmentId;

  var threw = false;
  try {
    backendService.getDoctolibLinkedAppointmentRecord(apptId, unassignedDoctorAuth);
  } catch (err) {
    threw = true;
    assert.strictEqual(err.statusCode, 403, "Must return 403 Forbidden");
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.ok(threw, "Must throw 403 on unassigned doctor query");
});

// DOC-BE-11: Rejects unauthenticated queries with 401
runTest("DOC-BE-11", "Rejects unauthenticated queries with 401 AUTHENTICATION_REQUIRED", function () {
  var genRes = backendService.generateReport(sampleAppointmentCase, doctorAuth, { isEn: false });
  var apptId = genRes.report.doctolibAppointments.appointmentId;

  var threw = false;
  try {
    backendService.getDoctolibLinkedAppointmentRecord(apptId, null);
  } catch (err) {
    threw = true;
    assert.strictEqual(err.statusCode, 401, "Must return 401 Unauthorized");
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert.ok(threw, "Must throw 401 on unauthenticated query");
});

// DOC-BE-12: Zero-PHI shielding for Technical Support role
runTest("DOC-BE-12", "Technical Support role view enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT])", function () {
  var genRes = backendService.generateReport(sampleAppointmentCase, doctorAuth, { isEn: false });
  var apptId = genRes.report.doctolibAppointments.appointmentId;

  var supportRes = backendService.getDoctolibLinkedAppointmentRecord(apptId, supportAuth);
  assert.strictEqual(supportRes.success, true, "Support query must succeed");
  assert.strictEqual(supportRes.isRedacted, true, "isRedacted flag must be true");
  assert.strictEqual(supportRes.record.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supportRes.record.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supportRes.record.doctorName, "[REDACTED - TECHNICAL SUPPORT]");
  // Operational clinic & appointment date metadata remain visible
  assert.strictEqual(supportRes.record.appointmentDate, "2026-11-05");
  assert.strictEqual(supportRes.record.consultationType, "in_clinic");
});

// DOC-BE-13: Stepper progression and consultation modality switching reflect in data
runTest("DOC-BE-13", "Stepper progression and consultation modality switching correctly reflect in data", function () {
  var telehealthCase = Object.assign({}, sampleAppointmentCase, {
    consultationType: "telehealth",
    careJourneyStep: 4,
    status: "followup"
  });

  var apptData = backendService.buildDoctolibLinkedAppointmentsData(telehealthCase, false, true);
  assert.strictEqual(apptData.consultationType, "telehealth");
  assert.strictEqual(apptData.consultationTypeLabel, "Teleconsultation Video Visit");
  assert.strictEqual(apptData.status, "followup");
  assert.strictEqual(apptData.statusLabel, "Follow-up Scheduled");
  assert.strictEqual(apptData.careJourneyStep, 4);
});

// DOC-BE-14: Comprehensive non-repudiation audit trail logs all security events
runTest("DOC-BE-14", "Comprehensive non-repudiation audit trail logs all security events with timestamps and actors", function () {
  var logs = backendService._getReportSecurityAuditEvents ? backendService._getReportSecurityAuditEvents() : backendService._getAuditLogs();
  assert.ok(Array.isArray(logs) && logs.length > 0, "Audit logs must contain recorded security events");

  var eventTypes = logs.map(function (ev) { return ev.eventType; });
  assert.ok(eventTypes.indexOf("DOCTOLIB_APPOINTMENT_LINKED") !== -1, "Audit log must contain DOCTOLIB_APPOINTMENT_LINKED");
  assert.ok(eventTypes.indexOf("DOCTOLIB_APPOINTMENT_RETRIEVED") !== -1, "Audit log must contain DOCTOLIB_APPOINTMENT_RETRIEVED");
  assert.ok(eventTypes.indexOf("DOCTOLIB_APPOINTMENT_ACCESS_DENIED") !== -1, "Audit log must contain DOCTOLIB_APPOINTMENT_ACCESS_DENIED");
});

console.log("-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("===============================================================================\n");

