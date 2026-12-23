/**
 * Health Vibe AI - Altibbi™ Plain-Language Medical Glossary & Tooltips
 * Test Suite #176: Bilingual Localization & RTL/LTR Alignment Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var AltibbiTooltipsUI = require("../app/modules/patient/altibbi-medical-tooltips-ui.js");
var i18n = require("../app/i18n.js");

var passCount = 0;
var failCount = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log("  ✓ PASS: " + name);
    passCount++;
  } catch (err) {
    console.error("  ✗ FAIL: " + name);
    console.error("    " + err.message);
    failCount++;
  }
}

console.log("===============================================================================");
console.log("  TEST SUITE #176: ALTIBBI™ MEDICAL TOOLTIPS — BILINGUAL & RTL/LTR");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("ALTI-TIP-BIL-01: 100% AR & EN translation key parity under altibbiTooltips.* in app/i18n.js", function () {
  var ar = i18n.translations.ar.altibbiTooltips;
  var en = i18n.translations.en.altibbiTooltips;
  assert.ok(ar && en);
  assert.deepStrictEqual(Object.keys(ar).sort(), Object.keys(en).sort());
  Object.keys(ar).forEach(function (k) {
    assert.ok(ar[k].trim().length > 0 && en[k].trim().length > 0, "Empty key: " + k);
  });
});

runTest("ALTI-TIP-BIL-02: Arabic layout enforces dir='rtl', lang='ar', .altibbi-tip-rtl, Cairo font", function () {
  var html = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: "ar" });
  assert.ok(html.indexOf('dir="rtl"') !== -1);
  assert.ok(html.indexOf('lang="ar"') !== -1);
  assert.ok(html.indexOf("altibbi-tip-rtl") !== -1);
  assert.ok(stylesCss.indexOf('"Cairo"') !== -1);
});

runTest("ALTI-TIP-BIL-03: English layout enforces dir='ltr', lang='en', .altibbi-tip-ltr, Inter font", function () {
  var html = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: "en" });
  assert.ok(html.indexOf('dir="ltr"') !== -1);
  assert.ok(html.indexOf('lang="en"') !== -1);
  assert.ok(html.indexOf("altibbi-tip-ltr") !== -1);
  assert.ok(stylesCss.indexOf('"Inter"') !== -1);
});

runTest("ALTI-TIP-BIL-04: getTranslations returns synced dictionaries from app/i18n.js", function () {
  assert.strictEqual(AltibbiTooltipsUI.getTranslations("ar").closeTooltipBtn, "إغلاق");
  assert.strictEqual(AltibbiTooltipsUI.getTranslations("en").closeTooltipBtn, "Close");
});

runTest("ALTI-TIP-BIL-05: BiDi isolation protects clinical terms (SpO2) and ranges (95% - 100%) in RTL", function () {
  var arHtml = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: "ar" });
  assert.ok(arHtml.indexOf('<bdi class="altibbi-tip-bidi">SpO2</bdi>') !== -1);
  assert.ok(arHtml.indexOf('95% - 100%') !== -1);
  assert.ok(stylesCss.indexOf(".altibbi-tip-bidi") !== -1);
});

runTest("ALTI-TIP-BIL-06: All 8 glossary terms have complete AR & EN explanations", function () {
  AltibbiTooltipsUI.MEDICAL_GLOSSARY.forEach(function (entry) {
    assert.ok(entry.term && entry.plainAr && entry.plainEn && entry.descAr && entry.descEn);
  });
});

runTest("ALTI-TIP-BIL-07: Zero raw placeholders, undefined, NaN, or [object Object] in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: lang });
    assert.strictEqual(html.indexOf("undefined"), -1);
    assert.strictEqual(html.indexOf("NaN"), -1);
    assert.strictEqual(html.indexOf("[object Object]"), -1);
    assert.strictEqual(html.indexOf("{{"), -1);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Medical Tooltips Bilingual Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL ALTIBBI MEDICAL TOOLTIPS BILINGUAL TESTS PASSED (100%).\n");
}
