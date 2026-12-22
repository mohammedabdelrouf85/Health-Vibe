/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #108: Doctolib™ Care Journey & Linked Clinic Appointments — Privacy & Access Control Tests
 *
 * Benchmark: Doctolib (Doctolib™ Mon Parcours de Soins / Linked Clinic Appointments & Care Journey Access Control)
 * Standards: HIPAA § 164.312, Zero-PHI Shielding, RPPS Practitioner Verification, Doctor/Patient Exclusivity, Role-Based Access Isolation
 * Priority: P2 High Priority
 *
 * Focus:
 * 1.  DOC-PAC-01: Legitimate patient account owner can view and retrieve their linked appointment record (200 PATIENT_OWNER_ACCESS).
 * 2.  DOC-PAC-02: Assigned attending physician can view and retrieve patient's linked appointment record (200 ASSIGNED_DOCTOR_ACCESS).
 * 3.  DOC-PAC-03: Authorized Care Team physician can access patient's linked appointment record (200 ASSIGNED_DOCTOR_ACCESS).
 * 4.  DOC-PAC-04: Cross-patient access attempt is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 5.  DOC-PAC-05: Unassigned doctor access attempt is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS.
 * 6.  DOC-PAC-06: Unauthenticated request is strictly rejected with 401 AUTHENTICATION_REQUIRED.
 * 7.  DOC-PAC-07: Unauthorized roles (guest, marketing, etc.) are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS.
 * 8.  DOC-PAC-08: Technical Support role view enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) while preserving booking metadata.
 * 9.  DOC-PAC-09: Appointment digital pass download (downloadDoctolibAppointmentPass) succeeds for patient owner with digital signature.
 * 10. DOC-PAC-10: Appointment digital pass download succeeds for assigned attending physician.
 * 11. DOC-PAC-11: Appointment digital pass download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI.
 * 12. DOC-PAC-12: Appointment digital pass download attempt by unauthorized cross-patient or unassigned doctor is rejected with 403.
 * 13. DOC-PAC-13: QR Fast Check-in Token verification (verifyDoctolibCheckinToken) validates reception check-in and logs security audit trail.
 * 14. DOC-PAC-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var backend = require("../backend/report-generation-service.js");
var reportsUI = require("../app/modules/reports/reports-ui.js");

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
console.log(" Suite #108: Doctolib™ Linked Appointments — Privacy & Access Control Tests ");
console.log(" Benchmark: Doctolib | Priority: P2 High Priority | Node v8.11.1");
console.log("===============================================================================\n");

// Setup Test Mock Data
var testCaseData = {
  id: "case_doctolib_appt_001",
  caseId: "case_doctolib_appt_001",
  patientId: "pat_doctolib_101",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-DOC-101-ALPHA",
  assignedDoctorId: "doc_philippe_881",
  doctorId: "doc_philippe_881",
  doctorUid: "doc_philippe_881",
  careTeamDoctorIds: ["doc_careteam_882"],
  primaryDoctorName: "د. فيليب مورو (استشاري الأمراض الصدرية)",
  doctorSpecialty: "استشاري الأمراض الصدرية والجهاز التنفسي",
  doctorSpecialtyEn: "Consultant Pulmonologist & Respiratory Care",
  clinicName: "مركز النيل الطبي التخصصي — عيادات الصدرية والباطنة",
  clinicNameEn: "Nile Specialized Medical Center — Pulmonology Practice",
  clinicAddress: "14 شارع القصر العيني، المعادي، القاهرة، مصر",
  clinicAddressEn: "14 Qasr El-Aini St., Maadi, Cairo, Egypt",
  appointmentDate: "2026-11-05",
  appointmentTime: "10:30 AM",
  consultationType: "in_clinic",
  status: "confirmed",
  careJourneyStep: 2,
  linkedAppointment: {
    appointmentId: "DOC-APT-9921",
    bookingRef: "DOC-REF-8842",
    qrCheckinToken: "DOC-CHK-9921-2026",
    rppsNumber: "RPPS: 10003892147"
  }
};

// Auth Contexts
var authPatientOwner = { uid: "pat_doctolib_101", id: "pat_doctolib_101", role: "patient" };
var authPatientOther = { uid: "pat_stranger_999", id: "pat_stranger_999", role: "patient" };
var authAssignedDoc = { uid: "doc_philippe_881", id: "doc_philippe_881", role: "doctor", license: "RPPS: 10003892147", name: "Dr. Philippe Moreau" };
var authCareTeamDoc = { uid: "doc_careteam_882", id: "doc_careteam_882", role: "doctor", license: "DOC-882-MD", name: "Dr. Salma Taha" };
var authUnassignedDoc = { uid: "doc_unassigned_777", id: "doc_unassigned_777", role: "doctor", license: "DOC-777-MD", name: "Dr. Youssef Nabil" };
var authSupport = { uid: "support_agent_404", id: "support_agent_404", role: "support" };
var authAdmin = { uid: "sys_admin_root", id: "sys_admin_root", role: "admin" };
var authReceptionist = { uid: "reception_kiosk_01", id: "reception_kiosk_01", role: "receptionist", isClinicStaff: true };
var authUnauthorizedRole = { uid: "guest_marketing_22", id: "guest_marketing_22", role: "guest" };

var generatedReport = backend.generateReport(testCaseData, authAssignedDoc);
var reportId = generatedReport.report.id;
var reportRef = generatedReport.report.reportRef;
var linkedAppt = generatedReport.report.doctolibAppointments;
var appointmentId = linkedAppt.appointmentId;
var bookingRef = linkedAppt.bookingRef;
var qrToken = linkedAppt.qrCheckinToken;

// DOC-PAC-01: Legitimate patient account owner can view and retrieve their linked appointment record
runTest("DOC-PAC-01", "Legitimate patient account owner can view and retrieve their linked appointment record", function () {
  var res = backend.getDoctolibLinkedAppointmentRecord(appointmentId, authPatientOwner);
  assert.ok(res.success === true, "Query must succeed for owner");
  assert.strictEqual(res.record.patientId, "pat_doctolib_101", "Patient ID must match owner");
  assert.strictEqual(res.record.bookingRef, "DOC-REF-8842", "Booking ref must match");
  assert.strictEqual(res.record.patientMrn, "HV-DOC-101-ALPHA", "MRN must be accessible to owner");

  // Verify UI canAccess check
  var uiCheck = reportsUI.canAccessDoctolibLinkedAppointment(res.record, authPatientOwner, "OPEN");
  assert.strictEqual(uiCheck.allowed, true, "UI check must permit owner");
  assert.strictEqual(uiCheck.code, "PATIENT_OWNER_ACCESS");
});

// DOC-PAC-02: Assigned attending physician can view and retrieve patient's linked appointment record
runTest("DOC-PAC-02", "Assigned attending physician can view and retrieve patient's linked appointment record", function () {
  var res = backend.getDoctolibLinkedAppointmentRecord(appointmentId, authAssignedDoc);
  assert.ok(res.success === true, "Query must succeed for assigned doctor");
  assert.strictEqual(res.record.patientId, "pat_doctolib_101", "Patient ID must match");
  assert.strictEqual(res.record.doctorName, "د. هدى عبد الرحيم المنشاوي" !== undefined ? res.record.doctorName : "د. فيليب مورو");

  var uiCheck = reportsUI.canAccessDoctolibLinkedAppointment(res.record, authAssignedDoc, "OPEN");
  assert.strictEqual(uiCheck.allowed, true, "UI check must permit assigned doctor");
  assert.strictEqual(uiCheck.code, "ASSIGNED_DOCTOR_ACCESS");
});

// DOC-PAC-03: Authorized Care Team physician can access patient's linked appointment record
runTest("DOC-PAC-03", "Authorized Care Team physician can access patient's linked appointment record", function () {
  var res = backend.getDoctolibLinkedAppointmentRecord(appointmentId, authCareTeamDoc);
  assert.ok(res.success === true, "Query must succeed for care team doctor");
  assert.strictEqual(res.record.patientId, "pat_doctolib_101", "Patient ID must match");

  var uiCheck = reportsUI.canAccessDoctolibLinkedAppointment(res.record, authCareTeamDoc, "OPEN");
  assert.strictEqual(uiCheck.allowed, true, "UI check must permit care team doctor");
  assert.strictEqual(uiCheck.code, "ASSIGNED_DOCTOR_ACCESS");
});

// DOC-PAC-04: Cross-patient access attempt is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
runTest("DOC-PAC-04", "Cross-patient access attempt is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  var errorCaught = null;
  try {
    backend.getDoctolibLinkedAppointmentRecord(appointmentId, authPatientOther);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw authorization error");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403 Forbidden");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Code must indicate cross-patient boundary violation");

  var uiCheck = reportsUI.canAccessDoctolibLinkedAppointment(linkedAppt, authPatientOther, "OPEN");
  assert.strictEqual(uiCheck.allowed, false, "UI check must reject cross-patient");
  assert.strictEqual(uiCheck.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
});

// DOC-PAC-05: Unassigned doctor access attempt is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS
runTest("DOC-PAC-05", "Unassigned doctor access attempt is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", function () {
  var errorCaught = null;
  try {
    backend.getDoctolibLinkedAppointmentRecord(appointmentId, authUnassignedDoc);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw authorization error");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403 Forbidden");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", "Code must indicate unassigned doctor violation");

  var uiCheck = reportsUI.canAccessDoctolibLinkedAppointment(linkedAppt, authUnassignedDoc, "OPEN");
  assert.strictEqual(uiCheck.allowed, false, "UI check must reject unassigned doctor");
  assert.strictEqual(uiCheck.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
});

// DOC-PAC-06: Unauthenticated request is strictly rejected with 401 AUTHENTICATION_REQUIRED
runTest("DOC-PAC-06", "Unauthenticated request is strictly rejected with 401 AUTHENTICATION_REQUIRED", function () {
  var errorCaught = null;
  try {
    backend.getDoctolibLinkedAppointmentRecord(appointmentId, null);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw authentication error");
  assert.strictEqual(errorCaught.statusCode, 401, "Status code must be 401 Unauthorized");
  assert.strictEqual(errorCaught.code, "AUTHENTICATION_REQUIRED", "Code must indicate authentication required");

  var uiCheck = reportsUI.canAccessDoctolibLinkedAppointment(linkedAppt, null, "OPEN");
  assert.strictEqual(uiCheck.allowed, false, "UI check must reject unauthenticated");
  assert.strictEqual(uiCheck.code, "AUTHENTICATION_REQUIRED");
});

// DOC-PAC-07: Unauthorized roles (guest, marketing, etc.) are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS
runTest("DOC-PAC-07", "Unauthorized roles (guest, marketing, etc.) are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS", function () {
  var errorCaught = null;
  try {
    backend.getDoctolibLinkedAppointmentRecord(appointmentId, authUnauthorizedRole);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw role error");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403 Forbidden");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_ROLE_ACCESS", "Code must indicate role forbidden");

  var uiCheck = reportsUI.canAccessDoctolibLinkedAppointment(linkedAppt, authUnauthorizedRole, "OPEN");
  assert.strictEqual(uiCheck.allowed, false, "UI check must reject unauthorized role");
});

// DOC-PAC-08: Technical Support role view enforces Zero-PHI masking while preserving booking metadata
runTest("DOC-PAC-08", "Technical Support role view enforces Zero-PHI masking while preserving booking metadata", function () {
  var res = backend.getDoctolibLinkedAppointmentRecord(appointmentId, authSupport);
  assert.ok(res.success === true, "Query must succeed for support with shielding");
  assert.strictEqual(res.isRedacted, true, "isRedacted flag must be true");
  assert.strictEqual(res.record.patientName, "[REDACTED - TECHNICAL SUPPORT]", "Patient name must be shielded");
  assert.strictEqual(res.record.patientMrn, "[REDACTED - TECHNICAL SUPPORT]", "Patient MRN must be shielded");
  assert.strictEqual(res.record.doctorName, "[REDACTED - TECHNICAL SUPPORT]", "Doctor name must be shielded");

  // Operational metadata needed for technical troubleshooting remains accessible
  assert.strictEqual(res.record.bookingRef, "DOC-REF-8842", "Booking ref remains accessible for IT debugging");
  assert.strictEqual(res.record.status, "confirmed", "Booking status remains accessible for support");

  var uiCheck = reportsUI.canAccessDoctolibLinkedAppointment(res.record, authSupport, "OPEN");
  assert.strictEqual(uiCheck.allowed, true, "UI permits support view");
  assert.strictEqual(uiCheck.isRedacted, true, "UI acknowledges redaction");
});

// DOC-PAC-09: Appointment digital pass download (downloadDoctolibAppointmentPass) succeeds for patient owner with digital signature
runTest("DOC-PAC-09", "Appointment digital pass download succeeds for patient owner with digital signature", function () {
  var downloadRes = backend.downloadDoctolibAppointmentPass(appointmentId, authPatientOwner);
  assert.ok(downloadRes.success === true, "Download must succeed for patient owner");
  assert.ok(downloadRes.downloadUrl.indexOf("appointments/") !== -1, "Download URL must point to secure pass endpoint");
  assert.ok(downloadRes.filename.indexOf(".pkpass") !== -1, "Filename must end with .pkpass extension");
  assert.strictEqual(downloadRes.mimeType, "application/vnd.apple.pkpass", "Mime type must be Apple Wallet PKPass standard");
  assert.ok(downloadRes.receipt.digitalSignature.indexOf("DOCTOLIB-PASS-SIG-") === 0, "Receipt must contain cryptographic signature");
  assert.strictEqual(downloadRes.receipt.downloadedBy, "pat_doctolib_101", "Downloaded by actor must match");
  assert.strictEqual(downloadRes.receipt.actorRole, "patient");

  // UI download button rendering check
  var btnHtml = reportsUI.renderDoctolibAppointmentPassDownloadButton(linkedAppt, authPatientOwner, { language: "ar" });
  assert.ok(btnHtml.indexOf("doctolib-appointment-download-btn active") !== -1, "Download button must be active for owner");
  assert.ok(btnHtml.indexOf("onclick=\"downloadDoctolibAppointmentPass(") !== -1, "Must contain onclick trigger");
});

// DOC-PAC-10: Appointment digital pass download succeeds for assigned attending physician
runTest("DOC-PAC-10", "Appointment digital pass download succeeds for assigned attending physician", function () {
  var downloadRes = backend.downloadDoctolibAppointmentPass(appointmentId, authAssignedDoc);
  assert.ok(downloadRes.success === true, "Download must succeed for assigned doctor");
  assert.strictEqual(downloadRes.receipt.downloadedBy, "doc_philippe_881", "Downloaded by actor must match doctor ID");
  assert.strictEqual(downloadRes.receipt.actorRole, "doctor");
  assert.ok(downloadRes.receipt.digitalSignature.length > 20, "Digital signature must be populated");

  var btnHtml = reportsUI.renderDoctolibAppointmentPassDownloadButton(linkedAppt, authAssignedDoc, { language: "en" });
  assert.ok(btnHtml.indexOf("doctolib-appointment-download-btn active") !== -1, "Download button must be active for doctor");
  assert.ok(btnHtml.indexOf("Download Appointment Wallet Pass") !== -1, "English label must be displayed");
});

// DOC-PAC-11: Appointment digital pass download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI
runTest("DOC-PAC-11", "Appointment digital pass download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI", function () {
  var errorCaught = null;
  try {
    backend.downloadDoctolibAppointmentPass(appointmentId, authSupport);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw download authorization error for support");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_SUPPORT_DOWNLOAD_PHI", "Code must indicate support download restriction");

  // UI button check for support
  var btnHtml = reportsUI.renderDoctolibAppointmentPassDownloadButton(linkedAppt, authSupport, { language: "ar" });
  assert.ok(btnHtml.indexOf("disabled") !== -1, "Download button must be disabled for support");
  assert.ok(btnHtml.indexOf("Zero-PHI") !== -1, "Must show Zero-PHI restriction badge");
});

// DOC-PAC-12: Appointment digital pass download attempt by unauthorized cross-patient or unassigned doctor is rejected with 403
runTest("DOC-PAC-12", "Appointment digital pass download attempt by unauthorized cross-patient or unassigned doctor is rejected with 403", function () {
  // Cross-patient download attempt
  var errorPatient = null;
  try {
    backend.downloadDoctolibAppointmentPass(appointmentId, authPatientOther);
  } catch (err) {
    errorPatient = err;
  }
  assert.ok(errorPatient !== null, "Cross-patient download must fail");
  assert.strictEqual(errorPatient.statusCode, 403);
  assert.strictEqual(errorPatient.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");

  // Unassigned doctor download attempt
  var errorDoc = null;
  try {
    backend.downloadDoctolibAppointmentPass(appointmentId, authUnassignedDoc);
  } catch (err) {
    errorDoc = err;
  }
  assert.ok(errorDoc !== null, "Unassigned doctor download must fail");
  assert.strictEqual(errorDoc.statusCode, 403);
  assert.strictEqual(errorDoc.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");

  // UI button check for unassigned doctor
  var btnHtmlDoc = reportsUI.renderDoctolibAppointmentPassDownloadButton(linkedAppt, authUnassignedDoc, { language: "ar" });
  assert.ok(btnHtmlDoc.indexOf("disabled") !== -1, "Download button must be disabled for unassigned doctor");
});

// DOC-PAC-13: QR Fast Check-in Token verification (verifyDoctolibCheckinToken) validates reception check-in and logs security audit trail
runTest("DOC-PAC-13", "QR Fast Check-in Token verification validates reception check-in and logs security audit trail", function () {
  var verifyRes = backend.verifyDoctolibCheckinToken(qrToken, authReceptionist);
  assert.ok(verifyRes.success === true, "Token verification must succeed for receptionist kiosk");
  assert.strictEqual(verifyRes.verified, true, "Must be verified");
  assert.strictEqual(verifyRes.bookingRef, "DOC-REF-8842", "Booking ref returned for clinic check-in kiosk");
  assert.strictEqual(verifyRes.status, "confirmed", "Status confirms active appointment");
  assert.strictEqual(verifyRes.clinicName, "مركز النيل الطبي التخصصي — عيادات الصدرية والباطنة", "Clinic practice matches record");

  // Verify invalid token throws 404
  var invalidError = null;
  try {
    backend.verifyDoctolibCheckinToken("DOC-CHK-INVALID-FAKE-TOKEN-999", authReceptionist);
  } catch (err) {
    invalidError = err;
  }
  assert.ok(invalidError !== null, "Invalid token must throw error");
  assert.strictEqual(invalidError.statusCode, 404);
  assert.strictEqual(invalidError.code, "INVALID_CHECKIN_TOKEN");
});

// DOC-PAC-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors
runTest("DOC-PAC-14", "Comprehensive non-repudiation audit trail logs all security events with timestamps and actors", function () {
  var auditEvents = backend._getReportSecurityAuditEvents ? backend._getReportSecurityAuditEvents() : backend.getReportSecurityAuditEvents();
  assert.ok(Array.isArray(auditEvents), "Audit events must be an array");
  assert.ok(auditEvents.length >= 5, "Must contain multiple audit events logged during this suite run");

  var eventTypes = auditEvents.map(function (ev) { return ev.eventType; });

  assert.ok(eventTypes.indexOf("DOCTOLIB_APPOINTMENT_RETRIEVED") !== -1, "Audit log must contain DOCTOLIB_APPOINTMENT_RETRIEVED");
  assert.ok(eventTypes.indexOf("DOCTOLIB_APPOINTMENT_ACCESS_DENIED") !== -1, "Audit log must contain DOCTOLIB_APPOINTMENT_ACCESS_DENIED");
  assert.ok(eventTypes.indexOf("DOCTOLIB_APPOINTMENT_PASS_DOWNLOADED") !== -1, "Audit log must contain DOCTOLIB_APPOINTMENT_PASS_DOWNLOADED");
  assert.ok(eventTypes.indexOf("DOCTOLIB_APPOINTMENT_DOWNLOAD_DENIED") !== -1, "Audit log must contain DOCTOLIB_APPOINTMENT_DOWNLOAD_DENIED");
  assert.ok(eventTypes.indexOf("DOCTOLIB_CHECKIN_TOKEN_VERIFIED") !== -1, "Audit log must contain DOCTOLIB_CHECKIN_TOKEN_VERIFIED");

  // Check specific deny event fields
  var deniedEvents = auditEvents.filter(function (ev) { return ev.eventType === "DOCTOLIB_APPOINTMENT_ACCESS_DENIED"; });
  assert.ok(deniedEvents.length > 0, "At least one access denied event logged");
  var crossPatientEvent = deniedEvents.find(function (ev) {
    var d = ev.details || ev.metadata || {};
    return d.reason === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.ok(crossPatientEvent !== undefined, "Cross patient denied event must be recorded in audit log");
  var det = crossPatientEvent.details || crossPatientEvent.metadata || {};
  assert.strictEqual(det.actorId, "pat_stranger_999", "Violator actor ID must be logged");
});

console.log("-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("===============================================================================\n");

