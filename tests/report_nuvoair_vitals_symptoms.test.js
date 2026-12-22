/**
 * NuvoAir Medical™ Clinical Vitals & Symptoms Summary Test Suite
 * Benchmark: NuvoAir Medical Respiratory Protocol • ISO 13485 / ATS/ERS Standards
 * 
 * Verifies P1 MVP Feature:
 * 1. Renders .nuvoair-vitals-symptoms-card container with accessible semantics and branding
 * 2. Renders SpO2 hero metric card with clinical tiering (Normal, Caution, Critical) and gauge
 * 3. Renders Respiratory Rate (RR) hero metric card with bpm units and clinical ranges
 * 4. Renders Body Temperature hero metric card with Celsius, Fahrenheit, and status
 * 5. Renders clean, high-legibility clinical symptoms table (.nuvoair-symptoms-table)
 * 6. Maps patient symptoms to color-coded severity pills (None, Mild, Moderate, Severe, Critical)
 * 7. Wraps all numbers and scientific units (% , bpm, °C) in <bdi class="bidi-isolate" dir="ltr">
 * 8. Displays clinical risk triggers and prior exposure strip (Asthma/COPD, infection, medications)
 * 9. Medical QA validation engine (validateNuvoAirVitalsAndSymptomsSummary) enforces structural compliance
 * 10. Handles missing / unrecorded vitals gracefully with 'Not Recorded' / 'غير مسجل' fallback
 */

const assert = require('assert');
const reportsUI = require('../app/modules/reports/reports-ui');

console.log('\n===============================================================================');
console.log('  NuvoAir Medical™ Clinical Vitals & Symptoms Summary Automated Tests');
console.log('===============================================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log('  [PASS] Test ' + totalTests + ': ' + name);
  } catch (err) {
    console.error('  [FAIL] Test ' + totalTests + ': ' + name);
    console.error('         ' + err.message);
    if (err.stack) {
      console.error('         ' + err.stack.split('\n').slice(1, 4).join('\n         '));
    }
  }
}

const mockClinicalRecord = {
  id: 'case_nuvoair_01',
  patientName: 'أحمد محمود العبدالله',
  submittedAt: '2026-10-27T03:15:00.000Z',
  vitals: {
    spO2: 93,
    respiratoryRate: 24,
    temperature: 38.2,
    pulse: 88
  },
  symptoms: {
    breathingDifficulty: 'moderate',
    coughLevel: 'mild',
    chestPain: 'mild',
    duration: '3 أيام',
    progression: 'تفاقم تدريجي عند بذل مجهود مع ضيق تنفس ليلي'
  },
  asthmaCopd: 'تاريخ حساسية صدرية موسمية بدون سدة رئوية مزمنة',
  infection: 'التهاب شعبي خفيف منذ أسبوعين',
  currentMedications: 'بخاخ فنتولين (سالبوتامول) عند اللزوم',
  patientNotes: 'يشكو من صعوبة في صعود الدرج وإجهاد سريع'
};

// Test 1: Container and accessible semantics
runTest('Renders .nuvoair-vitals-symptoms-card container with accessible semantics and branding', function () {
  const htmlAr = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockClinicalRecord, { language: 'ar' });
  assert(htmlAr.indexOf('class="nuvoair-vitals-symptoms-card nuvoair-ar"') !== -1, 'Must contain .nuvoair-vitals-symptoms-card.nuvoair-ar');
  assert(htmlAr.indexOf('dir="rtl"') !== -1, 'Arabic must have dir="rtl"');
  assert(htmlAr.indexOf('role="region"') !== -1, 'Must have role="region"');
  assert(htmlAr.indexOf('data-testid="nuvoair-vitals-symptoms-summary"') !== -1, 'Must have data-testid');
  assert(htmlAr.indexOf('NuvoAir Medical™') !== -1, 'Must contain NuvoAir Medical brand badge');

  const htmlEn = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockClinicalRecord, { language: 'en' });
  assert(htmlEn.indexOf('class="nuvoair-vitals-symptoms-card nuvoair-en"') !== -1, 'Must contain .nuvoair-vitals-symptoms-card.nuvoair-en');
  assert(htmlEn.indexOf('dir="ltr"') !== -1, 'English must have dir="ltr"');
});

// Test 2: SpO2 Hero Card & Clinical Tiering
runTest('Renders SpO2 hero metric card with clinical tiering and gauge', function () {
  const html = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockClinicalRecord, { language: 'ar' });
  assert(html.indexOf('data-vital="spo2"') !== -1, 'Must contain data-vital="spo2"');
  assert(html.indexOf('93') !== -1, 'Must display SpO2 value 93');
  assert(html.indexOf('%') !== -1, 'Must display percent symbol');
  assert(html.indexOf('status-caution') !== -1, '93% SpO2 should trigger status-caution (Mild Hypoxia)');
  assert(html.indexOf('نقص أكسجة طفيف') !== -1, 'Must contain Arabic hypoxia warning');
  assert(html.indexOf('nuvoair-gauge-track') !== -1, 'Must render mini visual gauge track');

  // Test Normal SpO2
  const normalRecord = Object.assign({}, mockClinicalRecord, { vitals: { spO2: 98, respiratoryRate: 16, temperature: 36.8 } });
  const htmlNormal = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(normalRecord, { language: 'en' });
  assert(htmlNormal.indexOf('status-normal') !== -1, '98% SpO2 must be status-normal');
  assert(htmlNormal.indexOf('Normal &amp; Reassuring') !== -1 || htmlNormal.indexOf('Normal & Reassuring') !== -1, 'Must state Normal');

  // Test Critical SpO2 (<90%)
  const criticalRecord = Object.assign({}, mockClinicalRecord, { vitals: { spO2: 87, respiratoryRate: 32, temperature: 39.1 } });
  const htmlCrit = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(criticalRecord, { language: 'en' });
  assert(htmlCrit.indexOf('status-critical') !== -1, '87% SpO2 must be status-critical');
  assert(htmlCrit.indexOf('Severe Hypoxemia') !== -1, 'Must state Severe Hypoxemia');
});

// Test 3: Respiratory Rate Hero Card
runTest('Renders Respiratory Rate (RR) hero metric card with bpm units and clinical ranges', function () {
  const html = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockClinicalRecord, { language: 'ar' });
  assert(html.indexOf('data-vital="respiratoryRate"') !== -1, 'Must contain data-vital="respiratoryRate"');
  assert(html.indexOf('24') !== -1, 'Must display RR value 24');
  assert(html.indexOf('نفس/د') !== -1, 'Must display Arabic breaths/min unit');
  assert(html.indexOf('Ref: <bdi class="bidi-isolate" dir="ltr">12 - 20</bdi>') !== -1, 'Must display clinical reference range');
  assert(html.indexOf('تسارع تنفسي') !== -1, '24 bpm must be classified as Tachypnea');
});

// Test 4: Body Temperature Hero Card
runTest('Renders Body Temperature hero metric card with Celsius, Fahrenheit, and status', function () {
  const html = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockClinicalRecord, { language: 'ar' });
  assert(html.indexOf('data-vital="temperature"') !== -1, 'Must contain data-vital="temperature"');
  assert(html.indexOf('38.2') !== -1, 'Must display 38.2');
  assert(html.indexOf('°C') !== -1, 'Must display Celsius unit');
  assert(html.indexOf('100.8 °F') !== -1, 'Must compute and display Fahrenheit equivalent');
  assert(html.indexOf('حمى طفيفة') !== -1 || html.indexOf('Subfebrile') !== -1, '38.2°C must indicate fever');
});

// Test 5: Clean Symptoms Table Structure
runTest('Renders clean, high-legibility clinical symptoms table (.nuvoair-symptoms-table)', function () {
  const html = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockClinicalRecord, { language: 'ar' });
  assert(html.indexOf('class="nuvoair-symptoms-table"') !== -1, 'Must render table with class nuvoair-symptoms-table');
  assert(html.indexOf('data-testid="nuvoair-symptoms-table"') !== -1, 'Must have data-testid');
  assert(html.indexOf('data-symptom="dyspnea"') !== -1, 'Must include dyspnea row');
  assert(html.indexOf('data-symptom="cough"') !== -1, 'Must include cough row');
  assert(html.indexOf('data-symptom="chestPain"') !== -1, 'Must include chestPain row');
  assert(html.indexOf('تفاقم تدريجي عند بذل مجهود') !== -1, 'Must display progression text');
});

// Test 6: Color-coded severity pills
runTest('Maps patient symptoms to color-coded severity pills', function () {
  const html = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockClinicalRecord, { language: 'en' });
  assert(html.indexOf('severity-pill severity-moderate') !== -1, 'Moderate dyspnea must have severity-moderate pill');
  assert(html.indexOf('Moderate (Grade 2)') !== -1, 'Must display Grade 2');
  assert(html.indexOf('severity-pill severity-mild') !== -1, 'Mild cough must have severity-mild pill');
});

// Test 7: BiDi isolation
runTest('Wraps all numbers and scientific units (% , bpm, °C) in <bdi class="bidi-isolate" dir="ltr">', function () {
  const html = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockClinicalRecord, { language: 'ar' });
  assert(html.indexOf('<bdi class="bidi-isolate" dir="ltr">93</bdi>') !== -1, 'SpO2 value must be in LTR bidi');
  assert(html.indexOf('<bdi class="bidi-isolate" dir="ltr">%</bdi>') !== -1, 'Percent symbol must be in LTR bidi');
  assert(html.indexOf('<bdi class="bidi-isolate" dir="ltr">24</bdi>') !== -1, 'RR value must be in LTR bidi');
  assert(html.indexOf('<bdi class="bidi-isolate" dir="ltr">38.2</bdi>') !== -1, 'Temp value must be in LTR bidi');
  assert(html.indexOf('<bdi class="bidi-isolate" dir="ltr">°C</bdi>') !== -1, 'Celsius unit must be in LTR bidi');
});

// Test 8: Clinical Risk Triggers strip
runTest('Displays clinical risk triggers and prior exposure strip', function () {
  const html = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockClinicalRecord, { language: 'ar' });
  assert(html.indexOf('تاريخ حساسية صدرية موسمية') !== -1, 'Must display Asthma/COPD history');
  assert(html.indexOf('التهاب شعبي خفيف') !== -1, 'Must display recent infection');
  assert(html.indexOf('بخاخ فنتولين') !== -1, 'Must display current inhalers');
  assert(html.indexOf('يشكو من صعوبة في صعود الدرج') !== -1, 'Must display patient notes');
});

// Test 9: Medical QA validation engine
runTest('Medical QA validation engine enforces structural compliance', function () {
  const html = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockClinicalRecord, { language: 'ar' });
  const validation = reportsUI.validateNuvoAirVitalsAndSymptomsSummary(html);
  assert.strictEqual(validation.isValid, true, 'Validation should pass for complete record');
  assert.strictEqual(validation.errors.length, 0, 'No validation errors expected');
  assert.strictEqual(validation.vitalsTriage.hasSpo2, true, 'Should detect SpO2');
  assert.strictEqual(validation.vitalsTriage.hasRr, true, 'Should detect RR');
  assert.strictEqual(validation.vitalsTriage.hasTemp, true, 'Should detect Temp');

  // Test invalid HTML
  const badValidation = reportsUI.validateNuvoAirVitalsAndSymptomsSummary('<div>Missing everything</div>');
  assert.strictEqual(badValidation.isValid, false, 'Should fail for empty markup');
  assert(badValidation.errors.length >= 4, 'Should list missing required components');
});

// Test 10: Graceful unrecorded fallback
runTest('Handles missing / unrecorded vitals gracefully with fallback', function () {
  const sparseRecord = {
    id: 'case_sparse_01',
    vitals: {}
  };
  const htmlAr = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(sparseRecord, { language: 'ar' });
  assert(htmlAr.indexOf('غير مسجل') !== -1, 'Must fallback to غير مسجل');
  assert(htmlAr.indexOf('--') !== -1, 'Must display placeholder --');

  const htmlEn = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(sparseRecord, { language: 'en' });
  assert(htmlEn.indexOf('Not Recorded') !== -1, 'Must fallback to Not Recorded');
});

console.log('\n-------------------------------------------------------------------------------');
console.log('  NuvoAir Core Tests Completed: ' + passedTests + ' / ' + totalTests + ' passed.');
console.log('-------------------------------------------------------------------------------\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
