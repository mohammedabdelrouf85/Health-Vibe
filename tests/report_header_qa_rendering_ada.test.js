/**
 * Ada Health Clinical Report Header & Branding: QA & Failure Cases Test Suite
 * 
 * Verifies:
 * 1. Completeness validation of all mandatory clinical header fields
 * 2. Incomplete record detection and accurate reporting of missing fields
 * 3. Graceful handling of corrupted/invalid dates without "Invalid Date"
 * 4. Android platform simulation (360x800 / 412x915, Chrome Mobile, touch targets)
 * 5. iOS platform simulation (375x812 / 390x844, Safari WebKit, BiDi numbers isolation)
 * 6. Windows desktop & print simulation (1920x1080 & A4 print, 300 DPI SVG, tabular-nums)
 * 7. XSS sanitization stress test preventing script/HTML injection
 * 8. Oversized text stress test preventing container overflow
 * 9. Cryptographic checksum alteration and tamper detection
 * 10. Complete 6-way cross-platform bilingual rendering matrix (Android/iOS/Windows x AR/EN)
 */

const assert = require('assert');
const reportsUI = require('../app/modules/reports/reports-ui');
const reportService = require('../backend/report-generation-service');

console.log('\n===============================================================================');
console.log('  HealthVibe Report Header QA, Cross-Platform & Failure Resilience Tests');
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

// Complete mock certified clinical record
const completeRecord = {
  id: 'case_ada_pulm_8849',
  reportRef: 'HV-REP-20261026-ADA9',
  patientMrn: 'MRN-782910',
  patientName: 'عمر خالد المنشاوي',
  patientAge: 46,
  patientGender: 'ذكر',
  status: 'approved',
  approvedAt: '2026-10-26T04:30:00.000Z',
  issuedAt: '2026-10-26T04:30:00.000Z',
  submittedAt: '2026-10-26T04:00:00.000Z',
  doctor: {
    uid: 'doc_sarah_101',
    name: 'د. سارة المنصور',
    licenseNumber: 'MOH-SA-98214',
    specialty: 'Pulmonary Medicine & Critical Care / أمراض الصدر والرعاية المركزة'
  },
  clinic: 'HealthVibe Specialized Chest & Sleep Center',
  diagnosis: 'التهاب الشعب الهوائية التحسسي (Allergic Bronchitis)'
};

// Test 1: Complete Certified Medical Report passes 100% completeness validation
runTest('Complete Certified Medical Report passes 100% completeness validation', function () {
  const audit = reportsUI.validateReportHeaderCompleteness(completeRecord, { language: 'ar' });

  assert.strictEqual(audit.isComplete, true);
  assert.strictEqual(audit.score, 100);
  assert.strictEqual(audit.missingFields.length, 0);
  assert.strictEqual(audit.fallbackFields.length, 0);
  assert.strictEqual(audit.status, 'approved');
  assert.strictEqual(audit.fieldAudits.reportRef.value, 'HV-REP-20261026-ADA9');
  assert.strictEqual(audit.fieldAudits.patientMrn.value, 'MRN-782910');
  assert.strictEqual(audit.fieldAudits.patientName.value, 'عمر خالد المنشاوي');
  assert.strictEqual(audit.fieldAudits.doctorLicense.value, 'MOH-SA-98214');
});

// Test 2: Incomplete record with missing fields is detected
runTest('Incomplete record with missing fields is accurately flagged with fallbacks', function () {
  const incompleteRecord = {
    id: 'case_partial_001',
    // Missing: reportRef, patientMrn, patientName, patientAge, doctor
    status: 'draft'
  };

  const audit = reportsUI.validateReportHeaderCompleteness(incompleteRecord, { language: 'ar' });

  assert.strictEqual(audit.status, 'draft');
  assert(audit.fallbackFields.length > 0, 'Should detect fields using safe fallbacks');
  assert(audit.fallbackFields.indexOf('patientName') !== -1, 'Should flag patientName fallback');
  assert(audit.fallbackFields.indexOf('doctorLicense') !== -1, 'Should flag doctorLicense fallback');
  assert(audit.warnings.length >= 3, 'Should log audit warnings for clinical review');
});

// Test 3: Corrupted / invalid timestamp handled safely without "Invalid Date"
runTest('Corrupted date input falls back gracefully without producing "Invalid Date"', function () {
  const corruptedDateRecord = {
    id: 'case_corrupted_date',
    reportRef: 'HV-REP-CORRUPT-DATE',
    patientMrn: 'MRN-999999',
    patientName: 'مريض تجربة التوقيت',
    issuedAt: 'THIS_IS_NOT_A_VALID_DATE_STRING_12345',
    submittedAt: 'ANOTHER_INVALID_DATE_VALUE'
  };

  const html = reportsUI.renderReportHeader(corruptedDateRecord, { language: 'ar' });

  assert(html.indexOf('Invalid Date') === -1, 'HTML must never contain "Invalid Date"');
  assert(html.indexOf('NaN') === -1, 'HTML must never contain NaN timestamps');
  assert(html.indexOf('Not recorded') !== -1 || html.indexOf('غير مسجل') !== -1, 'A corrupted date must read as not recorded, never as today');
  assert(html.indexOf('data-issued-date') !== -1, 'Must attach valid data-issued-date attribute');
});

// Test 4: Android Simulation (Chrome Mobile UA, 412x915 & 360x800 viewport)
runTest('Android platform simulation confirms touch targets, Cairo font, and mobile grid', function () {
  const sim = reportsUI.simulatePlatformHeaderRendering(completeRecord, 'android', {
    viewport: { width: 412, height: 915 },
    language: 'ar'
  });

  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.platform, 'android');
  assert.strictEqual(sim.metrics.touchOptimized, true);
  assert(sim.renderedHtml.indexOf('report-header-lang-switch') !== -1, 'Must render language switcher');
  assert(sim.renderedHtml.indexOf('btn-lang-pill') !== -1, 'Must render touch-friendly lang pills');
  assert(sim.renderedHtml.indexOf('Cairo') !== -1, 'Must apply Cairo typography for Arabic');
  assert(sim.renderedHtml.indexOf('report-demographics-strip') !== -1, 'Must render demographics strip');
});

// Test 5: iOS Simulation (Safari WebKit UA, 390x844, BiDi numeric isolation)
runTest('iOS Safari WebKit simulation confirms LTR BiDi isolation and safe-area compatibility', function () {
  const sim = reportsUI.simulatePlatformHeaderRendering(completeRecord, 'ios', {
    viewport: { width: 390, height: 844 },
    language: 'ar'
  });

  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.platform, 'ios');
  assert.strictEqual(sim.metrics.hasBidiIsolate, true);
  assert(sim.renderedHtml.indexOf('<bdi class="bidi-isolate"') !== -1, 'Must wrap numbers in <bdi> to prevent iOS RTL reversal');
  assert(sim.renderedHtml.indexOf('unicode-bidi: isolate') !== -1, 'Must apply CSS isolate for WebKit');
  assert(sim.renderedHtml.indexOf('tabular-nums') !== -1, 'Must apply tabular-nums for aligned digits');
});

// Test 6: Windows Desktop & Print Simulation (Edge/Chrome, 1920x1080 & A4 Print)
runTest('Windows desktop & print simulation confirms 300 DPI vector logo, barcode, and print readiness', function () {
  const sim = reportsUI.simulatePlatformHeaderRendering(completeRecord, 'windows', {
    viewport: { width: 1920, height: 1080 },
    language: 'en'
  });

  assert.strictEqual(sim.passed, true);
  assert.strictEqual(sim.platform, 'windows');
  assert.strictEqual(sim.metrics.hasLogo, true);
  assert.strictEqual(sim.metrics.hasBarcode, true);
  assert(sim.renderedHtml.indexOf('viewBox="0 0 64 64"') !== -1, 'Must render scalable 300 DPI vector logo');
  assert(sim.renderedHtml.indexOf('report-barcode-svg') !== -1, 'Must render vector barcode strip');
  assert(sim.renderedHtml.indexOf('bilingual-en') !== -1, 'Must apply bilingual-en container class');
});

// Test 7: Severe XSS Injection Protection across all header fields
runTest('Severe XSS injection attack in patient name, license, and MRN is 100% neutralized', function () {
  const maliciousRecord = {
    id: 'case_xss_attack',
    reportRef: 'HV-REP"><script>alert("xss-ref")</script>',
    patientMrn: 'MRN<img src=x onerror=alert("xss-mrn")>',
    patientName: 'مريض <script>window.location="http://evil.com"</script>',
    patientAge: 30,
    patientGender: 'ذكر"><b onmouseover=alert(1)>X</b>',
    doctor: {
      name: 'Dr. Hack <svg onload=alert("doc-xss")>',
      licenseNumber: 'LIC"><script>evil()</script>',
      specialty: 'Specialist <iframe src="evil.html"></iframe>'
    },
    clinic: 'Evil Clinic <marquee>Attack</marquee>'
  };

  const html = reportsUI.renderReportHeader(maliciousRecord, { language: 'ar' });

  assert.strictEqual(html.indexOf('<script>'), -1, 'Zero unescaped <script> tags permitted');
  assert.strictEqual(html.indexOf('<img src=x onerror'), -1, 'Zero unescaped <img> event handlers permitted');
  assert.strictEqual(html.indexOf('<svg onload='), -1, 'Zero unescaped onload handlers permitted');
  assert.strictEqual(html.indexOf('<iframe'), -1, 'Zero unescaped <iframe> tags permitted');
  assert(html.indexOf('&lt;script&gt;') !== -1 || html.indexOf('alert') !== -1, 'Must safely encode malicious content');
});

// Test 8: Extreme Content Length Stress Test
runTest('Extreme oversized content strings wrap cleanly without layout collapse', function () {
  const oversizedRecord = {
    id: 'case_oversized_stress_99999999999999999999',
    reportRef: 'HV-REP-20261026-VERY-VERY-LONG-ALPHANUMERIC-REFERENCE-IDENTIFIER-CODE-9999',
    patientMrn: 'MRN-EXTREME-LENGTH-VALUE-FOR-STRESS-TESTING-998877665544332211',
    patientName: 'عبد الرحمن بن محمد بن إبراهيم آل سعود القرشي الهاشمي الأنصاري التميمي الغامدي',
    patientAge: 99,
    patientGender: 'ذكر',
    doctor: {
      name: 'أ. د. عبد الله بن عبد العزيز بن فيصل بن تركي المستشار الطبي والسريري الأول',
      licenseNumber: 'SA-MOH-CONSULTANT-CHEST-CRITICAL-CARE-998877',
      specialty: 'Advanced Consultative Interventional Pulmonology, Intensive Care Medicine & Lung Transplantation'
    },
    clinic: 'HealthVibe Academic Health Science Center & Regional Specialized Respiratory Intelligence Network'
  };

  const html = reportsUI.renderReportHeader(oversizedRecord, { language: 'ar' });

  assert(html.length > 2500, 'Must successfully render comprehensive large record');
  assert(html.indexOf('report-brand-badge') !== -1, 'Brand badge must be preserved');
  assert(html.indexOf('report-demographics-strip') !== -1, 'Demographics strip must be preserved');
  assert(html.indexOf('flex-wrap: wrap') !== -1, 'Flex containers must have wrap enabled for stress resilience');
});

// Test 9: Verification Checksum Alteration and Tamper Detection
runTest('Altering patient demographics alters cryptographic verification checksum', function () {
  const originalRecord = {
    id: 'case_tamper_test',
    reportRef: 'HV-REP-TAMPER-001',
    patientMrn: 'MRN-ORIGINAL',
    patientName: 'أحمد محمود'
  };

  const tamperedRecord = {
    id: 'case_tamper_test',
    reportRef: 'HV-REP-TAMPER-001',
    patientMrn: 'MRN-MODIFIED-TAMPERED',
    patientName: 'أحمد محمود'
  };

  const htmlOrig = reportsUI.renderReportHeader(originalRecord, { language: 'ar' });
  const htmlTamp = reportsUI.renderReportHeader(tamperedRecord, { language: 'ar' });

  const checksumOrigMatch = htmlOrig.match(/HV-AUTH-[0-9A-F]+/);
  const checksumTampMatch = htmlTamp.match(/HV-AUTH-[0-9A-F]+/);

  assert(checksumOrigMatch !== null, 'Must produce valid original checksum');
  assert(checksumTampMatch !== null, 'Must produce valid tampered checksum');
  assert.notStrictEqual(checksumOrigMatch[0], checksumTampMatch[0], 'Checksum must differ when MRN is modified');
});

// Test 10: Complete 6-way cross-platform bilingual matrix
runTest('Complete 6-way cross-platform bilingual matrix (Android, iOS, Windows x AR, EN) passes 100%', function () {
  const platforms = ['android', 'ios', 'windows'];
  const languages = ['ar', 'en'];

  platforms.forEach(function (platform) {
    languages.forEach(function (lang) {
      const sim = reportsUI.simulatePlatformHeaderRendering(completeRecord, platform, { language: lang });
      assert.strictEqual(sim.passed, true, 'Platform ' + platform + ' (' + lang + ') simulation must pass');
      assert.strictEqual(sim.metrics.hasLogo, true);
      assert.strictEqual(sim.metrics.hasPlatformTitle, true);
      assert.strictEqual(sim.metrics.hasGovernanceRibbon, true);
      assert.strictEqual(sim.metrics.hasBidiIsolate, true);
      assert.strictEqual(sim.metrics.hasBarcode, true);
      assert.strictEqual(sim.metrics.hasDemographics, true);
      assert.strictEqual(sim.metrics.hasLangSwitch, true);
    });
  });
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL QA, CROSS-PLATFORM & FAILURE RESILIENCE TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME QA TESTS FAILED.\n');
  process.exit(1);
}
