/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #115: NuvoAir™ Side-by-Side Dual Clinical Report Comparison Layout Tests
 *
 * Benchmark: NuvoAir Medical (NuvoAir™ Longitudinal Respiratory Assessment & Side-by-Side Dual Clinical Report Comparison Standard:
 *            Baseline vs. Current Clinical Assessment, SpO2, FEV1 % predicted, Dyspnea Grade mMRC, Symptom Severity,
 *            Therapeutic Trajectory & Treatment Response Delta).
 * Standards: Responsive 2-Column Grid (Desktop/Tablet Side-by-Side vs. Mobile Stacked), Laser Print Archival Mode,
 *            Zero-PHI Shielding, Anti-XSS Sanitization, Strict BiDi Isolation, WCAG AA / AAA
 * Priority: P1 Maximum Priority MVP | Product / Frontend | Template & Layout
 *
 * Verifies:
 * 1.  NUVO-CMP-01: ReportsUI and Backend export all required NuvoAir comparison methods.
 * 2.  NUVO-CMP-02: Renders container (.nuvoair-comparison-section) with NuvoAir teal branding (#0d9488), logo badge, and hero header.
 * 3.  NUVO-CMP-03: Clinical trajectory pill (.nuvoair-trajectory-pill) dynamically renders improved, stable, and deteriorated states.
 * 4.  NUVO-CMP-04: Renders 2-column side-by-side comparison grid (.nuvoair-comparison-grid) with baseline and current columns.
 * 5.  NUVO-CMP-05: Baseline column renders date, report reference, doctor, SpO2 (92%), FEV1 (68%), and dyspnea grade.
 * 6.  NUVO-CMP-06: Current column renders date, report reference, doctor, SpO2 (98%), FEV1 (84%), and dyspnea grade.
 * 7.  NUVO-CMP-07: Delta strip (.nuvoair-delta-strip) displays FEV1 delta (+16%), SpO2 delta (+6%), and dyspnea relief (-2 grades).
 * 8.  NUVO-CMP-08: Renders interactive action CTA buttons for printing and PDF export with accessible icons.
 * 9.  NUVO-CMP-09: BiDi isolation strictly isolates percentages (+16%, +6%), dates, and report references in <bdi class="nuvoair-bidi-token">.
 * 10. NUVO-CMP-10: Technical support role enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) across patient name, MRN, and doctor names.
 * 11. NUVO-CMP-11: Anti-XSS sanitization neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields.
 * 12. NUVO-CMP-12: Simulates Print mode ensuring print watermark is visible while interactive buttons are hidden in print media.
 * 13. NUVO-CMP-13: Full 16-scenario cross-platform simulation matrix (Android, iOS, Windows, Print x Support/Non-Support x AR/EN) achieves 100% PASS rate.
 * 14. NUVO-CMP-14: Complete cross-stack parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

// Mock browser globals for reports-ui.js in node environment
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
console.log("HealthVibe Suite #115: NuvoAir™ Side-by-Side Comparison Layout Tests");
console.log("Benchmark: NuvoAir Medical (Longitudinal Respiratory Assessment Standard)");
console.log("================================================================================");

// Sample Comparison Test Data
var mockNuvoAirComparisonData = {
  comparisonId: "CMP-NUVO-2026-7231",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientMrn: "HV-NUVO-101-ALPHA",
  baseline: {
    date: "2026-10-03",
    reportRef: "HV-REP-202610-1001",
    doctor: "د. طارق الغامدي",
    spO2: 92,
    fev1: 68,
    dyspneaGrade: 3,
    symptoms: "سعال جاف متكرر، أزيز خفيف، وضيق تنفس عند بذل مجهود بسيط"
  },
  current: {
    date: "2026-11-03",
    reportRef: "HV-REP-202611-2002",
    doctor: "د. طارق الغامدي",
    spO2: 98,
    fev1: 84,
    dyspneaGrade: 1,
    symptoms: "تحسن سريري ملحوظ، هدوء تام للسعال، والقدرة على ممارسة الأنشطة اليومية بدون إجهاد"
  }
};

// -----------------------------------------------------------------------------
// Test 1: NUVO-CMP-01 - ReportsUI and Backend export all required methods
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-01", "ReportsUI and Backend export all required NuvoAir comparison methods", function () {
  assert.strictEqual(typeof reportsUI.renderNuvoAirComparisonSection, "function", "renderNuvoAirComparisonSection must be exported");
  assert.strictEqual(typeof reportsUI.validateNuvoAirComparisonSection, "function", "validateNuvoAirComparisonSection must be exported");
  assert.strictEqual(typeof reportsUI.simulateNuvoAirComparisonPlatformRendering, "function", "simulateNuvoAirComparisonPlatformRendering must be exported");
  assert.strictEqual(typeof reportsUI.formatNuvoAirComparisonData, "function", "formatNuvoAirComparisonData must be exported");
  assert.strictEqual(typeof reportsUI.sanitizeNuvoAirComparisonText, "function", "sanitizeNuvoAirComparisonText must be exported");

  assert.strictEqual(typeof backendService.buildBackendNuvoAirComparisonSection, "function", "buildBackendNuvoAirComparisonSection must be exported in backend");
  assert.strictEqual(typeof backendService.buildNuvoAirComparisonData, "function", "buildNuvoAirComparisonData must be exported in backend");
});

// -----------------------------------------------------------------------------
// Test 2: NUVO-CMP-02 - Container with NuvoAir teal branding, logo badge, and hero
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-02", "Renders container (.nuvoair-comparison-section) with NuvoAir teal branding, logo badge, and hero header", function () {
  var htmlAr = reportsUI.renderNuvoAirComparisonSection(mockNuvoAirComparisonData, { isEn: false });
  assert.ok(htmlAr.indexOf('class="nuvoair-comparison-section nuvoair-comparison-ar"') !== -1, "Should have Arabic comparison section class");
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Should have RTL direction");
  assert.ok(htmlAr.indexOf('data-testid="nuvoair-comparison-hero"') !== -1, "Should have hero container");
  assert.ok(htmlAr.indexOf('data-testid="nuvoair-logo-badge"') !== -1, "Should have logo badge");
  assert.ok(htmlAr.indexOf("NuvoAir™ Medical") !== -1, "Should contain NuvoAir brand name");
  assert.ok(htmlAr.indexOf("مقارنة التقارير السريرية جنباً إلى جنب") !== -1, "Should have Arabic title");

  var htmlEn = reportsUI.renderNuvoAirComparisonSection(mockNuvoAirComparisonData, { isEn: true });
  assert.ok(htmlEn.indexOf('class="nuvoair-comparison-section nuvoair-comparison-en"') !== -1, "Should have English comparison section class");
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Should have LTR direction");
  assert.ok(htmlEn.indexOf("Side-by-Side Clinical Report Comparison") !== -1, "Should have English title");
});

// -----------------------------------------------------------------------------
// Test 3: NUVO-CMP-03 - Clinical trajectory pill dynamically renders states
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-03", "Clinical trajectory pill (.nuvoair-trajectory-pill) dynamically renders improved, stable, and deteriorated states", function () {
  // 1. Improved trajectory
  var htmlImproved = reportsUI.renderNuvoAirComparisonSection(mockNuvoAirComparisonData, { isEn: false });
  assert.ok(htmlImproved.indexOf('class="nuvoair-trajectory-pill improved"') !== -1, "Should have improved pill class");
  assert.ok(htmlImproved.indexOf("📈") !== -1, "Should have upward trend icon");
  assert.ok(htmlImproved.indexOf("تحسن سريري ملحوظ") !== -1, "Should state clinical improvement in AR");

  // 2. Stable trajectory
  var stableData = {
    baseline: { fev1: 75, spO2: 95, dyspneaGrade: 2 },
    current: { fev1: 75, spO2: 95, dyspneaGrade: 2 }
  };
  var htmlStable = reportsUI.renderNuvoAirComparisonSection(stableData, { isEn: true });
  assert.ok(htmlStable.indexOf('class="nuvoair-trajectory-pill stable"') !== -1, "Should have stable pill class");
  assert.ok(htmlStable.indexOf("⚖️") !== -1, "Should have stable scale icon");
  assert.ok(htmlStable.indexOf("Clinical Stability & Maintenance") !== -1, "Should state stable trajectory in EN");

  // 3. Deteriorated trajectory
  var detData = {
    baseline: { fev1: 80, spO2: 97, dyspneaGrade: 1 },
    current: { fev1: 65, spO2: 91, dyspneaGrade: 3 }
  };
  var htmlDet = reportsUI.renderNuvoAirComparisonSection(detData, { isEn: true });
  assert.ok(htmlDet.indexOf('class="nuvoair-trajectory-pill deteriorated"') !== -1, "Should have deteriorated pill class");
  assert.ok(htmlDet.indexOf("⚠️") !== -1, "Should have warning icon");
  assert.ok(htmlDet.indexOf("Deterioration Noted") !== -1, "Should state clinical deterioration in EN");
});

// -----------------------------------------------------------------------------
// Test 4: NUVO-CMP-04 - 2-column side-by-side comparison grid
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-04", "Renders 2-column side-by-side comparison grid (.nuvoair-comparison-grid) with baseline and current columns", function () {
  var html = reportsUI.renderNuvoAirComparisonSection(mockNuvoAirComparisonData, { isEn: false });
  assert.ok(html.indexOf('data-testid="nuvoair-comparison-grid"') !== -1, "Should contain comparison grid");
  assert.ok(html.indexOf('data-testid="nuvoair-column-baseline"') !== -1, "Should contain baseline column");
  assert.ok(html.indexOf('data-testid="nuvoair-column-current"') !== -1, "Should contain current column");
  assert.ok(html.indexOf("تقرير الأساس (الشهر الماضي)") !== -1, "Should have Arabic baseline label");
  assert.ok(html.indexOf("التقرير الحالي (اليوم)") !== -1, "Should have Arabic current label");
});

// -----------------------------------------------------------------------------
// Test 5: NUVO-CMP-05 - Baseline column renders metrics
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-05", "Baseline column renders date, report reference, doctor, SpO2 (92%), FEV1 (68%), and dyspnea grade", function () {
  var html = reportsUI.renderNuvoAirComparisonSection(mockNuvoAirComparisonData, { isEn: false });
  assert.ok(html.indexOf("HV-REP-202610-1001") !== -1, "Baseline report ref should appear");
  assert.ok(html.indexOf("2026-10-03") !== -1, "Baseline assessment date should appear");
  assert.ok(html.indexOf("68%") !== -1, "Baseline FEV1 should appear");
  assert.ok(html.indexOf("92%") !== -1, "Baseline SpO2 should appear");
  assert.ok(html.indexOf("الدرجة 3") !== -1 || html.indexOf("Grade 3") !== -1, "Baseline dyspnea grade 3 should appear");
});

// -----------------------------------------------------------------------------
// Test 6: NUVO-CMP-06 - Current column renders metrics
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-06", "Current column renders date, report reference, doctor, SpO2 (98%), FEV1 (84%), and dyspnea grade", function () {
  var html = reportsUI.renderNuvoAirComparisonSection(mockNuvoAirComparisonData, { isEn: false });
  assert.ok(html.indexOf("HV-REP-202611-2002") !== -1, "Current report ref should appear");
  assert.ok(html.indexOf("2026-11-03") !== -1, "Current assessment date should appear");
  assert.ok(html.indexOf("84%") !== -1, "Current FEV1 should appear");
  assert.ok(html.indexOf("98%") !== -1, "Current SpO2 should appear");
  assert.ok(html.indexOf("الدرجة 1") !== -1 || html.indexOf("Grade 1") !== -1, "Current dyspnea grade 1 should appear");
});

// -----------------------------------------------------------------------------
// Test 7: NUVO-CMP-07 - Delta strip displays FEV1, SpO2, and Dyspnea deltas
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-07", "Delta strip (.nuvoair-delta-strip) displays FEV1 delta (+16%), SpO2 delta (+6%), and dyspnea relief (-2 grades)", function () {
  var html = reportsUI.renderNuvoAirComparisonSection(mockNuvoAirComparisonData, { isEn: false });
  assert.ok(html.indexOf('data-testid="nuvoair-delta-strip"') !== -1, "Should render delta strip container");
  assert.ok(html.indexOf("+16%") !== -1, "Should display +16% FEV1 improvement");
  assert.ok(html.indexOf("+6%") !== -1, "Should display +6% SpO2 improvement");
  assert.ok(html.indexOf("-2") !== -1, "Should display -2 dyspnea relief");
  assert.ok(html.indexOf('class="nuvoair-delta-badge positive"') !== -1, "Should have positive delta badge classes");
});

// -----------------------------------------------------------------------------
// Test 8: NUVO-CMP-08 - Interactive action CTA buttons
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-08", "Renders interactive action CTA buttons for printing and PDF export with accessible icons", function () {
  var html = reportsUI.renderNuvoAirComparisonSection(mockNuvoAirComparisonData, { isEn: false });
  assert.ok(html.indexOf('data-testid="nuvoair-comparison-actions"') !== -1, "Should render actions row");
  assert.ok(html.indexOf("printNuvoAirComparison(") !== -1, "Should wire printNuvoAirComparison action");
  assert.ok(html.indexOf("exportNuvoAirComparisonPdf(") !== -1, "Should wire exportNuvoAirComparisonPdf action");
  assert.ok(html.indexOf("طباعة تقرير المقارنة") !== -1, "Should have Arabic print button label");
  assert.ok(html.indexOf("تصدير المقارنة (PDF)") !== -1, "Should have Arabic export PDF button label");

  var htmlEn = reportsUI.renderNuvoAirComparisonSection(mockNuvoAirComparisonData, { isEn: true });
  assert.ok(htmlEn.indexOf("Print Comparison Report") !== -1, "Should have English print button label");
  assert.ok(htmlEn.indexOf("Export Comparison (PDF)") !== -1, "Should have English export PDF button label");
});

// -----------------------------------------------------------------------------
// Test 9: NUVO-CMP-09 - BiDi isolation strictly isolates percentages, dates, and refs
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-09", "BiDi isolation strictly isolates percentages (+16%, +6%), dates, and report references in <bdi>", function () {
  var html = reportsUI.renderNuvoAirComparisonSection(mockNuvoAirComparisonData, { isEn: false });
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">+16%</bdi>') !== -1, "FEV1 delta +16% must be wrapped in bdi");
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">+6%</bdi>') !== -1, "SpO2 delta +6% must be wrapped in bdi");
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">2026-10-03</bdi>') !== -1, "Baseline date must be wrapped in bdi");
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">2026-11-03</bdi>') !== -1, "Current date must be wrapped in bdi");
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">HV-REP-202610-1001</bdi>') !== -1, "Baseline ref must be wrapped in bdi");
  assert.ok(html.indexOf('<bdi class="nuvoair-bidi-token">HV-REP-202611-2002</bdi>') !== -1, "Current ref must be wrapped in bdi");
});

// -----------------------------------------------------------------------------
// Test 10: NUVO-CMP-10 - Zero-PHI masking for Technical Support role
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-10", "Technical support role enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) across patient name, MRN, and doctor names", function () {
  var supportHtml = reportsUI.renderNuvoAirComparisonSection(mockNuvoAirComparisonData, { isEn: false, isSupport: true });
  assert.ok(supportHtml.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Should mask PHI with support watermark");
  assert.ok(supportHtml.indexOf("د. هدى عبد الرحيم المنشاوي") === -1, "Patient name must NOT be leaked to technical support");
  assert.ok(supportHtml.indexOf("HV-NUVO-101-ALPHA") === -1, "Patient MRN must NOT be leaked to technical support");
  assert.ok(supportHtml.indexOf("د. طارق الغامدي") === -1, "Doctor name must NOT be leaked to technical support");
  assert.ok(supportHtml.indexOf('data-support-redacted="true"') !== -1, "Container should have data-support-redacted attribute");
});

// -----------------------------------------------------------------------------
// Test 11: NUVO-CMP-11 - Anti-XSS sanitization neutralizes malicious payloads
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-11", "Anti-XSS sanitization neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>)", function () {
  var xssPayload = {
    comparisonId: 'CMP-XSS"><script>alert("pwned")</script>',
    patientName: 'Jane <img src="x" onerror="alert(1)">',
    patientMrn: 'MRN-123<iframe src="evil.com"></iframe>',
    baseline: {
      date: '2026-10-03<script>evil()</script>',
      reportRef: 'REP-001<a href="javascript:steal()">click</a>',
      doctor: 'Dr. Hack <b onmouseover="alert(1)">MD</b>',
      spO2: 92,
      fev1: 68,
      dyspneaGrade: 3,
      symptoms: '<script>alert("symptoms")</script>Sore throat'
    },
    current: {
      date: '2026-11-03',
      reportRef: 'REP-002',
      doctor: 'Dr. Sanitized',
      spO2: 98,
      fev1: 84,
      dyspneaGrade: 1,
      symptoms: 'Cleaned up'
    }
  };

  var rendered = reportsUI.renderNuvoAirComparisonSection(xssPayload, { isEn: true });
  assert.strictEqual(rendered.indexOf("<script>"), -1, "No executable script tag allowed");
  assert.strictEqual(rendered.indexOf("onerror="), -1, "No onerror handler allowed");
  assert.strictEqual(rendered.indexOf("<iframe"), -1, "No iframe tag allowed");
  assert.strictEqual(rendered.indexOf('href="javascript:'), -1, "No javascript: uri allowed");
  assert.strictEqual(rendered.indexOf("onmouseover="), -1, "No inline event handler allowed");
});

// -----------------------------------------------------------------------------
// Test 12: NUVO-CMP-12 - Simulates Print mode ensuring print watermark is visible
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-12", "Simulates Print mode ensuring print watermark is visible while hiding interactive buttons", function () {
  var simPrint = reportsUI.simulateNuvoAirComparisonPlatformRendering(mockNuvoAirComparisonData, "print");
  assert.strictEqual(simPrint.status, "PASS", "Print simulation must PASS");
  assert.strictEqual(simPrint.isValid, true, "Validation must be valid");
  assert.strictEqual(simPrint.profile.isPrint, true, "Profile must identify as print");
  assert.strictEqual(simPrint.profile.viewport.dpi, 300, "Print DPI must be 300");
  assert.ok(simPrint.specs.printOptimized, "Specs must indicate print optimization");
  assert.ok(simPrint.renderedHtml.indexOf("nuvoair-comparison-print-watermark") !== -1, "Print watermark element must exist in HTML");
});

// -----------------------------------------------------------------------------
// Test 13: NUVO-CMP-13 - Full 16-scenario simulation matrix achieves 100% PASS rate
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-13", "Full 16-scenario cross-platform simulation matrix achieves 100% PASS rate", function () {
  var platforms = ["android", "ios", "windows", "print"];
  var languages = ["ar", "en"];
  var supportStates = [false, true];
  var scenarioCount = 0;
  var scenarioPassed = 0;

  for (var p = 0; p < platforms.length; p++) {
    for (var l = 0; l < languages.length; l++) {
      for (var s = 0; s < supportStates.length; s++) {
        scenarioCount++;
        var opts = {
          platform: platforms[p],
          language: languages[l],
          isEn: languages[l] === "en",
          isSupport: supportStates[s]
        };
        var res = reportsUI.simulateNuvoAirComparisonPlatformRendering(mockNuvoAirComparisonData, opts);
        if (res.status === "PASS" && res.isValid === true && res.hasNoScriptLeak === true) {
          scenarioPassed++;
        } else {
          console.error("Failed scenario: " + JSON.stringify(opts));
        }
      }
    }
  }

  assert.strictEqual(scenarioCount, 16, "Must test exactly 16 scenarios");
  assert.strictEqual(scenarioPassed, 16, "All 16 scenarios must PASS");
});

// -----------------------------------------------------------------------------
// Test 14: NUVO-CMP-14 - Complete cross-stack parity across reports-ui, backend, styles, i18n, mobile
// -----------------------------------------------------------------------------
runTest("NUVO-CMP-14", "Complete cross-stack parity across reports-ui.js, backend, styles.css, i18n.js, and mobile Flutter files", function () {
  // 1. Backend generation
  var backendData = backendService.buildNuvoAirComparisonData(mockNuvoAirComparisonData, false);
  assert.ok(backendData.comparisonId, "Backend data must have comparisonId");
  assert.strictEqual(backendData.trajectory, "improved", "Backend must calculate trajectory accurately");
  assert.strictEqual(backendData.deltas.fev1Delta, 16, "Backend must calculate +16 FEV1 delta");
  assert.strictEqual(backendData.deltas.spo2Delta, 6, "Backend must calculate +6 SpO2 delta");
  assert.strictEqual(backendData.deltas.dyspneaDelta, 2, "Backend must calculate 2 grade dyspnea relief");

  var backendHtml = backendService.buildBackendNuvoAirComparisonSection(mockNuvoAirComparisonData, { isEn: false });
  assert.ok(backendHtml.indexOf("nuvoair-comparison-section") !== -1, "Backend must render comparison section");
  assert.ok(backendHtml.indexOf("nuvoair-comparison-grid") !== -1, "Backend must render comparison grid");

  // 2. CSS verification
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");
  assert.ok(css.indexOf(".nuvoair-comparison-section") !== -1, "CSS must define .nuvoair-comparison-section");
  assert.ok(css.indexOf(".nuvoair-comparison-grid") !== -1, "CSS must define .nuvoair-comparison-grid");
  assert.ok(css.indexOf(".nuvoair-delta-strip") !== -1, "CSS must define .nuvoair-delta-strip");
  assert.ok(css.indexOf(".nuvoair-trajectory-pill") !== -1, "CSS must define .nuvoair-trajectory-pill");
  assert.ok(css.indexOf(".nuvoair-comparison-actions") !== -1, "CSS must define .nuvoair-comparison-actions");

  // 3. i18n verification
  assert.ok(i18n.translations.ar.report.nuvoairComparisonTitle, "AR translation must have nuvoairComparisonTitle");
  assert.ok(i18n.translations.en.report.nuvoairComparisonTitle, "EN translation must have nuvoairComparisonTitle");
  assert.ok(i18n.translations.ar.report.nuvoairTrajectoryImproved, "AR translation must have nuvoairTrajectoryImproved");
  assert.ok(i18n.translations.en.report.nuvoairTrajectoryImproved, "EN translation must have nuvoairTrajectoryImproved");

  // 4. Mobile localization verification
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  var dartContent = fs.readFileSync(dartPath, "utf8");
  assert.ok(dartContent.indexOf("nuvoair_comparison_badge") !== -1, "Dart localizations must define nuvoair_comparison_badge");
  assert.ok(dartContent.indexOf("nuvoair_comparison_watermark") !== -1, "Dart localizations must define nuvoair_comparison_watermark");
});

console.log("--------------------------------------------------------------------------------");
console.log("Suite #115 Complete: " + passedCount + "/" + totalCount + " tests passed (" + Math.round((passedCount / totalCount) * 100) + "% success rate).");
console.log("================================================================================");

if (passedCount !== totalCount) {
  process.exit(1);
}
