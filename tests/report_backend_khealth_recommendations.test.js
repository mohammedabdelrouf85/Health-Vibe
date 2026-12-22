/**
 * Test Suite: K Health Clinician-Approved Personalized Care Plan & Actionable Next Steps Backend Generation
 * Target: P1 MVP Feature - Backend Engine, 4-Pillar Recovery Framework, Patient Readability,
 *         Dual-Table Linking (reports & patient_history), File Persistence, Chronological Care Plan Timeline,
 *         and RBAC Security / Support Role PHI Redaction.
 *
 * Benchmark: K Health Clinical AI & Primary Care Protocol • Plain-Language Patient Safety Standard
 * Compatibility: Node v8.11.1+ (Strict ES5/ES6)
 */

var assert = require("assert");
var ReportGenerationService = require("../backend/report-generation-service.js");

console.log("\n===============================================================================");
console.log("  K Health Backend Care Plan Generation & Dual-Table Linking Test Suite");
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

// TEST 1: Service K Health Method Exports
runTest(1, "ReportGenerationService exports K Health care plan builder, HTML section, and retrieval methods", function () {
  assert.ok(ReportGenerationService, "ReportGenerationService must be defined");
  assert.equal(typeof ReportGenerationService.buildKHealthCarePlan, "function", "buildKHealthCarePlan must be exported");
  assert.equal(typeof ReportGenerationService.buildBackendKHealthSection, "function", "buildBackendKHealthSection must be exported");
  assert.equal(typeof ReportGenerationService.getReportKHealthCarePlan, "function", "getReportKHealthCarePlan must be exported");
  assert.equal(typeof ReportGenerationService.getPatientCarePlanTimeline, "function", "getPatientCarePlanTimeline must be exported");
  assert.equal(typeof ReportGenerationService.saveReportToFile, "function", "saveReportToFile must be exported");
});

// TEST 2: 4-Pillars Recovery Extraction & Clinician Approval Banner
runTest(2, "Extracts 4 recovery pillars (Medications, Monitoring, Lifestyle, Timeline) with clear patient-readable language", function () {
  var timing = ReportGenerationService.formatAccurateTimestamps(new Date());
  var doctorInfo = {
    uid: "doc_khealth_01",
    name: "د. خالد السعيد",
    licenseNumber: "SA-MED-9942",
    specialty: "طب الأسرة والطب الباطني"
  };
  var caseData = {
    recommendations: {
      medications: [
        { name: "أموكسيسيلين (Amoxicillin)", dosage: "500 ملجم", frequency: "كل 8 ساعات", duration: "7 أيام", instructions: "مع الطعام وتناول كوب ماء كامل" },
        { name: "باراسيتامول (Paracetamol)", dosage: "1000 ملجم", frequency: "عند اللزوم كل 6 ساعات", duration: "3 أيام", instructions: "لتسكين الألم وخفض الحرارة" }
      ],
      monitoring: [
        "قياس نسبة الأكسجين SpO2 مرتين يومياً (صباحاً ومساءً)",
        "تسجيل درجة الحرارة كل 8 ساعات"
      ],
      lifestyle: [
        "الراحة التامة في الفراش لمدة 48 ساعة",
        "تناول 2.5 إلى 3 لترات من الماء والسوائل الدافئة يومياً"
      ],
      timeline: {
        expectedRecovery: "من 5 إلى 7 أيام مع الالتزام التام بالجرعات",
        followUpTimeline: "استشارة متابعة بعد 5 أيام لتقييم الاستجابة السريرية"
      },
      nextStepsChecklist: [
        { text: "صرف الوصفة الطبية من الصيدلية المعتمدة", urgent: true },
        { text: "بدء تناول أول جرعة من المضاد الحيوي في الموعد المحدد", urgent: true },
        { text: "جدولة موعد الاستشارة الافتراضية للمتابعة", urgent: false }
      ]
    }
  };

  var carePlan = ReportGenerationService.buildKHealthCarePlan(caseData, timing, false, doctorInfo);
  assert.ok(carePlan, "Care plan object must be generated");
  assert.equal(carePlan.standard, "K Health Personalized Clinical Care Protocol", "Must specify K Health protocol standard");
  assert.ok(carePlan.clinicianApproval, "Clinician approval banner must be present");
  assert.equal(carePlan.clinicianApproval.doctorName, "د. خالد السعيد");
  assert.equal(carePlan.clinicianApproval.doctorLicense, "SA-MED-9942");

  // Pillars check
  assert.ok(carePlan.pillars, "4 Pillars must be defined");
  assert.equal(carePlan.pillars.medications.count, 2, "Must contain 2 medications");
  assert.equal(carePlan.pillars.medications.items[0].name, "أموكسيسيلين (Amoxicillin)");
  assert.equal(carePlan.pillars.monitoring.items.length, 2, "Must contain 2 monitoring items");
  assert.equal(carePlan.pillars.lifestyle.items.length, 2, "Must contain 2 lifestyle items");
  assert.ok(carePlan.pillars.timeline.expectedRecovery.length > 0, "Timeline expected recovery must be set");
  assert.ok(carePlan.pillars.timeline.followUpTimeline.length > 0, "Follow up timeline must be set");

  // Checklist check
  assert.ok(Array.isArray(carePlan.actionSteps), "Action steps checklist must be an array");
  assert.equal(carePlan.actionSteps.length, 3, "Must have 3 action steps");
  assert.equal(carePlan.actionSteps[0].urgent, true, "First step must be marked urgent");
});

// TEST 3: Fallback Supportive Care Advice when No Prescriptions
runTest(3, "Generates supportive non-pharmacological care advice when no medications are prescribed", function () {
  var timing = ReportGenerationService.formatAccurateTimestamps(new Date());
  var caseData = {
    recommendations: {
      medications: []
    }
  };

  var carePlanAr = ReportGenerationService.buildKHealthCarePlan(caseData, timing, false);
  assert.equal(carePlanAr.pillars.medications.count, 0, "Medications count must be 0");
  assert.ok(carePlanAr.pillars.medications.items[0].instructions.indexOf("لا توجد وصفات دوائية جديدة") !== -1, "Must generate Arabic fallback message");

  var carePlanEn = ReportGenerationService.buildKHealthCarePlan(caseData, timing, true);
  assert.ok(carePlanEn.pillars.medications.items[0].instructions.indexOf("No new prescription medications required") !== -1, "Must generate English fallback message");
});

// TEST 4: Emergency Red-Flags Detection & Emergency Banner Generation
runTest(4, "Detects critical emergency red flags and configures emergency banner with hotline 937/911", function () {
  var timing = ReportGenerationService.formatAccurateTimestamps(new Date());
  var caseDataWithRedFlags = {
    recommendations: {
      emergencyWarning: "صعوبة حادة بالتنفس أو ألم ضاغط في الصدر أو زرقة في الشفتين",
      emergencyHotline: "937"
    }
  };

  var carePlan = ReportGenerationService.buildKHealthCarePlan(caseDataWithRedFlags, timing, false);
  assert.equal(carePlan.hasEmergencyRedFlags, true, "hasEmergencyRedFlags must be true");
  assert.ok(carePlan.emergencyRedFlags, "emergencyRedFlags must exist");
  assert.equal(carePlan.emergencyRedFlags.hotline, "937", "Emergency hotline must be 937");
  assert.ok(carePlan.emergencyRedFlags.warningText.indexOf("صعوبة حادة بالتنفس") !== -1, "Warning text must match");
});

// TEST 5: Atomic Dual-Table Linking (reports & patient_history)
runTest(5, "generateReport saves K Health care plan in 'reports' table and links atomically into 'patient_history' table", function () {
  var doctorAuth = { uid: "doc_khealth_link_01", role: "doctor", name: "Dr. Tariq Al-Ghamdi", licenseNumber: "MED-KHL-701" };
  var caseData = {
    id: "case_khealth_link_01",
    patientId: "pat_khealth_link_01",
    patientName: "عبدالرحمن الشمري",
    patientMrn: "MRN-KHL-8801",
    vitals: { spO2: 97, respiratoryRate: 17, temperature: 36.9 },
    recommendations: {
      medications: [{ name: "Azithromycin 500mg", dosage: "500mg", frequency: "Daily", duration: "3 days" }],
      monitoring: ["Daily temperature check"],
      lifestyle: ["Ample rest and hydration"],
      timeline: { expectedRecovery: "4 days", followUpTimeline: "If symptoms persist beyond 5 days" },
      nextStepsChecklist: [{ text: "Pick up antibiotics", urgent: true }]
    }
  };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth, { isEn: true });
  assert.ok(res.success, "generateReport must succeed");
  assert.ok(res.report, "Must return reportRecord");
  assert.ok(res.historyEntry, "Must return historyEntry");

  // Verify 'reports' table persistence
  var reportsTable = ReportGenerationService._getReportsTable();
  assert.ok(reportsTable[res.report.id], "Report must exist in _reportsTable by ID");
  assert.ok(reportsTable[res.report.reportRef], "Report must exist in _reportsTable by reportRef");
  assert.ok(res.report.khealthCarePlan, "reportRecord must contain khealthCarePlan");
  assert.equal(res.report.khealthCarePlan.pillars.medications.count, 1);
  assert.ok(Array.isArray(res.report.khealthActionSteps), "khealthActionSteps must be attached to report");

  // Verify 'patient_history' table linking
  var historyTable = ReportGenerationService._getPatientHistoryTable();
  var patHistory = historyTable["pat_khealth_link_01"];
  assert.ok(Array.isArray(patHistory), "Patient history must be an array");
  assert.ok(patHistory.length >= 1, "Patient history must contain the linked report entry");

  var entry = patHistory[patHistory.length - 1];
  assert.equal(entry.linkedReportId, res.report.id, "linkedReportId must match report ID");
  assert.equal(entry.reportRef, res.report.reportRef, "reportRef must match");
  assert.ok(entry.khealthCarePlanSnapshot, "Must store khealthCarePlanSnapshot in historyEntry");
  assert.equal(entry.khealthCarePlanSnapshot.medicationsCount, 1, "Snapshot must record medication count");
  assert.equal(entry.khealthCarePlanSnapshot.actionStepsCount, 1, "Snapshot must record action steps count");
  assert.equal(entry.hasEmergencyRedFlags, false, "Red flag indicator must be recorded");
});

// TEST 6: Standalone HTML Document Generation with K Health 4 Pillars & Checklist
runTest(6, "Builds standalone printable HTML report embedding K Health card, 4 pillars grid, and checklist", function () {
  var doctorAuth = { uid: "doc_khealth_02", role: "doctor", name: "Dr. Mona Al-Zahrani", licenseNumber: "MED-KHL-202" };
  var caseData = {
    id: "case_khealth_html_02",
    patientId: "pat_khealth_html_02",
    vitals: { spO2: 95, respiratoryRate: 20, temperature: 37.5 },
    recommendations: {
      medications: [{ name: "فيتامين ج (Vitamin C)", dosage: "1000 ملجم", frequency: "يومياً", duration: "10 أيام" }],
      monitoring: ["مراقبة الأعراض التنفسية يومياً"],
      lifestyle: ["شرب السوائل الدافئة"],
      timeline: { expectedRecovery: "3-5 أيام", followUpTimeline: "متابعة عند الحاجة" },
      nextStepsChecklist: [{ text: "شرب السوائل بانتظام", urgent: false }],
      emergencyWarning: "صعوبة شديدة في التنفس",
      emergencyHotline: "937"
    }
  };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth, { isEn: false });
  var html = res.report.documentHtml;

  assert.ok(html.indexOf("khealth-recommendations-card") !== -1, "HTML must embed .khealth-recommendations-card");
  assert.ok(html.indexOf("khealth-approval-banner") !== -1, "HTML must embed .khealth-approval-banner");
  assert.ok(html.indexOf("khealth-pillars-grid") !== -1, "HTML must embed .khealth-pillars-grid");
  assert.ok(html.indexOf("khealth-pillar-meds") !== -1, "HTML must embed medications pillar");
  assert.ok(html.indexOf("khealth-pillar-monitoring") !== -1, "HTML must embed monitoring pillar");
  assert.ok(html.indexOf("khealth-pillar-lifestyle") !== -1, "HTML must embed lifestyle pillar");
  assert.ok(html.indexOf("khealth-pillar-timeline") !== -1, "HTML must embed timeline pillar");
  assert.ok(html.indexOf("khealth-checklist") !== -1, "HTML must embed action checklist");
  assert.ok(html.indexOf("khealth-emergency-banner") !== -1, "HTML must embed emergency banner");
  assert.ok(html.indexOf("<bdi") !== -1, "HTML must contain BiDi isolation tags");
});

// TEST 7: File Persistence & Audit Logging
runTest(7, "saveReportToFile saves standalone HTML and JSON documents and logs KHEALTH_CARE_PLAN_GENERATED audit event", function () {
  var doctorAuth = { uid: "doc_khealth_03", role: "doctor", name: "Dr. Basil Othman" };
  var caseData = {
    id: "case_khealth_file_03",
    patientId: "pat_khealth_file_03",
    recommendations: {
      medications: [{ name: "Paracetamol 500mg", dosage: "500mg", frequency: "PRN", duration: "3 days" }]
    }
  };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth, { isEn: true, saveToFile: true });
  assert.ok(res.filePersistence, "Must return filePersistence result");
  assert.ok(res.filePersistence.htmlFilePath, "Must return htmlFilePath");
  assert.ok(res.filePersistence.jsonFilePath, "Must return jsonFilePath");

  // Verify Audit Log
  var auditLogs = ReportGenerationService._getAuditLogs();
  var khealthAudit = auditLogs.filter(function (entry) {
    return entry.action === "KHEALTH_CARE_PLAN_GENERATED" && entry.reportId === res.report.id;
  });
  assert.ok(khealthAudit.length >= 1, "Must log KHEALTH_CARE_PLAN_GENERATED audit log");
  assert.equal(khealthAudit[0].patientId, "pat_khealth_file_03");
});

// TEST 8: Authorized Clinical Access & Support Role PHI Redaction
runTest(8, "getReportKHealthCarePlan grants full clinical care plan to patient/doctor and shields PHI for support", function () {
  var doctorAuth = { uid: "doc_khealth_04", role: "doctor", name: "Dr. Salem Al-Dossari", licenseNumber: "MED-SA-4001" };
  var caseData = {
    id: "case_khealth_rbac_04",
    patientId: "pat_khealth_rbac_04",
    patientName: "نورة القحطاني",
    recommendations: {
      medications: [{ name: "Omeprazole 20mg", dosage: "20mg", frequency: "Before breakfast", duration: "14 days" }],
      monitoring: ["Track heartburn symptoms daily"],
      lifestyle: ["Avoid acidic and spicy meals"],
      timeline: { expectedRecovery: "2 weeks", followUpTimeline: "Review after 14 days" }
    }
  };

  var res = ReportGenerationService.generateReport(caseData, doctorAuth, { isEn: true });
  var reportRef = res.report.reportRef;

  // Patient access
  var patAuth = { uid: "pat_khealth_rbac_04", role: "patient" };
  var patPlan = ReportGenerationService.getReportKHealthCarePlan(reportRef, patAuth);
  assert.ok(patPlan, "Patient must retrieve care plan");
  assert.equal(patPlan.patientId, "pat_khealth_rbac_04");
  assert.equal(patPlan.isSupportRedacted, false, "Patient must have unredacted view");

  // Assigned Doctor access
  var docPlan = ReportGenerationService.getReportKHealthCarePlan(reportRef, doctorAuth);
  assert.ok(docPlan, "Doctor must retrieve care plan");
  assert.equal(docPlan.isSupportRedacted, false, "Doctor must have unredacted view");

  // Support role access (HIPAA/PHI shielding)
  var supportAuth = { uid: "sup_khealth_01", role: "support", name: "Tech Support Agent" };
  var supPlan = ReportGenerationService.getReportKHealthCarePlan(reportRef, supportAuth);
  assert.ok(supPlan, "Support must be granted redacted care plan");
  assert.equal(supPlan.isSupportRedacted, true, "Support view must have isSupportRedacted: true");
  assert.equal(supPlan.clinicianApproval.doctorLicense, "[REDACTED_SUPPORT_VIEW]", "Doctor license must be shielded");
  assert.equal(supPlan.pillars.medications.items[0].dosage, "[REDACTED_CLINICAL_DOSAGE]", "Dosage must be shielded");
});

// TEST 9: Longitudinal Care Plan Timeline Query
runTest(9, "getPatientCarePlanTimeline retrieves chronological care plans across multiple encounters", function () {
  var doctorAuth = { uid: "doc_khealth_05", role: "doctor" };
  var patId = "pat_khealth_timeline_05";

  // Encounter 1
  ReportGenerationService.generateReport({
    id: "case_enc_01",
    patientId: patId,
    recommendations: {
      medications: [{ name: "Med A", dosage: "10mg", frequency: "Daily", duration: "5 days" }],
      monitoring: ["Check pulse daily"]
    }
  }, doctorAuth, { isEn: true });

  // Encounter 2
  ReportGenerationService.generateReport({
    id: "case_enc_02",
    patientId: patId,
    recommendations: {
      medications: [
        { name: "Med A", dosage: "20mg", frequency: "Daily", duration: "10 days" },
        { name: "Med B", dosage: "5mg", frequency: "Bedtime", duration: "10 days" }
      ],
      emergencyWarning: "Persistent shortness of breath",
      emergencyHotline: "911"
    }
  }, doctorAuth, { isEn: true });

  // Query patient timeline
  var patAuth = { uid: patId, role: "patient" };
  var timeline = ReportGenerationService.getPatientCarePlanTimeline(patId, patAuth);

  assert.ok(Array.isArray(timeline), "Timeline must return an array");
  assert.ok(timeline.length >= 2, "Must contain at least 2 historical care plan snapshots");
  assert.ok(timeline[0].khealthCarePlanSnapshot, "Must include khealthCarePlanSnapshot");
  
  // Verify chronological order (most recent first)
  assert.ok(new Date(timeline[0].timestamp) >= new Date(timeline[1].timestamp), "Timeline must be ordered newest to oldest");
  assert.equal(timeline[0].hasEmergencyRedFlags, true, "Most recent entry had red flags");
});

// TEST 10: Strict RBAC Cross-Patient & Cross-Doctor Boundary Enforcement
runTest(10, "Blocks unauthorized users, cross-patient access, and unassigned doctors with security audit", function () {
  var doctorAuth = { uid: "doc_khealth_assigned", role: "doctor" };
  var res = ReportGenerationService.generateReport({
    id: "case_khealth_security_06",
    patientId: "pat_khealth_owner",
    recommendations: { medications: [{ name: "Med X", dosage: "5mg", frequency: "Daily", duration: "7 days" }] }
  }, doctorAuth, { isEn: true });

  var reportRef = res.report.reportRef;

  // 1. Another patient attempting to read this report
  var otherPatAuth = { uid: "pat_khealth_intruder", role: "patient" };
  assert.throws(function () {
    ReportGenerationService.getReportKHealthCarePlan(reportRef, otherPatAuth);
  }, /FORBIDDEN_CROSS_PATIENT_ACCESS/, "Cross-patient access must throw FORBIDDEN_CROSS_PATIENT_ACCESS");

  // 2. Unassigned doctor attempting to read this report
  var unassignedDoctorAuth = { uid: "doc_unassigned_intruder", role: "doctor" };
  assert.throws(function () {
    ReportGenerationService.getReportKHealthCarePlan(reportRef, unassignedDoctorAuth);
  }, /FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS/, "Unassigned doctor access must throw FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");

  // 3. Unauthorized user attempting to query another patient's timeline
  assert.throws(function () {
    ReportGenerationService.getPatientCarePlanTimeline("pat_khealth_owner", otherPatAuth);
  }, /FORBIDDEN_CROSS_PATIENT_ACCESS/, "Timeline query for another patient must throw FORBIDDEN_CROSS_PATIENT_ACCESS");

  // 4. Unauthorized non-doctor trying to generate report
  var nurseAuth = { uid: "nurse_99", role: "nurse" };
  assert.throws(function () {
    ReportGenerationService.generateReport({ id: "case_nurse_01", patientId: "pat_1" }, nurseAuth, { isEn: true });
  }, /PERMISSION_DENIED/, "Non-doctor cannot generate report");
});

console.log("\n===============================================================================");
console.log("  K Health Backend Care Plan Test Suite Complete: " + testsPassed + "/" + totalTests + " Passed");
console.log("===============================================================================\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}
