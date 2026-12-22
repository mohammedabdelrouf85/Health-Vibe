/**
 * tests/report_amwell_archival_bilingual.test.js
 *
 * Test Suite #97: Amwell™ Converge Immutable Clinical Archival — Bilingual & Typographic Rendering
 * Competitive Feature: أرشفة وحماية التقارير ضد الحذف العرضي — ضمان سلامة الخطوط والمحاذاة باللغتين العربية والإنجليزية (P1 MVP)
 * Benchmark: Amwell (American Well — Converge™ Clinical Telehealth Platform)
 * Standards: Arabic Cairo & Tajawal (RTL), English Inter & Roboto (LTR), BiDi isolation (<bdi class="amwell-bidi-token">)
 * Priority: P1 - Highest Priority MVP | Product / Frontend | Bilingual & Typographic Rendering
 *
 * Verifies:
 * 1. AMW-BI-01: Arabic mode applies dir='rtl', lang='ar', amwell-archival-ar, Cairo font typography, and right alignment.
 * 2. AMW-BI-02: English mode applies dir='ltr', lang='en', amwell-archival-en, Inter font typography, and left alignment.
 * 3. AMW-BI-03: BiDi isolation strictly isolates Cloud Object Key (amwell-worm-archive/records/2026/HV-AMW-9921-X/REP-2026-9921.worm.enc).
 * 4. AMW-BI-04: BiDi isolation strictly isolates Primary Region (eu-central-1) and Replica Zone (ch-zurich-1).
 * 5. AMW-BI-05: BiDi isolation strictly isolates Cloud Vault Provider (AWS S3 Glacier WORM Vault & Google Cloud Healthcare Dual-Zone).
 * 6. AMW-BI-06: BiDi isolation strictly isolates SHA-256 Immutability Checksum and WORM lock ledger string.
 * 7. AMW-BI-07: BiDi isolation strictly isolates snapshot versions (v1.0, v1.0-DR, v1.0-AUDIT), timestamps, and hashes.
 * 8. AMW-BI-08: Translation catalog parity in app/i18n.js for all 15 Amwell archival keys with zero missing or untranslated keys.
 * 9. AMW-BI-09: Anti-deletion legal hold banner and mandatory retention labels render accurately in both Arabic and English without text corruption.
 * 10. AMW-BI-10: Backend HTML generation (buildBackendAmwellArchivalSection) maintains full bilingual typography and BiDi isolation.
 * 11. AMW-BI-11: Stylesheet app/styles.css contains dedicated directional rules (.amwell-archival-ar, .amwell-archival-en, [dir="rtl"], [dir="ltr"], @media print).
 * 12. AMW-BI-12: Cross-platform simulation matrix across 4 platforms (Android, iOS, Windows, Print) confirms BiDi and typography integrity in both AR and EN.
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
var backend = require("../backend/report-generation-service.js");
var i18n = require("../app/i18n.js");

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
console.log(" Suite #97: Amwell™ Converge Cloud Archival — Bilingual & Typographic Tests ");
console.log(" Benchmark: Amwell | Priority: P1 Highest MVP | Node v8.11.1");
console.log("===============================================================================\n");

// AMW-BI-01: Arabic mode applies dir="rtl", lang="ar", and Cairo font typography
runTest("AMW-BI-01", "Arabic mode applies dir='rtl', lang='ar', amwell-archival-ar, Cairo font typography, and right alignment", function () {
  var htmlAr = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false, language: "ar" });

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Must contain dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Must contain lang='ar'");
  assert.ok(htmlAr.indexOf("amwell-archival-ar") !== -1, "Must contain amwell-archival-ar class");
  assert.ok(htmlAr.indexOf("Cairo") !== -1, "Must include Cairo font in inline styles");
  assert.ok(htmlAr.indexOf("text-align: right") !== -1, "Must align text to the right for RTL");
  assert.ok(htmlAr.indexOf("أرشفة وحماية التقارير الطبية ضد الحذف") !== -1, "Must render Arabic title");
});

// AMW-BI-02: English mode applies dir="ltr", lang="en", and Inter font typography
runTest("AMW-BI-02", "English mode applies dir='ltr', lang='en', amwell-archival-en, Inter font typography, and left alignment", function () {
  var htmlEn = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: true, language: "en" });

  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "Must contain dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "Must contain lang='en'");
  assert.ok(htmlEn.indexOf("amwell-archival-en") !== -1, "Must contain amwell-archival-en class");
  assert.ok(htmlEn.indexOf("Inter") !== -1, "Must include Inter font in inline styles");
  assert.ok(htmlEn.indexOf("text-align: left") !== -1, "Must align text to the left for LTR");
  assert.ok(htmlEn.indexOf("Amwell™ Converge Immutable Clinical Archival") !== -1, "Must render English title");
});

// AMW-BI-03: BiDi isolation strictly isolates Cloud Object Key
runTest("AMW-BI-03", "BiDi isolation (<bdi class='amwell-bidi-token'>) strictly isolates Cloud Object Key", function () {
  var htmlAr = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">' + mockArchivalData.cloudObjectId + '</bdi>') !== -1, "Cloud Object ID must be isolated in <bdi>");
});

// AMW-BI-04: BiDi isolation strictly isolates Primary Region and Replica Zone
runTest("AMW-BI-04", "BiDi isolation strictly isolates Primary Region (eu-central-1) and Replica Zone (ch-zurich-1)", function () {
  var htmlAr = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">' + mockArchivalData.primaryRegion + '</bdi>') !== -1, "Primary region must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">' + mockArchivalData.replicaRegion + '</bdi>') !== -1, "Replica zone must be isolated in <bdi>");
});

// AMW-BI-05: BiDi isolation strictly isolates Cloud Vault Provider
runTest("AMW-BI-05", "BiDi isolation strictly isolates Cloud Vault Provider", function () {
  var htmlAr = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });
  var sanitizedProvider = reportsUI.sanitizeAmwellText(mockArchivalData.cloudVaultProvider);
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">' + sanitizedProvider + '</bdi>') !== -1, "Cloud Vault Provider must be isolated in <bdi>");
});

// AMW-BI-06: BiDi isolation strictly isolates SHA-256 Immutability Checksum and WORM ledger string
runTest("AMW-BI-06", "BiDi isolation strictly isolates SHA-256 Immutability Checksum and WORM lock ledger string", function () {
  var htmlAr = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token amwell-immutability-hash">' + mockArchivalData.immutabilityHash + '</bdi>') !== -1, "SHA-256 hash must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">WORM-ENFORCED-NO-PURGE-POLICY-2026</bdi>') !== -1, "WORM ledger string must be isolated in <bdi>");
});

// AMW-BI-07: BiDi isolation strictly isolates snapshot versions, timestamps, and hashes
runTest("AMW-BI-07", "BiDi isolation strictly isolates snapshot versions (v1.0, v1.0-DR, v1.0-AUDIT), timestamps, and hashes", function () {
  var htmlAr = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">v1.0</bdi>') !== -1, "v1.0 badge must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">v1.0-DR</bdi>') !== -1, "v1.0-DR badge must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">v1.0-AUDIT</bdi>') !== -1, "v1.0-AUDIT badge must be isolated in <bdi>");
  assert.ok(htmlAr.indexOf('<bdi class="amwell-bidi-token">2026-11-02 18:00 UTC</bdi>') !== -1, "Timestamp must be isolated in <bdi>");
});

// AMW-BI-08: Translation catalog parity in app/i18n.js
runTest("AMW-BI-08", "Translation catalog parity in app/i18n.js for all 15 Amwell archival keys with zero missing or untranslated keys", function () {
  var ar = i18n.translations.ar.report;
  var en = i18n.translations.en.report;

  var requiredKeys = [
    "amwellArchivalTitle",
    "amwellArchivalSubtitle",
    "amwellArchivalGovernanceBadge",
    "amwellAntiDeletionBanner",
    "amwellPrimaryCloudVault",
    "amwellReplicaRegion",
    "amwellCloudObjectId",
    "amwellImmutabilityHash",
    "amwellRetentionPeriod",
    "amwellRetentionYears",
    "amwellBackupStatus",
    "amwellBackupStatusValue",
    "amwellVerifyArchivalBtn",
    "amwellDownloadProofBtn",
    "amwellRestoreSnapshotBtn"
  ];

  requiredKeys.forEach(function (key) {
    assert.ok(ar[key], "Arabic translation missing for: " + key);
    assert.ok(en[key], "English translation missing for: " + key);
    assert.strictEqual(typeof ar[key], "string", key + " must be a string");
    assert.strictEqual(typeof en[key], "string", key + " must be a string");
    assert.notStrictEqual(ar[key], en[key], "Arabic and English must differ for: " + key);
    assert.ok(ar[key].length > 4, "Arabic translation must not be trivial: " + key);
    assert.ok(en[key].length > 4, "English translation must not be trivial: " + key);
  });
});

// AMW-BI-09: Anti-deletion legal hold banner and mandatory retention labels render accurately
runTest("AMW-BI-09", "Anti-deletion legal hold banner and mandatory retention labels render accurately in both Arabic and English without text corruption", function () {
  var htmlAr = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: false });
  assert.ok(htmlAr.indexOf("قفل الحماية ضد الحذف والتعديل نشط") !== -1, "Arabic banner must be rendered");
  assert.ok(htmlAr.indexOf("المستودع السحابي الرئيسي") !== -1, "Arabic primary vault label must be rendered");
  assert.ok(htmlAr.indexOf("المنطقة الاحتياطية المتكررة") !== -1, "Arabic replica region label must be rendered");
  assert.ok(htmlAr.indexOf("فترة الحفظ الإلزامية") !== -1, "Arabic retention period label must be rendered");

  var htmlEn = reportsUI.renderAmwellArchivalSection(mockArchivalData, { isEn: true });
  assert.ok(htmlEn.indexOf("Anti-Accidental Deletion &amp; Tamper Lock Active") !== -1 || htmlEn.indexOf("Anti-Accidental Deletion & Tamper Lock Active") !== -1, "English banner must be rendered");
  assert.ok(htmlEn.indexOf("Primary Cloud Vault") !== -1, "English primary vault label must be rendered");
  assert.ok(htmlEn.indexOf("Geo-Redundant Replica Zone") !== -1, "English replica region label must be rendered");
  assert.ok(htmlEn.indexOf("Mandatory Retention Window") !== -1, "English retention period label must be rendered");
});

// AMW-BI-10: Backend HTML generation maintains full bilingual typography and BiDi isolation
runTest("AMW-BI-10", "Backend HTML generation (buildBackendAmwellArchivalSection) maintains full bilingual typography and BiDi isolation", function () {
  var beAr = backend.buildBackendAmwellArchivalSection(mockArchivalData, false, false);
  assert.ok(beAr.indexOf('dir="rtl"') !== -1, "Backend Arabic must have dir='rtl'");
  assert.ok(beAr.indexOf('lang="ar"') !== -1, "Backend Arabic must have lang='ar'");
  assert.ok(beAr.indexOf("Cairo") !== -1, "Backend Arabic must specify Cairo font");
  assert.ok(beAr.indexOf("amwell-bidi-token") !== -1, "Backend Arabic must have BiDi isolation");

  var beEn = backend.buildBackendAmwellArchivalSection(mockArchivalData, false, true);
  assert.ok(beEn.indexOf('dir="ltr"') !== -1, "Backend English must have dir='ltr'");
  assert.ok(beEn.indexOf('lang="en"') !== -1, "Backend English must have lang='en'");
  assert.ok(beEn.indexOf("Inter") !== -1, "Backend English must specify Inter font");
  assert.ok(beEn.indexOf("amwell-bidi-token") !== -1, "Backend English must have BiDi isolation");
});

// AMW-BI-11: Stylesheet contains dedicated directional rules
runTest("AMW-BI-11", "Stylesheet app/styles.css contains dedicated directional rules (.amwell-archival-ar, .amwell-archival-en, [dir=\"rtl\"], [dir=\"ltr\"], @media print)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf(".amwell-archival-ar") !== -1, "CSS must contain .amwell-archival-ar");
  assert.ok(css.indexOf(".amwell-archival-en") !== -1, "CSS must contain .amwell-archival-en");
  assert.ok(css.indexOf(".amwell-bidi-token") !== -1, "CSS must define .amwell-bidi-token");
  assert.ok(css.indexOf("unicode-bidi: isolate") !== -1, "CSS must include unicode-bidi: isolate");
  assert.ok(css.indexOf("@media print") !== -1, "CSS must include print styles");
  assert.ok(css.indexOf(".amwell-print-watermark") !== -1, "CSS must include .amwell-print-watermark");
});

// AMW-BI-12: Cross-platform simulation matrix confirms BiDi and typography integrity in both AR and EN
runTest("AMW-BI-12", "Cross-platform simulation matrix across 4 platforms (Android, iOS, Windows, Print) confirms BiDi and typography integrity in both AR and EN", function () {
  var platforms = ["android", "ios", "windows", "print"];
  platforms.forEach(function (p) {
    var simAr = reportsUI.simulateAmwellArchivalPlatformRendering(mockArchivalData, p, { isEn: false });
    assert.strictEqual(simAr.status, "PASS", "Arabic simulation must PASS on " + p);
    assert.strictEqual(simAr.hasBidiIntegrity, true, "Arabic must have BiDi integrity on " + p);
    assert.strictEqual(simAr.hasNoScriptLeak, true, "Arabic must have no script leak on " + p);

    var simEn = reportsUI.simulateAmwellArchivalPlatformRendering(mockArchivalData, p, { isEn: true });
    assert.strictEqual(simEn.status, "PASS", "English simulation must PASS on " + p);
    assert.strictEqual(simEn.hasBidiIntegrity, true, "English must have BiDi integrity on " + p);
    assert.strictEqual(simEn.hasNoScriptLeak, true, "English must have no script leak on " + p);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}
