/**
 * Health Vibe AI - Obesity & Metabolic Health UI Screens & Certified Report Test Suite
 * File: tests/obesity_metabolic_ui_screens_and_reports.test.js
 *
 * Verifies:
 * 1. HTML DOM Structure, Arabic RTL, Schema.org MedicalWebPage & cross-navigation links
 * 2. 3-Screen Executive Navigation (Input, Specialist Review, Certified Printable Report) with ARIA bindings
 * 3. Screen 1: Anthropometrics, 6-Stage WHO BMI Ladder, 4-Tier NICE NG246 WHtR Bar,
 *    Metabolic Syndrome (IDF MENA), STOP-BANG, Red-Flags, Law 151/2020 consent, SVG Chart, XAI & Counterfactuals
 * 4. Screen 2: Specialist Review Workspace (5 RBAC roles, Egyptian Syndicate license, PSG referral)
 * 5. Screen 3: Certified Printable Report, Official Stamp, HMAC-SHA256 signature & @media print CSS
 * 6. ObesityMetabolicUI pure calculations & SVG/HTML renderers + ObesityMetabolicClient contract
 * 7. Express REST E2E: POST /assess -> POST /predict-ml -> POST /review -> GET /report/:id -> POST /report/verify (+ tamper detection)
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert');

console.log('==================================================================');
console.log('⚖️  HEALTH VIBE AI: OBESITY & METABOLIC UI SCREENS & REPORTS SUITE');
console.log('==================================================================\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const OBM_HTML_PATH = path.join(ROOT_DIR, 'app', 'obesity-metabolic.html');
const OBM_CSS_PATH = path.join(ROOT_DIR, 'app', 'modules', 'obesity-metabolic', 'obesity-metabolic.css');
const OBM_CLIENT_PATH = path.join(ROOT_DIR, 'app', 'modules', 'obesity-metabolic', 'obesity-metabolic-client.js');
const OBM_UI_PATH = path.join(ROOT_DIR, 'app', 'modules', 'obesity-metabolic', 'obesity-metabolic-ui.js');
const OBM_CONTROLLER_PATH = path.join(ROOT_DIR, 'app', 'modules', 'obesity-metabolic', 'obesity-metabolic-ui-controller.js');

assert.ok(fs.existsSync(OBM_HTML_PATH), 'app/obesity-metabolic.html must exist');
assert.ok(fs.existsSync(OBM_CSS_PATH), 'obesity-metabolic.css must exist');
assert.ok(fs.existsSync(OBM_CLIENT_PATH), 'obesity-metabolic-client.js must exist');
assert.ok(fs.existsSync(OBM_UI_PATH), 'obesity-metabolic-ui.js must exist');
assert.ok(fs.existsSync(OBM_CONTROLLER_PATH), 'obesity-metabolic-ui-controller.js must exist');

const htmlContent = fs.readFileSync(OBM_HTML_PATH, 'utf8');
const cssContent = fs.readFileSync(OBM_CSS_PATH, 'utf8');
const appIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'index.html'), 'utf8');
const rootIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
const cvHtmlContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'cardiovascular-risk.html'), 'utf8');

const { ObesityMetabolicClient } = require(OBM_CLIENT_PATH);
const { ObesityMetabolicUI } = require(OBM_UI_PATH);
const { ObesityMetabolicUIController } = require(OBM_CONTROLLER_PATH);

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
  // 1. Arabic RTL, Standards, Schema.org & Cross-Navigation Links
  runTest('HTML declares Arabic RTL, WHO BMI, NICE NG246 WHtR, IDF MENA, STOP-BANG, Law 151/2020 & nav links', () => {
    assert.ok(htmlContent.includes('<html lang="ar" dir="rtl">'));
    assert.ok(htmlContent.includes('WHO BMI'));
    assert.ok(htmlContent.includes('NICE NG246'));
    assert.ok(htmlContent.includes('IDF MENA'));
    assert.ok(htmlContent.includes('STOP-BANG'));
    assert.ok(htmlContent.includes('151 لسنة 2020'));
    assert.ok(htmlContent.includes('"@type": "MedicalWebPage"'));
    assert.ok(appIndexContent.includes('./obesity-metabolic.html'), 'app/index.html must link to obesity-metabolic.html');
    assert.ok(rootIndexContent.includes('./app/obesity-metabolic.html'), 'index.html must link to app/obesity-metabolic.html');
    assert.ok(cvHtmlContent.includes('obesity-metabolic.html'), 'cardiovascular-risk.html must link to obesity-metabolic.html');
  });

  // 2. 3-Screen Executive Tabs & ARIA Bindings
  runTest('3-Screen executive navigation tabs and ARIA-bound sections exist', () => {
    ['input', 'review', 'report'].forEach((tab) => {
      assert.ok(htmlContent.includes(`id="tab-btn-${tab}"`));
      assert.ok(htmlContent.includes(`data-tab="${tab}"`));
      assert.ok(htmlContent.includes(`id="screen-${tab}"`));
      assert.ok(htmlContent.includes(`aria-labelledby="tab-btn-${tab}"`));
    });
  });

  // 3. Screen 1: All 6 Pillars, WHO 6-Stage BMI Ladder, NICE 4-Tier WHtR Bar & Results Dashboard
  runTest('Screen 1 contains all 6 questionnaire pillar inputs, WHO BMI & NICE WHtR ladders, and ML/XAI results box', () => {
    [
      'obm-patient-id', 'obm-age', 'obm-gender', 'obm-weight', 'obm-height', 'obm-waist', 'obm-neck', 'obm-hip',
      'obm-systolic', 'obm-diastolic', 'obm-fbg', 'obm-hba1c', 'obm-tg', 'obm-hdl',
      'chk-sb-snoring', 'chk-sb-tired', 'chk-sb-apnea', 'chk-sb-bp',
      'chk-obm-masld', 'chk-obm-glp1', 'chk-obm-bariatric', 'chk-obm-pregnant', 'obm-gain-72h', 'obm-loss-30d',
      'chk-obm-consent-law151', 'btn-submit-obm-assessment',
      'obm-results-box', 'obm-safety-banner', 'obm-risk-svg', 'res-obm-mets-breakdown', 'res-obm-xai-container', 'res-obm-counterfactuals'
    ].forEach((id) => assert.ok(htmlContent.includes(`id="${id}"`), `Missing Screen 1 element #${id}`));

    ['UNDERWEIGHT', 'NORMAL', 'OVERWEIGHT', 'OBESITY_CLASS_1', 'OBESITY_CLASS_2', 'OBESITY_CLASS_3'].forEach((cat) => {
      assert.ok(htmlContent.includes(`data-bmi-cat="${cat}"`), `Missing WHO BMI ladder step ${cat}`);
    });
    ['UNDERWEIGHT_CAUTION', 'HEALTHY_CENTRAL_ADIPOSITY', 'INCREASED_CENTRAL_ADIPOSITY', 'HIGH_CARDIOMETABOLIC_RISK'].forEach((tier) => {
      assert.ok(htmlContent.includes(`data-whtr-tier="${tier}"`), `Missing NICE WHtR ladder step ${tier}`);
    });
  });

  // 4. Screen 2 Specialist Review & Screen 3 Certified Report + Print CSS
  runTest('Screen 2 Specialist Review, Screen 3 Certified Report & CSS (@media print + glassmorphism) are complete', () => {
    [
      'rev-obm-case-id', 'rev-obm-bmi-whtr', 'rev-obm-mets-osa', 'obm-doc-name', 'obm-doc-role', 'obm-doc-license',
      'obm-doc-decision', 'chk-obm-psg-referral', 'obm-doc-notes', 'obm-doc-plan', 'btn-certify-obm-assessment',
      'printable-obm-certificate', 'btn-print-obm-report', 'btn-verify-obm-signature',
      'cert-obm-report-id', 'cert-obm-tier', 'cert-obm-bmi', 'cert-obm-whtr', 'cert-obm-mets-osa',
      'cert-obm-risk-svg', 'cert-obm-doc-license', 'cert-obm-digital-sig'
    ].forEach((id) => assert.ok(htmlContent.includes(`id="${id}"`), `Missing Review/Report element #${id}`));

    assert.ok(htmlContent.includes('hv-obm-stamp'));
    assert.ok(cssContent.includes('.hv-obm-bmi-ladder'));
    assert.ok(cssContent.includes('.hv-obm-whtr-ladder'));
    assert.ok(cssContent.includes('backdrop-filter: blur'));
    assert.ok(cssContent.includes('@media print'));
  });

  // 5. Pure ObesityMetabolicUI Calculations, SVG Renderer & Client/Controller Exports
  runTest('ObesityMetabolicUI computes live BMI, WHtR, MetS, STOP-BANG and renders SVG/XAI/Counterfactual HTML', () => {
    const preview = ObesityMetabolicUI.computeLivePreview({
      age: 54,
      gender: 'male',
      weight_kg: 112,
      height_cm: 174,
      waist_cm: 114,
      neck_cm: 45,
      systolic: 146,
      diastolic: 92,
      fasting_glucose: 122,
      triglycerides: 210,
      hdl_c: 35,
      snoring_loudly: true,
      daytime_tiredness: true,
      observed_apnea: true,
      high_blood_pressure: true
    });
    assert.strictEqual(preview.bmi, 37.0);
    assert.strictEqual(preview.bmiCategory, 'OBESITY_CLASS_2');
    assert.strictEqual(preview.whtr, 0.66);
    assert.strictEqual(preview.whtrTier, 'HIGH_CARDIOMETABOLIC_RISK');
    assert.strictEqual(preview.metsCount, 5);
    assert.strictEqual(preview.hasMetabolicSyndrome, true);
    assert.strictEqual(preview.stopBangTotal, 8);
    assert.strictEqual(preview.osaTier, 'HIGH_RISK');

    const svg = ObesityMetabolicUI.renderMetabolicRiskSvg({
      metabolic_syndrome_probability: 0.96,
      moderate_to_severe_osa_probability: 0.94,
      five_year_cardiometabolic_progression_probability: 0.88,
      overall_calibrated_risk_probability: 0.93
    });
    assert.ok(svg.includes('<svg') && svg.includes('96%') && svg.includes('94%'));

    const client = new ObesityMetabolicClient();
    assert.strictEqual(client.baseUrl, '/api/chronic/obesity-metabolic');
    assert.strictEqual(typeof client.getCertifiedReport, 'function');
    assert.strictEqual(typeof client.verifyCertifiedReport, 'function');

    const controller = new ObesityMetabolicUIController({ client, ui: ObesityMetabolicUI });
    assert.strictEqual(typeof controller.handleEvaluateAssessment, 'function');
    assert.strictEqual(typeof controller.handleSpecialistCertification, 'function');
  });

  // 6. Express REST E2E: Assess -> Predict ML -> Review -> Certified Report -> Verify (+ Tamper Detection)
  const app = require('../backend/server');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    await runAsyncTest('Express E2E: POST /assess -> POST /predict-ml -> POST /review -> GET /report/:id -> POST /report/verify + tamper guard', async () => {
      const assessRes = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/assess', {
        patient_id: 'PAT-OBM-UI-E2E',
        age: 52,
        gender: 'male',
        weight_kg: 109,
        height_cm: 175,
        waist_cm: 113,
        neck_cm: 44,
        systolic: 145,
        diastolic: 90,
        fasting_glucose: 120,
        triglycerides: 205,
        hdl_c: 36,
        snoring_loudly: true,
        daytime_tiredness: true,
        observed_apnea: true
      });
      assert.strictEqual(assessRes.status, 201);
      const asmId = assessRes.body.assessment.assessment_id;

      // Attempting report before specialist review must fail with 400
      const preReviewRpt = await httpRequest(port, 'GET', `/api/chronic/obesity-metabolic/report/${asmId}`);
      assert.strictEqual(preReviewRpt.status, 400);
      assert.strictEqual(preReviewRpt.body.error, 'REPORT_REQUIRES_SPECIALIST_REVIEW');

      // Predict ML
      const mlRes = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/predict-ml', {
        age: 52,
        gender: 'male',
        weight_kg: 109,
        height_cm: 175,
        waist_cm: 113,
        neck_cm: 44,
        systolic: 145,
        diastolic: 90,
        fasting_glucose: 120,
        triglycerides: 205,
        hdl_c: 36,
        snoring_loudly: true,
        daytime_tiredness: true,
        observed_apnea: true
      });
      assert.strictEqual(mlRes.status, 200);
      assert.strictEqual(mlRes.body.prediction.xai_feature_attributions.length, 6);

      // Submit Specialist Review
      const revRes = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/review', {
        assessment_id: asmId,
        reviewer_name: 'أ.د. شريف المنياوي',
        specialist_role: 'obesity_medicine_physician',
        license_number: 'EG-OBM-64920',
        clinical_notes: 'تأكيد متلازمة الأيض وخطر انقطاع النفس النومي.',
        metabolic_care_plan: 'خطة خفض وزن 10% + دراسة نوم Polysomnography.',
        sleep_study_referral_ordered: true
      });
      assert.strictEqual(revRes.status, 200);

      // Issue Certified Report
      const rptRes = await httpRequest(port, 'GET', `/api/chronic/obesity-metabolic/report/${asmId}`);
      assert.strictEqual(rptRes.status, 200);
      const report = rptRes.body.report;
      assert.ok(report.report_id.startsWith('HV-OBM-RPT-'));
      assert.strictEqual(report.digital_signature.algorithm, 'HMAC-SHA256');
      assert.strictEqual(report.digital_signature.hash.length, 64);
      assert.strictEqual(report.digital_signature.metabolic_profile_integrity_hash.length, 64);

      // Verify genuine report -> 200 valid
      const verifyOk = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/report/verify', { report });
      assert.strictEqual(verifyOk.status, 200);
      assert.strictEqual(verifyOk.body.verification.valid, true);
      assert.strictEqual(verifyOk.body.verification.reason, 'VERIFIED');

      // Verify tampered BMI in report -> 400 ERR_METABOLIC_PROFILE_TAMPERED
      const tampered = JSON.parse(JSON.stringify(report));
      tampered.metabolic_profile_snapshot.bmi = 22.0;
      const verifyBad = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/report/verify', { report: tampered });
      assert.strictEqual(verifyBad.status, 400);
      assert.strictEqual(verifyBad.body.verification.valid, false);
      assert.strictEqual(verifyBad.body.verification.reason, 'ERR_METABOLIC_PROFILE_TAMPERED');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log('\n==================================================================');
  console.log(`🎉 ALL ${testCount} OBESITY & METABOLIC UI & CERTIFIED REPORT TESTS PASSED!`);
  console.log('==================================================================\n');
  process.exit(0);
})();
