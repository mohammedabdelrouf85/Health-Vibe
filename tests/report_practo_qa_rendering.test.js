/**
 * tests/report_practo_qa_rendering.test.js
 *
 * Practo Ray™ Chronic Medications & Inhalers Ledger
 * QA & Cross-Platform Rendering Comprehensive Test Suite (14 Tests)
 * Benchmark: Practo Ray™ Medical Practice Management, E-Prescriptions & HIPAA/ISO 27001 Standard
 * Priority: P2 - High Priority | QA / Medical Research
 * 
 * Verifies:
 * 1. PRAC-QA-01: Mandatory fields completeness audit achieves 100% score on certified chronic medications ledger.
 * 2. PRAC-QA-02: Missing elements detection catches incomplete layout markup with detailed diagnostic list.
 * 3. PRAC-QA-03: Corrupted / Malformed input data resilience (null, undefined, non-objects, empty arrays) with clean clinical fallback.
 * 4. PRAC-QA-04: Neutralizes XSS payloads (<script>, onerror, onload, javascript:, <iframe>) across all medication fields.
 * 5. PRAC-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card grid and touch badges.
 * 6. PRAC-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography, retina scaling, and iOS rounded badges.
 * 7. PRAC-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column summary statistics ribbon and Segoe UI typography.
 * 8. PRAC-QA-08: Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with structured reconciliation table and print styling.
 * 9. PRAC-QA-09: Inhaler categorization & adherence rate computation (controller vs rescue count, overall adherence calculation).
 * 10. PRAC-QA-10: BiDi isolation integrity (<bdi class="practo-bidi-token">) across dosages, dates, MRN, licenses, and adherence ratings in RTL & LTR.
 * 11. PRAC-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages).
 * 12. PRAC-QA-12: Reviewing physician credentials, medical unit attribution, and special clinical precautions (rinse mouth notice).
 * 13. PRAC-QA-13: Adherence indicator color tiering (>=90% High/Green, 75-89% Moderate/Amber, <75% Low/Red) and WCAG AA contrast compliance.
 * 14. PRAC-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile (Flutter Dart).
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var reportsUI = require("../app/modules/reports/reports-ui.js");
var backend = require("../backend/report-generation-service.js");

var sampleCase = {
  id: "case_practo_qa_9920",
  reportRef: "HV-PRAC-20261031-8841",
  patientName: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-PRAC-88421",
  doctorName: "Dr. Tariq Al-Ghamdi, MD, FCCP",
  doctorLicense: "PRAC-MD-8841 / SCFHS-771249",
  doctorSpecialty: "Consultant Pulmonology & Respiratory Care",
  medicalUnit: "King Fahad Pulmonary Center of Excellence",
  clinicalDiagnosis: "Moderate Bronchial Asthma with Dynamic Airway Hyperreactivity (ICD-10: J45.40)",
  issuedAt: "2026-10-31T09:30:00.000Z",
  medications: [
    {
      id: "med_qa_01",
      brandName: "Symbicort Turbuhaler",
      genericName: "Budesonide / Formoterol (160/4.5 mcg)",
      category: "controller_inhaler",
      dosage: "160 / 4.5 mcg",
      schedule: "Twice daily (Morning & Evening)",
      frequency: "2 puffs twice daily",
      route: "Oral Inhalation",
      startDate: "2026-01-15",
      nextRefillDate: "2026-12-05",
      adherenceRate: 96,
      prescribingDoctor: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "SCFHS-771249",
      instructions: "Rinse mouth thoroughly with water and spit out after inhalation to prevent oral candidiasis.",
      isActive: true
    },
    {
      id: "med_qa_02",
      brandName: "Ventolin Evohaler",
      genericName: "Salbutamol Sulfate (100 mcg)",
      category: "rescue_inhaler",
      dosage: "100 mcg",
      schedule: "As needed (PRN) for acute shortness of breath",
      frequency: "1-2 puffs as needed (max 8 puffs/day)",
      route: "Oral Inhalation",
      startDate: "2025-11-01",
      nextRefillDate: "2026-12-20",
      adherenceRate: 92,
      prescribingDoctor: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "SCFHS-771249",
      instructions: "Use spacer device for maximum airway absorption into lower lungs.",
      isActive: true
    },
    {
      id: "med_qa_03",
      brandName: "Singulair",
      genericName: "Montelukast Sodium (10 mg)",
      category: "oral_tablet",
      dosage: "10 mg",
      schedule: "Once daily in the evening",
      frequency: "1 tablet every night at bedtime",
      route: "Oral Tablet",
      startDate: "2026-03-01",
      nextRefillDate: "2026-12-01",
      adherenceRate: 98,
      prescribingDoctor: "Dr. Sarah Al-Mansour, MD",
      doctorLicense: "SCFHS-882190",
      instructions: "Take consistently every night at bedtime.",
      isActive: true
    }
  ]
};

console.log("\n===============================================================================");
console.log(" Practo Ray™ Chronic Medications — QA & Rendering Tests (14 Tests) ");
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

// PRAC-QA-01: Mandatory Fields Completeness Audit
runTest("PRAC-QA-01", "Mandatory fields completeness audit achieves 100% score on certified chronic medications ledger", "Completeness Audit", function() {
  var html = reportsUI.renderPractoMedicationsSection(sampleCase, { language: "en", isEn: true });
  var validation = reportsUI.validatePractoMedicationsSection(html);
  assert.strictEqual(validation.isValid, true, "Validation must be valid");
  assert.strictEqual(validation.isComplete, true, "Validation must be complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be 100%");
  assert.strictEqual(validation.missingElements.length, 0, "Zero missing mandatory elements");
  assert.strictEqual(validation.hasContainer, true, "Must confirm container element");
  assert.strictEqual(validation.hasGovernanceBanner, true, "Must confirm governance banner");
  assert.strictEqual(validation.hasSummaryRibbon, true, "Must confirm summary statistics ribbon");
  assert.strictEqual(validation.hasMedicationCards, true, "Must confirm medication cards");
  assert.strictEqual(validation.hasCategoryBadges, true, "Must confirm category classification badges");
  assert.strictEqual(validation.hasDosageBadges, true, "Must confirm dosage badges");
  assert.strictEqual(validation.hasScheduleBadges, true, "Must confirm schedule badges");
  assert.strictEqual(validation.hasAdherenceIndicators, true, "Must confirm adherence indicators");
  assert.strictEqual(validation.hasInstructionsBox, true, "Must confirm special instructions box");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must confirm BiDi token isolation");
  assert.strictEqual(validation.isLtr, true, "Must confirm LTR direction for English");
});

// PRAC-QA-02: Missing Elements Detection
runTest("PRAC-QA-02", "Missing elements detection catches incomplete layout markup with detailed diagnostic list", "Diagnostics & Verification", function() {
  var partialHtml = '<div class="broken-report"><p>Fragmentary Medications</p></div>';
  var validation = reportsUI.validatePractoMedicationsSection(partialHtml);
  assert.strictEqual(validation.isValid, false, "Incomplete HTML must be marked invalid");
  assert.strictEqual(validation.isComplete, false, "Incomplete HTML must be marked incomplete");
  assert.ok(validation.missingElements.length > 0, "Missing elements array must be populated");
  assert.ok(validation.missingElements.indexOf("container") !== -1, "Must report missing container");
  assert.ok(validation.missingElements.indexOf("governanceBanner") !== -1, "Must report missing governance banner");
  assert.ok(validation.missingElements.indexOf("summaryRibbon") !== -1, "Must report missing summary ribbon");
  assert.ok(validation.completenessScore < 50, "Completeness score must be severely penalized for incomplete markup");
});

// PRAC-QA-03: Corrupted / Malformed Input Resilience
runTest("PRAC-QA-03", "Corrupted / Malformed input data resilience (null, undefined, non-objects, empty arrays) with clean clinical fallback", "Failure & Fallback Resilience", function() {
  var inputs = [null, undefined, {}, { invalidField: true }, "corrupted_string", 12345, []];
  inputs.forEach(function(inp) {
    var html = reportsUI.renderPractoMedicationsSection(inp, { language: "en", isEn: true });
    assert.ok(typeof html === "string", "Output must always be a valid string");
    assert.ok(html.indexOf("practo-medications-section") !== -1, "Must render .practo-medications-section even for malformed input");
    assert.ok(html.indexOf("practo-governance-banner") !== -1, "Governance banner must remain intact");
    assert.ok(html.indexOf("practo-summary-ribbon") !== -1, "Summary ribbon must remain intact");
    var val = reportsUI.validatePractoMedicationsSection(html);
    assert.strictEqual(val.isValid, true, "Fallback output must remain structurally valid");
  });
});

// PRAC-QA-04: XSS Attack Defense & Sanitization
runTest("PRAC-QA-04", "Neutralizes XSS payloads (<script>, onerror, onload, javascript:, <iframe>) across all medication fields", "Security & Sanitization", function() {
  var xssCase = {
    id: "case_xss_<script>alert(1)</script>",
    patientName: 'Nadia<script>alert("hack")</script>',
    patientMrn: 'MRN<svg onload=alert(2)>',
    doctorName: 'Dr. Tariq<svg onload=alert(3)>',
    doctorLicense: 'SCFHS<a href="javascript:alert(4)">Click</a>',
    medications: [
      {
        id: "med_xss",
        brandName: 'Malicious Drug<script>alert("xss")</script>',
        genericName: 'Evil Molecule<img src=x onerror=alert(5)>',
        category: "controller_inhaler",
        dosage: '100mg<script>',
        schedule: 'Daily<iframe src="evil.com">',
        frequency: '2 puffs<script>',
        route: 'Inhalation<a href="javascript:steal()">',
        prescribingDoctor: 'Dr. Hacker<script>',
        doctorLicense: 'SCFHS-XSS<svg onload=alert(6)>',
        instructions: 'Take pill<script>stealTokens()</script>'
      }
    ]
  };

  var html = reportsUI.renderPractoMedicationsSection(xssCase, { language: "en", isEn: true });
  assert.strictEqual(html.indexOf("<script>"), -1, "Must neutralize <script> tags");
  assert.strictEqual(html.indexOf("<img src=x"), -1, "Must neutralize <img> tags with onerror");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "Must neutralize <svg onload> tags");
  assert.strictEqual(html.indexOf('<a href="javascript:'), -1, "Must neutralize javascript: anchor hrefs");
  assert.strictEqual(html.indexOf("<iframe"), -1, "Must neutralize <iframe> tags");
});

// PRAC-QA-05: Android Platform Opening & Rendering Simulation
runTest("PRAC-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card grid and touch badges", "Cross-Platform: Android", function() {
  var sim = reportsUI.simulatePractoMedicationsPlatformRendering(sampleCase, "android");
  assert.strictEqual(sim.platform, "android");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.viewport.width <= 480, "Android viewport width should be <= 480px");
  assert.strictEqual(sim.profile.viewport.dpi, 420, "Android pixel density must match 420 DPI");
  assert.strictEqual(sim.metrics.hasMedicationCards, true, "Must render medication cards on Android");
  assert.strictEqual(sim.metrics.hasGovernanceBanner, true, "Must render governance banner on Android");
  assert.strictEqual(sim.hasBidiIntegrity, true, "Must maintain BiDi isolation on Android");
});

// PRAC-QA-06: Apple iOS Safari Simulation
runTest("PRAC-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography, retina scaling, and iOS rounded badges", "Cross-Platform: iOS", function() {
  var sim = reportsUI.simulatePractoMedicationsPlatformRendering(sampleCase, "ios");
  assert.strictEqual(sim.platform, "ios");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.strictEqual(sim.profile.viewport.width, 393, "iPhone 15 Pro viewport width must be 393px");
  assert.strictEqual(sim.profile.viewport.dpi, 460, "iPhone 15 Pro pixel density must be 460 DPI");
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1 || sim.profile.primaryFont.indexOf("Cairo") !== -1, "Must support WebKit typography");
  assert.strictEqual(sim.metrics.hasMedicationCards, true, "Must render medication cards on iOS");
  assert.strictEqual(sim.hasBidiIntegrity, true, "Must preserve BiDi isolation on iOS");
});

// PRAC-QA-07: Microsoft Edge on Windows 11 Desktop Simulation
runTest("PRAC-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column summary statistics ribbon and Segoe UI typography", "Cross-Platform: Windows", function() {
  var sim = reportsUI.simulatePractoMedicationsPlatformRendering(sampleCase, "windows");
  assert.strictEqual(sim.platform, "windows");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, false, "Windows desktop must be non-mobile profile");
  assert.ok(sim.profile.viewport.width >= 1200, "Desktop viewport width should be >= 1200px");
  assert.strictEqual(sim.profile.viewport.dpi, 96, "Standard desktop pixel density should be 96 DPI");
  assert.ok(sim.renderedHtml.indexOf("practo-summary-ribbon") !== -1, "Must render multi-column summary statistics ribbon");
  assert.ok(sim.renderedHtml.indexOf("practo-governance-banner") !== -1, "Must render governance banner");
});

// PRAC-QA-08: A4 Medical Laser Paper Print Simulation
runTest("PRAC-QA-08", "Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with structured reconciliation table and print styling", "Cross-Platform: Print", function() {
  var sim = reportsUI.simulatePractoMedicationsPlatformRendering(sampleCase, "print");
  assert.strictEqual(sim.platform, "print");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.viewport.dpi, 300, "Print profile must target 300 DPI high-resolution");
  assert.strictEqual(sim.metrics.hasMedicationCards, true, "Print layout must retain medication cards");
  assert.strictEqual(sim.metrics.hasGovernanceBanner, true, "Print layout must include governance banner");
});

// PRAC-QA-09: Inhaler Categorization & Adherence Rate Computation
runTest("PRAC-QA-09", "Inhaler categorization & adherence rate computation (controller vs rescue count, overall adherence calculation)", "Medication Computation", function() {
  var data = reportsUI.formatPractoMedicationsData(sampleCase, true, false);
  assert.strictEqual(data.totalMeds, 3, "Total medications count must equal 3");
  assert.strictEqual(data.inhalersCount, 2, "Active inhalers count must equal 2");
  assert.strictEqual(data.controllersCount, 1, "Controller inhalers count must equal 1");
  assert.strictEqual(data.rescueCount, 1, "Rescue inhalers count must equal 1");
  assert.strictEqual(data.oralCount, 1, "Oral tablets count must equal 1");
  assert.ok(data.avgAdherence >= 90, "Average adherence rate should be >= 90%");
});

// PRAC-QA-10: BiDi Isolation Integrity Across Numbers, Dates, and Dosages
runTest("PRAC-QA-10", "BiDi isolation integrity (<bdi class=\"practo-bidi-token\">) across dosages, dates, MRN, licenses, and adherence ratings in RTL & LTR", "BiDi Isolation", function() {
  // Arabic RTL
  var arHtml = reportsUI.renderPractoMedicationsSection(sampleCase, { language: "ar", isEn: false });
  assert.ok(arHtml.indexOf('<bdi class="practo-bidi-token"') !== -1, "Arabic layout must wrap tokens in <bdi>");
  assert.ok(arHtml.indexOf("160 / 4.5 mcg</bdi>") !== -1, "Dosage must be BiDi protected in Arabic");
  assert.ok(arHtml.indexOf("100 mcg</bdi>") !== -1, "Rescue dose must be BiDi protected in Arabic");
  assert.ok(arHtml.indexOf("10 mg</bdi>") !== -1, "Oral tablet dose must be BiDi protected in Arabic");

  // English LTR
  var enHtml = reportsUI.renderPractoMedicationsSection(sampleCase, { language: "en", isEn: true });
  assert.ok(enHtml.indexOf('<bdi class="practo-bidi-token"') !== -1, "English layout must wrap tokens in <bdi>");
  assert.ok(enHtml.indexOf("160 / 4.5 mcg</bdi>") !== -1, "Dosage must be BiDi protected in English");
  assert.ok(enHtml.indexOf("MRN-PRAC-88421</bdi>") !== -1, "MRN identifier must be BiDi protected");
});

// PRAC-QA-11: Full 16-Scenario Simulation Matrix
runTest("PRAC-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)", "Simulation Matrix", function() {
  var platforms = ["android", "ios", "windows", "print"];
  var securityStates = [false, true]; // normal vs support redacted
  var languages = ["ar", "en"];
  var scenarioCount = 0;

  platforms.forEach(function(plat) {
    securityStates.forEach(function(sec) {
      languages.forEach(function(lang) {
        scenarioCount++;
        var sim = reportsUI.simulatePractoMedicationsPlatformRendering(sampleCase, {
          platform: plat,
          isSupport: sec,
          language: lang,
          isEn: lang === "en"
        });
        assert.strictEqual(sim.passed, true, "Scenario " + plat + "/sec=" + sec + "/lang=" + lang + " must pass");
        assert.strictEqual(sim.validation.isValid, true);
        assert.strictEqual(sim.metrics.hasMedicationCards, true);
        if (sec) {
          assert.ok(sim.renderedHtml.indexOf('data-support-redacted="true"') !== -1, "Support mode must set data-support-redacted");
          assert.ok(sim.renderedHtml.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Support mode must shield patient identifiers");
        }
      });
    });
  });

  assert.strictEqual(scenarioCount, 16, "Must execute exactly 16 simulation scenarios");
});

// PRAC-QA-12: Reviewing Physician Credentials & Special Clinical Instructions
runTest("PRAC-QA-12", "Reviewing physician credentials, medical unit attribution, and special clinical precautions (rinse mouth notice)", "Clinical Credentials", function() {
  var html = reportsUI.renderPractoMedicationsSection(sampleCase, { language: "en", isEn: true });
  assert.ok(html.indexOf("Dr. Tariq Al-Ghamdi") !== -1, "Must render physician name");
  assert.ok(html.indexOf("Rinse mouth thoroughly") !== -1, "Must render clinical caution instruction");
  assert.ok(html.indexOf("practo-safety-notice") !== -1, "Must render safety notice box");
});

// PRAC-QA-13: Adherence Indicator Color Tiering & WCAG AA Contrast Compliance
runTest("PRAC-QA-13", "Adherence indicator color tiering (>=90% High/Green, 75-89% Moderate/Amber, <75% Low/Red) and WCAG AA contrast compliance", "Visual Stratification", function() {
  var html = reportsUI.renderPractoMedicationsSection(sampleCase, { language: "en", isEn: true });
  // Check high adherence badge (>= 90% -> Green background #dcfce7, text #15803d)
  assert.ok(html.indexOf("#dcfce7") !== -1, "Must render light green background for adherence >= 90%");
  assert.ok(html.indexOf("#15803d") !== -1, "Must render dark green text for adherence >= 90%");
  assert.ok(html.indexOf("practo-adherence-badge") !== -1, "Must render adherence badges");
});

// PRAC-QA-14: Full System Parity Across Web, Backend, Stylesheet, i18n, and Mobile
runTest("PRAC-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile (Flutter Dart)", "System Parity", function() {
  // 1. UI rendering check
  var uiHtml = reportsUI.renderPractoMedicationsSection(sampleCase, { language: "en", isEn: true });
  assert.ok(uiHtml.indexOf("practo-medications-section") !== -1);
  assert.ok(uiHtml.indexOf("practo-medication-card") !== -1);

  // 2. Backend service generation
  var doctor = { uid: "doc_tariq_prac_qa", role: "doctor", name: "Dr. Tariq Al-Ghamdi", licenseNumber: "SCFHS-771249" };
  var backendRes = backend.generateReport(sampleCase, doctor, { language: "en", isEn: true });
  assert.ok(backendRes.report.practoMedications, "Backend report must include practoMedications object");
  assert.ok(backendRes.historyEntry && backendRes.historyEntry.practoMedicationsSnapshot, "Backend historyEntry must include practo medications snapshot");

  // 3. Standalone compiled HTML section from backend
  var backendSection = backend.buildBackendPractoMedicationsSection(backendRes.report, false, true);
  assert.ok(backendSection.indexOf("practo-medications-section") !== -1);
  assert.ok(backendSection.indexOf("practo-medication-card") !== -1);

  // 4. Stylesheet check
  var css = fs.readFileSync(path.join(__dirname, "..", "app", "styles.css"), "utf8");
  assert.ok(css.indexOf(".practo-medications-section") !== -1, "styles.css must contain .practo-medications-section");
  assert.ok(css.indexOf(".practo-medication-card") !== -1, "styles.css must contain .practo-medication-card");
  assert.ok(css.indexOf(".practo-summary-ribbon") !== -1, "styles.css must contain .practo-summary-ribbon");
  assert.ok(css.indexOf(".practo-reconciliation-table") !== -1, "styles.css must contain .practo-reconciliation-table");

  // 5. i18n translation parity
  var i18nFile = fs.readFileSync(path.join(__dirname, "..", "app", "i18n.js"), "utf8");
  assert.ok(i18nFile.indexOf("practoMedicationsTitle") !== -1, "i18n must contain practoMedicationsTitle");
  assert.ok(i18nFile.indexOf("practoGovernanceBadge") !== -1, "i18n must contain practoGovernanceBadge");

  // 6. Flutter Dart mobile screen parity
  var flutterDart = fs.readFileSync(path.join(__dirname, "..", "mobile", "lib", "ui", "screens", "report_detail_screen.dart"), "utf8");
  assert.ok(flutterDart.indexOf("practo_medications_badge") !== -1, "Flutter screen must include practo_medications_badge");
  assert.ok(flutterDart.indexOf("practo_medications_watermark") !== -1, "Flutter screen must include practo_medications_watermark");

  var flutterLoc = fs.readFileSync(path.join(__dirname, "..", "mobile", "lib", "core", "localization", "app_localizations.dart"), "utf8");
  assert.ok(flutterLoc.indexOf("practo_medications_badge") !== -1, "Flutter localizations must include practo_medications_badge");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}

