/**
 * Automated Verification Suite:
 * Clinical Nutrition (MNT) & Physical Activity — Calibrated ML Planner, XAI,
 * What-If Counterfactuals, 25-Cohort Accuracy Benchmark & Express API Integration.
 *
 * File: tests/nutrition_activity_ml_and_api_integration.test.js
 */

const assert = require('assert');
const http = require('http');

const nutritionService = require('../backend/nutrition-activity-service');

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
  console.log('\n=== Clinical Nutrition (MNT) & Activity — ML Planner, XAI & Accuracy Benchmark Tests ===\n');

  nutritionService.resetNutritionStoreForTesting();

  await runTest('1. Calibrated ML planner separates Low-Risk Active vs High-Risk DASH/CKD with 6-feature XAI summing to 1.0', () => {
    const low = nutritionService.predictNutritionActivityMlPlan({
      age: 30,
      gender: 'female',
      weight_kg: 59,
      height_cm: 165,
      daily_calories_kcal: 1850,
      sodium_mg: 1600,
      weekly_aerobic_minutes: 180,
      weekly_resistance_days: 2,
      vitamin_d_ng_ml: 34
    });

    const high = nutritionService.predictNutritionActivityMlPlan({
      age: 62,
      gender: 'male',
      weight_kg: 96,
      height_cm: 173,
      has_hypertension: true,
      has_ckd_or_renal_disease: true,
      egfr: 34,
      daily_calories_kcal: 2700,
      sodium_mg: 3800,
      potassium_mg: 3200,
      weekly_aerobic_minutes: 10,
      weekly_resistance_days: 0,
      vitamin_d_ng_ml: 12
    });

    assert.strictEqual(low.recommended_diet_protocol, 'MEDITERRANEAN_BALANCED');
    assert.strictEqual(high.recommended_diet_protocol, 'RENAL_CKD_RESTRICTED');
    assert.ok(low.calibrated_predictions.high_nutritional_risk_probability < 0.10);
    assert.ok(high.calibrated_predictions.high_nutritional_risk_probability > 0.90);
    assert.strictEqual(high.xai_feature_attributions.length, 6);
    const sum = high.xai_feature_attributions.reduce((s, x) => s + x.importance_weight, 0);
    assert.ok(Math.abs(sum - 1.0) <= 0.005);
  });

  await runTest('2. Generates What-If intervention reductions and protects Pregnancy & Refeeding cohorts', () => {
    const htn = nutritionService.predictNutritionActivityMlPlan({
      age: 54,
      gender: 'male',
      weight_kg: 98,
      height_cm: 174,
      has_hypertension: true,
      sodium_mg: 3600,
      weekly_aerobic_minutes: 20
    });
    const cfs = htn.modifiable_intervention_counterfactuals.map((c) => c.intervention);
    assert.ok(cfs.includes('dash_sodium_reduction_under_2000mg'));
    assert.ok(cfs.includes('reach_who_150min_aerobic_and_resistance'));
    assert.ok(cfs.includes('combined_certified_mnt_and_exercise_plan'));
    assert.ok(htn.calibrated_predictions.projected_12wk_weight_change_kg < 0);
    assert.ok(htn.calibrated_predictions.projected_sbp_reduction_mmhg >= 5);

    const preg = nutritionService.predictNutritionActivityMlPlan({
      age: 29,
      gender: 'female',
      weight_kg: 76,
      height_cm: 164,
      is_pregnant: true,
      pregnancy_trimester: '2'
    });
    assert.strictEqual(preg.modifiable_intervention_counterfactuals[0].intervention, 'iom_pregnancy_nutrition_and_micronutrients');
    assert.ok(preg.calibrated_predictions.projected_12wk_weight_change_kg > 0);
  });

  await runTest('3. Passes 25-cohort clinical nutrition accuracy benchmark (AUC >= 0.95, ECE <= 0.08, Brier <= 0.12, 100% DASH/CKD/Safety)', () => {
    const bench = nutritionService.evaluateNutritionActivityModelAccuracy();
    assert.strictEqual(bench.cohort_count, 25);
    assert.strictEqual(bench.benchmark_passed, true, `Benchmark failed: ${JSON.stringify(bench.metrics)} | gates=${JSON.stringify(bench.quality_gates)}`);
    assert.ok(bench.metrics.protocol_concordance_rate >= 0.96);
    assert.strictEqual(bench.metrics.dash_sodium_guard_accuracy, 1.0);
    assert.strictEqual(bench.metrics.ckd_renal_restriction_accuracy, 1.0);
    assert.strictEqual(bench.metrics.safety_alert_sensitivity, 1.0);
    assert.ok(bench.metrics.roc_auc_high_nutritional_risk >= 0.95);
    assert.ok(bench.metrics.expected_calibration_error_ece <= 0.08);
    assert.ok(bench.metrics.brier_score <= 0.12);
    console.log('         Benchmark Metrics:', JSON.stringify(bench.metrics));
  });

  const app = require('../backend/server');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    await runTest('4. Express API POST /api/chronic/nutrition-activity/predict-ml & GET /model-benchmark', async () => {
      const mlRes = await httpRequest(port, 'POST', '/api/chronic/nutrition-activity/predict-ml', {
        age: 55,
        gender: 'male',
        weight_kg: 99,
        height_cm: 174,
        has_hypertension: true,
        sodium_mg: 3500,
        weekly_aerobic_minutes: 30
      });
      assert.strictEqual(mlRes.status, 200);
      assert.strictEqual(mlRes.body.prediction.model_metadata.model_version, 'ClinicalNutritionMNT-CalibratedPlanner-v2.0-MENA');
      assert.strictEqual(mlRes.body.prediction.xai_feature_attributions.length, 6);

      const benchRes = await httpRequest(port, 'GET', '/api/chronic/nutrition-activity/model-benchmark');
      assert.strictEqual(benchRes.status, 200);
      assert.strictEqual(benchRes.body.benchmark.cohort_count, 25);
      assert.strictEqual(benchRes.body.benchmark.benchmark_passed, true);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
  process.exit(0);
})();
