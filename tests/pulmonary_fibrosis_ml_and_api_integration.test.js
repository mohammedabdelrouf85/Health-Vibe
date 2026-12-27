/**
 * Automated Verification Test Suite:
 * Pulmonary Fibrosis Expansion (IPF / ILD & Longitudinal FVC) — ML Model, Calibration Benchmark & REST API Integration
 * File: tests/pulmonary_fibrosis_ml_and_api_integration.test.js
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

function httpRequest(server, method, path, body = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path,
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
  console.log('\n=== Pulmonary Fibrosis Expansion (IPF / ILD & FVC) — ML & API Integration ===\n');
  pfSvc.resetPulmonaryFibrosisStoreForTesting();

  // 1. Schema & physiological validation
  await runTest('1. Schema exposes 14 biomarkers, 6 pillars, GAP/PPF standards & rejects out-of-bounds FVC/SpO2', () => {
    const schema = pfSvc.getPulmonaryFibrosisClinicalVariables();
    assert.strictEqual(schema.module, 'pulmonary_fibrosis_ipf_ild_expansion');
    assert.strictEqual(schema.specialty_consent_version, 'HealthVibe-Pulmonary-Fibrosis-ILD-Consent-v1.0');
    assert.strictEqual(schema.biomarkers.length, 14);
    assert.strictEqual(schema.questionnaire_pillars.length, 6);
    assert.strictEqual(schema.authorized_specialist_roles.length, 7);

    assert.throws(
      () => pfSvc.evaluatePulmonaryFibrosisAssessment({ age: 62 }),
      (e) => e.statusCode === 400 && e.code === 'MISSING_REQUIRED_FIELD'
    );
    assert.throws(
      () => pfSvc.evaluatePulmonaryFibrosisAssessment({ age: 62, fvc_percent_predicted: 210 }),
      (e) => e.statusCode === 400 && e.code === 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS'
    );
  });

  // 2. Calibrated probabilities, XAI sum = 1.0, annualized FVC slope & PPF detection
  await runTest('2. Detects PPF progression, computes annualized FVC slope (mL/yr), 6 normalized XAI weights & antifibrotic counterfactual', () => {
    const pred = pfSvc.predictPulmonaryFibrosisMl({
      age: 64,
      gender: 'male',
      fvc_percent_predicted: 62,
      baseline_fvc_percent_predicted: 72,
      fvc_liters: 2.35,
      baseline_fvc_liters: 2.75,
      months_since_baseline_fvc: 12,
      dlco_percent_predicted: 46,
      baseline_dlco_percent_predicted: 56,
      spo2_rest_percent: 93,
      progressive_exertional_dyspnea: true,
      mmrc_dyspnea_grade: 2,
      hrct_pattern: 'uip_definite',
      radiological_progression_hrct: true,
      current_antifibrotic: 'none'
    });
    assert.strictEqual(pred.model_version, pfSvc.PF_ML_VERSION);
    assert.strictEqual(pred.gap_index.stage, 'STAGE_II');
    assert.strictEqual(pred.fvc_progression.absolute_fvc_percent_change, -10);
    assert.strictEqual(pred.fvc_progression.annualized_fvc_ml_slope, -400);
    assert.strictEqual(pred.fvc_progression.ppf_criteria_met, true);
    assert.strictEqual(pred.fvc_progression.trajectory, 'SEVERE_RAPID_FVC_DECLINE');
    assert.ok(pred.calibrated_probabilities.ppf_progression_probability >= 0.95);

    assert.strictEqual(pred.xai_feature_attributions.length, 6);
    const weightSum = Math.round(
      pred.xai_feature_attributions.reduce((s, x) => s + x.importance_weight, 0) * 1000
    ) / 1000;
    assert.strictEqual(weightSum, 1.0);
    assert.ok(
      pred.pf_clinical_counterfactuals.some((c) => c.intervention === 'antifibrotic_therapy_nintedanib_or_pirfenidone')
    );
  });

  // 3. AE-IPF Emergency 123, Hepatotoxicity, Pregnancy, PH-ILD & GAP Stage III
  await runTest('3. Triggers AE-IPF Emergency 123, hepatotoxicity hold, pregnancy contraindication, PH-ILD & GAP Stage III alerts', () => {
    const aeIpf = pfSvc.predictPulmonaryFibrosisMl({
      age: 71,
      gender: 'male',
      fvc_percent_predicted: 44,
      baseline_fvc_percent_predicted: 54,
      dlco_percent_predicted: 28,
      spo2_rest_percent: 83,
      acute_worsening_dyspnea_lt_30d: true,
      new_fever_or_hypoxemic_distress: true
    });
    assert.strictEqual(aeIpf.gap_index.stage, 'STAGE_III');
    assert.strictEqual(aeIpf.emergency_123_triggered, true);
    assert.strictEqual(aeIpf.urgency_tier, 'EMERGENCY_123_AE_IPF_OR_HYPOXIA');
    assert.ok(aeIpf.clinical_safety_alerts.some((a) => a.code === 'AE_IPF_OR_SEVERE_HYPOXIA_EMERGENCY_123'));

    const safety = pfSvc.predictPulmonaryFibrosisMl({
      age: 34,
      gender: 'female',
      fvc_percent_predicted: 68,
      dlco_percent_predicted: 36,
      echo_rvsp_mmhg: 48,
      current_antifibrotic: 'nintedanib',
      alt_u_l: 165,
      is_pregnant_or_breastfeeding: true
    });
    const codes = safety.clinical_safety_alerts.map((a) => a.code);
    assert.ok(codes.includes('ANTIFIBROTIC_HEPATOTOXICITY_HOLD_ALERT'));
    assert.ok(codes.includes('PREGNANCY_ANTIFIBROTIC_CONTRAINDICATED'));
    assert.ok(codes.includes('SUSPECTED_PH_ILD_PULMONARY_HYPERTENSION_ALERT'));
  });

  // 4. 25-Cohort Stratified Accuracy & Calibration Benchmark (All 7 Quality Gates)
  await runTest('4. 25-cohort clinical benchmark passes all 7 quality gates (GAP 100%, PPF 100%, AE-IPF 123 100%, Safety 100%, AUC >=0.95, ECE <=0.08, Brier <=0.12)', () => {
    const bench = pfSvc.evaluatePulmonaryFibrosisModelAccuracy();
    console.log('   📊 Node Benchmark Metrics:', JSON.stringify(bench.metrics));
    assert.strictEqual(bench.cohort_count, 25);
    assert.strictEqual(bench.benchmark_passed, true, `Failed gates: ${JSON.stringify(bench.quality_gates)}`);
    assert.strictEqual(bench.metrics.gap_stage_classification_accuracy, 1.0);
    assert.strictEqual(bench.metrics.ppf_progression_detection_recall, 1.0);
    assert.strictEqual(bench.metrics.emergency_123_ae_ipf_recall, 1.0);
    assert.strictEqual(bench.metrics.safety_and_ph_alert_recall, 1.0);
    assert.ok(bench.metrics.roc_auc_progression >= 0.95);
    assert.ok(bench.metrics.expected_calibration_error_ece <= 0.08);
    assert.ok(bench.metrics.brier_score <= 0.12);
  });

  // 5. Longitudinal FVC Auto-Baseline Linkage & Specialist Review RBAC / HMAC-SHA256
  await runTest('5. Auto-links baseline FVC across visits & enforces pulmonologist RBAC (403), license (400) & HMAC-SHA256', () => {
    pfSvc.evaluatePulmonaryFibrosisAssessment({
      patient_id: 'PAT-PF-LONG',
      age: 63,
      gender: 'male',
      fvc_percent_predicted: 74,
      fvc_liters: 2.85,
      dlco_percent_predicted: 56,
      spo2_rest_percent: 95
    });
    const followUp = pfSvc.evaluatePulmonaryFibrosisAssessment({
      patient_id: 'PAT-PF-LONG',
      age: 64,
      gender: 'male',
      fvc_percent_predicted: 66,
      fvc_liters: 2.52,
      months_since_baseline_fvc: 12,
      dlco_percent_predicted: 46,
      spo2_rest_percent: 93,
      progressive_exertional_dyspnea: true,
      mmrc_dyspnea_grade: 2
    });
    assert.strictEqual(followUp.linkage_source, 'longitudinal_baseline_auto_linked');
    assert.strictEqual(followUp.fvc_progression.absolute_fvc_percent_change, -8);
    assert.strictEqual(followUp.fvc_progression.ppf_criteria_met, true);

    const dash = pfSvc.getPatientPulmonaryFibrosisDashboard('PAT-PF-LONG');
    assert.strictEqual(dash.total_visits, 2);
    assert.strictEqual(dash.overall_fvc_delta_pct, -8);
    assert.strictEqual(dash.ppf_ever_detected, true);

    assert.throws(
      () => pfSvc.submitPulmonaryFibrosisReview(followUp.assessment_id, {
        specialist_role: 'fitness_coach',
        license_number: 'EMS-99999'
      }),
      (e) => e.statusCode === 403 && e.code === 'UNAUTHORIZED_SPECIALIST_ROLE'
    );
    assert.throws(
      () => pfSvc.submitPulmonaryFibrosisReview(followUp.assessment_id, {
        specialist_role: 'pulmonologist',
        license_number: '12'
      }),
      (e) => e.statusCode === 400 && e.code === 'INVALID_MEDICAL_LICENSE'
    );

    const signed = pfSvc.submitPulmonaryFibrosisReview(followUp.assessment_id, {
      reviewer_name: 'د. خالد عبد المنعم — استشاري الأمراض الصدرية والتليف الرئوي',
      specialist_role: 'pulmonologist',
      license_number: 'EMS-PULM-71042',
      approved_antifibrotic_plan: 'START_NINTEDANIB_150MG_BID',
      oxygen_prescription_ar: 'أكسجين متنقل عند المجهود إذا هبط SpO2 عن 88%',
      next_fvc_retest_months: 3
    });
    assert.strictEqual(signed.review_status, 'APPROVED_BY_SPECIALIST');
    assert.strictEqual(signed.specialist_review.signature_algorithm, 'HMAC-SHA256');
    assert.strictEqual(signed.specialist_review.signature_sha256.length, 64);
  });

  // 6. Express REST API Integration
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    await runTest('6. Express REST endpoints (/clinical-variables, /assess, /assessment/:id, /patient/:id/dashboard, /predict-ml, /model-benchmark, /review) pass end-to-end', async () => {
      const schemaRes = await httpRequest(server, 'GET', '/api/chronic/pulmonary-fibrosis/clinical-variables');
      assert.strictEqual(schemaRes.status, 200);
      assert.strictEqual(schemaRes.body.schema.questionnaire_pillars.length, 6);

      const postRes = await httpRequest(server, 'POST', '/api/chronic/pulmonary-fibrosis/assess', {
        patient_id: 'PAT-PF-HTTP-1',
        age: 66,
        gender: 'male',
        fvc_percent_predicted: 60,
        baseline_fvc_percent_predicted: 69,
        dlco_percent_predicted: 44,
        spo2_rest_percent: 93,
        progressive_exertional_dyspnea: true,
        mmrc_dyspnea_grade: 2,
        hrct_pattern: 'uip_definite'
      });
      assert.strictEqual(postRes.status, 201);
      const id = postRes.body.assessment.assessment_id;
      assert.ok(id.startsWith('PF-'));

      const getRes = await httpRequest(server, 'GET', `/api/chronic/pulmonary-fibrosis/assessment/${id}`);
      assert.strictEqual(getRes.status, 200);
      assert.strictEqual(getRes.body.assessment.fvc_progression.ppf_criteria_met, true);

      const dashRes = await httpRequest(server, 'GET', '/api/chronic/pulmonary-fibrosis/patient/PAT-PF-HTTP-1/dashboard');
      assert.strictEqual(dashRes.status, 200);
      assert.strictEqual(dashRes.body.dashboard.total_visits, 1);

      const mlRes = await httpRequest(server, 'POST', '/api/chronic/pulmonary-fibrosis/predict-ml', {
        age: 71,
        gender: 'male',
        fvc_percent_predicted: 45,
        dlco_percent_predicted: 28,
        spo2_rest_percent: 84,
        acute_worsening_dyspnea_lt_30d: true
      });
      assert.strictEqual(mlRes.status, 200);
      assert.strictEqual(mlRes.body.prediction.emergency_123_triggered, true);

      const benchRes = await httpRequest(server, 'GET', '/api/chronic/pulmonary-fibrosis/model-benchmark');
      assert.strictEqual(benchRes.status, 200);
      assert.strictEqual(benchRes.body.benchmark.benchmark_passed, true);

      const revRes = await httpRequest(server, 'POST', '/api/chronic/pulmonary-fibrosis/review', {
        assessment_id: id,
        reviewer_name: 'د. خالد عبد المنعم — استشاري الصدر',
        specialist_role: 'pulmonologist',
        license_number: 'EMS-PULM-71042',
        approved_antifibrotic_plan: 'START_PIRFENIDONE_TITRATION',
        next_fvc_retest_months: 3
      });
      assert.strictEqual(revRes.status, 200);
      assert.strictEqual(revRes.body.assessment.review_status, 'APPROVED_BY_SPECIALIST');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  process.exit(failed > 0 ? 1 : 0);
})();
