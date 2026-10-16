/**
 * Health Vibe AI - Asynchronous Task Queue System (AsyncTaskQueue)
 * 
 * Production-grade, high-performance background job queue engine designed for
 * offloading heavy operations (PDF report generation, Email dispatch, SMS delivery)
 * away from physician and patient request threads.
 *
 * Core Capabilities:
 * 1. Priority Queuing: CRITICAL (1), HIGH (2), NORMAL (3), LOW (4)
 * 2. Per-Task-Type Concurrency Management (e.g. CPU-heavy PDF generation vs I/O-bound SMS)
 * 3. Exponential Backoff & Jittered Retries
 * 4. Dead Letter Queue (DLQ) with Inspection & Replay
 * 5. Idempotency & Deduplication Engine
 * 6. Granular Progress Tracking (0-100%) for Real-time Doctor UI Updates
 * 7. Graceful Drain & Shutdown
 */

const EventEmitter = require('events');
const crypto = require('crypto');
const { getTaskSecurityService } = require('./task-security-service');

// Task Prioritization Enums
const TASK_PRIORITY = Object.freeze({
  CRITICAL: 1, // Emergency triage escalation, statutory alerts
  HIGH: 2,     // Doctor signoff, prescription release, urgent SMS
  NORMAL: 3,   // Standard consultation summary PDF, routine email
  LOW: 4       // Bulk analytics export, survey email
});

// Standard Task Types
const TASK_TYPES = Object.freeze({
  PDF_REPORT: 'pdf_report',
  EMAIL_NOTIFICATION: 'email_notification',
  SMS_NOTIFICATION: 'sms_notification'
});

// Task Lifecycle Statuses
const TASK_STATUS = Object.freeze({
  QUEUED: 'queued',
  ACTIVE: 'active',
  COMPLETED: 'completed',
  FAILED: 'failed',
  RETRYING: 'retrying',
  DEAD_LETTER: 'dead_letter',
  CANCELLED: 'cancelled'
});

class AsyncTaskQueue extends EventEmitter {
  /**
   * @param {Object} options
   * @param {Object} [options.concurrency] Max concurrent tasks per task type
   * @param {number} [options.defaultMaxRetries] Default retry limit before DLQ
   * @param {number} [options.baseBackoffMs] Initial backoff delay (ms)
   * @param {number} [options.backoffMultiplier] Exponential multiplier
   * @param {number} [options.idempotencyTtlMs] Deduplication cache TTL (ms)
   * @param {Object} [options.securityService] TaskSecurityService instance
   */
  constructor(options = {}) {
    super();

    this.concurrency = {
      [TASK_TYPES.PDF_REPORT]: 2,
      [TASK_TYPES.EMAIL_NOTIFICATION]: 5,
      [TASK_TYPES.SMS_NOTIFICATION]: 5,
      default: 3,
      ...(options.concurrency || {})
    };

    this.defaultMaxRetries = options.defaultMaxRetries ?? 3;
    this.baseBackoffMs = options.baseBackoffMs ?? 50; // default 50ms for tests/snappy processing
    this.backoffMultiplier = options.backoffMultiplier ?? 2;
    this.idempotencyTtlMs = options.idempotencyTtlMs ?? (10 * 60 * 1000); // 10 minutes

    // Security & Isolation Service
    this.securityService = options.securityService || getTaskSecurityService();

    // Internal In-Memory State Stores
    this.jobs = new Map();              // jobId -> job object
    this.priorityQueues = new Map();    // priority (1..4) -> Array of jobIds
    this.activeWorkers = new Map();     // taskType -> Set of jobIds currently running
    this.handlers = new Map();          // taskType -> async handler function
    this.idempotencyMap = new Map();    // idempotencyKey -> { jobId, expiresAt }
    this.deadLetterQueue = new Map();   // jobId -> job object

    // Telemetry & Metrics Counters
    this.metrics = {
      enqueuedTotal: 0,
      completedTotal: 0,
      failedTotal: 0,
      retriedTotal: 0,
      dlqTotal: 0,
      deduplicatedTotal: 0,
      processingTimesMs: [],
      byType: {
        [TASK_TYPES.PDF_REPORT]: { enqueued: 0, completed: 0, failed: 0 },
        [TASK_TYPES.EMAIL_NOTIFICATION]: { enqueued: 0, completed: 0, failed: 0 },
        [TASK_TYPES.SMS_NOTIFICATION]: { enqueued: 0, completed: 0, failed: 0 }
      }
    };

    this.isDraining = false;
    this.isPaused = false;

    // Initialize Priority Buckets
    for (const p of Object.values(TASK_PRIORITY)) {
      this.priorityQueues.set(p, []);
    }

    // Initialize Active Worker Sets
    for (const type of Object.values(TASK_TYPES)) {
      this.activeWorkers.set(type, new Set());
    }
  }

  /**
   * Register a task handler function for a specific task type.
   * @param {string} taskType
   * @param {Function} handlerFn async function(job, updateProgress)
   */
  registerHandler(taskType, handlerFn) {
    if (typeof handlerFn !== 'function') {
      throw new Error(`Handler for '${taskType}' must be a callable function.`);
    }
    this.handlers.set(taskType, handlerFn);
    if (!this.activeWorkers.has(taskType)) {
      this.activeWorkers.set(taskType, new Set());
    }
    if (!this.metrics.byType[taskType]) {
      this.metrics.byType[taskType] = { enqueued: 0, completed: 0, failed: 0 };
    }
  }

  /**
   * Enqueue a new background task. Non-blocking.
   *
   * @param {Object} params
   * @param {string} params.taskType Type of task (e.g., 'pdf_report')
   * @param {Object} params.payload Arbitrary job payload
   * @param {number} [params.priority=TASK_PRIORITY.NORMAL]
   * @param {string} [params.idempotencyKey] Unique key to prevent duplicates
   * @param {number} [params.maxRetries]
   * @param {string} [params.clinicId] Tenant identifier
   * @param {string} [params.doctorId] Requesting clinician
   * @param {string} [params.patientId] Target patient
   * @returns {Object} Job summary with jobId, status, and queued timestamp
   */
  enqueue({
    taskType,
    payload = {},
    priority = TASK_PRIORITY.NORMAL,
    idempotencyKey = null,
    maxRetries = null,
    clinicId = null,
    doctorId = null,
    patientId = null
  }) {
    if (!taskType) {
      throw new Error('Task enqueue error: taskType is required.');
    }

    // 1. Enforce Tenant Rate Limit (DoS Prevention)
    if (clinicId) {
      this.securityService.checkRateLimit(clinicId);
    }

    // 2. Check Idempotency Deduplication Guard
    if (idempotencyKey) {
      const existing = this.idempotencyMap.get(idempotencyKey);
      if (existing && existing.expiresAt > Date.now()) {
        const existingJob = this.jobs.get(existing.jobId);
        if (existingJob) {
          this.metrics.deduplicatedTotal++;
          this.emit('job:deduplicated', { idempotencyKey, jobId: existingJob.id });
          return {
            jobId: existingJob.id,
            status: existingJob.status,
            deduplicated: true,
            createdAt: existingJob.createdAt,
            estimatedWaitMs: 0
          };
        }
      }
    }

    const jobId = `job_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const sanitizedPriority = [1, 2, 3, 4].includes(priority) ? priority : TASK_PRIORITY.NORMAL;
    const allowedRetries = typeof maxRetries === 'number' ? maxRetries : this.defaultMaxRetries;

    // 3. Encrypt payload with AES-256-GCM
    const encryptedPayload = this.securityService.encryptPayload(payload);

    const job = {
      id: jobId,
      taskType,
      priority: sanitizedPriority,
      payload,
      encryptedPayload,
      signature: null,
      idempotencyKey,
      status: TASK_STATUS.QUEUED,
      progress: 0,
      stepName: 'Enqueued in Task Queue',
      attempts: 0,
      maxRetries: allowedRetries,
      clinicId,
      doctorId,
      patientId,
      createdAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
      failedAt: null,
      error: null,
      result: null,
      durationMs: null
    };

    // 4. Generate HMAC-SHA256 Anti-Tamper Envelope Signature
    job.signature = this.securityService.generateTaskSignature(job);

    this.jobs.set(jobId, job);

    // Place into priority queue
    const queueBucket = this.priorityQueues.get(sanitizedPriority);
    queueBucket.push(jobId);

    // Record idempotency
    if (idempotencyKey) {
      this.idempotencyMap.set(idempotencyKey, {
        jobId,
        expiresAt: Date.now() + this.idempotencyTtlMs
      });
    }

    // Update metrics
    this.metrics.enqueuedTotal++;
    if (this.metrics.byType[taskType]) {
      this.metrics.byType[taskType].enqueued++;
    }


    this.emit('job:queued', {
      jobId,
      taskType,
      priority: sanitizedPriority,
      idempotencyKey
    });

    // Asynchronously trigger dispatcher on next tick (zero blocking for caller)
    setImmediate(() => this._processNext());

    return {
      jobId,
      status: TASK_STATUS.QUEUED,
      taskType,
      priority: sanitizedPriority,
      createdAt: job.createdAt,
      estimatedWaitMs: this._estimateWaitMs(sanitizedPriority)
    };
  }

  /**
   * Internal dispatcher: checks available slots across priorities and triggers execution.
   */
  _processNext() {
    if (this.isPaused) return;

    // Iterate through priority buckets from highest priority (1) to lowest (4)
    for (let p = TASK_PRIORITY.CRITICAL; p <= TASK_PRIORITY.LOW; p++) {
      const queue = this.priorityQueues.get(p) || [];
      if (queue.length === 0) continue;

      for (let i = 0; i < queue.length; i++) {
        const jobId = queue[i];
        const job = this.jobs.get(jobId);

        if (!job || job.status !== TASK_STATUS.QUEUED) {
          queue.splice(i, 1);
          i--;
          continue;
        }

        // Check concurrency quota for this task type
        const activeSet = this.activeWorkers.get(job.taskType) || new Set();
        const maxConcurrent = this.concurrency[job.taskType] || this.concurrency.default;

        if (activeSet.size < maxConcurrent) {
          // Dequeue from priority bucket and run
          queue.splice(i, 1);
          i--;
          this._executeJob(job);
        }
      }
    }
  }

  /**
   * Execute an individual job using its registered handler.
   * @param {Object} job
   */
  async _executeJob(job) {
    // 1. Verify HMAC-SHA256 Anti-Tamper Signature
    if (job.signature) {
      const isValid = this.securityService.verifyTaskSignature(job, job.signature);
      if (!isValid) {
        job.attempts = job.maxRetries; // Security violation: never retry poisoned payload
        this.emit('security:tamper_detected', { jobId: job.id, clinicId: job.clinicId });
        this._handleJobFailure(job, new Error('TASK_INTEGRITY_COMPROMISED: HMAC-SHA256 signature verification failed. Potential payload poisoning.'));
        return;
      }
    }

    // 2. Decrypt Payload if encrypted
    if (job.encryptedPayload) {
      try {
        job.payload = this.securityService.decryptPayload(job.encryptedPayload);
      } catch (decErr) {
        job.attempts = job.maxRetries; // Security violation: never retry poisoned payload
        this.emit('security:tamper_detected', { jobId: job.id, clinicId: job.clinicId, error: decErr.message });
        this._handleJobFailure(job, decErr);
        return;
      }
    }

    const handler = this.handlers.get(job.taskType);
    if (!handler) {
      this._handleJobFailure(job, new Error(`No registered handler found for task type: ${job.taskType}`));
      return;
    }

    const activeSet = this.activeWorkers.get(job.taskType);
    activeSet.add(job.id);

    job.status = TASK_STATUS.ACTIVE;
    job.startedAt = new Date().toISOString();
    job.attempts++;
    job.progress = 5;
    job.stepName = 'Worker allocated, beginning processing';

    this.emit('job:active', { jobId: job.id, taskType: job.taskType, attempt: job.attempts });

    const startTime = Date.now();

    // Progress update helper passed to the handler
    const updateProgress = (percentage, stepDescription = '') => {
      const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
      job.progress = clamped;
      if (stepDescription) job.stepName = stepDescription;
      this.emit('job:progress', {
        jobId: job.id,
        progress: clamped,
        stepName: job.stepName
      });
    };

    try {
      const result = await handler(job, updateProgress);

      // Successfully Completed
      const durationMs = Date.now() - startTime;
      job.status = TASK_STATUS.COMPLETED;
      job.progress = 100;
      job.stepName = 'Task successfully finished';
      job.completedAt = new Date().toISOString();
      job.durationMs = durationMs;
      job.result = result;

      activeSet.delete(job.id);

      // Record Metrics
      this.metrics.completedTotal++;
      if (this.metrics.byType[job.taskType]) {
        this.metrics.byType[job.taskType].completed++;
      }
      this.metrics.processingTimesMs.push(durationMs);
      if (this.metrics.processingTimesMs.length > 500) {
        this.metrics.processingTimesMs.shift();
      }

      this.emit('job:completed', {
        jobId: job.id,
        taskType: job.taskType,
        durationMs,
        result
      });
    } catch (err) {
      activeSet.delete(job.id);
      this._handleJobFailure(job, err);
    } finally {
      // Free slot: trigger next job
      setImmediate(() => this._processNext());
    }
  }

  /**
   * Handle failure: either schedule retry with exponential backoff or route to Dead Letter Queue (DLQ).
   * @param {Object} job
   * @param {Error} error
   */
  _handleJobFailure(job, error) {
    const errorDetails = {
      message: error?.message || 'Unknown task execution error',
      stack: error?.stack,
      failedAt: new Date().toISOString()
    };

    job.error = errorDetails;

    if (job.attempts < job.maxRetries) {
      // Schedule Retry with Exponential Backoff + Jitter
      job.status = TASK_STATUS.RETRYING;
      this.metrics.retriedTotal++;

      const jitter = Math.floor(Math.random() * 20); // 0-20ms random jitter
      const delayMs = Math.round(this.baseBackoffMs * Math.pow(this.backoffMultiplier, job.attempts - 1)) + jitter;

      job.stepName = `Retrying (Attempt ${job.attempts}/${job.maxRetries}) in ${delayMs}ms`;

      this.emit('job:retrying', {
        jobId: job.id,
        attempt: job.attempts,
        maxRetries: job.maxRetries,
        delayMs,
        error: errorDetails.message
      });

      setTimeout(() => {
        if (job.status === TASK_STATUS.RETRYING) {
          job.status = TASK_STATUS.QUEUED;
          const queueBucket = this.priorityQueues.get(job.priority);
          // Re-insert at front of priority bucket for fairness
          queueBucket.unshift(job.id);
          this._processNext();
        }
      }, delayMs);
    } else {
      // Route to Dead Letter Queue (DLQ)
      job.status = TASK_STATUS.DEAD_LETTER;
      job.failedAt = new Date().toISOString();
      job.stepName = `Failed after ${job.attempts} attempts. Routed to Dead Letter Queue.`;

      this.deadLetterQueue.set(job.id, job);

      this.metrics.failedTotal++;
      this.metrics.dlqTotal++;
      if (this.metrics.byType[job.taskType]) {
        this.metrics.byType[job.taskType].failed++;
      }

      this.emit('job:failed', {
        jobId: job.id,
        taskType: job.taskType,
        attempts: job.attempts,
        error: errorDetails.message
      });

      this.emit('job:dlq', {
        jobId: job.id,
        taskType: job.taskType,
        error: errorDetails.message,
        payload: job.payload
      });
    }
  }

  /**
   * Replay a job from the Dead Letter Queue.
   * @param {string} jobId
   * @returns {boolean}
   */
  retryDlqJob(jobId) {
    const job = this.deadLetterQueue.get(jobId);
    if (!job) return false;

    this.deadLetterQueue.delete(jobId);
    job.status = TASK_STATUS.QUEUED;
    job.attempts = 0;
    job.error = null;
    job.progress = 0;
    job.stepName = 'Replayed from Dead Letter Queue';

    const queueBucket = this.priorityQueues.get(job.priority);
    queueBucket.push(job.id);

    this.emit('job:dlq_replayed', { jobId: job.id });
    setImmediate(() => this._processNext());
    return true;
  }

  /**
   * Purge all items in the Dead Letter Queue.
   * @returns {number} Count of purged items
   */
  purgeDlq() {
    const count = this.deadLetterQueue.size;
    this.deadLetterQueue.clear();
    return count;
  }

  /**
   * Get public job status and progress.
   * @param {string} jobId
   * @returns {Object|null}
   */
  /**
   * Get public job status and progress, enforcing tenant boundaries and PHI redaction.
   * @param {string} jobId
   * @param {Object} [accessContext] Optional tenant context { userClinicId, userRole, userId }
   * @returns {Object|null}
   */
  getJob(jobId, accessContext = null) {
    const job = this.jobs.get(jobId);
    if (!job) return null;

    if (accessContext) {
      this.securityService.enforceTenantBoundary({
        task: job,
        userClinicId: accessContext.userClinicId || accessContext.clinicId,
        userRole: accessContext.userRole || accessContext.role,
        userId: accessContext.userId || accessContext.doctorId
      });
    }

    return {
      id: job.id,
      taskType: job.taskType,
      priority: job.priority,
      clinicId: job.clinicId,
      status: job.status,
      progress: job.progress,
      stepName: job.stepName,
      attempts: job.attempts,
      maxRetries: job.maxRetries,
      createdAt: job.createdAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
      durationMs: job.durationMs,
      result: job.result,
      error: job.error ? { message: this.securityService.sanitizeForAudit(job.error.message), failedAt: job.error.failedAt } : null
    };
  }

  /**
   * Cancel a pending job before it starts processing.
   * @param {string} jobId
   * @returns {boolean}
   */
  cancelJob(jobId) {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== TASK_STATUS.QUEUED) return false;

    job.status = TASK_STATUS.CANCELLED;
    job.stepName = 'Cancelled by user/system prior to execution';

    // Remove from priority queue
    const queue = this.priorityQueues.get(job.priority) || [];
    const idx = queue.indexOf(jobId);
    if (idx !== -1) queue.splice(idx, 1);

    this.emit('job:cancelled', { jobId });
    return true;
  }

  /**
   * Get queue health, active workers, and processing statistics.
   * @returns {Object}
   */
  getStats() {
    let queuedCount = 0;
    for (const queue of this.priorityQueues.values()) {
      queuedCount += queue.length;
    }

    let activeCount = 0;
    const activeByType = {};
    for (const [type, activeSet] of this.activeWorkers.entries()) {
      activeByType[type] = activeSet.size;
      activeCount += activeSet.size;
    }

    const times = this.metrics.processingTimesMs;
    const avgDurationMs = times.length > 0
      ? Math.round(times.reduce((a, b) => a + b, 0) / times.length)
      : 0;

    return {
      status: this.isPaused ? 'paused' : 'running',
      queuedCount,
      activeCount,
      completedTotal: this.metrics.completedTotal,
      failedTotal: this.metrics.failedTotal,
      retriedTotal: this.metrics.retriedTotal,
      dlqCount: this.deadLetterQueue.size,
      deduplicatedTotal: this.metrics.deduplicatedTotal,
      avgDurationMs,
      concurrency: this.concurrency,
      activeByType,
      byType: this.metrics.byType,
      security: this.securityService.getSecurityMetrics()
    };
  }

  /**
   * Rough estimate of wait time based on priority and queue length.
   * @param {number} priority
   * @returns {number} Estimated wait ms
   */
  _estimateWaitMs(priority) {
    let precedingJobs = 0;
    for (let p = TASK_PRIORITY.CRITICAL; p <= priority; p++) {
      precedingJobs += (this.priorityQueues.get(p) || []).length;
    }
    const avgMs = this.metrics.processingTimesMs.length > 0
      ? Math.round(this.metrics.processingTimesMs.reduce((a, b) => a + b, 0) / this.metrics.processingTimesMs.length)
      : 200;
    return Math.max(50, Math.round((precedingJobs * avgMs) / 3));
  }

  /**
   * Graceful drain: wait for all queued, active, and retrying jobs to complete.
   * @param {number} timeoutMs
   * @returns {Promise<boolean>}
   */
  async drain(timeoutMs = 5000) {
    this.isDraining = true;
    const start = Date.now();

    // Allow setImmediate or any pending ticks to begin processing
    await new Promise(r => setImmediate(r));

    while (Date.now() - start < timeoutMs) {
      let activeTotal = 0;
      for (const set of this.activeWorkers.values()) {
        activeTotal += set.size;
      }

      let queuedTotal = 0;
      for (const q of this.priorityQueues.values()) {
        queuedTotal += q.length;
      }

      let retryingTotal = 0;
      for (const job of this.jobs.values()) {
        if (job.status === TASK_STATUS.RETRYING) {
          retryingTotal++;
        }
      }

      if (activeTotal === 0 && queuedTotal === 0 && retryingTotal === 0) {
        return true;
      }
      await new Promise(r => setTimeout(r, 20));
    }
    return false;
  }
}

module.exports = {
  AsyncTaskQueue,
  TASK_PRIORITY,
  TASK_TYPES,
  TASK_STATUS
};
