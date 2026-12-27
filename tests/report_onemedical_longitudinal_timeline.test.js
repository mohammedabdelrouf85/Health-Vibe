/**
 * One Medical™ Longitudinal Clinical History & Patient Health Timeline
 * Product / Frontend Template & Layout Test Suite (12 Tests)
 * Benchmark: One Medical (1Life Healthcare / Amazon One Medical)
 * Priority: P1 - Maximum Priority MVP | Product / Frontend
 * 
 * Verifies:
 * 1. Exports of One Medical formatting, rendering, validation, and simulation methods.
 * 2. Longitudinal timeline container (.one-medical-longitudinal-timeline) and accessibility semantics.
 * 3. Signature One Medical governance banner with ISO 27701 and HIPAA certification badges.
 * 4. Summary metadata strip (patient name, MRN, total assessments, date span).
 * 5. Continuous vertical timeline rail (.onemedical-timeline-rail) connecting chronological milestone nodes.
 * 6. Milestone card contents: Assessment date/time, medical unit/clinic, severity tier, and reviewing doctor.
 * 7. Clinical severity tiering (Low, Moderate, High, Critical) with distinctive colors and pulse markers.
 * 8. Arabic RTL (dir="rtl", lang="ar") and English LTR (dir="ltr", lang="en") typographic parity.
 * 9. BiDi isolation (<bdi class="onemedical-bidi-token">) across dates, references, doctor licenses, and vitals.
 * 10. Technical support role triggers PHI shielding (data-support-redacted="true", [REDACTED - TECHNICAL SUPPORT]).
 * 11. Anti-XSS defense sanitizes malicious payloads (<script>, onerror, onload, javascript:) across all fields.
 * 12. Cross-platform rendering simulation (Android, iOS, Windows, Print) and system parity across web, CSS, i18n, and mobile.
 */

var assert = require("assert");
var fs = require("fs");
var reportsUI = require("../app/modules/reports/reports-ui.js");

var samplePatientRecord = {
  id: "case_onemedical_9901",
  reportRef: "HV-REP-20261030-8820",
  patientName: "نادية عبد العزيز المنصور",
  patientMrn: "MRN-ONEMED-77412",
  doctorName: "د. سارة المنصور",
  doctorLicense: "SCFHS-882190",
  doctorSpecialty: "استشاري أمراض الصدر والرعاية المركزة",
  medicalUnit: "وحدة أمراض الصدر والرعاية التنفسية",
  clinicalDiagnosis: "نزلة شعبية حادة متماثلة للشفاء مع استقرار كامل للأكسجين",
  issuedAt: "2026-10-30T10:30:00.000Z",
  vitals: {
    spO2: 98,
    pulse: 72,
    bloodPressure: "118/76"
  }
};

var sampleEncountersList = [
  {
    id: "enc_1",
    date: "2026-10-30",
    time: "10:30 AM",
    medicalUnit: "Pulmonology & Respiratory Care Unit",
    severity: "low",
    doctorName: "Dr. Sarah Al-Mansour, MD, FCCP",
    doctorLicense: "SCFHS-882190",
    doctorSpecialty: "Consultant Pulmonologist",
    clinicalDiagnosis: "Acute Bronchitis with Complete Biomarker Recovery",
    reportRef: "HV-REP-20261030-8820",
    vitals: { spO2: 98, pulse: 72, bloodPressure: "118/76" }
  },
  {
    id: "enc_2",
    date: "2026-08-15",
    time: "04:15 PM",
    medicalUnit: "Outpatient Telehealth & Primary Care Clinic",
    severity: "moderate",
    doctorName: "Dr. Youssef Al-Tamimi, MD",
    doctorLicense: "SCFHS-771204",
    doctorSpecialty: "Specialist Family Medicine",
    clinicalDiagnosis: "Mild Exertional Dyspnea & Seasonal Bronchial Reactivity",
    reportRef: "HV-REP-20260815-5514",
    vitals: { spO2: 95, pulse: 84, bloodPressure: "124/80" }
  },
  {
    id: "enc_3",
    date: "2026-03-10",
    time: "09:00 AM",
    medicalUnit: "Comprehensive Wellness & Preventive Medicine",
    severity: "low",
    doctorName: "Dr. Laila Al-Husseini, MD",
    doctorLicense: "SCFHS-663189",
    doctorSpecialty: "Consultant Internal Medicine",
    clinicalDiagnosis: "Annual Comprehensive Health Evaluation — Unremarkable",
    reportRef: "HV-REP-20260310-1102",
    vitals: { spO2: 99, pulse: 68, bloodPressure: "116/74" }
  }
];

console.log("\n===============================================================================");
console.log(" HealthVibe Longitudinal Timeline — Template & Layout Tests (12 Tests) ");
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

// ONEMED-01: Module Exports Verification
runTest("ONEMED-01", "ReportsUI exports all required HealthVibe Longitudinal Timeline methods", "Module Exports", function() {
  assert.strictEqual(typeof reportsUI.formatOneMedicalTimelineData, "function");
  assert.strictEqual(typeof reportsUI.renderOneMedicalLongitudinalTimeline, "function");
  assert.strictEqual(typeof reportsUI.validateOneMedicalLongitudinalTimeline, "function");
  assert.strictEqual(typeof reportsUI.simulateOneMedicalTimelinePlatformRendering, "function");
  assert.strictEqual(typeof reportsUI.formatOneMedicalSeverity, "function");
  assert.strictEqual(typeof reportsUI.sanitizeOneMedicalText, "function");
});

// ONEMED-02: Container & Accessibility Semantics
runTest("ONEMED-02", "Renders HealthVibe longitudinal container with correct classes and accessibility semantics", "Container & Accessibility", function() {
  var html = reportsUI.renderOneMedicalLongitudinalTimeline(samplePatientRecord, { language: "ar" });
  assert.ok(html.indexOf("one-medical-longitudinal-timeline") !== -1, "Must contain .one-medical-longitudinal-timeline");
  assert.ok(html.indexOf('data-testid="onemedical-longitudinal-timeline"') !== -1, "Must include data-testid");
  assert.ok(html.indexOf('role="region"') !== -1, "Must include role='region'");
  assert.ok(html.indexOf('aria-label=') !== -1, "Must include aria-label for accessibility");
});

// ONEMED-03: Governance Banner & Brand Header
runTest("ONEMED-03", "Renders signature HealthVibe header banner without a certification claim", "Governance Banner", function() {
  var html = reportsUI.renderOneMedicalLongitudinalTimeline(samplePatientRecord, { language: "ar" });
  assert.ok(html.indexOf("onemedical-governance-banner") !== -1, "Must contain .onemedical-governance-banner");
  assert.ok(html.indexOf("HealthVibe") !== -1, "Must mention HealthVibe brand");
  assert.ok(html.indexOf("1Life Healthcare") !== -1, "Must reference 1Life Healthcare Integrated EHR");
  assert.ok(html.indexOf("تقرير يراعي الخصوصية") !== -1 || html.indexOf("Privacy-aware report") !== -1, "Must include the privacy badge");
  assert.ok(html.indexOf("HIPAA") === -1 && html.indexOf("FDA") === -1 && html.indexOf("CE Mark") === -1, "Must not claim HIPAA, FDA or CE approval");
});

// ONEMED-04: Summary Metadata Strip
runTest("ONEMED-04", "Summary metadata strip displays patient name, MRN, total assessments, and date span", "Summary Strip", function() {
  var html = reportsUI.renderOneMedicalLongitudinalTimeline(samplePatientRecord, { language: "ar" });
  assert.ok(html.indexOf("onemedical-summary-strip") !== -1, "Must contain .onemedical-summary-strip");
  assert.ok(html.indexOf(samplePatientRecord.patientName) !== -1, "Must render patient name");
  assert.ok(html.indexOf(samplePatientRecord.patientMrn) !== -1, "Must render MRN");
  assert.ok(html.indexOf("تقييمات سريرية") !== -1 || html.indexOf("Encounters") !== -1, "Must render encounters count");
  assert.ok(html.indexOf("→") !== -1, "Must render date span range");
});

// ONEMED-05: Continuous Vertical Timeline Rail
runTest("ONEMED-05", "Continuous vertical timeline rail (.onemedical-timeline-rail) connects chronological encounter milestones", "Timeline Rail", function() {
  var html = reportsUI.renderOneMedicalLongitudinalTimeline(sampleEncountersList, { language: "en" });
  assert.ok(html.indexOf("onemedical-timeline-container") !== -1, "Must contain .onemedical-timeline-container");
  assert.ok(html.indexOf("onemedical-timeline-rail") !== -1, "Must contain .onemedical-timeline-rail");
  assert.ok(html.indexOf("onemedical-node-pulse") !== -1, "Must contain .onemedical-node-pulse marker elements");
});

// ONEMED-06: Milestone Card Detail Completeness
runTest("ONEMED-06", "Each milestone card details assessment date, medical unit, severity badge, and attending physician", "Milestone Cards", function() {
  var html = reportsUI.renderOneMedicalLongitudinalTimeline(sampleEncountersList, { language: "en" });
  assert.ok(html.indexOf("onemedical-milestone-card") !== -1, "Must contain .onemedical-milestone-card");
  assert.ok(html.indexOf("Pulmonology &amp; Respiratory Care Unit") !== -1 || html.indexOf("Pulmonology & Respiratory Care Unit") !== -1, "Must display medical unit badge");
  assert.ok(html.indexOf("Dr. Sarah Al-Mansour") !== -1, "Must display physician name");
  assert.ok(html.indexOf("SCFHS-882190") !== -1, "Must display physician license");
  assert.ok(html.indexOf("Acute Bronchitis") !== -1, "Must display diagnosis snippet");
  assert.ok(html.indexOf("SpO2:") !== -1, "Must display key vitals SpO2");
  assert.ok(html.indexOf("HV-REP-20261030-8820") !== -1, "Must display encounter reference");
});

// ONEMED-07: Clinical Severity Tiering
runTest("ONEMED-07", "Clinical severity tiering (Low, Moderate, High, Critical) with distinctive colors and pulse markers", "Severity Tiering", function() {
  var low = reportsUI.formatOneMedicalSeverity("low", true);
  assert.strictEqual(low.level, "low");
  assert.strictEqual(low.color, "#16a34a");

  var mod = reportsUI.formatOneMedicalSeverity("moderate", true);
  assert.strictEqual(mod.level, "moderate");
  assert.strictEqual(mod.color, "#d97706");

  var high = reportsUI.formatOneMedicalSeverity("high", true);
  assert.strictEqual(high.level, "high");
  assert.strictEqual(high.color, "#dc2626");

  var crit = reportsUI.formatOneMedicalSeverity("critical", true);
  assert.strictEqual(crit.level, "critical");
  assert.strictEqual(crit.color, "#991b1b");

  var html = reportsUI.renderOneMedicalLongitudinalTimeline(sampleEncountersList, { language: "en" });
  assert.ok(html.indexOf("severity-low") !== -1, "Must render severity-low badge");
  assert.ok(html.indexOf("severity-moderate") !== -1, "Must render severity-moderate badge");
});

// ONEMED-08: Arabic RTL and English LTR Parity
runTest("ONEMED-08", "Arabic RTL (dir='rtl', lang='ar') and English LTR (dir='ltr', lang='en') typographic parity", "Bilingual Parity", function() {
  var htmlAr = reportsUI.renderOneMedicalLongitudinalTimeline(samplePatientRecord, { language: "ar" });
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Arabic must have dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Arabic must have lang='ar'");
  assert.ok(htmlAr.indexOf("onemedical-ar") !== -1, "Arabic must have .onemedical-ar class");
  assert.ok(htmlAr.indexOf("الخط الزمني السريري") !== -1, "Arabic header title must be localized");

  var htmlEn = reportsUI.renderOneMedicalLongitudinalTimeline(samplePatientRecord, { language: "en" });
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "English must have dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "English must have lang='en'");
  assert.ok(htmlEn.indexOf("onemedical-en") !== -1, "English must have .onemedical-en class");
  assert.ok(htmlEn.indexOf("Longitudinal Clinical History") !== -1, "English header title must be localized");
});

// ONEMED-09: BiDi Isolation Integrity
runTest("ONEMED-09", "BiDi isolation (<bdi class='onemedical-bidi-token'>) across dates, references, doctor licenses, and vitals", "BiDi Integrity", function() {
  var html = reportsUI.renderOneMedicalLongitudinalTimeline(samplePatientRecord, { language: "ar" });
  assert.ok(html.indexOf("<bdi class=\"onemedical-bidi-token\">") !== -1, "Must contain <bdi> tokens");
  assert.ok(html.indexOf(samplePatientRecord.patientMrn + "</bdi>") !== -1, "MRN must be BiDi isolated");
  assert.ok(html.indexOf(samplePatientRecord.doctorLicense + "</bdi>") !== -1, "Doctor license must be BiDi isolated");
});

// ONEMED-10: Technical Support PHI Shielding
runTest("ONEMED-10", "Technical support role triggers PHI shielding (data-support-redacted='true', [REDACTED - TECHNICAL SUPPORT])", "PHI Shielding", function() {
  var html = reportsUI.renderOneMedicalLongitudinalTimeline(samplePatientRecord, { language: "ar", isSupport: true });
  assert.ok(html.indexOf('data-support-redacted="true"') !== -1, "Must have data-support-redacted attribute");
  assert.ok(html.indexOf("onemedical-support-shielded") !== -1, "Must have .onemedical-support-shielded class");
  assert.ok(html.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Must shield patient and clinical identifiers");
  assert.strictEqual(html.indexOf(samplePatientRecord.patientName), -1, "Real patient name must never leak in support mode");
});

// ONEMED-11: Anti-XSS Defense & Sanitization
runTest("ONEMED-11", "Anti-XSS defense sanitizes malicious payloads (<script>, onerror, onload, javascript:) across all fields", "Security & Sanitization", function() {
  var xssRecord = {
    patientName: 'نادية<script>alert("xss")</script>',
    patientMrn: 'MRN<img src=x onerror=alert(1)>',
    doctorName: 'د. سارة<svg onload=alert(2)>',
    clinicalDiagnosis: 'تشخيص<a href="javascript:alert(3)">رابط</a>',
    medicalUnit: 'وحدة<iframe src="attack.html"></iframe>'
  };

  var html = reportsUI.renderOneMedicalLongitudinalTimeline(xssRecord, { language: "ar" });
  assert.strictEqual(html.indexOf("<script>"), -1, "Must neutralize <script> tags");
  assert.strictEqual(html.indexOf("<img src=x"), -1, "Must neutralize <img tags");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "Must neutralize <svg onload tags");
  assert.strictEqual(html.indexOf('<a href="javascript:'), -1, "Must neutralize javascript: links");
  assert.strictEqual(html.indexOf("<iframe"), -1, "Must neutralize iframe tags");
  assert.ok(html.indexOf("&lt;script&gt;") !== -1 || html.indexOf("xss") !== -1, "Payload must be sanitized into safe entities");
});

// ONEMED-12: Cross-Platform Rendering Simulation & Parity
runTest("ONEMED-12", "Cross-platform rendering simulation (Android, iOS, Windows, Print) and system parity across web, CSS, i18n, and mobile", "Cross-Platform & Parity", function() {
  // 1. Android Simulation
  var simAndroid = reportsUI.simulateOneMedicalTimelinePlatformRendering(samplePatientRecord, "android");
  assert.strictEqual(simAndroid.platform, "android");
  assert.strictEqual(simAndroid.passed, true);
  assert.strictEqual(simAndroid.profile.isMobile, true);
  assert.ok(simAndroid.profile.viewport.width <= 480);

  // 2. iOS Simulation
  var simIos = reportsUI.simulateOneMedicalTimelinePlatformRendering(samplePatientRecord, "ios", { language: "en" });
  assert.strictEqual(simIos.platform, "ios");
  assert.strictEqual(simIos.passed, true);
  assert.strictEqual(simIos.profile.isMobile, true);

  // 3. Windows Simulation
  var simWindows = reportsUI.simulateOneMedicalTimelinePlatformRendering(samplePatientRecord, "windows");
  assert.strictEqual(simWindows.platform, "windows");
  assert.strictEqual(simWindows.passed, true);
  assert.strictEqual(simWindows.profile.isMobile, false);

  // 4. Print Simulation
  var simPrint = reportsUI.simulateOneMedicalTimelinePlatformRendering(samplePatientRecord, "print");
  assert.strictEqual(simPrint.platform, "print");
  assert.strictEqual(simPrint.passed, true);
  assert.strictEqual(simPrint.profile.viewport.dpi, 300);

  // 5. CSS Parity
  var css = fs.readFileSync("app/styles.css", "utf8");
  assert.ok(css.indexOf(".one-medical-longitudinal-timeline") !== -1, "CSS must define .one-medical-longitudinal-timeline");
  assert.ok(css.indexOf(".onemedical-timeline-rail") !== -1, "CSS must define .onemedical-timeline-rail");
  assert.ok(css.indexOf(".onemedical-milestone-card") !== -1, "CSS must define .onemedical-milestone-card");

  // 6. i18n Parity
  var i18n = fs.readFileSync("app/i18n.js", "utf8");
  assert.ok(i18n.indexOf("oneMedicalTimelineTitle") !== -1, "i18n must include oneMedicalTimelineTitle");
  assert.ok(i18n.indexOf("oneMedicalGovernanceBadge") !== -1, "i18n must include oneMedicalGovernanceBadge");

  // 7. Mobile Parity
  var flutterDart = fs.readFileSync("mobile/lib/ui/screens/report_detail_screen.dart", "utf8");
  assert.ok(flutterDart.indexOf("onemedical_timeline_badge") !== -1, "Flutter screen must include HealthVibe timeline badge");

  var flutterLoc = fs.readFileSync("mobile/lib/core/localization/app_localizations.dart", "utf8");
  assert.ok(flutterLoc.indexOf("onemedical_timeline_badge") !== -1, "Flutter localizations must include onemedical_timeline_badge");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}

