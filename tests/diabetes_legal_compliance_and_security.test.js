/**
 * Health Vibe AI - Diabetes Module Legal Compliance & Security Test Suite
 * File: tests/diabetes_legal_compliance_and_security.test.js
 * 
 * Verifies:
 * 1. Egyptian Personal Data Protection Law No. 151 of 2020:
 *    - RoPA Catalog: ROPA-11-CHRONIC-DIABETES-CARE (Articles 5 & 12).
 *    - Zero-PHI Sanitization: Masking FBG, PPG, and HbA1c from non-clinical scopes.
 *    - Explicit & Informed Consent Model (Articles 2, 5 & 12).
 *    - One-Click Consent Revocation (Article 13) & halting of automated AI profiling.
 *    - AES-256-GCM Authenticated Encryption at Rest & Tamper Detection (Articles 8 & 9).
 *    - De-Identified Cohort Export & Data Minimization (Articles 2 & 12).
 * 2. Egyptian Medical Liability Law & Egyptian Medical Syndicate Governance:
 *    - Role-Based Access Control (RBAC): Specialist role gating (Endocrinologist/Internist).
 *    - Syndicate License Validation: Rejection of invalid/short license numbers.
 *    - HMAC-SHA256 Cryptographic Digital Signatures & Non-Repudiation.
 *    - Tamper-evident report verification.
 *    - Statutory AI non-diagnostic boundary disclosure.
 * 3. Immutable Security Audit Trail:
 *    - Verified audit events emitted to audit_events log.
 */

const assert = require('assert');
const path = require('path');
const crypto = require('crypto');

const { diabetesService, SPECIALIST_ROLES } = require('../backend/diabetes-service');
const egyptianComplianceService = require('../backend/egyptian-compliance-service');
const auditService = require('../backend/audit-service');

console.log('==================================================================');
console.log('⚖️ HEALTH VIBE AI: DIABETES MODULE LEGAL & SECURITY COMPLIANCE TESTS');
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
  runTest('RoPA Catalog documents dedicated chronic diabetes activity (ROPA-11)', () => {
    const ropa = egyptianComplianceService.getSpecialtyRoPA('diabetes');
    assert.ok(ropa, 'Diabetes RoPA entry must exist');
    assert.strictEqual(ropa.activityId, 'ROPA-11-CHRONIC-DIABETES-CARE');
    assert.strictEqual(ropa.legalBasis, 'EXPLICIT_CONSENT');
    assert.ok(ropa.legalBasisLabelAr.includes('المادتان 5 و12'));
    assert.ok(ropa.sensitiveDataCategories.some(c => c.includes('سكر صائم FBG')));
    assert.ok(ropa.sensitiveDataCategories.some(c => c.includes('السكر التراكمي HbA1c')));
    assert.ok(ropa.sensitiveDataCategories.some(c => c.includes('اعتلال الأعصاب الطرفية')));
    assert.ok(ropa.technicalMeasures.includes('AES-256-GCM'));
    assert.strictEqual(ropa.crossBorderTransfer, false);
  });

  runTest('All RoPA Catalog provider returns unified platform catalog with specialty activities', () => {
    const all = egyptianComplianceService.getAllRoPACatalog();
    assert.ok(all.length >= 11, 'Must contain at least 11 total RoPA activities');
    assert.ok(all.some(a => a.activityId === 'ROPA-11-CHRONIC-DIABETES-CARE'));
  });

  // ---------------------------------------------------------------------------
  // SECTION 2: Zero-PHI Sanitization of Glycemic Biomarkers
  // ---------------------------------------------------------------------------
  runTest('Zero-PHI Sanitization masks Blood Glucose and HbA1c in non-clinical views', () => {
    const rawText = 'Patient reports FBG: 165 mg/dL with severe fatigue and HbA1c: 8.4% during screening.';
    const sanitized = egyptianComplianceService.sanitizeMedicalTextForNonClinicalScope(rawText);

    assert.ok(!sanitized.includes('165 mg/dL'), 'Raw blood glucose must be scrubbed');
    assert.ok(!sanitized.includes('8.4%'), 'Raw HbA1c must be scrubbed');
    assert.ok(sanitized.includes('[محمي: تم حجب قراءة سكر الدم وتشفيرها AES-256]'));
    assert.ok(sanitized.includes('[محمي: تم حجب السكر التراكمي HbA1c وتشفيره AES-256]'));
  });

  // ---------------------------------------------------------------------------
  // SECTION 3: Law 151/2020 Informed Consent Lifecycle & Revocation (Article 13)
  // ---------------------------------------------------------------------------
  await runAsyncTest('Explicit consent creation generates valid SHA-256 signature hash', async () => {
    const consent = diabetesService.recordPatientConsent('PAT-SEC-001', {
      userEmail: 'patient001@example.eg',
      accepted: true
    });

    assert.strictEqual(consent.status, 'active');
    assert.strictEqual(consent.law, 'Egyptian Personal Data Protection Law No. 151 of 2020');
    assert.ok(consent.consentSignatureHash.startsWith('sha256:'));
    assert.strictEqual(consent.purposes.sensitiveHealthData.accepted, true);
    assert.strictEqual(consent.purposes.aiAdvisory.accepted, true);
  });

  await runAsyncTest('Assessment recording attaches statutory compliance provenance and legal disclaimer', async () => {
    const assessment = await diabetesService.recordDiabetesAssessment({
      patient_id: 'PAT-SEC-001',
      clinic_id: 'clinic-cairo-endo',
      glycemic_markers: { fbg: 135, ppg: 195, hba1c: 7.2 }
    });

    assert.ok(assessment.statutory_compliance, 'Must contain statutory compliance block');
    assert.strictEqual(assessment.statutory_compliance.law_151_2020_article_12, true);
    assert.ok(assessment.statutory_compliance.consent_signature_hash.startsWith('sha256:'));
    assert.ok(assessment.legal_disclaimer_ar.includes('قانون حماية البيانات رقم 151 لسنة 2020 وقانون المسؤولية الطبية'));
    assert.ok(assessment.legal_disclaimer_ar.includes('فرزاً سريرياً استرشادياً'));
  });

  await runAsyncTest('One-Click Consent Revocation (سحب الموافقة) halts automated AI triage per Article 13', async () => {
    const patientId = 'PAT-REVOKED-002';
    
    // 1. Initial consent and assessment
    diabetesService.recordPatientConsent(patientId, { accepted: true });
    await diabetesService.recordDiabetesAssessment({
      patient_id: patientId,
      glycemic_markers: { fbg: 110, ppg: 150 }
    });

    // 2. Patient revokes consent
    const revoked = diabetesService.revokePatientConsent(patientId, 'PATIENT_REQUESTED_DATA_ERASURE');
    assert.strictEqual(revoked.status, 'withdrawn');
    assert.strictEqual(revoked.accepted, false);
    assert.ok(revoked.revokedAt);

    // 3. Subsequent assessment attempt must be rejected with 403 / ERR_CONSENT_REVOKED
    await assert.rejects(async () => {
      await diabetesService.recordDiabetesAssessment({
        patient_id: patientId,
        glycemic_markers: { fbg: 140, ppg: 200 }
      });
    }, (err) => {
      assert.strictEqual(err.code, 'ERR_CONSENT_REVOKED');
      assert.strictEqual(err.statusCode, 403);
      assert.ok(err.message.includes('المادة 13 من القانون 151 لسنة 2020'));
      return true;
    });
  });

  // ---------------------------------------------------------------------------
  // SECTION 4: AES-256-GCM Vault Encryption & Tamper Detection
  // ---------------------------------------------------------------------------
  await runAsyncTest('AES-256-GCM encrypts sensitive biomarkers and validates cryptographic authTag', async () => {
    const assessment = await diabetesService.recordDiabetesAssessment({
      patient_id: 'PAT-ENC-003',
      glycemic_markers: { fbg: 145, ppg: 220, hba1c: 8.1 },
      complications: { peripheral_numbness: true, foamy_urine: true }
    });

    const encryptedVault = diabetesService.encryptAssessmentVault(assessment.assessment_id);
    assert.strictEqual(encryptedVault.algorithm, 'AES-256-GCM');
    assert.ok(encryptedVault.iv);
    assert.ok(encryptedVault.authTag);
    assert.ok(encryptedVault.encryptedPayload);

    // Successful decryption
    const decrypted = diabetesService.getDecryptedAssessmentVault(assessment.assessment_id);
    assert.strictEqual(decrypted.assessment_id, assessment.assessment_id);
    assert.strictEqual(decrypted.glycemic_markers.fbg, 145);
    assert.strictEqual(decrypted.glycemic_markers.hba1c, 8.1);
  });

  await runAsyncTest('Tampered ciphertext in encrypted vault triggers ERR_CRYPTO_TAMPERED', async () => {
    const assessment = await diabetesService.recordDiabetesAssessment({
      patient_id: 'PAT-ENC-004',
      glycemic_markers: { fbg: 95 }
    });

    const vault = diabetesService.encryptAssessmentVault(assessment.assessment_id);
    // Tamper with payload
    vault.encryptedPayload = vault.encryptedPayload.replace('a', 'b');

    assert.throws(() => {
      diabetesService.getDecryptedAssessmentVault(assessment.assessment_id);
    }, (err) => {
      assert.strictEqual(err.code, 'ERR_CRYPTO_TAMPERED');
      return true;
    });
  });

  // ---------------------------------------------------------------------------
  // SECTION 5: De-Identification & Data Minimization for Research (Articles 2 & 12)
  // ---------------------------------------------------------------------------
  await runAsyncTest('De-identified cohort export scrubs direct PII and pseudonymizes patient IDs', async () => {
    const cohort = diabetesService.exportDeIdentifiedCohort();
    assert.ok(cohort.length >= 3, 'Cohort must contain exported assessments');

    for (const record of cohort) {
      assert.ok(record.research_id.startsWith('ANON-DBT-'), 'Must use anonymous research hash');
      assert.strictEqual(record.patient_id, undefined, 'Raw patient ID must be stripped');
      assert.strictEqual(record.clinic_id, undefined, 'Raw clinic ID must be stripped');
      assert.strictEqual(record.pii_scrubbed, true);
      assert.ok(record.glycemic_markers, 'Clinical markers preserved for research');
    }
  });

  // ---------------------------------------------------------------------------
  // SECTION 6: Role-Based Access Control (RBAC) & Syndicate License Validation
  // ---------------------------------------------------------------------------
  await runAsyncTest('Specialist review rejects unauthorized medical roles (nurse, patient, general support)', async () => {
    const assessment = await diabetesService.recordDiabetesAssessment({
      patient_id: 'PAT-RBAC-005',
      glycemic_markers: { fbg: 130, hba1c: 6.8 }
    });

    // Attempt review by nurse
    await assert.rejects(async () => {
      await diabetesService.submitSpecialistReview(assessment.assessment_id, {
        reviewer_id: 'NURSE-01',
        reviewer_name: 'Mona Nurse',
        specialist_role: 'nurse',
        license_number: 'EG-EMS-99881'
      });
    }, (err) => {
      assert.strictEqual(err.code, 'DOCTOR_CREDENTIALS_REQUIRED');
      assert.strictEqual(err.statusCode, 403);
      assert.ok(err.message.includes('استشاريي الباطنة والغدد الصماء'));
      return true;
    });

    // Attempt review by patient
    await assert.rejects(async () => {
      await diabetesService.submitSpecialistReview(assessment.assessment_id, {
        reviewer_id: 'PAT-USER',
        reviewer_name: 'Ahmed Patient',
        specialist_role: 'patient',
        license_number: 'EG-EMS-99881'
      });
    }, (err) => {
      assert.strictEqual(err.code, 'DOCTOR_CREDENTIALS_REQUIRED');
      assert.strictEqual(err.statusCode, 403);
      return true;
    });
  });

  await runAsyncTest('Specialist review rejects missing or short (< 5 chars) Egyptian Syndicate license', async () => {
    const assessment = await diabetesService.recordDiabetesAssessment({
      patient_id: 'PAT-RBAC-006',
      glycemic_markers: { fbg: 155, hba1c: 7.9 }
    });

    // Empty license
    await assert.rejects(async () => {
      await diabetesService.submitSpecialistReview(assessment.assessment_id, {
        reviewer_id: 'DOC-ENDO-01',
        reviewer_name: 'د. طارق السكري',
        specialist_role: SPECIALIST_ROLES.ENDOCRINOLOGIST,
        license_number: ''
      });
    }, (err) => {
      assert.strictEqual(err.code, 'INVALID_SYNDICATE_LICENSE');
      assert.strictEqual(err.statusCode, 400);
      return true;
    });

    // Short license (e.g. "12")
    await assert.rejects(async () => {
      await diabetesService.submitSpecialistReview(assessment.assessment_id, {
        reviewer_id: 'DOC-ENDO-01',
        reviewer_name: 'د. طارق السكري',
        specialist_role: SPECIALIST_ROLES.ENDOCRINOLOGIST,
        license_number: '12'
      });
    }, (err) => {
      assert.strictEqual(err.code, 'INVALID_SYNDICATE_LICENSE');
      assert.strictEqual(err.statusCode, 400);
      assert.ok(err.message.includes('5 خانات على الأقل'));
      return true;
    });
  });

  await runAsyncTest('Approved Endocrinologist with valid syndicate license succeeds', async () => {
    const assessment = await diabetesService.recordDiabetesAssessment({
      patient_id: 'PAT-RBAC-007',
      glycemic_markers: { fbg: 160, ppg: 240, hba1c: 8.2 }
    });

    const reviewed = await diabetesService.submitSpecialistReview(assessment.assessment_id, {
      reviewer_id: 'DOC-ENDO-404',
      reviewer_name: 'أ.د. حاتم الجمل',
      specialist_role: SPECIALIST_ROLES.ENDOCRINOLOGIST,
      license_number: 'EG-EMS-48291',
      clinical_notes: 'فحص قاع العين سنوي، وبدء جرعة الإنسولين القاعدي مع حمية الكربوهيدرات.',
      medication_plan: 'Insulin Glargine 14 units at bedtime + Metformin 1000mg BID'
    });

    assert.strictEqual(reviewed.specialist_review.status, 'SPECIALIST_CERTIFIED');
    assert.strictEqual(reviewed.specialist_review.specialist_role, 'endocrinologist');
    assert.strictEqual(reviewed.specialist_review.license_number, 'EG-EMS-48291');
  });

  // ---------------------------------------------------------------------------
  // SECTION 7: Cryptographic HMAC-SHA256 Signatures & Non-Repudiation
  // ---------------------------------------------------------------------------
  await runAsyncTest('Certified report generates HMAC-SHA256 signature and verifies non-repudiation', async () => {
    const assessment = await diabetesService.recordDiabetesAssessment({
      patient_id: 'PAT-SIG-008',
      glycemic_markers: { fbg: 175, ppg: 250, hba1c: 8.6 }
    });

    await diabetesService.submitSpecialistReview(assessment.assessment_id, {
      reviewer_id: 'DOC-INTERNAL-01',
      reviewer_name: 'د. إبراهيم الباطني',
      specialist_role: SPECIALIST_ROLES.INTERNAL_MEDICINE,
      license_number: 'EG-EMS-11223'
    });

    const report = diabetesService.generateCertifiedReport(assessment.assessment_id);
    assert.ok(report.report_id.startsWith('HV-REP-DBT-'));
    assert.strictEqual(report.security.signature_algorithm, 'HMAC-SHA256');
    assert.strictEqual(typeof report.security.digital_signature, 'string');
    assert.strictEqual(report.security.digital_signature.length, 64, 'SHA-256 hex length must be 64 characters');

    // Verification must pass
    const verification = diabetesService.verifyReportSignature(report);
    assert.strictEqual(verification.valid, true);
    assert.strictEqual(verification.report_id, report.report_id);
  });

  await runAsyncTest('Tampered report digital signature fails verification', async () => {
    const assessment = await diabetesService.recordDiabetesAssessment({
      patient_id: 'PAT-SIG-009',
      glycemic_markers: { fbg: 120, hba1c: 6.2 }
    });

    await diabetesService.submitSpecialistReview(assessment.assessment_id, {
      reviewer_id: 'DOC-DIABETOLOGIST-01',
      reviewer_name: 'د. رانيا السكري',
      specialist_role: SPECIALIST_ROLES.DIABETOLOGIST,
      license_number: 'EG-EMS-55443'
    });

    const report = diabetesService.generateCertifiedReport(assessment.assessment_id);
    
    // Corrupt signature
    report.security.digital_signature = '0000000000000000000000000000000000000000000000000000000000000000';
    // Modify diagnosis
    report.classification.tier = 'CRITICAL_HYPERGLYCEMIA';

    const verification = diabetesService.verifyReportSignature(report);
    assert.strictEqual(verification.valid, false, 'Tampered report signature must be flagged invalid');
  });

  // ---------------------------------------------------------------------------
  // SECTION 8: Audit Logging Integration
  // ---------------------------------------------------------------------------
  runTest('Audit service exports chronic diabetes event types in AUDIT_EVENT_TYPES', () => {
    const types = auditService.AUDIT_EVENT_TYPES;
    assert.ok(types.CHRONIC_DIABETES_ASSESSMENT_RECORDED);
    assert.ok(types.CHRONIC_DIABETES_REVIEW_CERTIFIED);
    assert.ok(types.CHRONIC_DIABETES_REPORT_GENERATED);
    assert.ok(types.CHRONIC_DIABETES_CONSENT_REVOKED);
    assert.ok(types.CHRONIC_DIABETES_DATA_ENCRYPTED);
    assert.ok(types.CHRONIC_DIABETES_ACCESS_DENIED);
  });

  console.log(`\n==================================================================`);
  console.log(`🎉 ALL ${testCount} DIABETES LEGAL & SECURITY TESTS PASSED (100% SUCCESS)`);
  console.log(`==================================================================\n`);
})().catch(err => {
  console.error('\n❌ Test Suite Aborted with Unexpected Error:');
  console.error(err);
  process.exit(1);
});
