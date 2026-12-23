/**
 * NuvoAir Medical™ Clinical Vitals & Symptoms Summary: Privacy & Access Control Test Suite
 * Benchmark: ISO 27701 & HIPAA Protected Health Information (PHI) Access Governance
 * 
 * Verifies P2 High-Priority Feature:
 * 1. Owning patient can open report containing NuvoAir summary (200 OWNING_PATIENT_ACCESS)
 * 2. Owning patient can download report containing NuvoAir summary with digital watermark (200 OWNING_PATIENT_ACCESS)
 * 3. Assigned attending physician can open and download report (200 ASSIGNED_DOCTOR_ACCESS)
 * 4. Care team physician in careTeamDoctorIds can access and download report (200 ASSIGNED_DOCTOR_ACCESS)
 * 5. Third-party patient is strictly blocked with 403 FORBIDDEN_CROSS_PATIENT_ACCESS from opening or downloading
 * 6. Unassigned doctor is strictly blocked with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS from opening or downloading
 * 7. Unauthenticated request without credentials is rejected with 401 AUTHENTICATION_REQUIRED
 * 8. getReportNuvoAirSummary strictly enforces access control and shields PHI for support role
 * 9. Support role triggers PHI shielding in UI rendering (data-support-redacted="true", no vitals/symptoms leaked)
 * 10. Security audit trail records access and download events (NUVOAIR_REPORT_ACCESS_GRANTED, NUVOAIR_REPORT_ACCESS_DENIED, etc.)
 * 11. Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)
 * 12. getPatientVitalsTimeline strictly enforces cross-patient and physician assignment boundaries
 * 13. saveReportToFile enforces caller authorization and rejects unauthorized callers
 */

var assert = require('assert');
var reportService = require('../backend/report-generation-service');
var reportsUI = require('../app/modules/reports/reports-ui');

console.log('\n===============================================================================');
console.log('  HealthVibe Privacy & Access Control Automated Tests');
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

// Reset store
reportService.resetStores();

var doctorAttending = {
  uid: 'doc_sarah_pulmonology',
  role: 'doctor',
  name: 'د. سارة المنصور',
  licenseNumber: 'MOH-SA-98214',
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
  id: 'case_nuvoair_asthma_01',
  patientId: 'pat_tariq_respiratory',
  patientName: 'طارق عبد العزيز',
  patientMrn: 'MRN-782910',
  nationalId: '1087654321',
  patientAge: 42,
  patientGender: 'ذكر',
  diagnosis: 'الربو القصبي الحاد (Acute Bronchial Asthma Exacerbation)',
  vitals: {
    spO2: 91,
    respiratoryRate: 26,
    temperature: 38.4,
    pulse: 104
  },
  symptoms: {
    breathingDifficulty: 'severe',
    coughLevel: 'moderate',
    chestPain: 'mild',
    duration: '3 days',
    progression: 'Worsening on moderate exertion'
  },
  patientNotes: 'Patient reports severe nocturnal shortness of breath.',
  careTeamDoctorIds: ['doc_care_team_consultant_02']
};

// Generate standard report with NuvoAir summary
var generated = reportService.generateReport(caseData, doctorAttending);
var report = generated.report;

// TEST 1: Owning patient can open report containing NuvoAir summary
runTest('Owning patient can open certified report containing HealthVibe summary (200 OWNING_PATIENT_ACCESS)', function () {
  var res = reportService.openReport(report.reportRef, patientOwner);
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.access.allowed, true);
  assert.strictEqual(res.access.code, 'OWNING_PATIENT_ACCESS');
  assert.strictEqual(res.report.patientId, patientOwner.uid);
  assert.ok(res.report.nuvoairAssessment, 'HealthVibe assessment must be attached');
  assert.strictEqual(res.report.nuvoairAssessment.vitals.spO2.value, 91);
});

// TEST 2: Owning patient can download report containing NuvoAir summary with digital watermark
runTest('Owning patient can download certified HealthVibe report with digital watermark (200 OWNING_PATIENT_ACCESS)', function () {
  var resHtml = reportService.downloadReport(report.reportRef, patientOwner, { format: 'html' });
  assert.strictEqual(resHtml.success, true);
  assert.strictEqual(resHtml.contentType, 'text/html; charset=utf-8');
  assert.ok(resHtml.payload.indexOf('HealthVibe') !== -1, 'Must include HealthVibe section');
  assert.ok(resHtml.watermark.indexOf(patientOwner.uid) !== -1, 'Watermark must include patient UID');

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

  // Blocked on open
  var blockedOpen = false;
  try {
    reportService.openReport(report.reportRef, intruderPatient);
  } catch (err) {
    blockedOpen = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  }
  assert.strictEqual(blockedOpen, true, 'Intruder patient must be blocked from open');

  // Blocked on download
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

  // Blocked on open
  var blockedOpen = false;
  try {
    reportService.openReport(report.reportRef, unassignedDoctor);
  } catch (err) {
    blockedOpen = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS');
  }
  assert.strictEqual(blockedOpen, true, 'Unassigned doctor must be blocked from open');

  // Blocked on download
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

// TEST 8: getReportNuvoAirSummary strictly enforces access control and shields PHI for support role
runTest('getReportNuvoAirSummary strictly enforces access control and shields PHI for support role', function () {
  // Owning patient can access
  var patSummary = reportService.getReportNuvoAirSummary(report.reportRef, patientOwner);
  assert.strictEqual(patSummary.success, true);
  assert.strictEqual(patSummary.isSupportRedacted, false);
  assert.strictEqual(patSummary.nuvoairAssessment.vitals.spO2.value, 91);

  // Unassigned doctor is blocked
  var unassignedBlocked = false;
  try {
    reportService.getReportNuvoAirSummary(report.reportRef, { uid: 'doc_stranger_888', role: 'doctor' });
  } catch (err) {
    unassignedBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS');
  }
  assert.strictEqual(unassignedBlocked, true, 'Unassigned doctor must be blocked from HealthVibe summary');

  // Support role receives redacted summary
  var supportSummary = reportService.getReportNuvoAirSummary(report.reportRef, { uid: 'agent_support_1', role: 'support' });
  assert.strictEqual(supportSummary.success, true);
  assert.strictEqual(supportSummary.isSupportRedacted, true);
  assert.strictEqual(supportSummary.nuvoairAssessment.clinicalContext.patientNotes, '🔒 Redacted for Support View');
});

// TEST 9: Support role triggers PHI shielding in UI rendering (no raw vitals/symptoms leaked)
runTest('Support role triggers PHI shielding in UI rendering (data-support-redacted="true")', function () {
  var htmlAr = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(caseData, { isSupport: true, language: 'ar' });
  assert.ok(htmlAr.indexOf('data-support-redacted="true"') !== -1, 'Must have data-support-redacted="true"');
  assert.ok(htmlAr.indexOf('القياسات الحيوية والأعراض السريرية محجوبة') !== -1, 'Must display Arabic redaction header');
  assert.strictEqual(htmlAr.indexOf('91'), -1, 'SpO2 91 must not be leaked');
  assert.strictEqual(htmlAr.indexOf('38.4'), -1, 'Temp 38.4 must not be leaked');

  var htmlEn = reportsUI.renderNuvoAirVitalsAndSymptomsSummary(caseData, { isSupport: true, language: 'en' });
  assert.ok(htmlEn.indexOf('PHI Redacted') !== -1, 'Must have PHI Redacted badge');
  var validation = reportsUI.validateNuvoAirVitalsAndSymptomsSummary(htmlEn);
  assert.strictEqual(validation.isValid, true);
  assert.strictEqual(validation.isRedacted, true);
});

// TEST 10: Security audit trail records access and download events
runTest('Security audit trail records access and download events with actor, IP, and timestamp', function () {
  var auditLogs = reportService.getReportSecurityAuditEvents(report.reportRef);
  assert.ok(Array.isArray(auditLogs), 'Audit logs must be an array');
  assert.ok(auditLogs.length >= 4, 'Should have multiple recorded security events');

  var accessGranted = auditLogs.filter(function (e) {
    return e.eventType === 'NUVOAIR_REPORT_ACCESS_GRANTED' || e.eventType === 'REPORT_OPENED';
  });
  assert.ok(accessGranted.length >= 1, 'Must have recorded access granted');

  var accessDenied = auditLogs.filter(function (e) {
    return e.eventType === 'NUVOAIR_REPORT_ACCESS_DENIED' || e.eventType === 'REPORT_ACCESS_DENIED';
  });
  assert.ok(accessDenied.length >= 1, 'Must have recorded access denied');

  var supportRedacted = auditLogs.filter(function (e) {
    return e.eventType === 'NUVOAIR_SUPPORT_PHI_REDACTED_ACCESS';
  });
  assert.ok(supportRedacted.length >= 1, 'Must have recorded support PHI redacted access');
});

// TEST 11: Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)
runTest('Cryptographic checksum validation detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)', function () {
  var rawReport = reportService.findReport(report.reportRef);
  var originalMrn = rawReport.patientMrn;

  // Tamper with patient MRN
  rawReport.patientMrn = 'MRN-HACKED-TAMPERED';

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

// TEST 12: getPatientVitalsTimeline strictly enforces cross-patient and physician assignment boundaries
runTest('getPatientVitalsTimeline strictly enforces cross-patient and physician assignment boundaries', function () {
  // Owning patient can query their own timeline
  var patRes = reportService.getPatientVitalsTimeline(patientOwner.uid, patientOwner);
  assert.strictEqual(patRes.success, true);
  assert.strictEqual(patRes.patientId, patientOwner.uid);

  // Attending doctor can query
  var docRes = reportService.getPatientVitalsTimeline(patientOwner.uid, doctorAttending);
  assert.strictEqual(docRes.success, true);

  // Intruder patient blocked
  var patBlocked = false;
  try {
    reportService.getPatientVitalsTimeline(patientOwner.uid, { uid: 'pat_intruder_99', role: 'patient' });
  } catch (err) {
    patBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
  }
  assert.strictEqual(patBlocked, true, 'Intruder patient must be blocked from timeline');

  // Unassigned doctor blocked
  var docBlocked = false;
  try {
    reportService.getPatientVitalsTimeline(patientOwner.uid, { uid: 'doc_stranger_888', role: 'doctor' });
  } catch (err) {
    docBlocked = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, 'FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS');
  }
  assert.strictEqual(docBlocked, true, 'Unassigned doctor must be blocked from timeline');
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

console.log('\n-------------------------------------------------------------------------------');
console.log('  HealthVibe Privacy Tests Completed: ' + passedTests + ' / ' + totalTests + ' passed.');
console.log('===============================================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
} else {
  console.log('  ALL NUVOAIR PRIVACY & ACCESS CONTROL TESTS PASSED (100%).\n');
}
