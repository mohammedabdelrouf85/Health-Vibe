/**
 * Health Vibe AI - Practo™ Unified In-App Notification Center
 * Test Suite #166: Bilingual Localization & RTL/LTR Alignment Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var PractoNotificationUI = require("../app/modules/patient/practo-notification-center-ui.js");
var i18n = require("../app/i18n.js");

var passCount = 0;
var failCount = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log("  ✓ PASS: " + name);
    passCount++;
  } catch (err) {
    console.error("  ✗ FAIL: " + name);
    console.error("    " + err.message);
    failCount++;
  }
}

console.log("===============================================================================");
console.log("  TEST SUITE #166: PRACTO™ NOTIFICATION CENTER — BILINGUAL & RTL/LTR");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("PRACTO-NTF-BIL-01: 100% AR & EN translation key parity under practoNotif.* in app/i18n.js", function () {
  var ar = i18n.translations.ar.practoNotif;
  var en = i18n.translations.en.practoNotif;
  assert.ok(ar && en, "Both ar.practoNotif and en.practoNotif must exist");
  assert.deepStrictEqual(Object.keys(ar).sort(), Object.keys(en).sort());
  Object.keys(ar).forEach(function (k) {
    assert.ok(ar[k].trim().length > 0 && en[k].trim().length > 0, "Empty key: " + k);
  });
});

runTest("PRACTO-NTF-BIL-02: Arabic layout enforces dir='rtl', lang='ar', .practo-notif-rtl, Cairo font", function () {
  var html = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "ar" });
  assert.ok(html.indexOf('dir="rtl"') !== -1);
  assert.ok(html.indexOf('lang="ar"') !== -1);
  assert.ok(html.indexOf("practo-notif-rtl") !== -1);
  assert.ok(stylesCss.indexOf(".practo-notif-rtl") !== -1);
  assert.ok(stylesCss.indexOf('"Cairo"') !== -1);
});

runTest("PRACTO-NTF-BIL-03: English layout enforces dir='ltr', lang='en', .practo-notif-ltr, Inter font", function () {
  var html = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "en" });
  assert.ok(html.indexOf('dir="ltr"') !== -1);
  assert.ok(html.indexOf('lang="en"') !== -1);
  assert.ok(html.indexOf("practo-notif-ltr") !== -1);
  assert.ok(stylesCss.indexOf(".practo-notif-ltr") !== -1);
  assert.ok(stylesCss.indexOf('"Inter"') !== -1);
});

runTest("PRACTO-NTF-BIL-04: getTranslations returns synced dictionaries from app/i18n.js", function () {
  assert.strictEqual(PractoNotificationUI.getTranslations("ar").bellLabel, "التنبيهات");
  assert.strictEqual(PractoNotificationUI.getTranslations("en").bellLabel, "Notifications");
});

runTest("PRACTO-NTF-BIL-05: BiDi isolation protects unread counts and timestamps", function () {
  var arHtml = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "ar" });
  assert.ok(arHtml.indexOf('<bdi class="practo-notif-bidi">') !== -1);
  assert.ok(stylesCss.indexOf(".practo-notif-bidi") !== -1);
});

runTest("PRACTO-NTF-BIL-06: All categories & default notifications have complete AR and EN text", function () {
  PractoNotificationUI.NOTIFICATION_CATEGORIES.forEach(function (c) {
    assert.ok(c.labelAr && c.labelEn);
  });
  PractoNotificationUI.DEFAULT_NOTIFICATIONS.forEach(function (n) {
    assert.ok(n.titleAr && n.titleEn && n.bodyAr && n.bodyEn && n.timeAgoAr && n.timeAgoEn);
  });
});

runTest("PRACTO-NTF-BIL-07: Zero raw placeholders, undefined, NaN, or [object Object] in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = PractoNotificationUI.renderPractoNotificationShowcase({ lang: lang });
    assert.strictEqual(html.indexOf("undefined"), -1);
    assert.strictEqual(html.indexOf("NaN"), -1);
    assert.strictEqual(html.indexOf("[object Object]"), -1);
    assert.strictEqual(html.indexOf("{{"), -1);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Notification Center Bilingual Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL PRACTO NOTIFICATION CENTER BILINGUAL TESTS PASSED (100%).\n");
}
