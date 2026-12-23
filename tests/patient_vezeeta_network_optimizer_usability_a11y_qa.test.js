/**
 * Health Vibe AI - Vezeeta™ Mobile 3G/4G Speed & Network Optimizer
 * Test Suite #153: Usability & Mobile Accessibility (A11y QA) Test Suite
 *
 * Benchmark: Vezeeta (Egypt & MENA Healthcare Mobile Speed & Low-Bandwidth Standard)
 * Purpose: Comprehensive QA validation of smartphone usability, touch target floor sizes (>= 48px),
 *          WAI-ARIA accessibility semantics, non-technical Egyptian patient clarity, BiDi/RTL integrity,
 *          focus/tactile feedback, and 16-scenario matrix across 4 network tiers × 2 languages × 2 Data-Saver states.
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var VezeetaOptimizerUI = require("../app/modules/patient/vezeeta-network-optimizer-ui.js");

var passCount = 0;
var failCount = 0;

function runTest(testName, fn) {
  try {
    fn();
    console.log("  ✓ PASS: " + testName);
    passCount++;
  } catch (err) {
    console.error("  ✗ FAIL: " + testName);
    console.error("    " + err.message);
    if (err.stack) {
      console.error(err.stack.split("\n").slice(0, 3).join("\n"));
    }
    failCount++;
  }
}

console.log("===============================================================================");
console.log("  TEST SUITE #153: VEZEETA™ SPEED OPTIMIZER — USABILITY & A11Y QA");
console.log("===============================================================================\n");

var stylesCss = "";
try {
  stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");
} catch (e) {
  stylesCss = "";
}

var indexHtml = "";
try {
  indexHtml = fs.readFileSync(path.join(__dirname, "../app/index.html"), "utf8");
} catch (e) {
  indexHtml = "";
}

// ---------------------------------------------------------------------------
// TEST 1: VEZ-UQA-01
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-01: Usability & Accessibility audit achieves 100% compliant rating across Arabic and English (auditVezeetaOptimizerUI)", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({
      lang: lang,
      tier: "3g",
      dataSaverEnabled: true
    });
    var audit = VezeetaOptimizerUI.auditVezeetaOptimizerUI(html);

    assert.strictEqual(audit.isCompliant, true, "Showcase must pass 100% compliance in " + lang);
    assert.strictEqual(audit.score, 100, "Audit score must be 100 in " + lang);
    assert.strictEqual(audit.failures.length, 0, "Failures list must be empty in " + lang);
    assert.ok(audit.passedChecks.indexOf("TOUCH_TARGET_CLASSES_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("ARIA_ROLES_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("BIDI_ISOLATION_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("ANTI_XSS_SECURE") !== -1);
    assert.ok(audit.passedChecks.indexOf("VEZEETA_BRANDING_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("ALL_PILLARS_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("ALL_TRIAGE_ITEMS_PRESENT") !== -1);
  });
});

// ---------------------------------------------------------------------------
// TEST 2: VEZ-UQA-02
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-02: Touch target floor size verification (>= 48x48px and touch-action: manipulation)", function () {
  var html = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "ar", tier: "3g", dataSaverEnabled: true });

  assert.ok(html.indexOf('id="vezeetaLangAr"') !== -1 && html.indexOf("vezeeta-touch-target") !== -1,
    "Arabic language button must include .vezeeta-touch-target");
  assert.ok(html.indexOf('id="vezeetaLangEn"') !== -1, "English language button must be rendered");

  var touchBlockIdx = stylesCss.indexOf(".vezeeta-touch-target");
  assert.ok(touchBlockIdx !== -1, ".vezeeta-touch-target must exist in app/styles.css");
  var touchBlock = stylesCss.slice(touchBlockIdx, touchBlockIdx + 260);
  assert.ok(touchBlock.indexOf("min-height: 48px;") !== -1, "min-height must be >= 48px");
  assert.ok(touchBlock.indexOf("min-width: 48px;") !== -1, "min-width must be >= 48px");
  assert.ok(touchBlock.indexOf("touch-action: manipulation;") !== -1, "touch-action: manipulation must be defined");
});

// ---------------------------------------------------------------------------
// TEST 3: VEZ-UQA-03
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-03: WAI-ARIA semantics completeness (role='region', role='status', role='progressbar', aria-live, aria-pressed)", function () {
  var html = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "ar", tier: "3g", dataSaverEnabled: true });

  assert.ok(html.indexOf('role="region"') !== -1, "Must include role='region'");
  assert.ok(html.indexOf('role="status"') !== -1, "Must include role='status'");
  assert.ok(html.indexOf('role="progressbar"') !== -1, "Must include role='progressbar'");
  assert.ok(html.indexOf('aria-live="polite"') !== -1, "Must include aria-live='polite'");
  assert.ok(html.indexOf('aria-pressed="true"') !== -1, "Data saver toggle must expose aria-pressed='true' when active");

  var offHtml = VezeetaOptimizerUI.renderDataSaverToggle({ lang: "en", dataSaverEnabled: false });
  assert.ok(offHtml.indexOf('aria-pressed="false"') !== -1, "Data saver toggle must expose aria-pressed='false' when disabled");
});

// ---------------------------------------------------------------------------
// TEST 4: VEZ-UQA-04
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-04: Non-technical patient usability: clear Arabic & English labels without stack traces or raw placeholders", function () {
  var arHtml = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "ar", tier: "3g", dataSaverEnabled: true });
  var enHtml = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "en", tier: "3g", dataSaverEnabled: true });

  assert.ok(arHtml.indexOf("أقل من ثانيتين") !== -1, "Arabic UI must clearly explain sub-2-second target");
  assert.ok(arHtml.indexOf("وضع توفير البيانات") !== -1, "Arabic UI must clearly explain Data Saver");
  assert.ok(enHtml.indexOf("Sub-2-Second") !== -1 || enHtml.indexOf("2.0s") !== -1, "English UI must clearly explain sub-2s target");
  assert.ok(enHtml.indexOf("Data-Saver") !== -1 || enHtml.indexOf("Data Saver") !== -1, "English UI must clearly explain Data Saver");

  [arHtml, enHtml].forEach(function (doc) {
    assert.strictEqual(doc.indexOf("undefined"), -1, "UI must never leak 'undefined'");
    assert.strictEqual(doc.indexOf("NaN"), -1, "UI must never leak 'NaN'");
    assert.strictEqual(doc.indexOf("[object Object]"), -1, "UI must never leak '[object Object]'");
  });
});

// ---------------------------------------------------------------------------
// TEST 5: VEZ-UQA-05
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-05: Sub-2-second benchmark meter displays accurate load times across 4G, 3G, 2G, and offline tiers", function () {
  var tiers = ["4g", "3g", "2g", "offline"];
  tiers.forEach(function (tier) {
    var tierInfo = VezeetaOptimizerUI.NETWORK_TIERS[tier];
    var meter = VezeetaOptimizerUI.renderSpeedBenchmarkMeter({ lang: "ar", loadTimeSec: tierInfo.estLoadTimeSec });
    assert.ok(meter.indexOf(String(tierInfo.estLoadTimeSec)) !== -1,
      "Benchmark meter must display load time for tier " + tier);
    assert.ok(meter.indexOf('role="progressbar"') !== -1,
      "Benchmark meter must expose progressbar role for tier " + tier);
  });
});

// ---------------------------------------------------------------------------
// TEST 6: VEZ-UQA-06
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-06: Network quality telemetry badge renders RTT, downlink, and Egyptian cellular names", function () {
  var badge3gAr = VezeetaOptimizerUI.renderNetworkQualityBadge({ lang: "ar", tier: "3g" });
  var badge3gEn = VezeetaOptimizerUI.renderNetworkQualityBadge({ lang: "en", tier: "3g" });

  assert.ok(badge3gAr.indexOf("140") !== -1 && badge3gAr.indexOf("4.2") !== -1, "3G badge must display 140ms and 4.2 Mbps");
  assert.ok(badge3gEn.indexOf("Egypt") !== -1 || badge3gEn.indexOf("3G") !== -1, "English 3G badge must identify 3G Egypt cellular");
});

// ---------------------------------------------------------------------------
// TEST 7: VEZ-UQA-07
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-07: Adaptive Data-Saver toggle usability clearly indicates active vs disabled state in AR & EN", function () {
  var arOn = VezeetaOptimizerUI.renderDataSaverToggle({ lang: "ar", dataSaverEnabled: true });
  var arOff = VezeetaOptimizerUI.renderDataSaverToggle({ lang: "ar", dataSaverEnabled: false });
  var enOn = VezeetaOptimizerUI.renderDataSaverToggle({ lang: "en", dataSaverEnabled: true });
  var enOff = VezeetaOptimizerUI.renderDataSaverToggle({ lang: "en", dataSaverEnabled: false });

  assert.ok(arOn.indexOf("مُفعل") !== -1, "Arabic active state must show مُفعل");
  assert.ok(arOff.indexOf("معطل") !== -1, "Arabic disabled state must show معطل");
  assert.ok(enOn.indexOf("Active") !== -1, "English active state must show Active");
  assert.ok(enOff.indexOf("Disabled") !== -1, "English disabled state must show Disabled");
});

// ---------------------------------------------------------------------------
// TEST 8: VEZ-UQA-08
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-08: 4 Core Optimization Pillars render with clear icons, saving badges, and plain explanations", function () {
  var gridAr = VezeetaOptimizerUI.renderOptimizationPillarsGrid({ lang: "ar" });
  var gridEn = VezeetaOptimizerUI.renderOptimizationPillarsGrid({ lang: "en" });

  assert.strictEqual(VezeetaOptimizerUI.OPTIMIZATION_PILLARS.length, 4, "Must define exactly 4 pillars");
  VezeetaOptimizerUI.OPTIMIZATION_PILLARS.forEach(function (pillar) {
    assert.ok(gridAr.indexOf("vezeetaPillar_" + pillar.id) !== -1, "Missing Arabic pillar " + pillar.id);
    assert.ok(gridEn.indexOf("vezeetaPillar_" + pillar.id) !== -1, "Missing English pillar " + pillar.id);
    assert.ok(gridAr.indexOf(pillar.icon) !== -1, "Missing icon for pillar " + pillar.id);
  });
});

// ---------------------------------------------------------------------------
// TEST 9: VEZ-UQA-09
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-09: Quick Triage Launch Strip renders 3 lightweight entry points with sub-second latency badges", function () {
  var stripAr = VezeetaOptimizerUI.renderQuickTriageLaunchStrip({ lang: "ar" });
  var stripEn = VezeetaOptimizerUI.renderQuickTriageLaunchStrip({ lang: "en" });

  assert.strictEqual(VezeetaOptimizerUI.QUICK_TRIAGE_ITEMS.length, 3, "Must define 3 quick triage actions");
  VezeetaOptimizerUI.QUICK_TRIAGE_ITEMS.forEach(function (item) {
    assert.ok(stripAr.indexOf("vezeetaTriage_" + item.id) !== -1, "Missing AR triage item " + item.id);
    assert.ok(stripEn.indexOf("vezeetaTriage_" + item.id) !== -1, "Missing EN triage item " + item.id);
    assert.ok(stripAr.indexOf(item.latencyBadge) !== -1, "Missing latency badge " + item.latencyBadge);
  });
});

// ---------------------------------------------------------------------------
// TEST 10: VEZ-UQA-10
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-10: Smartphone viewport responsiveness rules exist in app/styles.css", function () {
  assert.ok(stylesCss.indexOf(".vezeeta-optimizer-container") !== -1, "Container class must exist in styles.css");
  assert.ok(stylesCss.indexOf("max-width: 640px") !== -1, "Mobile breakpoint <= 640px must exist in styles.css");
});

// ---------------------------------------------------------------------------
// TEST 11: VEZ-UQA-11
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-11: High contrast palette, tactile press feedback (:active), and focus-visible outline", function () {
  assert.ok(stylesCss.indexOf("#081d22") !== -1, "Dark medical slate background #081d22 must exist");
  assert.ok(stylesCss.indexOf(".vezeeta-touch-target:active") !== -1, ":active tactile rule must exist");
  assert.ok(stylesCss.indexOf("transform: scale(0.98);") !== -1, "Press feedback scale(0.98) must exist");
  assert.ok(stylesCss.indexOf(".vezeeta-touch-target:focus-visible") !== -1, ":focus-visible rule must exist");
  assert.ok(stylesCss.indexOf("outline: 3px solid #0070cd;") !== -1, "WCAG focus outline must use 3px solid #0070cd");
  assert.ok(stylesCss.indexOf("outline-offset: 2px;") !== -1, "Focus outline offset must be 2px");
});

// ---------------------------------------------------------------------------
// TEST 12: VEZ-UQA-12
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-12: BiDi isolation (<bdi class='vezeeta-bidi'>) and RTL/LTR typography rules", function () {
  var arHtml = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "ar", tier: "3g", dataSaverEnabled: true });
  var enHtml = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "en", tier: "3g", dataSaverEnabled: true });

  assert.ok(arHtml.indexOf('dir="rtl"') !== -1 && arHtml.indexOf('lang="ar"') !== -1);
  assert.ok(enHtml.indexOf('dir="ltr"') !== -1 && enHtml.indexOf('lang="en"') !== -1);
  assert.ok(arHtml.indexOf('<bdi class="vezeeta-bidi">') !== -1);
  assert.ok(stylesCss.indexOf(".vezeeta-bidi") !== -1);
  assert.ok(stylesCss.indexOf("unicode-bidi: isolate;") !== -1);
  assert.ok(stylesCss.indexOf('"Cairo"') !== -1 && stylesCss.indexOf('"Inter"') !== -1);
});

// ---------------------------------------------------------------------------
// TEST 13: VEZ-UQA-13
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-13: Anti-XSS sanitization & non-blocking defer script registration in app/index.html", function () {
  var payload = '<script>alert("xss")</script>';
  var escaped = VezeetaOptimizerUI.escapeHtml(payload);
  assert.strictEqual(escaped.indexOf("<script>"), -1, "Script tag must be escaped");
  assert.ok(escaped.indexOf("&lt;script&gt;") !== -1, "Must escape opening tag");

  assert.ok(indexHtml.indexOf('defer src="./modules/patient/vezeeta-network-optimizer-ui.js') !== -1,
    "UI script must be loaded with defer in app/index.html");
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/vezeeta-network-optimizer-state-service.js') !== -1,
    "State service script must be loaded with defer in app/index.html");
});

// ---------------------------------------------------------------------------
// TEST 14: VEZ-UQA-14
// ---------------------------------------------------------------------------
runTest("VEZ-UQA-14: Comprehensive 16-scenario simulation matrix (4 Network Tiers x 2 Languages x 2 Data-Saver States)", function () {
  var tiers = ["4g", "3g", "2g", "offline"];
  var langs = ["ar", "en"];
  var dataSaverStates = [true, false];
  var scenarioCount = 0;

  tiers.forEach(function (tier) {
    langs.forEach(function (lang) {
      dataSaverStates.forEach(function (enabled) {
        var html = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({
          lang: lang,
          tier: tier,
          dataSaverEnabled: enabled
        });
        var audit = VezeetaOptimizerUI.auditVezeetaOptimizerUI(html);
        assert.strictEqual(audit.isCompliant, true,
          "Scenario (" + tier + ", " + lang + ", dataSaver=" + enabled + ") must be compliant");
        assert.strictEqual(audit.score, 100,
          "Scenario (" + tier + ", " + lang + ", dataSaver=" + enabled + ") must score 100");
        scenarioCount++;
      });
    });
  });

  assert.strictEqual(scenarioCount, 16, "Matrix must execute all 16 scenarios");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Speed Optimizer Usability & A11y QA Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL VEZEETA SPEED OPTIMIZER USABILITY & A11Y QA TESTS PASSED (100%).\n");
}
