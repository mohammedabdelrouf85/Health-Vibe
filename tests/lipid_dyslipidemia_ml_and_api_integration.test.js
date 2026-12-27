/**
 * Automated Verification Suite:
 * Lipid / Dyslipidemia Module — Calibrated ASCVD/Pancreatitis/FH ML Ensemble, AIP,
 * 6-Feature XAI, Statin/Ezetimibe Counterfactuals, 25-Cohort Accuracy Benchmark & Express API.
 *
 * File: tests/lipid_dyslipidemia_ml_and_api_integration.test.js
 */

const assert = require('assert');
const http = require('http');

const lipidService = require('../backend/lipid-dyslipidemia-service');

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
  console.log('\n=== Lipid / Dyslipidemia Module — ML Calibration, XAI & Accuracy Benchmark Tests ===\n');

  lipidService.resetLipidStoreForTesting();

  await runTest('1. Calibrated ML ensemble separates Optimal vs High-Risk ASCVD/FH/Pancreatitis with AIP & 6-feature XAI', () => {
    const low = lipidService.predictLipidMlRisk({
      age: 30,
      gender: 'female',
      total_cholesterol: 168,
      ldl_c: 88,
      hdl_c: 64,
      triglycerides: 80,
      systolic: 112,
      diastolic: 72
    });

    const severe = lipidService.predictLipidMlRisk({
      age: 60,
      gender: 'male',
      total_cholesterol: 310,
      ldl_c: 215,
      hdl_c: 34,
      triglycerides: 260,
      systolic: 152,
      diastolic: 94,
      smoking_status: 'current',
      has_diabetes: true,
      established_ascvd: true,
      tendon_xanthomas: true
    });

    assert.strictEqual(low.ascvd_10yr_assessment.ascvd_risk_category, 'LOW_RISK');
    assert.strictEqual(severe.ascvd_10yr_assessment.ascvd_risk_category, 'HIGH_RISK');
    assert.ok(low.calibrated_probabilities.high_ascvd_event_probability < 0.10);
    assert.ok(severe.calibrated_probabilities.high_ascvd_event_probability > 0.95);
    assert.ok(severe.calibrated_probabilities.fh_genetic_likelihood > 0.90);
    assert.strictEqual(severe.atherogenic_index_of_plasma.tier, 'HIGH_ATHEROGENIC_RISK');
    assert.strictEqual(severe.xai_feature_attributions.length, 6);
    const sum = severe.xai_feature_attributions.reduce((s, x) => s + x.importance_weight, 0);
    assert.ok(Math.abs(sum - 1.0) <= 0.005);
  });

  await runTest('2. Simulates Moderate/High Statin & Ezetimibe counterfactuals and suppresses statins in Pregnancy', () => {
    const highLdl = lipidService.predictLipidMlRisk({
      age: 56,
      gender: 'male',
      total_cholesterol: 280,
      ldl_c: 196,
      hdl_c: 38,
      triglycerides: 190,
      systolic: 144,
      diastolic: 90,
      established_ascvd: true
    });
    const cfs = highLdl.modifiable_lipid_counterfactuals.map((c) => c.intervention);
    assert.ok(cfs.includes('moderate_intensity_statin_35pct_ldl_drop'));
    assert.ok(cfs.includes('high_intensity_statin_50pct_ldl_drop'));
    assert.ok(cfs.includes('statin_plus_ezetimibe_65pct_ldl_drop'));

    const preg = lipidService.predictLipidMlRisk({
      age: 30,
      gender: 'female',
      total_cholesterol: 295,
      ldl_c: 205,
      hdl_c: 58,
      triglycerides: 140,
      is_pregnant_or_breastfeeding: true
    });
    assert.strictEqual(preg.modifiable_lipid_counterfactuals.length, 1);
    assert.strictEqual(preg.modifiable_lipid_counterfactuals[0].intervention, 'pregnancy_dietary_and_obstetric_monitoring');
  });

  await runTest('3. Passes 25-cohort clinical Lipid/ASCVD accuracy benchmark (AUC >= 0.95, ECE <= 0.08, Brier <= 0.12, 100% targets & safety)', () => {
    const bench = lipidService.evaluateLipidModelAccuracy();
    assert.strictEqual(bench.cohort_count, 25);
    assert.strictEqual(bench.benchmark_passed, true, `Benchmark failed: ${JSON.stringify(bench.metrics)} | gates=${JSON.stringify(bench.quality_gates)}`);
    assert.ok(bench.metrics.ascvd_category_concordance_rate >= 0.96);
    assert.strictEqual(bench.metrics.esc_ldl_target_accuracy, 1.0);
    assert.strictEqual(bench.metrics.pancreatitis_and_fh_recall, 1.0);
    assert.strictEqual(bench.metrics.safety_alert_sensitivity, 1.0);
    assert.ok(bench.metrics.roc_auc_high_ascvd >= 0.95);
    assert.ok(bench.metrics.expected_calibration_error_ece <= 0.08);
    assert.ok(bench.metrics.brier_score <= 0.12);
    console.log('         Benchmark Metrics:', JSON.stringify(bench.metrics));
  });

  const app = require('../backend/server');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    await runTest('4. Express API POST /api/chronic/lipid-dyslipidemia/predict-ml & GET /model-benchmark', async () => {
      const mlRes = await httpRequest(port, 'POST', '/api/chronic/lipid-dyslipidemia/predict-ml', {
        age: 56,
        gender: 'male',
        total_cholesterol: 268,
        ldl_c: 185,
        hdl_c: 38,
        triglycerides: 225,
        systolic: 146,
        diastolic: 90,
        smoking_status: 'current'
      });
      assert.strictEqual(mlRes.status, 200);
      assert.strictEqual(mlRes.body.prediction.model_metadata.model_version, 'LipidDyslipidemia-CalibratedASCVD-v2.0-MENA');
      assert.strictEqual(mlRes.body.prediction.xai_feature_attributions.length, 6);

      const benchRes = await httpRequest(port, 'GET', '/api/chronic/lipid-dyslipidemia/model-benchmark');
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
