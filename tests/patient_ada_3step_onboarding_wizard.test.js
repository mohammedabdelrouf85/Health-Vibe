/**
 * Test Suite #120: Ada Health™ 3-Step Streamlined Patient Onboarding & Progressive Profiling
 * 
 * Verifies:
 * 1. Module export verification (Catalogs, functions, renderer, controller).
 * 2. Multi-step stepper progression & dynamic progress calculation (33%, 66%, 100%).
 * 3. Step 1 rendering with rapid minimal friction fields (Full Name, Email/Phone, Password).
 * 4. Step 1 validation logic (name length, valid email/phone, password length).
 * 5. Step 2 Demographics & baseline rendering (DOB, Biological Sex, Blood Group, Height, Weight).
 * 6. Step 2 Live BMI calculation logic and categorization (Underweight, Normal, Overweight, Obese).
 * 7. Step 2 progressive profiling skip capability and optional validation boundaries.
 * 8. Step 3 Respiratory snapshot card rendering with single-tap quick chips.
 * 9. Step 3 Quick chip toggle & exclusivity rules ("none" resets others).
 * 10. BiDi isolation (<bdi>) on numerical steps, percentages, BMI, and phone numbers.
 * 11. Strict Anti-XSS sanitization on user input values.
 * 12. Mobile responsiveness & touch target compliance (>= 44px min-height in CSS).
 * 13. Bilingual Arabic RTL & English LTR layout and i18n parity.
 * 14. Full Controller state transition workflow (Step 1 -> Step 2 -> Step 3 -> Completion).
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
console.log('  TEST SUITE #120: ADA HEALTH™ 3-STEP STREAMLINED ONBOARDING & PROGRESSIVE PROFILING');
console.log('===============================================================================\n');

// -----------------------------------------------------------------------------
// Test 1: Module Exports Verification
// -----------------------------------------------------------------------------
runTest('ADA-ONB-01: Module exports all catalogs, functions, and controller factory', () => {
  assert.ok(OnboardingWizardUI, 'Module should exist');
  assert.equal(typeof OnboardingWizardUI.renderAdaOnboardingWizard, 'function');
  assert.equal(typeof OnboardingWizardUI.renderStepper, 'function');
  assert.equal(typeof OnboardingWizardUI.renderStep1, 'function');
  assert.equal(typeof OnboardingWizardUI.renderStep2, 'function');
  assert.equal(typeof OnboardingWizardUI.renderStep3, 'function');
  assert.equal(typeof OnboardingWizardUI.renderQuickChips, 'function');
  assert.equal(typeof OnboardingWizardUI.calculateProgress, 'function');
  assert.equal(typeof OnboardingWizardUI.calculateBmi, 'function');
  assert.equal(typeof OnboardingWizardUI.validateStep, 'function');
  assert.equal(typeof OnboardingWizardUI.createController, 'function');

  assert.ok(Array.isArray(OnboardingWizardUI.CONDITIONS_LIST), 'CONDITIONS_LIST should be array');
  assert.ok(Array.isArray(OnboardingWizardUI.ALLERGIES_LIST), 'ALLERGIES_LIST should be array');
  assert.ok(Array.isArray(OnboardingWizardUI.SMOKING_STATUSES), 'SMOKING_STATUSES should be array');
  assert.ok(Array.isArray(OnboardingWizardUI.BLOOD_GROUPS), 'BLOOD_GROUPS should be array');
});

// -----------------------------------------------------------------------------
// Test 2: Stepper Progression & Progress Calculation
// -----------------------------------------------------------------------------
runTest('ADA-ONB-02: Stepper dynamic progress calculation and indicators', () => {
  assert.equal(OnboardingWizardUI.calculateProgress(1), 33);
  assert.equal(OnboardingWizardUI.calculateProgress(2), 66);
  assert.equal(OnboardingWizardUI.calculateProgress(3), 100);

  const htmlStep1 = OnboardingWizardUI.renderStepper(1, 3, 'en');
  assert.ok(htmlStep1.includes('width: 33%;'), 'Step 1 should render 33% bar fill');
  assert.ok(htmlStep1.includes('ada-step-active'), 'Step 1 should be active');
  assert.ok(htmlStep1.includes('ada-step-upcoming'), 'Upcoming steps present');

  const htmlStep2 = OnboardingWizardUI.renderStepper(2, 3, 'en');
  assert.ok(htmlStep2.includes('width: 66%;'), 'Step 2 should render 66% bar fill');
  assert.ok(htmlStep2.includes('ada-step-completed'), 'Step 1 should be marked completed');

  const htmlStep3 = OnboardingWizardUI.renderStepper(3, 3, 'en');
  assert.ok(htmlStep3.includes('width: 100%;'), 'Step 3 should render 100% bar fill');
});

// -----------------------------------------------------------------------------
// Test 3: Step 1 Rendering with Minimal Friction Fields
// -----------------------------------------------------------------------------
runTest('ADA-ONB-03: Step 1 rendering with rapid minimal friction fields', () => {
  const rendered = OnboardingWizardUI.renderStep1({
    fullName: 'Sara Ahmed',
    emailOrPhone: 'sara@example.com'
  }, {}, 'ar');

  assert.ok(rendered.includes('data-step-card="1"'), 'Should have step 1 card marker');
  assert.ok(rendered.includes('ada_fullName'), 'Should have full name field');
  assert.ok(rendered.includes('ada_emailOrPhone'), 'Should have email or phone field');
  assert.ok(rendered.includes('ada_password'), 'Should have password field');
  assert.ok(rendered.includes('Sara Ahmed'), 'Should pre-populate name value');
  assert.ok(rendered.includes('ada_btn_step1_next'), 'Should have next button');
  assert.ok(rendered.includes('ada_btn_switch_signin'), 'Should have switch to signin link');
});

// -----------------------------------------------------------------------------
// Test 4: Step 1 Validation Logic
// -----------------------------------------------------------------------------
runTest('ADA-ONB-04: Step 1 validation logic for required minimal fields', () => {
  const emptyVal = OnboardingWizardUI.validateStep1({}, 'en');
  assert.equal(emptyVal.isValid, false);
  assert.ok(emptyVal.errors.fullName, 'Full name should be required');
  assert.ok(emptyVal.errors.emailOrPhone, 'Email or phone should be required');
  assert.ok(emptyVal.errors.password, 'Password should be required');

  const invalidVal = OnboardingWizardUI.validateStep1({
    fullName: 'A',
    emailOrPhone: 'bademail',
    password: '123'
  }, 'en');
  assert.equal(invalidVal.isValid, false);
  assert.ok(invalidVal.errors.fullName.includes('at least 2'));
  assert.ok(invalidVal.errors.emailOrPhone.includes('valid'));
  assert.ok(invalidVal.errors.password.includes('at least 6'));

  const validEmail = OnboardingWizardUI.validateStep1({
    fullName: 'Omar Khalid',
    emailOrPhone: 'omar@example.com',
    password: 'securepassword123'
  }, 'ar');
  assert.equal(validEmail.isValid, true);

  const validPhone = OnboardingWizardUI.validateStep1({
    fullName: 'Omar Khalid',
    emailOrPhone: '+966501234567',
    password: 'securepassword123'
  }, 'ar');
  assert.equal(validPhone.isValid, true);
});

// -----------------------------------------------------------------------------
// Test 5: Step 2 Demographics & Baseline Rendering
// -----------------------------------------------------------------------------
runTest('ADA-ONB-05: Step 2 demographics & physical baseline card rendering', () => {
  const rendered = OnboardingWizardUI.renderStep2({
    dob: '1990-05-15',
    gender: 'female',
    bloodGroup: 'O+',
    height: '168',
    weight: '62'
  }, {}, 'en');

  assert.ok(rendered.includes('data-step-card="2"'), 'Should have step 2 card marker');
  assert.ok(rendered.includes('ada_dob'), 'Should have date of birth input');
  assert.ok(rendered.includes('name="gender"'), 'Should have biological sex radio options');
  assert.ok(rendered.includes('value="female" checked'), 'Should select female sex');
  assert.ok(rendered.includes('ada_bloodGroup'), 'Should have blood group selector');
  assert.ok(rendered.includes('value="O+" selected'), 'Should select O+ blood group');
  assert.ok(rendered.includes('ada_height'), 'Should have height input');
  assert.ok(rendered.includes('ada_weight'), 'Should have weight input');
  assert.ok(rendered.includes('ada_bmi_preview'), 'Should have live BMI preview container');
});

// -----------------------------------------------------------------------------
// Test 6: Step 2 Live BMI Calculation Logic & Categorization
// -----------------------------------------------------------------------------
runTest('ADA-ONB-06: Live BMI calculation logic and category classification', () => {
  // Height 170cm, Weight 50kg -> BMI 17.3 (Underweight)
  const bmiUnder = OnboardingWizardUI.calculateBmi(170, 50);
  assert.equal(bmiUnder.value, 17.3);
  assert.equal(bmiUnder.category, 'underweight');

  // Height 175cm, Weight 70kg -> BMI 22.9 (Normal)
  const bmiNormal = OnboardingWizardUI.calculateBmi(175, 70);
  assert.equal(bmiNormal.value, 22.9);
  assert.equal(bmiNormal.category, 'normal');
  assert.equal(bmiNormal.colorClass, 'bmi-normal');

  // Height 180cm, Weight 90kg -> BMI 27.8 (Overweight)
  const bmiOver = OnboardingWizardUI.calculateBmi(180, 90);
  assert.equal(bmiOver.value, 27.8);
  assert.equal(bmiOver.category, 'overweight');

  // Height 165cm, Weight 95kg -> BMI 34.9 (Obese)
  const bmiObese = OnboardingWizardUI.calculateBmi(165, 95);
  assert.equal(bmiObese.value, 34.9);
  assert.equal(bmiObese.category, 'obese');

  // Invalid values return null
  assert.equal(OnboardingWizardUI.calculateBmi(0, 70), null);
  assert.equal(OnboardingWizardUI.calculateBmi(175, 0), null);
  assert.equal(OnboardingWizardUI.calculateBmi(null, null), null);
});

// -----------------------------------------------------------------------------
// Test 7: Step 2 Progressive Profiling Skip & Boundary Validation
// -----------------------------------------------------------------------------
runTest('ADA-ONB-07: Step 2 progressive profiling skip capability and boundary validation', () => {
  // Can be empty / skipped
  const emptyStep2 = OnboardingWizardUI.validateStep2({}, 'en');
  assert.equal(emptyStep2.isValid, true);

  // Boundary check on abnormal height
  const badHeight = OnboardingWizardUI.validateStep2({ height: 10 }, 'en');
  assert.equal(badHeight.isValid, false);
  assert.ok(badHeight.errors.height.includes('between 40 and 260'));

  // Boundary check on abnormal weight
  const badWeight = OnboardingWizardUI.validateStep2({ weight: 600 }, 'en');
  assert.equal(badWeight.isValid, false);
  assert.ok(badWeight.errors.weight.includes('between 2 and 350'));

  // Invalid blood group
  const badBlood = OnboardingWizardUI.validateStep2({ bloodGroup: 'Z+' }, 'ar');
  assert.equal(badBlood.isValid, false);
  assert.ok(badBlood.errors.bloodGroup);

  // Step 2 has "Skip for now" button
  const rendered = OnboardingWizardUI.renderStep2({}, {}, 'ar');
  assert.ok(rendered.includes('ada_btn_step2_skip'), 'Should have skip button');
  assert.ok(rendered.includes('تخطي للآن'), 'Should have Arabic skip text');
});

// -----------------------------------------------------------------------------
// Test 8: Step 3 Respiratory Snapshot Card Rendering
// -----------------------------------------------------------------------------
runTest('ADA-ONB-08: Step 3 respiratory snapshot card rendering with quick-select chips', () => {
  const rendered = OnboardingWizardUI.renderStep3({
    conditions: ['asthma'],
    allergies: ['penicillin'],
    smokingStatus: 'never',
    emergencyContactName: 'Ahmed Ali',
    emergencyContactPhone: '+966551234567'
  }, {}, 'ar');

  assert.ok(rendered.includes('data-step-card="3"'), 'Should have step 3 card marker');
  assert.ok(rendered.includes('data-category="conditions"'), 'Should render conditions chip group');
  assert.ok(rendered.includes('data-category="allergies"'), 'Should render allergies chip group');
  assert.ok(rendered.includes('data-category="smokingStatus"'), 'Should render smoking chip group');
  assert.ok(rendered.includes('ada_emergencyContactName'), 'Should render emergency contact name');
  assert.ok(rendered.includes('ada_emergencyContactPhone'), 'Should render emergency contact phone');
  assert.ok(rendered.includes('ada_btn_step3_finish'), 'Should render finish button');
  assert.ok(rendered.includes('إكمال الملف وبدء الاستخدام'), 'Should have Arabic finish text');
});

// -----------------------------------------------------------------------------
// Test 9: Step 3 Quick Chip Selector Exclusivity & Toggle
// -----------------------------------------------------------------------------
runTest('ADA-ONB-09: Step 3 quick chip toggle logic and "none" exclusivity', () => {
  const controller = OnboardingWizardUI.createController({
    currentStep: 3,
    formData: { conditions: ['asthma', 'copd'] }
  });

  // Adding another condition
  controller.toggleChipSelection('conditions', 'hypertension');
  assert.deepEqual(controller.getState().formData.conditions, ['asthma', 'copd', 'hypertension']);

  // Toggling off an existing condition
  controller.toggleChipSelection('conditions', 'copd');
  assert.deepEqual(controller.getState().formData.conditions, ['asthma', 'hypertension']);

  // Selecting "none" should clear all specific conditions
  controller.toggleChipSelection('conditions', 'none');
  assert.deepEqual(controller.getState().formData.conditions, ['none']);

  // Selecting a specific condition after "none" should clear "none"
  controller.toggleChipSelection('conditions', 'diabetes');
  assert.deepEqual(controller.getState().formData.conditions, ['diabetes']);

  // Smoking status toggle
  controller.toggleChipSelection('smokingStatus', 'never');
  assert.equal(controller.getState().formData.smokingStatus, 'never');
  controller.toggleChipSelection('smokingStatus', 'former');
  assert.equal(controller.getState().formData.smokingStatus, 'former');
});

// -----------------------------------------------------------------------------
// Test 10: BiDi Isolation (<bdi>) on Numbers, Steps, and Metrics
// -----------------------------------------------------------------------------
runTest('ADA-ONB-10: BiDi isolation (<bdi>) on steps, percentages, and BMI', () => {
  const stepperAr = OnboardingWizardUI.renderStepper(2, 3, 'ar');
  assert.ok(stepperAr.includes('<bdi>2</bdi>'), 'Current step number isolated');
  assert.ok(stepperAr.includes('<bdi>3</bdi>'), 'Total steps isolated');
  assert.ok(stepperAr.includes('<bdi>66%</bdi>'), 'Percentage isolated');

  const step2Rendered = OnboardingWizardUI.renderStep2({
    height: '175',
    weight: '70'
  }, {}, 'ar');
  assert.ok(step2Rendered.includes('<bdi>22.9</bdi>'), 'BMI value isolated with <bdi>');
});

// -----------------------------------------------------------------------------
// Test 11: Strict Anti-XSS Sanitization
// -----------------------------------------------------------------------------
runTest('ADA-ONB-11: Strict Anti-XSS sanitization on inputs and rendered output', () => {
  const xssPayload = '<script>alert("xss")</script><img src=x onerror=alert(1)>';
  const escaped = OnboardingWizardUI.escapeHtml(xssPayload);

  assert.ok(!escaped.includes('<script>'), 'Raw script tags neutralized');
  assert.ok(!escaped.includes('<img'), 'Raw img tags neutralized');
  assert.ok(escaped.includes('&lt;script&gt;'), 'Escaped script');
  assert.ok(escaped.includes('&lt;img'), 'Escaped img');

  const renderedStep1 = OnboardingWizardUI.renderStep1({
    fullName: xssPayload
  }, {}, 'en');

  assert.ok(!renderedStep1.includes('<script>alert("xss")</script>'), 'Rendered step 1 free of raw script');
  assert.ok(renderedStep1.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'), 'Sanitized in input value');
});

// -----------------------------------------------------------------------------
// Test 12: Mobile Responsiveness & Touch Target Compliance in CSS
// -----------------------------------------------------------------------------
runTest('ADA-ONB-12: Responsive styling & >= 44px touch targets in app/styles.css', () => {
  const cssPath = path.join(__dirname, '../app/styles.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');

  assert.ok(cssContent.includes('.ada-onboarding-container'), 'Container class in CSS');
  assert.ok(cssContent.includes('.ada-form-input'), 'Form input class in CSS');
  assert.ok(cssContent.includes('.ada-chip-btn'), 'Chip button class in CSS');
  assert.ok(cssContent.includes('.ada-btn'), 'Action button class in CSS');

  // Verify >= 44px min-height compliance for touch targets
  assert.ok(cssContent.includes('min-height: 44px;'), 'Touch target min-height >= 44px specified in CSS');
  assert.ok(cssContent.includes('@media (max-width: 640px)'), 'Mobile media query defined in CSS');
});

// -----------------------------------------------------------------------------
// Test 13: Bilingual Arabic & English Layout and i18n Catalog Parity
// -----------------------------------------------------------------------------
runTest('ADA-ONB-13: Bilingual Arabic RTL & English LTR parity in i18n.js and layout', () => {
  const arKeys = Object.keys(i18n.translations.ar.onboarding || {});
  const enKeys = Object.keys(i18n.translations.en.onboarding || {});

  assert.ok(arKeys.length >= 60, 'Arabic onboarding translation keys present');
  assert.ok(enKeys.length >= 60, 'English onboarding translation keys present');
  assert.equal(arKeys.length, enKeys.length, '100% Arabic and English catalog parity');

  const wizardAr = OnboardingWizardUI.renderAdaOnboardingWizard({ currentStep: 1 }, { lang: 'ar' });
  assert.ok(wizardAr.includes('dir="rtl"'), 'Arabic container renders dir="rtl"');

  const wizardEn = OnboardingWizardUI.renderAdaOnboardingWizard({ currentStep: 1 }, { lang: 'en' });
  assert.ok(wizardEn.includes('dir="ltr"'), 'English container renders dir="ltr"');
});

// -----------------------------------------------------------------------------
// Test 14: Full Controller State Machine Workflow
// -----------------------------------------------------------------------------
runTest('ADA-ONB-14: Full controller state transitions (Step 1 -> 2 -> 3 -> Completion)', () => {
  let finishedData = null;
  const controller = OnboardingWizardUI.createController({
    currentStep: 1,
    formData: {
      fullName: 'Dr. Mahmoud',
      emailOrPhone: 'mahmoud@example.com',
      password: 'password123'
    }
  }, {
    onComplete: (data) => {
      finishedData = data;
    }
  });

  assert.equal(controller.getState().currentStep, 1);

  // Transition to step 2
  const nextRes1 = controller.nextStep();
  assert.equal(nextRes1, true);
  assert.equal(controller.getState().currentStep, 2);

  // Transition to step 3 (skip or continue)
  controller.skipStep();
  assert.equal(controller.getState().currentStep, 3);

  // Finish onboarding
  controller.finish();
  assert.ok(finishedData, 'Onboarding completion callback fired');
  assert.equal(finishedData.formData.fullName, 'Dr. Mahmoud');
  assert.equal(finishedData.formData.emailOrPhone, 'mahmoud@example.com');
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

