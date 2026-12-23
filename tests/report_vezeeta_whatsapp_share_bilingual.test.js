/**
 * Test Suite #82: Vezeeta™ Official WhatsApp Business Notification & Encrypted Dispatch — Bilingual & Typographic Parity
 * Benchmark: Vezeeta (MENA Telehealth & Patient Booking Leader)
 * Priority: P1 MVP | Product / Frontend | Arabic / English Rendering & Typographic Parity
 *
 * Verifies:
 * 1. VEZEETA-BI-01: Arabic clinical notification terminology conforms to Vezeeta Standard
 * 2. VEZEETA-BI-02: English clinical notification terminology conforms to Vezeeta Standard
 * 3. VEZEETA-BI-03: Arabic directionality (dir="rtl", lang="ar") and Cairo/Tajawal typography
 * 4. VEZEETA-BI-04: English directionality (dir="ltr", lang="en") and Inter/Roboto typography
 * 5. VEZEETA-BI-05: Mobile CTA card, buttons, and badges adapt cleanly to RTL and LTR without clipping
 * 6. VEZEETA-BI-06: BiDi isolation isolates timestamps and session windows preventing numeric flipping in RTL
 * 7. VEZEETA-BI-07: BiDi isolation isolates international phone numbers, Template IDs, tokens, and report IDs
 * 8. VEZEETA-BI-08: BiDi isolation protects secure URL protocols and non-repudiation audit tokens
 * 9. VEZEETA-BI-09: 100% translation key parity between Arabic and English catalogs for Vezeeta
 * 10. VEZEETA-BI-10: Dynamic language switching toggles layout direction and typography seamlessly
 * 11. VEZEETA-BI-11: Backend standalone HTML compilation maintains complete bilingual equivalence
 * 12. VEZEETA-BI-12: Cross-platform simulation validates typographic integrity across platforms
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
  shareId: "VW-2026-7701",
  reportId: "REP-2026-8801",
  patientId: "pat_vezeeta_ahmed_01",
  patientName: "أحمد النعيمي",
  patientNameEn: "Ahmed Al-Nuaimi",
  recipientPhone: "+966 50 123 4567",
  doctorName: "د. سارة خليل",
  doctorNameEn: "Dr. Sarah Jenkins, MD",
  doctorSpecialty: "استشاري الأمراض الصدرية والعناية المركزة",
  doctorSpecialtyEn: "Consultant Pulmonologist & Critical Care",
  approvalDate: "2026-11-01 10:30 UTC",
  securityToken: "vzt_98f7e2a4b1c83d6e",
  downloadUrl: "https://healthvibe.app/reports/download?token=vzt_98f7e2a4b1c83d6e",
  expiresInHours: 72,
  expiryDate: "2026-11-04 10:30 UTC",
  templateId: "hv_clinical_report_ready_v1",
  clinicName: "مركز هيلث فايب الطبي",
  clinicNameEn: "HealthVibe Medical Center",
  status: "delivered"
};

var totalTests = 12;
var testsPassed = 0;

console.log("===============================================================================");
console.log(" HealthVibe Official WhatsApp Business Notification — Bilingual & Typographic Tests");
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

// VEZEETA-BI-01: Arabic Medical Terminology
runTest("VEZEETA-BI-01", "Arabic clinical notification terminology conforms to HealthVibe Standard", function () {
  var htmlAr = reportsUI.renderVezeetaWhatsAppShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf("إشعار التقرير الطبي عبر واتساب للأعمال (HealthVibe)") !== -1, "Must include Arabic title");
  assert.ok(htmlAr.indexOf("عرض وتحميل التقرير الطبي (رابط مشفر)") !== -1, "Must include Arabic CTA button text");
  assert.ok(htmlAr.indexOf("صلاحية الرابط المشفر: 72 ساعة • نافذة الرسائل التفاعلية: 24 ساعة") !== -1, "Must include Arabic expiry notice");
  assert.ok(htmlAr.indexOf("رقم هاتف المريض (WhatsApp)") !== -1, "Must include Arabic recipient phone label");
  assert.ok(htmlAr.indexOf("الرمز المرجعي للتقرير") !== -1, "Must include Arabic report reference label");
  assert.ok(htmlAr.indexOf("تاريخ ووقت المصادقة الإكلينيكية") !== -1, "Must include Arabic approval timestamp label");
  assert.ok(htmlAr.indexOf("لحماية البيانات الصحية (Zero-PHI / GDPR / HIPAA)") !== -1, "Must include Arabic Zero-PHI privacy text");
});

// VEZEETA-BI-02: English Medical Terminology
runTest("VEZEETA-BI-02", "English clinical notification terminology conforms to HealthVibe Standard", function () {
  var htmlEn = reportsUI.renderVezeetaWhatsAppShareSection(sampleBilingualShare, true);

  assert.ok(htmlEn.indexOf("HealthVibe Official WhatsApp Business Report Notification") !== -1, "Must include English title");
  assert.ok(htmlEn.indexOf("Download Certified Medical Report") !== -1, "Must include English CTA button text");
  assert.ok(htmlEn.indexOf("Encrypted Link Validity: 72 Hours • Messaging Session Window: 24 Hours") !== -1, "Must include English expiry notice");
  assert.ok(htmlEn.indexOf("Patient WhatsApp Phone Number") !== -1, "Must include English phone label");
  assert.ok(htmlEn.indexOf("Report Reference Code") !== -1, "Must include English reference label");
  assert.ok(htmlEn.indexOf("Clinical Certification Timestamp") !== -1, "Must include English timestamp label");
  assert.ok(htmlEn.indexOf("Zero-PHI") !== -1, "Must include Zero-PHI privacy notice");
});

// VEZEETA-BI-03: Arabic Directionality & Typography
runTest("VEZEETA-BI-03", "Arabic directionality and Cairo/Tajawal typography are correctly applied", function () {
  var htmlAr = reportsUI.renderVezeetaWhatsAppShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, 'Arabic layout must specify dir="rtl"');
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, 'Arabic layout must specify lang="ar"');
  assert.ok(htmlAr.indexOf("vezeeta-whatsapp-ar") !== -1, "Arabic container must have vezeeta-whatsapp-ar class");
  assert.ok(htmlAr.indexOf("Cairo") !== -1, "Arabic typography must include Cairo font");
  assert.ok(htmlAr.indexOf("Tajawal") !== -1, "Arabic typography must include Tajawal font");
  assert.ok(htmlAr.indexOf("text-align: right") !== -1, "Arabic layout must align right");
});

// VEZEETA-BI-04: English Directionality & Typography
runTest("VEZEETA-BI-04", "English directionality and Inter/Roboto typography are correctly applied", function () {
  var htmlEn = reportsUI.renderVezeetaWhatsAppShareSection(sampleBilingualShare, true);

  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, 'English layout must specify dir="ltr"');
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, 'English layout must specify lang="en"');
  assert.ok(htmlEn.indexOf("vezeeta-whatsapp-en") !== -1, "English container must have vezeeta-whatsapp-en class");
  assert.ok(htmlEn.indexOf("Inter") !== -1, "English typography must include Inter font");
  assert.ok(htmlEn.indexOf("Roboto") !== -1, "English typography must include Roboto font");
  assert.ok(htmlEn.indexOf("text-align: left") !== -1, "English layout must align left");
});

// VEZEETA-BI-05: Mobile CTA Card and Secondary Buttons
runTest("VEZEETA-BI-05", "Mobile CTA card, buttons, and badges adapt cleanly to RTL and LTR without clipping", function () {
  var htmlAr = reportsUI.renderVezeetaWhatsAppShareSection(sampleBilingualShare, false);
  var htmlEn = reportsUI.renderVezeetaWhatsAppShareSection(sampleBilingualShare, true);

  assert.ok(htmlAr.indexOf("vezeeta-chat-preview-card") !== -1, "Arabic must contain chat preview card");
  assert.ok(htmlEn.indexOf("vezeeta-chat-preview-card") !== -1, "English must contain chat preview card");
  assert.ok(htmlAr.indexOf("vezeeta-whatsapp-cta-btn") !== -1, "Arabic must contain WhatsApp CTA button");
  assert.ok(htmlEn.indexOf("vezeeta-whatsapp-cta-btn") !== -1, "English must contain WhatsApp CTA button");
  assert.ok(htmlAr.indexOf("vezeeta-expiry-pill") !== -1, "Arabic must contain expiry pill");
  assert.ok(htmlEn.indexOf("vezeeta-expiry-pill") !== -1, "English must contain expiry pill");
  assert.ok(htmlAr.indexOf("btn-vezeeta-copy-link") !== -1, "Arabic must contain copy link button");
  assert.ok(htmlEn.indexOf("btn-vezeeta-copy-link") !== -1, "English must contain copy link button");
  assert.ok(htmlAr.indexOf("vezeeta-verified-check") !== -1, "Arabic must contain verified check badge");
  assert.ok(htmlEn.indexOf("vezeeta-verified-check") !== -1, "English must contain verified check badge");
});

// VEZEETA-BI-06: BiDi Isolation for Timestamps and Expiration
runTest("VEZEETA-BI-06", "BiDi isolation isolates timestamps and hours preventing numeric flipping in RTL", function () {
  var htmlAr = reportsUI.renderVezeetaWhatsAppShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf('<bdi class="vezeeta-bidi-token">' + sampleBilingualShare.approvalDate + '</bdi>') !== -1, "Approval date must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf("72") !== -1, "Must contain 72 hours token validity");
  assert.ok(htmlAr.indexOf("24") !== -1, "Must contain 24 hours interactive session window");
});

// VEZEETA-BI-07: BiDi Isolation for Phone Number and Alphanumeric IDs
runTest("VEZEETA-BI-07", "BiDi isolation isolates international phone numbers, Template IDs, tokens, and report IDs", function () {
  var htmlAr = reportsUI.renderVezeetaWhatsAppShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf('<bdi class="vezeeta-bidi-token">' + sampleBilingualShare.recipientPhone + '</bdi>') !== -1, "Phone number must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="vezeeta-bidi-token">' + sampleBilingualShare.reportId + '</bdi>') !== -1, "Report ID must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="vezeeta-bidi-token">' + sampleBilingualShare.templateId + '</bdi>') !== -1, "Template ID must be isolated in <bdi>");
});

// VEZEETA-BI-08: BiDi Isolation for URLs and Audit Tokens
runTest("VEZEETA-BI-08", "BiDi isolation protects secure URL protocols and non-repudiation audit tokens", function () {
  var htmlAr = reportsUI.renderVezeetaWhatsAppShareSection(sampleBilingualShare, false);

  assert.ok(htmlAr.indexOf('<bdi class="vezeeta-bidi-token">' + sampleBilingualShare.securityToken + '</bdi>') !== -1, "Token must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf("vezeeta-bidi-token") !== -1, "Footer seal must use vezeeta-bidi-token");
});

// VEZEETA-BI-09: 100% Translation Key Parity
runTest("VEZEETA-BI-09", "100% translation key parity exists between Arabic and English catalogs for HealthVibe", function () {
  var vezeetaKeys = [
    "vezeetaWhatsAppShareTitle",
    "vezeetaWhatsAppShareSubtitle",
    "vezeetaGovernanceBadge",
    "vezeetaRecipientPhone",
    "vezeetaTemplateId",
    "vezeetaWhatsAppCtaButton",
    "vezeetaExpiryNotice",
    "vezeetaExpiryHours",
    "vezeetaAttendingDoctor",
    "vezeetaApprovalTimestamp",
    "vezeetaSecurityPinNotice",
    "vezeetaSecurityToken",
    "vezeetaReportReference",
    "vezeetaZeroPhiNotice",
    "vezeetaVerificationQr",
    "vezeetaMessageStatusSent",
    "vezeetaMessageStatusDelivered",
    "vezeetaMessageStatusRead",
    "vezeetaSendWhatsAppBtn",
    "vezeetaCopyLinkBtn",
    "vezeetaAuditLoggedNotice",
    "vezeetaClinicalFacility",
    "vezeetaBidiTokenSeal"
  ];

  var arCatalog = (i18n.translations && i18n.translations.ar && i18n.translations.ar.report) || {};
  var enCatalog = (i18n.translations && i18n.translations.en && i18n.translations.en.report) || {};

  vezeetaKeys.forEach(function (key) {
    assert.ok(arCatalog[key], "Key " + key + " must exist in Arabic catalog");
    assert.ok(enCatalog[key], "Key " + key + " must exist in English catalog");
    assert.notStrictEqual(arCatalog[key], enCatalog[key], "Translation for " + key + " must differ between AR and EN");
  });
});

// VEZEETA-BI-10: Dynamic Language Switching
runTest("VEZEETA-BI-10", "Dynamic language switching toggles layout direction and typography seamlessly", function () {
  var renderedAr = reportsUI.renderVezeetaWhatsAppShareSection(sampleBilingualShare, false);
  var renderedEn = reportsUI.renderVezeetaWhatsAppShareSection(sampleBilingualShare, true);

  assert.notStrictEqual(renderedAr, renderedEn, "RTL and LTR renderings must differ");
  assert.ok(renderedAr.indexOf('dir="rtl"') !== -1 && renderedEn.indexOf('dir="ltr"') !== -1, "Direction must toggle");
  assert.ok(renderedAr.indexOf("vezeeta-whatsapp-ar") !== -1 && renderedEn.indexOf("vezeeta-whatsapp-en") !== -1, "Class names must toggle");
  assert.ok(renderedAr.indexOf("Cairo") !== -1 && renderedEn.indexOf("Inter") !== -1, "Typography must switch");
  assert.ok(renderedAr.indexOf("text-align: right") !== -1 && renderedEn.indexOf("text-align: left") !== -1, "Text alignment must switch");
});

// VEZEETA-BI-11: Backend Standalone HTML Compilation
runTest("VEZEETA-BI-11", "Backend standalone HTML compilation maintains complete bilingual equivalence", function () {
  var backendHtmlAr = backendService.buildBackendVezeetaWhatsAppShareSection(sampleBilingualShare, false, false);
  var backendHtmlEn = backendService.buildBackendVezeetaWhatsAppShareSection(sampleBilingualShare, false, true);

  assert.ok(backendHtmlAr.indexOf('dir="rtl"') !== -1, "Backend Arabic HTML must be dir='rtl'");
  assert.ok(backendHtmlAr.indexOf("vezeeta-whatsapp-ar") !== -1, "Backend Arabic HTML must have vezeeta-whatsapp-ar class");
  assert.ok(backendHtmlAr.indexOf("Cairo") !== -1, "Backend Arabic HTML must specify Cairo font");
  assert.ok(backendHtmlAr.indexOf("عرض وتحميل التقرير الطبي") !== -1, "Backend Arabic HTML must contain translated CTA text");

  assert.ok(backendHtmlEn.indexOf('dir="ltr"') !== -1, "Backend English HTML must be dir='ltr'");
  assert.ok(backendHtmlEn.indexOf("vezeeta-whatsapp-en") !== -1, "Backend English HTML must have vezeeta-whatsapp-en class");
  assert.ok(backendHtmlEn.indexOf("Inter") !== -1, "Backend English HTML must specify Inter font");
  assert.ok(backendHtmlEn.indexOf("View & Download Certified Medical Report") !== -1, "Backend English HTML must contain English CTA text");
});

// VEZEETA-BI-12: Cross-Platform Simulation
runTest("VEZEETA-BI-12", "Cross-platform simulation validates typographic integrity across platforms", function () {
  var platforms = ["android", "ios", "windows", "print"];
  platforms.forEach(function (plat) {
    var simAr = reportsUI.simulateVezeetaWhatsAppPlatformRendering(sampleBilingualShare, plat, false);
    var simEn = reportsUI.simulateVezeetaWhatsAppPlatformRendering(sampleBilingualShare, plat, true);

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
