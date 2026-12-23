/**
 * HealthVibe — Clinical Reporting Platform & Patient Mobile Experience
 * Test Suite #132: Buoy Health™ Step Progress — Backend, State & Persistence
 * 
 * Benchmark: Buoy Health (Buoy™ AI Clinical Triage & Intake State Architecture)
 * Priority: P2 High Priority | Backend / Security | State & Persistence
 * 
 * Verifies:
 * 1.  BUOY-STA-01: Service exports all state, dual-layer storage, cryptographic, and authorization methods.
 * 2.  BUOY-STA-02: Initial session creation assigns unique session ID, Step 1, 25% progress, and 4 mins remaining.
 * 3.  BUOY-STA-03: Step progress persistence updates currentStep, completedSteps, and recalculates percentage (Step 2 = 50%).
 * 4.  BUOY-STA-04: Answers and symptoms merging persists patient input across steps without data loss.
 * 5.  BUOY-STA-05: Anti-abandonment recovery & resume (resumeAssessmentSession returns exact step and pre-fills answers).
 * 6.  BUOY-STA-06: Assessment completion sets status="completed", percentage=100, and completedSteps=[1,2,3,4].
 * 7.  BUOY-STA-07: Dual-layer persistence syncs state to both database and client browser storage (localStorage).
 * 8.  BUOY-STA-08: Bidirectional cache reconciliation (syncBrowserState selects latest timestamp and verifies checksum).
 * 9.  BUOY-STA-09: Cryptographic integrity checksum (HV-BUOY-...) detects tampered payloads and rejects corrupted cache.
 * 10. BUOY-STA-10: Strict Anti-XSS sanitization on custom text answers, symptoms, and clinical notes.
 * 11. BUOY-STA-11: Access Control — Legitimate patient account owner can read, save, and resume their assessment.
 * 12. BUOY-STA-12: Access Control — Unauthenticated caller is rejected with 401 AUTHENTICATION_REQUIRED.
 * 13. BUOY-STA-13: Access Control — Cross-patient boundary violation is rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 14. BUOY-STA-14: Zero-PHI shielding for Technical Support role ([REDACTED - TECHNICAL SUPPORT]) & audit trail logging.
 * 
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var BuoyStepStateService = require("../app/modules/patient/buoy-step-state-service.js");

var passCount = 0;
var failCount = 0;

function runTest(testName, fn) {
  try {
    fn();
    console.log("  ✓ PASS: " + testName);
    passCount++;
  } catch (err) {
    console.error("  ✗ FAIL: " + testName);
    console.error("    " + err.message);
    if (err.stack) {
      console.error(err.stack.split("\n").slice(0, 3).join("\n"));
    }
    failCount++;
  }
}

console.log("===============================================================================");
console.log("  TEST SUITE #132: BUOY HEALTH™ STEP PROGRESS — BACKEND, STATE & PERSISTENCE");
console.log("===============================================================================\n");

// Reset DB before testing
BuoyStepStateService.resetDatabase();

// ---------------------------------------------------------------------------
// TEST 1: BUOY-STA-01
// ---------------------------------------------------------------------------
runTest("BUOY-STA-01: Service exports all state, dual-layer storage, cryptographic, and authorization methods", function () {
  assert.ok(BuoyStepStateService, "Service must exist");
  assert.strictEqual(typeof BuoyStepStateService.getAssessmentSession, "function");
  assert.strictEqual(typeof BuoyStepStateService.saveStepProgress, "function");
  assert.strictEqual(typeof BuoyStepStateService.resumeAssessmentSession, "function");
  assert.strictEqual(typeof BuoyStepStateService.completeAssessmentSession, "function");
  assert.strictEqual(typeof BuoyStepStateService.saveToBrowserStorage, "function");
  assert.strictEqual(typeof BuoyStepStateService.loadFromBrowserStorage, "function");
  assert.strictEqual(typeof BuoyStepStateService.clearBrowserStorage, "function");
  assert.strictEqual(typeof BuoyStepStateService.syncBrowserState, "function");
  assert.strictEqual(typeof BuoyStepStateService.generateChecksum, "function");
  assert.strictEqual(typeof BuoyStepStateService.verifyCallerAuthorization, "function");
  assert.strictEqual(typeof BuoyStepStateService.getAuditTrail, "function");
  assert.strictEqual(typeof BuoyStepStateService.resetDatabase, "function");
});

// ---------------------------------------------------------------------------
// TEST 2: BUOY-STA-02
// ---------------------------------------------------------------------------
runTest("BUOY-STA-02: Initial session creation assigns unique session ID, Step 1, 25% progress, and 4 mins remaining", function () {
  var caller = { id: "pat_buoy_01", role: "patient" };
  var session = BuoyStepStateService.getAssessmentSession("pat_buoy_01", caller);

  assert.ok(session, "Must return initial session");
  assert.ok(session.sessionId.indexOf("BUOY-SESS-") === 0, "Session ID format BUOY-SESS-YYYYMMDD-XXXX");
  assert.strictEqual(session.patientId, "pat_buoy_01");
  assert.strictEqual(session.currentStep, 1);
  assert.strictEqual(session.totalSteps, 4);
  assert.strictEqual(session.percentage, 25);
  assert.strictEqual(session.estimatedMinsRemaining, 4);
  assert.strictEqual(session.status, "in_progress");
  assert.ok(session.checksum.indexOf("HV-BUOY-") === 0, "Checksum prefix HV-BUOY-");
});

// ---------------------------------------------------------------------------
// TEST 3: BUOY-STA-03
// ---------------------------------------------------------------------------
runTest("BUOY-STA-03: Step progress persistence updates currentStep, completedSteps, and recalculates percentage (Step 2 = 50%)", function () {
  var caller = { id: "pat_buoy_01", role: "patient" };
  var updated = BuoyStepStateService.saveStepProgress("pat_buoy_01", {
    step: 2,
    markCompletedStep: 1,
    answers: { chief_symptom: "shortness_of_breath" }
  }, caller);

  assert.strictEqual(updated.currentStep, 2);
  assert.strictEqual(updated.percentage, 50);
  assert.deepStrictEqual(updated.completedSteps, [1]);
  assert.strictEqual(updated.estimatedMinsRemaining, 3);
  assert.strictEqual(updated.answers.chief_symptom, "shortness_of_breath");
});

// ---------------------------------------------------------------------------
// TEST 4: BUOY-STA-04
// ---------------------------------------------------------------------------
runTest("BUOY-STA-04: Answers and symptoms merging persists patient input across steps without data loss", function () {
  var caller = { id: "pat_buoy_01", role: "patient" };
  var step3 = BuoyStepStateService.saveStepProgress("pat_buoy_01", {
    step: 3,
    answers: { duration: "less_than_24h", severity_rating: "severe" }
  }, caller);

  assert.strictEqual(step3.currentStep, 3);
  assert.strictEqual(step3.percentage, 75);
  // Prior answer must still exist!
  assert.strictEqual(step3.answers.chief_symptom, "shortness_of_breath");
  assert.strictEqual(step3.answers.duration, "less_than_24h");
  assert.strictEqual(step3.answers.severity_rating, "severe");
});

// ---------------------------------------------------------------------------
// TEST 5: BUOY-STA-05
// ---------------------------------------------------------------------------
runTest("BUOY-STA-05: Anti-abandonment recovery & resume (resumeAssessmentSession returns exact step and pre-fills answers)", function () {
  var caller = { id: "pat_buoy_01", role: "patient" };
  var resumed = BuoyStepStateService.resumeAssessmentSession("pat_buoy_01", caller);

  assert.strictEqual(resumed.success, true);
  assert.strictEqual(resumed.resumeStep, 3, "Must resume at step 3 where patient left off");
  assert.strictEqual(resumed.percentage, 75);
  assert.strictEqual(resumed.isRecovered, true, "Must be flagged as recovered session");
  assert.strictEqual(resumed.savedAnswers.chief_symptom, "shortness_of_breath");
});

// ---------------------------------------------------------------------------
// TEST 6: BUOY-STA-06
// ---------------------------------------------------------------------------
runTest("BUOY-STA-06: Assessment completion sets status='completed', percentage=100, and completedSteps=[1,2,3,4]", function () {
  var caller = { id: "pat_buoy_01", role: "patient" };
  var completed = BuoyStepStateService.completeAssessmentSession("pat_buoy_01", caller);

  assert.strictEqual(completed.status, "completed");
  assert.strictEqual(completed.currentStep, 4);
  assert.strictEqual(completed.percentage, 100);
  assert.deepStrictEqual(completed.completedSteps, [1, 2, 3, 4]);
});

// ---------------------------------------------------------------------------
// TEST 7: BUOY-STA-07
// ---------------------------------------------------------------------------
runTest("BUOY-STA-07: Dual-layer persistence syncs state to both database and client browser storage (localStorage)", function () {
  var cached = BuoyStepStateService.loadFromBrowserStorage("pat_buoy_01");
  assert.ok(cached, "Browser storage must hold cached session state");
  assert.strictEqual(cached.patientId, "pat_buoy_01");
  assert.strictEqual(cached.status, "completed");
  assert.strictEqual(cached.percentage, 100);
});

// ---------------------------------------------------------------------------
// TEST 8: BUOY-STA-08
// ---------------------------------------------------------------------------
runTest("BUOY-STA-08: Bidirectional cache reconciliation (syncBrowserState selects latest timestamp and verifies checksum)", function () {
  var caller = { id: "pat_buoy_02", role: "patient" };
  BuoyStepStateService.saveStepProgress("pat_buoy_02", { step: 2, answers: { symptom: "fever" } }, caller);

  // Modify local storage with newer timestamp and valid checksum
  var localState = BuoyStepStateService.loadFromBrowserStorage("pat_buoy_02");
  localState.answers.fever_temp = "38.5";
  localState.updatedAt = new Date(Date.now() + 5000).toISOString();
  localState.checksum = BuoyStepStateService.generateChecksum(localState);
  BuoyStepStateService.saveToBrowserStorage("pat_buoy_02", localState);

  // Sync
  var reconciled = BuoyStepStateService.syncBrowserState("pat_buoy_02", caller);
  assert.strictEqual(reconciled.answers.fever_temp, "38.5", "Reconciled state must incorporate newer browser answers");
});

// ---------------------------------------------------------------------------
// TEST 9: BUOY-STA-09
// ---------------------------------------------------------------------------
runTest("BUOY-STA-09: Cryptographic integrity checksum (HV-BUOY-...) detects tampered payloads and rejects corrupted cache", function () {
  var caller = { id: "pat_buoy_02", role: "patient" };
  var localState = BuoyStepStateService.loadFromBrowserStorage("pat_buoy_02");

  // Malicious tampering without updating checksum
  localState.percentage = 999;
  BuoyStepStateService.saveToBrowserStorage("pat_buoy_02", localState);

  // Sync should detect corrupted checksum and fallback to legitimate DB state
  var reconciled = BuoyStepStateService.syncBrowserState("pat_buoy_02", caller);
  assert.notStrictEqual(reconciled.percentage, 999, "Tampered percentage must be discarded");
});

// ---------------------------------------------------------------------------
// TEST 10: BUOY-STA-10
// ---------------------------------------------------------------------------
runTest("BUOY-STA-10: Strict Anti-XSS sanitization on custom text answers, symptoms, and clinical notes", function () {
  var caller = { id: "pat_buoy_03", role: "patient" };
  var dirtyAnswers = {
    notes: 'Severe chest tightness <script>alert("XSS")</script>',
    custom_doctor: 'Dr. John <img src=x onerror=alert(1)>'
  };

  var saved = BuoyStepStateService.saveStepProgress("pat_buoy_03", {
    step: 1,
    answers: dirtyAnswers
  }, caller);

  assert.strictEqual(saved.answers.notes.indexOf("<script>"), -1, "Raw script tags must not exist");
  assert.ok(saved.answers.notes.indexOf("&lt;script&gt;") !== -1, "Script tags must be entity escaped");
  assert.strictEqual(saved.answers.custom_doctor.indexOf("<img"), -1, "Raw image tags must not exist");
});

// ---------------------------------------------------------------------------
// TEST 11: BUOY-STA-11
// ---------------------------------------------------------------------------
runTest("BUOY-STA-11: Access Control — Legitimate patient account owner can read, save, and resume their assessment", function () {
  var ownerCaller = { id: "pat_buoy_04", role: "patient" };
  var saved = BuoyStepStateService.saveStepProgress("pat_buoy_04", { step: 2 }, ownerCaller);
  assert.strictEqual(saved.patientId, "pat_buoy_04");

  var retrieved = BuoyStepStateService.getAssessmentSession("pat_buoy_04", ownerCaller);
  assert.strictEqual(retrieved.patientId, "pat_buoy_04");
  assert.strictEqual(retrieved.currentStep, 2);
});

// ---------------------------------------------------------------------------
// TEST 12: BUOY-STA-12
// ---------------------------------------------------------------------------
runTest("BUOY-STA-12: Access Control — Unauthenticated caller is rejected with 401 AUTHENTICATION_REQUIRED", function () {
  assert.throws(function () {
    BuoyStepStateService.getAssessmentSession("pat_buoy_04", null);
  }, function (err) {
    return err.code === 401 || err.statusCode === 401;
  }, "Unauthenticated caller must be rejected with 401");

  assert.throws(function () {
    BuoyStepStateService.saveStepProgress("pat_buoy_04", { step: 3 }, {});
  }, function (err) {
    return err.code === 401 || err.statusCode === 401;
  }, "Anonymous caller must be rejected with 401");
});

// ---------------------------------------------------------------------------
// TEST 13: BUOY-STA-13
// ---------------------------------------------------------------------------
runTest("BUOY-STA-13: Access Control — Cross-patient boundary violation is rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  var attackerCaller = { id: "pat_attacker_99", role: "patient" };

  assert.throws(function () {
    BuoyStepStateService.getAssessmentSession("pat_buoy_04", attackerCaller);
  }, function (err) {
    return err.code === 403 || err.statusCode === 403;
  }, "Cross-patient read must throw 403");

  assert.throws(function () {
    BuoyStepStateService.saveStepProgress("pat_buoy_04", { step: 3 }, attackerCaller);
  }, function (err) {
    return err.code === 403 || err.statusCode === 403;
  }, "Cross-patient write must throw 403");
});

// ---------------------------------------------------------------------------
// TEST 14: BUOY-STA-14
// ---------------------------------------------------------------------------
runTest("BUOY-STA-14: Zero-PHI shielding for Technical Support role ([REDACTED - TECHNICAL SUPPORT]) & audit trail logging", function () {
  var ownerCaller = { id: "pat_buoy_05", role: "patient" };
  BuoyStepStateService.saveStepProgress("pat_buoy_05", {
    step: 2,
    answers: { confidential_symptom: "Severe Dyspnea during sleep", notes: "Patient history of asthma" }
  }, ownerCaller);

  // Support caller accesses record
  var supportCaller = { id: "supp_agent_01", role: "support" };
  var shielded = BuoyStepStateService.getAssessmentSession("pat_buoy_05", supportCaller);

  assert.strictEqual(shielded._phiRedacted, true, "Must flag _phiRedacted: true");
  assert.strictEqual(shielded.answers.confidential_symptom, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(shielded.answers.notes, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(shielded.currentStep, 2, "Technical support can still see progress step");
  assert.strictEqual(shielded.percentage, 50, "Technical support can still see completion percentage");

  // Check Audit Trail
  var audit = BuoyStepStateService.getAuditTrail("pat_buoy_05", ownerCaller);
  assert.ok(audit.length >= 1, "Audit events must be recorded");
  var hasStepSavedEvent = audit.some(function (e) { return e.eventType === "BUOY_STEP_SAVED"; });
  assert.strictEqual(hasStepSavedEvent, true, "BUOY_STEP_SAVED event must be logged");
});

// ---------------------------------------------------------------------------
// SUMMARY
// ---------------------------------------------------------------------------
console.log("\n===============================================================================");
console.log("  TEST RESULTS: " + passCount + " PASSED, " + failCount + " FAILED (TOTAL 14)");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}

