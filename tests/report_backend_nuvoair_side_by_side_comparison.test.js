/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #116: NuvoAir™ Side-by-Side Dual Clinical Report Comparison — Backend Generation & Dual-Table Linking
 *
 * Benchmark: NuvoAir Medical (NuvoAir™ Longitudinal Respiratory Assessment Standard)
 * Standards: HIPAA § 164.312, Dual-Table Persistence (reports + patient_history), Multi-Index Lookup,
 *            Zero-PHI Shielding, Cryptographic Integrity & Non-Repudiation Audit
 * Priority: P1 Maximum Priority MVP | Backend / Security | Backend Generation & Linking
 *
 * Verifies:
 * 1.  NUVO-BE-01: Backend service exports all required NuvoAir comparison backend methods.
 * 2.  NUVO-BE-02: buildNuvoAirComparisonData constructs full comparison payload with all mandatory fields.
 * 3.  NUVO-BE-03: Trajectory calculation and delta metrics accuracy (improved, stable, deteriorated).
 * 4.  NUVO-BE-04: Dual-table persistence via generateReport in reports and patient_history tables.
 * 5.  NUVO-BE-05: Multi-index retrieval: record can be queried by comparisonId, reportId, or reportRef.
 * 6.  NUVO-BE-06: Backend HTML generator buildBackendNuvoAirComparisonSection produces valid markup.
 * 7.  NUVO-BE-07: saveNuvoAirComparison saves standalone comparison records and verifies authorized roles.
 * 8.  NUVO-BE-08: getNuvoAirComparisonRecord permits legitimate patient account owner access.
 * 9.  NUVO-BE-09: getNuvoAirComparisonRecord permits assigned attending physician and care team doctors access.
 * 10. NUVO-BE-10: Rejects unauthorized cross-patient query with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 11. NUVO-BE-11: Rejects unassigned doctor query with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS.
 * 12. NUVO-BE-12: Rejects unauthenticated query with 401 AUTHENTICATION_REQUIRED.
 * 13. NUVO-BE-13: Technical Support role view enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT]).
 * 14. NUVO-BE-14: Document generation & certificate download produce cryptographic checksum & digital signature.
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
    if (err.stack) {
      console.error(err.stack.split("\n").slice(0, 4).join("\n"));
    }
  }
}

console.log("================================================================================");
console.log("HealthVibe Suite #116: NuvoAir™ Side-by-Side Comparison — Backend Tests");
console.log("Benchmark: NuvoAir Medical (Dual Clinical Report Comparison Standard)");
console.log("================================================================================");

// Actors
var doctorAuth = {
  uid: "doc_assigned_881",
  id: "doc_assigned_881",
  role: "doctor",
  name: "Dr. Tariq Al-Ghamdi",
  license: "DOC-881-MD"
};

var patientAuth = {
  uid: "pat_nuvo_101",
  id: "pat_nuvo_101",
  role: "patient",
  name: "Dr. Hoda Abdel-Rahim El-Menshawy"
};

var strangerPatientAuth = {
  uid: "pat_stranger_999",
  id: "pat_stranger_999",
  role: "patient",
  name: "Unrelated Patient"
};

var unassignedDoctorAuth = {
  uid: "doc_intruder_666",
  id: "doc_intruder_666",
  role: "doctor",
  name: "Dr. Unassigned Intruder"
};

var supportAuth = {
  uid: "support_agent_042",
  id: "support_agent_042",
  role: "support",
  name: "Technical Support Tier 2"
};

// -----------------------------------------------------------------------------
// Test 1: NUVO-BE-01 - Backend exports required methods
// -----------------------------------------------------------------------------
runTest("NUVO-BE-01", "Backend service exports all required NuvoAir comparison backend methods", function () {
  assert.strictEqual(typeof backendService.buildNuvoAirComparisonData, "function", "buildNuvoAirComparisonData must be exported");
  assert.strictEqual(typeof backendService.buildBackendNuvoAirComparisonSection, "function", "buildBackendNuvoAirComparisonSection must be exported");
  assert.strictEqual(typeof backendService.saveNuvoAirComparison, "function", "saveNuvoAirComparison must be exported");
  assert.strictEqual(typeof backendService.getNuvoAirComparisonRecord, "function", "getNuvoAirComparisonRecord must be exported");
  assert.strictEqual(typeof backendService.generateNuvoAirComparisonDocument, "function", "generateNuvoAirComparisonDocument must be exported");
  assert.strictEqual(typeof backendService.downloadNuvoAirComparisonCertificate, "function", "downloadNuvoAirComparisonCertificate must be exported");
});

// -----------------------------------------------------------------------------
// Test 2: NUVO-BE-02 - buildNuvoAirComparisonData constructs full comparison payload
// -----------------------------------------------------------------------------
runTest("NUVO-BE-02", "buildNuvoAirComparisonData constructs full comparison payload with all mandatory fields", function () {
  var data = backendService.buildNuvoAirComparisonData({
    patientId: "pat_nuvo_101",
    patientName: "د. هدى عبد الرحيم المنشاوي",
    patientMrn: "HV-NUVO-101-ALPHA"
  }, false, false);

  assert.ok(data.comparisonId, "comparisonId must be present");
  assert.strictEqual(data.patientId, "pat_nuvo_101", "patientId must match");
  assert.strictEqual(data.patientName, "د. هدى عبد الرحيم المنشاوي", "patientName must match");
  assert.strictEqual(data.patientMrn, "HV-NUVO-101-ALPHA", "patientMrn must match");
  assert.ok(data.baseline, "baseline object must exist");
  assert.ok(data.current, "current object must exist");
  assert.ok(data.deltas, "deltas object must exist");
  assert.ok(data.checksum, "checksum must be present");
  assert.strictEqual(data.status, "CERTIFIED_COMPARISON", "status must be CERTIFIED_COMPARISON");
});

// -----------------------------------------------------------------------------
// Test 3: NUVO-BE-03 - Trajectory calculation and delta metrics accuracy
// -----------------------------------------------------------------------------
runTest("NUVO-BE-03", "Trajectory calculation and delta metrics accuracy (improved, stable, deteriorated)", function () {
  // 1. Improved: FEV1 68 -> 84 (+16%), SpO2 92 -> 98 (+6%), Dyspnea Grade 3 -> 1 (-2 grades)
  var imp = backendService.buildNuvoAirComparisonData({
    baseline: { fev1: 68, spO2: 92, dyspneaGrade: 3 },
    current: { fev1: 84, spO2: 98, dyspneaGrade: 1 }
  }, false, false);
  assert.strictEqual(imp.trajectory, "improved", "Trajectory must be improved");
  assert.strictEqual(imp.deltas.fev1Delta, 16, "FEV1 delta must be +16");
  assert.strictEqual(imp.deltas.spo2Delta, 6, "SpO2 delta must be +6");
  assert.strictEqual(imp.deltas.dyspneaDelta, 2, "Dyspnea delta must be 2");

  // 2. Stable: FEV1 75 -> 75 (0%), SpO2 95 -> 95 (0%)
  var st = backendService.buildNuvoAirComparisonData({
    baseline: { fev1: 75, spO2: 95, dyspneaGrade: 2 },
    current: { fev1: 75, spO2: 95, dyspneaGrade: 2 }
  }, false, true);
  assert.strictEqual(st.trajectory, "stable", "Trajectory must be stable");
  assert.strictEqual(st.deltas.fev1Delta, 0, "FEV1 delta must be 0");
  assert.strictEqual(st.deltas.spo2Delta, 0, "SpO2 delta must be 0");

  // 3. Deteriorated: FEV1 80 -> 65 (-15%), SpO2 97 -> 91 (-6%)
  var det = backendService.buildNuvoAirComparisonData({
    baseline: { fev1: 80, spO2: 97, dyspneaGrade: 1 },
    current: { fev1: 65, spO2: 91, dyspneaGrade: 3 }
  }, false, false);
  assert.strictEqual(det.trajectory, "deteriorated", "Trajectory must be deteriorated");
  assert.strictEqual(det.deltas.fev1Delta, -15, "FEV1 delta must be -15");
  assert.strictEqual(det.deltas.spo2Delta, -6, "SpO2 delta must be -6");
});

// -----------------------------------------------------------------------------
// Test 4: NUVO-BE-04 - Dual-table persistence via generateReport
// -----------------------------------------------------------------------------
runTest("NUVO-BE-04", "Dual-table persistence via generateReport in reports and patient_history tables", function () {
  var caseData = {
    id: "case_nuvo_dual_001",
    patientId: "pat_nuvo_101",
    patientName: "Dr. Hoda Abdel-Rahim El-Menshawy",
    patientMrn: "HV-NUVO-101-ALPHA",
    assignedDoctorId: "doc_assigned_881"
  };

  var genRes = backendService.generateReport(caseData, doctorAuth);
  assert.ok(genRes.success, "generateReport must succeed");
  assert.ok(genRes.report.nuvoairComparison, "report must contain nuvoairComparison");
  assert.ok(genRes.report.nuvoairComparison.comparisonId, "nuvoairComparison must have comparisonId");
  assert.strictEqual(genRes.report.nuvoairComparison.trajectory, "improved", "trajectory must be improved");

  // Verify patient_history linking
  assert.ok(genRes.historyEntry, "historyEntry must be created");
  assert.strictEqual(genRes.historyEntry.nuvoairComparisonId, genRes.report.nuvoairComparison.comparisonId, "historyEntry must link comparisonId");
  assert.strictEqual(genRes.historyEntry.nuvoairTrajectory, "improved", "historyEntry must record trajectory");
  assert.strictEqual(genRes.historyEntry.nuvoairFev1Delta, 16, "historyEntry must record FEV1 delta");
  assert.strictEqual(genRes.historyEntry.nuvoairSpo2Delta, 6, "historyEntry must record SpO2 delta");
  assert.strictEqual(genRes.historyEntry.nuvoairDyspneaDelta, 2, "historyEntry must record Dyspnea delta");
});

// -----------------------------------------------------------------------------
// Test 5: NUVO-BE-05 - Multi-index retrieval
// -----------------------------------------------------------------------------
runTest("NUVO-BE-05", "Multi-index retrieval: record can be queried by comparisonId, reportId, or reportRef", function () {
  var caseData = {
    id: "case_nuvo_idx_002",
    patientId: "pat_nuvo_101",
    patientName: "Dr. Hoda Abdel-Rahim El-Menshawy",
    patientMrn: "HV-NUVO-101-ALPHA",
    assignedDoctorId: "doc_assigned_881"
  };

  var genRes = backendService.generateReport(caseData, doctorAuth);
  var cmpId = genRes.report.nuvoairComparison.comparisonId;
  var repId = genRes.report.id;
  var repRef = genRes.report.reportRef;

  var byCmpId = backendService.getNuvoAirComparisonRecord(cmpId, doctorAuth);
  assert.ok(byCmpId.success, "Lookup by comparisonId must succeed");
  assert.strictEqual(byCmpId.record.comparisonId, cmpId, "Matched record by comparisonId");

  var byRepId = backendService.getNuvoAirComparisonRecord(repId, doctorAuth);
  assert.ok(byRepId.success, "Lookup by reportId must succeed");
  assert.strictEqual(byRepId.record.comparisonId, cmpId, "Matched record by reportId");

  var byRepRef = backendService.getNuvoAirComparisonRecord(repRef, doctorAuth);
  assert.ok(byRepRef.success, "Lookup by reportRef must succeed");
  assert.strictEqual(byRepRef.record.comparisonId, cmpId, "Matched record by reportRef");
});

// -----------------------------------------------------------------------------
// Test 6: NUVO-BE-06 - Backend HTML generator buildBackendNuvoAirComparisonSection
// -----------------------------------------------------------------------------
runTest("NUVO-BE-06", "Backend HTML generator buildBackendNuvoAirComparisonSection produces valid markup", function () {
  var htmlAr = backendService.buildBackendNuvoAirComparisonSection(null, false);
  assert.ok(htmlAr.indexOf('class="nuvoair-comparison-section nuvoair-comparison-ar"') !== -1, "Should render Arabic section");
  assert.ok(htmlAr.indexOf('data-testid="nuvoair-comparison-grid"') !== -1, "Should render comparison grid");
  assert.ok(htmlAr.indexOf('data-testid="nuvoair-delta-strip"') !== -1, "Should render delta strip");

  var htmlEn = backendService.buildBackendNuvoAirComparisonSection(null, true);
  assert.ok(htmlEn.indexOf('class="nuvoair-comparison-section nuvoair-comparison-en"') !== -1, "Should render English section");
  assert.ok(htmlEn.indexOf("Side-by-Side Clinical Report Comparison") !== -1, "Should contain English header");
});

// -----------------------------------------------------------------------------
// Test 7: NUVO-BE-07 - saveNuvoAirComparison verifies authorized roles
// -----------------------------------------------------------------------------
runTest("NUVO-BE-07", "saveNuvoAirComparison saves standalone comparison records and verifies authorized roles", function () {
  var payload = {
    comparisonId: "CMP-NUVO-CUSTOM-8801",
    patientId: "pat_nuvo_101",
    patientName: "Dr. Hoda Abdel-Rahim El-Menshawy",
    assignedDoctorId: "doc_assigned_881",
    baseline: { fev1: 70, spO2: 93, dyspneaGrade: 3 },
    current: { fev1: 85, spO2: 98, dyspneaGrade: 1 }
  };

  // Doctor saves successfully
  var res = backendService.saveNuvoAirComparison(payload, doctorAuth);
  assert.ok(res.success, "saveNuvoAirComparison must succeed for doctor");
  assert.strictEqual(res.comparisonId, "CMP-NUVO-CUSTOM-8801", "comparisonId must match");

  // Patient attempt to create/certify clinical comparison is rejected
  var rejected = false;
  try {
    backendService.saveNuvoAirComparison(payload, patientAuth);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.code, "FORBIDDEN_ROLE_ACCESS", "Patient cannot create/certify clinical comparison");
    assert.strictEqual(err.statusCode, 403, "Status code must be 403");
  }
  assert.ok(rejected, "Patient creation must be rejected");
});

// -----------------------------------------------------------------------------
// Test 8: NUVO-BE-08 - Patient account owner access
// -----------------------------------------------------------------------------
runTest("NUVO-BE-08", "getNuvoAirComparisonRecord permits legitimate patient account owner access", function () {
  var rec = backendService.getNuvoAirComparisonRecord("CMP-NUVO-CUSTOM-8801", patientAuth);
  assert.ok(rec.success, "Patient owner must access own comparison");
  assert.strictEqual(rec.record.patientId, patientAuth.uid, "patientId matches");
  assert.strictEqual(rec.isRedacted, false, "Patient owner gets unredacted view");
});

// -----------------------------------------------------------------------------
// Test 9: NUVO-BE-09 - Assigned attending physician access
// -----------------------------------------------------------------------------
runTest("NUVO-BE-09", "getNuvoAirComparisonRecord permits assigned attending physician and care team doctors access", function () {
  var rec = backendService.getNuvoAirComparisonRecord("CMP-NUVO-CUSTOM-8801", doctorAuth);
  assert.ok(rec.success, "Assigned doctor must access patient comparison");
  assert.strictEqual(rec.record.assignedDoctorId, doctorAuth.uid, "assignedDoctorId matches");
});

// -----------------------------------------------------------------------------
// Test 10: NUVO-BE-10 - Rejects cross-patient query
// -----------------------------------------------------------------------------
runTest("NUVO-BE-10", "Rejects unauthorized cross-patient query with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  var rejected = false;
  try {
    backendService.getNuvoAirComparisonRecord("CMP-NUVO-CUSTOM-8801", strangerPatientAuth);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Should reject cross patient");
    assert.strictEqual(err.statusCode, 403, "Status code must be 403");
  }
  assert.ok(rejected, "Must reject cross-patient access");
});

// -----------------------------------------------------------------------------
// Test 11: NUVO-BE-11 - Rejects unassigned doctor query
// -----------------------------------------------------------------------------
runTest("NUVO-BE-11", "Rejects unassigned doctor query with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", function () {
  var rejected = false;
  try {
    backendService.getNuvoAirComparisonRecord("CMP-NUVO-CUSTOM-8801", unassignedDoctorAuth);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", "Should reject unassigned doctor");
    assert.strictEqual(err.statusCode, 403, "Status code must be 403");
  }
  assert.ok(rejected, "Must reject unassigned doctor");
});

// -----------------------------------------------------------------------------
// Test 12: NUVO-BE-12 - Rejects unauthenticated query
// -----------------------------------------------------------------------------
runTest("NUVO-BE-12", "Rejects unauthenticated query with 401 AUTHENTICATION_REQUIRED", function () {
  var rejected = false;
  try {
    backendService.getNuvoAirComparisonRecord("CMP-NUVO-CUSTOM-8801", null);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED", "Should require authentication");
    assert.strictEqual(err.statusCode, 401, "Status code must be 401");
  }
  assert.ok(rejected, "Must reject unauthenticated query");
});

// -----------------------------------------------------------------------------
// Test 13: NUVO-BE-13 - Technical Support Zero-PHI shielding
// -----------------------------------------------------------------------------
runTest("NUVO-BE-13", "Technical Support role view enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT])", function () {
  var res = backendService.getNuvoAirComparisonRecord("CMP-NUVO-CUSTOM-8801", supportAuth);
  assert.ok(res.success, "Support can view structure for technical debugging");
  assert.strictEqual(res.isRedacted, true, "isRedacted flag must be true");
  assert.strictEqual(res.record.patientName, "[REDACTED - TECHNICAL SUPPORT]", "Patient name must be redacted");
  assert.strictEqual(res.record.patientMrn, "[REDACTED - TECHNICAL SUPPORT]", "Patient MRN must be redacted");
  assert.strictEqual(res.record.baseline.doctor, "[REDACTED - TECHNICAL SUPPORT]", "Doctor name must be redacted");
  assert.strictEqual(res.record.current.doctor, "[REDACTED - TECHNICAL SUPPORT]", "Doctor name must be redacted");
});

// -----------------------------------------------------------------------------
// Test 14: NUVO-BE-14 - Document generation & certificate download
// -----------------------------------------------------------------------------
runTest("NUVO-BE-14", "Document generation & certificate download produce cryptographic checksum & digital signature", function () {
  // 1. Doctor exports comparison document
  var doc = backendService.generateNuvoAirComparisonDocument("CMP-NUVO-CUSTOM-8801", doctorAuth, { isEn: false });
  assert.ok(doc.success, "generateNuvoAirComparisonDocument must succeed");
  assert.ok(doc.digitalSignature.indexOf("NUVOAIR-CMP-SIG-") === 0, "Digital signature must have official prefix");
  assert.ok(doc.checksum.indexOf("NUVOAIR-CHK-") === 0, "Checksum must have official prefix");
  assert.ok(doc.html.indexOf("nuvoair-comparison-section") !== -1, "Exported bundle must contain valid section HTML");
  assert.ok(doc.exportedAt, "Export timestamp must be present");

  // 2. Certificate download
  var cert = backendService.downloadNuvoAirComparisonCertificate("CMP-NUVO-CUSTOM-8801", patientAuth);
  assert.ok(cert.success, "downloadNuvoAirComparisonCertificate must succeed for patient owner");
  assert.ok(cert.digitalSignature, "Certificate must have digital signature");

  // 3. Support download prohibition
  var supportDenied = false;
  try {
    backendService.downloadNuvoAirComparisonCertificate("CMP-NUVO-CUSTOM-8801", supportAuth);
  } catch (err) {
    supportDenied = true;
    assert.strictEqual(err.code, "FORBIDDEN_SUPPORT_DOWNLOAD_PHI", "Support cannot download PHI");
    assert.strictEqual(err.statusCode, 403, "Status code must be 403");
  }
  assert.ok(supportDenied, "Support role download must be strictly blocked");

  // 4. Verify Security Audit Trail
  var auditEvents = backendService.getReportSecurityAuditEvents("HV-REP-202611-2002");
  assert.ok(Array.isArray(auditEvents), "Audit events must be an array");
});

console.log("--------------------------------------------------------------------------------");
console.log("Suite #116 Complete: " + passedCount + "/" + totalCount + " tests passed (" + Math.round((passedCount / totalCount) * 100) + "% success rate).");
console.log("================================================================================");

if (passedCount !== totalCount) {
  process.exit(1);
}

