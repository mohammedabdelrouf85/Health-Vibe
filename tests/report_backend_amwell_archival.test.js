/**
 * tests/report_backend_amwell_archival.test.js
 *
 * Test Suite #96: Amwell™ Converge Immutable Clinical Archival & Accidental Deletion Protection
 * Backend Generation & Dual-Table Linking Comprehensive Test Suite (13 Tests)
 * Benchmark: Amwell (American Well — Converge™ Clinical Telehealth Platform, WORM Storage, HIPAA § 164.312, Disaster Recovery)
 * Priority: P1 - Highest Priority MVP | Backend / Security | Backend Generation & Linking
 *
 * Verifies:
 * 1. AMW-BE-01: Module exports verification for all Amwell archival backend methods.
 * 2. AMW-BE-02: Generates WORM cloud archival record with SHA-256 immutability hash, 10-year retention, and dual-region metadata.
 * 3. AMW-BE-03: Dual-table linking: generateReport persists in reports table and cross-references in patient_history table.
 * 4. AMW-BE-04: Accidental deletion protection: attemptDeleteReport strictly blocks deletion with 423 LOCKED_WORM_ANTI_DELETION_POLICY.
 * 5. AMW-BE-05: archiveReportWithAmwellProtection archives existing reports, locks against deletion, and updates amwellArchival table.
 * 6. AMW-BE-06: Multi-region geo-redundant storage metadata verifies primary Frankfurt vault + Zurich DR zone (100% sync).
 * 7. AMW-BE-07: Certified snapshots trail contains Master v1.0, disaster recovery mirror v1.0-DR, and non-repudiation audit ledger.
 * 8. AMW-BE-08: buildBackendAmwellArchivalSection produces compliant HTML markup with directional and BiDi token support.
 * 9. AMW-BE-09: verifyAmwellArchivalIntegrity validates active records and detects corrupted / tampered hashes (422 ARCHIVAL_INTEGRITY_COMPROMISED).
 * 10. AMW-BE-10: Rejects unauthorized cross-patient archival queries with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 11. AMW-BE-11: Rejects unauthenticated archival requests with 401 AUTHENTICATION_REQUIRED.
 * 12. AMW-BE-12: Technical support role enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT]) in archival retrieval.
 * 13. AMW-BE-13: Full non-repudiation audit trail logs creation, access, blocked deletion attempts, and integrity verification.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var backendService = require("../backend/report-generation-service.js");

var doctorAuth = {
  uid: "doc_amwell_01",
  id: "doc_amwell_01",
  role: "doctor",
  name: "Dr. Henrik Lindberg, MD",
  license: "AMW-MD-9921",
  specialty: "Pulmonary & Internal Medicine"
};

var patientAuth = {
  uid: "patient_amwell_01",
  id: "patient_amwell_01",
  role: "patient",
  name: "Sarah Jenkins, PhD"
};

var strangerPatientAuth = {
  uid: "patient_stranger_99",
  id: "patient_stranger_99",
  role: "patient",
  name: "Stranger Patient"
};

var supportAuth = {
  uid: "support_agent_01",
  id: "support_agent_01",
  role: "support",
  name: "Tech Support Agent"
};

var sampleCaseData = {
  id: "case_amwell_9921",
  caseId: "case_amwell_9921",
  patientId: "patient_amwell_01",
  patientName: "د. سارة إبراهيم الشناوي",
  patientNameEn: "Sarah Jenkins, PhD",
  patientMrn: "HV-AMW-9921-X",
  clinicalDiagnosis: "Moderate Bronchial Asthma Exacerbation",
  assignedDoctorId: "doc_amwell_01",
  doctorUid: "doc_amwell_01"
};

var testsPassed = 0;
var totalTests = 0;

function runTest(testId, description, fn) {
  totalTests++;
  try {
    fn();
    testsPassed++;
    console.log("  [PASS] " + testId + ": " + description);
  } catch (err) {
    console.error("  [FAIL] " + testId + ": " + description);
    console.error("         Error: " + err.message);
    if (err.stack) {
      console.error(err.stack);
    }
  }
}

console.log("===============================================================================");
console.log(" Suite #96: Amwell™ Converge Cloud Archival — Backend Generation Tests ");
console.log(" Benchmark: Amwell | Priority: P1 Highest MVP | Node v8.11.1");
console.log("===============================================================================\n");

// Reset state before tests
backendService.resetStores();

// AMW-BE-01: Module exports verification
runTest("AMW-BE-01", "Backend service exports all required Amwell archival methods", function () {
  assert.strictEqual(typeof backendService.sanitizeAmwellBackendText, "function", "sanitizeAmwellBackendText must be exported");
  assert.strictEqual(typeof backendService.generateAmwellImmutabilityHash, "function", "generateAmwellImmutabilityHash must be exported");
  assert.strictEqual(typeof backendService.buildAmwellArchivalData, "function", "buildAmwellArchivalData must be exported");
  assert.strictEqual(typeof backendService.buildBackendAmwellArchivalSection, "function", "buildBackendAmwellArchivalSection must be exported");
  assert.strictEqual(typeof backendService.archiveReportWithAmwellProtection, "function", "archiveReportWithAmwellProtection must be exported");
  assert.strictEqual(typeof backendService.getAmwellArchivalRecord, "function", "getAmwellArchivalRecord must be exported");
  assert.strictEqual(typeof backendService.verifyAmwellArchivalIntegrity, "function", "verifyAmwellArchivalIntegrity must be exported");
  assert.strictEqual(typeof backendService.attemptDeleteReport, "function", "attemptDeleteReport must be exported");
  assert.strictEqual(typeof backendService._getAmwellArchivalTable, "function", "_getAmwellArchivalTable must be exported");
});

// AMW-BE-02: buildAmwellArchivalData generates WORM cloud archival record
runTest("AMW-BE-02", "buildAmwellArchivalData generates WORM cloud archival record with SHA-256 hash, 10-year retention, and dual-region metadata", function () {
  var archival = backendService.buildAmwellArchivalData(sampleCaseData, false, true);

  assert.ok(archival.archivalId && archival.archivalId.indexOf("AMW-ARC-") === 0, "archivalId must have AMW-ARC- prefix");
  assert.strictEqual(archival.patientMrn, "HV-AMW-9921-X", "MRN must match");
  assert.ok(archival.immutabilityHash && archival.immutabilityHash.indexOf("SHA256:") === 0, "Must contain SHA256 checksum");
  assert.strictEqual(archival.retentionYears, 10, "Retention must be 10 years");
  assert.strictEqual(archival.isProtectedAgainstDeletion, true, "Must be protected against deletion");
  assert.strictEqual(archival.antiDeletionLock, true, "Must have anti-deletion lock");
  assert.ok(archival.cloudVaultProvider.indexOf("AWS S3 Glacier WORM Vault") !== -1, "Must cite AWS S3 Glacier WORM provider");
  assert.ok(archival.primaryRegion.indexOf("eu-central-1") !== -1, "Primary region must be Frankfurt");
  assert.ok(archival.replicaRegion.indexOf("ch-zurich-1") !== -1, "Replica region must be Zurich");
});

// AMW-BE-03: Dual-table linking across reports and patient_history
runTest("AMW-BE-03", "generateReport creates and links Amwell archival record across reports and patient_history tables", function () {
  var genRes = backendService.generateReport(sampleCaseData, doctorAuth, { isEn: true });
  assert.strictEqual(genRes.success, true, "generateReport must succeed");

  var rep = genRes.report;
  assert.ok(rep, "Report must be generated");
  assert.ok(rep.amwellArchival, "Report must contain amwellArchival record");
  assert.strictEqual(rep.isProtectedAgainstDeletion, true, "Report must be marked protected against deletion");
  assert.strictEqual(rep.antiDeletionLock, true, "Report must have antiDeletionLock: true");

  var reportsTable = backendService._getReportsTable();
  assert.ok(reportsTable[rep.id], "Report must be indexed in reports table by ID");
  assert.ok(reportsTable[rep.reportRef], "Report must be indexed in reports table by reference");

  var historyTable = backendService._getPatientHistoryTable();
  var pHistory = historyTable[sampleCaseData.patientId];
  assert.ok(Array.isArray(pHistory) && pHistory.length > 0, "Patient history must have linked record");
  var historyEntry = pHistory[pHistory.length - 1];
  assert.strictEqual(historyEntry.amwellArchivalId, rep.amwellArchival.archivalId, "History entry must reference archival ID");
  assert.strictEqual(historyEntry.isProtectedAgainstDeletion, true, "History entry must have anti-deletion protection");
});

// AMW-BE-04: attemptDeleteReport blocks accidental deletion
runTest("AMW-BE-04", "attemptDeleteReport strictly blocks deletion of protected reports with 423 LOCKED_WORM_ANTI_DELETION_POLICY", function () {
  var genRes = backendService.generateReport(sampleCaseData, doctorAuth, { isEn: true });
  var reportId = genRes.report.id;

  var deletionBlocked = false;
  try {
    backendService.attemptDeleteReport(reportId, doctorAuth);
  } catch (err) {
    deletionBlocked = true;
    assert.strictEqual(err.statusCode, 423, "Status code must be 423 Locked");
    assert.strictEqual(err.code, "LOCKED_WORM_ANTI_DELETION_POLICY", "Code must be LOCKED_WORM_ANTI_DELETION_POLICY");
    assert.ok(err.message.indexOf("permanently prohibited") !== -1, "Error message must state deletion is prohibited");
  }
  assert.strictEqual(deletionBlocked, true, "Deletion attempt must be strictly blocked");

  // Verify report was NOT deleted from reports table
  var repStillExists = backendService.findReport(reportId);
  assert.ok(repStillExists, "Report must remain completely intact in storage");
});

// AMW-BE-05: archiveReportWithAmwellProtection
runTest("AMW-BE-05", "archiveReportWithAmwellProtection archives existing reports, locks against deletion, and updates amwellArchival table", function () {
  var genRes = backendService.generateReport(sampleCaseData, doctorAuth, { isEn: false });
  var reportId = genRes.report.id;

  var arcRes = backendService.archiveReportWithAmwellProtection(reportId, doctorAuth, { isEn: false });
  assert.strictEqual(arcRes.success, true, "archiveReportWithAmwellProtection must succeed");
  assert.strictEqual(arcRes.isProtectedAgainstDeletion, true, "Must return isProtectedAgainstDeletion: true");
  assert.ok(arcRes.archival, "Must return archival record");

  var archivalTable = backendService._getAmwellArchivalTable();
  assert.ok(archivalTable[arcRes.archival.archivalId], "Must be indexed by archivalId");
  assert.ok(archivalTable[reportId], "Must be indexed by reportId");
});

// AMW-BE-06: Multi-region geo-redundant storage metadata
runTest("AMW-BE-06", "Multi-region geo-redundant storage metadata verifies primary Frankfurt vault + Zurich DR zone (100% sync)", function () {
  var archival = backendService.buildAmwellArchivalData(sampleCaseData, false, true);

  assert.strictEqual(archival.replicationStatus, "100% Geo-Redundant Synchronized", "Must report 100% sync");
  assert.strictEqual(archival.backupSyncStatus, "SYNCHRONIZED_100_PERCENT", "Must report SYNCHRONIZED_100_PERCENT");
  assert.strictEqual(archival.disasterRecoveryVerified, true, "Must report disasterRecoveryVerified: true");
  assert.ok(archival.cloudObjectId.indexOf(archival.patientMrn) !== -1, "Object key must contain patient MRN");
});

// AMW-BE-07: Certified snapshots trail contains Master, DR mirror, and Audit Ledger
runTest("AMW-BE-07", "Certified snapshots trail contains Master v1.0, disaster recovery mirror v1.0-DR, and non-repudiation audit ledger", function () {
  var archival = backendService.buildAmwellArchivalData(sampleCaseData, false, true);
  var snaps = archival.snapshots;

  assert.strictEqual(Array.isArray(snaps), true, "Snapshots must be an array");
  assert.strictEqual(snaps.length, 3, "Must contain exactly 3 snapshots");

  assert.strictEqual(snaps[0].version, "v1.0", "First snapshot must be v1.0");
  assert.strictEqual(snaps[0].type, "IMMUTABLE_MASTER", "First snapshot type must be IMMUTABLE_MASTER");

  assert.strictEqual(snaps[1].version, "v1.0-DR", "Second snapshot must be v1.0-DR");
  assert.strictEqual(snaps[1].type, "GEO_REDUNDANT_MIRROR", "Second snapshot type must be GEO_REDUNDANT_MIRROR");

  assert.strictEqual(snaps[2].version, "v1.0-AUDIT", "Third snapshot must be v1.0-AUDIT");
  assert.strictEqual(snaps[2].type, "AUDIT_CHAIN", "Third snapshot type must be AUDIT_CHAIN");
});

// AMW-BE-08: buildBackendAmwellArchivalSection markup generation
runTest("AMW-BE-08", "buildBackendAmwellArchivalSection produces compliant HTML markup with directional and BiDi token support", function () {
  var htmlAr = backendService.buildBackendAmwellArchivalSection(sampleCaseData, false, false);
  var htmlEn = backendService.buildBackendAmwellArchivalSection(sampleCaseData, false, true);

  assert.ok(htmlAr.indexOf("amwell-archival-section") !== -1, "Arabic markup must contain section container");
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Arabic markup must have dir='rtl'");
  assert.ok(htmlAr.indexOf("amwell-bidi-token") !== -1, "Arabic markup must have BiDi tokens");
  assert.ok(htmlAr.indexOf("amwell-print-watermark") !== -1, "Must contain print watermark");

  assert.ok(htmlEn.indexOf("amwell-archival-section") !== -1, "English markup must contain section container");
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "English markup must have dir='ltr'");
});

// AMW-BE-09: verifyAmwellArchivalIntegrity
runTest("AMW-BE-09", "verifyAmwellArchivalIntegrity validates active records and detects corrupted / tampered hashes (422 ARCHIVAL_INTEGRITY_COMPROMISED)", function () {
  var genRes = backendService.generateReport(sampleCaseData, doctorAuth, { isEn: true });
  var reportId = genRes.report.id;

  // 1. Valid integrity check
  var verifyRes = backendService.verifyAmwellArchivalIntegrity(reportId, doctorAuth);
  assert.strictEqual(verifyRes.verified, true, "Must verify true");
  assert.strictEqual(verifyRes.statusCode, 200, "Status must be 200 OK");
  assert.strictEqual(verifyRes.code, "INTEGRITY_VERIFIED", "Code must be INTEGRITY_VERIFIED");

  // 2. Tampered hash check
  var table = backendService._getAmwellArchivalTable();
  var originalHash = table[reportId].immutabilityHash;
  table[reportId].immutabilityHash = "CORRUPTED_HASH_NOT_SHA256";

  var tamperDetected = false;
  try {
    backendService.verifyAmwellArchivalIntegrity(reportId, doctorAuth);
  } catch (err) {
    tamperDetected = true;
    assert.strictEqual(err.statusCode, 422, "Must be 422 Unprocessable Entity");
    assert.strictEqual(err.code, "ARCHIVAL_INTEGRITY_COMPROMISED", "Code must be ARCHIVAL_INTEGRITY_COMPROMISED");
  }
  assert.strictEqual(tamperDetected, true, "Tamper must be detected");

  // Restore hash
  table[reportId].immutabilityHash = originalHash;
});

// AMW-BE-10: Cross-patient access defense
runTest("AMW-BE-10", "Rejects unauthorized cross-patient archival queries with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  var genRes = backendService.generateReport(sampleCaseData, doctorAuth, { isEn: true });
  var reportId = genRes.report.id;

  var accessBlocked = false;
  try {
    backendService.getAmwellArchivalRecord(reportId, strangerPatientAuth);
  } catch (err) {
    accessBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(accessBlocked, true, "Stranger patient query must be blocked with 403");
});

// AMW-BE-11: Unauthenticated request defense
runTest("AMW-BE-11", "Rejects unauthenticated archival requests with 401 AUTHENTICATION_REQUIRED", function () {
  var unauthBlocked = false;
  try {
    backendService.getAmwellArchivalRecord("some_id", null);
  } catch (err) {
    unauthBlocked = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert.strictEqual(unauthBlocked, true, "Unauthenticated request must be rejected with 401");
});

// AMW-BE-12: Zero-PHI shielding for support role
runTest("AMW-BE-12", "Technical support role enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT]) in archival retrieval", function () {
  var genRes = backendService.generateReport(sampleCaseData, doctorAuth, { isEn: true });
  var reportId = genRes.report.id;

  var supportRes = backendService.getAmwellArchivalRecord(reportId, supportAuth);
  assert.strictEqual(supportRes.success, true);
  assert.strictEqual(supportRes.isRedacted, true);
  assert.strictEqual(supportRes.record.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supportRes.record.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supportRes.record.cloudObjectId, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supportRes.record.downloadProofUrl, "#");
  assert.strictEqual(supportRes.record.certificateUrl, "#");
});

// AMW-BE-13: Full audit trail logs creation, access, blocked deletion attempts, and integrity verification
runTest("AMW-BE-13", "Full non-repudiation audit trail logs creation, access, blocked deletion attempts, and integrity verification", function () {
  var auditLogs = backendService._getReportSecurityAuditEvents();
  assert.ok(Array.isArray(auditLogs) && auditLogs.length > 0, "Audit logs must not be empty");

  var eventsFound = {};
  for (var i = 0; i < auditLogs.length; i++) {
    eventsFound[auditLogs[i].eventType] = true;
  }

  assert.ok(eventsFound["AMWELL_ARCHIVAL_CREATED"], "AMWELL_ARCHIVAL_CREATED event must be logged");
  assert.ok(eventsFound["AMWELL_ARCHIVAL_ACCESS_GRANTED"], "AMWELL_ARCHIVAL_ACCESS_GRANTED event must be logged");
  assert.ok(eventsFound["AMWELL_ARCHIVAL_ACCESS_DENIED"], "AMWELL_ARCHIVAL_ACCESS_DENIED event must be logged");
  assert.ok(eventsFound["AMWELL_DELETION_ATTEMPT_BLOCKED"], "AMWELL_DELETION_ATTEMPT_BLOCKED event must be logged");
  assert.ok(eventsFound["AMWELL_INTEGRITY_VERIFIED"], "AMWELL_INTEGRITY_VERIFIED event must be logged");
  assert.ok(eventsFound["AMWELL_SUPPORT_PHI_REDACTED"], "AMWELL_SUPPORT_PHI_REDACTED event must be logged");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}

