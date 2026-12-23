/**
 * Health Vibe AI - K Health™ Egyptian Arabic Voice Input (Speech-to-Text)
 * Test Suite #162: Backend State, Dual-Layer Persistence & Security Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var KHealthVoiceStateService = require("../app/modules/patient/khealth-voice-input-state-service.js");

var passCount = 0;
var failCount = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log("  ✓ PASS: " + name);
    passCount++;
  } catch (err) {
    console.error("  ✗ FAIL: " + name);
    console.error("    " + err.message);
    failCount++;
  }
}

console.log("===============================================================================");
console.log("  TEST SUITE #162: K HEALTH™ VOICE INPUT — BACKEND STATE & SECURITY");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-KHV-101", role: "patient" };
var patientB = { id: "PAT-EGY-KHV-102", role: "patient" };
var doctorAssigned = { id: "DOC-EGY-KHV-501", role: "doctor", assignedPatientId: "PAT-EGY-KHV-101" };
var doctorUnassigned = { id: "DOC-EGY-KHV-999", role: "doctor", assignedPatientId: "PAT-EGY-KHV-999" };
var supportUser = { id: "SUP-EGY-KHV-701", role: "support" };

runTest("KH-VOI-STA-01: Exports all state, preferences, crypto, and security methods", function () {
  ["initializeVoiceState", "getVoiceState", "recordDictation", "clearVoiceState",
   "getUserPreferences", "updateUserPreferences", "getDefaultPreferences",
   "generateChecksum", "verifyVoiceStateIntegrity", "verifyCallerAuthorization",
   "shieldPhiData", "getAuditTrail", "resetState"].forEach(function (fnName) {
    assert.strictEqual(typeof KHealthVoiceStateService[fnName], "function");
  });
});

runTest("KH-VOI-STA-02: initializeVoiceState sets HV-KH-VOI-... sessionId, ar-EG dialect, and checksum", function () {
  KHealthVoiceStateService.resetState();
  var state = KHealthVoiceStateService.initializeVoiceState(patientA.id, { dialectCode: "ar-EG" }, patientA);
  assert.ok(state.sessionId.indexOf("HV-KH-VOI-") === 0);
  assert.strictEqual(state.dialectCode, "ar-EG");
  assert.strictEqual(state.version, 1);
  assert.ok(state.checksum.indexOf("HV-KH-VOI-") === 0);
});

runTest("KH-VOI-STA-03: recordDictation persists Egyptian Arabic transcript and matched symptoms", function () {
  KHealthVoiceStateService.resetState();
  KHealthVoiceStateService.initializeVoiceState(patientA.id, {}, patientA);

  var updated = KHealthVoiceStateService.recordDictation(patientA.id, {
    transcript: "عندي كحة ناشفة ونهجان",
    selectedSymptoms: ["cough", "shortness_of_breath"]
  }, patientA);

  assert.strictEqual(updated.lastTranscript, "عندي كحة ناشفة ونهجان");
  assert.deepStrictEqual(updated.selectedSymptoms, ["cough", "shortness_of_breath"]);
  assert.strictEqual(updated.totalDictationsCount, 1);
  assert.strictEqual(updated.version, 2);
});

runTest("KH-VOI-STA-04: Tampered checksum throws 422 VOICE_STATE_INTEGRITY_COMPROMISED", function () {
  KHealthVoiceStateService.resetState();
  var state = KHealthVoiceStateService.initializeVoiceState(patientA.id, {}, patientA);
  state.lastTranscript = "tampered";
  assert.throws(function () {
    KHealthVoiceStateService.verifyVoiceStateIntegrity(state);
  }, function (err) {
    return err.statusCode === 422 && err.code === "VOICE_STATE_INTEGRITY_COMPROMISED";
  });
});

runTest("KH-VOI-STA-05: User preferences persist and return isolated copies", function () {
  KHealthVoiceStateService.resetState();
  var prefs = KHealthVoiceStateService.updateUserPreferences(patientA.id, {
    dialectCode: "en-US",
    autoMatchEnabled: false
  }, patientA);
  assert.strictEqual(prefs.dialectCode, "en-US");
  prefs.dialectCode = "mutated";
  assert.strictEqual(KHealthVoiceStateService.getUserPreferences(patientA.id, patientA).dialectCode, "en-US");
});

runTest("KH-VOI-STA-06: clearVoiceState purges state and preferences cleanly", function () {
  KHealthVoiceStateService.resetState();
  KHealthVoiceStateService.initializeVoiceState(patientA.id, {}, patientA);
  var res = KHealthVoiceStateService.clearVoiceState(patientA.id, patientA);
  assert.strictEqual(res.success, true);
  assert.strictEqual(KHealthVoiceStateService.getVoiceState(patientA.id, patientA), null);
});

runTest("KH-VOI-STA-07: HIPAA § 164.312 rejects unauthenticated callers with 401", function () {
  KHealthVoiceStateService.resetState();
  assert.throws(function () {
    KHealthVoiceStateService.initializeVoiceState(patientA.id, {}, null);
  }, function (err) {
    return err.statusCode === 401 && err.code === "AUTHENTICATION_REQUIRED";
  });
});

runTest("KH-VOI-STA-08: HIPAA § 164.312 rejects cross-patient & unassigned doctor with 403", function () {
  KHealthVoiceStateService.resetState();
  KHealthVoiceStateService.initializeVoiceState(patientA.id, {}, patientA);

  assert.throws(function () {
    KHealthVoiceStateService.getVoiceState(patientA.id, patientB);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.throws(function () {
    KHealthVoiceStateService.getVoiceState(patientA.id, doctorUnassigned);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });

  var docView = KHealthVoiceStateService.getVoiceState(patientA.id, doctorAssigned);
  assert.ok(docView && docView.patientId === patientA.id);
});

runTest("KH-VOI-STA-09: Support role is read-only (403 on mutations) with Zero-PHI transcript redaction", function () {
  KHealthVoiceStateService.resetState();
  KHealthVoiceStateService.initializeVoiceState(patientA.id, {
    lastTranscript: "عندي كحة شديدة ومش قادر آخد نفسي",
    customClinicalNotes: "حساسية صدرية"
  }, patientA);

  var supView = KHealthVoiceStateService.getVoiceState(patientA.id, supportUser);
  assert.strictEqual(supView.patientId, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView.lastTranscript, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView.customClinicalNotes, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView._phiRedacted, true);

  [
    function () { KHealthVoiceStateService.initializeVoiceState(patientA.id, {}, supportUser); },
    function () { KHealthVoiceStateService.recordDictation(patientA.id, { transcript: "x" }, supportUser); },
    function () { KHealthVoiceStateService.updateUserPreferences(patientA.id, { dialectCode: "en-US" }, supportUser); },
    function () { KHealthVoiceStateService.clearVoiceState(patientA.id, supportUser); }
  ].forEach(function (fn) {
    assert.throws(fn, function (err) {
      return err.statusCode === 403 && err.code === "FORBIDDEN_READ_ONLY_ROLE";
    });
  });
});

runTest("KH-VOI-STA-10: Audit trail logs initialize, retrieve, dictation, and preference events", function () {
  KHealthVoiceStateService.resetState();
  KHealthVoiceStateService.initializeVoiceState(patientA.id, {}, patientA);
  KHealthVoiceStateService.getVoiceState(patientA.id, patientA);
  KHealthVoiceStateService.recordDictation(patientA.id, { transcript: "سخونية", selectedSymptoms: ["fever"] }, patientA);
  KHealthVoiceStateService.updateUserPreferences(patientA.id, { autoMatchEnabled: true }, patientA);

  var types = KHealthVoiceStateService.getAuditTrail(patientA.id).map(function (e) { return e.eventType; });
  assert.ok(types.indexOf("KH_VOI_STATE_INITIALIZED") !== -1);
  assert.ok(types.indexOf("KH_VOI_STATE_RETRIEVED") !== -1);
  assert.ok(types.indexOf("KH_VOI_DICTATION_RECORDED") !== -1);
  assert.ok(types.indexOf("KH_VOI_PREFERENCES_UPDATED") !== -1);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Voice Input Backend State Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL K HEALTH VOICE INPUT BACKEND STATE TESTS PASSED (100%).\n");
}
