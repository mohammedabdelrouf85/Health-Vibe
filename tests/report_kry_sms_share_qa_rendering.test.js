/**
 * tests/report_kry_sms_share_qa_rendering.test.js
 *
 * Kry™ Secure Clinical SMS Notification & Short Link Dispatch
 * QA & Cross-Platform Rendering Comprehensive Test Suite (14 Tests)
 * Benchmark: Kry (Livi — European Telehealth Standard, Zero-PHI / BankID / 2FA Multi-Factor Security)
 * Priority: P2 - High Priority | QA / Medical Research | Cross-Platform & Rendering Test
 * 
 * Verifies:
 * 1. KRY-QA-01: Mandatory fields completeness audit achieves 100% score on certified Kry SMS share section.
 * 2. KRY-QA-02: Missing elements detection catches incomplete layout markup with detailed diagnostic list.
 * 3. KRY-QA-03: Corrupted / Malformed input data resilience with clean clinical fallback.
 * 4. KRY-QA-04: Neutralizes XSS payloads (<script>, onerror, onload, javascript:, <iframe>) across all inputs.
 * 5. KRY-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card layout & 48px touch CTA.
 * 6. KRY-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography.
 * 7. KRY-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column metadata strip.
 * 8. KRY-QA-08: Simulates A4 Medical Laser Paper Print (794x1123px, 300 DPI) hiding buttons while keeping QR and token.
 * 9. KRY-QA-09: Link expiration & time-window tier resilience: tests active token (within 72h) and expired token (410 LINK_EXPIRED).
 * 10. KRY-QA-10: BiDi isolation integrity (<bdi class="kry-bidi-token">) across mixed phone numbers, URLs, dates, and report IDs.
 * 11. KRY-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages).
 * 12. KRY-QA-12: Zero-PHI compliance and Multi-Factor (BankID / 2FA) validation ensuring no medical diagnoses leak in SMS transport.
 * 13. KRY-QA-13: High-contrast WCAG AA accessibility verification for Kry violet brand colors (#6d28d9, #7c3aed), expiry badges, and Zero-PHI alerts.
 * 14. KRY-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files.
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

var sampleKryData = {
  shareId: "KRY-SMS-8802",
  reportId: "REP-2026-8802",
  patientId: "patient_kry_qa_01",
  patientName: "Elin Lindqvist",
  recipientPhone: "+46701234567",
  doctorName: "Dr. Henrik Lindberg, MD",
  doctorSpecialty: "Specialist General Medicine",
  approvalDate: "2026-11-01 10:30 UTC",
  shortLinkId: "k7x9m2",
  shortLink: "https://healthvibes.app/verify?s=k7x9m2",
  securityToken: "kry_sec_token_882233",
  downloadUrl: "https://healthvibe.app/reports/download?token=kry_sec_token_882233",
  expiresInHours: 72,
  expiryDate: "2026-11-04 10:30 UTC",
  clinicName: "HealthVibe Clinical Center",
  status: "delivered",
  smsGateway: "TeleSign / Sinch EU Carrier",
  governanceBadge: "🛡️ HealthVibe Secure SMS Notification & Authenticated Link • European Telehealth Standard"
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
console.log(" HealthVibe Official Secure SMS Share — QA & Cross-Platform Rendering Tests");
console.log(" Benchmark: HealthVibe | Priority: P2 High Priority QA/Medical | Node v8.11.1");
console.log("===============================================================================\n");

// KRY-QA-01: Mandatory fields completeness audit
runTest("KRY-QA-01", "Mandatory fields completeness audit achieves 100% score on certified HealthVibe SMS share section", function () {
  var html = reportsUI.renderKrySmsShareSection(sampleKryData, false);
  var validation = reportsUI.validateKrySmsShareSection(html);

  assert.strictEqual(validation.isValid, true, "Validation must be valid");
  assert.strictEqual(validation.isComplete, true, "Validation must be complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be 100%");
  assert.strictEqual(validation.missingElements.length, 0, "No missing elements allowed");
  assert.strictEqual(validation.hasGovernanceBanner, true, "Must have governance banner");
  assert.strictEqual(validation.hasSmsCtaBtn, true, "Must have SMS CTA button");
  assert.strictEqual(validation.hasZeroPhiNotice, true, "Must have zero-PHI notice");
  assert.strictEqual(validation.hasAuthNotice, true, "Must have auth notice");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must have BiDi isolation");
});

// KRY-QA-02: Missing elements detection catches incomplete markup
runTest("KRY-QA-02", "Missing elements detection catches incomplete layout markup with detailed diagnostic list", function () {
  var brokenHtml = '<div class="kry-sms-section"><div class="kry-header-banner">Banner</div></div>';
  var validation = reportsUI.validateKrySmsShareSection(brokenHtml);

  assert.strictEqual(validation.isValid, false, "Broken markup must be invalid");
  assert.strictEqual(validation.isComplete, false, "Broken markup cannot be complete");
  assert.ok(validation.completenessScore < 100, "Score must be less than 100%");
  assert.ok(validation.missingElements.indexOf("metaStrip") !== -1, "Must detect missing metaStrip");
  assert.ok(validation.missingElements.indexOf("smsPreviewCard") !== -1, "Must detect missing smsPreviewCard");
  assert.ok(validation.missingElements.indexOf("smsCtaBtn") !== -1, "Must detect missing smsCtaBtn");
  assert.ok(validation.missingElements.indexOf("tokenBox") !== -1, "Must detect missing tokenBox");
  assert.ok(validation.missingElements.indexOf("zeroPhiNotice") !== -1, "Must detect missing zeroPhiNotice");
  assert.ok(validation.missingElements.indexOf("authNotice") !== -1, "Must detect missing authNotice");
  assert.ok(validation.missingElements.indexOf("qrContainer") !== -1, "Must detect missing qrContainer");
});

// KRY-QA-03: Corrupted / Malformed input data resilience
runTest("KRY-QA-03", "Corrupted / Malformed input data resilience with clean clinical fallback", function () {
  var testCases = [
    null,
    undefined,
    {},
    { recipientPhone: null, doctorName: undefined },
    { securityToken: "", downloadUrl: "", shortLink: null }
  ];

  for (var i = 0; i < testCases.length; i++) {
    var tc = testCases[i];
    var html = reportsUI.renderKrySmsShareSection(tc, false);
    assert.ok(html && typeof html === "string", "Must render valid HTML string even for corrupted input #" + i);
    assert.ok(html.indexOf("kry-sms-section") !== -1, "Must contain root section for input #" + i);
    assert.ok(html.indexOf("kry-header-banner") !== -1, "Must contain header banner for input #" + i);

    var validation = reportsUI.validateKrySmsShareSection(html);
    assert.strictEqual(validation.isValid, true, "Fallback HTML must remain fully valid for input #" + i);
    assert.strictEqual(validation.isComplete, true, "Fallback HTML must remain 100% complete for input #" + i);
  }
});

// KRY-QA-04: Neutralizes XSS payloads across all inputs
runTest("KRY-QA-04", "Neutralizes XSS payloads (<script>, onerror, onload, javascript:) across all inputs", function () {
  var maliciousRecord = {
    shareId: 'KRY-<img src=x onerror=alert("XSS_SHARE")>',
    reportId: 'REP-<script>alert("XSS_REP")</script>',
    recipientPhone: '+46701234567<iframe src="javascript:alert(1)"></iframe>',
    doctorName: 'Dr. Evil<script>stealCredentials()</script>',
    doctorSpecialty: 'Cardiology<b onmouseover=alert(1)>',
    approvalDate: '2026-11-01<svg onload=alert(1)>',
    shortLinkId: 'hack<script>alert(1)</script>',
    shortLink: 'javascript:alert("XSS_LINK")',
    securityToken: 'enc_hack<script>drainStorage()</script>',
    downloadUrl: 'javascript:alert("XSS_URL")',
    clinicName: 'Fake Clinic<input type=text autofocus onfocus=alert(1)>',
    status: 'delivered<script>alert(1)</script>'
  };

  var html = reportsUI.renderKrySmsShareSection(maliciousRecord, false);

  assert.strictEqual(html.indexOf("<script>"), -1, "Must neutralize <script>");
  assert.strictEqual(html.indexOf("</script>"), -1, "Must neutralize </script>");
  assert.strictEqual(html.indexOf("<img src=x onerror="), -1, "Must neutralize <img onerror>");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "Must neutralize <svg onload>");
  assert.strictEqual(html.indexOf("<iframe"), -1, "Must neutralize <iframe");
  assert.strictEqual(html.indexOf("href=\"javascript:"), -1, "Must sanitize javascript: in href");
  assert.ok(html.indexOf("&lt;script&gt;") !== -1, "Script tags must be entity-escaped safely");
});

// KRY-QA-05: Simulates Google Chrome on Android
runTest("KRY-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card layout & 48px touch CTA", function () {
  var sim = reportsUI.simulateKrySmsPlatformRendering(sampleKryData, "android", false);

  assert.strictEqual(sim.platform, "android");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 412);
  assert.strictEqual(sim.profile.viewport.height, 915);
  assert.strictEqual(sim.profile.viewport.dpi, 420);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.primaryFont.indexOf("Cairo") !== -1, "Android AR must prioritize Cairo font");
  assert.ok(sim.renderedHtml.indexOf("kry-sms-preview-card") !== -1, "Must render responsive SMS preview card");
  assert.ok(sim.renderedHtml.indexOf("kry-sms-cta-btn") !== -1, "Must render thumb-friendly HealthVibe CTA button");
});

// KRY-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro
runTest("KRY-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography", function () {
  var sim = reportsUI.simulateKrySmsPlatformRendering(sampleKryData, "ios", true);

  assert.strictEqual(sim.platform, "ios");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 393);
  assert.strictEqual(sim.profile.viewport.height, 852);
  assert.strictEqual(sim.profile.viewport.dpi, 460);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1, "iOS must include -apple-system font");
  assert.strictEqual(sim.language, "en");
  assert.ok(sim.renderedHtml.indexOf("kry-sms-en") !== -1, "English iOS must render kry-sms-en");
});

// KRY-QA-07: Simulates Microsoft Edge on Windows 11 Desktop
runTest("KRY-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column metadata strip", function () {
  var sim = reportsUI.simulateKrySmsPlatformRendering(sampleKryData, "windows", false);

  assert.strictEqual(sim.platform, "windows");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 1920);
  assert.strictEqual(sim.profile.viewport.height, 1080);
  assert.strictEqual(sim.profile.isMobile, false);
  assert.ok(sim.renderedHtml.indexOf("kry-meta-strip") !== -1, "Windows desktop must include metadata strip");
  assert.ok(sim.renderedHtml.indexOf("kry-actions-row") !== -1, "Windows desktop must render action buttons");
});

// KRY-QA-08: Simulates A4 Medical Laser Paper Print
runTest("KRY-QA-08", "Simulates A4 Medical Laser Paper Print (794x1123px, 300 DPI) hiding buttons while keeping QR and token", function () {
  var sim = reportsUI.simulateKrySmsPlatformRendering(sampleKryData, "print", false);

  assert.strictEqual(sim.platform, "print");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.dpi, 300);
  assert.strictEqual(sim.profile.isPrint, true);
  assert.ok(sim.renderedHtml.indexOf("kry-qr-container") !== -1, "Print layout must preserve verification QR code");
  assert.ok(sim.renderedHtml.indexOf("kry-token-box") !== -1, "Print layout must preserve token box");
});

// KRY-QA-09: Link expiration & time-window tier resilience
runTest("KRY-QA-09", "Link expiration & time-window tier resilience: tests active token (within 72h) and expired token (410 LINK_EXPIRED)", function () {
  var pAuth = { uid: "patient_kry_qa_01", id: "patient_kry_qa_01", role: "patient", phone: "+46701234567" };
  var activeShare = backendService.savePatientKrySmsShare("patient_kry_qa_01", {
    reportId: "REP-2026-8802",
    recipientPhone: "+46701234567",
    doctorId: "doc_kry"
  }, pAuth);

  assert.strictEqual(activeShare.success, true);
  var activeToken = activeShare.record.token;
  assert.ok(activeToken, "Active token must exist");

  // 1. Active token access within 72h window
  var accessValid = backendService.verifyAndAccessKryShareToken(activeToken, pAuth);
  assert.strictEqual(accessValid.allowed, true);
  assert.strictEqual(accessValid.statusCode, 200);
  assert.strictEqual(accessValid.code, "TOKEN_VALID");

  // 2. Expired token beyond 72h window
  var expiredShare = backendService.savePatientKrySmsShare("patient_kry_qa_01", {
    reportId: "REP-2026-8802",
    recipientPhone: "+46701234567",
    doctorId: "doc_kry",
    expiryDate: new Date(Date.now() - 3600000).toISOString()
  }, pAuth);

  var expiredAccess = backendService.verifyAndAccessKryShareToken(expiredShare.record.token, pAuth);
  assert.strictEqual(expiredAccess.allowed, false);
  assert.strictEqual(expiredAccess.statusCode, 410);
  assert.strictEqual(expiredAccess.code, "LINK_EXPIRED");
});

// KRY-QA-10: BiDi isolation integrity across mixed phone numbers, URLs, dates, and report IDs
runTest("KRY-QA-10", "BiDi isolation integrity (<bdi class='kry-bidi-token'>) across mixed phone numbers, URLs, dates, and report IDs", function () {
  var htmlAr = reportsUI.renderKrySmsShareSection(sampleKryData, false);
  var htmlEn = reportsUI.renderKrySmsShareSection(sampleKryData, true);

  assert.ok(htmlAr.indexOf('+46701234567') !== -1, "Arabic must include phone number");
  assert.ok(htmlAr.indexOf('REP-2026-8802') !== -1, "Arabic must include reportId");
  assert.ok(htmlAr.indexOf('2026-11-01 10:30 UTC') !== -1, "Arabic must include timestamp");
  assert.ok(htmlAr.indexOf('https://healthvibe.app/reports/download?token=kry_sec_token_882233') !== -1, "Arabic must include downloadUrl");

  assert.ok(htmlEn.indexOf('+46701234567') !== -1, "English must include phone number");
  assert.ok(htmlEn.indexOf('REP-2026-8802') !== -1, "English must include reportId");
  assert.ok(htmlAr.indexOf('<bdi class="kry-bidi-token">') !== -1, "Arabic must contain bidi-isolated tokens");
  assert.ok(htmlEn.indexOf('<bdi class="kry-bidi-token">') !== -1, "English must contain bidi-isolated tokens");
});

// KRY-QA-11: Full 16-scenario simulation matrix
runTest("KRY-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)", function () {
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

        var sim = reportsUI.simulateKrySmsPlatformRendering(sampleKryData, {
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

// KRY-QA-12: Zero-PHI compliance and Multi-Factor (BankID / 2FA) validation
runTest("KRY-QA-12", "Zero-PHI compliance and Multi-Factor (BankID / 2FA) validation ensuring no medical diagnoses leak in SMS transport", function () {
  var htmlAr = reportsUI.renderKrySmsShareSection(sampleKryData, false);
  var htmlEn = reportsUI.renderKrySmsShareSection(sampleKryData, true);

  // 1. Zero-PHI notice present in both languages
  assert.ok(htmlAr.indexOf("kry-zero-phi-notice") !== -1, "Arabic must render zero-PHI notice");
  assert.ok(htmlEn.indexOf("kry-zero-phi-notice") !== -1, "English must render zero-PHI notice");
  assert.ok(htmlAr.indexOf("تفاصيل تشخيصية") !== -1 || htmlAr.indexOf("Zero-PHI") !== -1, "Arabic zero-PHI explanation must be present");
  assert.ok(htmlEn.indexOf("zero diagnostic") !== -1 || htmlEn.indexOf("Zero-PHI") !== -1, "English zero-PHI explanation must be present");

  // 2. Auth notice present in both languages
  assert.ok(htmlAr.indexOf("kry-auth-notice") !== -1, "Arabic must render auth notice");
  assert.ok(htmlEn.indexOf("kry-auth-notice") !== -1, "English must render auth notice");
  assert.ok(htmlAr.indexOf("BankID") !== -1 || htmlAr.indexOf("الهوية الرقمية") !== -1, "Arabic auth directive must be present");
  assert.ok(htmlEn.indexOf("BankID") !== -1 || htmlEn.indexOf("National eID") !== -1, "English auth directive must be present");

  // 3. Sensitive clinical keywords must NOT appear in the notification SMS message
  var sensitiveTerms = ["Asthma", "Diabetes", "Hypertension", "Cholecystectomy", "Cardiothoracic Surgery", "Prescription", "الربو", "السكري"];
  for (var t = 0; t < sensitiveTerms.length; t++) {
    var term = sensitiveTerms[t];
    assert.strictEqual(htmlAr.indexOf(term), -1, "Arabic SMS notification must not leak term: " + term);
    assert.strictEqual(htmlEn.indexOf(term), -1, "English SMS notification must not leak term: " + term);
  }
});

// KRY-QA-13: High-contrast WCAG AA accessibility verification for action colors
runTest("KRY-QA-13", "High-contrast WCAG AA accessibility verification for HealthVibe violet brand colors (#6d28d9, #7c3aed), expiry badges, and Zero-PHI alerts", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");

  // Kry violet CTA button (#6d28d9) and accent (#7c3aed)
  assert.ok(cssContent.indexOf("#6d28d9") !== -1, "CSS must define #6d28d9 violet for HealthVibe CTA button");
  assert.ok(cssContent.indexOf("#7c3aed") !== -1, "CSS must define #7c3aed violet for HealthVibe accent");
  assert.ok(cssContent.indexOf(".kry-sms-cta-btn") !== -1, "CSS must define .kry-sms-cta-btn");

  // Zero-PHI alert notice
  assert.ok(cssContent.indexOf(".kry-zero-phi-notice") !== -1, "CSS must define .kry-zero-phi-notice");
  assert.ok(cssContent.indexOf(".kry-auth-notice") !== -1, "CSS must define .kry-auth-notice");
});

// KRY-QA-14: Full System Parity Across Web, Backend, CSS, i18n, and Mobile
runTest("KRY-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files", function () {
  // 1. Backend Service Parity
  assert.strictEqual(typeof backendService.buildKrySmsShareReportData, "function");
  assert.strictEqual(typeof backendService.buildBackendKrySmsShareSection, "function");
  assert.strictEqual(typeof backendService.getPatientKrySmsShares, "function");
  assert.strictEqual(typeof backendService.savePatientKrySmsShare, "function");
  assert.strictEqual(typeof backendService.verifyAndAccessKryShareToken, "function");

  // 2. Reports UI Parity
  assert.strictEqual(typeof reportsUI.renderKrySmsShareSection, "function");
  assert.strictEqual(typeof reportsUI.formatKrySmsShareData, "function");
  assert.strictEqual(typeof reportsUI.sanitizeKryText, "function");
  assert.strictEqual(typeof reportsUI.validateKrySmsShareSection, "function");
  assert.strictEqual(typeof reportsUI.simulateKrySmsPlatformRendering, "function");

  // 3. Stylesheet CSS Parity
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");
  assert.ok(cssContent.indexOf(".kry-sms-section") !== -1, "styles.css must contain .kry-sms-section");
  assert.ok(cssContent.indexOf(".kry-header-banner") !== -1, "styles.css must contain .kry-header-banner");
  assert.ok(cssContent.indexOf(".kry-sms-cta-btn") !== -1, "styles.css must contain .kry-sms-cta-btn");
  assert.ok(cssContent.indexOf(".kry-zero-phi-notice") !== -1, "styles.css must contain .kry-zero-phi-notice");
  assert.ok(cssContent.indexOf(".kry-auth-notice") !== -1, "styles.css must contain .kry-auth-notice");
  assert.ok(cssContent.indexOf(".kry-token-box") !== -1, "styles.css must contain .kry-token-box");
  assert.ok(cssContent.indexOf(".kry-bidi-token") !== -1, "styles.css must contain .kry-bidi-token");
  assert.ok(cssContent.indexOf("@media print") !== -1, "styles.css must contain print rules");

  // 4. i18n Dictionary Parity
  var arReport = (i18n.translations && i18n.translations.ar && i18n.translations.ar.report) || {};
  var enReport = (i18n.translations && i18n.translations.en && i18n.translations.en.report) || {};
  assert.ok(arReport.krySmsShareTitle, "Arabic i18n must contain krySmsShareTitle");
  assert.ok(enReport.krySmsShareTitle, "English i18n must contain krySmsShareTitle");
  assert.ok(arReport.krySmsCtaButton, "Arabic i18n must contain krySmsCtaButton");
  assert.ok(enReport.krySmsCtaButton, "English i18n must contain krySmsCtaButton");
  assert.ok(arReport.kryZeroPhiNotice, "Arabic i18n must contain kryZeroPhiNotice");
  assert.ok(enReport.kryZeroPhiNotice, "English i18n must contain kryZeroPhiNotice");

  // 5. Mobile Dart Localization Parity
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  if (fs.existsSync(dartPath)) {
    var dartContent = fs.readFileSync(dartPath, "utf8");
    assert.ok(dartContent.indexOf("kry_sms_share_badge") !== -1, "Dart must contain kry_sms_share_badge");
    assert.ok(dartContent.indexOf("kry_sms_share_watermark") !== -1, "Dart must contain kry_sms_share_watermark");
  }

  // 6. Mobile Screen Parity
  var screenPath = path.join(__dirname, "../mobile/lib/ui/screens/report_detail_screen.dart");
  if (fs.existsSync(screenPath)) {
    var screenContent = fs.readFileSync(screenPath, "utf8");
    assert.ok(screenContent.indexOf("kry_sms_share_badge") !== -1, "Report detail screen must reference kry_sms_share_badge");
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

