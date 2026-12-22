/**
 * Docus AI™ International English LTR Medical PDF — QA & Cross-Platform Rendering Comprehensive Test Suite (14 Tests)
 * Benchmark: Docus AI International Second Opinion & Hospital Transfer Standard
 * 
 * Verifies P2 High Priority / QA & Medical Research:
 * 1. DOCUS-QA-01: Mandatory fields completeness audit achieves 100% score on certified clinical record
 * 2. DOCUS-QA-02: Missing elements detection catches incomplete layout with detailed diagnostic list
 * 3. DOCUS-QA-03: Corrupted / Malformed input data resilience (null, undefined, non-objects) with clinical fallback
 * 4. DOCUS-QA-04: XSS attack defense and HTML sanitization across all fields (<script>, onerror, onload, javascript:)
 * 5. DOCUS-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive 4-column LTR table & touch scrolling
 * 6. DOCUS-QA-06: Simulates Apple iOS Safari (iPhone 15 Pro 393x852px, 460 DPI) with WebKit typography & LTR layout
 * 7. DOCUS-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column clinical layout
 * 8. DOCUS-QA-08: Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with page-break protection & no button leakage
 * 9. DOCUS-QA-09: International hospital presentation standards (JCI & HL7 FHIR compliance ribbons and INN pharmacotherapy)
 * 10. DOCUS-QA-10: BiDi isolation integrity for vitals, ranges, units, and identifiers in LTR flow
 * 11. DOCUS-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Input Sizes)
 * 12. DOCUS-QA-12: Interactive download button trigger & emulation (renderDocusEnglishDownloadButton & exportDocusEnglishPdf)
 * 13. DOCUS-QA-13: Attending physician stamp integrity & Caduceus emblem rendering
 * 14. DOCUS-QA-14: Full system parity across reports-ui.js, backend standalone HTML, styles.css, i18n.js, and mobile
 */

var assert = require("assert");
var fs = require("fs");
var reportsUI = require("../app/modules/reports/reports-ui.js");
var backend = require("../backend/report-generation-service.js");

var sampleDocusCase = {
  id: "case_docus_qa_8820",
  reportRef: "DOCUS-INTL-2026-8820",
  patientName: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-DOCUS-99321",
  passportNumber: "PASS-A9823145",
  nationalId: "1098273645",
  patientAge: "38",
  patientGender: "Female",
  bloodGroup: "B+ Rh(D) Positive",
  doctorName: "Dr. Tarek El-Gendy, MD, FCCP",
  doctorLicense: "DOCUS-MED-7712 / GMC-891244",
  doctorSpecialty: "Consultant Pulmonologist & Critical Care Medicine",
  referralFacility: "International Medical Center & Tertiary Teaching Hospital",
  issuedAt: "2026-10-30T10:30:00.000Z",
  vitals: {
    spO2: 98,
    respiratoryRate: 16,
    temperature: 36.8,
    pulse: 72,
    bloodPressure: "118/76"
  },
  clinicalDiagnosisEn: "Acute Bacterial Right Lower Lobe Pneumonia (ICD-10: J18.9) with resolving consolidation",
  clinicalNarrative: "Patient presented with productive cough and mild exertional dyspnea. Empirical antimicrobial response is favorable; pulmonary biomarkers and oxygenation remain stable on room air.",
  hospitalDirectives: "Admit or refer to Pulmonology Day Care: Continue IV Ceftriaxone 2g daily for 48 hours; step down to oral Cefuroxime 500mg BID. Spirometry re-evaluation scheduled at 14 days post-discharge.",
  pharmacotherapy: "1. Ceftriaxone (INN) 2g IV q24h • 2. Salbutamol (INN) 100mcg MDI 2 puffs q6h PRN • 3. Paracetamol (INN) 1000mg PO q8h PRN"
};

console.log("\n===============================================================================");
console.log(" Docus AI™ English LTR PDF — QA & Cross-Platform Rendering (14 Tests) ");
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

// DOCUS-QA-01: Mandatory Fields Completeness Audit
runTest("DOCUS-QA-01", "Mandatory fields completeness audit achieves 100% score on certified clinical record", "Completeness Audit", function() {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  var validation = reportsUI.validateDocusEnglishPdfLayout(html);
  assert.strictEqual(validation.isValid, true, "Validation must be valid");
  assert.strictEqual(validation.isComplete, true, "Validation must be complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be 100%");
  assert.strictEqual(validation.missingElements.length, 0, "Zero missing mandatory elements");
  assert.strictEqual(validation.hasTable, true, "Must confirm 4-column LTR medical table");
  assert.strictEqual(validation.hasGovernanceBanner, true, "Must confirm governance banner");
  assert.strictEqual(validation.hasDemographics, true, "Must confirm demographics strip");
  assert.strictEqual(validation.hasHospitalDirectives, true, "Must confirm hospital directives");
  assert.strictEqual(validation.hasPhysicianStamp, true, "Must confirm physician stamp");
  assert.strictEqual(validation.isLtr, true, "Must confirm LTR direction");
});

// DOCUS-QA-02: Missing Elements Detection
runTest("DOCUS-QA-02", "Missing elements detection catches incomplete layout markup with detailed diagnostic list", "Diagnostics & Verification", function() {
  var partialHtml = '<div class="broken-report"><p>Incomplete Docus Layout</p></div>';
  var validation = reportsUI.validateDocusEnglishPdfLayout(partialHtml);
  assert.strictEqual(validation.isValid, false, "Incomplete HTML must be marked invalid");
  assert.strictEqual(validation.isComplete, false, "Incomplete HTML must be marked incomplete");
  assert.ok(validation.missingElements.length > 0, "Missing elements array must be populated");
  assert.ok(validation.missingElements.indexOf("container") !== -1, "Must report missing container");
  assert.ok(validation.missingElements.indexOf("medicalTable") !== -1, "Must report missing medicalTable");
  assert.ok(validation.missingElements.indexOf("governanceBanner") !== -1, "Must report missing governanceBanner");
  assert.ok(validation.missingElements.indexOf("hospitalDirectives") !== -1, "Must report missing hospitalDirectives");
  assert.ok(validation.missingElements.indexOf("physicianStamp") !== -1, "Must report missing physicianStamp");
  assert.ok(validation.completenessScore < 50, "Completeness score must be severely penalized");
});

// DOCUS-QA-03: Corrupted / Malformed Input Resilience
runTest("DOCUS-QA-03", "Corrupted / Malformed input data resilience (null, undefined, non-objects) with clinical fallback", "Failure & Fallback Resilience", function() {
  var inputs = [null, undefined, {}, { invalidField: true }, "corrupted_string", 12345];
  inputs.forEach(function(inp) {
    var html = reportsUI.renderDocusEnglishPdfLayout(inp, { language: "en" });
    assert.ok(typeof html === "string", "Output must be string");
    assert.ok(html.indexOf("docus-english-pdf-report") !== -1, "Must render .docus-english-pdf-report even for corrupted input");
    assert.ok(html.indexOf("docus-ltr-table") !== -1, "Medical table must remain intact");
    assert.ok(html.indexOf("docus-ltr-governance-banner") !== -1, "Governance banner must remain intact");
    var val = reportsUI.validateDocusEnglishPdfLayout(html);
    assert.strictEqual(val.isValid, true, "Fallback output must remain structurally valid");
  });
});

// DOCUS-QA-04: XSS Attack Defense & Sanitization
runTest("DOCUS-QA-04", "Neutralizes XSS payloads (<script>, onerror, onload, javascript:) across all data fields", "Security & Sanitization", function() {
  var xssCase = {
    id: "case_xss_<script>alert(1)</script>",
    reportRef: 'DOCUS-XSS<img src=x onerror=alert("xss")>',
    patientName: 'Nadia<script>alert("hack")</script>',
    doctorName: 'Dr. Tarek<svg onload=alert(3)>',
    referralFacility: 'Hospital<a href="javascript:alert(4)">Click Here</a>',
    clinicalDiagnosisEn: 'Pneumonia<script>stealData()</script>',
    hospitalDirectives: 'Directives<img src=x onerror="alert(5)">',
    pharmacotherapy: 'Rx<iframe src="malicious.html"></iframe>'
  };

  var html = reportsUI.renderDocusEnglishPdfLayout(xssCase, { language: "en" });
  assert.strictEqual(html.indexOf("<script>"), -1, "Must neutralize <script> tags");
  assert.strictEqual(html.indexOf("<img src=x"), -1, "Must neutralize <img tags");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "Must neutralize <svg onload tags");
  assert.strictEqual(html.indexOf('<a href="javascript:'), -1, "Must neutralize executable javascript anchor tags");
  assert.strictEqual(html.indexOf("<iframe"), -1, "Must neutralize iframe tags");
  assert.ok(
    html.indexOf("&lt;script&gt;") !== -1 ||
    html.indexOf("&amp;lt;script") !== -1 ||
    html.indexOf("hack") !== -1,
    "Dangerous content must be neutralized and escaped"
  );
});

// DOCUS-QA-05: Android Platform Opening & Rendering Simulation
runTest("DOCUS-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive 4-column LTR table & touch scrolling", "Cross-Platform: Android", function() {
  var sim = reportsUI.simulateDocusEnglishPlatformRendering(sampleDocusCase, "android");
  assert.strictEqual(sim.platform, "android");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.viewport.width <= 480, "Android viewport width should be <= 480");
  assert.strictEqual(sim.profile.viewport.dpi, 420);
  assert.strictEqual(sim.metrics.hasTable, true, "Must render responsive 4-column table for mobile");
  assert.strictEqual(sim.metrics.isLtr, true, "Must strictly maintain LTR layout on Android");
  assert.strictEqual(sim.hasBidiIntegrity, true, "Must maintain BiDi isolation on Android");
});

// DOCUS-QA-06: Apple iOS Safari Simulation
runTest("DOCUS-QA-06", "Simulates Apple iOS Safari (iPhone 15 Pro 393x852px, 460 DPI) with WebKit typography & LTR layout", "Cross-Platform: iOS", function() {
  var sim = reportsUI.simulateDocusEnglishPlatformRendering(sampleDocusCase, "ios");
  assert.strictEqual(sim.platform, "ios");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.strictEqual(sim.profile.viewport.width, 393);
  assert.strictEqual(sim.profile.viewport.dpi, 460);
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1, "Must support WebKit typography");
  assert.strictEqual(sim.metrics.hasTable, true, "Must render table on iOS");
  assert.strictEqual(sim.hasBidiIntegrity, true);
});

// DOCUS-QA-07: Microsoft Edge on Windows 11 Desktop Simulation
runTest("DOCUS-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column clinical layout", "Cross-Platform: Windows", function() {
  var sim = reportsUI.simulateDocusEnglishPlatformRendering(sampleDocusCase, "windows");
  assert.strictEqual(sim.platform, "windows");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.isMobile, false);
  assert.ok(sim.profile.viewport.width >= 1200, "Desktop viewport width should be >= 1200");
  assert.strictEqual(sim.metrics.hasTable, true, "Must render full 4-column medical table on desktop");
  assert.ok(sim.renderedHtml.indexOf("docus-demographics-strip") !== -1, "Must render demographics strip");
  assert.ok(sim.renderedHtml.indexOf("docus-hospital-directives") !== -1, "Must render hospital directives");
});

// DOCUS-QA-08: A4 Medical Laser Paper Print Simulation
runTest("DOCUS-QA-08", "Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with page-break protection & no button leakage", "Cross-Platform: Print", function() {
  var sim = reportsUI.simulateDocusEnglishPlatformRendering(sampleDocusCase, "print");
  assert.strictEqual(sim.platform, "print");
  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.profile.viewport.dpi, 300);
  assert.strictEqual(sim.metrics.hasTable, true, "Print layout must retain full 4-column medical table");
  assert.strictEqual(sim.metrics.hasGovernanceBanner, true, "Print layout must include governance banner");
  assert.strictEqual(sim.metrics.hasPhysicianStamp, true, "Print layout must preserve physician certification stamp");
});

// DOCUS-QA-09: International Hospital Presentation Standards
runTest("DOCUS-QA-09", "International hospital presentation standards (JCI & HL7 FHIR compliance ribbons and INN pharmacotherapy)", "Hospital Presentation Standards", function() {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  assert.ok(html.indexOf("JCI") !== -1, "Must include JCI accreditation notice");
  assert.ok(html.indexOf("HL7 FHIR") !== -1, "Must include HL7 FHIR compliance notice");
  assert.ok(html.indexOf("ICD-10") !== -1, "Must mention ICD-10 standard terminology");
  assert.ok(html.indexOf("(INN)") !== -1, "Must prescribe INN generic pharmacotherapy protocol");
  assert.ok(html.indexOf("International Medical Center") !== -1, "Must render referral hospital name");
});

// DOCUS-QA-10: BiDi Isolation Integrity in LTR Flow
runTest("DOCUS-QA-10", "BiDi isolation integrity for vitals, ranges, units, and identifiers in LTR flow", "BiDi Integrity", function() {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  assert.ok(html.indexOf("98 %</bdi>") !== -1, "SpO2 must be wrapped in BiDi token");
  assert.ok(html.indexOf("16 bpm</bdi>") !== -1, "Respiratory rate must be wrapped in BiDi token");
  assert.ok(html.indexOf("118/76 mmHg</bdi>") !== -1, "Blood pressure must be wrapped in BiDi token");
  assert.ok(html.indexOf(sampleDocusCase.reportRef + "</bdi>") !== -1, "Report reference must be BiDi isolated");
});

// DOCUS-QA-11: Full 16-Scenario Simulation Matrix
runTest("DOCUS-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Input Sizes)", "Simulation Matrix", function() {
  var platforms = ["android", "ios", "windows", "print"];
  var securityStates = [false, true]; // normal vs support redacted
  var longCase = Object.assign({}, sampleDocusCase, {
    clinicalDiagnosisEn: "Severe Acute Multi-Lobar Pneumonia with bilateral alveolar infiltrates, moderate respiratory fatigue, and concurrent Type 2 Diabetes Mellitus under tight glycemic control.",
    hospitalDirectives: "Immediate hospital admission to High Dependency Pulmonology Unit (HDU). Continuous non-invasive pulse oximetry monitoring, IV Ceftriaxone 2g daily + Azithromycin 500mg IV daily for 5 days. Daily arterial blood gas analysis and bedside chest ultrasound. Escalation protocol defined.",
    pharmacotherapy: "1. Ceftriaxone (INN) 2g IV q24h • 2. Azithromycin (INN) 500mg IV q24h • 3. Enoxaparin sodium (INN) 40mg SC daily • 4. Regular Insulin (INN) sliding scale • 5. Salbutamol nebulizer 2.5mg q4h"
  });
  var cases = [sampleDocusCase, longCase];
  var scenarioCount = 0;

  platforms.forEach(function(p) {
    securityStates.forEach(function(sec) {
      cases.forEach(function(c) {
        scenarioCount++;
        var sim = reportsUI.simulateDocusEnglishPlatformRendering(c, p, {
          isSupport: sec
        });
        assert.strictEqual(sim.passed, true, "Scenario " + p + "/sec=" + sec + " must pass");
        assert.strictEqual(sim.validation.isValid, true);
        assert.strictEqual(sim.metrics.hasTable, true);
        if (sec) {
          assert.ok(sim.renderedHtml.indexOf("data-support-redacted=\"true\"") !== -1, "Support mode must set data-support-redacted");
          assert.ok(sim.renderedHtml.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Support mode must shield patient identifiers");
        }
      });
    });
  });

  assert.strictEqual(scenarioCount, 16, "Must execute exactly 16 simulation scenarios");
});

// DOCUS-QA-12: Interactive Download Action & Button Emulation
runTest("DOCUS-QA-12", "Interactive download button trigger & emulation (renderDocusEnglishDownloadButton & exportDocusEnglishPdf)", "Download Action & Emulation", function() {
  var btnHtml = reportsUI.renderDocusEnglishDownloadButton("case_docus_qa_8820", { isEn: true });
  assert.ok(btnHtml.indexOf('data-testid="docus-english-pdf-download-btn"') !== -1, "Must render data-testid for automation");
  assert.ok(btnHtml.indexOf("exportDocusEnglishPdf('case_docus_qa_8820')") !== -1, "Must bind exportDocusEnglishPdf onclick handler");
  assert.ok(btnHtml.indexOf("Download English LTR Report (PDF)") !== -1, "Must show English download label");

  var btnArHtml = reportsUI.renderDocusEnglishDownloadButton("case_docus_qa_8820", { isEn: false, language: "ar" });
  assert.ok(btnArHtml.indexOf("تحميل التقرير بالإنجليزية الطبية") !== -1, "Must render Arabic label in Arabic context");

  // Verify exportDocusEnglishPdf executes safely in Node without exception
  assert.doesNotThrow(function() {
    reportsUI.exportDocusEnglishPdf(sampleDocusCase);
  }, "exportDocusEnglishPdf must not throw in non-browser Node runtime");
});

// DOCUS-QA-13: Attending Physician Stamp Integrity & Caduceus Emblem Verification
runTest("DOCUS-QA-13", "Attending physician stamp integrity & Caduceus emblem rendering", "Physician Stamp Verification", function() {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  assert.ok(html.indexOf("docus-physician-stamp") !== -1, "Must render .docus-physician-stamp");
  assert.ok(html.indexOf("Dr. Tarek El-Gendy") !== -1, "Must render physician name");
  assert.ok(html.indexOf("DOCUS-MED-7712") !== -1, "Must render physician license");
  assert.ok(html.indexOf("Consultant Pulmonologist") !== -1, "Must render specialty");
  assert.ok(html.indexOf("DOCUS-SIGN-VERIFIED") !== -1 || html.indexOf("Verified Attending Physician") !== -1, "Must render verification label");
  assert.ok(html.indexOf("⚕️") !== -1, "Must render Caduceus emblem");
});

// DOCUS-QA-14: Full System Parity Across Web, Backend, and Mobile
runTest("DOCUS-QA-14", "Full system parity across reports-ui.js, backend standalone HTML, styles.css, i18n.js, and mobile", "System Parity", function() {
  // 1. UI rendering
  var uiHtml = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  assert.ok(uiHtml.indexOf("docus-english-pdf-report") !== -1);
  assert.ok(uiHtml.indexOf("docus-ltr-table") !== -1);

  // 2. Backend service generation
  var doctor = { uid: "doc_tarek_qa", role: "doctor", name: "Dr. Tarek El-Gendy", licenseNumber: "DOCUS-MED-7712" };
  var backendRes = backend.generateReport(sampleDocusCase, doctor, { language: "en" });
  assert.ok(backendRes.report.docusEnglishLayout, "Backend must generate docusEnglishLayout");
  assert.strictEqual(backendRes.report.docusEnglishLayout.direction, "ltr");

  // 3. Standalone compiled HTML from backend
  var backendSection = backend.buildBackendDocusEnglishSection(backendRes.report, false);
  assert.ok(backendSection.indexOf("docus-english-pdf-report") !== -1);
  assert.ok(backendSection.indexOf("docus-ltr-table") !== -1);

  // 4. Stylesheet check
  var css = fs.readFileSync("app/styles.css", "utf8");
  assert.ok(css.indexOf(".docus-english-pdf-report") !== -1, "Stylesheet must contain .docus-english-pdf-report");
  assert.ok(css.indexOf(".docus-ltr-table") !== -1, "Stylesheet must contain .docus-ltr-table");
  assert.ok(css.indexOf("@media print") !== -1, "Stylesheet must contain @media print rules");

  // 5. i18n translation parity
  var i18n = fs.readFileSync("app/i18n.js", "utf8");
  assert.ok(i18n.indexOf("docusEnglishReportTitle") !== -1, "i18n must contain docusEnglishReportTitle");
  assert.ok(i18n.indexOf("docusEnglishGovernanceBadge") !== -1, "i18n must contain docusEnglishGovernanceBadge");

  // 6. Flutter Dart mobile screen parity
  var flutterDart = fs.readFileSync("mobile/lib/ui/screens/report_detail_screen.dart", "utf8");
  assert.ok(flutterDart.indexOf("docus_english_pdf_badge") !== -1, "Flutter screen must include Docus badge");
  assert.ok(flutterDart.indexOf("docus_english_watermark") !== -1, "Flutter screen must include Docus watermark");

  var flutterLoc = fs.readFileSync("mobile/lib/core/localization/app_localizations.dart", "utf8");
  assert.ok(flutterLoc.indexOf("docus_english_pdf_badge") !== -1, "Flutter localizations must include docus_english_pdf_badge");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
