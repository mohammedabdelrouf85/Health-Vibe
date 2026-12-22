/**
 * ============================================================================
 * HealthVibes – Altibbi™ Arabic RTL Medical PDF Report & Clinical Table
 * Quality Assurance, Cross-Platform & Typographic Integrity Test Suite
 * ============================================================================
 * Benchmark: Altibbi Outpatient Telehealth & Arabic Medical Records (RTL PDF)
 * Priority: P1 - Maximum Priority MVP | Product / Frontend
 * Scope:
 *   1. ReportsUI exports formatAltibbiArabicReportData, renderAltibbiArabicPdfLayout,
 *      validateAltibbiArabicPdfLayout, and simulateAltibbiArabicPlatformRendering.
 *   2. Strict Right-to-Left (dir="rtl", lang="ar", .altibbi-arabic-pdf-report).
 *   3. Signature Altibbi Clinical Governance Badge (اعتماد الطبي Altibbi™).
 *   4. Patient demographic summary strip with full RTL alignment.
 *   5. Professional RTL Medical Table (.altibbi-rtl-table) with vitals & symptoms.
 *   6. High-readability Arabic typography (.altibbi-connected-text, Cairo/Tajawal).
 *   7. Strict BiDi isolation (<bdi class="altibbi-bidi-ltr">) for numbers, units & MRN.
 *   8. Role-based PHI redaction shield for technical support mode.
 *   9. Structural completeness validation engine (validateAltibbiArabicPdfLayout).
 *  10. Cross-platform rendering simulation (Android, iOS, Windows, A4 Print).
 *  11. Anti-XSS sanitization across patient, doctor, and clinical notes.
 *  12. Full system parity across reports-ui.js, app/styles.css, app/i18n.js, and app/app.js.
 * ============================================================================
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var reportsUI = require("../app/modules/reports/reports-ui.js");

var sampleAltibbiCase = {
  id: "case_altibbi_7701",
  reportRef: "HV-ALTIBBI-2026-9042",
  patientName: "نادية عبد العزيز المنصور",
  patientMrn: "MRN-ALTIBBI-55421",
  nationalId: "1098273645",
  patientAge: "38",
  patientGender: "أنثى",
  bloodGroup: "B+",
  doctorName: "د. يوسف التميمي",
  doctorLicense: "SCFHS-882190",
  doctorSpecialty: "أمراض الجهاز التنفسي وطب الرئة",
  issuedAt: "2026-10-30T10:30:00.000Z",
  vitals: {
    spO2: 97,
    respiratoryRate: 18,
    temperature: 36.9,
    pulse: 74,
    bloodPressure: "120/78"
  },
  symptoms: {
    breathingDifficulty: "none",
    coughLevel: "mild",
    chestPain: "none"
  },
  clinicalSummary: {
    diagnosis: "نزلة شعبية حادة متماثلة للشفاء مع استقرار كامل للعلامات الحيوية",
    treatmentPlan: "الاستمرار على المشروبات الدافئة، واستخدام الباراسيتامول عند الحاجة فقط."
  }
};

console.log("\n===============================================================================");
console.log(" Altibbi™ Arabic RTL Medical PDF Report & Clinical Table - Test Suite ");
console.log("===============================================================================\n");

var testsPassed = 0;
var totalTests = 0;

function runTest(id, name, category, fn) {
  totalTests++;
  try {
    fn();
    testsPassed++;
    console.log("  [PASS] " + id + ": " + name + " (" + category + ")");
  } catch (err) {
    console.error("  [FAIL] " + id + ": " + name);
    console.error("    " + (err.message || err));
    if (err.stack) {
      console.error("    " + err.stack.split("\n").slice(1, 4).join("\n    "));
    }
  }
}

// ---------------------------------------------------------------------------
// TEST 1: ReportsUI Module Exports
// ---------------------------------------------------------------------------
runTest("ALTIBBI-PDF-01", "ReportsUI module exports all 4 Altibbi functions", "Module Exports", function () {
  assert.strictEqual(typeof reportsUI.formatAltibbiArabicReportData, "function", "formatAltibbiArabicReportData must be a function");
  assert.strictEqual(typeof reportsUI.renderAltibbiArabicPdfLayout, "function", "renderAltibbiArabicPdfLayout must be a function");
  assert.strictEqual(typeof reportsUI.validateAltibbiArabicPdfLayout, "function", "validateAltibbiArabicPdfLayout must be a function");
  assert.strictEqual(typeof reportsUI.simulateAltibbiArabicPlatformRendering, "function", "simulateAltibbiArabicPlatformRendering must be a function");
});

// ---------------------------------------------------------------------------
// TEST 2: Strict RTL Direction & Language Standard
// ---------------------------------------------------------------------------
runTest("ALTIBBI-PDF-02", "Strictly enforces dir='rtl', lang='ar', and .altibbi-arabic-pdf-report", "Directionality & Language", function () {
  var html = reportsUI.renderAltibbiArabicPdfLayout(sampleAltibbiCase, { isEn: false });
  assert.ok(html.indexOf('class="altibbi-arabic-pdf-report') !== -1, "Must contain .altibbi-arabic-pdf-report class");
  assert.ok(html.indexOf('class="altibbi-rtl-layout"') !== -1 || html.indexOf('altibbi-arabic-pdf-report') !== -1, "Must contain RTL layout container");
  assert.ok(html.indexOf('dir="rtl"') !== -1, "Must enforce dir='rtl'");
  assert.ok(html.indexOf('lang="ar"') !== -1, "Must enforce lang='ar'");
  assert.ok(html.indexOf('data-testid="altibbi-arabic-pdf-layout"') !== -1, "Must provide automation testid");
});

// ---------------------------------------------------------------------------
// TEST 3: Altibbi Clinical Governance Badge
// ---------------------------------------------------------------------------
runTest("ALTIBBI-PDF-03", "Contains signature Altibbi Clinical Governance badge", "Clinical Governance", function () {
  var htmlAr = reportsUI.renderAltibbiArabicPdfLayout(sampleAltibbiCase, { isEn: false });
  assert.ok(htmlAr.indexOf("اعتماد الطبي (Altibbi™)") !== -1, "Arabic layout must mention Altibbi Arabic certification");
  assert.ok(htmlAr.indexOf("altibbi-rtl-governance-banner") !== -1, "Must contain .altibbi-rtl-governance-banner");

  var htmlEn = reportsUI.renderAltibbiArabicPdfLayout(sampleAltibbiCase, { isEn: true });
  assert.ok(htmlEn.indexOf("Altibbi™ Certified Arabic RTL Medical PDF Standard") !== -1, "English layout must mention Altibbi standard");
});

// ---------------------------------------------------------------------------
// TEST 4: Patient Demographic Summary Strip
// ---------------------------------------------------------------------------
runTest("ALTIBBI-PDF-04", "Demographics strip renders patient name, MRN, national ID, and physician", "Demographics", function () {
  var html = reportsUI.renderAltibbiArabicPdfLayout(sampleAltibbiCase, { isEn: false });
  assert.ok(html.indexOf("نادية عبد العزيز المنصور") !== -1, "Must render patient name");
  assert.ok(html.indexOf("MRN-ALTIBBI-55421") !== -1, "Must render patient MRN");
  assert.ok(html.indexOf("1098273645") !== -1, "Must render national ID");
  assert.ok(html.indexOf("د. يوسف التميمي") !== -1, "Must render physician name");
  assert.ok(html.indexOf("SCFHS-882190") !== -1, "Must render physician license");
});

// ---------------------------------------------------------------------------
// TEST 5: RTL Medical Table Layout
// ---------------------------------------------------------------------------
runTest("ALTIBBI-PDF-05", "Medical table (.altibbi-rtl-table) with 4-column headers and vitals data", "Medical Table", function () {
  var html = reportsUI.renderAltibbiArabicPdfLayout(sampleAltibbiCase, { isEn: false });
  assert.ok(html.indexOf("class=\"altibbi-rtl-table\"") !== -1, "Must contain .altibbi-rtl-table");
  assert.ok(html.indexOf("المؤشر الحيوي / العَرَض") !== -1, "Must contain vital/symptom column header");
  assert.ok(html.indexOf("القيمة المقاسة") !== -1, "Must contain measured value header");
  assert.ok(html.indexOf("المدى المرجعي") !== -1, "Must contain reference range header");
  assert.ok(html.indexOf("التقييم السريري") !== -1, "Must contain clinical assessment header");
  assert.ok(html.indexOf("تشبع الأكسجين (SpO2)") !== -1, "Must contain SpO2 row");
  assert.ok(html.indexOf("معدل التنفس (RR)") !== -1, "Must contain RR row");
  assert.ok(html.indexOf("درجة حرارة الجسم") !== -1, "Must contain Temperature row");
});

// ---------------------------------------------------------------------------
// TEST 6: High-Readability Arabic Typography & Ligatures
// ---------------------------------------------------------------------------
runTest("ALTIBBI-PDF-06", "Applies .altibbi-connected-text and Cairo/Tajawal font stack", "Typography & Ligatures", function () {
  var html = reportsUI.renderAltibbiArabicPdfLayout(sampleAltibbiCase, { isEn: false });
  assert.ok(html.indexOf("altibbi-connected-text") !== -1, "Must apply .altibbi-connected-text class");
  assert.ok(html.indexOf("Cairo") !== -1 || html.indexOf("Tajawal") !== -1, "Must use Cairo or Tajawal font stack");
});

// ---------------------------------------------------------------------------
// TEST 7: BiDi Isolation for Numbers, Units, and MRN
// ---------------------------------------------------------------------------
runTest("ALTIBBI-PDF-07", "Wraps numbers, scientific units, and reference codes in <bdi class='altibbi-bidi-ltr'>", "BiDi Isolation", function () {
  var html = reportsUI.renderAltibbiArabicPdfLayout(sampleAltibbiCase, { isEn: false });
  assert.ok(html.indexOf("<bdi class=\"altibbi-bidi-ltr\">97 %</bdi>") !== -1 || html.indexOf("<bdi class=\"altibbi-bidi-ltr\">97") !== -1, "SpO2 value isolated in LTR bdi");
  assert.ok(html.indexOf("<bdi class=\"altibbi-bidi-ltr\">18 نفس/د</bdi>") !== -1 || html.indexOf("<bdi class=\"altibbi-bidi-ltr\">18") !== -1, "RR value isolated in LTR bdi");
  assert.ok(html.indexOf("<bdi class=\"altibbi-bidi-ltr\">MRN-ALTIBBI-55421</bdi>") !== -1, "MRN isolated in LTR bdi");
  assert.ok(html.indexOf("<bdi class=\"altibbi-bidi-ltr\">HV-ALTIBBI-2026-9042</bdi>") !== -1, "ReportRef isolated in LTR bdi");
});

// ---------------------------------------------------------------------------
// TEST 8: Role-based PHI Redaction Shield
// ---------------------------------------------------------------------------
runTest("ALTIBBI-PDF-08", "Support role activates data-support-redacted='true' and shields patient PHI", "PHI Redaction", function () {
  var htmlSupport = reportsUI.renderAltibbiArabicPdfLayout(sampleAltibbiCase, { isEn: false, isSupport: true });
  assert.ok(htmlSupport.indexOf("data-support-redacted=\"true\"") !== -1, "Must set data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf("altibbi-support-shielded") !== -1, "Must contain altibbi-support-shielded class");
  assert.ok(htmlSupport.indexOf("[محجوب - دعم فني]") !== -1, "Must mask sensitive data with support redaction tag");
  assert.strictEqual(htmlSupport.indexOf("نادية عبد العزيز المنصور"), -1, "Patient name must NOT appear in support role");
  assert.strictEqual(htmlSupport.indexOf("1098273645"), -1, "National ID must NOT appear in support role");
});

// ---------------------------------------------------------------------------
// TEST 9: Validation Engine (validateAltibbiArabicPdfLayout)
// ---------------------------------------------------------------------------
runTest("ALTIBBI-PDF-09", "validateAltibbiArabicPdfLayout confirms 100% score and detects missing elements", "Validation Engine", function () {
  var html = reportsUI.renderAltibbiArabicPdfLayout(sampleAltibbiCase, { isEn: false });
  var validation = reportsUI.validateAltibbiArabicPdfLayout(html);
  assert.strictEqual(validation.isValid, true, "Complete markup must be valid");
  assert.strictEqual(validation.isComplete, true, "Complete markup must have isComplete: true");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be 100%");
  assert.strictEqual(validation.missingElements.length, 0, "No elements should be missing");

  // Incomplete HTML detection
  var incompleteValidation = reportsUI.validateAltibbiArabicPdfLayout("<div>Incomplete</div>");
  assert.strictEqual(incompleteValidation.isValid, false, "Incomplete HTML must be marked invalid");
  assert.ok(incompleteValidation.completenessScore < 50, "Incomplete HTML completeness score must be < 50%");
  assert.ok(incompleteValidation.missingElements.length > 0, "Must list missing elements");
});

// ---------------------------------------------------------------------------
// TEST 10: Cross-Platform Rendering Simulation
// ---------------------------------------------------------------------------
runTest("ALTIBBI-PDF-10", "Simulates Android, iOS, Windows, and Print platforms across languages and states", "Cross-Platform Simulation", function () {
  var platforms = ["android", "ios", "windows", "print"];
  var languages = ["ar", "en"];
  var securityStates = [{ isSupport: false }, { isSupport: true }];

  var scenarioCount = 0;
  platforms.forEach(function (plat) {
    languages.forEach(function (lang) {
      securityStates.forEach(function (sec) {
        var sim = reportsUI.simulateAltibbiArabicPlatformRendering(sampleAltibbiCase, plat, {
          language: lang,
          isEn: (lang === "en"),
          isSupport: sec.isSupport
        });
        assert.strictEqual(sim.success, true, "Platform simulation must succeed: " + plat + "/" + lang);
        assert.strictEqual(sim.passed, true, "Platform simulation must pass: " + plat + "/" + lang);
        assert.strictEqual(sim.hasBidiIntegrity, true, "Platform must maintain BiDi integrity");
        assert.strictEqual(sim.hasNoScriptLeak, true, "Platform must not leak script tags");
        scenarioCount++;
      });
    });
  });

  assert.strictEqual(scenarioCount, 16, "Must test all 16 cross-platform scenarios");
});

// ---------------------------------------------------------------------------
// TEST 11: Security & Anti-XSS Sanitization
// ---------------------------------------------------------------------------
runTest("ALTIBBI-PDF-11", "Neutralizes XSS payloads across patient name, doctor, and diagnosis", "Security & Anti-XSS", function () {
  var xssCase = {
    id: "case_xss_999",
    patientName: "<script>alert('XSS_PATIENT')</script>",
    doctorName: "<img src=x onerror=alert('XSS_DOC')>",
    clinicalSummary: {
      diagnosis: "<svg onload=alert('XSS_DIAG')>"
    }
  };

  var html = reportsUI.renderAltibbiArabicPdfLayout(xssCase, { isEn: false });
  assert.strictEqual(html.indexOf("<script>"), -1, "Must neutralize <script>");
  assert.strictEqual(html.indexOf("onerror="), -1, "Must neutralize onerror=");
  assert.strictEqual(html.indexOf("onload="), -1, "Must neutralize onload=");
  assert.ok(html.indexOf("&lt;script&gt;") !== -1 || html.indexOf("alert(") !== -1, "Escaped tokens must be present safely");
});

// ---------------------------------------------------------------------------
// TEST 12: Full System Parity
// ---------------------------------------------------------------------------
runTest("ALTIBBI-PDF-12", "Full system parity across reports-ui.js, styles.css, i18n.js, and app.js", "System Parity", function () {
  var cssPath = path.resolve(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");
  assert.ok(css.indexOf(".altibbi-arabic-pdf-report") !== -1, "styles.css must define .altibbi-arabic-pdf-report");
  assert.ok(css.indexOf(".altibbi-rtl-table") !== -1, "styles.css must define .altibbi-rtl-table");
  assert.ok(css.indexOf("@media print") !== -1, "styles.css must have print media queries");
  assert.ok(css.indexOf("@media (max-width: 768px)") !== -1, "styles.css must have mobile media queries");

  var i18nPath = path.resolve(__dirname, "../app/i18n.js");
  var i18n = fs.readFileSync(i18nPath, "utf8");
  assert.ok(i18n.indexOf("altibbiRtlPdfBadge") !== -1, "i18n.js must contain altibbiRtlPdfBadge");

  var appPath = path.resolve(__dirname, "../app/app.js");
  var appJs = fs.readFileSync(appPath, "utf8");
  assert.ok(appJs.indexOf("exportAltibbiArabicPdf") !== -1, "app.js must register exportAltibbiArabicPdf");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}

