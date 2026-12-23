/**
 * Health Vibe AI - K Health™ Egyptian Arabic Voice Input (Speech-to-Text)
 * Test Suite #160: Frontend Implementation & Responsive CSS Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var KHealthVoiceUI = require("../app/modules/patient/khealth-voice-input-ui.js");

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
console.log("  TEST SUITE #160: K HEALTH™ EGYPTIAN VOICE INPUT — FRONTEND IMPLEMENTATION");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(__dirname, "../app/index.html"), "utf8");

runTest("KH-VOI-01: Module exports symptom map, extractor, speech controllers, renderers, and audit helper", function () {
  assert.ok(KHealthVoiceUI);
  assert.strictEqual(KHealthVoiceUI.EGYPTIAN_SYMPTOM_MAP.length, 6);
  ["extractEgyptianSymptoms", "normalizeArabic", "processTranscript", "startListening",
   "stopListening", "toggleListening", "toggleSymptom", "clearTranscript", "switchLanguage",
   "renderVoiceMicButton", "renderTranscriptBox", "renderMatchedSymptomsGrid",
   "renderKHealthVoiceShowcase", "auditKHealthVoiceUI", "escapeHtml"].forEach(function (fnName) {
    assert.strictEqual(typeof KHealthVoiceUI[fnName], "function", "Missing export: " + fnName);
  });
});

runTest("KH-VOI-02: Egyptian Arabic colloquial phrases map accurately to structured symptom options", function () {
  var matched = KHealthVoiceUI.extractEgyptianSymptoms("عندي كحة ناشفة ومش قادر آخد نفسي وصدري بيزيق وحاسس بهمدان");
  assert.ok(matched.indexOf("cough") !== -1, "Must detect cough");
  assert.ok(matched.indexOf("shortness_of_breath") !== -1, "Must detect shortness_of_breath");
  assert.ok(matched.indexOf("wheezing") !== -1, "Must detect wheezing");
  assert.ok(matched.indexOf("fatigue") !== -1, "Must detect fatigue");

  var matched2 = KHealthVoiceUI.extractEgyptianSymptoms("جسمي سخن وعندي نغزة في صدري");
  assert.ok(matched2.indexOf("fever") !== -1, "Must detect fever");
  assert.ok(matched2.indexOf("chest_pain") !== -1, "Must detect chest_pain");
});

runTest("KH-VOI-03: English symptom phrases also map accurately", function () {
  var matched = KHealthVoiceUI.extractEgyptianSymptoms("I have a bad cough, fever, and chest pain");
  assert.ok(matched.indexOf("cough") !== -1);
  assert.ok(matched.indexOf("fever") !== -1);
  assert.ok(matched.indexOf("chest_pain") !== -1);
});

runTest("KH-VOI-04: Voice mic button renders accessible >= 48px touch target and toggles aria-pressed", function () {
  var idle = KHealthVoiceUI.renderVoiceMicButton({ lang: "ar", isListening: false });
  var active = KHealthVoiceUI.renderVoiceMicButton({ lang: "ar", isListening: true });
  assert.ok(idle.indexOf("khealth-voice-touch-target") !== -1);
  assert.ok(idle.indexOf('aria-pressed="false"') !== -1);
  assert.ok(idle.indexOf("اضغط واتكلم") !== -1);
  assert.ok(active.indexOf('aria-pressed="true"') !== -1);
  assert.ok(active.indexOf("is-listening") !== -1);
  assert.ok(active.indexOf("إيقاف التسجيل") !== -1);
});

runTest("KH-VOI-05: Web SpeechRecognition mock handles ar-EG start, onresult transcript extraction, and stop", function () {
  KHealthVoiceUI.resetControllerState();
  var instance = null;
  global.SpeechRecognition = function () {
    instance = this;
    this.lang = "";
    this.start = function () { this._started = true; };
    this.stop = function () { this._stopped = true; };
  };

  var res = KHealthVoiceUI.startListening({ lang: "ar" });
  assert.strictEqual(res.started, true);
  assert.strictEqual(instance.lang, "ar-EG");

  instance.onresult({
    results: [[{ transcript: "عندي كحة وسخونية" }]]
  });
  var state = KHealthVoiceUI.getControllerState();
  assert.ok(state.selectedSymptoms.indexOf("cough") !== -1);
  assert.ok(state.selectedSymptoms.indexOf("fever") !== -1);

  KHealthVoiceUI.stopListening();
  assert.strictEqual(instance._stopped, true);
  delete global.SpeechRecognition;
});

runTest("KH-VOI-06: Graceful fallback when SpeechRecognition is unavailable", function () {
  KHealthVoiceUI.resetControllerState();
  var res = KHealthVoiceUI.startListening({ lang: "ar" });
  assert.strictEqual(res.started, false);
  assert.strictEqual(res.reason, "SPEECH_RECOGNITION_UNSUPPORTED");
  assert.ok(res.state.statusMessage.indexOf("لا يدعم") !== -1);
});

runTest("KH-VOI-07: toggleSymptom and clearTranscript manage selections cleanly", function () {
  KHealthVoiceUI.resetControllerState();
  KHealthVoiceUI.processTranscript("عندي كحة");
  assert.deepStrictEqual(KHealthVoiceUI.getControllerState().selectedSymptoms, ["cough"]);
  KHealthVoiceUI.toggleSymptom("fever");
  assert.ok(KHealthVoiceUI.getControllerState().selectedSymptoms.indexOf("fever") !== -1);
  KHealthVoiceUI.clearTranscript();
  assert.strictEqual(KHealthVoiceUI.getControllerState().transcript, "");
  assert.deepStrictEqual(KHealthVoiceUI.getControllerState().selectedSymptoms, []);
});

runTest("KH-VOI-08: Strict Anti-XSS sanitization on transcript text", function () {
  var box = KHealthVoiceUI.renderTranscriptBox({
    lang: "ar",
    transcript: '<script>alert("xss")</script>'
  });
  assert.strictEqual(box.indexOf("<script>"), -1);
  assert.ok(box.indexOf("&lt;script&gt;") !== -1);
});

runTest("KH-VOI-09: Responsive CSS rules exist in app/styles.css (.khealth-voice-container, >=48px, <=640px)", function () {
  var idx = stylesCss.indexOf(".khealth-voice-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);
  assert.ok(stylesCss.indexOf(".khealth-voice-mic-btn") !== -1);
  assert.ok(stylesCss.indexOf("@keyframes khealthVoicePulse") !== -1);
});

runTest("KH-VOI-10: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/khealth-voice-input-ui.js') !== -1);
});

runTest("KH-VOI-11: BiDi isolation protects dialect badge (ar-EG) and selection counter", function () {
  var html = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: "ar", selectedSymptoms: ["cough", "fever"] });
  assert.ok(html.indexOf('<bdi class="khealth-voice-bidi">') !== -1);
  assert.ok(html.indexOf("ar-EG") !== -1);
  assert.ok(html.indexOf("2/6") !== -1);
});

runTest("KH-VOI-12: Automated Accessibility & Security audit scores 100% in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: lang });
    var audit = KHealthVoiceUI.auditKHealthVoiceUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Voice Input UI Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL K HEALTH VOICE INPUT UI TESTS PASSED (100%).\n");
}
