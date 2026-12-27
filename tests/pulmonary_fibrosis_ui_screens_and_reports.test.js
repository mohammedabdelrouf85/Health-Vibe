/**
 * Health Vibe AI - Pulmonary Fibrosis Expansion UI Screens & Certified Report Test Suite
 * File: tests/pulmonary_fibrosis_ui_screens_and_reports.test.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert');

console.log('==================================================================');
console.log('🫁 HEALTH VIBE AI: PULMONARY FIBROSIS UI & CERTIFIED REPORTS SUITE');
console.log('==================================================================\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const HTML_PATH = path.join(ROOT_DIR, 'app', 'pulmonary-fibrosis.html');
const CSS_PATH = path.join(ROOT_DIR, 'app', 'modules', 'pulmonary-fibrosis', 'pulmonary-fibrosis.css');
const CLIENT_PATH = path.join(ROOT_DIR, 'app', 'modules', 'pulmonary-fibrosis', 'pulmonary-fibrosis-client.js');
const UI_PATH = path.join(ROOT_DIR, 'app', 'modules', 'pulmonary-fibrosis', 'pulmonary-fibrosis-ui.js');
const CTRL_PATH = path.join(ROOT_DIR, 'app', 'modules', 'pulmonary-fibrosis', 'pulmonary-fibrosis-ui-controller.js');

[HTML_PATH, CSS_PATH, CLIENT_PATH, UI_PATH, CTRL_PATH].forEach((p) => {
  assert.ok(fs.existsSync(p), `Required file must exist: ${p}`);
});

const htmlContent = fs.readFileSync(HTML_PATH, 'utf8');
const cssContent = fs.readFileSync(CSS_PATH, 'utf8');
const appIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'index.html'), 'utf8');
const rootIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
const inrHtmlContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'anticoagulation-inr.html'), 'utf8');

const { PulmonaryFibrosisClient } = require(CLIENT_PATH);
const { PulmonaryFibrosisUI } = require(UI_PATH);
const { PulmonaryFibrosisUIController } = require(CTRL_PATH);

let passed = 0;
function runTest(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ Test ${passed}: ${name}`);
  } catch (err) {
    console.error(`  ✗ FAILED: ${name}`);
    console.error(err);
    process.exit(1);
  }
}

async function runAsyncTest(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ Test ${passed}: ${name}`);
  } catch (err) {
    console.error(`  ✗ FAILED: ${name}`);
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
        res.on('data', (c) => { raw += c; });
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
  runTest('HTML declares Arabic RTL, MedicalWebPage JSON-LD, Emergency 123 AE-IPF banner, ATS/ERS, Law 151/2020 & cross-navigation links', () => {
    assert.ok(htmlContent.includes('<html lang="ar" dir="rtl">'));
    assert.ok(htmlContent.includes('"@type": "MedicalWebPage"'));
    assert.ok(htmlContent.includes('ATS/ERS'));
    assert.ok(htmlContent.includes('AE-IPF'));
    assert.ok(htmlContent.includes('123'));
    assert.ok(htmlContent.includes('151 لسنة 2020'));
    assert.ok(appIndexContent.includes('./pulmonary-fibrosis.html'));
    assert.ok(rootIndexContent.includes('./app/pulmonary-fibrosis.html'));
    assert.ok(inrHtmlContent.includes('pulmonary-fibrosis.html'));
  });

  runTest('3-Screen executive navigation tabs, ARIA bindings & A4 print CSS exist', () => {
    ['input', 'review', 'report'].forEach((tab) => {
      assert.ok(htmlContent.includes(`id="tab-btn-${tab}"`));
      assert.ok(htmlContent.includes(`data-tab="${tab}"`));
      assert.ok(htmlContent.includes(`id="screen-${tab}"`));
      assert.ok(htmlContent.includes(`aria-labelledby="tab-btn-${tab}"`));
    });
    assert.ok(cssContent.includes('@media print'));
    assert.ok(cssContent.includes('.hv-pf-report-sheet'));
  });

  runTest('All required DOM IDs matching PulmonaryFibrosisUIController exist across all 3 screens', () => {
    [
      'tab-btn-input', 'tab-btn-review', 'tab-btn-report',
      'screen-input', 'screen-review', 'screen-report',
      'pf-input-form', 'pf-patient-id', 'pf-age', 'pf-gender',
      'pf-fvc-pct', 'pf-baseline-fvc-pct', 'pf-fvc-liters', 'pf-baseline-fvc-liters',
      'pf-months-baseline', 'pf-dlco-pct', 'pf-baseline-dlco-pct',
      'pf-spo2-rest', 'pf-spo2-exert', 'pf-6mwd', 'pf-mmrc',
      'pf-hrct-pattern', 'pf-rvsp', 'pf-antifibrotic', 'pf-alt', 'pf-ast',
      'chk-pf-ae-dyspnea', 'chk-pf-fever-hypoxia', 'chk-pf-dry-cough', 'chk-pf-prog-dyspnea',
      'chk-pf-velcro', 'chk-pf-clubbing', 'chk-pf-dlco-unable', 'chk-pf-hrct-prog',
      'chk-pf-ctd', 'chk-pf-exposure', 'chk-pf-smoking', 'chk-pf-gi-rash', 'chk-pf-pregnant', 'chk-pf-consent',
      'btn-pf-submit', 'pf-submit-status', 'pf-live-kpis', 'pf-live-urgency', 'pf-live-svg',
      'rev-pf-id', 'rev-pf-doctor-name', 'rev-pf-role', 'rev-pf-license',
      'rev-pf-plan', 'rev-pf-oxygen', 'rev-pf-mdt-notes', 'rev-pf-next-months',
      'btn-pf-approve', 'rev-pf-status', 'pf-ml-probs-svg', 'pf-xai-container',
      'btn-pf-verify-report', 'btn-pf-print-report', 'pf-verify-result', 'pf-certified-report-container'
    ].forEach((id) => {
      assert.ok(htmlContent.includes(`id="${id}"`), `Missing DOM element id="${id}"`);
    });
  });

  runTest('Pure UI helpers compute live GAP/PPF preview, render FVC/probability SVGs, XAI & escape XSS', () => {
    const preview = PulmonaryFibrosisUI.computeLivePulmonaryPreview({
      age: 70,
      gender: 'male',
      fvc_percent_predicted: 60,
      baseline_fvc_percent_predicted: 72,
      dlco_percent_predicted: 34,
      spo2_rest_percent: 93,
      progressive_exertional_dyspnea: true
    });
    assert.strictEqual(preview.gapPoints, 6);
    assert.strictEqual(preview.gapStage, 'STAGE_III');
    assert.strictEqual(preview.absFvcDelta, -12);
    assert.strictEqual(preview.fvcSigDecline, true);
    assert.strictEqual(preview.ppfLikely, true);
    assert.strictEqual(preview.urgencyTier, 'HIGH_PRIORITY_PROGRESSIVE_PPF_WORKUP');

    const aePreview = PulmonaryFibrosisUI.computeLivePulmonaryPreview({
      age: 66,
      spo2_rest_percent: 85,
      acute_worsening_dyspnea_lt_30d: true
    });
    assert.strictEqual(aePreview.urgencyTier, 'EMERGENCY_123_AE_IPF_OR_HYPOXIA');

    const fvcSvg = PulmonaryFibrosisUI.renderFvcComparisonSvg(preview);
    assert.ok(fvcSvg.includes('<svg'));
    assert.ok(fvcSvg.includes('60%'));

    const probSvg = PulmonaryFibrosisUI.renderProbabilitiesSvg({
      ppf_progression_probability: 0.91,
      acute_exacerbation_or_hypoxia_risk_probability: 0.24,
      high_gap_mortality_risk_probability: 0.87
    });
    assert.ok(probSvg.includes('<svg'));
    assert.ok(probSvg.includes('91%'));

    const xaiHtml = PulmonaryFibrosisUI.renderXaiHtml([
      { feature: 'fvc_delta', label_ar: '<script>alert(1)</script> هبوط FVC', importance_weight: 0.42 }
    ]);
    assert.ok(xaiHtml.includes('&lt;script&gt;'));
    assert.ok(!xaiHtml.includes('<script>'));
    assert.ok(xaiHtml.includes('42%'));
  });

  runTest('Client & Controller instantiate cleanly in headless environment', () => {
    const client = new PulmonaryFibrosisClient({ baseUrl: '/api/chronic/pulmonary-fibrosis' });
    const ctrl = new PulmonaryFibrosisUIController({ client, ui: PulmonaryFibrosisUI });
    assert.strictEqual(ctrl.state.activeTab, 'input');
    ctrl.switchTab('review');
    assert.strictEqual(ctrl.state.activeTab, 'review');
    ctrl.switchTab('report');
    assert.strictEqual(ctrl.state.activeTab, 'report');
  });

  // End-to-End Certified Pulmonary Fibrosis Report & Anti-Tamper Verification
  const app = require('../backend/server');
  const pfService = require('../backend/pulmonary-fibrosis-service');
  pfService.resetPulmonaryFibrosisStoreForTesting();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = server.address().port;

    await runAsyncTest('Certified report requires specialist review (400), issues HMAC-SHA256 report (200), detects tampering (400) & renders printable HTML', async () => {
      const asmRes = await httpRequest(port, 'POST', '/api/chronic/pulmonary-fibrosis/assess', {
        patient_id: 'PAT-PF-RPT-01',
        age: 68,
        gender: 'male',
        fvc_percent_predicted: 62,
        baseline_fvc_percent_predicted: 72,
        months_since_baseline_fvc: 6,
        dlco_percent_predicted: 46,
        spo2_rest_percent: 93,
        spo2_exertional_nadir_percent: 87,
        mmrc_dyspnea_grade: 2,
        hrct_pattern: 'uip_definite',
        progressive_exertional_dyspnea: true,
        velcro_bibasilar_crackles: true,
        current_antifibrotic: 'none',
        alt_u_l: 25,
        ast_u_l: 24
      });
      assert.strictEqual(asmRes.status, 201);
      const id = asmRes.body.assessment.assessment_id;

      const unreviewed = await httpRequest(port, 'GET', `/api/chronic/pulmonary-fibrosis/report/${id}`);
      assert.strictEqual(unreviewed.status, 400);
      assert.strictEqual(unreviewed.body.error, 'REPORT_REQUIRES_SPECIALIST_REVIEW');

      const revRes = await httpRequest(port, 'POST', '/api/chronic/pulmonary-fibrosis/review', {
        assessment_id: id,
        reviewer_name: 'د. طارق عبد الحميد — استشاري الأمراض الصدرية',
        specialist_role: 'pulmonologist',
        license_number: 'EMS-PULM-77412',
        approved_antifibrotic_plan: 'INITIATE_NINTEDANIB',
        oxygen_prescription_ar: 'مراقبة SpO2 عند المجهود وبرنامج تأهيل رئوي.',
        mdt_notes_ar: 'معيار PPF محقق مع نمط UIP مؤكد.',
        next_fvc_retest_months: 3
      });
      assert.strictEqual(revRes.status, 200);

      const rptRes = await httpRequest(port, 'GET', `/api/chronic/pulmonary-fibrosis/report/${id}`);
      assert.strictEqual(rptRes.status, 200);
      const report = rptRes.body.report;
      assert.ok(report.report_id.startsWith('HV-PF-RPT-'));
      assert.strictEqual(report.digital_signature.algorithm, 'HMAC-SHA256');
      assert.strictEqual(report.digital_signature.hash.length, 64);

      const okVerify = await httpRequest(port, 'POST', '/api/chronic/pulmonary-fibrosis/report/verify', { report });
      assert.strictEqual(okVerify.status, 200);
      assert.strictEqual(okVerify.body.verification.valid, true);

      // Tamper with clinical_snapshot -> 400 ERR_PF_REPORT_TAMPERED
      const tampered = JSON.parse(JSON.stringify(report));
      tampered.clinical_snapshot.fvc_percent_predicted = 95;
      const badVerify = await httpRequest(port, 'POST', '/api/chronic/pulmonary-fibrosis/report/verify', { report: tampered });
      assert.strictEqual(badVerify.status, 400);
      assert.strictEqual(badVerify.body.verification.valid, false);
      assert.strictEqual(badVerify.body.verification.reason, 'ERR_PF_REPORT_TAMPERED');

      const html = PulmonaryFibrosisUI.renderCertifiedReportHtml(report);
      assert.ok(html.includes(report.report_id));
      assert.ok(html.includes('EMS-PULM-77412'));
      assert.ok(html.includes('HMAC-SHA256'));
      assert.ok(html.includes('INITIATE_NINTEDANIB'));
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\n🎉 ALL ${passed} PULMONARY FIBROSIS UI & CERTIFIED REPORT TESTS PASSED (100%)!`);
  process.exit(0);
})();
