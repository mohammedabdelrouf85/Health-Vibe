/**
 * Altibbi™ Arabic RTL Medical PDF — Backend Engine & Dual-Table Linking Test Suite
 * Benchmark: Altibbi Outpatient Telehealth & Arabic Medical Records (RTL PDF)
 * 
 * Verifies P1 MVP Feature:
 * 1. Backend service exports Altibbi methods & generation helpers
 * 2. generateReport creates structured altibbiArabicLayout view model
 * 3. Persistence into 'reports' table with RTL metadata, vitals table, and checksum
 * 4. Atomically links altibbiReportSnapshot into 'patient_history' table
 * 5. Bidirectional cross-referencing between reports table and patient_history table
 * 6. Embedded standalone HTML compilation with .altibbi-arabic-pdf-report and .altibbi-rtl-table
 * 7. File persistence to disk (HTML and JSON) via saveReportToFile()
 * 8. Security & Exclusivity: stranger denied file save/download (403)
 * 9. Security & Exclusivity: owning patient and doctor allowed file save/download (200)
 * 10. getReportAltibbiArabicLayout() access control & technical support role PHI shielding
 * 11. Cryptographic integrity and tamper verification state
 * 12. Arabic RTL typography & connected ligature validation
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var backend = require('../backend/report-generation-service.js');

console.log("\n==================================================================");
console.log(" HealthVibe Arabic RTL PDF Backend Generation & Linking Test Suite ");
console.log("==================================================================\n");

var testsPassed = 0;
var totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log("  [PASS] " + name);
    testsPassed++;
  } catch (err) {
    console.error("  [FAIL] " + name);
    console.error("         Error: " + err.message);
  }
}

backend.resetStores();

var sampleDoctor = {
  uid: "doc_altibbi_901",
  name: "د. يوسف التميمي",
  licenseNumber: "SCFHS-882190",
  specialty: "أمراض الجهاز التنفسي وطب الرئة",
  role: "doctor"
};

var samplePatient = {
  uid: "pat_nadia_901",
  name: "نادية عبد العزيز المنصور",
  mrn: "MRN-ALTIBBI-55421",
  nationalId: "1098273645",
  age: 38,
  gender: "أنثى",
  bloodGroup: "B+",
  role: "patient"
};

var unauthorizedPatient = {
  uid: "pat_intruder_901",
  name: "مريض غريب متطفل",
  role: "patient"
};

var supportUser = {
  uid: "sup_altibbi_901",
  name: "دعم فني منصة الطبي",
  role: "support",
  isSupport: true
};

var sampleCaseData = {
  id: "case_altibbi_901",
  patientId: samplePatient.uid,
  patientName: samplePatient.name,
  patientMrn: samplePatient.mrn,
  nationalId: samplePatient.nationalId,
  patientAge: samplePatient.age,
  patientGender: samplePatient.gender,
  bloodGroup: samplePatient.bloodGroup,
  doctorName: sampleDoctor.name,
  doctorLicense: sampleDoctor.licenseNumber,
  doctorSpecialty: sampleDoctor.specialty,
  clinicalDiagnosis: "نزلة شعبية حادة متماثلة للشفاء مع استقرار كامل للعلامات الحيوية",
  treatmentPlan: "الاستمرار على المشروبات الدافئة، واستخدام الباراسيتامول عند الحاجة فقط.",
  vitals: {
    spO2: 98,
    pulse: 74,
    respiratoryRate: 18,
    temperature: 36.9,
    bloodPressure: "120/78"
  },
  timing: {
    iso: "2026-10-30T10:00:00.000Z"
  }
};

// Test 1: Service Exports
runTest("1. Backend service exports HealthVibe methods and generation helpers", function() {
  assert.strictEqual(typeof backend.buildAltibbiArabicReportData, 'function');
  assert.strictEqual(typeof backend.buildBackendAltibbiArabicSection, 'function');
  assert.strictEqual(typeof backend.getReportAltibbiArabicLayout, 'function');
  assert.strictEqual(typeof backend.generateReport, 'function');
  assert.strictEqual(typeof backend.saveReportToFile, 'function');
});

// Test 2: Report Generation with Altibbi Arabic RTL Layout
var genResult = null;
var generatedReport = null;
runTest("2. generateReport creates structured altibbiArabicLayout view model with vitals and RTL directives", function() {
  genResult = backend.generateReport(sampleCaseData, sampleDoctor, { language: 'ar' });
  assert.ok(genResult, "Result must exist");
  assert.ok(genResult.report, "Result must have report");
  generatedReport = genResult.report;

  assert.ok(generatedReport.altibbiArabicLayout, "Report must contain altibbiArabicLayout");
  assert.strictEqual(generatedReport.altibbiArabicLayout.direction, "rtl", "Direction must be rtl for Arabic");
  assert.strictEqual(generatedReport.altibbiArabicLayout.language, "ar", "Language must be ar");
  assert.strictEqual(generatedReport.altibbiArabicLayout.vitals.spo2, 98, "SpO2 must be 98");
  assert.strictEqual(generatedReport.altibbiArabicLayout.vitals.heartRate, 74, "Heart rate must be 74");
  assert.strictEqual(generatedReport.altibbiArabicLayout.vitals.respRate, 18, "Respiratory rate must be 18");
  assert.strictEqual(generatedReport.altibbiArabicLayout.vitals.temperature, 36.9, "Temperature must be 36.9");
  assert.strictEqual(generatedReport.altibbiArabicLayout.vitals.bloodPressure, "120/78", "Blood pressure must match");
  assert.ok(generatedReport.altibbiArabicLayout.governanceBadge.indexOf('الطبي') !== -1 || generatedReport.altibbiArabicLayout.governanceBadge.indexOf('HealthVibe') !== -1, "Must contain HealthVibe badge");
});

// Test 3: Dual-Table Persistence (Reports Table)
runTest("3. Persists complete report with altibbiArabicLayout in 'reports' table indexed by ID and Ref", function() {
  var repId = generatedReport.id;
  var repRef = generatedReport.reportRef;
  var byId = backend.findReport(repId);
  var byRef = backend.findReport(repRef);

  assert.ok(byId, "Must be found by ID");
  assert.ok(byRef, "Must be found by Ref");
  assert.strictEqual(byId.id, repId);
  assert.strictEqual(byRef.reportRef, repRef);
  assert.ok(byId.altibbiArabicLayout, "Record in table must hold altibbiArabicLayout");
  assert.strictEqual(byId.altibbiArabicLayout.direction, "rtl");
  assert.strictEqual(byId.altibbiArabicLayout.patientName, samplePatient.name);
});

// Test 4: Atomically links altibbiReportSnapshot into 'patient_history' table
runTest("4. Atomically links altibbiReportSnapshot into 'patient_history' table", function() {
  var historyTable = backend._getPatientHistoryTable();
  var history = historyTable[sampleCaseData.patientId] || [];
  assert.ok(Array.isArray(history), "Patient history must be an array");
  assert.ok(history.length >= 1, "Must contain at least 1 history entry");

  var entry = history[history.length - 1];
  assert.strictEqual(entry.patientId, sampleCaseData.patientId);
  assert.strictEqual(entry.reportRef, generatedReport.reportRef);
  assert.ok(entry.altibbiReportSnapshot, "History entry must hold altibbiReportSnapshot");
  assert.strictEqual(entry.altibbiReportSnapshot.direction, "rtl");
  assert.strictEqual(entry.altibbiReportSnapshot.vitals.spo2, 98);
  assert.ok(entry.altibbiReportSnapshot.checksum, "Snapshot must retain cryptographic checksum");
});

// Test 5: Bidirectional Cross-Referencing
runTest("5. Verifies bidirectional cross-referencing between reports table and patient_history table", function() {
  var rep = backend.findReport(generatedReport.reportRef);
  var historyTable = backend._getPatientHistoryTable();
  var history = historyTable[rep.patientId] || [];
  var linkedEntry = history.find(function(h) { return h.reportRef === rep.reportRef; });

  assert.ok(linkedEntry, "Linked entry must exist in history");
  assert.strictEqual(rep.linkedHistoryId, linkedEntry.id, "report.linkedHistoryId must match history.id");
  assert.strictEqual(linkedEntry.linkedReportId, rep.id, "history.linkedReportId must match report.id");
});

// Test 6: Embedded Standalone HTML
runTest("6. Compiles standalone documentHtml containing HealthVibe RTL report, RTL medical table, and font styles", function() {
  assert.ok(generatedReport.documentHtml, "Must compile documentHtml");
  var html = generatedReport.documentHtml;
  assert.ok(html.indexOf('altibbi-arabic-pdf-report') !== -1, "HTML must contain .altibbi-arabic-pdf-report");
  assert.ok(html.indexOf('altibbi-rtl-table') !== -1, "HTML must contain .altibbi-rtl-table");
  assert.ok(html.indexOf('altibbi-connected-text') !== -1, "HTML must contain ligature class");
  assert.ok(html.indexOf('altibbi-bidi-ltr') !== -1, "HTML must contain bidi isolate tag");
  assert.ok(html.indexOf('dir="rtl"') !== -1, "HTML must declare dir='rtl'");
});

// Test 7: File Persistence to Disk
runTest("7. saveReportToFile persists HTML and JSON to disk with HealthVibe RTL layout embedded", function() {
  var tempDir = path.resolve(__dirname, 'test_output_altibbi');
  var fileRes = backend.saveReportToFile(generatedReport, tempDir, sampleDoctor);

  assert.ok(fileRes, "Must return file result");
  assert.strictEqual(fileRes.success, true, "File saving must succeed");
  assert.ok(fs.existsSync(fileRes.htmlFilePath), "HTML file must exist on disk");
  assert.ok(fs.existsSync(fileRes.jsonFilePath), "JSON file must exist on disk");

  var savedHtml = fs.readFileSync(fileRes.htmlFilePath, 'utf8');
  assert.ok(savedHtml.indexOf("altibbi-arabic-pdf-report") !== -1, "Saved HTML file must contain HealthVibe layout");
  assert.ok(savedHtml.indexOf("altibbi-rtl-table") !== -1, "Saved HTML file must contain HealthVibe medical table");
  assert.ok(savedHtml.indexOf("98 %") !== -1, "Saved HTML file must contain SpO2 value");

  var savedJson = JSON.parse(fs.readFileSync(fileRes.jsonFilePath, 'utf8'));
  assert.ok(savedJson.altibbiArabicLayout, "Saved JSON file must contain altibbiArabicLayout");
  assert.strictEqual(savedJson.altibbiArabicLayout.direction, "rtl");
  assert.strictEqual(savedJson.altibbiArabicLayout.vitals.spo2, 98);

  // Clean up
  try {
    fs.unlinkSync(fileRes.htmlFilePath);
    fs.unlinkSync(fileRes.jsonFilePath);
    fs.rmdirSync(tempDir);
  } catch (e) {}
});

// Test 8: Security & Exclusivity - Stranger Denied File Save
runTest("8. saveReportToFile rejects unauthorized stranger patient with ACCESS_DENIED (403)", function() {
  assert.throws(function() {
    backend.saveReportToFile(generatedReport, null, unauthorizedPatient);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });
});

// Test 9: Security & Exclusivity - Owning Patient Allowed File Save
runTest("9. saveReportToFile allows owning patient to save/download certified report", function() {
  var fileRes = backend.saveReportToFile(generatedReport, null, samplePatient);
  assert.strictEqual(fileRes.success, true);
  // Clean up
  try {
    fs.unlinkSync(fileRes.htmlFilePath);
    fs.unlinkSync(fileRes.jsonFilePath);
  } catch (e) {}
});

// Test 10: getReportAltibbiArabicLayout Access Control & Support Role PHI Redaction
runTest("10. getReportAltibbiArabicLayout permits support role with PHI redaction and shields patient identifiers", function() {
  var res = backend.getReportAltibbiArabicLayout(generatedReport.reportRef, supportUser);
  assert.strictEqual(res.security.isSupport, true);
  assert.strictEqual(res.security.patientId, "[REDACTED]");
  assert.strictEqual(res.layout.isSupport, true);
  assert.strictEqual(res.layout.patientName, "[محجوب - دعم فني]");
  assert.strictEqual(res.layout.patientMrn, "[محجوب - دعم فني]");
  assert.strictEqual(res.layout.nationalId, "[محجوب - دعم فني]");
  assert.ok(res.layout.diagnosis.indexOf("[محجوب - دعم فني]") !== -1, "Diagnosis must be masked for support role");
  assert.ok(res.security.tamperState, "Must return tamperState check");
});

// Test 11: Cryptographic Integrity State
runTest("11. verifyReportTamperState validates cryptographic signature of HealthVibe report", function() {
  var tamper = backend.verifyReportTamperState(generatedReport.reportRef);
  assert.strictEqual(tamper.verified, true, "Signature must be cryptographically valid");
  assert.strictEqual(tamper.tamperStatus, "INTEGRITY_VERIFIED");
  assert.ok(tamper.checksum.indexOf("HV-AUTH-") !== -1, "Checksum must have official prefix");
});

// Test 12: Arabic RTL typography & connected ligature validation
runTest("12. Validates typography preservation, non-broken Arabic text, and bidi numbers isolation", function() {
  var html = backend.buildBackendAltibbiArabicSection(generatedReport, false, false);
  assert.ok(html.indexOf('font-family: \'Cairo\', \'Tajawal\', \'Almarai\'') !== -1, "Must use certified Arabic font family");
  assert.ok(html.indexOf('bdi class="altibbi-bidi-ltr"') !== -1, "Must isolate bidi numbers with <bdi> tag");
  assert.ok(html.indexOf('altibbi-connected-text') !== -1, "Must apply ligature preservation class");
  assert.ok(html.indexOf('dir="rtl"') !== -1, "Must enforce dir=rtl");
});

console.log("\n------------------------------------------------------------------");
console.log(" HealthVibe Backend Tests: " + testsPassed + " / " + totalTests + " Passed (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
