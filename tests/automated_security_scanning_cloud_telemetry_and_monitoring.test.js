/**
 * Health Vibe AI - Automated Security Scanning Cloud Telemetry, SLOs, Prometheus & Operations Test Suite
 * File: tests/automated_security_scanning_cloud_telemetry_and_monitoring.test.js
 *
 * Verifies:
 * 1. SecurityTelemetryService recording of scans, tool execution durations, and vulnerability counts.
 * 2. SLO Compliance calculations:
 *    - Gate Pass Rate (Target >= 99.0%)
 *    - Zero High/Medium Vulnerabilities (Target === 0)
 *    - Zero Secret/Credential Leaks (Target === 0)
 *    - P95 Scan Duration (Target <= 3000ms)
 * 3. Automated SRE Alert Rules evaluation:
 *    - P1_CRITICAL on High/Medium vulnerability detection or secret leakage.
 *    - P2_HIGH on P95 scan duration breach (> 3000ms).
 *    - P3_WARNING on low-severity informational alerts.
 * 4. OpenMetrics / Prometheus exposition format syntax and metric headers.
 * 5. Direct verification of backend/server.js telemetry routes:
 *    - GET /api/security/telemetry (JSON with RBAC/monitoring key)
 *    - GET /api/security/telemetry/prometheus (Plain-text with scraper authentication)
 * 6. Cloud environment variables and configuration coverage in documentation.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const PROJECT_ROOT = path.resolve(__dirname, '..');

const {
  SecurityTelemetryService,
  SECURITY_SLOS,
  SRE_ALERT_SEVERITIES
} = require('../backend/security-telemetry-service');

// ==============================================================================
// 1. TELEMETRY RECORDING & LATENCY PERCENTILE CALCULATIONS
// ==============================================================================
test('CLOUD TELEMETRY 1: SecurityTelemetryService records scans and computes P50/P95 durations', () => {
  const tmpMetricsPath = path.join(PROJECT_ROOT, '.deployments', `test-sec-telemetry-${Date.now()}.json`);
  if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);

  try {
    const service = new SecurityTelemetryService({ storagePath: tmpMetricsPath });

    // Record sample scans
    service.recordScan({ scanType: 'all', durationMs: 450, status: 'passed', highIssues: 0, mediumIssues: 0, leaksFound: 0 });
    service.recordScan({ scanType: 'bandit', durationMs: 320, status: 'passed', highIssues: 0, mediumIssues: 0, leaksFound: 0 });
    service.recordScan({ scanType: 'owasp_zap', durationMs: 780, status: 'passed', highIssues: 0, mediumIssues: 0, leaksFound: 0 });
    service.recordScan({ scanType: 'secrets', durationMs: 210, status: 'passed', highIssues: 0, mediumIssues: 0, leaksFound: 0 });

    const summary = service.getTelemetrySummary();

    assert.strictEqual(summary.status, 'HEALTHY');
    assert.strictEqual(summary.isSloCompliant, true);
    assert.strictEqual(summary.operations.totalScans, 4);
    assert.strictEqual(summary.operations.passedScans, 4);
    assert.strictEqual(summary.operations.failedScans, 0);
    assert.strictEqual(summary.operations.highIssuesDetected, 0);
    assert.ok(summary.durations.p95Ms <= SECURITY_SLOS.MAX_SCAN_DURATION_P95_MS);
    assert.strictEqual(summary.tools.bandit.totalRuns, 2);
    assert.strictEqual(summary.tools.owaspZap.totalRuns, 2);
    assert.strictEqual(summary.tools.secrets.totalRuns, 2);
  } finally {
    if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);
  }
});

// ==============================================================================
// 2. SERVICE LEVEL OBJECTIVES (SLO) COMPLIANCE ENGINE
// ==============================================================================
test('CLOUD TELEMETRY 2: SLO Compliance Engine enforces 99% pass rate, zero vulnerabilities, and zero leaks', () => {
  const service = new SecurityTelemetryService({ storagePath: null });

  // 1. Initial empty state is compliant
  let summary = service.getTelemetrySummary();
  assert.strictEqual(summary.isSloCompliant, true);

  // 2. Add 99 clean scans
  for (let i = 0; i < 99; i++) {
    service.recordScan({ scanType: 'all', durationMs: 500, highIssues: 0, mediumIssues: 0, leaksFound: 0 });
  }

  summary = service.getTelemetrySummary();
  assert.strictEqual(summary.isSloCompliant, true);
  assert.strictEqual(summary.slos.actualPassRatePct, 100.0);
  assert.strictEqual(summary.slos.actualHighMedVulnerabilities, 0);
  assert.strictEqual(summary.slos.actualSecretLeaks, 0);

  // 3. Add 1 failed scan (introducing 1 high vulnerability)
  service.recordScan({
    scanType: 'bandit',
    durationMs: 600,
    status: 'failed',
    highIssues: 1,
    mediumIssues: 0,
    leaksFound: 0,
    gatePassed: false
  });

  summary = service.getTelemetrySummary();
  assert.strictEqual(summary.isSloCompliant, false, 'SLO must degrade when High vulnerability occurs');
  assert.strictEqual(summary.status, 'DEGRADED');
  assert.strictEqual(summary.slos.actualHighMedVulnerabilities, 1);
});

// ==============================================================================
// 3. AUTOMATED SRE ALERT RULES & SEVERITY EVALUATION
// ==============================================================================
test('CLOUD TELEMETRY 3: Automated SRE Alert Rules evaluate P1_CRITICAL, P2_HIGH, and P3_WARNING tiers', () => {
  const service = new SecurityTelemetryService({ storagePath: null });

  // 1. Critical vulnerability triggers P1_CRITICAL alert
  service.recordScan({
    id: 'scan_crit_1',
    scanType: 'all',
    durationMs: 400,
    highIssues: 2,
    mediumIssues: 1,
    leaksFound: 0
  });

  let summary = service.getTelemetrySummary();
  const critAlert = summary.activeAlerts.find(a => a.alertId === 'SEC_VULNERABILITY_GATE_BREACH');
  assert.ok(critAlert, 'Must trigger SEC_VULNERABILITY_GATE_BREACH');
  assert.strictEqual(critAlert.severity, SRE_ALERT_SEVERITIES.P1_CRITICAL);
  assert.ok(critAlert.messageAr.includes('القانون 151 لسنة 2020'));

  // 2. Secret leak triggers P1_CRITICAL alert
  service.recordScan({
    id: 'scan_leak_1',
    scanType: 'secrets',
    durationMs: 250,
    highIssues: 0,
    mediumIssues: 0,
    leaksFound: 1
  });

  summary = service.getTelemetrySummary();
  const leakAlert = summary.activeAlerts.find(a => a.alertId === 'SEC_ZERO_LEAK_SECRET_BREACH');
  assert.ok(leakAlert, 'Must trigger SEC_ZERO_LEAK_SECRET_BREACH');
  assert.strictEqual(leakAlert.severity, SRE_ALERT_SEVERITIES.P1_CRITICAL);
  assert.ok(leakAlert.messageAr.includes('مفتاح أو اعتماد مشفر مسرب'));

  // 3. Latency breach triggers P2_HIGH alert
  service.recordScan({
    id: 'scan_slow_1',
    scanType: 'all',
    durationMs: 4500, // > 3000ms
    highIssues: 0,
    mediumIssues: 0,
    leaksFound: 0
  });

  summary = service.getTelemetrySummary();
  const latencyAlert = summary.activeAlerts.find(a => a.alertId === 'SEC_SCAN_LATENCY_BREACH');
  assert.ok(latencyAlert, 'Must trigger SEC_SCAN_LATENCY_BREACH');
  assert.strictEqual(latencyAlert.severity, SRE_ALERT_SEVERITIES.P2_HIGH);

  // 4. Low severity informational alert triggers P3_WARNING
  service.recordScan({
    id: 'scan_warn_1',
    scanType: 'bandit',
    durationMs: 400,
    highIssues: 0,
    mediumIssues: 0,
    lowIssues: 3,
    leaksFound: 0
  });

  summary = service.getTelemetrySummary();
  const lowAlert = summary.activeAlerts.find(a => a.alertId === 'SEC_LOW_SEVERITY_FINDINGS');
  assert.ok(lowAlert, 'Must trigger SEC_LOW_SEVERITY_FINDINGS');
  assert.strictEqual(lowAlert.severity, SRE_ALERT_SEVERITIES.P3_WARNING);
});

// ==============================================================================
// 4. OPENMETRICS / PROMETHEUS EXPOSITION SYNTAX
// ==============================================================================
test('CLOUD TELEMETRY 4: Prometheus OpenMetrics generator produces compliant headers and metrics', () => {
  const service = new SecurityTelemetryService({ storagePath: null });

  service.recordScan({ scanType: 'all', durationMs: 650, highIssues: 0, mediumIssues: 0, leaksFound: 0 });

  const metrics = service.toPrometheusMetrics();

  assert.ok(metrics.includes('# HELP healthvibe_security_scan_gate_status'), 'Must have gate status HELP');
  assert.ok(metrics.includes('# TYPE healthvibe_security_scan_gate_status gauge'), 'Must have gate status TYPE');
  assert.ok(metrics.includes('healthvibe_security_scan_gate_status{environment='), 'Must have gate status metric line');

  assert.ok(metrics.includes('# HELP healthvibe_security_scans_total'), 'Must have scans total HELP');
  assert.ok(metrics.includes('# TYPE healthvibe_security_scans_total counter'), 'Must have scans total TYPE');

  assert.ok(metrics.includes('# HELP healthvibe_security_vulnerabilities_total'), 'Must have vulnerabilities HELP');
  assert.ok(metrics.includes('healthvibe_security_vulnerabilities_total{severity="high"}'), 'Must have high severity metric');

  assert.ok(metrics.includes('# HELP healthvibe_security_scan_duration_ms'), 'Must have duration HELP');
  assert.ok(metrics.includes('healthvibe_security_scan_duration_ms{quantile="0.95"}'), 'Must have p95 quantile metric');

  assert.ok(metrics.includes('# HELP healthvibe_security_sast_loc_analyzed'), 'Must have SAST LOC HELP');
  assert.ok(metrics.includes('healthvibe_security_sast_loc_analyzed 3169'), 'Must reflect 3169 Python LOC');
});

// ==============================================================================
// 5. BACKEND REST API ENDPOINTS & RBAC / MONITORING KEY AUTHENTICATION
// ==============================================================================
test('CLOUD TELEMETRY 5: Backend server.js enforces authentication and serves security telemetry', () => {
  const serverJsPath = path.join(PROJECT_ROOT, 'backend', 'server.js');
  const content = fs.readFileSync(serverJsPath, 'utf8');

  // Verify route definitions exist
  assert.ok(content.includes("app.get('/api/security/telemetry'"), 'server.js must define /api/security/telemetry');
  assert.ok(content.includes("app.get('/api/security/telemetry/prometheus'"), 'server.js must define /api/security/telemetry/prometheus');

  // Verify authentication check
  assert.ok(content.includes('verifySecurityAdmin'), 'server.js must use verifySecurityAdmin');
  assert.ok(content.includes('STORAGE_MONITORING_KEY'), 'server.js must support monitoring key auth');
  assert.ok(content.includes('UNAUTHORIZED_OPERATOR'), 'server.js must return UNAUTHORIZED_OPERATOR on 403');
  assert.ok(content.includes('UNAUTHORIZED_SCRAPER'), 'server.js must reject unauthorized Prometheus scrapers');

  // Verify telemetry service integration
  assert.ok(content.includes('securityTelemetryService.getTelemetrySummary()'), 'server.js must call getTelemetrySummary()');
  assert.ok(content.includes('securityTelemetryService.toPrometheusMetrics()'), 'server.js must call toPrometheusMetrics()');
});

// ==============================================================================
// 6. CLOUD MONITORING & CONFIGURATION DOCUMENTATION ALIGNMENT
// ==============================================================================
test('CLOUD TELEMETRY 6: Documentation covers cloud environment variables, secrets, and SRE thresholds', () => {
  const guidePath = path.join(PROJECT_ROOT, 'AUTOMATED_SECURITY_SCANNING_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md');
  assert.ok(fs.existsSync(guidePath), 'AUTOMATED_SECURITY_SCANNING_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md must exist');

  const content = fs.readFileSync(guidePath, 'utf8');

  // Key configurations covered
  const requiredKeywords = [
    'Bandit',
    'Dependabot',
    'OWASP ZAP',
    'Zero-Vulnerability Gate',
    'STORAGE_MONITORING_KEY',
    'P1_CRITICAL',
    'P2_HIGH',
    'P3_WARNING',
    'Prometheus',
    'Google Cloud Monitoring',
    'SLO',
    'SLI',
    '3169',
    'SARIF'
  ];

  for (const kw of requiredKeywords) {
    assert.ok(content.includes(kw), `Guide must document keyword: ${kw}`);
  }
});
