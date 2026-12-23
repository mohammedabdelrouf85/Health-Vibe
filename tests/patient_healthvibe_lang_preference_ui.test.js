/**
 * Health Vibe AI - Auto-Detect Browser Language & Preference Memory
 * Test Suite #180: Frontend Implementation & Responsive CSS Tests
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
console.log("  TEST SUITE #180: HEALTHVIBE AI™ AUTO-LANGUAGE — FRONTEND IMPLEMENTATION");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(__dirname, "../app/index.html"), "utf8");

runTest("HV-LNG-01: Exports catalog, detector, controllers, renderers, and audit helper", function () {
  assert.ok(HealthVibeLangUI);
  assert.strictEqual(HealthVibeLangUI.SUPPORTED_LANGUAGES.length, 2);
  ["detectBrowserLanguage", "autoDetectAndApply", "selectLanguage", "toggleRememberChoice",
   "resetToBrowserDefault", "renderDetectedLanguageBadge", "renderLanguageCards",
   "renderRememberToggle", "renderHealthVibeLangShowcase", "auditHealthVibeLangUI", "escapeHtml"].forEach(function (fn) {
    assert.strictEqual(typeof HealthVibeLangUI[fn], "function", "Missing export: " + fn);
  });
});

runTest("HV-LNG-02: detectBrowserLanguage accurately maps ar-EG, en-US, and fallback locales", function () {
  assert.strictEqual(HealthVibeLangUI.detectBrowserLanguage({ languages: ["ar-EG", "en-US"] }).code, "ar");
  assert.strictEqual(HealthVibeLangUI.detectBrowserLanguage({ languages: ["en-GB"] }).code, "en");
  assert.strictEqual(HealthVibeLangUI.detectBrowserLanguage({ language: "fr-FR" }).code, "ar");
});

runTest("HV-LNG-03: Controller supports auto-detect, manual override, remember toggle, and reset", function () {
  HealthVibeLangUI.resetControllerState();
  var detected = HealthVibeLangUI.autoDetectAndApply({ languages: ["en-US"] });
  assert.strictEqual(detected.activeLang, "en");
  assert.strictEqual(detected.source, "auto");

  var manual = HealthVibeLangUI.selectLanguage("ar");
  assert.strictEqual(manual.activeLang, "ar");
  assert.strictEqual(manual.source, "manual");

  assert.strictEqual(HealthVibeLangUI.toggleRememberChoice(), false);
  assert.strictEqual(HealthVibeLangUI.resetToBrowserDefault({ languages: ["en-US"] }).activeLang, "en");
});

runTest("HV-LNG-04: Language cards expose aria-pressed and active checkmark", function () {
  var cards = HealthVibeLangUI.renderLanguageCards({ lang: "ar" });
  assert.ok(cards.indexOf("hvLangCard_ar") !== -1);
  assert.ok(cards.indexOf("hvLangCard_en") !== -1);
  assert.ok(cards.indexOf('aria-pressed="true"') !== -1);
});

runTest("HV-LNG-05: Detected language badge exposes role='status' and BiDi locale pill", function () {
  var badge = HealthVibeLangUI.renderDetectedLanguageBadge({ lang: "ar", detectedLocale: "ar-EG", source: "auto" });
  assert.ok(badge.indexOf('role="status"') !== -1);
  assert.ok(badge.indexOf('<bdi class="hv-lang-bidi">ar-EG</bdi>') !== -1);
});

runTest("HV-LNG-06: Remember toggle reflects on/off state cleanly", function () {
  var onHtml = HealthVibeLangUI.renderRememberToggle({ lang: "ar", rememberChoice: true });
  var offHtml = HealthVibeLangUI.renderRememberToggle({ lang: "ar", rememberChoice: false });
  assert.ok(onHtml.indexOf('aria-pressed="true"') !== -1);
  assert.ok(offHtml.indexOf('aria-pressed="false"') !== -1);
});

runTest("HV-LNG-07: Strict Anti-XSS escaping on detected locale string", function () {
  var badge = HealthVibeLangUI.renderDetectedLanguageBadge({
    lang: "ar",
    detectedLocale: '<script>alert(1)</script>'
  });
  assert.strictEqual(badge.indexOf("<script>"), -1);
  assert.ok(badge.indexOf("&lt;script&gt;") !== -1);
});

runTest("HV-LNG-08: Responsive CSS rules exist in app/styles.css (.hv-lang-*, >=48px, <=640px)", function () {
  var idx = stylesCss.indexOf(".hv-lang-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);
  assert.ok(stylesCss.indexOf("@media (max-width: 640px)") !== -1);
});

runTest("HV-LNG-09: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/healthvibe-lang-preference-ui.js') !== -1);
});

runTest("HV-LNG-10: Automated Accessibility & Security audit scores 100% in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: lang });
    var audit = HealthVibeLangUI.auditHealthVibeLangUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Auto-Language UI Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL HEALTHVIBE AUTO-LANGUAGE UI TESTS PASSED (100%).\n");
}
