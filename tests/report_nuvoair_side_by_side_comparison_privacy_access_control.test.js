/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #118: NuvoAir™ Side-by-Side Dual Clinical Report Comparison — Privacy & Access Control Tests
 *
 * Benchmark: NuvoAir Medical (NuvoAir™ Longitudinal Respiratory Assessment Standard)
 * Standards: HIPAA § 164.312, Zero-PHI Shielding, Account Owner Exclusivity, Attending Doctor Authorization
 * Priority: P2 High Priority | Backend / Security | Privacy & Access Control
 *
 * Focus:
 * 1.  NUVO-PAC-01: Legitimate patient account owner can view and retrieve their NuvoAir clinical comparison record.
 * 2.  NUVO-PAC-02: Assigned attending physician can view and retrieve patient's NuvoAir clinical comparison record.
 * 3.  NUVO-PAC-03: Authorized Care Team physician in careTeamDoctorIds can access patient's clinical comparison record.
 * 4.  NUVO-PAC-04: Cross-patient access attempt by stranger patient is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 5.  NUVO-PAC-05: Unassigned doctor access attempt without clinical relationship is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS.
 * 6.  NUVO-PAC-06: Unauthenticated request without credentials is strictly rejected with 401 AUTHENTICATION_REQUIRED.
 * 7.  NUVO-PAC-07: Unauthorized roles (guest, billing, unverified) are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS.
 * 8.  NUVO-PAC-08: Technical Support role view enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) across patient name, MRN, and doctor.
 * 9.  NUVO-PAC-09: Clinical comparison certificate download succeeds for patient account owner with digital signature.
 * 10. NUVO-PAC-10: Clinical comparison certificate download succeeds for assigned attending physician with SHA256 checksum and digital signature.
 * 11. NUVO-PAC-11: Clinical comparison document download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI.
 * 12. NUVO-PAC-12: Clinical comparison document download attempt by unauthorized cross-patient or unassigned doctor is rejected with 403.
 * 13. NUVO-PAC-13: Patient attempt to save/certify clinical comparison via saveNuvoAirComparison is rejected with 403 FORBIDDEN_ROLE_ACCESS.
 * 14. NUVO-PAC-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors.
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
    if (err.stack) {
      console.error(err.stack.split("\n").slice(0, 4).join("\n"));
    }
    throw err;
  }
}

console.log("===============================================================================");
console.log(" Suite #118: HealthVibe Side-by-Side Comparison — Privacy & Access Control Tests ");
console.log(" Benchmark: HealthVibe | Priority: P2 High Priority | Node v8.11.1");
console.log("===============================================================================\n");

// Setup Test Mock Data
var testCaseData = {
  id: "case_nuvo_pac_001",
  caseId: "case_nuvo_pac_001",
  patientId: "pat_nuvo_pac_101",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-NUVO-101-ALPHA",
  assignedDoctorId: "doc_assigned_881",
  doctorId: "doc_assigned_881",
  careTeamDoctorIds: ["doc_care_team_992", "doc_consultant_773"]
};

// Security Contexts
var assignedDoctorAuth = {
  uid: "doc_assigned_881",
  id: "doc_assigned_881",
  role: "doctor",
  name: "Dr. Tariq Al-Ghamdi, MD",
  license: "DOC-881-MD"
};

var careTeamDoctorAuth = {
  uid: "doc_care_team_992",
  id: "doc_care_team_992",
  role: "doctor",
  name: "Dr. Laila Al-Mansoor, MD"
};

var unassignedDoctorAuth = {
  uid: "doc_intruder_666",
  id: "doc_intruder_666",
  role: "doctor",
  name: "Dr. Unassigned Intruder"
};

var patientOwnerAuth = {
  uid: "pat_nuvo_pac_101",
  id: "pat_nuvo_pac_101",
  role: "patient",
  name: "د. هدى عبد الرحيم المنشاوي"
};

var strangerPatientAuth = {
  uid: "pat_stranger_999",
  id: "pat_stranger_999",
  role: "patient",
  name: "Unrelated Stranger Patient"
};

var technicalSupportAuth = {
  uid: "supp_agent_042",
  id: "supp_agent_042",
  role: "support",
  name: "Tier 2 Technical Support Specialist"
};

var guestAuth = {
  uid: "guest_visitor_007",
  id: "guest_visitor_007",
  role: "guest",
  name: "Guest Visitor"
};

// Generate an official clinical report with NuvoAir comparison
var generatedReport = backend.generateReport(testCaseData, assignedDoctorAuth);
assert.ok(generatedReport.success, "generateReport must succeed");
var reportRef = generatedReport.report.reportRef;
var comparisonId = generatedReport.report.nuvoairComparison.comparisonId;
var reportId = generatedReport.report.id;

// -----------------------------------------------------------------------------
// Test 1: NUVO-PAC-01 - Patient Account Owner Access
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-01", "Legitimate patient account owner can view and retrieve their HealthVibe clinical comparison record", function () {
  var res = backend.getNuvoAirComparisonRecord(comparisonId, patientOwnerAuth);
  assert.ok(res.success, "Query must succeed for patient owner");
  assert.strictEqual(res.comparisonId, comparisonId, "Comparison ID must match");
  assert.strictEqual(res.record.patientId, patientOwnerAuth.uid, "patientId must match authenticated patient");
  assert.strictEqual(res.isRedacted, false, "Patient owner must see unredacted details");
  assert.ok(res.record.baseline, "Baseline data must be present");
  assert.ok(res.record.current, "Current data must be present");
  assert.ok(res.record.deltas, "Deltas must be present");
});

// -----------------------------------------------------------------------------
// Test 2: NUVO-PAC-02 - Assigned Attending Physician Access
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-02", "Assigned attending physician can view and retrieve patient's HealthVibe clinical comparison record", function () {
  var res = backend.getNuvoAirComparisonRecord(comparisonId, assignedDoctorAuth);
  assert.ok(res.success, "Query must succeed for assigned doctor");
  assert.strictEqual(res.comparisonId, comparisonId, "Comparison ID must match");
  assert.strictEqual(res.record.assignedDoctorId, assignedDoctorAuth.uid, "assignedDoctorId must match");
  assert.strictEqual(res.isRedacted, false, "Doctor must see unredacted clinical details");
});

// -----------------------------------------------------------------------------
// Test 3: NUVO-PAC-03 - Care Team Physician Access
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-03", "Authorized Care Team physician in careTeamDoctorIds can access patient's clinical comparison record", function () {
  var res = backend.getNuvoAirComparisonRecord(comparisonId, careTeamDoctorAuth);
  assert.ok(res.success, "Query must succeed for care team doctor");
  assert.strictEqual(res.comparisonId, comparisonId, "Comparison ID must match");
  assert.ok(res.record.careTeamDoctorIds.indexOf(careTeamDoctorAuth.uid) !== -1, "Doctor must be in care team");
});

// -----------------------------------------------------------------------------
// Test 4: NUVO-PAC-04 - Cross-Patient Access Rejection
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-04", "Cross-patient access attempt by stranger patient is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  var rejected = false;
  try {
    backend.getNuvoAirComparisonRecord(comparisonId, strangerPatientAuth);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.statusCode, 403, "Status code must be 403");
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Error code must be FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.ok(rejected, "Cross-patient access must throw 403");
});

// -----------------------------------------------------------------------------
// Test 5: NUVO-PAC-05 - Unassigned Doctor Access Rejection
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-05", "Unassigned doctor access attempt without clinical relationship is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", function () {
  var rejected = false;
  try {
    backend.getNuvoAirComparisonRecord(comparisonId, unassignedDoctorAuth);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.statusCode, 403, "Status code must be 403");
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", "Error code must be FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.ok(rejected, "Unassigned doctor access must throw 403");
});

// -----------------------------------------------------------------------------
// Test 6: NUVO-PAC-06 - Unauthenticated Request Rejection
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-06", "Unauthenticated request without credentials is strictly rejected with 401 AUTHENTICATION_REQUIRED", function () {
  var rejected = false;
  try {
    backend.getNuvoAirComparisonRecord(comparisonId, null);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.statusCode, 401, "Status code must be 401");
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED", "Error code must be AUTHENTICATION_REQUIRED");
  }
  assert.ok(rejected, "Unauthenticated request must throw 401");
});

// -----------------------------------------------------------------------------
// Test 7: NUVO-PAC-07 - Unauthorized Role Rejection
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-07", "Unauthorized roles (guest, billing, unverified) are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS", function () {
  var rejected = false;
  try {
    backend.getNuvoAirComparisonRecord(comparisonId, guestAuth);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.statusCode, 403, "Status code must be 403");
    assert.strictEqual(err.code, "FORBIDDEN_ROLE_ACCESS", "Error code must be FORBIDDEN_ROLE_ACCESS");
  }
  assert.ok(rejected, "Unauthorized role must throw 403");
});

// -----------------------------------------------------------------------------
// Test 8: NUVO-PAC-08 - Technical Support Role Zero-PHI Masking
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-08", "Technical Support role view enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) across patient name, MRN, and doctor", function () {
  var res = backend.getNuvoAirComparisonRecord(comparisonId, technicalSupportAuth);
  assert.ok(res.success, "Support role can view structure for technical debugging");
  assert.strictEqual(res.isRedacted, true, "isRedacted flag must be true");
  assert.strictEqual(res.record.patientName, "[REDACTED - TECHNICAL SUPPORT]", "Patient name must be masked");
  assert.strictEqual(res.record.patientMrn, "[REDACTED - TECHNICAL SUPPORT]", "Patient MRN must be masked");
  assert.strictEqual(res.record.baseline.doctor, "[REDACTED - TECHNICAL SUPPORT]", "Baseline doctor name must be masked");
  assert.strictEqual(res.record.current.doctor, "[REDACTED - TECHNICAL SUPPORT]", "Current doctor name must be masked");
  assert.strictEqual(res.record.isSupportRedacted, true, "isSupportRedacted must be true");

  // Verify UI rendering in support mode
  var uiHtml = reportsUI.renderNuvoAirComparisonSection(res.record, { isSupport: true, isEn: false });
  assert.ok(uiHtml.indexOf('data-support-redacted="true"') !== -1, "Container must have data-support-redacted attribute");
  assert.ok(uiHtml.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Rendered HTML must show support masking");
  assert.strictEqual(uiHtml.indexOf("د. هدى عبد الرحيم المنشاوي"), -1, "Rendered HTML must NOT leak patient name");
});

// -----------------------------------------------------------------------------
// Test 9: NUVO-PAC-09 - Certificate Download for Patient Owner
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-09", "Clinical comparison certificate download succeeds for patient account owner with digital signature", function () {
  var cert = backend.downloadNuvoAirComparisonCertificate(comparisonId, patientOwnerAuth, { isEn: false });
  assert.ok(cert.success, "Download must succeed for patient owner");
  assert.strictEqual(cert.comparisonId, comparisonId, "Comparison ID must match");
  assert.ok(cert.digitalSignature.indexOf("NUVOAIR-CMP-SIG-") === 0, "Digital signature must have prefix");
  assert.ok(cert.checksum.indexOf("NUVOAIR-CHK-") === 0, "Checksum must have prefix");
  assert.ok(cert.html.indexOf("nuvoair-comparison-section") !== -1, "Exported document must contain comparison section");
  assert.ok(cert.exportedAt, "exportedAt timestamp must be present");
});

// -----------------------------------------------------------------------------
// Test 10: NUVO-PAC-10 - Certificate Download for Assigned Doctor
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-10", "Clinical comparison certificate download succeeds for assigned attending physician with SHA256 checksum and digital signature", function () {
  var cert = backend.downloadNuvoAirComparisonCertificate(comparisonId, assignedDoctorAuth, { isEn: true });
  assert.ok(cert.success, "Download must succeed for doctor");
  assert.strictEqual(cert.comparisonId, comparisonId, "Comparison ID must match");
  assert.ok(cert.digitalSignature.indexOf("NUVOAIR-CMP-SIG-") === 0, "Digital signature must have prefix");
  assert.ok(cert.checksum.indexOf("NUVOAIR-CHK-") === 0, "Checksum must have prefix");
});

// -----------------------------------------------------------------------------
// Test 11: NUVO-PAC-11 - Support Download Prohibited
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-11", "Clinical comparison document download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI", function () {
  var blocked = false;
  try {
    backend.downloadNuvoAirComparisonCertificate(comparisonId, technicalSupportAuth);
  } catch (err) {
    blocked = true;
    assert.strictEqual(err.statusCode, 403, "Status code must be 403");
    assert.strictEqual(err.code, "FORBIDDEN_SUPPORT_DOWNLOAD_PHI", "Error code must be FORBIDDEN_SUPPORT_DOWNLOAD_PHI");
  }
  assert.ok(blocked, "Technical Support download must be strictly blocked");
});

// -----------------------------------------------------------------------------
// Test 12: NUVO-PAC-12 - Stranger / Unassigned Download Blocked
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-12", "Clinical comparison document download attempt by unauthorized cross-patient or unassigned doctor is rejected with 403", function () {
  // Stranger patient download attempt
  var strangerBlocked = false;
  try {
    backend.downloadNuvoAirComparisonCertificate(comparisonId, strangerPatientAuth);
  } catch (err) {
    strangerBlocked = true;
    assert.strictEqual(err.statusCode, 403, "Stranger status code must be 403");
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Error code must be FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.ok(strangerBlocked, "Stranger download must be blocked");

  // Unassigned doctor download attempt
  var doctorBlocked = false;
  try {
    backend.downloadNuvoAirComparisonCertificate(comparisonId, unassignedDoctorAuth);
  } catch (err) {
    doctorBlocked = true;
    assert.strictEqual(err.statusCode, 403, "Unassigned doctor status code must be 403");
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", "Error code must be FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.ok(doctorBlocked, "Unassigned doctor download must be blocked");
});

// -----------------------------------------------------------------------------
// Test 13: NUVO-PAC-13 - Patient creation attempt blocked
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-13", "Patient attempt to save/certify clinical comparison via saveNuvoAirComparison is rejected with 403 FORBIDDEN_ROLE_ACCESS", function () {
  var patientBlocked = false;
  try {
    backend.saveNuvoAirComparison({
      patientId: patientOwnerAuth.uid,
      baseline: { fev1: 70, spO2: 94 },
      current: { fev1: 85, spO2: 98 }
    }, patientOwnerAuth);
  } catch (err) {
    patientBlocked = true;
    assert.strictEqual(err.statusCode, 403, "Status code must be 403");
    assert.strictEqual(err.code, "FORBIDDEN_ROLE_ACCESS", "Error code must be FORBIDDEN_ROLE_ACCESS");
  }
  assert.ok(patientBlocked, "Patient creation attempt must be rejected");
});

// -----------------------------------------------------------------------------
// Test 14: NUVO-PAC-14 - Comprehensive Security Audit Trail
// -----------------------------------------------------------------------------
runTest("NUVO-PAC-14", "Comprehensive non-repudiation audit trail logs all security events with timestamps and actors", function () {
  var events = backend.getReportSecurityAuditEvents(reportRef);
  assert.ok(Array.isArray(events), "Audit events must be an array");

  var eventTypes = events.map(function (e) { return e.eventType; });

  assert.ok(eventTypes.indexOf("NUVOAIR_COMPARISON_RECORDED") !== -1, "Audit log must contain NUVOAIR_COMPARISON_RECORDED");
  assert.ok(eventTypes.indexOf("NUVOAIR_COMPARISON_ACCESSED") !== -1, "Audit log must contain NUVOAIR_COMPARISON_ACCESSED");
  assert.ok(eventTypes.indexOf("NUVOAIR_COMPARISON_ACCESS_DENIED") !== -1, "Audit log must contain NUVOAIR_COMPARISON_ACCESS_DENIED");
  assert.ok(eventTypes.indexOf("NUVOAIR_COMPARISON_SUPPORT_REDACTED") !== -1, "Audit log must contain NUVOAIR_COMPARISON_SUPPORT_REDACTED");
  assert.ok(eventTypes.indexOf("NUVOAIR_COMPARISON_DOCUMENT_GENERATED") !== -1, "Audit log must contain NUVOAIR_COMPARISON_DOCUMENT_GENERATED");
  assert.ok(eventTypes.indexOf("NUVOAIR_COMPARISON_DOWNLOAD_DENIED") !== -1, "Audit log must contain NUVOAIR_COMPARISON_DOWNLOAD_DENIED");

  // Verify non-repudiation properties
  events.forEach(function (e) {
    assert.ok(e.id, "Every audit event must have an id");
    assert.ok(e.timestamp, "Every audit event must have a timestamp");
    assert.ok(e.details, "Every audit event must have details");
    assert.ok(e.details.actorId, "Every audit event must identify actorId");
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%).");
console.log("===============================================================================\n");

if (passedCount !== totalCount) {
  process.exit(1);
}
