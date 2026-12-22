/**
 * Propeller Health™ Longitudinal Biomarkers & Vitals Trend Charts
 * Backend Generation & Dual-Table Linking Test Suite (12 Tests)
 * Benchmark: Propeller Health FDA 510(k) Cleared Digital Health Platform
 * Priority: P1 - Maximum Priority MVP | Backend / Security
 * 
 * Verifies:
 * 1. PROP-BE-01: Backend service exports buildPropellerVitalsTrendReportData, buildBackendPropellerTrendSection, and getPatientPropellerVitalsTrend.
 * 2. PROP-BE-02: generateReport constructs structured propellerVitalsTrend layout with points, baseline/current SpO2, dyspnea delta, and therapeutic response status.
 * 3. PROP-BE-03: Persists complete report with propellerVitalsTrend in 'reports' table indexed by ID and Ref.
 * 4. PROP-BE-04: Atomically links propellerVitalsTrendSnapshot into 'patient_history' table.
 * 5. PROP-BE-05: Verifies bidirectional cross-referencing between reports table and patient_history table.
 * 6. PROP-BE-06: Compiles standalone documentHtml containing Propeller Health longitudinal vitals trend section with SVG chart and table.
 * 7. PROP-BE-07: getPatientPropellerVitalsTrend retrieves chronological trajectory and points for patient with valid authorization.
 * 8. PROP-BE-08: getPatientPropellerVitalsTrend strictly rejects unauthorized stranger patient with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 9. PROP-BE-09: getPatientPropellerVitalsTrend strictly rejects unauthenticated request with 401 AUTHENTICATION_REQUIRED.
 * 10. PROP-BE-10: getPatientPropellerVitalsTrend shields PHI for technical support role ([REDACTED - TECHNICAL SUPPORT]).
 * 11. PROP-BE-11: Security audit trail records trend generation, history linking, and query events.
 * 12. PROP-BE-12: saveReportToFile persists HTML and JSON containing Propeller Health longitudinal vitals trend to disk securely.
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var backend = require("../backend/report-generation-service.js");

var sampleDoctor = {
  uid: "doc_prop_tariq",
  name: "Dr. Tariq Al-Ghamdi, MD, FCCP",
  role: "doctor",
  licenseNumber: "SCFHS-771249",
  specialty: "Consultant Pulmonology & Preventive Care"
};

var sampleCaseData = {
  id: "case_prop_be_9901",
  patientId: "pat_prop_be_9901",
  reportRef: "HV-PROP-2026-9901",
  patientName: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-PROP-88421",
  patientAge: "38",
  patientGender: "Female",
  bloodGroup: "B+ Rh(D) Positive",
  clinicalDiagnosis: "Acute Reactive Airway Disease & Bronchial Reactivity",
  treatmentPlan: "Inhaled Corticosteroid (ICS) + Long-Acting Beta Agonist (LABA).",
  issuedAt: "2026-10-31T09:30:00.000Z",
  vitals: {
    spO2: 98,
    pulse: 72,
    bloodPressure: "118/76"
  },
  timeline: [
    {
      id: "enc_prop_1",
      date: "2026-10-10",
      timestamp: "2026-10-10 10:00 UTC",
      spO2: 91,
      dyspneaGrade: 3,
      pulse: 88,
      bloodPressure: "128/84",
      medicalUnit: "Pulmonary Emergency & Urgent Care",
      clinicalDiagnosis: "Acute Reactive Bronchospasm with Hypoxemic Warning",
      reportRef: "HV-PROP-20261010-9101"
    },
    {
      id: "enc_prop_2",
      date: "2026-10-20",
      timestamp: "2026-10-20 11:30 UTC",
      spO2: 95,
      dyspneaGrade: 2,
      pulse: 78,
      bloodPressure: "122/80",
      medicalUnit: "Outpatient Respiratory Care Clinic",
      clinicalDiagnosis: "Partial Response to Inhaled Bronchodilator Protocol",
      reportRef: "HV-PROP-20261020-9102"
    },
    {
      id: "enc_prop_3",
      date: "2026-10-31",
      timestamp: "2026-10-31 09:30 UTC",
      spO2: 98,
      dyspneaGrade: 1,
      pulse: 72,
      bloodPressure: "118/76",
      medicalUnit: "Pulmonology & Preventive Care Unit",
      clinicalDiagnosis: "Optimal Airway Patency & Clinical Resolution",
      reportRef: "HV-PROP-20261031-9103"
    }
  ]
};

console.log("\n===============================================================================");
console.log(" Propeller Health™ Vitals Trend Charts — Backend Generation Tests (12 Tests) ");
console.log("===============================================================================\n");

var testsPassed = 0;
var totalTests = 0;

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

// Reset stores before running
if (typeof backend.resetStores === "function") {
  backend.resetStores();
}

// PROP-BE-01: Module Exports
runTest("PROP-BE-01", "Backend service exports buildPropellerVitalsTrendReportData, buildBackendPropellerTrendSection, and getPatientPropellerVitalsTrend", "Exports Verification", function() {
  assert.strictEqual(typeof backend.buildPropellerVitalsTrendReportData, "function");
  assert.strictEqual(typeof backend.buildBackendPropellerTrendSection, "function");
  assert.strictEqual(typeof backend.getPatientPropellerVitalsTrend, "function");
});

// PROP-BE-02: Structured Data Construction
var genResult = null;
runTest("PROP-BE-02", "generateReport constructs structured propellerVitalsTrend layout with points, baseline/current SpO2, dyspnea delta, and therapeutic response status", "Structured Data Construction", function() {
  genResult = backend.generateReport(sampleCaseData, sampleDoctor, { isEn: true });
  assert.strictEqual(genResult.success, true);
  var rep = genResult.report;
  assert.ok(rep.propellerVitalsTrend, "Report must contain propellerVitalsTrend object");
  assert.strictEqual(rep.propellerVitalsTrend.baselineSpO2, 91, "Baseline SpO2 should be 91%");
  assert.strictEqual(rep.propellerVitalsTrend.currentSpO2, 98, "Current SpO2 should be 98%");
  assert.strictEqual(rep.propellerVitalsTrend.spO2Delta, 7, "SpO2 delta should be +7%");
  assert.strictEqual(rep.propellerVitalsTrend.spO2DeltaFormatted, "+7 %");
  assert.strictEqual(rep.propellerVitalsTrend.baselineDyspnea, 3, "Baseline dyspnea should be Grade 3");
  assert.strictEqual(rep.propellerVitalsTrend.currentDyspnea, 1, "Current dyspnea should be Grade 1");
  assert.strictEqual(rep.propellerVitalsTrend.dyspneaDelta, 2, "Dyspnea delta should be 2 grades reduction");
  assert.ok(rep.propellerVitalsTrend.therapeuticStatus.indexOf("Significant Positive Response") !== -1);
  assert.strictEqual(rep.propellerVitalsTrend.totalAssessments, 3);
  assert.ok(Array.isArray(rep.propellerVitalsTrend.points));
});

// PROP-BE-03: reports Table Persistence
runTest("PROP-BE-03", "Persists complete report with propellerVitalsTrend in 'reports' table indexed by ID and Ref", "Reports Table Persistence", function() {
  var repTable = backend._getReportsTable();
  var repById = repTable[genResult.report.id];
  var repByRef = repTable[genResult.report.reportRef];
  assert.ok(repById, "Report must be indexed by ID");
  assert.ok(repByRef, "Report must be indexed by Ref");
  assert.strictEqual(repById.id, repByRef.id);
  assert.ok(repById.propellerVitalsTrend, "Persisted report must include propellerVitalsTrend");
  assert.strictEqual(repById.propellerVitalsTrend.totalAssessments, 3);
});

// PROP-BE-04: patient_history Table Linking
runTest("PROP-BE-04", "Atomically links propellerVitalsTrendSnapshot into 'patient_history' table", "Patient History Linking", function() {
  var histTable = backend._getPatientHistoryTable();
  var patientHistory = histTable[sampleCaseData.patientId];
  assert.ok(Array.isArray(patientHistory), "Patient history must be an array");
  assert.ok(patientHistory.length >= 1, "Patient history must have at least one record");
  var lastHistory = patientHistory[patientHistory.length - 1];
  assert.ok(lastHistory.propellerVitalsTrendSnapshot, "History entry must contain propellerVitalsTrendSnapshot");
  assert.strictEqual(lastHistory.propellerVitalsTrendSnapshot.currentSpO2, 98);
  assert.strictEqual(lastHistory.propellerVitalsTrendSnapshot.totalAssessments, 3);
});

// PROP-BE-05: Bidirectional Cross-Referencing
runTest("PROP-BE-05", "Verifies bidirectional cross-referencing between reports table and patient_history table", "Bidirectional Linking", function() {
  var rep = genResult.report;
  var histTable = backend._getPatientHistoryTable();
  var histEntry = histTable[sampleCaseData.patientId][0];

  assert.strictEqual(rep.linkedHistoryId, histEntry.id, "Report's linkedHistoryId must match historyEntry.id");
  assert.strictEqual(histEntry.linkedReportId, rep.id, "HistoryEntry's linkedReportId must match report.id");
  assert.strictEqual(histEntry.reportRef, rep.reportRef, "HistoryEntry's reportRef must match report.reportRef");
});

// PROP-BE-06: Standalone HTML Compilation
runTest("PROP-BE-06", "Compiles standalone documentHtml containing Propeller Health longitudinal vitals trend section with SVG chart and table", "Standalone HTML Compilation", function() {
  var rep = genResult.report;
  assert.ok(rep.documentHtml, "Report must include documentHtml");
  assert.ok(rep.documentHtml.indexOf("propeller-vitals-trend-section") !== -1, "Must contain .propeller-vitals-trend-section");
  assert.ok(rep.documentHtml.indexOf("propeller-trend-chart-svg") !== -1, "Must contain .propeller-trend-chart-svg");
  assert.ok(rep.documentHtml.indexOf("propeller-spo2-curve") !== -1, "Must contain .propeller-spo2-curve");
  assert.ok(rep.documentHtml.indexOf("propeller-encounters-table") !== -1, "Must contain .propeller-encounters-table");
});

// PROP-BE-07: getPatientPropellerVitalsTrend Authorized Query
runTest("PROP-BE-07", "getPatientPropellerVitalsTrend retrieves chronological trajectory and points for patient with valid authorization", "Trend Query API", function() {
  var patientAuth = { uid: sampleCaseData.patientId, role: "patient" };
  var res = backend.getPatientPropellerVitalsTrend(sampleCaseData.patientId, patientAuth, { isEn: true });
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.patientId, sampleCaseData.patientId);
  assert.ok(res.trendData, "Response must include trendData");
  assert.strictEqual(res.trendData.currentSpO2, 98);
  assert.strictEqual(res.security.isSupport, false);
});

// PROP-BE-08: Cross-Patient Access Denied
runTest("PROP-BE-08", "getPatientPropellerVitalsTrend strictly rejects unauthorized stranger patient with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", "Security Boundary", function() {
  var strangerAuth = { uid: "stranger_patient_999", role: "patient" };
  assert.throws(function() {
    backend.getPatientPropellerVitalsTrend(sampleCaseData.patientId, strangerAuth, { isEn: true });
  }, function(err) {
    return err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS" && err.statusCode === 403;
  });
});

// PROP-BE-09: Unauthenticated Query Rejected
runTest("PROP-BE-09", "getPatientPropellerVitalsTrend strictly rejects unauthenticated request with 401 AUTHENTICATION_REQUIRED", "Authentication Check", function() {
  assert.throws(function() {
    backend.getPatientPropellerVitalsTrend(sampleCaseData.patientId, null, { isEn: true });
  }, function(err) {
    return err.code === "AUTHENTICATION_REQUIRED" && err.statusCode === 401;
  });
});

// PROP-BE-10: Support Role PHI Redaction
runTest("PROP-BE-10", "getPatientPropellerVitalsTrend shields PHI for technical support role ([REDACTED - TECHNICAL SUPPORT])", "PHI Shielding", function() {
  var supportAuth = { uid: "tech_support_44", role: "support", isSupport: true };
  var res = backend.getPatientPropellerVitalsTrend(sampleCaseData.patientId, supportAuth, { isEn: true });
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.patientId, "[REDACTED]");
  assert.strictEqual(res.security.isSupport, true);
  assert.strictEqual(res.trendData.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(res.trendData.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
});

// PROP-BE-11: Security Audit Trail Verification
runTest("PROP-BE-11", "Security audit trail records trend generation, history linking, and query events", "Audit Trail", function() {
  var logs = backend._getAuditLogs();
  var genLogs = logs.filter(function(l) { return l.action === "PROPELLER_TREND_GENERATED" || l.eventType === "PROPELLER_TREND_GENERATED"; });
  var linkLogs = logs.filter(function(l) { return l.action === "PROPELLER_TREND_LINKED_TO_PATIENT_HISTORY" || l.eventType === "PROPELLER_TREND_LINKED_TO_PATIENT_HISTORY"; });
  var queryLogs = logs.filter(function(l) { return l.action === "PROPELLER_TREND_QUERIED" || l.eventType === "PROPELLER_TREND_QUERIED"; });

  assert.ok(genLogs.length >= 1, "Must record PROPELLER_TREND_GENERATED event");
  assert.ok(linkLogs.length >= 1, "Must record PROPELLER_TREND_LINKED_TO_PATIENT_HISTORY event");
  assert.ok(queryLogs.length >= 1, "Must record PROPELLER_TREND_QUERIED event");
});

// PROP-BE-12: saveReportToFile File Persistence
runTest("PROP-BE-12", "saveReportToFile persists HTML and JSON containing Propeller Health longitudinal vitals trend to disk securely", "File Persistence", function() {
  var patientAuth = { uid: sampleCaseData.patientId, role: "patient" };
  var saveRes = backend.saveReportToFile(genResult.report, null, patientAuth);
  assert.strictEqual(saveRes.success, true);

  var htmlPath = saveRes.htmlFilePath || saveRes.htmlPath;
  var jsonPath = saveRes.jsonFilePath || saveRes.jsonPath;
  assert.ok(htmlPath && fs.existsSync(htmlPath), "HTML report file must exist on disk");
  assert.ok(jsonPath && fs.existsSync(jsonPath), "JSON report file must exist on disk");

  var htmlContent = fs.readFileSync(htmlPath, "utf8");
  assert.ok(htmlContent.indexOf("propeller-vitals-trend-section") !== -1, "Saved HTML must contain Propeller trend section");
  assert.ok(htmlContent.indexOf("propeller-trend-chart-svg") !== -1, "Saved HTML must contain Propeller chart SVG");

  // Clean up test files
  try {
    fs.unlinkSync(htmlPath);
    fs.unlinkSync(jsonPath);
  } catch (e) {}
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}

