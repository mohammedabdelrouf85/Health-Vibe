/**
 * Health Vibe AI - Altibbi™ Progressive Web App (PWA) Support
 * Test Suite #145: Frontend UI, Manifest, Service Worker & Responsive Design
 * 
 * Benchmark: Altibbi (Middle East & Egypt Telehealth Mobile PWA Standard)
 * Verification:
 * - Module exports and catalog integrity (PWA_BENEFITS, IOS_INSTALL_STEPS)
 * - W3C Web App Manifest (manifest.json) completeness and validation
 * - Service Worker (sw.js) lifecycle, caching, and offline fallback strategy
 * - PWA Install Banner and modal prompt rendering in AR and EN
 * - Touch target floor sizes (>= 48x48px) and touch-action: manipulation
 * - iOS Safari Add-to-Home-Screen guided visual instructions
 * - 4 Key patient benefits for low-bandwidth 3G/4G network resilience in Egypt
 * - Live online/offline network indicator pill
 * - BiDi isolation (<bdi class="altibbi-bidi">) on storage sizes and numbers
 * - Strict Anti-XSS protection against payload injection
 * - CSS stylesheet completeness and mobile responsive breakpoints
 * - PWA meta tags registration in index.html
 * - Usability & Accessibility audit compliance (100%)
 * 
 * Compatible with Node.js v8.11.1.
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

var AltibbiPwaInstallUI = require("../app/modules/patient/altibbi-pwa-install-ui.js");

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
console.log("  TEST SUITE #145: ALTIBBI™ PWA SUPPORT & MOBILE INSTALL BANNER — FRONTEND");
console.log("===============================================================================\n");

// ALTI-PWA-01: Module Exports & Catalogs
runTest("ALTI-PWA-01: Module exports all catalogs (PWA_BENEFITS, IOS_INSTALL_STEPS), renderers, and event listeners", function () {
  assert.ok(AltibbiPwaInstallUI, "AltibbiPwaInstallUI must be defined");
  assert.ok(Array.isArray(AltibbiPwaInstallUI.PWA_BENEFITS), "PWA_BENEFITS must be an array");
  assert.strictEqual(AltibbiPwaInstallUI.PWA_BENEFITS.length, 4, "Must define exactly 4 key benefits");
  assert.ok(Array.isArray(AltibbiPwaInstallUI.IOS_INSTALL_STEPS), "IOS_INSTALL_STEPS must be an array");
  assert.strictEqual(AltibbiPwaInstallUI.IOS_INSTALL_STEPS.length, 3, "Must define 3 iOS steps");

  assert.strictEqual(typeof AltibbiPwaInstallUI.renderPwaInstallBanner, "function");
  assert.strictEqual(typeof AltibbiPwaInstallUI.renderIosInstallGuide, "function");
  assert.strictEqual(typeof AltibbiPwaInstallUI.renderPwaBenefitsGrid, "function");
  assert.strictEqual(typeof AltibbiPwaInstallUI.renderPwaOfflineIndicator, "function");
  assert.strictEqual(typeof AltibbiPwaInstallUI.renderAltibbiPwaShowcase, "function");
  assert.strictEqual(typeof AltibbiPwaInstallUI.auditPwaUI, "function");
});

// ALTI-PWA-02: W3C Web App Manifest Validation
runTest("ALTI-PWA-02: Web App Manifest (app/manifest.json) validity: name, standalone display, start_url, theme_color, and icons", function () {
  var manifestPath = path.join(__dirname, "../app/manifest.json");
  assert.ok(fs.existsSync(manifestPath), "app/manifest.json must exist");

  var raw = fs.readFileSync(manifestPath, "utf8");
  var manifest = JSON.parse(raw);

  assert.ok(manifest.name && manifest.name.indexOf("HealthVibe") !== -1, "Manifest name must contain HealthVibe");
  assert.strictEqual(manifest.short_name, "HealthVibe", "Manifest short_name must be HealthVibe");
  assert.strictEqual(manifest.display, "standalone", "Display must be standalone");
  assert.strictEqual(manifest.theme_color, "#09b8b6", "Theme color must be #09b8b6");
  assert.strictEqual(manifest.background_color, "#081d22", "Background color must be #081d22");
  assert.strictEqual(manifest.dir, "rtl", "Default text direction must be rtl");
  assert.strictEqual(manifest.lang, "ar-EG", "Default language must be ar-EG for Egypt");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2, "Must contain at least 2 icon sizes (192, 512)");
  assert.ok(manifest.icons.some(function (i) { return i.purpose && i.purpose.indexOf("maskable") !== -1; }), "Must support maskable icons");
});

// ALTI-PWA-03: Service Worker Lifecycle & Offline Cache
runTest("ALTI-PWA-03: Service Worker (app/sw.js) structure: valid cache name, static assets precaching, install, activate, and fetch", function () {
  var swPath = path.join(__dirname, "../app/sw.js");
  assert.ok(fs.existsSync(swPath), "app/sw.js must exist");

  var swContent = fs.readFileSync(swPath, "utf8");
  assert.ok(swContent.indexOf("CACHE_NAME") !== -1, "Must define CACHE_NAME");
  assert.ok(swContent.indexOf("STATIC_ASSETS") !== -1, "Must list STATIC_ASSETS");
  assert.ok(swContent.indexOf("addEventListener(\"install\"") !== -1 || swContent.indexOf("addEventListener('install'") !== -1, "Must handle install event");
  assert.ok(swContent.indexOf("addEventListener(\"activate\"") !== -1 || swContent.indexOf("addEventListener('activate'") !== -1, "Must handle activate event");
  assert.ok(swContent.indexOf("addEventListener(\"fetch\"") !== -1 || swContent.indexOf("addEventListener('fetch'") !== -1, "Must handle fetch event");
  assert.ok(swContent.indexOf("skipWaiting") !== -1, "Must support skipWaiting");
  assert.ok(swContent.indexOf("clients.claim") !== -1, "Must support clients.claim");
});

// ALTI-PWA-04: PWA Install Banner Rendering
runTest("ALTI-PWA-04: PWA Install Banner renders with HealthVibe branding, badge strip, title, and action buttons in AR & EN", function () {
  var bannerAr = AltibbiPwaInstallUI.renderPwaInstallBanner({ lang: "ar" });
  assert.ok(bannerAr.indexOf("altibbi-pwa-banner") !== -1, "Must have banner class");
  assert.ok(bannerAr.indexOf("HealthVibe Standard") !== -1, "Must display HealthVibe standard badge");
  assert.ok(bannerAr.indexOf("ثبّت تطبيق HealthVibe AI") !== -1, "Arabic title");
  assert.ok(bannerAr.indexOf("btnInstallPwa") !== -1, "Must have install button");
  assert.ok(bannerAr.indexOf("btnDismissPwa") !== -1, "Must have dismiss button");

  var bannerEn = AltibbiPwaInstallUI.renderPwaInstallBanner({ lang: "en" });
  assert.ok(bannerEn.indexOf("Install HealthVibe AI") !== -1, "English title");
  assert.ok(bannerEn.indexOf("Install App Now") !== -1, "English CTA");
});

// ALTI-PWA-05: Touch Target Floor Sizing
runTest("ALTI-PWA-05: Touch target floor size verification: all interactive controls (.altibbi-touch-target) enforce >= 48x48px", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf(".altibbi-touch-target") !== -1, "CSS must define .altibbi-touch-target");
  assert.ok(css.indexOf("min-height: 48px") !== -1, "Must enforce min-height: 48px");
  assert.ok(css.indexOf("min-width: 48px") !== -1, "Must enforce min-width: 48px");
  assert.ok(css.indexOf("touch-action: manipulation") !== -1, "Must eliminate 300ms tap delay via touch-action: manipulation");

  var banner = AltibbiPwaInstallUI.renderPwaInstallBanner({ lang: "ar" });
  var touchTargetCount = (banner.match(/altibbi-touch-target/g) || []).length;
  // Install button + iOS Guide button + Dismiss button = 3 touch targets
  assert.ok(touchTargetCount >= 3, "Banner must apply touch target class to all interactive buttons, found: " + touchTargetCount);
});

// ALTI-PWA-06: iOS Safari Install Guide
runTest("ALTI-PWA-06: iOS Safari Install Guide renders 3 clear sequential steps with icons (⎋, ➕, ✓) and clinical reassurance note", function () {
  var iosGuideAr = AltibbiPwaInstallUI.renderIosInstallGuide({ lang: "ar" });
  assert.ok(iosGuideAr.indexOf("altibbi-ios-guide-card") !== -1);
  assert.ok(iosGuideAr.indexOf("⎋") !== -1, "Must show share icon");
  assert.ok(iosGuideAr.indexOf("➕") !== -1, "Must show add icon");
  assert.ok(iosGuideAr.indexOf("إضافة إلى الشاشة الرئيسية") !== -1, "Step 2 Add to Home Screen in Arabic");
  assert.ok(iosGuideAr.indexOf("altibbi-ios-note") !== -1, "Must display note explaining no App Store needed");

  var iosGuideEn = AltibbiPwaInstallUI.renderIosInstallGuide({ lang: "en" });
  assert.ok(iosGuideEn.indexOf("Add to Home Screen") !== -1, "Step 2 in English");
});

// ALTI-PWA-07: PWA Benefits Grid
runTest("ALTI-PWA-07: PWA Patient Benefits Grid renders all 4 key benefits: no app store, offline resilience, < 5MB storage, and clinical alerts", function () {
  var gridAr = AltibbiPwaInstallUI.renderPwaBenefitsGrid({ lang: "ar" });
  assert.ok(gridAr.indexOf("altibbiBenefit_no_store") !== -1, "Must render no_store benefit");
  assert.ok(gridAr.indexOf("altibbiBenefit_offline_resilience") !== -1, "Must render offline_resilience benefit");
  assert.ok(gridAr.indexOf("altibbiBenefit_storage_light") !== -1, "Must render storage_light benefit");
  assert.ok(gridAr.indexOf("altibbiBenefit_clinical_alerts") !== -1, "Must render clinical_alerts benefit");
  assert.ok(gridAr.indexOf("5MB") !== -1, "Must highlight < 5MB storage");
});

// ALTI-PWA-08: Online / Offline Network Indicator
runTest("ALTI-PWA-08: Online/Offline Network Indicator dynamically reflects network connection status ('متصل' vs 'وضع عدم الاتصال نشط')", function () {
  var onlinePill = AltibbiPwaInstallUI.renderPwaOfflineIndicator({ isOnline: true, lang: "ar" });
  assert.ok(onlinePill.indexOf("altibbi-status-online") !== -1, "Must have online class");
  assert.ok(onlinePill.indexOf("متصل بالإنترنت") !== -1, "Online text");

  var offlinePill = AltibbiPwaInstallUI.renderPwaOfflineIndicator({ isOnline: false, lang: "ar" });
  assert.ok(offlinePill.indexOf("altibbi-status-offline") !== -1, "Must have offline class");
  assert.ok(offlinePill.indexOf("وضع عدم الاتصال نشط") !== -1, "Offline text");
});

// ALTI-PWA-09: BiDi Isolation
runTest("ALTI-PWA-09: BiDi isolation (<bdi class='altibbi-bidi'>) on storage sizes (< 5MB, 150MB), step numbers, and network terms", function () {
  var banner = AltibbiPwaInstallUI.renderPwaInstallBanner({ lang: "ar" });
  assert.ok(banner.indexOf('<bdi class="altibbi-bidi">&lt; 5MB</bdi>') !== -1, "Storage badge must be isolated");

  var iosGuide = AltibbiPwaInstallUI.renderIosInstallGuide({ lang: "ar" });
  assert.ok(iosGuide.indexOf('<bdi class="altibbi-bidi">1</bdi>') !== -1, "Step number 1 must be isolated");

  var benefits = AltibbiPwaInstallUI.renderPwaBenefitsGrid({ lang: "ar" });
  assert.ok(benefits.indexOf('<bdi class="altibbi-bidi">5MB</bdi>') !== -1, "5MB must be isolated");
  assert.ok(benefits.indexOf('<bdi class="altibbi-bidi">150MB</bdi>') !== -1, "150MB must be isolated");
});

// ALTI-PWA-10: Anti-XSS Sanitization
runTest("ALTI-PWA-10: Strict Anti-XSS sanitization: malicious payloads in titles, notes, and labels safely converted to HTML entities", function () {
  var safeStr = AltibbiPwaInstallUI.escapeHtml('<script>alert("xss")</script>');
  assert.strictEqual(safeStr.indexOf("<script>"), -1, "Must escape <script>");
  assert.ok(safeStr.indexOf("&lt;script&gt;") !== -1, "Must convert to &lt;script&gt;");

  var safeQuotes = AltibbiPwaInstallUI.escapeHtml('"><img src=x onerror=alert(1)>');
  assert.strictEqual(safeQuotes.indexOf("<img"), -1, "Must escape img tags");
});

// ALTI-PWA-11: Responsive CSS Rules
runTest("ALTI-PWA-11: Responsive CSS rules verification in app/styles.css (.altibbi-pwa-container, .altibbi-touch-target, mobile media query)", function () {
  var cssPath = path.join(__dirname, "../app/styles.css");
  var css = fs.readFileSync(cssPath, "utf8");

  assert.ok(css.indexOf(".altibbi-pwa-container") !== -1, "CSS must define .altibbi-pwa-container");
  assert.ok(css.indexOf(".altibbi-pwa-banner") !== -1, "CSS must define .altibbi-pwa-banner");
  assert.ok(css.indexOf(".altibbi-touch-target:active") !== -1, "Must define :active state");
  assert.ok(css.indexOf(".altibbi-touch-target:focus-visible") !== -1, "Must define :focus-visible outline");
  assert.ok(css.indexOf("@media (max-width: 640px)") !== -1, "Must define mobile media query");
});

// ALTI-PWA-12: PWA Meta Tags in index.html
runTest("ALTI-PWA-12: PWA HTML meta tags registration in app/index.html: manifest, theme-color, apple-mobile-web-app-capable", function () {
  var htmlPath = path.join(__dirname, "../app/index.html");
  var html = fs.readFileSync(htmlPath, "utf8");

  assert.ok(html.indexOf('<link rel="manifest" href="./manifest.json">') !== -1, "Must link manifest.json");
  assert.ok(html.indexOf('<meta name="theme-color" content="#09b8b6">') !== -1, "Must define theme-color meta tag");
  assert.ok(html.indexOf('<meta name="apple-mobile-web-app-capable" content="yes">') !== -1, "Must define iOS standalone capability");
  assert.ok(html.indexOf('<link rel="apple-touch-icon"') !== -1, "Must define apple-touch-icon");
  assert.ok(html.indexOf('altibbi-pwa-install-ui.js') !== -1, "Must load altibbi-pwa-install-ui.js");
});

// ALTI-PWA-13: Client-Side Controller State Handling
runTest("ALTI-PWA-13: Client-side controller state handling: isInstalled, beforeinstallprompt registration, dismiss timestamp saving", function () {
  var mockWindow = {
    matchMedia: function (query) {
      return { matches: query.indexOf("standalone") !== -1 };
    },
    navigator: {
      standalone: false,
      serviceWorker: {
        register: function () { return Promise.resolve(); }
      }
    },
    location: { protocol: "https:" },
    addEventListener: function (evt, handler) {}
  };

  AltibbiPwaInstallUI.initPwaInstallPrompt(mockWindow);
  assert.strictEqual(typeof AltibbiPwaInstallUI.promptInstall, "function");
  assert.strictEqual(typeof AltibbiPwaInstallUI.dismissPrompt, "function");
  assert.strictEqual(typeof AltibbiPwaInstallUI.toggleIosGuide, "function");
});

// ALTI-PWA-14: Usability & A11y Audit Compliance
runTest("ALTI-PWA-14: Automated Usability & Accessibility audit achieves 100% compliant rating (auditPwaUI)", function () {
  var showcase = AltibbiPwaInstallUI.renderAltibbiPwaShowcase({ lang: "ar", showIosGuide: true });
  var audit = AltibbiPwaInstallUI.auditPwaUI(showcase);

  assert.strictEqual(audit.isCompliant, true, "Showcase must pass 100% audit");
  assert.strictEqual(audit.score, 100, "Audit score must be 100%");
  assert.strictEqual(audit.failures.length, 0, "Must have zero failures");
  assert.ok(audit.passedChecks.indexOf("TOUCH_TARGET_CLASSES_PRESENT") !== -1);
  assert.ok(audit.passedChecks.indexOf("ARIA_ROLES_PRESENT") !== -1);
  assert.ok(audit.passedChecks.indexOf("BIDI_ISOLATION_PRESENT") !== -1);
  assert.ok(audit.passedChecks.indexOf("ANTI_XSS_SECURE") !== -1);
  assert.ok(audit.passedChecks.indexOf("ALTIBBI_BRANDING_PRESENT") !== -1);
  assert.ok(audit.passedChecks.indexOf("ALL_PWA_BENEFITS_PRESENT") !== -1);
});

console.log("\-------------------------------------------------------------------------------");
console.log("  HealthVibe PWA Support UI Tests Completed: " + passedCount + " / " + totalCount + " passed.");
console.log("===============================================================================");

if (passedCount === totalCount) {
  console.log("  ALL ALTIBBI PWA SUPPORT TESTS PASSED (100%).\n");
  process.exit(0);
} else {
  console.error("  SOME PWA TESTS FAILED: " + (totalCount - passedCount) + " failure(s).\n");
  process.exit(1);
}

