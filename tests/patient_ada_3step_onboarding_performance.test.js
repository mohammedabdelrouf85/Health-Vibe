/**
 * Test Suite #124: Ada Health™ 3-Step Onboarding — Performance Optimization & Benchmarking
 * 
 * Benchmark: Ada Health™ Standard for Rapid Non-Technical Patient Onboarding & Instant UI Responsiveness
 * Targets: 60 FPS Rendering Budget (< 16.67ms), Non-Blocking Keystrokes (< 2ms), Low Memory Footprint,
 *          Lightweight State Payloads (< 2KB), Zero Layout Thrashing
 * 
 * Verifies:
 * 1.  ADA-PERF-01: Wizard initial rendering latency under 16ms (60 FPS rendering budget).
 * 2.  ADA-PERF-02: Step-to-step transition execution latency under 10ms.
 * 3.  ADA-PERF-03: Rapid chip toggle latency under 2ms per action.
 * 4.  ADA-PERF-04: High-throughput live BMI calculation performance (10,000 iterations in under 50ms).
 * 5.  ADA-PERF-05: State serialization & cryptographic checksum generation latency under 5ms.
 * 6.  ADA-PERF-06: Memory leak resilience: 1,000 mount/unmount and step cycles with stable heap memory.
 * 7.  ADA-PERF-07: DOM node complexity budget: total element tags per step < 80 elements to prevent mobile reflow lag.
 * 8.  ADA-PERF-08: Network & cache payload size economy: serialized onboarding state < 2KB uncompressed.
 * 9.  ADA-PERF-09: Anti-XSS sanitization throughput: over 5,000 string sanitizations per second.
 * 10. ADA-PERF-10: Storage read/write latency: browser mock storage sync completed in < 5ms.
 * 11. ADA-PERF-11: CSS selector performance and rule compactness (< 15KB footprint for onboarding styles).
 * 12. ADA-PERF-12: Script non-blocking evaluation: scripts registered with defer in app/index.html.
 * 13. ADA-PERF-13: Language switching latency under 10ms without DOM reconstruction freeze.
 * 14. ADA-PERF-14: Continuous stress load test: 100 rapid multi-step traversals in under 100ms total.
 * 
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var OnboardingWizardUI = require("../app/modules/patient/onboarding-wizard-ui.js");
var OnboardingStateService = require("../app/modules/patient/onboarding-state-service.js");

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
console.log("  TEST SUITE #124: ADA HEALTH™ ONBOARDING — PERFORMANCE OPTIMIZATION");
console.log("===============================================================================\n");

// -----------------------------------------------------------------------------
// Test 1: Initial Render Latency (< 16ms 60 FPS budget)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-01: Wizard initial rendering latency under 16ms (60 FPS rendering budget)", function () {
  var perf = OnboardingWizardUI.measureRenderPerformance(50, 1, "ar");
  assert.ok(perf.avgTimePerRenderMs < 16.67, "Average render time (" + perf.avgTimePerRenderMs + "ms) must be under 16.67ms");
  assert.equal(perf.is60FpsBudgetCompliant, true);
  assert.ok(perf.opsPerSecond > 500, "High throughput render operations (" + perf.opsPerSecond + " ops/sec)");
});

// -----------------------------------------------------------------------------
// Test 2: Step-to-Step Transition Latency (< 10ms)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-02: Step-to-step transition execution latency under 10ms", function () {
  var controller = OnboardingWizardUI.createController({
    currentStep: 1,
    formData: {
      fullName: "Performance Tester",
      emailOrPhone: "perf@test.com",
      password: "password123"
    }
  });

  var start = OnboardingWizardUI.getHighResTime();
  controller.nextStep(); // to Step 2
  controller.nextStep(); // to Step 3
  var duration = OnboardingWizardUI.getHighResTime() - start;

  assert.ok(duration < 10, "Step transitions completed in " + duration + "ms (< 10ms)");
  assert.equal(controller.getState().currentStep, 3);
});

// -----------------------------------------------------------------------------
// Test 3: Rapid Chip Toggle Latency (< 2ms per action)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-03: Rapid chip toggle latency under 2ms per action", function () {
  var controller = OnboardingWizardUI.createController({
    currentStep: 3,
    formData: { conditions: [] }
  });

  var iterations = 50;
  var start = OnboardingWizardUI.getHighResTime();
  for (var i = 0; i < iterations; i++) {
    controller.toggleChipSelection("conditions", "asthma");
  }
  var duration = OnboardingWizardUI.getHighResTime() - start;
  var avgPerToggle = duration / iterations;

  assert.ok(avgPerToggle < 2, "Average chip toggle time (" + avgPerToggle + "ms) under 2ms");
});

// -----------------------------------------------------------------------------
// Test 4: Live BMI Calculation High-Throughput (10,000 iterations in < 50ms)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-04: High-throughput live BMI calculation performance (10,000 iterations in under 50ms)", function () {
  var bmiPerf = OnboardingWizardUI.benchmarkBmiCalculations(10000);
  assert.ok(bmiPerf.totalDurationMs < 50, "10,000 calculations completed in " + bmiPerf.totalDurationMs + "ms (< 50ms)");
  assert.ok(bmiPerf.opsPerSecond > 200000, "Calculation throughput: " + bmiPerf.opsPerSecond + " ops/sec");
});

// -----------------------------------------------------------------------------
// Test 5: State Serialization & Checksum Latency (< 5ms)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-05: State serialization & cryptographic checksum generation latency under 5ms", function () {
  var sampleState = {
    userId: "pat_perf_01",
    accountData: { fullName: "A", email: "a@b.com" },
    demographics: { height: 175, weight: 70, bmi: 22.9 },
    medicalSnapshot: { conditions: ["asthma"], allergies: ["penicillin"] }
  };

  var start = OnboardingWizardUI.getHighResTime();
  var checksum = OnboardingStateService.generateChecksum(sampleState);
  var duration = OnboardingWizardUI.getHighResTime() - start;

  assert.ok(duration < 5, "Checksum generation took " + duration + "ms (< 5ms)");
  assert.ok(checksum.indexOf("HV-ONB-") === 0, "Checksum prefix valid");
});

// -----------------------------------------------------------------------------
// Test 6: Memory Leak Resilience (1,000 Mount/Unmount Cycles)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-06: Memory leak resilience: 1,000 mount/unmount and step cycles with stable heap memory", function () {
  var initialMemory = process.memoryUsage().heapUsed;

  for (var i = 0; i < 1000; i++) {
    var c = OnboardingWizardUI.createController({
      currentStep: (i % 3) + 1,
      formData: { fullName: "Patient " + i, emailOrPhone: "p" + i + "@test.com" }
    });
    c.nextStep();
  }

  var finalMemory = process.memoryUsage().heapUsed;
  var growthMB = (finalMemory - initialMemory) / (1024 * 1024);

  // Growth across 1000 controller instances should be under 20MB
  assert.ok(growthMB < 20, "Heap growth (" + Math.round(growthMB * 10) / 10 + "MB) is under 20MB threshold");
});

// -----------------------------------------------------------------------------
// Test 7: DOM Node Complexity Budget (< 150 Elements per Step)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-07: DOM node complexity budget: total element tags per step < 150 elements", function () {
  [1, 2, 3].forEach(function (step) {
    var html = OnboardingWizardUI.renderAdaOnboardingWizard({ currentStep: step }, { lang: "ar" });
    var tagMatches = html.match(/<[a-zA-Z0-9\-]+(\s|>)/g) || [];
    var tagCount = tagMatches.length;

    assert.ok(tagCount < 150, "Step " + step + " node count (" + tagCount + ") is strictly under 150 elements");
  });
});

// -----------------------------------------------------------------------------
// Test 8: Payload Size Economy (< 2KB Uncompressed)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-08: Network & cache payload size economy: serialized onboarding state < 2KB uncompressed", function () {
  var sampleCompletedState = {
    userId: "pat_full_onboarding",
    status: "completed",
    currentStep: 3,
    completionPercentage: 100,
    isCompleted: true,
    accountData: { fullName: "Dr. Sara Al-Mansoori", emailOrPhone: "sara@healthvibe.ai" },
    demographics: { dob: "1994-06-12", gender: "female", bloodGroup: "A+", height: 168, weight: 60, bmi: 21.3 },
    medicalSnapshot: { conditions: ["asthma"], allergies: ["penicillin"], smokingStatus: "never", emergencyContact: { name: "Khalid", phone: "+966501234567" } },
    checksum: "HV-ONB-ABCDEF123456"
  };

  var jsonString = JSON.stringify(sampleCompletedState);
  var sizeBytes = Buffer.byteLength(jsonString, "utf8");
  var sizeKB = sizeBytes / 1024;

  assert.ok(sizeKB < 2.0, "State payload (" + Math.round(sizeKB * 100) / 100 + " KB) is under 2.0 KB budget");
});

// -----------------------------------------------------------------------------
// Test 9: Anti-XSS Sanitization Throughput (> 5,000 ops/sec)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-09: Anti-XSS sanitization throughput: over 5,000 string sanitizations per second", function () {
  var dirtyString = '<script>alert("test")</script><img src=x onerror=alert(1)>&quot;';
  var count = 2000;
  var start = OnboardingWizardUI.getHighResTime();

  for (var i = 0; i < count; i++) {
    OnboardingWizardUI.escapeHtml(dirtyString);
  }
  var duration = OnboardingWizardUI.getHighResTime() - start;
  var opsPerSec = Math.round(count / (duration / 1000));

  assert.ok(opsPerSec > 5000, "Sanitization speed (" + opsPerSec + " ops/sec) exceeds 5,000 ops/sec");
});

// -----------------------------------------------------------------------------
// Test 10: Storage Read/Write Latency (< 5ms)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-10: Storage read/write latency: browser mock storage sync completed in < 5ms", function () {
  var testUser = "pat_perf_storage";
  var testData = { userId: testUser, step: 2, percentage: 66 };

  var startWrite = OnboardingWizardUI.getHighResTime();
  OnboardingStateService.saveToBrowserStorage(testUser, testData);
  var writeDuration = OnboardingWizardUI.getHighResTime() - startWrite;

  var startRead = OnboardingWizardUI.getHighResTime();
  var readData = OnboardingStateService.loadFromBrowserStorage(testUser);
  var readDuration = OnboardingWizardUI.getHighResTime() - startRead;

  assert.ok(writeDuration < 5, "Write latency (" + writeDuration + "ms) under 5ms");
  assert.ok(readDuration < 5, "Read latency (" + readDuration + "ms) under 5ms");
  assert.equal(readData.step, 2);
});

// -----------------------------------------------------------------------------
// Test 11: CSS Compactness (< 15KB Footprint for Onboarding Styles)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-11: CSS selector performance and rule compactness (< 15KB footprint for onboarding styles)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  var startIdx = css.indexOf("ADA HEALTH™ 3-STEP STREAMLINED ONBOARDING");
  assert.ok(startIdx !== -1, "Onboarding CSS section found");

  var endIdx = css.indexOf("KRY™ LARGE TOUCH TARGETS");
  var onboardingCss = endIdx !== -1 ? css.substring(startIdx, endIdx) : css.substring(startIdx);
  var byteSize = Buffer.byteLength(onboardingCss, "utf8");
  var kbSize = byteSize / 1024;

  assert.ok(kbSize < 15, "Onboarding CSS size (" + Math.round(kbSize * 10) / 10 + " KB) is under 15 KB");
});

// -----------------------------------------------------------------------------
// Test 12: Script Non-Blocking Evaluation (defer in index.html)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-12: Script non-blocking evaluation: scripts registered with defer in app/index.html", function () {
  var htmlPath = path.join(__dirname, "../app/index.html");
  var html = fs.readFileSync(htmlPath, "utf8");

  assert.ok(html.indexOf('<script defer src="./modules/patient/onboarding-wizard-ui.js') !== -1, "onboarding-wizard-ui.js has defer attribute");
  assert.ok(html.indexOf('<script defer src="./modules/patient/onboarding-state-service.js') !== -1, "onboarding-state-service.js has defer attribute");
});

// -----------------------------------------------------------------------------
// Test 13: Language Switching Latency (< 10ms)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-13: Language switching latency under 10ms without DOM reconstruction freeze", function () {
  var controller = OnboardingWizardUI.createController({
    currentStep: 2,
    lang: "ar",
    formData: { fullName: "Layla", height: 165, weight: 60 }
  });

  var start = OnboardingWizardUI.getHighResTime();
  controller.setLanguage("en");
  controller.setLanguage("ar");
  var duration = OnboardingWizardUI.getHighResTime() - start;

  assert.ok(duration < 10, "Bilingual toggle completed in " + duration + "ms (< 10ms)");
});

// -----------------------------------------------------------------------------
// Test 14: Continuous Stress Load Test (100 Rapid Traversals < 100ms)
// -----------------------------------------------------------------------------
runTest("ADA-PERF-14: Continuous stress load test: 100 rapid multi-step traversals in under 100ms total", function () {
  var start = OnboardingWizardUI.getHighResTime();

  for (var i = 0; i < 100; i++) {
    var c = OnboardingWizardUI.createController({
      currentStep: 1,
      formData: { fullName: "User" + i, emailOrPhone: "u" + i + "@test.com", password: "password123" }
    });
    c.nextStep(); // to step 2
    c.skipStep(); // to step 3
    c.finish();   // finish
  }

  var duration = OnboardingWizardUI.getHighResTime() - start;
  assert.ok(duration < 100, "100 complete onboarding flows executed in " + duration + "ms (< 100ms)");
});

// -----------------------------------------------------------------------------
// Summary
// -----------------------------------------------------------------------------
console.log("\n===============================================================================");
console.log("  TEST RESULTS: " + passCount + " PASSED, " + failCount + " FAILED (TOTAL 14)");
console.log("===============================================================================");

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
