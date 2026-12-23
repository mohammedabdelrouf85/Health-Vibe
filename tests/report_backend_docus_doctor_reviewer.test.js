/**
 * Docus AI Reviewing Medical Doctor Dossier Backend Generation & Dual-Table Security Test Suite
 * 
 * Verifies P1 MVP Feature:
 * 1. generateReport embeds complete Docus AI reviewing doctor dossier metadata
 * 2. Server-side SVG clinical digital stamp (doctorStampSvg) is generated on backend
 * 3. Custom doctor photo avatar URL is preserved or monogram with verified status
 * 4. Standalone HTML report documentHtml embeds .docus-doctor-card markup
 * 5. Primary table persistence: reports table stores and indexes report with doctor dossier
 * 6. Dual-table atomic linking: patient_history table stores milestone with reviewingDoctor
 * 7. Non-repudiation cryptographic checksum binds doctor license, detecting credential tampering
 * 8. Anti-spoofing authorization: rejects unauthenticated or unauthorized non-clinical actors
 * 9. Cross-patient boundary defense: protects doctor credentials and patient records
 * 10. getPatientHistoryReports returns full timeline with reviewing doctor credentials
 */

const assert = require('assert');
const reportService = require('../backend/report-generation-service');

console.log('\n===============================================================================');
console.log('  HealthVibe Reviewing Doctor Backend Generation & Dual-Table Security Tests');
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

// Reset stores before tests
reportService.resetStores();

const doctorAuth = {
  uid: 'doc_sarah_docus',
  name: 'د. سارة المنصور',
  licenseNumber: 'MOH-DOC-99214',
  specialty: 'استشاري أول أمراض الصدر والجهاز التنفسي السريري',
  role: 'doctor',
  isDoctor: true,
  avatarUrl: 'https://cdn.healthvibes.ai/doctors/sarah.jpg'
};

const caseData = {
  id: 'case_docus_be_101',
  patientId: 'patient_docus_88',
  patientName: 'عمر خالد المنشاوي',
  patientMrn: 'MRN-884920',
  nationalId: '1098765432',
  patientAge: 46,
  patientGender: 'ذكر',
  bloodGroup: 'O+',
  clinicalDiagnosis: 'Acute Bronchial Spasm with Controlled SpO2',
  medications: 'Salbutamol 100mcg Inhaler 2 puffs PRN',
  approvedAt: '2026-10-30T10:30:00.000Z'
};

let generatedResult = null;

// Test 1: generateReport embeds complete Docus AI reviewing doctor dossier metadata
runTest('generateReport embeds complete HealthVibe reviewing doctor dossier metadata', function () {
  generatedResult = reportService.generateReport(caseData, doctorAuth);
  const rep = generatedResult.report;

  assert(rep, 'Report object must be generated');
  assert(rep.doctor, 'Report must contain doctor object');
  assert.strictEqual(rep.doctor.uid, 'doc_sarah_docus');
  assert.strictEqual(rep.doctor.name, 'د. سارة المنصور');
  assert.strictEqual(rep.doctor.licenseNumber, 'MOH-DOC-99214');
  assert.strictEqual(rep.doctor.specialty, 'استشاري أول أمراض الصدر والجهاز التنفسي السريري');
  assert.strictEqual(rep.doctor.isVerified, true);
  assert(rep.doctor.approvedAt, 'Must have doctor approvedAt timestamp');
  assert(rep.doctor.signatureToken && rep.doctor.signatureToken.indexOf('DOCUS-SIG-') === 0, 'Must have DOCUS-SIG token');
  assert(rep.docusReviewerDossier, 'Must have docusReviewerDossier object');
  assert.strictEqual(rep.docusReviewerDossier.doctorName, 'د. سارة المنصور');
  assert.strictEqual(rep.docusReviewerDossier.licenseNumber, 'MOH-DOC-99214');
});

// Test 2: Server-side SVG clinical digital stamp is generated on backend
runTest('Server-side SVG clinical digital stamp (doctorStampSvg) is generated on backend', function () {
  const rep = generatedResult.report;
  assert(rep.doctorStampSvg, 'Report must contain doctorStampSvg');
  assert(rep.doctorStampSvg.indexOf('<svg class="docus-doctor-stamp-svg"') !== -1, 'Must contain SVG stamp element');
  assert(rep.doctorStampSvg.indexOf('HEALTHVIBE • CLINICAL') !== -1, 'Must contain DOCUS AI CERTIFIED badge');
  assert(rep.doctorStampSvg.indexOf('MOH-DOC-99214') !== -1, 'Must embed doctor license in stamp');
});

// Test 3: Custom doctor photo avatar URL is preserved
runTest('Custom doctor photo avatar URL is preserved or monogram with verified status', function () {
  const rep = generatedResult.report;
  assert.strictEqual(rep.doctor.avatarUrl, 'https://cdn.healthvibes.ai/doctors/sarah.jpg');
});

// Test 4: Standalone HTML report documentHtml embeds .docus-doctor-card markup
runTest('Standalone HTML report documentHtml embeds .docus-doctor-card markup', function () {
  const html = generatedResult.report.documentHtml;
  assert(html, 'documentHtml must be generated');
  assert(html.indexOf('class="docus-doctor-card"') !== -1, 'HTML must embed .docus-doctor-card');
  assert(html.indexOf('د. سارة المنصور') !== -1, 'HTML must embed doctor name');
  assert(html.indexOf('MOH-DOC-99214') !== -1, 'HTML must embed doctor license');
  assert(html.indexOf('docus-verified-badge') !== -1, 'HTML must embed verified badge');
  assert(html.indexOf('docus-doctor-stamp-svg') !== -1, 'HTML must embed SVG stamp');
});

// Test 5: Primary table persistence: reports table stores and indexes report
runTest('Primary table persistence: reports table stores and indexes report with doctor dossier', function () {
  const reportsTable = reportService._getReportsTable();
  const rep = generatedResult.report;

  assert(reportsTable[rep.id], 'Report must be indexed by id in reports table');
  assert(reportsTable[rep.reportRef], 'Report must be indexed by unique reportRef in reports table');
  assert.strictEqual(reportsTable[rep.reportRef].doctor.licenseNumber, 'MOH-DOC-99214');
  assert.strictEqual(reportsTable[rep.reportRef].docusReviewerDossier.isVerified, true);
});

// Test 6: Dual-table atomic linking: patient_history table stores milestone with reviewingDoctor
runTest('Dual-table atomic linking: patient_history table stores milestone with reviewingDoctor', function () {
  const historyTable = reportService._getPatientHistoryTable();
  const patientHistory = historyTable['patient_docus_88'];

  assert(Array.isArray(patientHistory) && patientHistory.length > 0, 'patient_history must contain entries');
  const entry = patientHistory[0];

  assert.strictEqual(entry.linkedReportId, generatedResult.report.id);
  assert.strictEqual(entry.reportRef, generatedResult.report.reportRef);
  assert(entry.reviewingDoctor, 'History entry must contain reviewingDoctor');
  assert.strictEqual(entry.reviewingDoctor.name, 'د. سارة المنصور');
  assert.strictEqual(entry.reviewingDoctor.licenseNumber, 'MOH-DOC-99214');
  assert.strictEqual(entry.verifiedDoctor, true);
  assert(entry.doctorSummary && entry.doctorSummary.indexOf('MOH-DOC-99214') !== -1, 'Must contain formatted doctorSummary');
});

// Test 7: Non-repudiation cryptographic checksum binds doctor license
runTest('Non-repudiation cryptographic checksum binds doctor license, detecting credential tampering', function () {
  const rep = generatedResult.report;

  // Clean state verification
  const cleanVerify = reportService.verifyReportTamperState(rep.reportRef);
  assert.strictEqual(cleanVerify.verified, true, 'Clean report must pass checksum verification');

  // Tamper with doctor license in database
  const reportsTable = reportService._getReportsTable();
  const originalLic = reportsTable[rep.reportRef].doctor.licenseNumber;
  reportsTable[rep.reportRef].doctor.licenseNumber = 'MOH-FORGED-LICENSE-999';

  const tamperedVerify = reportService.verifyReportTamperState(rep.reportRef);
  assert.strictEqual(tamperedVerify.verified, false, 'Tampered doctor license must fail checksum verification');
  assert.strictEqual(tamperedVerify.tamperStatus, 'TAMPER_DETECTED');

  // Restore
  reportsTable[rep.reportRef].doctor.licenseNumber = originalLic;
});

// Test 8: Anti-spoofing authorization check
runTest('Anti-spoofing authorization: rejects unauthenticated or unauthorized non-clinical actors', function () {
  // Unauthenticated
  assert.throws(function () {
    reportService.generateReport(caseData, null);
  }, /AUTHENTICATION_REQUIRED/);

  // Unauthorized non-clinical actor (e.g. standard patient trying to forge report)
  const patientAuth = { uid: 'unauthorized_patient', role: 'patient' };
  assert.throws(function () {
    reportService.generateReport(caseData, patientAuth);
  }, /PERMISSION_DENIED/);
});

// Test 9: Cross-patient boundary defense
runTest('Cross-patient boundary defense: protects doctor credentials and patient records', function () {
  const otherPatientAuth = { uid: 'stranger_patient_99', role: 'patient' };
  let thrown = null;
  try {
    reportService.openReport(generatedResult.report.reportRef, otherPatientAuth);
  } catch (err) {
    thrown = err;
  }
  assert(thrown, 'Must throw error on cross-patient access');
  assert.strictEqual(thrown.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  assert.strictEqual(thrown.statusCode, 403);
});

// Test 10: getPatientHistoryReports returns full timeline with reviewing doctor credentials
runTest('getPatientHistoryReports returns full timeline with reviewing doctor credentials', function () {
  const owningPatientAuth = { uid: 'patient_docus_88', role: 'patient' };
  const historyRes = reportService.getPatientHistoryReports('patient_docus_88', owningPatientAuth);

  assert.strictEqual(historyRes.success, true);
  assert(historyRes.totalReports >= 1);
  const milestone = historyRes.history[0];
  assert(milestone.reviewingDoctor, 'Timeline milestone must contain reviewingDoctor');
  assert.strictEqual(milestone.reviewingDoctor.name, 'د. سارة المنصور');
  assert.strictEqual(milestone.reviewingDoctor.licenseNumber, 'MOH-DOC-99214');
  assert.strictEqual(milestone.verifiedDoctor, true);
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL DOCUS AI BACKEND DOCTOR TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME BACKEND TESTS FAILED.\n');
  process.exit(1);
}
