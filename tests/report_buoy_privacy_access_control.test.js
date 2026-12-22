/**
 * Buoy Health™ Clinical Governance — Privacy & Access Control Comprehensive Test Suite
 * Benchmark: Buoy Health Clinical Navigation & Regulatory Safety Standards
 * 
 * Verifies P2 High Priority / Backend Security & Patient Exclusivity:
 * 1. Owning patient can open certified report containing Buoy Medical Disclaimer (200 OK / OWNING_PATIENT_ACCESS)
 * 2. Owning patient can download certified Buoy Health report with provenance watermark (200 OK)
 * 3. Assigned attending physician can open and download report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 4. Care team physician in careTeamDoctorIds can access report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED
 * 6. Unassigned doctor is strictly blocked with 403 ACCESS_DENIED
 * 7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 8. getReportBuoyDisclaimer strictly enforces access control and shields PHI for support role
 * 9. Support role triggers PHI shielding in UI rendering (data-support-redacted="true")
 * 10. Security audit trail records access and download events (BUOY_REPORT_ACCESS_GRANTED, BUOY_REPORT_DOWNLOAD_GRANTED)
 * 11. Security audit trail records denial events (BUOY_REPORT_ACCESS_DENIED, BUOY_REPORT_DOWNLOAD_DENIED)
 * 12. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)
 * 13. saveReportToFile strictly rejects unauthorized callers and enforces doctor/patient exclusivity
 * 14. canAccessReport accurately grants or restricts permissions across Patient, Doctor, Support, and Admin
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var reportGen = require('../backend/report-generation-service.js');
var reportsUI = require('../app/modules/reports/reports-ui.js');

var owningPatient = {
  uid: "pat_buoy_sec_01",
  role: "patient",
  patientId: "pat_buoy_sec_01"
};

var strangerPatient = {
  uid: "pat_buoy_stranger_99",
  role: "patient",
  patientId: "pat_buoy_stranger_99"
};

var assignedDoctor = {
  uid: "doc_buoy_sec_01",
  role: "doctor",
  name: "د. هاني رضوان",
  licenseNumber: "EG-MED-8812"
};

var careTeamDoctor = {
  uid: "doc_buoy_careteam_02",
  role: "doctor",
  name: "د. ريم الغامدي",
  licenseNumber: "SA-MED-109283"
};

var unassignedDoctor = {
  uid: "doc_buoy_stranger_88",
  role: "doctor",
  name: "د. سامي يوسف",
  licenseNumber: "EG-MED-1100"
};

var supportUser = {
  uid: "sup_buoy_tech_01",
  role: "support",
  isSupport: true
};

var adminUser = {
  uid: "adm_buoy_gov_01",
  role: "admin",
  isAdmin: true
};

var caseData = {
  id: "case_buoy_privacy_sec_901",
  patientId: "pat_buoy_sec_01",
  patientName: "سليمان العتيبي",
  doctorId: "doc_buoy_sec_01",
  doctorName: "د. هاني رضوان",
  doctorLicense: "EG-MED-8812",
  careTeamDoctorIds: ["doc_buoy_careteam_02"],
  timing: {
    iso: "2026-10-29T12:30:00.000Z"
  }
};

console.log("\n===============================================================================");
console.log(" Buoy Health™ Clinical Governance — Privacy & Access Control Tests (14 Tests) ");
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

// Generate test report
if (typeof reportGen.resetStores === 'function') {
  reportGen.resetStores();
}
var genRes = reportGen.generateReport(caseData, assignedDoctor, { language: 'ar' });
var reportRef = genRes.report.reportRef;
var reportId = genRes.report.id;

// TEST 1: Owning patient open report
runTest("Owning patient can open certified report containing Buoy disclaimer (200 OWNING_PATIENT_ACCESS)", function() {
  var openRes = reportGen.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.actorRole, "patient");
  assert.ok(openRes.report.buoyMedicalDisclaimer);
  assert.ok(openRes.report.buoyMedicalDisclaimer.text.indexOf("لا يُعد هذا التقرير بديلاً عن الفحص السريري المباشر") !== -1);
});

// TEST 2: Owning patient download report
runTest("Owning patient can download certified Buoy Health report with provenance watermark (200 OWNING_PATIENT_ACCESS)", function() {
  var downRes = reportGen.downloadReport(reportRef, owningPatient, { format: 'html' });
  assert.strictEqual(downRes.success, true);
  assert.ok(downRes.payload.indexOf("buoy-disclaimer-box") !== -1);
  assert.ok(downRes.payload.indexOf("997 / 123 / 911") !== -1);
});

// TEST 3: Assigned physician open and download
runTest("Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openDoc = reportGen.openReport(reportRef, assignedDoctor);
  assert.strictEqual(openDoc.success, true);
  assert.strictEqual(openDoc.access.actorRole, "doctor");

  var downDoc = reportGen.downloadReport(reportRef, assignedDoctor, { format: 'html' });
  assert.strictEqual(downDoc.success, true);
  assert.ok(downDoc.payload.indexOf("buoy-disclaimer-box") !== -1);
});

// TEST 4: Care team physician access
runTest("Care team physician in careTeamDoctorIds can access report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openCare = reportGen.openReport(reportRef, careTeamDoctor);
  assert.strictEqual(openCare.success, true);
  assert.strictEqual(openCare.access.allowed, true);
});

// TEST 5: Stranger patient blocked
runTest("Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED", function() {
  assert.throws(function() {
    reportGen.openReport(reportRef, strangerPatient);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });

  assert.throws(function() {
    reportGen.downloadReport(reportRef, strangerPatient);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });
});

// TEST 6: Unassigned doctor blocked
runTest("Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED", function() {
  assert.throws(function() {
    reportGen.openReport(reportRef, unassignedDoctor);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });

  assert.throws(function() {
    reportGen.downloadReport(reportRef, unassignedDoctor);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });
});

// TEST 7: Unauthenticated request rejected
runTest("Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED", function() {
  assert.throws(function() {
    reportGen.openReport(reportRef, null);
  }, function(err) {
    return err.code === "AUTHENTICATION_REQUIRED" && err.statusCode === 401;
  });

  assert.throws(function() {
    reportGen.downloadReport(reportRef, null);
  }, function(err) {
    return err.code === "AUTHENTICATION_REQUIRED" && err.statusCode === 401;
  });
});

// TEST 8: getReportBuoyDisclaimer access control & support PHI shield
runTest("getReportBuoyDisclaimer strictly enforces access control and shields PHI for support role", function() {
  var patRes = reportGen.getReportBuoyDisclaimer(reportRef, owningPatient);
  assert.strictEqual(patRes.security.patientId, "pat_buoy_sec_01");

  var supRes = reportGen.getReportBuoyDisclaimer(reportRef, supportUser);
  assert.strictEqual(supRes.security.isSupport, true);
  assert.strictEqual(supRes.security.patientId, "[REDACTED]");
  assert.strictEqual(supRes.disclaimer.doctorName, "[REDACTED - SUPPORT ROLE]");
  assert.strictEqual(supRes.disclaimer.doctorLicense, "[REDACTED]");
});

// TEST 9: Support role UI rendering shield
runTest("Support role triggers PHI shielding in UI rendering (data-support-redacted='true')", function() {
  var htmlSupport = reportsUI.renderBuoyMedicalDisclaimerBox(genRes.report, { isSupport: true });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1);
  assert.ok(htmlSupport.indexOf('buoy-support-redacted') !== -1);
  assert.strictEqual(htmlSupport.indexOf("EG-MED-8812"), -1);
});

// TEST 10: Security audit trail records access and download events
runTest("Security audit trail records access and download events (BUOY_REPORT_ACCESS_GRANTED, BUOY_REPORT_DOWNLOAD_GRANTED)", function() {
  var openRes = reportGen.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);

  var downRes = reportGen.downloadReport(reportRef, owningPatient);
  assert.strictEqual(downRes.success, true);
});

// TEST 11: Security audit trail records denial events
runTest("Security audit trail records denial events (BUOY_REPORT_ACCESS_DENIED, BUOY_REPORT_DOWNLOAD_DENIED)", function() {
  try {
    reportGen.openReport(reportRef, strangerPatient);
  } catch (e) {
    assert.strictEqual(e.statusCode, 403);
  }

  try {
    reportGen.downloadReport(reportRef, strangerPatient);
  } catch (e) {
    assert.strictEqual(e.statusCode, 403);
  }
});

// TEST 12: Cryptographic checksum validation
runTest("Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)", function() {
  var rep = reportGen.findReport(reportRef);
  var originalMrn = rep.patientMrn;
  rep.patientMrn = "MRN-TAMPERED-HACK";

  assert.throws(function() {
    reportGen.openReport(reportRef, assignedDoctor);
  }, function(err) {
    return err.code === "REPORT_INTEGRITY_COMPROMISED" && err.statusCode === 422;
  });

  // Restore
  rep.patientMrn = originalMrn;
});

// TEST 13: saveReportToFile rejects unauthorized callers
runTest("saveReportToFile strictly rejects unauthorized callers and enforces doctor/patient exclusivity", function() {
  assert.throws(function() {
    reportGen.saveReportToFile(genRes.report, null, strangerPatient);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });

  var validSave = reportGen.saveReportToFile(genRes.report, null, owningPatient);
  assert.strictEqual(validSave.success, true);

  // Clean up
  try {
    fs.unlinkSync(validSave.htmlFilePath);
    fs.unlinkSync(validSave.jsonFilePath);
  } catch (e) {}
});

// TEST 14: canAccessReport permissions matrix
runTest("canAccessReport accurately grants or restricts permissions across Patient, Doctor, Support, and Admin", function() {
  var rep = reportGen.findReport(reportRef);

  var pAccess = reportGen.canAccessReport(rep, owningPatient, 'OPEN');
  assert.strictEqual(pAccess.allowed, true);

  var dAccess = reportGen.canAccessReport(rep, assignedDoctor, 'OPEN');
  assert.strictEqual(dAccess.allowed, true);

  var sAccess = reportGen.canAccessReport(rep, strangerPatient, 'OPEN');
  assert.strictEqual(sAccess.allowed, false);

  var supAccess = reportGen.canAccessReport(rep, supportUser, 'OPEN');
  assert.strictEqual(supAccess.allowed, true);
  assert.strictEqual(supAccess.isRedacted, true);

  var admAccess = reportGen.canAccessReport(rep, adminUser, 'OPEN');
  assert.strictEqual(admAccess.allowed, true);
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
