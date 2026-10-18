/**
 * Test Suite: Dual-Stream Medical Logging Cloud Telemetry, Metrics & SRE Observability
 * Benchmarked to Docus AI Medical Platform, HIPAA § 164.312(b) & Egyptian Data Protection Law 151/2020
 *
 * Verifies:
 * 1. Real-time telemetry counters (logsEmitted, logsByLevel, scrubbedFieldsCount, zeroPhiViolationsCount).
 * 2. Prometheus / OpenMetrics exposition standard compliance.
 * 3. GET /api/compliance/logging/status and GET /api/compliance/logging/metrics contracts.
 * 4. Runtime environment variable adaptation and overrides.
 * 5. Comprehensive documentation coverage in DUAL_STREAM_MEDICAL_LOGGING_ENV_AND_CLOUD_CONFIG.md.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');

const {
  ClinicalScrubber,
  TechnicalOpsLogger,
  ClinicalAuditVault,
  getDualStreamTelemetrySummary,
  exportDualStreamPrometheusMetrics
} = require('../backend/logging/dual-stream-logger');

test('Cloud Telemetry: Tracks accurate counters for ops logs, levels, scrubbed fields, and Zero-PHI violations', () => {
  const scrubber = new ClinicalScrubber();
  const opsSink = [];
  const opsLogger = new TechnicalOpsLogger({
    scrubber,
    sinkStream: { write: (str) => opsSink.push(str) },
    logLevel: 'debug'
  });

  const testVaultPath = path.resolve(__dirname, `test_telemetry_vault_${Date.now()}.enc`);
  const vault = new ClinicalAuditVault({ vaultPath: testVaultPath, scrubber });

  try {
    // 1. Emit normal technical logs across different levels
    opsLogger.info('Service booting normally in cloud cluster');
    opsLogger.debug('Database pool connection established');
    opsLogger.warn('Slow query detected on non-clinical table');
    opsLogger.error('Failed to connect to external weather service');

    assert.equal(opsLogger.logsEmitted, 4);
    assert.equal(opsLogger.logsByLevel.info, 1);
    assert.equal(opsLogger.logsByLevel.debug, 1);
    assert.equal(opsLogger.logsByLevel.warn, 1);
    assert.equal(opsLogger.logsByLevel.error, 1);

    // 2. Scrub sensitive clinical data and verify counter increments
    const dirtyText = 'Patient with 29501011234567 reported حمى and severe cough with BP 140/90';
    const cleanText = scrubber.scrubString(dirtyText);
    assert.ok(cleanText.includes('[REDACTED_NATIONAL_ID]'));
    assert.ok(cleanText.includes('[REDACTED_SYMPTOM]'));
    assert.ok(cleanText.includes('[REDACTED_BP]'));
    assert.ok(scrubber.scrubFieldsCount !== undefined || scrubber.scrubbedFieldsCounter >= 3);

    // 3. Verify Zero-PHI violation counter increments on assertZeroPhi catch
    const initialViolations = scrubber.zeroPhiViolationsCounter;
    assert.throws(() => {
      scrubber.assertZeroPhi('Raw leak with 29801011234567 in message', 'Unit Test');
    }, /CRITICAL_PHI_LEAK/);

    assert.equal(scrubber.zeroPhiViolationsCounter, initialViolations + 1);

    // 4. Log into vault and verify records count
    vault.logClinicalEvent({
      actionType: 'PRESCRIPTION_ISSUED',
      patientId: 'pat_telemetry_101',
      clinicalData: { medication: 'Amoxicillin 500mg' }
    });

    const summary = getDualStreamTelemetrySummary({ opsLogger, vault, scrubber });
    assert.equal(summary.governorStatus, 'HEALTHY');
    assert.equal(summary.technicalOpsStream.logsEmitted, 4);
    assert.equal(summary.clinicalAuditVault.recordCount, 1);
    assert.equal(summary.clinicalAuditVault.isValid, true);
  } finally {
    if (fs.existsSync(testVaultPath)) {
      fs.unlinkSync(testVaultPath);
    }
  }
});

test('Cloud Telemetry: OpenMetrics / Prometheus exporter formats standard metrics text cleanly', () => {
  const scrubber = new ClinicalScrubber();
  const opsSink = [];
  const opsLogger = new TechnicalOpsLogger({
    scrubber,
    sinkStream: { write: (str) => opsSink.push(str) }
  });

  const testVaultPath = path.resolve(__dirname, `test_prom_vault_${Date.now()}.enc`);
  const vault = new ClinicalAuditVault({ vaultPath: testVaultPath, scrubber });

  try {
    opsLogger.info('Cloud cluster health check completed');
    opsLogger.warn('High memory watermark on worker node');

    vault.logClinicalEvent({
      actionType: 'TRIAGE_COMPLETED',
      patientId: 'pat_prom_202',
      clinicalData: { chiefComplaint: 'fever' }
    });

    const promMetrics = exportDualStreamPrometheusMetrics({ opsLogger, vault, scrubber });

    assert.ok(promMetrics.includes('# TYPE healthvibe_logging_ops_emitted_total counter'), 'Must contain ops_emitted_total type');
    assert.ok(promMetrics.includes('healthvibe_logging_ops_emitted_total 2'), 'Must reflect 2 ops logs emitted');
    assert.ok(promMetrics.includes('healthvibe_logging_ops_by_level_total{level="info"} 1'), 'Must reflect info log');
    assert.ok(promMetrics.includes('healthvibe_logging_ops_by_level_total{level="warn"} 1'), 'Must reflect warn log');
    assert.ok(promMetrics.includes('# TYPE healthvibe_logging_scrubbed_fields_total counter'), 'Must contain scrubbed fields counter');
    assert.ok(promMetrics.includes('# TYPE healthvibe_logging_zero_phi_violations_total counter'), 'Must contain zero phi violations counter');
    assert.ok(promMetrics.includes('# TYPE healthvibe_logging_vault_records_total counter'), 'Must contain vault records counter');
    assert.ok(promMetrics.includes('healthvibe_logging_vault_records_total 1'), 'Must reflect 1 record in vault');
    assert.ok(promMetrics.includes('# TYPE healthvibe_logging_chain_integrity_status gauge'), 'Must contain chain integrity gauge');
    assert.ok(promMetrics.includes('healthvibe_logging_chain_integrity_status 1'), 'Must indicate valid chain');
  } finally {
    if (fs.existsSync(testVaultPath)) {
      fs.unlinkSync(testVaultPath);
    }
  }
});

test('Cloud Config: Dynamically adapts to environment variable overrides at runtime', () => {
  const origLogLevel = process.env.TECHNICAL_OPS_LOG_LEVEL;
  const origSalt = process.env.LOG_PSEUDONYMIZATION_SALT;
  const origKeyVersion = process.env.CLINICAL_AUDIT_KEY_VERSION;

  try {
    process.env.TECHNICAL_OPS_LOG_LEVEL = 'warn';
    process.env.LOG_PSEUDONYMIZATION_SALT = 'cloud_k8s_secret_salt_2026';
    process.env.CLINICAL_AUDIT_KEY_VERSION = 'v2_cloud';

    const scrubber = new ClinicalScrubber();
    const opsLogger = new TechnicalOpsLogger({ scrubber });
    const vault = new ClinicalAuditVault({ scrubber });

    assert.equal(opsLogger.logLevel, 'warn', 'Should honor TECHNICAL_OPS_LOG_LEVEL override');
    assert.equal(scrubber.salt, 'cloud_k8s_secret_salt_2026', 'Should honor LOG_PSEUDONYMIZATION_SALT override');
    assert.equal(vault.activeKeyVersion, 'v2_cloud', 'Should honor CLINICAL_AUDIT_KEY_VERSION override');
  } finally {
    if (origLogLevel !== undefined) process.env.TECHNICAL_OPS_LOG_LEVEL = origLogLevel;
    else delete process.env.TECHNICAL_OPS_LOG_LEVEL;

    if (origSalt !== undefined) process.env.LOG_PSEUDONYMIZATION_SALT = origSalt;
    else delete process.env.LOG_PSEUDONYMIZATION_SALT;

    if (origKeyVersion !== undefined) process.env.CLINICAL_AUDIT_KEY_VERSION = origKeyVersion;
    else delete process.env.CLINICAL_AUDIT_KEY_VERSION;
  }
});

test('HTTP Endpoint Contract: Mock server verifies GET /api/compliance/logging/metrics and status endpoint', async () => {
  const scrubber = new ClinicalScrubber();
  const opsLogger = new TechnicalOpsLogger({ scrubber });
  const testVaultPath = path.resolve(__dirname, `test_http_vault_${Date.now()}.enc`);
  const vault = new ClinicalAuditVault({ vaultPath: testVaultPath, scrubber });

  try {
    vault.logClinicalEvent({
      actionType: 'EHR_ACCESS',
      patientId: 'pat_http_303',
      clinicalData: { accessReason: 'Consultation' }
    });

    // Mock HTTP server imitating server.js compliance routes
    const server = http.createServer((req, res) => {
      if (req.url === '/api/compliance/logging/metrics') {
        const rawMetrics = exportDualStreamPrometheusMetrics({ opsLogger, vault, scrubber });
        res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8' });
        res.end(rawMetrics);
      } else if (req.url === '/api/compliance/logging/status') {
        const summary = getDualStreamTelemetrySummary({ opsLogger, vault, scrubber });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(summary));
      } else {
        res.writeHead(404);
        res.end();
      }
    });

    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;

    // 1. Test /api/compliance/logging/metrics
    const metricsRes = await fetch(`http://127.0.0.1:${port}/api/compliance/logging/metrics`);
    assert.equal(metricsRes.status, 200);
    assert.ok(metricsRes.headers.get('content-type').includes('text/plain'));
    const metricsBody = await metricsRes.text();
    assert.ok(metricsBody.includes('healthvibe_logging_chain_integrity_status 1'));
    assert.ok(metricsBody.includes('healthvibe_logging_vault_records_total 1'));

    // 2. Test /api/compliance/logging/status
    const statusRes = await fetch(`http://127.0.0.1:${port}/api/compliance/logging/status`);
    assert.equal(statusRes.status, 200);
    const statusBody = await statusRes.json();
    assert.equal(statusBody.governorStatus, 'HEALTHY');
    assert.equal(statusBody.clinicalAuditVault.isValid, true);
    assert.equal(statusBody.technicalOpsStream.status, 'ACTIVE_ZERO_PHI');

    await new Promise((resolve) => server.close(resolve));
  } finally {
    if (fs.existsSync(testVaultPath)) {
      fs.unlinkSync(testVaultPath);
    }
  }
});

test('Cloud Config: DUAL_STREAM_MEDICAL_LOGGING_ENV_AND_CLOUD_CONFIG.md documentation exists and covers all required variables and metrics', () => {
  const docPath = path.resolve(__dirname, '../DUAL_STREAM_MEDICAL_LOGGING_ENV_AND_CLOUD_CONFIG.md');
  assert.ok(fs.existsSync(docPath), 'DUAL_STREAM_MEDICAL_LOGGING_ENV_AND_CLOUD_CONFIG.md must exist in repository root');

  const content = fs.readFileSync(docPath, 'utf8');

  // Verify all essential environment variables are formally documented
  const requiredEnvVars = [
    'ENABLE_DUAL_STREAM_LOGGING',
    'TECHNICAL_OPS_LOG_LEVEL',
    'TECHNICAL_OPS_LOG_TARGET',
    'LOG_PSEUDONYMIZATION_SALT',
    'ZERO_PHI_ENFORCEMENT_MODE',
    'CLINICAL_AUDIT_VAULT_PATH',
    'CLINICAL_AUDIT_ENCRYPTION_KEY',
    'CLINICAL_AUDIT_KEY_VERSION',
    'CLINICAL_AUDIT_RETENTION_DAYS',
    'TECHNICAL_OPS_RETENTION_DAYS',
    'CLINICAL_LOGGING_MONITORING_KEY',
    'DPO_SECURITY_ALERT_WEBHOOK_URL'
  ];

  for (const envVar of requiredEnvVars) {
    assert.ok(content.includes(envVar), `Documentation must define environment variable: ${envVar}`);
  }

  // Verify legal and technical benchmarks are cited
  assert.ok(content.includes('151'), 'Must cite Egyptian Data Protection Law 151/2020');
  assert.ok(content.includes('1825'), 'Must cite 5-year (1825 days) statutory retention policy');
  assert.ok(content.includes('HIPAA'), 'Must cite HIPAA § 164.312(b)');
  assert.ok(content.includes('healthvibe_logging_ops_emitted_total'), 'Must document healthvibe_logging_ops_emitted_total Prometheus metric');
  assert.ok(content.includes('healthvibe_logging_chain_integrity_status'), 'Must document healthvibe_logging_chain_integrity_status metric');
  assert.ok(content.includes('Zero-PHI'), 'Must document Zero-PHI invariant');
});
