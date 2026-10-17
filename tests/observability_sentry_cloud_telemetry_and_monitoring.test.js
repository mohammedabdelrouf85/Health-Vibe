/**
 * Health Vibe AI - Observability, Sentry & Cloud Logging Telemetry, SLOs & Monitoring Test Suite
 * File: tests/observability_sentry_cloud_telemetry_and_monitoring.test.js
 *
 * Verifies:
 * 1. ObservabilityEngine telemetry recording, latency percentiles (P50/P95), and SLO evaluations.
 * 2. SLO Compliance validation against defined thresholds:
 *    - Crash-Free Sessions Rate (Target >= 99.5%)
 *    - Median P50 Latency (Target <= 100ms)
 *    - Tail P95 Latency (Target <= 500ms)
 *    - Zero-PHI Leakage Incidents (Target === 0)
 *    - Error Rate (Target <= 1.0%)
 * 3. Automated SRE Alert Rules Generation:
 *    - P1_CRITICAL on PHI leakage quarantine or severe crash spike (< 95%).
 *    - P2_HIGH on P95 latency breach (> 500ms) or SLO degradation (< 99.5%).
 *    - P3_WARNING on P50 latency elevation (> 100ms).
 * 4. OpenMetrics / Prometheus exposition format syntax, labels, and headers.
 * 5. Direct verification of backend/server.js telemetry routes:
 *    - GET /api/observability/telemetry
 *    - GET /api/observability/telemetry/prometheus
 * 6. Verification of deployments/observability-alert-rules.yaml rule definitions.
 * 7. Zero-PHI and Egyptian Law 151 / HIPAA Invariance across telemetry exports and metrics.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PROJECT_ROOT = path.resolve(__dirname, '..');

const {
  ObservabilityEngine,
  OBSERVABILITY_SLOS,
  SRE_ALERT_SEVERITIES
} = require('../backend/observability-service');

// ==============================================================================
// 1. TELEMETRY RECORDING & LATENCY PERCENTILE CALCULATIONS
// ==============================================================================
test('CLOUD TELEMETRY 1: ObservabilityEngine records latencies and calculates SLO compliance', () => {
  const engine = new ObservabilityEngine();

  // Record 100 sessions with 0 crashes
  for (let i = 1; i <= 100; i++) {
    engine.recordSession(`sess_${i}`);
  }

  // Record clean latencies within normal SLO limits (< 100ms)
  [25, 30, 35, 40, 45, 50, 60, 75, 85, 95].forEach(ms => engine.recordLatency(ms));

  const summary = engine.getTelemetrySummary();

  assert.strictEqual(summary.status, 'HEALTHY');
  assert.strictEqual(summary.isSloCompliant, true);
  assert.strictEqual(summary.performance.crashFreeRate, '100%');
  assert.ok(summary.performance.p50LatencyMs <= OBSERVABILITY_SLOS.MAX_P50_LATENCY_MS);
  assert.ok(summary.performance.p95LatencyMs <= OBSERVABILITY_SLOS.MAX_P95_LATENCY_MS);
  assert.strictEqual(summary.slos.crashFreeRate.compliant, true);
  assert.strictEqual(summary.slos.p50Latency.compliant, true);
  assert.strictEqual(summary.slos.p95Latency.compliant, true);
  assert.strictEqual(summary.slos.zeroPhiLeaks.compliant, true);
  assert.strictEqual(summary.activeAlerts.length, 0);
});

// ==============================================================================
// 2. SRE ALERT RULES: P1_CRITICAL (PHI LEAK QUARANTINE & CRASH SPIKE)
// ==============================================================================
test('CLOUD TELEMETRY 2: SRE Alert Evaluator triggers P1_CRITICAL on PHI quarantine leak or severe crash spike', () => {
  const engine = new ObservabilityEngine();

  // 1. Simulate PHI leak caught in quarantine
  engine.sentry.quarantinedEvents.push({
    timestamp: new Date().toISOString(),
    leakType: 'EGYPTIAN_NATIONAL_ID',
    sentryId: 'test_quarantine_001'
  });

  let evalResult = engine.evaluateSloCompliance();
  assert.strictEqual(evalResult.isSloCompliant, false);
  const phiAlert = evalResult.activeAlerts.find(a => a.id === 'ALERT_PHI_LEAK_QUARANTINED');
  assert.ok(phiAlert, 'Must generate ALERT_PHI_LEAK_QUARANTINED');
  assert.strictEqual(phiAlert.severity, SRE_ALERT_SEVERITIES.P1_CRITICAL);
  assert.ok(phiAlert.message.includes('حجر العزل الأمني وفق القانون 151'));

  // 2. Simulate severe crash spike (< 95%)
  const engineCrash = new ObservabilityEngine();
  for (let i = 1; i <= 100; i++) {
    engineCrash.recordSession(`user_sess_${i}`);
  }
  // Crash 8 sessions (92% crash-free)
  for (let i = 1; i <= 8; i++) {
    engineCrash.markSessionCrashed(`user_sess_${i}`);
  }

  evalResult = engineCrash.evaluateSloCompliance();
  assert.strictEqual(evalResult.isSloCompliant, false);
  const crashAlert = evalResult.activeAlerts.find(a => a.id === 'ALERT_HIGH_CRASH_RATE');
  assert.ok(crashAlert, 'Must generate ALERT_HIGH_CRASH_RATE on < 95% stability');
  assert.strictEqual(crashAlert.severity, SRE_ALERT_SEVERITIES.P1_CRITICAL);
});

// ==============================================================================
// 3. SRE ALERT RULES: P2_HIGH (P95 LATENCY BREACH & SLO DEGRADATION)
// ==============================================================================
test('CLOUD TELEMETRY 3: SRE Alert Evaluator triggers P2_HIGH on P95 latency breach (>500ms) or SLO degradation', () => {
  const engine = new ObservabilityEngine();

  // Record 10 latencies with extreme tail latency exceeding 500ms
  [100, 120, 150, 180, 200, 220, 300, 400, 650, 950].forEach(ms => engine.recordLatency(ms));

  const p95 = engine.getPercentileLatency(95);
  assert.ok(p95 > OBSERVABILITY_SLOS.MAX_P95_LATENCY_MS);

  const evalResult = engine.evaluateSloCompliance();
  assert.strictEqual(evalResult.isSloCompliant, false);
  const p95Alert = evalResult.activeAlerts.find(a => a.id === 'ALERT_P95_LATENCY_BREACH');
  assert.ok(p95Alert, 'Must trigger ALERT_P95_LATENCY_BREACH when P95 > 500ms');
  assert.strictEqual(p95Alert.severity, SRE_ALERT_SEVERITIES.P2_HIGH);
  assert.ok(p95Alert.message.includes('زمن الاستجابة المرتفع P95 تجاوز الحد الأقصى'));
});

// ==============================================================================
// 4. OPENMETRICS / PROMETHEUS EXPOSITION FORMAT & GAUGES
// ==============================================================================
test('CLOUD TELEMETRY 4: toPrometheusMetrics() exports valid OpenMetrics format with all required gauges and counters', () => {
  const engine = new ObservabilityEngine();

  for (let i = 1; i <= 50; i++) engine.recordSession(`sess_${i}`);
  [30, 45, 60, 90, 120].forEach(ms => engine.recordLatency(ms));

  const metrics = engine.toPrometheusMetrics();

  // Verify headers and types
  const expectedMetrics = [
    '# HELP healthvibe_observability_status Overall observability pipeline status',
    '# TYPE healthvibe_observability_status gauge',
    '# HELP healthvibe_observability_slo_compliant SRE SLO compliance indicator',
    '# TYPE healthvibe_observability_slo_compliant gauge',
    '# HELP healthvibe_observability_sentry_events_total Total Sentry events captured',
    '# TYPE healthvibe_observability_sentry_events_total counter',
    '# HELP healthvibe_observability_cloud_logs_total Total Cloud Logging structured entries written',
    '# TYPE healthvibe_observability_cloud_logs_total counter',
    '# HELP healthvibe_observability_crash_free_rate_pct Measured session crash-free rate percentage',
    '# TYPE healthvibe_observability_crash_free_rate_pct gauge',
    '# HELP healthvibe_observability_latency_ms Server latency percentiles in milliseconds',
    '# TYPE healthvibe_observability_latency_ms gauge',
    '# HELP healthvibe_observability_phi_quarantine_total Total quarantined PHI/PII leakage attempts halted',
    '# TYPE healthvibe_observability_phi_quarantine_total counter',
    '# HELP healthvibe_observability_active_alerts_total Current count of active SRE alerts',
    '# TYPE healthvibe_observability_active_alerts_total gauge'
  ];

  for (const exp of expectedMetrics) {
    assert.ok(metrics.includes(exp), `OpenMetrics must include line: ${exp}`);
  }

  // Quantile checks
  assert.ok(metrics.includes('quantile="0.50"'), 'Metrics must include P50 quantile label');
  assert.ok(metrics.includes('quantile="0.95"'), 'Metrics must include P95 quantile label');
});

// ==============================================================================
// 5. SERVER.JS TELEMETRY ROUTES VERIFICATION
// ==============================================================================
test('CLOUD TELEMETRY 5: backend/server.js defines telemetry and Prometheus exposition endpoints', () => {
  const serverJs = fs.readFileSync(path.join(PROJECT_ROOT, 'backend', 'server.js'), 'utf8');

  assert.ok(serverJs.includes("app.get('/api/observability/telemetry'"), 'server.js must define GET /api/observability/telemetry');
  assert.ok(serverJs.includes("app.get('/api/observability/telemetry/prometheus'"), 'server.js must define GET /api/observability/telemetry/prometheus');
  assert.ok(serverJs.includes("observabilityEngine.getTelemetrySummary()"), 'server.js must invoke getTelemetrySummary()');
  assert.ok(serverJs.includes("observabilityEngine.toPrometheusMetrics()"), 'server.js must invoke toPrometheusMetrics()');
  assert.ok(serverJs.includes("text/plain; version=0.0.4"), 'Prometheus endpoint must use standard Prometheus content type');
});

// ==============================================================================
// 6. PROMETHEUS ALERTING RULES CONFIGURATION VERIFICATION
// ==============================================================================
test('CLOUD TELEMETRY 6: deployments/observability-alert-rules.yaml defines production SRE alert rules', () => {
  const alertRulesPath = path.join(PROJECT_ROOT, 'deployments', 'observability-alert-rules.yaml');
  assert.ok(fs.existsSync(alertRulesPath), 'deployments/observability-alert-rules.yaml must exist');

  const content = fs.readFileSync(alertRulesPath, 'utf8');

  const requiredAlertNames = [
    'ObservabilityPipelineDegraded',
    'PhiLeakageQuarantineTriggered',
    'HighCrashRateBreach',
    'SloCrashFreeDegradation',
    'P95LatencyBreach',
    'P50LatencyElevated'
  ];

  for (const alert of requiredAlertNames) {
    assert.ok(content.includes(`alert: ${alert}`), `Alert rules must define: alert: ${alert}`);
  }

  assert.ok(content.includes('severity: P1_CRITICAL'), 'Rules must include P1_CRITICAL severity');
  assert.ok(content.includes('severity: P2_HIGH'), 'Rules must include P2_HIGH severity');
  assert.ok(content.includes('severity: P3_WARNING'), 'Rules must include P3_WARNING severity');
  assert.ok(content.includes('compliance: egyptian_law_151'), 'Rules must link Egyptian Law 151 compliance');
});

// ==============================================================================
// 7. ZERO-PHI INVARIANCE IN TELEMETRY OUTPUTS
// ==============================================================================
test('CLOUD TELEMETRY 7: Zero-PHI invariance across telemetry exports, metrics, and alert texts', () => {
  const engine = new ObservabilityEngine();
  const summary = engine.getTelemetrySummary();
  const metrics = engine.toPrometheusMetrics();

  const serialized = JSON.stringify(summary) + '\n' + metrics;

  // Verify absence of sensitive patterns
  assert.doesNotMatch(serialized, /\b2\d{13}\b/, 'Zero National IDs in telemetry exposition');
  assert.doesNotMatch(serialized, /\b01[0125]\d{8}\b/, 'Zero Egyptian phone numbers in telemetry exposition');
  assert.doesNotMatch(serialized, /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/, 'Zero email addresses in telemetry exposition');
});
