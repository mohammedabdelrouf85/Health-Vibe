/**
 * Teladoc Health™ Chronic Conditions & Surgical History — Backend Generation Tests
 * Benchmark: Teladoc Health (Whole-Person Care Chronic Dossier & Surgical Reconciliation Standard)
 * Priority: P1 - Highest Priority MVP | Backend / Security | Backend Generation & Linking
 * 
 * Verifies:
 * 1. TELADOC-BE-01: Backend service exports buildTeladocHistoryReportData, buildBackendTeladocHistorySection, getPatientTeladocHistory, and savePatientTeladocHistory
 * 2. TELADOC-BE-02: generateReport constructs structured teladocHistory object with chronic conditions and surgical procedures
 * 3. TELADOC-BE-03: Persists complete report with teladocHistory in 'reports' database table indexed by ID and Ref
 * 4. TELADOC-BE-04: Atomically links teladocHistorySnapshot into 'patient_history' database table with clinical metrics
 * 5. TELADOC-BE-05: Verifies bidirectional cross-referencing between 'reports' table and 'patient_history' table
 * 6. TELADOC-BE-06: Compiles standalone documentHtml containing Teladoc Health™ chronic conditions cards, summary ribbon, and surgical table
 * 7. TELADOC-BE-07: getPatientTeladocHistory retrieves active chronic conditions & surgeries for authorized patient or doctor
 * 8. TELADOC-BE-08: savePatientTeladocHistory enables recording/updating history ledger in _patientTeladocHistoryTable
 * 9. TELADOC-BE-09: Rejects unauthorized cross-patient access attempt with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
 * 10. TELADOC-BE-10: Rejects unauthenticated history query/save attempts with 401 AUTHENTICATION_REQUIRED
 * 11. TELADOC-BE-11: Redacts sensitive PHI / clinical notes when accessed under technical support role ([REDACTED - TECHNICAL SUPPORT])
 * 12. TELADOC-BE-12: Comprehensive security audit trail records generation, linking, querying, and saving events
 */

var assert = require("assert");
var backendService = require("../backend/report-generation-service.js");

var sampleDoctor = {
  uid: "doc_teladoc_tariq_9021",
  role: "doctor",
  name: "Dr. Tariq Al-Hashimi, MD, FACS",
  licenseNumber: "SCFHS-902188",
  specialty: "Consultant General & Laparoscopic Surgery",
  clinic: "Cleveland Clinic Abu Dhabi"
};

var samplePatient = {
  uid: "patient_teladoc_ahmed_001",
  role: "patient",
  name: "Ahmed Mansoor Al-Nuaimi",
  mrn: "TEL-MRN-90241",
  nationalId: "1087654321"
};

var supportUser = {
  uid: "usr_support_teladoc_01",
  role: "support",
  name: "Teladoc Technical Support Agent",
  isSupport: true
};

var sampleCaseData = {
  id: "case_teladoc_chronic_7741",
  patientId: samplePatient.uid,
  patientName: samplePatient.name,
  patientMrn: samplePatient.mrn,
  nationalId: samplePatient.nationalId,
  chronicConditions: [
    {
      id: "COND-01",
      name: "الربو الشعبي القصبي (Bronchial Asthma)",
      code: "ICD-10 J45.40",
      onsetDate: "2018-04-15",
      status: "نشط / مزمن",
      control: "controlled",
      regimen: "بوديزونيد/فورموتيرول 160/4.5 ميكروجرام (مرتين يومياً)",
      notes: "مضبوط بشكل ممتاز"
    },
    {
      id: "COND-02",
      name: "داء السكري من النوع الثاني (Type 2 Diabetes)",
      code: "ICD-10 E11.9",
      onsetDate: "2020-09-10",
      status: "نشط / علاج منتظم",
      control: "monitored",
      regimen: "ميتفورمين 1000 ملغ مرتين يومياً",
      notes: "آخر فحص تراكمي 7.2%"
    },
    {
      id: "COND-03",
      name: "ارتفاع ضغط الدم الشرياني (Hypertension)",
      code: "ICD-10 I10",
      onsetDate: "2021-02-18",
      status: "نشط / غير منضبط",
      control: "uncontrolled",
      regimen: "أملوديبين 5 ملغ صباحاً",
      notes: "ضغط الدم 148/92 مم زئبق"
    }
  ],
  surgicalHistory: [
    {
      id: "SURG-01",
      procedure: "استئصال المرارة بالمنظار (Laparoscopic Cholecystectomy)",
      date: "2021-11-04",
      hospital: "مستشفى كليفلاند كلينك أبوظبي",
      surgeon: "د. طارق الهاشمي",
      indication: "حصوات المرارة العرضية",
      implant: "مشابك جراحية تيتانيوم",
      outcome: "تعافي تام دون مضاعفات"
    },
    {
      id: "SURG-02",
      procedure: "إصلاح الفتق الإربي الأيسر (Left Inguinal Hernia)",
      date: "2019-06-20",
      hospital: "مستشفى الملك فيصل التخصصي",
      surgeon: "د. منى السبيعي",
      indication: "فتق إربي غير مباشر",
      implant: "شبكة بولي بروبيلين 10×15 سم",
      outcome: "التئام ممتاز واستعادة النشاط"
    }
  ]
};

var testsPassed = 0;
var totalTests = 12;

function runTest(id, title, testFn) {
  try {
    testFn();
    testsPassed++;
    console.log("  [PASS] " + id + ": " + title);
  } catch (err) {
    console.error("  [FAIL] " + id + ": " + title);
    console.error("         Error: " + err.message);
  }
}

console.log("===============================================================================");
console.log(" Teladoc Health™ Chronic Conditions & Surgical History Backend Tests");
console.log(" Benchmark: Teladoc Health | Priority: P1 MVP Backend Generation & Linking");
console.log("===============================================================================\n");

// TELADOC-BE-01: Module exports
runTest("TELADOC-BE-01", "Backend service exports Teladoc history data builders and mutation APIs", function() {
  assert.strictEqual(typeof backendService.buildTeladocHistoryReportData, "function", "Must export buildTeladocHistoryReportData");
  assert.strictEqual(typeof backendService.buildBackendTeladocHistorySection, "function", "Must export buildBackendTeladocHistorySection");
  assert.strictEqual(typeof backendService.getPatientTeladocHistory, "function", "Must export getPatientTeladocHistory");
  assert.strictEqual(typeof backendService.savePatientTeladocHistory, "function", "Must export savePatientTeladocHistory");
});

// TELADOC-BE-02: Structured history object generation
runTest("TELADOC-BE-02", "generateReport constructs structured teladocHistory object with conditions & surgeries", function() {
  var result = backendService.generateReport(sampleCaseData, sampleDoctor, { isEn: false });
  assert(result.success, "Report generation must succeed");
  var rep = result.report;
  assert(rep.teladocHistory, "Report must contain teladocHistory object");
  assert.strictEqual(rep.teladocHistory.totalConditions, 3, "Total conditions must equal 3");
  assert.strictEqual(rep.teladocHistory.totalSurgeries, 2, "Total surgeries must equal 2");
  assert.strictEqual(rep.teladocHistory.controlledCount, 1, "Controlled count must equal 1");
  assert.strictEqual(rep.teladocHistory.monitoredCount, 1, "Monitored count must equal 1");
  assert.strictEqual(rep.teladocHistory.uncontrolledCount, 1, "Uncontrolled count must equal 1");
  assert.strictEqual(rep.teladocHistory.controlIndex, "33%", "Control index must equal 33%");
  assert(rep.teladocHistory.governanceBadge.indexOf("Teladoc Health™") !== -1, "Governance badge must reference Teladoc Health™");
  assert(rep.teladocHistory.conditions.some(function(c) { return c.name.indexOf("الربو") !== -1; }), "Must include Asthma");
  assert(rep.teladocHistory.surgeries.some(function(s) { return s.procedure.indexOf("المرارة") !== -1; }), "Must include Cholecystectomy");
});

// TELADOC-BE-03: Persistence in reports table
runTest("TELADOC-BE-03", "Persists complete report with teladocHistory in 'reports' database table indexed by ID and Ref", function() {
  var result = backendService.generateReport(sampleCaseData, sampleDoctor, { isEn: false });
  var reportRef = result.report.reportRef;
  var reportId = result.report.id;

  var fetchedByRef = backendService.findReport(reportRef);
  assert(fetchedByRef, "Report must be retrievable by unique reference");
  assert(fetchedByRef.teladocHistory, "Fetched report must contain teladocHistory");
  assert.strictEqual(fetchedByRef.teladocHistory.totalConditions, 3);

  var fetchedById = backendService.findReport(reportId);
  assert(fetchedById, "Report must be retrievable by database ID");
  assert.strictEqual(fetchedById.reportRef, reportRef);
});

// TELADOC-BE-04: Atomic link into patient_history table
runTest("TELADOC-BE-04", "Atomically links teladocHistorySnapshot into 'patient_history' database table", function() {
  var result = backendService.generateReport(sampleCaseData, sampleDoctor, { isEn: false });
  var historyEntry = result.historyEntry;
  assert(historyEntry, "History entry must be created");
  assert(historyEntry.teladocHistorySnapshot, "History entry must include teladocHistorySnapshot");
  assert.strictEqual(historyEntry.teladocHistorySnapshot.totalConditions, 3);
  assert.strictEqual(historyEntry.teladocHistorySnapshot.totalSurgeries, 2);
  assert.strictEqual(historyEntry.teladocHistorySnapshot.hasUncontrolledConditions, true);
  assert.strictEqual(historyEntry.teladocHistorySnapshot.controlIndex, "33%");
  assert(historyEntry.teladocHistory, "History entry must link full teladocHistory");
});

// TELADOC-BE-05: Bidirectional cross-referencing between tables
runTest("TELADOC-BE-05", "Verifies bidirectional cross-referencing between 'reports' and 'patient_history'", function() {
  var result = backendService.generateReport(sampleCaseData, sampleDoctor, { isEn: false });
  var rep = result.report;
  var hist = result.historyEntry;

  assert.strictEqual(hist.linkedReportId, rep.id, "patient_history.linkedReportId must match report.id");
  assert.strictEqual(hist.reportRef, rep.reportRef, "patient_history.reportRef must match report.reportRef");
  assert.strictEqual(rep.linkedHistoryId, hist.id, "reports.linkedHistoryId must match historyEntry.id");
});

// TELADOC-BE-06: Compiles standalone documentHtml with chronic history section
runTest("TELADOC-BE-06", "Compiles standalone documentHtml containing Teladoc Health™ chronic conditions section", function() {
  var result = backendService.generateReport(sampleCaseData, sampleDoctor, { isEn: false });
  var html = result.report.documentHtml;
  assert(html, "Standalone documentHtml must be generated");
  assert(html.indexOf("teladoc-history-section") !== -1, "documentHtml must contain teladoc-history-section");
  assert(html.indexOf("teladoc-governance-banner") !== -1, "documentHtml must contain teladoc-governance-banner");
  assert(html.indexOf("teladoc-conditions-grid") !== -1, "documentHtml must contain teladoc-conditions-grid");
  assert(html.indexOf("teladoc-surgeries-table") !== -1, "documentHtml must contain teladoc-surgeries-table");
  assert(html.indexOf("teladoc-directive-box") !== -1, "documentHtml must contain teladoc-directive-box");
  assert(html.indexOf("teladoc-bidi-token") !== -1, "documentHtml must contain teladoc-bidi-token");
});

// TELADOC-BE-07: Query active chronic conditions & surgeries
runTest("TELADOC-BE-07", "getPatientTeladocHistory retrieves active chronic conditions & surgeries for authorized actor", function() {
  var authDoc = { uid: sampleDoctor.uid, role: "doctor" };
  var res = backendService.getPatientTeladocHistory(samplePatient.uid, authDoc);
  assert(res.success, "Query must succeed for authorized doctor");
  assert.strictEqual(res.patientId, samplePatient.uid);
  assert(Array.isArray(res.conditions), "Must return conditions array");
  assert(Array.isArray(res.surgeries), "Must return surgeries array");
  assert(res.totalConditions > 0, "Must contain conditions");
});

// TELADOC-BE-08: Save/update history ledger in _patientTeladocHistoryTable
runTest("TELADOC-BE-08", "savePatientTeladocHistory enables recording/updating history ledger", function() {
  var customHistory = {
    conditions: [
      {
        id: "COND-CUSTOM-1",
        name: "Bronchial Asthma",
        code: "J45.9",
        control: "controlled",
        regimen: "Inhaled corticosteroid BID"
      }
    ],
    surgeries: [
      {
        id: "SURG-CUSTOM-1",
        procedure: "Appendectomy",
        date: "2015-08-10",
        hospital: "City Hospital",
        surgeon: "Dr. Al-Mutawa",
        outcome: "Fully healed"
      }
    ]
  };

  var authPatient = { uid: samplePatient.uid, role: "patient" };
  var saveRes = backendService.savePatientTeladocHistory(samplePatient.uid, customHistory, authPatient);
  assert(saveRes.success, "Save operation must succeed");
  assert.strictEqual(saveRes.totalConditions, 1);
  assert.strictEqual(saveRes.totalSurgeries, 1);

  var getRes = backendService.getPatientTeladocHistory(samplePatient.uid, authPatient);
  assert.strictEqual(getRes.totalConditions, 1);
  assert.strictEqual(getRes.conditions[0].name, "Bronchial Asthma");
  assert.strictEqual(getRes.totalSurgeries, 1);
  assert.strictEqual(getRes.surgeries[0].procedure, "Appendectomy");
});

// TELADOC-BE-09: Rejection of unauthorized cross-patient access (403)
runTest("TELADOC-BE-09", "Rejects unauthorized cross-patient access attempt with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function() {
  var strangerPatient = { uid: "patient_intruder_999", role: "patient" };

  var threwGet = false;
  try {
    backendService.getPatientTeladocHistory(samplePatient.uid, strangerPatient);
  } catch (err) {
    threwGet = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert(threwGet, "Unauthorized query must be rejected with 403");

  var threwSave = false;
  try {
    backendService.savePatientTeladocHistory(samplePatient.uid, { conditions: [] }, strangerPatient);
  } catch (err) {
    threwSave = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert(threwSave, "Unauthorized save must be rejected with 403");
});

// TELADOC-BE-10: Rejection of unauthenticated requests (401)
runTest("TELADOC-BE-10", "Rejects unauthenticated history query/save attempts with 401 AUTHENTICATION_REQUIRED", function() {
  var threwGet = false;
  try {
    backendService.getPatientTeladocHistory(samplePatient.uid, null);
  } catch (err) {
    threwGet = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert(threwGet, "Unauthenticated query must be rejected with 401");

  var threwSave = false;
  try {
    backendService.savePatientTeladocHistory(samplePatient.uid, { conditions: [] }, null);
  } catch (err) {
    threwSave = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert(threwSave, "Unauthenticated save must be rejected with 401");
});

// TELADOC-BE-11: PHI Redaction for Technical Support Role
runTest("TELADOC-BE-11", "Redacts sensitive PHI / clinical notes when accessed under technical support role", function() {
  var supRes = backendService.getPatientTeladocHistory(samplePatient.uid, supportUser);
  assert(supRes.success, "Support access must succeed");
  assert.strictEqual(supRes.metadata.isSupport, true);
  assert.strictEqual(supRes.history.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supRes.history.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supRes.conditions[0].regimen, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supRes.surgeries[0].procedure, "[REDACTED - TECHNICAL SUPPORT]");
});

// TELADOC-BE-12: Security audit trail verification
runTest("TELADOC-BE-12", "Comprehensive security audit trail records generation, linking, querying, and saving events", function() {
  var events = backendService._getAuditLogs();
  var eventTypes = events.map(function(e) { return e.eventType; });

  assert(eventTypes.indexOf("TELADOC_HISTORY_GENERATED") !== -1, "Must log TELADOC_HISTORY_GENERATED");
  assert(eventTypes.indexOf("TELADOC_HISTORY_LINKED_TO_PATIENT_HISTORY") !== -1, "Must log TELADOC_HISTORY_LINKED_TO_PATIENT_HISTORY");
  assert(eventTypes.indexOf("TELADOC_HISTORY_QUERIED") !== -1, "Must log TELADOC_HISTORY_QUERIED");
  assert(eventTypes.indexOf("TELADOC_HISTORY_SAVED") !== -1, "Must log TELADOC_HISTORY_SAVED");
  assert(eventTypes.indexOf("TELADOC_HISTORY_ACCESS_DENIED") !== -1, "Must log TELADOC_HISTORY_ACCESS_DENIED");
  assert(eventTypes.indexOf("TELADOC_SUPPORT_PHI_REDACTED_ACCESS") !== -1, "Must log TELADOC_SUPPORT_PHI_REDACTED_ACCESS");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed === totalTests) {
  process.exit(0);
} else {
  process.exit(1);
}

