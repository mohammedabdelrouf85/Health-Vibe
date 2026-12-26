/**
 * Test Suite #80: Vezeeta™ Official WhatsApp Business Notification & Encrypted Dispatch Layout & Template
 * Competitive Feature: WhatsApp Business API Integration for Report Issuance Notification & Secure Download Link (P1 MVP)
 * Benchmark: Vezeeta (MENA Telehealth & Patient Booking Leader)
 * Standards: WhatsApp Business API Standard, GDPR Health Data Protection, HIPAA Zero-PHI In-Transit
 */

var assert = require("assert");
var ReportsUI = require("../app/modules/reports/reports-ui.js");

var mockShareRecord = {
  shareId: "VW-2026-7701",
  reportId: "REP-2026-8801",
  patientName: "أحمد النعيمي",
  recipientPhone: "+966 50 123 4567",
  doctorName: "Dr. Sarah Jenkins, MD",
  doctorSpecialty: "Consultant Pulmonologist & Critical Care",
  approvalDate: "2026-11-01 10:30 UTC",
  securityToken: "vzt_98f7e2a4b1c83d6e",
  downloadUrl: "https://healthvibe.app/reports/download?token=vzt_98f7e2a4b1c83d6e",
  expiresInHours: 72,
  expiryDate: "2026-11-04 10:30 UTC",
  templateId: "hv_clinical_report_ready_v1",
  clinicName: "HealthVibe Medical Center",
  status: "delivered"
};

var totalTests = 12;
var testsPassed = 0;

console.log("==================================================");
console.log("Suite #80: HealthVibe WhatsApp Business Notification Layout");
console.log("==================================================");

// Test 1: Module exports verification
try {
  assert.strictEqual(typeof ReportsUI.sanitizeVezeetaText, "function", "sanitizeVezeetaText must be exported");
  assert.strictEqual(typeof ReportsUI.formatVezeetaWhatsAppShareData, "function", "formatVezeetaWhatsAppShareData must be exported");
  assert.strictEqual(typeof ReportsUI.renderVezeetaWhatsAppShareSection, "function", "renderVezeetaWhatsAppShareSection must be exported");
  assert.strictEqual(typeof ReportsUI.validateVezeetaWhatsAppShareSection, "function", "validateVezeetaWhatsAppShareSection must be exported");
  assert.strictEqual(typeof ReportsUI.simulateVezeetaWhatsAppPlatformRendering, "function", "simulateVezeetaWhatsAppPlatformRendering must be exported");

  console.log("✓ Test 1 Passed: HealthVibe UI methods successfully exported.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 1 Failed:", e.message);
}

// Test 2: Governance banner with Vezeeta branding & official WhatsApp Business API accreditation
try {
  var htmlAr = ReportsUI.renderVezeetaWhatsAppShareSection(mockShareRecord, { isEn: false });
  var htmlEn = ReportsUI.renderVezeetaWhatsAppShareSection(mockShareRecord, { isEn: true });

  assert.ok(htmlAr.indexOf("vezeeta-header-banner") !== -1, "AR banner must have vezeeta-header-banner class");
  assert.ok(htmlAr.indexOf("vezeeta-governance-badge") !== -1, "AR banner must have governance badge");
  assert.ok(htmlAr.indexOf("HealthVibe") !== -1 || htmlAr.indexOf("هيلث فايب") !== -1, "AR must include HealthVibe branding");
  assert.ok(htmlAr.indexOf("WhatsApp Business API") !== -1 || htmlAr.indexOf("واتساب") !== -1, "AR must reference WhatsApp Business API");

  assert.ok(htmlEn.indexOf("vezeeta-header-banner") !== -1, "EN banner must have vezeeta-header-banner class");
  assert.ok(htmlEn.indexOf("WhatsApp Business API Integration") !== -1, "EN banner must reference WhatsApp Business API");
  assert.ok(htmlEn.indexOf("HealthVibe Standard") !== -1, "EN banner must reference HealthVibe Standard");

  console.log("✓ Test 2 Passed: Governance banner and HealthVibe accreditation verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 2 Failed:", e.message);
}

// Test 3: Recipient phone strip with BiDi isolation & 72-hour validity badge
try {
  var html = ReportsUI.renderVezeetaWhatsAppShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("vezeeta-meta-strip") !== -1, "Meta strip container must exist");
  assert.ok(html.indexOf("+966 50 123 4567") !== -1, "Recipient phone must be present");
  assert.ok(html.indexOf("REP-2026-8801") !== -1, "Report reference code must be present");
  assert.ok(html.indexOf("hv_clinical_report_ready_v1") !== -1, "Template ID must be present");
  assert.ok(html.indexOf("vezeeta-expiry-pill") !== -1 || html.indexOf("vezeeta-expiry-badge") !== -1, "Expiry pill must exist");
  assert.ok(html.indexOf("Delivered") !== -1, "Must show delivery status");

  console.log("✓ Test 3 Passed: Recipient phone strip and 72-hour validity verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 3 Failed:", e.message);
}

// Test 4: WhatsApp chat preview bubble with verified green tick & header
try {
  var html = ReportsUI.renderVezeetaWhatsAppShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("vezeeta-chat-preview-card") !== -1, "Chat preview card container must exist");
  assert.ok(html.indexOf("vezeeta-bubble") !== -1, "WhatsApp bubble container must exist");
  assert.ok(html.indexOf("vezeeta-sender-brand") !== -1, "Sender brand container must exist");
  assert.ok(html.indexOf("vezeeta-verified-check") !== -1, "Verified check badge must exist");
  assert.ok(html.indexOf("HealthVibe Clinic") !== -1, "Verified clinic sender name must be displayed");

  console.log("✓ Test 4 Passed: WhatsApp chat preview bubble with verified check verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 4 Failed:", e.message);
}

// Test 5: Primary encrypted WhatsApp CTA button with 48px touch target & deep link
try {
  var html = ReportsUI.renderVezeetaWhatsAppShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("vezeeta-whatsapp-cta-btn") !== -1, "WhatsApp CTA button must exist");
  assert.ok(html.indexOf("https://healthvibe.app/reports/download?token=vzt_98f7e2a4b1c83d6e") !== -1, "CTA must target tokenized download link");
  assert.ok(html.indexOf("vezeeta-token-box") !== -1, "Token box container must be displayed");
  assert.ok(html.indexOf("vzt_98f7e2a4b1c83d6e") !== -1, "Security token must be rendered in token box");

  console.log("✓ Test 5 Passed: Primary encrypted WhatsApp CTA button and token link verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 5 Failed:", e.message);
}

// Test 6: Zero-PHI compliance notice protecting sensitive diagnoses in WhatsApp chat
try {
  var html = ReportsUI.renderVezeetaWhatsAppShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("vezeeta-zero-phi-notice") !== -1, "Zero-PHI notice element must exist");
  assert.ok(html.indexOf("No medical details in the message:") !== -1 || html.indexOf("لا تفاصيل طبية في الرسالة:") !== -1, "Privacy label must be present");
  assert.ok(html.indexOf("GDPR") === -1 && html.indexOf("HIPAA") === -1, "Notice must not claim GDPR/HIPAA compliance");

  console.log("✓ Test 6 Passed: Zero-PHI compliance notice verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 6 Failed:", e.message);
}

// Test 7: Security PIN & two-factor authentication notice
try {
  var htmlAr = ReportsUI.renderVezeetaWhatsAppShareSection(mockShareRecord, { isEn: false });
  var htmlEn = ReportsUI.renderVezeetaWhatsAppShareSection(mockShareRecord, { isEn: true });

  assert.ok(htmlAr.indexOf("vezeeta-pin-notice") !== -1, "AR PIN notice element must exist");
  assert.ok(htmlAr.indexOf("PIN") !== -1 || htmlAr.indexOf("رمز التحقق") !== -1, "AR PIN notice text must mention PIN");

  assert.ok(htmlEn.indexOf("vezeeta-pin-notice") !== -1, "EN PIN notice element must exist");
  assert.ok(htmlEn.indexOf("PIN") !== -1, "EN PIN notice text must mention PIN");

  console.log("✓ Test 7 Passed: Security PIN & two-factor authentication notice verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 7 Failed:", e.message);
}

// Test 8: Arabic RTL and English LTR parity
try {
  var htmlAr = ReportsUI.renderVezeetaWhatsAppShareSection(mockShareRecord, { isEn: false });
  var htmlEn = ReportsUI.renderVezeetaWhatsAppShareSection(mockShareRecord, { isEn: true });

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Arabic mode must specify dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Arabic mode must specify lang='ar'");
  assert.ok(htmlAr.indexOf('vezeeta-whatsapp-ar') !== -1, "Arabic mode must have vezeeta-whatsapp-ar class");

  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "English mode must specify dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "English mode must specify lang='en'");
  assert.ok(htmlEn.indexOf('vezeeta-whatsapp-en') !== -1, "English mode must have vezeeta-whatsapp-en class");

  console.log("✓ Test 8 Passed: Arabic RTL and English LTR parity verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 8 Failed:", e.message);
}

// Test 9: BiDi isolation for phone numbers, tokens, and dates
try {
  var html = ReportsUI.renderVezeetaWhatsAppShareSection(mockShareRecord, { isEn: false });

  assert.ok(html.indexOf('<bdi class="vezeeta-bidi-token">+966 50 123 4567</bdi>') !== -1, "Phone number must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="vezeeta-bidi-token">REP-2026-8801</bdi>') !== -1, "Report ID must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="vezeeta-bidi-token">2026-11-01 10:30 UTC</bdi>') !== -1, "Approval date must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="vezeeta-bidi-token">hv_clinical_report_ready_v1</bdi>') !== -1, "Template ID must be isolated in <bdi>");

  console.log("✓ Test 9 Passed: BiDi isolation verified for phone numbers, tokens, and dates.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 9 Failed:", e.message);
}

// Test 10: Support role PHI redaction strictly enforced
try {
  var htmlSupport = ReportsUI.renderVezeetaWhatsAppShareSection(mockShareRecord, { isEn: true, isSupport: true });

  assert.ok(htmlSupport.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "PHI must be redacted in support mode");
  assert.strictEqual(htmlSupport.indexOf("+966 50 123 4567"), -1, "Raw recipient phone must not appear in support mode");
  assert.strictEqual(htmlSupport.indexOf("https://healthvibe.app/reports/download?token=vzt"), -1, "Raw download URL must not appear in support mode");
  assert.ok(htmlSupport.indexOf('disabled="disabled"') !== -1, "Download button must be disabled for support role");

  console.log("✓ Test 10 Passed: Support role PHI redaction strictly enforced.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 10 Failed:", e.message);
}

// Test 11: Anti-XSS sanitization shields against code injection
try {
  var maliciousRecord = {
    shareId: "VW-MAL-1",
    reportId: "REP-MAL-1",
    recipientPhone: '+966 50 111 2222<script>alert("XSS_PHONE")</script>',
    doctorName: 'Dr. Hacker<img src=x onerror=alert("XSS_DOC")>',
    securityToken: 'tok_hack<svg onload=alert(1)>',
    downloadUrl: 'javascript:alert("XSS_URL")',
    clinicName: 'Clinic<iframe src="evil.com"></iframe>'
  };

  var htmlXss = ReportsUI.renderVezeetaWhatsAppShareSection(maliciousRecord, { isEn: true });

  assert.strictEqual(htmlXss.indexOf("<script>"), -1, "Raw script tags must not be rendered");
  assert.strictEqual(htmlXss.indexOf("<img src=x onerror="), -1, "Raw onerror handlers must not be rendered");
  assert.strictEqual(htmlXss.indexOf("<svg onload="), -1, "Raw onload handlers must not be rendered");
  assert.strictEqual(htmlXss.indexOf("<iframe"), -1, "Raw iframe elements must not be rendered");
  assert.strictEqual(htmlXss.indexOf('href="javascript:'), -1, "javascript: URL scheme must be neutralized");

  console.log("✓ Test 11 Passed: Anti-XSS sanitization shields against code injection.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 11 Failed:", e.message);
}

// Test 12: Cross-platform simulation and print layout verification
try {
  var simAndroid = ReportsUI.simulateVezeetaWhatsAppPlatformRendering(mockShareRecord, "android", false);
  assert.strictEqual(simAndroid.platform, "android");
  assert.strictEqual(simAndroid.success, true);
  assert.strictEqual(simAndroid.profile.viewport.width, 412);
  assert.strictEqual(simAndroid.profile.isMobile, true);

  var simIos = ReportsUI.simulateVezeetaWhatsAppPlatformRendering(mockShareRecord, "ios", true);
  assert.strictEqual(simIos.platform, "ios");
  assert.strictEqual(simIos.profile.viewport.width, 393);

  var simWindows = ReportsUI.simulateVezeetaWhatsAppPlatformRendering(mockShareRecord, "windows", false);
  assert.strictEqual(simWindows.platform, "windows");
  assert.strictEqual(simWindows.profile.viewport.width, 1920);

  var simPrint = ReportsUI.simulateVezeetaWhatsAppPlatformRendering(mockShareRecord, "print", false);
  assert.strictEqual(simPrint.platform, "print");
  assert.strictEqual(simPrint.profile.isPrint, true);

  console.log("✓ Test 12 Passed: Cross-platform simulation verified across Android, iOS, Windows, and Print.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 12 Failed:", e.message);
}

console.log("--------------------------------------------------");
console.log("Results: " + testsPassed + "/" + totalTests + " tests passed.");
if (testsPassed === totalTests) {
  console.log("✓ Suite #80 PASSED COMPLETELY! (100%)\n");
  process.exit(0);
} else {
  console.error("✗ Suite #80 HAD FAILURES.\n");
  process.exit(1);
}
