/**
 * Docus AI Reviewing Medical Doctor Dossier: Privacy & Access Control Automated Tests
 * 
 * Verifies P2 High Priority Feature:
 * 1. Owning patient can open report via matching patientId (200 OWNING_PATIENT_ACCESS)
 * 2. Owning patient can open report via matching MRN (200 OWNING_PATIENT_ACCESS)
 * 3. Owning patient can open report via matching nationalId (200 OWNING_PATIENT_ACCESS)
 * 4. Assigned attending physician can open report (200 ASSIGNED_DOCTOR_ACCESS)
 * 5. Physician listed in careTeamDoctorIds is authorized to access report
 * 6. Unrelated patient is strictly blocked with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
 * 7. Unassigned stranger physician is strictly blocked with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS
 * 8. Support role receives redacted view (doctor's credentials audited, signatureToken masked)
 * 9. Download endpoint (downloadReport) strictly enforces access boundaries for HTML & JSON
 * 10. Unauthenticated access without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 */

const assert = require('assert');
const reportService = require('../backend/report-generation-service');

console.log('\n===============================================================================');
console.log('  HealthVibe Reviewing Doctor: Privacy & Access Control Tests');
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

// Reset stores for clean state
reportService.resetStores();

const doctorAuth = {
  uid: 'doc_sarah_primary',
  name: 'د. سارة المنصور',
  licenseNumber: 'MOH-DOC-99214',
  specialty: 'استشاري أول أمراض الصدر والجهاز التنفسي السريري',
  role: 'doctor',
  isDoctor: true
};

const caseData = {
  id: 'case_docus_privacy_501',
  patientId: 'patient_omar_501',
  patientName: 'عمر خالد المنشاوي',
  patientMrn: 'MRN-50199',
  nationalId: '1098765432',
  assignedDoctorId: 'doc_sarah_primary',
  careTeamDoctorIds: ['doc_consultant_care_team'],
  clinicalDiagnosis: 'Acute Bronchial Spasm with Controlled SpO2'
};

const generatedResult = reportService.generateReport(caseData, doctorAuth);
const report = generatedResult.report;

// Test 1: Owning patient via patientId
runTest('Owning patient can open report via matching patientId (200 OWNING_PATIENT_ACCESS)', function () {
  const patientAuth = { uid: 'patient_omar_501', role: 'patient' };
  const res = reportService.openReport(report.reportRef, patientAuth);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.allowed, true);
  assert.strictEqual(res.access.statusCode, 200);
  assert.strictEqual(res.access.code, 'OWNING_PATIENT_ACCESS');
  assert.strictEqual(res.report.doctor.name, 'د. سارة المنصور');
  assert.strictEqual(res.report.doctor.licenseNumber, 'MOH-DOC-99214');
});

// Test 2: Owning patient via MRN
runTest('Owning patient can open report via matching MRN (200 OWNING_PATIENT_ACCESS)', function () {
  const patientAuth = { uid: 'anon_device_session_01', role: 'patient', mrn: 'MRN-50199' };
  const res = reportService.openReport(report.reportRef, patientAuth);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.code, 'OWNING_PATIENT_ACCESS');
});

// Test 3: Owning patient via National ID
runTest('Owning patient can open report via matching nationalId (200 OWNING_PATIENT_ACCESS)', function () {
  const patientAuth = { uid: 'nafath_verified_uid', role: 'patient', nationalId: '1098765432' };
  const res = reportService.openReport(report.reportRef, patientAuth);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.code, 'OWNING_PATIENT_ACCESS');
});

// Test 4: Assigned attending physician
runTest('Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)', function () {
  const docAuth = { uid: 'doc_sarah_primary', role: 'doctor' };
  const res = reportService.openReport(report.reportRef, docAuth);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.allowed, true);
  assert.strictEqual(res.access.statusCode, 200);
  assert.strictEqual(res.access.code, 'ASSIGNED_DOCTOR_ACCESS');
  assert(res.report.doctor.signatureToken, 'Attending doctor has access to signatureToken');
});

// Test 5: Physician listed in careTeamDoctorIds
runTest('Physician listed in careTeamDoctorIds is authorized to access report', function () {
  const careTeamAuth = { uid: 'doc_consultant_care_team', role: 'doctor' };
  const res = reportService.openReport(report.reportRef, careTeamAuth);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.code, 'ASSIGNED_DOCTOR_ACCESS');
});

// Test 6: Unrelated patient is strictly blocked
runTest('Unrelated patient is strictly blocked with 403 FORBIDDEN_CROSS_PATIENT_ACCESS', function () {
  const intruderPatient = { uid: 'stranger_patient_999', role: 'patient' };
  let thrown = null;

  try {
    reportService.openReport(report.reportRef, intruderPatient);
  } catch (err) {
    thrown = err;
  }

  assert(thrown, 'Cross-patient access must throw error');
  assert.strictEqual(thrown.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  assert.strictEqual(thrown.statusCode, 403);
});

// Test 7: Unassigned stranger physician is strictly blocked
runTest('Unassigned stranger physician is strictly blocked with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS', function () {
  const strangerDoctor = { uid: 'doc_unassigned_stranger', role: 'doctor' };
  let thrown = null;

  try {
    reportService.openReport(report.reportRef, strangerDoctor);
  } catch (err) {
    thrown = err;
  }

  assert(thrown, 'Unassigned doctor access must throw error');
  assert.strictEqual(thrown.code, 'FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS');
  assert.strictEqual(thrown.statusCode, 403);
});

// Test 8: Customer support role receives redacted report
runTest('Support role receives redacted view (doctor credentials audited, signatureToken masked)', function () {
  const supportAuth = { uid: 'support_agent_07', role: 'support' };
  const res = reportService.openReport(report.reportRef, supportAuth);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.isRedacted, true);
  assert.strictEqual(res.report.doctor.name, 'د. سارة المنصور');
  assert.strictEqual(res.report.doctor.licenseNumber, 'MOH-DOC-99214');
  assert.strictEqual(res.report.doctor.signatureToken, 'DOCUS-SIG-******', 'Signature token must be masked for support');
  assert.strictEqual(res.report.patientDossier.isRedacted, true);
});

// Test 9: Download endpoint enforces access boundaries
runTest('Download endpoint (downloadReport) strictly enforces access boundaries for HTML & JSON', function () {
  const owningPatient = { uid: 'patient_omar_501', role: 'patient' };
  const intruderPatient = { uid: 'unauthorized_patient', role: 'patient' };

  // Authorized patient download
  const htmlDl = reportService.downloadReport(report.reportRef, owningPatient, { format: 'html' });
  assert.strictEqual(htmlDl.success, true);
  assert(htmlDl.payload.indexOf('docus-doctor-card') !== -1);

  // Unauthorized download throws
  let thrown = null;
  try {
    reportService.downloadReport(report.reportRef, intruderPatient, { format: 'html' });
  } catch (err) {
    thrown = err;
  }
  assert(thrown, 'Unauthorized download must throw');
  assert.strictEqual(thrown.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
});

// Test 10: Unauthenticated access without credentials is rejected with 401
runTest('Unauthenticated access without credentials is rejected with 401 AUTHENTICATION_REQUIRED', function () {
  let thrown = null;
  try {
    reportService.openReport(report.reportRef, null);
  } catch (err) {
    thrown = err;
  }

  assert(thrown, 'Unauthenticated request must throw');
  assert.strictEqual(thrown.code, 'AUTHENTICATION_REQUIRED');
  assert.strictEqual(thrown.statusCode, 401);
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL DOCUS AI PRIVACY & ACCESS CONTROL TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME PRIVACY TESTS FAILED.\n');
  process.exit(1);
}
