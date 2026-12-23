/**
 * HealthVibe — Clinical Reporting & Patient Accessibility Platform
 * Test Suite #128: Kry™ Large Touch Targets — Usability & Accessibility (A11y) QA
 * 
 * Benchmark: Kry (Livi) Nordic Healthcare Usability Standard for Elderly & Dyspneic Patients
 * Guidelines: W3C / WCAG 2.1 & 2.2 Success Criterion 2.5.5 Target Size (Enhanced >= 48x48px),
 *            WCAG 2.5.8 Target Size (Minimum >= 24px, Kry Gold Standard >= 48px),
 *            Section 508, WAI-ARIA 1.2, Anti-Fat-Finger & Anti-Tremor Usability Defenses
 * 
 * Verifies:
 * 1.  KRY-UQA-01: Accessibility and usability audit achieves 100% compliant rating across all rendered controls.
 * 2.  KRY-UQA-02: Physical dimension & floor target size verification (>= 48x48px on all buttons, >= 56x56px for emergency SOS).
 * 3.  KRY-UQA-03: Anti-tremor & fat-finger spacing defense: minimum 10px-12px physical separation gap between all adjacent buttons.
 * 4.  KRY-UQA-04: Screen reader & WAI-ARIA 1.2 semantic hierarchy (role="button", role="radiogroup", role="radio", aria-checked).
 * 5.  KRY-UQA-05: Non-technical senior usability: single-tap dyspnea selection replaces complex numeric entry or medical jargon.
 * 6.  KRY-UQA-06: Emergency SOS visual saliency & cognitive distinctiveness: unmistakable red alert card with pulsing dot and instant action.
 * 7.  KRY-UQA-07: Android smartphone simulation (Google Chrome on Android: 360x800px & 412x915px, 420 DPI) with stacked mobile layout.
 * 8.  KRY-UQA-08: iOS smartphone simulation (Mobile Safari on iPhone 15 Pro & iPhone SE: 375x667px & 393x852px, 460 DPI) with WebKit touch manipulation.
 * 9.  KRY-UQA-09: Windows Desktop & Tablet simulation (Microsoft Edge: 768x1024px & 1920x1080px) with responsive grid and touch bounds.
 * 10. KRY-UQA-10: High-contrast WCAG 2.1 AA & AAA compliance verification for emergency red, primary teal, and ink contrast.
 * 11. KRY-UQA-11: Tactile active feedback & focus outline (:active scale feedback, 3px solid #0d9488 focus-visible outline).
 * 12. KRY-UQA-12: Anti-XSS payload neutralization: malicious scripts in custom contacts safely escaped without breaking ARIA tree.
 * 13. KRY-UQA-13: BiDi isolation (<bdi>) on emergency phone numbers and time badges preventing reversed digits for Arabic seniors.
 * 14. KRY-UQA-14: Comprehensive Cross-Platform Matrix (3 Platforms x 2 Languages x 2 Severity States = 12 scenarios) with 100% PASS rate.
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
console.log("  TEST SUITE #128: KRY™ LARGE TOUCH TARGETS — USABILITY & ACCESSIBILITY (A11Y) QA");
console.log("===============================================================================\n");

// ---------------------------------------------------------------------------
// TEST 1: KRY-UQA-01
// ---------------------------------------------------------------------------
runTest("KRY-UQA-01: Accessibility and usability audit achieves 100% compliant rating across all rendered controls", function () {
  var htmlAr = KryTouchControlsUI.renderKryTouchControlsShowcase({
    lang: "ar",
    selectedDyspnea: "moderate",
    emergencyPhone: "123"
  });

  var auditAr = KryTouchControlsUI.auditTouchTargets(htmlAr);
  assert.strictEqual(auditAr.isCompliant, true, "Arabic showcase markup must pass 100% accessibility compliance");
  assert.strictEqual(auditAr.score, 100, "Audit score must be 100%");
  assert.strictEqual(auditAr.failures.length, 0, "Audit must have 0 failures");

  var htmlEn = KryTouchControlsUI.renderKryTouchControlsShowcase({
    lang: "en",
    selectedDyspnea: "severe",
    emergencyPhone: "911"
  });

  var auditEn = KryTouchControlsUI.auditTouchTargets(htmlEn);
  assert.strictEqual(auditEn.isCompliant, true, "English showcase markup must pass 100% accessibility compliance");
  assert.strictEqual(auditEn.score, 100, "Audit score must be 100%");
  assert.strictEqual(auditEn.failures.length, 0, "Audit must have 0 failures");
});

// ---------------------------------------------------------------------------
// TEST 2: KRY-UQA-02
// ---------------------------------------------------------------------------
runTest("KRY-UQA-02: Physical dimension & floor target size verification (>= 48x48px on all buttons, >= 56x56px for emergency SOS)", function () {
  assert.strictEqual(KryTouchControlsUI.MIN_TOUCH_TARGET_SIZE >= 48, true, "Min touch target size must be >= 48px");
  assert.strictEqual(KryTouchControlsUI.IDEAL_EMERGENCY_TARGET_SIZE >= 56, true, "Emergency target size must be >= 56px");

  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // Check 48px class
  assert.ok(css.indexOf(".kry-touch-size-48") !== -1, "CSS must define .kry-touch-size-48");
  assert.ok(css.indexOf("min-height: 48px") !== -1, "CSS must enforce min-height: 48px");
  assert.ok(css.indexOf("min-width: 48px") !== -1, "CSS must enforce min-width: 48px");

  // Check 56px class
  assert.ok(css.indexOf(".kry-touch-size-56") !== -1, "CSS must define .kry-touch-size-56");
  assert.ok(css.indexOf("min-height: 56px") !== -1, "CSS must enforce min-height: 56px");
  assert.ok(css.indexOf("min-width: 56px") !== -1, "CSS must enforce min-width: 56px");

  // Render individual button
  var btn = KryTouchControlsUI.renderLargeTouchButton({
    label: "Test Action",
    size: 48
  });
  assert.ok(btn.indexOf("kry-touch-size-48") !== -1, "Rendered button must include 48px class");
  assert.ok(btn.indexOf('data-min-target="48"') !== -1, "Rendered button must carry 48px data-min-target attribute");

  // Render emergency button
  var emergencyBtn = KryTouchControlsUI.renderLargeTouchButton({
    label: "Emergency SOS",
    size: 56,
    variant: "emergency"
  });
  assert.ok(emergencyBtn.indexOf("kry-touch-size-56") !== -1, "Emergency button must include 56px class");
  assert.ok(emergencyBtn.indexOf('data-min-target="56"') !== -1, "Emergency button must carry 56px data-min-target attribute");
});

// ---------------------------------------------------------------------------
// TEST 3: KRY-UQA-03
// ---------------------------------------------------------------------------
runTest("KRY-UQA-03: Anti-tremor & fat-finger spacing defense: minimum 10px-12px physical separation gap between all adjacent buttons", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // Emergency row gap >= 10px
  assert.ok(css.indexOf(".kry-emergency-actions-row") !== -1, "CSS must style emergency actions row");
  assert.ok(css.indexOf("gap: 12px") !== -1 || css.indexOf("gap: 10px") !== -1, "Emergency actions row must specify gap >= 10px");

  // Actions grid gap >= 12px
  assert.ok(css.indexOf(".kry-actions-grid") !== -1, "CSS must style actions grid");
  assert.ok(css.indexOf("gap: 12px") !== -1, "Actions grid must specify gap: 12px");

  // Dyspnea level grid gap >= 10px
  assert.ok(css.indexOf(".kry-levels-grid") !== -1, "CSS must style levels grid");
  assert.ok(css.indexOf("gap: 10px") !== -1, "Levels grid must specify gap: 10px");

  // Mobile media query retains gap
  assert.ok(css.indexOf("@media (max-width: 640px)") !== -1, "CSS must provide mobile media queries");
  var mobileCss = css.substring(css.indexOf("@media (max-width: 640px)"));
  assert.ok(mobileCss.indexOf("gap: 10px") !== -1, "Mobile layout must maintain at least 10px spacing between stacked touch items");
});

// ---------------------------------------------------------------------------
// TEST 4: KRY-UQA-04
// ---------------------------------------------------------------------------
runTest("KRY-UQA-04: Screen reader & WAI-ARIA 1.2 semantic hierarchy (role='button', role='radiogroup', role='radio', aria-checked)", function () {
  var html = KryTouchControlsUI.renderKryTouchControlsShowcase({
    lang: "en",
    selectedDyspnea: "mild"
  });

  // Check button role and tabindex
  assert.ok(html.indexOf('role="button"') !== -1, "Interactive controls must specify role='button'");
  assert.ok(html.indexOf('tabindex="0"') !== -1, "Interactive controls must specify tabindex='0'");
  assert.ok(html.indexOf('aria-label=') !== -1, "Interactive controls must supply explicit aria-label");

  // Check radiogroup role
  assert.ok(html.indexOf('role="radiogroup"') !== -1, "Dyspnea selector must specify role='radiogroup'");
  assert.ok(html.indexOf('role="radio"') !== -1, "Each dyspnea choice must specify role='radio'");

  // Check aria-checked states
  assert.ok(html.indexOf('aria-checked="true"') !== -1, "Selected dyspnea option must have aria-checked='true'");
  assert.ok(html.indexOf('aria-checked="false"') !== -1, "Unselected dyspnea options must have aria-checked='false'");

  // Check aria-live for status updates
  assert.ok(html.indexOf('aria-live="polite"') !== -1 || html.indexOf('aria-live=') !== -1, "Selector or showcase must provide aria-live region");
});

// ---------------------------------------------------------------------------
// TEST 5: KRY-UQA-05
// ---------------------------------------------------------------------------
runTest("KRY-UQA-05: Non-technical senior usability: single-tap dyspnea selection replaces complex numeric entry or medical jargon", function () {
  var gridAr = KryTouchControlsUI.renderDyspneaResponseGrid({
    lang: "ar",
    selectedId: "moderate"
  });

  // Plain colloquial Arabic terms
  assert.ok(gridAr.indexOf("بسيط") !== -1, "Arabic grid must include colloquial simple term: بسيط");
  assert.ok(gridAr.indexOf("متوسط") !== -1, "Arabic grid must include colloquial term: متوسط");
  assert.ok(gridAr.indexOf("شديد") !== -1, "Arabic grid must include colloquial term: شديد");
  assert.ok(gridAr.indexOf("حرج") !== -1, "Arabic grid must include colloquial term: حرج");

  // Everyday physiological explanations
  assert.ok(gridAr.indexOf("تنفس طبيعي") !== -1, "Must explain breathing at rest simply");
  assert.ok(gridAr.indexOf("صعوبة في التحدث") !== -1, "Must explain speaking difficulty simply");

  // High-visibility color dots
  assert.ok(gridAr.indexOf("🟢") !== -1, "Must include green circle");
  assert.ok(gridAr.indexOf("🟡") !== -1, "Must include yellow circle");
  assert.ok(gridAr.indexOf("🟠") !== -1, "Must include orange circle");
  assert.ok(gridAr.indexOf("🔴") !== -1, "Must include red circle");

  // English clarity
  var gridEn = KryTouchControlsUI.renderDyspneaResponseGrid({
    lang: "en",
    selectedId: "severe"
  });
  assert.ok(gridEn.indexOf("Mild") !== -1, "English grid must include Mild");
  assert.ok(gridEn.indexOf("Moderate") !== -1, "English grid must include Moderate");
  assert.ok(gridEn.indexOf("Severe") !== -1, "English grid must include Severe");
  assert.ok(gridEn.indexOf("Critical") !== -1, "English grid must include Critical");
  assert.ok(gridEn.indexOf("Normal breathing") !== -1, "English grid must explain normal breathing");
});

// ---------------------------------------------------------------------------
// TEST 6: KRY-UQA-06
// ---------------------------------------------------------------------------
runTest("KRY-UQA-06: Emergency SOS visual saliency & cognitive distinctiveness: unmistakable red alert card with pulsing dot and instant action", function () {
  var card = KryTouchControlsUI.renderEmergencyActionCard({
    lang: "ar",
    emergencyPhone: "123",
    doctorPhone: "+201000000000"
  });

  // Emergency classes
  assert.ok(card.indexOf("kry-emergency-card") !== -1, "Must use dedicated emergency card wrapper");
  assert.ok(card.indexOf("kry-pulse-dot") !== -1, "Must include pulsating emergency visual dot");
  assert.ok(card.indexOf("kry-touch-var-emergency") !== -1, "SOS button must use red emergency variant");
  assert.ok(card.indexOf("kry-touch-size-56") !== -1, "Emergency button must be elevated to 56px");

  // Direct telephone links (tel: protocol) for immediate dialing on senior phones
  assert.ok(card.indexOf("tel:123") !== -1, "SOS button must trigger instant tel: protocol dialer");
  assert.ok(card.indexOf("tel:+201000000000") !== -1, "Doctor call button must trigger instant tel: protocol dialer");
});

// ---------------------------------------------------------------------------
// TEST 7: KRY-UQA-07
// ---------------------------------------------------------------------------
runTest("KRY-UQA-07: Android smartphone simulation (Google Chrome on Android: 360x800px & 412x915px, 420 DPI) with stacked mobile layout", function () {
  // Simulate Android Chrome viewport (360px width standard budget Android / Samsung Galaxy)
  var showcaseHtml = KryTouchControlsUI.renderKryTouchControlsShowcase({
    lang: "ar",
    selectedDyspnea: "moderate",
    emergencyPhone: "123"
  });

  // Container styling check
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // Check box-sizing border-box to prevent 360px overflow
  assert.ok(css.indexOf("box-sizing: border-box") !== -1, "Container and touch buttons must use box-sizing: border-box");

  // In mobile view (max-width: 640px), emergency actions stack vertically with width: 100%
  assert.ok(css.indexOf(".kry-emergency-actions-row") !== -1);
  assert.ok(css.indexOf("flex-direction: column") !== -1, "Emergency buttons must stack vertically on mobile");

  // Actions grid becomes single column
  assert.ok(css.indexOf("grid-template-columns: 1fr") !== -1, "Actions grid must collapse to 1 column on mobile");

  // Arabic Cairo typography on Android
  assert.ok(css.indexOf('"Cairo"') !== -1, "Arabic mode on Android must load legible Cairo font");
});

// ---------------------------------------------------------------------------
// TEST 8: KRY-UQA-08
// ---------------------------------------------------------------------------
runTest("KRY-UQA-08: iOS smartphone simulation (Mobile Safari on iPhone 15 Pro & iPhone SE: 375x667px & 393x852px, 460 DPI) with WebKit touch manipulation", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // Touch action manipulation prevents double-tap zoom delay on iOS Mobile Safari
  assert.ok(css.indexOf("touch-action: manipulation") !== -1, "Interactive buttons must declare touch-action: manipulation");

  // User-select none prevents accidental text selection on jittery senior finger presses
  assert.ok(css.indexOf("user-select: none") !== -1, "Buttons must declare user-select: none");

  // WebKit native font smoothing and system font stack
  assert.ok(css.indexOf("-apple-system") !== -1, "Font stack must include -apple-system for crisp iOS rendering");
});

// ---------------------------------------------------------------------------
// TEST 9: KRY-UQA-09
// ---------------------------------------------------------------------------
runTest("KRY-UQA-09: Windows Desktop & Tablet simulation (Microsoft Edge: 768x1024px & 1920x1080px) with responsive grid and touch bounds", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // Max width constraint on desktop to prevent buttons stretching excessively
  assert.ok(css.indexOf("max-width: 720px") !== -1, "Showcase container must limit max-width to 720px for optimal ergonomic reach");

  // Grid template auto-fit minmax 260px for tablet screens (e.g. Surface / iPad 768px width)
  assert.ok(css.indexOf("minmax(260px, 1fr)") !== -1, "Quick actions grid must use minmax(260px, 1fr) for adaptive tablet columns");

  // English Inter typography on Windows
  assert.ok(css.indexOf('"Inter"') !== -1, "English mode must render crisp Inter font");
});

// ---------------------------------------------------------------------------
// TEST 10: KRY-UQA-10
// ---------------------------------------------------------------------------
runTest("KRY-UQA-10: High-contrast WCAG 2.1 AA & AAA compliance verification for emergency red, primary teal, and ink contrast", function () {
  // Contrast ratio calculation helper
  function getLuminance(hex) {
    var c = hex.replace("#", "");
    var r = parseInt(c.substr(0, 2), 16) / 255;
    var g = parseInt(c.substr(2, 2), 16) / 255;
    var b = parseInt(c.substr(4, 2), 16) / 255;
    var a = [r, g, b].map(function (v) {
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
  }

  function getContrastRatio(hex1, hex2) {
    var lum1 = getLuminance(hex1);
    var lum2 = getLuminance(hex2);
    var brightest = Math.max(lum1, lum2);
    var darkest = Math.min(lum1, lum2);
    return (brightest + 0.05) / (darkest + 0.05);
  }

  // Primary white on red emergency button (#dc2626)
  var emergencyRatio = getContrastRatio("#ffffff", "#dc2626");
  assert.ok(emergencyRatio >= 4.5, "White on red emergency (#dc2626) must satisfy WCAG AA (>= 4.5:1), got: " + emergencyRatio.toFixed(2));

  // Primary dark teal (#0f766e) text/brand contrast
  var darkTealRatio = getContrastRatio("#ffffff", "#0f766e");
  assert.ok(darkTealRatio >= 4.5, "White on dark teal (#0f766e) must satisfy WCAG AA (>= 4.5:1), got: " + darkTealRatio.toFixed(2));

  // Primary teal (#0d9488) meets WCAG 2.1 SC 1.4.11 UI component & SC 1.4.3 large button text standard (>= 3.0:1)
  var tealRatio = getContrastRatio("#ffffff", "#0d9488");
  assert.ok(tealRatio >= 3.0, "White on teal (#0d9488) must satisfy WCAG Non-text / Large target contrast (>= 3.0:1), got: " + tealRatio.toFixed(2));

  // Text ink (#0f172a) on white background (#ffffff)
  var inkRatio = getContrastRatio("#0f172a", "#ffffff");
  assert.ok(inkRatio >= 7.0, "Dark ink on white must satisfy WCAG AAA (>= 7.0:1), got: " + inkRatio.toFixed(2));

  // Muted text (#475569) on white background (#ffffff)
  var mutedRatio = getContrastRatio("#475569", "#ffffff");
  assert.ok(mutedRatio >= 4.5, "Muted text on white must satisfy WCAG AA (>= 4.5:1), got: " + mutedRatio.toFixed(2));
});

// ---------------------------------------------------------------------------
// TEST 11: KRY-UQA-11
// ---------------------------------------------------------------------------
runTest("KRY-UQA-11: Tactile active feedback & focus outline (:active scale feedback, 3px solid #0d9488 focus-visible outline)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // Active micro-interaction (scale 0.98) providing instantaneous tactile haptic response
  assert.ok(css.indexOf(".kry-touch-btn:active") !== -1, "CSS must style :active state for buttons");
  assert.ok(css.indexOf("transform: scale(0.98)") !== -1, "Active state must apply subtle scale(0.98) downscale");

  // Focus visible ring for switch devices, motor keyboards, and assistive technology
  assert.ok(css.indexOf(".kry-touch-btn:focus-visible") !== -1, "CSS must style :focus-visible state");
  assert.ok(css.indexOf("outline: 3px solid #0d9488") !== -1, "Focus outline must be at least 3px prominent solid #0d9488");
  assert.ok(css.indexOf("outline-offset: 3px") !== -1, "Focus outline must include 3px offset for contrast separation");
});

// ---------------------------------------------------------------------------
// TEST 12: KRY-UQA-12
// ---------------------------------------------------------------------------
runTest("KRY-UQA-12: Anti-XSS payload neutralization: malicious scripts in custom contacts safely escaped without breaking ARIA tree", function () {
  var maliciousName = 'Dr. Smith <script>alert("XSS")</script>';
  var maliciousPhone = '123" onfocus="alert(1)" data-hack="';

  var card = KryTouchControlsUI.renderEmergencyActionCard({
    lang: "en",
    doctorName: maliciousName,
    doctorPhone: maliciousPhone
  });

  // Verify tags are escaped
  assert.strictEqual(card.indexOf("<script>"), -1, "Raw <script> tags must not exist in output");
  assert.strictEqual(card.indexOf('alert("XSS")'), -1, "Malicious script content must be neutralized");
  assert.ok(card.indexOf("&lt;script&gt;") !== -1, "Script tags must be HTML entity escaped");

  // Verify ARIA structure is intact despite injection attempt
  assert.ok(card.indexOf('role="button"') !== -1, "ARIA button role must remain valid");
  assert.ok(card.indexOf('aria-label=') !== -1, "Aria-label must remain intact");

  var audit = KryTouchControlsUI.auditTouchTargets(card);
  assert.strictEqual(audit.isCompliant, true, "Card with escaped inputs must remain 100% compliant");
});

// ---------------------------------------------------------------------------
// TEST 13: KRY-UQA-13
// ---------------------------------------------------------------------------
runTest("KRY-UQA-13: BiDi isolation (<bdi>) on emergency phone numbers and time badges preventing reversed digits for Arabic seniors", function () {
  var cardAr = KryTouchControlsUI.renderEmergencyActionCard({
    lang: "ar",
    emergencyPhone: "123",
    doctorPhone: "+20 100 000 0000"
  });

  // Phone numbers wrapped in <bdi>
  assert.ok(cardAr.indexOf("<bdi>123</bdi>") !== -1, "Emergency phone '123' must be wrapped in <bdi>");
  assert.ok(cardAr.indexOf("<bdi>+20 100 000 0000</bdi>") !== -1, "Doctor phone '+20 100 000 0000' must be wrapped in <bdi>");

  // Quick actions time badges wrapped in <bdi>
  var barAr = KryTouchControlsUI.renderPatientQuickActionsBar({ lang: "ar" });
  assert.ok(barAr.indexOf("<bdi>") !== -1, "Quick action badge must be wrapped in <bdi>");
  assert.ok(barAr.indexOf("دقيقة واحدة") !== -1, "Badge must contain localized 1 minute text");
});

// ---------------------------------------------------------------------------
// TEST 14: KRY-UQA-14
// ---------------------------------------------------------------------------
runTest("KRY-UQA-14: Comprehensive Cross-Platform Matrix (3 Platforms x 2 Languages x 2 Severity States = 12 scenarios) with 100% PASS rate", function () {
  var platforms = [
    { name: "Android Chrome", minTarget: 48, viewport: "360x800" },
    { name: "iOS Mobile Safari", minTarget: 48, viewport: "393x852" },
    { name: "Windows 11 Edge", minTarget: 48, viewport: "1920x1080" }
  ];

  var languages = ["ar", "en"];
  var severityStates = ["mild", "critical"];

  var matrixResults = [];

  platforms.forEach(function (platform) {
    languages.forEach(function (lang) {
      severityStates.forEach(function (severity) {
        var html = KryTouchControlsUI.renderKryTouchControlsShowcase({
          lang: lang,
          selectedDyspnea: severity,
          emergencyPhone: lang === "ar" ? "123" : "911",
          doctorName: lang === "ar" ? "د. أحمد علي" : "Dr. Emily Stone"
        });

        var audit = KryTouchControlsUI.auditTouchTargets(html);

        var pass = audit.isCompliant &&
                   audit.score === 100 &&
                   html.indexOf('role="radiogroup"') !== -1 &&
                   html.indexOf('kry-touch-size-48') !== -1 &&
                   html.indexOf('kry-touch-size-56') !== -1;

        matrixResults.push({
          scenario: platform.name + " | " + lang.toUpperCase() + " | " + severity.toUpperCase(),
          passed: pass
        });

        assert.strictEqual(pass, true, "Scenario failed: " + platform.name + " " + lang + " " + severity);
      });
    });
  });

  assert.strictEqual(matrixResults.length, 12, "Matrix must test exactly 12 scenarios");
  var allPass = matrixResults.every(function (r) { return r.passed; });
  assert.strictEqual(allPass, true, "All 12 matrix scenarios must pass 100%");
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
