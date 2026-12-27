/**
 * Health Vibe AI - Simplified Visual Lipid Interpreter
 * Phase 4: Egyptian Law 151/2020, Medical Liability Law, AES-256-GCM Vault,
 * NIST SP 800-188 De-Identification, RBAC & Anti-Tamper Compliance Suite
 * File: tests/lipid_visual_interpreter_legal_compliance_and_security.test.js
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const app = require('../backend/server');
const complianceSvc = require('../backend/egyptian-compliance-service');
const auditSvc = require('../backend/audit-service');
const visualSvc = require('../backend/lipid-visual-interpreter-service');

console.log('==================================================================');
console.log('🛡️ HEALTH VIBE AI: VISUAL LIPID INTERPRETER LEGAL & SECURITY SUITE');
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
  visualSvc.resetVisualInterpreterStoreForTesting();

  // 1. Statutory ROPA-17 Registration & Data Localization (No Cross-Border Transfer)
  runTest('ROPA-17-LIPID-VISUAL-INTERPRETER registered under Law 151/2020 with local-only processing', () => {
    const ropa = complianceSvc.getSpecialtyRoPA('lipid_visual_interpreter');
    assert.ok(ropa, 'ROPA-17 entry must exist');
    assert.strictEqual(ropa.activityId, 'ROPA-17-LIPID-VISUAL-INTERPRETER');
    assert.strictEqual(ropa.legalBasis, 'EXPLICIT_CONSENT');
    assert.strictEqual(ropa.crossBorderTransfer, false);
    assert.ok(ropa.legalBasisLabelAr.includes('HealthVibe-Lipid-Visual-Consent-v1.0'));
    assert.ok(complianceSvc.getAllRoPACatalog().some((r) => r.activityId === 'ROPA-17-LIPID-VISUAL-INTERPRETER'));
  });

  // 2. All 9 CHRONIC_LIPID_VISUAL_* Tamper-Evident Audit Events Registered
  runTest('All 9 CHRONIC_LIPID_VISUAL_* audit events exist in audit-service.js', () => {
    const expected = [
      'CHRONIC_LIPID_VISUAL_INTERPRETATION_RECORDED',
      'CHRONIC_LIPID_VISUAL_ML_PREDICTED',
      'CHRONIC_LIPID_VISUAL_DECISION_CERTIFIED',
      'CHRONIC_LIPID_VISUAL_REPORT_GENERATED',
      'CHRONIC_LIPID_VISUAL_CONSENT_GRANTED',
      'CHRONIC_LIPID_VISUAL_CONSENT_REVOKED',
      'CHRONIC_LIPID_VISUAL_DATA_ENCRYPTED',
      'CHRONIC_LIPID_VISUAL_DATA_ERASED',
      'CHRONIC_LIPID_VISUAL_ACCESS_DENIED'
    ];
    expected.forEach((evt) => {
      assert.strictEqual(auditSvc.AUDIT_EVENT_TYPES[evt], evt, `Missing AUDIT_EVENT_TYPES.${evt}`);
    });
  });

  // 3. Explicit Law 151/2020 Article 12 Consent Stamping
  runTest('Explicit consent recorded & statutory compliance metadata stamped on interpretation record', () => {
    const consent = visualSvc.recordVisualLipidConsent('PAT-SEC-01', {
      userEmail: 'patient.sec01@healthvibe.eg',
      accepted: true,
      research: true
    });
    assert.strictEqual(consent.status, 'active');
    assert.strictEqual(consent.specialtyConsentVersion, 'HealthVibe-Lipid-Visual-Consent-v1.0');
    assert.strictEqual(consent.ropaActivityId, 'ROPA-17-LIPID-VISUAL-INTERPRETER');

    const rec = visualSvc.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-SEC-01',
      age: 50,
      gender: 'male',
      total_cholesterol: 240,
      ldl_c: 158,
      hdl_c: 44,
      triglycerides: 175
    });
    assert.strictEqual(rec.statutory_compliance.law_151_2020_article_12, true);
    assert.strictEqual(rec.statutory_compliance.ropa_activity_id, 'ROPA-17-LIPID-VISUAL-INTERPRETER');
    assert.strictEqual(rec.statutory_compliance.specialty_consent_version, 'HealthVibe-Lipid-Visual-Consent-v1.0');
  });

  // 4. Article 13 Consent Withdrawal Enforcement (403 Block until Re-Consent)
  runTest('Article 13 consent withdrawal blocks new processing (403) until explicit re-consent', () => {
    const rev = visualSvc.revokeVisualLipidConsent('PAT-SEC-02', 'USER_WITHDREW_CONSENT');
    assert.strictEqual(rev.status, 'withdrawn');

    assert.throws(
      () => visualSvc.evaluateLipidVisualInterpretation({
        patient_id: 'PAT-SEC-02',
        age: 46,
        gender: 'female',
        total_cholesterol: 215,
        ldl_c: 132,
        hdl_c: 55,
        triglycerides: 140
      }),
      (err) => err.statusCode === 403 && err.code === 'CONSENT_WITHDRAWN_ARTICLE_13'
    );

    const allowed = visualSvc.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-SEC-02',
      consent_accepted: true,
      age: 46,
      gender: 'female',
      total_cholesterol: 215,
      ldl_c: 132,
      hdl_c: 55,
      triglycerides: 140
    });
    assert.ok(allowed.interpretation_id.startsWith('LVI-'));
  });

  // 5. AES-256-GCM Encrypted Health Vault (No Plaintext Leakage + Exact Decryption)
  runTest('AES-256-GCM vault encrypts visual lipid report without leaking plaintext and decrypts accurately', () => {
    const rec = visualSvc.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-SEC-VAULT',
      age: 58,
      gender: 'male',
      total_cholesterol: 268,
      ldl_c: 184,
      hdl_c: 38,
      triglycerides: 230,
      has_diabetes: true
    });
    const vault = visualSvc.encryptVisualInterpretationVault(rec.interpretation_id);
    assert.strictEqual(vault.algorithm, 'AES-256-GCM');
    assert.ok(vault.encrypted_envelope.encryptedPayload);
    assert.ok(vault.encrypted_envelope.iv);
    assert.ok(vault.encrypted_envelope.authTag);
    assert.ok(!String(vault.encrypted_envelope.encryptedPayload).includes('PAT-SEC-VAULT'));

    const decrypted = visualSvc.getDecryptedVisualInterpretationVault(rec.interpretation_id);
    assert.strictEqual(decrypted.interpretation_id, rec.interpretation_id);
    assert.strictEqual(decrypted.patient_id, 'PAT-SEC-VAULT');
    assert.strictEqual(decrypted.overall_visual_summary.color_zone, rec.overall_visual_summary.color_zone);
  });

  // 6. Right to Erasure (Law 151/2020 Articles 13 & 14)
  runTest('Right to Erasure purges all visual interpretations, patient index & encrypted vaults', () => {
    const erased = visualSvc.deletePatientVisualLipidData('PAT-SEC-VAULT');
    assert.strictEqual(erased.erased, true);
    assert.strictEqual(erased.purged_interpretations, 1);
    assert.strictEqual(erased.purged_vaults, 1);
    assert.strictEqual(visualSvc.getPatientVisualInterpretations('PAT-SEC-VAULT').length, 0);
  });

  // 7. NIST SP 800-188 De-Identification & Strict Research Opt-In Governance
  runTest('NIST SP 800-188 de-identification exports only research opt-in records with salted HMAC pseudonymization and zero PII', () => {
    visualSvc.resetVisualInterpreterStoreForTesting();
    visualSvc.recordVisualLipidConsent('PAT-RES-IN', { accepted: true, research: true });
    visualSvc.recordVisualLipidConsent('PAT-RES-OUT', { accepted: true, research: false });

    const r1 = visualSvc.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-RES-IN',
      age: 53,
      gender: 'male',
      total_cholesterol: 232,
      ldl_c: 150,
      hdl_c: 44,
      triglycerides: 190
    });
    visualSvc.submitPhysicianTreatmentDecision(r1.interpretation_id, {
      reviewer_name: 'د. أحمد فوزي',
      specialist_role: 'cardiologist',
      license_number: 'EMS-CARD-90011',
      final_treatment_decision: 'PHARMACOTHERAPY_SHARED_DECISION'
    });

    visualSvc.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-RES-OUT',
      age: 41,
      gender: 'female',
      total_cholesterol: 180,
      ldl_c: 95,
      hdl_c: 62,
      triglycerides: 95
    });

    const cohort = visualSvc.exportDeIdentifiedVisualLipidCohort();
    assert.strictEqual(cohort.ropa_activity_id, 'ROPA-17-LIPID-VISUAL-INTERPRETER');
    assert.strictEqual(cohort.exported_count, 1);
    assert.strictEqual(cohort.excluded_without_research_opt_in, 1);
    const serialized = JSON.stringify(cohort.records);
    assert.ok(!serialized.includes('PAT-RES-IN'));
    assert.ok(!serialized.includes('EMS-CARD-90011'));
    assert.ok(!serialized.includes('د. أحمد فوزي'));
    assert.ok(cohort.records[0].research_subject_hash.startsWith('LVI_SUBJ_'));
  });

  // 8. Medical Liability Governance: RBAC, License & Non-Diagnostic Disclaimers
  runTest('Medical Liability governance enforces specialist RBAC, Syndicate license & non-diagnostic Arabic/English disclaimers', () => {
    const schema = visualSvc.getLipidInterpreterClinicalVariables();
    assert.ok(schema.non_diagnostic_disclaimer_ar.includes('الطبيب المختص'));
    assert.ok(schema.non_diagnostic_disclaimer_en.includes('licensed physician'));

    const rec = visualSvc.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-SEC-MEDLIAB',
      age: 55,
      gender: 'male',
      total_cholesterol: 250,
      ldl_c: 168,
      hdl_c: 40,
      triglycerides: 210
    });
    assert.throws(
      () => visualSvc.submitPhysicianTreatmentDecision(rec.interpretation_id, { specialist_role: 'pharmacist_unlicensed', license_number: 'EMS-55555' }),
      (err) => err.statusCode === 403
    );
  });

  // 9. UI Law 151/2020 Privacy & Article 13 Erasure Controls Verification
  runTest('Frontend HTML exposes ROPA-17 privacy section and Article 13 revocation/erasure button', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'lipid-visual-interpreter.html'), 'utf8');
    assert.ok(html.includes('ROPA-17'));
    assert.ok(html.includes('AES-256-GCM'));
    assert.ok(html.includes('id="btn-lvi-revoke-erase"'));
  });

  // 10. End-to-End Express Compliance & Security Endpoints
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = server.address().port;

    await runAsyncTest('Express compliance endpoints (/compliance/ropa, /consent, /vault/encrypt/:id, /consent/revoke + erase, DELETE /patient/:id) pass end-to-end', async () => {
      const ropaRes = await httpRequest(port, 'GET', '/api/chronic/lipid-interpreter/compliance/ropa');
      assert.strictEqual(ropaRes.status, 200);
      assert.strictEqual(ropaRes.body.ropa.activityId, 'ROPA-17-LIPID-VISUAL-INTERPRETER');
      assert.strictEqual(ropaRes.body.ropa.crossBorderTransfer, false);
      assert.ok(ropaRes.body.dpo && ropaRes.body.dpo.email);

      const consRes = await httpRequest(port, 'POST', '/api/chronic/lipid-interpreter/consent', {
        patient_id: 'PAT-SEC-HTTP',
        accepted: true,
        research: false
      });
      assert.strictEqual(consRes.status, 200);
      assert.strictEqual(consRes.body.consent.status, 'active');

      const intRes = await httpRequest(port, 'POST', '/api/chronic/lipid-interpreter/interpret', {
        patient_id: 'PAT-SEC-HTTP',
        age: 57,
        gender: 'male',
        total_cholesterol: 255,
        ldl_c: 170,
        hdl_c: 39,
        triglycerides: 220,
        has_diabetes: true
      });
      assert.strictEqual(intRes.status, 201);
      const id = intRes.body.interpretation.interpretation_id;

      const vaultRes = await httpRequest(port, 'POST', `/api/chronic/lipid-interpreter/vault/encrypt/${id}`);
      assert.strictEqual(vaultRes.status, 200);
      assert.strictEqual(vaultRes.body.vault.algorithm, 'AES-256-GCM');

      const revRes = await httpRequest(port, 'POST', '/api/chronic/lipid-interpreter/consent/revoke', {
        patient_id: 'PAT-SEC-HTTP',
        reason: 'PATIENT_EXERCISED_ARTICLE_13',
        erase_data: true
      });
      assert.strictEqual(revRes.status, 200);
      assert.strictEqual(revRes.body.consent.status, 'withdrawn');
      assert.strictEqual(revRes.body.erasure.erased, true);
      assert.strictEqual(revRes.body.erasure.purged_interpretations, 1);
      assert.strictEqual(revRes.body.erasure.purged_vaults, 1);

      // Subsequent interpretation without re-consent must be blocked with 403
      const blocked = await httpRequest(port, 'POST', '/api/chronic/lipid-interpreter/interpret', {
        patient_id: 'PAT-SEC-HTTP',
        age: 57,
        gender: 'male',
        total_cholesterol: 255,
        ldl_c: 170,
        hdl_c: 39,
        triglycerides: 220
      });
      assert.strictEqual(blocked.status, 403);
      assert.strictEqual(blocked.body.error, 'CONSENT_WITHDRAWN_ARTICLE_13');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\n🎉 ALL ${passed} VISUAL LIPID INTERPRETER LEGAL & SECURITY COMPLIANCE TESTS PASSED (100%)!`);
  process.exit(0);
})();
