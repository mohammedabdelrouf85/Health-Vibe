/**
 * Health Vibe AI - Altibbi™ Plain-Language Medical Glossary & Tooltips
 * Test Suite #178: Usability & Mobile Accessibility (A11y QA) Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var AltibbiTooltipsUI = require("../app/modules/patient/altibbi-medical-tooltips-ui.js");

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
console.log("  TEST SUITE #178: ALTIBBI™ MEDICAL TOOLTIPS — USABILITY & A11Y QA");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("ALTI-TIP-UQA-01: auditAltibbiTooltipsUI achieves 100% compliance in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: lang });
    var audit = AltibbiTooltipsUI.auditAltibbiTooltipsUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

runTest("ALTI-TIP-UQA-02: Touch targets strictly enforce >= 48px and touch-action: manipulation", function () {
  var idx = stylesCss.indexOf(".altibbi-tip-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);
});

runTest("ALTI-TIP-UQA-03: WAI-ARIA semantics on region, group, triggers, and tooltip popover", function () {
  var html = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: "ar", activeTermId: "spo2" });
  assert.ok(html.indexOf('role="region"') !== -1);
  assert.ok(html.indexOf('role="group"') !== -1);
  assert.ok(html.indexOf('role="tooltip"') !== -1);
  assert.ok(html.indexOf('aria-live="polite"') !== -1);
  assert.ok(html.indexOf('aria-describedby="altibbiTipPopover"') !== -1);
  assert.ok(html.indexOf('aria-expanded="true"') !== -1);
});

runTest("ALTI-TIP-UQA-04: Plain-language clarity for non-technical patients (SpO2 -> blood oxygen level)", function () {
  var arHtml = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: "ar", activeTermId: "spo2" });
  var enHtml = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: "en", activeTermId: "spo2" });
  assert.ok(arHtml.indexOf("نسبة الأكسجين في الدم") !== -1);
  assert.ok(enHtml.indexOf("Blood Oxygen Level") !== -1);
  [arHtml, enHtml].forEach(function (doc) {
    assert.strictEqual(doc.indexOf("undefined"), -1);
    assert.strictEqual(doc.indexOf("NaN"), -1);
    assert.strictEqual(doc.indexOf("[object Object]"), -1);
  });
});

runTest("ALTI-TIP-UQA-05: Smartphone viewport CSS stacks cards in 1 column and expands controls", function () {
  var section = stylesCss.slice(stylesCss.indexOf(".altibbi-tip-container"));
  assert.ok(section.indexOf("@media (max-width: 640px)") !== -1);
  assert.ok(section.indexOf("grid-template-columns: 1fr;") !== -1);
  assert.ok(section.indexOf("width: 100%;") !== -1);
});

runTest("ALTI-TIP-UQA-06: High contrast palette and focus-visible outline", function () {
  assert.ok(stylesCss.indexOf("#071f1b") !== -1);
  assert.ok(stylesCss.indexOf("#10b981") !== -1);
  assert.ok(stylesCss.indexOf(".altibbi-tip-touch-target:focus-visible") !== -1);
  assert.ok(stylesCss.indexOf("outline: 3px solid #10b981;") !== -1);
});

runTest("ALTI-TIP-UQA-07: BiDi isolation protects clinical terms and numeric ranges in RTL", function () {
  var arHtml = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: "ar" });
  assert.ok(arHtml.indexOf('dir="rtl"') !== -1);
  assert.ok(arHtml.indexOf('<bdi class="altibbi-tip-bidi">SpO2</bdi>') !== -1);
});

runTest("ALTI-TIP-UQA-08: 16-scenario matrix (2 Languages x 8 Medical Terms)", function () {
  var count = 0;
  ["ar", "en"].forEach(function (lang) {
    AltibbiTooltipsUI.MEDICAL_GLOSSARY.forEach(function (term) {
      var html = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: lang, activeTermId: term.id });
      var audit = AltibbiTooltipsUI.auditAltibbiTooltipsUI(html);
      assert.strictEqual(audit.isCompliant, true);
      assert.strictEqual(audit.score, 100);
      count++;
    });
  });
  assert.strictEqual(count, 16);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Medical Tooltips Usability & A11y QA Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL ALTIBBI MEDICAL TOOLTIPS USABILITY & A11Y QA TESTS PASSED (100%).\n");
}
