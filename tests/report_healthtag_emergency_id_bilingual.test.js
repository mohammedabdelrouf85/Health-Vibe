/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #102: HealthTag™ Fast Emergency Health ID — Bilingual & Typographic Tests
 *
 * Benchmark: HealthTag (HealthTag Medical Pass / Emergency Health ID / Fast Triage Pass)
 * Standards: Arabic RTL (Cairo/Tajawal), English LTR (Inter/Roboto), BiDi Isolation,
 *            100% Translation Catalog Parity, Dual-Mode Typography & Laser Print Alignment
 * Priority: P1 Highest MVP | Product / Frontend | Arabic/English Rendering
 *
 * Verifies:
 * 1. HT-BI-01: Arabic mode applies dir='rtl', lang='ar', healthtag-emergency-id-ar, Cairo font typography, and right alignment.
 * 2. HT-BI-02: English mode applies dir='ltr', lang='en', healthtag-emergency-id-en, Inter font typography, and left alignment.
 * 3. HT-BI-03: BiDi isolation strictly isolates Emergency Contact Phone Number (+20 100 123 4567) preventing reversal in RTL.
 * 4. HT-BI-04: BiDi isolation strictly isolates Blood Type (O+, A-, B+, AB+) preventing sign flipping.
 * 5. HT-BI-05: BiDi isolation strictly isolates Patient MRN (HV-HT-9921-X) and Emergency ID (HT-EMERG-...).
 * 6. HT-BI-06: BiDi isolation strictly isolates Cryptographic Triage Token (HT-TRIAGE-...).
 * 7. HT-BI-07: BiDi isolation strictly isolates Medication Dosages and Units (20 Units SC, 160/4.5mcg, 2 puffs BID).
 * 8. HT-BI-08: Translation catalog parity in app/i18n.js for all 15 HealthTag Emergency ID keys with zero missing keys.
 * 9. HT-BI-09: Backend HTML generation (buildBackendHealthTagEmergencyIdSection) maintains full bilingual typography and BiDi isolation.
 * 10. HT-BI-10: Mobile app Flutter localization contains emergency ID badge and watermark entries in AR and EN.
 * 11. HT-BI-11: Stylesheet app/styles.css contains dedicated directional rules, card border alignments, and @media print rules.
 * 12. HT-BI-12: Cross-platform simulation matrix across 4 platforms (Android, iOS, Windows, Print) confirms BiDi and typography integrity in both AR and EN.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

// Mock browser globals for reports-ui.js
if (typeof window === "undefined") {
  global.window = {};
}
if (typeof document === "undefined") {
  global.document = {
    createElement: function (tag) {
      return { tagName: tag, innerHTML: "", style: {}, setAttribute: function () {}, appendChild: function () {} };
    }
  };
}

var reportsUI = require("../app/modules/reports/reports-ui.js");
var backendService = require("../backend/report-generation-service.js");
var i18n = require("../app/i18n.js");

var passedCount = 0;
var totalCount = 0;

function runTest(testId, description, fn) {
  totalCount++;
  try {
    fn();
    passedCount++;
    console.log("  [PASS] " + testId + ": " + description);
  } catch (err) {
    console.error("  [FAIL] " + testId + ": " + description);
    console.error("         Error: " + err.message);
    throw err;
  }
}

console.log("===============================================================================");
console.log(" Suite #102: HealthVibe Fast Emergency ID — Bilingual & Typographic Tests ");
console.log(" Benchmark: HealthVibe | Priority: P1 Highest MVP | Node v8.11.1");
console.log("===============================================================================\n");

var mockEmergencyBilingualData = {
  reportId: "REP-EMERG-9921",
  emergencyId: "HT-EMERG-9921-ALPHA",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-HT-9921-X",
  age: "38 عاماً",
  gender: "أنثى",
  genderEn: "Female",
  bloodType: "O+",
  allergies: [
    { name: "Penicillin (Severe Anaphylaxis Risk)", severity: "CRITICAL", isCritical: true },
    { name: "Peanuts & Tree Nuts", severity: "HIGH", isCritical: true }
  ],
  chronicConditions: [
    "Severe Bronchial Asthma (Steroid-Dependent)",
    "Type 1 Diabetes Mellitus (Insulin-Dependent)"
  ],
  criticalMedications: [
    "Insulin Glargine 20 Units SC at Bedtime",
    "Budesonide/Formoterol 160/4.5mcg Inhaler 2 puffs BID"
  ],
  emergencyContactName: "أحمد المنشاوي",
  emergencyContactRelation: "الزوج",
  emergencyContactPhone: "+20 100 123 4567",
  primaryDoctorName: "د. كريم فؤاد (استشاري الأمراض الصدرية)",
  referenceHospital: "مستشفيات جامعة القاهرة التخصصية (قصر العيني)",
  triageToken: "HT-TRIAGE-TOKEN-REP-EMERG-9921"
};

// HT-BI-01: Arabic mode verification
runTest("HT-BI-01", "Arabic mode applies dir='rtl', lang='ar', healthtag-emergency-id-ar, Cairo font typography, and right alignment", function () {
  var htmlAr = reportsUI.renderHealthTagEmergencyIdSection(mockEmergencyBilingualData, { isEn: false });
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Arabic mode must apply dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Arabic mode must apply lang='ar'");
  assert.ok(htmlAr.indexOf("healthtag-emergency-id-ar") !== -1, "Must attach healthtag-emergency-id-ar class");
  assert.ok(htmlAr.indexOf("Cairo") !== -1, "Must specify Cairo font stack");
  assert.ok(htmlAr.indexOf("text-align: right") !== -1, "Must align text to right");
  assert.ok(htmlAr.indexOf("بطاقة الطوارئ الطبية السريعة") !== -1, "Arabic title must appear");
  assert.ok(htmlAr.indexOf("فصيلة الدم") !== -1, "Arabic blood type label must appear");
});

// HT-BI-02: English mode verification
runTest("HT-BI-02", "English mode applies dir='ltr', lang='en', healthtag-emergency-id-en, Inter font typography, and left alignment", function () {
  var htmlEn = reportsUI.renderHealthTagEmergencyIdSection(mockEmergencyBilingualData, { isEn: true });
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "English mode must apply dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "English mode must apply lang='en'");
  assert.ok(htmlEn.indexOf("healthtag-emergency-id-en") !== -1, "Must attach healthtag-emergency-id-en class");
  assert.ok(htmlEn.indexOf("Inter") !== -1, "Must specify Inter font stack");
  assert.ok(htmlEn.indexOf("text-align: left") !== -1, "Must align text to left");
  assert.ok(htmlEn.indexOf("HealthVibe Emergency Health ID") !== -1, "English title must appear");
  assert.ok(htmlEn.indexOf("Blood Type") !== -1, "English blood type label must appear");
});

// HT-BI-03: BiDi isolation strictly isolates Emergency Contact Phone Number
runTest("HT-BI-03", "BiDi isolation strictly isolates Emergency Contact Phone Number (+20 100 123 4567) preventing reversal in RTL", function () {
  var htmlAr = reportsUI.renderHealthTagEmergencyIdSection(mockEmergencyBilingualData, { isEn: false });
  assert.ok(
    htmlAr.indexOf('<bdi class="healthtag-bidi-token">' + mockEmergencyBilingualData.emergencyContactPhone + '</bdi>') !== -1,
    "Emergency contact phone number must be wrapped in <bdi class='healthtag-bidi-token'>"
  );
});

// HT-BI-04: BiDi isolation strictly isolates Blood Type
runTest("HT-BI-04", "BiDi isolation strictly isolates Blood Type (O+, A-, B+, AB+) preventing sign flipping", function () {
  var htmlAr = reportsUI.renderHealthTagEmergencyIdSection(mockEmergencyBilingualData, { isEn: false });
  assert.ok(
    htmlAr.indexOf('<bdi class="healthtag-bidi-token">' + mockEmergencyBilingualData.bloodType + '</bdi>') !== -1,
    "Blood type must be wrapped in <bdi class='healthtag-bidi-token'>"
  );
});

// HT-BI-05: BiDi isolation strictly isolates Patient MRN and Emergency ID
runTest("HT-BI-05", "BiDi isolation strictly isolates Patient MRN (HV-HT-9921-X) and Emergency ID (HT-EMERG-...)", function () {
  var htmlAr = reportsUI.renderHealthTagEmergencyIdSection(mockEmergencyBilingualData, { isEn: false });
  assert.ok(
    htmlAr.indexOf('<bdi class="healthtag-bidi-token">' + mockEmergencyBilingualData.patientMrn + '</bdi>') !== -1,
    "MRN must be wrapped in <bdi class='healthtag-bidi-token'>"
  );
  assert.ok(
    htmlAr.indexOf('<bdi class="healthtag-bidi-token">' + mockEmergencyBilingualData.emergencyId + '</bdi>') !== -1,
    "Emergency ID must be wrapped in <bdi class='healthtag-bidi-token'>"
  );
});

// HT-BI-06: BiDi isolation strictly isolates Cryptographic Triage Token
runTest("HT-BI-06", "BiDi isolation strictly isolates Cryptographic Triage Token (HT-TRIAGE-...)", function () {
  var htmlAr = reportsUI.renderHealthTagEmergencyIdSection(mockEmergencyBilingualData, { isEn: false });
  assert.ok(
    htmlAr.indexOf('<bdi class="healthtag-bidi-token healthtag-triage-token">' + mockEmergencyBilingualData.triageToken + '</bdi>') !== -1,
    "Triage token must be wrapped in <bdi class='healthtag-bidi-token healthtag-triage-token'>"
  );
});

// HT-BI-07: BiDi isolation strictly isolates Medication Dosages and Units
runTest("HT-BI-07", "BiDi isolation strictly isolates Medication Dosages and Units (20 Units SC, 160/4.5mcg, 2 puffs BID)", function () {
  var htmlAr = reportsUI.renderHealthTagEmergencyIdSection(mockEmergencyBilingualData, { isEn: false });
  assert.ok(
    htmlAr.indexOf('<bdi class="healthtag-bidi-token">' + mockEmergencyBilingualData.criticalMedications[0] + '</bdi>') !== -1,
    "Medication 1 must be isolated in <bdi>"
  );
  assert.ok(
    htmlAr.indexOf('<bdi class="healthtag-bidi-token">' + mockEmergencyBilingualData.criticalMedications[1] + '</bdi>') !== -1,
    "Medication 2 must be isolated in <bdi>"
  );
});

// HT-BI-08: Translation catalog parity in app/i18n.js
runTest("HT-BI-08", "Translation catalog parity in app/i18n.js for all 15 HealthVibe Emergency ID keys with zero missing keys", function () {
  assert.ok(i18n && i18n.translations, "i18n translations must exist");
  var ar = i18n.translations.ar.report;
  var en = i18n.translations.en.report;

  var requiredKeys = [
    "healthtagEmergencyTitle",
    "healthtagEmergencySubtitle",
    "healthtagEmergencyGovernanceBadge",
    "healthtagEmergencyBloodType",
    "healthtagEmergencyAllergiesAlert",
    "healthtagEmergencyChronicConditions",
    "healthtagEmergencyCriticalMeds",
    "healthtagEmergencyFamilyContact",
    "healthtagEmergencyPrimaryDoctor",
    "healthtagEmergencyNationalHotline",
    "healthtagEmergencyQrScanNotice",
    "healthtagEmergencyPrintCardBtn",
    "healthtagEmergencySaveWalletBtn",
    "healthtagEmergencyCallFamilyBtn",
    "healthtagEmergencyCallAmbulanceBtn"
  ];

  for (var i = 0; i < requiredKeys.length; i++) {
    var k = requiredKeys[i];
    assert.ok(typeof ar[k] === "string" && ar[k].length > 0, "Missing Arabic translation key: " + k);
    assert.ok(typeof en[k] === "string" && en[k].length > 0, "Missing English translation key: " + k);
  }
});

// HT-BI-09: Backend HTML generation maintains full bilingual typography and BiDi isolation
runTest("HT-BI-09", "Backend HTML generation (buildBackendHealthTagEmergencyIdSection) maintains full bilingual typography and BiDi isolation", function () {
  var backendDataAr = backendService.buildHealthTagEmergencyIdData(mockEmergencyBilingualData, false, false);
  var htmlBackendAr = backendService.buildBackendHealthTagEmergencyIdSection(backendDataAr, false);
  assert.ok(htmlBackendAr.indexOf('dir="rtl"') !== -1, "Backend Arabic HTML must apply dir='rtl'");
  assert.ok(htmlBackendAr.indexOf("healthtag-emergency-id-ar") !== -1, "Backend Arabic HTML must apply healthtag-emergency-id-ar");
  assert.ok(htmlBackendAr.indexOf("Cairo") !== -1, "Backend Arabic HTML must use Cairo font");
  assert.ok(htmlBackendAr.indexOf('<bdi class="healthtag-bidi-token">' + backendDataAr.bloodType + '</bdi>') !== -1, "Backend Arabic HTML must isolate blood type");

  var backendDataEn = backendService.buildHealthTagEmergencyIdData(mockEmergencyBilingualData, false, true);
  var htmlBackendEn = backendService.buildBackendHealthTagEmergencyIdSection(backendDataEn, true);
  assert.ok(htmlBackendEn.indexOf('dir="ltr"') !== -1, "Backend English HTML must apply dir='ltr'");
  assert.ok(htmlBackendEn.indexOf("healthtag-emergency-id-en") !== -1, "Backend English HTML must apply healthtag-emergency-id-en");
  assert.ok(htmlBackendEn.indexOf("Inter") !== -1, "Backend English HTML must use Inter font");
});

// HT-BI-10: Mobile app Flutter localization verification
runTest("HT-BI-10", "Mobile app Flutter localization contains emergency ID badge and watermark entries in AR and EN", function () {
  var flutterPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  assert.ok(fs.existsSync(flutterPath), "Flutter app_localizations.dart must exist");
  var content = fs.readFileSync(flutterPath, "utf8");

  assert.ok(content.indexOf("'healthtag_emergency_badge'") !== -1, "Must define healthtag_emergency_badge");
  assert.ok(content.indexOf("'healthtag_emergency_watermark'") !== -1, "Must define healthtag_emergency_watermark");
});

// HT-BI-11: Stylesheet contains dedicated directional rules and @media print
runTest("HT-BI-11", "Stylesheet app/styles.css contains dedicated directional rules, card border alignments, and @media print rules", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf(".healthtag-emergency-id-ar") !== -1, "Must define .healthtag-emergency-id-ar");
  assert.ok(css.indexOf(".healthtag-emergency-id-en") !== -1, "Must define .healthtag-emergency-id-en");
  assert.ok(css.indexOf(".healthtag-emergency-id-en .healthtag-allergies-card") !== -1, "Must align border in LTR");
  assert.ok(css.indexOf(".healthtag-bidi-token") !== -1, "Must define .healthtag-bidi-token");
  assert.ok(css.indexOf(".healthtag-emergency-print-watermark") !== -1, "Must define print watermark");
});

// HT-BI-12: Cross-platform simulation matrix across 4 platforms in AR and EN
runTest("HT-BI-12", "Cross-platform simulation matrix across 4 platforms (Android, iOS, Windows, Print) confirms BiDi and typography integrity in both AR and EN", function () {
  var platforms = ["android", "ios", "windows", "print"];
  var languages = ["ar", "en"];

  for (var p = 0; p < platforms.length; p++) {
    for (var l = 0; l < languages.length; l++) {
      var plat = platforms[p];
      var lang = languages[l];
      var isEn = (lang === "en");

      var sim = reportsUI.simulateHealthTagEmergencyIdPlatformRendering(mockEmergencyBilingualData, plat, {
        isEn: isEn,
        language: lang
      });

      assert.strictEqual(sim.status, "PASS", "Platform simulation for " + plat + " in " + lang + " must PASS");
      assert.strictEqual(sim.hasBidiIntegrity, true, "Platform simulation must have BiDi integrity in " + lang);
      assert.strictEqual(sim.completenessScore, 100, "Completeness score must be 100% on " + plat);
    }
  }
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

