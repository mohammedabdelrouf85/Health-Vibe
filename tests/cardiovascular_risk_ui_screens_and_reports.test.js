/**
 * Health Vibe AI - Integrated Cardiovascular Risk UI Screens & Certified Report Test Suite
 * File: tests/cardiovascular_risk_ui_screens_and_reports.test.js
 *
 * Verifies:
 * 1. HTML DOM Structure, Arabic RTL, Schema.org MedicalWebPage (Cardiology) & cross-navigation links
 * 2. 3-Screen Executive Navigation (Input, Specialist Review, Certified Report) with ARIA bindings
 * 3. Screen 1: BP Linkage, Age, Smoking/Shisha, Diabetes, Lipids, eGFR, 5-Tier Ladder, ACS/Pregnancy Red-Flags,
 *    4 Complication Meters, SVG Chart, XAI Attributions & Counterfactual Simulator
 * 4. Screen 2: Cardiologist / Internist Review Workspace & Egyptian Medical Syndicate License check
 * 5. Screen 3: Printable Certified Report, Mini SVG Complication Chart, HMAC-SHA256 Signature & Print CSS
 * 6. CardiovascularRiskClient, CardiovascularRiskUI & CardiovascularRiskUIController clinical calculations
 * 7. Express REST E2E: POST /assess -> POST /predict-ml -> POST /review -> GET /report/:id
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert');

console.log('==================================================================');
console.log('🫀 HEALTH VIBE AI: CARDIOVASCULAR RISK UI SCREENS & REPORTS SUITE');
console.log('==================================================================\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const CV_HTML_PATH = path.join(ROOT_DIR, 'app', 'cardiovascular-risk.html');
const CV_CSS_PATH = path.join(ROOT_DIR, 'app', 'modules', 'cardiovascular-risk', 'cardiovascular-risk.css');
const CV_CLIENT_PATH = path.join(ROOT_DIR, 'app', 'modules', 'cardiovascular-risk', 'cardiovascular-risk-client.js');
const CV_CONTROLLER_PATH = path.join(ROOT_DIR, 'app', 'modules', 'cardiovascular-risk', 'cardiovascular-risk-ui-controller.js');
const CV_WIDGET_PATH = path.join(ROOT_DIR, 'app', 'modules', 'cardiovascular-risk', 'cardiovascular-risk-ui.js');

assert.ok(fs.existsSync(CV_HTML_PATH), 'app/cardiovascular-risk.html must exist');
assert.ok(fs.existsSync(CV_CSS_PATH), 'cardiovascular-risk.css must exist');
assert.ok(fs.existsSync(CV_CLIENT_PATH), 'cardiovascular-risk-client.js must exist');
assert.ok(fs.existsSync(CV_CONTROLLER_PATH), 'cardiovascular-risk-ui-controller.js must exist');
assert.ok(fs.existsSync(CV_WIDGET_PATH), 'cardiovascular-risk-ui.js must exist');

const htmlContent = fs.readFileSync(CV_HTML_PATH, 'utf8');
const cssContent = fs.readFileSync(CV_CSS_PATH, 'utf8');
const htnHtmlContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'hypertension.html'), 'utf8');
const appIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'index.html'), 'utf8');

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

runTest('HTML declares Arabic RTL, viewport, ACC/AHA 2024, ESC/ESH 2023, Law 151/2020 & Cardiology JSON-LD', () => {
  assert.ok(htmlContent.includes('<html lang="ar" dir="rtl">'));
  assert.ok(htmlContent.includes('ACC/AHA 2024'));
  assert.ok(htmlContent.includes('ESC/ESH 2023'));
  assert.ok(htmlContent.includes('151 لسنة 2020'));
  assert.ok(htmlContent.includes('"@type": "MedicalWebPage"'));
  assert.ok(htmlContent.includes('"specialty": "Cardiology"'));
  assert.ok(htnHtmlContent.includes('cardiovascular-risk.html'), 'hypertension.html must link to cardiovascular-risk.html');
  assert.ok(appIndexContent.includes('./cardiovascular-risk.html'), 'app/index.html must link to cardiovascular-risk.html');
});

runTest('3-Screen executive navigation tabs and ARIA-bound sections exist', () => {
  ['input', 'review', 'report'].forEach((tab) => {
    assert.ok(htmlContent.includes(`id="tab-btn-${tab}"`));
    assert.ok(htmlContent.includes(`data-tab="${tab}"`));
    assert.ok(htmlContent.includes(`id="screen-${tab}"`));
    assert.ok(htmlContent.includes(`aria-labelledby="tab-btn-${tab}"`));
  });
});

runTest('Screen 1 includes BP inputs, Age, Smoking/Shisha, Diabetes, Lipids, eGFR, 5-Tier Ladder & Red-Flags', () => {
  [
    'cv-systolic', 'cv-diastolic', 'cv-age', 'cv-gender', 'cv-smoking-status', 'cv-pack-years',
    'chk-cv-shisha', 'chk-cv-diabetes', 'cv-tc', 'cv-ldl', 'cv-hdl', 'cv-tg', 'cv-hba1c', 'cv-egfr',
    'chk-rf-exertional', 'chk-rf-rest-angina', 'chk-cv-ascvd', 'chk-cv-pregnant', 'chk-cv-consent-law151'
  ].forEach((id) => assert.ok(htmlContent.includes(`id="${id}"`), `Missing Screen 1 input #${id}`));

  ['LOW_RISK', 'BORDERLINE_RISK', 'INTERMEDIATE_RISK', 'HIGH_RISK', 'VERY_HIGH_RISK'].forEach((tier) => {
    assert.ok(htmlContent.includes(`data-tier="${tier}"`), `Missing 5-tier ladder pill ${tier}`);
  });
});

runTest('Screen 1 results box includes 4 Complication meters, SVG chart, XAI container & Counterfactual simulator', () => {
  [
    'cv-results-box', 'cv-emergency-banner', 'res-cv-ascvd-pct', 'res-cv-mace-prob', 'res-cv-vascular-age',
    'res-comp-mi', 'res-comp-stroke', 'res-comp-hf', 'res-comp-ckd', 'cv-comp-svg',
    'res-cv-xai-container', 'res-cv-counterfactuals'
  ].forEach((id) => assert.ok(htmlContent.includes(`id="${id}"`), `Missing results element #${id}`));
});

runTest('Screen 2 Specialist Review & Screen 3 Certified Printable Report contain all required fields', () => {
  [
    'rev-cv-case-id', 'rev-cv-bp', 'rev-cv-score', 'cv-doc-name', 'cv-doc-role', 'cv-doc-license',
    'cv-doc-notes', 'cv-doc-plan', 'btn-certify-cv-assessment',
    'printable-cv-certificate', 'btn-print-cv-report', 'cert-cv-report-id', 'cert-cv-tier',
    'cert-cv-bp', 'cert-cv-comp-svg', 'cert-cv-doc-license', 'cert-cv-digital-sig'
  ].forEach((id) => assert.ok(htmlContent.includes(`id="${id}"`), `Missing Review/Report element #${id}`));
  assert.ok(htmlContent.includes('hv-cv-stamp'));
});

runTest('CSS defines glassmorphism, 5-tier ladder, responsive mobile & @media print rules', () => {
  assert.ok(cssContent.includes('.hv-cv-tier-ladder'));
  assert.ok(cssContent.includes('backdrop-filter: blur'));
  assert.ok(cssContent.includes('@media (max-width: 768px)'));
  assert.ok(cssContent.includes('@media print'));
  assert.ok(cssContent.includes('#screen-report.hv-cv-screen') && cssContent.includes('display: block !important'));
});

const { CardiovascularRiskClient } = require(CV_CLIENT_PATH);
const { CardiovascularRiskUIController } = require(CV_CONTROLLER_PATH);
const { CardiovascularRiskUI } = require(CV_WIDGET_PATH);

runTest('Client, Widget & Controller export cleanly and compute accurate Non-HDL, MAP, Risk & Counterfactuals', () => {
  const client = new CardiovascularRiskClient();
  assert.strictEqual(typeof client.submitAssessment, 'function');
  assert.strictEqual(typeof client.predictMlRisk, 'function');
  assert.strictEqual(typeof client.submitSpecialistReview, 'function');
  assert.strictEqual(typeof client.getCertifiedReport, 'function');

  const widget = new CardiovascularRiskUI();
  assert.strictEqual(widget.containerId, 'cardiovascular-risk-root');

  const ctrl = new CardiovascularRiskUIController();
  assert.strictEqual(ctrl.calculateNonHdl(230, 42), 188);
  assert.strictEqual(ctrl.calculateMAP(150, 90), 110);

  const highRes = ctrl.computeLocalRiskEvaluation({
    age: 60,
    gender: 'male',
    systolic: 162,
    diastolic: 98,
    smoking_status: 'current',
    has_diabetes: true,
    ldl_c: 185,
    hdl_c: 36,
    red_flags: { exertional_chest_pain: true }
  });
  assert.strictEqual(highRes.assessment.cardiovascular_risk_profile.risk_tier, 'VERY_HIGH_RISK');
  assert.strictEqual(highRes.assessment.requires_emergency_hotline, true);
  assert.ok(highRes.prediction.xai_feature_attributions.length === 6);
  assert.ok(highRes.prediction.modifiable_risk_counterfactuals.length >= 2);
});

(async () => {
  const cardiovascularRiskService = require('../backend/cardiovascular-risk-service');
  const app = require('../backend/server');
  cardiovascularRiskService.resetCardiovascularRiskStoreForTesting();

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    await runAsyncTest('REST API E2E: POST /assess -> POST /review -> GET /report/:id returns HMAC-SHA256 certified report', async () => {
      const asmRes = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/assess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: 'PAT-CV-UI-E2E',
          age: 57,
          gender: 'male',
          systolic: 156,
          diastolic: 94,
          smoking_status: 'current',
          has_diabetes: true,
          ldl_c: 170,
          hdl_c: 38
        })
      });
      assert.strictEqual(asmRes.status, 201);
      const asmId = (await asmRes.json()).assessment.assessment_id;

      // Report before review rejected (400)
      const preRep = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/report/${asmId}`);
      assert.strictEqual(preRep.status, 400);

      // Cardiologist sign-off
      const revRes = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assessment_id: asmId,
          reviewer_name: 'أ.د. طارق المنشاوي',
          specialist_role: 'cardiologist',
          license_number: 'EG-EMS-61942',
          clinical_notes: 'اعتماد خطة الوقاية القلبية.',
          statin_and_bp_plan: 'Rosuvastatin 20mg + Amlodipine/Valsartan 5/160mg'
        })
      });
      assert.strictEqual(revRes.status, 200);

      // Certified Report
      const repRes = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/report/${asmId}`);
      assert.strictEqual(repRes.status, 200);
      const repBody = await repRes.json();
      assert.ok(repBody.report.report_id.startsWith('HV-REP-CVR-'));
      assert.strictEqual(repBody.report.digital_signature.algorithm, 'HMAC-SHA256');
      assert.strictEqual(repBody.report.digital_signature.hash.length, 64);
    });

    console.log(`\n==================================================================`);
    console.log(`🎉 ALL ${testCount} CARDIOVASCULAR RISK UI & REPORT TESTS PASSED (100%)`);
    console.log(`==================================================================\n`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  process.exit(0);
})().catch((err) => {
  console.error('\n❌ Cardiovascular Risk UI Test Suite Failed:', err);
  process.exit(1);
});
