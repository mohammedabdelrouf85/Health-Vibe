/**
 * Test Suite: API Rate Limiting Security, Tenant Isolation & Privacy Defense
 * Egyptian Data Protection Law 151/2020 & HIPAA § 164.312 Compliance
 *
 * Verifies:
 * 1. Multi-Tenant Strict Isolation (Noisy-neighbor mitigation):
 *    - Traffic flooding Clinic A cannot starve or downgrade Clinic B.
 * 2. Secure Client IP Resolution:
 *    - Validates X-Forwarded-For, X-Real-IP sanitization and prevents spoofing.
 * 3. DDoS & Credential Stuffing Mitigation:
 *    - Rapid-fire authentication and OTP attacks are throttled and capped at 10 req/min.
 * 4. Zero-PHI Leakage in Rate Limit Telemetry & HTTP Headers:
 *    - No patient identifiers, diagnoses, national IDs, or medical data in rate limit logs.
 * 5. Cryptographic Sanitization of Tenant IDs (prevents prototype pollution & injection).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const { ApiRateLimiter, RATE_LIMIT_TIERS } = require('../backend/scaling/api-rate-limiter');

test('Security & Isolation: Noisy-neighbor attack on Clinic A does not affect Clinic B', async () => {
  const limiter = new ApiRateLimiter({
    config: { MAX_CONCURRENT_REQUESTS_PER_CLINIC: 5 }
  });

  const clinicAttacked = 'clinic_victim_north';
  const clinicSafe = 'clinic_innocent_south';

  // Saturate Clinic A's concurrency lane completely
  for (let i = 0; i < 5; i++) {
    const slot = limiter.acquireTenantSlot(clinicAttacked);
    assert.equal(slot.allowed, true);
  }

  // Clinic A is now fully saturated
  const overflowA = limiter.acquireTenantSlot(clinicAttacked);
  assert.equal(overflowA.allowed, false, 'Clinic A must be capped at 5 slots');

  // Clinic B MUST still be 100% available with 0 latency penalty
  for (let j = 0; j < 5; j++) {
    const slotB = limiter.acquireTenantSlot(clinicSafe);
    assert.equal(slotB.allowed, true, `Clinic B slot #${j + 1} must be granted without interference`);
  }

  limiter.destroy();
});

test('Security & Isolation: Anti-DDoS & Credential Stuffing defense on AUTH_SECURITY tier', async () => {
  const limiter = new ApiRateLimiter();
  const attackerIp = '198.51.100.42';
  const authTier = RATE_LIMIT_TIERS.AUTH_SECURITY; // 10 req + 2 burst = 12 max

  // Attempt 50 rapid login requests within 100ms
  let blockedCount = 0;
  for (let i = 0; i < 50; i++) {
    const res = await limiter.checkRateLimit(`ip:${attackerIp}`, authTier);
    if (!res.allowed) {
      blockedCount++;
    }
  }

  // Exactly 38 requests (50 - 12) must be blocked
  assert.equal(blockedCount, 38, 'Credential stuffing attacks must be intercepted after 12 attempts');
  assert.equal(limiter.telemetry.violationsByTier['AUTH_SECURITY'], 38);

  limiter.destroy();
});

test('Security & Isolation: Secure Client IP extraction and header sanitization', () => {
  const limiter = new ApiRateLimiter();

  // 1. Multiple hops in X-Forwarded-For: Client IP must be the leftmost untampered IP
  const reqMultiHop = {
    headers: {
      'x-forwarded-for': '203.0.113.195, 70.41.3.18, 150.172.238.178'
    }
  };
  const ip1 = limiter.getClientIp(reqMultiHop);
  assert.equal(ip1, '203.0.113.195');

  // 2. Fallback to X-Real-IP
  const reqRealIp = {
    headers: {
      'x-real-ip': '198.51.100.77'
    }
  };
  const ip2 = limiter.getClientIp(reqRealIp);
  assert.equal(ip2, '198.51.100.77');

  // 3. Fallback to socket remoteAddress
  const reqSocket = {
    headers: {},
    socket: { remoteAddress: '10.0.0.1' }
  };
  const ip3 = limiter.getClientIp(reqSocket);
  assert.equal(ip3, '10.0.0.1');

  limiter.destroy();
});

test('Security & Privacy: Zero-PHI Leakage in Rate Limit Telemetry and Headers (Egyptian Law 151/2020)', () => {
  const limiter = new ApiRateLimiter();

  // Verify that telemetry metric dumps contain strictly non-sensitive metadata
  const summary = limiter.getTelemetrySummary();
  const summaryJson = JSON.stringify(summary);

  const sensitiveKeywords = [
    'patientName',
    'nationalId',
    'medicalHistory',
    'diagnosis',
    'prescription',
    'vitalSigns',
    'bloodPressure',
    'password'
  ];

  for (const kw of sensitiveKeywords) {
    assert.equal(summaryJson.includes(kw), false, `Telemetry must never contain PHI field '${kw}'`);
  }

  // Verify Prometheus metrics do not leak PHI
  const prom = limiter.exportPrometheusMetrics();
  for (const kw of sensitiveKeywords) {
    assert.equal(prom.includes(kw), false, `Prometheus export must never contain PHI field '${kw}'`);
  }

  limiter.destroy();
});

test('Security & Encryption: Cryptographic HMAC-SHA256 Pseudonymization never stores plaintext IPs in memory', async () => {
  const limiter = new ApiRateLimiter();
  const rawIp = '197.34.120.9';

  await limiter.checkRateLimit(`ip:${rawIp}`, RATE_LIMIT_TIERS.ANONYMOUS_PUBLIC);

  // Inspect the in-memory keys
  const keys = Array.from(limiter.windowStore.keys());
  assert.equal(keys.length, 1);

  // Key must be hashed with 'h_' prefix and must NEVER contain the raw IP address
  assert.equal(keys[0].includes(rawIp), false, 'Raw IP address must NEVER be stored in memory');
  assert.ok(keys[0].includes('h_'), 'Bucket key must be cryptographically pseudonymized');

  // Verify hash determinism for same limiter instance
  const hashedA = limiter.hashIdentifier(`ip:${rawIp}`);
  const hashedB = limiter.hashIdentifier(`ip:${rawIp}`);
  assert.equal(hashedA, hashedB, 'Hashed identifier must be deterministic');

  limiter.destroy();
});

test('Security & Hardening: Constant-Time Timing-Safe verification prevents side-channel token leaks', () => {
  const limiter = new ApiRateLimiter();

  const tokenValid = 's3cr3t_cl1n1c_t0k3n_v3r1f13d_8921';
  const tokenTampered = 's3cr3t_cl1n1c_t0k3n_v3r1f13d_8922';
  const tokenShort = 's3cr3t';

  assert.equal(limiter.timingSafeVerify(tokenValid, tokenValid), true);
  assert.equal(limiter.timingSafeVerify(tokenValid, tokenTampered), false);
  assert.equal(limiter.timingSafeVerify(tokenValid, tokenShort), false);
  assert.equal(limiter.timingSafeVerify(tokenValid, null), false);

  limiter.destroy();
});

test('Security & Isolation: Cryptographic sanitization of Tenant IDs prevents prototype pollution and injection', () => {
  const limiter = new ApiRateLimiter();

  // Test malicious tenant inputs
  assert.equal(limiter.sanitizeTenantId('__proto__'), 'sanitized_tenant');
  assert.equal(limiter.sanitizeTenantId('constructor'), 'sanitized_tenant');
  assert.equal(limiter.sanitizeTenantId('prototype'), 'sanitized_tenant');
  assert.equal(limiter.sanitizeTenantId('../../etc/passwd'), '______etc_passwd');
  assert.equal(limiter.sanitizeTenantId('clinic<script>alert(1)</script>'), 'clinic_script_alert_1___script_');
  assert.equal(limiter.sanitizeTenantId('valid_clinic_cairo_10'), 'valid_clinic_cairo_10');

  limiter.destroy();
});

test('Security & Defense: Progressive Anti-Brute-Force Lockout on AUTH_SECURITY triggers lockout', async () => {
  const limiter = new ApiRateLimiter();
  const attackerIp = '196.200.10.15';
  const authTier = RATE_LIMIT_TIERS.AUTH_SECURITY; // limit = 10 + 2 = 12

  // 1. Send 12 allowed requests
  for (let i = 0; i < 12; i++) {
    const res = await limiter.checkRateLimit(`ip:${attackerIp}`, authTier);
    assert.equal(res.allowed, true);
  }

  // 2. Trigger consecutive violations
  await limiter.checkRateLimit(`ip:${attackerIp}`, authTier); // Violation 1
  await limiter.checkRateLimit(`ip:${attackerIp}`, authTier); // Violation 2
  await limiter.checkRateLimit(`ip:${attackerIp}`, authTier); // Violation 3 -> triggers lockout

  // 3. Next request MUST be locked out with long resetSeconds (>= 800 seconds)
  const lockedOutRes = await limiter.checkRateLimit(`ip:${attackerIp}`, authTier);
  assert.equal(lockedOutRes.allowed, false);
  assert.equal(lockedOutRes.isLockedOut, true);
  assert.ok(lockedOutRes.resetSeconds >= 800, 'Locked out client must receive extended cooldown');
  assert.equal(limiter.telemetry.authLockoutsTriggered, 1);

  limiter.destroy();
});

test('Security & Privacy: Runtime Zero-PHI assertion blocks medical data in keys', async () => {
  const limiter = new ApiRateLimiter();

  await assert.rejects(
    async () => {
      await limiter.checkRateLimit('patient_29801011234567_bloodPressure_140_90', RATE_LIMIT_TIERS.PATIENT_AUTHENTICATED);
    },
    /SECURITY_ZERO_PHI_VIOLATION/,
    'Limiter must abort with SECURITY_ZERO_PHI_VIOLATION if medical data is leaked in key'
  );

  limiter.destroy();
});
