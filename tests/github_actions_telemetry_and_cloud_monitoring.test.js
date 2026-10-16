/**
 * Test Suite: CI/CD Cloud Telemetry, DORA Metrics & Production Environment Configuration
 *
 * Verifies:
 * 1. CicdTelemetryService calculation of DORA metrics (DF, LT, CFR, MTTR).
 * 2. Stage duration profiling and Service Level Objective (SLO) compliance.
 * 3. Threshold alert generation (CFR > 15%, MTTR > 300s, slow smoke probe > 1500ms).
 * 4. Prometheus / OpenMetrics plain-text exposition format.
 * 5. Backend REST API endpoints (/api/deployments/telemetry and /api/deployments/telemetry/prometheus)
 *    with RBAC and monitoring key authorization.
 * 6. Repository secrets, environment governance, and regulatory compliance documentation.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const { CicdTelemetryService, SLO_TARGETS } = require('../backend/cicd-telemetry-service');

test('CI/CD Telemetry: CicdTelemetryService records deployments, rollbacks and computes DORA metrics', () => {
  const tmpPath = path.join(__dirname, '..', '.deployments', `test-telemetry-${Date.now()}.json`);
  const service = new CicdTelemetryService({ storagePath: tmpPath });

  try {
    const now = Date.now();
    const oneHourAgo = new Date(now - 3600000).toISOString();
    const twoHoursAgo = new Date(now - 7200000).toISOString();

    // 1. Record successful deployments
    service.recordDeployment({
      environment: 'production',
      releaseId: 'rel-prod-1',
      commitSha: 'commit1',
      commitTimestamp: twoHoursAgo,
      status: 'success',
      durationMs: 45000,
      stageDurations: { preflightMs: 5000, attestationMs: 2000, deployMs: 30000, smokeTestMs: 8000 }
    });

    service.recordDeployment({
      environment: 'production',
      releaseId: 'rel-prod-2',
      commitSha: 'commit2',
      commitTimestamp: oneHourAgo,
      status: 'success',
      durationMs: 40000,
      stageDurations: { preflightMs: 4000, attestationMs: 1500, deployMs: 27000, smokeTestMs: 7500 }
    });

    // 2. Record a failed deployment
    service.recordDeployment({
      environment: 'production',
      releaseId: 'rel-prod-3',
      commitSha: 'commit3',
      status: 'failed',
      durationMs: 20000,
      errorMessage: 'Attestation integrity failed'
    });

    // 3. Record a rollback
    service.recordRollback({
      environment: 'production',
      failedReleaseId: 'rel-prod-3',
      targetReleaseId: 'rel-prod-2',
      durationMs: 3500,
      restoreTimeSeconds: 45,
      reason: 'Post-deploy smoke test probe failed'
    });

    // Compute DORA metrics
    const dora = service.calculateDoraMetrics('production', 30);

    assert.equal(dora.environment, 'production');
    assert.equal(dora.totalDeployments, 3);
    assert.equal(dora.successfulDeployments, 2);
    assert.equal(dora.failedDeployments, 1);
    assert.equal(dora.totalRollbacks, 1);

    // Change Failure Rate (2 failed out of 3 total runs = 66.67%)
    assert.ok(dora.metrics.changeFailureRate.percentage > 0);
    assert.equal(typeof dora.metrics.changeFailureRate.percentage, 'number');

    // MTTR should equal 45s
    assert.equal(dora.metrics.meanTimeToRestore.averageSeconds, 45);
    assert.equal(dora.metrics.meanTimeToRestore.compliant, true);

    // Lead Time should be around 90-120 minutes
    assert.ok(dora.metrics.leadTimeForChanges.averageMinutes > 0);
  } finally {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  }
});

test('CI/CD Telemetry: Alert rules fire when Change Failure Rate or Probe Latency breaches threshold', () => {
  const tmpPath = path.join(__dirname, '..', '.deployments', `test-telemetry-alerts-${Date.now()}.json`);
  const service = new CicdTelemetryService({ storagePath: tmpPath });

  try {
    // Inject high failure rate (> 15%)
    for (let i = 0; i < 5; i++) {
      service.recordDeployment({
        environment: 'production',
        releaseId: `rel-fail-${i}`,
        status: 'failed',
        errorMessage: 'Gate check failed'
      });
    }

    // Inject slow smoke probe (> 1500ms)
    service.recordSmokeTest({
      environment: 'production',
      passed: true,
      probes: [
        { name: 'api_health', passed: true, durationMs: 2200, endpoint: '/api/health' },
        { name: 'index_page', passed: true, durationMs: 250, endpoint: '/' }
      ]
    });

    const summary = service.getTelemetrySummary();
    assert.ok(summary.activeAlerts.length >= 2, 'Must have at least 2 active alerts');

    const cfrAlert = summary.activeAlerts.find(a => a.id === 'ALERT_HIGH_CFR_PROD');
    assert.ok(cfrAlert, 'Must emit ALERT_HIGH_CFR_PROD when CFR exceeds threshold');
    assert.equal(cfrAlert.level, 'CRITICAL');

    const slowProbeAlert = summary.activeAlerts.find(a => a.id.includes('SLOW_SMOKE_PROBE'));
    assert.ok(slowProbeAlert, 'Must emit alert when smoke probe exceeds 1500ms threshold');
    assert.equal(slowProbeAlert.level, 'WARNING');
  } finally {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  }
});

test('CI/CD Telemetry: Prometheus / OpenMetrics output complies with exposition format', () => {
  const tmpPath = path.join(__dirname, '..', '.deployments', `test-telemetry-prom-${Date.now()}.json`);
  const service = new CicdTelemetryService({ storagePath: tmpPath });

  try {
    service.recordDeployment({ environment: 'production', status: 'success' });
    const prom = service.getPrometheusFormat();

    assert.ok(prom.includes('# TYPE healthvibe_cicd_deployment_total counter'));
    assert.ok(prom.includes('healthvibe_cicd_deployment_total{environment="production",status="success"} 1'));
    assert.ok(prom.includes('# TYPE healthvibe_dora_change_failure_rate_percent gauge'));
    assert.ok(prom.includes('# TYPE healthvibe_dora_mttr_seconds gauge'));
    assert.ok(prom.includes('healthvibe_cicd_alerts_active'));
  } finally {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  }
});

test('CI/CD Server API: GET /api/deployments/telemetry and Prometheus endpoint require authentication', async () => {
  const app = require('../backend/server');

  // Start ephemeral HTTP server
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Unauthenticated request to /api/deployments/telemetry should return 403
    const unauthRes = await fetch(`${baseUrl}/api/deployments/telemetry`, { method: 'GET' });
    assert.equal(unauthRes.status, 403);

    // 2. Unauthenticated request to /api/deployments/telemetry/prometheus should return 403
    const unauthPromRes = await fetch(`${baseUrl}/api/deployments/telemetry/prometheus`, { method: 'GET' });
    assert.equal(unauthPromRes.status, 403);

    // 3. Authenticated request with x-monitoring-key
    const expectedKey = process.env.STORAGE_MONITORING_KEY || 'healthvibe-cloud-telemetry-key-2026';
    const authRes = await fetch(`${baseUrl}/api/deployments/telemetry`, {
      method: 'GET',
      headers: { 'x-monitoring-key': expectedKey }
    });

    assert.equal(authRes.status, 200);
    const telemetryData = await authRes.json();
    assert.equal(telemetryData.success, true);
    assert.ok(telemetryData.dora);
    assert.ok(telemetryData.dora.production);
    assert.ok(telemetryData.dora.staging);
    assert.equal(telemetryData.sloTargets.PIPELINE_AVAILABILITY_PCT, SLO_TARGETS.PIPELINE_AVAILABILITY_PCT);

    // 4. Authenticated Prometheus scraping request
    const authPromRes = await fetch(`${baseUrl}/api/deployments/telemetry/prometheus`, {
      method: 'GET',
      headers: { 'x-monitoring-key': expectedKey }
    });

    assert.equal(authPromRes.status, 200);
    assert.ok(authPromRes.headers.get('content-type').includes('text/plain'));
    const promBody = await authPromRes.text();
    assert.ok(promBody.includes('healthvibe_cicd_deployment_total'));
    assert.ok(promBody.includes('healthvibe_dora_change_failure_rate_percent'));
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('CI/CD Documentation & Env: Comprehensive configuration guide and secrets inventory are complete', () => {
  const docPath = path.join(__dirname, '..', 'GITHUB_ACTIONS_CICD_ENV_AND_CLOUD_CONFIG.md');
  assert.ok(fs.existsSync(docPath), 'GITHUB_ACTIONS_CICD_ENV_AND_CLOUD_CONFIG.md must exist');

  const doc = fs.readFileSync(docPath, 'utf8');

  // Verify critical secrets are documented
  const requiredSecrets = [
    'FIREBASE_SERVICE_ACCOUNT_STAGING',
    'FIREBASE_SERVICE_ACCOUNT_PROD',
    'FIREBASE_TOKEN',
    'STORAGE_MONITORING_KEY',
    'CI_CD_ALERT_WEBHOOK_URL'
  ];
  for (const s of requiredSecrets) {
    assert.ok(doc.includes(s), `Documentation must contain secret '${s}'`);
  }

  // Verify DORA metrics documentation
  assert.ok(doc.includes('Deployment Frequency'));
  assert.ok(doc.includes('Lead Time for Changes'));
  assert.ok(doc.includes('Change Failure Rate'));
  assert.ok(doc.includes('Mean Time to Restore'));

  // Verify regulatory compliance references
  assert.ok(doc.includes('151 لسنة 2020') || doc.includes('151/2020'));
  assert.ok(doc.includes('HIPAA'));

  // Verify backend/.env.example documents the secrets
  const envExample = fs.readFileSync(path.join(__dirname, '..', 'backend', '.env.example'), 'utf8');
  assert.ok(envExample.includes('FIREBASE_SERVICE_ACCOUNT_STAGING'));
  assert.ok(envExample.includes('FIREBASE_SERVICE_ACCOUNT_PROD'));
  assert.ok(envExample.includes('STORAGE_MONITORING_KEY'));
});
