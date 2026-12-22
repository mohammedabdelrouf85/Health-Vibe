/**
 * K Health Clinical Care Standard™ — Bilingual & Typographic Localization Test Suite
 * Benchmark: K Health Clinician-Approved Personalized Care Plan & 4-Pillar Recovery Framework
 * 
 * Verifies P1 MVP Feature:
 * 1. Arabic mode renders dir="rtl", lang="ar", khealth-ar class, Cairo/Tajawal font stack, text-align: right, and Arabic clinical terminology
 * 2. English mode renders dir="ltr", lang="en", khealth-en class, Inter/Roboto font stack, text-align: left, and English clinical terminology
 * 3. BiDi isolation (<bdi class="bidi-isolate" dir="ltr">) strictly safeguards dosages, units, timeframes, and hotlines
 * 4. Clinician approval pill reflects approval status and localized physician credentials
 * 5. 4 Core Recovery Pillars (Medication, Monitoring, Lifestyle, Timeline) & supportive fallback localized in both languages
 * 6. Step-by-step patient action checklist (Steps 1-4) localized with badges, headings, timeframes, and BiDi quantities
 * 7. Support role redaction (PHI Privacy Shield) localized accurately in Arabic and English with lang/dir attributes
 * 8. 100% catalog key parity in app/i18n.js dictionaries under report.kHealth*
 * 9. Stylesheet verification: confirms .khealth-ar, .khealth-en, .bidi-isolate, logical alignment, and print media rules
 * 10. Dynamic language switcher state preservation: switchReportLanguage and sequential re-rendering yield identical outputs without data loss
 * 11. Mixed Arabic/Latin prescription strings (e.g., Augmentin 1000mg + Arabic directions) maintain strict LTR/RTL BiDi alignment without character flipping
 * 12. Bilingual QA validation & cross-platform typography simulation pass 100% in both Arabic and English
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var reportsUI = require('../app/modules/reports/reports-ui');
var i18nModule = require('../app/i18n');

console.log('\n===============================================================================');
console.log('  K Health Personalized Care Plan: Bilingual (Arabic / English) Test Suite');
console.log('  Benchmark: K Health Clinician-Approved 4-Pillar Framework');
console.log('===============================================================================\n');

var passedTests = 0;
var totalTests = 0;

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

var sampleRecord = {
  id: 'case_khealth_bilingual_01',
  status: 'approved',
  doctorReviewed: true,
  doctorReviewedAt: '2026-10-28T14:30:00.000Z',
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
    diagnosis: 'التهاب الشعب الهوائية الحاد مع تشنج قصبي خفيف'
  }
};

// TEST 1: Arabic mode direction, lang, font stack, alignment, and clinical terminology
runTest('Arabic mode renders dir="rtl", lang="ar", khealth-ar class, Cairo/Tajawal font stack, and Arabic clinical terminology', function () {
  var htmlAr = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'ar' });

  assert(htmlAr.indexOf('dir="rtl"') !== -1, 'Must have dir="rtl" attribute');
  assert(htmlAr.indexOf('lang="ar"') !== -1, 'Must have lang="ar" attribute');
  assert(htmlAr.indexOf('data-lang="ar"') !== -1, 'Must have data-lang="ar" attribute');
  assert(htmlAr.indexOf('class="khealth-recommendations-card khealth-ar"') !== -1, 'Must contain .khealth-recommendations-card.khealth-ar');
  assert(htmlAr.indexOf('Cairo') !== -1 && htmlAr.indexOf('Tajawal') !== -1, 'Must specify Cairo and Tajawal Arabic font stack');
  assert(htmlAr.indexOf('direction: rtl; text-align: right;') !== -1, 'Must enforce inline RTL direction and right alignment');
  assert(htmlAr.indexOf('الخطة العلاجية والتوصيات السريرية المعتمدة') !== -1, 'Must contain Arabic care plan header');
  assert(htmlAr.indexOf('معيار الأعمدة الأربعة للتعافي السريري') !== -1, 'Must contain Arabic 4-pillar subtitle');
  assert(htmlAr.indexOf('⚡ K Health Clinical Care™') !== -1, 'Must display K Health brand badge');
  assert(htmlAr.indexOf('الخطة الدوائية والالتزام بالعلاج') !== -1, 'Must contain Arabic medication pillar title');
  assert(htmlAr.indexOf('المراقبة المنزلية والفحوصات المطلوبة') !== -1, 'Must contain Arabic monitoring pillar title');
  assert(htmlAr.indexOf('نمط الحياة والترطيب والتعافي') !== -1, 'Must contain Arabic lifestyle pillar title');
  assert(htmlAr.indexOf('الخطوات التالية وجدول المتابعة') !== -1, 'Must contain Arabic timeline pillar title');
  assert(htmlAr.indexOf('علامات الخطورة والتنبيهات الإسعافية الطارئة') !== -1, 'Must contain Arabic red flags title');
  assert(htmlAr.indexOf('قائمة الخطوات التنفيذية للمريض (Step-by-Step Action Plan)') !== -1, 'Must contain Arabic action checklist title');
});

// TEST 2: English mode direction, lang, font stack, alignment, and clinical terminology
runTest('English mode renders dir="ltr", lang="en", khealth-en class, Inter/Roboto font stack, and English clinical terminology', function () {
  var htmlEn = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'en' });

  assert(htmlEn.indexOf('dir="ltr"') !== -1, 'Must have dir="ltr" attribute');
  assert(htmlEn.indexOf('lang="en"') !== -1, 'Must have lang="en" attribute');
  assert(htmlEn.indexOf('data-lang="en"') !== -1, 'Must have data-lang="en" attribute');
  assert(htmlEn.indexOf('class="khealth-recommendations-card khealth-en"') !== -1, 'Must contain .khealth-recommendations-card.khealth-en');
  assert(htmlEn.indexOf('Inter') !== -1 && htmlEn.indexOf('Roboto') !== -1, 'Must specify Inter and Roboto English font stack');
  assert(htmlEn.indexOf('direction: ltr; text-align: left;') !== -1, 'Must enforce inline LTR direction and left alignment');
  assert(htmlEn.indexOf('Clinician-Approved Personalized Care Plan') !== -1, 'Must contain English care plan header');
  assert(htmlEn.indexOf('4-Pillar Clinical Framework') !== -1, 'Must contain English 4-pillar subtitle');
  assert(htmlEn.indexOf('⚡ K Health Clinical Care™') !== -1, 'Must display K Health brand badge');
  assert(htmlEn.indexOf('Medication &amp; Adherence Plan') !== -1 || htmlEn.indexOf('Medication & Adherence Plan') !== -1, 'Must contain English medication pillar title');
  assert(htmlEn.indexOf('Home Monitoring &amp; Investigations') !== -1 || htmlEn.indexOf('Home Monitoring & Investigations') !== -1, 'Must contain English monitoring pillar title');
  assert(htmlEn.indexOf('Lifestyle, Hydration &amp; Recovery') !== -1 || htmlEn.indexOf('Lifestyle, Hydration & Recovery') !== -1, 'Must contain English lifestyle pillar title');
  assert(htmlEn.indexOf('Next Steps &amp; Follow-Up Timeline') !== -1 || htmlEn.indexOf('Next Steps & Follow-Up Timeline') !== -1, 'Must contain English timeline pillar title');
  assert(htmlEn.indexOf('Emergency Red Flags &amp; Urgent Warning Signs') !== -1 || htmlEn.indexOf('Emergency Red Flags & Urgent Warning Signs') !== -1, 'Must contain English red flags title');
  assert(htmlEn.indexOf('Patient Action Plan &amp; Immediate Next Steps') !== -1 || htmlEn.indexOf('Patient Action Plan & Immediate Next Steps') !== -1, 'Must contain English action checklist title');
});

// TEST 3: Strict BiDi isolation (<bdi class="bidi-isolate" dir="ltr">) in both languages
runTest('Numeric dosages, frequencies, timelines, and emergency hotlines are protected by <bdi> isolation', function () {
  var htmlAr = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'ar' });
  var htmlEn = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'en' });

  // Arabic checks
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">') !== -1, 'Arabic must contain bidi-isolate elements');
  assert(htmlAr.indexOf('90%') !== -1, 'Arabic must specify 90% SpO2 threshold');
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">90%</bdi>') !== -1, 'SpO2 90% must be isolated');
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">2.0 - 2.5') !== -1, 'Hydration liters must be isolated');
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">30° - 45°</bdi>') !== -1, 'Sleep elevation angle must be isolated');
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">997 / 123</bdi>') !== -1, 'Emergency hotline numbers must be isolated in Arabic');

  // English checks
  assert(htmlEn.indexOf('<bdi class="bidi-isolate" dir="ltr">') !== -1, 'English must contain bidi-isolate elements');
  assert(htmlEn.indexOf('<bdi class="bidi-isolate" dir="ltr">90%</bdi>') !== -1, 'English SpO2 90% must be isolated');
  assert(htmlEn.indexOf('<bdi class="bidi-isolate" dir="ltr">2.0 - 2.5 Liters</bdi>') !== -1, 'English fluid intake must be isolated');
  assert(htmlEn.indexOf('<bdi class="bidi-isolate" dir="ltr">30° - 45°</bdi>') !== -1, 'English sleep elevation angle must be isolated');
  assert(htmlEn.indexOf('<bdi class="bidi-isolate" dir="ltr">911 / 997 / 123</bdi>') !== -1, 'Emergency hotline numbers must be isolated in English');
});

// TEST 4: Clinician Approval Pill bilingual rendering (Approved vs Pending)
runTest('Clinician approval pill reflects approval status and doctor credentials in both languages', function () {
  // 1. Approved case
  var htmlAr = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'ar' });
  assert(htmlAr.indexOf('data-khealth-approved="true"') !== -1, 'Arabic must have data-khealth-approved="true"');
  assert(htmlAr.indexOf('معتمد سريرياً بواسطة:') !== -1, 'Arabic must display approved-by label');
  assert(htmlAr.indexOf('د. سارة المنصور') !== -1, 'Arabic must display doctor name');
  assert(htmlAr.indexOf('(SCFHS-987410)</bdi>') !== -1, 'Arabic must display doctor license in <bdi>');

  var htmlEn = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'en' });
  assert(htmlEn.indexOf('data-khealth-approved="true"') !== -1, 'English must have data-khealth-approved="true"');
  assert(htmlEn.indexOf('Approved by:') !== -1, 'English must display approved-by label');
  assert(htmlEn.indexOf('(SCFHS-987410)</bdi>') !== -1, 'English must display doctor license in <bdi>');

  // 2. Pending review case
  var pendingRecord = {
    id: 'case_pending_01',
    doctorReviewed: false,
    status: 'pending_review'
  };
  var htmlPendingAr = reportsUI.renderKHealthRecommendationsAndNextSteps(pendingRecord, { language: 'ar' });
  assert(htmlPendingAr.indexOf('data-khealth-approved="false"') !== -1, 'Must have data-khealth-approved="false"');
  assert(htmlPendingAr.indexOf('قيد مراجعة واعتماد الطبيب') !== -1, 'Must render Arabic pending review label');

  var htmlPendingEn = reportsUI.renderKHealthRecommendationsAndNextSteps(pendingRecord, { language: 'en' });
  assert(htmlPendingEn.indexOf('data-khealth-approved="false"') !== -1, 'Must have data-khealth-approved="false"');
  assert(htmlPendingEn.indexOf('Pending Physician Review') !== -1, 'Must render English pending review label');
});

// TEST 5: Plain-language supportive guidance when no medications are prescribed
runTest('Renders supportive non-pharmacological care advice with BiDi dosage isolation', function () {
  var noMedsRecord = {
    id: 'case_no_meds_bilingual',
    doctorReviewed: true,
    attendingPhysician: 'د. خالد الحربي',
    prescribedMedications: []
  };

  var htmlAr = reportsUI.renderKHealthRecommendationsAndNextSteps(noMedsRecord, { language: 'ar' });
  assert(htmlAr.indexOf('بروتوكول الراحة وتسكين الأعراض') !== -1, 'Arabic supportive protocol title');
  assert(htmlAr.indexOf('الباراسيتامول') !== -1, 'Arabic paracetamol guidance');
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">500 - 1000 ملغم</bdi>') !== -1, 'Arabic paracetamol dose in bidi isolate');
  assert(htmlAr.indexOf('داعم ومسكن') !== -1, 'Arabic supportive badge');

  var htmlEn = reportsUI.renderKHealthRecommendationsAndNextSteps(noMedsRecord, { language: 'en' });
  assert(htmlEn.indexOf('Maintenance &amp; Symptom Relief Protocol') !== -1 || htmlEn.indexOf('Maintenance & Symptom Relief Protocol') !== -1, 'English supportive protocol title');
  assert(htmlEn.indexOf('paracetamol') !== -1, 'English paracetamol guidance');
  assert(htmlEn.indexOf('<bdi class="bidi-isolate" dir="ltr">500mg - 1000mg</bdi>') !== -1, 'English paracetamol dose in bidi isolate');
  assert(htmlEn.indexOf('Supportive') !== -1, 'English supportive badge');
});

// TEST 6: Patient Action Checklist (Steps 1 to 4) bilingual rendering
runTest('Patient Action Checklist renders all 4 steps with badges, localized headings, and timeframes', function () {
  var htmlAr = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'ar' });
  assert(htmlAr.indexOf('ابدأ الخطة العلاجية والدوائية اليوم') !== -1, 'Arabic step 1 heading');
  assert(htmlAr.indexOf('سجل القياسات الحيوية اليومية في التطبيق') !== -1, 'Arabic step 2 heading');
  assert(htmlAr.indexOf('طبق بروتوكول الترطيب والراحة والنوم المرتفع') !== -1, 'Arabic step 3 heading');
  assert(htmlAr.indexOf('احجز موعد إعادة التقييم السريري') !== -1, 'Arabic step 4 heading');
  assert(htmlAr.indexOf('اليوم الأول (فوري)') !== -1, 'Arabic step 1 timeframe');
  assert(htmlAr.indexOf('يومياً (صباحاً ومساءً)') !== -1, 'Arabic step 2 timeframe');
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">2-2.5 لتر</bdi>') !== -1, 'Arabic step 3 fluid target in <bdi>');

  var htmlEn = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'en' });
  assert(htmlEn.indexOf('Initiate Treatment Regimen Today') !== -1, 'English step 1 heading');
  assert(htmlEn.indexOf('Log Daily Home Vitals') !== -1, 'English step 2 heading');
  assert(htmlEn.indexOf('Apply Supportive Recovery Protocol') !== -1, 'English step 3 heading');
  assert(htmlEn.indexOf('Check In for Follow-Up Evaluation') !== -1, 'English step 4 heading');
  assert(htmlEn.indexOf('Day 1 (Immediate)') !== -1, 'English step 1 timeframe');
  assert(htmlEn.indexOf('Daily (Morning &amp; Evening)') !== -1 || htmlEn.indexOf('Daily (Morning & Evening)') !== -1, 'English step 2 timeframe');
  assert(htmlEn.indexOf('<bdi class="bidi-isolate" dir="ltr">2-2.5L</bdi>') !== -1, 'English step 3 fluid target in <bdi>');
});

// TEST 7: Support role PHI Redaction Shield bilingual rendering
runTest('Support view (isSupport: true) redacts clinical directives with bilingual PHI privacy notice', function () {
  var htmlSupportAr = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'ar', isSupport: true });
  assert(htmlSupportAr.indexOf('khealth-support-redacted') !== -1, 'Must contain khealth-support-redacted class');
  assert(htmlSupportAr.indexOf('data-support-redacted="true"') !== -1, 'Must have data-support-redacted="true"');
  assert(htmlSupportAr.indexOf('lang="ar"') !== -1 && htmlSupportAr.indexOf('dir="rtl"') !== -1, 'Arabic support view must set lang="ar" and dir="rtl"');
  assert(htmlSupportAr.indexOf('الخطة العلاجية وتوصيات الطبيب محجوبة') !== -1, 'Arabic redaction title');
  assert(htmlSupportAr.indexOf('بيانات سريرية محجوبة') !== -1, 'Arabic redaction pill');
  assert(htmlSupportAr.indexOf('ISO 27701') !== -1, 'Must reference ISO 27701');
  assert(htmlSupportAr.indexOf('HIPAA') !== -1, 'Must reference HIPAA');

  var htmlSupportEn = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'en', isSupport: true });
  assert(htmlSupportEn.indexOf('khealth-support-redacted') !== -1, 'Must contain khealth-support-redacted class');
  assert(htmlSupportEn.indexOf('lang="en"') !== -1 && htmlSupportEn.indexOf('dir="ltr"') !== -1, 'English support view must set lang="en" and dir="ltr"');
  assert(htmlSupportEn.indexOf('Care Directives &amp; Next Steps Redacted') !== -1 || htmlSupportEn.indexOf('Care Directives & Next Steps Redacted') !== -1, 'English redaction title');
  assert(htmlSupportEn.indexOf('PHI Redacted') !== -1, 'English redaction pill');
});

// TEST 8: Full catalog parity across app/i18n.js for K Health keys
runTest('Full parity across app/i18n.js dictionaries for all K Health keys', function () {
  var requiredKHealthKeys = [
    'kHealthTitle',
    'kHealthStandard',
    'kHealthClinicianApproved',
    'kHealthPendingReview',
    'kHealthApprovedBy',
    'kHealthBrandBadge',
    'kHealthFrameworkSubtitle',
    'kHealthMedicationPillar',
    'kHealthMonitoringPillar',
    'kHealthLifestylePillar',
    'kHealthTimelinePillar',
    'kHealthRedFlagTitle',
    'kHealthRedFlagFooter',
    'kHealthEmergencyHotline',
    'kHealthActionChecklistTitle',
    'kHealthStep1Heading',
    'kHealthStep1Desc',
    'kHealthStep2Heading',
    'kHealthStep2Desc',
    'kHealthStep3Heading',
    'kHealthStep3Desc',
    'kHealthStep4Heading',
    'kHealthStep4Desc',
    'kHealthRedactedNotice',
    'kHealthSupportiveBadge',
    'kHealthPrescribedBadge'
  ];

  var arReport = i18nModule.translations.ar.report;
  var enReport = i18nModule.translations.en.report;

  for (var i = 0; i < requiredKHealthKeys.length; i++) {
    var key = requiredKHealthKeys[i];
    assert(arReport[key], 'Missing Arabic dictionary key: ' + key);
    assert(enReport[key], 'Missing English dictionary key: ' + key);
    assert.strictEqual(typeof arReport[key], 'string', key + ' must be string in Arabic');
    assert.strictEqual(typeof enReport[key], 'string', key + ' must be string in English');
    assert(arReport[key].length > 0, key + ' cannot be empty in Arabic');
    assert(enReport[key].length > 0, key + ' cannot be empty in English');

    var valAr = i18nModule.t('report.' + key, 'ar');
    var valEn = i18nModule.t('report.' + key, 'en');
    assert(valAr && valAr !== 'report.' + key, 't() failed for report.' + key + ' in Arabic');
    assert(valEn && valEn !== 'report.' + key, 't() failed for report.' + key + ' in English');
  }
});

// TEST 9: Stylesheet verification for K Health typography, direction, logical alignment, and print media
runTest('Stylesheet verification: confirms .khealth-ar, .khealth-en, .bidi-isolate, and print rules', function () {
  var cssPath = path.resolve(__dirname, '../app/styles.css');
  var css = fs.readFileSync(cssPath, 'utf8');

  assert(css.indexOf('.khealth-recommendations-card.khealth-ar') !== -1, 'Must define .khealth-recommendations-card.khealth-ar');
  assert(css.indexOf('.khealth-recommendations-card.khealth-en') !== -1, 'Must define .khealth-recommendations-card.khealth-en');
  assert(css.indexOf('Cairo') !== -1, 'Must include Cairo font family');
  assert(css.indexOf('Inter') !== -1, 'Must include Inter font family');
  assert(css.indexOf('.khealth-recommendations-card .bidi-isolate') !== -1, 'Must define .khealth-recommendations-card .bidi-isolate');
  assert(css.indexOf('unicode-bidi: isolate') !== -1, 'Must specify unicode-bidi: isolate');
  assert(css.indexOf('.khealth-recommendations-card.khealth-ar .khealth-pillar-card') !== -1, 'Must align .khealth-pillar-card in RTL');
  assert(css.indexOf('.khealth-recommendations-card.khealth-en .khealth-pillar-card') !== -1, 'Must align .khealth-pillar-card in LTR');
  assert(css.indexOf('@media print') !== -1, 'Must define print styles');
});

// TEST 10: Dynamic language switching preserves medical case details without state bleed
runTest('Dynamic language switcher preserves medical data during sequential re-rendering', function () {
  var html1 = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'ar' });
  reportsUI.switchReportLanguage(sampleRecord.id, 'en');
  var html2 = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'en' });
  var html3 = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'ar' });
  reportsUI.switchReportLanguage(sampleRecord.id, 'ar');

  // Compare html1 and html3 - must be identical even after switchReportLanguage('en')
  assert.strictEqual(html1, html3, 'Re-rendering in Arabic after English must produce exact identical markup');
  assert(html1.indexOf('SCFHS-987410') !== -1, 'License must be preserved in Arabic');
  assert(html2.indexOf('SCFHS-987410') !== -1, 'License must be preserved in English');
  assert(html1.indexOf('Augmentin') !== -1, 'Medication name must be preserved in Arabic');
  assert(html2.indexOf('Augmentin') !== -1, 'Medication name must be preserved in English');
});

// TEST 11: Mixed Arabic/Latin prescription strings maintain BiDi alignment without character flipping
runTest('Mixed Arabic/Latin prescriptions isolate dosage/schedule tokens in <bdi> while preserving instruction flow', function () {
  var htmlAr = reportsUI.renderKHealthRecommendationsAndNextSteps(sampleRecord, { language: 'ar' });
  assert(
    htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">1000 ملغم • كل 12 ساعة • لمدة 7 أيام</bdi>') !== -1,
    'Compound dosage/frequency/duration must be wrapped inside <bdi dir="ltr">'
  );
  assert(
    htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr">بختان (100 ميكروغرام/بخة) • كل 4 إلى 6 ساعات عند اللزوم • عند الشعور بضيق التنفس</bdi>') !== -1,
    'Inhaler dosage with parentheses and slashes must be wrapped inside <bdi dir="ltr">'
  );
});

// TEST 12: Bilingual QA validation & cross-platform typography simulation pass 100% in AR and EN
runTest('Bilingual QA validation & cross-platform typography simulation pass 100% in both Arabic and English', function () {
  var simAr = reportsUI.simulateKHealthPlatformRendering(sampleRecord, 'windows', { language: 'ar' });
  var simEn = reportsUI.simulateKHealthPlatformRendering(sampleRecord, 'windows', { language: 'en' });

  assert.strictEqual(simAr.passed, true, 'Arabic Windows simulation must pass');
  assert.strictEqual(simEn.passed, true, 'English Windows simulation must pass');
  assert.strictEqual(simAr.metrics.direction, 'rtl', 'Arabic metrics direction must be rtl');
  assert.strictEqual(simEn.metrics.direction, 'ltr', 'English metrics direction must be ltr');
  assert(simAr.profile.primaryFont.indexOf('Cairo') !== -1, 'Arabic primary font must be Cairo');
  assert(simEn.profile.primaryFont.indexOf('Inter') !== -1, 'English primary font must be Inter');
});

console.log('\n-------------------------------------------------------------------------------');
console.log('  K Health Bilingual Tests Completed: ' + passedTests + ' / ' + totalTests + ' passed.');
console.log('-------------------------------------------------------------------------------\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
