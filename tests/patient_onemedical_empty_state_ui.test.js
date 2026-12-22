/**
 * Health Vibe AI - One Medical™ Welcome Empty States UX
 * Test Suite #170: Frontend Implementation & Responsive CSS Tests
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
console.log("  TEST SUITE #170: ONE MEDICAL™ EMPTY STATES UX — FRONTEND IMPLEMENTATION");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(__dirname, "../app/index.html"), "utf8");

runTest("OM-EMP-01: Exports catalogs, renderers, controllers, and audit helper", function () {
  assert.ok(OneMedicalEmptyUI);
  assert.strictEqual(OneMedicalEmptyUI.EMPTY_STATE_SCREENS.length, 4);
  assert.strictEqual(OneMedicalEmptyUI.FIRST_VISIT_STEPS.length, 3);
  ["renderScreenSwitcher", "renderEmptyStateCard", "renderOneMedicalEmptyShowcase",
   "setActiveScreen", "triggerPrimaryAction", "dismissWelcome", "restoreWelcome",
   "switchLanguage", "auditOneMedicalEmptyUI", "escapeHtml"].forEach(function (fn) {
    assert.strictEqual(typeof OneMedicalEmptyUI[fn], "function", "Missing export: " + fn);
  });
});

runTest("OM-EMP-02: Renders all 4 empty state switcher tabs with aria-pressed", function () {
  var switcher = OneMedicalEmptyUI.renderScreenSwitcher({ lang: "ar", activeScreen: "reports" });
  ["assessments", "reports", "appointments", "timeline"].forEach(function (id) {
    assert.ok(switcher.indexOf("onemedicalEmptyTab_" + id) !== -1);
  });
  assert.ok(switcher.indexOf('aria-pressed="true"') !== -1);
});

runTest("OM-EMP-03: Empty state card renders friendly guidance, 3 steps, and one-tap CTA", function () {
  var card = OneMedicalEmptyUI.renderEmptyStateCard("assessments", { lang: "ar" });
  assert.ok(card.indexOf("ابدأ أول تقييم تنفسي الآن") !== -1);
  assert.ok(card.indexOf("onemedicalEmptyCta_assessments") !== -1);
  assert.ok(card.indexOf("دقيقتان فقط") !== -1);
});

runTest("OM-EMP-04: Controller handles switching screens, triggering CTA, dismiss and restore", function () {
  OneMedicalEmptyUI.resetControllerState();
  assert.strictEqual(OneMedicalEmptyUI.setActiveScreen("timeline"), "timeline");
  assert.strictEqual(OneMedicalEmptyUI.triggerPrimaryAction("timeline"), "timeline");
  assert.strictEqual(OneMedicalEmptyUI.dismissWelcome(), true);
  assert.strictEqual(OneMedicalEmptyUI.getControllerState().dismissed, true);
  assert.strictEqual(OneMedicalEmptyUI.restoreWelcome(), false);
  assert.strictEqual(OneMedicalEmptyUI.getControllerState().dismissed, false);
});

runTest("OM-EMP-05: Dismissed state renders restore button", function () {
  var html = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "ar", dismissed: true });
  assert.ok(html.indexOf("onemedicalEmptyRestoreBtn") !== -1);
  assert.ok(html.indexOf("إظهار الدليل الترحيبي") !== -1);
});

runTest("OM-EMP-06: Strict Anti-XSS escaping helper", function () {
  var escaped = OneMedicalEmptyUI.escapeHtml('<script>alert("x")</script>');
  assert.strictEqual(escaped.indexOf("<script>"), -1);
  assert.ok(escaped.indexOf("&lt;script&gt;") !== -1);
});

runTest("OM-EMP-07: Responsive CSS rules exist in app/styles.css (.onemedical-empty-*, >=48px, <=640px)", function () {
  var idx = stylesCss.indexOf(".onemedical-empty-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);
  assert.ok(stylesCss.indexOf(".onemedical-empty-cta-btn") !== -1);
  assert.ok(stylesCss.indexOf("@media (max-width: 640px)") !== -1);
});

runTest("OM-EMP-08: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/onemedical-empty-state-ui.js') !== -1);
});

runTest("OM-EMP-09: BiDi isolation protects time badge in RTL", function () {
  var html = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "ar" });
  assert.ok(html.indexOf('<bdi class="onemedical-empty-bidi">') !== -1);
});

runTest("OM-EMP-10: Automated Accessibility & Security audit scores 100% in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: lang });
    var audit = OneMedicalEmptyUI.auditOneMedicalEmptyUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  One Medical Empty States UI Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL ONE MEDICAL EMPTY STATES UI TESTS PASSED (100%).\n");
}
