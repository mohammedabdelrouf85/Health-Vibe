/**
 * Health Vibe AI - Ada Health™ Text-to-Speech (TTS) Voice Reader
 * Test Suite #159: Performance Optimization & Lightweight Rendering Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var AdaTtsVoiceUI = require("../app/modules/patient/ada-tts-voice-ui.js");
var AdaTtsStateService = require("../app/modules/patient/ada-tts-voice-state-service.js");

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
console.log("  TEST SUITE #159: ADA HEALTH™ TTS VOICE READER — PERFORMANCE OPTIMIZATION");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-TTS-PRF-001", role: "patient" };
var appDir = path.join(__dirname, "../app");
var uiPath = path.join(appDir, "modules/patient/ada-tts-voice-ui.js");
var statePath = path.join(appDir, "modules/patient/ada-tts-voice-state-service.js");
var stylesCss = fs.readFileSync(path.join(appDir, "styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(appDir, "index.html"), "utf8");

runTest("ADA-TTS-PRF-01: Initial showcase rendering latency under 16ms (60 FPS budget)", function () {
  var t0 = Date.now();
  var html = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "ar" });
  var elapsed = Date.now() - t0;
  assert.ok(html.length > 500);
  assert.ok(elapsed < 16, "Initial render took " + elapsed + "ms");
});

runTest("ADA-TTS-PRF-02: Rapid listen button & control bar render latency under 2ms avg", function () {
  var iterations = 50;
  var t0 = Date.now();
  for (var i = 0; i < iterations; i++) {
    AdaTtsVoiceUI.renderTtsListenButton({ id: "question", lang: "ar", isActive: i % 2 === 0 });
    AdaTtsVoiceUI.renderTtsControlBar({ lang: "ar", rate: 1.0, isSpeaking: i % 2 === 0 });
  }
  var avg = (Date.now() - t0) / (iterations * 2);
  assert.ok(avg < 2.0, "Average render latency was " + avg.toFixed(3) + "ms");
});

runTest("ADA-TTS-PRF-03: High-throughput playback state persistence (1,000 records < 350ms)", function () {
  AdaTtsStateService.resetState();
  AdaTtsStateService.initializeTtsState(patientA.id, { activeLang: "ar" }, patientA);

  var t0 = Date.now();
  for (var i = 0; i < 1000; i++) {
    AdaTtsStateService.recordTtsPlayback(patientA.id, {
      contentId: i % 2 === 0 ? "question" : "report",
      playbackRate: i % 3 === 0 ? 0.75 : 1.0
    }, patientA);
  }
  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 350, "1,000 updates took " + elapsed + "ms");
});

runTest("ADA-TTS-PRF-04: Compact serialized state & preferences payloads (< 1.5 KB / < 512 bytes)", function () {
  AdaTtsStateService.resetState();
  var state = AdaTtsStateService.initializeTtsState(patientA.id, { activeLang: "ar" }, patientA);
  var prefs = AdaTtsStateService.getUserPreferences(patientA.id, patientA);

  assert.ok(Buffer.byteLength(JSON.stringify(state), "utf8") < 1536);
  assert.ok(Buffer.byteLength(JSON.stringify(prefs), "utf8") < 512);
});

runTest("ADA-TTS-PRF-05: Minimal DOM complexity budget (< 120 opening HTML tags)", function () {
  var html = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "ar" });
  var tags = html.match(/<[a-zA-Z][^>]*>/g) || [];
  assert.ok(tags.length < 120, "Found " + tags.length + " opening tags");
});

runTest("ADA-TTS-PRF-06: Lean JS module bundle footprint (< 30 KB raw source per module)", function () {
  assert.ok(fs.statSync(uiPath).size < 30 * 1024, "UI module too large: " + fs.statSync(uiPath).size);
  assert.ok(fs.statSync(statePath).size < 30 * 1024, "State module too large: " + fs.statSync(statePath).size);
});

runTest("ADA-TTS-PRF-07: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/ada-tts-voice-ui.js') !== -1);
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/ada-tts-voice-state-service.js') !== -1);
});

runTest("ADA-TTS-PRF-08: Touch-action manipulation eliminates 300ms mobile tap delay", function () {
  var idx = stylesCss.indexOf(".ada-tts-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("touch-action: manipulation") !== -1);
});

runTest("ADA-TTS-PRF-09: Memory stability over 1,000 render cycles (< 25 MB heap delta)", function () {
  var before = process.memoryUsage().heapUsed;
  for (var i = 0; i < 1000; i++) {
    AdaTtsVoiceUI.renderAdaTtsShowcase({
      lang: i % 2 === 0 ? "ar" : "en",
      rate: i % 3 === 0 ? 0.75 : 1.0,
      isSpeaking: i % 2 === 0
    });
  }
  var deltaMb = (process.memoryUsage().heapUsed - before) / (1024 * 1024);
  assert.ok(deltaMb < 25, "Heap delta was " + deltaMb.toFixed(2) + " MB");
});

runTest("ADA-TTS-PRF-10: High-speed Anti-XSS escaping throughput (> 10,000 ops/sec)", function () {
  var sample = '<script>alert("xss")</script> & "quote" \'test\'';
  var ops = 10000;
  var t0 = Date.now();
  for (var i = 0; i < ops; i++) {
    AdaTtsVoiceUI.escapeHtml(sample);
  }
  var elapsed = Date.now() - t0;
  var opsPerSec = elapsed > 0 ? ops / (elapsed / 1000) : ops * 1000;
  assert.ok(opsPerSec > 10000, "Throughput was " + Math.round(opsPerSec) + " ops/sec");
});

runTest("ADA-TTS-PRF-11: Instant AR <-> EN language switching render latency (< 5ms avg)", function () {
  var cycles = 40;
  var t0 = Date.now();
  for (var i = 0; i < cycles; i++) {
    AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "ar" });
    AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: "en" });
  }
  var avg = (Date.now() - t0) / (cycles * 2);
  assert.ok(avg < 5.0, "Average language switch render was " + avg.toFixed(3) + "ms");
});

runTest("ADA-TTS-PRF-12: Continuous stress load test (500 full render + audit cycles < 500ms)", function () {
  var t0 = Date.now();
  for (var i = 0; i < 500; i++) {
    var html = AdaTtsVoiceUI.renderAdaTtsShowcase({ lang: i % 2 === 0 ? "ar" : "en" });
    var audit = AdaTtsVoiceUI.auditAdaTtsUI(html);
    assert.strictEqual(audit.isCompliant, true);
  }
  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 500, "500 render + audit cycles took " + elapsed + "ms");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe TTS Performance Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================\n");

if (passedCount !== totalCount) {
  process.exit(1);
} else {
  console.log("  ALL ADA HEALTH TTS PERFORMANCE TESTS PASSED (100%).\n");
}
