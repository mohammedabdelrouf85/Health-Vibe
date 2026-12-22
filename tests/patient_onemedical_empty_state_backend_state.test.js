/**
 * Health Vibe AI - One Medical™ Welcome Empty States UX
 * Test Suite #172: Backend State, Dual-Layer Persistence & Security Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var OneMedicalEmptyStateService = require("../app/modules/patient/onemedical-empty-state-service.js");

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
console.log("  TEST SUITE #172: ONE MEDICAL™ EMPTY STATES UX — BACKEND STATE & SECURITY");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-OME-101", role: "patient" };
var patientB = { id: "PAT-EGY-OME-102", role: "patient" };
var doctorAssigned = { id: "DOC-EGY-OME-501", role: "doctor", assignedPatientId: "PAT-EGY-OME-101" };
var doctorUnassigned = { id: "DOC-EGY-OME-999", role: "doctor", assignedPatientId: "PAT-EGY-OME-999" };
var supportUser = { id: "SUP-EGY-OME-701", role: "support" };

runTest("OM-EMP-STA-01: Exports all state, preferences, crypto, and security methods", function () {
  ["initializeEmptyState", "getEmptyState", "updateEmptyState", "clearEmptyState",
   "getUserPreferences", "updateUserPreferences", "getDefaultPreferences",
   "generateChecksum", "verifyEmptyStateIntegrity", "verifyCallerAuthorization",
   "shieldPhiData", "getAuditTrail", "resetState"].forEach(function (fnName) {
    assert.strictEqual(typeof OneMedicalEmptyStateService[fnName], "function");
  });
});

runTest("OM-EMP-STA-02: initializeEmptyState sets HV-OM-EMP-... sessionId & checksum", function () {
  OneMedicalEmptyStateService.resetState();
  var state = OneMedicalEmptyStateService.initializeEmptyState(patientA.id, {}, patientA);
  assert.ok(state.sessionId.indexOf("HV-OM-EMP-") === 0);
  assert.strictEqual(state.activeScreen, "assessments");
  assert.strictEqual(state.dismissed, false);
  assert.ok(state.checksum.indexOf("HV-OM-EMP-") === 0);
});

runTest("OM-EMP-STA-03: updateEmptyState persists dismiss and firstAssessmentStarted flags", function () {
  OneMedicalEmptyStateService.resetState();
  OneMedicalEmptyStateService.initializeEmptyState(patientA.id, {}, patientA);
  var updated = OneMedicalEmptyStateService.updateEmptyState(patientA.id, {
    activeScreen: "reports",
    dismissed: true,
    firstAssessmentStarted: true
  }, patientA);
  assert.strictEqual(updated.activeScreen, "reports");
  assert.strictEqual(updated.dismissed, true);
  assert.strictEqual(updated.firstAssessmentStarted, true);
  assert.strictEqual(updated.version, 2);
});

runTest("OM-EMP-STA-04: Tampered checksum throws 422 EMPTY_STATE_INTEGRITY_COMPROMISED", function () {
  OneMedicalEmptyStateService.resetState();
  var state = OneMedicalEmptyStateService.initializeEmptyState(patientA.id, {}, patientA);
  state.dismissed = true;
  assert.throws(function () {
    OneMedicalEmptyStateService.verifyEmptyStateIntegrity(state);
  }, function (err) {
    return err.statusCode === 422 && err.code === "EMPTY_STATE_INTEGRITY_COMPROMISED";
  });
});

runTest("OM-EMP-STA-05: User preferences persist and return isolated copies", function () {
  OneMedicalEmptyStateService.resetState();
  var prefs = OneMedicalEmptyStateService.updateUserPreferences(patientA.id, {
    showWelcomeGuides: false,
    preferredLanguage: "en"
  }, patientA);
  assert.strictEqual(prefs.showWelcomeGuides, false);
  prefs.showWelcomeGuides = true;
  assert.strictEqual(OneMedicalEmptyStateService.getUserPreferences(patientA.id, patientA).showWelcomeGuides, false);
});

runTest("OM-EMP-STA-06: clearEmptyState purges state and preferences cleanly", function () {
  OneMedicalEmptyStateService.resetState();
  OneMedicalEmptyStateService.initializeEmptyState(patientA.id, {}, patientA);
  var res = OneMedicalEmptyStateService.clearEmptyState(patientA.id, patientA);
  assert.strictEqual(res.success, true);
  assert.strictEqual(OneMedicalEmptyStateService.getEmptyState(patientA.id, patientA), null);
});

runTest("OM-EMP-STA-07: HIPAA § 164.312 rejects unauthenticated callers with 401", function () {
  OneMedicalEmptyStateService.resetState();
  assert.throws(function () {
    OneMedicalEmptyStateService.initializeEmptyState(patientA.id, {}, null);
  }, function (err) {
    return err.statusCode === 401 && err.code === "AUTHENTICATION_REQUIRED";
  });
});

runTest("OM-EMP-STA-08: HIPAA § 164.312 rejects cross-patient & unassigned doctor with 403", function () {
  OneMedicalEmptyStateService.resetState();
  OneMedicalEmptyStateService.initializeEmptyState(patientA.id, {}, patientA);

  assert.throws(function () {
    OneMedicalEmptyStateService.getEmptyState(patientA.id, patientB);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.throws(function () {
    OneMedicalEmptyStateService.getEmptyState(patientA.id, doctorUnassigned);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.ok(OneMedicalEmptyStateService.getEmptyState(patientA.id, doctorAssigned));
});

runTest("OM-EMP-STA-09: Support role is read-only (403 on mutations) with Zero-PHI shielding", function () {
  OneMedicalEmptyStateService.resetState();
  OneMedicalEmptyStateService.initializeEmptyState(patientA.id, {
    customClinicalNotes: "بيانات سريرية حساسة"
  }, patientA);

  var supView = OneMedicalEmptyStateService.getEmptyState(patientA.id, supportUser);
  assert.strictEqual(supView.patientId, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView.customClinicalNotes, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView._phiRedacted, true);

  [
    function () { OneMedicalEmptyStateService.initializeEmptyState(patientA.id, {}, supportUser); },
    function () { OneMedicalEmptyStateService.updateEmptyState(patientA.id, { dismissed: true }, supportUser); },
    function () { OneMedicalEmptyStateService.updateUserPreferences(patientA.id, { showWelcomeGuides: false }, supportUser); },
    function () { OneMedicalEmptyStateService.clearEmptyState(patientA.id, supportUser); }
  ].forEach(function (fn) {
    assert.throws(fn, function (err) {
      return err.statusCode === 403 && err.code === "FORBIDDEN_READ_ONLY_ROLE";
    });
  });
});

runTest("OM-EMP-STA-10: Audit trail logs initialize, update, retrieve, and preference events", function () {
  OneMedicalEmptyStateService.resetState();
  OneMedicalEmptyStateService.initializeEmptyState(patientA.id, {}, patientA);
  OneMedicalEmptyStateService.getEmptyState(patientA.id, patientA);
  OneMedicalEmptyStateService.updateEmptyState(patientA.id, { dismissed: true }, patientA);
  OneMedicalEmptyStateService.updateUserPreferences(patientA.id, { showWelcomeGuides: false }, patientA);

  var types = OneMedicalEmptyStateService.getAuditTrail(patientA.id).map(function (e) { return e.eventType; });
  assert.ok(types.indexOf("OM_EMP_STATE_INITIALIZED") !== -1);
  assert.ok(types.indexOf("OM_EMP_STATE_RETRIEVED") !== -1);
  assert.ok(types.indexOf("OM_EMP_STATE_UPDATED") !== -1);
  assert.ok(types.indexOf("OM_EMP_PREFERENCES_UPDATED") !== -1);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  One Medical Empty States Backend State Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL ONE MEDICAL EMPTY STATES BACKEND STATE TESTS PASSED (100%).\n");
}
