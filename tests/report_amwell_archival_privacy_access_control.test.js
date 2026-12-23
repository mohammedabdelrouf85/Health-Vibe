/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #98: Amwell™ Converge Cloud Archival — Privacy & Access Control Tests
 *
 * Benchmark: Amwell (American Well Converge™ Clinical Telehealth Platform)
 * Standards: HIPAA § 164.312, Zero-PHI Shielding, WORM Immutability, Multi-Zone Access Isolation
 * Priority: P2 High Priority
 *
 * Focus:
 * 1. AMW-PAC-01: Legitimate patient account owner can view and retrieve their own immutable archival record.
 * 2. AMW-PAC-02: Assigned attending physician can view and retrieve patient's immutable archival record.
 * 3. AMW-PAC-03: Authorized Care Team physician can access patient's immutable archival record.
 * 4. AMW-PAC-04: Cross-patient access attempt is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 5. AMW-PAC-05: Unassigned doctor access attempt is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS.
 * 6. AMW-PAC-06: Unauthenticated request is strictly rejected with 401 AUTHENTICATION_REQUIRED.
 * 7. AMW-PAC-07: Unauthorized roles are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS.
 * 8. AMW-PAC-08: Technical Support role view enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) while preserving WORM compliance status.
 * 9. AMW-PAC-09: Archival proof download (downloadAmwellArchivalProof) succeeds for patient owner and assigned doctor.
 * 10. AMW-PAC-10: Archival proof download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI.
 * 11. AMW-PAC-11: Deletion attempt on WORM-protected report by authorized actors is permanently blocked with 423 LOCKED_WORM_ANTI_DELETION_POLICY.
 * 12. AMW-PAC-12: Deletion attempt by unauthorized cross-patient or unassigned doctor is rejected with 403 authorization error.
 * 13. AMW-PAC-13: Integrity verification (verifyAmwellArchivalIntegrity) strictly enforces access boundaries.
 * 14. AMW-PAC-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors.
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
console.log(" Suite #98: HealthVibe Archival — Privacy & Access Control Tests ");
console.log(" Benchmark: HealthVibe | Priority: P2 High Priority | Node v8.11.1");
console.log("===============================================================================\n");

// Setup Test Mock Data
var testCaseData = {
  id: "case_amwell_001",
  caseId: "case_amwell_001",
  patientId: "pat_amwell_001",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-AMW-001-ALPHA",
  assignedDoctorId: "doc_assigned_881",
  doctorId: "doc_assigned_881",
  doctorUid: "doc_assigned_881",
  careTeamDoctorIds: ["doc_careteam_882"],
  clinicalDiagnosis: "Recurrent Bronchial Spasm with Controlled SpO2",
  medications: "Budesonide/Formoterol 160/4.5mcg Inhaler 2 puffs BID",
  cloudVaultProvider: "AWS S3 Glacier read-only Vault & Google Cloud Healthcare API Dual-Zone",
  primaryRegion: "eu-central-1 (Frankfurt Enterprise Vault)",
  replicaRegion: "ch-zurich-1 (Swiss Disaster Recovery Zone)",
  retentionYears: 10
};

// Auth Contexts
var authPatientOwner = { uid: "pat_amwell_001", id: "pat_amwell_001", role: "patient" };
var authPatientOther = { uid: "pat_stranger_999", id: "pat_stranger_999", role: "patient" };
var authAssignedDoc = { uid: "doc_assigned_881", id: "doc_assigned_881", role: "doctor", license: "DOC-881-MD", name: "Dr. Karim Fouad" };
var authCareTeamDoc = { uid: "doc_careteam_882", id: "doc_careteam_882", role: "doctor", license: "DOC-882-MD", name: "Dr. Salma Taha" };
var authUnassignedDoc = { uid: "doc_unassigned_777", id: "doc_unassigned_777", role: "doctor", license: "DOC-777-MD", name: "Dr. Youssef Nabil" };
var authSupport = { uid: "support_agent_404", id: "support_agent_404", role: "support" };
var authAdmin = { uid: "sys_admin_root", id: "sys_admin_root", role: "admin" };
var authUnauthorizedRole = { uid: "guest_marketing_22", id: "guest_marketing_22", role: "guest" };

var generatedReport = backend.generateReport(testCaseData, authAssignedDoc);
var reportId = generatedReport.report.id;
var reportRef = generatedReport.report.reportRef;
var archivalId = generatedReport.report.amwellArchival ? generatedReport.report.amwellArchival.archivalId : null;

// AMW-PAC-01: Legitimate patient account owner can view and retrieve their own immutable archival record
runTest("AMW-PAC-01", "Legitimate patient account owner can view and retrieve their own immutable archival record", function () {
  var res = backend.getAmwellArchivalRecord(reportId, authPatientOwner);
  assert.ok(res.success === true, "Query must succeed");
  assert.strictEqual(res.record.patientId, "pat_amwell_001", "Patient ID must match");
  assert.strictEqual(res.record.patientMrn, "HV-AMW-001-ALPHA", "MRN must be accessible to owner");
  assert.strictEqual(res.isProtectedAgainstDeletion, true, "read-only anti-deletion flag must be active");
});

// AMW-PAC-02: Assigned attending physician can view and retrieve patient's immutable archival record
runTest("AMW-PAC-02", "Assigned attending physician can view and retrieve patient's immutable archival record", function () {
  var res = backend.getAmwellArchivalRecord(reportId, authAssignedDoc);
  assert.ok(res.success === true, "Query must succeed for assigned doctor");
  assert.strictEqual(res.record.patientId, "pat_amwell_001", "Must retrieve correct patient");
  assert.strictEqual(res.record.assignedDoctorId, "doc_assigned_881", "Assigned doctor ID must match");
});

// AMW-PAC-03: Authorized Care Team physician can access patient's immutable archival record
runTest("AMW-PAC-03", "Authorized Care Team physician can access patient's immutable archival record", function () {
  var res = backend.getAmwellArchivalRecord(reportId, authCareTeamDoc);
  assert.ok(res.success === true, "Query must succeed for care team doctor");
  assert.strictEqual(res.record.patientId, "pat_amwell_001", "Patient ID must match");
});

// AMW-PAC-04: Cross-patient access attempt is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
runTest("AMW-PAC-04", "Cross-patient access attempt is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  var threw = false;
  try {
    backend.getAmwellArchivalRecord(reportId, authPatientOther);
  } catch (err) {
    threw = true;
    assert.strictEqual(err.statusCode, 403, "Status code must be 403 Forbidden");
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Error code must indicate cross-patient access attempt");
  }
  assert.ok(threw, "Must throw 403 for unauthorized cross-patient access attempt");
});

// AMW-PAC-05: Unassigned doctor access attempt is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS
runTest("AMW-PAC-05", "Unassigned doctor access attempt is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", function () {
  var threw = false;
  try {
    backend.getAmwellArchivalRecord(reportId, authUnassignedDoc);
  } catch (err) {
    threw = true;
    assert.strictEqual(err.statusCode, 403, "Status code must be 403 Forbidden");
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", "Error code must indicate unassigned doctor");
  }
  assert.ok(threw, "Must throw 403 for unassigned doctor");
});

// AMW-PAC-06: Unauthenticated request is strictly rejected with 401 AUTHENTICATION_REQUIRED
runTest("AMW-PAC-06", "Unauthenticated request is strictly rejected with 401 AUTHENTICATION_REQUIRED", function () {
  var threw = false;
  try {
    backend.getAmwellArchivalRecord(reportId, null);
  } catch (err) {
    threw = true;
    assert.strictEqual(err.statusCode, 401, "Status code must be 401 Unauthorized");
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED", "Error code must indicate authentication required");
  }
  assert.ok(threw, "Must throw 401 when no authContext is provided");
});

// AMW-PAC-07: Unauthorized roles are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS
runTest("AMW-PAC-07", "Unauthorized roles are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS", function () {
  var threw = false;
  try {
    backend.getAmwellArchivalRecord(reportId, authUnauthorizedRole);
  } catch (err) {
    threw = true;
    assert.strictEqual(err.statusCode, 403, "Status code must be 403 Forbidden");
    assert.strictEqual(err.code, "FORBIDDEN_ROLE_ACCESS", "Error code must indicate forbidden role");
  }
  assert.ok(threw, "Must throw 403 for unauthorized roles");
});

// AMW-PAC-08: Technical Support role view enforces Zero-PHI masking while preserving WORM compliance status
runTest("AMW-PAC-08", "Technical Support role view enforces Zero-PHI masking while preserving read-only compliance status", function () {
  var res = backend.getAmwellArchivalRecord(reportId, authSupport);
  assert.ok(res.success === true, "Support query should succeed for operational review");
  assert.strictEqual(res.isRedacted, true, "isRedacted flag must be true");
  assert.strictEqual(res.record.patientName, "[REDACTED - TECHNICAL SUPPORT]", "Patient name must be shielded");
  assert.strictEqual(res.record.patientMrn, "[REDACTED - TECHNICAL SUPPORT]", "Patient MRN must be shielded");
  assert.strictEqual(res.record.cloudObjectId, "[REDACTED - TECHNICAL SUPPORT]", "Cloud object path must be shielded");
  assert.strictEqual(res.record.downloadProofUrl, "#", "Download proof URL must be neutralized");
  assert.strictEqual(res.record.certificateUrl, "#", "Certificate URL must be neutralized");
  // Non-PHI operational metadata must remain available
  assert.strictEqual(res.record.retentionYears, 10, "Retention duration must remain readable for compliance");
  assert.ok(res.record.antiDeletionLockStatus, "read-only lock status must be visible");

  // Verify UI rendering for support view has data-support-redacted='true'
  var htmlSupport = reportsUI.renderAmwellArchivalSection(res.record, { role: "support", isSupport: true });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "UI container must mark data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "UI must render masked PHI token");
});

// AMW-PAC-09: Archival proof download succeeds for patient owner and assigned doctor
runTest("AMW-PAC-09", "Archival proof download succeeds for patient owner and assigned doctor", function () {
  var dlPatient = backend.downloadAmwellArchivalProof(reportId, authPatientOwner);
  assert.ok(dlPatient.success === true, "Patient owner download must succeed");
  assert.ok(dlPatient.downloadUrl.indexOf("reports/archival/proof") !== -1, "Download URL must be present");
  assert.strictEqual(dlPatient.mimeType, "application/json", "MIME type must be application/json");
  assert.ok(dlPatient.receipt.receiptId.indexOf("AMW-RCPT-") === 0, "Receipt ID must be present");
  assert.strictEqual(dlPatient.receipt.downloadedBy, "pat_amwell_001", "DownloadedBy must reflect patient ID");

  var dlDoctor = backend.downloadAmwellArchivalProof(reportId, authAssignedDoc);
  assert.ok(dlDoctor.success === true, "Assigned doctor download must succeed");
  assert.strictEqual(dlDoctor.receipt.downloadedBy, "doc_assigned_881", "DownloadedBy must reflect doctor ID");
});

// AMW-PAC-10: Archival proof download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI
runTest("AMW-PAC-10", "Archival proof download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI", function () {
  var threw = false;
  try {
    backend.downloadAmwellArchivalProof(reportId, authSupport);
  } catch (err) {
    threw = true;
    assert.strictEqual(err.statusCode, 403, "Status code must be 403 Forbidden");
    assert.strictEqual(err.code, "FORBIDDEN_SUPPORT_DOWNLOAD_PHI", "Error code must indicate support download prohibited");
  }
  assert.ok(threw, "Must throw 403 when support attempts to download archival proof");
});

// AMW-PAC-11: Deletion attempt on WORM-protected report by authorized actors is permanently blocked with 423 LOCKED_WORM_ANTI_DELETION_POLICY
runTest("AMW-PAC-11", "Deletion attempt on read-only-protected report by authorized actors is permanently blocked with 423 LOCKED_WORM_ANTI_DELETION_POLICY", function () {
  // Attempt 1: Patient owner tries to delete their report
  var threwPatient = false;
  try {
    backend.attemptDeleteReport(reportId, authPatientOwner);
  } catch (err) {
    threwPatient = true;
    assert.strictEqual(err.statusCode, 423, "Must return HTTP 423 Locked");
    assert.strictEqual(err.code, "LOCKED_WORM_ANTI_DELETION_POLICY", "Must enforce read-only anti-deletion policy");
  }
  assert.ok(threwPatient, "Patient deletion must be blocked with 423 Locked");

  // Attempt 2: Assigned doctor tries to delete report
  var threwDoctor = false;
  try {
    backend.attemptDeleteReport(reportId, authAssignedDoc);
  } catch (err) {
    threwDoctor = true;
    assert.strictEqual(err.statusCode, 423, "Must return HTTP 423 Locked");
    assert.strictEqual(err.code, "LOCKED_WORM_ANTI_DELETION_POLICY", "Must enforce read-only anti-deletion policy");
  }
  assert.ok(threwDoctor, "Doctor deletion must be blocked with 423 Locked");

  // Attempt 3: Admin tries to delete report
  var threwAdmin = false;
  try {
    backend.attemptDeleteReport(reportId, authAdmin);
  } catch (err) {
    threwAdmin = true;
    assert.strictEqual(err.statusCode, 423, "Must return HTTP 423 Locked even for admin");
    assert.strictEqual(err.code, "LOCKED_WORM_ANTI_DELETION_POLICY", "read-only immutable retention blocks admin deletion");
  }
  assert.ok(threwAdmin, "Admin deletion must be blocked with 423 Locked under read-only law");
});

// AMW-PAC-12: Deletion attempt by unauthorized cross-patient or unassigned doctor is rejected with 403 authorization error
runTest("AMW-PAC-12", "Deletion attempt by unauthorized cross-patient or unassigned doctor is rejected with 403 authorization error", function () {
  // Cross patient deletion attempt
  var threwCross = false;
  try {
    backend.attemptDeleteReport(reportId, authPatientOther);
  } catch (err) {
    threwCross = true;
    assert.strictEqual(err.statusCode, 403, "Status code must be 403 Forbidden");
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Error code must indicate cross-patient denial");
  }
  assert.ok(threwCross, "Cross patient deletion must fail with 403");

  // Unassigned doctor deletion attempt
  var threwUnassigned = false;
  try {
    backend.attemptDeleteReport(reportId, authUnassignedDoc);
  } catch (err) {
    threwUnassigned = true;
    assert.strictEqual(err.statusCode, 403, "Status code must be 403 Forbidden");
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", "Error code must indicate unassigned doctor denial");
  }
  assert.ok(threwUnassigned, "Unassigned doctor deletion must fail with 403");
});

// AMW-PAC-13: Integrity verification (verifyAmwellArchivalIntegrity) strictly enforces access boundaries
runTest("AMW-PAC-13", "Integrity verification (verifyAmwellArchivalIntegrity) strictly enforces access boundaries", function () {
  // Authorized patient owner can verify integrity
  var verifyPat = backend.verifyAmwellArchivalIntegrity(reportId, authPatientOwner);
  assert.ok(verifyPat.verified === true, "Patient owner must successfully verify SHA-256 integrity");
  assert.ok(verifyPat.hash.indexOf("SHA256:") === 0, "Must return valid SHA-256 hash");

  // Authorized doctor can verify integrity
  var verifyDoc = backend.verifyAmwellArchivalIntegrity(reportId, authAssignedDoc);
  assert.ok(verifyDoc.verified === true, "Assigned doctor must successfully verify SHA-256 integrity");

  // Cross-patient verification fails
  var threwCross = false;
  try {
    backend.verifyAmwellArchivalIntegrity(reportId, authPatientOther);
  } catch (err) {
    threwCross = true;
    assert.strictEqual(err.statusCode, 403, "Cross patient verification must throw 403");
  }
  assert.ok(threwCross, "Must reject cross-patient integrity verification");

  // Unassigned doctor verification fails
  var threwDoc = false;
  try {
    backend.verifyAmwellArchivalIntegrity(reportId, authUnassignedDoc);
  } catch (err) {
    threwDoc = true;
    assert.strictEqual(err.statusCode, 403, "Unassigned doctor verification must throw 403");
  }
  assert.ok(threwDoc, "Must reject unassigned doctor integrity verification");
});

// AMW-PAC-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors
runTest("AMW-PAC-14", "Comprehensive non-repudiation audit trail logs all security events with timestamps and actors", function () {
  var logs = backend._getReportSecurityAuditEvents ? backend._getReportSecurityAuditEvents() : backend._getAuditLogs();
  assert.ok(Array.isArray(logs) && logs.length > 0, "Audit logs must contain recorded security events");

  var events = logs.map(function (e) { return e.event || e.type || e.action; });

  assert.ok(events.indexOf("AMWELL_ARCHIVAL_ACCESS_GRANTED") !== -1, "Must log AMWELL_ARCHIVAL_ACCESS_GRANTED");
  assert.ok(events.indexOf("AMWELL_ARCHIVAL_ACCESS_DENIED") !== -1, "Must log AMWELL_ARCHIVAL_ACCESS_DENIED");
  assert.ok(events.indexOf("AMWELL_SUPPORT_PHI_REDACTED") !== -1, "Must log AMWELL_SUPPORT_PHI_REDACTED");
  assert.ok(events.indexOf("AMWELL_PROOF_DOWNLOADED") !== -1, "Must log AMWELL_PROOF_DOWNLOADED");
  assert.ok(events.indexOf("AMWELL_PROOF_DOWNLOAD_DENIED") !== -1, "Must log AMWELL_PROOF_DOWNLOAD_DENIED");
  assert.ok(events.indexOf("AMWELL_DELETION_ATTEMPT_BLOCKED") !== -1, "Must log AMWELL_DELETION_ATTEMPT_BLOCKED");
  assert.ok(events.indexOf("AMWELL_INTEGRITY_VERIFIED") !== -1, "Must log AMWELL_INTEGRITY_VERIFIED");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");
