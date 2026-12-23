/**
 * tests/report_healthtag_allergies_privacy_access_control.test.js
 *
 * HealthTag™ Verified Allergies Alert — Privacy & Access Control Automated Test Suite (14 Tests)
 * Benchmark: HealthTag Clinical Safety & Hypersensitivity Registry Standard
 * Priority: P2 - High Priority | Backend / Security | Privacy & Access Control
 *
 * Verifies:
 * 1. Owning patient can open certified report containing HealthTag allergies alert (200 OWNING_PATIENT_ACCESS)
 * 2. Owning patient can download certified HealthTag allergies report with digital provenance watermark (200 OWNING_PATIENT_ACCESS)
 * 3. Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)
 * 4. Care team physician in careTeamDoctorIds can access and download report (200 ASSIGNED_DOCTOR_ACCESS)
 * 5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_CROSS_PATIENT_ACCESS)
 * 6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)
 * 7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 8. getPatientHealthTagAllergies strictly enforces access control (owning patient & assigned doctor allowed, stranger & unassigned doctor blocked)
 * 9. savePatientHealthTagAllergies strictly enforces access control (owning patient allowed to save, stranger patient blocked with 403)
 * 10. Technical support role triggers PHI shielding in API and UI rendering (data-support-redacted="true", [REDACTED - TECHNICAL SUPPORT])
 * 11. Security audit trail records access and download grant events (HEALTHTAG_REPORT_ACCESS_GRANTED, HEALTHTAG_REPORT_DOWNLOAD_GRANTED)
 * 12. Security audit trail records denial events (HEALTHTAG_REPORT_ACCESS_DENIED, HEALTHTAG_REPORT_DOWNLOAD_DENIED, HEALTHTAG_ALLERGIES_ACCESS_DENIED)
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
  uid: "pat_htag_sec_01",
  role: "patient",
  patientId: "pat_htag_sec_01",
  name: "Khalid Al-Mansoor",
  mrn: "MRN-HTAG-7712",
  nationalId: "1098234512"
};

var strangerPatient = {
  uid: "pat_htag_stranger_99",
  role: "patient",
  patientId: "pat_htag_stranger_99",
  name: "Unauthorized Stranger Patient",
  mrn: "MRN-HTAG-99999",
  nationalId: "1099999999"
};

var assignedDoctor = {
  uid: "doc_htag_sec_8841",
  role: "doctor",
  name: "Dr. Sarah Al-Mansoor, MD, FCCP",
  licenseNumber: "SCFHS-882194",
  specialty: "Consultant Pulmonology & Allergy Care",
  facility: "King Faisal Specialist Hospital & Research Centre"
};

var careTeamDoctor = {
  uid: "doc_careteam_htag_8842",
  role: "doctor",
  name: "Dr. Tariq Al-Ghamdi, MD",
  licenseNumber: "SCFHS-771249",
  specialty: "Emergency Medicine & Critical Care"
};

var unassignedDoctor = {
  uid: "doc_stranger_htag_999",
  role: "doctor",
  name: "Dr. Unassigned External Clinician",
  licenseNumber: "EXT-DOC-999999",
  specialty: "Dermatology"
};

var supportUser = {
  uid: "sup_tech_htag_55",
  role: "support",
  isSupport: true,
  name: "HealthVibe Technical Support Specialist"
};

var adminUser = {
  uid: "adm_htag_compliance_01",
  role: "admin",
  isAdmin: true,
  name: "HealthVibe Platform Compliance Officer"
};

var caseData = {
  id: "case_htag_sec_101",
  patientId: owningPatient.uid,
  patientName: owningPatient.name,
  patientMrn: owningPatient.mrn,
  nationalId: owningPatient.nationalId,
  doctorId: assignedDoctor.uid,
  doctorName: assignedDoctor.name,
  doctorLicense: assignedDoctor.licenseNumber,
  doctorSpecialty: assignedDoctor.specialty,
  careTeamDoctorIds: [careTeamDoctor.uid],
  allergies: [
    {
      id: "al_sec_01",
      allergenName: "Penicillin V (بنسلين)",
      category: "drug",
      severity: "severe",
      reaction: "Severe Anaphylaxis, Laryngeal Edema, Bronchospasm",
      contraindications: "All Beta-lactams, Amoxicillin, Cephalosporins (1st Gen)",
      diagnosedDate: "2026-01-15",
      verifiedBy: assignedDoctor.name,
      doctorLicense: assignedDoctor.licenseNumber,
      isAnaphylaxisRisk: true
    },
    {
      id: "al_sec_02",
      allergenName: "Aspirin (أسبرين)",
      category: "drug",
      severity: "moderate",
      reaction: "Severe Urticaria, Facial swelling",
      contraindications: "NSAIDs, Ibuprofen, Naproxen",
      diagnosedDate: "2026-02-10",
      verifiedBy: assignedDoctor.name,
      doctorLicense: assignedDoctor.licenseNumber,
      isAnaphylaxisRisk: false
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
    if (err.stack) {
      console.error(err.stack);
    }
  }
}

console.log("===============================================================================");
console.log(" HealthVibe Verified Allergies Alert — Privacy & Access Control Tests (14 Tests)");
console.log(" Benchmark: HealthVibe | Priority: P2 High Priority Backend/Security | Node v8.11.1");
console.log("===============================================================================\n");

// Reset backend stores and generate certified report
backend.resetStores();

var genRes = backend.generateReport(caseData, assignedDoctor);
var reportRef = genRes.report.reportRef;
var reportId = genRes.report.id;

// TEST 1: Owning patient open report
runTest("1. Owning patient can open certified report containing HealthVibe allergies alert (200 OWNING_PATIENT_ACCESS)", function() {
  var openRes = backend.openReport(reportRef, owningPatient);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.actorRole, "patient");
  assert.strictEqual(openRes.access.code, "OWNING_PATIENT_ACCESS");

  var allergies = openRes.report.healthTagAllergies;
  assert.ok(allergies, "HealthVibe allergies alert ledger must exist on opened report");
  assert.strictEqual(allergies.patientName, owningPatient.name);
  assert.strictEqual(allergies.patientMrn, owningPatient.mrn);
  assert.strictEqual(allergies.totalAllergies, 2);
  assert.strictEqual(allergies.hasAnaphylaxisRisk, true);
  assert.strictEqual(allergies.drugCount, 2);
  assert.ok(allergies.allergies[0].allergenName.indexOf("Penicillin") !== -1);
});

// TEST 2: Owning patient download report
runTest("2. Owning patient can download certified HealthVibe allergies report with digital provenance watermark (200 OWNING_PATIENT_ACCESS)", function() {
  var downRes = backend.downloadReport(reportRef, owningPatient, { format: 'html' });
  assert.strictEqual(downRes.success, true);
  assert.ok(downRes.payload.indexOf("healthtag-allergies-section") !== -1, "Payload must contain .healthtag-allergies-section");
  assert.ok(downRes.payload.indexOf("HealthVibe") !== -1, "Payload must contain HealthVibe governance banner");
  assert.ok(downRes.payload.indexOf(reportRef) !== -1, "Payload must contain reportRef");
  assert.ok(downRes.payload.indexOf("download-provenance-watermark") !== -1, "Payload must contain provenance watermark");
  assert.ok(downRes.payload.indexOf(owningPatient.uid) !== -1, "Watermark must include patient UID");
});

// TEST 3: Assigned attending physician open and download
runTest("3. Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openRes = backend.openReport(reportRef, assignedDoctor);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.actorRole, "doctor");
  assert.strictEqual(openRes.access.code, "ASSIGNED_DOCTOR_ACCESS");

  var downRes = backend.downloadReport(reportRef, assignedDoctor, { format: 'html' });
  assert.strictEqual(downRes.success, true);
  assert.ok(downRes.payload.indexOf(assignedDoctor.uid) !== -1, "Watermark must record doctor UID");
});

// TEST 4: Care team physician access
runTest("4. Care team physician in careTeamDoctorIds can access and download report (200 ASSIGNED_DOCTOR_ACCESS)", function() {
  var openRes = backend.openReport(reportRef, careTeamDoctor);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.allowed, true);
  assert.strictEqual(openRes.access.actorRole, "doctor");
  assert.strictEqual(openRes.access.code, "ASSIGNED_DOCTOR_ACCESS");

  var downRes = backend.downloadReport(reportRef, careTeamDoctor, { format: 'json' });
  assert.strictEqual(downRes.success, true);
  var jsonPayload = JSON.parse(downRes.payload);
  assert.strictEqual(jsonPayload.id, reportId);
  assert.strictEqual(jsonPayload.healthTagAllergies.totalAllergies, 2);
});

// TEST 5: Stranger patient blocked (403)
runTest("5. Third-party stranger patient is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_CROSS_PATIENT_ACCESS)", function() {
  var blockedOpen = false;
  try {
    backend.openReport(reportRef, strangerPatient);
  } catch (err) {
    blockedOpen = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(blockedOpen, true, "Stranger patient must be blocked from opening report");

  var blockedDown = false;
  try {
    backend.downloadReport(reportRef, strangerPatient, { format: 'html' });
  } catch (err2) {
    blockedDown = true;
    assert.strictEqual(err2.statusCode, 403);
    assert.strictEqual(err2.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(blockedDown, true, "Stranger patient must be blocked from downloading report");
});

// TEST 6: Unassigned doctor blocked (403)
runTest("6. Unassigned doctor without clinical relationship is strictly blocked with 403 ACCESS_DENIED (FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)", function() {
  var blockedOpen = false;
  try {
    backend.openReport(reportRef, unassignedDoctor);
  } catch (err) {
    blockedOpen = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.strictEqual(blockedOpen, true, "Unassigned doctor must be blocked from opening report");

  var blockedDown = false;
  try {
    backend.downloadReport(reportRef, unassignedDoctor, { format: 'html' });
  } catch (err2) {
    blockedDown = true;
    assert.strictEqual(err2.statusCode, 403);
    assert.strictEqual(err2.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.strictEqual(blockedDown, true, "Unassigned doctor must be blocked from downloading report");
});

// TEST 7: Unauthenticated request rejected (401)
runTest("7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED", function() {
  var blockedOpen = false;
  try {
    backend.openReport(reportRef, null);
  } catch (err) {
    blockedOpen = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert.strictEqual(blockedOpen, true, "Null auth must be rejected with 401");

  var blockedDown = false;
  try {
    backend.downloadReport(reportRef, {}, { format: 'html' });
  } catch (err2) {
    blockedDown = true;
    assert.strictEqual(err2.statusCode, 401);
    assert.strictEqual(err2.code, "AUTHENTICATION_REQUIRED");
  }
  assert.strictEqual(blockedDown, true, "Empty auth must be rejected with 401");
});

// TEST 8: getPatientHealthTagAllergies access enforcement
runTest("8. getPatientHealthTagAllergies strictly enforces access control (owning patient & assigned doctor allowed, stranger & unassigned doctor blocked)", function() {
  // Owning patient allowed
  var patRes = backend.getPatientHealthTagAllergies(owningPatient.uid, owningPatient);
  assert.strictEqual(patRes.success, true);
  assert.strictEqual(patRes.totalAllergies, 2);

  // Assigned doctor allowed
  var docRes = backend.getPatientHealthTagAllergies(owningPatient.uid, assignedDoctor);
  assert.strictEqual(docRes.success, true);
  assert.strictEqual(docRes.totalAllergies, 2);

  // Stranger patient blocked
  var strangerBlocked = false;
  try {
    backend.getPatientHealthTagAllergies(owningPatient.uid, strangerPatient);
  } catch (err) {
    strangerBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(strangerBlocked, true);

  // Unassigned doctor blocked
  var unassignedBlocked = false;
  try {
    backend.getPatientHealthTagAllergies(owningPatient.uid, unassignedDoctor);
  } catch (err2) {
    unassignedBlocked = true;
    assert.strictEqual(err2.statusCode, 403);
    assert.strictEqual(err2.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
  }
  assert.strictEqual(unassignedBlocked, true);
});

// TEST 9: savePatientHealthTagAllergies access enforcement
runTest("9. savePatientHealthTagAllergies strictly enforces access control (owning patient allowed to save, stranger patient blocked with 403)", function() {
  var updatedAllergies = [
    {
      allergenName: "Latex (اللاتكس)",
      category: "environmental",
      severity: "moderate",
      reaction: "Contact dermatitis and localized erythema",
      contraindications: "Latex gloves, surgical catheters",
      diagnosedDate: "2026-03-01",
      verifiedBy: assignedDoctor.name,
      doctorLicense: assignedDoctor.licenseNumber
    }
  ];

  // Owning patient allowed to save
  var saveRes = backend.savePatientHealthTagAllergies(owningPatient.uid, updatedAllergies, owningPatient);
  assert.strictEqual(saveRes.success, true);
  assert.strictEqual(saveRes.totalAllergies, 1);

  // Stranger patient blocked from saving
  var strangerBlocked = false;
  try {
    backend.savePatientHealthTagAllergies(owningPatient.uid, updatedAllergies, strangerPatient);
  } catch (err) {
    strangerBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(strangerBlocked, true);
});

// TEST 10: Technical support role PHI shielding
runTest("10. Technical support role triggers PHI shielding in API and UI rendering (data-support-redacted='true', [REDACTED - TECHNICAL SUPPORT])", function() {
  var supRes = backend.openReport(reportRef, supportUser);
  assert.strictEqual(supRes.success, true);
  assert.strictEqual(supRes.access.isRedacted, true);
  assert.strictEqual(supRes.access.actorRole, "support");

  var supAllergiesRes = backend.getPatientHealthTagAllergies(owningPatient.uid, supportUser);
  assert.strictEqual(supAllergiesRes.success, true);
  assert.strictEqual(supAllergiesRes.patientId, "[REDACTED]");
  assert.strictEqual(supAllergiesRes.allergiesData.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supAllergiesRes.allergiesData.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supAllergiesRes.allergies[0].reaction, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supAllergiesRes.allergies[0].contraindications, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supAllergiesRes.allergies[0].doctorLicense, "[REDACTED - TECHNICAL SUPPORT]");

  // UI rendering with support redaction
  var renderedHtml = reportsUI.renderHealthTagAllergiesSection(supAllergiesRes.allergiesData, { isSupport: true });
  assert.ok(renderedHtml.indexOf("healthtag-support-shielded") !== -1, "UI must have .healthtag-support-shielded");
  assert.ok(renderedHtml.indexOf('data-support-redacted="true"') !== -1, "UI must have data-support-redacted='true'");
  assert.ok(renderedHtml.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "UI must render redaction markers");
});

// TEST 11: Security audit trail access and download grant events
runTest("11. Security audit trail records access and download grant events (HEALTHTAG_REPORT_ACCESS_GRANTED, HEALTHTAG_REPORT_DOWNLOAD_GRANTED)", function() {
  // Ensure access and download are performed with assigned doctor
  backend.openReport(reportRef, assignedDoctor);
  backend.downloadReport(reportRef, assignedDoctor, { format: 'html' });

  var logs = backend._getAuditLogs();
  var actions = logs.map(function(ev) { return ev.action || ev.eventType; });

  assert.ok(actions.indexOf("HEALTHTAG_REPORT_ACCESS_GRANTED") !== -1, "Audit log must contain HEALTHTAG_REPORT_ACCESS_GRANTED");
  assert.ok(actions.indexOf("HEALTHTAG_REPORT_DOWNLOAD_GRANTED") !== -1, "Audit log must contain HEALTHTAG_REPORT_DOWNLOAD_GRANTED");
});

// TEST 12: Security audit trail denial events
runTest("12. Security audit trail records denial events (HEALTHTAG_REPORT_ACCESS_DENIED, HEALTHTAG_REPORT_DOWNLOAD_DENIED, HEALTHTAG_ALLERGIES_ACCESS_DENIED)", function() {
  try { backend.openReport(reportRef, strangerPatient); } catch (e) {}
  try { backend.downloadReport(reportRef, strangerPatient, { format: 'html' }); } catch (e) {}
  try { backend.getPatientHealthTagAllergies(owningPatient.uid, strangerPatient); } catch (e) {}

  var logs = backend._getAuditLogs();
  var actions = logs.map(function(ev) { return ev.action || ev.eventType; });

  assert.ok(actions.indexOf("HEALTHTAG_REPORT_ACCESS_DENIED") !== -1, "Audit log must contain HEALTHTAG_REPORT_ACCESS_DENIED");
  assert.ok(actions.indexOf("HEALTHTAG_REPORT_DOWNLOAD_DENIED") !== -1, "Audit log must contain HEALTHTAG_REPORT_DOWNLOAD_DENIED");
  assert.ok(actions.indexOf("HEALTHTAG_ALLERGIES_ACCESS_DENIED") !== -1, "Audit log must contain HEALTHTAG_ALLERGIES_ACCESS_DENIED");
});

// TEST 13: Cryptographic checksum validation detects tampered reports
runTest("13. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)", function() {
  var rep = backend.findReport(reportRef);
  var originalMrn = rep.patientMrn;
  rep.patientMrn = "MRN-TAMPERED-HTAG-99";

  var tamperBlocked = false;
  try {
    backend.openReport(reportRef, assignedDoctor);
  } catch (err) {
    tamperBlocked = true;
    assert.strictEqual(err.statusCode, 422);
    assert.strictEqual(err.code, "REPORT_INTEGRITY_COMPROMISED");
  }
  assert.strictEqual(tamperBlocked, true, "Tampered report must be blocked with 422 REPORT_INTEGRITY_COMPROMISED");

  // Restore original MRN
  rep.patientMrn = originalMrn;
});

// TEST 14: saveReportToFile rejects unauthorized callers
runTest("14. saveReportToFile strictly rejects unauthorized callers and enforces doctor/patient exclusivity", function() {
  var repRecord = backend.findReport(reportRef);
  var tempOut = path.join(__dirname, "temp_htag_sec_out");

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

  // Assigned doctor allowed to save
  var saveRes = backend.saveReportToFile(repRecord, tempOut, assignedDoctor);
  assert.strictEqual(saveRes.success, true);
  assert.ok(fs.existsSync(saveRes.htmlFilePath));
  assert.ok(fs.existsSync(saveRes.jsonFilePath));

  // Clean up test files
  try {
    if (fs.existsSync(saveRes.htmlFilePath)) fs.unlinkSync(saveRes.htmlFilePath);
    if (fs.existsSync(saveRes.jsonFilePath)) fs.unlinkSync(saveRes.jsonFilePath);
    if (fs.existsSync(tempOut)) fs.rmdirSync(tempOut);
  } catch (e) {
    // ignore cleanup errors
  }
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
