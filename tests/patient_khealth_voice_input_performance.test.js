/**
 * Health Vibe AI - K Health™ Egyptian Arabic Voice Input (Speech-to-Text)
 * Test Suite #164: Performance Optimization & Lightweight Rendering Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var KHealthVoiceUI = require("../app/modules/patient/khealth-voice-input-ui.js");
var KHealthVoiceStateService = require("../app/modules/patient/khealth-voice-input-state-service.js");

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
console.log("  TEST SUITE #164: K HEALTH™ VOICE INPUT — PERFORMANCE OPTIMIZATION");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-KHV-PRF-001", role: "patient" };
var appDir = path.join(__dirname, "../app");
var uiPath = path.join(appDir, "modules/patient/khealth-voice-input-ui.js");
var statePath = path.join(appDir, "modules/patient/khealth-voice-input-state-service.js");
var stylesCss = fs.readFileSync(path.join(appDir, "styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(appDir, "index.html"), "utf8");

runTest("KH-VOI-PRF-01: Initial showcase rendering latency under 16ms (60 FPS budget)", function () {
  var t0 = Date.now();
  var html = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: "ar" });
  var elapsed = Date.now() - t0;
  assert.ok(html.length > 500);
  assert.ok(elapsed < 16, "Initial render took " + elapsed + "ms");
});

runTest("KH-VOI-PRF-02: Colloquial Egyptian symptom extraction throughput (> 5,000 extracts/sec)", function () {
  var sample = "عندي كحة ناشفة ومش قادر آخد نفسي وصدري بيزيق وحاسس بهمدان وسخونية";
  var ops = 5000;
  var t0 = Date.now();
  for (var i = 0; i < ops; i++) {
    KHealthVoiceUI.extractEgyptianSymptoms(sample);
  }
  var elapsed = Date.now() - t0;
  var rate = elapsed > 0 ? ops / (elapsed / 1000) : ops * 1000;
  assert.ok(rate > 5000, "Throughput was " + Math.round(rate) + " ops/sec");
});

runTest("KH-VOI-PRF-03: High-throughput dictation state persistence (1,000 records < 350ms)", function () {
  KHealthVoiceStateService.resetState();
  KHealthVoiceStateService.initializeVoiceState(patientA.id, { dialectCode: "ar-EG" }, patientA);

  var t0 = Date.now();
  for (var i = 0; i < 1000; i++) {
    KHealthVoiceStateService.recordDictation(patientA.id, {
      transcript: i % 2 === 0 ? "عندي كحة" : "عندي نهجان",
      selectedSymptoms: i % 2 === 0 ? ["cough"] : ["shortness_of_breath"]
    }, patientA);
  }
  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 350, "1,000 dictation updates took " + elapsed + "ms");
});

runTest("KH-VOI-PRF-04: Compact serialized state & preferences payloads (< 1.5 KB / < 512 bytes)", function () {
  KHealthVoiceStateService.resetState();
  var state = KHealthVoiceStateService.initializeVoiceState(patientA.id, {
    lastTranscript: "عندي كحة ناشفة",
    selectedSymptoms: ["cough"]
  }, patientA);
  var prefs = KHealthVoiceStateService.getUserPreferences(patientA.id, patientA);

  assert.ok(Buffer.byteLength(JSON.stringify(state), "utf8") < 1536);
  assert.ok(Buffer.byteLength(JSON.stringify(prefs), "utf8") < 512);
});

runTest("KH-VOI-PRF-05: Minimal DOM complexity budget (< 120 opening HTML tags)", function () {
  var html = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: "ar" });
  var tags = html.match(/<[a-zA-Z][^>]*>/g) || [];
  assert.ok(tags.length < 120, "Found " + tags.length + " opening tags");
});

runTest("KH-VOI-PRF-06: Lean JS module bundle footprint (< 30 KB raw source per module)", function () {
  assert.ok(fs.statSync(uiPath).size < 30 * 1024, "UI module too large: " + fs.statSync(uiPath).size);
  assert.ok(fs.statSync(statePath).size < 30 * 1024, "State module too large: " + fs.statSync(statePath).size);
});

runTest("KH-VOI-PRF-07: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/khealth-voice-input-ui.js') !== -1);
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/khealth-voice-input-state-service.js') !== -1);
});

runTest("KH-VOI-PRF-08: Touch-action manipulation eliminates 300ms mobile tap delay", function () {
  var idx = stylesCss.indexOf(".khealth-voice-touch-target");
  assert.ok(idx !== -1);
  assert.ok(stylesCss.slice(idx, idx + 280).indexOf("touch-action: manipulation") !== -1);
});

runTest("KH-VOI-PRF-09: Memory stability over 1,000 render cycles (< 25 MB heap delta)", function () {
  var before = process.memoryUsage().heapUsed;
  for (var i = 0; i < 1000; i++) {
    KHealthVoiceUI.renderKHealthVoiceShowcase({
      lang: i % 2 === 0 ? "ar" : "en",
      isListening: i % 2 === 0,
      selectedSymptoms: ["cough"]
    });
  }
  var deltaMb = (process.memoryUsage().heapUsed - before) / (1024 * 1024);
  assert.ok(deltaMb < 25, "Heap delta was " + deltaMb.toFixed(2) + " MB");
});

runTest("KH-VOI-PRF-10: High-speed Anti-XSS escaping throughput (> 10,000 ops/sec)", function () {
  var sample = '<script>alert("xss")</script> & "quote"';
  var ops = 10000;
  var t0 = Date.now();
  for (var i = 0; i < ops; i++) {
    KHealthVoiceUI.escapeHtml(sample);
  }
  var elapsed = Date.now() - t0;
  var opsPerSec = elapsed > 0 ? ops / (elapsed / 1000) : ops * 1000;
  assert.ok(opsPerSec > 10000, "Throughput was " + Math.round(opsPerSec) + " ops/sec");
});

runTest("KH-VOI-PRF-11: Instant AR <-> EN language switching render latency (< 5ms avg)", function () {
  var cycles = 40;
  var t0 = Date.now();
  for (var i = 0; i < cycles; i++) {
    KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: "ar" });
    KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: "en" });
  }
  var avg = (Date.now() - t0) / (cycles * 2);
  assert.ok(avg < 5.0, "Average language switch render was " + avg.toFixed(3) + "ms");
});

runTest("KH-VOI-PRF-12: Continuous stress load test (500 full render + audit cycles < 500ms)", function () {
  var t0 = Date.now();
  for (var i = 0; i < 500; i++) {
    var html = KHealthVoiceUI.renderKHealthVoiceShowcase({ lang: i % 2 === 0 ? "ar" : "en" });
    var audit = KHealthVoiceUI.auditKHealthVoiceUI(html);
    assert.strictEqual(audit.isCompliant, true);
  }
  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 500, "500 render + audit cycles took " + elapsed + "ms");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Voice Input Performance Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================\n");

if (passedCount !== totalCount) {
  process.exit(1);
} else {
  console.log("  ALL K HEALTH VOICE INPUT PERFORMANCE TESTS PASSED (100%).\n");
}
