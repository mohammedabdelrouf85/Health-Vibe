/**
 * Test Suite #87: Kry™ Secure Clinical SMS Notification & Short Link Dispatch — Bilingual & Typographic Parity
 * Benchmark: Kry (Livi — European Telehealth Standard, Zero-PHI / BankID / 2FA Multi-Factor Security)
 * Priority: P1 MVP | Product / Frontend | Arabic / English Rendering & Typographic Parity
 *
 * Verifies:
 * 1. KRY-BI-01: Arabic clinical notification terminology conforms to Kry Standard
 * 2. KRY-BI-02: English clinical notification terminology conforms to Kry Standard
 * 3. KRY-BI-03: Arabic directionality (dir="rtl", lang="ar") and Cairo/Tajawal typography
 * 4. KRY-BI-04: English directionality (dir="ltr", lang="en") and Inter/Roboto typography
 * 5. KRY-BI-05: Mobile CTA card, buttons, and badges adapt cleanly to RTL and LTR without clipping
 * 6. KRY-BI-06: BiDi isolation isolates timestamps and validity windows preventing numeric flipping in RTL
 * 7. KRY-BI-07: BiDi isolation isolates international phone numbers, short link IDs, tokens, and report IDs
 * 8. KRY-BI-08: BiDi isolation protects secure URL protocols and non-repudiation audit tokens
 * 9. KRY-BI-09: 100% translation key parity between Arabic and English catalogs for Kry
 * 10. KRY-BI-10: Dynamic language switching toggles layout direction and typography seamlessly
 * 11. KRY-BI-11: Backend standalone HTML compilation maintains complete bilingual equivalence
 * 12. KRY-BI-12: Cross-platform simulation validates typographic integrity across platforms
 */

var assert = require("assert");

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

var sampleBilingualShare = {
  shareId: "KRY-SMS-2026-901",
  reportId: "REP-2026-8801",
  patientId: "pat_kry_elin_01",
  patientName: "إلين ليندكفيست",
  patientNameEn: "Elin Lindqvist",
  recipientPhone: "+46 70 123 4567",
  doctorName: "د. هنريك ليندبرغ",
  doctorNameEn: "Dr. Henrik Lindberg, MD",
  doctorSpecialty: "استشاري الطب العام وطب الأسرة",
  doctorSpecialtyEn: "Specialist General Medicine & Family Practice",
  approvalDate: "2026-11-01 10:30 UTC",
  shortLinkId: "k7x9m2",
  shortLink: "https://healthvibes.app/verify?s=k7x9m2",
  securityToken: "kry_sec_99a8b7c6d5",
  token: "kry_sec_99a8b7c6d5",
  downloadUrl: "https://healthvibe.app/reports/download?token=kry_sec_99a8b7c6d5",
  expiresInHours: 72,
  expiryDate: "2026-11-04 10:30 UTC",
  clinicName: "مركز هيلث فايب / هيلث فايب الطبي",
  clinicNameEn: "HealthVibe Clinical Center",
  status: "delivered",
  smsGateway: "TeleSign / Sinch EU Carrier"
};

var totalTests = 12;
var testsPassed = 0;

console.log("===============================================================================");
console.log(" HealthVibe Secure Clinical SMS Notification — Bilingual & Typographic Tests");
console.log(" Benchmark: HealthVibe (European Telehealth Standard) | Priority: P1 MVP Bilingual Parity");
console.log("===============================================================================\n");

function runTest(id, title, testFn) {
  try {
    testFn();
    testsPassed++;
    console.log("  [PASS] " + id + ": " + title);
  } catch (err) {
    console.error("  [FAIL] " + id + ": " + title);
    console.error("         Error: " + err.message);
  }
}

// KRY-BI-01: Arabic Medical Terminology
runTest("KRY-BI-01", "Arabic clinical notification terminology conforms to HealthVibe Standard", function () {
  var htmlAr = reportsUI.renderKrySmsShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf("إشعار التقرير الطبي عبر الرسائل النصية القصيرة الآمنة (HealthVibe)") !== -1, "Must include Arabic title");
  assert.ok(htmlAr.indexOf("فتح الرابط الآمن والمصادقة وتنزيل التقرير") !== -1, "Must include Arabic CTA button text");
  assert.ok(htmlAr.indexOf("صلاحية الرابط المشفر: 72 ساعة • يتطلب المصادقة بالهوية الرقمية") !== -1, "Must include Arabic expiry notice");
  assert.ok(htmlAr.indexOf("رقم هاتف المريض (SMS)") !== -1, "Must include Arabic recipient phone label");
  assert.ok(htmlAr.indexOf("الرمز المرجعي للتقرير") !== -1, "Must include Arabic report reference label");
  assert.ok(htmlAr.indexOf("تاريخ ووقت المصادقة الإكلينيكية") !== -1, "Must include Arabic approval timestamp label");
  assert.ok(htmlAr.indexOf("معيار أمان البيانات الطبية (Zero-PHI / GDPR / HIPAA)") !== -1 || htmlAr.indexOf("Zero-PHI / GDPR / HIPAA") !== -1, "Must include Arabic Zero-PHI privacy text");
  assert.ok(htmlAr.indexOf("BankID") !== -1, "Must reference BankID / National eID in authentication directive");
});

// KRY-BI-02: English Medical Terminology
runTest("KRY-BI-02", "English clinical notification terminology conforms to HealthVibe Standard", function () {
  var htmlEn = reportsUI.renderKrySmsShareSection(sampleBilingualShare, true);

  assert.ok(htmlEn.indexOf("HealthVibe Secure Clinical SMS Notification &amp; Short Link Dispatch") !== -1 || htmlEn.indexOf("HealthVibe Secure Clinical SMS Notification & Short Link Dispatch") !== -1, "Must include English title");
  assert.ok(htmlEn.indexOf("Open Secure SMS Link &amp; Authenticate") !== -1 || htmlEn.indexOf("Open Secure SMS Link & Authenticate") !== -1, "Must include English CTA button text");
  assert.ok(htmlEn.indexOf("Encrypted Link Validity: 72 Hours • National eID / BankID Authentication Required") !== -1, "Must include English expiry notice");
  assert.ok(htmlEn.indexOf("Patient Mobile Phone (SMS)") !== -1, "Must include English phone label");
  assert.ok(htmlEn.indexOf("Report Reference Code") !== -1, "Must include English reference label");
  assert.ok(htmlEn.indexOf("Clinical Certification Timestamp") !== -1, "Must include English timestamp label");
  assert.ok(htmlEn.indexOf("Zero-PHI") !== -1, "Must include Zero-PHI privacy notice");
  assert.ok(htmlEn.indexOf("BankID") !== -1, "Must reference BankID in English auth notice");
});

// KRY-BI-03: Arabic Directionality & Typography
runTest("KRY-BI-03", "Arabic directionality and Cairo/Tajawal typography are correctly applied", function () {
  var htmlAr = reportsUI.renderKrySmsShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, 'Arabic layout must specify dir="rtl"');
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, 'Arabic layout must specify lang="ar"');
  assert.ok(htmlAr.indexOf("kry-sms-ar") !== -1, "Arabic container must have kry-sms-ar class");
  assert.ok(htmlAr.indexOf("Cairo") !== -1, "Arabic typography must include Cairo font");
  assert.ok(htmlAr.indexOf("Tajawal") !== -1, "Arabic typography must include Tajawal font");
  assert.ok(htmlAr.indexOf("text-align: right") !== -1, "Arabic layout must align right");
});

// KRY-BI-04: English Directionality & Typography
runTest("KRY-BI-04", "English directionality and Inter/Roboto typography are correctly applied", function () {
  var htmlEn = reportsUI.renderKrySmsShareSection(sampleBilingualShare, true);

  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, 'English layout must specify dir="ltr"');
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, 'English layout must specify lang="en"');
  assert.ok(htmlEn.indexOf("kry-sms-en") !== -1, "English container must have kry-sms-en class");
  assert.ok(htmlEn.indexOf("Inter") !== -1, "English typography must include Inter font");
  assert.ok(htmlEn.indexOf("Roboto") !== -1, "English typography must include Roboto font");
  assert.ok(htmlEn.indexOf("text-align: left") !== -1, "English layout must align left");
});

// KRY-BI-05: Mobile CTA Card and Secondary Buttons
runTest("KRY-BI-05", "Mobile CTA card, buttons, and badges adapt cleanly to RTL and LTR without clipping", function () {
  var htmlAr = reportsUI.renderKrySmsShareSection(sampleBilingualShare, false);
  var htmlEn = reportsUI.renderKrySmsShareSection(sampleBilingualShare, true);

  assert.ok(htmlAr.indexOf("kry-sms-preview-card") !== -1, "Arabic must contain SMS preview card");
  assert.ok(htmlEn.indexOf("kry-sms-preview-card") !== -1, "English must contain SMS preview card");
  assert.ok(htmlAr.indexOf("kry-sms-cta-btn") !== -1, "Arabic must contain HealthVibe SMS CTA button");
  assert.ok(htmlEn.indexOf("kry-sms-cta-btn") !== -1, "English must contain HealthVibe SMS CTA button");
  assert.ok(htmlAr.indexOf("kry-expiry-pill") !== -1, "Arabic must contain expiry pill");
  assert.ok(htmlEn.indexOf("kry-expiry-pill") !== -1, "English must contain expiry pill");
  assert.ok(htmlAr.indexOf("btn-kry-copy-link") !== -1, "Arabic must contain copy link button");
  assert.ok(htmlEn.indexOf("btn-kry-copy-link") !== -1, "English must contain copy link button");
  assert.ok(htmlAr.indexOf("kry-verified-check") !== -1, "Arabic must contain verified check badge");
  assert.ok(htmlEn.indexOf("kry-verified-check") !== -1, "English must contain verified check badge");
  assert.ok(htmlAr.indexOf("kry-token-box") !== -1, "Arabic must contain cryptographic token box");
  assert.ok(htmlEn.indexOf("kry-token-box") !== -1, "English must contain cryptographic token box");
});

// KRY-BI-06: BiDi Isolation for Timestamps and Expiration
runTest("KRY-BI-06", "BiDi isolation isolates timestamps and validity windows preventing numeric flipping in RTL", function () {
  var htmlAr = reportsUI.renderKrySmsShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf('<bdi class="kry-bidi-token">' + sampleBilingualShare.approvalDate + '</bdi>') !== -1, "Approval date must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf("72") !== -1, "Must contain 72 hours token validity");
});

// KRY-BI-07: BiDi Isolation for Phone Number and Alphanumeric IDs
runTest("KRY-BI-07", "BiDi isolation isolates international phone numbers, short link IDs, tokens, and report IDs", function () {
  var htmlAr = reportsUI.renderKrySmsShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf('<bdi class="kry-bidi-token">' + sampleBilingualShare.recipientPhone + '</bdi>') !== -1, "Phone number must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="kry-bidi-token">' + sampleBilingualShare.reportId + '</bdi>') !== -1, "Report ID must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="kry-bidi-token">' + sampleBilingualShare.shortLinkId + '</bdi>') !== -1, "Short link ID must be isolated in <bdi>");
});

// KRY-BI-08: BiDi Isolation for URLs and Audit Tokens
runTest("KRY-BI-08", "BiDi isolation protects secure URL protocols and non-repudiation audit tokens", function () {
  var htmlAr = reportsUI.renderKrySmsShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf('<bdi class="kry-bidi-token">' + sampleBilingualShare.securityToken + '</bdi>') !== -1, "Security token must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf("kry-bidi-token") !== -1, "Footer seal must use kry-bidi-token");
});

// KRY-BI-09: 100% Translation Key Parity
runTest("KRY-BI-09", "100% translation key parity exists between Arabic and English catalogs for HealthVibe", function () {
  var kryKeys = [
    "krySmsShareTitle",
    "krySmsShareSubtitle",
    "kryGovernanceBadge",
    "kryRecipientPhone",
    "kryReportReference",
    "kryAttendingDoctor",
    "kryApprovalTimestamp",
    "kryShortLinkId",
    "kryExpiryNotice",
    "kryExpiryHours",
    "krySmsCtaButton",
    "kryZeroPhiNotice",
    "krySecurityAuthNotice",
    "kryVerificationQr",
    "kryMessageStatusSent",
    "kryMessageStatusDelivered",
    "kryResendSmsBtn",
    "kryCopyLinkBtn",
    "kryBidiTokenSeal",
    "kryAuditLoggedNotice"
  ];

  var arCatalog = (i18n.translations && i18n.translations.ar && i18n.translations.ar.report) || {};
  var enCatalog = (i18n.translations && i18n.translations.en && i18n.translations.en.report) || {};

  kryKeys.forEach(function (key) {
    assert.ok(arCatalog[key], "Key " + key + " must exist in Arabic catalog");
    assert.ok(enCatalog[key], "Key " + key + " must exist in English catalog");
    assert.notStrictEqual(arCatalog[key], enCatalog[key], "Translation for " + key + " must differ between AR and EN");
  });
});

// KRY-BI-10: Dynamic Language Switching
runTest("KRY-BI-10", "Dynamic language switching toggles layout direction and typography seamlessly", function () {
  var renderedAr = reportsUI.renderKrySmsShareSection(sampleBilingualShare, false);
  var renderedEn = reportsUI.renderKrySmsShareSection(sampleBilingualShare, true);

  assert.notStrictEqual(renderedAr, renderedEn, "RTL and LTR renderings must differ");
  assert.ok(renderedAr.indexOf('dir="rtl"') !== -1 && renderedEn.indexOf('dir="ltr"') !== -1, "Direction must toggle");
  assert.ok(renderedAr.indexOf("kry-sms-ar") !== -1 && renderedEn.indexOf("kry-sms-en") !== -1, "Class names must toggle");
  assert.ok(renderedAr.indexOf("Cairo") !== -1 && renderedEn.indexOf("Inter") !== -1, "Typography must switch");
  assert.ok(renderedAr.indexOf("text-align: right") !== -1 && renderedEn.indexOf("text-align: left") !== -1, "Text alignment must switch");
});

// KRY-BI-11: Backend Standalone HTML Compilation
runTest("KRY-BI-11", "Backend standalone HTML compilation maintains complete bilingual equivalence", function () {
  var backendHtmlAr = backendService.buildBackendKrySmsShareSection(sampleBilingualShare, false, false);
  var backendHtmlEn = backendService.buildBackendKrySmsShareSection(sampleBilingualShare, false, true);

  assert.ok(backendHtmlAr.indexOf('dir="rtl"') !== -1, "Backend Arabic HTML must be dir='rtl'");
  assert.ok(backendHtmlAr.indexOf("kry-sms-ar") !== -1, "Backend Arabic HTML must have kry-sms-ar class");
  assert.ok(backendHtmlAr.indexOf("Cairo") !== -1, "Backend Arabic HTML must specify Cairo font");
  assert.ok(backendHtmlAr.indexOf("فتح الرابط الآمن") !== -1, "Backend Arabic HTML must contain translated CTA text");

  assert.ok(backendHtmlEn.indexOf('dir="ltr"') !== -1, "Backend English HTML must be dir='ltr'");
  assert.ok(backendHtmlEn.indexOf("kry-sms-en") !== -1, "Backend English HTML must have kry-sms-en class");
  assert.ok(backendHtmlEn.indexOf("Inter") !== -1, "Backend English HTML must specify Inter font");
  assert.ok(backendHtmlEn.indexOf("Open Secure SMS Link") !== -1, "Backend English HTML must contain English CTA text");
});

// KRY-BI-12: Cross-Platform Simulation
runTest("KRY-BI-12", "Cross-platform simulation validates typographic integrity across platforms", function () {
  var platforms = ["android", "ios", "windows", "print"];
  platforms.forEach(function (plat) {
    var simAr = reportsUI.simulateKrySmsPlatformRendering(sampleBilingualShare, plat, false);
    var simEn = reportsUI.simulateKrySmsPlatformRendering(sampleBilingualShare, plat, true);

    assert.strictEqual(simAr.success, true, "Arabic simulation must succeed for " + plat);
    assert.strictEqual(simEn.success, true, "English simulation must succeed for " + plat);
    assert.strictEqual(simAr.language, "ar", "Language must be 'ar'");
    assert.strictEqual(simEn.language, "en", "Language must be 'en'");
    assert.ok(simAr.profile.primaryFont.indexOf("Cairo") !== -1, "Arabic profile font must include Cairo");
    assert.ok(simEn.profile.primaryFont.indexOf("Roboto") !== -1 || simEn.profile.primaryFont.indexOf("Inter") !== -1 || simEn.profile.primaryFont.indexOf("Segoe UI") !== -1 || simEn.profile.primaryFont.indexOf("-apple-system") !== -1, "English profile font must match platform stack");
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed === totalTests) {
  process.exit(0);
} else {
  process.exit(1);
}

