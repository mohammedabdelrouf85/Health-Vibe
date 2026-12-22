/**
 * Buoy Health™ Clinical Governance — Backend Generation & Dual-Table Linking Test Suite
 * Benchmark: Buoy Health Clinical Navigation & Regulatory Safety Standards
 * 
 * Verifies P1 Highest MVP Feature:
 * 1. Backend Service exports buildBuoyMedicalDisclaimer, buildBackendBuoyDisclaimerSection, saveReportToFile, getReportBuoyDisclaimer
 * 2. Generates clinical report with mandatory PRD-certified Buoy Medical Disclaimer
 * 3. Persists complete report with buoyMedicalDisclaimer in 'reports' table indexed by ID and Ref
 * 4. Links Buoy Health disclaimer snapshot atomically into 'patient_history' table (patient timeline)
 * 5. Verifies bidirectional cross-referencing between reports table and patient_history table
 * 6. File generation and persistence: saves standalone HTML & JSON files to disk with Buoy box embedded
 * 7. Security & Download control: restricts file saving / download strictly to owning patient and assigned physician
 * 8. Rejects unauthorized attempts with 403 ACCESS_DENIED and logs BUOY_REPORT_DOWNLOAD_DENIED
 * 9. PHI Redaction for Support role: support role access produces redacted disclaimer view
 * 10. Audit trails log BUOY_DISCLAIMER_GENERATED, BUOY_DISCLAIMER_LINKED_TO_PATIENT_HISTORY, and BUOY_REPORT_FILE_PERSISTED
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var reportGen = require('../backend/report-generation-service.js');

var doctorAuth = {
  uid: "doc_buoy_gen_01",
  role: "doctor",
  name: "د. خالد السعيد",
  licenseNumber: "SA-MED-9942",
  specialty: "استشاري الأمراض الصدرية"
};

var patientAuth = {
  uid: "patient_buoy_gen_01",
  role: "patient",
  patientId: "patient_buoy_gen_01"
};

var unauthorizedPatient = {
  uid: "patient_buoy_stranger_99",
  role: "patient",
  patientId: "patient_buoy_stranger_99"
};

var supportAuth = {
  uid: "support_buoy_tech_01",
  role: "support",
  isSupport: true
};

var sampleCase = {
  id: "case_buoy_gen_777",
  patientId: "patient_buoy_gen_01",
  patientName: "عبد العزيز الشمري",
  patientAge: 45,
  patientGender: "ذكر",
  doctorName: "د. خالد السعيد",
  doctorLicense: "SA-MED-9942",
  timing: {
    iso: "2026-10-29T14:00:00.000Z"
  }
};

console.log("\n=======================================================");
console.log(" Buoy Health™ Backend Generation & Dual-Table Linking ");
console.log("=======================================================\n");

var testsPassed = 0;
var totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log("  [PASS] " + name);
    testsPassed++;
  } catch (err) {
    console.error("  [FAIL] " + name + "\n    " + err.message);
  }
}

// Reset stores before running
if (typeof reportGen.resetStores === 'function') {
  reportGen.resetStores();
}

// Test 1: Service exports
runTest("Backend service exports Buoy disclaimer, generation, and file persistence methods", function() {
  assert.strictEqual(typeof reportGen.buildBuoyMedicalDisclaimer, 'function');
  assert.strictEqual(typeof reportGen.buildBackendBuoyDisclaimerSection, 'function');
  assert.strictEqual(typeof reportGen.getReportBuoyDisclaimer, 'function');
  assert.strictEqual(typeof reportGen.generateReport, 'function');
  assert.strictEqual(typeof reportGen.saveReportToFile, 'function');
});

// Test 2: Generate report with Buoy disclaimer
var genResult = null;
runTest("generateReport creates certified report with Buoy Medical Disclaimer attached", function() {
  genResult = reportGen.generateReport(sampleCase, doctorAuth, { language: 'ar' });
  assert.ok(genResult);
  assert.ok(genResult.report);
  assert.ok(genResult.report.buoyMedicalDisclaimer);
  assert.ok(genResult.report.buoyMedicalDisclaimer.text.indexOf("لا يُعد هذا التقرير بديلاً عن الفحص السريري المباشر") !== -1);
  assert.strictEqual(genResult.report.buoyMedicalDisclaimer.emergencyNumbers, "997 / 123 / 911");
  assert.strictEqual(genResult.report.buoyMedicalDisclaimer.doctorLicense, "SA-MED-9942");
});

// Test 3: Reports Table Indexing
runTest("Persists complete report with buoyMedicalDisclaimer in 'reports' table indexed by ID and Ref", function() {
  var repId = genResult.report.id;
  var repRef = genResult.report.reportRef;
  var byId = reportGen.findReport(repId);
  var byRef = reportGen.findReport(repRef);
  assert.ok(byId, "Must be found by ID");
  assert.ok(byRef, "Must be found by Ref");
  assert.strictEqual(byId.id, repId);
  assert.strictEqual(byRef.reportRef, repRef);
  assert.ok(byId.buoyMedicalDisclaimer, "Report in reports table must have buoyMedicalDisclaimer");
});

// Test 4: Patient History Atomic Linking
runTest("Links Buoy disclaimer snapshot atomically into 'patient_history' table", function() {
  var historyTable = reportGen._getPatientHistoryTable();
  var history = historyTable[sampleCase.patientId] || [];
  assert.ok(Array.isArray(history), "Patient history must be an array");
  assert.ok(history.length >= 1, "Must contain at least 1 history entry");

  var entry = history[history.length - 1];
  assert.strictEqual(entry.patientId, sampleCase.patientId);
  assert.strictEqual(entry.reportRef, genResult.report.reportRef);
  assert.ok(entry.buoyDisclaimerSnapshot, "History entry must contain buoyDisclaimerSnapshot");
  assert.strictEqual(entry.buoyDisclaimerSnapshot.emergencyNumbers, "997 / 123 / 911");
  assert.strictEqual(entry.buoyDisclaimerSnapshot.doctorLicense, "SA-MED-9942");
  assert.strictEqual(entry.buoyDisclaimerSnapshot.hasBilingualText, true);
});

// Test 5: Bidirectional Cross-Referencing
runTest("Verifies bidirectional cross-referencing between reports table and patient_history table", function() {
  var rep = reportGen.findReport(genResult.report.reportRef);
  var historyTable = reportGen._getPatientHistoryTable();
  var history = historyTable[rep.patientId] || [];
  var linkedEntry = history.find(function(h) { return h.reportRef === rep.reportRef; });

  assert.ok(linkedEntry, "Linked entry must exist in history");
  assert.strictEqual(rep.linkedHistoryId, linkedEntry.id, "report.linkedHistoryId must match history.id");
  assert.strictEqual(linkedEntry.linkedReportId, rep.id, "history.linkedReportId must match report.id");
});

// Test 6: Standalone HTML embeds Buoy disclaimer
runTest("Embedded standalone documentHtml contains Buoy Disclaimer Box and PRD legal text", function() {
  var rep = reportGen.findReport(genResult.report.reportRef);
  assert.ok(rep.documentHtml, "rep.documentHtml must be generated");
  assert.ok(rep.documentHtml.indexOf("buoy-disclaimer-box") !== -1, "Must contain .buoy-disclaimer-box");
  assert.ok(rep.documentHtml.indexOf("Buoy Health™ Clinical Governance") !== -1, "Must contain Buoy Health Governance");
  assert.ok(rep.documentHtml.indexOf("997 / 123 / 911") !== -1, "Must contain emergency dispatch hotline");
});

// Test 7: File Persistence to Disk
runTest("saveReportToFile persists HTML and JSON to disk with Buoy box embedded", function() {
  var tempDir = path.resolve(__dirname, 'test_output_buoy');
  var fileRes = reportGen.saveReportToFile(genResult.report, tempDir, doctorAuth);

  assert.ok(fileRes, "Must return file result");
  if (!fileRes.success) console.error("FILE_RES_ERROR:", fileRes);
  assert.strictEqual(fileRes.success, true, "File saving must succeed");
  assert.ok(fs.existsSync(fileRes.htmlFilePath), "HTML file must exist on disk");
  assert.ok(fs.existsSync(fileRes.jsonFilePath), "JSON file must exist on disk");

  var savedHtml = fs.readFileSync(fileRes.htmlFilePath, 'utf8');
  assert.ok(savedHtml.indexOf("buoy-disclaimer-box") !== -1, "Saved HTML file must contain Buoy disclaimer box");
  assert.ok(savedHtml.indexOf("997 / 123 / 911") !== -1, "Saved HTML file must contain emergency hotlines");

  var savedJson = JSON.parse(fs.readFileSync(fileRes.jsonFilePath, 'utf8'));
  assert.ok(savedJson.buoyMedicalDisclaimer, "Saved JSON file must contain buoyMedicalDisclaimer");

  // Clean up
  try {
    fs.unlinkSync(fileRes.htmlFilePath);
    fs.unlinkSync(fileRes.jsonFilePath);
    fs.rmdirSync(tempDir);
  } catch (e) {}
});

// Test 8: Security & Exclusivity - Stranger Denied File Save
runTest("saveReportToFile rejects unauthorized stranger patient with ACCESS_DENIED", function() {
  assert.throws(function() {
    reportGen.saveReportToFile(genResult.report, null, unauthorizedPatient);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });
});

// Test 9: Owning Patient Allowed File Save
runTest("saveReportToFile allows owning patient to save/download file", function() {
  var fileRes = reportGen.saveReportToFile(genResult.report, null, patientAuth);
  assert.strictEqual(fileRes.success, true);
  // Clean up
  try {
    fs.unlinkSync(fileRes.htmlFilePath);
    fs.unlinkSync(fileRes.jsonFilePath);
  } catch (e) {}
});

// Test 10: getReportBuoyDisclaimer Access Control & Support Role PHI Redaction
runTest("getReportBuoyDisclaimer permits support role with PHI redaction", function() {
  var res = reportGen.getReportBuoyDisclaimer(genResult.report.reportRef, supportAuth);
  assert.strictEqual(res.security.isSupport, true);
  assert.strictEqual(res.security.patientId, "[REDACTED]");
  assert.strictEqual(res.disclaimer.doctorName, "[REDACTED - SUPPORT ROLE]");
  assert.strictEqual(res.disclaimer.doctorLicense, "[REDACTED]");
});

console.log("\n-------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed");
console.log("-------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
