/**
 * tests/report_healthtag_allergies_layout.test.js
 *
 * HealthTag™ Verified Allergies & Adverse Reactions Alert — Template & Layout Test Suite
 * Benchmark: HealthTag Digital Health Passport & Patient Safety Standard
 * Priority: P1 - Highest Priority MVP | Product / Frontend
 * 
 * Verifies:
 * 1. HTAG-AL-01: Module exports all required HealthTag allergies layout and formatting helpers.
 * 2. HTAG-AL-02: Signature HealthTag governance header banner, ISO 27001 accreditation, and demographics strip.
 * 3. HTAG-AL-03: Critical Black Box Warning banner highlighted for severe anaphylaxis risks (Penicillin / Beta-Lactams).
 * 4. HTAG-AL-04: Allergy card architecture with allergen name, category icon, severity badge, reaction, and contraindications.
 * 5. HTAG-AL-05: Three distinct warning severity tiers (Severe crimson #dc2626, Moderate orange #ea580c, Mild amber #d97706).
 * 6. HTAG-AL-06: Safe NKDA (No Known Drug Allergies) state renders verified green shield (#16a34a) and safe notice.
 * 7. HTAG-AL-07: Summary statistics ribbon aggregates total allergies, drug alerts, and food/contact allergens.
 * 8. HTAG-AL-08: Arabic RTL (dir="rtl", lang="ar", Cairo/Tajawal) and English LTR (dir="ltr", lang="en", Inter/Roboto) parity.
 * 9. HTAG-AL-09: BiDi isolation (<bdi class="healthtag-bidi-token">) isolates MRN, doctor licenses, and dates.
 * 10. HTAG-AL-10: Technical support role triggers PHI shielding (data-support-redacted="true", [REDACTED - TECHNICAL SUPPORT]).
 * 11. HTAG-AL-11: Anti-XSS defense neutralizes malicious script payloads across all allergen inputs.
 * 12. HTAG-AL-12: Cross-platform rendering simulation (Android, iOS, Windows, Print) and system parity across web, CSS, i18n, and mobile.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

if (typeof window === "undefined") {
  global.window = {};
}
if (typeof document === "undefined") {
  global.document = {
    createElement: function(tag) {
      return { tagName: tag, innerHTML: "", style: {}, setAttribute: function() {}, appendChild: function() {} };
    }
  };
}

var reportsUI = require("../app/modules/reports/reports-ui.js");

var samplePatientWithAllergies = {
  patientId: "patient_htag_allergy_01",
  patientName: "نادية عبد العزيز المنصور",
  patientNameEn: "Nadia Abdulaziz Al-Mansour",
  patientMrn: "MRN-HTAG-88421",
  allergies: [
    {
      id: "al_01",
      allergenName: "بنسلين ومشتقات البيتالاكتام",
      allergenNameEn: "Penicillin G & Beta-Lactams",
      category: "drug",
      severity: "severe",
      reaction: "صدمة تأقية فورية، انقباض شعبي حاد، ووذمة وعائية في الحنجرة.",
      reactionEn: "Immediate Anaphylactic Shock, Severe Bronchospasm, and Laryngeal Edema.",
      contraindications: "يمنع الأموكسيسيلين، الأمبيسيلين، الأوجمنتين، وسيفالوسبورين الجيل الأول منعاً باتاً.",
      contraindicationsEn: "Strict avoidance: Amoxicillin, Ampicillin, Augmentin, and 1st gen Cephalosporins.",
      diagnosedDate: "2024-05-12",
      verifiedByDoctor: "د. طارق الغامدي",
      verifiedByDoctorEn: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "SCFHS-771249",
      isAnaphylaxisRisk: true
    },
    {
      id: "al_02",
      allergenName: "أسبرين ومضادات الالتهاب غير الستيرويدية",
      allergenNameEn: "Aspirin & NSAIDs",
      category: "drug",
      severity: "moderate",
      reaction: "تفاقم تنفسي حاد ناجم عن الأسبرين (AERD) ونوبة ربو حادة.",
      reactionEn: "Aspirin-Exacerbated Respiratory Disease (AERD) & acute bronchospasm.",
      contraindications: "يمنع الإيبوبروفين، النابروكسين، الفولتارين، والبروفين.",
      contraindicationsEn: "Strict avoidance: Ibuprofen, Naproxen, Diclofenac (Voltaren).",
      diagnosedDate: "2025-01-20",
      verifiedByDoctor: "د. طارق الغامدي",
      verifiedByDoctorEn: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "SCFHS-771249",
      isAnaphylaxisRisk: false
    },
    {
      id: "al_03",
      allergenName: "الفول السوداني والمكسرات",
      allergenNameEn: "Peanuts & Tree Nuts",
      category: "food",
      severity: "severe",
      reaction: "طفح جلدي حاد وتورم شفاه مع صعوبة بلع.",
      reactionEn: "Acute urticaria, lip angioedema, and dysphagia.",
      contraindications: "تجنب تام لجميع الأطعمة المحتوية على الفول السوداني وآثار المكسرات.",
      contraindicationsEn: "Strict avoidance of all peanut oils and tree nut traces.",
      diagnosedDate: "2023-11-10",
      verifiedByDoctor: "د. طارق الغامدي",
      verifiedByDoctorEn: "Dr. Tariq Al-Ghamdi, MD, FCCP",
      doctorLicense: "SCFHS-771249",
      isAnaphylaxisRisk: true
    }
  ]
};

var samplePatientNkda = {
  patientId: "patient_htag_safe_02",
  patientName: "عمر خالد الدوسري",
  patientNameEn: "Omar Khaled Al-Dossari",
  patientMrn: "MRN-HTAG-10022",
  isNkda: true,
  hasDocumentedAllergies: false,
  allergies: []
};

var testsPassed = 0;
var totalTests = 12;

function runTest(testId, description, fn) {
  try {
    fn();
    console.log("  [PASS] " + testId + ": " + description);
    testsPassed++;
  } catch (err) {
    console.error("  [FAIL] " + testId + ": " + description);
    console.error("         Error: " + err.message);
    throw err;
  }
}

console.log("\n===============================================================================");
console.log(" HealthVibe Verified Allergies Alert — Template & Layout Test Suite (12 Tests) ");
console.log("===============================================================================\n");

// HTAG-AL-01: Module exports verification
runTest("HTAG-AL-01", "ReportsUI exports all required HealthVibe allergies layout and formatting helpers", function() {
  assert.strictEqual(typeof reportsUI.renderHealthTagAllergiesSection, "function");
  assert.strictEqual(typeof reportsUI.formatHealthTagAllergiesData, "function");
  assert.strictEqual(typeof reportsUI.formatHealthTagAllergySeverity, "function");
  assert.strictEqual(typeof reportsUI.formatHealthTagAllergyCategory, "function");
  assert.strictEqual(typeof reportsUI.validateHealthTagAllergiesSection, "function");
  assert.strictEqual(typeof reportsUI.simulateHealthTagAllergiesPlatformRendering, "function");
});

// HTAG-AL-02: Governance header banner & ISO 27001
runTest("HTAG-AL-02", "Signature HealthVibe governance header banner, internal privacy checklist accreditation, and demographics strip", function() {
  var html = reportsUI.renderHealthTagAllergiesSection(samplePatientWithAllergies, { isEn: false });
  assert.ok(html.indexOf("healthtag-allergies-section") !== -1, "Must contain main section container");
  assert.ok(html.indexOf("healthtag-allergy-governance-banner") !== -1, "Must contain governance banner");
  assert.ok(html.indexOf("HealthVibe") !== -1, "Must contain HealthVibe brand mark");
  assert.ok(html.indexOf("internal privacy checklist") !== -1, "Must include internal privacy checklist security accreditation");
  assert.ok(html.indexOf("healthtag-allergy-patient-strip") !== -1, "Must include demographics quick-strip");
  assert.ok(html.indexOf("MRN-HTAG-88421") !== -1, "Must render patient MRN");
});

// HTAG-AL-03: Critical Black Box Warning banner
runTest("HTAG-AL-03", "Critical Black Box Warning banner highlighted for severe anaphylaxis risks (Penicillin)", function() {
  var htmlAr = reportsUI.renderHealthTagAllergiesSection(samplePatientWithAllergies, { isEn: false });
  assert.ok(htmlAr.indexOf("healthtag-critical-blackbox-banner") !== -1, "Must contain Black Box warning banner");
  assert.ok(htmlAr.indexOf("تحذير الصندوق الأسود - Black Box Warning") !== -1, "Must render Arabic Black Box warning title");
  assert.ok(htmlAr.indexOf("صدمة تأقية") !== -1 || htmlAr.indexOf("حساسية مفرطة") !== -1, "Must explain anaphylaxis risk");

  var htmlEn = reportsUI.renderHealthTagAllergiesSection(samplePatientWithAllergies, { isEn: true });
  assert.ok(htmlEn.indexOf("CRITICAL CLINICAL WARNING (BLACK BOX ALERT)") !== -1, "Must render English Black Box warning title");
});

// HTAG-AL-04: Allergy card architecture
runTest("HTAG-AL-04", "Allergy card architecture with allergen name, category icon, severity badge, reaction, and contraindications", function() {
  var html = reportsUI.renderHealthTagAllergiesSection(samplePatientWithAllergies, { isEn: true });
  assert.ok(html.indexOf("healthtag-allergy-card") !== -1, "Must contain allergy alert cards");
  assert.ok(html.indexOf("Penicillin G &amp; Beta-Lactams") !== -1 || html.indexOf("Penicillin") !== -1, "Must render allergen name");
  assert.ok(html.indexOf("Aspirin &amp; NSAIDs") !== -1 || html.indexOf("Aspirin") !== -1, "Must render Aspirin card");
  assert.ok(html.indexOf("healthtag-reaction-box") !== -1, "Must contain observed reaction box");
  assert.ok(html.indexOf("healthtag-contraindication-box") !== -1, "Must contain prohibited contraindications box");
  assert.ok(html.indexOf("Amoxicillin") !== -1, "Must cite specific prohibited medications");
});

// HTAG-AL-05: Three distinct warning severity tiers
runTest("HTAG-AL-05", "Three distinct warning severity tiers (Severe crimson #dc2626, Moderate orange #ea580c, Mild amber #d97706)", function() {
  var sevSevere = reportsUI.formatHealthTagAllergySeverity("severe", true);
  var sevMod = reportsUI.formatHealthTagAllergySeverity("moderate", true);
  var sevMild = reportsUI.formatHealthTagAllergySeverity("mild", true);

  assert.strictEqual(sevSevere.color, "#dc2626", "Severe color must be crimson red #dc2626");
  assert.strictEqual(sevSevere.isAnaphylaxis, true, "Severe must flag anaphylaxis risk");
  assert.strictEqual(sevMod.color, "#ea580c", "Moderate color must be orange #ea580c");
  assert.strictEqual(sevMild.color, "#d97706", "Mild color must be amber #d97706");

  var html = reportsUI.renderHealthTagAllergiesSection(samplePatientWithAllergies, { isEn: true });
  assert.ok(html.indexOf("card-severity-severe") !== -1, "Must render card-severity-severe");
  assert.ok(html.indexOf("card-severity-moderate") !== -1, "Must render card-severity-moderate");
});

// HTAG-AL-06: Safe NKDA state
runTest("HTAG-AL-06", "Safe NKDA (No Known Drug Allergies) state renders verified green shield (#16a34a) and safe notice", function() {
  var htmlNkda = reportsUI.renderHealthTagAllergiesSection(samplePatientNkda, { isEn: false });
  assert.ok(htmlNkda.indexOf("healthtag-safe-nkda") !== -1, "Must apply safe NKDA container modifier");
  assert.ok(htmlNkda.indexOf("healthtag-nkda-safe-container") !== -1, "Must render NKDA safe container");
  assert.ok(htmlNkda.indexOf("لا توجد حساسية دوائية أو غذائية معروفة (NKDA)") !== -1, "Must render Arabic NKDA header");
  assert.strictEqual(htmlNkda.indexOf("healthtag-critical-blackbox-banner"), -1, "Must NOT render Black Box warning when NKDA");
});

// HTAG-AL-07: Summary statistics ribbon
runTest("HTAG-AL-07", "Summary statistics ribbon aggregates total allergies, drug alerts, and food/contact allergens", function() {
  var data = reportsUI.formatHealthTagAllergiesData(samplePatientWithAllergies, true, false);
  assert.strictEqual(data.totalAllergies, 3, "Total documented allergies must equal 3");
  assert.strictEqual(data.drugCount, 2, "Drug allergies count must equal 2");
  assert.strictEqual(data.foodCount, 1, "Food allergies count must equal 1");
  assert.strictEqual(data.severeCount, 2, "Severe allergies count must equal 2");
  assert.strictEqual(data.hasAnaphylaxisRisk, true, "Anaphylaxis flag must be true");

  var html = reportsUI.renderHealthTagAllergiesSection(samplePatientWithAllergies, { isEn: true });
  assert.ok(html.indexOf("healthtag-allergy-summary-ribbon") !== -1, "Must render summary statistics ribbon");
  assert.ok(html.indexOf("Critical Drug Allergies:") !== -1, "Must render critical drug allergies stat");
});

// HTAG-AL-08: Arabic RTL and English LTR parity
runTest("HTAG-AL-08", "Arabic RTL (dir='rtl', lang='ar', Cairo/Tajawal) and English LTR (dir='ltr', lang='en', Inter/Roboto) parity", function() {
  var htmlAr = reportsUI.renderHealthTagAllergiesSection(samplePatientWithAllergies, { isEn: false });
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Arabic mode must specify dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Arabic mode must specify lang='ar'");
  assert.ok(htmlAr.indexOf("healthtag-ar") !== -1, "Arabic mode must include healthtag-ar class");
  assert.ok(htmlAr.indexOf("Cairo") !== -1, "Arabic mode must specify Cairo font family");

  var htmlEn = reportsUI.renderHealthTagAllergiesSection(samplePatientWithAllergies, { isEn: true });
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "English mode must specify dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "English mode must specify lang='en'");
  assert.ok(htmlEn.indexOf("healthtag-en") !== -1, "English mode must include healthtag-en class");
  assert.ok(htmlEn.indexOf("Inter") !== -1, "English mode must specify Inter font family");
});

// HTAG-AL-09: BiDi isolation integrity
runTest("HTAG-AL-09", "BiDi isolation (<bdi class='healthtag-bidi-token'>) isolates MRN, doctor licenses, and dates", function() {
  var html = reportsUI.renderHealthTagAllergiesSection(samplePatientWithAllergies, { isEn: false });
  assert.ok(html.indexOf('<bdi class="healthtag-bidi-token">MRN-HTAG-88421</bdi>') !== -1, "MRN must be wrapped in <bdi>");
  assert.ok(html.indexOf('<bdi class="healthtag-bidi-token">SCFHS-771249</bdi>') !== -1, "Doctor license must be wrapped in <bdi>");
  assert.ok(html.indexOf('<bdi class="healthtag-bidi-token">2024-05-12</bdi>') !== -1, "Diagnosis date must be wrapped in <bdi>");
});

// HTAG-AL-10: Technical support PHI shielding
runTest("HTAG-AL-10", "Technical support role triggers PHI shielding (data-support-redacted='true', [REDACTED - TECHNICAL SUPPORT])", function() {
  var htmlSupport = reportsUI.renderHealthTagAllergiesSection(samplePatientWithAllergies, { isSupport: true, isEn: true });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must set data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf("healthtag-support-shielded") !== -1, "Must add healthtag-support-shielded class");
  assert.ok(htmlSupport.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Must shield patient name and clinician info");
});

// HTAG-AL-11: Anti-XSS defense
runTest("HTAG-AL-11", "Anti-XSS defense neutralizes malicious script payloads across all allergen inputs", function() {
  var xssCase = {
    patientName: 'Malicious<script>alert(1)</script>',
    patientMrn: 'MRN<img src=x onerror=alert(2)>',
    allergies: [
      {
        id: "xss_1",
        allergenName: 'Poison Pill<svg onload=alert(3)>',
        category: "drug",
        severity: "severe",
        reaction: 'Severe shock<iframe src="evil.com">',
        contraindications: 'Do not take<a href="javascript:steal()">',
        diagnosedDate: "2026-10-31<script>",
        doctorLicense: "HACK<script>"
      }
    ]
  };

  var html = reportsUI.renderHealthTagAllergiesSection(xssCase, { isEn: true });
  assert.strictEqual(html.indexOf("<script>"), -1, "Must neutralize <script> tags");
  assert.strictEqual(html.indexOf("<img src=x"), -1, "Must neutralize <img> tags with onerror");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "Must neutralize <svg onload> tags");
  assert.strictEqual(html.indexOf("<iframe"), -1, "Must neutralize <iframe> tags");
  assert.strictEqual(html.indexOf('href="javascript:'), -1, "Must neutralize javascript: hrefs");
});

// HTAG-AL-12: Cross-platform simulation and system parity
runTest("HTAG-AL-12", "Cross-platform rendering simulation (Android, iOS, Windows, Print) and system parity across web, CSS, i18n, and mobile", function() {
  // 1. Cross-platform simulations
  var platforms = ["android", "ios", "windows", "print"];
  for (var i = 0; i < platforms.length; i++) {
    var p = platforms[i];
    var sim = reportsUI.simulateHealthTagAllergiesPlatformRendering(samplePatientWithAllergies, p);
    assert.strictEqual(sim.platform, p, "Platform must match " + p);
    assert.strictEqual(sim.success, true, "Simulation must succeed for " + p);
    assert.strictEqual(sim.passed, true, "Simulation must pass for " + p);
    assert.strictEqual(sim.hasNoScriptLeak, true, "No script leak for " + p);
    assert.strictEqual(sim.hasBidiIntegrity, true, "BiDi integrity for " + p);
  }

  // 2. CSS verification
  var cssPath = path.join(__dirname, "..", "app", "styles.css");
  var css = fs.readFileSync(cssPath, "utf8");
  assert.ok(css.indexOf(".healthtag-allergies-section") !== -1, "styles.css must contain .healthtag-allergies-section");
  assert.ok(css.indexOf(".healthtag-critical-blackbox-banner") !== -1, "styles.css must contain .healthtag-critical-blackbox-banner");
  assert.ok(css.indexOf(".healthtag-allergy-card") !== -1, "styles.css must contain .healthtag-allergy-card");
  assert.ok(css.indexOf(".healthtag-contraindication-box") !== -1, "styles.css must contain .healthtag-contraindication-box");

  // 3. i18n translation parity
  var i18nPath = path.join(__dirname, "..", "app", "i18n.js");
  var i18n = fs.readFileSync(i18nPath, "utf8");
  assert.ok(i18n.indexOf("healthtagAllergiesTitle") !== -1, "i18n must contain healthtagAllergiesTitle");
  assert.ok(i18n.indexOf("healthtagCriticalBannerTitle") !== -1, "i18n must contain healthtagCriticalBannerTitle");
  assert.ok(i18n.indexOf("healthtagNkdaTitle") !== -1, "i18n must contain healthtagNkdaTitle");

  // 4. Mobile screen parity
  var mobilePath = path.join(__dirname, "..", "mobile", "lib", "ui", "screens", "report_detail_screen.dart");
  var mobile = fs.readFileSync(mobilePath, "utf8");
  assert.ok(mobile.indexOf("healthtag_allergies_badge") !== -1, "mobile screen must contain healthtag_allergies_badge");

  var mobileL10nPath = path.join(__dirname, "..", "mobile", "lib", "core", "localization", "app_localizations.dart");
  var mobileL10n = fs.readFileSync(mobileL10nPath, "utf8");
  assert.ok(mobileL10n.indexOf("healthtag_allergies_badge") !== -1, "mobile l10n must contain healthtag_allergies_badge");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

