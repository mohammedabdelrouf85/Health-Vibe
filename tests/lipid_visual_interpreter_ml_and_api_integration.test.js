/**
 * Automated Verification Test Suite:
 * Simplified Visual Lipid Interpreter — Phase 2 (ML Model, XAI, Counterfactuals, 25-Cohort Accuracy Benchmark & REST API)
 * File: tests/lipid_visual_interpreter_ml_and_api_integration.test.js
 */

const assert = require('assert');
const http = require('http');

const app = require('../backend/server');
const lipidDyslipidemiaService = require('../backend/lipid-dyslipidemia-service');
const visualService = require('../backend/lipid-visual-interpreter-service');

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
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload)
            }
          : {}
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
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
  console.log('\n=== Visual Lipid Interpreter (Phase 2 - ML & Calibration Benchmark) ===\n');

  lipidDyslipidemiaService.resetLipidStoreForTesting();
  visualService.resetVisualInterpreterStoreForTesting();

  // 1. Calibrated probabilities, 6 normalized XAI attributions & visual zone counterfactuals
  await runTest('1. Predicts calibrated probabilities, 6 normalized XAI weights (sum=1.0) & visual zone counterfactuals', () => {
    const pred = visualService.predictVisualTreatmentDecisionMl({
      age: 58,
      gender: 'male',
      total_cholesterol: 256,
      ldl_c: 172,
      hdl_c: 38,
      triglycerides: 220,
      systolic: 146,
      has_diabetes: true,
      smoking_or_shisha_active: true
    });
    assert.strictEqual(pred.model_version, visualService.VISUAL_INTERPRETER_ML_VERSION);
    assert.strictEqual(pred.overall_visual_summary.color_zone, 'RED');
    assert.strictEqual(pred.recommended_pathway, 'PHARMACOTHERAPY_STRONGLY_INDICATED');
    assert.ok(pred.calibrated_probabilities.pharmacotherapy_benefit_probability >= 0.9);
    assert.ok(pred.calibrated_probabilities.lifestyle_sufficiency_probability <= 0.1);

    assert.strictEqual(pred.xai_feature_attributions.length, 6);
    const weightSum = Math.round(
      pred.xai_feature_attributions.reduce((s, x) => s + x.importance_weight, 0) * 1000
    ) / 1000;
    assert.strictEqual(weightSum, 1.0);
    for (let i = 1; i < pred.xai_feature_attributions.length; i++) {
      assert.ok(
        pred.xai_feature_attributions[i - 1].importance_weight >= pred.xai_feature_attributions[i].importance_weight
      );
    }

    const comboCf = pred.visual_zone_counterfactuals.find((c) => c.intervention === 'statin_plus_ezetimibe_65pct_drop');
    assert.ok(comboCf, 'Expected statin+ezetimibe counterfactual when high-intensity statin alone still exceeds LDL target');
    assert.ok(
      ['GREEN', 'YELLOW'].includes(comboCf.projected_color_zone),
      `Expected dramatic color-zone improvement from RED to GREEN/YELLOW, got ${comboCf.projected_color_zone}`
    );
    assert.ok(comboCf.projected_ldl_mg_dl <= 65);
  });

  // 2. Pregnancy & Organ Hold Safety Gating suppresses standard statin probability & routes safely
  await runTest('2. Pregnancy Category X and Organ Safety Hold suppress standard pharmacotherapy probability', () => {
    const preg = visualService.predictVisualTreatmentDecisionMl({
      age: 30,
      gender: 'female',
      total_cholesterol: 292,
      ldl_c: 204,
      hdl_c: 56,
      triglycerides: 145,
      is_pregnant_or_breastfeeding: true
    });
    assert.strictEqual(preg.recommended_pathway, 'NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY');
    assert.ok(preg.calibrated_probabilities.pharmacotherapy_benefit_probability <= 0.1);
    assert.strictEqual(preg.visual_zone_counterfactuals[0].intervention, 'pregnancy_safe_nutrition_monitoring');

    const hold = visualService.predictVisualTreatmentDecisionMl({
      age: 57,
      gender: 'male',
      total_cholesterol: 262,
      ldl_c: 176,
      hdl_c: 42,
      triglycerides: 185,
      active_liver_disease_or_high_alt: true
    });
    assert.strictEqual(hold.recommended_pathway, 'URGENT_PHYSICIAN_SAFETY_INTERVENTION');
    assert.ok(hold.calibrated_probabilities.urgent_safety_escalation_probability >= 0.8);
    assert.ok(hold.calibrated_probabilities.pharmacotherapy_benefit_probability <= 0.1);
  });

  // 3. 25-Cohort Stratified Accuracy & Calibration Benchmark (All 7 Quality Gates)
  await runTest('3. 25-cohort clinical benchmark passes all 7 quality gates (Zone 100%, Pathway >=96%, Recall 100%, AUC >=0.95, ECE <=0.08, Brier <=0.12)', () => {
    const bench = visualService.evaluateVisualInterpreterAccuracy();
    console.log('   📊 Node Benchmark Metrics:', JSON.stringify(bench.metrics));
    assert.strictEqual(bench.cohort_count, 25);
    assert.strictEqual(bench.benchmark_passed, true, `Failed gates: ${JSON.stringify(bench.quality_gates)}`);
    assert.strictEqual(bench.metrics.overall_color_zone_accuracy, 1.0);
    assert.ok(bench.metrics.treatment_pathway_concordance_rate >= 0.96);
    assert.strictEqual(bench.metrics.safety_and_lab_quality_flag_recall, 1.0);
    assert.strictEqual(bench.metrics.urgent_pancreatitis_and_pregnancy_recall, 1.0);
    assert.ok(bench.metrics.roc_auc_pharmacotherapy >= 0.95);
    assert.ok(bench.metrics.expected_calibration_error_ece <= 0.08);
    assert.ok(bench.metrics.brier_score <= 0.12);
  });

  // 4. Express REST API Integration (/predict-ml with auto-linkage + /model-benchmark)
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    await runTest('4. Express POST /predict-ml (auto-linked) & GET /model-benchmark return valid calibrated responses', async () => {
      const base = lipidDyslipidemiaService.evaluateLipidAssessment({
        patient_id: 'PAT-LVI-ML-LINK',
        age: 60,
        gender: 'male',
        total_cholesterol: 248,
        ldl_c: 165,
        hdl_c: 40,
        triglycerides: 215,
        systolic: 142,
        has_diabetes: true,
        established_ascvd: false,
        is_pregnant_or_breastfeeding: false,
        on_statin_therapy: false
      });

      const predRes = await httpRequest(server, 'POST', '/api/chronic/lipid-interpreter/predict-ml', {
        patient_id: 'PAT-LVI-ML-LINK',
        lipid_assessment_id: base.assessment_id
      });
      assert.strictEqual(predRes.status, 200);
      assert.strictEqual(predRes.body.success, true);
      assert.strictEqual(predRes.body.prediction.linkage_source, 'lipid_module_linked_assessment');
      assert.strictEqual(predRes.body.prediction.recommended_pathway, 'PHARMACOTHERAPY_STRONGLY_INDICATED');

      const benchRes = await httpRequest(server, 'GET', '/api/chronic/lipid-interpreter/model-benchmark');
      assert.strictEqual(benchRes.status, 200);
      assert.strictEqual(benchRes.body.success, true);
      assert.strictEqual(benchRes.body.benchmark.benchmark_passed, true);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  process.exit(failed > 0 ? 1 : 0);
})();
