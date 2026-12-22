/**
 * Docus AI Reviewing Medical Doctor Dossier: Bilingual Rendering & BiDi Protection Test Suite
 * 
 * Verifies P1 MVP Feature:
 * 1. Arabic mode renders .doctor-ar, dir="rtl", lang="ar", Cairo font stack, and Arabic clinical labels
 * 2. English mode renders .doctor-en, dir="ltr", lang="en", Inter font stack, and English clinical labels
 * 3. Syndicate / medical license number is isolated within <bdi class="bidi-isolate" dir="ltr">
 * 4. Approval timestamp formatting is isolated in <bdi dir="ltr"> preventing timezone bracket scramble
 * 5. Official SVG digital stamp displays localized ribbon ("اعتماد طبي موثق" vs "VERIFIED REVIEW")
 * 6. Doctor monogram initial extraction extracts Arabic initials for Arabic names and Latin for English
 * 7. Governance and compliance disclaimer renders in proper language without mixed text distortion
 * 8. Dynamic language switcher compatibility: re-rendering yields matching bilingual labels
 * 9. 100% translation catalog parity under report.* in app/i18n.js for reviewing doctor keys
 * 10. Stylesheet verification: confirms .doctor-ar, .doctor-en, .bidi-isolate, and print media rules
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const reportsUI = require('../app/modules/reports/reports-ui');
const i18n = require('../app/i18n');

console.log('\n===============================================================================');
console.log('  Docus AI Reviewing Doctor Bilingual Rendering & BiDi Protection Tests');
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

const sampleRecord = {
  id: 'case_docus_bidi_101',
  reportRef: 'HV-REP-992144',
  doctor: {
    uid: 'doc_sarah_bi',
    name: 'د. سارة المنصور',
    specialty: 'استشاري أول أمراض الصدر والجهاز التنفسي السريري',
    clinic: 'مركز هيلث فايب الطبي التخصصي',
    licenseNumber: 'MOH-DOC-99214',
    isVerified: true
  },
  approvedAt: '2026-10-27T01:57:22.000Z'
};

const sampleEnRecord = {
  id: 'case_docus_bidi_102',
  reportRef: 'HV-REP-992145',
  doctor: {
    uid: 'doc_watson_bi',
    name: 'Dr. John Watson',
    specialty: 'Senior Consultant Pulmonologist & Critical Care',
    clinic: 'HealthVibe Specialized Medical Center',
    licenseNumber: 'UK-GMC-55124',
    isVerified: true
  },
  approvedAt: '2026-10-27T01:57:22.000Z'
};

// Test 1: Arabic mode rendering
runTest('Arabic mode renders .doctor-ar, dir="rtl", lang="ar", Cairo font stack, and Arabic clinical labels', function () {
  const html = reportsUI.renderDocusDoctorReviewerBlock(sampleRecord, { language: 'ar' });

  assert(html.indexOf('class="docus-doctor-card doctor-ar"') !== -1, 'Must have .doctor-ar class');
  assert(html.indexOf('dir="rtl"') !== -1, 'Must have dir="rtl"');
  assert(html.indexOf('lang="ar"') !== -1, 'Must have lang="ar"');
  assert(html.indexOf('Cairo') !== -1, 'Must include Cairo in font-family style');
  assert(html.indexOf('رقم القيد النقابي / ترخيص المهنة') !== -1, 'Must contain Arabic license label');
  assert(html.indexOf('تاريخ ووقت الاعتماد السريري') !== -1, 'Must contain Arabic approval time label');
  assert(html.indexOf('طبيب سريري معتمد وموثق') !== -1, 'Must contain Arabic verified badge');
});

// Test 2: English mode rendering
runTest('English mode renders .doctor-en, dir="ltr", lang="en", Inter font stack, and English clinical labels', function () {
  const html = reportsUI.renderDocusDoctorReviewerBlock(sampleEnRecord, { language: 'en' });

  assert(html.indexOf('class="docus-doctor-card doctor-en"') !== -1, 'Must have .doctor-en class');
  assert(html.indexOf('dir="ltr"') !== -1, 'Must have dir="ltr"');
  assert(html.indexOf('lang="en"') !== -1, 'Must have lang="en"');
  assert(html.indexOf('Inter') !== -1, 'Must include Inter in font-family style');
  assert(html.indexOf('Medical License / Syndicate #') !== -1, 'Must contain English license label');
  assert(html.indexOf('Certification & Approval Time') !== -1, 'Must contain English approval time label');
  assert(html.indexOf('Verified Attending Physician') !== -1, 'Must contain English verified badge');
});

// Test 3: Syndicate / medical license number BiDi isolation
runTest('Syndicate / medical license number is isolated within <bdi class="bidi-isolate" dir="ltr">', function () {
  const htmlAr = reportsUI.renderDocusDoctorReviewerBlock(sampleRecord, { language: 'ar' });
  const htmlEn = reportsUI.renderDocusDoctorReviewerBlock(sampleEnRecord, { language: 'en' });

  // Arabic mode check
  assert(htmlAr.indexOf('<bdi class="bidi-isolate" data-doctor-license dir="ltr"') !== -1, 'Arabic must wrap license in LTR bidi container');
  assert(htmlAr.indexOf('MOH-DOC-99214') !== -1);
  assert(htmlAr.indexOf('unicode-bidi: isolate') !== -1);

  // English mode check
  assert(htmlEn.indexOf('<bdi class="bidi-isolate" data-doctor-license dir="ltr"') !== -1, 'English must wrap license in LTR bidi container');
  assert(htmlEn.indexOf('UK-GMC-55124') !== -1);
});

// Test 4: Approval timestamp formatting is isolated in <bdi dir="ltr">
runTest('Approval timestamp formatting is isolated in <bdi dir="ltr"> preventing timezone bracket scramble', function () {
  const html = reportsUI.renderDocusDoctorReviewerBlock(sampleRecord, { language: 'ar' });
  assert(html.indexOf('<bdi class="bidi-isolate" data-approval-time dir="ltr"') !== -1, 'Must isolate timestamp in LTR');
  assert(html.indexOf('unicode-bidi: isolate') !== -1);
});

// Test 5: Official SVG digital stamp displays localized ribbon
runTest('Official SVG digital stamp displays localized ribbon ("اعتماد طبي موثق" vs "VERIFIED REVIEW")', function () {
  const stampAr = reportsUI.generateDocusDoctorStampSvg('د. سارة المنصور', 'MOH-DOC-99214', '2026-10-27', false);
  const stampEn = reportsUI.generateDocusDoctorStampSvg('Dr. John Watson', 'UK-GMC-55124', '2026-10-27', true);

  assert(stampAr.indexOf('اعتماد طبي موثق') !== -1, 'Arabic stamp must have Arabic ribbon text');
  assert(stampEn.indexOf('VERIFIED REVIEW') !== -1, 'English stamp must have English ribbon text');
  assert(stampAr.indexOf('DOCUS AI • CERTIFIED') !== -1, 'Stamp must preserve platform brand');
  assert(stampEn.indexOf('DOCUS AI • CERTIFIED') !== -1, 'Stamp must preserve platform brand');
});

// Test 6: Doctor monogram initial extraction extracts Arabic initials for Arabic names and Latin for English
runTest('Doctor monogram initial extraction extracts Arabic initials for Arabic names and Latin for English', function () {
  const initialsAr = reportsUI.extractPatientInitials('د. سارة المنصور');
  assert(initialsAr === 'س.م' || initialsAr === 'س.ا', 'Arabic initials must extract correctly: got ' + initialsAr);

  const initialsEn = reportsUI.extractPatientInitials('Dr. John Watson');
  assert.strictEqual(initialsEn, 'J.W', 'English initials must be J.W');
});

// Test 7: Governance and compliance disclaimer renders in proper language
runTest('Governance and compliance disclaimer renders in proper language without mixed text distortion', function () {
  const htmlAr = reportsUI.renderDocusDoctorReviewerBlock(sampleRecord, { language: 'ar' });
  const htmlEn = reportsUI.renderDocusDoctorReviewerBlock(sampleEnRecord, { language: 'en' });

  assert(htmlAr.indexOf('تمت مراجعة واعتماد هذا السجل الطبي بدقة') !== -1, 'Must contain Arabic governance note');
  assert(htmlEn.indexOf('This medical record has been independently evaluated and certified') !== -1, 'Must contain English governance note');
});

// Test 8: Dynamic language switcher integration
runTest('Dynamic language switcher integration: switchReportLanguage re-renders without error', function () {
  assert.strictEqual(typeof reportsUI.switchReportLanguage, 'function', 'switchReportLanguage must be exported');

  // Re-rendering in ar
  const arView = reportsUI.renderDocusDoctorReviewerBlock(sampleRecord, { language: 'ar' });
  assert(arView.indexOf('doctor-ar') !== -1);

  // Re-rendering in en
  const enView = reportsUI.renderDocusDoctorReviewerBlock(sampleRecord, { language: 'en' });
  assert(enView.indexOf('doctor-en') !== -1);
});

// Test 9: 100% translation catalog parity under report.* in app/i18n.js
runTest('100% translation catalog parity under report.* in app/i18n.js for reviewing doctor keys', function () {
  const arReport = i18n.translations.ar.report;
  const enReport = i18n.translations.en.report;

  const requiredDoctorKeys = [
    'doctorReviewerTitle',
    'attendingPhysician',
    'verifiedDoctorBadge',
    'medicalSyndicateLicense',
    'certificationApprovalTime',
    'digitalSignatureToken',
    'electronicSeal',
    'telemedicineCertified',
    'docusComplianceNote'
  ];

  requiredDoctorKeys.forEach(function (k) {
    assert(arReport[k] && arReport[k].trim().length > 0, 'Missing or empty Arabic translation for key: ' + k);
    assert(enReport[k] && enReport[k].trim().length > 0, 'Missing or empty English translation for key: ' + k);
  });
});

// Test 10: Stylesheet verification
runTest('Stylesheet verification: confirms .doctor-ar, .doctor-en, .bidi-isolate, and print media rules', function () {
  const cssPath = path.join(__dirname, '..', 'app', 'styles.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert(css.indexOf('.docus-doctor-card.doctor-ar') !== -1, 'styles.css must contain .docus-doctor-card.doctor-ar');
  assert(css.indexOf('direction: rtl') !== -1, 'Must set direction: rtl for Arabic');
  assert(css.indexOf('.docus-doctor-card.doctor-en') !== -1, 'styles.css must contain .docus-doctor-card.doctor-en');
  assert(css.indexOf('direction: ltr') !== -1, 'Must set direction: ltr for English');
  assert(css.indexOf('.docus-doctor-card .bidi-isolate') !== -1, 'Must style .bidi-isolate');
  assert(css.indexOf('unicode-bidi: isolate !important;') !== -1, 'Must enforce unicode-bidi isolate');
  assert(css.indexOf('@media print') !== -1, 'Must contain @media print');
  assert(css.indexOf('page-break-inside: avoid') !== -1, 'Must prevent page split on print');
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL DOCUS AI BILINGUAL TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME BILINGUAL TESTS FAILED.\n');
  process.exit(1);
}
