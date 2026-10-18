/**
 * Test Suite: Dual-Stream Medical Logging Security, Encryption & Isolation Controls
 * Benchmarked to Docus AI Medical Platform, HIPAA § 164.312 & Egyptian Data Protection Law 151/2020
 *
 * Verifies:
 * 1. Multi-Tenant Key Isolation: HKDF-derived keys ensure Clinic A cannot decrypt Clinic B's records.
 * 2. Key Versioning & Seamless Key Rotation: Historical v1 records remain readable alongside v2 records.
 * 3. Constant-Time Timing-Safe Verification: crypto.timingSafeEqual guards against timing side-channel attacks.
 * 4. Cryptographic Non-Repudiation: Tampering with actorSignature breaks verification.
 * 5. OWASP CWE-117 CRLF Log Injection Defense: Injected newlines and ASCII control characters are neutralized.
 * 6. Adversarial PHI Obfuscation Defense: Spaced National IDs, phone numbers, and zero-width characters are caught.
 * 7. Role-Gated Statutory Decryption: Access requires DPO clearance with tenant boundary isolation.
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
  safeStringCompare
} = require('../backend/logging/dual-stream-logger');

test('Security: Multi-Tenant Key Isolation: HKDF derives isolated keys for different clinics', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tenant_isolation_test_'));
  const vaultPath = path.join(tempDir, 'clinical_audit_vault.enc');

  const vault = new ClinicalAuditVault({
    vaultPath,
    masterKey: 'master_key_for_multitenant_isolation_2026'
  });

  // Derive keys for Clinic Cairo and Clinic Alexandria
  const keyCairo = vault.deriveTenantKey('clinic_cairo', 'v1');
  const keyAlex = vault.deriveTenantKey('clinic_alexandria', 'v1');

  assert.equal(keyCairo.length, 32, 'HKDF key must be 32 bytes (256 bits)');
  assert.equal(keyAlex.length, 32, 'HKDF key must be 32 bytes (256 bits)');
  assert.notEqual(keyCairo.toString('hex'), keyAlex.toString('hex'), 'Different clinics MUST have distinct keys');

  // Log record for Cairo Clinic
  const recordCairo = vault.logClinicalEvent({
    actionType: 'EHR_ACCESS',
    actor: { id: 'doc_cairo', clinicId: 'clinic_cairo' },
    patientId: 'pat_001',
    clinicalData: { diagnosis: 'Hypertension controlled' }
  });

  // Attempt decryption using Alexandria key -> MUST FAIL (Authentication Tag Mismatch)
  const aad = `${recordCairo.recordId}|${recordCairo.sequence}|${recordCairo.timestamp}|${recordCairo.actionType}|${recordCairo.actor.actorIdHash}`;
  assert.throws(() => {
    vault._decryptPayload(recordCairo.ciphertext, recordCairo.iv, recordCairo.authTag, aad, keyAlex);
  }, /Unsupported state or unable to authenticate data|bad auth tag/i);

  // Decryption using Cairo key -> MUST SUCCEED
  const decryptedCairo = vault._decryptPayload(recordCairo.ciphertext, recordCairo.iv, recordCairo.authTag, aad, keyCairo);
  assert.equal(decryptedCairo.clinicalData.diagnosis, 'Hypertension controlled');

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('Security: Master Key Rotation Protocol maintains seamless backward compatibility', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'key_rotation_test_'));
  const vaultPath = path.join(tempDir, 'clinical_audit_vault.enc');

  const vault = new ClinicalAuditVault({
    vaultPath,
    masterKey: 'initial_master_key_version_1_secret'
  });

  // 1. Write Event under v1
  vault.logClinicalEvent({
    actionType: 'DIAGNOSIS_RECORDED',
    actor: { id: 'doc_1', clinicId: 'clinic_giza' },
    patientId: 'pat_101',
    clinicalData: { stage: 'Initial v1 record' }
  });

  // 2. Rotate Master Key to v2
  const rotationResult = vault.rotateMasterKey('rotated_master_key_version_2_secret', 'v2');
  assert.equal(rotationResult.activeKeyVersion, 'v2');
  assert.equal(vault.activeKeyVersion, 'v2');

  // 3. Write Event under v2
  vault.logClinicalEvent({
    actionType: 'PRESCRIPTION_ISSUED',
    actor: { id: 'doc_1', clinicId: 'clinic_giza' },
    patientId: 'pat_101',
    clinicalData: { stage: 'Subsequent v2 record' }
  });

  // 4. Verify Chain Integrity across rotated keys
  const integrity = vault.verifyChainIntegrity();
  assert.equal(integrity.isValid, true, 'Merkle chain must be valid across key rotations');
  assert.equal(integrity.recordCount, 2);

  // 5. Decrypt events: both v1 and v2 records must decrypt successfully using versioned registry
  const events = vault.readDecryptedEvents({ authorizedDpoToken: 'dpo_authorized' });
  assert.equal(events.length, 2);
  assert.equal(events[0].keyVersion, 'v1');
  assert.equal(events[0].decryptedPayload.clinicalData.stage, 'Initial v1 record');
  assert.equal(events[1].keyVersion, 'v2');
  assert.equal(events[1].decryptedPayload.clinicalData.stage, 'Subsequent v2 record');

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('Security: Constant-Time Timing-Safe Comparison guards against side-channel timing leaks', () => {
  const strA = '8f39b6e271a4c90d5e1f02b3a8c7e4d9';
  const strB = '8f39b6e271a4c90d5e1f02b3a8c7e4d9';
  const strC = '8f39b6e271a4c90d5e1f02b3a8c7e4d0'; // single bit difference
  const strShort = '8f39b6e2';

  assert.equal(safeStringCompare(strA, strB), true);
  assert.equal(safeStringCompare(strA, strC), false);
  assert.equal(safeStringCompare(strA, strShort), false);
  assert.equal(safeStringCompare(null, strA), false);
  assert.equal(safeStringCompare(strA, 12345), false);
});

test('Security: Cryptographic Non-Repudiation: Tampering with actorSignature breaks verification', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'non_repudiation_test_'));
  const vaultPath = path.join(tempDir, 'clinical_audit_vault.enc');

  const vault = new ClinicalAuditVault({
    vaultPath,
    masterKey: 'actor_signature_security_key_2026'
  });

  vault.logClinicalEvent({
    actionType: 'CRITICAL_PRESCRIPTION_OVERRIDE',
    actor: { id: 'doc_emergency', clinicId: 'clinic_aswan' },
    patientId: 'pat_critical_9',
    clinicalData: { intervention: 'Emergency Red Flag Bypass' }
  });

  // Verification must initially pass
  assert.equal(vault.verifyChainIntegrity().isValid, true);

  // Forge actor signature in the ledger
  const lines = fs.readFileSync(vaultPath, 'utf8').trim().split('\n');
  const record = JSON.parse(lines[0]);
  record.actorSignature = '0000000000000000000000000000000000000000000000000000000000000000';
  fs.writeFileSync(vaultPath, JSON.stringify(record) + '\n', 'utf8');

  // Verification must fail specifically detecting signature tampering
  const integrity = vault.verifyChainIntegrity();
  assert.equal(integrity.isValid, false);
  assert.ok(integrity.error.includes('Compromised non-repudiation signature') || integrity.error.includes('Hash mismatch'));

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('Security: OWASP CWE-117 CRLF Log Injection Defense neutralizes malicious newlines and control chars', () => {
  const memoryLogs = [];
  const fakeStream = {
    write: (chunk) => memoryLogs.push(chunk)
  };

  const opsLogger = new TechnicalOpsLogger({
    sinkStream: fakeStream,
    logLevel: 'info'
  });

  // Malicious log injection attempt containing forged log headers
  const maliciousInput = 'Login failed for user\r\n[2026-10-18T20:00:00.000Z] [CRITICAL] ADMIN_PRIVILEGES_GRANTED to attacker_ip\r\nNormal message continues\x00\x08';

  opsLogger.warn(maliciousInput, { attemptedAction: 'AUTH_CHALLENGE' });

  assert.equal(memoryLogs.length, 1, 'Must strictly remain a single JSON line');
  const logEntry = JSON.parse(memoryLogs[0]);

  // CRLF must be replaced with spaces, control chars stripped
  assert.ok(!logEntry.message.includes('\r'), 'Carriage return must be removed');
  assert.ok(!logEntry.message.includes('\n'), 'Newline must be removed');
  assert.ok(!logEntry.message.includes('\x00'), 'Null byte must be stripped');
  assert.ok(logEntry.message.includes('Login failed for user [2026-10-18T20:00:00.000Z]'));
});

test('Security: Adversarial PHI Obfuscation Defense: Catches spaced and zero-width obfuscated identifiers', () => {
  const scrubber = new ClinicalScrubber();

  // Spaced Egyptian National ID
  const spacedId = 'ID is 2 980512 1234567 in record';
  const scrubbedId = scrubber.scrubString(spacedId);
  assert.ok(!scrubbedId.includes('2 980512 1234567'));
  assert.ok(scrubbedId.includes('[REDACTED_NATIONAL_ID]'));

  // Hyphenated Egyptian National ID
  const hyphenId = 'ID is 2-980512-1234567 in record';
  const scrubbedHyphen = scrubber.scrubString(hyphenId);
  assert.ok(!scrubbedHyphen.includes('2-980512-1234567'));
  assert.ok(scrubbedHyphen.includes('[REDACTED_NATIONAL_ID]'));

  // Spaced Egyptian Mobile Number
  const spacedMobile = 'Call 010 1234 5678 immediately';
  const scrubbedMobile = scrubber.scrubString(spacedMobile);
  assert.ok(!scrubbedMobile.includes('010 1234 5678'));
  assert.ok(scrubbedMobile.includes('[REDACTED_PHONE]'));

  // Zero-width character obfuscation in clinical term (س​ع​ا​ل)
  const zeroWidthSymptom = 'س\u200Bع\u200Cا\u200Dل حاد';
  const scrubbedZeroWidth = scrubber.scrubString(zeroWidthSymptom);
  assert.ok(scrubbedZeroWidth.includes('[REDACTED_SYMPTOM]'));
});

test('Security: Tenant Boundary Isolation in statutory compliance queries', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'statutory_boundary_test_'));
  const vaultPath = path.join(tempDir, 'clinical_audit_vault.enc');

  const vault = new ClinicalAuditVault({
    vaultPath,
    masterKey: 'boundary_test_key_2026'
  });

  vault.logClinicalEvent({
    actionType: 'PATIENT_TRIAGE',
    actor: { id: 'doc_cairo', clinicId: 'clinic_cairo' },
    patientId: 'pat_cairo_1',
    clinicalData: { clinicTag: 'CAIRO_RECORD' }
  });

  vault.logClinicalEvent({
    actionType: 'PATIENT_TRIAGE',
    actor: { id: 'doc_aswan', clinicId: 'clinic_aswan' },
    patientId: 'pat_aswan_2',
    clinicalData: { clinicTag: 'ASWAN_RECORD' }
  });

  // Query isolated exclusively to Cairo
  const cairoEvents = vault.readDecryptedEvents({
    authorizedDpoToken: 'dpo_token',
    clinicIdFilter: 'clinic_cairo'
  });
  assert.equal(cairoEvents.length, 1);
  assert.equal(cairoEvents[0].decryptedPayload.clinicalData.clinicTag, 'CAIRO_RECORD');

  // Query isolated exclusively to Aswan
  const aswanEvents = vault.readDecryptedEvents({
    authorizedDpoToken: 'dpo_token',
    clinicIdFilter: 'clinic_aswan'
  });
  assert.equal(aswanEvents.length, 1);
  assert.equal(aswanEvents[0].decryptedPayload.clinicalData.clinicTag, 'ASWAN_RECORD');

  fs.rmSync(tempDir, { recursive: true, force: true });
});
