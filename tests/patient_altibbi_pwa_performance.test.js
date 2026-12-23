/**
 * Health Vibe AI - Altibbi™ Progressive Web App (PWA) Support
 * Test Suite #149: Performance Optimization & Lightweight Rendering Tests
 * 
 * Benchmark: Altibbi (Middle East & Egypt Telehealth Mobile PWA Standard)
 * Verification:
 * - 60 FPS initial rendering latency (< 16ms budget)
 * - 300ms mobile browser tap delay elimination (touch-action: manipulation)
 * - Rapid PWA banner & network indicator render execution (< 2ms)
 * - High-throughput state persistence (1,000 updates < 350ms)
 * - State payload compactness (< 1.5 KB)
 * - Minimal DOM complexity budget (< 120 elements)
 * - CSS stylesheet footprint (< 15KB) protecting First Contentful Paint
 * - Zero Cumulative Layout Shift (CLS = 0) defense (explicit dimensions 44x44, box-sizing: border-box)
 * - GPU hardware acceleration and compositor-friendly transitions (:active scale 0.98)
 * - Memory leak stability over 1,000 mount cycles (< 25MB heap delta)
 * - High-speed Anti-XSS sanitization throughput (> 10,000 ops/sec)
 * - Instant language switching latency (< 5ms)
 * - Non-blocking script registration (defer in index.html)
 * - Continuous stress load test (500 evaluations < 150ms)
 * 
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var AltibbiPwaInstallUI = require("../app/modules/patient/altibbi-pwa-install-ui.js");
var AltibbiPwaStateService = require("../app/modules/patient/altibbi-pwa-state-service.js");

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
console.log("  TEST SUITE #149: ALTIBBI™ PWA SUPPORT — PERFORMANCE OPTIMIZATION");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-001", role: "patient" };

// ---------------------------------------------------------------------------
// TEST 1: ALTI-PRF-01
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-01: Initial showcase component rendering latency under 16ms (60 FPS rendering budget)", function () {
  var t0 = Date.now();
  var html = AltibbiPwaInstallUI.renderAltibbiPwaShowcase({ lang: "ar", showIosGuide: true });
  var elapsed = Date.now() - t0;

  assert.ok(html.length > 500, "Rendered HTML must be complete");
  assert.ok(elapsed < 16, "Initial render must take less than 16ms (took " + elapsed + "ms)");
});

// ---------------------------------------------------------------------------
// TEST 2: ALTI-PRF-02
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-02: Touch-action manipulation optimization: eliminates 300ms mobile browser tap delay via explicit CSS", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf(".altibbi-touch-target") !== -1, "Must define .altibbi-touch-target");
  assert.ok(css.indexOf("touch-action: manipulation") !== -1, "Must set touch-action: manipulation");
  assert.ok(css.indexOf("min-height: 48px") !== -1, "Must enforce 48px minimum touch height");
  assert.ok(css.indexOf("min-width: 48px") !== -1, "Must enforce 48px minimum touch width");
});

// ---------------------------------------------------------------------------
// TEST 3: ALTI-PRF-03
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-03: Rapid PWA banner and offline indicator rendering latency under 2ms per action", function () {
  var iterations = 50;
  var t0 = Date.now();
  for (var i = 0; i < iterations; i++) {
    AltibbiPwaInstallUI.renderPwaInstallBanner({ lang: "ar", isInstalled: i % 2 === 0 });
    AltibbiPwaInstallUI.renderPwaOfflineIndicator({ isOnline: i % 3 === 0, lang: "ar" });
  }
  var elapsed = Date.now() - t0;
  var perAction = elapsed / (iterations * 2);

  assert.ok(perAction < 2.0, "Average rendering latency must be under 2ms (was " + perAction.toFixed(2) + "ms)");
});

// ---------------------------------------------------------------------------
// TEST 4: ALTI-PRF-04
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-04: High-throughput state persistence: 1,000 offline queue actions execute in under 350ms", function () {
  AltibbiPwaStateService.resetState();
  AltibbiPwaStateService.initializePwaState("PAT-EGY-001", { platform: "android" }, patientA);

  var t0 = Date.now();
  for (var i = 0; i < 1000; i++) {
    AltibbiPwaStateService.queueOfflineAction("PAT-EGY-001", {
      actionType: "RECORD_SYMPTOM",
      payload: { index: i }
    }, patientA);
  }
  var elapsed = Date.now() - t0;

  assert.ok(elapsed < 350, "1,000 offline queue actions must take < 350ms (took " + elapsed + "ms)");
});

// ---------------------------------------------------------------------------
// TEST 5: ALTI-PRF-05
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-05: State payload compactness: uncompressed JSON PWA state payload under 1.5 KB", function () {
  AltibbiPwaStateService.resetState();
  var state = AltibbiPwaStateService.initializePwaState("PAT-EGY-001", {
    platform: "android",
    installSource: "banner",
    customClinicalNotes: "Egyptian patient with chronic respiratory triage history."
  }, patientA);

  var rawJson = JSON.stringify(state);
  var sizeBytes = Buffer.byteLength(rawJson, "utf8");

  assert.ok(sizeBytes < 1536, "State payload must be under 1.5 KB (was " + sizeBytes + " bytes)");
});

// ---------------------------------------------------------------------------
// TEST 6: ALTI-PRF-06
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-06: Minimal DOM complexity budget: total element count across complete showcase < 120 elements", function () {
  var html = AltibbiPwaInstallUI.renderAltibbiPwaShowcase({ lang: "ar", showIosGuide: true });
  var tagMatches = html.match(/<[a-zA-Z0-9]+/g) || [];
  var elementCount = tagMatches.length;

  assert.ok(elementCount < 120, "Total DOM elements should be under 120 (found " + elementCount + ")");
  assert.ok(elementCount > 40, "Total DOM elements should be non-trivial (found " + elementCount + ")");
});

// ---------------------------------------------------------------------------
// TEST 7: ALTI-PRF-07
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-07: CSS stylesheet compactness: HealthVibe PWA CSS rules footprint < 15KB to protect First Contentful Paint", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  var marker = "PWA SUPPORT & MOBILE INSTALL BANNER STYLES";
  var endMarker = "VEZEETA™ MOBILE 3G/4G NETWORK OPTIMIZER";
  var idx = css.indexOf(marker);
  assert.ok(idx !== -1, "HealthVibe PWA CSS section must exist in styles.css");

  var endIdx = css.indexOf(endMarker);
  var pwaCss = endIdx !== -1 ? css.substring(idx, endIdx) : css.substring(idx);
  var sizeBytes = Buffer.byteLength(pwaCss, "utf8");

  assert.ok(sizeBytes < 15360, "HealthVibe PWA CSS footprint must be under 15KB (was " + (sizeBytes / 1024).toFixed(2) + " KB)");
});

// ---------------------------------------------------------------------------
// TEST 8: ALTI-PRF-08
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-08: Zero Cumulative Layout Shift (CLS = 0) defense: explicit width & height (44x44) and border-box sizing", function () {
  var banner = AltibbiPwaInstallUI.renderPwaInstallBanner({ lang: "ar" });
  assert.ok(banner.indexOf('width="44"') !== -1, "App icon image must declare explicit width='44'");
  assert.ok(banner.indexOf('height="44"') !== -1, "App icon image must declare explicit height='44'");

  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");
  assert.ok(css.indexOf("box-sizing: border-box") !== -1, "Must declare box-sizing: border-box for zero layout shift");
});

// ---------------------------------------------------------------------------
// TEST 9: ALTI-PRF-09
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-09: GPU hardware acceleration & compositor-only transitions: scale(0.98) and transitions without reflow lag", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf(".altibbi-touch-target:active") !== -1);
  assert.ok(css.indexOf("transform: scale(0.98)") !== -1, "Active tap must use GPU-friendly transform: scale(0.98)");
  assert.ok(css.indexOf("transition:") !== -1, "Must declare smooth transitions");
});

// ---------------------------------------------------------------------------
// TEST 10: ALTI-PRF-10
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-10: Memory leak resilience: 1,000 mount and render cycles maintain stable heap usage (< 25MB delta)", function () {
  if (typeof global.gc === "function") {
    global.gc();
  }
  var heapBefore = process.memoryUsage().heapUsed;

  for (var i = 0; i < 1000; i++) {
    var out = AltibbiPwaInstallUI.renderAltibbiPwaShowcase({
      lang: i % 2 === 0 ? "ar" : "en",
      isInstalled: i % 4 === 0,
      showIosGuide: i % 3 === 0,
      isOnline: i % 2 === 0
    });
    assert.ok(out.length > 500);
  }

  if (typeof global.gc === "function") {
    global.gc();
  }
  var heapAfter = process.memoryUsage().heapUsed;
  var heapDiffMb = (heapAfter - heapBefore) / (1024 * 1024);

  assert.ok(heapDiffMb < 25.0, "Heap growth over 1,000 cycles must remain below 25MB (was " + heapDiffMb.toFixed(2) + "MB)");
});

// ---------------------------------------------------------------------------
// TEST 11: ALTI-PRF-11
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-11: High-speed Anti-XSS sanitization throughput: over 10,000 string sanitizations per second", function () {
  var payload = "<script>alert('xss')</script> & \" ' 100%";
  var count = 20000;

  var t0 = Date.now();
  for (var i = 0; i < count; i++) {
    AltibbiPwaInstallUI.escapeHtml(payload);
  }
  var elapsed = Date.now() - t0;
  var opsPerSec = (count / (elapsed || 1)) * 1000;

  assert.ok(opsPerSec > 10000, "Sanitization throughput must exceed 10,000 ops/sec (was " + Math.round(opsPerSec) + " ops/sec)");
});

// ---------------------------------------------------------------------------
// TEST 12: ALTI-PRF-12
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-12: Instant bidirectional language switching latency under 5ms without UI freeze", function () {
  var iterations = 20;
  var t0 = Date.now();
  for (var i = 0; i < iterations; i++) {
    AltibbiPwaInstallUI.renderAltibbiPwaShowcase({ lang: "ar" });
    AltibbiPwaInstallUI.renderAltibbiPwaShowcase({ lang: "en" });
  }
  var elapsed = Date.now() - t0;
  var perSwitch = elapsed / (iterations * 2);

  assert.ok(perSwitch < 5.0, "Average language switch must take < 5ms (was " + perSwitch.toFixed(2) + "ms)");
});

// ---------------------------------------------------------------------------
// TEST 13: ALTI-PRF-13
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-13: Non-blocking script loading: HealthVibe PWA UI and state service modules registered with defer in index.html", function () {
  var htmlPath = path.join(__dirname, "../app/index.html");
  var html = fs.readFileSync(htmlPath, "utf8");

  assert.ok(html.indexOf('<script defer src="./modules/patient/altibbi-pwa-install-ui.js') !== -1, "PWA UI module must be loaded with defer");
  assert.ok(html.indexOf('<script defer src="./modules/patient/altibbi-pwa-state-service.js') !== -1, "State service module must be loaded with defer");
});

// ---------------------------------------------------------------------------
// TEST 14: ALTI-PRF-14
// ---------------------------------------------------------------------------
runTest("ALTI-PRF-14: Continuous stress load test: 500 rapid alternating evaluations finish in under 150ms total", function () {
  var t0 = Date.now();
  for (var i = 0; i < 500; i++) {
    AltibbiPwaInstallUI.renderPwaInstallBanner({
      lang: i % 2 === 0 ? "ar" : "en",
      isInstalled: i % 4 === 0
    });
    AltibbiPwaInstallUI.renderPwaOfflineIndicator({
      isOnline: i % 3 === 0,
      lang: i % 2 === 0 ? "ar" : "en"
    });
  }
  var elapsed = Date.now() - t0;

  assert.ok(elapsed < 150, "500 alternating evaluations must finish under 150ms (took " + elapsed + "ms)");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe PWA Performance Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================\n");

if (passedCount === totalCount) {
  console.log("  ALL ALTIBBI PWA PERFORMANCE TESTS PASSED (100%).\n");
  process.exit(0);
} else {
  console.error("  SOME PERFORMANCE TESTS FAILED: " + (totalCount - passedCount) + " failure(s).\n");
  process.exit(1);
}

