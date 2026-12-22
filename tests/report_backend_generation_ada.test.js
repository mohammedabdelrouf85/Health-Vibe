/**
 * Test Suite: Ada Health Clinical Report Generation & Dual-Table Linking
 * Target: P1 MVP Feature - Backend Report Generation, Ada Health Branding Header,
 *         Unique Reference, Accurate Timestamping, Persistence in 'reports' & 'patient_history',
 *         and RBAC Security / Cross-Patient Defense.
 *
 * Compatibility: Node v8.11.1+ (Strict ES5/ES6)
 */

var assert = require("assert");
var ReportGenerationService = require("../backend/report-generation-service.js");

console.log("\n===============================================================================");
console.log("  Ada Health Clinical Report Backend Generation & Dual-Table Linking Test Suite");
console.log("===============================================================================\n");

var testsPassed = 0;
var totalTests = 10;

function runTest(testNum, testTitle, testFn) {
  try {
    testFn();
    testsPassed++;
    console.log("  [PASS] Test " + testNum + ": " + testTitle);
  } catch (err) {
    console.error("  [FAIL] Test " + testNum + ": " + testTitle);
    console.error("         Error: " + err.message);
  }
}

// Setup & Tear-down
ReportGenerationService.resetStores();

// TEST 1: Service Initialization & Core Exports
runTest(1, "ReportGenerationService exports all required clinical generation & query methods", function () {
  assert.ok(ReportGenerationService, "ReportGenerationService should be defined");
  assert.equal(typeof ReportGenerationService.generateReport, "function", "generateReport must be a function");
  assert.equal(typeof ReportGenerationService.getReportByRef, "function", "getReportByRef must be a function");
  assert.equal(typeof ReportGenerationService.getReportByCaseId, "function", "getReportByCaseId must be a function");
  assert.equal(typeof ReportGenerationService.getPatientHistoryReports, "function", "getPatientHistoryReports must be a function");
  assert.equal(typeof ReportGenerationService.verifyReportTamperState, "function", "verifyReportTamperState must be a function");
});

// TEST 2: Ada Health Branded Header & Identity Construction
runTest(2, "Generates report with authoritative platform branding, vector SVG logo, and Ada standard", function () {
  var doctorAuth = { uid: "doc_ada_01", role: "doctor", name: "Dr. Laila Karim", licenseNumber: "MED-9011" };
  var caseData = {
    id: "case_ada_brand_01",
    patientId: "pat_youssef_1",
    patientName: "Youssef Ibrahim",
    diagnosis: "Moderate Persistent Asthma with Acute Bronchospasm"
  };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth, { isEn: true });
  assert.ok(res.success, "Generation must succeed");
  var r = res.report;

  assert.equal(r.branding.platformName, "HealthVibe AI™", "Platform name must be HealthVibe AI™");
  assert.ok(r.branding.tagline.indexOf("Respiratory Intelligence") !== -1, "Tagline must cite respiratory intelligence");
  assert.ok(r.branding.governanceStandard.indexOf("Ada Health Clinical Standard") !== -1, "Must cite Ada Health Standard");
  assert.ok(r.branding.governanceStandard.indexOf("ISO 13485") !== -1, "Must cite ISO 13485");
  assert.ok(r.branding.governanceStandard.indexOf("HIPAA") !== -1, "Must cite HIPAA compliance");
  assert.equal(r.branding.hasVectorLogo, true, "Must have vector SVG logo flag");
  assert.ok(r.documentHtml.indexOf("report-brand-svg-logo") !== -1, "Generated document HTML must embed vector logo SVG");
});

// TEST 3: Unique Report Reference Number Formatting
runTest(3, "Generates structured monospace reference code in standard HV-REP-YYYYMMDD-XXXX format", function () {
  var doctorAuth = { uid: "doc_ada_02", role: "doctor", name: "Dr. Khaled Al-Nasser" };
  var caseData = {
    id: "case_ref_test_02",
    patientId: "pat_fatima_2",
    patientName: "Fatima Al-Zahra"
  };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth);
  var reportRef = res.report.reportRef;

  assert.ok(reportRef, "Report reference must be generated");
  assert.ok(reportRef.indexOf("HV-REP-") === 0, "Reference must start with HV-REP- prefix");
  assert.ok(/^HV-REP-\d{8}-[A-F0-9]{6}$/.test(reportRef), "Reference must match standard date-hash pattern: " + reportRef);
});

// TEST 4: Accurate Issue Timestamp with Timezone Indicator
runTest(4, "Captures exact issue timestamp with ISO date, time, and timezone indicator (+03:00 / EEST)", function () {
  var doctorAuth = { uid: "doc_ada_03", role: "doctor" };
  var caseData = { id: "case_time_03", patientId: "pat_omar_3", patientName: "Omar Tarek" };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth);
  var r = res.report;

  assert.ok(r.issuedAt, "Must have issuedAt ISO timestamp");
  assert.ok(r.issuedDate, "Must have issuedDate (YYYY-MM-DD)");
  assert.ok(r.issuedTime, "Must have issuedTime (HH:mm:ss)");
  assert.ok(r.timezone.indexOf("+03:00") !== -1 || r.timezone.indexOf("EEST") !== -1, "Timezone must reflect +03:00 / EEST");
  assert.ok(r.timing.displayEn, "Timing must include localized display string");
});

// TEST 5: Cryptographic Verification Checksum & Tamper-Evidence Detection
runTest(5, "Generates cryptographic checksum (HV-AUTH-...) and detects unapproved document tampering", function () {
  var doctorAuth = { uid: "doc_ada_04", role: "doctor", licenseNumber: "EG-MED-4411" };
  var caseData = { id: "case_sec_04", patientId: "pat_mariam_4", patientName: "Mariam Salem" };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth);
  var report = res.report;

  assert.ok(report.checksum, "Must generate checksum");
  assert.ok(report.checksum.indexOf("HV-AUTH-") === 0, "Checksum must start with HV-AUTH-");

  // Verify untampered state
  var verifyRes = ReportGenerationService.verifyReportTamperState(report.reportRef);
  assert.equal(verifyRes.verified, true, "Untampered record must verify successfully");
  assert.equal(verifyRes.tamperStatus, "INTEGRITY_VERIFIED", "Status must be INTEGRITY_VERIFIED");

  // Simulate tampering in storage
  var reportsTable = ReportGenerationService._getReportsTable();
  reportsTable[report.reportRef].checksum = "HV-AUTH-MALICIOUS";

  var tamperedRes = ReportGenerationService.verifyReportTamperState(report.reportRef);
  assert.equal(tamperedRes.verified, false, "Tampered checksum must fail verification");
  assert.equal(tamperedRes.tamperStatus, "TAMPER_DETECTED", "Status must be TAMPER_DETECTED");

  // Restore
  reportsTable[report.reportRef].checksum = report.checksum;
});

// TEST 6: Primary Table Persistence ('reports' table)
runTest(6, "Persists complete clinical report document in 'reports' table indexable by ID and Ref", function () {
  var doctorAuth = { uid: "doc_ada_05", role: "doctor" };
  var caseData = { id: "case_repo_05", patientId: "pat_hassan_5", patientName: "Hassan Ali" };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth);
  var r = res.report;

  var table = ReportGenerationService._getReportsTable();
  assert.ok(table[r.id], "Report must be stored by report ID in reports table");
  assert.ok(table[r.reportRef], "Report must be stored by unique reference in reports table");
  assert.equal(table[r.id].status, "GENERATED_AND_LINKED", "Status must be GENERATED_AND_LINKED");
  assert.ok(table[r.id].documentHtml, "Stored report must contain standalone documentHtml");
});

// TEST 7: Patient Medical History Linking ('patient_history' table)
runTest(7, "Creates linked history record in 'patient_history' table with diagnosis and reportRef", function () {
  var doctorAuth = { uid: "doc_ada_06", role: "doctor", name: "Dr. Sarah" };
  var caseData = {
    id: "case_hist_06",
    patientId: "pat_nour_06",
    patientName: "Nour El-Din",
    clinicalDiagnosis: "Severe Reactive Airway Disease"
  };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth);
  var historyRes = ReportGenerationService.getPatientHistoryReports("pat_nour_06");

  assert.ok(historyRes.success, "Querying patient history must succeed");
  assert.equal(historyRes.totalReports, 1, "Must have 1 linked report in patient history");

  var entry = historyRes.history[0];
  assert.equal(entry.recordType, "CLINICAL_REPORT", "History entry recordType must be CLINICAL_REPORT");
  assert.equal(entry.reportRef, res.report.reportRef, "History reportRef must match generated reportRef");
  assert.equal(entry.diagnosis, "Severe Reactive Airway Disease", "History entry must record clinical diagnosis");
  assert.equal(entry.status, "ARCHIVED_IN_HISTORY", "History status must be ARCHIVED_IN_HISTORY");
});

// TEST 8: Atomic Cross-Referencing between 'reports' and 'patient_history'
runTest(8, "Verifies bidirectional cross-referencing between reports table and patient_history table", function () {
  var doctorAuth = { uid: "doc_ada_07", role: "doctor" };
  var caseData = { id: "case_atomic_07", patientId: "pat_tariq_07", patientName: "Tariq Aziz" };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth);
  var report = res.report;
  var history = res.historyEntry;

  assert.equal(report.linkedHistoryId, history.id, "Report must store linked history entry ID");
  assert.equal(history.linkedReportId, report.id, "History entry must store linked report document ID");
});

// TEST 9: Doctor Role Authorization Gatekeeping & Anti-Spoofing
runTest(9, "Strictly rejects report generation attempts by non-doctor roles (Patients / Unauthenticated)", function () {
  var caseData = { id: "case_spoof_08", patientId: "pat_test_08" };

  // 1. Unauthenticated attempt
  var failedUnauth = false;
  try {
    ReportGenerationService.generateReport(caseData, null);
  } catch (err) {
    failedUnauth = true;
    assert.equal(err.code, "AUTHENTICATION_REQUIRED", "Must throw AUTHENTICATION_REQUIRED");
  }
  assert.ok(failedUnauth, "Unauthenticated report generation must fail");

  // 2. Patient role attempt (spoofing prevention)
  var failedPatient = false;
  try {
    ReportGenerationService.generateReport(caseData, { uid: "pat_malicious_01", role: "patient" });
  } catch (err2) {
    failedPatient = true;
    assert.equal(err2.code, "PERMISSION_DENIED", "Must throw PERMISSION_DENIED for patient role");
  }
  assert.ok(failedPatient, "Patient role report generation must fail");
});

// TEST 10: Cross-Patient Access Defense & Boundary Isolation
runTest(10, "Defends against cross-patient boundary violations (Patient A cannot view Patient B's report)", function () {
  var doctorAuth = { uid: "doc_ada_10", role: "doctor" };
  var caseDataA = { id: "case_iso_A", patientId: "patient_alice", patientName: "Alice" };
  var caseDataB = { id: "case_iso_B", patientId: "patient_bob", patientName: "Bob" };

  var resA = ReportGenerationService.generateReport(caseDataA, doctorAuth);
  var resB = ReportGenerationService.generateReport(caseDataB, doctorAuth);

  // 1. Alice queries her own report -> Success
  var aliceOwn = ReportGenerationService.getReportByRef(resA.report.reportRef, { uid: "patient_alice", role: "patient" });
  assert.ok(aliceOwn.success, "Alice must be allowed to read her own report");

  // 2. Alice tries to read Bob's report -> Forbidden (403)
  var crossBlocked = false;
  try {
    ReportGenerationService.getReportByRef(resB.report.reportRef, { uid: "patient_alice", role: "patient" });
  } catch (err) {
    crossBlocked = true;
    assert.equal(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Must throw FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.ok(crossBlocked, "Cross-patient report query must be strictly blocked");

  // 3. Alice tries to retrieve Bob's history reports -> Forbidden (403)
  var historyCrossBlocked = false;
  try {
    ReportGenerationService.getPatientHistoryReports("patient_bob", { uid: "patient_alice", role: "patient" });
  } catch (err2) {
    historyCrossBlocked = true;
    assert.equal(err2.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Must block cross-patient history access");
  }
  assert.ok(historyCrossBlocked, "Cross-patient history query must be strictly blocked");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  Results: " + testsPassed + " / " + totalTests + " tests passed successfully.");
console.log("===============================================================================\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  console.log("  ALL TESTS PASSED WITH 100% SUCCESS.\n");
}
