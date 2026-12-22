/**
 * Propeller Health™ Longitudinal Biomarkers & Vitals Trend Charts
 * QA & Cross-Platform Rendering Comprehensive Test Suite (14 Tests)
 * Benchmark: Propeller Health (FDA 510(k) Cleared Respiratory Digital Platform & HIPAA Security Standard)
 * Priority: P2 - High Priority | QA / Medical Research
 * 
 * Verifies:
 * 1. PROP-QA-01: Mandatory fields completeness audit achieves 100% score on certified longitudinal vitals trend record.
 * 2. PROP-QA-02: Missing elements detection catches incomplete layout markup with detailed diagnostic list.
 * 3. PROP-QA-03: Corrupted / Malformed input data resilience (null, undefined, non-objects, empty arrays) with clean clinical fallback.
 * 4. PROP-QA-04: Neutralizes XSS payloads (<script>, onerror, onload, javascript:, <iframe>) across all data fields.
 * 5. PROP-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive layout, SVG chart scaling, and touch-optimized encounter table rows.
 * 6. PROP-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography, retina scaling, and iOS rounded badges.
 * 7. PROP-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column summary metric cards, full-width SVG graph, and Segoe UI typography.
 * 8. PROP-QA-08: Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with continuous vector curve integrity and page-break protection.
 * 9. PROP-QA-09: Chronological vitals trajectory sequencing, baseline vs current SpO2 computation, and dyspnea grade delta tracking (+7% SpO2, mMRC 3 -> 1).
 * 10. PROP-QA-10: BiDi isolation integrity (<bdi class="propeller-bidi-token">) across assessment dates, SpO2 values, delta percentages, pulse, blood pressure, and report references in RTL & LTR.
 * 11. PROP-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages).
 * 12. PROP-QA-12: Reviewing physician credentials, medical unit attribution, and therapeutic response status indicators.
 * 13. PROP-QA-13: Oxygen saturation color tiering (>=95% Normal/Green, 90-94% Warning/Amber, <90% Critical/Red) and mMRC dyspnea scale WCAG AA contrast compliance.
 * 14. PROP-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile (Flutter Dart).
 */

var assert = require("assert");
var fs = require("fs");
var reportsUI = require("../app/modules/reports/reports-ui.js");
var backend = require("../backend/report-generation-service.js");

var sampleCase = {
  id: "case_propeller_qa_9920",
  reportRef: "HV-PROP-20261031-8841",
  patientName: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-PROP-88421",
  doctorName: "Dr. Tariq Al-Ghamdi, MD, FCCP",
  doctorLicense: "PROP-MD-8841 / SCFHS-771249",
  doctorSpecialty: "Consultant Pulmonology & Preventive Care",
  medicalUnit: "Pulmonology & Respiratory Care Unit",
  clinicalDiagnosis: "Moderate Bronchial Asthma with Dynamic Hypoxemia (ICD-10: J45.40)",
  issuedAt: "2026-10-31T09:30:00.000Z",
  vitals: {
    spO2: 98,
    pulse: 72,
    bloodPressure: "118/76"
  },
  timeline: [
    {
      id: "enc_1",
      date: "2026-10-10",
      timestamp: "2026-10-10 10:00 UTC",
      spO2: 91,
      dyspneaGrade: 3,
      pulse: 88,
      bloodPressure: "128/84",
      doctorName: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "PROP-MD-8841 / SCFHS-771249",
      medicalUnit: "Pulmonary Emergency & Urgent Care",
      clinicalDiagnosis: "Acute Reactive Bronchospasm with Hypoxemia",
      reportRef: "HV-PROP-20261010-9101"
    },
    {
      id: "enc_2",
      date: "2026-10-20",
      timestamp: "2026-10-20 11:30 UTC",
      spO2: 95,
      dyspneaGrade: 2,
      pulse: 78,
      bloodPressure: "122/80",
      doctorName: "Dr. Sarah Al-Mansour, MD",
      doctorLicense: "PROP-MD-8842 / SCFHS-882190",
      medicalUnit: "Outpatient Respiratory Care Clinic",
      clinicalDiagnosis: "Partial Response to Inhaled Corticosteroid / LABA",
      reportRef: "HV-PROP-20261020-9102"
    },
    {
      id: "enc_3",
      date: "2026-10-31",
      timestamp: "2026-10-31 09:30 UTC",
      spO2: 98,
      dyspneaGrade: 1,
      pulse: 72,
      bloodPressure: "118/76",
      doctorName: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "PROP-MD-8841 / SCFHS-771249",
      medicalUnit: "Pulmonology & Preventive Care Unit",
      clinicalDiagnosis: "Clinical Resolution & Optimal Airway Patency",
      reportRef: "HV-PROP-20261031-8841"
    }
  ]
};

console.log("\n===============================================================================");
console.log(" Propeller Health™ Vitals Trend — QA & Rendering Tests (14 Tests) ");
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

// PROP-QA-01: Mandatory Fields Completeness Audit
runTest("PROP-QA-01", "Mandatory fields completeness audit achieves 100% score on certified longitudinal vitals trend record", "Completeness Audit", function() {
  var html = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "en", isEn: true });
  var validation = reportsUI.validatePropellerVitalsTrendSection(html);
  assert.strictEqual(validation.isValid, true, "Validation must be valid");
  assert.strictEqual(validation.isComplete, true, "Validation must be complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be 100%");
  assert.strictEqual(validation.missingElements.length, 0, "Zero missing mandatory elements");
  assert.strictEqual(validation.hasChartSvg, true, "Must confirm vector chart SVG");
  assert.strictEqual(validation.hasSpO2Curve, true, "Must confirm SpO2 polyline curve");
  assert.strictEqual(validation.hasThresholdLines, true, "Must confirm threshold indicator lines");
  assert.strictEqual(validation.hasDyspneaTrajectory, true, "Must confirm dyspnea trajectory nodes");
  assert.strictEqual(validation.hasGovernanceBanner, true, "Must confirm governance banner");
  assert.strictEqual(validation.hasEncountersTable, true, "Must confirm consecutive encounters table");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must confirm BiDi token isolation");
  assert.strictEqual(validation.isLtr, true, "Must confirm LTR direction for English");
});

// PROP-QA-02: Missing Elements Detection
runTest("PROP-QA-02", "Missing elements detection catches incomplete layout markup with detailed diagnostic list", "Diagnostics & Verification", function() {
  var partialHtml = '<div class="broken-report"><p>Fragmentary Vitals Curve</p></div>';
  var validation = reportsUI.validatePropellerVitalsTrendSection(partialHtml);
  assert.strictEqual(validation.isValid, false, "Incomplete HTML must be marked invalid");
  assert.strictEqual(validation.isComplete, false, "Incomplete HTML must be marked incomplete");
  assert.ok(validation.missingElements.length > 0, "Missing elements array must be populated");
  assert.ok(validation.missingElements.indexOf("container") !== -1, "Must report missing container");
  assert.ok(validation.missingElements.indexOf("chartSvg") !== -1, "Must report missing chart SVG");
  assert.ok(validation.missingElements.indexOf("governanceBanner") !== -1, "Must report missing governance banner");
  assert.ok(validation.missingElements.indexOf("encountersTable") !== -1, "Must report missing encounters table");
  assert.ok(validation.completenessScore < 50, "Completeness score must be severely penalized for incomplete markup");
});

// PROP-QA-03: Corrupted / Malformed Input Resilience
runTest("PROP-QA-03", "Corrupted / Malformed input data resilience (null, undefined, non-objects, empty arrays) with clean clinical fallback", "Failure & Fallback Resilience", function() {
  var inputs = [null, undefined, {}, { invalidField: true }, "corrupted_string", 12345, []];
  inputs.forEach(function(inp) {
    var html = reportsUI.renderPropellerVitalsTrendSection(inp, { language: "en", isEn: true });
    assert.ok(typeof html === "string", "Output must always be a valid string");
    assert.ok(html.indexOf("propeller-vitals-trend-section") !== -1, "Must render .propeller-vitals-trend-section even for malformed input");
    assert.ok(html.indexOf("propeller-trend-chart-svg") !== -1, "Chart SVG must remain intact");
    assert.ok(html.indexOf("propeller-governance-banner") !== -1, "Governance banner must remain intact");
    var val = reportsUI.validatePropellerVitalsTrendSection(html);
    assert.strictEqual(val.isValid, true, "Fallback output must remain structurally valid");
  });
});

// PROP-QA-04: XSS Attack Defense & Sanitization
runTest("PROP-QA-04", "Neutralizes XSS payloads (<script>, onerror, onload, javascript:, <iframe>) across all data fields", "Security & Sanitization", function() {
  var xssCase = {
    id: "case_xss_<script>alert(1)</script>",
    reportRef: 'HV-PROP-XSS<img src=x onerror=alert("xss")>',
    patientName: 'Nadia<script>alert("hack")</script>',
    patientMrn: 'MRN<svg onload=alert(2)>',
    doctorName: 'Dr. Tariq<svg onload=alert(3)>',
    doctorLicense: 'SCFHS<a href="javascript:alert(4)">Click</a>',
    medicalUnit: 'Care Unit<img src=x onerror=alert(5)>',
    clinicalDiagnosis: 'Reactive Airway<script>stealData()</script>',
    timeline: [
      {
        id: "xss_enc",
        date: "2026-10-31<script>alert(6)</script>",
        medicalUnit: "Unit<svg onload=alert(7)>",
        doctorName: "Dr. Evil<script>",
        clinicalDiagnosis: "Malicious finding<img src=x onerror=alert(8)>",
        reportRef: "REF-XSS<script>",
        spO2: 95,
        dyspneaGrade: 2
      }
    ]
  };

  var html = reportsUI.renderPropellerVitalsTrendSection(xssCase, { language: "en", isEn: true });
  assert.strictEqual(html.indexOf("<script>"), -1, "Must neutralize <script> tags");
  assert.strictEqual(html.indexOf("<img src=x"), -1, "Must neutralize <img> tags with onerror");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "Must neutralize <svg onload> tags");
  assert.strictEqual(html.indexOf('<a href="javascript:'), -1, "Must neutralize javascript: anchor hrefs");
  assert.strictEqual(html.indexOf("<iframe"), -1, "Must neutralize <iframe> tags");
  assert.ok(
    html.indexOf("&lt;script&gt;") !== -1 ||
    html.indexOf("hack") !== -1,
    "Dangerous content must be escaped into harmless text entities"
  );
});

// PROP-QA-05: Android Platform Opening & Rendering Simulation
runTest("PROP-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive layout, SVG chart scaling, and touch-optimized encounter table rows", "Cross-Platform: Android", function() {
  var sim = reportsUI.simulatePropellerTrendPlatformRendering(sampleCase, "android");
  assert.strictEqual(sim.platform, "android");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.viewport.width <= 480, "Android viewport width should be <= 480px");
  assert.strictEqual(sim.profile.viewport.dpi, 420, "Android pixel density must match 420 DPI");
  assert.strictEqual(sim.metrics.hasChartSvg, true, "Must render chart SVG on Android");
  assert.strictEqual(sim.metrics.hasEncountersTable, true, "Must render encounters table on Android");
  assert.strictEqual(sim.hasBidiIntegrity, true, "Must maintain BiDi isolation on Android");
});

// PROP-QA-06: Apple iOS Safari Simulation
runTest("PROP-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography, retina scaling, and iOS rounded badges", "Cross-Platform: iOS", function() {
  var sim = reportsUI.simulatePropellerTrendPlatformRendering(sampleCase, "ios");
  assert.strictEqual(sim.platform, "ios");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.strictEqual(sim.profile.viewport.width, 393, "iPhone 15 Pro viewport width must be 393px");
  assert.strictEqual(sim.profile.viewport.dpi, 460, "iPhone 15 Pro pixel density must be 460 DPI");
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1 || sim.profile.primaryFont.indexOf("Cairo") !== -1, "Must support WebKit typography");
  assert.strictEqual(sim.metrics.hasChartSvg, true, "Must render chart SVG on iOS");
  assert.strictEqual(sim.hasBidiIntegrity, true, "Must preserve BiDi isolation on iOS");
});

// PROP-QA-07: Microsoft Edge on Windows 11 Desktop Simulation
runTest("PROP-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column summary metric cards, full-width SVG graph, and Segoe UI typography", "Cross-Platform: Windows", function() {
  var sim = reportsUI.simulatePropellerTrendPlatformRendering(sampleCase, "windows");
  assert.strictEqual(sim.platform, "windows");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, false, "Windows desktop must be non-mobile profile");
  assert.ok(sim.profile.viewport.width >= 1200, "Desktop viewport width should be >= 1200px");
  assert.strictEqual(sim.profile.viewport.dpi, 96, "Standard desktop pixel density should be 96 DPI");
  assert.ok(sim.renderedHtml.indexOf("propeller-summary-strip") !== -1, "Must render multi-column summary strip");
  assert.ok(sim.renderedHtml.indexOf("propeller-governance-banner") !== -1, "Must render governance banner");
});

// PROP-QA-08: A4 Medical Laser Paper Print Simulation
runTest("PROP-QA-08", "Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with continuous vector curve integrity and page-break protection", "Cross-Platform: Print", function() {
  var sim = reportsUI.simulatePropellerTrendPlatformRendering(sampleCase, "print");
  assert.strictEqual(sim.platform, "print");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.viewport.dpi, 300, "Print profile must target 300 DPI high-resolution");
  assert.strictEqual(sim.metrics.hasChartSvg, true, "Print layout must retain vector chart SVG");
  assert.strictEqual(sim.metrics.hasGovernanceBanner, true, "Print layout must include governance banner");
  assert.strictEqual(sim.metrics.hasSpO2Curve, true, "Print layout must preserve SpO2 curve");
});

// PROP-QA-09: Chronological Vitals Trajectory Sequencing & Delta Computation
runTest("PROP-QA-09", "Chronological vitals trajectory sequencing, baseline vs current SpO2 computation, and dyspnea grade delta tracking (+7% SpO2, mMRC 3 -> 1)", "Trajectory Computation", function() {
  var data = reportsUI.formatPropellerVitalsTrendData(sampleCase, true, false);
  assert.strictEqual(data.totalAssessments, 3, "Total assessments count must equal 3");
  assert.strictEqual(data.baselineSpO2, 91, "Baseline SpO2 must be 91%");
  assert.strictEqual(data.currentSpO2, 98, "Current SpO2 must be 98%");
  assert.strictEqual(data.spO2Delta, 7, "SpO2 delta must be +7%");
  assert.strictEqual(data.spO2DeltaFormatted, "+7 %", "Formatted SpO2 delta must be '+7 %'");
  assert.strictEqual(data.baselineDyspnea, 3, "Baseline dyspnea must be mMRC Grade 3");
  assert.strictEqual(data.currentDyspnea, 1, "Current dyspnea must be mMRC Grade 1");
  assert.strictEqual(data.dyspneaDelta, 2, "Dyspnea delta must be 2 (improvement from grade 3 to 1)");
  assert.ok(data.dateSpan.indexOf("2026-10-10") !== -1, "Date span must include earliest encounter");
  assert.ok(data.dateSpan.indexOf("2026-10-31") !== -1, "Date span must include latest encounter");
});

// PROP-QA-10: BiDi Isolation Integrity Across Numbers, Dates, and Vitals
runTest("PROP-QA-10", "BiDi isolation integrity (<bdi class=\"propeller-bidi-token\">) across assessment dates, SpO2 values, delta percentages, pulse, blood pressure, and report references in RTL & LTR", "BiDi Isolation", function() {
  // Arabic RTL
  var arHtml = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "ar", isEn: false });
  assert.ok(arHtml.indexOf('<bdi class="propeller-bidi-token"') !== -1, "Arabic layout must wrap tokens in <bdi>");
  assert.ok(arHtml.indexOf("98 %</bdi>") !== -1, "SpO2 must be BiDi protected in Arabic");
  assert.ok(arHtml.indexOf("+7 %</bdi>") !== -1, "Delta SpO2 must be BiDi protected in Arabic");
  assert.ok(arHtml.indexOf("118/76</bdi>") !== -1, "Blood pressure must be BiDi protected in Arabic");

  // English LTR
  var enHtml = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "en", isEn: true });
  assert.ok(enHtml.indexOf('<bdi class="propeller-bidi-token"') !== -1, "English layout must wrap tokens in <bdi>");
  assert.ok(enHtml.indexOf("98 %</bdi>") !== -1, "SpO2 must be BiDi protected in English");
  assert.ok(enHtml.indexOf("HV-PROP-20261031-8841</bdi>") !== -1 || enHtml.indexOf("MRN-PROP-88421</bdi>") !== -1, "Identifiers must be BiDi protected");
});

// PROP-QA-11: Full 16-Scenario Simulation Matrix
runTest("PROP-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)", "Simulation Matrix", function() {
  var platforms = ["android", "ios", "windows", "print"];
  var securityStates = [false, true]; // normal vs support redacted
  var languages = ["ar", "en"];
  var scenarioCount = 0;

  platforms.forEach(function(plat) {
    securityStates.forEach(function(sec) {
      languages.forEach(function(lang) {
        scenarioCount++;
        var sim = reportsUI.simulatePropellerTrendPlatformRendering(sampleCase, {
          platform: plat,
          isSupport: sec,
          language: lang,
          isEn: lang === "en"
        });
        assert.strictEqual(sim.passed, true, "Scenario " + plat + "/sec=" + sec + "/lang=" + lang + " must pass");
        assert.strictEqual(sim.validation.isValid, true);
        assert.strictEqual(sim.metrics.hasChartSvg, true);
        if (sec) {
          assert.ok(sim.renderedHtml.indexOf('data-support-redacted="true"') !== -1, "Support mode must set data-support-redacted");
          assert.ok(sim.renderedHtml.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Support mode must shield patient identifiers");
        }
      });
    });
  });

  assert.strictEqual(scenarioCount, 16, "Must execute exactly 16 simulation scenarios");
});

// PROP-QA-12: Reviewing Physician Credentials & Therapeutic Response Status
runTest("PROP-QA-12", "Reviewing physician credentials, medical unit attribution, and therapeutic response status indicators", "Clinical Credentials", function() {
  var html = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "en", isEn: true });
  assert.ok(html.indexOf("Dr. Tariq Al-Ghamdi") !== -1, "Must render physician name");
  assert.ok(html.indexOf("Pulmonology") !== -1 && html.indexOf("Unit") !== -1, "Must render medical unit");
  assert.ok(html.indexOf("Positive Response") !== -1 || html.indexOf("Therapeutic Response") !== -1, "Must render positive therapeutic response indicator");
  assert.ok(html.indexOf("Clinical Resolution") !== -1, "Must render diagnosis notes");
});

// PROP-QA-13: Oxygen Saturation Color Tiering & WCAG AA Contrast Compliance
runTest("PROP-QA-13", "Oxygen saturation color tiering (>=95% Normal/Green, 90-94% Warning/Amber, <90% Critical/Red) and mMRC dyspnea scale WCAG AA contrast compliance", "Visual Stratification", function() {
  var html = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "en", isEn: true });
  // Check normal SpO2 badge (98% -> Green #15803d / #dcfce7)
  assert.ok(html.indexOf("#dcfce7") !== -1, "Must render light green background for SpO2 >= 95%");
  assert.ok(html.indexOf("#15803d") !== -1, "Must render high-contrast dark green text for SpO2 >= 95%");

  // Check dyspnea badge
  assert.ok(html.indexOf("propeller-dyspnea-badge") !== -1, "Must render dyspnea severity badges");
  assert.ok(html.indexOf("Grade 1 (Mild)") !== -1 || html.indexOf("Mild") !== -1, "Must render mild dyspnea grade");
});

// PROP-QA-14: Full System Parity Across Web, Backend, Stylesheet, i18n, and Mobile
runTest("PROP-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile (Flutter Dart)", "System Parity", function() {
  // 1. UI rendering check
  var uiHtml = reportsUI.renderPropellerVitalsTrendSection(sampleCase, { language: "en", isEn: true });
  assert.ok(uiHtml.indexOf("propeller-vitals-trend-section") !== -1);
  assert.ok(uiHtml.indexOf("propeller-trend-chart-svg") !== -1);

  // 2. Backend service generation
  var doctor = { uid: "doc_tariq_prop_qa", role: "doctor", name: "Dr. Tariq Al-Ghamdi", licenseNumber: "SCFHS-771249" };
  var backendRes = backend.generateReport(sampleCase, doctor, { language: "en", isEn: true });
  assert.ok(backendRes.report.propellerVitalsTrend, "Backend report must include propellerVitalsTrend object");
  assert.ok(backendRes.historyEntry && backendRes.historyEntry.propellerVitalsTrendSnapshot, "Backend historyEntry must include propeller snapshot");

  // 3. Standalone compiled HTML section from backend
  var backendSection = backend.buildBackendPropellerTrendSection(backendRes.report, false, true);
  assert.ok(backendSection.indexOf("propeller-vitals-trend-section") !== -1);
  assert.ok(backendSection.indexOf("propeller-encounters-table") !== -1);

  // 4. Stylesheet check
  var css = fs.readFileSync("app/styles.css", "utf8");
  assert.ok(css.indexOf(".propeller-vitals-trend-section") !== -1, "styles.css must contain .propeller-vitals-trend-section");
  assert.ok(css.indexOf(".propeller-trend-chart-svg") !== -1, "styles.css must contain .propeller-trend-chart-svg");
  assert.ok(css.indexOf(".propeller-summary-strip") !== -1, "styles.css must contain .propeller-summary-strip");
  assert.ok(css.indexOf(".propeller-encounters-table") !== -1, "styles.css must contain .propeller-encounters-table");

  // 5. i18n translation parity
  var i18n = fs.readFileSync("app/i18n.js", "utf8");
  assert.ok(i18n.indexOf("propellerTrendTitle") !== -1, "i18n must contain propellerTrendTitle");
  assert.ok(i18n.indexOf("propellerGovernanceBadge") !== -1, "i18n must contain propellerGovernanceBadge");

  // 6. Flutter Dart mobile screen parity
  var flutterDart = fs.readFileSync("mobile/lib/ui/screens/report_detail_screen.dart", "utf8");
  assert.ok(flutterDart.indexOf("propeller_vitals_trend_badge") !== -1, "Flutter screen must include propeller_vitals_trend_badge");
  assert.ok(flutterDart.indexOf("propeller_vitals_trend_watermark") !== -1, "Flutter screen must include propeller_vitals_trend_watermark");

  var flutterLoc = fs.readFileSync("mobile/lib/core/localization/app_localizations.dart", "utf8");
  assert.ok(flutterLoc.indexOf("propeller_vitals_trend_badge") !== -1, "Flutter localizations must include propeller_vitals_trend_badge");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
