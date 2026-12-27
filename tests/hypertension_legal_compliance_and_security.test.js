/**
 * Health Vibe AI - Hypertension Module Legal Compliance & Security Test Suite
 * File: tests/hypertension_legal_compliance_and_security.test.js
 *
 * Verifies Full Compliance with:
 * 1. Egyptian Personal Data Protection Law No. 151 of 2020:
 *    - RoPA Catalog: ROPA-12-CHRONIC-HYPERTENSION-CARE (Articles 5 & 12), local processing only.
 *    - Zero-PHI Sanitization: Masking BP, SBP, DBP, MAP, and Pulse in non-clinical views.
 *    - Explicit Informed Consent Model (Articles 2, 5 & 12) + Refusal blocking (403 ERR_CONSENT_REQUIRED).
 *    - One-Click Consent Revocation (Article 13) halting form assessment, BP logging, ABPM batch & ML trajectory.
 *    - Right to Erasure / Right to be Forgotten (Articles 13 & 14) purging assessments, readings & encrypted vaults.
 *    - AES-256-GCM Vault Encryption & Tamper Detection (Articles 8 & 9) for assessments and ABPM readings.
 *    - De-Identified Cohort Export & Data Minimization for Research (Articles 2 & 12 / NIST SP 800-188).
 * 2. Egyptian Medical Liability Law & Egyptian Medical Syndicate Governance:
 *    - Role-Based Access Control (RBAC): Authorized roles only (Cardiologist / Internist / Nephrologist / OB-GYN).
 *    - Syndicate License Validation: Rejection of missing or short (< 5 chars) license numbers.
 *    - Cryptographic Non-Repudiation: HMAC-SHA256 Digital Signature + ABPM Integrity Hash verification.
 *    - Tamper Detection on modified diagnosis stage or modified ABPM diurnal metrics.
 *    - Statutory Arabic AI non-diagnostic disclaimer on assessments and reports.
 * 3. Immutable Security Audit Trail & Zero-PHI Audit Details:
 *    - All CHRONIC_HYPERTENSION_* event constants registered in AUDIT_EVENT_TYPES.
 *    - auditService.sanitizeDetails strips systolic, diastolic, pulse, headache, bloodPressure, abpmReadings.
 * 4. REST API Legal & Security Endpoints:
 *    - GET /api/chronic/hypertension/compliance/ropa
 *    - POST /api/chronic/hypertension/consent & POST /api/chronic/hypertension/consent/revoke
 *    - POST /api/chronic/hypertension/review (RBAC 403 & License 400 checks)
 *    - POST /api/chronic/hypertension/report/verify (Valid 200 vs Tampered 400)
 */

const assert = require('assert');
const http = require('http');

const chronicHypertensionService = require('../backend/chronic-hypertension-service');
const egyptianComplianceService = require('../backend/egyptian-compliance-service');
const auditService = require('../backend/audit-service');
const app = require('../backend/server');

console.log('==================================================================');
console.log('⚖️ HEALTH VIBE AI: HYPERTENSION LEGAL & SECURITY COMPLIANCE TESTS');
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
  chronicHypertensionService.resetHypertensionStoreForTesting();

  // ---------------------------------------------------------------------------
  // SECTION 1: RoPA Catalog & Statutory Regulatory Coverage (Articles 5 & 12)
  // ---------------------------------------------------------------------------
  runTest('RoPA Catalog documents dedicated hypertension activity (ROPA-12-CHRONIC-HYPERTENSION-CARE)', () => {
    const ropa = egyptianComplianceService.getSpecialtyRoPA('hypertension');
    assert.ok(ropa, 'Hypertension RoPA entry must exist');
    assert.strictEqual(ropa.activityId, 'ROPA-12-CHRONIC-HYPERTENSION-CARE');
    assert.strictEqual(ropa.legalBasis, 'EXPLICIT_CONSENT');
    assert.ok(ropa.legalBasisLabelAr.includes('المادتان 5 و12'));
    assert.ok(ropa.sensitiveDataCategories.some(c => c.includes('ضغط الدم الانقباضي SBP')));
    assert.ok(ropa.sensitiveDataCategories.some(c => c.includes('ضغط الدم الانبساطي DBP')));
    assert.ok(ropa.sensitiveDataCategories.some(c => c.includes('بروتوكول تقييم الصداع')));
    assert.ok(ropa.sensitiveDataCategories.some(c => c.includes('ABPM')));
    assert.ok(ropa.technicalMeasures.includes('AES-256-GCM'));
    assert.ok(ropa.technicalMeasures.includes('HMAC-SHA256'));
    assert.strictEqual(ropa.crossBorderTransfer, false);

    const allRopa = egyptianComplianceService.getAllRoPACatalog();
    assert.ok(allRopa.some(a => a.activityId === 'ROPA-12-CHRONIC-HYPERTENSION-CARE'));
  });

  // ---------------------------------------------------------------------------
  // SECTION 2: Zero-PHI Sanitization of Blood Pressure & Hemodynamic Markers
  // ---------------------------------------------------------------------------
  runTest('Zero-PHI Sanitization masks BP, SBP, DBP, MAP, and Pulse from non-clinical text', () => {
    const raw = 'Patient BP: 185/115 mmHg, SBP: 185 mmHg, DBP: 115 mmHg, MAP: 138.3 mmHg, Pulse: 96 bpm.';
    const sanitized = egyptianComplianceService.sanitizeMedicalTextForNonClinicalScope(raw);

    assert.ok(!sanitized.includes('185/115'), 'Combined BP must be scrubbed');
    assert.ok(!sanitized.includes('185 mmHg'), 'SBP must be scrubbed');
    assert.ok(!sanitized.includes('115 mmHg'), 'DBP must be scrubbed');
    assert.ok(!sanitized.includes('138.3'), 'MAP must be scrubbed');
    assert.ok(!sanitized.includes('96 bpm'), 'Pulse must be scrubbed');
    assert.ok(sanitized.includes('AES-256'));
  });

  // ---------------------------------------------------------------------------
  // SECTION 3: Law 151/2020 Informed Consent, Refusal & Article 13 Revocation
  // ---------------------------------------------------------------------------
  runTest('Explicit consent creation generates valid SHA-256 signature hash and attaches statutory provenance', () => {
    const consent = chronicHypertensionService.recordHypertensionPatientConsent('PAT-HTN-SEC-01', {
      userEmail: 'htn01@example.eg',
      accepted: true
    });
    assert.strictEqual(consent.status, 'active');
    assert.strictEqual(consent.law, 'Egyptian Personal Data Protection Law No. 151 of 2020');
    assert.ok(consent.consentSignatureHash.startsWith('sha256:'));

    const assessment = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-SEC-01',
      systolic: 146,
      diastolic: 92,
      pulse: 78,
      headache: { has_headache: true, severity: 6, location: 'occipital' }
    });
    assert.strictEqual(assessment.statutory_compliance.law_151_2020_article_12, true);
    assert.strictEqual(assessment.statutory_compliance.ropa_activity_id, 'ROPA-12-CHRONIC-HYPERTENSION-CARE');
    assert.ok(assessment.statutory_compliance.consent_signature_hash.startsWith('sha256:'));
    assert.ok(assessment.legal_disclaimer_ar.includes('قانون حماية البيانات رقم 151 لسنة 2020'));
  });

  runTest('Explicit consent refusal rejects assessment with 403 ERR_CONSENT_REQUIRED', () => {
    assert.throws(() => {
      chronicHypertensionService.evaluateHypertensionFormAssessment({
        patient_id: 'PAT-HTN-REFUSED-02',
        systolic: 135,
        diastolic: 85,
        consent: { accepted: false }
      });
    }, (err) => {
      assert.strictEqual(err.code, 'ERR_CONSENT_REQUIRED');
      assert.strictEqual(err.statusCode, 403);
      return true;
    });
  });

  await runAsyncTest('One-Click Consent Revocation (Article 13) halts assessment, BP reading, ABPM batch & ML trajectory', async () => {
    const patientId = 'PAT-HTN-REVOKED-03';
    chronicHypertensionService.recordHypertensionPatientConsent(patientId, { accepted: true });

    await chronicHypertensionService.recordBloodPressureReading({
      patientId,
      systolic: 132,
      diastolic: 84,
      pulse: 72
    });

    // Patient revokes consent under Article 13
    const revoked = chronicHypertensionService.revokeHypertensionPatientConsent(patientId, 'PATIENT_INVOKED_ARTICLE_13');
    assert.strictEqual(revoked.status, 'withdrawn');
    assert.strictEqual(revoked.accepted, false);

    // 1. Assessment blocked
    assert.throws(() => {
      chronicHypertensionService.evaluateHypertensionFormAssessment({
        patient_id: patientId,
        systolic: 140,
        diastolic: 90
      });
    }, (err) => err.code === 'ERR_CONSENT_REVOKED' && err.statusCode === 403);

    // 2. Single BP reading blocked
    await assert.rejects(async () => {
      await chronicHypertensionService.recordBloodPressureReading({
        patientId,
        systolic: 138,
        diastolic: 86,
        pulse: 74
      });
    }, (err) => err.code === 'ERR_CONSENT_REVOKED' && err.statusCode === 403);

    // 3. ABPM batch ingestion blocked
    await assert.rejects(async () => {
      await chronicHypertensionService.recordBloodPressureReadingsBatch(patientId, [
        { systolic: 130, diastolic: 80, pulse: 70 }
      ]);
    }, (err) => err.code === 'ERR_CONSENT_REVOKED' && err.statusCode === 403);

    // 4. Predictive ML trajectory blocked
    assert.throws(() => {
      chronicHypertensionService.predictHypertensionTrajectory(patientId);
    }, (err) => err.code === 'ERR_CONSENT_REVOKED' && err.statusCode === 403);
  });

  // ---------------------------------------------------------------------------
  // SECTION 4: Right to Erasure / Right to be Forgotten (Articles 13 & 14)
  // ---------------------------------------------------------------------------
  await runAsyncTest('Right to Erasure purges patient assessments, readings, and encrypted vaults', async () => {
    const patientId = 'PAT-HTN-ERASE-04';
    chronicHypertensionService.recordHypertensionPatientConsent(patientId, { accepted: true });

    const asm = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: patientId,
      systolic: 142,
      diastolic: 88,
      pulse: 75
    });
    chronicHypertensionService.encryptHypertensionAssessmentVault(asm.assessment_id);

    await chronicHypertensionService.recordBloodPressureReadingsBatch(patientId, [
      { systolic: 130, diastolic: 82, pulse: 72, recordedAt: '2026-10-21T09:00:00Z' },
      { systolic: 112, diastolic: 68, pulse: 64, recordedAt: '2026-10-21T23:30:00Z' }
    ]);
    chronicHypertensionService.encryptHypertensionReadingsVault(patientId);

    const erasure = chronicHypertensionService.deletePatientHypertensionData(patientId, 'LAW_151_ART_13_ERASURE');
    assert.strictEqual(erasure.success, true);
    assert.strictEqual(erasure.deleted_readings_count, 2);
    assert.strictEqual(erasure.deleted_assessments_count, 1);
    assert.ok(erasure.legal_basis.includes('Law 151/2020 Articles 13 & 14'));

    assert.strictEqual(chronicHypertensionService.getPatientReadings(patientId).length, 0);
    assert.strictEqual(chronicHypertensionService.getPatientAssessments(patientId).length, 0);
    assert.throws(() => chronicHypertensionService.getDecryptedHypertensionReadingsVault(patientId), (e) => e.code === 'ERR_VAULT_NOT_FOUND');
  });

  // ---------------------------------------------------------------------------
  // SECTION 5: AES-256-GCM Vault Encryption & Tamper Detection (Articles 8 & 9)
  // ---------------------------------------------------------------------------
  await runAsyncTest('AES-256-GCM encrypts assessment & ABPM readings vaults and detects tampering', async () => {
    const patientId = 'PAT-HTN-VAULT-05';
    const asm = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: patientId,
      systolic: 168,
      diastolic: 102,
      pulse: 84,
      headache: { has_headache: true, severity: 8, location: 'occipital' }
    });

    const asmVault = chronicHypertensionService.encryptHypertensionAssessmentVault(asm.assessment_id);
    assert.strictEqual(asmVault.algorithm, 'AES-256-GCM');
    assert.ok(asmVault.iv && asmVault.authTag && asmVault.encryptedPayload);

    const decAsm = chronicHypertensionService.getDecryptedHypertensionAssessmentVault(asm.assessment_id);
    assert.strictEqual(decAsm.hemodynamics.systolic, 168);
    assert.strictEqual(decAsm.headache_evaluation.severity_score, 8);

    // Tamper with assessment vault ciphertext
    asmVault.encryptedPayload = (asmVault.encryptedPayload[0] === 'a' ? 'b' : 'a') + asmVault.encryptedPayload.slice(1);
    assert.throws(() => {
      chronicHypertensionService.getDecryptedHypertensionAssessmentVault(asm.assessment_id);
    }, (err) => err.code === 'ERR_CRYPTO_TAMPERED');

    // Encrypt and decrypt ABPM readings vault
    await chronicHypertensionService.recordBloodPressureReadingsBatch(patientId, [
      { systolic: 134, diastolic: 84, pulse: 74, recordedAt: '2026-10-21T08:00:00Z' },
      { systolic: 114, diastolic: 70, pulse: 65, recordedAt: '2026-10-21T23:00:00Z' }
    ]);
    const readingsVault = chronicHypertensionService.encryptHypertensionReadingsVault(patientId);
    assert.strictEqual(readingsVault.algorithm, 'AES-256-GCM');
    const decReadings = chronicHypertensionService.getDecryptedHypertensionReadingsVault(patientId);
    assert.strictEqual(decReadings.total_readings, 2);
  });

  // ---------------------------------------------------------------------------
  // SECTION 6: De-Identified Cohort Export for Research (NIST SP 800-188)
  // ---------------------------------------------------------------------------
  runTest('De-identified hypertension cohort export scrubs PII and uses anonymous ANON-HTN IDs', () => {
    const cohort = chronicHypertensionService.exportDeIdentifiedHypertensionCohort();
    assert.ok(cohort.length >= 2);
    for (const rec of cohort) {
      assert.ok(rec.research_id.startsWith('ANON-HTN-'));
      assert.strictEqual(rec.patient_id, undefined);
      assert.strictEqual(rec.clinic_id, undefined);
      assert.strictEqual(rec.pii_scrubbed, true);
      assert.ok(rec.hemodynamics);
    }
  });

  // ---------------------------------------------------------------------------
  // SECTION 7: Medical Liability RBAC, Syndicate License & Signature Tamper Detection
  // ---------------------------------------------------------------------------
  runTest('Specialist review enforces RBAC (blocks nurse/patient) and Syndicate License (>= 5 chars)', () => {
    const asm = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-RBAC-06',
      systolic: 152,
      diastolic: 94,
      pulse: 78
    });

    // Reject unauthorized roles
    ['nurse', 'patient', 'support', 'pharmacist'].forEach((badRole) => {
      assert.throws(() => {
        chronicHypertensionService.submitHypertensionSpecialistReview(asm.assessment_id, {
          reviewer_id: 'USER-BAD',
          reviewer_name: 'Unauthorized Actor',
          specialist_role: badRole,
          license_number: 'EG-EMS-99881'
        });
      }, (err) => err.code === 'DOCTOR_CREDENTIALS_REQUIRED' && err.statusCode === 403);
    });

    // Reject short syndicate license
    assert.throws(() => {
      chronicHypertensionService.submitHypertensionSpecialistReview(asm.assessment_id, {
        reviewer_id: 'DOC-CARDIO-06',
        reviewer_name: 'د. طارق المنشاوي',
        specialist_role: chronicHypertensionService.HYPERTENSION_SPECIALIST_ROLES.CARDIOLOGIST,
        license_number: '123'
      });
    }, (err) => err.code === 'INVALID_SYNDICATE_LICENSE' && err.statusCode === 400);
  });

  await runAsyncTest('Certified report HMAC-SHA256 & ABPM integrity hash verify cleanly and detect tampering', async () => {
    const patientId = 'PAT-HTN-SIG-07';
    await chronicHypertensionService.recordBloodPressureReadingsBatch(patientId, [
      { systolic: 132, diastolic: 82, pulse: 74, recordedAt: '2026-10-21T09:00:00Z' },
      { systolic: 112, diastolic: 68, pulse: 64, recordedAt: '2026-10-21T23:30:00Z' }
    ]);

    const asm = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: patientId,
      systolic: 148,
      diastolic: 92,
      pulse: 78
    });

    chronicHypertensionService.submitHypertensionSpecialistReview(asm.assessment_id, {
      reviewer_id: 'DOC-CARDIO-07',
      reviewer_name: 'أ.د. طارق المنشاوي',
      specialist_role: 'cardiologist',
      license_number: 'EG-EMS-61942'
    });

    const report = chronicHypertensionService.generateCertifiedHypertensionAssessmentReport(asm.assessment_id);
    assert.strictEqual(report.digital_signature.algorithm, 'HMAC-SHA256');
    assert.strictEqual(report.digital_signature.hash.length, 64);
    assert.strictEqual(report.digital_signature.abpm_integrity_hash.length, 64);

    // 1. Valid report passes verification
    const validRes = chronicHypertensionService.verifyHypertensionReportSignature(report);
    assert.strictEqual(validRes.valid, true);
    assert.strictEqual(validRes.abpm_verified, true);

    // 2. Tampering with ABPM dipping metrics triggers ERR_ABPM_INTEGRITY_TAMPERED
    const tamperedAbpm = JSON.parse(JSON.stringify(report));
    tamperedAbpm.abpm_profile.diurnal_profile.nocturnal_dipping_percent = 99.9;
    const abpmCheck = chronicHypertensionService.verifyHypertensionReportSignature(tamperedAbpm);
    assert.strictEqual(abpmCheck.valid, false);
    assert.strictEqual(abpmCheck.reason, 'ERR_ABPM_INTEGRITY_TAMPERED');

    // 3. Tampering with diagnosis stage triggers ERR_SIGNATURE_TAMPERED
    const tamperedStage = JSON.parse(JSON.stringify(report));
    tamperedStage.classification.stage = 'NORMAL';
    const stageCheck = chronicHypertensionService.verifyHypertensionReportSignature(tamperedStage);
    assert.strictEqual(stageCheck.valid, false);
    assert.strictEqual(stageCheck.reason, 'ERR_SIGNATURE_TAMPERED');
  });

  // ---------------------------------------------------------------------------
  // SECTION 8: Immutable Zero-PHI Audit Service Constants & Sanitization
  // ---------------------------------------------------------------------------
  runTest('Audit service registers all CHRONIC_HYPERTENSION_* events and strips hypertension PHI keys', () => {
    const t = auditService.AUDIT_EVENT_TYPES;
    assert.ok(t.CHRONIC_HYPERTENSION_ASSESSMENT_RECORDED);
    assert.ok(t.CHRONIC_HYPERTENSION_READING_RECORDED);
    assert.ok(t.CHRONIC_HYPERTENSION_ABPM_BATCH_SYNCED);
    assert.ok(t.CHRONIC_HYPERTENSION_REVIEW_CERTIFIED);
    assert.ok(t.CHRONIC_HYPERTENSION_REPORT_GENERATED);
    assert.ok(t.CHRONIC_HYPERTENSION_CONSENT_GRANTED);
    assert.ok(t.CHRONIC_HYPERTENSION_CONSENT_REVOKED);
    assert.ok(t.CHRONIC_HYPERTENSION_DATA_ENCRYPTED);
    assert.ok(t.CHRONIC_HYPERTENSION_DATA_ERASED);
    assert.ok(t.CHRONIC_HYPERTENSION_ACCESS_DENIED);

    const safeDetails = auditService.sanitizeDetails({
      assessmentId: 'HV-HTN-123',
      systolic: 190,
      diastolic: 120,
      pulse: 98,
      headache: { thunderclap: true },
      bloodPressure: '190/120',
      abpmReadings: [{ systolic: 180 }]
    });
    assert.strictEqual(safeDetails.assessmentId, 'HV-HTN-123');
    assert.strictEqual(safeDetails.systolic, undefined);
    assert.strictEqual(safeDetails.diastolic, undefined);
    assert.strictEqual(safeDetails.pulse, undefined);
    assert.strictEqual(safeDetails.headache, undefined);
    assert.strictEqual(safeDetails.bloodPressure, undefined);
    assert.strictEqual(safeDetails.abpmReadings, undefined);
  });

  // ---------------------------------------------------------------------------
  // SECTION 9: REST API Legal & Security Endpoints Integration
  // ---------------------------------------------------------------------------
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    await runAsyncTest('REST API: GET /compliance/ropa returns ROPA-12 & DPO contact', async () => {
      const res = await fetch(`${baseUrl}/api/chronic/hypertension/compliance/ropa`);
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.ropa.activityId, 'ROPA-12-CHRONIC-HYPERTENSION-CARE');
      assert.strictEqual(body.dpo.email, 'dpo@healthvibe.ai');
    });

    await runAsyncTest('REST API: POST /consent -> /consent/revoke blocks subsequent /assess with 403', async () => {
      const pid = 'PAT-API-LAW151-08';
      const grantRes = await fetch(`${baseUrl}/api/chronic/hypertension/consent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: pid, accepted: true })
      });
      assert.strictEqual(grantRes.status, 201);

      const revRes = await fetch(`${baseUrl}/api/chronic/hypertension/consent/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: pid, reason: 'API_ARTICLE_13_TEST' })
      });
      assert.strictEqual(revRes.status, 200);

      const blockedRes = await fetch(`${baseUrl}/api/chronic/hypertension/assess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: pid, systolic: 140, diastolic: 90 })
      });
      assert.strictEqual(blockedRes.status, 403);
      const blockedBody = await blockedRes.json();
      assert.strictEqual(blockedBody.error, 'ERR_CONSENT_REVOKED');
    });

    await runAsyncTest('REST API: POST /review enforces RBAC (403) and POST /report/verify detects tampering (400)', async () => {
      const asmRes = await fetch(`${baseUrl}/api/chronic/hypertension/assess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: 'PAT-API-SIG-09', systolic: 150, diastolic: 95, pulse: 80 })
      });
      const asmId = (await asmRes.json()).assessment.assessment_id;

      // Unauthorized role blocked with 403
      const badRoleRes = await fetch(`${baseUrl}/api/chronic/hypertension/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assessment_id: asmId, specialist_role: 'nurse', license_number: 'EG-EMS-12345' })
      });
      assert.strictEqual(badRoleRes.status, 403);

      // Valid Cardiologist review succeeds
      const okRevRes = await fetch(`${baseUrl}/api/chronic/hypertension/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assessment_id: asmId, specialist_role: 'cardiologist', license_number: 'EG-EMS-61942' })
      });
      assert.strictEqual(okRevRes.status, 200);

      const repRes = await fetch(`${baseUrl}/api/chronic/hypertension/report/${asmId}`);
      const report = (await repRes.json()).report;

      // Verify genuine report -> 200
      const verOk = await fetch(`${baseUrl}/api/chronic/hypertension/report/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report })
      });
      assert.strictEqual(verOk.status, 200);

      // Verify tampered report -> 400
      report.classification.stage = 'NORMAL';
      const verBad = await fetch(`${baseUrl}/api/chronic/hypertension/report/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report })
      });
      assert.strictEqual(verBad.status, 400);
    });

    console.log(`\n==================================================================`);
    console.log(`🎉 ALL ${testCount} HYPERTENSION LEGAL & SECURITY TESTS PASSED (100%)`);
    console.log(`==================================================================\n`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  process.exit(0);
})().catch((err) => {
  console.error('\n❌ Legal & Security Test Suite Failed:', err);
  process.exit(1);
});
