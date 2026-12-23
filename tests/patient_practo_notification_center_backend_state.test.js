/**
 * Health Vibe AI - Practo™ Unified In-App Notification Center
 * Test Suite #167: Backend State, Dual-Layer Persistence & Security Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var PractoNotificationStateService = require("../app/modules/patient/practo-notification-center-state-service.js");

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
console.log("  TEST SUITE #167: PRACTO™ NOTIFICATION CENTER — BACKEND STATE & SECURITY");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-PNTF-101", role: "patient" };
var patientB = { id: "PAT-EGY-PNTF-102", role: "patient" };
var doctorAssigned = { id: "DOC-EGY-PNTF-501", role: "doctor", assignedPatientId: "PAT-EGY-PNTF-101" };
var doctorUnassigned = { id: "DOC-EGY-PNTF-999", role: "doctor", assignedPatientId: "PAT-EGY-PNTF-999" };
var supportUser = { id: "SUP-EGY-PNTF-701", role: "support" };

runTest("PRACTO-NTF-STA-01: Exports all state, preferences, crypto, and security methods", function () {
  ["initializeNotificationState", "getNotificationState", "pushNotification",
   "markNotificationRead", "markAllNotificationsRead", "clearNotificationState",
   "getUserPreferences", "updateUserPreferences", "getDefaultPreferences",
   "generateChecksum", "verifyNotificationIntegrity", "verifyCallerAuthorization",
   "shieldPhiData", "getAuditTrail", "resetState"].forEach(function (fnName) {
    assert.strictEqual(typeof PractoNotificationStateService[fnName], "function");
  });
});

runTest("PRACTO-NTF-STA-02: initializeNotificationState sets HV-PRACTO-NTF-... sessionId & checksum", function () {
  PractoNotificationStateService.resetState();
  var state = PractoNotificationStateService.initializeNotificationState(patientA.id, {}, patientA);
  assert.ok(state.sessionId.indexOf("HV-PRACTO-NTF-") === 0);
  assert.strictEqual(state.version, 1);
  assert.strictEqual(state.unreadCount, 0);
  assert.ok(state.checksum.indexOf("HV-PRACTO-NTF-") === 0);
});

runTest("PRACTO-NTF-STA-03: pushNotification, markNotificationRead & markAllNotificationsRead track unreadCount", function () {
  PractoNotificationStateService.resetState();
  PractoNotificationStateService.pushNotification(patientA.id, { id: "N1", category: "doctor_review", titleAr: "مراجعة" }, patientA);
  var s2 = PractoNotificationStateService.pushNotification(patientA.id, { id: "N2", category: "report", titleAr: "تقرير" }, patientA);
  assert.strictEqual(s2.unreadCount, 2);

  var s3 = PractoNotificationStateService.markNotificationRead(patientA.id, "N1", patientA);
  assert.strictEqual(s3.unreadCount, 1);

  var s4 = PractoNotificationStateService.markAllNotificationsRead(patientA.id, patientA);
  assert.strictEqual(s4.unreadCount, 0);
});

runTest("PRACTO-NTF-STA-04: Tampered checksum throws 422 NOTIF_STATE_INTEGRITY_COMPROMISED", function () {
  PractoNotificationStateService.resetState();
  var state = PractoNotificationStateService.initializeNotificationState(patientA.id, {}, patientA);
  state.unreadCount = 99;
  assert.throws(function () {
    PractoNotificationStateService.verifyNotificationIntegrity(state);
  }, function (err) {
    return err.statusCode === 422 && err.code === "NOTIF_STATE_INTEGRITY_COMPROMISED";
  });
});

runTest("PRACTO-NTF-STA-05: User preferences persist and return isolated copies", function () {
  PractoNotificationStateService.resetState();
  var prefs = PractoNotificationStateService.updateUserPreferences(patientA.id, {
    followupReminders: false,
    soundEnabled: true
  }, patientA);
  assert.strictEqual(prefs.followupReminders, false);
  prefs.followupReminders = true;
  assert.strictEqual(PractoNotificationStateService.getUserPreferences(patientA.id, patientA).followupReminders, false);
});

runTest("PRACTO-NTF-STA-06: clearNotificationState purges state and preferences cleanly", function () {
  PractoNotificationStateService.resetState();
  PractoNotificationStateService.initializeNotificationState(patientA.id, {}, patientA);
  var res = PractoNotificationStateService.clearNotificationState(patientA.id, patientA);
  assert.strictEqual(res.success, true);
  assert.strictEqual(PractoNotificationStateService.getNotificationState(patientA.id, patientA), null);
});

runTest("PRACTO-NTF-STA-07: HIPAA § 164.312 rejects unauthenticated callers with 401", function () {
  PractoNotificationStateService.resetState();
  assert.throws(function () {
    PractoNotificationStateService.initializeNotificationState(patientA.id, {}, null);
  }, function (err) {
    return err.statusCode === 401 && err.code === "AUTHENTICATION_REQUIRED";
  });
});

runTest("PRACTO-NTF-STA-08: HIPAA § 164.312 rejects cross-patient & unassigned doctor with 403", function () {
  PractoNotificationStateService.resetState();
  PractoNotificationStateService.initializeNotificationState(patientA.id, {}, patientA);

  assert.throws(function () {
    PractoNotificationStateService.getNotificationState(patientA.id, patientB);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.throws(function () {
    PractoNotificationStateService.getNotificationState(patientA.id, doctorUnassigned);
  }, function (err) {
    return err.statusCode === 403 && err.code === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.ok(PractoNotificationStateService.getNotificationState(patientA.id, doctorAssigned));
});

runTest("PRACTO-NTF-STA-09: Support role is read-only (403 on mutations) with Zero-PHI shielding", function () {
  PractoNotificationStateService.resetState();
  PractoNotificationStateService.pushNotification(patientA.id, {
    id: "N-PHI",
    category: "report",
    titleAr: "تقرير سري للمريض",
    bodyAr: "تفاصيل سريرية خاصة"
  }, patientA);

  var supView = PractoNotificationStateService.getNotificationState(patientA.id, supportUser);
  assert.strictEqual(supView.patientId, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView.notifications[0].titleAr, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(supView._phiRedacted, true);

  [
    function () { PractoNotificationStateService.initializeNotificationState(patientA.id, {}, supportUser); },
    function () { PractoNotificationStateService.pushNotification(patientA.id, { titleAr: "x" }, supportUser); },
    function () { PractoNotificationStateService.markNotificationRead(patientA.id, "N-PHI", supportUser); },
    function () { PractoNotificationStateService.markAllNotificationsRead(patientA.id, supportUser); },
    function () { PractoNotificationStateService.updateUserPreferences(patientA.id, { soundEnabled: true }, supportUser); },
    function () { PractoNotificationStateService.clearNotificationState(patientA.id, supportUser); }
  ].forEach(function (fn) {
    assert.throws(fn, function (err) {
      return err.statusCode === 403 && err.code === "FORBIDDEN_READ_ONLY_ROLE";
    });
  });
});

runTest("PRACTO-NTF-STA-10: Audit trail logs push, read, and preference mutations", function () {
  PractoNotificationStateService.resetState();
  PractoNotificationStateService.pushNotification(patientA.id, { id: "N1", titleAr: "تنبيه" }, patientA);
  PractoNotificationStateService.markNotificationRead(patientA.id, "N1", patientA);
  PractoNotificationStateService.updateUserPreferences(patientA.id, { soundEnabled: true }, patientA);

  var types = PractoNotificationStateService.getAuditTrail(patientA.id).map(function (e) { return e.eventType; });
  assert.ok(types.indexOf("PRACTO_NTF_PUSHED") !== -1);
  assert.ok(types.indexOf("PRACTO_NTF_MARKED_READ") !== -1);
  assert.ok(types.indexOf("PRACTO_NTF_PREFERENCES_UPDATED") !== -1);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Notification Backend State Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL PRACTO NOTIFICATION BACKEND STATE TESTS PASSED (100%).\n");
}
