/**
 * Test Suite: Non-Sensitive Redis Caching Cloud Telemetry, SLOs & Monitoring
 *
 * Verifies:
 * 1. CacheTelemetryService recording of hits, misses, latencies, and domain metrics.
 * 2. SLO Compliance calculations:
 *    - Availability ratio (Target >= 99.99%)
 *    - Latency percentiles (P50, P95) ensuring sub-5ms SLA
 *    - Cache hit ratio (Target >= 90%)
 * 3. Automated SRE Alert Rules evaluation:
 *    - P1_CRITICAL on cache tampering or PHI leak attempt
 *    - P2_HIGH on P95 latency spike (> 5ms) or hit ratio drop (< 80%)
 *    - P3_WARNING on memory pressure (> 80%)
 * 4. OpenMetrics / Prometheus exposition format syntax:
 *    - # HELP and # TYPE headers for hits, misses, latency, memory, and domain breakdowns.
 * 5. Direct verification of backend/server.js telemetry routes:
 *    - GET /api/cache/telemetry (JSON)
 *    - GET /api/cache/telemetry/prometheus (Plain-text OpenMetrics)
 * 6. Verification of REDIS_NON_SENSITIVE_CACHING_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md documentation coverage.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  CacheTelemetryService,
  CACHE_SLOS
} = require('../backend/cache/cache-telemetry-service');

test('Cache Telemetry: Records operations, computes accurate P95 latency and hit ratio', () => {
  const tmpMetricsPath = path.join(__dirname, 'scratch_cache_telemetry.json');
  if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);

  try {
    const service = new CacheTelemetryService({ storagePath: tmpMetricsPath });

    // Record sample operations
    service.recordOperation('hit', 'specialties', 1.2);
    service.recordOperation('hit', 'clinics', 1.4);
    service.recordOperation('hit', 'translations', 1.1);
    service.recordOperation('miss', 'clinics', 3.5);
    service.recordOperation('stampede_prevented', 'specialties', 0.2);

    const summary = service.getTelemetrySummary();

    assert.equal(summary.clusterStatus, 'HEALTHY');
    assert.equal(summary.isClusterSloCompliant, true);
    assert.ok(summary.slos.hitRatioPct >= 90.0);
    assert.ok(summary.latencies.p95Ms <= CACHE_SLOS.MAX_QUERY_LATENCY_P95_MS);
    assert.equal(summary.operations.stampedePreventions >= 1, true);

    // Verify domain breakdown
    assert.ok(summary.domains.specialties);
    assert.ok(summary.domains.clinics);
    assert.ok(summary.domains.translations);

  } finally {
    if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);
  }
});

test('Cache Telemetry: Triggers automated SRE alerts on tampering, PHI violation, or latency breach', () => {
  const tmpMetricsPath = path.join(__dirname, 'scratch_cache_telemetry_alerts.json');
  if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);

  try {
    const service = new CacheTelemetryService({ storagePath: tmpMetricsPath });

    // 1. Simulate HMAC signature tampering detection
    service.recordOperation('tamper_detected');

    // 2. Simulate PHI attempt blocked
    service.recordOperation('phi_blocked');

    // 3. Simulate latency breach (> 5ms)
    service.metrics.latencies = [6.2, 7.5, 8.1, 9.4, 5.8];

    const summary = service.getTelemetrySummary();

    assert.equal(summary.clusterStatus, 'CRITICAL');
    assert.ok(summary.activeAlertsCount >= 3, 'Must trigger at least 3 active alerts');

    const tamperAlert = summary.activeAlerts.find(a => a.id === 'ALERT_CACHE_POISONING_DETECTED');
    assert.ok(tamperAlert, 'Must detect cache poisoning');
    assert.equal(tamperAlert.severity, 'P1_CRITICAL');

    const phiAlert = summary.activeAlerts.find(a => a.id === 'ALERT_PHI_CACHE_VIOLATION_BLOCKED');
    assert.ok(phiAlert, 'Must detect PHI violation attempt');
    assert.equal(phiAlert.severity, 'P1_CRITICAL');

    const latencyAlert = summary.activeAlerts.find(a => a.id === 'ALERT_CACHE_LATENCY_SLA_BREACH');
    assert.ok(latencyAlert, 'Must detect latency SLA breach');
    assert.equal(latencyAlert.severity, 'P2_HIGH');

  } finally {
    if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);
  }
});

test('Cache Telemetry: OpenMetrics / Prometheus exposition conforms to standard syntax', () => {
  const tmpMetricsPath = path.join(__dirname, 'scratch_cache_telemetry_prom.json');
  if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);

  try {
    const service = new CacheTelemetryService({ storagePath: tmpMetricsPath });
    service.recordOperation('hit', 'specialties', 1.2);

    const prom = service.getPrometheusFormat();

    // Verify OpenMetrics headers
    assert.ok(prom.includes('# HELP redis_cache_hits_total Total number of successful cache hits'));
    assert.ok(prom.includes('# TYPE redis_cache_hits_total counter'));
    assert.ok(prom.includes('# HELP redis_cache_misses_total Total number of cache misses'));
    assert.ok(prom.includes('# TYPE redis_cache_misses_total counter'));
    assert.ok(prom.includes('# HELP redis_cache_hit_ratio_percent Overall cache hit ratio percentage'));
    assert.ok(prom.includes('# TYPE redis_cache_hit_ratio_percent gauge'));
    assert.ok(prom.includes('# HELP redis_cache_latency_p95_milliseconds 95th percentile query latency in milliseconds'));
    assert.ok(prom.includes('# TYPE redis_cache_latency_p95_milliseconds gauge'));
    assert.ok(prom.includes('# HELP redis_cache_stampede_preventions_total Deduplicated single-flight queries'));
    assert.ok(prom.includes('# TYPE redis_cache_stampede_preventions_total counter'));
    assert.ok(prom.includes('# HELP redis_cache_phi_violations_blocked_total Prohibited PHI cache write attempts blocked'));
    assert.ok(prom.includes('# TYPE redis_cache_phi_violations_blocked_total counter'));
    assert.ok(prom.includes('# HELP redis_cache_tamper_detections_total Cryptographic HMAC signature failures'));
    assert.ok(prom.includes('# TYPE redis_cache_tamper_detections_total counter'));

    // Verify domain metric lines
    assert.ok(prom.includes('redis_cache_domain_hits_total{domain="specialties"}'));
    assert.ok(prom.includes('redis_cache_domain_hits_total{domain="clinics"}'));

  } finally {
    if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);
  }
});

test('Cache Backend API: server.js exports verified cache telemetry endpoints', () => {
  const serverPath = path.join(__dirname, '../backend/server.js');
  const serverContent = fs.readFileSync(serverPath, 'utf8');

  assert.ok(serverContent.includes("app.get('/api/cache/telemetry'"), "server.js must expose GET /api/cache/telemetry");
  assert.ok(serverContent.includes("app.get('/api/cache/telemetry/prometheus'"), "server.js must expose GET /api/cache/telemetry/prometheus");
});

test('Cache Cloud Operations Guide: REDIS_NON_SENSITIVE_CACHING_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md is complete', () => {
  const guidePath = path.join(__dirname, '../REDIS_NON_SENSITIVE_CACHING_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md');
  assert.ok(fs.existsSync(guidePath), 'REDIS_NON_SENSITIVE_CACHING_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md must exist');

  const content = fs.readFileSync(guidePath, 'utf8');
  assert.ok(content.includes('Memorystore'), 'Guide must document Google Cloud Memorystore');
  assert.ok(content.includes('ElastiCache'), 'Guide must document AWS ElastiCache');
  assert.ok(content.includes('5.0 ms') || content.includes('5ms'), 'Guide must document sub-5ms SLA');
  assert.ok(content.includes('Prometheus'), 'Guide must document Prometheus OpenMetrics');
  assert.ok(content.includes('ALERT_CACHE_POISONING_DETECTED'), 'Guide must document P1 alert runbooks');
  assert.ok(content.includes('151 لسنة 2020'), 'Guide must cite Egyptian Law 151/2020');
});
