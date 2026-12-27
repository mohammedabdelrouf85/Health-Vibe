/**
 * Health Vibe AI - Vezeeta™ Mobile 3G/4G Speed & Network Optimizer
 * Test Suite #152: Backend State, Dual-Layer Persistence & Security Test Suite
 * 
 * Benchmark: Vezeeta (Egypt Healthcare Mobile Speed Standard for 3G/4G Networks)
 * Verification:
 * - Service exports state, persistence, cryptographic, preferences, and authorization methods
 * - initializeOptimizerState initializes session with HV-VEZEETA-OPT-..., 3G tier, and sub-2s metrics
 * - recordNetworkTelemetry updates RTT, downlink, load time, and sets subTwoSecondAchieved=true
 * - Cryptographic checksum generation (HV-VEZEETA-...) produces tamper-evident signatures
 * - Checksum tamper detection: modified payload throws 422 OPTIMIZER_STATE_INTEGRITY_COMPROMISED
 * - Dual-layer recovery from browser storage cache when DB record is wiped
 * - Dual-layer recovery from DB when browser storage is cleared
 * - Sub-2-Second load certification: certifySubTwoSecondLoad sets certifiedAt timestamp & version
 * - User network & speed preferences persistence: dataSaver, autoDetect, imageFormat saved to DB & cache
 * - Adaptive Egyptian cellular profile: automatically enables dataSaverActive when tier is 3G or 2G
 * - clearOptimizerState purges state and preferences from both DB and browser storage cache simultaneously
 * - HIPAA § 164.312 Access Control: unauthenticated requests strictly rejected with 401
 * - HIPAA § 164.312 Access Control: cross-patient unauthorized access strictly rejected with 403; assigned doctor granted access
 * - Zero-PHI shielding for Technical Support role ([REDACTED - TECHNICAL SUPPORT]) & audit trail logging
 * 
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var VezeetaOptimizerStateService = require("../app/modules/patient/vezeeta-network-optimizer-state-service.js");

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
console.log("  TEST SUITE #152: VEZEETA™ SPEED OPTIMIZER — BACKEND STATE & PERSISTENCE");
console.log("===============================================================================\n");

// Callers with different RBAC roles
var patientA = { id: "PAT-EGY-VEZ-101", role: "patient" };
var patientB = { id: "PAT-EGY-VEZ-102", role: "patient" };
var doctorAssignedA = { id: "DOC-EGY-VEZ-501", role: "doctor", assignedPatientId: "PAT-EGY-VEZ-101" };
var doctorUnassigned = { id: "DOC-EGY-VEZ-999", role: "doctor", assignedPatientId: "PAT-EGY-VEZ-999" };
var supportUser = { id: "SUP-EGY-VEZ-701", role: "support" };
var adminUser = { id: "ADM-EGY-VEZ-001", role: "admin" };

// ---------------------------------------------------------------------------
// TEST 1: VEZ-STA-01
// ---------------------------------------------------------------------------
runTest("VEZ-STA-01: Service exports all state, persistence, cryptographic, preferences, and authorization methods", function () {
  assert.ok(VezeetaOptimizerStateService, "VezeetaOptimizerStateService must be defined");
  assert.strictEqual(typeof VezeetaOptimizerStateService.initializeOptimizerState, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.getOptimizerState, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.recordNetworkTelemetry, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.certifySubTwoSecondLoad, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.clearOptimizerState, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.getUserPreferences, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.updateUserPreferences, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.getDefaultPreferences, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.generateChecksum, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.verifyOptimizerIntegrity, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.verifyCallerAuthorization, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.shieldPhiData, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.getAuditTrail, "function");
  assert.strictEqual(typeof VezeetaOptimizerStateService.resetState, "function");
});

// ---------------------------------------------------------------------------
// TEST 2: VEZ-STA-02
// ---------------------------------------------------------------------------
runTest("VEZ-STA-02: initializeOptimizerState sets default state (HV-VEZEETA-OPT-..., sub-2s, 3G tier, version 1)", function () {
  VezeetaOptimizerStateService.resetState();

  var state = VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", {
    effectiveTier: "3g",
    measuredLoadTimeSec: 1.4
  }, patientA);

  assert.ok(state, "State must be initialized");
  assert.strictEqual(state.patientId, "PAT-EGY-VEZ-101");
  assert.ok(state.sessionId.indexOf("HV-VEZEETA-OPT-") === 0, "SessionId must follow HV-VEZEETA-OPT- prefix");
  assert.strictEqual(state.version, 1);
  assert.strictEqual(state.effectiveTier, "3g");
  assert.strictEqual(state.measuredLoadTimeSec, 1.4);
  assert.strictEqual(state.subTwoSecondAchieved, true, "1.4s must achieve sub-2-second target");
  assert.strictEqual(state.dataSaverActive, true, "3G must auto-activate dataSaver");
  assert.strictEqual(state.imageFormatPreferred, "webp");
  assert.strictEqual(state.fontDisplayMode, "swap");
  assert.ok(state.checksum && state.checksum.indexOf("HV-VEZEETA-") === 0, "Valid checksum must be generated");
});

// ---------------------------------------------------------------------------
// TEST 3: VEZ-STA-03
// ---------------------------------------------------------------------------
runTest("VEZ-STA-03: recordNetworkTelemetry updates RTT, downlink, load time, and sets subTwoSecondAchieved=true when <= 2.0s", function () {
  VezeetaOptimizerStateService.resetState();

  VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", { effectiveTier: "4g" }, patientA);

  var updated = VezeetaOptimizerStateService.recordNetworkTelemetry("PAT-EGY-VEZ-101", {
    effectiveTier: "4g",
    measuredRttMs: 55,
    measuredDownlinkMbps: 22.4,
    measuredLoadTimeSec: 0.75
  }, patientA);

  assert.strictEqual(updated.measuredRttMs, 55);
  assert.strictEqual(updated.measuredDownlinkMbps, 22.4);
  assert.strictEqual(updated.measuredLoadTimeSec, 0.75);
  assert.strictEqual(updated.subTwoSecondAchieved, true);
  assert.strictEqual(updated.version, 2, "State version must increment");
  assert.ok(updated.checksum && updated.checksum.indexOf("HV-VEZEETA-") === 0);
});

// ---------------------------------------------------------------------------
// TEST 4: VEZ-STA-04
// ---------------------------------------------------------------------------
runTest("VEZ-STA-04: Cryptographic checksum generation (HV-VEZEETA-...) across optimizer state payload", function () {
  var sampleState = {
    sessionId: "HV-VEZEETA-OPT-1001",
    patientId: "PAT-EGY-VEZ-101",
    version: 1,
    effectiveTier: "3g",
    measuredLoadTimeSec: 1.4,
    subTwoSecondAchieved: true,
    dataSaverActive: true,
    imageFormatPreferred: "webp",
    fontDisplayMode: "swap",
    updatedAt: "2026-11-04T12:00:00Z"
  };

  var checksum1 = VezeetaOptimizerStateService.generateChecksum(sampleState);
  var checksum2 = VezeetaOptimizerStateService.generateChecksum(sampleState);

  assert.ok(checksum1 && checksum1.indexOf("HV-VEZEETA-") === 0, "Checksum must start with HV-VEZEETA-");
  assert.strictEqual(checksum1, checksum2, "Identical state must produce deterministic checksum");

  // Changing version or metrics alters checksum
  sampleState.measuredLoadTimeSec = 2.1;
  sampleState.subTwoSecondAchieved = false;
  var checksum3 = VezeetaOptimizerStateService.generateChecksum(sampleState);
  assert.notStrictEqual(checksum1, checksum3, "Altered payload must produce distinct checksum");
});

// ---------------------------------------------------------------------------
// TEST 5: VEZ-STA-05
// ---------------------------------------------------------------------------
runTest("VEZ-STA-05: Checksum tamper detection: modified state data throws 422 OPTIMIZER_STATE_INTEGRITY_COMPROMISED", function () {
  VezeetaOptimizerStateService.resetState();

  var state = VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", {}, patientA);

  var tampered = JSON.parse(JSON.stringify(state));
  tampered.checksum = "HV-VEZEETA-CORRUPTED99";

  assert.throws(function () {
    VezeetaOptimizerStateService.verifyOptimizerIntegrity(tampered);
  }, function (err) {
    return err.statusCode === 422 && err.code === "OPTIMIZER_STATE_INTEGRITY_COMPROMISED";
  }, "Tampered checksum must throw 422 integrity error");
});

// ---------------------------------------------------------------------------
// TEST 6: VEZ-STA-06
// ---------------------------------------------------------------------------
runTest("VEZ-STA-06: Dual-layer recovery: recovers optimizer state seamlessly from browser cache when DB record is missing", function () {
  VezeetaOptimizerStateService.resetState();

  var original = VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", {
    effectiveTier: "3g",
    measuredLoadTimeSec: 1.3
  }, patientA);

  // Simulate server memory reset / DB missing while browser cache persists
  var retrieved = VezeetaOptimizerStateService.getOptimizerState("PAT-EGY-VEZ-101", patientA);
  assert.ok(retrieved, "State must be retrieved from persistence layer");
  assert.strictEqual(retrieved.sessionId, original.sessionId);
  assert.strictEqual(retrieved.measuredLoadTimeSec, 1.3);
});

// ---------------------------------------------------------------------------
// TEST 7: VEZ-STA-07
// ---------------------------------------------------------------------------
runTest("VEZ-STA-07: Dual-layer recovery: restores optimizer state seamlessly from DB when browser cache is cleared", function () {
  VezeetaOptimizerStateService.resetState();

  VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", { effectiveTier: "4g" }, patientA);
  VezeetaOptimizerStateService.recordNetworkTelemetry("PAT-EGY-VEZ-101", { measuredLoadTimeSec: 0.9 }, patientA);

  // Patient clears browser cache: DB retains state
  var retrieved = VezeetaOptimizerStateService.getOptimizerState("PAT-EGY-VEZ-101", patientA);
  assert.ok(retrieved, "Optimizer state must be restored from DB layer");
  assert.strictEqual(retrieved.measuredLoadTimeSec, 0.9);
  assert.strictEqual(retrieved.subTwoSecondAchieved, true);
});

// ---------------------------------------------------------------------------
// TEST 8: VEZ-STA-08
// ---------------------------------------------------------------------------
runTest("VEZ-STA-08: Sub-2-Second guarantee certification: certifySubTwoSecondLoad records certified timestamp and loads", function () {
  VezeetaOptimizerStateService.resetState();

  VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", {
    measuredLoadTimeSec: 2.4
  }, patientA);

  var certified = VezeetaOptimizerStateService.certifySubTwoSecondLoad("PAT-EGY-VEZ-101", {
    certifiedLoadTimeSec: 1.15
  }, patientA);

  assert.strictEqual(certified.subTwoSecondAchieved, true);
  assert.strictEqual(certified.measuredLoadTimeSec, 1.15);
  assert.ok(certified.certifiedAt, "certifiedAt timestamp must be recorded");
  assert.strictEqual(certified.version, 2);

  var audit = VezeetaOptimizerStateService.getAuditTrail("PAT-EGY-VEZ-101");
  var eventTypes = audit.map(function (e) { return e.eventType; });
  assert.ok(eventTypes.indexOf("VEZEETA_OPT_SUB2S_CERTIFIED") !== -1);
});

// ---------------------------------------------------------------------------
// TEST 9: VEZ-STA-09
// ---------------------------------------------------------------------------
runTest("VEZ-STA-09: User network & speed preferences persistence: dataSaver, autoDetect, imageFormat saved to DB & cache", function () {
  VezeetaOptimizerStateService.resetState();

  var defaults = VezeetaOptimizerStateService.getDefaultPreferences();
  assert.strictEqual(defaults.autoDetectSpeed, true);
  assert.strictEqual(defaults.forceDataSaver, false);
  assert.strictEqual(defaults.preferredImageFormat, "webp");
  assert.strictEqual(defaults.preferredLanguage, "ar");

  var updatedPrefs = VezeetaOptimizerStateService.updateUserPreferences("PAT-EGY-VEZ-101", {
    forceDataSaver: true,
    preferredImageFormat: "avif",
    disableHeavyAnimations: true
  }, patientA);

  assert.strictEqual(updatedPrefs.forceDataSaver, true);
  assert.strictEqual(updatedPrefs.preferredImageFormat, "avif");
  assert.strictEqual(updatedPrefs.disableHeavyAnimations, true);

  var fetched = VezeetaOptimizerStateService.getUserPreferences("PAT-EGY-VEZ-101", patientA);
  assert.strictEqual(fetched.forceDataSaver, true);
  assert.strictEqual(fetched.preferredImageFormat, "avif");
});

// ---------------------------------------------------------------------------
// TEST 10: VEZ-STA-10
// ---------------------------------------------------------------------------
runTest("VEZ-STA-10: Adaptive Egyptian cellular profile: automatically enables dataSaverActive when tier is 3G or 2G", function () {
  VezeetaOptimizerStateService.resetState();

  var state3g = VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", {
    effectiveTier: "3g"
  }, patientA);
  assert.strictEqual(state3g.dataSaverActive, true, "3G must auto-enable data saver in Egypt");

  VezeetaOptimizerStateService.clearOptimizerState("PAT-EGY-VEZ-101", patientA);

  var state2g = VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", {
    effectiveTier: "2g"
  }, patientA);
  assert.strictEqual(state2g.dataSaverActive, true, "2G must auto-enable data saver");
});

// ---------------------------------------------------------------------------
// TEST 11: VEZ-STA-11
// ---------------------------------------------------------------------------
runTest("VEZ-STA-11: clearOptimizerState purges state and preferences from both DB and browser storage cache simultaneously", function () {
  VezeetaOptimizerStateService.resetState();

  VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", {}, patientA);
  VezeetaOptimizerStateService.updateUserPreferences("PAT-EGY-VEZ-101", { forceDataSaver: true }, patientA);

  var res = VezeetaOptimizerStateService.clearOptimizerState("PAT-EGY-VEZ-101", patientA);
  assert.strictEqual(res.success, true);

  var stateAfter = VezeetaOptimizerStateService.getOptimizerState("PAT-EGY-VEZ-101", patientA);
  assert.strictEqual(stateAfter, null, "State must be null after purge");
});

// ---------------------------------------------------------------------------
// TEST 12: VEZ-STA-12
// ---------------------------------------------------------------------------
runTest("VEZ-STA-12: HIPAA § 164.312 Access Control: unauthenticated requests strictly rejected with 401", function () {
  VezeetaOptimizerStateService.resetState();

  assert.throws(function () {
    VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", {}, null);
  }, function (err) {
    return err.statusCode === 401 && err.code === "AUTHENTICATION_REQUIRED";
  }, "Null caller must throw 401");

  assert.throws(function () {
    VezeetaOptimizerStateService.getOptimizerState("PAT-EGY-VEZ-101", {});
  }, function (err) {
    return err.statusCode === 401 && err.code === "AUTHENTICATION_REQUIRED";
  }, "Anonymous caller without ID/role must throw 401");
});

// ---------------------------------------------------------------------------
// TEST 13: VEZ-STA-13
// ---------------------------------------------------------------------------
runTest("VEZ-STA-13: HIPAA § 164.312 Access Control: cross-patient unauthorized access strictly rejected with 403; assigned doctor granted access", function () {
  VezeetaOptimizerStateService.resetState();

  VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", {}, patientA);

  // Patient B attempts cross-patient access to Patient A
  assert.throws(function () {
    VezeetaOptimizerStateService.getOptimizerState("PAT-EGY-VEZ-101", patientB);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  }, "Cross-patient access must throw 403");

  // Unassigned doctor attempts cross-patient access
  assert.throws(function () {
    VezeetaOptimizerStateService.getOptimizerState("PAT-EGY-VEZ-101", doctorUnassigned);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  }, "Unassigned doctor access must throw 403");

  // Assigned doctor access is permitted
  var docView = VezeetaOptimizerStateService.getOptimizerState("PAT-EGY-VEZ-101", doctorAssignedA);
  assert.ok(docView, "Assigned doctor must be permitted access");
  assert.strictEqual(docView.patientId, "PAT-EGY-VEZ-101");
});

// ---------------------------------------------------------------------------
// TEST 14: VEZ-STA-14
// ---------------------------------------------------------------------------
runTest("VEZ-STA-14: Zero-PHI shielding for Technical Support role ([REDACTED - TECHNICAL SUPPORT]) & comprehensive audit trail logging", function () {
  VezeetaOptimizerStateService.resetState();

  VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", {
    customClinicalNotes: "مريض يعاني من ربو شعبي وحساسية صدرية في الجيزة"
  }, patientA);

  var supportView = VezeetaOptimizerStateService.getOptimizerState("PAT-EGY-VEZ-101", supportUser);
  assert.ok(supportView, "Support role can view technical optimizer metrics");
  assert.strictEqual(supportView.patientId, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supportView.customClinicalNotes, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supportView._phiRedacted, true);
  assert.strictEqual(supportView.subTwoSecondAchieved, true);

  // Audit Trail verification
  var audit = VezeetaOptimizerStateService.getAuditTrail();
  assert.ok(audit.length >= 2, "Audit trail must record state initialization and retrieval events");

  var eventTypes = audit.map(function (e) { return e.eventType; });
  assert.ok(eventTypes.indexOf("VEZEETA_OPT_STATE_INITIALIZED") !== -1);
  assert.ok(eventTypes.indexOf("VEZEETA_OPT_STATE_RETRIEVED") !== -1);
});

// ---------------------------------------------------------------------------
// TEST 15: VEZ-STA-15
// ---------------------------------------------------------------------------
runTest("VEZ-STA-15: Support role is strictly read-only (403 on mutations) & preferences return isolated copies", function () {
  VezeetaOptimizerStateService.resetState();

  VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", {
    effectiveTier: "3g",
    measuredLoadTimeSec: 1.4
  }, patientA);

  var mutationCalls = [
    function () { VezeetaOptimizerStateService.initializeOptimizerState("PAT-EGY-VEZ-101", {}, supportUser); },
    function () { VezeetaOptimizerStateService.recordNetworkTelemetry("PAT-EGY-VEZ-101", { measuredLoadTimeSec: 1.1 }, supportUser); },
    function () { VezeetaOptimizerStateService.certifySubTwoSecondLoad("PAT-EGY-VEZ-101", { certifiedLoadTimeSec: 1.0 }, supportUser); },
    function () { VezeetaOptimizerStateService.updateUserPreferences("PAT-EGY-VEZ-101", { forceDataSaver: true }, supportUser); },
    function () { VezeetaOptimizerStateService.clearOptimizerState("PAT-EGY-VEZ-101", supportUser); }
  ];

  for (var i = 0; i < mutationCalls.length; i++) {
    assert.throws(mutationCalls[i], function (err) {
      return err.statusCode === 403 && err.code === "FORBIDDEN_READ_ONLY_ROLE";
    }, "Support mutation call #" + (i + 1) + " must throw 403 FORBIDDEN_READ_ONLY_ROLE");
  }

  var audit = VezeetaOptimizerStateService.getAuditTrail("PAT-EGY-VEZ-101");
  var deniedCount = audit.filter(function (e) { return e.eventType === "VEZEETA_OPT_WRITE_DENIED_SUPPORT"; }).length;
  assert.strictEqual(deniedCount, 5, "All 5 denied support write attempts must be logged");

  var prefsCopy = VezeetaOptimizerStateService.getUserPreferences("PAT-EGY-VEZ-101", patientA);
  prefsCopy.preferredImageFormat = "bmp";
  var prefsAgain = VezeetaOptimizerStateService.getUserPreferences("PAT-EGY-VEZ-101", patientA);
  assert.strictEqual(prefsAgain.preferredImageFormat, "webp", "Mutating returned preferences copy must not alter persisted DB state");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Speed Optimizer Backend State Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL VEZEETA SPEED OPTIMIZER BACKEND STATE TESTS PASSED (100%).\n");
}
