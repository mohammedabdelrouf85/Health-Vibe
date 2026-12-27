/**
 * Docus AI Reviewing Medical Doctor & Authentication Dossier Block Test Suite
 * 
 * Verifies P1 MVP Feature:
 * 1. Renders reviewing physician card container .docus-doctor-card with accessible semantics
 * 2. Displays attending doctor's full name, clinical specialty, and affiliated medical facility
 * 3. Syndicate / medical license number is isolated within <bdi class="bidi-isolate" dir="ltr">
 * 4. Renders official Docus AI "Verified Attending Physician" checkmark badge
 * 5. Displays exact clinical approval timestamp with localized formatting
 * 6. Generates official SVG clinical digital stamp with Caduceus emblem and license
 * 7. Renders custom doctor photo or deterministic vector monogram with initials
 * 8. Validation engine (validateDocusDoctorReviewerBlock) checks all mandatory credentials
 * 9. Cross-platform simulation confirms responsiveness on Android, iOS, Windows, and Print
 * 10. Stylesheet and i18n verification: confirms .docus-doctor-card rules and dictionary parity
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const reportsUI = require('../app/modules/reports/reports-ui');
const i18n = require('../app/i18n');

console.log('\n===============================================================================');
console.log('  HealthVibe Reviewing Medical Doctor & Authentication Dossier Block Tests');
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

const certifiedDoctorRecord = {
  id: 'case_docus_doc_01',
  reportRef: 'HV-REP-889922',
  doctor: {
    uid: 'doc_sarah_01',
    name: 'د. سارة المنصور',
    specialty: 'استشاري أول أمراض الصدر والجهاز التنفسي السريري',
    clinic: 'مركز هيلث فايب الطبي التخصصي',
    licenseNumber: 'MOH-DOC-99214',
    isVerified: true,
    avatarUrl: 'https://cdn.healthvibes.ai/doctors/sarah.jpg'
  },
  approvedAt: '2026-10-27T01:57:22.000Z'
};

// Test 1: Container and directionality
runTest('Renders reviewing physician card container .docus-doctor-card with accessible semantics', function () {
  const htmlAr = reportsUI.renderDocusDoctorReviewerBlock(certifiedDoctorRecord, { language: 'ar' });
  assert(htmlAr.indexOf('class="docus-doctor-card doctor-ar"') !== -1, 'Must contain .docus-doctor-card.doctor-ar');
  assert(htmlAr.indexOf('dir="rtl"') !== -1, 'Arabic must have dir="rtl"');
  assert(htmlAr.indexOf('role="region"') !== -1, 'Must have accessible role="region"');

  const htmlEn = reportsUI.renderDocusDoctorReviewerBlock(certifiedDoctorRecord, { language: 'en' });
  assert(htmlEn.indexOf('class="docus-doctor-card doctor-en"') !== -1, 'Must contain .docus-doctor-card.doctor-en');
  assert(htmlEn.indexOf('dir="ltr"') !== -1, 'English must have dir="ltr"');
});

// Test 2: Doctor name, specialty, and clinic
runTest("Displays attending doctor's full name, clinical specialty, and affiliated medical facility", function () {
  const html = reportsUI.renderDocusDoctorReviewerBlock(certifiedDoctorRecord, { language: 'ar' });
  assert(html.indexOf('د. سارة المنصور') !== -1, 'Must display doctor name');
  assert(html.indexOf('استشاري أول أمراض الصدر') !== -1, 'Must display clinical specialty');
  assert(html.indexOf('مركز هيلث فايب الطبي التخصصي') !== -1, 'Must display medical center');
  assert(html.indexOf('data-doctor-name') !== -1, 'Must have data-doctor-name attribute');
  assert(html.indexOf('data-doctor-specialty') !== -1, 'Must have data-doctor-specialty attribute');
});

// Test 3: Medical syndicate / license number BiDi isolation
runTest('Syndicate / medical license number is isolated within <bdi class="bidi-isolate" dir="ltr">', function () {
  const html = reportsUI.renderDocusDoctorReviewerBlock(certifiedDoctorRecord, { language: 'ar' });
  assert(html.indexOf('MOH-DOC-99214') !== -1, 'Must display license number');
  assert(html.indexOf('<bdi class="bidi-isolate" data-doctor-license dir="ltr"') !== -1, 'Must wrap license in LTR bidi container');
  assert(html.indexOf('font-family: \'JetBrains Mono\', Consolas, monospace') !== -1, 'Must use monospace font');
});

// Test 4: Official Docus AI verified doctor checkmark badge
runTest('Renders official HealthVibe "Verified Attending Physician" checkmark badge', function () {
  const htmlAr = reportsUI.renderDocusDoctorReviewerBlock(certifiedDoctorRecord, { language: 'ar' });
  assert(htmlAr.indexOf('class="docus-verified-badge"') !== -1, 'Must contain .docus-verified-badge');
  assert(htmlAr.indexOf('data-doctor-verified="true"') !== -1, 'Must have data-doctor-verified="true"');
  assert(htmlAr.indexOf('طبيب سريري معتمد وموثق') !== -1, 'Must contain Arabic badge text');

  const htmlEn = reportsUI.renderDocusDoctorReviewerBlock(certifiedDoctorRecord, { language: 'en' });
  assert(htmlEn.indexOf('Verified Attending Physician') !== -1, 'Must contain English badge text');
});

// Test 5: Exact clinical approval timestamp
runTest('Displays exact clinical approval timestamp with localized formatting', function () {
  const html = reportsUI.renderDocusDoctorReviewerBlock(certifiedDoctorRecord, { language: 'ar' });
  assert(html.indexOf('data-approval-time') !== -1, 'Must contain data-approval-time');
  assert(html.indexOf('<bdi class="bidi-isolate" data-approval-time dir="ltr"') !== -1, 'Timestamp must be BiDi isolated');
  assert(html.indexOf('2026') !== -1, 'Must contain approval year');
});

// Test 6: Official SVG digital medical stamp
runTest('Generates official SVG clinical digital stamp with Caduceus emblem and license', function () {
  const stampSvg = reportsUI.generateDocusDoctorStampSvg('د. سارة المنصور', 'MOH-DOC-99214', '2026-10-27', false);
  assert(stampSvg.indexOf('class="docus-doctor-stamp-svg"') !== -1, 'Must contain svg stamp class');
  assert(stampSvg.indexOf('HEALTHVIBE • CLINICAL') !== -1, 'Must contain certification heading');
  assert(stampSvg.indexOf('LIC: MOH-DOC-99214') !== -1, 'Must contain license in stamp');
  assert(stampSvg.indexOf('viewBox="0 0 140 140"') !== -1, 'Must have scalable 140x140 viewBox');
});

// Test 7: Custom photo avatar or deterministic vector monogram
runTest('Renders custom doctor photo or deterministic vector monogram with initials', function () {
  // With custom photo
  const htmlWithPhoto = reportsUI.renderDocusDoctorReviewerBlock(certifiedDoctorRecord, { language: 'ar' });
  assert(htmlWithPhoto.indexOf('class="docus-doctor-avatar-img"') !== -1, 'Must contain avatar image');
  assert(htmlWithPhoto.indexOf('https://cdn.healthvibes.ai/doctors/sarah.jpg') !== -1, 'Must include custom photo URL');
  assert(htmlWithPhoto.indexOf('class="docus-verified-tick"') !== -1, 'Must have green verified checkmark tick');

  // Without photo (monogram fallback)
  const noPhotoRecord = {
    doctor: {
      name: 'Dr. John Watson',
      licenseNumber: 'UK-GMC-5512',
      specialty: 'Internal Medicine'
    }
  };
  const htmlMonogram = reportsUI.renderDocusDoctorReviewerBlock(noPhotoRecord, { language: 'en' });
  assert(htmlMonogram.indexOf('class="docus-doctor-monogram"') !== -1, 'Must contain monogram container');
  assert(htmlMonogram.indexOf('J.W') !== -1, 'Must extract doctor initials J.W');
});

// Test 8: Clinical validation engine
runTest('Validation engine (validateDocusDoctorReviewerBlock) checks all mandatory credentials', function () {
  // Complete valid
  const validRes = reportsUI.validateDocusDoctorReviewerBlock(certifiedDoctorRecord);
  assert.strictEqual(validRes.isValid, true);
  assert.strictEqual(validRes.isComplete, true);
  assert.strictEqual(validRes.completenessScore, 100);
  assert.strictEqual(validRes.missingFields.length, 0);

  // Incomplete missing license and specialty
  const incompleteRecord = {
    doctor: {
      name: 'طبيب مؤقت'
      // missing licenseNumber, specialty, approvedAt
    }
  };
  const invalidRes = reportsUI.validateDocusDoctorReviewerBlock(incompleteRecord);
  assert.strictEqual(invalidRes.isValid, false);
  assert(invalidRes.completenessScore < 100);
  assert(invalidRes.missingFields.indexOf('doctorLicense') !== -1);
  assert(invalidRes.missingFields.indexOf('doctorSpecialty') !== -1);
});

// Test 9: Cross-platform simulation
runTest('Cross-platform simulation confirms responsiveness on Android, iOS, Windows, and Print', function () {
  const platforms = ['android', 'ios', 'windows', 'print'];
  platforms.forEach(function (plat) {
    const sim = reportsUI.simulateDocusDoctorPlatformRendering(certifiedDoctorRecord, plat, { language: 'ar' });
    assert.strictEqual(sim.success, true, 'Platform simulation failed for: ' + plat);
    assert.strictEqual(sim.metrics.hasCardSection, true);
    assert.strictEqual(sim.metrics.hasDoctorName, true);
    assert.strictEqual(sim.metrics.hasLicense, true);
    assert.strictEqual(sim.metrics.hasVerifiedBadge, true);
    assert.strictEqual(sim.metrics.hasApprovalTime, true);
    assert.strictEqual(sim.metrics.hasStamp, true);
    assert.strictEqual(sim.passed, true);
  });
});

// Test 10: Stylesheet and i18n verification
runTest('Stylesheet and i18n verification: confirms .docus-doctor-card rules and dictionary parity', function () {
  const cssPath = path.join(__dirname, '..', 'app', 'styles.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert(css.indexOf('.docus-doctor-card') !== -1, 'styles.css must contain .docus-doctor-card');
  assert(css.indexOf('.docus-doctor-card.doctor-ar') !== -1, 'styles.css must contain .doctor-ar');
  assert(css.indexOf('.docus-doctor-card.doctor-en') !== -1, 'styles.css must contain .doctor-en');
  assert(css.indexOf('@media print') !== -1, 'styles.css must contain @media print');
  assert(css.indexOf('page-break-inside: avoid') !== -1, 'Must include page-break-inside: avoid');

  // Verify i18n catalog parity
  const arReport = i18n.translations.ar.report;
  const enReport = i18n.translations.en.report;

  const doctorKeys = [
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

  doctorKeys.forEach(function (k) {
    assert(arReport[k], 'Missing Arabic translation key: ' + k);
    assert(enReport[k], 'Missing English translation key: ' + k);
  });
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL DOCUS AI REVIEWING DOCTOR TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME TESTS FAILED.\n');
  process.exit(1);
}
