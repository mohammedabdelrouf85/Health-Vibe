/**
 * Health Vibe AI - Central Queue Manager
 * 
 * Provides an enterprise facade for background asynchronous job execution,
 * pre-wiring standard handlers (PDF, Email, SMS) with clinical defaults.
 */

const { AsyncTaskQueue, TASK_PRIORITY, TASK_TYPES, TASK_STATUS } = require('./async-task-queue');
const { pdfReportHandler } = require('./handlers/pdf-report-handler');
const { emailNotificationHandler } = require('./handlers/email-notification-handler');
const { smsNotificationHandler } = require('./handlers/sms-notification-handler');
const { getQueueTelemetryInstance } = require('./queue-telemetry-service');

// Global Singleton Instance
let defaultQueueInstance = null;

function getQueueInstance(options = {}) {
  if (!defaultQueueInstance) {
    defaultQueueInstance = new AsyncTaskQueue(options);
    const telemetry = getQueueTelemetryInstance();
    
    // Register built-in medical handlers
    defaultQueueInstance.registerHandler(TASK_TYPES.PDF_REPORT, pdfReportHandler);
    defaultQueueInstance.registerHandler(TASK_TYPES.EMAIL_NOTIFICATION, emailNotificationHandler);
    defaultQueueInstance.registerHandler(TASK_TYPES.SMS_NOTIFICATION, smsNotificationHandler);

    // Wire live queue telemetry
    defaultQueueInstance.on('job:queued', (evt) => {
      telemetry.recordEnqueue({
        taskType: evt.taskType,
        priority: evt.priority,
        clinicId: evt.clinicId,
        handoffLatencyMs: evt.handoffLatencyMs || 1.2
      });
    });

    defaultQueueInstance.on('job:active', (evt) => {
      const activeWorkers = defaultQueueInstance.activeWorkers.get(evt.taskType);
      telemetry.recordWorkerActive(evt.taskType, activeWorkers ? activeWorkers.size : 1);
    });

    defaultQueueInstance.on('job:completed', (evt) => {
      telemetry.recordCompletion({
        taskType: evt.taskType,
        durationMs: evt.durationMs
      });
    });

    defaultQueueInstance.on('job:retrying', (evt) => {
      telemetry.recordFailure({
        taskType: evt.taskType,
        isRetrying: true
      });
    });

    defaultQueueInstance.on('job:dlq', (evt) => {
      telemetry.recordFailure({
        taskType: evt.taskType,
        isDlq: true
      });
    });

    defaultQueueInstance.on('security:tamper_detected', () => {
      telemetry.recordSecurityViolation('tamper');
    });
  }
  return defaultQueueInstance;
}

/**
 * Enqueue a PDF Report Generation Job
 */
function enqueuePdfReport({
  patientId,
  doctorId,
  clinicId,
  reportType = 'clinical_summary',
  diagnosis = '',
  priority = TASK_PRIORITY.HIGH,
  idempotencyKey = null
}) {
  const queue = getQueueInstance();
  return queue.enqueue({
    taskType: TASK_TYPES.PDF_REPORT,
    payload: { patientId, doctorId, clinicId, reportType, diagnosis },
    priority,
    idempotencyKey: idempotencyKey || (patientId && reportType ? `pdf_${patientId}_${reportType}` : null),
    patientId,
    doctorId,
    clinicId
  });
}

/**
 * Enqueue an Email Notification Job
 */
function enqueueEmailNotification({
  to,
  subject,
  templateId = 'clinical_update',
  templateData = {},
  attachmentUrls = [],
  priority = TASK_PRIORITY.NORMAL,
  idempotencyKey = null,
  clinicId = null
}) {
  const queue = getQueueInstance();
  return queue.enqueue({
    taskType: TASK_TYPES.EMAIL_NOTIFICATION,
    payload: { to, subject, templateId, templateData, attachmentUrls },
    priority,
    idempotencyKey,
    clinicId
  });
}

/**
 * Enqueue an SMS Notification Job
 */
function enqueueSmsNotification({
  to,
  message,
  senderTag = 'HealthVibe',
  priority = TASK_PRIORITY.HIGH,
  idempotencyKey = null,
  clinicId = null
}) {
  const queue = getQueueInstance();
  return queue.enqueue({
    taskType: TASK_TYPES.SMS_NOTIFICATION,
    payload: { to, message, senderTag },
    priority,
    idempotencyKey,
    clinicId
  });
}

module.exports = {
  getQueueInstance,
  getQueueTelemetryInstance,
  enqueuePdfReport,
  enqueueEmailNotification,
  enqueueSmsNotification,
  TASK_PRIORITY,
  TASK_TYPES,
  TASK_STATUS
};
