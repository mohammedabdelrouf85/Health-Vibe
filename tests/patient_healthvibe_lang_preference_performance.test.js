/**
 * Health Vibe AI - Auto-Detect Browser Language & Preference Memory
 * Test Suite #184: Performance Optimization & Lightweight Rendering Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var HealthVibeLangUI = require("../app/modules/patient/healthvibe-lang-preference-ui.js");
var HealthVibeLangStateService = require("../app/modules/patient/healthvibe-lang-preference-state-service.js");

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
console.log("  TEST SUITE #184: HEALTHVIBE AI™ AUTO-LANGUAGE — PERFORMANCE OPTIMIZATION");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-HVL-PRF-001", role: "patient" };
var appDir = path.join(__dirname, "../app");
var uiPath = path.join(appDir, "modules/patient/healthvibe-lang-preference-ui.js");
var statePath = path.join(appDir, "modules/patient/healthvibe-lang-preference-state-service.js");
var stylesCss = fs.readFileSync(path.join(appDir, "styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(appDir, "index.html"), "utf8");

runTest("HV-LNG-PRF-01: Initial showcase rendering latency under 16ms (60 FPS budget)", function () {
  var t0 = Date.now();
  var html = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: "ar" });
  var elapsed = Date.now() - t0;
  assert.ok(html.length > 400);
  assert.ok(elapsed < 16, "Initial render took " + elapsed + "ms");
});

runTest("HV-LNG-PRF-02: detectBrowserLanguage throughput (> 50,000 calls/sec)", function () {
  var ops = 50000;
  var t0 = Date.now();
  for (var i = 0; i < ops; i++) {
    HealthVibeLangUI.detectBrowserLanguage({ languages: [i % 2 === 0 ? "ar-EG" : "en-US"] });
  }
  var elapsed = Date.now() - t0;
  var rate = elapsed > 0 ? ops / (elapsed / 1000) : ops * 1000;
  assert.ok(rate > 50000, "Throughput was " + Math.round(rate) + " ops/sec");
});

runTest("HV-LNG-PRF-03: High-throughput state updates (1,000 language updates < 350ms)", function () {
  HealthVibeLangStateService.resetState();
  HealthVibeLangStateService.initializeLangState(patientA.id, {}, patientA);

  var t0 = Date.now();
  for (var i = 0; i < 1000; i++) {
    HealthVibeLangStateService.updateLangChoice(patientA.id, {
      activeLang: i % 2 === 0 ? "ar" : "en",
      source: i % 2 === 0 ? "auto" : "manual"
    }, patientA);
  }
  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 350, "1,000 updates took " + elapsed + "ms");
});

runTest("HV-LNG-PRF-04: Compact serialized state & preferences payloads (< 512 bytes)", function () {
  HealthVibeLangStateService.resetState();
  var state = HealthVibeLangStateService.initializeLangState(patientA.id, {}, patientA);
  var prefs = HealthVibeLangStateService.getUserPreferences(patientA.id, patientA);

  assert.ok(Buffer.byteLength(JSON.stringify(state), "utf8") < 512);
  assert.ok(Buffer.byteLength(JSON.stringify(prefs), "utf8") < 512);
});

runTest("HV-LNG-PRF-05: Minimal DOM complexity budget (< 60 opening HTML tags)", function () {
  var html = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: "ar" });
  var tags = html.match(/<[a-zA-Z][^>]*>/g) || [];
  assert.ok(tags.length < 60, "Found " + tags.length + " opening tags");
});

runTest("HV-LNG-PRF-06: Lean JS module bundle footprint (< 20 KB raw source per module)", function () {
  assert.ok(fs.statSync(uiPath).size < 20 * 1024, "UI module size: " + fs.statSync(uiPath).size);
  assert.ok(fs.statSync(statePath).size < 20 * 1024, "State module size: " + fs.statSync(statePath).size);
});

runTest("HV-LNG-PRF-07: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/healthvibe-lang-preference-ui.js') !== -1);
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/healthvibe-lang-preference-state-service.js') !== -1);
});

runTest("HV-LNG-PRF-08: Touch-action manipulation eliminates 300ms mobile tap delay", function () {
  var idx = stylesCss.indexOf(".hv-lang-touch-target");
  assert.ok(idx !== -1);
  assert.ok(stylesCss.slice(idx, idx + 280).indexOf("touch-action: manipulation") !== -1);
});

runTest("HV-LNG-PRF-09: Memory stability over 1,000 render cycles (< 25 MB heap delta)", function () {
  var before = process.memoryUsage().heapUsed;
  for (var i = 0; i < 1000; i++) {
    HealthVibeLangUI.renderHealthVibeLangShowcase({
      lang: i % 2 === 0 ? "ar" : "en",
      source: i % 2 === 0 ? "auto" : "manual"
    });
  }
  var deltaMb = (process.memoryUsage().heapUsed - before) / (1024 * 1024);
  assert.ok(deltaMb < 25, "Heap delta was " + deltaMb.toFixed(2) + " MB");
});

runTest("HV-LNG-PRF-10: High-speed Anti-XSS escaping throughput (> 10,000 ops/sec)", function () {
  var sample = '<script>alert("xss")</script> & "quote"';
  var ops = 10000;
  var t0 = Date.now();
  for (var i = 0; i < ops; i++) {
    HealthVibeLangUI.escapeHtml(sample);
  }
  var elapsed = Date.now() - t0;
  var opsPerSec = elapsed > 0 ? ops / (elapsed / 1000) : ops * 1000;
  assert.ok(opsPerSec > 10000, "Throughput was " + Math.round(opsPerSec) + " ops/sec");
});

runTest("HV-LNG-PRF-11: Instant AR <-> EN language switching render latency (< 5ms avg)", function () {
  var cycles = 40;
  var t0 = Date.now();
  for (var i = 0; i < cycles; i++) {
    HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: "ar" });
    HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: "en" });
  }
  var avg = (Date.now() - t0) / (cycles * 2);
  assert.ok(avg < 5.0, "Average language switch render was " + avg.toFixed(3) + "ms");
});

runTest("HV-LNG-PRF-12: Continuous stress load test (500 full render + audit cycles < 500ms)", function () {
  var t0 = Date.now();
  for (var i = 0; i < 500; i++) {
    var html = HealthVibeLangUI.renderHealthVibeLangShowcase({ lang: i % 2 === 0 ? "ar" : "en" });
    var audit = HealthVibeLangUI.auditHealthVibeLangUI(html);
    assert.strictEqual(audit.isCompliant, true);
  }
  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 500, "500 render + audit cycles took " + elapsed + "ms");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Auto-Language Performance Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================\n");

if (passedCount !== totalCount) {
  process.exit(1);
} else {
  console.log("  ALL HEALTHVIBE AUTO-LANGUAGE PERFORMANCE TESTS PASSED (100%).\n");
}
