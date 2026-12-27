/**
 * Health Vibe AI - Ada Health™ Text-to-Speech (TTS) Voice Reader
 * Test Suite #157: Backend State, Dual-Layer Persistence & Security Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var AdaTtsStateService = require("../app/modules/patient/ada-tts-voice-state-service.js");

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
console.log("  TEST SUITE #157: ADA HEALTH™ TTS VOICE READER — BACKEND STATE & SECURITY");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-TTS-101", role: "patient" };
var patientB = { id: "PAT-EGY-TTS-102", role: "patient" };
var doctorAssigned = { id: "DOC-EGY-TTS-501", role: "doctor", assignedPatientId: "PAT-EGY-TTS-101" };
var doctorUnassigned = { id: "DOC-EGY-TTS-999", role: "doctor", assignedPatientId: "PAT-EGY-TTS-999" };
var supportUser = { id: "SUP-EGY-TTS-701", role: "support" };

runTest("ADA-TTS-STA-01: Service exports all state, preferences, crypto, and security methods", function () {
  ["initializeTtsState", "getTtsState", "recordTtsPlayback", "clearTtsState",
   "getUserPreferences", "updateUserPreferences", "getDefaultPreferences",
   "generateChecksum", "verifyTtsStateIntegrity", "verifyCallerAuthorization",
   "shieldPhiData", "getAuditTrail", "resetState"].forEach(function (fnName) {
    assert.strictEqual(typeof AdaTtsStateService[fnName], "function", "Missing export: " + fnName);
  });
});

runTest("ADA-TTS-STA-02: initializeTtsState sets HV-ADA-TTS-... sessionId, defaults, and SHA-256 checksum", function () {
  AdaTtsStateService.resetState();
  var state = AdaTtsStateService.initializeTtsState(patientA.id, {
    activeLang: "ar",
    playbackRate: 0.75,
    autoReadQuestions: true
  }, patientA);

  assert.strictEqual(state.patientId, patientA.id);
  assert.ok(state.sessionId.indexOf("HV-ADA-TTS-") === 0);
  assert.strictEqual(state.activeLang, "ar");
  assert.strictEqual(state.playbackRate, 0.75);
  assert.strictEqual(state.autoReadQuestions, true);
  assert.strictEqual(state.preferredVoiceCode, "ar-EG");
  assert.strictEqual(state.version, 1);
  assert.ok(state.checksum.indexOf("HV-ADA-TTS-") === 0);
});

runTest("ADA-TTS-STA-03: recordTtsPlayback updates contentId, increments reads count and version", function () {
  AdaTtsStateService.resetState();
  AdaTtsStateService.initializeTtsState(patientA.id, { activeLang: "ar" }, patientA);

  var updated = AdaTtsStateService.recordTtsPlayback(patientA.id, {
    contentId: "report",
    playbackRate: 1.25
  }, patientA);

  assert.strictEqual(updated.lastReadContentId, "report");
  assert.strictEqual(updated.playbackRate, 1.25);
  assert.strictEqual(updated.totalReadsCount, 1);
  assert.strictEqual(updated.version, 2);
});

runTest("ADA-TTS-STA-04: Tampered checksum throws 422 TTS_STATE_INTEGRITY_COMPROMISED", function () {
  AdaTtsStateService.resetState();
  var state = AdaTtsStateService.initializeTtsState(patientA.id, { playbackRate: 1.0 }, patientA);
  state.playbackRate = 1.25; // tamper without regenerating checksum

  assert.throws(function () {
    AdaTtsStateService.verifyTtsStateIntegrity(state);
  }, function (err) {
    return err.statusCode === 422 && err.code === "TTS_STATE_INTEGRITY_COMPROMISED";
  });
});

runTest("ADA-TTS-STA-05: User preferences persist and return isolated copies", function () {
  AdaTtsStateService.resetState();
  var updated = AdaTtsStateService.updateUserPreferences(patientA.id, {
    playbackRate: 0.75,
    autoReadReports: true,
    preferredVoiceCode: "ar-SA"
  }, patientA);
  assert.strictEqual(updated.playbackRate, 0.75);
  assert.strictEqual(updated.autoReadReports, true);

  updated.preferredVoiceCode = "mutated";
  var refetched = AdaTtsStateService.getUserPreferences(patientA.id, patientA);
  assert.strictEqual(refetched.preferredVoiceCode, "ar-SA", "Returned prefs copy must be isolated");
});

runTest("ADA-TTS-STA-06: clearTtsState purges state and preferences cleanly", function () {
  AdaTtsStateService.resetState();
  AdaTtsStateService.initializeTtsState(patientA.id, {}, patientA);
  AdaTtsStateService.updateUserPreferences(patientA.id, { autoReadQuestions: true }, patientA);

  var res = AdaTtsStateService.clearTtsState(patientA.id, patientA);
  assert.strictEqual(res.success, true);
  assert.strictEqual(AdaTtsStateService.getTtsState(patientA.id, patientA), null);
});

runTest("ADA-TTS-STA-07: HIPAA § 164.312: unauthenticated requests rejected with 401", function () {
  AdaTtsStateService.resetState();
  assert.throws(function () {
    AdaTtsStateService.initializeTtsState(patientA.id, {}, null);
  }, function (err) {
    return err.statusCode === 401 && err.code === "AUTHENTICATION_REQUIRED";
  });
});

runTest("ADA-TTS-STA-08: HIPAA § 164.312: cross-patient & unassigned doctor rejected with 403; assigned doctor allowed", function () {
  AdaTtsStateService.resetState();
  AdaTtsStateService.initializeTtsState(patientA.id, {}, patientA);

  assert.throws(function () {
    AdaTtsStateService.getTtsState(patientA.id, patientB);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });

  assert.throws(function () {
    AdaTtsStateService.getTtsState(patientA.id, doctorUnassigned);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });

  var docView = AdaTtsStateService.getTtsState(patientA.id, doctorAssigned);
  assert.ok(docView && docView.patientId === patientA.id);
});

runTest("ADA-TTS-STA-09: Support role is read-only (403 on mutations) with Zero-PHI shielding", function () {
  AdaTtsStateService.resetState();
  AdaTtsStateService.initializeTtsState(patientA.id, {
    customClinicalNotes: "ملاحظة سريرية حساسة للمريض"
  }, patientA);

  var supView = AdaTtsStateService.getTtsState(patientA.id, supportUser);
  assert.strictEqual(supView.patientId, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView.customClinicalNotes, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView._phiRedacted, true);

  [
    function () { AdaTtsStateService.initializeTtsState(patientA.id, {}, supportUser); },
    function () { AdaTtsStateService.recordTtsPlayback(patientA.id, { contentId: "question" }, supportUser); },
    function () { AdaTtsStateService.updateUserPreferences(patientA.id, { playbackRate: 0.75 }, supportUser); },
    function () { AdaTtsStateService.clearTtsState(patientA.id, supportUser); }
  ].forEach(function (fn) {
    assert.throws(fn, function (err) {
      return err.statusCode === 403 && err.code === "FORBIDDEN_READ_ONLY_ROLE";
    });
  });

  var audit = AdaTtsStateService.getAuditTrail(patientA.id);
  var denied = audit.filter(function (e) { return e.eventType === "ADA_TTS_WRITE_DENIED_SUPPORT"; });
  assert.strictEqual(denied.length, 4);
});

runTest("ADA-TTS-STA-10: Audit trail logs initialize, retrieve, playback, and preference mutations", function () {
  AdaTtsStateService.resetState();
  AdaTtsStateService.initializeTtsState(patientA.id, {}, patientA);
  AdaTtsStateService.getTtsState(patientA.id, patientA);
  AdaTtsStateService.recordTtsPlayback(patientA.id, { contentId: "recommendation" }, patientA);
  AdaTtsStateService.updateUserPreferences(patientA.id, { autoReadReports: true }, patientA);

  var eventTypes = AdaTtsStateService.getAuditTrail(patientA.id).map(function (e) { return e.eventType; });
  assert.ok(eventTypes.indexOf("ADA_TTS_STATE_INITIALIZED") !== -1);
  assert.ok(eventTypes.indexOf("ADA_TTS_STATE_RETRIEVED") !== -1);
  assert.ok(eventTypes.indexOf("ADA_TTS_PLAYBACK_RECORDED") !== -1);
  assert.ok(eventTypes.indexOf("ADA_TTS_PREFERENCES_UPDATED") !== -1);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe TTS Backend State Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL ADA HEALTH TTS BACKEND STATE TESTS PASSED (100%).\n");
}
