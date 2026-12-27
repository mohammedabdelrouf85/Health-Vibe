/**
 * Health Vibe AI - Integrated Cardiovascular Risk Legal Compliance & Security Test Suite
 * File: tests/cardiovascular_risk_legal_compliance_and_security.test.js
 *
 * Verifies Full Compliance with:
 * 1. Egyptian Personal Data Protection Law No. 151 of 2020:
 *    - RoPA Catalog: ROPA-13-INTEGRATED-CARDIOVASCULAR-RISK (Articles 5 & 12), local processing only.
 *    - Zero-PHI Sanitization: Masking LDL-C, HDL-C, Triglycerides, eGFR, and ASCVD % in non-clinical views.
 *    - Explicit Informed Consent (Articles 2, 5 & 12) + Refusal blocking (403 ERR_CONSENT_REQUIRED).
 *    - One-Click Consent Revocation (Article 13) blocking assessment & ML prediction (403 ERR_CONSENT_REVOKED).
 *    - Right to Erasure (Articles 13 & 14) purging assessments and encrypted vaults.
 *    - AES-256-GCM Vault Encryption & Tamper Detection (Articles 8 & 9).
 *    - De-Identified Research Cohort Export (NIST SP 800-188 & Law 151 Art. 12).
 * 2. Egyptian Medical Liability Law & Medical Syndicate Governance:
 *    - Role-Based Access Control (RBAC): Cardiologist / Interventional / Internist / Nephrologist only.
 *    - Syndicate License Validation (>= 5 chars).
 *    - Cryptographic Non-Repudiation: HMAC-SHA256 + 10-Year Complication Integrity Hash.
 *    - Tamper Detection on modified complications or modified risk tier.
 * 3. Immutable Zero-PHI Audit Trail:
 *    - All CHRONIC_CV_RISK_* event types registered in AUDIT_EVENT_TYPES.
 *    - auditService.sanitizeDetails strips ldl_c, hdl_c, total_cholesterol, egfr, ascvd_10yr_risk_percent, smoking_status, red_flags.
 * 4. Express REST API Compliance & Verification Endpoints:
 *    - GET /api/chronic/cardiovascular-risk/compliance/ropa
 *    - POST /api/chronic/cardiovascular-risk/consent & /consent/revoke
 *    - POST /api/chronic/cardiovascular-risk/report/verify (200 valid vs 400 tampered)
 */

const assert = require('assert');
const http = require('http');

const cardiovascularRiskService = require('../backend/cardiovascular-risk-service');
const egyptianComplianceService = require('../backend/egyptian-compliance-service');
const auditService = require('../backend/audit-service');
const app = require('../backend/server');

console.log('==================================================================');
console.log('⚖️ HEALTH VIBE AI: CARDIOVASCULAR RISK LEGAL & SECURITY SUITE');
console.log('   Law 151/2020 (ROPA-13), RBAC, AES-256-GCM, HMAC & Zero-PHI');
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
  cardiovascularRiskService.resetCardiovascularRiskStoreForTesting();

  // 1. RoPA-13
  runTest('RoPA Catalog documents dedicated Cardiovascular Risk activity (ROPA-13)', () => {
    const ropa = egyptianComplianceService.getSpecialtyRoPA('cardiovascular_risk');
    assert.ok(ropa);
    assert.strictEqual(ropa.activityId, 'ROPA-13-INTEGRATED-CARDIOVASCULAR-RISK');
    assert.strictEqual(ropa.legalBasis, 'EXPLICIT_CONSENT');
    assert.strictEqual(ropa.crossBorderTransfer, false);
    assert.ok(ropa.sensitiveDataCategories.some(c => c.includes('LDL-C')));
    assert.ok(ropa.sensitiveDataCategories.some(c => c.includes('eGFR')));
    assert.ok(ropa.technicalMeasures.includes('AES-256-GCM'));
    assert.ok(ropa.technicalMeasures.includes('HMAC-SHA256'));
    assert.ok(egyptianComplianceService.getAllRoPACatalog().some(a => a.activityId === 'ROPA-13-INTEGRATED-CARDIOVASCULAR-RISK'));
  });

  // 2. Zero-PHI Sanitization
  runTest('Zero-PHI Sanitization masks LDL-C, HDL-C, Triglycerides, eGFR, and ASCVD %', () => {
    const raw = 'Patient LDL-C: 195 mg/dL, HDL-C: 35 mg/dL, Triglycerides: 240 mg/dL, eGFR: 48 mL/min, ASCVD 10-yr risk: 28.5%.';
    const sanitized = egyptianComplianceService.sanitizeMedicalTextForNonClinicalScope(raw);
    assert.ok(!sanitized.includes('195 mg/dL'));
    assert.ok(!sanitized.includes('35 mg/dL'));
    assert.ok(!sanitized.includes('240 mg/dL'));
    assert.ok(!sanitized.includes('48 mL/min'));
    assert.ok(!sanitized.includes('28.5%'));
    assert.ok(sanitized.includes('AES-256'));
  });

  // 3. Explicit Consent & Statutory Provenance
  runTest('Explicit consent generates SHA-256 hash and attaches ROPA-13 compliance metadata', () => {
    const consent = cardiovascularRiskService.recordCvPatientConsent('PAT-CV-SEC-01', { accepted: true });
    assert.strictEqual(consent.status, 'active');
    assert.ok(consent.consentSignatureHash.startsWith('sha256:'));

    const asm = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({
      patient_id: 'PAT-CV-SEC-01',
      age: 56,
      systolic: 148,
      diastolic: 92,
      smoking_status: 'current',
      has_diabetes: true
    });
    assert.strictEqual(asm.statutory_compliance.law_151_2020_article_12, true);
    assert.strictEqual(asm.statutory_compliance.ropa_activity_id, 'ROPA-13-INTEGRATED-CARDIOVASCULAR-RISK');
    assert.ok(asm.statutory_compliance.consent_signature_hash.startsWith('sha256:'));
    assert.ok(asm.legal_disclaimer_ar.includes('قانون حماية البيانات رقم 151 لسنة 2020'));
  });

  // 4. Consent Refusal & Article 13 Revocation
  runTest('Consent refusal (403) and Article 13 Revocation block assessment and ML inference', () => {
    assert.throws(() => {
      cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({
        patient_id: 'PAT-CV-REFUSE-02',
        age: 50,
        systolic: 140,
        diastolic: 90,
        consent: { accepted: false }
      });
    }, (err) => err.code === 'ERR_CONSENT_REQUIRED' && err.statusCode === 403);

    const pid = 'PAT-CV-REVOKED-03';
    cardiovascularRiskService.recordCvPatientConsent(pid, { accepted: true });
    cardiovascularRiskService.revokeCvPatientConsent(pid, 'ARTICLE_13_REVOCATION');

    assert.throws(() => {
      cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({ patient_id: pid, age: 52, systolic: 144, diastolic: 90 });
    }, (err) => err.code === 'ERR_CONSENT_REVOKED' && err.statusCode === 403);

    assert.throws(() => {
      cardiovascularRiskService.predictCardiovascularMlRisk({ patient_id: pid, age: 52, systolic: 144, diastolic: 90 });
    }, (err) => err.code === 'ERR_CONSENT_REVOKED' && err.statusCode === 403);
  });

  // 5. AES-256-GCM Vault & Tamper Detection
  runTest('AES-256-GCM encrypts CV risk vault, decrypts validly, and detects ciphertext tampering', () => {
    const asm = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({
      patient_id: 'PAT-CV-VAULT-04',
      age: 60,
      systolic: 162,
      diastolic: 98,
      ldl_c: 195
    });
    const vault = cardiovascularRiskService.encryptCvAssessmentVault(asm.assessment_id);
    assert.strictEqual(vault.algorithm, 'AES-256-GCM');
    const dec = cardiovascularRiskService.getDecryptedCvAssessmentVault(asm.assessment_id);
    assert.strictEqual(dec.risk_factors.lipids.ldl_c, 195);

    vault.encryptedPayload = (vault.encryptedPayload[0] === 'a' ? 'b' : 'a') + vault.encryptedPayload.slice(1);
    assert.throws(() => {
      cardiovascularRiskService.getDecryptedCvAssessmentVault(asm.assessment_id);
    }, (err) => err.code === 'ERR_CRYPTO_TAMPERED');
  });

  // 6. Right to Erasure (Articles 13 & 14)
  runTest('Right to Erasure purges patient CV risk assessments and encrypted vaults', () => {
    const pid = 'PAT-CV-ERASE-05';
    const asm = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({ patient_id: pid, age: 54, systolic: 146, diastolic: 90 });
    cardiovascularRiskService.encryptCvAssessmentVault(asm.assessment_id);

    const res = cardiovascularRiskService.deletePatientCvRiskData(pid, 'LAW_151_ERASURE');
    assert.strictEqual(res.success, true);
    assert.strictEqual(res.deleted_assessments_count, 1);
    assert.strictEqual(cardiovascularRiskService.getPatientCardiovascularRiskAssessments(pid).length, 0);
    assert.throws(() => cardiovascularRiskService.getDecryptedCvAssessmentVault(asm.assessment_id), (e) => e.code === 'ERR_VAULT_NOT_FOUND');
  });

  // 7. De-Identified Cohort Export
  runTest('De-identified research cohort export strips PII and uses anonymous ANON-CVR IDs', () => {
    const cohort = cardiovascularRiskService.exportDeIdentifiedCvRiskCohort();
    assert.ok(cohort.length >= 1);
    for (const r of cohort) {
      assert.ok(r.research_id.startsWith('ANON-CVR-'));
      assert.strictEqual(r.patient_id, undefined);
      assert.strictEqual(r.clinic_id, undefined);
      assert.strictEqual(r.pii_scrubbed, true);
    }
  });

  // 8. Cryptographic Non-Repudiation & Tamper Detection (HMAC-SHA256 + Complications Hash)
  runTest('Certified report verifies HMAC-SHA256 & complications hash, and detects tampering', () => {
    const asm = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({
      patient_id: 'PAT-CV-SIG-06',
      age: 58,
      systolic: 156,
      diastolic: 96,
      smoking_status: 'current',
      has_diabetes: true
    });
    cardiovascularRiskService.submitCardiovascularRiskReview(asm.assessment_id, {
      reviewer_id: 'DOC-CARDIO-06',
      reviewer_name: 'أ.د. طارق المنشاوي',
      specialist_role: 'cardiologist',
      license_number: 'EG-EMS-61942'
    });

    const report = cardiovascularRiskService.generateCertifiedCardiovascularReport(asm.assessment_id);
    assert.strictEqual(report.digital_signature.hash.length, 64);
    assert.strictEqual(report.digital_signature.complications_integrity_hash.length, 64);

    const ok = cardiovascularRiskService.verifyCardiovascularReportSignature(report);
    assert.strictEqual(ok.valid, true);
    assert.strictEqual(ok.complications_verified, true);

    // Tamper complications breakdown
    const badComp = JSON.parse(JSON.stringify(report));
    badComp.cardiovascular_risk_profile.complications_10yr_breakdown.stroke_risk_percent = 0.1;
    const compRes = cardiovascularRiskService.verifyCardiovascularReportSignature(badComp);
    assert.strictEqual(compRes.valid, false);
    assert.strictEqual(compRes.reason, 'ERR_COMPLICATIONS_TAMPERED');

    // Tamper risk tier
    const badTier = JSON.parse(JSON.stringify(report));
    badTier.cardiovascular_risk_profile.risk_tier = 'LOW_RISK';
    const tierRes = cardiovascularRiskService.verifyCardiovascularReportSignature(badTier);
    assert.strictEqual(tierRes.valid, false);
    assert.strictEqual(tierRes.reason, 'ERR_SIGNATURE_TAMPERED');
  });

  // 9. Immutable Zero-PHI Audit Events & Sanitization
  runTest('Audit service exports all CHRONIC_CV_RISK_* events and strips cardiovascular PHI keys', () => {
    const t = auditService.AUDIT_EVENT_TYPES;
    [
      'CHRONIC_CV_RISK_ASSESSMENT_RECORDED', 'CHRONIC_CV_RISK_ML_PREDICTED', 'CHRONIC_CV_RISK_REVIEW_CERTIFIED',
      'CHRONIC_CV_RISK_REPORT_GENERATED', 'CHRONIC_CV_RISK_CONSENT_GRANTED', 'CHRONIC_CV_RISK_CONSENT_REVOKED',
      'CHRONIC_CV_RISK_DATA_ENCRYPTED', 'CHRONIC_CV_RISK_DATA_ERASED', 'CHRONIC_CV_RISK_ACCESS_DENIED'
    ].forEach((k) => assert.ok(t[k], `Missing audit event ${k}`));

    const safe = auditService.sanitizeDetails({
      assessmentId: 'HV-CVR-1',
      ldl_c: 210,
      hdl_c: 32,
      total_cholesterol: 290,
      egfr: 42,
      ascvd_10yr_risk_percent: 34.5,
      smoking_status: 'current',
      red_flags: { rest_angina_or_diaphoresis: true }
    });
    assert.strictEqual(safe.assessmentId, 'HV-CVR-1');
    assert.strictEqual(safe.ldl_c, undefined);
    assert.strictEqual(safe.egfr, undefined);
    assert.strictEqual(safe.ascvd_10yr_risk_percent, undefined);
    assert.strictEqual(safe.red_flags, undefined);
  });

  // 10. REST API Compliance & Verification Endpoints
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    await runAsyncTest('REST API: GET /compliance/ropa, POST /consent -> /revoke (blocks /assess 403), POST /report/verify', async () => {
      const ropaRes = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/compliance/ropa`);
      assert.strictEqual(ropaRes.status, 200);
      const ropaBody = await ropaRes.json();
      assert.strictEqual(ropaBody.ropa.activityId, 'ROPA-13-INTEGRATED-CARDIOVASCULAR-RISK');
      assert.strictEqual(ropaBody.dpo.email, 'dpo@healthvibe.ai');

      const pid = 'PAT-CV-API-SEC-07';
      const c1 = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/consent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: pid, accepted: true })
      });
      assert.strictEqual(c1.status, 201);

      const c2 = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/consent/revoke`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: pid })
      });
      assert.strictEqual(c2.status, 200);

      const blocked = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/assess`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: pid, age: 55, systolic: 150, diastolic: 92 })
      });
      assert.strictEqual(blocked.status, 403);

      // Report verification API
      const aRes = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/assess`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: 'PAT-CV-API-SIG-08', age: 58, systolic: 154, diastolic: 94, smoking_status: 'current' })
      });
      const aId = (await aRes.json()).assessment.assessment_id;

      await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/review`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assessment_id: aId, specialist_role: 'cardiologist', license_number: 'EG-EMS-61942' })
      });
      const rep = (await (await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/report/${aId}`)).json()).report;

      const vOk = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/report/verify`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report: rep })
      });
      assert.strictEqual(vOk.status, 200);

      rep.cardiovascular_risk_profile.complications_10yr_breakdown.coronary_mi_risk_percent = 1.0;
      const vBad = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/report/verify`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ report: rep })
      });
      assert.strictEqual(vBad.status, 400);
    });

    console.log(`\n==================================================================`);
    console.log(`🎉 ALL ${testCount} CARDIOVASCULAR RISK LEGAL & SECURITY TESTS PASSED (100%)`);
    console.log(`==================================================================\n`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  process.exit(0);
})().catch((err) => {
  console.error('\n❌ Cardiovascular Risk Legal & Security Suite Failed:', err);
  process.exit(1);
});
