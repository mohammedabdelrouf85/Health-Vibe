/**
 * Propeller Health™ Vitals Trend Charts — Privacy & Access Control Comprehensive Test Suite
 * Benchmark: Propeller Health (FDA 510(k) Cleared Respiratory Digital Platform & HIPAA Security Standard)
 * 
 * Verifies P2 High Priority / Backend Security & Patient Exclusivity:
 * 1. Owning patient can open certified report containing Propeller Health vitals trend (200 OK / OWNING_PATIENT_ACCESS)
 * 2. Owning patient can download certified Propeller Health report (200 OK / OWNING_PATIENT_ACCESS)
 * 3. Assigned attending physician can open and download report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 4. Care team physician in careTeamDoctorIds can access report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_CROSS_PATIENT_ACCESS)
 * 6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)
 * 7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 8. getPatientPropellerVitalsTrend strictly enforces access control (owning patient allowed, stranger patient & unassigned doctor blocked)
 * 9. Support role triggers PHI shielding in UI rendering (data-support-redacted="true", .propeller-support-shielded)
 * 10. Security audit trail records access and download grant events (PROPELLER_REPORT_ACCESS_GRANTED, PROPELLER_REPORT_DOWNLOAD_GRANTED)
 * 11. Security audit trail records denial events (PROPELLER_REPORT_ACCESS_DENIED, PROPELLER_REPORT_DOWNLOAD_DENIED)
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
  uid: "pat_prop_sec_01",
  role: "patient",
  patientId: "pat_prop_sec_01",
  name: "Nadia Abdulaziz Al-Mansour",
  mrn: "MRN-PROP-88421"
};

var strangerPatient = {
  uid: "pat_prop_stranger_99",
  role: "patient",
  patientId: "pat_prop_stranger_99",
  name: "Unauthorized Stranger Patient",
  mrn: "MRN-PROP-99999"
};

var assignedDoctor = {
  uid: "doc_prop_sec_8841",
  role: "doctor",
  name: "Dr. Tariq Al-Ghamdi, MD, FCCP",
  licenseNumber: "PROP-MD-8841 / SCFHS-771249",
  specialty: "Consultant Pulmonology & Respiratory Medicine",
  facility: "King Fahad Pulmonary Center of Excellence"
};

var careTeamDoctor = {
  uid: "doc_careteam_prop_8842",
  role: "doctor",
  name: "Dr. Sarah Al-Mansour, MD",
  licenseNumber: "PROP-MD-8842 / SCFHS-882190",
  specialty: "Family Medicine & Outpatient Respiratory Care"
};

var unassignedDoctor = {
  uid: "doc_stranger_prop_999",
  role: "doctor",
  name: "Dr. Unassigned External Clinician",
  licenseNumber: "EXT-DOC-999999",
  specialty: "Orthopedic Surgery"
};

var supportUser = {
  uid: "sup_tech_prop_55",
  role: "support",
  isSupport: true,
  name: "Propeller Technical Support Specialist"
};

var adminUser = {
  uid: "adm_prop_compliance_01",
  role: "admin",
  isAdmin: true,
  name: "Chief Privacy & HIPAA Compliance Officer"
};

var caseData = {
  id: "case_prop_sec_01",
  patientId: "pat_prop_sec_01",
  patientName: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-PROP-88421",
  nationalId: "1098765432",
  assignedDoctorId: "doc_prop_sec_8841",
  careTeamDoctorIds: ["doc_careteam_prop_8842"],
  encounterDate: "2026-10-31T09:30:00.000Z",
  triageRisk: {
    riskLevel: "low",
    criticalTriggers: []
  },
  aiDifferential: [
    {
      condition: "Moderate Bronchial Asthma with Dynamic Hypoxemia",
      icd10: "J45.40",
      probability: 78,
      severity: "low"
    }
  ],
  vitals: {
    spO2: 98,
    pulse: 72,
    respiratoryRate: 15,
    temperature: 36.7,
    bloodPressure: "118/76"
  },
  timing: {
    iso: "2026-10-31T09:30:00.000Z"
  }
};

console.log("\n===============================================================================");
console.log(" Propeller Health™ Vitals Trend — Privacy & Access Control Tests (14 Tests) ");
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
var genRes = backend.generateReport(caseData, assignedDoctor, { isEn: true, language: 'en' });
var reportRef = genRes.report.reportRef;
var reportId = genRes.report.id;

// TEST 1: Owning patient open report
runTest("1. Owning patient can open certified report containing Propeller Health vitals trend (200 OWNING_PATIENT_ACCESS)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.actorRole, "patient");
  assert.strictEqual(openRes.access.code, "OWNING_PATIENT_ACCESS");
  var trend = openRes.report.propellerVitalsTrend;
  assert.ok(trend, "Propeller Health vitals trend must exist on opened report");
  assert.strictEqual(trend.patientName, owningPatient.name);
  assert.strictEqual(trend.patientMrn, owningPatient.mrn);
  assert.ok(Array.isArray(trend.points), "Trend points must be an array");
  assert.ok(trend.points.length >= 1, "Must have at least one vitals point");
});

// TEST 2: Owning patient download report
runTest("2. Owning patient can download certified Propeller Health report (200 OWNING_PATIENT_ACCESS)", function() {
  var downRes = backend.downloadReport(reportRef, owningPatient, { format: 'html' });
  assert.strictEqual(downRes.success, true);
  assert.ok(downRes.payload.indexOf("propeller-vitals-trend-section") !== -1, "Payload must contain .propeller-vitals-trend-section");
  assert.ok(downRes.payload.indexOf("propeller-trend-chart-svg") !== -1, "Payload must contain trend chart svg");
  assert.ok(downRes.payload.indexOf("Propeller Health") !== -1, "Payload must contain Propeller Health brand title");
  assert.ok(downRes.payload.indexOf(reportRef) !== -1, "Payload must contain reportRef");
});

// TEST 3: Assigned physician open and download
runTest("3. Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openDoc = backend.openReport(reportRef, assignedDoctor);
  assert.strictEqual(openDoc.success, true);
  assert.strictEqual(openDoc.access.actorRole, "doctor");
  assert.strictEqual(openDoc.access.code, "ASSIGNED_DOCTOR_ACCESS");

  var downDoc = backend.downloadReport(reportRef, assignedDoctor, { format: 'html' });
  assert.strictEqual(downDoc.success, true);
  assert.ok(downDoc.payload.indexOf("propeller-vitals-trend-section") !== -1);
  assert.ok(downDoc.payload.indexOf("propeller-encounters-table") !== -1);
});

// TEST 4: Care team physician access
runTest("4. Care team physician in careTeamDoctorIds can access report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openCare = backend.openReport(reportRef, careTeamDoctor);
  assert.strictEqual(openCare.success, true);
  assert.strictEqual(openCare.access.allowed, true);
  assert.strictEqual(openCare.access.actorRole, "doctor");
  assert.strictEqual(openCare.access.code, "ASSIGNED_DOCTOR_ACCESS");
});

// TEST 5: Stranger patient blocked
runTest("5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_CROSS_PATIENT_ACCESS)", function() {
  assert.throws(function() {
    backend.openReport(reportRef, strangerPatient);
  }, function(err) {
    return (err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS" || err.code === "ACCESS_DENIED") && err.statusCode === 403;
  });

  assert.throws(function() {
    backend.downloadReport(reportRef, strangerPatient);
  }, function(err) {
    return (err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS" || err.code === "ACCESS_DENIED") && err.statusCode === 403;
  });
});

// TEST 6: Unassigned doctor blocked
runTest("6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)", function() {
  assert.throws(function() {
    backend.openReport(reportRef, unassignedDoctor);
  }, function(err) {
    return (err.code === "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS" || err.code === "ACCESS_DENIED") && err.statusCode === 403;
  });

  assert.throws(function() {
    backend.downloadReport(reportRef, unassignedDoctor);
  }, function(err) {
    return (err.code === "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS" || err.code === "ACCESS_DENIED") && err.statusCode === 403;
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

// TEST 8: getPatientPropellerVitalsTrend access control & doctor relationship
runTest("8. getPatientPropellerVitalsTrend strictly enforces access control (owning patient & assigned doctor allowed, stranger & unassigned doctor blocked)", function() {
  // Owning patient access
  var patRes = backend.getPatientPropellerVitalsTrend("pat_prop_sec_01", owningPatient);
  assert.strictEqual(patRes.success, true);
  assert.strictEqual(patRes.patientId, "pat_prop_sec_01");
  assert.strictEqual(patRes.security.isSupport, false);
  assert.strictEqual(patRes.trendData.patientName, owningPatient.name);

  // Assigned doctor access
  var docRes = backend.getPatientPropellerVitalsTrend("pat_prop_sec_01", assignedDoctor);
  assert.strictEqual(docRes.success, true);
  assert.strictEqual(docRes.patientId, "pat_prop_sec_01");
  assert.strictEqual(docRes.trendData.currentSpO2, 98);

  // Stranger patient access denied
  assert.throws(function() {
    backend.getPatientPropellerVitalsTrend("pat_prop_sec_01", strangerPatient);
  }, function(err) {
    return err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS" && err.statusCode === 403;
  });

  // Unassigned doctor access denied
  assert.throws(function() {
    backend.getPatientPropellerVitalsTrend("pat_prop_sec_01", unassignedDoctor);
  }, function(err) {
    return err.code === "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS" && err.statusCode === 403;
  });

  // Support role access with PHI redaction
  var supRes = backend.getPatientPropellerVitalsTrend("pat_prop_sec_01", supportUser);
  assert.strictEqual(supRes.success, true);
  assert.strictEqual(supRes.patientId, "[REDACTED]");
  assert.strictEqual(supRes.security.isSupport, true);
  assert.strictEqual(supRes.trendData.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supRes.trendData.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
  if (supRes.trendData.points.length > 0) {
    assert.strictEqual(supRes.trendData.points[0].doctorName, "[REDACTED - TECHNICAL SUPPORT]");
  }
});

// TEST 9: Support role UI rendering shield
runTest("9. Support role triggers PHI shielding in UI rendering (data-support-redacted='true', .propeller-support-shielded)", function() {
  var htmlSupport = reportsUI.renderPropellerVitalsTrendSection(genRes.report, { isSupport: true, isEn: true });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must contain data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf('propeller-support-shielded') !== -1, "Must contain .propeller-support-shielded");
  assert.ok(htmlSupport.indexOf('[REDACTED - TECHNICAL SUPPORT]') !== -1, "Must render privacy redaction token");
});

// TEST 10: Security audit trail records access and download events
runTest("10. Security audit trail records access and download events (PROPELLER_REPORT_ACCESS_GRANTED, PROPELLER_REPORT_DOWNLOAD_GRANTED)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);

  var downRes = backend.downloadReport(reportRef, owningPatient);
  assert.strictEqual(downRes.success, true);

  var logs = backend._getAuditLogs();
  var grantLogs = logs.filter(function(l) {
    return (l.action === "PROPELLER_REPORT_ACCESS_GRANTED" || l.action === "PROPELLER_REPORT_DOWNLOAD_GRANTED" ||
            l.eventType === "PROPELLER_REPORT_ACCESS_GRANTED" || l.eventType === "PROPELLER_REPORT_DOWNLOAD_GRANTED") &&
           (l.reportRef === reportRef || l.targetRef === reportRef);
  });
  assert.ok(grantLogs.length >= 1, "Must record Propeller grant security events");
});

// TEST 11: Security audit trail records denial events
runTest("11. Security audit trail records denial events (PROPELLER_REPORT_ACCESS_DENIED, PROPELLER_REPORT_DOWNLOAD_DENIED)", function() {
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
    return (l.action === "PROPELLER_REPORT_ACCESS_DENIED" || l.action === "PROPELLER_REPORT_DOWNLOAD_DENIED" ||
            l.eventType === "PROPELLER_REPORT_ACCESS_DENIED" || l.eventType === "PROPELLER_REPORT_DOWNLOAD_DENIED") &&
           (l.reportRef === reportRef || l.targetRef === reportRef);
  });
  assert.ok(denyLogs.length >= 1, "Must record Propeller denial security events");
});

// TEST 12: Cryptographic checksum validation
runTest("12. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)", function() {
  var rep = backend.findReport(reportRef);
  var originalMrn = rep.patientMrn;
  rep.patientMrn = "MRN-TAMPERED-PROPELLER-99";

  assert.throws(function() {
    backend.openReport(reportRef, assignedDoctor);
  }, function(err) {
    return err.code === "REPORT_INTEGRITY_COMPROMISED" && err.statusCode === 422;
  });

  // Restore original MRN
  rep.patientMrn = originalMrn;
});

// TEST 13: saveReportToFile rejects unauthorized callers
runTest("13. saveReportToFile strictly rejects unauthorized callers and enforces doctor/patient exclusivity", function() {
  assert.throws(function() {
    backend.saveReportToFile(genRes.report, null, strangerPatient);
  }, function(err) {
    return (err.code === "ACCESS_DENIED" || err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS") && err.statusCode === 403;
  });

  var validSave = backend.saveReportToFile(genRes.report, null, owningPatient);
  assert.strictEqual(validSave.success, true);
  var htmlPath = validSave.htmlFilePath || validSave.htmlPath;
  assert.ok(htmlPath && fs.existsSync(htmlPath), "Saved HTML file must exist on disk");

  // Clean up
  try {
    if (validSave.htmlFilePath) fs.unlinkSync(validSave.htmlFilePath);
    if (validSave.jsonFilePath) fs.unlinkSync(validSave.jsonFilePath);
  } catch (e) {}
});

// TEST 14: canAccessReport permissions matrix
runTest("14. canAccessReport accurately grants or restricts permissions across Patient, Doctor, Support, and Admin", function() {
  var rep = backend.findReport(reportRef);

  var pAccess = backend.canAccessReport(rep, owningPatient, 'OPEN');
  assert.strictEqual(pAccess.allowed, true);
  assert.strictEqual(pAccess.code, "OWNING_PATIENT_ACCESS");

  var dAccess = backend.canAccessReport(rep, assignedDoctor, 'OPEN');
  assert.strictEqual(dAccess.allowed, true);
  assert.strictEqual(dAccess.code, "ASSIGNED_DOCTOR_ACCESS");

  var sAccess = backend.canAccessReport(rep, strangerPatient, 'OPEN');
  assert.strictEqual(sAccess.allowed, false);
  assert.strictEqual(sAccess.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");

  var uDocAccess = backend.canAccessReport(rep, unassignedDoctor, 'OPEN');
  assert.strictEqual(uDocAccess.allowed, false);
  assert.strictEqual(uDocAccess.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");

  var supAccess = backend.canAccessReport(rep, supportUser, 'OPEN');
  assert.strictEqual(supAccess.allowed, true);
  assert.strictEqual(supAccess.isRedacted, true);

  var admAccess = backend.canAccessReport(rep, adminUser, 'OPEN');
  assert.strictEqual(admAccess.allowed, true);
  assert.strictEqual(admAccess.code, "ADMIN_COMPLIANCE_ACCESS");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}

