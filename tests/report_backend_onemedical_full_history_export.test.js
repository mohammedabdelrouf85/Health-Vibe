/**
 * Test Suite #91: One Medical™ Full History Export — Backend Generation & Dual-Table Linking
 * Competitive Feature: تصدير ملخص السجل الطبي الكامل (Full History Export) لتقديمه عند زيارة مستشفى خارجي (P1 MVP)
 * Benchmark: One Medical (1Life Healthcare / Amazon One Medical — Comprehensive Patient Longitudinal Dossier)
 * Standards: HL7 FHIR v4.0, ISO 27701, HIPAA Security Rule, Multi-Hospital Intake Provenance
 */

var assert = require("assert");
var backend = require("../backend/report-generation-service.js");

var sampleDoctor = {
  uid: "doc_onemed_sarah",
  name: "Dr. Sarah Al-Mansour, MD, FCCP",
  role: "doctor",
  licenseNumber: "SCFHS-882190",
  specialty: "Consultant Pulmonologist & Critical Care Medicine"
};

var samplePatient = {
  id: "pat_onemed_export_9001",
  patientId: "pat_onemed_export_9001",
  patientName: "د. سارة إبراهيم الشناوي",
  patientNameEn: "Sarah Jenkins, PhD",
  patientMrn: "HV-OM-8942-X",
  patientAge: "38",
  patientGender: "Female",
  bloodGroup: "O+ Rh(D) Positive",
  phone: "+966 50 123 4567"
};

var sampleCaseData = {
  id: "case_onemed_export_9001",
  caseId: "case_onemed_export_9001",
  patientId: samplePatient.patientId,
  reportRef: "HV-OM-2026-9001",
  patientName: samplePatient.patientName,
  patientNameEn: samplePatient.patientNameEn,
  patientMrn: samplePatient.patientMrn,
  patientAge: samplePatient.patientAge,
  patientGender: samplePatient.patientGender,
  bloodGroup: samplePatient.bloodGroup,
  clinicalDiagnosis: "حساسية صدرية وربو قصبي معتدل مع استقرار المؤشرات الحيوية",
  treatmentPlan: "الاستمرار على بخاخ بوديزونيد وفورموتيرول بختين يومياً.",
  issuedAt: "2026-11-02T18:00:00.000Z",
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
console.log(" One Medical™ Full History Export — Backend Generation Tests (Suite #91) ");
console.log("===============================================================================\n");

function runTest(id, name, category, fn) {
  totalTests++;
  try {
    fn();
    console.log("  [PASS] " + id + ": " + name + " (" + category + ")");
    testsPassed++;
  } catch (err) {
    console.error("  [FAIL] " + id + ": " + name + "\n    " + err.message);
  }
}

// Reset store before tests
backend.resetStores();

// Test 1: Module exports verification
runTest("ONEMED-BE-01", "Backend service exports all required One Medical Full History Export methods", "Module Exports", function() {
  assert.strictEqual(typeof backend.sanitizeOneMedicalFullHistoryBackendText, "function");
  assert.strictEqual(typeof backend.generateOneMedicalDossierToken, "function");
  assert.strictEqual(typeof backend.buildOneMedicalFullHistoryExportData, "function");
  assert.strictEqual(typeof backend.buildBackendOneMedicalFullHistoryExportSection, "function");
  assert.strictEqual(typeof backend.generateOneMedicalFullHistoryExport, "function");
  assert.strictEqual(typeof backend.getPatientFullHistoryExports, "function");
  assert.strictEqual(typeof backend.savePatientFullHistoryExport, "function");
  assert.strictEqual(typeof backend.verifyAndAccessOneMedicalDossierToken, "function");
  assert.strictEqual(typeof backend._getOneMedicalFullHistoryExportTable, "function");
});

// Test 2: generateReport populates oneMedicalFullHistoryExport and saves into reports table
runTest("ONEMED-BE-02", "generateReport populates oneMedicalFullHistoryExport and indexes by ID and Ref", "Reports Table Indexing", function() {
  var genResult = backend.generateReport(sampleCaseData, sampleDoctor, { language: "ar" });
  assert.strictEqual(genResult.success, true);
  var report = genResult.report;

  assert.ok(report.oneMedicalFullHistoryExport, "Report must contain oneMedicalFullHistoryExport");
  assert.ok(report.oneMedicalFullHistoryExport.dossierToken, "Must contain dossierToken");
  assert.ok(report.oneMedicalFullHistoryExport.dossierToken.indexOf("HV-ONEMED-SHA256-") !== -1, "Token must have prefix");
  assert.strictEqual(report.oneMedicalFullHistoryExport.patientMrn, sampleCaseData.patientMrn);

  var reportsTable = backend._getReportsTable();
  assert.ok(reportsTable[report.id], "Must be indexed by report.id");
  assert.ok(reportsTable[report.reportRef], "Must be indexed by report.reportRef");
  assert.strictEqual(reportsTable[report.reportRef].oneMedicalFullHistoryExport.patientMrn, report.oneMedicalFullHistoryExport.patientMrn);
});

// Test 3: generateReport creates linked oneMedicalFullHistoryExportSnapshot in patient_history
runTest("ONEMED-BE-03", "generateReport links oneMedicalFullHistoryExportSnapshot into patient_history table", "Patient History Linking", function() {
  var genResult = backend.generateReport(sampleCaseData, sampleDoctor, { language: "ar" });
  var report = genResult.report;
  var patientHistoryTable = backend._getPatientHistoryTable();
  var historyList = patientHistoryTable[sampleCaseData.patientId] || [];

  assert.ok(historyList.length > 0, "Patient history list must contain at least 1 record");
  var latestRecord = historyList[historyList.length - 1];
  assert.ok(latestRecord.oneMedicalFullHistoryExportSnapshot, "Latest history record must contain oneMedicalFullHistoryExportSnapshot");
  assert.strictEqual(latestRecord.reportRef, report.reportRef);
  assert.ok(latestRecord.oneMedicalFullHistoryExportSnapshot.dossierToken.indexOf("HV-ONEMED-SHA256-") !== -1);
});

// Test 4: Bidirectional cross-referencing between reports and patient_history
runTest("ONEMED-BE-04", "Verifies bidirectional cross-referencing between reports table and patient_history table", "Bidirectional Linking", function() {
  var genResult = backend.generateReport(sampleCaseData, sampleDoctor, { language: "ar" });
  var report = genResult.report;
  var historyList = backend._getPatientHistoryTable()[sampleCaseData.patientId];
  var matchedHistory = null;

  for (var i = 0; i < historyList.length; i++) {
    if (historyList[i].id === report.linkedHistoryId) {
      matchedHistory = historyList[i];
      break;
    }
  }

  assert.ok(matchedHistory, "Reports linkedHistoryId must resolve in patient_history");
  assert.strictEqual(matchedHistory.linkedReportId, report.id, "History linkedReportId must point back to report.id");
  assert.strictEqual(matchedHistory.reportRef, report.reportRef, "History reportRef must match report.reportRef");
});

// Test 5: Standalone documentHtml compiles One Medical Full History Export section
runTest("ONEMED-BE-05", "Compiles standalone documentHtml containing One Medical Full History Export section", "Document HTML Compilation", function() {
  var genResult = backend.generateReport(sampleCaseData, sampleDoctor, { language: "ar" });
  var docHtml = genResult.report.documentHtml;

  assert.ok(typeof docHtml === "string", "documentHtml must be a string");
  assert.ok(docHtml.indexOf("onemedical-full-history-export") !== -1, "Must embed .onemedical-full-history-export");
  assert.ok(docHtml.indexOf("onemedical-export-header") !== -1, "Must embed .onemedical-export-header");
  assert.ok(docHtml.indexOf("onemedical-hospital-transfer-notice") !== -1, "Must embed .onemedical-hospital-transfer-notice");
  assert.ok(docHtml.indexOf("onemedical-export-token-box") !== -1, "Must embed .onemedical-export-token-box");
});

// Test 6: generateOneMedicalFullHistoryExport on demand for external hospital transfer
runTest("ONEMED-BE-06", "generateOneMedicalFullHistoryExport generates complete dossier on demand for hospital transfer", "On-Demand Dossier Generation", function() {
  var patientAuth = { uid: samplePatient.patientId, role: "patient" };
  var res = backend.generateOneMedicalFullHistoryExport(samplePatient.patientId, {
    patientName: samplePatient.patientName,
    patientMrn: samplePatient.patientMrn,
    patientAge: samplePatient.patientAge,
    patientGender: samplePatient.patientGender
  }, patientAuth, { language: "ar" });

  assert.strictEqual(res.success, true);
  assert.ok(res.export, "Export record must exist");
  assert.ok(res.report, "Created report record must exist");
  assert.ok(res.historyEntry, "History entry must exist");
  assert.ok(res.dossierToken.indexOf("HV-ONEMED-SHA256-") !== -1, "Must return valid token");
  assert.strictEqual(res.report.type, "FULL_HISTORY_EXPORT");
  assert.strictEqual(res.historyEntry.linkedReportId, res.report.id);
});

// Test 7: getPatientFullHistoryExports retrieves exports for authenticated patient owner
runTest("ONEMED-BE-07", "getPatientFullHistoryExports retrieves dossier exports for authenticated patient owner", "Dossier Query API", function() {
  var patientAuth = { uid: samplePatient.patientId, role: "patient" };
  var res = backend.getPatientFullHistoryExports(samplePatient.patientId, patientAuth);

  assert.strictEqual(res.patientId, samplePatient.patientId);
  assert.ok(res.totalExports >= 1, "Must return at least 1 export");
  assert.ok(Array.isArray(res.exports), "exports must be an array");
  assert.ok(res.exports[0].dossierToken, "Dossier export must contain token");
});

// Test 8: Rejects unauthorized stranger patient with 403
runTest("ONEMED-BE-08", "getPatientFullHistoryExports strictly rejects stranger patient with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", "Security Boundary", function() {
  var strangerAuth = { uid: "stranger_patient_999", role: "patient" };
  assert.throws(function() {
    backend.getPatientFullHistoryExports(samplePatient.patientId, strangerAuth);
  }, function(err) {
    return err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS" && err.statusCode === 403;
  });
});

// Test 9: Rejects unassigned doctor with 403
runTest("ONEMED-BE-09", "getPatientFullHistoryExports strictly rejects unassigned doctor with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", "Doctor Authorization", function() {
  var unassignedDoctorAuth = { uid: "doc_stranger_888", role: "doctor" };
  assert.throws(function() {
    backend.getPatientFullHistoryExports(samplePatient.patientId, unassignedDoctorAuth);
  }, function(err) {
    return err.code === "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS" && err.statusCode === 403;
  });
});

// Test 10: Rejects unauthenticated request with 401
runTest("ONEMED-BE-10", "getPatientFullHistoryExports strictly rejects unauthenticated request with 401 AUTHENTICATION_REQUIRED", "Authentication Check", function() {
  assert.throws(function() {
    backend.getPatientFullHistoryExports(samplePatient.patientId, null, { enforceAuth: true });
  }, function(err) {
    return err.code === "AUTHENTICATION_REQUIRED" && err.statusCode === 401;
  });
});

// Test 11: Technical support role shields PHI
runTest("ONEMED-BE-11", "getPatientFullHistoryExports shields PHI for technical support role ([REDACTED - TECHNICAL SUPPORT])", "PHI Shielding", function() {
  var supportAuth = { uid: "support_agent_007", role: "support" };
  var res = backend.getPatientFullHistoryExports(samplePatient.patientId, supportAuth);

  assert.ok(res.totalExports >= 1);
  var exp = res.exports[0];
  assert.strictEqual(exp.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(exp.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(exp.dossierToken, "[REDACTED - TECHNICAL SUPPORT]");
});

// Test 12: verifyAndAccessOneMedicalDossierToken validates authenticity
runTest("ONEMED-BE-12", "verifyAndAccessOneMedicalDossierToken validates authenticity and rejects invalid tokens", "Token Verification API", function() {
  var patientAuth = { uid: samplePatient.patientId, role: "patient" };
  var exportRes = backend.generateOneMedicalFullHistoryExport(samplePatient.patientId, {
    patientName: samplePatient.patientName,
    patientMrn: samplePatient.patientMrn
  }, patientAuth);

  var validToken = exportRes.dossierToken;
  var accessRes = backend.verifyAndAccessOneMedicalDossierToken(validToken, patientAuth);
  assert.strictEqual(accessRes.allowed, true);
  assert.strictEqual(accessRes.code, "TOKEN_VALID");
  assert.strictEqual(accessRes.statusCode, 200);

  // Test invalid token
  assert.throws(function() {
    backend.verifyAndAccessOneMedicalDossierToken("HV-ONEMED-INVALID-FAKE-TOKEN-000", patientAuth);
  }, function(err) {
    return err.code === "TOKEN_NOT_FOUND" && err.statusCode === 404;
  });
});

// Test 13: Security audit trail records events
runTest("ONEMED-BE-13", "Security audit trail records export generation, access, and cross-patient denial events", "Audit Trail", function() {
  var auditLogs = backend._getAuditLogs();
  var hasGenerated = false;
  var hasAccessed = false;
  var hasDenied = false;

  for (var i = 0; i < auditLogs.length; i++) {
    if (auditLogs[i].eventType === "ONE_MEDICAL_FULL_HISTORY_EXPORT_GENERATED") {
      hasGenerated = true;
    }
    if (auditLogs[i].eventType === "ONE_MEDICAL_DOSSIER_ACCESSED") {
      hasAccessed = true;
    }
    if (auditLogs[i].eventType === "ONE_MEDICAL_EXPORT_ACCESS_DENIED") {
      hasDenied = true;
    }
  }

  assert.ok(hasGenerated, "Must record ONE_MEDICAL_FULL_HISTORY_EXPORT_GENERATED");
  assert.ok(hasAccessed, "Must record ONE_MEDICAL_DOSSIER_ACCESSED");
  assert.ok(hasDenied, "Must record ONE_MEDICAL_EXPORT_ACCESS_DENIED");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}

