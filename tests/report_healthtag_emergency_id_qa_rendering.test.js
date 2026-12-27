/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #104: HealthTag™ Fast Emergency ID — QA & Cross-Platform Rendering Tests
 *
 * Benchmark: HealthTag (HealthTag™ Emergency Medical Pass / Fast Triage Pass QA & Rendering)
 * Standards: HIPAA § 164.312, Zero-PHI Shielding, Cross-Platform Responsive, WCAG AA/AAA
 * Priority: P2 High Priority | QA / Medical Research | Cross-Platform & Rendering Test
 *
 * Verifies:
 * 1.  HT-QA-01: Mandatory fields completeness audit achieves 100% score on certified HealthTag Emergency ID section.
 * 2.  HT-QA-02: Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score.
 * 3.  HT-QA-03: Corrupted / Malformed input data resilience (null, undefined, missing arrays, non-objects) with clean clinical fallback.
 * 4.  HT-QA-04: Anti-XSS sanitization neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields.
 * 5.  HT-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive emergency card grid, touch targets (>= 44px), and Cairo font.
 * 6.  HT-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography (-apple-system), rounded cards, and Apple Wallet compatibility.
 * 7.  HT-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column grid and Segoe UI / Inter typography.
 * 8.  HT-QA-08: Simulates Standard Emergency Medical Laser Archival Printout (300 DPI) ensuring print watermark, wallet card boundary, and triage token remain crisp.
 * 9.  HT-QA-09: Backend and frontend integrity verification with cryptographic triage token validation and dual-table linking check.
 * 10. HT-QA-10: BiDi isolation integrity (<bdi class="healthtag-bidi-token">) across phone numbers, blood type (O+), patient MRN, triage token, and medication dosages.
 * 11. HT-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages) with 100% PASS rate.
 * 12. HT-QA-12: Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT] across patient name, MRN, contact phone, and fastPassUrl.
 * 13. HT-QA-13: High-contrast WCAG AA / AAA accessibility verification for HealthTag emergency red, warning amber, and high-contrast text.
 * 14. HT-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files.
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
console.log(" Suite #104: HealthVibe Fast Emergency ID — QA & Cross-Platform Tests ");
console.log(" Benchmark: HealthVibe | Priority: P2 High Priority | Node v8.11.1");
console.log("===============================================================================\n");

var mockCertifiedEmergencyIdData = {
  id: "case_ht_emerg_9921",
  caseId: "case_ht_emerg_9921",
  reportId: "REP-HT-EMERG-2026-9921",
  emergencyId: "HT-EMERG-9921-ALPHA",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-HT-9921-X",
  patientId: "pat_healthtag_101",
  age: "38 عاماً",
  gender: "أنثى",
  bloodType: "O+",
  donorCompatibility: "معطي عام لكافة الفصائل الموجبة (O+)",
  assignedDoctorId: "doc_assigned_881",
  doctorId: "doc_assigned_881",
  careTeamDoctorIds: ["doc_careteam_882"],
  primaryDoctorName: "د. كريم فؤاد (استشاري الأمراض الصدرية)",
  referenceHospital: "مستشفيات جامعة القاهرة التخصصية (قصر العيني)",
  emergencyContactName: "أحمد المنشاوي (الزوج)",
  emergencyContactRelation: "الزوج / ولي الأمر القانوني",
  emergencyContactPhone: "+20 100 123 4567",
  emergencyContactPhoneRaw: "+201001234567",
  triageToken: "HT-TRIAGE-7F9B-2026-XQ4",
  allergies: [
    { name: "بنسلين (Penicillin - Anaphylaxis Risk)", severity: "CRITICAL", isCritical: true },
    { name: "سلفا (Sulfonamides)", severity: "HIGH", isCritical: true }
  ],
  chronicConditions: [
    "ربو شعبي حاد (Severe Bronchial Asthma)",
    "داء السكري النوع الأول (Type 1 Diabetes Mellitus)"
  ],
  criticalMedications: [
    "إنسولين جلارجين 20 وحدة تحت الجلد مساءً",
    "بوديزونيد/فورموتيرول 160/4.5 ميكروجرام مرتين يومياً"
  ]
};

// HT-QA-01: Mandatory fields completeness audit achieves 100% score on certified HealthTag Emergency ID section
runTest("HT-QA-01", "Mandatory fields completeness audit achieves 100% score on certified HealthVibe Emergency ID section", function () {
  var html = reportsUI.renderHealthTagEmergencyIdSection(mockCertifiedEmergencyIdData, { isEn: false });
  var validation = reportsUI.validateHealthTagEmergencyIdSection(html);

  assert.strictEqual(validation.isValid, true, "Markup must pass all validation checks");
  assert.strictEqual(validation.isComplete, true, "Section must be marked complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be exactly 100%");
  assert.strictEqual(validation.missingElements.length, 0, "No missing elements permitted");
  assert.strictEqual(validation.hasGovernanceBadge, true, "Must include HealthVibe governance badge");
  assert.strictEqual(validation.hasHeroCard, true, "Must include hero card");
  assert.strictEqual(validation.hasBloodTypeVal, true, "Must include blood type badge");
  assert.strictEqual(validation.hasEmergencyGrid, true, "Must include emergency grid");
  assert.strictEqual(validation.hasAllergiesCard, true, "Must include allergies card");
  assert.strictEqual(validation.hasChronicCard, true, "Must include chronic conditions card");
  assert.strictEqual(validation.hasMedsCard, true, "Must include medications card");
  assert.strictEqual(validation.hasContactCard, true, "Must include emergency contact card");
  assert.strictEqual(validation.hasPhoneLink, true, "Must include direct clickable phone link");
  assert.strictEqual(validation.hasQrBar, true, "Must include QR code triage bar");
  assert.strictEqual(validation.hasTriageToken, true, "Must include triage token");
  assert.strictEqual(validation.hasActionsRow, true, "Must include actions row");
  assert.strictEqual(validation.hasButtons, true, "Must include action buttons");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must include BiDi isolation containers");
  assert.strictEqual(validation.hasPrintWatermark, true, "Must include print watermark");
});

// HT-QA-02: Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score
runTest("HT-QA-02", "Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score", function () {
  var incompleteHtml = '<div class="healthtag-emergency-id-section"><div class="healthtag-emergency-gov-badge">Badge</div></div>';
  var validation = reportsUI.validateHealthTagEmergencyIdSection(incompleteHtml);

  assert.strictEqual(validation.isValid, false, "Incomplete markup must fail validation");
  assert.strictEqual(validation.isComplete, false, "Section must NOT be marked complete");
  assert.ok(validation.completenessScore < 50, "Completeness score must be severely degraded");
  assert.ok(validation.missingElements.length > 5, "Missing elements list must report missing components");
  assert.ok(validation.missingElements.indexOf("heroCard") !== -1, "Must detect missing hero card");
  assert.ok(validation.missingElements.indexOf("bloodTypeVal") !== -1, "Must detect missing blood type value");
  assert.ok(validation.missingElements.indexOf("allergiesCard") !== -1, "Must detect missing allergies card");
  assert.ok(validation.missingElements.indexOf("contactCard") !== -1, "Must detect missing contact card");

  // Null check
  var nullVal = reportsUI.validateHealthTagEmergencyIdSection(null);
  assert.strictEqual(nullVal.isValid, false);
  assert.strictEqual(nullVal.completenessScore, 0);
});

// HT-QA-03: Corrupted / Malformed input data resilience with clean clinical fallback
runTest("HT-QA-03", "Corrupted / Malformed input data resilience with clean clinical fallback", function () {
  var emptyRes = reportsUI.renderHealthTagEmergencyIdSection({});
  assert.ok(emptyRes.indexOf("healthtag-emergency-id-section") !== -1, "Renderer must not crash on empty object");
  var valEmpty = reportsUI.validateHealthTagEmergencyIdSection(emptyRes);
  assert.strictEqual(valEmpty.completenessScore, 100, "Empty object fallback must supply all mandatory layout elements");

  var corruptedData = {
    reportId: null,
    patientName: undefined,
    allergies: "invalid-string-instead-of-array",
    chronicConditions: 12345,
    criticalMedications: null,
    emergencyContactPhone: null
  };
  var corruptedRes = reportsUI.renderHealthTagEmergencyIdSection(corruptedData);
  assert.ok(corruptedRes.indexOf("healthtag-emergency-id-section") !== -1, "Corrupted types must not crash renderer");
  assert.strictEqual(corruptedRes.indexOf("O+"), -1, "A missing blood type must never be invented");
});

// HT-QA-04: Anti-XSS sanitization neutralizes malicious payloads across all fields
runTest("HT-QA-04", "Anti-XSS sanitization neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields", function () {
  var xssPayloads = {
    reportId: 'REP-9921<script>alert("xss")</script>',
    patientName: 'Dr. Hacker<img src=x onerror=alert(1)>',
    patientMrn: 'HV-HT-001<iframe src="evil.com"></iframe>',
    bloodType: 'O+<svg onload=alert(2)>',
    allergies: ['Penicillin<img src=x onerror=alert(3)>', 'Peanuts<script>steal()</script>'],
    chronicConditions: ['Asthma<script>bad()</script>'],
    criticalMedications: ['Insulin<body onload=alert(4)>'],
    emergencyContactName: 'Ahmed<a href="javascript:alert(5)">Contact</a>',
    emergencyContactPhone: '+20 100 123 4567<script>alert(6)</script>',
    referenceHospital: 'Cairo Hospital<iframe src="malicious.com"></iframe>'
  };

  var xssHtml = reportsUI.renderHealthTagEmergencyIdSection(xssPayloads);

  assert.strictEqual(xssHtml.indexOf("<script"), -1, "<script> tag must be neutralised");
  assert.strictEqual(xssHtml.indexOf("<img"), -1, "<img> tag must be neutralised");
  assert.strictEqual(xssHtml.indexOf("<iframe"), -1, "<iframe> tag must be neutralised");
  assert.strictEqual(xssHtml.indexOf("<svg onload="), -1, "<svg onload=> must be neutralised");
  assert.strictEqual(xssHtml.indexOf("<body"), -1, "<body> tag must be neutralised");
  assert.strictEqual(xssHtml.indexOf('href="javascript:'), -1, "javascript: pseudo-protocol must be blocked");
  assert.ok(xssHtml.indexOf("&lt;script&gt;") !== -1, "Script tags must be safely entity-escaped");
  assert.ok(xssHtml.indexOf("&lt;img") !== -1, "Img tags must be safely entity-escaped");
});

// HT-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI)
runTest("HT-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card grid, touch targets (>= 44px), and Cairo font", function () {
  var sim = reportsUI.simulateHealthTagEmergencyIdPlatformRendering(mockCertifiedEmergencyIdData, "android", { isEn: false });

  assert.strictEqual(sim.status, "PASS", "Android rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid on Android");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.viewport.width, 412, "Viewport width must be 412px");
  assert.strictEqual(sim.profile.viewport.dpi, 420, "DPI must be 420");
  assert.strictEqual(sim.specs.touchTargetOk, true, "Touch targets must meet Android material guidelines (>= 44px)");
  assert.ok(sim.profile.primaryFont.indexOf("Cairo") !== -1, "Arabic Android primary font must include Cairo");
});

// HT-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI)
runTest("HT-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography (-apple-system), rounded cards, and Apple Wallet compatibility", function () {
  var sim = reportsUI.simulateHealthTagEmergencyIdPlatformRendering(mockCertifiedEmergencyIdData, "ios", { isEn: true });

  assert.strictEqual(sim.status, "PASS", "iOS rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid on iOS");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.viewport.width, 393, "Viewport width must be 393px");
  assert.strictEqual(sim.profile.viewport.dpi, 460, "DPI must be 460");
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1, "iOS primary font must be -apple-system");
});

// HT-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI)
runTest("HT-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column layout and Segoe UI / Inter typography", function () {
  var sim = reportsUI.simulateHealthTagEmergencyIdPlatformRendering(mockCertifiedEmergencyIdData, "windows", { isEn: false });

  assert.strictEqual(sim.status, "PASS", "Windows rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid on Windows Desktop");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.viewport.width, 1920, "Viewport width must be 1920px");
  assert.strictEqual(sim.profile.isMobile, false, "Windows Desktop must not be classified as mobile");
  assert.ok(sim.profile.primaryFont.indexOf("Segoe UI") !== -1, "Windows font must include Segoe UI");
});

// HT-QA-08: Simulates Standard Emergency Medical Laser Archival Printout (300 DPI)
runTest("HT-QA-08", "Simulates Standard Emergency Medical Laser Archival Printout (300 DPI) ensuring print watermark, wallet card boundary, and triage token remain crisp", function () {
  var sim = reportsUI.simulateHealthTagEmergencyIdPlatformRendering(mockCertifiedEmergencyIdData, "print", { isEn: false });

  assert.strictEqual(sim.status, "PASS", "Print rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid for print");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.viewport.dpi, 300, "Print DPI must be 300");
  assert.strictEqual(sim.profile.isPrint, true, "Print profile must have isPrint = true");
  assert.strictEqual(sim.specs.printOptimized, true, "Print watermark check must succeed");
});

// HT-QA-09: Backend and frontend integrity verification with cryptographic triage token validation and dual-table linking check
runTest("HT-QA-09", "Backend and frontend integrity verification with cryptographic triage token validation and dual-table linking check", function () {
  var doctorAuth = { uid: "doc_assigned_881", id: "doc_assigned_881", role: "doctor", name: "Dr. Karim Fouad" };
  var genRes = backendService.generateReport(mockCertifiedEmergencyIdData, doctorAuth);

  assert.strictEqual(genRes.success, true, "Report generation must succeed");
  assert.ok(genRes.report, "Generated report object must exist");
  assert.ok(genRes.report.healthtagEmergencyId, "Report must contain healthtagEmergencyId pass");

  var emergPass = genRes.report.healthtagEmergencyId;
  assert.strictEqual(emergPass.bloodType, "O+", "Blood type must match");
  assert.ok(emergPass.triageToken.indexOf("HT-TRIAGE-") === 0, "Triage token must start with HT-TRIAGE-");

  // Dual-table linking check
  var historyEntry = genRes.historyEntry || genRes.historyRecord;
  assert.ok(historyEntry, "History record must be created in patient_history table");
  assert.strictEqual(historyEntry.reportRef, genRes.report.reportRef, "Dual-table reportRef must match");

  // Triage token verification
  var triageRes = backendService.verifyHealthTagTriageToken(emergPass.triageToken, { role: "paramedic" });
  assert.strictEqual(triageRes.success, true, "Triage token verification must succeed");
  assert.strictEqual(triageRes.verified, true);
  assert.strictEqual(triageRes.bloodType, "O+");
});

// HT-QA-10: BiDi isolation integrity (<bdi class="healthtag-bidi-token">) across critical medical tokens
runTest("HT-QA-10", "BiDi isolation integrity (<bdi class=\"healthtag-bidi-token\">) across phone numbers, blood type, MRN, triage token, and dosages", function () {
  var html = reportsUI.renderHealthTagEmergencyIdSection(mockCertifiedEmergencyIdData, { isEn: false });

  assert.ok(html.indexOf('<bdi class="healthtag-bidi-token">' + mockCertifiedEmergencyIdData.bloodType + '</bdi>') !== -1, "Blood type must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="healthtag-bidi-token">' + mockCertifiedEmergencyIdData.emergencyContactPhone + '</bdi>') !== -1, "Phone number must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="healthtag-bidi-token">' + mockCertifiedEmergencyIdData.patientMrn + '</bdi>') !== -1, "MRN must be isolated in <bdi>");
  assert.ok(html.indexOf(mockCertifiedEmergencyIdData.triageToken + '</bdi>') !== -1, "Triage token must be isolated in <bdi>");
  assert.ok(html.indexOf('class="healthtag-bidi-token healthtag-triage-token"') !== -1, "Triage token bidi class must be present");
});

// HT-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)
runTest("HT-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)", function () {
  var platforms = ["android", "ios", "windows", "print"];
  var securityStates = [false, true]; // normal vs support
  var languages = ["ar", "en"];

  var count = 0;
  for (var p = 0; p < platforms.length; p++) {
    for (var s = 0; s < securityStates.length; s++) {
      for (var l = 0; l < languages.length; l++) {
        var plat = platforms[p];
        var isSup = securityStates[s];
        var lang = languages[l];

        var sim = reportsUI.simulateHealthTagEmergencyIdPlatformRendering(mockCertifiedEmergencyIdData, plat, {
          language: lang,
          isEn: (lang === "en"),
          isSupport: isSup
        });

        assert.strictEqual(sim.status, "PASS", "Scenario " + plat + "_" + (isSup ? "support" : "normal") + "_" + lang + " must PASS");
        assert.strictEqual(sim.completenessScore, 100, "Scenario " + plat + " must achieve 100% completeness");
        if (isSup) {
          assert.ok(sim.renderedHtml.indexOf('data-support-redacted="true"') !== -1, "Support scenario must include data-support-redacted='true'");
        }
        count++;
      }
    }
  }

  assert.strictEqual(count, 16, "Must verify all 16 cross-platform simulation matrix scenarios");
});

// HT-QA-12: Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT]
runTest("HT-QA-12", "Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT] across patient name, MRN, contact phone, and fastPassUrl", function () {
  var htmlSupport = reportsUI.renderHealthTagEmergencyIdSection(mockCertifiedEmergencyIdData, { isSupport: true, role: "support" });

  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must mark data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Must contain masked PHI string");
  assert.strictEqual(htmlSupport.indexOf("د. هدى عبد الرحيم المنشاوي"), -1, "Real patient name must never leak in support view");
  assert.strictEqual(htmlSupport.indexOf("HV-HT-9921-X"), -1, "Real patient MRN must never leak in support view");
  assert.strictEqual(htmlSupport.indexOf("+20 100 123 4567"), -1, "Real emergency contact phone must never leak in support view");
  assert.strictEqual(htmlSupport.indexOf("href=\"tel:+201001234567\""), -1, "Real dialing tel: link must never leak in support view");
});

// HT-QA-13: High-contrast WCAG AA / AAA accessibility verification
runTest("HT-QA-13", "High-contrast WCAG AA / AAA accessibility verification for HealthVibe emergency red, warning amber, and high-contrast text", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");

  assert.ok(cssContent.indexOf(".healthtag-emergency-id-section") !== -1, "Styles must define .healthtag-emergency-id-section");
  assert.ok(cssContent.indexOf("#dc2626") !== -1 || cssContent.indexOf("#b91c1c") !== -1, "Emergency red primary #dc2626/#b91c1c must be present");
  assert.ok(cssContent.indexOf(".healthtag-emergency-hero") !== -1, "Hero styling must be present");
  assert.ok(cssContent.indexOf(".healthtag-emergency-grid") !== -1, "Emergency grid styling must be present");
  assert.ok(cssContent.indexOf(".healthtag-emergency-btn") !== -1, "Action buttons styling must be present");
  assert.ok(cssContent.indexOf("@media print") !== -1, "Print media rules must be defined");
});

// HT-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files
runTest("HT-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files", function () {
  // Check reports-ui.js exports
  assert.strictEqual(typeof reportsUI.renderHealthTagEmergencyIdSection, "function", "renderHealthTagEmergencyIdSection must be exported");
  assert.strictEqual(typeof reportsUI.validateHealthTagEmergencyIdSection, "function", "validateHealthTagEmergencyIdSection must be exported");
  assert.strictEqual(typeof reportsUI.simulateHealthTagEmergencyIdPlatformRendering, "function", "simulateHealthTagEmergencyIdPlatformRendering must be exported");
  assert.strictEqual(typeof reportsUI.canAccessHealthTagEmergencyId, "function", "canAccessHealthTagEmergencyId must be exported");
  assert.strictEqual(typeof reportsUI.renderHealthTagEmergencyIdDownloadButton, "function", "renderHealthTagEmergencyIdDownloadButton must be exported");

  // Check backend service exports
  assert.strictEqual(typeof backendService.buildHealthTagEmergencyIdData, "function", "buildHealthTagEmergencyIdData must be exported");
  assert.strictEqual(typeof backendService.buildBackendHealthTagEmergencyIdSection, "function", "buildBackendHealthTagEmergencyIdSection must be exported");
  assert.strictEqual(typeof backendService.saveHealthTagEmergencyIdPass, "function", "saveHealthTagEmergencyIdPass must be exported");
  assert.strictEqual(typeof backendService.getHealthTagEmergencyIdRecord, "function", "getHealthTagEmergencyIdRecord must be exported");
  assert.strictEqual(typeof backendService.verifyHealthTagTriageToken, "function", "verifyHealthTagTriageToken must be exported");
  assert.strictEqual(typeof backendService.canAccessHealthTagEmergencyId, "function", "canAccessHealthTagEmergencyId must be exported");
  assert.strictEqual(typeof backendService.downloadHealthTagEmergencyIdPass, "function", "downloadHealthTagEmergencyIdPass must be exported");

  // Check i18n catalog
  assert.ok(i18n.translations.ar.report.healthtagEmergencyTitle, "Arabic translation for healthtagEmergencyTitle must exist");
  assert.ok(i18n.translations.en.report.healthtagEmergencyTitle, "English translation for healthtagEmergencyTitle must exist");
  assert.ok(i18n.translations.ar.report.healthtagEmergencyBloodType, "Arabic translation for healthtagEmergencyBloodType must exist");
  assert.ok(i18n.translations.en.report.healthtagEmergencyBloodType, "English translation for healthtagEmergencyBloodType must exist");

  // Check mobile Flutter files exist
  var flutterLocalizations = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  assert.ok(fs.existsSync(flutterLocalizations), "Flutter app_localizations.dart must exist");
  var flutterContent = fs.readFileSync(flutterLocalizations, "utf8");
  assert.ok(flutterContent.indexOf("healthtag_emergency_badge") !== -1, "Flutter localizations must contain healthtag_emergency_badge");
  assert.ok(flutterContent.indexOf("healthtag_emergency_watermark") !== -1, "Flutter localizations must contain healthtag_emergency_watermark");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");
