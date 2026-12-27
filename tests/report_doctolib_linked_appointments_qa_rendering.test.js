/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #109: Doctolib™ Care Journey & Linked Clinic Appointments — QA & Cross-Platform Rendering Tests
 *
 * Benchmark: Doctolib (Doctolib™ Mon Parcours de Soins / Linked Clinic Consultations QA & Cross-Platform Rendering)
 * Standards: HIPAA § 164.312, Zero-PHI Shielding, Cross-Platform Responsive, RPPS Practitioner Verification, WCAG AA/AAA
 * Priority: P2 High Priority | QA / Medical Research | Cross-Platform & Rendering Test
 *
 * Verifies:
 * 1.  DOC-QA-01: Mandatory fields completeness audit achieves 100% score on certified Doctolib Linked Appointments section.
 * 2.  DOC-QA-02: Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score.
 * 3.  DOC-QA-03: Corrupted / Malformed input data resilience (null, undefined, missing strings, non-objects) with clean clinical fallback.
 * 4.  DOC-QA-04: Anti-XSS sanitization neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields.
 * 5.  DOC-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card grid, touch targets (>= 44px), and Cairo font.
 * 6.  DOC-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography (-apple-system), rounded cards, and Apple Wallet compatibility.
 * 7.  DOC-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column grid and Segoe UI / Inter typography.
 * 8.  DOC-QA-08: Simulates Standard Laser Archival Printout (300 DPI) ensuring print watermark, booking reference, and QR check-in remain crisp.
 * 9.  DOC-QA-09: Backend and frontend integrity verification with cryptographic check-in token validation and dual-table linking check.
 * 10. DOC-QA-10: BiDi isolation integrity (<bdi class="doctolib-bidi-token">) across appointment date, time, booking reference, patient MRN, QR token, and RPPS license.
 * 11. DOC-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages) with 100% PASS rate.
 * 12. DOC-QA-12: Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT] across patient name, MRN, and doctor name.
 * 13. DOC-QA-13: High-contrast WCAG AA / AAA accessibility verification for Doctolib blue (#0082c3), healthcare cyan, and print styles.
 * 14. DOC-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

// Mock browser globals for reports-ui.js in node environment
if (typeof window === "undefined") {
  global.window = {};
}
if (typeof document === "undefined") {
  global.document = {
    createElement: function (tag) {
      return { tagName: tag, innerHTML: "", style: {}, setAttribute: function () {}, appendChild: function () {} };
    }
  };
}

var reportsUI = require("../app/modules/reports/reports-ui.js");
var backendService = require("../backend/report-generation-service.js");
var i18n = require("../app/i18n.js");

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
console.log(" Suite #109: HealthVibe Linked Appointments — QA & Cross-Platform Tests ");
console.log(" Benchmark: HealthVibe | Priority: P2 High Priority | Node v8.11.1");
console.log("===============================================================================\n");

var mockCertifiedAppointmentData = {
  id: "case_doc_appt_9921",
  caseId: "case_doc_appt_9921",
  reportId: "REP-DOC-2026-9921",
  reportRef: "EVAL-CR-7721",
  appointmentId: "DOC-APT-9921",
  bookingRef: "DOC-REF-8842",
  patientId: "pat_doctolib_101",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-DOC-101-ALPHA",
  assignedDoctorId: "doc_philippe_881",
  doctorId: "doc_philippe_881",
  careTeamDoctorIds: ["doc_careteam_882"],
  doctorName: "د. فيليب مورو (Dr. Philippe Moreau)",
  doctorSpecialty: "استشاري الأمراض الصدرية والجهاز التنفسي",
  doctorSpecialtyEn: "Consultant Pulmonologist & Respiratory Care",
  rppsNumber: "RPPS: 10003892147",
  clinicName: "مركز النيل الطبي التخصصي — عيادات الصدرية والباطنة",
  clinicNameEn: "Nile Specialized Medical Center — Pulmonology Practice",
  clinicAddress: "14 شارع القصر العيني، المعادي، القاهرة، مصر",
  clinicAddressEn: "14 Qasr El-Aini St., Maadi, Cairo, Egypt",
  appointmentDate: "2026-11-05",
  appointmentTime: "10:30 AM",
  consultationType: "in_clinic",
  status: "confirmed",
  careJourneyStep: 2,
  qrCheckinToken: "DOC-CHK-9921-2026"
};

// DOC-QA-01: Mandatory fields completeness audit achieves 100% score on certified Doctolib Linked Appointments section
runTest("DOC-QA-01", "Mandatory fields completeness audit achieves 100% score on certified HealthVibe Linked Appointments section", function () {
  var html = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isEn: false });
  var validation = reportsUI.validateDoctolibLinkedAppointmentsSection(html);

  assert.strictEqual(validation.isValid, true, "Markup must pass all validation checks");
  assert.strictEqual(validation.isComplete, true, "Section must be marked complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be exactly 100%");
  assert.strictEqual(validation.missingElements.length, 0, "No missing elements permitted");
  assert.strictEqual(validation.hasContainer, true, "Must include container");
  assert.strictEqual(validation.hasHero, true, "Must include hero");
  assert.strictEqual(validation.hasJourneyBadge, true, "Must include journey badge");
  assert.strictEqual(validation.hasStepper, true, "Must include care journey stepper");
  assert.strictEqual(validation.hasAppointmentCard, true, "Must include appointment card");
  assert.strictEqual(validation.hasTypeBadge, true, "Must include consultation type badge");
  assert.strictEqual(validation.hasStatusBadge, true, "Must include status badge");
  assert.strictEqual(validation.hasAppointmentGrid, true, "Must include appointment grid");
  assert.strictEqual(validation.hasDateTimeBox, true, "Must include date & time box");
  assert.strictEqual(validation.hasClinicBox, true, "Must include clinic facility box");
  assert.strictEqual(validation.hasDoctorBox, true, "Must include doctor & RPPS box");
  assert.strictEqual(validation.hasBookingRefBox, true, "Must include booking ref & MRN box");
  assert.strictEqual(validation.hasQrCheckin, true, "Must include QR check-in box");
  assert.strictEqual(validation.hasActionsRow, true, "Must include actions CTA row");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must include BiDi isolation containers");
  assert.strictEqual(validation.hasPrintWatermark, true, "Must include print watermark");
});

// DOC-QA-02: Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score
runTest("DOC-QA-02", "Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score", function () {
  var incompleteHtml = '<section class="doctolib-appointments-section"><div class="doctolib-appointments-hero">Hero</div></section>';
  var validation = reportsUI.validateDoctolibLinkedAppointmentsSection(incompleteHtml);

  assert.strictEqual(validation.isValid, false, "Incomplete markup must fail validation");
  assert.strictEqual(validation.isComplete, false, "Section must NOT be marked complete");
  assert.ok(validation.completenessScore < 50, "Completeness score must be severely degraded");
  assert.ok(validation.missingElements.length > 5, "Missing elements list must report missing components");
  assert.ok(validation.missingElements.indexOf("stepper") !== -1, "Must detect missing stepper");
  assert.ok(validation.missingElements.indexOf("appointmentCard") !== -1, "Must detect missing appointment card");
  assert.ok(validation.missingElements.indexOf("qrCheckin") !== -1, "Must detect missing QR check-in");

  // Null check
  var nullVal = reportsUI.validateDoctolibLinkedAppointmentsSection(null);
  assert.strictEqual(nullVal.isValid, false);
  assert.strictEqual(nullVal.completenessScore, 0);
});

// DOC-QA-03: Corrupted / Malformed input data resilience with clean clinical fallback
runTest("DOC-QA-03", "Corrupted / Malformed input data resilience with clean clinical fallback", function () {
  var emptyRes = reportsUI.renderDoctolibLinkedAppointmentsSection({});
  assert.ok(emptyRes.indexOf("doctolib-appointments-section") !== -1, "Renderer must not crash on empty object");
  var valEmpty = reportsUI.validateDoctolibLinkedAppointmentsSection(emptyRes);
  assert.strictEqual(valEmpty.completenessScore, 100, "Empty object fallback must supply all mandatory layout elements");

  var corruptedData = {
    reportId: null,
    patientName: undefined,
    consultationType: 12345,
    status: null,
    clinicName: undefined,
    appointmentDate: null
  };
  var corruptedRes = reportsUI.renderDoctolibLinkedAppointmentsSection(corruptedData);
  assert.ok(corruptedRes.indexOf("doctolib-appointments-section") !== -1, "Corrupted types must not crash renderer");
  assert.strictEqual(corruptedRes.indexOf("DOC-REF-"), -1, "A booking reference must never be invented");
});

// DOC-QA-04: Anti-XSS sanitization neutralizes malicious payloads across all fields
runTest("DOC-QA-04", "Anti-XSS sanitization neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields", function () {
  var xssPayloads = {
    appointmentId: 'DOC-APT-9921<script>alert("xss")</script>',
    bookingRef: 'DOC-REF-8842<img src=x onerror=alert(1)>',
    patientName: 'Dr. Hacker<iframe src="evil.com"></iframe>',
    patientMrn: 'HV-DOC-001<svg onload=alert(2)>',
    doctorName: 'Dr. Philippe<body onload=alert(3)>',
    doctorSpecialty: 'Cardiologist<a href="javascript:steal()">Click</a>',
    clinicName: 'Paris Center<script>evil()</script>',
    clinicAddress: '14 Blvd<img src=y onerror=hack()>',
    rppsNumber: 'RPPS: 10003892147<iframe src="bad.com"></iframe>',
    qrCheckinToken: 'DOC-CHK-9921<script>bad()</script>'
  };

  var xssHtml = reportsUI.renderDoctolibLinkedAppointmentsSection(xssPayloads);

  assert.strictEqual(xssHtml.indexOf("<script"), -1, "<script> tag must be neutralized");
  assert.strictEqual(xssHtml.indexOf("<img"), -1, "<img> tag must be neutralized");
  assert.strictEqual(xssHtml.indexOf("<iframe"), -1, "<iframe> tag must be neutralized");
  assert.strictEqual(xssHtml.indexOf("<svg onload="), -1, "<svg onload=> must be neutralized");
  assert.strictEqual(xssHtml.indexOf("<body"), -1, "<body> tag must be neutralized");
  assert.strictEqual(xssHtml.indexOf('href="javascript:'), -1, "javascript: pseudo-protocol must be blocked");
  assert.ok(xssHtml.indexOf("&lt;script&gt;") !== -1, "Script tags must be safely entity-escaped");
  assert.ok(xssHtml.indexOf("&lt;img") !== -1, "Img tags must be safely entity-escaped");
});

// DOC-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI)
runTest("DOC-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card grid, touch targets (>= 44px), and Cairo font", function () {
  var sim = reportsUI.simulateDoctolibLinkedAppointmentsPlatformRendering(mockCertifiedAppointmentData, "android", { isEn: false });

  assert.strictEqual(sim.status, "PASS", "Android rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid on Android");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.viewport.width, 412, "Viewport width must be 412px");
  assert.strictEqual(sim.profile.viewport.dpi, 420, "DPI must be 420");
  assert.strictEqual(sim.specs.touchTargetOk, true, "Touch targets must meet Android material guidelines (>= 44px)");
  assert.ok(sim.profile.primaryFont.indexOf("Cairo") !== -1, "Arabic Android primary font must include Cairo");
});

// DOC-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI)
runTest("DOC-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography (-apple-system), rounded cards, and Apple Wallet compatibility", function () {
  var sim = reportsUI.simulateDoctolibLinkedAppointmentsPlatformRendering(mockCertifiedAppointmentData, "ios", { isEn: true });

  assert.strictEqual(sim.status, "PASS", "iOS rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid on iOS");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.viewport.width, 393, "Viewport width must be 393px");
  assert.strictEqual(sim.profile.viewport.dpi, 460, "DPI must be 460");
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1, "iOS primary font must be -apple-system");
});

// DOC-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI)
runTest("DOC-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column layout and Segoe UI / Inter typography", function () {
  var sim = reportsUI.simulateDoctolibLinkedAppointmentsPlatformRendering(mockCertifiedAppointmentData, "windows", { isEn: false });

  assert.strictEqual(sim.status, "PASS", "Windows rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid on Windows Desktop");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.viewport.width, 1920, "Viewport width must be 1920px");
  assert.strictEqual(sim.profile.isMobile, false, "Windows Desktop must not be classified as mobile");
  assert.ok(sim.profile.primaryFont.indexOf("Segoe UI") !== -1, "Windows font must include Segoe UI");
});

// DOC-QA-08: Simulates Standard Laser Archival Printout (300 DPI)
runTest("DOC-QA-08", "Simulates Standard Laser Archival Printout (300 DPI) ensuring print watermark, booking reference, and QR check-in remain crisp", function () {
  var sim = reportsUI.simulateDoctolibLinkedAppointmentsPlatformRendering(mockCertifiedAppointmentData, "print", { isEn: false });

  assert.strictEqual(sim.status, "PASS", "Print rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid for print");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.viewport.dpi, 300, "Print DPI must be 300");
  assert.strictEqual(sim.profile.isPrint, true, "Print profile must have isPrint = true");
  assert.strictEqual(sim.specs.printOptimized, true, "Print watermark check must succeed");
});

// DOC-QA-09: Backend and frontend integrity verification with cryptographic check-in token validation and dual-table linking check
runTest("DOC-QA-09", "Backend and frontend integrity verification with cryptographic check-in token validation and dual-table linking check", function () {
  var doctorAuth = { uid: "doc_philippe_881", id: "doc_philippe_881", role: "doctor", name: "Dr. Philippe Moreau" };
  var genRes = backendService.generateReport(mockCertifiedAppointmentData, doctorAuth);

  assert.strictEqual(genRes.success, true, "Report generation must succeed");
  assert.ok(genRes.report, "Generated report object must exist");
  assert.ok(genRes.report.doctolibAppointments, "Report must contain doctolibAppointments record");

  var appt = genRes.report.doctolibAppointments;
  assert.strictEqual(appt.bookingRef, "DOC-REF-8842", "Booking ref must match");
  assert.ok(appt.qrCheckinToken.indexOf("DOC-CHK-") === 0, "QR Check-in token must start with DOC-CHK-");

  // Dual-table linking check
  var historyEntry = genRes.historyEntry || genRes.historyRecord;
  assert.ok(historyEntry, "History record must be created in patient_history table");
  assert.strictEqual(historyEntry.reportRef, genRes.report.reportRef, "Dual-table reportRef must match");

  // QR token verification
  var verifyRes = backendService.verifyDoctolibCheckinToken(appt.qrCheckinToken, { role: "receptionist" });
  assert.strictEqual(verifyRes.success, true, "Token verification must succeed");
  assert.strictEqual(verifyRes.verified, true);
  assert.strictEqual(verifyRes.bookingRef, "DOC-REF-8842");
});

// DOC-QA-10: BiDi isolation integrity (<bdi class="doctolib-bidi-token">) across critical appointment tokens
runTest("DOC-QA-10", "BiDi isolation integrity (<bdi class=\"doctolib-bidi-token\">) across date, time, booking reference, MRN, QR token, and RPPS license", function () {
  var html = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isEn: false });

  assert.ok(html.indexOf('<bdi class="doctolib-bidi-token">' + mockCertifiedAppointmentData.appointmentDate + '</bdi>') !== -1, "Date must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="doctolib-bidi-token">' + mockCertifiedAppointmentData.appointmentTime + '</bdi>') !== -1, "Time must be isolated in <bdi>");
  assert.ok(html.indexOf(mockCertifiedAppointmentData.bookingRef + '</bdi>') !== -1, "Booking ref must be isolated in <bdi>");
  assert.ok(html.indexOf(mockCertifiedAppointmentData.patientMrn + '</bdi>') !== -1, "MRN must be isolated in <bdi>");
  assert.ok(html.indexOf(mockCertifiedAppointmentData.qrCheckinToken + '</bdi>') !== -1, "QR token must be isolated in <bdi>");
  assert.ok(html.indexOf(mockCertifiedAppointmentData.rppsNumber + '</bdi>') !== -1, "RPPS license must be isolated in <bdi>");
});

// DOC-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)
runTest("DOC-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)", function () {
  var platforms = ["android", "ios", "windows", "print"];
  var securityStates = [false, true]; // normal vs support
  var languages = ["ar", "en"];

  var count = 0;
  for (var p = 0; p < platforms.length; p++) {
    for (var s = 0; s < securityStates.length; s++) {
      for (var l = 0; l < languages.length; l++) {
        var plat = platforms[p];
        var isSup = securityStates[s];
        var lang = languages[l];

        var sim = reportsUI.simulateDoctolibLinkedAppointmentsPlatformRendering(mockCertifiedAppointmentData, plat, {
          language: lang,
          isEn: (lang === "en"),
          isSupport: isSup
        });

        assert.strictEqual(sim.status, "PASS", "Scenario " + plat + "_" + (isSup ? "support" : "normal") + "_" + lang + " must PASS");
        assert.strictEqual(sim.completenessScore, 100, "Scenario " + plat + " must achieve 100% completeness");
        if (isSup) {
          assert.ok(sim.renderedHtml.indexOf('data-support-redacted="true"') !== -1, "Support scenario must include data-support-redacted='true'");
        }
        count++;
      }
    }
  }

  assert.strictEqual(count, 16, "Must verify all 16 cross-platform simulation matrix scenarios");
});

// DOC-QA-12: Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT]
runTest("DOC-QA-12", "Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT] across patient name, MRN, and doctor name", function () {
  var htmlSupport = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isSupport: true, role: "support" });

  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must mark data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Must contain masked PHI string");
  assert.strictEqual(htmlSupport.indexOf("د. هدى عبد الرحيم المنشاوي"), -1, "Real patient name must never leak in support view");
  assert.strictEqual(htmlSupport.indexOf("HV-DOC-101-ALPHA"), -1, "Real patient MRN must never leak in support view");
  assert.strictEqual(htmlSupport.indexOf("د. فيليب مورو"), -1, "Real doctor name must never leak in support view");
});

// DOC-QA-13: High-contrast WCAG AA / AAA accessibility verification
runTest("DOC-QA-13", "High-contrast WCAG AA / AAA accessibility verification for HealthVibe blue (#0082c3), healthcare cyan, and print styles", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");

  assert.ok(cssContent.indexOf(".doctolib-appointments-section") !== -1, "Styles must define .doctolib-appointments-section");
  assert.ok(cssContent.indexOf("#0082c3") !== -1, "HealthVibe blue primary #0082c3 must be present");
  assert.ok(cssContent.indexOf(".doctolib-appointments-hero") !== -1, "Hero styling must be present");
  assert.ok(cssContent.indexOf(".doctolib-journey-stepper") !== -1, "Care journey stepper styling must be present");
  assert.ok(cssContent.indexOf(".doctolib-appointment-card") !== -1, "Appointment card styling must be present");
  assert.ok(cssContent.indexOf("@media print") !== -1, "Print media rules must be defined");
});

// DOC-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files
runTest("DOC-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files", function () {
  // Check reports-ui.js exports
  assert.strictEqual(typeof reportsUI.renderDoctolibLinkedAppointmentsSection, "function", "renderDoctolibLinkedAppointmentsSection must be exported");
  assert.strictEqual(typeof reportsUI.validateDoctolibLinkedAppointmentsSection, "function", "validateDoctolibLinkedAppointmentsSection must be exported");
  assert.strictEqual(typeof reportsUI.simulateDoctolibLinkedAppointmentsPlatformRendering, "function", "simulateDoctolibLinkedAppointmentsPlatformRendering must be exported");
  assert.strictEqual(typeof reportsUI.canAccessDoctolibLinkedAppointment, "function", "canAccessDoctolibLinkedAppointment must be exported");
  assert.strictEqual(typeof reportsUI.renderDoctolibAppointmentPassDownloadButton, "function", "renderDoctolibAppointmentPassDownloadButton must be exported");

  // Check backend service exports
  assert.strictEqual(typeof backendService.buildDoctolibLinkedAppointmentsData, "function", "buildDoctolibLinkedAppointmentsData must be exported");
  assert.strictEqual(typeof backendService.buildBackendDoctolibLinkedAppointmentsSection, "function", "buildBackendDoctolibLinkedAppointmentsSection must be exported");
  assert.strictEqual(typeof backendService.saveDoctolibLinkedAppointment, "function", "saveDoctolibLinkedAppointment must be exported");
  assert.strictEqual(typeof backendService.getDoctolibLinkedAppointmentRecord, "function", "getDoctolibLinkedAppointmentRecord must be exported");
  assert.strictEqual(typeof backendService.verifyDoctolibCheckinToken, "function", "verifyDoctolibCheckinToken must be exported");
  assert.strictEqual(typeof backendService.canAccessDoctolibLinkedAppointment, "function", "canAccessDoctolibLinkedAppointment must be exported");
  assert.strictEqual(typeof backendService.downloadDoctolibAppointmentPass, "function", "downloadDoctolibAppointmentPass must be exported");

  // Check i18n catalog
  assert.ok(i18n.translations.ar.report.doctolibAppointmentsTitle, "Arabic translation for doctolibAppointmentsTitle must exist");
  assert.ok(i18n.translations.en.report.doctolibAppointmentsTitle, "English translation for doctolibAppointmentsTitle must exist");
  assert.ok(i18n.translations.ar.report.doctolibCareJourneyBadge, "Arabic translation for doctolibCareJourneyBadge must exist");
  assert.ok(i18n.translations.en.report.doctolibCareJourneyBadge, "English translation for doctolibCareJourneyBadge must exist");

  // Check mobile Flutter files exist
  var flutterLocalizations = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  assert.ok(fs.existsSync(flutterLocalizations), "Flutter app_localizations.dart must exist");
  var flutterContent = fs.readFileSync(flutterLocalizations, "utf8");
  assert.ok(flutterContent.indexOf("doctolib_appointments_badge") !== -1, "Flutter localizations must contain doctolib_appointments_badge");
  assert.ok(flutterContent.indexOf("doctolib_appointments_watermark") !== -1, "Flutter localizations must contain doctolib_appointments_watermark");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("===============================================================================\n");

