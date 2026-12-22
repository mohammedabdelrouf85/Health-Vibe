/**
 * K Health Clinical Care Standard™ — Recommendations & Next Steps Test Suite
 * Benchmark: K Health Clinician-Approved Personalized Care Plan
 * 
 * Verifies P1 MVP Feature:
 * 1. Renders .khealth-recommendations-card container with accessible semantics and K Health branding
 * 2. Header strip displays K Health brand badge ("⚡ K Health Clinical Care™") and clinician approval pill
 * 3. Clinician Approval Pill reflects approval status (data-khealth-approved="true") and physician name
 * 4. Renders the 4 Core Recovery Pillars (Medication, Monitoring, Lifestyle, Timeline)
 *    - data-pillar="medication" (💊 Medication & Adherence Plan with plain language guidance)
 *    - data-pillar="monitoring" (🩺 Home Monitoring & Clinical Investigations: SpO2, Temp, RR)
 *    - data-pillar="lifestyle" (🌿 Lifestyle, Hydration & Recovery: 2.0-2.5L fluids, head elevation 30-45°)
 *    - data-pillar="timeline" (🗓️ Next Steps & Follow-Up Timeline: 48-72h check-in, prescription review)
 * 5. High-visibility Red-Flag Emergency Callout Banner (.khealth-redflag-banner) with emergency hotline
 * 6. Step-by-step Patient Action Checklist (.khealth-action-checklist) with numbered steps 1 to 4
 * 7. Plain-language patient readability transforms clinical instructions into clear, actionable advice
 * 8. BiDi isolation (<bdi class="bidi-isolate" dir="ltr">) protects numbers, dosages, frequencies, and timelines
 * 9. PHI Shielding / Support View Redaction (isSupport: true) safeguards sensitive clinical data
 * 10. Medical QA Validation Engine (validateKHealthRecommendations) enforces 100% structural completeness
 * 11. Cross-Platform Simulation (simulateKHealthPlatformRendering) across Android, iOS, Windows, and Print
 * 12. Backend Standalone Report Engine (buildBackendKHealthSection) generates matching valid HTML
 */

const assert = require('assert');
const reportsUI = require('../app/modules/reports/reports-ui');
const reportGenService = require('../backend/report-generation-service');

console.log('\n===============================================================================');
console.log('  K Health Clinical Care™ Recommendations & Next Steps Test Suite');
console.log('  Benchmark: K Health Clinician-Approved Personalized Care Plan');
console.log('===============================================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log('  [PASS] Test ' + totalTests + ': ' + name);
  } catch (err) {
    console.error('  [FAIL] Test ' + totalTests + ': ' + name);
    console.error('         ' + err.message);
    if (err.stack) {
      console.error('         ' + err.stack.split('\n').slice(1, 4).join('\n         '));
    }
  }
}

// Mock Clinical Record with Doctor Approval and Prescribed Medications
const mockKHealthRecord = {
  id: 'case_khealth_01',
  status: 'approved',
  doctorReviewed: true,
  doctorReviewedAt: '2026-10-28T02:30:00.000Z',
  attendingPhysician: 'د. سارة المنصور (استشاري الأمراض الصدرية)',
  doctorLicense: 'SCFHS-987410',
  patientName: 'عمر خالد الدوسري',
  patientMrn: 'MRN-847291',
  followUpTime: 'خلال 48 إلى 72 ساعة',
  prescribedMedications: [
    {
      name: 'أموكسيسيلين / كلافولانات (Augmentin)',
      dosage: '1000 ملغم',
      frequency: 'كل 12 ساعة',
      duration: 'لمدة 7 أيام',
      instructions: 'تناول القرص مباشرة مع بداية الوجبة لتجنب اضطراب المعدة وأكمل الجرعات حتى نهايتها.'
    },
    {
      name: 'بخاخ فينتولين (Salbutamol Inhaler)',
      dosage: 'بختان (100 ميكروغرام/بخة)',
      frequency: 'كل 4 إلى 6 ساعات عند اللزوم',
      duration: 'عند الشعور بضيق التنفس',
      instructions: 'استخدم المباعد (Spacer) ورج البخاخ جيداً قبل كل استنشاق واشطف فمك بالماء.'
    }
  ],
  vitals: {
    spO2: 94,
    respiratoryRate: 22,
    temperature: 38.1,
    pulse: 86
  },
  clinicalSummary: {
    diagnosis: 'التهاب الشعب الهوائية الحاد مع تشنج قصبي خفيف (Acute Bronchitis with Mild Bronchospasm)'
  }
};

// 1. Container & Semantics Test
runTest('Renders .khealth-recommendations-card with accessible semantics, role="region", and correct direction', function () {
  const htmlAr = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { language: 'ar' });
  assert(htmlAr.indexOf('class="khealth-recommendations-card khealth-ar"') !== -1, 'Must contain .khealth-recommendations-card.khealth-ar');
  assert(htmlAr.indexOf('dir="rtl"') !== -1, 'Arabic must have dir="rtl"');
  assert(htmlAr.indexOf('role="region"') !== -1, 'Must have role="region"');
  assert(htmlAr.indexOf('data-testid="khealth-recommendations-section"') !== -1, 'Must have data-testid');

  const htmlEn = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { language: 'en' });
  assert(htmlEn.indexOf('class="khealth-recommendations-card khealth-en"') !== -1, 'Must contain .khealth-recommendations-card.khealth-en');
  assert(htmlEn.indexOf('dir="ltr"') !== -1, 'English must have dir="ltr"');
});

// 2. K Health Brand Badge & 4-Pillar Framework Subtitle
runTest('Displays signature K Health brand badge and 4-Pillar Framework subtitle', function () {
  const html = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { language: 'ar' });
  assert(html.indexOf('khealth-brand-badge') !== -1, 'Must contain .khealth-brand-badge');
  assert(html.indexOf('K Health Clinical Care™') !== -1, 'Must contain K Health Clinical Care brand text');
  assert(html.indexOf('معيار الأعمدة الأربعة للتعافي السريري') !== -1 || html.indexOf('4-Pillar Clinical Framework') !== -1, 'Must mention 4-pillar framework');
});

// 3. Clinician Approval Pill
runTest('Renders Clinician Approval Pill with physician name and verified approval checkmark', function () {
  const html = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { language: 'ar' });
  assert(html.indexOf('data-khealth-approved="true"') !== -1, 'Must have data-khealth-approved="true"');
  assert(html.indexOf('khealth-approval-pill') !== -1, 'Must contain .khealth-approval-pill');
  assert(html.indexOf('د. سارة المنصور') !== -1, 'Must include doctor name in approval pill');
  assert(html.indexOf('✓') !== -1, 'Must show verified checkmark in approval pill');
});

// 4. Four Core Pillars Rendering
runTest('Renders all 4 Core Pillars (Medication, Monitoring, Lifestyle, Timeline)', function () {
  const html = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { language: 'ar' });
  assert(html.indexOf('data-pillar="medication"') !== -1, 'Must render Medication Pillar (data-pillar="medication")');
  assert(html.indexOf('data-pillar="monitoring"') !== -1, 'Must render Monitoring Pillar (data-pillar="monitoring")');
  assert(html.indexOf('data-pillar="lifestyle"') !== -1, 'Must render Lifestyle Pillar (data-pillar="lifestyle")');
  assert(html.indexOf('data-pillar="timeline"') !== -1, 'Must render Timeline Pillar (data-pillar="timeline")');
  assert(html.indexOf('data-testid="khealth-pillars-grid"') !== -1, 'Must contain pillars grid container');
});

// 5. Medication Pillar Content & Plain Language
runTest('Medication Pillar contains prescribed drugs with doses, schedules, and patient directions', function () {
  const html = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { language: 'ar' });
  assert(html.indexOf('Augmentin') !== -1 || html.indexOf('أموكسيسيلين') !== -1, 'Must display antibiotic name');
  assert(html.indexOf('Salbutamol') !== -1 || html.indexOf('فينتولين') !== -1, 'Must display inhaler name');
  assert(html.indexOf('تناول القرص مباشرة مع بداية الوجبة') !== -1, 'Must include adherence direction');
});

// 6. Home Monitoring Pillar Guidance
runTest('Home Monitoring Pillar includes SpO2 target (>= 95%), temperature, and respiratory workload', function () {
  const html = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { language: 'ar' });
  assert(html.indexOf('SpO2') !== -1, 'Must mention SpO2 monitoring');
  assert(html.indexOf('95%') !== -1, 'Must specify >= 95% target');
  assert(html.indexOf('37.5°') !== -1, 'Must specify normal temperature threshold');
});

// 7. Lifestyle & Hydration Pillar Targets
runTest('Lifestyle Pillar specifies 2.0-2.5L fluid target, head elevation 30-45°, and trigger avoidance', function () {
  const html = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { language: 'ar' });
  assert(html.indexOf('2.0 - 2.5') !== -1, 'Must specify 2.0-2.5L hydration target');
  assert(html.indexOf('30° - 45°') !== -1, 'Must specify 30-45 degree sleep elevation');
  assert(html.indexOf('التدخين') !== -1 || html.indexOf('smoke') !== -1, 'Must warn against smoke/irritants');
});

// 8. Timeline & Follow-Up Pillar Schedule
runTest('Timeline Pillar specifies 48-72h re-evaluation window and prescription adherence', function () {
  const html = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { language: 'ar' });
  assert(html.indexOf('48 إلى 72 ساعة') !== -1 || html.indexOf('48 - 72 Hours') !== -1, 'Must include 48-72h follow-up');
  assert(html.indexOf('أكمل الجرعات الموصوفة كاملة') !== -1 || html.indexOf('Complete the full') !== -1, 'Must instruct completion of full course');
});

// 9. Emergency Red Flags Callout Banner
runTest('Renders Emergency Red Flags Banner (.khealth-redflag-banner) with 5 critical signs and emergency hotline', function () {
  const html = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { language: 'ar' });
  assert(html.indexOf('class="khealth-redflag-banner"') !== -1, 'Must contain .khealth-redflag-banner');
  assert(html.indexOf('data-testid="khealth-redflag-banner"') !== -1, 'Must have data-testid');
  assert(html.indexOf('role="alert"') !== -1, 'Must have role="alert"');
  assert(html.indexOf('90%') !== -1, 'Must specify SpO2 < 90% emergency threshold');
  assert(html.indexOf('الصدر') !== -1 || html.indexOf('chest pain') !== -1, 'Must mention chest pain');
  assert(html.indexOf('زرقة') !== -1 || html.indexOf('cyanosis') !== -1, 'Must mention cyanosis');
  assert(html.indexOf('997') !== -1 || html.indexOf('911') !== -1 || html.indexOf('123') !== -1, 'Must include emergency hotline numbers');
});

// 10. Step-by-Step Patient Action Checklist
runTest('Renders Patient Action Checklist (.khealth-action-checklist) with 4 numbered sequential steps', function () {
  const html = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { language: 'ar' });
  assert(html.indexOf('khealth-action-checklist') !== -1, 'Must contain .khealth-action-checklist');
  assert(html.indexOf('data-testid="khealth-action-checklist"') !== -1, 'Must have data-testid');
  assert(html.indexOf('data-step="1"') !== -1, 'Must have step 1');
  assert(html.indexOf('data-step="2"') !== -1, 'Must have step 2');
  assert(html.indexOf('data-step="3"') !== -1, 'Must have step 3');
  assert(html.indexOf('data-step="4"') !== -1, 'Must have step 4');
  assert(html.indexOf('khealth-step-badge') !== -1, 'Must render step badges');
});

// 11. BiDi Isolation Integrity
runTest('Numbers, dosages, timelines, and percentages are wrapped in <bdi> to preserve LTR in RTL contexts', function () {
  const htmlAr = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { language: 'ar' });
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">') !== -1 || htmlAr.indexOf('<bdi') !== -1, 'Must contain <bdi> tags');
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">90%</bdi>') !== -1, 'Must wrap 90% in <bdi>');
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">2.0 - 2.5') !== -1, 'Must wrap fluid volumes in <bdi>');
});

// 12. Plain Language Fallback When No Medications Prescribed
runTest('Provides reassuring plain-language supportive guidance when no medications are prescribed', function () {
  const recordNoMeds = {
    id: 'case_no_meds',
    doctorReviewed: true,
    attendingPhysician: 'د. خالد الحربي',
    prescribedMedications: []
  };
  const html = reportsUI.renderKHealthRecommendationsAndNextSteps(recordNoMeds, { language: 'ar' });
  assert(html.indexOf('لا حاجة لمضادات حيوية') !== -1 || html.indexOf('بروتوكول الراحة') !== -1, 'Must show supportive care text');
  assert(html.indexOf('الباراسيتامول') !== -1, 'Must recommend paracetamol for symptom relief');
});

// 13. Support Mode Redaction (PHI Privacy Shield)
runTest('Support view (isSupport: true) redacts clinical directives with HIPAA/ISO 27701 compliant shield', function () {
  const htmlSupport = reportsUI.renderKHealthRecommendationsAndNextSteps(mockKHealthRecord, { isSupport: true, language: 'ar' });
  assert(htmlSupport.indexOf('data-support-redacted="true"') !== -1, 'Must have data-support-redacted="true"');
  assert(htmlSupport.indexOf('khealth-support-redacted') !== -1, 'Must have .khealth-support-redacted');
  assert(htmlSupport.indexOf('Augmentin') === -1, 'Must NOT leak medication names in support mode');
  assert(htmlSupport.indexOf('ISO 27701') !== -1, 'Must cite ISO 27701 compliance');

  const validation = reportsUI.validateKHealthRecommendations(htmlSupport);
  assert(validation.isValid === true, 'Redacted support view must be deemed valid');
  assert(validation.isRedacted === true, 'Validation must flag isRedacted=true');
  assert(validation.completenessScore === 100, 'Redacted view receives 100% completeness');
});

// 14. Medical QA Validation Engine (validateKHealthRecommendations)
runTest('Medical QA validation engine confirms 100% completeness and detects missing elements', function () {
  const validation = reportsUI.validateKHealthRecommendations(mockKHealthRecord);
  assert(validation.isValid === true, 'Valid record must pass validation');
  assert(validation.isComplete === true, 'Must be 100% complete');
  assert(validation.completenessScore === 100, 'Score must be 100');
  assert(validation.missingPillars.length === 0, 'No pillars should be missing');
  assert(validation.missingSteps.length === 0, 'No steps should be missing');

  // Negative test: Corrupted HTML with missing checklist and pillars
  const corruptHtml = '<section class="khealth-recommendations-card"><div class="khealth-approval-pill">OK</div></section>';
  const corruptValidation = reportsUI.validateKHealthRecommendations(corruptHtml);
  assert(corruptValidation.isValid === false, 'Corrupted HTML must fail validation');
  assert(corruptValidation.errors.length > 0, 'Must produce errors');
  assert(corruptValidation.completenessScore < 100, 'Score must be less than 100');
});

// 15. Cross-Platform Simulation (Android, iOS, Windows, Print)
runTest('Cross-platform simulation passes across Android, iOS, Windows Edge, and A4 Paper Print', function () {
  const platforms = ['android', 'ios', 'windows', 'print'];
  platforms.forEach(function (plat) {
    const sim = reportsUI.simulateKHealthPlatformRendering(mockKHealthRecord, { platform: plat, isEn: false });
    assert(sim.passed === true, 'Platform ' + plat + ' must pass simulation');
    assert(sim.hasBidiIntegrity === true, 'Platform ' + plat + ' must have BiDi integrity');
    assert(sim.hasFourPillars === true, 'Platform ' + plat + ' must have 4 pillars');
    assert(sim.hasActionChecklist === true, 'Platform ' + plat + ' must have action checklist');
    assert(sim.hasNoScriptLeak === true, 'Platform ' + plat + ' must be free of XSS/script leaks');
  });
});

// 16. Backend Standalone Report Integration (buildBackendKHealthSection)
runTest('Backend standalone report engine builds valid K Health section with 4 pillars and emergency banner', function () {
  const backendHtmlAr = reportGenService.buildBackendKHealthSection(mockKHealthRecord, false);
  assert(backendHtmlAr.indexOf('class="khealth-recommendations-card khealth-ar"') !== -1, 'Backend Arabic must have khealth-ar');
  assert(backendHtmlAr.indexOf('data-pillar="medication"') !== -1, 'Backend must contain medication pillar');
  assert(backendHtmlAr.indexOf('data-pillar="monitoring"') !== -1, 'Backend must contain monitoring pillar');
  assert(backendHtmlAr.indexOf('data-pillar="lifestyle"') !== -1, 'Backend must contain lifestyle pillar');
  assert(backendHtmlAr.indexOf('data-pillar="timeline"') !== -1, 'Backend must contain timeline pillar');
  assert(backendHtmlAr.indexOf('khealth-redflag-banner') !== -1, 'Backend must contain red-flag banner');
  assert(backendHtmlAr.indexOf('khealth-action-checklist') !== -1, 'Backend must contain action checklist');
  assert(backendHtmlAr.indexOf('data-step="4"') !== -1, 'Backend checklist must contain step 4');

  const backendHtmlEn = reportGenService.buildBackendKHealthSection(mockKHealthRecord, true);
  assert(backendHtmlEn.indexOf('class="khealth-recommendations-card khealth-en"') !== -1, 'Backend English must have khealth-en');
  assert(backendHtmlEn.indexOf('dir="ltr"') !== -1, 'Backend English must have dir="ltr"');
});

console.log('\n-------------------------------------------------------------------------------');
console.log('  K Health Test Execution Summary: ' + passedTests + ' / ' + totalTests + ' passed (' + Math.round((passedTests / totalTests) * 100) + '%)');
console.log('-------------------------------------------------------------------------------\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
