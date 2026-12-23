/**
 * Test Suite #75: Doctolib™ Secure Clinical Email Notification & Encrypted Dispatch Layout & Template
 * Competitive Feature: Instant Encrypted Link Email Dispatch Upon Physician Certification (P1 MVP)
 * Standards: Doctolib™ Security Standard, GDPR Health Data Protection, HIPAA Zero-PHI In-Transit
 */

var assert = require("assert");
var ReportsUI = require("../app/modules/reports/reports-ui.js");

var mockShareRecord = {
  shareId: "DSH-2026-9901",
  reportId: "REP-2026-8801",
  recipientEmail: "patient.smith@example.com",
  doctorName: "Dr. Sarah Jenkins, MD",
  doctorSpecialty: "Consultant Pulmonologist & Critical Care",
  approvalDate: "2026-11-01 10:30 UTC",
  securityToken: "enc_98f7e2a4b1c83d6e",
  downloadUrl: "https://healthvibe.app/reports/download?token=enc_98f7e2a4b1c83d6e",
  expiresInHours: 72,
  expiryDate: "2026-11-04 10:30 UTC",
  clinicName: "HealthVibe Medical Center",
  status: "delivered"
};

var totalTests = 12;
var testsPassed = 0;

console.log("==================================================");
console.log("Suite #75: HealthVibe Email Notification & Encrypted Dispatch Layout");
console.log("==================================================");

// Test 1: Module exports verification
try {
  assert.strictEqual(typeof ReportsUI.sanitizeDoctolibText, "function", "sanitizeDoctolibText must be exported");
  assert.strictEqual(typeof ReportsUI.formatDoctolibEmailShareData, "function", "formatDoctolibEmailShareData must be exported");
  assert.strictEqual(typeof ReportsUI.renderDoctolibEmailShareSection, "function", "renderDoctolibEmailShareSection must be exported");
  assert.strictEqual(typeof ReportsUI.validateDoctolibEmailShareSection, "function", "validateDoctolibEmailShareSection must be exported");
  assert.strictEqual(typeof ReportsUI.simulateDoctolibEmailPlatformRendering, "function", "simulateDoctolibEmailPlatformRendering must be exported");

  console.log("✓ Test 1 Passed: HealthVibe UI methods successfully exported.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 1 Failed:", e.message);
}

// Test 2: Governance banner with Doctolib branding & accreditation
try {
  var htmlAr = ReportsUI.renderDoctolibEmailShareSection(mockShareRecord, { isEn: false });
  var htmlEn = ReportsUI.renderDoctolibEmailShareSection(mockShareRecord, { isEn: true });

  assert.ok(htmlAr.indexOf("doctolib-header-banner") !== -1, "AR banner must have doctolib-header-banner class");
  assert.ok(htmlAr.indexOf("doctolib-governance-badge") !== -1, "AR banner must have governance badge");
  assert.ok(htmlAr.indexOf("HealthVibe") !== -1 || htmlAr.indexOf("هيلث فايب") !== -1, "AR must include HealthVibe branding");

  assert.ok(htmlEn.indexOf("doctolib-header-banner") !== -1, "EN banner must have doctolib-header-banner class");
  assert.ok(htmlEn.indexOf("HealthVibe Secure Clinical Dispatch") !== -1, "EN banner must reference HealthVibe Standard");

  console.log("✓ Test 2 Passed: Governance banner and HealthVibe accreditation verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 2 Failed:", e.message);
}

// Test 3: Recipient email strip & token expiration pill (72-hour validity)
try {
  var html = ReportsUI.renderDoctolibEmailShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("doctolib-email-meta-strip") !== -1, "Meta strip container must exist");
  assert.ok(html.indexOf("patient.smith@example.com") !== -1, "Recipient email must be present");
  assert.ok(html.indexOf("REP-2026-8801") !== -1, "Report reference code must be present");
  assert.ok(html.indexOf("doctolib-expiry-pill") !== -1 || html.indexOf("doctolib-expiry-badge") !== -1, "Expiry pill must exist");
  assert.ok(html.indexOf("72") !== -1, "Must indicate 72 hours token validity");

  console.log("✓ Test 3 Passed: Recipient email strip and 72-hour expiry pill verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 3 Failed:", e.message);
}

// Test 4: Primary encrypted download CTA button with tokenized dispatch URL
try {
  var html = ReportsUI.renderDoctolibEmailShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("doctolib-download-btn") !== -1 || html.indexOf("doctolib-download-cta") !== -1, "Download CTA button must exist");
  assert.ok(html.indexOf("https://healthvibe.app/reports/download?token=enc_98f7e2a4b1c83d6e") !== -1, "CTA must target tokenized download link");
  assert.ok(html.indexOf("doctolib-token-box") !== -1, "Token box container must be displayed");

  console.log("✓ Test 4 Passed: Primary encrypted download CTA button and token link verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 4 Failed:", e.message);
}

// Test 5: Zero-PHI compliance notice protecting sensitive diagnoses in email transport
try {
  var html = ReportsUI.renderDoctolibEmailShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("doctolib-zero-phi-notice") !== -1, "Zero-PHI notice element must exist");
  assert.ok(html.indexOf("Zero-PHI") !== -1, "Zero-PHI label must be present");
  assert.ok(html.indexOf("GDPR") !== -1 || html.indexOf("HIPAA") !== -1, "Notice must reference GDPR/HIPAA privacy standard");

  console.log("✓ Test 5 Passed: Zero-PHI in-transit compliance notice verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 5 Failed:", e.message);
}

// Test 6: Security authentication / PIN notice for second-factor protection
try {
  var html = ReportsUI.renderDoctolibEmailShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("doctolib-pin-notice") !== -1, "PIN notice element must exist");
  assert.ok(html.indexOf("PIN") !== -1 || html.indexOf("2FA") !== -1, "Notice must mention PIN or 2FA authentication");

  console.log("✓ Test 6 Passed: Security PIN & two-factor authentication notice verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 6 Failed:", e.message);
}

// Test 7: Arabic RTL & English LTR parity
try {
  var htmlAr = ReportsUI.renderDoctolibEmailShareSection(mockShareRecord, { isEn: false });
  var htmlEn = ReportsUI.renderDoctolibEmailShareSection(mockShareRecord, { isEn: true });

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "AR must specify dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "AR must specify lang='ar'");
  assert.ok(htmlAr.indexOf("doctolib-email-ar") !== -1, "AR must have doctolib-email-ar class");
  assert.ok(htmlAr.indexOf("تحميل التقرير الطبي المعتمد") !== -1, "AR must have translated download button");

  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "EN must specify dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "EN must specify lang='en'");
  assert.ok(htmlEn.indexOf("doctolib-email-en") !== -1, "EN must have doctolib-email-en class");
  assert.ok(htmlEn.indexOf("Download Certified Medical Report") !== -1, "EN must have English download button");

  console.log("✓ Test 7 Passed: Arabic RTL and English LTR parity verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 7 Failed:", e.message);
}

// Test 8: BiDi numeric, email, and token isolation (<bdi class="doctolib-bidi-token">)
try {
  var html = ReportsUI.renderDoctolibEmailShareSection(mockShareRecord, { isEn: false });

  assert.ok(html.indexOf("<bdi") !== -1, "HTML must utilize <bdi> element for bidirectional isolation");
  assert.ok(html.indexOf("doctolib-bidi-token") !== -1, "Must contain doctolib-bidi-token class");
  assert.ok(html.indexOf("<bdi class=\"doctolib-bidi-token\">" + mockShareRecord.recipientEmail + "</bdi>") !== -1, "Email must be wrapped in isolated <bdi>");

  console.log("✓ Test 8 Passed: BiDi isolation verified for emails, tokens, and dates.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 8 Failed:", e.message);
}

// Test 9: Support role PHI redaction ([REDACTED - TECHNICAL SUPPORT])
try {
  var htmlSupport = ReportsUI.renderDoctolibEmailShareSection(mockShareRecord, { isEn: true, isSupport: true });

  assert.strictEqual(htmlSupport.indexOf("patient.smith@example.com"), -1, "Patient email must NOT appear for support role");
  assert.strictEqual(htmlSupport.indexOf("enc_98f7e2a4b1c83d6e"), -1, "Download token must NOT appear for support role");
  assert.ok(htmlSupport.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Redaction token must be displayed");
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Root must have data-support-redacted attribute");
  assert.ok(htmlSupport.indexOf("doctolib-download-redacted") !== -1, "CTA must be disabled/redacted");

  console.log("✓ Test 9 Passed: Support role PHI redaction strictly enforced.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 9 Failed:", e.message);
}

// Test 10: Anti-XSS defense neutralizes malicious payloads
try {
  var xssPayload = {
    recipientEmail: "test<script>alert('xss')</script>@example.com",
    doctorName: "Dr. Evil <img src=x onerror=alert('hacked')>",
    doctorSpecialty: "Attacker <svg onload=alert(1)>",
    reportId: "REP-<b>INJECTION</b>",
    downloadUrl: "https://healthvibe.app/download?foo=\" onmouseover=\"alert(1)"
  };

  var htmlXss = ReportsUI.renderDoctolibEmailShareSection(xssPayload, { isEn: true });

  assert.strictEqual(htmlXss.indexOf("<script>"), -1, "Raw <script> tag must be sanitized");
  assert.strictEqual(htmlXss.indexOf("<img src=x onerror="), -1, "Raw <img> tag must be sanitized");
  assert.strictEqual(htmlXss.indexOf("<svg onload="), -1, "Raw <svg> tag must be sanitized");
  assert.ok(htmlXss.indexOf("&lt;script&gt;") !== -1, "Script tags must be HTML entity escaped");
  assert.ok(htmlXss.indexOf("&lt;img") !== -1, "Img tags must be HTML entity escaped");

  console.log("✓ Test 10 Passed: Anti-XSS sanitization shields against code injection.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 10 Failed:", e.message);
}

// Test 11: Dual-view responsiveness and verification elements
try {
  var html = ReportsUI.renderDoctolibEmailShareSection(mockShareRecord, { isEn: true });

  assert.ok(html.indexOf("doctolib-qr-container") !== -1, "QR code container must exist");
  assert.ok(html.indexOf("doctolib-qr-svg") !== -1, "Visual SVG QR element must exist");
  assert.ok(html.indexOf("doctolib-actions-row") !== -1, "Interactive secondary actions row must exist");
  assert.ok(html.indexOf("doctolib-copy-btn") !== -1, "Copy link action button must exist");
  assert.ok(html.indexOf("doctolib-resend-btn") !== -1, "Resend notification action button must exist");

  console.log("✓ Test 11 Passed: Dual-view responsiveness and QR verification elements verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 11 Failed:", e.message);
}

// Test 12: Cross-platform rendering simulation (Android, iOS, Windows, Print)
try {
  var platforms = ["android", "ios", "windows", "print"];
  platforms.forEach(function(plat) {
    var res = ReportsUI.simulateDoctolibEmailPlatformRendering(mockShareRecord, plat);
    assert.strictEqual(res.success, true, "Platform simulation must succeed for " + plat);
    assert.strictEqual(res.isCompliant, true, "Platform simulation must be compliant for " + plat);
    assert.strictEqual(res.validation.isValid, true, "Validation must be valid for " + plat);
    assert.strictEqual(res.validation.isComplete, true, "Validation must be complete for " + plat);
    assert.ok(res.profile.viewport.width > 0, "Viewport width must be positive");
    assert.ok(res.profile.viewport.height > 0, "Viewport height must be positive");
  });

  console.log("✓ Test 12 Passed: Cross-platform simulation verified across Android, iOS, Windows, and Print.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 12 Failed:", e.message);
}

console.log("--------------------------------------------------");
console.log("Results: " + testsPassed + "/" + totalTests + " tests passed.");
if (testsPassed === totalTests) {
  console.log("✓ Suite #75 PASSED COMPLETELY! (100%)\n");
  process.exit(0);
} else {
  console.error("✗ Some tests failed in Suite #75.\n");
  process.exit(1);
}
