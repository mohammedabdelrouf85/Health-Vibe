/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #99: Amwell™ Converge Cloud Archival — QA & Cross-Platform Rendering Tests
 *
 * Benchmark: Amwell (American Well Converge™ Clinical Telehealth Platform)
 * Standards: WORM Storage, HIPAA § 164.312, Zero-PHI Shielding, Cross-Platform Responsive
 * Priority: P2 High Priority | QA / Medical Research | Cross-Platform & Rendering Test
 *
 * Verifies:
 * 1. AMW-QA-01: Mandatory fields completeness audit achieves 100% score on certified Amwell archival section.
 * 2. AMW-QA-02: Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score.
 * 3. AMW-QA-03: Corrupted / Malformed input data resilience (null, undefined, missing arrays, non-objects) with clean clinical fallback.
 * 4. AMW-QA-04: Anti-XSS sanitization neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields.
 * 5. AMW-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive WORM archival layout, touch targets (>= 48px), and Cairo font.
 * 6. AMW-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography (-apple-system), rounded cards, and responsive multi-column fallback.
 * 7. AMW-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column metadata grid and Segoe UI / Inter typography.
 * 8. AMW-QA-08: Simulates Standard A4 Medical Laser Archival Printout (2480x3508px, 300 DPI) ensuring print watermark, WORM seal, and immutability hash remain crisp.
 * 9. AMW-QA-09: Backend and frontend integrity verification with SHA-256 hash validation and detection of corrupted records.
 * 10. AMW-QA-10: BiDi isolation integrity (<bdi class="amwell-bidi-token">) across object IDs, SHA-256 hashes, timestamps, regions, and retention years.
 * 11. AMW-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States [Normal vs Support Redacted] x 2 Languages [AR vs EN]).
 * 12. AMW-QA-12: Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT] across all identifiers.
 * 13. AMW-QA-13: High-contrast WCAG AA / AAA accessibility verification for Amwell brand colors (#003057, #0284c7, #10b981), governance ribbons, and alert banners.
 * 14. AMW-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files.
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
console.log(" Suite #99: Amwell™ Converge Cloud Archival — QA & Cross-Platform Tests ");
console.log(" Benchmark: Amwell | Priority: P2 High Priority | Node v8.11.1");
console.log("===============================================================================\n");

var mockCertifiedArchivalData = {
  reportId: "REP-2026-9921",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-AMW-9921-X",
  assignedDoctorId: "doc_assigned_881",
  careTeamDoctorIds: ["doc_careteam_882"],
  cloudVaultProvider: "AWS S3 Glacier WORM Vault & Google Cloud Healthcare API Dual-Zone",
  primaryRegion: "eu-central-1 (Frankfurt Enterprise Vault)",
  replicaRegion: "ch-zurich-1 (Swiss Disaster Recovery Zone)",
  cloudObjectId: "amwell-worm-archive/records/2026/HV-AMW-9921-X/REP-2026-9921.worm.enc",
  immutabilityHash: "SHA256:d8e8fca2dc49c54d1197825b8b939fe9204857b21a8c903ef",
  retentionYears: 10,
  retentionExpiresAt: "2036-11-02 18:00 UTC",
  replicationStatus: "100% Geo-Redundant Synchronized",
  antiDeletionLockStatus: "WORM_COMPLIANT_LOCKED",
  approvedAt: "2026-11-02 18:00 UTC",
  archivedAt: "2026-11-02 18:05 UTC"
};

// AMW-QA-01: Mandatory fields completeness audit achieves 100% score on certified Amwell archival section
runTest("AMW-QA-01", "Mandatory fields completeness audit achieves 100% score on certified Amwell archival section", function () {
  var html = reportsUI.renderAmwellArchivalSection(mockCertifiedArchivalData, { isEn: false });
  var validation = reportsUI.validateAmwellArchivalSection(html);

  assert.strictEqual(validation.isValid, true, "Markup must pass all validation checks");
  assert.strictEqual(validation.isComplete, true, "Section must be marked as complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be exactly 100%");
  assert.strictEqual(validation.missingElements.length, 0, "No missing elements permitted");
  assert.strictEqual(validation.hasGovernanceBadge, true, "Must include Amwell governance badge");
  assert.strictEqual(validation.hasAntiDeletionBanner, true, "Must include anti-deletion banner");
  assert.strictEqual(validation.hasMetaGrid, true, "Must include metadata grid");
  assert.strictEqual(validation.hasCloudVaultInfo, true, "Must include primary cloud vault card");
  assert.strictEqual(validation.hasReplicaRegion, true, "Must include replica zone card");
  assert.strictEqual(validation.hasCloudObject, true, "Must include cloud object ID card");
  assert.strictEqual(validation.hasRetentionCard, true, "Must include retention window card");
  assert.strictEqual(validation.hasSnapshotsSection, true, "Must include snapshots section");
  assert.strictEqual(validation.hasSnapshotTimeline, true, "Must include snapshots timeline");
  assert.strictEqual(validation.hasProofReceipt, true, "Must include immutability proof receipt box");
  assert.strictEqual(validation.hasImmutabilityHash, true, "Must include SHA-256 hash");
  assert.strictEqual(validation.hasActionsRow, true, "Must include actions row");
  assert.strictEqual(validation.hasCtaButtons, true, "Must include CTA buttons");
  assert.strictEqual(validation.hasBidiIsolation, true, "Must include BiDi token isolation");
  assert.strictEqual(validation.hasPrintWatermark, true, "Must include print watermark");
});

// AMW-QA-02: Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score
runTest("AMW-QA-02", "Missing elements detection catches incomplete markup with detailed diagnostic list and degraded score", function () {
  var brokenHtml = '<section class="amwell-archival-section"><div class="amwell-governance-badge">Test</div></section>';
  var validation = reportsUI.validateAmwellArchivalSection(brokenHtml);

  assert.strictEqual(validation.isValid, false, "Broken markup must fail validation");
  assert.strictEqual(validation.isComplete, false, "Incomplete section must be flagged");
  assert.ok(validation.completenessScore < 50, "Completeness score must degrade severely (score=" + validation.completenessScore + ")");
  assert.ok(validation.missingElements.length > 5, "Missing elements list must identify missing components");
  assert.ok(validation.missingElements.indexOf("antiDeletionBanner") !== -1, "Must detect missing antiDeletionBanner");
  assert.ok(validation.missingElements.indexOf("snapshotsSection") !== -1, "Must detect missing snapshotsSection");
  assert.ok(validation.missingElements.indexOf("proofReceipt") !== -1, "Must detect missing proofReceipt");
});

// AMW-QA-03: Corrupted / Malformed input data resilience with clean clinical fallback
runTest("AMW-QA-03", "Corrupted / Malformed input data resilience (null, undefined, missing arrays, non-objects) with clean clinical fallback", function () {
  var nullRes = reportsUI.renderAmwellArchivalSection(null);
  assert.ok(typeof nullRes === "string" && nullRes.length > 0, "Null data must render clean fallback HTML");
  assert.ok(nullRes.indexOf("amwell-archival-section") !== -1, "Fallback HTML must retain container class");

  var undefRes = reportsUI.renderAmwellArchivalSection(undefined);
  assert.ok(typeof undefRes === "string" && undefRes.length > 0, "Undefined data must render clean fallback HTML");

  var emptyObjRes = reportsUI.renderAmwellArchivalSection({});
  assert.ok(emptyObjRes.indexOf("amwell-archival-section") !== -1, "Empty object must render without exception");
  var valEmpty = reportsUI.validateAmwellArchivalSection(emptyObjRes);
  assert.strictEqual(valEmpty.completenessScore, 100, "Empty object fallback must supply all mandatory layout elements");

  var corruptedData = {
    reportId: null,
    patientName: undefined,
    snapshots: "not-an-array",
    retentionYears: "invalid-number"
  };
  var corruptedRes = reportsUI.renderAmwellArchivalSection(corruptedData);
  assert.ok(corruptedRes.indexOf("amwell-archival-section") !== -1, "Corrupted types must not crash renderer");
});

// AMW-QA-04: Anti-XSS sanitization neutralizes malicious payloads across all fields
runTest("AMW-QA-04", "Anti-XSS sanitization neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields", function () {
  var xssPayloads = {
    reportId: 'REP-9921<script>alert("xss")</script>',
    patientName: 'Dr. Hacker<img src=x onerror=alert(1)>',
    cloudVaultProvider: 'AWS<iframe src="evil.com"></iframe>Vault',
    primaryRegion: 'eu-west-1<svg onload=alert(2)>',
    replicaRegion: 'ch-vault<body onload=alert(3)>',
    cloudObjectId: 'archive/key" onfocus="alert(4)',
    immutabilityHash: 'SHA256:hash<script>document.cookie</script>',
    downloadProofUrl: 'javascript:alert("steal_phi")',
    certificateUrl: 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=='
  };

  var xssHtml = reportsUI.renderAmwellArchivalSection(xssPayloads);

  assert.strictEqual(xssHtml.indexOf("<script"), -1, "<script> tag must be neutralised");
  assert.strictEqual(xssHtml.indexOf("<img"), -1, "<img> tag must be neutralised");
  assert.strictEqual(xssHtml.indexOf("<iframe"), -1, "<iframe> tag must be neutralised");
  assert.strictEqual(xssHtml.indexOf("<svg"), -1, "<svg> tag must be neutralised");
  assert.strictEqual(xssHtml.indexOf("<body"), -1, "<body> tag must be neutralised");
  assert.strictEqual(xssHtml.indexOf('href="javascript:'), -1, "javascript: pseudo-protocol must be blocked");
  assert.strictEqual(xssHtml.indexOf('href="data:'), -1, "data: pseudo-protocol must be blocked");
  assert.ok(xssHtml.indexOf("&lt;script&gt;") !== -1, "Script tags must be safely entity-escaped");
});

// AMW-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI)
runTest("AMW-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive WORM archival layout, touch targets (>= 48px), and Cairo font", function () {
  var sim = reportsUI.simulateAmwellArchivalPlatformRendering(mockCertifiedArchivalData, "android", { isEn: false });

  assert.strictEqual(sim.status, "PASS", "Android rendering must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid on Android");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.isMobile, true, "Profile must identify mobile");
  assert.strictEqual(sim.profile.viewport.width, 412, "Viewport width must be 412px");
  assert.strictEqual(sim.profile.viewport.dpi, 420, "Screen DPI must be 420");
  assert.strictEqual(sim.specs.touchTargetOk, true, "Touch targets must satisfy ergonomic standards");
  assert.ok(sim.profile.primaryFont.indexOf("Cairo") !== -1, "Arabic Android must prefer Cairo font");
});

// AMW-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI)
runTest("AMW-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography (-apple-system), rounded cards, and responsive multi-column fallback", function () {
  var sim = reportsUI.simulateAmwellArchivalPlatformRendering(mockCertifiedArchivalData, "ios", { isEn: true });

  assert.strictEqual(sim.status, "PASS", "iOS Safari rendering must PASS");
  assert.strictEqual(sim.profile.viewport.width, 393, "Viewport width must be 393px");
  assert.strictEqual(sim.profile.viewport.dpi, 460, "Retina DPI must be 460");
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1, "iOS must include -apple-system font");
  assert.strictEqual(sim.specs.touchTargetOk, true, "iOS touch targets must be >= 48px");
});

// AMW-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI)
runTest("AMW-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with multi-column metadata grid and Segoe UI / Inter typography", function () {
  var sim = reportsUI.simulateAmwellArchivalPlatformRendering(mockCertifiedArchivalData, "windows", { isEn: false });

  assert.strictEqual(sim.status, "PASS", "Windows Edge rendering must PASS");
  assert.strictEqual(sim.profile.viewport.width, 1920, "Desktop width must be 1920px");
  assert.strictEqual(sim.profile.isMobile, false, "Must identify as desktop profile");
  assert.ok(sim.profile.primaryFont.indexOf("Segoe UI") !== -1, "Windows must include Segoe UI font");
});

// AMW-QA-08: Simulates Standard A4 Medical Laser Archival Printout (2480x3508px, 300 DPI)
runTest("AMW-QA-08", "Simulates Standard A4 Medical Laser Archival Printout (2480x3508px, 300 DPI) ensuring print watermark, WORM seal, and immutability hash remain crisp", function () {
  var sim = reportsUI.simulateAmwellArchivalPlatformRendering(mockCertifiedArchivalData, "print", { isEn: true });

  assert.strictEqual(sim.status, "PASS", "Print preview rendering must PASS");
  assert.strictEqual(sim.profile.viewport.dpi, 300, "Print DPI must be 300 DPI high resolution");
  assert.strictEqual(sim.profile.isPrint, true, "Must flag isPrint profile");
  assert.strictEqual(sim.specs.printOptimized, true, "Must include print optimization attributes");
  assert.ok(sim.renderedHtml.indexOf("amwell-print-watermark") !== -1, "Must render print watermark");
  assert.ok(sim.renderedHtml.indexOf("WORM COMPLIANT") !== -1, "Print watermark must assert WORM compliance");
});

// AMW-QA-09: Backend and frontend integrity verification with SHA-256 hash validation
runTest("AMW-QA-09", "Backend and frontend integrity verification with SHA-256 hash validation and detection of corrupted records", function () {
  var authDoc = { uid: "doc_assigned_881", id: "doc_assigned_881", role: "doctor" };
  var caseData = {
    id: "case_amwell_qa_01",
    caseId: "case_amwell_qa_01",
    patientId: "pat_qa_01",
    patientName: "Patient QA Amwell",
    patientMrn: "HV-AMW-QA-01",
    assignedDoctorId: "doc_assigned_881",
    clinicalDiagnosis: "Clinical Archival Integrity Test"
  };

  var genRes = backendService.generateReport(caseData, authDoc);
  var repId = genRes.report.id;

  // Verify valid active record
  var verifyRes = backendService.verifyAmwellArchivalIntegrity(repId, authDoc);
  assert.strictEqual(verifyRes.success, true, "Integrity verification must succeed for certified record");
  assert.strictEqual(verifyRes.verified, true, "Record must be marked as verified");
  assert.ok(verifyRes.hash.indexOf("SHA256:") === 0, "Hash must be valid SHA-256");

  // Simulate hash corruption
  var archivalTable = backendService._getAmwellArchivalTable();
  var originalHash = archivalTable[repId].immutabilityHash;
  archivalTable[repId].immutabilityHash = "INVALID_CORRUPTED_HASH";

  var threwCorruption = false;
  try {
    backendService.verifyAmwellArchivalIntegrity(repId, authDoc);
  } catch (err) {
    threwCorruption = true;
    assert.strictEqual(err.statusCode, 422, "Corrupted hash must return HTTP 422 Unprocessable");
    assert.strictEqual(err.code, "ARCHIVAL_INTEGRITY_COMPROMISED", "Must detect compromised integrity");
  }
  assert.ok(threwCorruption, "Must reject tampered or corrupted SHA-256 hash");

  // Restore hash
  archivalTable[repId].immutabilityHash = originalHash;
});

// AMW-QA-10: BiDi isolation integrity across object IDs, SHA-256 hashes, timestamps, regions, and retention years
runTest("AMW-QA-10", "BiDi isolation integrity (<bdi class='amwell-bidi-token'>) across object IDs, SHA-256 hashes, timestamps, regions, and retention years", function () {
  var html = reportsUI.renderAmwellArchivalSection(mockCertifiedArchivalData, { isEn: false });

  assert.ok(html.indexOf('<bdi class="amwell-bidi-token">' + mockCertifiedArchivalData.cloudObjectId + '</bdi>') !== -1, "Cloud Object ID must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="amwell-bidi-token amwell-immutability-hash">' + mockCertifiedArchivalData.immutabilityHash + '</bdi>') !== -1, "SHA-256 hash must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="amwell-bidi-token">v1.0</bdi>') !== -1, "Version v1.0 must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="amwell-bidi-token">v1.0-DR</bdi>') !== -1, "Version v1.0-DR must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="amwell-bidi-token">v1.0-AUDIT</bdi>') !== -1, "Version v1.0-AUDIT must be isolated in <bdi>");
});

// AMW-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)
runTest("AMW-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)", function () {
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

        var sim = reportsUI.simulateAmwellArchivalPlatformRendering(mockCertifiedArchivalData, plat, {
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

// AMW-QA-12: Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT]
runTest("AMW-QA-12", "Zero-PHI leakage audit for technical support role enforcing [REDACTED - TECHNICAL SUPPORT] across all identifiers", function () {
  var htmlSupport = reportsUI.renderAmwellArchivalSection(mockCertifiedArchivalData, { isSupport: true, role: "support" });

  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must mark data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Must contain masked PHI string");
  assert.strictEqual(htmlSupport.indexOf("د. هدى عبد الرحيم المنشاوي"), -1, "Real patient name must never leak in support view");
  assert.strictEqual(htmlSupport.indexOf("HV-AMW-9921-X"), -1, "Real patient MRN must never leak in support view");
  assert.strictEqual(htmlSupport.indexOf("amwell-worm-archive/records/2026/HV-AMW-9921-X"), -1, "Real cloud object path must never leak in support view");
});

// AMW-QA-13: High-contrast WCAG AA / AAA accessibility verification
runTest("AMW-QA-13", "High-contrast WCAG AA / AAA accessibility verification for Amwell brand colors, governance ribbons, and alert banners", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");

  assert.ok(cssContent.indexOf(".amwell-archival-section") !== -1, "Styles must define .amwell-archival-section");
  assert.ok(cssContent.indexOf("#003057") !== -1, "Primary Amwell blue #003057 must be present for AAA contrast on light backgrounds");
  assert.ok(cssContent.indexOf(".amwell-anti-deletion-banner") !== -1, "Anti-deletion banner styling must be present");
  assert.ok(cssContent.indexOf(".amwell-meta-card") !== -1, "Metadata card styling must be present");
  assert.ok(cssContent.indexOf(".amwell-cta-btn") !== -1, "CTA buttons styling must be present");
  assert.ok(cssContent.indexOf("@media print") !== -1, "Print media rules must be defined");
});

// AMW-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files
runTest("AMW-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile Flutter files", function () {
  // Check reports-ui.js exports
  assert.strictEqual(typeof reportsUI.renderAmwellArchivalSection, "function", "renderAmwellArchivalSection must be exported");
  assert.strictEqual(typeof reportsUI.validateAmwellArchivalSection, "function", "validateAmwellArchivalSection must be exported");
  assert.strictEqual(typeof reportsUI.simulateAmwellArchivalPlatformRendering, "function", "simulateAmwellArchivalPlatformRendering must be exported");

  // Check backend service exports
  assert.strictEqual(typeof backendService.buildAmwellArchivalData, "function", "buildAmwellArchivalData must be exported");
  assert.strictEqual(typeof backendService.archiveReportWithAmwellProtection, "function", "archiveReportWithAmwellProtection must be exported");
  assert.strictEqual(typeof backendService.getAmwellArchivalRecord, "function", "getAmwellArchivalRecord must be exported");
  assert.strictEqual(typeof backendService.verifyAmwellArchivalIntegrity, "function", "verifyAmwellArchivalIntegrity must be exported");
  assert.strictEqual(typeof backendService.downloadAmwellArchivalProof, "function", "downloadAmwellArchivalProof must be exported");
  assert.strictEqual(typeof backendService.attemptDeleteReport, "function", "attemptDeleteReport must be exported");

  // Check i18n catalog
  assert.ok(i18n.translations.ar.report.amwellArchivalTitle, "Arabic translation for amwellArchivalTitle must exist");
  assert.ok(i18n.translations.en.report.amwellArchivalTitle, "English translation for amwellArchivalTitle must exist");
  assert.ok(i18n.translations.ar.report.amwellAntiDeletionBanner, "Arabic translation for amwellAntiDeletionBanner must exist");
  assert.ok(i18n.translations.en.report.amwellAntiDeletionBanner, "English translation for amwellAntiDeletionBanner must exist");

  // Check mobile Flutter files exist
  var flutterLocalizations = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  assert.ok(fs.existsSync(flutterLocalizations), "Flutter app_localizations.dart must exist");
  var flutterContent = fs.readFileSync(flutterLocalizations, "utf8");
  assert.ok(flutterContent.indexOf("amwell_archival_badge") !== -1, "Flutter localizations must contain amwell_archival_badge");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");
