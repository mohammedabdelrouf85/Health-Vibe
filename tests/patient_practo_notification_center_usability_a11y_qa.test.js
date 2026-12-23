/**
 * Health Vibe AI - Practo™ Unified In-App Notification Center
 * Test Suite #168: Usability & Mobile Accessibility (A11y QA) Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var PractoNotificationUI = require("../app/modules/patient/practo-notification-center-ui.js");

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
console.log("  TEST SUITE #168: PRACTO™ NOTIFICATION CENTER — USABILITY & A11Y QA");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("PRACTO-NTF-UQA-01: auditPractoNotifUI achieves 100% compliance in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = PractoNotificationUI.renderPractoNotificationShowcase({ lang: lang });
    var audit = PractoNotificationUI.auditPractoNotifUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

runTest("PRACTO-NTF-UQA-02: Touch targets strictly enforce >= 48x48px and touch-action: manipulation", function () {
  var idx = stylesCss.indexOf(".practo-notif-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);
});

runTest("PRACTO-NTF-UQA-03: WAI-ARIA semantics on bell, badge, filters, and panel", function () {
  var html = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "ar", isOpen: true });
  assert.ok(html.indexOf('role="region"') !== -1);
  assert.ok(html.indexOf('role="status"') !== -1);
  assert.ok(html.indexOf('aria-live="polite"') !== -1);
  assert.ok(html.indexOf('aria-expanded="true"') !== -1);
  assert.ok(html.indexOf('aria-controls="practoNotifPanel"') !== -1);
  assert.ok(html.indexOf('role="group"') !== -1);
  assert.ok(html.indexOf('aria-pressed="true"') !== -1);
});

runTest("PRACTO-NTF-UQA-04: Clear non-technical AR & EN labels without leaked tokens", function () {
  var arHtml = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "ar" });
  var enHtml = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "en" });
  assert.ok(arHtml.indexOf("التنبيهات") !== -1);
  assert.ok(arHtml.indexOf("تحديد الكل كمقروء") !== -1);
  assert.ok(enHtml.indexOf("Notifications") !== -1);
  assert.ok(enHtml.indexOf("Mark All Read") !== -1);
  [arHtml, enHtml].forEach(function (doc) {
    assert.strictEqual(doc.indexOf("undefined"), -1);
    assert.strictEqual(doc.indexOf("NaN"), -1);
    assert.strictEqual(doc.indexOf("[object Object]"), -1);
  });
});

runTest("PRACTO-NTF-UQA-05: Unread alerts stand out visually with badge and 'new' pill", function () {
  var html = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "ar" });
  assert.ok(html.indexOf("is-unread") !== -1);
  assert.ok(html.indexOf("practo-notif-new-pill") !== -1);
  assert.ok(html.indexOf("practo-notif-badge") !== -1);
});

runTest("PRACTO-NTF-UQA-06: Smartphone viewport CSS stacks header/actions and expands buttons full-width", function () {
  var section = stylesCss.slice(stylesCss.indexOf(".practo-notif-container"));
  assert.ok(section.indexOf("@media (max-width: 640px)") !== -1);
  assert.ok(section.indexOf("flex-direction: column;") !== -1);
  assert.ok(section.indexOf("width: 100%;") !== -1);
});

runTest("PRACTO-NTF-UQA-07: High contrast palette and focus-visible outline", function () {
  assert.ok(stylesCss.indexOf("#0c1d2b") !== -1);
  assert.ok(stylesCss.indexOf("#14bef0") !== -1);
  assert.ok(stylesCss.indexOf(".practo-notif-touch-target:focus-visible") !== -1);
  assert.ok(stylesCss.indexOf("outline: 3px solid #14bef0;") !== -1);
});

runTest("PRACTO-NTF-UQA-08: Empty state messaging is clear and friendly in AR & EN", function () {
  var arEmpty = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "ar", notifications: [] });
  var enEmpty = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "en", notifications: [] });
  assert.ok(arEmpty.indexOf("لا توجد إشعارات") !== -1);
  assert.ok(enEmpty.indexOf("No notifications") !== -1);
});

runTest("PRACTO-NTF-UQA-09: BiDi isolation protects unread counts and timestamps in RTL", function () {
  var arHtml = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "ar" });
  assert.ok(arHtml.indexOf('dir="rtl"') !== -1);
  assert.ok(arHtml.indexOf('<bdi class="practo-notif-bidi">') !== -1);
});

runTest("PRACTO-NTF-UQA-10: 16-scenario matrix (2 Languages x 4 Filters x 2 Panel States)", function () {
  var count = 0;
  ["ar", "en"].forEach(function (lang) {
    ["all", "doctor_review", "followup", "report"].forEach(function (filter) {
      [true, false].forEach(function (isOpen) {
        var html = PractoNotificationUI.renderPractoNotificationShowcase({
          lang: lang,
          activeFilter: filter,
          isOpen: isOpen
        });
        assert.ok(html.indexOf("practoNotifBellBtn") !== -1);
        assert.strictEqual(html.indexOf("undefined"), -1);
        count++;
      });
    });
  });
  assert.strictEqual(count, 16);
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Notification Center Usability & A11y QA Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL PRACTO NOTIFICATION CENTER USABILITY & A11Y QA TESTS PASSED (100%).\n");
}
