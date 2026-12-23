/**
 * Health Vibe AI - Vezeeta™ Mobile 3G/4G Network Speed & Asset Optimizer
 * Test Suite #150: Frontend Implementation & Responsive UI Test Suite
 * 
 * Benchmark: Vezeeta (Egypt Healthcare Mobile Speed Standard for 3G/4G Networks & Sub-2s Load Times)
 * Verification:
 * - Module exports catalogs (OPTIMIZATION_PILLARS, NETWORK_TIERS, QUICK_TRIAGE_ITEMS), renderers, and controllers
 * - Speed Benchmark Meter renders sub-2-second target (< 2.0s), progress track, and target marker in AR & EN
 * - Real-time network telemetry badge renders RTT (ms), Downlink (Mbps), and estimated load time across network tiers
 * - 4 Core Optimization Pillars render with icons, saving badges, and descriptions in AR & EN
 * - Quick Triage Launch Strip renders all 3 lightweight entry points with sub-second latency tags (< 0.6s)
 * - Adaptive Data Saver card renders active/disabled state and toggle button with aria-pressed
 * - Touch target floor size verification: all interactive controls (.vezeeta-touch-target) enforce >= 48x48px
 * - WAI-ARIA accessibility semantics completeness (role='region', role='status', role='progressbar', aria-live='polite')
 * - BiDi isolation (<bdi class='vezeeta-bidi'>) shields metrics (1.4s, 85%, 3G/4G, 120ms) from RTL distortion
 * - Strict Anti-XSS sanitization on headings, titles, and descriptions
 * - Responsive CSS rules in app/styles.css (.vezeeta-optimizer-container, mobile breakpoint <= 640px)
 * - Non-blocking script registration with defer in app/index.html
 * - Client controller action execution (toggleDataSaver, simulateNetworkTier, launchTriage)
 * - Automated Usability & Speed audit achieves 100% compliant rating (auditVezeetaOptimizerUI)
 * 
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var VezeetaOptimizerUI = require("../app/modules/patient/vezeeta-network-optimizer-ui.js");

var passedCount = 0;
var totalCount = 0;

function runTest(testName, fn) {
  totalCount++;
  try {
    fn();
    passedCount++;
    console.log("  ✓ PASS: " + testName);
  } catch (err) {
    console.error("  ✗ FAIL: " + testName);
    console.error("    Error: " + err.message);
    if (err.stack) console.error(err.stack);
  }
}

console.log("===============================================================================");
console.log("  TEST SUITE #150: VEZEETA™ MOBILE 3G/4G SPEED OPTIMIZER — FRONTEND UI");
console.log("===============================================================================\n");

// Read styles.css and index.html once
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
// TEST 1: VEZ-OPT-01
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-01: Module exports all catalogs, renderers, and event controllers", function () {
  assert.ok(VezeetaOptimizerUI, "VezeetaOptimizerUI must be defined");
  assert.ok(Array.isArray(VezeetaOptimizerUI.OPTIMIZATION_PILLARS), "OPTIMIZATION_PILLARS must be array");
  assert.strictEqual(VezeetaOptimizerUI.OPTIMIZATION_PILLARS.length, 4, "Must define 4 optimization pillars");
  assert.ok(VezeetaOptimizerUI.NETWORK_TIERS, "NETWORK_TIERS must be defined");
  assert.ok(Array.isArray(VezeetaOptimizerUI.QUICK_TRIAGE_ITEMS), "QUICK_TRIAGE_ITEMS must be array");
  assert.strictEqual(VezeetaOptimizerUI.QUICK_TRIAGE_ITEMS.length, 3, "Must define 3 quick triage items");

  assert.strictEqual(typeof VezeetaOptimizerUI.renderSpeedBenchmarkMeter, "function");
  assert.strictEqual(typeof VezeetaOptimizerUI.renderNetworkQualityBadge, "function");
  assert.strictEqual(typeof VezeetaOptimizerUI.renderOptimizationPillarsGrid, "function");
  assert.strictEqual(typeof VezeetaOptimizerUI.renderQuickTriageLaunchStrip, "function");
  assert.strictEqual(typeof VezeetaOptimizerUI.renderDataSaverToggle, "function");
  assert.strictEqual(typeof VezeetaOptimizerUI.renderVezeetaOptimizerShowcase, "function");
  assert.strictEqual(typeof VezeetaOptimizerUI.auditVezeetaOptimizerUI, "function");
  assert.strictEqual(typeof VezeetaOptimizerUI.escapeHtml, "function");
  assert.strictEqual(typeof VezeetaOptimizerUI.toggleDataSaver, "function");
  assert.strictEqual(typeof VezeetaOptimizerUI.simulateNetworkTier, "function");
});

// ---------------------------------------------------------------------------
// TEST 2: VEZ-OPT-02
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-02: Speed Benchmark Meter renders sub-2-second target (< 2.0s), progress track, and target marker in AR & EN", function () {
  var meterAr = VezeetaOptimizerUI.renderSpeedBenchmarkMeter({ lang: "ar", loadTimeSec: 1.4 });
  var meterEn = VezeetaOptimizerUI.renderSpeedBenchmarkMeter({ lang: "en", loadTimeSec: 1.4 });

  assert.ok(meterAr.indexOf("vezeeta-benchmark-card") !== -1);
  assert.ok(meterAr.indexOf("vezeeta-meter-track") !== -1);
  assert.ok(meterAr.indexOf("vezeeta-meter-marker-target") !== -1, "Must render target marker line on meter");
  assert.ok(meterAr.indexOf("vezeeta-meter-badge-pass") !== -1, "1.4s must receive passing badge");
  assert.ok(meterAr.indexOf("1.4s") !== -1);
  assert.ok(meterAr.indexOf("أقل من ثانيتين") !== -1);

  assert.ok(meterEn.indexOf("Sub-2.0s Compliant") !== -1);
  assert.ok(meterEn.indexOf("Target: &lt; 2.0s") !== -1 || meterEn.indexOf("Max Target") !== -1);

  // Exceeding 2.0s triggers warn badge
  var warnMeter = VezeetaOptimizerUI.renderSpeedBenchmarkMeter({ lang: "ar", loadTimeSec: 2.6 });
  assert.ok(warnMeter.indexOf("vezeeta-meter-badge-warn") !== -1, "2.6s must display warning badge");
});

// ---------------------------------------------------------------------------
// TEST 3: VEZ-OPT-03
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-03: Real-time network telemetry badge renders RTT (ms), Downlink (Mbps), and estimated load time across network tiers", function () {
  ["4g", "3g", "2g", "offline"].forEach(function (tierKey) {
    var badge = VezeetaOptimizerUI.renderNetworkQualityBadge({ lang: "ar", tier: tierKey });
    assert.ok(badge.indexOf("vezeeta-network-pill") !== -1);
    assert.ok(badge.indexOf("vezeeta-pill-telemetry") !== -1);
    assert.ok(badge.indexOf("vezeeta-pill-dot") !== -1);
  });

  var badge3g = VezeetaOptimizerUI.renderNetworkQualityBadge({ lang: "ar", tier: "3g" });
  assert.ok(badge3g.indexOf("140ms") !== -1, "3G must render 140ms RTT");
  assert.ok(badge3g.indexOf("4.2 Mbps") !== -1, "3G must render 4.2 Mbps downlink");
  assert.ok(badge3g.indexOf("~1.4s") !== -1, "3G must render ~1.4s estimated load");
});

// ---------------------------------------------------------------------------
// TEST 4: VEZ-OPT-04
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-04: 4 Core Optimization Pillars render with icons, saving badges, and descriptions in AR & EN", function () {
  var gridAr = VezeetaOptimizerUI.renderOptimizationPillarsGrid({ lang: "ar" });
  var gridEn = VezeetaOptimizerUI.renderOptimizationPillarsGrid({ lang: "en" });

  var expectedPillars = ["images_webp", "fonts_swap", "bundle_defer", "data_saver"];
  expectedPillars.forEach(function (id) {
    assert.ok(gridAr.indexOf("vezeetaPillar_" + id) !== -1, "AR must render pillar: " + id);
    assert.ok(gridEn.indexOf("vezeetaPillar_" + id) !== -1, "EN must render pillar: " + id);
  });

  assert.ok(gridAr.indexOf("WebP &amp; AVIF") !== -1 || gridAr.indexOf("WebP") !== -1);
  assert.ok(gridAr.indexOf("Font-Display: Swap") !== -1);
  assert.ok(gridAr.indexOf("Deferred Bundles") !== -1 || gridAr.indexOf("الجافاسكريبت") !== -1);
  assert.ok(gridAr.indexOf("Egypt Data Saver") !== -1 || gridAr.indexOf("توفير البيانات") !== -1);
});

// ---------------------------------------------------------------------------
// TEST 5: VEZ-OPT-05
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-05: Quick Triage Launch Strip renders all 3 lightweight entry points with sub-second latency tags (< 0.6s)", function () {
  var stripAr = VezeetaOptimizerUI.renderQuickTriageLaunchStrip({ lang: "ar" });
  var stripEn = VezeetaOptimizerUI.renderQuickTriageLaunchStrip({ lang: "en" });

  var expectedItems = ["symptom_checker", "doctor_directory", "vitals_input"];
  expectedItems.forEach(function (id) {
    assert.ok(stripAr.indexOf("vezeetaTriage_" + id) !== -1, "AR must render triage card: " + id);
    assert.ok(stripEn.indexOf("vezeetaTriage_" + id) !== -1, "EN must render triage card: " + id);
  });

  assert.ok(stripAr.indexOf("0.4s") !== -1, "Must display 0.4s latency tag for symptom checker");
  assert.ok(stripAr.indexOf("0.6s") !== -1, "Must display 0.6s latency tag for doctor directory");
  assert.ok(stripAr.indexOf("0.3s") !== -1, "Must display 0.3s latency tag for vitals input");
  assert.ok(stripAr.indexOf("بدء الفحص السريع ⚡") !== -1);
  assert.ok(stripEn.indexOf("Quick Launch ⚡") !== -1);
});

// ---------------------------------------------------------------------------
// TEST 6: VEZ-OPT-06
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-06: Adaptive Data Saver card renders active/disabled state and toggle button with aria-pressed", function () {
  var activeCard = VezeetaOptimizerUI.renderDataSaverToggle({ lang: "ar", dataSaverEnabled: true });
  var disabledCard = VezeetaOptimizerUI.renderDataSaverToggle({ lang: "ar", dataSaverEnabled: false });

  assert.ok(activeCard.indexOf('class="vezeeta-saver-status active"') !== -1);
  assert.ok(activeCard.indexOf('aria-pressed="true"') !== -1);
  assert.ok(activeCard.indexOf("إلغاء التفعيل") !== -1);

  assert.ok(disabledCard.indexOf('class="vezeeta-saver-status disabled"') !== -1);
  assert.ok(disabledCard.indexOf('aria-pressed="false"') !== -1);
  assert.ok(disabledCard.indexOf("تفعيل توفير البيانات") !== -1);
});

// ---------------------------------------------------------------------------
// TEST 7: VEZ-OPT-07
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-07: Touch target floor size verification: all interactive controls (.vezeeta-touch-target) enforce >= 48x48px", function () {
  var showcase = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "ar" });

  var touchTargetCount = (showcase.match(/vezeeta-touch-target/g) || []).length;
  // 2 lang switchers + 1 data saver toggle + 3 triage action buttons = 6 touch targets
  assert.ok(touchTargetCount >= 6, "Showcase must apply touch target class to all interactive buttons, found: " + touchTargetCount);

  assert.ok(stylesCss.indexOf(".vezeeta-touch-target") !== -1, "CSS must define .vezeeta-touch-target");
  assert.ok(stylesCss.indexOf("min-height: 48px") !== -1, "CSS must enforce min-height: 48px");
  assert.ok(stylesCss.indexOf("min-width: 48px") !== -1, "CSS must enforce min-width: 48px");
  assert.ok(stylesCss.indexOf("touch-action: manipulation") !== -1, "CSS must eliminate tap delay via touch-action: manipulation");
});

// ---------------------------------------------------------------------------
// TEST 8: VEZ-OPT-08
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-08: WAI-ARIA accessibility semantics completeness (role='region', role='status', role='progressbar', aria-live='polite')", function () {
  var showcase = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "ar" });

  assert.ok(showcase.indexOf('role="region"') !== -1, "Container and benchmark must carry role='region'");
  assert.ok(showcase.indexOf('role="status"') !== -1, "Network pill must carry role='status'");
  assert.ok(showcase.indexOf('aria-live="polite"') !== -1, "Live network indicator must have aria-live='polite'");
  assert.ok(showcase.indexOf('role="progressbar"') !== -1, "Speed meter must carry role='progressbar'");
  assert.ok(showcase.indexOf('aria-valuenow="') !== -1, "Progressbar must provide aria-valuenow");
  assert.ok(showcase.indexOf('aria-hidden="true"') !== -1, "Decorative icons must have aria-hidden='true'");
});

// ---------------------------------------------------------------------------
// TEST 9: VEZ-OPT-09
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-09: BiDi isolation (<bdi class='vezeeta-bidi'>) shields metrics (1.4s, 85%, 3G/4G, 120ms) from RTL distortion", function () {
  var showcase = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "ar" });

  assert.ok(showcase.indexOf('<bdi class="vezeeta-bidi">') !== -1, "Must contain <bdi> isolated elements");
  assert.ok(showcase.indexOf('<bdi class="vezeeta-bidi">1.4s</bdi>') !== -1, "Load time must be BiDi isolated");
  assert.ok(showcase.indexOf('<bdi class="vezeeta-bidi">85%</bdi>') !== -1, "Percentage must be BiDi isolated");
  assert.ok(showcase.indexOf('140ms</bdi>') !== -1, "RTT ms must be BiDi isolated");
});

// ---------------------------------------------------------------------------
// TEST 10: VEZ-OPT-10
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-10: Strict Anti-XSS sanitization on headings, titles, and descriptions", function () {
  var rawDangerous = '<script>alert("xss")</script><img src="x" onerror="evil()">&"\'';
  var safe = VezeetaOptimizerUI.escapeHtml(rawDangerous);

  assert.strictEqual(safe.indexOf("<script>"), -1, "Script tag must be escaped");
  assert.strictEqual(safe.indexOf("&amp;"), safe.indexOf("&") !== -1 ? safe.indexOf("&amp;") : -1);
  assert.ok(safe.indexOf("&lt;script&gt;") !== -1);
  assert.ok(safe.indexOf("&quot;") !== -1);
  assert.ok(safe.indexOf("&#039;") !== -1);
});

// ---------------------------------------------------------------------------
// TEST 11: VEZ-OPT-11
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-11: Responsive CSS rules in app/styles.css (.vezeeta-optimizer-container, mobile breakpoint <= 640px)", function () {
  assert.ok(stylesCss.indexOf(".vezeeta-optimizer-container") !== -1);
  assert.ok(stylesCss.indexOf(".vezeeta-benchmark-card") !== -1);
  assert.ok(stylesCss.indexOf(".vezeeta-touch-target:active") !== -1);
  assert.ok(stylesCss.indexOf(".vezeeta-touch-target:focus-visible") !== -1);

  var marker = "VEZEETA™ MOBILE 3G/4G NETWORK OPTIMIZER & FAST LOADING STYLES";
  var idx = stylesCss.indexOf(marker);
  assert.ok(idx !== -1, "HealthVibe CSS section marker must exist");

  var vezeetaCss = stylesCss.substring(idx);
  assert.ok(vezeetaCss.indexOf("@media (max-width: 640px)") !== -1, "Must define mobile responsive rules <= 640px");
  assert.ok(vezeetaCss.indexOf("grid-template-columns: 1fr") !== -1, "Must collapse grids to 1fr on mobile");
});

// ---------------------------------------------------------------------------
// TEST 12: VEZ-OPT-12
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-12: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('<script defer src="./modules/patient/vezeeta-network-optimizer-ui.js') !== -1,
            "Module script must be registered with defer in index.html");
});

// ---------------------------------------------------------------------------
// TEST 13: VEZ-OPT-13
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-13: Client controller actions: toggleDataSaver, simulateNetworkTier, and launchTriage execute cleanly without DOM errors", function () {
  assert.doesNotThrow(function () {
    VezeetaOptimizerUI.toggleDataSaver();
    VezeetaOptimizerUI.simulateNetworkTier("4g");
    VezeetaOptimizerUI.simulateNetworkTier("2g");
    VezeetaOptimizerUI.launchTriage("symptom_checker");
  }, "Controller functions must execute safely without throwing errors in headless environment");
});

// ---------------------------------------------------------------------------
// TEST 14: VEZ-OPT-14
// ---------------------------------------------------------------------------
runTest("VEZ-OPT-14: Automated Usability & Speed audit achieves 100% compliant rating across both Arabic and English (auditVezeetaOptimizerUI)", function () {
  ["ar", "en"].forEach(function (lang) {
    var showcase = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: lang });
    var audit = VezeetaOptimizerUI.auditVezeetaOptimizerUI(showcase);

    assert.strictEqual(audit.isCompliant, true, "Must be compliant in " + lang);
    assert.strictEqual(audit.score, 100, "Audit score must be 100% in " + lang);
    assert.strictEqual(audit.failures.length, 0, "Zero audit failures in " + lang);
    assert.ok(audit.passedChecks.indexOf("TOUCH_TARGET_CLASSES_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("ARIA_ROLES_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("BIDI_ISOLATION_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("ANTI_XSS_SECURE") !== -1);
    assert.ok(audit.passedChecks.indexOf("VEZEETA_BRANDING_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("ALL_PILLARS_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("ALL_TRIAGE_ITEMS_PRESENT") !== -1);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Speed Optimizer UI Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================\n");

if (passedCount === totalCount) {
  console.log("  ALL VEZEETA SPEED OPTIMIZER UI TESTS PASSED (100%).\n");
  process.exit(0);
} else {
  console.error("  SOME TESTS FAILED: " + (totalCount - passedCount) + " failure(s).\n");
  process.exit(1);
}

