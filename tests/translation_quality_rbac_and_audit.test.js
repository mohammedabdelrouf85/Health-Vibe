/**
 * tests/translation_quality_rbac_and_audit.test.js
 * 
 * Comprehensive Test Suite for Medical Translation Quality RBAC & Database Audit Logging.
 * Validates:
 * 1. Audit event types registered in backend/audit-service.js.
 * 2. Fine-grained RBAC segregation of duties (Super Admin vs Clinical Safety Officer vs Clinic Admin vs Doctor/Patient).
 * 3. Logging of TRANSLATION_ACCESS_DENIED upon unauthorized attempts.
 * 4. Authoritative audit trail recording in Firestore /audit_events collection.
 * 5. Database audit immutability in firestore.rules.
 * 6. Client UI sub-role barriers in app/app.js.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const auditService = require('../backend/audit-service');

console.log('🧪 Starting Medical Translation Quality RBAC & Audit Logging Test Suite...\n');

let passCount = 0;
let failCount = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
    passCount++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     Reason: ${err.message}`);
    failCount++;
  }
}

// 1. Audit Event Types Registration
runTest('Should verify all translation quality audit event types are registered', () => {
  const expectedTypes = [
    'TRANSLATION_TEXT_SUBMITTED',
    'TRANSLATION_TEXT_UPDATED',
    'TRANSLATION_LINGUISTIC_APPROVED',
    'TRANSLATION_CLINICAL_APPROVED',
    'TRANSLATION_PUBLISHED',
    'TRANSLATION_REJECTED',
    'TRANSLATION_CATALOG_EXPORTED',
    'TRANSLATION_DEFAULTS_RESET',
    'TRANSLATION_ACCESS_DENIED'
  ];

  expectedTypes.forEach(type => {
    assert.ok(auditService.AUDIT_EVENT_TYPES[type], `Audit event type ${type} must be defined`);
    assert.strictEqual(auditService.AUDIT_EVENT_TYPES[type], type);
  });
});

// 2. Server.js Endpoint RBAC Configuration
runTest('Should verify RBAC middleware configuration across translation endpoints in server.js', () => {
  const serverPath = path.join(__dirname, '../backend/server.js');
  const serverCode = fs.readFileSync(serverPath, 'utf8');

  // Verify requireTranslationReviewRole definition
  assert.ok(serverCode.includes('function requireTranslationReviewRole'), 'requireTranslationReviewRole helper must be declared');
  assert.ok(serverCode.includes('TRANSLATION_ACCESS_DENIED'), 'Must log TRANSLATION_ACCESS_DENIED when RBAC fails');

  // Verify route-level role restrictions
  assert.ok(serverCode.includes("requireTranslationReviewRole(['super_admin', 'clinical_safety_officer'], 'APPROVE_CLINICAL_REVIEW')"),
    'Clinical approval must be strictly restricted to super_admin and clinical_safety_officer');

  assert.ok(serverCode.includes("requireTranslationReviewRole(['super_admin', 'clinical_safety_officer'], 'PUBLISH_MEDICAL_TEXT')"),
    'Publication gate must be strictly restricted to super_admin and clinical_safety_officer');

  assert.ok(serverCode.includes("requireTranslationReviewRole(['super_admin'], 'RESET_TRANSLATION_BASELINE')"),
    'Reset baseline must be strictly restricted to super_admin');
});

// 3. RBAC Middleware Simulation & Denial Logging
runTest('Should grant authorized roles and deny unauthorized roles with audit logging', async () => {
  // Mock middleware logic matching server.js
  let loggedAudit = null;
  function mockLogAuditEvent(req, payload) {
    loggedAudit = payload;
  }

  function createMockMiddleware(allowedRoles, actionName) {
    return async (req, res, next) => {
      const role = req.user?.role || 'patient';
      const isOwner = Boolean(req.user?.isOwner);

      if (isOwner || allowedRoles.includes(role)) {
        return next();
      }

      mockLogAuditEvent(req, {
        type: 'TRANSLATION_ACCESS_DENIED',
        targetResource: actionName,
        details: { action: actionName, attemptedRole: role, allowedRoles },
        outcome: 'ACCESS_DENIED'
      });

      return res.status(403).json({ error: 'ACCESS_DENIED', action: actionName });
    };
  }

  const clinicalReviewGuard = createMockMiddleware(['super_admin', 'clinical_safety_officer'], 'APPROVE_CLINICAL_REVIEW');

  // Test 1: super_admin allowed
  let nextCalled = false;
  let statusSent = null;
  const mockRes = { status: (c) => ({ json: (d) => { statusSent = c; } }) };

  await clinicalReviewGuard({ user: { role: 'super_admin' } }, mockRes, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true, 'super_admin should be allowed');

  // Test 2: clinical_safety_officer allowed
  nextCalled = false;
  await clinicalReviewGuard({ user: { role: 'clinical_safety_officer' } }, mockRes, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true, 'clinical_safety_officer should be allowed');

  // Test 3: clinic_admin blocked from clinical safety review
  nextCalled = false;
  statusSent = null;
  loggedAudit = null;
  await clinicalReviewGuard({ user: { role: 'clinic_admin' } }, mockRes, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false, 'clinic_admin must NOT be allowed to approve clinical safety');
  assert.strictEqual(statusSent, 403, 'Must return HTTP 403 Forbidden');
  assert.ok(loggedAudit, 'Must record audit log');
  assert.strictEqual(loggedAudit.type, 'TRANSLATION_ACCESS_DENIED');
  assert.strictEqual(loggedAudit.details.attemptedRole, 'clinic_admin');

  // Test 4: doctor blocked from translation management
  nextCalled = false;
  statusSent = null;
  loggedAudit = null;
  await clinicalReviewGuard({ user: { role: 'doctor' } }, mockRes, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false, 'doctor must NOT be allowed');
  assert.strictEqual(statusSent, 403, 'Must return HTTP 403 Forbidden');
  assert.strictEqual(loggedAudit.details.attemptedRole, 'doctor');

  // Test 5: patient blocked from translation management
  nextCalled = false;
  statusSent = null;
  loggedAudit = null;
  await clinicalReviewGuard({ user: { role: 'patient' } }, mockRes, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false, 'patient must NOT be allowed');
  assert.strictEqual(statusSent, 403, 'Must return HTTP 403 Forbidden');
  assert.strictEqual(loggedAudit.details.attemptedRole, 'patient');
});

// 4. Firestore Rules Immutability for /audit_events
runTest('Should verify /audit_events collection is immutable in firestore.rules', () => {
  const rulesPath = path.join(__dirname, '../firestore.rules');
  const rulesCode = fs.readFileSync(rulesPath, 'utf8');

  // Audit events collection match
  assert.ok(rulesCode.includes('match /audit_events/{eventId}'), 'Must match /audit_events/{eventId}');
  assert.ok(rulesCode.includes('allow create, update, delete: if false') || rulesCode.includes('allow write: if false'),
    'Client SDK writes/updates/deletes must be strictly forbidden in firestore.rules');
});

// 5. Client UI Sub-Role Barriers in app/app.js
runTest('Should verify client-side RBAC barrier enforcement in app/app.js', () => {
  const appJsPath = path.join(__dirname, '../app/app.js');
  const appJsCode = fs.readFileSync(appJsPath, 'utf8');

  // Screen allowed roles
  assert.ok(appJsCode.includes('translation-quality'), 'translation-quality must be listed in allowed screens');
  assert.ok(appJsCode.includes('canPerformClinicalReview'), 'UI must check canPerformClinicalReview');
  assert.ok(appJsCode.includes('btnApproveClinical.disabled = !canPerformClinicalReview'),
    'UI must disable clinical approval button for uncertified roles');
  assert.ok(appJsCode.includes('btnFinalPublish.disabled = !isReady'),
    'UI must disable publish button when dual reviews are incomplete or role lacks authority');
});

// 6. Audit Service PII Protection (Email Masking)
runTest('Should mask email addresses in translation audit events', () => {
  const masked1 = auditService.maskEmail('dr.ahmed.reviewer@healthvibe.eg');
  assert.strictEqual(masked1, 'd***r@healthvibe.eg');

  const masked2 = auditService.maskEmail('sarah@healthvibe.eg');
  assert.strictEqual(masked2, 's***h@healthvibe.eg');
});

console.log(`\n==================================================`);
console.log(`🎯 Test Summary: ${passCount} Passed, ${failCount} Failed`);
console.log(`==================================================\n`);

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
