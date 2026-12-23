/**
 * HealthVibe — Clinical Reporting Platform & Patient Mobile Experience
 * Test Suite #130: Buoy Health™ Step Progress Bar & Clinical Assessment Triage
 * 
 * Benchmark: Buoy Health (Buoy™ AI Clinical Triage & Symptom Intake Standard)
 * Priority: P2 High Priority | Product / Frontend | Frontend Implementation
 * 
 * Verifies:
 * 1.  BUOY-STP-01: Module exports all clinical steps catalogs, calculation helpers, and renderers.
 * 2.  BUOY-STP-02: Dynamic progress percentage calculation (Step 1 = 25%, Step 2 = 50%, Step 3 = 75%, Step 4 = 100%).
 * 3.  BUOY-STP-03: Estimated time remaining calculation accurately updates to mitigate form abandonment.
 * 4.  BUOY-STP-04: Step counter format formatting ("الخطوة 2 من 4" in Arabic RTL, "Step 2 of 4" in English LTR).
 * 5.  BUOY-STP-05: Stepper segmented nodes rendering (marks past steps completed with checkmark, active step with aria-current="step").
 * 6.  BUOY-STP-06: WAI-ARIA 1.2 progressbar semantics (role="progressbar", aria-valuenow, aria-valuemin, aria-valuemax, aria-valuetext).
 * 7.  BUOY-STP-07: Abandonment mitigation notice renders reassuring clinical message to keep patients engaged.
 * 8.  BUOY-STP-08: Sticky mobile progress header renders compact counter, mini progress line, and back button.
 * 9.  BUOY-STP-09: Assessment card rendering matches current step with interactive chips and nav buttons (min-height 48px).
 * 10. BUOY-STP-10: BiDi isolation (<bdi>) on step counters, percentages, and time estimates preventing reversed digits.
 * 11. BUOY-STP-11: Strict Anti-XSS sanitization on custom titles, labels, and notices.
 * 12. BUOY-STP-12: Responsive CSS verification in app/styles.css (.buoy-progress-wrapper, .buoy-progress-bar-fill, mobile media query).
 * 13. BUOY-STP-13: Full 4-step progressive state transitions simulation (Step 1 -> 2 -> 3 -> 4) updates percentage from 25% to 100%.
 * 14. BUOY-STP-14: Automated usability & accessibility audit achieves 100% compliant rating across rendered components.
 * 
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var BuoyStepProgressUI = require("../app/modules/patient/buoy-step-progress-ui.js");
var i18n = require("../app/i18n.js");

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
console.log("  TEST SUITE #130: BUOY HEALTH™ STEP PROGRESS BAR & FRONTEND IMPLEMENTATION");
console.log("===============================================================================\n");

// ---------------------------------------------------------------------------
// TEST 1: BUOY-STP-01
// ---------------------------------------------------------------------------
runTest("BUOY-STP-01: Module exports all clinical steps catalogs, calculation helpers, and renderers", function () {
  assert.ok(BuoyStepProgressUI, "BuoyStepProgressUI module must be exported");
  assert.ok(Array.isArray(BuoyStepProgressUI.BUOY_CLINICAL_STEPS), "BUOY_CLINICAL_STEPS must be an array");
  assert.strictEqual(BuoyStepProgressUI.BUOY_CLINICAL_STEPS.length, 4, "Must define exactly 4 triage steps");
  assert.strictEqual(typeof BuoyStepProgressUI.calculateProgress, "function", "calculateProgress must be a function");
  assert.strictEqual(typeof BuoyStepProgressUI.renderStepProgressBar, "function", "renderStepProgressBar must be a function");
  assert.strictEqual(typeof BuoyStepProgressUI.renderStickyMobileProgressHeader, "function", "renderStickyMobileProgressHeader must be a function");
  assert.strictEqual(typeof BuoyStepProgressUI.renderAssessmentStepCard, "function", "renderAssessmentStepCard must be a function");
  assert.strictEqual(typeof BuoyStepProgressUI.renderBuoyProgressShowcase, "function", "renderBuoyProgressShowcase must be a function");
  assert.strictEqual(typeof BuoyStepProgressUI.auditStepProgress, "function", "auditStepProgress must be a function");
});

// ---------------------------------------------------------------------------
// TEST 2: BUOY-STP-02
// ---------------------------------------------------------------------------
runTest("BUOY-STP-02: Dynamic progress percentage calculation (Step 1 = 25%, Step 2 = 50%, Step 3 = 75%, Step 4 = 100%)", function () {
  var p1 = BuoyStepProgressUI.calculateProgress(1, 4);
  assert.strictEqual(p1.percentage, 25, "Step 1 of 4 must be 25%");
  assert.strictEqual(p1.isFirstStep, true);
  assert.strictEqual(p1.isComplete, false);

  var p2 = BuoyStepProgressUI.calculateProgress(2, 4);
  assert.strictEqual(p2.percentage, 50, "Step 2 of 4 must be 50%");

  var p3 = BuoyStepProgressUI.calculateProgress(3, 4);
  assert.strictEqual(p3.percentage, 75, "Step 3 of 4 must be 75%");

  var p4 = BuoyStepProgressUI.calculateProgress(4, 4);
  assert.strictEqual(p4.percentage, 100, "Step 4 of 4 must be 100%");
  assert.strictEqual(p4.isLastStep, true);
  assert.strictEqual(p4.isComplete, true);
});

// ---------------------------------------------------------------------------
// TEST 3: BUOY-STP-03
// ---------------------------------------------------------------------------
runTest("BUOY-STP-03: Estimated time remaining calculation accurately updates to mitigate form abandonment", function () {
  var p1 = BuoyStepProgressUI.calculateProgress(1, 4);
  assert.strictEqual(p1.remainingMins, 4, "Step 1 remaining time should be ~4 mins");

  var p2 = BuoyStepProgressUI.calculateProgress(2, 4);
  assert.strictEqual(p2.remainingMins, 3, "Step 2 remaining time should be ~3 mins");

  var p3 = BuoyStepProgressUI.calculateProgress(3, 4);
  assert.strictEqual(p3.remainingMins, 2, "Step 3 remaining time should be ~2 mins");

  var p4 = BuoyStepProgressUI.calculateProgress(4, 4);
  assert.strictEqual(p4.remainingMins, 1, "Step 4 remaining time should be ~1 min");
});

// ---------------------------------------------------------------------------
// TEST 4: BUOY-STP-04
// ---------------------------------------------------------------------------
runTest("BUOY-STP-04: Step counter format formatting ('الخطوة 2 من 4' in Arabic RTL, 'Step 2 of 4' in English LTR)", function () {
  var htmlAr = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 2, lang: "ar" });
  assert.ok(htmlAr.indexOf("الخطوة 2 من 4") !== -1, "Arabic mode must output: الخطوة 2 من 4");
  assert.ok(htmlAr.indexOf("50%</span>") !== -1 || htmlAr.indexOf("50%</bdi>") !== -1, "Arabic mode must output 50%");
  assert.ok(htmlAr.indexOf("مكتمل") !== -1, "Arabic mode must output: مكتمل");

  var htmlEn = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 2, lang: "en" });
  assert.ok(htmlEn.indexOf("Step 2 of 4") !== -1, "English mode must output: Step 2 of 4");
  assert.ok(htmlEn.indexOf("Completed") !== -1, "English mode must output: Completed");
});

// ---------------------------------------------------------------------------
// TEST 5: BUOY-STP-05
// ---------------------------------------------------------------------------
runTest("BUOY-STP-05: Stepper segmented nodes rendering (marks past steps completed with checkmark, active step with aria-current='step')", function () {
  var html = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 2, lang: "ar" });

  // Step 1 should be completed
  assert.ok(html.indexOf("buoy-node-completed") !== -1, "Past step must have buoy-node-completed class");
  assert.ok(html.indexOf("buoy-node-check") !== -1, "Completed step must render checkmark");

  // Step 2 should be active with aria-current="step"
  assert.ok(html.indexOf("buoy-node-active") !== -1, "Current step must have buoy-node-active class");
  assert.ok(html.indexOf('aria-current="step"') !== -1, "Current step must carry aria-current='step'");

  // Step 3 & 4 should be upcoming/disabled
  assert.ok(html.indexOf("buoy-node-upcoming") !== -1, "Future steps must have buoy-node-upcoming class");
  assert.ok(html.indexOf("disabled") !== -1, "Future steps buttons must be disabled");
});

// ---------------------------------------------------------------------------
// TEST 6: BUOY-STP-06
// ---------------------------------------------------------------------------
runTest("BUOY-STP-06: WAI-ARIA 1.2 progressbar semantics (role='progressbar', aria-valuenow, aria-valuemin, aria-valuemax, aria-valuetext)", function () {
  var html = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 2, lang: "ar" });

  assert.ok(html.indexOf('role="progressbar"') !== -1, "Must declare role='progressbar'");
  assert.ok(html.indexOf('aria-valuenow="50"') !== -1, "Must declare aria-valuenow='50' for step 2");
  assert.ok(html.indexOf('aria-valuemin="0"') !== -1, "Must declare aria-valuemin='0'");
  assert.ok(html.indexOf('aria-valuemax="100"') !== -1, "Must declare aria-valuemax='100'");
  assert.ok(html.indexOf('aria-valuetext=') !== -1, "Must declare aria-valuetext for screen readers");
});

// ---------------------------------------------------------------------------
// TEST 7: BUOY-STP-07
// ---------------------------------------------------------------------------
runTest("BUOY-STP-07: Abandonment mitigation notice renders reassuring clinical message to keep patients engaged", function () {
  var htmlAr = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 2, lang: "ar" });
  assert.ok(htmlAr.indexOf("buoy-abandonment-notice") !== -1, "Must render abandonment notice container");
  assert.ok(htmlAr.indexOf("تقييم سريري موجز في 4 خطوات") !== -1, "Arabic notice must reassure patient about brevity");

  var htmlEn = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 2, lang: "en" });
  assert.ok(htmlEn.indexOf("Short 4-step assessment tailored to your symptoms") !== -1, "English notice must reassure patient about brevity");
});

// ---------------------------------------------------------------------------
// TEST 8: BUOY-STP-08
// ---------------------------------------------------------------------------
runTest("BUOY-STP-08: Sticky mobile progress header renders compact counter, mini progress line, and back button", function () {
  var mobileHeader = BuoyStepProgressUI.renderStickyMobileProgressHeader({ currentStep: 3, lang: "ar" });

  assert.ok(mobileHeader.indexOf("buoy-sticky-mobile-header") !== -1, "Must include sticky mobile header class");
  assert.ok(mobileHeader.indexOf("الخطوة 3 من 4") !== -1, "Must output step 3 counter");
  assert.ok(mobileHeader.indexOf("75%") !== -1, "Must output 75% progress");
  assert.ok(mobileHeader.indexOf("buoy-sticky-progress-line") !== -1, "Must include mini progress line");
  assert.ok(mobileHeader.indexOf("width: 75%;") !== -1, "Progress fill width must be 75%");
});

// ---------------------------------------------------------------------------
// TEST 9: BUOY-STP-09
// ---------------------------------------------------------------------------
runTest("BUOY-STP-09: Assessment card rendering matches current step with interactive chips and nav buttons (min-height 48px)", function () {
  var cardHtml = BuoyStepProgressUI.renderAssessmentStepCard(1, { lang: "ar" });

  assert.ok(cardHtml.indexOf("buoy-card-container") !== -1, "Must render card container");
  assert.ok(cardHtml.indexOf("buoy_btn_next") !== -1, "Must render next navigation button");
  assert.ok(cardHtml.indexOf("buoy_btn_prev") !== -1, "Must render prev navigation button");
  assert.ok(cardHtml.indexOf("disabled") !== -1, "Prev button must be disabled on step 1");
  assert.ok(cardHtml.indexOf("buoy-nav-btn") !== -1, "Buttons must have buoy-nav-btn class");

  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");
  assert.ok(css.indexOf(".buoy-nav-btn") !== -1);
  assert.ok(css.indexOf("min-height: 48px") !== -1, "Buttons must satisfy >= 48px touch standard");
});

// ---------------------------------------------------------------------------
// TEST 10: BUOY-STP-10
// ---------------------------------------------------------------------------
runTest("BUOY-STP-10: BiDi isolation (<bdi>) on step counters, percentages, and time estimates preventing reversed digits", function () {
  var html = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 2, lang: "ar" });

  assert.ok(html.indexOf("<bdi>الخطوة 2 من 4</bdi>") !== -1, "Step counter must be wrapped in <bdi>");
  assert.ok(html.indexOf("<bdi>50%</bdi>") !== -1, "Percentage must be wrapped in <bdi>");
  assert.ok(html.indexOf("<bdi>متبقي حوالي 3 دقيقة</bdi>") !== -1, "Time estimate must be wrapped in <bdi>");
});

// ---------------------------------------------------------------------------
// TEST 11: BUOY-STP-11
// ---------------------------------------------------------------------------
runTest("BUOY-STP-11: Strict Anti-XSS sanitization on custom titles, labels, and notices", function () {
  var dirtySteps = [
    {
      step: 1,
      titleAr: 'عَرَض <script>alert("XSS")</script>',
      titleEn: 'Symptom <img src=x onerror=alert(1)>',
      descAr: 'شرح "مقتبس" و <bdi>',
      descEn: 'Desc "quoted"'
    }
  ];

  var html = BuoyStepProgressUI.renderStepProgressBar({
    currentStep: 1,
    steps: dirtySteps,
    lang: "ar"
  });

  assert.strictEqual(html.indexOf("<script>"), -1, "Raw <script> must be neutralized");
  assert.strictEqual(html.indexOf('alert("XSS")'), -1, "Payload content must be neutralized");
  assert.ok(html.indexOf("&lt;script&gt;") !== -1, "Script tags must be entity escaped");
});

// ---------------------------------------------------------------------------
// TEST 12: BUOY-STP-12
// ---------------------------------------------------------------------------
runTest("BUOY-STP-12: Responsive CSS verification in app/styles.css (.buoy-progress-wrapper, .buoy-progress-bar-fill, mobile media query)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf("BUOY HEALTH™ STEP PROGRESS BAR") !== -1, "CSS section header must be present");
  assert.ok(css.indexOf(".buoy-progress-wrapper") !== -1, "Must define .buoy-progress-wrapper");
  assert.ok(css.indexOf(".buoy-progress-track") !== -1, "Must define .buoy-progress-track");
  assert.ok(css.indexOf(".buoy-progress-bar-fill") !== -1, "Must define .buoy-progress-bar-fill");
  assert.ok(css.indexOf(".buoy-sticky-mobile-header") !== -1, "Must define .buoy-sticky-mobile-header");
  assert.ok(css.indexOf("position: sticky") !== -1, "Mobile header must be sticky");
  assert.ok(css.indexOf(".buoy-node-active") !== -1, "Must define active node state");
});

// ---------------------------------------------------------------------------
// TEST 13: BUOY-STP-13
// ---------------------------------------------------------------------------
runTest("BUOY-STP-13: Full 4-step progressive state transitions simulation (Step 1 -> 2 -> 3 -> 4) updates percentage from 25% to 100%", function () {
  for (var s = 1; s <= 4; s++) {
    var showcase = BuoyStepProgressUI.renderBuoyProgressShowcase({ currentStep: s, lang: "ar" });
    var expectedPct = s * 25;

    assert.ok(showcase.indexOf('aria-valuenow="' + expectedPct + '"') !== -1, "Step " + s + " must render aria-valuenow='" + expectedPct + "'");
    assert.ok(showcase.indexOf("width: " + expectedPct + "%;") !== -1, "Step " + s + " must set width: " + expectedPct + "%");
  }
});

// ---------------------------------------------------------------------------
// TEST 14: BUOY-STP-14
// ---------------------------------------------------------------------------
runTest("BUOY-STP-14: Automated usability & accessibility audit achieves 100% compliant rating across rendered components", function () {
  var showcaseHtml = BuoyStepProgressUI.renderBuoyProgressShowcase({ currentStep: 2, lang: "ar" });
  var audit = BuoyStepProgressUI.auditStepProgress(showcaseHtml);

  assert.strictEqual(audit.isCompliant, true, "Showcase must pass 100% accessibility compliance");
  assert.strictEqual(audit.score, 100, "Audit score must be 100%");
  assert.strictEqual(audit.failures.length, 0, "There must be 0 audit failures");
  assert.ok(audit.passedChecks.indexOf("ROLE_PROGRESSBAR_PRESENT") !== -1);
  assert.ok(audit.passedChecks.indexOf("ARIA_VALUENOW_PRESENT") !== -1);
  assert.ok(audit.passedChecks.indexOf("ARIA_CURRENT_STEP_PRESENT") !== -1);
  assert.ok(audit.passedChecks.indexOf("BIDI_ISOLATION_PRESENT") !== -1);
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

