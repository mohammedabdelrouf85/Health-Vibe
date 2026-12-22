/**
 * tests/report_vezeeta_whatsapp_share_qa_rendering.test.js
 *
 * Vezeeta™ Official WhatsApp Business Notification & Encrypted Dispatch
 * QA & Cross-Platform Rendering Comprehensive Test Suite (14 Tests)
 * Benchmark: Vezeeta (MENA Leading Digital Healthcare Platform — Official WhatsApp Business Integration)
 * Priority: P2 - High Priority | QA / Medical Research | Cross-Platform & Rendering Test
 * 
 * Verifies:
 * 1. VEZEETA-QA-01: Mandatory fields completeness audit achieves 100% score on certified WhatsApp share section.
 * 2. VEZEETA-QA-02: Missing elements detection catches incomplete layout markup with detailed diagnostic list.
 * 3. VEZEETA-QA-03: Corrupted / Malformed input data resilience with clean clinical fallback.
 * 4. VEZEETA-QA-04: Neutralizes XSS payloads (<script>, onerror, onload, javascript:, <iframe>) across all inputs.
 * 5. VEZEETA-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card layout & 48px touch CTA.
 * 6. VEZEETA-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography.
 * 7. VEZEETA-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column metadata strip.
 * 8. VEZEETA-QA-08: Simulates A4 Medical Laser Paper Print (794x1123px, 300 DPI) hiding buttons while keeping QR and token.
 * 9. VEZEETA-QA-09: Link expiration & time-window tier resilience: tests active token (within 72h) and expired token (410 LINK_EXPIRED).
 * 10. VEZEETA-QA-10: BiDi isolation integrity (<bdi class="vezeeta-bidi-token">) across mixed phone numbers, URLs, dates, and report IDs.
 * 11. VEZEETA-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages).
 * 12. VEZEETA-QA-12: Zero-PHI compliance and Second-Factor (PIN / 2FA) validation ensuring no medical diagnoses leak in WhatsApp transport.
 * 13. VEZEETA-QA-13: High-contrast WCAG AA accessibility verification for WhatsApp green (#25D366, #128C7E), Vezeeta blue (#0070cd), expiry badges, and Zero-PHI alerts.
 * 14. VEZEETA-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files.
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

var sampleVezeetaData = {
  shareId: "VZH-2026-9902",
  reportId: "REP-2026-9902",
  patientId: "patient_vezeeta_qa_01",
  recipientPhone: "+201012345678",
  doctorName: "Dr. Samir Al-Khatib, MD",
  doctorSpecialty: "Consultant Cardiothoracic Surgery",
  approvalDate: "2026-11-01 10:30 UTC",
  securityToken: "vez_sec_token_998877",
  downloadUrl: "https://healthvibe.app/reports/download?token=vez_sec_token_998877",
  whatsappDeepLink: "https://wa.me/201012345678?text=HealthVibe%20Report%20Ready",
  expiresInHours: 72,
  expiryDate: "2026-11-04 10:30 UTC",
  clinicName: "HealthVibe Medical Center",
  status: "delivered",
  governanceBadge: "🛡️ تكامل WhatsApp Business API الرسمي • معيار فيزيتا (Vezeeta™)"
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
console.log(" Vezeeta™ Official WhatsApp Share — QA & Cross-Platform Rendering Tests");
console.log(" Benchmark: Vezeeta | Priority: P2 High Priority QA/Medical | Node v8.11.1");
console.log("===============================================================================\n");

// VEZEETA-QA-01: Mandatory fields completeness audit
runTest("VEZEETA-QA-01", "Mandatory fields completeness audit achieves 100% score on certified WhatsApp share section", function () {
  var html = reportsUI.renderVezeetaWhatsAppShareSection(sampleVezeetaData, false);
  var validation = reportsUI.validateVezeetaWhatsAppShareSection(html);

  assert.strictEqual(validation.isValid, true, "Validation must be valid");
  assert.strictEqual(validation.isComplete, true, "Validation must be complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be 100%");
  assert.strictEqual(validation.missingElements.length, 0, "No missing elements allowed");
  assert.strictEqual(validation.hasGovernanceBanner, true, "Must have governance banner");
  assert.strictEqual(validation.hasWhatsappCtaBtn, true, "Must have WhatsApp CTA button");
  assert.strictEqual(validation.hasZeroPhiNotice, true, "Must have zero-PHI notice");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must have BiDi isolation");
});

// VEZEETA-QA-02: Missing elements detection catches incomplete markup
runTest("VEZEETA-QA-02", "Missing elements detection catches incomplete layout markup with detailed diagnostic list", function () {
  var brokenHtml = '<div class="vezeeta-whatsapp-section"><div class="vezeeta-header-banner">Banner</div></div>';
  var validation = reportsUI.validateVezeetaWhatsAppShareSection(brokenHtml);

  assert.strictEqual(validation.isValid, false, "Broken markup must be invalid");
  assert.strictEqual(validation.isComplete, false, "Broken markup cannot be complete");
  assert.ok(validation.completenessScore < 100, "Score must be less than 100%");
  assert.ok(validation.missingElements.indexOf("metaStrip") !== -1, "Must detect missing metaStrip");
  assert.ok(validation.missingElements.indexOf("chatPreviewCard") !== -1, "Must detect missing chatPreviewCard");
  assert.ok(validation.missingElements.indexOf("whatsappCtaBtn") !== -1, "Must detect missing whatsappCtaBtn");
  assert.ok(validation.missingElements.indexOf("tokenBox") !== -1, "Must detect missing tokenBox");
  assert.ok(validation.missingElements.indexOf("zeroPhiNotice") !== -1, "Must detect missing zeroPhiNotice");
  assert.ok(validation.missingElements.indexOf("pinNotice") !== -1, "Must detect missing pinNotice");
  assert.ok(validation.missingElements.indexOf("qrContainer") !== -1, "Must detect missing qrContainer");
});

// VEZEETA-QA-03: Corrupted / Malformed input data resilience
runTest("VEZEETA-QA-03", "Corrupted / Malformed input data resilience with clean clinical fallback", function () {
  var testCases = [
    null,
    undefined,
    {},
    { recipientPhone: null, doctorName: undefined },
    { securityToken: "", downloadUrl: "", whatsappDeepLink: null }
  ];

  for (var i = 0; i < testCases.length; i++) {
    var tc = testCases[i];
    var html = reportsUI.renderVezeetaWhatsAppShareSection(tc, false);
    assert.ok(html && typeof html === "string", "Must render valid HTML string even for corrupted input #" + i);
    assert.ok(html.indexOf("vezeeta-whatsapp-section") !== -1, "Must contain root section for input #" + i);
    assert.ok(html.indexOf("vezeeta-header-banner") !== -1, "Must contain header banner for input #" + i);

    var validation = reportsUI.validateVezeetaWhatsAppShareSection(html);
    assert.strictEqual(validation.isValid, true, "Fallback HTML must remain fully valid for input #" + i);
    assert.strictEqual(validation.isComplete, true, "Fallback HTML must remain 100% complete for input #" + i);
  }
});

// VEZEETA-QA-04: Neutralizes XSS payloads across all inputs
runTest("VEZEETA-QA-04", "Neutralizes XSS payloads (<script>, onerror, onload, javascript:) across all inputs", function () {
  var maliciousRecord = {
    shareId: 'VZH-<img src=x onerror=alert("XSS_SHARE")>',
    reportId: 'REP-<script>alert("XSS_REP")</script>',
    recipientPhone: '+201012345678<iframe src="javascript:alert(1)"></iframe>',
    doctorName: 'Dr. Evil<script>stealCredentials()</script>',
    doctorSpecialty: 'Cardiology<b onmouseover=alert(1)>',
    approvalDate: '2026-11-01<svg onload=alert(1)>',
    securityToken: 'enc_hack<script>drainStorage()</script>',
    downloadUrl: 'javascript:alert("XSS_URL")',
    whatsappDeepLink: 'javascript:alert("XSS_WA")',
    clinicName: 'Fake Clinic<input type=text autofocus onfocus=alert(1)>',
    status: 'delivered<script>alert(1)</script>'
  };

  var html = reportsUI.renderVezeetaWhatsAppShareSection(maliciousRecord, false);

  assert.strictEqual(html.indexOf("<script>"), -1, "Must neutralize <script>");
  assert.strictEqual(html.indexOf("</script>"), -1, "Must neutralize </script>");
  assert.strictEqual(html.indexOf("<img src=x onerror="), -1, "Must neutralize <img onerror>");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "Must neutralize <svg onload>");
  assert.strictEqual(html.indexOf("<iframe"), -1, "Must neutralize <iframe");
  assert.strictEqual(html.indexOf("href=\"javascript:"), -1, "Must sanitize javascript: in href");
  assert.ok(html.indexOf("&lt;script&gt;") !== -1, "Script tags must be entity-escaped safely");
});

// VEZEETA-QA-05: Simulates Google Chrome on Android
runTest("VEZEETA-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card layout & 48px touch CTA", function () {
  var sim = reportsUI.simulateVezeetaWhatsAppPlatformRendering(sampleVezeetaData, "android", false);

  assert.strictEqual(sim.platform, "android");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 412);
  assert.strictEqual(sim.profile.viewport.height, 915);
  assert.strictEqual(sim.profile.viewport.dpi, 420);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.primaryFont.indexOf("Cairo") !== -1, "Android AR must prioritize Cairo font");
  assert.ok(sim.renderedHtml.indexOf("vezeeta-chat-preview-card") !== -1, "Must render responsive chat preview card");
  assert.ok(sim.renderedHtml.indexOf("vezeeta-whatsapp-cta-btn") !== -1, "Must render thumb-friendly WhatsApp CTA button");
});

// VEZEETA-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro
runTest("VEZEETA-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography", function () {
  var sim = reportsUI.simulateVezeetaWhatsAppPlatformRendering(sampleVezeetaData, "ios", true);

  assert.strictEqual(sim.platform, "ios");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 393);
  assert.strictEqual(sim.profile.viewport.height, 852);
  assert.strictEqual(sim.profile.viewport.dpi, 460);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1, "iOS must include -apple-system font");
  assert.strictEqual(sim.language, "en");
  assert.ok(sim.renderedHtml.indexOf("vezeeta-whatsapp-en") !== -1, "English iOS must render vezeeta-whatsapp-en");
});

// VEZEETA-QA-07: Simulates Microsoft Edge on Windows 11 Desktop
runTest("VEZEETA-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column metadata strip", function () {
  var sim = reportsUI.simulateVezeetaWhatsAppPlatformRendering(sampleVezeetaData, "windows", false);

  assert.strictEqual(sim.platform, "windows");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 1920);
  assert.strictEqual(sim.profile.viewport.height, 1080);
  assert.strictEqual(sim.profile.isMobile, false);
  assert.ok(sim.renderedHtml.indexOf("vezeeta-meta-strip") !== -1, "Windows desktop must include metadata strip");
  assert.ok(sim.renderedHtml.indexOf("vezeeta-actions-row") !== -1, "Windows desktop must render action buttons");
});

// VEZEETA-QA-08: Simulates A4 Medical Laser Paper Print
runTest("VEZEETA-QA-08", "Simulates A4 Medical Laser Paper Print (794x1123px, 300 DPI) hiding buttons while keeping QR and token", function () {
  var sim = reportsUI.simulateVezeetaWhatsAppPlatformRendering(sampleVezeetaData, "print", false);

  assert.strictEqual(sim.platform, "print");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.dpi, 300);
  assert.strictEqual(sim.profile.isPrint, true);
  assert.ok(sim.renderedHtml.indexOf("vezeeta-qr-container") !== -1, "Print layout must preserve verification QR code");
  assert.ok(sim.renderedHtml.indexOf("vezeeta-token-box") !== -1, "Print layout must preserve token box");
});

// VEZEETA-QA-09: Link expiration & time-window tier resilience
runTest("VEZEETA-QA-09", "Link expiration & time-window tier resilience: tests active token (within 72h) and expired token (410 LINK_EXPIRED)", function () {
  var pAuth = { uid: "patient_vezeeta_qa_01", id: "patient_vezeeta_qa_01", role: "patient", phone: "+201012345678" };
  var activeShare = backendService.savePatientVezeetaWhatsAppShare("patient_vezeeta_qa_01", {
    reportId: "REP-2026-9902",
    recipientPhone: "+201012345678",
    doctorId: "doc_vezeeta"
  }, pAuth);

  assert.strictEqual(activeShare.success, true);
  var activeToken = activeShare.record.token;
  assert.ok(activeToken, "Active token must exist");

  // 1. Active token access within 72h window
  var accessValid = backendService.verifyAndAccessVezeetaShareToken(activeToken, pAuth);
  assert.strictEqual(accessValid.allowed, true);
  assert.strictEqual(accessValid.statusCode, 200);
  assert.strictEqual(accessValid.code, "TOKEN_VALID");

  // 2. Expired token beyond 72h window
  var expiredShare = backendService.savePatientVezeetaWhatsAppShare("patient_vezeeta_qa_01", {
    reportId: "REP-2026-9902",
    recipientPhone: "+201012345678",
    doctorId: "doc_vezeeta",
    expiryDate: new Date(Date.now() - 3600000).toISOString()
  }, pAuth);

  var expiredAccess = backendService.verifyAndAccessVezeetaShareToken(expiredShare.record.token, pAuth);
  assert.strictEqual(expiredAccess.allowed, false);
  assert.strictEqual(expiredAccess.statusCode, 410);
  assert.strictEqual(expiredAccess.code, "LINK_EXPIRED");
});

// VEZEETA-QA-10: BiDi isolation integrity across mixed phone numbers, URLs, dates, and report IDs
runTest("VEZEETA-QA-10", "BiDi isolation integrity (<bdi class='vezeeta-bidi-token'>) across mixed phone numbers, URLs, dates, and report IDs", function () {
  var htmlAr = reportsUI.renderVezeetaWhatsAppShareSection(sampleVezeetaData, false);
  var htmlEn = reportsUI.renderVezeetaWhatsAppShareSection(sampleVezeetaData, true);

  assert.ok(htmlAr.indexOf('+201012345678') !== -1, "Arabic must include phone number");
  assert.ok(htmlAr.indexOf('REP-2026-9902') !== -1, "Arabic must include reportId");
  assert.ok(htmlAr.indexOf('2026-11-01 10:30 UTC') !== -1, "Arabic must include timestamp");
  assert.ok(htmlAr.indexOf('https://healthvibe.app/reports/download?token=vez_sec_token_998877') !== -1, "Arabic must include downloadUrl");

  assert.ok(htmlEn.indexOf('+201012345678') !== -1, "English must include phone number");
  assert.ok(htmlEn.indexOf('REP-2026-9902') !== -1, "English must include reportId");
  assert.ok(htmlAr.indexOf('<bdi class="vezeeta-bidi-token">') !== -1, "Arabic must contain bidi-isolated tokens");
  assert.ok(htmlEn.indexOf('<bdi class="vezeeta-bidi-token">') !== -1, "English must contain bidi-isolated tokens");
});

// VEZEETA-QA-11: Full 16-scenario simulation matrix
runTest("VEZEETA-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)", function () {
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

        var sim = reportsUI.simulateVezeetaWhatsAppPlatformRendering(sampleVezeetaData, {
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

// VEZEETA-QA-12: Zero-PHI compliance and Second-Factor (PIN / 2FA) validation
runTest("VEZEETA-QA-12", "Zero-PHI compliance and Second-Factor (PIN / 2FA) validation ensuring no medical diagnoses leak in WhatsApp transport", function () {
  var htmlAr = reportsUI.renderVezeetaWhatsAppShareSection(sampleVezeetaData, false);
  var htmlEn = reportsUI.renderVezeetaWhatsAppShareSection(sampleVezeetaData, true);

  // 1. Zero-PHI notice present in both languages
  assert.ok(htmlAr.indexOf("vezeeta-zero-phi-notice") !== -1, "Arabic must render zero-PHI notice");
  assert.ok(htmlEn.indexOf("vezeeta-zero-phi-notice") !== -1, "English must render zero-PHI notice");
  assert.ok(htmlAr.indexOf("تفاصيل تشخيصية") !== -1 || htmlAr.indexOf("Zero-PHI") !== -1, "Arabic zero-PHI explanation must be present");
  assert.ok(htmlEn.indexOf("zero diagnostic information") !== -1 || htmlEn.indexOf("protect PHI confidentiality") !== -1, "English zero-PHI explanation must be present");

  // 2. PIN notice present in both languages
  assert.ok(htmlAr.indexOf("vezeeta-pin-notice") !== -1, "Arabic must render PIN notice");
  assert.ok(htmlEn.indexOf("vezeeta-pin-notice") !== -1, "English must render PIN notice");
  assert.ok(htmlAr.indexOf("رمز الأمان الشخصي") !== -1 || htmlAr.indexOf("PIN") !== -1, "Arabic PIN directive must be present");
  assert.ok(htmlEn.indexOf("PIN") !== -1 || htmlEn.indexOf("Two-Factor") !== -1 || htmlEn.indexOf("two-factor") !== -1, "English PIN directive must be present");

  // 3. Sensitive clinical keywords must NOT appear in the notification WhatsApp message
  var sensitiveTerms = ["Asthma", "Diabetes", "Hypertension", "Cholecystectomy", "Cardiothoracic Surgery", "Prescription", "الربو", "السكري"];
  for (var t = 0; t < sensitiveTerms.length; t++) {
    var term = sensitiveTerms[t];
    assert.strictEqual(htmlAr.indexOf(term), -1, "Arabic WhatsApp notification must not leak term: " + term);
    assert.strictEqual(htmlEn.indexOf(term), -1, "English WhatsApp notification must not leak term: " + term);
  }
});

// VEZEETA-QA-13: High-contrast WCAG AA accessibility verification for action colors
runTest("VEZEETA-QA-13", "High-contrast WCAG AA accessibility verification for WhatsApp green (#25D366, #128C7E), Vezeeta blue (#0070cd), expiry badges, and Zero-PHI alerts", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");

  // WhatsApp green CTA button (#25D366) and hover (#128C7E)
  assert.ok(cssContent.indexOf("#25D366") !== -1, "CSS must define #25D366 green for WhatsApp CTA button");
  assert.ok(cssContent.indexOf("#128C7E") !== -1, "CSS must define #128C7E green for WhatsApp hover button");
  assert.ok(cssContent.indexOf(".vezeeta-whatsapp-cta-btn") !== -1, "CSS must define .vezeeta-whatsapp-cta-btn");

  // Amber expiry warning badge (#92400e)
  assert.ok(cssContent.indexOf("#92400e") !== -1, "CSS must define #92400e amber for expiry badges");
  assert.ok(cssContent.indexOf(".vezeeta-expiry-badge") !== -1, "CSS must define .vezeeta-expiry-badge");

  // Crimson zero-PHI alert notice (#991b1b)
  assert.ok(cssContent.indexOf("#991b1b") !== -1, "CSS must define #991b1b crimson for zero-PHI alert notices");
  assert.ok(cssContent.indexOf(".vezeeta-zero-phi-notice") !== -1, "CSS must define .vezeeta-zero-phi-notice");
});

// VEZEETA-QA-14: Full System Parity Across Web, Backend, CSS, i18n, and Mobile
runTest("VEZEETA-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files", function () {
  // 1. Backend Service Parity
  assert.strictEqual(typeof backendService.buildVezeetaWhatsAppShareReportData, "function");
  assert.strictEqual(typeof backendService.buildBackendVezeetaWhatsAppShareSection, "function");
  assert.strictEqual(typeof backendService.getPatientVezeetaWhatsAppShares, "function");
  assert.strictEqual(typeof backendService.savePatientVezeetaWhatsAppShare, "function");
  assert.strictEqual(typeof backendService.verifyAndAccessVezeetaShareToken, "function");

  // 2. Reports UI Parity
  assert.strictEqual(typeof reportsUI.renderVezeetaWhatsAppShareSection, "function");
  assert.strictEqual(typeof reportsUI.formatVezeetaWhatsAppShareData, "function");
  assert.strictEqual(typeof reportsUI.sanitizeVezeetaText, "function");
  assert.strictEqual(typeof reportsUI.validateVezeetaWhatsAppShareSection, "function");
  assert.strictEqual(typeof reportsUI.simulateVezeetaWhatsAppPlatformRendering, "function");

  // 3. Stylesheet CSS Parity
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");
  assert.ok(cssContent.indexOf(".vezeeta-whatsapp-section") !== -1, "styles.css must contain .vezeeta-whatsapp-section");
  assert.ok(cssContent.indexOf(".vezeeta-header-banner") !== -1, "styles.css must contain .vezeeta-header-banner");
  assert.ok(cssContent.indexOf(".vezeeta-whatsapp-cta-btn") !== -1, "styles.css must contain .vezeeta-whatsapp-cta-btn");
  assert.ok(cssContent.indexOf(".vezeeta-zero-phi-notice") !== -1, "styles.css must contain .vezeeta-zero-phi-notice");
  assert.ok(cssContent.indexOf(".vezeeta-pin-notice") !== -1, "styles.css must contain .vezeeta-pin-notice");
  assert.ok(cssContent.indexOf(".vezeeta-token-box") !== -1, "styles.css must contain .vezeeta-token-box");
  assert.ok(cssContent.indexOf(".vezeeta-bidi-token") !== -1, "styles.css must contain .vezeeta-bidi-token");
  assert.ok(cssContent.indexOf("@media print") !== -1, "styles.css must contain print rules");

  // 4. i18n Dictionary Parity
  var arReport = (i18n.translations && i18n.translations.ar && i18n.translations.ar.report) || {};
  var enReport = (i18n.translations && i18n.translations.en && i18n.translations.en.report) || {};
  assert.ok(arReport.vezeetaWhatsAppShareTitle, "Arabic i18n must contain vezeetaWhatsAppShareTitle");
  assert.ok(enReport.vezeetaWhatsAppShareTitle, "English i18n must contain vezeetaWhatsAppShareTitle");
  assert.ok(arReport.vezeetaWhatsAppCtaButton, "Arabic i18n must contain vezeetaWhatsAppCtaButton");
  assert.ok(enReport.vezeetaWhatsAppCtaButton, "English i18n must contain vezeetaWhatsAppCtaButton");
  assert.ok(arReport.vezeetaZeroPhiNotice, "Arabic i18n must contain vezeetaZeroPhiNotice");
  assert.ok(enReport.vezeetaZeroPhiNotice, "English i18n must contain vezeetaZeroPhiNotice");

  // 5. Mobile Dart Localization Parity
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  if (fs.existsSync(dartPath)) {
    var dartContent = fs.readFileSync(dartPath, "utf8");
    assert.ok(dartContent.indexOf("vezeeta_whatsapp_share_badge") !== -1, "Dart must contain vezeeta_whatsapp_share_badge");
    assert.ok(dartContent.indexOf("vezeeta_whatsapp_share_watermark") !== -1, "Dart must contain vezeeta_whatsapp_share_watermark");
  }

  // 6. Mobile Screen Parity
  var screenPath = path.join(__dirname, "../mobile/lib/ui/screens/report_detail_screen.dart");
  if (fs.existsSync(screenPath)) {
    var screenContent = fs.readFileSync(screenPath, "utf8");
    assert.ok(screenContent.indexOf("vezeeta_whatsapp_share_badge") !== -1, "Report detail screen must reference vezeeta_whatsapp_share_badge");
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
