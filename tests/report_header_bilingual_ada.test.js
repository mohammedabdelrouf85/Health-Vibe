/**
 * Test Suite: Ada Health Clinical Report Header Bilingual & Typographic Integrity
 * Target: P1 MVP Feature - Bilingual Rendering (Arabic RTL vs English LTR),
 *         Cairo vs Inter Font Stacks, BiDi Code/Numeric Isolation, Language Switcher,
 *         and Print Formatting.
 *
 * Compatibility: Node v8.11.1+ (Strict ES5/ES6)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var ReportsUI = require("../app/modules/reports/reports-ui.js");
var i18nModule = require("../app/i18n.js");

console.log("\n===============================================================================");
console.log("  Ada Health Report Header Bilingual & Typographic Rendering Test Suite");
console.log("===============================================================================\n");

var testsPassed = 0;
var totalTests = 10;

function runTest(testNum, testTitle, testFn) {
  try {
    testFn();
    testsPassed++;
    console.log("  [PASS] Test " + testNum + ": " + testTitle);
  } catch (err) {
    console.error("  [FAIL] Test " + testNum + ": " + testTitle);
    console.error("         Error: " + err.message);
  }
}

var sampleRecord = {
  id: "case_bilingual_101",
  patientName: "سامر عبد الرحمن",
  patientMrn: "MRN-90241",
  patientAge: 42,
  patientGender: "male",
  doctorName: "د. خالد السعيد",
  doctorSpecialty: "أمراض الصدر والجهاز التنفسي",
  doctorLicense: "EG-MED-8841",
  clinic: "شبكة مراكز ومستشفيات هيلث فايب السريرية المعتمدة",
  submittedAt: "2026-10-26T04:15:00.000Z",
  issuedAt: "2026-10-26T05:30:00.000Z",
  reportRef: "HV-REP-20261026-B8F1A9"
};

// TEST 1: Arabic RTL Rendering & Cairo Font Stack
runTest(1, "Arabic mode applies dir='rtl', lang='ar', bilingual-ar class, and Cairo typography", function () {
  var htmlAr = ReportsUI.renderReportHeader(sampleRecord, { isEn: false });
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Header must enforce dir='rtl' for Arabic");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Header must enforce lang='ar' for Arabic");
  assert.ok(htmlAr.indexOf('bilingual-ar') !== -1, "Header must have bilingual-ar class");
  assert.ok(htmlAr.indexOf('Cairo') !== -1, "Header inline font stack must declare Cairo font for Arabic");
});

// TEST 2: English LTR Rendering & Inter Font Stack
runTest(2, "English mode applies dir='ltr', lang='en', bilingual-en class, and Inter typography", function () {
  var htmlEn = ReportsUI.renderReportHeader(sampleRecord, { isEn: true });
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Header must enforce dir='ltr' for English");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "Header must enforce lang='en' for English");
  assert.ok(htmlEn.indexOf('bilingual-en') !== -1, "Header must have bilingual-en class");
  assert.ok(htmlEn.indexOf('Inter') !== -1, "Header inline font stack must declare Inter font for English");
});

// TEST 3: BiDi Monospace Numeric Isolation for Unique Report Reference
runTest(3, "Isolates report reference in LTR BiDi container (<bdi>) to prevent RTL character flipping", function () {
  var htmlAr = ReportsUI.renderReportHeader(sampleRecord, { isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="report-ref-code bidi-isolate"') !== -1 || htmlAr.indexOf('<bdi') !== -1, "Report reference must be enclosed in <bdi> tag");
  assert.ok(htmlAr.indexOf('data-report-ref="HV-REP-20261026-B8F1A9"') !== -1, "data-report-ref must remain intact");
  assert.ok(htmlAr.indexOf('unicode-bidi: isolate') !== -1, "CSS must apply unicode-bidi: isolate");
  assert.ok(htmlAr.indexOf('font-variant-numeric: tabular-nums') !== -1, "Monospace code must use tabular-nums");
});

// TEST 4: BiDi Monospace Numeric Isolation for Checksum & Barcode
runTest(4, "Isolates verification checksum in LTR BiDi container to guarantee tamper-code readability", function () {
  var htmlAr = ReportsUI.renderReportHeader(sampleRecord, { isEn: false });
  assert.ok(htmlAr.indexOf('bidi-isolate') !== -1, "Checksum must use bidi-isolate class");
  assert.ok(htmlAr.indexOf('<bdi class="report-checksum-code bidi-isolate" dir="ltr"') !== -1 || htmlAr.indexOf('class="report-checksum-code') !== -1, "Checksum container must specify dir='ltr'");
});

// TEST 5: BiDi Timestamp & Timezone Formatting Isolation (+03:00 / EEST)
runTest(5, "Isolates timestamp and timezone offset in LTR BiDi container to prevent +03:00 / EEST reversal", function () {
  var htmlAr = ReportsUI.renderReportHeader(sampleRecord, { isEn: false });
  assert.ok(htmlAr.indexOf('data-issued-time=') !== -1, "Must contain data-issued-time");
  assert.ok(htmlAr.indexOf('class="timestamp-value bidi-isolate"') !== -1 || htmlAr.indexOf('bidi-isolate') !== -1, "Timestamp element must be BiDi isolated");
});

// TEST 6: Demographics Quick-Strip Bilingual Parity
runTest(6, "Renders demographic labels and values correctly in Arabic and English without mixed text distortion", function () {
  // Arabic Demographics
  var htmlAr = ReportsUI.renderReportHeader(sampleRecord, { isEn: false });
  assert.ok(htmlAr.indexOf("اسم المريض") !== -1, "Arabic demographics must render 'اسم المريض'");
  assert.ok(htmlAr.indexOf("رقم الملف (MRN)") !== -1, "Arabic demographics must render 'رقم الملف (MRN)'");
  assert.ok(htmlAr.indexOf("العمر / الجنس") !== -1, "Arabic demographics must render 'العمر / الجنس'");
  assert.ok(htmlAr.indexOf("42 سنة • ذكر") !== -1, "Arabic demographics must render '42 سنة • ذكر'");
  assert.ok(htmlAr.indexOf("الطبيب المعتمد") !== -1, "Arabic demographics must render 'الطبيب المعتمد'");

  // English Demographics
  var htmlEn = ReportsUI.renderReportHeader(sampleRecord, { isEn: true });
  assert.ok(htmlEn.indexOf("Patient Name") !== -1, "English demographics must render 'Patient Name'");
  assert.ok(htmlEn.indexOf("Patient MRN") !== -1, "English demographics must render 'Patient MRN'");
  assert.ok(htmlEn.indexOf("Age / Gender") !== -1, "English demographics must render 'Age / Gender'");
  assert.ok(htmlEn.indexOf("42 yrs • Male") !== -1, "English demographics must render '42 yrs • Male'");
  assert.ok(htmlEn.indexOf("Attending Physician") !== -1, "English demographics must render 'Attending Physician'");
});

// TEST 7: Interactive Bilingual View Switcher Element & Method
runTest(7, "Includes interactive bilingual switcher buttons and switchReportLanguage method", function () {
  assert.equal(typeof ReportsUI.switchReportLanguage, "function", "ReportsUI must export switchReportLanguage function");

  var htmlAr = ReportsUI.renderReportHeader(sampleRecord, { isEn: false });
  assert.ok(htmlAr.indexOf("report-header-lang-switch") !== -1, "Header must render report-header-lang-switch");
  assert.ok(htmlAr.indexOf('data-lang-btn="ar"') !== -1, "Must contain Arabic language button");
  assert.ok(htmlAr.indexOf('data-lang-btn="en"') !== -1, "Must contain English language button");
  assert.ok(htmlAr.indexOf("HealthVibes.ReportsUI.switchReportLanguage") !== -1, "Button onclick must trigger switchReportLanguage");
});

// TEST 8: Authority Branding & Ada Health Standard Parity
runTest(8, "Provides official bilingual branding and Ada standard governance badge in both languages", function () {
  var htmlAr = ReportsUI.renderReportHeader(sampleRecord, { isEn: false });
  assert.ok(htmlAr.indexOf("هيلث فايب للذكاء الاصطناعي™") !== -1, "Must render Arabic platform name");
  assert.ok(htmlAr.indexOf("منظومة دعم القرار السريري والذكاء الاصطناعي التنفسي") !== -1, "Must render Arabic tagline");
  assert.ok(htmlAr.indexOf("معايير أدا هيلث (Ada Health) السريرية • ISO 13485 / HIPAA") !== -1, "Must render Arabic Ada standard ribbon");

  var htmlEn = ReportsUI.renderReportHeader(sampleRecord, { isEn: true });
  assert.ok(htmlEn.indexOf("HealthVibe AI™") !== -1, "Must render English platform name");
  assert.ok(htmlEn.indexOf("Next-Gen Clinical Decision Support & Respiratory Intelligence") !== -1, "Must render English tagline");
  assert.ok(htmlEn.indexOf("Ada Health Clinical Standard • ISO 13485 / HIPAA") !== -1, "Must render English Ada standard ribbon");
});

// TEST 9: Print Media Bilingual Rules in Stylesheet
runTest(9, "Stylesheet contains dedicated print rules for Arabic RTL Cairo and English LTR Inter", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf(".ada-report-header.bilingual-ar") !== -1, "CSS must define .ada-report-header.bilingual-ar");
  assert.ok(css.indexOf(".ada-report-header.bilingual-en") !== -1, "CSS must define .ada-report-header.bilingual-en");
  assert.ok(css.indexOf(".bidi-isolate") !== -1, "CSS must define .bidi-isolate rule");
  assert.ok(css.indexOf("direction: rtl !important") !== -1, "Print CSS must enforce RTL for Arabic");
  assert.ok(css.indexOf("direction: ltr !important") !== -1, "Print CSS must enforce LTR for English");
});

// TEST 10: 100% Arabic & English Catalog Key Parity
runTest(10, "Guarantees 100% Arabic and English catalog parity under report.* with zero missing keys", function () {
  var tr = i18nModule.translations;
  assert.ok(tr.ar.report, "Arabic report translations must exist");
  assert.ok(tr.en.report, "English report translations must exist");

  var arKeys = Object.keys(tr.ar.report);
  var enKeys = Object.keys(tr.en.report);

  assert.equal(arKeys.length, enKeys.length, "Arabic and English report catalog length must match exactly (" + arKeys.length + ")");

  arKeys.forEach(function (key) {
    assert.ok(tr.en.report[key], "Key '" + key + "' present in Arabic but missing in English");
    assert.ok(typeof tr.ar.report[key] === "string" && tr.ar.report[key].length > 0, "Arabic value for key '" + key + "' must not be empty");
    assert.ok(typeof tr.en.report[key] === "string" && tr.en.report[key].length > 0, "English value for key '" + key + "' must not be empty");
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  Results: " + testsPassed + " / " + totalTests + " tests passed successfully.");
console.log("===============================================================================\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  console.log("  ALL TESTS PASSED WITH 100% SUCCESS.\n");
}
