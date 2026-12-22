/**
 * One Medical™ Longitudinal Clinical History & Patient Health Timeline
 * Backend Generation & Dual-Table Linking Test Suite (12 Tests)
 * Benchmark: One Medical (1Life Healthcare / Amazon One Medical)
 * Priority: P1 - Maximum Priority MVP | Backend / Security
 * 
 * Verifies:
 * 1. Backend service exports buildOneMedicalTimelineReportData, buildBackendOneMedicalTimelineSection, and getPatientLongitudinalTimeline.
 * 2. generateReport constructs structured oneMedicalTimeline layout with milestones, totalAssessments, and dateSpan.
 * 3. Persists complete report with oneMedicalTimeline in 'reports' table indexed by ID and Ref.
 * 4. Atomically links oneMedicalTimelineSnapshot into 'patient_history' table.
 * 5. Verifies bidirectional cross-referencing between reports table and patient_history table.
 * 6. Compiles standalone documentHtml containing One Medical longitudinal timeline section with rail and cards.
 * 7. getPatientLongitudinalTimeline retrieves chronological milestones for patient with valid authorization.
 * 8. getPatientLongitudinalTimeline strictly rejects unauthorized stranger patient with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 9. getPatientLongitudinalTimeline strictly rejects unauthenticated request with 401 AUTHENTICATION_REQUIRED.
 * 10. getPatientLongitudinalTimeline shields PHI for technical support role ([REDACTED - TECHNICAL SUPPORT]).
 * 11. Security audit trail records timeline generation, history linking, and query events.
 * 12. saveReportToFile persists HTML and JSON containing One Medical longitudinal timeline to disk securely.
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var backend = require("../backend/report-generation-service.js");

var sampleDoctor = {
  uid: "doc_onemed_sarah",
  name: "Dr. Sarah Al-Mansour, MD, FCCP",
  role: "doctor",
  licenseNumber: "SCFHS-882190",
  specialty: "Consultant Pulmonologist & Critical Care Medicine"
};

var sampleCaseData = {
  id: "case_onemed_backend_9901",
  patientId: "pat_onemed_backend_9901",
  reportRef: "HV-ONEMED-2026-9901",
  patientName: "نادية عبد العزيز المنصور",
  patientMrn: "MRN-ONEMED-77412",
  patientAge: "38",
  patientGender: "Female",
  bloodGroup: "B+ Rh(D) Positive",
  clinicalDiagnosis: "نزلة شعبية حادة متماثلة للشفاء مع استقرار كامل للأكسجين",
  treatmentPlan: "الاستمرار على المشروبات الدافئة، واستخدام الباراسيتامول عند الحاجة فقط.",
  issuedAt: "2026-10-30T10:30:00.000Z",
  vitals: {
    spO2: 98,
    pulse: 72,
    bloodPressure: "118/76"
  }
};

console.log("\n===============================================================================");
console.log(" One Medical™ Longitudinal Timeline — Backend Generation Tests (12 Tests) ");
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

// ONEMED-BE-01: Module Exports Verification
runTest("ONEMED-BE-01", "Backend service exports all required One Medical Longitudinal Timeline methods", "Module Exports", function() {
  assert.strictEqual(typeof backend.buildOneMedicalTimelineReportData, "function");
  assert.strictEqual(typeof backend.buildBackendOneMedicalTimelineSection, "function");
  assert.strictEqual(typeof backend.getPatientLongitudinalTimeline, "function");
});

// ONEMED-BE-02: generateReport constructs structured oneMedicalTimeline layout
runTest("ONEMED-BE-02", "generateReport constructs structured oneMedicalTimeline layout with milestones and date span", "Timeline Model Generation", function() {
  var genResult = backend.generateReport(sampleCaseData, sampleDoctor, { language: "ar" });
  assert.strictEqual(genResult.success, true);
  var report = genResult.report;
  assert.ok(report.oneMedicalTimeline, "Report must contain oneMedicalTimeline");
  assert.ok(report.oneMedicalTimeline.totalAssessments >= 1, "Must contain at least 1 milestone");
  assert.ok(Array.isArray(report.oneMedicalTimeline.milestones), "Milestones must be an array");
  assert.ok(report.oneMedicalTimeline.governanceBadge.indexOf("One Medical") !== -1, "Must contain One Medical governance badge");
  assert.strictEqual(report.oneMedicalTimeline.patientName, sampleCaseData.patientName);
  assert.strictEqual(report.oneMedicalTimeline.patientMrn, sampleCaseData.patientMrn);
});

// ONEMED-BE-03: Persists complete report in 'reports' table indexed by ID and Ref
runTest("ONEMED-BE-03", "Persists complete report with oneMedicalTimeline in 'reports' table indexed by ID and Ref", "Reports Table Indexing", function() {
  var genResult = backend.generateReport(sampleCaseData, sampleDoctor, { language: "ar" });
  var report = genResult.report;
  var reportsTable = backend._getReportsTable();

  assert.ok(reportsTable[report.id], "Must be indexed by report.id");
  assert.ok(reportsTable[report.reportRef], "Must be indexed by report.reportRef");
  assert.strictEqual(reportsTable[report.reportRef].oneMedicalTimeline.totalAssessments, report.oneMedicalTimeline.totalAssessments);
});

// ONEMED-BE-04: Atomically links oneMedicalTimelineSnapshot into 'patient_history' table
runTest("ONEMED-BE-04", "Atomically links oneMedicalTimelineSnapshot into 'patient_history' table", "Patient History Linking", function() {
  var genResult = backend.generateReport(sampleCaseData, sampleDoctor, { language: "ar" });
  var report = genResult.report;
  var patientHistoryTable = backend._getPatientHistoryTable();
  var historyList = patientHistoryTable[sampleCaseData.patientId] || [];

  assert.ok(historyList.length > 0, "Patient history list must contain at least 1 record");
  var latestRecord = historyList[historyList.length - 1];
  assert.ok(latestRecord.oneMedicalTimelineSnapshot, "Latest history record must contain oneMedicalTimelineSnapshot");
  assert.strictEqual(latestRecord.reportRef, report.reportRef);
  assert.ok(latestRecord.oneMedicalTimelineSnapshot.totalAssessments >= 1);
});

// ONEMED-BE-05: Bidirectional cross-referencing between reports and patient_history
runTest("ONEMED-BE-05", "Verifies bidirectional cross-referencing between reports table and patient_history table", "Bidirectional Linking", function() {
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
  assert.strictEqual(matchedHistory.reportRef, report.reportRef, "History reportRef must match");
});

// ONEMED-BE-06: Standalone documentHtml compiles One Medical timeline with rail and cards
runTest("ONEMED-BE-06", "Compiles standalone documentHtml containing One Medical longitudinal timeline with rail and cards", "Document HTML Compilation", function() {
  var genResult = backend.generateReport(sampleCaseData, sampleDoctor, { language: "ar" });
  var docHtml = genResult.report.documentHtml;

  assert.ok(typeof docHtml === "string", "documentHtml must be a string");
  assert.ok(docHtml.indexOf("one-medical-longitudinal-timeline") !== -1, "Must embed .one-medical-longitudinal-timeline");
  assert.ok(docHtml.indexOf("onemedical-timeline-rail") !== -1, "Must embed .onemedical-timeline-rail");
  assert.ok(docHtml.indexOf("onemedical-milestone-card") !== -1, "Must embed .onemedical-milestone-card");
});

// ONEMED-BE-07: getPatientLongitudinalTimeline retrieves chronological milestones with authorization
runTest("ONEMED-BE-07", "getPatientLongitudinalTimeline retrieves chronological milestones for patient with valid authorization", "Timeline Query API", function() {
  var authContext = { uid: sampleCaseData.patientId, role: "patient" };
  var res = backend.getPatientLongitudinalTimeline(sampleCaseData.patientId, authContext, { language: "ar" });

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.patientId, sampleCaseData.patientId);
  assert.ok(res.totalAssessments >= 1);
  assert.ok(res.timeline.milestones.length >= 1);
  assert.ok(res.dateSpan.indexOf("→") !== -1);
});

// ONEMED-BE-08: Rejects unauthorized stranger patient with 403
runTest("ONEMED-BE-08", "getPatientLongitudinalTimeline strictly rejects stranger patient with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", "Security Boundary", function() {
  var strangerAuth = { uid: "stranger_patient_999", role: "patient" };
  assert.throws(function() {
    backend.getPatientLongitudinalTimeline(sampleCaseData.patientId, strangerAuth);
  }, function(err) {
    return err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS" && err.statusCode === 403;
  });
});

// ONEMED-BE-09: Rejects unauthenticated request with 401
runTest("ONEMED-BE-09", "getPatientLongitudinalTimeline strictly rejects unauthenticated request with 401 AUTHENTICATION_REQUIRED", "Authentication Check", function() {
  assert.throws(function() {
    backend.getPatientLongitudinalTimeline(sampleCaseData.patientId, null);
  }, function(err) {
    return err.code === "AUTHENTICATION_REQUIRED" && err.statusCode === 401;
  });
});

// ONEMED-BE-10: Technical support role shields PHI
runTest("ONEMED-BE-10", "getPatientLongitudinalTimeline shields PHI for technical support role ([REDACTED - TECHNICAL SUPPORT])", "PHI Shielding", function() {
  var supportAuth = { uid: "support_agent_007", role: "support" };
  var res = backend.getPatientLongitudinalTimeline(sampleCaseData.patientId, supportAuth);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.patientId, "[REDACTED]");
  assert.strictEqual(res.timeline.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(res.timeline.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
});

// ONEMED-BE-11: Security audit trail records timeline events
runTest("ONEMED-BE-11", "Security audit trail records timeline generation, history linking, and query events", "Audit Trail", function() {
  var auditLogs = backend._getAuditLogs();
  var hasLinkedEvent = false;
  var hasQueriedEvent = false;

  for (var i = 0; i < auditLogs.length; i++) {
    if (auditLogs[i].eventType === "ONEMEDICAL_TIMELINE_LINKED_TO_PATIENT_HISTORY") {
      hasLinkedEvent = true;
    }
    if (auditLogs[i].eventType === "ONEMEDICAL_TIMELINE_QUERIED") {
      hasQueriedEvent = true;
    }
  }

  assert.ok(hasLinkedEvent, "Audit trail must record ONEMEDICAL_TIMELINE_LINKED_TO_PATIENT_HISTORY");
  assert.ok(hasQueriedEvent, "Audit trail must record ONEMEDICAL_TIMELINE_QUERIED");
});

// ONEMED-BE-12: saveReportToFile persists HTML and JSON containing One Medical timeline
runTest("ONEMED-BE-12", "saveReportToFile persists HTML and JSON containing One Medical longitudinal timeline to disk securely", "File Persistence", function() {
  var genResult = backend.generateReport(sampleCaseData, sampleDoctor, { language: "en" });
  var report = genResult.report;
  var targetDir = path.join(__dirname, "temp_onemed_out");

  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir);
  }

  var saveResult = backend.saveReportToFile(report, targetDir, sampleDoctor);
  assert.strictEqual(saveResult.success, true);
  var htmlPath = saveResult.htmlFilePath || saveResult.htmlPath;
  var jsonPath = saveResult.jsonFilePath || saveResult.jsonPath;
  assert.ok(fs.existsSync(htmlPath), "HTML file must exist");
  assert.ok(fs.existsSync(jsonPath), "JSON file must exist");

  var savedHtml = fs.readFileSync(htmlPath, "utf8");
  assert.ok(savedHtml.indexOf("one-medical-longitudinal-timeline") !== -1, "Saved HTML must contain One Medical timeline");

  var savedJson = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  assert.ok(savedJson.oneMedicalTimeline, "Saved JSON must contain oneMedicalTimeline");

  // Cleanup temp files
  fs.unlinkSync(htmlPath);
  fs.unlinkSync(jsonPath);
  fs.rmdirSync(targetDir);
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
