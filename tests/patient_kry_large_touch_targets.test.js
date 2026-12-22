/**
 * Test Suite #125: Kry™ Large Touch Targets & Mobile Patient Accessibility
 * 
 * Benchmark: Kry (Livi) European Healthcare Usability Standard for Elderly & Dyspneic Patients
 * Standards: W3C / WCAG 2.5.5 Target Size (Enhanced ≥ 48x48px), WCAG 2.5.8 Target Size (Minimum),
 *            High-Contrast Touch States, Anti-Fat-Finger Separation (≥ 10px)
 * 
 * Verifies:
 * 1.  KRY-TGT-01: Module exports all catalogs, renderers, and touch target audit helpers.
 * 2.  KRY-TGT-02: Touch target size threshold strictly enforces >= 48px standard (min-height: 48px; min-width: 48px).
 * 3.  KRY-TGT-03: Emergency respiratory action buttons enforce high-visibility >= 56px touch target.
 * 4.  KRY-TGT-04: Button component rendering produces accessible markup (role="button", tabindex="0", aria-label).
 * 5.  KRY-TGT-05: Emergency action card renders 1-tap SOS and Call Doctor buttons with distinct variants.
 * 6.  KRY-TGT-06: Patient quick actions grid renders 4 high-priority 48px action tiles with icons, titles, and chevrons.
 * 7.  KRY-TGT-07: Dyspnea severity selector renders large 56px touch cards with role="radiogroup" and role="radio".
 * 8.  KRY-TGT-08: Single-tap level selection toggles active state (aria-checked="true", checkmark glyph).
 * 9.  KRY-TGT-09: Anti-XSS sanitization neutralizes malicious scripts in button labels and badges.
 * 10. KRY-TGT-10: BiDi isolation (<bdi>) on emergency phone numbers and action badges.
 * 11. KRY-TGT-11: CSS compliance check in app/styles.css (.kry-touch-size-48, .kry-touch-size-56, mobile 100% width).
 * 12. KRY-TGT-12: High-contrast tactile visual feedback (:active scale, :focus-visible outline).
 * 13. KRY-TGT-13: Bilingual Arabic RTL & English LTR parity in app/i18n.js under kryTouchControls.*.
 * 14. KRY-TGT-14: Touch target audit score achieves 100% compliance across all rendered components.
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
console.log("  TEST SUITE #125: KRY™ LARGE TOUCH TARGETS (≥ 48x48px) & ACCESSIBILITY");
console.log("===============================================================================\n");

// -----------------------------------------------------------------------------
// Test 1: Module Exports Verification
// -----------------------------------------------------------------------------
runTest("KRY-TGT-01: Module exports all catalogs, renderers, and touch target audit helpers", function () {
  assert.ok(KryTouchControlsUI, "Module should exist");
  assert.equal(KryTouchControlsUI.MIN_TOUCH_TARGET_SIZE, 48);
  assert.equal(KryTouchControlsUI.IDEAL_EMERGENCY_TARGET_SIZE, 56);
  assert.ok(Array.isArray(KryTouchControlsUI.DYSPNEA_LEVELS), "DYSPNEA_LEVELS should be array");
  assert.ok(Array.isArray(KryTouchControlsUI.DEFAULT_QUICK_ACTIONS), "DEFAULT_QUICK_ACTIONS should be array");
  assert.equal(typeof KryTouchControlsUI.renderLargeTouchButton, "function");
  assert.equal(typeof KryTouchControlsUI.renderEmergencyActionCard, "function");
  assert.equal(typeof KryTouchControlsUI.renderPatientQuickActionsBar, "function");
  assert.equal(typeof KryTouchControlsUI.renderDyspneaResponseGrid, "function");
  assert.equal(typeof KryTouchControlsUI.renderKryTouchControlsShowcase, "function");
  assert.equal(typeof KryTouchControlsUI.auditTouchTargets, "function");
});

// -----------------------------------------------------------------------------
// Test 2: Touch Target Standard (>= 48px)
// -----------------------------------------------------------------------------
runTest("KRY-TGT-02: Touch target size threshold strictly enforces >= 48px standard", function () {
  var btnHtml = KryTouchControlsUI.renderLargeTouchButton({
    text: "Confirm Action",
    size: "large"
  });

  assert.ok(btnHtml.indexOf("kry-touch-size-48") !== -1, "Applies kry-touch-size-48 class");
  assert.equal(KryTouchControlsUI.MIN_TOUCH_TARGET_SIZE >= 48, true);
});

// -----------------------------------------------------------------------------
// Test 3: Emergency Touch Target (>= 56px)
// -----------------------------------------------------------------------------
runTest("KRY-TGT-03: Emergency respiratory action buttons enforce high-visibility >= 56px touch target", function () {
  var emergencyBtnHtml = KryTouchControlsUI.renderLargeTouchButton({
    text: "Emergency SOS",
    size: "emergency",
    variant: "emergency"
  });

  assert.ok(emergencyBtnHtml.indexOf("kry-touch-size-56") !== -1, "Applies kry-touch-size-56 class");
  assert.ok(emergencyBtnHtml.indexOf("kry-touch-var-emergency") !== -1, "Applies emergency styling");
  assert.equal(KryTouchControlsUI.IDEAL_EMERGENCY_TARGET_SIZE >= 56, true);
});

// -----------------------------------------------------------------------------
// Test 4: Button Accessibility Semantics
// -----------------------------------------------------------------------------
runTest("KRY-TGT-04: Button component rendering produces accessible markup (role='button', tabindex='0')", function () {
  var btn = KryTouchControlsUI.renderLargeTouchButton({
    id: "test_accessible_btn",
    text: "Start Breathing Test",
    icon: "🫁",
    badge: "1 min",
    ariaLabel: "Start 1 minute guided breathing test"
  });

  assert.ok(btn.indexOf('role="button"') !== -1, "role='button' explicitly declared");
  assert.ok(btn.indexOf('tabindex="0"') !== -1, "tabindex='0' allows keyboard focus");
  assert.ok(btn.indexOf('aria-label="Start 1 minute guided breathing test"') !== -1, "aria-label declared");
  assert.ok(btn.indexOf('<bdi>1 min</bdi>') !== -1, "Badge isolated in <bdi>");
});

// -----------------------------------------------------------------------------
// Test 5: Emergency Action Card Rendering
// -----------------------------------------------------------------------------
runTest("KRY-TGT-05: Emergency action card renders 1-tap SOS and Call Doctor buttons with distinct variants", function () {
  var cardHtml = KryTouchControlsUI.renderEmergencyActionCard({
    emergencyPhone: "997",
    doctorName: "Dr. Layla"
  }, "ar");

  assert.ok(cardHtml.indexOf('id="kry_btn_emergency_sos"') !== -1, "Contains emergency SOS button");
  assert.ok(cardHtml.indexOf('id="kry_btn_call_doctor"') !== -1, "Contains call doctor button");
  assert.ok(cardHtml.indexOf("kry-touch-size-56") !== -1, "SOS button has 56px target");
  assert.ok(cardHtml.indexOf("kry-touch-size-48") !== -1, "Call doctor has 48px target");
  assert.ok(cardHtml.indexOf("<bdi>997</bdi>") !== -1, "Emergency phone isolated in <bdi>");
});

// -----------------------------------------------------------------------------
// Test 6: Patient Quick Actions Grid
// -----------------------------------------------------------------------------
runTest("KRY-TGT-06: Patient quick actions grid renders 4 high-priority 48px action tiles", function () {
  var gridHtml = KryTouchControlsUI.renderPatientQuickActionsBar(null, "ar");

  assert.ok(gridHtml.indexOf("kry-quick-actions-section") !== -1, "Contains quick actions container");
  assert.ok(gridHtml.indexOf("kry_action_breathing_test") !== -1, "Breathing test tile present");
  assert.ok(gridHtml.indexOf("kry_action_call_doctor") !== -1, "Call doctor tile present");
  assert.ok(gridHtml.indexOf("kry_action_view_prescription") !== -1, "Prescription tile present");
  assert.ok(gridHtml.indexOf("kry_action_log_vitals") !== -1, "Vitals tile present");
  assert.ok(gridHtml.indexOf("kry-touch-size-48") !== -1, "All tiles enforce 48px min-height");
});

// -----------------------------------------------------------------------------
// Test 7: Dyspnea Severity Selector
// -----------------------------------------------------------------------------
runTest("KRY-TGT-07: Dyspnea severity selector renders large 56px touch cards with role='radiogroup'", function () {
  var dyspneaHtml = KryTouchControlsUI.renderDyspneaResponseGrid("moderate", "ar");

  assert.ok(dyspneaHtml.indexOf('role="radiogroup"') !== -1, "Has role='radiogroup'");
  assert.ok(dyspneaHtml.indexOf('role="radio"') !== -1, "Cards have role='radio'");
  assert.ok(dyspneaHtml.indexOf("kry-touch-size-56") !== -1, "Severity cards enforce 56px touch target");
  assert.ok(dyspneaHtml.indexOf('data-level-id="mild"') !== -1, "Mild card present");
  assert.ok(dyspneaHtml.indexOf('data-level-id="critical"') !== -1, "Critical card present");
});

// -----------------------------------------------------------------------------
// Test 8: Single-Tap Level Selection Toggle
// -----------------------------------------------------------------------------
runTest("KRY-TGT-08: Single-tap level selection toggles active state (aria-checked='true', checkmark glyph)", function () {
  var selectedHtml = KryTouchControlsUI.renderDyspneaResponseGrid("severe", "en");

  assert.ok(selectedHtml.indexOf('data-level-id="severe"') !== -1);
  assert.ok(selectedHtml.indexOf('aria-checked="true"') !== -1, "Selected card has aria-checked='true'");
  assert.ok(selectedHtml.indexOf("kry-level-card-selected") !== -1, "Active visual class attached");
  assert.ok(selectedHtml.indexOf("kry-level-check") !== -1, "Visual checkmark rendered");
});

// -----------------------------------------------------------------------------
// Test 9: Strict Anti-XSS Sanitization
// -----------------------------------------------------------------------------
runTest("KRY-TGT-09: Anti-XSS sanitization neutralizes malicious scripts in button labels and badges", function () {
  var xssPayload = '<script>alert("xss")</script><img src=x onerror=1>';
  var sanitizedBtn = KryTouchControlsUI.renderLargeTouchButton({
    text: xssPayload,
    badge: xssPayload
  });

  assert.ok(sanitizedBtn.indexOf("<script>") === -1, "Raw script tag eliminated");
  assert.ok(sanitizedBtn.indexOf("&lt;script&gt;") !== -1, "Script tag escaped");
  assert.ok(sanitizedBtn.indexOf("<img") === -1, "Raw img tag eliminated");
  assert.ok(sanitizedBtn.indexOf("&lt;img") !== -1, "Img tag escaped");
});

// -----------------------------------------------------------------------------
// Test 10: BiDi Isolation (<bdi>) on Numbers and Badges
// -----------------------------------------------------------------------------
runTest("KRY-TGT-10: BiDi isolation (<bdi>) on emergency phone numbers and action badges", function () {
  var emergencyCard = KryTouchControlsUI.renderEmergencyActionCard({ emergencyPhone: "+966-123" }, "ar");
  assert.ok(emergencyCard.indexOf("<bdi>+966-123</bdi>") !== -1, "Phone number enclosed in <bdi>");

  var tileGrid = KryTouchControlsUI.renderPatientQuickActionsBar(null, "ar");
  assert.ok(tileGrid.indexOf("<bdi>") !== -1, "Tile badge enclosed in <bdi>");
});

// -----------------------------------------------------------------------------
// Test 11: CSS Compliance in app/styles.css
// -----------------------------------------------------------------------------
runTest("KRY-TGT-11: CSS compliance check in app/styles.css (.kry-touch-size-48, .kry-touch-size-56)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf(".kry-touch-size-48") !== -1, ".kry-touch-size-48 defined");
  assert.ok(css.indexOf("min-height: 48px") !== -1, "min-height: 48px enforced");
  assert.ok(css.indexOf("min-width: 48px") !== -1, "min-width: 48px enforced");
  assert.ok(css.indexOf(".kry-touch-size-56") !== -1, ".kry-touch-size-56 defined");
  assert.ok(css.indexOf("min-height: 56px") !== -1, "min-height: 56px enforced");
  assert.ok(css.indexOf("@media (max-width: 640px)") !== -1, "Mobile media query defined");
});

// -----------------------------------------------------------------------------
// Test 12: High-Contrast Tactile Visual Feedback
// -----------------------------------------------------------------------------
runTest("KRY-TGT-12: High-contrast tactile visual feedback (:active scale, :focus-visible outline)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf(".kry-touch-btn:active") !== -1 && css.indexOf("scale(0.98)") !== -1, "Active scale feedback defined");
  assert.ok(css.indexOf(".kry-touch-btn:focus-visible") !== -1 && css.indexOf("outline:") !== -1, "Focus-visible ring defined");
});

// -----------------------------------------------------------------------------
// Test 13: Bilingual Parity in app/i18n.js
// -----------------------------------------------------------------------------
runTest("KRY-TGT-13: Bilingual Arabic RTL & English LTR parity in app/i18n.js under kryTouchControls.*", function () {
  assert.ok(i18n.translations.ar.kryTouchControls, "Arabic kryTouchControls exists");
  assert.ok(i18n.translations.en.kryTouchControls, "English kryTouchControls exists");

  var arKeys = Object.keys(i18n.translations.ar.kryTouchControls);
  var enKeys = Object.keys(i18n.translations.en.kryTouchControls);

  assert.ok(arKeys.length >= 15, "At least 15 keys in Arabic");
  assert.equal(arKeys.length, enKeys.length, "Exact key parity between AR and EN");
  assert.deepEqual(arKeys.filter(function (k) { return enKeys.indexOf(k) === -1; }), [], "Zero missing keys");
});

// -----------------------------------------------------------------------------
// Test 14: Touch Target Audit 100% Score
// -----------------------------------------------------------------------------
runTest("KRY-TGT-14: Touch target audit score achieves 100% compliance across all rendered components", function () {
  var showcaseAr = KryTouchControlsUI.renderKryTouchControlsShowcase({}, { lang: "ar" });
  var auditAr = KryTouchControlsUI.auditTouchTargets(showcaseAr);
  assert.equal(auditAr.isCompliant, true, "Arabic showcase must be compliant");
  assert.equal(auditAr.score, 100, "Arabic audit score must be 100%");

  var showcaseEn = KryTouchControlsUI.renderKryTouchControlsShowcase({}, { lang: "en" });
  var auditEn = KryTouchControlsUI.auditTouchTargets(showcaseEn);
  assert.equal(auditEn.isCompliant, true, "English showcase must be compliant");
  assert.equal(auditEn.score, 100, "English audit score must be 100%");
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

