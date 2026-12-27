/**
 * Health Vibe AI - Clinical Nutrition (MNT) & Physical Activity Legal Compliance & Security Test Suite
 * File: tests/nutrition_activity_legal_compliance_and_security.test.js
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const nutritionService = require('../backend/nutrition-activity-service');
const egyptianComplianceService = require('../backend/egyptian-compliance-service');
const auditService = require('../backend/audit-service');
const app = require('../backend/server');

console.log('==================================================================');
console.log('⚖️  HEALTH VIBE AI: NUTRITION & ACTIVITY LEGAL & SECURITY SUITE');
console.log('   Law 151/2020 (ROPA-15), RBAC, AES-256-GCM, HMAC & Zero-PHI');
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
  nutritionService.resetNutritionStoreForTesting();

  // 1. RoPA-15
  runTest('RoPA Catalog documents dedicated Clinical Nutrition activity (ROPA-15) with local-only processing', () => {
    const ropa = egyptianComplianceService.getSpecialtyRoPA('nutrition_activity');
    assert.ok(ropa);
    assert.strictEqual(ropa.activityId, 'ROPA-15-CLINICAL-NUTRITION-MNT');
    assert.strictEqual(ropa.legalBasis, 'EXPLICIT_CONSENT');
    assert.strictEqual(ropa.crossBorderTransfer, false);
    assert.ok(ropa.sensitiveDataCategories.some((c) => c.includes('DASH')));
    assert.ok(ropa.sensitiveDataCategories.some((c) => c.includes('PAR-Q+')));
    assert.ok(ropa.technicalMeasures.includes('AES-256-GCM'));
    assert.ok(ropa.technicalMeasures.includes('HMAC-SHA256'));
    assert.ok(ropa.technicalMeasures.includes('NIST SP 800-188'));
    assert.ok(egyptianComplianceService.getAllRoPACatalog().some((a) => a.activityId === 'ROPA-15-CLINICAL-NUTRITION-MNT'));
  });

  // 2. Zero-PHI Sanitization
  runTest('Zero-PHI Sanitization masks Calories, Sodium, Potassium, Vitamin D, Vitamin B12 & Ferritin', () => {
    const raw = 'Daily calories: 2650 kcal/day, Sodium: 3400 mg/day, Potassium: 2900 mg/day, Vitamin D: 14 ng/mL, Vitamin B12: 165 pg/mL, Ferritin: 12 ng/mL.';
    const sanitized = egyptianComplianceService.sanitizeMedicalTextForNonClinicalScope(raw);
    assert.ok(!sanitized.includes('2650'));
    assert.ok(!sanitized.includes('3400'));
    assert.ok(!sanitized.includes('2900'));
    assert.ok(!sanitized.includes('14 ng/mL'));
    assert.ok(!sanitized.includes('165 pg/mL'));
    assert.ok(!sanitized.includes('12 ng/mL'));
    assert.ok(sanitized.includes('AES-256'));
  });

  // 3. Explicit Consent & Statutory Provenance
  runTest('Explicit consent generates SHA-256 hash and attaches ROPA-15 compliance metadata', () => {
    const consent = nutritionService.recordNutritionPatientConsent('PAT-MNT-SEC-01', { accepted: true });
    assert.strictEqual(consent.status, 'active');
    assert.strictEqual(consent.specialtyConsentVersion, 'HealthVibe-Nutrition-Consent-v1.0');
    assert.ok(consent.consentSignatureHash.startsWith('sha256:'));

    const plan = nutritionService.evaluateNutritionAndActivityAssessment({
      patient_id: 'PAT-MNT-SEC-01',
      age: 48,
      gender: 'male',
      weight_kg: 98,
      height_cm: 175,
      has_hypertension: true,
      sodium_mg: 2800
    });
    assert.strictEqual(plan.statutory_compliance.law_151_2020_article_12, true);
    assert.strictEqual(plan.statutory_compliance.ropa_activity_id, 'ROPA-15-CLINICAL-NUTRITION-MNT');
    assert.strictEqual(plan.statutory_compliance.specialty_consent_version, 'HealthVibe-Nutrition-Consent-v1.0');
    assert.ok(plan.statutory_compliance.consent_signature_hash.startsWith('sha256:'));
    assert.ok(plan.legal_disclaimer_ar.includes('قانون حماية البيانات رقم 151 لسنة 2020'));
  });

  // 4. Consent Refusal (403) & Article 13 Revocation
  runTest('Consent refusal (403) and Article 13 Revocation block plan creation and ML inference', () => {
    assert.throws(() => {
      nutritionService.evaluateNutritionAndActivityAssessment({
        patient_id: 'PAT-MNT-REFUSE',
        age: 44,
        weight_kg: 90,
        height_cm: 172,
        consent_accepted: false
      });
    }, (err) => err.code === 'ERR_CONSENT_REQUIRED' && err.statusCode === 403);

    nutritionService.recordNutritionPatientConsent('PAT-MNT-REVOKE', { accepted: true });
    const revoked = nutritionService.revokeNutritionPatientConsent('PAT-MNT-REVOKE', 'PATIENT_WITHDREW_ART13');
    assert.strictEqual(revoked.status, 'withdrawn');

    assert.throws(() => {
      nutritionService.evaluateNutritionAndActivityAssessment({
        patient_id: 'PAT-MNT-REVOKE',
        age: 44,
        weight_kg: 90,
        height_cm: 172
      });
    }, (err) => err.code === 'ERR_CONSENT_REVOKED' && err.statusCode === 403);

    assert.throws(() => {
      nutritionService.predictNutritionActivityMlPlan({
        patient_id: 'PAT-MNT-REVOKE',
        age: 44,
        weight_kg: 90,
        height_cm: 172
      });
    }, (err) => err.code === 'ERR_CONSENT_REVOKED' && err.statusCode === 403);
  });

  // 5. AES-256-GCM Vault Encryption & Tamper Detection
  runTest('AES-256-GCM encrypts Nutrition plan vault, decrypts cleanly & detects ciphertext tampering', () => {
    const plan = nutritionService.evaluateNutritionAndActivityAssessment({
      patient_id: 'PAT-MNT-VAULT',
      age: 52,
      gender: 'female',
      weight_kg: 86,
      height_cm: 162,
      has_hypertension: true,
      sodium_mg: 3200,
      vitamin_d_ng_ml: 14
    });

    const vault = nutritionService.encryptNutritionPlanVault(plan.plan_id);
    assert.strictEqual(vault.algorithm, 'AES-256-GCM');
    assert.ok(vault.encrypted_envelope.encryptedPayload);
    assert.ok(!JSON.stringify(vault.encrypted_envelope).includes('PAT-MNT-VAULT'));

    const decrypted = nutritionService.getDecryptedNutritionPlanVault(plan.plan_id);
    assert.strictEqual(decrypted.plan_id, plan.plan_id);
    assert.strictEqual(decrypted.current_intake_snapshot.sodium_mg, 3200);

    // Tamper ciphertext -> ERR_CRYPTO_TAMPERED
    const orig = vault.encrypted_envelope.encryptedPayload;
    vault.encrypted_envelope.encryptedPayload = (orig.startsWith('ff') ? '00' : 'ff') + orig.slice(2);
    assert.throws(() => {
      nutritionService.getDecryptedNutritionPlanVault(plan.plan_id);
    }, (err) => err.code === 'ERR_CRYPTO_TAMPERED');
    vault.encrypted_envelope.encryptedPayload = orig;
  });

  // 6. Right to Erasure (Law 151 Articles 13 & 14)
  runTest('Right to Erasure purges all patient Nutrition plans and encrypted AES-256-GCM vaults', () => {
    const plan = nutritionService.evaluateNutritionAndActivityAssessment({
      patient_id: 'PAT-MNT-ERASE',
      age: 42,
      weight_kg: 92,
      height_cm: 174
    });
    nutritionService.encryptNutritionPlanVault(plan.plan_id);

    const result = nutritionService.deletePatientNutritionData('PAT-MNT-ERASE');
    assert.strictEqual(result.erased, true);
    assert.strictEqual(result.purged_plans, 1);
    assert.strictEqual(result.purged_vaults, 1);
    assert.strictEqual(nutritionService.getNutritionPlan(plan.plan_id), null);
    assert.strictEqual(nutritionService.getPatientNutritionPlans('PAT-MNT-ERASE').length, 0);
    assert.throws(() => nutritionService.getDecryptedNutritionPlanVault(plan.plan_id), (e) => e.code === 'VAULT_NOT_FOUND');
  });

  // 7. De-Identified Research Cohort Export (NIST SP 800-188)
  runTest('NIST SP 800-188 research export enforces opt-in consent, strips PII & buckets age into 5-year brackets', () => {
    nutritionService.recordNutritionPatientConsent('PAT-MNT-RES-YES', { accepted: true, research: true });
    nutritionService.recordNutritionPatientConsent('PAT-MNT-RES-NO', { accepted: true, research: false });

    const p1 = nutritionService.evaluateNutritionAndActivityAssessment({
      patient_id: 'PAT-MNT-RES-YES',
      age: 53,
      gender: 'male',
      weight_kg: 98,
      height_cm: 175,
      has_hypertension: true
    });
    const p2 = nutritionService.evaluateNutritionAndActivityAssessment({
      patient_id: 'PAT-MNT-RES-NO',
      age: 49,
      gender: 'female',
      weight_kg: 82,
      height_cm: 162
    });

    const cohort = nutritionService.exportDeIdentifiedNutritionCohort([p1, p2]);
    assert.strictEqual(cohort.exported_count, 1);
    assert.strictEqual(cohort.excluded_without_research_opt_in, 1);
    const rec = cohort.records[0];
    assert.ok(rec.research_subject_hash.startsWith('MNT_SUBJ_'));
    assert.strictEqual(rec.age_bracket, '50-54');
    assert.strictEqual(rec.patient_id, undefined);
    assert.strictEqual(rec.plan_id, undefined);
    assert.ok(!JSON.stringify(rec).includes('PAT-MNT-RES-YES'));
  });

  // 8. Immutable Zero-PHI Audit Trail & Key Scrubbing
  runTest('All 9 CHRONIC_NUTRITION_* audit events exist and auditService.sanitizeDetails strips Nutrition PHI keys', () => {
    [
      'CHRONIC_NUTRITION_PLAN_RECORDED',
      'CHRONIC_NUTRITION_ML_PREDICTED',
      'CHRONIC_NUTRITION_REVIEW_CERTIFIED',
      'CHRONIC_NUTRITION_REPORT_GENERATED',
      'CHRONIC_NUTRITION_CONSENT_GRANTED',
      'CHRONIC_NUTRITION_CONSENT_REVOKED',
      'CHRONIC_NUTRITION_DATA_ENCRYPTED',
      'CHRONIC_NUTRITION_DATA_ERASED',
      'CHRONIC_NUTRITION_ACCESS_DENIED'
    ].forEach((evt) => {
      assert.strictEqual(auditService.AUDIT_EVENT_TYPES[evt], evt, `Missing audit event ${evt}`);
    });

    const scrubbed = auditService.sanitizeDetails({
      planId: 'MNT-TEST-1',
      ropaActivityId: 'ROPA-15-CLINICAL-NUTRITION-MNT',
      daily_calories_kcal: 2650,
      protein_g: 90,
      sodium_mg: 3500,
      potassium_mg: 2900,
      vitamin_d_ng_ml: 14,
      vitamin_b12_pg_ml: 170,
      ferritin_ng_ml: 12,
      cardiac_exertional_red_flags: true
    });
    assert.strictEqual(scrubbed.planId, 'MNT-TEST-1');
    assert.strictEqual(scrubbed.ropaActivityId, 'ROPA-15-CLINICAL-NUTRITION-MNT');
    ['daily_calories_kcal', 'protein_g', 'sodium_mg', 'potassium_mg', 'vitamin_d_ng_ml', 'vitamin_b12_pg_ml', 'ferritin_ng_ml', 'cardiac_exertional_red_flags'].forEach((k) => {
      assert.strictEqual(scrubbed[k], undefined, `PHI key ${k} was not stripped!`);
    });
  });

  // 9. UI Article 13 Controls Verification
  runTest('app/nutrition-activity.html exposes Law 151/2020 ROPA-15 consent & one-click Article 13 revocation UI', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'nutrition-activity.html'), 'utf8');
    assert.ok(html.includes('ROPA-15'));
    assert.ok(html.includes('HealthVibe-Nutrition-Consent-v1.0'));
    assert.ok(html.includes('id="btn-revoke-mnt-consent"'));
    assert.ok(html.includes('id="mnt-consent-status"'));
  });

  // 10. Express REST API Compliance Lifecycle
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    await runAsyncTest('Express Compliance REST API: ROPA-15, Consent, Vault Encrypt, Article 13 Revoke+Erase & 403 block', async () => {
      const ropaRes = await httpRequest(port, 'GET', '/api/chronic/nutrition-activity/compliance/ropa');
      assert.strictEqual(ropaRes.status, 200);
      assert.strictEqual(ropaRes.body.ropa.activityId, 'ROPA-15-CLINICAL-NUTRITION-MNT');
      assert.ok(ropaRes.body.dpo.email);

      const consRes = await httpRequest(port, 'POST', '/api/chronic/nutrition-activity/consent', {
        patient_id: 'PAT-MNT-API-SEC',
        accepted: true,
        research: true
      });
      assert.strictEqual(consRes.status, 200);
      assert.strictEqual(consRes.body.consent.status, 'active');

      const planRes = await httpRequest(port, 'POST', '/api/chronic/nutrition-activity/assess', {
        patient_id: 'PAT-MNT-API-SEC',
        age: 50,
        gender: 'male',
        weight_kg: 100,
        height_cm: 174,
        has_hypertension: true,
        sodium_mg: 3100
      });
      assert.strictEqual(planRes.status, 201);
      const planId = planRes.body.plan.plan_id;

      const vaultRes = await httpRequest(port, 'POST', `/api/chronic/nutrition-activity/vault/encrypt/${planId}`);
      assert.strictEqual(vaultRes.status, 200);
      assert.strictEqual(vaultRes.body.vault.algorithm, 'AES-256-GCM');

      const revRes = await httpRequest(port, 'POST', '/api/chronic/nutrition-activity/consent/revoke', {
        patient_id: 'PAT-MNT-API-SEC',
        reason: 'ARTICLE_13_TEST',
        erase_data: true
      });
      assert.strictEqual(revRes.status, 200);
      assert.strictEqual(revRes.body.consent.status, 'withdrawn');
      assert.strictEqual(revRes.body.erasure.purged_plans, 1);
      assert.strictEqual(revRes.body.erasure.purged_vaults, 1);

      const blocked = await httpRequest(port, 'POST', '/api/chronic/nutrition-activity/assess', {
        patient_id: 'PAT-MNT-API-SEC',
        age: 50,
        weight_kg: 100,
        height_cm: 174
      });
      assert.strictEqual(blocked.status, 403);
      assert.strictEqual(blocked.body.error, 'ERR_CONSENT_REVOKED');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log('\n==================================================================');
  console.log(`🎉 ALL ${testCount} NUTRITION & ACTIVITY LEGAL & SECURITY TESTS PASSED!`);
  console.log('==================================================================\n');
  process.exit(0);
})();
