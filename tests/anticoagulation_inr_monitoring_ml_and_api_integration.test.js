/**
 * Automated Verification Test Suite:
 * Longitudinal Anticoagulation & INR / D-Dimer Monitoring — Phase 2 (ML, XAI, Counterfactuals, 25-Cohort Benchmark & REST API)
 * File: tests/anticoagulation_inr_monitoring_ml_and_api_integration.test.js
 */

const assert = require('assert');
const http = require('http');

const app = require('../backend/server');
const inrSvc = require('../backend/anticoagulation-inr-monitoring-service');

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
  console.log('\n=== Anticoagulation INR / D-Dimer Monitoring (Phase 2 - ML & Benchmark) ===\n');
  inrSvc.resetInrMonitoringStoreForTesting();

  // 1. Calibrated probabilities, XAI sum = 1.0, dose guidance & counterfactuals
  await runTest('1. Predicts calibrated out-of-range/bleeding/clot probabilities, 6 normalized XAI weights & counterfactuals', () => {
    const pred = inrSvc.predictInrMonitoringMl({
      age: 66,
      indication: 'afib_stroke_prevention',
      anticoagulant_drug: 'warfarin_marevan',
      inr: 5.8,
      nsaid_or_aspirin_self_medication: true,
      sudden_vitamin_k_diet_change: true
    });
    assert.strictEqual(pred.model_version, inrSvc.INR_MONITORING_ML_VERSION);
    assert.strictEqual(pred.inr_evaluation.status, 'SUPRATHERAPEUTIC_HIGH_BLEED_RISK');
    assert.strictEqual(pred.physician_dose_guidance_support, 'HOLD_1_TO_2_DOSES_AND_REDUCE_WEEKLY_10_15PCT');
    assert.ok(pred.calibrated_probabilities.out_of_range_intervention_probability >= 0.95);
    assert.ok(pred.calibrated_probabilities.major_bleeding_risk_probability >= 0.8);

    assert.strictEqual(pred.xai_feature_attributions.length, 6);
    const sum = Math.round(pred.xai_feature_attributions.reduce((s, x) => s + x.importance_weight, 0) * 1000) / 1000;
    assert.strictEqual(sum, 1.0);
    assert.ok(pred.inr_stewardship_counterfactuals.some((c) => c.intervention === 'discontinue_self_prescribed_nsaids'));
  });

  // 2. Mechanical Mitral Valve subtherapeutic breakthrough clot probability vs Emergency 123 panic INR
  await runTest('2. Separates Mechanical Mitral Valve clot risk (INR 2.1) from Panic INR >=9 Emergency 123', () => {
    const mitralLow = inrSvc.predictInrMonitoringMl({
      age: 54,
      indication: 'mechanical_mitral_valve',
      anticoagulant_drug: 'warfarin_marevan',
      inr: 1.3
    });
    assert.strictEqual(mitralLow.physician_dose_guidance_support, 'URGENT_PHYSICIAN_INCREASE_10_15PCT_CONSIDER_BRIDGE');
    assert.ok(mitralLow.calibrated_probabilities.thromboembolic_breakthrough_probability >= 0.9);

    const panic = inrSvc.predictInrMonitoringMl({
      age: 72,
      indication: 'afib_stroke_prevention',
      anticoagulant_drug: 'warfarin_marevan',
      inr: 9.9
    });
    assert.strictEqual(panic.emergency_123_triggered, true);
    assert.strictEqual(panic.physician_dose_guidance_support, 'EMERGENCY_123_REVERSAL_VIT_K_PCC');
  });

  // 3. 25-Cohort Stratified Accuracy & Calibration Benchmark (All 7 Quality Gates)
  await runTest('3. 25-cohort benchmark passes all 7 quality gates (Zone 100%, OOR Recall 100%, Emergency123 100%, Safety 100%, AUC >=0.95, ECE <=0.08, Brier <=0.12)', () => {
    const bench = inrSvc.evaluateInrMonitoringModelAccuracy();
    console.log('   📊 Node Benchmark Metrics:', JSON.stringify(bench.metrics));
    assert.strictEqual(bench.cohort_count, 25);
    assert.strictEqual(bench.benchmark_passed, true, `Failed gates: ${JSON.stringify(bench.quality_gates)}`);
    assert.strictEqual(bench.metrics.inr_zone_classification_accuracy, 1.0);
    assert.strictEqual(bench.metrics.out_of_range_alert_recall, 1.0);
    assert.strictEqual(bench.metrics.emergency_123_recall, 1.0);
    assert.strictEqual(bench.metrics.interaction_and_safety_alert_recall, 1.0);
    assert.ok(bench.metrics.roc_auc_intervention_needed >= 0.95);
    assert.ok(bench.metrics.expected_calibration_error_ece <= 0.08);
    assert.ok(bench.metrics.brier_score <= 0.12);
  });

  // 4. Express REST API Integration (/predict-ml & /model-benchmark)
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    await runTest('4. Express POST /predict-ml & GET /model-benchmark pass end-to-end', async () => {
      const predRes = await httpRequest(server, 'POST', '/api/chronic/inr-monitoring/predict-ml', {
        age: 65,
        indication: 'afib_stroke_prevention',
        anticoagulant_drug: 'warfarin_marevan',
        inr: 9.5
      });
      assert.strictEqual(predRes.status, 200);
      assert.strictEqual(predRes.body.prediction.emergency_123_triggered, true);

      const benchRes = await httpRequest(server, 'GET', '/api/chronic/inr-monitoring/model-benchmark');
      assert.strictEqual(benchRes.status, 200);
      assert.strictEqual(benchRes.body.benchmark.benchmark_passed, true);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  process.exit(failed > 0 ? 1 : 0);
})();
