/**
 * Test Suite #81: Vezeeta™ Official WhatsApp Business Notification & Encrypted Dispatch — Backend Generation
 * Benchmark: Vezeeta (MENA Telehealth & Patient Booking Leader)
 * Priority: P1 - Highest Priority MVP | Backend / Security | Backend Generation & Linking
 * 
 * Verifies:
 * 1. VEZEETA-BE-01: Backend service exports Vezeeta methods
 * 2. VEZEETA-BE-02: generateReport constructs structured vezeetaWhatsAppShare upon doctor certification
 * 3. VEZEETA-BE-03: Persists complete report with vezeetaWhatsAppShare in reports table indexed by ID and Ref
 * 4. VEZEETA-BE-04: Atomically links vezeetaWhatsAppShareSnapshot into patient_history database table
 * 5. VEZEETA-BE-05: Verifies bidirectional cross-referencing between reports table and patient_history table
 * 6. VEZEETA-BE-06: Compiles standalone documentHtml containing Vezeeta WhatsApp notification card and CTA
 * 7. VEZEETA-BE-07: dispatchVezeetaWhatsAppShare generates time-limited 72h token link and wa.me deep link
 * 8. VEZEETA-BE-08: getPatientVezeetaWhatsAppShares retrieves active shares for authorized patient or doctor
 * 9. VEZEETA-BE-09: Rejects unauthorized cross-patient query attempts with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
 * 10. VEZEETA-BE-10: Rejects unauthenticated dispatch or queries with 401 AUTHENTICATION_REQUIRED
 * 11. VEZEETA-BE-11: Technical support role enforces PHI shielding ([REDACTED - TECHNICAL SUPPORT])
 * 12. VEZEETA-BE-12: verifyAndAccessVezeetaShareToken validates active tokens and detects expired links (72h)
 * 13. VEZEETA-BE-13: Full non-repudiation audit trail logs all dispatch and access events
 */

var assert = require("assert");
var ReportGenerationService = require("../backend/report-generation-service.js");

var totalTests = 13;
var testsPassed = 0;

console.log("===============================================================================");
console.log(" HealthVibe Official WhatsApp Business Notification & Dispatch — Backend Tests");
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
  uid: "pat_vezeeta_001",
  id: "pat_vezeeta_001",
  role: "patient",
  name: "Ahmed Al-Nuaimi",
  phone: "+966 50 123 4567",
  mrn: "VZT-MRN-90211"
};

var patientB = {
  uid: "pat_vezeeta_002",
  id: "pat_vezeeta_002",
  role: "patient",
  name: "Mariam Al-Khatib",
  phone: "+966 55 987 6543"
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

// 1. VEZEETA-BE-01: Exports verification
runTest("VEZEETA-BE-01", "Backend service exports all HealthVibe dispatch & query methods", function() {
  assert.strictEqual(typeof ReportGenerationService.buildVezeetaWhatsAppShareReportData, "function");
  assert.strictEqual(typeof ReportGenerationService.buildBackendVezeetaWhatsAppShareSection, "function");
  assert.strictEqual(typeof ReportGenerationService.dispatchVezeetaWhatsAppShare, "function");
  assert.strictEqual(typeof ReportGenerationService.getPatientVezeetaWhatsAppShares, "function");
  assert.strictEqual(typeof ReportGenerationService.savePatientVezeetaWhatsAppShare, "function");
  assert.strictEqual(typeof ReportGenerationService.verifyAndAccessVezeetaShareToken, "function");
  assert.strictEqual(typeof ReportGenerationService.generateVezeetaEncryptedToken, "function");
  assert.strictEqual(typeof ReportGenerationService.sanitizeVezeetaBackendText, "function");
});

// 2. VEZEETA-BE-02: generateReport constructs structured vezeetaWhatsAppShare
var generatedReportResult = null;
runTest("VEZEETA-BE-02", "generateReport constructs structured vezeetaWhatsAppShare object", function() {
  var caseData = {
    id: "case_vezeeta_beta_01",
    patientId: patientA.id,
    patientName: patientA.name,
    patientMrn: patientA.mrn,
    recipientPhone: patientA.phone,
    summary: "Asthma annual clinical checkup and WhatsApp Business notification",
    assignedDoctorId: doctorAuth.id
  };

  generatedReportResult = ReportGenerationService.generateReport(caseData, doctorAuth, { isEn: false });
  assert(generatedReportResult && generatedReportResult.success, "generateReport must return success: true");

  var rep = generatedReportResult.report;
  assert(rep.vezeetaWhatsAppShare, "Report must contain vezeetaWhatsAppShare property");
  assert.strictEqual(rep.vezeetaWhatsAppShare.recipientPhone, patientA.phone);
  assert.strictEqual(rep.vezeetaWhatsAppShare.expiresInHours, 72);
  assert.strictEqual(rep.vezeetaWhatsAppShare.status, "not_sent");
  assert(rep.vezeetaWhatsAppShare.downloadUrl.indexOf("token=vzt_") !== -1, "Must contain tokenized download URL with vzt_");
  assert(rep.vezeetaWhatsAppShare.whatsappDeepLink.indexOf("https://wa.me/") !== -1, "Must contain WhatsApp deep link");
});

// 3. VEZEETA-BE-03: Persists complete report with vezeetaWhatsAppShare in reports table
runTest("VEZEETA-BE-03", "Persists complete report with vezeetaWhatsAppShare in reports table", function() {
  var repId = generatedReportResult.report.id;
  var repRef = generatedReportResult.report.reportRef;

  var fetchedById = ReportGenerationService.findReport(repId);
  assert(fetchedById, "Report must be findable by ID in reports table");
  assert(fetchedById.vezeetaWhatsAppShare, "Persisted report must retain vezeetaWhatsAppShare");

  var fetchedByRef = ReportGenerationService.findReport(repRef);
  assert(fetchedByRef, "Report must be findable by Ref in reports table");
  assert.strictEqual(fetchedByRef.vezeetaWhatsAppShare.shareId, generatedReportResult.report.vezeetaWhatsAppShare.shareId);
});

// 4. VEZEETA-BE-04: Atomically links vezeetaWhatsAppShareSnapshot into patient_history table
runTest("VEZEETA-BE-04", "Atomically links vezeetaWhatsAppShareSnapshot into patient_history table", function() {
  var historyEntry = generatedReportResult.historyEntry;
  assert(historyEntry, "Patient history entry must exist in generation result");
  assert(historyEntry.vezeetaWhatsAppShareSnapshot, "History entry must contain vezeetaWhatsAppShareSnapshot");
  assert.strictEqual(historyEntry.vezeetaWhatsAppShareSnapshot.recipientPhone, patientA.phone);
  assert.strictEqual(historyEntry.vezeetaWhatsAppShareSnapshot.expiresInHours, 72);
  assert.strictEqual(historyEntry.vezeetaWhatsAppShareSnapshot.status, "not_sent");
  assert.strictEqual(historyEntry.vezeetaWhatsAppShareSnapshot.templateId, "hv_clinical_report_ready_v1");
});

// 5. VEZEETA-BE-05: Verifies bidirectional cross-referencing between reports and patient_history
runTest("VEZEETA-BE-05", "Verifies bidirectional cross-referencing between reports and patient_history", function() {
  var rep = generatedReportResult.report;
  var hist = generatedReportResult.historyEntry;

  assert.strictEqual(hist.linkedReportId, rep.id, "linkedReportId must equal report.id");
  assert.strictEqual(hist.reportRef, rep.reportRef, "reportRef in history must match reportRef");
  assert.strictEqual(hist.vezeetaWhatsAppShareSnapshot.shareId, rep.vezeetaWhatsAppShare.shareId);
});

// 6. VEZEETA-BE-06: Compiles standalone documentHtml
runTest("VEZEETA-BE-06", "Compiles standalone documentHtml containing HealthVibe WhatsApp notification card", function() {
  var html = generatedReportResult.report.documentHtml;
  assert(html, "documentHtml must be generated");
  assert(html.indexOf("vezeeta-whatsapp-section") !== -1, "documentHtml must include vezeeta-whatsapp-section");
  assert(html.indexOf("vezeeta-header-banner") !== -1, "documentHtml must include vezeeta-header-banner");
  assert(html.indexOf("vezeeta-whatsapp-cta-btn") !== -1, "documentHtml must include WhatsApp CTA button");
  assert(html.indexOf("vezeeta-zero-phi-notice") !== -1, "documentHtml must include zero PHI notice");
  assert(html.indexOf("vezeeta-expiry-pill") !== -1, "documentHtml must include expiry pill");
});

// 7. VEZEETA-BE-07: dispatchVezeetaWhatsAppShare
runTest("VEZEETA-BE-07", "dispatchVezeetaWhatsAppShare generates time-limited 72h token link and wa.me deep link", function() {
  var dispatchPayload = {
    reportId: "REP-VZT-9931",
    patientId: patientA.id,
    recipientPhone: "+966 50 123 4567",
    doctorName: "Dr. Sarah Jenkins, MD",
    doctorSpecialty: "Consultant Pulmonologist",
    expiresInHours: 72
  };

  var res = ReportGenerationService.dispatchVezeetaWhatsAppShare(dispatchPayload, doctorAuth, { isEn: true });
  assert(res && res.success, "dispatchVezeetaWhatsAppShare must succeed");
  assert(res.shareId, "Must return shareId");
  assert(res.downloadUrl, "Must return downloadUrl");
  assert(res.downloadUrl.indexOf("token=vzt_") !== -1, "Download link must contain encrypted token vzt_");
  assert(res.whatsappDeepLink.indexOf("https://wa.me/966501234567") !== -1, "Must contain clean phone in wa.me link");
  assert.strictEqual(res.share.expiresInHours, 72);
});

// 8. VEZEETA-BE-08: getPatientVezeetaWhatsAppShares
runTest("VEZEETA-BE-08", "getPatientVezeetaWhatsAppShares retrieves active shares for authorized patient or doctor", function() {
  var patientRes = ReportGenerationService.getPatientVezeetaWhatsAppShares(patientA.id, patientA);
  assert(patientRes && patientRes.shares, "Patient must retrieve their shares");
  assert(patientRes.shares.length > 0, "Must have shares");

  var doctorRes = ReportGenerationService.getPatientVezeetaWhatsAppShares(patientA.id, doctorAuth);
  assert(doctorRes && doctorRes.shares.length > 0, "Assigned doctor must retrieve patient shares");
});

// 9. VEZEETA-BE-09: Cross-patient rejection with 403
runTest("VEZEETA-BE-09", "Rejects unauthorized cross-patient query attempts with 403 FORBIDDEN", function() {
  var rejected = false;
  try {
    ReportGenerationService.getPatientVezeetaWhatsAppShares(patientA.id, patientB);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
  }
  assert.strictEqual(rejected, true, "Cross-patient query must be rejected with 403");
});

// 10. VEZEETA-BE-10: Unauthenticated query rejection with 401
runTest("VEZEETA-BE-10", "Rejects unauthenticated dispatch or queries with 401 AUTHENTICATION_REQUIRED", function() {
  var rejected = false;
  try {
    ReportGenerationService.getPatientVezeetaWhatsAppShares(patientA.id, null);
  } catch (err) {
    rejected = true;
    assert.strictEqual(err.statusCode, 401);
    assert.strictEqual(err.code, "AUTHENTICATION_REQUIRED");
  }
  assert.strictEqual(rejected, true, "Unauthenticated call must be rejected with 401");
});

// 11. VEZEETA-BE-11: Support role PHI shielding
runTest("VEZEETA-BE-11", "Technical support role enforces PHI shielding ([REDACTED - TECHNICAL SUPPORT])", function() {
  var supportRes = ReportGenerationService.getPatientVezeetaWhatsAppShares(patientA.id, supportAuth);
  assert(supportRes && supportRes.isSupport, "isSupport flag must be true");
  assert(supportRes.shares.length > 0, "Must return shares");

  var share = supportRes.shares[0];
  assert.strictEqual(share.recipientPhone, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(share.downloadUrl, "[REDACTED - TECHNICAL SUPPORT]");
  assert.strictEqual(share.whatsappDeepLink, "#");
  assert.strictEqual(share.token, "[REDACTED - TECHNICAL SUPPORT]");
});

// 12. VEZEETA-BE-12: Token validation & expiration check
runTest("VEZEETA-BE-12", "verifyAndAccessVezeetaShareToken validates active tokens and detects expired links", function() {
  // 1. Active token
  var activeToken = "vzt_active_test_token_1234567890123456";
  ReportGenerationService.savePatientVezeetaWhatsAppShare(patientA.id, {
    shareId: "VW-ACTIVE-01",
    token: activeToken,
    expiresInHours: 72,
    status: "delivered"
  }, doctorAuth);

  var activeRes = ReportGenerationService.verifyAndAccessVezeetaShareToken(activeToken, doctorAuth);
  assert.strictEqual(activeRes.allowed, true);
  assert.strictEqual(activeRes.code, "TOKEN_VALID");

  // 2. Expired token
  var expiredToken = "vzt_expired_test_token_1234567890123456";
  var pastDate = new Date(Date.now() - 3600 * 1000).toISOString();
  ReportGenerationService.savePatientVezeetaWhatsAppShare(patientA.id, {
    shareId: "VW-EXPIRED-01",
    token: expiredToken,
    expiresInHours: -1,
    expiryDate: pastDate,
    status: "expired"
  }, doctorAuth);

  var expiredRes = ReportGenerationService.verifyAndAccessVezeetaShareToken(expiredToken, doctorAuth);
  assert.strictEqual(expiredRes.allowed, false);
  assert.strictEqual(expiredRes.code, "LINK_EXPIRED");
});

// 13. VEZEETA-BE-13: Audit logging verification
runTest("VEZEETA-BE-13", "Full non-repudiation audit trail logs all dispatch and access events", function() {
  var events = ReportGenerationService._getReportSecurityAuditEvents();
  var types = events.map(function(e) { return e.eventType; });

  assert(types.indexOf("VEZEETA_WHATSAPP_SHARE_GENERATED") !== -1, "Must log VEZEETA_WHATSAPP_SHARE_GENERATED");
  assert(types.indexOf("VEZEETA_WHATSAPP_SHARE_LINKED_TO_PATIENT_HISTORY") !== -1, "Must log VEZEETA_WHATSAPP_SHARE_LINKED_TO_PATIENT_HISTORY");
  assert(types.indexOf("VEZEETA_WHATSAPP_SHARE_DISPATCHED") !== -1, "Must log VEZEETA_WHATSAPP_SHARE_DISPATCHED");
  assert(types.indexOf("VEZEETA_WHATSAPP_SHARE_QUERIED") !== -1, "Must log VEZEETA_WHATSAPP_SHARE_QUERIED");
  assert(types.indexOf("VEZEETA_WHATSAPP_SHARE_ACCESS_DENIED") !== -1, "Must log VEZEETA_WHATSAPP_SHARE_ACCESS_DENIED");
  assert(types.indexOf("VEZEETA_SUPPORT_PHI_REDACTED_ACCESS") !== -1, "Must log VEZEETA_SUPPORT_PHI_REDACTED_ACCESS");
  assert(types.indexOf("VEZEETA_LINK_ACCESSED") !== -1, "Must log VEZEETA_LINK_ACCESSED");
  assert(types.indexOf("VEZEETA_LINK_ACCESS_EXPIRED") !== -1, "Must log VEZEETA_LINK_ACCESS_EXPIRED");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed === totalTests) {
  process.exit(0);
} else {
  process.exit(1);
}

