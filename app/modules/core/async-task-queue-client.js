/**
 * Health Vibe AI - Asynchronous Task Queue Client SDK
 * 
 * Provides browser-authoritative and Node-compatible controller for:
 * 1. Immediate non-blocking background task dispatch (PDF generation, email, SMS).
 * 2. Automated background status polling with progressive 0-100% telemetry.
 * 3. Localized Arabic error normalization with recovery actions.
 * 4. Task cancellation and Dead Letter Queue (DLQ) administrative replay.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AsyncTaskQueueClient = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  const TASK_CLIENT_STAGES = Object.freeze({
    IDLE: 'idle',
    SUBMITTING: 'submitting',
    QUEUED: 'queued',
    PROCESSING: 'processing',
    POLLING: 'polling',
    COMPLETED: 'completed',
    FAILED: 'failed',
    CANCELLED: 'cancelled'
  });

  const TASK_ERROR_MESSAGES_AR = Object.freeze({
    RATE_LIMIT_EXCEEDED: 'تجاوزت العيادة الحد الأقصى للمهام المسموحة بالدقيقة. يرجى الانتظار قليلاً لتفادي حظر الطلبات.',
    CROSS_TENANT_ACCESS_FORBIDDEN: 'محاولة وصول محظورة عبر حدود العيادات: لا يحق لك الاطلاع على مهام عيادة أخرى وفق القانون 151 لسنة 2020.',
    TASK_NOT_FOUND: 'المهمة الطبية غير موجودة أو انتهت مهلة حفظها المؤقتة.',
    TASK_INTEGRITY_COMPROMISED: 'تحذير أمني: تم رصد عدم تطابق في التوقيع الرقمي للمهمة، وتم إحباط المعالجة لحماية البيانات.',
    ADMIN_PRIVILEGE_REQUIRED: 'إعادة تشغيل المهام من طابور المهام الميتة (DLQ) يتطلب صلاحيات إدارية معتمدة.',
    CANNOT_CANCEL_TASK: 'تعذر إلغاء المهمة: قد تكون قيد المعالجة حالياً أو اكتملت بالفعل.',
    NETWORK_ERROR: 'تعذر الاتصال بالخادم، يرجى التحقق من اتصال الشبكة وإعادة المحاولة.',
    GENERIC_ERROR: 'حدث خطأ غير متوقع أثناء معالجة المهمة السريرية في الخلفية.'
  });

  class AsyncTaskQueueClient {
    /**
     * @param {Object} options
     * @param {string} [options.baseUrl]
     * @param {Function} [options.authTokenResolver]
     * @param {string} [options.clinicId]
     * @param {string} [options.userRole]
     * @param {Function} [options.onStageChange]
     */
    constructor(options = {}) {
      this.baseUrl = (options.baseUrl || '').replace(/\/$/, '');
      this.authTokenResolver = options.authTokenResolver || null;
      this.clinicId = options.clinicId || 'default_clinic';
      this.userRole = options.userRole || 'doctor';
      this.userId = options.userId || null;
      this.activeStage = TASK_CLIENT_STAGES.IDLE;
      this.onStageChange = options.onStageChange || null;
      this.currentPollTimer = null;
    }

    setStage(stage, details = {}) {
      this.activeStage = stage;
      if (typeof this.onStageChange === 'function') {
        this.onStageChange(stage, details);
      }
    }

    async getHeaders() {
      const headers = {
        'Content-Type': 'application/json',
        'x-clinic-id': this.clinicId,
        'x-user-role': this.userRole
      };
      if (this.userId) {
        headers['x-user-id'] = this.userId;
      }
      if (typeof this.authTokenResolver === 'function') {
        const token = await this.authTokenResolver();
        if (token) headers['Authorization'] = `Bearer ${token}`;
      }
      return headers;
    }

    /**
     * Enqueue a new background task.
     * Non-blocking: returns 202 Accepted immediately.
     */
    async enqueueTask({
      taskType,
      payload = {},
      priority = 2,
      idempotencyKey = null,
      patientId = null,
      doctorId = null,
      autoPoll = true,
      onProgress = null
    }) {
      this.setStage(TASK_CLIENT_STAGES.SUBMITTING, { taskType });
      const headers = await this.getHeaders();

      let res;
      try {
        res = await fetch(`${this.baseUrl}/api/tasks/enqueue`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            taskType,
            payload,
            priority,
            idempotencyKey,
            clinicId: this.clinicId,
            doctorId: doctorId || this.userId,
            patientId
          })
        });
      } catch (networkErr) {
        this.setStage(TASK_CLIENT_STAGES.FAILED, { error: 'NETWORK_ERROR' });
        throw this.normalizeError(0, { error: 'NETWORK_ERROR', message: networkErr.message });
      }

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        this.setStage(TASK_CLIENT_STAGES.FAILED, { error: data.error, message: data.message });
        throw this.normalizeError(res.status, data);
      }

      this.setStage(TASK_CLIENT_STAGES.QUEUED, { jobId: data.jobId, waitMs: data.estimatedWaitMs });

      if (autoPoll && data.jobId) {
        return this.pollTaskStatus(data.jobId, onProgress);
      }

      return data;
    }

    /**
     * Poll real-time progress and final result of a task.
     */
    async pollTaskStatus(jobId, onProgress = null, pollIntervalMs = 200, maxAttempts = 60) {
      this.setStage(TASK_CLIENT_STAGES.POLLING, { jobId });
      const headers = await this.getHeaders();

      let attempts = 0;

      return new Promise((resolve, reject) => {
        const poll = async () => {
          attempts++;
          try {
            const res = await fetch(`${this.baseUrl}/api/tasks/${jobId}`, {
              method: 'GET',
              headers
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
              this.setStage(TASK_CLIENT_STAGES.FAILED, { error: data.error });
              return reject(this.normalizeError(res.status, data));
            }

            const job = data.job;

            // Trigger progress callback
            if (typeof onProgress === 'function') {
              onProgress({
                jobId: job.id,
                progress: job.progress,
                stepName: job.stepName,
                status: job.status,
                attempts: job.attempts,
                result: job.result,
                error: job.error
              });
            }

            if (job.status === 'completed') {
              this.setStage(TASK_CLIENT_STAGES.COMPLETED, { jobId, result: job.result });
              return resolve(job);
            }

            if (job.status === 'failed' || job.status === 'dead_letter') {
              this.setStage(TASK_CLIENT_STAGES.FAILED, { jobId, error: job.error });
              const err = this.normalizeError(500, { error: 'TASK_EXECUTION_FAILED', message: job.error?.message });
              err.job = job;
              return reject(err);
            }

            if (job.status === 'cancelled') {
              this.setStage(TASK_CLIENT_STAGES.CANCELLED, { jobId });
              const err = this.normalizeError(400, { error: 'TASK_CANCELLED', message: 'تم إلغاء المهمة.' });
              return reject(err);
            }

            // Continue polling if within limit
            if (attempts < maxAttempts) {
              this.setStage(TASK_CLIENT_STAGES.PROCESSING, { jobId, progress: job.progress, step: job.stepName });
              this.currentPollTimer = setTimeout(poll, pollIntervalMs);
            } else {
              this.setStage(TASK_CLIENT_STAGES.FAILED, { jobId, error: 'POLL_TIMEOUT' });
              return reject(new Error('انتهت مهلة استطلاع حالة المهمة دون الحصول على النتيجة النهائية.'));
            }
          } catch (pollErr) {
            this.setStage(TASK_CLIENT_STAGES.FAILED, { error: pollErr.message });
            return reject(pollErr);
          }
        };

        poll();
      });
    }

    /**
     * Cancel a queued task prior to worker pickup.
     */
    async cancelTask(jobId) {
      if (this.currentPollTimer) {
        clearTimeout(this.currentPollTimer);
        this.currentPollTimer = null;
      }

      const headers = await this.getHeaders();
      const res = await fetch(`${this.baseUrl}/api/tasks/${jobId}`, {
        method: 'DELETE',
        headers
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw this.normalizeError(res.status, data);
      }

      this.setStage(TASK_CLIENT_STAGES.CANCELLED, { jobId });
      return data;
    }

    /**
     * Get queue telemetry and active workers.
     */
    async getQueueStats() {
      const headers = await this.getHeaders();
      const res = await fetch(`${this.baseUrl}/api/tasks/stats`, {
        method: 'GET',
        headers
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw this.normalizeError(res.status, data);
      }
      return data;
    }

    /**
     * Replay a Dead Letter Queue (DLQ) task (Admin only).
     */
    async retryDlqTask(jobId) {
      const headers = await this.getHeaders();
      const res = await fetch(`${this.baseUrl}/api/tasks/dlq/${jobId}/retry`, {
        method: 'POST',
        headers
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw this.normalizeError(res.status, data);
      }
      return data;
    }

    /**
     * Translates API status and error payloads to localized Arabic messages.
     */
    normalizeError(status, errData = {}) {
      const errorCode = errData.error || '';
      let messageAr = TASK_ERROR_MESSAGES_AR[errorCode] || errData.message;

      if (!messageAr) {
        if (status === 429) messageAr = TASK_ERROR_MESSAGES_AR.RATE_LIMIT_EXCEEDED;
        else if (status === 403) messageAr = TASK_ERROR_MESSAGES_AR.CROSS_TENANT_ACCESS_FORBIDDEN;
        else if (status === 404) messageAr = TASK_ERROR_MESSAGES_AR.TASK_NOT_FOUND;
        else messageAr = TASK_ERROR_MESSAGES_AR.GENERIC_ERROR;
      }

      const error = new Error(messageAr);
      error.status = status;
      error.code = errorCode;
      error.details = errData;
      error.retryAfterSeconds = errData.retryAfterSeconds;
      return error;
    }
  }

  return {
    AsyncTaskQueueClient,
    TASK_CLIENT_STAGES,
    TASK_ERROR_MESSAGES_AR
  };
});
