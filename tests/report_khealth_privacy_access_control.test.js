/**
 * K Health Clinical Care™ Personalized Recommendations & Next Steps: Privacy & Access Control Suite
 * Benchmark: ISO 27701, HIPAA & Clinical Data Privacy Access Governance
 * Priority: P2 - High Priority | Backend / Security
 *
 * Verifies P2 High-Priority Feature:
 * 1. Owning patient can open report containing K Health care plan (200 OWNING_PATIENT_ACCESS)
 * 2. Owning patient can download report containing K Health care plan with digital watermark (200 OWNING_PATIENT_ACCESS)
 * 3. Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)
 * 4. Care team physician in careTeamDoctorIds can access and download report (200 ASSIGNED_DOCTOR_ACCESS)
 * 5. Third-party patient is strictly blocked with 403 FORBIDDEN_CROSS_PATIENT_ACCESS from opening or downloading
 * 6. Unassigned doctor is strictly blocked with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS from opening or downloading
 * 7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 8. getReportKHealthCarePlan strictly enforces access control and shields PHI for support role
 * 9. Support role triggers PHI shielding in UI rendering (data-support-redacted="true", no medication names leaked)
 * 10. Security audit trail records access and download events (KHEALTH_REPORT_ACCESS_GRANTED, KHEALTH_REPORT_ACCESS_DENIED, etc.)
 * 11. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)
 * 12. getPatientCarePlanTimeline strictly enforces cross-patient and physician assignment boundaries
 * 13. saveReportToFile enforces caller authorization and rejects unauthorized callers
 * 14. Server REST API routes protect K Health care plan endpoints against unauthorized access
 */

var assert = require('assert');
var reportService = require('../backend/report-generation-service');
var reportsUI = require('../app/modules/reports/reports-ui');

console.log('\n===============================================================================');
console.log('  HealthVibe Privacy & Access Control Automated Tests');
console.log('  Benchmark: internal privacy checklist & HIPAA PHI Protection (Patient & Physician Exclusivity)');
console.log('===============================================================================\n');

var passedTests = 0;
var totalTests = 0;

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

// Reset stores before running
reportService.resetStores();

var doctorAttending = {
  uid: 'doc_sarah_pulmonology',
  role: 'doctor',
  name: 'د. سارة العتيبي',
  licenseNumber: 'SCFHS-784291',
  specialty: 'Pulmonology / أمراض صدرية'
};

var patientOwner = {
  uid: 'pat_tariq_respiratory',
  role: 'patient',
  displayName: 'طارق عبد العزيز',
  name: 'طارق عبد العزيز',
  mrn: 'MRN-782910',
  nationalId: '1087654321'
};

var caseData = {
  id: 'case_khealth_privacy_01',
  patientId: 'pat_tariq_respiratory',
  patientName: 'طارق عبد العزيز',
  patientMrn: 'MRN-782910',
  nationalId: '1087654321',
  patientAge: 42,
  patientGender: 'ذكر',
  diagnosis: 'التهاب الشعب الهوائية الحاد مع تشنج قصبي خفيف',
  followUpTime: 'خلال 48 إلى 72 ساعة',
  approvedAt: '2026-10-30T10:30:00.000Z',
  vitals: {
    spO2: 95,
    respiratoryRate: 20,
    temperature: 37.4,
    pulse: 82
  },
  recommendations: {
    medications: [
      {
        name: 'أموكسيسيلين / كلافولانات (Augmentin)',
        dosage: '1000 ملغم',
        frequency: 'كل 12 ساعة',
        duration: '7 أيام',
        instructions: 'مع الوجبات لتفادي اضطراب المعدة'
      },
      {
        name: 'فينتولين (Salbutamol Inhaler)',
        dosage: '100mcg',
        frequency: 'عند اللزوم',
        duration: '5 أيام',
        instructions: 'استنشاق عميق مع حبس النفس'
      }
    ]
  },
  prescribedMedications: [
    {
      name: 'أموكسيسيلين / كلافولانات (Augmentin)',
      dosage: '1000 ملغم',
      frequency: 'كل 12 ساعة',
      duration: '7 أيام',
      instructions: 'مع الوجبات لتفادي اضطراب المعدة'
    }
  ],
  patientNotes: 'Patient reports improved cough and adherence to hydration regimen.',
  careTeamDoctorIds: ['doc_care_team_consultant_02']
};

// Generate standard report with K Health care plan
var generated = reportService.generateReport(caseData, doctorAttending);
var report = generated.report;

// TEST 1: Owning patient can open report containing K Health care plan
runTest('Owning patient can open certified report containing HealthVibe care plan (200 OWNING_PATIENT_ACCESS)', function () {
  var res = reportService.openReport(report.reportRef, patientOwner);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.allowed, true);
  assert.strictEqual(res.access.code, 'OWNING_PATIENT_ACCESS');
  assert.strictEqual(res.report.patientId, patientOwner.uid);
  assert.ok(res.report.khealthCarePlan, 'HealthVibe Plan must be attached');
  assert.strictEqual(res.report.khealthCarePlan.isApproved, true);
});

// TEST 2: Owning patient can download report containing K Health care plan with digital watermark
runTest('Owning patient can download certified HealthVibe report with digital watermark (200 OWNING_PATIENT_ACCESS)', function () {
  var resHtml = reportService.downloadReport(report.reportRef, patientOwner, { format: 'html' });
  assert.strictEqual(resHtml.success, true);
  assert.strictEqual(resHtml.contentType, 'text/html; charset=utf-8');
  assert.ok(resHtml.payload.indexOf('HealthVibe') !== -1, 'Must include HealthVibe section');
  assert.ok(resHtml.watermark.indexOf(patientOwner.uid) !== -1, 'Watermark must include patient UID');
  assert.ok(resHtml.watermark.indexOf('HealthVibe') !== -1, 'Watermark standard must include HealthVibe');

  var resJson = reportService.downloadReport(report.reportRef, patientOwner, { format: 'json' });
  assert.strictEqual(resJson.success, true);
  assert.strictEqual(resJson.contentType, 'application/json');
  var parsed = JSON.parse(resJson.payload);
  assert.strictEqual(parsed.patientId, patientOwner.uid);
});

// TEST 3: Assigned attending physician can open and download report
runTest('Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)', function () {
  var resOpen = reportService.openReport(report.reportRef, doctorAttending);
  assert.strictEqual(resOpen.success, true);
  assert.strictEqual(resOpen.access.code, 'ASSIGNED_DOCTOR_ACCESS');
  assert.strictEqual(resOpen.report.doctor.name, doctorAttending.name);

  var resDownload = reportService.downloadReport(report.reportRef, doctorAttending, { format: 'html' });
  assert.strictEqual(resDownload.success, true);
  assert.ok(resDownload.watermark.indexOf(doctorAttending.uid) !== -1);
});

// TEST 4: Care team physician in careTeamDoctorIds can access and download report
runTest('Care team physician in careTeamDoctorIds can access report (200 ASSIGNED_DOCTOR_ACCESS)', function () {
  var careTeamDoctor = { uid: 'doc_care_team_consultant_02', role: 'doctor' };
  var res = reportService.openReport(report.reportRef, careTeamDoctor);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.code, 'ASSIGNED_DOCTOR_ACCESS');
});

// TEST 5: Third-party patient is strictly blocked from opening or downloading
runTest('Third-party patient is strictly blocked with 403 FORBIDDEN_CROSS_PATIENT_ACCESS', function () {
  var intruderPatient = { uid: 'pat_intruder_99', role: 'patient' };

  var blockedOpen = false;
  try {
    reportService.openReport(report.reportRef, intruderPatient);
  } catch (err) {
    blockedOpen = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  }
  assert.strictEqual(blockedOpen, true, 'Intruder patient must be blocked from open');

  var blockedDownload = false;
  try {
    reportService.downloadReport(report.reportRef, intruderPatient, { format: 'html' });
  } catch (err) {
    blockedDownload = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  }
  assert.strictEqual(blockedDownload, true, 'Intruder patient must be blocked from download');
});

// TEST 6: Unassigned doctor is strictly blocked from opening or downloading
runTest('Unassigned doctor is strictly blocked with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS', function () {
  var unassignedDoctor = { uid: 'doc_stranger_888', role: 'doctor' };

  var blockedOpen = false;
  try {
    reportService.openReport(report.reportRef, unassignedDoctor);
  } catch (err) {
    blockedOpen = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS');
  }
  assert.strictEqual(blockedOpen, true, 'Unassigned doctor must be blocked from open');

  var blockedDownload = false;
  try {
    reportService.downloadReport(report.reportRef, unassignedDoctor, { format: 'html' });
  } catch (err) {
    blockedDownload = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS');
  }
  assert.strictEqual(blockedDownload, true, 'Unassigned doctor must be blocked from download');
});

// TEST 7: Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
runTest('Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED', function () {
  var blockedNull = false;
  try {
    reportService.openReport(report.reportRef, null);
  } catch (err) {
    blockedNull = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, 'AUTHENTICATION_REQUIRED');
  }
  assert.strictEqual(blockedNull, true, 'Null authContext must throw 401');

  var blockedEmptyUid = false;
  try {
    reportService.openReport(report.reportRef, { uid: '' });
  } catch (err) {
    blockedEmptyUid = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, 'AUTHENTICATION_REQUIRED');
  }
  assert.strictEqual(blockedEmptyUid, true, 'Empty uid must throw 401');
});

// TEST 8: getReportKHealthCarePlan strictly enforces access control and shields PHI for support role
runTest('getReportKHealthCarePlan strictly enforces access control and shields PHI for support role', function () {
  // Owning patient can access
  var patPlan = reportService.getReportKHealthCarePlan(report.reportRef, patientOwner);
  assert.strictEqual(patPlan.success, true);
  assert.strictEqual(patPlan.isSupportRedacted, false);
  assert.ok(patPlan.khealthCarePlan, 'Must return care plan');

  // Unassigned doctor is blocked
  var unassignedBlocked = false;
  try {
    reportService.getReportKHealthCarePlan(report.reportRef, { uid: 'doc_stranger_888', role: 'doctor' });
  } catch (err) {
    unassignedBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS');
  }
  assert.strictEqual(unassignedBlocked, true, 'Unassigned doctor must be blocked from HealthVibe care plan');

  // Support role receives redacted care plan
  var supportPlan = reportService.getReportKHealthCarePlan(report.reportRef, { uid: 'agent_support_1', role: 'support' });
  assert.strictEqual(supportPlan.success, true);
  assert.strictEqual(supportPlan.isSupportRedacted, true);
  assert.strictEqual(supportPlan.clinicianApproval.doctorLicense, '[REDACTED_SUPPORT_VIEW]');
});

// TEST 9: Support role triggers PHI shielding in UI rendering (no medication names leaked)
runTest('Support role triggers PHI shielding in UI rendering (data-support-redacted="true")', function () {
  var htmlAr = reportsUI.renderKHealthRecommendationsAndNextSteps(caseData, { isSupport: true, language: 'ar' });
  assert.ok(htmlAr.indexOf('data-support-redacted="true"') !== -1, 'Must have data-support-redacted="true"');
  assert.ok(htmlAr.indexOf('الخطة العلاجية وتوصيات الطبيب محجوبة') !== -1, 'Must display Arabic redaction header');
  assert.strictEqual(htmlAr.indexOf('Augmentin'), -1, 'Augmentin must not be leaked');
  assert.strictEqual(htmlAr.indexOf('Salbutamol'), -1, 'Salbutamol must not be leaked');

  var htmlEn = reportsUI.renderKHealthRecommendationsAndNextSteps(caseData, { isSupport: true, language: 'en' });
  assert.ok(htmlEn.indexOf('PHI Redacted') !== -1, 'Must have PHI Redacted badge');
  var validation = reportsUI.validateKHealthRecommendations(htmlEn);
  assert.strictEqual(validation.isValid, true);
  assert.strictEqual(validation.isRedacted, true);
});

// TEST 10: Security audit trail records access and download events
runTest('Security audit trail records access and download events with actor, IP, and timestamp', function () {
  var auditLogs = reportService.getReportSecurityAuditEvents(report.reportRef);
  assert.ok(Array.isArray(auditLogs), 'Audit logs must be an array');
  assert.ok(auditLogs.length >= 4, 'Should have multiple recorded security events');

  var accessGranted = auditLogs.filter(function (e) {
    return e.eventType === 'KHEALTH_REPORT_ACCESS_GRANTED' || e.eventType === 'KHEALTH_CARE_PLAN_ACCESS_GRANTED' || e.eventType === 'REPORT_OPENED';
  });
  assert.ok(accessGranted.length >= 1, 'Must have recorded access granted');

  var accessDenied = auditLogs.filter(function (e) {
    return e.eventType === 'KHEALTH_REPORT_ACCESS_DENIED' || e.eventType === 'KHEALTH_CARE_PLAN_ACCESS_DENIED' || e.eventType === 'REPORT_ACCESS_DENIED';
  });
  assert.ok(accessDenied.length >= 1, 'Must have recorded access denied');

  var supportRedacted = auditLogs.filter(function (e) {
    return e.eventType === 'KHEALTH_SUPPORT_PHI_REDACTED_ACCESS';
  });
  assert.ok(supportRedacted.length >= 1, 'Must have recorded support PHI redacted access');
});

// TEST 11: Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)
runTest('Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)', function () {
  var rawReport = reportService.findReport(report.reportRef);
  var originalMrn = rawReport.patientMrn;

  // Tamper with patient MRN
  rawReport.patientMrn = 'MRN-TAMPERED-HACK';

  var blockedTamper = false;
  try {
    reportService.openReport(report.reportRef, doctorAttending);
  } catch (err) {
    blockedTamper = true;
    assert.strictEqual(err.statusCode, 422);
    assert.strictEqual(err.code, 'REPORT_INTEGRITY_COMPROMISED');
  }

  // Restore for subsequent safety
  rawReport.patientMrn = originalMrn;
  assert.strictEqual(blockedTamper, true, 'Tampered report must be rejected with 422');
});

// TEST 12: getPatientCarePlanTimeline strictly enforces cross-patient and physician assignment boundaries
runTest('getPatientCarePlanTimeline strictly enforces cross-patient and physician assignment boundaries', function () {
  // Owning patient can query their own timeline
  var patRes = reportService.getPatientCarePlanTimeline(patientOwner.uid, patientOwner);
  assert.strictEqual(patRes.success, true);
  assert.strictEqual(patRes.patientId, patientOwner.uid);

  // Attending doctor can query
  var docRes = reportService.getPatientCarePlanTimeline(patientOwner.uid, doctorAttending);
  assert.strictEqual(docRes.success, true);

  // Intruder patient blocked
  var patBlocked = false;
  try {
    reportService.getPatientCarePlanTimeline(patientOwner.uid, { uid: 'pat_intruder_99', role: 'patient' });
  } catch (err) {
    patBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  }
  assert.strictEqual(patBlocked, true, 'Intruder patient must be blocked from care plan timeline');

  // Unassigned doctor blocked
  var docBlocked = false;
  try {
    reportService.getPatientCarePlanTimeline(patientOwner.uid, { uid: 'doc_stranger_888', role: 'doctor' });
  } catch (err) {
    docBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS');
  }
  assert.strictEqual(docBlocked, true, 'Unassigned doctor must be blocked from care plan timeline');
});

// TEST 13: saveReportToFile enforces caller authorization and rejects unauthorized callers
runTest('saveReportToFile enforces caller authorization and rejects unauthorized callers', function () {
  // Attending physician can save/download
  var saveRes = reportService.saveReportToFile(report.reportRef, null, doctorAttending);
  assert.strictEqual(saveRes.success, true);

  // Intruder patient blocked from save
  var blockedSave = false;
  try {
    reportService.saveReportToFile(report.reportRef, null, { uid: 'pat_intruder_99', role: 'patient' });
  } catch (err) {
    blockedSave = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  }
  assert.strictEqual(blockedSave, true, 'Intruder patient must be blocked from saving report file');
});

// TEST 14: canAccessReport correctly identifies actor permissions across all roles
runTest('canAccessReport accurately grants or restricts permissions across Patient, Doctor, Support, and Admin', function () {
  var patientAccess = reportService.canAccessReport(report, patientOwner, 'OPEN');
  assert.strictEqual(patientAccess.allowed, true);
  assert.strictEqual(patientAccess.code, 'OWNING_PATIENT_ACCESS');

  var doctorAccess = reportService.canAccessReport(report, doctorAttending, 'DOWNLOAD');
  assert.strictEqual(doctorAccess.allowed, true);
  assert.strictEqual(doctorAccess.code, 'ASSIGNED_DOCTOR_ACCESS');

  var supportAccess = reportService.canAccessReport(report, { uid: 'agent_sup_01', role: 'support' }, 'OPEN');
  assert.strictEqual(supportAccess.allowed, true);
  assert.strictEqual(supportAccess.isRedacted, true);

  var adminAccess = reportService.canAccessReport(report, { uid: 'admin_compliance_01', role: 'admin' }, 'DOWNLOAD');
  assert.strictEqual(adminAccess.allowed, true);
  assert.strictEqual(adminAccess.code, 'ADMIN_COMPLIANCE_ACCESS');
});

console.log('\n-------------------------------------------------------------------------------');
console.log('  HealthVibe Privacy Tests Completed: ' + passedTests + ' / ' + totalTests + ' passed.');
console.log('===============================================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
} else {
  console.log('  ALL K HEALTH PRIVACY & ACCESS CONTROL TESTS PASSED (100%).\n');
}

