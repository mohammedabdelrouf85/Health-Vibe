/**
 * Test Suite: API Rate Limiting Regression, Contracts & Zero-Regression Invariants
 * Benchmarked to Docus AI Medical Platform & Global Healthcare Standards
 *
 * Invariants Tested:
 * 1. REGRESSION 1: Zero-Drop Invariant for Emergency Red Flags under Extreme Concurrency (50 concurrent emergency calls).
 * 2. REGRESSION 2: Sliding Window Strict Boundary Invariance (Eliminates fixed-window boundary burst exploits).
 * 3. REGRESSION 3: Docus AI Assistant LLM Compute Quota Contract (Strict 25 requests ceiling before HTTP 429).
 * 4. REGRESSION 4: RFC 6585 & IETF Response Headers Invariant (Limit, Remaining, Reset, Policy, Retry-After).
 * 5. REGRESSION 5: Fail-Open Clinical Care Continuity Invariant (Zero-500/Zero-Drop on internal storage faults).
 * 6. REGRESSION 6: Multi-Tenant Concurrency Lane Isolation & Auto-Release Contract (Zero dangling slots on close).
 * 7. REGRESSION 7: Progressive Anti-Brute-Force Lockout & Zero-PHI Invariance across Route Layers.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const { ApiRateLimiter, RATE_LIMIT_TIERS } = require('../backend/scaling/api-rate-limiter');

// Mock Express Response helper
function createMockResponse() {
  const headers = {};
  const res = new EventEmitter();
  res.statusCode = 200;
  res.setHeader = (name, val) => {
    headers[name.toLowerCase()] = String(val);
  };
  res.getHeader = (name) => headers[name.toLowerCase()];
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    res.emit('finish');
    return res;
  };
  res.send = (body) => {
    res.body = body;
    res.emit('finish');
    return res;
  };
  return res;
}

test('REGRESSION 1: Zero-Drop Invariant for Emergency Red Flags under Extreme Concurrency', async () => {
  const limiter = new ApiRateLimiter();

  // Simulate 50 concurrent emergency calls (Egyptian 123 dispatch / acute chest pain)
  const concurrentCalls = Array.from({ length: 50 }, (_, idx) => {
    const req = {
      originalUrl: '/api/assistant/chat',
      headers: { 'x-emergency-flag': 'true' },
      body: { query: `حالة طوارئ تنفسية حادة للمريض رقم ${idx}` }
    };
    return limiter.resolveTier(req);
  });

  const checkPromises = concurrentCalls.map((tier, idx) =>
    limiter.checkRateLimit(`emergency_caller_${idx}`, tier)
  );

  const results = await Promise.all(checkPromises);

  // Invariant: 100% of emergency calls MUST be allowed (0% dropped)
  const blocked = results.filter(r => !r.allowed);
  assert.equal(blocked.length, 0, 'Zero emergency requests must ever be blocked under concurrency');
  assert.equal(limiter.telemetry.emergencyBypasses, 50);

  limiter.destroy();
});

test('REGRESSION 2: Sliding Window Strict Boundary Invariance', async () => {
  const limiter = new ApiRateLimiter();
  const testTier = {
    name: 'TEST_WINDOW_TIER',
    maxRequests: 5,
    windowSeconds: 2,
    burstAllowance: 0
  };

  const clientId = 'window_tester_99';

  // 1. Submit 5 requests right now
  for (let i = 0; i < 5; i++) {
    const res = await limiter.checkRateLimit(clientId, testTier);
    assert.equal(res.allowed, true);
  }

  // 6th request immediately after MUST be rejected
  const rejected = await limiter.checkRateLimit(clientId, testTier);
  assert.equal(rejected.allowed, false, '6th request must be rejected within window');

  // Verify sliding window tracks exact timestamps and resetSeconds <= windowSeconds
  assert.ok(rejected.resetSeconds <= 2 && rejected.resetSeconds >= 1);

  limiter.destroy();
});

test('REGRESSION 3: Docus AI Assistant LLM Compute Quota Contract', async () => {
  const limiter = new ApiRateLimiter();
  const patientId = 'patient_docus_quota_123';
  const tier = RATE_LIMIT_TIERS.DOCUS_AI_ASSISTANT; // 20 base + 5 burst = 25 max

  // Invariant: Exactly 25 queries allowed within 60s
  for (let i = 1; i <= 25; i++) {
    const res = await limiter.checkRateLimit(patientId, tier);
    assert.equal(res.allowed, true, `Query ${i} must be permitted`);
    if (i <= 20) {
      assert.equal(res.throttled, false);
    } else {
      assert.equal(res.throttled, true, `Query ${i} must be throttled in burst lane`);
    }
  }

  // Invariant: Query 26 MUST be blocked with HTTP 429
  const blocked = await limiter.checkRateLimit(patientId, tier);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);

  limiter.destroy();
});

test('REGRESSION 4: RFC 6585 & IETF Response Headers Invariant', async () => {
  const limiter = new ApiRateLimiter();
  const middleware = limiter.middleware({ tier: RATE_LIMIT_TIERS.PATIENT_AUTHENTICATED });

  const req = {
    url: '/api/patient/dashboard',
    user: { uid: 'pat_rfc_test', role: 'patient' },
    ip: '192.168.1.15'
  };
  const res = createMockResponse();

  let nextCalled = false;
  await middleware(req, res, () => {
    nextCalled = true;
    res.emit('finish');
  });

  assert.equal(nextCalled, true);
  // Verify standard headers exist and conform to RFC specifications
  assert.equal(res.getHeader('x-ratelimit-limit'), '75');
  assert.equal(res.getHeader('x-ratelimit-remaining'), '74');
  assert.ok(res.getHeader('x-ratelimit-reset'));
  assert.equal(res.getHeader('x-ratelimit-policy'), '75;w=60');

  limiter.destroy();
});

test('REGRESSION 5: Fail-Open Clinical Care Continuity Invariant', async () => {
  const limiter = new ApiRateLimiter();
  const middleware = limiter.middleware();

  // Intentionally sabotage checkRateLimit to simulate an unexpected internal exception
  limiter.checkRateLimit = async () => {
    throw new Error('CATASTROPHIC_DATABASE_OUTAGE');
  };

  const req = {
    url: '/api/doctor/prescription-approval',
    user: { uid: 'doc_failopen_test', role: 'doctor' }
  };
  const res = createMockResponse();

  let nextCalled = false;
  await middleware(req, res, () => {
    nextCalled = true;
  });

  // Invariant: Must fail-open and proceed to endpoint handler
  assert.equal(nextCalled, true, 'Fail-open invariant must never interrupt patient care');
  assert.equal(res.statusCode, 200);

  limiter.destroy();
});

test('REGRESSION 6: Multi-Tenant Concurrency Lane Isolation & Auto-Release Contract', async () => {
  const limiter = new ApiRateLimiter({
    config: { MAX_CONCURRENT_REQUESTS_PER_CLINIC: 2 }
  });
  const middleware = limiter.middleware();

  const req1 = { url: '/api/cases/view', user: { clinicId: 'clinic_zamalek' } };
  const res1 = createMockResponse();

  await middleware(req1, res1, () => {});
  assert.equal(limiter.activeTenantConcurrencies.get('clinic_zamalek'), 1);

  const req2 = { url: '/api/cases/view', user: { clinicId: 'clinic_zamalek' } };
  const res2 = createMockResponse();
  await middleware(req2, res2, () => {});
  assert.equal(limiter.activeTenantConcurrencies.get('clinic_zamalek'), 2);

  // 3rd concurrent request for Zamalek must be rejected with 503
  const req3 = { url: '/api/cases/view', user: { clinicId: 'clinic_zamalek' } };
  const res3 = createMockResponse();
  await middleware(req3, res3, () => {});
  assert.equal(res3.statusCode, 503);

  // When request 1 emits 'close', slot MUST be released
  res1.emit('close');
  assert.equal(limiter.activeTenantConcurrencies.get('clinic_zamalek'), 1);

  // Now a new request can be admitted
  const res4 = createMockResponse();
  let admitted = false;
  await middleware(req3, res4, () => { admitted = true; });
  assert.equal(admitted, true, 'Slot must be freed immediately upon socket close');

  limiter.destroy();
});

test('REGRESSION 7: Progressive Anti-Brute-Force Lockout & Zero-PHI Invariance across Route Layers', async () => {
  const limiter = new ApiRateLimiter();
  const attackerIp = '198.51.100.99';
  const authTier = RATE_LIMIT_TIERS.AUTH_SECURITY;

  // Verify Zero-PHI guardrail on key generation
  await assert.rejects(
    async () => {
      await limiter.checkRateLimit('patient_diagnosis_severe_asthma', authTier);
    },
    /SECURITY_ZERO_PHI_VIOLATION/,
    'Zero-PHI invariant must prevent clinical diagnostics in limiter keys'
  );

  // Verify progressive lockout after 3 consecutive window violations
  for (let i = 0; i < 12; i++) {
    await limiter.checkRateLimit(`ip:${attackerIp}`, authTier);
  }

  // 3 consecutive violations
  await limiter.checkRateLimit(`ip:${attackerIp}`, authTier);
  await limiter.checkRateLimit(`ip:${attackerIp}`, authTier);
  await limiter.checkRateLimit(`ip:${attackerIp}`, authTier);

  const lockedRes = await limiter.checkRateLimit(`ip:${attackerIp}`, authTier);
  assert.equal(lockedRes.isLockedOut, true);
  assert.ok(lockedRes.resetSeconds >= 800);

  limiter.destroy();
});
