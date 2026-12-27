/**
 * Health Vibe AI - Altibbi™ Plain-Language Medical Tooltips
 * Test Suite #177: Backend State, Dual-Layer Persistence & Security Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var AltibbiTooltipsStateService = require("../app/modules/patient/altibbi-medical-tooltips-state-service.js");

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
console.log("  TEST SUITE #177: ALTIBBI™ MEDICAL TOOLTIPS — BACKEND STATE & SECURITY");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-ATIP-101", role: "patient" };
var patientB = { id: "PAT-EGY-ATIP-102", role: "patient" };
var doctorAssigned = { id: "DOC-EGY-ATIP-501", role: "doctor", assignedPatientId: "PAT-EGY-ATIP-101" };
var doctorUnassigned = { id: "DOC-EGY-ATIP-999", role: "doctor", assignedPatientId: "PAT-EGY-ATIP-999" };
var supportUser = { id: "SUP-EGY-ATIP-701", role: "support" };

runTest("ALTI-TIP-STA-01: Exports all state, preferences, crypto, and security methods", function () {
  ["initializeTooltipState", "getTooltipState", "recordTermView", "toggleBookmarkTerm",
   "clearTooltipState", "getUserPreferences", "updateUserPreferences", "getDefaultPreferences",
   "generateChecksum", "verifyTooltipStateIntegrity", "verifyCallerAuthorization",
   "shieldPhiData", "getAuditTrail", "resetState"].forEach(function (fnName) {
    assert.strictEqual(typeof AltibbiTooltipsStateService[fnName], "function");
  });
});

runTest("ALTI-TIP-STA-02: initializeTooltipState sets HV-ALTI-TIP-... sessionId & checksum", function () {
  AltibbiTooltipsStateService.resetState();
  var state = AltibbiTooltipsStateService.initializeTooltipState(patientA.id, {}, patientA);
  assert.ok(state.sessionId.indexOf("HV-ALTI-TIP-") === 0);
  assert.strictEqual(state.activeTermId, "spo2");
  assert.ok(state.checksum.indexOf("HV-ALTI-TIP-") === 0);
});

runTest("ALTI-TIP-STA-03: recordTermView and toggleBookmarkTerm update viewed and bookmarked terms", function () {
  AltibbiTooltipsStateService.resetState();
  var s1 = AltibbiTooltipsStateService.recordTermView(patientA.id, "hypoxia", patientA);
  assert.ok(s1.viewedTerms.indexOf("hypoxia") !== -1);
  assert.strictEqual(s1.totalViewsCount, 1);

  var s2 = AltibbiTooltipsStateService.toggleBookmarkTerm(patientA.id, "spo2", patientA);
  assert.ok(s2.bookmarkedTerms.indexOf("spo2") !== -1);

  var s3 = AltibbiTooltipsStateService.toggleBookmarkTerm(patientA.id, "spo2", patientA);
  assert.strictEqual(s3.bookmarkedTerms.indexOf("spo2"), -1);
});

runTest("ALTI-TIP-STA-04: Tampered checksum throws 422 TOOLTIP_STATE_INTEGRITY_COMPROMISED", function () {
  AltibbiTooltipsStateService.resetState();
  var state = AltibbiTooltipsStateService.initializeTooltipState(patientA.id, {}, patientA);
  state.totalViewsCount = 999;
  assert.throws(function () {
    AltibbiTooltipsStateService.verifyTooltipStateIntegrity(state);
  }, function (err) {
    return err.statusCode === 422 && err.code === "TOOLTIP_STATE_INTEGRITY_COMPROMISED";
  });
});

runTest("ALTI-TIP-STA-05: User preferences persist and return isolated copies", function () {
  AltibbiTooltipsStateService.resetState();
  var prefs = AltibbiTooltipsStateService.updateUserPreferences(patientA.id, {
    plainLanguageEnabled: false,
    preferredLanguage: "en"
  }, patientA);
  assert.strictEqual(prefs.plainLanguageEnabled, false);
  prefs.plainLanguageEnabled = true;
  assert.strictEqual(AltibbiTooltipsStateService.getUserPreferences(patientA.id, patientA).plainLanguageEnabled, false);
});

runTest("ALTI-TIP-STA-06: clearTooltipState purges state and preferences cleanly", function () {
  AltibbiTooltipsStateService.resetState();
  AltibbiTooltipsStateService.initializeTooltipState(patientA.id, {}, patientA);
  var res = AltibbiTooltipsStateService.clearTooltipState(patientA.id, patientA);
  assert.strictEqual(res.success, true);
  assert.strictEqual(AltibbiTooltipsStateService.getTooltipState(patientA.id, patientA), null);
});

runTest("ALTI-TIP-STA-07: HIPAA § 164.312 rejects unauthenticated callers with 401", function () {
  AltibbiTooltipsStateService.resetState();
  assert.throws(function () {
    AltibbiTooltipsStateService.initializeTooltipState(patientA.id, {}, null);
  }, function (err) {
    return err.statusCode === 401 && err.code === "AUTHENTICATION_REQUIRED";
  });
});

runTest("ALTI-TIP-STA-08: HIPAA § 164.312 rejects cross-patient & unassigned doctor with 403", function () {
  AltibbiTooltipsStateService.resetState();
  AltibbiTooltipsStateService.initializeTooltipState(patientA.id, {}, patientA);

  assert.throws(function () {
    AltibbiTooltipsStateService.getTooltipState(patientA.id, patientB);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.throws(function () {
    AltibbiTooltipsStateService.getTooltipState(patientA.id, doctorUnassigned);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.ok(AltibbiTooltipsStateService.getTooltipState(patientA.id, doctorAssigned));
});

runTest("ALTI-TIP-STA-09: Support role is read-only (403 on mutations) with Zero-PHI shielding", function () {
  AltibbiTooltipsStateService.resetState();
  AltibbiTooltipsStateService.initializeTooltipState(patientA.id, {
    customClinicalNotes: "سؤال طبي حساس"
  }, patientA);

  var supView = AltibbiTooltipsStateService.getTooltipState(patientA.id, supportUser);
  assert.strictEqual(supView.patientId, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView.customClinicalNotes, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView._phiRedacted, true);

  [
    function () { AltibbiTooltipsStateService.initializeTooltipState(patientA.id, {}, supportUser); },
    function () { AltibbiTooltipsStateService.recordTermView(patientA.id, "spo2", supportUser); },
    function () { AltibbiTooltipsStateService.toggleBookmarkTerm(patientA.id, "spo2", supportUser); },
    function () { AltibbiTooltipsStateService.updateUserPreferences(patientA.id, { autoShowTooltips: false }, supportUser); },
    function () { AltibbiTooltipsStateService.clearTooltipState(patientA.id, supportUser); }
  ].forEach(function (fn) {
    assert.throws(fn, function (err) {
      return err.statusCode === 403 && err.code === "FORBIDDEN_READ_ONLY_ROLE";
    });
  });
});

runTest("ALTI-TIP-STA-10: Audit trail logs view, bookmark, and preference events", function () {
  AltibbiTooltipsStateService.resetState();
  AltibbiTooltipsStateService.recordTermView(patientA.id, "spo2", patientA);
  AltibbiTooltipsStateService.toggleBookmarkTerm(patientA.id, "spo2", patientA);
  AltibbiTooltipsStateService.updateUserPreferences(patientA.id, { autoShowTooltips: true }, patientA);

  var types = AltibbiTooltipsStateService.getAuditTrail(patientA.id).map(function (e) { return e.eventType; });
  assert.ok(types.indexOf("ALTI_TIP_TERM_VIEWED") !== -1);
  assert.ok(types.indexOf("ALTI_TIP_BOOKMARK_TOGGLED") !== -1);
  assert.ok(types.indexOf("ALTI_TIP_PREFERENCES_UPDATED") !== -1);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Medical Tooltips Backend State Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL ALTIBBI MEDICAL TOOLTIPS BACKEND STATE TESTS PASSED (100%).\n");
}
