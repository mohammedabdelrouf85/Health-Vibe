/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #103: HealthTag™ Fast Emergency Health ID — Privacy & Access Control Tests
 *
 * Benchmark: HealthTag (Emergency Medical Pass / Fast Triage Pass Access Control)
 * Standards: HIPAA § 164.312, Zero-PHI Shielding, Paramedic Triage Protocol, Role-Based Access Isolation
 * Priority: P2 High Priority
 *
 * Focus:
 * 1.  HT-PAC-01: Legitimate patient account owner can view and retrieve their own Emergency Health ID.
 * 2.  HT-PAC-02: Assigned attending physician can view and retrieve patient's Emergency Health ID.
 * 3.  HT-PAC-03: Authorized Care Team physician can access patient's Emergency Health ID.
 * 4.  HT-PAC-04: Cross-patient access attempt is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 5.  HT-PAC-05: Unassigned doctor access attempt is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS.
 * 6.  HT-PAC-06: Unauthenticated request is strictly rejected with 401 AUTHENTICATION_REQUIRED.
 * 7.  HT-PAC-07: Unauthorized roles (guest, marketing, etc.) are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS.
 * 8.  HT-PAC-08: Technical Support role view enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) while preserving vital indicators.
 * 9.  HT-PAC-09: Emergency Health ID wallet pass download (downloadHealthTagEmergencyIdPass) succeeds for patient owner with digital signature.
 * 10. HT-PAC-10: Emergency Health ID wallet pass download succeeds for assigned attending doctor.
 * 11. HT-PAC-11: Emergency Health ID download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI.
 * 12. HT-PAC-12: Emergency Health ID download attempt by unauthorized cross-patient or unassigned doctor is rejected with 403.
 * 13. HT-PAC-13: Paramedic / First Responder emergency resuscitation triage token verification grants access to lifesaving data with audit logging.
 * 14. HT-PAC-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors.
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
console.log(" Suite #103: HealthVibe Fast Emergency ID — Privacy & Access Control Tests ");
console.log(" Benchmark: HealthVibe | Priority: P2 High Priority | Node v8.11.1");
console.log("===============================================================================\n");

// Setup Test Mock Data
var testCaseData = {
  id: "case_healthtag_emerg_001",
  caseId: "case_healthtag_emerg_001",
  patientId: "pat_healthtag_101",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-HT-101-ALPHA",
  bloodType: "O+",
  assignedDoctorId: "doc_assigned_881",
  doctorId: "doc_assigned_881",
  doctorUid: "doc_assigned_881",
  careTeamDoctorIds: ["doc_careteam_882"],
  primaryDoctorName: "د. كريم فؤاد (استشاري الأمراض الصدرية)",
  emergencyContactName: "أحمد المنشاوي (الزوج)",
  emergencyContactRelation: "الزوج / ولي الأمر القانوني",
  emergencyContactPhone: "+20 100 123 4567",
  allergies: [
    { name: "بنسلين (Penicillin - Anaphylaxis Risk)", severity: "CRITICAL" },
    { name: "سلفا (Sulfonamides)", severity: "HIGH" }
  ],
  chronicConditions: [
    "ربو شعبي حاد (Severe Bronchial Asthma)",
    "داء السكري النوع الأول (Type 1 Diabetes Mellitus)"
  ],
  criticalMedications: [
    "إنسولين جلارجين 20 وحدة تحت الجلد مساءً",
    "بوديزونيد/فورموتيرول 160/4.5 ميكروجرام مرتين يومياً"
  ]
};

// Auth Contexts
var authPatientOwner = { uid: "pat_healthtag_101", id: "pat_healthtag_101", role: "patient" };
var authPatientOther = { uid: "pat_stranger_999", id: "pat_stranger_999", role: "patient" };
var authAssignedDoc = { uid: "doc_assigned_881", id: "doc_assigned_881", role: "doctor", license: "DOC-881-MD", name: "Dr. Karim Fouad" };
var authCareTeamDoc = { uid: "doc_careteam_882", id: "doc_careteam_882", role: "doctor", license: "DOC-882-MD", name: "Dr. Salma Taha" };
var authUnassignedDoc = { uid: "doc_unassigned_777", id: "doc_unassigned_777", role: "doctor", license: "DOC-777-MD", name: "Dr. Youssef Nabil" };
var authSupport = { uid: "support_agent_404", id: "support_agent_404", role: "support" };
var authAdmin = { uid: "sys_admin_root", id: "sys_admin_root", role: "admin" };
var authParamedic = { uid: "paramedic_emt_55", id: "paramedic_emt_55", role: "paramedic", badge: "EMT-CAIRO-55" };
var authUnauthorizedRole = { uid: "guest_marketing_22", id: "guest_marketing_22", role: "guest" };

var generatedReport = backend.generateReport(testCaseData, authAssignedDoc);
var reportId = generatedReport.report.id;
var reportRef = generatedReport.report.reportRef;
var emergencyPass = generatedReport.report.healthtagEmergencyId;
var emergencyId = emergencyPass.emergencyId;
var triageToken = emergencyPass.triageToken;

// HT-PAC-01: Legitimate patient account owner can view and retrieve their own Emergency Health ID
runTest("HT-PAC-01", "Legitimate patient account owner can view and retrieve their own Emergency Health ID", function () {
  var res = backend.getHealthTagEmergencyIdRecord(emergencyId, authPatientOwner);
  assert.ok(res.success === true, "Query must succeed for owner");
  assert.strictEqual(res.record.patientId, "pat_healthtag_101", "Patient ID must match owner");
  assert.strictEqual(res.record.bloodType, "O+", "Blood type must be accessible to owner");
  assert.strictEqual(res.record.patientMrn, "HV-HT-101-ALPHA", "MRN must be accessible to owner");

  // Verify UI canAccess check
  var uiCheck = reportsUI.canAccessHealthTagEmergencyId(res.record, authPatientOwner, "OPEN");
  assert.strictEqual(uiCheck.allowed, true, "UI check must permit owner");
  assert.strictEqual(uiCheck.code, "PATIENT_OWNER_ACCESS");
});

// HT-PAC-02: Assigned attending physician can view and retrieve patient's Emergency Health ID
runTest("HT-PAC-02", "Assigned attending physician can view and retrieve patient's Emergency Health ID", function () {
  var res = backend.getHealthTagEmergencyIdRecord(emergencyId, authAssignedDoc);
  assert.ok(res.success === true, "Query must succeed for assigned doctor");
  assert.strictEqual(res.record.patientId, "pat_healthtag_101", "Patient ID must match");
  assert.strictEqual(res.record.bloodType, "O+", "Blood type must be accessible");

  var uiCheck = reportsUI.canAccessHealthTagEmergencyId(res.record, authAssignedDoc, "OPEN");
  assert.strictEqual(uiCheck.allowed, true, "UI check must permit assigned doctor");
  assert.strictEqual(uiCheck.code, "ASSIGNED_DOCTOR_ACCESS");
});

// HT-PAC-03: Authorized Care Team physician can access patient's Emergency Health ID
runTest("HT-PAC-03", "Authorized Care Team physician can access patient's Emergency Health ID", function () {
  var res = backend.getHealthTagEmergencyIdRecord(emergencyId, authCareTeamDoc);
  assert.ok(res.success === true, "Query must succeed for care team doctor");
  assert.strictEqual(res.record.patientId, "pat_healthtag_101", "Patient ID must match");

  var uiCheck = reportsUI.canAccessHealthTagEmergencyId(res.record, authCareTeamDoc, "OPEN");
  assert.strictEqual(uiCheck.allowed, true, "UI check must permit care team doctor");
});

// HT-PAC-04: Cross-patient access attempt is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
runTest("HT-PAC-04", "Cross-patient access attempt is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  var errorCaught = null;
  try {
    backend.getHealthTagEmergencyIdRecord(emergencyId, authPatientOther);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw authorization error");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403 Forbidden");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Code must indicate cross-patient boundary violation");

  var uiCheck = reportsUI.canAccessHealthTagEmergencyId(emergencyPass, authPatientOther, "OPEN");
  assert.strictEqual(uiCheck.allowed, false, "UI check must reject cross-patient");
  assert.strictEqual(uiCheck.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
});

// HT-PAC-05: Unassigned doctor access attempt is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS
runTest("HT-PAC-05", "Unassigned doctor access attempt is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", function () {
  var errorCaught = null;
  try {
    backend.getHealthTagEmergencyIdRecord(emergencyId, authUnassignedDoc);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw authorization error");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403 Forbidden");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", "Code must indicate unassigned doctor violation");

  var uiCheck = reportsUI.canAccessHealthTagEmergencyId(emergencyPass, authUnassignedDoc, "OPEN");
  assert.strictEqual(uiCheck.allowed, false, "UI check must reject unassigned doctor");
  assert.strictEqual(uiCheck.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
});

// HT-PAC-06: Unauthenticated request is strictly rejected with 401 AUTHENTICATION_REQUIRED
runTest("HT-PAC-06", "Unauthenticated request is strictly rejected with 401 AUTHENTICATION_REQUIRED", function () {
  var errorCaught = null;
  try {
    backend.getHealthTagEmergencyIdRecord(emergencyId, null);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw authentication error");
  assert.strictEqual(errorCaught.statusCode, 401, "Status code must be 401 Unauthorized");
  assert.strictEqual(errorCaught.code, "AUTHENTICATION_REQUIRED", "Code must indicate authentication required");

  var uiCheck = reportsUI.canAccessHealthTagEmergencyId(emergencyPass, null, "OPEN");
  assert.strictEqual(uiCheck.allowed, false, "UI check must reject unauthenticated");
  assert.strictEqual(uiCheck.code, "AUTHENTICATION_REQUIRED");
});

// HT-PAC-07: Unauthorized roles (guest, marketing, etc.) are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS
runTest("HT-PAC-07", "Unauthorized roles (guest, marketing, etc.) are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS", function () {
  var errorCaught = null;
  try {
    backend.getHealthTagEmergencyIdRecord(emergencyId, authUnauthorizedRole);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw role error");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403 Forbidden");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_ROLE_ACCESS", "Code must indicate role forbidden");

  var uiCheck = reportsUI.canAccessHealthTagEmergencyId(emergencyPass, authUnauthorizedRole, "OPEN");
  assert.strictEqual(uiCheck.allowed, false, "UI check must reject unauthorized role");
});

// HT-PAC-08: Technical Support role view enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) while preserving vital indicators
runTest("HT-PAC-08", "Technical Support role view enforces Zero-PHI masking while preserving vital indicators", function () {
  var res = backend.getHealthTagEmergencyIdRecord(emergencyId, authSupport);
  assert.ok(res.success === true, "Query must succeed for support with shielding");
  assert.strictEqual(res.isRedacted, true, "isRedacted flag must be true");
  assert.strictEqual(res.record.patientName, "[REDACTED - TECHNICAL SUPPORT]", "Patient name must be shielded");
  assert.strictEqual(res.record.patientMrn, "[REDACTED - TECHNICAL SUPPORT]", "Patient MRN must be shielded");
  assert.strictEqual(res.record.emergencyContactPhone, "[REDACTED - TECHNICAL SUPPORT]", "Contact phone must be shielded");
  assert.strictEqual(res.record.fastPassUrl, "#", "Fast pass URL must be shielded to prevent PHI query parameter leaks");
  // Vital indicators needed for system troubleshooting remain accessible
  assert.strictEqual(res.record.bloodType, "O+", "Blood type metadata remains for technical validation");

  var uiCheck = reportsUI.canAccessHealthTagEmergencyId(res.record, authSupport, "OPEN");
  assert.strictEqual(uiCheck.allowed, true, "UI permits support view");
  assert.strictEqual(uiCheck.isRedacted, true, "UI acknowledges redaction");
});

// HT-PAC-09: Emergency Health ID wallet pass download (downloadHealthTagEmergencyIdPass) succeeds for patient owner with digital signature
runTest("HT-PAC-09", "Emergency Health ID wallet pass download succeeds for patient owner with digital signature", function () {
  var downloadRes = backend.downloadHealthTagEmergencyIdPass(emergencyId, authPatientOwner);
  assert.ok(downloadRes.success === true, "Download must succeed for patient owner");
  assert.ok(downloadRes.downloadUrl.indexOf("emergency/pass/download") !== -1, "Download URL must point to secure pass endpoint");
  assert.ok(downloadRes.filename.indexOf(".pkpass") !== -1, "Filename must end with .pkpass extension");
  assert.strictEqual(downloadRes.mimeType, "application/vnd.apple.pkpass", "Mime type must be Apple Wallet PKPass standard");
  assert.ok(downloadRes.receipt.digitalSignature.indexOf("HEALTHTAG-PASS-SIG-") === 0, "Receipt must contain cryptographic signature");
  assert.strictEqual(downloadRes.receipt.downloadedBy, "pat_healthtag_101", "Downloaded by actor must match");
  assert.strictEqual(downloadRes.receipt.actorRole, "patient");

  // UI download button rendering check
  var btnHtml = reportsUI.renderHealthTagEmergencyIdDownloadButton(emergencyPass, authPatientOwner, { language: "ar" });
  assert.ok(btnHtml.indexOf("healthtag-emergency-download-btn active") !== -1, "Download button must be active for owner");
  assert.ok(btnHtml.indexOf("onclick=\"downloadHealthTagEmergencyIdPass(") !== -1, "Must contain onclick trigger");
});

// HT-PAC-10: Emergency Health ID wallet pass download succeeds for assigned attending doctor
runTest("HT-PAC-10", "Emergency Health ID wallet pass download succeeds for assigned attending doctor", function () {
  var downloadRes = backend.downloadHealthTagEmergencyIdPass(emergencyId, authAssignedDoc);
  assert.ok(downloadRes.success === true, "Download must succeed for assigned doctor");
  assert.strictEqual(downloadRes.receipt.downloadedBy, "doc_assigned_881", "Downloaded by actor must match doctor ID");
  assert.strictEqual(downloadRes.receipt.actorRole, "doctor");
  assert.ok(downloadRes.receipt.digitalSignature.length > 20, "Digital signature must be populated");

  var btnHtml = reportsUI.renderHealthTagEmergencyIdDownloadButton(emergencyPass, authAssignedDoc, { language: "en" });
  assert.ok(btnHtml.indexOf("healthtag-emergency-download-btn active") !== -1, "Download button must be active for doctor");
  assert.ok(btnHtml.indexOf("Download Emergency Health ID Pass") !== -1, "English label must be displayed");
});

// HT-PAC-11: Emergency Health ID download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI
runTest("HT-PAC-11", "Emergency Health ID download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI", function () {
  var errorCaught = null;
  try {
    backend.downloadHealthTagEmergencyIdPass(emergencyId, authSupport);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw download authorization error for support");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_SUPPORT_DOWNLOAD_PHI", "Code must indicate support download restriction");

  // UI button check for support
  var btnHtml = reportsUI.renderHealthTagEmergencyIdDownloadButton(emergencyPass, authSupport, { language: "ar" });
  assert.ok(btnHtml.indexOf("disabled") !== -1, "Download button must be disabled for support");
  assert.ok(btnHtml.indexOf("Zero-PHI") !== -1, "Must show Zero-PHI restriction badge");
});

// HT-PAC-12: Emergency Health ID download attempt by unauthorized cross-patient or unassigned doctor is rejected with 403
runTest("HT-PAC-12", "Emergency Health ID download attempt by unauthorized cross-patient or unassigned doctor is rejected with 403", function () {
  // Cross-patient download attempt
  var errorPatient = null;
  try {
    backend.downloadHealthTagEmergencyIdPass(emergencyId, authPatientOther);
  } catch (err) {
    errorPatient = err;
  }
  assert.ok(errorPatient !== null, "Cross-patient download must fail");
  assert.strictEqual(errorPatient.statusCode, 403);
  assert.strictEqual(errorPatient.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");

  // Unassigned doctor download attempt
  var errorDoc = null;
  try {
    backend.downloadHealthTagEmergencyIdPass(emergencyId, authUnassignedDoc);
  } catch (err) {
    errorDoc = err;
  }
  assert.ok(errorDoc !== null, "Unassigned doctor download must fail");
  assert.strictEqual(errorDoc.statusCode, 403);
  assert.strictEqual(errorDoc.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");

  // UI button check for unassigned doctor
  var btnHtmlDoc = reportsUI.renderHealthTagEmergencyIdDownloadButton(emergencyPass, authUnassignedDoc, { language: "ar" });
  assert.ok(btnHtmlDoc.indexOf("disabled") !== -1, "Download button must be disabled for unassigned doctor");
});

// HT-PAC-13: Paramedic / First Responder emergency resuscitation triage token verification grants access to lifesaving data with audit logging
runTest("HT-PAC-13", "Paramedic / First Responder emergency resuscitation triage token verification grants access to lifesaving data with audit logging", function () {
  var verifyRes = backend.verifyHealthTagTriageToken(triageToken, authParamedic);
  assert.ok(verifyRes.success === true, "Token verification must succeed for paramedic");
  assert.strictEqual(verifyRes.verified, true, "Must be verified");
  assert.strictEqual(verifyRes.bloodType, "O+", "Paramedic receives immediate blood type confirmation");
  assert.ok(Array.isArray(verifyRes.criticalAllergies), "Critical allergies list provided for resuscitation safety");
  assert.ok(verifyRes.criticalAllergies.length >= 2, "Penicillin and Sulfa allergy warnings present");
  assert.strictEqual(verifyRes.emergencyContactPhone, "+20 100 123 4567", "Emergency family contact available to first responder");

  // Verify invalid token throws 404
  var invalidError = null;
  try {
    backend.verifyHealthTagTriageToken("HT-TRIAGE-INVALID-FAKE-TOKEN-999", authParamedic);
  } catch (err) {
    invalidError = err;
  }
  assert.ok(invalidError !== null, "Invalid token must throw error");
  assert.strictEqual(invalidError.statusCode, 404);
  assert.strictEqual(invalidError.code, "INVALID_TRIAGE_TOKEN");
});

// HT-PAC-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors
runTest("HT-PAC-14", "Comprehensive non-repudiation audit trail logs all security events with timestamps and actors", function () {
  var auditEvents = backend._getReportSecurityAuditEvents ? backend._getReportSecurityAuditEvents() : backend.getReportSecurityAuditEvents();
  assert.ok(Array.isArray(auditEvents), "Audit events must be an array");
  assert.ok(auditEvents.length >= 5, "Must contain multiple audit events logged during this suite run");

  var eventTypes = auditEvents.map(function (ev) { return ev.eventType; });

  assert.ok(eventTypes.indexOf("HEALTHTAG_EMERGENCY_ID_RETRIEVED") !== -1, "Audit log must contain HEALTHTAG_EMERGENCY_ID_RETRIEVED");
  assert.ok(eventTypes.indexOf("HEALTHTAG_EMERGENCY_ACCESS_DENIED") !== -1, "Audit log must contain HEALTHTAG_EMERGENCY_ACCESS_DENIED");
  assert.ok(eventTypes.indexOf("HEALTHTAG_EMERGENCY_PASS_DOWNLOADED") !== -1, "Audit log must contain HEALTHTAG_EMERGENCY_PASS_DOWNLOADED");
  assert.ok(eventTypes.indexOf("HEALTHTAG_EMERGENCY_DOWNLOAD_DENIED") !== -1, "Audit log must contain HEALTHTAG_EMERGENCY_DOWNLOAD_DENIED");
  assert.ok(eventTypes.indexOf("HEALTHTAG_TRIAGE_TOKEN_VERIFIED") !== -1, "Audit log must contain HEALTHTAG_TRIAGE_TOKEN_VERIFIED");

  // Check specific deny event fields
  var deniedEvents = auditEvents.filter(function (ev) { return ev.eventType === "HEALTHTAG_EMERGENCY_ACCESS_DENIED"; });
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
