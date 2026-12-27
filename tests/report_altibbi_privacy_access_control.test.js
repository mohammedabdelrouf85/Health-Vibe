/**
 * Altibbi™ Arabic RTL Medical PDF — Privacy & Access Control Comprehensive Test Suite
 * Benchmark: Altibbi Outpatient Telehealth & Arabic Medical Records (RTL PDF)
 * 
 * Verifies P2 High Priority / Backend Security & Patient Exclusivity:
 * 1. Owning patient can open certified report containing Altibbi Arabic RTL layout (200 OK / OWNING_PATIENT_ACCESS)
 * 2. Owning patient can download certified Altibbi report with RTL medical vitals table (200 OK)
 * 3. Assigned attending physician can open and download report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 4. Care team physician in careTeamDoctorIds can access report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED
 * 6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED
 * 7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 8. getReportAltibbiArabicLayout strictly enforces access control and shields PHI for support role
 * 9. Support role triggers PHI shielding in UI rendering (data-support-redacted="true")
 * 10. Security audit trail records access and download events (ALTIBBI_REPORT_ACCESS_GRANTED, ALTIBBI_REPORT_DOWNLOAD_GRANTED)
 * 11. Security audit trail records denial events (ALTIBBI_REPORT_ACCESS_DENIED, ALTIBBI_REPORT_DOWNLOAD_DENIED)
 * 12. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)
 * 13. saveReportToFile strictly rejects unauthorized callers and enforces doctor/patient exclusivity
 * 14. canAccessReport accurately grants or restricts permissions across Patient, Doctor, Support, and Admin
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var backend = require('../backend/report-generation-service.js');
var reportsUI = require('../app/modules/reports/reports-ui.js');

var owningPatient = {
  uid: "pat_altibbi_sec_01",
  role: "patient",
  patientId: "pat_altibbi_sec_01",
  name: "نادية عبد العزيز المنصور"
};

var strangerPatient = {
  uid: "pat_altibbi_stranger_99",
  role: "patient",
  patientId: "pat_altibbi_stranger_99",
  name: "مريض غريب متطفل"
};

var assignedDoctor = {
  uid: "doc_altibbi_sec_903",
  role: "doctor",
  name: "د. يوسف التميمي",
  licenseNumber: "SCFHS-882190",
  specialty: "أمراض الجهاز التنفسي وطب الرئة"
};

var careTeamDoctor = {
  uid: "doc_careteam_altibbi_904",
  role: "doctor",
  name: "د. هاني عثمان",
  licenseNumber: "SCFHS-773120",
  specialty: "طب باطني واستشارات تنفسية"
};

var unassignedDoctor = {
  uid: "doc_stranger_altibbi_999",
  role: "doctor",
  name: "د. غريب لا علاقة له بالحالة",
  licenseNumber: "SCFHS-000000"
};

var supportUser = {
  uid: "sup_altibbi_tech_01",
  role: "support",
  isSupport: true,
  name: "دعم فني منصة الطبي"
};

var adminUser = {
  uid: "adm_altibbi_gov_01",
  role: "admin",
  isAdmin: true,
  name: "مسؤول الحوكمة الطبية والأمان"
};

var caseData = {
  id: "case_altibbi_privacy_sec_903",
  patientId: "pat_altibbi_sec_01",
  patientName: "نادية عبد العزيز المنصور",
  patientMrn: "MRN-ALTIBBI-55421",
  nationalId: "1098273645",
  doctorId: "doc_altibbi_sec_903",
  doctorName: "د. يوسف التميمي",
  doctorLicense: "SCFHS-882190",
  careTeamDoctorIds: ["doc_careteam_altibbi_904"],
  clinicalDiagnosis: "نزلة شعبية حادة متماثلة للشفاء مع استقرار كامل للعلامات الحيوية",
  treatmentPlan: "الاستمرار على المشروبات الدافئة، واستخدام الباراسيتامول عند الحاجة فقط.",
  vitals: {
    spO2: 98,
    pulse: 74,
    respiratoryRate: 18,
    temperature: 36.9,
    bloodPressure: "120/78"
  },
  timing: {
    iso: "2026-10-30T10:00:00.000Z"
  }
};

console.log("\n===============================================================================");
console.log(" HealthVibe Arabic RTL PDF — Privacy & Access Control Tests (14 Tests) ");
console.log("===============================================================================\n");

var testsPassed = 0;
var totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log("  [PASS] " + name);
    testsPassed++;
  } catch (err) {
    console.error("  [FAIL] " + name + "\n    " + err.message);
  }
}

// Reset stores and generate test report
if (typeof backend.resetStores === 'function') {
  backend.resetStores();
}
var genRes = backend.generateReport(caseData, assignedDoctor, { language: 'ar' });
var reportRef = genRes.report.reportRef;
var reportId = genRes.report.id;

// TEST 1: Owning patient open report
runTest("1. Owning patient can open certified report containing HealthVibe Arabic RTL layout (200 OWNING_PATIENT_ACCESS)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.actorRole, "patient");
  var layout = openRes.report.altibbiArabicLayout;
  assert.ok(layout, "HealthVibe Arabic layout must exist on opened report");
  assert.strictEqual(layout.direction, "rtl");
  assert.strictEqual(layout.vitals.spo2, 98);
  assert.strictEqual(layout.patientName, owningPatient.name);
});

// TEST 2: Owning patient download report
runTest("2. Owning patient can download certified HealthVibe report with RTL medical table (200 OWNING_PATIENT_ACCESS)", function() {
  var downRes = backend.downloadReport(reportRef, owningPatient, { format: 'html' });
  assert.strictEqual(downRes.success, true);
  assert.ok(downRes.payload.indexOf("altibbi-arabic-pdf-report") !== -1, "Payload must contain .altibbi-arabic-pdf-report");
  assert.ok(downRes.payload.indexOf("altibbi-rtl-table") !== -1, "Payload must contain .altibbi-rtl-table");
  assert.ok(downRes.payload.indexOf("98 %") !== -1, "Payload must contain isolated SpO2 value");
});

// TEST 3: Assigned physician open and download
runTest("3. Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openDoc = backend.openReport(reportRef, assignedDoctor);
  assert.strictEqual(openDoc.success, true);
  assert.strictEqual(openDoc.access.actorRole, "doctor");

  var downDoc = backend.downloadReport(reportRef, assignedDoctor, { format: 'html' });
  assert.strictEqual(downDoc.success, true);
  assert.ok(downDoc.payload.indexOf("altibbi-arabic-pdf-report") !== -1);
});

// TEST 4: Care team physician access
runTest("4. Care team physician in careTeamDoctorIds can access report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openCare = backend.openReport(reportRef, careTeamDoctor);
  assert.strictEqual(openCare.success, true);
  assert.strictEqual(openCare.access.allowed, true);
  assert.strictEqual(openCare.access.actorRole, "doctor");
});

// TEST 5: Stranger patient blocked
runTest("5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED", function() {
  assert.throws(function() {
    backend.openReport(reportRef, strangerPatient);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });

  assert.throws(function() {
    backend.downloadReport(reportRef, strangerPatient);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });
});

// TEST 6: Unassigned doctor blocked
runTest("6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED", function() {
  assert.throws(function() {
    backend.openReport(reportRef, unassignedDoctor);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });

  assert.throws(function() {
    backend.downloadReport(reportRef, unassignedDoctor);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });
});

// TEST 7: Unauthenticated request rejected
runTest("7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED", function() {
  assert.throws(function() {
    backend.openReport(reportRef, null);
  }, function(err) {
    return err.code === "AUTHENTICATION_REQUIRED" && err.statusCode === 401;
  });

  assert.throws(function() {
    backend.downloadReport(reportRef, null);
  }, function(err) {
    return err.code === "AUTHENTICATION_REQUIRED" && err.statusCode === 401;
  });
});

// TEST 8: getReportAltibbiArabicLayout access control & support PHI shield
runTest("8. getReportAltibbiArabicLayout strictly enforces access control and shields PHI for support role", function() {
  var patRes = backend.getReportAltibbiArabicLayout(reportRef, owningPatient);
  assert.strictEqual(patRes.security.patientId, "pat_altibbi_sec_01");
  assert.strictEqual(patRes.security.isSupport, false);
  assert.strictEqual(patRes.layout.patientName, owningPatient.name);

  var supRes = backend.getReportAltibbiArabicLayout(reportRef, supportUser);
  assert.strictEqual(supRes.security.isSupport, true);
  assert.strictEqual(supRes.security.patientId, "[REDACTED]");
  assert.strictEqual(supRes.layout.isSupport, true);
  assert.strictEqual(supRes.layout.patientName, "[محجوب - دعم فني]");
  assert.strictEqual(supRes.layout.patientMrn, "[محجوب - دعم فني]");
  assert.ok(supRes.layout.diagnosis.indexOf("[محجوب - دعم فني]") !== -1);
});

// TEST 9: Support role UI rendering shield
runTest("9. Support role triggers PHI shielding in UI rendering (data-support-redacted='true')", function() {
  var htmlSupport = reportsUI.renderAltibbiArabicPdfLayout(genRes.report, { isSupport: true });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must contain data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf('altibbi-support-shielded') !== -1, "Must contain .altibbi-support-shielded");
  assert.ok(htmlSupport.indexOf('[محجوب - دعم فني]') !== -1, "Must render privacy redaction badge");
});

// TEST 10: Security audit trail records access and download events
runTest("10. Security audit trail records access and download events (ALTIBBI_REPORT_ACCESS_GRANTED, ALTIBBI_REPORT_DOWNLOAD_GRANTED)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);

  var downRes = backend.downloadReport(reportRef, owningPatient);
  assert.strictEqual(downRes.success, true);

  var logs = backend._getAuditLogs();
  var grantLogs = logs.filter(function(l) {
    return (l.action === "ALTIBBI_REPORT_ACCESS_GRANTED" || l.action === "ALTIBBI_REPORT_DOWNLOAD_GRANTED" ||
            l.eventType === "ALTIBBI_REPORT_ACCESS_GRANTED" || l.eventType === "ALTIBBI_REPORT_DOWNLOAD_GRANTED" ||
            l.eventType === "ALTIBBI_REPORT_ACCESSED") &&
           (l.reportRef === reportRef || l.targetRef === reportRef);
  });
  assert.ok(grantLogs.length >= 1, "Must record grant security events");
});

// TEST 11: Security audit trail records denial events
runTest("11. Security audit trail records denial events (ALTIBBI_REPORT_ACCESS_DENIED, ALTIBBI_REPORT_DOWNLOAD_DENIED)", function() {
  try {
    backend.openReport(reportRef, strangerPatient);
  } catch (e) {
    assert.strictEqual(e.statusCode, 403);
  }

  try {
    backend.downloadReport(reportRef, strangerPatient);
  } catch (e) {
    assert.strictEqual(e.statusCode, 403);
  }

  var logs = backend._getAuditLogs();
  var denyLogs = logs.filter(function(l) {
    return (l.action === "ALTIBBI_REPORT_ACCESS_DENIED" || l.action === "ALTIBBI_REPORT_DOWNLOAD_DENIED" ||
            l.eventType === "ALTIBBI_REPORT_ACCESS_DENIED" || l.eventType === "ALTIBBI_REPORT_DOWNLOAD_DENIED") &&
           (l.reportRef === reportRef || l.targetRef === reportRef);
  });
  assert.ok(denyLogs.length >= 1, "Must record denial security events");
});

// TEST 12: Cryptographic checksum validation
runTest("12. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)", function() {
  var rep = backend.findReport(reportRef);
  var originalMrn = rep.patientMrn;
  rep.patientMrn = "MRN-TAMPERED-HACK-903";

  assert.throws(function() {
    backend.openReport(reportRef, assignedDoctor);
  }, function(err) {
    return err.code === "REPORT_INTEGRITY_COMPROMISED" && err.statusCode === 422;
  });

  // Restore
  rep.patientMrn = originalMrn;
});

// TEST 13: saveReportToFile rejects unauthorized callers
runTest("13. saveReportToFile strictly rejects unauthorized callers and enforces doctor/patient exclusivity", function() {
  assert.throws(function() {
    backend.saveReportToFile(genRes.report, null, strangerPatient);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });

  var validSave = backend.saveReportToFile(genRes.report, null, owningPatient);
  assert.strictEqual(validSave.success, true);

  // Clean up
  try {
    fs.unlinkSync(validSave.htmlFilePath);
    fs.unlinkSync(validSave.jsonFilePath);
  } catch (e) {}
});

// TEST 14: canAccessReport permissions matrix
runTest("14. canAccessReport accurately grants or restricts permissions across Patient, Doctor, Support, and Admin", function() {
  var rep = backend.findReport(reportRef);

  var pAccess = backend.canAccessReport(rep, owningPatient, 'OPEN');
  assert.strictEqual(pAccess.allowed, true);

  var dAccess = backend.canAccessReport(rep, assignedDoctor, 'OPEN');
  assert.strictEqual(dAccess.allowed, true);

  var sAccess = backend.canAccessReport(rep, strangerPatient, 'OPEN');
  assert.strictEqual(sAccess.allowed, false);

  var supAccess = backend.canAccessReport(rep, supportUser, 'OPEN');
  assert.strictEqual(supAccess.allowed, true);
  assert.strictEqual(supAccess.isRedacted, true);

  var admAccess = backend.canAccessReport(rep, adminUser, 'OPEN');
  assert.strictEqual(admAccess.allowed, true);
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}

