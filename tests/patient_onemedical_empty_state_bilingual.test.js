/**
 * Health Vibe AI - One Medical™ Welcome Empty States UX
 * Test Suite #171: Bilingual Localization & RTL/LTR Alignment Tests
 *
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var OneMedicalEmptyUI = require("../app/modules/patient/onemedical-empty-state-ui.js");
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
console.log("  TEST SUITE #171: ONE MEDICAL™ EMPTY STATES UX — BILINGUAL & RTL/LTR");
console.log("===============================================================================\n");

var stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");

runTest("OM-EMP-BIL-01: 100% AR & EN translation key parity under onemedicalEmpty.* in app/i18n.js", function () {
  var ar = i18n.translations.ar.onemedicalEmpty;
  var en = i18n.translations.en.onemedicalEmpty;
  assert.ok(ar && en);
  assert.deepStrictEqual(Object.keys(ar).sort(), Object.keys(en).sort());
  Object.keys(ar).forEach(function (k) {
    assert.ok(ar[k].trim().length > 0 && en[k].trim().length > 0, "Empty key: " + k);
  });
});

runTest("OM-EMP-BIL-02: Arabic layout enforces dir='rtl', lang='ar', .onemedical-empty-rtl, Cairo font", function () {
  var html = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "ar" });
  assert.ok(html.indexOf('dir="rtl"') !== -1);
  assert.ok(html.indexOf('lang="ar"') !== -1);
  assert.ok(html.indexOf("onemedical-empty-rtl") !== -1);
  assert.ok(stylesCss.indexOf('"Cairo"') !== -1);
});

runTest("OM-EMP-BIL-03: English layout enforces dir='ltr', lang='en', .onemedical-empty-ltr, Inter font", function () {
  var html = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "en" });
  assert.ok(html.indexOf('dir="ltr"') !== -1);
  assert.ok(html.indexOf('lang="en"') !== -1);
  assert.ok(html.indexOf("onemedical-empty-ltr") !== -1);
  assert.ok(stylesCss.indexOf('"Inter"') !== -1);
});

runTest("OM-EMP-BIL-04: getTranslations returns synced dictionaries from app/i18n.js", function () {
  assert.strictEqual(OneMedicalEmptyUI.getTranslations("ar").skipBtn, "لاحقاً");
  assert.strictEqual(OneMedicalEmptyUI.getTranslations("en").skipBtn, "Maybe later");
});

runTest("OM-EMP-BIL-05: BiDi isolation protects time badges in RTL", function () {
  var arHtml = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: "ar" });
  assert.ok(arHtml.indexOf('<bdi class="onemedical-empty-bidi">') !== -1);
  assert.ok(stylesCss.indexOf(".onemedical-empty-bidi") !== -1);
});

runTest("OM-EMP-BIL-06: All 4 screens and 3 onboarding steps have complete AR & EN text", function () {
  OneMedicalEmptyUI.EMPTY_STATE_SCREENS.forEach(function (s) {
    assert.ok(s.badgeAr && s.badgeEn && s.titleAr && s.titleEn && s.bodyAr && s.bodyEn && s.ctaAr && s.ctaEn);
  });
  OneMedicalEmptyUI.FIRST_VISIT_STEPS.forEach(function (st) {
    assert.ok(st.titleAr && st.titleEn);
  });
});

runTest("OM-EMP-BIL-07: Zero raw placeholders, undefined, NaN, or [object Object] in AR & EN", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = OneMedicalEmptyUI.renderOneMedicalEmptyShowcase({ lang: lang });
    assert.strictEqual(html.indexOf("undefined"), -1);
    assert.strictEqual(html.indexOf("NaN"), -1);
    assert.strictEqual(html.indexOf("[object Object]"), -1);
    assert.strictEqual(html.indexOf("{{"), -1);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  One Medical Empty States Bilingual Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL ONE MEDICAL EMPTY STATES BILINGUAL TESTS PASSED (100%).\n");
}
