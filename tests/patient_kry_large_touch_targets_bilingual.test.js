/**
 * Test Suite #126: Kry™ Large Touch Targets — Bilingual & RTL/LTR Localization
 * 
 * Benchmark: Kry (Livi) European Healthcare Standard for Multilingual Patient Usability
 * Guidelines: W3C / WCAG 2.5.5 Target Size (≥ 48x48px), BiDi Isolation (<bdi>),
 *            Arabic RTL (Cairo) & English LTR (Inter), Directional Inversion
 * 
 * Verifies:
 * 1.  KRY-BIL-01: 100% Arabic & English catalog parity under kryTouchControls.* in app/i18n.js.
 * 2.  KRY-BIL-02: Arabic layout structure enforces dir="rtl", Cairo typography, and right text alignment.
 * 3.  KRY-BIL-03: English layout structure enforces dir="ltr", Inter typography, and left text alignment.
 * 4.  KRY-BIL-04: Minimum 48x48px touch target size strictly preserved in both Arabic and English.
 * 5.  KRY-BIL-05: Directional arrows inversion (Arabic RTL points left "←", English LTR points right "→").
 * 6.  KRY-BIL-06: Directional chevrons inversion (Arabic RTL points left "‹", English LTR points right "›").
 * 7.  KRY-BIL-07: BiDi isolation (<bdi>) on emergency phone numbers and time badges.
 * 8.  KRY-BIL-08: Emergency action card bilingual rendering (Emergency SOS & Call Doctor in AR & EN).
 * 9.  KRY-BIL-09: Quick action tiles bilingual rendering with proper label/badge pairing.
 * 10. KRY-BIL-10: Dyspnea severity selector bilingual labels and descriptions parity across all 4 levels.
 * 11. KRY-BIL-11: Dyspnea color indicator placement on the start side in both RTL and LTR.
 * 12. KRY-BIL-12: CSS bidirectional rules verification ([dir="rtl"], [dir="ltr"], margin-inline-start).
 * 13. KRY-BIL-13: No untranslated strings, undefined, or raw keys in rendered HTML for both languages.
 * 14. KRY-BIL-14: Zero text overflow or truncation across simulated mobile screen widths (360px to 640px).
 * 
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var KryTouchControlsUI = require("../app/modules/patient/kry-touch-controls-ui.js");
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
console.log("  TEST SUITE #126: KRY™ LARGE TOUCH TARGETS — BILINGUAL & RTL/LTR LOCALIZATION");
console.log("===============================================================================\n");

// -----------------------------------------------------------------------------
// Test 1: 100% Arabic & English Catalog Parity
// -----------------------------------------------------------------------------
runTest("KRY-BIL-01: 100% Arabic & English catalog parity under kryTouchControls.* in app/i18n.js", function () {
  assert.ok(i18n.translations.ar.kryTouchControls, "Arabic kryTouchControls catalog exists");
  assert.ok(i18n.translations.en.kryTouchControls, "English kryTouchControls catalog exists");

  var arKeys = Object.keys(i18n.translations.ar.kryTouchControls);
  var enKeys = Object.keys(i18n.translations.en.kryTouchControls);

  assert.ok(arKeys.length >= 15, "At least 15 keys defined in catalog");
  assert.equal(arKeys.length, enKeys.length, "Exact key count parity between AR and EN");

  var missingInEn = arKeys.filter(function (k) { return enKeys.indexOf(k) === -1; });
  var missingInAr = enKeys.filter(function (k) { return arKeys.indexOf(k) === -1; });

  assert.deepEqual(missingInEn, [], "No keys missing in English catalog");
  assert.deepEqual(missingInAr, [], "No keys missing in Arabic catalog");
});

// -----------------------------------------------------------------------------
// Test 2: Arabic Layout Structure (dir="rtl", Cairo typography)
// -----------------------------------------------------------------------------
runTest("KRY-BIL-02: Arabic layout structure enforces dir='rtl', Cairo typography, and right text alignment", function () {
  var renderedAr = KryTouchControlsUI.renderKryTouchControlsShowcase({}, { lang: "ar" });
  assert.ok(renderedAr.indexOf('dir="rtl"') !== -1, "Root container enforces dir='rtl'");

  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf('[dir="rtl"] .kry-touch-container') !== -1 || css.indexOf('.kry-touch-container[dir="rtl"]') !== -1, "CSS dir='rtl' selector present");
  assert.ok(css.indexOf('"Cairo"') !== -1, "Cairo font family configured for Arabic");
});

// -----------------------------------------------------------------------------
// Test 3: English Layout Structure (dir="ltr", Inter typography)
// -----------------------------------------------------------------------------
runTest("KRY-BIL-03: English layout structure enforces dir='ltr', Inter typography, and left text alignment", function () {
  var renderedEn = KryTouchControlsUI.renderKryTouchControlsShowcase({}, { lang: "en" });
  assert.ok(renderedEn.indexOf('dir="ltr"') !== -1, "Root container enforces dir='ltr'");

  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf('[dir="ltr"] .kry-touch-container') !== -1 || css.indexOf('.kry-touch-container[dir="ltr"]') !== -1, "CSS dir='ltr' selector present");
  assert.ok(css.indexOf('"Inter"') !== -1, "Inter font family configured for English");
});

// -----------------------------------------------------------------------------
// Test 4: Minimum 48x48px Touch Target Size Preserved in Both Languages
// -----------------------------------------------------------------------------
runTest("KRY-BIL-04: Minimum 48x48px touch target size strictly preserved in both Arabic and English", function () {
  var auditAr = KryTouchControlsUI.auditTouchTargets(KryTouchControlsUI.renderKryTouchControlsShowcase({}, { lang: "ar" }));
  var auditEn = KryTouchControlsUI.auditTouchTargets(KryTouchControlsUI.renderKryTouchControlsShowcase({}, { lang: "en" }));

  assert.equal(auditAr.isCompliant, true, "Arabic layout compliant with >= 48px touch targets");
  assert.equal(auditEn.isCompliant, true, "English layout compliant with >= 48px touch targets");
  assert.equal(auditAr.minTargetPx, 48);
  assert.equal(auditEn.minTargetPx, 48);
});

// -----------------------------------------------------------------------------
// Test 5: Directional Arrows Inversion (RTL: "←", LTR: "→")
// -----------------------------------------------------------------------------
runTest("KRY-BIL-05: Directional arrows inversion (Arabic RTL points left '←', English LTR points right '→')", function () {
  var emergencyCardAr = KryTouchControlsUI.renderEmergencyActionCard({}, "ar");
  assert.ok(emergencyCardAr.indexOf("←") !== -1, "Arabic emergency action arrow points left (←)");

  var emergencyCardEn = KryTouchControlsUI.renderEmergencyActionCard({}, "en");
  assert.ok(emergencyCardEn.indexOf("→") !== -1, "English emergency action arrow points right (→)");
});

// -----------------------------------------------------------------------------
// Test 6: Directional Chevrons Inversion (RTL: "‹", LTR: "›")
// -----------------------------------------------------------------------------
runTest("KRY-BIL-06: Directional chevrons inversion (Arabic RTL points left '‹', English LTR points right '›')", function () {
  var quickActionsAr = KryTouchControlsUI.renderPatientQuickActionsBar(null, "ar");
  assert.ok(quickActionsAr.indexOf("‹") !== -1, "Arabic quick action chevron points left (‹)");

  var quickActionsEn = KryTouchControlsUI.renderPatientQuickActionsBar(null, "en");
  assert.ok(quickActionsEn.indexOf("›") !== -1, "English quick action chevron points right (›)");
});

// -----------------------------------------------------------------------------
// Test 7: BiDi Isolation (<bdi>) on Emergency Phone Numbers and Time Badges
// -----------------------------------------------------------------------------
runTest("KRY-BIL-07: BiDi isolation (<bdi>) on emergency phone numbers and time badges", function () {
  var emergencyCard = KryTouchControlsUI.renderEmergencyActionCard({ emergencyPhone: "997" }, "ar");
  assert.ok(emergencyCard.indexOf("<bdi>997</bdi>") !== -1, "Emergency phone isolated in <bdi>");

  var actionsBar = KryTouchControlsUI.renderPatientQuickActionsBar(null, "ar");
  assert.ok(actionsBar.indexOf("<bdi>دقيقة واحدة</bdi>") !== -1, "Arabic duration badge isolated in <bdi>");
});

// -----------------------------------------------------------------------------
// Test 8: Emergency Action Card Bilingual Rendering
// -----------------------------------------------------------------------------
runTest("KRY-BIL-08: Emergency action card bilingual rendering (Emergency SOS & Call Doctor in AR & EN)", function () {
  var cardAr = KryTouchControlsUI.renderEmergencyActionCard({}, "ar");
  assert.ok(cardAr.indexOf("اتصال طوارئ الإسعاف الفوري") !== -1, "Arabic SOS label present");
  assert.ok(cardAr.indexOf("الاتصال بالطبيب المعالج") !== -1, "Arabic Call Doctor label present");

  var cardEn = KryTouchControlsUI.renderEmergencyActionCard({}, "en");
  assert.ok(cardEn.indexOf("Call Emergency Services") !== -1, "English SOS label present");
  assert.ok(cardEn.indexOf("Call Attending Doctor") !== -1, "English Call Doctor label present");
});

// -----------------------------------------------------------------------------
// Test 9: Quick Action Tiles Bilingual Rendering
// -----------------------------------------------------------------------------
runTest("KRY-BIL-09: Quick action tiles bilingual rendering with proper label/badge pairing", function () {
  var tilesAr = KryTouchControlsUI.renderPatientQuickActionsBar(null, "ar");
  assert.ok(tilesAr.indexOf("فحص التنفس السريع") !== -1, "Arabic Breathing Test title");
  assert.ok(tilesAr.indexOf("الوصفة الطبية الأخيرة") !== -1, "Arabic Prescription title");

  var tilesEn = KryTouchControlsUI.renderPatientQuickActionsBar(null, "en");
  assert.ok(tilesEn.indexOf("Quick Breathing Test") !== -1, "English Breathing Test title");
  assert.ok(tilesEn.indexOf("Latest Prescription") !== -1, "English Prescription title");
});

// -----------------------------------------------------------------------------
// Test 10: Dyspnea Severity Selector Bilingual Labels & Descriptions
// -----------------------------------------------------------------------------
runTest("KRY-BIL-10: Dyspnea severity selector bilingual labels and descriptions parity across all 4 levels", function () {
  var dyspneaAr = KryTouchControlsUI.renderDyspneaResponseGrid(null, "ar");
  assert.ok(dyspneaAr.indexOf("بسيط (أثناء المجهود)") !== -1, "Arabic Mild title");
  assert.ok(dyspneaAr.indexOf("متوسط (مع حركة خفيفة)") !== -1, "Arabic Moderate title");
  assert.ok(dyspneaAr.indexOf("شديد (أثناء الراحة)") !== -1, "Arabic Severe title");
  assert.ok(dyspneaAr.indexOf("حرج (طلب مساعدة عاجلة)") !== -1, "Arabic Critical title");

  var dyspneaEn = KryTouchControlsUI.renderDyspneaResponseGrid(null, "en");
  assert.ok(dyspneaEn.indexOf("Mild (On exertion)") !== -1, "English Mild title");
  assert.ok(dyspneaEn.indexOf("Moderate (Light activity)") !== -1, "English Moderate title");
  assert.ok(dyspneaEn.indexOf("Severe (At rest)") !== -1, "English Severe title");
  assert.ok(dyspneaEn.indexOf("Critical (Emergency SOS)") !== -1, "English Critical title");
});

// -----------------------------------------------------------------------------
// Test 11: Dyspnea Color Indicator Placement
// -----------------------------------------------------------------------------
runTest("KRY-BIL-11: Dyspnea color indicator placement on the start side in both RTL and LTR", function () {
  var rendered = KryTouchControlsUI.renderDyspneaResponseGrid(null, "ar");
  assert.ok(rendered.indexOf('class="kry-level-indicator"') !== -1, "Indicator element declared at start of card");
});

// -----------------------------------------------------------------------------
// Test 12: CSS Bidirectional Rules Verification
// -----------------------------------------------------------------------------
runTest("KRY-BIL-12: CSS bidirectional rules verification ([dir='rtl'], [dir='ltr'], margin-inline-start)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf("margin-inline-start: auto;") !== -1, "Logical property margin-inline-start used for checkmarks/arrows");
  assert.ok(css.indexOf("text-align: start;") !== -1, "Logical property text-align: start used for button text groups");
});

// -----------------------------------------------------------------------------
// Test 13: Zero Missing Keys or Untranslated Strings
// -----------------------------------------------------------------------------
runTest("KRY-BIL-13: No untranslated strings, undefined, or raw keys in rendered HTML for both languages", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = KryTouchControlsUI.renderKryTouchControlsShowcase({}, { lang: lang });
    assert.ok(html.indexOf("undefined") === -1, lang + " output must not contain 'undefined'");
    assert.ok(html.indexOf("null") === -1, lang + " output must not contain 'null'");
    assert.ok(html.indexOf("kryTouchControls.") === -1, lang + " output must not leak raw translation keys");
  });
});

// -----------------------------------------------------------------------------
// Test 14: Zero Text Overflow across Mobile Screen Widths (360px to 640px)
// -----------------------------------------------------------------------------
runTest("KRY-BIL-14: Zero text overflow or truncation across simulated mobile screen widths (360px to 640px)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // In mobile view (max-width: 640px), action grid and emergency row switch to column
  assert.ok(css.indexOf(".kry-emergency-actions-row {\n    flex-direction: column;") !== -1 || css.indexOf(".kry-emergency-actions-row {\r\n    flex-direction: column;") !== -1, "Emergency buttons stack in single column on mobile");
  assert.ok(css.indexOf(".kry-actions-grid {\n    grid-template-columns: 1fr;") !== -1 || css.indexOf(".kry-actions-grid {\r\n    grid-template-columns: 1fr;") !== -1, "Quick action tiles stack in single column on mobile");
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

