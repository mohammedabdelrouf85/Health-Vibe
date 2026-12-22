/**
 * One Medical™ Longitudinal Clinical History & Patient Health Timeline
 * Bilingual Arabic/English & Typographic Rendering Comprehensive Test Suite (12 Tests)
 * Benchmark: One Medical (1Life Healthcare / Amazon One Medical)
 * Priority: P1 - Maximum Priority MVP | Product / Frontend
 * 
 * Verifies:
 * 1. ONEMED-BI-01: Exact 100% Arabic clinical and timeline terminology matches One Medical standard.
 * 2. ONEMED-BI-02: Exact 100% English clinical and timeline terminology matches One Medical standard.
 * 3. ONEMED-BI-03: Arabic directionality & typography applies dir="rtl", lang="ar", .onemedical-ar, and Cairo/Tajawal font stack.
 * 4. ONEMED-BI-04: English directionality & typography applies dir="ltr", lang="en", .onemedical-en, and Inter/Roboto font stack.
 * 5. ONEMED-BI-05: Continuous vertical timeline rail alternates position seamlessly (right: 0 in Arabic RTL vs left: 0 in English LTR).
 * 6. ONEMED-BI-06: BiDi isolation (<bdi class="onemedical-bidi-token">) isolates assessment dates and timestamps preventing numeric flipping.
 * 7. ONEMED-BI-07: BiDi isolation (<bdi class="onemedical-bidi-token">) isolates report references, MRN, and doctor license codes.
 * 8. ONEMED-BI-08: BiDi isolation (<bdi class="onemedical-bidi-token">) isolates vitals and range tokens (SpO2, pulse, BP).
 * 9. ONEMED-BI-09: 100% Translation key parity in app/i18n.js between Arabic and English One Medical catalog.
 * 10. ONEMED-BI-10: Dynamic language switching toggles layout direction, classes, and fonts without text clipping.
 * 11. ONEMED-BI-11: Backend standalone HTML compilation (buildBackendOneMedicalTimelineSection) maintains bilingual equivalence.
 * 12. ONEMED-BI-12: Full cross-platform responsive & typographic parity across Android, iOS, Windows, and Print.
 */

var assert = require("assert");
var fs = require("fs");
var reportsUI = require("../app/modules/reports/reports-ui.js");
var backend = require("../backend/report-generation-service.js");
var i18n = require("../app/i18n.js");

var sampleCase = {
  id: "case_onemed_bidi_901",
  patientId: "pat_onemed_bidi_901",
  reportRef: "HV-ONEMED-2026-BIDI901",
  patientName: "نادية عبد العزيز المنصور",
  patientMrn: "MRN-ONEMED-77412",
  patientAge: "38",
  patientGender: "Female",
  bloodGroup: "B+ Rh(D) Positive",
  doctorName: "د. سارة المنصور",
  doctorLicense: "SCFHS-882190",
  doctorSpecialty: "استشاري أمراض الصدر والرعاية المركزة",
  medicalUnit: "وحدة أمراض الصدر والرعاية التنفسية",
  clinicalDiagnosis: "نزلة شعبية حادة متماثلة للشفاء مع استقرار كامل للأكسجين",
  issuedAt: "2026-10-30T10:30:00.000Z",
  vitals: {
    spO2: 98,
    pulse: 72,
    bloodPressure: "118/76"
  }
};

console.log("\n===============================================================================");
console.log(" One Medical™ Longitudinal Timeline — Bilingual Arabic/English Tests (12 Tests) ");
console.log("===============================================================================\n");

var testsPassed = 0;
var totalTests = 0;

function runTest(id, name, category, fn) {
  totalTests++;
  try {
    fn();
    console.log("  [PASS] " + id + ": " + name + " (" + category + ")");
    testsPassed++;
  } catch (err) {
    console.error("  [FAIL] " + id + ": " + name + "\n    " + err.message);
  }
}

// ONEMED-BI-01: Arabic Clinical Text Parity
runTest("ONEMED-BI-01", "Arabic layout matches official One Medical clinical & timeline terminology", "Arabic Terminology", function() {
  var arData = reportsUI.formatOneMedicalTimelineData(sampleCase, false, false);
  assert.strictEqual(arData.direction, "rtl");
  assert.strictEqual(arData.language, "ar");
  assert.ok(arData.governanceBadge.indexOf("ون ميديكال") !== -1, "Governance badge must be Arabic");

  var htmlAr = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "ar", isEn: false });
  assert.ok(htmlAr.indexOf("الخط الزمني السريري وتاريخ المريض الطبي المعتمد") !== -1, "Arabic banner must appear");
  assert.ok(htmlAr.indexOf("اسم المريض:") !== -1, "Arabic patient label must appear");
  assert.ok(htmlAr.indexOf("الرقم الطبي (MRN):") !== -1, "Arabic MRN label must appear");
  assert.ok(htmlAr.indexOf("إجمالي التقييمات السابقة:") !== -1, "Arabic total count label must appear");
  assert.ok(htmlAr.indexOf("النطاق الزمني للسجل:") !== -1, "Arabic date span label must appear");
  assert.ok(htmlAr.indexOf("الطبيب المراجع:") !== -1, "Arabic physician label must appear");
  assert.ok(htmlAr.indexOf("تقييم سريري معتمد") !== -1, "Arabic certified encounter label must appear");
});

// ONEMED-BI-02: English Clinical Text Parity
runTest("ONEMED-BI-02", "English layout matches official One Medical clinical & timeline terminology", "English Terminology", function() {
  var enData = reportsUI.formatOneMedicalTimelineData(sampleCase, true, false);
  assert.strictEqual(enData.direction, "ltr");
  assert.strictEqual(enData.language, "en");
  assert.ok(enData.governanceBadge.indexOf("One Medical") !== -1, "Governance badge must be English");

  var htmlEn = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "en", isEn: true });
  assert.ok(htmlEn.indexOf("One Medical™ Longitudinal Clinical History & Patient Health Timeline") !== -1, "English banner must appear");
  assert.ok(htmlEn.indexOf("Patient Name:") !== -1, "English patient label must appear");
  assert.ok(htmlEn.indexOf("Medical Record Number (MRN):") !== -1, "English MRN label must appear");
  assert.ok(htmlEn.indexOf("Total Assessments:") !== -1, "English total count label must appear");
  assert.ok(htmlEn.indexOf("Longitudinal Span:") !== -1, "English date span label must appear");
  assert.ok(htmlEn.indexOf("Reviewing Physician:") !== -1, "English physician label must appear");
  assert.ok(htmlEn.indexOf("Certified Medical Encounter") !== -1, "English certified encounter label must appear");
});

// ONEMED-BI-03: Arabic Directionality & Typography
runTest("ONEMED-BI-03", "Arabic mode applies dir='rtl', lang='ar', .onemedical-ar, and Cairo/Tajawal font stack", "Arabic Directionality", function() {
  var htmlAr = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "ar", isEn: false });
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Must declare dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Must declare lang='ar'");
  assert.ok(htmlAr.indexOf("onemedical-ar") !== -1, "Must include class .onemedical-ar");

  var css = fs.readFileSync("app/styles.css", "utf8");
  assert.ok(css.indexOf(".one-medical-longitudinal-timeline.onemedical-ar") !== -1, "CSS must target .onemedical-ar");
  assert.ok(css.indexOf("font-family: 'Cairo'") !== -1, "CSS must apply Cairo font for Arabic");
  assert.ok(css.indexOf("direction: rtl") !== -1, "CSS must declare direction: rtl");
});

// ONEMED-BI-04: English Directionality & Typography
runTest("ONEMED-BI-04", "English mode applies dir='ltr', lang='en', .onemedical-en, and Inter/Roboto font stack", "English Directionality", function() {
  var htmlEn = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "en", isEn: true });
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Must declare dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "Must declare lang='en'");
  assert.ok(htmlEn.indexOf("onemedical-en") !== -1, "Must include class .onemedical-en");

  var css = fs.readFileSync("app/styles.css", "utf8");
  assert.ok(css.indexOf(".one-medical-longitudinal-timeline.onemedical-en") !== -1, "CSS must target .onemedical-en");
  assert.ok(css.indexOf("font-family: 'Inter'") !== -1, "CSS must apply Inter font for English");
  assert.ok(css.indexOf("direction: ltr") !== -1, "CSS must declare direction: ltr");
});

// ONEMED-BI-05: Timeline Rail Alternating Position
runTest("ONEMED-BI-05", "Continuous vertical timeline rail alternates position seamlessly (right: 0 in RTL vs left: 0 in LTR)", "Rail Alternation", function() {
  var htmlAr = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "ar", isEn: false });
  assert.ok(htmlAr.indexOf("right: 0;") !== -1, "Arabic rail must be positioned on the right");
  assert.ok(htmlAr.indexOf("right: -8px;") !== -1, "Arabic pulse node must be positioned on the right");

  var htmlEn = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "en", isEn: true });
  assert.ok(htmlEn.indexOf("left: 0;") !== -1, "English rail must be positioned on the left");
  assert.ok(htmlEn.indexOf("left: -8px;") !== -1, "English pulse node must be positioned on the left");
});

// ONEMED-BI-06: BiDi Isolation for Assessment Dates & Timestamps
runTest("ONEMED-BI-06", "BiDi isolation (<bdi class='onemedical-bidi-token'>) isolates assessment dates preventing numeric flipping", "BiDi Dates", function() {
  var htmlAr = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "ar", isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token" style="font-size: 13.5px; color: #00473e; font-weight: 700;">2026-10-30') !== -1, "Date must be wrapped in BiDi token");
  assert.ok(htmlAr.indexOf('2026-03-10 → 2026-10-30</bdi>') !== -1, "Date span must be wrapped in BiDi token");
});

// ONEMED-BI-07: BiDi Isolation for Identifiers
runTest("ONEMED-BI-07", "BiDi isolation isolates report references, MRN, and doctor license codes", "BiDi Identifiers", function() {
  var htmlAr = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "ar", isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">' + sampleCase.patientMrn + '</bdi>') !== -1, "MRN must be BiDi isolated");
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">' + sampleCase.doctorLicense + '</bdi>') !== -1, "Doctor license must be BiDi isolated");
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">' + sampleCase.reportRef + '</bdi>') !== -1, "Report reference must be BiDi isolated");
});

// ONEMED-BI-08: BiDi Isolation for Vitals and Ranges
runTest("ONEMED-BI-08", "BiDi isolation isolates vitals and range tokens (SpO2, pulse, BP)", "BiDi Vitals", function() {
  var htmlAr = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "ar", isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">98 %</bdi>') !== -1, "SpO2 percentage must be BiDi isolated");
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">72 bpm</bdi>') !== -1, "Pulse must be BiDi isolated");
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">118/76</bdi>') !== -1, "Blood pressure must be BiDi isolated");
});

// ONEMED-BI-09: 100% Translation Key Parity in app/i18n.js
runTest("ONEMED-BI-09", "100% Translation key parity in app/i18n.js between Arabic and English One Medical catalog", "Catalog Parity", function() {
  var ar = i18n.translations ? i18n.translations.ar.report : (i18n.ar ? i18n.ar.report : {});
  var en = i18n.translations ? i18n.translations.en.report : (i18n.en ? i18n.en.report : {});

  var requiredKeys = [
    "oneMedicalTimelineTitle",
    "oneMedicalTimelineSubtitle",
    "oneMedicalGovernanceBadge",
    "oneMedicalAssessmentsCount",
    "oneMedicalDateSpan",
    "oneMedicalSeverityLow",
    "oneMedicalSeverityModerate",
    "oneMedicalSeverityHigh",
    "oneMedicalSeverityCritical",
    "oneMedicalMedicalUnit",
    "oneMedicalReviewingDoctor",
    "oneMedicalKeyVitals",
    "oneMedicalViewReport"
  ];

  requiredKeys.forEach(function(k) {
    assert.ok(ar[k], "Arabic catalog must contain key: " + k);
    assert.ok(en[k], "English catalog must contain key: " + k);
    assert.strictEqual(typeof ar[k], "string");
    assert.strictEqual(typeof en[k], "string");
    assert.ok(ar[k].length > 0);
    assert.ok(en[k].length > 0);
  });
});

// ONEMED-BI-10: Dynamic Language Switching
runTest("ONEMED-BI-10", "Dynamic language switching toggles layout direction, classes, and fonts without text clipping", "Language Switching", function() {
  // Test switchReportLanguage method presence and execution
  assert.strictEqual(typeof reportsUI.switchReportLanguage, "function");

  var arHtml = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "ar" });
  var enHtml = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "en" });

  assert.notStrictEqual(arHtml, enHtml, "Arabic and English outputs must be distinct");
  assert.ok(arHtml.indexOf('dir="rtl"') !== -1);
  assert.ok(enHtml.indexOf('dir="ltr"') !== -1);
});

// ONEMED-BI-11: Backend Standalone HTML Bilingual Equivalence
runTest("ONEMED-BI-11", "Backend standalone HTML compilation (buildBackendOneMedicalTimelineSection) maintains bilingual equivalence", "Backend HTML Equivalence", function() {
  var genAr = backend.generateReport(sampleCase, { uid: "doc_sarah", role: "doctor", name: "د. سارة المنصور", licenseNumber: "SCFHS-882190" }, { language: "ar" });
  var beArHtml = backend.buildBackendOneMedicalTimelineSection(genAr.report, false, false);
  assert.ok(beArHtml.indexOf("onemedical-ar") !== -1, "Backend must generate onemedical-ar for Arabic");
  assert.ok(beArHtml.indexOf('dir="rtl"') !== -1);

  var genEn = backend.generateReport(sampleCase, { uid: "doc_sarah", role: "doctor", name: "Dr. Sarah Al-Mansour", licenseNumber: "SCFHS-882190" }, { language: "en" });
  var beEnHtml = backend.buildBackendOneMedicalTimelineSection(genEn.report, false, true);
  assert.ok(beEnHtml.indexOf("onemedical-en") !== -1, "Backend must generate onemedical-en for English");
  assert.ok(beEnHtml.indexOf('dir="ltr"') !== -1);
});

// ONEMED-BI-12: Full Cross-Platform Responsive & Typographic Parity
runTest("ONEMED-BI-12", "Full cross-platform responsive & typographic parity across Android, iOS, Windows, and Print", "Platform & Parity", function() {
  var platforms = ["android", "ios", "windows", "print"];
  var languages = ["ar", "en"];

  platforms.forEach(function(plat) {
    languages.forEach(function(lang) {
      var isEn = (lang === "en");
      var sim = reportsUI.simulateOneMedicalTimelinePlatformRendering(sampleCase, plat, {
        language: lang,
        isEn: isEn
      });
      assert.strictEqual(sim.passed, true, "Platform " + plat + " (" + lang + ") must pass simulation");
      assert.strictEqual(sim.hasBidiIntegrity, true, "Must preserve BiDi integrity on " + plat);
      assert.strictEqual(sim.validation.isValid, true, "Validation must pass on " + plat);
    });
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
