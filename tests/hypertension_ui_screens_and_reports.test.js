/**
 * Health Vibe AI - Hypertension Module UI Screens, ABPM Dashboard & Certified Report Test Suite
 * File: tests/hypertension_ui_screens_and_reports.test.js
 *
 * Verifies:
 * 1. HTML DOM Structure, Arabic RTL, SEO & Schema.org MedicalWebPage (Cardiology) of app/hypertension.html
 * 2. 4-Screen Executive Navigation (Input, ABPM Follow-up, Specialist Review, Certified Report)
 * 3. Screen 1: SBP/DBP/Pulse inputs, 6-Stage AHA/ACC 2024 Ladder, Headache protocol (0-10, occipital, thunderclap),
 *    Target Organ Damage checklist, Pre-eclampsia pregnancy selector, Measurement Quality & ASCVD live results
 * 4. Screen 2: 24-Hr ABPM Diurnal Dipping Profile, ML Trajectory Forecast (2-hr/4-hr), Dual-Series SVG chart
 * 5. Screen 3: Cardiologist/Internist Review Workspace & Egyptian Medical Syndicate License check
 * 6. Screen 4: Official Printable Certified Report, HMAC-SHA256 Digital Signature, Stamp & Print CSS
 * 7. HypertensionUIController clinical math (MAP, PP, 6-stage classification, Crisis Urgency vs Emergency,
 *    Headache & Pre-eclampsia triage, ABPM Dipper/Non-Dipper/Reverse Dipper status)
 * 8. HypertensionClient methods & Backend REST API integration (/assess, /assessment/:id, /review, /report/:id)
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('assert');

console.log('==================================================================');
console.log('❤️ HEALTH VIBE AI: HYPERTENSION UI SCREENS & CERTIFIED REPORT SUITE');
console.log('==================================================================\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const HTN_HTML_PATH = path.join(ROOT_DIR, 'app', 'hypertension.html');
const HTN_CSS_PATH = path.join(ROOT_DIR, 'app', 'modules', 'hypertension', 'hypertension.css');
const HTN_CLIENT_PATH = path.join(ROOT_DIR, 'app', 'modules', 'hypertension', 'hypertension-client.js');
const HTN_CONTROLLER_PATH = path.join(ROOT_DIR, 'app', 'modules', 'hypertension', 'hypertension-ui-controller.js');
const HTN_WIDGET_PATH = path.join(ROOT_DIR, 'app', 'modules', 'hypertension', 'hypertension-ui.js');

assert.ok(fs.existsSync(HTN_HTML_PATH), 'app/hypertension.html must exist');
assert.ok(fs.existsSync(HTN_CSS_PATH), 'app/modules/hypertension/hypertension.css must exist');
assert.ok(fs.existsSync(HTN_CLIENT_PATH), 'app/modules/hypertension/hypertension-client.js must exist');
assert.ok(fs.existsSync(HTN_CONTROLLER_PATH), 'app/modules/hypertension/hypertension-ui-controller.js must exist');
assert.ok(fs.existsSync(HTN_WIDGET_PATH), 'app/modules/hypertension/hypertension-ui.js must exist');

const htmlContent = fs.readFileSync(HTN_HTML_PATH, 'utf8');
const cssContent = fs.readFileSync(HTN_CSS_PATH, 'utf8');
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

// =============================================================================
// SECTION 1: HTML Structure, RTL, SEO & Navigation Link
// =============================================================================
runTest('HTML declares Arabic RTL, viewport, AHA/ACC 2024, ESH 2023 & Law 151/2020 compliance', () => {
  assert.ok(htmlContent.includes('<html lang="ar" dir="rtl">'));
  assert.ok(htmlContent.includes('<meta name="viewport"'));
  assert.ok(htmlContent.includes('AHA/ACC 2024'));
  assert.ok(htmlContent.includes('ESH 2023'));
  assert.ok(htmlContent.includes('151 لسنة 2020'));
  assert.ok(htmlContent.includes('rel="canonical"'));
});

runTest('HTML contains Schema.org MedicalWebPage JSON-LD for Cardiology', () => {
  assert.ok(htmlContent.includes('application/ld+json'));
  assert.ok(htmlContent.includes('"@type": "MedicalWebPage"'));
  assert.ok(htmlContent.includes('"specialty": "Cardiology"'));
});

runTest('Navigation links to hypertension.html exist in app/index.html', () => {
  assert.ok(appIndexContent.includes('./hypertension.html'));
});

// =============================================================================
// SECTION 2: 4-Screen Executive Tab Navigation
// =============================================================================
runTest('All 4 screen tabs and semantic sections with ARIA bindings exist', () => {
  ['input', 'abpm', 'review', 'report'].forEach((tab) => {
    assert.ok(htmlContent.includes(`id="tab-btn-${tab}"`), `Missing tab-btn-${tab}`);
    assert.ok(htmlContent.includes(`data-tab="${tab}"`), `Missing data-tab=${tab}`);
    assert.ok(htmlContent.includes(`id="screen-${tab}"`), `Missing screen-${tab}`);
    assert.ok(htmlContent.includes(`aria-labelledby="tab-btn-${tab}"`), `Missing aria-labelledby for ${tab}`);
  });
});

// =============================================================================
// SECTION 3: Screen 1 (BP Vitals, 6-Stage Ladder, Headache, TOD, Triage Results)
// =============================================================================
runTest('Screen 1 includes SBP, DBP, Pulse inputs, live MAP/PP strip, and 6-Stage AHA/ACC Ladder', () => {
  assert.ok(htmlContent.includes('id="input-systolic"'));
  assert.ok(htmlContent.includes('id="input-diastolic"'));
  assert.ok(htmlContent.includes('id="input-pulse"'));
  assert.ok(htmlContent.includes('id="calc-pp"'));
  assert.ok(htmlContent.includes('id="calc-map"'));
  assert.ok(htmlContent.includes('id="calc-live-stage"'));
  assert.ok(htmlContent.includes('id="bp-stage-ladder"'));

  ['HYPOTENSION', 'NORMAL', 'ELEVATED', 'STAGE_1_HYPERTENSION', 'STAGE_2_HYPERTENSION', 'HYPERTENSIVE_CRISIS'].forEach((stage) => {
    assert.ok(htmlContent.includes(`data-stage="${stage}"`), `Stage ladder missing ${stage}`);
  });
});

runTest('Screen 1 includes full Headache Clinical Protocol (0-10 severity, location, nature, onset, thunderclap)', () => {
  assert.ok(htmlContent.includes('id="chk-has-headache"'));
  assert.ok(htmlContent.includes('id="input-headache-severity"'));
  assert.ok(htmlContent.includes('id="input-headache-location"'));
  assert.ok(htmlContent.includes('value="occipital"'));
  assert.ok(htmlContent.includes('id="input-headache-nature"'));
  assert.ok(htmlContent.includes('value="throbbing_pulsatile"'));
  assert.ok(htmlContent.includes('id="input-headache-timing"'));
  assert.ok(htmlContent.includes('value="morning_awakening"'));
  assert.ok(htmlContent.includes('id="chk-headache-thunderclap"'));
});

runTest('Screen 1 includes Target Organ Damage red-flags, Pre-eclampsia pregnancy selector & live results', () => {
  assert.ok(htmlContent.includes('id="input-pregnancy-stage"'));
  assert.ok(htmlContent.includes('id="chk-sym-chest-pain"'));
  assert.ok(htmlContent.includes('id="chk-sym-dyspnea"'));
  assert.ok(htmlContent.includes('id="chk-sym-blurred-vision"'));
  assert.ok(htmlContent.includes('id="chk-sym-neuro-deficit"'));
  assert.ok(htmlContent.includes('id="chk-consent-law151"'));
  assert.ok(htmlContent.includes('id="triage-results-box"'));
  assert.ok(htmlContent.includes('id="htn-emergency-banner"'));
  assert.ok(htmlContent.includes('id="res-stage-title"'));
  assert.ok(htmlContent.includes('id="res-crisis-subtype"'));
  assert.ok(htmlContent.includes('id="res-ascvd-pct"'));
});

// =============================================================================
// SECTION 4: Screen 2 (ABPM 24-Hr Profile & ML Trajectory)
// =============================================================================
runTest('Screen 2 includes ABPM entry form, ML Trajectory card, Dipping metrics, and Dual-Series SVG', () => {
  assert.ok(htmlContent.includes('id="abpm-sys-val"'));
  assert.ok(htmlContent.includes('id="abpm-dia-val"'));
  assert.ok(htmlContent.includes('id="htn-trajectory-box"'));
  assert.ok(htmlContent.includes('id="htn-pred-2hr"'));
  assert.ok(htmlContent.includes('id="htn-pred-4hr"'));
  assert.ok(htmlContent.includes('id="stat-htn-control-rate"'));
  assert.ok(htmlContent.includes('id="stat-htn-day-mean"'));
  assert.ok(htmlContent.includes('id="stat-htn-night-mean"'));
  assert.ok(htmlContent.includes('id="stat-htn-dipping-pct"'));
  assert.ok(htmlContent.includes('id="stat-htn-mbps"'));
  assert.ok(htmlContent.includes('id="abpm-bp-svg"'));
  assert.ok(htmlContent.includes('id="abpm-logs-table-body"'));
});

// =============================================================================
// SECTION 5: Screen 3 (Specialist Review) & Screen 4 (Certified Medical Report)
// =============================================================================
runTest('Screen 3 includes Cardiologist/Internist identity, Syndicate License, ABPM audit & certify CTA', () => {
  assert.ok(htmlContent.includes('id="rev-case-id"'));
  assert.ok(htmlContent.includes('id="rev-bp"'));
  assert.ok(htmlContent.includes('id="rev-headache"'));
  assert.ok(htmlContent.includes('id="doc-name"'));
  assert.ok(htmlContent.includes('id="doc-role"'));
  assert.ok(htmlContent.includes('id="doc-license"'));
  assert.ok(htmlContent.includes('EG-EMS-'));
  assert.ok(htmlContent.includes('id="rev-abpm-box"'));
  assert.ok(htmlContent.includes('id="doc-regimen"'));
  assert.ok(htmlContent.includes('id="btn-certify-assessment"'));
});

runTest('Screen 4 includes Printable Certified Report, Biomarkers Table, Mini ABPM SVG & Digital Signature', () => {
  assert.ok(htmlContent.includes('id="printable-certificate"'));
  assert.ok(htmlContent.includes('id="btn-print-report"'));
  assert.ok(htmlContent.includes('id="cert-report-id"'));
  assert.ok(htmlContent.includes('id="cert-diagnosis"'));
  assert.ok(htmlContent.includes('id="cert-sbp"'));
  assert.ok(htmlContent.includes('id="cert-dbp"'));
  assert.ok(htmlContent.includes('id="cert-pp"'));
  assert.ok(htmlContent.includes('id="cert-map"'));
  assert.ok(htmlContent.includes('id="cert-abpm-svg"'));
  assert.ok(htmlContent.includes('id="cert-headache"'));
  assert.ok(htmlContent.includes('id="cert-tod"'));
  assert.ok(htmlContent.includes('id="cert-doc-license"'));
  assert.ok(htmlContent.includes('id="cert-digital-sig"'));
  assert.ok(htmlContent.includes('hv-htn-stamp'));
});

// =============================================================================
// SECTION 6: CSS Design, Responsive Breakpoints & Print Rules
// =============================================================================
runTest('CSS defines glassmorphism, 6-stage ladder, mobile responsive & @media print rules', () => {
  assert.ok(cssContent.includes('.hv-htn-container'));
  assert.ok(cssContent.includes('.hv-htn-stage-ladder'));
  assert.ok(cssContent.includes('backdrop-filter: blur'));
  assert.ok(cssContent.includes('@media (max-width: 768px)'));
  assert.ok(cssContent.includes('@media print'));
  assert.ok(cssContent.includes('#screen-report.hv-htn-screen') && cssContent.includes('display: block !important'));
});

// =============================================================================
// SECTION 7: Controller Clinical Math, Staging, Headache, Pre-eclampsia & ABPM
// =============================================================================
const { HypertensionUIController } = require(HTN_CONTROLLER_PATH);
const { HypertensionClient } = require(HTN_CLIENT_PATH);
const { HypertensionUI } = require(HTN_WIDGET_PATH);

runTest('HypertensionClient, HypertensionUI & HypertensionUIController export cleanly', () => {
  const client = new HypertensionClient();
  assert.strictEqual(typeof client.getClinicalVariables, 'function');
  assert.strictEqual(typeof client.submitAssessment, 'function');
  assert.strictEqual(typeof client.submitSpecialistReview, 'function');
  assert.strictEqual(typeof client.getCertifiedReport, 'function');
  assert.strictEqual(typeof client.predictRisk, 'function');
  assert.strictEqual(typeof client.recordReadingsBatch, 'function');
  assert.strictEqual(typeof client.getPatientAbpmProfile, 'function');

  const widget = new HypertensionUI();
  assert.strictEqual(widget.containerId, 'hypertension-module-root');

  const controller = new HypertensionUIController();
  assert.strictEqual(controller.activeTab, 'input');
});

runTest('Controller accurately computes Pulse Pressure, MAP, and all 6 AHA/ACC 2024 BP Stages', () => {
  const ctrl = new HypertensionUIController();
  assert.strictEqual(ctrl.calculatePulsePressure(120, 80), 40);
  assert.strictEqual(ctrl.calculateMAP(120, 80), 93.3);
  assert.strictEqual(ctrl.calculatePulsePressure(80, 90), null);

  assert.strictEqual(ctrl.classifyBloodPressure(84, 56).stage, 'HYPOTENSION');
  assert.strictEqual(ctrl.classifyBloodPressure(115, 75).stage, 'NORMAL');
  assert.strictEqual(ctrl.classifyBloodPressure(125, 76).stage, 'ELEVATED');
  assert.strictEqual(ctrl.classifyBloodPressure(134, 84).stage, 'STAGE_1_HYPERTENSION');
  assert.strictEqual(ctrl.classifyBloodPressure(156, 98).stage, 'STAGE_2_HYPERTENSION');

  const urgency = ctrl.classifyBloodPressure(192, 114, { hasTargetOrganDamage: false });
  assert.strictEqual(urgency.stage, 'HYPERTENSIVE_CRISIS');
  assert.strictEqual(urgency.crisis_subtype, 'HYPERTENSIVE_URGENCY');

  const emergency = ctrl.classifyBloodPressure(208, 126, { hasTargetOrganDamage: true });
  assert.strictEqual(emergency.stage, 'HYPERTENSIVE_CRISIS');
  assert.strictEqual(emergency.crisis_subtype, 'HYPERTENSIVE_EMERGENCY');

  assert.strictEqual(ctrl.classifyBloodPressure(90, 110).valid, false);
});

runTest('Controller offline evaluation detects Classic Occipital Headache, Thunderclap & Pre-eclampsia', () => {
  const ctrl = new HypertensionUIController();

  const classic = ctrl.mockAssessment({
    patient_id: 'PAT-UI-01',
    systolic: 152,
    diastolic: 96,
    headache: { has_headache: true, severity: 7, location: 'occipital', nature: 'throbbing_pulsatile', onset_timing: 'morning_awakening' }
  });
  assert.strictEqual(classic.headache_evaluation.is_classic_hypertensive, true);

  const thunder = ctrl.mockAssessment({
    patient_id: 'PAT-UI-02',
    systolic: 172,
    diastolic: 104,
    headache: { has_headache: true, severity: 10, thunderclap: true }
  });
  assert.strictEqual(thunder.safety_alerts.requires_emergency_hotline, true);
  assert.strictEqual(thunder.safety_alerts.hotline_number, '123');

  const pre = ctrl.mockAssessment({
    patient_id: 'PAT-UI-03',
    systolic: 164,
    diastolic: 110,
    pregnancy_stage: 'third_trimester',
    symptoms: ['blurred_vision']
  });
  assert.ok(pre.safety_alerts.pre_eclampsia_alert);
  assert.strictEqual(pre.safety_alerts.requires_emergency_hotline, true);
});

runTest('Controller ABPM engine computes Dipper, Non-Dipper & Reverse Dipper profiles accurately', () => {
  const ctrl = new HypertensionUIController();

  // Dipper (~15% drop)
  ctrl.bpLogs = [
    { timestamp: '2026-10-21T09:00:00', systolic: 130, diastolic: 82, pulse: 74, timing: 'morning' },
    { timestamp: '2026-10-21T14:00:00', systolic: 130, diastolic: 80, pulse: 72, timing: 'daytime' },
    { timestamp: '2026-10-21T23:30:00', systolic: 112, diastolic: 68, pulse: 64, timing: 'nighttime' },
    { timestamp: '2026-10-22T03:00:00', systolic: 108, diastolic: 66, pulse: 62, timing: 'nighttime' }
  ];
  const dip = ctrl.recalculateAndRenderAbpm();
  assert.strictEqual(dip.dipping_status, 'DIPPER');
  assert.ok(dip.nocturnal_dipping_percent >= 10 && dip.nocturnal_dipping_percent <= 20);

  // Reverse Dipper (night > day)
  ctrl.bpLogs = [
    { timestamp: '2026-10-21T10:00:00', systolic: 130, diastolic: 82, pulse: 74, timing: 'daytime' },
    { timestamp: '2026-10-22T02:00:00', systolic: 144, diastolic: 90, pulse: 78, timing: 'nighttime' }
  ];
  const riser = ctrl.recalculateAndRenderAbpm();
  assert.strictEqual(riser.dipping_status, 'REVERSE_DIPPER_RISER');
  assert.ok(riser.nocturnal_dipping_percent < 0);
});

// =============================================================================
// SECTION 8: Backend REST API E2E (Assess -> Specialist Review -> Certified Report)
// =============================================================================
(async () => {
  const chronicHypertensionService = require('../backend/chronic-hypertension-service');
  const app = require('../backend/server');
  chronicHypertensionService.resetHypertensionStoreForTesting();

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    let createdId = null;

    await runAsyncTest('REST API E2E: POST /assess -> GET /assessment/:id -> POST /review -> GET /report/:id', async () => {
      // 1. Submit assessment
      const assessRes = await fetch(`${baseUrl}/api/chronic/hypertension/assess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: 'PAT-E2E-HTN-01',
          systolic: 158,
          diastolic: 96,
          pulse: 82,
          headache: {
            has_headache: true,
            severity: 7,
            location: 'occipital',
            nature: 'throbbing_pulsatile',
            onset_timing: 'morning_awakening'
          },
          symptoms: ['tinnitus']
        })
      });
      assert.strictEqual(assessRes.status, 201);
      const assessData = await assessRes.json();
      createdId = assessData.assessment.assessment_id;
      assert.ok(createdId.startsWith('HV-HTN-ASM-'));

      // 2. Fetch assessment by ID
      const getRes = await fetch(`${baseUrl}/api/chronic/hypertension/assessment/${createdId}`);
      assert.strictEqual(getRes.status, 200);
      const getData = await getRes.json();
      assert.strictEqual(getData.assessment.classification.stage, 'STAGE_2_HYPERTENSION');

      // 3. Report before review must be rejected (400)
      const preRepRes = await fetch(`${baseUrl}/api/chronic/hypertension/report/${createdId}`);
      assert.strictEqual(preRepRes.status, 400);

      // 4. Review with short license must be rejected (400)
      const badRevRes = await fetch(`${baseUrl}/api/chronic/hypertension/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assessment_id: createdId, license_number: '123' })
      });
      assert.strictEqual(badRevRes.status, 400);

      // 5. Submit valid Cardiologist review
      const revRes = await fetch(`${baseUrl}/api/chronic/hypertension/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assessment_id: createdId,
          reviewer_name: 'أ.د. طارق المنشاوي',
          specialist_role: 'cardiologist',
          license_number: 'EG-EMS-61942',
          clinical_notes: 'ارتفاع ضغط مرحلة ثانية مع صداع قفوي صباحي.',
          medication_plan: 'أملوديبين 5 ملغ + فالسارتان 160 ملغ يومياً'
        })
      });
      assert.strictEqual(revRes.status, 200);
      const revData = await revRes.json();
      assert.strictEqual(revData.assessment.specialist_review.status, 'SPECIALIST_CERTIFIED');
      assert.ok(revData.assessment.security_hash && revData.assessment.security_hash.length === 64);

      // 6. Retrieve Certified Medical Report
      const repRes = await fetch(`${baseUrl}/api/chronic/hypertension/report/${createdId}`);
      assert.strictEqual(repRes.status, 200);
      const repData = await repRes.json();
      assert.ok(repData.report.report_id.startsWith('HV-REP-HTN-'));
      assert.strictEqual(repData.report.digital_signature.algorithm, 'HMAC-SHA256');
      assert.strictEqual(repData.report.digital_signature.license_number, 'EG-EMS-61942');
    });

    console.log(`\n==================================================================`);
    console.log(`🎉 ALL ${testCount} HYPERTENSION UI, ABPM & REPORT TESTS PASSED (100%)`);
    console.log(`==================================================================\n`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  process.exit(0);
})().catch((err) => {
  console.error('\n❌ Test Suite Failed:', err);
  process.exit(1);
});
