/**
 * Test Suite #88: Kry™ Secure Clinical SMS Share — Privacy & Access Control
 * Benchmark: Kry (Livi — European Telehealth Standard, Zero-PHI / BankID / 2FA Multi-Factor Security)
 * Priority: P2 - High Priority | Backend / Security | Privacy & Access Control
 *
 * Verifies:
 * 1. Owning patient can open certified report containing Kry SMS share (200 OWNING_PATIENT_ACCESS)
 * 2. Owning patient can download certified report (200 OWNING_PATIENT_ACCESS)
 * 3. Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)
 * 4. Care team physician in careTeamDoctorIds can access and download report (200 ASSIGNED_DOCTOR_ACCESS)
 * 5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_CROSS_PATIENT_ACCESS)
 * 6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)
 * 7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 8. getPatientKrySmsShares strictly enforces access control (owning patient & assigned doctor allowed)
 * 9. savePatientKrySmsShare strictly enforces access control (stranger patient blocked with 403)
 * 10. verifyAndAccessKryShareToken strictly enforces that only owning patient or assigned doctor can access
 * 11. Technical support role triggers PHI shielding in API and UI rendering ([REDACTED - TECHNICAL SUPPORT])
 * 12. Security audit trail records access and download grant events
 * 13. Security audit trail records denial events
 * 14. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)
 */

var assert = require("assert");
var backendService = require("../backend/report-generation-service.js");

var totalTests = 14;
var testsPassed = 0;

console.log("===============================================================================");
console.log(" HealthVibe Official Secure SMS Share — Privacy & Access Control Test Suite");
console.log(" Benchmark: HealthVibe | Priority: P2 High Priority Backend Security Exclusivity");
console.log("===============================================================================\n");

function runTest(testName, fn) {
  try {
    fn();
    testsPassed++;
    console.log("  [PASS] " + testName);
  } catch (err) {
    console.error("  [FAIL] " + testName + " -> " + err.message);
  }
}

var owningPatient = {
  uid: "pat_kry_elin_774",
  id: "pat_kry_elin_774",
  role: "patient",
  name: "Elin Lindqvist",
  phone: "+46701234567",
  mrn: "KRY-MRN-77412"
};

var strangerPatient = {
  uid: "pat_stranger_lars_993",
  id: "pat_stranger_lars_993",
  role: "patient",
  name: "Lars Bergstrom",
  phone: "+46709876543",
  mrn: "KRY-MRN-99321"
};

var assignedDoctor = {
  uid: "doc_kry_lindberg_442",
  id: "doc_kry_lindberg_442",
  role: "doctor",
  name: "Dr. Henrik Lindberg, MD",
  specialty: "Specialist General Medicine & Family Practice"
};

var careTeamDoctor = {
  uid: "doc_care_member_astrid_225",
  id: "doc_care_member_astrid_225",
  role: "doctor",
  name: "Dr. Astrid Nilsson, MD",
  specialty: "Consultant Telehealth Physician"
};

var unassignedDoctor = {
  uid: "doc_unassigned_stranger_808",
  id: "doc_unassigned_stranger_808",
  role: "doctor",
  name: "Dr. Stranger Doctor, MD"
};

var supportUser = {
  uid: "supp_kry_agent_661",
  id: "supp_kry_agent_661",
  role: "support",
  name: "Technical Support Staff"
};

// Generate test report
var generatedReportResult = backendService.generateReport({
  id: "case_kry_privacy_01",
  patientId: owningPatient.id,
  patientName: owningPatient.name,
  patientMrn: owningPatient.mrn,
  recipientPhone: owningPatient.phone,
  assignedDoctorId: assignedDoctor.id,
  careTeamDoctorIds: [careTeamDoctor.id],
  summary: "Certified HealthVibe European telehealth clinical consultation and secure SMS notification dispatch"
}, assignedDoctor, { isEn: false });

var reportId = generatedReportResult.report.id;
var reportRef = generatedReportResult.report.reportRef;
var shareToken = generatedReportResult.report.krySmsShare.token;

// 1. Owning patient can open report
runTest("1. Owning patient can open certified report containing HealthVibe SMS share (200 OWNING_PATIENT_ACCESS)", function() {
  var res = backendService.openReport(reportId, owningPatient);
  assert(res && res.success, "Owning patient must successfully open report");
  assert(res.report, "Returned report must exist");
  assert.strictEqual(res.access.allowed, true);
  assert.strictEqual(res.access.code, "OWNING_PATIENT_ACCESS");
});

// 2. Owning patient can download report
runTest("2. Owning patient can download certified report (200 OWNING_PATIENT_ACCESS)", function() {
  var res = backendService.downloadReport(reportRef, owningPatient, { format: "html" });
  assert(res && res.success, "Owning patient must successfully download report");
  assert(res.payload, "Download payload must exist");
  assert.ok(res.payload.indexOf("kry-sms-section") !== -1, "Payload must contain kry-sms-section");
  assert.ok(res.payload.indexOf("KRY-MRN-77412") !== -1, "Payload must contain MRN");
});

// 3. Assigned doctor can open and download report
runTest("3. Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openRes = backendService.openReport(reportRef, assignedDoctor);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.code, "ASSIGNED_DOCTOR_ACCESS");

  var downRes = backendService.downloadReport(reportRef, assignedDoctor, { format: "html" });
  assert.strictEqual(downRes.success, true);
  assert.ok(downRes.payload, "Download payload must exist");
});

// 4. Care team physician can access report
runTest("4. Care team physician in careTeamDoctorIds can access and download report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openRes = backendService.openReport(reportRef, careTeamDoctor);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.code, "ASSIGNED_DOCTOR_ACCESS");

  var downRes = backendService.downloadReport(reportRef, careTeamDoctor, { format: "html" });
  assert.strictEqual(downRes.success, true);
  assert.ok(downRes.payload, "Download payload must exist");
});

// 5. Stranger patient is strictly blocked with 403
runTest("5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_CROSS_PATIENT_ACCESS)", function() {
  var blockedOpen = false;
  try {
    backendService.openReport(reportId, strangerPatient);
  } catch (err) {
    blockedOpen = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(blockedOpen, true, "Stranger patient must be blocked from opening report");

  var blockedDown = false;
  try {
    backendService.downloadReport(reportId, strangerPatient, { format: "html" });
  } catch (err) {
    blockedDown = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(blockedDown, true, "Stranger patient must be blocked from downloading report");
});

// 6. Unassigned doctor is strictly blocked with 403
runTest("6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)", function() {
  var blockedOpen = false;
  try {
    backendService.openReport(reportId, unassignedDoctor);
  } catch (err) {
    blockedOpen = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.strictEqual(blockedOpen, true, "Unassigned doctor must be blocked from opening report");

  var blockedDown = false;
  try {
    backendService.downloadReport(reportId, unassignedDoctor, { format: "html" });
  } catch (err) {
    blockedDown = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.strictEqual(blockedDown, true, "Unassigned doctor must be blocked from downloading report");
});

// 7. Unauthenticated request without credentials is rejected with 401
runTest("7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED", function() {
  var blockedOpen = false;
  try {
    backendService.openReport(reportId, null);
  } catch (err) {
    blockedOpen = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert.strictEqual(blockedOpen, true, "Unauthenticated open must be rejected with 401");

  var blockedDown = false;
  try {
    backendService.downloadReport(reportId, null, { format: "html" });
  } catch (err) {
    blockedDown = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert.strictEqual(blockedDown, true, "Unauthenticated download must be rejected with 401");
});

// 8. getPatientKrySmsShares enforces access control
runTest("8. getPatientKrySmsShares strictly enforces access control (owning patient & assigned doctor allowed)", function() {
  var allowedPatient = backendService.getPatientKrySmsShares(owningPatient.id, owningPatient);
  assert(allowedPatient && allowedPatient.shares.length > 0);

  var allowedDoctor = backendService.getPatientKrySmsShares(owningPatient.id, assignedDoctor);
  assert(allowedDoctor && allowedDoctor.shares.length > 0);

  var blockedStranger = false;
  try {
    backendService.getPatientKrySmsShares(owningPatient.id, strangerPatient);
  } catch (err) {
    blockedStranger = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(blockedStranger, true);
});

// 9. savePatientKrySmsShare enforces access control
runTest("9. savePatientKrySmsShare strictly enforces access control (stranger patient blocked with 403)", function() {
  var blockedStranger = false;
  try {
    backendService.savePatientKrySmsShare(owningPatient.id, {
      shareId: "KRY-HACK-01",
      token: "enc_hack_kry"
    }, strangerPatient);
  } catch (err) {
    blockedStranger = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(blockedStranger, true);
});

// 10. verifyAndAccessKryShareToken enforces exclusivity
runTest("10. verifyAndAccessKryShareToken strictly enforces that only owning patient or assigned doctor can access", function() {
  // Owning patient allowed
  var patientAccess = backendService.verifyAndAccessKryShareToken(shareToken, owningPatient);
  assert.strictEqual(patientAccess.allowed, true);
  assert.strictEqual(patientAccess.code, "TOKEN_VALID");

  // Assigned doctor allowed
  var doctorAccess = backendService.verifyAndAccessKryShareToken(shareToken, assignedDoctor, { assignedDoctorId: assignedDoctor.id });
  assert.strictEqual(doctorAccess.allowed, true);
  assert.strictEqual(doctorAccess.code, "TOKEN_VALID");

  // Stranger patient blocked
  var blockedStranger = false;
  try {
    backendService.verifyAndAccessKryShareToken(shareToken, strangerPatient);
  } catch (err) {
    blockedStranger = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(blockedStranger, true);

  // Unassigned doctor blocked
  var blockedDoc = false;
  try {
    backendService.verifyAndAccessKryShareToken(shareToken, unassignedDoctor);
  } catch (err) {
    blockedDoc = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.strictEqual(blockedDoc, true);
});

// 11. Technical support role PHI shielding
runTest("11. Technical support role triggers PHI shielding in API and UI rendering ([REDACTED - TECHNICAL SUPPORT])", function() {
  var supportAccess = backendService.openReport(reportRef, supportUser);
  assert.strictEqual(supportAccess.success, true);
  assert.strictEqual(supportAccess.access.allowed, true);
  assert.strictEqual(supportAccess.access.isRedacted, true);
  assert.strictEqual(supportAccess.access.actorRole, "support");

  var tokenRes = backendService.verifyAndAccessKryShareToken(shareToken, supportUser);
  assert.strictEqual(tokenRes.allowed, true);
  assert.strictEqual(tokenRes.isSupportRedacted, true);
  assert.strictEqual(tokenRes.downloadUrl, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(tokenRes.shortLink, "[REDACTED - TECHNICAL SUPPORT]");
});

// 12. Security audit trail records access & download grants
runTest("12. Security audit trail records access and download grant events", function() {
  var events = backendService._getReportSecurityAuditEvents();
  var types = events.map(function(e) { return e.eventType; });

  assert(types.indexOf("KRY_SMS_SHARE_REPORT_ACCESS_GRANTED") !== -1, "Must log KRY_SMS_SHARE_REPORT_ACCESS_GRANTED");
  assert(types.indexOf("KRY_SMS_SHARE_REPORT_DOWNLOAD_GRANTED") !== -1, "Must log KRY_SMS_SHARE_REPORT_DOWNLOAD_GRANTED");
  assert(types.indexOf("KRY_LINK_ACCESSED") !== -1, "Must log KRY_LINK_ACCESSED");
});

// 13. Security audit trail records denial events
runTest("13. Security audit trail records denial events", function() {
  var events = backendService._getReportSecurityAuditEvents();
  var types = events.map(function(e) { return e.eventType; });

  assert(types.indexOf("KRY_SMS_SHARE_REPORT_ACCESS_DENIED") !== -1, "Must log KRY_SMS_SHARE_REPORT_ACCESS_DENIED");
  assert(types.indexOf("KRY_SMS_SHARE_REPORT_DOWNLOAD_DENIED") !== -1, "Must log KRY_SMS_SHARE_REPORT_DOWNLOAD_DENIED");
  assert(types.indexOf("KRY_TOKEN_ACCESS_DENIED") !== -1, "Must log KRY_TOKEN_ACCESS_DENIED");
  assert(types.indexOf("KRY_SMS_SHARE_ACCESS_DENIED") !== -1, "Must log KRY_SMS_SHARE_ACCESS_DENIED");
});

// 14. Cryptographic checksum validation detects tampered reports
runTest("14. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)", function() {
  var rep = backendService.findReport(reportRef);
  var originalMrn = rep.patientMrn;
  rep.patientMrn = "MRN-TAMPERED-KRY-99";

  var tamperBlocked = false;
  try {
    backendService.openReport(reportRef, assignedDoctor);
  } catch (err) {
    tamperBlocked = true;
    assert.strictEqual(err.statusCode, 422);
    assert.strictEqual(err.code, "REPORT_INTEGRITY_COMPROMISED");
  } finally {
    rep.patientMrn = originalMrn;
  }
  assert.strictEqual(tamperBlocked, true, "Tampered report must be rejected with 422");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed === totalTests) {
  process.exit(0);
} else {
  process.exit(1);
}

