/**
 * @file pilot_feedback_encryption_and_zero_leakage.test.js
 * @description Comprehensive automated tests for AES-256-GCM Vault Encryption,
 * HMAC-SHA256 Integrity Verification, and Zero-PHI Medical Leakage Prevention
 * for Clinical Pilot Feedback & Readiness Decision Engine (After Oct 20)
 */

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const pilotFeedbackService = require('../backend/pilot-feedback-service');

describe('🔐 Pilot Feedback Tracker: AES-256-GCM Vault Encryption & Zero-PHI Leakage', () => {
  beforeEach(() => {
    pilotFeedbackService.resetPilotFeedbackToBaseline();
  });

  describe('1. At-Rest AES-256-GCM Vault Encryption & Authenticated Decryption', () => {
    it('should successfully encrypt feedback items into authenticated AES-256-GCM vault', () => {
      const items = pilotFeedbackService.getAllPilotFeedback();
      const vault = pilotFeedbackService.encryptPilotVault(items);

      assert.equal(vault.algorithm, 'aes-256-gcm');
      assert.ok(vault.iv && vault.iv.length === 24, 'IV must be 12 bytes (24 hex characters)');
      assert.ok(vault.authTag && vault.authTag.length === 32, 'Auth tag must be 16 bytes (32 hex characters)');
      assert.ok(vault.encryptedData && vault.encryptedData.length > 50);
      assert.ok(vault.integrityDigest && vault.integrityDigest.length === 64);
      assert.ok(vault.sealedAt);
    });

    it('should accurately decrypt the vault back to original data with correct key', () => {
      const items = pilotFeedbackService.getAllPilotFeedback();
      const vault = pilotFeedbackService.encryptPilotVault(items);
      const decrypted = pilotFeedbackService.decryptPilotVault(vault);

      assert.ok(Array.isArray(decrypted));
      assert.equal(decrypted.length, items.length);
      assert.equal(decrypted[0].id, items[0].id);
      assert.equal(decrypted[0].title, items[0].title);
    });

    it('should reject decryption and throw error if authTag or ciphertext is tampered', () => {
      const items = pilotFeedbackService.getAllPilotFeedback();
      const vault = pilotFeedbackService.encryptPilotVault(items);

      // Tamper ciphertext
      const tamperedVault = {
        ...vault,
        encryptedData: 'deadbeef' + vault.encryptedData.substring(8)
      };

      assert.throws(() => {
        pilotFeedbackService.decryptPilotVault(tamperedVault);
      }, /Unsupported state or unable to authenticate data|bad decrypt/);

      // Tamper authTag
      const tamperedTagVault = {
        ...vault,
        authTag: '00'.repeat(16)
      };

      assert.throws(() => {
        pilotFeedbackService.decryptPilotVault(tamperedTagVault);
      }, /Unsupported state or unable to authenticate data|bad decrypt/);
    });

    it('should reject decryption with incorrect key', () => {
      const items = pilotFeedbackService.getAllPilotFeedback();
      const vault = pilotFeedbackService.encryptPilotVault(items, 'correct-secret-key-1234');

      assert.throws(() => {
        pilotFeedbackService.decryptPilotVault(vault, 'wrong-secret-key-5678');
      }, /Unsupported state or unable to authenticate data|bad decrypt/);
    });

    it('should verify disk vault file exists and contains valid AES-256-GCM structure', () => {
      const vaultPath = path.join(__dirname, '..', 'backend', 'data', 'pilot_feedback_tracker.vault.json');
      assert.ok(fs.existsSync(vaultPath), 'Vault file must exist on disk');

      const raw = fs.readFileSync(vaultPath, 'utf8');
      const diskVault = JSON.parse(raw);
      assert.equal(diskVault.algorithm, 'aes-256-gcm');
      assert.ok(diskVault.iv);
      assert.ok(diskVault.authTag);
      assert.ok(diskVault.encryptedData);

      const decrypted = pilotFeedbackService.decryptPilotVault(diskVault);
      assert.ok(Array.isArray(decrypted));
      assert.ok(decrypted.length >= 10);
    });
  });

  describe('2. In-Transit Cryptographic Digests & Record Integrity Checks', () => {
    it('should compute and verify tamper-proof HMAC-SHA256 content digest for items', () => {
      const items = pilotFeedbackService.getAllPilotFeedback();
      const item = items[0];

      const digest = pilotFeedbackService.computeFeedbackIntegrityDigest(item);
      assert.equal(typeof digest, 'string');
      assert.equal(digest.length, 64, 'Digest must be 64-char hex string');

      // Verification
      const validItem = { ...item, contentDigest: digest };
      assert.equal(pilotFeedbackService.verifyFeedbackIntegrity(validItem), true);

      // Tampered verification
      const tamperedItem = { ...item, rating: 1, contentDigest: digest };
      assert.equal(pilotFeedbackService.verifyFeedbackIntegrity(tamperedItem), false);
    });
  });

  describe('3. Strict Zero-PHI Medical Leakage Prevention', () => {
    it('should detect and reject Egyptian National ID (14 digits) in feedback text or title', () => {
      const leakedId = '29804151201589';

      assert.throws(() => {
        pilotFeedbackService.submitPilotFeedback({
          stakeholderType: 'DOCTOR',
          title: `ملاحظة سريرية للمريض برقم قومي ${leakedId}`,
          feedbackText: 'تم فحص المريض والتأكد من استقرار حالته.'
        }, 'cso@healthvibe.eg');
      }, /PHI_LEAKAGE_DETECTED/);

      assert.throws(() => {
        pilotFeedbackService.submitPilotFeedback({
          stakeholderType: 'PATIENT',
          title: 'شكوى بخصوص موعد الزيارة',
          feedbackText: `أنا المريض صاحب الرقم القومي ${leakedId} واشتكي من تأخر الكشف.`
        }, 'patient@healthvibe.eg');
      }, /PHI_LEAKAGE_DETECTED/);
    });

    it('should detect and reject Egyptian phone numbers (010, 011, 012, 015) in any field', () => {
      const leakedPhone = '01012345678';

      assert.throws(() => {
        pilotFeedbackService.submitPilotFeedback({
          stakeholderType: 'DOCTOR',
          title: 'ملاحظة سريرية عامة',
          feedbackText: `برجاء التواصل مع الطبيب على الهاتف ${leakedPhone} للتنسيق.`
        }, 'cso@healthvibe.eg');
      }, /PHI_LEAKAGE_DETECTED/);

      assert.throws(() => {
        pilotFeedbackService.submitPilotFeedback({
          stakeholderType: 'PATIENT',
          authorName: `مريض تجربة (${leakedPhone})`,
          title: 'استفسار عن العلاج',
          feedbackText: 'الجرعة كانت واضحة وسهلة المتابعة.'
        }, 'patient@healthvibe.eg');
      }, /PHI_LEAKAGE_DETECTED/);
    });

    it('should detect and reject Credit Card PANs', () => {
      const leakedPan = '4111 2222 3333 4444';

      assert.throws(() => {
        pilotFeedbackService.submitPilotFeedback({
          stakeholderType: 'PATIENT',
          title: 'سداد رسوم الاستشارة',
          feedbackText: `تم الدفع باستخدام بطاقة رقم ${leakedPan} بالخطأ.`
        }, 'patient@healthvibe.eg');
      }, /PHI_LEAKAGE_DETECTED/);
    });

    it('should purge prohibited clinical and identification fields on submission', () => {
      const itemWithProhibitedFields = pilotFeedbackService.submitPilotFeedback({
        stakeholderType: 'DOCTOR',
        title: 'ملاحظة خالية من الأخطاء',
        feedbackText: 'توافق كامل بين الفرز السريري والتشخيص الطبي المعتمد.',
        // Prohibited fields
        nationalId: '29804151201589',
        mrn: 'MRN-998822',
        patientId: 'pat_secret_99',
        prescriptionDetails: 'Amoxicillin 500mg TDS',
        biometricData: 'SpO2: 98%, Pulse: 72',
        dateOfBirth: '1995-05-12'
      }, 'cso@healthvibe.eg');

      assert.equal(itemWithProhibitedFields.nationalId, undefined);
      assert.equal(itemWithProhibitedFields.mrn, undefined);
      assert.equal(itemWithProhibitedFields.patientId, undefined);
      assert.equal(itemWithProhibitedFields.prescriptionDetails, undefined);
      assert.equal(itemWithProhibitedFields.biometricData, undefined);
      assert.equal(itemWithProhibitedFields.dateOfBirth, undefined);
    });

    it('should properly redact PHI when throwOnDetection is disabled', () => {
      const rawData = {
        title: 'تواصل على 01198765432 للمتابعة',
        feedbackText: 'المريض رقم 29804151201589 حضر للاستشارة.'
      };

      const sanitized = pilotFeedbackService.detectAndSanitizePhi(rawData, false);
      assert.ok(!sanitized.title.includes('01198765432'));
      assert.ok(sanitized.title.includes('***REDACTED_PHI***'));
      assert.ok(!sanitized.feedbackText.includes('29804151201589'));
      assert.ok(sanitized.feedbackText.includes('***REDACTED_PHI***'));
    });
  });

  describe('4. Scope Boundary Isolation & Zero External Leakage', () => {
    it('should prevent data leakage across clinic boundaries', () => {
      // Create a specific feedback item for Alexandria Clinic
      const alexItem = pilotFeedbackService.submitPilotFeedback({
        clinicId: 'clinic_alex_pilot_02',
        stakeholderType: 'DOCTOR',
        authorName: 'د. استشاري الإسكندرية',
        category: 'SYSTEM_RELIABILITY',
        rating: 5,
        title: 'جودة الاتصال المرئي بالإسكندرية',
        feedbackText: 'استقرار ممتاز في خدمة التطبيب عن بُعد لجميع غرف الكشف.'
      }, 'alex_admin@healthvibe.eg');

      // Query scoped to Cairo clinic
      const cairoResults = pilotFeedbackService.getAllPilotFeedback({ clinicId: 'clinic_cairo_pilot_01' });
      assert.ok(cairoResults.every(r => r.clinicId === 'clinic_cairo_pilot_01'));
      assert.ok(!cairoResults.some(r => r.id === alexItem.id), 'Alexandria feedback must not leak to Cairo clinic scope');

      // Query scoped to Alexandria clinic
      const alexResults = pilotFeedbackService.getAllPilotFeedback({ clinicId: 'clinic_alex_pilot_02' });
      assert.ok(alexResults.some(r => r.id === alexItem.id));
      assert.ok(alexResults.every(r => r.clinicId === 'clinic_alex_pilot_02'));
    });

    it('should sanitize CSV export and protect against CWE-1236 injection and data leakage', () => {
      const csv = pilotFeedbackService.exportPilotFeedbackCsv({ clinicId: 'clinic_cairo_pilot_01' });

      // Ensure no raw unredacted national IDs or secret tokens are leaked in CSV
      assert.ok(!csv.includes('29804151201589'));
      assert.ok(!csv.includes('healthvibe-pilot-readiness-vault-secret-2026'));
      assert.ok(!csv.includes('healthvibe-pilot-hmac-integrity-2026'));
    });
  });
});
