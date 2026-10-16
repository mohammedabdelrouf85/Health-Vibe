/**
 * tests/translation_encryption_and_zero_leakage.test.js
 * 
 * Comprehensive Test Suite for Medical Translation Quality:
 * 1. AES-256-GCM Vault Encryption at rest with AuthTag verification.
 * 2. HMAC-SHA256 Item-Level Tamper-Proof Content Digests.
 * 3. Zero PHI Leakage Prevention: Detects and rejects Egyptian National IDs, Phone numbers, MRNs, Credit Cards.
 * 4. Clinical & Patient Isolation: Ensures zero leakage of reviewer identities, scores, and notes to patient-facing views.
 */

const assert = require('assert');
const {
  detectAndSanitizePhi,
  computeItemIntegrityDigest,
  verifyItemIntegrity,
  encryptTranslationVault,
  decryptTranslationVault,
  submitNewTextForReview,
  updateTranslationItem,
  getPublishedPatientText,
  resetToBaseline,
  PROHIBITED_CLINICAL_FIELDS
} = require('../backend/translation-quality-service');

console.log('🧪 Starting Medical Translation Encryption & Zero-Leakage Test Suite...\n');

let passCount = 0;
let failCount = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
    passCount++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     Reason: ${err.message}`);
    failCount++;
  }
}

// 1. Zero-PHI Leakage Gate: Egyptian National ID Detection
runTest('Should detect and reject text containing Egyptian National ID (14 digits)', () => {
  assert.throws(() => {
    submitNewTextForReview({
      contextKey: 'triage.emergency_test_nid',
      textAr: 'يرجى مراجعة المريض صاحب الرقم القومي 29501011234567 فوراً في قسم الطوارئ.',
      textEn: 'Please attend to patient with national ID 29501011234567 in emergency.',
      category: 'CLINICAL_TRIAGE'
    });
  }, /PHI_LEAKAGE_DETECTED|EGYPTIAN_NATIONAL_ID/i, 'Must block text with embedded Egyptian National ID');
});

// 2. Zero-PHI Leakage Gate: Egyptian Phone Numbers
runTest('Should detect and reject text containing Egyptian Mobile Phone Numbers', () => {
  assert.throws(() => {
    submitNewTextForReview({
      contextKey: 'triage.emergency_test_phone',
      textAr: 'للتواصل المباشر مع استشاري الحالات الحرجة اتصل على 01012345678 فوراً.',
      textEn: 'Call critical care consultant directly at 01012345678 immediately.',
      category: 'CLINICAL_TRIAGE'
    });
  }, /PHI_LEAKAGE_DETECTED|EGYPTIAN_PHONE/i, 'Must block text with embedded personal phone numbers');
});

// 3. Zero-PHI Leakage Gate: Patient MRN / Medical Records
runTest('Should detect and reject text containing Patient Medical Record Numbers (MRN)', () => {
  assert.throws(() => {
    submitNewTextForReview({
      contextKey: 'triage.emergency_test_mrn',
      textAr: 'تعليمات خاصة بالملف الطبي رقم 987654 للمريض المحول من العيادات الخارجية.',
      textEn: 'Specific instructions regarding MRN-987654 transferred from outpatient clinic.',
      category: 'CLINICAL_TRIAGE'
    });
  }, /PHI_LEAKAGE_DETECTED|PATIENT_MRN/i, 'Must block text containing specific patient MRNs');
});

// 4. Zero-PHI Leakage Gate: Credit Card PAN
runTest('Should detect and reject text containing Credit Card PAN', () => {
  assert.throws(() => {
    submitNewTextForReview({
      contextKey: 'system.billing_card_leak',
      textAr: 'تم تسجيل بطاقة الدفع 4111 2222 3333 4444 لسداد رسوم الكشف الطبي.',
      textEn: 'Payment card 4111 2222 3333 4444 recorded for consultation fee.',
      category: 'SYSTEM_UI'
    });
  }, /PHI_LEAKAGE_DETECTED|CREDIT_CARD_PAN/i, 'Must block text containing credit card numbers');
});

// 5. Purging of Prohibited Clinical & Patient Data Fields
runTest('Should strictly purge prohibited patient fields from submission payload', () => {
  const dirtyPayload = {
    contextKey: 'triage.chest_pain_standard',
    textAr: 'ألم الصدر الضاغط يستدعي تدخلاً إسعافياً عاجلاً.',
    textEn: 'Crushing chest pressure requires immediate emergency intervention.',
    patientId: 'pat_sensitive_999',
    mrn: 'MRN-445566',
    nationalId: '29801011234567',
    patientName: 'أحمد محمود',
    diagnosisCode: 'ICD10-I21.9',
    prescriptionRx: 'Nitroglycerin 0.4mg'
  };

  const sanitized = detectAndSanitizePhi(dirtyPayload, false);

  PROHIBITED_CLINICAL_FIELDS.forEach(field => {
    assert.strictEqual(sanitized[field], undefined, `Field '${field}' must be purged from translation payload`);
  });
  assert.strictEqual(sanitized.contextKey, 'triage.chest_pain_standard');
});

// 6. AES-256-GCM Vault Encryption & Decryption
runTest('Should encrypt catalog payload using AES-256-GCM and decrypt successfully', () => {
  const sampleData = {
    catalogVersion: '2026.1',
    texts: [
      { id: 'tx-001', contextKey: 'triage.chest_pain_red_flag', status: 'APPROVED_FOR_PUBLICATION' }
    ]
  };

  const vault = encryptTranslationVault(sampleData);
  assert.strictEqual(vault.algorithm, 'aes-256-gcm');
  assert.ok(vault.iv, 'Vault must contain IV');
  assert.ok(vault.authTag, 'Vault must contain AuthTag');
  assert.ok(vault.encryptedData, 'Vault must contain ciphertext');
  assert.ok(vault.integrityDigest, 'Vault must contain SHA-256 digest');

  const decrypted = decryptTranslationVault(vault);
  assert.deepStrictEqual(decrypted, sampleData, 'Decrypted data must exactly match original');
});

// 7. AES-256-GCM Tamper Detection (Authentication Tag Verification)
runTest('Should reject decrypted vault when ciphertext or authTag is tampered with', () => {
  const sampleData = { secret: 'sensitive_medical_guidelines' };
  const vault = encryptTranslationVault(sampleData);

  // Tamper with ciphertext
  const tamperedVault = {
    ...vault,
    encryptedData: vault.encryptedData.slice(0, -2) + 'aa'
  };

  assert.throws(() => {
    decryptTranslationVault(tamperedVault);
  }, /Unsupported state or unable to authenticate data|bad decrypt/i, 'Tampered vault ciphertext must throw auth tag mismatch error');
});

// 8. HMAC-SHA256 Item-Level Content Integrity Digests
runTest('Should verify HMAC-SHA256 content digest and detect unauthorized record tampering', () => {
  const item = {
    id: 'tx-test-01',
    contextKey: 'emergency.fever',
    textAr: 'ارتفاع الحرارة الحاد لدى الأطفال.',
    textEn: 'High fever in young children.',
    status: 'APPROVED_FOR_PUBLICATION',
    clinicalRiskLevel: 'HIGH'
  };

  item.contentDigest = computeItemIntegrityDigest(item);
  assert.strictEqual(verifyItemIntegrity(item), true, 'Integrity check must pass on intact item');

  // Simulate unauthorized disk tampering of clinical risk level
  const tamperedItem = { ...item, clinicalRiskLevel: 'LOW' };
  assert.strictEqual(verifyItemIntegrity(tamperedItem), false, 'Tampered item must fail integrity check');
});

// 9. Strict Scope Isolation: Zero Leakage to Patient-Facing Endpoints
runTest('Should guarantee zero leakage of reviewer identity, scores, and notes to patient view', () => {
  resetToBaseline();

  const patientText = getPublishedPatientText('triage.chest_pain_red_flag');
  assert.ok(patientText, 'Patient text must exist');

  // Verify patient-facing permitted fields
  assert.ok(patientText.contextKey);
  assert.ok(patientText.textAr);
  assert.ok(patientText.textEn);
  assert.ok(patientText.clinicalRiskLevel);

  // Strictly assert NO internal administrative or clinical reviewer details leaked
  assert.strictEqual(patientText.linguisticReviewer, undefined, 'linguisticReviewer must never be exposed to patient');
  assert.strictEqual(patientText.linguisticScore, undefined, 'linguisticScore must never be exposed to patient');
  assert.strictEqual(patientText.linguisticNotes, undefined, 'linguisticNotes must never be exposed to patient');
  assert.strictEqual(patientText.clinicalReviewer, undefined, 'clinicalReviewer must never be exposed to patient');
  assert.strictEqual(patientText.clinicalSafetyScore, undefined, 'clinicalSafetyScore must never be exposed to patient');
  assert.strictEqual(patientText.clinicalNotes, undefined, 'clinicalNotes must never be exposed to patient');
  assert.strictEqual(patientText.rejectionReason, undefined, 'rejectionReason must never be exposed to patient');
});

console.log(`\n==================================================`);
console.log(`🎯 Test Summary: ${passCount} Passed, ${failCount} Failed`);
console.log(`==================================================\n`);

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
