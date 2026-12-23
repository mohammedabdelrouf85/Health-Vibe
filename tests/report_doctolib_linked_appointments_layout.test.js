/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #105: Doctolib™ Care Journey & Linked Clinic Appointments — Layout & Template Tests
 *
 * Benchmark: Doctolib (Doctolib™ Mon Parcours de Soins / Linked Clinic Consultations)
 * Standards: Coordinated Care Pathway, Cross-Platform Responsive, Zero-PHI Shielding, High-Res Print
 * Priority: P1 Highest MVP | Product / Frontend | Template & Layout
 *
 * Verifies:
 * 1.  DOC-APT-01: ReportsUI exports all required Doctolib Linked Appointments layout and formatting methods.
 * 2.  DOC-APT-02: Renders container (.doctolib-appointments-section) with Doctolib brand gradient, logo badge, and Care Journey pill.
 * 3.  DOC-APT-03: Renders 4-phase Care Journey Stepper (Clinical Assessment -> Appointment Booked -> Consultation -> Follow-up).
 * 4.  DOC-APT-04: Renders distinct consultation type badges for In-Clinic Consultation and Teleconsultation Video.
 * 5.  DOC-APT-05: Renders distinct clinical status badges for Confirmed, Completed, and Follow-up Scheduled.
 * 6.  DOC-APT-06: Formats appointment date, time, and facility location strictly enclosed in BiDi isolation containers.
 * 7.  DOC-APT-07: Formats attending practitioner details, specialty, and RPPS license numbers.
 * 8.  DOC-APT-08: Renders fast check-in digital QR code pass with SVG QR matrix and digital check-in token.
 * 9.  DOC-APT-09: Renders actionable interactive CTA buttons for View Pass, Add to Calendar, and Clinic Directions.
 * 10. DOC-APT-10: BiDi isolation integrity strictly prevents numeric and sign flipping across dates, times, booking refs, and MRN.
 * 11. DOC-APT-11: Technical Support role enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) across patient and doctor identifiers.
 * 12. DOC-APT-12: Anti-XSS defense neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields.
 * 13. DOC-APT-13: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages) achieves 100% PASS rate.
 * 14. DOC-APT-14: Complete system parity across reports-ui.js, styles.css, i18n.js, and mobile Flutter files.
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
console.log(" Suite #105: HealthVibe Care Journey & Linked Clinic Appointments — Layout Tests ");
console.log(" Benchmark: HealthVibe | Priority: P1 Highest MVP | Node v8.11.1");
console.log("===============================================================================\n");

var mockCertifiedAppointmentData = {
  id: "case_doc_care_001",
  caseId: "case_doc_care_001",
  reportId: "REP-DOC-2026-9921",
  appointmentId: "DOC-APT-2026-9921",
  bookingRef: "DOC-REF-8842",
  consultationType: "in_clinic",
  status: "confirmed",
  appointmentDate: "2026-11-05",
  appointmentTime: "10:30 AM",
  clinicName: "مركز النيل الطبي التخصصي - عيادات الصدرية والباطنة",
  clinicNameEn: "Nile Specialized Medical Center - Pulmonology Practice",
  clinicAddress: "14 شارع القصر العيني، المعادي، القاهرة، مصر",
  clinicAddressEn: "14 Qasr El-Aini St., Maadi, Cairo, Egypt",
  doctorName: "د. كريم فؤاد",
  doctorNameEn: "Dr. Karim Fouad, MD",
  doctorSpecialty: "استشاري الأمراض الصدرية والجهاز التنفسي",
  doctorSpecialtyEn: "Consultant Pulmonologist & Respiratory Care",
  rppsNumber: "RPPS: 10003892147",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-DOC-9921-X",
  careJourneyStep: 2,
  qrCheckinToken: "DOC-CHK-9921-2026"
};

// DOC-APT-01: ReportsUI exports all required Doctolib Linked Appointments layout and formatting methods
runTest("DOC-APT-01", "ReportsUI exports all required HealthVibe Linked Appointments layout and formatting methods", function () {
  assert.strictEqual(typeof reportsUI.sanitizeDoctolibAppointmentsText, "function", "sanitizeDoctolibAppointmentsText must be exported");
  assert.strictEqual(typeof reportsUI.formatDoctolibLinkedAppointmentsData, "function", "formatDoctolibLinkedAppointmentsData must be exported");
  assert.strictEqual(typeof reportsUI.renderDoctolibLinkedAppointmentsSection, "function", "renderDoctolibLinkedAppointmentsSection must be exported");
  assert.strictEqual(typeof reportsUI.validateDoctolibLinkedAppointmentsSection, "function", "validateDoctolibLinkedAppointmentsSection must be exported");
  assert.strictEqual(typeof reportsUI.simulateDoctolibLinkedAppointmentsPlatformRendering, "function", "simulateDoctolibLinkedAppointmentsPlatformRendering must be exported");
});

// DOC-APT-02: Renders container (.doctolib-appointments-section) with Doctolib brand gradient, logo badge, and Care Journey pill
runTest("DOC-APT-02", "Renders container (.doctolib-appointments-section) with HealthVibe brand gradient, logo badge, and Care Journey pill", function () {
  var html = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isEn: false });

  assert.ok(html.indexOf("doctolib-appointments-section") !== -1, "Must contain root section container");
  assert.ok(html.indexOf("doctolib-appointments-hero") !== -1, "Must contain hero banner");
  assert.ok(html.indexOf("doctolib-logo-badge") !== -1, "Must contain HealthVibe logo badge");
  assert.ok(html.indexOf("doctolib-care-journey-badge") !== -1, "Must contain Care Journey badge");
  assert.ok(html.indexOf("HealthVibe Mon Parcours de Soins") !== -1, "Must display HealthVibe care pathway text");
});

// DOC-APT-03: Renders 4-phase Care Journey Stepper with active progress indicators
runTest("DOC-APT-03", "Renders 4-phase Care Journey Stepper with active progress indicators", function () {
  var html = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isEn: false });

  assert.ok(html.indexOf("doctolib-journey-stepper") !== -1, "Must contain stepper container");
  assert.ok(html.indexOf("1. التقييم السريري") !== -1, "Step 1 label must be present");
  assert.ok(html.indexOf("2. حجز الموعد") !== -1, "Step 2 label must be present");
  assert.ok(html.indexOf("3. استشارة الطبيب") !== -1, "Step 3 label must be present");
  assert.ok(html.indexOf("4. خطة العلاج والمتابعة") !== -1, "Step 4 label must be present");
  assert.ok(html.indexOf("doctolib-step-item active") !== -1, "Must show active progress state");
});

// DOC-APT-04: Renders distinct consultation type badges for In-Clinic Consultation and Teleconsultation Video
runTest("DOC-APT-04", "Renders distinct consultation type badges for In-Clinic Consultation and Teleconsultation Video", function () {
  // In-Clinic
  var htmlInClinic = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isEn: false });
  assert.ok(htmlInClinic.indexOf("doctolib-type-in-clinic") !== -1, "In-clinic badge class must be present");
  assert.ok(htmlInClinic.indexOf("زيارة عيادة حضورية") !== -1, "In-clinic Arabic text must be present");

  // Telehealth
  var telehealthData = Object.assign({}, mockCertifiedAppointmentData, { consultationType: "telehealth" });
  var htmlTelehealth = reportsUI.renderDoctolibLinkedAppointmentsSection(telehealthData, { isEn: true });
  assert.ok(htmlTelehealth.indexOf("doctolib-type-telehealth") !== -1, "Telehealth badge class must be present");
  assert.ok(htmlTelehealth.indexOf("Teleconsultation Video Visit") !== -1, "Telehealth English text must be present");
});

// DOC-APT-05: Renders distinct clinical status badges for Confirmed, Completed, and Follow-up Scheduled
runTest("DOC-APT-05", "Renders distinct clinical status badges for Confirmed, Completed, and Follow-up Scheduled", function () {
  // Confirmed
  var htmlConfirmed = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isEn: false });
  assert.ok(htmlConfirmed.indexOf("doctolib-status-confirmed") !== -1, "Confirmed status badge must be present");

  // Completed
  var completedData = Object.assign({}, mockCertifiedAppointmentData, { status: "completed" });
  var htmlCompleted = reportsUI.renderDoctolibLinkedAppointmentsSection(completedData, { isEn: false });
  assert.ok(htmlCompleted.indexOf("doctolib-status-completed") !== -1, "Completed status badge must be present");

  // Follow-up
  var followupData = Object.assign({}, mockCertifiedAppointmentData, { status: "followup" });
  var htmlFollowup = reportsUI.renderDoctolibLinkedAppointmentsSection(followupData, { isEn: false });
  assert.ok(htmlFollowup.indexOf("doctolib-status-followup") !== -1, "Follow-up status badge must be present");
});

// DOC-APT-06: Formats appointment date, time, and facility location strictly enclosed in BiDi isolation containers
runTest("DOC-APT-06", "Formats appointment date, time, and facility location strictly enclosed in BiDi isolation containers", function () {
  var html = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isEn: false });

  assert.ok(html.indexOf('<bdi class="doctolib-bidi-token">' + mockCertifiedAppointmentData.appointmentDate + '</bdi>') !== -1, "Appointment date must be in <bdi>");
  assert.ok(html.indexOf('<bdi class="doctolib-bidi-token">' + mockCertifiedAppointmentData.appointmentTime + '</bdi>') !== -1, "Appointment time must be in <bdi>");
  assert.ok(html.indexOf(mockCertifiedAppointmentData.clinicName) !== -1, "Clinic name must be rendered");
  assert.ok(html.indexOf(mockCertifiedAppointmentData.clinicAddress) !== -1, "Clinic address must be rendered");
});

// DOC-APT-07: Formats attending practitioner details, specialty, and RPPS license numbers
runTest("DOC-APT-07", "Formats attending practitioner details, specialty, and RPPS license numbers", function () {
  var html = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isEn: false });

  assert.ok(html.indexOf(mockCertifiedAppointmentData.doctorName) !== -1, "Doctor name must be rendered");
  assert.ok(html.indexOf(mockCertifiedAppointmentData.doctorSpecialty) !== -1, "Doctor specialty must be rendered");
  assert.ok(html.indexOf('<bdi class="doctolib-bidi-token">' + mockCertifiedAppointmentData.rppsNumber + '</bdi>') !== -1, "RPPS number must be in <bdi>");
});

// DOC-APT-08: Renders fast check-in digital QR code pass with SVG QR matrix and digital check-in token
runTest("DOC-APT-08", "Renders fast check-in digital QR code pass with SVG QR matrix and digital check-in token", function () {
  var html = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isEn: false });

  assert.ok(html.indexOf("doctolib-qr-checkin-row") !== -1, "QR check-in row must be present");
  assert.ok(html.indexOf("doctolib-qr-matrix") !== -1, "SVG QR matrix must be rendered");
  assert.ok(html.indexOf('<bdi class="doctolib-bidi-token">' + mockCertifiedAppointmentData.qrCheckinToken + '</bdi>') !== -1, "QR check-in token must be isolated in <bdi>");
});

// DOC-APT-09: Renders actionable interactive CTA buttons for View Pass, Add to Calendar, and Clinic Directions
runTest("DOC-APT-09", "Renders actionable interactive CTA buttons for View Pass, Add to Calendar, and Clinic Directions", function () {
  var html = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isEn: false });

  assert.ok(html.indexOf("doctolib-actions-row") !== -1, "Actions row must be present");
  assert.ok(html.indexOf("doctolib-view-pass-btn") !== -1, "View Pass button must be present");
  assert.ok(html.indexOf("doctolib-calendar-btn") !== -1, "Add to Calendar button must be present");
  assert.ok(html.indexOf("doctolib-directions-btn") !== -1, "Clinic Directions button must be present");
  assert.ok(html.indexOf('onclick="openDoctolibAppointmentPass(') !== -1, "Onclick handler must be attached");
});

// DOC-APT-10: BiDi isolation integrity strictly prevents numeric and sign flipping across dates, times, booking refs, and MRN
runTest("DOC-APT-10", "BiDi isolation integrity strictly prevents numeric and sign flipping across dates, times, booking refs, and MRN", function () {
  var html = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isEn: false });

  assert.ok(html.indexOf('<bdi class="doctolib-bidi-token" style="color: #0082c3;">' + mockCertifiedAppointmentData.bookingRef + '</bdi>') !== -1, "Booking ref must be in <bdi>");
  assert.ok(html.indexOf('<bdi class="doctolib-bidi-token">' + mockCertifiedAppointmentData.patientMrn + '</bdi>') !== -1, "Patient MRN must be in <bdi>");
});

// DOC-APT-11: Technical Support role enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) across patient and doctor identifiers
runTest("DOC-APT-11", "Technical Support role enforces Zero-PHI masking across patient and doctor identifiers", function () {
  var htmlSupport = reportsUI.renderDoctolibLinkedAppointmentsSection(mockCertifiedAppointmentData, { isSupport: true, role: "support" });

  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must tag data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Must contain masked PHI string");
  assert.strictEqual(htmlSupport.indexOf("د. هدى عبد الرحيم المنشاوي"), -1, "Patient real name must never leak in support view");
  assert.strictEqual(htmlSupport.indexOf("HV-DOC-9921-X"), -1, "Patient MRN must never leak in support view");
});

// DOC-APT-12: Anti-XSS defense neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields
runTest("DOC-APT-12", "Anti-XSS defense neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields", function () {
  var xssData = {
    appointmentId: 'DOC-APT<script>alert(1)</script>',
    bookingRef: 'DOC-REF<iframe src="evil.com"></iframe>',
    clinicName: 'Clinic<img src=x onerror=alert(2)>',
    clinicAddress: 'Address<svg onload=alert(3)>',
    doctorName: 'Dr. Bad<a href="javascript:alert(4)">Click</a>',
    patientName: 'Patient<script>bad()</script>'
  };

  var xssHtml = reportsUI.renderDoctolibLinkedAppointmentsSection(xssData, { isEn: false });

  assert.strictEqual(xssHtml.indexOf("<script"), -1, "<script> tag must be neutralised");
  assert.strictEqual(xssHtml.indexOf("<img"), -1, "<img> tag must be neutralised");
  assert.strictEqual(xssHtml.indexOf("<iframe"), -1, "<iframe> tag must be neutralised");
  assert.strictEqual(xssHtml.indexOf("<svg onload="), -1, "<svg onload=> must be neutralised");
  assert.strictEqual(xssHtml.indexOf('href="javascript:'), -1, "javascript: pseudo-protocol must be blocked");
  assert.ok(xssHtml.indexOf("&lt;script&gt;") !== -1, "Script tags must be safely entity-escaped");
});

// DOC-APT-13: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages) achieves 100% PASS rate
runTest("DOC-APT-13", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages) achieves 100% PASS rate", function () {
  var platforms = ["android", "ios", "windows", "print"];
  var securityStates = [false, true];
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
        assert.strictEqual(sim.completenessScore, 100, "Scenario " + plat + " must achieve 100% completeness score");
        if (isSup) {
          assert.ok(sim.renderedHtml.indexOf('data-support-redacted="true"') !== -1, "Support scenario must include data-support-redacted='true'");
        }
        count++;
      }
    }
  }

  assert.strictEqual(count, 16, "Must verify all 16 cross-platform simulation matrix scenarios");
});

// DOC-APT-14: Complete system parity across reports-ui.js, styles.css, i18n.js, and mobile Flutter files
runTest("DOC-APT-14", "Complete system parity across reports-ui.js, styles.css, i18n.js, and mobile Flutter files", function () {
  // Check reports-ui.js exports
  assert.strictEqual(typeof reportsUI.renderDoctolibLinkedAppointmentsSection, "function");
  assert.strictEqual(typeof reportsUI.validateDoctolibLinkedAppointmentsSection, "function");
  assert.strictEqual(typeof reportsUI.simulateDoctolibLinkedAppointmentsPlatformRendering, "function");

  // Check styles.css
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");
  assert.ok(cssContent.indexOf(".doctolib-appointments-section") !== -1, "Styles must define .doctolib-appointments-section");
  assert.ok(cssContent.indexOf(".doctolib-care-journey-badge") !== -1, "Styles must define .doctolib-care-journey-badge");
  assert.ok(cssContent.indexOf(".doctolib-journey-stepper") !== -1, "Styles must define .doctolib-journey-stepper");
  assert.ok(cssContent.indexOf(".doctolib-appointment-card") !== -1, "Styles must define .doctolib-appointment-card");
  assert.ok(cssContent.indexOf("@media print") !== -1, "Print media rules must be defined");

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
console.log("-------------------------------------------------------------------------------\n");

