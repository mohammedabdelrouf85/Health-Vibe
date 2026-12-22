/**
 * Health Vibe AI - One Medical™ Welcome Empty States UX
 * Test Suite #174: Performance Optimization & Lightweight Rendering Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var OneMedicalEmptyUI = require("../app/modules/patient/onemedical-empty-state-ui.js");
var OneMedicalEmptyStateService = require("../app/modules/patient/onemedical-empty-state-service.js");

var passedCount = 0;
var totalCount = 0;

function runTest(name, fn) {
  totalCount++;
  try {
    fn();
    passedCount++;
    console.log("  ✓ PASS: " + name);
  } catch (err) {
    console.error("  ✗ FAIL: " + name);
    console.error("    Error: " + err.message);
  }
}

console.log("===============================================================================");
console.log("  TEST SUITE #174: ONE MEDICAL™ EMPTY STATES UX — PERFORMANCE OPTIMIZATION");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-OME-PRF-001", role: "patient" };
var appDir = path.join(__dirname, "../app");
var uiPath = path.join(appDir, "modules/patient/onemedical-empty-state-ui.js");
var statePath = path.join(appDir, "modules/patient/onemedical-empty-state-service.js");
var stylesCss = fs.readFileSync(path.join(appDir, "styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(appDir, "index.html"), "utf8");

runTest("OM-EMP-PRF-01: Initial showcase rendering latency under 16ms (60 FPS budget)", function () {
  var t0 = Date.now();
  var html = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "ar" });
  var elapsed = Date.now() - t0;
  assert.ok(html.length > 500);
  assert.ok(elapsed < 16, "Initial render took " + elapsed + "ms");
});

runTest("OM-EMP-PRF-02: Rapid screen card & switcher rendering latency under 2ms avg", function () {
  var iterations = 50;
  var screens = ["assessments", "reports", "appointments", "timeline"];
  var t0 = Date.now();
  for (var i = 0; i < iterations; i++) {
    OneMedicalEmptyUI.renderScreenSwitcher({ lang: "ar", activeScreen: screens[i % 4] });
    OneMedicalEmptyUI.renderEmptyStateCard(screens[i % 4], { lang: "ar" });
  }
  var avg = (Date.now() - t0) / (iterations * 2);
  assert.ok(avg < 2.0, "Average render latency was " + avg.toFixed(3) + "ms");
});

runTest("OM-EMP-PRF-03: High-throughput state updates (1,000 updates < 350ms)", function () {
  OneMedicalEmptyStateService.resetState();
  OneMedicalEmptyStateService.initializeEmptyState(patientA.id, {}, patientA);

  var t0 = Date.now();
  for (var i = 0; i < 1000; i++) {
    OneMedicalEmptyStateService.updateEmptyState(patientA.id, {
      activeScreen: i % 2 === 0 ? "assessments" : "reports",
      dismissed: i % 3 === 0
    }, patientA);
  }
  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 350, "1,000 updates took " + elapsed + "ms");
});

runTest("OM-EMP-PRF-04: Compact serialized state & preferences payloads (< 1 KB / < 512 bytes)", function () {
  OneMedicalEmptyStateService.resetState();
  var state = OneMedicalEmptyStateService.initializeEmptyState(patientA.id, {}, patientA);
  var prefs = OneMedicalEmptyStateService.getUserPreferences(patientA.id, patientA);

  assert.ok(Buffer.byteLength(JSON.stringify(state), "utf8") < 1024);
  assert.ok(Buffer.byteLength(JSON.stringify(prefs), "utf8") < 512);
});

runTest("OM-EMP-PRF-05: Minimal DOM complexity budget (< 100 opening HTML tags)", function () {
  var html = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "ar" });
  var tags = html.match(/<[a-zA-Z][^>]*>/g) || [];
  assert.ok(tags.length < 100, "Found " + tags.length + " opening tags");
});

runTest("OM-EMP-PRF-06: Lean JS module bundle footprint (< 25 KB raw source per module)", function () {
  assert.ok(fs.statSync(uiPath).size < 25 * 1024, "UI module size: " + fs.statSync(uiPath).size);
  assert.ok(fs.statSync(statePath).size < 25 * 1024, "State module size: " + fs.statSync(statePath).size);
});

runTest("OM-EMP-PRF-07: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/onemedical-empty-state-ui.js') !== -1);
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/onemedical-empty-state-service.js') !== -1);
});

runTest("OM-EMP-PRF-08: Touch-action manipulation eliminates 300ms mobile tap delay", function () {
  var idx = stylesCss.indexOf(".onemedical-empty-touch-target");
  assert.ok(idx !== -1);
  assert.ok(stylesCss.slice(idx, idx + 280).indexOf("touch-action: manipulation") !== -1);
});

runTest("OM-EMP-PRF-09: Memory stability over 1,000 render cycles (< 25 MB heap delta)", function () {
  var before = process.memoryUsage().heapUsed;
  for (var i = 0; i < 1000; i++) {
    OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({
      lang: i % 2 === 0 ? "ar" : "en",
      activeScreen: i % 2 === 0 ? "assessments" : "timeline"
    });
  }
  var deltaMb = (process.memoryUsage().heapUsed - before) / (1024 * 1024);
  assert.ok(deltaMb < 25, "Heap delta was " + deltaMb.toFixed(2) + " MB");
});

runTest("OM-EMP-PRF-10: High-speed Anti-XSS escaping throughput (> 10,000 ops/sec)", function () {
  var sample = '<script>alert("xss")</script> & "quote"';
  var ops = 10000;
  var t0 = Date.now();
  for (var i = 0; i < ops; i++) {
    OneMedicalEmptyUI.escapeHtml(sample);
  }
  var elapsed = Date.now() - t0;
  var opsPerSec = elapsed > 0 ? ops / (elapsed / 1000) : ops * 1000;
  assert.ok(opsPerSec > 10000, "Throughput was " + Math.round(opsPerSec) + " ops/sec");
});

runTest("OM-EMP-PRF-11: Instant AR <-> EN language switching render latency (< 5ms avg)", function () {
  var cycles = 40;
  var t0 = Date.now();
  for (var i = 0; i < cycles; i++) {
    OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "ar" });
    OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "en" });
  }
  var avg = (Date.now() - t0) / (cycles * 2);
  assert.ok(avg < 5.0, "Average language switch render was " + avg.toFixed(3) + "ms");
});

runTest("OM-EMP-PRF-12: Continuous stress load test (500 full render + audit cycles < 500ms)", function () {
  var t0 = Date.now();
  for (var i = 0; i < 500; i++) {
    var html = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: i % 2 === 0 ? "ar" : "en" });
    var audit = OneMedicalEmptyUI.auditOneMedicalEmptyUI(html);
    assert.strictEqual(audit.isCompliant, true);
  }
  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 500, "500 render + audit cycles took " + elapsed + "ms");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  One Medical Empty States Performance Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================\n");

if (passedCount !== totalCount) {
  process.exit(1);
} else {
  console.log("  ALL ONE MEDICAL EMPTY STATES PERFORMANCE TESTS PASSED (100%).\n");
}
