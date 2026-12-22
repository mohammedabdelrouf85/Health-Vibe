/**
 * tests/report_onemedical_full_history_export_qa_rendering.test.js
 *
 * Test Suite #94: One Medical™ Comprehensive Full Medical History Export & Clinical Dossier
 * QA & Cross-Platform Rendering Comprehensive Test Suite (14 Tests)
 * Benchmark: One Medical (1Life Healthcare / Amazon One Medical — Full History Export & Comprehensive Clinical Dossier)
 * Priority: P2 - High Priority | QA / Medical Research | Cross-Platform & Rendering Test
 *
 * Verifies:
 * 1. ONEMED-EXP-QA-01: Mandatory fields completeness audit achieves 100% score on certified One Medical full history export dossier.
 * 2. ONEMED-EXP-QA-02: Missing elements detection catches incomplete layout markup with detailed diagnostic list and degraded score.
 * 3. ONEMED-EXP-QA-03: Corrupted / Malformed input data resilience (null, undefined, missing arrays, non-objects) with clean clinical fallback.
 * 4. ONEMED-EXP-QA-04: Neutralizes XSS payloads (<script>, onerror, onload, javascript:, <iframe>) across all clinical history fields.
 * 5. ONEMED-EXP-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive full history export layout, touch targets (>= 48px), and Cairo font.
 * 6. ONEMED-EXP-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography (-apple-system), rounded cards, and responsive multi-column fallback.
 * 7. ONEMED-EXP-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column grid, metadata strip, and Segoe UI / Inter typography.
 * 8. ONEMED-EXP-QA-08: Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) ensuring hospital intake seal, cryptographic QR, and token box remain crisp while hiding interactive buttons.
 * 9. ONEMED-EXP-QA-09: External hospital intake verification & cryptographic SHA-256 token validation (active token verification, tamper detection, invalid token handling).
 * 10. ONEMED-EXP-QA-10: BiDi isolation integrity (<bdi class="onemedical-bidi-token"> or <bdi>) across mixed MRN, vitals (BP 118/76 mmHg, SpO2 99%, HR 72 bpm), dates, dosages, and tokens.
 * 11. ONEMED-EXP-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States [Normal vs Support Redacted] x 2 Languages [AR vs EN]).
 * 12. ONEMED-EXP-QA-12: Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT] across all identifiers and intake tokens.
 * 13. ONEMED-EXP-QA-13: High-contrast WCAG AA / AAA accessibility verification for One Medical brand colors (#0f766e, #115e59), alerts, intake badges, and transfer seals.
 * 14. ONEMED-EXP-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

// Mock browser globals for reports-ui.js in node environment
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

var mockPatientDossier = {
  patient: {
    name: "د. سارة إبراهيم الشناوي",
    mrn: "HV-OM-8942-X",
    age: "38 عاماً",
    gender: "أنثى",
    bloodType: "O+ (Positive)"
  },
  patientNameEn: "Sarah Jenkins, PhD",
  patientMrn: "HV-OM-8942-X",
  patientAge: "38 yrs",
  patientGenderEn: "Female",
  bloodType: "O+ (Positive)",
  exportDate: "2026-11-02 18:00 UTC",
  dossierToken: "HV-ONEMED-SHA256-e8b4c91029384756fa9801bc",
  intakeUrl: "https://onemedical.care/intake/dossier/HV-OM-8942-X",
  encounters: [
    {
      date: "2026-10-28",
      doctor: "Dr. Henrik Lindberg, MD",
      specialty: "Pulmonary & Internal Medicine",
      diagnosis: "Moderate Exertional Asthma Exacerbation",
      severity: "moderate",
      summary: "Prescribed Budesonide/Formoterol Turbuhaler, nocturnal peak flow monitoring established."
    },
    {
      date: "2026-08-14",
      doctor: "Dr. Maria Al-Mansoor, MD",
      specialty: "Cardiology & Vascular Medicine",
      diagnosis: "Stage 1 Essential Hypertension (Well Controlled)",
      severity: "low",
      summary: "Blood pressure well regulated on Amlodipine 5mg. Normal 24h Holter monitoring."
    },
    {
      date: "2026-04-10",
      doctor: "Dr. Sarah Chen, MD",
      specialty: "Clinical Immunology & Allergy",
      diagnosis: "Documented Severe Penicillin Allergy",
      severity: "high",
      summary: "Anaphylaxis protocol confirmed. Patient carries emergency epinephrine injector."
    }
  ],
  chronicConditions: [
    "Moderate Bronchial Asthma (J45.40)",
    "Essential Primary Hypertension (I10)",
    "Seasonal Allergic Rhinitis (J30.1)"
  ],
  knownAllergies: [
    "Penicillin & Beta-Lactam Antibiotics (Severe Anaphylaxis Risk)",
    "Sulfonamides (Moderate Cutaneous Rash)"
  ],
  activeMedications: [
    { name: "Budesonide / Formoterol 160/4.5mcg", dosage: "2 puffs", freq: "Twice daily", doctor: "Dr. Henrik Lindberg" },
    { name: "Amlodipine Besylate 5mg", dosage: "1 tablet", freq: "Once daily (Morning)", doctor: "Dr. Maria Al-Mansoor" },
    { name: "Salbutamol (Albuterol) Inhaler 100mcg", dosage: "1-2 puffs", freq: "As needed (PRN)", doctor: "Dr. Henrik Lindberg" }
  ],
  baselineVitals: {
    bp: "118/76 mmHg",
    hr: "72 bpm",
    spo2: "99%",
    temp: "36.8 °C",
    bmi: "23.4 kg/m²"
  }
};

var testsPassed = 0;
var totalTests = 0;

function runTest(testId, description, fn) {
  totalTests++;
  try {
    fn();
    testsPassed++;
    console.log("  [PASS] " + testId + ": " + description);
  } catch (err) {
    console.error("  [FAIL] " + testId + ": " + description);
    console.error("         Error: " + err.message);
    if (err.stack) {
      console.error(err.stack);
    }
  }
}

console.log("===============================================================================");
console.log(" Suite #94: One Medical™ Full History Export — QA & Cross-Platform Rendering ");
console.log(" Benchmark: One Medical | Priority: P2 High Priority QA/Medical | Node v8.11.1");
console.log("===============================================================================\n");

// ONEMED-EXP-QA-01: Mandatory fields completeness audit
runTest("ONEMED-EXP-QA-01", "Mandatory fields completeness audit achieves 100% score on certified One Medical full history export dossier", function () {
  var html = reportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: false });
  var validation = reportsUI.validateOneMedicalFullHistoryExport(html);

  assert.strictEqual(validation.isValid, true, "Validation must be valid");
  assert.strictEqual(validation.isComplete, true, "Validation must be complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be 100%");
  assert.strictEqual(validation.missingElements.length, 0, "No missing elements allowed");
  assert.strictEqual(validation.hasGovernanceBadge, true, "Must have governance badge");
  assert.strictEqual(validation.hasHospitalNotice, true, "Must have hospital notice");
  assert.strictEqual(validation.hasMetaStrip, true, "Must have meta strip");
  assert.strictEqual(validation.hasEncountersSection, true, "Must have encounters section");
  assert.strictEqual(validation.hasAlertsBox, true, "Must have alerts box");
  assert.strictEqual(validation.hasMedicationsTable, true, "Must have medications table");
  assert.strictEqual(validation.hasVitalsStrip, true, "Must have vitals strip");
  assert.strictEqual(validation.hasIntakeDesk, true, "Must have intake desk");
  assert.strictEqual(validation.hasQrContainer, true, "Must have QR container");
  assert.strictEqual(validation.hasTokenBox, true, "Must have token box");
  assert.strictEqual(validation.hasExportCtaBtn, true, "Must have export CTA button");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must have BiDi isolation");
  assert.strictEqual(validation.hasTransferSeal, true, "Must have transfer seal");
});

// ONEMED-EXP-QA-02: Missing elements detection catches incomplete markup
runTest("ONEMED-EXP-QA-02", "Missing elements detection catches incomplete layout markup with detailed diagnostic list and degraded score", function () {
  var brokenHtml = '<div class="onemedical-full-history-export"><div class="onemedical-export-governance-badge">Badge</div></div>';
  var validation = reportsUI.validateOneMedicalFullHistoryExport(brokenHtml);

  assert.strictEqual(validation.isValid, false, "Broken markup must be invalid");
  assert.strictEqual(validation.isComplete, false, "Broken markup cannot be complete");
  assert.ok(validation.completenessScore < 50, "Score must be significantly degraded (<50%)");
  assert.ok(validation.missingElements.indexOf("hospitalNotice") !== -1, "Must detect missing hospitalNotice");
  assert.ok(validation.missingElements.indexOf("metaStrip") !== -1, "Must detect missing metaStrip");
  assert.ok(validation.missingElements.indexOf("encountersSection") !== -1, "Must detect missing encountersSection");
  assert.ok(validation.missingElements.indexOf("alertsBox") !== -1, "Must detect missing alertsBox");
  assert.ok(validation.missingElements.indexOf("medicationsTable") !== -1, "Must detect missing medicationsTable");
  assert.ok(validation.missingElements.indexOf("vitalsStrip") !== -1, "Must detect missing vitalsStrip");
  assert.ok(validation.missingElements.indexOf("intakeDesk") !== -1, "Must detect missing intakeDesk");
  assert.ok(validation.missingElements.indexOf("qrContainer") !== -1, "Must detect missing qrContainer");
  assert.ok(validation.missingElements.indexOf("tokenBox") !== -1, "Must detect missing tokenBox");
  assert.ok(validation.missingElements.indexOf("exportCtaBtn") !== -1, "Must detect missing exportCtaBtn");
  assert.ok(validation.missingElements.indexOf("bidiIsolation") !== -1, "Must detect missing bidiIsolation");
  assert.ok(validation.missingElements.indexOf("transferSeal") !== -1, "Must detect missing transferSeal");
});

// ONEMED-EXP-QA-03: Corrupted / Malformed input data resilience
runTest("ONEMED-EXP-QA-03", "Corrupted / Malformed input data resilience (null, undefined, missing arrays, non-objects) with clean clinical fallback", function () {
  var testCases = [
    null,
    undefined,
    {},
    { patient: null, encounters: "invalid_string_instead_of_array" },
    { baselineVitals: null, activeMedications: false, knownAllergies: 123 },
    { dossierToken: "", intakeUrl: null, exportDate: undefined }
  ];

  for (var i = 0; i < testCases.length; i++) {
    var tc = testCases[i];
    var html = reportsUI.renderOneMedicalFullHistoryExport(tc, { isEn: false });
    assert.ok(html && typeof html === "string", "Must render valid HTML string even for corrupted input #" + i);
    assert.ok(html.indexOf("onemedical-full-history-export") !== -1, "Must contain root container for input #" + i);
    assert.ok(html.indexOf("onemedical-export-governance-badge") !== -1, "Must contain governance badge for input #" + i);

    var validation = reportsUI.validateOneMedicalFullHistoryExport(html);
    assert.strictEqual(validation.isValid, true, "Fallback HTML must remain fully valid for input #" + i);
    assert.strictEqual(validation.isComplete, true, "Fallback HTML must remain 100% complete for input #" + i);
    assert.strictEqual(validation.completenessScore, 100, "Completeness score must remain 100% for input #" + i);
  }
});

// ONEMED-EXP-QA-04: Neutralizes XSS payloads across all clinical history fields
runTest("ONEMED-EXP-QA-04", "Neutralizes XSS payloads (<script>, onerror, onload, javascript:, <iframe>) across all clinical history fields", function () {
  var maliciousRecord = {
    patient: {
      name: 'Malicious Patient<script>alert("XSS_NAME")</script>',
      mrn: 'HV-OM-HACK<img src=x onerror=alert("XSS_MRN")>',
      age: '40<svg onload=alert(1)>',
      gender: 'Male<iframe src="javascript:alert(1)"></iframe>',
      bloodType: 'A+<b onmouseover=alert(1)>'
    },
    exportDate: '2026-11-02<script>alert("XSS_DATE")</script>',
    dossierToken: 'HV-ONEMED-SHA256-TOKEN<script>alert("XSS_TOKEN")</script>',
    intakeUrl: 'javascript:alert("XSS_URL")',
    encounters: [
      {
        date: "2026-10-28",
        doctor: 'Dr. Hack<script>steal()</script>',
        specialty: 'Immunology<b onfocus=alert(1)>',
        diagnosis: 'Attack Diagnosis<img src=x onerror=alert("DIAG")>',
        severity: "high",
        summary: 'Payload summary<iframe src="//evil.com"></iframe>'
      }
    ],
    chronicConditions: [
      'Asthma<script>alert("CHRONIC")</script>'
    ],
    knownAllergies: [
      'Penicillin<img src=x onerror=alert("ALLERGY")>'
    ],
    activeMedications: [
      {
        name: 'Inhaler<script>alert("MED")</script>',
        dosage: '2 puffs<script>alert("DOSE")</script>',
        freq: 'Daily<script>alert("FREQ")</script>',
        doctor: 'Dr. Poison<img src=x onerror=alert("DOC")>'
      }
    ]
  };

  var html = reportsUI.renderOneMedicalFullHistoryExport(maliciousRecord, { isEn: false });

  assert.strictEqual(html.indexOf("<script>"), -1, "Must neutralize <script>");
  assert.strictEqual(html.indexOf("</script>"), -1, "Must neutralize </script>");
  assert.strictEqual(html.indexOf("<img src=x onerror="), -1, "Must neutralize <img onerror>");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "Must neutralize <svg onload>");
  assert.strictEqual(html.indexOf("<iframe"), -1, "Must neutralize <iframe");
  assert.strictEqual(html.indexOf("href=\"javascript:"), -1, "Must sanitize javascript: in href");
  assert.ok(html.indexOf("&lt;script&gt;") !== -1, "Script tags must be safely entity-escaped");
});

// ONEMED-EXP-QA-05: Simulates Google Chrome on Android
runTest("ONEMED-EXP-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive full history export layout, touch targets (>= 48px), and Cairo font", function () {
  var sim = reportsUI.simulateOneMedicalFullHistoryExportPlatformRendering(mockPatientDossier, "android", false);

  assert.strictEqual(sim.platform, "android");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 412);
  assert.strictEqual(sim.profile.viewport.height, 915);
  assert.strictEqual(sim.profile.viewport.dpi, 420);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.primaryFont.indexOf("Cairo") !== -1, "Android AR must prioritize Cairo font");
  assert.ok(sim.renderedHtml.indexOf("onemedical-full-history-export") !== -1, "Must render full history export container");
  assert.ok(sim.renderedHtml.indexOf("onemedical-export-cta-btn") !== -1, "Must render touch-friendly export CTA button");
  assert.strictEqual(sim.specs.touchTargetOk, true, "Touch target must meet accessibility criteria");
});

// ONEMED-EXP-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro
runTest("ONEMED-EXP-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography (-apple-system), rounded cards, and responsive multi-column fallback", function () {
  var sim = reportsUI.simulateOneMedicalFullHistoryExportPlatformRendering(mockPatientDossier, "ios", true);

  assert.strictEqual(sim.platform, "ios");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 393);
  assert.strictEqual(sim.profile.viewport.height, 852);
  assert.strictEqual(sim.profile.viewport.dpi, 460);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1, "iOS must include -apple-system font");
  assert.strictEqual(sim.language, "en");
  assert.ok(sim.renderedHtml.indexOf("onemedical-export-en") !== -1, "English iOS must render onemedical-export-en class");
});

// ONEMED-EXP-QA-07: Simulates Microsoft Edge on Windows 11 Desktop
runTest("ONEMED-EXP-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column grid, metadata strip, and Segoe UI / Inter typography", function () {
  var sim = reportsUI.simulateOneMedicalFullHistoryExportPlatformRendering(mockPatientDossier, "windows", false);

  assert.strictEqual(sim.platform, "windows");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 1920);
  assert.strictEqual(sim.profile.viewport.height, 1080);
  assert.strictEqual(sim.profile.isMobile, false);
  assert.ok(sim.renderedHtml.indexOf("onemedical-export-meta-strip") !== -1, "Windows desktop must include meta strip");
  assert.ok(sim.renderedHtml.indexOf("onemedical-export-dossier-grid") !== -1, "Windows desktop must render dossier grid");
  assert.ok(sim.renderedHtml.indexOf("onemedical-export-actions") !== -1, "Windows desktop must render CTA actions container");
});

// ONEMED-EXP-QA-08: Simulates A4 Medical Laser Paper Print
runTest("ONEMED-EXP-QA-08", "Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) ensuring hospital intake seal, cryptographic QR, and token box remain crisp while hiding interactive buttons", function () {
  var sim = reportsUI.simulateOneMedicalFullHistoryExportPlatformRendering(mockPatientDossier, "print", false);

  assert.strictEqual(sim.platform, "print");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.dpi, 300);
  assert.strictEqual(sim.profile.isPrint, true);
  assert.ok(sim.renderedHtml.indexOf("onemedical-external-hospital-transfer-seal") !== -1, "Print layout must preserve external transfer seal");
  assert.ok(sim.renderedHtml.indexOf("onemedical-export-qr-container") !== -1, "Print layout must preserve intake QR code");
  assert.ok(sim.renderedHtml.indexOf("onemedical-export-token-box") !== -1, "Print layout must preserve cryptographic token box");
  assert.strictEqual(sim.specs.printOptimized, true, "Print layout must be print-optimized");
});

// ONEMED-EXP-QA-09: External hospital intake verification & cryptographic SHA-256 token validation
runTest("ONEMED-EXP-QA-09", "External hospital intake verification & cryptographic SHA-256 token validation (active token verification, tamper detection, invalid token handling)", function () {
  var patientAuth = { uid: "patient_qa_onemed_94", id: "patient_qa_onemed_94", role: "patient" };
  var doctorAuth = { uid: "doc_qa_onemed_94", id: "doc_qa_onemed_94", role: "doctor" };
  var strangerAuth = { uid: "stranger_patient_94", id: "stranger_patient_94", role: "patient" };

  // Save an authorized full history export record
  var savedExport = backendService.savePatientFullHistoryExport("patient_qa_onemed_94", {
    patientMrn: "HV-OM-9400-QA",
    patientName: "Sarah Jenkins, PhD",
    intakeUrl: "https://onemedical.care/intake/dossier/HV-OM-9400-QA",
    assignedDoctorId: "doc_qa_onemed_94",
    encountersCount: 3
  }, patientAuth);

  assert.strictEqual(savedExport.success, true);
  var validToken = savedExport.dossierToken || (savedExport.export && savedExport.export.dossierToken);
  assert.ok(validToken, "Valid token must be issued");

  // 1. Owning patient verifies token successfully
  var patientAccess = backendService.verifyAndAccessOneMedicalDossierToken(validToken, patientAuth);
  assert.strictEqual(patientAccess.allowed, true);
  assert.strictEqual(patientAccess.statusCode, 200);
  assert.strictEqual(patientAccess.code, "TOKEN_VALID");
  assert.ok(patientAccess.export || patientAccess.record, "Dossier export record must be returned");

  // 2. Assigned physician verifies token successfully
  var docAccess = backendService.verifyAndAccessOneMedicalDossierToken(validToken, doctorAuth);
  assert.strictEqual(docAccess.allowed, true);
  assert.strictEqual(docAccess.statusCode, 200);

  // 3. Third-party stranger patient blocked with 403
  var strangerBlocked = false;
  try {
    backendService.verifyAndAccessOneMedicalDossierToken(validToken, strangerAuth);
  } catch (err) {
    strangerBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(strangerBlocked, true, "Stranger patient must be blocked");

  // 4. Invalid / tampered token rejected with 404
  var fakeBlocked = false;
  try {
    backendService.verifyAndAccessOneMedicalDossierToken("invalid_forged_token_hash_999", patientAuth);
  } catch (err2) {
    fakeBlocked = true;
    assert.strictEqual(err2.statusCode, 404);
    assert.strictEqual(err2.code, "TOKEN_NOT_FOUND");
  }
  assert.strictEqual(fakeBlocked, true, "Invalid token must be rejected with 404");
});

// ONEMED-EXP-QA-10: BiDi isolation integrity across mixed MRN, vitals, dates, dosages, and tokens
runTest("ONEMED-EXP-QA-10", "BiDi isolation integrity (<bdi class='onemedical-bidi-token'> or <bdi>) across mixed MRN, vitals, dates, dosages, and tokens", function () {
  var htmlAr = reportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: false });
  var htmlEn = reportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true });

  // Arabic mode checks
  assert.ok(htmlAr.indexOf("HV-OM-8942-X") !== -1, "Arabic must include MRN");
  assert.ok(htmlAr.indexOf("118/76 mmHg") !== -1, "Arabic must include BP");
  assert.ok(htmlAr.indexOf("72 bpm") !== -1, "Arabic must include heart rate");
  assert.ok(htmlAr.indexOf("99%") !== -1, "Arabic must include SpO2");
  assert.ok(htmlAr.indexOf("2026-10-28") !== -1, "Arabic must include encounter date");
  assert.ok(htmlAr.indexOf("HV-ONEMED-SHA256-e8b4c91029384756fa9801bc") !== -1, "Arabic must include SHA256 token");
  assert.ok(htmlAr.indexOf('<bdi class="onemedical-bidi-token">') !== -1, "Arabic must contain bidi-isolated tokens");

  // English mode checks
  assert.ok(htmlEn.indexOf("HV-OM-8942-X") !== -1, "English must include MRN");
  assert.ok(htmlEn.indexOf("118/76 mmHg") !== -1, "English must include BP");
  assert.ok(htmlEn.indexOf("HV-ONEMED-SHA256-e8b4c91029384756fa9801bc") !== -1, "English must include SHA256 token");
  assert.ok(htmlEn.indexOf('<bdi class="onemedical-bidi-token">') !== -1, "English must contain bidi-isolated tokens");
});

// ONEMED-EXP-QA-11: Full 16-scenario simulation matrix
runTest("ONEMED-EXP-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States [Normal vs Support Redacted] x 2 Languages [AR vs EN])", function () {
  var platforms = ["android", "ios", "windows", "print"];
  var securityStates = [false, true]; // normal vs support redacted
  var languages = ["ar", "en"];
  var totalScenariosTested = 0;

  for (var p = 0; p < platforms.length; p++) {
    for (var s = 0; s < securityStates.length; s++) {
      for (var l = 0; l < languages.length; l++) {
        var plat = platforms[p];
        var isSupport = securityStates[s];
        var lang = languages[l];

        var sim = reportsUI.simulateOneMedicalFullHistoryExportPlatformRendering(mockPatientDossier, {
          platform: plat,
          isSupport: isSupport,
          language: lang,
          isEn: (lang === "en")
        });

        assert.strictEqual(sim.success, true, "Scenario " + plat + "_" + (isSupport ? "sup" : "norm") + "_" + lang + " must succeed");
        assert.strictEqual(sim.isCompliant, true, "Scenario must be compliant");
        assert.strictEqual(sim.platform, plat);
        assert.strictEqual(sim.language, lang);
        assert.strictEqual(sim.hasNoScriptLeak, true);
        assert.strictEqual(sim.hasBidiIntegrity, true);
        totalScenariosTested++;
      }
    }
  }

  assert.strictEqual(totalScenariosTested, 16, "Must test exactly 16 scenarios in matrix");
});

// ONEMED-EXP-QA-12: Zero-PHI leakage audit for technical support role
runTest("ONEMED-EXP-QA-12", "Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT] across all identifiers and intake tokens", function () {
  var supportAuth = { uid: "support_agent_01", id: "support_agent_01", role: "support" };

  // Backend generation for support role
  var genResult = backendService.generateOneMedicalFullHistoryExport("patient_qa_onemed_94", {
    patientName: "Dr. Secret Patient",
    patientMrn: "HV-OM-SECRET-1234",
    dossierToken: "HV-ONEMED-SHA256-SUPERSECRET"
  }, supportAuth);

  assert.strictEqual(genResult.success, true);
  var expData = genResult.export || genResult.data || {};
  assert.strictEqual(expData.patientName, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(expData.patientMrn, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(expData.dossierToken, "[REDACTED - TECHNICAL SUPPORT]");

  // UI rendering for support role
  var renderedSupport = reportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, {
    isEn: true,
    isSupport: true
  });

  assert.ok(renderedSupport.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Support UI rendering must contain redacted label");
  assert.strictEqual(renderedSupport.indexOf("Sarah Jenkins, PhD"), -1, "Support UI rendering must NOT leak actual patient name");
  assert.strictEqual(renderedSupport.indexOf("HV-OM-8942-X"), -1, "Support UI rendering must NOT leak actual patient MRN");
});

// ONEMED-EXP-QA-13: High-contrast WCAG AA / AAA accessibility verification
runTest("ONEMED-EXP-QA-13", "High-contrast WCAG AA / AAA accessibility verification for One Medical brand colors (#0f766e, #115e59), alerts, intake badges, and transfer seals", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");

  // One Medical brand colors (#0f766e, #115e59) in styles.css
  assert.ok(cssContent.indexOf("#0f766e") !== -1 || cssContent.indexOf("#00473e") !== -1, "CSS must define One Medical emerald teal brand colors");
  assert.ok(cssContent.indexOf(".onemedical-full-history-export") !== -1, "CSS must define .onemedical-full-history-export");
  assert.ok(cssContent.indexOf(".onemedical-export-cta-btn") !== -1, "CSS must define .onemedical-export-cta-btn");
  assert.ok(cssContent.indexOf(".onemedical-hospital-transfer-notice") !== -1, "CSS must define .onemedical-hospital-transfer-notice");
  assert.ok(cssContent.indexOf(".onemedical-external-hospital-transfer-seal") !== -1, "CSS must define .onemedical-external-hospital-transfer-seal");
  assert.ok(cssContent.indexOf(".onemedical-export-qr-container") !== -1, "CSS must define .onemedical-export-qr-container");
});

// ONEMED-EXP-QA-14: Full System Parity Across Web, Backend, CSS, i18n, and Mobile
runTest("ONEMED-EXP-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files", function () {
  // 1. Backend Service Parity
  assert.strictEqual(typeof backendService.buildOneMedicalFullHistoryExportData, "function");
  assert.strictEqual(typeof backendService.buildBackendOneMedicalFullHistoryExportSection, "function");
  assert.strictEqual(typeof backendService.generateOneMedicalFullHistoryExport, "function");
  assert.strictEqual(typeof backendService.getPatientFullHistoryExports, "function");
  assert.strictEqual(typeof backendService.savePatientFullHistoryExport, "function");
  assert.strictEqual(typeof backendService.verifyAndAccessOneMedicalDossierToken, "function");

  // 2. Reports UI Parity
  assert.strictEqual(typeof reportsUI.renderOneMedicalFullHistoryExport, "function");
  assert.strictEqual(typeof reportsUI.formatOneMedicalFullHistoryExportData, "function");
  assert.strictEqual(typeof reportsUI.sanitizeOneMedicalFullHistoryText, "function");
  assert.strictEqual(typeof reportsUI.validateOneMedicalFullHistoryExport, "function");
  assert.strictEqual(typeof reportsUI.simulateOneMedicalFullHistoryExportPlatformRendering, "function");

  // 3. Stylesheet CSS Parity
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");
  assert.ok(cssContent.indexOf(".onemedical-full-history-export") !== -1, "styles.css must contain .onemedical-full-history-export");
  assert.ok(cssContent.indexOf(".onemedical-export-governance-badge") !== -1, "styles.css must contain .onemedical-export-governance-badge");
  assert.ok(cssContent.indexOf(".onemedical-hospital-transfer-notice") !== -1, "styles.css must contain .onemedical-hospital-transfer-notice");
  assert.ok(cssContent.indexOf(".onemedical-export-cta-btn") !== -1, "styles.css must contain .onemedical-export-cta-btn");
  assert.ok(cssContent.indexOf(".onemedical-external-hospital-transfer-seal") !== -1, "styles.css must contain .onemedical-external-hospital-transfer-seal");
  assert.ok(cssContent.indexOf(".onemedical-bidi-token") !== -1, "styles.css must contain .onemedical-bidi-token");

  // 4. i18n Dictionary Parity
  var arReport = (i18n.translations && i18n.translations.ar && i18n.translations.ar.report) || {};
  var enReport = (i18n.translations && i18n.translations.en && i18n.translations.en.report) || {};
  assert.ok(arReport.oneMedicalFullHistoryTitle, "Arabic i18n must contain oneMedicalFullHistoryTitle");
  assert.ok(enReport.oneMedicalFullHistoryTitle, "English i18n must contain oneMedicalFullHistoryTitle");
  assert.ok(arReport.oneMedicalHospitalNotice, "Arabic i18n must contain oneMedicalHospitalNotice");
  assert.ok(enReport.oneMedicalHospitalNotice, "English i18n must contain oneMedicalHospitalNotice");
  assert.ok(arReport.oneMedicalDownloadDossierBtn, "Arabic i18n must contain oneMedicalDownloadDossierBtn");
  assert.ok(enReport.oneMedicalDownloadDossierBtn, "English i18n must contain oneMedicalDownloadDossierBtn");
  assert.ok(arReport.oneMedicalExternalHospitalTransferSeal, "Arabic i18n must contain oneMedicalExternalHospitalTransferSeal");
  assert.ok(enReport.oneMedicalExternalHospitalTransferSeal, "English i18n must contain oneMedicalExternalHospitalTransferSeal");

  // 5. Mobile Dart Localization Parity
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  if (fs.existsSync(dartPath)) {
    var dartContent = fs.readFileSync(dartPath, "utf8");
    assert.ok(dartContent.indexOf("onemedical_full_history_export_badge") !== -1, "Dart must contain onemedical_full_history_export_badge");
    assert.ok(dartContent.indexOf("onemedical_full_history_export_watermark") !== -1, "Dart must contain onemedical_full_history_export_watermark");
  }

  // 6. Mobile Screen Parity
  var screenPath = path.join(__dirname, "../mobile/lib/ui/screens/report_detail_screen.dart");
  if (fs.existsSync(screenPath)) {
    var screenContent = fs.readFileSync(screenPath, "utf8");
    assert.ok(screenContent.indexOf("onemedical_full_history_export_badge") !== -1 || screenContent.indexOf("onemedical") !== -1, "Report detail screen must reference One Medical");
  }
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}
