/**
 * Health Vibe AI - Thrombosis & Coagulation UI Screens & Certified Report Test Suite
 * File: tests/thrombosis_coagulation_ui_screens_and_reports.test.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert');

console.log('==================================================================');
console.log('🩸 HEALTH VIBE AI: THROMBOSIS & COAGULATION UI & CERTIFIED REPORTS');
console.log('==================================================================\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const HTML_PATH = path.join(ROOT_DIR, 'app', 'thrombosis-coagulation.html');
const CSS_PATH = path.join(ROOT_DIR, 'app', 'modules', 'thrombosis-coagulation', 'thrombosis-coagulation.css');
const CLIENT_PATH = path.join(ROOT_DIR, 'app', 'modules', 'thrombosis-coagulation', 'thrombosis-coagulation-client.js');
const UI_PATH = path.join(ROOT_DIR, 'app', 'modules', 'thrombosis-coagulation', 'thrombosis-coagulation-ui.js');
const CTRL_PATH = path.join(ROOT_DIR, 'app', 'modules', 'thrombosis-coagulation', 'thrombosis-coagulation-ui-controller.js');

[HTML_PATH, CSS_PATH, CLIENT_PATH, UI_PATH, CTRL_PATH].forEach((p) => {
  assert.ok(fs.existsSync(p), `Required file must exist: ${p}`);
});

const htmlContent = fs.readFileSync(HTML_PATH, 'utf8');
const cssContent = fs.readFileSync(CSS_PATH, 'utf8');
const appIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'index.html'), 'utf8');
const rootIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
const lipidHtmlContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'lipid-dyslipidemia.html'), 'utf8');

const { ThrombosisCoagulationClient } = require(CLIENT_PATH);
const { ThrombosisCoagulationUI } = require(UI_PATH);
const { ThrombosisCoagulationUIController } = require(CTRL_PATH);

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
  runTest('HTML declares Arabic RTL, Emergency 123 Banner, Wells/Caprini/PERC, Law 151/2020 & cross-navigation links', () => {
    assert.ok(htmlContent.includes('<html lang="ar" dir="rtl">'));
    assert.ok(htmlContent.includes('Wells DVT/PE'));
    assert.ok(htmlContent.includes('Caprini'));
    assert.ok(htmlContent.includes('123'));
    assert.ok(htmlContent.includes('151 لسنة 2020'));
    assert.ok(htmlContent.includes('"@type": "MedicalWebPage"'));
    assert.ok(appIndexContent.includes('./thrombosis-coagulation.html'));
    assert.ok(rootIndexContent.includes('./app/thrombosis-coagulation.html'));
    assert.ok(lipidHtmlContent.includes('thrombosis-coagulation.html'));
  });

  runTest('3-Screen executive navigation tabs, ARIA bindings & A4 print CSS exist', () => {
    ['input', 'review', 'report'].forEach((tab) => {
      assert.ok(htmlContent.includes(`id="tab-btn-${tab}"`));
      assert.ok(htmlContent.includes(`data-tab="${tab}"`));
      assert.ok(htmlContent.includes(`id="screen-${tab}"`));
      assert.ok(htmlContent.includes(`aria-labelledby="tab-btn-${tab}"`));
    });
    assert.ok(cssContent.includes('@media print'));
    assert.ok(cssContent.includes('.hv-thb-report-sheet'));
  });

  runTest('All 3 screens include Wells/Caprini/Coagulation inputs, urgent doctor RBAC controls, XAI & anti-tamper UI', () => {
    [
      'thb-patient-id', 'thb-age', 'thb-hr', 'thb-spo2', 'thb-sbp', 'thb-calf-diff',
      'thb-ddimer', 'thb-inr', 'thb-platelets', 'thb-egfr', 'thb-anticoag',
      'chk-thb-dyspnea', 'chk-thb-bleeding', 'chk-thb-leg-swollen', 'chk-thb-pe-likely',
      'chk-thb-fracture', 'chk-thb-pregnant', 'chk-thb-heparin-14d', 'chk-thb-consent',
      'thb-live-kpis', 'thb-live-urgency', 'thb-live-svg',
      'rev-thb-id', 'rev-thb-doctor-name', 'rev-thb-role', 'rev-thb-license',
      'rev-thb-disposition', 'rev-thb-imaging', 'rev-thb-plan',
      'thb-ml-probs-svg', 'thb-xai-container',
      'btn-thb-verify-report', 'btn-thb-print-report', 'thb-certified-report-container'
    ].forEach((id) => {
      assert.ok(htmlContent.includes(`id="${id}"`), `Missing DOM element id="${id}"`);
    });
  });

  runTest('Pure UI helpers compute live Wells/Caprini Tri-Score, Age-Adjusted D-Dimer & render XSS-safe SVGs/XAI', () => {
    const preview = ThrombosisCoagulationUI.computeLiveTriScorePreview({
      age: 76,
      hip_pelvis_leg_fracture_or_arthroplasty_1m: true,
      entire_leg_swollen: true,
      calf_circumference_diff_cm: 4.2,
      clinical_signs_of_dvt: true,
      pe_most_likely_diagnosis: true,
      heart_rate_bpm: 122,
      spo2_percent: 85,
      systolic_bp: 84,
      severe_chest_pain_or_sudden_dyspnea: true
    });
    assert.strictEqual(preview.wellsDvtClass, 'DVT_LIKELY');
    assert.strictEqual(preview.wellsPeClass, 'PE_LIKELY');
    assert.strictEqual(preview.capriniTier, 'VERY_HIGH_EXTREME');
    assert.strictEqual(preview.ageAdjustedDDimerCutoff, 760);
    assert.strictEqual(preview.urgencyTier, 'EMERGENCY_123_IMMEDIATE_ER');

    const triSvg = ThrombosisCoagulationUI.renderTriScoreSvg(preview);
    assert.ok(triSvg.startsWith('<svg'));
    assert.ok(triSvg.includes('&gt;=2'));

    const probSvg = ThrombosisCoagulationUI.renderProbabilitiesSvg({
      acute_vte_or_pe_probability: 0.99,
      major_bleeding_or_anticoag_hazard_probability: 0.05,
      emergency_123_escalation_probability: 0.98
    });
    assert.ok(probSvg.includes('99%'));

    const xaiHtml = ThrombosisCoagulationUI.renderXaiHtml([
      { feature: 'wells_pe', label_ar: 'معيار Wells PE', importance_weight: 0.52 }
    ]);
    assert.ok(xaiHtml.includes('52%'));
  });

  runTest('Client & Controller instantiate cleanly in headless environment', () => {
    const client = new ThrombosisCoagulationClient({ baseUrl: '/api/chronic/thrombosis-coagulation' });
    const ctrl = new ThrombosisCoagulationUIController({ client, ui: ThrombosisCoagulationUI });
    assert.strictEqual(ctrl.state.activeTab, 'input');
    ctrl.switchTab('report');
    assert.strictEqual(ctrl.state.activeTab, 'report');
  });

  // End-to-End Certified Thrombosis Report & Anti-Tamper Verification
  const app = require('../backend/server');
  const thbService = require('../backend/thrombosis-coagulation-service');
  thbService.resetThrombosisStoreForTesting();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = server.address().port;

    await runAsyncTest('Certified report requires specialist review (400), issues HMAC-SHA256 report (200), detects tampering (400) & renders printable HTML', async () => {
      const createRes = await httpRequest(port, 'POST', '/api/chronic/thrombosis-coagulation/assess', {
        patient_id: 'PAT-THB-RPT-01',
        age: 62,
        entire_leg_swollen: true,
        calf_circumference_diff_cm: 4.1,
        localized_tenderness_deep_veins: true,
        current_anticoagulant: 'none'
      });
      assert.strictEqual(createRes.status, 201);
      const id = createRes.body.assessment.assessment_id;

      // Before review -> 400
      const unreviewed = await httpRequest(port, 'GET', `/api/chronic/thrombosis-coagulation/report/${id}`);
      assert.strictEqual(unreviewed.status, 400);
      assert.strictEqual(unreviewed.body.error, 'REPORT_REQUIRES_SPECIALIST_REVIEW');

      // Specialist review -> 200
      const revRes = await httpRequest(port, 'POST', '/api/chronic/thrombosis-coagulation/review', {
        assessment_id: id,
        reviewer_name: 'د. شريف عبد العزيز — استشاري أمراض الدم',
        specialist_role: 'hematologist',
        license_number: 'EMS-HEM-66201',
        approved_clinical_disposition: 'HIGH_PRIORITY_SAME_DAY_WORKUP',
        imaging_order: 'Same-day Lower Limb Venous Duplex',
        anticoagulation_plan_ar: 'تقييم بدء Enoxaparin بعد الدوبلكس.'
      });
      assert.strictEqual(revRes.status, 200);

      // Certified report -> 200
      const rptRes = await httpRequest(port, 'GET', `/api/chronic/thrombosis-coagulation/report/${id}`);
      assert.strictEqual(rptRes.status, 200);
      const report = rptRes.body.report;
      assert.ok(report.report_id.startsWith('HV-THB-RPT-'));
      assert.strictEqual(report.digital_signature.algorithm, 'HMAC-SHA256');
      assert.strictEqual(report.digital_signature.hash.length, 64);

      // Verify valid report -> 200
      const okVerify = await httpRequest(port, 'POST', '/api/chronic/thrombosis-coagulation/report/verify', { report });
      assert.strictEqual(okVerify.status, 200);
      assert.strictEqual(okVerify.body.verification.valid, true);

      // Tamper with Wells DVT score -> 400 ERR_THROMBOSIS_REPORT_TAMPERED
      const tampered = JSON.parse(JSON.stringify(report));
      tampered.clinical_snapshot.wells_dvt_score = 0;
      const badVerify = await httpRequest(port, 'POST', '/api/chronic/thrombosis-coagulation/report/verify', { report: tampered });
      assert.strictEqual(badVerify.status, 400);
      assert.strictEqual(badVerify.body.verification.valid, false);
      assert.strictEqual(badVerify.body.verification.reason, 'ERR_THROMBOSIS_REPORT_TAMPERED');

      // Render printable report HTML
      const html = ThrombosisCoagulationUI.renderCertifiedReportHtml(report);
      assert.ok(html.includes(report.report_id));
      assert.ok(html.includes('EMS-HEM-66201'));
      assert.ok(html.includes('HMAC-SHA256'));
      assert.ok(html.includes('Same-day Lower Limb Venous Duplex'));
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\n🎉 ALL ${passed} THROMBOSIS & COAGULATION UI & REPORT TESTS PASSED (100%)!`);
  process.exit(0);
})();
