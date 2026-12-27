/**
 * HealthTag Clinical Patient Demographics Dossier Block: Privacy & Access Control Test Suite
 * 
 * Verifies P2 High-Priority Feature:
 * 1. Owning patient can open report via matching patientId (200 OWNING_PATIENT_ACCESS)
 * 2. Owning patient can open report via matching MRN (200 OWNING_PATIENT_ACCESS)
 * 3. Owning patient can open report via matching National / Civil ID (200 OWNING_PATIENT_ACCESS)
 * 4. Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)
 * 5. Physician listed in careTeamDoctorIds is authorized to access report
 * 6. Unrelated patient is strictly blocked with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
 * 7. Unassigned doctor is strictly blocked with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS
 * 8. Support role receives masked patient dossier (National ID, Phone, Avatar stripped)
 * 9. Download endpoint strictly enforces access boundaries for HTML and JSON downloads
 * 10. Unauthenticated access without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 */

const assert = require('assert');
const reportService = require('../backend/report-generation-service');

console.log('\n===============================================================================');
console.log('  HealthVibe Patient Dossier: Privacy & Access Control Automated Tests');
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

// Reset store
reportService.resetStores();

const doctorIssuing = {
  uid: 'doc_sarah_primary',
  role: 'doctor',
  name: 'د. سارة المنصور',
  licenseNumber: 'EG-MED-9941',
  specialty: 'Pulmonary Medicine'
};

const patientOwner = {
  uid: 'pat_omar_owner',
  role: 'patient',
  mrn: 'MRN-773322',
  nationalId: '1098765432'
};

const caseData = {
  id: 'case_privacy_ht_01',
  patientId: 'pat_omar_owner',
  patientName: 'عمر خالد المنشاوي',
  nationalId: '1098765432',
  patientMrn: 'MRN-773322',
  patientAge: 46,
  patientGender: 'ذكر',
  bloodGroup: 'O+',
  phone: '+966 50 123 4567',
  avatarUrl: 'https://cdn.healthvibes.ai/profiles/omar.jpg',
  careTeamDoctorIds: ['doc_care_team_consultant']
};

// Generate standard report
const generated = reportService.generateReport(caseData, doctorIssuing);
const report = generated.report;

// Test 1: Owning patient can open report via matching patientId
runTest('Owning patient can open report via matching patientId (200 OWNING_PATIENT_ACCESS)', function () {
  const auth = { uid: 'pat_omar_owner', role: 'patient' };
  const res = reportService.openReport(report.reportRef, auth);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.allowed, true);
  assert.strictEqual(res.access.code, 'OWNING_PATIENT_ACCESS');
  assert.strictEqual(res.report.patientName, 'عمر خالد المنشاوي');
  assert.strictEqual(res.report.nationalId, '1098765432');
});

// Test 2: Owning patient can open report via matching MRN
runTest('Owning patient can open report via matching MRN (200 OWNING_PATIENT_ACCESS)', function () {
  const auth = { uid: 'pat_temp_session', role: 'patient', mrn: 'MRN-773322' };
  const res = reportService.openReport(report.reportRef, auth);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.code, 'OWNING_PATIENT_ACCESS');
});

// Test 3: Owning patient can open report via matching National / Civil ID
runTest('Owning patient can open report via matching National ID (200 OWNING_PATIENT_ACCESS)', function () {
  const auth = { uid: 'pat_login_national', role: 'patient', nationalId: '1098765432' };
  const res = reportService.openReport(report.reportRef, auth);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.code, 'OWNING_PATIENT_ACCESS');
});

// Test 4: Assigned attending physician can open and download report
runTest('Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)', function () {
  const resOpen = reportService.openReport(report.reportRef, doctorIssuing);
  assert.strictEqual(resOpen.success, true);
  assert.strictEqual(resOpen.access.code, 'ASSIGNED_DOCTOR_ACCESS');

  const resDownload = reportService.downloadReport(report.reportRef, doctorIssuing, { format: 'html' });
  assert.strictEqual(resDownload.success, true);
  assert(resDownload.payload.indexOf('عمر خالد المنشاوي') !== -1);
  assert(resDownload.watermark.indexOf('doc_sarah_primary') !== -1);
});

// Test 5: Physician listed in careTeamDoctorIds is authorized to access report
runTest('Physician listed in careTeamDoctorIds is authorized to access report', function () {
  const consultantAuth = { uid: 'doc_care_team_consultant', role: 'doctor' };
  const res = reportService.openReport(report.reportRef, consultantAuth);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.code, 'ASSIGNED_DOCTOR_ACCESS');
});

// Test 6: Unrelated patient is strictly blocked with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
runTest('Unrelated patient is strictly blocked with 403 FORBIDDEN_CROSS_PATIENT_ACCESS', function () {
  const intruderAuth = { uid: 'pat_intruder_999', role: 'patient', mrn: 'MRN-OTHER-001' };

  let blocked = false;
  try {
    reportService.openReport(report.reportRef, intruderAuth);
  } catch (err) {
    blocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  }
  assert.strictEqual(blocked, true, 'Cross-patient intrusion must throw 403');

  // Verify security audit trail recorded the violation
  const auditLogs = reportService.getReportSecurityAuditEvents(report.reportRef);
  const denyEvent = auditLogs.find(e => e.eventType === 'REPORT_ACCESS_DENIED' && e.details.actorId === 'pat_intruder_999');
  assert(denyEvent, 'Access denial must be logged in security audit trail');
  assert.strictEqual(denyEvent.details.reason, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
});

// Test 7: Unassigned doctor is strictly blocked with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS
runTest('Unassigned doctor is strictly blocked with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS', function () {
  const unassignedDoctorAuth = { uid: 'doc_stranger_888', role: 'doctor', licenseNumber: 'EG-MED-0000' };

  let blocked = false;
  try {
    reportService.openReport(report.reportRef, unassignedDoctorAuth);
  } catch (err) {
    blocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS');
  }
  assert.strictEqual(blocked, true, 'Unassigned doctor must throw 403');

  const auditLogs = reportService.getReportSecurityAuditEvents(report.reportRef);
  const denyEvent = auditLogs.find(e => e.eventType === 'REPORT_ACCESS_DENIED' && e.details.actorId === 'doc_stranger_888');
  assert(denyEvent, 'Doctor access denial must be logged in audit trail');
  assert.strictEqual(denyEvent.details.reason, 'FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS');
});

// Test 8: Support role receives masked patient dossier (National ID, Phone, Avatar stripped)
runTest('Support role receives masked patient dossier (National ID, Phone, Avatar stripped)', function () {
  const supportAuth = { uid: 'agent_support_01', role: 'support' };
  const res = reportService.openReport(report.reportRef, supportAuth);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.isRedacted, true);
  assert.strictEqual(res.report.isSupportView, true);
  assert.strictEqual(res.report.avatarUrl, null, 'Avatar URL must be null in support view');
  assert.strictEqual(res.report.patientPhone, '🔒 Redacted', 'Phone must be masked in support view');
  assert.strictEqual(res.report.nationalId, 'ID-******5432', 'National ID must be masked');
  assert.strictEqual(res.report.patientDossier.isRedacted, true);
});

// Test 9: Download endpoint strictly enforces access boundaries for HTML and JSON downloads
runTest('Download endpoint strictly enforces access boundaries for HTML and JSON downloads', function () {
  const intruderAuth = { uid: 'pat_intruder_999', role: 'patient' };

  // Block intruder on HTML download
  let blockedHtml = false;
  try {
    reportService.downloadReport(report.reportRef, intruderAuth, { format: 'html' });
  } catch (err) {
    blockedHtml = true;
    assert.strictEqual(err.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  }
  assert.strictEqual(blockedHtml, true, 'Intruder must be blocked from HTML download');

  // Block intruder on JSON download
  let blockedJson = false;
  try {
    reportService.downloadReport(report.reportRef, intruderAuth, { format: 'json' });
  } catch (err) {
    blockedJson = true;
    assert.strictEqual(err.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  }
  assert.strictEqual(blockedJson, true, 'Intruder must be blocked from JSON download');

  // Allow owning patient on JSON download
  const patientDownload = reportService.downloadReport(report.reportRef, patientOwner, { format: 'json' });
  assert.strictEqual(patientDownload.success, true);
  const parsedJson = JSON.parse(patientDownload.payload);
  assert.strictEqual(parsedJson.patientName, 'عمر خالد المنشاوي');

  // Support role download is redacted
  const supportAuth = { uid: 'agent_support_02', role: 'support' };
  const supportDownload = reportService.downloadReport(report.reportRef, supportAuth, { format: 'json' });
  assert.strictEqual(supportDownload.isRedacted, true);
  const parsedSupportJson = JSON.parse(supportDownload.payload);
  assert.strictEqual(parsedSupportJson.nationalId, 'ID-******5432');
  assert.strictEqual(parsedSupportJson.avatarUrl, null);
});

// Test 10: Unauthenticated access without credentials is rejected with 401 AUTHENTICATION_REQUIRED
runTest('Unauthenticated access without credentials is rejected with 401 AUTHENTICATION_REQUIRED', function () {
  let blockedNoAuth = false;
  try {
    reportService.openReport(report.reportRef, null);
  } catch (err) {
    blockedNoAuth = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, 'AUTHENTICATION_REQUIRED');
  }
  assert.strictEqual(blockedNoAuth, true, 'Null authContext must throw 401');

  let blockedEmptyUid = false;
  try {
    reportService.openReport(report.reportRef, { uid: '' });
  } catch (err) {
    blockedEmptyUid = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, 'AUTHENTICATION_REQUIRED');
  }
  assert.strictEqual(blockedEmptyUid, true, 'Empty uid must throw 401');
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL HEALTHTAG PRIVACY & ACCESS CONTROL TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME TESTS FAILED.\n');
  process.exit(1);
}
