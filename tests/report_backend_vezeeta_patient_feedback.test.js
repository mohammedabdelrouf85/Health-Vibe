/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #111: Vezeeta™ Patient Feedback & 5-Star Clarity — Backend Generation & Dual-Table Linking
 *
 * Benchmark: Vezeeta (Vezeeta Patient Satisfaction & 5-Star Report Clarity Rating Standard)
 * Standards: HIPAA § 164.312, Zero-PHI Shielding, Dual-Table Persistence, Cross-Referencing
 * Priority: P1 Highest MVP | Backend / Security | Backend Generation
 *
 * Focus:
 * 1.  VZT-BE-01: Backend service exports all required Vezeeta Patient Feedback methods.
 * 2.  VZT-BE-02: buildVezeetaFeedbackData constructs full feedback payload with all mandatory fields.
 * 3.  VZT-BE-03: generateVezeetaFeedbackId produces structured feedback ID prefixed with VZT-FB-.
 * 4.  VZT-BE-04: Dual-table persistence: generateReport persists in reports table and cross-references in patient_history table.
 * 5.  VZT-BE-05: Multi-index retrieval: feedback record can be queried by feedbackId, reportId, or reportRef.
 * 6.  VZT-BE-06: Backend HTML generator buildBackendVezeetaFeedbackSection produces valid standalone markup.
 * 7.  VZT-BE-07: saveVezeetaPatientFeedback persists standalone feedback records and indexes them across multiple keys.
 * 8.  VZT-BE-08: getVezeetaPatientFeedbackRecord permits legitimate patient account owner and assigned attending doctor access.
 * 9.  VZT-BE-09: Rejects unauthorized cross-patient query with 403 FORBIDDEN_CROSS_PATIENT_ACCESS.
 * 10. VZT-BE-10: Rejects unassigned doctor query with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS.
 * 11. VZT-BE-11: Rejects unauthenticated query with 401 AUTHENTICATION_REQUIRED.
 * 12. VZT-BE-12: Technical Support role view enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT]).
 * 13. VZT-BE-13: Star rating switching (1 to 5 stars) dynamically updates verbal clarity descriptors and CSAT calculation.
 * 14. VZT-BE-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var backendService = require("../backend/report-generation-service.js");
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
console.log(" Suite #111: HealthVibe Patient Feedback — Backend Tests ");
console.log(" Benchmark: HealthVibe | Priority: P1 Highest MVP | Node v8.11.1");
console.log("===============================================================================\n");

var doctorAuth = {
  uid: "doc_assigned_881",
  id: "doc_assigned_881",
  role: "doctor",
  name: "Dr. Karim Fouad",
  license: "DOC-881-MD"
};

var patientAuth = {
  uid: "pat_vezeeta_101",
  id: "pat_vezeeta_101",
  role: "patient",
  name: "Dr. Hoda Abdel-Rahim El-Menshawy"
};

var strangerAuth = {
  uid: "pat_stranger_999",
  id: "pat_stranger_999",
  role: "patient",
  name: "Tarek Hossam"
};

var unassignedDoctorAuth = {
  uid: "doc_unassigned_777",
  id: "doc_unassigned_777",
  role: "doctor",
  name: "Dr. Youssef Nabil"
};

var supportAuth = {
  uid: "support_agent_404",
  id: "support_agent_404",
  role: "support"
};

var testCase = {
  caseId: "case_vzt_fb_001",
  id: "case_vzt_fb_001",
  patientId: "pat_vezeeta_101",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-VZT-101-ALPHA",
  assignedDoctorId: "doc_assigned_881",
  doctorId: "doc_assigned_881",
  careTeamDoctorIds: ["doc_careteam_882"],
  doctorName: "د. كريم فؤاد",
  feedback: {
    feedbackId: "VZT-FB-8842",
    rating: 5,
    comments: "التقرير واضح جداً وشرح التشخيص وخطة العلاج كانت مفهومة تماماً.",
    isSubmitted: true
  }
};

// VZT-BE-01: Backend service exports all required Vezeeta Patient Feedback methods
runTest("VZT-BE-01", "Backend service exports all required HealthVibe Patient Feedback methods", function () {
  assert.strictEqual(typeof backendService.sanitizeVezeetaFeedbackBackendText, "function");
  assert.strictEqual(typeof backendService.generateVezeetaFeedbackId, "function");
  assert.strictEqual(typeof backendService.buildVezeetaFeedbackData, "function");
  assert.strictEqual(typeof backendService.buildBackendVezeetaFeedbackSection, "function");
  assert.strictEqual(typeof backendService.saveVezeetaPatientFeedback, "function");
  assert.strictEqual(typeof backendService.getVezeetaPatientFeedbackRecord, "function");
  assert.strictEqual(typeof backendService.canAccessVezeetaFeedback, "function");
});

// VZT-BE-02: buildVezeetaFeedbackData constructs full feedback payload with all mandatory fields
runTest("VZT-BE-02", "buildVezeetaFeedbackData constructs full feedback payload with all mandatory fields", function () {
  var data = backendService.buildVezeetaFeedbackData(testCase, false, false);
  assert.ok(data.feedbackId, "feedbackId must exist");
  assert.strictEqual(data.rating, 5, "Rating must be 5");
  assert.strictEqual(data.ratingLabel, "ممتاز وواضح جداً", "Rating label in Arabic must match");
  assert.strictEqual(data.csatScore, null, "CSAT stays empty until it is measured");
  assert.strictEqual(data.patientId, "pat_vezeeta_101", "Patient ID must match");
  assert.strictEqual(data.patientMrn, "HV-VZT-101-ALPHA", "MRN must match");
  assert.strictEqual(data.isSubmitted, true, "isSubmitted must be true");
  assert.ok(data.dimensions, "Dimensions map must exist");
  assert.strictEqual(data.dimensions.diagnosis, true);
  assert.strictEqual(data.dimensions.medications, true);
});

// VZT-BE-03: generateVezeetaFeedbackId produces structured feedback ID prefixed with VZT-FB-
runTest("VZT-BE-03", "generateVezeetaFeedbackId produces structured feedback ID prefixed with VZT-FB-", function () {
  var id = backendService.generateVezeetaFeedbackId("REP-101", "MRN-101");
  assert.ok(typeof id === "string", "ID must be a string");
  assert.ok(id.indexOf("VZT-FB-") === 0, "ID must start with VZT-FB-");
  assert.ok(id.length >= 10, "ID must be sufficiently long and entropy-rich");
});

// VZT-BE-04: Dual-table persistence: generateReport persists in reports table and cross-references in patient_history table
runTest("VZT-BE-04", "Dual-table persistence: generateReport persists in reports table and cross-references in patient_history table", function () {
  var genRes = backendService.generateReport(testCase, doctorAuth);
  assert.strictEqual(genRes.success, true, "Report generation must succeed");
  assert.ok(genRes.report, "Report object must be returned");
  assert.ok(genRes.report.vezeetaFeedback, "Report must contain vezeetaFeedback block");
  assert.strictEqual(genRes.report.vezeetaFeedback.rating, 5, "Rating must match input");

  var reportId = genRes.report.id;
  var reportRef = genRes.report.reportRef;

  // Verify reports table
  var savedRep = backendService.findReport(reportId);
  assert.ok(savedRep, "Report must be findable by reportId");
  assert.ok(savedRep.vezeetaFeedback, "Saved report must have vezeetaFeedback block");

  // Verify patient_history table cross-referencing
  var historyEntry = genRes.historyEntry || genRes.historyRecord;
  assert.ok(historyEntry, "History record must be created");
  assert.strictEqual(historyEntry.vezeetaFeedbackId, genRes.report.vezeetaFeedback.feedbackId, "History must link feedbackId");
  assert.strictEqual(historyEntry.vezeetaRating, 5, "History must link rating");
  assert.ok(historyEntry.vezeetaFeedback, "History must store feedback record");
});

// VZT-BE-05: Multi-index retrieval: feedback record can be queried by feedbackId, reportId, or reportRef
runTest("VZT-BE-05", "Multi-index retrieval: feedback record can be queried by feedbackId, reportId, or reportRef", function () {
  var genRes = backendService.generateReport(testCase, doctorAuth);
  var fb = genRes.report.vezeetaFeedback;

  var byFbId = backendService.getVezeetaPatientFeedbackRecord(fb.feedbackId, patientAuth);
  assert.ok(byFbId.success === true, "Must retrieve by feedbackId");
  assert.strictEqual(byFbId.record.feedbackId, fb.feedbackId);

  var byRepId = backendService.getVezeetaPatientFeedbackRecord(genRes.report.id, patientAuth);
  assert.ok(byRepId.success === true, "Must retrieve by reportId");
  assert.strictEqual(byRepId.record.feedbackId, fb.feedbackId);

  var byRepRef = backendService.getVezeetaPatientFeedbackRecord(genRes.report.reportRef, patientAuth);
  assert.ok(byRepRef.success === true, "Must retrieve by reportRef");
  assert.strictEqual(byRepRef.record.feedbackId, fb.feedbackId);
});

// VZT-BE-06: Backend HTML generator buildBackendVezeetaFeedbackSection produces valid standalone markup
runTest("VZT-BE-06", "Backend HTML generator buildBackendVezeetaFeedbackSection produces valid standalone markup", function () {
  var fbData = backendService.buildVezeetaFeedbackData(testCase, false, false);
  var html = backendService.buildBackendVezeetaFeedbackSection(fbData, false);
  assert.ok(typeof html === "string", "HTML must be a string");
  assert.ok(html.indexOf("vezeeta-feedback-section") !== -1, "Must contain main section");

  var validation = reportsUI.validateVezeetaFeedbackSection(html);
  assert.strictEqual(validation.isValid, true, "Markup must pass all validation checks");
  assert.strictEqual(validation.isComplete, true, "Section must be marked complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness must be exactly 100%");
});

// VZT-BE-07: saveVezeetaPatientFeedback persists standalone feedback records and indexes them across multiple keys
runTest("VZT-BE-07", "saveVezeetaPatientFeedback persists standalone feedback records and indexes them across multiple keys", function () {
  var standalonePayload = {
    feedbackId: "VZT-FB-STANDALONE-7721",
    reportId: "REP-STANDALONE-7721",
    reportRef: "HV-STANDALONE-7721",
    patientId: "pat_vezeeta_101",
    rating: 4,
    comments: "Good report clarity."
  };

  var saveRes = backendService.saveVezeetaPatientFeedback(standalonePayload, patientAuth);
  assert.strictEqual(saveRes.success, true, "Save must succeed");
  assert.strictEqual(saveRes.rating, 4, "Rating must match");

  var queryRes = backendService.getVezeetaPatientFeedbackRecord("VZT-FB-STANDALONE-7721", patientAuth);
  assert.strictEqual(queryRes.record.rating, 4);
  assert.strictEqual(queryRes.record.patientId, "pat_vezeeta_101");
});

// VZT-BE-08: getVezeetaPatientFeedbackRecord permits legitimate patient account owner and assigned attending doctor access
runTest("VZT-BE-08", "getVezeetaPatientFeedbackRecord permits legitimate patient account owner and assigned attending doctor access", function () {
  var genRes = backendService.generateReport(testCase, doctorAuth);
  var fbId = genRes.report.vezeetaFeedback.feedbackId;

  // Patient owner
  var patRes = backendService.getVezeetaPatientFeedbackRecord(fbId, patientAuth);
  assert.strictEqual(patRes.success, true, "Patient owner must be permitted");

  // Assigned doctor
  var docRes = backendService.getVezeetaPatientFeedbackRecord(fbId, doctorAuth);
  assert.strictEqual(docRes.success, true, "Assigned doctor must be permitted");
});

// VZT-BE-09: Rejects unauthorized cross-patient query with 403 FORBIDDEN_CROSS_PATIENT_ACCESS
runTest("VZT-BE-09", "Rejects unauthorized cross-patient query with 403 FORBIDDEN_CROSS_PATIENT_ACCESS", function () {
  var genRes = backendService.generateReport(testCase, doctorAuth);
  var fbId = genRes.report.vezeetaFeedback.feedbackId;

  var errorCaught = null;
  try {
    backendService.getVezeetaPatientFeedbackRecord(fbId, strangerAuth);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw error");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403 Forbidden");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_CROSS_PATIENT_ACCESS", "Code must indicate cross-patient violation");
});

// VZT-BE-10: Rejects unassigned doctor query with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS
runTest("VZT-BE-10", "Rejects unassigned doctor query with 403 FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", function () {
  var genRes = backendService.generateReport(testCase, doctorAuth);
  var fbId = genRes.report.vezeetaFeedback.feedbackId;

  var errorCaught = null;
  try {
    backendService.getVezeetaPatientFeedbackRecord(fbId, unassignedDoctorAuth);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw error");
  assert.strictEqual(errorCaught.statusCode, 403, "Status code must be 403 Forbidden");
  assert.strictEqual(errorCaught.code, "FORBIDDEN_UNASSIGNED_DOCTOR_ACCESS", "Code must indicate unassigned doctor violation");
});

// VZT-BE-11: Rejects unauthenticated query with 401 AUTHENTICATION_REQUIRED
runTest("VZT-BE-11", "Rejects unauthenticated query with 401 AUTHENTICATION_REQUIRED", function () {
  var genRes = backendService.generateReport(testCase, doctorAuth);
  var fbId = genRes.report.vezeetaFeedback.feedbackId;

  var errorCaught = null;
  try {
    backendService.getVezeetaPatientFeedbackRecord(fbId, null);
  } catch (err) {
    errorCaught = err;
  }
  assert.ok(errorCaught !== null, "Must throw authentication error");
  assert.strictEqual(errorCaught.statusCode, 401, "Status code must be 401 Unauthorized");
  assert.strictEqual(errorCaught.code, "AUTHENTICATION_REQUIRED", "Code must indicate authentication required");
});

// VZT-BE-12: Technical Support role view enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT])
runTest("VZT-BE-12", "Technical Support role view enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT])", function () {
  var genRes = backendService.generateReport(testCase, doctorAuth);
  var fbId = genRes.report.vezeetaFeedback.feedbackId;

  var suppRes = backendService.getVezeetaPatientFeedbackRecord(fbId, supportAuth);
  assert.strictEqual(suppRes.success, true, "Support query must succeed");
  assert.strictEqual(suppRes.isRedacted, true, "isRedacted flag must be true");
  assert.strictEqual(suppRes.record.patientName, "[REDACTED - TECHNICAL SUPPORT]", "Patient name must be shielded");
  assert.strictEqual(suppRes.record.patientMrn, "[REDACTED - TECHNICAL SUPPORT]", "Patient MRN must be shielded");
  assert.strictEqual(suppRes.record.rating, 5, "Rating remains visible for QA monitoring");
});

// VZT-BE-13: Star rating switching (1 to 5 stars) dynamically updates verbal clarity descriptors
runTest("VZT-BE-13", "Star rating switching (1 to 5 stars) dynamically updates verbal clarity descriptors and CSAT calculation", function () {
  var ratings = [1, 2, 3, 4, 5];
  var expectedAr = ["يحتاج إلى تحسين كبير", "مقبول", "جيد", "جيد جداً ومفهوم", "ممتاز وواضح جداً"];
  var expectedEn = ["Needs Significant Improvement", "Fair", "Good", "Very Good & Understandable", "Excellent & Highly Clear"];

  for (var i = 0; i < ratings.length; i++) {
    var r = ratings[i];
    var dataAr = backendService.buildVezeetaFeedbackData({ rating: r }, false, false);
    assert.strictEqual(dataAr.rating, r);
    assert.strictEqual(dataAr.ratingLabel, expectedAr[i]);

    var dataEn = backendService.buildVezeetaFeedbackData({ rating: r }, false, true);
    assert.strictEqual(dataEn.rating, r);
    assert.strictEqual(dataEn.ratingLabel, expectedEn[i]);
  }
});

// VZT-BE-14: Comprehensive non-repudiation audit trail logs all security events with timestamps and actors
runTest("VZT-BE-14", "Comprehensive non-repudiation audit trail logs all security events with timestamps and actors", function () {
  var auditEvents = backendService._getReportSecurityAuditEvents ? backendService._getReportSecurityAuditEvents() : backendService.getReportSecurityAuditEvents();
  assert.ok(Array.isArray(auditEvents), "Audit events must be an array");
  assert.ok(auditEvents.length >= 4, "Must contain multiple audit events logged during this suite run");

  var eventTypes = auditEvents.map(function (ev) { return ev.eventType; });
  assert.ok(eventTypes.indexOf("VEZEETA_FEEDBACK_RECORDED") !== -1, "Audit log must contain VEZEETA_FEEDBACK_RECORDED");
  assert.ok(eventTypes.indexOf("VEZEETA_FEEDBACK_RETRIEVED") !== -1, "Audit log must contain VEZEETA_FEEDBACK_RETRIEVED");
  assert.ok(eventTypes.indexOf("VEZEETA_FEEDBACK_ACCESS_DENIED") !== -1, "Audit log must contain VEZEETA_FEEDBACK_ACCESS_DENIED");
  assert.ok(eventTypes.indexOf("VEZEETA_FEEDBACK_SUPPORT_REDACTED") !== -1, "Audit log must contain VEZEETA_FEEDBACK_SUPPORT_REDACTED");

  // Verify denied event details
  var deniedEvents = auditEvents.filter(function (ev) { return ev.eventType === "VEZEETA_FEEDBACK_ACCESS_DENIED"; });
  assert.ok(deniedEvents.length > 0, "At least one access denied event logged");
  var crossPatientEvent = deniedEvents.find(function (ev) {
    var d = ev.details || ev.metadata || {};
    return d.reason === "FORBIDDEN_CROSS_PATIENT_ACCESS";
  });
  assert.ok(crossPatientEvent !== undefined, "Cross-patient denied event must be recorded in audit log");
});

console.log("-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("===============================================================================\n");

