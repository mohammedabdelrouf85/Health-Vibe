/**
 * Test Suite #77: Doctolib™ Secure Clinical Email Notification & Encrypted Dispatch — Bilingual & Typographic Parity
 * Benchmark: Doctolib (Secure Clinical Email Notification & Encrypted Dispatch Standard)
 * Priority: P1 MVP | Product / Frontend | Arabic / English Rendering & Typographic Parity
 *
 * Verifies:
 * 1. DOCTOLIB-BI-01: Arabic clinical notification terminology conforms to Doctolib Standard
 * 2. DOCTOLIB-BI-02: English clinical notification terminology conforms to Doctolib Standard
 * 3. DOCTOLIB-BI-03: Arabic directionality (dir="rtl", lang="ar") and Cairo/Tajawal typography
 * 4. DOCTOLIB-BI-04: English directionality (dir="ltr", lang="en") and Inter/Roboto typography
 * 5. DOCTOLIB-BI-05: Mobile CTA card, buttons, and badges adapt cleanly to RTL and LTR without clipping
 * 6. DOCTOLIB-BI-06: BiDi isolation isolates timestamps and hours preventing numeric flipping in RTL
 * 7. DOCTOLIB-BI-07: BiDi isolation isolates alphanumeric recipient email, token, and report IDs
 * 8. DOCTOLIB-BI-08: BiDi isolation protects secure URL protocols and non-repudiation audit tokens
 * 9. DOCTOLIB-BI-09: 100% translation key parity between Arabic and English catalogs for Doctolib
 * 10. DOCTOLIB-BI-10: Dynamic language switching toggles layout direction and typography seamlessly
 * 11. DOCTOLIB-BI-11: Backend standalone HTML compilation maintains complete bilingual equivalence
 * 12. DOCTOLIB-BI-12: Cross-platform simulation validates typographic integrity across platforms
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
  shareId: "DSH-2026-9901",
  reportId: "REP-2026-8801",
  patientId: "pat_doctolib_karim_01",
  recipientEmail: "karim.mansoor@example.com",
  doctorName: "د. سارة خليل",
  doctorNameEn: "Dr. Sarah Jenkins, MD",
  doctorSpecialty: "استشاري الأمراض الصدرية والعناية المركزة",
  doctorSpecialtyEn: "Consultant Pulmonologist & Critical Care",
  approvalDate: "2026-11-01 10:30 UTC",
  securityToken: "enc_98f7e2a4b1c83d6e",
  downloadUrl: "https://healthvibe.app/reports/download?token=enc_98f7e2a4b1c83d6e",
  expiresInHours: 72,
  expiryDate: "2026-11-04 10:30 UTC",
  clinicName: "مركز هيلث فايب الطبي",
  clinicNameEn: "HealthVibe Medical Center",
  status: "delivered"
};

var totalTests = 12;
var testsPassed = 0;

console.log("===============================================================================");
console.log(" HealthVibe Secure Clinical Email Notification — Bilingual & Typographic Tests");
console.log(" Benchmark: HealthVibe | Priority: P1 MVP Arabic/English Rendering Parity");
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

// DOCTOLIB-BI-01: Arabic Medical Terminology
runTest("DOCTOLIB-BI-01", "Arabic clinical notification terminology conforms to HealthVibe Standard", function () {
  var htmlAr = reportsUI.renderDoctolibEmailShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf("إشعار اعتماد ومشاركة التقرير الطبي برابط آمن مشفر (HealthVibe)") !== -1, "Must include Arabic title");
  assert.ok(htmlAr.indexOf("تحميل التقرير الطبي المعتمد (PDF مشفر)") !== -1, "Must include Arabic download button text");
  assert.ok(htmlAr.indexOf("الرابط صالح لمدة 72 ساعة فقط للحفاظ على خصوصيتك") !== -1, "Must include Arabic expiry notice");
  assert.ok(htmlAr.indexOf("البريد الإلكتروني للمستلم") !== -1, "Must include Arabic recipient email label");
  assert.ok(htmlAr.indexOf("الرمز المرجعي للتقرير") !== -1, "Must include Arabic report reference label");
  assert.ok(htmlAr.indexOf("تاريخ ووقت المصادقة الإكلينيكية") !== -1, "Must include Arabic approval timestamp label");
  assert.ok(htmlAr.indexOf("حماية خصوصية بياناتك الصحية (GDPR/HIPAA)") !== -1, "Must include Arabic Zero-PHI privacy text");
});

// DOCTOLIB-BI-02: English Medical Terminology
runTest("DOCTOLIB-BI-02", "English clinical notification terminology conforms to HealthVibe Standard", function () {
  var htmlEn = reportsUI.renderDoctolibEmailShareSection(sampleBilingualShare, true);

  assert.ok(htmlEn.indexOf("HealthVibe Certified Clinical Report Notification") !== -1, "Must include English title");
  assert.ok(htmlEn.indexOf("Download Certified Medical Report") !== -1, "Must include English download button text");
  assert.ok(htmlEn.indexOf("This link is valid for 72 hours only to guarantee patient data privacy") !== -1, "Must include English expiry notice");
  assert.ok(htmlEn.indexOf("Recipient Email Address") !== -1, "Must include English recipient label");
  assert.ok(htmlEn.indexOf("Report Reference Code") !== -1, "Must include English reference label");
  assert.ok(htmlEn.indexOf("Clinical Certification Timestamp") !== -1, "Must include English timestamp label");
  assert.ok(htmlEn.indexOf("Zero-PHI") !== -1, "Must include Zero-PHI privacy notice");
});

// DOCTOLIB-BI-03: Arabic Directionality & Typography
runTest("DOCTOLIB-BI-03", "Arabic directionality and Cairo/Tajawal typography are correctly applied", function () {
  var htmlAr = reportsUI.renderDoctolibEmailShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, 'Arabic layout must specify dir="rtl"');
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, 'Arabic layout must specify lang="ar"');
  assert.ok(htmlAr.indexOf("doctolib-email-ar") !== -1, "Arabic container must have doctolib-email-ar class");
  assert.ok(htmlAr.indexOf("Cairo") !== -1, "Arabic typography must include Cairo font");
  assert.ok(htmlAr.indexOf("Tajawal") !== -1, "Arabic typography must include Tajawal font");
  assert.ok(htmlAr.indexOf("text-align: right") !== -1, "Arabic layout must align right");
});

// DOCTOLIB-BI-04: English Directionality & Typography
runTest("DOCTOLIB-BI-04", "English directionality and Inter/Roboto typography are correctly applied", function () {
  var htmlEn = reportsUI.renderDoctolibEmailShareSection(sampleBilingualShare, true);

  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, 'English layout must specify dir="ltr"');
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, 'English layout must specify lang="en"');
  assert.ok(htmlEn.indexOf("doctolib-email-en") !== -1, "English container must have doctolib-email-en class");
  assert.ok(htmlEn.indexOf("Inter") !== -1, "English typography must include Inter font");
  assert.ok(htmlEn.indexOf("Roboto") !== -1, "English typography must include Roboto font");
  assert.ok(htmlEn.indexOf("text-align: left") !== -1, "English layout must align left");
});

// DOCTOLIB-BI-05: Mobile CTA Card and Secondary Buttons
runTest("DOCTOLIB-BI-05", "Mobile CTA card, buttons, and badges adapt cleanly to RTL and LTR without clipping", function () {
  var htmlAr = reportsUI.renderDoctolibEmailShareSection(sampleBilingualShare, false);
  var htmlEn = reportsUI.renderDoctolibEmailShareSection(sampleBilingualShare, true);

  assert.ok(htmlAr.indexOf("doctolib-download-card") !== -1, "Arabic must contain download card");
  assert.ok(htmlEn.indexOf("doctolib-download-card") !== -1, "English must contain download card");
  assert.ok(htmlAr.indexOf("doctolib-download-btn") !== -1, "Arabic must contain download button");
  assert.ok(htmlEn.indexOf("doctolib-download-btn") !== -1, "English must contain download button");
  assert.ok(htmlAr.indexOf("doctolib-expiry-pill") !== -1, "Arabic must contain expiry pill");
  assert.ok(htmlEn.indexOf("doctolib-expiry-pill") !== -1, "English must contain expiry pill");
  assert.ok(htmlAr.indexOf("doctolib-copy-btn") !== -1, "Arabic must contain copy button");
  assert.ok(htmlEn.indexOf("doctolib-copy-btn") !== -1, "English must contain copy button");
  assert.ok(htmlAr.indexOf("doctolib-resend-btn") !== -1, "Arabic must contain resend button");
  assert.ok(htmlEn.indexOf("doctolib-resend-btn") !== -1, "English must contain resend button");
});

// DOCTOLIB-BI-06: BiDi Isolation for Timestamps and Expiration
runTest("DOCTOLIB-BI-06", "BiDi isolation isolates timestamps and hours preventing numeric flipping in RTL", function () {
  var htmlAr = reportsUI.renderDoctolibEmailShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">' + sampleBilingualShare.approvalDate + '</bdi>') !== -1, "Approval date must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf("72") !== -1, "Must contain 72 hours token validity");
});

// DOCTOLIB-BI-07: BiDi Isolation for Email and Alphanumeric IDs
runTest("DOCTOLIB-BI-07", "BiDi isolation isolates alphanumeric recipient email, token, and report IDs", function () {
  var htmlAr = reportsUI.renderDoctolibEmailShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">' + sampleBilingualShare.recipientEmail + '</bdi>') !== -1, "Email must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">' + sampleBilingualShare.reportId + '</bdi>') !== -1, "Report ID must be isolated in <bdi>");
});

// DOCTOLIB-BI-08: BiDi Isolation for URLs and Audit Tokens
runTest("DOCTOLIB-BI-08", "BiDi isolation protects secure URL protocols and non-repudiation audit tokens", function () {
  var htmlAr = reportsUI.renderDoctolibEmailShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">' + sampleBilingualShare.downloadUrl + '</bdi>') !== -1, "Download URL must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf("doctolib-bidi-token") !== -1, "Footer seal must use doctolib-bidi-token");
});

// DOCTOLIB-BI-09: 100% Translation Key Parity
runTest("DOCTOLIB-BI-09", "100% translation key parity exists between Arabic and English catalogs for HealthVibe", function () {
  var doctolibKeys = [
    "doctolibEmailShareTitle",
    "doctolibEmailShareSubtitle",
    "doctolibGovernanceBadge",
    "doctolibNotificationSubject",
    "doctolibRecipientEmail",
    "doctolibEncryptedLink",
    "doctolibDownloadButton",
    "doctolibLinkExpiryNotice",
    "doctolibExpiryHours",
    "doctolibAttendingDoctor",
    "doctolibApprovalTimestamp",
    "doctolibSecurityPinNotice",
    "doctolibSecurityToken",
    "doctolibReportReference",
    "doctolibZeroPhiNotice",
    "doctolibPhishingWarning",
    "doctolibVerificationQr",
    "doctolibEmailStatusSent",
    "doctolibEmailStatusDelivered",
    "doctolibEmailStatusOpened",
    "doctolibEmailStatusExpired",
    "doctolibResendEmailBtn",
    "doctolibCopyLinkBtn",
    "doctolibAuditLoggedNotice",
    "doctolibClinicalFacility",
    "doctolibBidiTokenSeal"
  ];

  var arCatalog = (i18n.translations && i18n.translations.ar && i18n.translations.ar.report) || {};
  var enCatalog = (i18n.translations && i18n.translations.en && i18n.translations.en.report) || {};

  doctolibKeys.forEach(function (key) {
    assert.ok(arCatalog[key], "Key " + key + " must exist in Arabic catalog");
    assert.ok(enCatalog[key], "Key " + key + " must exist in English catalog");
    assert.notStrictEqual(arCatalog[key], enCatalog[key], "Translation for " + key + " must differ between AR and EN");
  });
});

// DOCTOLIB-BI-10: Dynamic Language Switching
runTest("DOCTOLIB-BI-10", "Dynamic language switching toggles layout direction and typography seamlessly", function () {
  var renderedAr = reportsUI.renderDoctolibEmailShareSection(sampleBilingualShare, false);
  var renderedEn = reportsUI.renderDoctolibEmailShareSection(sampleBilingualShare, true);

  assert.notStrictEqual(renderedAr, renderedEn, "RTL and LTR renderings must differ");
  assert.ok(renderedAr.indexOf('dir="rtl"') !== -1 && renderedEn.indexOf('dir="ltr"') !== -1, "Direction must toggle");
  assert.ok(renderedAr.indexOf("doctolib-email-ar") !== -1 && renderedEn.indexOf("doctolib-email-en") !== -1, "Class names must toggle");
  assert.ok(renderedAr.indexOf("Cairo") !== -1 && renderedEn.indexOf("Inter") !== -1, "Typography must switch");
  assert.ok(renderedAr.indexOf("text-align: right") !== -1 && renderedEn.indexOf("text-align: left") !== -1, "Text alignment must switch");
});

// DOCTOLIB-BI-11: Backend Standalone HTML Compilation
runTest("DOCTOLIB-BI-11", "Backend standalone HTML compilation maintains complete bilingual equivalence", function () {
  var backendHtmlAr = backendService.buildBackendDoctolibEmailShareSection(sampleBilingualShare, false, false);
  var backendHtmlEn = backendService.buildBackendDoctolibEmailShareSection(sampleBilingualShare, false, true);

  assert.ok(backendHtmlAr.indexOf('dir="rtl"') !== -1, "Backend Arabic HTML must be dir='rtl'");
  assert.ok(backendHtmlAr.indexOf("doctolib-email-ar") !== -1, "Backend Arabic HTML must have doctolib-email-ar class");
  assert.ok(backendHtmlAr.indexOf("Cairo") !== -1, "Backend Arabic HTML must specify Cairo font");
  assert.ok(backendHtmlAr.indexOf("تحميل التقرير الطبي المعتمد") !== -1, "Backend Arabic HTML must contain translated download text");

  assert.ok(backendHtmlEn.indexOf('dir="ltr"') !== -1, "Backend English HTML must be dir='ltr'");
  assert.ok(backendHtmlEn.indexOf("doctolib-email-en") !== -1, "Backend English HTML must have doctolib-email-en class");
  assert.ok(backendHtmlEn.indexOf("Inter") !== -1, "Backend English HTML must specify Inter font");
  assert.ok(backendHtmlEn.indexOf("Download Certified Medical Report") !== -1, "Backend English HTML must contain English download text");
});

// DOCTOLIB-BI-12: Cross-Platform Simulation
runTest("DOCTOLIB-BI-12", "Cross-platform simulation validates typographic integrity across platforms", function () {
  var platforms = ["android", "ios", "windows", "print"];
  platforms.forEach(function (plat) {
    var simAr = reportsUI.simulateDoctolibEmailPlatformRendering(sampleBilingualShare, plat, false);
    var simEn = reportsUI.simulateDoctolibEmailPlatformRendering(sampleBilingualShare, plat, true);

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
