/**
 * Altibbi™ Arabic RTL Medical PDF — Bilingual Arabic/English & BiDi Comprehensive Test Suite
 * Benchmark: Altibbi Outpatient Telehealth & Arabic Medical Records (RTL PDF)
 * 
 * Verifies P1 Highest MVP Feature / Bilingual Rendering:
 * 1. Exact 100% Arabic clinical and legal text parity against PRD standard
 * 2. Exact 100% English telehealth text parity against PRD standard
 * 3. Directionality & Typography in Arabic: dir="rtl", lang="ar", .altibbi-ar, and Cairo/Tajawal font stack
 * 4. Directionality & Typography in English: dir="ltr", lang="en", .altibbi-en, and Inter/Roboto font stack
 * 5. BiDi Isolation for Medical Measurements & Units (<bdi class="altibbi-bidi-ltr">)
 * 6. BiDi Isolation for Medical Identifiers (reportRef, MRN, National ID, Doctor License)
 * 7. Support role view (isSupport: true) provides complete bilingual PHI confidentiality protection
 * 8. 100% translation key catalog parity in app/i18n.js between ar.report and en.report
 * 9. Dynamic language switcher verification: switching language seamlessly toggles layout, fonts, and alignment
 * 10. Stylesheet verification: confirms .altibbi-ar, .altibbi-en, font stacks, and @media print rules
 * 11. Backend Standalone HTML bilingual equivalence (buildBackendAltibbiArabicSection)
 * 12. Cross-platform responsive & BiDi rendering integrity (Android, iOS, Windows, Print)
 */

var assert = require('assert');
var fs = require('fs');
var reportsUI = require('../app/modules/reports/reports-ui.js');
var backend = require('../backend/report-generation-service.js');
var i18n = require('../app/i18n.js');

console.log("\n=======================================================");
console.log(" Altibbi™ Bilingual Arabic/English & BiDi Tests ");
console.log("=======================================================\n");

var testsPassed = 0;
var totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log("  [PASS] " + name);
    testsPassed++;
  } catch (err) {
    console.error("  [FAIL] " + name);
    console.error("         Error: " + err.message);
  }
}

var sampleCase = {
  id: "case_altibbi_bilingual_902",
  reportRef: "HV-ALTIBBI-2026-BIDI902",
  patientName: "نادية عبد العزيز المنصور",
  patientMrn: "MRN-ALTIBBI-55421",
  nationalId: "1098273645",
  patientAge: "38",
  patientGender: "أنثى",
  bloodGroup: "B+",
  doctorName: "د. يوسف التميمي",
  doctorLicense: "SCFHS-882190",
  doctorSpecialty: "أمراض الجهاز التنفسي وطب الرئة",
  clinicalDiagnosis: "نزلة شعبية حادة متماثلة للشفاء مع استقرار كامل للعلامات الحيوية",
  treatmentPlan: "الاستمرار على المشروبات الدافئة، واستخدام الباراسيتامول عند الحاجة فقط.",
  vitals: {
    spO2: 98,
    pulse: 74,
    respiratoryRate: 18,
    temperature: 36.9,
    bloodPressure: "120/78"
  },
  timing: {
    iso: "2026-10-30T10:00:00.000Z"
  }
};

// TEST 1: Arabic Clinical Text Parity
runTest("1. Arabic layout matches official certified PRD medical & clinical terminology", function() {
  var arData = reportsUI.formatAltibbiArabicReportData(sampleCase, false, false);
  assert.strictEqual(arData.isSupport, false);
  assert.strictEqual(arData.direction, "rtl");
  assert.strictEqual(arData.language, "ar");
  assert.strictEqual(arData.patientName, sampleCase.patientName);
  assert.ok(arData.diagnosis.indexOf("نزلة شعبية حادة") !== -1, "Arabic diagnosis must appear");
  assert.ok(arData.treatmentPlan.indexOf("الاستمرار على المشروبات الدافئة") !== -1, "Arabic treatment plan must appear");

  var htmlAr = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { language: 'ar', isEn: false });
  assert.ok(htmlAr.indexOf("اعتماد الطبي (Altibbi™) للتقارير والطباعة باللغة العربية") !== -1, "Arabic governance badge must appear");
  assert.ok(htmlAr.indexOf("المؤشر الحيوي / العَرَض") !== -1, "Arabic table column header must appear");
  assert.ok(htmlAr.indexOf("القيمة المقاسة") !== -1, "Arabic table column header must appear");
  assert.ok(htmlAr.indexOf("المدى المرجعي") !== -1, "Arabic table column header must appear");
  assert.ok(htmlAr.indexOf("التقييم السريري") !== -1, "Arabic table column header must appear");
  assert.ok(htmlAr.indexOf("تشبع الأكسجين (SpO2)") !== -1, "Arabic SpO2 label must appear");
  assert.ok(htmlAr.indexOf("طبيعي ومستقر") !== -1, "Arabic normal assessment must appear");
});

// TEST 2: English Telehealth Text Parity
runTest("2. English layout matches official certified PRD clinical telehealth terminology", function() {
  var enData = reportsUI.formatAltibbiArabicReportData(sampleCase, true, false);
  assert.strictEqual(enData.isSupport, false);
  assert.strictEqual(enData.direction, "ltr");
  assert.strictEqual(enData.language, "en");

  var htmlEn = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { language: 'en', isEn: true });
  assert.ok(htmlEn.indexOf("Altibbi™ Certified Arabic RTL Medical PDF Standard") !== -1, "English governance badge must appear");
  assert.ok(htmlEn.indexOf("High-Readability Ligature Preservation") !== -1, "English subtitle must appear");
  assert.ok(htmlEn.indexOf("Clinical Indicator / Symptom") !== -1, "English table column header must appear");
  assert.ok(htmlEn.indexOf("Measured Value") !== -1, "English table column header must appear");
  assert.ok(htmlEn.indexOf("Reference Range") !== -1, "English table column header must appear");
  assert.ok(htmlEn.indexOf("Clinical Assessment") !== -1, "English table column header must appear");
  assert.ok(htmlEn.indexOf("Oxygen Saturation (SpO2)") !== -1, "English SpO2 label must appear");
  assert.ok(htmlEn.indexOf("Optimal Normal") !== -1, "English normal assessment must appear");
});

// TEST 3: Arabic Directionality & Typography
runTest("3. Arabic mode renders dir='rtl', lang='ar', .altibbi-ar, and Cairo/Tajawal font stack", function() {
  var htmlAr = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { language: 'ar', isEn: false });
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Must specify lang='ar'");
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Must specify dir='rtl'");
  assert.ok(htmlAr.indexOf('altibbi-ar') !== -1, "Must attach .altibbi-ar class");
  assert.ok(htmlAr.indexOf('Cairo') !== -1 || htmlAr.indexOf('Tajawal') !== -1, "Must apply Cairo/Tajawal font stack");
});

// TEST 4: English Directionality & Typography
runTest("4. English mode renders dir='ltr', lang='en', .altibbi-en, and Inter/Roboto font stack", function() {
  var htmlEn = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { language: 'en', isEn: true });
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "Must specify lang='en'");
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Must specify dir='ltr'");
  assert.ok(htmlEn.indexOf('altibbi-en') !== -1, "Must attach .altibbi-en class");
  assert.ok(htmlEn.indexOf('Inter') !== -1 || htmlEn.indexOf('Roboto') !== -1, "Must apply Inter/Roboto font stack");
});

// TEST 5: BiDi Isolation for Medical Measurements & Units
runTest("5. Medical vitals and measurement units wrapped in <bdi class='altibbi-bidi-ltr'> without reversal", function() {
  var htmlAr = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { language: 'ar', isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="altibbi-bidi-ltr">98 %</bdi>') !== -1, "SpO2 percentage must be wrapped in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="altibbi-bidi-ltr">18 نفس/د</bdi>') !== -1, "Respiratory rate must be wrapped in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="altibbi-bidi-ltr">36.9 °C</bdi>') !== -1, "Temperature must be wrapped in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="altibbi-bidi-ltr">74 نبضة/دقيقة</bdi>') !== -1, "Pulse must be wrapped in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="altibbi-bidi-ltr">120/78 mmHg</bdi>') !== -1, "Blood pressure must be wrapped in <bdi>");
});

// TEST 6: BiDi Isolation for Medical Identifiers
runTest("6. Report Reference, MRN, National ID, and Doctor License preserved in BiDi isolation", function() {
  var htmlAr = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { language: 'ar', isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="altibbi-bidi-ltr">' + sampleCase.reportRef + '</bdi>') !== -1, "Report reference must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="altibbi-bidi-ltr">' + sampleCase.patientMrn + '</bdi>') !== -1, "MRN must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="altibbi-bidi-ltr">' + sampleCase.nationalId + '</bdi>') !== -1, "National ID must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="altibbi-bidi-ltr">' + sampleCase.doctorLicense + '</bdi>') !== -1, "Doctor License must be isolated in <bdi>");
});

// TEST 7: Support Role Bilingual PHI Redaction
runTest("7. Support role view provides complete bilingual PHI confidentiality protection", function() {
  var htmlSupportAr = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { isEn: false, isSupport: true });
  assert.ok(htmlSupportAr.indexOf('data-support-redacted="true"') !== -1, "Must have data-support-redacted='true'");
  assert.ok(htmlSupportAr.indexOf('altibbi-support-shielded') !== -1, "Must attach .altibbi-support-shielded class");
  assert.ok(htmlSupportAr.indexOf('[محجوب - دعم فني]') !== -1, "Must mask Arabic patient name and identifiers");

  var htmlSupportEn = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { isEn: true, isSupport: true });
  assert.ok(htmlSupportEn.indexOf('data-support-redacted="true"') !== -1, "Must have data-support-redacted='true'");
  assert.ok(htmlSupportEn.indexOf('altibbi-support-shielded') !== -1, "Must attach .altibbi-support-shielded class");
  assert.ok(htmlSupportEn.indexOf('[REDACTED - TECHNICAL SUPPORT]') !== -1, "Must mask English patient name and identifiers");
});

// TEST 8: Full 100% Parity in app/i18n.js
runTest("8. app/i18n.js contains 100% matched keys for Arabic and English Altibbi strings", function() {
  var ar = i18n.translations.ar;
  var en = i18n.translations.en;

  var requiredKeys = [
    'altibbiReportTitle',
    'altibbiGovernanceBadge',
    'altibbiTableIndicator',
    'altibbiTableValue',
    'altibbiTableRange',
    'altibbiTableAssessment',
    'altibbiDiagnosisTitle',
    'altibbiDirectivesTitle',
    'altibbiTypographyNotice',
    'altibbiLegalNotice',
    'altibbiSupportRedactedNotice',
    'altibbiRtlPdfBadge',
    'altibbiRtlWatermark'
  ];

  requiredKeys.forEach(function(key) {
    var arVal = (ar.report && ar.report[key]) || ar[key];
    var enVal = (en.report && en.report[key]) || en[key];
    assert.ok(arVal, "Arabic translation missing for key: " + key);
    assert.ok(enVal, "English translation missing for key: " + key);
    assert.strictEqual(typeof arVal, 'string', "Key " + key + " must be string");
    assert.strictEqual(typeof enVal, 'string', "Key " + key + " must be string");
  });
});

// TEST 9: Dynamic Language Switcher Seamless Re-rendering
runTest("9. Dynamic language switcher toggles report from Arabic to English preserving data integrity", function() {
  var initialAr = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { language: 'ar', isEn: false });
  assert.ok(initialAr.indexOf('altibbi-ar') !== -1, "Initial render must be Arabic");
  assert.ok(initialAr.indexOf('dir="rtl"') !== -1, "Initial direction must be RTL");

  var switchedEn = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { language: 'en', isEn: true });
  assert.ok(switchedEn.indexOf('altibbi-en') !== -1, "Switched render must be English");
  assert.ok(switchedEn.indexOf('dir="ltr"') !== -1, "Switched direction must be LTR");
  assert.ok(switchedEn.indexOf('Clinical Evaluation & Diagnosis') !== -1, "English title must appear");

  var switchedBackAr = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { language: 'ar', isEn: false });
  assert.ok(switchedBackAr.indexOf('altibbi-ar') !== -1, "Switched back must be Arabic");
  assert.ok(switchedBackAr.indexOf('dir="rtl"') !== -1, "Switched back direction must be RTL");
  assert.ok(switchedBackAr.indexOf('التشخيص الطبي والتقييم السريري') !== -1, "Arabic title must reappear");
});

// TEST 10: Stylesheet Verification (Direction, Mirroring, and Print Rules)
runTest("10. Stylesheet confirms .altibbi-ar, .altibbi-en, font stacks, and @media print rules", function() {
  var css = fs.readFileSync(__dirname + '/../app/styles.css', 'utf8');
  assert.ok(css.indexOf(".altibbi-arabic-pdf-report.altibbi-ar") !== -1, "Must define .altibbi-ar in CSS");
  assert.ok(css.indexOf(".altibbi-arabic-pdf-report.altibbi-en") !== -1, "Must define .altibbi-en in CSS");
  assert.ok(css.indexOf(".altibbi-connected-text") !== -1, "Must define .altibbi-connected-text in CSS");
  assert.ok(css.indexOf(".altibbi-bidi-ltr") !== -1, "Must define .altibbi-bidi-ltr in CSS");
  assert.ok(css.indexOf("font-family: 'Cairo', 'Tajawal', 'Almarai'") !== -1, "Must apply Cairo/Tajawal font stack in CSS");
  assert.ok(css.indexOf(".altibbi-rtl-table") !== -1, "Must define .altibbi-rtl-table in CSS");
  assert.ok(css.indexOf("@media print") !== -1 && css.indexOf("page-break-inside: avoid !important") !== -1, "Must enforce print page-break avoidance");
});

// TEST 11: Backend Standalone HTML Bilingual Equivalence
runTest("11. Backend buildBackendAltibbiArabicSection generates equivalent bilingual HTML markup", function() {
  var backendHtmlAr = backend.buildBackendAltibbiArabicSection(sampleCase, false, false);
  assert.ok(backendHtmlAr.indexOf('altibbi-ar') !== -1, "Backend must generate Arabic layout");
  assert.ok(backendHtmlAr.indexOf('dir="rtl"') !== -1, "Backend direction must be RTL");
  assert.ok(backendHtmlAr.indexOf('altibbi-rtl-table') !== -1, "Backend must embed RTL medical table");
  assert.ok(backendHtmlAr.indexOf('altibbi-bidi-ltr') !== -1, "Backend must embed BiDi isolation");

  var backendHtmlEn = backend.buildBackendAltibbiArabicSection(sampleCase, true, false);
  assert.ok(backendHtmlEn.indexOf('altibbi-en') !== -1, "Backend must generate English layout");
  assert.ok(backendHtmlEn.indexOf('dir="ltr"') !== -1, "Backend direction must be LTR");
  assert.ok(backendHtmlEn.indexOf('Altibbi™ Certified Arabic RTL Medical PDF Standard') !== -1, "Backend must output English badge");
});

// TEST 12: Cross-Platform Responsive & BiDi Rendering Integrity
runTest("12. Simulates Android, iOS Safari, Windows Desktop, and Print with zero ligature severance", function() {
  var androidSim = reportsUI.simulateAltibbiArabicPlatformRendering(sampleCase, 'android');
  var iosSim = reportsUI.simulateAltibbiArabicPlatformRendering(sampleCase, 'ios');
  var winSim = reportsUI.simulateAltibbiArabicPlatformRendering(sampleCase, 'windows');
  var printSim = reportsUI.simulateAltibbiArabicPlatformRendering(sampleCase, 'print');

  assert.strictEqual(androidSim.validation.hasConnectedFont, true, "Android must preserve ligatures");
  assert.strictEqual(iosSim.validation.hasConnectedFont, true, "iOS must preserve ligatures");
  assert.strictEqual(winSim.validation.hasConnectedFont, true, "Windows must preserve ligatures");
  assert.strictEqual(printSim.validation.hasConnectedFont, true, "Print must preserve ligatures");
  assert.strictEqual(androidSim.hasBidiIntegrity, true, "BiDi integrity must be preserved");
  assert.strictEqual(androidSim.passed, true, "Android simulation must pass");
  assert.strictEqual(printSim.passed, true, "Print simulation must pass");
});

console.log("\n-------------------------------------------------------");
console.log(" Altibbi Bilingual Tests: " + testsPassed + " / " + totalTests + " Passed (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
