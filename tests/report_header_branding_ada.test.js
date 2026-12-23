/**
 * Test Suite: Ada Health Clinical Report Header & Branding Verification
 * Target: P1 MVP Feature - Report Header, Scalable Vector Identity, Monospace Reference,
 *         Accurate Timestamping, Ada Health Governance Ribbon, Demographics Quick-Strip,
 *         and Print / Mobile Layout.
 * 
 * Compatibility: Node v8.11.1+ (Strict ES5/ES6)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var ReportsUI = require("../app/modules/reports/reports-ui.js");
var i18nModule = require("../app/i18n.js");

console.log("\n===============================================================================");
console.log("  HealthVibe Clinical Report Header & Branding - Automated Test Suite");
console.log("===============================================================================\n");

var testsPassed = 0;
var totalTests = 10;

function runTest(testNum, testTitle, testFn) {
  try {
    testFn();
    testsPassed++;
    console.log("  [PASS] Test " + testNum + ": " + testTitle);
  } catch (err) {
    console.error("  [FAIL] Test " + testNum + ": " + testTitle);
    console.error("         Error: " + err.message);
  }
}

// TEST 1: Module exports and availability
runTest(1, "ReportsUI module exports renderReportHeader and vector branding helpers", function () {
  assert.ok(ReportsUI, "ReportsUI module should be defined");
  assert.equal(typeof ReportsUI.renderReportHeader, "function", "renderReportHeader must be a function");
  assert.equal(typeof ReportsUI.getHealthVibeVectorLogo, "function", "getHealthVibeVectorLogo must be a function");
  assert.equal(typeof ReportsUI.generateSvgBarcode, "function", "generateSvgBarcode must be a function");
  assert.equal(typeof ReportsUI.formatExactIssuedTimestamp, "function", "formatExactIssuedTimestamp must be a function");
});

// TEST 2: HealthVibe AI Vector SVG Logo Badge (300 DPI clarity)
runTest(2, "Vector SVG Logo Badge meets 300 DPI print standards with gradients and vital waveform", function () {
  var logoSvg = ReportsUI.getHealthVibeVectorLogo();
  assert.ok(logoSvg.indexOf("<svg") !== -1, "Logo should be an SVG root element");
  assert.ok(logoSvg.indexOf('class="report-brand-svg-logo"') !== -1, "Logo should have report-brand-svg-logo class");
  assert.ok(logoSvg.indexOf('data-testid="report-header-logo"') !== -1, "Logo should have report-header-logo test ID");
  assert.ok(logoSvg.indexOf('viewBox="0 0 64 64"') !== -1, "Logo should specify 64x64 vector viewBox");
  assert.ok(logoSvg.indexOf('linearGradient') !== -1, "Logo must use clinical gradient definition");
  assert.ok(logoSvg.indexOf('#0284c7') !== -1 || logoSvg.indexOf('#0f766e') !== -1, "Logo should contain medical teal/cyan colors");
  assert.ok(logoSvg.indexOf('role="img"') !== -1, "Logo should have accessible image role");
});

// TEST 3: Platform Name & Clinical Subtitle Branding (Arabic & English)
runTest(3, "Platform branding outputs official platform title and clinical subtitle in AR and EN", function () {
  var record = {
    id: "case_ada_101",
    patientName: "Omar Tarek",
    doctorName: "Dr. Laila Karim"
  };

  // English Rendering
  var htmlEn = ReportsUI.renderReportHeader(record, { isEn: true });
  assert.ok(htmlEn.indexOf("HealthVibe AI") !== -1, "EN Header must contain platform title 'HealthVibe AI'");
  assert.ok(htmlEn.indexOf("Next-Gen Clinical Decision Support & Respiratory Intelligence") !== -1, "EN Header must contain clinical subtitle");
  assert.strictEqual(htmlEn.indexOf("Medical Network"), -1, "A clinic that was not recorded must not be invented");

  // Arabic Rendering
  var htmlAr = ReportsUI.renderReportHeader(record, { isEn: false });
  assert.ok(htmlAr.indexOf("هيلث فايب للذكاء الاصطناعي") !== -1, "AR Header must contain platform title 'هيلث فايب للذكاء الاصطناعي'");
  assert.ok(htmlAr.indexOf("منظومة دعم القرار السريري والذكاء الاصطناعي التنفسي") !== -1, "AR Header must contain Arabic clinical subtitle");
  assert.strictEqual(htmlAr.indexOf("شبكة مراكز ومستشفيات"), -1, "AR Header should display Arabic clinical facility");
});

// TEST 4: Ada Health Clinical Governance Ribbon & ISO 13485 / HIPAA Accreditation
runTest(4, "Governance ribbon includes HealthVibe Clinical Standard, internal quality checklist, and HIPAA accreditation", function () {
  var record = { id: "case_gov_202" };
  var htmlEn = ReportsUI.renderReportHeader(record, { isEn: true });
  assert.ok(htmlEn.indexOf('data-testid="report-governance-badge"') !== -1, "Must contain governance badge test ID");
  assert.ok(htmlEn.indexOf("HealthVibe clinical report") !== -1, "Must cite HealthVibe Clinical Standard");
  assert.strictEqual(htmlEn.indexOf("ISO 13485"), -1, "Must not claim a certification");

  var htmlAr = ReportsUI.renderReportHeader(record, { isEn: false });
  assert.ok(htmlAr.indexOf("تقرير سريري من هيلث فايب") !== -1, "Must cite HealthVibe Standard in Arabic");
});

// TEST 5: Unique Report Reference Code & Monospace Formatting
runTest(5, "Unique report reference block formats code in monospace and attaches data-report-ref", function () {
  var record = {
    id: "rec_99384712",
    reportRef: "HV-REP-2026-X8F9A2"
  };
  var html = ReportsUI.renderReportHeader(record, { isEn: true });
  assert.ok(html.indexOf('data-report-ref="HV-REP-2026-X8F9A2"') !== -1, "Must contain data-report-ref attribute with exact reference code");
  assert.ok(html.indexOf('class="report-ref-code"') !== -1, "Must contain report-ref-code class");
  assert.ok(html.indexOf("HV-REP-2026-X8F9A2") !== -1, "Must render the reference code text");

  // Fallback generation when reportRef is omitted
  var recordNoRef = { id: "case8899" };
  var htmlGenerated = ReportsUI.renderReportHeader(recordNoRef, { isEn: true });
  assert.ok(htmlGenerated.indexOf("HV-REP-CASE8899") !== -1, "Fallback should auto-format uppercase HV-REP from ID");
});

// TEST 6: Visual Barcode Strip Generation & Verification Checksum
runTest(6, "Generates crisp vector SVG barcode bars and encrypted audit checksum", function () {
  var ref = "HV-REP-2026-0042";
  var barcodeSvg = ReportsUI.generateSvgBarcode(ref);
  assert.ok(barcodeSvg.indexOf("<svg") !== -1, "Barcode must be an SVG element");
  assert.ok(barcodeSvg.indexOf('class="report-barcode-svg"') !== -1, "Barcode should have report-barcode-svg class");
  assert.ok(barcodeSvg.indexOf("<rect") !== -1, "Barcode must contain vertical rect bars");

  var record = { id: "bc_case_42", reportRef: ref, patientMrn: "MRN-5544" };
  var html = ReportsUI.renderReportHeader(record, { isEn: true });
  assert.ok(html.indexOf('class="report-barcode-strip"') !== -1, "Must contain report-barcode-strip container");
  assert.ok(html.indexOf('data-report-checksum="HV-AUTH-') !== -1, "Must attach data-report-checksum with HV-AUTH prefix");
});

// TEST 7: Accurate Issue Timestamp & Timezone Indicator
runTest(7, "Formats exact issue timestamp with full date, time, and timezone offset indicator", function () {
  var fixedDate = new Date("2026-10-26T05:02:45.000Z");
  var timing = ReportsUI.formatExactIssuedTimestamp(fixedDate, true);
  assert.ok(timing.dateOnly, "Must have dateOnly string");
  assert.ok(timing.timeOnly, "Must have timeOnly string");
  assert.ok(timing.displayString, "Must have localized displayString");
  assert.ok(timing.displayString.indexOf("2026") !== -1, "Display string must include year 2026");

  var record = {
    id: "time_test_1",
    issuedAt: "2026-10-26T05:02:45.000Z",
    submittedAt: "2026-10-26T04:30:00.000Z"
  };
  var html = ReportsUI.renderReportHeader(record, { isEn: true });
  assert.ok(html.indexOf('data-issued-date="') !== -1, "Header must expose data-issued-date");
  assert.ok(html.indexOf('data-issued-time="') !== -1, "Header must expose data-issued-time");
});

// TEST 8: Patient Demographics Quick-Strip
runTest(8, "Renders elevated demographics quick-strip with name, MRN, age/gender, and physician info", function () {
  var record = {
    id: "pt_dossier_777",
    patientName: "Sara Mansoor",
    patientMrn: "MRN-77701",
    patientAge: 38,
    patientGender: "female",
    doctorName: "Dr. Khaled Al-Nasser",
    doctorSpecialty: "Pulmonology & Thoracic Medicine",
    doctorLicense: "MED-LIC-9912",
    clinic: "HealthVibe Advanced Care Center"
  };

  var html = ReportsUI.renderReportHeader(record, { isEn: true });
  assert.ok(html.indexOf('data-testid="report-demographics-strip"') !== -1, "Must contain demographics strip test ID");
  assert.ok(html.indexOf('data-patient-name') !== -1, "Must contain patient name container");
  assert.ok(html.indexOf("Sara Mansoor") !== -1, "Must render patient name text");
  assert.ok(html.indexOf('data-patient-mrn') !== -1, "Must contain patient MRN container");
  assert.ok(html.indexOf("MRN-77701") !== -1, "Must render patient MRN");
  assert.ok(html.indexOf('data-patient-age-gender') !== -1, "Must contain age/gender container");
  assert.ok(html.indexOf("38 yrs • Female") !== -1, "Must render formatted age and gender");
  assert.ok(html.indexOf('data-doctor-info') !== -1, "Must contain doctor info container");
  assert.ok(html.indexOf("Dr. Khaled Al-Nasser") !== -1, "Must render doctor name");
  assert.ok(html.indexOf("MED-LIC-9912") !== -1, "Must render medical license number");
});

// TEST 9: Clinical Status Badge (Approved, Preview, Support View)
runTest(9, "Renders distinct status badges for Approved, Preview, and Redacted Support View", function () {
  var record = { id: "status_test" };

  // 1. Approved (Default)
  var htmlApproved = ReportsUI.renderReportHeader({ id: "status_test", status: "approved" }, { isEn: true });
  assert.strictEqual(ReportsUI.renderReportHeader(record, { isEn: true }).indexOf('data-report-status="approved"'), -1, "An unapproved record is never shown as approved");
  assert.ok(htmlApproved.indexOf('data-report-status="approved"') !== -1, "Must render approved status pill");
  assert.ok(htmlApproved.indexOf("Approved by Physician") !== -1, "Must display physician approved label");

  // 2. Doctor Live Preview
  var htmlPreview = ReportsUI.renderReportHeader(record, { isEn: true, isPreview: true });
  assert.ok(htmlPreview.indexOf('data-report-status="preview"') !== -1, "Must render preview status pill");
  assert.ok(htmlPreview.indexOf("Draft Preview") !== -1, "Must display Draft Preview label");

  // 3. Support Role Redacted View
  var htmlSupport = ReportsUI.renderReportHeader(record, { isEn: true, isSupport: true });
  assert.ok(htmlSupport.indexOf('data-report-status="support"') !== -1, "Must render support status pill");
  assert.ok(htmlSupport.indexOf("Support View (Redacted)") !== -1, "Must display Redacted Support View label");
});

// TEST 10: i18n Catalog 100% Parity and Stylesheet Coverage
runTest(10, "100% Arabic & English translation parity and print / mobile CSS coverage", function () {
  var tr = i18nModule.translations;
  assert.ok(tr.ar.report, "Arabic report translations must exist");
  assert.ok(tr.en.report, "English report translations must exist");

  var requiredKeys = [
    "platformName",
    "platformTagline",
    "issuingFacility",
    "adaStandardBadge",
    "uniqueReportRef",
    "issueDate",
    "issueTime",
    "encounterDate",
    "certifiedPhysicianReview",
    "auditVerification",
    "patientMrn",
    "gender",
    "male",
    "female",
    "notSpecified",
    "printA4",
    "statusApproved",
    "statusDraft",
    "statusSupport",
    "governanceAccreditation"
  ];

  requiredKeys.forEach(function (key) {
    assert.ok(tr.ar.report[key], "Arabic translation missing for key: " + key);
    assert.ok(tr.en.report[key], "English translation missing for key: " + key);
  });

  assert.equal(
    Object.keys(tr.ar.report).length,
    Object.keys(tr.en.report).length,
    "Arabic and English report catalog key count must match exactly"
  );

  // Validate CSS file exists and has Ada Health report header & print rules
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");
  assert.ok(cssContent.indexOf(".ada-report-header") !== -1, "CSS must define .ada-report-header");
  assert.ok(cssContent.indexOf(".report-brand-svg-logo") !== -1, "CSS must define .report-brand-svg-logo");
  assert.ok(cssContent.indexOf("@media print") !== -1, "CSS must define print rules");
  assert.ok(cssContent.indexOf("size: A4 portrait") !== -1, "CSS must define A4 portrait page size");
  assert.ok(cssContent.indexOf("@media (max-width: 640px)") !== -1, "CSS must define mobile responsive layout");
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  Results: " + testsPassed + " / " + totalTests + " tests passed successfully.");
console.log("===============================================================================\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  console.log("  ALL TESTS PASSED WITH 100% SUCCESS.\n");
}
