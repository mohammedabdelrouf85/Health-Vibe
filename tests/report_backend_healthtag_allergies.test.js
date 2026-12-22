/**
 * HealthTag™ Allergies Alert (Drug & Food) — Backend Generation Tests
 * Benchmark: HealthTag (Automated Clinical Allergy Ledger & Black-Box Safety Alert Standard)
 * Priority: P1 - Highest Priority MVP | Backend / Security | Backend Generation & Linking
 * 
 * Verifies:
 * 1. HTAG-BE-01: Backend service exports buildHealthTagAllergiesReportData, buildBackendHealthTagAllergiesSection, getPatientHealthTagAllergies, and savePatientHealthTagAllergies
 * 2. HTAG-BE-02: generateReport constructs structured healthTagAllergies object with allergen details, contraindications, and anaphylaxis flags
 * 3. HTAG-BE-03: Persists complete report with healthTagAllergies in 'reports' database table indexed by ID and Ref
 * 4. HTAG-BE-04: Atomically links healthTagAllergiesSnapshot into 'patient_history' database table with clinical metrics
 * 5. HTAG-BE-05: Verifies bidirectional cross-referencing between 'reports' table and 'patient_history' table
 * 6. HTAG-BE-06: Compiles standalone documentHtml containing HealthTag Allergies alert section with Black Box warning and allergen cards
 * 7. HTAG-BE-07: getPatientHealthTagAllergies retrieves active allergies list for authorized patient or doctor
 * 8. HTAG-BE-08: savePatientHealthTagAllergies enables recording/updating allergies list in _patientAllergiesTable
 * 9. HTAG-BE-09: Rejects unauthorized cross-patient access attempt with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
 * 10. HTAG-BE-10: Rejects unauthenticated allergy query/save attempts with 401 AUTHENTICATION_REQUIRED
 * 11. HTAG-BE-11: Redacts sensitive PHI / clinical notes when accessed under technical support role ([REDACTED - TECHNICAL SUPPORT])
 * 12. HTAG-BE-12: Comprehensive security audit trail records generation, linking, querying, and saving events
 */

var assert = require("assert");
var backendService = require("../backend/report-generation-service.js");

var sampleDoctor = {
  uid: "doc_htag_sarah_9941",
  role: "doctor",
  name: "Dr. Sarah Al-Mansoor, MD, FCCP",
  licenseNumber: "SCFHS-882194",
  specialty: "Consultant Pulmonology & Allergy Care",
  clinic: "King Faisal Specialist Hospital & Research Centre"
};

var samplePatient = {
  uid: "patient_htag_khalid_001",
  role: "patient",
  name: "Khalid Al-Mansoor",
  mrn: "MRN-HTAG-7712",
  nationalId: "1098234512"
};

var supportUser = {
  uid: "usr_support_htag_01",
  role: "support",
  name: "Platform Support Specialist",
  isSupport: true
};

var testsPassed = 0;
var totalTests = 0;

function runTest(testId, description, fn) {
  totalTests++;
  try {
    fn();
    testsPassed++;
    console.log("  [PASS] " + testId + ": " + description);
  } catch (err) {
    console.error("  [FAIL] " + testId + ": " + description);
    console.error("    Error: " + err.message);
    if (err.stack) {
      console.error(err.stack);
    }
  }
}

console.log("\n===============================================================================");
console.log(" HealthTag Allergies Alert Ledger — Backend Generation Test Suite");
console.log(" Benchmark: HealthTag | Priority: P1 MVP Backend / Security | Node v8.11.1 ES5");
console.log("===============================================================================\n");

// HTAG-BE-01: Module exports
runTest("HTAG-BE-01", "Backend service exports HealthTag allergies data builders and mutation APIs", function() {
  assert.strictEqual(typeof backendService.buildHealthTagAllergiesReportData, "function", "Must export buildHealthTagAllergiesReportData");
  assert.strictEqual(typeof backendService.buildBackendHealthTagAllergiesSection, "function", "Must export buildBackendHealthTagAllergiesSection");
  assert.strictEqual(typeof backendService.getPatientHealthTagAllergies, "function", "Must export getPatientHealthTagAllergies");
  assert.strictEqual(typeof backendService.savePatientHealthTagAllergies, "function", "Must export savePatientHealthTagAllergies");
});

// Setup common report generation for subsequent tests
backendService.resetStores();

var commonCaseData = {
  id: "case_htag_mvp_101",
  patientId: samplePatient.uid,
  patientName: samplePatient.name,
  patientMrn: samplePatient.mrn,
  nationalId: samplePatient.nationalId,
  doctorId: sampleDoctor.uid,
  doctorName: sampleDoctor.name,
  doctorLicense: sampleDoctor.licenseNumber,
  doctorSpecialty: sampleDoctor.specialty,
  allergies: [
    {
      allergenName: "Penicillin V (بنسلين)",
      category: "drug",
      severity: "severe",
      reaction: "Anaphylaxis, Angioedema, Bronchospasm",
      contraindications: "All Beta-lactams, Amoxicillin, Cephalosporins (1st Gen)",
      isAnaphylaxisRisk: true
    },
    {
      allergenName: "Aspirin (أسبرين)",
      category: "drug",
      severity: "moderate",
      reaction: "Severe Urticaria, Facial swelling",
      contraindications: "NSAIDs, Ibuprofen, Naproxen",
      isAnaphylaxisRisk: false
    }
  ]
};

var genResult = backendService.generateReport(commonCaseData, sampleDoctor);

// HTAG-BE-02: Structured allergies object generation
runTest("HTAG-BE-02", "generateReport constructs structured healthTagAllergies object with Penicillin/Aspirin", function() {
  assert.ok(genResult.success, "Report generation must succeed");
  assert.ok(genResult.report, "Must return reportRecord");
  assert.ok(genResult.report.healthTagAllergies, "Report must contain healthTagAllergies");

  var allergiesData = genResult.report.healthTagAllergies;
  assert.strictEqual(allergiesData.totalAllergies, 2, "Must identify exactly 2 allergies");
  assert.strictEqual(allergiesData.drugCount, 2, "Both must be drug category");
  assert.strictEqual(allergiesData.hasAnaphylaxisRisk, true, "Must flag anaphylaxis risk due to Penicillin");
  assert.strictEqual(allergiesData.isNkda, false, "Must not be NKDA");
  assert.strictEqual(allergiesData.allergies[0].allergenName, "Penicillin V (بنسلين)", "Allergen 1 must be Penicillin");
  assert.strictEqual(allergiesData.allergies[0].severity.level, "severe", "Penicillin severity must be severe");
  assert.strictEqual(allergiesData.allergies[1].allergenName, "Aspirin (أسبرين)", "Allergen 2 must be Aspirin");
});

// HTAG-BE-03: Persistence in reports table
runTest("HTAG-BE-03", "Persists complete report with healthTagAllergies in 'reports' database table indexed by ID and Ref", function() {
  var repRef = genResult.report.reportRef;
  var repId = genResult.report.id;
  var repFromRef = backendService.findReport(repRef);
  var repFromId = backendService.findReport(repId);

  assert.ok(repFromRef, "Report must be retrievable by reportRef");
  assert.ok(repFromId, "Report must be retrievable by reportId");
  assert.strictEqual(repFromRef.id, repFromId.id, "Report IDs must match");
  assert.ok(repFromRef.healthTagAllergies, "Stored report must have healthTagAllergies");
  assert.strictEqual(repFromRef.healthTagAllergies.totalAllergies, 2, "Must contain 2 allergies");
  assert.strictEqual(repFromRef.healthTagAllergies.hasAnaphylaxisRisk, true, "Penicillin allergy carries anaphylaxis risk");
});

// HTAG-BE-04: Atomic link into patient_history table
runTest("HTAG-BE-04", "Atomically links healthTagAllergiesSnapshot into 'patient_history' database table", function() {
  var histEntry = genResult.historyEntry;
  assert.ok(histEntry, "generateReport must return historyEntry");
  assert.ok(histEntry.healthTagAllergiesSnapshot, "History entry must have healthTagAllergiesSnapshot");

  var snapshot = histEntry.healthTagAllergiesSnapshot;
  assert.strictEqual(snapshot.totalAllergies, 2, "Snapshot must contain totalAllergies = 2");
  assert.strictEqual(snapshot.drugCount, 2, "Snapshot must contain drugCount = 2");
  assert.strictEqual(snapshot.hasAnaphylaxisRisk, true, "Snapshot must have hasAnaphylaxisRisk = true");
  assert.strictEqual(snapshot.isNkda, false, "Snapshot must have isNkda = false");
  assert.ok(snapshot.governanceBadge.indexOf("HealthTag") !== -1, "Snapshot must contain HealthTag governance badge");
});

// HTAG-BE-05: Bidirectional cross-referencing between tables
runTest("HTAG-BE-05", "Verifies bidirectional cross-referencing between 'reports' and 'patient_history'", function() {
  var rep = genResult.report;
  var hist = genResult.historyEntry;
  assert.strictEqual(rep.linkedHistoryId, hist.id, "Report must link to History entry ID");
  assert.strictEqual(hist.linkedReportId, rep.id, "History entry must link to Report ID");
  assert.strictEqual(hist.reportRef, rep.reportRef, "History reportRef must match Report reportRef");
  assert.strictEqual(hist.healthTagAllergiesSnapshot.totalAllergies, rep.healthTagAllergies.totalAllergies, "Allergy counts must match");
});

// HTAG-BE-06: Compiles standalone documentHtml with allergies alert section
runTest("HTAG-BE-06", "Compiles standalone documentHtml containing HealthTag Allergies alert section", function() {
  var html = genResult.report.documentHtml;
  assert.ok(html && html.length > 1000, "Must compile full HTML document");

  assert.ok(html.indexOf("healthtag-allergies-section") !== -1, "HTML must include healthtag-allergies-section");
  assert.ok(html.indexOf("healthtag-allergy-governance-banner") !== -1, "HTML must include governance banner");
  assert.ok(html.indexOf("healthtag-allergy-card") !== -1, "HTML must include allergy cards");
  assert.ok(html.indexOf("healthtag-contraindication-box") !== -1, "HTML must include contraindications box");
  assert.ok(html.indexOf("healthtag-safety-notice") !== -1, "HTML must include black-box clinical safety notice");
});

// HTAG-BE-07: Query active allergies list
runTest("HTAG-BE-07", "getPatientHealthTagAllergies retrieves active allergies list for authorized actor", function() {
  var resDoctor = backendService.getPatientHealthTagAllergies(samplePatient.uid, sampleDoctor);
  assert.ok(resDoctor.success, "Doctor query must succeed");
  assert.strictEqual(resDoctor.patientId, samplePatient.uid);
  assert.strictEqual(resDoctor.totalAllergies, 2, "Must return 2 active allergies");

  var resPatient = backendService.getPatientHealthTagAllergies(samplePatient.uid, samplePatient);
  assert.ok(resPatient.success, "Patient querying own allergies must succeed");
  assert.strictEqual(resPatient.totalAllergies, 2, "Counts must match doctor query");
});

// HTAG-BE-08: Save/update allergies list in _patientAllergiesTable
runTest("HTAG-BE-08", "savePatientHealthTagAllergies enables recording/updating allergies list", function() {
  var updatedList = [
    {
      allergenName: "Latex (اللاتكس)",
      category: "environmental",
      severity: "moderate",
      reaction: "Contact dermatitis, rash",
      contraindications: "Latex gloves, latex catheters"
    },
    {
      allergenName: "Peanuts (فول سوداني)",
      category: "food",
      severity: "severe",
      reaction: "Laryngeal edema, Dyspnea",
      contraindications: "All peanut products and traces",
      isAnaphylaxisRisk: true
    }
  ];

  var saveRes = backendService.savePatientHealthTagAllergies(samplePatient.uid, updatedList, sampleDoctor);
  assert.ok(saveRes.success, "Save operation must succeed");
  assert.strictEqual(saveRes.totalAllergies, 2, "Saved allergies count must equal 2");

  var queryRes = backendService.getPatientHealthTagAllergies(samplePatient.uid, sampleDoctor);
  assert.strictEqual(queryRes.allergies.length, 2, "Queried allergies must reflect newly saved list");
  assert.strictEqual(queryRes.allergies[0].allergenName, "Latex (اللاتكس)", "Allergen 1 must match");
  assert.strictEqual(queryRes.allergies[1].isAnaphylaxisRisk, true, "Allergen 2 must have anaphylaxis risk");
});

// HTAG-BE-09: Rejection of unauthorized cross-patient access (403)
runTest("HTAG-BE-09", "Rejects unauthorized cross-patient access attempt with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function() {
  var maliciousPatientAuth = {
    uid: "patient_intruder_999",
    role: "patient"
  };

  var blocked = false;
  try {
    backendService.getPatientHealthTagAllergies(samplePatient.uid, maliciousPatientAuth);
  } catch (err) {
    blocked = true;
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Error code must be FORBIDDEN_CROSS_PATIENT_ACCESS");
    assert.strictEqual(err.statusCode, 403, "Status code must be 403");
  }
  assert.ok(blocked, "Cross-patient query must be rejected");

  var saveBlocked = false;
  try {
    backendService.savePatientHealthTagAllergies(samplePatient.uid, [], maliciousPatientAuth);
  } catch (err2) {
    saveBlocked = true;
    assert.strictEqual(err2.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Save error code must be FORBIDDEN_CROSS_PATIENT_ACCESS");
    assert.strictEqual(err2.statusCode, 403, "Status code must be 403");
  }
  assert.ok(saveBlocked, "Cross-patient save must be rejected");
});

// HTAG-BE-10: Rejection of unauthenticated requests (401)
runTest("HTAG-BE-10", "Rejects unauthenticated allergy query/save attempts with 401 AUTHENTICATION_REQUIRED", function() {
  var unauthBlocked = false;
  try {
    backendService.getPatientHealthTagAllergies(samplePatient.uid, null);
  } catch (err) {
    unauthBlocked = true;
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED", "Error code must be AUTHENTICATION_REQUIRED");
    assert.strictEqual(err.statusCode, 401, "Status code must be 401");
  }
  assert.ok(unauthBlocked, "Unauthenticated query must be rejected");

  var unauthSaveBlocked = false;
  try {
    backendService.savePatientHealthTagAllergies(samplePatient.uid, [], {});
  } catch (err2) {
    unauthSaveBlocked = true;
    assert.strictEqual(err2.code, "AUTHENTICATION_REQUIRED", "Error code must be AUTHENTICATION_REQUIRED");
    assert.strictEqual(err2.statusCode, 401, "Status code must be 401");
  }
  assert.ok(unauthSaveBlocked, "Unauthenticated save must be rejected");
});

// HTAG-BE-11: PHI Redaction for Technical Support Role
runTest("HTAG-BE-11", "Redacts sensitive PHI / clinical notes when accessed under technical support role", function() {
  var resSupport = backendService.getPatientHealthTagAllergies(samplePatient.uid, supportUser);
  assert.strictEqual(resSupport.success, true, "Support query must succeed");
  assert.strictEqual(resSupport.patientId, "[REDACTED]", "Patient ID must be redacted");
  assert.strictEqual(resSupport.security.isSupport, true, "Must flag isSupport as true");
  assert.strictEqual(resSupport.allergiesData.patientName, "[REDACTED - TECHNICAL SUPPORT]", "Patient name must be redacted");
  assert.strictEqual(resSupport.allergiesData.patientMrn, "[REDACTED - TECHNICAL SUPPORT]", "Patient MRN must be redacted");
  assert.strictEqual(resSupport.isRedacted, true, "Must flag isRedacted as true");
});

// HTAG-BE-12: Security audit trail verification
runTest("HTAG-BE-12", "Comprehensive security audit trail records generation, linking, querying, and saving events", function() {
  var logs = backendService._getAuditLogs();
  var actions = logs.map(function(ev) { return ev.action || ev.eventType; });

  assert.ok(actions.indexOf("HEALTHTAG_ALLERGIES_GENERATED") !== -1, "Must log HEALTHTAG_ALLERGIES_GENERATED");
  assert.ok(actions.indexOf("HEALTHTAG_ALLERGIES_LINKED_TO_PATIENT_HISTORY") !== -1, "Must log HEALTHTAG_ALLERGIES_LINKED_TO_PATIENT_HISTORY");
  assert.ok(actions.indexOf("HEALTHTAG_ALLERGIES_SAVED") !== -1, "Must log HEALTHTAG_ALLERGIES_SAVED");
  assert.ok(actions.indexOf("HEALTHTAG_ALLERGIES_QUERIED") !== -1 || actions.indexOf("HEALTHTAG_SUPPORT_PHI_REDACTED_ACCESS") !== -1, "Must log query event");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
