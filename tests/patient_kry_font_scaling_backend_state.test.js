/**
 * Health Vibe AI - Kry™ High-Contrast & Font Scaling (A+ / A-)
 * Test Suite #187: Backend State, Dual-Layer Persistence & Security Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var KryFontScalingStateService = require("../app/modules/patient/kry-font-scaling-state-service.js");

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
console.log("  TEST SUITE #187: KRY™ FONT SCALING — BACKEND STATE & SECURITY");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-KFSC-101", role: "patient" };
var patientB = { id: "PAT-EGY-KFSC-102", role: "patient" };
var doctorAssigned = { id: "DOC-EGY-KFSC-501", role: "doctor", assignedPatientId: "PAT-EGY-KFSC-101" };
var doctorUnassigned = { id: "DOC-EGY-KFSC-999", role: "doctor", assignedPatientId: "PAT-EGY-KFSC-999" };
var supportUser = { id: "SUP-EGY-KFSC-701", role: "support" };

runTest("KRY-FSC-STA-01: Exports all state, preferences, crypto, and security methods", function () {
  ["initializeScaleState", "getScaleState", "updateScaleSettings", "clearScaleState",
   "getUserPreferences", "updateUserPreferences", "getDefaultPreferences",
   "generateChecksum", "verifyScaleStateIntegrity", "verifyCallerAuthorization",
   "shieldPhiData", "getAuditTrail", "resetState"].forEach(function (fnName) {
    assert.strictEqual(typeof KryFontScalingStateService[fnName], "function");
  });
});

runTest("KRY-FSC-STA-02: initializeScaleState sets HV-KRY-FSC-... sessionId & checksum", function () {
  KryFontScalingStateService.resetState();
  var state = KryFontScalingStateService.initializeScaleState(patientA.id, { fontScale: 130, highContrast: true }, patientA);
  assert.ok(state.sessionId.indexOf("HV-KRY-FSC-") === 0);
  assert.strictEqual(state.fontScale, 130);
  assert.strictEqual(state.highContrast, true);
  assert.ok(state.checksum.indexOf("HV-KRY-FSC-") === 0);
});

runTest("KRY-FSC-STA-03: updateScaleSettings persists font scale and high-contrast toggle", function () {
  KryFontScalingStateService.resetState();
  KryFontScalingStateService.initializeScaleState(patientA.id, {}, patientA);
  var updated = KryFontScalingStateService.updateScaleSettings(patientA.id, {
    fontScale: 150,
    highContrast: true
  }, patientA);
  assert.strictEqual(updated.fontScale, 150);
  assert.strictEqual(updated.highContrast, true);
  assert.strictEqual(updated.version, 2);
});

runTest("KRY-FSC-STA-04: Tampered checksum throws 422 FONT_SCALE_STATE_INTEGRITY_COMPROMISED", function () {
  KryFontScalingStateService.resetState();
  var state = KryFontScalingStateService.initializeScaleState(patientA.id, {}, patientA);
  state.fontScale = 150;
  assert.throws(function () {
    KryFontScalingStateService.verifyScaleStateIntegrity(state);
  }, function (err) {
    return err.statusCode === 422 && err.code === "FONT_SCALE_STATE_INTEGRITY_COMPROMISED";
  });
});

runTest("KRY-FSC-STA-05: User preferences persist and return isolated copies", function () {
  KryFontScalingStateService.resetState();
  var prefs = KryFontScalingStateService.updateUserPreferences(patientA.id, {
    fontScale: 115,
    highContrast: true
  }, patientA);
  assert.strictEqual(prefs.fontScale, 115);
  prefs.fontScale = 90;
  assert.strictEqual(KryFontScalingStateService.getUserPreferences(patientA.id, patientA).fontScale, 115);
});

runTest("KRY-FSC-STA-06: clearScaleState purges state and preferences cleanly", function () {
  KryFontScalingStateService.resetState();
  KryFontScalingStateService.initializeScaleState(patientA.id, {}, patientA);
  assert.strictEqual(KryFontScalingStateService.clearScaleState(patientA.id, patientA).success, true);
  assert.strictEqual(KryFontScalingStateService.getScaleState(patientA.id, patientA), null);
});

runTest("KRY-FSC-STA-07: HIPAA § 164.312 rejects unauthenticated callers with 401", function () {
  KryFontScalingStateService.resetState();
  assert.throws(function () {
    KryFontScalingStateService.initializeScaleState(patientA.id, {}, null);
  }, function (err) {
    return err.statusCode === 401 && err.code === "AUTHENTICATION_REQUIRED";
  });
});

runTest("KRY-FSC-STA-08: HIPAA § 164.312 rejects cross-patient & unassigned doctor with 403", function () {
  KryFontScalingStateService.resetState();
  KryFontScalingStateService.initializeScaleState(patientA.id, {}, patientA);

  assert.throws(function () {
    KryFontScalingStateService.getScaleState(patientA.id, patientB);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.throws(function () {
    KryFontScalingStateService.getScaleState(patientA.id, doctorUnassigned);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.ok(KryFontScalingStateService.getScaleState(patientA.id, doctorAssigned));
});

runTest("KRY-FSC-STA-09: Support role is read-only (403 on mutations) with Zero-PHI shielding", function () {
  KryFontScalingStateService.resetState();
  KryFontScalingStateService.initializeScaleState(patientA.id, {}, patientA);

  var supView = KryFontScalingStateService.getScaleState(patientA.id, supportUser);
  assert.strictEqual(supView.patientId, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView._phiRedacted, true);

  [
    function () { KryFontScalingStateService.initializeScaleState(patientA.id, {}, supportUser); },
    function () { KryFontScalingStateService.updateScaleSettings(patientA.id, { fontScale: 130 }, supportUser); },
    function () { KryFontScalingStateService.updateUserPreferences(patientA.id, { highContrast: true }, supportUser); },
    function () { KryFontScalingStateService.clearScaleState(patientA.id, supportUser); }
  ].forEach(function (fn) {
    assert.throws(fn, function (err) {
      return err.statusCode === 403 && err.code === "FORBIDDEN_READ_ONLY_ROLE";
    });
  });
});

runTest("KRY-FSC-STA-10: Audit trail logs initialize, update, retrieve, and preference events", function () {
  KryFontScalingStateService.resetState();
  KryFontScalingStateService.initializeScaleState(patientA.id, {}, patientA);
  KryFontScalingStateService.getScaleState(patientA.id, patientA);
  KryFontScalingStateService.updateScaleSettings(patientA.id, { fontScale: 130 }, patientA);
  KryFontScalingStateService.updateUserPreferences(patientA.id, { highContrast: true }, patientA);

  var types = KryFontScalingStateService.getAuditTrail(patientA.id).map(function (e) { return e.eventType; });
  assert.ok(types.indexOf("KRY_FSC_STATE_INITIALIZED") !== -1);
  assert.ok(types.indexOf("KRY_FSC_STATE_RETRIEVED") !== -1);
  assert.ok(types.indexOf("KRY_FSC_SETTINGS_UPDATED") !== -1);
  assert.ok(types.indexOf("KRY_FSC_PREFERENCES_UPDATED") !== -1);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Font Scaling Backend State Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL KRY FONT SCALING BACKEND STATE TESTS PASSED (100%).\n");
}
