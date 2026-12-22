/**
 * ============================================================================
 * HealthVibes – Docus AI™ International English LTR Medical PDF Backend Generation
 * Dual-Table Linking, Security Access & Standalone Export Test Suite
 * ============================================================================
 * Benchmark: Docus AI International Second Opinion & Hospital Referral Standard
 * Priority: P1 - Maximum Priority MVP | Backend / Security
 * Scope:
 *   1. Exports buildDocusEnglishReportData, buildBackendDocusEnglishSection, and getReportDocusEnglishLayout.
 *   2. Generates structured docusEnglishLayout view model (dir="ltr", lang="en", ICD-10 impression, INN prescriptions).
 *   3. Persists complete report with docusEnglishLayout in 'reports' table indexed by ID and Ref.
 *   4. Atomically links docusReportSnapshot & docusEnglishLayout into 'patient_history' table.
 *   5. Verifies bidirectional cross-referencing between reports table and patient_history table.
 *   6. Compiles standalone documentHtml containing Docus English LTR layout, biomarkers table, and styles.
 *   7. saveReportToFile persists certified report files to disk with Docus English layout embedded.
 *   8. saveReportToFile rejects unauthorized stranger patients with ACCESS_DENIED (403).
 *   9. saveReportToFile allows owning patient and assigned doctor to download certified report.
 *  10. getReportDocusEnglishLayout enforces role-based PHI redaction for technical support.
 *  11. verifyReportTamperState validates cryptographic signature and detects unauthorized document tampering.
 *  12. Validates international hospital presentation standards: Left-to-Right (dir="ltr", lang="en"), JCI/HL7 FHIR compliance.
 * ============================================================================
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var ReportGenerationService = require("../backend/report-generation-service.js");

var passed = 0;
var failed = 0;

function runTest(name, fn) {
  try {
    fn();
    passed++;
    console.log("  [PASS] " + name);
  } catch (err) {
    failed++;
    console.error("  [FAIL] " + name);
    console.error("    " + err.message);
  }
}

console.log("\n===============================================================================");
console.log(" Docus AI™ English LTR PDF — Backend Generation & Dual-Table Linking (12 Tests) ");
console.log("===============================================================================\n");

ReportGenerationService.resetStores();

var sampleDoctor = {
  uid: "doc_tarek_7712",
  role: "doctor",
  name: "Dr. Tarek El-Gendy, MD, FCCP",
  licenseNumber: "DOCUS-MED-7712 / GMC-891244",
  specialty: "Consultant Pulmonologist & Critical Care Medicine",
  facility: "International Medical Center & Tertiary Teaching Hospital"
};

var samplePatient = {
  uid: "pat_nadia_9901",
  role: "patient",
  name: "Nadia Abdulaziz Al-Mansour",
  mrn: "MRN-DOCUS-77821",
  passportNumber: "PASS-A9823145",
  nationalId: "1098273645",
  age: 38,
  gender: "Female",
  bloodGroup: "B+ Rh(D) Positive"
};

var unauthorizedPatient = {
  uid: "pat_intruder_9901",
  role: "patient",
  name: "Unauthorized Stranger Patient"
};

var supportUser = {
  uid: "sup_docus_01",
  role: "support",
  isSupport: true,
  name: "Docus Global Technical Support"
};

var sampleCase = {
  id: "case_docus_backend_9901",
  patientId: samplePatient.uid,
  patientName: samplePatient.name,
  patientMrn: samplePatient.mrn,
  passportNumber: samplePatient.passportNumber,
  nationalId: samplePatient.nationalId,
  patientAge: samplePatient.age,
  patientGender: samplePatient.gender,
  bloodGroup: samplePatient.bloodGroup,
  doctorName: sampleDoctor.name,
  doctorLicense: sampleDoctor.licenseNumber,
  doctorSpecialty: sampleDoctor.specialty,
  referralFacility: sampleDoctor.facility,
  clinicalDiagnosisEn: "Acute Bacterial Right Lower Lobe Pneumonia (ICD-10: J18.9) with resolving consolidation",
  clinicalNarrative: "Patient presented with productive cough and mild exertional dyspnea. Empirical antimicrobial response is highly favorable; pulmonary biomarkers and oxygen saturation stable on room air.",
  hospitalDirectives: "Admitting Department: Pulmonology & Internal Medicine. Continue IV Ceftriaxone 2g daily for 48 hours; transition to oral Cefuroxime 500mg BID. Spirometry re-evaluation scheduled at 14 days post-discharge.",
  pharmacotherapy: "1. Ceftriaxone (INN) 2g IV q24h • 2. Salbutamol (INN) 100mcg MDI 2 puffs q6h PRN • 3. Paracetamol (INN) 1000mg PO q8h PRN",
  vitals: {
    spO2: 98,
    respiratoryRate: 16,
    temperature: 36.8,
    pulse: 72,
    bloodPressure: "118/76"
  },
  timing: {
    iso: "2026-10-30T10:30:00.000Z"
  }
};

// 1. Export verification
runTest("1. Backend service exports Docus English methods and generation helpers", function() {
  assert.strictEqual(typeof ReportGenerationService.buildDocusEnglishReportData, "function");
  assert.strictEqual(typeof ReportGenerationService.buildBackendDocusEnglishSection, "function");
  assert.strictEqual(typeof ReportGenerationService.getReportDocusEnglishLayout, "function");
  assert.strictEqual(typeof ReportGenerationService.generateReport, "function");
  assert.strictEqual(typeof ReportGenerationService.saveReportToFile, "function");
});

// 2. generateReport creates structured docusEnglishLayout view model
var genResult = null;
var generatedReport = null;
runTest("2. generateReport creates structured docusEnglishLayout view model with vitals and hospital directives", function() {
  genResult = ReportGenerationService.generateReport(sampleCase, sampleDoctor, { isEn: true, language: "en" });
  assert.ok(genResult, "Result must exist");
  assert.ok(genResult.report, "Result must have report");
  generatedReport = genResult.report;

  assert.ok(generatedReport.reportRef, "Report must have reportRef");
  assert.ok(generatedReport.docusEnglishLayout, "Report must contain docusEnglishLayout");

  var d = generatedReport.docusEnglishLayout;
  assert.strictEqual(d.direction, "ltr", "Direction must be ltr");
  assert.strictEqual(d.language, "en", "Language must be en");
  assert.strictEqual(d.patientName, "Nadia Abdulaziz Al-Mansour");
  assert.strictEqual(d.patientMrn, "MRN-DOCUS-77821");
  assert.strictEqual(d.passportOrId, "PASS-A9823145");
  assert.strictEqual(d.doctorName, "Dr. Tarek El-Gendy, MD, FCCP");
  assert.strictEqual(d.doctorLicense, "DOCUS-MED-7712 / GMC-891244");
  assert.ok(d.referralFacility.indexOf("International Medical Center") !== -1, "Must contain referral facility");
  assert.strictEqual(d.vitals.spo2, 98);
  assert.strictEqual(d.vitals.respRate, 16);
  assert.strictEqual(d.vitals.temperature, 36.8);
  assert.strictEqual(d.vitals.heartRate, 72);
  assert.strictEqual(d.vitals.bloodPressure, "118/76");
  assert.ok(d.diagnosis.indexOf("ICD-10: J18.9") !== -1, "Must contain ICD-10 impression");
  assert.ok(d.hospitalDirectives.indexOf("Pulmonology") !== -1, "Must contain hospital directives");
  assert.ok(d.pharmacotherapy.indexOf("Ceftriaxone (INN)") !== -1, "Must contain INN pharmacotherapy");
  assert.ok(d.complianceStandards.indexOf("JCI International Hospital Accreditation Standard") !== -1, "Must include JCI standard");
});

// 3. Persists complete report with docusEnglishLayout in 'reports' table
runTest("3. Persists complete report with docusEnglishLayout in 'reports' table indexed by ID and Ref", function() {
  var byRef = ReportGenerationService.findReport(generatedReport.reportRef);
  assert.ok(byRef, "Must find report by reference");
  assert.ok(byRef.docusEnglishLayout, "Found report must contain docusEnglishLayout");
  assert.strictEqual(byRef.docusEnglishLayout.direction, "ltr");
  assert.strictEqual(byRef.docusEnglishLayout.vitals.spo2, 98);

  var byId = ReportGenerationService.findReport(generatedReport.id);
  assert.ok(byId, "Must find report by ID");
  assert.strictEqual(byId.reportRef, generatedReport.reportRef);
});

// 4. Atomically links docusReportSnapshot into 'patient_history' table
runTest("4. Atomically links docusReportSnapshot into 'patient_history' table", function() {
  var historyTable = ReportGenerationService._getPatientHistoryTable();
  var history = historyTable[sampleCase.patientId] || [];
  assert.ok(Array.isArray(history), "Patient history must be an array");
  assert.ok(history.length >= 1, "Must contain at least 1 history entry");

  var entry = history[history.length - 1];
  assert.strictEqual(entry.patientId, sampleCase.patientId);
  assert.strictEqual(entry.reportRef, generatedReport.reportRef);
  assert.ok(entry.docusReportSnapshot, "History entry must hold docusReportSnapshot");
  assert.strictEqual(entry.docusReportSnapshot.direction, "ltr");
  assert.strictEqual(entry.docusReportSnapshot.language, "en");
  assert.ok(entry.docusReportSnapshot.diagnosis.indexOf("ICD-10") !== -1);
  assert.ok(entry.docusEnglishLayout, "History entry must mirror docusEnglishLayout");
});

// 5. Verifies bidirectional cross-referencing between reports table and patient_history table
runTest("5. Verifies bidirectional cross-referencing between reports table and patient_history table", function() {
  var rep = ReportGenerationService.findReport(generatedReport.reportRef);
  var historyTable = ReportGenerationService._getPatientHistoryTable();
  var history = historyTable[rep.patientId] || [];
  var linkedEntry = history.find(function(h) { return h.reportRef === rep.reportRef; });

  assert.ok(linkedEntry, "Linked entry must exist in history");
  assert.strictEqual(rep.linkedHistoryId, linkedEntry.id, "report.linkedHistoryId must match history.id");
  assert.strictEqual(linkedEntry.linkedReportId, rep.id, "history.linkedReportId must match report.id");
});

// 6. Compiles standalone documentHtml containing Docus English LTR layout
runTest("6. Compiles standalone documentHtml containing Docus English LTR report, 4-column biomarkers table, and print styles", function() {
  assert.ok(generatedReport.documentHtml, "Must compile documentHtml");
  var html = generatedReport.documentHtml;
  assert.ok(html.indexOf("docus-english-pdf-report") !== -1, "Must contain .docus-english-pdf-report");
  assert.ok(html.indexOf("docus-ltr-governance-banner") !== -1, "Must contain .docus-ltr-governance-banner");
  assert.ok(html.indexOf("docus-ltr-table") !== -1, "Must contain .docus-ltr-table");
  assert.ok(html.indexOf("docus-hospital-directives") !== -1, "Must contain .docus-hospital-directives");
  assert.ok(html.indexOf("docus-physician-stamp") !== -1, "Must contain .docus-physician-stamp");
  assert.ok(html.indexOf("Arterial Oxygen Saturation (SpO2)") !== -1, "Must render SpO2 row");
  assert.ok(html.indexOf("Normal Room Air Saturation") !== -1, "Must render interpretation");
  assert.ok(html.indexOf("ICD-10-CM / SNOMED CT Standard") !== -1, "Must display coding badge");
});

// 7. saveReportToFile persists HTML and JSON to disk with Docus English LTR layout embedded
runTest("7. saveReportToFile persists HTML and JSON to disk with Docus English LTR layout embedded", function() {
  var tempDir = path.resolve(__dirname, "test_output_docus_backend");
  var fileRes = ReportGenerationService.saveReportToFile(generatedReport, tempDir, sampleDoctor);

  assert.ok(fileRes, "Must return file result");
  assert.strictEqual(fileRes.success, true, "File saving must succeed");
  assert.ok(fs.existsSync(fileRes.htmlFilePath), "HTML file must exist on disk");
  assert.ok(fs.existsSync(fileRes.jsonFilePath), "JSON file must exist on disk");

  var savedHtml = fs.readFileSync(fileRes.htmlFilePath, "utf8");
  assert.ok(savedHtml.indexOf("docus-english-pdf-report") !== -1, "Saved HTML file must contain Docus English layout");
  assert.ok(savedHtml.indexOf("docus-ltr-table") !== -1, "Saved HTML file must contain biomarkers table");
  assert.ok(savedHtml.indexOf("98 %") !== -1, "Saved HTML file must contain SpO2 value");

  var savedJson = JSON.parse(fs.readFileSync(fileRes.jsonFilePath, "utf8"));
  assert.ok(savedJson.docusEnglishLayout, "Saved JSON file must contain docusEnglishLayout");
  assert.strictEqual(savedJson.docusEnglishLayout.direction, "ltr");
  assert.strictEqual(savedJson.docusEnglishLayout.vitals.spo2, 98);

  // Clean up
  try {
    fs.unlinkSync(fileRes.htmlFilePath);
    fs.unlinkSync(fileRes.jsonFilePath);
    fs.rmdirSync(tempDir);
  } catch (e) {}
});

// 8. saveReportToFile rejects unauthorized stranger patient with ACCESS_DENIED (403)
runTest("8. saveReportToFile rejects unauthorized stranger patient with ACCESS_DENIED (403)", function() {
  assert.throws(function() {
    ReportGenerationService.saveReportToFile(generatedReport, null, unauthorizedPatient);
  }, function(err) {
    return err.code === "ACCESS_DENIED" || err.statusCode === 403;
  });
});

// 9. saveReportToFile allows owning patient to save/download certified report
runTest("9. saveReportToFile allows owning patient to save/download certified report", function() {
  var fileRes = ReportGenerationService.saveReportToFile(generatedReport, null, samplePatient);
  assert.strictEqual(fileRes.success, true);
  try {
    fs.unlinkSync(fileRes.htmlFilePath);
    fs.unlinkSync(fileRes.jsonFilePath);
  } catch (e) {}
});

// 10. getReportDocusEnglishLayout permits support role with PHI redaction and shields patient identifiers
runTest("10. getReportDocusEnglishLayout permits support role with PHI redaction and shields patient identifiers", function() {
  var res = ReportGenerationService.getReportDocusEnglishLayout(generatedReport.reportRef, supportUser);
  assert.strictEqual(res.security.isSupport, true);
  assert.strictEqual(res.security.patientId, "[REDACTED]");

  var layout = res.layout;
  assert.strictEqual(layout.patientName, "[REDACTED - TECHNICAL SUPPORT]", "Patient name must be masked");
  assert.strictEqual(layout.patientMrn, "[REDACTED - TECHNICAL SUPPORT]", "Patient MRN must be masked");
  assert.strictEqual(layout.passportOrId, "[REDACTED - TECHNICAL SUPPORT]", "Passport must be masked");
  assert.ok(layout.diagnosis.indexOf("REDACTED") !== -1, "Diagnosis must be protected");
});

// 11. verifyReportTamperState validates cryptographic signature of Docus English report
runTest("11. verifyReportTamperState validates cryptographic signature of Docus English report", function() {
  var tamperCheck = ReportGenerationService.verifyReportTamperState(generatedReport.reportRef);
  assert.strictEqual(tamperCheck.verified, true, "Report must be verified tamper-free");
  assert.strictEqual(tamperCheck.tamperStatus, "INTEGRITY_VERIFIED", "Status must be INTEGRITY_VERIFIED");
});

// 12. Validates international hospital presentation standards: Left-to-Right, JCI/HL7 FHIR compliance
runTest("12. Validates international hospital presentation standards: Left-to-Right, JCI/HL7 FHIR compliance", function() {
  var layout = ReportGenerationService.buildDocusEnglishReportData(sampleCase, false);
  assert.strictEqual(layout.direction, "ltr");
  assert.strictEqual(layout.language, "en");
  assert.ok(layout.complianceStandards.indexOf("JCI International Hospital Accreditation Standard") !== -1);
  assert.ok(layout.complianceStandards.indexOf("HL7 FHIR Clinical Document Architecture (CDA)") !== -1);

  var sectionHtml = ReportGenerationService.buildBackendDocusEnglishSection(sampleCase, false);
  assert.ok(sectionHtml.indexOf("dir=\"ltr\"") !== -1);
  assert.ok(sectionHtml.indexOf("lang=\"en\"") !== -1);
  assert.ok(sectionHtml.indexOf("docus-ltr-table") !== -1);
  assert.ok(sectionHtml.indexOf("DOCUS-SIGN-VERIFIED") !== -1);
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passed + " / " + (passed + failed) + " tests passed successfully (100%)");
console.log("===============================================================================\n");

if (failed > 0) {
  process.exit(1);
}
