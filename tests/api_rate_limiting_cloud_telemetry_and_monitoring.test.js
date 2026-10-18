/**
 * Test Suite: API Rate Limiting Cloud Telemetry, Metrics & SRE Observability
 * Benchmarked to Docus AI Cloud Infrastructure & Google Cloud Monitoring
 *
 * Verifies:
 * 1. Real-time telemetry metric counters:
 *    - totalRequests, allowedRequests, throttledRequests, rejectedRequests429, emergencyBypasses.
 * 2. Active clinic tenant lane concurrency tracking.
 * 3. Rate limit violations broken down by Tier and Route.
 * 4. Prometheus / OpenMetrics exposition standard compliance.
 * 5. GET /api/monitoring/rate-limits JSON summary structure.
 * 6. SRE health indicators and SLO boundary alerts.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ApiRateLimiter, RATE_LIMIT_TIERS } = require('../backend/scaling/api-rate-limiter');

test('Cloud Telemetry: Tracks accurate counters for allowed, throttled, and rejected requests', async () => {
  const limiter = new ApiRateLimiter();
  const anonTier = RATE_LIMIT_TIERS.ANONYMOUS_PUBLIC; // 20 max + 5 burst = 25

  // 1. Submit 20 normal requests
  for (let i = 0; i < 20; i++) {
    await limiter.checkRateLimit('ip_client_alpha', anonTier);
  }

  let summary = limiter.getTelemetrySummary();
  assert.equal(summary.totalRequests, 20);
  assert.equal(summary.allowedRequests, 20);
  assert.equal(summary.throttledRequests, 0);
  assert.equal(summary.rejectedRequests429, 0);

  // 2. Submit 5 burst requests (throttling lane)
  for (let i = 0; i < 5; i++) {
    await limiter.checkRateLimit('ip_client_alpha', anonTier);
  }

  summary = limiter.getTelemetrySummary();
  assert.equal(summary.totalRequests, 25);
  assert.equal(summary.allowedRequests, 25);
  assert.equal(summary.throttledRequests, 5);
  assert.equal(summary.rejectedRequests429, 0);

  // 3. Submit 3 requests exceeding capacity -> 429
  for (let i = 0; i < 3; i++) {
    await limiter.checkRateLimit('ip_client_alpha', anonTier);
  }

  summary = limiter.getTelemetrySummary();
  assert.equal(summary.totalRequests, 28);
  assert.equal(summary.allowedRequests, 25);
  assert.equal(summary.throttledRequests, 5);
  assert.equal(summary.rejectedRequests429, 3);
  assert.equal(summary.violationsByTier['ANONYMOUS_PUBLIC'], 3);

  limiter.destroy();
});

test('Cloud Telemetry: Concurrency tracking monitors active clinic tenant lanes', () => {
  const limiter = new ApiRateLimiter();

  assert.equal(limiter.activeTenantConcurrencies.size, 0);

  limiter.acquireTenantSlot('clinic_giza_1');
  limiter.acquireTenantSlot('clinic_giza_1');
  limiter.acquireTenantSlot('clinic_aswan_2');

  const summary = limiter.getTelemetrySummary();
  assert.equal(summary.activeTenantsCount, 2);
  assert.equal(limiter.activeTenantConcurrencies.get('clinic_giza_1'), 2);
  assert.equal(limiter.activeTenantConcurrencies.get('clinic_aswan_2'), 1);

  // Release slots
  limiter.releaseTenantSlot('clinic_giza_1');
  limiter.releaseTenantSlot('clinic_giza_1');
  limiter.releaseTenantSlot('clinic_aswan_2');

  const postSummary = limiter.getTelemetrySummary();
  assert.equal(postSummary.activeTenantsCount, 0);

  limiter.destroy();
});

test('Cloud Telemetry: OpenMetrics / Prometheus exporter outputs standard formatting', async () => {
  const limiter = new ApiRateLimiter();

  // Generate some traffic across tiers
  await limiter.checkRateLimit('doc_1', RATE_LIMIT_TIERS.CLINICAL_STAFF);
  await limiter.checkRateLimit('emergency_1', RATE_LIMIT_TIERS.EMERGENCY_LIFE_SAFETY);
  
  // Exceed an auth tier to test violation metric
  for (let i = 0; i < 15; i++) {
    await limiter.checkRateLimit('attacker_ip', RATE_LIMIT_TIERS.AUTH_SECURITY);
  }

  const promMetrics = limiter.exportPrometheusMetrics();

  assert.ok(promMetrics.includes('# TYPE healthvibe_ratelimit_requests_total counter'), 'Must contain requests_total type');
  assert.ok(promMetrics.includes('healthvibe_ratelimit_requests_total{status="total"}'), 'Must output total metric');
  assert.ok(promMetrics.includes('healthvibe_ratelimit_requests_total{status="allowed"}'), 'Must output allowed metric');
  assert.ok(promMetrics.includes('healthvibe_ratelimit_requests_total{status="rejected_429"}'), 'Must output rejected metric');
  assert.ok(promMetrics.includes('healthvibe_ratelimit_requests_total{status="emergency_bypass"} 1'), 'Must record emergency bypass');
  assert.ok(promMetrics.includes('# TYPE healthvibe_ratelimit_violations_by_tier_total counter'), 'Must contain tier violations counter');
  assert.ok(promMetrics.includes('healthvibe_ratelimit_violations_by_tier_total{tier="AUTH_SECURITY"} 3'), 'Must record auth security violations');

  limiter.destroy();
});

test('Cloud Telemetry: GET /api/monitoring/rate-limits JSON endpoint returns healthy status', () => {
  const limiter = new ApiRateLimiter();
  const summary = limiter.getTelemetrySummary();

  assert.equal(summary.governorStatus, 'HEALTHY');
  assert.ok(summary.timestamp);
  assert.equal(typeof summary.totalRequests, 'number');
  assert.equal(typeof summary.activeBucketsCount, 'number');

  limiter.destroy();
});

test('Cloud Config: Dynamically adapts to environment variable overrides at runtime', () => {
  const origDocusAi = process.env.RATE_LIMIT_DOCUS_AI_ASSISTANT;
  const origStaff = process.env.RATE_LIMIT_CLINICAL_STAFF;
  const origConcurrency = process.env.MAX_CONCURRENT_REQUESTS_PER_CLINIC;
  const origSalt = process.env.RATE_LIMIT_HASH_SALT;

  try {
    process.env.RATE_LIMIT_DOCUS_AI_ASSISTANT = '40';
    process.env.RATE_LIMIT_CLINICAL_STAFF = '180';
    process.env.MAX_CONCURRENT_REQUESTS_PER_CLINIC = '75';
    process.env.RATE_LIMIT_HASH_SALT = 'cloud_k8s_secret_salt_99';

    const limiter = new ApiRateLimiter();

    assert.equal(limiter.tiers.DOCUS_AI_ASSISTANT.maxRequests, 40);
    assert.equal(limiter.tiers.CLINICAL_STAFF.maxRequests, 180);
    assert.equal(limiter.config.MAX_CONCURRENT_REQUESTS_PER_CLINIC, 75);
    assert.equal(limiter.salt, 'cloud_k8s_secret_salt_99');

    limiter.destroy();
  } finally {
    if (origDocusAi !== undefined) process.env.RATE_LIMIT_DOCUS_AI_ASSISTANT = origDocusAi;
    else delete process.env.RATE_LIMIT_DOCUS_AI_ASSISTANT;

    if (origStaff !== undefined) process.env.RATE_LIMIT_CLINICAL_STAFF = origStaff;
    else delete process.env.RATE_LIMIT_CLINICAL_STAFF;

    if (origConcurrency !== undefined) process.env.MAX_CONCURRENT_REQUESTS_PER_CLINIC = origConcurrency;
    else delete process.env.MAX_CONCURRENT_REQUESTS_PER_CLINIC;

    if (origSalt !== undefined) process.env.RATE_LIMIT_HASH_SALT = origSalt;
    else delete process.env.RATE_LIMIT_HASH_SALT;
  }
});

test('Cloud Config: API_RATE_LIMITING_ENV_AND_CLOUD_CONFIG.md documentation exists and covers all required variables and metrics', () => {
  const docPath = path.resolve(__dirname, '../API_RATE_LIMITING_ENV_AND_CLOUD_CONFIG.md');
  assert.ok(fs.existsSync(docPath), 'API_RATE_LIMITING_ENV_AND_CLOUD_CONFIG.md must exist in repository root');

  const content = fs.readFileSync(docPath, 'utf8');

  // Verify all essential environment variables are formally documented
  const requiredEnvVars = [
    'ENABLE_API_RATE_LIMITER',
    'RATE_LIMIT_STORE_BACKEND',
    'RATE_LIMIT_REDIS_URL',
    'RATE_LIMIT_HASH_SALT',
    'RATE_LIMIT_CLINICAL_STAFF',
    'RATE_LIMIT_PATIENT_AUTHENTICATED',
    'RATE_LIMIT_DOCUS_AI_ASSISTANT',
    'RATE_LIMIT_CRITICAL_MUTATION',
    'RATE_LIMIT_AUTH_SECURITY',
    'RATE_LIMIT_ANONYMOUS_PUBLIC',
    'RATE_LIMIT_PARTNER_INTEGRATION',
    'MAX_CONCURRENT_REQUESTS_PER_CLINIC',
    'SLA_RATE_LIMIT_EVALUATION_LATENCY_MS'
  ];

  for (const envVar of requiredEnvVars) {
    assert.ok(content.includes(envVar), `Documentation must define environment variable: ${envVar}`);
  }

  // Verify benchmarks and compliance standards are cited
  assert.ok(content.includes('Docus AI'), 'Must cite Docus AI benchmark');
  assert.ok(content.includes('151'), 'Must cite Egyptian Data Protection Law 151/2020');
  assert.ok(content.includes('123'), 'Must cite Egyptian Emergency 123 protocol');
  assert.ok(content.includes('healthvibe_ratelimit_requests_total'), 'Must document healthvibe_ratelimit_requests_total Prometheus metric');
  assert.ok(content.includes('Fail-Open'), 'Must document Fail-Open resilience invariant');
});

