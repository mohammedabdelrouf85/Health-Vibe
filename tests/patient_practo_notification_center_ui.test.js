/**
 * Health Vibe AI - Practo™ Unified In-App Notification Center
 * Test Suite #165: Frontend Implementation & Responsive CSS Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var PractoNotificationUI = require("../app/modules/patient/practo-notification-center-ui.js");
assert.strictEqual(require("../app/modules/patient/practo-notification-center-ui.js").DEFAULT_NOTIFICATIONS.length, 0, "no invented notifications");
// The app ships no sample notifications, so the tests bring their own.
PractoNotificationUI.DEFAULT_NOTIFICATIONS.push(
  { id: "NOTIF-PRACTO-001", category: "doctor_review", titleAr: "تنبيه 1", titleEn: "Alert 1", bodyAr: "نص", bodyEn: "Text", timeAr: "الآن", timeEn: "Now", unread: true },
  { id: "NOTIF-PRACTO-002", category: "followup", titleAr: "تنبيه 2", titleEn: "Alert 2", bodyAr: "نص", bodyEn: "Text", timeAr: "الآن", timeEn: "Now", unread: true },
  { id: "NOTIF-PRACTO-003", category: "report", titleAr: "تنبيه 3", titleEn: "Alert 3", bodyAr: "نص", bodyEn: "Text", timeAr: "الآن", timeEn: "Now", unread: false }
);
PractoNotificationUI.resetControllerState();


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
console.log("  TEST SUITE #165: PRACTO™ NOTIFICATION CENTER — FRONTEND IMPLEMENTATION");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");
var indexHtml = fs.readFileSync(path.join(__dirname, "../app/index.html"), "utf8");

runTest("PRACTO-NTF-01: Exports catalogs, renderers, controllers, and audit helper", function () {
  assert.ok(PractoNotificationUI);
  assert.strictEqual(PractoNotificationUI.NOTIFICATION_CATEGORIES.length, 4);
  assert.strictEqual(PractoNotificationUI.DEFAULT_NOTIFICATIONS.length, 3);
  ["renderNotificationBell", "renderNotificationFilters", "renderNotificationItem",
   "renderPractoNotificationShowcase", "togglePanel", "setFilter", "markAsRead",
   "markAllAsRead", "addNotification", "clearAll", "auditPractoNotifUI", "escapeHtml"].forEach(function (fn) {
    assert.strictEqual(typeof PractoNotificationUI[fn], "function", "Missing export: " + fn);
  });
});

runTest("PRACTO-NTF-02: Notification bell displays unread badge counter and aria-expanded", function () {
  var bell = PractoNotificationUI.renderNotificationBell({ lang: "ar", unreadCount: 2, isOpen: true });
  assert.ok(bell.indexOf("practo-notif-touch-target") !== -1);
  assert.ok(bell.indexOf('aria-expanded="true"') !== -1);
  assert.ok(bell.indexOf("2") !== -1);
  assert.ok(bell.indexOf('role="status"') !== -1);
});

runTest("PRACTO-NTF-03: Category filters render all 4 categories with aria-pressed", function () {
  var filters = PractoNotificationUI.renderNotificationFilters({ lang: "ar", activeFilter: "report" });
  ["all", "doctor_review", "followup", "report"].forEach(function (id) {
    assert.ok(filters.indexOf("practoNotifFilter_" + id) !== -1);
  });
  assert.ok(filters.indexOf('aria-pressed="true"') !== -1);
});

runTest("PRACTO-NTF-04: markAsRead and markAllAsRead update unread count accurately", function () {
  PractoNotificationUI.resetControllerState();
  assert.strictEqual(PractoNotificationUI.getControllerState().unreadCount, 2);
  PractoNotificationUI.markAsRead("NOTIF-PRACTO-001");
  assert.strictEqual(PractoNotificationUI.getControllerState().unreadCount, 1);
  PractoNotificationUI.markAllAsRead();
  assert.strictEqual(PractoNotificationUI.getControllerState().unreadCount, 0);
});

runTest("PRACTO-NTF-05: setFilter filters notifications cleanly by category", function () {
  PractoNotificationUI.resetControllerState();
  PractoNotificationUI.setFilter("followup");
  var filtered = PractoNotificationUI.getFilteredNotifications();
  assert.strictEqual(filtered.length, 1);
  assert.strictEqual(filtered[0].category, "followup");
});

runTest("PRACTO-NTF-06: addNotification prepends new alert and clearAll renders empty state", function () {
  PractoNotificationUI.resetControllerState();
  var added = PractoNotificationUI.addNotification({
    category: "report",
    titleAr: "تقرير جديد",
    titleEn: "New report",
    bodyAr: "تفاصيل",
    bodyEn: "Details"
  });
  assert.ok(added && added.unread === true);
  assert.strictEqual(PractoNotificationUI.getControllerState().unreadCount, 3);

  PractoNotificationUI.clearAll();
  var html = PractoNotificationUI.renderPractoNotificationShowcase({ lang: "ar", notifications: [] });
  assert.ok(html.indexOf("لا توجد إشعارات") !== -1);
});

runTest("PRACTO-NTF-07: Strict Anti-XSS sanitization on custom notifications", function () {
  var itemHtml = PractoNotificationUI.renderNotificationItem({
    id: "xss",
    titleAr: '<script>alert(1)</script>',
    bodyAr: '<img src=x onerror="alert(2)">',
    unread: true
  }, { lang: "ar" });
  assert.strictEqual(itemHtml.indexOf("<script>"), -1);
  assert.ok(itemHtml.indexOf("&lt;script&gt;") !== -1);
  assert.ok(itemHtml.indexOf("&lt;img") !== -1);
});

runTest("PRACTO-NTF-08: Responsive CSS rules exist in app/styles.css (.practo-notif-*, >=48px, <=640px)", function () {
  var idx = stylesCss.indexOf(".practo-notif-touch-target");
  assert.ok(idx !== -1);
  var block = stylesCss.slice(idx, idx + 280);
  assert.ok(block.indexOf("min-height: 48px;") !== -1);
  assert.ok(block.indexOf("min-width: 48px;") !== -1);
  assert.ok(block.indexOf("touch-action: manipulation;") !== -1);
  assert.ok(stylesCss.indexOf(".practo-notif-container") !== -1);
  assert.ok(stylesCss.indexOf(".practo-notif-bell-btn") !== -1);
});

runTest("PRACTO-NTF-09: Non-blocking script registration with defer in app/index.html", function () {
  assert.ok(indexHtml.indexOf('defer src="./modules/patient/practo-notification-center-ui.js') !== -1);
});

runTest("PRACTO-NTF-10: Automated Accessibility & Security audit scores 100% in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = PractoNotificationUI.renderPractoNotificationShowcase({ lang: lang });
    var audit = PractoNotificationUI.auditPractoNotifUI(html);
    assert.strictEqual(audit.isCompliant, true);
    assert.strictEqual(audit.score, 100);
    assert.strictEqual(audit.failures.length, 0);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Notification Center UI Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL PRACTO NOTIFICATION CENTER UI TESTS PASSED (100%).\n");
}
