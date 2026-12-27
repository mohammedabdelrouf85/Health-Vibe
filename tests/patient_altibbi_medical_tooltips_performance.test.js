/**
 * Health Vibe AI - Altibbi™ Plain-Language Medical Glossary & Tooltips
 * Test Suite #179: Performance Optimization & Lightweight Rendering Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var AltibbiTooltipsUI = require("../app/modules/patient/altibbi-medical-tooltips-ui.js");
var AltibbiTooltipsStateService = require("../app/modules/patient/altibbi-medical-tooltips-state-service.js");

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
console.log("  TEST SUITE #179: ALTIBBI™ MEDICAL TOOLTIPS — PERFORMANCE OPTIMIZATION");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-ATIP-PRF-001", role: "patient" };
var appDir = path.join(__dirname, "../app");
var uiPath = path.join(appDir, "modules/patient/altibbi-medical-tooltips-ui.js");
var statePath = path.join(appDir, "modules/patient/altibbi-medical-tooltips-state-service.js");
var stylesCss = fs.readFileSync(path.join(appDir, "styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(appDir, "index.html"), "utf8");

runTest("ALTI-TIP-PRF-01: Initial showcase rendering latency under 16ms (60 FPS budget)", function () {
  var t0 = Date.now();
  var html = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: "ar" });
  var elapsed = Date.now() - t0;
  assert.ok(html.length > 500);
  assert.ok(elapsed < 16, "Initial render took " + elapsed + "ms");
});

runTest("ALTI-TIP-PRF-02: Glossary search throughput (> 5,000 searches/sec)", function () {
  var ops = 5000;
  var t0 = Date.now();
  for (var i = 0; i < ops; i++) {
    AltibbiTooltipsUI.searchGlossary(i % 2 === 0 ? "spo2" : "أكسجين");
  }
  var elapsed = Date.now() - t0;
  var rate = elapsed > 0 ? ops / (elapsed / 1000) : ops * 1000;
  assert.ok(rate > 5000, "Throughput was " + Math.round(rate) + " ops/sec");
});

runTest("ALTI-TIP-PRF-03: High-throughput state updates (1,000 term views < 350ms)", function () {
  AltibbiTooltipsStateService.resetState();
  AltibbiTooltipsStateService.initializeTooltipState(patientA.id, {}, patientA);

  var terms = ["spo2", "dyspnea", "tachypnea", "rr", "hypoxia", "wheezing", "afebrile", "bronchodilator"];
  var t0 = Date.now();
  for (var i = 0; i < 1000; i++) {
    AltibbiTooltipsStateService.recordTermView(patientA.id, terms[i % terms.length], patientA);
  }
  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 350, "1,000 term views took " + elapsed + "ms");
});

runTest("ALTI-TIP-PRF-04: Compact serialized state & preferences payloads (< 1 KB / < 512 bytes)", function () {
  AltibbiTooltipsStateService.resetState();
  var state = AltibbiTooltipsStateService.initializeTooltipState(patientA.id, {}, patientA);
  var prefs = AltibbiTooltipsStateService.getUserPreferences(patientA.id, patientA);

  assert.ok(Buffer.byteLength(JSON.stringify(state), "utf8") < 1024);
  assert.ok(Buffer.byteLength(JSON.stringify(prefs), "utf8") < 512);
});

runTest("ALTI-TIP-PRF-05: Minimal DOM complexity budget (< 180 opening HTML tags for full 8-term glossary)", function () {
  var html = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: "ar" });
  var tags = html.match(/<[a-zA-Z][^>]*>/g) || [];
  assert.ok(tags.length < 180, "Found " + tags.length + " opening tags");
});

runTest("ALTI-TIP-PRF-06: Lean JS module bundle footprint (< 25 KB raw source per module)", function () {
  assert.ok(fs.statSync(uiPath).size < 25 * 1024, "UI module size: " + fs.statSync(uiPath).size);
  assert.ok(fs.statSync(statePath).size < 25 * 1024, "State module size: " + fs.statSync(statePath).size);
});

runTest("ALTI-TIP-PRF-07: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/altibbi-medical-tooltips-ui.js') !== -1);
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/altibbi-medical-tooltips-state-service.js') !== -1);
});

runTest("ALTI-TIP-PRF-08: Touch-action manipulation eliminates 300ms mobile tap delay", function () {
  var idx = stylesCss.indexOf(".altibbi-tip-touch-target");
  assert.ok(idx !== -1);
  assert.ok(stylesCss.slice(idx, idx + 280).indexOf("touch-action: manipulation") !== -1);
});

runTest("ALTI-TIP-PRF-09: Memory stability over 1,000 render cycles (< 25 MB heap delta)", function () {
  var before = process.memoryUsage().heapUsed;
  for (var i = 0; i < 1000; i++) {
    AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({
      lang: i % 2 === 0 ? "ar" : "en",
      activeTermId: i % 2 === 0 ? "spo2" : "hypoxia"
    });
  }
  var deltaMb = (process.memoryUsage().heapUsed - before) / (1024 * 1024);
  assert.ok(deltaMb < 25, "Heap delta was " + deltaMb.toFixed(2) + " MB");
});

runTest("ALTI-TIP-PRF-10: High-speed Anti-XSS escaping throughput (> 10,000 ops/sec)", function () {
  var sample = '<script>alert("xss")</script> & "quote"';
  var ops = 10000;
  var t0 = Date.now();
  for (var i = 0; i < ops; i++) {
    AltibbiTooltipsUI.escapeHtml(sample);
  }
  var elapsed = Date.now() - t0;
  var opsPerSec = elapsed > 0 ? ops / (elapsed / 1000) : ops * 1000;
  assert.ok(opsPerSec > 10000, "Throughput was " + Math.round(opsPerSec) + " ops/sec");
});

runTest("ALTI-TIP-PRF-11: Instant AR <-> EN language switching render latency (< 5ms avg)", function () {
  var cycles = 40;
  var t0 = Date.now();
  for (var i = 0; i < cycles; i++) {
    AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: "ar" });
    AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: "en" });
  }
  var avg = (Date.now() - t0) / (cycles * 2);
  assert.ok(avg < 5.0, "Average language switch render was " + avg.toFixed(3) + "ms");
});

runTest("ALTI-TIP-PRF-12: Continuous stress load test (500 full render + audit cycles < 500ms)", function () {
  var t0 = Date.now();
  for (var i = 0; i < 500; i++) {
    var html = AltibbiTooltipsUI.renderAltibbiTooltipsShowcase({ lang: i % 2 === 0 ? "ar" : "en" });
    var audit = AltibbiTooltipsUI.auditAltibbiTooltipsUI(html);
    assert.strictEqual(audit.isCompliant, true);
  }
  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 500, "500 render + audit cycles took " + elapsed + "ms");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Medical Tooltips Performance Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================\n");

if (passedCount !== totalCount) {
  process.exit(1);
} else {
  console.log("  ALL ALTIBBI MEDICAL TOOLTIPS PERFORMANCE TESTS PASSED (100%).\n");
}
