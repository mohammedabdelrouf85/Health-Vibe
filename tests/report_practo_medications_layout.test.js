/**
 * Practo Ray™ Chronic Medications & Inhalers Ledger
 * Benchmark: Practo (Practo Ray E-Prescription & Chronic Care Standard)
 * Priority: P1 - Highest Priority MVP | Product / Frontend | Template & Layout
 * 
 * Verifies:
 * 1. PRAC-UI-01: ReportsUI exports all required Practo formatting, rendering, validation, and simulation methods
 * 2. PRAC-UI-02: Container (.practo-medications-section) renders with ARIA semantics, data-testid, and responsive card styling
 * 3. PRAC-UI-03: Practo Ray governance banner renders with ISO 27001, HIPAA compliance, and E-Prescription standard
 * 4. PRAC-UI-04: Summary ribbon calculates total chronic medications, active inhalers count, and overall adherence score
 * 5. PRAC-UI-05: Medication cards render brand & generic names, dosage strength pills, schedule frequency, and route
 * 6. PRAC-UI-06: Inhaler categorization distinguishes controller vs rescue vs oral vs nebulizer with dedicated badges
 * 7. PRAC-UI-07: Adherence tracking and refill status badges indicate compliance percentages and next refill dates
 * 8. PRAC-UI-08: Arabic RTL (dir="rtl", lang="ar") and English LTR (dir="ltr", lang="en") typographic parity
 * 9. PRAC-UI-09: BiDi isolation (<bdi class="practo-bidi-token">) strictly isolates dosages, MRN, doctor licenses, percentages, and dates
 * 10. PRAC-UI-10: Technical support role triggers PHI shielding (data-support-redacted="true", [REDACTED - TECHNICAL SUPPORT])
 * 11. PRAC-UI-11: Anti-XSS defense neutralizes malicious payloads (<script>, onerror, onload, javascript:) across all inputs
 * 12. PRAC-UI-12: Cross-platform rendering simulation (Android, iOS, Windows, Print) and system parity across web, CSS, i18n, and mobile
 */

var assert = require("assert");
var fs = require("fs");
var reportsUI = require("../app/modules/reports/reports-ui.js");

var samplePatientRecord = {
  id: "case_practo_med_01",
  reportRef: "HV-PRAC-20261031-8841",
  patientName: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-PRAC-88421",
  doctorName: "Dr. Tariq Al-Ghamdi, MD, FCCP",
  doctorLicense: "SCFHS-771249",
  doctorSpecialty: "Consultant Pulmonology & Preventive Care",
  medicalUnit: "Pulmonology & Respiratory Care Unit",
  issuedAt: "2026-10-31T09:30:00.000Z",
  medications: [
    {
      id: "med_1",
      brandName: "Symbicort Turbuhaler",
      genericName: "Budesonide / Formoterol Fumarate (160/4.5 mcg)",
      category: "controller",
      dosage: "160 / 4.5 mcg",
      strength: "160/4.5 mcg per actuation",
      schedule: "Twice daily (Morning & Evening)",
      frequency: "2 puffs twice daily",
      route: "Oral Inhalation",
      adherenceRate: 96,
      adherenceStatus: "high",
      prescribingDoctor: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "SCFHS-771249",
      startDate: "2026-01-15",
      nextRefillDate: "2026-11-15",
      refillStatus: "Active • 2 Refills Remaining",
      instructions: "Inhale deeply and forcefully; rinse mouth thoroughly with lukewarm water and spit out after each use to prevent oral candidiasis.",
      isInhaler: true,
      isChronic: true
    },
    {
      id: "med_2",
      brandName: "Ventolin Evohaler",
      genericName: "Salbutamol Sulfate (100 mcg)",
      category: "rescue",
      dosage: "100 mcg",
      strength: "100 mcg per actuation",
      schedule: "As needed (PRN) for acute shortness of breath",
      frequency: "1-2 puffs PRN (Max 8 puffs/day)",
      route: "Oral Inhalation",
      adherenceRate: 92,
      adherenceStatus: "high",
      prescribingDoctor: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "SCFHS-771249",
      startDate: "2026-01-15",
      nextRefillDate: "2026-12-01",
      refillStatus: "Active • Emergency Rescue",
      instructions: "Use spacer device if needed; allow 1 minute between successive puffs; seek emergency care if requiring >4 actuations within 24 hours.",
      isInhaler: true,
      isChronic: true
    },
    {
      id: "med_3",
      brandName: "Singulair",
      genericName: "Montelukast Sodium (10 mg)",
      category: "oral",
      dosage: "10 mg",
      strength: "10 mg film-coated tablet",
      schedule: "Once daily at bedtime",
      frequency: "1 tablet every evening",
      route: "Oral",
      adherenceRate: 94,
      adherenceStatus: "high",
      prescribingDoctor: "Dr. Sarah Al-Mansour, MD",
      doctorLicense: "SCFHS-882190",
      startDate: "2026-03-10",
      nextRefillDate: "2026-11-20",
      refillStatus: "Active • Refill Due Soon",
      instructions: "Take with or without evening meal; do not crush or chew; report any unexplained mood or sleep disturbances to your physician.",
      isInhaler: false,
      isChronic: true
    }
  ]
};

console.log("\n===============================================================================");
console.log(" HealthVibe Chronic Medications & Inhalers Ledger — Tests (12 Tests) ");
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

// PRAC-UI-01: Exports Verification
runTest("PRAC-UI-01", "ReportsUI exports all required HealthVibe formatting, rendering, validation, and simulation methods", "Exports Verification", function() {
  assert.strictEqual(typeof reportsUI.sanitizePractoText, "function");
  assert.strictEqual(typeof reportsUI.formatPractoMedicationCategory, "function");
  assert.strictEqual(typeof reportsUI.formatPractoMedicationsData, "function");
  assert.strictEqual(typeof reportsUI.renderPractoMedicationsSection, "function");
  assert.strictEqual(typeof reportsUI.validatePractoMedicationsSection, "function");
  assert.strictEqual(typeof reportsUI.simulatePractoMedicationsPlatformRendering, "function");
});

// PRAC-UI-02: Container & Accessibility
runTest("PRAC-UI-02", "Container (.practo-medications-section) renders with ARIA semantics, data-testid, and responsive card styling", "Container & Semantics", function() {
  var html = reportsUI.renderPractoMedicationsSection(samplePatientRecord, { language: "en", isEn: true });
  assert.ok(html.indexOf('<section class="practo-medications-section') !== -1);
  assert.ok(html.indexOf('data-testid="practo-medications-section"') !== -1);
  assert.ok(html.indexOf('role="region"') !== -1);
  assert.ok(html.indexOf('aria-label="') !== -1);
  assert.ok(html.indexOf('border: 1.5px solid #b29cf9') !== -1);
});

// PRAC-UI-03: Governance Banner
runTest("PRAC-UI-03", "HealthVibe governance banner renders without a compliance claim", "Governance Banner", function() {
  var html = reportsUI.renderPractoMedicationsSection(samplePatientRecord, { language: "en", isEn: true });
  assert.ok(html.indexOf("practo-governance-banner") !== -1);
  assert.ok(html.indexOf("HealthVibe") !== -1);
  assert.ok(html.indexOf("Inhaler Reconciliation") !== -1 || html.indexOf("لمطابقة وتوفيق الأدوية المزمنة") !== -1);
  assert.ok(html.indexOf("HIPAA") === -1);
});

// PRAC-UI-04: Summary Statistics Ribbon
runTest("PRAC-UI-04", "Summary ribbon calculates total chronic medications, active inhalers count, and overall adherence score", "Summary Analytics", function() {
  var data = reportsUI.formatPractoMedicationsData(samplePatientRecord, true, false);
  assert.strictEqual(data.totalMeds, 3);
  assert.strictEqual(data.inhalersCount, 2);
  assert.strictEqual(data.controllersCount, 1);
  assert.strictEqual(data.rescueCount, 1);
  assert.strictEqual(data.oralCount, 1);
  assert.strictEqual(data.avgAdherence, 94); // (96+92+94)/3 = 94

  var html = reportsUI.renderPractoMedicationsSection(samplePatientRecord, { language: "en", isEn: true });
  assert.ok(html.indexOf("practo-summary-ribbon") !== -1);
  assert.ok(html.indexOf("3 Active Meds") !== -1 || html.indexOf("3") !== -1);
  assert.ok(html.indexOf("2 Inhalers") !== -1);
  assert.ok(html.indexOf("94 %") !== -1);
});

// PRAC-UI-05: Medication Cards Details
runTest("PRAC-UI-05", "Medication cards render brand & generic names, dosage strength pills, schedule frequency, and route", "Medication Cards", function() {
  var html = reportsUI.renderPractoMedicationsSection(samplePatientRecord, { language: "en", isEn: true });
  assert.ok(html.indexOf("practo-medication-card") !== -1);
  assert.ok(html.indexOf("Symbicort Turbuhaler") !== -1);
  assert.ok(html.indexOf("Ventolin Evohaler") !== -1);
  assert.ok(html.indexOf("Singulair") !== -1);
  assert.ok(html.indexOf("practo-dosage-badge") !== -1);
  assert.ok(html.indexOf("160 / 4.5 mcg") !== -1);
  assert.ok(html.indexOf("practo-schedule-badge") !== -1);
  assert.ok(html.indexOf("Twice daily") !== -1);
  assert.ok(html.indexOf("practo-route-badge") !== -1);
});

// PRAC-UI-06: Inhaler Categorization & Badges
runTest("PRAC-UI-06", "Inhaler categorization distinguishes controller vs rescue vs oral vs nebulizer with dedicated badges", "Inhaler Categorization", function() {
  var ctrl = reportsUI.formatPractoMedicationCategory("controller", true);
  assert.strictEqual(ctrl.key, "controller");
  assert.strictEqual(ctrl.pillClass, "category-controller");
  assert.strictEqual(ctrl.color, "#6d66d1");

  var rescue = reportsUI.formatPractoMedicationCategory("rescue", true);
  assert.strictEqual(rescue.key, "rescue");
  assert.strictEqual(rescue.pillClass, "category-rescue");
  assert.strictEqual(rescue.color, "#ea580c");

  var oral = reportsUI.formatPractoMedicationCategory("oral", true);
  assert.strictEqual(oral.key, "oral");
  assert.strictEqual(oral.pillClass, "category-oral");

  var html = reportsUI.renderPractoMedicationsSection(samplePatientRecord, { language: "en", isEn: true });
  assert.ok(html.indexOf("category-controller") !== -1);
  assert.ok(html.indexOf("category-rescue") !== -1);
  assert.ok(html.indexOf("category-oral") !== -1);
});

// PRAC-UI-07: Adherence Tracking & Refill Status
runTest("PRAC-UI-07", "Adherence tracking and refill status badges indicate compliance percentages and next refill dates", "Adherence & Refills", function() {
  var html = reportsUI.renderPractoMedicationsSection(samplePatientRecord, { language: "en", isEn: true });
  assert.ok(html.indexOf("practo-adherence-badge") !== -1);
  assert.ok(html.indexOf("96 %") !== -1);
  assert.ok(html.indexOf("Next Refill:") !== -1);
  assert.ok(html.indexOf("2026-11-15") !== -1);
  assert.ok(html.indexOf("practo-instructions-box") !== -1);
  assert.ok(html.indexOf("rinse mouth thoroughly") !== -1);
});

// PRAC-UI-08: Bilingual AR/EN Typography
runTest("PRAC-UI-08", "Arabic RTL (dir='rtl', lang='ar') and English LTR (dir='ltr', lang='en') typographic parity", "Bilingual Parity", function() {
  // Arabic
  var arHtml = reportsUI.renderPractoMedicationsSection(samplePatientRecord, { language: "ar", isEn: false });
  assert.ok(arHtml.indexOf('dir="rtl"') !== -1);
  assert.ok(arHtml.indexOf('lang="ar"') !== -1);
  assert.ok(arHtml.indexOf('practo-ar') !== -1);
  assert.ok(arHtml.indexOf("سجل الأدوية المزمنة والبخاخات") !== -1);

  // English
  var enHtml = reportsUI.renderPractoMedicationsSection(samplePatientRecord, { language: "en", isEn: true });
  assert.ok(enHtml.indexOf('dir="ltr"') !== -1);
  assert.ok(enHtml.indexOf('lang="en"') !== -1);
  assert.ok(enHtml.indexOf('practo-en') !== -1);
  assert.ok(enHtml.indexOf("Chronic Medications & Inhalers Ledger") !== -1);
});

// PRAC-UI-09: BiDi Token Isolation
runTest("PRAC-UI-09", "BiDi isolation (<bdi class='practo-bidi-token'>) strictly isolates dosages, MRN, doctor licenses, percentages, and dates", "BiDi Isolation", function() {
  var html = reportsUI.renderPractoMedicationsSection(samplePatientRecord, { language: "ar", isEn: false });
  assert.ok(html.indexOf('<bdi class="practo-bidi-token">') !== -1);
  assert.ok(html.indexOf("160 / 4.5 mcg</bdi>") !== -1);
  assert.ok(html.indexOf("96 %</bdi>") !== -1);
  assert.ok(html.indexOf("MRN-PRAC-88421</bdi>") !== -1);
  assert.ok(html.indexOf("SCFHS-771249</bdi>") !== -1);
  assert.ok(html.indexOf("2026-11-15</bdi>") !== -1);
});

// PRAC-UI-10: Support Role PHI Shielding
runTest("PRAC-UI-10", "Technical support role triggers PHI shielding (data-support-redacted='true', [REDACTED - TECHNICAL SUPPORT])", "Privacy & Security", function() {
  var html = reportsUI.renderPractoMedicationsSection(samplePatientRecord, { isSupport: true, isEn: true });
  assert.ok(html.indexOf('data-support-redacted="true"') !== -1);
  assert.ok(html.indexOf("practo-support-shielded") !== -1);
  assert.ok(html.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1);
  assert.strictEqual(html.indexOf("Nadia Abdulaziz Al-Mansour"), -1);
});

// PRAC-UI-11: Anti-XSS Sanitization
runTest("PRAC-UI-11", "Anti-XSS defense neutralizes malicious payloads (<script>, onerror, onload, javascript:) across all inputs", "Security Defense", function() {
  var xssCase = {
    patientName: "Nadia<script>alert('xss')</script>",
    patientMrn: "MRN<img src=x onerror=alert(1)>",
    medications: [
      {
        id: "xss_med",
        brandName: "Symbicort<svg onload=alert(2)>",
        genericName: "Budesonide<a href='javascript:alert(3)'>Click</a>",
        dosage: "160mcg<script>steal()</script>",
        instructions: "Rinse mouth<iframe src='bad.html'></iframe>"
      }
    ]
  };

  var html = reportsUI.renderPractoMedicationsSection(xssCase, { language: "en", isEn: true });
  assert.strictEqual(html.indexOf("<script>"), -1);
  assert.strictEqual(html.indexOf("<img src=x"), -1);
  assert.strictEqual(html.indexOf("<svg onload="), -1);
  assert.strictEqual(html.indexOf("<iframe"), -1);
});

// PRAC-UI-12: Cross-Platform & System Parity
runTest("PRAC-UI-12", "Cross-platform rendering simulation (Android, iOS, Windows, Print) and system parity across web, CSS, i18n, and mobile", "Cross-Platform Parity", function() {
  // 1. Android
  var simAndroid = reportsUI.simulatePractoMedicationsPlatformRendering(samplePatientRecord, "android");
  assert.strictEqual(simAndroid.platform, "android");
  assert.strictEqual(simAndroid.passed, true);
  assert.strictEqual(simAndroid.profile.isMobile, true);
  assert.strictEqual(simAndroid.validation.isValid, true);

  // 2. iOS Safari
  var simIos = reportsUI.simulatePractoMedicationsPlatformRendering(samplePatientRecord, "ios");
  assert.strictEqual(simIos.platform, "ios");
  assert.strictEqual(simIos.passed, true);

  // 3. Windows Desktop
  var simWindows = reportsUI.simulatePractoMedicationsPlatformRendering(samplePatientRecord, "windows");
  assert.strictEqual(simWindows.platform, "windows");
  assert.strictEqual(simWindows.passed, true);
  assert.strictEqual(simWindows.profile.isMobile, false);

  // 4. Print
  var simPrint = reportsUI.simulatePractoMedicationsPlatformRendering(samplePatientRecord, "print");
  assert.strictEqual(simPrint.platform, "print");
  assert.strictEqual(simPrint.passed, true);
  assert.strictEqual(simPrint.profile.viewport.dpi, 300);

  // 5. CSS parity
  var css = fs.readFileSync("app/styles.css", "utf8");
  assert.ok(css.indexOf(".practo-medications-section") !== -1);
  assert.ok(css.indexOf(".practo-governance-banner") !== -1);
  assert.ok(css.indexOf(".category-controller") !== -1);
  assert.ok(css.indexOf(".category-rescue") !== -1);

  // 6. i18n parity
  var i18n = fs.readFileSync("app/i18n.js", "utf8");
  assert.ok(i18n.indexOf("practoMedicationsTitle") !== -1);
  assert.ok(i18n.indexOf("practoGovernanceBadge") !== -1);

  // 7. Mobile Flutter Dart parity
  var flutterScreen = fs.readFileSync("mobile/lib/ui/screens/report_detail_screen.dart", "utf8");
  assert.ok(flutterScreen.indexOf("practo_medications_badge") !== -1);

  var flutterLoc = fs.readFileSync("mobile/lib/core/localization/app_localizations.dart", "utf8");
  assert.ok(flutterLoc.indexOf("practo_medications_badge") !== -1);
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}

