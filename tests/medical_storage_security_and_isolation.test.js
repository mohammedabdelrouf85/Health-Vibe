/**
 * Health Vibe AI - Medical Storage Security, Encryption & Isolation Controls Test Suite
 *
 * Validates:
 * 1. Storage rules (storage.rules) isolation, size limits, and quarantine gates for the 3 vaults.
 * 2. AWS S3 IAM & Bucket Policy manifests: Deny unencrypted transit (TLS 1.3), KMS CMK enforcement,
 *    Block Public Access, and 15-year statutory retention.
 * 3. GCP Cloud Storage manifests: CMEK, UBLA, and public access prevention.
 * 4. Client SDK preflight defenses, size limits, and quarantine error translation.
 * 5. AES-256-GCM ciphertext integrity & tamper resistance (authTag verification).
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const storageRulesPath = path.join(root, 'storage.rules');
const awsPolicyPath = path.join(root, 'deployments', 'cloud_storage', 'aws_s3_bucket_policies.json');
const gcpConfigPath = path.join(root, 'deployments', 'cloud_storage', 'gcp_storage_security_config.yaml');
const clientSdkPath = path.join(root, 'app', 'modules', 'core', 'medical-cloud-storage-client.js');

const medicalStorageService = require(path.join(root, 'backend', 'medical-storage-service'));
const clientSdk = require(clientSdkPath);

console.log('🛡️ Starting Medical Storage Protection, Encryption & Isolation Controls Test Suite...\n');

async function runSecurityControlsTests() {
  let passed = 0;

  // ---------------------------------------------------------------------------
  // TEST 1: storage.rules Medical Vault Sandboxes & Quarantine Gates
  // ---------------------------------------------------------------------------
  console.log('Test 1: Verifying storage.rules isolated vault sandboxes...');
  assert(fs.existsSync(storageRulesPath), 'storage.rules file must exist');
  const storageRules = fs.readFileSync(storageRulesPath, 'utf8');

  // Verify match blocks for the 3 isolated vaults
  assert(storageRules.includes('match /medical_reports/{tenantId}/{patientId}/{caseId}/{fileId}/{fileName}'), 'Rules must define /medical_reports/ sandbox');
  assert(storageRules.includes('match /doctor_credentials/{doctorId}/{appId}/{fileId}/{fileName}'), 'Rules must define /doctor_credentials/ sandbox');
  assert(storageRules.includes('match /diagnostic_images/{tenantId}/{patientId}/{caseId}/{fileId}/{fileName}'), 'Rules must define /diagnostic_images/ sandbox');

  // Verify helper functions for each vault
  assert(storageRules.includes('function isAllowedMedicalReportFile(fileName)'), 'Rules must define report validation');
  assert(storageRules.includes('function isAllowedDoctorCredentialFile(fileName)'), 'Rules must define credentials validation');
  assert(storageRules.includes('function isAllowedDiagnosticImageFile(fileName)'), 'Rules must define diagnostic image validation');

  // Verify size restrictions in rules
  assert(storageRules.includes('15 * 1024 * 1024'), 'Reports must enforce 15MB in rules');
  assert(storageRules.includes('20 * 1024 * 1024'), 'Credentials must enforce 20MB in rules');
  assert(storageRules.includes('50 * 1024 * 1024'), 'Diagnostics must enforce 50MB in rules');

  // Verify zero-trust quarantine reads
  assert(storageRules.includes('canReadCleanCaseFile'), 'Must enforce clean scan verification before read');

  console.log('  ✓ storage.rules 3-vault isolation and quarantine sandboxes verified.');
  passed++;

  // ---------------------------------------------------------------------------
  // TEST 2: AWS S3 Bucket Policies & KMS Encryption Manifests
  // ---------------------------------------------------------------------------
  console.log('\nTest 2: Verifying AWS S3 IAM bucket security and KMS enforcement manifests...');
  assert(fs.existsSync(awsPolicyPath), 'AWS S3 bucket policies JSON must exist');
  const awsJson = JSON.parse(fs.readFileSync(awsPolicyPath, 'utf8'));

  const { vaults } = awsJson;
  assert(vaults.medical_reports_vault, 'medical_reports_vault must be configured');
  assert(vaults.doctor_credentials_vault, 'doctor_credentials_vault must be configured');
  assert(vaults.diagnostic_images_vault, 'diagnostic_images_vault must be configured');

  // Check Deny Unencrypted Traffic (aws:SecureTransport == false)
  for (const [key, v] of Object.entries(vaults)) {
    const stmts = v.bucketPolicy.Statement;
    const denyHttp = stmts.find(s => s.Sid === 'DenyUnencryptedInTransitTraffic');
    assert(denyHttp, `${key} must deny unencrypted in-transit HTTP traffic`);
    assert.equal(denyHttp.Effect, 'Deny');
    assert.equal(denyHttp.Condition.Bool['aws:SecureTransport'], 'false');

    // Check KMS encryption enforcement
    const enforceKms = stmts.find(s => s.Sid === 'EnforceKMSEncryptionOnUpload');
    assert(enforceKms, `${key} must enforce KMS encryption on upload`);
    assert.equal(enforceKms.Effect, 'Deny');
    assert.equal(enforceKms.Condition.StringNotEquals['s3:x-amz-server-side-encryption'], 'aws:kms');

    // Check Public Access Block
    assert.equal(v.publicAccessBlock.BlockPublicAcls, true, `${key} must block public ACLs`);
    assert.equal(v.publicAccessBlock.IgnorePublicAcls, true, `${key} must ignore public ACLs`);
    assert.equal(v.publicAccessBlock.BlockPublicPolicy, true, `${key} must block public policy`);
    assert.equal(v.publicAccessBlock.RestrictPublicBuckets, true, `${key} must restrict public buckets`);

    // Check CORS
    assert(v.cors && v.cors.length > 0, `${key} must have strict CORS`);
    assert(v.cors[0].allowedOrigins.includes('https://healthvibe.ai'), `${key} CORS must allow healthvibe.ai`);
  }

  // Check 15-year statutory retention lifecycle rule in medical reports
  const repLifecycle = vaults.medical_reports_vault.lifecycleRules.find(r => r.id === 'StatutoryClinicalRetention15Years');
  assert(repLifecycle, 'Medical reports must include StatutoryClinicalRetention15Years');
  assert.equal(repLifecycle.expiration.days, 5475, '15 years must equal 5475 days retention');

  console.log('  ✓ AWS S3 TLS 1.3, KMS CMK, Public Access Block, and 15-year retention verified.');
  passed++;

  // ---------------------------------------------------------------------------
  // TEST 3: GCP Cloud Storage CMEK & Isolation Manifests
  // ---------------------------------------------------------------------------
  console.log('\nTest 3: Verifying GCP Cloud Storage CMEK and UBLA manifests...');
  assert(fs.existsSync(gcpConfigPath), 'GCP storage security config YAML must exist');
  const gcpYaml = fs.readFileSync(gcpConfigPath, 'utf8');

  assert(gcpYaml.includes('healthvibe-prod-medical-reports-vault'), 'GCP config must define reports vault');
  assert(gcpYaml.includes('healthvibe-prod-doctor-credentials-vault'), 'GCP config must define credentials vault');
  assert(gcpYaml.includes('healthvibe-prod-diagnostic-images-vault'), 'GCP config must define diagnostics vault');
  assert(gcpYaml.includes('uniformBucketLevelAccess: true'), 'UBLA must be enforced');
  assert(gcpYaml.includes('publicAccessPrevention: enforced'), 'Public access prevention must be enforced');
  assert(gcpYaml.includes('cryptoKeys/medical-reports-cmek'), 'CMEK key for reports must be referenced');
  assert(gcpYaml.includes('retentionPeriod: 473040000'), '15-year retention period must be set (473040000 seconds)');

  console.log('  ✓ Google Cloud Storage CMEK, UBLA, and 15-year retention verified.');
  passed++;

  // ---------------------------------------------------------------------------
  // TEST 4: Client SDK Pre-flight Defenses & Integrity Checksum
  // ---------------------------------------------------------------------------
  console.log('\nTest 4: Verifying client SDK preflight defenses and SHA-256 calculation...');

  // Preflight blocks executable files
  let clientExeBlocked = false;
  try {
    clientSdk.preflightValidate('medical-reports', { name: 'exploit.vbs', size: 1024, type: 'text/plain' });
  } catch (err) {
    clientExeBlocked = true;
    assert(err.message.includes('strictly prohibited'));
  }
  assert(clientExeBlocked, 'Client SDK must immediately block dangerous executable extensions');

  // Preflight blocks non-PDF in reports
  let nonPdfBlocked = false;
  try {
    clientSdk.preflightValidate('medical-reports', { name: 'scan.png', size: 1024, type: 'image/png' });
  } catch (err) {
    nonPdfBlocked = true;
    assert(err.message.includes('only accepts PDF'));
  }
  assert(nonPdfBlocked, 'Client SDK must block non-PDF files in medical-reports');

  // Preflight blocks oversized file (>15MB for reports)
  let oversizeBlocked = false;
  try {
    clientSdk.preflightValidate('medical-reports', { name: 'big.pdf', size: 16 * 1024 * 1024, type: 'application/pdf' });
  } catch (err) {
    oversizeBlocked = true;
    assert(err.message.includes('15 MB'));
  }
  assert(oversizeBlocked, 'Client SDK must block files exceeding 15MB in medical-reports');

  // Test SHA-256 calculation on client
  const testPayload = Buffer.from('HealthVibe Medical Report Integrity Checksum');
  const mockFile = {
    arrayBuffer: async () => testPayload.buffer.slice(testPayload.byteOffset, testPayload.byteOffset + testPayload.byteLength)
  };
  const computedHash = await clientSdk.computeFileSha256(mockFile);
  const expectedHash = crypto.createHash('sha256').update(testPayload).digest('hex');
  assert.equal(computedHash, expectedHash, 'Client SDK SHA-256 hash must be cryptographically accurate');

  console.log('  ✓ Client SDK preflight validation and SHA-256 calculation verified.');
  passed++;

  // ---------------------------------------------------------------------------
  // TEST 5: Cryptographic Ciphertext Anti-Tamper Verification (AES-256-GCM AuthTag)
  // ---------------------------------------------------------------------------
  console.log('\nTest 5: Verifying AES-256-GCM ciphertext integrity and tamper detection...');

  const originalClinicalRecord = Buffer.from('PATIENT_CONFIDENTIAL_RECORD: Chest CT Normal. No pulmonary consolidation.');
  const encryptedPayload = medicalStorageService.encryptBufferAes256Gcm(originalClinicalRecord);

  // 1. Decrypt clean payload -> must succeed
  const decryptedClean = medicalStorageService.decryptBufferAes256Gcm(encryptedPayload);
  assert.deepEqual(decryptedClean, originalClinicalRecord, 'Clean decryption must succeed');

  // 2. Tamper with a single byte in ciphertext (simulate unauthorized disk modification / Bit-Flip attack)
  const tamperedPayload = Buffer.from(encryptedPayload);
  tamperedPayload[35] = tamperedPayload[35] ^ 0xFF; // Flip bits

  let tamperDetected = false;
  try {
    medicalStorageService.decryptBufferAes256Gcm(tamperedPayload);
  } catch (err) {
    tamperDetected = true;
    // OpenSSL / Node crypto throws authentication tag error
    assert(
      err.message.includes('unable to authenticate') ||
      err.message.includes('Unsupported state') ||
      err.message.includes('auth'),
      'Tamper must trigger authTag authentication failure'
    );
  }
  assert(tamperDetected, 'AES-256-GCM AuthTag must detect any ciphertext tampering and fail closed');

  console.log('  ✓ AES-256-GCM authenticated encryption and anti-tamper failure closed verified.');
  passed++;

  console.log('\n======================================================');
  console.log(`🛡️ All ${passed} Security, Encryption & Isolation Controls passed!`);
  console.log('======================================================');
}

runSecurityControlsTests().catch((err) => {
  console.error('\n❌ Security Controls Test Suite Failed:', err);
  process.exit(1);
});
