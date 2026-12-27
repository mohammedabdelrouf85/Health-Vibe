/**
 * Test Suite #86: Kry™ Official Secure Clinical SMS Notification & Short Link Dispatch — Backend Generation
 * Benchmark: Kry (Livi — European Telehealth Standard, Zero-PHI / BankID / 2FA Multi-Factor Security)
 * Priority: P1 - Highest Priority MVP | Backend / Security | Backend Generation & Table Linking
 * 
 * Verifies:
 * 1. KRY-BE-01: Backend service exports all Kry dispatch & query methods
 * 2. KRY-BE-02: generateReport constructs structured krySmsShare upon doctor certification
 * 3. KRY-BE-03: Persists complete report with krySmsShare in reports table indexed by ID and Ref
 * 4. KRY-BE-04: Atomically links krySmsShareSnapshot into patient_history database table
 * 5. KRY-BE-05: Verifies bidirectional cross-referencing between reports table and patient_history table
 * 6. KRY-BE-06: Compiles standalone documentHtml containing Kry SMS notification card and CTA
 * 7. KRY-BE-07: dispatchKrySmsShare generates time-limited 72h token link and short link
 * 8. KRY-BE-08: getPatientKrySmsShares retrieves active shares for authorized patient or doctor
 * 9. KRY-BE-09: Rejects unauthorized cross-patient query attempts with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
 * 10. KRY-BE-10: Rejects unauthenticated dispatch or queries with 401 AUTHENTICATION_REQUIRED
 * 11. KRY-BE-11: Technical support role enforces PHI shielding ([REDACTED - TECHNICAL SUPPORT])
 * 12. KRY-BE-12: verifyAndAccessKryShareToken validates active tokens and detects expired links (72h)
 * 13. KRY-BE-13: Full non-repudiation audit trail logs all dispatch and access events
 */

var assert = require("assert");
var ReportGenerationService = require("../backend/report-generation-service.js");

var totalTests = 13;
var testsPassed = 0;

console.log("===============================================================================");
console.log(" HealthVibe Secure Clinical SMS Notification & Dispatch — Backend Tests");
console.log(" Benchmark: HealthVibe (European Telehealth Standard) | Priority: P1 MVP Generation & Linking");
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
  uid: "pat_kry_001",
  id: "pat_kry_001",
  role: "patient",
  name: "Elin Lindqvist",
  phone: "+46 70 123 4567",
  mrn: "KRY-MRN-44012"
};

var patientB = {
  uid: "pat_kry_002",
  id: "pat_kry_002",
  role: "patient",
  name: "Lars Bergstrom",
  phone: "+46 70 987 6543"
};

var doctorAuth = {
  uid: "doc_lindberg_771",
  id: "doc_lindberg_771",
  role: "doctor",
  name: "Dr. Henrik Lindberg, MD",
  specialty: "Specialist General Medicine & Family Practice"
};

var supportAuth = {
  uid: "supp_tech_901",
  id: "supp_tech_901",
  role: "support",
  name: "Technical Support Staff"
};

// 1. KRY-BE-01: Exports verification
runTest("KRY-BE-01", "Backend service exports all HealthVibe dispatch & query methods", function() {
  assert.strictEqual(typeof ReportGenerationService.buildKrySmsShareReportData, "function");
  assert.strictEqual(typeof ReportGenerationService.buildBackendKrySmsShareSection, "function");
  assert.strictEqual(typeof ReportGenerationService.dispatchKrySmsShare, "function");
  assert.strictEqual(typeof ReportGenerationService.getPatientKrySmsShares, "function");
  assert.strictEqual(typeof ReportGenerationService.savePatientKrySmsShare, "function");
  assert.strictEqual(typeof ReportGenerationService.verifyAndAccessKryShareToken, "function");
  assert.strictEqual(typeof ReportGenerationService.generateKryEncryptedToken, "function");
  assert.strictEqual(typeof ReportGenerationService.sanitizeKryBackendText, "function");
});

// 2. KRY-BE-02: generateReport constructs structured krySmsShare
var generatedReportResult = null;
runTest("KRY-BE-02", "generateReport constructs structured krySmsShare object upon doctor certification", function() {
  var caseData = {
    id: "case_kry_beta_01",
    patientId: patientA.id,
    patientName: patientA.name,
    patientMrn: patientA.mrn,
    recipientPhone: patientA.phone,
    summary: "Annual digital telehealth evaluation and secure SMS notification",
    assignedDoctorId: doctorAuth.id
  };

  generatedReportResult = ReportGenerationService.generateReport(caseData, doctorAuth, { isEn: false });
  assert(generatedReportResult && generatedReportResult.success, "generateReport must return success: true");

  var rep = generatedReportResult.report;
  assert(rep.krySmsShare, "Report must contain krySmsShare property");
  assert.strictEqual(rep.krySmsShare.recipientPhone, patientA.phone);
  assert.strictEqual(rep.krySmsShare.expiresInHours, 72);
  assert.strictEqual(rep.krySmsShare.status, "not_sent");
  assert(rep.krySmsShare.downloadUrl.indexOf("token=kry_") !== -1, "Must contain tokenized download URL with kry_");
  assert(rep.krySmsShare.shortLink.indexOf("https://healthvibes.app/verify?s=") !== -1, "Must contain HealthVibe secure short link");
});

// 3. KRY-BE-03: Persists complete report with krySmsShare in reports table
runTest("KRY-BE-03", "Persists complete report with krySmsShare in reports table", function() {
  var repId = generatedReportResult.report.id;
  var repRef = generatedReportResult.report.reportRef;

  var fetchedById = ReportGenerationService.findReport(repId);
  assert(fetchedById, "Report must be findable by ID in reports table");
  assert(fetchedById.krySmsShare, "Persisted report must retain krySmsShare");

  var fetchedByRef = ReportGenerationService.findReport(repRef);
  assert(fetchedByRef, "Report must be findable by Ref in reports table");
  assert.strictEqual(fetchedByRef.krySmsShare.shareId, generatedReportResult.report.krySmsShare.shareId);
});

// 4. KRY-BE-04: Atomically links krySmsShareSnapshot into patient_history table
runTest("KRY-BE-04", "Atomically links krySmsShareSnapshot into patient_history table", function() {
  var historyEntry = generatedReportResult.historyEntry;
  assert(historyEntry, "Patient history entry must exist in generation result");
  assert(historyEntry.krySmsShareSnapshot, "History entry must contain krySmsShareSnapshot");
  assert.strictEqual(historyEntry.krySmsShareSnapshot.recipientPhone, patientA.phone);
  assert.strictEqual(historyEntry.krySmsShareSnapshot.expiresInHours, 72);
  assert.strictEqual(historyEntry.krySmsShareSnapshot.status, "not_sent");
  assert(historyEntry.krySmsShareSnapshot.shortLink.indexOf("https://healthvibes.app/verify?s=") !== -1, "Snapshot must have shortLink");
});

// 5. KRY-BE-05: Verifies bidirectional cross-referencing between reports and patient_history
runTest("KRY-BE-05", "Verifies bidirectional cross-referencing between reports and patient_history", function() {
  var rep = generatedReportResult.report;
  var hist = generatedReportResult.historyEntry;

  assert.strictEqual(hist.linkedReportId, rep.id, "linkedReportId must equal report.id");
  assert.strictEqual(hist.reportRef, rep.reportRef, "reportRef in history must match reportRef");
  assert.strictEqual(hist.krySmsShareSnapshot.shareId, rep.krySmsShare.shareId);
});

// 6. KRY-BE-06: Compiles standalone documentHtml
runTest("KRY-BE-06", "Compiles standalone documentHtml containing HealthVibe SMS notification card and CTA", function() {
  var html = generatedReportResult.report.documentHtml;
  assert(html, "documentHtml must be generated");
  assert(html.indexOf("kry-sms-section") !== -1, "documentHtml must include kry-sms-section");
  assert(html.indexOf("kry-header-banner") !== -1, "documentHtml must include kry-header-banner");
  assert(html.indexOf("kry-sms-cta-btn") !== -1, "documentHtml must include SMS CTA button");
  assert(html.indexOf("kry-zero-phi-notice") !== -1, "documentHtml must include zero PHI notice");
  assert(html.indexOf("kry-expiry-pill") !== -1, "documentHtml must include expiry pill");
  assert(html.indexOf("kry-qr-container") !== -1, "documentHtml must include instant QR code container");
});

// 7. KRY-BE-07: dispatchKrySmsShare
runTest("KRY-BE-07", "dispatchKrySmsShare generates time-limited 72h token link and short link", function() {
  var dispatchPayload = {
    reportId: "REP-KRY-8812",
    patientId: patientA.id,
    recipientPhone: "+46 70 123 4567",
    doctorName: "Dr. Henrik Lindberg, MD",
    doctorSpecialty: "Specialist General Medicine",
    expiresInHours: 72
  };

  var res = ReportGenerationService.dispatchKrySmsShare(dispatchPayload, doctorAuth, { isEn: true });
  assert(res && res.success, "dispatchKrySmsShare must succeed");
  assert(res.shareId, "Must return shareId");
  assert(res.downloadUrl, "Must return downloadUrl");
  assert(res.downloadUrl.indexOf("token=kry_") !== -1, "Download link must contain encrypted token kry_");
  assert(res.shortLink.indexOf("https://healthvibes.app/verify?s=") !== -1, "Must contain secure short link");
  assert.strictEqual(res.share.expiresInHours, 72);
});

// 8. KRY-BE-08: getPatientKrySmsShares
runTest("KRY-BE-08", "getPatientKrySmsShares retrieves active shares for authorized patient or doctor", function() {
  var patientRes = ReportGenerationService.getPatientKrySmsShares(patientA.id, patientA);
  assert(patientRes && patientRes.shares, "Patient must retrieve their shares");
  assert(patientRes.shares.length > 0, "Must have shares");

  var doctorRes = ReportGenerationService.getPatientKrySmsShares(patientA.id, doctorAuth);
  assert(doctorRes && doctorRes.shares.length > 0, "Assigned doctor must retrieve patient shares");
});

// 9. KRY-BE-09: Cross-patient rejection with 403
runTest("KRY-BE-09", "Rejects unauthorized cross-patient query attempts with 403 FORBIDDEN", function() {
  var rejected = false;
  try {
    ReportGenerationService.getPatientKrySmsShares(patientA.id, patientB);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(rejected, true, "Cross-patient query must be rejected with 403");
});

// 10. KRY-BE-10: Unauthenticated query rejection with 401
runTest("KRY-BE-10", "Rejects unauthenticated dispatch or queries with 401 AUTHENTICATION_REQUIRED", function() {
  var rejected = false;
  try {
    ReportGenerationService.getPatientKrySmsShares(patientA.id, null);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert.strictEqual(rejected, true, "Unauthenticated call must be rejected with 401");
});

// 11. KRY-BE-11: Support role PHI shielding
runTest("KRY-BE-11", "Technical support role enforces PHI shielding ([REDACTED - TECHNICAL SUPPORT])", function() {
  var supportRes = ReportGenerationService.getPatientKrySmsShares(patientA.id, supportAuth);
  assert(supportRes && supportRes.isSupport, "isSupport flag must be true");
  assert(supportRes.shares.length > 0, "Must return shares");

  var share = supportRes.shares[0];
  assert.strictEqual(share.recipientPhone, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(share.downloadUrl, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(share.shortLink, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(share.token, "[REDACTED - TECHNICAL SUPPORT]");
});

// 12. KRY-BE-12: Token validation & expiration check
runTest("KRY-BE-12", "verifyAndAccessKryShareToken validates active tokens and detects expired links", function() {
  // 1. Active token
  var activeToken = "kry_active_test_token_1234567890123456";
  ReportGenerationService.savePatientKrySmsShare(patientA.id, {
    shareId: "KRY-ACTIVE-01",
    token: activeToken,
    expiresInHours: 72,
    status: "delivered"
  }, doctorAuth);

  var activeRes = ReportGenerationService.verifyAndAccessKryShareToken(activeToken, doctorAuth);
  assert.strictEqual(activeRes.allowed, true);
  assert.strictEqual(activeRes.code, "TOKEN_VALID");

  // 2. Expired token
  var expiredToken = "kry_expired_test_token_1234567890123456";
  var pastDate = new Date(Date.now() - 3600 * 1000).toISOString();
  ReportGenerationService.savePatientKrySmsShare(patientA.id, {
    shareId: "KRY-EXPIRED-01",
    token: expiredToken,
    expiresInHours: -1,
    expiryDate: pastDate,
    status: "expired"
  }, doctorAuth);

  var expiredRes = ReportGenerationService.verifyAndAccessKryShareToken(expiredToken, doctorAuth);
  assert.strictEqual(expiredRes.allowed, false);
  assert.strictEqual(expiredRes.code, "LINK_EXPIRED");
});

// 13. KRY-BE-13: Audit logging verification
runTest("KRY-BE-13", "Full non-repudiation audit trail logs all dispatch and access events", function() {
  var events = ReportGenerationService._getReportSecurityAuditEvents();
  var types = events.map(function(e) { return e.eventType; });

  assert(types.indexOf("KRY_SMS_SHARE_GENERATED") !== -1, "Must log KRY_SMS_SHARE_GENERATED");
  assert(types.indexOf("KRY_SMS_SHARE_LINKED_TO_PATIENT_HISTORY") !== -1, "Must log KRY_SMS_SHARE_LINKED_TO_PATIENT_HISTORY");
  assert(types.indexOf("KRY_SMS_SHARE_DISPATCHED") !== -1, "Must log KRY_SMS_SHARE_DISPATCHED");
  assert(types.indexOf("KRY_SMS_SHARE_QUERIED") !== -1, "Must log KRY_SMS_SHARE_QUERIED");
  assert(types.indexOf("KRY_SMS_SHARE_ACCESS_DENIED") !== -1, "Must log KRY_SMS_SHARE_ACCESS_DENIED");
  assert(types.indexOf("KRY_SUPPORT_PHI_REDACTED_ACCESS") !== -1, "Must log KRY_SUPPORT_PHI_REDACTED_ACCESS");
  assert(types.indexOf("KRY_LINK_ACCESSED") !== -1, "Must log KRY_LINK_ACCESSED");
  assert(types.indexOf("KRY_LINK_ACCESS_EXPIRED") !== -1, "Must log KRY_LINK_ACCESS_EXPIRED");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed === totalTests) {
  process.exit(0);
} else {
  process.exit(1);
}

