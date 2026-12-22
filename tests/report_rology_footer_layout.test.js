/**
 * Rology™ Clinical Governance — Report Footer & QR Verification Test Suite
 * Benchmark: Rology Teleradiology & AI Clinical Governance Standards
 * 
 * Verifies P1 MVP Feature:
 * 1. Renders .rology-report-footer container with professional clinical framing
 * 2. Signature Rology Clinical Governance badge ("⚡ Rology™ Telemedicine & AI Teleradiology Standard")
 * 3. AI Model Version badge (.rology-model-badge) displaying model_version and rule_engine_version
 * 4. Crisp Vector SVG QR Code (.rology-qr-svg) with scan frame (.rology-qr-frame) and corner brackets
 * 5. Monospace verification URL link (.rology-verification-url) and SHA-256 Checksum pill (.rology-checksum-pill)
 * 6. International Compliance Badges (ISO 13485:2016, CE-MDR SaMD, HIPAA Privacy)
 * 7. Support Role Redaction shield (data-support-redacted="true")
 * 8. Responsive classes & CSS rules for mobile screens and multi-page print
 */

var assert = require('assert');
var reportsUI = require('../app/modules/reports/reports-ui.js');

var sampleCase = {
  id: "HV-CASE-ROLOGY-801",
  reportRef: "HV-REP-2026-ROL801",
  patientName: "يوسف المنصوري",
  patientId: "patient_youssef_801",
  doctorName: "د. طارق الجندي",
  doctorLicense: "EG-RAD-7712",
  modelVersion: "HV-AI-v2.4.1-RologySpec",
  ruleEngineVersion: "RuleEngine-v3.2-MENA",
  checksum: "a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0",
  timing: {
    iso: "2026-10-29T10:30:00.000Z"
  }
};

console.log("\n=======================================================");
console.log(" Rology™ Report Footer & AI Model QR Layout Tests ");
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
    console.error("  [FAIL] " + name);
    console.error("         Error: " + err.message);
  }
}

// 1. Container & Structural Framing
runTest("1.1 Renders semantic .rology-report-footer container with data attributes", function() {
  var html = reportsUI.renderRologyReportFooter(sampleCase, { isEn: false });
  assert.ok(html.indexOf('<footer class="rology-report-footer') !== -1, "Should render semantic footer container");
  assert.ok(html.indexOf('data-testid="rology-report-footer"') !== -1, "Should have data-testid");
  assert.ok(html.indexOf('data-report-ref="HV-REP-2026-ROL801"') !== -1, "Should bind report reference");
  assert.ok(html.indexOf('data-model-version="HV-AI-v2.4.1-RologySpec"') !== -1, "Should bind model version");
});

runTest("1.2 Renders signature Rology Clinical Governance standard badge", function() {
  var htmlAr = reportsUI.renderRologyReportFooter(sampleCase, { isEn: false });
  assert.ok(htmlAr.indexOf('معيار رولوجي (Rology™)') !== -1, "Arabic footer should include Rology standard badge");

  var htmlEn = reportsUI.renderRologyReportFooter(sampleCase, { isEn: true });
  assert.ok(htmlEn.indexOf('Rology™ Telemedicine') !== -1 && htmlEn.indexOf('AI Teleradiology Standard') !== -1, "English footer should include Rology standard badge");
});

// 2. AI Model Version & Engine Architecture
runTest("2.1 Displays AI Model Version and Rule Engine Version pills with BiDi isolation", function() {
  var html = reportsUI.renderRologyReportFooter(sampleCase, { isEn: false });
  assert.ok(html.indexOf('rology-model-badge') !== -1, "Should have .rology-model-badge");
  assert.ok(html.indexOf('<bdi class="rology-version-tag">HV-AI-v2.4.1-RologySpec</bdi>') !== -1, "Should display model version inside <bdi>");
  assert.ok(html.indexOf('<bdi class="rology-engine-tag">RuleEngine-v3.2-MENA</bdi>') !== -1, "Should display rule engine version inside <bdi>");
});

runTest("2.2 Fallbacks gracefully to default model version when omitted", function() {
  var dossier = reportsUI.formatRologyReportFooter({}, true, false);
  assert.strictEqual(dossier.modelVersion, "HV-AI-v2.4.1-RologySpec", "Default model version should be RologySpec v2.4.1");
  assert.strictEqual(dossier.ruleEngineVersion, "RuleEngine-v3.2-MENA", "Default rule engine should be MENA v3.2");
});

// 3. Vector SVG QR Code & Frame
runTest("3.1 Generates pure-JS resolution-independent vector SVG QR code", function() {
  var svg = reportsUI.generateSvgQrCode("https://verify.healthvibe.ai/reports/HV-REP-TEST?chk=12345", { size: 140 });
  assert.ok(svg.indexOf('<svg class="rology-qr-svg"') !== -1, "SVG should have class rology-qr-svg");
  assert.ok(svg.indexOf('viewBox="0 0') !== -1, "SVG should declare scalable viewBox");
  assert.ok(svg.indexOf('<path d="M') !== -1, "SVG should render crisp module paths");
  assert.ok(svg.indexOf('width="140"') !== -1, "SVG should accept size parameter");
});

runTest("3.2 Embeds scan frame target with corner brackets and prompt", function() {
  var html = reportsUI.renderRologyReportFooter(sampleCase, { isEn: false });
  assert.ok(html.indexOf('rology-qr-container') !== -1, "Should render .rology-qr-container");
  assert.ok(html.indexOf('rology-qr-frame') !== -1, "Should render .rology-qr-frame");
  assert.ok(html.indexOf('rology-corner rology-tl') !== -1, "Should render top-left corner marker");
  assert.ok(html.indexOf('rology-corner rology-br') !== -1, "Should render bottom-right corner marker");
  assert.ok(html.indexOf('rology-qr-instruction') !== -1, "Should render scan prompt");
});

// 4. Verification URL & Cryptographic Audit
runTest("4.1 Renders monospace verification URL link", function() {
  var html = reportsUI.renderRologyReportFooter(sampleCase, { isEn: true });
  assert.ok(html.indexOf('class="rology-verification-url"') !== -1, "Should render .rology-verification-url link");
  assert.ok(html.indexOf('https://verify.healthvibe.ai/reports/HV-REP-2026-ROL801') !== -1, "URL should target official verification domain");
  assert.ok(html.indexOf('target="_blank"') !== -1, "Link should open in new tab");
});

runTest("4.2 Displays SHA-256 Checksum pill and tamper-evident seal", function() {
  var html = reportsUI.renderRologyReportFooter(sampleCase, { isEn: false });
  assert.ok(html.indexOf('rology-checksum-pill') !== -1, "Should render .rology-checksum-pill");
  assert.ok(html.indexOf(sampleCase.checksum) !== -1, "Should display SHA-256 hash");
  assert.ok(html.indexOf('rology-tamper-evident') !== -1, "Should display tamper-evident assurance badge");
});

// 5. Compliance & Regulatory Badges
runTest("5.1 Renders ISO 13485:2016 and CE-MDR regulatory certification tags", function() {
  var html = reportsUI.renderRologyReportFooter(sampleCase, { isEn: true });
  assert.ok(html.indexOf('ISO 13485:2016') !== -1, "Must contain ISO 13485 certification");
  assert.ok(html.indexOf('CE-MDR') !== -1, "Must contain CE-MDR SaMD reference");
  assert.ok(html.indexOf('HIPAA') !== -1, "Must contain HIPAA safeguard reference");
});

// 6. Support Role Redaction Shield
runTest("6.1 Activates Support PHI privacy shield when isSupport=true", function() {
  var htmlSupport = reportsUI.renderRologyReportFooter(sampleCase, { isEn: false, isSupport: true });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must declare data-support-redacted=true");
  assert.ok(htmlSupport.indexOf('rology-support-shield') !== -1, "Must render .rology-support-shield alert");
  assert.ok(htmlSupport.indexOf('حجب المؤشرات السريرية') !== -1 || htmlSupport.indexOf('بيانات المريض الحساسة محجوبة') !== -1, "Must show Arabic PHI masked notice");

  var htmlSupportEn = reportsUI.renderRologyReportFooter(sampleCase, { isEn: true, isSupport: true });
  assert.ok(htmlSupportEn.indexOf('Support Session: Patient PHI shielded') !== -1, "Must show English PHI masked notice");
});

// 7. Validation Method Completeness
runTest("7.1 validateRologyReportFooter achieves 100% score on complete footer", function() {
  var val = reportsUI.validateRologyReportFooter(sampleCase);
  assert.strictEqual(val.isValid, true, "Validation should be valid");
  assert.strictEqual(val.isComplete, true, "Validation should be complete");
  assert.strictEqual(val.completenessScore, 100, "Completeness score should be 100%");
  assert.strictEqual(val.hasSvgQrCode, true, "Should confirm presence of SVG QR code");
  assert.strictEqual(val.hasModelVersion, true, "Should confirm presence of model version");
  assert.strictEqual(val.hasVerificationUrl, true, "Should confirm presence of verification URL");
  assert.strictEqual(val.hasChecksum, true, "Should confirm presence of checksum");
});

console.log("\n-------------------------------------------------------");
console.log(" Rology Layout Tests: " + testsPassed + " / " + totalTests + " Passed (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
}
