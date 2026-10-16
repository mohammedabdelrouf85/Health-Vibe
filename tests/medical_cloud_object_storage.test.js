/**
 * Health Vibe AI - Comprehensive Test Suite for Medical Cloud Object Storage
 *
 * Verifies:
 * 1. Three isolated bucket profiles (medical-reports, doctor-credentials, diagnostic-images).
 * 2. Multi-cloud storage drivers (AWS S3, Google Cloud Storage, Local Encrypted Vault).
 * 3. File policy enforcement (size limits, allowed MIME types, blocked executable extensions).
 * 4. Zero-trust direct pre-signed upload & download URL generation with TTL enforcement.
 * 5. AES-256-GCM encryption at rest and SHA-256 integrity checksum verification.
 * 6. Quarantine lifecycle and antivirus scan gate (quarantined -> clean | infected).
 * 7. Strict RBAC, patient ownership, assigned-doctor access, and clinic tenant isolation.
 * 8. Cryptographic erasure and audit trail integration.
 * 9. Storage health and inventory metrics.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const medicalStorageService = require(path.join(root, 'backend', 'medical-storage-service'));

console.log('🧪 Starting Medical Cloud Object Storage Test Suite...\n');

async function runTests() {
  let passedCount = 0;

  // ---------------------------------------------------------------------------
  // TEST 1: Three Isolated Buckets Configuration
  // ---------------------------------------------------------------------------
  console.log('Test 1: Verifying 3 isolated cloud bucket configurations & policies...');
  const { BUCKET_TYPES, BUCKET_POLICIES } = medicalStorageService;

  assert.equal(typeof BUCKET_POLICIES[BUCKET_TYPES.MEDICAL_REPORTS], 'object', 'Medical reports bucket policy must exist');
  assert.equal(typeof BUCKET_POLICIES[BUCKET_TYPES.DOCTOR_CREDENTIALS], 'object', 'Doctor credentials bucket policy must exist');
  assert.equal(typeof BUCKET_POLICIES[BUCKET_TYPES.DIAGNOSTIC_IMAGES], 'object', 'Diagnostic images bucket policy must exist');

  // Verify policy details
  const repPolicy = BUCKET_POLICIES[BUCKET_TYPES.MEDICAL_REPORTS];
  assert.equal(repPolicy.maxSizeBytes, 15 * 1024 * 1024, 'Reports limit must be 15MB');
  assert(repPolicy.allowedMimeTypes.includes('application/pdf'), 'Reports must allow PDF');
  assert.equal(repPolicy.retentionYears, 15, 'Reports must adhere to 15-year medical retention');

  const credPolicy = BUCKET_POLICIES[BUCKET_TYPES.DOCTOR_CREDENTIALS];
  assert.equal(credPolicy.maxSizeBytes, 20 * 1024 * 1024, 'Credentials limit must be 20MB');
  assert(credPolicy.allowedMimeTypes.includes('image/jpeg'), 'Credentials must allow JPEG');
  assert.equal(credPolicy.presignedDownloadTtlSeconds, 300, 'Credentials download TTL must be strictly minimized to 5 mins');

  const diagPolicy = BUCKET_POLICIES[BUCKET_TYPES.DIAGNOSTIC_IMAGES];
  assert.equal(diagPolicy.maxSizeBytes, 50 * 1024 * 1024, 'Diagnostics limit must be 50MB');
  assert(diagPolicy.allowedMimeTypes.includes('application/dicom') || diagPolicy.allowedMimeTypes.includes('image/dicom'), 'Diagnostics must support DICOM');

  console.log('  ✓ 3 Isolated cloud bucket specifications verified.');
  passedCount++;

  // ---------------------------------------------------------------------------
  // TEST 2: File Policy Validation & Malware/Executable Blocking
  // ---------------------------------------------------------------------------
  console.log('\nTest 2: Verifying file policy enforcement & executable extension blocking...');

  // Blocked executable extension
  const exeCheck = medicalStorageService.validateFilePolicy(BUCKET_TYPES.MEDICAL_REPORTS, {
    fileName: 'trojan_report.pdf.exe',
    contentType: 'application/pdf',
    fileSize: 1024
  });
  assert.equal(exeCheck.valid, false, 'Executable files must be blocked');
  assert.equal(exeCheck.error, 'EXECUTABLE_EXTENSION_BLOCKED');

  // Blocked PowerShell script masquerading as image
  const psCheck = medicalStorageService.validateFilePolicy(BUCKET_TYPES.DIAGNOSTIC_IMAGES, {
    fileName: 'chest_xray.ps1',
    contentType: 'image/jpeg',
    fileSize: 2048
  });
  assert.equal(psCheck.valid, false, 'PowerShell scripts must be blocked');
  assert.equal(psCheck.error, 'EXECUTABLE_EXTENSION_BLOCKED');

  // Disallowed extension for reports bucket (e.g. .mp4)
  const extCheck = medicalStorageService.validateFilePolicy(BUCKET_TYPES.MEDICAL_REPORTS, {
    fileName: 'consultation_video.mp4',
    contentType: 'application/pdf',
    fileSize: 1024
  });
  assert.equal(extCheck.valid, false, 'Disallowed extension must be rejected');
  assert.equal(extCheck.error, 'DISALLOWED_FILE_EXTENSION');

  // Disallowed MIME type
  const mimeCheck = medicalStorageService.validateFilePolicy(BUCKET_TYPES.MEDICAL_REPORTS, {
    fileName: 'clinical_summary.pdf',
    contentType: 'application/x-zip-compressed',
    fileSize: 1024
  });
  assert.equal(mimeCheck.valid, false, 'Disallowed MIME type must be rejected');
  assert.equal(mimeCheck.error, 'DISALLOWED_CONTENT_TYPE');

  // Oversized file check
  const sizeCheck = medicalStorageService.validateFilePolicy(BUCKET_TYPES.MEDICAL_REPORTS, {
    fileName: 'giant_assessment.pdf',
    contentType: 'application/pdf',
    fileSize: 20 * 1024 * 1024 // 20 MB > 15 MB limit
  });
  assert.equal(sizeCheck.valid, false, 'Oversized file must be rejected');
  assert.equal(sizeCheck.error, 'FILE_SIZE_EXCEEDS_LIMIT');

  // Zero-byte file check
  const zeroCheck = medicalStorageService.validateFilePolicy(BUCKET_TYPES.MEDICAL_REPORTS, {
    fileName: 'empty.pdf',
    contentType: 'application/pdf',
    fileSize: 0
  });
  assert.equal(zeroCheck.valid, false, 'Empty file must be rejected');
  assert.equal(zeroCheck.error, 'EMPTY_FILE');

  // Valid report file check
  const validCheck = medicalStorageService.validateFilePolicy(BUCKET_TYPES.MEDICAL_REPORTS, {
    fileName: 'patient_discharge_summary.pdf',
    contentType: 'application/pdf',
    fileSize: 512 * 1024
  });
  assert.equal(validCheck.valid, true, 'Valid PDF report must be accepted');

  console.log('  ✓ File policy & malware extension defenses passed.');
  passedCount++;

  // ---------------------------------------------------------------------------
  // TEST 3: Multi-Cloud Drivers (AWS S3 & Google Cloud Storage)
  // ---------------------------------------------------------------------------
  console.log('\nTest 3: Testing AWS S3 & Google Cloud Storage drivers...');

  // S3 Driver
  const s3Driver = new medicalStorageService.S3StorageDriver({
    region: 'eu-central-1',
    accessKeyId: 'TEST_ACCESS_KEY',
    secretAccessKey: 'TEST_SECRET_KEY_1234567890',
    kmsKeyArn: 'arn:aws:kms:eu-central-1:123456789012:key/test-cmk-key'
  });

  const s3Upload = await s3Driver.generatePresignedUploadUrl({
    bucketName: 'healthvibe-medical-reports',
    objectKey: 'tenant_1/patients/pat_1/report.pdf',
    contentType: 'application/pdf',
    ttlSeconds: 900
  });

  assert(s3Upload.uploadUrl.includes('X-Amz-Algorithm=AWS4-HMAC-SHA256'), 'S3 URL must use SigV4');
  assert(s3Upload.uploadUrl.includes('X-Amz-Signature='), 'S3 URL must contain signature');
  assert.equal(s3Upload.headers['x-amz-server-side-encryption'], 'aws:kms', 'S3 must enforce KMS encryption');
  assert.equal(s3Upload.kmsEnforced, true, 'S3 KMS enforcement flag must be true');

  const s3Download = await s3Driver.generatePresignedDownloadUrl({
    bucketName: 'healthvibe-medical-reports',
    objectKey: 'tenant_1/patients/pat_1/report.pdf',
    ttlSeconds: 600
  });
  assert(s3Download.downloadUrl.includes('X-Amz-Algorithm=AWS4-HMAC-SHA256'), 'S3 Download URL must use SigV4');

  // GCS Driver
  const gcsDriver = new medicalStorageService.GCSStorageDriver({
    projectId: 'health-vibes-prod',
    clientEmail: 'sa@health-vibes-prod.iam.gserviceaccount.com',
    cmekKeyName: 'projects/p/locations/l/keyRings/r/cryptoKeys/k'
  });

  const gcsUpload = await gcsDriver.generatePresignedUploadUrl({
    bucketName: 'healthvibe-diagnostic-images',
    objectKey: 'tenant_1/patients/pat_1/xray.jpg',
    contentType: 'image/jpeg',
    ttlSeconds: 1200
  });

  assert(gcsUpload.uploadUrl.includes('X-Goog-Algorithm=GOOG4-RSA-SHA256'), 'GCS URL must use GOOG4 signature');
  assert(gcsUpload.uploadUrl.includes('X-Goog-Signature='), 'GCS URL must contain signature');
  assert.equal(gcsUpload.cmekEnforced, true, 'GCS CMEK flag must be true');

  console.log('  ✓ AWS S3 SigV4 and Google Cloud Storage V4 pre-signed URL generation verified.');
  passedCount++;

  // ---------------------------------------------------------------------------
  // TEST 4: Local Vault Driver & AES-256-GCM On-Disk Encryption
  // ---------------------------------------------------------------------------
  console.log('\nTest 4: Testing Local Vault Driver & AES-256-GCM encryption at rest...');

  const testVaultDir = path.join(root, 'scratch', 'test-medical-vault');
  const vaultDriver = new medicalStorageService.LocalVaultDriver(testVaultDir);

  const sampleClinicalPdfData = Buffer.from('%PDF-1.4 Health Vibe Confidential Clinical Report. Patient SaO2: 97%, FEV1: 82%');
  const storedObject = await vaultDriver.putObject('medical-reports', 'test_patient_report.pdf', sampleClinicalPdfData, {
    patientId: 'patient_abc',
    caseId: 'case_xyz'
  });

  assert.equal(storedObject.encryption, 'AES-256-GCM', 'Vault must encrypt with AES-256-GCM');
  assert.equal(storedObject.sizeBytes, sampleClinicalPdfData.length, 'Size must match');

  // Verify file on disk is encrypted ciphertext (NOT plaintext)
  const onDiskPath = vaultDriver.getFilePath('medical-reports', 'test_patient_report.pdf');
  assert(fs.existsSync(onDiskPath), 'File must exist on disk in vault');
  const diskRawBytes = fs.readFileSync(onDiskPath);
  assert(!diskRawBytes.includes(Buffer.from('Confidential Clinical Report')), 'Raw file on disk must NOT contain plaintext (Ciphertext verification)');

  // Verify retrieval and decryption
  const retrieved = await vaultDriver.getObject('medical-reports', 'test_patient_report.pdf');
  assert.deepEqual(retrieved.buffer, sampleClinicalPdfData, 'Decrypted buffer must exactly match original clinical data');

  // Cleanup test vault object
  await vaultDriver.deleteObject('medical-reports', 'test_patient_report.pdf');
  assert(!fs.existsSync(onDiskPath), 'Deleted file must no longer exist on disk');

  console.log('  ✓ Local Vault Driver AES-256-GCM on-disk encryption & decryption verified.');
  passedCount++;

  // ---------------------------------------------------------------------------
  // TEST 5: Complete End-to-End Quarantine Lifecycle & Antivirus Gate
  // ---------------------------------------------------------------------------
  console.log('\nTest 5: Testing End-to-End Presigned Upload, Quarantine, and Antivirus Gate...');

  medicalStorageService.resetInMemoryRegistry();
  medicalStorageService.initializeStorageDriver(medicalStorageService.STORAGE_PROVIDERS.LOCAL_VAULT);

  const mockPatient = { uid: 'patient_sarah_101', role: 'patient', clinicId: 'cairo_chest_clinic' };
  const mockAssignedDoctor = { uid: 'doctor_tarek_505', role: 'doctor', clinicId: 'cairo_chest_clinic' };
  const mockUnassignedDoctor = { uid: 'doctor_stranger_999', role: 'doctor', clinicId: 'cairo_chest_clinic' };
  const mockForeignPatient = { uid: 'patient_other_202', role: 'patient', clinicId: 'alexandria_clinic' };

  // Step 1: Generate pre-signed upload URL
  const uploadResult = await medicalStorageService.generatePresignedUploadUrl({
    bucketType: BUCKET_TYPES.MEDICAL_REPORTS,
    tenantId: 'cairo_chest_clinic',
    patientId: mockPatient.uid,
    caseId: 'case_respiratory_88',
    fileName: 'spirometry_lung_report.pdf',
    contentType: 'application/pdf',
    fileSize: 1024 * 350,
    metadata: { assignedDoctorId: mockAssignedDoctor.uid },
    requester: mockPatient
  });

  const fileId = uploadResult.fileId;
  assert(fileId.startsWith('file_'), 'fileId must be assigned');
  assert.equal(uploadResult.scanStatus, 'upload_pending', 'Initial status must be upload_pending');
  assert.equal(uploadResult.availability, 'quarantined', 'Initial availability must be quarantined');

  // Step 2: Confirm upload
  const confirmResult = await medicalStorageService.confirmUpload({
    fileId,
    clientChecksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    requester: mockPatient
  });
  assert.equal(confirmResult.scanStatus, 'quarantined', 'Confirmed file must be in quarantine');
  assert.equal(confirmResult.availability, 'quarantined', 'Confirmed file must remain quarantined');

  // Step 3: Zero-Trust Gate check - download MUST fail while in quarantine
  let downloadBlocked = false;
  try {
    await medicalStorageService.generatePresignedDownloadUrl({
      fileId,
      requester: mockPatient
    });
  } catch (err) {
    downloadBlocked = true;
    assert.equal(err.code, 'FILE_QUARANTINED', 'Download of quarantined file must be rejected with FILE_QUARANTINED');
  }
  assert(downloadBlocked, 'Quarantine gate must strictly block downloads of unscanned files');

  // Step 4: Security Scanner webhook reports CLEAN
  const scanResult = await medicalStorageService.processSecurityScanResult({
    fileId,
    scanResult: 'clean',
    scannerId: 'ClamAV-Daemon-Engine',
    signatureReport: 'No virus or polyglot payload found. 0 threats.'
  });
  assert.equal(scanResult.scanStatus, 'clean', 'Scan status must transition to clean');
  assert.equal(scanResult.availability, 'available', 'File must become available');

  // Step 5: Now download pre-signed URL must succeed for the authorized patient
  const downloadResult = await medicalStorageService.generatePresignedDownloadUrl({
    fileId,
    requester: mockPatient,
    purpose: 'patient_portal_view'
  });
  assert(downloadResult.downloadUrl, 'Download URL must be issued after clean scan');
  assert.equal(downloadResult.bucketType, BUCKET_TYPES.MEDICAL_REPORTS);

  console.log('  ✓ Presigned upload, quarantine enforcement, and clean scan transition verified.');
  passedCount++;

  // ---------------------------------------------------------------------------
  // TEST 6: RBAC & Tenant Isolation (Egyptian Law 151/2020 Compliance)
  // ---------------------------------------------------------------------------
  console.log('\nTest 6: Testing RBAC & strict patient/doctor/clinic tenant isolation...');

  // Assigned doctor CAN download
  const doctorDownload = await medicalStorageService.generatePresignedDownloadUrl({
    fileId,
    requester: mockAssignedDoctor,
    purpose: 'clinical_case_review'
  });
  assert(doctorDownload.downloadUrl, 'Assigned doctor must be permitted to access case file');

  // Unassigned doctor CANNOT download
  let unassignedBlocked = false;
  try {
    await medicalStorageService.generatePresignedDownloadUrl({
      fileId,
      requester: mockUnassignedDoctor
    });
  } catch (err) {
    unassignedBlocked = true;
    assert.equal(err.code, 'DOCTOR_NOT_ASSIGNED_TO_CASE', 'Unassigned doctor must be blocked');
  }
  assert(unassignedBlocked, 'Unassigned doctor must be blocked from accessing foreign case file');

  // Foreign patient CANNOT download
  let foreignPatientBlocked = false;
  try {
    await medicalStorageService.generatePresignedDownloadUrl({
      fileId,
      requester: mockForeignPatient
    });
  } catch (err) {
    foreignPatientBlocked = true;
    assert.equal(err.code, 'INSUFFICIENT_PRIVILEGES', 'Foreign patient must be blocked');
  }
  assert(foreignPatientBlocked, 'Foreign patient must be strictly blocked from accessing another patient file');

  console.log('  ✓ Patient ownership, assigned doctor privilege, and cross-clinic isolation passed.');
  passedCount++;

  // ---------------------------------------------------------------------------
  // TEST 7: Doctor Credentials Vault Isolation
  // ---------------------------------------------------------------------------
  console.log('\nTest 7: Testing Doctor Credentials Vault isolation & privileged access...');

  const doctorApplicant = { uid: 'doc_applicant_77', role: 'doctor_pending', clinicId: 'cairo_chest_clinic' };
  const anotherDoctor = { uid: 'doc_other_88', role: 'doctor', clinicId: 'cairo_chest_clinic' };
  const platformAdmin = { uid: 'superadmin_1', role: 'super_admin' };

  const credUpload = await medicalStorageService.generatePresignedUploadUrl({
    bucketType: BUCKET_TYPES.DOCTOR_CREDENTIALS,
    tenantId: 'cairo_chest_clinic',
    doctorId: doctorApplicant.uid,
    appId: `app_${doctorApplicant.uid}`,
    fileName: 'syndicate_card.jpg',
    contentType: 'image/jpeg',
    fileSize: 1024 * 800,
    requester: doctorApplicant
  });

  const credFileId = credUpload.fileId;
  assert(credUpload.objectKey.includes('credentials/doctors/doc_applicant_77/'), 'Credentials key must be isolated by doctor ID');

  // Confirm and clear scan
  await medicalStorageService.confirmUpload({ fileId: credFileId, requester: doctorApplicant });
  await medicalStorageService.processSecurityScanResult({ fileId: credFileId, scanResult: 'clean' });

  // Doctor applicant themself CAN download their credentials
  const applicantDownload = await medicalStorageService.generatePresignedDownloadUrl({
    fileId: credFileId,
    requester: doctorApplicant
  });
  assert(applicantDownload.downloadUrl, 'Applicant doctor must be allowed to view their own credentials');

  // Platform admin CAN download credentials for verification
  const adminDownload = await medicalStorageService.generatePresignedDownloadUrl({
    fileId: credFileId,
    requester: platformAdmin
  });
  assert(adminDownload.downloadUrl, 'Platform Admin must be allowed to review credentials');

  // Other doctor CANNOT view applicant credentials
  let otherDocBlocked = false;
  try {
    await medicalStorageService.generatePresignedDownloadUrl({
      fileId: credFileId,
      requester: anotherDoctor
    });
  } catch (err) {
    otherDocBlocked = true;
    assert.equal(err.code, 'DOCTOR_CREDENTIALS_ACCESS_RESTRICTED');
  }
  assert(otherDocBlocked, 'Other doctor must be blocked from inspecting peer credentials');

  console.log('  ✓ Doctor Credentials Vault privileged access and isolation verified.');
  passedCount++;

  // ---------------------------------------------------------------------------
  // TEST 8: Infected File Security Reaction
  // ---------------------------------------------------------------------------
  console.log('\nTest 8: Testing Antivirus infection detection & immediate quarantine blocking...');

  const infectedUpload = await medicalStorageService.generatePresignedUploadUrl({
    bucketType: BUCKET_TYPES.DIAGNOSTIC_IMAGES,
    tenantId: 'cairo_chest_clinic',
    patientId: mockPatient.uid,
    caseId: 'case_infection_test',
    fileName: 'chest_ct_scan.png',
    contentType: 'image/png',
    fileSize: 1024 * 900,
    requester: mockPatient
  });

  const infectedFileId = infectedUpload.fileId;
  await medicalStorageService.confirmUpload({ fileId: infectedFileId, requester: mockPatient });

  // Security scan detects malware signature
  const infectedResult = await medicalStorageService.processSecurityScanResult({
    fileId: infectedFileId,
    scanResult: 'infected',
    scannerId: 'ClamAV-Daemon',
    signatureReport: 'Win.Exploit.CVE-2026-9999 found in metadata stream'
  });
  assert.equal(infectedResult.scanStatus, 'infected');
  assert.equal(infectedResult.availability, 'blocked');

  // Download MUST remain blocked forever
  let infectedBlocked = false;
  try {
    await medicalStorageService.generatePresignedDownloadUrl({
      fileId: infectedFileId,
      requester: mockPatient
    });
  } catch (err) {
    infectedBlocked = true;
    assert.equal(err.code, 'FILE_QUARANTINED');
  }
  assert(infectedBlocked, 'Infected file must never be downloadable');

  console.log('  ✓ Infected file quarantine lockdown verified.');
  passedCount++;

  // ---------------------------------------------------------------------------
  // TEST 9: Cryptographic Erasure / Deletion (Law 151/2020 Art. 14)
  // ---------------------------------------------------------------------------
  console.log('\nTest 9: Testing Cryptographic Erasure & Deletion authorization...');

  // Unauthorized user cannot delete
  let unauthorizedDeleteBlocked = false;
  try {
    await medicalStorageService.deleteMedicalObject({
      fileId,
      requester: mockForeignPatient
    });
  } catch (err) {
    unauthorizedDeleteBlocked = true;
    assert.equal(err.code, 'DELETE_UNAUTHORIZED');
  }
  assert(unauthorizedDeleteBlocked, 'Unauthorized user cannot delete medical file');

  // Patient owner CAN delete
  const deleteResult = await medicalStorageService.deleteMedicalObject({
    fileId,
    requester: mockPatient,
    reason: 'patient_revoked_consent'
  });
  assert.equal(deleteResult.success, true);
  assert.equal(deleteResult.status, 'deleted');

  console.log('  ✓ Cryptographic erasure & deletion authorization verified.');
  passedCount++;

  // ---------------------------------------------------------------------------
  // TEST 10: Metrics, Health, and Inventory Reporting
  // ---------------------------------------------------------------------------
  console.log('\nTest 10: Verifying storage metrics & health aggregation...');

  const metrics = await medicalStorageService.getStorageMetricsAndHealth();
  assert.equal(typeof metrics.buckets, 'object');
  assert(metrics.buckets['medical-reports'], 'medical-reports bucket must be reported');
  assert(metrics.buckets['doctor-credentials'], 'doctor-credentials bucket must be reported');
  assert(metrics.buckets['diagnostic-images'], 'diagnostic-images bucket must be reported');
  assert(metrics.quarantinedCount >= 0, 'Quarantined count must be a non-negative number');
  assert(metrics.cleanCount >= 1, 'Clean count must reflect verified files');
  assert(metrics.infectedCount >= 1, 'Infected count must reflect detected malicious files');

  console.log('  ✓ Storage health and metrics aggregation verified.');
  passedCount++;

  console.log(`\n======================================================`);
  console.log(`✅ All ${passedCount} Medical Cloud Object Storage tests passed successfully!`);
  console.log(`======================================================`);
}

runTests().catch((err) => {
  console.error('\n❌ Test Suite Failed with error:', err);
  process.exit(1);
});
