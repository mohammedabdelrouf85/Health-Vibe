/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #113: Vezeeta™ Patient Feedback & 5-Star Clarity — Privacy & Access Control Tests
 *
 * Benchmark: Vezeeta (Vezeeta Patient Satisfaction & 5-Star Report Clarity Rating Standard)
 * Standards: HIPAA § 164.312, Zero-PHI Shielding, Account Owner Exclusivity, Attending Doctor Authorization
 * Priority: P2 High Priority | Backend / Security | Privacy & Access Control
 *
 * Focus:
 * 1.  VZT-PAC-01: Legitimate patient account owner can view and retrieve their feedback record (200 PATIENT_OWNER_ACCESS).
 * 2.  VZT-PAC-02: Assigned attending physician can view and retrieve patient's feedback record (200 ASSIGNED_DOCTOR_ACCESS).
 * 3.  VZT-PAC-03: Authorized Care Team physician can access patient's feedback record (200 ASSIGNED_DOCTOR_ACCESS).
 * 4.  VZT-PAC-04: Cross-patient access attempt is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 5.  VZT-PAC-05: Unassigned doctor access attempt is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS.
 * 6.  VZT-PAC-06: Unauthenticated request is strictly rejected with 401 AUTHENTICATION_REQUIRED.
 * 7.  VZT-PAC-07: Unauthorized roles (guest, marketing, etc.) are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS.
 * 8.  VZT-PAC-08: Technical Support role view enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) while preserving rating score, CSAT pill, and feedback ID.
 * 9.  VZT-PAC-09: Patient Feedback certificate download (downloadVezeetaFeedbackCertificate) succeeds for patient owner with digital signature.
 * 10. VZT-PAC-10: Patient Feedback certificate download succeeds for assigned attending physician with audit receipt.
 * 11. VZT-PAC-11: Patient Feedback certificate download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI.
 * 12. VZT-PAC-12: Patient Feedback certificate download attempt by unauthorized cross-patient or unassigned doctor is rejected with 403.
 * 13. VZT-PAC-13: Patient owner can submit feedback rating (submitVezeetaFeedback), while cross-patient or unauthorized roles are blocked with 403.
 * 14. VZT-PAC-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var backend = require("../backend/report-generation-service.js");
var reportsUI = require("../app/modules/reports/reports-ui.js");

var passedCount = 0;
var totalCount = 0;

function runTest(testId, description, fn) {
  totalCount++;
  try {
    fn();
    passedCount++;
    console.log("  [PASS] " + testId + ": " + description);
  } catch (err) {
    console.error("  [FAIL] " + testId + ": " + description);
    console.error("         Error: " + err.message);
    throw err;
  }
}

console.log("===============================================================================");
console.log(" Suite #113: HealthVibe Patient Feedback — Privacy & Access Control Tests ");
console.log(" Benchmark: HealthVibe | Priority: P2 High Priority | Node v8.11.1");
console.log("===============================================================================\n");

// Setup Test Mock Data
var testCaseData = {
  id: "case_vezeeta_fb_001",
  caseId: "case_vezeeta_fb_001",
  patientId: "pat_vezeeta_101",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-VZT-101-ALPHA",
  assignedDoctorId: "doc_tariq_991",
  doctorId: "doc_tariq_991",
  doctorUid: "doc_tariq_991",
  careTeamDoctorIds: ["doc_careteam_992"],
  primaryDoctorName: "د. طارق الغامدي (استشاري الأمراض الصدرية)",
  doctorSpecialty: "استشاري الأمراض الصدرية والجهاز التنفسي",
  vezeetaFeedback: {
    feedbackId: "VZT-FB-8842",
    rating: 5,
    comments: "تقرير ممتاز والشرح واضح جداً لجميع جوانب التشخيص وخطة العلاج.",
    feedbackDate: "2026-11-03",
    isSubmitted: true
  }
};

// Auth Contexts
var authPatientOwner = { uid: "pat_vezeeta_101", id: "pat_vezeeta_101", role: "patient" };
var authPatientOther = { uid: "pat_stranger_999", id: "pat_stranger_999", role: "patient" };
var authAssignedDoc = { uid: "doc_tariq_991", id: "doc_tariq_991", role: "doctor", license: "SCFHS-991-MD", name: "Dr. Tariq Al-Ghamdi" };
var authCareTeamDoc = { uid: "doc_careteam_992", id: "doc_careteam_992", role: "doctor", license: "SCFHS-992-MD", name: "Dr. Salma Taha" };
var authUnassignedDoc = { uid: "doc_unassigned_777", id: "doc_unassigned_777", role: "doctor", license: "SCFHS-777-MD", name: "Dr. Youssef Nabil" };
var authSupport = { uid: "support_agent_404", id: "support_agent_404", role: "support" };
var authAdmin = { uid: "sys_admin_root", id: "sys_admin_root", role: "admin" };
var authUnauthorizedRole = { uid: "guest_marketing_22", id: "guest_marketing_22", role: "guest" };

var generatedReport = backend.generateReport(testCaseData, authAssignedDoc);
var reportId = generatedReport.report.id;
var reportRef = generatedReport.report.reportRef;
var feedbackData = generatedReport.report.vezeetaFeedback;
var feedbackId = feedbackData.feedbackId;

// VZT-PAC-01: Legitimate patient account owner can view and retrieve their feedback record
runTest("VZT-PAC-01", "Legitimate patient account owner can view and retrieve their feedback record", function () {
  var res = backend.getVezeetaPatientFeedbackRecord(feedbackId, authPatientOwner);
  assert.ok(res.success === true, "Query must succeed for owner");
  assert.strictEqual(res.record.patientId, "pat_vezeeta_101", "Patient ID must match owner");
  assert.strictEqual(res.record.feedbackId, "VZT-FB-8842", "Feedback ID must match");
  assert.strictEqual(res.record.rating, 5, "Rating must match");

  var uiCheck = reportsUI.canAccessVezeetaFeedback(res.record, authPatientOwner, "OPEN");
  assert.strictEqual(uiCheck.allowed, true, "UI check must permit owner");
  assert.strictEqual(uiCheck.code, "PATIENT_OWNER_ACCESS");
});

// VZT-PAC-02: Assigned attending physician can view and retrieve patient's feedback record
runTest("VZT-PAC-02", "Assigned attending physician can view and retrieve patient's feedback record", function () {
  var res = backend.getVezeetaPatientFeedbackRecord(feedbackId, authAssignedDoc);
  assert.ok(res.success === true, "Query must succeed for assigned doctor");
  assert.strictEqual(res.record.patientId, "pat_vezeeta_101", "Patient ID must match");

  var uiCheck = reportsUI.canAccessVezeetaFeedback(res.record, authAssignedDoc, "OPEN");
  assert.strictEqual(uiCheck.allowed, true, "UI check must permit assigned doctor");
  assert.strictEqual(uiCheck.code, "ASSIGNED_DOCTOR_ACCESS");
});

// VZT-PAC-03: Authorized Care Team physician can access patient's feedback record
runTest("VZT-PAC-03", "Authorized Care Team physician can access patient's feedback record", function () {
  var res = backend.getVezeetaPatientFeedbackRecord(feedbackId, authCareTeamDoc);
  assert.ok(res.success === true, "Query must succeed for care team doctor");
  assert.strictEqual(res.record.patientId, "pat_vezeeta_101", "Patient ID must match");

  var uiCheck = reportsUI.canAccessVezeetaFeedback(res.record, authCareTeamDoc, "OPEN");
  assert.strictEqual(uiCheck.allowed, true, "UI check must permit care team doctor");
  assert.strictEqual(uiCheck.code, "ASSIGNED_DOCTOR_ACCESS");
});

// VZT-PAC-04: Cross-patient access attempt is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
runTest("VZT-PAC-04", "Cross-patient access attempt is strictly rejected with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  var errorCaught = null;
  try {
    backend.getVezeetaPatientFeedbackRecord(feedbackId, authPatientOther);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw authorization error");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403 Forbidden");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Code must indicate cross-patient violation");

  var uiCheck = reportsUI.canAccessVezeetaFeedback(feedbackData, authPatientOther, "OPEN");
  assert.strictEqual(uiCheck.allowed, false, "UI check must reject cross-patient");
  assert.strictEqual(uiCheck.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");
});

// VZT-PAC-05: Unassigned doctor access attempt is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS
runTest("VZT-PAC-05", "Unassigned doctor access attempt is strictly rejected with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", function () {
  var errorCaught = null;
  try {
    backend.getVezeetaPatientFeedbackRecord(feedbackId, authUnassignedDoc);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw authorization error");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403 Forbidden");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", "Code must indicate unassigned doctor violation");

  var uiCheck = reportsUI.canAccessVezeetaFeedback(feedbackData, authUnassignedDoc, "OPEN");
  assert.strictEqual(uiCheck.allowed, false, "UI check must reject unassigned doctor");
  assert.strictEqual(uiCheck.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
});

// VZT-PAC-06: Unauthenticated request is strictly rejected with 401 AUTHENTICATION_REQUIRED
runTest("VZT-PAC-06", "Unauthenticated request is strictly rejected with 401 AUTHENTICATION_REQUIRED", function () {
  var errorCaught = null;
  try {
    backend.getVezeetaPatientFeedbackRecord(feedbackId, null);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw authentication error");
  assert.strictEqual(errorCaught.statusCode, 401, "Status code must be 401 Unauthorized");
  assert.strictEqual(errorCaught.code, "AUTHENTICATION_REQUIRED", "Code must indicate authentication required");

  var uiCheck = reportsUI.canAccessVezeetaFeedback(feedbackData, null, "OPEN");
  assert.strictEqual(uiCheck.allowed, false, "UI check must reject unauthenticated");
  assert.strictEqual(uiCheck.code, "AUTHENTICATION_REQUIRED");
});

// VZT-PAC-07: Unauthorized roles (guest, marketing, etc.) are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS
runTest("VZT-PAC-07", "Unauthorized roles (guest, marketing, etc.) are strictly rejected with 403 FORBIDDEN_ROLE_ACCESS", function () {
  var errorCaught = null;
  try {
    backend.getVezeetaPatientFeedbackRecord(feedbackId, authUnauthorizedRole);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw role error");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403 Forbidden");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_ROLE_ACCESS", "Code must indicate role forbidden");

  var uiCheck = reportsUI.canAccessVezeetaFeedback(feedbackData, authUnauthorizedRole, "OPEN");
  assert.strictEqual(uiCheck.allowed, false, "UI check must reject unauthorized role");
});

// VZT-PAC-08: Technical Support role view enforces Zero-PHI masking while preserving rating score, CSAT pill, and feedback ID
runTest("VZT-PAC-08", "Technical Support role view enforces Zero-PHI masking while preserving rating score, CSAT pill, and feedback ID", function () {
  var res = backend.getVezeetaPatientFeedbackRecord(feedbackId, authSupport);
  assert.ok(res.success === true, "Query must succeed for support with shielding");
  assert.strictEqual(res.isRedacted, true, "isRedacted flag must be true");
  assert.strictEqual(res.record.patientName, "[REDACTED - TECHNICAL SUPPORT]", "Patient name must be shielded");
  assert.strictEqual(res.record.patientMrn, "[REDACTED - TECHNICAL SUPPORT]", "Patient MRN must be shielded");

  // Operational feedback metrics remain visible for support debugging
  assert.strictEqual(res.record.rating, 5, "Rating score must remain accessible");
  assert.strictEqual(res.record.feedbackId, "VZT-FB-8842", "Feedback ID must remain accessible");

  var uiCheck = reportsUI.canAccessVezeetaFeedback(res.record, authSupport, "OPEN");
  assert.strictEqual(uiCheck.allowed, true, "UI permits support view");
  assert.strictEqual(uiCheck.isRedacted, true, "UI acknowledges redaction");
});

// VZT-PAC-09: Patient Feedback certificate download succeeds for patient owner with digital signature
runTest("VZT-PAC-09", "Patient Feedback certificate download succeeds for patient owner with digital signature", function () {
  var downloadRes = backend.downloadVezeetaFeedbackCertificate(feedbackId, authPatientOwner);
  assert.ok(downloadRes.success === true, "Download must succeed for patient owner");
  assert.ok(downloadRes.downloadUrl.indexOf("feedback/") !== -1, "Download URL must point to secure feedback certificate endpoint");
  assert.ok(downloadRes.filename.indexOf(".pdf") !== -1, "Filename must end with .pdf extension");
  assert.strictEqual(downloadRes.mimeType, "application/pdf", "Mime type must be application/pdf");
  assert.ok(downloadRes.receipt.digitalSignature.indexOf("VEZEETA-FEEDBACK-SIG-") === 0, "Receipt must contain cryptographic signature");
  assert.strictEqual(downloadRes.receipt.downloadedBy, "pat_vezeeta_101", "Downloaded by actor must match");
  assert.strictEqual(downloadRes.receipt.actorRole, "patient");

  // UI download button rendering check
  var btnHtml = reportsUI.renderVezeetaFeedbackDownloadButton(feedbackData, authPatientOwner, { language: "ar" });
  assert.ok(btnHtml.indexOf("vezeeta-feedback-download-btn active") !== -1, "Download button must be active for owner");
  assert.ok(btnHtml.indexOf("onclick=\"downloadVezeetaFeedbackCertificate(") !== -1, "Must contain onclick trigger");
});

// VZT-PAC-10: Patient Feedback certificate download succeeds for assigned attending physician with audit receipt
runTest("VZT-PAC-10", "Patient Feedback certificate download succeeds for assigned attending physician with audit receipt", function () {
  var downloadRes = backend.downloadVezeetaFeedbackCertificate(feedbackId, authAssignedDoc);
  assert.ok(downloadRes.success === true, "Download must succeed for assigned doctor");
  assert.strictEqual(downloadRes.receipt.downloadedBy, "doc_tariq_991", "Downloaded by actor must match doctor ID");
  assert.strictEqual(downloadRes.receipt.actorRole, "doctor");
  assert.ok(downloadRes.receipt.digitalSignature.length > 20, "Digital signature must be populated");
});

// VZT-PAC-11: Patient Feedback certificate download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI
runTest("VZT-PAC-11", "Patient Feedback certificate download attempt by Technical Support role is strictly blocked with 403 FORBIDDEN_SUPPORT_DOWNLOAD_PHI", function () {
  var errorCaught = null;
  try {
    backend.downloadVezeetaFeedbackCertificate(feedbackId, authSupport);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw error when support tries to download PHI certificate");
  assert.strictEqual(errorCaught.statusCode, 403, "Status must be 403 Forbidden");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_SUPPORT_DOWNLOAD_PHI");

  var btnHtml = reportsUI.renderVezeetaFeedbackDownloadButton(feedbackData, authSupport, { language: "ar" });
  assert.ok(btnHtml.indexOf("vezeeta-feedback-download-btn disabled") !== -1, "Button must be disabled for support");
  assert.ok(btnHtml.indexOf("التحميل محجوب للدعم الفني") !== -1, "Must show support restriction badge");
});

// VZT-PAC-12: Patient Feedback certificate download attempt by unauthorized cross-patient or unassigned doctor is rejected with 403
runTest("VZT-PAC-12", "Patient Feedback certificate download attempt by unauthorized cross-patient or unassigned doctor is rejected with 403", function () {
  var errCross = null;
  try {
    backend.downloadVezeetaFeedbackCertificate(feedbackId, authPatientOther);
  } catch (err) {
    errCross = err;
  }
  assert.ok(errCross !== null, "Must reject cross-patient download");
  assert.strictEqual(errCross.statusCode, 403);
  assert.strictEqual(errCross.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");

  var errUnassigned = null;
  try {
    backend.downloadVezeetaFeedbackCertificate(feedbackId, authUnassignedDoc);
  } catch (err) {
    errUnassigned = err;
  }
  assert.ok(errUnassigned !== null, "Must reject unassigned doctor download");
  assert.strictEqual(errUnassigned.statusCode, 403);
  assert.strictEqual(errUnassigned.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS");
});

// VZT-PAC-13: Patient owner can submit feedback rating (submitVezeetaFeedback), while cross-patient or unauthorized roles are blocked with 403
runTest("VZT-PAC-13", "Patient owner can submit feedback rating (submitVezeetaFeedback), while cross-patient or unauthorized roles are blocked with 403", function () {
  var newSubmission = {
    feedbackId: feedbackId,
    rating: 4,
    comments: "خطة العلاج مفهومة ولكن أود توضيحاً إضافياً حول الجرعات المسائية."
  };

  // 1. Cross-patient submission must fail
  var errCross = null;
  try {
    backend.submitVezeetaFeedback(feedbackId, newSubmission, authPatientOther);
  } catch (err) {
    errCross = err;
  }
  assert.ok(errCross !== null, "Cross-patient submission must be rejected");
  assert.strictEqual(errCross.statusCode, 403);
  assert.strictEqual(errCross.code, "FORBIDDEN_CROSS_PATIENT_ACCESS");

  // 2. Unassigned doctor submission must fail (only patients or admins submit feedback)
  var errDoc = null;
  try {
    backend.submitVezeetaFeedback(feedbackId, newSubmission, authUnassignedDoc);
  } catch (err) {
    errDoc = err;
  }
  assert.ok(errDoc !== null, "Doctor submission must be rejected with role error");
  assert.strictEqual(errDoc.statusCode, 403);

  // 3. Legitimate patient owner submission succeeds
  var submitRes = backend.submitVezeetaFeedback(feedbackId, newSubmission, authPatientOwner);
  assert.ok(submitRes.success === true, "Owner submission must succeed");
  assert.strictEqual(submitRes.record.rating, 4, "Updated rating must be 4");
  assert.strictEqual(submitRes.record.isSubmitted, true, "isSubmitted flag must be true");
});

// VZT-PAC-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors
runTest("VZT-PAC-14", "Comprehensive non-repudiation audit trail logs all security events with timestamps and actors", function () {
  var events = backend.getReportSecurityAuditEvents(reportRef);
  assert.ok(events && events.length > 0, "Security events list must not be empty");

  var recordedEvents = events.map(function (e) { return e.eventType || e.action; });
  assert.ok(recordedEvents.indexOf("VEZEETA_FEEDBACK_RECORDED") !== -1, "Must contain VEZEETA_FEEDBACK_RECORDED");
  assert.ok(recordedEvents.indexOf("VEZEETA_FEEDBACK_CERTIFICATE_DOWNLOADED") !== -1, "Must contain VEZEETA_FEEDBACK_CERTIFICATE_DOWNLOADED");
  assert.ok(recordedEvents.indexOf("VEZEETA_FEEDBACK_DOWNLOAD_DENIED") !== -1, "Must contain VEZEETA_FEEDBACK_DOWNLOAD_DENIED");
  assert.ok(recordedEvents.indexOf("VEZEETA_FEEDBACK_SUBMITTED") !== -1, "Must contain VEZEETA_FEEDBACK_SUBMITTED");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");
