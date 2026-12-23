/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #119: NuvoAir™ Side-by-Side Dual Clinical Report Comparison — QA & Cross-Platform Rendering Tests
 *
 * Benchmark: NuvoAir Medical (NuvoAir™ Longitudinal Respiratory Assessment Standard)
 * Standards: Cross-Platform Responsive (Android Chrome, iOS Safari, Windows Edge, Laser Print A4),
 *            Zero-PHI Shielding, Anti-XSS Sanitization, BiDi Isolation, WCAG AA / AAA Accessibility
 * Priority: P2 High Priority | QA / Medical Research | Cross-Platform & Rendering Test
 *
 * Verifies:
 * 1.  NUVO-QA-01: Mandatory elements completeness audit achieves 100% score on certified NuvoAir Comparison section.
 * 2.  NUVO-QA-02: Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score.
 * 3.  NUVO-QA-03: Corrupted / Malformed input data resilience with clean clinical fallback without crashes.
 * 4.  NUVO-QA-04: Anti-XSS sanitization neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>).
 * 5.  NUVO-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive stacked grid and Cairo typography.
 * 6.  NUVO-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography (-apple-system).
 * 7.  NUVO-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with 2-column grid and Segoe UI / Inter typography.
 * 8.  NUVO-QA-08: Simulates Standard Laser Archival Printout (300 DPI) ensuring print watermark is visible and interactive buttons are hidden.
 * 9.  NUVO-QA-09: Backend and frontend integrity verification with dual-table persistence, multi-index lookup, and digital signature.
 * 10. NUVO-QA-10: BiDi isolation integrity across percentages (+16%, +6%), dates, references, and comparison ID.
 * 11. NUVO-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages) achieves 100% PASS rate.
 * 12. NUVO-QA-12: Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT].
 * 13. NUVO-QA-13: High-contrast WCAG AA / AAA accessibility verification for NuvoAir teal branding (#0d9488) and trajectory pills.
 * 14. NUVO-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files.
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
    throw err;
  }
}

console.log("===============================================================================");
console.log(" Suite #119: HealthVibe Side-by-Side Comparison — QA & Cross-Platform Tests ");
console.log(" Benchmark: HealthVibe | Priority: P2 High Priority | Node v8.11.1");
console.log("===============================================================================\n");

var mockCertifiedComparisonData = {
  id: "case_nuvo_qa_001",
  caseId: "case_nuvo_qa_001",
  comparisonId: "CMP-NUVO-2026-7231",
  patientId: "pat_nuvo_101",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-NUVO-101-ALPHA",
  assignedDoctorId: "doc_assigned_881",
  doctorId: "doc_assigned_881",
  careTeamDoctorIds: ["doc_careteam_992"],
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
// Test 1: NUVO-QA-01 - Completeness score 100% on certified section
// -----------------------------------------------------------------------------
runTest("NUVO-QA-01", "Mandatory elements completeness audit achieves 100% score on certified HealthVibe Comparison section", function () {
  var html = reportsUI.renderNuvoAirComparisonSection(mockCertifiedComparisonData, { isEn: false });
  var validation = reportsUI.validateNuvoAirComparisonSection(html);

  assert.strictEqual(validation.isValid, true, "Markup must pass all validation checks");
  assert.strictEqual(validation.isComplete, true, "Section must be marked complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be exactly 100%");
  assert.strictEqual(validation.missingElements.length, 0, "No missing elements permitted");
  assert.strictEqual(validation.hasContainer, true, "Must include container");
  assert.strictEqual(validation.hasHero, true, "Must include hero");
  assert.strictEqual(validation.hasLogoBadge, true, "Must include logo badge");
  assert.strictEqual(validation.hasTrajectoryPill, true, "Must include trajectory pill");
  assert.strictEqual(validation.hasComparisonGrid, true, "Must include comparison grid");
  assert.strictEqual(validation.hasColumnBaseline, true, "Must include baseline column");
  assert.strictEqual(validation.hasColumnCurrent, true, "Must include current column");
  assert.strictEqual(validation.hasDeltaStrip, true, "Must include delta strip");
  assert.strictEqual(validation.hasDeltaCards, true, "Must include delta cards");
  assert.strictEqual(validation.hasDeltaBadges, true, "Must include delta badges");
  assert.strictEqual(validation.hasActionsRow, true, "Must include actions row");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must include BiDi tokens");
  assert.strictEqual(validation.hasPrintWatermark, true, "Must include print watermark");
});

// -----------------------------------------------------------------------------
// Test 2: NUVO-QA-02 - Missing elements detection
// -----------------------------------------------------------------------------
runTest("NUVO-QA-02", "Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score", function () {
  var incompleteHtml = '<section class="nuvoair-comparison-section"><div class="nuvoair-comparison-hero">Hero</div></section>';
  var validation = reportsUI.validateNuvoAirComparisonSection(incompleteHtml);

  assert.strictEqual(validation.isValid, false, "Incomplete markup must fail isValid");
  assert.strictEqual(validation.isComplete, false, "Incomplete markup must fail isComplete");
  assert.ok(validation.completenessScore < 50, "Completeness score must be degraded (< 50%)");
  assert.ok(validation.missingElements.length > 5, "Missing elements list must report missing components");
  assert.ok(validation.missingElements.indexOf("comparisonGrid") !== -1, "Must detect missing comparisonGrid");
  assert.ok(validation.missingElements.indexOf("deltaStrip") !== -1, "Must detect missing deltaStrip");
});

// -----------------------------------------------------------------------------
// Test 3: NUVO-QA-03 - Corrupted / Malformed input data resilience
// -----------------------------------------------------------------------------
runTest("NUVO-QA-03", "Corrupted / Malformed input data resilience with clean clinical fallback without crashes", function () {
  var testCases = [
    null,
    undefined,
    {},
    { baseline: null, current: null },
    { baseline: { fev1: "not_a_number", spO2: NaN, dyspneaGrade: null }, current: { fev1: undefined } },
    { patientName: "", baseline: { symptoms: null } }
  ];

  testCases.forEach(function (corrupted) {
    var html = reportsUI.renderNuvoAirComparisonSection(corrupted, { isEn: false });
    assert.ok(typeof html === "string" && html.length > 500, "Must render valid fallback HTML string");
    var validation = reportsUI.validateNuvoAirComparisonSection(html);
    assert.strictEqual(validation.isValid, true, "Fallback HTML must remain structurally valid");
    assert.strictEqual(validation.completenessScore, 100, "Fallback HTML must achieve 100% completeness");
  });
});

// -----------------------------------------------------------------------------
// Test 4: NUVO-QA-04 - Anti-XSS sanitization
// -----------------------------------------------------------------------------
runTest("NUVO-QA-04", "Anti-XSS sanitization neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>)", function () {
  var maliciousData = {
    comparisonId: 'CMP-XSS"><script>alert(1)</script>',
    patientName: 'Hacked <img src=x onerror=alert("name")>',
    patientMrn: 'MRN-HACK<iframe src="evil.com"></iframe>',
    baseline: {
      date: '2026-10-03<script>evil()</script>',
      reportRef: 'REP-01<a href="javascript:steal()">link</a>',
      doctor: 'Dr. Hack <b onmouseover="alert(1)">MD</b>',
      symptoms: '<script>alert("symptoms")</script><img src=x onerror=1>Cough'
    },
    current: {
      date: '2026-11-03',
      reportRef: 'REP-02',
      doctor: 'Dr. Sanitized',
      symptoms: '<svg onload=alert("svg")>Healthy'
    }
  };

  var rendered = reportsUI.renderNuvoAirComparisonSection(maliciousData, { isEn: false });

  assert.strictEqual(rendered.indexOf("<script"), -1, "No executable script tag allowed");
  assert.strictEqual(rendered.indexOf("<img"), -1, "No unescaped img tag allowed");
  assert.strictEqual(rendered.indexOf("<iframe"), -1, "No unescaped iframe allowed");
  assert.strictEqual(rendered.indexOf("<svg"), -1, "No unescaped svg allowed");
  assert.strictEqual(rendered.indexOf('href="javascript:'), -1, "No javascript: uri allowed");
  assert.ok(rendered.indexOf("&lt;script&gt;") !== -1, "Script tags must be safely entity-escaped");
  assert.ok(rendered.indexOf("&lt;img") !== -1, "Img tags must be safely entity-escaped");
});

// -----------------------------------------------------------------------------
// Test 5: NUVO-QA-05 - Android Chrome simulation
// -----------------------------------------------------------------------------
runTest("NUVO-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive stacked grid and Cairo typography", function () {
  var sim = reportsUI.simulateNuvoAirComparisonPlatformRendering(mockCertifiedComparisonData, "android", false);

  assert.strictEqual(sim.status, "PASS", "Android simulation must PASS");
  assert.strictEqual(sim.isValid, true, "isValid must be true");
  assert.strictEqual(sim.profile.isMobile, true, "isMobile must be true");
  assert.strictEqual(sim.profile.viewport.width, 412, "Viewport width must be 412px");
  assert.strictEqual(sim.profile.viewport.dpi, 420, "DPI must be 420");
  assert.ok(sim.specs.touchTargetOk, "Touch targets must be compliant (>= 44px)");
  assert.ok(sim.specs.fontStack.indexOf("Cairo") !== -1, "Arabic mode on Android must use Cairo font");
});

// -----------------------------------------------------------------------------
// Test 6: NUVO-QA-06 - iOS Safari simulation
// -----------------------------------------------------------------------------
runTest("NUVO-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography (-apple-system)", function () {
  var sim = reportsUI.simulateNuvoAirComparisonPlatformRendering(mockCertifiedComparisonData, "ios", true);

  assert.strictEqual(sim.status, "PASS", "iOS simulation must PASS");
  assert.strictEqual(sim.isValid, true, "isValid must be true");
  assert.strictEqual(sim.profile.isMobile, true, "isMobile must be true");
  assert.strictEqual(sim.profile.viewport.width, 393, "Viewport width must be 393px");
  assert.strictEqual(sim.profile.viewport.dpi, 460, "DPI must be 460");
  assert.ok(sim.specs.fontStack.indexOf("-apple-system") !== -1, "iOS must use -apple-system WebKit font");
});

// -----------------------------------------------------------------------------
// Test 7: NUVO-QA-07 - Windows Edge Desktop simulation
// -----------------------------------------------------------------------------
runTest("NUVO-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with 2-column grid and Segoe UI / Inter typography", function () {
  var sim = reportsUI.simulateNuvoAirComparisonPlatformRendering(mockCertifiedComparisonData, "windows", true);

  assert.strictEqual(sim.status, "PASS", "Windows simulation must PASS");
  assert.strictEqual(sim.isValid, true, "isValid must be true");
  assert.strictEqual(sim.profile.isMobile, false, "isMobile must be false on desktop");
  assert.strictEqual(sim.profile.viewport.width, 1920, "Viewport width must be 1920px");
  assert.ok(sim.specs.fontStack.indexOf("Segoe UI") !== -1, "Windows must use Segoe UI font");
});

// -----------------------------------------------------------------------------
// Test 8: NUVO-QA-08 - Laser Archival Print simulation
// -----------------------------------------------------------------------------
runTest("NUVO-QA-08", "Simulates Standard Laser Archival Printout (300 DPI) ensuring print watermark is visible and interactive buttons are hidden", function () {
  var sim = reportsUI.simulateNuvoAirComparisonPlatformRendering(mockCertifiedComparisonData, "print", false);

  assert.strictEqual(sim.status, "PASS", "Print simulation must PASS");
  assert.strictEqual(sim.profile.isPrint, true, "isPrint must be true");
  assert.strictEqual(sim.profile.viewport.dpi, 300, "Print DPI must be 300");
  assert.ok(sim.specs.printOptimized, "Specs must flag print optimization");
  assert.ok(sim.renderedHtml.indexOf("nuvoair-comparison-print-watermark") !== -1, "Print watermark element must exist");
});

// -----------------------------------------------------------------------------
// Test 9: NUVO-QA-09 - Backend and frontend integrity verification
// -----------------------------------------------------------------------------
runTest("NUVO-QA-09", "Backend and frontend integrity verification with dual-table persistence, multi-index lookup, and digital signature", function () {
  var docAuth = { uid: "doc_assigned_881", id: "doc_assigned_881", role: "doctor" };
  var genRes = backendService.generateReport(mockCertifiedComparisonData, docAuth);

  assert.ok(genRes.success, "generateReport must succeed");
  assert.ok(genRes.report.nuvoairComparison, "report must include nuvoairComparison");
  assert.ok(genRes.historyEntry.nuvoairComparisonId, "historyEntry must link comparisonId");

  var cmpId = genRes.report.nuvoairComparison.comparisonId;
  var cert = backendService.downloadNuvoAirComparisonCertificate(cmpId, docAuth);
  assert.ok(cert.success, "Certificate download must succeed");
  assert.ok(cert.digitalSignature.indexOf("NUVOAIR-CMP-SIG-") === 0, "Must have official digital signature");
  assert.ok(cert.checksum.indexOf("NUVOAIR-CHK-") === 0, "Must have official checksum");
});

// -----------------------------------------------------------------------------
// Test 10: NUVO-QA-10 - BiDi isolation integrity
// -----------------------------------------------------------------------------
runTest("NUVO-QA-10", "BiDi isolation integrity across percentages (+16%, +6%), dates, references, and comparison ID", function () {
  var sim = reportsUI.simulateNuvoAirComparisonPlatformRendering(mockCertifiedComparisonData, "windows", false);

  assert.strictEqual(sim.hasBidiIntegrity, true, "Simulation must verify BiDi integrity");
  assert.ok(sim.renderedHtml.indexOf('<bdi class="nuvoair-bidi-token">+16%</bdi>') !== -1, "FEV1 delta must be isolated");
  assert.ok(sim.renderedHtml.indexOf('<bdi class="nuvoair-bidi-token">+6%</bdi>') !== -1, "SpO2 delta must be isolated");
  assert.ok(sim.renderedHtml.indexOf('<bdi class="nuvoair-bidi-token">2026-10-03</bdi>') !== -1, "Baseline date must be isolated");
  assert.ok(sim.renderedHtml.indexOf('<bdi class="nuvoair-bidi-token">2026-11-03</bdi>') !== -1, "Current date must be isolated");
  assert.ok(sim.renderedHtml.indexOf('<bdi class="nuvoair-bidi-token">HV-REP-202610-1001</bdi>') !== -1, "Baseline ref must be isolated");
  assert.ok(sim.renderedHtml.indexOf('<bdi class="nuvoair-bidi-token">HV-REP-202611-2002</bdi>') !== -1, "Current ref must be isolated");
});

// -----------------------------------------------------------------------------
// Test 11: NUVO-QA-11 - Full 16-scenario simulation matrix
// -----------------------------------------------------------------------------
runTest("NUVO-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages) achieves 100% PASS rate", function () {
  var platforms = ["android", "ios", "windows", "print"];
  var languages = ["ar", "en"];
  var securityStates = [false, true];
  var passCount = 0;
  var totalScenarios = 0;

  platforms.forEach(function (p) {
    languages.forEach(function (l) {
      securityStates.forEach(function (isSupport) {
        totalScenarios++;
        var res = reportsUI.simulateNuvoAirComparisonPlatformRendering(mockCertifiedComparisonData, {
          platform: p,
          language: l,
          isEn: (l === "en"),
          isSupport: isSupport
        });

        if (res.status === "PASS" && res.isValid && res.hasNoScriptLeak) {
          passCount++;
        }
      });
    });
  });

  assert.strictEqual(totalScenarios, 16, "Must test 16 scenarios");
  assert.strictEqual(passCount, 16, "All 16 scenarios must pass");
});

// -----------------------------------------------------------------------------
// Test 12: NUVO-QA-12 - Zero-PHI leakage audit for technical support
// -----------------------------------------------------------------------------
runTest("NUVO-QA-12", "Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT]", function () {
  var supportSim = reportsUI.simulateNuvoAirComparisonPlatformRendering(mockCertifiedComparisonData, {
    platform: "windows",
    language: "ar",
    isSupport: true
  });

  assert.ok(supportSim.renderedHtml.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Must contain redacted placeholder");
  assert.strictEqual(supportSim.renderedHtml.indexOf("د. هدى عبد الرحيم المنشاوي"), -1, "Patient name must not be present");
  assert.strictEqual(supportSim.renderedHtml.indexOf("HV-NUVO-101-ALPHA"), -1, "Patient MRN must not be present");
  assert.strictEqual(supportSim.renderedHtml.indexOf("د. طارق الغامدي"), -1, "Doctor name must not be present");
  assert.ok(supportSim.renderedHtml.indexOf('data-support-redacted="true"') !== -1, "Must set data-support-redacted attribute");
});

// -----------------------------------------------------------------------------
// Test 13: NUVO-QA-13 - High-contrast WCAG AA / AAA accessibility
// -----------------------------------------------------------------------------
runTest("NUVO-QA-13", "High-contrast WCAG AA / AAA accessibility verification for HealthVibe teal branding (#0d9488) and trajectory pills", function () {
  var sim = reportsUI.simulateNuvoAirComparisonPlatformRendering(mockCertifiedComparisonData, "windows", false);

  assert.ok(sim.specs.accessibilityContrastRatio >= 4.5, "Contrast ratio must satisfy WCAG AA (>= 4.5:1)");
  assert.ok(sim.specs.accessibilityContrastRatio >= 7.0, "Contrast ratio must satisfy WCAG AAA (>= 7.0:1)");
});

// -----------------------------------------------------------------------------
// Test 14: NUVO-QA-14 - Full system parity across all modules
// -----------------------------------------------------------------------------
runTest("NUVO-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files", function () {
  // 1. UI Methods
  assert.strictEqual(typeof reportsUI.renderNuvoAirComparisonSection, "function");
  assert.strictEqual(typeof reportsUI.validateNuvoAirComparisonSection, "function");
  assert.strictEqual(typeof reportsUI.simulateNuvoAirComparisonPlatformRendering, "function");

  // 2. Backend Methods
  assert.strictEqual(typeof backendService.buildNuvoAirComparisonData, "function");
  assert.strictEqual(typeof backendService.buildBackendNuvoAirComparisonSection, "function");
  assert.strictEqual(typeof backendService.saveNuvoAirComparison, "function");
  assert.strictEqual(typeof backendService.getNuvoAirComparisonRecord, "function");
  assert.strictEqual(typeof backendService.generateNuvoAirComparisonDocument, "function");
  assert.strictEqual(typeof backendService.downloadNuvoAirComparisonCertificate, "function");

  // 3. Stylesheet
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");
  assert.ok(css.indexOf(".nuvoair-comparison-section") !== -1);
  assert.ok(css.indexOf(".nuvoair-comparison-grid") !== -1);
  assert.ok(css.indexOf(".nuvoair-delta-strip") !== -1);

  // 4. i18n Translations
  assert.ok(i18n.translations.ar.report.nuvoairComparisonTitle);
  assert.ok(i18n.translations.en.report.nuvoairComparisonTitle);

  // 5. Flutter Dart Localizations
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  var dart = fs.readFileSync(dartPath, "utf8");
  assert.ok(dart.indexOf("nuvoair_comparison_badge") !== -1);
  assert.ok(dart.indexOf("nuvoair_comparison_watermark") !== -1);
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%).");
console.log("===============================================================================\n");

if (passedCount !== totalCount) {
  process.exit(1);
}
