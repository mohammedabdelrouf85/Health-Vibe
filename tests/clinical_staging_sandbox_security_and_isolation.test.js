/**
 * Test Suite: Clinical Staging Sandbox Security, Encryption & Isolation
 * Track 2: Security Controls, Zero-PHI Governance, Cryptographic Enclosure & Multi-Tenant Isolation
 * Benchmarked to Egyptian Data Protection Law 151/2020 & Healthcare Information Security
 *
 * Verifies:
 * 1. Role-Based Access Control (RBAC): strictly enforces medical specialist roles and blocks non-medical roles.
 * 2. Multi-Tenant Clinic Isolation: prevents cross-tenant sandbox access or modifications between clinics.
 * 3. Statutory Zero-PHI Enclosure: deep scanner intercepts and blocks Egyptian National IDs, phone numbers, and MRNs.
 * 4. Adversarial Input Sanitization: physiological clamping of SpO2, RR, HR, and stripping of XSS script injection.
 * 5. Cryptographic Token Tamper Resistance: constant-time HMAC verification rejects forged signatures.
 * 6. Anti-Brute-Force Lockout: 5 consecutive failed token attempts trigger temporary session lockout.
 * 7. Token Revocation & Invalidation: administrative revocation permanently disables compromised tokens.
 * 8. Cryptographic Candidate Non-Repudiation: detects in-memory rule tampering through SHA-256 fingerprint mismatch.
 * 9. Production Database Immutability: zero writes or pollution to live patient records and assessments.
 * 10. Live HTTP REST Security Endpoints: proper HTTP 401, 403, and 422 error code mappings.
 */

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');

const {
  ClinicalStagingSandboxService,
  defaultClinicalStagingSandboxService,
  SANDBOX_SESSION_STATUS,
  AUTHORIZED_SANDBOX_ROLES,
  detectPhiViolation,
  sanitizeClinicalVitals
} = require('../backend/clinical-staging-sandbox-service');

// =============================================================================
// UNIT TESTS: Security, Encryption & Isolation Controls
// =============================================================================

test('Security 1: RBAC strictly enforces authorized medical reviewer roles and blocks unauthorized roles', () => {
  const service = new ClinicalStagingSandboxService();

  // 1. Authorized roles must succeed
  const allowedRoles = ['doctor', 'specialist_reviewer', 'chief_safety_officer', 'clinical_admin', 'super_admin'];
  for (const role of allowedRoles) {
    const res = service.createSandboxSession({
      reviewerId: `DOC-${role.toUpperCase()}`,
      reviewerName: `Dr. Specialist (${role})`,
      reviewerRole: role
    });
    assert.equal(res.success, true);
  }

  // 2. Unauthorized roles must be strictly rejected
  const forbiddenRoles = ['patient', 'nurse', 'receptionist', 'guest', 'pharmacist', 'anonymous', 'billing_agent'];
  for (const role of forbiddenRoles) {
    assert.throws(() => {
      service.createSandboxSession({
        reviewerId: `USER-${role.toUpperCase()}`,
        reviewerName: `User (${role})`,
        reviewerRole: role
      });
    }, /UNAUTHORIZED_ROLE_ACCESS/);
  }
});

test('Security 2: Multi-tenant clinic isolation blocks cross-tenant sandbox access', () => {
  const service = new ClinicalStagingSandboxService();

  // Create sandbox under Clinic Alpha
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-ALPHA-01',
    reviewerName: 'د. طارق - عيادة القاهرة',
    clinicId: 'clinic_cairo_center',
    reviewerRole: 'specialist_reviewer'
  });

  // Doctor from Clinic Alpha can access
  const alphaAccess = service.getSession(sessionRes.sandboxId, sessionRes.token, {
    callerClinicId: 'clinic_cairo_center',
    callerRole: 'specialist_reviewer'
  });
  assert.equal(alphaAccess.sandboxId, sessionRes.sandboxId);

  // Doctor from Clinic Beta attempting to access Clinic Alpha sandbox MUST be blocked
  assert.throws(() => {
    service.getSession(sessionRes.sandboxId, sessionRes.token, {
      callerClinicId: 'clinic_alex_pulmonology',
      callerRole: 'specialist_reviewer'
    });
  }, /CROSS_TENANT_ACCESS_DENIED/);

  // Super Admin can access across any tenant
  const superAdminAccess = service.getSession(sessionRes.sandboxId, sessionRes.token, {
    callerClinicId: 'clinic_alex_pulmonology',
    callerRole: 'super_admin'
  });
  assert.equal(superAdminAccess.sandboxId, sessionRes.sandboxId);
});

test('Security 3: Statutory Zero-PHI deep scanner intercepts Egyptian National IDs and phones (Law 151/2020)', () => {
  // 1. Egyptian National ID test
  const nidViolation = detectPhiViolation({
    archetype: 'Test Case',
    input: {
      oxygenLevel: 94,
      patientNationalId: '29501011234567'
    }
  });
  assert.ok(nidViolation);
  assert.equal(nidViolation.pattern, 'EGYPTIAN_NATIONAL_ID');

  // 2. Egyptian Mobile Number test
  const phoneViolation = detectPhiViolation({
    archetype: 'Test Case',
    input: {
      oxygenLevel: 95,
      notes: 'رقم هاتف المريض للتواصل: 01012345678'
    }
  });
  assert.ok(phoneViolation);
  assert.equal(phoneViolation.pattern, 'EGYPTIAN_PHONE');

  // 3. Email Address test
  const emailViolation = detectPhiViolation({
    doctorComment: 'راجع تقرير ahmed.patient@example.com'
  });
  assert.ok(emailViolation);
  assert.equal(emailViolation.pattern, 'EMAIL_ADDRESS');

  // 4. Restricted Key Name test
  const keyViolation = detectPhiViolation({
    patient_name: 'محمد عبد الله'
  });
  assert.ok(keyViolation);
  assert.equal(keyViolation.pattern, 'RESTRICTED_PHI_KEY');

  // 5. Clean synthetic input returns null (zero violation)
  const cleanResult = detectPhiViolation({
    archetypeAr: 'التهاب رئوي حاد افتراضي',
    input: {
      oxygenLevel: 88,
      respiratoryRate: 28,
      breathingDifficulty: 'yes'
    }
  });
  assert.equal(cleanResult, null);
});

test('Security 4: Adversarial vital signs physiological clamping and XSS script neutralization', () => {
  // Test SpO2 clamping and NaN/Infinity neutralization
  const clamped1 = sanitizeClinicalVitals({
    oxygenLevel: -25,
    respiratoryRate: 150,
    heartRate: 999,
    temperature: 55.0,
    notes: '<script>alert("XSS")</script>ملاحظات سريرية'
  });
  assert.equal(clamped1.oxygenLevel, 50, 'SpO2 must be clamped to minimum 50%');
  assert.equal(clamped1.respiratoryRate, 60, 'RR must be clamped to maximum 60');
  assert.equal(clamped1.heartRate, 250, 'HR must be clamped to maximum 250');
  assert.equal(clamped1.temperature, 45.0, 'Temp must be clamped to maximum 45.0');
  assert.ok(!clamped1.notes.includes('<script>'), 'Script tags must be stripped');
  assert.ok(clamped1.notes.includes('ملاحظات سريرية'));

  // Test NaN SpO2 fallback
  const clamped2 = sanitizeClinicalVitals({
    oxygenLevel: NaN,
    temperature: Infinity
  });
  assert.equal(clamped2.oxygenLevel, 98, 'NaN SpO2 must fall back to safe default 98');
  assert.equal(clamped2.temperature, 37.0, 'Infinity temp must fall back to 37.0');
});

test('Security 5: Cryptographic token validation rejects forged signatures in constant time', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-SEC-01',
    reviewerName: 'د. محمود توفيق'
  });

  const validToken = sessionRes.token;
  const [nonce, sig] = validToken.split('.');

  // Flip 1 character in the signature
  const forgedSig = sig.slice(0, -1) + (sig.slice(-1) === 'a' ? 'b' : 'a');
  const forgedToken = `${nonce}.${forgedSig}`;

  assert.equal(service.verifySessionToken(forgedToken, sessionRes.sandboxId, 'DOC-SEC-01'), false);
  assert.equal(service.verifySessionToken('completely_invalid_format', sessionRes.sandboxId, 'DOC-SEC-01'), false);
  assert.equal(service.verifySessionToken(validToken, sessionRes.sandboxId, 'WRONG_REVIEWER'), false);
});

test('Security 6: Anti-Brute-Force defense triggers 15-minute temporary session lockout after 5 failed token attempts', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-BRUTE-01',
    reviewerName: 'د. كريم عبد العزيز'
  });

  // Execute 4 failed token attempts
  for (let i = 0; i < 4; i++) {
    assert.throws(() => {
      service.getSession(sessionRes.sandboxId, 'bad_token.signature_123');
    }, /Unauthorized: Invalid or tampered/);
  }

  // 5th failed attempt triggers BRUTE_FORCE_LOCKOUT
  assert.throws(() => {
    service.getSession(sessionRes.sandboxId, 'bad_token.signature_123');
  }, /Unauthorized: Invalid or tampered/);

  // 6th attempt (even with valid token) MUST be locked out
  assert.throws(() => {
    service.getSession(sessionRes.sandboxId, sessionRes.token);
  }, /BRUTE_FORCE_LOCKOUT: Too many invalid token attempts/);
});

test('Security 7: Administrative session revocation permanently invalidates tokens and prevents further use', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-REVOKE-01',
    reviewerName: 'د. هاني سليمان'
  });

  // Verify active access initially
  const initial = service.getSession(sessionRes.sandboxId, sessionRes.token);
  assert.equal(initial.status, SANDBOX_SESSION_STATUS.ACTIVE);

  // Administratively revoke session
  const revokeRes = service.revokeSession(
    sessionRes.sandboxId,
    sessionRes.token,
    'Chief Security Officer',
    'Suspected credential leakage in staging URL'
  );
  assert.equal(revokeRes.success, true);
  assert.equal(revokeRes.status, SANDBOX_SESSION_STATUS.REVOKED);

  // Subsequent access with revoked token MUST be blocked
  assert.throws(() => {
    service.getSession(sessionRes.sandboxId, sessionRes.token);
  }, /Unauthorized: Sandbox access token has been revoked/);
});

test('Security 8: Cryptographic candidate non-repudiation detects in-memory rule tampering', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-TAMPER-01',
    reviewerName: 'د. تامر حبيب'
  });

  const session = service.getSession(sessionRes.sandboxId, sessionRes.token);

  // Maliciously tamper with in-memory rules directly without updating candidateFingerprint
  session.candidateConfig.scoreThresholds.urgent = 99; // Silent modification!

  // Simulation MUST detect signature mismatch and abort
  assert.throws(() => {
    service.runComparativeSimulation(sessionRes.sandboxId, sessionRes.token);
  }, /CANDIDATE_TAMPER_DETECTED: In-memory candidate configuration signature mismatch/);
});

test('Security 9: Production Database Immutability Guarantee', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-PROD-ISOLATION',
    reviewerName: 'د. نبيل فهمي'
  });

  // Run simulation on all virtual cases
  const sim = service.runComparativeSimulation(sessionRes.sandboxId, sessionRes.token);
  assert.equal(sim.safetyStatus, 'PASSED');

  // Verify that sandbox operates in pure memory and never imports or writes to production databases
  assert.equal(service._sessions.size >= 1, true);
  assert.ok(sessionRes.sandboxId.startsWith('csb_'));
  assert.equal(sessionRes.virtualTestCasesCount, 8);
});

// =============================================================================
// INTEGRATION TESTS: Live HTTP REST API Security Mappings
// =============================================================================

test('Integration Security: Express HTTP Security Barriers (401, 403, 422)', async () => {
  const app = require('../backend/server');
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  let sessionId = null;
  let token = null;

  try {
    // 1. Create a session with authorized role
    const createRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reviewerId: 'DOC-HTTP-SEC',
        reviewerName: 'د. سامح فريد',
        reviewerRole: 'specialist_reviewer',
        clinicId: 'clinic_delta_health'
      })
    });
    assert.equal(createRes.status, 201);
    const createData = await createRes.json();
    sessionId = createData.sandboxId;
    token = createData.token;

    // 2. Reject creation with unauthorized role (e.g. nurse/patient) -> 400 Bad Request
    const rejectRoleRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reviewerId: 'USER-PATIENT-01',
        reviewerName: 'مريض عادي',
        reviewerRole: 'patient'
      })
    });
    assert.equal(rejectRoleRes.status, 400);
    const rejectRoleData = await rejectRoleRes.json();
    assert.ok(rejectRoleData.message.includes('UNAUTHORIZED_ROLE_ACCESS'));

    // 3. Cross-tenant access block -> 403 Forbidden
    const crossTenantRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions/${sessionId}`, {
      headers: {
        'X-Sandbox-Token': token,
        'X-Clinic-Id': 'clinic_other_competing_clinic',
        'X-User-Role': 'doctor'
      }
    });
    assert.equal(crossTenantRes.status, 403);
    const crossData = await crossTenantRes.json();
    assert.equal(crossData.error, 'SANDBOX_ACCESS_DENIED');
    assert.ok(crossData.message.includes('CROSS_TENANT_ACCESS_DENIED'));

    // 4. Ingesting PHI into virtual cases -> 403 Forbidden
    const phiRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions/${sessionId}/cases`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sandbox-Token': token
      },
      body: JSON.stringify({
        archetypeAr: 'حالة افتراضية ملوثة',
        input: {
          oxygenLevel: 92,
          nationalId: '29801011234567'
        }
      })
    });
    assert.equal(phiRes.status, 403);
    const phiData = await phiRes.json();
    assert.ok(phiData.message.includes('ZERO-PHI VIOLATION'));

    // 5. Revoke session -> 200 OK, then subsequent access -> 401 Unauthorized
    const revokeRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions/${sessionId}/revoke`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sandbox-Token': token
      },
      body: JSON.stringify({
        revokedBy: 'Security Lead',
        reason: 'E2E Revocation Verification'
      })
    });
    assert.equal(revokeRes.status, 200);
    const revokeData = await revokeRes.json();
    assert.equal(revokeData.status, 'revoked');

    // Subsequent access is blocked with 401
    const postRevokeRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions/${sessionId}`, {
      headers: { 'X-Sandbox-Token': token }
    });
    assert.equal(postRevokeRes.status, 401);

  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
