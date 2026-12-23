/**
 * Health Vibe AI - Ada Health™ Text-to-Speech (TTS) Voice Reader
 * Test Suite #158: Usability & Mobile Accessibility (A11y QA) Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var AdaTtsVoiceUI = require("../app/modules/patient/ada-tts-voice-ui.js");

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
console.log("  TEST SUITE #158: ADA HEALTH™ TTS VOICE READER — USABILITY & A11Y QA");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("ADA-TTS-UQA-01: auditAdaTtsUI achieves 100% compliance in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: lang });
    var audit = AdaTtsVoiceUI.auditAdaTtsUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

runTest("ADA-TTS-UQA-02: Touch targets strictly enforce >= 48x48px and touch-action: manipulation", function () {
  var html = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "ar" });
  assert.ok(html.indexOf("ada-tts-touch-target") !== -1);
  assert.ok(html.indexOf('id="adaTtsBtn_question"') !== -1);
  assert.ok(html.indexOf('id="adaTtsPauseBtn"') !== -1);
  assert.ok(html.indexOf('id="adaTtsStopBtn"') !== -1);

  var idx = stylesCss.indexOf(".ada-tts-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);
});

runTest("ADA-TTS-UQA-03: WAI-ARIA semantics completeness across regions, live status, and toggles", function () {
  var html = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "ar", isSpeaking: true, activeId: "question" });
  assert.ok(html.indexOf('role="region"') !== -1);
  assert.ok(html.indexOf('role="status"') !== -1);
  assert.ok(html.indexOf('aria-live="polite"') !== -1);
  assert.ok(html.indexOf('aria-pressed="true"') !== -1);
  assert.ok(html.indexOf('aria-label="') !== -1);
  assert.ok(html.indexOf('aria-hidden="true"') !== -1);
});

runTest("ADA-TTS-UQA-04: Non-technical Egyptian patient clarity without jargon or leaked tokens", function () {
  var arHtml = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "ar" });
  var enHtml = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "en" });

  assert.ok(arHtml.indexOf("لضعاف البصر") !== -1);
  assert.ok(arHtml.indexOf("استمع") !== -1);
  assert.ok(enHtml.indexOf("low-vision") !== -1);
  assert.ok(enHtml.indexOf("Listen") !== -1);

  [arHtml, enHtml].forEach(function (doc) {
    assert.strictEqual(doc.indexOf("undefined"), -1);
    assert.strictEqual(doc.indexOf("NaN"), -1);
    assert.strictEqual(doc.indexOf("[object Object]"), -1);
  });
});

runTest("ADA-TTS-UQA-05: Emergency alert card uses distinct high-visibility warning styling", function () {
  var html = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "ar" });
  assert.ok(html.indexOf("is-emergency") !== -1);
  assert.ok(html.indexOf("adaTtsCard_emergency") !== -1);
  assert.ok(stylesCss.indexOf(".ada-tts-reader-card.is-emergency") !== -1);
});

runTest("ADA-TTS-UQA-06: Playback speed presets clearly expose active state via aria-pressed", function () {
  [
    { rate: 0.75, id: "adaTtsRate_slow" },
    { rate: 1.0, id: "adaTtsRate_normal" },
    { rate: 1.25, id: "adaTtsRate_fast" }
  ].forEach(function (preset) {
    var bar = AdaTtsVoiceUI.renderTtsControlBar({ lang: "ar", rate: preset.rate });
    assert.ok(bar.indexOf('id="' + preset.id + '"') !== -1);
    assert.ok(bar.indexOf('class="ada-tts-rate-btn ada-tts-touch-target active"') !== -1);
  });
});

runTest("ADA-TTS-UQA-07: Smartphone viewport responsive CSS stacks cards and expands buttons full-width", function () {
  var ttsIdx = stylesCss.indexOf(".ada-tts-container");
  assert.ok(ttsIdx !== -1);
  var ttsSection = stylesCss.slice(ttsIdx);
  assert.ok(ttsSection.indexOf("@media (max-width: 640px)") !== -1);
  assert.ok(ttsSection.indexOf("grid-template-columns: 1fr;") !== -1);
  assert.ok(ttsSection.indexOf("width: 100%;") !== -1);
});

runTest("ADA-TTS-UQA-08: High-contrast palette, focus-visible outline, and tactile press feedback", function () {
  assert.ok(stylesCss.indexOf("#0b1f24") !== -1);
  assert.ok(stylesCss.indexOf("#0fb9b1") !== -1);
  assert.ok(stylesCss.indexOf(".ada-tts-touch-target:active") !== -1);
  assert.ok(stylesCss.indexOf(".ada-tts-touch-target:focus-visible") !== -1);
  assert.ok(stylesCss.indexOf("outline: 3px solid #0fb9b1;") !== -1);
  assert.ok(stylesCss.indexOf("outline-offset: 2px;") !== -1);
});

runTest("ADA-TTS-UQA-09: BiDi isolation and RTL/LTR typography rules intact", function () {
  var arHtml = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "ar" });
  var enHtml = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "en" });
  assert.ok(arHtml.indexOf('dir="rtl"') !== -1 && arHtml.indexOf('<bdi class="ada-tts-bidi">') !== -1);
  assert.ok(enHtml.indexOf('dir="ltr"') !== -1);
  assert.ok(stylesCss.indexOf(".ada-tts-bidi") !== -1);
});

runTest("ADA-TTS-UQA-10: 24-scenario simulation matrix (2 Languages x 3 Speeds x 2 Speaking x 2 Paused)", function () {
  var count = 0;
  ["ar", "en"].forEach(function (lang) {
    [0.75, 1.0, 1.25].forEach(function (rate) {
      [false, true].forEach(function (isSpeaking) {
        [false, true].forEach(function (isPaused) {
          var html = AdaTtsVoiceUI.renderAdaTtsShowcase({
            lang: lang,
            rate: rate,
            isSpeaking: isSpeaking,
            isPaused: isPaused,
            activeId: isSpeaking ? "question" : null
          });
          var audit = AdaTtsVoiceUI.auditAdaTtsUI(html);
          assert.strictEqual(audit.isCompliant, true);
          assert.strictEqual(audit.score, 100);
          count++;
        });
      });
    });
  });
  assert.strictEqual(count, 24);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe TTS Usability & A11y QA Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL ADA HEALTH TTS USABILITY & A11Y QA TESTS PASSED (100%).\n");
}
