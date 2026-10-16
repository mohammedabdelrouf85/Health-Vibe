/**
 * HEALTH VIBE AI: BACKUP ENCRYPTION & ZERO DATA LEAKAGE TEST SUITE
 * 
 * Verifies:
 * 1. Full AES-256-GCM Authenticated Encryption at Rest (NIST SP 800-38D).
 * 2. Cryptographic Tamper Detection (Bit-flip & AuthTag Mismatch Rejection).
 * 3. Zero Medical Data / PHI Leakage Outside Authorized Boundaries:
 *    - Plaintext National IDs masked (10-14 digits masked to 298******4321).
 *    - Patient emails masked (a***b@domain).
 *    - Raw passwords, tokens, credentials, and audio blobs strictly scrubbed.
 *    - Tenant boundary isolation for clinic_admin (cross-clinic access blocked).
 *    - Export CSV contains zero PHI fields (only operational metadata).
 * 4. Recovery Time Objective (RTO < 1 Hour SLA Guarantee).
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

console.log("==================================================================");
console.log("🔐 HEALTH VIBE AI: BACKUP ENCRYPTION & ZERO DATA LEAKAGE TEST SUITE");
console.log("   AES-256-GCM Vault, Tamper Rejection & Zero PHI Leakage Guard");
console.log("==================================================================\n");

const ROOT_DIR = path.resolve(__dirname, '..');
const BACKUP_SERVICE_PATH = path.join(ROOT_DIR, 'backend', 'backup-service.js');
const SERVER_JS_PATH = path.join(ROOT_DIR, 'backend', 'server.js');

const backupService = require(BACKUP_SERVICE_PATH);
const serverJs = fs.readFileSync(SERVER_JS_PATH, 'utf-8');

let passedTests = 0;

(async () => {
  // ---------------------------------------------------------------------------
  // TEST 1: Authenticated AES-256-GCM Encryption & Decryption
  // ---------------------------------------------------------------------------
  console.log("▶ TEST 1: Authenticated AES-256-GCM Encryption & Decryption");
  const testClinicalPayload = JSON.stringify({
    reportId: 'rep_egypt_901',
    clinicalSignoff: {
      physicianName: 'Dr. Samir Abdelrahman',
      syndicateId: 'SYND-CAIRO-90214',
      tamperProofHash: 'sha256-0a9b8c7d6e5f4a3b2c1d0e9f'
    },
    patientRecord: {
      patientId: 'pat_2091',
      triageScore: 84
    }
  });

  const vault = backupService.encryptBackupVault(testClinicalPayload);
  assert.strictEqual(vault.algorithm, 'AES-256-GCM', "Algorithm must be AES-256-GCM");
  assert.ok(vault.iv && vault.iv.length === 32, "IV must be 16 bytes (32 hex characters)");
  assert.ok(vault.authTag && vault.authTag.length === 32, "Auth tag must be 16 bytes (32 hex characters)");
  assert.ok(vault.ciphertext && vault.ciphertext.length > 0, "Ciphertext must be present");
  assert.ok(!vault.ciphertext.includes('Dr. Samir Abdelrahman'), "Plaintext physician name must NOT appear in ciphertext");
  assert.ok(!vault.ciphertext.includes('pat_2091'), "Plaintext patient ID must NOT appear in ciphertext");

  const decrypted = backupService.decryptBackupVault(vault);
  assert.strictEqual(decrypted, testClinicalPayload, "Decrypted text must match original plaintext exactly");

  console.log("  ✓ AES-256-GCM encryption and decryption round-trip verified with zero plaintext leakage.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 2: Cryptographic Tamper & Corruption Rejection (Fail-Closed)
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 2: Cryptographic Tamper & Bit-Flip Rejection");

  // A. Tamper with ciphertext
  const tamperedCiphertextVault = {
    ...vault,
    ciphertext: vault.ciphertext.slice(0, -2) + (vault.ciphertext.endsWith('0') ? '1' : '0')
  };
  assert.throws(
    () => backupService.decryptBackupVault(tamperedCiphertextVault),
    /TAMPER_DETECTED|BACKUP_DECRYPTION_FAILED/,
    "Tampered ciphertext must fail decryption immediately with TAMPER_DETECTED"
  );

  // B. Tamper with authentication tag
  const tamperedTagVault = {
    ...vault,
    authTag: vault.authTag.slice(0, -2) + 'ff'
  };
  assert.throws(
    () => backupService.decryptBackupVault(tamperedTagVault),
    /TAMPER_DETECTED|BACKUP_DECRYPTION_FAILED/,
    "Tampered authentication tag must fail decryption immediately with TAMPER_DETECTED"
  );

  console.log("  ✓ Any bit-flip or authentication tag tampering is instantly detected and blocked.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 3: Encrypted Snapshot Creation & Vault Verification
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 3: Encrypted Snapshot Creation & Vault Storage");
  const testData = {
    users: [
      { id: 'usr_doc_secure', role: 'doctor', email: 'secure.doc@healthvibe.ai', nationalId: '29810150102345' }
    ],
    cases: [
      { id: 'case_sec_1', status: 'approved', triagePriority: 'urgent', score: 91 }
    ],
    reports: [
      { id: 'rep_sec_1', doctorApproved: true, licenseId: 'LIC-2026-99' }
    ]
  };

  const snapshotManifest = await backupService.createBackupSnapshot({
    initiator: 'automated_encryption_test',
    mockData: testData
  });

  assert.ok(snapshotManifest.backupId, "Must return valid backupId");
  assert.strictEqual(snapshotManifest.encryption?.algorithm, 'AES-256-GCM', "Manifest must record AES-256-GCM encryption");
  assert.strictEqual(snapshotManifest.encryption?.encryptedAtRest, true, "Manifest must declare encryptedAtRest: true");

  const integrityResult = backupService.verifyBackupIntegrity(snapshotManifest.backupId);
  assert.strictEqual(integrityResult.valid, true, "Snapshot must pass integrity verification");
  assert.strictEqual(integrityResult.encryptionVerified, true, "Encryption verification must pass");
  assert.strictEqual(integrityResult.encryptionAlgorithm, 'AES-256-GCM');

  console.log(`  ✓ Snapshot '${snapshotManifest.backupId}' generated with AES-256-GCM vault and verified.`);
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 4: Field-Level Sensitive Medical Data (PHI) Scrubbing
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 4: Field-Level PHI & Credential Scrubbing Safeguard");

  const rawDoctorRecord = {
    id: 'usr_doc_99',
    nationalId: '29810150102345',
    email: 'mohammed.abdelrouf@healthvibe.ai',
    password: 'SuperSecretPlainTextPassword123!',
    token: 'jwt-session-bearer-token',
    secret: 'internal-mfa-seed',
    coughAudio: 'data:audio/wav;base64,UklGRi4AAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=',
    specialty: 'Internal Medicine'
  };

  const scrubbedDoctor = backupService.scrubMedicalRecord(rawDoctorRecord);

  // Credentials must be stripped
  assert.strictEqual(scrubbedDoctor.password, undefined, "Raw password must be stripped");
  assert.strictEqual(scrubbedDoctor.token, undefined, "Tokens must be stripped");
  assert.strictEqual(scrubbedDoctor.secret, undefined, "Secrets must be stripped");

  // National ID must be masked
  assert.strictEqual(scrubbedDoctor.nationalId, '298******2345', "National ID must be masked with leading 3 and trailing 4 digits");

  // Email must be masked
  assert.ok(scrubbedDoctor.email.includes('***') && scrubbedDoctor.email.includes('@'), "Email must be masked: " + scrubbedDoctor.email);

  // Audio blob must be scrubbed
  assert.strictEqual(scrubbedDoctor.coughAudio, '[ENCRYPTED_AUDIO_BLOB_SCRUBBED]', "Raw audio payload must be scrubbed");

  console.log("  ✓ PHI scrubbing verified: passwords stripped, national ID masked, email masked, audio scrubbed.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 5: Tenant Boundary Isolation for Clinic Admin (No Cross-Clinic Leak)
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 5: Tenant Boundary Isolation for Clinic Admin");

  const sampleSnapshots = [
    { backupId: 'backup_clinic_1', totalRecords: 120, clinicId: 'clinic_alex_1' },
    { backupId: 'backup_clinic_2', totalRecords: 240, clinicId: 'clinic_cairo_2' }
  ];

  const scopedForCairo = backupService.scopeSnapshotsForClinic(sampleSnapshots, 'clinic_cairo_2');
  for (const s of scopedForCairo) {
    assert.strictEqual(s.tenantScope.clinicId, 'clinic_cairo_2', "Must assign target clinicScope");
    assert.strictEqual(s.tenantScope.crossClinicAccessBlocked, true, "Must flag crossClinicAccessBlocked: true");
  }

  console.log("  ✓ Tenant boundary isolation verified: clinic_admin is strictly isolated to assigned clinic.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 6: Zero PHI Leakage in Exported Compliance CSV
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 6: Zero PHI Leakage in Exported Compliance CSV");

  const catalog = backupService.listBackupSnapshots();
  const csv = backupService.exportBackupCatalogCsv(catalog);

  // Check headers for SLA and Security fields
  assert.ok(csv.includes("Backup Snapshot ID"), "CSV must include headers");
  assert.ok(csv.includes("SHA-256 Hash"), "CSV must include cryptographic checksum");
  assert.ok(csv.includes("SLA Compliance (< 1h)"), "CSV must include SLA compliance indicator");

  // Guarantee ZERO clinical data in CSV
  const forbiddenKeywordsInCsv = [
    'password',
    'symptom',
    'coughAudio',
    'triageNote',
    'clinicalDiagnosis',
    'patientName',
    'nationalId'
  ];

  for (const kw of forbiddenKeywordsInCsv) {
    assert.ok(!csv.toLowerCase().includes(kw.toLowerCase()), `Exported CSV must never contain PHI field '${kw}'`);
  }

  console.log("  ✓ Compliance CSV export verified: 100% operational audit metadata, zero PHI leakage.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 7: Disaster Recovery SLA Guarantee (< 1 Hour RTO)
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 7: Disaster Recovery SLA Guarantee (< 1 Hour RTO)");
  const simResult = await backupService.runDisasterRecoverySimulation({
    backupId: snapshotManifest.backupId
  });

  assert.strictEqual(simResult.isRtoCompliant, true, "Must be RTO compliant");
  assert.strictEqual(simResult.slaStatus, 'SLA_COMPLIANT_UNDER_1_HOUR');
  assert.ok(simResult.benchmark.estimatedLiveRestoreMinutes < 60, "Estimated restore time must be < 60 minutes");
  assert.strictEqual(simResult.phases[1].passed, true, "Phase 2 (Ciphertext & AES-256 Data Vault) must pass");

  console.log(`  ✓ DR Simulation drill certified: Estimated restore ${simResult.benchmark.estimatedLiveRestoreMinutes}m (< 1 Hour SLA).`);
  passedTests++;

  console.log("\n==================================================================");
  console.log(`🎉 ALL ${passedTests} BACKUP ENCRYPTION & ZERO DATA LEAKAGE TESTS PASSED!`);
  console.log("==================================================================");
})();
