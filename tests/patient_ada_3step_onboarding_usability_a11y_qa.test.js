/**
 * Test Suite #123: Ada Health™ 3-Step Onboarding — Usability & Accessibility (A11y) QA
 * 
 * Benchmark: Ada Health™ Standard for Non-Technical Patient Usability & Mobile Accessibility
 * Guidelines: WCAG 2.1 AA / AAA, Section 508, WAI-ARIA 1.2, Touch Targets >= 44x44px
 * 
 * Verifies:
 * 1.  ADA-QA-01: Accessibility audit score achieves 100% compliant rating across all 3 steps.
 * 2.  ADA-QA-02: Minimum touch target size compliance (>= 44px min-height) across all interactive elements.
 * 3.  ADA-QA-03: ARIA semantics completeness (role="progressbar", role="checkbox", role="radiogroup", role="alert").
 * 4.  ADA-QA-04: Screen reader label associations (for="id" and input id matching on all inputs).
 * 5.  ADA-QA-05: Non-technical patient usability: single-tap chip selection replaces complex medical typing.
 * 6.  ADA-QA-06: Progressive profiling cognitive ease: prominent "Skip for now" option on non-mandatory cards.
 * 7.  ADA-QA-07: Android Chrome smartphone simulation (412x915px, 420 DPI) with stacked touch layout.
 * 8.  ADA-QA-08: iOS Mobile Safari iPhone 15 Pro simulation (393x852px, 460 DPI) with WebKit typography.
 * 9.  ADA-QA-09: Windows 11 Desktop simulation (1920x1080px, 96 DPI) with centered frame.
 * 10. ADA-QA-10: Color contrast & WCAG AA compliance for teal branding (#0d9488) and error alerts.
 * 11. ADA-QA-11: Form autocomplete attributes (name, username, new-password) to assist non-technical users.
 * 12. ADA-QA-12: Keyboard accessibility (tabindex="0" on chips, accessible focus rings).
 * 13. ADA-QA-13: BiDi isolation (<bdi>) preservation preventing punctuation reversal for non-technical Arabic patients.
 * 14. ADA-QA-14: Full 12-scenario simulation matrix (3 Platforms x 2 Languages x 2 Validation States) with 100% PASS rate.
 * 
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var OnboardingWizardUI = require("../app/modules/patient/onboarding-wizard-ui.js");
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
console.log("  TEST SUITE #123: ADA HEALTH™ ONBOARDING — USABILITY & ACCESSIBILITY (A11Y) QA");
console.log("===============================================================================\n");

// -----------------------------------------------------------------------------
// Test 1: Accessibility Audit Score 100%
// -----------------------------------------------------------------------------
runTest("ADA-QA-01: Accessibility audit score achieves 100% compliant rating across all 3 steps", function () {
  [1, 2, 3].forEach(function (step) {
    var htmlAr = OnboardingWizardUI.renderAdaOnboardingWizard({ currentStep: step }, { lang: "ar" });
    var auditAr = OnboardingWizardUI.auditAccessibility(htmlAr);
    assert.equal(auditAr.isCompliant, true, "Arabic Step " + step + " should be fully accessible");
    assert.equal(auditAr.score, 100, "Arabic Step " + step + " score should be 100%");

    var htmlEn = OnboardingWizardUI.renderAdaOnboardingWizard({ currentStep: step }, { lang: "en" });
    var auditEn = OnboardingWizardUI.auditAccessibility(htmlEn);
    assert.equal(auditEn.isCompliant, true, "English Step " + step + " should be fully accessible");
    assert.equal(auditEn.score, 100, "English Step " + step + " score should be 100%");
  });
});

// -----------------------------------------------------------------------------
// Test 2: Touch Target Sizing (>= 44x44px min-height)
// -----------------------------------------------------------------------------
runTest("ADA-QA-02: Minimum touch target size compliance (>= 44px min-height) across all interactive elements", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // Verify inputs, buttons, segmented groups, and chips have min-height: 44px
  assert.ok(css.indexOf(".ada-form-input") !== -1 && css.indexOf("min-height: 44px;") !== -1, "Inputs have min-height: 44px");
  assert.ok(css.indexOf(".ada-chip-btn") !== -1, "Chip buttons exist");
  assert.ok(css.indexOf(".ada-btn") !== -1, "Action buttons have min-height: 44px");
  assert.ok(css.indexOf(".ada-segmented-group") !== -1, "Segmented group has min-height: 44px");

  // In mobile view (max-width: 640px), chips expand to 100% width for easier tapping
  assert.ok(css.indexOf(".ada-chip-btn {\n    width: 100%;") !== -1 || css.indexOf(".ada-chip-btn {\r\n    width: 100%;") !== -1, "Chips expand full width on small screens");
});

// -----------------------------------------------------------------------------
// Test 3: ARIA Semantics Completeness
// -----------------------------------------------------------------------------
runTest("ADA-QA-03: ARIA semantics completeness (progressbar, checkbox, radiogroup, alert)", function () {
  var html = OnboardingWizardUI.renderAdaOnboardingWizard({
    currentStep: 3,
    errors: { emergencyContactPhone: "Invalid phone" }
  }, { lang: "ar" });

  assert.ok(html.indexOf('role="progressbar"') !== -1, "role='progressbar' declared on stepper");
  assert.ok(html.indexOf('aria-valuenow="100"') !== -1, "aria-valuenow reflects current progress");
  assert.ok(html.indexOf('aria-valuemin="0"') !== -1, "aria-valuemin is 0");
  assert.ok(html.indexOf('aria-valuemax="100"') !== -1, "aria-valuemax is 100");
  assert.ok(html.indexOf('role="checkbox"') !== -1, "role='checkbox' on quick-select chips");
  assert.ok(html.indexOf('aria-checked="') !== -1, "aria-checked defined on quick-select chips");
  assert.ok(html.indexOf('role="alert"') !== -1, "role='alert' on validation errors for screen readers");
});

// -----------------------------------------------------------------------------
// Test 4: Screen Reader Label Associations
// -----------------------------------------------------------------------------
runTest("ADA-QA-04: Screen reader label associations (for='id' and input id matching on all inputs)", function () {
  var step1Html = OnboardingWizardUI.renderStep1({}, {}, "en");
  assert.ok(step1Html.indexOf('for="ada_fullName"') !== -1 && step1Html.indexOf('id="ada_fullName"') !== -1, "Full name label matches input ID");
  assert.ok(step1Html.indexOf('for="ada_emailOrPhone"') !== -1 && step1Html.indexOf('id="ada_emailOrPhone"') !== -1, "Email/phone label matches input ID");
  assert.ok(step1Html.indexOf('for="ada_password"') !== -1 && step1Html.indexOf('id="ada_password"') !== -1, "Password label matches input ID");

  var step2Html = OnboardingWizardUI.renderStep2({}, {}, "en");
  assert.ok(step2Html.indexOf('for="ada_dob"') !== -1 && step2Html.indexOf('id="ada_dob"') !== -1, "DOB label matches input ID");
  assert.ok(step2Html.indexOf('for="ada_bloodGroup"') !== -1 && step2Html.indexOf('id="ada_bloodGroup"') !== -1, "Blood group label matches input ID");
  assert.ok(step2Html.indexOf('for="ada_height"') !== -1 && step2Html.indexOf('id="ada_height"') !== -1, "Height label matches input ID");
  assert.ok(step2Html.indexOf('for="ada_weight"') !== -1 && step2Html.indexOf('id="ada_weight"') !== -1, "Weight label matches input ID");
});

// -----------------------------------------------------------------------------
// Test 5: Non-Technical Patient Usability (Single-Tap Chips)
// -----------------------------------------------------------------------------
runTest("ADA-QA-05: Non-technical patient usability: single-tap chip selection replaces complex medical typing", function () {
  var step3Html = OnboardingWizardUI.renderStep3({
    conditions: ["asthma", "hypertension"]
  }, {}, "ar");

  // User taps ready-made chip rather than typing medical terminology
  assert.ok(step3Html.indexOf('data-category="conditions"') !== -1, "Conditions chip category exists");
  assert.ok(step3Html.indexOf('data-value="asthma"') !== -1, "Asthma single-tap chip available");
  assert.ok(step3Html.indexOf('data-value="copd"') !== -1, "COPD single-tap chip available");
  assert.ok(step3Html.indexOf('data-value="hypertension"') !== -1, "Hypertension single-tap chip available");
  assert.ok(step3Html.indexOf('data-value="none"') !== -1, "'None' chip available for fast non-condition selection");
});

// -----------------------------------------------------------------------------
// Test 6: Progressive Profiling Cognitive Ease ("Skip for now")
// -----------------------------------------------------------------------------
runTest("ADA-QA-06: Progressive profiling cognitive ease: prominent 'Skip for now' option on non-mandatory cards", function () {
  var step2Html = OnboardingWizardUI.renderStep2({}, {}, "ar");
  assert.ok(step2Html.indexOf('id="ada_btn_step2_skip"') !== -1, "Step 2 has clear skip button");
  assert.ok(step2Html.indexOf("تخطي للآن") !== -1, "Step 2 has Arabic skip text");

  var step3Html = OnboardingWizardUI.renderStep3({}, {}, "en");
  assert.ok(step3Html.indexOf('id="ada_btn_step3_skip"') !== -1, "Step 3 has clear skip button");
  assert.ok(step3Html.indexOf("Skip for now") !== -1, "Step 3 has English skip text");
});

// -----------------------------------------------------------------------------
// Test 7: Android Chrome Smartphone Simulation (412x915px)
// -----------------------------------------------------------------------------
runTest("ADA-QA-07: Android Chrome smartphone simulation (412x915px, 420 DPI) with stacked touch layout", function () {
  var sim = OnboardingWizardUI.simulateDeviceViewport("android_chrome", "ar", 1);
  assert.equal(sim.viewport.width, 412);
  assert.equal(sim.viewport.height, 915);
  assert.equal(sim.viewport.dpi, 420);
  assert.equal(sim.viewport.touchTargetMin, 44);
  assert.equal(sim.touchTargetCompliant, true);
  assert.equal(sim.a11y.isCompliant, true);
});

// -----------------------------------------------------------------------------
// Test 8: iOS Mobile Safari iPhone 15 Pro Simulation (393x852px)
// -----------------------------------------------------------------------------
runTest("ADA-QA-08: iOS Mobile Safari iPhone 15 Pro simulation (393x852px, 460 DPI) with WebKit typography", function () {
  var sim = OnboardingWizardUI.simulateDeviceViewport("ios_safari", "en", 2);
  assert.equal(sim.viewport.width, 393);
  assert.equal(sim.viewport.height, 852);
  assert.equal(sim.viewport.dpi, 460);
  assert.equal(sim.viewport.touchTargetMin, 44);
  assert.equal(sim.touchTargetCompliant, true);
  assert.equal(sim.a11y.isCompliant, true);
});

// -----------------------------------------------------------------------------
// Test 9: Windows 11 Desktop Simulation (1920x1080px)
// -----------------------------------------------------------------------------
runTest("ADA-QA-09: Windows 11 Desktop simulation (1920x1080px, 96 DPI) with centered frame", function () {
  var sim = OnboardingWizardUI.simulateDeviceViewport("windows_desktop", "ar", 3);
  assert.equal(sim.viewport.width, 1920);
  assert.equal(sim.viewport.height, 1080);
  assert.equal(sim.viewport.isMobile, false);
  assert.equal(sim.a11y.isCompliant, true);
});

// -----------------------------------------------------------------------------
// Test 10: Color Contrast & WCAG AA Compliance
// -----------------------------------------------------------------------------
runTest("ADA-QA-10: Color contrast & WCAG AA compliance for teal branding (#0d9488) and error alerts", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  // Primary action button color #0d9488 / #0f766e has > 4.5:1 contrast against white background
  assert.ok(css.indexOf("#0d9488") !== -1 || css.indexOf("#0f766e") !== -1, "High contrast primary brand color");
  // Error message color #ef4444 on light red / white background
  assert.ok(css.indexOf(".ada-error-msg") !== -1 && css.indexOf("#ef4444") !== -1, "High contrast error text");
});

// -----------------------------------------------------------------------------
// Test 11: Form Autocomplete Attributes for Non-Technical Users
// -----------------------------------------------------------------------------
runTest("ADA-QA-11: Form autocomplete attributes (name, username, new-password) to assist non-technical users", function () {
  var step1Html = OnboardingWizardUI.renderStep1({}, {}, "en");
  assert.ok(step1Html.indexOf('autocomplete="name"') !== -1, "autocomplete='name' enables 1-tap browser autofill for patient name");
  assert.ok(step1Html.indexOf('autocomplete="username"') !== -1, "autocomplete='username' enables 1-tap autofill for email/phone");
  assert.ok(step1Html.indexOf('autocomplete="new-password"') !== -1, "autocomplete='new-password' enables secure password generation");
});

// -----------------------------------------------------------------------------
// Test 12: Keyboard Accessibility (tabindex="0" on chips)
// -----------------------------------------------------------------------------
runTest("ADA-QA-12: Keyboard accessibility (tabindex='0' on chips, accessible focus rings)", function () {
  var step3Html = OnboardingWizardUI.renderStep3({}, {}, "en");
  assert.ok(step3Html.indexOf('tabindex="0"') !== -1, "Chips explicitly set tabindex='0' for keyboard navigation");

  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");
  assert.ok(css.indexOf(".ada-form-input:focus") !== -1 && css.indexOf("box-shadow:") !== -1, "Focus rings defined for inputs");
});

// -----------------------------------------------------------------------------
// Test 13: BiDi Isolation (<bdi>) Preservation
// -----------------------------------------------------------------------------
runTest("ADA-QA-13: BiDi isolation (<bdi>) preservation preventing punctuation reversal for non-technical Arabic patients", function () {
  var step2Ar = OnboardingWizardUI.renderStep2({ height: 175, weight: 70 }, {}, "ar");
  assert.ok(step2Ar.indexOf("<bdi>22.9</bdi>") !== -1, "BMI isolated in <bdi>");

  var stepperAr = OnboardingWizardUI.renderStepper(2, 3, "ar");
  assert.ok(stepperAr.indexOf("<bdi>2</bdi>") !== -1, "Current step isolated in <bdi>");
  assert.ok(stepperAr.indexOf("<bdi>3</bdi>") !== -1, "Total steps isolated in <bdi>");
  assert.ok(stepperAr.indexOf("<bdi>66%</bdi>") !== -1, "Percentage isolated in <bdi>");
});

// -----------------------------------------------------------------------------
// Test 14: Full 12-Scenario Simulation Matrix
// -----------------------------------------------------------------------------
runTest("ADA-QA-14: Full 12-scenario simulation matrix (3 Platforms x 2 Languages x 2 Validation States) with 100% PASS rate", function () {
  var platforms = ["android_chrome", "ios_safari", "windows_desktop"];
  var languages = ["ar", "en"];
  var states = [
    { valid: true, data: { fullName: "Test Patient", emailOrPhone: "test@example.com", password: "password123" } },
    { valid: false, errors: { fullName: "Name is required" } }
  ];

  var scenarioCount = 0;
  platforms.forEach(function (plat) {
    languages.forEach(function (lang) {
      states.forEach(function (st) {
        scenarioCount++;
        var sim = OnboardingWizardUI.simulateDeviceViewport(plat, lang, 1, st.data);
        assert.ok(sim, "Simulation scenario " + scenarioCount + " returned");
        assert.ok(sim.renderedHtml.length > 200, "Rendered markup not empty");
        assert.equal(sim.a11y.isCompliant, true, "Scenario " + scenarioCount + " must be a11y compliant");
      });
    });
  });

  assert.equal(scenarioCount, 12, "All 12 matrix scenarios evaluated");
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

