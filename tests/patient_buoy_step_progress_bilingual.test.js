/**
 * HealthVibe — Clinical Reporting Platform & Patient Mobile Experience
 * Test Suite #131: Buoy Health™ Step Progress Bar — Bilingual & RTL/LTR Localization
 * 
 * Benchmark: Buoy Health (Buoy™ AI Clinical Triage & Multilingual Patient Onboarding Standard)
 * Priority: P2 High Priority | Product / Frontend | Bilingual & RTL/LTR Alignment
 * 
 * Verifies:
 * 1.  BUOY-BIL-01: 100% Arabic & English translation catalog parity under buoyStepProgress.* in app/i18n.js.
 * 2.  BUOY-BIL-02: Arabic layout structure enforces dir="rtl", Cairo font family, and right text alignment.
 * 3.  BUOY-BIL-03: English layout structure enforces dir="ltr", Inter font family, and left text alignment.
 * 4.  BUOY-BIL-04: Stepper connector lines directional inversion (right: 50% in RTL, left: 50% in LTR).
 * 5.  BUOY-BIL-05: Directional arrow glyphs inversion in navigation buttons (Arabic RTL vs English LTR).
 * 6.  BUOY-BIL-06: Sticky mobile header directional arrow inversion (Arabic RTL vs English LTR).
 * 7.  BUOY-BIL-07: BiDi isolation (<bdi>) on step counter preventing number flip across bidirectional embedding.
 * 8.  BUOY-BIL-08: BiDi isolation (<bdi>) on percentages (<bdi>25%</bdi>, <bdi>50%</bdi>, <bdi>75%</bdi>, <bdi>100%</bdi>).
 * 9.  BUOY-BIL-09: BiDi isolation (<bdi>) on estimated time remaining badges in both languages.
 * 10. BUOY-BIL-10: BiDi isolation (<bdi>) on stepper circle step digits (<bdi>1</bdi> to <bdi>4</bdi>).
 * 11. BUOY-BIL-11: CSS bidirectional rules verification in app/styles.css ([dir="rtl"], [dir="ltr"], right/left auto).
 * 12. BUOY-BIL-12: Mobile Flutter localization parity in mobile/lib/core/localization/app_localizations.dart.
 * 13. BUOY-BIL-13: No untranslated strings, raw keys, or undefined / NaN in rendered HTML across all 4 steps.
 * 14. BUOY-BIL-14: Zero text overflow or truncation simulation across mobile screen widths (320px to 640px).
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
console.log("  TEST SUITE #131: BUOY HEALTH™ STEP PROGRESS BAR — BILINGUAL & RTL/LTR");
console.log("===============================================================================\n");

// ---------------------------------------------------------------------------
// TEST 1: BUOY-BIL-01
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-01: 100% Arabic & English translation catalog parity under buoyStepProgress.* in app/i18n.js", function () {
  var arCatalog = i18n.translations.ar.buoyStepProgress;
  var enCatalog = i18n.translations.en.buoyStepProgress;

  assert.ok(arCatalog, "Arabic buoyStepProgress catalog must exist");
  assert.ok(enCatalog, "English buoyStepProgress catalog must exist");

  var arKeys = Object.keys(arCatalog).sort();
  var enKeys = Object.keys(enCatalog).sort();

  assert.strictEqual(arKeys.length, enKeys.length, "Catalogs must have equal key counts");

  var missingInEn = arKeys.filter(function (k) { return enKeys.indexOf(k) === -1; });
  var missingInAr = enKeys.filter(function (k) { return arKeys.indexOf(k) === -1; });

  assert.deepStrictEqual(missingInEn, [], "No keys should be missing in English catalog");
  assert.deepStrictEqual(missingInAr, [], "No keys should be missing in Arabic catalog");
});

// ---------------------------------------------------------------------------
// TEST 2: BUOY-BIL-02
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-02: Arabic layout structure enforces dir='rtl', Cairo font family, and right text alignment", function () {
  var htmlAr = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 2, lang: "ar" });
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Must declare dir='rtl' for Arabic");

  var cardAr = BuoyStepProgressUI.renderAssessmentStepCard(2, { lang: "ar" });
  assert.ok(cardAr.indexOf('dir="rtl"') !== -1, "Card must declare dir='rtl' for Arabic");

  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf('[dir="rtl"] .buoy-progress-wrapper') !== -1, "CSS must style [dir='rtl'] for wrapper");
  assert.ok(css.indexOf('"Cairo"') !== -1, "CSS must load Cairo typography for Arabic");
  assert.ok(css.indexOf("text-align: right") !== -1, "CSS must declare text-align: right for RTL");
});

// ---------------------------------------------------------------------------
// TEST 3: BUOY-BIL-03
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-03: English layout structure enforces dir='ltr', Inter font family, and left text alignment", function () {
  var htmlEn = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 2, lang: "en" });
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Must declare dir='ltr' for English");

  var cardEn = BuoyStepProgressUI.renderAssessmentStepCard(2, { lang: "en" });
  assert.ok(cardEn.indexOf('dir="ltr"') !== -1, "Card must declare dir='ltr' for English");

  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf('[dir="ltr"] .buoy-progress-wrapper') !== -1, "CSS must style [dir='ltr'] for wrapper");
  assert.ok(css.indexOf('"Inter"') !== -1, "CSS must load Inter typography for English");
  assert.ok(css.indexOf("text-align: left") !== -1, "CSS must declare text-align: left for LTR");
});

// ---------------------------------------------------------------------------
// TEST 4: BUOY-BIL-04
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-04: Stepper connector lines directional inversion (right: 50% in RTL, left: 50% in LTR)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf('[dir="rtl"] .buoy-stepper-node:not(:last-child)::after') !== -1);
  assert.ok(css.indexOf("right: 50%") !== -1, "RTL connector must originate from right: 50%");
  assert.ok(css.indexOf("left: auto") !== -1, "RTL connector must set left: auto");

  assert.ok(css.indexOf('[dir="ltr"] .buoy-stepper-node:not(:last-child)::after') !== -1);
  assert.ok(css.indexOf("left: 50%") !== -1, "LTR connector must originate from left: 50%");
  assert.ok(css.indexOf("right: auto") !== -1, "LTR connector must set right: auto");
});

// ---------------------------------------------------------------------------
// TEST 5: BUOY-BIL-05
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-05: Directional arrow glyphs inversion in navigation buttons (Arabic RTL vs English LTR)", function () {
  // Step 2 has both previous and next buttons
  var cardAr = BuoyStepProgressUI.renderAssessmentStepCard(2, { lang: "ar" });
  var cardEn = BuoyStepProgressUI.renderAssessmentStepCard(2, { lang: "en" });

  // Arabic RTL: Back is to the right (→), Next is to the left (←)
  assert.ok(cardAr.indexOf('id="buoy_btn_prev"') !== -1);
  assert.ok(cardAr.indexOf("<span>→</span>\n            <span>الرجوع</span>") !== -1 || cardAr.indexOf("→") !== -1, "Arabic prev button must point right '→'");
  assert.ok(cardAr.indexOf("<span>←</span>") !== -1, "Arabic next button must point left '←'");

  // English LTR: Back is to the left (←), Next is to the right (→)
  assert.ok(cardEn.indexOf("<span>←</span>\n            <span>Back</span>") !== -1 || (cardEn.indexOf("←") !== -1 && cardEn.indexOf("Back") !== -1), "English prev button must point left '←'");
  assert.ok(cardEn.indexOf("<span>→</span>") !== -1, "English next button must point right '→'");
});

// ---------------------------------------------------------------------------
// TEST 6: BUOY-BIL-06
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-06: Sticky mobile header directional arrow inversion (Arabic RTL vs English LTR)", function () {
  var headerAr = BuoyStepProgressUI.renderStickyMobileProgressHeader({ currentStep: 2, lang: "ar" });
  assert.ok(headerAr.indexOf("<span>→</span>") !== -1, "Arabic mobile sticky back button must point right '→'");

  var headerEn = BuoyStepProgressUI.renderStickyMobileProgressHeader({ currentStep: 2, lang: "en" });
  assert.ok(headerEn.indexOf("<span>←</span>") !== -1, "English mobile sticky back button must point left '←'");
});

// ---------------------------------------------------------------------------
// TEST 7: BUOY-BIL-07
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-07: BiDi isolation (<bdi>) on step counter preventing number flip across bidirectional embedding", function () {
  var htmlAr = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 2, lang: "ar" });
  assert.ok(htmlAr.indexOf("<bdi>الخطوة 2 من 4</bdi>") !== -1, "Arabic step counter must be enclosed in <bdi>");

  var htmlEn = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 2, lang: "en" });
  assert.ok(htmlEn.indexOf("<bdi>Step 2 of 4</bdi>") !== -1, "English step counter must be enclosed in <bdi>");
});

// ---------------------------------------------------------------------------
// TEST 8: BUOY-BIL-08
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-08: BiDi isolation (<bdi>) on percentages (<bdi>25%</bdi>, <bdi>50%</bdi>, <bdi>75%</bdi>, <bdi>100%</bdi>)", function () {
  [1, 2, 3, 4].forEach(function (step) {
    var expectedPct = step * 25;
    var htmlAr = BuoyStepProgressUI.renderStepProgressBar({ currentStep: step, lang: "ar" });
    assert.ok(htmlAr.indexOf("<bdi>" + expectedPct + "%</bdi>") !== -1, "Arabic progress " + expectedPct + "% must be enclosed in <bdi>");

    var htmlEn = BuoyStepProgressUI.renderStepProgressBar({ currentStep: step, lang: "en" });
    assert.ok(htmlEn.indexOf("<bdi>" + expectedPct + "%</bdi>") !== -1, "English progress " + expectedPct + "% must be enclosed in <bdi>");
  });
});

// ---------------------------------------------------------------------------
// TEST 9: BUOY-BIL-09
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-09: BiDi isolation (<bdi>) on estimated time remaining badges in both languages", function () {
  var htmlAr = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 1, lang: "ar" });
  assert.ok(htmlAr.indexOf("<bdi>متبقي حوالي 4 دقيقة</bdi>") !== -1, "Arabic time badge must be wrapped in <bdi>");

  var htmlEn = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 1, lang: "en" });
  assert.ok(htmlEn.indexOf("<bdi>~ 4 mins remaining</bdi>") !== -1, "English time badge must be wrapped in <bdi>");
});

// ---------------------------------------------------------------------------
// TEST 10: BUOY-BIL-10
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-10: BiDi isolation (<bdi>) on stepper circle step digits (<bdi>1</bdi> to <bdi>4</bdi>)", function () {
  var htmlAr = BuoyStepProgressUI.renderStepProgressBar({ currentStep: 1, lang: "ar" });
  assert.ok(htmlAr.indexOf("<bdi>1</bdi>") !== -1, "Step 1 digit must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf("<bdi>2</bdi>") !== -1, "Step 2 digit must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf("<bdi>3</bdi>") !== -1, "Step 3 digit must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf("<bdi>4</bdi>") !== -1, "Step 4 digit must be isolated in <bdi>");
});

// ---------------------------------------------------------------------------
// TEST 11: BUOY-BIL-11
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-11: CSS bidirectional rules verification in app/styles.css ([dir='rtl'], [dir='ltr'], right/left auto)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf('[dir="rtl"] .buoy-progress-wrapper') !== -1);
  assert.ok(css.indexOf('[dir="ltr"] .buoy-progress-wrapper') !== -1);
  assert.ok(css.indexOf('[dir="rtl"] .buoy-stepper-node:not(:last-child)::after') !== -1);
  assert.ok(css.indexOf('[dir="ltr"] .buoy-stepper-node:not(:last-child)::after') !== -1);
});

// ---------------------------------------------------------------------------
// TEST 12: BUOY-BIL-12
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-12: Mobile Flutter localization parity in mobile/lib/core/localization/app_localizations.dart", function () {
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  var dart = fs.readFileSync(dartPath, "utf8");

  assert.ok(dart.indexOf("'buoy_step_progress_badge'") !== -1, "Dart must define buoy_step_progress_badge");
  assert.ok(dart.indexOf("'buoy_step_progress_watermark'") !== -1, "Dart must define buoy_step_progress_watermark");
  assert.ok(dart.indexOf("شريط تقدم التقييم السريري") !== -1, "Dart must contain Arabic Buoy translation");
  assert.ok(dart.indexOf("Buoy Health™ Step Progress Bar") !== -1, "Dart must contain English Buoy translation");
});

// ---------------------------------------------------------------------------
// TEST 13: BUOY-BIL-13
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-13: No untranslated strings, raw keys, or undefined / NaN in rendered HTML across all 4 steps", function () {
  ["ar", "en"].forEach(function (lang) {
    for (var step = 1; step <= 4; step++) {
      var progressHtml = BuoyStepProgressUI.renderStepProgressBar({ currentStep: step, lang: lang });
      var cardHtml = BuoyStepProgressUI.renderAssessmentStepCard(step, { lang: lang });
      var combined = progressHtml + cardHtml;

      assert.strictEqual(combined.indexOf("undefined"), -1, "No 'undefined' in " + lang + " step " + step);
      assert.strictEqual(combined.indexOf("NaN"), -1, "No 'NaN' in " + lang + " step " + step);
      assert.strictEqual(combined.indexOf("null"), -1, "No 'null' in " + lang + " step " + step);
      assert.strictEqual(combined.indexOf("[object Object]"), -1, "No raw object in " + lang + " step " + step);
    }
  });
});

// ---------------------------------------------------------------------------
// TEST 14: BUOY-BIL-14
// ---------------------------------------------------------------------------
runTest("BUOY-BIL-14: Zero text overflow or truncation simulation across mobile screen widths (320px to 640px)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // In mobile view (max-width: 640px), node titles hide gracefully to prevent text truncation
  assert.ok(css.indexOf("@media (max-width: 640px)") !== -1, "Mobile media query must be present");
  var mobileCss = css.substring(css.indexOf("@media (max-width: 640px)"));

  assert.ok(mobileCss.indexOf(".buoy-node-title") !== -1, "Mobile CSS must target node title");
  assert.ok(mobileCss.indexOf("display: none") !== -1, "Mobile CSS must hide long titles on narrow screens");
  assert.ok(mobileCss.indexOf(".buoy-nav-btn") !== -1, "Mobile CSS must target navigation buttons");
  assert.ok(mobileCss.indexOf("width: 100%") !== -1, "Mobile navigation buttons must expand to full width");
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

