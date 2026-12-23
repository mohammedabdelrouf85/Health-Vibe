/**
 * Health Vibe AI - K Health™ Egyptian Arabic Voice Input (Speech-to-Text)
 * Test Suite #161: Bilingual Localization & RTL/LTR Alignment Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var KHealthVoiceUI = require("../app/modules/patient/khealth-voice-input-ui.js");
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
console.log("  TEST SUITE #161: K HEALTH™ VOICE INPUT — BILINGUAL & RTL/LTR LOCALIZATION");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("KH-VOI-BIL-01: 100% AR & EN translation key parity under khealthVoice.* in app/i18n.js", function () {
  var ar = i18n.translations.ar.khealthVoice;
  var en = i18n.translations.en.khealthVoice;
  assert.ok(ar && en, "Both ar.khealthVoice and en.khealthVoice must exist in app/i18n.js");

  var arKeys = Object.keys(ar).sort();
  var enKeys = Object.keys(en).sort();
  assert.deepStrictEqual(arKeys, enKeys, "AR and EN keys must match 100%");
  arKeys.forEach(function (k) {
    assert.ok(typeof ar[k] === "string" && ar[k].trim().length > 0, "Empty AR key: " + k);
    assert.ok(typeof en[k] === "string" && en[k].trim().length > 0, "Empty EN key: " + k);
  });
});

runTest("KH-VOI-BIL-02: Arabic layout enforces dir='rtl', lang='ar', .khealth-voice-rtl, and Cairo font", function () {
  var html = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: "ar" });
  assert.ok(html.indexOf('dir="rtl"') !== -1);
  assert.ok(html.indexOf('lang="ar"') !== -1);
  assert.ok(html.indexOf("khealth-voice-rtl") !== -1);
  assert.ok(stylesCss.indexOf(".khealth-voice-rtl") !== -1);
  assert.ok(stylesCss.indexOf('"Cairo"') !== -1);
});

runTest("KH-VOI-BIL-03: English layout enforces dir='ltr', lang='en', .khealth-voice-ltr, and Inter font", function () {
  var html = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: "en" });
  assert.ok(html.indexOf('dir="ltr"') !== -1);
  assert.ok(html.indexOf('lang="en"') !== -1);
  assert.ok(html.indexOf("khealth-voice-ltr") !== -1);
  assert.ok(stylesCss.indexOf(".khealth-voice-ltr") !== -1);
  assert.ok(stylesCss.indexOf('"Inter"') !== -1);
});

runTest("KH-VOI-BIL-04: getTranslations returns synced dictionaries from app/i18n.js", function () {
  assert.strictEqual(KHealthVoiceUI.getTranslations("ar").micStartLabel, "اضغط واتكلم");
  assert.strictEqual(KHealthVoiceUI.getTranslations("en").micStartLabel, "Tap to Speak");
});

runTest("KH-VOI-BIL-05: BiDi isolation protects dialect tag (ar-EG) and selected count ratio", function () {
  var arHtml = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: "ar", selectedSymptoms: ["cough"] });
  assert.ok(arHtml.indexOf('<bdi class="khealth-voice-bidi">') !== -1);
  assert.ok(arHtml.indexOf("ar-EG") !== -1);
  assert.ok(arHtml.indexOf("1/6") !== -1);
  assert.ok(stylesCss.indexOf(".khealth-voice-bidi") !== -1);
});

runTest("KH-VOI-BIL-06: All 6 symptoms provide complete AR and EN labels", function () {
  KHealthVoiceUI.EGYPTIAN_SYMPTOM_MAP.forEach(function (item) {
    assert.ok(item.labelAr && item.labelEn, "Missing bilingual label for " + item.id);
  });
});

runTest("KH-VOI-BIL-07: Zero raw placeholders, undefined, NaN, or [object Object] in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: lang });
    assert.strictEqual(html.indexOf("undefined"), -1);
    assert.strictEqual(html.indexOf("NaN"), -1);
    assert.strictEqual(html.indexOf("[object Object]"), -1);
    assert.strictEqual(html.indexOf("{{"), -1);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Voice Input Bilingual Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL K HEALTH VOICE INPUT BILINGUAL TESTS PASSED (100%).\n");
}
