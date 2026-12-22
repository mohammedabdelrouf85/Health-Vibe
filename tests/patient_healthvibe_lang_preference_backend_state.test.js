/**
 * Health Vibe AI - Auto-Language & Preference Memory
 * Test Suite #182: Backend State, Dual-Layer Persistence & Security Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var HealthVibeLangStateService = require("../app/modules/patient/healthvibe-lang-preference-state-service.js");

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
console.log("  TEST SUITE #182: HEALTHVIBE AI™ AUTO-LANGUAGE — BACKEND STATE & SECURITY");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-HVL-101", role: "patient" };
var patientB = { id: "PAT-EGY-HVL-102", role: "patient" };
var doctorAssigned = { id: "DOC-EGY-HVL-501", role: "doctor", assignedPatientId: "PAT-EGY-HVL-101" };
var doctorUnassigned = { id: "DOC-EGY-HVL-999", role: "doctor", assignedPatientId: "PAT-EGY-HVL-999" };
var supportUser = { id: "SUP-EGY-HVL-701", role: "support" };

runTest("HV-LNG-STA-01: Exports all state, preferences, crypto, and security methods", function () {
  ["initializeLangState", "getLangState", "updateLangChoice", "clearLangState",
   "getUserPreferences", "updateUserPreferences", "getDefaultPreferences",
   "generateChecksum", "verifyLangStateIntegrity", "verifyCallerAuthorization",
   "shieldPhiData", "getAuditTrail", "resetState"].forEach(function (fnName) {
    assert.strictEqual(typeof HealthVibeLangStateService[fnName], "function");
  });
});

runTest("HV-LNG-STA-02: initializeLangState sets HV-LANG-... sessionId & checksum", function () {
  HealthVibeLangStateService.resetState();
  var state = HealthVibeLangStateService.initializeLangState(patientA.id, {
    activeLang: "en",
    detectedLocale: "en-US"
  }, patientA);
  assert.ok(state.sessionId.indexOf("HV-LANG-") === 0);
  assert.strictEqual(state.activeLang, "en");
  assert.strictEqual(state.source, "auto");
  assert.ok(state.checksum.indexOf("HV-LANG-") === 0);
});

runTest("HV-LNG-STA-03: updateLangChoice updates activeLang, source, and version", function () {
  HealthVibeLangStateService.resetState();
  HealthVibeLangStateService.initializeLangState(patientA.id, { activeLang: "en" }, patientA);
  var updated = HealthVibeLangStateService.updateLangChoice(patientA.id, {
    activeLang: "ar",
    source: "manual",
    rememberChoice: true
  }, patientA);
  assert.strictEqual(updated.activeLang, "ar");
  assert.strictEqual(updated.source, "manual");
  assert.strictEqual(updated.version, 2);
});

runTest("HV-LNG-STA-04: Tampered checksum throws 422 LANG_STATE_INTEGRITY_COMPROMISED", function () {
  HealthVibeLangStateService.resetState();
  var state = HealthVibeLangStateService.initializeLangState(patientA.id, {}, patientA);
  state.activeLang = "en";
  assert.throws(function () {
    HealthVibeLangStateService.verifyLangStateIntegrity(state);
  }, function (err) {
    return err.statusCode === 422 && err.code === "LANG_STATE_INTEGRITY_COMPROMISED";
  });
});

runTest("HV-LNG-STA-05: User preferences persist and return isolated copies", function () {
  HealthVibeLangStateService.resetState();
  var prefs = HealthVibeLangStateService.updateUserPreferences(patientA.id, {
    preferredLang: "en",
    autoDetectBrowserLang: false
  }, patientA);
  assert.strictEqual(prefs.preferredLang, "en");
  prefs.preferredLang = "ar";
  assert.strictEqual(HealthVibeLangStateService.getUserPreferences(patientA.id, patientA).preferredLang, "en");
});

runTest("HV-LNG-STA-06: clearLangState purges state and preferences cleanly", function () {
  HealthVibeLangStateService.resetState();
  HealthVibeLangStateService.initializeLangState(patientA.id, {}, patientA);
  assert.strictEqual(HealthVibeLangStateService.clearLangState(patientA.id, patientA).success, true);
  assert.strictEqual(HealthVibeLangStateService.getLangState(patientA.id, patientA), null);
});

runTest("HV-LNG-STA-07: HIPAA § 164.312 rejects unauthenticated callers with 401", function () {
  HealthVibeLangStateService.resetState();
  assert.throws(function () {
    HealthVibeLangStateService.initializeLangState(patientA.id, {}, null);
  }, function (err) {
    return err.statusCode === 401 && err.code === "AUTHENTICATION_REQUIRED";
  });
});

runTest("HV-LNG-STA-08: HIPAA § 164.312 rejects cross-patient & unassigned doctor with 403", function () {
  HealthVibeLangStateService.resetState();
  HealthVibeLangStateService.initializeLangState(patientA.id, {}, patientA);

  assert.throws(function () {
    HealthVibeLangStateService.getLangState(patientA.id, patientB);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.throws(function () {
    HealthVibeLangStateService.getLangState(patientA.id, doctorUnassigned);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.ok(HealthVibeLangStateService.getLangState(patientA.id, doctorAssigned));
});

runTest("HV-LNG-STA-09: Support role is read-only (403 on mutations) with Zero-PHI shielding", function () {
  HealthVibeLangStateService.resetState();
  HealthVibeLangStateService.initializeLangState(patientA.id, {}, patientA);

  var supView = HealthVibeLangStateService.getLangState(patientA.id, supportUser);
  assert.strictEqual(supView.patientId, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView._phiRedacted, true);

  [
    function () { HealthVibeLangStateService.initializeLangState(patientA.id, {}, supportUser); },
    function () { HealthVibeLangStateService.updateLangChoice(patientA.id, { activeLang: "en" }, supportUser); },
    function () { HealthVibeLangStateService.updateUserPreferences(patientA.id, { preferredLang: "en" }, supportUser); },
    function () { HealthVibeLangStateService.clearLangState(patientA.id, supportUser); }
  ].forEach(function (fn) {
    assert.throws(fn, function (err) {
      return err.statusCode === 403 && err.code === "FORBIDDEN_READ_ONLY_ROLE";
    });
  });
});

runTest("HV-LNG-STA-10: Audit trail logs initialize, update, retrieve, and preference events", function () {
  HealthVibeLangStateService.resetState();
  HealthVibeLangStateService.initializeLangState(patientA.id, {}, patientA);
  HealthVibeLangStateService.getLangState(patientA.id, patientA);
  HealthVibeLangStateService.updateLangChoice(patientA.id, { activeLang: "en", source: "manual" }, patientA);
  HealthVibeLangStateService.updateUserPreferences(patientA.id, { preferredLang: "en" }, patientA);

  var types = HealthVibeLangStateService.getAuditTrail(patientA.id).map(function (e) { return e.eventType; });
  assert.ok(types.indexOf("HV_LNG_STATE_INITIALIZED") !== -1);
  assert.ok(types.indexOf("HV_LNG_STATE_RETRIEVED") !== -1);
  assert.ok(types.indexOf("HV_LNG_CHOICE_UPDATED") !== -1);
  assert.ok(types.indexOf("HV_LNG_PREFERENCES_UPDATED") !== -1);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Auto-Language Backend State Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL HEALTHVIBE AUTO-LANGUAGE BACKEND STATE TESTS PASSED (100%).\n");
}
