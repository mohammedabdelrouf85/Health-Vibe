/**
 * Health Vibe AI - Kry™ High-Contrast Mode & Accessibility Font Scaling (A+ / A-)
 * Test Suite #186: Bilingual Localization & RTL/LTR Alignment Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var KryFontScalingUI = require("../app/modules/patient/kry-font-scaling-ui.js");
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
console.log("  TEST SUITE #186: KRY™ FONT SCALING — BILINGUAL & RTL/LTR LOCALIZATION");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("KRY-FSC-BIL-01: 100% AR & EN key parity under kryFontScale.* in app/i18n.js", function () {
  var ar = i18n.translations.ar.kryFontScale;
  var en = i18n.translations.en.kryFontScale;
  assert.ok(ar && en);
  assert.deepStrictEqual(Object.keys(ar).sort(), Object.keys(en).sort());
  Object.keys(ar).forEach(function (k) {
    assert.ok(ar[k].trim().length > 0 && en[k].trim().length > 0, "Empty key: " + k);
  });
});

runTest("KRY-FSC-BIL-02: Arabic layout enforces dir='rtl', lang='ar', .kry-scale-rtl, Cairo font", function () {
  var html = KryFontScalingUI.renderKryFontScalingShowcase({ lang: "ar" });
  assert.ok(html.indexOf('dir="rtl"') !== -1);
  assert.ok(html.indexOf('lang="ar"') !== -1);
  assert.ok(html.indexOf("kry-scale-rtl") !== -1);
  assert.ok(stylesCss.indexOf('"Cairo"') !== -1);
});

runTest("KRY-FSC-BIL-03: English layout enforces dir='ltr', lang='en', .kry-scale-ltr, Inter font", function () {
  var html = KryFontScalingUI.renderKryFontScalingShowcase({ lang: "en" });
  assert.ok(html.indexOf('dir="ltr"') !== -1);
  assert.ok(html.indexOf('lang="en"') !== -1);
  assert.ok(html.indexOf("kry-scale-ltr") !== -1);
  assert.ok(stylesCss.indexOf('"Inter"') !== -1);
});

runTest("KRY-FSC-BIL-04: getTranslations returns synced dictionaries from app/i18n.js", function () {
  assert.strictEqual(KryFontScalingUI.getTranslations("ar").resetBtn, "إعادة ضبط");
  assert.strictEqual(KryFontScalingUI.getTranslations("en").resetBtn, "Reset");
});

runTest("KRY-FSC-BIL-05: BiDi isolation protects A+/A- tokens and scale percentages in RTL", function () {
  var arHtml = KryFontScalingUI.renderKryFontScalingShowcase({ lang: "ar", fontScale: 130 });
  assert.ok(arHtml.indexOf('<bdi class="kry-scale-bidi">A+</bdi>') !== -1);
  assert.ok(arHtml.indexOf('<bdi class="kry-scale-bidi">A-</bdi>') !== -1);
  assert.ok(arHtml.indexOf('<bdi class="kry-scale-bidi">130%</bdi>') !== -1);
  assert.ok(stylesCss.indexOf(".kry-scale-bidi") !== -1);
});

runTest("KRY-FSC-BIL-06: Zero raw placeholders, undefined, NaN, or [object Object] in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = KryFontScalingUI.renderKryFontScalingShowcase({ lang: lang });
    assert.strictEqual(html.indexOf("undefined"), -1);
    assert.strictEqual(html.indexOf("NaN"), -1);
    assert.strictEqual(html.indexOf("[object Object]"), -1);
    assert.strictEqual(html.indexOf("{{"), -1);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Font Scaling Bilingual Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL KRY FONT SCALING BILINGUAL TESTS PASSED (100%).\n");
}
