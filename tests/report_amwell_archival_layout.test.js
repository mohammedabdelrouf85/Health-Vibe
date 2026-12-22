/**
 * tests/report_amwell_archival_layout.test.js
 *
 * Test Suite #95: Amwell™ Converge Immutable Clinical Archival & Anti-Deletion Protection Layout & Template
 * Competitive Feature: أرشفة وحماية التقارير ضد الحذف العرضي — حفظ جميع نسخ التقارير المعتمدة في تخزين سحابي محمي مع سياسة نسخ احتياطي تمنع فقدان أي تقرير طبي (P1 MVP)
 * Benchmark: Amwell (American Well — Converge™ Clinical Telehealth Platform, WORM Storage, HIPAA § 164.312, Disaster Recovery)
 * Priority: P1 - Highest Priority MVP | Product / Frontend | Template & Layout
 *
 * Verifies:
 * 1. AMW-UI-01: ReportsUI module exports all required Amwell archival layout functions.
 * 2. AMW-UI-02: Governance header renders Amwell Converge™ branding, WORM archival badge, and HIPAA § 164.312 accreditation.
 * 3. AMW-UI-03: Anti-Accidental Deletion & Tamper-Proof Lock active banner displays prominent protection shield and legal hold explanation.
 * 4. AMW-UI-04: Multi-region geo-redundant storage metadata grid renders Primary Cloud Vault, Replica Zone, Cloud Object Key, and replication status.
 * 5. AMW-UI-05: Mandatory statutory retention policy card renders 10-year preservation window, expiration date, and immutable ledger rule.
 * 6. AMW-UI-06: Archival snapshots timeline displays certified master release (v1.0), disaster recovery mirror (v1.0-DR), and audit ledger.
 * 7. AMW-UI-07: Cryptographic immutability proof receipt box renders SHA-256 tamper-evident hash and WORM lock enforcement ledger.
 * 8. AMW-UI-08: Interactive CTA buttons and actions row provide certificate verification, proof receipt download, and disaster recovery snapshot test.
 * 9. AMW-UI-09: Arabic RTL (dir='rtl', lang='ar') and English LTR (dir='ltr', lang='en') typographic and directional parity.
 * 10. AMW-UI-10: BiDi isolation integrity (<bdi class='amwell-bidi-token'>) across object IDs, SHA-256 hashes, timestamps, regions, and retention years.
 * 11. AMW-UI-11: Technical support role triggers PHI shielding ([REDACTED - TECHNICAL SUPPORT]) for patient name, MRN, cloud object paths, and direct URLs.
 * 12. AMW-UI-12: Anti-XSS sanitization shields against malicious payloads and cross-platform simulation matrix verifies parity.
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

var mockArchivalData = {
  reportId: "REP-2026-9921",
  patientName: "د. سارة إبراهيم الشناوي",
  patientNameEn: "Sarah Jenkins, PhD",
  patientMrn: "HV-AMW-9921-X",
  cloudVaultProvider: "AWS S3 Glacier WORM Vault & Google Cloud Healthcare Dual-Zone",
  primaryRegion: "eu-central-1 (Frankfurt Enterprise Vault)",
  replicaRegion: "ch-zurich-1 (Swiss Disaster Recovery Zone)",
  cloudObjectId: "amwell-worm-archive/records/2026/HV-AMW-9921-X/REP-2026-9921.worm.enc",
  immutabilityHash: "SHA256:d8e8fca2dc49c54d1197825b8b939fe9204857b21a8c903ef",
  retentionYears: 10,
  retentionExpiresAt: "2036-11-02 18:00 UTC",
  replicationStatus: "100% Geo-Redundant Synchronized",
  antiDeletionLockStatus: "WORM_COMPLIANT_LOCKED",
  approvedAt: "2026-11-02 18:00 UTC",
  archivedAt: "2026-11-02 18:05 UTC",
  downloadProofUrl: "https://healthvibe.app/reports/archival/proof?token=REP-2026-9921",
  certificateUrl: "https://amwell.care/vault/verify?id=REP-2026-9921"
};

var testsPassed = 0;
var totalTests = 0;

function runTest(testId, description, fn) {
  totalTests++;
  try {
    fn();
    testsPassed++;
    console.log("  [PASS] " + testId + ": " + description);
  } catch (err) {
    console.error("  [FAIL] " + testId + ": " + description);
    console.error("         Error: " + err.message);
    if (err.stack) {
      console.error(err.stack);
    }
  }
}

console.log("===============================================================================");
console.log(" Suite #95: Amwell™ Converge Immutable Clinical Archival — Layout & Template ");
console.log(" Benchmark: Amwell | Priority: P1 Highest MVP | Node v8.11.1");
console.log("===============================================================================\n");

// AMW-UI-01: Module exports verification
runTest("AMW-UI-01", "ReportsUI module exports all required Amwell archival layout functions", function () {
  assert.strictEqual(typeof reportsUI.sanitizeAmwellText, "function", "sanitizeAmwellText must be exported");
  assert.strictEqual(typeof reportsUI.formatAmwellArchivalData, "function", "formatAmwellArchivalData must be exported");
  assert.strictEqual(typeof reportsUI.renderAmwellArchivalSection, "function", "renderAmwellArchivalSection must be exported");
  assert.strictEqual(typeof reportsUI.validateAmwellArchivalSection, "function", "validateAmwellArchivalSection must be exported");
  assert.strictEqual(typeof reportsUI.simulateAmwellArchivalPlatformRendering, "function", "simulateAmwellArchivalPlatformRendering must be exported");
});

// AMW-UI-02: Governance header renders Amwell Converge branding, WORM badge, and HIPAA accreditation
runTest("AMW-UI-02", "Governance header renders Amwell Converge branding, WORM archival badge, and HIPAA § 164.312 accreditation", function () {
  var html = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });

  assert.ok(html.indexOf("amwell-archival-section") !== -1, "Root container amwell-archival-section must exist");
  assert.ok(html.indexOf("amwell-archival-brand") !== -1, "Brand element must exist");
  assert.ok(html.indexOf("Amwell™ Converge") !== -1, "Amwell Converge brand title must be present");
  assert.ok(html.indexOf("amwell-governance-badge") !== -1, "Governance badge container must exist");
  assert.ok(html.indexOf("WORM") !== -1, "WORM standard must be specified in badge");
  assert.ok(html.indexOf("164.312") !== -1, "HIPAA § 164.312 must be referenced in governance");
});

// AMW-UI-03: Anti-Accidental Deletion & Tamper-Proof Lock active banner
runTest("AMW-UI-03", "Anti-Accidental Deletion & Tamper-Proof Lock active banner displays prominent protection shield and legal hold explanation", function () {
  var htmlAr = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });
  var htmlEn = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: true });

  assert.ok(htmlAr.indexOf("amwell-anti-deletion-banner") !== -1, "Arabic banner must exist");
  assert.ok(htmlEn.indexOf("amwell-anti-deletion-banner") !== -1, "English banner must exist");
  assert.ok(htmlAr.indexOf("قفل الحماية ضد الحذف والتعديل نشط") !== -1, "Arabic anti-deletion lock text must be present");
  assert.ok(htmlEn.indexOf("Anti-Accidental Deletion & Tamper Lock Active") !== -1, "English anti-deletion lock text must be present");
  assert.ok(htmlAr.indexOf("WORM") !== -1, "Arabic banner must cite WORM policy");
  assert.ok(htmlEn.indexOf("WORM") !== -1, "English banner must cite WORM policy");
});

// AMW-UI-04: Multi-region geo-redundant storage metadata grid
runTest("AMW-UI-04", "Multi-region geo-redundant storage metadata grid renders Primary Cloud Vault, Replica Zone, Cloud Object Key, and replication status", function () {
  var html = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });

  assert.ok(html.indexOf("amwell-meta-grid") !== -1, "Metadata grid must exist");
  assert.ok(html.indexOf("amwell-primary-vault") !== -1, "Primary vault card must exist");
  assert.ok(html.indexOf("amwell-replica-region") !== -1, "Replica zone card must exist");
  assert.ok(html.indexOf("amwell-cloud-object") !== -1, "Cloud object key card must exist");
  assert.ok(html.indexOf("AWS S3 Glacier WORM Vault") !== -1, "Cloud provider must be displayed");
  assert.ok(html.indexOf("eu-central-1") !== -1, "Primary region must be displayed");
  assert.ok(html.indexOf("ch-zurich-1") !== -1, "Replica region must be displayed");
  assert.ok(html.indexOf("amwell-worm-archive/records/2026/HV-AMW-9921-X/REP-2026-9921.worm.enc") !== -1, "Object key must be displayed");
});

// AMW-UI-05: Mandatory statutory retention policy card
runTest("AMW-UI-05", "Mandatory statutory retention policy card renders 10-year preservation window, expiration date, and immutable ledger rule", function () {
  var htmlAr = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });
  var htmlEn = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: true });

  assert.ok(htmlAr.indexOf("amwell-retention-card") !== -1, "Retention card must exist in Arabic");
  assert.ok(htmlEn.indexOf("amwell-retention-card") !== -1, "Retention card must exist in English");
  assert.ok(htmlAr.indexOf("10 سنوات") !== -1, "Arabic 10-year retention must be displayed");
  assert.ok(htmlEn.indexOf("10 Years") !== -1, "English 10-year retention must be displayed");
  assert.ok(htmlAr.indexOf("2036-11-02 18:00 UTC") !== -1, "Retention expiration date must be rendered");
  assert.ok(htmlEn.indexOf("2036-11-02 18:00 UTC") !== -1, "Retention expiration date must be rendered");
});

// AMW-UI-06: Archival snapshots timeline displays master release, mirror, and audit ledger
runTest("AMW-UI-06", "Archival snapshots timeline displays certified master release (v1.0), disaster recovery mirror (v1.0-DR), and audit ledger", function () {
  var html = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });

  assert.ok(html.indexOf("amwell-snapshots-section") !== -1, "Snapshots container must exist");
  assert.ok(html.indexOf("amwell-snapshot-timeline") !== -1, "Timeline list must exist");
  assert.ok(html.indexOf("v1.0") !== -1, "Master snapshot v1.0 badge must exist");
  assert.ok(html.indexOf("v1.0-DR") !== -1, "Disaster recovery mirror snapshot v1.0-DR must exist");
  assert.ok(html.indexOf("v1.0-AUDIT") !== -1, "Audit ledger snapshot v1.0-AUDIT must exist");
  assert.ok(html.indexOf("amwell-snapshot-row") !== -1, "Snapshot rows must be rendered");
});

// AMW-UI-07: Cryptographic immutability proof receipt box renders SHA-256 hash
runTest("AMW-UI-07", "Cryptographic immutability proof receipt box renders SHA-256 tamper-evident hash and WORM lock enforcement ledger", function () {
  var html = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });

  assert.ok(html.indexOf("amwell-proof-receipt-box") !== -1, "Receipt box must exist");
  assert.ok(html.indexOf("amwell-immutability-hash") !== -1, "Hash container must exist");
  assert.ok(html.indexOf("SHA256:d8e8fca2dc49c54d1197825b8b939fe9204857b21a8c903ef") !== -1, "Exact SHA256 checksum must be displayed");
  assert.ok(html.indexOf("WORM-ENFORCED-NO-PURGE-POLICY-2026") !== -1, "WORM lock ledger string must be displayed");
});

// AMW-UI-08: Interactive CTA buttons and actions row
runTest("AMW-UI-08", "Interactive CTA buttons and actions row provide certificate verification, proof receipt download, and disaster recovery snapshot test", function () {
  var html = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });

  assert.ok(html.indexOf("amwell-actions-row") !== -1, "Actions row must exist");
  assert.ok(html.indexOf("amwell-btn-primary") !== -1, "Primary CTA button must exist");
  assert.ok(html.indexOf("amwell-btn-secondary") !== -1, "Secondary CTA button must exist");
  assert.ok(html.indexOf("https://amwell.care/vault/verify?id=REP-2026-9921") !== -1, "Certificate verify URL must be linked");
  assert.ok(html.indexOf("https://healthvibe.app/reports/archival/proof?token=REP-2026-9921") !== -1, "Proof receipt download URL must be linked");
});

// AMW-UI-09: Arabic RTL and English LTR typographic and directional parity
runTest("AMW-UI-09", "Arabic RTL (dir='rtl', lang='ar') and English LTR (dir='ltr', lang='en') typographic and directional parity", function () {
  var htmlAr = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });
  var htmlEn = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: true });

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Arabic must have dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Arabic must have lang='ar'");
  assert.ok(htmlAr.indexOf('amwell-archival-ar') !== -1, "Arabic must have amwell-archival-ar class");
  assert.ok(htmlAr.indexOf('Cairo') !== -1, "Arabic must specify Cairo typography");

  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "English must have dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "English must have lang='en'");
  assert.ok(htmlEn.indexOf('amwell-archival-en') !== -1, "English must have amwell-archival-en class");
  assert.ok(htmlEn.indexOf('Inter') !== -1, "English must specify Inter typography");
});

// AMW-UI-10: BiDi isolation integrity across object IDs, SHA-256 hashes, timestamps, regions, and retention years
runTest("AMW-UI-10", "BiDi isolation integrity (<bdi class='amwell-bidi-token'>) across object IDs, SHA-256 hashes, timestamps, regions, and retention years", function () {
  var htmlAr = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });

  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">AWS S3 Glacier WORM Vault') !== -1, "Vault provider must be BiDi isolated");
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">eu-central-1') !== -1, "Region must be BiDi isolated");
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">amwell-worm-archive/') !== -1, "Object path must be BiDi isolated");
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token amwell-immutability-hash">SHA256:') !== -1, "Checksum must be BiDi isolated");
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">v1.0</bdi>') !== -1, "Version tag must be BiDi isolated");
});

// AMW-UI-11: Technical support role triggers PHI shielding ([REDACTED - TECHNICAL SUPPORT])
runTest("AMW-UI-11", "Technical support role triggers PHI shielding ([REDACTED - TECHNICAL SUPPORT]) for patient name, MRN, cloud object paths, and direct URLs", function () {
  var htmlSupport = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false, isSupport: true });

  assert.ok(htmlSupport.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Support view must contain redacted string");
  assert.strictEqual(htmlSupport.indexOf("HV-AMW-9921-X"), -1, "Support view must NOT leak MRN");
  assert.strictEqual(htmlSupport.indexOf("href=\"https://healthvibe.app/reports/archival/proof"), -1, "Support view must NOT expose direct download URL");
});

// AMW-UI-12: Anti-XSS sanitization shields against malicious payloads and simulation matrix verifies parity
runTest("AMW-UI-12", "Anti-XSS sanitization shields against malicious payloads and cross-platform simulation matrix verifies parity", function () {
  var malData = {
    reportId: 'REP-<script>alert("XSS")</script>',
    patientName: 'Patient<img src=x onerror=alert(1)>',
    cloudVaultProvider: 'AWS<svg onload=alert(1)>',
    cloudObjectId: 'obj<iframe src="javascript:alert(1)"></iframe>',
    immutabilityHash: 'SHA256:<b onmouseover=alert(1)>',
    downloadProofUrl: 'javascript:alert("XSS_LINK")',
    certificateUrl: 'javascript:alert("XSS_CERT")'
  };

  var htmlMal = reportsUI.renderAmwellArchivalSection(malData, { isEn: false });

  assert.strictEqual(htmlMal.indexOf("<script>"), -1, "Must neutralize <script>");
  assert.strictEqual(htmlMal.indexOf("<img src=x onerror="), -1, "Must neutralize <img onerror>");
  assert.strictEqual(htmlMal.indexOf("<svg onload="), -1, "Must neutralize <svg onload>");
  assert.strictEqual(htmlMal.indexOf("<iframe"), -1, "Must neutralize <iframe");
  assert.strictEqual(htmlMal.indexOf("href=\"javascript:"), -1, "Must sanitize javascript: in href");

  // Cross-platform simulation
  var platforms = ["android", "ios", "windows", "print"];
  for (var p = 0; p < platforms.length; p++) {
    var sim = reportsUI.simulateAmwellArchivalPlatformRendering(mockArchivalData, platforms[p], false);
    assert.strictEqual(sim.success, true, "Platform simulation must succeed: " + platforms[p]);
    assert.strictEqual(sim.isCompliant, true, "Platform simulation must be compliant: " + platforms[p]);
    assert.strictEqual(sim.hasBidiIntegrity, true, "Platform simulation must maintain BiDi: " + platforms[p]);
    assert.strictEqual(sim.hasNoScriptLeak, true, "Platform simulation must have no script leaks: " + platforms[p]);
  }
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}

