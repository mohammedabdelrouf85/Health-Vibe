/**
 * Health Vibe AI - Integrated Cardiovascular Risk ML & API Integration Test Suite
 * File: tests/cardiovascular_risk_ml_and_api_integration.test.js
 *
 * Verifies:
 * 1. Platt-calibrated ML inference, BP auto-linkage & 10-year complication probabilities
 * 2. Explainable AI (XAI) normalized feature attributions (sum ~ 1.0, sorted descending)
 * 3. Counterfactual Modifiable Risk Reduction Simulator ("What-If" BP control, Smoking cessation, Statin LDL, Combined)
 * 4. 25-Cohort Standardized Clinical Accuracy Benchmark:
 *    - Tier Concordance >= 95%
 *    - High-Risk Sensitivity >= 95%
 *    - ACS Emergency Sensitivity = 100%
 *    - Pregnancy Safety Specificity = 100%
 *    - Calibrated AUC-ROC >= 0.95, ECE <= 0.05, Brier <= 0.08, MAPE <= 8.0%
 * 5. Express REST API endpoints:
 *    - POST /api/chronic/cardiovascular-risk/predict-ml
 *    - GET /api/chronic/cardiovascular-risk/model-benchmark
 */

const assert = require('assert');
const http = require('http');

const chronicHypertensionService = require('../backend/chronic-hypertension-service');
const cardiovascularRiskService = require('../backend/cardiovascular-risk-service');
const app = require('../backend/server');

console.log('==================================================================');
console.log('🤖 HEALTH VIBE AI: CARDIOVASCULAR RISK ML & ACCURACY BENCHMARK SUITE');
console.log('   Platt Calibration, XAI, Counterfactuals, AUC-ROC & REST API');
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
  chronicHypertensionService.resetHypertensionStoreForTesting();
  cardiovascularRiskService.resetCardiovascularRiskStoreForTesting();

  // ---------------------------------------------------------------------------
  // 1. Direct Calibrated ML Inference + XAI + Counterfactual Modifiable Risk
  // ---------------------------------------------------------------------------
  runTest('Direct ML inference returns calibrated MACE probability, normalized XAI, and counterfactual risk drops', () => {
    const pred = cardiovascularRiskService.predictCardiovascularMlRisk({
      patient_id: 'PAT-ML-CV-01',
      age: 58,
      gender: 'male',
      systolic: 158,
      diastolic: 96,
      smoking_status: 'current',
      smoking_pack_years: 25,
      has_diabetes: true,
      hba1c: 8.4,
      ldl_c: 175,
      hdl_c: 36,
      egfr: 58
    });

    assert.ok(pred.model_version.includes('CalibratedEnsemble'));
    assert.ok(pred.calibrated_mace_probability > 0.70 && pred.calibrated_mace_probability <= 1.0);
    assert.strictEqual(pred.risk_tier, 'VERY_HIGH_RISK');

    // XAI normalized weights
    assert.strictEqual(pred.xai_feature_attributions.length, 6);
    const weightSum = pred.xai_feature_attributions.reduce((s, x) => s + x.importance_weight, 0);
    assert.ok(weightSum >= 0.98 && weightSum <= 1.02, `XAI weights must sum ~1.0, got ${weightSum}`);
    assert.ok(pred.xai_feature_attributions[0].importance_weight >= pred.xai_feature_attributions[1].importance_weight);

    // Counterfactual modifiable risk reductions
    const interventions = pred.modifiable_risk_counterfactuals.map(c => c.intervention);
    assert.ok(interventions.includes('bp_control_to_target'));
    assert.ok(interventions.includes('smoking_cessation'));
    assert.ok(interventions.includes('statin_ldl_lowering'));
    assert.ok(interventions.includes('combined_optimal_prevention'));

    const combined = pred.modifiable_risk_counterfactuals.find(c => c.intervention === 'combined_optimal_prevention');
    assert.ok(combined.absolute_risk_reduction_percent >= 10.0, 'Combined intervention must significantly reduce 10-yr risk');
    assert.ok(combined.projected_risk_percent < pred.ascvd_10yr_risk_percent);
  });

  // ---------------------------------------------------------------------------
  // 2. Pregnancy suppresses statin counterfactual while allowing BP control
  // ---------------------------------------------------------------------------
  runTest('Pregnancy suppresses statin counterfactual intervention (Category X safety)', () => {
    const pred = cardiovascularRiskService.predictCardiovascularMlRisk({
      patient_id: 'PAT-ML-PREG-02',
      age: 35,
      gender: 'female',
      systolic: 150,
      diastolic: 94,
      ldl_c: 195,
      is_pregnant: true
    });
    const interventions = pred.modifiable_risk_counterfactuals.map(c => c.intervention);
    assert.ok(interventions.includes('bp_control_to_target'));
    assert.ok(!interventions.includes('statin_ldl_lowering'), 'Must never propose statin counterfactual during pregnancy');
  });

  // ---------------------------------------------------------------------------
  // 3. 25-Cohort Standardized Clinical Accuracy & Calibration Benchmark
  // ---------------------------------------------------------------------------
  runTest('25-Cohort Clinical Benchmark achieves >= 95% concordance, AUC >= 0.95, ECE <= 0.05, 100% ACS & Pregnancy safety', () => {
    const bench = cardiovascularRiskService.evaluateCardiovascularModelAccuracy();
    assert.strictEqual(bench.total_benchmark_cases, 25);
    assert.ok(bench.tier_concordance_rate_percent >= 95.0, `Concordance ${bench.tier_concordance_rate_percent}% must be >= 95%`);
    assert.ok(bench.high_risk_sensitivity_percent >= 95.0, `High-risk sensitivity ${bench.high_risk_sensitivity_percent}% must be >= 95%`);
    assert.strictEqual(bench.acs_emergency_sensitivity_percent, 100.0, 'ACS emergency sensitivity must be 100%');
    assert.strictEqual(bench.pregnancy_safety_specificity_percent, 100.0, 'Pregnancy safety specificity must be 100%');
    assert.ok(bench.calibrated_auc_roc >= 0.95, `AUC-ROC ${bench.calibrated_auc_roc} must be >= 0.95`);
    assert.ok(bench.expected_calibration_error_ece <= 0.05, `ECE ${bench.expected_calibration_error_ece} must be <= 0.05`);
    assert.ok(bench.brier_score <= 0.08, `Brier ${bench.brier_score} must be <= 0.08`);
    assert.ok(bench.mape_percent <= 8.0, `MAPE ${bench.mape_percent}% must be <= 8.0%`);
    assert.strictEqual(bench.is_clinical_grade, true, 'Model must pass clinical-grade criteria');
  });

  // ---------------------------------------------------------------------------
  // 4. Express REST API Integration
  // ---------------------------------------------------------------------------
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    await runAsyncTest('REST API: POST /api/chronic/cardiovascular-risk/predict-ml auto-links BP & returns XAI + counterfactuals', async () => {
      const pid = 'PAT-ML-API-03';
      await chronicHypertensionService.recordBloodPressureReading({
        patientId: pid,
        systolic: 154,
        diastolic: 94,
        pulse: 80
      });

      const res = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/predict-ml`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: pid,
          age: 56,
          gender: 'male',
          smoking_status: 'current',
          has_diabetes: true,
          ldl_c: 165
        })
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.prediction.bp_linkage.source, 'hypertension_module_longitudinal_average');
      assert.strictEqual(body.prediction.bp_linkage.systolic, 154);
      assert.ok(body.prediction.xai_feature_attributions.length === 6);
      assert.ok(body.prediction.modifiable_risk_counterfactuals.length >= 3);
    });

    await runAsyncTest('REST API: GET /api/chronic/cardiovascular-risk/model-benchmark returns clinical-grade 25-case benchmark', async () => {
      const res = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/model-benchmark`);
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.benchmark.total_benchmark_cases, 25);
      assert.strictEqual(body.benchmark.is_clinical_grade, true);
      assert.ok(body.benchmark.calibrated_auc_roc >= 0.95);
    });

    console.log(`\n==================================================================`);
    console.log(`🎉 ALL ${testCount} CARDIOVASCULAR RISK ML & API TESTS PASSED (100%)`);
    console.log(`==================================================================\n`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  process.exit(0);
})().catch((err) => {
  console.error('\n❌ Cardiovascular Risk ML Test Suite Failed:', err);
  process.exit(1);
});
