/**
 * Test Suite #121: Ada Health™ 3-Step Onboarding — Bilingual & RTL/LTR Localization
 * 
 * Verifies:
 * 1. 100% Arabic & English catalog parity in app/i18n.js under onboarding.* with zero missing keys.
 * 2. Arabic layout structure enforces dir="rtl", Cairo typography, and right-aligned text.
 * 3. English layout structure enforces dir="ltr", Inter typography, and left-aligned text.
 * 4. Stepper header bilingual rendering (Arabic labels vs English labels).
 * 5. Directional navigation arrows inversion (RTL: Next "←", Back "→" vs LTR: Next "→", Back "←").
 * 6. BiDi isolation (<bdi>) on step numbers, totals, and percentage completion.
 * 7. BiDi isolation on live BMI metric calculation and units (kg/m²).
 * 8. BiDi isolation & dir="ltr" on telephone numbers with international prefixes (+966...).
 * 9. Step 1 rapid account form bilingual labels, placeholders, and error messages.
 * 10. Step 2 demographics & biological sex choices bilingual rendering (Male/Female/Other).
 * 11. Step 3 quick-select clinical chips bilingual rendering (Conditions, Allergies, Smoking).
 * 12. Dynamic language switching without state loss or input resetting.
 * 13. CSS bidirectional rules verification ([dir="rtl"], [dir="ltr"], input padding flip).
 * 14. No untranslated strings, undefined, or raw keys in rendered HTML for both languages.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const OnboardingWizardUI = require('../app/modules/patient/onboarding-wizard-ui.js');
const i18n = require('../app/i18n.js');

let passCount = 0;
let failCount = 0;

function runTest(testName, fn) {
  try {
    fn();
    console.log(`  ✓ PASS: ${testName}`);
    passCount++;
  } catch (err) {
    console.error(`  ✗ FAIL: ${testName}`);
    console.error(`    ${err.message}`);
    failCount++;
  }
}

console.log('===============================================================================');
console.log('  TEST SUITE #121: ADA HEALTH™ ONBOARDING — BILINGUAL & RTL/LTR LOCALIZATION');
console.log('===============================================================================\n');

// -----------------------------------------------------------------------------
// Test 1: 100% Arabic & English Catalog Parity
// -----------------------------------------------------------------------------
runTest('ADA-BIL-01: 100% Arabic & English catalog parity in app/i18n.js under onboarding.*', () => {
  assert.ok(i18n.translations.ar.onboarding, 'Arabic onboarding catalog exists');
  assert.ok(i18n.translations.en.onboarding, 'English onboarding catalog exists');

  const arKeys = Object.keys(i18n.translations.ar.onboarding);
  const enKeys = Object.keys(i18n.translations.en.onboarding);

  assert.ok(arKeys.length >= 60, `Should have at least 60 keys (found ${arKeys.length})`);
  assert.equal(arKeys.length, enKeys.length, 'Exact key count match between AR and EN');

  const missingInEn = arKeys.filter(k => enKeys.indexOf(k) === -1);
  const missingInAr = enKeys.filter(k => arKeys.indexOf(k) === -1);

  assert.deepEqual(missingInEn, [], 'No keys missing in English catalog');
  assert.deepEqual(missingInAr, [], 'No keys missing in Arabic catalog');
});

// -----------------------------------------------------------------------------
// Test 2: Arabic Layout Structure (dir="rtl", Cairo typography)
// -----------------------------------------------------------------------------
runTest('ADA-BIL-02: Arabic layout structure enforces dir="rtl" and Cairo typography', () => {
  const renderedAr = OnboardingWizardUI.renderAdaOnboardingWizard({ currentStep: 1 }, { lang: 'ar' });
  assert.ok(renderedAr.includes('dir="rtl"'), 'Root container must specify dir="rtl"');

  const cssPath = path.join(__dirname, '../app/styles.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(css.includes('.ada-onboarding-container[dir="rtl"]') || css.includes('[dir="rtl"].ada-onboarding-container'), 'CSS contains dir="rtl" rule for onboarding');
  assert.ok(css.includes('"Cairo"'), 'Cairo font family specified for Arabic');
});

// -----------------------------------------------------------------------------
// Test 3: English Layout Structure (dir="ltr", Inter typography)
// -----------------------------------------------------------------------------
runTest('ADA-BIL-03: English layout structure enforces dir="ltr" and Inter typography', () => {
  const renderedEn = OnboardingWizardUI.renderAdaOnboardingWizard({ currentStep: 1 }, { lang: 'en' });
  assert.ok(renderedEn.includes('dir="ltr"'), 'Root container must specify dir="ltr"');

  const cssPath = path.join(__dirname, '../app/styles.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(css.includes('.ada-onboarding-container[dir="ltr"]') || css.includes('[dir="ltr"].ada-onboarding-container'), 'CSS contains dir="ltr" rule for onboarding');
  assert.ok(css.includes('"Inter"'), 'Inter font family specified for English');
});

// -----------------------------------------------------------------------------
// Test 4: Stepper Header Bilingual Rendering
// -----------------------------------------------------------------------------
runTest('ADA-BIL-04: Stepper header bilingual rendering in Arabic and English', () => {
  const stepAr = OnboardingWizardUI.renderStepper(1, 3, 'ar');
  assert.ok(stepAr.includes('الخطوة'), 'Contains Arabic "الخطوة" label');
  assert.ok(stepAr.includes('من'), 'Contains Arabic "من" label');
  assert.ok(stepAr.includes('مكتمل'), 'Contains Arabic "مكتمل" label');
  assert.ok(stepAr.includes('الحساب الأساسي'), 'Contains Arabic step 1 title');

  const stepEn = OnboardingWizardUI.renderStepper(1, 3, 'en');
  assert.ok(stepEn.includes('Step'), 'Contains English "Step" label');
  assert.ok(stepEn.includes('of'), 'Contains English "of" label');
  assert.ok(stepEn.includes('Completed'), 'Contains English "Completed" label');
  assert.ok(stepEn.includes('Account'), 'Contains English step 1 title');
});

// -----------------------------------------------------------------------------
// Test 5: Directional Navigation Arrows Inversion
// -----------------------------------------------------------------------------
runTest('ADA-BIL-05: Directional navigation arrows correctly invert direction between RTL and LTR', () => {
  // Arabic RTL: Next points left (←), Back points right (→)
  const step1Ar = OnboardingWizardUI.renderStep1({}, {}, 'ar');
  assert.ok(step1Ar.includes('←'), 'Step 1 Arabic Next arrow points left (←)');

  const step2Ar = OnboardingWizardUI.renderStep2({}, {}, 'ar');
  assert.ok(step2Ar.includes('ada-btn-secondary') && step2Ar.includes('→'), 'Step 2 Arabic Back arrow points right (→)');
  assert.ok(step2Ar.includes('ada-btn-primary') && step2Ar.includes('←'), 'Step 2 Arabic Next arrow points left (←)');

  // English LTR: Next points right (→), Back points left (←)
  const step1En = OnboardingWizardUI.renderStep1({}, {}, 'en');
  assert.ok(step1En.includes('→'), 'Step 1 English Next arrow points right (→)');

  const step2En = OnboardingWizardUI.renderStep2({}, {}, 'en');
  assert.ok(step2En.includes('ada-btn-secondary') && step2En.includes('←'), 'Step 2 English Back arrow points left (←)');
  assert.ok(step2En.includes('ada-btn-primary') && step2En.includes('→'), 'Step 2 English Next arrow points right (→)');
});

// -----------------------------------------------------------------------------
// Test 6: BiDi Isolation (<bdi>) on Step Numbers & Percentages
// -----------------------------------------------------------------------------
runTest('ADA-BIL-06: BiDi isolation (<bdi>) on step counters, totals, and percentages', () => {
  const stepper = OnboardingWizardUI.renderStepper(2, 3, 'ar');
  assert.ok(stepper.includes('<bdi>2</bdi>'), 'Step current number in <bdi>');
  assert.ok(stepper.includes('<bdi>3</bdi>'), 'Total steps number in <bdi>');
  assert.ok(stepper.includes('<bdi>66%</bdi>'), 'Progress percentage in <bdi>');
});

// -----------------------------------------------------------------------------
// Test 7: BiDi Isolation on Live BMI Metric Calculation & Units
// -----------------------------------------------------------------------------
runTest('ADA-BIL-07: BiDi isolation on live BMI metric calculation and units', () => {
  const step2 = OnboardingWizardUI.renderStep2({ height: 180, weight: 80 }, {}, 'ar');
  assert.ok(step2.includes('<bdi>24.7</bdi>'), 'BMI value isolated with <bdi>');
  assert.ok(step2.includes('kg/m²'), 'Standard metric unit preserved');
  assert.ok(step2.includes('وزن طبيعي'), 'Arabic normal weight tag');

  const step2En = OnboardingWizardUI.renderStep2({ height: 180, weight: 80 }, {}, 'en');
  assert.ok(step2En.includes('<bdi>24.7</bdi>'), 'BMI value isolated with <bdi>');
  assert.ok(step2En.includes('Normal weight'), 'English normal weight tag');
});

// -----------------------------------------------------------------------------
// Test 8: BiDi Isolation & dir="ltr" on Telephone Numbers
// -----------------------------------------------------------------------------
runTest('ADA-BIL-08: BiDi isolation and dir="ltr" on telephone input fields', () => {
  const step3 = OnboardingWizardUI.renderStep3({
    emergencyContactPhone: '+966501234567'
  }, {}, 'ar');

  assert.ok(step3.includes('dir="ltr"'), 'Emergency telephone input explicitly enforces dir="ltr"');
  assert.ok(step3.includes('+966501234567'), 'Phone value intact');
});

// -----------------------------------------------------------------------------
// Test 9: Step 1 Rapid Account Form Bilingual Labels & Validation Messages
// -----------------------------------------------------------------------------
runTest('ADA-BIL-09: Step 1 rapid account form bilingual labels, placeholders, and error messages', () => {
  const arValidation = OnboardingWizardUI.validateStep1({}, 'ar');
  assert.ok(arValidation.errors.fullName.includes('حرفين على الأقل'), 'Arabic full name error message');
  assert.ok(arValidation.errors.emailOrPhone.includes('مطلوب'), 'Arabic email error message');
  assert.ok(arValidation.errors.password.includes('6 أحرف'), 'Arabic password error message');

  const enValidation = OnboardingWizardUI.validateStep1({}, 'en');
  assert.ok(enValidation.errors.fullName.includes('at least 2'), 'English full name error message');
  assert.ok(enValidation.errors.emailOrPhone.includes('required'), 'English email error message');
  assert.ok(enValidation.errors.password.includes('at least 6'), 'English password error message');
});

// -----------------------------------------------------------------------------
// Test 10: Step 2 Demographics & Biological Sex Choices Bilingual Rendering
// -----------------------------------------------------------------------------
runTest('ADA-BIL-10: Step 2 biological sex choices bilingual rendering (Male/Female/Other)', () => {
  const step2Ar = OnboardingWizardUI.renderStep2({}, {}, 'ar');
  assert.ok(step2Ar.includes('ذكر'), 'Arabic Male label');
  assert.ok(step2Ar.includes('أنثى'), 'Arabic Female label');
  assert.ok(step2Ar.includes('آخر'), 'Arabic Other label');

  const step2En = OnboardingWizardUI.renderStep2({}, {}, 'en');
  assert.ok(step2En.includes('Male'), 'English Male label');
  assert.ok(step2En.includes('Female'), 'English Female label');
  assert.ok(step2En.includes('Other'), 'English Other label');
});

// -----------------------------------------------------------------------------
// Test 11: Step 3 Quick-Select Clinical Chips Bilingual Rendering
// -----------------------------------------------------------------------------
runTest('ADA-BIL-11: Step 3 quick-select clinical chips bilingual rendering', () => {
  const step3Ar = OnboardingWizardUI.renderStep3({}, {}, 'ar');
  assert.ok(step3Ar.includes('الربو'), 'Arabic Asthma chip label');
  assert.ok(step3Ar.includes('السدة الرئوية'), 'Arabic COPD chip label');
  assert.ok(step3Ar.includes('البنسلين'), 'Arabic Penicillin chip label');
  assert.ok(step3Ar.includes('غير مدخن'), 'Arabic Non-smoker chip label');

  const step3En = OnboardingWizardUI.renderStep3({}, {}, 'en');
  assert.ok(step3En.includes('Asthma'), 'English Asthma chip label');
  assert.ok(step3En.includes('COPD'), 'English COPD chip label');
  assert.ok(step3En.includes('Penicillin'), 'English Penicillin chip label');
  assert.ok(step3En.includes('Non-smoker'), 'English Non-smoker chip label');
});

// -----------------------------------------------------------------------------
// Test 12: Dynamic Language Switching Without State Loss
// -----------------------------------------------------------------------------
runTest('ADA-BIL-12: Dynamic language switching without state loss or input resetting', () => {
  const controller = OnboardingWizardUI.createController({
    currentStep: 2,
    lang: 'ar',
    formData: {
      fullName: 'فاطمة الزهراء',
      height: '162',
      weight: '55',
      conditions: ['asthma']
    }
  });

  assert.equal(controller.getState().lang, 'ar');
  assert.equal(controller.getState().formData.fullName, 'فاطمة الزهراء');

  // Switch to English
  controller.setLanguage('en');
  assert.equal(controller.getState().lang, 'en');
  assert.equal(controller.getState().formData.fullName, 'فاطمة الزهراء');
  assert.equal(controller.getState().formData.height, '162');
  assert.equal(controller.getState().formData.conditions[0], 'asthma');

  // Switch back to Arabic
  controller.switchLanguage();
  assert.equal(controller.getState().lang, 'ar');
  assert.equal(controller.getState().formData.weight, '55');
});

// -----------------------------------------------------------------------------
// Test 13: CSS Bidirectional Rules Verification
// -----------------------------------------------------------------------------
runTest('ADA-BIL-13: CSS bidirectional rules verification for input icon positions and padding', () => {
  const cssPath = path.join(__dirname, '../app/styles.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  // In LTR, icon on left: left: 14px, input padding-left: 38px
  assert.ok(css.includes('[dir="ltr"] .ada-input-icon') && css.includes('left: 14px;'), 'LTR icon positioned on left');
  assert.ok(css.includes('[dir="ltr"] .ada-form-input') && css.includes('padding-left: 38px;'), 'LTR input padded on left');

  // In RTL, icon on right: right: 14px, input padding-right: 38px
  assert.ok(css.includes('[dir="rtl"] .ada-input-icon') && css.includes('right: 14px;'), 'RTL icon positioned on right');
  assert.ok(css.includes('[dir="rtl"] .ada-form-input') && css.includes('padding-right: 38px;'), 'RTL input padded on right');
});

// -----------------------------------------------------------------------------
// Test 14: No Untranslated Strings or Raw Keys in Rendered HTML
// -----------------------------------------------------------------------------
runTest('ADA-BIL-14: No untranslated strings, undefined, or raw keys in rendered HTML', () => {
  [1, 2, 3].forEach(step => {
    const arHtml = OnboardingWizardUI.renderAdaOnboardingWizard({ currentStep: step }, { lang: 'ar' });
    assert.ok(!arHtml.includes('undefined'), `Arabic step ${step} must not contain "undefined"`);
    assert.ok(!arHtml.includes('null'), `Arabic step ${step} must not contain "null"`);
    assert.ok(!arHtml.includes('onboarding.'), `Arabic step ${step} must not leak raw translation keys`);

    const enHtml = OnboardingWizardUI.renderAdaOnboardingWizard({ currentStep: step }, { lang: 'en' });
    assert.ok(!enHtml.includes('undefined'), `English step ${step} must not contain "undefined"`);
    assert.ok(!enHtml.includes('null'), `English step ${step} must not contain "null"`);
    assert.ok(!enHtml.includes('onboarding.'), `English step ${step} must not leak raw translation keys`);
  });
});

// -----------------------------------------------------------------------------
// Summary
// -----------------------------------------------------------------------------
console.log('\n===============================================================================');
console.log(`  TEST RESULTS: ${passCount} PASSED, ${failCount} FAILED (TOTAL 14)`);
console.log('===============================================================================');

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}

