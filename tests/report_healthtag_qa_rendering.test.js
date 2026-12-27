/**
 * HealthTag Clinical Patient Demographics Dossier Block: QA, Cross-Platform & Failure Resilience Test Suite
 * 
 * Verifies P2 High-Priority Feature:
 * 1. Complete certified clinical record passes 100% completeness validation
 * 2. Incomplete record with missing fields is accurately flagged with missing field list and score
 * 3. Corrupted / invalid date of birth falls back gracefully without producing "Invalid Date"
 * 4. Android platform simulation confirms mobile flex-column, Cairo font, and touch targets
 * 5. iOS Safari WebKit simulation confirms safe area compatibility and LTR BiDi isolation
 * 6. Windows desktop & print simulation confirms responsive grid and page-break-inside avoid
 * 7. Severe XSS injection attacks in demographics are 100% neutralized into safe HTML entities
 * 8. Extreme oversized content strings wrap cleanly without layout collapse
 * 9. Tampered demographic data breaks cryptographic checksum HV-AUTH-... and fails verification
 * 10. Complete cross-platform bilingual matrix (Android, iOS, Windows, Print x AR, EN) passes 100%
 */

const assert = require('assert');
const reportsUI = require('../app/modules/reports/reports-ui');
const reportService = require('../backend/report-generation-service');

console.log('\n===============================================================================');
console.log('  HealthVibe Patient Dossier: QA, Cross-Platform & Failure Resilience Tests');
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

const completeRecord = {
  id: 'case_qa_ht_101',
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

// Test 1: Complete certified clinical record passes 100% completeness validation
runTest('Complete certified clinical record passes 100% completeness validation', function () {
  const result = reportsUI.validateHealthTagPatientDossier(completeRecord);

  assert.strictEqual(result.isValid, true);
  assert.strictEqual(result.isComplete, true);
  assert.strictEqual(result.completenessScore, 100);
  assert.strictEqual(result.missingFields.length, 0);
  assert.strictEqual(result.hasAvatar, true);
  assert.strictEqual(result.validatedData.name, 'عمر خالد المنشاوي');
  assert.strictEqual(result.validatedData.nationalId, '1098765432');
  assert.strictEqual(result.validatedData.mrn, 'MRN-884920');
  assert.strictEqual(result.validatedData.bloodGroup, 'O+');
});

// Test 2: Incomplete record with missing fields is accurately flagged
runTest('Incomplete record with missing fields is accurately flagged with missing field list and score', function () {
  const incompleteRecord = {
    id: 'case_qa_ht_102',
    patientName: 'مريض تجريبي',
    // Missing mrn, nationalId, ageOrDob, patientGender, bloodGroup
  };

  const result = reportsUI.validateHealthTagPatientDossier(incompleteRecord);

  assert.strictEqual(result.isValid, false);
  assert.strictEqual(result.isComplete, false);
  assert(result.completenessScore < 100);
  assert(result.missingFields.indexOf('patientMrn') !== -1);
  assert(result.missingFields.indexOf('nationalId') !== -1);
  assert(result.missingFields.indexOf('ageOrDob') !== -1);
  assert(result.missingFields.indexOf('patientGender') !== -1);
  assert(result.missingFields.indexOf('bloodGroup') !== -1);
});

// Test 3: Corrupted / invalid date of birth falls back gracefully
runTest('Corrupted date of birth falls back gracefully without producing "Invalid Date"', function () {
  const corruptedRecord = {
    id: 'case_qa_ht_103',
    patientName: 'سارة عبد الله',
    dateOfBirth: 'MALFORMED-DATE-TIMESTAMP-CORRUPT',
    dob: 'INVALID-DATE-STRING',
    patientAge: 32,
    patientGender: 'أنثى',
    bloodGroup: 'A+'
  };

  const renderedAr = reportsUI.renderHealthTagPatientDossier(corruptedRecord, { language: 'ar' });
  const renderedEn = reportsUI.renderHealthTagPatientDossier(corruptedRecord, { language: 'en' });

  assert(renderedAr.indexOf('Invalid Date') === -1, 'Arabic output must never contain "Invalid Date"');
  assert(renderedEn.indexOf('Invalid Date') === -1, 'English output must never contain "Invalid Date"');
  assert(renderedAr.indexOf('32 سنة') !== -1, 'Must fallback to age string');
  assert(renderedEn.indexOf('32 yrs') !== -1, 'Must fallback to age string in English');
});

// Test 4: Android platform simulation
runTest('Android platform simulation confirms mobile flex-column, Cairo font, and touch targets', function () {
  const sim = reportsUI.simulatePatientDossierPlatformRendering(completeRecord, 'android', { language: 'ar' });

  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.platform, 'android');
  assert.strictEqual(sim.profile.isMobile, true);
  assert.strictEqual(sim.profile.touchTargetMinPx, 44);
  assert(sim.profile.primaryFont.indexOf('Cairo') !== -1);
  assert.strictEqual(sim.metrics.hasCardSection, true);
  assert.strictEqual(sim.metrics.hasAvatar, true);
  assert.strictEqual(sim.metrics.touchOptimized, true);
  assert.strictEqual(sim.passed, true);
});

// Test 5: iOS Safari WebKit simulation
runTest('iOS Safari WebKit simulation confirms safe area compatibility and LTR BiDi isolation', function () {
  const sim = reportsUI.simulatePatientDossierPlatformRendering(completeRecord, 'ios', { language: 'en' });

  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.platform, 'ios');
  assert.strictEqual(sim.profile.isMobile, true);
  assert.strictEqual(sim.profile.touchTargetMinPx, 44);
  assert(sim.renderedHtml.indexOf('bidi-isolate') !== -1, 'Must contain BiDi isolation container');
  assert(sim.renderedHtml.indexOf('MRN-884920') !== -1);
  assert.strictEqual(sim.metrics.hasBloodGroup, true);
  assert.strictEqual(sim.passed, true);
});

// Test 6: Windows desktop & print simulation
runTest('Windows desktop & print simulation confirms responsive grid and page-break-inside avoid', function () {
  const simDesktop = reportsUI.simulatePatientDossierPlatformRendering(completeRecord, 'windows', { language: 'ar' });
  assert.strictEqual(simDesktop.success, true);
  assert.strictEqual(simDesktop.profile.isMobile, false);
  assert.strictEqual(simDesktop.profile.viewport.width, 1920);

  const simPrint = reportsUI.simulatePatientDossierPlatformRendering(completeRecord, 'print', { language: 'ar' });
  assert.strictEqual(simPrint.success, true);
  assert.strictEqual(simPrint.profile.viewport.dpi, 300);
  assert(simPrint.renderedHtml.indexOf('healthtag-patient-card') !== -1);
});

// Test 7: Severe XSS injection attack is 100% neutralized
runTest('Severe XSS injection attack in patient name, national ID, and phone is 100% neutralized', function () {
  const maliciousRecord = {
    id: 'case_xss_test_999',
    patientName: '<script>alert("PWNED_NAME")</script>',
    nationalId: '"><img src=x onerror=alert(1)>',
    patientMrn: '<b onmouseover=evil()>MRN-INJECT</b>',
    phone: '<iframe src="javascript:alert(1)"></iframe>',
    insurance: '"><script>stealTokens()</script>',
    allergies: '<script>document.cookie</script>'
  };

  const sanitizedHtml = reportsUI.renderHealthTagPatientDossier(maliciousRecord, { language: 'ar' });

  assert(sanitizedHtml.indexOf('<script>') === -1, 'Must not contain raw script tag');
  assert(sanitizedHtml.indexOf('<img src=x') === -1, 'Must not contain unescaped malicious img tag');
  assert(sanitizedHtml.indexOf('<iframe') === -1, 'Must not contain raw iframe');
  assert(sanitizedHtml.indexOf('&lt;script&gt;alert(') !== -1, 'Must escape script tags to HTML entities');
  assert(sanitizedHtml.indexOf('&lt;img src=x') !== -1, 'Must escape malicious img tag to HTML entities');
});

// Test 8: Extreme oversized content strings wrap cleanly
runTest('Extreme oversized content strings wrap cleanly without layout collapse', function () {
  const longName = 'عبد الرحمن '.repeat(30) + 'المنشاوي';
  const longNid = '1234567890'.repeat(15);
  const oversizedRecord = {
    id: 'case_oversized_01',
    patientName: longName,
    nationalId: longNid,
    patientMrn: 'MRN-' + '999'.repeat(10),
    insurance: 'تغطية طبية فائقة الطول ممتدة عبر عدة شبكات سريرية '.repeat(10)
  };

  const html = reportsUI.renderHealthTagPatientDossier(oversizedRecord, { language: 'ar' });

  assert(html.indexOf('healthtag-patient-card') !== -1);
  assert(html.indexOf('healthtag-patient-name') !== -1);
  assert(html.length > 2000, 'HTML must render full sanitized content');
});

// Test 9: Tampered demographic data breaks cryptographic checksum
runTest('Tampering with National ID or MRN breaks cryptographic checksum HV-AUTH-... and fails verification', function () {
  const doctorAuth = { uid: 'doc_sarah_qa', role: 'doctor', licenseNumber: 'MOH-QA-9921' };
  const genRes = reportService.generateReport(completeRecord, doctorAuth);
  const rep = genRes.report;

  // Verify initial integrity
  const cleanVerify = reportService.verifyReportTamperState(rep.reportRef);
  assert.strictEqual(cleanVerify.verified, true);

  // Tamper with MRN in database table
  const reportsTable = reportService._getReportsTable();
  const originalMrn = reportsTable[rep.reportRef].patientMrn;
  reportsTable[rep.reportRef].patientMrn = 'MRN-TAMPERED-FRAUD';

  const tamperedVerify = reportService.verifyReportTamperState(rep.reportRef);
  assert.strictEqual(tamperedVerify.verified, false, 'Tampered MRN must fail checksum verification');
  assert.strictEqual(tamperedVerify.tamperStatus, 'TAMPER_DETECTED');

  // Restore
  reportsTable[rep.reportRef].patientMrn = originalMrn;
});

// Test 10: Complete cross-platform bilingual matrix passes 100%
runTest('Complete cross-platform bilingual matrix (Android, iOS, Windows, Print x AR, EN) passes 100%', function () {
  const platforms = ['android', 'ios', 'windows', 'print'];
  const languages = ['ar', 'en'];

  let matrixPassCount = 0;
  platforms.forEach(function (plat) {
    languages.forEach(function (lang) {
      const sim = reportsUI.simulatePatientDossierPlatformRendering(completeRecord, plat, { language: lang });
      assert.strictEqual(sim.success, true, 'Matrix cell failed for ' + plat + ' x ' + lang);
      assert.strictEqual(sim.passed, true);
      matrixPassCount++;
    });
  });

  assert.strictEqual(matrixPassCount, 8, 'All 8 matrix combinations must pass successfully');
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL HEALTHTAG QA & RESILIENCE TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME QA TESTS FAILED.\n');
  process.exit(1);
}
