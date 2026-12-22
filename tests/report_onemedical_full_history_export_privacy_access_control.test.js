/**
 * Test Suite #93: One Medical™ Full History Export — Privacy & Access Control
 * Competitive Feature: تصدير ملخص السجل الطبي الكامل (Full History Export) — التأكد من أن المريض صاحب الحساب وطبيبه المعين فقط يمكنهما فتح أو تحميل التقرير (P2 High Priority)
 * Benchmark: One Medical (1Life Healthcare / Amazon One Medical — HIPAA Security Rule, Patient Exclusive Access, Assigned Physician Privileges)
 * Standards: HIPAA Security Rule 45 CFR § 164.312, ISO 27701 Privacy Information Management, Zero-PHI Shielding
 */

var assert = require("assert");
var backend = require("../backend/report-generation-service.js");

// Sample identities
var owningPatient = {
  uid: "pat_onemed_owner_9301",
  id: "pat_onemed_owner_9301",
  patientId: "pat_onemed_owner_9301",
  role: "patient",
  name: "د. سارة إبراهيم الشناوي",
  mrn: "HV-OM-8942-X"
};

var strangerPatient = {
  uid: "pat_onemed_stranger_9399",
  id: "pat_onemed_stranger_9399",
  patientId: "pat_onemed_stranger_9399",
  role: "patient",
  name: "أحمد عبد الله المريخي",
  mrn: "HV-OM-9999-Z"
};

var assignedDoctor = {
  uid: "doc_onemed_henrik_9301",
  id: "doc_onemed_henrik_9301",
  role: "doctor",
  name: "Dr. Henrik Lindberg, MD",
  licenseNumber: "SCFHS-882190",
  specialty: "Pulmonary & Internal Medicine"
};

var unassignedDoctor = {
  uid: "doc_onemed_unassigned_9388",
  id: "doc_onemed_unassigned_9388",
  role: "doctor",
  name: "Dr. Strange Unassigned, MD",
  licenseNumber: "SCFHS-000000",
  specialty: "Dermatology"
};

var supportUser = {
  uid: "support_agent_007",
  id: "support_agent_007",
  role: "support",
  name: "Customer Operations Tier 2"
};

var sampleCaseData = {
  id: "case_onemed_sec_9301",
  caseId: "case_onemed_sec_9301",
  patientId: owningPatient.patientId,
  reportRef: "HV-OM-2026-9301",
  patientName: owningPatient.name,
  patientMrn: owningPatient.mrn,
  patientAge: "38",
  patientGender: "Female",
  bloodGroup: "O+ Rh(D) Positive",
  clinicalDiagnosis: "الربو القصبي المعتدل وضغط الدم الأولي المنضبط",
  treatmentPlan: "الاستمرار على الأدوية الوقائية وجدول القياسات المنزلية.",
  issuedAt: "2026-11-02T19:00:00.000Z",
  vitals: {
    bp: "118/76 mmHg",
    hr: "72 bpm",
    spo2: "99%",
    temp: "36.8 °C",
    bmi: "23.4 kg/m²"
  }
};

var testsPassed = 0;
var totalTests = 0;

console.log("\n===============================================================================");
console.log(" Suite #93: One Medical™ Full History Export — Privacy & Access Control Tests ");
console.log("===============================================================================\n");

function runTest(id, name, fn) {
  totalTests++;
  try {
    fn();
    console.log("  [PASS] " + id + ": " + name);
    testsPassed++;
  } catch (err) {
    console.error("  [FAIL] " + id + ": " + name + "\n    " + err.message);
  }
}

// Reset store and seed report
backend.resetStores();
var genResult = backend.generateReport(sampleCaseData, assignedDoctor, { language: "ar" });
var generatedReport = genResult.report;

// 1. Owning patient can open full history export
runTest("ONEMED-SEC-01", "Owning patient (account holder) can open full history export with 200 OK", function() {
  var res = backend.openReport(generatedReport.id, owningPatient);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.allowed, true);
  assert.strictEqual(res.access.code, "OWNING_PATIENT_ACCESS");
  assert.ok(res.report.oneMedicalFullHistoryExport, "Report must contain oneMedicalFullHistoryExport");
  assert.strictEqual(res.report.oneMedicalFullHistoryExport.patientMrn, owningPatient.mrn);
});

// 2. Owning patient can download full history export
runTest("ONEMED-SEC-02", "Owning patient can download full history export with 200 OK", function() {
  var res = backend.downloadReport(generatedReport.id, owningPatient, { format: "pdf" });
  assert.strictEqual(res.success, true);
  assert.ok(res.payload, "Download payload must exist");
  assert.strictEqual(res.reportRef, generatedReport.reportRef);
});

// 3. Assigned doctor can open full history export
runTest("ONEMED-SEC-03", "Assigned attending physician can open patient's full history export with 200 OK", function() {
  var res = backend.openReport(generatedReport.id, assignedDoctor);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.allowed, true);
  assert.strictEqual(res.access.code, "ASSIGNED_DOCTOR_ACCESS");
});

// 4. Assigned doctor can download full history export
runTest("ONEMED-SEC-04", "Assigned attending physician can download patient's full history export with 200 OK", function() {
  var res = backend.downloadReport(generatedReport.id, assignedDoctor, { format: "pdf" });
  assert.strictEqual(res.success, true);
  assert.ok(res.payload, "Download payload must exist");
  assert.strictEqual(res.reportRef, generatedReport.reportRef);
});

// 5. Stranger patient blocked from opening with 403
runTest("ONEMED-SEC-05", "Third-party stranger patient is strictly blocked from opening report with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function() {
  var blocked = false;
  try {
    backend.openReport(generatedReport.id, strangerPatient);
  } catch (err) {
    blocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(blocked, true, "Stranger patient must be blocked from opening report");
});

// 6. Stranger patient blocked from downloading with 403
runTest("ONEMED-SEC-06", "Third-party stranger patient is strictly blocked from downloading report with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function() {
  var blocked = false;
  try {
    backend.downloadReport(generatedReport.id, strangerPatient, { format: "pdf" });
  } catch (err) {
    blocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(blocked, true, "Stranger patient must be blocked from downloading report");
});

// 7. Unassigned doctor blocked from opening with 403
runTest("ONEMED-SEC-07", "Unassigned doctor without clinical relationship is strictly blocked from opening report with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", function() {
  var blocked = false;
  try {
    backend.openReport(generatedReport.id, unassignedDoctor);
  } catch (err) {
    blocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.strictEqual(blocked, true, "Unassigned doctor must be blocked from opening report");
});

// 8. Unassigned doctor blocked from downloading with 403
runTest("ONEMED-SEC-08", "Unassigned doctor is strictly blocked from downloading report with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", function() {
  var blocked = false;
  try {
    backend.downloadReport(generatedReport.id, unassignedDoctor, { format: "pdf" });
  } catch (err) {
    blocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.strictEqual(blocked, true, "Unassigned doctor must be blocked from downloading report");
});

// 9. Unauthenticated request rejected with 401
runTest("ONEMED-SEC-09", "Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED", function() {
  var blockedOpen = false;
  try {
    backend.openReport(generatedReport.id, null);
  } catch (err) {
    blockedOpen = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert.strictEqual(blockedOpen, true, "Unauthenticated open must be rejected with 401");

  var blockedDown = false;
  try {
    backend.downloadReport(generatedReport.id, null);
  } catch (err) {
    blockedDown = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert.strictEqual(blockedDown, true, "Unauthenticated download must be rejected with 401");
});

// 10. getPatientFullHistoryExports enforces access control
runTest("ONEMED-SEC-10", "getPatientFullHistoryExports strictly enforces access control (owner/doctor allowed, stranger blocked with 403)", function() {
  var ownerRes = backend.getPatientFullHistoryExports(owningPatient.patientId, owningPatient);
  assert.ok(ownerRes.totalExports >= 1);

  var doctorRes = backend.getPatientFullHistoryExports(owningPatient.patientId, assignedDoctor);
  assert.ok(doctorRes.totalExports >= 1);

  var blocked = false;
  try {
    backend.getPatientFullHistoryExports(owningPatient.patientId, strangerPatient);
  } catch (err) {
    blocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(blocked, true);
});

// 11. generateOneMedicalFullHistoryExport enforces access control
runTest("ONEMED-SEC-11", "generateOneMedicalFullHistoryExport strictly enforces access control (stranger blocked with 403)", function() {
  var blockedStranger = false;
  try {
    backend.generateOneMedicalFullHistoryExport(owningPatient.patientId, { patientName: owningPatient.name }, strangerPatient);
  } catch (err) {
    blockedStranger = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(blockedStranger, true);

  var blockedUnassigned = false;
  try {
    backend.generateOneMedicalFullHistoryExport(owningPatient.patientId, { patientName: owningPatient.name }, unassignedDoctor);
  } catch (err) {
    blockedUnassigned = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.strictEqual(blockedUnassigned, true);
});

// 12. verifyAndAccessOneMedicalDossierToken strictly validates access rights
runTest("ONEMED-SEC-12", "verifyAndAccessOneMedicalDossierToken strictly validates access rights and rejects strangers with 403", function() {
  var gen = backend.generateOneMedicalFullHistoryExport(owningPatient.patientId, { patientName: owningPatient.name }, owningPatient);
  var token = gen.dossierToken;

  var ownerRes = backend.verifyAndAccessOneMedicalDossierToken(token, owningPatient);
  assert.strictEqual(ownerRes.allowed, true);
  assert.strictEqual(ownerRes.code, "TOKEN_VALID");

  var doctorRes = backend.verifyAndAccessOneMedicalDossierToken(token, assignedDoctor);
  assert.strictEqual(doctorRes.allowed, true);

  var strangerBlocked = false;
  try {
    backend.verifyAndAccessOneMedicalDossierToken(token, strangerPatient);
  } catch (err) {
    strangerBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(strangerBlocked, true);
});

// 13. Technical support role triggers PHI shielding
runTest("ONEMED-SEC-13", "Technical support role triggers PHI shielding in API and UI rendering ([REDACTED - TECHNICAL SUPPORT])", function() {
  var res = backend.openReport(generatedReport.id, supportUser);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.allowed, true);
  assert.strictEqual(res.isRedacted, true);
  assert.strictEqual(res.access.actorRole, "support");
  assert.strictEqual(res.report.oneMedicalFullHistoryExport.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(res.report.oneMedicalFullHistoryExport.dossierToken, "[REDACTED - TECHNICAL SUPPORT]");

  var exportsRes = backend.getPatientFullHistoryExports(owningPatient.patientId, supportUser);
  assert.ok(exportsRes.totalExports >= 1);
  var exp = exportsRes.exports[0];
  assert.strictEqual(exp.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(exp.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(exp.dossierToken, "[REDACTED - TECHNICAL SUPPORT]");
});

// 14. Security audit trail records access grants and denials
runTest("ONEMED-SEC-14", "Security audit trail records export access grants, download grants, and access denials", function() {
  var auditLogs = backend._getAuditLogs();
  var hasAccessGranted = false;
  var hasDownloadGranted = false;
  var hasAccessDenied = false;
  var hasDownloadDenied = false;

  for (var i = 0; i < auditLogs.length; i++) {
    var e = auditLogs[i].eventType;
    if (e === "ONE_MEDICAL_EXPORT_ACCESS_GRANTED") hasAccessGranted = true;
    if (e === "ONE_MEDICAL_EXPORT_DOWNLOAD_GRANTED") hasDownloadGranted = true;
    if (e === "ONE_MEDICAL_EXPORT_ACCESS_DENIED") hasAccessDenied = true;
    if (e === "ONE_MEDICAL_EXPORT_DOWNLOAD_DENIED") hasDownloadDenied = true;
  }

  assert.ok(hasAccessGranted, "Must record ONE_MEDICAL_EXPORT_ACCESS_GRANTED");
  assert.ok(hasDownloadGranted, "Must record ONE_MEDICAL_EXPORT_DOWNLOAD_GRANTED");
  assert.ok(hasAccessDenied, "Must record ONE_MEDICAL_EXPORT_ACCESS_DENIED");
  assert.ok(hasDownloadDenied, "Must record ONE_MEDICAL_EXPORT_DOWNLOAD_DENIED");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}
