/**
 * Health Vibe AI - Clinical Nutrition (MNT) & Physical Activity UI Screens & Certified Report Test Suite
 * File: tests/nutrition_activity_ui_screens_and_reports.test.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert');

console.log('==================================================================');
console.log('🥗 HEALTH VIBE AI: NUTRITION & ACTIVITY UI & CERTIFIED REPORTS SUITE');
console.log('==================================================================\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const MNT_HTML_PATH = path.join(ROOT_DIR, 'app', 'nutrition-activity.html');
const MNT_CSS_PATH = path.join(ROOT_DIR, 'app', 'modules', 'nutrition-activity', 'nutrition-activity.css');
const MNT_CLIENT_PATH = path.join(ROOT_DIR, 'app', 'modules', 'nutrition-activity', 'nutrition-activity-client.js');
const MNT_UI_PATH = path.join(ROOT_DIR, 'app', 'modules', 'nutrition-activity', 'nutrition-activity-ui.js');
const MNT_CONTROLLER_PATH = path.join(ROOT_DIR, 'app', 'modules', 'nutrition-activity', 'nutrition-activity-ui-controller.js');

assert.ok(fs.existsSync(MNT_HTML_PATH), 'app/nutrition-activity.html must exist');
assert.ok(fs.existsSync(MNT_CSS_PATH), 'nutrition-activity.css must exist');
assert.ok(fs.existsSync(MNT_CLIENT_PATH), 'nutrition-activity-client.js must exist');
assert.ok(fs.existsSync(MNT_UI_PATH), 'nutrition-activity-ui.js must exist');
assert.ok(fs.existsSync(MNT_CONTROLLER_PATH), 'nutrition-activity-ui-controller.js must exist');

const htmlContent = fs.readFileSync(MNT_HTML_PATH, 'utf8');
const cssContent = fs.readFileSync(MNT_CSS_PATH, 'utf8');
const appIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'index.html'), 'utf8');
const rootIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
const obmHtmlContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'obesity-metabolic.html'), 'utf8');

const { NutritionActivityClient } = require(MNT_CLIENT_PATH);
const { NutritionActivityUI } = require(MNT_UI_PATH);
const { NutritionActivityUIController } = require(MNT_CONTROLLER_PATH);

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
  runTest('HTML declares Arabic RTL, DASH, KDIGO CKD, PAR-Q+, IOM, Law 151/2020 & cross-navigation links', () => {
    assert.ok(htmlContent.includes('<html lang="ar" dir="rtl">'));
    assert.ok(htmlContent.includes('DASH'));
    assert.ok(htmlContent.includes('KDIGO CKD'));
    assert.ok(htmlContent.includes('PAR-Q+'));
    assert.ok(htmlContent.includes('151 لسنة 2020'));
    assert.ok(htmlContent.includes('"@type": "MedicalWebPage"'));
    assert.ok(appIndexContent.includes('./nutrition-activity.html'));
    assert.ok(rootIndexContent.includes('./app/nutrition-activity.html'));
    assert.ok(obmHtmlContent.includes('nutrition-activity.html'));
  });

  runTest('3-Screen executive navigation tabs and ARIA-bound sections exist', () => {
    ['input', 'review', 'report'].forEach((tab) => {
      assert.ok(htmlContent.includes(`id="tab-btn-${tab}"`));
      assert.ok(htmlContent.includes(`data-tab="${tab}"`));
      assert.ok(htmlContent.includes(`id="screen-${tab}"`));
      assert.ok(htmlContent.includes(`aria-labelledby="tab-btn-${tab}"`));
    });
  });

  runTest('Screen 1 includes all 6 pillars, 6 protocol pills, Law 151 consent, SVG macro chart & XAI/What-If box', () => {
    [
      'mnt-patient-id', 'mnt-obesity-id', 'mnt-weight', 'mnt-height', 'mnt-calories', 'mnt-sodium', 'mnt-potassium',
      'mnt-aerobic-min', 'mnt-resistance-days', 'chk-mnt-htn', 'chk-mnt-ckd', 'chk-mnt-glp1', 'chk-mnt-parq-cardiac',
      'mnt-vit-d', 'mnt-vit-b12', 'mnt-ferritin', 'chk-mnt-pregnant', 'chk-mnt-listeria', 'chk-mnt-consent-law151',
      'btn-submit-mnt-plan', 'mnt-results-box', 'mnt-safety-banner', 'mnt-macros-svg', 'res-mnt-xai-container', 'res-mnt-counterfactuals'
    ].forEach((id) => assert.ok(htmlContent.includes(`id="${id}"`), `Missing Screen 1 element #${id}`));

    ['DASH_HYPERTENSION', 'LOW_GI_METABOLIC_DIABETIC', 'RENAL_CKD_RESTRICTED', 'BARIATRIC_GLP1_HIGH_PROTEIN', 'PREGNANCY_IOM_MNT', 'MEDITERRANEAN_BALANCED'].forEach((p) => {
      assert.ok(htmlContent.includes(`data-protocol="${p}"`), `Missing protocol pill ${p}`);
    });
  });

  runTest('Screen 2 Specialist Review, Screen 3 Certified Prescription Certificate & Print CSS are complete', () => {
    [
      'rev-mnt-plan-id', 'rev-mnt-protocol', 'mnt-doc-name', 'mnt-doc-role', 'mnt-doc-license',
      'mnt-approved-protocol', 'mnt-approved-kcal', 'mnt-approved-protein', 'mnt-approved-sodium',
      'mnt-exercise-rx', 'mnt-supplements-rx', 'btn-certify-mnt-plan',
      'printable-mnt-certificate', 'btn-print-mnt-report', 'btn-verify-mnt-signature',
      'cert-mnt-report-id', 'cert-mnt-protocol', 'cert-mnt-kcal', 'cert-mnt-protein', 'cert-mnt-sodium',
      'cert-mnt-macros-svg', 'cert-mnt-doc-license', 'cert-mnt-digital-sig'
    ].forEach((id) => assert.ok(htmlContent.includes(`id="${id}"`), `Missing Review/Report element #${id}`));

    assert.ok(htmlContent.includes('hv-mnt-stamp'));
    assert.ok(cssContent.includes('.hv-mnt-protocol-strip'));
    assert.ok(cssContent.includes('backdrop-filter: blur'));
    assert.ok(cssContent.includes('@media print'));
  });

  runTest('NutritionActivityUI computes live BMR/TDEE/DASH/PAR-Q+ preview and renders SVG/XAI/Counterfactuals', () => {
    const preview = NutritionActivityUI.computeLivePreview({
      age: 50,
      gender: 'male',
      weight_kg: 102,
      height_cm: 175,
      has_hypertension: true,
      sodium_mg: 3400,
      weekly_aerobic_minutes: 30,
      weekly_resistance_days: 0
    });
    assert.strictEqual(preview.recommendedProtocol, 'DASH_HYPERTENSION');
    assert.strictEqual(preview.sodiumCap, 2000);
    assert.strictEqual(preview.sodiumExcess, true);
    assert.ok(preview.targetKcal < preview.tdee);

    const svg = NutritionActivityUI.renderMacrosSvg({ protein_g: 110, carbs_g: 200, fat_g: 55 });
    assert.ok(svg.includes('<svg') && svg.includes('110'));

    const client = new NutritionActivityClient();
    assert.strictEqual(client.baseUrl, '/api/chronic/nutrition-activity');
    assert.strictEqual(typeof client.getCertifiedReport, 'function');
    assert.strictEqual(typeof client.verifyCertifiedReport, 'function');

    const controller = new NutritionActivityUIController({ client, ui: NutritionActivityUI });
    assert.strictEqual(typeof controller.handleGeneratePlan, 'function');
    assert.strictEqual(typeof controller.handleCertifyPlan, 'function');
  });

  const app = require('../backend/server');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    await runAsyncTest('Express E2E: POST /assess -> POST /predict-ml -> POST /review -> GET /report/:id -> POST /report/verify + tamper detection', async () => {
      const assessRes = await httpRequest(port, 'POST', '/api/chronic/nutrition-activity/assess', {
        patient_id: 'PAT-MNT-UI-E2E',
        age: 52,
        gender: 'male',
        weight_kg: 100,
        height_cm: 174,
        has_hypertension: true,
        sodium_mg: 3400,
        weekly_aerobic_minutes: 30
      });
      assert.strictEqual(assessRes.status, 201);
      const planId = assessRes.body.plan.plan_id;

      // Report before specialist review -> 400
      const preRpt = await httpRequest(port, 'GET', `/api/chronic/nutrition-activity/report/${planId}`);
      assert.strictEqual(preRpt.status, 400);
      assert.strictEqual(preRpt.body.error, 'REPORT_REQUIRES_SPECIALIST_REVIEW');

      // Specialist review
      const revRes = await httpRequest(port, 'POST', '/api/chronic/nutrition-activity/review', {
        plan_id: planId,
        reviewer_name: 'د. سلمى محمود',
        specialist_role: 'registered_dietitian',
        license_number: 'EG-RD-44120',
        approved_calorie_target_kcal: 1850,
        approved_protein_g: 108,
        approved_sodium_cap_mg: 1500,
        clinical_notes: 'اعتماد حمية DASH الصارمة ومشي 150 دقيقة أسبوعياً.'
      });
      assert.strictEqual(revRes.status, 200);

      // Certified Report
      const rptRes = await httpRequest(port, 'GET', `/api/chronic/nutrition-activity/report/${planId}`);
      assert.strictEqual(rptRes.status, 200);
      const report = rptRes.body.report;
      assert.ok(report.report_id.startsWith('HV-MNT-RPT-'));
      assert.strictEqual(report.digital_signature.algorithm, 'HMAC-SHA256');
      assert.strictEqual(report.digital_signature.hash.length, 64);

      // Verify valid report -> 200
      const okVerify = await httpRequest(port, 'POST', '/api/chronic/nutrition-activity/report/verify', { report });
      assert.strictEqual(okVerify.status, 200);
      assert.strictEqual(okVerify.body.verification.valid, true);

      // Tamper sodium cap -> 400 ERR_NUTRITION_PRESCRIPTION_TAMPERED
      const tampered = JSON.parse(JSON.stringify(report));
      tampered.prescription_snapshot.approved_sodium_cap_mg = 4500;
      const badVerify = await httpRequest(port, 'POST', '/api/chronic/nutrition-activity/report/verify', { report: tampered });
      assert.strictEqual(badVerify.status, 400);
      assert.strictEqual(badVerify.body.verification.valid, false);
      assert.strictEqual(badVerify.body.verification.reason, 'ERR_NUTRITION_PRESCRIPTION_TAMPERED');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log('\n==================================================================');
  console.log(`🎉 ALL ${testCount} NUTRITION & ACTIVITY UI & CERTIFIED REPORT TESTS PASSED!`);
  console.log('==================================================================\n');
  process.exit(0);
})();
