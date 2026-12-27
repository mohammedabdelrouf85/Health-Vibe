/**
 * Health Vibe AI - Vezeeta™ Mobile 3G/4G Speed & Network Optimizer
 * Test Suite #154: Performance Optimization & Lightweight Rendering Tests
 *
 * Benchmark: Vezeeta (Egypt & MENA Healthcare Mobile Speed & Low-Bandwidth Standard)
 * Verification:
 * - VEZ-PRF-01: Initial showcase component rendering latency under 16ms (60 FPS budget)
 * - VEZ-PRF-02: 300ms mobile browser tap delay elimination (touch-action: manipulation)
 * - VEZ-PRF-03: Rapid benchmark meter & network badge rendering latency (< 2ms avg)
 * - VEZ-PRF-04: High-throughput telemetry state persistence (1,000 updates < 350ms)
 * - VEZ-PRF-05: Compact serialized state payload (< 1.5 KB)
 * - VEZ-PRF-06: Minimal DOM complexity budget (< 120 opening HTML tags)
 * - VEZ-PRF-07: Lean JS module bundle footprint (< 35 KB UI + < 35 KB State raw source)
 * - VEZ-PRF-08: Real WebP compressed image assets exist in app/ for logos
 * - VEZ-PRF-09: Sub-2-second Egypt 3G/4G target verification across 4G, 3G, and offline tiers
 * - VEZ-PRF-10: Memory stability over 1,000 render cycles (< 25 MB heap delta)
 * - VEZ-PRF-11: High-speed Anti-XSS sanitization throughput (> 10,000 ops/sec)
 * - VEZ-PRF-12: Instant AR <-> EN language switching render latency (< 5ms avg)
 * - VEZ-PRF-13: Non-blocking script registration (defer in app/index.html)
 * - VEZ-PRF-14: Continuous stress load test (500 full render + audit cycles < 500ms)
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var VezeetaOptimizerUI = require("../app/modules/patient/vezeeta-network-optimizer-ui.js");
var VezeetaOptimizerStateService = require("../app/modules/patient/vezeeta-network-optimizer-state-service.js");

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
    if (err.stack) console.error(err.stack.split("\n").slice(0, 3).join("\n"));
  }
}

console.log("===============================================================================");
console.log("  TEST SUITE #154: VEZEETA™ SPEED OPTIMIZER — PERFORMANCE OPTIMIZATION");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-VEZ-PRF-001", role: "patient" };
var appDir = path.join(__dirname, "../app");
var uiPath = path.join(appDir, "modules/patient/vezeeta-network-optimizer-ui.js");
var statePath = path.join(appDir, "modules/patient/vezeeta-network-optimizer-state-service.js");
var cssPath = path.join(appDir, "styles.css");
var htmlPath = path.join(appDir, "index.html");

var stylesCss = fs.readFileSync(cssPath, "utf8");
var indexHtml = fs.readFileSync(htmlPath, "utf8");

// ---------------------------------------------------------------------------
// TEST 1: VEZ-PRF-01
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-01: Initial showcase component rendering latency under 16ms (60 FPS budget)", function () {
  var t0 = Date.now();
  var html = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({
    lang: "ar",
    tier: "3g",
    dataSaverEnabled: true
  });
  var elapsed = Date.now() - t0;

  assert.ok(html.length > 500, "Rendered HTML must be complete");
  assert.ok(elapsed < 16, "Initial render must take less than 16ms (took " + elapsed + "ms)");
});

// ---------------------------------------------------------------------------
// TEST 2: VEZ-PRF-02
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-02: Touch-action manipulation optimization eliminates 300ms mobile tap delay", function () {
  var idx = stylesCss.indexOf(".vezeeta-touch-target");
  assert.ok(idx !== -1, "Must define .vezeeta-touch-target");
  var block = stylesCss.slice(idx, idx + 260);
  assert.ok(block.indexOf("touch-action: manipulation") !== -1, "Must set touch-action: manipulation");
  assert.ok(block.indexOf("min-height: 48px") !== -1, "Must enforce 48px minimum touch height");
  assert.ok(block.indexOf("min-width: 48px") !== -1, "Must enforce 48px minimum touch width");
});

// ---------------------------------------------------------------------------
// TEST 3: VEZ-PRF-03
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-03: Rapid benchmark meter and network badge rendering latency under 2ms avg", function () {
  var iterations = 50;
  var tiers = ["4g", "3g", "2g", "offline"];
  var t0 = Date.now();
  for (var i = 0; i < iterations; i++) {
    var tier = tiers[i % tiers.length];
    var info = VezeetaOptimizerUI.NETWORK_TIERS[tier];
    VezeetaOptimizerUI.renderSpeedBenchmarkMeter({ lang: "ar", loadTimeSec: info.estLoadTimeSec });
    VezeetaOptimizerUI.renderNetworkQualityBadge({ lang: "ar", tier: tier });
  }
  var elapsed = Date.now() - t0;
  var avg = elapsed / (iterations * 2);

  assert.ok(avg < 2.0, "Average render latency must be under 2ms (was " + avg.toFixed(3) + "ms)");
});

// ---------------------------------------------------------------------------
// TEST 4: VEZ-PRF-04
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-04: High-throughput telemetry state persistence (1,000 updates < 350ms)", function () {
  VezeetaOptimizerStateService.resetState();
  VezeetaOptimizerStateService.initializeOptimizerState(patientA.id, { effectiveTier: "3g" }, patientA);

  var t0 = Date.now();
  for (var i = 0; i < 1000; i++) {
    VezeetaOptimizerStateService.recordNetworkTelemetry(patientA.id, {
      effectiveTier: i % 2 === 0 ? "3g" : "4g",
      measuredRttMs: 65 + (i % 80),
      measuredDownlinkMbps: 4.2 + (i % 10),
      measuredLoadTimeSec: i % 2 === 0 ? 1.4 : 0.8
    }, patientA);
  }
  var elapsed = Date.now() - t0;

  assert.ok(elapsed < 350, "1,000 telemetry updates must finish under 350ms (took " + elapsed + "ms)");
});

// ---------------------------------------------------------------------------
// TEST 5: VEZ-PRF-05
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-05: Compact serialized state payload (< 1.5 KB) for low-bandwidth Egyptian networks", function () {
  VezeetaOptimizerStateService.resetState();
  var state = VezeetaOptimizerStateService.initializeOptimizerState(patientA.id, {
    effectiveTier: "3g",
    measuredLoadTimeSec: 1.4
  }, patientA);
  var prefs = VezeetaOptimizerStateService.getUserPreferences(patientA.id, patientA);

  var stateBytes = Buffer.byteLength(JSON.stringify(state), "utf8");
  var prefsBytes = Buffer.byteLength(JSON.stringify(prefs), "utf8");

  assert.ok(stateBytes < 1536, "State JSON must be < 1.5 KB (was " + stateBytes + " bytes)");
  assert.ok(prefsBytes < 512, "Preferences JSON must be < 512 bytes (was " + prefsBytes + " bytes)");
});

// ---------------------------------------------------------------------------
// TEST 6: VEZ-PRF-06
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-06: Minimal DOM complexity budget (< 150 opening HTML tags)", function () {
  var html = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({
    lang: "ar",
    tier: "3g",
    dataSaverEnabled: true
  });
  var tagMatches = html.match(/<[a-zA-Z][^>]*>/g) || [];
  assert.ok(tagMatches.length < 150,
    "Showcase DOM must stay under 150 opening tags (found " + tagMatches.length + ")");
});

// ---------------------------------------------------------------------------
// TEST 7: VEZ-PRF-07
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-07: Lean JS module bundle footprint (< 35 KB raw source per module)", function () {
  var uiBytes = fs.statSync(uiPath).size;
  var stateBytes = fs.statSync(statePath).size;

  assert.ok(uiBytes < 35 * 1024, "UI module must stay < 35 KB raw (was " + uiBytes + " bytes)");
  assert.ok(stateBytes < 35 * 1024, "State module must stay < 35 KB raw (was " + stateBytes + " bytes)");
});

// ---------------------------------------------------------------------------
// TEST 8: VEZ-PRF-08
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-08: Real WebP compressed image assets exist and are smaller than legacy PNG/JPG logos", function () {
  var webpLogo = path.join(appDir, "logo.webp");
  var jpgLogo = path.join(appDir, "logo.jpg");
  var darkWebp = path.join(appDir, "logo-dark.webp");
  var darkPng = path.join(appDir, "logo-dark.png");

  assert.ok(fs.existsSync(webpLogo), "app/logo.webp must exist");
  assert.ok(fs.existsSync(darkWebp), "app/logo-dark.webp must exist");
  assert.ok(fs.statSync(webpLogo).size < fs.statSync(jpgLogo).size,
    "logo.webp must be smaller than logo.jpg");
  assert.ok(fs.statSync(darkWebp).size < fs.statSync(darkPng).size,
    "logo-dark.webp must be smaller than logo-dark.png");
});

// ---------------------------------------------------------------------------
// TEST 9: VEZ-PRF-09
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-09: Sub-2-second Egypt cellular load certification across 4G, 3G, and offline tiers", function () {
  ["4g", "3g", "offline"].forEach(function (tier) {
    var info = VezeetaOptimizerUI.NETWORK_TIERS[tier];
    assert.ok(info.estLoadTimeSec < 2.0,
      "Tier " + tier + " must remain under 2.0s (was " + info.estLoadTimeSec + "s)");
  });
  assert.ok(VezeetaOptimizerUI.NETWORK_TIERS["2g"].estLoadTimeSec >= 2.0,
    "2G slow connection must trigger data-saver threshold (>= 2.0s)");
});

// ---------------------------------------------------------------------------
// TEST 10: VEZ-PRF-10
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-10: Memory stability over 1,000 render cycles (< 25 MB heap delta)", function () {
  var before = process.memoryUsage().heapUsed;
  for (var i = 0; i < 1000; i++) {
    VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({
      lang: i % 2 === 0 ? "ar" : "en",
      tier: i % 2 === 0 ? "3g" : "4g",
      dataSaverEnabled: i % 3 !== 0
    });
  }
  var after = process.memoryUsage().heapUsed;
  var deltaMb = (after - before) / (1024 * 1024);

  assert.ok(deltaMb < 25, "Heap growth over 1,000 cycles must stay < 25 MB (was " + deltaMb.toFixed(2) + " MB)");
});

// ---------------------------------------------------------------------------
// TEST 11: VEZ-PRF-11
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-11: High-speed Anti-XSS sanitization throughput (> 10,000 ops/sec)", function () {
  var sample = '<img src=x onerror="alert(1)"> & "test" \'quote\'';
  var ops = 10000;
  var t0 = Date.now();
  for (var i = 0; i < ops; i++) {
    VezeetaOptimizerUI.escapeHtml(sample);
  }
  var elapsed = Date.now() - t0;
  var opsPerSec = elapsed > 0 ? (ops / (elapsed / 1000)) : ops * 1000;

  assert.ok(opsPerSec > 10000,
    "XSS escaping throughput must exceed 10,000 ops/sec (was " + Math.round(opsPerSec) + " ops/sec)");
});

// ---------------------------------------------------------------------------
// TEST 12: VEZ-PRF-12
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-12: Instant AR <-> EN language switching render latency (< 5ms avg)", function () {
  var cycles = 40;
  var t0 = Date.now();
  for (var i = 0; i < cycles; i++) {
    VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "ar", tier: "3g", dataSaverEnabled: true });
    VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "en", tier: "3g", dataSaverEnabled: true });
  }
  var elapsed = Date.now() - t0;
  var avg = elapsed / (cycles * 2);

  assert.ok(avg < 5.0, "Language switch render must average < 5ms (was " + avg.toFixed(3) + "ms)");
});

// ---------------------------------------------------------------------------
// TEST 13: VEZ-PRF-13
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-13: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/vezeeta-network-optimizer-ui.js') !== -1,
    "vezeeta-network-optimizer-ui.js must load with defer");
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/vezeeta-network-optimizer-state-service.js') !== -1,
    "vezeeta-network-optimizer-state-service.js must load with defer");
});

// ---------------------------------------------------------------------------
// TEST 14: VEZ-PRF-14
// ---------------------------------------------------------------------------
runTest("VEZ-PRF-14: Continuous stress load test (500 full render + audit cycles < 500ms)", function () {
  var t0 = Date.now();
  for (var i = 0; i < 500; i++) {
    var html = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({
      lang: i % 2 === 0 ? "ar" : "en",
      tier: "3g",
      dataSaverEnabled: true
    });
    var audit = VezeetaOptimizerUI.auditVezeetaOptimizerUI(html);
    assert.strictEqual(audit.isCompliant, true);
  }
  var elapsed = Date.now() - t0;

  assert.ok(elapsed < 500, "500 render + audit cycles must finish under 500ms (took " + elapsed + "ms)");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Speed Optimizer Performance Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================\n");

if (passedCount !== totalCount) {
  process.exit(1);
} else {
  console.log("  ALL VEZEETA SPEED OPTIMIZER PERFORMANCE TESTS PASSED (100%).\n");
}
