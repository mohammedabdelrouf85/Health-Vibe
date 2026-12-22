/**
 * Test Suite: NuvoAir Medical™ Vitals & Symptoms Summary Backend Generation & Dual-Table Linking
 * Target: P1 MVP Feature - Backend Engine, Hero Vitals (SpO2, RR, Temp), Clean Symptoms Table,
 *         Dual-Table Linking (reports & patient_history), File Persistence, Chronological Vitals Timeline,
 *         and RBAC Security / Privacy Redaction.
 *
 * Benchmark: NuvoAir Medical Respiratory Protocol • ISO 13485 / ATS/ERS Standards
 * Compatibility: Node v8.11.1+ (Strict ES5/ES6)
 */

var assert = require("assert");
var ReportGenerationService = require("../backend/report-generation-service.js");

console.log("\n===============================================================================");
console.log("  NuvoAir Medical™ Backend Vitals & Symptoms Generation & Dual-Table Test Suite");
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
    if (err.stack) {
      console.error("         " + err.stack.split("\n").slice(1, 4).join("\n         "));
    }
  }
}

// Reset stores before running
ReportGenerationService.resetStores();

// TEST 1: Service NuvoAir Method Exports
runTest(1, "ReportGenerationService exports NuvoAir assessment, table, file saving, and timeline methods", function () {
  assert.ok(ReportGenerationService, "ReportGenerationService must be defined");
  assert.equal(typeof ReportGenerationService.buildNuvoAirAssessment, "function", "buildNuvoAirAssessment must be exported");
  assert.equal(typeof ReportGenerationService.formatBackendNuvoAirSeverity, "function", "formatBackendNuvoAirSeverity must be exported");
  assert.equal(typeof ReportGenerationService.buildBackendNuvoAirSection, "function", "buildBackendNuvoAirSection must be exported");
  assert.equal(typeof ReportGenerationService.saveReportToFile, "function", "saveReportToFile must be exported");
  assert.equal(typeof ReportGenerationService.getReportNuvoAirSummary, "function", "getReportNuvoAirSummary must be exported");
  assert.equal(typeof ReportGenerationService.getPatientVitalsTimeline, "function", "getPatientVitalsTimeline must be exported");
});

// TEST 2: Physiological Hero Vitals Extraction & Clinical Tiering
runTest(2, "Extracts SpO2, RR, Temp (Celsius & Fahrenheit), and Pulse with accurate ATS/ERS clinical tiering", function () {
  var timing = ReportGenerationService.formatAccurateTimestamps(new Date());
  var caseData = {
    vitals: {
      spO2: 93,
      respiratoryRate: 24,
      temperature: 38.2,
      pulse: 88
    },
    symptoms: {
      breathingDifficulty: "moderate",
      coughLevel: "mild",
      chestPain: "none",
      duration: "3 days",
      progression: "Worsening on exertion"
    }
  };

  var assessment = ReportGenerationService.buildNuvoAirAssessment(caseData, timing, true);
  assert.ok(assessment, "Assessment object must be generated");
  assert.equal(assessment.standard.indexOf("NuvoAir Medical"), 0, "Must reference NuvoAir Medical standard");
  
  // SpO2
  assert.equal(assessment.vitals.spO2.value, 93, "SpO2 must be 93%");
  assert.equal(assessment.vitals.spO2.isHypoxia, true, "93% is mild hypoxia");
  assert.equal(assessment.vitals.spO2.tierClass, "status-caution", "Tier class must be status-caution");
  assert.equal(assessment.vitals.spO2.color, "#d97706", "Color must be amber/caution");

  // Respiratory Rate
  assert.equal(assessment.vitals.respiratoryRate.value, 24, "RR must be 24 bpm");
  assert.equal(assessment.vitals.respiratoryRate.isTachypnea, true, "24 bpm is tachypnea");
  assert.equal(assessment.vitals.respiratoryRate.tierClass, "status-caution", "Tier class must be status-caution");

  // Temperature
  assert.equal(assessment.vitals.temperature.valueCelsius, 38.2, "Temp Celsius must be 38.2");
  assert.ok(assessment.vitals.temperature.valueFahrenheit >= 100.5, "Fahrenheit must be computed correctly");
  assert.equal(assessment.vitals.temperature.isFever, true, "38.2 C is fever");

  // Pulse
  assert.equal(assessment.vitals.pulse.value, 88, "Pulse must be 88 bpm");
});

// TEST 3: Clean Structured Symptoms Extraction & Normalization
runTest(3, "Extracts patient-reported symptoms into structured clean list with standardized severity badges", function () {
  var timing = ReportGenerationService.formatAccurateTimestamps(new Date());
  var caseData = {
    symptoms: {
      breathingDifficulty: "severe",
      coughLevel: "moderate",
      chestPain: "mild",
      duration: "4 days",
      progression: "Rapidly worsening nocturnal episodes"
    },
    asthmaCopd: "Asthmatic since childhood",
    patientNotes: "Patient reports cold weather triggers"
  };

  var assessment = ReportGenerationService.buildNuvoAirAssessment(caseData, timing, false);
  assert.ok(Array.isArray(assessment.symptoms), "Symptoms must be an array");
  assert.equal(assessment.symptoms.length, 3, "Must extract 3 core respiratory symptoms");

  var dyspnea = assessment.symptoms[0];
  assert.equal(dyspnea.symptomId, "dyspnea");
  assert.equal(dyspnea.severity, "severe");
  assert.equal(dyspnea.pillClass, "severity-severe");

  var cough = assessment.symptoms[1];
  assert.equal(cough.symptomId, "cough");
  assert.equal(cough.severity, "moderate");

  var chestPain = assessment.symptoms[2];
  assert.equal(chestPain.symptomId, "chestPain");
  assert.equal(chestPain.severity, "mild");

  assert.equal(assessment.clinicalContext.asthmaCopd, "Asthmatic since childhood");
  assert.equal(assessment.clinicalContext.patientNotes, "Patient reports cold weather triggers");
});

// TEST 4: Atomic Dual-Table Linking (reports & patient_history)
runTest(4, "generateReport saves record into 'reports' table and links atomically into 'patient_history' table", function () {
  var doctorAuth = { uid: "doc_nuvo_01", role: "doctor", name: "Dr. Khaled Al-Nasser", licenseNumber: "MED-NUVO-881" };
  var caseData = {
    id: "case_dual_link_01",
    patientId: "pat_nuvo_link_01",
    patientName: "سامي منصور الحربي",
    patientMrn: "MRN-SAM-901",
    vitals: { spO2: 96, respiratoryRate: 18, temperature: 36.8, pulse: 74 },
    symptoms: { breathingDifficulty: "mild", coughLevel: "none", chestPain: "none" }
  };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth, { isEn: false });
  assert.ok(res.success, "generateReport must succeed");
  assert.ok(res.report, "Must return reportRecord");
  assert.ok(res.historyEntry, "Must return historyEntry");

  // Verify 'reports' table persistence
  var reportsTable = ReportGenerationService._getReportsTable();
  assert.ok(reportsTable[res.report.id], "Report must exist in _reportsTable by ID");
  assert.ok(reportsTable[res.report.reportRef], "Report must exist in _reportsTable by reportRef");
  assert.ok(res.report.nuvoairAssessment, "reportRecord must contain nuvoairAssessment");

  // Verify 'patient_history' table linking
  var historyTable = ReportGenerationService._getPatientHistoryTable();
  var patHistory = historyTable["pat_nuvo_link_01"];
  assert.ok(Array.isArray(patHistory), "Patient history must be an array");
  assert.ok(patHistory.length >= 1, "Patient history must contain the linked report entry");

  var entry = patHistory[patHistory.length - 1];
  assert.equal(entry.linkedReportId, res.report.id, "linkedReportId must match report ID");
  assert.equal(entry.reportRef, res.report.reportRef, "reportRef must match");
  assert.ok(entry.nuvoairVitalsSnapshot, "Must store nuvoairVitalsSnapshot in historyEntry");
  assert.equal(entry.nuvoairVitalsSnapshot.spO2, 96, "History snapshot must preserve SpO2");
  assert.equal(entry.nuvoairVitalsSnapshot.respiratoryRate, 18, "History snapshot must preserve RR");
});

// TEST 5: Standalone HTML Document Generation with NuvoAir Clean Table & Hero Grid
runTest(5, "Builds standalone printable HTML report embedding NuvoAir card, vitals grid, and clean table", function () {
  var doctorAuth = { uid: "doc_nuvo_02", role: "doctor", name: "Dr. Laila Karim" };
  var caseData = {
    id: "case_html_embed_02",
    patientId: "pat_html_02",
    vitals: { spO2: 91, respiratoryRate: 26, temperature: 37.8, pulse: 92 },
    symptoms: { breathingDifficulty: "moderate", coughLevel: "mild", chestPain: "none", duration: "2 days" }
  };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth, { isEn: true });
  var html = res.report.documentHtml;

  assert.ok(html.indexOf("nuvoair-vitals-symptoms-card") !== -1, "HTML must embed .nuvoair-vitals-symptoms-card");
  assert.ok(html.indexOf("nuvoair-vitals-grid") !== -1, "HTML must embed .nuvoair-vitals-grid");
  assert.ok(html.indexOf("nuvoair-symptoms-table") !== -1, "HTML must embed .nuvoair-symptoms-table");
  assert.ok(html.indexOf('data-vital="spo2"') !== -1, "HTML must contain SpO2 vital card");
  assert.ok(html.indexOf('data-vital="respiratoryRate"') !== -1, "HTML must contain Respiratory Rate vital card");
  assert.ok(html.indexOf('data-vital="temperature"') !== -1, "HTML must contain Body Temperature vital card");
  assert.ok(html.indexOf('data-symptom="dyspnea"') !== -1, "HTML must contain Dyspnea symptom row");
  assert.ok(html.indexOf('<bdi') !== -1, "HTML must include BiDi isolation for numeric units");
});

// TEST 6: File Persistence Engine (Saving to Storage Directory)
runTest(6, "saveReportToFile saves standalone HTML and JSON documents to persistent storage and logs audit event", function () {
  var doctorAuth = { uid: "doc_nuvo_03", role: "doctor" };
  var caseData = {
    id: "case_save_file_03",
    patientId: "pat_save_file_03",
    vitals: { spO2: 98, respiratoryRate: 15, temperature: 37.0 }
  };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth, { isEn: true, saveToFile: true });
  assert.ok(res.filePersistence, "Must return filePersistence result");
  assert.ok(res.filePersistence.htmlFilePath, "Must return htmlFilePath");
  assert.ok(res.filePersistence.jsonFilePath, "Must return jsonFilePath");

  // Verify explicit saving method
  var directSave = ReportGenerationService.saveReportToFile(res.report.reportRef);
  assert.ok(directSave.success, "Explicit saveReportToFile must succeed");
  assert.equal(directSave.reportRef, res.report.reportRef);

  // Check audit trail
  var audits = ReportGenerationService.getReportSecurityAuditEvents(res.report.reportRef);
  var persistedEvents = audits.filter(function (e) { return e.eventType === "REPORT_FILE_PERSISTED"; });
  assert.ok(persistedEvents.length >= 1, "Must log REPORT_FILE_PERSISTED in audit trail");
});

// TEST 7: Critical Vitals Emergency Trigger & Audit Alert
runTest(7, "Flags critical hypoxemia (SpO2 < 90%) and tachypnea, triggering NUVOAIR_CRITICAL_VITALS_TRIGGERED", function () {
  var doctorAuth = { uid: "doc_nuvo_04", role: "doctor" };
  var criticalCase = {
    id: "case_critical_alert_04",
    patientId: "pat_crit_04",
    vitals: { spO2: 88, respiratoryRate: 34, temperature: 39.1, pulse: 120 },
    symptoms: { breathingDifficulty: "severe", chestPain: "severe" }
  };

  var res = ReportGenerationService.generateReport(criticalCase, doctorAuth, { isEn: false });
  var assessment = res.nuvoairAssessment;

  assert.equal(assessment.criticalTriggers.hasCriticalAlert, true, "Must flag hasCriticalAlert = true");
  assert.equal(assessment.criticalTriggers.isSevereHypoxia, true, "Must flag isSevereHypoxia = true");
  assert.equal(assessment.criticalTriggers.isSevereTachypnea, true, "Must flag isSevereTachypnea = true");
  assert.equal(assessment.criticalTriggers.isHighFever, true, "Must flag isHighFever = true");

  var audits = ReportGenerationService.getReportSecurityAuditEvents(res.report.reportRef);
  var alertEvent = audits.find(function (e) { return e.eventType === "NUVOAIR_CRITICAL_VITALS_TRIGGERED"; });
  assert.ok(alertEvent, "Must log NUVOAIR_CRITICAL_VITALS_TRIGGERED in medical audit trail");
});

// TEST 8: Dedicated NuvoAir Summary Retrieval & Privacy Redaction for Support Role
runTest(8, "getReportNuvoAirSummary returns structured summary and redacts patient notes for support role", function () {
  var doctorAuth = { uid: "doc_nuvo_05", role: "doctor" };
  var caseData = {
    id: "case_support_redact_05",
    patientId: "pat_support_05",
    vitals: { spO2: 95, respiratoryRate: 18, temperature: 37.1 },
    patientNotes: "Private clinical notes: Patient feeling severe emotional anxiety."
  };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth);
  var reportRef = res.report.reportRef;

  // 1. Doctor caller
  var docSummary = ReportGenerationService.getReportNuvoAirSummary(reportRef, doctorAuth);
  assert.ok(docSummary.success);
  assert.equal(docSummary.isSupportRedacted, false);
  assert.equal(docSummary.nuvoairAssessment.clinicalContext.patientNotes, "Private clinical notes: Patient feeling severe emotional anxiety.");

  // 2. Support role caller
  var supportAuth = { uid: "support_agent_09", role: "support", isSupport: true };
  var supportSummary = ReportGenerationService.getReportNuvoAirSummary(reportRef, supportAuth);
  assert.ok(supportSummary.success);
  assert.equal(supportSummary.isSupportRedacted, true);
  assert.ok(supportSummary.nuvoairAssessment.clinicalContext.patientNotes.indexOf("Redacted") !== -1, "Patient notes must be redacted for support view");
});

// TEST 9: Chronological Patient Vitals Timeline Across Assessments
runTest(9, "getPatientVitalsTimeline queries patient_history and builds chronological SpO2, RR, and Temp progression", function () {
  var doctorAuth = { uid: "doc_nuvo_06", role: "doctor" };
  var patientId = "pat_timeline_patient_99";

  // Encounter 1: Day 1 (Acute illness)
  ReportGenerationService.generateReport({
    id: "case_timeline_day1",
    patientId: patientId,
    encounterDate: "2026-10-25",
    vitals: { spO2: 91, respiratoryRate: 26, temperature: 38.6 },
    symptoms: { breathingDifficulty: "severe" }
  }, doctorAuth);

  // Encounter 2: Day 3 (Improving)
  ReportGenerationService.generateReport({
    id: "case_timeline_day3",
    patientId: patientId,
    encounterDate: "2026-10-27",
    vitals: { spO2: 95, respiratoryRate: 19, temperature: 37.4 },
    symptoms: { breathingDifficulty: "moderate" }
  }, doctorAuth);

  // Encounter 3: Day 5 (Resolved)
  ReportGenerationService.generateReport({
    id: "case_timeline_day5",
    patientId: patientId,
    encounterDate: "2026-10-29",
    vitals: { spO2: 98, respiratoryRate: 16, temperature: 36.9 },
    symptoms: { breathingDifficulty: "none" }
  }, doctorAuth);

  var timelineRes = ReportGenerationService.getPatientVitalsTimeline(patientId, doctorAuth);
  assert.ok(timelineRes.success);
  assert.equal(timelineRes.totalAssessments, 3, "Must return 3 assessments in timeline");
  assert.equal(timelineRes.timeline[0].spO2, 91, "First assessment SpO2 must be 91");
  assert.equal(timelineRes.timeline[1].spO2, 95, "Second assessment SpO2 must be 95");
  assert.equal(timelineRes.timeline[2].spO2, 98, "Third assessment SpO2 must be 98");
});

// TEST 10: Security & Cross-Patient Boundary Defense
runTest(10, "Enforces strict RBAC: Prevents unassigned patients from accessing another patient's vitals timeline", function () {
  var patientAAuth = { uid: "pat_patient_A", role: "patient" };
  var patientBAuth = { uid: "pat_patient_B", role: "patient" };

  // Patient A tries to access Patient B's timeline
  assert.throws(function () {
    ReportGenerationService.getPatientVitalsTimeline("pat_patient_B", patientAAuth);
  }, /FORBIDDEN_CROSS_PATIENT_ACCESS/, "Cross-patient vitals access must be denied with FORBIDDEN_CROSS_PATIENT_ACCESS");

  // Non-doctor role tries to generate report
  assert.throws(function () {
    ReportGenerationService.generateReport({ id: "case_hack_01", patientId: "pat_01" }, patientAAuth);
  }, /PERMISSION_DENIED/, "Patient role must be denied from generating official clinical report");
});

console.log("\n===============================================================================");
console.log("  Results: " + testsPassed + " / " + totalTests + " test cases passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%).");
console.log("===============================================================================\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
