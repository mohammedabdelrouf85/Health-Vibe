/**
 * Health Vibe AI - One Medical™ Welcome Empty States UX
 * Test Suite #173: Usability & Mobile Accessibility (A11y QA) Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var OneMedicalEmptyUI = require("../app/modules/patient/onemedical-empty-state-ui.js");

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
console.log("  TEST SUITE #173: ONE MEDICAL™ EMPTY STATES UX — USABILITY & A11Y QA");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("OM-EMP-UQA-01: auditOneMedicalEmptyUI achieves 100% compliance in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: lang });
    var audit = OneMedicalEmptyUI.auditOneMedicalEmptyUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

runTest("OM-EMP-UQA-02: Touch targets strictly enforce >= 48px and CTA buttons >= 52px", function () {
  var idx = stylesCss.indexOf(".onemedical-empty-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);

  var ctaIdx = stylesCss.indexOf(".onemedical-empty-cta-btn");
  assert.ok(ctaIdx !== -1);
  assert.ok(stylesCss.slice(ctaIdx, ctaIdx + 200).indexOf("min-height: 52px;") !== -1);
});

runTest("OM-EMP-UQA-03: WAI-ARIA semantics on container, switcher, card, and dismissed state", function () {
  var html = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "ar", activeScreen: "assessments" });
  assert.ok(html.indexOf('role="region"') !== -1);
  assert.ok(html.indexOf('role="group"') !== -1);
  assert.ok(html.indexOf('aria-pressed="true"') !== -1);
  assert.ok(html.indexOf('aria-label="') !== -1);

  var dismissed = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "ar", dismissed: true });
  assert.ok(dismissed.indexOf('role="status"') !== -1);
  assert.ok(dismissed.indexOf('aria-live="polite"') !== -1);
});

runTest("OM-EMP-UQA-04: Warm, stress-free guidance for first-time non-technical patients", function () {
  var arHtml = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "ar" });
  var enHtml = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "en" });
  assert.ok(arHtml.indexOf("أهلاً بك") !== -1);
  assert.ok(arHtml.indexOf("ابدأ أول تقييم تنفسي الآن") !== -1);
  assert.ok(enHtml.indexOf("Welcome!") !== -1);
  [arHtml, enHtml].forEach(function (doc) {
    assert.strictEqual(doc.indexOf("undefined"), -1);
    assert.strictEqual(doc.indexOf("NaN"), -1);
    assert.strictEqual(doc.indexOf("[object Object]"), -1);
  });
});

runTest("OM-EMP-UQA-05: Smartphone viewport CSS stacks CTA buttons full-width", function () {
  var section = stylesCss.slice(stylesCss.indexOf(".onemedical-empty-container"));
  assert.ok(section.indexOf("@media (max-width: 640px)") !== -1);
  assert.ok(section.indexOf("flex-direction: column;") !== -1);
  assert.ok(section.indexOf("width: 100%;") !== -1);
});

runTest("OM-EMP-UQA-06: High contrast One Medical palette and focus-visible outline", function () {
  assert.ok(stylesCss.indexOf("#081f1b") !== -1);
  assert.ok(stylesCss.indexOf("#10b981") !== -1);
  assert.ok(stylesCss.indexOf(".onemedical-empty-touch-target:focus-visible") !== -1);
  assert.ok(stylesCss.indexOf("outline: 3px solid #34d399;") !== -1);
});

runTest("OM-EMP-UQA-07: BiDi isolation protects time badges in RTL", function () {
  var arHtml = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "ar" });
  assert.ok(arHtml.indexOf('dir="rtl"') !== -1);
  assert.ok(arHtml.indexOf('<bdi class="onemedical-empty-bidi">') !== -1);
});

runTest("OM-EMP-UQA-08: 16-scenario matrix (2 Languages x 4 Screens x 2 Dismissed States)", function () {
  var count = 0;
  ["ar", "en"].forEach(function (lang) {
    ["assessments", "reports", "appointments", "timeline"].forEach(function (screen) {
      [false, true].forEach(function (dismissed) {
        var html = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({
          lang: lang,
          activeScreen: screen,
          dismissed: dismissed
        });
        assert.ok(html.length > 200);
        assert.strictEqual(html.indexOf("undefined"), -1);
        count++;
      });
    });
  });
  assert.strictEqual(count, 16);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  One Medical Empty States Usability & A11y QA Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL ONE MEDICAL EMPTY STATES USABILITY & A11Y QA TESTS PASSED (100%).\n");
}
