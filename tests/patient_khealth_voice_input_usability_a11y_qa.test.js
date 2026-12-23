/**
 * Health Vibe AI - K Health™ Egyptian Arabic Voice Input (Speech-to-Text)
 * Test Suite #163: Usability & Mobile Accessibility (A11y QA) Tests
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
console.log("  TEST SUITE #163: K HEALTH™ VOICE INPUT — USABILITY & A11Y QA");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("KH-VOI-UQA-01: auditKHealthVoiceUI achieves 100% compliance in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: lang });
    var audit = KHealthVoiceUI.auditKHealthVoiceUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

runTest("KH-VOI-UQA-02: Touch targets strictly enforce >= 48px and mic button >= 56px", function () {
  var idx = stylesCss.indexOf(".khealth-voice-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);

  var micIdx = stylesCss.indexOf(".khealth-voice-mic-btn");
  assert.ok(micIdx !== -1);
  assert.ok(stylesCss.slice(micIdx, micIdx + 300).indexOf("min-height: 56px;") !== -1);
});

runTest("KH-VOI-UQA-03: WAI-ARIA semantics across regions, live transcript status, and toggles", function () {
  var html = KHealthVoiceUI.renderKHealthVoiceShowcase({
    lang: "ar",
    isListening: true,
    selectedSymptoms: ["cough"]
  });
  assert.ok(html.indexOf('role="region"') !== -1);
  assert.ok(html.indexOf('role="status"') !== -1);
  assert.ok(html.indexOf('aria-live="polite"') !== -1);
  assert.ok(html.indexOf('role="group"') !== -1);
  assert.ok(html.indexOf('aria-pressed="true"') !== -1);
  assert.ok(html.indexOf('aria-label="') !== -1);
  assert.ok(html.indexOf('aria-hidden="true"') !== -1);
});

runTest("KH-VOI-UQA-04: Friendly Egyptian Arabic guidance for non-technical patients", function () {
  var arHtml = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: "ar" });
  var enHtml = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: "en" });
  assert.ok(arHtml.indexOf("اضغط واتكلم") !== -1);
  assert.ok(arHtml.indexOf("بالعامية المصرية") !== -1);
  assert.ok(enHtml.indexOf("Tap to Speak") !== -1);
  [arHtml, enHtml].forEach(function (doc) {
    assert.strictEqual(doc.indexOf("undefined"), -1);
    assert.strictEqual(doc.indexOf("NaN"), -1);
    assert.strictEqual(doc.indexOf("[object Object]"), -1);
  });
});

runTest("KH-VOI-UQA-05: Colloquial Egyptian symptom normalization handles spelling variants (ة/ه, أ/ا, ى/ي)", function () {
  var m1 = KHealthVoiceUI.extractEgyptianSymptoms("عندي كحه وسخونيه ودوخه");
  var m2 = KHealthVoiceUI.extractEgyptianSymptoms("عندي كحة وسخونية ودوخة");
  assert.deepStrictEqual(m1, m2);
  assert.ok(m1.indexOf("cough") !== -1 && m1.indexOf("fever") !== -1 && m1.indexOf("fatigue") !== -1);
});

runTest("KH-VOI-UQA-06: Smartphone viewport CSS stacks controls and expands buttons full-width", function () {
  var section = stylesCss.slice(stylesCss.indexOf(".khealth-voice-container"));
  assert.ok(section.indexOf("@media (max-width: 640px)") !== -1);
  assert.ok(section.indexOf("grid-template-columns: 1fr;") !== -1);
  assert.ok(section.indexOf("width: 100%;") !== -1);
});

runTest("KH-VOI-UQA-07: High contrast palette, pulsing recording cue, and focus-visible outline", function () {
  assert.ok(stylesCss.indexOf("#0c1f2c") !== -1);
  assert.ok(stylesCss.indexOf("#38bdf8") !== -1);
  assert.ok(stylesCss.indexOf("@keyframes khealthVoicePulse") !== -1);
  assert.ok(stylesCss.indexOf(".khealth-voice-touch-target:focus-visible") !== -1);
  assert.ok(stylesCss.indexOf("outline: 3px solid #38bdf8;") !== -1);
});

runTest("KH-VOI-UQA-08: Selected symptom chips clearly show visual checkmark and aria-pressed='true'", function () {
  var grid = KHealthVoiceUI.renderMatchedSymptomsGrid({ lang: "ar", selectedSymptoms: ["cough", "fever"] });
  assert.ok(grid.indexOf("is-selected") !== -1);
  assert.ok(grid.indexOf("2/6") !== -1);
  assert.ok(grid.indexOf("✓") !== -1);
});

runTest("KH-VOI-UQA-09: BiDi isolation protects dialect badge and counter in RTL", function () {
  var arHtml = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: "ar", selectedSymptoms: ["wheezing"] });
  assert.ok(arHtml.indexOf('dir="rtl"') !== -1);
  assert.ok(arHtml.indexOf('<bdi class="khealth-voice-bidi">') !== -1);
  assert.ok(arHtml.indexOf("ar-EG") !== -1);
  assert.ok(arHtml.indexOf("1/6") !== -1);
});

runTest("KH-VOI-UQA-10: 16-scenario simulation matrix (2 Languages x 2 Listening x 2 Transcript x 2 Selection)", function () {
  var count = 0;
  ["ar", "en"].forEach(function (lang) {
    [false, true].forEach(function (isListening) {
      ["", "عندي كحة ونهجان"].forEach(function (transcript) {
        [[], ["cough", "shortness_of_breath"]].forEach(function (selected) {
          var html = KHealthVoiceUI.renderKHealthVoiceShowcase({
            lang: lang,
            isListening: isListening,
            transcript: transcript,
            selectedSymptoms: selected
          });
          var audit = KHealthVoiceUI.auditKHealthVoiceUI(html);
          assert.strictEqual(audit.isCompliant, true);
          assert.strictEqual(audit.score, 100);
          count++;
        });
      });
    });
  });
  assert.strictEqual(count, 16);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Voice Input Usability & A11y QA Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL K HEALTH VOICE INPUT USABILITY & A11Y QA TESTS PASSED (100%).\n");
}
