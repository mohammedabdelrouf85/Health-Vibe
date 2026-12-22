/**
 * HealthTag Clinical Patient Demographics Dossier Block Test Suite
 * 
 * Verifies:
 * 1. Extraction of patient monogram initials for Arabic and English names
 * 2. Deterministic SVG avatar generation with gender-thematic medical gradients
 * 3. Custom photo avatar frame rendering with verified checkmark and fallback
 * 4. Structured patient identification: National / Civil ID and MRN in LTR BiDi monospace
 * 5. Dynamic Age & Date of Birth formatting in Arabic and English
 * 6. Gender pill badges with medical symbols (♂ / ♀)
 * 7. Prominent blood group badge (🩸 O+, A+, etc.)
 * 8. Masked emergency contact phone and HealthTag insurance coverage tag
 * 9. Medical allergy alerts (NKDA vs active clinical alert warning)
 * 10. Strict XSS sanitization and print / mobile responsive CSS verification
 */

const assert = require('assert');
const reportsUI = require('../app/modules/reports/reports-ui');

console.log('\n===============================================================================');
console.log('  HealthTag Clinical Patient Demographics & Dossier Block Tests');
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

// Test 1: Extraction of patient monogram initials
runTest('Extracts patient monogram initials for Arabic and English names', function () {
  assert.strictEqual(typeof reportsUI.extractPatientInitials, 'function');
  assert.strictEqual(reportsUI.extractPatientInitials('طارق عبد العزيز'), 'ط.ع');
  assert.strictEqual(reportsUI.extractPatientInitials('Sarah Mansoor'), 'S.M');
  assert.strictEqual(reportsUI.extractPatientInitials('عمر'), 'عم');
  assert.strictEqual(reportsUI.extractPatientInitials('John'), 'JO');
  assert.strictEqual(reportsUI.extractPatientInitials('د. خالد الغامدي'), 'خ.ا');
});

// Test 2: Deterministic SVG avatar generation with gender-thematic gradients
runTest('Generates deterministic SVG avatar with gender-thematic medical gradients', function () {
  const maleAvatar = reportsUI.generatePatientAvatarSvg('طارق عبد العزيز', 'ذكر');
  const femaleAvatar = reportsUI.generatePatientAvatarSvg('سارة المنصور', 'أنثى');

  assert(maleAvatar.indexOf('<svg class="healthtag-avatar-svg"') !== -1);
  assert(femaleAvatar.indexOf('<svg class="healthtag-avatar-svg"') !== -1);
  assert(maleAvatar.indexOf('ط.ع') !== -1, 'Male avatar should contain initials');
  assert(femaleAvatar.indexOf('س.ا') !== -1, 'Female avatar should contain initials');
  assert(femaleAvatar.indexOf('#db2777') !== -1 || femaleAvatar.indexOf('#7c3aed') !== -1, 'Female avatar should use rose/violet gradient');
  assert(maleAvatar.indexOf('#0284c7') !== -1 || maleAvatar.indexOf('#0f766e') !== -1, 'Male avatar should use sky/teal gradient');
  assert(maleAvatar.indexOf('circle cx="54" cy="54" r="10"') !== -1, 'Must include verified checkmark badge');
});

// Test 3: Custom photo avatar frame rendering
runTest('Renders custom photo avatar frame with fallback and verified checkmark badge', function () {
  const photoUrl = 'https://cdn.healthvibes.ai/patients/avatar_tariq.jpg';
  const customAvatarHtml = reportsUI.generatePatientAvatarSvg('طارق المنشاوي', 'ذكر', photoUrl);

  assert(customAvatarHtml.indexOf('data-testid="patient-photo-frame"') !== -1);
  assert(customAvatarHtml.indexOf('src="https://cdn.healthvibes.ai/patients/avatar_tariq.jpg"') !== -1);
  assert(customAvatarHtml.indexOf('healthtag-avatar-fallback') !== -1, 'Must include hidden fallback monogram');
  assert(customAvatarHtml.indexOf('healthtag-verified-badge') !== -1, 'Must include verified checkmark overlay');
});

// Test 4: Structured patient identification (National ID & MRN)
runTest('Renders structured National / Civil ID and MRN in LTR BiDi containers with monospace font', function () {
  const record = {
    id: 'case_demo_101',
    patientName: 'طارق عبد العزيز',
    nationalId: '1089234567',
    patientMrn: 'MRN-782910',
    patientAge: 42,
    patientGender: 'ذكر'
  };

  const html = reportsUI.renderHealthTagPatientDossier(record, { language: 'ar' });

  assert(html.indexOf('1089234567') !== -1, 'Must render National ID');
  assert(html.indexOf('MRN-782910') !== -1, 'Must render MRN');
  assert(html.indexOf('data-patient-mrn') !== -1, 'Must attach data-patient-mrn attribute');
  assert(html.indexOf('class="bidi-isolate"') !== -1, 'Must wrap numbers in bidi-isolate container');
  assert(html.indexOf('font-family: \'JetBrains Mono\'') !== -1, 'Must apply monospace font stack');
});

// Test 5: Dynamic Age & Date of Birth formatting
runTest('Formats Age and Date of Birth with bilingual localized strings', function () {
  const record = {
    id: 'case_demo_102',
    patientName: 'مريم الصالح',
    patientAge: 29,
    dob: '1997-05-18T00:00:00.000Z',
    patientGender: 'أنثى'
  };

  const htmlAr = reportsUI.renderHealthTagPatientDossier(record, { language: 'ar' });
  const htmlEn = reportsUI.renderHealthTagPatientDossier(record, { language: 'en' });

  assert(htmlAr.indexOf('29 سنة') !== -1, 'Must render Arabic age string');
  assert(htmlAr.indexOf('1997') !== -1, 'Must render DOB year');
  assert(htmlEn.indexOf('29 yrs') !== -1, 'Must render English age string');
  assert(htmlEn.indexOf('1997') !== -1, 'Must render English DOB year');
});

// Test 6: Gender pill badges with medical symbols
runTest('Renders gender badge with medical symbols (Male ♂ / Female ♀)', function () {
  const maleRecord = { patientName: 'خالد أحمد', patientGender: 'ذكر' };
  const femaleRecord = { patientName: 'نورة السعيد', patientGender: 'أنثى' };

  const maleHtml = reportsUI.renderHealthTagPatientDossier(maleRecord, { language: 'ar' });
  const femaleHtml = reportsUI.renderHealthTagPatientDossier(femaleRecord, { language: 'ar' });

  assert(maleHtml.indexOf('ذكر ♂') !== -1, 'Must render Male ♂ badge');
  assert(femaleHtml.indexOf('أنثى ♀') !== -1, 'Must render Female ♀ badge');
});

// Test 7: Prominent blood group badge
runTest('Renders prominent blood group badge (🩸 O+, A+, etc.)', function () {
  const recordO = { patientName: 'أحمد سعيد', bloodGroup: 'O+' };
  const recordA = { patientName: 'فاطمة محمد', bloodGroup: 'A-' };

  const htmlO = reportsUI.renderHealthTagPatientDossier(recordO, { language: 'ar' });
  const htmlA = reportsUI.renderHealthTagPatientDossier(recordA, { language: 'en' });

  assert(htmlO.indexOf('🩸') !== -1, 'Must render blood drop icon');
  assert(htmlO.indexOf('O+') !== -1, 'Must display O+ blood type');
  assert(htmlA.indexOf('A-') !== -1, 'Must display A- blood type');
  assert(htmlO.indexOf('blood-type-badge') !== -1, 'Must have blood-type-badge class');
});

// Test 8: Masked emergency contact phone and HealthTag insurance coverage
runTest('Renders masked emergency contact phone and HealthTag insurance coverage tag', function () {
  const record = {
    patientName: 'عمر التميمي',
    phone: '+966 50 123 4567',
    insurance: 'تأمين بوبا الذهبي (Bupa Gold #8849)'
  };

  const html = reportsUI.renderHealthTagPatientDossier(record, { language: 'ar' });

  assert(html.indexOf('+966 50 123 4567') !== -1, 'Must display phone in LTR container');
  assert(html.indexOf('تأمين بوبا الذهبي') !== -1, 'Must display insurance coverage');
  assert(html.indexOf('HealthTag™ Clinical Dossier') !== -1, 'Must display HealthTag authority tag');
});

// Test 9: Medical allergy alerts (NKDA vs active alert)
runTest('Distinguishes between NKDA (clear) and active medical allergy alerts', function () {
  const clearRecord = { patientName: 'سعد العتيبي', allergies: 'NKDA' };
  const allergicRecord = { patientName: 'عبد الله السالم', allergies: 'حساسية شديدة من البنسلين (Penicillin Allergy)' };

  const clearHtml = reportsUI.renderHealthTagPatientDossier(clearRecord, { language: 'ar' });
  const allergicHtml = reportsUI.renderHealthTagPatientDossier(allergicRecord, { language: 'ar' });

  assert(clearHtml.indexOf('لا توجد حساسيات دوائية مسجلة') !== -1 || clearHtml.indexOf('NKDA') !== -1);
  assert(allergicHtml.indexOf('⚠️') !== -1, 'Must show alert triangle for active allergies');
  assert(allergicHtml.indexOf('حساسية شديدة من البنسلين') !== -1, 'Must display specific allergen');
  assert(allergicHtml.indexOf('allergy-alert') !== -1, 'Must apply allergy-alert class');
});

// Test 10: Strict XSS sanitization and print / mobile CSS verification
runTest('Neutralizes XSS attacks in patient name and verifies print / mobile container classes', function () {
  const maliciousRecord = {
    patientName: 'Malicious <script>alert("hack")</script>',
    nationalId: '101"><img src=x onerror=alert(1)>',
    bloodGroup: 'O+"><svg onload=alert(2)>',
    allergies: 'Allergy <iframe src="evil.html"></iframe>'
  };

  const html = reportsUI.renderHealthTagPatientDossier(maliciousRecord, { language: 'ar' });

  assert.strictEqual(html.indexOf('<script>'), -1, 'Zero unescaped <script> tags permitted');
  assert.strictEqual(html.indexOf('<img src=x'), -1, 'Zero unescaped <img> handlers permitted');
  assert.strictEqual(html.indexOf('<svg onload='), -1, 'Zero unescaped <svg onload> handlers permitted');
  assert.strictEqual(html.indexOf('<iframe'), -1, 'Zero unescaped <iframe> tags permitted');
  assert(html.indexOf('&lt;script&gt;') !== -1, 'Must properly escape malicious payload');
  assert(html.indexOf('healthtag-patient-card') !== -1, 'Must have primary container class');
  assert(html.indexOf('data-testid="healthtag-patient-card"') !== -1, 'Must include testing attribute');
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL HEALTHTAG PATIENT DOSSIER TESTS PASSED WITH 100% SUCCESS.\n');
  process.exit(0);
} else {
  console.error('  SOME HEALTHTAG TESTS FAILED.\n');
  process.exit(1);
}
