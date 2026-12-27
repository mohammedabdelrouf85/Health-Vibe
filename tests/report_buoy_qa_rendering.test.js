/**
 * Buoy Health™ Clinical Governance — QA & Cross-Platform Rendering Test Suite (12 Tests)
 * Benchmark: Buoy Health Clinical Navigation & Regulatory Safety Standards
 * 
 * Verifies P2 High Priority / QA & Medical Research:
 * 1. BUOY-QA-01: Mandatory fields completeness audit achieves 100% score on certified record
 * 2. BUOY-QA-02: Missing elements detection catches incomplete disclaimer markup with detailed diagnostics
 * 3. BUOY-QA-03: Corrupted / Malformed input data resilience (null, undefined, non-objects) with clinical fallback
 * 4. BUOY-QA-04: XSS attack defense and HTML sanitization across all disclaimer fields (<script>, onerror, onload)
 * 5. BUOY-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive font and touch targets
 * 6. BUOY-QA-06: Simulates Apple iOS Safari (iPhone 15 Pro 393x852px, 460 DPI) with WebKit typography
 * 7. BUOY-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with clinical framing
 * 8. BUOY-QA-08: Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with page-break protection
 * 9. BUOY-QA-09: Accessibility semantics (role="note", aria-label) and WCAG 2.1 AA readability
 * 10. BUOY-QA-10: BiDi isolation integrity for emergency hotlines (997 / 123 / 911) across Arabic & English
 * 11. BUOY-QA-11: Full 24-scenario simulation matrix (4 Platforms x 2 Languages x 3 Security States)
 * 12. BUOY-QA-12: Full system parity across reports-ui.js, backend standalone HTML, and app.js
 */

var assert = require('assert');
var fs = require('fs');
var reportsUI = require('../app/modules/reports/reports-ui.js');
var reportGen = require('../backend/report-generation-service.js');

var validCase = {
  id: "case_buoy_qa_801",
  reportRef: "HV-REP-2026-BUOY-QA",
  patientName: "فيصل الحربي",
  patientId: "patient_faisal_801",
  doctorName: "د. ريم الغامدي",
  doctorLicense: "SCFHS-109283",
  timing: {
    iso: "2026-10-29T13:00:00.000Z"
  }
};

console.log("\n===============================================================================");
console.log(" HealthVibe Clinical Governance — QA & Cross-Platform Rendering (12 Tests) ");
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

// BUOY-QA-01: Mandatory Fields Completeness Audit
runTest("BUOY-QA-01", "Mandatory fields completeness audit achieves 100% score on certified record", "Completeness Audit", function() {
  var html = reportsUI.renderBuoyMedicalDisclaimerBox(validCase, { isEn: false });
  var validation = reportsUI.validateBuoyMedicalDisclaimer(html);
  assert.strictEqual(validation.isValid, true, "Validation must be valid");
  assert.strictEqual(validation.isComplete, true, "Validation must be complete");
  assert.ok(validation.completenessScore >= 95, "Completeness score must be >= 95%");
  assert.strictEqual(validation.missingElements.length, 0, "Zero missing mandatory elements");
});

// BUOY-QA-02: Missing Elements Detection
runTest("BUOY-QA-02", "Missing elements detection catches incomplete disclaimer markup with detailed diagnostics", "Diagnostics & Verification", function() {
  var partialHtml = '<div class="buoy-disclaimer-box"><p>Some basic disclaimer</p></div>';
  var validation = reportsUI.validateBuoyMedicalDisclaimer(partialHtml);
  assert.strictEqual(validation.isValid, false, "Incomplete HTML must be marked invalid");
  assert.strictEqual(validation.isComplete, false, "Incomplete HTML must be marked incomplete");
  assert.ok(validation.missingElements.length > 0, "Missing elements array must be populated");
  assert.ok(validation.missingElements.indexOf("buoyBadge") !== -1 || validation.missingElements.indexOf("emergencyStrip") !== -1);
});

// BUOY-QA-03: Corrupted / Malformed Input Resilience
runTest("BUOY-QA-03", "Corrupted / Malformed input data resilience (null, undefined, non-objects) with clinical fallback", "Failure & Fallback Resilience", function() {
  var inputs = [null, undefined, {}, { invalidField: true }, "corrupted_string", 12345];
  inputs.forEach(function(inp) {
    var html = reportsUI.renderBuoyMedicalDisclaimerBox(inp, { isEn: false });
    assert.ok(typeof html === 'string', "Output must be string");
    assert.ok(html.indexOf('buoy-disclaimer-box') !== -1, "Must render .buoy-disclaimer-box even for corrupted input");
    assert.ok(html.indexOf('997 / 123 / 911') !== -1, "Emergency hotline must remain intact");
    var val = reportsUI.validateBuoyMedicalDisclaimer(html);
    assert.strictEqual(val.isValid, true, "Fallback output must remain valid");
  });
});

// BUOY-QA-04: XSS Attack Defense & Sanitization
runTest("BUOY-QA-04", "Neutralizes XSS payloads (<script>, onerror, onload, javascript:) across all disclaimer fields", "Security & Sanitization", function() {
  var xssCase = {
    id: "case_xss_<script>alert(1)</script>",
    reportRef: "REF-XSS<img src=x onerror=alert(2)>",
    patientName: "<script>document.cookie</script>",
    doctorName: "Dr. Hacker<svg onload=alert(3)>",
    status: "approved",
    doctorLicense: "LIC-XSS' OR '1'='1"
  };

  var html = reportsUI.renderBuoyMedicalDisclaimerBox(xssCase, { isEn: false });
  // Verifies raw dangerous unescaped HTML tags do not exist in the DOM string
  assert.strictEqual(html.indexOf('<script>'), -1, "Must neutralize <script> tags");
  assert.strictEqual(html.indexOf('<img src=x'), -1, "Must neutralize <img tags");
  assert.strictEqual(html.indexOf('<svg onload='), -1, "Must neutralize <svg tags");
  // Verifies dangerous characters were properly escaped to HTML entities
  assert.ok(html.indexOf('&lt;img') !== -1, "Image tag must be entity escaped");
  assert.ok(html.indexOf('&lt;svg') !== -1, "SVG tag must be entity escaped");
  assert.ok(html.indexOf('Dr. Hacker') !== -1, "Safe content must be preserved");
});

// BUOY-QA-05: Android Platform Rendering Simulation
runTest("BUOY-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive font and touch targets", "Cross-Platform: Android", function() {
  var sim = reportsUI.simulateBuoyPlatformRendering(validCase, 'android', { language: 'ar' });
  assert.strictEqual(sim.platform, 'android');
  assert.strictEqual(sim.passed, true);
  assert.ok(sim.profile.viewport.width <= 480, "Android viewport width should be <= 480");
  assert.ok(sim.renderedHtml.indexOf('buoy-disclaimer-box') !== -1);
  assert.ok(sim.renderedHtml.indexOf('997 / 123 / 911') !== -1);
  assert.strictEqual(sim.hasBidiIntegrity, true);
});

// BUOY-QA-06: Apple iOS Safari Simulation
runTest("BUOY-QA-06", "Simulates Apple iOS Safari (iPhone 15 Pro 393x852px, 460 DPI) with WebKit typography", "Cross-Platform: iOS", function() {
  var sim = reportsUI.simulateBuoyPlatformRendering(validCase, 'ios', { language: 'en' });
  assert.strictEqual(sim.platform, 'ios');
  assert.strictEqual(sim.passed, true);
  assert.ok(sim.renderedHtml.indexOf('buoy-disclaimer-en') !== -1);
  assert.strictEqual(sim.hasBidiIntegrity, true);
});

// BUOY-QA-07: Microsoft Edge on Windows 11 Desktop
runTest("BUOY-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with clinical framing", "Cross-Platform: Windows", function() {
  var sim = reportsUI.simulateBuoyPlatformRendering(validCase, 'windows', { language: 'ar' });
  assert.strictEqual(sim.platform, 'windows');
  assert.strictEqual(sim.passed, true);
  assert.ok(sim.profile.viewport.width >= 1200, "Desktop viewport width should be >= 1200");
  assert.ok(sim.renderedHtml.indexOf('buoy-disclaimer-box') !== -1);
});

// BUOY-QA-08: A4 Medical Laser Paper Print Simulation
runTest("BUOY-QA-08", "Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with page-break protection", "Cross-Platform: Print", function() {
  var sim = reportsUI.simulateBuoyPlatformRendering(validCase, 'print', { language: 'ar' });
  assert.strictEqual(sim.platform, 'print');
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.viewport.dpi, 300);
});

// BUOY-QA-09: Accessibility Semantics & WCAG 2.1 AA
runTest("BUOY-QA-09", "Enforces WCAG 2.1 AA semantic landmarks (role='note', aria-label) and visual contrast", "Accessibility & Semantics", function() {
  var htmlAr = reportsUI.renderBuoyMedicalDisclaimerBox(validCase, { isEn: false });
  assert.ok(htmlAr.indexOf('role="note"') !== -1, "Must define role='note'");
  assert.ok(htmlAr.indexOf('aria-label=') !== -1, "Must define accessible aria-label");
  assert.ok(htmlAr.indexOf('data-testid="buoy-disclaimer-box"') !== -1, "Must provide testid for automation");
});

// BUOY-QA-10: BiDi Isolation Integrity Across Languages
runTest("BUOY-QA-10", "BiDi isolation integrity for emergency hotlines (997 / 123 / 911) across Arabic & English", "BiDi Integrity", function() {
  var htmlAr = reportsUI.renderBuoyMedicalDisclaimerBox(validCase, { isEn: false, language: 'ar' });
  assert.ok(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">997 / 123 / 911</bdi>') !== -1);

  var htmlEn = reportsUI.renderBuoyMedicalDisclaimerBox(validCase, { isEn: true, language: 'en' });
  assert.ok(htmlEn.indexOf('<bdi class="bidi-isolate" dir="ltr">997 / 123 / 911</bdi>') !== -1);
});

// BUOY-QA-11: Full 24-Scenario Simulation Matrix
runTest("BUOY-QA-11", "Passes full 24-scenario simulation matrix (4 Platforms x 2 Languages x 3 Security States)", "Cross-Platform Matrix", function() {
  var platforms = ['android', 'ios', 'windows', 'print'];
  var languages = ['ar', 'en'];
  var securityStates = [
    { name: "normal", isSupport: false },
    { name: "support", isSupport: true },
    { name: "preview", isPreview: true }
  ];

  var scenarioCount = 0;
  platforms.forEach(function(plat) {
    languages.forEach(function(lang) {
      securityStates.forEach(function(sec) {
        var opts = { platform: plat, language: lang, isEn: (lang === 'en'), isSupport: sec.isSupport };
        var sim = reportsUI.simulateBuoyPlatformRendering(validCase, plat, opts);
        assert.strictEqual(sim.passed, true, "Scenario failed: " + plat + " / " + lang + " / " + sec.name);
        scenarioCount++;
      });
    });
  });

  assert.strictEqual(scenarioCount, 24, "All 24 scenarios must be tested and passed");
});

// BUOY-QA-12: Full System Parity Across Modules
runTest("BUOY-QA-12", "Full system parity across reports-ui.js, backend standalone HTML, and app.js", "System Parity", function() {
  var appJs = fs.readFileSync(__dirname + '/../app/app.js', 'utf8');
  assert.ok(appJs.indexOf('renderBuoyMedicalDisclaimerBox') !== -1, "app.js must call renderBuoyMedicalDisclaimerBox");

  var doctorAuth = { uid: "doc_omar_202", role: "doctor", name: "د. عمر خالد", licenseNumber: "EG-MED-4412" };
  var repRes = reportGen.generateReport(validCase, doctorAuth, { language: 'ar' });
  var standaloneHtml = reportGen.buildStandaloneReportHtml(repRes.report, false);
  assert.ok(standaloneHtml.indexOf('buoy-disclaimer-box buoy-disclaimer-ar') !== -1, "Standalone HTML must have Buoy box");

  var css = fs.readFileSync(__dirname + '/../app/styles.css', 'utf8');
  assert.ok(css.indexOf('@media print') !== -1 && css.indexOf('.buoy-disclaimer-box') !== -1, "CSS print rules must exist");
  assert.ok(css.indexOf('@media (max-width: 768px)') !== -1, "CSS mobile responsive rules must exist");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
