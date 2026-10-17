/**
 * Health Vibe AI - Cross-Browser & Device Compatibility QA Engineering Test Suite
 * File: tests/cross_browser_device_qa_engineering.test.js
 *
 * Verifies:
 * 1. Multi-Browser Engine Detection (Chrome/Blink, Safari/WebKit, Samsung Internet, Firefox/Gecko, Edge).
 * 2. Egyptian Smartphone Ecosystem Profiles (Samsung Galaxy A-series, Xiaomi Redmi, Realme/Oppo, iPhone 11-15).
 * 3. Dynamic Viewport Height (DVH) Normalization for Safari & Samsung Internet (--vh / --dvh).
 * 4. Samsung Internet Dark Mode & High Contrast Protection.
 * 5. Touch Target Ergonomics & WCAG 2.1 AA Compliance (>= 44x44px).
 * 6. Low-Bandwidth (2G/3G) & Budget Device Degradation (Galaxy A03/A12 60fps protection).
 * 7. Automated Compatibility Diagnostics & SRE Recommendations.
 * 8. Meta tags & Script Inclusion in app/index.html (viewport-fit=cover, color-scheme).
 * 9. CSS Normalization Rules in app/styles.css (Section 25).
 * 10. Window controller bindings in app/app.js.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PROJECT_ROOT = path.resolve(__dirname, '..');

const DeviceCompatibility = require('../app/modules/core/device-compatibility');
const {
  BROWSER_ENGINES,
  DEVICE_TIERS,
  VIEWPORT_CATEGORIES
} = DeviceCompatibility;

// ==============================================================================
// 1. MULTI-BROWSER ENGINE DETECTION (CHROME, SAFARI, SAMSUNG, FIREFOX, EDGE)
// ==============================================================================
test('CROSS-BROWSER 1: Detects Chrome, Safari, Samsung Internet, and Firefox rendering engines', () => {
  // A. Google Chrome on Android
  const chromeEngine = new DeviceCompatibility({
    navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.144 Mobile Safari/537.36' }
  });
  const chromeProfile = chromeEngine.getDeviceProfile();
  assert.strictEqual(chromeProfile.browser.engine, BROWSER_ENGINES.CHROME);
  assert.strictEqual(chromeProfile.browser.name, 'Google Chrome');

  // B. Apple Safari on iOS (iPhone 14)
  const safariEngine = new DeviceCompatibility({
    navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1' }
  });
  const safariProfile = safariEngine.getDeviceProfile();
  assert.strictEqual(safariProfile.browser.engine, BROWSER_ENGINES.SAFARI);
  assert.strictEqual(safariProfile.browser.name, 'Apple Safari');
  assert.strictEqual(safariProfile.os.isIOS, true);

  // C. Samsung Internet on Galaxy A-series
  const samsungEngine = new DeviceCompatibility({
    navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 12; SM-A125F) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/21.0 Chrome/110.0.5481.154 Mobile Safari/537.36' }
  });
  const samsungProfile = samsungEngine.getDeviceProfile();
  assert.strictEqual(samsungProfile.browser.engine, BROWSER_ENGINES.SAMSUNG_INTERNET);
  assert.strictEqual(samsungProfile.browser.name, 'Samsung Internet');
  assert.strictEqual(samsungProfile.os.isSamsungDevice, true);

  // D. Mozilla Firefox Mobile on Android
  const firefoxEngine = new DeviceCompatibility({
    navigator: { userAgent: 'Mozilla/5.0 (Android 13; Mobile; rv:122.0) Gecko/122.0 Firefox/122.0' }
  });
  const firefoxProfile = firefoxEngine.getDeviceProfile();
  assert.strictEqual(firefoxProfile.browser.engine, BROWSER_ENGINES.FIREFOX);
  assert.strictEqual(firefoxProfile.browser.name, 'Mozilla Firefox');
});

// ==============================================================================
// 2. EGYPTIAN SMARTPHONE ECOSYSTEM VIEWPORT CLASSIFICATIONS
// ==============================================================================
test('CROSS-BROWSER 2: Accurately classifies Egyptian phone resolutions (320px, 360px, 390px, 412px)', () => {
  // 1. Compact budget phone (320x568 - iPhone SE 1st gen / Small Android)
  const compact = new DeviceCompatibility({
    window: { innerWidth: 320, innerHeight: 568, devicePixelRatio: 2 }
  }).getDeviceProfile();
  assert.strictEqual(compact.viewport.category, VIEWPORT_CATEGORIES.COMPACT_320);
  assert.strictEqual(compact.viewport.isMobile, true);

  // 2. Standard Egyptian Android (360x800 - Samsung Galaxy A12/A14, Realme C33)
  const standard = new DeviceCompatibility({
    window: { innerWidth: 360, innerHeight: 800, devicePixelRatio: 2.25 }
  }).getDeviceProfile();
  assert.strictEqual(standard.viewport.category, VIEWPORT_CATEGORIES.STANDARD_360);

  // 3. Modern Mid-range (390x844 - iPhone 12/13/14, Xiaomi Redmi Note 12)
  const modern = new DeviceCompatibility({
    window: { innerWidth: 390, innerHeight: 844, devicePixelRatio: 3 }
  }).getDeviceProfile();
  assert.strictEqual(modern.viewport.category, VIEWPORT_CATEGORIES.MODERN_390);

  // 4. Large Flagship (412x915 - Samsung Galaxy S23 Ultra, Pixel 7 Pro)
  const large = new DeviceCompatibility({
    window: { innerWidth: 412, innerHeight: 915, devicePixelRatio: 3.5 }
  }).getDeviceProfile();
  assert.strictEqual(large.viewport.category, VIEWPORT_CATEGORIES.LARGE_412);
});

// ==============================================================================
// 3. DYNAMIC VIEWPORT HEIGHT (DVH) NORMALIZER FOR SAFARI & SAMSUNG
// ==============================================================================
test('CROSS-BROWSER 3: updateDynamicViewportHeight() sets --vh and --dvh properties', () => {
  const mockStyleProperties = {};
  const mockDoc = {
    documentElement: {
      style: {
        setProperty: (key, val) => { mockStyleProperties[key] = val; }
      }
    }
  };

  const engine = new DeviceCompatibility({
    window: { innerHeight: 844 },
    document: mockDoc
  });

  const res = engine.updateDynamicViewportHeight();

  assert.strictEqual(res.vh, 8.44);
  assert.strictEqual(res.dvh, 844);
  assert.strictEqual(mockStyleProperties['--vh'], '8.44px');
  assert.strictEqual(mockStyleProperties['--dvh'], '844px');
});

// ==============================================================================
// 4. SAMSUNG INTERNET DARK MODE & HIGH CONTRAST GUARD
// ==============================================================================
test('CROSS-BROWSER 4: applyCompatibilityClasses() attaches hv-samsung-browser class for Samsung Internet', () => {
  const classes = new Set();
  const mockDoc = {
    body: {
      classList: {
        add: (...cls) => cls.forEach(c => classes.add(c)),
        remove: (...cls) => cls.forEach(c => classes.delete(c)),
        contains: (c) => classes.has(c)
      }
    }
  };

  const engine = new DeviceCompatibility({
    navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A546B) SamsungBrowser/23.0 Mobile' },
    document: mockDoc,
    window: { innerWidth: 384, innerHeight: 854 }
  });

  engine.applyCompatibilityClasses();

  assert.ok(classes.has('hv-browser-samsung'), 'Must add hv-browser-samsung class');
  assert.ok(classes.has('hv-samsung-browser'), 'Must add hv-samsung-browser contrast protection class');
  assert.ok(classes.has('hv-device-android'), 'Must identify Android OS');
});

// ==============================================================================
// 5. TOUCH TARGET ERGONOMICS AUDITOR (WCAG 2.1 AA >= 44x44px)
// ==============================================================================
test('CROSS-BROWSER 5: auditTouchTargets() verifies interactive elements meet 44x44px touch targets', () => {
  const elements = [
    { tagName: 'BUTTON', offsetWidth: 120, offsetHeight: 46, offsetParent: {} },
    { tagName: 'A', offsetWidth: 50, offsetHeight: 44, offsetParent: {} },
    { tagName: 'INPUT', offsetWidth: 200, offsetHeight: 48, offsetParent: {} },
    { tagName: 'BUTTON', offsetWidth: 28, offsetHeight: 28, offsetParent: {}, id: 'tinyCloseBtn' } // undersized
  ];

  const mockContainer = {
    querySelectorAll: () => elements
  };

  const engine = new DeviceCompatibility();
  const audit = engine.auditTouchTargets(mockContainer, 44);

  assert.strictEqual(audit.totalAudited, 4);
  assert.strictEqual(audit.compliantCount, 3);
  assert.strictEqual(audit.nonCompliantCount, 1);
  assert.strictEqual(audit.complianceRate, 75);
  assert.strictEqual(audit.issues[0].id, 'tinyCloseBtn');
  assert.strictEqual(audit.issues[0].actualWidth, 28);
  assert.strictEqual(audit.issues[0].required, 44);
});

// ==============================================================================
// 6. LOW-BANDWIDTH & BUDGET DEVICE DEGRADATION (EGYPTIAN 2G/3G & RAM SAVER)
// ==============================================================================
test('CROSS-BROWSER 6: Detects budget Android phones (<=4 cores / 3G) and applies low-power optimizations', () => {
  const classes = new Set();
  const mockDoc = {
    body: {
      classList: {
        add: (...cls) => cls.forEach(c => classes.add(c)),
        remove: (...cls) => cls.forEach(c => classes.delete(c)),
        contains: (c) => classes.has(c)
      }
    }
  };

  const budgetEngine = new DeviceCompatibility({
    navigator: {
      userAgent: 'Mozilla/5.0 (Linux; Android 11; SM-A032F) Chrome/98.0 Mobile',
      hardwareConcurrency: 4, // 4-core budget SoC
      connection: { effectiveType: '3g', saveData: true }
    },
    document: mockDoc,
    window: { innerWidth: 360, innerHeight: 800 }
  });

  const profile = budgetEngine.applyCompatibilityClasses();

  assert.strictEqual(profile.hardware.deviceTier, DEVICE_TIERS.BUDGET_PHONE);
  assert.strictEqual(profile.hardware.isLowBandwidth, true);
  assert.ok(classes.has('hv-low-power-mode'), 'Must activate hv-low-power-mode for 60fps scrolling on budget phones');
});

// ==============================================================================
// 7. AUTOMATED COMPATIBILITY DIAGNOSTICS & RECOMMENDATIONS
// ==============================================================================
test('CROSS-BROWSER 7: runCompatibilityDiagnostics() returns structured report with recommendations', () => {
  const engine = new DeviceCompatibility({
    navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1' },
    window: { innerWidth: 393, innerHeight: 852, screen: { height: 852 } } // iPhone 15 Pro
  });

  const report = engine.runCompatibilityDiagnostics();

  assert.ok(typeof report.score === 'number' && report.score >= 0 && report.score <= 100);
  assert.strictEqual(report.isOptimal, true);
  assert.strictEqual(report.profile.browser.engine, BROWSER_ENGINES.SAFARI);
  assert.ok(report.recommendations.some(r => r.includes('16px')));
  assert.ok(report.recommendations.some(r => r.includes('safe-area')));
});

// ==============================================================================
// 8. META TAGS AND SCRIPT INCLUSION IN APP/INDEX.HTML
// ==============================================================================
test('CROSS-BROWSER 8: app/index.html includes viewport-fit=cover, color-scheme and device-compatibility.js', () => {
  const indexHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'index.html'), 'utf8');

  // Viewport & theme color
  assert.ok(indexHtml.includes('viewport-fit=cover'), 'index.html must include viewport-fit=cover for notched screens');
  assert.ok(indexHtml.includes('name="color-scheme" content="light dark"'), 'index.html must specify color-scheme meta');
  assert.ok(indexHtml.includes('name="theme-color"'), 'index.html must include theme-color meta tag');

  // Script tag
  assert.ok(indexHtml.includes('src="./modules/core/device-compatibility.js'), 'index.html must load device-compatibility.js');
});

// ==============================================================================
// 9. CSS SECTION 25 RULES IN APP/STYLES.CSS
// ==============================================================================
test('CROSS-BROWSER 9: app/styles.css implements Section 25 Cross-Browser rules', () => {
  const stylesCss = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'styles.css'), 'utf8');

  assert.ok(stylesCss.includes('25. CROSS-BROWSER & EGYPTIAN MOBILE DEVICE COMPATIBILITY'), 'styles.css must have Section 25 header');
  assert.ok(stylesCss.includes('body.hv-samsung-browser'), 'styles.css must style Samsung Internet guard');
  assert.ok(stylesCss.includes('forced-color-adjust: none'), 'styles.css must prevent Samsung Internet color inversion');
  assert.ok(stylesCss.includes('body.hv-device-ios'), 'styles.css must have iOS WebKit optimizations');
  assert.ok(stylesCss.includes('min-height: 100dvh'), 'styles.css must support dynamic viewport height dvh');
  assert.ok(stylesCss.includes('body.hv-browser-firefox'), 'styles.css must have Firefox scrollbar gutter rules');
  assert.ok(stylesCss.includes('body.hv-low-power-mode'), 'styles.css must define low power mode for budget phones');
  assert.ok(stylesCss.includes('min-height: 44px'), 'styles.css must enforce 44px minimum touch target size');
});

// ==============================================================================
// 10. WINDOW CONTROLLER BINDINGS IN APP/APP.JS
// ==============================================================================
test('CROSS-BROWSER 10: app/app.js exposes Device Compatibility controller methods on window', () => {
  const appJs = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'app.js'), 'utf8');

  assert.ok(appJs.includes('window.getDeviceCompatibility = getDeviceCompatibility;'), 'app.js must expose window.getDeviceCompatibility');
  assert.ok(appJs.includes('window.runCrossBrowserDiagnostics = runCrossBrowserDiagnostics;'), 'app.js must expose window.runCrossBrowserDiagnostics');
  assert.ok(appJs.includes('window.applyDeviceOptimizations = applyDeviceOptimizations;'), 'app.js must expose window.applyDeviceOptimizations');
  assert.ok(appJs.includes('applyDeviceOptimizations();'), 'app.js must invoke applyDeviceOptimizations on DOMContentLoaded');
});
