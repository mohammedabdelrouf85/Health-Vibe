/**
 * Health Vibe AI - Kry™ High-Contrast Mode & Accessibility Font Scaling (A+ / A-)
 * Test Suite #188: Usability & Mobile Accessibility (A11y QA) Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var KryFontScalingUI = require("../app/modules/patient/kry-font-scaling-ui.js");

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
console.log("  TEST SUITE #188: KRY™ FONT SCALING — USABILITY & A11Y QA");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("KRY-FSC-UQA-01: auditKryFontScalingUI achieves 100% compliance in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = KryFontScalingUI.renderKryFontScalingShowcase({ lang: lang });
    var audit = KryFontScalingUI.auditKryFontScalingUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

runTest("KRY-FSC-UQA-02: Touch targets strictly enforce >= 48px and touch-action: manipulation", function () {
  var idx = stylesCss.indexOf(".kry-scale-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);
});

runTest("KRY-FSC-UQA-03: WAI-ARIA semantics across controls, status readout, and contrast toggle", function () {
  var html = KryFontScalingUI.renderKryFontScalingShowcase({ lang: "ar", highContrast: true });
  assert.ok(html.indexOf('role="region"') !== -1);
  assert.ok(html.indexOf('role="group"') !== -1);
  assert.ok(html.indexOf('role="status"') !== -1);
  assert.ok(html.indexOf('aria-live="polite"') !== -1);
  assert.ok(html.indexOf('aria-pressed="true"') !== -1);
  assert.ok(html.indexOf('aria-label="') !== -1);
});

runTest("KRY-FSC-UQA-04: Friendly senior-focused labels without leaked tokens", function () {
  var arHtml = KryFontScalingUI.renderKryFontScalingShowcase({ lang: "ar" });
  var enHtml = KryFontScalingUI.renderKryFontScalingShowcase({ lang: "en" });
  assert.ok(arHtml.indexOf("حجم الخط") !== -1 || arHtml.indexOf("تكبير الخط") !== -1);
  assert.ok(enHtml.indexOf("High-Contrast") !== -1);
  [arHtml, enHtml].forEach(function (doc) {
    assert.strictEqual(doc.indexOf("undefined"), -1);
    assert.strictEqual(doc.indexOf("NaN"), -1);
    assert.strictEqual(doc.indexOf("[object Object]"), -1);
  });
});

runTest("KRY-FSC-UQA-05: Smartphone viewport CSS stacks controls and expands buttons full-width", function () {
  var section = stylesCss.slice(stylesCss.indexOf(".kry-scale-container"));
  assert.ok(section.indexOf("@media (max-width: 640px)") !== -1);
  assert.ok(section.indexOf("flex-direction: column;") !== -1);
  assert.ok(section.indexOf("width: 100%;") !== -1);
});

runTest("KRY-FSC-UQA-06: WCAG AAA High-Contrast mode (#000000 / #ffffff / #fde047) & focus outline", function () {
  assert.ok(stylesCss.indexOf("#000000") !== -1);
  assert.ok(stylesCss.indexOf("#fde047") !== -1);
  assert.ok(stylesCss.indexOf(".kry-scale-touch-target:focus-visible") !== -1);
  assert.ok(stylesCss.indexOf("outline: 3px solid #fde047;") !== -1);
});

runTest("KRY-FSC-UQA-07: BiDi isolation protects A+/A- buttons and percentages in RTL", function () {
  var arHtml = KryFontScalingUI.renderKryFontScalingShowcase({ lang: "ar", fontScale: 150 });
  assert.ok(arHtml.indexOf('dir="rtl"') !== -1);
  assert.ok(arHtml.indexOf('<bdi class="kry-scale-bidi">150%</bdi>') !== -1);
});

runTest("KRY-FSC-UQA-08: 20-scenario matrix (2 Languages x 5 Font Scales x 2 Contrast Modes)", function () {
  var count = 0;
  ["ar", "en"].forEach(function (lang) {
    KryFontScalingUI.FONT_SCALE_LEVELS.forEach(function (scale) {
      [false, true].forEach(function (contrast) {
        var html = KryFontScalingUI.renderKryFontScalingShowcase({
          lang: lang,
          fontScale: scale,
          highContrast: contrast
        });
        var audit = KryFontScalingUI.auditKryFontScalingUI(html);
        assert.strictEqual(audit.isCompliant, true);
        assert.strictEqual(audit.score, 100);
        count++;
      });
    });
  });
  assert.strictEqual(count, 20);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Font Scaling Usability & A11y QA Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL KRY FONT SCALING USABILITY & A11Y QA TESTS PASSED (100%).\n");
}
