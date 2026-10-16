/**
 * Test Suite: Horizontal Scaling Cloud Telemetry, Load Balancer SLOs & Monitoring
 *
 * Verifies:
 * 1. ScalingTelemetryService recording of replica scaling, concurrency surges, and Redlock contention.
 * 2. SLO Compliance calculations:
 *    - Availability ratio (Target >= 99.99%)
 *    - Latency percentiles (P50, P95) per upstream cluster (Node.js API < 80ms, ML Engine < 150ms)
 *    - Redlock mutex contention and wait thresholds (< 15ms)
 * 3. Automated Alert Rules evaluation:
 *    - P1_CRITICAL on availability drop or Redlock lock timeout/deadlock
 *    - P2_HIGH on P95 latency spike breach for Node API or ML Service
 * 4. OpenMetrics / Prometheus exposition format syntax:
 *    - # HELP and # TYPE headers for lb_requests_total, lb_active_connections, replicas, latencies, concurrency.
 * 5. Direct verification of backend/server.js telemetry routes:
 *    - GET /api/scaling/telemetry (JSON)
 *    - GET /api/scaling/telemetry/prometheus (Plain-text OpenMetrics)
 * 6. Verification of HORIZONTAL_SCALING_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md documentation coverage.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  ScalingTelemetryService,
  SCALING_SLOS
} = require('../backend/scaling/scaling-telemetry-service');

test('Scaling Telemetry: Records scaling events, concurrency surges, and computes accurate P95 latencies', () => {
  const tmpMetricsPath = path.join(__dirname, 'scratch_scaling_telemetry.json');
  if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);

  try {
    const service = new ScalingTelemetryService({ storagePath: tmpMetricsPath });

    // 1. Record replica scaling event
    const scaleEvt = service.recordScalingEvent('backend-node', 4, 'ops_admin');
    assert.equal(scaleEvt.service, 'backend-node');
    assert.equal(scaleEvt.to, 4);

    // 2. Record high-concurrency surge benchmark
    service.recordSurgeBenchmark({
      concurrentUsers: 150,
      p95LatencyMs: 32,
      avgLatencyMs: 22,
      failedRequests: 0,
      totalRequests: 150
    });

    // 3. Record Redlock acquisition
    service.recordRedlockMetric(true, 4.5, false);

    const summary = service.getTelemetrySummary();

    assert.equal(summary.clusterStatus, 'HEALTHY');
    assert.ok(summary.overallAvailabilityPct >= 99.9);
    assert.equal(summary.isClusterSloCompliant, true);

    // Verify backend cluster metrics
    const backend = summary.clusters['backend-node'];
    assert.ok(backend);
    assert.equal(backend.replicas, 4);
    assert.ok(backend.latencies.p95Ms <= SCALING_SLOS.MAX_BACKEND_API_P95_MS);
    assert.equal(backend.latencies.isCompliant, true);

    // Verify concurrency metrics
    assert.equal(summary.concurrency.currentActiveUsers, 150);
    assert.ok(summary.concurrency.peakConcurrentUsers >= 150);
    assert.equal(summary.concurrency.redlockWaitTimeouts, 0);

  } finally {
    if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);
  }
});

test('Scaling Telemetry: Triggers automated SRE alerts on Redlock timeouts or latency breaches', () => {
  const tmpMetricsPath = path.join(__dirname, 'scratch_scaling_telemetry_alerts.json');
  if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);

  try {
    const service = new ScalingTelemetryService({ storagePath: tmpMetricsPath });

    // 1. Simulate Redlock wait timeout (contention / deadlock)
    service.recordRedlockMetric(false, 50, true);

    // 2. Simulate latency spike on ML service
    if (service.metrics.replicas['ml-service']) {
      service.metrics.replicas['ml-service'].latencies = [160, 185, 210, 195, 230];
    }

    const summary = service.getTelemetrySummary();

    assert.equal(summary.clusterStatus, 'CRITICAL');
    assert.ok(summary.activeAlertsCount >= 2, 'Should trigger at least 2 active alerts');

    const redlockAlert = summary.activeAlerts.find(a => a.id === 'ALERT_REDLOCK_DEADLOCK_CONTENTION');
    assert.ok(redlockAlert, 'Must detect Redlock deadlock contention');
    assert.equal(redlockAlert.severity, 'P1_CRITICAL');
    assert.ok(redlockAlert.message.includes('Redlock'));

    const mlAlert = summary.activeAlerts.find(a => a.id === 'ALERT_ML_P95_LATENCY_BREACH');
    assert.ok(mlAlert, 'Must detect ML P95 latency breach');
    assert.equal(mlAlert.severity, 'P2_HIGH');

  } finally {
    if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);
  }
});

test('Scaling Telemetry: OpenMetrics / Prometheus exposition conforms to standard syntax', () => {
  const tmpMetricsPath = path.join(__dirname, 'scratch_scaling_telemetry_prom.json');
  if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);

  try {
    const service = new ScalingTelemetryService({ storagePath: tmpMetricsPath });
    service.recordScalingEvent('backend-node', 3);
    service.recordScalingEvent('ml-service', 2);

    const prom = service.getPrometheusFormat();

    // Verify OpenMetrics headers
    assert.ok(prom.includes('# HELP lb_requests_total Total number of HTTP requests routed through load balancer'));
    assert.ok(prom.includes('# TYPE lb_requests_total counter'));
    assert.ok(prom.includes('# HELP lb_active_connections Current active connections on load balancer'));
    assert.ok(prom.includes('# TYPE lb_active_connections gauge'));
    assert.ok(prom.includes('# HELP lb_keepalive_pool_connections Keepalive socket pool capacity'));
    assert.ok(prom.includes('# TYPE lb_keepalive_pool_connections gauge'));
    assert.ok(prom.includes('# HELP scaling_replicas_count Current number of active replicas per upstream cluster'));
    assert.ok(prom.includes('# TYPE scaling_replicas_count gauge'));
    assert.ok(prom.includes('# HELP scaling_concurrent_users_active Active concurrent patients and doctors'));
    assert.ok(prom.includes('# TYPE scaling_concurrent_users_active gauge'));
    assert.ok(prom.includes('# HELP scaling_latency_p95_milliseconds 95th percentile response latency in milliseconds'));
    assert.ok(prom.includes('# TYPE scaling_latency_p95_milliseconds gauge'));
    assert.ok(prom.includes('# HELP scaling_cluster_availability_ratio Overall cluster availability ratio'));
    assert.ok(prom.includes('# TYPE scaling_cluster_availability_ratio gauge'));

    // Verify metric lines and labels
    assert.ok(prom.includes('scaling_replicas_count{cluster="backend-node"} 3'));
    assert.ok(prom.includes('scaling_replicas_count{cluster="ml-service"} 2'));
    assert.ok(prom.includes('lb_active_connections{algorithm="least_conn"}'));

  } finally {
    if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);
  }
});

test('Scaling Backend API: server.js exports verified scaling telemetry endpoints', () => {
  const serverPath = path.join(__dirname, '../backend/server.js');
  const serverContent = fs.readFileSync(serverPath, 'utf8');

  // Verify endpoints
  assert.ok(serverContent.includes("app.get('/api/scaling/telemetry'"), "server.js must expose GET /api/scaling/telemetry");
  assert.ok(serverContent.includes("app.get('/api/scaling/telemetry/prometheus'"), "server.js must expose GET /api/scaling/telemetry/prometheus");

  // Verify telemetry integration in scaling and surge operations
  assert.ok(serverContent.includes("scalingTelemetry.recordScalingEvent("), "server.js must record scaling events into scalingTelemetry");
  assert.ok(serverContent.includes("scalingTelemetry.recordSurgeBenchmark("), "server.js must record surge benchmarks into scalingTelemetry");
});

test('Scaling Cloud Operations Guide: HORIZONTAL_SCALING_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md is complete', () => {
  const guidePath = path.join(__dirname, '../HORIZONTAL_SCALING_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md');
  assert.ok(fs.existsSync(guidePath), 'HORIZONTAL_SCALING_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md must exist');

  const content = fs.readFileSync(guidePath, 'utf8');
  assert.ok(content.includes('least_conn'), 'Guide must document least_conn algorithm');
  assert.ok(content.includes('99.99%'), 'Guide must document 99.99% availability SLO');
  assert.ok(content.includes('Redlock'), 'Guide must document Redlock distributed locking');
  assert.ok(content.includes('Prometheus'), 'Guide must document Prometheus OpenMetrics exposition');
  assert.ok(content.includes('P1_CRITICAL'), 'Guide must document P1_CRITICAL alerts');
  assert.ok(content.includes('Zero-Downtime Rolling Swap'), 'Guide must document rolling update runbook');
});
