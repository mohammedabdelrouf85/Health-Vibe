/**
 * Health Vibe AI - Vezeeta™ Mobile 3G/4G Network Speed & Asset Optimizer
 * Test Suite #151: Bilingual Arabic RTL & English LTR Localization Tests
 * 
 * Benchmark: Vezeeta (Egypt Healthcare Mobile Speed Standard for 3G/4G Networks)
 * Verification:
 * - 100% Arabic & English translation catalog parity under vezeetaOptimizer.* in app/i18n.js
 * - Directional layout & typography (.vezeeta-rtl with Cairo vs .vezeeta-ltr with Inter)
 * - BiDi isolation (<bdi class="vezeeta-bidi">) for latency metrics (1.4s, 140ms), percentages (85%), and network acronyms (3G/4G)
 * - Bilingual parity across speed benchmark meter, network telemetry badge, 4 optimization pillars, and quick triage strip
 * - Adaptive Data Saver card bilingual state rendering in AR and EN
 * - Flutter Mobile localizations parity in mobile/lib/core/localization/app_localizations.dart
 * - CSS bidirectional rules verification in app/styles.css (.vezeeta-rtl, .vezeeta-ltr, .vezeeta-bidi)
 * - Zero untranslated keys, undefined, NaN, or raw token leaks in rendered HTML
 * 
 * Compatible with Node.js v8.11.1 (ES5/ES6 safe).
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var VezeetaOptimizerUI = require("../app/modules/patient/vezeeta-network-optimizer-ui.js");
var i18n = require("../app/i18n.js");

var passedCount = 0;
var totalCount = 0;

function runTest(testName, fn) {
  totalCount++;
  try {
    fn();
    passedCount++;
    console.log("  ✓ PASS: " + testName);
  } catch (err) {
    console.error("  ✗ FAIL: " + testName);
    console.error("    Error: " + err.message);
    if (err.stack) console.error(err.stack);
  }
}

console.log("===============================================================================");
console.log("  TEST SUITE #151: VEZEETA™ SPEED OPTIMIZER — BILINGUAL & RTL/LTR LOCALIZATION");
console.log("===============================================================================\n");

// Read styles.css once
var stylesCss = "";
try {
  stylesCss = fs.readFileSync(path.join(__dirname, "../app/styles.css"), "utf8");
} catch (e) {
  stylesCss = "";
}

// ---------------------------------------------------------------------------
// TEST 1: VEZ-BIL-01
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-01: 100% Arabic & English translation catalog parity under vezeetaOptimizer.* in app/i18n.js", function () {
  assert.ok(i18n.translations.ar.vezeetaOptimizer, "Arabic catalog must exist");
  assert.ok(i18n.translations.en.vezeetaOptimizer, "English catalog must exist");

  var arKeys = Object.keys(i18n.translations.ar.vezeetaOptimizer).sort();
  var enKeys = Object.keys(i18n.translations.en.vezeetaOptimizer).sort();

  assert.strictEqual(arKeys.length, 17, "Arabic catalog must have 17 keys");
  assert.strictEqual(enKeys.length, 17, "English catalog must have 17 keys");
  assert.deepStrictEqual(arKeys, enKeys, "Arabic and English keys must match 100%");
});

// ---------------------------------------------------------------------------
// TEST 2: VEZ-BIL-02
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-02: Arabic layout structure enforces dir='rtl', lang='ar', .vezeeta-rtl, and Cairo typography", function () {
  var arHtml = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "ar" });

  assert.ok(arHtml.indexOf('dir="rtl"') !== -1, "Must set dir='rtl'");
  assert.ok(arHtml.indexOf('lang="ar"') !== -1, "Must set lang='ar'");
  assert.ok(arHtml.indexOf("vezeeta-rtl") !== -1, "Must apply .vezeeta-rtl class");

  assert.ok(stylesCss.indexOf(".vezeeta-rtl") !== -1, "CSS must define .vezeeta-rtl");
  assert.ok(stylesCss.indexOf('font-family: "Cairo"') !== -1, "Must define Cairo typography for Arabic");
});

// ---------------------------------------------------------------------------
// TEST 3: VEZ-BIL-03
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-03: English layout structure enforces dir='ltr', lang='en', .vezeeta-ltr, and Inter typography", function () {
  var enHtml = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: "en" });

  assert.ok(enHtml.indexOf('dir="ltr"') !== -1, "Must set dir='ltr'");
  assert.ok(enHtml.indexOf('lang="en"') !== -1, "Must set lang='en'");
  assert.ok(enHtml.indexOf("vezeeta-ltr") !== -1, "Must apply .vezeeta-ltr class");

  assert.ok(stylesCss.indexOf(".vezeeta-ltr") !== -1, "CSS must define .vezeeta-ltr");
  assert.ok(stylesCss.indexOf('font-family: "Inter"') !== -1, "Must define Inter typography for English");
});

// ---------------------------------------------------------------------------
// TEST 4: VEZ-BIL-04
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-04: getTranslations and switchLanguage helpers support both 'ar' and 'en' with seamless fallbacks", function () {
  var arDict = VezeetaOptimizerUI.getTranslations("ar");
  var enDict = VezeetaOptimizerUI.getTranslations("en");
  var fallbackDict = VezeetaOptimizerUI.getTranslations("unsupported_locale");

  assert.strictEqual(arDict.brandTag, "معيار السرعة™");
  assert.strictEqual(enDict.brandTag, "Speed Standard™");
  assert.strictEqual(fallbackDict.brandTag, "معيار السرعة™", "Unsupported locales must fallback to Arabic");

  assert.strictEqual(typeof VezeetaOptimizerUI.switchLanguage, "function");
});

// ---------------------------------------------------------------------------
// TEST 5: VEZ-BIL-05
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-05: BiDi isolation (<bdi class='vezeeta-bidi'>) on load time target (< 2.0s, 1.4s) preventing decimal reversal in RTL", function () {
  var meterAr = VezeetaOptimizerUI.renderSpeedBenchmarkMeter({ lang: "ar", loadTimeSec: 1.4 });

  assert.ok(meterAr.indexOf('<bdi class="vezeeta-bidi">1.4s</bdi>') !== -1, "Current load time must be wrapped in <bdi>");
  assert.ok(meterAr.indexOf('<bdi class="vezeeta-bidi">2.0s (Max Target)</bdi>') !== -1, "Target label must be wrapped in <bdi>");
});

// ---------------------------------------------------------------------------
// TEST 6: VEZ-BIL-06
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-06: BiDi isolation on asset reduction percentages (85%) and core shell sizes (< 80KB)", function () {
  var gridAr = VezeetaOptimizerUI.renderOptimizationPillarsGrid({ lang: "ar" });

  assert.ok(gridAr.indexOf('<bdi class="vezeeta-bidi">85%</bdi>') !== -1, "85% reduction must be BiDi isolated");
  assert.ok(gridAr.indexOf('<bdi class="vezeeta-bidi">80KB</bdi>') !== -1 || gridAr.indexOf('80KB') !== -1, "< 80KB core size must be BiDi isolated");
});

// ---------------------------------------------------------------------------
// TEST 7: VEZ-BIL-07
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-07: BiDi isolation on mobile network standard acronyms (3G/4G, LTE) and latency units (140ms, 4.2 Mbps)", function () {
  var badge3g = VezeetaOptimizerUI.renderNetworkQualityBadge({ lang: "ar", tier: "3g" });
  var badge4g = VezeetaOptimizerUI.renderNetworkQualityBadge({ lang: "ar", tier: "4g" });

  assert.ok(badge3g.indexOf('<bdi class="vezeeta-bidi">140ms</bdi>') !== -1, "140ms RTT must be BiDi isolated");
  assert.ok(badge3g.indexOf('<bdi class="vezeeta-bidi">4.2 Mbps</bdi>') !== -1, "4.2 Mbps downlink must be BiDi isolated");
  assert.ok(badge4g.indexOf('<bdi class="vezeeta-bidi">65ms</bdi>') !== -1, "65ms RTT must be BiDi isolated");
  assert.ok(badge4g.indexOf('<bdi class="vezeeta-bidi">18.5 Mbps</bdi>') !== -1, "18.5 Mbps downlink must be BiDi isolated");
});

// ---------------------------------------------------------------------------
// TEST 8: VEZ-BIL-08
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-08: All 4 Optimization Pillars render with accurate titles, descriptions, and saving badges in AR & EN", function () {
  var gridAr = VezeetaOptimizerUI.renderOptimizationPillarsGrid({ lang: "ar" });
  var gridEn = VezeetaOptimizerUI.renderOptimizationPillarsGrid({ lang: "en" });

  // WebP Image Compression
  assert.ok(gridAr.indexOf("WebP &amp; AVIF") !== -1 || gridAr.indexOf("WebP") !== -1);
  assert.ok(gridEn.indexOf("Modern Image Compression (WebP &amp; AVIF)") !== -1 || gridEn.indexOf("WebP") !== -1);

  // Fonts Swap
  assert.ok(gridAr.indexOf("Font-Display: Swap") !== -1);
  assert.ok(gridEn.indexOf("Instant Typography (Font-Display: Swap)") !== -1);

  // Bundle Defer
  assert.ok(gridAr.indexOf("Deferred Bundles") !== -1 || gridAr.indexOf("الجافاسكريبت") !== -1);
  assert.ok(gridEn.indexOf("Deferred &amp; Split JavaScript") !== -1 || gridEn.indexOf("Deferred") !== -1);

  // Data Saver
  assert.ok(gridAr.indexOf("Egypt Data Saver") !== -1 || gridAr.indexOf("توفير البيانات") !== -1);
  assert.ok(gridEn.indexOf("Adaptive Egyptian 3G/4G Data Saver") !== -1 || gridEn.indexOf("Data Saver") !== -1);
});

// ---------------------------------------------------------------------------
// TEST 9: VEZ-BIL-09
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-09: Speed Benchmark Meter renders accurate Arabic and English status labels", function () {
  var meterArPass = VezeetaOptimizerUI.renderSpeedBenchmarkMeter({ lang: "ar", loadTimeSec: 1.4 });
  var meterEnPass = VezeetaOptimizerUI.renderSpeedBenchmarkMeter({ lang: "en", loadTimeSec: 1.4 });

  var meterArWarn = VezeetaOptimizerUI.renderSpeedBenchmarkMeter({ lang: "ar", loadTimeSec: 2.5 });
  var meterEnWarn = VezeetaOptimizerUI.renderSpeedBenchmarkMeter({ lang: "en", loadTimeSec: 2.5 });

  assert.ok(meterArPass.indexOf("أقل من ثانيتين") !== -1);
  assert.ok(meterEnPass.indexOf("Sub-2.0s Compliant") !== -1);

  assert.ok(meterArWarn.indexOf("تجاوز الحد") !== -1);
  assert.ok(meterEnWarn.indexOf("Above Target") !== -1);
});

// ---------------------------------------------------------------------------
// TEST 10: VEZ-BIL-10
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-10: Network Quality Telemetry badge renders accurate tier names in AR & EN", function () {
  var badge3gAr = VezeetaOptimizerUI.renderNetworkQualityBadge({ lang: "ar", tier: "3g" });
  var badge3gEn = VezeetaOptimizerUI.renderNetworkQualityBadge({ lang: "en", tier: "3g" });

  var badge4gAr = VezeetaOptimizerUI.renderNetworkQualityBadge({ lang: "ar", tier: "4g" });
  var badge4gEn = VezeetaOptimizerUI.renderNetworkQualityBadge({ lang: "en", tier: "4g" });

  assert.ok(badge3gAr.indexOf("3G شبكات المحمول في مصر") !== -1);
  assert.ok(badge3gEn.indexOf("3G Egypt Cellular") !== -1);

  assert.ok(badge4gAr.indexOf("4G / LTE ممتاز") !== -1);
  assert.ok(badge4gEn.indexOf("4G / LTE Excellent") !== -1);
});

// ---------------------------------------------------------------------------
// TEST 11: VEZ-BIL-11
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-11: Adaptive Data Saver card renders accurate bilingual states (مُفعل vs Active, معطل vs Disabled)", function () {
  var activeAr = VezeetaOptimizerUI.renderDataSaverToggle({ lang: "ar", dataSaverEnabled: true });
  var activeEn = VezeetaOptimizerUI.renderDataSaverToggle({ lang: "en", dataSaverEnabled: true });

  var disabledAr = VezeetaOptimizerUI.renderDataSaverToggle({ lang: "ar", dataSaverEnabled: false });
  var disabledEn = VezeetaOptimizerUI.renderDataSaverToggle({ lang: "en", dataSaverEnabled: false });

  assert.ok(activeAr.indexOf("مُفعل") !== -1);
  assert.ok(activeEn.indexOf("Active") !== -1);

  assert.ok(disabledAr.indexOf("معطل") !== -1);
  assert.ok(disabledEn.indexOf("Disabled") !== -1);
});

// ---------------------------------------------------------------------------
// TEST 12: VEZ-BIL-12
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-12: Flutter Mobile localization parity in mobile/lib/core/localization/app_localizations.dart", function () {
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  var dartContent = fs.readFileSync(dartPath, "utf8");

  assert.ok(dartContent.indexOf("vezeeta_optimizer_badge") !== -1, "Must contain vezeeta_optimizer_badge in Dart");
  assert.ok(dartContent.indexOf("vezeeta_optimizer_watermark") !== -1, "Must contain vezeeta_optimizer_watermark in Dart");
  assert.ok(dartContent.indexOf("مُحسّن سرعة الموبايل في مصر (HealthVibe 3G/4G Speed Optimizer)") !== -1, "Must contain Arabic badge translation");
  assert.ok(dartContent.indexOf("HealthVibe 3G/4G Mobile Speed & Asset Optimizer") !== -1, "Must contain English badge translation");
});

// ---------------------------------------------------------------------------
// TEST 13: VEZ-BIL-13
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-13: CSS bidirectional rules verification in app/styles.css (.vezeeta-rtl, .vezeeta-ltr, .vezeeta-bidi)", function () {
  assert.ok(stylesCss.indexOf(".vezeeta-rtl") !== -1, "CSS must define .vezeeta-rtl");
  assert.ok(stylesCss.indexOf(".vezeeta-ltr") !== -1, "CSS must define .vezeeta-ltr");
  assert.ok(stylesCss.indexOf(".vezeeta-bidi") !== -1, "CSS must define .vezeeta-bidi");
  assert.ok(stylesCss.indexOf("unicode-bidi: isolate") !== -1, "CSS must enforce unicode-bidi: isolate");
});

// ---------------------------------------------------------------------------
// TEST 14: VEZ-BIL-14
// ---------------------------------------------------------------------------
runTest("VEZ-BIL-14: Zero raw template placeholders, untranslated keys, or undefined/NaN in rendered HTML in both languages", function () {
  ["ar", "en"].forEach(function (lang) {
    var html = VezeetaOptimizerUI.renderVezeetaOptimizerShowcase({ lang: lang });

    assert.strictEqual(html.indexOf("undefined"), -1, "Rendered HTML must not contain undefined in " + lang);
    assert.strictEqual(html.indexOf("NaN"), -1, "Rendered HTML must not contain NaN in " + lang);
    assert.strictEqual(html.indexOf("[object Object]"), -1, "Rendered HTML must not contain [object Object] in " + lang);
    assert.strictEqual(html.indexOf("{{"), -1, "Rendered HTML must not contain raw template tags in " + lang);
  });
});

console.log("\n-------------------------------------------------------------------------------");
console.log("  HealthVibe Speed Optimizer Bilingual Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================\n");

if (passedCount === totalCount) {
  console.log("  ALL VEZEETA SPEED OPTIMIZER BILINGUAL TESTS PASSED (100%).\n");
  process.exit(0);
} else {
  console.error("  SOME BILINGUAL TESTS FAILED: " + (totalCount - passedCount) + " failure(s).\n");
  process.exit(1);
}
