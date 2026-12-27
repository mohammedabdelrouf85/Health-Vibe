/**
 * Automated Verification Test Suite:
 * Thrombosis & Coagulation Module — Phase 2 (Calibrated ML, XAI, Counterfactuals, 25-Cohort Accuracy Benchmark & REST API)
 * File: tests/thrombosis_coagulation_ml_and_api_integration.test.js
 */

const assert = require('assert');
const http = require('http');

const app = require('../backend/server');
const thbSvc = require('../backend/thrombosis-coagulation-service');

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
  console.log('\n=== Thrombosis & Coagulation Module (Phase 2 - ML & Calibration Benchmark) ===\n');
  thbSvc.resetThrombosisStoreForTesting();

  // 1. Calibrated probabilities, 6 normalized XAI weights & clinical action counterfactuals
  await runTest('1. Predicts calibrated VTE/bleeding/emergency probabilities, 6 normalized XAI weights & counterfactuals', () => {
    const pred = thbSvc.predictThrombosisMlRisk({
      age: 62,
      clinical_signs_of_dvt: true,
      entire_leg_swollen: true,
      calf_circumference_diff_cm: 4.1,
      pe_most_likely_diagnosis: true,
      heart_rate_bpm: 118,
      spo2_percent: 93,
      systolic_bp: 112,
      severe_chest_pain_or_sudden_dyspnea: true,
      current_anticoagulant: 'none'
    });
    assert.strictEqual(pred.model_version, thbSvc.THROMBOSIS_ML_VERSION);
    assert.strictEqual(pred.urgency_tier, 'URGENT_SPECIALIST_REVIEW_HOURS');
    assert.ok(pred.calibrated_probabilities.acute_vte_or_pe_probability >= 0.95);
    assert.strictEqual(pred.xai_feature_attributions.length, 6);
    const sum = Math.round(pred.xai_feature_attributions.reduce((s, x) => s + x.importance_weight, 0) * 1000) / 1000;
    assert.strictEqual(sum, 1.0);
    assert.ok(
      pred.vte_clinical_counterfactuals.some((c) => c.intervention === 'same_day_duplex_or_ctpa_diagnostic_confirmation')
    );
  });

  // 2. Emergency 123 & Bleeding Hazard calibration on INR >= 9 and HIT
  await runTest('2. High bleeding hazard probability on INR>=9 and HIT counterfactual triggers heparin cessation', () => {
    const inrCrit = thbSvc.predictThrombosisMlRisk({
      age: 70,
      inr: 10.2,
      current_anticoagulant: 'warfarin'
    });
    assert.strictEqual(inrCrit.emergency_123_triggered, true);
    assert.ok(inrCrit.calibrated_probabilities.major_bleeding_or_anticoag_hazard_probability >= 0.85);
    assert.ok(inrCrit.calibrated_probabilities.emergency_123_escalation_probability >= 0.95);

    const hitPred = thbSvc.predictThrombosisMlRisk({
      age: 59,
      platelets_k_ul: 82,
      recent_heparin_exposure_14d: true,
      current_anticoagulant: 'unfractionated_heparin'
    });
    assert.ok(hitPred.vte_clinical_counterfactuals.some((c) => c.intervention === 'stop_heparin_and_start_non_heparin_anticoagulant'));
  });

  // 3. 25-Cohort Stratified Accuracy & Calibration Benchmark (All 7 Quality Gates)
  await runTest('3. 25-cohort clinical benchmark passes all 7 quality gates (Urgency >=96%, Wells 100%, Emergency123 100%, Safety 100%, AUC >=0.95, ECE <=0.08, Brier <=0.12)', () => {
    const bench = thbSvc.evaluateThrombosisModelAccuracy();
    console.log('   📊 Node Benchmark Metrics:', JSON.stringify(bench.metrics));
    assert.strictEqual(bench.cohort_count, 25);
    assert.strictEqual(bench.benchmark_passed, true, `Failed gates: ${JSON.stringify(bench.quality_gates)}`);
    assert.ok(bench.metrics.urgency_tier_concordance_rate >= 0.96);
    assert.strictEqual(bench.metrics.wells_and_caprini_classification_accuracy, 1.0);
    assert.strictEqual(bench.metrics.emergency_123_recall, 1.0);
    assert.strictEqual(bench.metrics.anticoagulation_safety_alert_recall, 1.0);
    assert.ok(bench.metrics.roc_auc_high_vte >= 0.95);
    assert.ok(bench.metrics.expected_calibration_error_ece <= 0.08);
    assert.ok(bench.metrics.brier_score <= 0.12);
  });

  // 4. Express REST API Integration (/predict-ml & /model-benchmark)
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    await runTest('4. Express POST /predict-ml & GET /model-benchmark pass end-to-end', async () => {
      const predRes = await httpRequest(server, 'POST', '/api/chronic/thrombosis-coagulation/predict-ml', {
        age: 74,
        hip_pelvis_leg_fracture_or_arthroplasty_1m: true,
        entire_leg_swollen: true,
        calf_circumference_diff_cm: 4.5,
        clinical_signs_of_dvt: true,
        pe_most_likely_diagnosis: true,
        heart_rate_bpm: 130,
        spo2_percent: 84,
        systolic_bp: 82,
        severe_chest_pain_or_sudden_dyspnea: true,
        current_anticoagulant: 'none'
      });
      assert.strictEqual(predRes.status, 200);
      assert.strictEqual(predRes.body.prediction.urgency_tier, 'EMERGENCY_123_IMMEDIATE_ER');

      const benchRes = await httpRequest(server, 'GET', '/api/chronic/thrombosis-coagulation/model-benchmark');
      assert.strictEqual(benchRes.status, 200);
      assert.strictEqual(benchRes.body.benchmark.benchmark_passed, true);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  process.exit(failed > 0 ? 1 : 0);
})();
