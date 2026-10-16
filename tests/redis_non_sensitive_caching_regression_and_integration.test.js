/**
 * Test Suite: Non-Sensitive Redis Caching Regression & Integration Invariants
 *
 * Invariants Tested:
 * 1. REGRESSION 1: Zero-PHI Leakage & Clinical Routes Cache-Control Invariant (Strict no-store).
 * 2. REGRESSION 2: Cache Stampede (Dogpiling) Under Extreme High-Concurrency Contract (100 concurrent workers).
 * 3. REGRESSION 3: Cryptographic Integrity & Anti-Tamper Parity Contract (HMAC-SHA256 over Unicode & nested JSON).
 * 4. REGRESSION 4: LRU Eviction & Memory Footprint Bounds Contract (Strict cap on in-memory entries).
 * 5. REGRESSION 5: Multi-Tenant Clinic Isolation & Cross-Tenant Leakage Defense.
 * 6. REGRESSION 6: Redis Outage (ECONNREFUSED) & Transparent Local Fallback Contract.
 * 7. REGRESSION 7: Dynamic Catalogs & Translations Live Invalidation Sync Contract.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  RedisCacheService,
  ALLOWED_CACHE_DOMAINS,
  PROHIBITED_PHI_FIELDS
} = require('../backend/cache/redis-cache-service');

const {
  CachedCatalogsManager
} = require('../backend/cache/cached-catalogs-manager');

test('REGRESSION 1: Zero-PHI Leakage & Clinical Routes Cache-Control Invariant', () => {
  const serverPath = path.join(__dirname, '../backend/server.js');
  const serverContent = fs.readFileSync(serverPath, 'utf8');

  // Verify clinical routes are explicitly protected by no-store, no-cache
  assert.ok(
    serverContent.includes("req.path.startsWith('/api/cases')"),
    'server.js must guard /api/cases against caching'
  );
  assert.ok(
    serverContent.includes("req.path.startsWith('/api/patient')"),
    'server.js must guard /api/patient against caching'
  );
  assert.ok(
    serverContent.includes("req.path.startsWith('/api/reports')"),
    'server.js must guard /api/reports against caching'
  );
  assert.ok(
    serverContent.includes("res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');"),
    'Clinical routes must strictly enforce no-store, no-cache'
  );

  // Verify RedisCacheService rejects all PROHIBITED_PHI_FIELDS across nested structures
  const cache = new RedisCacheService();
  for (const field of PROHIBITED_PHI_FIELDS) {
    const maliciousPayload = {
      title: 'Valid Title',
      details: {
        category: 'general',
        [field]: 'sensitive_clinical_value'
      }
    };

    assert.throws(() => {
      cache.validateNonSensitiveData(maliciousPayload);
    }, (err) => {
      return err.message.includes('SENSITIVE_DATA_CACHE_VIOLATION') && err.message.includes(field);
    }, `Field '${field}' must be strictly rejected by Zero-PHI guardrail`);
  }
});

test('REGRESSION 2: Cache Stampede (Dogpiling) Under Extreme High-Concurrency Contract', async () => {
  const cache = new RedisCacheService();
  let underlyingDbHits = 0;

  const simulatedDbQuery = async () => {
    underlyingDbHits++;
    // Simulate real database I/O latency
    await new Promise(resolve => setTimeout(resolve, 60));
    return [
      { code: 'PED', nameAr: 'طب الأطفال', nameEn: 'Pediatrics' },
      { code: 'ORTHO', nameAr: 'جراحة العظام', nameEn: 'Orthopedics' },
      { code: 'NEURO', nameAr: 'طب المخ والأعصاب', nameEn: 'Neurology' }
    ];
  };

  // Dispatch 100 concurrent requests simultaneously for the same un-cached key
  const workers = Array.from({ length: 100 }, () =>
    cache.getOrSet('specialties', 'all_active', simulatedDbQuery)
  );

  const results = await Promise.all(workers);

  // Invariant 1: Exactly 1 database query executed
  assert.equal(underlyingDbHits, 1, 'Database must be hit exactly ONCE during high-concurrency surge');

  // Invariant 2: 99 calls deduplicated in flight
  const metrics = cache.getMetrics();
  assert.equal(metrics.stats.stampedePreventions, 99, 'Must prevent 99 redundant database queries');

  // Invariant 3: All 100 callers received identical, uncorrupted results
  assert.equal(results.length, 100);
  for (const res of results) {
    assert.equal(res.length, 3);
    assert.equal(res[0].code, 'PED');
    assert.equal(res[1].code, 'ORTHO');
    assert.equal(res[2].code, 'NEURO');
  }
});

test('REGRESSION 3: Cryptographic Integrity & Anti-Tamper Parity Contract', async () => {
  const cache = new RedisCacheService({
    integritySecret: 'clinical-vault-integrity-key-2026-secret'
  });

  const testPayloads = [
    { type: 'simple_string', val: 'نص باللغة العربية مع محارف خاصة: !@#$%^&*()' },
    { type: 'nested_object', clinics: [{ id: 1, name: 'عيادة الأمل', branches: ['القاهرة', 'الجيزة'] }] },
    { type: 'empty_array', items: [] },
    { type: 'large_catalog', specialties: Array.from({ length: 50 }, (_, i) => ({ id: i, code: `SPEC_${i}` })) }
  ];

  for (let idx = 0; idx < testPayloads.length; idx++) {
    const payload = testPayloads[idx];
    const subKey = `test_payload_${idx}`;

    await cache.set('catalogs', subKey, payload);

    // Verify valid retrieval
    const retrieved = await cache.get('catalogs', subKey);
    assert.deepEqual(retrieved, payload);

    // Tamper with internal raw string
    const fullKey = cache.resolveKey('catalogs', subKey);
    const rawEntry = cache.memoryStore.get(fullKey);
    const parsedEnvelope = JSON.parse(rawEntry.value);

    // Invalidate signature by appending a single character
    parsedEnvelope.sig = parsedEnvelope.sig.slice(0, -1) + (parsedEnvelope.sig.endsWith('a') ? 'b' : 'a');
    rawEntry.value = JSON.stringify(parsedEnvelope);
    cache.memoryStore.set(fullKey, rawEntry);

    // Retrieval MUST fail and auto-purge
    const tampered = await cache.get('catalogs', subKey);
    assert.equal(tampered, null, 'Tampered signature must result in rejection and null return');
    assert.equal(cache.memoryStore.has(fullKey), false, 'Tampered key must be purged immediately');
  }

  assert.equal(cache.stats.tamperDetections, testPayloads.length);
});

test('REGRESSION 4: LRU Eviction & Memory Footprint Bounds Contract', async () => {
  const MAX_ENTRIES = 20;
  const cache = new RedisCacheService({
    maxMemoryEntries: MAX_ENTRIES,
    defaultTtl: 300
  });

  // Insert 35 items sequentially
  for (let i = 1; i <= 35; i++) {
    await cache.set('translations', `key_${i}`, { index: i, text: `النص رقم ${i}` });
  }

  const metrics = cache.getMetrics();

  // Invariant 1: Total memory entries MUST NOT exceed MAX_ENTRIES
  assert.ok(
    metrics.memoryEntriesCount <= MAX_ENTRIES,
    `Memory cache size (${metrics.memoryEntriesCount}) must be <= maxMemoryEntries (${MAX_ENTRIES})`
  );

  // Invariant 2: Oldest entries (1 through 15) must have been evicted in LRU order
  for (let i = 1; i <= 15; i++) {
    const oldVal = await cache.get('translations', `key_${i}`);
    assert.equal(oldVal, null, `Old key_${i} must have been evicted`);
  }

  // Invariant 3: Newest entries (16 through 35) must still be present
  for (let i = 16; i <= 35; i++) {
    const newVal = await cache.get('translations', `key_${i}`);
    assert.ok(newVal, `Recent key_${i} must still be accessible`);
    assert.equal(newVal.index, i);
  }
});

test('REGRESSION 5: Multi-Tenant Clinic Isolation & Cross-Tenant Leakage Defense', async () => {
  const cache = new RedisCacheService();

  const clinics = ['clinic_cairo_center', 'clinic_alex_care', 'clinic_giza_health', 'clinic_mansoura_clinic', 'clinic_aswan_medical'];

  // Seed cache for all 5 clinics
  for (const cId of clinics) {
    await cache.set('clinics', `tenant:${cId}:info`, {
      clinicId: cId,
      phone: '0223456789',
      isVerified: true
    });
  }

  // Verify all 5 are accessible
  for (const cId of clinics) {
    const val = await cache.get('clinics', `tenant:${cId}:info`);
    assert.ok(val);
    assert.equal(val.clinicId, cId);
  }

  // Purge clinic_giza_health only
  await cache.invalidateClinicTenant('clinic_giza_health');

  // Verify clinic_giza_health is purged
  assert.equal(await cache.get('clinics', 'tenant:clinic_giza_health:info'), null);

  // Verify the other 4 clinics are 100% untouched
  for (const cId of ['clinic_cairo_center', 'clinic_alex_care', 'clinic_mansoura_clinic', 'clinic_aswan_medical']) {
    const val = await cache.get('clinics', `tenant:${cId}:info`);
    assert.ok(val, `Clinic ${cId} cache must remain intact`);
    assert.equal(val.clinicId, cId);
  }
});

test('REGRESSION 6: Redis Outage (ECONNREFUSED) & Transparent Local Fallback Contract', async () => {
  // Mock Redis client simulating a hard connection failure (ECONNREFUSED)
  const failingRedisClient = {
    setex: async () => {
      const err = new Error('connect ECONNREFUSED 127.0.0.1:6379');
      err.code = 'ECONNREFUSED';
      throw err;
    },
    get: async () => {
      const err = new Error('connect ECONNREFUSED 127.0.0.1:6379');
      err.code = 'ECONNREFUSED';
      throw err;
    },
    del: async () => {
      const err = new Error('connect ECONNREFUSED 127.0.0.1:6379');
      err.code = 'ECONNREFUSED';
      throw err;
    }
  };

  const resilientCache = new RedisCacheService({
    redisClient: failingRedisClient
  });

  const sampleData = { governorateCode: 'EGY-CAI', nameAr: 'محافظة القاهرة' };

  // Write must succeed via local memory fallback without throwing error to caller
  const setSuccess = await resilientCache.set('catalogs', 'cairo_gov', sampleData);
  assert.equal(setSuccess, true, 'set() must return true even when Redis throws ECONNREFUSED');

  // Read must succeed via local memory fallback
  const retrievedData = await resilientCache.get('catalogs', 'cairo_gov');
  assert.deepEqual(retrievedData, sampleData, 'get() must return cached data from local memory');

  // Invalidate must succeed without throwing
  const invalidated = await resilientCache.invalidate('catalogs', 'cairo_gov');
  assert.equal(invalidated, true);
  assert.equal(await resilientCache.get('catalogs', 'cairo_gov'), null);
});

test('REGRESSION 7: Dynamic Catalogs & Translations Live Invalidation Sync Contract', async () => {
  const manager = new CachedCatalogsManager();

  let specialtyDbQueryCount = 0;
  let currentSpecialtiesList = [
    { code: 'PULM', nameAr: 'أمراض الصدر والجهاز التنفسي' }
  ];

  const fetchSpecialties = async () => {
    specialtyDbQueryCount++;
    return [...currentSpecialtiesList];
  };

  // 1. Initial fetch -> DB query
  const res1 = await manager.getSpecialties(fetchSpecialties);
  assert.equal(res1.length, 1);
  assert.equal(specialtyDbQueryCount, 1);

  // 2. Immediate second fetch -> Cache hit (no DB query)
  const res2 = await manager.getSpecialties(fetchSpecialties);
  assert.equal(res2.length, 1);
  assert.equal(specialtyDbQueryCount, 1);

  // 3. Admin adds a new specialty in the database
  currentSpecialtiesList.push({ code: 'ALLERG', nameAr: 'الحساسية والمناعة' });

  // 4. Admin operation triggers live invalidation
  await manager.invalidateSpecialties();

  // 5. Subsequent fetch -> must query fresh DB data
  const res3 = await manager.getSpecialties(fetchSpecialties);
  assert.equal(res3.length, 2);
  assert.equal(res3[1].code, 'ALLERG');
  assert.equal(specialtyDbQueryCount, 2, 'Must query DB after invalidation');
});
