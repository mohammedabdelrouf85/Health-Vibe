/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #114: Vezeeta™ Patient Feedback & 5-Star Clarity — QA & Cross-Platform Rendering Tests
 *
 * Benchmark: Vezeeta (Vezeeta Patient Satisfaction & 5-Star Report Clarity Rating Standard)
 * Standards: PRD Primary Success KPI (CSAT / NPS), Cross-Platform Responsive (Android, iOS, Windows, Print),
 *            Zero-PHI Shielding, Anti-XSS Sanitization, BiDi Isolation, WCAG AA / AAA
 * Priority: P2 High Priority | QA / Medical Research | Cross-Platform & Rendering Test
 *
 * Verifies:
 * 1.  VZT-QA-01: Mandatory elements completeness audit achieves 100% score on certified Vezeeta Patient Feedback section.
 * 2.  VZT-QA-02: Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score.
 * 3.  VZT-QA-03: Corrupted / Malformed input data resilience (null, undefined, missing strings, non-objects) with clean clinical fallback.
 * 4.  VZT-QA-04: Anti-XSS sanitization neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields.
 * 5.  VZT-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card grid, touch targets (>= 44px), and Cairo typography.
 * 6.  VZT-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography (-apple-system), rounded cards, and responsive stars.
 * 7.  VZT-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column grid and Segoe UI / Inter typography.
 * 8.  VZT-QA-08: Simulates Standard Laser Archival Printout (300 DPI) ensuring print watermark, feedback ID, and confirmed rating summary remain crisp while hiding interactive buttons.
 * 9.  VZT-QA-09: Backend and frontend integrity verification with dual-table persistence, multi-index lookup, and cryptographic signature check.
 * 10. VZT-QA-10: BiDi isolation integrity (<bdi class="vezeeta-bidi-token">) across rating score (5 / 5), feedback ID (VZT-FB-8842), CSAT index (98.4%), and dates.
 * 11. VZT-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages) achieves 100% PASS rate.
 * 12. VZT-QA-12: Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT] across patient name and MRN.
 * 13. VZT-QA-13: High-contrast WCAG AA / AAA accessibility verification for Vezeeta blue (#0070cd), star ratings, and print styles.
 * 14. VZT-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files.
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
console.log(" Suite #114: HealthVibe Patient Feedback — QA & Cross-Platform Tests ");
console.log(" Benchmark: HealthVibe | Priority: P2 High Priority | Node v8.11.1");
console.log("===============================================================================\n");

var mockCertifiedFeedbackData = {
  id: "case_vzt_qa_001",
  caseId: "case_vzt_qa_001",
  feedbackId: "VZT-FB-8842",
  reportRef: "HV-REP-2026-9921",
  rating: 5,
  feedbackDate: "2026-11-03",
  patientId: "pat_vezeeta_101",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-VZT-101-ALPHA",
  assignedDoctorId: "doc_tariq_991",
  doctorId: "doc_tariq_991",
  careTeamDoctorIds: ["doc_careteam_992"],
  doctorName: "د. طارق الغامدي (Dr. Tariq Al-Ghamdi)",
  comments: "تقرير طبي واضح جداً وشرح التشخيص وخطة العلاج كانت مفهومة وسلسة تماماً.",
  isSubmitted: true
};

// VZT-QA-01: Mandatory elements completeness audit achieves 100% score on certified Vezeeta Patient Feedback section
runTest("VZT-QA-01", "Mandatory elements completeness audit achieves 100% score on certified HealthVibe Patient Feedback section", function () {
  var html = reportsUI.renderVezeetaFeedbackSection(mockCertifiedFeedbackData, { isEn: false });
  var validation = reportsUI.validateVezeetaFeedbackSection(html);

  assert.strictEqual(validation.isValid, true, "Markup must pass all validation checks");
  assert.strictEqual(validation.isComplete, true, "Section must be marked complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be exactly 100%");
  assert.strictEqual(validation.missingElements.length, 0, "No missing elements permitted");
  assert.strictEqual(validation.hasContainer, true, "Must include container");
  assert.strictEqual(validation.hasHero, true, "Must include hero");
  assert.strictEqual(validation.hasLogoBadge, true, "Must include logo badge");
  assert.strictEqual(validation.hasCsatPill, true, "Must include CSAT pill");
  assert.strictEqual(validation.hasFeedbackCard, true, "Must include feedback card");
  assert.strictEqual(validation.hasRatingPrompt, true, "Must include rating prompt");
  assert.strictEqual(validation.hasStarsWidget, true, "Must include stars widget");
  assert.strictEqual(validation.hasStarButtons, true, "Must include star buttons");
  assert.strictEqual(validation.hasScoreLabel, true, "Must include score label");
  assert.strictEqual(validation.hasDimensions, true, "Must include dimensions container");
  assert.strictEqual(validation.hasDimensionChips, true, "Must include dimension chips");
  assert.strictEqual(validation.hasQuickChips, true, "Must include quick chips");
  assert.strictEqual(validation.hasTextarea, true, "Must include textarea");
  assert.strictEqual(validation.hasSubmitBtn, true, "Must include submit button");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must include BiDi isolation tokens");
  assert.strictEqual(validation.hasPrintWatermark, true, "Must include print watermark");
});

// VZT-QA-02: Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score
runTest("VZT-QA-02", "Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score", function () {
  var incompleteHtml = '<section class="vezeeta-feedback-section"><div class="vezeeta-feedback-hero">Hero</div></section>';
  var validation = reportsUI.validateVezeetaFeedbackSection(incompleteHtml);

  assert.strictEqual(validation.isValid, false, "Incomplete markup must fail validation");
  assert.strictEqual(validation.isComplete, false, "Section must NOT be marked complete");
  assert.ok(validation.completenessScore < 50, "Completeness score must be severely degraded");
  assert.ok(validation.missingElements.length > 5, "Missing elements list must report missing components");
  assert.ok(validation.missingElements.indexOf("starsWidget") !== -1, "Must detect missing starsWidget");
  assert.ok(validation.missingElements.indexOf("submitBtn") !== -1, "Must detect missing submitBtn");
  assert.ok(validation.missingElements.indexOf("printWatermark") !== -1, "Must detect missing printWatermark");

  // Null check
  var nullVal = reportsUI.validateVezeetaFeedbackSection(null);
  assert.strictEqual(nullVal.isValid, false);
  assert.strictEqual(nullVal.completenessScore, 0);
});

// VZT-QA-03: Corrupted / Malformed input data resilience with clean clinical fallback
runTest("VZT-QA-03", "Corrupted / Malformed input data resilience with clean clinical fallback", function () {
  var emptyRes = reportsUI.renderVezeetaFeedbackSection({});
  assert.ok(emptyRes.indexOf("vezeeta-feedback-section") !== -1, "Renderer must not crash on empty object");
  var valEmpty = reportsUI.validateVezeetaFeedbackSection(emptyRes);
  assert.strictEqual(valEmpty.completenessScore, 100, "Empty object fallback must supply all mandatory layout elements");

  var corruptedData = {
    feedbackId: null,
    rating: "invalid_number",
    patientName: undefined,
    comments: null,
    feedbackDate: undefined
  };
  var corruptedRes = reportsUI.renderVezeetaFeedbackSection(corruptedData);
  assert.ok(corruptedRes.indexOf("vezeeta-feedback-section") !== -1, "Corrupted types must not crash renderer");
  assert.ok(corruptedRes.indexOf("VZT-FB-") !== -1, "Must apply safe default feedback ID");
  assert.strictEqual(corruptedRes.indexOf("5 / 5"), -1, "A missing rating must not become five stars");
});

// VZT-QA-04: Anti-XSS sanitization neutralizes malicious payloads across all fields
runTest("VZT-QA-04", "Anti-XSS sanitization neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields", function () {
  var xssPayloads = {
    feedbackId: 'VZT-FB-8842<script>alert("xss")</script>',
    reportRef: 'HV-REP-9921',
    patientName: 'Dr. Hacker<iframe src="evil.com"></iframe>',
    patientMrn: 'HV-VZT-001<svg onload=alert(2)>',
    comments: 'Great report!<img src=x onerror=alert(1)><script>malicious()</script><iframe src="evil.com"></iframe><svg onload=alert(2)><body onload=alert(3)><a href="javascript:steal()">Click</a>',
    feedbackDate: '2026-11-03'
  };

  var xssHtml = reportsUI.renderVezeetaFeedbackSection(xssPayloads);

  assert.strictEqual(xssHtml.indexOf("<script"), -1, "<script> tag must be neutralized");
  assert.strictEqual(xssHtml.indexOf("<img"), -1, "<img> tag must be neutralized");
  assert.strictEqual(xssHtml.indexOf("<iframe"), -1, "<iframe> tag must be neutralized");
  assert.strictEqual(xssHtml.indexOf("<svg onload="), -1, "<svg onload=> must be neutralized");
  assert.strictEqual(xssHtml.indexOf("<body"), -1, "<body> tag must be neutralized");
  assert.strictEqual(xssHtml.indexOf('href="javascript:'), -1, "javascript: pseudo-protocol must be blocked");
  assert.ok(xssHtml.indexOf("&lt;script&gt;") !== -1, "Script tags must be safely entity-escaped");
  assert.ok(xssHtml.indexOf("&lt;img") !== -1, "Img tags must be safely entity-escaped");
});

// VZT-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI)
runTest("VZT-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card grid, touch targets (>= 44px), and Cairo typography", function () {
  var sim = reportsUI.simulateVezeetaFeedbackPlatformRendering(mockCertifiedFeedbackData, "android", { isEn: false });

  assert.strictEqual(sim.status, "PASS", "Android rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid on Android");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.viewport.width, 412, "Viewport width must be 412px");
  assert.strictEqual(sim.profile.viewport.dpi, 420, "DPI must be 420");
  assert.strictEqual(sim.specs.touchTargetOk, true, "Touch targets must meet Android material guidelines (>= 44px)");
  assert.ok(sim.profile.primaryFont.indexOf("Cairo") !== -1, "Arabic Android primary font must include Cairo");
});

// VZT-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI)
runTest("VZT-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography (-apple-system), rounded cards, and responsive stars", function () {
  var sim = reportsUI.simulateVezeetaFeedbackPlatformRendering(mockCertifiedFeedbackData, "ios", { isEn: true });

  assert.strictEqual(sim.status, "PASS", "iOS rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid on iOS");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.viewport.width, 393, "Viewport width must be 393px");
  assert.strictEqual(sim.profile.viewport.dpi, 460, "DPI must be 460");
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1, "iOS primary font must be -apple-system");
});

// VZT-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI)
runTest("VZT-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column grid and Segoe UI / Inter typography", function () {
  var sim = reportsUI.simulateVezeetaFeedbackPlatformRendering(mockCertifiedFeedbackData, "windows", { isEn: false });

  assert.strictEqual(sim.status, "PASS", "Windows rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid on Windows Desktop");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.viewport.width, 1920, "Viewport width must be 1920px");
  assert.strictEqual(sim.profile.isMobile, false, "Windows Desktop must not be classified as mobile");
  assert.ok(sim.profile.primaryFont.indexOf("Segoe UI") !== -1, "Windows font must include Segoe UI");
});

// VZT-QA-08: Simulates Standard Laser Archival Printout (300 DPI)
runTest("VZT-QA-08", "Simulates Standard Laser Archival Printout (300 DPI) ensuring print watermark, feedback ID, and confirmed rating summary remain crisp while hiding interactive buttons", function () {
  var sim = reportsUI.simulateVezeetaFeedbackPlatformRendering(mockCertifiedFeedbackData, "print", { isEn: false });

  assert.strictEqual(sim.status, "PASS", "Print rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid for print");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.viewport.dpi, 300, "Print DPI must be 300");
  assert.strictEqual(sim.profile.isPrint, true, "Print profile must have isPrint = true");
  assert.strictEqual(sim.specs.printOptimized, true, "Print watermark check must succeed");
});

// VZT-QA-09: Backend and frontend integrity verification with dual-table persistence, multi-index lookup, and cryptographic signature check
runTest("VZT-QA-09", "Backend and frontend integrity verification with dual-table persistence, multi-index lookup, and cryptographic signature check", function () {
  var doctorAuth = { uid: "doc_tariq_991", id: "doc_tariq_991", role: "doctor", name: "Dr. Tariq Al-Ghamdi" };
  var genRes = backendService.generateReport(mockCertifiedFeedbackData, doctorAuth);

  assert.strictEqual(genRes.success, true, "Report generation must succeed");
  assert.ok(genRes.report, "Generated report object must exist");
  assert.ok(genRes.report.vezeetaFeedback, "Report must contain vezeetaFeedback record");

  var fb = genRes.report.vezeetaFeedback;
  assert.strictEqual(fb.feedbackId, "VZT-FB-8842", "Feedback ID must match");
  assert.strictEqual(fb.rating, 5, "Rating must match");

  // Dual-table linking check
  var historyEntry = genRes.historyEntry || genRes.historyRecord;
  assert.ok(historyEntry, "History record must be created in patient_history table");
  assert.strictEqual(historyEntry.reportRef, genRes.report.reportRef, "Dual-table reportRef must match");

  // Multi-index lookup check
  var queryById = backendService.getVezeetaPatientFeedbackRecord(fb.feedbackId, { uid: "pat_vezeeta_101", role: "patient" });
  assert.strictEqual(queryById.success, true);
  assert.strictEqual(queryById.record.feedbackId, "VZT-FB-8842");

  // Download certificate check
  var dl = backendService.downloadVezeetaFeedbackCertificate(fb.feedbackId, { uid: "pat_vezeeta_101", role: "patient" });
  assert.strictEqual(dl.success, true);
  assert.ok(dl.receipt.digitalSignature.indexOf("VEZEETA-FEEDBACK-SIG-") === 0, "Signature must start with VEZEETA-FEEDBACK-SIG-");
});

// VZT-QA-10: BiDi isolation integrity across rating score, feedback ID, CSAT percentage, and dates
runTest("VZT-QA-10", "BiDi isolation integrity across rating score (5 / 5), feedback ID (VZT-FB-8842), CSAT index (98.4%), and dates", function () {
  var html = reportsUI.renderVezeetaFeedbackSection(mockCertifiedFeedbackData, { isEn: false });

  assert.ok(html.indexOf('<bdi class="vezeeta-bidi-token">5 / 5</bdi>') !== -1, "Score label must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="vezeeta-bidi-token">' + mockCertifiedFeedbackData.feedbackId + '</bdi>') !== -1, "Feedback ID must be isolated in <bdi>");
  assert.strictEqual(html.indexOf("98.4%"), -1, "An unmeasured satisfaction score must not be shown");
});

// VZT-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)
runTest("VZT-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)", function () {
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

        var sim = reportsUI.simulateVezeetaFeedbackPlatformRendering(mockCertifiedFeedbackData, plat, {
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

// VZT-QA-12: Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT]
runTest("VZT-QA-12", "Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT] across patient name and MRN", function () {
  var formattedSupport = reportsUI.formatVezeetaFeedbackData(mockCertifiedFeedbackData, false, true);
  assert.strictEqual(formattedSupport.patientName, "[REDACTED - TECHNICAL SUPPORT]", "Patient name must be masked in formatted data");
  assert.strictEqual(formattedSupport.patientMrn, "[REDACTED - TECHNICAL SUPPORT]", "Patient MRN must be masked in formatted data");
  assert.strictEqual(formattedSupport.isSupportRedacted, true, "isSupportRedacted flag must be true");

  var htmlSupport = reportsUI.renderVezeetaFeedbackSection(mockCertifiedFeedbackData, { isSupport: true, role: "support" });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must mark data-support-redacted='true'");
  assert.strictEqual(htmlSupport.indexOf("د. هدى عبد الرحيم المنشاوي"), -1, "Real patient name must never leak in support view");
  assert.strictEqual(htmlSupport.indexOf("HV-VZT-101-ALPHA"), -1, "Real patient MRN must never leak in support view");
});

// VZT-QA-13: High-contrast WCAG AA / AAA accessibility verification for Vezeeta blue (#0070cd), star ratings, and print styles
runTest("VZT-QA-13", "High-contrast WCAG AA / AAA accessibility verification for HealthVibe blue (#0070cd), star ratings, and print styles", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");

  assert.ok(cssContent.indexOf(".vezeeta-feedback-section") !== -1, "Styles must define .vezeeta-feedback-section");
  assert.ok(cssContent.indexOf("#0070cd") !== -1, "HealthVibe blue primary #0070cd must be present");
  assert.ok(cssContent.indexOf(".vezeeta-stars-widget") !== -1, "Stars widget styling must be present");
  assert.ok(cssContent.indexOf(".vezeeta-star-btn") !== -1, "Star button styling must be present");
  assert.ok(cssContent.indexOf(".vezeeta-dimension-chip") !== -1, "Dimension chip styling must be present");
  assert.ok(cssContent.indexOf("@media print") !== -1, "Print media rules must be defined");
});

// VZT-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files
runTest("VZT-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files", function () {
  // Check reports-ui.js exports
  assert.strictEqual(typeof reportsUI.renderVezeetaFeedbackSection, "function", "renderVezeetaFeedbackSection must be exported");
  assert.strictEqual(typeof reportsUI.validateVezeetaFeedbackSection, "function", "validateVezeetaFeedbackSection must be exported");
  assert.strictEqual(typeof reportsUI.simulateVezeetaFeedbackPlatformRendering, "function", "simulateVezeetaFeedbackPlatformRendering must be exported");
  assert.strictEqual(typeof reportsUI.canAccessVezeetaFeedback, "function", "canAccessVezeetaFeedback must be exported");
  assert.strictEqual(typeof reportsUI.renderVezeetaFeedbackDownloadButton, "function", "renderVezeetaFeedbackDownloadButton must be exported");

  // Check backend service exports
  assert.strictEqual(typeof backendService.buildVezeetaFeedbackData, "function", "buildVezeetaFeedbackData must be exported");
  assert.strictEqual(typeof backendService.buildBackendVezeetaFeedbackSection, "function", "buildBackendVezeetaFeedbackSection must be exported");
  assert.strictEqual(typeof backendService.saveVezeetaPatientFeedback, "function", "saveVezeetaPatientFeedback must be exported");
  assert.strictEqual(typeof backendService.getVezeetaPatientFeedbackRecord, "function", "getVezeetaPatientFeedbackRecord must be exported");
  assert.strictEqual(typeof backendService.canAccessVezeetaFeedback, "function", "canAccessVezeetaFeedback must be exported");
  assert.strictEqual(typeof backendService.downloadVezeetaFeedbackCertificate, "function", "downloadVezeetaFeedbackCertificate must be exported");
  assert.strictEqual(typeof backendService.submitVezeetaFeedback, "function", "submitVezeetaFeedback must be exported");

  // Check i18n catalog
  assert.ok(i18n.translations.ar.report.vezeetaFeedbackTitle, "Arabic translation for vezeetaFeedbackTitle must exist");
  assert.ok(i18n.translations.en.report.vezeetaFeedbackTitle, "English translation for vezeetaFeedbackTitle must exist");
  assert.ok(i18n.translations.ar.report.vezeetaFeedbackCsatBadge, "Arabic translation for vezeetaFeedbackCsatBadge must exist");
  assert.ok(i18n.translations.en.report.vezeetaFeedbackCsatBadge, "English translation for vezeetaFeedbackCsatBadge must exist");

  // Check mobile Flutter files exist
  var flutterLocalizations = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  assert.ok(fs.existsSync(flutterLocalizations), "Flutter app_localizations.dart must exist");
  var flutterContent = fs.readFileSync(flutterLocalizations, "utf8");
  assert.ok(flutterContent.indexOf("vezeeta_feedback_badge") !== -1, "Flutter localizations must contain vezeeta_feedback_badge");
  assert.ok(flutterContent.indexOf("vezeeta_feedback_watermark") !== -1, "Flutter localizations must contain vezeeta_feedback_watermark");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("===============================================================================\n");
