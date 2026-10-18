/**
 * Test Suite: Enterprise Dual-Stream Medical Logging Engineering & Zero-PHI Invariant
 * Benchmarked to Docus AI Medical Platform, HIPAA § 164.312(b) & Egyptian Data Protection Law 151/2020
 *
 * Verifies:
 * 1. Deep scrubbing of statutory Egyptian National IDs (14 digits) & Egyptian phones.
 * 2. Deep scrubbing of Arabic & English clinical symptoms, diagnoses, vitals, and medications.
 * 3. Deep object tree traversal with sensitive PHI key masking.
 * 4. Runtime Zero-PHI invariant assertion (assertZeroPhi).
 * 5. Stream A (TechnicalOpsLogger): Zero-PHI stdout/JSON formatting and HTTP access logging.
 * 6. Stream B (ClinicalAuditVault): Field-level AES-256-GCM encryption & SHA-256 Merkle chain integrity.
 * 7. Tamper-evidence: Altering any byte in the vault ledger breaks verification immediately.
 * 8. Error Sanitization: Strips clinical details from error messages and routes secrets to the vault.
 */

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const {
  ClinicalScrubber,
  TechnicalOpsLogger,
  ClinicalAuditVault,
  sanitizeErrorForOps
} = require('../backend/logging/dual-stream-logger');

test('Scrubber: Redacts 14-digit Egyptian National ID and Egyptian Phone Numbers', () => {
  const scrubber = new ClinicalScrubber();

  const textWithNationalId = 'Patient national ID is 29805121234567 registered in Giza';
  const scrubbed1 = scrubber.scrubString(textWithNationalId);
  assert.ok(!scrubbed1.includes('29805121234567'), 'Raw national ID must be removed');
  assert.ok(scrubbed1.includes('[REDACTED_NATIONAL_ID]'), 'Must replace with placeholder');

  const textWithPhone = 'Emergency contact is 01012345678 or +201198765432';
  const scrubbed2 = scrubber.scrubString(textWithPhone);
  assert.ok(!scrubbed2.includes('01012345678'), 'Local mobile must be removed');
  assert.ok(!scrubbed2.includes('+201198765432'), 'International mobile must be removed');
  assert.ok(scrubbed2.includes('[REDACTED_PHONE]'));
});

test('Scrubber: Redacts Arabic and English clinical symptoms, diagnoses, and vitals', () => {
  const scrubber = new ClinicalScrubber();

  // Arabic Symptoms & Diagnoses
  const arabicClinicalText = 'المريض يعاني من سعال حاد مع ضيق تنفس واشتباه أزمة قلبية وضغط دم مرتفع 160/100';
  const scrubbedAr = scrubber.scrubString(arabicClinicalText);
  assert.ok(!scrubbedAr.includes('سعال'), 'Arabic symptom must be scrubbed');
  assert.ok(!scrubbedAr.includes('ضيق تنفس'), 'Arabic dyspnea must be scrubbed');
  assert.ok(!scrubbedAr.includes('أزمة قلبية'), 'Arabic cardiac arrest must be scrubbed');
  assert.ok(!scrubbedAr.includes('160/100'), 'Blood pressure reading must be scrubbed');
  assert.ok(scrubbedAr.includes('[REDACTED_SYMPTOM]'));
  assert.ok(scrubbedAr.includes('[REDACTED_BP]'));

  // English Symptoms, Vitals & Medications
  const engClinicalText = 'Patient reports severe cough, fever, chest pain. SpO2 92%, BP 150/95. Prescribed insulin and paracetamol.';
  const scrubbedEn = scrubber.scrubString(engClinicalText);
  assert.ok(!scrubbedEn.includes('cough'), 'English cough must be scrubbed');
  assert.ok(!scrubbedEn.includes('chest pain'), 'Chest pain must be scrubbed');
  assert.ok(!scrubbedEn.includes('SpO2 92%'), 'SpO2 vital must be scrubbed');
  assert.ok(!scrubbedEn.includes('insulin'), 'Insulin medication must be scrubbed');
  assert.ok(!scrubbedEn.includes('paracetamol'), 'Paracetamol must be scrubbed');
  assert.ok(scrubbedEn.includes('[REDACTED_MEDICATION]'));
  assert.ok(scrubbedEn.includes('[REDACTED_SPO2]'));
});

test('Scrubber: Deep recursive object traversal masks sensitive PHI keys without mutating original object', () => {
  const scrubber = new ClinicalScrubber();

  const originalPayload = {
    patientId: 'pat_real_12345',
    nationalId: '29501011234567',
    doctorNotes: 'Patient has uncontrolled diabetes and high blood sugar',
    clinicalData: {
      symptoms: ['كحة', 'حمى', 'vomiting'],
      vitals: {
        bloodPressure: '140/90',
        heartRate: '95 bpm'
      },
      prescriptions: [
        { medication: 'metformin', dosage: '500mg' }
      ]
    },
    systemMeta: {
      serverHost: 'node-pod-giza-1',
      statusCode: 200
    }
  };

  const scrubbed = scrubber.scrubObject(originalPayload);

  // Assert original object wasn't mutated
  assert.equal(originalPayload.nationalId, '29501011234567');
  assert.equal(originalPayload.clinicalData.vitals.bloodPressure, '140/90');

  // Assert scrubbed clone is sanitized
  assert.ok(scrubbed.patientId.startsWith('pat_'), 'Patient ID must be pseudonymized');
  assert.notEqual(scrubbed.patientId, 'pat_real_12345');
  assert.equal(scrubbed.nationalId, '[REDACTED_CLINICAL_DATA]');
  assert.equal(scrubbed.doctorNotes, '[REDACTED_CLINICAL_DATA]');
  assert.equal(scrubbed.clinicalData.symptoms, '[REDACTED_CLINICAL_DATA]');
  assert.equal(scrubbed.clinicalData.vitals, '[REDACTED_CLINICAL_DATA]');
  assert.equal(scrubbed.clinicalData.prescriptions, '[REDACTED_CLINICAL_DATA]');
  assert.equal(scrubbed.systemMeta.serverHost, 'node-pod-giza-1', 'Technical metadata must be preserved');
});

test('Scrubber: Runtime assertZeroPhi throws on leaked PHI and passes on sanitized data', () => {
  const scrubber = new ClinicalScrubber();

  // Passing case
  const safeData = {
    timestamp: '2026-10-18T17:00:00.000Z',
    status: 'SUCCESS',
    requestId: 'req_12345',
    durationMs: 42
  };
  assert.doesNotThrow(() => scrubber.assertZeroPhi(safeData, 'Safe Log Check'));

  // Failing cases: National ID
  assert.throws(
    () => scrubber.assertZeroPhi({ ssn: '29801011234567' }, 'SSN Check'),
    /CRITICAL_PHI_LEAK/
  );

  // Failing cases: Phone number
  assert.throws(
    () => scrubber.assertZeroPhi('Contact user at 01012345678', 'Phone Check'),
    /CRITICAL_PHI_LEAK/
  );

  // Failing cases: Acute clinical symptom
  assert.throws(
    () => scrubber.assertZeroPhi('Patient arrived with أزمة قلبية', 'Clinical Check'),
    /CRITICAL_PHI_LEAK/
  );
});

test('Stream A: TechnicalOpsLogger writes sanitized JSON logs and enforces Zero-PHI', () => {
  const memoryLogs = [];
  const fakeStream = {
    write: (chunk) => memoryLogs.push(chunk)
  };

  const opsLogger = new TechnicalOpsLogger({
    sinkStream: fakeStream,
    logLevel: 'debug'
  });

  // Log an info event with mixed technical and clinical data
  opsLogger.info('User action performed on record', {
    requestId: 'req_alpha_99',
    clinicId: 'clinic_cairo_central',
    symptoms: ['كحة مستمرة', 'fever'],
    patientPhone: '01012345678',
    latencyMs: 18.5
  });

  assert.equal(memoryLogs.length, 1);
  const logEntry = JSON.parse(memoryLogs[0]);

  assert.equal(logEntry.stream, 'TECHNICAL_OPERATIONS');
  assert.equal(logEntry.level, 'INFO');
  assert.equal(logEntry.meta.requestId, 'req_alpha_99');
  assert.ok(logEntry.meta.clinicId.startsWith('clinic_'), 'Clinic ID must be hashed');
  assert.equal(logEntry.meta.symptoms, '[REDACTED_CLINICAL_DATA]');
  assert.equal(logEntry.meta.patientPhone, '[REDACTED_PHONE]');
  assert.equal(logEntry.meta.latencyMs, 18.5);
});

test('Stream A: Express HTTP middleware records request metrics without dumping clinical bodies', (t, done) => {
  const memoryLogs = [];
  const fakeStream = {
    write: (chunk) => memoryLogs.push(chunk)
  };

  const opsLogger = new TechnicalOpsLogger({
    sinkStream: fakeStream,
    logLevel: 'info'
  });

  const middleware = opsLogger.httpMiddleware();

  // Mock Express req, res, next
  const listeners = {};
  const req = {
    method: 'POST',
    path: '/api/assistant/chat',
    baseUrl: '',
    headers: { 'x-forwarded-for': '197.35.12.98' },
    body: {
      symptoms: 'ألم حاد بالصدر مع تعرق',
      nationalId: '29801011234567'
    }
  };

  const res = {
    statusCode: 200,
    setHeader: (k, v) => {},
    on: (evt, cb) => { listeners[evt] = cb; }
  };

  middleware(req, res, () => {
    // Simulate request completing after 15ms
    setTimeout(() => {
      if (listeners['finish']) listeners['finish']();

      assert.equal(memoryLogs.length, 1);
      const logEntry = JSON.parse(memoryLogs[0]);

      assert.equal(logEntry.meta.method, 'POST');
      assert.equal(logEntry.meta.path, '/api/assistant/chat');
      assert.equal(logEntry.meta.statusCode, 200);
      assert.ok(logEntry.meta.clientIpHash.startsWith('ip_'));
      assert.equal(logEntry.meta.body, undefined, 'Raw request body must NEVER be logged in HTTP stream');

      done();
    }, 15);
  });
});

test('Stream B: ClinicalAuditVault performs AES-256-GCM encryption & maintains Merkle hash chain', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clinical_vault_test_'));
  const vaultPath = path.join(tempDir, 'clinical_audit_vault.enc');

  const vault = new ClinicalAuditVault({
    vaultPath,
    masterKey: 'test_super_secret_audit_key_32_bytes_long_1234'
  });

  // 1. Log Clinical Event 1
  const rec1 = vault.logClinicalEvent({
    actionType: 'AI_CLINICAL_TRIAGE_RUN',
    actor: { id: 'doc_sarah_10', role: 'CONSULTANT_PULMONOLOGIST', clinicId: 'cairo_chest_clinic' },
    patientId: 'pat_ahmed_2026',
    clinicalData: {
      chiefComplaint: 'ضيق تنفس حاد',
      vitals: { spo2: '89%', bp: '150/95' },
      triageScore: 'CRITICAL_AMBULANCE_123'
    },
    legalBasis: 'EXPLICIT_CONSENT_LAW_151_ART_12',
    reason: 'Acute respiratory emergency intake'
  });

  assert.equal(rec1.sequence, 1);
  assert.equal(rec1.prevRecordHash, '0000000000000000000000000000000000000000000000000000000000000000');
  assert.ok(rec1.ciphertext);
  assert.ok(rec1.iv);
  assert.ok(rec1.authTag);

  // 2. Log Clinical Event 2 (Chained to Event 1)
  const rec2 = vault.logClinicalEvent({
    actionType: 'PRESCRIPTION_DISPATCHED',
    actor: { id: 'doc_sarah_10', role: 'CONSULTANT_PULMONOLOGIST', clinicId: 'cairo_chest_clinic' },
    patientId: 'pat_ahmed_2026',
    clinicalData: {
      medication: 'Clexane',
      dosage: '40mg SC'
    },
    reason: 'Emergency anticoagulation'
  });

  assert.equal(rec2.sequence, 2);
  assert.equal(rec2.prevRecordHash, rec1.recordHash, 'Event 2 must point to Event 1 hash');

  // 3. Verify Chain Integrity
  const integrity = vault.verifyChainIntegrity();
  assert.equal(integrity.isValid, true);
  assert.equal(integrity.recordCount, 2);
  assert.equal(integrity.status, 'CHAIN_INTACT');

  // 4. Decrypt and verify original clinical data (DPO Access)
  const decryptedEvents = vault.readDecryptedEvents({ authorizedDpoToken: 'test_token' });
  assert.equal(decryptedEvents.length, 2);
  assert.equal(decryptedEvents[0].decryptedPayload.clinicalData.chiefComplaint, 'ضيق تنفس حاد');
  assert.equal(decryptedEvents[0].decryptedPayload.clinicalData.vitals.spo2, '89%');
  assert.equal(decryptedEvents[1].decryptedPayload.clinicalData.medication, 'Clexane');

  // Cleanup
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('Stream B: Tamper Evidence: Altering a single byte in the encrypted ledger breaks chain integrity', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clinical_tamper_test_'));
  const vaultPath = path.join(tempDir, 'clinical_audit_vault.enc');

  const vault = new ClinicalAuditVault({
    vaultPath,
    masterKey: 'test_key_tamper_detection_2026'
  });

  vault.logClinicalEvent({
    actionType: 'EHR_RECORD_VIEWED',
    actor: { id: 'nurse_mona', role: 'NURSE' },
    patientId: 'pat_001',
    clinicalData: { notes: 'Routine check' }
  });

  vault.logClinicalEvent({
    actionType: 'EHR_RECORD_UPDATED',
    actor: { id: 'doctor_tarek', role: 'DOCTOR' },
    patientId: 'pat_001',
    clinicalData: { notes: 'Prescription adjusted' }
  });

  // Verify initial integrity is intact
  assert.equal(vault.verifyChainIntegrity().isValid, true);

  // Tamper with the ledger file directly (simulate an insider threat or attacker modifying disk)
  const rawContent = fs.readFileSync(vaultPath, 'utf8');
  const tamperedContent = rawContent.replace('EHR_RECORD_VIEWED', 'EHR_RECORD_DELETED');
  fs.writeFileSync(vaultPath, tamperedContent, 'utf8');

  // Re-verify: must fail immediately!
  const tamperCheck = vault.verifyChainIntegrity();
  assert.equal(tamperCheck.isValid, false, 'Tampered ledger must fail integrity check');
  assert.ok(tamperCheck.error.includes('Tampered record detected') || tamperCheck.error.includes('Broken chain link'));

  // Cleanup
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('Error Sanitization: Strips clinical details from error messages and routes secrets to vault', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'error_sanitization_test_'));
  const vaultPath = path.join(tempDir, 'clinical_audit_vault.enc');

  const vault = new ClinicalAuditVault({
    vaultPath,
    masterKey: 'error_audit_key_32_bytes_long_1234'
  });

  const clinicalError = new Error('Database mutation failed: Patient 29801011234567 with severe أزمة قلبية cannot be prescribed insulin 500mg');
  clinicalError.statusCode = 500;

  const sanitized = sanitizeErrorForOps(clinicalError, {
    clinicalVault: vault,
    context: { patientId: 'pat_998', clinicId: 'cairo_heart_center' }
  });

  // Check Ops Sanitized Output
  assert.ok(sanitized.errorRef.startsWith('err_sec_'));
  assert.ok(!sanitized.sanitizedMessage.includes('29801011234567'), 'National ID must be removed from ops error message');
  assert.ok(!sanitized.sanitizedMessage.includes('أزمة قلبية'), 'Cardiac symptom must be removed');
  assert.ok(!sanitized.sanitizedMessage.includes('insulin'), 'Medication must be removed');
  assert.ok(sanitized.sanitizedMessage.includes('[REDACTED_NATIONAL_ID]'));
  assert.ok(sanitized.sanitizedMessage.includes('[REDACTED_DIAGNOSIS]'));
  assert.ok(sanitized.sanitizedMessage.includes('[REDACTED_MEDICATION]'));

  // Verify that the vault captured the detailed incident
  const vaultEvents = vault.readDecryptedEvents({ authorizedDpoToken: 'dpo_token' });
  assert.equal(vaultEvents.length, 1);
  assert.equal(vaultEvents[0].actionType, 'CLINICAL_SYSTEM_ERROR_CAPTURED');
  assert.ok(vaultEvents[0].decryptedPayload.clinicalData.rawErrorMessage.includes('29801011234567'));

  // Cleanup
  fs.rmSync(tempDir, { recursive: true, force: true });
});
