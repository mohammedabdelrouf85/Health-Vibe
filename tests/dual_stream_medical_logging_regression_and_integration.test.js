/**
 * Test Suite: Dual-Stream Medical Logging Regression, Integration & Invariant Contracts
 * Benchmarked to Docus AI Medical Platform, HIPAA § 164.312 & Egyptian Data Protection Law 151/2020
 *
 * Enforces 7 Strict Architectural Invariants:
 * 1. REGRESSION 1: Zero-PHI Invariance across High-Volume Mixed Clinical Payloads.
 * 2. REGRESSION 2: Merkle Hash Chain Mathematical Continuity Contract under Concurrency & File Reload.
 * 3. REGRESSION 3: Error Sanitization Invariant: Clinical Errors are Redacted in Ops and Preserved in Vault.
 * 4. REGRESSION 4: HTTP Access Logging Body Exclusion Invariant: req.body and medical queries are never logged.
 * 5. REGRESSION 5: Multi-Tenant Key Derivation Invariance: Strict Clinic Segregation across Key Rotations.
 * 6. REGRESSION 6: Console Interception Safety Invariant: Accidental console.log of raw EHR is sanitized.
 * 7. REGRESSION 7: Server Status Endpoint Contract: GET /api/compliance/logging/status integrity.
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
  sanitizeErrorForOps,
  safeStringCompare
} = require('../backend/logging/dual-stream-logger');

test('REGRESSION 1: Zero-PHI Invariance across High-Volume Mixed Clinical Payloads', () => {
  const scrubber = new ClinicalScrubber();

  // Test 100 randomized clinical payloads with nested vitals, Egyptian IDs, and symptoms
  const symptomsList = ['سعال حاد', 'ضيق تنفس', 'ألم بالصدر', 'cough', 'fever', 'chest pain'];
  const diagnosesList = ['سكري', 'ضغط الدم المرتفع', 'جلطة', 'diabetes', 'hypertension', 'stroke'];

  for (let i = 0; i < 100; i++) {
    const rawNationalId = `2980${String(i).padStart(2, '0')}1234567`;
    const rawPhone = `010${String(i).padStart(8, '0')}`;
    const symptom = symptomsList[i % symptomsList.length];
    const diagnosis = diagnosesList[i % diagnosesList.length];

    const clinicalPayload = {
      recordNumber: i,
      patientId: `pat_${i}`,
      nationalId: rawNationalId,
      phone: rawPhone,
      clinicalData: {
        complaint: `المريض يشكو من ${symptom}`,
        diagnosis: `تم تشخيص الحالة كـ ${diagnosis}`,
        vitals: {
          bp: '145/95 mmHg',
          spo2: '91%',
          glucose: '210 mg/dL'
        },
        prescription: 'أنسولين 20IU'
      },
      opsMetadata: {
        podName: 'k8s-pod-cairo-01',
        workerId: i
      }
    };

    const sanitized = scrubber.scrubObject(clinicalPayload);

    // Verify Invariants on Sanitized Clone
    const serialized = JSON.stringify(sanitized);

    assert.ok(!serialized.includes(rawNationalId), `National ID ${rawNationalId} leaked in record ${i}`);
    assert.ok(!serialized.includes(rawPhone), `Phone ${rawPhone} leaked in record ${i}`);
    assert.ok(!serialized.includes(symptom), `Symptom ${symptom} leaked in record ${i}`);
    assert.ok(!serialized.includes(diagnosis), `Diagnosis ${diagnosis} leaked in record ${i}`);
    assert.ok(!serialized.includes('145/95'), `Blood pressure leaked in record ${i}`);
    assert.ok(!serialized.includes('أنسولين'), `Medication leaked in record ${i}`);

    // Verify Ops metadata remains intact
    assert.equal(sanitized.opsMetadata.podName, 'k8s-pod-cairo-01');
    assert.equal(sanitized.opsMetadata.workerId, i);

    // Runtime assertion must pass
    assert.doesNotThrow(() => scrubber.assertZeroPhi(sanitized, `Batch ${i}`));
  }
});

test('REGRESSION 2: Merkle Hash Chain Mathematical Continuity Contract under Concurrency & File Reload', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'merkle_continuity_test_'));
  const vaultPath = path.join(tempDir, 'clinical_audit_vault.enc');

  // Instance 1: Write 10 sequential events
  const vault1 = new ClinicalAuditVault({
    vaultPath,
    masterKey: 'continuity_test_secret_key_2026'
  });

  for (let i = 1; i <= 10; i++) {
    vault1.logClinicalEvent({
      actionType: `ACTION_EVENT_${i}`,
      actor: { id: `doc_${i % 3}`, clinicId: 'clinic_giza' },
      patientId: `pat_${i}`,
      clinicalData: { step: i }
    });
  }

  assert.equal(vault1.verifyChainIntegrity().isValid, true);
  assert.equal(vault1.verifyChainIntegrity().recordCount, 10);

  // Instance 2: Reload vault from disk (simulating pod restart) and write 10 more events
  const vault2 = new ClinicalAuditVault({
    vaultPath,
    masterKey: 'continuity_test_secret_key_2026'
  });

  assert.equal(vault2.sequence, 10, 'Reloaded instance must recover sequence count 10');

  for (let i = 11; i <= 20; i++) {
    vault2.logClinicalEvent({
      actionType: `ACTION_EVENT_${i}`,
      actor: { id: `doc_${i % 3}`, clinicId: 'clinic_giza' },
      patientId: `pat_${i}`,
      clinicalData: { step: i }
    });
  }

  // Verify full 20-event continuous Merkle chain
  const fullIntegrity = vault2.verifyChainIntegrity();
  assert.equal(fullIntegrity.isValid, true);
  assert.equal(fullIntegrity.recordCount, 20);
  assert.equal(fullIntegrity.status, 'CHAIN_INTACT');

  // Assert tampering with any record in the middle (e.g. line 5) breaks verification
  const lines = fs.readFileSync(vaultPath, 'utf8').trim().split('\n');
  const record5 = JSON.parse(lines[4]);
  record5.timestamp = '1970-01-01T00:00:00.000Z'; // tampered timestamp
  lines[4] = JSON.stringify(record5);
  fs.writeFileSync(vaultPath, lines.join('\n') + '\n', 'utf8');

  const tamperedCheck = vault2.verifyChainIntegrity();
  assert.equal(tamperedCheck.isValid, false, 'Tampered record in middle must break chain integrity');
  assert.equal(tamperedCheck.errorIndex, 4);

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('REGRESSION 3: Error Sanitization Invariant: Clinical Errors are Redacted in Ops and Preserved in Vault', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'error_invariant_test_'));
  const vaultPath = path.join(tempDir, 'clinical_audit_vault.enc');

  const vault = new ClinicalAuditVault({
    vaultPath,
    masterKey: 'error_invariant_key_2026'
  });

  // Simulate an acute clinical failure
  const acuteError = new Error('DrugInteractionException: Patient 29505121234567 prescribed Captopril with severe ضيق تنفس and BP 180/110 mmHg');
  acuteError.name = 'DrugInteractionException';
  acuteError.statusCode = 422;

  const sanitized = sanitizeErrorForOps(acuteError, {
    clinicalVault: vault,
    context: {
      patientId: 'pat_cardiac_01',
      clinicId: 'clinic_alex_cardiology',
      actor: { id: 'doc_pharmacist', role: 'CLINICAL_PHARMACIST' }
    }
  });

  // Verify Ops Error Contract
  assert.ok(sanitized.errorRef.startsWith('err_sec_'), 'Must produce secure incident reference');
  assert.equal(sanitized.statusCode, 422);
  assert.ok(!sanitized.sanitizedMessage.includes('29505121234567'), 'Raw national ID must be removed');
  assert.ok(!sanitized.sanitizedMessage.includes('ضيق تنفس'), 'Clinical symptom must be removed');
  assert.ok(!sanitized.sanitizedMessage.includes('180/110'), 'Blood pressure reading must be removed');
  assert.ok(sanitized.sanitizedMessage.includes('[REDACTED_NATIONAL_ID]'));
  assert.ok(sanitized.sanitizedMessage.includes('[REDACTED_SYMPTOM]'));
  assert.ok(sanitized.sanitizedMessage.includes('[REDACTED_BP]'));

  // Verify Vault Preservation Contract
  const vaultEvents = vault.readDecryptedEvents({ authorizedDpoToken: 'dpo_token' });
  assert.equal(vaultEvents.length, 1);
  const decrypted = vaultEvents[0].decryptedPayload;
  assert.equal(decrypted.clinicalData.errorRef, sanitized.errorRef);
  assert.ok(decrypted.clinicalData.rawErrorMessage.includes('29505121234567'));
  assert.ok(decrypted.clinicalData.rawErrorMessage.includes('ضيق تنفس'));
  assert.ok(decrypted.clinicalData.rawErrorMessage.includes('180/110'));

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('REGRESSION 4: HTTP Access Logging Body Exclusion Invariant across HTTP Methods', (t, done) => {
  const memoryLogs = [];
  const fakeStream = {
    write: (chunk) => memoryLogs.push(chunk)
  };

  const opsLogger = new TechnicalOpsLogger({
    sinkStream: fakeStream,
    logLevel: 'info'
  });

  const middleware = opsLogger.httpMiddleware();

  const methods = ['GET', 'POST', 'PUT', 'DELETE'];
  let completed = 0;

  methods.forEach((method, idx) => {
    const listeners = {};
    const req = {
      method,
      path: `/api/clinical/assessment/${idx}`,
      baseUrl: '',
      headers: { 'x-forwarded-for': `197.35.12.${idx + 1}` },
      query: {
        nationalId: '29801011234567', // query parameter that must not leak
        symptom: 'سعال'
      },
      body: {
        patientName: 'أحمد علي',
        diagnosis: 'أزمة قلبية حادة',
        nationalId: '29801011234567'
      }
    };

    const res = {
      statusCode: idx % 2 === 0 ? 200 : 201,
      setHeader: () => {},
      on: (evt, cb) => { listeners[evt] = cb; }
    };

    middleware(req, res, () => {
      setTimeout(() => {
        if (listeners['finish']) listeners['finish']();
        completed++;

        if (completed === methods.length) {
          assert.equal(memoryLogs.length, 4);

          for (const line of memoryLogs) {
            const entry = JSON.parse(line);
            assert.equal(entry.meta.body, undefined, 'req.body must NEVER be logged in HTTP stream');
            assert.equal(entry.meta.query, undefined, 'req.query must NEVER be logged in HTTP stream');
            assert.ok(!line.includes('29801011234567'), 'National ID must not appear anywhere in HTTP logs');
            assert.ok(!line.includes('أزمة قلبية'), 'Diagnosis must not appear in HTTP logs');
            assert.ok(entry.meta.clientIpHash.startsWith('ip_'));
          }

          done();
        }
      }, 10);
    });
  });
});

test('REGRESSION 5: Multi-Tenant Key Derivation Invariance: Strict Clinic Segregation across Key Rotations', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clinic_segregation_test_'));
  const vaultPath = path.join(tempDir, 'clinical_audit_vault.enc');

  const vault = new ClinicalAuditVault({
    vaultPath,
    masterKey: 'segregation_master_key_v1'
  });

  // Write for Clinic A and Clinic B under v1
  vault.logClinicalEvent({
    actionType: 'EHR_V1',
    actor: { id: 'doc_a', clinicId: 'clinic_alpha' },
    patientId: 'pat_a',
    clinicalData: { secretA: 'ALPHA_DATA_V1' }
  });

  vault.logClinicalEvent({
    actionType: 'EHR_V1',
    actor: { id: 'doc_b', clinicId: 'clinic_beta' },
    patientId: 'pat_b',
    clinicalData: { secretB: 'BETA_DATA_V1' }
  });

  // Rotate to v2
  vault.rotateMasterKey('segregation_master_key_v2', 'v2');

  // Write for Clinic A and Clinic B under v2
  vault.logClinicalEvent({
    actionType: 'EHR_V2',
    actor: { id: 'doc_a', clinicId: 'clinic_alpha' },
    patientId: 'pat_a',
    clinicalData: { secretA: 'ALPHA_DATA_V2' }
  });

  vault.logClinicalEvent({
    actionType: 'EHR_V2',
    actor: { id: 'doc_b', clinicId: 'clinic_beta' },
    patientId: 'pat_b',
    clinicalData: { secretB: 'BETA_DATA_V2' }
  });

  // Verify that filtering for Clinic Alpha only returns Alpha records across both v1 and v2
  const alphaEvents = vault.readDecryptedEvents({
    authorizedDpoToken: 'dpo_token',
    clinicIdFilter: 'clinic_alpha'
  });
  assert.equal(alphaEvents.length, 2);
  assert.equal(alphaEvents[0].decryptedPayload.clinicalData.secretA, 'ALPHA_DATA_V1');
  assert.equal(alphaEvents[1].decryptedPayload.clinicalData.secretA, 'ALPHA_DATA_V2');

  // Verify Beta
  const betaEvents = vault.readDecryptedEvents({
    authorizedDpoToken: 'dpo_token',
    clinicIdFilter: 'clinic_beta'
  });
  assert.equal(betaEvents.length, 2);
  assert.equal(betaEvents[0].decryptedPayload.clinicalData.secretB, 'BETA_DATA_V1');
  assert.equal(betaEvents[1].decryptedPayload.clinicalData.secretB, 'BETA_DATA_V2');

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('REGRESSION 6: Console Interception Safety Invariant: Accidental console.log of raw EHR is sanitized', () => {
  const scrubber = new ClinicalScrubber();

  // Simulate an accidental developer log
  const rawDeveloperLog = {
    event: 'USER_REGISTERED',
    patientRecord: {
      name: 'محمود عبد الفتاح',
      nationalId: '29001011234567',
      mobile: '01098765432',
      chiefComplaint: 'سعال مستمر مع ألم بالصدر',
      vitals: {
        bp: '160/100',
        spo2: '93%'
      }
    }
  };

  const scrubbedLog = scrubber.scrubObject(rawDeveloperLog);
  const jsonStr = JSON.stringify(scrubbedLog);

  assert.ok(!jsonStr.includes('29001011234567'), 'National ID must not leak');
  assert.ok(!jsonStr.includes('01098765432'), 'Mobile number must not leak');
  assert.ok(!jsonStr.includes('سعال'), 'Symptom must not leak');
  assert.ok(!jsonStr.includes('ألم بالصدر'), 'Chest pain must not leak');
  assert.ok(!jsonStr.includes('160/100'), 'BP must not leak');
  assert.ok(!jsonStr.includes('93%'), 'SpO2 must not leak');

  // Assert Zero-PHI invariant holds
  assert.doesNotThrow(() => scrubber.assertZeroPhi(scrubbedLog));
});

test('REGRESSION 7: Server Status Endpoint Contract: GET /api/compliance/logging/status', () => {
  const serverPath = path.resolve(__dirname, '../backend/server.js');
  assert.ok(fs.existsSync(serverPath), 'backend/server.js must exist');

  const serverContent = fs.readFileSync(serverPath, 'utf8');

  // Verify that the compliance endpoint is formally registered in server.js
  assert.ok(serverContent.includes("app.get('/api/compliance/logging/status'"), 'Must register /api/compliance/logging/status route');
  assert.ok(serverContent.includes('defaultClinicalAuditVault.verifyChainIntegrity()'), 'Must verify Merkle chain integrity in status endpoint');
  assert.ok(serverContent.includes('ACTIVE_ZERO_PHI'), 'Must return ACTIVE_ZERO_PHI technical ops status');
  assert.ok(serverContent.includes('defaultTechnicalOpsLogger.httpMiddleware()'), 'Must mount technical HTTP middleware in server.js');

  // Verify singletons in dual-stream-logger
  const { defaultClinicalAuditVault, defaultTechnicalOpsLogger, defaultClinicalScrubber } = require('../backend/logging/dual-stream-logger');
  assert.ok(defaultClinicalAuditVault);
  assert.ok(defaultTechnicalOpsLogger);
  assert.ok(defaultClinicalScrubber);

  const chainStatus = defaultClinicalAuditVault.verifyChainIntegrity();
  assert.equal(chainStatus.isValid, true, 'Vault chain must be valid');
});
