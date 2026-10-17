/**
 * Health Vibe AI - Cross-Browser & Device Security, Encryption and Isolation Test Suite
 * File: tests/cross_browser_device_security_and_isolation.test.js
 *
 * Verifies:
 * 1. Mobile Virtual Keyboard Keylogger & Cache Mitigation (Gboard, Samsung Keyboard, iOS QuickType).
 * 2. Multitasking App-Switcher Privacy Screen (OS-level background screenshot obfuscation).
 * 3. Mobile Storage Privacy & Zero-PHI Quarantine Guard (localStorage / sessionStorage auto-purge).
 * 4. Multi-Tenant Mobile Clinical Workstation Session Purge (Shared clinic tablet/phone isolation).
 * 5. Third-Party Cookie & Partitioning Compliance (Safari ITP & Samsung Smart Anti-Tracking).
 * 6. Mobile Clickjacking & Framing Defense (CSP frame-ancestors & X-Frame-Options).
 * 7. Window controller exposure in app/app.js.
 * 8. Zero-PHI and Egyptian Law 151 / HIPAA Invariance across mobile privacy overlays.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PROJECT_ROOT = path.resolve(__dirname, '..');

const DeviceCompatibility = require('../app/modules/core/device-compatibility');

// ==============================================================================
// 1. MOBILE VIRTUAL KEYBOARD HARDENING & DICTIONARY CACHE MITIGATION
// ==============================================================================
test('MOBILE SECURITY 1: protectSensitiveInputs() hardens mobile inputs against keyboard keylogging and auto-suggestions', () => {
  const fields = [
    { id: 'patientNationalId', name: 'nid', attributes: {}, setAttribute(k, v) { this.attributes[k] = v; }, getAttribute(k) { return this.attributes[k]; } },
    { id: 'patientPhone', name: 'phone', attributes: {}, setAttribute(k, v) { this.attributes[k] = v; }, getAttribute(k) { return this.attributes[k]; } },
    { id: 'userPassword', type: 'password', attributes: {}, setAttribute(k, v) { this.attributes[k] = v; }, getAttribute(k) { return this.attributes[k]; } },
    { id: 'verificationOtp', name: 'otp_code', attributes: {}, setAttribute(k, v) { this.attributes[k] = v; }, getAttribute(k) { return this.attributes[k]; } },
    { id: 'searchField', name: 'q', attributes: {}, setAttribute(k, v) { this.attributes[k] = v; }, getAttribute(k) { return this.attributes[k]; } }
  ];

  const mockContainer = {
    querySelectorAll: () => fields
  };

  const engine = new DeviceCompatibility();
  const res = engine.protectSensitiveInputs(mockContainer);

  assert.strictEqual(res.hardenedCount, 4);

  // Verify security attributes on sensitive inputs
  ['patientNationalId', 'patientPhone', 'userPassword', 'verificationOtp'].forEach(fieldId => {
    const field = fields.find(f => f.id === fieldId);
    assert.strictEqual(field.attributes['autocomplete'], 'off');
    assert.strictEqual(field.attributes['autocorrect'], 'off');
    assert.strictEqual(field.attributes['autocapitalize'], 'off');
    assert.strictEqual(field.attributes['spellcheck'], 'false');
    assert.strictEqual(field.attributes['data-lpignore'], 'true');
  });

  // Regular search field is unaffected
  const search = fields.find(f => f.id === 'searchField');
  assert.strictEqual(search.attributes['autocorrect'], undefined);
});

// ==============================================================================
// 2. MULTITASKING APP-SWITCHER PRIVACY SCREEN (SCREENSHOT OBFUSCATION)
// ==============================================================================
test('MOBILE SECURITY 2: initMultitaskingPrivacyScreen() creates and controls privacy blur during app switching', () => {
  let createdElement = null;
  const eventListeners = {};

  const mockDoc = {
    getElementById: (id) => id === 'hvMobilePrivacyCurtain' ? createdElement : null,
    createElement: (tag) => {
      createdElement = {
        id: '',
        style: {},
        attributes: {},
        innerHTML: '',
        setAttribute(k, v) { this.attributes[k] = v; }
      };
      return createdElement;
    },
    body: {
      appendChild: (el) => { createdElement = el; }
    },
    addEventListener: (evt, fn) => { eventListeners[evt] = fn; },
    visibilityState: 'visible'
  };

  const mockWin = {
    addEventListener: (evt, fn) => { eventListeners[evt] = fn; }
  };

  const engine = new DeviceCompatibility({
    document: mockDoc,
    window: mockWin
  });

  const privacy = engine.initMultitaskingPrivacyScreen();
  assert.ok(privacy.curtain, 'Must create privacy curtain element');
  assert.strictEqual(privacy.curtain.id, 'hvMobilePrivacyCurtain');

  // Initial state is hidden
  assert.strictEqual(privacy.curtain.style.display, 'none');

  // Trigger app switcher (visibilityState -> hidden)
  mockDoc.visibilityState = 'hidden';
  eventListeners['visibilitychange']();
  assert.strictEqual(privacy.curtain.style.display, 'flex');

  // Trigger app resume (visibilityState -> visible)
  mockDoc.visibilityState = 'visible';
  eventListeners['visibilitychange']();
  assert.strictEqual(privacy.curtain.style.display, 'none');
});

// ==============================================================================
// 3. STORAGE PRIVACY & ZERO-PHI QUARANTINE GUARD
// ==============================================================================
test('MOBILE SECURITY 3: auditStorageIsolation() detects and auto-purges plaintext PHI from Web Storage', () => {
  const localStoreMap = new Map();
  localStoreMap.set('hv_theme', 'dark');
  localStoreMap.set('hv_temp_patient_nid', '29810151234567'); // Egyptian National ID violation
  localStoreMap.set('hv_temp_patient_phone', '01012345678');  // Egyptian phone violation

  const mockLocalStorage = {
    get length() { return localStoreMap.size; },
    key(i) { return Array.from(localStoreMap.keys())[i]; },
    getItem(k) { return localStoreMap.get(k); },
    removeItem(k) { localStoreMap.delete(k); }
  };

  const engine = new DeviceCompatibility({
    window: { localStorage: mockLocalStorage, sessionStorage: { length: 0 } }
  });

  const audit = engine.auditStorageIsolation();

  assert.strictEqual(audit.secure, false);
  assert.strictEqual(audit.violationsCount, 2);
  assert.strictEqual(audit.violations[0].key, 'hv_temp_patient_nid');
  assert.strictEqual(audit.violations[1].key, 'hv_temp_patient_phone');

  // Verify auto-purge occurred
  assert.strictEqual(localStoreMap.has('hv_temp_patient_nid'), false);
  assert.strictEqual(localStoreMap.has('hv_temp_patient_phone'), false);
  assert.strictEqual(localStoreMap.has('hv_theme'), true); // Non-sensitive key preserved
});

// ==============================================================================
// 4. MULTI-TENANT MOBILE CLINICAL WORKSTATION SESSION PURGE
// ==============================================================================
test('MOBILE SECURITY 4: purgeDeviceSession() purges storage and sensitive inputs for shared clinic devices', () => {
  const fields = [
    { id: 'txtPassword', type: 'password', value: 'secret123' },
    { id: 'txtOtp', type: 'text', value: '456789' },
    { id: 'txtNid', type: 'text', value: '29801011234567' },
    { id: 'btnSubmit', type: 'button', value: 'تأكيد' }
  ];

  const mockDoc = {
    querySelectorAll: () => fields
  };

  const engine = new DeviceCompatibility({
    document: mockDoc,
    window: { localStorage: { length: 0 }, sessionStorage: { length: 0 } }
  });

  const res = engine.purgeDeviceSession();
  assert.strictEqual(res.success, true);
  assert.strictEqual(fields[0].value, '');
  assert.strictEqual(fields[1].value, '');
  assert.strictEqual(fields[2].value, '');
  assert.strictEqual(fields[3].value, 'تأكيد'); // Action button text untouched
});

// ==============================================================================
// 5. THIRD-PARTY COOKIE & PARTITIONING COMPATIBILITY (SAFARI ITP & SAMSUNG)
// ==============================================================================
test('MOBILE SECURITY 5: App avoids third-party tracking cookies under Safari ITP and Samsung Anti-Tracking', () => {
  const indexHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'index.html'), 'utf8');

  // Check that no third-party tracking scripts or cookie-reliant trackers are loaded
  assert.doesNotMatch(indexHtml, /google-analytics\.com\/analytics\.js/, 'No legacy third-party cookie trackers');
  assert.doesNotMatch(indexHtml, /connect\.facebook\.net/, 'No Facebook pixel tracking cookies');
  assert.doesNotMatch(indexHtml, /hotjar\.com/, 'No Hotjar recording scripts');
});

// ==============================================================================
// 6. CLICKJACKING & MOBILE IFRAME FRAMING DEFENSE (CSP & X-FRAME-OPTIONS)
// ==============================================================================
test('MOBILE SECURITY 6: Validates framing defense headers across mobile browsers', () => {
  const serverJs = fs.readFileSync(path.join(PROJECT_ROOT, 'backend', 'server.js'), 'utf8');
  const firebaseJson = fs.readFileSync(path.join(PROJECT_ROOT, 'firebase.json'), 'utf8');

  assert.ok(
    serverJs.includes("X-Frame-Options") || serverJs.includes("frame-ancestors"),
    'backend/server.js must define framing defense headers'
  );
  assert.ok(
    firebaseJson.includes("frame-src") || firebaseJson.includes("X-Frame-Options"),
    'firebase.json must enforce frame boundaries'
  );
});

// ==============================================================================
// 7. WINDOW CONTROLLER BINDINGS IN APP/APP.JS
// ==============================================================================
test('MOBILE SECURITY 7: app/app.js exposes security helpers on window', () => {
  const appJs = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'app.js'), 'utf8');

  assert.ok(appJs.includes('window.protectMobileSensitiveInputs = protectMobileSensitiveInputs;'), 'app.js must expose protectMobileSensitiveInputs');
  assert.ok(appJs.includes('window.purgeDeviceSession = purgeDeviceSession;'), 'app.js must expose purgeDeviceSession');
});

// ==============================================================================
// 8. ZERO-PHI INVARIANCE IN MOBILE PRIVACY OVERLAYS
// ==============================================================================
test('MOBILE SECURITY 8: Zero-PHI invariance across mobile privacy screen curtain and overlays', () => {
  const deviceCompatibilityJs = fs.readFileSync(path.join(PROJECT_ROOT, 'app', 'modules', 'core', 'device-compatibility.js'), 'utf8');

  // Search inside curtain template for prohibited patterns
  assert.doesNotMatch(deviceCompatibilityJs, /\b2\d{13}\b/, 'Zero National IDs in mobile compatibility code');
  assert.doesNotMatch(deviceCompatibilityJs, /\b01[0125]\d{8}\b/, 'Zero unredacted phone numbers in mobile compatibility code');
});
