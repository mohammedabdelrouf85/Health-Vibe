/**
 * Health Vibe AI - Thrombosis & Coagulation Module
 * Phase 4: Egyptian Law 151/2020 (ROPA-18), Medical Liability Law, AES-256-GCM Vault,
 * NIST SP 800-188 De-Identification, RBAC & Anti-Tamper Compliance Suite
 * File: tests/thrombosis_coagulation_legal_compliance_and_security.test.js
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const app = require('../backend/server');
const complianceSvc = require('../backend/egyptian-compliance-service');
const auditSvc = require('../backend/audit-service');
const thbSvc = require('../backend/thrombosis-coagulation-service');

console.log('==================================================================');
console.log('🛡️ HEALTH VIBE AI: THROMBOSIS & COAGULATION LEGAL & SECURITY SUITE');
console.log('==================================================================\n');

let passed = 0;

function runTest(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ Test ${passed}: ${name}`);
  } catch (err) {
    console.error(`  ✗ FAILED: ${name}`);
    console.error(err);
    process.exit(1);
  }
}

async function runAsyncTest(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ Test ${passed}: ${name}`);
  } catch (err) {
    console.error(`  ✗ FAILED: ${name}`);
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
        res.on('data', (c) => { raw += c; });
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
  thbSvc.resetThrombosisStoreForTesting();

  // 1. Statutory ROPA-18 Registration & Local-Only Processing
  runTest('ROPA-18-THROMBOSIS-AND-COAGULATION registered under Law 151/2020 with local-only processing', () => {
    const ropa = complianceSvc.getSpecialtyRoPA('thrombosis_coagulation');
    assert.ok(ropa, 'ROPA-18 entry must exist');
    assert.strictEqual(ropa.activityId, 'ROPA-18-THROMBOSIS-AND-COAGULATION');
    assert.strictEqual(ropa.legalBasis, 'EXPLICIT_CONSENT');
    assert.strictEqual(ropa.crossBorderTransfer, false);
    assert.ok(ropa.legalBasisLabelAr.includes('HealthVibe-Thrombosis-Coagulation-Consent-v1.0'));
    assert.ok(complianceSvc.getAllRoPACatalog().some((r) => r.activityId === 'ROPA-18-THROMBOSIS-AND-COAGULATION'));
  });

  // 2. All 9 CHRONIC_THROMBOSIS_* Audit Events Registered
  runTest('All 9 CHRONIC_THROMBOSIS_* audit events registered in audit-service.js', () => {
    [
      'CHRONIC_THROMBOSIS_ASSESSMENT_RECORDED',
      'CHRONIC_THROMBOSIS_ML_PREDICTED',
      'CHRONIC_THROMBOSIS_REVIEW_CERTIFIED',
      'CHRONIC_THROMBOSIS_REPORT_GENERATED',
      'CHRONIC_THROMBOSIS_CONSENT_GRANTED',
      'CHRONIC_THROMBOSIS_CONSENT_REVOKED',
      'CHRONIC_THROMBOSIS_DATA_ENCRYPTED',
      'CHRONIC_THROMBOSIS_DATA_ERASED',
      'CHRONIC_THROMBOSIS_ACCESS_DENIED'
    ].forEach((evt) => {
      assert.strictEqual(auditSvc.AUDIT_EVENT_TYPES[evt], evt, `Missing AUDIT_EVENT_TYPES.${evt}`);
    });
  });

  // 3. Explicit Law 151/2020 Article 12 Consent Stamping
  runTest('Explicit consent recorded & statutory compliance metadata stamped on thrombosis assessment', () => {
    const consent = thbSvc.recordThrombosisConsent('PAT-THB-SEC-01', {
      userEmail: 'thb.sec01@healthvibe.eg',
      accepted: true,
      research: true
    });
    assert.strictEqual(consent.status, 'active');
    assert.strictEqual(consent.ropaActivityId, 'ROPA-18-THROMBOSIS-AND-COAGULATION');

    const rec = thbSvc.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-SEC-01',
      age: 58,
      entire_leg_swollen: true,
      calf_circumference_diff_cm: 3.6,
      current_anticoagulant: 'none'
    });
    assert.strictEqual(rec.statutory_compliance.law_151_2020_article_12, true);
    assert.strictEqual(rec.statutory_compliance.ropa_activity_id, 'ROPA-18-THROMBOSIS-AND-COAGULATION');
    assert.strictEqual(rec.statutory_compliance.specialty_consent_version, 'HealthVibe-Thrombosis-Coagulation-Consent-v1.0');
  });

  // 4. Article 13 Consent Withdrawal Enforcement (403 Block until Re-Consent)
  runTest('Article 13 consent withdrawal blocks new processing (403) until explicit re-consent', () => {
    const rev = thbSvc.revokeThrombosisConsent('PAT-THB-SEC-02', 'USER_WITHDREW_CONSENT');
    assert.strictEqual(rev.status, 'withdrawn');

    assert.throws(
      () => thbSvc.evaluateThrombosisAssessment({
        patient_id: 'PAT-THB-SEC-02',
        age: 48,
        current_anticoagulant: 'none'
      }),
      (err) => err.statusCode === 403 && err.code === 'CONSENT_WITHDRAWN_ARTICLE_13'
    );

    const allowed = thbSvc.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-SEC-02',
      consent_accepted: true,
      age: 48,
      current_anticoagulant: 'none'
    });
    assert.ok(allowed.assessment_id.startsWith('THB-'));
  });

  // 5. AES-256-GCM Encrypted Health Vault (No Plaintext Leakage + Exact Decryption)
  runTest('AES-256-GCM vault encrypts thrombosis assessment without leaking plaintext and decrypts accurately', () => {
    const rec = thbSvc.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-VAULT',
      age: 64,
      inr: 5.5,
      current_anticoagulant: 'warfarin'
    });
    const vault = thbSvc.encryptThrombosisAssessmentVault(rec.assessment_id);
    assert.strictEqual(vault.algorithm, 'AES-256-GCM');
    assert.ok(vault.encrypted_envelope.encryptedPayload);
    assert.ok(vault.encrypted_envelope.iv);
    assert.ok(vault.encrypted_envelope.authTag);
    assert.ok(!String(vault.encrypted_envelope.encryptedPayload).includes('PAT-THB-VAULT'));

    const decrypted = thbSvc.getDecryptedThrombosisAssessmentVault(rec.assessment_id);
    assert.strictEqual(decrypted.assessment_id, rec.assessment_id);
    assert.strictEqual(decrypted.patient_id, 'PAT-THB-VAULT');
    assert.strictEqual(decrypted.urgency_tier, rec.urgency_tier);
  });

  // 6. Right to Erasure (Law 151/2020 Articles 13 & 14)
  runTest('Right to Erasure purges all thrombosis assessments, patient index & encrypted vaults', () => {
    const erased = thbSvc.deletePatientThrombosisData('PAT-THB-VAULT');
    assert.strictEqual(erased.erased, true);
    assert.strictEqual(erased.purged_assessments, 1);
    assert.strictEqual(erased.purged_vaults, 1);
    assert.strictEqual(thbSvc.getPatientThrombosisAssessments('PAT-THB-VAULT').length, 0);
  });

  // 7. NIST SP 800-188 De-Identification & Research Opt-In Governance
  runTest('NIST SP 800-188 de-identification exports only research opt-in records with salted HMAC pseudonymization and zero PII', () => {
    thbSvc.resetThrombosisStoreForTesting();
    thbSvc.recordThrombosisConsent('PAT-THB-RES-IN', { accepted: true, research: true });
    thbSvc.recordThrombosisConsent('PAT-THB-RES-OUT', { accepted: true, research: false });

    const r1 = thbSvc.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-RES-IN',
      age: 63,
      entire_leg_swollen: true,
      calf_circumference_diff_cm: 3.8,
      current_anticoagulant: 'none'
    });
    thbSvc.submitThrombosisSpecialistReview(r1.assessment_id, {
      reviewer_name: 'د. شريف عبد العزيز',
      specialist_role: 'hematologist',
      license_number: 'EMS-HEM-66201'
    });
    thbSvc.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-RES-OUT',
      age: 35,
      current_anticoagulant: 'none'
    });

    const cohort = thbSvc.exportDeIdentifiedThrombosisCohort();
    assert.strictEqual(cohort.ropa_activity_id, 'ROPA-18-THROMBOSIS-AND-COAGULATION');
    assert.strictEqual(cohort.exported_count, 1);
    assert.strictEqual(cohort.excluded_without_research_opt_in, 1);
    const json = JSON.stringify(cohort.records);
    assert.ok(!json.includes('PAT-THB-RES-IN'));
    assert.ok(!json.includes('EMS-HEM-66201'));
    assert.ok(!json.includes('د. شريف عبد العزيز'));
    assert.strictEqual(cohort.records[0].age_bracket, '60-64');
    assert.ok(cohort.records[0].research_subject_hash.startsWith('THB_SUBJ_'));
  });

  // 8. Medical Liability Governance: RBAC, License & Non-Diagnostic Emergency 123 Disclaimer
  runTest('Medical Liability governance enforces specialist RBAC, Syndicate license & non-diagnostic Emergency 123 disclaimers', () => {
    const schema = thbSvc.getThrombosisClinicalVariables();
    assert.ok(schema.non_diagnostic_disclaimer_ar.includes('123'));
    assert.ok(schema.non_diagnostic_disclaimer_en.includes('Emergency 123'));

    const rec = thbSvc.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-MEDLIAB',
      age: 60,
      current_anticoagulant: 'warfarin',
      inr: 5.2
    });
    assert.throws(
      () => thbSvc.submitThrombosisSpecialistReview(rec.assessment_id, { specialist_role: 'nurse_unlicensed', license_number: 'EMS-99999' }),
      (e) => e.statusCode === 403
    );
  });

  // 9. Frontend ROPA-18 Privacy & Article 13 Erasure UI Verification
  runTest('Frontend HTML exposes ROPA-18 privacy section, AES-256-GCM notice & Article 13 erasure button', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'thrombosis-coagulation.html'), 'utf8');
    assert.ok(html.includes('ROPA-18'));
    assert.ok(html.includes('AES-256-GCM'));
    assert.ok(html.includes('id="btn-thb-revoke-erase"'));
  });

  // 10. End-to-End Express Compliance Endpoints
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = server.address().port;

    await runAsyncTest('Express compliance endpoints (/compliance/ropa, /consent, /vault/encrypt/:id, /consent/revoke + erase) pass end-to-end', async () => {
      const ropaRes = await httpRequest(port, 'GET', '/api/chronic/thrombosis-coagulation/compliance/ropa');
      assert.strictEqual(ropaRes.status, 200);
      assert.strictEqual(ropaRes.body.ropa.activityId, 'ROPA-18-THROMBOSIS-AND-COAGULATION');
      assert.strictEqual(ropaRes.body.ropa.crossBorderTransfer, false);
      assert.ok(ropaRes.body.dpo && ropaRes.body.dpo.email);

      const consRes = await httpRequest(port, 'POST', '/api/chronic/thrombosis-coagulation/consent', {
        patient_id: 'PAT-THB-HTTP',
        accepted: true,
        research: false
      });
      assert.strictEqual(consRes.status, 200);
      assert.strictEqual(consRes.body.consent.status, 'active');

      const asmRes = await httpRequest(port, 'POST', '/api/chronic/thrombosis-coagulation/assess', {
        patient_id: 'PAT-THB-HTTP',
        age: 62,
        entire_leg_swollen: true,
        calf_circumference_diff_cm: 4.0,
        current_anticoagulant: 'none'
      });
      assert.strictEqual(asmRes.status, 201);
      const id = asmRes.body.assessment.assessment_id;

      const vaultRes = await httpRequest(port, 'POST', `/api/chronic/thrombosis-coagulation/vault/encrypt/${id}`);
      assert.strictEqual(vaultRes.status, 200);
      assert.strictEqual(vaultRes.body.vault.algorithm, 'AES-256-GCM');

      const revRes = await httpRequest(port, 'POST', '/api/chronic/thrombosis-coagulation/consent/revoke', {
        patient_id: 'PAT-THB-HTTP',
        reason: 'PATIENT_EXERCISED_ARTICLE_13',
        erase_data: true
      });
      assert.strictEqual(revRes.status, 200);
      assert.strictEqual(revRes.body.consent.status, 'withdrawn');
      assert.strictEqual(revRes.body.erasure.erased, true);
      assert.strictEqual(revRes.body.erasure.purged_assessments, 1);
      assert.strictEqual(revRes.body.erasure.purged_vaults, 1);

      // Subsequent assessment without re-consent must be blocked with 403
      const blocked = await httpRequest(port, 'POST', '/api/chronic/thrombosis-coagulation/assess', {
        patient_id: 'PAT-THB-HTTP',
        age: 62,
        current_anticoagulant: 'none'
      });
      assert.strictEqual(blocked.status, 403);
      assert.strictEqual(blocked.body.error, 'CONSENT_WITHDRAWN_ARTICLE_13');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\n🎉 ALL ${passed} THROMBOSIS & COAGULATION LEGAL & SECURITY COMPLIANCE TESTS PASSED (100%)!`);
  process.exit(0);
})();
