/**
 * Health Vibe AI - Asynchronous Task Queue Engineering Test Suite
 * 
 * Validates the core engineering principles of the background task queue:
 * 1. Non-blocking task enqueueing (sub-millisecond handoff).
 * 2. Strict priority queue ordering (CRITICAL / HIGH before NORMAL / LOW).
 * 3. Per-task-type concurrency limits (resource throttling for heavy PDF vs lightweight I/O).
 * 4. Granular real-time progress emissions (0..100%).
 * 5. Idempotency deduplication guard.
 * 6. Jittered exponential backoff retries and Dead Letter Queue (DLQ) mechanics.
 * 7. Specialized medical handlers: PDF generation, Email dispatch, NTRA-compliant SMS.
 * 8. REST API endpoints in server.js.
 * 9. Architectural documentation completeness.
 */

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const {
  AsyncTaskQueue,
  TASK_PRIORITY,
  TASK_TYPES,
  TASK_STATUS
} = require('../backend/queue/async-task-queue');

const {
  pdfReportHandler,
  buildClinicalPdfBuffer
} = require('../backend/queue/handlers/pdf-report-handler');

const {
  emailNotificationHandler,
  isValidEmail
} = require('../backend/queue/handlers/email-notification-handler');

const {
  smsNotificationHandler,
  normalizePhoneNumber,
  calculateSegments
} = require('../backend/queue/handlers/sms-notification-handler');

const {
  getQueueInstance,
  enqueuePdfReport,
  enqueueEmailNotification,
  enqueueSmsNotification
} = require('../backend/queue/queue-manager');

test('AsyncTaskQueue: Non-blocking enqueue with valid initial states', async () => {
  const queue = new AsyncTaskQueue({ defaultMaxRetries: 0 });
  queue.registerHandler(TASK_TYPES.PDF_REPORT, async () => ({ ready: true }));
  
  const startTime = Date.now();
  const jobResult = queue.enqueue({
    taskType: TASK_TYPES.PDF_REPORT,
    payload: { patientId: 'patient_001', reportType: 'prescription' },
    priority: TASK_PRIORITY.HIGH
  });
  const elapsedMs = Date.now() - startTime;

  assert.ok(elapsedMs < 20, `Enqueueing must be immediate (took ${elapsedMs}ms)`);
  assert.ok(jobResult.jobId && jobResult.jobId.startsWith('job_'), 'Must generate unique jobId');
  assert.strictEqual(jobResult.status, TASK_STATUS.QUEUED, 'Initial status must be queued');
  assert.strictEqual(jobResult.priority, TASK_PRIORITY.HIGH);
  assert.ok(typeof jobResult.estimatedWaitMs === 'number');

  const trackedJob = queue.getJob(jobResult.jobId);
  assert.ok(trackedJob, 'Job must be retrievable via getJob');
  assert.strictEqual(trackedJob.progress, 0);

  await queue.drain(1000);
});

test('AsyncTaskQueue: Priority Queue execution ordering (CRITICAL before NORMAL and LOW)', async () => {
  const executionOrder = [];
  const queue = new AsyncTaskQueue({
    concurrency: { [TASK_TYPES.PDF_REPORT]: 1 }, // 1 worker to strictly observe ordering
    baseBackoffMs: 10
  });

  // Temporarily pause to load jobs into queue
  queue.isPaused = true;

  queue.registerHandler(TASK_TYPES.PDF_REPORT, async (job) => {
    executionOrder.push({ id: job.id, priority: job.priority, label: job.payload.label });
    await new Promise(r => setTimeout(r, 15));
    return { done: true };
  });

  // Enqueue in reverse priority order: LOW, NORMAL, HIGH, CRITICAL
  queue.enqueue({ taskType: TASK_TYPES.PDF_REPORT, priority: TASK_PRIORITY.LOW, payload: { label: 'LOW_JOB' } });
  queue.enqueue({ taskType: TASK_TYPES.PDF_REPORT, priority: TASK_PRIORITY.NORMAL, payload: { label: 'NORMAL_JOB' } });
  queue.enqueue({ taskType: TASK_TYPES.PDF_REPORT, priority: TASK_PRIORITY.HIGH, payload: { label: 'HIGH_JOB' } });
  queue.enqueue({ taskType: TASK_TYPES.PDF_REPORT, priority: TASK_PRIORITY.CRITICAL, payload: { label: 'CRITICAL_JOB' } });

  // Unpause and process
  queue.isPaused = false;
  queue._processNext();

  await queue.drain(3000);

  assert.strictEqual(executionOrder.length, 4, 'All 4 jobs must execute');
  assert.strictEqual(executionOrder[0].label, 'CRITICAL_JOB', 'CRITICAL (P1) must execute first');
  assert.strictEqual(executionOrder[1].label, 'HIGH_JOB', 'HIGH (P2) must execute second');
  assert.strictEqual(executionOrder[2].label, 'NORMAL_JOB', 'NORMAL (P3) must execute third');
  assert.strictEqual(executionOrder[3].label, 'LOW_JOB', 'LOW (P4) must execute last');
});

test('AsyncTaskQueue: Concurrency limit per task type is strictly enforced', async () => {
  const maxPdfConcurrency = 2;
  const queue = new AsyncTaskQueue({
    concurrency: { [TASK_TYPES.PDF_REPORT]: maxPdfConcurrency }
  });

  let currentActive = 0;
  let peakActive = 0;

  queue.registerHandler(TASK_TYPES.PDF_REPORT, async () => {
    currentActive++;
    if (currentActive > peakActive) peakActive = currentActive;
    await new Promise(r => setTimeout(r, 40));
    currentActive--;
    return { ok: true };
  });

  // Enqueue 6 concurrent PDF tasks
  for (let i = 0; i < 6; i++) {
    queue.enqueue({ taskType: TASK_TYPES.PDF_REPORT, payload: { index: i } });
  }

  await queue.drain(3000);

  assert.strictEqual(peakActive, maxPdfConcurrency, `Peak concurrency must never exceed ${maxPdfConcurrency}`);
  assert.strictEqual(currentActive, 0, 'All jobs must complete');
});

test('AsyncTaskQueue: Incremental progress emission and step updates', async () => {
  const queue = new AsyncTaskQueue();
  const progressSnapshots = [];

  queue.registerHandler(TASK_TYPES.PDF_REPORT, async (job, updateProgress) => {
    updateProgress(20, 'Step 1: Reading observations');
    await new Promise(r => setTimeout(r, 10));
    updateProgress(50, 'Step 2: Drawing chart layout');
    await new Promise(r => setTimeout(r, 10));
    updateProgress(80, 'Step 3: Calculating cryptographic signature');
    return { finalized: true };
  });

  queue.on('job:progress', (data) => {
    progressSnapshots.push(data.progress);
  });

  const job = queue.enqueue({ taskType: TASK_TYPES.PDF_REPORT });
  await queue.drain(2000);

  const completedJob = queue.getJob(job.jobId);
  assert.strictEqual(completedJob.status, TASK_STATUS.COMPLETED);
  assert.strictEqual(completedJob.progress, 100);
  assert.ok(progressSnapshots.includes(20), 'Must include progress 20');
  assert.ok(progressSnapshots.includes(50), 'Must include progress 50');
  assert.ok(progressSnapshots.includes(80), 'Must include progress 80');
});

test('AsyncTaskQueue: Idempotency deduplication prevents duplicate jobs', async () => {
  const queue = new AsyncTaskQueue();
  queue.registerHandler(TASK_TYPES.EMAIL_NOTIFICATION, async () => ({ sent: true }));

  const deduplicationKey = 'email_prescription_pt991_visit102';

  const firstEnqueue = queue.enqueue({
    taskType: TASK_TYPES.EMAIL_NOTIFICATION,
    payload: { to: 'patient@example.com' },
    idempotencyKey: deduplicationKey
  });

  const secondEnqueue = queue.enqueue({
    taskType: TASK_TYPES.EMAIL_NOTIFICATION,
    payload: { to: 'patient@example.com' },
    idempotencyKey: deduplicationKey
  });

  assert.strictEqual(firstEnqueue.jobId, secondEnqueue.jobId, 'Deduplicated call must return the exact same jobId');
  assert.strictEqual(secondEnqueue.deduplicated, true, 'Second call must be flagged as deduplicated');
  assert.strictEqual(queue.getStats().deduplicatedTotal, 1, 'Metrics must increment deduplicatedTotal');

  await queue.drain(1000);
});

test('AsyncTaskQueue: Retries with exponential backoff and Dead Letter Queue (DLQ) routing', async () => {
  const queue = new AsyncTaskQueue({
    defaultMaxRetries: 2,
    baseBackoffMs: 15,
    backoffMultiplier: 1.5
  });

  let attemptCount = 0;
  let dlqEmitted = false;

  queue.on('job:dlq', () => {
    dlqEmitted = true;
  });

  queue.registerHandler('faulty_task', async () => {
    attemptCount++;
    throw new Error(`Intentional simulated network failure (Attempt ${attemptCount})`);
  });

  const job = queue.enqueue({ taskType: 'faulty_task', maxRetries: 2 });
  await queue.drain(3000);

  const failedJob = queue.getJob(job.jobId);
  assert.strictEqual(attemptCount, 2, 'Must attempt exactly maxRetries (2 times)');
  assert.strictEqual(failedJob.status, TASK_STATUS.DEAD_LETTER, 'Must transition to dead_letter');
  assert.strictEqual(dlqEmitted, true, 'job:dlq event must be emitted');
  assert.strictEqual(queue.getStats().dlqCount, 1, 'DLQ must hold 1 failed job');

  // Test DLQ Replay: Allow handler to succeed upon recovery
  let shouldSucceedOnReplay = false;
  queue.registerHandler('faulty_task', async () => {
    if (shouldSucceedOnReplay) {
      return { recovered: true };
    }
    attemptCount++;
    throw new Error(`Intentional simulated network failure (Attempt ${attemptCount})`);
  });

  shouldSucceedOnReplay = true;
  const replayed = queue.retryDlqJob(job.jobId);
  assert.strictEqual(replayed, true, 'Must successfully replay from DLQ');
  assert.strictEqual(queue.getStats().dlqCount, 0, 'DLQ must be empty after replay');

  await queue.drain(2000);
  const replayedJob = queue.getJob(job.jobId);
  assert.strictEqual(replayedJob.status, TASK_STATUS.COMPLETED, 'Replayed job must complete successfully');
});

test('Task Handler: pdfReportHandler generates valid PDF stream with SHA-256 integrity checksum', async () => {
  const progressSteps = [];
  const mockJob = {
    id: 'job_test_pdf_01',
    patientId: 'patient_eg_4492',
    doctorId: 'doctor_dr_hassan',
    clinicId: 'alexandria_respiratory_clinic',
    payload: {
      reportType: 'clinical_summary',
      diagnosis: 'Severe Acute Bronchitis'
    }
  };

  const result = await pdfReportHandler(mockJob, (percent, step) => {
    progressSteps.push({ percent, step });
  });

  assert.strictEqual(result.reportType, 'clinical_summary');
  assert.ok(result.fileName.endsWith('.pdf'));
  assert.ok(result.downloadUrl.includes('https://storage.healthvibe.ai'));
  assert.strictEqual(result.mimeType, 'application/pdf');
  assert.ok(result.fileSize > 200, 'PDF buffer must contain content');
  assert.strictEqual(result.sha256Checksum.length, 64, 'Must compute 64-char hex SHA-256 checksum');
  assert.strictEqual(result.emsRegistryCertified, true);

  // Validate raw PDF Buffer syntax
  const rawBuffer = buildClinicalPdfBuffer({
    title: 'Test Summary',
    patientId: 'p1',
    doctorId: 'd1',
    clinicId: 'c1',
    diagnosis: 'Test',
    timestamp: new Date().toISOString(),
    checksumPlaceholder: 'abc'
  });
  assert.ok(rawBuffer.toString('utf8').startsWith('%PDF-1.4'), 'Buffer must start with standard PDF header');
});

test('Task Handler: emailNotificationHandler validates addresses and returns provider acceptance', async () => {
  assert.strictEqual(isValidEmail('clinician@healthvibe.ai'), true);
  assert.strictEqual(isValidEmail('patient.ali@hospital.gov.eg'), true);
  assert.strictEqual(isValidEmail('invalid-email-string'), false);

  const mockJob = {
    payload: {
      to: 'dr.samir@clinic.eg',
      subject: 'Urgent Lab Triage Signoff',
      templateId: 'urgent_lab_alert',
      attachmentUrls: ['https://storage.healthvibe.ai/reports/r1.pdf']
    }
  };

  const result = await emailNotificationHandler(mockJob, () => {});
  assert.strictEqual(result.status, 'sent');
  assert.strictEqual(result.recipient, 'dr.samir@clinic.eg');
  assert.ok(result.messageId.endsWith('@mail.healthvibe.ai'));
  assert.strictEqual(result.attachmentsCount, 1);
});

test('Task Handler: smsNotificationHandler normalizes Egyptian NTRA phone formats and calculates GSM segments', async () => {
  // Number Normalization
  assert.strictEqual(normalizePhoneNumber('01012345678'), '+201012345678');
  assert.strictEqual(normalizePhoneNumber('01198765432'), '+201198765432');
  assert.strictEqual(normalizePhoneNumber('01200001111'), '+201200001111');
  assert.strictEqual(normalizePhoneNumber('01555554444'), '+201555554444');
  assert.strictEqual(normalizePhoneNumber('+201012345678'), '+201012345678');
  assert.strictEqual(normalizePhoneNumber('00201012345678'), '+201012345678');
  assert.strictEqual(normalizePhoneNumber('01912345678'), null, 'Invalid Egyptian operator prefix must fail');
  assert.strictEqual(normalizePhoneNumber('12345'), null, 'Short invalid phone must fail');

  // GSM Segments Calculation
  assert.strictEqual(calculateSegments('Your appointment is confirmed.'), 1);
  assert.strictEqual(calculateSegments('تم تأكيد موعدك بنجاح مع طبيب الصدرية.'), 1); // Short Arabic (< 70 chars)
  const longArabicMsg = 'نود تذكيركم بموعدكم القادم في عيادة الجهاز التنفسي غداً الساعة العاشرة صباحاً مع الدكتور سمير. يرجى إحضار كافة التقارير والفحوصات السابقة والأشعة الصدرية.';
  assert.ok(calculateSegments(longArabicMsg) >= 2, 'Long Arabic text must span multiple segments');

  const mockJob = {
    payload: {
      to: '01012345678',
      message: 'تم اعتماد تقريرك الطبي بنجاح.',
      senderTag: 'HealthVibe'
    }
  };

  const result = await smsNotificationHandler(mockJob, () => {});
  assert.strictEqual(result.status, 'sent');
  assert.strictEqual(result.recipient, '+201012345678');
  assert.strictEqual(result.senderTag, 'HealthVibe');
  assert.ok(result.smsId.startsWith('sms_'));
});

test('Queue Manager Facade: Pre-wires built-in handlers and helper dispatchers', async () => {
  const queue = getQueueInstance();
  assert.ok(queue instanceof AsyncTaskQueue);

  const pdfJob = enqueuePdfReport({
    patientId: 'pat_manager_test',
    doctorId: 'doc_mgr',
    clinicId: 'cairo_clinic',
    reportType: 'clinical_summary',
    diagnosis: 'Asthma Examination'
  });

  assert.ok(pdfJob.jobId);
  assert.strictEqual(pdfJob.status, TASK_STATUS.QUEUED);

  const emailJob = enqueueEmailNotification({
    to: 'test@example.com',
    subject: 'Consultation Complete'
  });
  assert.ok(emailJob.jobId);

  const smsJob = enqueueSmsNotification({
    to: '01012345678',
    message: 'Your report is ready'
  });
  assert.ok(smsJob.jobId);

  await queue.drain(2000);
  assert.strictEqual(queue.getJob(pdfJob.jobId).status, TASK_STATUS.COMPLETED);
  assert.strictEqual(queue.getJob(emailJob.jobId).status, TASK_STATUS.COMPLETED);
  assert.strictEqual(queue.getJob(smsJob.jobId).status, TASK_STATUS.COMPLETED);
});

test('Server API Integration: server.js registers all required /api/tasks/* endpoints', () => {
  const serverPath = path.join(__dirname, '../backend/server.js');
  assert.ok(fs.existsSync(serverPath), 'server.js must exist');

  const content = fs.readFileSync(serverPath, 'utf8');
  assert.ok(content.includes("app.post('/api/tasks/enqueue'"), 'server.js must export POST /api/tasks/enqueue');
  assert.ok(content.includes("app.get('/api/tasks/stats'"), 'server.js must export GET /api/tasks/stats');
  assert.ok(content.includes("app.get('/api/tasks/:jobId'"), 'server.js must export GET /api/tasks/:jobId');
  assert.ok(content.includes("app.delete('/api/tasks/:jobId'"), 'server.js must export DELETE /api/tasks/:jobId');
  assert.ok(content.includes("app.post('/api/tasks/dlq/:jobId/retry'"), 'server.js must export POST /api/tasks/dlq/:jobId/retry');
  assert.ok(content.includes('202'), 'Must return 202 Accepted status on task enqueue');
});

test('Architectural Documentation: ASYNC_TASK_QUEUE_ARCHITECTURE.md is complete', () => {
  const docPath = path.join(__dirname, '../ASYNC_TASK_QUEUE_ARCHITECTURE.md');
  assert.ok(fs.existsSync(docPath), 'ASYNC_TASK_QUEUE_ARCHITECTURE.md must exist');

  const content = fs.readFileSync(docPath, 'utf8');
  assert.ok(content.includes('AsyncTaskQueue'), 'Doc must specify AsyncTaskQueue');
  assert.ok(content.includes('pdf_report'), 'Doc must detail pdf_report');
  assert.ok(content.includes('email_notification'), 'Doc must detail email_notification');
  assert.ok(content.includes('sms_notification'), 'Doc must detail sms_notification');
  assert.ok(content.includes('Dead Letter Queue') || content.includes('DLQ'), 'Doc must detail DLQ mechanics');
  assert.ok(content.includes('CRITICAL') && content.includes('HIGH'), 'Doc must document priority matrix');
  assert.ok(content.includes('Idempotency'), 'Doc must document idempotency guarantees');
  assert.ok(content.includes('151 لسنة 2020'), 'Doc must cite Egyptian Personal Data Protection Law 151/2020');
});

