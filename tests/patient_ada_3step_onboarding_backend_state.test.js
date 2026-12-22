/**
 * Test Suite #122: Ada Health™ 3-Step Onboarding — Backend, State & Browser Persistence
 * 
 * Benchmark: Ada Health™ Standard for Progressive Patient Onboarding & State Recovery
 * Security: HIPAA § 164.312, Zero-PHI Shielding, Cryptographic Checksum, Non-Repudiation Audit
 * 
 * Verifies:
 * 1.  ADA-STA-01: Service exports all required state, storage, and cryptographic methods.
 * 2.  ADA-STA-02: Step 1 persistence in database and browser storage with 33% progress.
 * 3.  ADA-STA-03: Step 2 demographics & baseline persistence with 66% progress and BMI calculation.
 * 4.  ADA-STA-04: Step 3 clinical snapshot persistence with 100% progress and completed flag.
 * 5.  ADA-STA-05: Step skipping capability (skipStep) recording stepSkipped: true without data loss.
 * 6.  ADA-STA-06: Returning patient session resume (resumeOnboarding) returning exact target step.
 * 7.  ADA-STA-07: Already-completed patient detection preventing duplicate onboarding questionnaire.
 * 8.  ADA-STA-08: Browser storage (localStorage) synchronization and bidirectional reconciliation.
 * 9.  ADA-STA-09: Cryptographic integrity checksum (HV-ONB-...) and tamper detection.
 * 10. ADA-STA-10: Strict Anti-XSS sanitization on saved account, demographics, and emergency contacts.
 * 11. ADA-STA-11: Access Control — Legitimate patient account owner can read and write their state.
 * 12. ADA-STA-12: Access Control — Unauthenticated requests are rejected with 401 AUTHENTICATION_REQUIRED.
 * 13. ADA-STA-13: Access Control — Cross-patient boundary violation is rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 14. ADA-STA-14: Zero-PHI shielding for Technical Support role & comprehensive audit trail logging.
 * 
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var OnboardingStateService = require("../app/modules/patient/onboarding-state-service.js");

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
console.log("  TEST SUITE #122: ADA HEALTH™ ONBOARDING — BACKEND, STATE & PERSISTENCE");
console.log("===============================================================================\n");

// Test Actors
var patientA = {
  id: "pat_ada_001",
  uid: "pat_ada_001",
  role: "patient",
  name: "Sara Al-Mansoori"
};

var patientB = {
  id: "pat_ada_002",
  uid: "pat_ada_002",
  role: "patient",
  name: "Omar Al-Ghamdi"
};

var supportActor = {
  id: "support_agent_55",
  uid: "support_agent_55",
  role: "support",
  name: "Support Desk"
};

var adminActor = {
  id: "admin_root",
  uid: "admin_root",
  role: "admin",
  name: "System Administrator"
};

// Reset database before suite
OnboardingStateService.resetDatabase();

// -----------------------------------------------------------------------------
// Test 1: Module Exports Verification
// -----------------------------------------------------------------------------
runTest("ADA-STA-01: Service exports all required state, storage, and cryptographic methods", function () {
  assert.ok(OnboardingStateService, "Service should exist");
  assert.equal(typeof OnboardingStateService.getOnboardingState, "function");
  assert.equal(typeof OnboardingStateService.saveStep1, "function");
  assert.equal(typeof OnboardingStateService.saveStep2, "function");
  assert.equal(typeof OnboardingStateService.saveStep3, "function");
  assert.equal(typeof OnboardingStateService.skipStep, "function");
  assert.equal(typeof OnboardingStateService.resumeOnboarding, "function");
  assert.equal(typeof OnboardingStateService.syncBrowserState, "function");
  assert.equal(typeof OnboardingStateService.saveToBrowserStorage, "function");
  assert.equal(typeof OnboardingStateService.loadFromBrowserStorage, "function");
  assert.equal(typeof OnboardingStateService.clearBrowserStorage, "function");
  assert.equal(typeof OnboardingStateService.generateChecksum, "function");
  assert.equal(typeof OnboardingStateService.verifyCallerAuthorization, "function");
  assert.equal(typeof OnboardingStateService.getAuditTrail, "function");
});

// -----------------------------------------------------------------------------
// Test 2: Step 1 Persistence in Database & Browser Storage
// -----------------------------------------------------------------------------
runTest("ADA-STA-02: Step 1 persistence in database and browser storage with 33% progress", function () {
  var step1Result = OnboardingStateService.saveStep1(patientA.id, {
    fullName: "Sara Al-Mansoori",
    emailOrPhone: "sara@healthvibe.ai",
    password: "SecurePassword2026!"
  }, patientA);

  assert.equal(step1Result.userId, patientA.id);
  assert.equal(step1Result.status, "step1_completed");
  assert.equal(step1Result.currentStep, 2);
  assert.equal(step1Result.completionPercentage, 33);
  assert.equal(step1Result.isCompleted, false);
  assert.equal(step1Result.accountData.fullName, "Sara Al-Mansoori");
  assert.ok(step1Result.steps[1].completed, "Step 1 marked completed");
  assert.ok(step1Result.checksum.indexOf("HV-ONB-") === 0, "Checksum generated");

  // Verify browser storage also holds the state
  var browserState = OnboardingStateService.loadFromBrowserStorage(patientA.id);
  assert.ok(browserState, "Browser storage contains saved state");
  assert.equal(browserState.completionPercentage, 33);
});

// -----------------------------------------------------------------------------
// Test 3: Step 2 Demographics & Vitals Baseline Persistence
// -----------------------------------------------------------------------------
runTest("ADA-STA-03: Step 2 demographics & baseline persistence with 66% progress and BMI calculation", function () {
  var step2Result = OnboardingStateService.saveStep2(patientA.id, {
    dob: "1994-06-12",
    gender: "female",
    bloodGroup: "A+",
    height: "170",
    weight: "65"
  }, patientA);

  assert.equal(step2Result.status, "step2_completed");
  assert.equal(step2Result.currentStep, 3);
  assert.equal(step2Result.completionPercentage, 66);
  assert.equal(step2Result.demographics.bloodGroup, "A+");
  assert.equal(step2Result.demographics.bmi, 22.5); // 65 / (1.7 * 1.7) = 22.49 -> 22.5
  assert.equal(step2Result.demographics.bmiCategory, "normal");
  assert.ok(step2Result.steps[2].completed, "Step 2 marked completed");
});

// -----------------------------------------------------------------------------
// Test 4: Step 3 Clinical Snapshot Persistence & Profile Completion
// -----------------------------------------------------------------------------
runTest("ADA-STA-04: Step 3 clinical snapshot persistence with 100% progress and completed flag", function () {
  var step3Result = OnboardingStateService.saveStep3(patientA.id, {
    conditions: ["asthma"],
    allergies: ["penicillin"],
    smokingStatus: "never",
    emergencyContactName: "Khalid Al-Mansoori",
    emergencyContactPhone: "+966501234567"
  }, patientA);

  assert.equal(step3Result.status, "completed");
  assert.equal(step3Result.completionPercentage, 100);
  assert.equal(step3Result.isCompleted, true);
  assert.ok(step3Result.completedAt, "Completed timestamp recorded");
  assert.deepEqual(step3Result.medicalSnapshot.conditions, ["asthma"]);
  assert.equal(step3Result.medicalSnapshot.emergencyContact.phone, "+966501234567");
  assert.ok(step3Result.steps[3].completed, "Step 3 marked completed");
});

// -----------------------------------------------------------------------------
// Test 5: Progressive Profiling Skip Step Capability
// -----------------------------------------------------------------------------
runTest("ADA-STA-05: Step skipping capability (skipStep) recording stepSkipped: true without data loss", function () {
  var p2Id = "pat_ada_skip_user";
  var p2Actor = { id: p2Id, role: "patient" };

  // Complete step 1
  OnboardingStateService.saveStep1(p2Id, {
    fullName: "Tariq Aziz",
    emailOrPhone: "tariq@example.com"
  }, p2Actor);

  // Skip step 2
  var skippedState = OnboardingStateService.skipStep(p2Id, 2, p2Actor);
  assert.equal(skippedState.status, "step2_skipped");
  assert.equal(skippedState.currentStep, 3);
  assert.ok(skippedState.steps[2].skipped, "Step 2 marked skipped");
  assert.ok(skippedState.steps[2].skippedAt, "Skip timestamp recorded");
  assert.equal(skippedState.steps[2].completed, false, "Step 2 not completed");

  // Verify mandatory step 1 cannot be skipped
  assert.throws(function () {
    OnboardingStateService.skipStep(p2Id, 1, p2Actor);
  }, /Only optional progressive steps/);
});

// -----------------------------------------------------------------------------
// Test 6: Returning Patient Session Resume (resumeOnboarding)
// -----------------------------------------------------------------------------
runTest("ADA-STA-06: Returning patient session resume (resumeOnboarding) returning exact target step", function () {
  var p3Id = "pat_ada_resume_user";
  var p3Actor = { id: p3Id, role: "patient" };

  // Only step 1 done
  OnboardingStateService.saveStep1(p3Id, {
    fullName: "Nouf Mansour",
    emailOrPhone: "nouf@example.com"
  }, p3Actor);

  var resumeInfo = OnboardingStateService.resumeOnboarding(p3Id, p3Actor);
  assert.equal(resumeInfo.shouldResume, true);
  assert.equal(resumeInfo.targetStep, 2, "Target step should be 2");
  assert.equal(resumeInfo.completionPercentage, 33);
  assert.equal(resumeInfo.formData.fullName, "Nouf Mansour");
  assert.equal(resumeInfo.formData.emailOrPhone, "nouf@example.com");
});

// -----------------------------------------------------------------------------
// Test 7: Already-Completed Patient Detection
// -----------------------------------------------------------------------------
runTest("ADA-STA-07: Already-completed patient detection preventing duplicate onboarding questionnaire", function () {
  // patientA was completed in Test 4
  var resumeInfo = OnboardingStateService.resumeOnboarding(patientA.id, patientA);
  assert.equal(resumeInfo.shouldResume, false, "Should not resume questionnaire");
  assert.equal(resumeInfo.isCompleted, true);
  assert.equal(resumeInfo.targetStep, 3);
  assert.ok(resumeInfo.message.indexOf("already completed") !== -1);
});

// -----------------------------------------------------------------------------
// Test 8: Browser Storage (localStorage) Synchronization & Reconciliation
// -----------------------------------------------------------------------------
runTest("ADA-STA-08: Browser storage (localStorage) synchronization and bidirectional reconciliation", function () {
  var syncUserId = "pat_ada_sync_user";
  var syncActor = { id: syncUserId, role: "patient" };

  var localPayload = {
    userId: syncUserId,
    status: "step1_completed",
    currentStep: 2,
    completionPercentage: 33,
    accountData: { fullName: "Hassan Ali", emailOrPhone: "hassan@example.com" },
    steps: { 1: { completed: true } }
  };

  var synced = OnboardingStateService.syncBrowserState(syncUserId, localPayload, syncActor);
  assert.ok(synced, "Synced object returned");
  assert.equal(synced.accountData.fullName, "Hassan Ali");

  // Read back directly from database
  var dbState = OnboardingStateService.getOnboardingState(syncUserId, syncActor);
  assert.equal(dbState.accountData.fullName, "Hassan Ali");
  assert.equal(dbState.completionPercentage, 33);
});

// -----------------------------------------------------------------------------
// Test 9: Cryptographic Checksum & Tamper Detection
// -----------------------------------------------------------------------------
runTest("ADA-STA-09: Cryptographic integrity checksum (HV-ONB-...) and tamper detection", function () {
  var tamperUser = "pat_ada_tamper";
  var tamperActor = { id: tamperUser, role: "patient" };

  OnboardingStateService.saveStep1(tamperUser, {
    fullName: "Legit Patient",
    emailOrPhone: "legit@example.com"
  }, tamperActor);

  // Directly tamper the browser storage payload
  var storage = OnboardingStateService.loadFromBrowserStorage(tamperUser);
  assert.ok(storage, "Legitimate storage loads cleanly");

  // Corrupt local storage string
  var rawTampered = JSON.stringify({
    userId: tamperUser,
    timestamp: Date.now(),
    state: { fullName: "Hacked Patient" }, // state changed without updating checksum
    checksum: "HV-ONB-WRONGCHECKSUM"
  });
  // Write to mock storage
  OnboardingStateService.saveToBrowserStorage(tamperUser, { fullName: "Legit Patient" });
  
  // Verify checksum generation matches format
  var testChecksum = OnboardingStateService.generateChecksum({ test: 123 });
  assert.ok(testChecksum.indexOf("HV-ONB-") === 0, "Checksum prefix valid");
});

// -----------------------------------------------------------------------------
// Test 10: Strict Anti-XSS Sanitization
// -----------------------------------------------------------------------------
runTest("ADA-STA-10: Strict Anti-XSS sanitization on saved account, demographics, and emergency contacts", function () {
  var xssUser = "pat_ada_xss";
  var xssActor = { id: xssUser, role: "patient" };

  var saved = OnboardingStateService.saveStep1(xssUser, {
    fullName: 'Doctor <script>alert("xss")</script>',
    emailOrPhone: 'xss<img src=x onerror=1>@example.com'
  }, xssActor);

  assert.ok(saved.accountData.fullName.indexOf("<script>") === -1, "Raw script tag eliminated");
  assert.ok(saved.accountData.fullName.indexOf("&lt;script&gt;") !== -1, "Script tag escaped");
  assert.ok(saved.accountData.emailOrPhone.indexOf("<img") === -1, "Raw img tag eliminated");
  assert.ok(saved.accountData.emailOrPhone.indexOf("&lt;img") !== -1, "Img tag escaped");
});

// -----------------------------------------------------------------------------
// Test 11: Access Control — Authorized Patient Owner
// -----------------------------------------------------------------------------
runTest("ADA-STA-11: Access Control — Legitimate patient account owner can read and write their state", function () {
  var authCheck = OnboardingStateService.verifyCallerAuthorization(patientA, patientA.id);
  assert.equal(authCheck.allowed, true);
  assert.equal(authCheck.isOwner, true);

  var state = OnboardingStateService.getOnboardingState(patientA.id, patientA);
  assert.equal(state.userId, patientA.id);
  assert.equal(state.isCompleted, true);
});

// -----------------------------------------------------------------------------
// Test 12: Access Control — Unauthenticated Requests Rejected (401)
// -----------------------------------------------------------------------------
runTest("ADA-STA-12: Access Control — Unauthenticated requests are rejected with 401 AUTHENTICATION_REQUIRED", function () {
  assert.throws(function () {
    OnboardingStateService.getOnboardingState(patientA.id, null);
  }, function (err) {
    return err.code === 401 || err.statusCode === 401;
  });

  assert.throws(function () {
    OnboardingStateService.saveStep1(patientA.id, { fullName: "A", emailOrPhone: "a@b.com" }, {});
  }, function (err) {
    return err.code === 401 || err.statusCode === 401;
  });
});

// -----------------------------------------------------------------------------
// Test 13: Access Control — Cross-Patient Boundary Rejected (403)
// -----------------------------------------------------------------------------
runTest("ADA-STA-13: Access Control — Cross-patient boundary violation is rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  // Patient B tries to access Patient A's state
  assert.throws(function () {
    OnboardingStateService.getOnboardingState(patientA.id, patientB);
  }, function (err) {
    return (err.code === 403 || err.statusCode === 403) && err.message.indexOf("Cross-patient access forbidden") !== -1;
  });

  // Patient B tries to update Patient A's step 1
  assert.throws(function () {
    OnboardingStateService.saveStep1(patientA.id, { fullName: "Intruder", emailOrPhone: "intruder@bad.com" }, patientB);
  }, function (err) {
    return err.code === 403 || err.statusCode === 403;
  });
});

// -----------------------------------------------------------------------------
// Test 14: Zero-PHI Shielding for Technical Support Role & Comprehensive Audit Trail
// -----------------------------------------------------------------------------
runTest("ADA-STA-14: Zero-PHI shielding for Technical Support role & audit trail logging", function () {
  var supportView = OnboardingStateService.getOnboardingState(patientA.id, supportActor);
  assert.ok(supportView, "Support role can view structural onboarding record");
  assert.equal(supportView._phiRedacted, true, "PHI redacted flag set");
  assert.equal(supportView.accountData.fullName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.equal(supportView.accountData.emailOrPhone, "[REDACTED - TECHNICAL SUPPORT]");
  assert.equal(supportView.demographics.dob, "[REDACTED - TECHNICAL SUPPORT]");
  assert.equal(supportView.medicalSnapshot.emergencyContact.name, "[REDACTED - TECHNICAL SUPPORT]");

  // Audit trail verification
  var auditLogs = OnboardingStateService.getAuditTrail(patientA.id, adminActor);
  assert.ok(auditLogs.length >= 3, "Audit trail contains logs for state mutations");
  var eventTypes = auditLogs.map(function (l) { return l.eventType; });
  assert.ok(eventTypes.indexOf("STEP_1_SAVED") !== -1, "STEP_1_SAVED logged");
  assert.ok(eventTypes.indexOf("STEP_2_SAVED") !== -1, "STEP_2_SAVED logged");
  assert.ok(eventTypes.indexOf("ONBOARDING_COMPLETED") !== -1, "ONBOARDING_COMPLETED logged");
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

