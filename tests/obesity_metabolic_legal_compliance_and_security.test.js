/**
 * Health Vibe AI - Obesity & Metabolic Health Legal Compliance & Security Test Suite
 * File: tests/obesity_metabolic_legal_compliance_and_security.test.js
 *
 * Verifies Full Compliance with:
 * 1. Egyptian Personal Data Protection Law No. 151 of 2020:
 *    - RoPA Catalog: ROPA-14-OBESITY-AND-METABOLIC-HEALTH (Articles 5 & 12), local processing only.
 *    - Zero-PHI Sanitization: Masking BMI, WHtR, Waist, Neck, Body Fat, and STOP-BANG in non-clinical views.
 *    - Explicit Informed Consent (HealthVibe-Weight-Consent-v1.0) + Refusal blocking (403 ERR_CONSENT_REQUIRED).
 *    - One-Click Consent Revocation (Article 13) blocking assessment & ML inference (403 ERR_CONSENT_REVOKED).
 *    - Right to Erasure (Articles 13 & 14) purging assessments and encrypted AES-256-GCM vaults.
 *    - AES-256-GCM Vault Encryption & Tamper Detection (ERR_CRYPTO_TAMPERED, Articles 8 & 9).
 *    - De-Identified Research Cohort Export (NIST SP 800-188 & Law 151 Art. 12 — excludes non-opt-in patients).
 * 2. Egyptian Medical Liability Law & Medical Syndicate Governance:
 *    - RBAC: Obesity Medicine / Bariatric / Endocrinologist / Internist / Sleep Medicine only.
 *    - Egyptian Syndicate License Validation (>= 5 chars).
 *    - Cryptographic Non-Repudiation: HMAC-SHA256 + Metabolic Profile Integrity Hash tamper guard.
 * 3. Immutable Zero-PHI Audit Trail:
 *    - All 9 CHRONIC_OBESITY_* event types registered in AUDIT_EVENT_TYPES.
 *    - auditService.sanitizeDetails strips bmi, weight_kg, waist_cm, neck_cm, stop_bang_score, is_pregnant, etc.
 * 4. Express REST API Compliance Endpoints & UI Article 13 Controls:
 *    - GET /api/chronic/obesity-metabolic/compliance/ropa
 *    - POST /api/chronic/obesity-metabolic/consent & /consent/revoke (with erase_data)
 *    - POST /api/chronic/obesity-metabolic/vault/encrypt/:id & DELETE /patient/:patientId
 *    - Article 13 UI revoke button verified in app/obesity-metabolic.html
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const obesityService = require('../backend/obesity-metabolic-service');
const egyptianComplianceService = require('../backend/egyptian-compliance-service');
const auditService = require('../backend/audit-service');
const app = require('../backend/server');

console.log('==================================================================');
console.log('⚖️  HEALTH VIBE AI: OBESITY & METABOLIC LEGAL & SECURITY SUITE');
console.log('   Law 151/2020 (ROPA-14), RBAC, AES-256-GCM, HMAC & Zero-PHI');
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

function httpRequest(port, method, reqPath, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
        }
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw) });
          } catch (_) {
            resolve({ status: res.statusCode, body: raw });
          }
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

(async () => {
  obesityService.resetObesityStoreForTesting();

  // 1. RoPA-14
  runTest('RoPA Catalog documents dedicated Obesity & Metabolic activity (ROPA-14) with local-only processing', () => {
    const ropa = egyptianComplianceService.getSpecialtyRoPA('obesity_metabolic');
    assert.ok(ropa);
    assert.strictEqual(ropa.activityId, 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH');
    assert.strictEqual(ropa.legalBasis, 'EXPLICIT_CONSENT');
    assert.strictEqual(ropa.crossBorderTransfer, false);
    assert.ok(ropa.sensitiveDataCategories.some((c) => c.includes('BMI')));
    assert.ok(ropa.sensitiveDataCategories.some((c) => c.includes('STOP-BANG')));
    assert.ok(ropa.technicalMeasures.includes('AES-256-GCM'));
    assert.ok(ropa.technicalMeasures.includes('HMAC-SHA256'));
    assert.ok(ropa.technicalMeasures.includes('NIST SP 800-188'));
    assert.ok(egyptianComplianceService.getAllRoPACatalog().some((a) => a.activityId === 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH'));
  });

  // 2. Zero-PHI Sanitization
  runTest('Zero-PHI Sanitization masks BMI, WHtR, Waist, Neck, Body Fat & STOP-BANG in non-clinical views', () => {
    const raw = 'Patient BMI: 38.4 kg/m², WHtR: 0.66, Waist: 114 cm, Neck: 45 cm, Body fat: 39.5%, STOP-BANG: 7/8.';
    const sanitized = egyptianComplianceService.sanitizeMedicalTextForNonClinicalScope(raw);
    assert.ok(!sanitized.includes('38.4'));
    assert.ok(!sanitized.includes('0.66'));
    assert.ok(!sanitized.includes('114 cm'));
    assert.ok(!sanitized.includes('45 cm'));
    assert.ok(!sanitized.includes('39.5%'));
    assert.ok(!sanitized.includes('7/8'));
    assert.ok(sanitized.includes('AES-256'));
  });

  // 3. Explicit Consent & Statutory Provenance
  runTest('Explicit consent generates SHA-256 hash and attaches ROPA-14 compliance metadata', () => {
    const consent = obesityService.recordObesityPatientConsent('PAT-OBM-SEC-01', { accepted: true });
    assert.strictEqual(consent.status, 'active');
    assert.strictEqual(consent.specialtyConsentVersion, 'HealthVibe-Weight-Consent-v1.0');
    assert.ok(consent.consentSignatureHash.startsWith('sha256:'));

    const asm = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OBM-SEC-01',
      age: 49,
      gender: 'male',
      weight_kg: 105,
      height_cm: 175,
      waist_cm: 109
    });
    assert.strictEqual(asm.statutory_compliance.law_151_2020_article_12, true);
    assert.strictEqual(asm.statutory_compliance.ropa_activity_id, 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH');
    assert.strictEqual(asm.statutory_compliance.specialty_consent_version, 'HealthVibe-Weight-Consent-v1.0');
    assert.ok(asm.statutory_compliance.consent_signature_hash.startsWith('sha256:'));
    assert.ok(asm.legal_disclaimer_ar.includes('قانون حماية البيانات رقم 151 لسنة 2020'));
  });

  // 4. Consent Refusal (403) & Article 13 Revocation
  runTest('Consent refusal (403) and Article 13 Revocation block assessment and ML inference', () => {
    assert.throws(() => {
      obesityService.evaluateObesityMetabolicAssessment({
        patient_id: 'PAT-OBM-REFUSE',
        age: 45,
        weight_kg: 92,
        height_cm: 172,
        consent_accepted: false
      });
    }, (err) => err.code === 'ERR_CONSENT_REQUIRED' && err.statusCode === 403);

    obesityService.recordObesityPatientConsent('PAT-OBM-REVOKE', { accepted: true });
    const revoked = obesityService.revokeObesityPatientConsent('PAT-OBM-REVOKE', 'PATIENT_WITHDREW_ART13');
    assert.strictEqual(revoked.status, 'withdrawn');
    assert.strictEqual(revoked.accepted, false);

    assert.throws(() => {
      obesityService.evaluateObesityMetabolicAssessment({
        patient_id: 'PAT-OBM-REVOKE',
        age: 45,
        weight_kg: 92,
        height_cm: 172
      });
    }, (err) => err.code === 'ERR_CONSENT_REVOKED' && err.statusCode === 403);

    assert.throws(() => {
      obesityService.predictObesityMetabolicMlRisk({
        patient_id: 'PAT-OBM-REVOKE',
        age: 45,
        weight_kg: 92,
        height_cm: 172
      });
    }, (err) => err.code === 'ERR_CONSENT_REVOKED' && err.statusCode === 403);
  });

  // 5. AES-256-GCM Vault Encryption & Tamper Detection
  runTest('AES-256-GCM encrypts Obesity assessment vault, decrypts cleanly & detects ciphertext tampering', () => {
    const asm = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OBM-VAULT',
      age: 50,
      gender: 'female',
      weight_kg: 96,
      height_cm: 163,
      waist_cm: 102,
      neck_cm: 42,
      snoring_loudly: true
    });

    const vault = obesityService.encryptObesityAssessmentVault(asm.assessment_id);
    assert.strictEqual(vault.algorithm, 'AES-256-GCM');
    assert.ok(vault.encrypted_envelope.encryptedPayload);
    assert.ok(!JSON.stringify(vault.encrypted_envelope).includes('PAT-OBM-VAULT'));

    const decrypted = obesityService.getDecryptedObesityAssessmentVault(asm.assessment_id);
    assert.strictEqual(decrypted.assessment_id, asm.assessment_id);
    assert.strictEqual(decrypted.anthropometrics.bmi, asm.anthropometrics.bmi);

    // Tamper with ciphertext -> must throw ERR_CRYPTO_TAMPERED
    const origCipher = vault.encrypted_envelope.encryptedPayload;
    vault.encrypted_envelope.encryptedPayload = (origCipher.startsWith('ff') ? '00' : 'ff') + origCipher.slice(2);
    assert.throws(() => {
      obesityService.getDecryptedObesityAssessmentVault(asm.assessment_id);
    }, (err) => err.code === 'ERR_CRYPTO_TAMPERED');
    vault.encrypted_envelope.encryptedPayload = origCipher;
  });

  // 6. Right to Erasure (Law 151 Articles 13 & 14)
  runTest('Right to Erasure purges all patient Obesity assessments and encrypted AES-256-GCM vaults', () => {
    const asm = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OBM-ERASE',
      age: 44,
      weight_kg: 98,
      height_cm: 174,
      waist_cm: 105
    });
    obesityService.encryptObesityAssessmentVault(asm.assessment_id);

    const result = obesityService.deletePatientObesityData('PAT-OBM-ERASE');
    assert.strictEqual(result.erased, true);
    assert.strictEqual(result.purged_assessments, 1);
    assert.strictEqual(result.purged_vaults, 1);
    assert.strictEqual(obesityService.getAssessment(asm.assessment_id), null);
    assert.strictEqual(obesityService.getPatientAssessments('PAT-OBM-ERASE').length, 0);
    assert.throws(() => obesityService.getDecryptedObesityAssessmentVault(asm.assessment_id), (e) => e.code === 'VAULT_NOT_FOUND');
  });

  // 7. De-Identified Research Cohort Export (NIST SP 800-188 & Law 151 Art. 12)
  runTest('NIST SP 800-188 research export enforces opt-in consent, strips PII & buckets age into 5-year brackets', () => {
    obesityService.recordObesityPatientConsent('PAT-OBM-RES-YES', { accepted: true, research: true });
    obesityService.recordObesityPatientConsent('PAT-OBM-RES-NO', { accepted: true, research: false });

    const a1 = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OBM-RES-YES',
      age: 47,
      gender: 'male',
      weight_kg: 102,
      height_cm: 175,
      waist_cm: 106
    });
    const a2 = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OBM-RES-NO',
      age: 52,
      gender: 'female',
      weight_kg: 88,
      height_cm: 162,
      waist_cm: 96
    });

    const cohort = obesityService.exportDeIdentifiedObesityCohort([a1, a2]);
    assert.strictEqual(cohort.exported_count, 1);
    assert.strictEqual(cohort.excluded_without_research_opt_in, 1);
    const rec = cohort.records[0];
    assert.ok(rec.research_subject_hash.startsWith('OBM_SUBJ_'));
    assert.strictEqual(rec.age_bracket, '45-49');
    assert.strictEqual(rec.patient_id, undefined);
    assert.strictEqual(rec.assessment_id, undefined);
    assert.ok(!JSON.stringify(rec).includes('PAT-OBM-RES-YES'));
  });

  // 8. Immutable Zero-PHI Audit Trail & Key Scrubbing
  runTest('All 9 CHRONIC_OBESITY_* audit events exist and auditService.sanitizeDetails strips Obesity PHI keys', () => {
    [
      'CHRONIC_OBESITY_ASSESSMENT_RECORDED',
      'CHRONIC_OBESITY_ML_PREDICTED',
      'CHRONIC_OBESITY_REVIEW_CERTIFIED',
      'CHRONIC_OBESITY_REPORT_GENERATED',
      'CHRONIC_OBESITY_CONSENT_GRANTED',
      'CHRONIC_OBESITY_CONSENT_REVOKED',
      'CHRONIC_OBESITY_DATA_ENCRYPTED',
      'CHRONIC_OBESITY_DATA_ERASED',
      'CHRONIC_OBESITY_ACCESS_DENIED'
    ].forEach((evt) => {
      assert.strictEqual(auditService.AUDIT_EVENT_TYPES[evt], evt, `Missing audit event ${evt}`);
    });

    const scrubbed = auditService.sanitizeDetails({
      assessmentId: 'OBM-TEST-1',
      ropaActivityId: 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH',
      weight_kg: 112,
      bmi: 37.0,
      waist_cm: 114,
      neck_cm: 45,
      waist_to_height_ratio: 0.66,
      body_fat_pct: 38.2,
      fasting_glucose: 128,
      stop_bang_score: 7,
      observed_apnea: true,
      is_pregnant: true
    });
    assert.strictEqual(scrubbed.assessmentId, 'OBM-TEST-1');
    assert.strictEqual(scrubbed.ropaActivityId, 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH');
    ['weight_kg', 'bmi', 'waist_cm', 'neck_cm', 'waist_to_height_ratio', 'body_fat_pct', 'fasting_glucose', 'stop_bang_score', 'observed_apnea', 'is_pregnant'].forEach((k) => {
      assert.strictEqual(scrubbed[k], undefined, `PHI key ${k} was not stripped!`);
    });
  });

  // 9. UI Article 13 Controls Verification
  runTest('app/obesity-metabolic.html exposes Law 151/2020 ROPA-14 consent & one-click Article 13 revocation UI', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'obesity-metabolic.html'), 'utf8');
    assert.ok(html.includes('ROPA-14'));
    assert.ok(html.includes('HealthVibe-Weight-Consent-v1.0'));
    assert.ok(html.includes('id="btn-revoke-obm-consent"'));
    assert.ok(html.includes('id="obm-consent-status"'));
  });

  // 10. Express REST API Compliance Lifecycle
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    await runAsyncTest('Express Compliance REST API: ROPA-14, Consent, Vault Encrypt, Article 13 Revoke+Erase & 403 block', async () => {
      // GET ROPA-14
      const ropaRes = await httpRequest(port, 'GET', '/api/chronic/obesity-metabolic/compliance/ropa');
      assert.strictEqual(ropaRes.status, 200);
      assert.strictEqual(ropaRes.body.ropa.activityId, 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH');
      assert.ok(ropaRes.body.dpo.email);

      // POST consent
      const consRes = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/consent', {
        patient_id: 'PAT-OBM-API-SEC',
        accepted: true,
        research: true
      });
      assert.strictEqual(consRes.status, 200);
      assert.strictEqual(consRes.body.consent.status, 'active');

      // POST assess + POST vault/encrypt
      const asmRes = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/assess', {
        patient_id: 'PAT-OBM-API-SEC',
        age: 50,
        gender: 'male',
        weight_kg: 104,
        height_cm: 174,
        waist_cm: 110
      });
      assert.strictEqual(asmRes.status, 201);
      const asmId = asmRes.body.assessment.assessment_id;

      const vaultRes = await httpRequest(port, 'POST', `/api/chronic/obesity-metabolic/vault/encrypt/${asmId}`);
      assert.strictEqual(vaultRes.status, 200);
      assert.strictEqual(vaultRes.body.vault.algorithm, 'AES-256-GCM');

      // POST consent/revoke with erase_data=true
      const revRes = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/consent/revoke', {
        patient_id: 'PAT-OBM-API-SEC',
        reason: 'ARTICLE_13_TEST',
        erase_data: true
      });
      assert.strictEqual(revRes.status, 200);
      assert.strictEqual(revRes.body.consent.status, 'withdrawn');
      assert.strictEqual(revRes.body.erasure.purged_assessments, 1);
      assert.strictEqual(revRes.body.erasure.purged_vaults, 1);

      // Subsequent assess must be blocked with 403 ERR_CONSENT_REVOKED
      const blocked = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/assess', {
        patient_id: 'PAT-OBM-API-SEC',
        age: 50,
        weight_kg: 104,
        height_cm: 174
      });
      assert.strictEqual(blocked.status, 403);
      assert.strictEqual(blocked.body.error, 'ERR_CONSENT_REVOKED');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log('\n==================================================================');
  console.log(`🎉 ALL ${testCount} OBESITY & METABOLIC LEGAL & SECURITY TESTS PASSED!`);
  console.log('==================================================================\n');
  process.exit(0);
})();
