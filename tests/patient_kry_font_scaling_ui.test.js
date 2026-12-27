/**
 * Health Vibe AI - Kry™ High-Contrast Mode & Accessibility Font Scaling (A+ / A-)
 * Test Suite #185: Frontend Implementation & Responsive CSS Tests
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
console.log("  TEST SUITE #185: KRY™ FONT SCALING & HIGH-CONTRAST — FRONTEND UI");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(__dirname, "../app/index.html"), "utf8");

runTest("KRY-FSC-01: Exports scale levels, controllers, renderers, and audit helper", function () {
  assert.ok(KryFontScalingUI);
  assert.deepStrictEqual(KryFontScalingUI.FONT_SCALE_LEVELS, [90, 100, 115, 130, 150]);
  ["increaseFontScale", "decreaseFontScale", "resetFontScale", "setFontScale",
   "toggleHighContrast", "renderFontScaleControls", "renderHighContrastToggle",
   "renderLivePreviewCard", "renderKryFontScalingShowcase", "auditKryFontScalingUI", "escapeHtml"].forEach(function (fn) {
    assert.strictEqual(typeof KryFontScalingUI[fn], "function", "Missing export: " + fn);
  });
});

runTest("KRY-FSC-02: A+ / A- step cleanly within 90% to 150% bounds", function () {
  KryFontScalingUI.resetControllerState();
  assert.strictEqual(KryFontScalingUI.increaseFontScale(), 115);
  assert.strictEqual(KryFontScalingUI.increaseFontScale(), 130);
  assert.strictEqual(KryFontScalingUI.increaseFontScale(), 150);
  assert.strictEqual(KryFontScalingUI.increaseFontScale(), 150); // capped
  assert.strictEqual(KryFontScalingUI.resetFontScale(), 100);
  assert.strictEqual(KryFontScalingUI.decreaseFontScale(), 90);
  assert.strictEqual(KryFontScalingUI.decreaseFontScale(), 90); // floored
});

runTest("KRY-FSC-03: High-contrast toggle updates state and adds is-high-contrast class", function () {
  KryFontScalingUI.resetControllerState();
  assert.strictEqual(KryFontScalingUI.toggleHighContrast(), true);
  var html = KryFontScalingUI.renderKryFontScalingShowcase({ lang: "ar", highContrast: true });
  assert.ok(html.indexOf("is-high-contrast") !== -1);
  assert.ok(html.indexOf('aria-pressed="true"') !== -1);
});

runTest("KRY-FSC-04: Live preview card applies exact font-size percentage", function () {
  var preview = KryFontScalingUI.renderLivePreviewCard({ lang: "ar", fontScale: 130 });
  assert.ok(preview.indexOf('font-size: 130%;') !== -1);
});

runTest("KRY-FSC-05: Boundary controls expose disabled attribute at 90% and 150%", function () {
  var minHtml = KryFontScalingUI.renderFontScaleControls({ lang: "ar", fontScale: 90 });
  var maxHtml = KryFontScalingUI.renderFontScaleControls({ lang: "ar", fontScale: 150 });
  assert.ok(minHtml.indexOf('id="kryScaleDecBtn" disabled') !== -1);
  assert.ok(maxHtml.indexOf('id="kryScaleIncBtn" disabled') !== -1);
});

runTest("KRY-FSC-06: Strict Anti-XSS escaping helper", function () {
  var escaped = KryFontScalingUI.escapeHtml('<script>alert(1)</script>');
  assert.strictEqual(escaped.indexOf("<script>"), -1);
  assert.ok(escaped.indexOf("&lt;script&gt;") !== -1);
});

runTest("KRY-FSC-07: Responsive CSS & WCAG AAA high-contrast rules exist in app/styles.css", function () {
  var idx = stylesCss.indexOf(".kry-scale-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);
  assert.ok(stylesCss.indexOf(".kry-scale-container.is-high-contrast") !== -1);
  assert.ok(stylesCss.indexOf("#fde047") !== -1);
});

runTest("KRY-FSC-08: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/kry-font-scaling-ui.js') !== -1);
});

runTest("KRY-FSC-09: BiDi isolation protects A+/A- buttons and percentages in RTL", function () {
  var html = KryFontScalingUI.renderKryFontScalingShowcase({ lang: "ar", fontScale: 115 });
  assert.ok(html.indexOf('<bdi class="kry-scale-bidi">115%</bdi>') !== -1);
  assert.ok(html.indexOf('<bdi class="kry-scale-bidi">A+</bdi>') !== -1);
});

runTest("KRY-FSC-10: Automated Accessibility & Security audit scores 100% in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = KryFontScalingUI.renderKryFontScalingShowcase({ lang: lang });
    var audit = KryFontScalingUI.auditKryFontScalingUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Font Scaling UI Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL KRY FONT SCALING UI TESTS PASSED (100%).\n");
}
