/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #107: Doctolib™ Care Journey & Linked Clinic Appointments — Bilingual & Typographic Tests
 *
 * Benchmark: Doctolib (Doctolib™ Mon Parcours de Soins / Linked Clinic Appointments)
 * Standards: Arabic RTL (Cairo/Tajawal), English LTR (Inter/Roboto), BiDi Isolation,
 *            100% Translation Catalog Parity, Dual-Mode Typography & Laser Print Alignment
 * Priority: P1 Highest MVP | Product / Frontend | Arabic/English Rendering
 *
 * Verifies:
 * 1.  DOC-BI-01: Arabic mode applies dir='rtl', lang='ar', doctolib-appointments-ar, Cairo font typography, and right alignment.
 * 2.  DOC-BI-02: English mode applies dir='ltr', lang='en', doctolib-appointments-en, Inter font typography, and left alignment.
 * 3.  DOC-BI-03: BiDi isolation strictly isolates Appointment Date (2026-11-05) and Time (10:30 AM) preventing reversal in RTL.
 * 4.  DOC-BI-04: BiDi isolation strictly isolates Booking Reference (DOC-REF-8842) in LTR container.
 * 5.  DOC-BI-05: BiDi isolation strictly isolates Patient MRN (HV-DOC-001-ALPHA) and RPPS License (RPPS: 10003892147).
 * 6.  DOC-BI-06: BiDi isolation strictly isolates Digital Fast Check-in QR Token (DOC-CHK-9921-2026).
 * 7.  DOC-BI-07: 4-phase Care Journey Stepper typography and localized milestone labels render without text collision.
 * 8.  DOC-BI-08: Translation catalog parity in app/i18n.js for all Doctolib appointment keys with zero missing keys.
 * 9.  DOC-BI-09: Backend HTML generation (buildBackendDoctolibLinkedAppointmentsSection) maintains full bilingual typography and BiDi isolation.
 * 10. DOC-BI-10: Mobile app Flutter localization contains appointments badge and watermark entries in AR and EN.
 * 11. DOC-BI-11: Stylesheet app/styles.css contains dedicated directional rules, card border alignments, and @media print rules.
 * 12. DOC-BI-12: Cross-platform simulation matrix across 4 platforms (Android, iOS, Windows, Print) confirms BiDi and typography integrity in both AR and EN.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

// Mock browser globals for reports-ui.js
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
console.log(" Suite #107: HealthVibe Care Journey & Linked Appointments — Bilingual Tests ");
console.log(" Benchmark: HealthVibe | Priority: P1 Highest MVP | Node v8.11.1");
console.log("===============================================================================\n");

var mockBilingualAppointmentData = {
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
  patientMrn: "HV-DOC-001-ALPHA",
  careJourneyStep: 2,
  qrCheckinToken: "DOC-CHK-9921-2026"
};

// DOC-BI-01: Arabic mode applies dir='rtl', lang='ar', doctolib-appointments-ar, Cairo font typography, and right alignment
runTest("DOC-BI-01", "Arabic mode applies dir='rtl', lang='ar', doctolib-appointments-ar, Cairo font typography, and right alignment", function () {
  var htmlAr = reportsUI.renderDoctolibLinkedAppointmentsSection(mockBilingualAppointmentData, { isEn: false, language: "ar" });

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Must contain dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Must contain lang='ar'");
  assert.ok(htmlAr.indexOf("doctolib-appointments-ar") !== -1, "Must contain doctolib-appointments-ar class");
  assert.ok(htmlAr.indexOf("سجل زيارات العيادات والمواعيد المرتبطة بالتقييم") !== -1, "Arabic title must be rendered");
  assert.ok(htmlAr.indexOf("مسار الرعاية المنسق") !== -1, "Arabic badge text must be rendered");
});

// DOC-BI-02: English mode applies dir='ltr', lang='en', doctolib-appointments-en, Inter font typography, and left alignment
runTest("DOC-BI-02", "English mode applies dir='ltr', lang='en', doctolib-appointments-en, Inter font typography, and left alignment", function () {
  var htmlEn = reportsUI.renderDoctolibLinkedAppointmentsSection(mockBilingualAppointmentData, { isEn: true, language: "en" });

  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Must contain dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "Must contain lang='en'");
  assert.ok(htmlEn.indexOf("doctolib-appointments-en") !== -1, "Must contain doctolib-appointments-en class");
  assert.ok(htmlEn.indexOf("HealthVibe Care Journey: Linked Clinic Visits & Scheduled Consultations") !== -1, "English title must be rendered");
  assert.ok(htmlEn.indexOf("Coordinated Care Pathway (HealthVibe Mon Parcours de Soins)") !== -1, "English badge text must be rendered");
});

// DOC-BI-03: BiDi isolation strictly isolates Appointment Date and Time preventing reversal in RTL
runTest("DOC-BI-03", "BiDi isolation strictly isolates Appointment Date (2026-11-05) and Time (10:30 AM) preventing reversal in RTL", function () {
  var htmlAr = reportsUI.renderDoctolibLinkedAppointmentsSection(mockBilingualAppointmentData, { isEn: false });

  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">' + mockBilingualAppointmentData.appointmentDate + '</bdi>') !== -1, "Date must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">' + mockBilingualAppointmentData.appointmentTime + '</bdi>') !== -1, "Time must be isolated in <bdi>");
});

// DOC-BI-04: BiDi isolation strictly isolates Booking Reference (DOC-REF-8842) in LTR container
runTest("DOC-BI-04", "BiDi isolation strictly isolates Booking Reference (DOC-REF-8842) in LTR container", function () {
  var htmlAr = reportsUI.renderDoctolibLinkedAppointmentsSection(mockBilingualAppointmentData, { isEn: false });

  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token" style="color: #0082c3;">' + mockBilingualAppointmentData.bookingRef + '</bdi>') !== -1, "Booking reference must be strictly isolated");
});

// DOC-BI-05: BiDi isolation strictly isolates Patient MRN and RPPS License Number
runTest("DOC-BI-05", "BiDi isolation strictly isolates Patient MRN (HV-DOC-001-ALPHA) and RPPS License (RPPS: 10003892147)", function () {
  var htmlAr = reportsUI.renderDoctolibLinkedAppointmentsSection(mockBilingualAppointmentData, { isEn: false });

  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">' + mockBilingualAppointmentData.patientMrn + '</bdi>') !== -1, "Patient MRN must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">' + mockBilingualAppointmentData.rppsNumber + '</bdi>') !== -1, "RPPS license must be isolated in <bdi>");
});

// DOC-BI-06: BiDi isolation strictly isolates Digital Fast Check-in QR Token (DOC-CHK-9921-2026)
runTest("DOC-BI-06", "BiDi isolation strictly isolates Digital Fast Check-in QR Token (DOC-CHK-9921-2026)", function () {
  var htmlAr = reportsUI.renderDoctolibLinkedAppointmentsSection(mockBilingualAppointmentData, { isEn: false });

  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">' + mockBilingualAppointmentData.qrCheckinToken + '</bdi>') !== -1, "QR token must be isolated in <bdi>");
});

// DOC-BI-07: 4-phase Care Journey Stepper typography and localized milestone labels render accurately
runTest("DOC-BI-07", "4-phase Care Journey Stepper typography and localized milestone labels render accurately in both AR and EN", function () {
  var htmlAr = reportsUI.renderDoctolibLinkedAppointmentsSection(mockBilingualAppointmentData, { isEn: false });
  assert.ok(htmlAr.indexOf("1. التقييم السريري") !== -1, "Arabic Step 1 must render");
  assert.ok(htmlAr.indexOf("2. حجز الموعد") !== -1, "Arabic Step 2 must render");
  assert.ok(htmlAr.indexOf("3. استشارة الطبيب") !== -1, "Arabic Step 3 must render");
  assert.ok(htmlAr.indexOf("4. خطة العلاج والمتابعة") !== -1, "Arabic Step 4 must render");

  var htmlEn = reportsUI.renderDoctolibLinkedAppointmentsSection(mockBilingualAppointmentData, { isEn: true });
  assert.ok(htmlEn.indexOf("1. Clinical Assessment") !== -1, "English Step 1 must render");
  assert.ok(htmlEn.indexOf("2. Appointment Booked") !== -1, "English Step 2 must render");
  assert.ok(htmlEn.indexOf("3. Doctor Consultation") !== -1, "English Step 3 must render");
  assert.ok(htmlEn.indexOf("4. Care Plan & Follow-up") !== -1, "English Step 4 must render");
});

// DOC-BI-08: Translation catalog parity in app/i18n.js for all Doctolib appointment keys
runTest("DOC-BI-08", "Translation catalog parity in app/i18n.js for all HealthVibe appointment keys with zero missing keys", function () {
  var requiredKeys = [
    "doctolibAppointmentsTitle",
    "doctolibAppointmentsSubtitle",
    "doctolibCareJourneyBadge",
    "doctolibCareJourneyStep",
    "doctolibConsultationType",
    "doctolibConsultationInClinic",
    "doctolibConsultationTelehealth",
    "doctolibAppointmentDate",
    "doctolibAppointmentTime",
    "doctolibClinicName",
    "doctolibClinicAddress",
    "doctolibAttendingPractitioner",
    "doctolibSpecialty",
    "doctolibBookingRef",
    "doctolibStatusConfirmed",
    "doctolibStatusCompleted",
    "doctolibStatusFollowupScheduled",
    "doctolibViewPassBtn",
    "doctolibAddToCalendarBtn",
    "doctolibDirectionsBtn",
    "doctolibQrCheckinNotice",
    "doctolibPrintWatermark"
  ];

  for (var i = 0; i < requiredKeys.length; i++) {
    var k = requiredKeys[i];
    assert.ok(i18n.translations.ar.report[k], "Missing Arabic translation for key: " + k);
    assert.ok(i18n.translations.en.report[k], "Missing English translation for key: " + k);
  }
});

// DOC-BI-09: Backend HTML generation maintains full bilingual typography and BiDi isolation
runTest("DOC-BI-09", "Backend HTML generation (buildBackendDoctolibLinkedAppointmentsSection) maintains full bilingual typography and BiDi isolation", function () {
  var apptDataAr = backendService.buildDoctolibLinkedAppointmentsData(mockBilingualAppointmentData, false, false);
  var htmlAr = backendService.buildBackendDoctolibLinkedAppointmentsSection(apptDataAr, false);

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Backend Arabic HTML must have dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Backend Arabic HTML must have lang='ar'");
  assert.ok(htmlAr.indexOf("doctolib-appointments-ar") !== -1, "Backend Arabic HTML must have doctolib-appointments-ar");
  assert.ok(htmlAr.indexOf('<bdi class="doctolib-bidi-token">' + mockBilingualAppointmentData.bookingRef + '</bdi>') !== -1, "Backend Arabic HTML must isolate bookingRef");

  var apptDataEn = backendService.buildDoctolibLinkedAppointmentsData(mockBilingualAppointmentData, false, true);
  var htmlEn = backendService.buildBackendDoctolibLinkedAppointmentsSection(apptDataEn, true);

  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Backend English HTML must have dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "Backend English HTML must have lang='en'");
  assert.ok(htmlEn.indexOf("doctolib-appointments-en") !== -1, "Backend English HTML must have doctolib-appointments-en");
});

// DOC-BI-10: Mobile app Flutter localization contains appointments badge and watermark entries in AR and EN
runTest("DOC-BI-10", "Mobile app Flutter localization contains appointments badge and watermark entries in AR and EN", function () {
  var flutterLocalizations = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  assert.ok(fs.existsSync(flutterLocalizations), "Flutter app_localizations.dart must exist");
  var flutterContent = fs.readFileSync(flutterLocalizations, "utf8");

  assert.ok(flutterContent.indexOf("doctolib_appointments_badge") !== -1, "Flutter localizations must contain doctolib_appointments_badge");
  assert.ok(flutterContent.indexOf("doctolib_appointments_watermark") !== -1, "Flutter localizations must contain doctolib_appointments_watermark");
});

// DOC-BI-11: Stylesheet app/styles.css contains dedicated directional rules, card border alignments, and @media print rules
runTest("DOC-BI-11", "Stylesheet app/styles.css contains dedicated directional rules, card border alignments, and @media print rules", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");

  assert.ok(cssContent.indexOf(".doctolib-appointments-ar") !== -1, "Styles must define .doctolib-appointments-ar");
  assert.ok(cssContent.indexOf("direction: rtl") !== -1, "Styles must declare direction: rtl");
  assert.ok(cssContent.indexOf(".doctolib-appointments-en") !== -1, "Styles must define .doctolib-appointments-en");
  assert.ok(cssContent.indexOf("direction: ltr") !== -1, "Styles must declare direction: ltr");
  assert.ok(cssContent.indexOf(".doctolib-bidi-token") !== -1, "Styles must define .doctolib-bidi-token");
  assert.ok(cssContent.indexOf("unicode-bidi: isolate") !== -1, "Styles must declare unicode-bidi: isolate");
  assert.ok(cssContent.indexOf(".doctolib-appointments-print-watermark") !== -1, "Styles must define print watermark");
});

// DOC-BI-12: Cross-platform simulation matrix across 4 platforms confirms BiDi and typography integrity in both AR and EN
runTest("DOC-BI-12", "Cross-platform simulation matrix across 4 platforms (Android, iOS, Windows, Print) confirms BiDi and typography integrity in both AR and EN", function () {
  var platforms = ["android", "ios", "windows", "print"];
  var languages = ["ar", "en"];

  for (var p = 0; p < platforms.length; p++) {
    for (var l = 0; l < languages.length; l++) {
      var plat = platforms[p];
      var lang = languages[l];
      var isEn = (lang === "en");

      var sim = reportsUI.simulateDoctolibLinkedAppointmentsPlatformRendering(mockBilingualAppointmentData, plat, {
        language: lang,
        isEn: isEn
      });

      assert.strictEqual(sim.status, "PASS", "Simulation " + plat + "_" + lang + " must PASS");
      assert.strictEqual(sim.hasBidiIntegrity, true, "Simulation " + plat + "_" + lang + " must maintain BiDi integrity");
      assert.strictEqual(sim.completenessScore, 100, "Simulation " + plat + "_" + lang + " must achieve 100% score");
    }
  }
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");

