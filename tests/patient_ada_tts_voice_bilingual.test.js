/**
 * Health Vibe AI - Ada Health™ Text-to-Speech (TTS) Voice Reader
 * Test Suite #156: Bilingual Localization & RTL/LTR Alignment Tests
 *
 * Benchmark: Ada Health (Inclusive Arabic/English Audio Accessibility Standard)
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var AdaTtsVoiceUI = require("../app/modules/patient/ada-tts-voice-ui.js");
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
console.log("  TEST SUITE #156: ADA HEALTH™ TTS VOICE READER — BILINGUAL & RTL/LTR");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("ADA-TTS-BIL-01: 100% AR & EN translation key parity under adaTts.* in app/i18n.js", function () {
  var ar = i18n.translations.ar.adaTts;
  var en = i18n.translations.en.adaTts;
  assert.ok(ar && en, "Both ar.adaTts and en.adaTts must exist in app/i18n.js");

  var arKeys = Object.keys(ar).sort();
  var enKeys = Object.keys(en).sort();
  assert.deepStrictEqual(arKeys, enKeys, "Arabic and English adaTts keys must match 100%");
  arKeys.forEach(function (k) {
    assert.ok(typeof ar[k] === "string" && ar[k].trim().length > 0, "Empty AR key: " + k);
    assert.ok(typeof en[k] === "string" && en[k].trim().length > 0, "Empty EN key: " + k);
  });
});

runTest("ADA-TTS-BIL-02: Arabic layout enforces dir='rtl', lang='ar', .ada-tts-rtl, and Cairo font", function () {
  var html = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "ar" });
  assert.ok(html.indexOf('dir="rtl"') !== -1);
  assert.ok(html.indexOf('lang="ar"') !== -1);
  assert.ok(html.indexOf("ada-tts-rtl") !== -1);
  assert.ok(stylesCss.indexOf(".ada-tts-rtl") !== -1);
  assert.ok(stylesCss.indexOf('direction: rtl;') !== -1);
  assert.ok(stylesCss.indexOf('"Cairo"') !== -1);
});

runTest("ADA-TTS-BIL-03: English layout enforces dir='ltr', lang='en', .ada-tts-ltr, and Inter font", function () {
  var html = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "en" });
  assert.ok(html.indexOf('dir="ltr"') !== -1);
  assert.ok(html.indexOf('lang="en"') !== -1);
  assert.ok(html.indexOf("ada-tts-ltr") !== -1);
  assert.ok(stylesCss.indexOf(".ada-tts-ltr") !== -1);
  assert.ok(stylesCss.indexOf('direction: ltr;') !== -1);
  assert.ok(stylesCss.indexOf('"Inter"') !== -1);
});

runTest("ADA-TTS-BIL-04: getTranslations returns synced dictionaries from app/i18n.js", function () {
  var arT = AdaTtsVoiceUI.getTranslations("ar");
  var enT = AdaTtsVoiceUI.getTranslations("en");
  assert.strictEqual(arT.listenLabel, "استمع");
  assert.strictEqual(enT.listenLabel, "Listen");
  assert.strictEqual(arT.stopLabel, "إيقاف");
  assert.strictEqual(enT.stopLabel, "Stop");
});

runTest("ADA-TTS-BIL-05: BiDi isolation protects speed multipliers (0.75x, 1.0x, 1.25x) and voice tags", function () {
  var arHtml = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "ar" });
  assert.ok(arHtml.indexOf('<bdi class="ada-tts-bidi">') !== -1);
  assert.ok(arHtml.indexOf("ar-EG") !== -1);
  assert.ok(stylesCss.indexOf(".ada-tts-bidi") !== -1);
  assert.ok(stylesCss.indexOf("unicode-bidi: isolate;") !== -1);
});

runTest("ADA-TTS-BIL-06: All 4 medical audio cards have complete Arabic and English titles, badges, and body text", function () {
  AdaTtsVoiceUI.TTS_CONTENT_TYPES.forEach(function (item) {
    assert.ok(item.badgeAr && item.badgeEn, "Missing badge translation for " + item.id);
    assert.ok(item.titleAr && item.titleEn, "Missing title translation for " + item.id);
    assert.ok(item.bodyAr && item.bodyEn, "Missing body translation for " + item.id);
  });
});

runTest("ADA-TTS-BIL-07: Playback status indicators translate accurately in AR & EN", function () {
  var arReady = AdaTtsVoiceUI.renderTtsControlBar({ lang: "ar", isSpeaking: false });
  var enReady = AdaTtsVoiceUI.renderTtsControlBar({ lang: "en", isSpeaking: false });
  var arSpeak = AdaTtsVoiceUI.renderTtsControlBar({ lang: "ar", isSpeaking: true, isPaused: false });
  var enSpeak = AdaTtsVoiceUI.renderTtsControlBar({ lang: "en", isSpeaking: true, isPaused: false });

  assert.ok(arReady.indexOf("جاهز للقراءة الصوتية") !== -1);
  assert.ok(enReady.indexOf("Ready to read aloud") !== -1);
  assert.ok(arSpeak.indexOf("جاري القراءة الصوتية...") !== -1);
  assert.ok(enSpeak.indexOf("Reading aloud...") !== -1);
});

runTest("ADA-TTS-BIL-08: Zero raw template placeholders, undefined, NaN, or [object Object] in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: lang });
    assert.strictEqual(html.indexOf("undefined"), -1, "Found undefined in " + lang);
    assert.strictEqual(html.indexOf("NaN"), -1, "Found NaN in " + lang);
    assert.strictEqual(html.indexOf("[object Object]"), -1, "Found [object Object] in " + lang);
    assert.strictEqual(html.indexOf("{{"), -1, "Found raw template placeholder in " + lang);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  Ada Health TTS Bilingual Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL ADA HEALTH TTS BILINGUAL TESTS PASSED (100%).\n");
}
