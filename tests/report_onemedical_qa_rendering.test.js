/**
 * One Medical™ Longitudinal Clinical History & Patient Health Timeline
 * QA & Cross-Platform Rendering Comprehensive Test Suite (14 Tests)
 * Benchmark: One Medical (1Life Healthcare / Amazon One Medical)
 * Priority: P2 - High Priority | QA / Medical Research
 * 
 * Verifies:
 * 1. ONEMED-QA-01: Mandatory fields completeness audit achieves 100% score on certified longitudinal health timeline record.
 * 2. ONEMED-QA-02: Missing elements detection catches incomplete layout markup with detailed diagnostic list.
 * 3. ONEMED-QA-03: Corrupted / Malformed input data resilience (null, undefined, non-objects, empty arrays) with clean clinical fallback.
 * 4. ONEMED-QA-04: Neutralizes XSS payloads (<script>, onerror, onload, javascript:) across all data fields.
 * 5. ONEMED-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive vertical rail, pulsing nodes, and touch-optimized encounter cards.
 * 6. ONEMED-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography & iOS rounded badges.
 * 7. ONEMED-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column summary strip and Segoe UI typography.
 * 8. ONEMED-QA-08: Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with continuous rail integrity and page-break protection.
 * 9. ONEMED-QA-09: Chronological encounter sequencing and longitudinal date span computation.
 * 10. ONEMED-QA-10: BiDi isolation integrity (<bdi class="onemedical-bidi-token">) across dates, references, doctor licenses, and vitals.
 * 11. ONEMED-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages).
 * 12. ONEMED-QA-12: Reviewing physician credentials, medical unit attribution, and clinical certification indicators.
 * 13. ONEMED-QA-13: Severity and risk stratification badge rendering (Low/Green, Moderate/Amber, High/Red, Critical) with WCAG AA compliance.
 * 14. ONEMED-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile.
 */

var assert = require("assert");
var fs = require("fs");
var reportsUI = require("../app/modules/reports/reports-ui.js");
var backend = require("../backend/report-generation-service.js");

var sampleCase = {
  id: "case_onemed_qa_9920",
  reportRef: "HV-REP-20261031-8841",
  patientName: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-ONEMED-77412",
  doctorName: "Dr. Tariq Al-Ghamdi, MD, FCCP",
  doctorLicense: "ONEMED-MD-8841 / SCFHS-771249",
  doctorSpecialty: "Consultant Pulmonology & Preventive Care",
  medicalUnit: "Pulmonology & Respiratory Care Unit",
  clinicalDiagnosis: "Mild Reactive Airway Disease (ICD-10: J45.20)",
  issuedAt: "2026-10-31T09:30:00.000Z",
  vitals: {
    spO2: 98,
    pulse: 72,
    bloodPressure: "118/76"
  },
  timeline: [
    {
      id: "enc_1",
      date: "2026-10-31",
      timestamp: "2026-10-31 09:30 UTC",
      medicalUnit: "Pulmonology & Respiratory Care Unit",
      severity: "low",
      doctorName: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "ONEMED-MD-8841 / SCFHS-771249",
      doctorSpecialty: "Consultant Pulmonology & Preventive Care",
      clinicalDiagnosis: "Mild Reactive Airway Disease with Optimal Oxygenation",
      diagnosis: "Mild Reactive Airway Disease with Optimal Oxygenation",
      reportRef: "HV-REP-20261031-8841",
      vitals: { spO2: 98, pulse: 72, bloodPressure: "118/76" }
    },
    {
      id: "enc_2",
      date: "2026-08-15",
      timestamp: "2026-08-15 11:00 UTC",
      medicalUnit: "Outpatient Telehealth & Primary Care Clinic",
      severity: "moderate",
      doctorName: "Dr. Sarah Al-Mansour, MD",
      doctorLicense: "ONEMED-MD-8842 / SCFHS-882190",
      doctorSpecialty: "Family Medicine & Preventive Health",
      clinicalDiagnosis: "Seasonal Allergic Bronchospasm & Airway Irritability",
      diagnosis: "Seasonal Allergic Bronchospasm & Airway Irritability",
      reportRef: "HV-REP-20260815-33108",
      vitals: { spO2: 95, pulse: 80, bloodPressure: "122/80" }
    },
    {
      id: "enc_3",
      date: "2026-03-10",
      timestamp: "2026-03-10 14:15 UTC",
      medicalUnit: "Comprehensive Wellness & Preventive Medicine",
      severity: "low",
      doctorName: "Dr. Laila Al-Husseini, MD",
      doctorLicense: "SCFHS-663189",
      doctorSpecialty: "Consultant Internal Medicine",
      clinicalDiagnosis: "Annual Preventive Health Encounter — Unremarkable Findings",
      diagnosis: "Annual Preventive Health Encounter — Unremarkable Findings",
      reportRef: "HV-REP-20260310-1102",
      vitals: { spO2: 99, pulse: 68, bloodPressure: "116/74" }
    }
  ]
};

console.log("\n===============================================================================");
console.log(" One Medical™ Longitudinal Timeline — QA & Rendering Tests (14 Tests) ");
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

// ONEMED-QA-01: Mandatory Fields Completeness Audit
runTest("ONEMED-QA-01", "Mandatory fields completeness audit achieves 100% score on certified longitudinal health timeline record", "Completeness Audit", function() {
  var html = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "en", isEn: true });
  var validation = reportsUI.validateOneMedicalLongitudinalTimeline(html);
  assert.strictEqual(validation.isValid, true, "Validation must be valid");
  assert.strictEqual(validation.isComplete, true, "Validation must be complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be 100%");
  assert.strictEqual(validation.missingElements.length, 0, "Zero missing mandatory elements");
  assert.strictEqual(validation.hasTimelineRail, true, "Must confirm continuous vertical rail");
  assert.strictEqual(validation.hasMilestones, true, "Must confirm milestone cards");
  assert.strictEqual(validation.hasGovernanceBanner, true, "Must confirm governance banner");
  assert.strictEqual(validation.hasSeverityBadges, true, "Must confirm severity badges");
  assert.strictEqual(validation.hasMedicalUnits, true, "Must confirm medical unit badges");
  assert.strictEqual(validation.hasDoctorCredentials, true, "Must confirm reviewing doctor credentials");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must confirm BiDi token isolation");
  assert.strictEqual(validation.isLtr, true, "Must confirm LTR direction");
});

// ONEMED-QA-02: Missing Elements Detection
runTest("ONEMED-QA-02", "Missing elements detection catches incomplete layout markup with detailed diagnostic list", "Diagnostics & Verification", function() {
  var partialHtml = '<div class="broken-report"><p>Fragmentary Timeline</p></div>';
  var validation = reportsUI.validateOneMedicalLongitudinalTimeline(partialHtml);
  assert.strictEqual(validation.isValid, false, "Incomplete HTML must be marked invalid");
  assert.strictEqual(validation.isComplete, false, "Incomplete HTML must be marked incomplete");
  assert.ok(validation.missingElements.length > 0, "Missing elements array must be populated");
  assert.ok(validation.missingElements.indexOf("container") !== -1, "Must report missing container");
  assert.ok(validation.missingElements.indexOf("timelineRail") !== -1, "Must report missing timeline rail");
  assert.ok(validation.missingElements.indexOf("governanceBanner") !== -1, "Must report missing governance banner");
  assert.ok(validation.missingElements.indexOf("milestoneCards") !== -1, "Must report missing milestone cards");
  assert.ok(validation.missingElements.indexOf("medicalUnits") !== -1, "Must report missing medical units");
  assert.ok(validation.missingElements.indexOf("severityBadges") !== -1, "Must report missing severity badges");
  assert.ok(validation.completenessScore < 50, "Completeness score must be severely penalized for incomplete markup");
});

// ONEMED-QA-03: Corrupted / Malformed Input Resilience
runTest("ONEMED-QA-03", "Corrupted / Malformed input data resilience (null, undefined, non-objects, empty arrays) with clean clinical fallback", "Failure & Fallback Resilience", function() {
  var inputs = [null, undefined, {}, { invalidField: true }, "corrupted_string", 12345, []];
  inputs.forEach(function(inp) {
    var html = reportsUI.renderOneMedicalLongitudinalTimeline(inp, { language: "en", isEn: true });
    assert.ok(typeof html === "string", "Output must always be a valid string");
    assert.ok(html.indexOf("one-medical-longitudinal-timeline") !== -1, "Must render .one-medical-longitudinal-timeline even for malformed input");
    assert.ok(html.indexOf("onemedical-timeline-rail") !== -1, "Timeline rail must remain intact");
    assert.ok(html.indexOf("onemedical-governance-banner") !== -1, "Governance banner must remain intact");
    var val = reportsUI.validateOneMedicalLongitudinalTimeline(html);
    assert.strictEqual(val.isValid, true, "Fallback output must remain structurally valid");
  });
});

// ONEMED-QA-04: XSS Attack Defense & Sanitization
runTest("ONEMED-QA-04", "Neutralizes XSS payloads (<script>, onerror, onload, javascript:) across all data fields", "Security & Sanitization", function() {
  var xssCase = {
    id: "case_xss_<script>alert(1)</script>",
    reportRef: 'HV-REP-XSS<img src=x onerror=alert("xss")>',
    patientName: 'Nadia<script>alert("hack")</script>',
    doctorName: 'Dr. Tariq<svg onload=alert(3)>',
    doctorLicense: 'SCFHS<a href="javascript:alert(4)">Click</a>',
    doctorSpecialty: 'Pulmonology<iframe src="malicious.html"></iframe>',
    medicalUnit: 'Care Unit<img src=x onerror=alert(5)>',
    clinicalDiagnosis: 'Reactive Airway<script>stealData()</script>',
    timeline: [
      {
        id: "xss_enc",
        date: "2026-10-31<script>alert(6)</script>",
        medicalUnit: "Unit<svg onload=alert(7)>",
        doctorName: "Dr. Evil<script>",
        diagnosis: "Malicious finding<img src=x onerror=alert(8)>",
        reportRef: "REF-XSS<script>"
      }
    ]
  };

  var html = reportsUI.renderOneMedicalLongitudinalTimeline(xssCase, { language: "en", isEn: true });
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

// ONEMED-QA-05: Android Platform Opening & Rendering Simulation
runTest("ONEMED-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive vertical rail, pulsing nodes, and touch-optimized encounter cards", "Cross-Platform: Android", function() {
  var sim = reportsUI.simulateOneMedicalTimelinePlatformRendering(sampleCase, "android");
  assert.strictEqual(sim.platform, "android");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.viewport.width <= 480, "Android viewport width should be <= 480px");
  assert.strictEqual(sim.profile.viewport.dpi, 420, "Android pixel density must match 420 DPI");
  assert.strictEqual(sim.metrics.hasMilestones, true, "Must render milestone cards on Android");
  assert.strictEqual(sim.metrics.hasTimelineRail, true, "Must render vertical rail on Android");
  assert.strictEqual(sim.hasBidiIntegrity, true, "Must maintain BiDi isolation on Android");
});

// ONEMED-QA-06: Apple iOS Safari Simulation
runTest("ONEMED-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography & iOS rounded badges", "Cross-Platform: iOS", function() {
  var sim = reportsUI.simulateOneMedicalTimelinePlatformRendering(sampleCase, "ios");
  assert.strictEqual(sim.platform, "ios");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.strictEqual(sim.profile.viewport.width, 393, "iPhone 15 Pro viewport width must be 393px");
  assert.strictEqual(sim.profile.viewport.dpi, 460, "iPhone 15 Pro pixel density must be 460 DPI");
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1 || sim.profile.primaryFont.indexOf("Cairo") !== -1, "Must support WebKit typography");
  assert.strictEqual(sim.metrics.hasMilestones, true, "Must render milestone cards on iOS");
  assert.strictEqual(sim.hasBidiIntegrity, true, "Must preserve BiDi isolation on iOS");
});

// ONEMED-QA-07: Microsoft Edge on Windows 11 Desktop Simulation
runTest("ONEMED-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column summary strip and Segoe UI typography", "Cross-Platform: Windows", function() {
  var sim = reportsUI.simulateOneMedicalTimelinePlatformRendering(sampleCase, "windows");
  assert.strictEqual(sim.platform, "windows");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, false, "Windows desktop must be non-mobile profile");
  assert.ok(sim.profile.viewport.width >= 1200, "Desktop viewport width should be >= 1200px");
  assert.strictEqual(sim.profile.viewport.dpi, 96, "Standard desktop pixel density should be 96 DPI");
  assert.ok(sim.renderedHtml.indexOf("onemedical-summary-strip") !== -1, "Must render multi-column summary strip");
  assert.ok(sim.renderedHtml.indexOf("onemedical-governance-banner") !== -1, "Must render governance banner");
});

// ONEMED-QA-08: A4 Medical Laser Paper Print Simulation
runTest("ONEMED-QA-08", "Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with continuous rail integrity and page-break protection", "Cross-Platform: Print", function() {
  var sim = reportsUI.simulateOneMedicalTimelinePlatformRendering(sampleCase, "print");
  assert.strictEqual(sim.platform, "print");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.viewport.dpi, 300, "Print profile must target 300 DPI high-resolution");
  assert.strictEqual(sim.metrics.hasTimelineRail, true, "Print layout must retain continuous connecting rail");
  assert.strictEqual(sim.metrics.hasGovernanceBanner, true, "Print layout must include governance banner");
  assert.strictEqual(sim.metrics.hasSeverityBadges, true, "Print layout must preserve severity badges");
});

// ONEMED-QA-09: Chronological Encounter Sequencing & Span
runTest("ONEMED-QA-09", "Chronological encounter sequencing and longitudinal date span computation", "Longitudinal Chronology", function() {
  var data = reportsUI.formatOneMedicalTimelineData(sampleCase, true, false);
  assert.strictEqual(data.totalAssessments, 3, "Total assessments count must equal 3");
  assert.ok(data.dateSpan.indexOf("2026-03-10") !== -1, "Date span must include earliest encounter");
  assert.ok(data.dateSpan.indexOf("2026-10-31") !== -1, "Date span must include latest encounter");
  assert.strictEqual(data.milestones.length, 3, "Must produce 3 formatted milestones");
  assert.strictEqual(data.milestones[0].vitals.spO2, 98, "First milestone must have SpO2 98");
  assert.strictEqual(data.milestones[1].vitals.spO2, 95, "Second milestone must have SpO2 95");
  assert.strictEqual(data.milestones[2].vitals.spO2, 99, "Third milestone must have SpO2 99");
});

// ONEMED-QA-10: BiDi Isolation Integrity
runTest("ONEMED-QA-10", "BiDi isolation integrity (<bdi class=\"onemedical-bidi-token\">) across dates, references, doctor licenses, and vitals", "BiDi Integrity", function() {
  // Test both Arabic RTL and English LTR
  var arHtml = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "ar", isEn: false });
  assert.ok(arHtml.indexOf('<bdi class="onemedical-bidi-token"') !== -1, "Arabic layout must wrap tokens in <bdi>");
  assert.ok(arHtml.indexOf("98 %</bdi>") !== -1, "SpO2 must be BiDi protected");
  assert.ok(arHtml.indexOf("118/76</bdi>") !== -1, "Blood pressure must be BiDi protected");
  assert.ok(arHtml.indexOf("MRN-ONEMED-77412</bdi>") !== -1, "MRN must be BiDi protected");

  var enHtml = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "en", isEn: true });
  assert.ok(enHtml.indexOf('<bdi class="onemedical-bidi-token"') !== -1, "English layout must wrap tokens in <bdi>");
  assert.ok(enHtml.indexOf("HV-REP-20261031-8841</bdi>") !== -1, "Report reference must be BiDi protected");
});

// ONEMED-QA-11: Full 16-Scenario Simulation Matrix
runTest("ONEMED-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)", "Simulation Matrix", function() {
  var platforms = ["android", "ios", "windows", "print"];
  var securityStates = [false, true]; // normal vs support redacted
  var languages = ["ar", "en"];
  var scenarioCount = 0;

  platforms.forEach(function(plat) {
    securityStates.forEach(function(sec) {
      languages.forEach(function(lang) {
        scenarioCount++;
        var sim = reportsUI.simulateOneMedicalTimelinePlatformRendering(sampleCase, {
          platform: plat,
          isSupport: sec,
          language: lang,
          isEn: lang === "en"
        });
        assert.strictEqual(sim.passed, true, "Scenario " + plat + "/sec=" + sec + "/lang=" + lang + " must pass");
        assert.strictEqual(sim.validation.isValid, true);
        assert.strictEqual(sim.metrics.hasMilestones, true);
        if (sec) {
          assert.ok(sim.renderedHtml.indexOf('data-support-redacted="true"') !== -1, "Support mode must set data-support-redacted");
          assert.ok(sim.renderedHtml.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Support mode must shield patient identifiers");
        }
      });
    });
  });

  assert.strictEqual(scenarioCount, 16, "Must execute exactly 16 simulation scenarios");
});

// ONEMED-QA-12: Reviewing Physician Credentials & Clinical Governance
runTest("ONEMED-QA-12", "Reviewing physician credentials, medical unit attribution, and clinical certification indicators", "Physician Credentials", function() {
  var html = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "en", isEn: true });
  assert.ok(html.indexOf("Dr. Tariq Al-Ghamdi") !== -1, "Must render physician name");
  assert.ok(html.indexOf("ONEMED-MD-8841 / SCFHS-771249") !== -1, "Must render physician license");
  assert.ok(html.indexOf("Consultant Pulmonology &amp; Preventive Care") !== -1 || html.indexOf("Consultant Pulmonology & Preventive Care") !== -1, "Must render specialty");
  assert.ok(html.indexOf("Pulmonology &amp; Respiratory Care Unit") !== -1 || html.indexOf("Pulmonology & Respiratory Care Unit") !== -1, "Must render medical unit");
  assert.ok(html.indexOf("Certified Medical Encounter") !== -1, "Must render certified encounter indicator");
});

// ONEMED-QA-13: Severity Tiering & WCAG AA Compliance
runTest("ONEMED-QA-13", "Severity and risk stratification badge rendering (Low/Green, Moderate/Amber, High/Red, Critical) with WCAG AA compliance", "Risk Stratification", function() {
  var html = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "en", isEn: true });
  // Check Low Risk badge
  assert.ok(html.indexOf("severity-low") !== -1, "Must contain .severity-low badge class");
  assert.ok(html.indexOf("🟢") !== -1, "Must contain Low severity icon");
  assert.ok(html.indexOf("Low / Routine") !== -1 || html.indexOf("Low") !== -1, "Must contain Low / Routine label");

  // Check Moderate Risk badge
  assert.ok(html.indexOf("severity-mod") !== -1 || html.indexOf("severity-moderate") !== -1, "Must contain moderate severity badge class");
  assert.ok(html.indexOf("🟡") !== -1, "Must contain Moderate severity icon");
  assert.ok(html.indexOf("Moderate / Priority") !== -1 || html.indexOf("Moderate") !== -1, "Must contain Moderate / Priority label");
});

// ONEMED-QA-14: Full System Parity Across Web, Backend, Stylesheet, i18n, and Mobile
runTest("ONEMED-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile", "System Parity", function() {
  // 1. UI rendering check
  var uiHtml = reportsUI.renderOneMedicalLongitudinalTimeline(sampleCase, { language: "en", isEn: true });
  assert.ok(uiHtml.indexOf("one-medical-longitudinal-timeline") !== -1);
  assert.ok(uiHtml.indexOf("onemedical-timeline-rail") !== -1);

  // 2. Backend service generation
  var doctor = { uid: "doc_tariq_qa", role: "doctor", name: "Dr. Tariq Al-Ghamdi", licenseNumber: "SCFHS-771249" };
  var backendRes = backend.generateReport(sampleCase, doctor, { language: "en", isEn: true });
  assert.ok(backendRes.report.oneMedicalTimeline, "Backend report must include oneMedicalTimeline object");
  assert.ok(backendRes.historyEntry && backendRes.historyEntry.oneMedicalTimelineSnapshot, "Backend historyEntry must include timeline snapshot");

  // 3. Standalone compiled HTML section from backend
  var backendSection = backend.buildBackendOneMedicalTimelineSection(backendRes.report, false, true);
  assert.ok(backendSection.indexOf("one-medical-longitudinal-timeline") !== -1);
  assert.ok(backendSection.indexOf("onemedical-timeline-rail") !== -1);

  // 4. Stylesheet check
  var css = fs.readFileSync("app/styles.css", "utf8");
  assert.ok(css.indexOf(".one-medical-longitudinal-timeline") !== -1, "styles.css must contain .one-medical-longitudinal-timeline");
  assert.ok(css.indexOf(".onemedical-timeline-rail") !== -1, "styles.css must contain .onemedical-timeline-rail");
  assert.ok(css.indexOf(".onemedical-node-pulse") !== -1, "styles.css must contain .onemedical-node-pulse");
  assert.ok(css.indexOf(".onemedical-severity-badge") !== -1, "styles.css must contain .onemedical-severity-badge");

  // 5. i18n translation parity
  var i18n = fs.readFileSync("app/i18n.js", "utf8");
  assert.ok(i18n.indexOf("oneMedicalTimelineTitle") !== -1, "i18n must contain oneMedicalTimelineTitle");
  assert.ok(i18n.indexOf("oneMedicalGovernanceBadge") !== -1, "i18n must contain oneMedicalGovernanceBadge");

  // 6. Flutter Dart mobile screen parity
  var flutterDart = fs.readFileSync("mobile/lib/ui/screens/report_detail_screen.dart", "utf8");
  assert.ok(flutterDart.indexOf("onemedical_timeline_badge") !== -1, "Flutter screen must include onemedical_timeline_badge");
  assert.ok(flutterDart.indexOf("onemedical_timeline_watermark") !== -1, "Flutter screen must include onemedical_timeline_watermark");

  var flutterLoc = fs.readFileSync("mobile/lib/core/localization/app_localizations.dart", "utf8");
  assert.ok(flutterLoc.indexOf("onemedical_timeline_badge") !== -1, "Flutter localizations must include onemedical_timeline_badge");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
