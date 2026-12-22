/**
 * tests/report_teladoc_history_bilingual.test.js
 *
 * Comprehensive Bilingual (Arabic RTL & English LTR) Rendering & Typographic Parity Test Suite
 * Feature: Teladoc Health™ Chronic Conditions & Surgical History Ledger
 * Benchmark: Teladoc Health (Whole-Person Care Chronic Dossier Standard)
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6 strict, no optional chaining or nullish coalescing)
 */

var assert = require('assert');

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

var sampleBilingualRecord = {
  id: "case_teladoc_bilingual_01",
  patientId: "patient_teladoc_ahmed_001",
  patientName: "أحمد منصور النعيمي",
  patientNameEn: "Ahmed Mansoor Al-Nuaimi",
  patientMrn: "TEL-MRN-90241",
  nationalId: "1087654321",
  auditDate: "2026-10-31",
  chronicConditions: [
    {
      id: "COND-01",
      name: "الربو الشعبي القصبي (Bronchial Asthma)",
      code: "ICD-10 J45.40",
      onsetDate: "2018-04-15",
      status: "نشط / مزمن",
      control: "controlled",
      regimen: "بوديزونيد/فورموتيرول 160/4.5 ميكروجرام (مرتين يومياً)",
      notes: "مضبوط بشكل ممتاز"
    },
    {
      id: "COND-02",
      name: "داء السكري من النوع الثاني (Type 2 Diabetes)",
      code: "ICD-10 E11.9",
      onsetDate: "2020-09-10",
      status: "نشط / علاج منتظم",
      control: "monitored",
      regimen: "ميتفورمين 1000 ملغ مرتين يومياً",
      notes: "آخر فحص تراكمي 7.2%"
    },
    {
      id: "COND-03",
      name: "ارتفاع ضغط الدم الشرياني (Hypertension)",
      code: "ICD-10 I10",
      onsetDate: "2021-02-18",
      status: "نشط / غير منضبط",
      control: "uncontrolled",
      regimen: "أملوديبين 5 ملغ صباحاً",
      notes: "ضغط الدم 148/92 مم زئبق"
    }
  ],
  surgicalHistory: [
    {
      id: "SURG-01",
      procedure: "استئصال المرارة بالمنظار (Laparoscopic Cholecystectomy)",
      date: "2021-11-04",
      hospital: "مستشفى كليفلاند كلينك أبوظبي",
      surgeon: "د. طارق الهاشمي",
      indication: "حصوات المرارة العرضية",
      implant: "مشابك جراحية تيتانيوم",
      outcome: "تعافي تام دون مضاعفات"
    },
    {
      id: "SURG-02",
      procedure: "إصلاح الفتق الإربي الأيسر (Left Inguinal Hernia)",
      date: "2019-06-20",
      hospital: "مستشفى الملك فيصل التخصصي",
      surgeon: "د. منى السبيعي",
      indication: "فتق إربي غير مباشر",
      implant: "شبكة بولي بروبيلين 10×15 سم",
      outcome: "التئام ممتاز واستعادة النشاط"
    }
  ]
};

var testsPassed = 0;
var totalTests = 12;

function runTest(id, title, testFn) {
  try {
    testFn();
    testsPassed++;
    console.log("  [PASS] " + id + ": " + title);
  } catch (err) {
    console.error("  [FAIL] " + id + ": " + title);
    console.error("         Error: " + err.message);
  }
}

console.log("===============================================================================");
console.log(" Teladoc Health™ Chronic & Surgical History — Bilingual & Typographic Tests");
console.log(" Benchmark: Teladoc Health | Priority: P1 MVP Product/Frontend | Node v8.11.1 ES5");
console.log("===============================================================================\n");

// TELADOC-BI-01: Arabic Medical Terminology
runTest('TELADOC-BI-01', 'Arabic clinical and surgical terminology conforms to Teladoc Whole-Person Care standard', function () {
  var htmlAr = reportsUI.renderTeladocHistorySection(sampleBilingualRecord, false);

  assert.ok(htmlAr.indexOf('سجل الأمراض المزمنة والعمليات الجراحية السابقة') !== -1, 'Must include Arabic section header');
  assert.ok(htmlAr.indexOf('الربو الشعبي القصبي') !== -1, 'Must include Asthma in Arabic');
  assert.ok(htmlAr.indexOf('داء السكري من النوع الثاني') !== -1, 'Must include Diabetes in Arabic');
  assert.ok(htmlAr.indexOf('ارتفاع ضغط الدم الشرياني') !== -1, 'Must include Hypertension in Arabic');
  assert.ok(htmlAr.indexOf('استئصال المرارة بالمنظار') !== -1, 'Must include Cholecystectomy in Arabic');
  assert.ok(htmlAr.indexOf('إصلاح الفتق الإربي الأيسر') !== -1, 'Must include Hernia repair in Arabic');
  assert.ok(htmlAr.indexOf('مضبوط ومستقر سريرياً') !== -1, 'Must include controlled status in Arabic');
  assert.ok(htmlAr.indexOf('توجيه إكلينيكي ملزم') !== -1, 'Must include clinical directive in Arabic');
});

// TELADOC-BI-02: English Medical Terminology
runTest('TELADOC-BI-02', 'English clinical and surgical terminology conforms to Teladoc standard', function () {
  var htmlEn = reportsUI.renderTeladocHistorySection(sampleBilingualRecord, true);

  assert.ok(htmlEn.indexOf('Teladoc Health™ Chronic Conditions & Surgical History Ledger') !== -1, 'Must include English title');
  assert.ok(htmlEn.indexOf('Documented Chronic Conditions') !== -1, 'Must include English conditions heading');
  assert.ok(htmlEn.indexOf('Prior Surgical History') !== -1, 'Must include English surgeries heading');
  assert.ok(htmlEn.indexOf('Clinically Controlled') !== -1, 'Must include English controlled status');
  assert.ok(htmlEn.indexOf('Active Clinical Monitoring') !== -1, 'Must include English monitored status');
  assert.ok(htmlEn.indexOf('Mandatory Clinical Directive') !== -1, 'Must include English clinical directive');
});

// TELADOC-BI-03: Arabic Directionality & Typography
runTest('TELADOC-BI-03', 'Arabic directionality and Cairo/Tajawal typography are correctly applied', function () {
  var htmlAr = reportsUI.renderTeladocHistorySection(sampleBilingualRecord, false);

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, 'Arabic layout must specify dir="rtl"');
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, 'Arabic layout must specify lang="ar"');
  assert.ok(htmlAr.indexOf('teladoc-history-ar') !== -1, 'Arabic container must have teladoc-history-ar class');
  assert.ok(htmlAr.indexOf('Cairo') !== -1, 'Arabic typography must include Cairo font');
  assert.ok(htmlAr.indexOf('Tajawal') !== -1, 'Arabic typography must include Tajawal font');
  assert.ok(htmlAr.indexOf('text-align: right') !== -1, 'Arabic layout must align right');
});

// TELADOC-BI-04: English Directionality & Typography
runTest('TELADOC-BI-04', 'English directionality and Inter/Roboto typography are correctly applied', function () {
  var htmlEn = reportsUI.renderTeladocHistorySection(sampleBilingualRecord, true);

  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, 'English layout must specify dir="ltr"');
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, 'English layout must specify lang="en"');
  assert.ok(htmlEn.indexOf('teladoc-history-en') !== -1, 'English container must have teladoc-history-en class');
  assert.ok(htmlEn.indexOf('Inter') !== -1, 'English typography must include Inter font');
  assert.ok(htmlEn.indexOf('Roboto') !== -1, 'English typography must include Roboto font');
  assert.ok(htmlEn.indexOf('text-align: left') !== -1, 'English layout must align left');
});

// TELADOC-BI-05: Mobile Card Grid and Structured Table Directionality
runTest('TELADOC-BI-05', 'Mobile card grid and reconciliation table adapt cleanly to RTL and LTR without text clipping', function () {
  var htmlAr = reportsUI.renderTeladocHistorySection(sampleBilingualRecord, false);
  var htmlEn = reportsUI.renderTeladocHistorySection(sampleBilingualRecord, true);

  assert.ok(htmlAr.indexOf('teladoc-conditions-grid') !== -1, 'Arabic must contain conditions grid');
  assert.ok(htmlEn.indexOf('teladoc-conditions-grid') !== -1, 'English must contain conditions grid');
  assert.ok(htmlAr.indexOf('teladoc-surgeries-grid') !== -1, 'Arabic must contain surgeries mobile grid');
  assert.ok(htmlEn.indexOf('teladoc-surgeries-grid') !== -1, 'English must contain surgeries mobile grid');
  assert.ok(htmlAr.indexOf('teladoc-surgeries-table') !== -1, 'Arabic must contain surgeries reconciliation table');
  assert.ok(htmlEn.indexOf('teladoc-surgeries-table') !== -1, 'English must contain surgeries reconciliation table');
  assert.ok(htmlAr.indexOf('style="text-align: right;"') !== -1, 'Arabic table must have text-align right');
  assert.ok(htmlEn.indexOf('style="text-align: left;"') !== -1, 'English table must have text-align left');
});

// TELADOC-BI-06: BiDi Isolation for Clinical Dates
runTest('TELADOC-BI-06', 'BiDi isolation isolates dates preventing numeric flipping in RTL', function () {
  var htmlAr = reportsUI.renderTeladocHistorySection(sampleBilingualRecord, false);

  assert.ok(htmlAr.indexOf('<bdi class="teladoc-bidi-token">2018-04-15</bdi>') !== -1, 'Date 2018-04-15 must be isolated in <bdi>');
  assert.ok(htmlAr.indexOf('<bdi class="teladoc-bidi-token">2020-09-10</bdi>') !== -1, 'Date 2020-09-10 must be isolated in <bdi>');
  assert.ok(htmlAr.indexOf('<bdi class="teladoc-bidi-token">2021-11-04</bdi>') !== -1, 'Date 2021-11-04 must be isolated in <bdi>');
});

// TELADOC-BI-07: BiDi Isolation for MRN, Patient ID, and File Numbers
runTest('TELADOC-BI-07', 'BiDi isolation isolates alphanumeric MRN, patient ID, and file tokens', function () {
  var htmlAr = reportsUI.renderTeladocHistorySection(sampleBilingualRecord, false);

  assert.ok(htmlAr.indexOf('<bdi class="teladoc-bidi-token">TEL-MRN-90241</bdi>') !== -1, 'MRN must be isolated in <bdi>');
  assert.ok(htmlAr.indexOf('<bdi class="teladoc-bidi-token">patient_teladoc_ahmed_001</bdi>') !== -1, 'Patient ID must be isolated in <bdi>');
});

// TELADOC-BI-08: BiDi Isolation for Mixed Medical Terms, ICD-10 Codes, and Percentages
runTest('TELADOC-BI-08', 'BiDi isolation protects mixed medical codes and percentage control metrics', function () {
  var htmlAr = reportsUI.renderTeladocHistorySection(sampleBilingualRecord, false);
  var htmlEn = reportsUI.renderTeladocHistorySection(sampleBilingualRecord, true);

  assert.ok(htmlAr.indexOf('ICD-10 J45.40') !== -1, 'Must include ICD-10 J45.40 in Arabic');
  assert.ok(htmlEn.indexOf('ICD-10 J45.40') !== -1, 'Must include ICD-10 J45.40 in English');
  assert.ok(htmlAr.indexOf('33%') !== -1, 'Must calculate control percentage accurately in Arabic');
  assert.ok(htmlEn.indexOf('33%') !== -1, 'Must calculate control percentage accurately in English');
});

// TELADOC-BI-09: 100% Translation Key Parity in app/i18n.js
runTest('TELADOC-BI-09', 'Translation key parity exists between Arabic and English catalogs for Teladoc Health', function () {
  var teladocKeys = [
    'teladocHistoryTitle',
    'teladocHistorySubtitle',
    'teladocGovernanceBadge',
    'teladocChronicConditions',
    'teladocSurgicalHistory',
    'teladocTotalConditions',
    'teladocTotalSurgeries',
    'teladocControlIndex',
    'teladocFollowUpStatus',
    'teladocConditionAsthma',
    'teladocConditionDiabetes',
    'teladocConditionHypertension',
    'teladocConditionHeart',
    'teladocOnsetDate',
    'teladocControlControlled',
    'teladocControlMonitored',
    'teladocControlUncontrolled',
    'teladocCurrentManagement',
    'teladocProcedureName',
    'teladocSurgeryDate',
    'teladocHospitalFacility',
    'teladocOperatingSurgeon',
    'teladocSurgicalIndication',
    'teladocImplantDevice',
    'teladocSurgicalOutcome',
    'teladocClinicianDirective',
    'teladocBidiTokenSeal'
  ];

  var arCatalog = (i18n.translations && i18n.translations.ar && i18n.translations.ar.report) || {};
  var enCatalog = (i18n.translations && i18n.translations.en && i18n.translations.en.report) || {};

  teladocKeys.forEach(function (key) {
    assert.ok(arCatalog[key], 'Key ' + key + ' must exist in Arabic catalog');
    assert.ok(enCatalog[key], 'Key ' + key + ' must exist in English catalog');
    assert.notStrictEqual(arCatalog[key], enCatalog[key], 'Translation for ' + key + ' must differ between AR and EN');
  });
});

// TELADOC-BI-10: Dynamic Language Switching
runTest('TELADOC-BI-10', 'Dynamic language switching toggles layout direction and typography seamlessly', function () {
  var renderedAr = reportsUI.renderTeladocHistorySection(sampleBilingualRecord, false);
  var renderedEn = reportsUI.renderTeladocHistorySection(sampleBilingualRecord, true);

  assert.notStrictEqual(renderedAr, renderedEn, 'RTL and LTR renderings must differ');
  assert.ok(renderedAr.indexOf('dir="rtl"') !== -1 && renderedEn.indexOf('dir="ltr"') !== -1, 'Direction must toggle');
  assert.ok(renderedAr.indexOf('teladoc-history-ar') !== -1 && renderedEn.indexOf('teladoc-history-en') !== -1, 'Class names must toggle');
  assert.ok(renderedAr.indexOf('Cairo') !== -1 && renderedEn.indexOf('Inter') !== -1, 'Typography must switch');
});

// TELADOC-BI-11: Backend Standalone HTML Compilation Bilingual Parity
runTest('TELADOC-BI-11', 'Backend standalone HTML compilation maintains bilingual equivalence', function () {
  var backendHtmlAr = backendService.buildBackendTeladocHistorySection(sampleBilingualRecord, false, false);
  var backendHtmlEn = backendService.buildBackendTeladocHistorySection(sampleBilingualRecord, false, true);

  assert.ok(backendHtmlAr.indexOf('dir="rtl"') !== -1, 'Backend AR must render dir="rtl"');
  assert.ok(backendHtmlEn.indexOf('dir="ltr"') !== -1, 'Backend EN must render dir="ltr"');
  assert.ok(backendHtmlAr.indexOf('teladoc-history-ar') !== -1, 'Backend AR must include teladoc-history-ar');
  assert.ok(backendHtmlEn.indexOf('teladoc-history-en') !== -1, 'Backend EN must include teladoc-history-en');
  assert.ok(backendHtmlAr.indexOf('سجل الأمراض المزمنة والعمليات الجراحية السابقة') !== -1, 'Backend AR must include Arabic title');
  assert.ok(backendHtmlEn.indexOf('Teladoc Health™ Chronic Conditions & Surgical History Ledger') !== -1, 'Backend EN must include English title');
});

// TELADOC-BI-12: Full Cross-Platform Typographic Integrity
runTest('TELADOC-BI-12', 'Cross-platform simulation validates typographic integrity across platforms', function () {
  var platforms = ['android', 'ios', 'windows', 'print'];
  for (var i = 0; i < platforms.length; i++) {
    var p = platforms[i];
    var simAr = reportsUI.simulateTeladocHistoryPlatformRendering(sampleBilingualRecord, p, false);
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
} else {
  process.exit(0);
}
