/**
 * tests/report_practo_bilingual.test.js
 *
 * Comprehensive Bilingual (Arabic RTL & English LTR) Rendering & Typographic Parity Test Suite
 * Feature: Chronic Medications & Inhalers Ledger (سجل الأدوية المزمنة والبخاخات التنفسية)
 * Benchmark: Practo Ray™ Medical Practice Management & Patient Records
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');

// Mock browser globals for reports-ui.js
if (typeof window === 'undefined') {
  global.window = {};
}
if (typeof document === 'undefined') {
  global.document = {
    createElement: function (tag) {
      return { tagName: tag, innerHTML: '', style: {}, setAttribute: function () {}, appendChild: function () {} };
    }
  };
}

var reportsUI = require('../app/modules/reports/reports-ui.js');
var backendService = require('../backend/report-generation-service.js');
var i18n = require('../app/i18n.js');

var sampleMedicationsData = {
  patientId: 'patient_practo_bilingual_01',
  patientName: 'سارة خالد المنصوري',
  patientNameEn: 'Sarah Khaled Al-Mansoor',
  patientMrn: 'PRAC-MRN-99812',
  reconciliationDate: '2026-11-15',
  reconciledByDoctor: 'د. طارق الحكيم',
  reconciledByDoctorEn: 'Dr. Tariq Al-Hakeem',
  doctorLicenseNumber: 'SA-MD-44821',
  overallAdherenceRate: 94,
  clinicalSummaryAr: 'المريض منتظم على بخاخ بوديسونيد/فورموتيرول مرتين يومياً مع تحسن ملحوظ في سعة التنفس.',
  clinicalSummaryEn: 'Patient demonstrates 94% overall compliance with maintenance ICS/LABA and low rescue inhaler dependency.',
  medications: [
    {
      id: 'med_01',
      genericName: 'Budesonide / Formoterol',
      genericNameAr: 'بوديسونيد / فورموتيرول',
      brandName: 'Symbicort Turbuhaler',
      brandNameAr: 'سيمبيكورت تيربوهالر',
      category: 'controller_inhaler',
      dosageStrength: '160 / 4.5 mcg',
      frequency: 'twice_daily',
      frequencyAr: 'مرتين يومياً (صباحاً ومساءً)',
      frequencyEn: 'Twice daily (Morning & Evening)',
      route: 'Inhalation (Oral)',
      routeAr: 'استنشاق عن طريق الفم',
      startDate: '2026-01-10',
      nextRefillDate: '2026-12-05',
      adherencePercentage: 96,
      prescribedBy: 'د. طارق الحكيم',
      prescribedByEn: 'Dr. Tariq Al-Hakeem',
      specialInstructions: 'مضمضة الفم جيداً بالماء بعد كل استنشاق لتجنب الفطريات الفموية.',
      specialInstructionsEn: 'Rinse mouth thoroughly with water after inhalation to prevent oral candidiasis.',
      isActive: true
    },
    {
      id: 'med_02',
      genericName: 'Salbutamol (Albuterol)',
      genericNameAr: 'سالبوتامول (ألبوتيرول)',
      brandName: 'Ventolin Inhaler',
      brandNameAr: 'فنتولين بخاخ',
      category: 'rescue_inhaler',
      dosageStrength: '100 mcg',
      frequency: 'as_needed',
      frequencyAr: 'عند اللزوم (بختان عند ضيق التنفس)',
      frequencyEn: 'As needed (2 puffs for acute shortness of breath)',
      route: 'Inhalation (Oral)',
      routeAr: 'استنشاق فوري',
      startDate: '2025-11-01',
      nextRefillDate: '2026-12-20',
      adherencePercentage: 92,
      prescribedBy: 'د. طارق الحكيم',
      prescribedByEn: 'Dr. Tariq Al-Hakeem',
      specialInstructions: 'استخدام أنبوبة مباعدة (Spacer) لأقصى كفاءة امتصاص.',
      specialInstructionsEn: 'Use spacer chamber for maximal drug delivery into lower airways.',
      isActive: true
    },
    {
      id: 'med_03',
      genericName: 'Montelukast Sodium',
      genericNameAr: 'مونتيلوكاست صوديوم',
      brandName: 'Singulair',
      brandNameAr: 'سينجولير',
      category: 'oral_tablet',
      dosageStrength: '10 mg',
      frequency: 'once_daily_evening',
      frequencyAr: 'قرص واحد مساءً قبل النوم',
      frequencyEn: 'Once daily in the evening before sleep',
      route: 'Oral Tablet',
      routeAr: 'قرص فموي',
      startDate: '2026-03-01',
      nextRefillDate: '2026-12-01',
      adherencePercentage: 95,
      prescribedBy: 'د. طارق الحكيم',
      prescribedByEn: 'Dr. Tariq Al-Hakeem',
      specialInstructions: 'يؤخذ ليلاً بانتظام.',
      specialInstructionsEn: 'Take consistently at bedtime.',
      isActive: true
    }
  ]
};

var testsPassed = 0;
var totalTests = 12;

function runTest(testName, fn) {
  try {
    fn();
    console.log('  PASS: ' + testName);
    testsPassed++;
  } catch (err) {
    console.error('  FAIL: ' + testName);
    console.error('        ' + err.message);
    throw err;
  }
}

console.log('Running HealthVibe Bilingual Rendering & Typographic Parity Test Suite...');

// PRAC-BI-01: Arabic clinical and medication terminology matches Practo Ray standard
runTest('PRAC-BI-01: Arabic clinical terminology conforms to HealthVibe medical standard', function () {
  var htmlAr = reportsUI.renderPractoMedicationsSection(sampleMedicationsData, false);
  assert.ok(htmlAr.indexOf('سجل الأدوية المزمنة والبخاخات التنفسية') !== -1, 'Must include Arabic section header');
  assert.ok(htmlAr.indexOf('بخاخ وقائي مستمر') !== -1, 'Must include Arabic controller category');
  assert.ok(htmlAr.indexOf('بخاخ إسعافي سريع') !== -1, 'Must include Arabic rescue category');
  assert.ok(htmlAr.indexOf('أقراص فموية') !== -1, 'Must include Arabic oral tablet category');
  assert.ok(htmlAr.indexOf('مضمضة الفم جيداً') !== -1, 'Must include Arabic clinical instructions');
  assert.ok(htmlAr.indexOf('معدل الالتزام') !== -1, 'Must render overall adherence in Arabic');
});

// PRAC-BI-02: English clinical and medication terminology matches Practo Ray standard
runTest('PRAC-BI-02: English clinical terminology conforms to HealthVibe medical standard', function () {
  var htmlEn = reportsUI.renderPractoMedicationsSection(sampleMedicationsData, true);
  assert.ok(htmlEn.indexOf('HealthVibe Chronic Medications & Inhalers Ledger') !== -1, 'Must include English header');
  assert.ok(htmlEn.indexOf('Controller Inhaler') !== -1, 'Must include English controller category');
  assert.ok(htmlEn.indexOf('Rescue Inhaler') !== -1, 'Must include English rescue category');
  assert.ok(htmlEn.indexOf('Oral Tablet') !== -1, 'Must include English oral tablet category');
  assert.ok(htmlEn.indexOf('Overall Adherence') !== -1, 'Must include English overall adherence');
  assert.ok(htmlEn.indexOf('Rinse mouth thoroughly') !== -1, 'Must include English special instructions');
});

// PRAC-BI-03: Arabic directionality & typography applies dir="rtl", lang="ar", .practo-ar, and Cairo/Tajawal font stack
runTest('PRAC-BI-03: Arabic directionality and Cairo/Tajawal typography are correctly applied', function () {
  var htmlAr = reportsUI.renderPractoMedicationsSection(sampleMedicationsData, false);
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, 'Arabic section must have dir="rtl"');
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, 'Arabic section must have lang="ar"');
  assert.ok(htmlAr.indexOf('practo-ar') !== -1, 'Arabic section must have .practo-ar class');
  assert.ok(htmlAr.indexOf('font-family: \'Cairo\', \'Tajawal\'') !== -1, 'Must enforce Cairo/Tajawal typography');
});

// PRAC-BI-04: English directionality & typography applies dir="ltr", lang="en", .practo-en, and Inter/Roboto font stack
runTest('PRAC-BI-04: English directionality and Inter/Roboto typography are correctly applied', function () {
  var htmlEn = reportsUI.renderPractoMedicationsSection(sampleMedicationsData, true);
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, 'English section must have dir="ltr"');
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, 'English section must have lang="en"');
  assert.ok(htmlEn.indexOf('practo-en') !== -1, 'English section must have .practo-en class');
  assert.ok(htmlEn.indexOf('font-family: \'Inter\', \'Roboto\'') !== -1, 'Must enforce Inter/Roboto typography');
});

// PRAC-BI-05: Mobile card grid and reconciliation table directionality adapt cleanly to RTL/LTR without text clipping
runTest('PRAC-BI-05: Mobile card grid and table adapt cleanly to RTL and LTR without text clipping', function () {
  var htmlAr = reportsUI.renderPractoMedicationsSection(sampleMedicationsData, false);
  var htmlEn = reportsUI.renderPractoMedicationsSection(sampleMedicationsData, true);

  assert.ok(htmlAr.indexOf('practo-medication-card') !== -1 || htmlAr.indexOf('practo-medications-grid') !== -1, 'Arabic must contain responsive cards container');
  assert.ok(htmlEn.indexOf('practo-medication-card') !== -1 || htmlEn.indexOf('practo-medications-grid') !== -1, 'English must contain responsive cards container');
  assert.ok(htmlAr.indexOf('practo-reconciliation-table') !== -1, 'Arabic must contain table container');
  assert.ok(htmlEn.indexOf('practo-reconciliation-table') !== -1, 'English must contain table container');

  // Verify CSS contains overflow protection and text clipping prevention
  var cssPath = path.join(__dirname, '..', 'app', 'styles.css');
  var cssContent = fs.readFileSync(cssPath, 'utf8');
  assert.ok(cssContent.indexOf('.practo-medications-section') !== -1, 'CSS must have .practo-medications-section');
  assert.ok(cssContent.indexOf('word-break: break-word') !== -1, 'CSS must prevent word clipping');
});

// PRAC-BI-06: BiDi isolation isolates start dates and refill dates preventing numeric flipping
runTest('PRAC-BI-06: BiDi isolation isolates dates preventing numeric flipping in RTL', function () {
  var htmlAr = reportsUI.renderPractoMedicationsSection(sampleMedicationsData, false);
  assert.ok(htmlAr.indexOf('<bdi class="practo-bidi-token">2026-01-10</bdi>') !== -1, 'Start date must be wrapped in <bdi>');
  assert.ok(htmlAr.indexOf('<bdi class="practo-bidi-token">2026-12-05</bdi>') !== -1, 'Refill date must be wrapped in <bdi>');
});

// PRAC-BI-07: BiDi isolation isolates MRN and doctor license codes
runTest('PRAC-BI-07: BiDi isolation isolates alphanumeric MRN and doctor license codes', function () {
  var htmlAr = reportsUI.renderPractoMedicationsSection(sampleMedicationsData, false);
  assert.ok(htmlAr.indexOf('<bdi class="practo-bidi-token">PRAC-MRN-99812</bdi>') !== -1, 'MRN must be wrapped in <bdi>');
  assert.ok(htmlAr.indexOf('<bdi class="practo-bidi-token">SA-MD-44821</bdi>') !== -1, 'Doctor license must be wrapped in <bdi>');
});

// PRAC-BI-08: BiDi isolation isolates dosage strengths (e.g. 160 / 4.5 mcg) and adherence rates
runTest('PRAC-BI-08: BiDi isolation isolates dosage strengths and adherence percentages', function () {
  var htmlAr = reportsUI.renderPractoMedicationsSection(sampleMedicationsData, false);
  assert.ok(htmlAr.indexOf('<bdi class="practo-bidi-token">160 / 4.5 mcg</bdi>') !== -1, 'Combination inhaler dosage must be isolated');
  assert.ok(htmlAr.indexOf('<bdi class="practo-bidi-token">100 mcg</bdi>') !== -1, 'Rescue inhaler dosage must be isolated');
  assert.ok(htmlAr.indexOf('<bdi class="practo-bidi-token">10 mg</bdi>') !== -1, 'Oral tablet dosage must be isolated');
  assert.ok(htmlAr.indexOf('<bdi class="practo-bidi-token">94 %</bdi>') !== -1, 'Overall adherence % must be isolated');
  assert.ok(htmlAr.indexOf('<bdi class="practo-bidi-token">96 %</bdi>') !== -1, 'Specific adherence % must be isolated');
});

// PRAC-BI-09: 100% Translation key parity in app/i18n.js between Arabic and English Practo catalog
runTest('PRAC-BI-09: Translation key parity exists between Arabic and English catalogs for HealthVibe', function () {
  var practoKeys = [
    'practoMedicationsTitle',
    'practoMedicationsSubtitle',
    'practoGovernanceBadge',
    'practoTotalMeds',
    'practoActiveInhalers',
    'practoAdherenceScore',
    'practoBrandGeneric',
    'practoDosageStrength',
    'practoScheduleTiming',
    'practoRoute',
    'practoPrescribingDoctor',
    'practoRefillStatus',
    'practoSpecialInstructions',
    'practoCategoryController',
    'practoCategoryRescue',
    'practoCategoryOral',
    'practoCategoryNebulizer',
    'practoCategoryBiologic',
    'practoRinseMouthNotice'
  ];

  var arCatalog = (i18n.translations && i18n.translations.ar && i18n.translations.ar.report) ? i18n.translations.ar.report : null;
  var enCatalog = (i18n.translations && i18n.translations.en && i18n.translations.en.report) ? i18n.translations.en.report : null;

  assert.ok(arCatalog, 'Arabic translation catalog for reports must exist');
  assert.ok(enCatalog, 'English translation catalog for reports must exist');

  for (var i = 0; i < practoKeys.length; i++) {
    var key = practoKeys[i];
    assert.ok(arCatalog[key], 'Key "' + key + '" must exist in Arabic catalog');
    assert.ok(enCatalog[key], 'Key "' + key + '" must exist in English catalog');
    assert.notStrictEqual(arCatalog[key], enCatalog[key], 'Arabic and English translations should differ for "' + key + '"');
  }
});

// PRAC-BI-10: Dynamic language switching toggles layout direction, classes, and fonts without text clipping
runTest('PRAC-BI-10: Dynamic language switching toggles layout direction and typography seamlessly', function () {
  var renderedAr = reportsUI.renderPractoMedicationsSection(sampleMedicationsData, false);
  var renderedEn = reportsUI.renderPractoMedicationsSection(sampleMedicationsData, true);

  assert.notStrictEqual(renderedAr, renderedEn, 'RTL and LTR outputs must differ');
  assert.ok(renderedAr.indexOf('dir="rtl"') !== -1 && renderedEn.indexOf('dir="ltr"') !== -1, 'Direction must toggle');
  assert.ok(renderedAr.indexOf('practo-ar') !== -1 && renderedEn.indexOf('practo-en') !== -1, 'Class names must toggle');
  assert.ok(renderedAr.indexOf('سيمبيكورت') !== -1 && renderedEn.indexOf('Symbicort') !== -1, 'Brand names must render in matching language');
});

// PRAC-BI-11: Backend standalone HTML compilation maintains bilingual equivalence
runTest('PRAC-BI-11: Backend standalone HTML compilation maintains bilingual equivalence', function () {
  var backendHtmlAr = backendService.buildBackendPractoMedicationsSection(sampleMedicationsData, false);
  var backendHtmlEn = backendService.buildBackendPractoMedicationsSection(sampleMedicationsData, true);

  assert.ok(backendHtmlAr.indexOf('dir="rtl"') !== -1, 'Backend Arabic must have dir="rtl"');
  assert.ok(backendHtmlEn.indexOf('dir="ltr"') !== -1, 'Backend English must have dir="ltr"');
  assert.ok(backendHtmlAr.indexOf('سجل الأدوية المزمنة والبخاخات التنفسية') !== -1, 'Backend Arabic must have correct title');
  assert.ok(backendHtmlEn.indexOf('HealthVibe Chronic Medications & Inhalers Ledger') !== -1, 'Backend English must have correct title');
  assert.ok(backendHtmlAr.indexOf('<bdi class="practo-bidi-token">') !== -1, 'Backend Arabic must preserve BiDi tokens');
  assert.ok(backendHtmlEn.indexOf('<bdi class="practo-bidi-token">') !== -1, 'Backend English must preserve BiDi tokens');
});

// PRAC-BI-12: Full cross-platform responsive & typographic parity across Android, iOS, Windows, and Print
runTest('PRAC-BI-12: Cross-platform simulation validates typographic integrity across platforms', function () {
  var platforms = ['android', 'ios', 'windows', 'print'];
  for (var i = 0; i < platforms.length; i++) {
    var p = platforms[i];
    var simAr = reportsUI.simulatePractoMedicationsPlatformRendering(sampleMedicationsData, p);
    assert.strictEqual(simAr.platform, p, 'Platform must match ' + p);
    assert.strictEqual(simAr.success, true, 'Simulation must succeed for ' + p);
    assert.strictEqual(simAr.validation.isValid, true, 'Simulation HTML must be valid for ' + p);
    assert.strictEqual(simAr.hasBidiIntegrity, true, 'BiDi integrity must hold on ' + p);
    assert.strictEqual(simAr.hasNoScriptLeak, true, 'No script injection leak on ' + p);
  }
});

console.log('\nPracto Ray™ Bilingual Rendering Tests Passed: ' + testsPassed + '/' + totalTests + ' (100% OK)');
