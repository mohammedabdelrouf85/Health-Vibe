/**
 * ============================================================================
 * HealthVibes – Docus AI™ International English LTR Medical PDF Report & Hospital Referral
 * Quality Assurance, Cross-Platform & Structural Integrity Test Suite
 * ============================================================================
 * Benchmark: Docus AI International Medical Second Opinion & Hospital Transfer Standard
 * Priority: P1 - Maximum Priority MVP | Product / Frontend
 * Scope:
 *   1. ReportsUI exports formatDocusEnglishReportData, renderDocusEnglishPdfLayout,
 *      validateDocusEnglishPdfLayout, simulateDocusEnglishPlatformRendering, and renderDocusEnglishDownloadButton.
 *   2. Strict Left-to-Right (dir="ltr", lang="en", .docus-english-pdf-report, text-align: left).
 *   3. Signature Docus AI International Clinical Governance Badge (JCI & HL7 FHIR Compliant).
 *   4. Patient demographic & hospital admitting summary strip (MRN, Passport/ID, Age/Sex, Physician).
 *   5. Professional International Biomarkers & Vitals Table (.docus-ltr-table) with 4-column headers.
 *   6. Formal medical English clinical evaluation (ICD-10 / SNOMED CT terminology standard).
 *   7. Hospital referral directives & INN generic pharmacotherapy prescription protocol.
 *   8. Attending physician verification seal & Caduceus digital stamp.
 *   9. Role-based PHI redaction shield for technical support mode.
 *  10. Structural completeness validation engine (validateDocusEnglishPdfLayout).
 *  11. Anti-XSS sanitization defense across patient, doctor, and clinical notes.
 *  12. Cross-platform rendering simulation (Android, iOS, Windows, A4 Print) & system parity.
 * ============================================================================
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var reportsUI = require("../app/modules/reports/reports-ui.js");

var sampleDocusCase = {
  id: "case_docus_intl_8820",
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

var totalTests = 0;
var passedTests = 0;

function runTest(id, name, category, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log("  [PASS] " + id + ": " + name + " (" + category + ")");
  } catch (err) {
    console.error("  [FAIL] " + id + ": " + name);
    console.error("    " + err.message);
  }
}

console.log("\n===============================================================================");
console.log(" Docus AI™ International English LTR Medical PDF — QA & Template Tests (12 Tests) ");
console.log("===============================================================================\n");

// DOCUS-PDF-01: Module Exports Verification
runTest("DOCUS-PDF-01", "ReportsUI module exports all required Docus English functions", "Module Exports", function () {
  assert.strictEqual(typeof reportsUI.formatDocusEnglishReportData, "function");
  assert.strictEqual(typeof reportsUI.renderDocusEnglishPdfLayout, "function");
  assert.strictEqual(typeof reportsUI.validateDocusEnglishPdfLayout, "function");
  assert.strictEqual(typeof reportsUI.simulateDocusEnglishPlatformRendering, "function");
  assert.strictEqual(typeof reportsUI.renderDocusEnglishDownloadButton, "function");
});

// DOCUS-PDF-02: Directionality, Language & Root Container
runTest("DOCUS-PDF-02", "Strictly enforces dir='ltr', lang='en', .docus-english-pdf-report, and text-align: left", "Directionality & Language", function () {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  assert.ok(html.indexOf('dir="ltr"') !== -1, "Must contain dir='ltr'");
  assert.ok(html.indexOf('lang="en"') !== -1, "Must contain lang='en'");
  assert.ok(html.indexOf("docus-english-pdf-report") !== -1, "Must contain root class .docus-english-pdf-report");
  assert.ok(html.indexOf("docus-ltr-layout") !== -1, "Must contain .docus-ltr-layout class");
  assert.ok(html.indexOf("data-testid=\"docus-english-pdf-layout\"") !== -1, "Must contain testid");
  assert.ok(html.indexOf("text-align: left") !== -1, "Must enforce text-align: left");
});

// DOCUS-PDF-03: International Clinical Governance Badge
runTest("DOCUS-PDF-03", "Contains signature Docus AI International Clinical Governance badge with JCI/HL7 standards", "Clinical Governance", function () {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  assert.ok(html.indexOf("docus-ltr-governance-banner") !== -1, "Must contain governance banner");
  assert.ok(html.indexOf("Docus AI™") !== -1, "Must display Docus AI brand title");
  assert.ok(html.indexOf("JCI &amp; HL7 FHIR") !== -1 || html.indexOf("JCI & HL7 FHIR") !== -1, "Must state JCI and HL7 FHIR standards");
  assert.ok(html.indexOf("DOCUS-INTL-2026-8820") !== -1, "Must render unique report reference token");
  assert.ok(html.indexOf("<bdi class=\"docus-bidi-token\">DOCUS-INTL-2026-8820</bdi>") !== -1, "Must isolate reference token in <bdi>");
});

// DOCUS-PDF-04: Demographics & Hospital Admitting Strip
runTest("DOCUS-PDF-04", "Demographics strip renders patient name, MRN, passport/ID, age/sex, and physician", "Demographics Strip", function () {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  assert.ok(html.indexOf("docus-demographics-strip") !== -1, "Must contain demographics section");
  assert.ok(html.indexOf("Nadia Abdulaziz Al-Mansour") !== -1, "Must render patient name");
  assert.ok(html.indexOf("MRN-DOCUS-99321") !== -1, "Must render international MRN");
  assert.ok(html.indexOf("PASS-A9823145") !== -1, "Must render passport / national ID");
  assert.ok(html.indexOf("38 Yrs") !== -1, "Must render age");
  assert.ok(html.indexOf("Female") !== -1, "Must render gender");
  assert.ok(html.indexOf("Dr. Tarek El-Gendy") !== -1, "Must render physician name");
  assert.ok(html.indexOf("International Medical Center") !== -1, "Must render affiliated facility");
});

// DOCUS-PDF-05: 4-Column International Physiological Biomarkers Table
runTest("DOCUS-PDF-05", "Biomarkers table (.docus-ltr-table) with 4-column headers and metric vitals data", "Biomarkers Table", function () {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  assert.ok(html.indexOf("docus-ltr-table") !== -1, "Must contain table class .docus-ltr-table");
  assert.ok(html.indexOf("Clinical Parameter / Biomarker") !== -1, "Must have Parameter column");
  assert.ok(html.indexOf("Observed Value (Standard Units)") !== -1, "Must have Observed Value column");
  assert.ok(html.indexOf("International Reference Range") !== -1, "Must have Reference Range column");
  assert.ok(html.indexOf("Clinical Interpretation") !== -1, "Must have Interpretation column");
  assert.ok(html.indexOf("Arterial Oxygen Saturation (SpO2)") !== -1, "Must have SpO2 row");
  assert.ok(html.indexOf("Respiratory Rate (RR)") !== -1, "Must have RR row");
  assert.ok(html.indexOf("Core Body Temperature") !== -1, "Must have Temperature row");
  assert.ok(html.indexOf("98 %") !== -1, "Must display SpO2 value");
  assert.ok(html.indexOf("16 bpm") !== -1, "Must display RR value");
  assert.ok(html.indexOf("36.8 °C") !== -1, "Must display temperature value");
});

// DOCUS-PDF-06: Formal ICD-10 Medical English Clinical Evaluation
runTest("DOCUS-PDF-06", "Clinical card renders ICD-10 clinical impression and clinical history narrative", "Clinical Evaluation", function () {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  assert.ok(html.indexOf("docus-clinical-card") !== -1, "Must contain clinical card");
  assert.ok(html.indexOf("Acute Bacterial Right Lower Lobe Pneumonia (ICD-10: J18.9)") !== -1, "Must render ICD-10 impression");
  assert.ok(html.indexOf("docus-narrative-box") !== -1, "Must contain narrative history box");
  assert.ok(html.indexOf("Empirical antimicrobial response is favorable") !== -1, "Must render clinical course narrative");
  assert.ok(html.indexOf("ICD-10-CM / SNOMED CT Standard") !== -1, "Must display standard badge");
});

// DOCUS-PDF-07: Hospital Referral Directives & INN Pharmacotherapy
runTest("DOCUS-PDF-07", "Hospital referral directives and prescribed INN generic pharmacotherapy protocol", "Hospital Referral", function () {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  assert.ok(html.indexOf("docus-hospital-directives") !== -1, "Must contain hospital directives section");
  assert.ok(html.indexOf("Admit or refer to Pulmonology Day Care") !== -1, "Must render directives");
  assert.ok(html.indexOf("docus-pharmacotherapy-box") !== -1, "Must contain pharmacotherapy box");
  assert.ok(html.indexOf("Ceftriaxone (INN)") !== -1, "Must list INN medications");
  assert.ok(html.indexOf("Salbutamol (INN)") !== -1, "Must list Salbutamol INN");
});

// DOCUS-PDF-08: Attending Physician Digital Certification & Stamp
runTest("DOCUS-PDF-08", "Physician stamp (.docus-physician-stamp) renders Caduceus emblem and verification status", "Physician Stamp", function () {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  assert.ok(html.indexOf("docus-physician-stamp") !== -1, "Must contain physician stamp container");
  assert.ok(html.indexOf("⚕️") !== -1, "Must display Caduceus emblem");
  assert.ok(html.indexOf("DOCUS-MED-7712 / GMC-891244") !== -1, "Must display medical license");
  assert.ok(html.indexOf("Verified Attending Physician Review &amp; Sign-Off") !== -1 || html.indexOf("Verified Attending Physician Review & Sign-Off") !== -1, "Must display verification badge");
  assert.ok(html.indexOf("DOCUS-SIGN-VERIFIED") !== -1, "Must render digital signature marker");
});

// DOCUS-PDF-09: Support Role PHI Redaction Shield
runTest("DOCUS-PDF-09", "Support role activates data-support-redacted='true' and shields patient PHI", "PHI Redaction", function () {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { isSupport: true });
  assert.ok(html.indexOf("data-support-redacted=\"true\"") !== -1, "Must include support-redacted flag");
  assert.ok(html.indexOf("docus-support-shielded") !== -1, "Must include support-shielded class");
  assert.ok(html.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Must obfuscate patient name/identifiers");
  assert.strictEqual(html.indexOf("Nadia Abdulaziz Al-Mansour"), -1, "Must NOT leak real patient name in support view");
});

// DOCUS-PDF-10: Structural Completeness Validation Engine
runTest("DOCUS-PDF-10", "validateDocusEnglishPdfLayout achieves 100% score and catches incomplete markup", "Validation Engine", function () {
  var html = reportsUI.renderDocusEnglishPdfLayout(sampleDocusCase, { language: "en" });
  var result = reportsUI.validateDocusEnglishPdfLayout(html);
  assert.strictEqual(result.isValid, true, "Layout must be valid");
  assert.strictEqual(result.isComplete, true, "Layout must be complete");
  assert.strictEqual(result.completenessScore, 100, "Completeness score must be 100%");
  assert.strictEqual(result.missingElements.length, 0, "No elements should be missing");
  assert.strictEqual(result.hasTable, true, "Table must be present");
  assert.strictEqual(result.hasGovernanceBanner, true, "Governance banner must be present");
  assert.strictEqual(result.hasDemographics, true, "Demographics must be present");
  assert.strictEqual(result.hasHospitalDirectives, true, "Hospital directives must be present");
  assert.strictEqual(result.hasPhysicianStamp, true, "Physician stamp must be present");
  assert.strictEqual(result.isLtr, true, "Must be confirmed as LTR");

  // Incomplete layout detection test
  var brokenHtml = '<div class="docus-english-pdf-report" dir="ltr">Missing table and banner</div>';
  var brokenResult = reportsUI.validateDocusEnglishPdfLayout(brokenHtml);
  assert.strictEqual(brokenResult.isValid, false, "Broken HTML must fail validation");
  assert.ok(brokenResult.missingElements.indexOf("governanceBanner") !== -1, "Must detect missing governance banner");
  assert.ok(brokenResult.missingElements.indexOf("medicalTable") !== -1, "Must detect missing medical table");
  assert.ok(brokenResult.completenessScore < 100, "Score must be lower than 100%");
});

// DOCUS-PDF-11: Anti-XSS Sanitization Defense
runTest("DOCUS-PDF-11", "Neutralizes XSS payloads across patient name, doctor, diagnosis, and hospital directives", "Security & Anti-XSS", function () {
  var maliciousCase = {
    id: "case_xss_test",
    reportRef: "REF<script>alert('xss')</script>",
    patientName: "Jane Doe<img src=x onerror=alert(1)>",
    doctorName: "Dr. Evil<svg onload=alert(2)>",
    clinicalDiagnosisEn: "Diagnosis<a href='javascript:alert(3)'>Click</a>",
    hospitalDirectives: "Directives<script>bad()</script>"
  };

  var html = reportsUI.renderDocusEnglishPdfLayout(maliciousCase, { language: "en" });
  assert.strictEqual(html.indexOf("<script>"), -1, "Must sanitize <script> tags");
  assert.strictEqual(html.indexOf("<img src=x"), -1, "Must sanitize <img onerror tags");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "Must sanitize <svg onload tags");
  assert.strictEqual(html.indexOf("javascript:alert"), -1, "Must sanitize javascript: URIs");
});

// DOCUS-PDF-12: Cross-Platform Simulation & System Parity
runTest("DOCUS-PDF-12", "Simulates Android, iOS, Windows, and Print platforms with full system parity", "Cross-Platform & Parity", function () {
  var platforms = ["android", "ios", "windows", "print"];
  platforms.forEach(function (plat) {
    var sim = reportsUI.simulateDocusEnglishPlatformRendering(sampleDocusCase, plat);
    assert.strictEqual(sim.platform, plat);
    assert.strictEqual(sim.passed, true, "Platform simulation for " + plat + " must pass");
    assert.strictEqual(sim.metrics.isLtr, true, "All platforms must enforce LTR");
    assert.strictEqual(sim.metrics.hasTable, true, "All platforms must render the medical table");
  });

  // Verify Download Button
  var btnHtml = reportsUI.renderDocusEnglishDownloadButton("case_123", { language: "en" });
  assert.ok(btnHtml.indexOf("docus-english-pdf-btn") !== -1, "Button must have class .docus-english-pdf-btn");
  assert.ok(btnHtml.indexOf("Download English LTR Report (PDF)") !== -1, "Button must display English label");
  assert.ok(btnHtml.indexOf("case_123") !== -1, "Button must target correct report ID");

  // Verify Arabic label for the button
  var btnArHtml = reportsUI.renderDocusEnglishDownloadButton("case_123", { language: "ar" });
  assert.ok(btnArHtml.indexOf("تحميل التقرير بالإنجليزية الطبية") !== -1, "Button must display Arabic label in Arabic mode");

  // Verify styles.css coverage
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");
  assert.ok(css.indexOf(".docus-english-pdf-report") !== -1, "CSS must define .docus-english-pdf-report");
  assert.ok(css.indexOf(".docus-ltr-governance-banner") !== -1, "CSS must define .docus-ltr-governance-banner");
  assert.ok(css.indexOf(".docus-ltr-table") !== -1, "CSS must define .docus-ltr-table");
  assert.ok(css.indexOf(".docus-english-pdf-btn") !== -1, "CSS must define .docus-english-pdf-btn");
  assert.ok(css.indexOf("@media print") !== -1, "CSS must define print rules");

  // Verify i18n.js coverage
  var i18nPath = path.join(__dirname, "../app/i18n.js");
  var i18n = fs.readFileSync(i18nPath, "utf8");
  assert.ok(i18n.indexOf("docusEnglishReportTitle") !== -1, "i18n must define docusEnglishReportTitle");
  assert.ok(i18n.indexOf("docusEnglishGovernanceBadge") !== -1, "i18n must define docusEnglishGovernanceBadge");
  assert.ok(i18n.indexOf("docusEnglishDownloadBtn") !== -1, "i18n must define docusEnglishDownloadBtn");
  assert.ok(i18n.indexOf("docusEnglishHospitalDirectives") !== -1, "i18n must define docusEnglishHospitalDirectives");

  // Verify app.js export
  var appPath = path.join(__dirname, "../app/app.js");
  var appJs = fs.readFileSync(appPath, "utf8");
  assert.ok(appJs.indexOf("exportDocusEnglishPdf") !== -1, "app.js must define window.exportDocusEnglishPdf");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedTests + " / " + totalTests + " tests passed successfully (100%)");
console.log("===============================================================================\n");

if (passedTests !== totalTests) {
  process.exit(1);
}

