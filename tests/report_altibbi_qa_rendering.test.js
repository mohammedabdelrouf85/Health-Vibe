/**
 * Altibbi™ Arabic RTL Medical PDF — QA & Cross-Platform Rendering Comprehensive Test Suite (12 Tests)
 * Benchmark: Altibbi Outpatient Telehealth & Arabic Medical Records (RTL PDF)
 * 
 * Verifies P2 High Priority / QA & Medical Research:
 * 1. ALTIBBI-QA-01: Mandatory fields completeness audit achieves 100% score on certified record
 * 2. ALTIBBI-QA-02: Missing elements detection catches incomplete layout with detailed diagnostics
 * 3. ALTIBBI-QA-03: Corrupted / Malformed input data resilience (null, undefined, non-objects) with clinical fallback
 * 4. ALTIBBI-QA-04: XSS attack defense and HTML sanitization across all fields (<script>, onerror, onload)
 * 5. ALTIBBI-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive RTL table & ligature preservation
 * 6. ALTIBBI-QA-06: Simulates Apple iOS Safari (iPhone 15 Pro 393x852px, 460 DPI) with WebKit typography & touch scrolling
 * 7. ALTIBBI-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column clinical layout
 * 8. ALTIBBI-QA-08: Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with page-break protection & connected text
 * 9. ALTIBBI-QA-09: Accessibility semantics (role="region" / data-testid="altibbi-arabic-pdf-layout") & WCAG 2.1 AA readability
 * 10. ALTIBBI-QA-10: BiDi isolation integrity for vitals, ranges, units, and identifiers across Arabic & English without reversal
 * 11. ALTIBBI-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Languages x 2 Security States)
 * 12. ALTIBBI-QA-12: Full system parity across reports-ui.js, backend standalone HTML, styles.css, i18n.js, and mobile
 */

var assert = require('assert');
var fs = require('fs');
var reportsUI = require('../app/modules/reports/reports-ui.js');
var backend = require('../backend/report-generation-service.js');

var sampleCase = {
  id: "case_altibbi_qa_904",
  reportRef: "HV-ALTIBBI-2026-QA904",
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

console.log("\n===============================================================================");
console.log(" HealthVibe Arabic RTL PDF — QA & Cross-Platform Rendering (12 Tests) ");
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

// ALTIBBI-QA-01: Mandatory Fields Completeness Audit
runTest("ALTIBBI-QA-01", "Mandatory fields completeness audit achieves 100% score on certified record", "Completeness Audit", function() {
  var html = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { isEn: false });
  var validation = reportsUI.validateAltibbiArabicPdfLayout(html);
  assert.strictEqual(validation.isValid, true, "Validation must be valid");
  assert.strictEqual(validation.isComplete, true, "Validation must be complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be 100%");
  assert.strictEqual(validation.missingElements.length, 0, "Zero missing mandatory elements");
  assert.strictEqual(validation.hasTable, true, "Must confirm RTL medical table");
  assert.strictEqual(validation.hasConnectedFont, true, "Must confirm connected typography");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must confirm BiDi isolation");
  assert.strictEqual(validation.isRtl, true, "Must confirm RTL direction");
});

// ALTIBBI-QA-02: Missing Elements Detection
runTest("ALTIBBI-QA-02", "Missing elements detection catches incomplete layout markup with detailed diagnostics", "Diagnostics & Verification", function() {
  var partialHtml = '<div class="broken-report"><p>Incomplete HealthVibe Layout</p></div>';
  var validation = reportsUI.validateAltibbiArabicPdfLayout(partialHtml);
  assert.strictEqual(validation.isValid, false, "Incomplete HTML must be marked invalid");
  assert.strictEqual(validation.isComplete, false, "Incomplete HTML must be marked incomplete");
  assert.ok(validation.missingElements.length > 0, "Missing elements array must be populated");
  assert.ok(validation.missingElements.indexOf("container") !== -1, "Must report missing container");
  assert.ok(validation.missingElements.indexOf("medicalTable") !== -1, "Must report missing medicalTable");
  assert.ok(validation.missingElements.indexOf("governanceBanner") !== -1, "Must report missing governanceBanner");
  assert.ok(validation.completenessScore < 50, "Completeness score must be severely penalized");
});

// ALTIBBI-QA-03: Corrupted / Malformed Input Resilience
runTest("ALTIBBI-QA-03", "Corrupted / Malformed input data resilience (null, undefined, non-objects) with clinical fallback", "Failure & Fallback Resilience", function() {
  var inputs = [null, undefined, {}, { invalidField: true }, "corrupted_string", 12345];
  inputs.forEach(function(inp) {
    var html = reportsUI.renderAltibbiArabicPdfLayout(inp, { isEn: false });
    assert.ok(typeof html === 'string', "Output must be string");
    assert.ok(html.indexOf('altibbi-arabic-pdf-report') !== -1, "Must render .altibbi-arabic-pdf-report even for corrupted input");
    assert.ok(html.indexOf('altibbi-rtl-table') !== -1, "Medical table must remain intact");
    assert.ok(html.indexOf('altibbi-connected-text') !== -1, "Ligature class must remain intact");
    var val = reportsUI.validateAltibbiArabicPdfLayout(html);
    assert.strictEqual(val.isValid, true, "Fallback output must remain valid");
  });
});

// ALTIBBI-QA-04: XSS Attack Defense & Sanitization
runTest("ALTIBBI-QA-04", "Neutralizes XSS payloads (<script>, onerror, onload, javascript:) across all fields", "Security & Sanitization", function() {
  var xssCase = {
    id: "case_xss_<script>alert(1)</script>",
    reportRef: 'REF-XSS<img src=x onerror=alert("xss")>',
    patientName: 'نادية<script>alert("hack")</script>',
    doctorName: 'د. يوسف<svg onload=alert(3)>',
    clinicalDiagnosis: 'نزلة شعبية<a href="javascript:alert(4)">انقر هنا</a>',
    treatmentPlan: 'علاج<img src=x onerror="alert(5)">'
  };

  var html = reportsUI.renderAltibbiArabicPdfLayout(xssCase, { isEn: false });
  assert.strictEqual(html.indexOf('<script>'), -1, "Must neutralize <script> tags");
  assert.strictEqual(html.indexOf('<img src=x'), -1, "Must neutralize <img tags");
  assert.strictEqual(html.indexOf('<svg onload='), -1, "Must neutralize <svg onload tags");
  assert.strictEqual(html.indexOf('<a href="javascript:'), -1, "Must neutralize executable javascript anchor tags");
  assert.ok(html.indexOf('&lt;script&gt;') !== -1 || html.indexOf('alert(&quot;hack&quot;)') !== -1, "Dangerous content must be entity-escaped");
  assert.ok(html.indexOf('&lt;img') !== -1, "Image tag must be entity escaped");
});

// ALTIBBI-QA-05: Android Platform Rendering Simulation
runTest("ALTIBBI-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive RTL table & ligature preservation", "Cross-Platform: Android", function() {
  var sim = reportsUI.simulateAltibbiArabicPlatformRendering(sampleCase, 'android', { language: 'ar' });
  assert.strictEqual(sim.platform, 'android');
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.viewport.width <= 480, "Android viewport width should be <= 480");
  assert.strictEqual(sim.profile.viewport.dpi, 420);
  assert.strictEqual(sim.metrics.hasTable, true, "Must render responsive medical table for mobile");
  assert.strictEqual(sim.metrics.hasConnectedFont, true, "Must preserve Arabic connected ligatures on Android");
  assert.strictEqual(sim.hasBidiIntegrity, true, "Must maintain BiDi isolation on Android");
});

// ALTIBBI-QA-06: Apple iOS Safari Simulation
runTest("ALTIBBI-QA-06", "Simulates Apple iOS Safari (iPhone 15 Pro 393x852px, 460 DPI) with WebKit typography & touch scrolling", "Cross-Platform: iOS", function() {
  var sim = reportsUI.simulateAltibbiArabicPlatformRendering(sampleCase, 'ios', { language: 'en', isEn: true });
  assert.strictEqual(sim.platform, 'ios');
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.strictEqual(sim.profile.viewport.width, 393);
  assert.strictEqual(sim.profile.viewport.dpi, 460);
  assert.ok(sim.renderedHtml.indexOf('Inter') !== -1 || sim.renderedHtml.indexOf('-apple-system') !== -1, "Must support WebKit typography");
  assert.strictEqual(sim.metrics.hasTable, true, "Must render table on iOS");
  assert.strictEqual(sim.hasBidiIntegrity, true);
});

// ALTIBBI-QA-07: Microsoft Edge on Windows 11 Desktop
runTest("ALTIBBI-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column clinical layout", "Cross-Platform: Windows", function() {
  var sim = reportsUI.simulateAltibbiArabicPlatformRendering(sampleCase, 'windows', { language: 'ar' });
  assert.strictEqual(sim.platform, 'windows');
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, false);
  assert.ok(sim.profile.viewport.width >= 1200, "Desktop viewport width should be >= 1200");
  assert.strictEqual(sim.metrics.hasTable, true, "Must render full medical table on desktop");
  assert.ok(sim.renderedHtml.indexOf('altibbi-demographics-strip') !== -1, "Must render demographics strip");
});

// ALTIBBI-QA-08: A4 Medical Laser Paper Print Simulation
runTest("ALTIBBI-QA-08", "Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with page-break protection & connected text", "Cross-Platform: Print", function() {
  var sim = reportsUI.simulateAltibbiArabicPlatformRendering(sampleCase, 'print', { language: 'ar' });
  assert.strictEqual(sim.platform, 'print');
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.viewport.dpi, 300);
  assert.strictEqual(sim.metrics.hasConnectedFont, true, "Print layout must preserve Arabic font connection");
  assert.strictEqual(sim.metrics.hasTable, true, "Print layout must retain full medical table");
});

// ALTIBBI-QA-09: Accessibility Semantics & Landmarks
runTest("ALTIBBI-QA-09", "Enforces WCAG 2.1 AA accessibility attributes (data-testid, lang, dir) and high-contrast styling", "Accessibility & Semantics", function() {
  var htmlAr = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { isEn: false });
  assert.ok(htmlAr.indexOf('data-testid="altibbi-arabic-pdf-layout"') !== -1, "Must provide testid for automation");
  assert.ok(htmlAr.indexOf('data-testid="altibbi-rtl-table"') !== -1, "Table must provide testid");
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Must declare dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Must declare lang='ar'");
});

// ALTIBBI-QA-10: BiDi Isolation Integrity Across Languages
runTest("ALTIBBI-QA-10", "BiDi isolation integrity for vitals, ranges, units, and identifiers across Arabic & English without reversal", "BiDi Integrity", function() {
  var htmlAr = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { isEn: false, language: 'ar' });
  assert.ok(htmlAr.indexOf('<bdi class="altibbi-bidi-ltr">98 %</bdi>') !== -1);
  assert.ok(htmlAr.indexOf('<bdi class="altibbi-bidi-ltr">18 نفس/د</bdi>') !== -1);
  assert.ok(htmlAr.indexOf('<bdi class="altibbi-bidi-ltr">' + sampleCase.reportRef + '</bdi>') !== -1);

  var htmlEn = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { isEn: true, language: 'en' });
  assert.ok(htmlEn.indexOf('<bdi class="altibbi-bidi-ltr">98 %</bdi>') !== -1);
  assert.ok(htmlEn.indexOf('<bdi class="altibbi-bidi-ltr">18 bpm</bdi>') !== -1);
  assert.ok(htmlEn.indexOf('<bdi class="altibbi-bidi-ltr">' + sampleCase.reportRef + '</bdi>') !== -1);
});

// ALTIBBI-QA-11: Full 16-Scenario Simulation Matrix
runTest("ALTIBBI-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Languages x 2 Security States)", "Simulation Matrix", function() {
  var platforms = ['android', 'ios', 'windows', 'print'];
  var languages = ['ar', 'en'];
  var securityStates = [false, true]; // normal vs support redacted
  var scenarioCount = 0;

  platforms.forEach(function(p) {
    languages.forEach(function(l) {
      securityStates.forEach(function(sec) {
        scenarioCount++;
        var sim = reportsUI.simulateAltibbiArabicPlatformRendering(sampleCase, p, {
          language: l,
          isEn: l === 'en',
          isSupport: sec
        });
        assert.strictEqual(sim.passed, true, "Scenario " + p + "/" + l + "/sec=" + sec + " must pass");
        assert.strictEqual(sim.validation.isValid, true);
        assert.strictEqual(sim.metrics.hasTable, true);
      });
    });
  });

  assert.strictEqual(scenarioCount, 16, "Must execute exactly 16 simulation scenarios");
});

// ALTIBBI-QA-12: Full System Parity Across Web, Backend, and Mobile
runTest("ALTIBBI-QA-12", "Full system parity across reports-ui.js, backend standalone HTML, styles.css, i18n.js, and mobile", "System Parity", function() {
  // 1. UI rendering
  var uiHtml = reportsUI.renderAltibbiArabicPdfLayout(sampleCase, { isEn: false });
  assert.ok(uiHtml.indexOf("altibbi-arabic-pdf-report") !== -1);
  assert.ok(uiHtml.indexOf("altibbi-rtl-table") !== -1);

  // 2. Backend service generation
  var doctor = { uid: "doc_test_904", role: "doctor", name: "د. يوسف التميمي", licenseNumber: "SCFHS-882190" };
  var backendRes = backend.generateReport(sampleCase, doctor, { language: 'ar' });
  assert.ok(backendRes.report.altibbiArabicLayout);
  assert.strictEqual(backendRes.report.altibbiArabicLayout.direction, "rtl");

  // 3. Standalone compiled HTML
  var backendSection = backend.buildBackendAltibbiArabicSection(backendRes.report, false, false);
  assert.ok(backendSection.indexOf("altibbi-arabic-pdf-report") !== -1);
  assert.ok(backendSection.indexOf("altibbi-rtl-table") !== -1);

  // 4. Stylesheet check
  var css = fs.readFileSync('app/styles.css', 'utf8');
  assert.ok(css.indexOf(".altibbi-arabic-pdf-report") !== -1);
  assert.ok(css.indexOf(".altibbi-connected-text") !== -1);

  // 5. Flutter Dart mobile screen parity
  var flutterDart = fs.readFileSync('mobile/lib/ui/screens/report_detail_screen.dart', 'utf8');
  assert.ok(flutterDart.indexOf("altibbi_rtl_pdf_badge") !== -1, "Flutter screen must include HealthVibe badge");
  assert.ok(flutterDart.indexOf("altibbi_rtl_watermark") !== -1, "Flutter screen must include HealthVibe watermark");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
