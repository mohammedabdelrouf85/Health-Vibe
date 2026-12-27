/**
 * Automated Verification Test Suite:
 * Pulmonary Fibrosis Expansion (IPF / ILD & FVC) — Phase 1 (Clinical Variables, Specialist Co-Designed Questionnaire & Core Assessment)
 * File: tests/pulmonary_fibrosis_clinical_variables.test.js
 */

const assert = require('assert');
const http = require('http');

const app = require('../backend/server');
const pfSvc = require('../backend/pulmonary-fibrosis-service');

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`❌ FAIL: ${name}\n   ${err.stack || err.message}`);
    failed++;
  }
}

function httpRequest(server, method, reqPath, body = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path: reqPath,
        method,
        headers: payload
          ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
          : {}
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(data) });
          } catch (_) {
            resolve({ status: res.statusCode, body: data });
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
  console.log('\n=== Pulmonary Fibrosis Expansion (Phase 1 - Clinical Variables & Questionnaire) ===\n');
  pfSvc.resetPulmonaryFibrosisStoreForTesting();

  // 1. Co-designed schema & reference tables
  await runTest('1. Schema exposes 14 biomarkers, 6 pillars, GAP table, PPF 2-of-3 criteria, mMRC (0-4), 4 diagnostic attachment types & consent v1.0', () => {
    const schema = pfSvc.getPulmonaryFibrosisClinicalVariables();
    assert.strictEqual(schema.module, 'pulmonary_fibrosis_ipf_ild_expansion');
    assert.strictEqual(schema.specialty_consent_version, 'HealthVibe-Pulmonary-Fibrosis-ILD-Consent-v1.0');
    assert.strictEqual(schema.biomarkers.length, 14);
    assert.strictEqual(schema.questionnaire_pillars.length, 6);
    assert.strictEqual(schema.gap_staging_table.length, 3);
    assert.strictEqual(schema.ppf_criteria_reference.domains.length, 3);
    assert.strictEqual(schema.mmrc_dyspnea_scale_reference.length, 5);
    assert.strictEqual(schema.diagnostic_attachments_supported.length, 4);
    assert.strictEqual(schema.hrct_patterns.length, 5);
    assert.strictEqual(schema.authorized_specialist_roles.length, 7);
    assert.ok(schema.non_diagnostic_disclaimer_ar.includes('123'));
  });

  // 2. Physiological bounds & required fields validation
  await runTest('2. Rejects missing age/FVC and out-of-bounds spirometry, SpO2, RVSP & mMRC grade', () => {
    assert.throws(() => pfSvc.validatePulmonaryFibrosisInputs({ fvc_percent_predicted: 72 }), (e) => e.code === 'MISSING_REQUIRED_FIELD');
    assert.throws(() => pfSvc.validatePulmonaryFibrosisInputs({ age: 60 }), (e) => e.code === 'MISSING_REQUIRED_FIELD');
    assert.throws(() => pfSvc.validatePulmonaryFibrosisInputs({ age: 60, fvc_percent_predicted: 10 }), (e) => e.code === 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS');
    assert.throws(() => pfSvc.validatePulmonaryFibrosisInputs({ age: 60, fvc_percent_predicted: 70, mmrc_dyspnea_grade: 6 }), (e) => e.code === 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS');
    assert.throws(() => pfSvc.validatePulmonaryFibrosisInputs({ age: 60, fvc_percent_predicted: 70, echo_rvsp_mmhg: 200 }), (e) => e.code === 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS');
  });

  // 3. GAP Index staging accuracy across all 3 stages including DLCO unable to perform (+3)
  await runTest('3. Computes GAP Index accurately for Stage I, Stage II & Stage III (including DLCO unable to perform = +3)', () => {
    const s1 = pfSvc.calculateGapIndex(
      pfSvc.validatePulmonaryFibrosisInputs({ age: 58, fvc_percent_predicted: 80, dlco_percent_predicted: 62 }),
      { gender: 'female' }
    );
    assert.strictEqual(s1.points, 0);
    assert.strictEqual(s1.stage, 'STAGE_I');

    const s2 = pfSvc.calculateGapIndex(
      pfSvc.validatePulmonaryFibrosisInputs({ age: 64, fvc_percent_predicted: 68, dlco_percent_predicted: 48 }),
      { gender: 'male' }
    );
    assert.strictEqual(s2.points, 4);
    assert.strictEqual(s2.stage, 'STAGE_II');

    const s3 = pfSvc.calculateGapIndex(
      pfSvc.validatePulmonaryFibrosisInputs({ age: 69, fvc_percent_predicted: 48 }),
      { gender: 'male', dlco_unable_to_perform_severe: true }
    );
    assert.strictEqual(s3.points, 8);
    assert.strictEqual(s3.stage, 'STAGE_III');
  });

  // 4. Longitudinal FVC & ATS/ERS 2022 PPF 2-of-3 domain evaluation
  await runTest('4. Evaluates ATS/ERS PPF 2-of-3 criteria, annualized FVC slope (mL/yr) & DLCO decline', () => {
    const stable = pfSvc.evaluateFvcProgression(
      pfSvc.validatePulmonaryFibrosisInputs({ age: 56, fvc_percent_predicted: 82, baseline_fvc_percent_predicted: 83, fvc_liters: 3.1, baseline_fvc_liters: 3.15, months_since_baseline_fvc: 12 }),
      { progressive_exertional_dyspnea: false, radiological_progression_hrct: false }
    );
    assert.strictEqual(stable.ppf_criteria_met, false);
    assert.strictEqual(stable.trajectory, 'MILD_WATCHFUL_DECLINE');

    const ppf = pfSvc.evaluateFvcProgression(
      pfSvc.validatePulmonaryFibrosisInputs({ age: 62, fvc_percent_predicted: 69, baseline_fvc_percent_predicted: 75, fvc_liters: 2.6, baseline_fvc_liters: 2.9, months_since_baseline_fvc: 12, dlco_percent_predicted: 48, baseline_dlco_percent_predicted: 59, mmrc_dyspnea_grade: 2 }),
      { progressive_exertional_dyspnea: true, radiological_progression_hrct: true }
    );
    assert.strictEqual(ppf.ppf_criteria_met, true);
    assert.strictEqual(ppf.ppf_domains_met.length, 3);
    assert.strictEqual(ppf.annualized_fvc_ml_slope, -300);
    assert.strictEqual(ppf.dlco_decline_significant, true);
  });

  // 5. Secondary etiologies, HRCT UIP eligibility, CTD-ILD, Occupational HP & PH-ILD
  await runTest('5. Flags CTD-ILD, occupational/avian exposure, UIP antifibrotic eligibility & PH-ILD suspicion', () => {
    const rec = pfSvc.evaluatePulmonaryFibrosisAssessment({
      patient_id: 'PAT-PF-ETIOLOGY',
      age: 64,
      gender: 'female',
      fvc_percent_predicted: 72,
      dlco_percent_predicted: 36,
      echo_rvsp_mmhg: 44,
      hrct_pattern: 'uip_definite',
      current_antifibrotic: 'none',
      autoimmune_ctd_symptoms: true,
      occupational_or_antigen_exposure: true,
      spo2_exertional_nadir_percent: 85
    });
    const codes = rec.clinical_safety_alerts.map((a) => a.code);
    assert.ok(codes.includes('UIP_PATTERN_ANTIFIBROTIC_ELIGIBILITY_REVIEW'));
    assert.ok(codes.includes('CTD_ILD_RHEUMATOLOGY_MDT_SCREEN'));
    assert.ok(codes.includes('HYPERSENSITIVITY_OR_OCCUPATIONAL_EXPOSURE_ALERT'));
    assert.ok(codes.includes('SUSPECTED_PH_ILD_PULMONARY_HYPERTENSION_ALERT'));
    assert.ok(codes.includes('EXERTIONAL_DESATURATION_LTOT_EVALUATION'));
  });

  // 6. Antifibrotic Safety (ALT/AST, GI/Rash, Pregnancy) & AE-IPF Emergency 123
  await runTest('6. Flags antifibrotic hepatotoxicity, GI/photosensitivity toxicity, pregnancy contraindication & AE-IPF 123', () => {
    const tox = pfSvc.evaluatePulmonaryFibrosisAssessment({
      patient_id: 'PAT-PF-TOX',
      age: 35,
      gender: 'female',
      fvc_percent_predicted: 68,
      current_antifibrotic: 'pirfenidone',
      alt_u_l: 145,
      severe_gi_diarrhea_or_rash: true,
      is_pregnant_or_breastfeeding: true
    });
    const tCodes = tox.clinical_safety_alerts.map((a) => a.code);
    assert.ok(tCodes.includes('ANTIFIBROTIC_HEPATOTOXICITY_HOLD_ALERT'));
    assert.ok(tCodes.includes('ANTIFIBROTIC_GI_OR_SKIN_TOXICITY_REVIEW'));
    assert.ok(tCodes.includes('PREGNANCY_ANTIFIBROTIC_CONTRAINDICATED'));

    const ae = pfSvc.evaluatePulmonaryFibrosisAssessment({
      patient_id: 'PAT-PF-AE',
      age: 70,
      gender: 'male',
      fvc_percent_predicted: 46,
      spo2_rest_percent: 84,
      acute_worsening_dyspnea_lt_30d: true,
      new_fever_or_hypoxemic_distress: true
    });
    assert.strictEqual(ae.emergency_123_triggered, true);
    assert.strictEqual(ae.urgency_tier, 'EMERGENCY_123_AE_IPF_OR_HYPOXIA');
  });

  // 7. Specialist RBAC (403), Egyptian Syndicate License (400) & HMAC-SHA256 Sign-off
  await runTest('7. Specialist review enforces authorized role (403), Syndicate license >=5 (400) & HMAC-SHA256 signature', () => {
    const rec = pfSvc.evaluatePulmonaryFibrosisAssessment({
      patient_id: 'PAT-PF-REV',
      age: 63,
      gender: 'male',
      fvc_percent_predicted: 66,
      hrct_pattern: 'uip_definite'
    });
    assert.throws(
      () => pfSvc.submitPulmonaryFibrosisReview(rec.assessment_id, { specialist_role: 'fitness_coach', license_number: 'EMS-99999' }),
      (e) => e.statusCode === 403 && e.code === 'UNAUTHORIZED_SPECIALIST_ROLE'
    );
    assert.throws(
      () => pfSvc.submitPulmonaryFibrosisReview(rec.assessment_id, { specialist_role: 'rheumatologist', license_number: '123' }),
      (e) => e.statusCode === 400 && e.code === 'INVALID_MEDICAL_LICENSE'
    );
    const signed = pfSvc.submitPulmonaryFibrosisReview(rec.assessment_id, {
      reviewer_name: 'د. أميرة عبد السلام — استشاري الروماتيزم والمناعة',
      specialist_role: 'rheumatologist',
      license_number: 'EMS-RHEUM-40219',
      approved_antifibrotic_plan: 'MDT_CTD_ILD_EVALUATION'
    });
    assert.strictEqual(signed.review_status, 'APPROVED_BY_SPECIALIST');
    assert.strictEqual(signed.specialist_review.signature_algorithm, 'HMAC-SHA256');
    assert.strictEqual(signed.specialist_review.signature_sha256.length, 64);
  });

  // 8. Express REST API Schema Verification
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    await runTest('8. GET /api/chronic/pulmonary-fibrosis/clinical-variables exposes full co-designed schema', async () => {
      const res = await httpRequest(server, 'GET', '/api/chronic/pulmonary-fibrosis/clinical-variables');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.schema.biomarkers.length, 14);
      assert.strictEqual(res.body.schema.questionnaire_pillars.length, 6);
      assert.strictEqual(res.body.schema.gap_staging_table.length, 3);
      assert.strictEqual(res.body.schema.diagnostic_attachments_supported.length, 4);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  process.exit(failed > 0 ? 1 : 0);
})();
