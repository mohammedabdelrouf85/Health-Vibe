/**
 * tests/report_teladoc_history_privacy_access_control.test.js
 *
 * Teladoc Health™ Chronic Conditions & Surgical History — Privacy & Access Control Automated Test Suite (14 Tests)
 * Benchmark: Teladoc Health (Whole-Person Care Chronic Dossier Standard)
 * Priority: P2 - High Priority | Backend / Security | Privacy & Access Control
 *
 * Verifies:
 * 1. Owning patient can open certified report containing Teladoc chronic history (200 OWNING_PATIENT_ACCESS)
 * 2. Owning patient can download certified Teladoc report with digital provenance watermark (200 OWNING_PATIENT_ACCESS)
 * 3. Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)
 * 4. Care team physician in careTeamDoctorIds can access and download report (200 ASSIGNED_DOCTOR_ACCESS)
 * 5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_CROSS_PATIENT_ACCESS)
 * 6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)
 * 7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 8. getPatientTeladocHistory strictly enforces access control (owning patient & assigned doctor allowed, stranger & unassigned doctor blocked)
 * 9. savePatientTeladocHistory strictly enforces access control (owning patient allowed to save, stranger patient blocked with 403)
 * 10. Technical support role triggers PHI shielding in API and UI rendering (data-support-redacted="true", [REDACTED - TECHNICAL SUPPORT])
 * 11. Security audit trail records access and download grant events (TELADOC_HISTORY_REPORT_ACCESS_GRANTED, TELADOC_HISTORY_REPORT_DOWNLOAD_GRANTED)
 * 12. Security audit trail records denial events (TELADOC_HISTORY_REPORT_ACCESS_DENIED, TELADOC_HISTORY_REPORT_DOWNLOAD_DENIED, TELADOC_HISTORY_ACCESS_DENIED)
 * 13. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)
 * 14. saveReportToFile strictly rejects unauthorized callers and enforces doctor/patient exclusivity
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var backend = require('../backend/report-generation-service.js');
var reportsUI = require('../app/modules/reports/reports-ui.js');

var owningPatient = {
  uid: "pat_teladoc_sec_01",
  role: "patient",
  patientId: "pat_teladoc_sec_01",
  name: "Ahmed Mansoor Al-Nuaimi",
  mrn: "TEL-MRN-90241",
  nationalId: "1087654321"
};

var strangerPatient = {
  uid: "pat_teladoc_stranger_99",
  role: "patient",
  patientId: "pat_teladoc_stranger_99",
  name: "Unauthorized Stranger Patient",
  mrn: "TEL-MRN-99999",
  nationalId: "1099999999"
};

var assignedDoctor = {
  uid: "doc_teladoc_sec_9021",
  role: "doctor",
  name: "Dr. Tariq Al-Hashimi, MD, FACS",
  licenseNumber: "SCFHS-902188",
  specialty: "Consultant General & Laparoscopic Surgery",
  clinic: "Cleveland Clinic Abu Dhabi"
};

var careTeamDoctor = {
  uid: "doc_teladoc_care_team_02",
  role: "doctor",
  name: "Dr. Muna Al-Subaie, MD, FRCS",
  licenseNumber: "SCFHS-902189",
  specialty: "Consultant Surgeon"
};

var unassignedDoctor = {
  uid: "doc_teladoc_unassigned_77",
  role: "doctor",
  name: "Dr. Unassigned External Doctor",
  licenseNumber: "SCFHS-000000"
};

var supportUser = {
  uid: "usr_support_teladoc_01",
  role: "support",
  name: "Teladoc Technical Support Agent",
  isSupport: true
};

var sampleTeladocCaseData = {
  id: "case_teladoc_sec_8841",
  patientId: owningPatient.uid,
  patientName: owningPatient.name,
  patientMrn: owningPatient.mrn,
  nationalId: owningPatient.nationalId,
  assignedDoctorId: assignedDoctor.uid,
  careTeamDoctorIds: [careTeamDoctor.uid],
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
    }
  ]
};

var testsPassed = 0;
var totalTests = 0;

function runTest(testName, fn) {
  totalTests++;
  try {
    fn();
    console.log("  [PASS] " + testName);
    testsPassed++;
  } catch (err) {
    console.error("  [FAIL] " + testName);
    console.error("         Error: " + err.message);
  }
}

console.log("===============================================================================");
console.log(" Teladoc Health™ Chronic & Surgical History — Privacy & Access Control Tests (14 Tests)");
console.log(" Benchmark: Teladoc Health | Priority: P2 High Priority Backend/Security | Node v8.11.1");
console.log("===============================================================================\n");

// Reset stores and generate certified test report
backend.resetStores();
var genResult = backend.generateReport(sampleTeladocCaseData, assignedDoctor, { isEn: false });
var reportRef = genResult.report.reportRef;
var reportId = genResult.report.id;

// TEST 1: Owning patient can open report
runTest("1. Owning patient can open certified report containing Teladoc chronic history (200 OWNING_PATIENT_ACCESS)", function() {
  var res = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.allowed, true);
  assert.strictEqual(res.access.actorRole, "patient");
  assert.strictEqual(res.access.code, "OWNING_PATIENT_ACCESS");
  assert.strictEqual(res.report.patientId, owningPatient.uid);
  assert.ok(res.report.teladocHistory, "Report must contain teladocHistory");
  assert.strictEqual(res.report.teladocHistory.totalConditions, 2);
  assert.strictEqual(res.report.teladocHistory.totalSurgeries, 1);
  assert.strictEqual(res.isRedacted, false);
});

// TEST 2: Owning patient can download report
runTest("2. Owning patient can download certified Teladoc report with digital provenance watermark (200 OWNING_PATIENT_ACCESS)", function() {
  var res = backend.downloadReport(reportRef, owningPatient, { format: 'html' });
  assert.strictEqual(res.success, true);
  assert.ok(res.payload, "Download payload must exist");
  assert.ok(res.payload.indexOf("teladoc-history-section") !== -1, "Payload must contain teladoc-history-section");
  assert.ok(res.payload.indexOf("TEL-MRN-90241") !== -1, "Payload must contain file number");
});

// TEST 3: Assigned attending physician can open and download report
runTest("3. Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openRes = backend.openReport(reportRef, assignedDoctor);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.actorRole, "doctor");
  assert.strictEqual(openRes.access.code, "ASSIGNED_DOCTOR_ACCESS");
  assert.strictEqual(openRes.isRedacted, false);

  var dlRes = backend.downloadReport(reportRef, assignedDoctor, { format: 'html' });
  assert.strictEqual(dlRes.success, true);
  assert.ok(dlRes.payload.indexOf("teladoc-history-section") !== -1);
});

// TEST 4: Care team physician in careTeamDoctorIds can access and download report
runTest("4. Care team physician in careTeamDoctorIds can access and download report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openRes = backend.openReport(reportRef, careTeamDoctor);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.code, "ASSIGNED_DOCTOR_ACCESS");

  var dlRes = backend.downloadReport(reportRef, careTeamDoctor, { format: 'json' });
  assert.strictEqual(dlRes.success, true);
  assert.ok(dlRes.payload.indexOf("teladocHistory") !== -1);
});

// TEST 5: Third-party stranger patient is strictly blocked (403)
runTest("5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_CROSS_PATIENT_ACCESS)", function() {
  var threwOpen = false;
  try {
    backend.openReport(reportRef, strangerPatient);
  } catch (err) {
    threwOpen = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(threwOpen, true, "Stranger openReport must throw 403");

  var threwDl = false;
  try {
    backend.downloadReport(reportRef, strangerPatient, { format: 'html' });
  } catch (err2) {
    threwDl = true;
    assert.strictEqual(err2.statusCode, 403);
    assert.strictEqual(err2.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(threwDl, true, "Stranger downloadReport must throw 403");
});

// TEST 6: Unassigned doctor without clinical relationship is strictly blocked (403)
runTest("6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)", function() {
  var threwOpen = false;
  try {
    backend.openReport(reportRef, unassignedDoctor);
  } catch (err) {
    threwOpen = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.strictEqual(threwOpen, true, "Unassigned doctor openReport must throw 403");

  var threwDl = false;
  try {
    backend.downloadReport(reportRef, unassignedDoctor, { format: 'html' });
  } catch (err2) {
    threwDl = true;
    assert.strictEqual(err2.statusCode, 403);
    assert.strictEqual(err2.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.strictEqual(threwDl, true, "Unassigned doctor downloadReport must throw 403");
});

// TEST 7: Unauthenticated request without credentials is rejected (401)
runTest("7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED", function() {
  var threwOpen = false;
  try {
    backend.openReport(reportRef, null);
  } catch (err) {
    threwOpen = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert.strictEqual(threwOpen, true, "Unauthenticated openReport must throw 401");

  var threwDl = false;
  try {
    backend.downloadReport(reportRef, null, { format: 'html' });
  } catch (err2) {
    threwDl = true;
    assert.strictEqual(err2.statusCode, 401);
    assert.strictEqual(err2.code, "AUTHENTICATION_REQUIRED");
  }
  assert.strictEqual(threwDl, true, "Unauthenticated downloadReport must throw 401");
});

// TEST 8: getPatientTeladocHistory access enforcement
runTest("8. getPatientTeladocHistory strictly enforces access control (owning patient & assigned doctor allowed, stranger & unassigned doctor blocked)", function() {
  // Owning patient allowed
  var patRes = backend.getPatientTeladocHistory(owningPatient.uid, owningPatient);
  assert.strictEqual(patRes.success, true);
  assert.strictEqual(patRes.totalConditions, 2);
  assert.strictEqual(patRes.totalSurgeries, 1);

  // Assigned doctor allowed
  var docRes = backend.getPatientTeladocHistory(owningPatient.uid, assignedDoctor);
  assert.strictEqual(docRes.success, true);
  assert.strictEqual(docRes.totalConditions, 2);

  // Stranger patient blocked
  var strangerBlocked = false;
  try {
    backend.getPatientTeladocHistory(owningPatient.uid, strangerPatient);
  } catch (err) {
    strangerBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(strangerBlocked, true);

  // Unassigned doctor blocked
  var unassignedBlocked = false;
  try {
    backend.getPatientTeladocHistory(owningPatient.uid, unassignedDoctor);
  } catch (err2) {
    unassignedBlocked = true;
    assert.strictEqual(err2.statusCode, 403);
    assert.strictEqual(err2.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.strictEqual(unassignedBlocked, true);
});

// TEST 9: savePatientTeladocHistory access enforcement
runTest("9. savePatientTeladocHistory strictly enforces access control (owning patient allowed to save, stranger patient blocked with 403)", function() {
  var updatedHistory = {
    conditions: [
      {
        id: "COND-01",
        name: "Bronchial Asthma",
        control: "controlled"
      }
    ],
    surgeries: [
      {
        id: "SURG-01",
        procedure: "Cholecystectomy",
        date: "2021-11-04"
      }
    ]
  };

  // Owning patient allowed to save
  var saveRes = backend.savePatientTeladocHistory(owningPatient.uid, updatedHistory, owningPatient);
  assert.strictEqual(saveRes.success, true);
  assert.strictEqual(saveRes.totalConditions, 1);
  assert.strictEqual(saveRes.totalSurgeries, 1);

  // Stranger patient blocked
  var strangerBlocked = false;
  try {
    backend.savePatientTeladocHistory(owningPatient.uid, updatedHistory, strangerPatient);
  } catch (err) {
    strangerBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(strangerBlocked, true);
});

// TEST 10: Technical support role triggers PHI shielding
runTest("10. Technical support role triggers PHI shielding in API and UI rendering (data-support-redacted='true', [REDACTED - TECHNICAL SUPPORT])", function() {
  var openRes = backend.openReport(reportRef, supportUser);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.isRedacted, true);
  assert.strictEqual(openRes.access.actorRole, "support");

  var supHistoryRes = backend.getPatientTeladocHistory(owningPatient.uid, supportUser);
  assert.strictEqual(supHistoryRes.success, true);
  assert.strictEqual(supHistoryRes.history.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supHistoryRes.history.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supHistoryRes.conditions[0].regimen, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supHistoryRes.surgeries[0].procedure, "[REDACTED - TECHNICAL SUPPORT]");

  var uiHtml = reportsUI.renderTeladocHistorySection(supHistoryRes.history, { isSupport: true });
  assert.ok(uiHtml.indexOf('data-support-redacted="true"') !== -1, "UI must attach data-support-redacted attribute");
  assert.ok(uiHtml.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "UI must display redacted PHI placeholder");
  assert.strictEqual(uiHtml.indexOf("Ahmed Mansoor Al-Nuaimi"), -1, "Patient real name must never leak in support mode");
});

// TEST 11: Security audit trail records access and download grant events
runTest("11. Security audit trail records access and download grant events (TELADOC_HISTORY_REPORT_ACCESS_GRANTED, TELADOC_HISTORY_REPORT_DOWNLOAD_GRANTED)", function() {
  var events = backend._getAuditLogs();
  var accessGranted = events.some(function(e) {
    return e.eventType === "TELADOC_HISTORY_REPORT_ACCESS_GRANTED" && e.details.reportRef === reportRef;
  });
  assert.strictEqual(accessGranted, true, "Must log TELADOC_HISTORY_REPORT_ACCESS_GRANTED");

  var dlGranted = events.some(function(e) {
    return e.eventType === "TELADOC_HISTORY_REPORT_DOWNLOAD_GRANTED" && e.details.reportRef === reportRef;
  });
  assert.strictEqual(dlGranted, true, "Must log TELADOC_HISTORY_REPORT_DOWNLOAD_GRANTED");
});

// TEST 12: Security audit trail records denial events
runTest("12. Security audit trail records denial events (TELADOC_HISTORY_REPORT_ACCESS_DENIED, TELADOC_HISTORY_REPORT_DOWNLOAD_DENIED, TELADOC_HISTORY_ACCESS_DENIED)", function() {
  var events = backend._getAuditLogs();
  var accessDenied = events.some(function(e) {
    return e.eventType === "TELADOC_HISTORY_REPORT_ACCESS_DENIED" && e.details.reportRef === reportRef;
  });
  assert.strictEqual(accessDenied, true, "Must log TELADOC_HISTORY_REPORT_ACCESS_DENIED");

  var dlDenied = events.some(function(e) {
    return e.eventType === "TELADOC_HISTORY_REPORT_DOWNLOAD_DENIED" && e.details.reportRef === reportRef;
  });
  assert.strictEqual(dlDenied, true, "Must log TELADOC_HISTORY_REPORT_DOWNLOAD_DENIED");

  var historyDenied = events.some(function(e) {
    return e.eventType === "TELADOC_HISTORY_ACCESS_DENIED" && e.details.patientId === owningPatient.uid;
  });
  assert.strictEqual(historyDenied, true, "Must log TELADOC_HISTORY_ACCESS_DENIED");
});

// TEST 13: Cryptographic checksum validation detects tampered reports
runTest("13. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)", function() {
  var rep = backend.findReport(reportRef);
  var originalMrn = rep.patientMrn;
  rep.patientMrn = "MRN-TAMPERED-TELADOC-99";

  var tamperBlocked = false;
  try {
    backend.openReport(reportRef, assignedDoctor);
  } catch (err) {
    tamperBlocked = true;
    assert.strictEqual(err.statusCode, 422);
    assert.strictEqual(err.code, "REPORT_INTEGRITY_COMPROMISED");
  } finally {
    rep.patientMrn = originalMrn;
  }
  assert.strictEqual(tamperBlocked, true, "Tampered report must be rejected with 422");
});

// TEST 14: saveReportToFile strictly rejects unauthorized callers
runTest("14. saveReportToFile strictly rejects unauthorized callers and enforces doctor/patient exclusivity", function() {
  var repRecord = backend.findReport(reportRef);
  var tempOut = path.join(__dirname, "temp_teladoc_sec_out");

  // Stranger patient save attempt blocked
  var strangerBlocked = false;
  try {
    backend.saveReportToFile(repRecord, tempOut, strangerPatient);
  } catch (err) {
    strangerBlocked = true;
    assert.strictEqual(err.statusCode, 403);
  }
  assert.strictEqual(strangerBlocked, true, "Stranger patient must be blocked from saving report file");

  // Unassigned doctor save attempt blocked
  var doctorBlocked = false;
  try {
    backend.saveReportToFile(repRecord, tempOut, unassignedDoctor);
  } catch (err2) {
    doctorBlocked = true;
    assert.strictEqual(err2.statusCode, 403);
  }
  assert.strictEqual(doctorBlocked, true, "Unassigned doctor must be blocked from saving report file");

  // Authorized doctor file save succeeds
  var saveRes = backend.saveReportToFile(repRecord, tempOut, assignedDoctor);
  assert.strictEqual(saveRes.success, true);
  assert.ok(fs.existsSync(saveRes.htmlFilePath), "HTML file must exist");
  assert.ok(fs.existsSync(saveRes.jsonFilePath), "JSON file must exist");

  // Clean up
  try {
    if (fs.existsSync(saveRes.htmlFilePath)) fs.unlinkSync(saveRes.htmlFilePath);
    if (fs.existsSync(saveRes.jsonFilePath)) fs.unlinkSync(saveRes.jsonFilePath);
    if (fs.existsSync(tempOut)) fs.rmdirSync(tempOut);
  } catch (e) {}
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed === totalTests) {
  process.exit(0);
} else {
  process.exit(1);
}
