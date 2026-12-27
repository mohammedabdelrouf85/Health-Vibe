/**
 * Test Suite #85: Kry™ Secure Clinical SMS Notification & Short Link Dispatch Layout & Template
 * Competitive Feature: Automated SMS Alert with Encrypted Short Link upon Physician Approval (P1 MVP)
 * Benchmark: Kry (Livi — European Telehealth & Digital Health Leader)
 * Standards: European Telehealth Standard, GDPR Art. 32 Security of Processing, BankID / 2FA, Zero-PHI In-Transit
 */

var assert = require("assert");
var ReportsUI = require("../app/modules/reports/reports-ui.js");

var mockShareRecord = {
  shareId: "KRY-SMS-2026-901",
  reportId: "REP-2026-8801",
  patientName: "إلين ليندكفيست",
  patientNameEn: "Elin Lindqvist",
  recipientPhone: "+46 70 123 4567",
  doctorName: "Dr. Henrik Lindberg, MD",
  doctorSpecialty: "Specialist General Medicine",
  approvalDate: "2026-11-01 10:30 UTC",
  shortLinkId: "k7x9m2",
  shortLink: "https://healthvibes.app/verify?s=k7x9m2",
  securityToken: "kry_sec_99a8b7c6d5",
  downloadUrl: "https://healthvibe.app/reports/download?token=kry_sec_99a8b7c6d5",
  expiresInHours: 72,
  expiryDate: "2026-11-04 10:30 UTC",
  clinicName: "HealthVibe Clinical Center",
  status: "delivered",
  smsGateway: "TeleSign / Sinch EU Carrier"
};

var totalTests = 12;
var testsPassed = 0;

console.log("==================================================");
console.log("Suite #85: HealthVibe Secure SMS Notification Layout");
console.log("==================================================");

// Test 1: Module exports verification
try {
  assert.strictEqual(typeof ReportsUI.sanitizeKryText, "function", "sanitizeKryText must be exported");
  assert.strictEqual(typeof ReportsUI.formatKrySmsShareData, "function", "formatKrySmsShareData must be exported");
  assert.strictEqual(typeof ReportsUI.renderKrySmsShareSection, "function", "renderKrySmsShareSection must be exported");
  assert.strictEqual(typeof ReportsUI.validateKrySmsShareSection, "function", "validateKrySmsShareSection must be exported");
  assert.strictEqual(typeof ReportsUI.simulateKrySmsPlatformRendering, "function", "simulateKrySmsPlatformRendering must be exported");

  console.log("✓ Test 1 Passed: HealthVibe UI methods successfully exported.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 1 Failed:", e.message);
}

// Test 2: Governance banner with Kry branding & European telehealth secure SMS accreditation
try {
  var htmlAr = ReportsUI.renderKrySmsShareSection(mockShareRecord, { isEn: false });
  var htmlEn = ReportsUI.renderKrySmsShareSection(mockShareRecord, { isEn: true });

  assert.ok(htmlAr.indexOf("kry-header-banner") !== -1, "AR banner must have kry-header-banner class");
  assert.ok(htmlAr.indexOf("kry-governance-badge") !== -1, "AR banner must have governance badge");
  assert.ok(htmlAr.indexOf("HealthVibe") !== -1 || htmlAr.indexOf("هيلث فايب") !== -1, "AR must include HealthVibe branding");
  assert.ok(htmlAr.indexOf("SMS") !== -1 || htmlAr.indexOf("الرسائل النصية") !== -1, "AR must reference SMS notification");

  assert.ok(htmlEn.indexOf("kry-header-banner") !== -1, "EN banner must have kry-header-banner class");
  assert.ok(htmlEn.indexOf("HealthVibe Secure SMS Notification") !== -1, "EN banner must reference HealthVibe Secure SMS Notification");
  assert.ok(htmlEn.indexOf("European Telehealth Standard") !== -1, "EN banner must reference European Telehealth Standard");

  console.log("✓ Test 2 Passed: Governance banner and HealthVibe accreditation verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 2 Failed:", e.message);
}

// Test 3: Recipient mobile phone strip with BiDi isolation & 72-hour validity badge
try {
  var html = ReportsUI.renderKrySmsShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("kry-meta-strip") !== -1, "Meta strip container must exist");
  assert.ok(html.indexOf("+46 70 123 4567") !== -1, "Recipient mobile phone must be present");
  assert.ok(html.indexOf("REP-2026-8801") !== -1, "Report reference code must be present");
  assert.ok(html.indexOf("k7x9m2") !== -1, "Short link ID must be present");
  assert.ok(html.indexOf("kry-expiry-pill") !== -1 || html.indexOf("kry-expiry-badge") !== -1, "Expiry pill must exist");
  assert.ok(html.indexOf("Delivered") !== -1, "Must show delivery status");

  console.log("✓ Test 3 Passed: Recipient phone strip and 72-hour validity verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 3 Failed:", e.message);
}

// Test 4: SMS chat preview bubble with verified sender ID & header
try {
  var html = ReportsUI.renderKrySmsShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("kry-sms-preview-card") !== -1, "SMS preview card container must exist");
  assert.ok(html.indexOf("kry-sms-bubble") !== -1, "SMS bubble container must exist");
  assert.ok(html.indexOf("kry-sender-brand") !== -1, "Sender brand container must exist");
  assert.ok(html.indexOf("kry-sender-id") !== -1, "Sender ID badge must exist");
  assert.ok(html.indexOf("HealthVibe Health") !== -1, "Verified sender name must be displayed");
  assert.ok(html.indexOf("kry-verified-check") !== -1, "Verified check badge must exist");

  console.log("✓ Test 4 Passed: SMS chat preview bubble with verified check verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 4 Failed:", e.message);
}

// Test 5: High-visibility Kry violet CTA button with 48px touch target
try {
  var html = ReportsUI.renderKrySmsShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("kry-sms-cta-btn") !== -1, "HealthVibe SMS CTA button class must exist");
  assert.ok(html.indexOf("Open Secure SMS Link &amp; Authenticate") !== -1 || html.indexOf("Open Secure SMS Link") !== -1, "CTA button label must be present");
  assert.ok(html.indexOf("https://healthvibe.app/reports/download?token=") !== -1, "Download URL link must be configured");

  console.log("✓ Test 5 Passed: High-visibility HealthVibe violet CTA button verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 5 Failed:", e.message);
}

// Test 6: Monospace short link & cryptographic token container
try {
  var html = ReportsUI.renderKrySmsShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("kry-token-box") !== -1, "Token box container must exist");
  assert.ok(html.indexOf("kry_sec_99a8b7c6d5") !== -1, "Security token must be rendered");
  assert.ok(html.indexOf("https://healthvibes.app/verify?s=k7x9m2") !== -1, "Short link URL must be rendered");
  assert.ok(html.indexOf("kry-bidi-token") !== -1, "BiDi token container must exist for LTR isolation");

  console.log("✓ Test 6 Passed: Monospace short link and cryptographic token verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 6 Failed:", e.message);
}

// Test 7: Zero-PHI in-transit compliance notice
try {
  var htmlAr = ReportsUI.renderKrySmsShareSection(mockShareRecord, { isEn: false });
  var htmlEn = ReportsUI.renderKrySmsShareSection(mockShareRecord, { isEn: true });

  assert.ok(htmlAr.indexOf("kry-zero-phi-notice") !== -1, "AR must include kry-zero-phi-notice");
  assert.ok(htmlAr.indexOf("لا تفاصيل طبية في الرسالة:") !== -1, "AR must show the privacy label");
  assert.ok(htmlAr.indexOf("GDPR") === -1, "AR must not claim GDPR compliance");

  assert.ok(htmlEn.indexOf("kry-zero-phi-notice") !== -1, "EN must include kry-zero-phi-notice");
  assert.ok(htmlEn.indexOf("No medical details in the message:") !== -1, "EN must show the privacy label");
  assert.ok(htmlEn.indexOf("telecommunication carriers") !== -1 || htmlEn.indexOf("confidentiality") !== -1, "EN must explain carrier confidentiality");

  console.log("✓ Test 7 Passed: Zero-PHI in-transit compliance notice verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 7 Failed:", e.message);
}

// Test 8: Multi-Factor Authentication / National eID (BankID / PIN) directive notice
try {
  var htmlAr = ReportsUI.renderKrySmsShareSection(mockShareRecord, { isEn: false });
  var htmlEn = ReportsUI.renderKrySmsShareSection(mockShareRecord, { isEn: true });

  assert.ok(htmlAr.indexOf("kry-auth-notice") !== -1, "AR must include kry-auth-notice");
  assert.ok(htmlAr.indexOf("BankID") !== -1 || htmlAr.indexOf("المصادقة") !== -1, "AR must state eID / authentication directive");

  assert.ok(htmlEn.indexOf("kry-auth-notice") !== -1, "EN must include kry-auth-notice");
  assert.ok(htmlEn.indexOf("Multi-Factor Authentication Directive") !== -1 || htmlEn.indexOf("BankID") !== -1, "EN must state authentication directive");

  console.log("✓ Test 8 Passed: Multi-Factor / BankID authentication directive verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 8 Failed:", e.message);
}

// Test 9: Verification QR code with vector SVG
try {
  var html = ReportsUI.renderKrySmsShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("kry-qr-container") !== -1, "QR container must exist");
  assert.ok(html.indexOf("kry-qr-svg") !== -1, "Vector SVG QR code must exist");
  assert.ok(html.indexOf("Instant Verification QR Code") !== -1, "Verification QR label must be present");
  assert.ok(html.indexOf("non-repudiation security audit trail") !== -1, "Audit notice must be present");

  console.log("✓ Test 9 Passed: Verification QR code with vector SVG verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 9 Failed:", e.message);
}

// Test 10: Action buttons row (Resend SMS & Copy Encrypted Short Link)
try {
  var html = ReportsUI.renderKrySmsShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("kry-actions-row") !== -1, "Actions row must exist");
  assert.ok(html.indexOf("btn-kry-resend-sms") !== -1, "Resend SMS button ID must exist");
  assert.ok(html.indexOf("btn-kry-copy-link") !== -1, "Copy short link button ID must exist");
  assert.ok(html.indexOf("kry-footer-seal") !== -1, "Footer seal must exist");

  console.log("✓ Test 10 Passed: Action buttons row and footer seal verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 10 Failed:", e.message);
}

// Test 11: Security & Anti-XSS sanitization
try {
  var xssRecord = {
    patientName: '<script>alert("XSS")</script>',
    recipientPhone: '+46 70 123 4567"><img src=x onerror=alert(1)>',
    doctorName: 'Dr. John <svg onload=alert(2)>',
    doctorSpecialty: 'Cardiology<b>bold</b>',
    approvalDate: '2026-11-01',
    shortLinkId: 'k7x9m2',
    shortLink: 'javascript:alert("XSS_LINK")',
    securityToken: 'tok_123',
    downloadUrl: 'javascript:alert("XSS_DOWNLOAD")',
    clinicName: 'Clinic <iframe src="evil.com"></iframe>'
  };

  var htmlXss = ReportsUI.renderKrySmsShareSection(xssRecord, { isEn: true });

  assert.strictEqual(htmlXss.indexOf("<script>"), -1, "Script tag must be sanitized");
  assert.strictEqual(htmlXss.indexOf("<img src=x onerror="), -1, "Image onerror must be sanitized");
  assert.strictEqual(htmlXss.indexOf("<svg onload="), -1, "SVG onload must be sanitized");
  assert.strictEqual(htmlXss.indexOf("<iframe"), -1, "Iframe must be sanitized");
  assert.strictEqual(htmlXss.indexOf('href="javascript:'), -1, "javascript: URLs must be neutralized");

  console.log("✓ Test 11 Passed: Security & Anti-XSS sanitization verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 11 Failed:", e.message);
}

// Test 12: Responsive styling, validation engine, and platform simulation
try {
  var validation = ReportsUI.validateKrySmsShareSection(htmlEn);
  assert.strictEqual(validation.isValid, true, "Rendered HTML must pass layout validation");
  assert.strictEqual(validation.isComplete, true, "Rendered HTML must have completeness score 100%");
  assert.strictEqual(validation.completenessScore, 100, "Score must be 100");
  assert.strictEqual(validation.missingElements.length, 0, "No missing elements allowed");

  var simAndroid = ReportsUI.simulateKrySmsPlatformRendering(mockShareRecord, "android", false);
  assert.strictEqual(simAndroid.platform, "android");
  assert.strictEqual(simAndroid.success, true);
  assert.strictEqual(simAndroid.profile.viewport.width, 412);

  var simIos = ReportsUI.simulateKrySmsPlatformRendering(mockShareRecord, "ios", true);
  assert.strictEqual(simIos.platform, "ios");
  assert.strictEqual(simIos.success, true);
  assert.strictEqual(simIos.profile.viewport.width, 393);

  var simWindows = ReportsUI.simulateKrySmsPlatformRendering(mockShareRecord, "windows", false);
  assert.strictEqual(simWindows.platform, "windows");
  assert.strictEqual(simWindows.success, true);
  assert.strictEqual(simWindows.profile.viewport.width, 1920);

  var simPrint = ReportsUI.simulateKrySmsPlatformRendering(mockShareRecord, "print", false);
  assert.strictEqual(simPrint.platform, "print");
  assert.strictEqual(simPrint.success, true);
  assert.strictEqual(simPrint.profile.viewport.dpi, 300);

  console.log("✓ Test 12 Passed: Validation engine & multi-platform simulation verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 12 Failed:", e.message);
}

console.log("\n--------------------------------------------------");
console.log("Results: " + testsPassed + " / " + totalTests + " tests passed.");
console.log("--------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}

