/**
 * Health Vibe AI - Simplified Visual Lipid Interpreter UI Screens & Certified Report Test Suite
 * File: tests/lipid_visual_interpreter_ui_screens_and_reports.test.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert');

console.log('==================================================================');
console.log('🎨 HEALTH VIBE AI: VISUAL LIPID INTERPRETER UI & CERTIFIED REPORTS');
console.log('==================================================================\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const HTML_PATH = path.join(ROOT_DIR, 'app', 'lipid-visual-interpreter.html');
const CSS_PATH = path.join(ROOT_DIR, 'app', 'modules', 'lipid-visual-interpreter', 'lipid-visual-interpreter.css');
const CLIENT_PATH = path.join(ROOT_DIR, 'app', 'modules', 'lipid-visual-interpreter', 'lipid-visual-interpreter-client.js');
const UI_PATH = path.join(ROOT_DIR, 'app', 'modules', 'lipid-visual-interpreter', 'lipid-visual-interpreter-ui.js');
const CTRL_PATH = path.join(ROOT_DIR, 'app', 'modules', 'lipid-visual-interpreter', 'lipid-visual-interpreter-ui-controller.js');

[HTML_PATH, CSS_PATH, CLIENT_PATH, UI_PATH, CTRL_PATH].forEach((p) => {
  assert.ok(fs.existsSync(p), `Required file must exist: ${p}`);
});

const htmlContent = fs.readFileSync(HTML_PATH, 'utf8');
const cssContent = fs.readFileSync(CSS_PATH, 'utf8');
const appIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'index.html'), 'utf8');
const rootIndexContent = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
const lipidHtmlContent = fs.readFileSync(path.join(ROOT_DIR, 'app', 'lipid-dyslipidemia.html'), 'utf8');

const { LipidVisualInterpreterClient } = require(CLIENT_PATH);
const { LipidVisualInterpreterUI } = require(UI_PATH);
const { LipidVisualInterpreterUIController } = require(CTRL_PATH);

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
  runTest('HTML declares Arabic RTL, 5-zone color legend, ACC/AHA 2024, Law 151/2020 & cross-navigation links', () => {
    assert.ok(htmlContent.includes('<html lang="ar" dir="rtl">'));
    assert.ok(htmlContent.includes('ACC/AHA 2024'));
    assert.ok(htmlContent.includes('151 لسنة 2020'));
    assert.ok(htmlContent.includes('"@type": "MedicalWebPage"'));
    ['GREEN', 'YELLOW', 'ORANGE', 'RED', 'CRIMSON'].forEach((z) => assert.ok(htmlContent.includes(z)));
    assert.ok(appIndexContent.includes('./lipid-visual-interpreter.html'));
    assert.ok(rootIndexContent.includes('./app/lipid-visual-interpreter.html'));
    assert.ok(lipidHtmlContent.includes('lipid-visual-interpreter.html'));
  });

  runTest('3-Screen executive navigation tabs, ARIA bindings & A4 print stylesheet exist', () => {
    ['input', 'review', 'report'].forEach((tab) => {
      assert.ok(htmlContent.includes(`id="tab-btn-${tab}"`));
      assert.ok(htmlContent.includes(`data-tab="${tab}"`));
      assert.ok(htmlContent.includes(`id="screen-${tab}"`));
      assert.ok(htmlContent.includes(`aria-labelledby="tab-btn-${tab}"`));
    });
    assert.ok(cssContent.includes('@media print'));
    assert.ok(cssContent.includes('.hv-lvi-report-sheet'));
  });

  runTest('All 3 screens include required inputs, doctor review RBAC controls, XAI/What-If & anti-tamper UI', () => {
    [
      'lvi-patient-id', 'lvi-linked-lipid-id', 'lvi-tc', 'lvi-ldl', 'lvi-hdl', 'lvi-tg',
      'lvi-fasting-hours', 'lvi-age', 'lvi-gender', 'lvi-sbp', 'lvi-hba1c', 'lvi-cac',
      'chk-lvi-acute-illness', 'chk-lvi-smoking', 'chk-lvi-tried-lifestyle', 'chk-lvi-statin-fear',
      'chk-lvi-pregnant', 'chk-lvi-liver-alt', 'chk-lvi-muscle-ck', 'chk-lvi-interacting-meds',
      'chk-lvi-epigastric', 'chk-lvi-consent', 'lvi-live-banner', 'lvi-live-cards', 'lvi-live-svg',
      'rev-interpretation-id', 'rev-doctor-name', 'rev-specialist-role', 'rev-license-number',
      'rev-final-decision', 'rev-doctor-message', 'rev-regimen-summary', 'lvi-ml-probs-svg',
      'lvi-xai-container', 'lvi-counterfactuals-container',
      'btn-lvi-verify-report', 'btn-lvi-print-report', 'lvi-certified-report-container'
    ].forEach((id) => {
      assert.ok(htmlContent.includes(`id="${id}"`), `Missing DOM element id="${id}"`);
    });
  });

  runTest('Pure UI helpers compute 7 traffic-light cards, SVG charts (XSS-safe), XAI & counterfactuals', () => {
    const preview = LipidVisualInterpreterUI.computeLiveVisualPreview({
      age: 58,
      gender: 'male',
      total_cholesterol: 252,
      ldl_c: 168,
      hdl_c: 36,
      triglycerides: 220,
      has_diabetes: true
    });
    assert.strictEqual(preview.overallZone.code, 'RED');
    assert.strictEqual(preview.ldlTarget, 70);
    assert.strictEqual(preview.cards.length, 7);
    assert.strictEqual(preview.pathway, 'PHARMACOTHERAPY_STRONGLY_INDICATED');

    const cardsHtml = LipidVisualInterpreterUI.renderTrafficLightCardsHtml(preview.cards);
    assert.ok(cardsHtml.includes('hv-lvi-marker-card'));
    assert.ok(cardsHtml.includes('hv-lvi-gauge-dot'));

    const svg = LipidVisualInterpreterUI.renderVisualComparisonSvg(preview.cards, 70);
    assert.ok(svg.startsWith('<svg'));
    assert.ok(svg.includes('&lt;70'));

    const probSvg = LipidVisualInterpreterUI.renderDecisionProbabilitiesSvg({
      pharmacotherapy_benefit_probability: 0.96,
      lifestyle_sufficiency_probability: 0.04,
      urgent_safety_escalation_probability: 0.01
    });
    assert.ok(probSvg.includes('96%'));

    const xaiHtml = LipidVisualInterpreterUI.renderXaiHtml([
      { feature: 'ldl_gap', label_ar: 'فجوة LDL', importance_weight: 0.45 }
    ]);
    assert.ok(xaiHtml.includes('45%'));

    const cfHtml = LipidVisualInterpreterUI.renderCounterfactualsHtml([
      { intervention: 'high_statin', label_ar: 'ستاتين عالي الشدة', projected_ldl_mg_dl: 84, projected_tg_mg_dl: 176, projected_color_zone: 'GREEN' }
    ]);
    assert.ok(cfHtml.includes('GREEN'));
  });

  runTest('Client & Controller instantiate cleanly in headless environment', () => {
    const client = new LipidVisualInterpreterClient({ baseUrl: '/api/chronic/lipid-interpreter' });
    const ctrl = new LipidVisualInterpreterUIController({ client, ui: LipidVisualInterpreterUI });
    assert.strictEqual(ctrl.state.activeTab, 'input');
    ctrl.switchTab('review');
    assert.strictEqual(ctrl.state.activeTab, 'review');
  });

  // End-to-End Certified Visual Report & Cryptographic Anti-Tamper Verification
  const app = require('../backend/server');
  const visualService = require('../backend/lipid-visual-interpreter-service');
  visualService.resetVisualInterpreterStoreForTesting();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = server.address().port;

    await runAsyncTest('Certified visual report requires physician review (400), issues HMAC-SHA256 report (200), detects tampering (400) & renders printable HTML', async () => {
      const createRes = await httpRequest(port, 'POST', '/api/chronic/lipid-interpreter/interpret', {
        patient_id: 'PAT-LVI-RPT-01',
        age: 55,
        gender: 'male',
        total_cholesterol: 248,
        ldl_c: 164,
        hdl_c: 40,
        triglycerides: 195,
        systolic: 138,
        has_diabetes: true,
        established_ascvd: false,
        is_pregnant_or_breastfeeding: false
      });
      assert.strictEqual(createRes.status, 201);
      const id = createRes.body.interpretation.interpretation_id;

      // Before physician review -> 400
      const unreviewed = await httpRequest(port, 'GET', `/api/chronic/lipid-interpreter/report/${id}`);
      assert.strictEqual(unreviewed.status, 400);
      assert.strictEqual(unreviewed.body.error, 'REPORT_REQUIRES_PHYSICIAN_DECISION');

      // Physician approval -> 200
      const revRes = await httpRequest(port, 'POST', '/api/chronic/lipid-interpreter/review', {
        interpretation_id: id,
        reviewer_name: 'د. طارق منصور — استشاري أمراض القلب',
        specialist_role: 'cardiologist',
        license_number: 'EMS-CARD-77412',
        final_treatment_decision: 'PHARMACOTHERAPY_STRONGLY_INDICATED',
        patient_friendly_doctor_message_ar: 'نبدأ بجرعة ستاتين مناسبة مع المشي وتقليل الدهون المشبعة.',
        prescribed_regimen_summary: 'Atorvastatin 20mg QHS + DASH diet',
        recheck_weeks: 12
      });
      assert.strictEqual(revRes.status, 200);

      // Certified report generation -> 200
      const rptRes = await httpRequest(port, 'GET', `/api/chronic/lipid-interpreter/report/${id}`);
      assert.strictEqual(rptRes.status, 200);
      const report = rptRes.body.report;
      assert.ok(report.report_id.startsWith('HV-LVI-RPT-'));
      assert.strictEqual(report.digital_signature.algorithm, 'HMAC-SHA256');
      assert.strictEqual(report.digital_signature.hash.length, 64);

      // Verify authentic report -> 200 valid: true
      const okVerify = await httpRequest(port, 'POST', '/api/chronic/lipid-interpreter/report/verify', { report });
      assert.strictEqual(okVerify.status, 200);
      assert.strictEqual(okVerify.body.verification.valid, true);

      // Tamper with treatment decision -> 400 ERR_VISUAL_REPORT_TAMPERED
      const tampered = JSON.parse(JSON.stringify(report));
      tampered.visual_report_snapshot.final_treatment_decision = 'LIFESTYLE_MODIFICATION_ONLY';
      const badVerify = await httpRequest(port, 'POST', '/api/chronic/lipid-interpreter/report/verify', { report: tampered });
      assert.strictEqual(badVerify.status, 400);
      assert.strictEqual(badVerify.body.verification.valid, false);
      assert.strictEqual(badVerify.body.verification.reason, 'ERR_VISUAL_REPORT_TAMPERED');

      // Render printable report HTML
      const reportHtml = LipidVisualInterpreterUI.renderCertifiedVisualReportHtml(report);
      assert.ok(reportHtml.includes(report.report_id));
      assert.ok(reportHtml.includes('EMS-CARD-77412'));
      assert.ok(reportHtml.includes('HMAC-SHA256'));
      assert.ok(reportHtml.includes('Atorvastatin 20mg QHS'));
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\n🎉 ALL ${passed} VISUAL LIPID INTERPRETER UI & REPORT TESTS PASSED (100%)!`);
  process.exit(0);
})();
