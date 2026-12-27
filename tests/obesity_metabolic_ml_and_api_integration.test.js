/**
 * Automated Verification Suite:
 * Obesity & Metabolic Health Module — Calibrated ML Risk Prediction, XAI Attributions,
 * What-If Counterfactuals, 25-Cohort Accuracy Benchmark & Express API Integration.
 *
 * File: tests/obesity_metabolic_ml_and_api_integration.test.js
 */

const assert = require('assert');
const http = require('http');

const obesityService = require('../backend/obesity-metabolic-service');

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err.stack || err.message}`);
  }
}

function httpRequest(port, method, path, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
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
  console.log('\n=== Obesity & Metabolic Module — ML Calibration, XAI & Accuracy Benchmark Tests ===\n');

  obesityService.resetObesityStoreForTesting();

  // 1. Calibrated ML Risk Monotonicity (Low Risk vs Very High MetS + OSA)
  await runTest('1. Calibrated ML ensemble separates Low-Risk vs Severe MetS+OSA with normalized 6-feature XAI', () => {
    const low = obesityService.predictObesityMetabolicMlRisk({
      age: 28,
      gender: 'female',
      weight_kg: 57,
      height_cm: 165,
      waist_cm: 71,
      neck_cm: 32,
      systolic: 114,
      diastolic: 72,
      fasting_glucose: 84,
      triglycerides: 85,
      hdl_c: 64
    });

    const severe = obesityService.predictObesityMetabolicMlRisk({
      age: 56,
      gender: 'male',
      weight_kg: 118,
      height_cm: 174,
      waist_cm: 118,
      neck_cm: 45,
      systolic: 150,
      diastolic: 94,
      fasting_glucose: 132,
      triglycerides: 255,
      hdl_c: 32,
      has_diabetes: true,
      has_fatty_liver_masld: true,
      snoring_loudly: true,
      daytime_tiredness: true,
      observed_apnea: true,
      high_blood_pressure: true
    });

    assert.strictEqual(low.predicted_risk_tier, 'LOW_RISK');
    assert.strictEqual(severe.predicted_risk_tier, 'VERY_HIGH_OR_URGENT');
    assert.ok(low.calibrated_probabilities.metabolic_syndrome_probability < 0.15);
    assert.ok(severe.calibrated_probabilities.metabolic_syndrome_probability > 0.90);
    assert.ok(severe.calibrated_probabilities.moderate_to_severe_osa_probability > 0.90);
    assert.ok(severe.calibrated_probabilities.overall_calibrated_risk_probability > low.calibrated_probabilities.overall_calibrated_risk_probability + 0.65);

    assert.strictEqual(severe.xai_feature_attributions.length, 6);
    const weightSum = severe.xai_feature_attributions.reduce((s, x) => s + x.importance_weight, 0);
    assert.ok(Math.abs(weightSum - 1.0) <= 0.005, `Expected XAI weights sum ~1.0, got ${weightSum}`);
  });

  // 2. What-If Counterfactuals & Pregnancy Weight-Loss Suppression
  await runTest('2. Generates What-If counterfactual reductions for adults and suppresses weight-loss counterfactuals in pregnancy', () => {
    const adult = obesityService.predictObesityMetabolicMlRisk({
      age: 52,
      gender: 'male',
      weight_kg: 108,
      height_cm: 175,
      waist_cm: 112,
      neck_cm: 44,
      systolic: 144,
      diastolic: 90,
      fasting_glucose: 118,
      triglycerides: 210,
      hdl_c: 36,
      snoring_loudly: true,
      daytime_tiredness: true,
      observed_apnea: true
    });

    const interventions = adult.modifiable_risk_counterfactuals.map((c) => c.intervention);
    assert.ok(interventions.includes('weight_loss_10_pct_and_waist_reduction'));
    assert.ok(interventions.includes('glycemic_and_lipid_optimization'));
    assert.ok(interventions.includes('bp_control_to_target'));
    assert.ok(interventions.includes('osa_sleep_study_and_cpap_therapy'));
    assert.ok(interventions.includes('combined_multidisciplinary_metabolic_care'));

    const weightLossCf = adult.modifiable_risk_counterfactuals.find((c) => c.intervention === 'weight_loss_10_pct_and_waist_reduction');
    assert.ok(weightLossCf.projected_bmi < adult.anthropometrics.bmi);
    assert.ok(weightLossCf.absolute_risk_reduction > 0);

    const pregnant = obesityService.predictObesityMetabolicMlRisk({
      age: 31,
      gender: 'female',
      is_pregnant: true,
      pre_pregnancy_bmi: 28.0,
      weight_kg: 80,
      height_cm: 164,
      waist_cm: 96
    });
    assert.strictEqual(pregnant.modifiable_risk_counterfactuals.length, 1);
    assert.strictEqual(pregnant.modifiable_risk_counterfactuals[0].intervention, 'iom_gestational_weight_monitoring');
    assert.strictEqual(pregnant.modifiable_risk_counterfactuals[0].absolute_risk_reduction, 0);
  });

  // 3. 25-Cohort Clinical Accuracy & Calibration Benchmark
  await runTest('3. Passes 25-cohort clinical accuracy benchmark (AUC >= 0.95, ECE <= 0.08, Brier <= 0.12, 100% OSA & safety recall)', () => {
    const benchmark = obesityService.evaluateObesityMetabolicModelAccuracy();
    assert.strictEqual(benchmark.cohort_count, 25);
    assert.strictEqual(benchmark.benchmark_passed, true, `Benchmark failed: ${JSON.stringify(benchmark.metrics)} | gates=${JSON.stringify(benchmark.quality_gates)}`);
    assert.ok(benchmark.metrics.tier_concordance_rate >= 0.92);
    assert.ok(benchmark.metrics.metabolic_syndrome_accuracy >= 0.96);
    assert.strictEqual(benchmark.metrics.osa_high_risk_sensitivity, 1.0);
    assert.strictEqual(benchmark.metrics.safety_alert_sensitivity, 1.0);
    assert.ok(benchmark.metrics.roc_auc_metabolic_syndrome >= 0.95);
    assert.ok(benchmark.metrics.roc_auc_osa >= 0.95);
    assert.ok(benchmark.metrics.expected_calibration_error_ece <= 0.08);
    assert.ok(benchmark.metrics.brier_score_metabolic_syndrome <= 0.12);
    assert.ok(benchmark.metrics.brier_score_osa <= 0.12);
    console.log('         Benchmark Metrics:', JSON.stringify(benchmark.metrics));
  });

  // 4. Express REST API Integration for /predict-ml and /model-benchmark
  const app = require('../backend/server');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    await runTest('4. Express API POST /api/chronic/obesity-metabolic/predict-ml returns calibrated risk & XAI', async () => {
      const res = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/predict-ml', {
        age: 50,
        gender: 'male',
        weight_kg: 106,
        height_cm: 175,
        waist_cm: 110,
        neck_cm: 44,
        systolic: 142,
        diastolic: 88,
        fasting_glucose: 115,
        triglycerides: 195,
        hdl_c: 37,
        snoring_loudly: true,
        daytime_tiredness: true
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.prediction.model_metadata.model_version, 'ObesityMetabolic-CalibratedEnsemble-v2.0-MENA');
      assert.strictEqual(res.body.prediction.xai_feature_attributions.length, 6);
      assert.ok(res.body.prediction.modifiable_risk_counterfactuals.length >= 3);
    });

    await runTest('5. Express API GET /api/chronic/obesity-metabolic/model-benchmark returns passed 25-cohort report', async () => {
      const res = await httpRequest(port, 'GET', '/api/chronic/obesity-metabolic/model-benchmark');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.benchmark.cohort_count, 25);
      assert.strictEqual(res.body.benchmark.benchmark_passed, true);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
  process.exit(0);
})();
