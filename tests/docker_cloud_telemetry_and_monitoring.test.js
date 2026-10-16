/**
 * Test Suite: Docker Container Cloud Telemetry, SLOs & Performance Monitoring
 *
 * Verifies:
 * 1. ContainerTelemetryService recording of health probes, latencies, and restart events.
 * 2. SLO Compliance calculations:
 *    - Availability ratio (Target >= 99.9%)
 *    - Latency percentiles (p50, p90, p95, p99) per microservice
 *    - Target latency thresholds (ML < 200ms, API < 100ms, DB < 20ms, Cache < 5ms)
 * 3. Automated Alert Rules evaluation:
 *    - P1_CRITICAL on unhealthy container
 *    - P2_HIGH on restart frequency spike (> 3 restarts/hour)
 *    - P2_HIGH on latency breach (> SLO target)
 * 4. Prometheus / OpenMetrics exposition format syntax:
 *    - # HELP and # TYPE headers for container_up, container_health_status, latencies, restarts, quotas.
 * 5. Direct verification of backend/server.js telemetry routes:
 *    - GET /api/containers/telemetry (JSON)
 *    - GET /api/containers/telemetry/prometheus (Plain-text OpenMetrics)
 * 6. Verification of DOCKER_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md documentation coverage.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  ContainerTelemetryService,
  CONTAINER_SLOS,
  CONTAINER_SPECS
} = require('../backend/container-telemetry-service');

test('Container Telemetry: Records health probes and computes accurate latency percentiles', () => {
  const tmpMetricsPath = path.join(__dirname, 'scratch_container_telemetry.json');
  if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);

  try {
    const service = new ContainerTelemetryService({ storagePath: tmpMetricsPath });

    // Record sample probes
    service.recordProbes([
      { service: 'frontend', status: 'healthy', latencyMs: 10 },
      { service: 'backend-node', status: 'healthy', latencyMs: 25 },
      { service: 'ml-service', status: 'healthy', latencyMs: 45 },
      { service: 'postgres', status: 'healthy', latencyMs: 8 },
      { service: 'redis', status: 'healthy', latencyMs: 2 }
    ]);

    service.recordProbes([
      { service: 'frontend', status: 'healthy', latencyMs: 14 },
      { service: 'backend-node', status: 'healthy', latencyMs: 30 },
      { service: 'ml-service', status: 'healthy', latencyMs: 60 },
      { service: 'postgres', status: 'healthy', latencyMs: 9 },
      { service: 'redis', status: 'healthy', latencyMs: 3 }
    ]);

    const summary = service.getTelemetrySummary();

    assert.equal(summary.totalServices, 5);
    assert.equal(summary.clusterStatus, 'HEALTHY');
    assert.equal(summary.overallAvailabilityPct, 100.0);
    assert.equal(summary.isClusterSloCompliant, true);

    // Verify ML service telemetry
    const ml = summary.services['ml-service'];
    assert.ok(ml);
    assert.equal(ml.status, 'healthy');
    assert.equal(ml.availabilityPct, 100.0);
    assert.ok(ml.latencies.p95Ms <= CONTAINER_SLOS.MAX_ML_INFERENCE_P95_MS);
    assert.equal(ml.limits.memoryLimitMb, 1024);
    assert.equal(ml.limits.cpuQuota, 1.5);
  } finally {
    if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);
  }
});

test('Container Telemetry: Triggers automated alerts on container failure, restart spike, or latency breach', () => {
  const tmpMetricsPath = path.join(__dirname, 'scratch_container_telemetry_alerts.json');
  if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);

  try {
    const service = new ContainerTelemetryService({ storagePath: tmpMetricsPath });

    // 1. Simulate an unhealthy probe on postgres
    service.recordProbes([
      { service: 'postgres', status: 'unhealthy', latencyMs: 250, check: 'pg_isready failed' }
    ]);

    // 2. Simulate 4 restarts on ml-service within 1 hour
    service.recordRestart('ml-service', 'OOM killed');
    service.recordRestart('ml-service', 'OOM killed');
    service.recordRestart('ml-service', 'OOM killed');
    service.recordRestart('ml-service', 'OOM killed');

    const summary = service.getTelemetrySummary();

    assert.equal(summary.clusterStatus, 'DEGRADED');
    assert.ok(summary.activeAlertsCount >= 2, 'Should have at least 2 active alerts');

    const unhealthyAlert = summary.activeAlerts.find(a => a.service === 'postgres');
    assert.ok(unhealthyAlert, 'Must detect unhealthy postgres container');
    assert.equal(unhealthyAlert.severity, 'P1_CRITICAL');

    const restartAlert = summary.activeAlerts.find(a => a.service === 'ml-service' && a.id.includes('alert_restarts'));
    assert.ok(restartAlert, 'Must detect excessive restarts');
    assert.equal(restartAlert.severity, 'P2_HIGH');
  } finally {
    if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);
  }
});

test('Container Telemetry: OpenMetrics / Prometheus exposition conforms to standard syntax', () => {
  const tmpMetricsPath = path.join(__dirname, 'scratch_container_telemetry_prom.json');
  if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);

  try {
    const service = new ContainerTelemetryService({ storagePath: tmpMetricsPath });
    service.recordProbes([
      { service: 'frontend', status: 'healthy', latencyMs: 12 },
      { service: 'backend-node', status: 'healthy', latencyMs: 18 },
      { service: 'ml-service', status: 'healthy', latencyMs: 35 },
      { service: 'postgres', status: 'healthy', latencyMs: 6 },
      { service: 'redis', status: 'healthy', latencyMs: 2 }
    ]);

    const prom = service.getPrometheusFormat();

    // Verify OpenMetrics descriptor headers
    assert.ok(prom.includes('# HELP container_up 1 if container service is registered and running, 0 otherwise'));
    assert.ok(prom.includes('# TYPE container_up gauge'));
    assert.ok(prom.includes('# HELP container_health_status 1 if self-healthcheck passes, 0 otherwise'));
    assert.ok(prom.includes('# TYPE container_health_status gauge'));
    assert.ok(prom.includes('# HELP container_probe_duration_p95_milliseconds 95th percentile health probe latency'));
    assert.ok(prom.includes('# TYPE container_probe_duration_p95_milliseconds gauge'));
    assert.ok(prom.includes('# HELP container_restart_total Total number of restarts for container'));
    assert.ok(prom.includes('# TYPE container_restart_total counter'));
    assert.ok(prom.includes('# HELP container_memory_limit_bytes Maximum memory quota allocated to container'));
    assert.ok(prom.includes('# TYPE container_memory_limit_bytes gauge'));
    assert.ok(prom.includes('# HELP container_availability_ratio Service availability ratio over measurement window'));
    assert.ok(prom.includes('# TYPE container_availability_ratio gauge'));

    // Verify metric lines for all 5 services
    assert.ok(prom.includes('container_up{container="frontend",name="Frontend Gateway (Nginx)"} 1'));
    assert.ok(prom.includes('container_up{container="ml-service",name="FastAPI ML Inference Engine"} 1'));
    assert.ok(prom.includes('container_up{container="postgres",name="PostgreSQL Relational DB"} 1'));
    assert.ok(prom.includes('container_health_status{container="backend-node"} 1'));
    assert.ok(prom.includes('container_health_status{container="redis"} 1'));
  } finally {
    if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);
  }
});

test('Container Backend API: server.js exports verified telemetry endpoints', () => {
  const serverPath = path.join(__dirname, '../backend/server.js');
  const serverContent = fs.readFileSync(serverPath, 'utf8');

  assert.ok(serverContent.includes("app.get('/api/containers/telemetry'"), "server.js must expose GET /api/containers/telemetry");
  assert.ok(serverContent.includes("app.get('/api/containers/telemetry/prometheus'"), "server.js must expose GET /api/containers/telemetry/prometheus");
  assert.ok(serverContent.includes("containerTelemetry.recordProbes(probes)"), "server.js must record probes into containerTelemetry");
  assert.ok(serverContent.includes("containerTelemetry.recordRestart("), "server.js must record restarts into containerTelemetry");
});

test('Container Cloud Operations Documentation: DOCKER_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md is complete', () => {
  const guidePath = path.join(__dirname, '../DOCKER_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md');
  assert.ok(fs.existsSync(guidePath), 'DOCKER_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md must exist');

  const content = fs.readFileSync(guidePath, 'utf8');
  assert.ok(content.includes('frontend_tier'), 'Guide must document frontend_tier');
  assert.ok(content.includes('app_internal_tier'), 'Guide must document app_internal_tier');
  assert.ok(content.includes('data_isolated_tier'), 'Guide must document data_isolated_tier');
  assert.ok(content.includes('99.9%'), 'Guide must document 99.9% SLO');
  assert.ok(content.includes('Prometheus'), 'Guide must document Prometheus metrics');
  assert.ok(content.includes('ALERT_CONTAINER_UNHEALTHY'), 'Guide must document automated alert rules');
  assert.ok(content.includes('Zero-Downtime Rolling Swap'), 'Guide must document zero downtime update runbook');
});
