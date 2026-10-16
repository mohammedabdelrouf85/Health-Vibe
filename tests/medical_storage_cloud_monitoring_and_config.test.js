/**
 * Health Vibe AI - Medical Cloud Storage Monitoring, Telemetry & Configuration Tests
 *
 * Verifies:
 * 1. Environment configuration matrix completeness (.env.example vs docs).
 * 2. Real-time telemetry collection and p95 latency percentiles.
 * 3. OpenMetrics / Prometheus exposition format generation.
 * 4. P1, P2, P3 automated alert evaluation and incident detection.
 * 5. Live Express telemetry endpoints authentication and exposition.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const root = path.resolve(__dirname, '..');
const {
  StorageTelemetryCollector,
  globalStorageTelemetry,
  STORAGE_SLOS,
  ALERT_SEVERITIES
} = require(path.join(root, 'backend', 'storage-telemetry-service'));

const serverApp = require(path.join(root, 'backend', 'server'));

async function runTests() {
  console.log('\n📊 Starting Medical Storage Cloud Monitoring & Telemetry Test Suite...\n');

  // --------------------------------------------------------------------------
  // TEST 1: Environment Variables Matrix Completeness
  // --------------------------------------------------------------------------
  console.log('Test 1: Verifying .env.example contains all documented cloud storage & monitoring keys...');
  const envExamplePath = path.join(root, 'backend', '.env.example');
  assert.ok(fs.existsSync(envExamplePath), '.env.example must exist');
  const envContent = fs.readFileSync(envExamplePath, 'utf8');

  const requiredKeys = [
    'MEDICAL_STORAGE_PROVIDER',
    'STORAGE_BUCKET_MEDICAL_REPORTS',
    'STORAGE_BUCKET_DOCTOR_CREDENTIALS',
    'STORAGE_BUCKET_DIAGNOSTIC_IMAGES',
    'MEDICAL_STORAGE_ENCRYPTION_SECRET',
    'STORAGE_SIGNING_KEY',
    'KMS_KEY_REPORTS_ALIAS',
    'KMS_KEY_CREDENTIALS_ALIAS',
    'KMS_KEY_DIAGNOSTICS_ALIAS',
    'AWS_REGION',
    'STORAGE_SCANNER_WEBHOOK_KEY',
    'STORAGE_MONITORING_KEY'
  ];

  for (const key of requiredKeys) {
    assert.ok(envContent.includes(key), `Missing required env variable: ${key}`);
  }
  console.log('  ✓ All 12 required cloud storage & telemetry environment variables verified.');

  // --------------------------------------------------------------------------
  // TEST 2: Latency Percentile Calculation & SLO Compliance
  // --------------------------------------------------------------------------
  console.log('Test 2: Verifying latency tracking, rolling percentiles (p95), and SLI calculations...');
  const collector = new StorageTelemetryCollector(100);

  // Feed 20 operations with known latencies: 5, 10, 15, ..., 100 ms
  for (let i = 1; i <= 20; i++) {
    collector.recordOperation({
      action: 'presigned_upload',
      bucketType: 'diagnostic-images',
      durationMs: i * 5,
      sizeBytes: 1024 * 500
    });
  }

  const p95 = collector.getPercentile('presigned_upload', 95);
  // 20 items: 5, 10, 15, 20, ..., 95, 100.
  // 95th percentile should be 95 or 100
  assert.ok(p95 >= 95 && p95 <= 100, `Expected p95 ~95-100, got ${p95}`);

  const summary = collector.getMetricsSummary();
  assert.strictEqual(summary.counters.upload_requests_total, 20);
  assert.strictEqual(summary.counters.bytes_uploaded_total, 20 * 1024 * 500);
  assert.strictEqual(summary.bucketStats['diagnostic-images'].uploads, 20);
  assert.strictEqual(summary.slis.presignedUploadP95Ms, p95);
  assert.strictEqual(summary.quarantineGauge, 20); // 20 uploads in quarantine awaiting scan
  console.log(`  ✓ Latency p95 calculated accurately (${p95}ms), quarantine gauge: ${summary.quarantineGauge}`);

  // --------------------------------------------------------------------------
  // TEST 3: Prometheus / OpenMetrics Exposition Format
  // --------------------------------------------------------------------------
  console.log('Test 3: Verifying Prometheus OpenMetrics plain-text exposition formatting...');
  const prometheusText = collector.getPrometheusFormat();

  assert.ok(prometheusText.includes('# HELP healthvibe_storage_requests_total'), 'Must declare storage requests HELP');
  assert.ok(prometheusText.includes('# TYPE healthvibe_storage_requests_total counter'), 'Must declare storage requests TYPE');
  assert.ok(prometheusText.includes('healthvibe_storage_requests_total{action="upload"} 20'), 'Must format upload counter');
  assert.ok(prometheusText.includes('# TYPE healthvibe_storage_latency_p95_milliseconds gauge'), 'Must format p95 gauge TYPE');
  assert.ok(prometheusText.includes(`healthvibe_storage_latency_p95_milliseconds{action="presigned_upload"} ${p95}`), 'Must output p95 value');
  assert.ok(prometheusText.includes('healthvibe_storage_quarantine_active 20'), 'Must output quarantine gauge');
  assert.ok(prometheusText.includes('healthvibe_storage_bytes_transferred_total{direction="inbound"}'), 'Must output byte counters');
  console.log('  ✓ Prometheus exposition syntax adheres strictly to OpenMetrics standard.');

  // --------------------------------------------------------------------------
  // TEST 4: P1, P2, and P3 Alert Evaluation Engine
  // --------------------------------------------------------------------------
  console.log('Test 4: Verifying automated alert triggers for malware, integrity failures, and SLA breaches...');
  const alertCollector = new StorageTelemetryCollector();

  // Test 4.1: P1 Alert on Malware signature detection
  alertCollector.recordScanResult({
    bucketType: 'medical-reports',
    isClean: false,
    scannerId: 'ClamAV-Daemon',
    durationSec: 2
  });

  assert.strictEqual(alertCollector.counters.infected_scans_total, 1);
  assert.ok(alertCollector.activeAlerts.length >= 1);
  const p1Malware = alertCollector.activeAlerts.find(a => a.type === 'MALWARE_SIGNATURE_DETECTED');
  assert.ok(p1Malware, 'Malware alert must be active');
  assert.strictEqual(p1Malware.severity, ALERT_SEVERITIES.P1_CRITICAL);
  assert.strictEqual(p1Malware.bucketType, 'medical-reports');

  // Test 4.2: P1 Alert on Storage Integrity Checksum Failure
  alertCollector.recordIntegrityFailure({
    bucketType: 'diagnostic-images',
    fileId: 'file_corrupt_123',
    clientChecksum: 'expected_hash_abc',
    computedChecksum: 'mismatch_hash_xyz'
  });

  const p1Integrity = alertCollector.activeAlerts.find(a => a.type === 'STORAGE_INTEGRITY_CHECKSUM_MISMATCH');
  assert.ok(p1Integrity, 'Integrity mismatch alert must be active');
  assert.strictEqual(p1Integrity.severity, ALERT_SEVERITIES.P1_CRITICAL);

  // Test 4.3: P2 Alert on High Latency Degradation (> 100ms)
  for (let i = 0; i < 10; i++) {
    alertCollector.recordOperation({
      action: 'presigned_upload',
      bucketType: 'medical-reports',
      durationMs: 150 // severely degraded latency
    });
  }

  const p2Latency = alertCollector.activeAlerts.find(a => a.type === 'UPLOAD_LATENCY_DEGRADATION');
  assert.ok(p2Latency, 'Latency degradation alert must be triggered');
  assert.strictEqual(p2Latency.severity, ALERT_SEVERITIES.P2_HIGH);

  // Test 4.4: P3 Alert on Quarantine Backlog Overflow (> 50 items)
  for (let i = 0; i < 55; i++) {
    alertCollector.recordOperation({
      action: 'presigned_upload',
      bucketType: 'doctor-credentials',
      durationMs: 10
    });
  }

  const p3Backlog = alertCollector.activeAlerts.find(a => a.type === 'QUARANTINE_BACKLOG_OVERFLOW');
  assert.ok(p3Backlog, 'Quarantine backlog alert must be triggered');
  assert.strictEqual(p3Backlog.severity, ALERT_SEVERITIES.P3_WARNING);

  console.log('  ✓ P1 Critical, P2 High, and P3 Warning alert engines verified successfully.');

  // --------------------------------------------------------------------------
  // TEST 5: Live Express Telemetry Endpoints & Scraper Authentication
  // --------------------------------------------------------------------------
  console.log('Test 5: Testing live HTTP telemetry endpoints (/api/storage/telemetry/metrics & /prometheus)...');

  const testServer = http.createServer(serverApp);
  await new Promise(resolve => testServer.listen(0, '127.0.0.1', resolve));
  const port = testServer.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const monitoringKey = process.env.STORAGE_MONITORING_KEY || 'healthvibe-cloud-telemetry-key-2026';

  try {
    // 5.1 Request /metrics without auth -> 403 Forbidden
    const unauthMetricsRes = await fetch(`${baseUrl}/api/storage/telemetry/metrics`);
    assert.strictEqual(unauthMetricsRes.status, 403, 'Unauthenticated metrics request must return 403');

    // 5.2 Request /metrics with x-monitoring-key -> 200 OK
    const authMetricsRes = await fetch(`${baseUrl}/api/storage/telemetry/metrics`, {
      headers: { 'x-monitoring-key': monitoringKey }
    });
    assert.strictEqual(authMetricsRes.status, 200, 'Authenticated metrics request must return 200');
    const metricsJson = await authMetricsRes.json();
    assert.strictEqual(metricsJson.success, true);
    assert.ok(metricsJson.slos, 'Metrics response must contain slos');
    assert.ok(metricsJson.slis, 'Metrics response must contain slis');

    // 5.3 Request /prometheus without auth -> 403 Forbidden
    const unauthPromRes = await fetch(`${baseUrl}/api/storage/telemetry/prometheus`);
    assert.strictEqual(unauthPromRes.status, 403, 'Unauthenticated Prometheus scraper request must return 403');

    // 5.4 Request /prometheus with x-monitoring-key -> 200 OK text/plain
    const authPromRes = await fetch(`${baseUrl}/api/storage/telemetry/prometheus`, {
      headers: { 'x-monitoring-key': monitoringKey }
    });
    assert.strictEqual(authPromRes.status, 200, 'Authenticated Prometheus scraper request must return 200');
    assert.ok(
      authPromRes.headers.get('content-type').includes('text/plain'),
      'Content-type must be text/plain for Prometheus'
    );
    const promBody = await authPromRes.text();
    assert.ok(promBody.includes('healthvibe_storage_requests_total'), 'Prometheus body must include metrics');

    console.log('  ✓ Live endpoints enforce authentication and correctly serve JSON and Prometheus streams.');
  } finally {
    await new Promise(resolve => testServer.close(resolve));
  }

  console.log('\n======================================================');
  console.log('📊 All 5 Cloud Monitoring & Telemetry tests passed!');
  console.log('======================================================\n');
}

runTests().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('\n❌ Cloud Monitoring & Telemetry Test Suite Failed:', err);
  process.exit(1);
});
