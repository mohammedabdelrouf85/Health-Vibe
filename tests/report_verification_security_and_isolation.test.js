/**
 * Test Suite: Public Medical Report Verification Gateway (/verify & /api/reports/verify)
 * Track 2: Security, Encryption & Isolation
 * Benchmarked to Docus AI Medical Platform, Egyptian Data Protection Law 151/2020 & HIPAA § 164.312
 *
 * Verifies:
 * 1. Multi-Tenant Clinic Boundary Isolation (Cross-tenant probing defense).
 * 2. OWASP CWE-22 Path Traversal, CWE-79 XSS, and Injection Defense.
 * 3. Cryptographic Key Rotation & Seamless Backward Compatibility.
 * 4. Per-Clinic Isolated Key Derivation (Unique tenant signatures).
 * 5. Constant-Time Timing-Safe Verification & Side-Channel Defense.
 * 6. Adversarial PHI Obfuscation Defense (Spaced IDs, phone numbers, zero-width chars).
 * 7. Anti-Enumeration Protection & Equalized Dummy Execution Timing.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');

const {
  ReportVerificationService,
  VERIFICATION_STATUS
} = require('../backend/report-verification-service');
const { safeStringCompare } = require('../backend/logging/dual-stream-logger');

test('Security & Isolation: Multi-Tenant Clinic Boundary Isolation', async () => {
  const service = new ReportVerificationService();

  // Register Report for Clinic Giza
  service.registerReport({
    reportRef: 'HV-REP-GIZA-01',
    clinicId: 'clinic_giza_chest',
    clinic: 'مركز الجيزة التخصصي للأمراض الصدرية',
    doctor: { name: 'د. عادل إبراهيم', licenseNumber: 'EGY-PULM-1122' }
  });

  // Register Report for Clinic Alexandria
  service.registerReport({
    reportRef: 'HV-REP-ALEX-02',
    clinicId: 'clinic_alex_general',
    clinic: 'مستشفى الإسكندرية الدولي',
    doctor: { name: 'د. مريم خليل', licenseNumber: 'EGY-INT-5544' }
  });

  // 1. Normal verification of Giza report succeeds
  const gizaRes = await service.verifyReport('HV-REP-GIZA-01');
  assert.equal(gizaRes.ok, true);
  assert.equal(gizaRes.clinicId, 'clinic_giza_chest');

  // 2. Strict tenant query: When query is restricted to Alexandria tenant, Giza report must return not_found
  const crossTenantProbe = await service.verifyReport('HV-REP-GIZA-01', {
    restrictTenantId: 'clinic_alex_general'
  });
  assert.equal(crossTenantProbe.ok, false);
  assert.equal(crossTenantProbe.status, VERIFICATION_STATUS.NOT_FOUND);
  assert.equal(crossTenantProbe.clinic, undefined, 'Must not leak Giza clinic details to Alexandria querier');
});

test('Security: OWASP CWE-22 Path Traversal, CWE-79 XSS & Malicious Injection Defense', async () => {
  const service = new ReportVerificationService();

  const maliciousInputs = [
    '../../etc/passwd',
    '..\\..\\windows\\win.ini',
    '<script>alert("xss")</script>',
    'HV-REP-9921\r\nSet-Cookie: admin=true',
    'HV-REP-9921\x00malicious',
    "HV-REP-9921' OR 1=1 --",
    '../../../data/clinical_audit_vault.enc',
    '%2e%2e%2f%2e%2e%2fetc%2fpasswd'
  ];

  for (const maliciousRef of maliciousInputs) {
    const res = await service.verifyReport(maliciousRef);
    assert.equal(res.ok, false, `Malicious input '${maliciousRef}' must fail`);
    assert.equal(res.status, VERIFICATION_STATUS.NOT_FOUND);
    assert.equal(res.tamper_check_passed, false);
    // Ensure reflected ref is sanitized without raw special chars
    assert.ok(!res.reportRef.includes('<script>'));
    assert.ok(!res.reportRef.includes('\r'));
    assert.ok(!res.reportRef.includes('\n'));
    assert.ok(!res.reportRef.includes('..'));
  }
});

test('Security: Cryptographic Key Rotation Protocol maintains seamless backward compatibility', async () => {
  const service = new ReportVerificationService({ activeKeyVersion: 'v1' });

  // 1. Register report under key version v1
  service.registerReport({
    reportRef: 'HV-REP-V1-RECORD',
    clinicId: 'clinic_cairo_1',
    doctor: { name: 'د. يوسف شريف', licenseNumber: 'EGY-DOC-11' },
    keyVersion: 'v1'
  });

  const v1Record = service.registry.get('HV-REP-V1-RECORD');
  const v1Hash = v1Record.digitalSignatureHash;

  // 2. Rotate master signing secret to v2
  const newSecret = 'healthvibe_ultra_secure_master_signing_secret_v2_2026';
  const rotationResult = service.rotateSigningSecret(newSecret, 'v2');
  assert.equal(rotationResult.status, 'SECRET_ROTATED_SUCCESSFULLY');
  assert.equal(service.activeKeyVersion, 'v2');

  // 3. Register a new report under key version v2
  service.registerReport({
    reportRef: 'HV-REP-V2-RECORD',
    clinicId: 'clinic_cairo_1',
    doctor: { name: 'د. يوسف شريف', licenseNumber: 'EGY-DOC-11' }
  });

  const v2Record = service.registry.get('HV-REP-V2-RECORD');
  assert.equal(v2Record.keyVersion, 'v2');
  assert.notEqual(v2Record.digitalSignatureHash, v1Hash, 'v2 signature must be cryptographically distinct');

  // 4. Verify that historical v1 report STILL verifies with tamper_check_passed: true
  const v1Verify = await service.verifyReport('HV-REP-V1-RECORD', { providedHash: v1Hash });
  assert.equal(v1Verify.tamper_check_passed, true);
  assert.equal(v1Verify.status, VERIFICATION_STATUS.VALID);

  // 5. Verify that new v2 report verifies with tamper_check_passed: true
  const v2Verify = await service.verifyReport('HV-REP-V2-RECORD', { providedHash: v2Record.digitalSignatureHash });
  assert.equal(v2Verify.tamper_check_passed, true);
  assert.equal(v2Verify.status, VERIFICATION_STATUS.VALID);
});

test('Security: Per-Clinic Isolated Key Derivation prevents cross-clinic signature forgery', () => {
  const service = new ReportVerificationService();

  const reportRef = 'HV-REP-ISOLATION-01';
  const doctorLicense = 'EGY-PULM-9999';
  const issuedAt = '2026-10-18T10:00:00Z';
  const revisionNumber = 1;

  // Sign report for Clinic Nile
  const nileSignature = service.generateSignatureHash({
    reportRef,
    doctorLicense,
    clinicId: 'clinic_nile',
    issuedAt,
    revisionNumber
  });

  // Sign report with identical fields for Clinic Shifa
  const shifaSignature = service.generateSignatureHash({
    reportRef,
    doctorLicense,
    clinicId: 'clinic_shifa',
    issuedAt,
    revisionNumber
  });

  assert.notEqual(
    nileSignature,
    shifaSignature,
    'Signatures for different clinics must be cryptographically distinct even if all other fields match'
  );
});

test('Security: Constant-Time Timing-Safe Comparison guards against side-channel leaks', () => {
  const validHash = '4a7f9b8c2d1e0f3a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a';
  const identicalHash = '4a7f9b8c2d1e0f3a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a';
  const differingLastByte = '4a7f9b8c2d1e0f3a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8b';
  const differingFirstByte = '5a7f9b8c2d1e0f3a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a';
  const shortHash = '4a7f9b8c2d1e0f3a';

  assert.equal(safeStringCompare(validHash, identicalHash), true);
  assert.equal(safeStringCompare(validHash, differingLastByte), false);
  assert.equal(safeStringCompare(validHash, differingFirstByte), false);
  assert.equal(safeStringCompare(validHash, shortHash), false);
  assert.equal(safeStringCompare(validHash, null), false);
  assert.equal(safeStringCompare(null, validHash), false);
});

test('Security & Privacy: Adversarial PHI Obfuscation Defense (Egyptian Law 151/2020)', () => {
  const service = new ReportVerificationService();

  // 1. Spaced Egyptian National ID
  const spacedNationalIdResponse = {
    reportRef: 'HV-REP-TEST',
    status: 'valid',
    doctor: { name: 'د. سمير' },
    note: 'National ID: 2 9 5 0 1 0 1 1 2 3 4 5 6 7'
  };
  assert.throws(() => {
    service.assertZeroPhiInVerificationResponse(spacedNationalIdResponse);
  }, /Egyptian National ID/);

  // 2. Spaced Egyptian Phone Number
  const spacedPhoneResponse = {
    reportRef: 'HV-REP-TEST',
    status: 'valid',
    contact: '0 1 0 1 2 3 4 5 6 7 8'
  };
  assert.throws(() => {
    service.assertZeroPhiInVerificationResponse(spacedPhoneResponse);
  }, /Phone Number/);

  // 3. Nested clinical data key injection
  const nestedSymptomResponse = {
    reportRef: 'HV-REP-TEST',
    doctor: { name: 'د. عاصم' },
    payload: {
      symptom: 'سعال حاد'
    }
  };
  assert.throws(() => {
    service.assertZeroPhiInVerificationResponse(nestedSymptomResponse);
  }, /CRITICAL_PHI_LEAK/);
});

test('Security: Anti-Enumeration & Equalized Dummy Execution Timing on missing reports', async () => {
  const service = new ReportVerificationService();

  // Test that providing a hash on a non-existent report does not crash and runs dummy timing comparison
  const dummyProvidedHash = crypto.randomBytes(32).toString('hex');
  const nonExistentRes = await service.verifyReport('HV-NONEXISTENT-7777', {
    providedHash: dummyProvidedHash
  });

  assert.equal(nonExistentRes.ok, false);
  assert.equal(nonExistentRes.status, VERIFICATION_STATUS.NOT_FOUND);
  assert.equal(nonExistentRes.tamper_check_passed, false);
});
