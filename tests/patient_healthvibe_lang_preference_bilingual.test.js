/**
 * Health Vibe AI - Auto-Detect Browser Language & Preference Memory
 * Test Suite #181: Bilingual Localization & RTL/LTR Alignment Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var HealthVibeLangUI = require("../app/modules/patient/healthvibe-lang-preference-ui.js");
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
console.log("  TEST SUITE #181: HEALTHVIBE AI™ AUTO-LANGUAGE — BILINGUAL & RTL/LTR");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("HV-LNG-BIL-01: 100% AR & EN key parity under hvLangPref.* in app/i18n.js", function () {
  var ar = i18n.translations.ar.hvLangPref;
  var en = i18n.translations.en.hvLangPref;
  assert.ok(ar && en);
  assert.deepStrictEqual(Object.keys(ar).sort(), Object.keys(en).sort());
  Object.keys(ar).forEach(function (k) {
    assert.ok(ar[k].trim().length > 0 && en[k].trim().length > 0, "Empty key: " + k);
  });
});

runTest("HV-LNG-BIL-02: Arabic layout enforces dir='rtl', lang='ar', .hv-lang-rtl, Cairo font", function () {
  var html = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: "ar" });
  assert.ok(html.indexOf('dir="rtl"') !== -1);
  assert.ok(html.indexOf('lang="ar"') !== -1);
  assert.ok(html.indexOf("hv-lang-rtl") !== -1);
  assert.ok(stylesCss.indexOf('"Cairo"') !== -1);
});

runTest("HV-LNG-BIL-03: English layout enforces dir='ltr', lang='en', .hv-lang-ltr, Inter font", function () {
  var html = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: "en" });
  assert.ok(html.indexOf('dir="ltr"') !== -1);
  assert.ok(html.indexOf('lang="en"') !== -1);
  assert.ok(html.indexOf("hv-lang-ltr") !== -1);
  assert.ok(stylesCss.indexOf('"Inter"') !== -1);
});

runTest("HV-LNG-BIL-04: getTranslations returns synced dictionaries from app/i18n.js", function () {
  assert.strictEqual(HealthVibeLangUI.getTranslations("ar").sourceAuto, "اكتشاف تلقائي");
  assert.strictEqual(HealthVibeLangUI.getTranslations("en").sourceAuto, "Auto-detected");
});

runTest("HV-LNG-BIL-05: BiDi isolation protects locale codes (ar-EG) and RTL/LTR labels", function () {
  var arHtml = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: "ar", detectedLocale: "ar-EG" });
  assert.ok(arHtml.indexOf('<bdi class="hv-lang-bidi">ar-EG</bdi>') !== -1);
  assert.ok(stylesCss.indexOf(".hv-lang-bidi") !== -1);
});

runTest("HV-LNG-BIL-06: Zero raw placeholders, undefined, NaN, or [object Object] in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: lang });
    assert.strictEqual(html.indexOf("undefined"), -1);
    assert.strictEqual(html.indexOf("NaN"), -1);
    assert.strictEqual(html.indexOf("[object Object]"), -1);
    assert.strictEqual(html.indexOf("{{"), -1);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Auto-Language Bilingual Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL HEALTHVIBE AUTO-LANGUAGE BILINGUAL TESTS PASSED (100%).\n");
}
