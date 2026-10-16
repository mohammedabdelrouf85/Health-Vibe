/**
 * Test Suite: Async Task Queue Cloud Telemetry, SLOs, Prometheus & Operations
 *
 * Verifies:
 * 1. QueueTelemetryService recording of operations, latencies, worker saturation, and clinic breakdowns.
 * 2. SLO Compliance calculations:
 *    - Enqueue Handoff latency P95 (Target <= 5.0ms)
 *    - Overall Job Success Rate (Target >= 99.0%)
 *    - Dead Letter Queue (DLQ) ratio (Target <= 0.1%)
 * 3. Automated SRE Alert Rules evaluation:
 *    - P1_CRITICAL on DLQ spike, signature tampering, or cross-tenant violation
 *    - P2_HIGH on Enqueue P95 latency breach or worker pool saturation (>= 85%)
 *    - P3_WARNING on rate-limit flooding
 * 4. OpenMetrics / Prometheus exposition format syntax:
 *    - # HELP and # TYPE headers for jobs, workers, latency, and DLQ.
 * 5. Direct verification of backend/server.js telemetry routes:
 *    - GET /api/tasks/telemetry (JSON)
 *    - GET /api/tasks/telemetry/prometheus (Plain-text OpenMetrics)
 * 6. Verification of ASYNC_TASK_QUEUE_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md documentation coverage.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const {
  QueueTelemetryService,
  TASK_QUEUE_SLOS
} = require('../backend/queue/queue-telemetry-service');

test('Queue Telemetry: Records operations, computes accurate P95 handoff latency and success rate', () => {
  const tmpMetricsPath = path.join(__dirname, 'scratch_queue_telemetry.json');
  if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);

  try {
    const service = new QueueTelemetryService({ storagePath: tmpMetricsPath });

    // Record sample enqueues
    service.recordEnqueue({ taskType: 'pdf_report', priority: 'HIGH', clinicId: 'cairo_chest_center', handoffLatencyMs: 1.8 });
    service.recordEnqueue({ taskType: 'email_notification', priority: 'NORMAL', clinicId: 'alexandria_clinic', handoffLatencyMs: 1.2 });
    service.recordEnqueue({ taskType: 'sms_notification', priority: 'HIGH', clinicId: 'cairo_chest_center', handoffLatencyMs: 0.9 });
    service.recordEnqueue({ taskType: 'pdf_report', priority: 'HIGH', clinicId: 'cairo_chest_center', handoffLatencyMs: 2.1, deduplicated: true });

    // Record worker utilization
    service.recordWorkerActive('pdf_report', 1);
    service.recordWorkerActive('email_notification', 2);

    // Record completions
    service.recordCompletion({ taskType: 'pdf_report', priority: 'HIGH', clinicId: 'cairo_chest_center', durationMs: 780 });
    service.recordCompletion({ taskType: 'email_notification', priority: 'NORMAL', clinicId: 'alexandria_clinic', durationMs: 150 });

    const summary = service.getTelemetrySummary();

    assert.equal(summary.clusterStatus, 'HEALTHY');
    assert.equal(summary.isSloCompliant, true);
    assert.ok(summary.slos.actualSuccessRatePct >= 99.0);
    assert.ok(summary.handoffLatencies.p95Ms <= TASK_QUEUE_SLOS.MAX_HANDOFF_LATENCY_P95_MS);
    assert.ok(summary.operations.deduplicatedCount >= 1);

    // Verify task types & clinics breakdown
    assert.ok(summary.taskTypes.pdf_report);
    assert.ok(summary.taskTypes.email_notification);
    assert.ok(summary.clinics.cairo_chest_center);
    assert.ok(summary.workerSaturation.pdf_report);
    assert.equal(summary.workerSaturation.pdf_report.active, 1);

  } finally {
    if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);
  }
});

test('Queue Telemetry: Triggers automated SRE alerts on DLQ spike, signature tampering, and latency breach', () => {
  const tmpMetricsPath = path.join(__dirname, 'scratch_queue_telemetry_alerts.json');
  if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);

  try {
    const service = new QueueTelemetryService({ storagePath: tmpMetricsPath });

    // 1. Trigger DLQ failure
    service.recordFailure({ taskType: 'pdf_report', isDlq: true });

    // 2. Trigger tamper violation
    service.recordSecurityViolation('tamper');

    // 3. Trigger cross-tenant violation
    service.recordSecurityViolation('cross_tenant');

    // 4. Trigger latency breach (> 5.0ms)
    service.metrics.handoffLatencies = [6.5, 7.8, 8.2, 5.9, 6.1];

    // 5. Trigger worker saturation (>= 85%)
    service.recordWorkerActive('pdf_report', 2); // 2 out of 2 = 100%

    const summary = service.getTelemetrySummary();

    assert.equal(summary.clusterStatus, 'CRITICAL');
    assert.ok(summary.activeAlertsCount >= 4, 'Must trigger at least 4 active alerts');

    const dlqAlert = summary.activeAlerts.find(a => a.id === 'ALERT_TASK_QUEUE_DLQ_SPIKE');
    assert.ok(dlqAlert, 'Must detect DLQ spike');
    assert.equal(dlqAlert.severity, 'P1_CRITICAL');

    const tamperAlert = summary.activeAlerts.find(a => a.id === 'ALERT_TASK_QUEUE_TAMPER_DETECTED');
    assert.ok(tamperAlert, 'Must detect HMAC signature tamper');
    assert.equal(tamperAlert.severity, 'P1_CRITICAL');

    const tenantAlert = summary.activeAlerts.find(a => a.id === 'ALERT_TASK_QUEUE_CROSS_TENANT_BREACH');
    assert.ok(tenantAlert, 'Must detect cross-tenant breach');
    assert.equal(tenantAlert.severity, 'P1_CRITICAL');

    const latencyAlert = summary.activeAlerts.find(a => a.id === 'ALERT_TASK_QUEUE_HANDOFF_LATENCY_BREACH');
    assert.ok(latencyAlert, 'Must detect handoff latency breach');
    assert.equal(latencyAlert.severity, 'P2_HIGH');

    const workerAlert = summary.activeAlerts.find(a => a.id === 'ALERT_TASK_QUEUE_WORKER_SATURATION');
    assert.ok(workerAlert, 'Must detect worker pool saturation');
    assert.equal(workerAlert.severity, 'P2_HIGH');

  } finally {
    if (fs.existsSync(tmpMetricsPath)) fs.unlinkSync(tmpMetricsPath);
  }
});

test('Queue Telemetry: OpenMetrics / Prometheus exposition conforms to standard syntax', () => {
  const service = new QueueTelemetryService();
  const rawProm = service.toPrometheusMetrics();

  assert.ok(rawProm.includes('# HELP healthvibe_task_queue_jobs_total'), 'Must declare jobs counter HELP');
  assert.ok(rawProm.includes('# TYPE healthvibe_task_queue_jobs_total counter'), 'Must declare jobs counter TYPE');
  assert.ok(rawProm.includes('# HELP healthvibe_task_queue_workers_active'), 'Must declare workers gauge HELP');
  assert.ok(rawProm.includes('# TYPE healthvibe_task_queue_workers_active gauge'), 'Must declare workers gauge TYPE');
  assert.ok(rawProm.includes('# HELP healthvibe_task_queue_handoff_latency_ms'), 'Must declare handoff latency gauge');
  assert.ok(rawProm.includes('healthvibe_task_queue_dlq_total'), 'Must export DLQ total');
  assert.ok(rawProm.includes('healthvibe_task_queue_slo_status'), 'Must export SLO status');
});

test('Queue Server API: server.js exports verified task telemetry endpoints', () => {
  const serverPath = path.join(__dirname, '../backend/server.js');
  const serverContent = fs.readFileSync(serverPath, 'utf8');

  assert.ok(serverContent.includes("app.get('/api/tasks/telemetry'"), "server.js must expose GET /api/tasks/telemetry");
  assert.ok(serverContent.includes("app.get('/api/tasks/telemetry/prometheus'"), "server.js must expose GET /api/tasks/telemetry/prometheus");
  assert.ok(serverContent.includes("queueTelemetryService.getTelemetrySummary()"), "server.js must invoke queueTelemetryService.getTelemetrySummary()");
  assert.ok(serverContent.includes("queueTelemetryService.toPrometheusMetrics()"), "server.js must invoke queueTelemetryService.toPrometheusMetrics()");
});

test('Queue Documentation: ASYNC_TASK_QUEUE_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md is complete', () => {
  const guidePath = path.resolve(__dirname, '..', 'ASYNC_TASK_QUEUE_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md');
  assert.ok(fs.existsSync(guidePath), 'Guide file must exist');

  const content = fs.readFileSync(guidePath, 'utf8');

  // Verify critical sections
  assert.ok(content.includes('TASK_QUEUE_CONCURRENCY_PDF'), 'Must document TASK_QUEUE_CONCURRENCY_PDF');
  assert.ok(content.includes('Non-Blocking Handoff Latency P95'), 'Must document sub-5ms handoff SLA');
  assert.ok(content.includes('ALERT_TASK_QUEUE_DLQ_SPIKE'), 'Must document DLQ spike alert');
  assert.ok(content.includes('ALERT_TASK_QUEUE_TAMPER_DETECTED'), 'Must document tamper alert');
  assert.ok(content.includes('healthvibe_task_queue_jobs_total'), 'Must document Prometheus metric descriptors');
  assert.ok(content.includes('Replaying a Dead Letter Queue (DLQ) Job'), 'Must document DLQ replay runbook');
  assert.ok(content.includes('151/2020'), 'Must document Egyptian Law 151/2020 compliance');
});
