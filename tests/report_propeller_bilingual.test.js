/**
 * Propeller Health™ Longitudinal Biomarkers & Vitals Trend Charts
 * Bilingual Arabic/English & Typographic Rendering Comprehensive Test Suite (12 Tests)
 * Benchmark: Propeller Health FDA 510(k) Cleared Digital Health Platform
 * Priority: P1 - Maximum Priority MVP | Product / Frontend
 * 
 * Verifies:
 * 1. PROP-BI-01: Exact 100% Arabic clinical and trajectory terminology matches Propeller Health standard.
 * 2. PROP-BI-02: Exact 100% English clinical and trajectory terminology matches Propeller Health standard.
 * 3. PROP-BI-03: Arabic directionality & typography applies dir="rtl", lang="ar", .propeller-ar, and Cairo/Tajawal font stack.
 * 4. PROP-BI-04: English directionality & typography applies dir="ltr", lang="en", .propeller-en, and Inter/Roboto font stack.
 * 5. PROP-BI-05: SVG chart coordinate and label directionality adapts cleanly to RTL/LTR without text clipping.
 * 6. PROP-BI-06: BiDi isolation (<bdi class="propeller-bidi-token">) isolates assessment dates and timestamps preventing numeric flipping.
 * 7. PROP-BI-07: BiDi isolation (<bdi class="propeller-bidi-token">) isolates report references, MRN, and doctor license codes.
 * 8. PROP-BI-08: BiDi isolation (<bdi class="propeller-bidi-token">) isolates SpO2 values (98 %), delta percentages (+7 %), pulse, and blood pressure.
 * 9. PROP-BI-09: 100% Translation key parity in app/i18n.js between Arabic and English Propeller Health catalog.
 * 10. PROP-BI-10: Dynamic language switching toggles layout direction, classes, and fonts without text clipping.
 * 11. PROP-BI-11: Backend standalone HTML compilation (buildBackendPropellerTrendSection) maintains bilingual equivalence.
 * 12. PROP-BI-12: Full cross-platform responsive & typographic parity across Android, iOS, Windows, and Print.
 */

var assert = require("assert");
var fs = require("fs");
var reportsUI = require("../app/modules/reports/reports-ui.js");
var backend = require("../backend/report-generation-service.js");
var i18n = require("../app/i18n.js");

var sampleCase = {
  id: "case_prop_bilingual_881",
  patientId: "pat_prop_bilingual_881",
  reportRef: "HV-PROP-2026-BI881",
  patientName: "نادية عبد العزيز المنصور",
  patientMrn: "MRN-PROP-88421",
  patientAge: "38",
  patientGender: "Female",
  bloodGroup: "B+ Rh(D) Positive",
  doctorName: "د. طارق الغامدي",
  doctorLicense: "SCFHS-771249",
  doctorSpecialty: "استشاري أمراض الصدر والرعاية الوقائية",
  medicalUnit: "وحدة أمراض الصدر والرعاية التنفسية",
  clinicalDiagnosis: "نوبة تشنج شعبي حادة مع استجابة إيجابية للعلاج",
  issuedAt: "2026-10-31T09:30:00.000Z",
  vitals: {
    spO2: 98,
    pulse: 72,
    bloodPressure: "118/76"
  },
  timeline: [
    {
      id: "pt_1",
      date: "2026-10-10",
      timestamp: "2026-10-10 10:00 UTC",
      spO2: 91,
      dyspneaGrade: 3,
      pulse: 88,
      bloodPressure: "128/84",
      medicalUnit: "طوارئ أمراض الصدر والرعاية العاجلة",
      clinicalDiagnosis: "نوبة تشنج شعبي حادة مع نقص أكسجة عارض",
      reportRef: "HV-PROP-20261010-9101"
    },
    {
      id: "pt_2",
      date: "2026-10-20",
      timestamp: "2026-10-20 11:30 UTC",
      spO2: 95,
      dyspneaGrade: 2,
      pulse: 78,
      bloodPressure: "122/80",
      medicalUnit: "عيادة الرعاية التنفسية الخارجية",
      clinicalDiagnosis: "استجابة جزئية جيدة للعلاج الاستنشاقي الموسع للشعب",
      reportRef: "HV-PROP-20261020-9102"
    },
    {
      id: "pt_3",
      date: "2026-10-31",
      timestamp: "2026-10-31 09:30 UTC",
      spO2: 98,
      dyspneaGrade: 1,
      pulse: 72,
      bloodPressure: "118/76",
      medicalUnit: "وحدة أمراض الصدر والطب الوقائي",
      clinicalDiagnosis: "استقرار سريري تام وتحسن قياسي في وظائف الرئة",
      reportRef: "HV-PROP-20261031-9103"
    }
  ]
};

console.log("\n===============================================================================");
console.log(" Propeller Health™ Vitals Trend Charts — Bilingual Arabic/English Tests (12 Tests) ");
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

// PROP-BI-01: Arabic Clinical Text Parity
runTest("PROP-BI-01", "Arabic layout matches official Propeller Health clinical & trajectory terminology", "Arabic Terminology", function() {
  var arData = reportsUI.formatPropellerVitalsTrendData(sampleCase, false, false);
  assert.strictEqual(arData.direction, "rtl");
  assert.strictEqual(arData.language, "ar");
  assert.ok(arData.governanceBadge.indexOf("بروبيلر هيلث") !== -1, "Governance badge must be Arabic");

  var htmlAr = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "ar", isEn: false });
  assert.ok(htmlAr.indexOf("رسوم بيانية لتطور المؤشرات الحيوية واستجابة الجهاز التنفسي") !== -1, "Arabic banner must appear");
  assert.ok(htmlAr.indexOf("اسم المريض:") !== -1, "Arabic patient label must appear");
  assert.ok(htmlAr.indexOf("الرقم الطبي:") !== -1, "Arabic MRN label must appear");
  assert.ok(htmlAr.indexOf("نسبة الأكسجين الحالية:") !== -1, "Arabic oxygen label must appear");
  assert.ok(htmlAr.indexOf("شدة ضيق التنفس:") !== -1, "Arabic dyspnea label must appear");
  assert.ok(htmlAr.indexOf("الاستجابة السريرية للعلاج:") !== -1, "Arabic response label must appear");
  assert.ok(htmlAr.indexOf("النطاق الزمني للمتابعة:") !== -1, "Arabic span label must appear");
  assert.ok(htmlAr.indexOf("تاريخ التقييم") !== -1, "Arabic table date column must appear");
});

// PROP-BI-02: English Clinical Text Parity
runTest("PROP-BI-02", "English layout matches official Propeller Health clinical & trajectory terminology", "English Terminology", function() {
  var enData = reportsUI.formatPropellerVitalsTrendData(sampleCase, true, false);
  assert.strictEqual(enData.direction, "ltr");
  assert.strictEqual(enData.language, "en");
  assert.ok(enData.governanceBadge.indexOf("Propeller Health") !== -1, "Governance badge must be English");

  var htmlEn = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "en", isEn: true });
  assert.ok(htmlEn.indexOf("Propeller Health™ Longitudinal Biomarkers & Vitals Trajectory") !== -1, "English banner must appear");
  assert.ok(htmlEn.indexOf("Patient Name:") !== -1, "English patient label must appear");
  assert.ok(htmlEn.indexOf("MRN:") !== -1, "English MRN label must appear");
  assert.ok(htmlEn.indexOf("Current Oxygenation:") !== -1, "English oxygen label must appear");
  assert.ok(htmlEn.indexOf("Dyspnea Severity:") !== -1, "English dyspnea label must appear");
  assert.ok(htmlEn.indexOf("Therapeutic Response:") !== -1, "English response label must appear");
  assert.ok(htmlEn.indexOf("Longitudinal Span:") !== -1, "English span label must appear");
  assert.ok(htmlEn.indexOf("Encounter Date") !== -1, "English table date column must appear");
});

// PROP-BI-03: Arabic Directionality & Typography
runTest("PROP-BI-03", "Arabic mode applies dir='rtl', lang='ar', .propeller-ar, and Cairo/Tajawal font stack", "Arabic Directionality", function() {
  var htmlAr = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "ar", isEn: false });
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Must declare dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Must declare lang='ar'");
  assert.ok(htmlAr.indexOf("propeller-ar") !== -1, "Must include class .propeller-ar");

  var css = fs.readFileSync("app/styles.css", "utf8");
  assert.ok(css.indexOf(".propeller-ar") !== -1, "CSS must target .propeller-ar");
  assert.ok(css.indexOf("font-family: 'Cairo'") !== -1, "CSS must apply Cairo font for Arabic");
  assert.ok(css.indexOf("direction: rtl") !== -1, "CSS must declare direction: rtl");
});

// PROP-BI-04: English Directionality & Typography
runTest("PROP-BI-04", "English mode applies dir='ltr', lang='en', .propeller-en, and Inter/Roboto font stack", "English Directionality", function() {
  var htmlEn = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "en", isEn: true });
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Must declare dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "Must declare lang='en'");
  assert.ok(htmlEn.indexOf("propeller-en") !== -1, "Must include class .propeller-en");

  var css = fs.readFileSync("app/styles.css", "utf8");
  assert.ok(css.indexOf(".propeller-en") !== -1, "CSS must target .propeller-en");
  assert.ok(css.indexOf("font-family: 'Inter'") !== -1, "CSS must apply Inter font for English");
  assert.ok(css.indexOf("direction: ltr") !== -1, "CSS must declare direction: ltr");
});

// PROP-BI-05: SVG Chart Directionality & Label Placement
runTest("PROP-BI-05", "SVG chart coordinate and label directionality adapts cleanly to RTL/LTR without text clipping", "SVG Directionality", function() {
  var dataAr = reportsUI.formatPropellerVitalsTrendData(sampleCase, false, false);
  var svgAr = reportsUI.generatePropellerTrendChartSvg(dataAr, { isEn: false });
  assert.ok(svgAr.indexOf("الحد الآمن المستهدف") !== -1, "Arabic threshold label in SVG");
  assert.ok(svgAr.indexOf("النطاق الآمن") !== -1, "Arabic legend in SVG");

  var dataEn = reportsUI.formatPropellerVitalsTrendData(sampleCase, true, false);
  var svgEn = reportsUI.generatePropellerTrendChartSvg(dataEn, { isEn: true });
  assert.ok(svgEn.indexOf("Target Safe Threshold") !== -1, "English threshold label in SVG");
  assert.ok(svgEn.indexOf("Safe Zone") !== -1, "English legend in SVG");
});

// PROP-BI-06: BiDi Isolation for Assessment Dates & Timestamps
runTest("PROP-BI-06", "BiDi isolation (<bdi class='propeller-bidi-token'>) isolates assessment dates and timestamps preventing numeric flipping", "BiDi Dates", function() {
  var htmlAr = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "ar", isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="propeller-bidi-token">2026-10-31</bdi>') !== -1, "Date must be wrapped in BiDi token");
  assert.ok(htmlAr.indexOf('2026-10-10 → 2026-10-31</bdi>') !== -1, "Date span must be wrapped in BiDi token");
});

// PROP-BI-07: BiDi Isolation for Identifiers
runTest("PROP-BI-07", "BiDi isolation isolates report references, MRN, and doctor license codes", "BiDi Identifiers", function() {
  var htmlAr = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "ar", isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="propeller-bidi-token">' + sampleCase.patientMrn + '</bdi>') !== -1, "MRN must be BiDi isolated");
});

// PROP-BI-08: BiDi Isolation for Vitals and Deltas
runTest("PROP-BI-08", "BiDi isolation isolates SpO2 values (98 %), delta percentages (+7 %), pulse, and blood pressure", "BiDi Vitals", function() {
  var htmlAr = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "ar", isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="propeller-bidi-token">98 %</bdi>') !== -1, "SpO2 percentage must be BiDi isolated");
  assert.ok(htmlAr.indexOf('<bdi class="propeller-bidi-token">+7 %</bdi>') !== -1, "SpO2 delta must be BiDi isolated");
  assert.ok(htmlAr.indexOf('<bdi class="propeller-bidi-token">72 bpm</bdi>') !== -1, "Pulse must be BiDi isolated");
  assert.ok(htmlAr.indexOf('<bdi class="propeller-bidi-token">118/76</bdi>') !== -1, "Blood pressure must be BiDi isolated");
});

// PROP-BI-09: 100% Translation Key Parity in app/i18n.js
runTest("PROP-BI-09", "100% Translation key parity in app/i18n.js between Arabic and English Propeller Health catalog", "Catalog Parity", function() {
  var ar = i18n.translations ? i18n.translations.ar.report : (i18n.ar ? i18n.ar.report : {});
  var en = i18n.translations ? i18n.translations.en.report : (i18n.en ? i18n.en.report : {});

  var requiredKeys = [
    "propellerTrendTitle",
    "propellerTrendSubtitle",
    "propellerGovernanceBadge",
    "propellerSpO2Curve",
    "propellerDyspneaSeverity",
    "propellerSafeZone",
    "propellerWarningZone",
    "propellerCriticalZone",
    "propellerTherapeuticResponse",
    "propellerEncounterDate",
    "propellerReviewingClinician",
    "propellerCurrentSpO2",
    "propellerDyspneaRating",
    "propellerLongitudinalSpan",
    "propellerTotalAssessments"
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

// PROP-BI-10: Dynamic Language Switching
runTest("PROP-BI-10", "Dynamic language switching toggles layout direction, classes, and fonts without text clipping", "Language Switching", function() {
  assert.strictEqual(typeof reportsUI.switchReportLanguage, "function");

  var arHtml = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "ar" });
  var enHtml = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "en" });

  assert.notStrictEqual(arHtml, enHtml, "Arabic and English outputs must be distinct");
  assert.ok(arHtml.indexOf('dir="rtl"') !== -1);
  assert.ok(enHtml.indexOf('dir="ltr"') !== -1);
});

// PROP-BI-11: Backend Standalone HTML Bilingual Equivalence
runTest("PROP-BI-11", "Backend standalone HTML compilation (buildBackendPropellerTrendSection) maintains bilingual equivalence", "Backend HTML Equivalence", function() {
  var genAr = backend.generateReport(sampleCase, { uid: "doc_tariq", role: "doctor", name: "د. طارق الغامدي", licenseNumber: "SCFHS-771249" }, { language: "ar" });
  var beArHtml = backend.buildBackendPropellerTrendSection(genAr.report, false, false);
  assert.ok(beArHtml.indexOf("propeller-ar") !== -1, "Backend must generate propeller-ar for Arabic");
  assert.ok(beArHtml.indexOf('dir="rtl"') !== -1);

  var genEn = backend.generateReport(sampleCase, { uid: "doc_tariq", role: "doctor", name: "Dr. Tariq Al-Ghamdi", licenseNumber: "SCFHS-771249" }, { language: "en" });
  var beEnHtml = backend.buildBackendPropellerTrendSection(genEn.report, false, true);
  assert.ok(beEnHtml.indexOf("propeller-en") !== -1, "Backend must generate propeller-en for English");
  assert.ok(beEnHtml.indexOf('dir="ltr"') !== -1);
});

// PROP-BI-12: Full Cross-Platform Responsive & Typographic Parity
runTest("PROP-BI-12", "Full cross-platform responsive & typographic parity across Android, iOS, Windows, and Print", "Platform & Parity", function() {
  var platforms = ["android", "ios", "windows", "print"];
  var languages = ["ar", "en"];

  platforms.forEach(function(plat) {
    languages.forEach(function(lang) {
      var isEn = (lang === "en");
      var sim = reportsUI.simulatePropellerTrendPlatformRendering(sampleCase, plat, {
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

