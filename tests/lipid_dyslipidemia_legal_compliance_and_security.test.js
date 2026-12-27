/**
 * Health Vibe AI - Lipid / Dyslipidemia Legal Compliance & Security Test Suite
 * File: tests/lipid_dyslipidemia_legal_compliance_and_security.test.js
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const lipidService = require('../backend/lipid-dyslipidemia-service');
const egyptianComplianceService = require('../backend/egyptian-compliance-service');
const auditService = require('../backend/audit-service');
const app = require('../backend/server');

console.log('==================================================================');
console.log('⚖️  HEALTH VIBE AI: LIPID & DYSLIPIDEMIA LEGAL & SECURITY SUITE');
console.log('   Law 151/2020 (ROPA-16), RBAC, AES-256-GCM, HMAC & Zero-PHI');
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
  lipidService.resetLipidStoreForTesting();

  // 1. RoPA-16
  runTest('RoPA Catalog documents dedicated Lipid & Dyslipidemia activity (ROPA-16) with local-only processing', () => {
    const ropa = egyptianComplianceService.getSpecialtyRoPA('lipid_dyslipidemia');
    assert.ok(ropa);
    assert.strictEqual(ropa.activityId, 'ROPA-16-LIPID-AND-DYSLIPIDEMIA');
    assert.strictEqual(ropa.legalBasis, 'EXPLICIT_CONSENT');
    assert.strictEqual(ropa.crossBorderTransfer, false);
    assert.ok(ropa.sensitiveDataCategories.some((c) => c.includes('LDL-C')));
    assert.ok(ropa.sensitiveDataCategories.some((c) => c.includes('ApoB')));
    assert.ok(ropa.technicalMeasures.includes('AES-256-GCM'));
    assert.ok(ropa.technicalMeasures.includes('HMAC-SHA256'));
    assert.ok(ropa.technicalMeasures.includes('NIST SP 800-188'));
    assert.ok(egyptianComplianceService.getAllRoPACatalog().some((a) => a.activityId === 'ROPA-16-LIPID-AND-DYSLIPIDEMIA'));
  });

  // 2. Zero-PHI Sanitization
  runTest('Zero-PHI Sanitization masks Non-HDL, ApoB, Lp(a), CAC, ALT, CK & TSH alongside LDL/HDL/TG', () => {
    const raw = 'Patient Non-HDL: 225 mg/dL, ApoB: 142 mg/dL, Lp(a): 180 nmol/L, CAC: 160 Agatston, ALT: 145 U/L, CK: 1600 U/L, TSH: 8.5 mIU/L.';
    const sanitized = egyptianComplianceService.sanitizeMedicalTextForNonClinicalScope(raw);
    assert.ok(!sanitized.includes('225 mg/dL'));
    assert.ok(!sanitized.includes('142 mg/dL'));
    assert.ok(!sanitized.includes('180 nmol/L'));
    assert.ok(!sanitized.includes('160 Agatston'));
    assert.ok(!sanitized.includes('145 U/L'));
    assert.ok(!sanitized.includes('1600 U/L'));
    assert.ok(!sanitized.includes('8.5 mIU/L'));
    assert.ok(sanitized.includes('AES-256'));
  });

  // 3. Explicit Consent & Statutory Provenance
  runTest('Explicit consent generates SHA-256 hash and attaches ROPA-16 compliance metadata', () => {
    const consent = lipidService.recordLipidPatientConsent('PAT-LIP-SEC-01', { accepted: true });
    assert.strictEqual(consent.status, 'active');
    assert.strictEqual(consent.specialtyConsentVersion, 'HealthVibe-Lipid-Consent-v1.0');
    assert.ok(consent.consentSignatureHash.startsWith('sha256:'));

    const asm = lipidService.evaluateLipidAssessment({
      patient_id: 'PAT-LIP-SEC-01',
      age: 54,
      gender: 'male',
      total_cholesterol: 260,
      ldl_c: 180,
      hdl_c: 39,
      triglycerides: 205
    });
    assert.strictEqual(asm.statutory_compliance.law_151_2020_article_12, true);
    assert.strictEqual(asm.statutory_compliance.ropa_activity_id, 'ROPA-16-LIPID-AND-DYSLIPIDEMIA');
    assert.strictEqual(asm.statutory_compliance.specialty_consent_version, 'HealthVibe-Lipid-Consent-v1.0');
    assert.ok(asm.statutory_compliance.consent_signature_hash.startsWith('sha256:'));
    assert.ok(asm.legal_disclaimer_ar.includes('قانون حماية البيانات رقم 151 لسنة 2020'));
  });

  // 4. Consent Refusal (403) & Article 13 Revocation
  runTest('Consent refusal (403) and Article 13 Revocation block lipid assessment and ML inference', () => {
    assert.throws(() => {
      lipidService.evaluateLipidAssessment({
        patient_id: 'PAT-LIP-REFUSE',
        age: 50,
        total_cholesterol: 240,
        hdl_c: 42,
        triglycerides: 160,
        consent_accepted: false
      });
    }, (err) => err.code === 'ERR_CONSENT_REQUIRED' && err.statusCode === 403);

    lipidService.recordLipidPatientConsent('PAT-LIP-REVOKE', { accepted: true });
    const revoked = lipidService.revokeLipidPatientConsent('PAT-LIP-REVOKE', 'PATIENT_WITHDREW_ART13');
    assert.strictEqual(revoked.status, 'withdrawn');

    assert.throws(() => {
      lipidService.evaluateLipidAssessment({
        patient_id: 'PAT-LIP-REVOKE',
        age: 50,
        total_cholesterol: 240,
        hdl_c: 42,
        triglycerides: 160
      });
    }, (err) => err.code === 'ERR_CONSENT_REVOKED' && err.statusCode === 403);

    assert.throws(() => {
      lipidService.predictLipidMlRisk({
        patient_id: 'PAT-LIP-REVOKE',
        age: 50,
        total_cholesterol: 240,
        hdl_c: 42,
        triglycerides: 160
      });
    }, (err) => err.code === 'ERR_CONSENT_REVOKED' && err.statusCode === 403);
  });

  // 5. AES-256-GCM Vault Encryption & Tamper Detection
  runTest('AES-256-GCM encrypts Lipid assessment vault, decrypts cleanly & detects ciphertext tampering', () => {
    const asm = lipidService.evaluateLipidAssessment({
      patient_id: 'PAT-LIP-VAULT',
      age: 56,
      gender: 'female',
      total_cholesterol: 285,
      ldl_c: 196,
      hdl_c: 46,
      triglycerides: 215,
      lp_a_nmol_l: 160
    });

    const vault = lipidService.encryptLipidAssessmentVault(asm.assessment_id);
    assert.strictEqual(vault.algorithm, 'AES-256-GCM');
    assert.ok(vault.encrypted_envelope.encryptedPayload);
    assert.ok(!JSON.stringify(vault.encrypted_envelope).includes('PAT-LIP-VAULT'));

    const decrypted = lipidService.getDecryptedLipidAssessmentVault(asm.assessment_id);
    assert.strictEqual(decrypted.assessment_id, asm.assessment_id);
    assert.strictEqual(decrypted.lipid_panel.ldl_c, 196);

    const orig = vault.encrypted_envelope.encryptedPayload;
    vault.encrypted_envelope.encryptedPayload = (orig.startsWith('ff') ? '00' : 'ff') + orig.slice(2);
    assert.throws(() => {
      lipidService.getDecryptedLipidAssessmentVault(asm.assessment_id);
    }, (err) => err.code === 'ERR_CRYPTO_TAMPERED');
    vault.encrypted_envelope.encryptedPayload = orig;
  });

  // 6. Right to Erasure (Law 151 Articles 13 & 14)
  runTest('Right to Erasure purges all patient Lipid assessments and encrypted AES-256-GCM vaults', () => {
    const asm = lipidService.evaluateLipidAssessment({
      patient_id: 'PAT-LIP-ERASE',
      age: 48,
      total_cholesterol: 250,
      hdl_c: 42,
      triglycerides: 180
    });
    lipidService.encryptLipidAssessmentVault(asm.assessment_id);

    const result = lipidService.deletePatientLipidData('PAT-LIP-ERASE');
    assert.strictEqual(result.erased, true);
    assert.strictEqual(result.purged_assessments, 1);
    assert.strictEqual(result.purged_vaults, 1);
    assert.strictEqual(lipidService.getLipidAssessment(asm.assessment_id), null);
    assert.strictEqual(lipidService.getPatientLipidAssessments('PAT-LIP-ERASE').length, 0);
    assert.throws(() => lipidService.getDecryptedLipidAssessmentVault(asm.assessment_id), (e) => e.code === 'VAULT_NOT_FOUND');
  });

  // 7. De-Identified Research Cohort Export (NIST SP 800-188)
  runTest('NIST SP 800-188 research export enforces opt-in consent, strips PII & buckets age into 5-year brackets', () => {
    lipidService.recordLipidPatientConsent('PAT-LIP-RES-YES', { accepted: true, research: true });
    lipidService.recordLipidPatientConsent('PAT-LIP-RES-NO', { accepted: true, research: false });

    const a1 = lipidService.evaluateLipidAssessment({
      patient_id: 'PAT-LIP-RES-YES',
      age: 57,
      gender: 'male',
      total_cholesterol: 270,
      ldl_c: 192,
      hdl_c: 38,
      triglycerides: 200
    });
    const a2 = lipidService.evaluateLipidAssessment({
      patient_id: 'PAT-LIP-RES-NO',
      age: 51,
      gender: 'female',
      total_cholesterol: 230,
      ldl_c: 145,
      hdl_c: 52,
      triglycerides: 165
    });

    const cohort = lipidService.exportDeIdentifiedLipidCohort([a1, a2]);
    assert.strictEqual(cohort.exported_count, 1);
    assert.strictEqual(cohort.excluded_without_research_opt_in, 1);
    const rec = cohort.records[0];
    assert.ok(rec.research_subject_hash.startsWith('LIP_SUBJ_'));
    assert.strictEqual(rec.age_bracket, '55-59');
    assert.strictEqual(rec.patient_id, undefined);
    assert.strictEqual(rec.assessment_id, undefined);
    assert.ok(!JSON.stringify(rec).includes('PAT-LIP-RES-YES'));
  });

  // 8. Immutable Zero-PHI Audit Trail & Key Scrubbing
  runTest('All 9 CHRONIC_LIPID_* audit events exist and auditService.sanitizeDetails strips Lipid/Safety PHI keys', () => {
    [
      'CHRONIC_LIPID_ASSESSMENT_RECORDED',
      'CHRONIC_LIPID_ML_PREDICTED',
      'CHRONIC_LIPID_REVIEW_CERTIFIED',
      'CHRONIC_LIPID_REPORT_GENERATED',
      'CHRONIC_LIPID_CONSENT_GRANTED',
      'CHRONIC_LIPID_CONSENT_REVOKED',
      'CHRONIC_LIPID_DATA_ENCRYPTED',
      'CHRONIC_LIPID_DATA_ERASED',
      'CHRONIC_LIPID_ACCESS_DENIED'
    ].forEach((evt) => {
      assert.strictEqual(auditService.AUDIT_EVENT_TYPES[evt], evt, `Missing audit event ${evt}`);
    });

    const scrubbed = auditService.sanitizeDetails({
      assessmentId: 'LIP-TEST-1',
      ropaActivityId: 'ROPA-16-LIPID-AND-DYSLIPIDEMIA',
      ldl_c: 195,
      non_hdl_c: 230,
      apob_mg_dl: 145,
      lp_a_nmol_l: 170,
      alt_u_l: 140,
      ck_u_l: 1500,
      tsh_miu_l: 8.2,
      cac_score: 160,
      is_pregnant_or_breastfeeding: true
    });
    assert.strictEqual(scrubbed.assessmentId, 'LIP-TEST-1');
    assert.strictEqual(scrubbed.ropaActivityId, 'ROPA-16-LIPID-AND-DYSLIPIDEMIA');
    ['ldl_c', 'non_hdl_c', 'apob_mg_dl', 'lp_a_nmol_l', 'alt_u_l', 'ck_u_l', 'tsh_miu_l', 'cac_score', 'is_pregnant_or_breastfeeding'].forEach((k) => {
      assert.strictEqual(scrubbed[k], undefined, `PHI key ${k} was not stripped!`);
    });
  });

  // 9. UI Article 13 Controls Verification
  runTest('app/lipid-dyslipidemia.html exposes Law 151/2020 ROPA-16 consent & one-click Article 13 revocation UI', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'lipid-dyslipidemia.html'), 'utf8');
    assert.ok(html.includes('ROPA-16'));
    assert.ok(html.includes('HealthVibe-Lipid-Consent-v1.0'));
    assert.ok(html.includes('id="btn-revoke-lip-consent"'));
    assert.ok(html.includes('id="lip-consent-status"'));
  });

  // 10. Express REST API Compliance Lifecycle
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    await runAsyncTest('Express Compliance REST API: ROPA-16, Consent, Vault Encrypt, Article 13 Revoke+Erase & 403 block', async () => {
      const ropaRes = await httpRequest(port, 'GET', '/api/chronic/lipid-dyslipidemia/compliance/ropa');
      assert.strictEqual(ropaRes.status, 200);
      assert.strictEqual(ropaRes.body.ropa.activityId, 'ROPA-16-LIPID-AND-DYSLIPIDEMIA');
      assert.ok(ropaRes.body.dpo.email);

      const consRes = await httpRequest(port, 'POST', '/api/chronic/lipid-dyslipidemia/consent', {
        patient_id: 'PAT-LIP-API-SEC',
        accepted: true,
        research: true
      });
      assert.strictEqual(consRes.status, 200);
      assert.strictEqual(consRes.body.consent.status, 'active');

      const asmRes = await httpRequest(port, 'POST', '/api/chronic/lipid-dyslipidemia/assess', {
        patient_id: 'PAT-LIP-API-SEC',
        age: 55,
        gender: 'male',
        total_cholesterol: 268,
        ldl_c: 185,
        hdl_c: 38,
        triglycerides: 225
      });
      assert.strictEqual(asmRes.status, 201);
      const asmId = asmRes.body.assessment.assessment_id;

      const vaultRes = await httpRequest(port, 'POST', `/api/chronic/lipid-dyslipidemia/vault/encrypt/${asmId}`);
      assert.strictEqual(vaultRes.status, 200);
      assert.strictEqual(vaultRes.body.vault.algorithm, 'AES-256-GCM');

      const revRes = await httpRequest(port, 'POST', '/api/chronic/lipid-dyslipidemia/consent/revoke', {
        patient_id: 'PAT-LIP-API-SEC',
        reason: 'ARTICLE_13_TEST',
        erase_data: true
      });
      assert.strictEqual(revRes.status, 200);
      assert.strictEqual(revRes.body.consent.status, 'withdrawn');
      assert.strictEqual(revRes.body.erasure.purged_assessments, 1);
      assert.strictEqual(revRes.body.erasure.purged_vaults, 1);

      const blocked = await httpRequest(port, 'POST', '/api/chronic/lipid-dyslipidemia/assess', {
        patient_id: 'PAT-LIP-API-SEC',
        age: 55,
        total_cholesterol: 268,
        hdl_c: 38,
        triglycerides: 225
      });
      assert.strictEqual(blocked.status, 403);
      assert.strictEqual(blocked.body.error, 'ERR_CONSENT_REVOKED');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log('\n==================================================================');
  console.log(`🎉 ALL ${testCount} LIPID & DYSLIPIDEMIA LEGAL & SECURITY TESTS PASSED!`);
  console.log('==================================================================\n');
  process.exit(0);
})();
