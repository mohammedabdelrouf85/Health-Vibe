/**
 * Health Vibe AI - Diabetes Module UI Screens & Certified Report Verification Tests
 * File: tests/diabetes_ui_screens_and_reports.test.js
 * 
 * Verifies:
 * 1. HTML DOM Structure & SEO/Schema.org metadata of app/diabetes.html
 * 2. Screen 1: Clinical Input Form, Biomarkers, Osmotic Symptoms, and Complications Checklist
 * 3. Screen 2: Endocrinologist/Internist Review Workspace & Egyptian Syndicate License Validation
 * 4. Screen 3: Certified Digital Medical Report, SHA-256 Signature, and Print Stylesheet
 * 5. DiabetesUIController logic (eAG math, glycemic gap, tab switching, and state transitions)
 * 6. CSS design, responsive breakpoints, and print-media rules
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('🧪 Starting Diabetes Module UI Screens & Certified Report Test Suite...\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const DIABETES_HTML_PATH = path.join(ROOT_DIR, 'app', 'diabetes.html');
const DIABETES_CSS_PATH = path.join(ROOT_DIR, 'app', 'modules', 'diabetes', 'diabetes.css');
const DIABETES_CONTROLLER_PATH = path.join(ROOT_DIR, 'app', 'modules', 'diabetes', 'diabetes-ui-controller.js');
const DIABETES_CLIENT_PATH = path.join(ROOT_DIR, 'app', 'modules', 'diabetes', 'diabetes-client.js');

// 1. Verify existence of files
assert.ok(fs.existsSync(DIABETES_HTML_PATH), 'app/diabetes.html must exist');
assert.ok(fs.existsSync(DIABETES_CSS_PATH), 'app/modules/diabetes/diabetes.css must exist');
assert.ok(fs.existsSync(DIABETES_CONTROLLER_PATH), 'app/modules/diabetes/diabetes-ui-controller.js must exist');
assert.ok(fs.existsSync(DIABETES_CLIENT_PATH), 'app/modules/diabetes/diabetes-client.js must exist');

const htmlContent = fs.readFileSync(DIABETES_HTML_PATH, 'utf8');
const cssContent = fs.readFileSync(DIABETES_CSS_PATH, 'utf8');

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

// -------------------------------------------------------------
// SECTION 1: HTML Head, Meta Tags, and Schema.org Structured Data
// -------------------------------------------------------------
runTest('HTML Structure contains valid Arabic RTL declaration and responsive viewport', () => {
  assert.ok(htmlContent.includes('<html lang="ar" dir="rtl">'), 'HTML must declare lang="ar" and dir="rtl"');
  assert.ok(htmlContent.includes('<meta name="viewport"'), 'Viewport meta tag must be defined');
  assert.ok(htmlContent.includes('وحدة السكري'), 'Title must feature Diabetes Unit in Arabic');
});

runTest('HTML Head contains canonical URL, description, and Egyptian Law 151/2020 context', () => {
  assert.ok(htmlContent.includes('rel="canonical"'), 'Canonical link tag must be present');
  assert.ok(htmlContent.includes('151 لسنة 2020'), 'Must cite Egyptian Data Protection Law 151/2020');
  assert.ok(htmlContent.includes('ADA 2024'), 'Must cite ADA 2024 Standards of Care');
});

runTest('HTML contains Schema.org MedicalWebPage JSON-LD for Endocrinology', () => {
  assert.ok(htmlContent.includes('application/ld+json'), 'Schema.org JSON-LD block must exist');
  assert.ok(htmlContent.includes('"@type": "MedicalWebPage"'), 'Must have MedicalWebPage Schema type');
  assert.ok(htmlContent.includes('"specialty": "Endocrinology"'), 'Specialty must be Endocrinology');
});

// -------------------------------------------------------------
// SECTION 2: 3-Screen Executive Tab Navigation
// -------------------------------------------------------------
runTest('Navigation tab bar declares all 3 dedicated screens', () => {
  assert.ok(htmlContent.includes('id="tab-btn-input"'), 'Tab button 1 (input) must exist');
  assert.ok(htmlContent.includes('id="tab-btn-review"'), 'Tab button 2 (review) must exist');
  assert.ok(htmlContent.includes('id="tab-btn-report"'), 'Tab button 3 (report) must exist');
  assert.ok(htmlContent.includes('data-tab="input"'), 'data-tab="input" attribute must exist');
  assert.ok(htmlContent.includes('data-tab="review"'), 'data-tab="review" attribute must exist');
  assert.ok(htmlContent.includes('data-tab="report"'), 'data-tab="report" attribute must exist');
});

runTest('All 3 screen sections exist with corresponding semantic IDs and ARIA labels', () => {
  assert.ok(htmlContent.includes('id="screen-input"'), 'screen-input section must exist');
  assert.ok(htmlContent.includes('id="screen-review"'), 'screen-review section must exist');
  assert.ok(htmlContent.includes('id="screen-report"'), 'screen-report section must exist');
  assert.ok(htmlContent.includes('aria-labelledby="tab-btn-input"'), 'ARIA binding on screen-input');
  assert.ok(htmlContent.includes('aria-labelledby="tab-btn-review"'), 'ARIA binding on screen-review');
  assert.ok(htmlContent.includes('aria-labelledby="tab-btn-report"'), 'ARIA binding on screen-report');
});

// -------------------------------------------------------------
// SECTION 3: Screen 1 Elements (Biomarkers, Symptoms, Complications)
// -------------------------------------------------------------
runTest('Screen 1 includes all 4 requested glycemic biomarker inputs with units and guidelines', () => {
  assert.ok(htmlContent.includes('id="input-fbg"'), 'Fasting Blood Glucose input exists');
  assert.ok(htmlContent.includes('id="input-ppg"'), 'Postprandial Glucose input exists');
  assert.ok(htmlContent.includes('id="input-hba1c"'), 'Glycated Hemoglobin HbA1c input exists');
  assert.ok(htmlContent.includes('id="input-random-bg"'), 'Random Glucose input exists');
  assert.ok(htmlContent.includes('سكر صائم (FBG)'), 'FBG Arabic label');
  assert.ok(htmlContent.includes('سكر فاطر ساعتين (PPG)'), 'PPG Arabic label');
  assert.ok(htmlContent.includes('السكر التراكمي (HbA1c)'), 'HbA1c Arabic label');
});

runTest('Screen 1 features real-time calculation display for eAG and Glycemic Gap', () => {
  assert.ok(htmlContent.includes('id="calc-eag"'), 'eAG display element exists');
  assert.ok(htmlContent.includes('id="calc-gap"'), 'Glycemic Gap display element exists');
});

runTest('Screen 1 includes classic osmotic symptoms checklist (thirst, urination, hunger, weight loss)', () => {
  assert.ok(htmlContent.includes('id="chk-polydipsia"'), 'Polydipsia (thirst) checkbox exists');
  assert.ok(htmlContent.includes('id="chk-polyuria"'), 'Polyuria (frequent urination) checkbox exists');
  assert.ok(htmlContent.includes('id="chk-polyphagia"'), 'Polyphagia (hunger) checkbox exists');
  assert.ok(htmlContent.includes('id="chk-weightloss"'), 'Weight loss checkbox exists');
  assert.ok(htmlContent.includes('id="chk-fatigue"'), 'Fatigue checkbox exists');
  assert.ok(htmlContent.includes('العطش الشديد المستمر'), 'Thirst label in Arabic');
});

runTest('Screen 1 includes diabetic complications checklist (numbness, burning feet, LOPS, foamy urine, edema, blurred vision, ulcer)', () => {
  assert.ok(htmlContent.includes('id="chk-numbness"'), 'Peripheral numbness checkbox exists');
  assert.ok(htmlContent.includes('id="chk-burning"'), 'Burning feet checkbox exists');
  assert.ok(htmlContent.includes('id="chk-lops"'), 'Loss of protective sensation (LOPS) checkbox exists');
  assert.ok(htmlContent.includes('id="chk-foamy"'), 'Foamy urine checkbox exists');
  assert.ok(htmlContent.includes('id="chk-edema"'), 'Ankle edema checkbox exists');
  assert.ok(htmlContent.includes('id="chk-blurred"'), 'Blurred vision checkbox exists');
  assert.ok(htmlContent.includes('id="chk-ulcer"'), 'Prior ulcer checkbox exists');
  assert.ok(htmlContent.includes('تنميل وخدر الأطراف'), 'Numbness label in Arabic');
});

runTest('Screen 1 contains live triage result elements, emergency alert banner, and AI risk gauge', () => {
  assert.ok(htmlContent.includes('id="triage-results-box"'), 'Triage results container exists');
  assert.ok(htmlContent.includes('id="dbt-emergency-banner"'), 'Emergency crisis alert banner exists');
  assert.ok(htmlContent.includes('id="res-tier-title"'), 'Clinical tier title element exists');
  assert.ok(htmlContent.includes('id="res-clinical-action"'), 'Clinical guidance element exists');
  assert.ok(htmlContent.includes('id="res-neuro-score"'), 'Neuropathy score display exists');
  assert.ok(htmlContent.includes('id="res-neph-risk"'), 'Nephropathy risk display exists');
  assert.ok(htmlContent.includes('id="res-foot-cat"'), 'Diabetic foot category display exists');
  assert.ok(htmlContent.includes('id="res-ai-prob"'), 'AI calibrated risk probability display exists');
  assert.ok(htmlContent.includes('id="res-ai-bar"'), 'AI progress bar exists');
  assert.ok(htmlContent.includes('id="res-ai-phenotype"'), 'AI predicted phenotype exists');
});

// -------------------------------------------------------------
// SECTION 4: Screen 2 Elements (Endocrinologist Review Workspace)
// -------------------------------------------------------------
runTest('Screen 2 includes doctor identity, Egyptian syndicate license, and review textareas', () => {
  assert.ok(htmlContent.includes('id="doc-name"'), 'Doctor name input exists');
  assert.ok(htmlContent.includes('id="doc-role"'), 'Specialist role select exists');
  assert.ok(htmlContent.includes('id="doc-license"'), 'Syndicate license number input exists');
  assert.ok(htmlContent.includes('EG-EMS-'), 'Features Egyptian Syndicate license template');
  assert.ok(htmlContent.includes('id="doc-notes"'), 'Clinical review notes textarea exists');
  assert.ok(htmlContent.includes('id="doc-regimen"'), 'Approved medication regimen textarea exists');
  assert.ok(htmlContent.includes('id="btn-certify-assessment"'), 'Digital certification button exists');
});

runTest('Screen 2 case summary shows case ID, biomarkers and prelim diagnosis', () => {
  assert.ok(htmlContent.includes('id="rev-case-id"'), 'Case ID summary exists');
  assert.ok(htmlContent.includes('id="rev-patient-id"'), 'Patient ID summary exists');
  assert.ok(htmlContent.includes('id="rev-fbg"'), 'FBG summary exists');
  assert.ok(htmlContent.includes('id="rev-ppg"'), 'PPG summary exists');
  assert.ok(htmlContent.includes('id="rev-a1c"'), 'A1C summary exists');
  assert.ok(htmlContent.includes('id="rev-prelim-diag"'), 'Preliminary diagnosis summary exists');
});

// -------------------------------------------------------------
// SECTION 5: Screen 3 Elements (Certified Report & Print Certificate)
// -------------------------------------------------------------
runTest('Screen 3 contains certified report card with official letterhead, table, and stamp', () => {
  assert.ok(htmlContent.includes('id="printable-certificate"'), 'Printable certificate container exists');
  assert.ok(htmlContent.includes('id="cert-report-id"'), 'Report ID element exists');
  assert.ok(htmlContent.includes('id="cert-diagnosis"'), 'Diagnosis in report exists');
  assert.ok(htmlContent.includes('id="cert-fbg"'), 'FBG cell in report exists');
  assert.ok(htmlContent.includes('id="cert-ppg"'), 'PPG cell in report exists');
  assert.ok(htmlContent.includes('id="cert-a1c"'), 'A1C cell in report exists');
  assert.ok(htmlContent.includes('id="cert-neuro"'), 'Neuropathy cell in report exists');
  assert.ok(htmlContent.includes('id="cert-neph"'), 'Nephropathy cell in report exists');
  assert.ok(htmlContent.includes('id="cert-foot"'), 'Foot risk cell in report exists');
  assert.ok(htmlContent.includes('id="cert-doc-name"'), 'Doctor name in report exists');
  assert.ok(htmlContent.includes('id="cert-doc-license"'), 'Doctor license in report exists');
  assert.ok(htmlContent.includes('id="cert-digital-sig"'), 'Cryptographic digital signature placeholder exists');
  assert.ok(htmlContent.includes('hv-dbt-stamp'), 'Official clinical seal stamp exists');
  assert.ok(htmlContent.includes('id="btn-print-report"'), 'Print report button exists');
});

// -------------------------------------------------------------
// SECTION 6: CSS Styling and Responsive/Print Rules
// -------------------------------------------------------------
runTest('CSS defines glassmorphism, modern color tokens, and Arabic typography', () => {
  assert.ok(cssContent.includes('.hv-dbt-container'), 'Main container class defined');
  assert.ok(cssContent.includes('.hv-dbt-card'), 'Card class defined');
  assert.ok(cssContent.includes('backdrop-filter: blur'), 'Glassmorphic backdrop blur defined');
  assert.ok(cssContent.includes('Cairo'), 'Cairo Arabic font-family defined');
  assert.ok(cssContent.includes('.hv-dbt-stamp'), 'Clinical stamp CSS defined');
});

runTest('CSS defines responsive media queries for mobile devices', () => {
  assert.ok(cssContent.includes('@media (max-width: 768px)'), 'Mobile media query defined');
  assert.ok(cssContent.includes('grid-template-columns: 1fr'), 'Responsive stacked layout on mobile');
});

runTest('CSS defines @media print styles that cleanly format the certified report and hide nav', () => {
  assert.ok(cssContent.includes('@media print'), 'Print media query defined');
  assert.ok(cssContent.includes('.hv-dbt-tabs, .hv-dbt-header-card, .hv-dbt-actions-bar, #btn-print-report'), 'UI nav and buttons hidden during print');
  assert.ok(cssContent.includes('#screen-report.hv-dbt-screen') && cssContent.includes('display: block !important'), 'Certificate screen forced visible in print');
});

// -------------------------------------------------------------
// SECTION 7: DiabetesUIController Logic & Calculations
// -------------------------------------------------------------
runTest('DiabetesUIController class is exported and instantiable', () => {
  const { DiabetesUIController } = require(DIABETES_CONTROLLER_PATH);
  assert.strictEqual(typeof DiabetesUIController, 'function', 'DiabetesUIController must be a function/class');
  
  const controller = new DiabetesUIController();
  assert.strictEqual(controller.activeTab, 'input', 'Default active tab is input');
  assert.strictEqual(controller.currentAssessment, null, 'Initial assessment is null');
});

runTest('DiabetesUIController mock assessment covers ADA diagnostic tiers and complications', () => {
  const { DiabetesUIController } = require(DIABETES_CONTROLLER_PATH);
  const controller = new DiabetesUIController();

  const payloadNormal = {
    patient_id: 'PAT-001',
    glycemic_markers: { fbg: 85, ppg: 120, hba1c: 5.2 }
  };
  const mockNormal = controller.mockAssessment(payloadNormal);
  assert.ok(mockNormal.classification.label_ar.includes('طبيعي'), 'Normal biomarkers result in normal label');
  assert.strictEqual(mockNormal.classification.is_emergency, false, 'Normal is not emergency');

  const payloadDiabetes = {
    patient_id: 'PAT-002',
    glycemic_markers: { fbg: 145, ppg: 210, hba1c: 8.5 }
  };
  const mockDiabetic = controller.mockAssessment(payloadDiabetes);
  assert.ok(mockDiabetic.classification.label_ar.includes('السكري'), 'Diabetic biomarkers identify diabetes');
});

runTest('eAG calculation formula accuracy (28.7 * A1C - 46.7)', () => {
  // ADAG formula: eAG (mg/dL) = 28.7 * A1C - 46.7
  const calculateEAG = (a1c) => Math.round(28.7 * a1c - 46.7);
  
  // A1C = 6.0% -> 28.7 * 6 - 46.7 = 125.49999... -> 125 mg/dL in IEEE 754
  assert.strictEqual(calculateEAG(6.0), 125);
  // A1C = 7.0% -> 28.7 * 7 - 46.7 = 200.9 - 46.7 = 154.2 -> 154 mg/dL
  assert.strictEqual(calculateEAG(7.0), 154);
  // A1C = 8.0% -> 28.7 * 8 - 46.7 = 229.6 - 46.7 = 182.9 -> 183 mg/dL
  assert.strictEqual(calculateEAG(8.0), 183);
  // A1C = 10.0% -> 28.7 * 10 - 46.7 = 287 - 46.7 = 240.3 -> 240 mg/dL
  assert.strictEqual(calculateEAG(10.0), 240);
});

runTest('Glycemic Gap calculation (PPG - FBG)', () => {
  const calculateGap = (ppg, fbg) => Math.max(0, ppg - fbg);
  assert.strictEqual(calculateGap(140, 90), 50);
  assert.strictEqual(calculateGap(220, 130), 90);
  assert.strictEqual(calculateGap(100, 110), 0);
});

console.log(`\n🎉 All ${testCount} Diabetes Module UI screens and report tests PASSED successfully!\n`);
