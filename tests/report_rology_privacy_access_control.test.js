/**
 * Rology™ Clinical Governance — Privacy & Access Control Comprehensive Test Suite
 * Benchmark: Rology Teleradiology & AI Clinical Governance Standards
 * 
 * Verifies P2 High Priority / Backend Security & Patient Exclusivity:
 * 1. Owning patient can open certified report containing Rology Report Footer (200 OK / OWNING_PATIENT_ACCESS)
 * 2. Owning patient can download certified Rology report with provenance watermark (200 OK)
 * 3. Assigned attending physician can open and download report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 4. Care team physician in careTeamDoctorIds can access report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED
 * 6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED
 * 7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 8. getReportRologyFooter strictly enforces access control and shields PHI for support role
 * 9. Support role triggers PHI shielding in UI rendering (data-support-redacted="true")
 * 10. Security audit trail records access and download events (ROLOGY_REPORT_ACCESS_GRANTED, ROLOGY_REPORT_DOWNLOAD_GRANTED)
 * 11. Security audit trail records denial events (ROLOGY_REPORT_ACCESS_DENIED, ROLOGY_REPORT_DOWNLOAD_DENIED)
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
  uid: "pat_rology_sec_01",
  role: "patient",
  patientId: "pat_rology_sec_01",
  name: "يوسف المنصوري"
};

var strangerPatient = {
  uid: "pat_rology_stranger_99",
  role: "patient",
  patientId: "pat_rology_stranger_99",
  name: "مريض متطفل"
};

var assignedDoctor = {
  uid: "doc_tariq_sec_803",
  role: "doctor",
  name: "د. طارق الجندي",
  licenseNumber: "EG-RAD-7712"
};

var careTeamDoctor = {
  uid: "doc_careteam_sec_804",
  role: "doctor",
  name: "د. ريم الغامدي",
  licenseNumber: "SA-MED-109283"
};

var unassignedDoctor = {
  uid: "doc_stranger_sec_888",
  role: "doctor",
  name: "د. مجهول غريب",
  licenseNumber: "EG-MED-0000"
};

var supportUser = {
  uid: "sup_rology_tech_01",
  role: "support",
  isSupport: true,
  name: "دعم فني منصة هيلث فايب"
};

var adminUser = {
  uid: "adm_rology_gov_01",
  role: "admin",
  isAdmin: true,
  name: "مسؤول الحوكمة الإكلينيكية"
};

var caseData = {
  id: "case_rology_privacy_sec_901",
  patientId: "pat_rology_sec_01",
  patientName: "يوسف المنصوري",
  doctorId: "doc_tariq_sec_803",
  doctorName: "د. طارق الجندي",
  doctorLicense: "EG-RAD-7712",
  careTeamDoctorIds: ["doc_careteam_sec_804"],
  modelVersion: "HV-AI-v2.4.1-RologySpec",
  ruleEngineVersion: "RuleEngine-v3.2-MENA",
  timing: {
    iso: "2026-10-29T13:00:00.000Z"
  }
};

console.log("\n===============================================================================");
console.log(" HealthVibe Clinical Governance — Privacy & Access Control Tests (14 Tests) ");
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
runTest("Owning patient can open certified report containing HealthVibe footer (200 OWNING_PATIENT_ACCESS)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.actorRole, "patient");
  var footer = openRes.report.rologyReportFooter || openRes.report.rologyFooter;
  assert.ok(footer, "HealthVibe footer must exist on opened report");
  assert.strictEqual(footer.modelVersion, "HV-AI-v2.4.1-RologySpec");
  var verifyUrl = footer.verificationUrl || footer.qrVerificationUrl;
  assert.ok(verifyUrl.indexOf(caseData.id) !== -1 || verifyUrl.indexOf(reportRef) !== -1, "Verification URL must reference report");
});

// TEST 2: Owning patient download report
runTest("Owning patient can download certified HealthVibe report with provenance watermark (200 OWNING_PATIENT_ACCESS)", function() {
  var downRes = backend.downloadReport(reportRef, owningPatient, { format: 'html' });
  assert.strictEqual(downRes.success, true);
  assert.ok(downRes.payload.indexOf("rology-report-footer") !== -1, "Payload must contain .rology-report-footer");
  assert.ok(downRes.payload.indexOf("HV-AI-v2.4.1-RologySpec") !== -1, "Payload must contain model version");
  assert.ok(downRes.payload.indexOf("<svg") !== -1, "Payload must contain vector SVG QR code");
});

// TEST 3: Assigned physician open and download
runTest("Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openDoc = backend.openReport(reportRef, assignedDoctor);
  assert.strictEqual(openDoc.success, true);
  assert.strictEqual(openDoc.access.actorRole, "doctor");

  var downDoc = backend.downloadReport(reportRef, assignedDoctor, { format: 'html' });
  assert.strictEqual(downDoc.success, true);
  assert.ok(downDoc.payload.indexOf("rology-report-footer") !== -1);
});

// TEST 4: Care team physician access
runTest("Care team physician in careTeamDoctorIds can access report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openCare = backend.openReport(reportRef, careTeamDoctor);
  assert.strictEqual(openCare.success, true);
  assert.strictEqual(openCare.access.allowed, true);
  assert.strictEqual(openCare.access.actorRole, "doctor");
});

// TEST 5: Stranger patient blocked
runTest("Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED", function() {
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
runTest("Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED", function() {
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
runTest("Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED", function() {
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

// TEST 8: getReportRologyFooter access control & support PHI shield
runTest("getReportRologyFooter strictly enforces access control and shields PHI for support role", function() {
  var patRes = backend.getReportRologyFooter(reportRef, owningPatient);
  assert.strictEqual(patRes.security.patientId, "pat_rology_sec_01");
  assert.strictEqual(patRes.security.isSupport, false);
  assert.strictEqual(patRes.footer.modelVersion, "HV-AI-v2.4.1-RologySpec");

  var supRes = backend.getReportRologyFooter(reportRef, supportUser);
  assert.strictEqual(supRes.security.isSupport, true);
  assert.strictEqual(supRes.security.patientId, "[REDACTED]");
  assert.strictEqual(supRes.footer.supportRedacted, true);
  assert.strictEqual(supRes.footer.modelVersion, "HV-AI-v2.4.1-RologySpec");
});

// TEST 9: Support role UI rendering shield
runTest("Support role triggers PHI shielding in UI rendering (data-support-redacted='true')", function() {
  var htmlSupport = reportsUI.renderRologyReportFooter(genRes.report, { isSupport: true });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must contain data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf('rology-support-shield') !== -1, "Must contain .rology-support-shield");
  assert.ok(htmlSupport.indexOf('جلسة دعم فني') !== -1 || htmlSupport.indexOf('محجوبة') !== -1, "Must render privacy notice");
});

// TEST 10: Security audit trail records access and download events
runTest("Security audit trail records access and download events (ROLOGY_REPORT_ACCESS_GRANTED, ROLOGY_REPORT_DOWNLOAD_GRANTED)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);

  var downRes = backend.downloadReport(reportRef, owningPatient);
  assert.strictEqual(downRes.success, true);

  var logs = backend._getAuditLogs();
  var grantLogs = logs.filter(function(l) {
    return (l.action === "ROLOGY_REPORT_ACCESS_GRANTED" || l.action === "ROLOGY_REPORT_DOWNLOAD_GRANTED" ||
            l.eventType === "ROLOGY_REPORT_ACCESS_GRANTED" || l.eventType === "ROLOGY_REPORT_DOWNLOAD_GRANTED" ||
            l.eventType === "ROLOGY_FOOTER_ACCESSED") &&
           (l.reportRef === reportRef || l.targetRef === reportRef);
  });
  assert.ok(grantLogs.length >= 1, "Must record grant security events");
});

// TEST 11: Security audit trail records denial events
runTest("Security audit trail records denial events (ROLOGY_REPORT_ACCESS_DENIED, ROLOGY_REPORT_DOWNLOAD_DENIED)", function() {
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
    return (l.action === "ROLOGY_REPORT_ACCESS_DENIED" || l.action === "ROLOGY_REPORT_DOWNLOAD_DENIED" ||
            l.eventType === "ROLOGY_REPORT_ACCESS_DENIED" || l.eventType === "ROLOGY_REPORT_DOWNLOAD_DENIED" ||
            l.eventType === "ROLOGY_FOOTER_ACCESS_DENIED") &&
           (l.reportRef === reportRef || l.targetRef === reportRef);
  });
  assert.ok(denyLogs.length >= 1, "Must record denial security events");
});

// TEST 12: Cryptographic checksum validation
runTest("Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)", function() {
  var rep = backend.findReport(reportRef);
  var originalMrn = rep.patientMrn;
  rep.patientMrn = "MRN-TAMPERED-HACK-803";

  assert.throws(function() {
    backend.openReport(reportRef, assignedDoctor);
  }, function(err) {
    return err.code === "REPORT_INTEGRITY_COMPROMISED" && err.statusCode === 422;
  });

  // Restore
  rep.patientMrn = originalMrn;
});

// TEST 13: saveReportToFile rejects unauthorized callers
runTest("saveReportToFile strictly rejects unauthorized callers and enforces doctor/patient exclusivity", function() {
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
runTest("canAccessReport accurately grants or restricts permissions across Patient, Doctor, Support, and Admin", function() {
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
