/**
 * Health Vibe AI - Practo™ Unified In-App Notification Center
 * Test Suite #169: Performance Optimization & Lightweight Rendering Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var PractoNotificationUI = require("../app/modules/patient/practo-notification-center-ui.js");
var PractoNotificationStateService = require("../app/modules/patient/practo-notification-center-state-service.js");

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
console.log("  TEST SUITE #169: PRACTO™ NOTIFICATION CENTER — PERFORMANCE OPTIMIZATION");
console.log("===============================================================================\n");

var patientA = { id: "PAT-EGY-PNTF-PRF-001", role: "patient" };
var appDir = path.join(__dirname, "../app");
var uiPath = path.join(appDir, "modules/patient/practo-notification-center-ui.js");
var statePath = path.join(appDir, "modules/patient/practo-notification-center-state-service.js");
var stylesCss = fs.readFileSync(path.join(appDir, "styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(appDir, "index.html"), "utf8");

runTest("PRACTO-NTF-PRF-01: Initial showcase rendering latency under 16ms (60 FPS budget)", function () {
  var t0 = Date.now();
  var html = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "ar" });
  var elapsed = Date.now() - t0;
  assert.ok(html.length > 500);
  assert.ok(elapsed < 16, "Initial render took " + elapsed + "ms");
});

runTest("PRACTO-NTF-PRF-02: Rapid bell & filter rendering latency under 2ms avg", function () {
  var iterations = 50;
  var t0 = Date.now();
  for (var i = 0; i < iterations; i++) {
    PractoNotificationUI.renderNotificationBell({ lang: "ar", unreadCount: i % 5, isOpen: i % 2 === 0 });
    PractoNotificationUI.renderNotificationFilters({ lang: "ar", activeFilter: "all" });
  }
  var avg = (Date.now() - t0) / (iterations * 2);
  assert.ok(avg < 2.0, "Average render latency was " + avg.toFixed(3) + "ms");
});

runTest("PRACTO-NTF-PRF-03: High-throughput notification state updates (500 pushes < 500ms)", function () {
  PractoNotificationStateService.resetState();
  PractoNotificationStateService.initializeNotificationState(patientA.id, {}, patientA);

  var t0 = Date.now();
  for (var i = 0; i < 500; i++) {
    PractoNotificationStateService.pushNotification(patientA.id, {
      id: "N-" + i,
      category: i % 2 === 0 ? "doctor_review" : "report",
      titleAr: "إشعار رقم " + i
    }, patientA);
  }
  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 500, "500 pushes took " + elapsed + "ms");
});

runTest("PRACTO-NTF-PRF-04: Compact serialized empty state & preferences payloads (< 512 bytes)", function () {
  PractoNotificationStateService.resetState();
  var state = PractoNotificationStateService.initializeNotificationState(patientA.id, {}, patientA);
  var prefs = PractoNotificationStateService.getUserPreferences(patientA.id, patientA);

  assert.ok(Buffer.byteLength(JSON.stringify(state), "utf8") < 512);
  assert.ok(Buffer.byteLength(JSON.stringify(prefs), "utf8") < 512);
});

runTest("PRACTO-NTF-PRF-05: Minimal DOM complexity budget (< 120 opening HTML tags)", function () {
  var html = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "ar" });
  var tags = html.match(/<[a-zA-Z][^>]*>/g) || [];
  assert.ok(tags.length < 120, "Found " + tags.length + " opening tags");
});

runTest("PRACTO-NTF-PRF-06: Lean JS module bundle footprint (< 30 KB raw source per module)", function () {
  assert.ok(fs.statSync(uiPath).size < 30 * 1024);
  assert.ok(fs.statSync(statePath).size < 30 * 1024);
});

runTest("PRACTO-NTF-PRF-07: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/practo-notification-center-ui.js') !== -1);
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/practo-notification-center-state-service.js') !== -1);
});

runTest("PRACTO-NTF-PRF-08: Touch-action manipulation eliminates 300ms mobile tap delay", function () {
  var idx = stylesCss.indexOf(".practo-notif-touch-target");
  assert.ok(idx !== -1);
  assert.ok(stylesCss.slice(idx, idx + 280).indexOf("touch-action: manipulation") !== -1);
});

runTest("PRACTO-NTF-PRF-09: Memory stability over 1,000 render cycles (< 25 MB heap delta)", function () {
  var before = process.memoryUsage().heapUsed;
  for (var i = 0; i < 1000; i++) {
    PractoNotificationUI.renderPractoNotificationShowcase({
      lang: i % 2 === 0 ? "ar" : "en",
      isOpen: i % 2 === 0
    });
  }
  var deltaMb = (process.memoryUsage().heapUsed - before) / (1024 * 1024);
  assert.ok(deltaMb < 25, "Heap delta was " + deltaMb.toFixed(2) + " MB");
});

runTest("PRACTO-NTF-PRF-10: High-speed Anti-XSS escaping throughput (> 10,000 ops/sec)", function () {
  var sample = '<script>alert("xss")</script> & "quote"';
  var ops = 10000;
  var t0 = Date.now();
  for (var i = 0; i < ops; i++) {
    PractoNotificationUI.escapeHtml(sample);
  }
  var elapsed = Date.now() - t0;
  var opsPerSec = elapsed > 0 ? ops / (elapsed / 1000) : ops * 1000;
  assert.ok(opsPerSec > 10000, "Throughput was " + Math.round(opsPerSec) + " ops/sec");
});

runTest("PRACTO-NTF-PRF-11: Instant AR <-> EN language switching render latency (< 5ms avg)", function () {
  var cycles = 40;
  var t0 = Date.now();
  for (var i = 0; i < cycles; i++) {
    PractoNotificationUI.renderPractoNotificationShowcase({ lang: "ar" });
    PractoNotificationUI.renderPractoNotificationShowcase({ lang: "en" });
  }
  var avg = (Date.now() - t0) / (cycles * 2);
  assert.ok(avg < 5.0, "Average language switch render was " + avg.toFixed(3) + "ms");
});

runTest("PRACTO-NTF-PRF-12: Continuous stress load test (500 full render + audit cycles < 500ms)", function () {
  var t0 = Date.now();
  for (var i = 0; i < 500; i++) {
    var html = PractoNotificationUI.renderPractoNotificationShowcase({ lang: i % 2 === 0 ? "ar" : "en" });
    var audit = PractoNotificationUI.auditPractoNotifUI(html);
    assert.strictEqual(audit.isCompliant, true);
  }
  var elapsed = Date.now() - t0;
  assert.ok(elapsed < 500, "500 render + audit cycles took " + elapsed + "ms");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Notification Center Performance Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================\n");

if (passedCount !== totalCount) {
  process.exit(1);
} else {
  console.log("  ALL PRACTO NOTIFICATION CENTER PERFORMANCE TESTS PASSED (100%).\n");
}
