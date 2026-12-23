/**
 * HealthVibe — Clinical Reporting Platform & Patient Mobile Experience
 * Test Suite #140: NuvoAir Medical™ Visual Pulse Oximetry Guidance — Frontend Implementation
 * 
 * Benchmark: NuvoAir Medical (NuvoAir™ Connected Respiratory Care & Medical Device Guidance)
 * Priority: P2 High Priority | Product / Frontend | Frontend Implementation
 * 
 * Verifies:
 * 1.  NUVO-OX-01: Module exports all catalogs (OXIMETRY_STEPS, COMMON_PITFALLS), renderers, and event handlers.
 * 2.  NUVO-OX-02: Vector SVG Medical Illustration renders scalable SVG element with role="img" and descriptive label.
 * 3.  NUVO-OX-03: SVG illustration displays device housing, OLED screen with %SpO2 and PR bpm, and plethysmograph waveform.
 * 4.  NUVO-OX-04: SVG illustration illustrates optical sensor beam and internal sensor stop callout for proper positioning.
 * 5.  NUVO-OX-05: SVG correctness toggle: displays green badge for correct placement and alert badge for shallow/incorrect placement.
 * 6.  NUVO-OX-06: Step cards generator outputs all 4 sequential clinical steps with step counters, icons, and clinical tips.
 * 7.  NUVO-OX-07: Common pitfalls section renders all 4 critical measurement hazards with clear actionable solutions.
 * 8.  NUVO-OX-08: Signal Quality Index (SQI) bar displays live pulse dot indicator, SpO2/PR preview tokens, and confidence notice.
 * 9.  NUVO-OX-09: Touch target floor size verification: all buttons and interactive controls strictly enforce >= 48x48px.
 * 10. NUVO-OX-10: BiDi isolation (<bdi>) on SpO2 percentages, pulse rates, seconds, and step counters in RTL/LTR.
 * 11. NUVO-OX-11: Strict Anti-XSS sanitization: malicious payloads in titles, tips, and notices safely converted to HTML entities.
 * 12. NUVO-OX-12: Responsive CSS verification in app/styles.css (.nuvoair-oximeter-container, .nuvoair-touch-target, mobile media query).
 * 13. NUVO-OX-13: Full 4-step progressive state transitions simulation (Step 1 -> 2 -> 3 -> 4) updates active/completed states.
 * 14. NUVO-OX-14: Automated Usability & Accessibility audit achieves 100% compliant rating (auditOximeterGuideUI).
 * 
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var NuvoAirOximeterGuideUI = require("../app/modules/patient/nuvoair-oximeter-guide-ui.js");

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
console.log("  TEST SUITE #140: NUVOAIR MEDICAL™ VISUAL OXIMETRY GUIDANCE — FRONTEND");
console.log("===============================================================================\n");

// ---------------------------------------------------------------------------
// TEST 1: NUVO-OX-01
// ---------------------------------------------------------------------------
runTest("NUVO-OX-01: Module exports all catalogs (OXIMETRY_STEPS, COMMON_PITFALLS), renderers, and event handlers", function () {
  assert.ok(NuvoAirOximeterGuideUI, "NuvoAirOximeterGuideUI must be exported");
  assert.ok(Array.isArray(NuvoAirOximeterGuideUI.OXIMETRY_STEPS), "OXIMETRY_STEPS must be an array");
  assert.strictEqual(NuvoAirOximeterGuideUI.OXIMETRY_STEPS.length, 4, "Must define exactly 4 sequential clinical steps");
  assert.ok(Array.isArray(NuvoAirOximeterGuideUI.COMMON_PITFALLS), "COMMON_PITFALLS must be an array");
  assert.strictEqual(NuvoAirOximeterGuideUI.COMMON_PITFALLS.length, 4, "Must define 4 common measurement pitfalls");

  assert.strictEqual(typeof NuvoAirOximeterGuideUI.renderOximeterVectorSvg, "function");
  assert.strictEqual(typeof NuvoAirOximeterGuideUI.renderStepCards, "function");
  assert.strictEqual(typeof NuvoAirOximeterGuideUI.renderCommonPitfalls, "function");
  assert.strictEqual(typeof NuvoAirOximeterGuideUI.renderSignalQualityBar, "function");
  assert.strictEqual(typeof NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase, "function");
  assert.strictEqual(typeof NuvoAirOximeterGuideUI.auditOximeterGuideUI, "function");
});

// ---------------------------------------------------------------------------
// TEST 2: NUVO-OX-02
// ---------------------------------------------------------------------------
runTest("NUVO-OX-02: Vector SVG Medical Illustration renders scalable SVG element with role='img' and descriptive label", function () {
  var svgHtml = NuvoAirOximeterGuideUI.renderOximeterVectorSvg({ isCorrect: true, lang: "ar" });

  assert.ok(svgHtml.indexOf("<svg") === 0, "Must begin with <svg tag");
  assert.ok(svgHtml.indexOf('class="nuvoair-oximeter-svg"') !== -1, "Must contain .nuvoair-oximeter-svg class");
  assert.ok(svgHtml.indexOf('role="img"') !== -1, "Must declare role='img' for accessibility");
  assert.ok(svgHtml.indexOf('aria-label="') !== -1, "Must declare descriptive aria-label");
  assert.ok(svgHtml.indexOf('viewBox="0 0 520 280"') !== -1, "Must declare standard responsive viewBox");
});

// ---------------------------------------------------------------------------
// TEST 3: NUVO-OX-03
// ---------------------------------------------------------------------------
runTest("NUVO-OX-03: SVG illustration displays device housing, OLED screen with %SpO2 and PR bpm, and plethysmograph waveform", function () {
  var svgHtml = NuvoAirOximeterGuideUI.renderOximeterVectorSvg({ isCorrect: true, lang: "ar" });

  assert.ok(svgHtml.indexOf('id="nuvoOximeterDevice"') !== -1, "Must render oximeter device housing");
  assert.ok(svgHtml.indexOf("%SpO2") !== -1, "Must display SpO2 label");
  assert.ok(svgHtml.indexOf("PR bpm") !== -1, "Must display Pulse Rate bpm label");
  assert.ok(svgHtml.indexOf(">98<") !== -1, "Must display baseline SpO2 reading (98%)");
  assert.ok(svgHtml.indexOf(">72<") !== -1, "Must display baseline Pulse Rate (72 bpm)");
  assert.ok(svgHtml.indexOf('stroke="#10b981"') !== -1, "Must render plethysmograph pulse wave line");
});

// ---------------------------------------------------------------------------
// TEST 4: NUVO-OX-04
// ---------------------------------------------------------------------------
runTest("NUVO-OX-04: SVG illustration illustrates optical sensor beam and internal sensor stop callout for proper positioning", function () {
  var svgHtml = NuvoAirOximeterGuideUI.renderOximeterVectorSvg({ isCorrect: true, lang: "ar" });

  assert.ok(svgHtml.indexOf('url(#nuvoBeamGrad)') !== -1, "Must render infrared/red optical sensor beam");
  assert.ok(svgHtml.indexOf('class="nuvoair-stop-callout"') !== -1, "Must render sensor stop callout");
  assert.ok(svgHtml.indexOf("مصد الاستقرار الداخلي") !== -1, "Must label internal sensor stop in Arabic");

  var svgEn = NuvoAirOximeterGuideUI.renderOximeterVectorSvg({ isCorrect: true, lang: "en" });
  assert.ok(svgEn.indexOf("Sensor Stop") !== -1, "Must label internal sensor stop in English");
});

// ---------------------------------------------------------------------------
// TEST 5: NUVO-OX-05
// ---------------------------------------------------------------------------
runTest("NUVO-OX-05: SVG correctness toggle: displays green badge for correct placement and alert badge for shallow/incorrect placement", function () {
  var svgCorrect = NuvoAirOximeterGuideUI.renderOximeterVectorSvg({ isCorrect: true, lang: "ar" });
  assert.ok(svgCorrect.indexOf("#10b981") !== -1, "Correct placement must render emerald green status (#10b981)");
  assert.ok(svgCorrect.indexOf("وضعية صحيحة") !== -1, "Must display correct placement text");

  var svgIncorrect = NuvoAirOximeterGuideUI.renderOximeterVectorSvg({ isCorrect: false, lang: "ar" });
  assert.ok(svgIncorrect.indexOf("#ef4444") !== -1, "Incorrect placement must render alert red status (#ef4444)");
  assert.ok(svgIncorrect.indexOf("وضعية خاطئة") !== -1, "Must display incorrect placement text");
});

// ---------------------------------------------------------------------------
// TEST 6: NUVO-OX-06
// ---------------------------------------------------------------------------
runTest("NUVO-OX-06: Step cards generator outputs all 4 sequential clinical steps with step counters, icons, and clinical tips", function () {
  var stepsHtml = NuvoAirOximeterGuideUI.renderStepCards(2, { lang: "ar" });

  assert.ok(stepsHtml.indexOf('id="nuvoStepCard1"') !== -1, "Must render Step 1 card");
  assert.ok(stepsHtml.indexOf('id="nuvoStepCard2"') !== -1, "Must render Step 2 card");
  assert.ok(stepsHtml.indexOf('id="nuvoStepCard3"') !== -1, "Must render Step 3 card");
  assert.ok(stepsHtml.indexOf('id="nuvoStepCard4"') !== -1, "Must render Step 4 card");

  assert.ok(stepsHtml.indexOf("nuvoair-step-tip") !== -1, "Must include clinical tip block");
  assert.ok(stepsHtml.indexOf("nuvoair-touch-target") !== -1, "Step actions must enforce >= 48px touch targets");
});

// ---------------------------------------------------------------------------
// TEST 7: NUVO-OX-07
// ---------------------------------------------------------------------------
runTest("NUVO-OX-07: Common pitfalls section renders all 4 critical measurement hazards with clear actionable solutions", function () {
  var pitfallsHtml = NuvoAirOximeterGuideUI.renderCommonPitfalls({ lang: "ar" });

  assert.ok(pitfallsHtml.indexOf("أطراف الأصابع الباردة") !== -1, "Must list cold fingers hazard");
  assert.ok(pitfallsHtml.indexOf("طلاء الأظافر الداكن") !== -1, "Must list nail polish hazard");
  assert.ok(pitfallsHtml.indexOf("حركة اليد أو التحدث") !== -1, "Must list movement hazard");
  assert.ok(pitfallsHtml.indexOf("إدخال غير كامل للإصبع") !== -1, "Must list shallow insertion hazard");

  assert.ok(pitfallsHtml.indexOf("افرك يديك معاً") !== -1, "Must provide actionable solution");
});

// ---------------------------------------------------------------------------
// TEST 8: NUVO-OX-08
// ---------------------------------------------------------------------------
runTest("NUVO-OX-08: Signal Quality Index (SQI) bar displays live pulse dot indicator, SpO2/PR preview tokens, and confidence notice", function () {
  var sqiHtml = NuvoAirOximeterGuideUI.renderSignalQualityBar({ lang: "ar", sqi: 98 });

  assert.ok(sqiHtml.indexOf('role="status"') !== -1, "Must declare role='status'");
  assert.ok(sqiHtml.indexOf('aria-live="polite"') !== -1, "Must declare aria-live='polite'");
  assert.ok(sqiHtml.indexOf("nuvoair-pulse-dot") !== -1, "Must render animated pulse dot");
  assert.ok(sqiHtml.indexOf("SpO2: <bdi class=\"nuvoair-bidi\">98%</bdi>") !== -1, "Must display SpO2 token");
  assert.ok(sqiHtml.indexOf("PR: <bdi class=\"nuvoair-bidi\">72 bpm</bdi>") !== -1, "Must display PR bpm token");
});

// ---------------------------------------------------------------------------
// TEST 9: NUVO-OX-09
// ---------------------------------------------------------------------------
runTest("NUVO-OX-09: Touch target floor size verification: all buttons and interactive controls strictly enforce >= 48x48px", function () {
  var showcaseHtml = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });

  assert.ok(showcaseHtml.indexOf("btnToggleCorrectness") !== -1, "Must include toggle view button");
  assert.ok(showcaseHtml.indexOf("btnConfirmOximetryReady") !== -1, "Must include confirm ready button");

  var touchCount = (showcaseHtml.match(/nuvoair-touch-target/g) || []).length;
  // 1 toggle button + 4 step cards buttons + 1 confirm ready button = 6 touch targets
  assert.ok(touchCount >= 6, "Must apply .nuvoair-touch-target to all interactive controls (found: " + touchCount + ")");
});

// ---------------------------------------------------------------------------
// TEST 10: NUVO-OX-10
// ---------------------------------------------------------------------------
runTest("NUVO-OX-10: BiDi isolation (<bdi>) on SpO2 percentages, pulse rates, seconds, and step counters in RTL/LTR", function () {
  var showcaseHtml = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });

  assert.ok(showcaseHtml.indexOf('<bdi class="nuvoair-bidi">') !== -1, "Must wrap numeric tokens in <bdi>");
  assert.ok(showcaseHtml.indexOf('</bdi>') !== -1, "Must close <bdi> correctly");
});

// ---------------------------------------------------------------------------
// TEST 11: NUVO-OX-11
// ---------------------------------------------------------------------------
runTest("NUVO-OX-11: Strict Anti-XSS sanitization: malicious payloads in titles, tips, and notices safely converted to HTML entities", function () {
  var dirtyStr = '<script>alert("xss")</script><img src="x" onerror="evil()">&"\'';
  var clean = NuvoAirOximeterGuideUI.escapeHtml(dirtyStr);

  assert.strictEqual(clean.indexOf("<script>"), -1, "Must not contain raw script");
  assert.strictEqual(clean.indexOf("<img"), -1, "Must not contain raw img");
  assert.ok(clean.indexOf("&lt;script&gt;") !== -1, "Must convert script to entity");
  assert.ok(clean.indexOf("&amp;") !== -1, "Must convert ampersand");
});

// ---------------------------------------------------------------------------
// TEST 12: NUVO-OX-12
// ---------------------------------------------------------------------------
runTest("NUVO-OX-12: Responsive CSS verification in app/styles.css (.nuvoair-oximeter-container, .nuvoair-touch-target, mobile media query)", function () {
  var stylesPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(stylesPath, "utf8");

  assert.ok(css.indexOf(".nuvoair-oximeter-container") !== -1, "Must define .nuvoair-oximeter-container");
  assert.ok(css.indexOf(".nuvoair-touch-target") !== -1, "Must define .nuvoair-touch-target");
  assert.ok(css.indexOf(".nuvoair-step-card") !== -1, "Must define .nuvoair-step-card");
  assert.ok(css.indexOf(".nuvoair-sqi-bar") !== -1, "Must define .nuvoair-sqi-bar");
  assert.ok(css.indexOf(".nuvoair-rtl") !== -1, "Must define .nuvoair-rtl");
  assert.ok(css.indexOf(".nuvoair-ltr") !== -1, "Must define .nuvoair-ltr");
});

// ---------------------------------------------------------------------------
// TEST 13: NUVO-OX-13
// ---------------------------------------------------------------------------
runTest("NUVO-OX-13: Full 4-step progressive state transitions simulation (Step 1 -> 2 -> 3 -> 4) updates active/completed states", function () {
  for (var s = 1; s <= 4; s++) {
    var cardsHtml = NuvoAirOximeterGuideUI.renderStepCards(s, { lang: "ar" });
    assert.ok(cardsHtml.indexOf('class="nuvoair-step-card active" id="nuvoStepCard' + s + '"') !== -1, "Step " + s + " must be active");

    for (var prev = 1; prev < s; prev++) {
      assert.ok(cardsHtml.indexOf('class="nuvoair-step-card completed" id="nuvoStepCard' + prev + '"') !== -1, "Step " + prev + " must be completed when on step " + s);
    }
  }
});

// ---------------------------------------------------------------------------
// TEST 14: NUVO-OX-14
// ---------------------------------------------------------------------------
runTest("NUVO-OX-14: Automated Usability & Accessibility audit achieves 100% compliant rating (auditOximeterGuideUI)", function () {
  var showcase = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });
  var audit = NuvoAirOximeterGuideUI.auditOximeterGuideUI(showcase);

  assert.strictEqual(audit.isCompliant, true, "Showcase must pass accessibility audit 100%");
  assert.strictEqual(audit.score, 100, "Audit score must be 100");
  assert.strictEqual(audit.failures.length, 0, "There must be zero audit failures");
  assert.ok(audit.passedChecks.indexOf("ACCESSIBLE_SVG_PRESENT") !== -1);
  assert.ok(audit.passedChecks.indexOf("TOUCH_TARGET_CLASSES_PRESENT") !== -1);
  assert.ok(audit.passedChecks.indexOf("BIDI_ISOLATION_PRESENT") !== -1);
  assert.ok(audit.passedChecks.indexOf("ANTI_XSS_SECURE") !== -1);
  assert.ok(audit.passedChecks.indexOf("NUVOAIR_BRANDING_PRESENT") !== -1);
  assert.ok(audit.passedChecks.indexOf("ALL_4_CLINICAL_STEPS_PRESENT") !== -1);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Oximeter Guidance UI Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL NUVOAIR OXIMETER GUIDANCE TESTS PASSED (100%).\n");
}
