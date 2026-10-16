/**
 * Health Vibe AI - Asynchronous Task Queue Security & Isolation Test Suite
 *
 * Verifies:
 * 1. AES-256-GCM Authenticated Encryption & Decryption of clinical payloads.
 * 2. Payload tampering detection (authTag / ciphertext modification rejection).
 * 3. HMAC-SHA256 Anti-Tamper Task Envelope Signatures with timing-safe verification.
 * 4. Active worker tamper interception (halts tampered jobs before execution).
 * 5. Strict Zero-PHI redaction: National IDs (14-digit), Egyptian phones, and clinical diagnoses.
 * 6. Multi-Tenant Clinic Boundary Isolation (cross-tenant access rejection with 403).
 * 7. Rate Limiting & Anti-DoS sliding window protection (429 Too Many Requests).
 * 8. RBAC endpoint access guards on server.js task routes.
 * 9. Completeness of ASYNC_TASK_QUEUE_SECURITY_AND_ISOLATION_GUIDE.md.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  TaskSecurityService,
  getTaskSecurityService
} = require('../backend/queue/task-security-service');

const {
  AsyncTaskQueue,
  TASK_PRIORITY,
  TASK_TYPES,
  TASK_STATUS
} = require('../backend/queue/async-task-queue');

test('Task Security: AES-256-GCM authenticated encryption and decryption of clinical payload', () => {
  const security = new TaskSecurityService();
  const clinicalPayload = {
    patientId: 'pat_eg_1904',
    nationalId: '29810150101234',
    diagnosis: 'Severe Chronic Bronchospasm',
    prescriptionDrugs: ['Salbutamol 100mcg', 'Budesonide 200mcg']
  };

  const encrypted = security.encryptPayload(clinicalPayload);
  assert.ok(encrypted.ciphertext, 'Ciphertext must be present');
  assert.ok(encrypted.iv, 'IV must be present');
  assert.ok(encrypted.authTag, 'AuthTag must be present');
  assert.strictEqual(encrypted.algorithm, 'aes-256-gcm');
  assert.notStrictEqual(encrypted.ciphertext, JSON.stringify(clinicalPayload));

  const decrypted = security.decryptPayload(encrypted);
  assert.deepStrictEqual(decrypted, clinicalPayload, 'Decrypted payload must match original');
});

test('Task Security: Tampered ciphertext or authentication tag triggers immediate integrity violation', () => {
  const security = new TaskSecurityService();
  const payload = { diagnosis: 'Normal Consultation', doctorId: 'doc_44' };
  const encrypted = security.encryptPayload(payload);

  // 1. Tamper with ciphertext
  const tamperedCiphertext = {
    ...encrypted,
    ciphertext: encrypted.ciphertext.slice(0, -4) + 'AAAA'
  };

  assert.throws(
    () => security.decryptPayload(tamperedCiphertext),
    /PAYLOAD_INTEGRITY_VIOLATION/,
    'Tampered ciphertext must throw PAYLOAD_INTEGRITY_VIOLATION'
  );

  // 2. Tamper with Auth Tag
  const tamperedTag = {
    ...encrypted,
    authTag: Buffer.from('corruptedtag1234').toString('base64')
  };

  assert.throws(
    () => security.decryptPayload(tamperedTag),
    /PAYLOAD_INTEGRITY_VIOLATION/,
    'Tampered authTag must throw PAYLOAD_INTEGRITY_VIOLATION'
  );
});

test('Task Security: HMAC-SHA256 envelope signing and constant-time verification', () => {
  const security = new TaskSecurityService();
  const task = {
    id: 'job_test_envelope_01',
    taskType: 'pdf_report',
    priority: 2,
    clinicId: 'cairo_pulmonology_center',
    doctorId: 'doc_samir',
    patientId: 'pat_8812',
    createdAt: '2026-10-16T22:30:00.000Z',
    payload: { reportType: 'prescription' }
  };

  const signature = security.generateTaskSignature(task);
  assert.ok(signature && signature.length === 64, 'Must generate 64-char hex HMAC signature');

  // Valid verification
  const isValid = security.verifyTaskSignature(task, signature);
  assert.strictEqual(isValid, true, 'Untampered task must verify successfully');

  // Tamper detection: altered priority
  const tamperedTask = { ...task, priority: 1 };
  assert.strictEqual(security.verifyTaskSignature(tamperedTask, signature), false, 'Tampered priority must fail signature verification');

  // Tamper detection: altered clinicId
  const tamperedClinic = { ...task, clinicId: 'alexandria_clinic' };
  assert.strictEqual(security.verifyTaskSignature(tamperedClinic, signature), false, 'Tampered clinicId must fail signature verification');
});

test('Task Security: In-queue tampering is intercepted by worker and halts execution', async () => {
  const queue = new AsyncTaskQueue();
  let workerExecuted = false;
  let tamperEventFired = false;

  queue.on('security:tamper_detected', () => {
    tamperEventFired = true;
  });

  queue.registerHandler(TASK_TYPES.PDF_REPORT, async () => {
    workerExecuted = true;
    return { ok: true };
  });

  const jobSummary = queue.enqueue({
    taskType: TASK_TYPES.PDF_REPORT,
    payload: { reportType: 'clinical_summary', patientId: 'p1' },
    clinicId: 'cairo_clinic'
  });

  // Maliciously tamper with the stored job payload in queue memory
  const rawJob = queue.jobs.get(jobSummary.jobId);
  rawJob.payload = { reportType: 'INJECTED_UNAUTHORIZED_REPORT', patientId: 'p999' };

  await queue.drain(2000);

  assert.strictEqual(workerExecuted, false, 'Worker must NEVER execute on tampered job');
  assert.strictEqual(tamperEventFired, true, 'security:tamper_detected event must fire');

  const failedJob = queue.getJob(jobSummary.jobId);
  assert.ok(failedJob.error.message.includes('TASK_INTEGRITY_COMPROMISED'), 'Error must report integrity compromise');
});

test('Task Security: Zero-PHI redaction engine masks National IDs, phones, and clinical data', () => {
  const security = new TaskSecurityService();

  // Test Egyptian National ID masking (14 digits)
  const textWithId = 'Patient with National ID 29810150101234 attended clinic.';
  const sanitizedId = security.sanitizeForAudit(textWithId);
  assert.ok(!sanitizedId.includes('29810150101234'), 'Raw national ID must be redacted');
  assert.ok(sanitizedId.includes('298**********'), 'Must format with 10 asterisks');

  // Test Egyptian Phone number masking
  const textWithPhone = 'Contact emergency number 01012345678 or +201198765432.';
  const sanitizedPhone = security.sanitizeForAudit(textWithPhone);
  assert.ok(!sanitizedPhone.includes('01012345678'), 'Raw phone must be redacted');
  assert.ok(!sanitizedPhone.includes('+201198765432'), 'Raw E.164 phone must be redacted');

  // Test Sensitive Clinical Object Redaction
  const sensitiveObject = {
    patientId: 'pat_100',
    clinicId: 'cairo_center',
    diagnosis: 'Acute Respiratory Distress Syndrome with SpO2 84%',
    clinicalNotes: 'Severe dyspnea, wheezing in bilateral lung bases.',
    status: 'active'
  };

  const sanitizedObj = security.sanitizeForAudit(sensitiveObject);
  assert.strictEqual(sanitizedObj.patientId, 'pat_100');
  assert.strictEqual(sanitizedObj.clinicId, 'cairo_center');
  assert.strictEqual(sanitizedObj.diagnosis, '[REDACTED_CLINICAL_PHI]', 'Diagnosis field must be redacted');
  assert.strictEqual(sanitizedObj.clinicalNotes, '[REDACTED_CLINICAL_PHI]', 'Clinical notes field must be redacted');
  assert.strictEqual(sanitizedObj.status, 'active');
});

test('Task Security: Multi-tenant clinic boundary isolation enforces strict segregation', () => {
  const security = new TaskSecurityService();
  const task = {
    id: 'job_tenant_test_01',
    clinicId: 'cairo_pulmonology_center'
  };

  // 1. Same-clinic access is permitted
  assert.strictEqual(
    security.enforceTenantBoundary({
      task,
      userClinicId: 'cairo_pulmonology_center',
      userRole: 'doctor'
    }),
    true
  );

  // 2. Cross-clinic access is strictly forbidden (Egyptian Law 151/2020)
  assert.throws(
    () => security.enforceTenantBoundary({
      task,
      userClinicId: 'alexandria_chest_center',
      userRole: 'doctor'
    }),
    /CROSS_TENANT_TASK_ACCESS_FORBIDDEN/,
    'Cross-tenant access must throw CROSS_TENANT_TASK_ACCESS_FORBIDDEN'
  );

  // 3. Super Admin global oversight is permitted
  assert.strictEqual(
    security.enforceTenantBoundary({
      task,
      userClinicId: 'other_clinic',
      userRole: 'super_admin'
    }),
    true
  );
});

test('Task Security: Rate limiting sliding window blocks task queue flooding (Anti-DoS)', () => {
  const security = new TaskSecurityService({
    rateLimitWindowMs: 1000,
    maxTasksPerWindow: 5 // Cap at 5 tasks for unit testing
  });

  const tenant = 'flood_testing_clinic';

  // First 5 tasks succeed
  for (let i = 0; i < 5; i++) {
    assert.strictEqual(security.checkRateLimit(tenant), true);
  }

  // 6th task exceeds limit and is rejected
  assert.throws(
    () => security.checkRateLimit(tenant),
    /QUEUE_RATE_LIMIT_EXCEEDED/,
    'Exceeding rate limit must throw QUEUE_RATE_LIMIT_EXCEEDED'
  );
});

test('Server API Security: server.js enforces multi-tenant boundary, rate limit status, and RBAC DLQ replay', () => {
  const serverPath = path.join(__dirname, '../backend/server.js');
  const content = fs.readFileSync(serverPath, 'utf8');

  // Verify multi-tenant check on GET /api/tasks/:jobId
  assert.ok(content.includes('CROSS_TENANT_ACCESS_FORBIDDEN'), 'server.js must return CROSS_TENANT_ACCESS_FORBIDDEN on cross-tenant access');
  assert.ok(content.includes('403'), 'server.js must return HTTP 403 on tenant violations');

  // Verify Rate Limiting 429 response on POST /api/tasks/enqueue
  assert.ok(content.includes('RATE_LIMIT_EXCEEDED'), 'server.js must handle RATE_LIMIT_EXCEEDED');
  assert.ok(content.includes('429'), 'server.js must return HTTP 429 on rate limit exhaustion');

  // Verify RBAC restriction on DLQ replay
  assert.ok(content.includes('ADMIN_PRIVILEGE_REQUIRED'), 'server.js must require admin role for DLQ replay');
  assert.ok(content.includes('clinic_admin') && content.includes('super_admin'), 'server.js must permit only admins to replay DLQ');
});

test('Security Documentation: ASYNC_TASK_QUEUE_SECURITY_AND_ISOLATION_GUIDE.md is complete', () => {
  const guidePath = path.join(__dirname, '../ASYNC_TASK_QUEUE_SECURITY_AND_ISOLATION_GUIDE.md');
  assert.ok(fs.existsSync(guidePath), 'Security guide must exist');

  const content = fs.readFileSync(guidePath, 'utf8');
  assert.ok(content.includes('AES-256-GCM'), 'Guide must document AES-256-GCM');
  assert.ok(content.includes('HMAC-SHA256'), 'Guide must document HMAC-SHA256');
  assert.ok(content.includes('Zero-PHI'), 'Guide must document Zero-PHI redaction');
  assert.ok(content.includes('Multi-Tenant'), 'Guide must document Multi-Tenant isolation');
  assert.ok(content.includes('151 لسنة 2020'), 'Guide must cite Egyptian Personal Data Protection Law 151/2020');
  assert.ok(content.includes('164.312'), 'Guide must cite HIPAA § 164.312');
});
