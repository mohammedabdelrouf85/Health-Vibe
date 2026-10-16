/**
 * Test Suite: Non-Sensitive Redis Caching UI Binding, Progress State & Error Handling
 *
 * Verifies:
 * 1. DOM layout and element completeness in app/index.html (Cache console, badges, buttons, banners, benchmark results).
 * 2. Script inclusion of redis-cache-client.js in app/index.html.
 * 3. RedisCacheClient stage transitions, callbacks, and Arabic error normalization.
 * 4. Integration with mock HTTP server:
 *    - Refresh cache metrics -> updates Engine, Hit Ratio, and Entries badges.
 *    - Pre-warm catalogs -> executes warmup and returns warmed count.
 *    - Invalidate domain -> purges domain cache with stage tracking.
 *    - Sub-5ms benchmark -> executes rapid queries and renders latency distribution.
 *    - Error handling -> verifies HTTP 403/400 handling and localized Arabic messages.
 * 5. Direct verification of backend/server.js cache API endpoints.
 * 6. Direct verification of app/app.js cache controller bindings.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const {
  RedisCacheClient,
  CACHE_STAGES,
  CACHE_ERROR_MESSAGES_AR
} = require('../app/modules/core/redis-cache-client');

test('Cache UI Binding: HTML structure contains all required cache console elements', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');

  const requiredElementIds = [
    'redisCacheConsoleCard',
    'cacheEngineBadge',
    'cacheHitRatioBadge',
    'cacheEntriesBadge',
    'btnRefreshCacheMetrics',
    'btnWarmupCache',
    'cacheProgressBanner',
    'cacheProgressStage',
    'cacheProgressDetail',
    'cacheErrorBanner',
    'cacheErrorMessage',
    'btnPurgeSpecialtiesCache',
    'btnPurgeClinicsCache',
    'btnPurgeTranslationsCache',
    'btnBenchmarkCacheLatency',
    'cacheBenchmarkResultsCard',
    'cacheBenchmarkLatencyBadge',
    'cacheBenchmarkList'
  ];

  for (const elId of requiredElementIds) {
    assert.ok(
      indexHtml.includes(`id="${elId}"`),
      `app/index.html must contain element with id="${elId}"`
    );
  }

  // Verify script tag inclusion
  assert.ok(
    indexHtml.includes('modules/core/redis-cache-client.js'),
    'app/index.html must include redis-cache-client.js script tag'
  );
});

test('Cache Client SDK: Stage transitions and stage listener notification', () => {
  const stageEvents = [];
  const client = new RedisCacheClient({
    baseUrl: 'http://localhost:4000',
    onStageChange: (stage, details) => {
      stageEvents.push({ stage, details });
    }
  });

  assert.equal(client.activeStage, CACHE_STAGES.IDLE);

  client.setStage(CACHE_STAGES.CONNECTING);
  assert.equal(client.activeStage, CACHE_STAGES.CONNECTING);
  assert.equal(stageEvents.length, 1);
  assert.equal(stageEvents[0].stage, 'connecting');

  client.setStage(CACHE_STAGES.WARMING, { domains: ['specialties'] });
  assert.equal(client.activeStage, CACHE_STAGES.WARMING);
  assert.equal(stageEvents[1].stage, 'warming');

  client.setStage(CACHE_STAGES.INVALIDATING, { domain: 'clinics' });
  assert.equal(client.activeStage, CACHE_STAGES.INVALIDATING);
  assert.equal(stageEvents[2].stage, 'invalidating');

  client.setStage(CACHE_STAGES.BENCHMARKING, { iterations: 50 });
  assert.equal(client.activeStage, CACHE_STAGES.BENCHMARKING);
  assert.equal(stageEvents[3].stage, 'benchmarking');

  client.setStage(CACHE_STAGES.COMPLETED, { warmed: true });
  assert.equal(client.activeStage, CACHE_STAGES.COMPLETED);

  client.setStage(CACHE_STAGES.FAILED, { error: 'WARMUP_FAILED' });
  assert.equal(client.activeStage, CACHE_STAGES.FAILED);
  assert.equal(stageEvents.length, 6);
});

test('Cache Client SDK: Error normalization translates cache errors into Arabic', () => {
  const client = new RedisCacheClient();

  // Test 403 Forbidden
  const err403 = client.normalizeError(403);
  assert.equal(err403.code, 'UNAUTHORIZED_OPERATOR');
  assert.equal(err403.statusCode, 403);
  assert.ok(err403.messageAr.includes('صلاحيات غير كافية'));

  // Test Sensitive Data Violation
  const errSensitive = client.normalizeError(400, { message: 'SENSITIVE_DATA_CACHE_VIOLATION' });
  assert.equal(errSensitive.code, 'SENSITIVE_DATA_CACHE_VIOLATION');
  assert.ok(errSensitive.messageAr.includes('بيانات سريرية أو شخصية حساسة'));

  // Test Invalidation Failed
  const errInval = client.normalizeError(500, { error: 'INVALIDATION_FAILED' });
  assert.equal(errInval.code, 'INVALIDATION_FAILED');
  assert.ok(errInval.messageAr.includes('فشلت عملية إبطال ومسح الذاكرة'));

  // Test Warmup Failed
  const errWarm = client.normalizeError(500, { error: 'WARMUP_FAILED' });
  assert.equal(errWarm.code, 'WARMUP_FAILED');
  assert.ok(errWarm.messageAr.includes('تعذر التحميل المسبق وتدفئة الذاكرة'));

  // Test Generic Error
  const errGeneric = client.normalizeError(500, { error: 'UNKNOWN_ERROR' });
  assert.equal(errGeneric.messageAr, CACHE_ERROR_MESSAGES_AR.GENERIC_ERROR);
});

test('Cache UI Integration: Mock HTTP server verifies API binding, DOM updates, and error handling', async () => {
  let cacheState = {
    isDistributed: true,
    clientType: 'redis-cluster',
    memoryEntriesCount: 85,
    hitRatioPct: 98.4,
    hits: 420,
    misses: 7
  };

  let warmupCalled = false;
  let benchmarkCalled = false;
  let purgedDomain = null;

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-monitoring-key');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/cache/metrics') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        isDistributed: cacheState.isDistributed,
        clientType: cacheState.clientType,
        memoryEntriesCount: cacheState.memoryEntriesCount,
        stats: {
          hits: cacheState.hits,
          misses: cacheState.misses,
          hitRatioPct: cacheState.hitRatioPct,
          sets: 150,
          invalidations: 4,
          stampedePreventions: 32
        }
      }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/cache/warmup') {
      warmupCalled = true;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        warmedCount: 3,
        domains: ['specialties', 'catalogs', 'translations']
      }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/cache/invalidate') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', () => {
        const payload = JSON.parse(body || '{}');
        if (payload.domain === 'unauthorized') {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            error: 'UNAUTHORIZED_OPERATOR',
            message: 'صلاحيات غير كافية.'
          }));
          return;
        }

        purgedDomain = payload.domain;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          domain: payload.domain,
          message: `تم تفريغ كاش ${payload.domain} بنجاح.`
        }));
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/cache/benchmark') {
      benchmarkCalled = true;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        iterations: 50,
        avgLatencyMs: 1.25,
        p95LatencyMs: 2.10,
        isSub5msSlaCompliant: true,
        integrityCheck: 'HMAC-SHA256 verified'
      }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'NOT_FOUND' }));
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const domState = {
      cacheEngineBadge: { textContent: '', className: '' },
      cacheHitRatioBadge: { textContent: '', className: '' },
      cacheEntriesBadge: { textContent: '', className: '' },
      cacheProgressBanner: { style: { display: 'none' } },
      cacheErrorBanner: { style: { display: 'none' } },
      cacheErrorMessage: { textContent: '' }
    };

    const mockDocument = {
      getElementById: (id) => domState[id] || { textContent: '', style: {}, className: '' }
    };

    const stageTimeline = [];
    const client = new RedisCacheClient({
      baseUrl,
      onStageChange: (stage, details) => {
        stageTimeline.push({ stage, details });
        const banner = mockDocument.getElementById('cacheProgressBanner');
        if (stage === 'idle' || stage === null) {
          banner.style.display = 'none';
        } else {
          banner.style.display = 'block';
        }
      }
    });

    // 1. Fetch metrics
    const metricsData = await client.getCacheMetrics();
    assert.equal(metricsData.success, true);
    assert.equal(metricsData.isDistributed, true);
    assert.equal(metricsData.stats.hitRatioPct, 98.4);

    // Update DOM simulation
    domState.cacheEngineBadge.textContent = metricsData.isDistributed ? 'المحرك: Redis 7' : 'المحرك: Local LRU';
    domState.cacheHitRatioBadge.textContent = `نسبة الإصابة: ${metricsData.stats.hitRatioPct}%`;
    domState.cacheEntriesBadge.textContent = `العناصر: ${metricsData.memoryEntriesCount} مخبأ`;

    assert.equal(domState.cacheEngineBadge.textContent, 'المحرك: Redis 7');
    assert.equal(domState.cacheHitRatioBadge.textContent, 'نسبة الإصابة: 98.4%');
    assert.equal(domState.cacheEntriesBadge.textContent, 'العناصر: 85 مخبأ');

    // 2. Pre-warm catalogs
    const warmData = await client.warmupCatalogs();
    assert.equal(warmData.success, true);
    assert.equal(warmData.warmedCount, 3);
    assert.equal(warmupCalled, true);

    // 3. Invalidate domain
    const invalData = await client.invalidateDomain('specialties');
    assert.equal(invalData.success, true);
    assert.equal(purgedDomain, 'specialties');

    // 4. Run sub-5ms latency benchmark
    const benchData = await client.runCacheBenchmark(50);
    assert.equal(benchData.success, true);
    assert.ok(benchData.p95LatencyMs <= 5.0, 'P95 latency must be <= 5ms');
    assert.equal(benchmarkCalled, true);

    // 5. Test unauthorized invalidation (403)
    let caught403 = null;
    try {
      await client.invalidateDomain('unauthorized');
    } catch (err) {
      caught403 = err;
    }
    assert.ok(caught403, 'Unauthorized invalidation must throw');
    assert.equal(caught403.statusCode, 403);
    assert.equal(caught403.code, 'UNAUTHORIZED_OPERATOR');
    assert.ok(caught403.messageAr.includes('صلاحيات غير كافية'));

    // Verify stage lifecycle transitions were tracked
    const stageNames = stageTimeline.map(s => s.stage);
    assert.ok(stageNames.includes(CACHE_STAGES.CONNECTING));
    assert.ok(stageNames.includes(CACHE_STAGES.WARMING));
    assert.ok(stageNames.includes(CACHE_STAGES.INVALIDATING));
    assert.ok(stageNames.includes(CACHE_STAGES.BENCHMARKING));
    assert.ok(stageNames.includes(CACHE_STAGES.COMPLETED));
    assert.ok(stageNames.includes(CACHE_STAGES.FAILED));

  } finally {
    server.close();
  }
});

test('Cache Backend API: server.js exports verified cache endpoints', () => {
  const serverPath = path.join(__dirname, '../backend/server.js');
  const serverContent = fs.readFileSync(serverPath, 'utf8');

  assert.ok(serverContent.includes("app.get('/api/cache/metrics'"), "server.js must expose GET /api/cache/metrics");
  assert.ok(serverContent.includes("app.post('/api/cache/warmup'"), "server.js must expose POST /api/cache/warmup");
  assert.ok(serverContent.includes("app.post('/api/cache/invalidate'"), "server.js must expose POST /api/cache/invalidate");
  assert.ok(serverContent.includes("app.post('/api/cache/benchmark'"), "server.js must expose POST /api/cache/benchmark");
});

test('Cache UI Controller: app/app.js exposes required cache operations on window', () => {
  const appJsPath = path.join(__dirname, '../app/app.js');
  const appJsContent = fs.readFileSync(appJsPath, 'utf8');

  const requiredBindings = [
    'window.getRedisCacheClient = getRedisCacheClient;',
    'window.updateCacheProgressUI = updateCacheProgressUI;',
    'window.showCacheError = showCacheError;',
    'window.dismissCacheError = dismissCacheError;',
    'window.refreshCacheMetrics = refreshCacheMetrics;',
    'window.warmupCacheCatalogs = warmupCacheCatalogs;',
    'window.purgeDomainCache = purgeDomainCache;',
    'window.benchmarkCacheLatency = benchmarkCacheLatency;'
  ];

  for (const binding of requiredBindings) {
    assert.ok(
      appJsContent.includes(binding),
      `app/app.js must bind ${binding}`
    );
  }
});
