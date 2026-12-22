/**
 * Health Vibe AI - Auto-Detect Browser Language & Preference Memory
 * Test Suite #183: Usability & Mobile Accessibility (A11y QA) Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var HealthVibeLangUI = require("../app/modules/patient/healthvibe-lang-preference-ui.js");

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
console.log("  TEST SUITE #183: HEALTHVIBE AI™ AUTO-LANGUAGE — USABILITY & A11Y QA");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("HV-LNG-UQA-01: auditHealthVibeLangUI achieves 100% compliance in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: lang });
    var audit = HealthVibeLangUI.auditHealthVibeLangUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

runTest("HV-LNG-UQA-02: Touch targets strictly enforce >= 48px and touch-action: manipulation", function () {
  var idx = stylesCss.indexOf(".hv-lang-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);
});

runTest("HV-LNG-UQA-03: WAI-ARIA semantics on container, detected badge, cards, and remember toggle", function () {
  var html = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: "ar", rememberChoice: true });
  assert.ok(html.indexOf('role="region"') !== -1);
  assert.ok(html.indexOf('role="status"') !== -1);
  assert.ok(html.indexOf('aria-live="polite"') !== -1);
  assert.ok(html.indexOf('role="group"') !== -1);
  assert.ok(html.indexOf('aria-pressed="true"') !== -1);
});

runTest("HV-LNG-UQA-04: Clear labels for non-technical users without leaked tokens", function () {
  var arHtml = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: "ar" });
  var enHtml = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: "en" });
  assert.ok(arHtml.indexOf("تذكر اختيار اللغة") !== -1);
  assert.ok(enHtml.indexOf("Remember my language choice") !== -1);
  [arHtml, enHtml].forEach(function (doc) {
    assert.strictEqual(doc.indexOf("undefined"), -1);
    assert.strictEqual(doc.indexOf("NaN"), -1);
    assert.strictEqual(doc.indexOf("[object Object]"), -1);
  });
});

runTest("HV-LNG-UQA-05: Smartphone viewport CSS stacks cards in 1 column and expands buttons", function () {
  var section = stylesCss.slice(stylesCss.indexOf(".hv-lang-container"));
  assert.ok(section.indexOf("@media (max-width: 640px)") !== -1);
  assert.ok(section.indexOf("grid-template-columns: 1fr;") !== -1);
  assert.ok(section.indexOf("width: 100%;") !== -1);
});

runTest("HV-LNG-UQA-06: High contrast palette and focus-visible outline", function () {
  assert.ok(stylesCss.indexOf("#0b1620") !== -1);
  assert.ok(stylesCss.indexOf("#14b8a6") !== -1);
  assert.ok(stylesCss.indexOf(".hv-lang-touch-target:focus-visible") !== -1);
  assert.ok(stylesCss.indexOf("outline: 3px solid #14b8a6;") !== -1);
});

runTest("HV-LNG-UQA-07: BiDi isolation protects locale codes and native labels in RTL", function () {
  var arHtml = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: "ar", detectedLocale: "ar-EG" });
  assert.ok(arHtml.indexOf('dir="rtl"') !== -1);
  assert.ok(arHtml.indexOf('<bdi class="hv-lang-bidi">ar-EG</bdi>') !== -1);
});

runTest("HV-LNG-UQA-08: 8-scenario matrix (2 Languages x 2 Sources x 2 Remember States)", function () {
  var count = 0;
  ["ar", "en"].forEach(function (lang) {
    ["auto", "manual"].forEach(function (source) {
      [true, false].forEach(function (remember) {
        var html = HealthVibeLangUI.renderHealthVibeLangShowcase({
          lang: lang,
          source: source,
          rememberChoice: remember
        });
        var audit = HealthVibeLangUI.auditHealthVibeLangUI(html);
        assert.strictEqual(audit.isCompliant, true);
        assert.strictEqual(audit.score, 100);
        count++;
      });
    });
  });
  assert.strictEqual(count, 8);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Auto-Language Usability & A11y QA Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL HEALTHVIBE AUTO-LANGUAGE USABILITY & A11Y QA TESTS PASSED (100%).\n");
}
