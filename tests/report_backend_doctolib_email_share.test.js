/**
 * Test Suite #76: Doctolib™ Secure Clinical Email Notification & Encrypted Dispatch — Backend Generation
 * Benchmark: Doctolib (Secure Clinical Email Notification & Encrypted Dispatch Standard upon Physician Approval)
 * Priority: P1 - Highest Priority MVP | Backend / Security | Backend Generation & Linking
 * 
 * Verifies:
 * 1. DOCTOLIB-BE-01: Backend service exports Doctolib methods
 * 2. DOCTOLIB-BE-02: generateReport constructs structured doctolibEmailShare upon doctor certification
 * 3. DOCTOLIB-BE-03: Persists complete report with doctolibEmailShare in reports table indexed by ID and Ref
 * 4. DOCTOLIB-BE-04: Atomically links doctolibEmailShareSnapshot into patient_history database table
 * 5. DOCTOLIB-BE-05: Verifies bidirectional cross-referencing between reports table and patient_history table
 * 6. DOCTOLIB-BE-06: Compiles standalone documentHtml containing Doctolib™ email notification card and CTA
 * 7. DOCTOLIB-BE-07: dispatchDoctolibEmailShare generates time-limited 72h token link upon doctor certification
 * 8. DOCTOLIB-BE-08: getPatientDoctolibEmailShares retrieves active shares for authorized patient or doctor
 * 9. DOCTOLIB-BE-09: Rejects unauthorized cross-patient query attempts with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
 * 10. DOCTOLIB-BE-10: Rejects unauthenticated dispatch or queries with 401 AUTHENTICATION_REQUIRED
 * 11. DOCTOLIB-BE-11: Technical support role enforces PHI shielding ([REDACTED - TECHNICAL SUPPORT])
 * 12. DOCTOLIB-BE-12: verifyAndAccessDoctolibShareToken validates active tokens and detects expired links (72h)
 * 13. DOCTOLIB-BE-13: Full non-repudiation audit trail logs all dispatch and access events
 */

var assert = require("assert");
var ReportGenerationService = require("../backend/report-generation-service.js");

var totalTests = 13;
var testsPassed = 0;

console.log("===============================================================================");
console.log(" HealthVibe Secure Clinical Email Notification & Dispatch — Backend Tests");
console.log(" Benchmark: HealthVibe | Priority: P1 MVP Backend Generation & Table Linking");
console.log("===============================================================================\n");

function runTest(testNum, testName, testFn) {
  try {
    testFn();
    testsPassed++;
    console.log("  [PASS] " + testNum + ": " + testName);
  } catch (err) {
    console.error("  [FAIL] " + testNum + ": " + testName);
    console.error("         Error: " + err.message);
  }
}

var patientA = {
  uid: "pat_doctolib_001",
  id: "pat_doctolib_001",
  role: "patient",
  name: "Karim Mansoor",
  email: "karim.mansoor@example.com",
  mrn: "DOC-MRN-44910"
};

var patientB = {
  uid: "pat_doctolib_002",
  id: "pat_doctolib_002",
  role: "patient",
  name: "Nouran Al-Sayed",
  email: "nouran.sayed@example.com"
};

var doctorAuth = {
  uid: "doc_jenkins_881",
  id: "doc_jenkins_881",
  role: "doctor",
  name: "Dr. Sarah Jenkins, MD",
  specialty: "Consultant Pulmonologist & Critical Care"
};

var supportAuth = {
  uid: "supp_tech_901",
  id: "supp_tech_901",
  role: "support",
  name: "Technical Support Staff"
};

// 1. DOCTOLIB-BE-01: Exports verification
runTest("DOCTOLIB-BE-01", "Backend service exports all HealthVibe dispatch & query methods", function() {
  assert.strictEqual(typeof ReportGenerationService.buildDoctolibEmailShareReportData, "function");
  assert.strictEqual(typeof ReportGenerationService.buildBackendDoctolibEmailShareSection, "function");
  assert.strictEqual(typeof ReportGenerationService.dispatchDoctolibEmailShare, "function");
  assert.strictEqual(typeof ReportGenerationService.getPatientDoctolibEmailShares, "function");
  assert.strictEqual(typeof ReportGenerationService.savePatientDoctolibEmailShare, "function");
  assert.strictEqual(typeof ReportGenerationService.verifyAndAccessDoctolibShareToken, "function");
  assert.strictEqual(typeof ReportGenerationService.generateDoctolibEncryptedToken, "function");
  assert.strictEqual(typeof ReportGenerationService.sanitizeDoctolibBackendText, "function");
});

// 2. DOCTOLIB-BE-02: generateReport constructs doctolibEmailShare
var generatedReportResult = null;
runTest("DOCTOLIB-BE-02", "generateReport constructs structured doctolibEmailShare object", function() {
  var caseData = {
    id: "case_doctolib_beta_01",
    patientId: patientA.id,
    patientName: patientA.name,
    patientMrn: patientA.mrn,
    recipientEmail: patientA.email,
    summary: "Asthma annual clinical checkup and spirometry certification",
    assignedDoctorId: doctorAuth.id
  };

  generatedReportResult = ReportGenerationService.generateReport(caseData, doctorAuth, { isEn: false });
  assert(generatedReportResult && generatedReportResult.success, "generateReport must return success: true");

  var rep = generatedReportResult.report;
  assert(rep.doctolibEmailShare, "Report must contain doctolibEmailShare property");
  assert.strictEqual(rep.doctolibEmailShare.recipientEmail, patientA.email);
  assert.strictEqual(rep.doctolibEmailShare.expiresInHours, 72);
  assert.strictEqual(rep.doctolibEmailShare.status, "not_sent");
  assert(rep.doctolibEmailShare.downloadUrl.indexOf("token=") !== -1, "Must contain tokenized download URL");
});

// 3. DOCTOLIB-BE-03: Persists report in reports table
runTest("DOCTOLIB-BE-03", "Persists complete report with doctolibEmailShare in reports table", function() {
  var repId = generatedReportResult.report.id;
  var repRef = generatedReportResult.report.reportRef;

  var fetchedById = ReportGenerationService.findReport(repId);
  assert(fetchedById, "Report must be findable by ID in reports table");
  assert(fetchedById.doctolibEmailShare, "Persisted report must retain doctolibEmailShare");

  var fetchedByRef = ReportGenerationService.findReport(repRef);
  assert(fetchedByRef, "Report must be findable by Ref in reports table");
  assert.strictEqual(fetchedByRef.doctolibEmailShare.shareId, generatedReportResult.report.doctolibEmailShare.shareId);
});

// 4. DOCTOLIB-BE-04: Links doctolibEmailShareSnapshot into patient_history table
runTest("DOCTOLIB-BE-04", "Atomically links doctolibEmailShareSnapshot into patient_history table", function() {
  var historyEntry = generatedReportResult.historyEntry;
  assert(historyEntry, "Patient history entry must exist in generation result");
  assert(historyEntry.doctolibEmailShareSnapshot, "History entry must contain doctolibEmailShareSnapshot");
  assert.strictEqual(historyEntry.doctolibEmailShareSnapshot.recipientEmail, patientA.email);
  assert.strictEqual(historyEntry.doctolibEmailShareSnapshot.expiresInHours, 72);
  assert.strictEqual(historyEntry.doctolibEmailShareSnapshot.status, "not_sent");
});

// 5. DOCTOLIB-BE-05: Bidirectional cross-referencing
runTest("DOCTOLIB-BE-05", "Verifies bidirectional cross-referencing between reports and patient_history", function() {
  var rep = generatedReportResult.report;
  var hist = generatedReportResult.historyEntry;

  assert.strictEqual(hist.linkedReportId, rep.id, "linkedReportId must equal report.id");
  assert.strictEqual(hist.reportRef, rep.reportRef, "reportRef in history must match reportRef");
  assert.strictEqual(hist.doctolibEmailShareSnapshot.shareId, rep.doctolibEmailShare.shareId);
});

// 6. DOCTOLIB-BE-06: Compiles standalone documentHtml
runTest("DOCTOLIB-BE-06", "Compiles standalone documentHtml containing HealthVibe email notification card", function() {
  var html = generatedReportResult.report.documentHtml;
  assert(html, "documentHtml must be generated");
  assert(html.indexOf("doctolib-email-section") !== -1, "documentHtml must include doctolib-email-section");
  assert(html.indexOf("doctolib-header-banner") !== -1, "documentHtml must include doctolib-header-banner");
  assert(html.indexOf("doctolib-download-btn") !== -1 || html.indexOf("doctolib-download-cta") !== -1, "documentHtml must include download button");
  assert(html.indexOf("doctolib-zero-phi-notice") !== -1, "documentHtml must include zero PHI notice");
  assert(html.indexOf("doctolib-expiry-pill") !== -1, "documentHtml must include expiry pill");
});

// 7. DOCTOLIB-BE-07: dispatchDoctolibEmailShare
runTest("DOCTOLIB-BE-07", "dispatchDoctolibEmailShare generates time-limited 72h token link upon certification", function() {
  var dispatchPayload = {
    reportId: "REP-DOC-9921",
    patientId: patientA.id,
    recipientEmail: "karim.dispatch@example.com",
    doctorName: "Dr. Sarah Jenkins, MD",
    doctorSpecialty: "Consultant Pulmonologist",
    expiresInHours: 72
  };

  var res = ReportGenerationService.dispatchDoctolibEmailShare(dispatchPayload, doctorAuth, { isEn: true });
  assert(res && res.success, "dispatchDoctolibEmailShare must succeed");
  assert(res.shareId, "Must return shareId");
  assert(res.downloadUrl, "Must return downloadUrl");
  assert(res.downloadUrl.indexOf("token=enc_") !== -1, "Download link must contain encrypted token enc_");
  assert.strictEqual(res.share.expiresInHours, 72);
});

// 8. DOCTOLIB-BE-08: getPatientDoctolibEmailShares
runTest("DOCTOLIB-BE-08", "getPatientDoctolibEmailShares retrieves active shares for authorized patient or doctor", function() {
  var patientRes = ReportGenerationService.getPatientDoctolibEmailShares(patientA.id, patientA);
  assert(patientRes && patientRes.shares, "Patient must retrieve their shares");
  assert(patientRes.shares.length > 0, "Must have shares");

  var doctorRes = ReportGenerationService.getPatientDoctolibEmailShares(patientA.id, doctorAuth);
  assert(doctorRes && doctorRes.shares.length > 0, "Assigned doctor must retrieve patient shares");
});

// 9. DOCTOLIB-BE-09: Cross-patient rejection with 403
runTest("DOCTOLIB-BE-09", "Rejects unauthorized cross-patient query attempts with 403 FORBIDDEN", function() {
  var rejected = false;
  try {
    ReportGenerationService.getPatientDoctolibEmailShares(patientA.id, patientB);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(rejected, true, "Cross-patient query must be rejected with 403");
});

// 10. DOCTOLIB-BE-10: Unauthenticated query rejection with 401
runTest("DOCTOLIB-BE-10", "Rejects unauthenticated dispatch or queries with 401 AUTHENTICATION_REQUIRED", function() {
  var rejected = false;
  try {
    ReportGenerationService.getPatientDoctolibEmailShares(patientA.id, null);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert.strictEqual(rejected, true, "Unauthenticated call must be rejected with 401");
});

// 11. DOCTOLIB-BE-11: Support role PHI shielding
runTest("DOCTOLIB-BE-11", "Technical support role enforces PHI shielding ([REDACTED - TECHNICAL SUPPORT])", function() {
  var supportRes = ReportGenerationService.getPatientDoctolibEmailShares(patientA.id, supportAuth);
  assert(supportRes && supportRes.isSupport, "isSupport flag must be true");
  assert(supportRes.shares.length > 0, "Must return shares");

  var share = supportRes.shares[0];
  assert.strictEqual(share.recipientEmail, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(share.downloadUrl, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(share.token, "[REDACTED - TECHNICAL SUPPORT]");
});

// 12. DOCTOLIB-BE-12: Token validation & expiration check
runTest("DOCTOLIB-BE-12", "verifyAndAccessDoctolibShareToken validates active tokens and detects expired links", function() {
  // 1. Active token
  var activeToken = "enc_active_test_token_1234567890123456";
  ReportGenerationService.savePatientDoctolibEmailShare(patientA.id, {
    shareId: "DSH-ACTIVE-01",
    token: activeToken,
    expiresInHours: 72,
    status: "delivered"
  }, doctorAuth);

  var activeRes = ReportGenerationService.verifyAndAccessDoctolibShareToken(activeToken, doctorAuth);
  assert.strictEqual(activeRes.allowed, true);
  assert.strictEqual(activeRes.code, "TOKEN_VALID");

  // 2. Expired token
  var expiredToken = "enc_expired_test_token_1234567890123456";
  var pastDate = new Date(Date.now() - 3600 * 1000).toISOString();
  ReportGenerationService.savePatientDoctolibEmailShare(patientA.id, {
    shareId: "DSH-EXPIRED-01",
    token: expiredToken,
    expiresInHours: -1,
    expiryDate: pastDate,
    status: "expired"
  }, doctorAuth);

  var expiredRes = ReportGenerationService.verifyAndAccessDoctolibShareToken(expiredToken, doctorAuth);
  assert.strictEqual(expiredRes.allowed, false);
  assert.strictEqual(expiredRes.code, "LINK_EXPIRED");
});

// 13. DOCTOLIB-BE-13: Audit logging verification
runTest("DOCTOLIB-BE-13", "Full non-repudiation audit trail logs all dispatch and access events", function() {
  var events = ReportGenerationService._getReportSecurityAuditEvents();
  var types = events.map(function(e) { return e.eventType; });

  assert(types.indexOf("DOCTOLIB_EMAIL_SHARE_GENERATED") !== -1, "Must log DOCTOLIB_EMAIL_SHARE_GENERATED");
  assert(types.indexOf("DOCTOLIB_EMAIL_SHARE_LINKED_TO_PATIENT_HISTORY") !== -1, "Must log DOCTOLIB_EMAIL_SHARE_LINKED_TO_PATIENT_HISTORY");
  assert(types.indexOf("DOCTOLIB_EMAIL_SHARE_DISPATCHED") !== -1, "Must log DOCTOLIB_EMAIL_SHARE_DISPATCHED");
  assert(types.indexOf("DOCTOLIB_EMAIL_SHARE_QUERIED") !== -1, "Must log DOCTOLIB_EMAIL_SHARE_QUERIED");
  assert(types.indexOf("DOCTOLIB_EMAIL_SHARE_ACCESS_DENIED") !== -1, "Must log DOCTOLIB_EMAIL_SHARE_ACCESS_DENIED");
  assert(types.indexOf("DOCTOLIB_SUPPORT_PHI_REDACTED_ACCESS") !== -1, "Must log DOCTOLIB_SUPPORT_PHI_REDACTED_ACCESS");
  assert(types.indexOf("DOCTOLIB_LINK_ACCESSED") !== -1, "Must log DOCTOLIB_LINK_ACCESSED");
  assert(types.indexOf("DOCTOLIB_LINK_ACCESS_EXPIRED") !== -1, "Must log DOCTOLIB_LINK_ACCESS_EXPIRED");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed === totalTests) {
  process.exit(0);
} else {
  process.exit(1);
}
