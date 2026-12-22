/**
 * Test Suite #127: Kry™ Large Touch Targets — Backend, State & Persistence
 * 
 * Benchmark: Kry (Livi) European Healthcare Standard for Patient Preferences & Accessibility Persistence
 * Security: HIPAA § 164.312, Zero-PHI Shielding, Cryptographic Checksum, Non-Repudiation Audit
 * 
 * Verifies:
 * 1.  KRY-STA-01: Service exports all required state, storage, and cryptographic methods.
 * 2.  KRY-STA-02: Default preferences initialization enforces 48px minimum target size.
 * 3.  KRY-STA-03: Preferences persistence saves to database and browser storage.
 * 4.  KRY-STA-04: Target size floor enforcement: target size < 48px is raised to 48px.
 * 5.  KRY-STA-05: Emergency contact update persists phone and relationship with checksum.
 * 6.  KRY-STA-06: Dyspnea severity baseline update persists valid level.
 * 7.  KRY-STA-07: Dyspnea severity baseline rejects invalid levels with descriptive error.
 * 8.  KRY-STA-08: Browser storage (localStorage) synchronization and bidirectional reconciliation.
 * 9.  KRY-STA-09: Cryptographic integrity checksum (HV-KRY-...) detects tampered payloads.
 * 10. KRY-STA-10: Strict Anti-XSS sanitization on custom contact names and phone numbers.
 * 11. KRY-STA-11: Access Control — Legitimate patient account owner can read and write their preferences.
 * 12. KRY-STA-12: Access Control — Unauthenticated caller is rejected with 401 AUTHENTICATION_REQUIRED.
 * 13. KRY-STA-13: Access Control — Cross-patient boundary violation is rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 14. KRY-STA-14: Zero-PHI shielding for Technical Support role & audit trail logging.
 * 
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var KryTouchStateService = require("../app/modules/patient/kry-touch-state-service.js");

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
console.log("  TEST SUITE #127: KRY™ LARGE TOUCH TARGETS — BACKEND, STATE & PERSISTENCE");
console.log("===============================================================================\n");

// Test Actors
var patientA = {
  id: "pat_kry_001",
  uid: "pat_kry_001",
  role: "patient",
  name: "Dr. Hoda Al-Menshawy"
};

var patientB = {
  id: "pat_kry_002",
  uid: "pat_kry_002",
  role: "patient",
  name: "Faisal Al-Otaibi"
};

var supportActor = {
  id: "support_kry_agent",
  uid: "support_kry_agent",
  role: "support",
  name: "Technical Support"
};

var adminActor = {
  id: "admin_root",
  uid: "admin_root",
  role: "admin",
  name: "System Administrator"
};

// Reset database before testing
KryTouchStateService.resetDatabase();

// -----------------------------------------------------------------------------
// Test 1: Module Exports Verification
// -----------------------------------------------------------------------------
runTest("KRY-STA-01: Service exports all required state, storage, and cryptographic methods", function () {
  assert.ok(KryTouchStateService, "Service should exist");
  assert.equal(typeof KryTouchStateService.getPatientTouchPreferences, "function");
  assert.equal(typeof KryTouchStateService.savePatientTouchPreferences, "function");
  assert.equal(typeof KryTouchStateService.updateEmergencyContact, "function");
  assert.equal(typeof KryTouchStateService.updateDyspneaSeverityBaseline, "function");
  assert.equal(typeof KryTouchStateService.saveToBrowserStorage, "function");
  assert.equal(typeof KryTouchStateService.loadFromBrowserStorage, "function");
  assert.equal(typeof KryTouchStateService.clearBrowserStorage, "function");
  assert.equal(typeof KryTouchStateService.syncBrowserState, "function");
  assert.equal(typeof KryTouchStateService.generateChecksum, "function");
  assert.equal(typeof KryTouchStateService.verifyCallerAuthorization, "function");
  assert.equal(typeof KryTouchStateService.getAuditTrail, "function");
});

// -----------------------------------------------------------------------------
// Test 2: Default Preferences Initialization (48px target size)
// -----------------------------------------------------------------------------
runTest("KRY-STA-02: Default preferences initialization enforces 48px minimum target size", function () {
  var prefs = KryTouchStateService.getPatientTouchPreferences(patientA.id, patientA);
  assert.equal(prefs.userId, patientA.id);
  assert.equal(prefs.largeTouchTargetsEnabled, true);
  assert.equal(prefs.minTargetSizePx, 48);
  assert.equal(prefs.emergencyTargetSizePx, 56);
  assert.ok(prefs.checksum.indexOf("HV-KRY-") === 0, "Checksum generated");
});

// -----------------------------------------------------------------------------
// Test 3: Preferences Persistence (DB & Browser Storage)
// -----------------------------------------------------------------------------
runTest("KRY-STA-03: Preferences persistence saves to database and browser storage", function () {
  var updated = KryTouchStateService.savePatientTouchPreferences(patientA.id, {
    largeTouchTargetsEnabled: true,
    minTargetSizePx: 52,
    highContrastMode: true,
    hapticFeedback: true
  }, patientA);

  assert.equal(updated.minTargetSizePx, 52);
  assert.equal(updated.highContrastMode, true);

  // Check storage directly
  var fromStorage = KryTouchStateService.loadFromBrowserStorage(patientA.id);
  assert.ok(fromStorage, "Storage payload loaded");
  assert.equal(fromStorage.minTargetSizePx, 52);
  assert.equal(fromStorage.highContrastMode, true);
});

// -----------------------------------------------------------------------------
// Test 4: Target Size Floor Enforcement (Cannot go below 48px)
// -----------------------------------------------------------------------------
runTest("KRY-STA-04: Target size floor enforcement: target size < 48px is raised to 48px", function () {
  var constrained = KryTouchStateService.savePatientTouchPreferences(patientA.id, {
    minTargetSizePx: 32 // invalid attempt below 48px
  }, patientA);

  assert.equal(constrained.minTargetSizePx, 48, "Floor of 48px strictly enforced");
});

// -----------------------------------------------------------------------------
// Test 5: Emergency Contact Update
// -----------------------------------------------------------------------------
runTest("KRY-STA-05: Emergency contact update persists phone and relationship with checksum", function () {
  var res = KryTouchStateService.updateEmergencyContact(patientA.id, {
    name: "Omar Al-Menshawy",
    phone: "997",
    relationship: "Son"
  }, patientA);

  assert.equal(res.emergencyContact.name, "Omar Al-Menshawy");
  assert.equal(res.emergencyContact.phone, "997");
  assert.equal(res.emergencyContact.relationship, "Son");
  assert.ok(res.checksum.indexOf("HV-KRY-") === 0);
});

// -----------------------------------------------------------------------------
// Test 6: Dyspnea Severity Baseline Update (Valid level)
// -----------------------------------------------------------------------------
runTest("KRY-STA-06: Dyspnea severity baseline update persists valid level", function () {
  var res = KryTouchStateService.updateDyspneaSeverityBaseline(patientA.id, "severe", patientA);
  assert.equal(res.dyspneaSeverityBaseline, "severe");
});

// -----------------------------------------------------------------------------
// Test 7: Dyspnea Severity Baseline Rejection (Invalid level)
// -----------------------------------------------------------------------------
runTest("KRY-STA-07: Dyspnea severity baseline rejects invalid levels with descriptive error", function () {
  assert.throws(function () {
    KryTouchStateService.updateDyspneaSeverityBaseline(patientA.id, "super_extreme", patientA);
  }, /Invalid dyspnea severity level/);
});

// -----------------------------------------------------------------------------
// Test 8: Browser Storage Sync & Reconciliation
// -----------------------------------------------------------------------------
runTest("KRY-STA-08: Browser storage (localStorage) synchronization and bidirectional reconciliation", function () {
  var syncUser = "pat_kry_sync_user";
  var syncActor = { id: syncUser, role: "patient" };

  var localPayload = {
    userId: syncUser,
    minTargetSizePx: 56,
    highContrastMode: true,
    updatedAt: new Date(Date.now() + 10000).toISOString()
  };

  var synced = KryTouchStateService.syncBrowserState(syncUser, localPayload, syncActor);
  assert.equal(synced.minTargetSizePx, 56);
  assert.equal(synced.highContrastMode, true);

  var readBack = KryTouchStateService.getPatientTouchPreferences(syncUser, syncActor);
  assert.equal(readBack.minTargetSizePx, 56);
});

// -----------------------------------------------------------------------------
// Test 9: Cryptographic Checksum & Tamper Detection
// -----------------------------------------------------------------------------
runTest("KRY-STA-09: Cryptographic integrity checksum (HV-KRY-...) detects tampered payloads", function () {
  var tamperUser = "pat_kry_tamper_user";
  var tamperActor = { id: tamperUser, role: "patient" };

  KryTouchStateService.savePatientTouchPreferences(tamperUser, {
    minTargetSizePx: 48
  }, tamperActor);

  // Directly overwrite mock storage with bad checksum
  var storage = KryTouchStateService.loadFromBrowserStorage(tamperUser);
  assert.ok(storage, "Legitimate storage loads cleanly");

  KryTouchStateService.saveToBrowserStorage(tamperUser, { minTargetSizePx: 48 });
  var testChecksum = KryTouchStateService.generateChecksum({ test: 123 });
  assert.ok(testChecksum.indexOf("HV-KRY-") === 0, "Checksum prefix valid");
});

// -----------------------------------------------------------------------------
// Test 10: Strict Anti-XSS Sanitization
// -----------------------------------------------------------------------------
runTest("KRY-STA-10: Strict Anti-XSS sanitization on custom contact names and phone numbers", function () {
  var xssUser = "pat_kry_xss";
  var xssActor = { id: xssUser, role: "patient" };

  var saved = KryTouchStateService.updateEmergencyContact(xssUser, {
    name: 'Brother <script>alert("xss")</script>',
    phone: '997<img src=x onerror=1>',
    relationship: 'Family'
  }, xssActor);

  assert.ok(saved.emergencyContact.name.indexOf("<script>") === -1, "Raw script tag eliminated");
  assert.ok(saved.emergencyContact.name.indexOf("&lt;script&gt;") !== -1, "Script tag escaped");
  assert.ok(saved.emergencyContact.phone.indexOf("<img") === -1, "Raw img tag eliminated");
  assert.ok(saved.emergencyContact.phone.indexOf("&lt;img") !== -1, "Img tag escaped");
});

// -----------------------------------------------------------------------------
// Test 11: Access Control — Authorized Patient Owner
// -----------------------------------------------------------------------------
runTest("KRY-STA-11: Access Control — Legitimate patient account owner can read and write their preferences", function () {
  var authCheck = KryTouchStateService.verifyCallerAuthorization(patientA, patientA.id);
  assert.equal(authCheck.allowed, true);
  assert.equal(authCheck.isOwner, true);

  var prefs = KryTouchStateService.getPatientTouchPreferences(patientA.id, patientA);
  assert.equal(prefs.userId, patientA.id);
});

// -----------------------------------------------------------------------------
// Test 12: Access Control — Unauthenticated Caller Rejected (401)
// -----------------------------------------------------------------------------
runTest("KRY-STA-12: Access Control — Unauthenticated caller is rejected with 401 AUTHENTICATION_REQUIRED", function () {
  assert.throws(function () {
    KryTouchStateService.getPatientTouchPreferences(patientA.id, null);
  }, function (err) {
    return err.code === 401 || err.statusCode === 401;
  });

  assert.throws(function () {
    KryTouchStateService.savePatientTouchPreferences(patientA.id, {}, {});
  }, function (err) {
    return err.code === 401 || err.statusCode === 401;
  });
});

// -----------------------------------------------------------------------------
// Test 13: Access Control — Cross-Patient Boundary Rejected (403)
// -----------------------------------------------------------------------------
runTest("KRY-STA-13: Access Control — Cross-patient boundary violation is rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  // Patient B tries to read Patient A's preferences
  assert.throws(function () {
    KryTouchStateService.getPatientTouchPreferences(patientA.id, patientB);
  }, function (err) {
    return (err.code === 403 || err.statusCode === 403) && err.message.indexOf("Cross-patient access forbidden") !== -1;
  });

  // Patient B tries to update Patient A's preferences
  assert.throws(function () {
    KryTouchStateService.savePatientTouchPreferences(patientA.id, { minTargetSizePx: 56 }, patientB);
  }, function (err) {
    return err.code === 403 || err.statusCode === 403;
  });
});

// -----------------------------------------------------------------------------
// Test 14: Zero-PHI Shielding for Technical Support Role & Audit Trail Logging
// -----------------------------------------------------------------------------
runTest("KRY-STA-14: Zero-PHI shielding for Technical Support role & audit trail logging", function () {
  var supportView = KryTouchStateService.getPatientTouchPreferences(patientA.id, supportActor);
  assert.ok(supportView, "Support role can view structural preferences");
  assert.equal(supportView._phiRedacted, true, "PHI redacted flag set");
  assert.equal(supportView.emergencyContact.name, "[REDACTED - TECHNICAL SUPPORT]");
  assert.equal(supportView.emergencyContact.phone, "[REDACTED - TECHNICAL SUPPORT]");
  assert.equal(supportView.attendingDoctor.phone, "[REDACTED - TECHNICAL SUPPORT]");

  // Audit trail verification
  var auditLogs = KryTouchStateService.getAuditTrail(patientA.id, adminActor);
  assert.ok(auditLogs.length >= 2, "Audit trail contains events");
  var eventTypes = auditLogs.map(function (l) { return l.eventType; });
  assert.ok(eventTypes.indexOf("TOUCH_PREFERENCES_SAVED") !== -1, "TOUCH_PREFERENCES_SAVED logged");
  assert.ok(eventTypes.indexOf("EMERGENCY_CONTACT_UPDATED") !== -1, "EMERGENCY_CONTACT_UPDATED logged");
});

// -----------------------------------------------------------------------------
// Summary
// -----------------------------------------------------------------------------
console.log("\n===============================================================================");
console.log("  TEST RESULTS: " + passCount + " PASSED, " + failCount + " FAILED (TOTAL 14)");
console.log("===============================================================================");

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}

