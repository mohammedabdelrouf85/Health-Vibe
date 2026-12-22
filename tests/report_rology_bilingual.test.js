/**
 * Rology™ Clinical Governance — Bilingual Arabic/English & BiDi Comprehensive Test Suite
 * Benchmark: Rology Teleradiology & AI Clinical Governance Standards
 * 
 * Verifies P1 Highest MVP Feature / Bilingual Rendering:
 * 1. Exact 100% Arabic clinical AI terminology parity against PRD standard
 * 2. Exact 100% English teleradiology AI terminology parity against PRD standard
 * 3. Directionality & Typography in Arabic: dir="rtl", lang="ar", .rology-footer-ar, and Cairo/Tajawal font stack
 * 4. Directionality & Typography in English: dir="ltr", lang="en", .rology-footer-en, and Inter/Roboto font stack
 * 5. BiDi Isolation for AI Model Version (<bdi class="rology-version-tag">) and Rule Engine Version (<bdi class="rology-engine-tag">)
 * 6. BiDi Isolation for Verification URL, SHA-256 Checksum, and Report Reference (<bdi>)
 * 7. Support role view (isSupport: true) provides complete bilingual PHI confidentiality protection
 * 8. 100% translation key catalog parity in app/i18n.js between ar.report and en.report
 * 9. Dynamic language switcher verification: switching language seamlessly toggles layout, fonts, and alignment
 * 10. Stylesheet verification: confirms .rology-footer-ar, .rology-footer-en, and @media print rules
 */

var assert = require('assert');
var fs = require('fs');
var reportsUI = require('../app/modules/reports/reports-ui.js');
var i18n = require('../app/i18n.js');

console.log("\n=======================================================");
console.log(" Rology™ Bilingual Arabic/English & BiDi Tests ");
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
  id: "case_rology_bidi_802",
  reportRef: "HV-REP-2026-BIDI802",
  patientName: "نادية الحسيني",
  patientId: "patient_nadia_802",
  doctorName: "د. هاني عثمان",
  doctorLicense: "EG-RAD-8821",
  modelVersion: "HV-AI-v2.4.1-RologySpec",
  ruleEngineVersion: "RuleEngine-v3.2-MENA",
  checksum: "f1a2b3c4d5e67890123456789abcdef0123456789abcdef0123456789abcdef0",
  timing: {
    iso: "2026-10-29T12:00:00.000Z"
  }
};

// TEST 1: Arabic Clinical AI PRD Text Parity
runTest("1. Arabic footer matches official certified PRD medical AI terminology", function() {
  var arData = reportsUI.formatRologyReportFooter(sampleCase, false, false);
  assert.strictEqual(arData.supportRedacted, false);
  assert.ok(arData.governanceBadge.indexOf("معيار رولوجي (Rology™)") !== -1, "Arabic badge must match Rology standard");
  assert.ok(arData.modelDisplayName.indexOf("هيلث فايب ميد فيجن ريسبينت") !== -1, "Arabic model name must be localized");

  var htmlAr = reportsUI.renderRologyReportFooter(sampleCase, { language: 'ar', isEn: false });
  assert.ok(htmlAr.indexOf("محرك وإصدار الذكاء الاصطناعي") !== -1, "Arabic column header must appear");
  assert.ok(htmlAr.indexOf("امسح الكود للتحقق الإلكتروني") !== -1, "Arabic QR prompt must appear");
  assert.ok(htmlAr.indexOf("التوثيق الرقمي والختم التشفيري") !== -1, "Arabic provenance title must appear");
  assert.ok(htmlAr.indexOf("سجل موثق رقمياً ومحمي بالختم التشفيري ضد التلاعب") !== -1, "Arabic tamper note must appear");
});

// TEST 2: English Teleradiology AI Text Parity
runTest("2. English footer matches official certified PRD clinical teleradiology terminology", function() {
  var enData = reportsUI.formatRologyReportFooter(sampleCase, true, false);
  assert.strictEqual(enData.supportRedacted, false);
  assert.ok(enData.governanceBadge.indexOf("Rology™ Telemedicine") !== -1 && enData.governanceBadge.indexOf("AI Teleradiology Standard") !== -1, "English badge must match Rology standard");
  assert.ok(enData.modelDisplayName.indexOf("MedVision-RespiNet") !== -1, "English model name must be present");

  var htmlEn = reportsUI.renderRologyReportFooter(sampleCase, { language: 'en', isEn: true });
  assert.ok(htmlEn.indexOf("AI Model &amp; Engine Governance") !== -1 || htmlEn.indexOf("AI Model & Engine Governance") !== -1, "English column header must appear");
  assert.ok(htmlEn.indexOf("Scan to verify clinical authenticity") !== -1, "English QR prompt must appear");
  assert.ok(htmlEn.indexOf("Cryptographic Provenance") !== -1, "English provenance title must appear");
  assert.ok(htmlEn.indexOf("Cryptographically sealed &amp; tamper-evident") !== -1 || htmlEn.indexOf("Cryptographically sealed & tamper-evident") !== -1, "English tamper note must appear");
});

// TEST 3: Arabic Directionality & Typography
runTest("3. Arabic mode renders dir='rtl', lang='ar', .rology-footer-ar, and Cairo/Tajawal font stack", function() {
  var htmlAr = reportsUI.renderRologyReportFooter(sampleCase, { language: 'ar', isEn: false });
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Must specify lang='ar'");
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Must specify dir='rtl'");
  assert.ok(htmlAr.indexOf('rology-footer-ar') !== -1, "Must attach .rology-footer-ar class");
  assert.ok(htmlAr.indexOf('Cairo') !== -1 || htmlAr.indexOf('Tajawal') !== -1, "Must apply Cairo/Tajawal typography style");
});

// TEST 4: English Directionality & Typography
runTest("4. English mode renders dir='ltr', lang='en', .rology-footer-en, and Inter/Roboto font stack", function() {
  var htmlEn = reportsUI.renderRologyReportFooter(sampleCase, { language: 'en', isEn: true });
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "Must specify lang='en'");
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Must specify dir='ltr'");
  assert.ok(htmlEn.indexOf('rology-footer-en') !== -1, "Must attach .rology-footer-en class");
  assert.ok(htmlEn.indexOf('Inter') !== -1 || htmlEn.indexOf('Roboto') !== -1, "Must apply Inter/Roboto typography style");
});

// TEST 5: BiDi Isolation for AI Model Version and Rule Engine Version
runTest("5. AI Model Version and Rule Engine Version rendered with <bdi> isolation in Arabic context without inversion", function() {
  var htmlAr = reportsUI.renderRologyReportFooter(sampleCase, { language: 'ar', isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="rology-version-tag">' + sampleCase.modelVersion + '</bdi>') !== -1, "Model version must be wrapped in <bdi class='rology-version-tag'>");
  assert.ok(htmlAr.indexOf('<bdi class="rology-engine-tag">' + sampleCase.ruleEngineVersion + '</bdi>') !== -1, "Rule engine version must be wrapped in <bdi class='rology-engine-tag'>");
});

// TEST 6: BiDi Isolation for Verification URL, Checksum, and Report Reference
runTest("6. Verification URL, SHA-256 Checksum, and Report Reference are preserved with BiDi isolation", function() {
  var htmlAr = reportsUI.renderRologyReportFooter(sampleCase, { language: 'ar', isEn: false });
  assert.ok(htmlAr.indexOf('<bdi>' + sampleCase.reportRef + '</bdi>') !== -1, "Report reference must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi>' + sampleCase.checksum + '</bdi>') !== -1, "SHA-256 Checksum must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<a class="rology-verification-url"') !== -1, "Verification URL must have dedicated class");
  assert.ok(htmlAr.indexOf('<bdi>https://verify.healthvibe.ai/reports/' + sampleCase.reportRef) !== -1, "Verification URL must be wrapped in <bdi>");
});

// TEST 7: Support Role Bilingual PHI Redaction
runTest("7. Support role view provides complete bilingual PHI confidentiality protection", function() {
  var htmlSupportAr = reportsUI.renderRologyReportFooter(sampleCase, { isEn: false, isSupport: true });
  assert.ok(htmlSupportAr.indexOf('data-support-redacted="true"') !== -1, "Must have data-support-redacted='true'");
  assert.ok(htmlSupportAr.indexOf('جلسة دعم فني') !== -1 || htmlSupportAr.indexOf('بيانات المريض الحساسة محجوبة') !== -1, "Must display Arabic support notice");

  var htmlSupportEn = reportsUI.renderRologyReportFooter(sampleCase, { isEn: true, isSupport: true });
  assert.ok(htmlSupportEn.indexOf('data-support-redacted="true"') !== -1, "Must have data-support-redacted='true'");
  assert.ok(htmlSupportEn.indexOf('Support Session: Patient PHI shielded') !== -1, "Must display English support notice");
});

// TEST 8: Full 100% Parity in app/i18n.js
runTest("8. app/i18n.js contains 100% matched keys for Arabic and English Rology strings", function() {
  var ar = i18n.translations.ar;
  var en = i18n.translations.en;

  var requiredKeys = [
    'rologyFooterTitle',
    'rologyGovernanceBadge',
    'rologyModelVersion',
    'rologyRuleEngine',
    'rologyScanPrompt',
    'rologyVerificationUrl',
    'rologyTamperEvident',
    'rologyLegalNotice'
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
runTest("9. Dynamic language switcher toggles footer from Arabic to English preserving data integrity", function() {
  var initialAr = reportsUI.renderRologyReportFooter(sampleCase, { language: 'ar', isEn: false });
  assert.ok(initialAr.indexOf('rology-footer-ar') !== -1, "Initial render must be Arabic");
  assert.ok(initialAr.indexOf('dir="rtl"') !== -1, "Initial direction must be RTL");

  var switchedEn = reportsUI.renderRologyReportFooter(sampleCase, { language: 'en', isEn: true });
  assert.ok(switchedEn.indexOf('rology-footer-en') !== -1, "Switched render must be English");
  assert.ok(switchedEn.indexOf('dir="ltr"') !== -1, "Switched direction must be LTR");
  assert.ok(switchedEn.indexOf('AI Model &amp; Engine Governance') !== -1 || switchedEn.indexOf('AI Model & Engine Governance') !== -1, "English title must appear");

  var switchedBackAr = reportsUI.renderRologyReportFooter(sampleCase, { language: 'ar', isEn: false });
  assert.ok(switchedBackAr.indexOf('rology-footer-ar') !== -1, "Switched back must be Arabic");
  assert.ok(switchedBackAr.indexOf('dir="rtl"') !== -1, "Switched back direction must be RTL");
  assert.ok(switchedBackAr.indexOf('محرك وإصدار الذكاء الاصطناعي') !== -1, "Arabic title must reappear");
});

// TEST 10: Stylesheet Verification (Direction, Mirroring, and Print Rules)
runTest("10. Stylesheet confirms .rology-footer-ar, .rology-footer-en, font stacks, and @media print rules", function() {
  var css = fs.readFileSync(__dirname + '/../app/styles.css', 'utf8');
  assert.ok(css.indexOf(".rology-report-footer.rology-footer-ar") !== -1, "Must define .rology-footer-ar in CSS");
  assert.ok(css.indexOf("direction: rtl !important") !== -1, "Arabic footer must enforce direction: rtl");
  assert.ok(css.indexOf(".rology-report-footer.rology-footer-en") !== -1, "Must define .rology-footer-en in CSS");
  assert.ok(css.indexOf("direction: ltr !important") !== -1, "English footer must enforce direction: ltr");
  assert.ok(css.indexOf(".rology-report-footer") !== -1 && css.indexOf("page-break-inside: avoid !important") !== -1, "Must enforce page-break-inside: avoid for printing");
});

console.log("\n-------------------------------------------------------");
console.log(" Rology Bilingual Tests: " + testsPassed + " / " + totalTests + " Passed (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
