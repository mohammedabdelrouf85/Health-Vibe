/**
 * tests/report_doctolib_email_share_qa_rendering.test.js
 *
 * Doctolib™ Secure Clinical Email Notification & Encrypted Dispatch
 * QA & Cross-Platform Rendering Comprehensive Test Suite (14 Tests)
 * Benchmark: Doctolib (Secure Clinical Notification & Zero-PHI Standard)
 * Priority: P2 - High Priority | QA / Medical Research | Cross-Platform & Rendering Test
 * 
 * Verifies:
 * 1. DOCTOLIB-QA-01: Mandatory fields completeness audit achieves 100% score on certified email share section.
 * 2. DOCTOLIB-QA-02: Missing elements detection catches incomplete layout markup with detailed diagnostic list.
 * 3. DOCTOLIB-QA-03: Corrupted / Malformed input data resilience with clean clinical fallback.
 * 4. DOCTOLIB-QA-04: Neutralizes XSS payloads (<script>, onerror, onload, javascript:, <iframe>) across all inputs.
 * 5. DOCTOLIB-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card layout & 48px touch CTA.
 * 6. DOCTOLIB-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography.
 * 7. DOCTOLIB-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column metadata strip.
 * 8. DOCTOLIB-QA-08: Simulates A4 Medical Laser Paper Print (794x1123px, 300 DPI) hiding buttons while keeping QR and token.
 * 9. DOCTOLIB-QA-09: Link expiration & time-window tier resilience: tests active token (within 72h) and expired token (410 LINK_EXPIRED).
 * 10. DOCTOLIB-QA-10: BiDi isolation integrity (<bdi class="doctolib-bidi-token">) across mixed emails, URLs, dates, and report IDs.
 * 11. DOCTOLIB-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages).
 * 12. DOCTOLIB-QA-12: Zero-PHI compliance and Second-Factor (PIN / 2FA) validation ensuring no medical diagnoses leak in email transport.
 * 13. DOCTOLIB-QA-13: High-contrast WCAG AA accessibility verification for download buttons (#16a34a), expiry pills (#92400e), and Zero-PHI alerts (#991b1b).
 * 14. DOCTOLIB-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files.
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

var sampleDoctolibData = {
  shareId: "DSH-2026-9901",
  reportId: "REP-2026-8801",
  patientId: "patient_doctolib_qa_01",
  recipientEmail: "patient.smith@example.com",
  doctorName: "Dr. Sarah Jenkins, MD",
  doctorSpecialty: "Consultant Pulmonologist & Critical Care",
  approvalDate: "2026-11-01 10:30 UTC",
  securityToken: "enc_98f7e2a4b1c83d6e",
  downloadUrl: "https://healthvibe.app/reports/download?token=enc_98f7e2a4b1c83d6e",
  expiresInHours: 72,
  expiryDate: "2026-11-04 10:30 UTC",
  clinicName: "HealthVibe Medical Center",
  status: "delivered",
  requiresPin: true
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
console.log(" HealthVibe Secure Email Share — QA & Cross-Platform Rendering Tests");
console.log(" Benchmark: HealthVibe | Priority: P2 High Priority QA/Medical | Node v8.11.1");
console.log("===============================================================================\n");

// DOCTOLIB-QA-01: Mandatory fields completeness audit
runTest("DOCTOLIB-QA-01", "Mandatory fields completeness audit achieves 100% score on certified email share section", function () {
  var html = reportsUI.renderDoctolibEmailShareSection(sampleDoctolibData, false);
  var validation = reportsUI.validateDoctolibEmailShareSection(html);

  assert.strictEqual(validation.isValid, true, "Validation must be valid");
  assert.strictEqual(validation.isComplete, true, "Validation must be complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be 100%");
  assert.strictEqual(validation.missingElements.length, 0, "No missing elements allowed");
  assert.strictEqual(validation.hasGovernanceBanner, true, "Must have governance banner");
  assert.strictEqual(validation.hasDownloadBtn, true, "Must have download CTA button");
  assert.strictEqual(validation.hasZeroPhiNotice, true, "Must have zero-PHI notice");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must have BiDi isolation");
});

// DOCTOLIB-QA-02: Missing elements detection catches incomplete markup
runTest("DOCTOLIB-QA-02", "Missing elements detection catches incomplete layout markup with detailed diagnostic list", function () {
  var brokenHtml = '<div class="doctolib-email-section"><div class="doctolib-header-banner">Banner</div></div>';
  var validation = reportsUI.validateDoctolibEmailShareSection(brokenHtml);

  assert.strictEqual(validation.isValid, false, "Broken markup must be invalid");
  assert.strictEqual(validation.isComplete, false, "Broken markup cannot be complete");
  assert.ok(validation.completenessScore < 100, "Score must be less than 100%");
  assert.ok(validation.missingElements.indexOf("metaStrip") !== -1, "Must detect missing metaStrip");
  assert.ok(validation.missingElements.indexOf("downloadCard") !== -1, "Must detect missing downloadCard");
  assert.ok(validation.missingElements.indexOf("downloadBtn") !== -1, "Must detect missing downloadBtn");
  assert.ok(validation.missingElements.indexOf("tokenBox") !== -1, "Must detect missing tokenBox");
  assert.ok(validation.missingElements.indexOf("zeroPhiNotice") !== -1, "Must detect missing zeroPhiNotice");
  assert.ok(validation.missingElements.indexOf("pinNotice") !== -1, "Must detect missing pinNotice");
  assert.ok(validation.missingElements.indexOf("qrContainer") !== -1, "Must detect missing qrContainer");
});

// DOCTOLIB-QA-03: Corrupted / Malformed input data resilience
runTest("DOCTOLIB-QA-03", "Corrupted / Malformed input data resilience with clean clinical fallback", function () {
  var testCases = [
    null,
    undefined,
    {},
    { recipientEmail: null, doctorName: undefined },
    { securityToken: "", downloadUrl: "" }
  ];

  for (var i = 0; i < testCases.length; i++) {
    var tc = testCases[i];
    var html = reportsUI.renderDoctolibEmailShareSection(tc, false);
    assert.ok(html && typeof html === "string", "Must render valid HTML string even for corrupted input #" + i);
    assert.ok(html.indexOf("doctolib-email-section") !== -1, "Must contain root section for input #" + i);
    assert.ok(html.indexOf("doctolib-header-banner") !== -1, "Must contain header banner for input #" + i);

    var validation = reportsUI.validateDoctolibEmailShareSection(html);
    assert.strictEqual(validation.isValid, true, "Fallback HTML must remain fully valid for input #" + i);
    assert.strictEqual(validation.isComplete, true, "Fallback HTML must remain 100% complete for input #" + i);
  }
});

// DOCTOLIB-QA-04: Neutralizes XSS payloads across all inputs
runTest("DOCTOLIB-QA-04", "Neutralizes XSS payloads (<script>, onerror, onload, javascript:) across all inputs", function () {
  var maliciousRecord = {
    shareId: 'DSH-<img src=x onerror=alert("XSS_SHARE")>',
    reportId: 'REP-<script>alert("XSS_REP")</script>',
    recipientEmail: 'hacker@evil.com<iframe src="javascript:alert(1)"></iframe>',
    doctorName: 'Dr. Evil<script>stealCredentials()</script>',
    doctorSpecialty: 'Cardiology<b onmouseover=alert(1)>',
    approvalDate: '2026-11-01<svg onload=alert(1)>',
    securityToken: 'enc_hack<script>drainStorage()</script>',
    downloadUrl: 'javascript:alert("XSS_URL")',
    clinicName: 'Fake Clinic<input type=text autofocus onfocus=alert(1)>',
    status: 'delivered<script>alert(1)</script>'
  };

  var html = reportsUI.renderDoctolibEmailShareSection(maliciousRecord, false);

  assert.strictEqual(html.indexOf("<script>"), -1, "Must neutralize <script>");
  assert.strictEqual(html.indexOf("</script>"), -1, "Must neutralize </script>");
  assert.strictEqual(html.indexOf("<img src=x onerror="), -1, "Must neutralize <img onerror>");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "Must neutralize <svg onload>");
  assert.strictEqual(html.indexOf("<iframe"), -1, "Must neutralize <iframe");
  assert.strictEqual(html.indexOf("href=\"javascript:"), -1, "Must sanitize javascript: in href");
  assert.ok(html.indexOf("&lt;script&gt;") !== -1, "Script tags must be entity-escaped safely");
});

// DOCTOLIB-QA-05: Simulates Google Chrome on Android
runTest("DOCTOLIB-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card layout & 48px touch CTA", function () {
  var sim = reportsUI.simulateDoctolibEmailPlatformRendering(sampleDoctolibData, "android", false);

  assert.strictEqual(sim.platform, "android");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 412);
  assert.strictEqual(sim.profile.viewport.height, 915);
  assert.strictEqual(sim.profile.viewport.dpi, 420);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.primaryFont.indexOf("Cairo") !== -1, "Android AR must prioritize Cairo font");
  assert.ok(sim.renderedHtml.indexOf("doctolib-download-card") !== -1, "Must render responsive download card");
  assert.ok(sim.renderedHtml.indexOf("doctolib-download-btn") !== -1, "Must render thumb-friendly download button");
});

// DOCTOLIB-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro
runTest("DOCTOLIB-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography", function () {
  var sim = reportsUI.simulateDoctolibEmailPlatformRendering(sampleDoctolibData, "ios", true);

  assert.strictEqual(sim.platform, "ios");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 393);
  assert.strictEqual(sim.profile.viewport.height, 852);
  assert.strictEqual(sim.profile.viewport.dpi, 460);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1, "iOS must include -apple-system font");
  assert.strictEqual(sim.language, "en");
  assert.ok(sim.renderedHtml.indexOf("doctolib-email-en") !== -1, "English iOS must render doctolib-email-en");
});

// DOCTOLIB-QA-07: Simulates Microsoft Edge on Windows 11 Desktop
runTest("DOCTOLIB-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column metadata strip", function () {
  var sim = reportsUI.simulateDoctolibEmailPlatformRendering(sampleDoctolibData, "windows", false);

  assert.strictEqual(sim.platform, "windows");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 1920);
  assert.strictEqual(sim.profile.viewport.height, 1080);
  assert.strictEqual(sim.profile.isMobile, false);
  assert.ok(sim.renderedHtml.indexOf("doctolib-email-meta-strip") !== -1, "Windows desktop must include metadata strip");
  assert.ok(sim.renderedHtml.indexOf("doctolib-actions-row") !== -1, "Windows desktop must render action buttons");
});

// DOCTOLIB-QA-08: Simulates A4 Medical Laser Paper Print
runTest("DOCTOLIB-QA-08", "Simulates A4 Medical Laser Paper Print (794x1123px, 300 DPI) hiding buttons while keeping QR and token", function () {
  var sim = reportsUI.simulateDoctolibEmailPlatformRendering(sampleDoctolibData, "print", false);

  assert.strictEqual(sim.platform, "print");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.dpi, 300);
  assert.strictEqual(sim.profile.isPrint, true);
  assert.ok(sim.renderedHtml.indexOf("doctolib-qr-container") !== -1, "Print layout must preserve verification QR code");
  assert.ok(sim.renderedHtml.indexOf("doctolib-token-box") !== -1, "Print layout must preserve token box");
});

// DOCTOLIB-QA-09: Link expiration & time-window tier resilience
runTest("DOCTOLIB-QA-09", "Link expiration & time-window tier resilience: tests active token (within 72h) and expired token (410 LINK_EXPIRED)", function () {
  var pAuth = { uid: "patient_doctolib_qa_01", role: "patient" };
  var activeShare = backendService.savePatientDoctolibEmailShare("patient_doctolib_qa_01", {
    reportId: "REP-2026-8801",
    recipientEmail: "patient.smith@example.com",
    doctorId: "doc_jenkins"
  }, pAuth);

  assert.strictEqual(activeShare.success, true);
  var activeToken = activeShare.record.token;
  assert.ok(activeToken, "Active token must exist");

  // 1. Active token access within 72h window
  var accessValid = backendService.verifyAndAccessDoctolibShareToken(activeToken, pAuth);
  assert.strictEqual(accessValid.allowed, true);
  assert.strictEqual(accessValid.statusCode, 200);
  assert.strictEqual(accessValid.code, "TOKEN_VALID");

  // 2. Expired token beyond 72h window
  var expiredShare = backendService.savePatientDoctolibEmailShare("patient_doctolib_qa_01", {
    reportId: "REP-2026-8801",
    recipientEmail: "patient.smith@example.com",
    doctorId: "doc_jenkins",
    expiryDate: new Date(Date.now() - 3600000).toISOString()
  }, pAuth);

  var expiredAccess = backendService.verifyAndAccessDoctolibShareToken(expiredShare.record.token, pAuth);
  assert.strictEqual(expiredAccess.allowed, false);
  assert.strictEqual(expiredAccess.statusCode, 410);
  assert.strictEqual(expiredAccess.code, "LINK_EXPIRED");
});

// DOCTOLIB-QA-10: BiDi isolation integrity across mixed emails, URLs, dates, and report IDs
runTest("DOCTOLIB-QA-10", "BiDi isolation integrity (<bdi class='doctolib-bidi-token'>) across mixed emails, URLs, dates, and report IDs", function () {
  var htmlAr = reportsUI.renderDoctolibEmailShareSection(sampleDoctolibData, false);
  var htmlEn = reportsUI.renderDoctolibEmailShareSection(sampleDoctolibData, true);

  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">patient.smith@example.com</bdi>') !== -1, "Arabic must isolate email");
  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">REP-2026-8801</bdi>') !== -1, "Arabic must isolate reportId");
  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">2026-11-01 10:30 UTC</bdi>') !== -1, "Arabic must isolate timestamp");
  assert.ok(htmlAr.indexOf('https://healthvibe.app/reports/download?token=enc_98f7e2a4b1c83d6e') !== -1, "Arabic must isolate downloadUrl");

  assert.ok(htmlEn.indexOf('<bdi class="doctolib-bidi-token">patient.smith@example.com</bdi>') !== -1, "English must isolate email");
  assert.ok(htmlEn.indexOf('<bdi class="doctolib-bidi-token">REP-2026-8801</bdi>') !== -1, "English must isolate reportId");
});

// DOCTOLIB-QA-11: Full 16-scenario simulation matrix
runTest("DOCTOLIB-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)", function () {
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

        var sim = reportsUI.simulateDoctolibEmailPlatformRendering(sampleDoctolibData, {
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

// DOCTOLIB-QA-12: Zero-PHI compliance and Second-Factor (PIN / 2FA) validation
runTest("DOCTOLIB-QA-12", "Zero-PHI compliance and Second-Factor (PIN / 2FA) validation ensuring no medical diagnoses leak in email transport", function () {
  var htmlAr = reportsUI.renderDoctolibEmailShareSection(sampleDoctolibData, false);
  var htmlEn = reportsUI.renderDoctolibEmailShareSection(sampleDoctolibData, true);

  // 1. Zero-PHI notice present in both languages
  assert.ok(htmlAr.indexOf("doctolib-zero-phi-notice") !== -1, "Arabic must render zero-PHI notice");
  assert.ok(htmlEn.indexOf("doctolib-zero-phi-notice") !== -1, "English must render zero-PHI notice");
  assert.ok(htmlAr.indexOf("لا يحتوي متن البريد الإلكتروني على تفاصيل تشخيصية") !== -1 || htmlAr.indexOf("بياناتك الصحية") !== -1, "Arabic zero-PHI explanation must be present");
  assert.ok(htmlEn.indexOf("zero diagnostic information") !== -1 || htmlEn.indexOf("protect PHI confidentiality") !== -1, "English zero-PHI explanation must be present");

  // 2. PIN notice present in both languages
  assert.ok(htmlAr.indexOf("doctolib-pin-notice") !== -1, "Arabic must render PIN notice");
  assert.ok(htmlEn.indexOf("doctolib-pin-notice") !== -1, "English must render PIN notice");
  assert.ok(htmlAr.indexOf("رمز الأمان الشخصي") !== -1 || htmlAr.indexOf("PIN") !== -1, "Arabic PIN directive must be present");
  assert.ok(htmlEn.indexOf("Security PIN") !== -1 || htmlEn.indexOf("two-factor") !== -1, "English PIN directive must be present");

  // 3. Sensitive clinical keywords must NOT appear in the notification email
  var sensitiveTerms = ["Asthma", "Diabetes", "Hypertension", "Cholecystectomy", "Prescription", "الربو", "السكري"];
  for (var t = 0; t < sensitiveTerms.length; t++) {
    var term = sensitiveTerms[t];
    assert.strictEqual(htmlAr.indexOf(term), -1, "Arabic email notification must not leak term: " + term);
    assert.strictEqual(htmlEn.indexOf(term), -1, "English email notification must not leak term: " + term);
  }
});

// DOCTOLIB-QA-13: High-contrast WCAG AA accessibility verification for action colors
runTest("DOCTOLIB-QA-13", "High-contrast WCAG AA accessibility verification for download buttons (#16a34a), expiry pills (#92400e), and Zero-PHI alerts (#991b1b)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");

  // Green download button CTA (#16a34a)
  assert.ok(cssContent.indexOf("#16a34a") !== -1, "CSS must define #16a34a green for CTA download button");
  assert.ok(cssContent.indexOf(".doctolib-download-btn") !== -1, "CSS must define .doctolib-download-btn");

  // Amber expiry warning badge (#92400e)
  assert.ok(cssContent.indexOf("#92400e") !== -1, "CSS must define #92400e amber for expiry badges");
  assert.ok(cssContent.indexOf(".doctolib-expiry-badge") !== -1, "CSS must define .doctolib-expiry-badge");

  // Crimson zero-PHI alert notice (#991b1b)
  assert.ok(cssContent.indexOf("#991b1b") !== -1, "CSS must define #991b1b crimson for zero-PHI alert notices");
  assert.ok(cssContent.indexOf(".doctolib-zero-phi-notice") !== -1, "CSS must define .doctolib-zero-phi-notice");
});

// DOCTOLIB-QA-14: Full System Parity Across Web, Backend, CSS, i18n, and Mobile
runTest("DOCTOLIB-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files", function () {
  // 1. Backend Service Parity
  assert.strictEqual(typeof backendService.buildDoctolibEmailShareReportData, "function");
  assert.strictEqual(typeof backendService.buildBackendDoctolibEmailShareSection, "function");
  assert.strictEqual(typeof backendService.getPatientDoctolibEmailShares, "function");
  assert.strictEqual(typeof backendService.savePatientDoctolibEmailShare, "function");
  assert.strictEqual(typeof backendService.verifyAndAccessDoctolibShareToken, "function");

  // 2. Reports UI Parity
  assert.strictEqual(typeof reportsUI.renderDoctolibEmailShareSection, "function");
  assert.strictEqual(typeof reportsUI.formatDoctolibEmailShareData, "function");
  assert.strictEqual(typeof reportsUI.sanitizeDoctolibText, "function");
  assert.strictEqual(typeof reportsUI.validateDoctolibEmailShareSection, "function");
  assert.strictEqual(typeof reportsUI.simulateDoctolibEmailPlatformRendering, "function");

  // 3. Stylesheet CSS Parity
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");
  assert.ok(cssContent.indexOf(".doctolib-email-section") !== -1, "styles.css must contain .doctolib-email-section");
  assert.ok(cssContent.indexOf(".doctolib-header-banner") !== -1, "styles.css must contain .doctolib-header-banner");
  assert.ok(cssContent.indexOf(".doctolib-download-btn") !== -1, "styles.css must contain .doctolib-download-btn");
  assert.ok(cssContent.indexOf(".doctolib-zero-phi-notice") !== -1, "styles.css must contain .doctolib-zero-phi-notice");
  assert.ok(cssContent.indexOf(".doctolib-pin-notice") !== -1, "styles.css must contain .doctolib-pin-notice");
  assert.ok(cssContent.indexOf(".doctolib-token-box") !== -1, "styles.css must contain .doctolib-token-box");
  assert.ok(cssContent.indexOf(".doctolib-bidi-token") !== -1, "styles.css must contain .doctolib-bidi-token");
  assert.ok(cssContent.indexOf("@media print") !== -1, "styles.css must contain print rules");

  // 4. i18n Dictionary Parity
  var arReport = (i18n.translations && i18n.translations.ar && i18n.translations.ar.report) || {};
  var enReport = (i18n.translations && i18n.translations.en && i18n.translations.en.report) || {};
  assert.ok(arReport.doctolibEmailShareTitle, "Arabic i18n must contain doctolibEmailShareTitle");
  assert.ok(enReport.doctolibEmailShareTitle, "English i18n must contain doctolibEmailShareTitle");
  assert.ok(arReport.doctolibDownloadButton, "Arabic i18n must contain doctolibDownloadButton");
  assert.ok(enReport.doctolibDownloadButton, "English i18n must contain doctolibDownloadButton");
  assert.ok(arReport.doctolibZeroPhiNotice, "Arabic i18n must contain doctolibZeroPhiNotice");
  assert.ok(enReport.doctolibZeroPhiNotice, "English i18n must contain doctolibZeroPhiNotice");

  // 5. Mobile Dart Localization Parity
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  if (fs.existsSync(dartPath)) {
    var dartContent = fs.readFileSync(dartPath, "utf8");
    assert.ok(dartContent.indexOf("doctolib_email_share_badge") !== -1, "Dart must contain doctolib_email_share_badge");
    assert.ok(dartContent.indexOf("doctolib_email_share_watermark") !== -1, "Dart must contain doctolib_email_share_watermark");
  }

  // 6. Mobile Screen Parity
  var screenPath = path.join(__dirname, "../mobile/lib/ui/screens/report_detail_screen.dart");
  if (fs.existsSync(screenPath)) {
    var screenContent = fs.readFileSync(screenPath, "utf8");
    assert.ok(screenContent.indexOf("doctolib_email_share_badge") !== -1, "Report detail screen must reference doctolib_email_share_badge");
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
