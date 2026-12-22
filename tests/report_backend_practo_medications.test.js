/**
 * Practo Ray™ Chronic Medications & Inhalers Ledger — Backend Generation Tests
 * Benchmark: Practo (Practo Ray E-Prescription & Chronic Care Standard)
 * Priority: P1 - Highest Priority MVP | Backend / Security | Backend Generation & Linking
 * 
 * Verifies:
 * 1. PRAC-BE-01: Backend service exports buildPractoMedicationsReportData, buildBackendPractoMedicationsSection, getPatientPractoMedications, and savePatientPractoMedications
 * 2. PRAC-BE-02: generateReport constructs structured practoMedications object with active meds, inhalers breakdown, dosages, instructions, and adherence ratings
 * 3. PRAC-BE-03: Persists complete report with practoMedications in 'reports' database table indexed by ID and Ref
 * 4. PRAC-BE-04: Atomically links practoMedicationsSnapshot into 'patient_history' database table
 * 5. PRAC-BE-05: Verifies bidirectional cross-referencing between reports table and patient_history table
 * 6. PRAC-BE-06: Compiles standalone documentHtml containing Practo Ray medications section with cards, table, and safety notice
 * 7. PRAC-BE-07: getPatientPractoMedications retrieves active chronic medications ledger for patient with valid authorization
 * 8. PRAC-BE-08: savePatientPractoMedications enables patient to record and update their chronic medications and inhalers list
 * 9. PRAC-BE-09: Strictly rejects unauthorized stranger patient with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
 * 10. PRAC-BE-10: Strictly rejects unauthenticated request with 401 AUTHENTICATION_REQUIRED
 * 11. PRAC-BE-11: getPatientPractoMedications shields PHI for technical support role ([REDACTED - TECHNICAL SUPPORT])
 * 12. PRAC-BE-12: Security audit trail records generation, linking, querying, and saving events
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var backend = require("../backend/report-generation-service.js");

var sampleDoctor = {
  uid: "doc_tariq_prac_8841",
  role: "doctor",
  name: "Dr. Tariq Al-Ghamdi, MD, FCCP",
  licenseNumber: "SCFHS-771249",
  specialty: "Consultant Pulmonology & Preventive Care",
  clinic: "King Fahad Pulmonary Center of Excellence"
};

var samplePatient = {
  uid: "pat_practo_sec_01",
  role: "patient",
  patientId: "pat_practo_sec_01",
  name: "Nadia Abdulaziz Al-Mansour",
  mrn: "MRN-PRAC-88421"
};

var strangerPatient = {
  uid: "pat_stranger_99",
  role: "patient",
  patientId: "pat_stranger_99",
  name: "Stranger Patient",
  mrn: "MRN-STRANGER-99"
};

var supportUser = {
  uid: "sup_tech_practo_55",
  role: "support",
  isSupport: true,
  name: "Customer Support Specialist"
};

var sampleCase = {
  id: "case_practo_be_01",
  patientId: "pat_practo_sec_01",
  patientName: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-PRAC-88421",
  nationalId: "1098765432",
  assignedDoctorId: "doc_tariq_prac_8841",
  careTeamDoctorIds: ["doc_sarah_prac_8842"],
  encounterDate: "2026-10-31T09:30:00.000Z",
  triageRisk: {
    riskLevel: "low",
    criticalTriggers: []
  },
  aiDifferential: [
    {
      condition: "Moderate Bronchial Asthma with Dynamic Airway Hyperreactivity",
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
  },
  medications: [
    {
      id: "med_1",
      brandName: "Symbicort Turbuhaler",
      genericName: "Budesonide / Formoterol Fumarate (160/4.5 mcg)",
      category: "controller",
      dosage: "160 / 4.5 mcg",
      strength: "160/4.5 mcg per actuation",
      schedule: "Twice daily (Morning & Evening)",
      frequency: "2 puffs twice daily",
      route: "Oral Inhalation",
      adherenceRate: 96,
      adherenceStatus: "high",
      prescribingDoctor: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "SCFHS-771249",
      startDate: "2026-01-15",
      nextRefillDate: "2026-11-15",
      refillStatus: "Active • 2 Refills Remaining",
      instructions: "Inhale deeply and forcefully; rinse mouth thoroughly with water and spit out after use.",
      isInhaler: true,
      isChronic: true
    },
    {
      id: "med_2",
      brandName: "Ventolin Evohaler",
      genericName: "Salbutamol Sulfate (100 mcg)",
      category: "rescue",
      dosage: "100 mcg",
      strength: "100 mcg per actuation",
      schedule: "As needed (PRN) for acute shortness of breath",
      frequency: "1-2 puffs PRN (Max 8 puffs/day)",
      route: "Oral Inhalation",
      adherenceRate: 92,
      adherenceStatus: "high",
      prescribingDoctor: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "SCFHS-771249",
      startDate: "2026-01-15",
      nextRefillDate: "2026-12-01",
      refillStatus: "Active • Emergency Rescue",
      instructions: "Use spacer if needed; allow 1 minute between successive puffs.",
      isInhaler: true,
      isChronic: true
    },
    {
      id: "med_3",
      brandName: "Singulair",
      genericName: "Montelukast Sodium (10 mg)",
      category: "oral",
      dosage: "10 mg",
      strength: "10 mg film-coated tablet",
      schedule: "Once daily at bedtime",
      frequency: "1 tablet every evening",
      route: "Oral",
      adherenceRate: 94,
      adherenceStatus: "high",
      prescribingDoctor: "Dr. Sarah Al-Mansour, MD",
      doctorLicense: "SCFHS-882190",
      startDate: "2026-03-10",
      nextRefillDate: "2026-11-20",
      refillStatus: "Active • Refill Due Soon",
      instructions: "Take with or without evening meal; do not crush or chew.",
      isInhaler: false,
      isChronic: true
    }
  ]
};

console.log("\n===============================================================================");
console.log(" Practo Ray™ Chronic Medications — Backend Generation Tests (12 Tests) ");
console.log("===============================================================================\n");

var testsPassed = 0;
var totalTests = 0;

function runTest(id, name, category, fn) {
  totalTests++;
  try {
    fn();
    console.log("  [PASS] " + id + ": " + name + " (" + category + ")");
    testsPassed++;
  } catch (err) {
    console.error("  [FAIL] " + id + ": " + name + "\n    " + err.message);
  }
}

// Reset stores before running tests
if (typeof backend.resetStores === "function") {
  backend.resetStores();
}

// PRAC-BE-01: Exports Verification
runTest("PRAC-BE-01", "Backend service exports buildPractoMedicationsReportData, buildBackendPractoMedicationsSection, getPatientPractoMedications, and savePatientPractoMedications", "Exports Verification", function() {
  assert.strictEqual(typeof backend.buildPractoMedicationsReportData, "function");
  assert.strictEqual(typeof backend.buildBackendPractoMedicationsSection, "function");
  assert.strictEqual(typeof backend.getPatientPractoMedications, "function");
  assert.strictEqual(typeof backend.savePatientPractoMedications, "function");
});

// PRAC-BE-02: Structured Data Construction
var genResult = null;
runTest("PRAC-BE-02", "generateReport constructs structured practoMedications object with active meds, inhalers breakdown, dosages, instructions, and adherence ratings", "Structured Data Construction", function() {
  genResult = backend.generateReport(sampleCase, sampleDoctor, { isEn: true, language: "en" });
  assert.strictEqual(genResult.success, true);
  var rep = genResult.report;
  assert.ok(rep.practoMedications, "Report must contain practoMedications object");
  assert.strictEqual(rep.practoMedications.totalMeds, 3);
  assert.strictEqual(rep.practoMedications.inhalersCount, 2);
  assert.strictEqual(rep.practoMedications.controllersCount, 1);
  assert.strictEqual(rep.practoMedications.rescueCount, 1);
  assert.strictEqual(rep.practoMedications.oralCount, 1);
  assert.strictEqual(rep.practoMedications.avgAdherence, 94);
  assert.strictEqual(rep.practoMedications.medications.length, 3);
  assert.strictEqual(rep.practoMedications.medications[0].brandName, "Symbicort Turbuhaler");
  assert.strictEqual(rep.practoMedications.medications[0].dosage, "160 / 4.5 mcg");
});

// PRAC-BE-03: Reports Table Persistence
runTest("PRAC-BE-03", "Persists complete report with practoMedications in 'reports' database table indexed by ID and Ref", "Reports Table Persistence", function() {
  var repRef = genResult.report.reportRef;
  var repId = genResult.report.id;
  var repFromRef = backend.findReport(repRef);
  var repFromId = backend.findReport(repId);
  assert.ok(repFromRef, "Report must be retrievable by reportRef");
  assert.ok(repFromId, "Report must be retrievable by reportId");
  assert.strictEqual(repFromRef.id, repFromId.id);
  assert.ok(repFromRef.practoMedications, "Persisted report must include practoMedications");
  assert.strictEqual(repFromRef.practoMedications.totalMeds, 3);
});

// PRAC-BE-04: Patient History Linking
runTest("PRAC-BE-04", "Atomically links practoMedicationsSnapshot into 'patient_history' database table", "Patient History Linking", function() {
  var histEntry = genResult.historyEntry;
  assert.ok(histEntry, "generateReport must return historyEntry");
  assert.ok(histEntry.practoMedicationsSnapshot, "historyEntry must contain practoMedicationsSnapshot");
  assert.strictEqual(histEntry.practoMedicationsSnapshot.totalMeds, 3);
  assert.strictEqual(histEntry.practoMedicationsSnapshot.inhalersCount, 2);
  assert.strictEqual(histEntry.practoMedicationsSnapshot.avgAdherence, 94);
  assert.ok(histEntry.practoMedicationsSnapshot.governanceBadge.indexOf("Practo Ray") !== -1);
});

// PRAC-BE-05: Bidirectional Linking
runTest("PRAC-BE-05", "Verifies bidirectional cross-referencing between reports table and patient_history table", "Bidirectional Linking", function() {
  var rep = genResult.report;
  var hist = genResult.historyEntry;
  assert.strictEqual(rep.linkedHistoryId, hist.id);
  assert.strictEqual(hist.linkedReportId, rep.id);
  assert.strictEqual(hist.reportRef, rep.reportRef);
});

// PRAC-BE-06: Standalone HTML Compilation
runTest("PRAC-BE-06", "Compiles standalone documentHtml containing Practo Ray medications section with cards, table, and safety notice", "Standalone HTML Compilation", function() {
  var html = genResult.report.documentHtml;
  assert.ok(html.indexOf("practo-medications-section") !== -1, "HTML must contain .practo-medications-section");
  assert.ok(html.indexOf("practo-governance-banner") !== -1, "HTML must contain governance banner");
  assert.ok(html.indexOf("Practo Ray") !== -1, "HTML must contain Practo Ray brand title");
  assert.ok(html.indexOf("Symbicort Turbuhaler") !== -1, "HTML must render Symbicort card");
  assert.ok(html.indexOf("Ventolin Evohaler") !== -1, "HTML must render Ventolin card");
  assert.ok(html.indexOf("Singulair") !== -1, "HTML must render Singulair card");
});

// PRAC-BE-07: Trend Query API
runTest("PRAC-BE-07", "getPatientPractoMedications retrieves active chronic medications ledger for patient with valid authorization", "Query API", function() {
  var res = backend.getPatientPractoMedications("pat_practo_sec_01", samplePatient);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.patientId, "pat_practo_sec_01");
  assert.strictEqual(res.totalMeds, 3);
  assert.strictEqual(res.inhalersCount, 2);
  assert.strictEqual(res.avgAdherence, 94);
  assert.ok(Array.isArray(res.medications));
  assert.strictEqual(res.medications.length, 3);
});

// PRAC-BE-08: Save Patient Medications API
runTest("PRAC-BE-08", "savePatientPractoMedications enables patient to record and update their chronic medications and inhalers list", "Medication Recording & Update", function() {
  var updatedMeds = [
    {
      id: "med_up_1",
      brandName: "Foster Nexthaler",
      genericName: "Beclometasone / Formoterol",
      category: "controller",
      dosage: "200 / 6 mcg",
      schedule: "Twice daily",
      frequency: "2 puffs morning and evening",
      route: "Oral Inhalation",
      adherenceRate: 98,
      isChronic: true,
      isInhaler: true
    },
    {
      id: "med_up_2",
      brandName: "Ventolin Evohaler",
      genericName: "Salbutamol Sulfate",
      category: "rescue",
      dosage: "100 mcg",
      schedule: "PRN",
      frequency: "1-2 puffs as needed",
      route: "Oral Inhalation",
      adherenceRate: 90,
      isChronic: true,
      isInhaler: true
    }
  ];

  var saveRes = backend.savePatientPractoMedications("pat_practo_sec_01", updatedMeds, samplePatient);
  assert.strictEqual(saveRes.success, true);
  assert.strictEqual(saveRes.totalMeds, 2);

  // Verify query returns updated records
  var queryRes = backend.getPatientPractoMedications("pat_practo_sec_01", samplePatient);
  assert.strictEqual(queryRes.totalMeds, 2);
  assert.strictEqual(queryRes.medications[0].brandName, "Foster Nexthaler");
});

// PRAC-BE-09: Cross-Patient Security Boundary
runTest("PRAC-BE-09", "Strictly rejects unauthorized stranger patient with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", "Security Boundary", function() {
  assert.throws(function() {
    backend.getPatientPractoMedications("pat_practo_sec_01", strangerPatient);
  }, function(err) {
    return err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS" && err.statusCode === 403;
  });

  assert.throws(function() {
    backend.savePatientPractoMedications("pat_practo_sec_01", [], strangerPatient);
  }, function(err) {
    return err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS" && err.statusCode === 403;
  });
});

// PRAC-BE-10: Authentication Check
runTest("PRAC-BE-10", "Strictly rejects unauthenticated request with 401 AUTHENTICATION_REQUIRED", "Authentication Check", function() {
  assert.throws(function() {
    backend.getPatientPractoMedications("pat_practo_sec_01", null);
  }, function(err) {
    return err.code === "AUTHENTICATION_REQUIRED" && err.statusCode === 401;
  });

  assert.throws(function() {
    backend.savePatientPractoMedications("pat_practo_sec_01", [], null);
  }, function(err) {
    return err.code === "AUTHENTICATION_REQUIRED" && err.statusCode === 401;
  });
});

// PRAC-BE-11: Technical Support PHI Shielding
runTest("PRAC-BE-11", "getPatientPractoMedications shields PHI for technical support role ([REDACTED - TECHNICAL SUPPORT])", "PHI Shielding", function() {
  var supRes = backend.getPatientPractoMedications("pat_practo_sec_01", supportUser);
  assert.strictEqual(supRes.success, true);
  assert.strictEqual(supRes.patientId, "[REDACTED]");
  assert.strictEqual(supRes.security.isSupport, true);
  assert.strictEqual(supRes.medicationsData.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supRes.medicationsData.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
});

// PRAC-BE-12: Security Audit Trail
runTest("PRAC-BE-12", "Security audit trail records generation, linking, querying, and saving events", "Audit Trail", function() {
  var logs = backend._getAuditLogs();
  var actions = logs.map(function(l) { return l.action || l.eventType; });

  assert.ok(actions.indexOf("PRACTO_MEDICATIONS_GENERATED") !== -1, "Must log PRACTO_MEDICATIONS_GENERATED");
  assert.ok(actions.indexOf("PRACTO_MEDICATIONS_LINKED_TO_PATIENT_HISTORY") !== -1, "Must log PRACTO_MEDICATIONS_LINKED_TO_PATIENT_HISTORY");
  assert.ok(actions.indexOf("PRACTO_MEDICATIONS_SAVED") !== -1, "Must log PRACTO_MEDICATIONS_SAVED");
  assert.ok(actions.indexOf("PRACTO_MEDICATIONS_QUERIED") !== -1 || actions.indexOf("PRACTO_SUPPORT_PHI_REDACTED_ACCESS") !== -1, "Must log query event");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
