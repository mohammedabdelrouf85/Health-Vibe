/**
 * Test Suite: Non-Sensitive Redis Caching Security, Cryptographic Integrity & Multi-Tenant Isolation
 *
 * Verifies:
 * 1. Cryptographic HMAC-SHA256 integrity envelope & timing-safe signature verification.
 * 2. Cache Poisoning defense & Tamper detection (corrupted payload or signature rejected and purged).
 * 3. Redis command injection & CRLF attack defenses (rejects \r, \n, \0, whitespace).
 * 4. Multi-tenant clinic boundary isolation & tenant-scoped invalidation.
 * 5. Zero-PHI security guardrail callback & audit logging integration.
 * 6. Docker container security configuration for Redis (internal network, no host port exposure, cap_drop ALL).
 * 7. Verification of REDIS_NON_SENSITIVE_CACHING_SECURITY_AND_ISOLATION_GUIDE.md completeness.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  RedisCacheService,
  ALLOWED_CACHE_DOMAINS
} = require('../backend/cache/redis-cache-service');

test('Cache Security: Cryptographic HMAC-SHA256 envelope and timing-safe signature verification', async () => {
  const cache = new RedisCacheService({
    integritySecret: 'test-secret-key-1234567890-abcdef'
  });

  const payload = {
    specialtyCode: 'CARDIO-01',
    nameAr: 'طب القلب والأوعية الدموية'
  };

  await cache.set('specialties', 'cardio_entry', payload);

  // Directly inspect internal stored envelope
  const fullKey = cache.resolveKey('specialties', 'cardio_entry');
  const storedEntry = cache.memoryStore.get(fullKey);
  assert.ok(storedEntry, 'Cache entry must exist');

  const envelope = JSON.parse(storedEntry.value);
  assert.equal(envelope.v, 1);
  assert.ok(envelope.cachedAt > 0);
  assert.ok(envelope.sig && envelope.sig.length === 64, 'Signature must be a 64-char HMAC-SHA256 hex string');
  assert.deepEqual(envelope.payload, payload);

  // Fetch through standard API -> must succeed and verify signature
  const fetched = await cache.get('specialties', 'cardio_entry');
  assert.deepEqual(fetched, payload);
  assert.equal(cache.stats.hits, 1);
  assert.equal(cache.stats.tamperDetections, 0);
});

test('Cache Security: Tamper detection rejects poisoned cache payloads and auto-purges key', async () => {
  const cache = new RedisCacheService({
    integritySecret: 'test-secret-key-1234567890-abcdef'
  });

  await cache.set('translations', 'welcome_msg', { text: 'أهلاً بكم في عيادتنا' });

  const fullKey = cache.resolveKey('translations', 'welcome_msg');
  const storedEntry = cache.memoryStore.get(fullKey);
  const envelope = JSON.parse(storedEntry.value);

  // 1. Attack simulation: Adversary tampers with the payload text without knowing secret key
  envelope.payload.text = 'رابط احتيالي خبيث http://malicious-phishing.com';
  storedEntry.value = JSON.stringify(envelope);
  cache.memoryStore.set(fullKey, storedEntry);

  // 2. Fetch must fail signature verification, increment tamperDetections, and return null
  const tamperedFetch = await cache.get('translations', 'welcome_msg');
  assert.equal(tamperedFetch, null, 'Tampered payload must be rejected as cache miss');
  assert.equal(cache.stats.tamperDetections, 1, 'Must increment tamper detection counter');

  // 3. Verify key was auto-purged from memory to prevent subsequent poisoned reads
  assert.equal(cache.memoryStore.has(fullKey), false, 'Poisoned key must be purged');
});

test('Cache Security: Redis command injection & CRLF attack defenses', () => {
  const cache = new RedisCacheService();

  // Attack 1: CRLF Injection (\r\n) attempt
  assert.throws(() => {
    cache.resolveKey('specialties', 'cardio\r\nSET injected_key evil');
  }, (err) => {
    return err.message.includes('CACHE_KEY_INJECTION_DETECTED');
  });

  // Attack 2: Whitespace injection attempt
  assert.throws(() => {
    cache.resolveKey('clinics', 'cairo FLUSHALL');
  }, (err) => {
    return err.message.includes('CACHE_KEY_INJECTION_DETECTED');
  });

  // Attack 3: Null byte injection attempt
  assert.throws(() => {
    cache.resolveKey('catalogs', 'governorate\0evil');
  }, (err) => {
    return err.message.includes('CACHE_KEY_INJECTION_DETECTED');
  });

  const metrics = cache.getMetrics();
  assert.equal(metrics.stats.keyInjectionBlocked, 3);
});

test('Cache Security: Multi-tenant clinic boundary isolation and tenant-scoped invalidation', async () => {
  const cache = new RedisCacheService();

  // 1. Resolve tenant keys
  const clinicAKey = cache.resolveTenantKey('clinic_alpha', 'working_hours');
  const clinicBKey = cache.resolveTenantKey('clinic_beta', 'working_hours');

  assert.equal(clinicAKey, 'healthvibe:cache:clinics:tenant:clinic_alpha:working_hours');
  assert.equal(clinicBKey, 'healthvibe:cache:clinics:tenant:clinic_beta:working_hours');

  // Reject malicious tenant ID attempting directory breakout
  assert.throws(() => {
    cache.resolveTenantKey('../../system_admin', 'secret');
  }, /INVALID_TENANT_ID/);

  // 2. Set tenant data
  await cache.set('clinics', 'tenant:clinic_alpha:working_hours', { hours: '9AM - 5PM' });
  await cache.set('clinics', 'tenant:clinic_beta:working_hours', { hours: '12PM - 8PM' });

  // 3. Invalidate Clinic Alpha only
  await cache.invalidateClinicTenant('clinic_alpha');

  // Verify Clinic Alpha is purged, while Clinic Beta remains intact
  const alphaVal = await cache.get('clinics', 'tenant:clinic_alpha:working_hours');
  const betaVal = await cache.get('clinics', 'tenant:clinic_beta:working_hours');

  assert.equal(alphaVal, null, 'Clinic Alpha cache must be cleared');
  assert.deepEqual(betaVal, { hours: '12PM - 8PM' }, 'Clinic Beta cache must remain pristine');
});

test('Cache Security: Security violation callback triggers on PHI detection', async () => {
  const securityViolations = [];
  const cache = new RedisCacheService({
    onSecurityViolation: (event) => {
      securityViolations.push(event);
    }
  });

  // Attempt to set prohibited clinical field
  await assert.rejects(async () => {
    await cache.set('clinics', 'test_violation', {
      clinicName: 'Cairo Center',
      diagnosis: 'Acute Bronchitis'
    });
  });

  assert.equal(securityViolations.length, 1);
  assert.equal(securityViolations[0].type, 'PROHIBITED_FIELD_DETECTED');
  assert.equal(securityViolations[0].field, 'diagnosis');
});

test('Cache Infrastructure Security: docker-compose isolates Redis on internal tier without host exposure', () => {
  const composePath = path.join(__dirname, '../docker-compose.yml');
  assert.ok(fs.existsSync(composePath), 'docker-compose.yml must exist');

  const content = fs.readFileSync(composePath, 'utf8');

  // Verify Redis service isolation invariants
  assert.ok(content.includes('healthvibe-redis'), 'docker-compose must define healthvibe-redis container');
  assert.ok(content.includes('data_isolated_tier'), 'docker-compose must isolate Redis in data_isolated_tier');
  assert.ok(!content.includes('"6379:6379"'), 'docker-compose must NOT bind Redis port 6379 to host');
  assert.ok(content.includes('expose:'), 'docker-compose must only expose Redis internally');
  assert.ok(content.includes('cap_drop:'), 'docker-compose must drop Linux capabilities');
  assert.ok(content.includes('no-new-privileges:true'), 'docker-compose must prevent privilege escalation');
  assert.ok(content.includes('--loglevel') && content.includes('warning'), 'docker-compose must restrict Redis log level to prevent payload leaking');
});

test('Cache Security Guide: REDIS_NON_SENSITIVE_CACHING_SECURITY_AND_ISOLATION_GUIDE.md is complete', () => {
  const guidePath = path.join(__dirname, '../REDIS_NON_SENSITIVE_CACHING_SECURITY_AND_ISOLATION_GUIDE.md');
  assert.ok(fs.existsSync(guidePath), 'REDIS_NON_SENSITIVE_CACHING_SECURITY_AND_ISOLATION_GUIDE.md must exist');

  const content = fs.readFileSync(guidePath, 'utf8');
  assert.ok(content.includes('Zero-Trust'), 'Guide must document Zero-Trust philosophy');
  assert.ok(content.includes('HMAC-SHA256'), 'Guide must document HMAC-SHA256 tamper-proofing');
  assert.ok(content.includes('data_isolated_tier'), 'Guide must document data_isolated_tier');
  assert.ok(content.includes('151 لسنة 2020'), 'Guide must cite Egyptian Law 151/2020');
  assert.ok(content.includes('HIPAA'), 'Guide must cite HIPAA compliance');
  assert.ok(content.includes('Multi-Tenant'), 'Guide must document Multi-Tenant isolation');
});
