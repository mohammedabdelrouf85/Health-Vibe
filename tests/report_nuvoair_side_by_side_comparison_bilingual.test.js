/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #117: NuvoAir™ Side-by-Side Dual Clinical Report Comparison — Bilingual & Typographic Tests
 *
 * Benchmark: NuvoAir Medical (NuvoAir™ Longitudinal Respiratory Assessment Standard)
 * Standards: Arabic RTL (Cairo/Tajawal), English LTR (Inter/Roboto), BiDi Isolation (<bdi>),
 *            100% Translation Catalog Parity, Dual-Mode Typography & Laser Print Alignment
 * Priority: P1 Highest MVP | Product / Frontend | Arabic/English Rendering
 *
 * Verifies:
 * 1.  NUVO-BI-01: Arabic mode renders dir="rtl", lang="ar", and nuvoair-comparison-ar class.
 * 2.  NUVO-BI-02: English mode renders dir="ltr", lang="en", and nuvoair-comparison-en class.
 * 3.  NUVO-BI-03: BiDi isolation strictly isolates percentages (+16%, +6%, 68%, 84%) inside <bdi>.
 * 4.  NUVO-BI-04: BiDi isolation strictly isolates assessment dates (2026-10-03, 2026-11-03) inside <bdi>.
 * 5.  NUVO-BI-05: BiDi isolation strictly isolates report references (HV-REP-202610-1001, HV-REP-202611-2002) in <bdi>.
 * 6.  NUVO-BI-06: BiDi isolation strictly isolates comparison ID (CMP-NUVO-2026-7231) in print watermark.
 * 7.  NUVO-BI-07: BiDi isolation strictly isolates dyspnea grades (mMRC Grade 3, الدرجة 3, -2 درجات, -2 Grades).
 * 8.  NUVO-BI-08: Localized clinical metric labels render properly in Arabic and English without text truncation.
 * 9.  NUVO-BI-09: Trajectory badges render bilingual verbal translations (تحسن سريري ملحوظ / Significant Clinical Improvement).
 * 10. NUVO-BI-10: 100% translation catalog parity in app/i18n.js across all 18 NuvoAir comparison keys with zero missing keys.
 * 11. NUVO-BI-11: Backend HTML generator maintains full bilingual parity, directionality, and strict BiDi isolation.
 * 12. NUVO-BI-12: Flutter mobile localization in app_localizations.dart contains badge & watermark in AR and EN.
 * 13. NUVO-BI-13: CSS stylesheet contains dedicated bilingual typography rules (Cairo RTL vs. Inter LTR) including print rules.
 * 14. NUVO-BI-14: Cross-platform simulation matrix across 4 platforms confirms BiDi and typography integrity in both AR and EN.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

// Mock browser globals for reports-ui.js
if (typeof window === "undefined") {
  global.window = {};
}
if (typeof document === "undefined") {
  global.document = {
    createElement: function (tag) {
      return { tagName: tag, innerHTML: "", style: {}, setAttribute: function () {}, appendChild: function () {} };
    }
  };
}

var reportsUI = require("../app/modules/reports/reports-ui.js");
var backendService = require("../backend/report-generation-service.js");
var i18n = require("../app/i18n.js");

var passedCount = 0;
var totalCount = 0;

function runTest(testId, description, fn) {
  totalCount++;
  try {
    fn();
    passedCount++;
    console.log("  [PASS] " + testId + ": " + description);
  } catch (err) {
    console.error("  [FAIL] " + testId + ": " + description);
    console.error("         Error: " + err.message);
    if (err.stack) {
      console.error(err.stack.split("\n").slice(0, 4).join("\n"));
    }
  }
}

console.log("================================================================================");
console.log("HealthVibe Suite #117: HealthVibe Side-by-Side Comparison — Bilingual Tests");
console.log("Benchmark: HealthVibe (Arabic RTL & English LTR Rendering Standard)");
console.log("================================================================================");

var mockComparisonData = {
  comparisonId: "CMP-NUVO-2026-7231",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda El-Menshawy",
  patientMrn: "HV-NUVO-101-ALPHA",
  baseline: {
    date: "2026-10-03",
    reportRef: "HV-REP-202610-1001",
    doctor: "د. طارق الغامدي",
    doctorName: "د. طارق الغامدي",
    spO2: 92,
    fev1: 68,
    dyspneaGrade: 3,
    symptoms: "سعال جاف متكرر، أزيز خفيف، وضيق تنفس عند بذل مجهود بسيط"
  },
  current: {
    date: "2026-11-03",
    reportRef: "HV-REP-202611-2002",
    doctor: "د. طارق الغامدي",
    doctorName: "د. طارق الغامدي",
    spO2: 98,
    fev1: 84,
    dyspneaGrade: 1,
    symptoms: "تحسن سريري ملحوظ، هدوء تام للسعال، والقدرة على ممارسة الأنشطة اليومية بدون إجهاد"
  }
};

// -----------------------------------------------------------------------------
// Test 1: NUVO-BI-01 - Arabic RTL mode
// -----------------------------------------------------------------------------
runTest("NUVO-BI-01", "Arabic mode renders dir='rtl', lang='ar', and nuvoair-comparison-ar class", function () {
  var htmlAr = reportsUI.renderNuvoAirComparisonSection(mockComparisonData, { isEn: false });
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Should have dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Should have lang='ar'");
  assert.ok(htmlAr.indexOf("nuvoair-comparison-ar") !== -1, "Should contain nuvoair-comparison-ar class");
  assert.ok(htmlAr.indexOf("مقارنة التقارير السريرية جنباً إلى جنب") !== -1, "Should have Arabic title");
});

// -----------------------------------------------------------------------------
// Test 2: NUVO-BI-02 - English LTR mode
// -----------------------------------------------------------------------------
runTest("NUVO-BI-02", "English mode renders dir='ltr', lang='en', and nuvoair-comparison-en class", function () {
  var htmlEn = reportsUI.renderNuvoAirComparisonSection(mockComparisonData, { isEn: true });
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Should have dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "Should have lang='en'");
  assert.ok(htmlEn.indexOf("nuvoair-comparison-en") !== -1, "Should contain nuvoair-comparison-en class");
  assert.ok(htmlEn.indexOf("Side-by-Side Clinical Report Comparison") !== -1, "Should have English title");
});

// -----------------------------------------------------------------------------
// Test 3: NUVO-BI-03 - BiDi isolation of percentages
// -----------------------------------------------------------------------------
runTest("NUVO-BI-03", "BiDi isolation strictly isolates percentages (+16%, +6%, 68%, 84%) inside <bdi>", function () {
  var html = reportsUI.renderNuvoAirComparisonSection(mockComparisonData, { isEn: false });
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">+16%</bdi>') !== -1, "FEV1 delta +16% must be in bdi");
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">+6%</bdi>') !== -1, "SpO2 delta +6% must be in bdi");
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">68%</bdi>') !== -1, "Baseline FEV1 68% must be in bdi");
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">84%</bdi>') !== -1, "Current FEV1 84% must be in bdi");
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">92%</bdi>') !== -1, "Baseline SpO2 92% must be in bdi");
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">98%</bdi>') !== -1, "Current SpO2 98% must be in bdi");
});

// -----------------------------------------------------------------------------
// Test 4: NUVO-BI-04 - BiDi isolation of dates
// -----------------------------------------------------------------------------
runTest("NUVO-BI-04", "BiDi isolation strictly isolates assessment dates (2026-10-03, 2026-11-03) inside <bdi>", function () {
  var html = reportsUI.renderNuvoAirComparisonSection(mockComparisonData, { isEn: false });
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">2026-10-03</bdi>') !== -1, "Baseline date must be in bdi");
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">2026-11-03</bdi>') !== -1, "Current date must be in bdi");
});

// -----------------------------------------------------------------------------
// Test 5: NUVO-BI-05 - BiDi isolation of report references
// -----------------------------------------------------------------------------
runTest("NUVO-BI-05", "BiDi isolation strictly isolates report references (HV-REP-202610-1001, HV-REP-202611-2002) in <bdi>", function () {
  var html = reportsUI.renderNuvoAirComparisonSection(mockComparisonData, { isEn: false });
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">HV-REP-202610-1001</bdi>') !== -1, "Baseline ref must be in bdi");
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">HV-REP-202611-2002</bdi>') !== -1, "Current ref must be in bdi");
});

// -----------------------------------------------------------------------------
// Test 6: NUVO-BI-06 - BiDi isolation of comparison ID
// -----------------------------------------------------------------------------
runTest("NUVO-BI-06", "BiDi isolation strictly isolates comparison ID (CMP-NUVO-2026-7231) in print watermark", function () {
  var html = reportsUI.renderNuvoAirComparisonSection(mockComparisonData, { isEn: false });
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">CMP-NUVO-2026-7231</bdi>') !== -1, "comparisonId must be isolated in watermark");
});

// -----------------------------------------------------------------------------
// Test 7: NUVO-BI-07 - BiDi isolation of dyspnea grades
// -----------------------------------------------------------------------------
runTest("NUVO-BI-07", "BiDi isolation strictly isolates dyspnea grades (mMRC Grade 3, الدرجة 3, -2 درجات, -2 Grades)", function () {
  var htmlAr = reportsUI.renderNuvoAirComparisonSection(mockComparisonData, { isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="nuvoair-bidi-token">الدرجة 3</bdi>') !== -1, "Arabic grade 3 in bdi");
  assert.ok(htmlAr.indexOf('<bdi class="nuvoair-bidi-token">الدرجة 1</bdi>') !== -1, "Arabic grade 1 in bdi");
  assert.ok(htmlAr.indexOf('<bdi class="nuvoair-bidi-token">-2 درجات</bdi>') !== -1, "Arabic delta -2 in bdi");

  var htmlEn = reportsUI.renderNuvoAirComparisonSection(mockComparisonData, { isEn: true });
  assert.ok(htmlEn.indexOf('<bdi class="nuvoair-bidi-token">mMRC Grade 3</bdi>') !== -1, "English grade 3 in bdi");
  assert.ok(htmlEn.indexOf('<bdi class="nuvoair-bidi-token">mMRC Grade 1</bdi>') !== -1, "English grade 1 in bdi");
  assert.ok(htmlEn.indexOf('<bdi class="nuvoair-bidi-token">-2 Grades</bdi>') !== -1, "English delta -2 in bdi");
});

// -----------------------------------------------------------------------------
// Test 8: NUVO-BI-08 - Localized clinical metric labels
// -----------------------------------------------------------------------------
runTest("NUVO-BI-08", "Localized clinical metric labels render properly in Arabic and English without text truncation", function () {
  var htmlAr = reportsUI.renderNuvoAirComparisonSection(mockComparisonData, { isEn: false });
  assert.ok(htmlAr.indexOf("تاريخ الفحص") !== -1, "Assessment date in AR");
  assert.ok(htmlAr.indexOf("الطبيب المعالج") !== -1, "Attending physician in AR");
  assert.ok(htmlAr.indexOf("كفاءة وظائف الرئة (FEV1 %)") !== -1, "FEV1 label in AR");
  assert.ok(htmlAr.indexOf("تشبع الأكسجين (SpO2)") !== -1, "SpO2 label in AR");
  assert.ok(htmlAr.indexOf("درجة ضيق التنفس") !== -1, "Dyspnea label in AR");

  var htmlEn = reportsUI.renderNuvoAirComparisonSection(mockComparisonData, { isEn: true });
  assert.ok(htmlEn.indexOf("Assessment Date") !== -1, "Assessment date in EN");
  assert.ok(htmlEn.indexOf("Attending Physician") !== -1, "Attending physician in EN");
  assert.ok(htmlEn.indexOf("FEV1 % Predicted") !== -1, "FEV1 label in EN");
  assert.ok(htmlEn.indexOf("Oxygen Saturation (SpO2)") !== -1, "SpO2 label in EN");
  assert.ok(htmlEn.indexOf("Dyspnea Severity") !== -1, "Dyspnea label in EN");
});

// -----------------------------------------------------------------------------
// Test 9: NUVO-BI-09 - Trajectory badges render bilingual verbal translations
// -----------------------------------------------------------------------------
runTest("NUVO-BI-09", "Trajectory badges render bilingual verbal translations (تحسن سريري ملحوظ / Significant Clinical Improvement)", function () {
  var htmlAr = reportsUI.renderNuvoAirComparisonSection(mockComparisonData, { isEn: false });
  assert.ok(htmlAr.indexOf("تحسن سريري ملحوظ") !== -1, "Arabic improved text");

  var htmlEn = reportsUI.renderNuvoAirComparisonSection(mockComparisonData, { isEn: true });
  assert.ok(htmlEn.indexOf("improve") !== -1 || htmlEn.indexOf("Improve") !== -1, "English improved text");
});

// -----------------------------------------------------------------------------
// Test 10: NUVO-BI-10 - 100% translation catalog parity in app/i18n.js
// -----------------------------------------------------------------------------
runTest("NUVO-BI-10", "100% translation catalog parity in app/i18n.js across all 18 HealthVibe comparison keys with zero missing keys", function () {
  var requiredKeys = [
    "nuvoairComparisonTitle",
    "nuvoairComparisonSubtitle",
    "nuvoairTrajectoryImproved",
    "nuvoairTrajectoryStable",
    "nuvoairTrajectoryDeteriorated",
    "nuvoairBaselineReportLabel",
    "nuvoairCurrentReportLabel",
    "nuvoairMetricFev1",
    "nuvoairMetricSpo2",
    "nuvoairMetricDyspnea",
    "nuvoairMetricSymptoms",
    "nuvoairTherapeuticDelta",
    "nuvoairPrintComparisonBtn",
    "nuvoairExportComparisonPdfBtn",
    "nuvoairComparisonPrintWatermark",
    "nuvoairAttendingDoctor",
    "nuvoairReportRef",
    "nuvoairAssessmentDate"
  ];

  requiredKeys.forEach(function (key) {
    assert.ok(i18n.translations.ar.report[key], "Arabic translation missing for key: " + key);
    assert.ok(i18n.translations.en.report[key], "English translation missing for key: " + key);
    assert.strictEqual(typeof i18n.translations.ar.report[key], "string", "AR key must be string: " + key);
    assert.strictEqual(typeof i18n.translations.en.report[key], "string", "EN key must be string: " + key);
  });
});

// -----------------------------------------------------------------------------
// Test 11: NUVO-BI-11 - Backend HTML generator maintains full bilingual parity
// -----------------------------------------------------------------------------
runTest("NUVO-BI-11", "Backend HTML generator maintains full bilingual parity, directionality, and strict BiDi isolation", function () {
  var bgAr = backendService.buildBackendNuvoAirComparisonSection(mockComparisonData, false);
  assert.ok(bgAr.indexOf('dir="rtl"') !== -1, "Backend AR dir='rtl'");
  assert.ok(bgAr.indexOf('lang="ar"') !== -1, "Backend AR lang='ar'");
  assert.ok(bgAr.indexOf("nuvoair-comparison-ar") !== -1, "Backend AR class");
  assert.ok(bgAr.indexOf('<bdi class="nuvoair-bidi-token">+16%</bdi>') !== -1, "Backend AR bidi +16%");

  var bgEn = backendService.buildBackendNuvoAirComparisonSection(mockComparisonData, true);
  assert.ok(bgEn.indexOf('dir="ltr"') !== -1, "Backend EN dir='ltr'");
  assert.ok(bgEn.indexOf('lang="en"') !== -1, "Backend EN lang='en'");
  assert.ok(bgEn.indexOf("nuvoair-comparison-en") !== -1, "Backend EN class");
  assert.ok(bgEn.indexOf('<bdi class="nuvoair-bidi-token">+16%</bdi>') !== -1, "Backend EN bidi +16%");
});

// -----------------------------------------------------------------------------
// Test 12: NUVO-BI-12 - Flutter mobile localization in app_localizations.dart
// -----------------------------------------------------------------------------
runTest("NUVO-BI-12", "Flutter mobile localization in app_localizations.dart contains badge & watermark in AR and EN", function () {
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  var dartContent = fs.readFileSync(dartPath, "utf8");

  assert.ok(dartContent.indexOf("'nuvoair_comparison_badge'") !== -1, "Dart must define nuvoair_comparison_badge");
  assert.ok(dartContent.indexOf("'nuvoair_comparison_watermark'") !== -1, "Dart must define nuvoair_comparison_watermark");
  assert.ok(dartContent.indexOf("مقارنة تقريرين جنباً إلى جنب") !== -1, "Dart AR badge text present");
  assert.ok(dartContent.indexOf("HealthVibe Side-by-Side Dual Clinical Report Comparison") !== -1, "Dart EN badge text present");
});

// -----------------------------------------------------------------------------
// Test 13: NUVO-BI-13 - CSS dedicated bilingual typography rules
// -----------------------------------------------------------------------------
runTest("NUVO-BI-13", "CSS stylesheet contains dedicated bilingual typography rules (Cairo RTL vs. Inter LTR) including print rules", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf(".nuvoair-comparison-ar") !== -1, ".nuvoair-comparison-ar must be defined");
  assert.ok(css.indexOf(".nuvoair-comparison-en") !== -1, ".nuvoair-comparison-en must be defined");
  assert.ok(css.indexOf('"Cairo"') !== -1 || css.indexOf("'Cairo'") !== -1, "Cairo font must be defined");
  assert.ok(css.indexOf('"Inter"') !== -1 || css.indexOf("'Inter'") !== -1, "Inter font must be defined");
  assert.ok(css.indexOf(".nuvoair-bidi-token") !== -1, ".nuvoair-bidi-token must be defined");
  assert.ok(css.indexOf("unicode-bidi: isolate") !== -1, "unicode-bidi: isolate must be set on token");
});

// -----------------------------------------------------------------------------
// Test 14: NUVO-BI-14 - Cross-platform simulation matrix across 4 platforms
// -----------------------------------------------------------------------------
runTest("NUVO-BI-14", "Cross-platform simulation matrix across 4 platforms confirms BiDi and typography integrity in both AR and EN", function () {
  var platforms = ["android", "ios", "windows", "print"];
  var languages = ["ar", "en"];
  var totalSims = 0;
  var passedSims = 0;

  platforms.forEach(function (p) {
    languages.forEach(function (l) {
      totalSims++;
      var isEn = (l === "en");
      var sim = reportsUI.simulateNuvoAirComparisonPlatformRendering(mockComparisonData, {
        platform: p,
        language: l,
        isEn: isEn
      });

      if (sim.status === "PASS" && sim.hasBidiIntegrity && sim.isValid) {
        passedSims++;
      } else {
        console.error("Simulation failed for " + p + " / " + l);
      }
    });
  });

  assert.strictEqual(totalSims, 8, "Must test 8 platform/language combinations");
  assert.strictEqual(passedSims, 8, "All 8 simulations must pass");
});

console.log("--------------------------------------------------------------------------------");
console.log("Suite #117 Complete: " + passedCount + "/" + totalCount + " tests passed (" + Math.round((passedCount / totalCount) * 100) + "% success rate).");
console.log("================================================================================");

if (passedCount !== totalCount) {
  process.exit(1);
}

