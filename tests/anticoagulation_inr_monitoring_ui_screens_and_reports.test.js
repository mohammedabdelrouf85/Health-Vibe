/**
 * Health Vibe AI - Anticoagulation INR / D-Dimer UI Screens & Certified Report Test Suite
 * File: tests/anticoagulation_inr_monitoring_ui_screens_and_reports.test.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert');

console.log('==================================================================');
console.log('💉 HEALTH VIBE AI: ANTICOAGULATION INR UI & CERTIFIED REPORTS SUITE');
console.log('==================================================================\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const HTML_PATH = path.join(ROOT_DIR, 'app', 'anticoagulation-inr.html');
const CSS_PATH = path.join(ROOT_DIR, 'app', 'modules', 'anticoagulation-inr', 'anticoagulation-inr.css');
const CLIENT_PATH = path.join(ROOT_DIR, 'app', 'modules', 'anticoagulation-inr', 'anticoagulation-inr-client.js');
const UI_PATH = path.join(ROOT_DIR, 'app', 'modules', 'anticoagulation-inr', 'anticoagulation-inr-ui.js');
const CTRL_PATH = path.join(ROOT_DIR, 'app', 'modules', 'anticoagulation-inr', 'anticoagulation-inr-ui-controller.js');

[HTML_PATH, CSS_PATH, CLIENT_PATH, UI_PATH, CTRL_PATH].forEach((p) => {
  assert.ok(fs.existsSync(p), `Required file must exist: ${p}`);
});

const htmlContent = fs.readFileSync(HTML_PATH, 'utf8');
const cssContent = fs.readFileSync(CSS_PATH, 'utf8');
const appIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'index.html'), 'utf8');
const rootIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
const thbHtmlContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'thrombosis-coagulation.html'), 'utf8');

const { AnticoagulationInrClient } = require(CLIENT_PATH);
const { AnticoagulationInrUI } = require(UI_PATH);
const { AnticoagulationInrUIController } = require(CTRL_PATH);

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
  runTest('HTML declares Arabic RTL, Emergency 123 Banner, ACCP/ASH, Law 151/2020 & cross-navigation links', () => {
    assert.ok(htmlContent.includes('<html lang="ar" dir="rtl">'));
    assert.ok(htmlContent.includes('ACCP / ASH'));
    assert.ok(htmlContent.includes('123'));
    assert.ok(htmlContent.includes('151 لسنة 2020'));
    assert.ok(htmlContent.includes('"@type": "MedicalWebPage"'));
    assert.ok(appIndexContent.includes('./anticoagulation-inr.html'));
    assert.ok(rootIndexContent.includes('./app/anticoagulation-inr.html'));
    assert.ok(thbHtmlContent.includes('anticoagulation-inr.html'));
  });

  runTest('3-Screen executive navigation tabs, ARIA bindings & A4 print CSS exist', () => {
    ['input', 'review', 'report'].forEach((tab) => {
      assert.ok(htmlContent.includes(`id="tab-btn-${tab}"`));
      assert.ok(htmlContent.includes(`data-tab="${tab}"`));
      assert.ok(htmlContent.includes(`id="screen-${tab}"`));
      assert.ok(htmlContent.includes(`aria-labelledby="tab-btn-${tab}"`));
    });
    assert.ok(cssContent.includes('@media print'));
    assert.ok(cssContent.includes('.hv-inr-report-sheet'));
  });

  runTest('All 3 screens include INR/D-Dimer inputs, MENA Vitamin K & interaction checks, doctor RBAC controls & anti-tamper UI', () => {
    [
      'inr-patient-id', 'inr-linked-thb-id', 'inr-indication', 'inr-drug', 'inr-weekly-dose',
      'inr-age', 'inr-value', 'inr-ddimer', 'inr-platelets', 'inr-hb', 'inr-egfr',
      'chk-inr-major-bleed', 'chk-inr-intracranial', 'chk-inr-vitk-diet', 'chk-inr-antibiotics',
      'chk-inr-nsaids', 'chk-inr-pregnant', 'chk-inr-surgery-14d', 'chk-inr-consent',
      'inr-live-zone-banner', 'inr-live-svg',
      'rev-inr-log-id', 'rev-inr-doctor-name', 'rev-inr-role', 'rev-inr-license',
      'rev-inr-hold-doses', 'rev-inr-new-weekly-dose', 'rev-inr-next-days', 'rev-inr-instructions',
      'inr-ml-probs-svg', 'inr-xai-container',
      'btn-inr-verify-report', 'btn-inr-print-report', 'inr-certified-report-container'
    ].forEach((id) => {
      assert.ok(htmlContent.includes(`id="${id}"`), `Missing DOM element id="${id}"`);
    });
  });

  runTest('Pure UI helpers compute live indication-specific INR zone, Age-Adjusted D-Dimer & render SVGs/XAI', () => {
    const mitralLow = AnticoagulationInrUI.computeLiveInrPreview({
      age: 56,
      indication: 'mechanical_mitral_valve',
      inr: 2.2,
      d_dimer_ng_ml: 600
    });
    assert.strictEqual(mitralLow.targetMin, 2.5);
    assert.strictEqual(mitralLow.targetMax, 3.5);
    assert.strictEqual(mitralLow.status, 'SUBTHERAPEUTIC_BELOW_TARGET');
    assert.strictEqual(mitralLow.ageAdjustedDDimerCutoff, 560);
    assert.strictEqual(mitralLow.dDimerElevated, true);

    const safeSvg = AnticoagulationInrUI.renderInrSafeZoneSvg(2.2, 2.5, 3.5);
    assert.ok(safeSvg.includes('<svg'));
    assert.ok(safeSvg.includes('INR = 2.2'));

    const probSvg = AnticoagulationInrUI.renderProbabilitiesSvg({
      out_of_range_intervention_probability: 0.96,
      major_bleeding_risk_probability: 0.12,
      thromboembolic_breakthrough_probability: 0.85
    });
    assert.ok(probSvg.includes('96%'));
  });

  runTest('Client & Controller instantiate cleanly in headless environment', () => {
    const client = new AnticoagulationInrClient({ baseUrl: '/api/chronic/inr-monitoring' });
    const ctrl = new AnticoagulationInrUIController({ client, ui: AnticoagulationInrUI });
    assert.strictEqual(ctrl.state.activeTab, 'input');
    ctrl.switchTab('report');
    assert.strictEqual(ctrl.state.activeTab, 'report');
  });

  // End-to-End Certified Dose-Adjustment Report & Anti-Tamper Verification
  const app = require('../backend/server');
  const inrService = require('../backend/anticoagulation-inr-monitoring-service');
  inrService.resetInrMonitoringStoreForTesting();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = server.address().port;

    await runAsyncTest('Certified report requires physician review (400), issues HMAC-SHA256 report (200), detects tampering (400) & renders printable HTML', async () => {
      const logRes = await httpRequest(port, 'POST', '/api/chronic/inr-monitoring/log', {
        patient_id: 'PAT-INR-RPT-01',
        age: 64,
        indication: 'afib_stroke_prevention',
        anticoagulant_drug: 'warfarin_marevan',
        inr: 4.9,
        warfarin_weekly_dose_mg: 35
      });
      assert.strictEqual(logRes.status, 201);
      const id = logRes.body.log.log_id;

      const unreviewed = await httpRequest(port, 'GET', `/api/chronic/inr-monitoring/report/${id}`);
      assert.strictEqual(unreviewed.status, 400);
      assert.strictEqual(unreviewed.body.error, 'REPORT_REQUIRES_PHYSICIAN_ADJUSTMENT');

      const revRes = await httpRequest(port, 'POST', '/api/chronic/inr-monitoring/review', {
        log_id: id,
        reviewer_name: 'د. حاتم السعيد — استشاري أمراض القلب',
        specialist_role: 'cardiologist',
        license_number: 'EMS-CARD-88310',
        hold_doses_count: 1,
        approved_weekly_warfarin_dose_mg: 30,
        dose_schedule_instructions_ar: 'إيقاف جرعة واحدة وخفض الأسبوعية إلى 30 ملجم.',
        next_inr_test_in_days: 5
      });
      assert.strictEqual(revRes.status, 200);

      const rptRes = await httpRequest(port, 'GET', `/api/chronic/inr-monitoring/report/${id}`);
      assert.strictEqual(rptRes.status, 200);
      const report = rptRes.body.report;
      assert.ok(report.report_id.startsWith('HV-INR-RPT-'));
      assert.strictEqual(report.digital_signature.algorithm, 'HMAC-SHA256');
      assert.strictEqual(report.digital_signature.hash.length, 64);

      const okVerify = await httpRequest(port, 'POST', '/api/chronic/inr-monitoring/report/verify', { report });
      assert.strictEqual(okVerify.status, 200);
      assert.strictEqual(okVerify.body.verification.valid, true);

      // Tamper with approved weekly warfarin dose -> 400 ERR_INR_REPORT_TAMPERED
      const tampered = JSON.parse(JSON.stringify(report));
      tampered.monitoring_snapshot.approved_weekly_warfarin_dose_mg = 60;
      const badVerify = await httpRequest(port, 'POST', '/api/chronic/inr-monitoring/report/verify', { report: tampered });
      assert.strictEqual(badVerify.status, 400);
      assert.strictEqual(badVerify.body.verification.valid, false);
      assert.strictEqual(badVerify.body.verification.reason, 'ERR_INR_REPORT_TAMPERED');

      const html = AnticoagulationInrUI.renderCertifiedReportHtml(report);
      assert.ok(html.includes(report.report_id));
      assert.ok(html.includes('EMS-CARD-88310'));
      assert.ok(html.includes('HMAC-SHA256'));
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\n🎉 ALL ${passed} ANTICOAGULATION INR UI & CERTIFIED REPORT TESTS PASSED (100%)!`);
  process.exit(0);
})();
