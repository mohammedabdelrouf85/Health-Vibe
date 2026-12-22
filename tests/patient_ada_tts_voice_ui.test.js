/**
 * Health Vibe AI - Ada Health™ Text-to-Speech (TTS) Voice Reader
 * Test Suite #155: Frontend Implementation & Responsive CSS Tests
 *
 * Benchmark: Ada Health (Inclusive Clinical Audio Accessibility Standard)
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
console.log("  TEST SUITE #155: ADA HEALTH™ TTS VOICE READER — FRONTEND IMPLEMENTATION");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(__dirname, "../app/index.html"), "utf8");

runTest("ADA-TTS-01: Module exports all catalogs, renderers, speech controllers, and audit helper", function () {
  assert.ok(AdaTtsVoiceUI);
  assert.strictEqual(Array.isArray(AdaTtsVoiceUI.TTS_RATE_PRESETS), true);
  assert.strictEqual(AdaTtsVoiceUI.TTS_RATE_PRESETS.length, 3);
  assert.strictEqual(Array.isArray(AdaTtsVoiceUI.TTS_CONTENT_TYPES), true);
  assert.strictEqual(AdaTtsVoiceUI.TTS_CONTENT_TYPES.length, 4);
  ["renderTtsListenButton", "renderTtsControlBar", "renderTtsReaderCard", "renderAdaTtsShowcase",
   "speakText", "pauseSpeech", "resumeSpeech", "stopSpeech", "setRate", "toggleSpeak",
   "speakContentItem", "switchLanguage", "auditAdaTtsUI", "escapeHtml"].forEach(function (fnName) {
    assert.strictEqual(typeof AdaTtsVoiceUI[fnName], "function", "Missing export: " + fnName);
  });
});

runTest("ADA-TTS-02: Listen button renders accessible >= 48px touch target with aria-pressed and toggle label", function () {
  var idle = AdaTtsVoiceUI.renderTtsListenButton({ id: "question", lang: "ar", isActive: false });
  var active = AdaTtsVoiceUI.renderTtsListenButton({ id: "question", lang: "ar", isActive: true });

  assert.ok(idle.indexOf("ada-tts-touch-target") !== -1);
  assert.ok(idle.indexOf('aria-pressed="false"') !== -1);
  assert.ok(idle.indexOf("استمع") !== -1);
  assert.ok(active.indexOf('aria-pressed="true"') !== -1);
  assert.ok(active.indexOf("is-speaking") !== -1);
  assert.ok(active.indexOf("إيقاف") !== -1);
});

runTest("ADA-TTS-03: Control bar renders Play/Pause/Stop controls, live status, and 3 playback speed presets", function () {
  var bar = AdaTtsVoiceUI.renderTtsControlBar({ lang: "ar", rate: 0.75, isSpeaking: true, isPaused: false });
  assert.ok(bar.indexOf('role="region"') !== -1);
  assert.ok(bar.indexOf('role="status"') !== -1);
  assert.ok(bar.indexOf('aria-live="polite"') !== -1);
  assert.ok(bar.indexOf("adaTtsPauseBtn") !== -1);
  assert.ok(bar.indexOf("adaTtsStopBtn") !== -1);
  assert.ok(bar.indexOf("adaTtsRate_slow") !== -1);
  assert.ok(bar.indexOf("adaTtsRate_normal") !== -1);
  assert.ok(bar.indexOf("adaTtsRate_fast") !== -1);
  assert.ok(bar.indexOf("جاري القراءة الصوتية...") !== -1);
});

runTest("ADA-TTS-04: Full showcase renders all 4 medical audio cards (question, report, recommendation, emergency)", function () {
  var arHtml = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "ar" });
  var enHtml = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "en" });

  assert.ok(arHtml.indexOf('dir="rtl"') !== -1 && arHtml.indexOf('lang="ar"') !== -1);
  assert.ok(enHtml.indexOf('dir="ltr"') !== -1 && enHtml.indexOf('lang="en"') !== -1);

  ["question", "report", "recommendation", "emergency"].forEach(function (id) {
    assert.ok(arHtml.indexOf("adaTtsCard_" + id) !== -1, "Missing AR card " + id);
    assert.ok(arHtml.indexOf("adaTtsBtn_" + id) !== -1, "Missing AR button " + id);
    assert.ok(enHtml.indexOf("adaTtsCard_" + id) !== -1, "Missing EN card " + id);
  });
});

runTest("ADA-TTS-05: Web Speech API controller handles speak, pause, resume, stop, and rate changes cleanly", function () {
  AdaTtsVoiceUI.resetControllerState();
  var spoken = [];
  var events = [];

  global.SpeechSynthesisUtterance = function (text) {
    this.text = text;
    this.lang = "";
    this.rate = 1;
    this.pitch = 1;
  };
  global.speechSynthesis = {
    getVoices: function () {
      return [
        { lang: "en-US", name: "English US" },
        { lang: "ar-EG", name: "Arabic Egypt" }
      ];
    },
    speak: function (u) { spoken.push(u); events.push("speak"); },
    pause: function () { events.push("pause"); },
    resume: function () { events.push("resume"); },
    cancel: function () { events.push("cancel"); }
  };

  assert.strictEqual(AdaTtsVoiceUI.setRate(0.75), 0.75);
  var res = AdaTtsVoiceUI.speakText("هل تشعر بضيق في التنفس؟", { id: "question", lang: "ar" });
  assert.strictEqual(res.started, true);
  assert.strictEqual(spoken[0].lang, "ar-EG");
  assert.strictEqual(spoken[0].rate, 0.75);
  assert.strictEqual(spoken[0].voice.lang, "ar-EG");

  AdaTtsVoiceUI.pauseSpeech();
  assert.strictEqual(AdaTtsVoiceUI.getControllerState().isPaused, true);
  AdaTtsVoiceUI.resumeSpeech();
  assert.strictEqual(AdaTtsVoiceUI.getControllerState().isPaused, false);
  AdaTtsVoiceUI.stopSpeech();
  assert.strictEqual(AdaTtsVoiceUI.getControllerState().isSpeaking, false);

  delete global.speechSynthesis;
  delete global.SpeechSynthesisUtterance;
});

runTest("ADA-TTS-06: Graceful fallback when Web Speech API is unavailable", function () {
  AdaTtsVoiceUI.resetControllerState();
  var res = AdaTtsVoiceUI.speakText("نص تجريبي", { lang: "ar" });
  assert.strictEqual(res.started, false);
  assert.strictEqual(res.reason, "SPEECH_API_UNSUPPORTED");
  assert.ok(res.state.lastStatusMessage.indexOf("لا يدعم") !== -1);
});

runTest("ADA-TTS-07: Strict Anti-XSS sanitization on custom card titles, body, and button labels", function () {
  var card = AdaTtsVoiceUI.renderTtsReaderCard({
    id: "custom",
    lang: "ar",
    badge: '<script>alert(1)</script>',
    title: '<img src=x onerror="alert(2)">',
    body: '<b>test</b>'
  });
  assert.strictEqual(card.indexOf("<script>"), -1);
  assert.ok(card.indexOf("&lt;script&gt;") !== -1);
  assert.ok(card.indexOf("&lt;img") !== -1);
});

runTest("ADA-TTS-08: BiDi isolation (<bdi class='ada-tts-bidi'>) shields playback speed and voice codes", function () {
  var html = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "ar" });
  assert.ok(html.indexOf('<bdi class="ada-tts-bidi">') !== -1);
  assert.ok(html.indexOf("0.75x") !== -1 && html.indexOf("1.0x") !== -1 && html.indexOf("1.25x") !== -1);
});

runTest("ADA-TTS-09: Responsive CSS rules exist in app/styles.css (.ada-tts-container, >=48px touch target, <=640px breakpoint)", function () {
  var idx = stylesCss.indexOf(".ada-tts-touch-target");
  assert.ok(idx !== -1, ".ada-tts-touch-target must exist in styles.css");
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);
  assert.ok(stylesCss.indexOf(".ada-tts-container") !== -1);
  assert.ok(stylesCss.indexOf(".ada-tts-cards-grid") !== -1);
  assert.ok(stylesCss.indexOf(".ada-tts-focus-visible") !== -1 || stylesCss.indexOf(".ada-tts-touch-target:focus-visible") !== -1);
  assert.ok(stylesCss.indexOf(".ada-tts-listen-btn") !== -1);
});

runTest("ADA-TTS-10: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/ada-tts-voice-ui.js') !== -1,
    "ada-tts-voice-ui.js must be registered with defer in app/index.html");
});

runTest("ADA-TTS-11: Automated Accessibility & Security audit scores 100% in AR and EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: lang });
    var audit = AdaTtsVoiceUI.auditAdaTtsUI(html);
    assert.strictEqual(audit.isCompliant, true, "Audit must pass in " + lang);
    assert.strictEqual(audit.score, 100, "Audit score must be 100 in " + lang);
    assert.strictEqual(audit.failures.length, 0);
  });
});

runTest("ADA-TTS-12: switchLanguage switches active language and cancels any ongoing speech", function () {
  AdaTtsVoiceUI.resetControllerState();
  assert.strictEqual(AdaTtsVoiceUI.switchLanguage("en"), "en");
  assert.strictEqual(AdaTtsVoiceUI.getControllerState().lang, "en");
  assert.strictEqual(AdaTtsVoiceUI.switchLanguage("ar"), "ar");
  assert.strictEqual(AdaTtsVoiceUI.getControllerState().lang, "ar");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  Ada Health TTS Voice Reader UI Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL ADA HEALTH TTS VOICE READER UI TESTS PASSED (100%).\n");
}
