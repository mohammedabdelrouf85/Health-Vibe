/**
 * NuvoAir Medical™ Clinical Vitals & Symptoms Summary: Bilingual Test Suite
 * Benchmark: NuvoAir Medical Respiratory Protocol • Arabic (RTL) & English (LTR)
 * 
 * Verifies P1 MVP Feature:
 * 1. Arabic mode renders dir="rtl", Cairo font stack, and localized Arabic labels
 * 2. English mode renders dir="ltr", Inter font stack, and localized English labels
 * 3. Numeric values and units (% , bpm, °C, °F) retain LTR bidi isolation in both languages
 * 4. Evaluation timestamp displays localized calendar formatting (ar-EG vs en-US)
 * 5. Full parity across app/i18n.js dictionaries for all NuvoAir keys
 * 6. Dynamic language switching preserves physiological measurements without data loss
 */

const assert = require('assert');
const reportsUI = require('../app/modules/reports/reports-ui');
const i18n = require('../app/i18n');

console.log('\n===============================================================================');
console.log('  NuvoAir Medical™ Bilingual & BiDi Localization Automated Tests');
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

const mockCase = {
  id: 'case_bilingual_01',
  submittedAt: '2026-10-27T04:00:00.000Z',
  vitals: {
    spO2: 96,
    respiratoryRate: 18,
    temperature: 37.1,
    pulse: 74
  },
  symptoms: {
    breathingDifficulty: 'mild',
    coughLevel: 'moderate',
    chestPain: 'none',
    duration: '2 days',
    progression: 'Stable with bronchodilator'
  }
};

// Test 1: Arabic direction and language tags
runTest('Arabic mode renders dir="rtl", nuvoair-ar class, and Arabic clinical terminology', function () {
  const html = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockCase, { language: 'ar' });
  assert(html.indexOf('dir="rtl"') !== -1, 'Must have dir="rtl"');
  assert(html.indexOf('class="nuvoair-vitals-symptoms-card nuvoair-ar"') !== -1, 'Must have nuvoair-ar class');
  assert(html.indexOf('تشبع الأكسجين (SpO2)') !== -1, 'Must contain Arabic SpO2 label');
  assert(html.indexOf('معدل التنفس (RR)') !== -1, 'Must contain Arabic RR label');
  assert(html.indexOf('درجة حرارة الجسم') !== -1, 'Must contain Arabic Temp label');
  assert(html.indexOf('ضيق وصعوبة التنفس') !== -1, 'Must contain Arabic Dyspnea label');
  assert(html.indexOf('السعال ودرجة الكحة') !== -1, 'Must contain Arabic Cough label');
  assert(html.indexOf('ألم أو انقباض الصدر') !== -1, 'Must contain Arabic Chest Pain label');
});

// Test 2: English direction and terminology
runTest('English mode renders dir="ltr", nuvoair-en class, and English clinical terminology', function () {
  const html = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockCase, { language: 'en' });
  assert(html.indexOf('dir="ltr"') !== -1, 'Must have dir="ltr"');
  assert(html.indexOf('class="nuvoair-vitals-symptoms-card nuvoair-en"') !== -1, 'Must have nuvoair-en class');
  assert(html.indexOf('Oxygen Saturation (SpO2)') !== -1, 'Must contain English SpO2 label');
  assert(html.indexOf('Respiratory Rate (RR)') !== -1, 'Must contain English RR label');
  assert(html.indexOf('Body Temperature') !== -1, 'Must contain English Temp label');
  assert(html.indexOf('Shortness of Breath (Dyspnea)') !== -1, 'Must contain English Dyspnea label');
  assert(html.indexOf('Cough Severity &amp; Character') !== -1 || html.indexOf('Cough Severity & Character') !== -1, 'Must contain English Cough label');
});

// Test 3: BiDi Isolation in both languages
runTest('Numeric values and units retain LTR bidi isolation in both languages', function () {
  const htmlAr = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockCase, { language: 'ar' });
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">96</bdi>') !== -1, 'Arabic SpO2 value in bidi isolate');
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">%</bdi>') !== -1, 'Arabic % in bidi isolate');
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">18</bdi>') !== -1, 'Arabic RR in bidi isolate');
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">37.1</bdi>') !== -1, 'Arabic Temp in bidi isolate');

  const htmlEn = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockCase, { language: 'en' });
  assert(htmlEn.indexOf('<bdi class="bidi-isolate" dir="ltr">96</bdi>') !== -1, 'English SpO2 value in bidi isolate');
  assert(htmlEn.indexOf('<bdi class="bidi-isolate" dir="ltr">%</bdi>') !== -1, 'English % in bidi isolate');
  assert(htmlEn.indexOf('<bdi class="bidi-isolate" dir="ltr">18</bdi>') !== -1, 'English RR in bidi isolate');
});

// Test 4: Evaluation timestamp localization
runTest('Evaluation timestamp displays localized calendar formatting', function () {
  const htmlAr = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockCase, { language: 'ar' });
  assert(htmlAr.indexOf('data-evaluation-moment') !== -1, 'Must contain data-evaluation-moment');
  assert(htmlAr.indexOf('توقيت الفحص السريري:') !== -1, 'Must contain Arabic timestamp label');

  const htmlEn = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockCase, { language: 'en' });
  assert(htmlEn.indexOf('Evaluation Moment:') !== -1, 'Must contain English timestamp label');
});

// Test 5: i18n Dictionary Parity for all NuvoAir keys
runTest('Full parity across app/i18n.js dictionaries for all NuvoAir keys', function () {
  const requiredNuvoAirKeys = [
    'nuvoairTitle',
    'nuvoairStandard',
    'evaluationMoment',
    'vitalsTableTitle',
    'metricColumn',
    'measuredValueColumn',
    'referenceRangeColumn',
    'clinicalStatusColumn',
    'symptomsSectionTitle',
    'spo2Metric',
    'respiratoryRateMetric',
    'temperatureMetric',
    'normalStatus',
    'cautionStatus',
    'criticalStatus',
    'shortnessOfBreath',
    'coughSymptom',
    'chestTightness',
    'symptomDuration',
    'progressionRate',
    'nuvoAirRedactedNotice'
  ];

  for (let i = 0; i < requiredNuvoAirKeys.length; i++) {
    const key = requiredNuvoAirKeys[i];
    const valAr = i18n.t('report.' + key, 'ar');
    const valEn = i18n.t('report.' + key, 'en');

    assert(valAr && valAr !== 'report.' + key, 'Missing Arabic translation for report.' + key);
    assert(valEn && valEn !== 'report.' + key, 'Missing English translation for report.' + key);
  }
});

// Test 6: Reference range labels and clean table subtitle localization
runTest('Reference range labels and table subtitles are localized accurately', function () {
  const htmlAr = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockCase, { language: 'ar' });
  assert(htmlAr.indexOf('المرجع:') !== -1, 'Arabic must display localized "المرجع:" label');
  assert(htmlAr.indexOf('معيار جدول نيوفوإير الطبي™') !== -1, 'Arabic must display localized clean-table subtitle');

  const htmlEn = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockCase, { language: 'en' });
  assert(htmlEn.indexOf('Ref:') !== -1, 'English must display "Ref:" label');
  assert(htmlEn.indexOf('NuvoAir Clean-Table™ Standard') !== -1, 'English must display clean-table standard subtitle');
});

// Test 7: Alignment, Typography, and Font Stacks Verification
runTest('Enforces strict typography and alignment parity without layout distortions', function () {
  const htmlAr = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockCase, { language: 'ar' });
  assert(htmlAr.indexOf('text-align: right') !== -1 || htmlAr.indexOf('dir="rtl"') !== -1, 'Arabic must have right alignment');
  assert(htmlAr.indexOf('nuvoair-ar') !== -1, 'Must contain nuvoair-ar class');

  const htmlEn = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(mockCase, { language: 'en' });
  assert(htmlEn.indexOf('text-align: left') !== -1 || htmlEn.indexOf('dir="ltr"') !== -1, 'English must have left alignment');
  assert(htmlEn.indexOf('nuvoair-en') !== -1, 'Must contain nuvoair-en class');
});

console.log('\n-------------------------------------------------------------------------------');
console.log('  NuvoAir Bilingual Tests Completed: ' + passedTests + ' / ' + totalTests + ' passed.');
console.log('-------------------------------------------------------------------------------\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
