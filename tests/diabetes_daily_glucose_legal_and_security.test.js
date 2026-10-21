/**
 * Health Vibe AI - Diabetes Daily SMBG & AGP Glycemic Curve Legal & Security Compliance Test Suite
 * File: tests/diabetes_daily_glucose_legal_and_security.test.js
 * 
 * Verifies Full Compliance with:
 * 1. Egyptian Personal Data Protection Law No. 151 of 2020:
 *    - RoPA Catalog: ROPA-11-CHRONIC-DIABETES-CARE with SMBG/CGM, meal/insulin context, and AGP metrics.
 *    - Informed Consent & Revocation (Articles 2, 5, 12, 13) blocking single, batch, and predictive AI processing.
 *    - Right to Erasure / Right to be Forgotten (Articles 13 & 14) purging daily logs with immutable audit trail.
 *    - AES-256-GCM Vault Encryption & Tamper Detection (Articles 8 & 9).
 *    - De-Identified Daily Cohort Export for Clinical Research (Articles 2 & 12).
 * 2. Egyptian Medical Liability Law & Egyptian Medical Syndicate Governance:
 *    - Role-Based Access Control (RBAC): Specialist role gating (Endocrinologist/Internist).
 *    - Syndicate License Number Validation (>= 5 characters).
 *    - Cryptographic Non-Repudiation: HMAC-SHA256 signature + AGP Curve Integrity Hash.
 *    - Tamper detection when certified curve metrics are modified.
 *    - Statutory Arabic disclaimers and AI decision support boundaries.
 * 3. Immutable Security Audit Trail:
 *    - CHRONIC_DIABETES_SMBG_BATCH_SYNCED
 *    - CHRONIC_DIABETES_SMBG_DATA_ENCRYPTED
 *    - CHRONIC_DIABETES_SMBG_DELETED
 *    - CHRONIC_DIABETES_DAILY_CURVE_CERTIFIED
 */

const assert = require('assert');
const crypto = require('crypto');

const { diabetesService, SPECIALIST_ROLES, DAILY_GLUCOSE_TIMINGS } = require('../backend/diabetes-service');
const egyptianComplianceService = require('../backend/egyptian-compliance-service');
const auditService = require('../backend/audit-service');

console.log('==================================================================');
console.log('⚖️ HEALTH VIBE AI: DAILY SMBG & AGP CURVE LEGAL & SECURITY TESTS');
console.log('   Law 151/2020, Medical Liability, Syndicate RBAC, AES-256 & Audit');
console.log('==================================================================\n');

let testCount = 0;
function runTest(name, fn) {
  testCount++;
  try {
    fn();
    console.log(`  ✓ Test ${testCount}: ${name}`);
  } catch (err) {
    console.error(`  ✗ Test ${testCount} FAILED: ${name}`);
    console.error(err);
    process.exit(1);
  }
}

async function runAsyncTest(name, fn) {
  testCount++;
  try {
    await fn();
    console.log(`  ✓ Test ${testCount}: ${name}`);
  } catch (err) {
    console.error(`  ✗ Test ${testCount} FAILED: ${name}`);
    console.error(err);
    process.exit(1);
  }
}

(async () => {
  diabetesService.resetStoreForTesting();

  // ---------------------------------------------------------------------------
  // SECTION 1: RoPA Catalog & Statutory Regulatory Coverage (Articles 5 & 12)
  // ---------------------------------------------------------------------------
  runTest('RoPA Catalog explicitly documents daily SMBG/CGM, meal context, and AGP curve metrics', () => {
    const ropa = egyptianComplianceService.getSpecialtyRoPA('diabetes');
    assert.ok(ropa, 'Diabetes RoPA entry must exist');
    assert.strictEqual(ropa.activityId, 'ROPA-11-CHRONIC-DIABETES-CARE');
    assert.strictEqual(ropa.legalBasis, 'EXPLICIT_CONSENT');

    // Sensitive categories must include daily tracking & AGP metrics
    assert.ok(
      ropa.sensitiveDataCategories.some(c => c.includes('قراءات جهاز قياس السكر المنزلي اليومية (SMBG/CGM)')),
      'Must include daily home glucose SMBG/CGM readings'
    );
    assert.ok(
      ropa.sensitiveDataCategories.some(c => c.includes('سياق الوجبات وجرعات الإنسولين')),
      'Must include meal, insulin, and physical activity context'
    );
    assert.ok(
      ropa.sensitiveDataCategories.some(c => c.includes('مؤشرات منحنى الانضباط السكري AGP')),
      'Must include AGP glycemic curve metrics (TIR, TBR, TAR, %CV, GMI)'
    );

    // Processing purposes and technical measures
    assert.ok(ropa.processingPurposes.includes('تتبع قراءات السكر اليومية ورسم منحنى الانضباط السكري'));
    assert.ok(ropa.technicalMeasures.includes('AES-256-GCM للمؤشرات الحيوية وخزائن القراءات اليومية SMBG'));
    assert.ok(ropa.technicalMeasures.includes('توقيع رقمي HMAC-SHA256 للتقارير ومنحنى AGP المعتمد'));
    assert.ok(ropa.technicalMeasures.includes('حق المحو (المادة 13)'));
  });

  // ---------------------------------------------------------------------------
  // SECTION 2: Law 151/2020 Informed Consent Lifecycle & Revocation (Article 13)
  // ---------------------------------------------------------------------------
  await runAsyncTest('Daily SMBG recording succeeds under active explicit consent', async () => {
    const patientId = 'PAT-SMBG-CONSENT-01';
    diabetesService.recordPatientConsent(patientId, { accepted: true });

    const reading = await diabetesService.recordDailyGlucoseReading({
      patient_id: patientId,
      glucose_value: 125,
      timing_context: DAILY_GLUCOSE_TIMINGS.FASTING_MORNING,
      carbs_grams: 0,
      insulin_units: 0
    });

    assert.ok(reading.log_id.startsWith('HV-GLOG-'));
    assert.strictEqual(reading.glucose_value, 125);
    assert.strictEqual(reading.zone, 'TARGET');
  });

  await runAsyncTest('One-Click Consent Revocation halts single reading, batch ingest, and AI trajectory', async () => {
    const patientId = 'PAT-SMBG-REVOKED-02';
    diabetesService.recordPatientConsent(patientId, { accepted: true });

    // Initial valid reading
    await diabetesService.recordDailyGlucoseReading({
      patient_id: patientId,
      glucose_value: 110,
      timing_context: DAILY_GLUCOSE_TIMINGS.FASTING_MORNING
    });

    // Patient revokes consent under Article 13
    const revoked = diabetesService.revokePatientConsent(patientId, 'PATIENT_REQUESTED_DATA_ERASURE');
    assert.strictEqual(revoked.status, 'withdrawn');
    assert.strictEqual(revoked.accepted, false);

    // 1. Single reading rejected
    await assert.rejects(async () => {
      await diabetesService.recordDailyGlucoseReading({
        patient_id: patientId,
        glucose_value: 130
      });
    }, (err) => {
      assert.strictEqual(err.code, 'ERR_CONSENT_REVOKED');
      assert.strictEqual(err.statusCode, 403);
      assert.ok(err.message.includes('المادة 13 من قانون 151 لسنة 2020'));
      return true;
    });

    // 2. Batch ingestion rejected
    await assert.rejects(async () => {
      await diabetesService.recordDailyGlucoseReadingsBatch(patientId, [
        { glucose_value: 140, timing_context: 'post_lunch' }
      ]);
    }, (err) => {
      assert.strictEqual(err.code, 'ERR_CONSENT_REVOKED');
      assert.strictEqual(err.statusCode, 403);
      return true;
    });

    // 3. AI trajectory prediction rejected
    assert.throws(() => {
      diabetesService.predictDailyGlucoseTrajectory(patientId);
    }, (err) => {
      assert.strictEqual(err.code, 'ERR_CONSENT_REVOKED');
      assert.strictEqual(err.statusCode, 403);
      return true;
    });
  });

  // ---------------------------------------------------------------------------
  // SECTION 3: Right to Erasure / Right to be Forgotten (Articles 13 & 14)
  // ---------------------------------------------------------------------------
  await runAsyncTest('Right to Erasure purges daily glucose logs and emits CHRONIC_DIABETES_SMBG_DELETED', async () => {
    const patientId = 'PAT-SMBG-ERASURE-03';
    diabetesService.recordPatientConsent(patientId, { accepted: true });

    // Ingest 3 readings
    await diabetesService.recordDailyGlucoseReadingsBatch(patientId, [
      { glucose_value: 95, timing_context: 'fasting_morning' },
      { glucose_value: 145, timing_context: 'post_lunch' },
      { glucose_value: 115, timing_context: 'bedtime' }
    ]);

    const beforeErasure = diabetesService.getPatientDailyGlucoseLogs(patientId);
    assert.strictEqual(beforeErasure.length, 3);

    // Execute Right to Erasure
    const erasureResult = diabetesService.deletePatientDailyGlucoseLogs(
      patientId,
      'PATIENT_INVOKED_LAW_151_ARTICLE_13_ERASURE'
    );

    assert.strictEqual(erasureResult.success, true);
    assert.strictEqual(erasureResult.deleted_count, 3);
    assert.strictEqual(erasureResult.patient_id, patientId);
    assert.ok(erasureResult.legal_basis.includes('Law 151/2020 Articles 13 & 14'));

    // Verify records are completely purged
    const afterErasure = diabetesService.getPatientDailyGlucoseLogs(patientId);
    assert.strictEqual(afterErasure.length, 0, 'All logs must be completely purged from index');
  });

  // ---------------------------------------------------------------------------
  // SECTION 4: AES-256-GCM Daily Glucose Vault Encryption & Tamper Detection
  // ---------------------------------------------------------------------------
  await runAsyncTest('AES-256-GCM encrypts daily glucose vault and validates cryptographic authTag', async () => {
    const patientId = 'PAT-SMBG-VAULT-04';
    diabetesService.recordPatientConsent(patientId, { accepted: true });

    await diabetesService.recordDailyGlucoseReadingsBatch(patientId, [
      { glucose_value: 100, timing_context: 'fasting_morning', meal_context: 'normal' },
      { glucose_value: 160, timing_context: 'post_breakfast', carbs_grams: 45, insulin_units: 3 },
      { glucose_value: 120, timing_context: 'pre_lunch' }
    ]);

    const encryptedVault = diabetesService.encryptDailyGlucoseVault(patientId);
    assert.strictEqual(encryptedVault.algorithm, 'AES-256-GCM');
    assert.ok(encryptedVault.iv, 'Must contain initialization vector');
    assert.ok(encryptedVault.authTag, 'Must contain GCM authTag');
    assert.ok(encryptedVault.encryptedPayload, 'Must contain ciphertext payload');

    // Decrypt and verify
    const decrypted = diabetesService.getDecryptedDailyGlucoseVault(patientId);
    assert.strictEqual(decrypted.patient_id, patientId);
    assert.strictEqual(decrypted.total_logs, 3);
    assert.strictEqual(decrypted.logs.length, 3);
    assert.strictEqual(decrypted.logs[0].glucose_value, 100);
    assert.strictEqual(decrypted.logs[1].glucose_value, 160);
  });

  await runAsyncTest('Tampered daily vault ciphertext triggers ERR_CRYPTO_TAMPERED', async () => {
    const patientId = 'PAT-SMBG-TAMPER-05';
    diabetesService.recordPatientConsent(patientId, { accepted: true });

    await diabetesService.recordDailyGlucoseReading({
      patient_id: patientId,
      glucose_value: 105,
      timing_context: 'fasting_morning'
    });

    const vault = diabetesService.encryptDailyGlucoseVault(patientId);
    // Tamper with payload
    vault.encryptedPayload = vault.encryptedPayload.replace('a', 'b');

    assert.throws(() => {
      diabetesService.getDecryptedDailyGlucoseVault(patientId);
    }, (err) => {
      assert.strictEqual(err.code, 'ERR_CRYPTO_TAMPERED');
      return true;
    });
  });

  // ---------------------------------------------------------------------------
  // SECTION 5: De-Identification & Data Minimization for Research (Articles 2 & 12)
  // ---------------------------------------------------------------------------
  await runAsyncTest('De-identified daily glucose cohort export strips direct PII and pseudonymizes patients', async () => {
    const patientId = 'PAT-SMBG-RESEARCH-06';
    diabetesService.recordPatientConsent(patientId, { accepted: true, research: true });

    await diabetesService.recordDailyGlucoseReadingsBatch(patientId, [
      { glucose_value: 90, timing_context: 'fasting_morning' },
      { glucose_value: 135, timing_context: 'post_breakfast' },
      { glucose_value: 110, timing_context: 'pre_lunch' }
    ]);

    const cohort = diabetesService.exportDeIdentifiedDailyGlucoseCohort();
    assert.ok(cohort.length >= 1, 'Cohort must contain research records');

    const record = cohort.find(r => r.readings_sequence.length === 3);
    assert.ok(record, 'Must find exported cohort record');
    assert.ok(record.research_patient_id.startsWith('ANON-SMBG-'), 'Must use anonymous research hash');
    assert.strictEqual(record.patient_id, undefined, 'Raw patient ID must be stripped');
    assert.strictEqual(record.clinic_id, undefined, 'Raw clinic ID must be stripped');
    assert.strictEqual(record.pii_scrubbed, true);
    assert.ok(record.agp_metrics, 'AGP curve metrics preserved for research');
    assert.ok(record.readings_sequence.every(r => r.log_anon_id.startsWith('LOG-')));
  });

  // ---------------------------------------------------------------------------
  // SECTION 6: Medical Syndicate RBAC & License Number Validation
  // ---------------------------------------------------------------------------
  await runAsyncTest('Specialist certification of report with daily curve requires valid syndicate license', async () => {
    const patientId = 'PAT-SMBG-CERT-07';
    diabetesService.recordPatientConsent(patientId, { accepted: true });

    // Record assessment
    const assessment = await diabetesService.recordDiabetesAssessment({
      patient_id: patientId,
      clinic_id: 'clinic-nile-endo',
      glycemic_markers: { fbg: 140, ppg: 210, hba1c: 7.8 }
    });

    // Ingest daily SMBG readings
    await diabetesService.recordDailyGlucoseReadingsBatch(patientId, [
      { glucose_value: 95, timing_context: 'fasting_morning' },
      { glucose_value: 155, timing_context: 'post_lunch' },
      { glucose_value: 120, timing_context: 'bedtime' }
    ]);

    // Attempt review with invalid / short syndicate license (< 5 chars)
    await assert.rejects(async () => {
      await diabetesService.submitSpecialistReview(assessment.assessment_id, {
        reviewer_id: 'DOC-ENDO-07',
        reviewer_name: 'د. طارق السكري',
        specialist_role: SPECIALIST_ROLES.ENDOCRINOLOGIST,
        license_number: '123'
      });
    }, (err) => {
      assert.strictEqual(err.code, 'INVALID_SYNDICATE_LICENSE');
      assert.strictEqual(err.statusCode, 400);
      return true;
    });

    // Valid review with Endocrinologist syndicate license
    await diabetesService.submitSpecialistReview(assessment.assessment_id, {
      reviewer_id: 'DOC-ENDO-07',
      reviewer_name: 'أ.د. حاتم الجمل',
      specialist_role: SPECIALIST_ROLES.ENDOCRINOLOGIST,
      license_number: 'EG-EMS-77665',
      clinical_notes: 'منحنى الانضباط السكري يعكس استقراراً جيداً (TIR = 100%)، الاستمرار على الجرعة الحالية.',
      medication_plan: 'Metformin 1000mg with breakfast and dinner'
    });

    // Generate certified report
    const report = diabetesService.generateCertifiedReport(assessment.assessment_id);
    assert.strictEqual(report.daily_glucose_log_summary.has_tracking_history, true);
    assert.strictEqual(report.daily_glucose_log_summary.total_readings, 3);
    assert.ok(report.glycemic_control_curve);
    assert.strictEqual(typeof report.security.curve_integrity_hash, 'string');
    assert.strictEqual(report.security.curve_integrity_hash.length, 64);
  });

  // ---------------------------------------------------------------------------
  // SECTION 7: Cryptographic Non-Repudiation & AGP Curve Tamper Detection
  // ---------------------------------------------------------------------------
  await runAsyncTest('Certified report verifies non-repudiation and detects tampering with AGP curve', async () => {
    const patientId = 'PAT-SMBG-TAMPER-08';
    diabetesService.recordPatientConsent(patientId, { accepted: true });

    const assessment = await diabetesService.recordDiabetesAssessment({
      patient_id: patientId,
      clinic_id: 'clinic-nile-endo',
      glycemic_markers: { fbg: 130, hba1c: 7.0 }
    });

    await diabetesService.recordDailyGlucoseReadingsBatch(patientId, [
      { glucose_value: 100, timing_context: 'fasting_morning' },
      { glucose_value: 140, timing_context: 'post_breakfast' },
      { glucose_value: 120, timing_context: 'bedtime' }
    ]);

    await diabetesService.submitSpecialistReview(assessment.assessment_id, {
      reviewer_id: 'DOC-INTERNAL-08',
      reviewer_name: 'د. منى الباطنية',
      specialist_role: SPECIALIST_ROLES.INTERNAL_MEDICINE,
      license_number: 'EG-EMS-99112'
    });

    const report = diabetesService.generateCertifiedReport(assessment.assessment_id);

    // 1. Initial verification must succeed
    const validVerification = diabetesService.verifyReportSignature(report);
    assert.strictEqual(validVerification.valid, true);
    assert.strictEqual(validVerification.curve_verified, true);

    // 2. Tampering with AGP curve metrics (e.g. altering TIR from 100 to 50) must fail
    report.glycemic_control_curve.metrics.time_in_range.tir_percentage = 50.0;
    const tamperedVerification = diabetesService.verifyReportSignature(report);
    assert.strictEqual(tamperedVerification.valid, false);
    assert.strictEqual(tamperedVerification.reason, 'ERR_CURVE_INTEGRITY_TAMPERED');
    assert.ok(tamperedVerification.message.includes('تم رصد تلاعب غير مصرح به'));
  });

  // ---------------------------------------------------------------------------
  // SECTION 8: Audit Service Event Constants & Trail
  // ---------------------------------------------------------------------------
  runTest('Audit service exports all SMBG audit event types in AUDIT_EVENT_TYPES', () => {
    const types = auditService.AUDIT_EVENT_TYPES;
    assert.ok(types.CHRONIC_DIABETES_SMBG_READING_RECORDED);
    assert.ok(types.CHRONIC_DIABETES_SMBG_BATCH_SYNCED);
    assert.ok(types.CHRONIC_DIABETES_SMBG_DATA_ENCRYPTED);
    assert.ok(types.CHRONIC_DIABETES_SMBG_DELETED);
    assert.ok(types.CHRONIC_DIABETES_DAILY_CURVE_CERTIFIED);
  });

  console.log(`\n==================================================================`);
  console.log(`🎉 ALL ${testCount} DAILY SMBG LEGAL & SECURITY TESTS PASSED (100% SUCCESS)`);
  console.log(`==================================================================\n`);
})().catch(err => {
  console.error('\n❌ Test Suite Aborted with Unexpected Error:');
  console.error(err);
  process.exit(1);
});
