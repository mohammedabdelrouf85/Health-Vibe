/**
 * Health Vibe AI - Altibbi™ Plain-Language Medical Glossary & Tooltips
 * Test Suite #175: Frontend Implementation & Responsive CSS Tests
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
console.log("  TEST SUITE #175: ALTIBBI™ MEDICAL TOOLTIPS — FRONTEND IMPLEMENTATION");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(__dirname, "../app/index.html"), "utf8");

runTest("ALTI-TIP-01: Exports glossary catalog, search helpers, controllers, renderers, and audit", function () {
  assert.ok(AltibbiTooltipsUI);
  assert.strictEqual(AltibbiTooltipsUI.MEDICAL_GLOSSARY.length, 8);
  ["findTerm", "searchGlossary", "openTooltip", "closeTooltip", "toggleTooltip",
   "setSearchQuery", "switchLanguage", "renderTooltipTrigger", "renderGlossaryCard",
   "renderAltibbiTooltipsShowcase", "auditAltibbiTooltipsUI", "escapeHtml"].forEach(function (fn) {
    assert.strictEqual(typeof AltibbiTooltipsUI[fn], "function", "Missing export: " + fn);
  });
});

runTest("ALTI-TIP-02: SpO2 clearly explained as blood oxygen level in AR & EN", function () {
  var spo2 = AltibbiTooltipsUI.findTerm("spo2");
  assert.ok(spo2);
  assert.ok(spo2.plainAr.indexOf("الأكسجين في الدم") !== -1);
  assert.ok(spo2.plainEn.indexOf("Blood Oxygen") !== -1);
});

runTest("ALTI-TIP-03: searchGlossary matches both clinical terms and plain Arabic queries", function () {
  assert.ok(AltibbiTooltipsUI.searchGlossary("spo2").length >= 1);
  assert.ok(AltibbiTooltipsUI.searchGlossary("أكسجين").length >= 1);
  assert.strictEqual(AltibbiTooltipsUI.searchGlossary("zzzz-not-found").length, 0);
});

runTest("ALTI-TIP-04: Tooltip trigger renders accessible >= 48px control with aria-expanded & aria-describedby", function () {
  var trigger = AltibbiTooltipsUI.renderTooltipTrigger("spo2", { lang: "ar", isOpen: true });
  assert.ok(trigger.indexOf("altibbi-tip-touch-target") !== -1);
  assert.ok(trigger.indexOf('aria-expanded="true"') !== -1);
  assert.ok(trigger.indexOf('aria-describedby="altibbiTipPopover"') !== -1);
});

runTest("ALTI-TIP-05: Controller opens, toggles, closes tooltips and filters search query", function () {
  AltibbiTooltipsUI.resetControllerState();
  assert.strictEqual(AltibbiTooltipsUI.openTooltip("hypoxia"), "hypoxia");
  assert.strictEqual(AltibbiTooltipsUI.toggleTooltip("hypoxia"), null);
  assert.strictEqual(AltibbiTooltipsUI.setSearchQuery("SpO2"), "SpO2");
});

runTest("ALTI-TIP-06: Empty search results display friendly empty message", function () {
  var html = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: "ar", searchQuery: "zzzz-none" });
  assert.ok(html.indexOf("لا توجد مصطلحات مطابقة") !== -1);
});

runTest("ALTI-TIP-07: Strict Anti-XSS escaping on search input value", function () {
  var html = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({
    lang: "ar",
    searchQuery: '<script>alert("xss")</script>'
  });
  assert.strictEqual(html.indexOf("<script>"), -1);
  assert.ok(html.indexOf("&lt;script&gt;") !== -1);
});

runTest("ALTI-TIP-08: Responsive CSS rules exist in app/styles.css (.altibbi-tip-*, >=48px, <=640px)", function () {
  var idx = stylesCss.indexOf(".altibbi-tip-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);
  assert.ok(stylesCss.indexOf(".altibbi-tip-popover") !== -1);
  assert.ok(stylesCss.indexOf("@media (max-width: 640px)") !== -1);
});

runTest("ALTI-TIP-09: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/altibbi-medical-tooltips-ui.js') !== -1);
});

runTest("ALTI-TIP-10: Automated Accessibility & Security audit scores 100% in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: lang });
    var audit = AltibbiTooltipsUI.auditAltibbiTooltipsUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Medical Tooltips UI Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL ALTIBBI MEDICAL TOOLTIPS UI TESTS PASSED (100%).\n");
}
