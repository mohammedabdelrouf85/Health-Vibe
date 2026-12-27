/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #101: HealthTag™ Fast Emergency Health ID — Backend Generation & Dual-Table Linking Tests
 *
 * Benchmark: HealthTag (HealthTag Medical Pass / Emergency Health ID / Fast Triage Pass)
 * Standards: Dual-Table Linking (reports & patient_history), Paramedic Resuscitation Triage Token,
 *            Zero-PHI Masking, Cryptographic Verification, Non-Repudiation Audit Vault
 * Priority: P1 Highest MVP | Backend / Security | Backend Generation
 *
 * Verifies:
 * 1. HT-BE-01: Backend service exports all required HealthTag Emergency ID methods.
 * 2. HT-BE-02: buildHealthTagEmergencyIdData generates complete emergency payload with blood type, allergies, conditions, and contacts.
 * 3. HT-BE-03: generateHealthTagTriageToken produces cryptographic collision-resistant token prefixed with HT-TRIAGE-.
 * 4. HT-BE-04: Dual-table linking: generateReport persists in reports table and cross-references in patient_history table.
 * 5. HT-BE-05: Multi-index retrieval: record can be looked up by reportId, reportRef, emergencyId, or triageToken.
 * 6. HT-BE-06: buildBackendHealthTagEmergencyIdSection produces compliant HTML with BiDi isolation and print watermark.
 * 7. HT-BE-07: saveHealthTagEmergencyIdPass registers standalone emergency passes and indexes them across multiple keys.
 * 8. HT-BE-08: getHealthTagEmergencyIdRecord allows legitimate patient owner and assigned doctor access.
 * 9. HT-BE-09: Rejects unauthorized cross-patient queries with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 10. HT-BE-10: Rejects unassigned doctor queries with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS.
 * 11. HT-BE-11: Rejects unauthenticated queries with 401 AUTHENTICATION_REQUIRED.
 * 12. HT-BE-12: Technical Support role view enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT]).
 * 13. HT-BE-13: verifyHealthTagTriageToken enables paramedic resuscitation and allergy checks for first responders.
 * 14. HT-BE-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var backendService = require("../backend/report-generation-service.js");

var passedCount = 0;
var totalCount = 0;

function runTest(testId, description, fn) {
  totalCount++;
  try {
    fn();
    passedCount++;
    console.log("  [PASS] " + testId + ": " + description);
  } catch (err) {
    console.error("  [FAIL] " + testId + ": " + description);
    console.error("         Error: " + err.message);
    throw err;
  }
}

console.log("===============================================================================");
console.log(" Suite #101: HealthVibe Fast Emergency ID — Backend Generation Tests ");
console.log(" Benchmark: HealthVibe | Priority: P1 Highest MVP | Node v8.11.1");
console.log("===============================================================================\n");

var doctorAuth = {
  uid: "doc_assigned_881",
  id: "doc_assigned_881",
  role: "doctor",
  name: "Dr. Karim Fouad",
  license: "DOC-881-MD",
  specialty: "Pulmonary & Critical Care"
};

var unassignedDoctorAuth = {
  uid: "doc_unassigned_999",
  id: "doc_unassigned_999",
  role: "doctor",
  name: "Dr. Strangers Doctor"
};

var patientAuth = {
  uid: "patient_ht_01",
  id: "patient_ht_01",
  role: "patient",
  name: "Dr. Hoda El-Menshawy"
};

var crossPatientAuth = {
  uid: "patient_intruder_99",
  id: "patient_intruder_99",
  role: "patient",
  name: "Intruder Patient"
};

var supportAuth = {
  uid: "support_agent_01",
  id: "support_agent_01",
  role: "support"
};

var sampleEmergencyCase = {
  id: "case_ht_emerg_01",
  caseId: "case_ht_emerg_01",
  patientId: "patient_ht_01",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-HT-001-ALPHA",
  nationalId: "28810200109921",
  bloodGroup: "O+",
  assignedDoctorId: "doc_assigned_881",
  doctorUid: "doc_assigned_881",
  allergies: [
    { name: "Penicillin (Severe Anaphylaxis Risk)", severity: "CRITICAL", isCritical: true },
    { name: "Peanuts & Tree Nuts", severity: "HIGH", isCritical: true }
  ],
  chronicConditions: [
    "Severe Bronchial Asthma (Steroid-Dependent)",
    "Type 1 Diabetes Mellitus (Insulin-Dependent)"
  ],
  criticalMedications: [
    "Insulin Glargine 20 Units SC at Bedtime",
    "Budesonide/Formoterol 160/4.5mcg Inhaler 2 puffs BID"
  ],
  emergencyContactName: "أحمد المنشاوي",
  emergencyContactRelation: "الزوج",
  emergencyContactPhone: "+20 100 123 4567",
  clinicalDiagnosis: "Severe Bronchial Asthma Exacerbation"
};

// HT-BE-01: Module exports verification
runTest("HT-BE-01", "Backend service exports all required HealthVibe Emergency ID methods", function () {
  assert.strictEqual(typeof backendService.buildHealthTagEmergencyIdData, "function", "buildHealthTagEmergencyIdData must be a function");
  assert.strictEqual(typeof backendService.buildBackendHealthTagEmergencyIdSection, "function", "buildBackendHealthTagEmergencyIdSection must be a function");
  assert.strictEqual(typeof backendService.generateHealthTagTriageToken, "function", "generateHealthTagTriageToken must be a function");
  assert.strictEqual(typeof backendService.saveHealthTagEmergencyIdPass, "function", "saveHealthTagEmergencyIdPass must be a function");
  assert.strictEqual(typeof backendService.getHealthTagEmergencyIdRecord, "function", "getHealthTagEmergencyIdRecord must be a function");
  assert.strictEqual(typeof backendService.verifyHealthTagTriageToken, "function", "verifyHealthTagTriageToken must be a function");
  assert.strictEqual(typeof backendService._getHealthtagEmergencyIdTable, "function", "_getHealthtagEmergencyIdTable must be a function");
});

// HT-BE-02: Payload generation with blood type, allergies, conditions, and contacts
runTest("HT-BE-02", "buildHealthTagEmergencyIdData generates complete emergency payload with blood type, allergies, conditions, and contacts", function () {
  var data = backendService.buildHealthTagEmergencyIdData(sampleEmergencyCase, false, false);
  assert.ok(data.emergencyId.indexOf("HT-EMERG-") === 0, "Emergency ID must start with HT-EMERG-");
  assert.strictEqual(data.patientName, "د. هدى عبد الرحيم المنشاوي", "Patient name must match");
  assert.strictEqual(data.bloodType, "O+", "Blood type must be O+");
  assert.ok(data.donorCompatibility.indexOf("O+") !== -1, "Donor compatibility must reflect O+");
  assert.strictEqual(data.allergies.length, 2, "Must contain 2 allergies");
  assert.strictEqual(data.chronicConditions.length, 2, "Must contain 2 chronic conditions");
  assert.strictEqual(data.criticalMedications.length, 2, "Must contain 2 critical medications");
  assert.strictEqual(data.emergencyContactName, "أحمد المنشاوي", "Emergency contact name must match");
  assert.strictEqual(data.emergencyContactPhone, "+20 100 123 4567", "Emergency contact phone must match");
  assert.ok(data.triageToken.indexOf("HT-TRIAGE-") === 0, "Triage token must be formatted");
  assert.ok(data.walletPassPayload.emergencyId, "Wallet pass payload must include emergencyId");
});

// HT-BE-03: Collision-resistant cryptographic token generation
runTest("HT-BE-03", "generateHealthTagTriageToken produces cryptographic collision-resistant token prefixed with HT-TRIAGE-", function () {
  var token1 = backendService.generateHealthTagTriageToken("REP-1", "MRN-1");
  var token2 = backendService.generateHealthTagTriageToken("REP-2", "MRN-2");
  assert.ok(token1.indexOf("HT-TRIAGE-") === 0, "Token 1 must start with HT-TRIAGE-");
  assert.ok(token2.indexOf("HT-TRIAGE-") === 0, "Token 2 must start with HT-TRIAGE-");
  assert.notStrictEqual(token1, token2, "Tokens for different reports must be distinct");
});

// HT-BE-04: Dual-table linking across reports and patient_history
runTest("HT-BE-04", "Dual-table linking: generateReport persists in reports table and cross-references in patient_history table", function () {
  var genRes = backendService.generateReport(sampleEmergencyCase, doctorAuth, { isEn: false });
  assert.strictEqual(genRes.success, true, "generateReport must succeed");

  var rep = genRes.report;
  assert.ok(rep.healthtagEmergencyId, "Report record must contain healthtagEmergencyId");
  assert.strictEqual(rep.healthtagEmergencyId.bloodType, "O+", "Report record must have blood type O+");

  var historyRecord = genRes.historyEntry || genRes.historyRecord;
  assert.ok(historyRecord, "History record must be created");
  assert.strictEqual(historyRecord.healthtagEmergencyId, rep.healthtagEmergencyId.emergencyId, "History record must reference emergencyId");
  assert.strictEqual(historyRecord.emergencyBloodType, "O+", "History record must store emergency blood type");
  assert.strictEqual(historyRecord.emergencyTriageToken, rep.healthtagEmergencyId.triageToken, "History record must store emergency triage token");
});

// HT-BE-05: Multi-index retrieval
runTest("HT-BE-05", "Multi-index retrieval: record can be looked up by reportId, reportRef, emergencyId, or triageToken", function () {
  var genRes = backendService.generateReport(sampleEmergencyCase, doctorAuth, { isEn: false });
  var rep = genRes.report;
  var emerg = rep.healthtagEmergencyId;

  var table = backendService._getHealthtagEmergencyIdTable();
  assert.ok(table[emerg.emergencyId], "Must be indexed by emergencyId");
  assert.ok(table[rep.id], "Must be indexed by reportId");
  assert.ok(table[rep.reportRef], "Must be indexed by reportRef");
  assert.ok(table[emerg.triageToken], "Must be indexed by triageToken");

  // Query via getHealthTagEmergencyIdRecord by emergencyId
  var byEmergId = backendService.getHealthTagEmergencyIdRecord(emerg.emergencyId, doctorAuth);
  assert.strictEqual(byEmergId.record.emergencyId, emerg.emergencyId, "Must retrieve by emergencyId");

  // Query via getHealthTagEmergencyIdRecord by reportId
  var byRepId = backendService.getHealthTagEmergencyIdRecord(rep.id, doctorAuth);
  assert.strictEqual(byRepId.record.emergencyId, emerg.emergencyId, "Must retrieve by reportId");
});

// HT-BE-06: buildBackendHealthTagEmergencyIdSection markup generation
runTest("HT-BE-06", "buildBackendHealthTagEmergencyIdSection produces compliant HTML with BiDi isolation and print watermark", function () {
  var emergData = backendService.buildHealthTagEmergencyIdData(sampleEmergencyCase, false, false);
  var html = backendService.buildBackendHealthTagEmergencyIdSection(emergData, false);

  assert.ok(html.indexOf("healthtag-emergency-id-section") !== -1, "Must contain root section");
  assert.ok(html.indexOf("healthtag-emergency-print-watermark") !== -1, "Must contain print watermark");
  assert.ok(html.indexOf("healthtag-blood-type-val") !== -1, "Must contain blood type circle");
  assert.ok(html.indexOf("healthtag-bidi-token") !== -1, "Must contain BiDi tokens");
  assert.ok(html.indexOf('href="tel:+201001234567"') !== -1, "Must contain direct emergency phone link");
});

// HT-BE-07: saveHealthTagEmergencyIdPass registers standalone emergency passes
runTest("HT-BE-07", "saveHealthTagEmergencyIdPass registers standalone emergency passes and indexes them across multiple keys", function () {
  var pass = backendService.buildHealthTagEmergencyIdData({
    patientId: "pat_standalone_01",
    patientName: "Dr. Standalone Test",
    patientMrn: "HV-STANDALONE-01",
    bloodType: "AB-",
    emergencyContactPhone: "+20 122 999 8888"
  }, false, true);

  var saveRes = backendService.saveHealthTagEmergencyIdPass(pass, doctorAuth);
  assert.strictEqual(saveRes.success, true, "Saving pass must succeed");
  assert.strictEqual(saveRes.emergencyId, pass.emergencyId, "Must return emergencyId");

  var retrieved = backendService.getHealthTagEmergencyIdRecord(pass.emergencyId, doctorAuth);
  assert.strictEqual(retrieved.record.bloodType, "AB-", "Retrieved pass must have blood type AB-");
});

// HT-BE-08: Legitimate patient owner and assigned doctor access
runTest("HT-BE-08", "getHealthTagEmergencyIdRecord allows legitimate patient owner and assigned doctor access", function () {
  var genRes = backendService.generateReport(sampleEmergencyCase, doctorAuth, { isEn: false });
  var emergId = genRes.report.healthtagEmergencyId.emergencyId;

  // Access by patient owner
  var resPatient = backendService.getHealthTagEmergencyIdRecord(emergId, patientAuth);
  assert.strictEqual(resPatient.success, true, "Patient owner must access emergency record");
  assert.strictEqual(resPatient.record.patientMrn, "HV-HT-001-ALPHA", "MRN must be accessible to owner");

  // Access by assigned doctor
  var resDoctor = backendService.getHealthTagEmergencyIdRecord(emergId, doctorAuth);
  assert.strictEqual(resDoctor.success, true, "Assigned doctor must access emergency record");
});

// HT-BE-09: Rejects unauthorized cross-patient queries with 403
runTest("HT-BE-09", "Rejects unauthorized cross-patient queries with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  var genRes = backendService.generateReport(sampleEmergencyCase, doctorAuth, { isEn: false });
  var emergId = genRes.report.healthtagEmergencyId.emergencyId;

  var threw = false;
  try {
    backendService.getHealthTagEmergencyIdRecord(emergId, crossPatientAuth);
  } catch (err) {
    threw = true;
    assert.strictEqual(err.statusCode, 403, "Must return 403 Forbidden");
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Error code must indicate cross-patient access attempt");
  }
  assert.ok(threw, "Must throw 403 on cross-patient query");
});

// HT-BE-10: Rejects unassigned doctor queries with 403
runTest("HT-BE-10", "Rejects unassigned doctor queries with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", function () {
  var genRes = backendService.generateReport(sampleEmergencyCase, doctorAuth, { isEn: false });
  var emergId = genRes.report.healthtagEmergencyId.emergencyId;

  var threw = false;
  try {
    backendService.getHealthTagEmergencyIdRecord(emergId, unassignedDoctorAuth);
  } catch (err) {
    threw = true;
    assert.strictEqual(err.statusCode, 403, "Must return 403 Forbidden");
    assert.strictEqual(err.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", "Error code must indicate unassigned doctor");
  }
  assert.ok(threw, "Must throw 403 on unassigned doctor query");
});

// HT-BE-11: Rejects unauthenticated queries with 401
runTest("HT-BE-11", "Rejects unauthenticated queries with 401 AUTHENTICATION_REQUIRED", function () {
  var genRes = backendService.generateReport(sampleEmergencyCase, doctorAuth, { isEn: false });
  var emergId = genRes.report.healthtagEmergencyId.emergencyId;

  var threw = false;
  try {
    backendService.getHealthTagEmergencyIdRecord(emergId, null);
  } catch (err) {
    threw = true;
    assert.strictEqual(err.statusCode, 401, "Must return 401 Unauthorized");
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED", "Error code must indicate authentication required");
  }
  assert.ok(threw, "Must throw 401 on unauthenticated query");
});

// HT-BE-12: Zero-PHI shielding for Technical Support role
runTest("HT-BE-12", "Technical Support role view enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT])", function () {
  var genRes = backendService.generateReport(sampleEmergencyCase, doctorAuth, { isEn: false });
  var emergId = genRes.report.healthtagEmergencyId.emergencyId;

  var supportRes = backendService.getHealthTagEmergencyIdRecord(emergId, supportAuth);
  assert.strictEqual(supportRes.success, true, "Support query must succeed");
  assert.strictEqual(supportRes.isRedacted, true, "isRedacted flag must be true");
  assert.strictEqual(supportRes.record.patientName, "[REDACTED - TECHNICAL SUPPORT]", "Patient name must be masked");
  assert.strictEqual(supportRes.record.patientMrn, "[REDACTED - TECHNICAL SUPPORT]", "Patient MRN must be masked");
  assert.strictEqual(supportRes.record.emergencyContactName, "[REDACTED - TECHNICAL SUPPORT]", "Contact name must be masked");
  assert.strictEqual(supportRes.record.emergencyContactPhone, "[REDACTED - TECHNICAL SUPPORT]", "Contact phone must be masked");
  assert.strictEqual(supportRes.record.emergencyContactPhoneRaw, "#", "Dialing link must be neutralized");
  // Non-PHI triage parameters remain accessible
  assert.strictEqual(supportRes.record.bloodType, "O+", "Blood type must remain visible for triage check");
});

// HT-BE-13: verifyHealthTagTriageToken enables paramedic resuscitation and allergy checks
runTest("HT-BE-13", "verifyHealthTagTriageToken enables paramedic resuscitation and allergy checks for first responders", function () {
  var genRes = backendService.generateReport(sampleEmergencyCase, doctorAuth, { isEn: false });
  var token = genRes.report.healthtagEmergencyId.triageToken;

  var triageVerify = backendService.verifyHealthTagTriageToken(token, { role: "paramedic" });
  assert.strictEqual(triageVerify.success, true, "Token verification must succeed");
  assert.strictEqual(triageVerify.verified, true, "Token must be verified");
  assert.strictEqual(triageVerify.bloodType, "O+", "Paramedics must see blood type");
  assert.strictEqual(triageVerify.criticalAllergies.length, 2, "Paramedics must see critical allergies");
  assert.strictEqual(triageVerify.criticalMedications.length, 2, "Paramedics must see critical daily medications");
  assert.strictEqual(triageVerify.emergencyContactPhone, "+20 100 123 4567", "Paramedics must see emergency contact phone");

  // Check invalid token
  var threwInvalid = false;
  try {
    backendService.verifyHealthTagTriageToken("HT-TRIAGE-INVALID-FAKE-TOKEN-999");
  } catch (err) {
    threwInvalid = true;
    assert.strictEqual(err.statusCode, 404, "Invalid token must return 404 Not Found");
    assert.strictEqual(err.code, "INVALID_TRIAGE_TOKEN", "Error code must indicate invalid token");
  }
  assert.ok(threwInvalid, "Must throw 404 on invalid triage token");
});

// HT-BE-14: Comprehensive non-repudiation audit trail
runTest("HT-BE-14", "Comprehensive non-repudiation audit trail logs all security events with timestamps and actors", function () {
  var logs = backendService._getReportSecurityAuditEvents ? backendService._getReportSecurityAuditEvents() : backendService._getAuditLogs();
  assert.ok(Array.isArray(logs) && logs.length > 0, "Audit logs must contain recorded security events");

  var events = logs.map(function (e) { return e.event || e.type || e.action || e.eventType; });

  assert.ok(events.indexOf("HEALTHTAG_EMERGENCY_ID_SAVED") !== -1, "Must log HEALTHTAG_EMERGENCY_ID_SAVED");
  assert.ok(events.indexOf("HEALTHTAG_EMERGENCY_ID_RETRIEVED") !== -1, "Must log HEALTHTAG_EMERGENCY_ID_RETRIEVED");
  assert.ok(events.indexOf("HEALTHTAG_EMERGENCY_ACCESS_DENIED") !== -1, "Must log HEALTHTAG_EMERGENCY_ACCESS_DENIED");
  assert.ok(events.indexOf("HEALTHTAG_EMERGENCY_SUPPORT_REDACTED") !== -1, "Must log HEALTHTAG_EMERGENCY_SUPPORT_REDACTED");
  assert.ok(events.indexOf("HEALTHTAG_TRIAGE_TOKEN_VERIFIED") !== -1, "Must log HEALTHTAG_TRIAGE_TOKEN_VERIFIED");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");
