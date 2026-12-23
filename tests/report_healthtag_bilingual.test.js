/**
 * HealthTag Clinical Patient Demographics Dossier Block: Bilingual & Typographic Rendering Test Suite
 * 
 * Verifies:
 * 1. Arabic mode renders .dossier-ar, dir="rtl", and Cairo/Tajawal typography
 * 2. English mode renders .dossier-en, dir="ltr", and Inter typography
 * 3. National ID & MRN numbers are strictly isolated within <bdi class="bidi-isolate" dir="ltr">
 * 4. Blood group badge isolates blood type (e.g. O+, A-) to prevent +/- flipping in RTL
 * 5. International emergency contact phone number is isolated in <bdi dir="ltr">
 * 6. Dynamic date of birth formatting adheres to locale (ar-EG vs en-US)
 * 7. Deterministic SVG monogram extracts Arabic initials for Arabic names and Latin for English
 * 8. Dynamic language switcher compatibility: re-rendering yields matching bilingual labels
 * 9. 100% catalog key parity under report.* in app/i18n.js for patient dossier keys
 * 10. Stylesheet verification: confirms .dossier-ar, .dossier-en, and print media rules
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const reportsUI = require('../app/modules/reports/reports-ui');
const i18nModule = require('../app/i18n');

console.log('\n===============================================================================');
console.log('  HealthVibe Patient Dossier Bilingual Rendering & BiDi Protection Tests');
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
  id: 'case_bilingual_ht_101',
  patientName: 'عمر خالد المنشاوي',
  nationalId: '1098765432',
  patientMrn: 'MRN-884920',
  patientAge: 46,
  patientGender: 'ذكر',
  bloodGroup: 'O+',
  dob: '1980-04-12T00:00:00.000Z',
  phone: '+966 50 123 4567',
  insurance: 'تأمين بوبا الذهبي (Bupa Gold #8849)',
  allergies: 'NKDA'
};

// Test 1: Arabic mode renders .dossier-ar, dir="rtl", and Cairo typography
runTest('Arabic mode renders .dossier-ar, dir="rtl", and Arabic demographic labels', function () {
  const htmlAr = reportsUI.renderHealthTagPatientDossier(sampleRecord, { language: 'ar' });

  assert(htmlAr.indexOf('class="healthtag-patient-card dossier-ar"') !== -1, 'Must include dossier-ar class');
  assert(htmlAr.indexOf('dir="rtl"') !== -1, 'Must specify dir="rtl"');
  assert(htmlAr.indexOf('رقم الهوية الوطنية / الإقامة') !== -1, 'Must render Arabic National ID label');
  assert(htmlAr.indexOf('رقم الملف الطبي (MRN)') !== -1, 'Must render Arabic MRN label');
  assert(htmlAr.indexOf('العمر وتاريخ الميلاد') !== -1, 'Must render Arabic Age/DOB label');
  assert(htmlAr.indexOf('هاتف التواصل المعتمد') !== -1, 'Must render Arabic Phone label');
  assert(htmlAr.indexOf('التأمين الصحي / التغطية') !== -1, 'Must render Arabic Insurance label');
  assert(htmlAr.indexOf('تنبيهات الحساسية والحرجة') !== -1, 'Must render Arabic Allergies label');
  assert(htmlAr.indexOf('ذكر ♂') !== -1, 'Must render Arabic gender badge');
});

// Test 2: English mode renders .dossier-en, dir="ltr", and Inter typography
runTest('English mode renders .dossier-en, dir="ltr", and English demographic labels', function () {
  const htmlEn = reportsUI.renderHealthTagPatientDossier(sampleRecord, { language: 'en' });

  assert(htmlEn.indexOf('class="healthtag-patient-card dossier-en"') !== -1, 'Must include dossier-en class');
  assert(htmlEn.indexOf('dir="ltr"') !== -1, 'Must specify dir="ltr"');
  assert(htmlEn.indexOf('National / Civil ID') !== -1, 'Must render English National ID label');
  assert(htmlEn.indexOf('Medical Record # (MRN)') !== -1, 'Must render English MRN label');
  assert(htmlEn.indexOf('Age & Date of Birth') !== -1, 'Must render English Age/DOB label');
  assert(htmlEn.indexOf('Contact / Phone') !== -1, 'Must render English Phone label');
  assert(htmlEn.indexOf('Insurance / Coverage') !== -1, 'Must render English Insurance label');
  assert(htmlEn.indexOf('Allergies & Critical Alerts') !== -1, 'Must render English Allergies label');
  assert(htmlEn.indexOf('Male ♂') !== -1, 'Must render English gender badge');
});

// Test 3: National ID & MRN numbers are strictly isolated within <bdi class="bidi-isolate" dir="ltr">
runTest('National ID & MRN numbers are strictly isolated within <bdi class="bidi-isolate" dir="ltr">', function () {
  const htmlAr = reportsUI.renderHealthTagPatientDossier(sampleRecord, { language: 'ar' });

  assert(htmlAr.indexOf('<bdi class="bidi-isolate" dir="ltr"') !== -1, 'Must contain bidi-isolate container');
  assert(htmlAr.indexOf('1098765432</bdi>') !== -1, 'National ID must be wrapped in isolated container');
  assert(htmlAr.indexOf('MRN-884920</bdi>') !== -1, 'MRN must be wrapped in isolated container');
  assert(htmlAr.indexOf('font-family: \'JetBrains Mono\'') !== -1, 'Must apply monospace font stack');
  assert(htmlAr.indexOf('tabular-nums') !== -1, 'Must apply tabular numbers for digits');
});

// Test 4: Blood group badge isolates blood type to prevent +/- flipping in RTL
runTest('Blood group badge isolates blood type to prevent +/- flipping in RTL', function () {
  const recordPlus = { patientName: 'أحمد سعيد', bloodGroup: 'AB+' };
  const recordMinus = { patientName: 'فاطمة محمد', bloodGroup: 'O-' };

  const htmlPlus = reportsUI.renderHealthTagPatientDossier(recordPlus, { language: 'ar' });
  const htmlMinus = reportsUI.renderHealthTagPatientDossier(recordMinus, { language: 'ar' });

  assert(htmlPlus.indexOf('<bdi class="bidi-isolate" dir="ltr" style="unicode-bidi: isolate;">AB+</bdi>') !== -1, 'AB+ must be isolated');
  assert(htmlMinus.indexOf('<bdi class="bidi-isolate" dir="ltr" style="unicode-bidi: isolate;">O-</bdi>') !== -1, 'O- must be isolated');
});

// Test 5: International emergency contact phone number is isolated in <bdi dir="ltr">
runTest('International emergency contact phone number is isolated in <bdi dir="ltr">', function () {
  const html = reportsUI.renderHealthTagPatientDossier(sampleRecord, { language: 'ar' });

  assert(html.indexOf('<bdi class="bidi-isolate" dir="ltr"') !== -1);
  assert(html.indexOf('+966 50 123 4567</bdi>') !== -1, 'Phone number must be isolated to prevent country code flip');
});

// Test 6: Dynamic date of birth formatting adheres to locale (ar-EG vs en-US)
runTest('Dynamic date of birth formatting adheres to locale (ar-EG vs en-US)', function () {
  const htmlAr = reportsUI.renderHealthTagPatientDossier(sampleRecord, { language: 'ar' });
  const htmlEn = reportsUI.renderHealthTagPatientDossier(sampleRecord, { language: 'en' });

  assert(htmlAr.indexOf('46 سنة') !== -1, 'Must render Arabic age label');
  assert(/1980|١٩٨٠/.test(htmlAr), 'Must include birth year in Arabic string');
  assert(htmlEn.indexOf('46 yrs') !== -1, 'Must render English age label');
  assert(htmlEn.indexOf('1980') !== -1, 'Must include birth year in English string');
});

// Test 7: Deterministic SVG monogram extracts Arabic initials for Arabic names and Latin for English
runTest('Deterministic SVG monogram extracts Arabic initials for Arabic names and Latin for English', function () {
  const arabicInitials = reportsUI.extractPatientInitials('عمر خالد المنشاوي');
  const englishInitials = reportsUI.extractPatientInitials('Sarah Mansoor');

  assert.strictEqual(arabicInitials, 'ع.خ', 'Arabic initials must be extracted properly');
  assert.strictEqual(englishInitials, 'S.M', 'English initials must be extracted properly');

  const arabicSvg = reportsUI.generatePatientAvatarSvg('عمر خالد المنشاوي', 'ذكر');
  const englishSvg = reportsUI.generatePatientAvatarSvg('Sarah Mansoor', 'female');

  assert(arabicSvg.indexOf('ع.خ') !== -1, 'SVG must contain Arabic monogram initials');
  assert(englishSvg.indexOf('S.M') !== -1, 'SVG must contain English monogram initials');
});

// Test 8: Dynamic language switcher compatibility
runTest('Dynamic language switcher compatibility: re-rendering yields matching bilingual labels', function () {
  const arOutput = reportsUI.renderHealthTagPatientDossier(sampleRecord, { language: 'ar' });
  const enOutput = reportsUI.renderHealthTagPatientDossier(sampleRecord, { language: 'en' });

  assert.notStrictEqual(arOutput, enOutput, 'Arabic and English HTML must differ');
  assert(arOutput.indexOf('تم التحقق من الهوية') === -1, 'Identity is only marked verified when it was checked');
  assert(enOutput.indexOf('Identity verified') === -1);
  assert(arOutput.indexOf('الحساسية غير مسجلة') !== -1);
  assert(enOutput.indexOf('Allergies not recorded') !== -1);
});

// Test 9: 100% catalog key parity under report.* in app/i18n.js
runTest('100% catalog key parity under report.* in app/i18n.js for patient dossier keys', function () {
  const arReport = i18nModule.translations.ar.report;
  const enReport = i18nModule.translations.en.report;

  const requiredDossierKeys = [
    'patientDossierTitle',
    'verifiedPatientIdentity',
    'nationalCivilId',
    'ageAndDob',
    'bloodGroup',
    'contactPhone',
    'insuranceCoverage',
    'allergiesAndAlerts',
    'noKnownAllergies',
    'legalRecordNotice',
    'adultUnspecified'
  ];

  requiredDossierKeys.forEach(function (key) {
    assert(arReport[key], 'Missing Arabic key: ' + key);
    assert(enReport[key], 'Missing English key: ' + key);
    assert.strictEqual(typeof arReport[key], 'string');
    assert.strictEqual(typeof enReport[key], 'string');
    assert(arReport[key].length > 0);
    assert(enReport[key].length > 0);
  });
});

// Test 10: Stylesheet verification for dossier bilingual typography and print rules
runTest('Stylesheet verification: confirms .dossier-ar, .dossier-en, and print media rules', function () {
  const cssPath = path.join(__dirname, '../app/styles.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert(css.indexOf('.healthtag-patient-card.dossier-ar') !== -1, 'CSS must contain .dossier-ar');
  assert(css.indexOf('.healthtag-patient-card.dossier-en') !== -1, 'CSS must contain .dossier-en');
  assert(css.indexOf('font-family: \'Cairo\', \'Tajawal\', sans-serif !important') !== -1, 'Must define Cairo typography for Arabic dossier');
  assert(css.indexOf('font-family: \'Inter\', -apple-system') !== -1, 'Must define Inter typography for English dossier');
  assert(css.indexOf('.healthtag-patient-card .bidi-isolate') !== -1, 'Must define bidi-isolate rule for dossier');
  assert(css.indexOf('page-break-inside: avoid') !== -1, 'Must specify page-break-inside avoid');
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL HEALTHTAG BILINGUAL TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME BILINGUAL TESTS FAILED.\n');
  process.exit(1);
}
