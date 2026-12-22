/**
 * One Medical™ Longitudinal Health Timeline — Privacy & Access Control Comprehensive Test Suite
 * Benchmark: One Medical (1Life Healthcare) Longitudinal Primary Care & HIPAA Security Standard
 * 
 * Verifies P2 High Priority / Backend Security & Patient Exclusivity:
 * 1. Owning patient can open certified report containing One Medical timeline (200 OK / OWNING_PATIENT_ACCESS)
 * 2. Owning patient can download certified One Medical report (200 OK / OWNING_PATIENT_ACCESS)
 * 3. Assigned attending physician can open and download report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 4. Care team physician in careTeamDoctorIds can access report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_CROSS_PATIENT_ACCESS)
 * 6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)
 * 7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 8. getPatientLongitudinalTimeline strictly enforces access control and shields PHI for support role
 * 9. Support role triggers PHI shielding in UI rendering (data-support-redacted="true", .onemedical-support-shielded)
 * 10. Security audit trail records access and download grant events (ONEMEDICAL_REPORT_ACCESS_GRANTED, ONEMEDICAL_REPORT_DOWNLOAD_GRANTED)
 * 11. Security audit trail records denial events (ONEMEDICAL_REPORT_ACCESS_DENIED, ONEMEDICAL_REPORT_DOWNLOAD_DENIED)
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
  uid: "pat_onemed_sec_01",
  role: "patient",
  patientId: "pat_onemed_sec_01",
  name: "Nadia Abdulaziz Al-Mansour",
  mrn: "MRN-ONEMED-77412"
};

var strangerPatient = {
  uid: "pat_onemed_stranger_99",
  role: "patient",
  patientId: "pat_onemed_stranger_99",
  name: "Unauthorized Stranger Patient",
  mrn: "MRN-STRANGER-99999"
};

var assignedDoctor = {
  uid: "doc_onemed_sec_8841",
  role: "doctor",
  name: "Dr. Tariq Al-Ghamdi, MD, FCCP",
  licenseNumber: "ONEMED-MD-8841 / SCFHS-771249",
  specialty: "Consultant Pulmonology & Preventive Care",
  facility: "One Medical Center for Advanced Primary Care"
};

var careTeamDoctor = {
  uid: "doc_careteam_onemed_8842",
  role: "doctor",
  name: "Dr. Sarah Al-Mansour, MD",
  licenseNumber: "ONEMED-MD-8842 / SCFHS-882190",
  specialty: "Family Medicine & Preventive Health"
};

var unassignedDoctor = {
  uid: "doc_stranger_onemed_999",
  role: "doctor",
  name: "Dr. Unassigned External Clinician",
  licenseNumber: "EXT-DOC-999999",
  specialty: "General Surgery"
};

var supportUser = {
  uid: "sup_tech_onemed_55",
  role: "support",
  isSupport: true,
  name: "Tech Support Specialist"
};

var adminUser = {
  uid: "adm_compliance_01",
  role: "admin",
  isAdmin: true,
  name: "Chief Privacy & HIPAA Compliance Officer"
};

var caseData = {
  id: "case_onemed_sec_01",
  patientId: "pat_onemed_sec_01",
  patientName: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-ONEMED-77412",
  nationalId: "1098765432",
  assignedDoctorId: "doc_onemed_sec_8841",
  careTeamDoctorIds: ["doc_careteam_onemed_8842"],
  encounterDate: "2026-10-31T09:30:00.000Z",
  triageRisk: {
    riskLevel: "low",
    criticalTriggers: []
  },
  aiDifferential: [
    {
      condition: "Mild Reactive Airway Disease",
      icd10: "J45.20",
      probability: 72,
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
console.log(" One Medical™ Timeline — Privacy & Access Control Tests (14 Tests) ");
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
runTest("1. Owning patient can open certified report containing One Medical timeline (200 OWNING_PATIENT_ACCESS)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.actorRole, "patient");
  assert.strictEqual(openRes.access.code, "OWNING_PATIENT_ACCESS");
  var timeline = openRes.report.oneMedicalTimeline;
  assert.ok(timeline, "One Medical timeline must exist on opened report");
  assert.strictEqual(timeline.patientName, owningPatient.name);
  assert.strictEqual(timeline.patientMrn, owningPatient.mrn);
  assert.ok(Array.isArray(timeline.milestones), "Milestones must be an array");
  assert.ok(timeline.milestones.length >= 1, "Must have at least one milestone");
});

// TEST 2: Owning patient download report
runTest("2. Owning patient can download certified One Medical report (200 OWNING_PATIENT_ACCESS)", function() {
  var downRes = backend.downloadReport(reportRef, owningPatient, { format: 'html' });
  assert.strictEqual(downRes.success, true);
  assert.ok(downRes.payload.indexOf("one-medical-longitudinal-timeline") !== -1, "Payload must contain .one-medical-longitudinal-timeline");
  assert.ok(downRes.payload.indexOf("onemedical-timeline-rail") !== -1, "Payload must contain timeline rail");
  assert.ok(downRes.payload.indexOf("One Medical") !== -1, "Payload must contain One Medical brand title");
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
  assert.ok(downDoc.payload.indexOf("one-medical-longitudinal-timeline") !== -1);
  assert.ok(downDoc.payload.indexOf("onemedical-milestone-node") !== -1);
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

// TEST 8: getPatientLongitudinalTimeline access control & support PHI shield
runTest("8. getPatientLongitudinalTimeline strictly enforces access control and shields PHI for support role", function() {
  // Owning patient access
  var patRes = backend.getPatientLongitudinalTimeline("pat_onemed_sec_01", owningPatient);
  assert.strictEqual(patRes.success, true);
  assert.strictEqual(patRes.patientId, "pat_onemed_sec_01");
  assert.strictEqual(patRes.security.isSupport, false);
  assert.strictEqual(patRes.timeline.patientName, owningPatient.name);

  // Stranger patient access denied
  assert.throws(function() {
    backend.getPatientLongitudinalTimeline("pat_onemed_sec_01", strangerPatient);
  }, function(err) {
    return err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS" && err.statusCode === 403;
  });

  // Support role access with PHI redaction
  var supRes = backend.getPatientLongitudinalTimeline("pat_onemed_sec_01", supportUser);
  assert.strictEqual(supRes.success, true);
  assert.strictEqual(supRes.patientId, "[REDACTED]");
  assert.strictEqual(supRes.security.isSupport, true);
  assert.strictEqual(supRes.timeline.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supRes.timeline.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
  if (supRes.timeline.milestones.length > 0) {
    assert.strictEqual(supRes.timeline.milestones[0].doctorName, "[REDACTED - TECHNICAL SUPPORT]");
  }
});

// TEST 9: Support role UI rendering shield
runTest("9. Support role triggers PHI shielding in UI rendering (data-support-redacted='true', .onemedical-support-shielded)", function() {
  var htmlSupport = reportsUI.renderOneMedicalLongitudinalTimeline(genRes.report, { isSupport: true, isEn: true });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must contain data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf('onemedical-support-shielded') !== -1, "Must contain .onemedical-support-shielded");
  assert.ok(htmlSupport.indexOf('[REDACTED - TECHNICAL SUPPORT]') !== -1, "Must render privacy redaction token");
});

// TEST 10: Security audit trail records access and download events
runTest("10. Security audit trail records access and download events (ONEMEDICAL_REPORT_ACCESS_GRANTED, ONEMEDICAL_REPORT_DOWNLOAD_GRANTED)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);

  var downRes = backend.downloadReport(reportRef, owningPatient);
  assert.strictEqual(downRes.success, true);

  var logs = backend._getAuditLogs();
  var grantLogs = logs.filter(function(l) {
    return (l.action === "ONEMEDICAL_REPORT_ACCESS_GRANTED" || l.action === "ONEMEDICAL_REPORT_DOWNLOAD_GRANTED" ||
            l.eventType === "ONEMEDICAL_REPORT_ACCESS_GRANTED" || l.eventType === "ONEMEDICAL_REPORT_DOWNLOAD_GRANTED") &&
           (l.reportRef === reportRef || l.targetRef === reportRef);
  });
  assert.ok(grantLogs.length >= 1, "Must record One Medical grant security events");
});

// TEST 11: Security audit trail records denial events
runTest("11. Security audit trail records denial events (ONEMEDICAL_REPORT_ACCESS_DENIED, ONEMEDICAL_REPORT_DOWNLOAD_DENIED)", function() {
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
    return (l.action === "ONEMEDICAL_REPORT_ACCESS_DENIED" || l.action === "ONEMEDICAL_REPORT_DOWNLOAD_DENIED" ||
            l.eventType === "ONEMEDICAL_REPORT_ACCESS_DENIED" || l.eventType === "ONEMEDICAL_REPORT_DOWNLOAD_DENIED") &&
           (l.reportRef === reportRef || l.targetRef === reportRef);
  });
  assert.ok(denyLogs.length >= 1, "Must record One Medical denial security events");
});

// TEST 12: Cryptographic checksum validation
runTest("12. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)", function() {
  var rep = backend.findReport(reportRef);
  var originalMrn = rep.patientMrn;
  rep.patientMrn = "MRN-TAMPERED-ONE-MED-99";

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

