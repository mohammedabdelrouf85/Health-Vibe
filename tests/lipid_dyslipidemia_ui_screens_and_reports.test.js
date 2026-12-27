/**
 * Health Vibe AI - Lipid / Dyslipidemia UI Screens & Certified Report Test Suite
 * File: tests/lipid_dyslipidemia_ui_screens_and_reports.test.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert');

console.log('==================================================================');
console.log('🧬 HEALTH VIBE AI: LIPID & DYSLIPIDEMIA UI & CERTIFIED REPORTS SUITE');
console.log('==================================================================\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const LIP_HTML_PATH = path.join(ROOT_DIR, 'app', 'lipid-dyslipidemia.html');
const LIP_CSS_PATH = path.join(ROOT_DIR, 'app', 'modules', 'lipid-dyslipidemia', 'lipid-dyslipidemia.css');
const LIP_CLIENT_PATH = path.join(ROOT_DIR, 'app', 'modules', 'lipid-dyslipidemia', 'lipid-dyslipidemia-client.js');
const LIP_UI_PATH = path.join(ROOT_DIR, 'app', 'modules', 'lipid-dyslipidemia', 'lipid-dyslipidemia-ui.js');
const LIP_CONTROLLER_PATH = path.join(ROOT_DIR, 'app', 'modules', 'lipid-dyslipidemia', 'lipid-dyslipidemia-ui-controller.js');

assert.ok(fs.existsSync(LIP_HTML_PATH), 'app/lipid-dyslipidemia.html must exist');
assert.ok(fs.existsSync(LIP_CSS_PATH), 'lipid-dyslipidemia.css must exist');
assert.ok(fs.existsSync(LIP_CLIENT_PATH), 'lipid-dyslipidemia-client.js must exist');
assert.ok(fs.existsSync(LIP_UI_PATH), 'lipid-dyslipidemia-ui.js must exist');
assert.ok(fs.existsSync(LIP_CONTROLLER_PATH), 'lipid-dyslipidemia-ui-controller.js must exist');

const htmlContent = fs.readFileSync(LIP_HTML_PATH, 'utf8');
const cssContent = fs.readFileSync(LIP_CSS_PATH, 'utf8');
const appIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'index.html'), 'utf8');
const rootIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
const cvHtmlContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'cardiovascular-risk.html'), 'utf8');

const { LipidDyslipidemiaClient } = require(LIP_CLIENT_PATH);
const { LipidDyslipidemiaUI } = require(LIP_UI_PATH);
const { LipidDyslipidemiaUIController } = require(LIP_CONTROLLER_PATH);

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
  runTest('HTML declares Arabic RTL, ACC/AHA 2024, ESC/EAS, DLCN FH, Law 151/2020 & cross-navigation links', () => {
    assert.ok(htmlContent.includes('<html lang="ar" dir="rtl">'));
    assert.ok(htmlContent.includes('ACC/AHA 2024'));
    assert.ok(htmlContent.includes('ESC/EAS'));
    assert.ok(htmlContent.includes('DLCN FH'));
    assert.ok(htmlContent.includes('151 لسنة 2020'));
    assert.ok(htmlContent.includes('"@type": "MedicalWebPage"'));
    assert.ok(appIndexContent.includes('./lipid-dyslipidemia.html'));
    assert.ok(rootIndexContent.includes('./app/lipid-dyslipidemia.html'));
    assert.ok(cvHtmlContent.includes('lipid-dyslipidemia.html'));
  });

  runTest('3-Screen executive navigation tabs and ARIA-bound sections exist', () => {
    ['input', 'review', 'report'].forEach((tab) => {
      assert.ok(htmlContent.includes(`id="tab-btn-${tab}"`));
      assert.ok(htmlContent.includes(`data-tab="${tab}"`));
      assert.ok(htmlContent.includes(`id="screen-${tab}"`));
      assert.ok(htmlContent.includes(`aria-labelledby="tab-btn-${tab}"`));
    });
  });

  runTest('Screen 1 includes all 6 pillars, 4-Tier ASCVD Ladder, Law 151 consent, SVG Lipid chart & XAI/What-If box', () => {
    [
      'lip-patient-id', 'lip-tc', 'lip-ldl', 'lip-hdl', 'lip-tg', 'lip-apob', 'lip-lpa', 'lip-cac',
      'lip-sbp', 'lip-dbp', 'lip-smoking', 'chk-lip-shisha', 'chk-lip-diabetes',
      'chk-lip-fam-cad', 'chk-lip-xanthoma', 'chk-lip-arcus', 'lip-alt', 'lip-ck', 'lip-tsh',
      'chk-lip-ascvd', 'chk-lip-pregnant', 'chk-lip-pancreatitis-pain', 'chk-lip-consent-law151',
      'btn-submit-lip-assessment', 'lip-results-box', 'lip-safety-banner', 'lip-panel-svg', 'res-lip-xai-container', 'res-lip-counterfactuals'
    ].forEach((id) => assert.ok(htmlContent.includes(`id="${id}"`), `Missing Screen 1 element #${id}`));

    ['LOW_RISK', 'BORDERLINE_RISK', 'INTERMEDIATE_RISK', 'HIGH_RISK'].forEach((cat) => {
      assert.ok(htmlContent.includes(`data-ascvd-cat="${cat}"`), `Missing ASCVD ladder step ${cat}`);
    });
  });

  runTest('Screen 2 Specialist Review, Screen 3 Certified Lipid Certificate & Print CSS are complete', () => {
    [
      'rev-lip-case-id', 'rev-lip-panel', 'rev-lip-ascvd', 'lip-doc-name', 'lip-doc-role', 'lip-doc-license',
      'lip-approved-ldl', 'lip-approved-therapy', 'lip-retest-weeks', 'lip-doc-notes', 'btn-certify-lip-assessment',
      'printable-lip-certificate', 'btn-print-lip-report', 'btn-verify-lip-signature',
      'cert-lip-report-id', 'cert-lip-tc-ldl', 'cert-lip-hdl-tg', 'cert-lip-ascvd', 'cert-lip-target',
      'cert-lip-panel-svg', 'cert-lip-doc-license', 'cert-lip-digital-sig'
    ].forEach((id) => assert.ok(htmlContent.includes(`id="${id}"`), `Missing Review/Report element #${id}`));

    assert.ok(htmlContent.includes('hv-lip-stamp'));
    assert.ok(cssContent.includes('.hv-lip-ascvd-ladder'));
    assert.ok(cssContent.includes('backdrop-filter: blur'));
    assert.ok(cssContent.includes('@media print'));
  });

  runTest('LipidDyslipidemiaUI computes live Friedewald LDL, Non-HDL, AIP, DLCN FH & renders SVG/XAI/Counterfactuals', () => {
    const preview = LipidDyslipidemiaUI.computeLivePreview({
      age: 56,
      gender: 'male',
      total_cholesterol: 265,
      hdl_c: 38,
      triglycerides: 200,
      systolic: 146,
      smoking_status: 'current',
      tendon_xanthomas: true
    });
    assert.strictEqual(preview.ldl, 187);
    assert.strictEqual(preview.nonHdl, 227);
    assert.ok(preview.aip > 0.21);
    assert.ok(preview.dlcnPoints >= 7);
    assert.strictEqual(preview.ascvdCategory, 'HIGH_RISK');

    const svg = LipidDyslipidemiaUI.renderLipidPanelSvg({ total_cholesterol: 265, ldl_c: 187, non_hdl_c: 227, triglycerides: 200 }, 70);
    assert.ok(svg.includes('<svg') && svg.includes('187') && svg.includes('&lt;70'));

    const client = new LipidDyslipidemiaClient();
    assert.strictEqual(client.baseUrl, '/api/chronic/lipid-dyslipidemia');
    assert.strictEqual(typeof client.getCertifiedReport, 'function');
    assert.strictEqual(typeof client.verifyCertifiedReport, 'function');

    const controller = new LipidDyslipidemiaUIController({ client, ui: LipidDyslipidemiaUI });
    assert.strictEqual(typeof controller.handleEvaluateAssessment, 'function');
    assert.strictEqual(typeof controller.handleSpecialistCertification, 'function');
  });

  const app = require('../backend/server');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    await runAsyncTest('Express E2E: POST /assess -> POST /review -> GET /report/:id -> POST /report/verify + tamper detection', async () => {
      const assessRes = await httpRequest(port, 'POST', '/api/chronic/lipid-dyslipidemia/assess', {
        patient_id: 'PAT-LIP-UI-E2E',
        age: 57,
        gender: 'male',
        total_cholesterol: 272,
        ldl_c: 190,
        hdl_c: 38,
        triglycerides: 220,
        systolic: 146,
        diastolic: 90,
        smoking_status: 'current'
      });
      assert.strictEqual(assessRes.status, 201);
      const asmId = assessRes.body.assessment.assessment_id;

      // Report before specialist review -> 400
      const preRpt = await httpRequest(port, 'GET', `/api/chronic/lipid-dyslipidemia/report/${asmId}`);
      assert.strictEqual(preRpt.status, 400);
      assert.strictEqual(preRpt.body.error, 'REPORT_REQUIRES_SPECIALIST_REVIEW');

      // Specialist review
      const revRes = await httpRequest(port, 'POST', '/api/chronic/lipid-dyslipidemia/review', {
        assessment_id: asmId,
        reviewer_name: 'أ.د. تامر عبد السلام',
        specialist_role: 'cardiologist',
        license_number: 'EG-CARD-71204',
        approved_ldl_target_mg_dl: 70,
        approved_lipid_therapy_plan: 'HIGH_INTENSITY_STATIN_INDICATED',
        retest_interval_weeks: 8
      });
      assert.strictEqual(revRes.status, 200);

      // Certified Report
      const rptRes = await httpRequest(port, 'GET', `/api/chronic/lipid-dyslipidemia/report/${asmId}`);
      assert.strictEqual(rptRes.status, 200);
      const report = rptRes.body.report;
      assert.ok(report.report_id.startsWith('HV-LIP-RPT-'));
      assert.strictEqual(report.digital_signature.algorithm, 'HMAC-SHA256');
      assert.strictEqual(report.digital_signature.hash.length, 64);

      // Verify valid report -> 200
      const okVerify = await httpRequest(port, 'POST', '/api/chronic/lipid-dyslipidemia/report/verify', { report });
      assert.strictEqual(okVerify.status, 200);
      assert.strictEqual(okVerify.body.verification.valid, true);

      // Tamper LDL -> 400 ERR_LIPID_PROFILE_TAMPERED
      const tampered = JSON.parse(JSON.stringify(report));
      tampered.lipid_profile_snapshot.ldl_c = 85;
      const badVerify = await httpRequest(port, 'POST', '/api/chronic/lipid-dyslipidemia/report/verify', { report: tampered });
      assert.strictEqual(badVerify.status, 400);
      assert.strictEqual(badVerify.body.verification.valid, false);
      assert.strictEqual(badVerify.body.verification.reason, 'ERR_LIPID_PROFILE_TAMPERED');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log('\n==================================================================');
  console.log(`🎉 ALL ${testCount} LIPID & DYSLIPIDEMIA UI & CERTIFIED REPORT TESTS PASSED!`);
  console.log('==================================================================\n');
  process.exit(0);
})();
