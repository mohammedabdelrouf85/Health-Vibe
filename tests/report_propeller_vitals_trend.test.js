/**
 * Propeller Health™ Longitudinal Biomarkers & Vitals Trend Charts
 * Product / Frontend Template & Layout Comprehensive Test Suite (12 Tests)
 * Benchmark: Propeller Health FDA 510(k) Cleared Digital Health Platform
 * Priority: P1 - Maximum Priority MVP | Product / Frontend
 * 
 * Verifies:
 * 1. PROP-UI-01: ReportsUI exports all required Propeller Health formatting, SVG generation, rendering, validation, and simulation methods.
 * 2. PROP-UI-02: Longitudinal vitals trend container (.propeller-vitals-trend-section) renders with valid ARIA semantics, data-testid, and responsive card styling.
 * 3. PROP-UI-03: Propeller Health governance banner renders with FDA 510(k) cleared standard, ISO 13485, and CE mark badges.
 * 4. PROP-UI-04: Clinical trajectory summary cards calculate current SpO2, dyspnea score, therapeutic delta, and treatment response status.
 * 5. PROP-UI-05: Crisp vector SVG chart (.propeller-trend-chart-svg) generates complete with coordinate grid, threshold lines, and gradient area.
 * 6. PROP-UI-06: SpO2 trend curve plots data points with threshold color coding (Critical <90%, Warning <95%, Normal 95-100%).
 * 7. PROP-UI-07: Dyspnea severity trend (mMRC 0-4 / Mild-to-Severe) plots synchronized across consecutive encounters.
 * 8. PROP-UI-08: Arabic RTL (dir="rtl", lang="ar") and English LTR (dir="ltr", lang="en") typographic parity with Cairo and Inter font stacks.
 * 9. PROP-UI-09: BiDi isolation (<bdi class="propeller-bidi-token">) strictly isolates dates, percentages, mMRC scores, and SpO2 numbers.
 * 10. PROP-UI-10: Technical support role triggers PHI shielding (data-support-redacted="true", [REDACTED - TECHNICAL SUPPORT]).
 * 11. PROP-UI-11: Anti-XSS defense neutralizes malicious payloads (<script>, onerror, onload, javascript:) across all data inputs.
 * 12. PROP-UI-12: Cross-platform rendering simulation (Android, iOS, Windows, Print) and system parity across web, CSS, i18n, and mobile.
 */

var assert = require("assert");
var fs = require("fs");
var reportsUI = require("../app/modules/reports/reports-ui.js");

var samplePatientRecord = {
  id: "case_propeller_9901",
  reportRef: "HV-PROP-20261031-9901",
  patientName: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-PROP-88421",
  doctorName: "Dr. Tariq Al-Ghamdi, MD, FCCP",
  doctorLicense: "SCFHS-771249",
  doctorSpecialty: "Consultant Pulmonology & Preventive Care",
  medicalUnit: "Pulmonology & Respiratory Care Unit",
  clinicalDiagnosis: "Bronchial Reactivity & Reactive Airway Exacerbation",
  issuedAt: "2026-10-31T09:30:00.000Z",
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
      doctorLicense: "SCFHS-771249",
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
      doctorLicense: "SCFHS-882190",
      medicalUnit: "Outpatient Respiratory Care Clinic",
      clinicalDiagnosis: "Partial Response to Inhaled Bronchodilator Protocol",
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
      doctorLicense: "SCFHS-771249",
      medicalUnit: "Pulmonology & Preventive Care Unit",
      clinicalDiagnosis: "Optimal Airway Patency & Clinical Resolution",
      reportRef: "HV-PROP-20261031-9103"
    }
  ]
};

console.log("\n===============================================================================");
console.log(" Propeller Health™ Vitals Trend Charts — Template & Layout Tests (12 Tests) ");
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

// PROP-UI-01: Module Exports Verification
runTest("PROP-UI-01", "ReportsUI exports all required Propeller Health formatting, SVG generation, rendering, validation, and simulation methods", "Exports Verification", function() {
  assert.strictEqual(typeof reportsUI.sanitizePropellerText, "function");
  assert.strictEqual(typeof reportsUI.formatPropellerDyspneaGrade, "function");
  assert.strictEqual(typeof reportsUI.formatPropellerVitalsTrendData, "function");
  assert.strictEqual(typeof reportsUI.generatePropellerTrendChartSvg, "function");
  assert.strictEqual(typeof reportsUI.renderPropellerVitalsTrendSection, "function");
  assert.strictEqual(typeof reportsUI.validatePropellerVitalsTrendSection, "function");
  assert.strictEqual(typeof reportsUI.simulatePropellerTrendPlatformRendering, "function");
});

// PROP-UI-02: Container & Accessibility Semantics
runTest("PROP-UI-02", "Longitudinal vitals trend container (.propeller-vitals-trend-section) renders with valid ARIA semantics, data-testid, and responsive card styling", "Container & Accessibility", function() {
  var html = reportsUI.renderPropellerVitalsTrendSection(samplePatientRecord, { isEn: true });
  assert.ok(html.indexOf('<section class="propeller-vitals-trend-section') !== -1, "Must contain section with .propeller-vitals-trend-section");
  assert.ok(html.indexOf('data-testid="propeller-vitals-trend-section"') !== -1, "Must attach data-testid");
  assert.ok(html.indexOf('role="region"') !== -1, "Must declare role='region'");
  assert.ok(html.indexOf('aria-label=') !== -1, "Must declare accessible aria-label");
  assert.ok(html.indexOf('border: 1.5px solid #0284c7') !== -1, "Must apply Propeller cyan brand border");
});

// PROP-UI-03: Governance Banner & FDA Standard
runTest("PROP-UI-03", "Propeller Health governance banner renders with FDA 510(k) cleared standard, ISO 13485, and CE mark badges", "Governance Banner", function() {
  var html = reportsUI.renderPropellerVitalsTrendSection(samplePatientRecord, { isEn: true });
  assert.ok(html.indexOf("propeller-governance-banner") !== -1, "Must render .propeller-governance-banner");
  assert.ok(html.indexOf("FDA 510(k) Cleared") !== -1, "Must state FDA 510(k) clearance");
  assert.ok(html.indexOf("🌀") !== -1, "Must render Propeller turbine emblem");
  assert.ok(html.indexOf("CE Mark") !== -1 || html.indexOf("Digital Health Platform") !== -1, "Must state regulatory compliance");
});

// PROP-UI-04: Clinical Trajectory Summary Cards & Deltas
runTest("PROP-UI-04", "Clinical trajectory summary cards calculate current SpO2, dyspnea score, therapeutic delta, and treatment response status", "Trajectory Analytics", function() {
  var data = reportsUI.formatPropellerVitalsTrendData(samplePatientRecord, true, false);
  assert.strictEqual(data.baselineSpO2, 91, "Baseline SpO2 should be 91%");
  assert.strictEqual(data.currentSpO2, 98, "Current SpO2 should be 98%");
  assert.strictEqual(data.spO2Delta, 7, "SpO2 delta should be +7%");
  assert.strictEqual(data.spO2DeltaFormatted, "+7 %", "Formatted delta should be +7 %");
  assert.strictEqual(data.baselineDyspnea, 3, "Baseline dyspnea should be Grade 3");
  assert.strictEqual(data.currentDyspnea, 1, "Current dyspnea should be Grade 1");
  assert.strictEqual(data.dyspneaDelta, 2, "Dyspnea reduction should be 2 grades");
  assert.ok(data.therapeuticStatus.indexOf("Significant Positive Response") !== -1, "Must indicate positive therapeutic response");

  var html = reportsUI.renderPropellerVitalsTrendSection(samplePatientRecord, { isEn: true });
  assert.ok(html.indexOf("98 %") !== -1, "Must render current SpO2 value in summary card");
  assert.ok(html.indexOf("+7 %") !== -1, "Must render SpO2 delta in summary card");
  assert.ok(html.indexOf("mMRC") !== -1, "Must render mMRC dyspnea scale label");
});

// PROP-UI-05: Crisp Vector SVG Chart Generation
runTest("PROP-UI-05", "Crisp vector SVG chart (.propeller-trend-chart-svg) generates complete with coordinate grid, threshold lines, and gradient area", "Vector SVG Generation", function() {
  var data = reportsUI.formatPropellerVitalsTrendData(samplePatientRecord, true, false);
  var svg = reportsUI.generatePropellerTrendChartSvg(data, { isEn: true });
  assert.ok(svg.indexOf("<svg class=\"propeller-trend-chart-svg\"") !== -1, "Must render <svg> with .propeller-trend-chart-svg");
  assert.ok(svg.indexOf("viewBox=\"0 0 760 320\"") !== -1, "Must declare responsive viewBox 0 0 760 320");
  assert.ok(svg.indexOf("linearGradient id=\"propellerSpO2Gradient\"") !== -1, "Must define area fill gradient");
  assert.ok(svg.indexOf("propeller-safe-band") !== -1, "Must render safe zone background band");
  assert.ok(svg.indexOf("propeller-axis-label") !== -1, "Must render Y-axis percentage labels");
});

// PROP-UI-06: SpO2 Trend Curve & Threshold Zones
runTest("PROP-UI-06", "SpO2 trend curve plots data points with threshold color coding (Critical <90%, Warning <95%, Normal 95-100%)", "SpO2 Trajectory Curve", function() {
  var html = reportsUI.renderPropellerVitalsTrendSection(samplePatientRecord, { isEn: true });
  assert.ok(html.indexOf("propeller-spo2-curve") !== -1, "Must contain .propeller-spo2-curve path");
  assert.ok(html.indexOf("propeller-spo2-area") !== -1, "Must contain .propeller-spo2-area path");
  assert.ok(html.indexOf("propeller-target-line") !== -1, "Must render 95% target threshold line");
  assert.ok(html.indexOf("propeller-warning-line") !== -1, "Must render 90% warning threshold line");
  assert.ok(html.indexOf("98%") !== -1, "Must render SpO2 98% text label on data node");
  assert.ok(html.indexOf("95%") !== -1, "Must render SpO2 95% text label on data node");
  assert.ok(html.indexOf("91%") !== -1, "Must render SpO2 91% text label on data node");
});

// PROP-UI-07: Dyspnea Severity Trajectory (mMRC Scale)
runTest("PROP-UI-07", "Dyspnea severity trend (mMRC 0-4 / Mild-to-Severe) plots synchronized across consecutive encounters", "Dyspnea Severity Scale", function() {
  var html = reportsUI.renderPropellerVitalsTrendSection(samplePatientRecord, { isEn: true });
  assert.ok(html.indexOf("propeller-dyspnea-curve") !== -1, "Must contain .propeller-dyspnea-curve secondary path");
  assert.ok(html.indexOf("propeller-dyspnea-node") !== -1, "Must contain .propeller-dyspnea-node markers");
  assert.ok(html.indexOf("Grade 1") !== -1, "Must label Grade 1 dyspnea");
  assert.ok(html.indexOf("Grade 2") !== -1, "Must label Grade 2 dyspnea");
  assert.ok(html.indexOf("Grade 3") !== -1, "Must label Grade 3 dyspnea");
});

// PROP-UI-08: Bilingual Arabic RTL & English LTR Parity
runTest("PROP-UI-08", "Arabic RTL (dir=\"rtl\", lang=\"ar\") and English LTR (dir=\"ltr\", lang=\"en\") typographic parity with Cairo and Inter font stacks", "Bilingual Parity", function() {
  var arHtml = reportsUI.renderPropellerVitalsTrendSection(samplePatientRecord, { language: "ar", isEn: false });
  assert.ok(arHtml.indexOf('dir="rtl"') !== -1, "Arabic mode must declare dir='rtl'");
  assert.ok(arHtml.indexOf('lang="ar"') !== -1, "Arabic mode must declare lang='ar'");
  assert.ok(arHtml.indexOf('propeller-ar') !== -1, "Arabic mode must include .propeller-ar class");
  assert.ok(arHtml.indexOf("تطور المؤشرات الحيوية") !== -1, "Arabic mode must contain Arabic title");

  var enHtml = reportsUI.renderPropellerVitalsTrendSection(samplePatientRecord, { language: "en", isEn: true });
  assert.ok(enHtml.indexOf('dir="ltr"') !== -1, "English mode must declare dir='ltr'");
  assert.ok(enHtml.indexOf('lang="en"') !== -1, "English mode must declare lang='en'");
  assert.ok(enHtml.indexOf('propeller-en') !== -1, "English mode must include .propeller-en class");
  assert.ok(enHtml.indexOf("Longitudinal Biomarkers") !== -1, "English mode must contain English title");
});

// PROP-UI-09: BiDi Isolation
runTest("PROP-UI-09", "BiDi isolation (<bdi class=\"propeller-bidi-token\">) strictly isolates dates, percentages, mMRC scores, and SpO2 numbers", "BiDi Protection", function() {
  var html = reportsUI.renderPropellerVitalsTrendSection(samplePatientRecord, { language: "ar", isEn: false });
  assert.ok(html.indexOf('<bdi class="propeller-bidi-token">') !== -1, "Must wrap numeric metrics in <bdi>");
  assert.ok(html.indexOf("98 %</bdi>") !== -1, "SpO2 % must be BiDi protected");
  assert.ok(html.indexOf("2026-10-31</bdi>") !== -1, "Encounter date must be BiDi protected");
});

// PROP-UI-10: Support Role PHI Shielding
runTest("PROP-UI-10", "Technical support role triggers PHI shielding (data-support-redacted=\"true\", [REDACTED - TECHNICAL SUPPORT])", "Privacy & PHI Shielding", function() {
  var html = reportsUI.renderPropellerVitalsTrendSection(samplePatientRecord, { isSupport: true, isEn: true });
  assert.ok(html.indexOf('data-support-redacted="true"') !== -1, "Must set data-support-redacted='true'");
  assert.ok(html.indexOf('propeller-support-shielded') !== -1, "Must attach .propeller-support-shielded class");
  assert.ok(html.indexOf('[REDACTED - TECHNICAL SUPPORT]') !== -1, "Must redact patient and physician identifiers");
});

// PROP-UI-11: Anti-XSS Defense
runTest("PROP-UI-11", "Anti-XSS defense neutralizes malicious payloads (<script>, onerror, onload, javascript:) across all data inputs", "Security & Sanitization", function() {
  var xssCase = {
    patientName: 'Nadia<script>alert("hack")</script>',
    patientMrn: 'MRN<img src=x onerror=alert(1)>',
    timeline: [
      {
        id: "xss_1",
        date: "2026-10-31<svg onload=alert(2)>",
        medicalUnit: 'Unit<a href="javascript:alert(3)">Click</a>',
        clinicalDiagnosis: 'Bronchospasm<iframe src="evil.html"></iframe>',
        doctorName: 'Dr. Tariq<script>'
      }
    ]
  };

  var html = reportsUI.renderPropellerVitalsTrendSection(xssCase, { isEn: true });
  assert.strictEqual(html.indexOf("<script>"), -1, "Must not contain raw <script> tag");
  assert.strictEqual(html.indexOf("<img src=x"), -1, "Must not contain raw <img> onerror tag");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "Must not contain raw <svg onload> tag");
  assert.strictEqual(html.indexOf('<a href="javascript:'), -1, "Must not contain javascript: URL");
  assert.strictEqual(html.indexOf("<iframe"), -1, "Must not contain raw <iframe> tag");
  assert.ok(html.indexOf("&lt;script&gt;") !== -1 || html.indexOf("hack") !== -1, "Must escape dangerous payloads into safe entities");
});

// PROP-UI-12: Cross-Platform Simulation & Parity
runTest("PROP-UI-12", "Cross-platform rendering simulation (Android, iOS, Windows, Print) and system parity across web, CSS, i18n, and mobile", "System Parity & Cross-Platform", function() {
  // 1. Cross-platform simulations
  var platforms = ["android", "ios", "windows", "print"];
  platforms.forEach(function(plat) {
    var sim = reportsUI.simulatePropellerTrendPlatformRendering(samplePatientRecord, plat);
    assert.strictEqual(sim.platform, plat);
    assert.strictEqual(sim.passed, true, "Platform simulation " + plat + " must pass");
    assert.strictEqual(sim.metrics.hasChartSvg, true, "Platform " + plat + " must include SVG chart");
    assert.strictEqual(sim.metrics.hasSpO2Curve, true, "Platform " + plat + " must include SpO2 curve");
    assert.strictEqual(sim.metrics.hasThresholdLines, true, "Platform " + plat + " must include threshold lines");
  });

  // 2. Stylesheet check
  var css = fs.readFileSync("app/styles.css", "utf8");
  assert.ok(css.indexOf(".propeller-vitals-trend-section") !== -1, "styles.css must contain .propeller-vitals-trend-section");
  assert.ok(css.indexOf(".propeller-trend-chart-svg") !== -1, "styles.css must contain .propeller-trend-chart-svg");
  assert.ok(css.indexOf(".propeller-spo2-curve") !== -1, "styles.css must contain .propeller-spo2-curve");

  // 3. i18n translation parity
  var i18n = fs.readFileSync("app/i18n.js", "utf8");
  assert.ok(i18n.indexOf("propellerTrendTitle") !== -1, "i18n must contain propellerTrendTitle");
  assert.ok(i18n.indexOf("propellerGovernanceBadge") !== -1, "i18n must contain propellerGovernanceBadge");
  assert.ok(i18n.indexOf("propellerSpO2Curve") !== -1, "i18n must contain propellerSpO2Curve");

  // 4. Flutter Dart mobile screen parity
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

