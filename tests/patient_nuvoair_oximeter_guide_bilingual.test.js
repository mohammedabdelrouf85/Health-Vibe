/**
 * Health Vibe AI - NuvoAir Medical™ Visual Pulse Oximetry Guidance
 * Test Suite #141: Bilingual Arabic RTL & English LTR Localization Tests
 * 
 * Benchmark: NuvoAir Medical (NuvoAir™ Connected Respiratory Care & Medical Device Guidance Standard)
 * Verification:
 * - 100% Arabic & English translation catalog parity under nuvoairOximeterGuide.* in app/i18n.js
 * - Directional layout & typography (.nuvoair-rtl with Cairo vs .nuvoair-ltr with Inter)
 * - BiDi isolation (<bdi class="nuvoair-bidi">) for SpO2 percentages, pulse BPM, seconds, step counters, and standards
 * - Directional action buttons (⬅ in Arabic RTL vs ➡ in English LTR)
 * - Clinical guidance steps and common pitfalls bilingual rendering
 * - Flutter Mobile localizations parity in mobile/lib/core/localization/app_localizations.dart
 * - CSS bidirectional rules verification in app/styles.css
 * - Zero untranslated keys, undefined, NaN, or raw token leaks
 * 
 * Compatible with Node.js v8.11.1.
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var NuvoAirOximeterGuideUI = require("../app/modules/patient/nuvoair-oximeter-guide-ui.js");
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
console.log("  TEST SUITE #141: NUVOAIR MEDICAL™ OXIMETER GUIDANCE — BILINGUAL & RTL/LTR");
console.log("===============================================================================");

// NUVO-BIL-01: Translation Catalog Parity
runTest("NUVO-BIL-01: 100% Arabic & English translation catalog parity under nuvoairOximeterGuide.* in app/i18n.js", function () {
  assert(i18n.translations.ar.nuvoairOximeterGuide, "Arabic catalog must exist");
  assert(i18n.translations.en.nuvoairOximeterGuide, "English catalog must exist");

  var arKeys = Object.keys(i18n.translations.ar.nuvoairOximeterGuide).sort();
  var enKeys = Object.keys(i18n.translations.en.nuvoairOximeterGuide).sort();

  assert.strictEqual(arKeys.length, enKeys.length, "AR and EN must have identical number of translation keys");
  assert(arKeys.length >= 20, "Must have at least 20 translation keys (found " + arKeys.length + ")");

  for (var i = 0; i < arKeys.length; i++) {
    assert.strictEqual(arKeys[i], enKeys[i], "Key mismatch at index " + i + ": " + arKeys[i] + " !== " + enKeys[i]);
    var arVal = i18n.translations.ar.nuvoairOximeterGuide[arKeys[i]];
    var enVal = i18n.translations.en.nuvoairOximeterGuide[enKeys[i]];
    assert(typeof arVal === "string" && arVal.length > 0, "Arabic value missing for " + arKeys[i]);
    assert(typeof enVal === "string" && enVal.length > 0, "English value missing for " + enKeys[i]);
  }
});

// NUVO-BIL-02: Arabic RTL Layout & Typography
runTest("NUVO-BIL-02: Arabic layout structure enforces dir='rtl', lang='ar', .nuvoair-rtl, and Cairo typography", function () {
  var htmlAr = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });
  assert(htmlAr.indexOf('dir="rtl"') !== -1, "Arabic layout must set dir='rtl'");
  assert(htmlAr.indexOf('lang="ar"') !== -1, "Arabic layout must set lang='ar'");
  assert(htmlAr.indexOf("nuvoair-rtl") !== -1, "Arabic layout must include .nuvoair-rtl class");

  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");
  assert(css.indexOf(".nuvoair-rtl") !== -1, "CSS must define .nuvoair-rtl class");
  assert(css.indexOf("Cairo") !== -1, "CSS must reference Cairo font for Arabic");
});

// NUVO-BIL-03: English LTR Layout & Typography
runTest("NUVO-BIL-03: English layout structure enforces dir='ltr', lang='en', .nuvoair-ltr, and Inter typography", function () {
  var htmlEn = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "en" });
  assert(htmlEn.indexOf('dir="ltr"') !== -1, "English layout must set dir='ltr'");
  assert(htmlEn.indexOf('lang="en"') !== -1, "English layout must set lang='en'");
  assert(htmlEn.indexOf("nuvoair-ltr") !== -1, "English layout must include .nuvoair-ltr class");

  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");
  assert(css.indexOf(".nuvoair-ltr") !== -1, "CSS must define .nuvoair-ltr class");
  assert(css.indexOf("Inter") !== -1, "CSS must reference Inter font for English");
});

// NUVO-BIL-04: getTranslations and switchLanguage
runTest("NUVO-BIL-04: getTranslations and switchLanguage helpers support both 'ar' and 'en' with seamless fallbacks", function () {
  assert(typeof NuvoAirOximeterGuideUI.getTranslations === "function", "getTranslations must be a function");
  assert(typeof NuvoAirOximeterGuideUI.switchLanguage === "function", "switchLanguage must be a function");

  var transAr = NuvoAirOximeterGuideUI.getTranslations("ar");
  var transEn = NuvoAirOximeterGuideUI.getTranslations("en");
  var transDefault = NuvoAirOximeterGuideUI.getTranslations();

  assert(transAr.mainTitle.indexOf("إرشادات") !== -1, "Arabic main title must be Arabic");
  assert(transEn.mainTitle.indexOf("Visual Oximetry") !== -1, "English main title must be English");
  assert.strictEqual(transDefault.mainTitle, transAr.mainTitle, "Default fallback language must be Arabic");
});

// NUVO-BIL-05: Directional Action Buttons
runTest("NUVO-BIL-05: Directional button alignment (⬅ in Arabic RTL button, ➡ in English LTR button)", function () {
  var htmlAr = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });
  var htmlEn = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "en" });

  assert(htmlAr.indexOf("جاهز لتسجيل القياس السريري ⬅") !== -1, "Arabic confirm button must have left arrow ⬅");
  assert(htmlEn.indexOf("Ready to Record Oximetry ➡") !== -1, "English confirm button must have right arrow ➡");
});

// NUVO-BIL-06: BiDi Isolation for SpO2 Percentages
runTest("NUVO-BIL-06: BiDi isolation (<bdi>) on SpO2 percentage tokens preventing flipped digits in RTL/LTR", function () {
  var htmlAr = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });
  var htmlEn = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "en" });

  assert(htmlAr.indexOf('<bdi class="nuvoair-bidi">98%</bdi>') !== -1, "Arabic SQI reading must wrap 98% in BiDi");
  assert(htmlEn.indexOf('<bdi class="nuvoair-bidi">98%</bdi>') !== -1, "English SQI reading must wrap 98% in BiDi");
});

// NUVO-BIL-07: BiDi Isolation for Pulse Rate Readings
runTest("NUVO-BIL-07: BiDi isolation (<bdi>) on pulse rate readings preventing numeric/unit reversal in RTL", function () {
  var htmlAr = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });
  var htmlEn = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "en" });

  assert(htmlAr.indexOf('<bdi class="nuvoair-bidi">72 bpm</bdi>') !== -1, "Arabic SQI reading must wrap 72 bpm in BiDi");
  assert(htmlEn.indexOf('<bdi class="nuvoair-bidi">72 bpm</bdi>') !== -1, "English SQI reading must wrap 72 bpm in BiDi");
});

// NUVO-BIL-08: BiDi Isolation for Step Counters
runTest("NUVO-BIL-08: BiDi isolation (<bdi>) on sequential step counters (e.g. الخطوة 1 من 4 vs Step 1 of 4)", function () {
  var htmlAr = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });
  var htmlEn = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "en" });

  assert(htmlAr.indexOf('الخطوة <bdi class="nuvoair-bidi">1</bdi> من <bdi class="nuvoair-bidi">4</bdi>') !== -1, "Arabic step card must isolate step numbers");
  assert(htmlEn.indexOf('Step <bdi class="nuvoair-bidi">1</bdi> of <bdi class="nuvoair-bidi">4</bdi>') !== -1, "English step card must isolate step numbers");
});

// NUVO-BIL-09: BiDi Isolation for Clinical Standards
runTest("NUVO-BIL-09: BiDi isolation (<bdi>) on clinical standards (ISO 80601-2-61) preventing punctuation inversion in Arabic", function () {
  var htmlAr = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });
  var htmlEn = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "en" });

  assert(htmlAr.indexOf('<bdi class="nuvoair-bidi">ISO 80601-2-61 Clinical Oximetry Standard</bdi>') !== -1, "Arabic view must isolate standard code in BiDi");
  assert(htmlEn.indexOf('<bdi class="nuvoair-bidi">ISO 80601-2-61 Clinical Oximetry Standard</bdi>') !== -1, "English view must isolate standard code in BiDi");
});

// NUVO-BIL-10: 4 Clinical Steps Bilingual Rendering
runTest("NUVO-BIL-10: All 4 sequential clinical steps render with accurate titles, descriptions, tips, and badges in AR & EN", function () {
  var stepsAr = NuvoAirOximeterGuideUI.renderStepCards(2, { lang: "ar" });
  var stepsEn = NuvoAirOximeterGuideUI.renderStepCards(2, { lang: "en" });

  // Step 1
  assert(stepsAr.indexOf("تجهيز اليد والإصبع للقياس") !== -1, "AR step 1 title");
  assert(stepsEn.indexOf("Prepare Hand") !== -1 && stepsEn.indexOf("Finger") !== -1, "EN step 1 title");

  // Step 2
  assert(stepsAr.indexOf("وضع الإصبع بالكامل داخل الجهاز") !== -1, "AR step 2 title");
  assert(stepsEn.indexOf("Proper Finger Insertion") !== -1, "EN step 2 title");

  // Step 3
  assert(stepsAr.indexOf("الاستناد بمستوى القلب والثبات التام") !== -1, "AR step 3 title");
  assert(stepsEn.indexOf("Rest at Heart Level") !== -1 && stepsEn.indexOf("Stay Still") !== -1, "EN step 3 title");

  // Step 4
  assert(stepsAr.indexOf("استقرار موجة النبض وقراءة النتيجة") !== -1, "AR step 4 title");
  assert(stepsEn.indexOf("Wait for Waveform Stability") !== -1, "EN step 4 title");

  // Step status badges
  assert(stepsAr.indexOf("مكتمل") !== -1, "AR step status done");
  assert(stepsAr.indexOf("الحالي") !== -1, "AR step status active");
  assert(stepsEn.indexOf("Done") !== -1, "EN step status done");
  assert(stepsEn.indexOf("Active") !== -1, "EN step status active");
});

// NUVO-BIL-11: Common Pitfalls Bilingual Rendering
runTest("NUVO-BIL-11: All 4 common measurement pitfalls render with icons, titles, and clinical solutions in AR & EN", function () {
  var pitfallsAr = NuvoAirOximeterGuideUI.renderCommonPitfalls({ lang: "ar" });
  var pitfallsEn = NuvoAirOximeterGuideUI.renderCommonPitfalls({ lang: "en" });

  // Check titles
  assert(pitfallsAr.indexOf("أطراف الأصابع الباردة") !== -1, "AR cold fingers");
  assert(pitfallsEn.indexOf("Cold Fingertips") !== -1, "EN cold fingertips");

  assert(pitfallsAr.indexOf("طلاء الأظافر الداكن أو الصناعي") !== -1, "AR nail polish");
  assert(pitfallsEn.indexOf("Dark or Artificial Nails") !== -1, "EN dark nails");

  assert(pitfallsAr.indexOf("حركة اليد أو التحدث أثناء الفحص") !== -1, "AR movement");
  assert(pitfallsEn.indexOf("Movement or Talking") !== -1, "EN movement");

  assert(pitfallsAr.indexOf("إدخال غير كامل للإصبع") !== -1, "AR shallow insertion");
  assert(pitfallsEn.indexOf("Shallow Insertion") !== -1, "EN shallow insertion");
});

// NUVO-BIL-12: Flutter Mobile Localizations Parity
runTest("NUVO-BIL-12: Mobile Flutter localization parity in mobile/lib/core/localization/app_localizations.dart", function () {
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  var dartContent = fs.readFileSync(dartPath, "utf8");

  assert(dartContent.indexOf("nuvoair_oximeter_guide_badge") !== -1, "Must contain nuvoair_oximeter_guide_badge in Dart");
  assert(dartContent.indexOf("nuvoair_oximeter_guide_watermark") !== -1, "Must contain nuvoair_oximeter_guide_watermark in Dart");
  assert(dartContent.indexOf("دليل قياس الأكسجين البصري (NuvoAir™ Oximeter Guide)") !== -1, "Must contain Arabic badge translation");
  assert(dartContent.indexOf("NuvoAir Medical™ Visual Oximeter Guidance") !== -1, "Must contain English badge translation");
});

// NUVO-BIL-13: CSS Bidirectional Rules Verification
runTest("NUVO-BIL-13: CSS bidirectional rules verification in app/styles.css (.nuvoair-rtl, .nuvoair-ltr, .nuvoair-bidi)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert(css.indexOf(".nuvoair-rtl") !== -1, "CSS must define .nuvoair-rtl");
  assert(css.indexOf(".nuvoair-ltr") !== -1, "CSS must define .nuvoair-ltr");
  assert(css.indexOf(".nuvoair-bidi") !== -1, "CSS must define .nuvoair-bidi");
  assert(css.indexOf("unicode-bidi: isolate") !== -1, "CSS must enforce unicode-bidi: isolate");
});

// NUVO-BIL-14: Zero Raw Placeholders or Undefined Leaks
runTest("NUVO-BIL-14: Zero raw template placeholders, untranslated keys, or undefined/NaN in rendered HTML in both languages", function () {
  var htmlAr = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });
  var htmlEn = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "en" });

  [htmlAr, htmlEn].forEach(function (h, idx) {
    var langName = idx === 0 ? "Arabic" : "English";
    assert(h.indexOf("undefined") === -1, langName + " output contains 'undefined'");
    assert(h.indexOf("NaN") === -1, langName + " output contains 'NaN'");
    assert(h.indexOf("null") === -1, langName + " output contains 'null'");
    assert(h.indexOf("{current}") === -1, langName + " output contains raw {current} placeholder");
    assert(h.indexOf("{total}") === -1, langName + " output contains raw {total} placeholder");
  });
});

console.log("-------------------------------------------------------------------------------");
console.log("  NuvoAir Oximeter Guidance Bilingual Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================");

if (passedCount === totalCount) {
  console.log("\n  ALL NUVOAIR OXIMETER GUIDANCE BILINGUAL TESTS PASSED (100%).\n");
  process.exit(0);
} else {
  console.error("\n  SOME TESTS FAILED: " + (totalCount - passedCount) + " failure(s).\n");
  process.exit(1);
}
