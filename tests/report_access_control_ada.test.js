/**
 * Ada Health Clinical Report Access Control & Privacy Enforcement Test Suite
 * 
 * Verifies:
 * 1. Owning patient can open report
 * 2. Attending/Approving physician can open report
 * 3. Third-party patient is rejected (403 FORBIDDEN_CROSS_PATIENT_ACCESS)
 * 4. Unassigned doctor is rejected (403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS)
 * 5. Access audit logging records clientIp, timestamp, and actor in security audit log
 * 6. HTML download includes clinical header and certified authenticity watermark
 * 7. JSON download exports clinical structured snapshot
 * 8. Download enforces identical strict access authorization (rejects unauthorized actors with FORBIDDEN_ROLE_ACCESS)
 * 9. Cryptographic checksum validation on opening detects tampered reports (422 REPORT_INTEGRITY_COMPROMISED)
 * 10. Lookup by either internal ID or unique reportRef succeeds
 */

const assert = require('assert');
const reportService = require('../backend/report-generation-service');

console.log('\n===============================================================================');
console.log('  Ada Health Clinical Report Access Control & Privacy Enforcement Tests');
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

// Prepare fresh mock data
reportService.resetStores();

const mockDoctor = {
  uid: 'doc_sarah_101',
  id: 'doc_sarah_101',
  role: 'doctor',
  displayName: 'د. سارة المنصور',
  name: 'د. سارة المنصور',
  licenseNumber: 'MOH-SA-98214',
  specialty: 'Internal Medicine / طب باطني'
};

const mockPatient = {
  uid: 'patient_tariq_55',
  id: 'patient_tariq_55',
  role: 'patient',
  displayName: 'طارق عبد العزيز',
  name: 'طارق عبد العزيز',
  mrn: 'MRN-782910',
  age: 42,
  gender: 'ذكر'
};

const genResult = reportService.generateReport({
  caseId: 'case_ada_bronchitis_01',
  patientId: mockPatient.uid,
  patientName: mockPatient.name,
  mrn: mockPatient.mrn,
  age: mockPatient.age,
  gender: mockPatient.gender,
  diagnosis: 'التهاب حاد في القصبات الهوائية (Acute Bronchitis)',
  clinicalSummary: 'سعال جاف مستمر مع حمى طفيفة منذ 3 أيام.',
  recommendations: ['الراحة التامة والإكثار من السوائل', 'مسكن باراسيتامول عند الحاجة'],
  urgency: 'routine',
  language: 'ar'
}, mockDoctor);

const generatedReport = genResult.report;

// Test 1: Owning patient can open report
runTest('Owning patient can open certified clinical report', function () {
  const result = reportService.openReport(generatedReport.reportRef, mockPatient, {
    clientIp: '192.168.1.50',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
  });

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.report.reportRef, generatedReport.reportRef);
  assert.strictEqual(result.tamperVerified, true);
  assert.strictEqual(result.report.patientName, 'طارق عبد العزيز');
});

// Test 2: Attending physician can open report
runTest('Attending physician can open certified clinical report', function () {
  const result = reportService.openReport(generatedReport.id, mockDoctor, {
    clientIp: '10.0.0.12',
    userAgent: 'HealthVibe Doctor Portal / 2.0'
  });

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.report.reportRef, generatedReport.reportRef);
  assert.strictEqual(result.access.actorRole, 'doctor');
  assert.strictEqual(result.report.doctor.name, 'د. سارة المنصور');
});

// Test 3: Unrelated patient is blocked with 403 FORBIDDEN
runTest('Unrelated patient is blocked with 403 FORBIDDEN_CROSS_PATIENT_ACCESS', function () {
  const intruderPatient = {
    uid: 'patient_intruder_99',
    id: 'patient_intruder_99',
    role: 'patient',
    displayName: 'مريض آخر'
  };

  let caught = null;
  try {
    reportService.openReport(generatedReport.reportRef, intruderPatient);
  } catch (err) {
    caught = err;
  }

  assert(caught !== null, 'Expected access to be denied');
  assert.strictEqual(caught.statusCode, 403);
  assert.strictEqual(caught.code, 'FORBIDDEN_CROSS_PATIENT_ACCESS');
});

// Test 4: Unassigned physician without relationship is blocked with 403
runTest('Unassigned physician is blocked with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS', function () {
  const unrelatedDoctor = {
    uid: 'doc_unrelated_888',
    id: 'doc_unrelated_888',
    role: 'doctor',
    displayName: 'د. خالد الغامدي'
  };

  let caught = null;
  try {
    reportService.openReport(generatedReport.reportRef, unrelatedDoctor);
  } catch (err) {
    caught = err;
  }

  assert(caught !== null, 'Expected unauthorized doctor access to be denied');
  assert.strictEqual(caught.statusCode, 403);
  assert.strictEqual(caught.code, 'FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS');
});

// Test 5: Access audit logging records clientIp, timestamp, and actor
runTest('Access audit logging records clientIp, timestamp, and actor in security audit log', function () {
  const auditEvents = reportService.getReportSecurityAuditEvents(generatedReport.reportRef);
  assert(Array.isArray(auditEvents), 'Must return audit events array');
  assert(auditEvents.length >= 2, 'Should have logged at least 2 successful access attempts');

  const openEvents = auditEvents.filter(function (e) { return e.eventType === 'REPORT_OPENED'; });
  assert(openEvents.length >= 2, 'Should have recorded REPORT_OPENED events');

  const doctorOpen = openEvents.find(function (e) { return e.details && e.details.actorId === mockDoctor.uid; });
  assert(doctorOpen, 'Must record doctor open audit event');
  assert.strictEqual(doctorOpen.details.clientIp, '10.0.0.12');
  assert.strictEqual(doctorOpen.details.actorRole, 'doctor');
  assert(typeof doctorOpen.timestamp === 'string');
});

// Test 6: HTML download includes clinical header and certified authenticity watermark
runTest('HTML download generates valid document with digital provenance watermark', function () {
  const download = reportService.downloadReport(generatedReport.reportRef, mockPatient, {
    format: 'html',
    clientIp: '192.168.1.50'
  });

  assert.strictEqual(download.success, true);
  assert.strictEqual(download.contentType, 'text/html; charset=utf-8');
  assert(download.filename.endsWith('.html'));
  assert(download.payload.indexOf('HV-REP-') !== -1);
  assert(download.payload.indexOf('HV-AUTH-') !== -1);
  assert(download.payload.indexOf('Certified Ada Health Document') !== -1);
  assert(download.payload.indexOf('download-provenance-watermark') !== -1);
});

// Test 7: JSON download exports clinical structured snapshot
runTest('JSON download exports certified clinical structured snapshot', function () {
  const download = reportService.downloadReport(generatedReport.reportRef, mockDoctor, {
    format: 'json',
    clientIp: '10.0.0.12'
  });

  assert.strictEqual(download.success, true);
  assert.strictEqual(download.contentType, 'application/json');
  assert(download.filename.endsWith('.json'));
  assert(typeof download.payload === 'string');
  
  const parsed = JSON.parse(download.payload);
  assert.strictEqual(parsed.reportRef, generatedReport.reportRef);
  assert.strictEqual(parsed.patientId, mockPatient.uid);
});

// Test 8: Download enforces identical strict access authorization
runTest('Download strictly rejects unauthorized actors', function () {
  const unauthorizedUser = {
    uid: 'anonymous_user_000',
    role: 'guest'
  };

  let caught = null;
  try {
    reportService.downloadReport(generatedReport.reportRef, unauthorizedUser, { format: 'html' });
  } catch (err) {
    caught = err;
  }

  assert(caught !== null, 'Expected download to be rejected');
  assert.strictEqual(caught.statusCode, 403);
  assert.strictEqual(caught.code, 'FORBIDDEN_ROLE_ACCESS');
});

// Test 9: Cryptographic checksum validation on opening detects tampered reports
runTest('Cryptographic checksum validation detects tampered reports', function () {
  const rawReport = reportService.findReport(generatedReport.reportRef);
  
  // Tamper with patientMrn in storage
  rawReport.patientMrn = 'MRN-HACKED-TAMPERED';

  let caught = null;
  try {
    reportService.openReport(generatedReport.reportRef, mockDoctor);
  } catch (err) {
    caught = err;
  }

  // Restore for subsequent safety
  rawReport.patientMrn = mockPatient.mrn;

  assert(caught !== null, 'Expected tamper detection to trigger');
  assert.strictEqual(caught.statusCode, 422);
  assert.strictEqual(caught.code, 'REPORT_INTEGRITY_COMPROMISED');
});

// Test 10: Lookup by either internal ID or unique reportRef succeeds
runTest('Report lookup succeeds by either internal ID or unique reportRef', function () {
  const byId = reportService.findReport(generatedReport.id);
  const byRef = reportService.findReport(generatedReport.reportRef);

  assert(byId !== null, 'Must find report by internal database ID');
  assert(byRef !== null, 'Must find report by public reportRef');
  assert.strictEqual(byId.id, byRef.id);
  assert.strictEqual(byId.reportRef, byRef.reportRef);
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL ACCESS CONTROL & PRIVACY TESTS PASSED WITH 100% SUCCESS.\n');
  process.exit(0);
} else {
  console.error('  SOME TESTS FAILED.\n');
  process.exit(1);
}
