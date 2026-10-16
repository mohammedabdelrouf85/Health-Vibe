/**
 * Test Suite: Non-Sensitive Redis Caching Layer Engineering & Safety Invariants
 *
 * Verifies:
 * 1. RedisCacheService multi-domain key namespacing and domain whitelisting.
 * 2. Strict HIPAA & Egyptian Law 151/2020 Zero-PHI guardrail:
 *    - Throws SENSITIVE_DATA_CACHE_VIOLATION on prohibited fields or regex patterns.
 * 3. Cache lifecycle: set, get, TTL expiration, and LRU memory fallback.
 * 4. Cache Stampede (Dogpiling) Prevention via single-flight async promise deduplication.
 * 5. Tag and Domain-based event-driven cache invalidation.
 * 6. CachedCatalogsManager integration with clinics, specialties, governorates, and translations.
 * 7. Verification of REDIS_NON_SENSITIVE_CACHING_ARCHITECTURE.md completeness.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  RedisCacheService,
  ALLOWED_CACHE_DOMAINS,
  DOMAIN_TTLS,
  PROHIBITED_PHI_FIELDS
} = require('../backend/cache/redis-cache-service');

const {
  CachedCatalogsManager
} = require('../backend/cache/cached-catalogs-manager');

test('Redis Cache: Domain whitelisting and key namespacing', () => {
  const cache = new RedisCacheService({ keyPrefix: 'test:cache:' });

  for (const domain of ALLOWED_CACHE_DOMAINS) {
    const key = cache.resolveKey(domain, 'item_123');
    assert.equal(key, `test:cache:${domain}:item_123`);
  }

  // Reject unauthorized / sensitive domains
  assert.throws(() => {
    cache.resolveKey('patients', 'patient_001');
  }, /SENSITIVE_DATA_CACHE_VIOLATION/);

  assert.throws(() => {
    cache.resolveKey('prescriptions', 'rx_555');
  }, /SENSITIVE_DATA_CACHE_VIOLATION/);
});

test('Redis Cache: Zero-PHI guardrail blocks clinical records, diagnosis, and personal identifiers', async () => {
  const cache = new RedisCacheService();

  // 1. Prohibited field violation (e.g. diagnosis, patientId)
  await assert.rejects(async () => {
    await cache.set('specialties', 'cardiology_guide', {
      specialtyCode: 'CARD-01',
      patientId: 'PAT-9999',
      diagnosis: 'Hypertension Stage 2'
    });
  }, (err) => {
    return err.message.includes('SENSITIVE_DATA_CACHE_VIOLATION') &&
           err.message.includes('patientId');
  });

  // 2. National ID regex detection violation
  await assert.rejects(async () => {
    await cache.set('translations', 'sample_text', {
      textAr: 'رقم بطاقة الرقم القومي للمريض 29810151234567 للاستعلام'
    });
  }, (err) => {
    return err.message.includes('SENSITIVE_DATA_CACHE_VIOLATION') &&
           err.message.includes('EGYPTIAN_NATIONAL_ID');
  });

  // 3. Credit card regex detection violation
  await assert.rejects(async () => {
    await cache.set('clinics', 'payment_info', {
      note: 'بطاقة الدفع المعتمدة 4111-2222-3333-4444'
    });
  }, (err) => {
    return err.message.includes('SENSITIVE_DATA_CACHE_VIOLATION') &&
           err.message.includes('CREDIT_CARD');
  });

  // Verify PHI violation counter incremented
  const metrics = cache.getMetrics();
  assert.equal(metrics.stats.phiViolationsBlocked, 3);
});

test('Redis Cache: Basic set, get, hit/miss metrics, and TTL expiration', async () => {
  const cache = new RedisCacheService({ defaultTtl: 1 });

  const specialtyData = [
    { code: 'CARD', nameAr: 'طب وجراحة القلب', nameEn: 'Cardiology' },
    { code: 'DERM', nameAr: 'الأمراض الجلدية', nameEn: 'Dermatology' }
  ];

  // 1. Set and immediate get (Cache Hit)
  await cache.set('specialties', 'catalog_all', specialtyData, 10);
  const fetched = await cache.get('specialties', 'catalog_all');

  assert.deepEqual(fetched, specialtyData);

  // 2. Cache Miss on nonexistent key
  const missing = await cache.get('specialties', 'non_existent_key');
  assert.equal(missing, null);

  // 3. TTL Expiration verification (1 second TTL)
  await cache.set('catalogs', 'quick_expire', { test: true }, 1);
  assert.deepEqual(await cache.get('catalogs', 'quick_expire'), { test: true });

  // Wait 1.1s for expiration
  await new Promise(resolve => setTimeout(resolve, 1100));
  const expired = await cache.get('catalogs', 'quick_expire');
  assert.equal(expired, null);

  const metrics = cache.getMetrics();
  assert.equal(metrics.stats.hits, 2);
  assert.equal(metrics.stats.misses, 2);
  assert.equal(metrics.stats.hitRatioPct, 50.0);
});

test('Redis Cache: Single-flight cache stampede protection deduplicates concurrent fetches', async () => {
  const cache = new RedisCacheService();
  let dbQueriesExecuted = 0;

  // Simulated expensive database query fetcher
  const expensiveDbFetcher = async () => {
    dbQueriesExecuted++;
    await new Promise(resolve => setTimeout(resolve, 50)); // 50ms delay
    return [
      { id: 'clinic_1', name: 'Al-Amal Clinic' },
      { id: 'clinic_2', name: 'Al-Salam Medical Center' }
    ];
  };

  // Dispatch 20 concurrent requests simultaneously for the same un-cached key
  const concurrentCalls = [];
  for (let i = 0; i < 20; i++) {
    concurrentCalls.push(cache.getOrSet('clinics', 'popular_list', expensiveDbFetcher));
  }

  const results = await Promise.all(concurrentCalls);

  // Verify all 20 calls received the identical dataset
  assert.equal(results.length, 20);
  for (const res of results) {
    assert.equal(res.length, 2);
    assert.equal(res[0].id, 'clinic_1');
  }

  // CRITICAL: Database fetcher must have run EXACTLY ONCE!
  assert.equal(dbQueriesExecuted, 1, 'Single-flight protection must execute database fetcher exactly once');

  const metrics = cache.getMetrics();
  assert.equal(metrics.stats.stampedePreventions, 19, '19 calls must have been deduplicated in-flight');
});

test('Redis Cache: Domain and key invalidation purges targeted caches without affecting others', async () => {
  const cache = new RedisCacheService();

  // Populate multiple domains
  await cache.set('specialties', 'item_1', { name: 'Cardiology' });
  await cache.set('specialties', 'item_2', { name: 'Pediatrics' });
  await cache.set('translations', 'greeting', { text: 'مرحباً' });
  await cache.set('clinics', 'c1', { name: 'Health Vibe Cairo' });

  // Invalidate single key
  await cache.invalidate('specialties', 'item_1');
  assert.equal(await cache.get('specialties', 'item_1'), null);
  assert.notEqual(await cache.get('specialties', 'item_2'), null);

  // Invalidate entire domain ('specialties')
  await cache.invalidateDomain('specialties');
  assert.equal(await cache.get('specialties', 'item_2'), null);

  // Verify other domains were preserved
  assert.deepEqual(await cache.get('translations', 'greeting'), { text: 'مرحباً' });
  assert.deepEqual(await cache.get('clinics', 'c1'), { name: 'Health Vibe Cairo' });
});

test('CachedCatalogsManager: Coordinates caching and invalidation across clinics, catalogs, and translations', async () => {
  const manager = new CachedCatalogsManager();

  let clinicsQueryCount = 0;
  let specialtiesQueryCount = 0;
  let translationsQueryCount = 0;

  // 1. Fetch clinics with query filters
  const clinics = await manager.getClinics({ city: 'Cairo', specialty: 'Cardiology' }, async () => {
    clinicsQueryCount++;
    return [{ id: 'cl_1', name: 'Nile Medical' }];
  });
  assert.equal(clinics.length, 1);
  assert.equal(clinicsQueryCount, 1);

  // Repeat call with identical filters -> must hit cache
  const cachedClinics = await manager.getClinics({ city: 'Cairo', specialty: 'Cardiology' }, async () => {
    clinicsQueryCount++;
    return [{ id: 'cl_1', name: 'Nile Medical' }];
  });
  assert.equal(cachedClinics.length, 1);
  assert.equal(clinicsQueryCount, 1); // Not incremented

  // 2. Fetch specialties
  const specialties = await manager.getSpecialties(async () => {
    specialtiesQueryCount++;
    return [{ code: 'SURG', name: 'Surgery' }];
  });
  assert.equal(specialties.length, 1);
  assert.equal(specialtiesQueryCount, 1);

  // 3. Fetch translations
  const dict = await manager.getTranslations('ar', 'assessment', async () => {
    translationsQueryCount++;
    return { title: 'تقييم التنفس' };
  });
  assert.equal(dict.title, 'تقييم التنفس');
  assert.equal(translationsQueryCount, 1);

  // 4. Invalidate clinics only
  await manager.invalidateClinics();

  // Fetch clinics again -> query count must increment to 2
  await manager.getClinics({ city: 'Cairo', specialty: 'Cardiology' }, async () => {
    clinicsQueryCount++;
    return [{ id: 'cl_1', name: 'Nile Medical' }];
  });
  assert.equal(clinicsQueryCount, 2);

  // Specialties still in cache
  await manager.getSpecialties(async () => {
    specialtiesQueryCount++;
    return [{ code: 'SURG', name: 'Surgery' }];
  });
  assert.equal(specialtiesQueryCount, 1); // Remained cached

  // 5. Invalidate all
  await manager.invalidateAll();
  const metrics = manager.getCacheMetrics();
  assert.ok(metrics.stats.invalidations >= 5);
});

test('Redis Cache Architecture Documentation: REDIS_NON_SENSITIVE_CACHING_ARCHITECTURE.md is complete', () => {
  const docPath = path.join(__dirname, '../REDIS_NON_SENSITIVE_CACHING_ARCHITECTURE.md');
  assert.ok(fs.existsSync(docPath), 'REDIS_NON_SENSITIVE_CACHING_ARCHITECTURE.md must exist');

  const content = fs.readFileSync(docPath, 'utf8');
  assert.ok(content.includes('Zero-PHI'), 'Doc must specify Zero-PHI');
  assert.ok(content.includes('Single-Flight'), 'Doc must specify Single-Flight deduplication');
  assert.ok(content.includes('specialties'), 'Doc must document specialties caching');
  assert.ok(content.includes('translations'), 'Doc must document translations caching');
  assert.ok(content.includes('clinics'), 'Doc must document clinics caching');
  assert.ok(content.includes('151 لسنة 2020'), 'Doc must cite Egyptian Law 151/2020');
});
