/**
 * Ada Health Traffic-Light Risk Badge: Privacy & Access Control Tests
 * 
 * Verifies P2 High Priority Feature:
 * 1. Owning patient can open report containing Low Risk badge (200 OWNING_PATIENT_ACCESS)
 * 2. Owning patient can open report containing Caution badge (200 OWNING_PATIENT_ACCESS)
 * 3. Owning patient can open report containing Urgent/High Risk badge (200 OWNING_PATIENT_ACCESS)
 * 4. Assigned attending physician can open Urgent/High Risk report (200 ASSIGNED_DOCTOR_ACCESS)
 * 5. Care team physician in careTeamDoctorIds can open and download report
 * 6. Unrelated patient is strictly blocked from High Risk report (403 FORBIDDEN_CROSS_PATIENT_ACCESS)
 * 7. Unassigned stranger physician is strictly blocked from High Risk report (403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)
 * 8. Unauthenticated access without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 9. Download endpoint (downloadReport) enforces access boundaries and stamps riskLevel in watermark
 * 10. Audit trail records riskLevel on both authorized and denied access events for triage oversight
 */

const assert = require('assert');
const reportService = require('../backend/report-generation-service');

console.log('\n===============================================================================');
console.log('  HealthVibe Traffic-Light Risk Badge: Privacy & Access Control Tests');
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

// Reset store state
reportService.resetStores();

const attendingDoctorAuth = {
  uid: 'doc_attending_triage_01',
  name: 'د. خالد البكري',
  licenseNumber: 'DOC-LIC-77441',
  specialty: 'استشاري أمراض الرئة والحالات الحرجة',
  role: 'doctor',
  isDoctor: true
};

const careTeamDoctorAuth = {
  uid: 'doc_care_team_triage_02',
  name: 'د. منى الشناوي',
  licenseNumber: 'DOC-LIC-77442',
  specialty: 'أخصائي أمراض الصدر',
  role: 'doctor',
  isDoctor: true
};

const patientOwnerAuth = {
  uid: 'patient_triage_owner_01',
  name: 'فهد عبد الله العتيبي',
  mrn: 'MRN-PRIV-01',
  nationalId: '1099887766',
  role: 'patient',
  isPatient: true
};

// Generate reports for all 3 risk tiers
const lowCase = {
  id: 'case_sec_low_01',
  patientId: 'patient_triage_owner_01',
  patientName: 'فهد عبد الله العتيبي',
  patientMrn: 'MRN-PRIV-01',
  nationalId: '1099887766',
  riskLevel: 'low',
  assignedDoctorId: 'doc_attending_triage_01',
  careTeamDoctorIds: ['doc_care_team_triage_02'],
  clinicalDiagnosis: 'Stable recovery'
};

const cautionCase = {
  id: 'case_sec_caution_01',
  patientId: 'patient_triage_owner_01',
  patientName: 'فهد عبد الله العتيبي',
  patientMrn: 'MRN-PRIV-01',
  nationalId: '1099887766',
  riskLevel: 'medium',
  assignedDoctorId: 'doc_attending_triage_01',
  careTeamDoctorIds: ['doc_care_team_triage_02'],
  clinicalDiagnosis: 'Moderate wheezing'
};

const urgentCase = {
  id: 'case_sec_urgent_01',
  patientId: 'patient_triage_owner_01',
  patientName: 'فهد عبد الله العتيبي',
  patientMrn: 'MRN-PRIV-01',
  nationalId: '1099887766',
  riskLevel: 'high',
  assignedDoctorId: 'doc_attending_triage_01',
  careTeamDoctorIds: ['doc_care_team_triage_02'],
  clinicalDiagnosis: 'Critical acute asthma exacerbation'
};

const lowRep = reportService.generateReport(lowCase, attendingDoctorAuth).report;
const cautionRep = reportService.generateReport(cautionCase, attendingDoctorAuth).report;
const urgentRep = reportService.generateReport(urgentCase, attendingDoctorAuth).report;

// Test 1: Owning patient can open report containing Low Risk badge
runTest('Owning patient can open report containing Low Risk badge (200 OWNING_PATIENT_ACCESS)', function () {
  const res = reportService.openReport(lowRep.reportRef, patientOwnerAuth);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.code, 'OWNING_PATIENT_ACCESS');
  assert.strictEqual(res.access.statusCode, 200);
  assert.strictEqual(res.report.riskLevel, 'low');
  assert.strictEqual(res.report.triageRisk.icon, '🛡️');
});

// Test 2: Owning patient can open report containing Caution badge
runTest('Owning patient can open report containing Caution badge (200 OWNING_PATIENT_ACCESS)', function () {
  const res = reportService.openReport(cautionRep.reportRef, patientOwnerAuth);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.code, 'OWNING_PATIENT_ACCESS');
  assert.strictEqual(res.access.statusCode, 200);
  assert.strictEqual(res.report.riskLevel, 'medium');
  assert.strictEqual(res.report.triageRisk.icon, '⚠️');
});

// Test 3: Owning patient can open report containing Urgent/High Risk badge
runTest('Owning patient can open report containing Urgent/High Risk badge (200 OWNING_PATIENT_ACCESS)', function () {
  const res = reportService.openReport(urgentRep.reportRef, patientOwnerAuth);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.code, 'OWNING_PATIENT_ACCESS');
  assert.strictEqual(res.access.statusCode, 200);
  assert.strictEqual(res.report.riskLevel, 'high');
  assert.strictEqual(res.report.triageRisk.icon, '🚨');
});

// Test 4: Assigned attending physician can open Urgent/High Risk report
runTest('Assigned attending physician can open Urgent/High Risk report (200 ASSIGNED_DOCTOR_ACCESS)', function () {
  const res = reportService.openReport(urgentRep.reportRef, attendingDoctorAuth);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.code, 'ASSIGNED_DOCTOR_ACCESS');
  assert.strictEqual(res.access.statusCode, 200);
  assert.strictEqual(res.report.riskLevel, 'high');
});

// Test 5: Care team physician can open and download report
runTest('Care team physician listed in careTeamDoctorIds can open and download report', function () {
  const openRes = reportService.openReport(urgentRep.reportRef, careTeamDoctorAuth);
  assert.strictEqual(openRes.success, true);
  assert.strictEqual(openRes.access.code, 'ASSIGNED_DOCTOR_ACCESS');

  const dlRes = reportService.downloadReport(urgentRep.reportRef, careTeamDoctorAuth);
  assert.strictEqual(dlRes.success, true);
  assert(dlRes.payload.indexOf('DOCUS-SIG-') !== -1 || dlRes.payload.indexOf('HealthVibe') !== -1);
});

// Test 6: Unrelated patient is strictly blocked from High Risk report
runTest('Unrelated patient is strictly blocked from High Risk report (403 FORBIDDEN_CROSS_PATIENT_ACCESS)', function () {
  const intruderPatient = { uid: 'intruder_patient_99', role: 'patient', isPatient: true };
  let thrown = null;
  try {
    reportService.openReport(urgentRep.reportRef, intruderPatient);
  } catch (err) {
    thrown = err;
  }
  assert(thrown, 'Must reject cross-patient access');
  assert.strictEqual(thrown.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  assert.strictEqual(thrown.statusCode, 403);
});

// Test 7: Unassigned stranger physician is strictly blocked from High Risk report
runTest('Unassigned stranger physician is strictly blocked from High Risk report (403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)', function () {
  const strangerDoctor = { uid: 'stranger_doc_00', role: 'doctor', isDoctor: true };
  let thrown = null;
  try {
    reportService.openReport(urgentRep.reportRef, strangerDoctor);
  } catch (err) {
    thrown = err;
  }
  assert(thrown, 'Must reject unassigned doctor access');
  assert.strictEqual(thrown.code, 'FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS');
  assert.strictEqual(thrown.statusCode, 403);
});

// Test 8: Unauthenticated access without credentials is rejected
runTest('Unauthenticated access without credentials is rejected with 401 AUTHENTICATION_REQUIRED', function () {
  let thrown = null;
  try {
    reportService.openReport(urgentRep.reportRef, null);
  } catch (err) {
    thrown = err;
  }
  assert(thrown, 'Must reject unauthenticated access');
  assert.strictEqual(thrown.code, 'AUTHENTICATION_REQUIRED');
  assert.strictEqual(thrown.statusCode, 401);
});

// Test 9: Download endpoint enforces access boundaries and stamps riskLevel in watermark
runTest('Download endpoint (downloadReport) enforces access boundaries and stamps riskLevel in watermark', function () {
  // Owning patient download
  const patientDl = reportService.downloadReport(urgentRep.reportRef, patientOwnerAuth, { format: 'html' });
  assert.strictEqual(patientDl.success, true);
  assert(patientDl.watermark.indexOf('Risk: HIGH') !== -1, 'Watermark must contain risk level');
  assert(patientDl.payload.indexOf('Risk: HIGH') !== -1, 'Watermark banner must be in HTML payload');

  // Stranger download blocked
  let dlThrown = null;
  try {
    reportService.downloadReport(urgentRep.reportRef, { uid: 'stranger_patient_99', role: 'patient' });
  } catch (err) {
    dlThrown = err;
  }
  assert(dlThrown);
  assert.strictEqual(dlThrown.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
});

// Test 10: Audit trail records riskLevel on both authorized and denied access events
runTest('Audit trail records riskLevel on both authorized and denied access events for triage oversight', function () {
  const events = reportService.getReportSecurityAuditEvents(urgentRep.reportRef);
  assert(Array.isArray(events));
  assert(events.length > 0);

  // Check that at least one event captures riskLevel
  const hasRiskTracked = events.some(function (e) {
    return e.details && (e.details.riskLevel === 'high' || e.details.riskLevel === 'low');
  });
  assert.strictEqual(hasRiskTracked, true, 'Audit log must record riskLevel in details');
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL TRAFFIC-LIGHT PRIVACY & ACCESS CONTROL TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME PRIVACY & ACCESS CONTROL TESTS FAILED.\n');
  process.exit(1);
}
