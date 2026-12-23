/**
 * HealthVibe — Clinical Reporting Platform & Patient Mobile Experience
 * Test Suite #129: Kry™ Large Touch Targets — Performance Optimization & Benchmarking
 * 
 * Benchmark: Kry (Livi) Nordic Healthcare Standard for Instant Mobile Responsiveness
 * Standards: 60 FPS Rendering Budget (< 16.67ms), 0ms Click Delay (touch-action: manipulation),
 *            Low DOM Complexity (< 120 elements), Zero Cumulative Layout Shift (CLS = 0),
 *            Compact Payload (< 1.5KB), Lightweight CSS Footprint (< 10KB)
 * 
 * Verifies:
 * 1.  KRY-PRF-01: Initial showcase component rendering latency under 16ms (60 FPS rendering budget).
 * 2.  KRY-PRF-02: Touch-action manipulation optimization: eliminates 300ms mobile browser tap delay via explicit CSS.
 * 3.  KRY-PRF-03: Rapid dyspnea level toggle / active state update latency under 2ms per action.
 * 4.  KRY-PRF-04: High-throughput state persistence: 1,000 saves & checksum generations execute in under 100ms.
 * 5.  KRY-PRF-05: State payload compactness: uncompressed JSON preferences payload under 1.5 KB.
 * 6.  KRY-PRF-06: Minimal DOM complexity budget: total element count across complete showcase < 120 elements.
 * 7.  KRY-PRF-07: CSS stylesheet compactness: Kry touch CSS rules footprint < 10KB to preserve First Contentful Paint.
 * 8.  KRY-PRF-08: Zero Cumulative Layout Shift (CLS = 0) defense: explicit min-height (48px/56px) and border-box sizing.
 * 9.  KRY-PRF-09: GPU hardware acceleration & compositor-only transitions: transform scale(0.98) without reflow lag.
 * 10. KRY-PRF-10: Memory leak resilience: 1,000 mount, render, and update cycles maintain stable heap usage.
 * 11. KRY-PRF-11: High-speed Anti-XSS sanitization throughput: over 10,000 string sanitizations per second.
 * 12. KRY-PRF-12: Fast bidirectional language switching latency under 5ms without UI freeze.
 * 13. KRY-PRF-13: Non-blocking script loading: patient touch service and UI modules registered with defer in index.html.
 * 14. KRY-PRF-14: Continuous stress load test: 500 rapid alternating touch interactions execute in under 50ms total.
 * 
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var KryTouchControlsUI = require("../app/modules/patient/kry-touch-controls-ui.js");
var KryTouchStateService = require("../app/modules/patient/kry-touch-state-service.js");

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
console.log("  TEST SUITE #129: KRY™ LARGE TOUCH TARGETS — PERFORMANCE OPTIMIZATION");
console.log("===============================================================================\n");

// ---------------------------------------------------------------------------
// TEST 1: KRY-PRF-01
// ---------------------------------------------------------------------------
runTest("KRY-PRF-01: Initial showcase component rendering latency under 16ms (60 FPS rendering budget)", function () {
  var t0 = Date.now();
  var html = KryTouchControlsUI.renderKryTouchControlsShowcase({
    lang: "ar",
    dyspneaLevel: "moderate",
    emergencyPhone: "123"
  });
  var elapsed = Date.now() - t0;

  assert.ok(html && html.length > 200, "Showcase must render valid HTML");
  assert.ok(elapsed < 16, "Initial render must complete well within 16ms 60 FPS frame budget (took " + elapsed + "ms)");
});

// ---------------------------------------------------------------------------
// TEST 2: KRY-PRF-02
// ---------------------------------------------------------------------------
runTest("KRY-PRF-02: Touch-action manipulation optimization: eliminates 300ms mobile browser tap delay via explicit CSS", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // touch-action: manipulation removes 300ms click delay on iOS & Android
  assert.ok(css.indexOf("touch-action: manipulation") !== -1, "CSS must declare touch-action: manipulation on touch controls");

  // user-select: none prevents selection callouts
  assert.ok(css.indexOf("user-select: none") !== -1, "CSS must declare user-select: none on interactive touch buttons");
});

// ---------------------------------------------------------------------------
// TEST 3: KRY-PRF-03
// ---------------------------------------------------------------------------
runTest("KRY-PRF-03: Rapid dyspnea level toggle / active state update latency under 2ms per action", function () {
  var levels = ["mild", "moderate", "severe", "critical"];
  var iterations = 100;

  var t0 = Date.now();
  for (var i = 0; i < iterations; i++) {
    var lvl = levels[i % levels.length];
    KryTouchControlsUI.renderDyspneaResponseGrid(lvl, "ar");
  }
  var totalMs = Date.now() - t0;
  var avgMs = totalMs / iterations;

  assert.ok(avgMs < 2.0, "Average dyspnea selector toggle must take < 2ms (took " + avgMs.toFixed(3) + "ms avg)");
});

// ---------------------------------------------------------------------------
// TEST 4: KRY-PRF-04
// ---------------------------------------------------------------------------
runTest("KRY-PRF-04: High-throughput state persistence: 1,000 saves & checksum generations execute in under 100ms", function () {
  var actor = { id: "pat_perf_test", role: "patient" };
  var payload = {
    minTouchTarget: 48,
    dyspneaBaseline: "severe",
    emergencyContactPhone: "997"
  };

  var t0 = Date.now();
  for (var i = 0; i < 1000; i++) {
    KryTouchStateService.savePatientTouchPreferences("pat_perf_test", payload, actor);
  }
  var elapsed = Date.now() - t0;

  assert.ok(elapsed < 100, "1,000 state saves & checksum calculations must complete in < 100ms (took " + elapsed + "ms)");
});

// ---------------------------------------------------------------------------
// TEST 5: KRY-PRF-05
// ---------------------------------------------------------------------------
runTest("KRY-PRF-05: State payload compactness: uncompressed JSON preferences payload under 1.5 KB", function () {
  var actor = { id: "pat_compact", role: "patient" };
  var saved = KryTouchStateService.savePatientTouchPreferences("pat_compact", {
    minTouchTarget: 56,
    dyspneaBaseline: "moderate",
    emergencyContactPhone: "123",
    emergencyContactName: "Ahmad",
    emergencyRelationship: "Brother"
  }, actor);

  var jsonStr = JSON.stringify(saved);
  var byteLength = Buffer.byteLength(jsonStr, "utf8");

  assert.ok(byteLength < 1536, "Payload size must be < 1.5KB (1536 bytes) for fast mobile storage sync (size: " + byteLength + " bytes)");
});

// ---------------------------------------------------------------------------
// TEST 6: KRY-PRF-06
// ---------------------------------------------------------------------------
runTest("KRY-PRF-06: Minimal DOM complexity budget: total element count across complete showcase < 120 elements", function () {
  var html = KryTouchControlsUI.renderKryTouchControlsShowcase({
    lang: "ar",
    dyspneaLevel: "moderate"
  });

  // Count open tags <tag
  var tagMatches = html.match(/<[a-zA-Z0-9]+/g);
  var tagCount = tagMatches ? tagMatches.length : 0;

  assert.ok(tagCount > 0, "Showcase must generate elements");
  assert.ok(tagCount < 120, "Total DOM elements must be under 120 (Google Lighthouse standard < 150), got: " + tagCount);
});

// ---------------------------------------------------------------------------
// TEST 7: KRY-PRF-07
// ---------------------------------------------------------------------------
runTest("KRY-PRF-07: CSS stylesheet compactness: HealthVibe touch CSS rules footprint < 10KB to preserve First Contentful Paint", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  var startIdx = css.indexOf("KRY™ LARGE TOUCH TARGETS");
  assert.ok(startIdx !== -1, "HealthVibe styles must be present in app/styles.css");

  // Delimit Kry CSS section safely
  var endIdx = css.indexOf("/* ==========================================================================", startIdx + 50);
  var kryCss = endIdx !== -1 ? css.substring(startIdx, endIdx) : css.substring(startIdx);

  var byteSize = Buffer.byteLength(kryCss, "utf8");
  assert.ok(byteSize < 10240, "HealthVibe CSS footprint must remain under 10KB (got " + (byteSize / 1024).toFixed(2) + " KB)");
});

// ---------------------------------------------------------------------------
// TEST 8: KRY-PRF-08
// ---------------------------------------------------------------------------
runTest("KRY-PRF-08: Zero Cumulative Layout Shift (CLS = 0) defense: explicit min-height (48px/56px) and border-box sizing", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // Fixed dimensional floor prevents reflows when icons load
  assert.ok(css.indexOf("min-height: 48px !important") !== -1, "Must declare min-height: 48px !important");
  assert.ok(css.indexOf("min-width: 48px !important") !== -1, "Must declare min-width: 48px !important");
  assert.ok(css.indexOf("min-height: 56px !important") !== -1, "Must declare min-height: 56px !important");
  assert.ok(css.indexOf("box-sizing: border-box !important") !== -1, "Must declare box-sizing: border-box !important to eliminate padding layout shift");
});

// ---------------------------------------------------------------------------
// TEST 9: KRY-PRF-09
// ---------------------------------------------------------------------------
runTest("KRY-PRF-09: GPU hardware acceleration & compositor-only transitions: transform scale(0.98) without reflow lag", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // Active micro-interaction uses compositor-only transform
  assert.ok(css.indexOf(".kry-touch-btn:active") !== -1);
  assert.ok(css.indexOf("transform: scale(0.98)") !== -1, "Active state must use transform: scale(0.98) for compositor thread execution");

  // Transition property does not animate layout triggers (like top, left, width, height)
  var btnDef = css.substring(css.indexOf(".kry-touch-btn {"), css.indexOf("}", css.indexOf(".kry-touch-btn {")));
  assert.ok(btnDef.indexOf("transition:") !== -1);
  assert.ok(btnDef.indexOf("transform") !== -1, "Transition must animate transform");
  assert.strictEqual(btnDef.indexOf("width 0."), -1, "Transition must not animate width");
  assert.strictEqual(btnDef.indexOf("height 0."), -1, "Transition must not animate height");
});

// ---------------------------------------------------------------------------
// TEST 10: KRY-PRF-10
// ---------------------------------------------------------------------------
runTest("KRY-PRF-10: Memory leak resilience: 1,000 mount, render, and update cycles maintain stable heap usage", function () {
  if (typeof global.gc === "function") {
    global.gc();
  }
  var initialMemory = process.memoryUsage().heapUsed;

  for (var i = 0; i < 1000; i++) {
    var html = KryTouchControlsUI.renderKryTouchControlsShowcase({
      lang: i % 2 === 0 ? "ar" : "en",
      dyspneaLevel: "moderate"
    });
    assert.ok(html.length > 0);
  }

  if (typeof global.gc === "function") {
    global.gc();
  }
  var finalMemory = process.memoryUsage().heapUsed;
  var memoryDeltaMb = (finalMemory - initialMemory) / (1024 * 1024);

  // Heap growth must not exceed 25MB after 1,000 cycles
  assert.ok(memoryDeltaMb < 25, "Memory growth after 1,000 cycles must remain under 25MB (grew by " + memoryDeltaMb.toFixed(2) + "MB)");
});

// ---------------------------------------------------------------------------
// TEST 11: KRY-PRF-11
// ---------------------------------------------------------------------------
runTest("KRY-PRF-11: High-speed Anti-XSS sanitization throughput: over 10,000 string sanitizations per second", function () {
  var dirtyString = '<script>alert("XSS")</script>&<img src=x onerror=alert(1)>"quoted"\'single\'';
  var iterations = 10000;

  var t0 = Date.now();
  for (var i = 0; i < iterations; i++) {
    var cleaned = KryTouchControlsUI.escapeHtml(dirtyString);
    assert.strictEqual(cleaned.indexOf("<script>"), -1);
  }
  var durationMs = Date.now() - t0;
  var perSec = Math.round((iterations / (durationMs || 1)) * 1000);

  assert.ok(perSec >= 10000, "Sanitization throughput must exceed 10,000 ops/sec (achieved " + perSec + " ops/sec in " + durationMs + "ms)");
});

// ---------------------------------------------------------------------------
// TEST 12: KRY-PRF-12
// ---------------------------------------------------------------------------
runTest("KRY-PRF-12: Fast bidirectional language switching latency under 5ms without UI freeze", function () {
  var t0 = Date.now();
  var htmlAr = KryTouchControlsUI.renderKryTouchControlsShowcase({ lang: "ar" });
  var tMid = Date.now();
  var htmlEn = KryTouchControlsUI.renderKryTouchControlsShowcase({ lang: "en" });
  var tEnd = Date.now();

  var switchDuration = (tEnd - tMid);

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Arabic mode must output RTL");
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "English mode must output LTR");
  assert.ok(switchDuration < 5, "Language switch must complete in < 5ms (took " + switchDuration + "ms)");
});

// ---------------------------------------------------------------------------
// TEST 13: KRY-PRF-13
// ---------------------------------------------------------------------------
runTest("KRY-PRF-13: Non-blocking script loading: patient touch service and UI modules registered with defer in index.html", function () {
  var indexPath = path.join(__dirname, "../app/index.html");
  var html = fs.readFileSync(indexPath, "utf8");

  // Check script tags have defer
  var lines = html.split("\n");
  var uiScriptLine = lines.filter(function (l) { return l.indexOf("kry-touch-controls-ui.js") !== -1; })[0];
  var stateScriptLine = lines.filter(function (l) { return l.indexOf("kry-touch-state-service.js") !== -1; })[0];

  assert.ok(uiScriptLine, "kry-touch-controls-ui.js must be registered in index.html");
  assert.ok(stateScriptLine, "kry-touch-state-service.js must be registered in index.html");
  assert.ok(uiScriptLine.indexOf("defer") !== -1, "kry-touch-controls-ui.js must include defer attribute");
  assert.ok(stateScriptLine.indexOf("defer") !== -1, "kry-touch-state-service.js must include defer attribute");
});

// ---------------------------------------------------------------------------
// TEST 14: KRY-PRF-14
// ---------------------------------------------------------------------------
runTest("KRY-PRF-14: Continuous stress load test: 500 rapid alternating touch interactions execute in under 50ms total", function () {
  var t0 = Date.now();

  for (var i = 0; i < 500; i++) {
    // 1. Render button
    KryTouchControlsUI.renderLargeTouchButton({
      text: "Action " + i,
      size: i % 2 === 0 ? "emergency" : "large"
    });

    // 2. Render dyspnea selector
    KryTouchControlsUI.renderDyspneaResponseGrid(i % 2 === 0 ? "mild" : "severe", "ar");
  }

  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 50, "500 rapid alternating cycles must complete in < 50ms (took " + elapsed + "ms)");
});

// ---------------------------------------------------------------------------
// SUMMARY
// ---------------------------------------------------------------------------
console.log("\n===============================================================================");
console.log("  TEST RESULTS: " + passCount + " PASSED, " + failCount + " FAILED (TOTAL 14)");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}

