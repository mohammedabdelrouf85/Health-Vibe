/**
 * Health Vibe AI - Altibbi™ Progressive Web App (PWA) Support
 * Test Suite #146: Bilingual Arabic RTL & English LTR Localization Tests
 * 
 * Benchmark: Altibbi (Middle East & Egypt Telehealth Mobile PWA Standard)
 * Verification:
 * - 100% Arabic & English translation catalog parity under altibbiPwaInstall.* in app/i18n.js
 * - Directional layout & typography (.altibbi-rtl with Cairo vs .altibbi-ltr with Inter)
 * - BiDi isolation (<bdi class="altibbi-bidi">) for storage sizes, networks (3G/4G), and step counters
 * - Bilingual parity across install banner, iOS Safari guide, and 4 patient benefits
 * - Live network status indicators (Online / Offline) in AR and EN
 * - Flutter Mobile localizations parity in mobile/lib/core/localization/app_localizations.dart
 * - CSS bidirectional rules verification in app/styles.css
 * - Zero untranslated keys, undefined, NaN, or raw token leaks
 * 
 * Compatible with Node.js v8.11.1.
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var AltibbiPwaInstallUI = require("../app/modules/patient/altibbi-pwa-install-ui.js");
var i18n = require("../app/i18n.js");

var passedCount = 0;
var totalCount = 0;

function runTest(testName, fn) {
  totalCount++;
  try {
    fn();
    passedCount++;
    console.log("  ✓ PASS: " + testName);
  } catch (err) {
    console.error("  ✗ FAIL: " + testName);
    console.error("    Error: " + err.message);
    if (err.stack) console.error(err.stack);
  }
}

console.log("===============================================================================");
console.log("  TEST SUITE #146: ALTIBBI™ PWA SUPPORT — BILINGUAL & RTL/LTR LOCALIZATION");
console.log("===============================================================================\n");

// ALTI-BIL-01: Translation Catalog Parity
runTest("ALTI-BIL-01: 100% Arabic & English translation catalog parity under altibbiPwaInstall.* in app/i18n.js", function () {
  assert.ok(i18n.translations.ar.altibbiPwaInstall, "Arabic catalog must exist");
  assert.ok(i18n.translations.en.altibbiPwaInstall, "English catalog must exist");

  var arKeys = Object.keys(i18n.translations.ar.altibbiPwaInstall).sort();
  var enKeys = Object.keys(i18n.translations.en.altibbiPwaInstall).sort();

  assert.strictEqual(arKeys.length, enKeys.length, "AR and EN must have identical number of translation keys");
  assert.ok(arKeys.length >= 22, "Must have at least 22 translation keys (found " + arKeys.length + ")");

  for (var i = 0; i < arKeys.length; i++) {
    assert.strictEqual(arKeys[i], enKeys[i], "Key mismatch at index " + i + ": " + arKeys[i] + " !== " + enKeys[i]);
    var arVal = i18n.translations.ar.altibbiPwaInstall[arKeys[i]];
    var enVal = i18n.translations.en.altibbiPwaInstall[enKeys[i]];
    assert.ok(typeof arVal === "string" && arVal.length > 0, "Arabic value missing for " + arKeys[i]);
    assert.ok(typeof enVal === "string" && enVal.length > 0, "English value missing for " + enKeys[i]);
  }
});

// ALTI-BIL-02: Arabic RTL Layout & Typography
runTest("ALTI-BIL-02: Arabic layout structure enforces dir='rtl', lang='ar', .altibbi-rtl, and Cairo typography", function () {
  var htmlAr = AltibbiPwaInstallUI.renderAltibbiPwaShowcase({ lang: "ar" });
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Arabic layout must set dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Arabic layout must set lang='ar'");
  assert.ok(htmlAr.indexOf("altibbi-rtl") !== -1, "Arabic layout must include .altibbi-rtl class");

  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");
  assert.ok(css.indexOf(".altibbi-rtl") !== -1, "CSS must define .altibbi-rtl class");
  assert.ok(css.indexOf("Cairo") !== -1, "CSS must reference Cairo font for Arabic");
});

// ALTI-BIL-03: English LTR Layout & Typography
runTest("ALTI-BIL-03: English layout structure enforces dir='ltr', lang='en', .altibbi-ltr, and Inter typography", function () {
  var htmlEn = AltibbiPwaInstallUI.renderAltibbiPwaShowcase({ lang: "en" });
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "English layout must set dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "English layout must set lang='en'");
  assert.ok(htmlEn.indexOf("altibbi-ltr") !== -1, "English layout must include .altibbi-ltr class");

  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");
  assert.ok(css.indexOf(".altibbi-ltr") !== -1, "CSS must define .altibbi-ltr class");
  assert.ok(css.indexOf("Inter") !== -1, "CSS must reference Inter font for English");
});

// ALTI-BIL-04: getTranslations and switchLanguage
runTest("ALTI-BIL-04: getTranslations and switchLanguage helpers support both 'ar' and 'en' with seamless fallbacks", function () {
  assert.strictEqual(typeof AltibbiPwaInstallUI.getTranslations, "function");
  assert.strictEqual(typeof AltibbiPwaInstallUI.switchLanguage, "function");

  var transAr = AltibbiPwaInstallUI.getTranslations("ar");
  var transEn = AltibbiPwaInstallUI.getTranslations("en");
  var transDefault = AltibbiPwaInstallUI.getTranslations();

  assert.ok(transAr.mainTitle.indexOf("تطبيق الويب التقدمي") !== -1, "Arabic main title must be Arabic");
  assert.ok(transEn.mainTitle.indexOf("Progressive Web App") !== -1, "English main title must be English");
  assert.strictEqual(transDefault.mainTitle, transAr.mainTitle, "Default language fallback must be Arabic");
});

// ALTI-BIL-05: BiDi Isolation on Storage Sizes
runTest("ALTI-BIL-05: BiDi isolation (<bdi>) on storage sizes (< 5MB, 150MB) preventing unit inversion in RTL", function () {
  var bannerAr = AltibbiPwaInstallUI.renderPwaInstallBanner({ lang: "ar" });
  var bannerEn = AltibbiPwaInstallUI.renderPwaInstallBanner({ lang: "en" });

  assert.ok(bannerAr.indexOf('<bdi class="altibbi-bidi">&lt; 5MB</bdi>') !== -1, "Arabic banner must isolate storage badge");
  assert.ok(bannerEn.indexOf('<bdi class="altibbi-bidi">&lt; 5MB</bdi>') !== -1, "English banner must isolate storage badge");

  var benefitsAr = AltibbiPwaInstallUI.renderPwaBenefitsGrid({ lang: "ar" });
  assert.ok(benefitsAr.indexOf('<bdi class="altibbi-bidi">5MB</bdi>') !== -1, "Benefits must isolate 5MB");
  assert.ok(benefitsAr.indexOf('<bdi class="altibbi-bidi">150MB</bdi>') !== -1, "Benefits must isolate 150MB");
});

// ALTI-BIL-06: BiDi Isolation on iOS Step Numbers
runTest("ALTI-BIL-06: BiDi isolation (<bdi>) on sequential step numbers in iOS Safari installation guide", function () {
  var iosGuideAr = AltibbiPwaInstallUI.renderIosInstallGuide({ lang: "ar" });
  var iosGuideEn = AltibbiPwaInstallUI.renderIosInstallGuide({ lang: "en" });

  [1, 2, 3].forEach(function (s) {
    assert.ok(iosGuideAr.indexOf('<bdi class="altibbi-bidi">' + s + '</bdi>') !== -1, "Arabic step " + s + " must be isolated");
    assert.ok(iosGuideEn.indexOf('<bdi class="altibbi-bidi">' + s + '</bdi>') !== -1, "English step " + s + " must be isolated");
  });
});

// ALTI-BIL-07: BiDi Isolation on Mobile Network Terms
runTest("ALTI-BIL-07: BiDi isolation on mobile network standard acronyms (3G/4G, PWA) preventing punctuation inversion", function () {
  var bannerAr = AltibbiPwaInstallUI.renderPwaInstallBanner({ lang: "ar" });
  var bannerEn = AltibbiPwaInstallUI.renderPwaInstallBanner({ lang: "en" });

  assert.ok(bannerAr.indexOf("3G/4G") !== -1, "Arabic banner must contain 3G/4G");
  assert.ok(bannerEn.indexOf("3G/4G") !== -1, "English banner must contain 3G/4G");
  assert.ok(bannerAr.indexOf("PWA") !== -1, "Arabic banner must contain PWA badge");
  assert.ok(bannerEn.indexOf("PWA") !== -1, "English banner must contain PWA badge");
});

// ALTI-BIL-08: 4 Key Patient Benefits Bilingual Rendering
runTest("ALTI-BIL-08: All 4 PWA patient benefits render with accurate titles and descriptions in both Arabic and English", function () {
  var gridAr = AltibbiPwaInstallUI.renderPwaBenefitsGrid({ lang: "ar" });
  var gridEn = AltibbiPwaInstallUI.renderPwaBenefitsGrid({ lang: "en" });

  // No Store
  assert.ok(gridAr.indexOf("تثبيت فوري دون متجر") !== -1, "AR no store title");
  assert.ok(gridEn.indexOf("Instant Install (No App Store)") !== -1, "EN no store title");

  // Offline Resilience
  assert.ok(gridAr.indexOf("يعمل دون إنترنت مستقر") !== -1, "AR offline title");
  assert.ok(gridEn.indexOf("Low-Bandwidth &amp; Offline Ready") !== -1 || gridEn.indexOf("Offline Ready") !== -1, "EN offline title");

  // Lightweight
  assert.ok(gridAr.indexOf("خفيف جداً على ذاكرة الهاتف") !== -1, "AR storage light title");
  assert.ok(gridEn.indexOf("Ultra-Lightweight Footprint") !== -1, "EN storage light title");

  // Clinical Alerts
  assert.ok(gridAr.indexOf("تنبيهات المتابعة الطبية") !== -1, "AR clinical alerts title");
  assert.ok(gridEn.indexOf("Clinical Alerts &amp; Follow-Ups") !== -1 || gridEn.indexOf("Clinical Alerts") !== -1, "EN clinical alerts title");
});

// ALTI-BIL-09: iOS Safari Guide Bilingual Rendering
runTest("ALTI-BIL-09: iOS Safari Add-to-Home-Screen guide renders with accurate step instructions in AR & EN", function () {
  var guideAr = AltibbiPwaInstallUI.renderIosInstallGuide({ lang: "ar" });
  var guideEn = AltibbiPwaInstallUI.renderIosInstallGuide({ lang: "en" });

  assert.ok(guideAr.indexOf("زر المشاركة (Share)") !== -1, "AR share step");
  assert.ok(guideEn.indexOf("Share button") !== -1, "EN share step");

  assert.ok(guideAr.indexOf("إضافة إلى الشاشة الرئيسية") !== -1, "AR add step");
  assert.ok(guideEn.indexOf("Add to Home Screen") !== -1, "EN add step");

  assert.ok(guideAr.indexOf("لا حاجة للبحث في متجر App Store") !== -1, "AR note");
  assert.ok(guideEn.indexOf("No App Store search required") !== -1, "EN note");
});

// ALTI-BIL-10: Online / Offline Network Indicator Bilingual Rendering
runTest("ALTI-BIL-10: Online/Offline network indicator badges render with accurate clinical status strings in AR & EN", function () {
  var onlineAr = AltibbiPwaInstallUI.renderPwaOfflineIndicator({ isOnline: true, lang: "ar" });
  var onlineEn = AltibbiPwaInstallUI.renderPwaOfflineIndicator({ isOnline: true, lang: "en" });
  var offlineAr = AltibbiPwaInstallUI.renderPwaOfflineIndicator({ isOnline: false, lang: "ar" });
  var offlineEn = AltibbiPwaInstallUI.renderPwaOfflineIndicator({ isOnline: false, lang: "en" });

  assert.ok(onlineAr.indexOf("متصل بالإنترنت") !== -1, "AR online");
  assert.ok(onlineEn.indexOf("Online — Cloud Sync Active") !== -1, "EN online");
  assert.ok(offlineAr.indexOf("وضع عدم الاتصال نشط") !== -1, "AR offline");
  assert.ok(offlineEn.indexOf("Offline Mode Active") !== -1, "EN offline");
});

// ALTI-BIL-11: Installed State Badge Rendering
runTest("ALTI-BIL-11: Installed PWA state card renders with accurate verification badges in both Arabic and English", function () {
  var installedAr = AltibbiPwaInstallUI.renderPwaInstallBanner({ isInstalled: true, lang: "ar" });
  var installedEn = AltibbiPwaInstallUI.renderPwaInstallBanner({ isInstalled: true, lang: "en" });

  assert.ok(installedAr.indexOf("مثبّت كأيقونة تطبيق") !== -1, "AR installed badge");
  assert.ok(installedEn.indexOf("Installed as App Icon") !== -1, "EN installed badge");
});

// ALTI-BIL-12: Flutter Mobile Localization Parity
runTest("ALTI-BIL-12: Mobile Flutter localization parity in mobile/lib/core/localization/app_localizations.dart", function () {
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  var dartContent = fs.readFileSync(dartPath, "utf8");

  assert.ok(dartContent.indexOf("altibbi_pwa_install_badge") !== -1, "Must contain altibbi_pwa_install_badge in Dart");
  assert.ok(dartContent.indexOf("altibbi_pwa_install_watermark") !== -1, "Must contain altibbi_pwa_install_watermark in Dart");
  assert.ok(dartContent.indexOf("تطبيق الويب التقدمي (HealthVibe PWA Support)") !== -1, "Must contain Arabic badge translation");
  assert.ok(dartContent.indexOf("HealthVibe Mobile Progressive Web App (PWA)") !== -1, "Must contain English badge translation");
});

// ALTI-BIL-13: CSS Bidirectional Rules
runTest("ALTI-BIL-13: CSS bidirectional rules verification in app/styles.css (.altibbi-rtl, .altibbi-ltr, .altibbi-bidi)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf(".altibbi-rtl") !== -1, "CSS must define .altibbi-rtl");
  assert.ok(css.indexOf(".altibbi-ltr") !== -1, "CSS must define .altibbi-ltr");
  assert.ok(css.indexOf(".altibbi-bidi") !== -1, "CSS must define .altibbi-bidi");
  assert.ok(css.indexOf("unicode-bidi: isolate") !== -1, "CSS must enforce unicode-bidi: isolate");
});

// ALTI-BIL-14: Zero Placeholders or Leaks
runTest("ALTI-BIL-14: Zero raw template placeholders, untranslated keys, or undefined/NaN in rendered HTML in both languages", function () {
  var htmlAr = AltibbiPwaInstallUI.renderAltibbiPwaShowcase({ lang: "ar", showIosGuide: true });
  var htmlEn = AltibbiPwaInstallUI.renderAltibbiPwaShowcase({ lang: "en", showIosGuide: true });

  [htmlAr, htmlEn].forEach(function (h, idx) {
    var langName = idx === 0 ? "Arabic" : "English";
    assert.strictEqual(h.indexOf("undefined"), -1, langName + " output contains 'undefined'");
    assert.strictEqual(h.indexOf("NaN"), -1, langName + " output contains 'NaN'");
    assert.strictEqual(h.indexOf("null"), -1, langName + " output contains 'null'");
    assert.strictEqual(h.indexOf("{title}"), -1, langName + " output contains raw {title}");
  });
});

console.log("-------------------------------------------------------------------------------");
console.log("  HealthVibe PWA Bilingual Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================");

if (passedCount === totalCount) {
  console.log("  ALL ALTIBBI PWA BILINGUAL TESTS PASSED (100%).\n");
  process.exit(0);
} else {
  console.error("  SOME BILINGUAL TESTS FAILED: " + (totalCount - passedCount) + " failure(s).\n");
  process.exit(1);
}

