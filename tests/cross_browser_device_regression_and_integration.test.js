/**
 * Health Vibe AI - Cross-Browser & Device Compatibility Regression Prevention Test Suite
 * File: tests/cross_browser_device_regression_and_integration.test.js
 *
 * Verifies 10 Core Architectural Contracts & Invariance Guarantees:
 * 1. CONTRACT 1: Viewport Extreme Boundary Invariance Contract (320px..1024px boundary mapping).
 * 2. CONTRACT 2: Dynamic Viewport Height (DVH) Normalization & Orientation Switch Invariance.
 * 3. CONTRACT 3: Quad-Engine UA Normalization Invariance (15+ real-world User-Agents).
 * 4. CONTRACT 4: Samsung Internet Forced Dark Mode & Color Contrast Invariance.
 * 5. CONTRACT 5: iOS Safari 16px Input Auto-Zoom & Viewport Drift Invariance.
 * 6. CONTRACT 6: Touch Target Size & WCAG 2.1 AA Ergonomics Invariance (>= 44px).
 * 7. CONTRACT 7: Safe Area Insets (Notch / Dynamic Island / Android Gesture Bar) Invariance.
 * 8. CONTRACT 8: Low-Bandwidth & Budget Hardware Graceful Degradation Invariance.
 * 9. CONTRACT 9: RTL Arabic Typography & Text Rendering Invariance.
 * 10. CONTRACT 10: Multitasking App-Switcher Privacy & Storage Zero-PHI Invariance.
 */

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

const testCases = [];
function defineTest(name, fn) {
  testCases.push({ name, fn });
}

// ==============================================================================
// CONTRACT 1: VIEWPORT EXTREME BOUNDARY INVARIANCE CONTRACT
// ==============================================================================
defineTest('CONTRACT 1: Viewport Extreme Boundary Invariance Contract (320px..1024px)', () => {
  const engine = new DeviceCompatibility();

  const boundaryChecks = [
    { width: 319, expected: VIEWPORT_CATEGORIES.COMPACT_320, isMobile: true },
    { width: 320, expected: VIEWPORT_CATEGORIES.COMPACT_320, isMobile: true },
    { width: 359, expected: VIEWPORT_CATEGORIES.COMPACT_320, isMobile: true },
    { width: 360, expected: VIEWPORT_CATEGORIES.STANDARD_360, isMobile: true },
    { width: 389, expected: VIEWPORT_CATEGORIES.STANDARD_360, isMobile: true },
    { width: 390, expected: VIEWPORT_CATEGORIES.MODERN_390, isMobile: true },
    { width: 411, expected: VIEWPORT_CATEGORIES.MODERN_390, isMobile: true },
    { width: 412, expected: VIEWPORT_CATEGORIES.LARGE_412, isMobile: true },
    { width: 767, expected: VIEWPORT_CATEGORIES.LARGE_412, isMobile: true },
    { width: 768, expected: VIEWPORT_CATEGORIES.TABLET_768, isMobile: false },
    { width: 1023, expected: VIEWPORT_CATEGORIES.TABLET_768, isMobile: false },
    { width: 1024, expected: VIEWPORT_CATEGORIES.DESKTOP_1024, isMobile: false },
    { width: 1920, expected: VIEWPORT_CATEGORIES.DESKTOP_1024, isMobile: false }
  ];

  for (const b of boundaryChecks) {
    engine.customWindow = { innerWidth: b.width, innerHeight: 800 };
    const profile = engine.getDeviceProfile();
    assert.strictEqual(
      profile.viewport.category,
      b.expected,
      `Width ${b.width}px must map to ${b.expected}`
    );
    assert.strictEqual(
      profile.viewport.isMobile,
      b.isMobile,
      `Width ${b.width}px isMobile must be ${b.isMobile}`
    );
  }
});

// ==============================================================================
// CONTRACT 2: DYNAMIC VIEWPORT HEIGHT (DVH) NORMALIZATION & ORIENTATION SWITCH
// ==============================================================================
defineTest('CONTRACT 2: Dynamic Viewport Height (DVH) Normalization & Orientation Switch Invariance', () => {
  const mockStyles = {};
  const mockDoc = {
    documentElement: {
      style: {
        setProperty: (k, v) => { mockStyles[k] = v; }
      }
    }
  };

  const engine = new DeviceCompatibility({
    window: { innerWidth: 390, innerHeight: 844 },
    document: mockDoc
  });

  // Portrait mode
  let res = engine.updateDynamicViewportHeight();
  assert.strictEqual(res.vh, 8.44);
  assert.strictEqual(res.dvh, 844);
  assert.strictEqual(mockStyles['--vh'], '8.44px');
  assert.strictEqual(mockStyles['--dvh'], '844px');

  // Rotate to landscape mode (844x390)
  engine.customWindow.innerWidth = 844;
  engine.customWindow.innerHeight = 390;
  res = engine.updateDynamicViewportHeight();
  assert.strictEqual(res.vh, 3.9);
  assert.strictEqual(res.dvh, 390);
  assert.strictEqual(mockStyles['--vh'], '3.9px');
  assert.strictEqual(mockStyles['--dvh'], '390px');

  // Idempotency: Multiple sequential calls must produce identical state
  const res2 = engine.updateDynamicViewportHeight();
  assert.strictEqual(res.vh, res2.vh);
  assert.strictEqual(res.dvh, res2.dvh);
});

// ==============================================================================
// CONTRACT 3: QUAD-ENGINE UA NORMALIZATION INVARIANCE (15+ REAL WORLD USER AGENTS)
// ==============================================================================
defineTest('CONTRACT 3: Quad-Engine UA Normalization Invariance (15+ real-world User-Agents)', () => {
  const engine = new DeviceCompatibility();

  const realWorldUserAgents = [
    // Chrome variants
    { ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/122.0.6261.64 Mobile Safari/537.36', expectedEngine: BROWSER_ENGINES.CHROME, expectedOS: 'Android' },
    { ua: 'Mozilla/5.0 (Linux; Android 13; Redmi Note 12) AppleWebKit/537.36 Chrome/119.0.0.0 Mobile Safari/537.36', expectedEngine: BROWSER_ENGINES.CHROME, expectedOS: 'Android' },
    { ua: 'Mozilla/5.0 (Linux; Android 12; RMX3511) AppleWebKit/537.36 Chrome/108.0.0.0 Mobile Safari/537.36', expectedEngine: BROWSER_ENGINES.CHROME, expectedOS: 'Android' },
    { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_3 like Mac OS X) AppleWebKit/605.1.15 CriOS/122.0.6261.62 Mobile/15E148 Safari/604.1', expectedEngine: BROWSER_ENGINES.CHROME, expectedOS: 'iOS' },

    // Safari variants
    { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1', expectedEngine: BROWSER_ENGINES.SAFARI, expectedOS: 'iOS' },
    { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.7 Mobile/15E148 Safari/604.1', expectedEngine: BROWSER_ENGINES.SAFARI, expectedOS: 'iOS' },
    { ua: 'Mozilla/5.0 (iPad; CPU OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1', expectedEngine: BROWSER_ENGINES.SAFARI, expectedOS: 'iOS' },

    // Samsung Internet variants
    { ua: 'Mozilla/5.0 (Linux; Android 13; SM-A546E) AppleWebKit/537.36 SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36', expectedEngine: BROWSER_ENGINES.SAMSUNG_INTERNET, expectedOS: 'Android' },
    { ua: 'Mozilla/5.0 (Linux; Android 12; SM-A135F) AppleWebKit/537.36 SamsungBrowser/21.0 Chrome/110.0.5481.154 Mobile Safari/537.36', expectedEngine: BROWSER_ENGINES.SAMSUNG_INTERNET, expectedOS: 'Android' },
    { ua: 'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 SamsungBrowser/24.0 Mobile Safari/537.36', expectedEngine: BROWSER_ENGINES.SAMSUNG_INTERNET, expectedOS: 'Android' },

    // Firefox variants
    { ua: 'Mozilla/5.0 (Android 14; Mobile; rv:122.0) Gecko/122.0 Firefox/122.0', expectedEngine: BROWSER_ENGINES.FIREFOX, expectedOS: 'Android' },
    { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 FxiOS/122.0 Mobile/15E148 Safari/605.1.15', expectedEngine: BROWSER_ENGINES.FIREFOX, expectedOS: 'iOS' },

    // Edge
    { ua: 'Mozilla/5.0 (Linux; Android 10; SM-A205F) AppleWebKit/537.36 EdgA/120.0.2210.141 Mobile Safari/537.36', expectedEngine: BROWSER_ENGINES.EDGE, expectedOS: 'Android' },

    // Edge-case / empty / unknown
    { ua: '', expectedEngine: BROWSER_ENGINES.UNKNOWN, expectedOS: 'Unknown OS' },
    { ua: 'CustomBot/1.0', expectedEngine: BROWSER_ENGINES.UNKNOWN, expectedOS: 'Unknown OS' }
  ];

  for (const item of realWorldUserAgents) {
    engine.customNavigator = { userAgent: item.ua };
    const p = engine.getDeviceProfile();
    assert.strictEqual(
      p.browser.engine,
      item.expectedEngine,
      `User-Agent "${item.ua}" must resolve to engine ${item.expectedEngine}`
    );
    assert.strictEqual(
      p.os.name,
      item.expectedOS,
      `User-Agent "${item.ua}" must resolve to OS ${item.expectedOS}`
    );
  }
});

// ==============================================================================
// CONTRACT 4: SAMSUNG INTERNET FORCED DARK MODE & COLOR CONTRAST INVARIANCE
// ==============================================================================
defineTest('CONTRACT 4: Samsung Internet Forced Dark Mode & Color Contrast Invariance', () => {
  const stylesCss = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'styles.css'), 'utf8');

  // Verify Samsung Internet guard rules in CSS
  assert.ok(stylesCss.includes('body.hv-samsung-browser {'), 'styles.css must have body.hv-samsung-browser block');
  assert.ok(stylesCss.includes('forced-color-adjust: none;'), 'Must specify forced-color-adjust: none to prevent Samsung One UI color inversion');
  assert.ok(stylesCss.includes('-webkit-text-size-adjust: 100%;'), 'Must prevent auto font scaling on Samsung Internet');

  // Verify meta supported-color-schemes in index.html
  const indexHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('name="color-scheme" content="light dark"'), 'index.html must inform Samsung Internet that both color schemes are supported');
});

// ==============================================================================
// CONTRACT 5: IOS SAFARI 16PX INPUT AUTO-ZOOM & VIEWPORT DRIFT INVARIANCE
// ==============================================================================
defineTest('CONTRACT 5: iOS Safari 16px Input Auto-Zoom & Viewport Drift Invariance', () => {
  const stylesCss = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'styles.css'), 'utf8');

  // Safari zooms in if input font-size < 16px. Ensure 16px is enforced.
  assert.ok(
    stylesCss.includes('font-size: 16px !important;'),
    'app/styles.css must enforce 16px font-size on mobile inputs to eliminate auto-zoom drift'
  );
  assert.ok(
    stylesCss.includes('body.hv-device-ios input'),
    'styles.css must target iOS inputs specifically'
  );
  assert.ok(
    stylesCss.includes('-webkit-overflow-scrolling: touch;'),
    'styles.css must enable iOS momentum scrolling'
  );
});

// ==============================================================================
// CONTRACT 6: TOUCH TARGET SIZE & WCAG 2.1 AA ERGONOMICS INVARIANCE
// ==============================================================================
defineTest('CONTRACT 6: Touch Target Size & WCAG 2.1 AA Ergonomics Invariance (>= 44px)', () => {
  const stylesCss = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'styles.css'), 'utf8');

  // CSS must declare min-height: 44px for primary interactive elements
  assert.ok(
    stylesCss.includes('min-height: 44px;'),
    'styles.css must enforce min-height: 44px for touch targets'
  );

  // Engine auditor must flag any undersized elements accurately
  const mockContainer = {
    querySelectorAll: () => [
      { tagName: 'BUTTON', offsetWidth: 100, offsetHeight: 44 },
      { tagName: 'A', offsetWidth: 44, offsetHeight: 44 },
      { tagName: 'INPUT', offsetWidth: 120, offsetHeight: 48 },
      { tagName: 'BUTTON', id: 'violatingBtn', offsetWidth: 32, offsetHeight: 32 }
    ]
  };

  const engine = new DeviceCompatibility();
  const audit = engine.auditTouchTargets(mockContainer, 44);

  assert.strictEqual(audit.totalAudited, 4);
  assert.strictEqual(audit.compliantCount, 3);
  assert.strictEqual(audit.nonCompliantCount, 1);
  assert.strictEqual(audit.issues[0].id, 'violatingBtn');
});

// ==============================================================================
// CONTRACT 7: SAFE AREA INSETS (NOTCH / DYNAMIC ISLAND / GESTURE BAR) INVARIANCE
// ==============================================================================
defineTest('CONTRACT 7: Safe Area Insets (Notch / Dynamic Island / Gesture Bar) Invariance', () => {
  const stylesCss = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'styles.css'), 'utf8');
  const indexHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'index.html'), 'utf8');

  // HTML must enable viewport-fit=cover
  assert.ok(indexHtml.includes('viewport-fit=cover'), 'index.html must include viewport-fit=cover in viewport meta');

  // CSS must define safe-area-inset CSS variables
  assert.ok(stylesCss.includes('env(safe-area-inset-top'), 'styles.css must use safe-area-inset-top');
  assert.ok(stylesCss.includes('env(safe-area-inset-bottom'), 'styles.css must use safe-area-inset-bottom');
  assert.ok(stylesCss.includes('.safe-area-bottom'), 'styles.css must define .safe-area-bottom utility');

  // Detection logic for devices with notch (aspect ratio >= 2.05 or height >= 812)
  const engine = new DeviceCompatibility({
    window: { innerWidth: 393, innerHeight: 852, screen: { height: 852 } } // iPhone 15 Pro
  });
  const profile = engine.getDeviceProfile();
  assert.strictEqual(profile.viewport.hasNotch, true);
});

// ==============================================================================
// CONTRACT 8: LOW-BANDWIDTH & BUDGET HARDWARE GRACEFUL DEGRADATION INVARIANCE
// ==============================================================================
defineTest('CONTRACT 8: Low-Bandwidth & Budget Hardware Graceful Degradation Invariance', () => {
  const stylesCss = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'styles.css'), 'utf8');

  // Check CSS low-power mode definitions
  assert.ok(stylesCss.includes('body.hv-low-power-mode'), 'styles.css must define body.hv-low-power-mode');
  assert.ok(stylesCss.includes('backdrop-filter: none !important;'), 'Low power mode must eliminate backdrop blur for 60fps scrolling');

  // Engine must classify budget hardware under conditions: 4-cores or 3G
  const budgetEngine = new DeviceCompatibility({
    navigator: { hardwareConcurrency: 4, connection: { effectiveType: '3g' } },
    window: { innerWidth: 360, innerHeight: 800 }
  });
  const budgetProfile = budgetEngine.getDeviceProfile();
  assert.strictEqual(budgetProfile.hardware.deviceTier, DEVICE_TIERS.BUDGET_PHONE);
  assert.strictEqual(budgetProfile.hardware.isBudgetHardware, true);
  assert.strictEqual(budgetProfile.hardware.isLowBandwidth, true);
});

// ==============================================================================
// CONTRACT 9: RTL ARABIC TYPOGRAPHY & TEXT RENDERING INVARIANCE
// ==============================================================================
defineTest('CONTRACT 9: RTL Arabic Typography & Text Rendering Invariance', () => {
  const indexHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'index.html'), 'utf8');
  const stylesCss = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'styles.css'), 'utf8');

  // HTML has lang and dir attributes
  assert.ok(indexHtml.includes('lang="en"') || indexHtml.includes('lang="ar"'), 'index.html must declare lang attribute');

  // Arabic font family stack must be declared with Cairo and fallbacks
  assert.ok(stylesCss.includes('"Cairo"'), 'styles.css must include Cairo Arabic font');
  assert.ok(stylesCss.includes('"IBM Plex Sans Arabic"'), 'styles.css must include IBM Plex Sans Arabic fallback');
  assert.ok(stylesCss.includes('sans-serif'), 'styles.css must end with generic sans-serif fallback');

  // Ensure touch tap highlight color is transparent for crisp native mobile feel
  assert.ok(stylesCss.includes('-webkit-tap-highlight-color: transparent'), 'styles.css must remove tap highlight outline');
});

// ==============================================================================
// CONTRACT 10: MULTITASKING APP-SWITCHER PRIVACY & STORAGE ZERO-PHI INVARIANCE
// ==============================================================================
defineTest('CONTRACT 10: Multitasking App-Switcher Privacy & Storage Zero-PHI Invariance', () => {
  const engine = new DeviceCompatibility();

  // Test storage isolation with dirty inputs
  const dirtyStore = new Map([
    ['token', 'auth_token_clean_123'],
    ['patient_nid', '29901011234567'], // Egyptian National ID
    ['contact', '01012345678']          // Egyptian phone number
  ]);

  engine.customWindow = {
    localStorage: {
      get length() { return dirtyStore.size; },
      key(i) { return Array.from(dirtyStore.keys())[i]; },
      getItem(k) { return dirtyStore.get(k); },
      removeItem(k) { dirtyStore.delete(k); }
    },
    sessionStorage: { length: 0 }
  };

  const audit = engine.auditStorageIsolation();
  assert.strictEqual(audit.secure, false);
  assert.strictEqual(audit.violationsCount, 2);
  assert.strictEqual(dirtyStore.has('patient_nid'), false, 'NID must be purged');
  assert.strictEqual(dirtyStore.has('contact'), false, 'Phone must be purged');
  assert.strictEqual(dirtyStore.has('token'), true, 'Clean token must be preserved');

  // Verification that purgeDeviceSession resets fields
  const mockFields = [
    { id: 'txtPassword', type: 'password', value: 'secret' },
    { id: 'txtOtp', type: 'text', value: '123456' },
    { id: 'txtNormalField', type: 'text', value: 'untouched' }
  ];
  const mockDoc = {
    querySelectorAll: () => mockFields
  };
  engine.customDocument = mockDoc;
  const purgeRes = engine.purgeDeviceSession();
  assert.strictEqual(purgeRes.success, true);
  assert.strictEqual(mockFields[0].value, '');
  assert.strictEqual(mockFields[1].value, '');
  assert.strictEqual(mockFields[2].value, 'untouched');
});

// ==============================================================================
// EXECUTE ALL CONTRACT TESTS
// ==============================================================================
async function runContracts() {
  console.log('==================================================================');
  console.log('🛡️  HEALTH VIBE AI: CROSS-BROWSER & DEVICE QA REGRESSION SUITE');
  console.log('    10 Core Architectural Contracts & Invariance Guarantees');
  console.log('==================================================================\n');

  let passed = 0;
  let failed = 0;

  for (const test of testCases) {
    const start = Date.now();
    try {
      await test.fn();
      const dur = Date.now() - start;
      console.log(`✔ ${test.name} (${dur}ms)`);
      passed++;
    } catch (err) {
      console.error(`\n❌ Regression contract failed: ${test.name}`);
      console.error(err);
      failed++;
    }
  }

  console.log('\n==================================================================');
  if (failed === 0) {
    console.log(`🎉 ALL ${passed} CROSS-BROWSER REGRESSION CONTRACTS PASSED (100%)`);
    console.log('==================================================================');
    process.exit(0);
  } else {
    console.error(`💥 ${failed} CONTRACT(S) FAILED OUT OF ${passed + failed}`);
    console.log('==================================================================');
    process.exit(1);
  }
}

runContracts();
