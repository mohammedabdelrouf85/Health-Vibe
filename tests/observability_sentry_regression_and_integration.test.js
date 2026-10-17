/**
 * Health Vibe AI - Observability, Sentry & Cloud Logging Regression Prevention & Verification Test Suite
 * File: tests/observability_sentry_regression_and_integration.test.js
 *
 * Verifies 10 Core Regression Contracts & Verification Invariants:
 * 1. CONTRACT 1: Sentry Event Schema & Protocol Invariance Contract (RFC / Sentry payload conformity).
 * 2. CONTRACT 2: Google Cloud Logging LogEntry Schema Invariance Contract (Cloud Operations JSON specification).
 * 3. CONTRACT 3: Legacy Monitoring Service & Enterprise Observability Coexistence Contract.
 * 4. CONTRACT 4: Deep Sanitization Idempotency, Boundary Types & Non-Destructive Invariance.
 * 5. CONTRACT 5: Memory Leak Prevention & High-Load Bounded Ring Buffer Invariance (FIFO eviction).
 * 6. CONTRACT 6: Multi-Tenant Isolation & Role Authorization Invariance Contract (Cross-clinic blocking).
 * 7. CONTRACT 7: AES-256-GCM Cryptographic Avalanche & Tamper Rejection Invariance Contract.
 * 8. CONTRACT 8: Post-Scrubbing Zero-PHI Quarantine Guard & Bypass Prevention Contract.
 * 9. CONTRACT 9: OpenMetrics / Prometheus Exposition Syntax & Scraping Invariance Contract.
 * 10. CONTRACT 10: Client-Side SDK Fault Tolerance, Edge Cases & Temporal Deduplication Invariance.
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
  ObservabilityEngine,
  defaultObservabilityEngine
} = require('../backend/observability-service');

const legacyMonitoringService = require('../backend/monitoring-service');
const SentryCloudObservability = require('../app/modules/core/sentry-cloud-observability');

const testCases = [];
function defineTest(name, fn) {
  testCases.push({ name, fn });
}

// ==============================================================================
// CONTRACT 1: SENTRY EVENT SCHEMA & PROTOCOL INVARIANCE CONTRACT
// ==============================================================================
defineTest('CONTRACT 1: Sentry Event Schema & Protocol Invariance Contract', () => {
  const adapter = new SentryObservabilityAdapter({
    dsn: 'https://test_key@o100.ingest.sentry.io/42',
    environment: 'production'
  });

  const rawError = new Error('Asthma exacerbation diagnosis calculation failed');
  rawError.name = 'ClinicalDiagnosisError';

  const eventId = adapter.captureException(rawError, {
    user: { id: 'usr_doc_99', email: 'doctor@healthvibe.ai', clinicId: 'clinic_alex' },
    request: {
      url: '/api/v1/assessments?patientName=Hassan&nid=29810150101234',
      method: 'POST',
      headers: {
        authorization: 'Bearer eyJhbGciOiJIUzI1NiIs.secret.token',
        cookie: 'session_id=abc1234',
        'user-agent': 'Mozilla/5.0 MedicalApp/2.4'
      }
    },
    tags: { module: 'triage', urgency: 'high' }
  });

  assert.ok(eventId, 'Event ID must be generated');
  assert.strictEqual(adapter.capturedEvents.length, 1);
  const event = adapter.capturedEvents[0];

  // Protocol specification adherence
  assert.strictEqual(typeof event.event_id, 'string');
  assert.strictEqual(event.event_id.length, 32, 'Event ID must be a 32-character hex string');
  assert.strictEqual(event.platform, 'node');
  assert.strictEqual(event.level, 'error');
  assert.strictEqual(event.environment, 'production');
  assert.ok(typeof event.timestamp === 'number');

  // User context invariants
  assert.ok(event.user.id.startsWith('user_hash_'), 'User ID must be pseudonymized');
  assert.strictEqual(event.user.email, undefined, 'Plaintext email must never exist in Sentry event');
  assert.strictEqual(event.user.ip_address, null, 'IP address must be nullified');
  assert.strictEqual(event.user.clinicId, 'clinic_alex', 'Clinic tenant ID must be preserved');

  // Request context invariants
  assert.strictEqual(event.request.headers.authorization, undefined, 'Authorization header must be purged');
  assert.strictEqual(event.request.headers.cookie, undefined, 'Cookie header must be purged');
  assert.strictEqual(event.request.headers['user-agent'], 'Mozilla/5.0 MedicalApp/2.4');
  assert.ok(!event.request.url.includes('patientName=Hassan'));
  assert.ok(!event.request.url.includes('29810150101234'));

  // Tags compliance
  assert.strictEqual(event.tags['compliance.law151'], 'enforced');
  assert.strictEqual(event.tags['compliance.zero_phi'], 'active');
  assert.strictEqual(event.tags['clinic.id'], 'clinic_alex');
});

// ==============================================================================
// CONTRACT 2: GOOGLE CLOUD LOGGING LOGENTRY SCHEMA INVARIANCE CONTRACT
// ==============================================================================
defineTest('CONTRACT 2: Google Cloud Logging LogEntry Schema Invariance Contract', () => {
  const logged = [];
  const adapter = new CloudLoggingAdapter({
    projectId: 'healthvibe-cloud-prod',
    logName: 'clinical-triage-log',
    sink: (entry) => logged.push(entry)
  });

  const traceId = '4bf92f3577b34da6a3ce929d0e0e4736';
  const spanId = '00f067aa0ba902b7';

  const entry = adapter.writeEntry({
    message: 'COPD assessment completed for patient 01012345678',
    severity: CLOUD_LOGGING_SEVERITIES.WARNING,
    traceId,
    spanId,
    payload: {
      assessmentScore: 4,
      patientPhone: '01012345678',
      doctorNotes: 'Prescribe Salbutamol'
    },
    httpRequest: {
      method: 'POST',
      url: '/api/v1/assessments?name=Amr',
      statusCode: 200,
      durationMs: 350
    },
    labels: {
      clinic_id: 'clinic_giza'
    }
  });

  // Verify Cloud Operations standard fields
  assert.strictEqual(entry.severity, 'WARNING');
  assert.strictEqual(entry.logName, 'projects/healthvibe-cloud-prod/logs/clinical-triage-log');
  assert.strictEqual(entry['logging.googleapis.com/trace'], 'projects/healthvibe-cloud-prod/traces/4bf92f3577b34da6a3ce929d0e0e4736');
  assert.strictEqual(entry['logging.googleapis.com/spanId'], '00f067aa0ba902b7');

  // Verify HTTP Request specification
  assert.strictEqual(entry.httpRequest.requestMethod, 'POST');
  assert.strictEqual(entry.httpRequest.status, 200);
  assert.strictEqual(entry.httpRequest.latency, '0.350s');
  assert.ok(!entry.httpRequest.requestUrl.includes('name=Amr'));

  // Zero-PHI Invariant in structured jsonPayload
  assert.ok(!entry.message.includes('01012345678'));
  assert.ok(entry.message.includes('[REDACTED_PHONE]'));
  assert.strictEqual(entry.jsonPayload.patientPhone, '[REDACTED_PHONE]');
  assert.strictEqual(entry.jsonPayload.compliance, 'EGYPTIAN_LAW_151_COMPLIANT');
  assert.strictEqual(entry.labels.clinic_id, 'clinic_giza');
});

// ==============================================================================
// CONTRACT 3: LEGACY MONITORING SERVICE & OBSERVABILITY COEXISTENCE CONTRACT
// ==============================================================================
defineTest('CONTRACT 3: Legacy Monitoring Service & Enterprise Observability Coexistence Contract', () => {
  // Ensure legacy monitoring service is loaded and operational
  assert.ok(legacyMonitoringService, 'Legacy monitoring service must exist');
  assert.ok(typeof legacyMonitoringService.recordMonitoringError === 'function');
  assert.ok(typeof legacyMonitoringService.traceMiddleware === 'function');

  // Verify legacy error categories are accessible
  const categories = legacyMonitoringService.ERROR_CATEGORIES;
  assert.ok(categories.API);
  assert.ok(categories.FIREBASE);
  assert.ok(categories.NOTIFICATION);

  // Record an error via legacy monitoring
  const legacyRecord = legacyMonitoringService.recordMonitoringError({
    type: 'legacy_test_error',
    category: categories.API,
    message: 'Legacy API timeout error for email doc@healthvibe.com',
    severity: 'WARNING'
  });

  assert.ok(legacyRecord.errorId);
  assert.ok(!legacyRecord.message.includes('doc@healthvibe.com'), 'Legacy service must redact PII');

  // Concurrently record via new enterprise ObservabilityEngine
  const engine = new ObservabilityEngine();
  const modernRecord = engine.recordError({
    message: 'Modern Sentry error for phone 01198765432',
    category: 'api'
  }, 'clinic_cairo');

  assert.ok(modernRecord.id);
  assert.ok(!modernRecord.message.includes('01198765432'), 'Modern engine must redact PII');

  // Both services operate simultaneously without state pollution
  assert.notStrictEqual(legacyRecord.errorId, modernRecord.id);
});

// ==============================================================================
// CONTRACT 4: DEEP SANITIZATION IDEMPOTENCY, BOUNDARY TYPES & INVARIANCE
// ==============================================================================
defineTest('CONTRACT 4: Deep Sanitization Idempotency, Boundary Types & Non-Destructive Invariance', () => {
  // 1. Primitive and falsy values must pass safely without throwing
  assert.strictEqual(scrubPii(null), null);
  assert.strictEqual(scrubPii(undefined), undefined);
  assert.strictEqual(scrubPii(''), '');
  assert.strictEqual(scrubPii(0), 0);
  assert.strictEqual(scrubPii(false), false);
  assert.strictEqual(scrubPii(true), true);
  assert.strictEqual(scrubPii(42), 42);

  // 2. Idempotency test: scrubPii(scrubPii(x)) === scrubPii(x)
  const complexPayload = {
    patient: {
      name: 'Mahmoud Ahmed',
      nid: '29810150101234',
      phone: '+201012345678',
      vitals: [
        { hr: 72, spo2: 98, note: 'Patient phone: 01012345678' }
      ]
    },
    metadata: {
      token: 'Bearer eyJhbGciOiJIUzI1NiIs.secret.token',
      password: 'MySecretPassword123!'
    }
  };

  const pass1 = scrubPii(complexPayload);
  const pass2 = scrubPii(pass1);

  assert.deepStrictEqual(pass1, pass2, 'Scrubbing must be 100% idempotent');

  // 3. Structural preservation: non-sensitive keys and types must remain intact
  assert.strictEqual(pass1.patient.vitals[0].hr, 72);
  assert.strictEqual(pass1.patient.vitals[0].spo2, 98);
  assert.strictEqual(Array.isArray(pass1.patient.vitals), true);

  // 4. Error object sanitization
  const originalError = new Error('Database password="SecretDb123!" connection failed');
  originalError.code = 'ECONNREFUSED';
  const scrubbedErr = scrubPii(originalError);

  assert.ok(scrubbedErr instanceof Error);
  assert.ok(!scrubbedErr.message.includes('SecretDb123!'));
  assert.ok(scrubbedErr.message.includes('[REDACTED_SECRET]'));
  assert.strictEqual(scrubbedErr.code, 'ECONNREFUSED');
});

// ==============================================================================
// CONTRACT 5: MEMORY LEAK PREVENTION & HIGH-LOAD BOUNDED RING BUFFER INVARIANCE
// ==============================================================================
defineTest('CONTRACT 5: Memory Leak Prevention & High-Load Bounded Ring Buffer Invariance (FIFO eviction)', () => {
  const engine = new ObservabilityEngine();

  // Ingest 1,200 errors into the ring buffer
  for (let i = 1; i <= 1200; i++) {
    engine.recordError({
      message: `Simulated high-frequency error sequence #${i}`,
      category: 'api'
    }, 'clinic_cairo');
  }

  // Ring buffer must NOT grow beyond MAX_ERRORS (500)
  assert.strictEqual(engine.capturedErrorsRingBuffer.length, 500, 'Ring buffer must strictly cap at 500 records');

  // Most recent record should be the latest recorded (FIFO order)
  assert.ok(engine.capturedErrorsRingBuffer[0].message.includes('#1200'));
  assert.ok(engine.capturedErrorsRingBuffer[499].message.includes('#701'));

  // Stress test crash-free session calculation with 5,000 sessions
  const startCalc = Date.now();
  for (let i = 1; i <= 5000; i++) {
    engine.recordSession(`stress_sess_${i}`);
    if (i % 50 === 0) {
      engine.markSessionCrashed(`stress_sess_${i}`);
    }
  }

  const crashFreeRate = engine.calculateCrashFreeRate();
  const calcDuration = Date.now() - startCalc;

  // 100 crashes out of 5000 sessions = 98.0%
  assert.strictEqual(crashFreeRate, 98.0);
  assert.ok(calcDuration < 100, `Calculation must be fast (<100ms), took ${calcDuration}ms`);

  // Verify latency percentiles integrity
  for (let ms = 10; ms <= 1000; ms += 10) {
    engine.recordLatency(ms);
  }
  const p50 = engine.getPercentileLatency(50);
  const p95 = engine.getPercentileLatency(95);
  const p99 = engine.getPercentileLatency(99);

  assert.ok(p50 <= p95, 'P50 must be <= P95');
  assert.ok(p95 <= p99, 'P95 must be <= P99');
});

// ==============================================================================
// CONTRACT 6: MULTI-TENANT ISOLATION & ROLE AUTHORIZATION INVARIANCE CONTRACT
// ==============================================================================
defineTest('CONTRACT 6: Multi-Tenant Isolation & Role Authorization Invariance Contract', () => {
  const vault = new EncryptedTelemetryVault();

  // Populate multiple tenant records
  vault.recordEncryptedError({ message: 'Cairo Center Error 1' }, 'clinic_cairo');
  vault.recordEncryptedError({ message: 'Alexandria Center Error 1' }, 'clinic_alexandria');
  vault.recordEncryptedError({ message: 'Mansoura Center Error 1' }, 'clinic_mansoura');

  // 1. Clinic Admin of Cairo: Strictly forbidden from accessing Alexandria logs
  const cairoAdminQuery = vault.queryRecords({
    tenantClinicId: 'clinic_cairo',
    userRole: 'clinic_admin',
    isSuperAdmin: false
  });
  assert.strictEqual(cairoAdminQuery.length, 1);
  assert.strictEqual(cairoAdminQuery[0].tenantClinicId, 'clinic_cairo');

  // 2. Doctor of Alexandria: Strictly restricted to Alexandria
  const alexDoctorQuery = vault.queryRecords({
    tenantClinicId: 'clinic_alexandria',
    userRole: 'doctor',
    isSuperAdmin: false
  });
  assert.strictEqual(alexDoctorQuery.length, 1);
  assert.strictEqual(alexDoctorQuery[0].tenantClinicId, 'clinic_alexandria');

  // 3. Super Admin & Clinical Safety Officer: Permitted cross-tenant visibility
  const superAdminQuery = vault.queryRecords({
    tenantClinicId: null,
    userRole: 'super_admin',
    isSuperAdmin: true
  });
  assert.strictEqual(superAdminQuery.length, 3, 'Super Admin must see all 3 records');

  const csoQuery = vault.queryRecords({
    tenantClinicId: null,
    userRole: 'clinical_safety_officer',
    isSuperAdmin: false
  });
  assert.strictEqual(csoQuery.length, 3, 'Clinical Safety Officer must see all 3 records');
});

// ==============================================================================
// CONTRACT 7: AES-256-GCM CRYPTOGRAPHIC AVALANCHE & TAMPER REJECTION
// ==============================================================================
defineTest('CONTRACT 7: AES-256-GCM Cryptographic Avalanche & Tamper Rejection Invariance Contract', () => {
  const vault = new EncryptedTelemetryVault();
  const sampleData = {
    diagnosticResult: 'Severe Airway Obstruction',
    confidenceScore: 0.94,
    recommendedAction: 'Immediate Inhaler Nebulization'
  };

  const encrypted = vault.encrypt(sampleData);

  // 1. Bit-flip attack on Ciphertext: Must cause GCM authentication failure
  const ciphertextBytes = Buffer.from(encrypted.ciphertext, 'hex');
  ciphertextBytes[0] ^= 0xFF; // Flip first byte
  const corruptedCiphertext = {
    ...encrypted,
    ciphertext: ciphertextBytes.toString('hex')
  };

  assert.throws(() => {
    vault.decrypt(corruptedCiphertext);
  }, /Unsupported state or unable to authenticate data|INVALID_ENCRYPTED_PAYLOAD/i);

  // 2. Bit-flip attack on AuthTag: Must cause GCM authentication failure
  const authTagBytes = Buffer.from(encrypted.authTag, 'hex');
  authTagBytes[0] ^= 0xFF; // Flip first byte
  const corruptedAuthTag = {
    ...encrypted,
    authTag: authTagBytes.toString('hex')
  };

  assert.throws(() => {
    vault.decrypt(corruptedAuthTag);
  }, /Unsupported state or unable to authenticate data|INVALID_ENCRYPTED_PAYLOAD/i);

  // 3. Unaltered payload decrypts cleanly
  const validDecrypted = vault.decrypt(encrypted);
  assert.strictEqual(validDecrypted.diagnosticResult, 'Severe Airway Obstruction');
  assert.strictEqual(validDecrypted.confidenceScore, 0.94);
});

// ==============================================================================
// CONTRACT 8: POST-SCRUBBING ZERO-PHI QUARANTINE GUARD & BYPASS PREVENTION
// ==============================================================================
defineTest('CONTRACT 8: Post-Scrubbing Zero-PHI Quarantine Guard & Bypass Prevention Contract', () => {
  const adapter = new SentryObservabilityAdapter();

  // Test detection of raw Egyptian National IDs
  assert.strictEqual(detectPhiLeak('Normal log entry without identifiers').leaked, false);
  assert.strictEqual(detectPhiLeak('National ID is 29810150101234').leaked, true);
  assert.strictEqual(detectPhiLeak('Call patient on 01012345678').leaked, true);
  assert.strictEqual(detectPhiLeak('User email patient@healthvibe.com').leaked, true);
  assert.strictEqual(detectPhiLeak('Payment card 4111-2222-3333-4444').leaked, true);

  // Simulate secondary gate bypass scenario
  const dirtyBypassEvent = {
    event_id: 'evt_simulated_bypass_01',
    message: 'Residual leaked National ID: 29810150101234',
    user: { id: 'u1' }
  };

  const quarantinedResult = adapter.beforeSend(dirtyBypassEvent, { skipScrubbing: true });

  // Verification: Payload is zeroized into a safe quarantine stub
  assert.ok(!JSON.stringify(quarantinedResult).includes('29810150101234'));
  assert.ok(quarantinedResult.message.includes('[QUARANTINED_PHI_LEAK_PREVENTED: EGYPTIAN_NATIONAL_ID]'));
  assert.strictEqual(quarantinedResult.tags['quarantine.status'], 'TRIGGERED');
  assert.strictEqual(adapter.quarantinedEvents.length, 1);
});

// ==============================================================================
// CONTRACT 9: OPENMETRICS / PROMETHEUS EXPOSITION SYNTAX & SCRAPING CONTRACT
// ==============================================================================
defineTest('CONTRACT 9: OpenMetrics / Prometheus Exposition Syntax & Scraping Invariance Contract', () => {
  const engine = new ObservabilityEngine();
  engine.recordSession('prom_sess_1');
  engine.recordSession('prom_sess_2');
  engine.recordLatency(125);
  engine.recordLatency(280);

  const metricsText = engine.toPrometheusMetrics();

  // OpenMetrics / Prometheus syntax validation
  const lines = metricsText.trim().split('\n');

  // Verify mandatory HELP and TYPE directives exist for each metric
  const metricNames = [
    'healthvibe_observability_status',
    'healthvibe_observability_sentry_events_total',
    'healthvibe_observability_cloud_logs_total',
    'healthvibe_observability_crash_free_rate_pct',
    'healthvibe_observability_latency_ms'
  ];

  metricNames.forEach(metric => {
    const hasHelp = lines.some(l => l.startsWith(`# HELP ${metric}`));
    const hasType = lines.some(l => l.startsWith(`# TYPE ${metric}`));
    assert.ok(hasHelp, `Missing # HELP directive for ${metric}`);
    assert.ok(hasType, `Missing # TYPE directive for ${metric}`);
  });

  // Verify label syntax formatting {key="val"}
  assert.ok(metricsText.includes('healthvibe_observability_status{environment='));
  assert.ok(metricsText.includes('healthvibe_observability_latency_ms{quantile="0.50"}'));
  assert.ok(metricsText.includes('healthvibe_observability_latency_ms{quantile="0.95"}'));

  // Ensure no NaN, null, or undefined metric values exist
  assert.ok(!metricsText.includes('NaN'));
  assert.ok(!metricsText.includes('null'));
  assert.ok(!metricsText.includes('undefined'));
});

// ==============================================================================
// CONTRACT 10: CLIENT-SIDE SDK FAULT TOLERANCE, EDGE CASES & DEDUPLICATION
// ==============================================================================
defineTest('CONTRACT 10: Client-Side SDK Fault Tolerance, Edge Cases & Deduplication Invariance', () => {
  const client = new SentryCloudObservability({
    environment: 'production',
    autoInit: false
  });

  // 1. Handle error with missing message or undefined details gracefully
  const capturedEmpty = client.captureError({});
  assert.ok(capturedEmpty, 'Should handle empty details gracefully');
  assert.strictEqual(capturedEmpty.message, 'Unknown client error');

  // 2. Handle string message without stack
  const capturedString = client.captureError({
    message: 'Raw text error from script'
  });
  assert.ok(capturedString);
  assert.strictEqual(capturedString.message, 'Raw text error from script');

  // 3. Temporal deduplication within 5-second window
  const duplicateErr = client.captureError({
    message: 'Raw text error from script'
  });
  assert.strictEqual(duplicateErr, null, 'Immediate duplicate error must return null (suppressed)');

  // 4. Verify client PII pattern scrubbing
  const piiError = client.captureError({
    type: 'AuthFailure',
    message: 'User with nationalId 29501011234567 and password="SecretUserPassword" failed authentication'
  });
  assert.ok(piiError);
  assert.ok(!piiError.message.includes('29501011234567'), 'National ID must be scrubbed by client');
  assert.ok(!piiError.message.includes('SecretUserPassword'), 'Password must be scrubbed by client');
  assert.ok(piiError.message.includes('[REDACTED_NATIONAL_ID]'));
  assert.ok(piiError.message.includes('[REDACTED_SECRET]'));
});

// ==============================================================================
// TEST RUNNER
// ==============================================================================
(async () => {
  console.log('==================================================================');
  console.log('🛡️  HEALTH VIBE AI: OBSERVABILITY & ERROR TRACKING REGRESSION SUITE');
  console.log('    10 Core Architectural Contracts & Invariance Guarantees');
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
  console.log(`🎉 ALL ${passed} OBSERVABILITY REGRESSION CONTRACTS PASSED (100%)`);
  console.log('==================================================================');
  process.exit(0);
})().catch(err => {
  console.error('\n❌ Observability regression test failed:', err.stack || err);
  process.exit(1);
});
