/**
 * tests/report_practo_privacy_access_control.test.js
 *
 * Practo Ray™ Chronic Medications & Inhalers Ledger — Privacy & Access Control Comprehensive Test Suite
 * Benchmark: Practo Ray™ Medical Practice Management, E-Prescriptions & HIPAA/ISO 27001 Security Standard
 * 
 * Verifies P2 High Priority / Backend Security & Patient/Physician Exclusivity:
 * 1. Owning patient can open certified report containing Practo Ray medications ledger (200 OK / OWNING_PATIENT_ACCESS)
 * 2. Owning patient can download certified Practo Ray medications report (200 OK / OWNING_PATIENT_ACCESS)
 * 3. Assigned attending physician can open and download report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 4. Care team physician in careTeamDoctorIds can access report (200 OK / ASSIGNED_DOCTOR_ACCESS)
 * 5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_CROSS_PATIENT_ACCESS)
 * 6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)
 * 7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 8. getPatientPractoMedications strictly enforces access control (owning patient & assigned doctor allowed, stranger & unassigned doctor blocked)
 * 9. savePatientPractoMedications strictly enforces access control (owning patient allowed to save, stranger patient blocked with 403)
 * 10. Technical support role triggers PHI shielding in API and UI rendering (data-support-redacted="true", [REDACTED - TECHNICAL SUPPORT])
 * 11. Security audit trail records access and download grant events (PRACTO_REPORT_ACCESS_GRANTED, PRACTO_REPORT_DOWNLOAD_GRANTED)
 * 12. Security audit trail records denial events (PRACTO_REPORT_ACCESS_DENIED, PRACTO_REPORT_DOWNLOAD_DENIED, PRACTO_MEDICATIONS_ACCESS_DENIED)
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
  uid: "pat_prac_sec_01",
  role: "patient",
  patientId: "pat_prac_sec_01",
  name: "Nadia Abdulaziz Al-Mansour",
  mrn: "MRN-PRAC-88421"
};

var strangerPatient = {
  uid: "pat_prac_stranger_99",
  role: "patient",
  patientId: "pat_prac_stranger_99",
  name: "Unauthorized Stranger Patient",
  mrn: "MRN-PRAC-99999"
};

var assignedDoctor = {
  uid: "doc_prac_sec_8841",
  role: "doctor",
  name: "Dr. Tariq Al-Ghamdi, MD, FCCP",
  licenseNumber: "PRAC-MD-8841 / SCFHS-771249",
  specialty: "Consultant Pulmonology & Respiratory Medicine",
  facility: "King Fahad Pulmonary Center of Excellence"
};

var careTeamDoctor = {
  uid: "doc_careteam_prac_8842",
  role: "doctor",
  name: "Dr. Sarah Al-Mansour, MD",
  licenseNumber: "PRAC-MD-8842 / SCFHS-882190",
  specialty: "Family Medicine & Outpatient Respiratory Care"
};

var unassignedDoctor = {
  uid: "doc_stranger_prac_999",
  role: "doctor",
  name: "Dr. Unassigned External Clinician",
  licenseNumber: "EXT-DOC-999999",
  specialty: "Orthopedic Surgery"
};

var supportUser = {
  uid: "sup_tech_prac_55",
  role: "support",
  isSupport: true,
  name: "HealthVibe Technical Support Specialist"
};

var adminUser = {
  uid: "adm_prac_compliance_01",
  role: "admin",
  isAdmin: true,
  name: "Chief Privacy & internal privacy checklist Compliance Officer"
};

var caseData = {
  id: "case_prac_sec_01",
  patientId: "pat_prac_sec_01",
  patientName: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-PRAC-88421",
  nationalId: "1098765432",
  assignedDoctorId: "doc_prac_sec_8841",
  careTeamDoctorIds: ["doc_careteam_prac_8842"],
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
      urgency: "routine"
    }
  ],
  medications: [
    {
      id: "med_sec_01",
      brandName: "Symbicort Turbuhaler",
      genericName: "Budesonide / Formoterol",
      category: "controller_inhaler",
      dosage: "160 / 4.5 mcg",
      schedule: "Twice daily (Morning & Evening)",
      frequency: "2 puffs twice daily",
      route: "Inhalation (Oral)",
      startDate: "2026-01-15",
      nextRefillDate: "2026-12-05",
      adherenceRate: 95,
      prescribingDoctor: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "SCFHS-771249",
      instructions: "Rinse mouth thoroughly with water after inhalation to prevent oral thrush.",
      isActive: true
    },
    {
      id: "med_sec_02",
      brandName: "Ventolin Evohaler",
      genericName: "Salbutamol Sulfate",
      category: "rescue_inhaler",
      dosage: "100 mcg",
      schedule: "As needed (PRN) for acute shortness of breath",
      frequency: "1-2 puffs as needed",
      route: "Inhalation (Oral)",
      startDate: "2025-11-01",
      nextRefillDate: "2026-12-20",
      adherenceRate: 92,
      prescribingDoctor: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "SCFHS-771249",
      instructions: "Use spacer device for maximum airway absorption.",
      isActive: true
    }
  ]
};

var testsPassed = 0;
var totalTests = 14;

function runTest(testName, fn) {
  try {
    fn();
    console.log("  [PASS] " + testName);
    testsPassed++;
  } catch (err) {
    console.error("  [FAIL] " + testName);
    console.error("         Error: " + err.message);
    throw err;
  }
}

console.log("===============================================================================");
console.log(" HealthVibe Chronic Medications — Privacy & Access Control Tests (14 Tests) ");
console.log("===============================================================================\n");

// Setup: Generate a certified report containing Practo Ray medications
var genRes = backend.generateReport(caseData, {
  uid: "doc_prac_sec_8841",
  role: "doctor",
  name: "Dr. Tariq Al-Ghamdi, MD, FCCP",
  licenseNumber: "SCFHS-771249"
});
var reportRef = genRes.report.reportRef;
var reportId = genRes.report.id;

// TEST 1: Owning patient open report
runTest("1. Owning patient can open certified report containing HealthVibe medications ledger (200 OWNING_PATIENT_ACCESS)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.actorRole, "patient");
  assert.strictEqual(openRes.access.code, "OWNING_PATIENT_ACCESS");

  var meds = openRes.report.practoMedications;
  assert.ok(meds, "HealthVibe medications ledger must exist on opened report");
  assert.strictEqual(meds.patientName, owningPatient.name);
  assert.strictEqual(meds.patientMrn, owningPatient.mrn);
  assert.ok(Array.isArray(meds.medications), "Medications must be an array");
  assert.strictEqual(meds.medications.length, 2);
  assert.strictEqual(meds.inhalersCount, 2);
});

// TEST 2: Owning patient download report
runTest("2. Owning patient can download certified HealthVibe medications report (200 OWNING_PATIENT_ACCESS)", function() {
  var downRes = backend.downloadReport(reportRef, owningPatient, { format: 'html' });
  assert.strictEqual(downRes.success, true);
  assert.ok(downRes.payload.indexOf("practo-medications-section") !== -1, "Payload must contain .practo-medications-section");
  assert.ok(downRes.payload.indexOf("HealthVibe") !== -1, "Payload must contain HealthVibe brand title");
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
  assert.ok(downDoc.payload.indexOf("practo-medications-section") !== -1);
  assert.ok(downDoc.payload.indexOf("practo-medication-card") !== -1 || downDoc.payload.indexOf("practo-details-grid") !== -1);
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

// TEST 8: getPatientPractoMedications access control & doctor relationship
runTest("8. getPatientPractoMedications strictly enforces access control (owning patient & assigned doctor allowed, stranger & unassigned doctor blocked)", function() {
  // Owning patient access
  var patRes = backend.getPatientPractoMedications("pat_prac_sec_01", owningPatient);
  assert.strictEqual(patRes.success, true);
  assert.strictEqual(patRes.patientId, "pat_prac_sec_01");
  assert.strictEqual(patRes.security.isSupport, false);
  assert.strictEqual(patRes.medicationsData.patientName, owningPatient.name);

  // Assigned doctor access
  var docRes = backend.getPatientPractoMedications("pat_prac_sec_01", assignedDoctor);
  assert.strictEqual(docRes.success, true);
  assert.strictEqual(docRes.patientId, "pat_prac_sec_01");
  assert.strictEqual(docRes.totalMeds, 2);

  // Stranger patient access denied
  assert.throws(function() {
    backend.getPatientPractoMedications("pat_prac_sec_01", strangerPatient);
  }, function(err) {
    return err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS" && err.statusCode === 403;
  });

  // Unassigned doctor access denied
  assert.throws(function() {
    backend.getPatientPractoMedications("pat_prac_sec_01", unassignedDoctor);
  }, function(err) {
    return err.code === "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS" && err.statusCode === 403;
  });

  // Support role access with PHI redaction
  var supRes = backend.getPatientPractoMedications("pat_prac_sec_01", supportUser);
  assert.strictEqual(supRes.success, true);
  assert.strictEqual(supRes.patientId, "[REDACTED]");
  assert.strictEqual(supRes.security.isSupport, true);
  assert.strictEqual(supRes.medicationsData.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supRes.medicationsData.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
  if (supRes.medications.length > 0) {
    assert.strictEqual(supRes.medications[0].prescribingDoctor, "[REDACTED - TECHNICAL SUPPORT]");
  }
});

// TEST 9: savePatientPractoMedications strictly enforces access control
runTest("9. savePatientPractoMedications strictly enforces access control (owning patient allowed to save, stranger patient blocked with 403)", function() {
  var newMedsList = [
    {
      brandName: "Singulair",
      genericName: "Montelukast Sodium",
      category: "oral_tablet",
      dosage: "10 mg",
      schedule: "Once daily evening",
      frequency: "Every evening before bedtime",
      route: "Oral",
      adherenceRate: 98,
      prescribingDoctor: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      instructions: "Take every night at bedtime."
    }
  ];

  // Owning patient can save their own medications
  var saveRes = backend.savePatientPractoMedications("pat_prac_sec_01", newMedsList, owningPatient);
  assert.strictEqual(saveRes.success, true);
  assert.strictEqual(saveRes.patientId, "pat_prac_sec_01");
  assert.strictEqual(saveRes.totalMeds, 1);

  // Stranger patient blocked from saving to another patient's profile
  assert.throws(function() {
    backend.savePatientPractoMedications("pat_prac_sec_01", newMedsList, strangerPatient);
  }, function(err) {
    return err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS" && err.statusCode === 403;
  });

  // Unauthenticated user blocked
  assert.throws(function() {
    backend.savePatientPractoMedications("pat_prac_sec_01", newMedsList, null);
  }, function(err) {
    return err.code === "AUTHENTICATION_REQUIRED" && err.statusCode === 401;
  });
});

// TEST 10: Support role UI rendering shield
runTest("10. Support role triggers PHI shielding in UI rendering (data-support-redacted='true', [REDACTED - TECHNICAL SUPPORT])", function() {
  var htmlSupport = reportsUI.renderPractoMedicationsSection(genRes.report, { isSupport: true, isEn: true });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must contain data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf('practo-support-shielded') !== -1, "Must contain .practo-support-shielded");
  assert.ok(htmlSupport.indexOf('[REDACTED - TECHNICAL SUPPORT]') !== -1, "Must render privacy redaction token");
});

// TEST 11: Security audit trail records access and download grant events
runTest("11. Security audit trail records access and download events (PRACTO_REPORT_ACCESS_GRANTED, PRACTO_REPORT_DOWNLOAD_GRANTED)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);

  var downRes = backend.downloadReport(reportRef, owningPatient);
  assert.strictEqual(downRes.success, true);

  var logs = backend._getAuditLogs();
  var grantLogs = logs.filter(function(l) {
    return (l.action === "PRACTO_REPORT_ACCESS_GRANTED" || l.action === "PRACTO_REPORT_DOWNLOAD_GRANTED" ||
            l.eventType === "PRACTO_REPORT_ACCESS_GRANTED" || l.eventType === "PRACTO_REPORT_DOWNLOAD_GRANTED") &&
           (l.reportRef === reportRef || l.targetRef === reportRef);
  });
  assert.ok(grantLogs.length >= 1, "Must record HealthVibe grant security events");
});

// TEST 12: Security audit trail records denial events
runTest("12. Security audit trail records denial events (PRACTO_REPORT_ACCESS_DENIED, PRACTO_REPORT_DOWNLOAD_DENIED)", function() {
  try { backend.openReport(reportRef, strangerPatient); } catch (e) {}
  try { backend.downloadReport(reportRef, strangerPatient); } catch (e) {}
  try { backend.openReport(reportRef, unassignedDoctor); } catch (e) {}
  try { backend.downloadReport(reportRef, unassignedDoctor); } catch (e) {}

  var logs = backend._getAuditLogs();
  var deniedLogs = logs.filter(function(l) {
    return (l.action === "PRACTO_REPORT_ACCESS_DENIED" || l.action === "PRACTO_REPORT_DOWNLOAD_DENIED" ||
            l.eventType === "PRACTO_REPORT_ACCESS_DENIED" || l.eventType === "PRACTO_REPORT_DOWNLOAD_DENIED") &&
           (l.reportRef === reportRef || l.targetRef === reportRef);
  });
  assert.ok(deniedLogs.length >= 2, "Must record HealthVibe denial security events");
});

// TEST 13: Cryptographic checksum validation
runTest("13. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)", function() {
  var rep = backend.findReport(reportRef);
  var originalMrn = rep.patientMrn;
  rep.patientMrn = "MRN-TAMPERED-PRACTO-99";

  assert.throws(function() {
    backend.openReport(reportRef, assignedDoctor);
  }, function(err) {
    return err.code === "REPORT_INTEGRITY_COMPROMISED" && err.statusCode === 422;
  });

  // Restore original MRN
  rep.patientMrn = originalMrn;
});

// TEST 14: saveReportToFile enforces access control and persistence
runTest("14. saveReportToFile strictly rejects unauthorized callers and enforces doctor/patient exclusivity", function() {
  // Stranger patient denied save
  assert.throws(function() {
    backend.saveReportToFile(genRes.report, null, strangerPatient);
  }, function(err) {
    return (err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS" || err.code === "ACCESS_DENIED") && err.statusCode === 403;
  });

  // Unassigned doctor denied save
  assert.throws(function() {
    backend.saveReportToFile(genRes.report, null, unassignedDoctor);
  }, function(err) {
    return (err.code === "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS" || err.code === "ACCESS_DENIED") && err.statusCode === 403;
  });

  // Owning patient allowed save
  var tempDir = path.join(__dirname, 'storage', 'practo_temp_test');
  var saveRes = backend.saveReportToFile(genRes.report, tempDir, owningPatient);
  assert.strictEqual(saveRes.success, true);
  var htmlPath = saveRes.htmlFilePath || saveRes.htmlPath;
  assert.ok(htmlPath && fs.existsSync(htmlPath), "Persisted HTML file must exist on disk");

  // Clean up test files
  try {
    if (saveRes.htmlFilePath) fs.unlinkSync(saveRes.htmlFilePath);
    if (saveRes.jsonFilePath) fs.unlinkSync(saveRes.jsonFilePath);
    fs.rmdirSync(tempDir);
  } catch (cleanErr) {}
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");
