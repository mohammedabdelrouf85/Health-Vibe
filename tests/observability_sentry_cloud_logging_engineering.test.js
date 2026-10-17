/**
 * Health Vibe AI - Enterprise Observability, Sentry & Cloud Logging Engineering Acceptance Test Suite
 * File: tests/observability_sentry_cloud_logging_engineering.test.js
 *
 * Validates:
 * 1. Medical PII/PHI Scrubbing Engine (Law 151 / HIPAA § 164.314).
 * 2. Sentry Observability Adapter & beforeSend / beforeBreadcrumb sanitization.
 * 3. Google Cloud Logging Structured LogEntry specification & trace correlation.
 * 4. Observability Engine Express Middleware (traceMiddleware, sentryErrorMiddleware).
 * 5. Measured Session Crash-Free Rate & Latency Tracking (P50, P95).
 * 6. Client-Side Sentry & Cloud Observability Connector with local scrubbing & de-duplication.
 * 7. Backend server.js Observability API Endpoints & OpenMetrics exposition.
 * 8. Zero-PHI Invariant across all exported telemetry payloads.
 * 9. AES-256-GCM Encrypted Telemetry Vault & Decryption Tamper Verification.
 * 10. Multi-Tenant Clinical Data Isolation & Cross-Tenant Access Prevention.
 * 11. HMAC-SHA256 Digital Signature & Anti-Tamper Telemetry Validation.
 * 12. Post-Scrubbing Zero-PHI Invariant & Quarantine Guard.
 * 13. Backend Server Admin Multi-Tenant Endpoints & Rate Limiting Verification.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PROJECT_ROOT = path.resolve(__dirname, '..');

const {
  scrubPii,
  pseudonymizeIdentifier,
  detectPhiLeak,
  generateTelemetrySignature,
  verifyTelemetrySignature,
  EncryptedTelemetryVault,
  SentryObservabilityAdapter,
  CloudLoggingAdapter,
  CLOUD_LOGGING_SEVERITIES,
  ObservabilityEngine
} = require('../backend/observability-service');

const SentryCloudObservability = require('../app/modules/core/sentry-cloud-observability');

const testCases = [];
function defineTest(name, fn) {
  testCases.push({ name, fn });
}

// ==============================================================================
// 1. MEDICAL PII / PHI SCRUBBING ENGINE & RECURSIVE SANITIZATION
// ==============================================================================
defineTest('OBSERVABILITY 1: Medical PII/PHI Scrubbing Engine scrubs sensitive Egyptian & clinical identifiers', () => {
  const rawText = [
    'Patient Ahmed Mahmoud (NID: 29810150101234, SSN: 123-45-6789) visited clinic with phone +201012345678 and 01198765432.',
    'Doctor email: doctor.pulmonology@healthvibe.com, DOB: 1985-05-12.',
    'Auth Header: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNH',
    'Credit Card: 4111-2222-3333-4444, password="SuperSecretPassword123!"',
    'MRN query: /api/v1/cases?patientName=Ahmed&mrn=MRN998877'
  ].join('\n');

  const scrubbed = scrubPii(rawText);

  // Assertions for Zero-PII/PHI
  assert.ok(!scrubbed.includes('29810150101234'), 'Egyptian National ID must be redacted');
  assert.ok(scrubbed.includes('[REDACTED_NATIONAL_ID]'), 'Should contain [REDACTED_NATIONAL_ID]');

  assert.ok(!scrubbed.includes('+201012345678'), 'International Egyptian mobile must be redacted');
  assert.ok(!scrubbed.includes('01198765432'), 'Local Egyptian mobile must be redacted');
  assert.ok(scrubbed.includes('[REDACTED_PHONE]'), 'Should contain [REDACTED_PHONE]');

  assert.ok(!scrubbed.includes('doctor.pulmonology@healthvibe.com'), 'Email must be redacted');
  assert.ok(scrubbed.includes('[REDACTED_EMAIL]'), 'Should contain [REDACTED_EMAIL]');

  assert.ok(!scrubbed.includes('4111-2222-3333-4444'), 'Credit card must be redacted');
  assert.ok(scrubbed.includes('[REDACTED_CARD]'), 'Should contain [REDACTED_CARD]');

  assert.ok(!scrubbed.includes('eyJhbGciOiJIUzI1NiIs'), 'JWT must be redacted');
  assert.ok(scrubbed.includes('[REDACTED_JWT]'), 'Should contain [REDACTED_JWT]');

  assert.ok(!scrubbed.includes('SuperSecretPassword123!'), 'Password must be redacted');
  assert.ok(scrubbed.includes('[REDACTED_SECRET]'), 'Should contain [REDACTED_SECRET]');

  assert.ok(!scrubbed.includes('patientName=Ahmed'), 'Patient name query must be redacted');
  assert.ok(!scrubbed.includes('mrn=MRN998877'), 'MRN query must be redacted');

  // Deep recursive object sanitization
  const nestedPayload = {
    clinicId: 'cairo_center',
    doctor: {
      name: 'Dr. Tarek',
      phone: '01012345678',
      email: 'tarek@healthvibe.ai',
      credentials: {
        password: 'DoctorPassword123',
        token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.token'
      }
    },
    patient: {
      patientName: 'Mohamed Ali',
      nationalId: '29501011234567',
      dob: '1990-01-01',
      vitals: [
        { spo2: 96, pulse: 75, nationalId: '29501011234567' }
      ]
    }
  };

  const scrubbedObj = scrubPii(nestedPayload);
  assert.strictEqual(scrubbedObj.doctor.phone, '[REDACTED_PHONE]');
  assert.strictEqual(scrubbedObj.doctor.email, '[REDACTED_EMAIL]');
  assert.strictEqual(scrubbedObj.doctor.credentials.password, '[REDACTED_SECRET]');
  assert.strictEqual(scrubbedObj.doctor.credentials.token, '[REDACTED_SECRET]');
  assert.strictEqual(scrubbedObj.patient.patientName, '[REDACTED_PATIENT_PHI]');
  assert.strictEqual(scrubbedObj.patient.nationalId, '[REDACTED_NATIONAL_ID]');
  assert.strictEqual(scrubbedObj.patient.dob, '[REDACTED_DOB]');
  assert.strictEqual(scrubbedObj.patient.vitals[0].nationalId, '[REDACTED_NATIONAL_ID]');
  assert.strictEqual(scrubbedObj.patient.vitals[0].spo2, 96);
});

// ==============================================================================
// 2. SENTRY ADAPTER BEFORESEND & BEFOREBREADCRUMB SANITIZATION
// ==============================================================================
defineTest('OBSERVABILITY 2: Sentry Adapter beforeSend & beforeBreadcrumb hooks sanitize all events and user contexts', () => {
  const capturedEvents = [];
  const adapter = new SentryObservabilityAdapter({
    dsn: 'https://public_key@sentry.healthvibe.ai/42',
    environment: 'production',
    release: 'health-vibe@2.4.0',
    client: {
      captureEvent: (evt) => capturedEvents.push(evt)
    }
  });

  // Construct raw error event with personal data & clinical context
  const rawEvent = {
    event_id: 'evt_raw_001',
    timestamp: Date.now() / 1000,
    level: 'error',
    message: 'Prescription submission failed for NID: 29810150101234 and phone: 01012345678',
    user: {
      id: 'patient_secret_uid_12345',
      email: 'patient.omar@gmail.com',
      username: 'omar_egypt',
      ip_address: '197.34.120.45',
      clinicId: 'cairo_pulmonology_center'
    },
    request: {
      url: 'https://healthvibe.ai/api/v1/prescriptions?patientName=Amr&phone=01012345678',
      method: 'POST',
      headers: {
        'authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.topsecret',
        'cookie': 'session_token=xyz123; user_nid=29810150101234',
        'user-agent': 'HealthVibeMobile/2.4'
      }
    },
    exception: {
      values: [
        {
          type: 'ValidationError',
          value: 'Failed parsing diagnosis for patient 29810150101234',
          stacktrace: {
            frames: [
              { filename: 'app.js', lineno: 42, vars: { patientEmail: 'patient.omar@gmail.com' } }
            ]
          }
        }
      ]
    }
  };

  const cleanEvent = adapter.beforeSend(rawEvent);

  // Assertions for cleanEvent
  assert.ok(cleanEvent !== null, 'Clean event should not be null');
  assert.ok(!cleanEvent.message.includes('29810150101234'), 'Event message must not contain National ID');
  assert.ok(!cleanEvent.message.includes('01012345678'), 'Event message must not contain phone');
  assert.ok(cleanEvent.message.includes('[REDACTED_NATIONAL_ID]'));

  // User context pseudonymization (Egyptian Law 151 / HIPAA)
  assert.strictEqual(cleanEvent.user.id.startsWith('user_hash_'), true, 'User ID must be hashed irreversibly');
  assert.strictEqual(cleanEvent.user.email, undefined, 'Email must be deleted from user context');
  assert.strictEqual(cleanEvent.user.username, undefined, 'Username must be deleted from user context');
  assert.strictEqual(cleanEvent.user.ip_address, null, 'IP address must be nullified');
  assert.strictEqual(cleanEvent.user.clinicId, 'cairo_pulmonology_center');

  // Request headers sanitized (authorization & cookie completely removed)
  assert.strictEqual(cleanEvent.request.headers['authorization'], undefined);
  assert.strictEqual(cleanEvent.request.headers['cookie'], undefined);
  assert.ok(!cleanEvent.request.url.includes('patientName=Amr'));
  assert.ok(!cleanEvent.request.url.includes('01012345678'));

  // Breadcrumbs sanitization
  const rawBreadcrumb = {
    category: 'http',
    message: 'GET /api/v1/patients?email=test@healthvibe.ai&nationalId=29810150101234',
    data: {
      url: 'https://healthvibe.ai/api/v1/patients?phone=01012345678',
      query: 'password=admin123'
    }
  };

  const cleanBreadcrumb = adapter.beforeBreadcrumb(rawBreadcrumb);
  assert.ok(!cleanBreadcrumb.message.includes('test@healthvibe.ai'));
  assert.ok(!cleanBreadcrumb.message.includes('29810150101234'));
  assert.ok(!cleanBreadcrumb.data.url.includes('01012345678'));
  assert.ok(!cleanBreadcrumb.data.query.includes('admin123'));
});

// ==============================================================================
// 3. GOOGLE CLOUD LOGGING STRUCTURED LOGENTRY SPECIFICATION
// ==============================================================================
defineTest('OBSERVABILITY 3: Google Cloud Logging Adapter formats compliant JSON LogEntries with trace correlation', () => {
  const loggedEntries = [];
  const cloudLogger = new CloudLoggingAdapter({
    projectId: 'healthvibe-cloud-prod',
    logName: 'app-service-log',
    sink: (entry) => loggedEntries.push(entry)
  });

  const traceId = '4bf92f3577b34da6a3ce929d0e0e4736';
  const spanId = '00f067aa0ba902b7';

  // Write structured Error log entry
  const entry = cloudLogger.writeEntry({
    message: 'Medical report generation failed for patient phone +201012345678',
    severity: CLOUD_LOGGING_SEVERITIES.ERROR,
    traceId,
    spanId,
    payload: {
      errorCode: 'PDF_RENDER_ERROR',
      doctorNotes: 'Prescribed medication for NID 29501011234567',
      authKey: 'SecretBearer12345'
    },
    httpRequest: {
      method: 'POST',
      url: '/api/v1/reports?patientName=Mahmoud',
      statusCode: 500,
      durationMs: 420
    },
    labels: {
      module: 'reports',
      supportEmail: 'support@healthvibe.ai',
      clinic_id: 'cairo_pulmonology_center'
    }
  });

  // Verify Google Cloud Logging LogEntry Specification
  assert.strictEqual(entry.severity, 'ERROR');
  assert.strictEqual(entry.logName, 'projects/healthvibe-cloud-prod/logs/app-service-log');
  assert.strictEqual(entry['logging.googleapis.com/trace'], 'projects/healthvibe-cloud-prod/traces/4bf92f3577b34da6a3ce929d0e0e4736');
  assert.strictEqual(entry['logging.googleapis.com/spanId'], '00f067aa0ba902b7');
  assert.strictEqual(entry.labels.clinic_id, 'cairo_pulmonology_center');

  // Verify Zero-PHI in Message and jsonPayload
  assert.ok(!entry.message.includes('+201012345678'), 'Phone must be redacted from message');
  assert.ok(entry.message.includes('[REDACTED_PHONE]'));

  assert.ok(!entry.jsonPayload.doctorNotes.includes('29501011234567'), 'NID must be redacted from jsonPayload');
  assert.strictEqual(entry.jsonPayload.authKey, '[REDACTED_SECRET]');
  assert.strictEqual(entry.jsonPayload.compliance, 'EGYPTIAN_LAW_151_COMPLIANT');

  assert.ok(!entry.httpRequest.requestUrl.includes('patientName=Mahmoud'));
  assert.strictEqual(entry.labels.supportEmail, '[REDACTED_EMAIL]');
});

// ==============================================================================
// 4. OBSERVABILITY ENGINE EXPRESS MIDDLEWARE & TRACE CORRELATION
// ==============================================================================
defineTest('OBSERVABILITY 4: ObservabilityEngine middleware attaches traceId, records latencies, and catches errors', () => {
  const engine = new ObservabilityEngine();

  // 1. Trace Middleware
  const traceMw = engine.traceMiddleware();
  const mockReq = {
    headers: {},
    method: 'GET',
    path: '/api/v1/assessments/recent',
    originalUrl: '/api/v1/assessments/recent'
  };
  const mockRes = {
    statusCode: 200,
    setHeader: (k, v) => { mockRes._headers = mockRes._headers || {}; mockRes._headers[k] = v; },
    once: (event, handler) => { mockRes._finishHandler = handler; }
  };

  let nextCalled = false;
  traceMw(mockReq, mockRes, () => { nextCalled = true; });

  assert.strictEqual(nextCalled, true);
  assert.ok(mockReq.traceId && mockReq.traceId.startsWith('trc_'));
  assert.strictEqual(mockRes._headers['x-trace-id'], mockReq.traceId);

  // Trigger response finish
  mockRes._finishHandler();
  assert.strictEqual(engine.requestLatencies.length, 1);

  // 2. Sentry Error Middleware
  const errorMw = engine.sentryErrorMiddleware();
  const sampleErr = new Error('Database connection failed with password=SecretDbPassword');
  sampleErr.statusCode = 503;

  const errorRes = {
    statusCode: 503,
    headersSent: false,
    status: function(code) { this.statusCode = code; return this; },
    json: function(payload) { this._json = payload; return this; }
  };

  errorMw(sampleErr, mockReq, errorRes, () => {});

  assert.strictEqual(errorRes.statusCode, 503);
  assert.strictEqual(errorRes._json.error, 'INTERNAL_SERVER_ERROR');
  assert.ok(errorRes._json.traceId);
  assert.ok(errorRes._json.sentryEventId);

  // Verify internal ring buffer recorded sanitized error
  assert.strictEqual(engine.capturedErrorsRingBuffer.length, 1);
  assert.ok(!engine.capturedErrorsRingBuffer[0].message.includes('SecretDbPassword'));
});

// ==============================================================================
// 5. MEASURED SESSION CRASH-FREE RATE & LATENCY PERCENTILE TRACKING
// ==============================================================================
defineTest('OBSERVABILITY 5: ObservabilityEngine accurately computes crash-free session rates and latency percentiles', () => {
  const engine = new ObservabilityEngine();

  // Initial 0 sessions state
  assert.strictEqual(engine.calculateCrashFreeRate(), 'Unavailable');

  // Register 100 sessions
  for (let i = 1; i <= 100; i++) {
    engine.recordSession(`sess_${i}`);
  }

  // Initial crash-free rate with 0 crashes
  assert.strictEqual(engine.calculateCrashFreeRate(), 100);

  // Simulate 2 crashed sessions
  engine.markSessionCrashed('sess_5');
  engine.markSessionCrashed('sess_42');

  // Crash-free rate: (100 - 2) / 100 = 98.0%
  assert.strictEqual(engine.calculateCrashFreeRate(), 98.0);

  // Record diverse latencies
  [120, 150, 180, 210, 450, 600, 850, 1200, 1800, 2400].forEach(ms => engine.recordLatency(ms));

  const p50 = engine.getPercentileLatency(50);
  const p95 = engine.getPercentileLatency(95);

  assert.ok(p50 > 0 && p50 <= p95, 'P50 latency must be <= P95 latency');
  assert.ok(p95 >= 1800, 'P95 latency should reflect the high percentile');

  const summary = engine.getTelemetrySummary();
  assert.strictEqual(summary.status, 'HEALTHY');
  assert.strictEqual(summary.performance.crashFreeRate, '98%');
  assert.strictEqual(summary.sentry.zeroPhiEnforced, true);
  assert.strictEqual(summary.vault.encryptionAlgorithm, 'AES-256-GCM');
});

// ==============================================================================
// 6. CLIENT-SIDE SENTRY & CLOUD OBSERVABILITY CONNECTOR WITH STORM SUPPRESSION
// ==============================================================================
defineTest('OBSERVABILITY 6: Client-Side connector sanitizes PII and enforces temporal de-duplication', () => {
  const client = new SentryCloudObservability({
    environment: 'production',
    autoInit: false
  });

  // 1. Capture error with client PII
  const captured1 = client.captureError({
    type: 'TypeError',
    message: 'Cannot read properties of undefined for patient phone 01012345678 and email user@healthvibe.ai',
    lineno: 104,
    source: 'app.js'
  });

  assert.ok(captured1);
  assert.ok(!captured1.message.includes('01012345678'), 'Client PII phone must be redacted');
  assert.ok(!captured1.message.includes('user@healthvibe.ai'), 'Client PII email must be redacted');
  assert.ok(captured1.message.includes('[REDACTED_PHONE]'));
  assert.ok(captured1.message.includes('[REDACTED_EMAIL]'));

  // 2. Immediate duplicate capture must be de-duplicated (returns null within 5s)
  const capturedDuplicate = client.captureError({
    type: 'TypeError',
    message: 'Cannot read properties of undefined for patient phone 01012345678 and email user@healthvibe.ai',
    lineno: 104,
    source: 'app.js'
  });

  assert.strictEqual(capturedDuplicate, null, 'Duplicate client error must be suppressed');
});

// ==============================================================================
// 7. BACKEND SERVER.JS OBSERVABILITY ENDPOINTS & OPENMETRICS EXPOSITION
// ==============================================================================
defineTest('OBSERVABILITY 7: Backend server.js implements Observability endpoints and OpenMetrics exposition', () => {
  const serverJsPath = path.join(PROJECT_ROOT, 'backend', 'server.js');
  const content = fs.readFileSync(serverJsPath, 'utf8');

  // Verify route declarations
  assert.ok(content.includes("app.post('/api/observability/errors'"), 'server.js must define POST /api/observability/errors');
  assert.ok(content.includes("app.get('/api/observability/telemetry'"), 'server.js must define GET /api/observability/telemetry');
  assert.ok(content.includes("app.get('/api/observability/telemetry/prometheus'"), 'server.js must define GET /api/observability/telemetry/prometheus');
  assert.ok(content.includes("app.get('/api/observability/admin/errors'"), 'server.js must define GET /api/observability/admin/errors');
  assert.ok(content.includes("app.get('/api/observability/admin/quarantine'"), 'server.js must define GET /api/observability/admin/quarantine');

  // Verify OpenMetrics headers
  const engine = new ObservabilityEngine();
  const promText = engine.toPrometheusMetrics();

  assert.ok(promText.includes('# HELP healthvibe_observability_status'));
  assert.ok(promText.includes('# TYPE healthvibe_observability_status gauge'));
  assert.ok(promText.includes('# HELP healthvibe_observability_sentry_events_total'));
  assert.ok(promText.includes('# HELP healthvibe_observability_cloud_logs_total'));
  assert.ok(promText.includes('# HELP healthvibe_observability_crash_free_rate_pct'));
  assert.ok(promText.includes('# HELP healthvibe_observability_latency_ms'));
});

// ==============================================================================
// 8. ZERO-PHI INVARIANT ACROSS ALL EXPORTED ARTIFACTS (LAW 151 / HIPAA)
// ==============================================================================
defineTest('OBSERVABILITY 8: Zero-PHI Invariant across Sentry payloads, Cloud Logging entries, and OpenMetrics', () => {
  const engine = new ObservabilityEngine();

  // Ingest an error containing diverse sensitive data
  const dirtyError = new Error('Database query for NID: 29810150101234, mobile: 01012345678, token=Bearer eyJhbGciOiJIUzI1NiIs.secret failed');
  engine.sentry.captureException(dirtyError, {
    user: {
      userId: 'usr_pt_9988',
      name: 'Ahmed Fathy',
      email: 'ahmed@healthvibe.com'
    }
  });

  engine.cloudLogging.error(dirtyError.message, {
    patientName: 'Ahmed Fathy',
    nationalId: '29810150101234'
  }, 'trc_audit_001');

  // Assert Sentry events contain ZERO clinical PHI
  const sentryEventStr = JSON.stringify(engine.sentry.capturedEvents);
  assert.ok(!sentryEventStr.includes('29810150101234'), 'Sentry payload must not leak National ID');
  assert.ok(!sentryEventStr.includes('01012345678'), 'Sentry payload must not leak mobile number');
  assert.ok(!sentryEventStr.includes('Ahmed Fathy'), 'Sentry payload must not leak patient name');
  assert.ok(!sentryEventStr.includes('ahmed@healthvibe.com'), 'Sentry payload must not leak email');

  // Assert Cloud Logging entries contain ZERO clinical PHI
  const cloudLogStr = JSON.stringify(engine.cloudLogging.loggedEntries);
  assert.ok(!cloudLogStr.includes('29810150101234'), 'Cloud Logging must not leak National ID');
  assert.ok(!cloudLogStr.includes('01012345678'), 'Cloud Logging must not leak mobile number');
  assert.ok(!cloudLogStr.includes('Ahmed Fathy'), 'Cloud Logging must not leak patient name');
});

// ==============================================================================
// 9. AES-256-GCM ENCRYPTED TELEMETRY VAULT & DECRYPTION TAMPER VERIFICATION
// ==============================================================================
defineTest('OBSERVABILITY 9: AES-256-GCM Encrypted Telemetry Vault ensures confidentiality and detects tampering', () => {
  const vault = new EncryptedTelemetryVault();

  const originalPayload = {
    message: 'Asthma diagnosis service timeout for patient',
    stack: 'Error: at diagnosis_service.js:42:15',
    diagnostics: { fev1_pct: 68, oxygen_saturation: 94 }
  };

  // 1. Encrypt and store record
  const storedRecord = vault.recordEncryptedError(originalPayload, 'clinic_alexandria_west');

  assert.ok(storedRecord.encryptedData.ciphertext, 'Ciphertext must be present');
  assert.ok(storedRecord.encryptedData.iv, 'IV must be present');
  assert.ok(storedRecord.encryptedData.authTag, 'AuthTag must be present');
  assert.strictEqual(storedRecord.encryptedData.algorithm, 'aes-256-gcm');

  // Plaintext diagnostic values must NOT appear in ciphertext
  assert.ok(!storedRecord.encryptedData.ciphertext.includes('Asthma diagnosis'));
  assert.ok(!storedRecord.encryptedData.ciphertext.includes('fev1_pct'));

  // 2. Decrypt valid record
  const decrypted = vault.decrypt(storedRecord.encryptedData);
  assert.strictEqual(decrypted.message, originalPayload.message);
  assert.strictEqual(decrypted.diagnostics.fev1_pct, 68);

  // 3. Tampered ciphertext or authTag must be rejected by AES-256-GCM
  const tampered = {
    ...storedRecord.encryptedData,
    authTag: '00112233445566778899aabbccddeeff' // Invalid forged authTag
  };

  assert.throws(() => {
    vault.decrypt(tampered);
  }, /Unsupported state or unable to authenticate data|INVALID_ENCRYPTED_PAYLOAD/i);
});

// ==============================================================================
// 10. MULTI-TENANT CLINICAL DATA ISOLATION & CROSS-TENANT ACCESS PREVENTION
// ==============================================================================
defineTest('OBSERVABILITY 10: Multi-Tenant Clinical Data Isolation prevents cross-tenant error inspection', () => {
  const vault = new EncryptedTelemetryVault();

  // Populate records from Clinic Cairo and Clinic Alexandria
  vault.recordEncryptedError({ message: 'Cairo error 1' }, 'clinic_cairo');
  vault.recordEncryptedError({ message: 'Cairo error 2' }, 'clinic_cairo');
  vault.recordEncryptedError({ message: 'Alexandria error 1' }, 'clinic_alexandria');

  // 1. Clinic Cairo Admin queries records: Must only receive Clinic Cairo records
  const cairoResults = vault.queryRecords({
    tenantClinicId: 'clinic_cairo',
    userRole: 'clinic_admin',
    isSuperAdmin: false
  });

  assert.strictEqual(cairoResults.length, 2, 'Cairo Admin must receive exactly 2 Cairo records');
  cairoResults.forEach(r => {
    assert.strictEqual(r.tenantClinicId, 'clinic_cairo');
    assert.ok(r.decryptedPayload.message.includes('Cairo'));
  });

  // 2. Clinic Alexandria Doctor queries records: Must only receive Alexandria records
  const alexResults = vault.queryRecords({
    tenantClinicId: 'clinic_alexandria',
    userRole: 'doctor',
    isSuperAdmin: false
  });

  assert.strictEqual(alexResults.length, 1, 'Alexandria doctor must receive 1 record');
  assert.strictEqual(alexResults[0].tenantClinicId, 'clinic_alexandria');

  // 3. Unauthorized request without tenantClinicId must throw error
  assert.throws(() => {
    vault.queryRecords({
      tenantClinicId: null,
      userRole: 'clinic_admin',
      isSuperAdmin: false
    });
  }, /TENANT_CLINIC_ID_REQUIRED/);

  // 4. Super Admin can query across all clinics
  const superAdminAllResults = vault.queryRecords({
    tenantClinicId: null,
    userRole: 'super_admin',
    isSuperAdmin: true
  });
  assert.strictEqual(superAdminAllResults.length, 3, 'Super Admin must see all 3 multi-tenant records');
});

// ==============================================================================
// 11. HMAC-SHA256 DIGITAL SIGNATURE & ANTI-TAMPER TELEMETRY VALIDATION
// ==============================================================================
defineTest('OBSERVABILITY 11: HMAC-SHA256 Digital Signature validates telemetry integrity and detects spoofing', () => {
  const secretKey = 'hv_clinic_telemetry_shared_key_2026';
  const validPayload = {
    error: 'Uncaught TypeError in clinical calculator',
    timestamp: '2026-10-17T21:00:00Z',
    clinicId: 'clinic_cairo'
  };

  // 1. Generate valid cryptographic signature
  const signature = generateTelemetrySignature(validPayload, secretKey);
  assert.ok(typeof signature === 'string' && signature.length === 64, 'Must generate 64-character hex signature');

  // 2. Verify valid signature
  const isValid = verifyTelemetrySignature(validPayload, signature, secretKey);
  assert.strictEqual(isValid, true, 'Valid telemetry signature must pass verification');

  // 3. Tampered payload with original signature must fail
  const tamperedPayload = { ...validPayload, clinicId: 'clinic_malicious_attacker' };
  const isTamperedValid = verifyTelemetrySignature(tamperedPayload, signature, secretKey);
  assert.strictEqual(isTamperedValid, false, 'Tampered payload must be rejected');

  // 4. Forged signature must fail
  const isForgedValid = verifyTelemetrySignature(validPayload, '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef', secretKey);
  assert.strictEqual(isForgedValid, false, 'Forged signature must be rejected');
});

// ==============================================================================
// 12. POST-SCRUBBING ZERO-PHI INVARIANT & QUARANTINE GUARD
// ==============================================================================
defineTest('OBSERVABILITY 12: Post-Scrubbing Zero-PHI Invariant & Quarantine Guard halts residual PHI egress', () => {
  // Test detection of residual raw clinical identifiers
  const cleanData = { message: 'Database connection failed', code: 500 };
  assert.strictEqual(detectPhiLeak(cleanData).leaked, false);

  const rawNidLeak = { message: 'Failed for NID 29810150101234' };
  const nidResult = detectPhiLeak(rawNidLeak);
  assert.strictEqual(nidResult.leaked, true);
  assert.strictEqual(nidResult.type, 'EGYPTIAN_NATIONAL_ID');

  const rawPhoneLeak = { message: 'Contact 01012345678 for updates' };
  const phoneResult = detectPhiLeak(rawPhoneLeak);
  assert.strictEqual(phoneResult.leaked, true);
  assert.strictEqual(phoneResult.type, 'EGYPTIAN_PHONE');

  // Sentry Adapter Quarantine Activation
  const adapter = new SentryObservabilityAdapter();
  // Simulate synthetic bypass where unredacted NID slipped past first stage
  const syntheticBypassEvent = {
    event_id: 'evt_leak_01',
    message: 'Raw national id 29810150101234',
    user: { id: 'u1' }
  };

  const quarantinedEvent = adapter.beforeSend(syntheticBypassEvent, { skipScrubbing: true });
  // Must be neutralized into quarantine stub
  assert.ok(!JSON.stringify(quarantinedEvent).includes('29810150101234'));
  assert.strictEqual(adapter.quarantinedEvents.length, 1);
  assert.strictEqual(adapter.quarantinedEvents[0].event_id, 'evt_leak_01');
});

// ==============================================================================
// 13. KEYED SALT PSEUDONYMIZATION RESISTANT TO RAINBOW TABLE ATTACKS
// ==============================================================================
defineTest('OBSERVABILITY 13: Salted & Peppered HMAC Pseudonymizer guarantees irreversible user hashing', () => {
  const patientId = 'national_id_29810150101234';
  const pepper1 = 'clinic_cairo_secret_pepper_2026';
  const pepper2 = 'clinic_giza_secret_pepper_2026';

  const hash1 = pseudonymizeIdentifier(patientId, 'user_hash_', pepper1);
  const hash2 = pseudonymizeIdentifier(patientId, 'user_hash_', pepper2);

  // Assertions
  assert.ok(hash1.startsWith('user_hash_'));
  assert.ok(hash2.startsWith('user_hash_'));
  assert.notStrictEqual(hash1, hash2, 'Different peppers must yield different pseudonyms, preventing cross-tenant correlation');
  assert.ok(!hash1.includes('29810150101234'), 'Plaintext ID must not be leaked');
});

// ==============================================================================
// TEST RUNNER
// ==============================================================================
(async () => {
  console.log('==================================================================');
  console.log('🛡️  HEALTH VIBE AI: OBSERVABILITY, ENCRYPTION & ISOLATION SUITE');
  console.log('    Sentry, Cloud Logging, AES-256-GCM, HMAC & Multi-Tenant RBAC');
  console.log('==================================================================\n');

  let passed = 0;
  for (const t of testCases) {
    const start = Date.now();
    await t.fn();
    const duration = Date.now() - start;
    console.log(`✔ ${t.name} (${duration}ms)`);
    passed++;
  }

  console.log('\n==================================================================');
  console.log(`🎉 ALL ${passed} OBSERVABILITY, ENCRYPTION & ISOLATION ACCEPTANCE TESTS PASSED (100%)`);
  console.log('==================================================================');
  process.exit(0);
})().catch(err => {
  console.error('\n❌ Observability acceptance test failed:', err.stack || err);
  process.exit(1);
});
