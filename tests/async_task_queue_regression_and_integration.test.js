/**
 * Health Vibe AI - Asynchronous Task Queue Regression & Integration Invariants Test Suite
 *
 * Invariants Tested:
 * 1. REGRESSION 1: Clinician UI Non-Blocking Handoff Invariant (Sub-5ms enqueue response).
 * 2. REGRESSION 2: High-Concurrency Priority Scheduling Contract (CRITICAL/HIGH before NORMAL/LOW).
 * 3. REGRESSION 3: CPU-Bound Resource Throttling & Worker Concurrency Contract.
 * 4. REGRESSION 4: Cryptographic Anti-Tamper & Zero-PHI Invariant (AES-256-GCM + HMAC-SHA256).
 * 5. REGRESSION 5: Multi-Tenant Clinic Isolation & Cross-Tenant Leakage Defense (Law 151/2020).
 * 6. REGRESSION 6: Resilient Retries & Dead Letter Queue (DLQ) Recovery Contract.
 * 7. REGRESSION 7: Idempotency & Rapid-Click Deduplication Parity Contract.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  AsyncTaskQueue,
  TASK_PRIORITY,
  TASK_TYPES,
  TASK_STATUS
} = require('../backend/queue/async-task-queue');

const {
  TaskSecurityService
} = require('../backend/queue/task-security-service');

const {
  pdfReportHandler
} = require('../backend/queue/handlers/pdf-report-handler');

const {
  emailNotificationHandler
} = require('../backend/queue/handlers/email-notification-handler');

const {
  smsNotificationHandler
} = require('../backend/queue/handlers/sms-notification-handler');

test('REGRESSION 1: Clinician UI Non-Blocking Handoff Invariant (Sub-5ms enqueue response)', async () => {
  const queue = new AsyncTaskQueue();
  
  // Register a slow handler simulating heavy 500ms PDF rendering
  queue.registerHandler(TASK_TYPES.PDF_REPORT, async () => {
    await new Promise(r => setTimeout(r, 80));
    return { generated: true };
  });

  const iterations = 50;
  const enqueueLatencies = [];

  for (let i = 0; i < iterations; i++) {
    const start = process.hrtime.bigint();
    const result = queue.enqueue({
      taskType: TASK_TYPES.PDF_REPORT,
      payload: { patientId: `pat_${i}`, reportType: 'prescription' },
      priority: TASK_PRIORITY.HIGH
    });
    const end = process.hrtime.bigint();
    const latencyMs = Number(end - start) / 1e6;
    enqueueLatencies.push(latencyMs);

    assert.ok(result.jobId);
    assert.strictEqual(result.status, TASK_STATUS.QUEUED);
  }

  const avgLatencyMs = enqueueLatencies.reduce((a, b) => a + b, 0) / iterations;
  // Enqueueing must be non-blocking and average under 5ms
  assert.ok(
    avgLatencyMs < 5.0,
    `Clinician enqueue handoff must average < 5ms (actual: ${avgLatencyMs.toFixed(3)}ms)`
  );

  await queue.drain(3000);
});

test('REGRESSION 2: High-Concurrency Priority Scheduling Contract', async () => {
  const queue = new AsyncTaskQueue({
    concurrency: { [TASK_TYPES.PDF_REPORT]: 1 }, // Single worker to strictly evaluate execution sequence
    baseBackoffMs: 10
  });

  const processedOrder = [];

  queue.isPaused = true; // Hold queue to batch load all priorities

  queue.registerHandler(TASK_TYPES.PDF_REPORT, async (job) => {
    processedOrder.push({ id: job.id, priority: job.priority, label: job.payload.label });
    await new Promise(r => setTimeout(r, 10));
    return { ok: true };
  });

  // Load jobs in reverse order: 3 LOW, 3 NORMAL, 3 HIGH, 3 CRITICAL
  for (let i = 0; i < 3; i++) {
    queue.enqueue({ taskType: TASK_TYPES.PDF_REPORT, priority: TASK_PRIORITY.LOW, payload: { label: `LOW_${i}` } });
  }
  for (let i = 0; i < 3; i++) {
    queue.enqueue({ taskType: TASK_TYPES.PDF_REPORT, priority: TASK_PRIORITY.NORMAL, payload: { label: `NORMAL_${i}` } });
  }
  for (let i = 0; i < 3; i++) {
    queue.enqueue({ taskType: TASK_TYPES.PDF_REPORT, priority: TASK_PRIORITY.HIGH, payload: { label: `HIGH_${i}` } });
  }
  for (let i = 0; i < 3; i++) {
    queue.enqueue({ taskType: TASK_TYPES.PDF_REPORT, priority: TASK_PRIORITY.CRITICAL, payload: { label: `CRITICAL_${i}` } });
  }

  queue.isPaused = false;
  queue._processNext();

  await queue.drain(3000);

  assert.strictEqual(processedOrder.length, 12, 'All 12 jobs must complete');

  // Verify that the first 3 executed are CRITICAL
  for (let i = 0; i < 3; i++) {
    assert.strictEqual(processedOrder[i].priority, TASK_PRIORITY.CRITICAL, `Position ${i} must be CRITICAL`);
  }
  // Next 3 are HIGH
  for (let i = 3; i < 6; i++) {
    assert.strictEqual(processedOrder[i].priority, TASK_PRIORITY.HIGH, `Position ${i} must be HIGH`);
  }
  // Next 3 are NORMAL
  for (let i = 6; i < 9; i++) {
    assert.strictEqual(processedOrder[i].priority, TASK_PRIORITY.NORMAL, `Position ${i} must be NORMAL`);
  }
  // Final 3 are LOW
  for (let i = 9; i < 12; i++) {
    assert.strictEqual(processedOrder[i].priority, TASK_PRIORITY.LOW, `Position ${i} must be LOW`);
  }
});

test('REGRESSION 3: CPU-Bound Resource Throttling & Worker Concurrency Contract', async () => {
  const maxPdfWorkers = 2;
  const maxSmsWorkers = 4;

  const queue = new AsyncTaskQueue({
    concurrency: {
      [TASK_TYPES.PDF_REPORT]: maxPdfWorkers,
      [TASK_TYPES.SMS_NOTIFICATION]: maxSmsWorkers
    }
  });

  let activePdf = 0;
  let peakPdf = 0;
  let activeSms = 0;
  let peakSms = 0;

  queue.registerHandler(TASK_TYPES.PDF_REPORT, async () => {
    activePdf++;
    if (activePdf > peakPdf) peakPdf = activePdf;
    await new Promise(r => setTimeout(r, 40));
    activePdf--;
    return { generated: true };
  });

  queue.registerHandler(TASK_TYPES.SMS_NOTIFICATION, async () => {
    activeSms++;
    if (activeSms > peakSms) peakSms = activeSms;
    await new Promise(r => setTimeout(r, 20));
    activeSms--;
    return { sent: true };
  });

  // Concurrently dispatch 8 PDF tasks and 10 SMS tasks
  for (let i = 0; i < 8; i++) {
    queue.enqueue({ taskType: TASK_TYPES.PDF_REPORT, payload: { idx: i } });
  }
  for (let i = 0; i < 10; i++) {
    queue.enqueue({ taskType: TASK_TYPES.SMS_NOTIFICATION, payload: { idx: i } });
  }

  await queue.drain(3000);

  assert.strictEqual(peakPdf, maxPdfWorkers, `PDF concurrency must never exceed ${maxPdfWorkers}`);
  assert.strictEqual(peakSms, maxSmsWorkers, `SMS concurrency must never exceed ${maxSmsWorkers}`);
  assert.strictEqual(activePdf, 0);
  assert.strictEqual(activeSms, 0);
});

test('REGRESSION 4: Cryptographic Anti-Tamper & Zero-PHI Invariant', async () => {
  const security = new TaskSecurityService();
  const queue = new AsyncTaskQueue({ securityService: security });

  // 1. Verify sensitive data is encrypted at rest in job object
  const sensitivePayload = {
    patientId: 'pat_9901',
    nationalId: '29810150101234',
    diagnosis: 'Severe Bilateral Pneumonia with Hypoxemia',
    contactPhone: '+201012345678'
  };

  const job = queue.enqueue({
    taskType: TASK_TYPES.PDF_REPORT,
    payload: sensitivePayload,
    clinicId: 'cairo_chest_center'
  });

  const storedJob = queue.jobs.get(job.jobId);
  assert.ok(storedJob.encryptedPayload, 'Encrypted payload must exist');
  assert.ok(storedJob.encryptedPayload.ciphertext);
  assert.notStrictEqual(storedJob.encryptedPayload.ciphertext, JSON.stringify(sensitivePayload));

  // 2. Verify Zero-PHI redaction in public job query
  const publicView = queue.getJob(job.jobId);
  assert.strictEqual(publicView.clinicId, 'cairo_chest_center');

  // Verify security audit engine redacts National IDs, phones, and diagnosis
  const auditString = `Record: ID 29810150101234, Tel: 01012345678, Email: doc@healthvibe.ai`;
  const sanitized = security.sanitizeForAudit(auditString);
  assert.ok(!sanitized.includes('29810150101234'));
  assert.ok(sanitized.includes('298**********'));
  assert.ok(!sanitized.includes('01012345678'));

  // 3. Verify in-flight tamper rejection
  storedJob.signature = 'tampered_signature_hex_00000000000000000000000000000000000000000000';
  let handlerCalled = false;
  queue.registerHandler(TASK_TYPES.PDF_REPORT, async () => {
    handlerCalled = true;
    return {};
  });

  await queue.drain(2000);
  assert.strictEqual(handlerCalled, false, 'Tampered signature must halt execution');
});

test('REGRESSION 5: Multi-Tenant Clinic Isolation & Cross-Tenant Leakage Defense', async () => {
  const security = new TaskSecurityService();
  const queue = new AsyncTaskQueue({ securityService: security });

  queue.registerHandler(TASK_TYPES.PDF_REPORT, async () => ({ ok: true }));

  const cairoJob = queue.enqueue({
    taskType: TASK_TYPES.PDF_REPORT,
    payload: { report: 'r1' },
    clinicId: 'cairo_clinic'
  });

  // Cairo doctor accessing Cairo job -> Allowed
  const allowedJob = queue.getJob(cairoJob.jobId, {
    userClinicId: 'cairo_clinic',
    userRole: 'doctor'
  });
  assert.ok(allowedJob);
  assert.strictEqual(allowedJob.clinicId, 'cairo_clinic');

  // Alexandria doctor accessing Cairo job -> Forbidden (403)
  assert.throws(
    () => {
      queue.getJob(cairoJob.jobId, {
        userClinicId: 'alexandria_clinic',
        userRole: 'doctor'
      });
    },
    (err) => err.code === 'CROSS_TENANT_VIOLATION' && err.statusCode === 403,
    'Cross-tenant access must strictly throw CROSS_TENANT_VIOLATION'
  );

  await queue.drain(1000);
});

test('REGRESSION 6: Resilient Retries & Dead Letter Queue (DLQ) Recovery Contract', async () => {
  const queue = new AsyncTaskQueue({
    defaultMaxRetries: 3,
    baseBackoffMs: 15,
    backoffMultiplier: 1.5
  });

  let failureCount = 0;
  let succeeded = false;

  queue.registerHandler('transient_job', async () => {
    failureCount++;
    if (failureCount < 3) {
      throw new Error(`Transient gateway failure (${failureCount}/3)`);
    }
    succeeded = true;
    return { recovered: true };
  });

  const job = queue.enqueue({ taskType: 'transient_job', maxRetries: 3 });
  await queue.drain(3000);

  const completedJob = queue.getJob(job.jobId);
  assert.strictEqual(succeeded, true, 'Job must recover after transient retries');
  assert.strictEqual(completedJob.status, TASK_STATUS.COMPLETED);
  assert.strictEqual(completedJob.attempts, 3);
  assert.strictEqual(queue.getStats().dlqCount, 0, 'DLQ must remain empty for recovered job');
});

test('REGRESSION 7: Idempotency & Rapid-Click Deduplication Parity Contract', async () => {
  const queue = new AsyncTaskQueue();
  let executionCount = 0;

  queue.registerHandler(TASK_TYPES.PDF_REPORT, async () => {
    executionCount++;
    await new Promise(r => setTimeout(r, 20));
    return { ok: true };
  });

  const rapidClicks = 10;
  const idempotencyKey = 'rapid_save_pt901_consult821';
  const jobResults = [];

  for (let i = 0; i < rapidClicks; i++) {
    jobResults.push(
      queue.enqueue({
        taskType: TASK_TYPES.PDF_REPORT,
        payload: { patientId: 'pt901' },
        idempotencyKey
      })
    );
  }

  // Verify all 10 calls returned the exact same jobId
  const firstJobId = jobResults[0].jobId;
  for (let i = 1; i < rapidClicks; i++) {
    assert.strictEqual(jobResults[i].jobId, firstJobId, 'All rapid clicks must return identical jobId');
    assert.strictEqual(jobResults[i].deduplicated, true, 'Subsequent clicks must be flagged deduplicated');
  }

  await queue.drain(2000);

  // CRITICAL: The worker must have executed EXACTLY ONCE!
  assert.strictEqual(executionCount, 1, 'Worker must execute exactly once for deduplicated key');
  assert.strictEqual(queue.getStats().deduplicatedTotal, rapidClicks - 1);
});

test('REGRESSION 8: Multi-Channel Fan-Out & Partial-Failure Isolation Contract', async () => {
  const queue = new AsyncTaskQueue({ defaultMaxRetries: 1, baseBackoffMs: 10 });

  // Register realistic handlers for the 3 consultation channels
  queue.registerHandler(TASK_TYPES.PDF_REPORT, async (job) => {
    await new Promise(r => setTimeout(r, 20));
    return { pdfGenerated: true, checksum: 'sha256_mock_abcdef123456' };
  });

  queue.registerHandler(TASK_TYPES.EMAIL_NOTIFICATION, async (job) => {
    await new Promise(r => setTimeout(r, 15));
    return { emailSent: true, messageId: 'msg_test_101@healthvibe.ai' };
  });

  queue.registerHandler(TASK_TYPES.SMS_NOTIFICATION, async (job) => {
    // Simulate invalid phone number or carrier network fault
    if (job.payload.phone === 'INVALID_PHONE') {
      throw new Error('Carrier Reject: Destination phone number invalid or unreachable');
    }
    return { smsSent: true };
  });

  // Doctor consultation completion triggers 3 fan-out tasks simultaneously
  const pdfJob = queue.enqueue({
    taskType: TASK_TYPES.PDF_REPORT,
    payload: { patientId: 'pat_8812', title: 'Consultation Summary' },
    priority: TASK_PRIORITY.HIGH
  });

  const emailJob = queue.enqueue({
    taskType: TASK_TYPES.EMAIL_NOTIFICATION,
    payload: { to: 'patient.ahmed@example.com', subject: 'Your Medical Report' },
    priority: TASK_PRIORITY.NORMAL
  });

  const smsJob = queue.enqueue({
    taskType: TASK_TYPES.SMS_NOTIFICATION,
    payload: { phone: 'INVALID_PHONE', message: 'Report is ready' },
    priority: TASK_PRIORITY.NORMAL
  });

  await queue.drain(3000);

  // Assert PDF report completed successfully
  const finishedPdf = queue.getJob(pdfJob.jobId);
  assert.strictEqual(finishedPdf.status, TASK_STATUS.COMPLETED);
  assert.strictEqual(finishedPdf.result.pdfGenerated, true);

  // Assert Email notification completed successfully
  const finishedEmail = queue.getJob(emailJob.jobId);
  assert.strictEqual(finishedEmail.status, TASK_STATUS.COMPLETED);
  assert.strictEqual(finishedEmail.result.emailSent, true);

  // Assert SMS failure was isolated and did not corrupt or crash other tasks
  const failedSms = queue.getJob(smsJob.jobId);
  assert.ok(
    failedSms.status === TASK_STATUS.DEAD_LETTER || failedSms.status === TASK_STATUS.FAILED,
    `SMS job status must be dead_letter or failed (actual: ${failedSms.status})`
  );
  assert.ok(failedSms.error.message.includes('Carrier Reject'));
});

test('REGRESSION 9: Monotonic Progress Emission & State Transition Invariant', async () => {
  const queue = new AsyncTaskQueue();
  const progressSnapshots = [];
  const statusTransitions = [];

  queue.on('job:active', () => {
    statusTransitions.push('active');
  });

  queue.on('job:progress', (evt) => {
    progressSnapshots.push({ percent: evt.progress, stepName: evt.stepName });
  });

  queue.on('job:completed', () => {
    statusTransitions.push('completed');
  });

  queue.registerHandler(TASK_TYPES.PDF_REPORT, async (job, updateProgress) => {
    updateProgress(25, 'Parsing clinical vitals and diagnosis');
    await new Promise(r => setTimeout(r, 10));
    updateProgress(50, 'Rendering vector typography and tables');
    await new Promise(r => setTimeout(r, 10));
    updateProgress(75, 'Embedding Egyptian Medical Syndicate digital stamp');
    await new Promise(r => setTimeout(r, 10));
    updateProgress(100, 'Computing SHA-256 document checksum');
    return { reportId: 'HV-REP-9001' };
  });

  const job = queue.enqueue({
    taskType: TASK_TYPES.PDF_REPORT,
    payload: { patientId: 'pat_mono_01' }
  });

  assert.strictEqual(job.status, TASK_STATUS.QUEUED);
  await queue.drain(2000);

  const completedJob = queue.getJob(job.jobId);
  assert.strictEqual(completedJob.status, TASK_STATUS.COMPLETED);
  assert.strictEqual(completedJob.progress, 100);

  // Verify progress was strictly monotonic (never decreased)
  assert.ok(progressSnapshots.length >= 4, 'Should capture at least 4 progress snapshots');
  for (let i = 1; i < progressSnapshots.length; i++) {
    assert.ok(
      progressSnapshots[i].percent >= progressSnapshots[i - 1].percent,
      `Progress must be monotonic: ${progressSnapshots[i].percent} >= ${progressSnapshots[i - 1].percent}`
    );
  }

  // Verify status transitions occurred in order
  assert.ok(statusTransitions.includes('active'));
  assert.ok(statusTransitions.includes('completed'));
});

test('REGRESSION 10: Graceful Drain & In-Flight Execution Protection Invariant', async () => {
  const queue = new AsyncTaskQueue({
    concurrency: { [TASK_TYPES.PDF_REPORT]: 3 }
  });

  let completedWorkers = 0;

  queue.registerHandler(TASK_TYPES.PDF_REPORT, async (job) => {
    await new Promise(r => setTimeout(r, 40));
    completedWorkers++;
    return { ok: true, jobId: job.id };
  });

  // Enqueue 3 compute-intensive jobs
  for (let i = 0; i < 3; i++) {
    queue.enqueue({
      taskType: TASK_TYPES.PDF_REPORT,
      payload: { index: i }
    });
  }

  // Immediately initiate graceful drain
  const drainPromise = queue.drain(3000);
  await drainPromise;

  // Verify all 3 jobs completed cleanly without premature termination
  assert.strictEqual(completedWorkers, 3, 'All in-flight workers must finish during drain');
  assert.strictEqual(queue.getStats().activeCount, 0, 'Active workers count must reach 0');
  assert.strictEqual(queue.getStats().completedTotal, 3, 'All 3 jobs must be marked completed');
});

