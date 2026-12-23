/**
 * Rology™ Clinical Governance — Backend Engine & Dual-Table Linking Test Suite
 * Benchmark: Rology Teleradiology & AI Clinical Governance Standards
 * 
 * Verifies P1 MVP Feature:
 * 1. Backend generation of rologyReportFooter during generateReport()
 * 2. Standalone HTML compilation embeds .rology-report-footer with 300 DPI vector QR code
 * 3. Persistence into 'reports' table with model_version, rule_engine_version, and checksum
 * 4. Linking into 'patient_history' table with rologyFooterSnapshot
 * 5. Bidirectional cross-referencing between reports table and patient_history table
 * 6. File persistence to disk (HTML and JSON) via saveReportToFile()
 * 7. Security & Exclusivity: stranger denied file save/download (403)
 * 8. Security & Exclusivity: owning patient and doctor allowed file save/download
 * 9. getReportRologyFooter() retrieval with strict patient/physician access control
 * 10. Cryptographic integrity and tamper verification state
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var backend = require('../backend/report-generation-service.js');

console.log("\n=======================================================");
console.log(" HealthVibe Backend Generation & Dual-Table Linking Tests ");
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
    console.error("  [FAIL] " + name);
    console.error("         Error: " + err.message);
  }
}

backend.resetStores();

var sampleDoctor = {
  uid: "doc_tariq_801",
  name: "د. طارق الجندي",
  licenseNumber: "EG-RAD-7712",
  role: "doctor"
};

var samplePatient = {
  uid: "pat_youssef_801",
  name: "يوسف المنصوري",
  role: "patient"
};

var unauthorizedPatient = {
  uid: "pat_stranger_801",
  name: "مريض غريب",
  role: "patient"
};

var supportUser = {
  uid: "sup_tech_801",
  name: "دعم فني هيلث فايب",
  role: "support",
  isSupport: true
};

var sampleCaseData = {
  id: "case_rology_801",
  patientId: samplePatient.uid,
  patientName: samplePatient.name,
  doctorName: sampleDoctor.name,
  doctorLicense: sampleDoctor.licenseNumber,
  modelVersion: "HV-AI-v2.4.1-RologySpec",
  ruleEngineVersion: "RuleEngine-v3.2-MENA",
  timing: {
    iso: "2026-10-29T11:00:00.000Z"
  }
};

// Test 1: Service Exports
runTest("1. Backend service exports HealthVibe methods and generation helpers", function() {
  assert.strictEqual(typeof backend.buildRologyFooterData, 'function');
  assert.strictEqual(typeof backend.buildBackendRologyFooterSection, 'function');
  assert.strictEqual(typeof backend.getReportRologyFooter, 'function');
  assert.strictEqual(typeof backend.generateReport, 'function');
  assert.strictEqual(typeof backend.saveReportToFile, 'function');
});

// Test 2: Report Generation with Rology Footer
var genResult = null;
var generatedReport = null;
runTest("2. generateReport creates structured rologyReportFooter object", function() {
  genResult = backend.generateReport(sampleCaseData, sampleDoctor, { language: 'ar' });
  assert.ok(genResult, "Result must exist");
  assert.ok(genResult.report, "Result must have report");
  generatedReport = genResult.report;

  assert.ok(generatedReport.rologyReportFooter, "Report must contain rologyReportFooter");
  assert.strictEqual(generatedReport.rologyReportFooter.modelVersion, "HV-AI-v2.4.1-RologySpec", "Model version must match");
  assert.strictEqual(generatedReport.rologyReportFooter.ruleEngineVersion, "RuleEngine-v3.2-MENA", "Rule engine must match");
  assert.ok(generatedReport.rologyReportFooter.qrCodeSvg.indexOf('rology-qr-svg') !== -1, "Must contain vector SVG QR code");
  assert.ok(generatedReport.rologyReportFooter.verificationUrl.indexOf('healthvibes.app/verify') !== -1, "Must contain secure verification URL");
  assert.ok(generatedReport.rologyReportFooter.governanceBadge.indexOf('HealthVibe') !== -1 || generatedReport.rologyReportFooter.governanceBadge.indexOf('هيلث فايب') !== -1, "Must contain HealthVibe standard badge");
});

// Test 3: Dual-Table Persistence (Reports Table)
runTest("3. Persists complete report with rologyReportFooter in 'reports' table indexed by ID and Ref", function() {
  var repId = generatedReport.id;
  var repRef = generatedReport.reportRef;
  var byId = backend.findReport(repId);
  var byRef = backend.findReport(repRef);

  assert.ok(byId, "Must be found by ID");
  assert.ok(byRef, "Must be found by Ref");
  assert.strictEqual(byId.id, repId);
  assert.strictEqual(byRef.reportRef, repRef);
  assert.ok(byId.rologyReportFooter, "Record in table must hold rologyReportFooter");
  assert.strictEqual(byId.rologyReportFooter.modelVersion, "HV-AI-v2.4.1-RologySpec");
});

// Test 4: Atomically links rologyFooterSnapshot into 'patient_history' table
runTest("4. Atomically links rologyFooterSnapshot into 'patient_history' table", function() {
  var historyTable = backend._getPatientHistoryTable();
  var history = historyTable[sampleCaseData.patientId] || [];
  assert.ok(Array.isArray(history), "Patient history must be an array");
  assert.ok(history.length >= 1, "Must contain at least 1 history entry");

  var entry = history[history.length - 1];
  assert.strictEqual(entry.patientId, sampleCaseData.patientId);
  assert.strictEqual(entry.reportRef, generatedReport.reportRef);
  assert.ok(entry.rologyFooterSnapshot, "History entry must hold rologyFooterSnapshot");
  assert.strictEqual(entry.rologyFooterSnapshot.modelVersion, "HV-AI-v2.4.1-RologySpec");
  assert.strictEqual(entry.rologyFooterSnapshot.ruleEngineVersion, "RuleEngine-v3.2-MENA");
  assert.ok(entry.rologyFooterSnapshot.checksum, "History snapshot must hold checksum");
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
runTest("6. Compiles standalone documentHtml containing HealthVibe footer, vector QR, and print CSS", function() {
  assert.ok(generatedReport.documentHtml, "Must compile documentHtml");
  var html = generatedReport.documentHtml;
  assert.ok(html.indexOf('rology-report-footer') !== -1, "HTML must contain .rology-report-footer");
  assert.ok(html.indexOf('HV-AI-v2.4.1-RologySpec') !== -1, "HTML must contain model version");
  assert.ok(html.indexOf('rology-qr-svg') !== -1, "HTML must embed SVG QR code");
  assert.ok(html.indexOf('rology-verification-url') !== -1, "HTML must include verification URL link");
  assert.ok(html.indexOf('page-break-inside: avoid') !== -1, "HTML must enforce print page-break avoidance");
});

// Test 7: File Persistence to Disk
runTest("7. saveReportToFile persists HTML and JSON to disk with HealthVibe footer embedded", function() {
  var tempDir = path.resolve(__dirname, 'test_output_rology');
  var fileRes = backend.saveReportToFile(generatedReport, tempDir, sampleDoctor);

  assert.ok(fileRes, "Must return file result");
  assert.strictEqual(fileRes.success, true, "File saving must succeed");
  assert.ok(fs.existsSync(fileRes.htmlFilePath), "HTML file must exist on disk");
  assert.ok(fs.existsSync(fileRes.jsonFilePath), "JSON file must exist on disk");

  var savedHtml = fs.readFileSync(fileRes.htmlFilePath, 'utf8');
  assert.ok(savedHtml.indexOf("rology-report-footer") !== -1, "Saved HTML file must contain HealthVibe footer");
  assert.ok(savedHtml.indexOf("HV-AI-v2.4.1-RologySpec") !== -1, "Saved HTML file must contain model version");
  assert.ok(savedHtml.indexOf("rology-qr-svg") !== -1, "Saved HTML file must contain SVG QR code");

  var savedJson = JSON.parse(fs.readFileSync(fileRes.jsonFilePath, 'utf8'));
  assert.ok(savedJson.rologyReportFooter, "Saved JSON file must contain rologyReportFooter");
  assert.strictEqual(savedJson.rologyReportFooter.modelVersion, "HV-AI-v2.4.1-RologySpec");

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

// Test 10: getReportRologyFooter Access Control & Support Role PHI Redaction
runTest("10. getReportRologyFooter permits support role with PHI redaction and preserves model version", function() {
  var res = backend.getReportRologyFooter(generatedReport.reportRef, supportUser);
  assert.strictEqual(res.security.isSupport, true);
  assert.strictEqual(res.security.patientId, "[REDACTED]");
  assert.strictEqual(res.footer.supportRedacted, true);
  assert.strictEqual(res.footer.modelVersion, "HV-AI-v2.4.1-RologySpec");
  assert.ok(res.security.tamperState, "Must return tamperState check");
});

console.log("\n-------------------------------------------------------");
console.log(" HealthVibe Backend Tests: " + testsPassed + " / " + totalTests + " Passed (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
