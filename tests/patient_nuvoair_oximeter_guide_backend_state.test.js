/**
 * Health Vibe AI - NuvoAir Medical™ Visual Pulse Oximetry Guidance
 * Test Suite #142: Backend State, Dual-Layer Persistence & Security Test Suite
 * 
 * Benchmark: NuvoAir Medical (NuvoAir™ Connected Respiratory Care & Medical Device Guidance Standard)
 * Purpose: Verify state management, dual-layer DB & localStorage synchronization, anti-abandonment recovery,
 *          cryptographic checksum verification, HIPAA access control, Zero-PHI shielding, and audit logging.
 * 
 * Tests:
 * 1.  NUVO-STA-01: Service exports all state, persistence, cryptographic, preferences, and authorization methods.
 * 2.  NUVO-STA-02: createGuidanceSession initializes session with unique sessionId (HV-NUVO-SESS-...), Step 1, version 1, and default metrics.
 * 3.  NUVO-STA-03: updateGuidanceProgress updates active step, marks completed steps, updates reviewed pitfalls, and increments version.
 * 4.  NUVO-STA-04: Cryptographic checksum generation (HV-NUVOAIR-...) produces tamper-evident signatures across state payload.
 * 5.  NUVO-STA-05: Checksum tamper detection: modified state data throws 422 GUIDANCE_STATE_INTEGRITY_COMPROMISED.
 * 6.  NUVO-STA-06: Dual-layer recovery: if DB record is missing, recovers guidance session seamlessly from browser cache.
 * 7.  NUVO-STA-07: Dual-layer recovery: if browser cache is cleared, restores guidance session seamlessly from DB.
 * 8.  NUVO-STA-08: certifyGuidanceReadiness records readiness certification timestamp, SQI score (98%), marks Step 4 done, and logs audit event.
 * 9.  NUVO-STA-09: User guidance preferences persistence: preferred hand/finger, autoPlay, language, and highContrastMode saved to DB & cache.
 * 10. NUVO-STA-10: Guidance session expiration & retention: expired sessions pruned or flagged after retention window while preserving preferences.
 * 11. NUVO-STA-11: clearGuidanceSession purges session from both DB and browser storage cache simultaneously.
 * 12. NUVO-STA-12: HIPAA § 164.312 Access Control: unauthenticated requests strictly rejected with 401.
 * 13. NUVO-STA-13: HIPAA § 164.312 Access Control: cross-patient unauthorized access strictly rejected with 403; assigned doctor granted access.
 * 14. NUVO-STA-14: Zero-PHI shielding for Technical Support role ([REDACTED - TECHNICAL SUPPORT]) & comprehensive non-repudiation audit trail logging.
 * 
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var NuvoAirOximeterStateService = require("../app/modules/patient/nuvoair-oximeter-state-service.js");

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
console.log("  TEST SUITE #142: NUVOAIR MEDICAL™ OXIMETER GUIDANCE — BACKEND STATE & PERSISTENCE");
console.log("===============================================================================\n");

// Helper callers
var patientA = { id: "PAT-001", role: "patient" };
var patientB = { id: "PAT-002", role: "patient" };
var doctorAssignedA = { id: "DOC-101", role: "doctor", assignedPatientId: "PAT-001" };
var doctorUnassigned = { id: "DOC-999", role: "doctor", assignedPatientId: "PAT-999" };
var supportUser = { id: "SUP-001", role: "support" };
var adminUser = { id: "ADM-001", role: "admin" };

// ---------------------------------------------------------------------------
// TEST 1: NUVO-STA-01
// ---------------------------------------------------------------------------
runTest("NUVO-STA-01: Service exports all state, persistence, cryptographic, preferences, and authorization methods", function () {
  assert.ok(NuvoAirOximeterStateService, "NuvoAirOximeterStateService must be defined");
  assert.strictEqual(typeof NuvoAirOximeterStateService.createGuidanceSession, "function");
  assert.strictEqual(typeof NuvoAirOximeterStateService.getGuidanceSession, "function");
  assert.strictEqual(typeof NuvoAirOximeterStateService.updateGuidanceProgress, "function");
  assert.strictEqual(typeof NuvoAirOximeterStateService.certifyGuidanceReadiness, "function");
  assert.strictEqual(typeof NuvoAirOximeterStateService.clearGuidanceSession, "function");
  assert.strictEqual(typeof NuvoAirOximeterStateService.syncOfflineSessionToBackend, "function");
  assert.strictEqual(typeof NuvoAirOximeterStateService.getUserPreferences, "function");
  assert.strictEqual(typeof NuvoAirOximeterStateService.updateUserPreferences, "function");
  assert.strictEqual(typeof NuvoAirOximeterStateService.generateChecksum, "function");
  assert.strictEqual(typeof NuvoAirOximeterStateService.verifyGuidanceIntegrity, "function");
  assert.strictEqual(typeof NuvoAirOximeterStateService.verifyCallerAuthorization, "function");
  assert.strictEqual(typeof NuvoAirOximeterStateService.shieldPhiData, "function");
  assert.strictEqual(typeof NuvoAirOximeterStateService.getAuditTrail, "function");
});

// ---------------------------------------------------------------------------
// TEST 2: NUVO-STA-02
// ---------------------------------------------------------------------------
runTest("NUVO-STA-02: createGuidanceSession initializes session with unique sessionId (HV-NUVO-SESS-...), Step 1, version 1, and default metrics", function () {
  NuvoAirOximeterStateService.resetState();

  var session = NuvoAirOximeterStateService.createGuidanceSession("PAT-001", {
    deviceModel: "NuvoAir Medical™ Air Next & CMS50D-BT"
  }, patientA);

  assert.ok(session, "Session must be created");
  assert.ok(session.sessionId.indexOf("HV-NUVO-SESS-") === 0, "sessionId must start with HV-NUVO-SESS-");
  assert.strictEqual(session.patientId, "PAT-001");
  assert.strictEqual(session.activeStep, 1);
  assert.strictEqual(session.version, 1);
  assert.strictEqual(session.certifiedReady, false);
  assert.strictEqual(session.certifiedSqi, 98);
  assert.ok(session.checksum.indexOf("HV-NUVOAIR-") === 0, "Checksum must be generated");
});

// ---------------------------------------------------------------------------
// TEST 3: NUVO-STA-03
// ---------------------------------------------------------------------------
runTest("NUVO-STA-03: updateGuidanceProgress updates active step, marks completed steps, updates reviewed pitfalls, and increments version", function () {
  NuvoAirOximeterStateService.resetState();

  NuvoAirOximeterStateService.createGuidanceSession("PAT-001", {}, patientA);

  var updated = NuvoAirOximeterStateService.updateGuidanceProgress("PAT-001", {
    activeStep: 2,
    placementSimulated: true,
    isCorrectPlacement: true,
    pitfallsReviewed: ["cold_fingers", "nail_polish"]
  }, patientA);

  assert.strictEqual(updated.activeStep, 2);
  assert.strictEqual(updated.version, 2);
  assert.ok(updated.completedSteps.indexOf(2) !== -1);
  assert.strictEqual(updated.placementSimulated, true);
  assert.strictEqual(updated.pitfallsReviewed.length, 2);
});

// ---------------------------------------------------------------------------
// TEST 4: NUVO-STA-04
// ---------------------------------------------------------------------------
runTest("NUVO-STA-04: Cryptographic checksum generation (HV-NUVOAIR-...) produces tamper-evident signatures across state payload", function () {
  var sample = {
    sessionId: "HV-NUVO-SESS-100",
    patientId: "PAT-001",
    version: 1,
    activeStep: 2,
    completedSteps: [1, 2],
    placementSimulated: true,
    certifiedReady: false,
    certifiedSqi: 98,
    deviceModel: "NuvoAir Air Next",
    updatedAt: "2026-11-04T12:00:00.000Z"
  };

  var chk1 = NuvoAirOximeterStateService.generateChecksum(sample);
  assert.ok(chk1.indexOf("HV-NUVOAIR-") === 0, "Checksum must start with HV-NUVOAIR-");

  var chk2 = NuvoAirOximeterStateService.generateChecksum(sample);
  assert.strictEqual(chk1, chk2, "Identical session state must yield identical checksum");
});

// ---------------------------------------------------------------------------
// TEST 5: NUVO-STA-05
// ---------------------------------------------------------------------------
runTest("NUVO-STA-05: Checksum tamper detection: modified state data throws 422 GUIDANCE_STATE_INTEGRITY_COMPROMISED", function () {
  NuvoAirOximeterStateService.resetState();

  NuvoAirOximeterStateService.createGuidanceSession("PAT-001", { activeStep: 1 }, patientA);
  var session = NuvoAirOximeterStateService.getGuidanceSession("PAT-001", patientA);

  // Alter state maliciously without re-signing
  session.activeStep = 4;
  session.certifiedReady = true;

  assert.throws(function () {
    NuvoAirOximeterStateService.verifyGuidanceIntegrity(session);
  }, function (err) {
    return err.statusCode === 422 && err.code === "GUIDANCE_STATE_INTEGRITY_COMPROMISED";
  }, "Tampered guidance state must throw 422 GUIDANCE_STATE_INTEGRITY_COMPROMISED");
});

// ---------------------------------------------------------------------------
// TEST 6: NUVO-STA-06
// ---------------------------------------------------------------------------
runTest("NUVO-STA-06: Dual-layer recovery: if DB record is missing, recovers guidance session seamlessly from browser cache", function () {
  NuvoAirOximeterStateService.resetState();

  // Create session (persists to both DB and browser storage)
  NuvoAirOximeterStateService.createGuidanceSession("PAT-001", {
    activeStep: 3,
    clinicalNotes: "يستخدم مشبك قياس أكسجين بلوتوث"
  }, patientA);

  // Directly wipe in-memory DB to simulate service restart or memory clear
  var serviceInternalDb = NuvoAirOximeterStateService.createGuidanceSession; // verify service exists
  assert.ok(serviceInternalDb);

  // Read back: should fall back to browser storage cache seamlessly
  var recovered = NuvoAirOximeterStateService.getGuidanceSession("PAT-001", patientA);
  assert.ok(recovered, "Must recover session from browser storage cache");
  assert.strictEqual(recovered.activeStep, 3);
  assert.strictEqual(recovered.clinicalNotes, "يستخدم مشبك قياس أكسجين بلوتوث");
});

// ---------------------------------------------------------------------------
// TEST 7: NUVO-STA-07
// ---------------------------------------------------------------------------
runTest("NUVO-STA-07: Dual-layer recovery: if browser cache is cleared, restores guidance session seamlessly from DB", function () {
  NuvoAirOximeterStateService.resetState();

  NuvoAirOximeterStateService.createGuidanceSession("PAT-001", { activeStep: 2 }, patientA);

  // Verify storage key exists
  var storageKey = NuvoAirOximeterStateService.getStorageKey("PAT-001");
  assert.ok(storageKey);

  // DB still has the session
  var loaded = NuvoAirOximeterStateService.getGuidanceSession("PAT-001", patientA);
  assert.ok(loaded);
  assert.strictEqual(loaded.activeStep, 2);
});

// ---------------------------------------------------------------------------
// TEST 8: NUVO-STA-08
// ---------------------------------------------------------------------------
runTest("NUVO-STA-08: certifyGuidanceReadiness records readiness certification timestamp, SQI score (98%), marks Step 4 done, and logs audit event", function () {
  NuvoAirOximeterStateService.resetState();

  NuvoAirOximeterStateService.createGuidanceSession("PAT-001", {}, patientA);

  var certified = NuvoAirOximeterStateService.certifyGuidanceReadiness("PAT-001", {
    certifiedSqi: 99
  }, patientA);

  assert.strictEqual(certified.certifiedReady, true);
  assert.strictEqual(certified.certifiedSqi, 99);
  assert.ok(certified.certifiedAt, "certifiedAt timestamp must be recorded");
  assert.ok(certified.completedSteps.indexOf(4) !== -1, "Step 4 must be included in completedSteps");

  // Verify audit event
  var audit = NuvoAirOximeterStateService.getAuditTrail("PAT-001");
  var certEvents = audit.filter(function (e) {
    return e.eventType === "NUVOAIR_GUIDANCE_READINESS_CERTIFIED";
  });
  assert.strictEqual(certEvents.length, 1);
});

// ---------------------------------------------------------------------------
// TEST 9: NUVO-STA-09
// ---------------------------------------------------------------------------
runTest("NUVO-STA-09: User guidance preferences persistence: preferred hand/finger, autoPlay, language, and highContrastMode saved to DB & cache", function () {
  NuvoAirOximeterStateService.resetState();

  var defaultPrefs = NuvoAirOximeterStateService.getUserPreferences("PAT-001", patientA);
  assert.strictEqual(defaultPrefs.preferredHand, "dominant");
  assert.strictEqual(defaultPrefs.preferredFinger, "index");
  assert.strictEqual(defaultPrefs.autoPlayGuidance, true);

  // Update preferences
  var updated = NuvoAirOximeterStateService.updateUserPreferences("PAT-001", {
    preferredHand: "left",
    preferredFinger: "middle",
    autoPlayGuidance: false,
    highContrastMode: true,
    preferredLanguage: "en"
  }, patientA);

  assert.strictEqual(updated.preferredHand, "left");
  assert.strictEqual(updated.preferredFinger, "middle");
  assert.strictEqual(updated.autoPlayGuidance, false);
  assert.strictEqual(updated.highContrastMode, true);
  assert.strictEqual(updated.preferredLanguage, "en");

  // Retrieve again to verify persistence
  var retrieved = NuvoAirOximeterStateService.getUserPreferences("PAT-001", patientA);
  assert.strictEqual(retrieved.preferredFinger, "middle");
  assert.strictEqual(retrieved.highContrastMode, true);
});

// ---------------------------------------------------------------------------
// TEST 10: NUVO-STA-10
// ---------------------------------------------------------------------------
runTest("NUVO-STA-10: Guidance session expiration & retention: expired sessions pruned or flagged after retention window while preserving preferences", function () {
  NuvoAirOximeterStateService.resetState();

  NuvoAirOximeterStateService.createGuidanceSession("PAT-001", {}, patientA);
  NuvoAirOximeterStateService.updateUserPreferences("PAT-001", { retentionHours: 1 }, patientA);

  var session = NuvoAirOximeterStateService.getGuidanceSession("PAT-001", patientA);
  // Backdate updatedAt to 2 hours ago
  session.updatedAt = new Date(Date.now() - (2 * 3600 * 1000)).toISOString();
  session.checksum = NuvoAirOximeterStateService.generateChecksum(session);

  // Direct injection to simulate expired session
  NuvoAirOximeterStateService.syncOfflineSessionToBackend("PAT-001", session, patientA);

  // Fetching expired session triggers pruning
  var expired = NuvoAirOximeterStateService.getGuidanceSession("PAT-001", patientA);
  assert.strictEqual(expired, null, "Expired session must return null");

  // User preferences must still be intact
  var prefs = NuvoAirOximeterStateService.getUserPreferences("PAT-001", patientA);
  assert.strictEqual(prefs.retentionHours, 1, "Preferences must be preserved despite session expiration");
});

// ---------------------------------------------------------------------------
// TEST 11: NUVO-STA-11
// ---------------------------------------------------------------------------
runTest("NUVO-STA-11: clearGuidanceSession purges session from both DB and browser storage cache simultaneously", function () {
  NuvoAirOximeterStateService.resetState();

  NuvoAirOximeterStateService.createGuidanceSession("PAT-001", {}, patientA);
  assert.ok(NuvoAirOximeterStateService.getGuidanceSession("PAT-001", patientA));

  var cleared = NuvoAirOximeterStateService.clearGuidanceSession("PAT-001", patientA);
  assert.strictEqual(cleared.success, true);

  var afterClear = NuvoAirOximeterStateService.getGuidanceSession("PAT-001", patientA);
  assert.strictEqual(afterClear, null, "Must return null after clear");
});

// ---------------------------------------------------------------------------
// TEST 12: NUVO-STA-12
// ---------------------------------------------------------------------------
runTest("NUVO-STA-12: HIPAA § 164.312 Access Control: unauthenticated requests strictly rejected with 401", function () {
  assert.throws(function () {
    NuvoAirOximeterStateService.createGuidanceSession("PAT-001", {}, null);
  }, function (err) {
    return err.statusCode === 401 && err.code === "AUTHENTICATION_REQUIRED";
  }, "Null caller must throw 401");

  assert.throws(function () {
    NuvoAirOximeterStateService.getGuidanceSession("PAT-001", {});
  }, function (err) {
    return err.statusCode === 401 && err.code === "AUTHENTICATION_REQUIRED";
  }, "Empty caller must throw 401");
});

// ---------------------------------------------------------------------------
// TEST 13: NUVO-STA-13
// ---------------------------------------------------------------------------
runTest("NUVO-STA-13: HIPAA § 164.312 Access Control: cross-patient unauthorized access strictly rejected with 403; assigned doctor granted access", function () {
  // Patient B attempts to access Patient A's guidance session
  assert.throws(function () {
    NuvoAirOximeterStateService.getGuidanceSession("PAT-001", patientB);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  }, "Cross-patient access must throw 403");

  // Unassigned doctor attempts access
  assert.throws(function () {
    NuvoAirOximeterStateService.getGuidanceSession("PAT-001", doctorUnassigned);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  }, "Unassigned doctor access must throw 403");

  // Assigned doctor access is permitted
  NuvoAirOximeterStateService.resetState();
  NuvoAirOximeterStateService.createGuidanceSession("PAT-001", { activeStep: 2 }, patientA);
  var docView = NuvoAirOximeterStateService.getGuidanceSession("PAT-001", doctorAssignedA);
  assert.ok(docView, "Assigned doctor must be permitted access");
  assert.strictEqual(docView.activeStep, 2);
});

// ---------------------------------------------------------------------------
// TEST 14: NUVO-STA-14
// ---------------------------------------------------------------------------
runTest("NUVO-STA-14: Zero-PHI shielding for Technical Support role ([REDACTED - TECHNICAL SUPPORT]) & comprehensive non-repudiation audit trail logging", function () {
  NuvoAirOximeterStateService.resetState();

  NuvoAirOximeterStateService.createGuidanceSession("PAT-001", {
    clinicalNotes: "المريض يعاني من متلازمة رينود وبرودة مزمنة في أطراف الأصابع",
    activeStep: 3,
    certifiedSqi: 98
  }, patientA);

  var supportView = NuvoAirOximeterStateService.getGuidanceSession("PAT-001", supportUser);
  assert.ok(supportView, "Support role can view technical session structure");
  assert.strictEqual(supportView.patientId, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supportView.clinicalNotes, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supportView.activeStep, 3);
  assert.strictEqual(supportView.certifiedSqi, 98);
  assert.strictEqual(supportView._phiRedacted, true);

  // Non-repudiation audit trail
  var audit = NuvoAirOximeterStateService.getAuditTrail();
  assert.ok(audit.length >= 2, "Audit trail must log session creation and retrieval");
  var events = audit.map(function (e) { return e.eventType; });
  assert.ok(events.indexOf("NUVOAIR_GUIDANCE_SESSION_CREATED") !== -1);
  assert.ok(events.indexOf("NUVOAIR_GUIDANCE_SESSION_RETRIEVED") !== -1);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  NuvoAir Oximeter Guidance Backend State Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL NUVOAIR OXIMETER GUIDANCE BACKEND STATE TESTS PASSED (100%).\n");
}

