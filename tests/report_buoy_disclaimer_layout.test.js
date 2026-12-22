/**
 * Buoy Health™ Clinical Governance — Mandatory Medical Disclaimer Box Test Suite
 * Benchmark: Buoy Health Clinical Navigation & Regulatory Safety Standards
 * 
 * Verifies P1 MVP Feature:
 * 1. Renders .buoy-disclaimer-box container with professional clinical framing
 * 2. Signature Buoy Health Clinical Governance badge ("⚡ Buoy Health™ Clinical Governance Standard")
 * 3. Exact PRD Standard bilingual legal text (Arabic and English)
 * 4. High-visibility Emergency Hotline Callout (.buoy-emergency-strip) with BiDi isolation ("997 / 123 / 911")
 * 5. Compliance & Certification Badges (ISO 13485:2016, HIPAA, MOH / SCFHS)
 * 6. Audit & Provenance footer with Report Reference and MD credentials
 * 7. Support Role Redaction shield (data-support-redacted="true")
 * 8. Responsive classes & CSS rules for mobile screens and multi-page print
 */

var assert = require('assert');
var reportsUI = require('../app/modules/reports/reports-ui.js');

var sampleCase = {
  id: "HV-CASE-BUOY-701",
  reportRef: "HV-REP-2026-BUOY01",
  patientName: "أحمد عبد الله",
  patientId: "patient_ahmed_701",
  doctorName: "د. سارة المنصور",
  doctorLicense: "EG-MED-9941",
  timing: {
    iso: "2026-10-29T10:30:00.000Z"
  }
};

console.log("\n=======================================================");
console.log(" Buoy Health™ Medical Disclaimer Box Layout Tests ");
console.log("=======================================================\n");

var testsPassed = 0;
var totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log("  [PASS] " + name);
    testsPassed++;
  } catch (err) {
    console.error("  [FAIL] " + name + "\n    " + err.message);
  }
}

// Test 1: Function availability
runTest("ReportsUI exports renderBuoyMedicalDisclaimerBox and formatBuoyMedicalDisclaimer", function() {
  assert.strictEqual(typeof reportsUI.renderBuoyMedicalDisclaimerBox, 'function', "renderBuoyMedicalDisclaimerBox should be a function");
  assert.strictEqual(typeof reportsUI.formatBuoyMedicalDisclaimer, 'function', "formatBuoyMedicalDisclaimer should be a function");
  assert.strictEqual(typeof reportsUI.validateBuoyMedicalDisclaimer, 'function', "validateBuoyMedicalDisclaimer should be a function");
});

// Test 2: Formatting output structure
runTest("formatBuoyMedicalDisclaimer produces complete structured disclaimer dossier", function() {
  var arData = reportsUI.formatBuoyMedicalDisclaimer(sampleCase, false);
  assert.strictEqual(arData.isEn, false);
  assert.ok(arData.title.indexOf("Buoy Health™") !== -1, "Arabic title must contain Buoy Health™");
  assert.ok(arData.text.indexOf("لا يُعد هذا التقرير بديلاً عن الفحص السريري المباشر") !== -1, "Must contain certified Arabic PRD text");
  assert.strictEqual(arData.emergencyNumbers, "997 / 123 / 911");
  assert.strictEqual(arData.doctorLicense, "EG-MED-9941");

  var enData = reportsUI.formatBuoyMedicalDisclaimer(sampleCase, true);
  assert.strictEqual(enData.isEn, true);
  assert.ok(enData.title.indexOf("Mandatory Medical & Legal Disclaimer") !== -1, "English title must match PRD standard");
  assert.ok(enData.text.indexOf("does not replace an in-person emergency physical examination") !== -1, "Must contain certified English PRD text");
});

// Test 3: Renders container with class .buoy-disclaimer-box
runTest("Renders container with .buoy-disclaimer-box and appropriate language modifier", function() {
  var htmlAr = reportsUI.renderBuoyMedicalDisclaimerBox(sampleCase, { isEn: false, language: 'ar' });
  assert.ok(htmlAr.indexOf('class="buoy-disclaimer-box buoy-disclaimer-ar"') !== -1, "Must render .buoy-disclaimer-box and .buoy-disclaimer-ar");
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Must set dir='rtl'");

  var htmlEn = reportsUI.renderBuoyMedicalDisclaimerBox(sampleCase, { isEn: true, language: 'en' });
  assert.ok(htmlEn.indexOf('class="buoy-disclaimer-box buoy-disclaimer-en"') !== -1, "Must render .buoy-disclaimer-box and .buoy-disclaimer-en");
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Must set dir='ltr'");
});

// Test 4: Buoy Health Governance Badge
runTest("Header contains Buoy Health Governance badge and title", function() {
  var html = reportsUI.renderBuoyMedicalDisclaimerBox(sampleCase, { isEn: false });
  assert.ok(html.indexOf('class="buoy-disclaimer-badge"') !== -1, "Must have .buoy-disclaimer-badge");
  assert.ok(html.indexOf("Buoy Health™ Clinical Governance") !== -1, "Must display Buoy Health Clinical Governance text");
  assert.ok(html.indexOf('class="buoy-disclaimer-title"') !== -1, "Must have .buoy-disclaimer-title");
});

// Test 5: High-visibility Emergency Strip with BiDi isolation
runTest("Emergency strip renders with hotline numbers wrapped in bidi-isolate", function() {
  var html = reportsUI.renderBuoyMedicalDisclaimerBox(sampleCase, { isEn: false });
  assert.ok(html.indexOf('class="buoy-emergency-strip"') !== -1, "Must render .buoy-emergency-strip");
  assert.ok(html.indexOf('<bdi class="bidi-isolate" dir="ltr">997 / 123 / 911</bdi>') !== -1, "Emergency numbers must be bidi-isolated with LTR direction");
});

// Test 6: Compliance Standards Badges
runTest("Renders regulatory compliance badges (ISO 13485:2016, HIPAA, MOH / SCFHS)", function() {
  var html = reportsUI.renderBuoyMedicalDisclaimerBox(sampleCase, { isEn: false });
  assert.ok(html.indexOf("ISO 13485:2016") !== -1, "Must mention ISO 13485:2016");
  assert.ok(html.indexOf("HIPAA") !== -1, "Must mention HIPAA");
  assert.ok(html.indexOf("MOH / SCFHS") !== -1, "Must mention MOH / SCFHS");
});

// Test 7: Audit & Provenance footer
runTest("Footer contains Report Reference and Attending Physician provenance", function() {
  var html = reportsUI.renderBuoyMedicalDisclaimerBox(sampleCase, { isEn: false });
  assert.ok(html.indexOf("HV-REP-2026-BUOY01") !== -1, "Must render reportRef");
  assert.ok(html.indexOf("EG-MED-9941") !== -1, "Must render doctorLicense");
  assert.ok(html.indexOf("د. سارة المنصور") !== -1, "Must render doctorName");
});

// Test 8: Support Role PHI Redaction
runTest("Support role triggers data-support-redacted and conceals sensitive physician/patient PHI", function() {
  var htmlSupport = reportsUI.renderBuoyMedicalDisclaimerBox(sampleCase, { isEn: false, isSupport: true });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must set data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf('buoy-support-redacted') !== -1, "Must include buoy-support-redacted class");
  assert.ok(htmlSupport.indexOf("[REDACTED") !== -1, "Sensitive info must be masked for support");
  assert.strictEqual(htmlSupport.indexOf("EG-MED-9941"), -1, "Doctor license must NOT appear unredacted for support role");
});

// Test 9: CSS styles validation
runTest("app/styles.css contains essential layout, responsive, and print styles for Buoy Disclaimer", function() {
  var fs = require('fs');
  var css = fs.readFileSync(__dirname + '/../app/styles.css', 'utf8');
  assert.ok(css.indexOf('.buoy-disclaimer-box') !== -1, "styles.css must define .buoy-disclaimer-box");
  assert.ok(css.indexOf('.buoy-disclaimer-ar') !== -1, "styles.css must define .buoy-disclaimer-ar");
  assert.ok(css.indexOf('.buoy-disclaimer-en') !== -1, "styles.css must define .buoy-disclaimer-en");
  assert.ok(css.indexOf('.buoy-emergency-strip') !== -1, "styles.css must define .buoy-emergency-strip");
  assert.ok(css.indexOf('page-break-inside: avoid') !== -1, "styles.css must enforce page-break-inside: avoid for printing");
});

console.log("\n-------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed");
console.log("-------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}

