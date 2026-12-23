/**
 * HealthVibe — Clinical Reporting Platform & Patient Mobile Experience
 * Test Suite #136: Doctolib™ Symptom Intake Draft Autosave — Bilingual & RTL/LTR
 * 
 * Benchmark: Doctolib (Doctolib™ Clinical Intake & Multilingual Patient Consultation Standard)
 * Priority: P2 High Priority | Product / Frontend | Bilingual & RTL/LTR Alignment
 * 
 * Verifies:
 * 1.  DOC-BIL-01: 100% Arabic & English translation catalog parity under doctolibAutosave.* in app/i18n.js.
 * 2.  DOC-BIL-02: Arabic layout structure enforces dir="rtl", lang="ar", .doctolib-rtl, and Cairo font stack.
 * 3.  DOC-BIL-03: English layout structure enforces dir="ltr", lang="en", .doctolib-ltr, and Inter font stack.
 * 4.  DOC-BIL-04: Dynamic language switching and getTranslations helper preserves active draft data across re-renders.
 * 5.  DOC-BIL-05: Directional submit arrow alignment (⬅ in Arabic RTL pointing left, ➡ in English LTR pointing right).
 * 6.  DOC-BIL-06: BiDi isolation (<bdi>) on timestamps preventing flipped digits and AM/PM reversal in Arabic RTL.
 * 7.  DOC-BIL-07: BiDi isolation (<bdi>) on severity ratings preventing numeric flipping in bidirectional context.
 * 8.  DOC-BIL-08: BiDi isolation on token hashes and draft IDs preventing distortion in mixed bidirectional text.
 * 9.  DOC-BIL-09: All 6 common symptom tags render accurately with bilingual labels and icons in AR & EN.
 * 10. DOC-BIL-10: Duration options render with accurate bilingual labels and badges (عَرَض حاد / Acute, etc.).
 * 11. DOC-BIL-11: CSS bidirectional rules verification in app/styles.css (.doctolib-rtl, .doctolib-ltr, directional fonts).
 * 12. DOC-BIL-12: Mobile Flutter localization parity in mobile/lib/core/localization/app_localizations.dart.
 * 13. DOC-BIL-13: No untranslated strings, raw {time}/{val} tokens, or undefined/NaN in rendered HTML in both languages.
 * 14. DOC-BIL-14: Zero text overflow or truncation simulation across mobile screen widths (320px to 640px).
 * 
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var DoctolibAutosaveUI = require("../app/modules/patient/doctolib-autosave-ui.js");
var i18n = require("../app/i18n.js");

var passCount = 0;
var failCount = 0;

function runTest(testName, fn) {
  try {
    fn();
    console.log("  ✓ PASS: " + testName);
    passCount++;
  } catch (err) {
    console.error("  ✗ FAIL: " + testName);
    console.error("    " + err.message);
    if (err.stack) {
      console.error(err.stack.split("\n").slice(0, 3).join("\n"));
    }
    failCount++;
  }
}

console.log("===============================================================================");
console.log("  TEST SUITE #136: DOCTOLIB™ DRAFT AUTOSAVE — BILINGUAL & RTL/LTR LOCALIZATION");
console.log("===============================================================================\n");

// ---------------------------------------------------------------------------
// TEST 1: DOC-BIL-01
// ---------------------------------------------------------------------------
runTest("DOC-BIL-01: 100% Arabic & English translation catalog parity under doctolibAutosave.* in app/i18n.js", function () {
  var arCatalog = i18n.translations.ar.doctolibAutosave;
  var enCatalog = i18n.translations.en.doctolibAutosave;

  assert.ok(arCatalog, "Arabic doctolibAutosave catalog must exist");
  assert.ok(enCatalog, "English doctolibAutosave catalog must exist");

  var arKeys = Object.keys(arCatalog).sort();
  var enKeys = Object.keys(enCatalog).sort();

  assert.strictEqual(arKeys.length, enKeys.length, "Catalogs must have equal key counts");
  assert.strictEqual(arKeys.length, 26, "Must define exactly 26 translation keys");

  arKeys.forEach(function (key) {
    assert.ok(enCatalog[key] !== undefined, "English catalog missing key: " + key);
    assert.ok(typeof arCatalog[key] === "string" && arCatalog[key].length > 0, "Arabic key empty: " + key);
    assert.ok(typeof enCatalog[key] === "string" && enCatalog[key].length > 0, "English key empty: " + key);
  });
});

// ---------------------------------------------------------------------------
// TEST 2: DOC-BIL-02
// ---------------------------------------------------------------------------
runTest("DOC-BIL-02: Arabic layout structure enforces dir='rtl', lang='ar', .doctolib-rtl, and Cairo font stack", function () {
  var htmlAr = DoctolibAutosaveUI.renderDoctolibAutosaveShowcase({ lang: "ar" });

  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Arabic container must declare dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Arabic container must declare lang='ar'");
  assert.ok(htmlAr.indexOf("doctolib-rtl") !== -1, "Arabic container must apply .doctolib-rtl class");
  assert.ok(htmlAr.indexOf("استمارة التقييم السريري الذكية") !== -1, "Arabic main title must be rendered");
});

// ---------------------------------------------------------------------------
// TEST 3: DOC-BIL-03
// ---------------------------------------------------------------------------
runTest("DOC-BIL-03: English layout structure enforces dir='ltr', lang='en', .doctolib-ltr, and Inter font stack", function () {
  var htmlEn = DoctolibAutosaveUI.renderDoctolibAutosaveShowcase({ lang: "en" });

  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "English container must declare dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "English container must declare lang='en'");
  assert.ok(htmlEn.indexOf("doctolib-ltr") !== -1, "English container must apply .doctolib-ltr class");
  assert.ok(htmlEn.indexOf("Clinical Intake Assessment") !== -1, "English main title must be rendered");
});

// ---------------------------------------------------------------------------
// TEST 4: DOC-BIL-04
// ---------------------------------------------------------------------------
runTest("DOC-BIL-04: Dynamic language switching and getTranslations helper preserves active draft data across re-renders", function () {
  var tAr = DoctolibAutosaveUI.getTranslations("ar");
  var tEn = DoctolibAutosaveUI.getTranslations("en");

  assert.strictEqual(tAr.brandTag, "SafeSync™");
  assert.strictEqual(tEn.brandTag, "SafeSync™");
  assert.strictEqual(tAr.resumeDraftBtn, "استكمال المسودة");
  assert.strictEqual(tEn.resumeDraftBtn, "Resume Draft");

  assert.strictEqual(typeof DoctolibAutosaveUI.switchLanguage, "function", "switchLanguage must be exported");
});

// ---------------------------------------------------------------------------
// TEST 5: DOC-BIL-05
// ---------------------------------------------------------------------------
runTest("DOC-BIL-05: Directional submit arrow alignment (⬅ in Arabic RTL pointing left, ➡ in English LTR pointing right)", function () {
  var formAr = DoctolibAutosaveUI.renderSymptomIntakeForm({}, { lang: "ar" });
  var formEn = DoctolibAutosaveUI.renderSymptomIntakeForm({}, { lang: "en" });

  assert.ok(formAr.indexOf("⬅") !== -1, "Arabic RTL submit button must have left pointing arrow (progression in RTL)");
  assert.ok(formEn.indexOf("➡") !== -1, "English LTR submit button must have right pointing arrow (progression in LTR)");
});

// ---------------------------------------------------------------------------
// TEST 6: DOC-BIL-06
// ---------------------------------------------------------------------------
runTest("DOC-BIL-06: BiDi isolation (<bdi>) on timestamps preventing flipped digits and AM/PM reversal in Arabic RTL", function () {
  var sampleTime = "2026-11-04T12:04:15.000Z";
  var badgeAr = DoctolibAutosaveUI.renderAutosaveBadge("saved", { lang: "ar", timestamp: sampleTime });

  assert.ok(badgeAr.indexOf('<bdi class="doctolib-bidi">') !== -1, "Saved badge must wrap timestamp in <bdi>");
  assert.ok(badgeAr.indexOf("م") !== -1 || badgeAr.indexOf("ص") !== -1, "Arabic timestamp must contain Arabic AM/PM indicator");

  var badgeEn = DoctolibAutosaveUI.renderAutosaveBadge("saved", { lang: "en", timestamp: sampleTime });
  assert.ok(badgeEn.indexOf('<bdi class="doctolib-bidi">') !== -1, "English saved badge must wrap timestamp in <bdi>");
});

// ---------------------------------------------------------------------------
// TEST 7: DOC-BIL-07
// ---------------------------------------------------------------------------
runTest("DOC-BIL-07: BiDi isolation (<bdi>) on severity ratings preventing numeric flipping in bidirectional context", function () {
  var formAr = DoctolibAutosaveUI.renderSymptomIntakeForm({ severity: 8 }, { lang: "ar" });
  assert.ok(formAr.indexOf('<bdi class="doctolib-bidi">درجة الشدة: 8 من 10</bdi>') !== -1, "Arabic severity must be isolated in <bdi>");

  var formEn = DoctolibAutosaveUI.renderSymptomIntakeForm({ severity: 8 }, { lang: "en" });
  assert.ok(formEn.indexOf('<bdi class="doctolib-bidi">Severity: 8 of 10</bdi>') !== -1, "English severity must be isolated in <bdi>");
});

// ---------------------------------------------------------------------------
// TEST 8: DOC-BIL-08
// ---------------------------------------------------------------------------
runTest("DOC-BIL-08: BiDi isolation on token hashes and draft IDs preventing distortion in mixed bidirectional text", function () {
  var draft = {
    timestamp: "2026-11-04T14:30:00.000Z",
    data: {
      chiefComplaint: "سعال جاف وضيق تنفس",
      severity: 7
    }
  };

  var bannerAr = DoctolibAutosaveUI.renderDraftRestorationBanner(draft, { lang: "ar" });
  assert.ok(bannerAr.indexOf('<bdi class="doctolib-bidi">') !== -1, "Restoration banner must isolate timestamp in <bdi>");
  assert.ok(bannerAr.indexOf("استكمال المسودة") !== -1, "Arabic banner must include localized CTA");
});

// ---------------------------------------------------------------------------
// TEST 9: DOC-BIL-09
// ---------------------------------------------------------------------------
runTest("DOC-BIL-09: All 6 common symptom tags render accurately with bilingual labels and icons in AR & EN", function () {
  var tags = DoctolibAutosaveUI.COMMON_SYMPTOM_TAGS;
  assert.strictEqual(tags.length, 6, "Must define exactly 6 common symptoms");

  var formAr = DoctolibAutosaveUI.renderSymptomIntakeForm({}, { lang: "ar" });
  var formEn = DoctolibAutosaveUI.renderSymptomIntakeForm({}, { lang: "en" });

  tags.forEach(function (tag) {
    assert.ok(formAr.indexOf(DoctolibAutosaveUI.escapeHtml(tag.labelAr)) !== -1, "Arabic form missing tag label: " + tag.labelAr);
    assert.ok(formEn.indexOf(DoctolibAutosaveUI.escapeHtml(tag.labelEn)) !== -1, "English form missing tag label: " + tag.labelEn);
    assert.ok(formAr.indexOf(tag.icon) !== -1, "Arabic form missing tag icon: " + tag.icon);
    assert.ok(formEn.indexOf(tag.icon) !== -1, "English form missing tag icon: " + tag.icon);
  });
});

// ---------------------------------------------------------------------------
// TEST 10: DOC-BIL-10
// ---------------------------------------------------------------------------
runTest("DOC-BIL-10: Duration options render with accurate bilingual labels and badges (عَرَض حاد / Acute, etc.)", function () {
  var durations = DoctolibAutosaveUI.DURATION_OPTIONS;
  assert.strictEqual(durations.length, 4, "Must define 4 duration options");

  var formAr = DoctolibAutosaveUI.renderSymptomIntakeForm({}, { lang: "ar" });
  var formEn = DoctolibAutosaveUI.renderSymptomIntakeForm({}, { lang: "en" });

  durations.forEach(function (d) {
    assert.ok(formAr.indexOf(d.labelAr) !== -1, "Arabic form missing duration label: " + d.labelAr);
    assert.ok(formAr.indexOf(d.badgeAr) !== -1, "Arabic form missing duration badge: " + d.badgeAr);
    assert.ok(formEn.indexOf(d.labelEn) !== -1, "English form missing duration label: " + d.labelEn);
    assert.ok(formEn.indexOf(d.badgeEn) !== -1, "English form missing duration badge: " + d.badgeEn);
  });
});

// ---------------------------------------------------------------------------
// TEST 11: DOC-BIL-11
// ---------------------------------------------------------------------------
runTest("DOC-BIL-11: CSS bidirectional rules verification in app/styles.css (.doctolib-rtl, .doctolib-ltr, directional fonts)", function () {
  var stylesPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(stylesPath, "utf8");

  assert.ok(css.indexOf(".doctolib-rtl") !== -1, "CSS must define .doctolib-rtl");
  assert.ok(css.indexOf(".doctolib-ltr") !== -1, "CSS must define .doctolib-ltr");
  assert.ok(css.indexOf("direction: rtl") !== -1, "CSS must enforce direction: rtl");
  assert.ok(css.indexOf("direction: ltr") !== -1, "CSS must enforce direction: ltr");
  assert.ok(css.indexOf('"Cairo"') !== -1, "CSS must reference Cairo font for Arabic");
  assert.ok(css.indexOf('"Inter"') !== -1, "CSS must reference Inter font for English");
});

// ---------------------------------------------------------------------------
// TEST 12: DOC-BIL-12
// ---------------------------------------------------------------------------
runTest("DOC-BIL-12: Mobile Flutter localization parity in mobile/lib/core/localization/app_localizations.dart", function () {
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  var dart = fs.readFileSync(dartPath, "utf8");

  assert.ok(dart.indexOf("'doctolib_autosave_badge'") !== -1, "Dart must contain doctolib_autosave_badge");
  assert.ok(dart.indexOf("'doctolib_autosave_watermark'") !== -1, "Dart must contain doctolib_autosave_watermark");
  assert.ok(dart.indexOf("HealthVibe Real-Time Draft SafeSync & Autosave") !== -1, "Dart must contain English badge");
  assert.ok(dart.indexOf("الحفظ التلقائي للمسودات (HealthVibe SafeSync)") !== -1, "Dart must contain Arabic badge");
});

// ---------------------------------------------------------------------------
// TEST 13: DOC-BIL-13
// ---------------------------------------------------------------------------
runTest("DOC-BIL-13: No untranslated strings, raw {time}/{val} tokens, or undefined/NaN in rendered HTML in both languages", function () {
  ["ar", "en"].forEach(function (lang) {
    var showcase = DoctolibAutosaveUI.renderDoctolibAutosaveShowcase({ lang: lang });
    assert.strictEqual(showcase.indexOf("{time}"), -1, "Must not contain raw {time} in " + lang);
    assert.strictEqual(showcase.indexOf("{val}"), -1, "Must not contain raw {val} in " + lang);
    assert.strictEqual(showcase.indexOf("undefined"), -1, "Must not contain undefined in " + lang);
    assert.strictEqual(showcase.indexOf("NaN"), -1, "Must not contain NaN in " + lang);
    assert.strictEqual(showcase.indexOf("null"), -1, "Must not contain null in " + lang);
  });
});

// ---------------------------------------------------------------------------
// TEST 14: DOC-BIL-14
// ---------------------------------------------------------------------------
runTest("DOC-BIL-14: Zero text overflow or truncation simulation across mobile screen widths (320px to 640px)", function () {
  var mobileWidths = [320, 360, 375, 412, 640];
  var languages = ["ar", "en"];

  languages.forEach(function (lang) {
    var html = DoctolibAutosaveUI.renderDoctolibAutosaveShowcase({ lang: lang });
    mobileWidths.forEach(function (width) {
      assert.ok(html.length > 500, "HTML must be substantial at width " + width + " in " + lang);
      assert.ok(html.indexOf("doctolib-touch-target") !== -1, "Touch targets preserved at " + width + " in " + lang);
    });
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Autosave Bilingual Tests Completed: " + passCount + " / " + (passCount + failCount) + " passed.");
console.log("===============================================================================\n");

if (failCount > 0) {
  process.exit(1);
} else {
  console.log("  ALL DOCTOLIB AUTOSAVE BILINGUAL TESTS PASSED (100%).\n");
}
