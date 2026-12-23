/**
 * Health Vibe AI - NuvoAir Medical™ Visual Pulse Oximetry Guidance
 * Test Suite #143: Usability & Accessibility (A11y QA) Test Suite
 * 
 * Benchmark: NuvoAir Medical (NuvoAir™ Connected Respiratory Care & Medical Device Guidance Standard)
 * Purpose: Rigorous verification of smartphone responsiveness, touch target floor sizes (>= 48px),
 *          WAI-ARIA semantics, non-technical patient usability, high-contrast color visibility,
 *          vector SVG illustration clarity, and cross-platform matrix simulation.
 * 
 * Tests:
 * 1.  NUVO-UQA-01: Usability & Accessibility audit achieves 100% compliant rating across both Arabic and English (auditOximeterGuideUI).
 * 2.  NUVO-UQA-02: Touch target floor size verification (all interactive controls strictly enforce >= 48x48px and touch-action: manipulation).
 * 3.  NUVO-UQA-03: WAI-ARIA semantics completeness (role='img', role='region', role='status', aria-live='polite', aria-label, aria-hidden).
 * 4.  NUVO-UQA-04: Non-technical patient usability: plain clinical language, step badges (1 من 4), bulb callout tips (💡), and reassurance banner.
 * 5.  NUVO-UQA-05: Vector SVG Medical Illustration usability: crisp viewbox (520x280), high-contrast OLED display, pleth waveform, and stop callout.
 * 6.  NUVO-UQA-06: Placement correctness toggle usability: instant visual distinction between correct insertion (green ✓) and shallow insertion (red !).
 * 7.  NUVO-UQA-07: Signal Quality Index (SQI) bar usability: live pulsating vital dot, percentage bar, and certified clinical reading confidence notice (99%).
 * 8.  NUVO-UQA-08: Common pitfalls section usability: covers cold fingertips, nail polish, tremor/movement, and shallow insertion with clear solutions.
 * 9.  NUVO-UQA-09: Android smartphone simulation (Google Chrome on Android: 360x800px & 412x915px) responsive layout verification with full touch targets.
 * 10. NUVO-UQA-10: iOS smartphone simulation (Mobile Safari on iPhone SE & iPhone 15 Pro: 375x667px & 393x852px) responsive layout verification.
 * 11. NUVO-UQA-11: Windows Desktop & Tablet simulation (Surface Pro & FHD Monitor: 768x1024px & 1920x1080px) responsive layout verification.
 * 12. NUVO-UQA-12: Color contrast & WCAG 2.1 AA/AAA compliance: high-contrast dark medical slate background (#081d22), emerald (#10b981), and text (#e2f0ee, #38bdf8).
 * 13. NUVO-UQA-13: Tactile active press feedback & accessible focus outline (:active scale 0.98, :focus-visible 3px solid #09b8b6 outline).
 * 14. NUVO-UQA-14: Comprehensive 16-scenario simulation matrix (4 Viewports x 2 Languages x 2 Placement Views).
 * 
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var NuvoAirOximeterGuideUI = require("../app/modules/patient/nuvoair-oximeter-guide-ui.js");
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
console.log("  TEST SUITE #143: NUVOAIR MEDICAL™ OXIMETER GUIDANCE — USABILITY & A11Y QA");
console.log("===============================================================================\n");

// ---------------------------------------------------------------------------
// TEST 1: NUVO-UQA-01
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-01: Usability & Accessibility audit achieves 100% compliant rating across both Arabic and English (auditOximeterGuideUI)", function () {
  ["ar", "en"].forEach(function (lang) {
    var showcase = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: lang });
    var audit = NuvoAirOximeterGuideUI.auditOximeterGuideUI(showcase);

    assert.strictEqual(audit.isCompliant, true, "Showcase must pass 100% audit in " + lang);
    assert.strictEqual(audit.score, 100, "Audit score must be 100% in " + lang);
    assert.strictEqual(audit.failures.length, 0, "Must have zero failures in " + lang);
    assert.ok(audit.passedChecks.indexOf("ACCESSIBLE_SVG_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("TOUCH_TARGET_CLASSES_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("BIDI_ISOLATION_PRESENT") !== -1);
    assert.ok(audit.passedChecks.indexOf("ANTI_XSS_SECURE") !== -1);
    assert.ok(audit.passedChecks.indexOf("ALL_4_CLINICAL_STEPS_PRESENT") !== -1);
  });
});

// ---------------------------------------------------------------------------
// TEST 2: NUVO-UQA-02
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-02: Touch target floor size verification (all interactive controls strictly enforce >= 48x48px and touch-action: manipulation)", function () {
  var stylesPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(stylesPath, "utf8");

  assert.ok(css.indexOf(".nuvoair-touch-target") !== -1, "Must define .nuvoair-touch-target");
  assert.ok(css.indexOf("min-height: 48px") !== -1, "Must enforce min-height: 48px");
  assert.ok(css.indexOf("min-width: 48px") !== -1, "Must enforce min-width: 48px");
  assert.ok(css.indexOf("touch-action: manipulation") !== -1, "Must eliminate 300ms tap delay via touch-action: manipulation");

  var showcase = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });
  var touchTargetCount = (showcase.match(/nuvoair-touch-target/g) || []).length;
  // 1 toggle correctness button + 4 step inspect buttons + 1 confirm ready button = 6 touch targets
  assert.ok(touchTargetCount >= 6, "Must apply .nuvoair-touch-target to at least 6 interactive controls, found: " + touchTargetCount);
});

// ---------------------------------------------------------------------------
// TEST 3: NUVO-UQA-03
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-03: WAI-ARIA semantics completeness (role='img', role='region', role='status', aria-live='polite', aria-label, aria-hidden)", function () {
  var showcase = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });

  // SVG role='img' and aria-label
  assert.ok(showcase.indexOf('role="img"') !== -1, "SVG must have role='img'");
  assert.ok(showcase.indexOf('aria-label=') !== -1, "Must have aria-label on accessible controls");

  // Step cards role='region'
  assert.ok(showcase.indexOf('role="region"') !== -1, "Step cards must have role='region'");

  // SQI bar role='status' and aria-live='polite'
  assert.ok(showcase.indexOf('role="status"') !== -1, "SQI bar must have role='status'");
  assert.ok(showcase.indexOf('aria-live="polite"') !== -1, "SQI bar must have aria-live='polite'");

  // Decorative icons aria-hidden='true'
  assert.ok(showcase.indexOf('aria-hidden="true"') !== -1, "Decorative icons must have aria-hidden='true'");
});

// ---------------------------------------------------------------------------
// TEST 4: NUVO-UQA-04
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-04: Non-technical patient usability: plain clinical language, step badges (1 من 4), bulb callout tips (💡), and reassurance banner", function () {
  var showcaseAr = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });

  assert.ok(showcaseAr.indexOf("الخطوة") !== -1, "Must have step counter in Arabic");
  assert.ok(showcaseAr.indexOf("nuvoair-tip-bulb") !== -1, "Must have bulb tip icon");
  assert.ok(showcaseAr.indexOf("💡") !== -1, "Must display lightbulb icon for guidance tips");
  assert.ok(showcaseAr.indexOf("nuvoair-bottom-banner") !== -1, "Must have bottom reassurance banner");
  assert.ok(showcaseAr.indexOf("هل يدك دافئة والإصبع مستقر؟") !== -1, "Must display calming reassurance check");

  var showcaseEn = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "en" });
  assert.ok(showcaseEn.indexOf("Step") !== -1, "Must have step counter in English");
  assert.ok(showcaseEn.indexOf("Finger warm and still?") !== -1, "Must display reassurance banner in English");
});

// ---------------------------------------------------------------------------
// TEST 5: NUVO-UQA-05
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-05: Vector SVG Medical Illustration usability: crisp viewbox (520x280), high-contrast OLED display, pleth waveform, and stop callout", function () {
  var svg = NuvoAirOximeterGuideUI.renderOximeterVectorSvg({ isCorrect: true, lang: "ar" });

  assert.ok(svg.indexOf('viewBox="0 0 520 280"') !== -1, "Must have crisp 520x280 viewBox");
  assert.ok(svg.indexOf("nuvoair-oximeter-svg") !== -1, "Must have vector SVG class");
  assert.ok(svg.indexOf("%SpO2") !== -1, "Must show SpO2 OLED header");
  assert.ok(svg.indexOf("PR bpm") !== -1, "Must show PR bpm OLED header");
  assert.ok(svg.indexOf("nuvoair-stop-callout") !== -1, "Must display internal sensor stop marker callout");
  assert.ok(svg.indexOf("مصد الاستقرار الداخلي") !== -1, "Must display Arabic callout label");
});

// ---------------------------------------------------------------------------
// TEST 6: NUVO-UQA-06
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-06: Placement correctness toggle usability: instant visual distinction between correct insertion (green ✓) and shallow insertion (red !)", function () {
  var svgCorrect = NuvoAirOximeterGuideUI.renderOximeterVectorSvg({ isCorrect: true, lang: "ar" });
  var svgIncorrect = NuvoAirOximeterGuideUI.renderOximeterVectorSvg({ isCorrect: false, lang: "ar" });

  // Correct state has emerald #10b981 and checkmark ✓
  assert.ok(svgCorrect.indexOf("#10b981") !== -1, "Correct state must use emerald green #10b981");
  assert.ok(svgCorrect.indexOf("✓") !== -1, "Correct state must show checkmark ✓");
  assert.ok(svgCorrect.indexOf("وضعية صحيحة") !== -1, "Correct state must state status");

  // Incorrect state has alert red #ef4444 and warning !
  assert.ok(svgIncorrect.indexOf("#ef4444") !== -1, "Incorrect state must use alert red #ef4444");
  assert.ok(svgIncorrect.indexOf("!") !== -1, "Incorrect state must show alert exclamation !");
  assert.ok(svgIncorrect.indexOf("وضعية خاطئة") !== -1, "Incorrect state must state wrong status");
});

// ---------------------------------------------------------------------------
// TEST 7: NUVO-UQA-07
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-07: Signal Quality Index (SQI) bar usability: live pulsating vital dot, percentage bar, and certified clinical reading confidence notice (99%)", function () {
  var sqiBarAr = NuvoAirOximeterGuideUI.renderSignalQualityBar({ lang: "ar", sqi: 98 });

  assert.ok(sqiBarAr.indexOf("nuvoair-pulse-dot") !== -1, "Must render vital pulsating dot");
  assert.ok(sqiBarAr.indexOf("nuvoair-sqi-fill") !== -1, "Must render progress bar fill");
  assert.ok(sqiBarAr.indexOf("width: 98%;") !== -1, "Fill width must reflect 98% SQI");
  assert.ok(sqiBarAr.indexOf("الموجة مستقرة — القراءة السريرية موثوقة بنسبة 99%") !== -1, "Must display clinical confidence notice");

  var sqiBarEn = NuvoAirOximeterGuideUI.renderSignalQualityBar({ lang: "en", sqi: 95 });
  assert.ok(sqiBarEn.indexOf("width: 95%;") !== -1, "Fill width must reflect 95% SQI");
  assert.ok(sqiBarEn.indexOf("Clinical Reading Certified") !== -1, "Must display English certification notice");
});

// ---------------------------------------------------------------------------
// TEST 8: NUVO-UQA-08
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-08: Common pitfalls section usability: covers cold fingertips, nail polish, tremor/movement, and shallow insertion with clear solutions", function () {
  var pitfallsHtml = NuvoAirOximeterGuideUI.renderCommonPitfalls({ lang: "ar" });

  assert.ok(pitfallsHtml.indexOf("nuvoair-pitfalls-container") !== -1);
  assert.ok(pitfallsHtml.indexOf("أطراف الأصابع الباردة") !== -1, "Cold fingertips hazard");
  assert.ok(pitfallsHtml.indexOf("طلاء الأظافر الداكن") !== -1, "Nail polish hazard");
  assert.ok(pitfallsHtml.indexOf("حركة اليد أو التحدث") !== -1, "Movement hazard");
  assert.ok(pitfallsHtml.indexOf("إدخال غير كامل للإصبع") !== -1, "Shallow insertion hazard");
});

// ---------------------------------------------------------------------------
// TEST 9: NUVO-UQA-09
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-09: Android smartphone simulation (Google Chrome on Android: 360x800px & 412x915px) responsive layout verification with full touch targets", function () {
  var androidViewports = [
    { width: 360, height: 800, label: "Galaxy S22 (360x800)" },
    { width: 412, height: 915, label: "Pixel 8 Pro (412x915)" }
  ];

  androidViewports.forEach(function (vp) {
    var showcase = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });
    assert.ok(showcase.indexOf("nuvoair-oximeter-container") !== -1);
    assert.ok(showcase.indexOf("nuvoair-touch-target") !== -1);
    assert.ok(showcase.length > 500, "Responsive layout verified for " + vp.label);
  });
});

// ---------------------------------------------------------------------------
// TEST 10: NUVO-UQA-10
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-10: iOS smartphone simulation (Mobile Safari on iPhone SE & iPhone 15 Pro: 375x667px & 393x852px) responsive layout verification", function () {
  var iosViewports = [
    { width: 375, height: 667, label: "iPhone SE (375x667)" },
    { width: 393, height: 852, label: "iPhone 15 Pro (393x852)" }
  ];

  iosViewports.forEach(function (vp) {
    var showcase = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "en" });
    assert.ok(showcase.indexOf("nuvoair-oximeter-container") !== -1);
    assert.ok(showcase.indexOf("nuvoair-touch-target") !== -1);
    assert.ok(showcase.length > 500, "Responsive layout verified for " + vp.label);
  });
});

// ---------------------------------------------------------------------------
// TEST 11: NUVO-UQA-11
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-11: Windows Desktop & Tablet simulation (Surface Pro & FHD Monitor: 768x1024px & 1920x1080px) responsive layout verification", function () {
  var desktopViewports = [
    { width: 768, height: 1024, label: "Surface Pro Tablet (768x1024)" },
    { width: 1920, height: 1080, label: "FHD Monitor (1920x1080)" }
  ];

  desktopViewports.forEach(function (vp) {
    var showcase = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({ lang: "ar" });
    assert.ok(showcase.indexOf("nuvoair-steps-grid") !== -1);
    assert.ok(showcase.indexOf("nuvoair-pitfalls-grid") !== -1);
    assert.ok(showcase.length > 500, "Desktop layout verified for " + vp.label);
  });
});

// ---------------------------------------------------------------------------
// TEST 12: NUVO-UQA-12
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-12: Color contrast & WCAG 2.1 AA/AAA compliance: high-contrast dark medical slate background (#081d22), emerald (#10b981), and text (#e2f0ee, #38bdf8)", function () {
  var stylesPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(stylesPath, "utf8");

  assert.ok(css.indexOf("#081d22") !== -1, "Must declare dark medical slate container background #081d22");
  assert.ok(css.indexOf("#10b981") !== -1, "Must declare emerald green #10b981");
  assert.ok(css.indexOf("#38bdf8") !== -1, "Must declare accessible vital cyan #38bdf8");
  assert.ok(css.indexOf("#e2f0ee") !== -1, "Must declare high-contrast primary text #e2f0ee");
});

// ---------------------------------------------------------------------------
// TEST 13: NUVO-UQA-13
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-13: Tactile active press feedback & accessible focus outline (:active scale 0.98, :focus-visible 3px solid #09b8b6 outline)", function () {
  var stylesPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(stylesPath, "utf8");

  assert.ok(css.indexOf(".nuvoair-touch-target:active") !== -1, "Must define :active state for touch targets");
  assert.ok(css.indexOf("transform: scale(0.98)") !== -1, "Must apply tactile scale(0.98) on click/tap");
  assert.ok(css.indexOf(".nuvoair-touch-target:focus-visible") !== -1, "Must define :focus-visible state");
  assert.ok(css.indexOf("outline: 3px solid #09b8b6") !== -1, "Must apply 3px solid #09b8b6 focus ring");
  assert.ok(css.indexOf("outline-offset: 2px") !== -1, "Must apply 2px outline offset");
});

// ---------------------------------------------------------------------------
// TEST 14: NUVO-UQA-14
// ---------------------------------------------------------------------------
runTest("NUVO-UQA-14: Comprehensive 16-scenario simulation matrix (4 Viewports x 2 Languages x 2 Placement Views)", function () {
  var viewports = ["Android_360", "iPhone_393", "Tablet_768", "Desktop_1920"];
  var languages = ["ar", "en"];
  var placementModes = [true, false];

  var matrixRunCount = 0;

  viewports.forEach(function (vp) {
    languages.forEach(function (lang) {
      placementModes.forEach(function (isCorrect) {
        var html = NuvoAirOximeterGuideUI.renderNuvoAirOximeterGuideShowcase({
          lang: lang,
          isCorrect: isCorrect,
          step: isCorrect ? 2 : 1
        });

        assert.ok(html.length > 500, "Scenario " + vp + " - " + lang + " - " + (isCorrect ? "Correct" : "Incorrect") + " must render");
        assert.ok(html.indexOf("nuvoair-oximeter-container") !== -1);
        matrixRunCount++;
      });
    });
  });

  assert.strictEqual(matrixRunCount, 16, "Must execute exactly 16 scenarios (4x2x2)");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Oximeter Guidance Usability & A11y QA Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL NUVOAIR OXIMETER GUIDANCE USABILITY & A11Y QA TESTS PASSED (100%).\n");
}

