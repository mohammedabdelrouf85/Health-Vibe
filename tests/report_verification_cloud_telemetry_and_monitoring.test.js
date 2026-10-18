/**
 * Test Suite: Report Verification Cloud Telemetry, Metrics & SRE Observability
 * Benchmarked to Docus AI Infrastructure, Egyptian Law 151/2020 & Google Cloud Monitoring
 *
 * Verifies:
 * 1. Real-time telemetry metric counters (total, valid, tampered, superseded, withdrawn, not_found).
 * 2. Forensic security capture on cryptographic tamper events (lastTamperedEvent).
 * 3. Multi-tenant clinic verification volume aggregation.
 * 4. Traffic channel breakdown (camera scan redirects vs direct API queries).
 * 5. Prometheus / OpenMetrics exposition standard compliance.
 * 6. SRE health evaluation & SLO boundary alerting (latency < 200ms, tamper rate < 5%).
 * 7. Express HTTP server monitoring endpoints (/api/monitoring/report-verification & /metrics/report-verification).
 * 8. Runtime environment variable configuration overrides.
 * 9. Comprehensive environment documentation completeness in PUBLIC_REPORT_VERIFICATION_ENV_AND_CLOUD_CONFIG.md.
 * 10. Clean telemetry state reset mechanics.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');

const {
  ReportVerificationService,
  defaultReportVerificationService,
  VERIFICATION_STATUS
} = require('../backend/report-verification-service');

const app = require('../backend/server');

test('Cloud Telemetry 1: Real-time metric counters track all verification lifecycle events', async () => {
  const service = new ReportVerificationService();

  // Baseline check
  const initSummary = service.getTelemetrySummary();
  assert.equal(initSummary.totalRequests, 0);
  assert.equal(initSummary.metrics.validVerifications, 0);
  assert.equal(initSummary.metrics.tamperedDetections, 0);

  // 1. Valid Query
  await service.verifyReport('HV-REP-9921');

  // 2. Tampered Query (Valid 64-char Hex Forged Hash)
  await service.verifyReport('HV-REP-9921', { hash: 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff' });

  // 3. Superseded Query
  await service.verifyReport('HV-REP-SUPERSEDED-V1');

  // 4. Withdrawn Query
  await service.verifyReport('HV-REP-WITHDRAWN-01');

  // 5. Not Found Query
  await service.verifyReport('HV-REP-NONEXISTENT-999');

  const summary = service.getTelemetrySummary();
  assert.equal(summary.totalRequests, 5);
  assert.equal(summary.metrics.validVerifications, 1);
  assert.equal(summary.metrics.tamperedDetections, 1);
  assert.equal(summary.metrics.supersededDetections, 1);
  assert.equal(summary.metrics.withdrawnDetections, 1);
  assert.equal(summary.metrics.notFoundDetections, 1);
  assert.ok(summary.metrics.averageLatencyMs >= 0);
  assert.equal(summary.metrics.tamperRatePercent, 20.00);
});

test('Cloud Telemetry 2: Captures forensic metadata on cryptographic tamper events', async () => {
  const service = new ReportVerificationService();

  const forgedHash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b899';
  await service.verifyReport('HV-REP-9921', { hash: forgedHash });

  const summary = service.getTelemetrySummary();
  assert.ok(summary.lastTamperedEvent, 'Must record lastTamperedEvent');
  assert.equal(summary.lastTamperedEvent.reportRef, 'HV-REP-9921');
  assert.equal(summary.lastTamperedEvent.providedHash.toLowerCase(), forgedHash.toLowerCase());
  assert.equal(summary.lastTamperedEvent.clinicId, 'clinic-nile-chest');
  assert.ok(summary.lastTamperedEvent.timestamp);
});

test('Cloud Telemetry 3: Clinic tenant traffic breakdown aggregates volume per clinical facility', async () => {
  const service = new ReportVerificationService();

  // Register reports across two distinct clinics
  service.registerReport({
    reportRef: 'HV-REP-CLINIC-A-01',
    clinicId: 'clinic_alex_respiratory',
    clinic: 'Alexandria Respiratory Care',
    doctor: { name: 'Dr. Sarah', specialty: 'Pulmonology', licenseNumber: 'EMS-112' }
  });
  service.registerReport({
    reportRef: 'HV-REP-CLINIC-B-01',
    clinicId: 'clinic_luxor_chest',
    clinic: 'Luxor Chest Center',
    doctor: { name: 'Dr. Hesham', specialty: 'Pulmonology', licenseNumber: 'EMS-994' }
  });

  await service.verifyReport('HV-REP-CLINIC-A-01');
  await service.verifyReport('HV-REP-CLINIC-A-01');
  await service.verifyReport('HV-REP-CLINIC-B-01');

  const summary = service.getTelemetrySummary();
  assert.equal(summary.clinicsBreakdown['clinic_alex_respiratory'], 2);
  assert.equal(summary.clinicsBreakdown['clinic_luxor_chest'], 1);
});

test('Cloud Telemetry 4: Traffic channel tracking records camera scan redirects vs API queries', () => {
  const service = new ReportVerificationService();

  service.recordCameraScanRedirect('HV-REP-9921');
  service.recordCameraScanRedirect('HV-REP-4401-REV1');
  service.recordDirectApiQuery();

  const summary = service.getTelemetrySummary();
  assert.equal(summary.metrics.cameraScanRedirects, 2);
  assert.equal(summary.metrics.directApiQueries, 1);
});

test('Cloud Telemetry 5: Prometheus exposition conforms to OpenMetrics formatting standard', async () => {
  const service = new ReportVerificationService();

  await service.verifyReport('HV-REP-9921');
  await service.verifyReport('HV-REP-9921', { hash: 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff' });

  const promMetrics = service.getPrometheusMetrics();

  assert.ok(promMetrics.includes('# TYPE healthvibe_report_verifications_total counter'), 'Must declare verifications counter');
  assert.ok(promMetrics.includes('healthvibe_report_verifications_total{status="valid"} 1'), 'Must record valid count');
  assert.ok(promMetrics.includes('healthvibe_report_verifications_total{status="tampered"} 1'), 'Must record tampered count');
  assert.ok(promMetrics.includes('# TYPE healthvibe_report_tamper_detections_total counter'), 'Must declare tamper counter');
  assert.ok(promMetrics.includes('healthvibe_report_tamper_detections_total 1'), 'Must output tamper total');
  assert.ok(promMetrics.includes('# TYPE healthvibe_report_verification_latency_ms gauge'), 'Must output latency gauge');
  assert.ok(promMetrics.includes('healthvibe_report_verification_errors_total 0'), 'Must output error total');
});

test('Cloud Telemetry 6: SRE Health Engine accurately trips alerts when SLO thresholds are exceeded', async () => {
  const service = new ReportVerificationService();

  // Baseline healthy state
  let health = service.getHealthStatus();
  assert.equal(health.status, 'HEALTHY');
  assert.equal(health.sloBoundaries.tamperRateUnder5Pct, true);

  // Simulate High-Volume Tamper Campaign (Fraud attempt > 5%)
  for (let i = 0; i < 20; i++) {
    const hexSuffix = String(i).padStart(4, '0');
    await service.verifyReport('HV-REP-9921', { hash: `ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff${hexSuffix}` });
  }

  health = service.getHealthStatus();
  assert.equal(health.status, 'SECURITY_ALERT');
  assert.equal(health.sloBoundaries.tamperRateUnder5Pct, false);
  assert.ok(health.activeAlerts.includes('HIGH_TAMPER_RATE_DETECTED'));
});

test('Cloud Telemetry 7: Express Server mounts /api/monitoring/report-verification and /metrics/report-verification', async () => {
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;

  try {
    // 1. Test JSON Monitoring Endpoint
    const jsonRes = await fetch(`http://127.0.0.1:${port}/api/monitoring/report-verification`);
    assert.equal(jsonRes.status, 200);
    const jsonData = await jsonRes.json();
    assert.equal(jsonData.service, 'healthvibe-report-verification');
    assert.equal(jsonData.status, 'operational');
    assert.ok(jsonData.metrics);

    // 2. Test Prometheus Metrics Endpoint
    const promRes = await fetch(`http://127.0.0.1:${port}/metrics/report-verification`);
    assert.equal(promRes.status, 200);
    assert.ok(promRes.headers.get('content-type').includes('text/plain'));
    const promText = await promRes.text();
    assert.ok(promText.includes('healthvibe_report_verifications_total'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Cloud Config 8: Runtime environment variable overrides configure cryptographic engine', () => {
  const origSecret = process.env.REPORT_VERIFICATION_SECRET;
  const origKeyVer = process.env.REPORT_VERIFICATION_ACTIVE_KEY_VERSION;
  const origUrl = process.env.PUBLIC_APP_URL;

  try {
    process.env.REPORT_VERIFICATION_SECRET = 'cloud_kms_managed_hmac_secret_2026';
    process.env.PUBLIC_APP_URL = 'https://custom-health.eg';

    const service = new ReportVerificationService({ activeKeyVersion: 'v3' });

    assert.equal(service.signingSecret, 'cloud_kms_managed_hmac_secret_2026');
    assert.equal(service.baseUrl, 'https://custom-health.eg');
    assert.equal(service.activeKeyVersion, 'v3');
  } finally {
    if (origSecret !== undefined) process.env.REPORT_VERIFICATION_SECRET = origSecret;
    else delete process.env.REPORT_VERIFICATION_SECRET;

    if (origKeyVer !== undefined) process.env.REPORT_VERIFICATION_ACTIVE_KEY_VERSION = origKeyVer;
    else delete process.env.REPORT_VERIFICATION_ACTIVE_KEY_VERSION;

    if (origUrl !== undefined) process.env.PUBLIC_APP_URL = origUrl;
    else delete process.env.PUBLIC_APP_URL;
  }
});

test('Cloud Config 9: PUBLIC_REPORT_VERIFICATION_ENV_AND_CLOUD_CONFIG.md documentation exists and covers all required variables and metrics', () => {
  const docPath = path.resolve(__dirname, '../PUBLIC_REPORT_VERIFICATION_ENV_AND_CLOUD_CONFIG.md');
  assert.ok(fs.existsSync(docPath), 'PUBLIC_REPORT_VERIFICATION_ENV_AND_CLOUD_CONFIG.md must exist in repository root');

  const content = fs.readFileSync(docPath, 'utf8');

  // Verify all essential environment variables are formally documented
  const requiredEnvVars = [
    'REPORT_VERIFICATION_SECRET',
    'REPORT_VERIFICATION_ACTIVE_KEY_VERSION',
    'PUBLIC_APP_URL',
    'REPORT_VERIFICATION_RATE_LIMIT_ANONYMOUS',
    'REPORT_VERIFICATION_DUMMY_DELAY_MS',
    'REPORT_VERIFICATION_TELEMETRY_ENABLED',
    'REPORT_VERIFICATION_SLO_LATENCY_MS',
    'REPORT_VERIFICATION_TAMPER_ALERT_WEBHOOK_URL'
  ];

  for (const envVar of requiredEnvVars) {
    assert.ok(
      content.includes(envVar),
      `PUBLIC_REPORT_VERIFICATION_ENV_AND_CLOUD_CONFIG.md must formally document ${envVar}`
    );
  }

  // Verify essential telemetry metrics are documented
  const requiredMetrics = [
    'healthvibe_report_verifications_total',
    'healthvibe_report_tamper_detections_total',
    'healthvibe_report_verification_traffic_channel_total',
    'healthvibe_report_verification_latency_ms',
    'healthvibe_report_verification_errors_total'
  ];

  for (const metric of requiredMetrics) {
    assert.ok(
      content.includes(metric),
      `PUBLIC_REPORT_VERIFICATION_ENV_AND_CLOUD_CONFIG.md must formally document ${metric}`
    );
  }
});

test('Cloud Telemetry 10: resetTelemetry() restores clean baseline state', async () => {
  const service = new ReportVerificationService();

  await service.verifyReport('HV-REP-9921');
  assert.equal(service.getTelemetrySummary().totalRequests, 1);

  service.resetTelemetry();
  const summary = service.getTelemetrySummary();
  assert.equal(summary.totalRequests, 0);
  assert.equal(summary.metrics.validVerifications, 0);
  assert.equal(summary.metrics.tamperedDetections, 0);
  assert.equal(summary.lastTamperedEvent, null);
});
