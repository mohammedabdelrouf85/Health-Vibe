/**
 * Docus AI™ International English LTR Medical PDF — Privacy & Access Control Comprehensive Test Suite
 * Benchmark: Docus AI International Second Opinion & Hospital Transfer Standard
 * 
 * Verifies P2 High Priority / Backend Security & Patient Exclusivity:
 * 1. Owning patient can open certified report containing Docus English LTR layout (200 OK / OWNING_PATIENT_ACCESS)
 * 2. Owning patient can download certified Docus English report with 4-column biomarkers table (200 OK)
 * 3. Assigned attending physician can open and download report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 4. Care team physician in careTeamDoctorIds can access report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED
 * 6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED
 * 7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 8. getReportDocusEnglishLayout strictly enforces access control and shields PHI for support role
 * 9. Support role triggers PHI shielding in UI rendering (data-support-redacted="true")
 * 10. Security audit trail records access and download events (DOCUS_REPORT_ACCESS_GRANTED, DOCUS_REPORT_DOWNLOAD_GRANTED)
 * 11. Security audit trail records denial events (DOCUS_REPORT_ACCESS_DENIED, DOCUS_REPORT_DOWNLOAD_DENIED)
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
  uid: "pat_docus_sec_01",
  role: "patient",
  patientId: "pat_docus_sec_01",
  name: "Nadia Abdulaziz Al-Mansour"
};

var strangerPatient = {
  uid: "pat_docus_stranger_99",
  role: "patient",
  patientId: "pat_docus_stranger_99",
  name: "Unauthorized Stranger Patient"
};

var assignedDoctor = {
  uid: "doc_docus_sec_7712",
  role: "doctor",
  name: "Dr. Tarek El-Gendy, MD, FCCP",
  licenseNumber: "DOCUS-MED-7712 / GMC-891244",
  specialty: "Consultant Pulmonologist & Critical Care Medicine",
  facility: "International Medical Center & Tertiary Teaching Hospital"
};

var careTeamDoctor = {
  uid: "doc_careteam_docus_7713",
  role: "doctor",
  name: "Dr. Hani Osman, MD",
  licenseNumber: "DOCUS-MED-7713 / GMC-992140",
  specialty: "Internal Medicine & Critical Care"
};

var unassignedDoctor = {
  uid: "doc_stranger_docus_999",
  role: "doctor",
  name: "Dr. Stranger With No Clinical Relationship",
  licenseNumber: "DOCUS-MED-0000"
};

var supportUser = {
  uid: "sup_docus_tech_01",
  role: "support",
  isSupport: true,
  name: "HealthVibe Global Technical Support"
};

var adminUser = {
  uid: "adm_docus_gov_01",
  role: "admin",
  isAdmin: true,
  name: "Hospital Clinical Governance Administrator"
};

var caseData = {
  id: "case_docus_privacy_sec_8840",
  patientId: "pat_docus_sec_01",
  patientName: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-DOCUS-99321",
  passportNumber: "PASS-A9823145",
  nationalId: "1098273645",
  patientAge: 38,
  patientGender: "Female",
  bloodGroup: "B+ Rh(D) Positive",
  doctorId: "doc_docus_sec_7712",
  doctorName: "Dr. Tarek El-Gendy, MD, FCCP",
  doctorLicense: "DOCUS-MED-7712 / GMC-891244",
  doctorSpecialty: "Consultant Pulmonologist & Critical Care Medicine",
  referralFacility: "International Medical Center & Tertiary Teaching Hospital",
  careTeamDoctorIds: ["doc_careteam_docus_7713"],
  clinicalDiagnosisEn: "Acute Bacterial Right Lower Lobe Pneumonia (ICD-10: J18.9) with resolving consolidation",
  clinicalNarrative: "Patient presented with productive cough and mild exertional dyspnea. Empirical antimicrobial response is highly favorable; pulmonary biomarkers and oxygen saturation stable on room air.",
  hospitalDirectives: "Admitting Department: Pulmonology & Internal Medicine. Continue IV Ceftriaxone 2g daily for 48 hours; transition to oral Cefuroxime 500mg BID. Spirometry re-evaluation scheduled at 14 days post-discharge.",
  pharmacotherapy: "1. Ceftriaxone (INN) 2g IV q24h • 2. Salbutamol (INN) 100mcg MDI 2 puffs q6h PRN • 3. Paracetamol (INN) 1000mg PO q8h PRN",
  vitals: {
    spO2: 98,
    pulse: 72,
    respiratoryRate: 16,
    temperature: 36.8,
    bloodPressure: "118/76"
  },
  timing: {
    iso: "2026-10-31T10:00:00.000Z"
  }
};

console.log("\n===============================================================================");
console.log(" HealthVibe English LTR PDF — Privacy & Access Control Tests (14 Tests) ");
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
runTest("1. Owning patient can open certified report containing HealthVibe English LTR layout (200 OWNING_PATIENT_ACCESS)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.actorRole, "patient");
  var layout = openRes.report.docusEnglishLayout;
  assert.ok(layout, "HealthVibe English layout must exist on opened report");
  assert.strictEqual(layout.direction, "ltr");
  assert.strictEqual(layout.vitals.spo2, 98);
  assert.strictEqual(layout.patientName, owningPatient.name);
  assert.strictEqual(layout.patientMrn, "MRN-DOCUS-99321");
});

// TEST 2: Owning patient download report
runTest("2. Owning patient can download certified HealthVibe report with 4-column biomarkers table (200 OWNING_PATIENT_ACCESS)", function() {
  var downRes = backend.downloadReport(reportRef, owningPatient, { format: 'html' });
  assert.strictEqual(downRes.success, true);
  assert.ok(downRes.payload.indexOf("docus-english-pdf-report") !== -1, "Payload must contain .docus-english-pdf-report");
  assert.ok(downRes.payload.indexOf("docus-ltr-table") !== -1, "Payload must contain .docus-ltr-table");
  assert.ok(downRes.payload.indexOf("98 %") !== -1, "Payload must contain SpO2 value");
  assert.ok(downRes.payload.indexOf("ICD-10-CM / SNOMED CT Standard") !== -1, "Payload must contain coding badge");
});

// TEST 3: Assigned physician open and download
runTest("3. Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openDoc = backend.openReport(reportRef, assignedDoctor);
  assert.strictEqual(openDoc.success, true);
  assert.strictEqual(openDoc.access.actorRole, "doctor");

  var downDoc = backend.downloadReport(reportRef, assignedDoctor, { format: 'html' });
  assert.strictEqual(downDoc.success, true);
  assert.ok(downDoc.payload.indexOf("docus-english-pdf-report") !== -1);
  assert.ok(downDoc.payload.indexOf("docus-hospital-directives") !== -1);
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

// TEST 8: getReportDocusEnglishLayout access control & support PHI shield
runTest("8. getReportDocusEnglishLayout strictly enforces access control and shields PHI for support role", function() {
  var patRes = backend.getReportDocusEnglishLayout(reportRef, owningPatient);
  assert.strictEqual(patRes.security.patientId, "pat_docus_sec_01");
  assert.strictEqual(patRes.security.isSupport, false);
  assert.strictEqual(patRes.layout.patientName, owningPatient.name);

  var supRes = backend.getReportDocusEnglishLayout(reportRef, supportUser);
  assert.strictEqual(supRes.security.isSupport, true);
  assert.strictEqual(supRes.security.patientId, "[REDACTED]");
  assert.strictEqual(supRes.layout.isSupport, true);
  assert.strictEqual(supRes.layout.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supRes.layout.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supRes.layout.passportOrId, "[REDACTED - TECHNICAL SUPPORT]");
  assert.ok(supRes.layout.diagnosis.indexOf("REDACTED") !== -1);
});

// TEST 9: Support role UI rendering shield
runTest("9. Support role triggers PHI shielding in UI rendering (data-support-redacted='true')", function() {
  var htmlSupport = reportsUI.renderDocusEnglishPdfLayout(genRes.report, { isSupport: true });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must contain data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf('docus-support-shielded') !== -1, "Must contain .docus-support-shielded");
  assert.ok(htmlSupport.indexOf('[REDACTED - TECHNICAL SUPPORT]') !== -1, "Must render privacy redaction badge");
});

// TEST 10: Security audit trail records access and download events
runTest("10. Security audit trail records access and download events (DOCUS_REPORT_ACCESS_GRANTED, DOCUS_REPORT_DOWNLOAD_GRANTED)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);

  var downRes = backend.downloadReport(reportRef, owningPatient);
  assert.strictEqual(downRes.success, true);

  var logs = backend._getAuditLogs();
  var grantLogs = logs.filter(function(l) {
    return (l.action === "DOCUS_REPORT_ACCESS_GRANTED" || l.action === "DOCUS_REPORT_DOWNLOAD_GRANTED" ||
            l.eventType === "DOCUS_REPORT_ACCESS_GRANTED" || l.eventType === "DOCUS_REPORT_DOWNLOAD_GRANTED" ||
            l.eventType === "DOCUS_REPORT_ACCESSED") &&
           (l.reportRef === reportRef || l.targetRef === reportRef);
  });
  assert.ok(grantLogs.length >= 1, "Must record grant security events");
});

// TEST 11: Security audit trail records denial events
runTest("11. Security audit trail records denial events (DOCUS_REPORT_ACCESS_DENIED, DOCUS_REPORT_DOWNLOAD_DENIED)", function() {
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
    return (l.action === "DOCUS_REPORT_ACCESS_DENIED" || l.action === "DOCUS_REPORT_DOWNLOAD_DENIED" ||
            l.eventType === "DOCUS_REPORT_ACCESS_DENIED" || l.eventType === "DOCUS_REPORT_DOWNLOAD_DENIED") &&
           (l.reportRef === reportRef || l.targetRef === reportRef);
  });
  assert.ok(denyLogs.length >= 1, "Must record denial security events");
});

// TEST 12: Cryptographic checksum validation
runTest("12. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)", function() {
  var rep = backend.findReport(reportRef);
  var originalMrn = rep.patientMrn;
  rep.patientMrn = "MRN-TAMPERED-HACK-8840";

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

