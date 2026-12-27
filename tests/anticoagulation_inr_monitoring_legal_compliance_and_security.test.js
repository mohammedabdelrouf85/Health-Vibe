/**
 * Health Vibe AI - Anticoagulation INR / D-Dimer Monitoring
 * Phase 4: Egyptian Law 151/2020 (ROPA-19), Medical Liability Law, AES-256-GCM Vault,
 * NIST SP 800-188 De-Identification, RBAC & Anti-Tamper Compliance Suite
 * File: tests/anticoagulation_inr_monitoring_legal_compliance_and_security.test.js
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const app = require('../backend/server');
const complianceSvc = require('../backend/egyptian-compliance-service');
const auditSvc = require('../backend/audit-service');
const inrSvc = require('../backend/anticoagulation-inr-monitoring-service');

console.log('==================================================================');
console.log('🛡️ HEALTH VIBE AI: ANTICOAGULATION INR LEGAL & SECURITY SUITE');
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
  inrSvc.resetInrMonitoringStoreForTesting();

  // 1. Statutory ROPA-19 Registration & Local-Only Processing
  runTest('ROPA-19-ANTICOAGULATION-INR-MONITORING registered under Law 151/2020 with local-only processing', () => {
    const ropa = complianceSvc.getSpecialtyRoPA('anticoagulation_inr');
    assert.ok(ropa, 'ROPA-19 entry must exist');
    assert.strictEqual(ropa.activityId, 'ROPA-19-ANTICOAGULATION-INR-MONITORING');
    assert.strictEqual(ropa.legalBasis, 'EXPLICIT_CONSENT');
    assert.strictEqual(ropa.crossBorderTransfer, false);
    assert.ok(ropa.legalBasisLabelAr.includes('HealthVibe-INR-DDimer-Monitoring-Consent-v1.0'));
    assert.ok(complianceSvc.getAllRoPACatalog().some((r) => r.activityId === 'ROPA-19-ANTICOAGULATION-INR-MONITORING'));
  });

  // 2. All 9 CHRONIC_INR_MONITORING_* Audit Events Registered
  runTest('All 9 CHRONIC_INR_MONITORING_* audit events registered in audit-service.js', () => {
    [
      'CHRONIC_INR_MONITORING_LOG_RECORDED',
      'CHRONIC_INR_MONITORING_ML_PREDICTED',
      'CHRONIC_INR_MONITORING_ADJUSTMENT_CERTIFIED',
      'CHRONIC_INR_MONITORING_REPORT_GENERATED',
      'CHRONIC_INR_MONITORING_CONSENT_GRANTED',
      'CHRONIC_INR_MONITORING_CONSENT_REVOKED',
      'CHRONIC_INR_MONITORING_DATA_ENCRYPTED',
      'CHRONIC_INR_MONITORING_DATA_ERASED',
      'CHRONIC_INR_MONITORING_ACCESS_DENIED'
    ].forEach((evt) => {
      assert.strictEqual(auditSvc.AUDIT_EVENT_TYPES[evt], evt, `Missing AUDIT_EVENT_TYPES.${evt}`);
    });
  });

  // 3. Explicit Law 151/2020 Article 12 Consent Stamping
  runTest('Explicit consent recorded & statutory compliance metadata stamped on INR monitoring log', () => {
    const consent = inrSvc.recordInrMonitoringConsent('PAT-INR-SEC-01', {
      userEmail: 'inr.sec01@healthvibe.eg',
      accepted: true,
      research: true
    });
    assert.strictEqual(consent.status, 'active');
    assert.strictEqual(consent.ropaActivityId, 'ROPA-19-ANTICOAGULATION-INR-MONITORING');

    const log = inrSvc.recordInrDDimerReading({
      patient_id: 'PAT-INR-SEC-01',
      age: 62,
      indication: 'afib_stroke_prevention',
      inr: 2.5
    });
    assert.strictEqual(log.statutory_compliance.law_151_2020_article_12, true);
    assert.strictEqual(log.statutory_compliance.ropa_activity_id, 'ROPA-19-ANTICOAGULATION-INR-MONITORING');
    assert.strictEqual(log.statutory_compliance.specialty_consent_version, 'HealthVibe-INR-DDimer-Monitoring-Consent-v1.0');
  });

  // 4. Article 13 Consent Withdrawal Enforcement (403 Block until Re-Consent)
  runTest('Article 13 consent withdrawal blocks new readings (403) until explicit re-consent', () => {
    const rev = inrSvc.revokeInrMonitoringConsent('PAT-INR-SEC-02', 'USER_WITHDREW_CONSENT');
    assert.strictEqual(rev.status, 'withdrawn');

    assert.throws(
      () => inrSvc.recordInrDDimerReading({ patient_id: 'PAT-INR-SEC-02', age: 60, inr: 2.4 }),
      (e) => e.statusCode === 403 && e.code === 'CONSENT_WITHDRAWN_ARTICLE_13'
    );

    const allowed = inrSvc.recordInrDDimerReading({
      patient_id: 'PAT-INR-SEC-02',
      consent_accepted: true,
      age: 60,
      inr: 2.4
    });
    assert.ok(allowed.log_id.startsWith('INR-'));
  });

  // 5. AES-256-GCM Encrypted Health Vault (No Plaintext Leakage + Exact Decryption)
  runTest('AES-256-GCM vault encrypts INR monitoring log without leaking plaintext and decrypts accurately', () => {
    const log = inrSvc.recordInrDDimerReading({
      patient_id: 'PAT-INR-VAULT',
      age: 66,
      indication: 'mechanical_mitral_valve',
      inr: 4.8
    });
    const vault = inrSvc.encryptInrLogVault(log.log_id);
    assert.strictEqual(vault.algorithm, 'AES-256-GCM');
    assert.ok(vault.encrypted_envelope.encryptedPayload);
    assert.ok(vault.encrypted_envelope.iv);
    assert.ok(vault.encrypted_envelope.authTag);
    assert.ok(!String(vault.encrypted_envelope.encryptedPayload).includes('PAT-INR-VAULT'));

    const decrypted = inrSvc.getDecryptedInrLogVault(log.log_id);
    assert.strictEqual(decrypted.log_id, log.log_id);
    assert.strictEqual(decrypted.patient_id, 'PAT-INR-VAULT');
    assert.strictEqual(decrypted.labs.inr, 4.8);
  });

  // 6. Right to Erasure (Law 151/2020 Articles 13 & 14)
  runTest('Right to Erasure purges all INR logs, patient index & encrypted vaults', () => {
    const erased = inrSvc.deletePatientInrMonitoringData('PAT-INR-VAULT');
    assert.strictEqual(erased.erased, true);
    assert.strictEqual(erased.purged_logs, 1);
    assert.strictEqual(erased.purged_vaults, 1);
    assert.strictEqual(inrSvc.getPatientInrHistory('PAT-INR-VAULT').length, 0);
  });

  // 7. NIST SP 800-188 De-Identification & Research Opt-In Governance
  runTest('NIST SP 800-188 de-identification exports only research opt-in records with salted HMAC pseudonymization and zero PII', () => {
    inrSvc.resetInrMonitoringStoreForTesting();
    inrSvc.recordInrMonitoringConsent('PAT-INR-RES-IN', { accepted: true, research: true });
    inrSvc.recordInrMonitoringConsent('PAT-INR-RES-OUT', { accepted: true, research: false });

    const l1 = inrSvc.recordInrDDimerReading({
      patient_id: 'PAT-INR-RES-IN',
      age: 63,
      indication: 'afib_stroke_prevention',
      inr: 2.5
    });
    inrSvc.submitInrPhysicianAdjustment(l1.log_id, {
      reviewer_name: 'د. حاتم السعيد',
      specialist_role: 'cardiologist',
      license_number: 'EMS-CARD-88310'
    });
    inrSvc.recordInrDDimerReading({
      patient_id: 'PAT-INR-RES-OUT',
      age: 50,
      indication: 'afib_stroke_prevention',
      inr: 2.4
    });

    const cohort = inrSvc.exportDeIdentifiedInrCohort();
    assert.strictEqual(cohort.ropa_activity_id, 'ROPA-19-ANTICOAGULATION-INR-MONITORING');
    assert.strictEqual(cohort.exported_count, 1);
    assert.strictEqual(cohort.excluded_without_research_opt_in, 1);
    const json = JSON.stringify(cohort.records);
    assert.ok(!json.includes('PAT-INR-RES-IN'));
    assert.ok(!json.includes('EMS-CARD-88310'));
    assert.ok(!json.includes('د. حاتم السعيد'));
    assert.strictEqual(cohort.records[0].age_bracket, '60-64');
    assert.ok(cohort.records[0].research_subject_hash.startsWith('INR_SUBJ_'));
  });

  // 8. Medical Liability Governance: RBAC, License & Non-Self-Adjustment Disclaimers
  runTest('Medical Liability governance enforces specialist RBAC, Syndicate license & non-self-adjustment disclaimers', () => {
    const schema = inrSvc.getInrMonitoringClinicalVariables();
    assert.ok(schema.non_diagnostic_disclaimer_ar.includes('123'));
    assert.ok(schema.non_diagnostic_disclaimer_en.includes('Emergency 123'));

    const log = inrSvc.recordInrDDimerReading({ patient_id: 'PAT-INR-MEDLIAB', age: 62, inr: 5.0 });
    assert.throws(
      () => inrSvc.submitInrPhysicianAdjustment(log.log_id, { specialist_role: 'unlicensed_helper', license_number: 'EMS-99999' }),
      (e) => e.statusCode === 403
    );
  });

  // 9. Frontend ROPA-19 Privacy & Article 13 Erasure UI Verification
  runTest('Frontend HTML exposes ROPA-19 privacy section, AES-256-GCM notice & Article 13 erasure button', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'anticoagulation-inr.html'), 'utf8');
    assert.ok(html.includes('ROPA-19'));
    assert.ok(html.includes('AES-256-GCM'));
    assert.ok(html.includes('id="btn-inr-revoke-erase"'));
  });

  // 10. End-to-End Express Compliance Endpoints
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = server.address().port;

    await runAsyncTest('Express compliance endpoints (/compliance/ropa, /consent, /vault/encrypt/:id, /consent/revoke + erase) pass end-to-end', async () => {
      const ropaRes = await httpRequest(port, 'GET', '/api/chronic/inr-monitoring/compliance/ropa');
      assert.strictEqual(ropaRes.status, 200);
      assert.strictEqual(ropaRes.body.ropa.activityId, 'ROPA-19-ANTICOAGULATION-INR-MONITORING');
      assert.strictEqual(ropaRes.body.ropa.crossBorderTransfer, false);
      assert.ok(ropaRes.body.dpo && ropaRes.body.dpo.email);

      const consRes = await httpRequest(port, 'POST', '/api/chronic/inr-monitoring/consent', {
        patient_id: 'PAT-INR-HTTP-SEC',
        accepted: true,
        research: false
      });
      assert.strictEqual(consRes.status, 200);
      assert.strictEqual(consRes.body.consent.status, 'active');

      const logRes = await httpRequest(port, 'POST', '/api/chronic/inr-monitoring/log', {
        patient_id: 'PAT-INR-HTTP-SEC',
        age: 64,
        indication: 'afib_stroke_prevention',
        inr: 4.8
      });
      assert.strictEqual(logRes.status, 201);
      const id = logRes.body.log.log_id;

      const vaultRes = await httpRequest(port, 'POST', `/api/chronic/inr-monitoring/vault/encrypt/${id}`);
      assert.strictEqual(vaultRes.status, 200);
      assert.strictEqual(vaultRes.body.vault.algorithm, 'AES-256-GCM');

      const revRes = await httpRequest(port, 'POST', '/api/chronic/inr-monitoring/consent/revoke', {
        patient_id: 'PAT-INR-HTTP-SEC',
        reason: 'PATIENT_EXERCISED_ARTICLE_13',
        erase_data: true
      });
      assert.strictEqual(revRes.status, 200);
      assert.strictEqual(revRes.body.consent.status, 'withdrawn');
      assert.strictEqual(revRes.body.erasure.erased, true);
      assert.strictEqual(revRes.body.erasure.purged_logs, 1);
      assert.strictEqual(revRes.body.erasure.purged_vaults, 1);

      const blocked = await httpRequest(port, 'POST', '/api/chronic/inr-monitoring/log', {
        patient_id: 'PAT-INR-HTTP-SEC',
        age: 64,
        inr: 2.5
      });
      assert.strictEqual(blocked.status, 403);
      assert.strictEqual(blocked.body.error, 'CONSENT_WITHDRAWN_ARTICLE_13');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\n🎉 ALL ${passed} ANTICOAGULATION INR LEGAL & SECURITY COMPLIANCE TESTS PASSED (100%)!`);
  process.exit(0);
})();
