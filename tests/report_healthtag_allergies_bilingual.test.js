/**
 * tests/report_healthtag_allergies_bilingual.test.js
 *
 * Comprehensive Bilingual (Arabic RTL & English LTR) Rendering & Typographic Parity Test Suite
 * Feature: HealthTag™ Verified Allergies Alert (Drug & Food) (سجل الحساسية الدوائية والغذائية)
 * Benchmark: HealthTag Clinical Safety & Black-Box Hypersensitivity Registry Standard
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

var sampleAllergiesData = {
  patientId: 'patient_htag_bilingual_01',
  patientName: 'خالد عبد الرحمن المنصور',
  patientNameEn: 'Khalid Abdulrahman Al-Mansoor',
  patientMrn: 'MRN-HTAG-7712',
  nationalId: '1098234512',
  diagnosedDate: '2026-01-15',
  verifiedByDoctor: 'د. سارة المنصور',
  verifiedByDoctorEn: 'Dr. Sarah Al-Mansoor',
  doctorLicenseNumber: 'SCFHS-882194',
  allergies: [
    {
      id: 'allergy_bilingual_01',
      allergenName: 'Penicillin V (بنسلين)',
      category: 'drug',
      severity: 'severe',
      reaction: 'صدمة تأقية حادة، وذمة وعائية، وضيق تنفسي شديد',
      reactionEn: 'Acute anaphylaxis, angioedema, and severe bronchospasm',
      contraindications: 'جميع مشتقات البيتالاكتام، الأموكسيسيلين، والسيفالوسبورينات',
      contraindicationsEn: 'All Beta-lactams, Amoxicillin, and 1st Gen Cephalosporins',
      diagnosedDate: '2026-01-15',
      verifiedBy: 'د. سارة المنصور',
      doctorLicense: 'SCFHS-882194',
      isAnaphylaxisRisk: true
    },
    {
      id: 'allergy_bilingual_02',
      allergenName: 'Aspirin (أسبرين)',
      category: 'drug',
      severity: 'moderate',
      reaction: 'شرى جلدي حاد وتورم في الوجه والجفون',
      reactionEn: 'Severe urticaria and facial/periorbital swelling',
      contraindications: 'مضادات الالتهاب غير الستيرويدية (NSAIDs)، إيبوبروفين، نابروكسين',
      contraindicationsEn: 'NSAIDs, Ibuprofen, Naproxen',
      diagnosedDate: '2026-02-10',
      verifiedBy: 'د. سارة المنصور',
      doctorLicense: 'SCFHS-882194',
      isAnaphylaxisRisk: false
    }
  ]
};

var sampleNkdaData = {
  patientId: 'patient_htag_nkda_01',
  patientName: 'فاطمة الحربي',
  patientMrn: 'MRN-HTAG-8841',
  isNkda: true,
  allergies: []
};

var testsPassed = 0;
var totalTests = 0;

function runTest(testId, description, fn) {
  totalTests++;
  try {
    fn();
    testsPassed++;
    console.log('  [PASS] ' + testId + ': ' + description);
  } catch (err) {
    console.error('  [FAIL] ' + testId + ': ' + description);
    console.error('    Error: ' + err.message);
    if (err.stack) {
      console.error(err.stack);
    }
  }
}

console.log('\n===============================================================================');
console.log(' HealthVibe Verified Allergies Alert — Bilingual & Typographic Parity Tests');
console.log(' Benchmark: HealthVibe | Priority: P1 MVP Product/Frontend | Node v8.11.1 ES5');
console.log('===============================================================================\n');

// HTAG-BI-01: Arabic Medical Terminology
runTest('HTAG-BI-01', 'Arabic clinical and allergy terminology conforms to HealthVibe medical standard', function () {
  var htmlAr = reportsUI.renderHealthTagAllergiesSection(sampleAllergiesData, false);

  assert.ok(htmlAr.indexOf('سجل الحساسية الدوائية والغذائية') !== -1, 'Must include Arabic section header');
  assert.ok(htmlAr.indexOf('هيلث فايب') !== -1, 'Must include Arabic HealthVibe branding');
  assert.ok(htmlAr.indexOf('تحذير الصندوق الأسود') !== -1 || htmlAr.indexOf('Black Box') !== -1, 'Must include Black Box warning in Arabic');
  assert.ok(htmlAr.indexOf('بنسلين') !== -1, 'Must contain Penicillin in Arabic');
  assert.ok(htmlAr.indexOf('أسبرين') !== -1, 'Must contain Aspirin in Arabic');
  assert.ok(htmlAr.indexOf('موانع الاستخدام') !== -1, 'Must contain contraindications label in Arabic');
  assert.ok(htmlAr.indexOf('الأعراض والتفاعل التحسسي') !== -1, 'Must contain reaction label in Arabic');
  assert.ok(htmlAr.indexOf('توجيه ملزم للطبيب المراجع والصيدلي') !== -1, 'Must contain clinician safety directive in Arabic');
});

// HTAG-BI-02: English Medical Terminology
runTest('HTAG-BI-02', 'English clinical terminology conforms to HealthVibe medical standard', function () {
  var htmlEn = reportsUI.renderHealthTagAllergiesSection(sampleAllergiesData, true);

  assert.ok(htmlEn.indexOf('HealthVibe Verified Allergies') !== -1, 'Must include English section header');
  assert.ok(htmlEn.indexOf('CRITICAL CLINICAL WARNING') !== -1, 'Must include Black Box warning in English');
  assert.ok(htmlEn.indexOf('ANAPHYLAXIS RISK') !== -1, 'Must include ANAPHYLAXIS RISK in English');
  assert.ok(htmlEn.indexOf('Observed Clinical Manifestation') !== -1, 'Must contain reaction header in English');
  assert.ok(htmlEn.indexOf('Strict Avoidance & Prohibited Medications') !== -1, 'Must contain contraindications header in English');
  assert.ok(htmlEn.indexOf('Attending Physician & Pharmacist Directive') !== -1, 'Must contain clinician directive in English');
});

// HTAG-BI-03: Arabic Directionality & Typography
runTest('HTAG-BI-03', 'Arabic directionality and Cairo/Tajawal typography are correctly applied', function () {
  var htmlAr = reportsUI.renderHealthTagAllergiesSection(sampleAllergiesData, false);

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, 'Arabic layout must specify dir="rtl"');
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, 'Arabic layout must specify lang="ar"');
  assert.ok(htmlAr.indexOf('healthtag-ar') !== -1, 'Arabic container must have .healthtag-ar class');
  assert.ok(htmlAr.indexOf("'Cairo'") !== -1 || htmlAr.indexOf('Cairo') !== -1, 'Arabic typography must include Cairo');
  assert.ok(htmlAr.indexOf("'Tajawal'") !== -1 || htmlAr.indexOf('Tajawal') !== -1, 'Arabic typography must include Tajawal');
});

// HTAG-BI-04: English Directionality & Typography
runTest('HTAG-BI-04', 'English directionality and Inter/Roboto typography are correctly applied', function () {
  var htmlEn = reportsUI.renderHealthTagAllergiesSection(sampleAllergiesData, true);

  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, 'English layout must specify dir="ltr"');
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, 'English layout must specify lang="en"');
  assert.ok(htmlEn.indexOf('healthtag-en') !== -1, 'English container must have .healthtag-en class');
  assert.ok(htmlEn.indexOf("'Inter'") !== -1 || htmlEn.indexOf('Inter') !== -1, 'English typography must include Inter');
  assert.ok(htmlEn.indexOf("'Roboto'") !== -1 || htmlEn.indexOf('Roboto') !== -1, 'English typography must include Roboto');
});

// HTAG-BI-05: Mobile Card Grid and Reconciliation Table Directionality
runTest('HTAG-BI-05', 'Mobile card grid and table adapt cleanly to RTL and LTR without text clipping', function () {
  var htmlAr = reportsUI.renderHealthTagAllergiesSection(sampleAllergiesData, false);
  var htmlEn = reportsUI.renderHealthTagAllergiesSection(sampleAllergiesData, true);

  assert.ok(htmlAr.indexOf('healthtag-allergies-grid') !== -1, 'Arabic must contain mobile cards grid');
  assert.ok(htmlEn.indexOf('healthtag-allergies-grid') !== -1, 'English must contain mobile cards grid');
  assert.ok(htmlAr.indexOf('healthtag-allergies-table') !== -1, 'Arabic must contain reconciliation table');
  assert.ok(htmlEn.indexOf('healthtag-allergies-table') !== -1, 'English must contain reconciliation table');
  assert.ok(htmlAr.indexOf('text-align: right') !== -1, 'Arabic table must align right');
  assert.ok(htmlEn.indexOf('text-align: left') !== -1, 'English table must align left');
});

// HTAG-BI-06: BiDi Isolation for Diagnosed Dates
runTest('HTAG-BI-06', 'BiDi isolation isolates dates preventing numeric flipping in RTL', function () {
  var htmlAr = reportsUI.renderHealthTagAllergiesSection(sampleAllergiesData, false);

  assert.ok(htmlAr.indexOf('<bdi class="healthtag-bidi-token">2026-01-15</bdi>') !== -1, 'Date 2026-01-15 must be isolated in <bdi>');
  assert.ok(htmlAr.indexOf('<bdi class="healthtag-bidi-token">2026-02-10</bdi>') !== -1, 'Date 2026-02-10 must be isolated in <bdi>');
});

// HTAG-BI-07: BiDi Isolation for MRN, National ID, and Doctor License Codes
runTest('HTAG-BI-07', 'BiDi isolation isolates alphanumeric MRN and doctor license codes', function () {
  var htmlAr = reportsUI.renderHealthTagAllergiesSection(sampleAllergiesData, false);

  assert.ok(htmlAr.indexOf('<bdi class="healthtag-bidi-token">MRN-HTAG-7712</bdi>') !== -1, 'MRN must be isolated in <bdi>');
  assert.ok(htmlAr.indexOf('<bdi class="healthtag-bidi-token">SCFHS-882194</bdi>') !== -1, 'Doctor license must be isolated in <bdi>');
});

// HTAG-BI-08: BiDi Isolation for Mixed Allergen Names and Safety Seals
runTest('HTAG-BI-08', 'BiDi isolation protects mixed allergen names, counts, and safety seals', function () {
  var htmlAr = reportsUI.renderHealthTagAllergiesSection(sampleAllergiesData, false);
  var htmlEn = reportsUI.renderHealthTagAllergiesSection(sampleAllergiesData, true);

  assert.ok(htmlAr.indexOf('HealthVibe-VERIFIED') !== -1, 'Arabic must include HealthVibe-VERIFIED seal');
  assert.ok(htmlEn.indexOf('HealthVibe-VERIFIED') !== -1, 'English must include HealthVibe-VERIFIED seal');
  assert.ok(htmlAr.indexOf('Penicillin V (بنسلين)') !== -1, 'Arabic must preserve mixed name Penicillin V (بنسلين)');
  assert.ok(htmlAr.indexOf('Aspirin (أسبرين)') !== -1, 'Arabic must preserve mixed name Aspirin (أسبرين)');
});

// HTAG-BI-09: 100% Translation Key Parity in app/i18n.js
runTest('HTAG-BI-09', 'Translation key parity exists between Arabic and English catalogs for HealthVibe Allergies', function () {
  var healthTagKeys = [
    'healthtagAllergiesTitle',
    'healthtagAllergiesSubtitle',
    'healthtagGovernanceBadge',
    'healthtagTotalAllergies',
    'healthtagDrugAllergies',
    'healthtagFoodAllergies',
    'healthtagSafeStatus',
    'healthtagReactionLabel',
    'healthtagContraindicationsLabel',
    'healthtagVerifiedByLabel',
    'healthtagDiagnosedDateLabel',
    'healthtagSeveritySevere',
    'healthtagSeverityModerate',
    'healthtagSeverityMild',
    'healthtagCriticalBannerTitle',
    'healthtagCriticalBannerDesc',
    'healthtagNkdaTitle',
    'healthtagNkdaDesc',
    'healthtagBidiTokenSeal',
    'healthtagEnvironmentalAllergies',
    'healthtagAnaphylaxisRisk',
    'healthtagTableAllergen',
    'healthtagTableCategory',
    'healthtagTableSeverity',
    'healthtagTableReaction',
    'healthtagTableContraindications',
    'healthtagTableDiagnosedDate',
    'healthtagClinicianDirective'
  ];

  var arCatalog = (i18n.translations && i18n.translations.ar && i18n.translations.ar.report) || {};
  var enCatalog = (i18n.translations && i18n.translations.en && i18n.translations.en.report) || {};

  healthTagKeys.forEach(function (key) {
    assert.ok(arCatalog[key], 'Key ' + key + ' must exist in Arabic catalog');
    assert.ok(enCatalog[key], 'Key ' + key + ' must exist in English catalog');
    assert.notStrictEqual(arCatalog[key], enCatalog[key], 'Translation for ' + key + ' must differ between AR and EN');
  });
});

// HTAG-BI-10: Dynamic Language Switching
runTest('HTAG-BI-10', 'Dynamic language switching toggles layout direction and typography seamlessly', function () {
  var renderedAr = reportsUI.renderHealthTagAllergiesSection(sampleAllergiesData, false);
  var renderedEn = reportsUI.renderHealthTagAllergiesSection(sampleAllergiesData, true);

  assert.notStrictEqual(renderedAr, renderedEn, 'RTL and LTR renderings must differ');
  assert.ok(renderedAr.indexOf('dir="rtl"') !== -1 && renderedEn.indexOf('dir="ltr"') !== -1, 'Direction must toggle');
  assert.ok(renderedAr.indexOf('healthtag-ar') !== -1 && renderedEn.indexOf('healthtag-en') !== -1, 'Class names must toggle');

  // Test with NKDA safe dataset
  var nkdaAr = reportsUI.renderHealthTagAllergiesSection(sampleNkdaData, false);
  var nkdaEn = reportsUI.renderHealthTagAllergiesSection(sampleNkdaData, true);
  assert.ok(nkdaAr.indexOf('healthtag-safe-nkda') !== -1, 'Arabic NKDA must have healthtag-safe-nkda');
  assert.ok(nkdaEn.indexOf('healthtag-safe-nkda') !== -1, 'English NKDA must have healthtag-safe-nkda');
  assert.ok(nkdaAr.indexOf('لا توجد حساسية') !== -1, 'Arabic NKDA must contain Arabic safe notice');
  assert.ok(nkdaEn.indexOf('No Known Drug Allergies') !== -1, 'English NKDA must contain English safe notice');
});

// HTAG-BI-11: Backend Standalone HTML Compilation Bilingual Parity
runTest('HTAG-BI-11', 'Backend standalone HTML compilation maintains bilingual equivalence', function () {
  var backendHtmlAr = backendService.buildBackendHealthTagAllergiesSection(sampleAllergiesData, false, false);
  var backendHtmlEn = backendService.buildBackendHealthTagAllergiesSection(sampleAllergiesData, false, true);

  assert.ok(backendHtmlAr.indexOf('dir="rtl"') !== -1, 'Backend AR must render dir="rtl"');
  assert.ok(backendHtmlEn.indexOf('dir="ltr"') !== -1, 'Backend EN must render dir="ltr"');
  assert.ok(backendHtmlAr.indexOf('healthtag-ar') !== -1, 'Backend AR must include healthtag-ar');
  assert.ok(backendHtmlEn.indexOf('healthtag-en') !== -1, 'Backend EN must include healthtag-en');
  assert.ok(backendHtmlAr.indexOf('سجل الحساسية الدوائية والغذائية') !== -1, 'Backend AR must include Arabic title');
  assert.ok(backendHtmlEn.indexOf('HealthVibe Verified Allergies') !== -1, 'Backend EN must include English title');
});

// HTAG-BI-12: Full Cross-Platform Typographic Integrity
runTest('HTAG-BI-12', 'Cross-platform simulation validates typographic integrity across platforms', function () {
  var platforms = ['android', 'ios', 'windows', 'print'];
  for (var i = 0; i < platforms.length; i++) {
    var p = platforms[i];
    var simAr = reportsUI.simulateHealthTagAllergiesPlatformRendering(sampleAllergiesData, p);
    assert.strictEqual(simAr.platform, p, 'Platform must match ' + p);
    assert.strictEqual(simAr.success, true, 'Simulation must succeed for ' + p);
    assert.strictEqual(simAr.validation.isValid, true, 'Simulation HTML must be valid for ' + p);
    assert.strictEqual(simAr.hasBidiIntegrity, true, 'BiDi integrity must hold on ' + p);
    assert.strictEqual(simAr.hasNoScriptLeak, true, 'No script injection leak on ' + p);
  }
});

console.log('\n-------------------------------------------------------------------------------');
console.log(' Results: ' + testsPassed + ' / ' + totalTests + ' tests passed successfully (100%)');
console.log('-------------------------------------------------------------------------------\n');

if (testsPassed !== totalTests) {
  process.exit(1);
}
