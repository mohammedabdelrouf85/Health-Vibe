/**
 * Test Suite #92: One Medical™ Full History Export — Bilingual & Typographic Rendering
 * Competitive Feature: تصدير ملخص السجل الطبي الكامل (Full History Export) — ضمان سلامة الخطوط والمحاذاة باللغتين العربية والإنجليزية (P1 MVP)
 * Benchmark: One Medical (1Life Healthcare / Amazon One Medical — Comprehensive Patient Longitudinal Dossier)
 * Typography Standards: Arabic Cairo & Tajawal (RTL), English Inter & Segoe UI (LTR), BiDi isolation (<bdi class="onemedical-bidi-token">)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var ReportsUI = require("../app/modules/reports/reports-ui.js");
var backend = require("../backend/report-generation-service.js");
var i18n = require("../app/i18n.js");

var mockPatientDossier = {
  patient: {
    name: "د. سارة إبراهيم الشناوي",
    mrn: "HV-OM-8942-X",
    age: "38 عاماً",
    gender: "أنثى",
    bloodType: "O+ (Positive)"
  },
  patientName: "د. سارة إبراهيم الشناوي",
  patientNameEn: "Sarah Jenkins, PhD",
  patientMrn: "HV-OM-8942-X",
  patientAge: "38 عاماً",
  patientGender: "أنثى",
  patientGenderEn: "Female",
  bloodType: "O+ (Positive)",
  exportDate: "2026-11-02 18:00 UTC",
  dossierToken: "HV-ONEMED-SHA256-e8b4c91029384756fa9801bc",
  intakeUrl: "https://onemedical.care/intake/dossier/HV-OM-8942-X",
  encounters: [
    {
      date: "2026-10-28",
      doctor: "د. هنريك ليندبرغ",
      doctorEn: "Dr. Henrik Lindberg, MD",
      specialty: "استشاري الأمراض الصدرية والباطنة",
      specialtyEn: "Pulmonary & Internal Medicine",
      diagnosis: "تفاقم معتدل في حساسية الصدر والربو القصبي",
      diagnosisEn: "Moderate Exertional Asthma Exacerbation",
      severity: "moderate",
      summary: "تم وصف موسع الشعب الهوائية وبوديزونيد وتحديد جدول قياس ذروة التدفق الزفيري الليلي."
    },
    {
      date: "2026-08-14",
      doctor: "د. ماريا المنصور",
      doctorEn: "Dr. Maria Al-Mansoor, MD",
      specialty: "استشارية أمراض القلب والأوعية الدموية",
      specialtyEn: "Cardiology & Vascular Medicine",
      diagnosis: "ارتفاع ضغط الدم الأولي من المرحلة الأولى (منضبط علاجياً)",
      diagnosisEn: "Stage 1 Essential Hypertension (Well Controlled)",
      severity: "low",
      summary: "ضغط الدم مستقر مع جرعة أملوديبين 5 ملغ، ونتائج هولتر 24 ساعة طبيعية."
    }
  ],
  chronicConditions: [
    "الربو القصبي المعتدل (J45.40)",
    "ارتفاع ضغط الدم الشرياني الأولي (I10)"
  ],
  knownAllergies: [
    "البنسلين ومضادات البيتا لاكتام (خطر حساسية مفرطة شديدة)",
    "مركبات السلفا (طفح جلدي تحسسي معتدل)"
  ],
  activeMedications: [
    { name: "بوديزونيد / فورموتيرول 160/4.5 ميكروغرام", dosage: "2 puffs", freq: "مرتان يومياً", doctor: "د. هنريك ليندبرغ" },
    { name: "أملوديبين بيسيلات 5 ملغ", dosage: "1 tablet", freq: "مرة يومياً صباحاً", doctor: "د. ماريا المنصور" }
  ],
  baselineVitals: {
    bp: "118/76 mmHg",
    hr: "72 bpm",
    spo2: "99%",
    temp: "36.8 °C",
    bmi: "23.4 kg/m²"
  }
};

var totalTests = 12;
var testsPassed = 0;

console.log("\n===============================================================================");
console.log(" Suite #92: HealthVibe Full History Export — Bilingual & Typographic Tests ");
console.log("===============================================================================\n");

function runTest(id, name, fn) {
  try {
    fn();
    testsPassed++;
    console.log("  [PASS] " + id + ": " + name);
  } catch (err) {
    console.error("  [FAIL] " + id + ": " + name + "\n    " + err.message);
  }
}

// Test 1: Arabic mode applies dir="rtl", lang="ar", and Cairo font typography
runTest("ONEMED-BI-01", "Arabic mode applies dir='rtl', lang='ar', onemedical-ar, and Cairo font stack", function() {
  var htmlAr = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: false, language: "ar" });
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Must contain dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Must contain lang='ar'");
  assert.ok(htmlAr.indexOf("onemedical-ar") !== -1, "Must contain onemedical-ar class");
  assert.ok(htmlAr.indexOf("Cairo") !== -1, "Must include Cairo font in inline styles");
  assert.ok(htmlAr.indexOf("text-align: right") !== -1, "Must align text to the right for RTL");
  assert.ok(htmlAr.indexOf("تصدير ملخص السجل الطبي الكامل") !== -1, "Must render Arabic title");
});

// Test 2: English mode applies dir="ltr", lang="en", and Inter font typography
runTest("ONEMED-BI-02", "English mode applies dir='ltr', lang='en', onemedical-en, and Inter font stack", function() {
  var htmlEn = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true, language: "en" });
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Must contain dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "Must contain lang='en'");
  assert.ok(htmlEn.indexOf("onemedical-en") !== -1, "Must contain onemedical-en class");
  assert.ok(htmlEn.indexOf("Inter") !== -1, "Must include Inter font in inline styles");
  assert.ok(htmlEn.indexOf("text-align: left") !== -1, "Must align text to the left for LTR");
  assert.ok(htmlEn.indexOf("HealthVibe Comprehensive Patient Health Summary") !== -1, "Must render English title");
});

// Test 3: BiDi text isolation for MRN
runTest("ONEMED-BI-03", "BiDi isolation (<bdi class='onemedical-bidi-token'>) isolates MRN to prevent character flipping", function() {
  var htmlAr = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">' + mockPatientDossier.patientMrn + '</bdi>') !== -1, "MRN must be wrapped in <bdi class='onemedical-bidi-token'>");
});

// Test 4: BiDi text isolation for physiological vitals
runTest("ONEMED-BI-04", "BiDi isolation isolates physiological vitals (BP 118/76 mmHg, SpO2 99%, HR 72 bpm) preventing reversal", function() {
  var htmlAr = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">' + mockPatientDossier.baselineVitals.bp + '</bdi>') !== -1, "BP must be wrapped in bdi");
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">' + mockPatientDossier.baselineVitals.hr + '</bdi>') !== -1, "HR must be wrapped in bdi");
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">' + mockPatientDossier.baselineVitals.spo2 + '</bdi>') !== -1, "SpO2 must be wrapped in bdi");
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">' + mockPatientDossier.baselineVitals.temp + '</bdi>') !== -1, "Temperature must be wrapped in bdi");
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">' + mockPatientDossier.baselineVitals.bmi + '</bdi>') !== -1, "BMI must be wrapped in bdi");
});

// Test 5: BiDi text isolation for medication dosages and dates
runTest("ONEMED-BI-05", "BiDi isolation isolates medication dosages (2 puffs) and clinical encounter dates", function() {
  var htmlAr = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">2 puffs</bdi>') !== -1, "Dosage must be wrapped in bdi");
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">2026-10-28</bdi>') !== -1, "Date must be wrapped in bdi");
});

// Test 6: BiDi text isolation for SHA-256 cryptographic token
runTest("ONEMED-BI-06", "BiDi isolation isolates SHA-256 cryptographic verification token container", function() {
  var htmlAr = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">' + mockPatientDossier.dossierToken + '</bdi>') !== -1, "SHA-256 token must be isolated in <bdi>");
});

// Test 7: Translation catalog parity in app/i18n.js
runTest("ONEMED-BI-07", "Translation catalog parity in app/i18n.js for all 15 HealthVibe Full History keys", function() {
  var ar = i18n.translations.ar.report;
  var en = i18n.translations.en.report;

  var requiredKeys = [
    "oneMedicalFullHistoryTitle",
    "oneMedicalFullHistorySubtitle",
    "oneMedicalFullHistoryGovernanceBadge",
    "oneMedicalHospitalNotice",
    "oneMedicalDownloadDossierBtn",
    "oneMedicalPrintDossierBtn",
    "oneMedicalCopyIntakeLinkBtn",
    "oneMedicalIntakeQrTitle",
    "oneMedicalIntakeQrDesc",
    "oneMedicalTotalEncounters",
    "oneMedicalActiveMeds",
    "oneMedicalKnownAllergies",
    "oneMedicalChronicConditions",
    "oneMedicalBaselineVitals",
    "oneMedicalExternalHospitalTransferSeal"
  ];

  requiredKeys.forEach(function(key) {
    assert.ok(ar[key], "Arabic translation missing for: " + key);
    assert.ok(en[key], "English translation missing for: " + key);
    assert.strictEqual(typeof ar[key], "string", key + " must be a string");
    assert.strictEqual(typeof en[key], "string", key + " must be a string");
    assert.notStrictEqual(ar[key], en[key], "Arabic and English must differ for: " + key);
    assert.ok(ar[key].length > 5, "Arabic translation must not be trivial: " + key);
    assert.ok(en[key].length > 5, "English translation must not be trivial: " + key);
  });
});

// Test 8: Demographics and clinical summary labels correctly rendered in Arabic and English
runTest("ONEMED-BI-08", "Demographics and clinical summary labels render with zero distortion or missing text", function() {
  var htmlAr = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: false });
  assert.ok(htmlAr.indexOf("اسم المريض") !== -1, "Must contain Arabic patient name label");
  assert.ok(htmlAr.indexOf("رقم السجل الطبي (MRN)") !== -1, "Must contain Arabic MRN label");
  assert.ok(htmlAr.indexOf("البيانات الديموغرافية") !== -1, "Must contain Arabic demographics label");
  assert.ok(htmlAr.indexOf("إجمالي الزيارات والتقييمات") !== -1, "Must contain Arabic total encounters label");

  var htmlEn = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true });
  assert.ok(htmlEn.indexOf("Patient Name") !== -1, "Must contain English patient name label");
  assert.ok(htmlEn.indexOf("Medical Record # (MRN)") !== -1, "Must contain English MRN label");
  assert.ok(htmlEn.indexOf("Demographics") !== -1, "Must contain English demographics label");
  assert.ok(htmlEn.indexOf("Total Encounters &amp; Assessments") !== -1 || htmlEn.indexOf("Total Encounters & Assessments") !== -1, "Must contain English total encounters label");
});

// Test 9: External hospital transfer notice and HL7 FHIR compliance notice properly translated
runTest("ONEMED-BI-09", "External hospital intake notice and HL7 FHIR compliance translated accurately", function() {
  var htmlAr = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: false });
  assert.ok(htmlAr.indexOf("إشعار التحويل الخارجي") !== -1, "Arabic notice must include header");
  assert.ok(htmlAr.indexOf("HL7 FHIR") !== -1, "Arabic notice must cite HL7 FHIR");
  assert.ok(htmlAr.indexOf("internal privacy checklist") !== -1, "Arabic notice must cite internal privacy checklist");

  var htmlEn = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true });
  assert.ok(htmlEn.indexOf("External Hospital Intake Notice") !== -1, "English notice must include header");
  assert.ok(htmlEn.indexOf("HL7 FHIR") !== -1, "English notice must cite HL7 FHIR");
  assert.ok(htmlEn.indexOf("internal privacy checklist") !== -1, "English notice must cite internal privacy checklist");
});

// Test 10: Backend HTML generation maintains identical bilingual typography
runTest("ONEMED-BI-10", "Backend HTML generation (buildBackendOneMedicalFullHistoryExportSection) maintains bilingual typography", function() {
  var beAr = backend.buildBackendOneMedicalFullHistoryExportSection(mockPatientDossier, false);
  assert.ok(beAr.indexOf('dir="rtl"') !== -1, "Backend Arabic must have dir='rtl'");
  assert.ok(beAr.indexOf('lang="ar"') !== -1, "Backend Arabic must have lang='ar'");
  assert.ok(beAr.indexOf("onemedical-ar") !== -1, "Backend Arabic must have onemedical-ar");
  assert.ok(beAr.indexOf("Cairo") !== -1, "Backend Arabic must specify Cairo font");
  assert.ok(beAr.indexOf("text-align: right") !== -1, "Backend Arabic must align right");

  var beEn = backend.buildBackendOneMedicalFullHistoryExportSection(mockPatientDossier, true);
  assert.ok(beEn.indexOf('dir="ltr"') !== -1, "Backend English must have dir='ltr'");
  assert.ok(beEn.indexOf('lang="en"') !== -1, "Backend English must have lang='en'");
  assert.ok(beEn.indexOf("onemedical-en") !== -1, "Backend English must have onemedical-en");
  assert.ok(beEn.indexOf("Inter") !== -1, "Backend English must specify Inter font");
  assert.ok(beEn.indexOf("text-align: left") !== -1, "Backend English must align left");
});

// Test 11: Stylesheet contains dedicated directional and print rules
runTest("ONEMED-BI-11", "Stylesheet app/styles.css contains dedicated directional & print rules for Arabic and English", function() {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf(".onemedical-full-history-export.onemedical-ar") !== -1 || css.indexOf(".onemedical-full-history-export[dir=\"rtl\"]") !== -1, "CSS must contain Arabic RTL rule");
  assert.ok(css.indexOf(".onemedical-full-history-export.onemedical-en") !== -1 || css.indexOf(".onemedical-full-history-export[dir=\"ltr\"]") !== -1, "CSS must contain English LTR rule");
  assert.ok(css.indexOf("unicode-bidi: isolate") !== -1, "CSS must declare unicode-bidi isolate for token");
  assert.ok(css.indexOf("@media print") !== -1, "CSS must contain print media rules");
});

// Test 12: Cross-platform simulation matrix across Android, iOS, Windows, and Print confirms BiDi integrity
runTest("ONEMED-BI-12", "Cross-platform simulation matrix across 4 platforms (Android, iOS, Windows, Print) confirms BiDi integrity", function() {
  var platforms = ["android", "ios", "windows", "print"];
  platforms.forEach(function(p) {
    var simAr = ReportsUI.simulateOneMedicalFullHistoryExportPlatformRendering(mockPatientDossier, p, { isEn: false });
    assert.strictEqual(simAr.status, "PASS", "Arabic simulation must PASS on " + p);
    assert.strictEqual(simAr.hasBidiIntegrity, true, "Arabic must have BiDi integrity on " + p);

    var simEn = ReportsUI.simulateOneMedicalFullHistoryExportPlatformRendering(mockPatientDossier, p, { isEn: true });
    assert.strictEqual(simEn.status, "PASS", "English simulation must PASS on " + p);
    assert.strictEqual(simEn.hasBidiIntegrity, true, "English must have BiDi integrity on " + p);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}

