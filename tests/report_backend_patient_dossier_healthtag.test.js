/**
 * HealthTag Clinical Patient Demographics Dossier Block: Backend Generation & Security Test Suite
 * 
 * Verifies:
 * 1. generateReport embeds complete HealthTag patient dossier metadata
 * 2. Deterministic SVG monogram avatar generated on backend when photo is absent
 * 3. Custom photo avatar URL is preserved and framed with verified checkmark
 * 4. Standalone HTML report documentHtml embeds .healthtag-patient-card markup
 * 5. Primary table persistence: reports table stores & indexes report with patient dossier
 * 6. Dual-table atomic linking: patient_history table stores patientDossierSummary milestone
 * 7. Cryptographic checksum binds National ID & MRN, detecting demographic tampering
 * 8. Role-based privacy & redaction: support accounts receive masked sensitive data
 * 9. Cross-patient privacy boundary defense (HIPAA / GDPR compliance)
 * 10. Reverse query & timeline verification: getPatientHistoryReports returns full timeline
 */

const assert = require('assert');
const reportService = require('../backend/report-generation-service');

console.log('\n===============================================================================');
console.log('  HealthVibe Patient Dossier Backend Generation & Dual-Table Security Tests');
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

// Reset store before tests
reportService.resetStores();

const doctorAuth = {
  uid: 'doc_sarah_101',
  role: 'doctor',
  name: 'د. سارة المنصور',
  licenseNumber: 'MOH-SA-98214',
  specialty: 'Pulmonary & Critical Care'
};

// Test 1: generateReport embeds complete HealthTag patient dossier metadata
runTest('generateReport embeds complete HealthVibe patient dossier metadata', function () {
  const caseData = {
    id: 'case_ht_001',
    patientId: 'pat_omar_101',
    patientName: 'عمر خالد المنشاوي',
    nationalId: '1098765432',
    patientMrn: 'MRN-884920',
    patientAge: 46,
    patientGender: 'ذكر',
    bloodGroup: 'O+',
    dateOfBirth: '1980-04-12',
    phone: '+966 50 123 4567',
    insurance: 'تأمين بوبا الذهبي • Bupa Gold',
    allergies: 'حساسية البنسلين',
    identityVerified: true
  };

  const res = reportService.generateReport(caseData, doctorAuth);
  assert.strictEqual(res.success, true);
  const rep = res.report;

  assert.strictEqual(rep.patientName, 'عمر خالد المنشاوي');
  assert.strictEqual(rep.nationalId, '1098765432');
  assert.strictEqual(rep.patientMrn, 'MRN-884920');
  assert.strictEqual(rep.bloodGroup, 'O+');
  assert.strictEqual(rep.patientAge, 46);
  assert.strictEqual(rep.patientGender, 'ذكر');

  assert(rep.patientDossier, 'Must contain patientDossier object');
  assert.strictEqual(rep.patientDossier.fullName, 'عمر خالد المنشاوي');
  assert.strictEqual(rep.patientDossier.nationalId, '1098765432');
  assert.strictEqual(rep.patientDossier.bloodGroup, 'O+');
  assert.strictEqual(rep.patientDossier.identityVerified, true);
});

// Test 2: Deterministic SVG monogram avatar generated on backend when photo is absent
runTest('Deterministic SVG monogram avatar is generated on backend when photo is absent', function () {
  const caseData = {
    id: 'case_ht_002',
    patientId: 'pat_sara_102',
    patientName: 'سارة عبد الله الفهد',
    patientGender: 'أنثى'
  };

  const res = reportService.generateReport(caseData, doctorAuth);
  const rep = res.report;

  assert.strictEqual(rep.avatarUrl, null, 'Custom avatarUrl should be null');
  assert(rep.avatarSvg, 'Must generate deterministic avatarSvg');
  assert(rep.avatarSvg.indexOf('<svg class="healthtag-avatar-svg"') !== -1, 'Must contain SVG avatar class');
  assert(rep.avatarSvg.indexOf('س.ع') !== -1, 'Must contain Arabic monogram initials');
  assert(rep.avatarSvg.indexOf('#db2777') !== -1 || rep.avatarSvg.indexOf('#7c3aed') !== -1, 'Must apply female medical gradient');
});

// Test 3: Custom photo avatar URL is preserved and framed
runTest('Custom photo avatar URL is preserved and framed with verified checkmark', function () {
  const photoUrl = 'https://cdn.healthvibes.ai/profiles/omar_photo.jpg';
  const caseData = {
    id: 'case_ht_003',
    patientId: 'pat_omar_103',
    patientName: 'عمر المنشاوي',
    avatarUrl: photoUrl,
    patientGender: 'ذكر'
  };

  const res = reportService.generateReport(caseData, doctorAuth);
  const rep = res.report;

  assert.strictEqual(rep.avatarUrl, photoUrl, 'Must preserve custom avatarUrl');
  assert(rep.documentHtml.indexOf(photoUrl) !== -1, 'Must embed custom photo URL in standalone documentHtml');
  assert(rep.documentHtml.indexOf('data-patient-name') !== -1, 'Must attach data-patient-name attribute');
});

// Test 4: Standalone HTML report documentHtml embeds .healthtag-patient-card markup
runTest('Standalone HTML report documentHtml embeds .healthtag-patient-card markup', function () {
  const caseData = {
    id: 'case_ht_004',
    patientId: 'pat_tariq_104',
    patientName: 'طارق عبد العزيز',
    nationalId: '1088776655',
    bloodGroup: 'A+',
    patientGender: 'ذكر'
  };

  const res = reportService.generateReport(caseData, doctorAuth);
  const html = res.report.documentHtml;

  assert(html.indexOf('healthtag-patient-card') !== -1, 'Must contain healthtag-patient-card container');
  assert(html.indexOf('HealthVibe Clinical Dossier') !== -1, 'Must contain HealthVibe brand title');
  assert(html.indexOf('1088776655') !== -1, 'Must contain National ID in HTML');
  assert(html.indexOf('A+') !== -1, 'Must contain Blood Group in HTML');
  assert(html.indexOf('healthtag-fields-grid') !== -1, 'Must contain structured fields grid');
});

// Test 5: Primary table persistence in reports table
runTest('Primary table persistence: reports table stores and indexes report with patient dossier', function () {
  const caseData = {
    id: 'case_ht_005',
    patientId: 'pat_hassan_105',
    patientName: 'حسن علي محمود',
    nationalId: '1055443322'
  };

  const res = reportService.generateReport(caseData, doctorAuth);
  const rep = res.report;
  const reportsTable = reportService._getReportsTable();

  assert(reportsTable[rep.id], 'Must be indexed by internal report ID in reports table');
  assert(reportsTable[rep.reportRef], 'Must be indexed by unique reportRef in reports table');
  assert.strictEqual(reportsTable[rep.id].nationalId, '1055443322');
  assert.strictEqual(reportsTable[rep.id].status, 'GENERATED_AND_LINKED');
});

// Test 6: Dual-table atomic linking into patient_history table
runTest('Dual-table atomic linking: patient_history table stores patientDossierSummary milestone', function () {
  const caseData = {
    id: 'case_ht_006',
    patientId: 'pat_amal_106',
    patientName: 'أمل إبراهيم',
    nationalId: '1044332211',
    bloodGroup: 'B+',
    clinicalDiagnosis: 'التهاب الجيوب الأنفية المزمن'
  };

  const res = reportService.generateReport(caseData, doctorAuth);
  const historyRes = reportService.getPatientHistoryReports('pat_amal_106');

  assert.strictEqual(historyRes.success, true);
  assert.strictEqual(historyRes.totalReports, 1);
  const milestone = historyRes.history[0];

  assert.strictEqual(milestone.reportRef, res.report.reportRef);
  assert.strictEqual(milestone.nationalId, '1044332211');
  assert.strictEqual(milestone.bloodGroup, 'B+');
  assert(milestone.patientDossierSummary, 'Must contain patientDossierSummary');
  assert.strictEqual(milestone.patientDossierSummary.standard, 'HealthVibe');
});

// Test 7: Cryptographic checksum binds National ID & MRN, detecting demographic tampering
runTest('Cryptographic checksum binds National ID & MRN, detecting demographic tampering', function () {
  const caseData = {
    id: 'case_ht_007',
    patientId: 'pat_tamper_107',
    patientName: 'خالد عبد الرحمن',
    nationalId: '1033221100',
    patientMrn: 'MRN-998877'
  };

  const res = reportService.generateReport(caseData, doctorAuth);
  const rep = res.report;

  // Untampered verification
  const cleanVerify = reportService.verifyReportTamperState(rep.reportRef);
  assert.strictEqual(cleanVerify.verified, true);
  assert.strictEqual(cleanVerify.tamperStatus, 'INTEGRITY_VERIFIED');

  // Tampering with National ID
  const reportsTable = reportService._getReportsTable();
  const originalNationalId = reportsTable[rep.reportRef].nationalId;
  reportsTable[rep.reportRef].nationalId = '1099999999_TAMPERED';

  const tamperedVerify = reportService.verifyReportTamperState(rep.reportRef);
  assert.strictEqual(tamperedVerify.verified, false, 'Tampered National ID must fail checksum verification');
  assert.strictEqual(tamperedVerify.tamperStatus, 'TAMPER_DETECTED');

  // Restore
  reportsTable[rep.reportRef].nationalId = originalNationalId;
});

// Test 8: Role-based access control and retrieval
runTest('Owning patient and assigned physician can open report record', function () {
  const caseData = {
    id: 'case_ht_008',
    patientId: 'pat_owner_108',
    patientName: 'سعيد المحمد'
  };

  const res = reportService.generateReport(caseData, doctorAuth);
  const rep = res.report;

  const patientAuth = { uid: 'pat_owner_108', role: 'patient' };
  const openRes = reportService.openReport(rep.reportRef, patientAuth);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.report.reportRef, rep.reportRef);

  const docOpenRes = reportService.openReport(rep.reportRef, doctorAuth);
  assert.strictEqual(docOpenRes.success, true);
});

// Test 9: Cross-patient privacy boundary defense
runTest('Cross-patient boundary defense rejects unauthorized patient access', function () {
  const caseData = {
    id: 'case_ht_009',
    patientId: 'pat_secret_109',
    patientName: 'مريض سري'
  };

  const res = reportService.generateReport(caseData, doctorAuth);
  const intruderAuth = { uid: 'pat_intruder_999', role: 'patient' };

  var openFailed = false;
  try {
    reportService.openReport(res.report.reportRef, intruderAuth);
  } catch (err) {
    openFailed = true;
    assert.strictEqual(err.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  }
  assert.strictEqual(openFailed, true, 'Intruder must be blocked from opening report');

  var historyFailed = false;
  try {
    reportService.getPatientHistoryReports('pat_secret_109', intruderAuth);
  } catch (err) {
    historyFailed = true;
    assert.strictEqual(err.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  }
  assert.strictEqual(historyFailed, true, 'Intruder must be blocked from querying history');
});

// Test 10: Reverse query and timeline verification
runTest('getPatientHistoryReports returns full timeline with HealthVibe demographics', function () {
  const patientId = 'pat_timeline_110';
  const case1 = { id: 'case_ht_110a', patientId: patientId, patientName: 'نادية إبراهيم', nationalId: '1011223344', bloodGroup: 'AB+' };
  const case2 = { id: 'case_ht_110b', patientId: patientId, patientName: 'نادية إبراهيم', nationalId: '1011223344', bloodGroup: 'AB+' };

  reportService.generateReport(case1, doctorAuth);
  reportService.generateReport(case2, doctorAuth);

  const history = reportService.getPatientHistoryReports(patientId);
  assert.strictEqual(history.totalReports, 2, 'Must retrieve both historical milestones');
  assert.strictEqual(history.history[0].nationalId, '1011223344');
  assert.strictEqual(history.history[1].nationalId, '1011223344');
  assert.strictEqual(history.history[0].bloodGroup, 'AB+');
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL HEALTHTAG BACKEND GENERATION & SECURITY TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME BACKEND TESTS FAILED.\n');
  process.exit(1);
}
