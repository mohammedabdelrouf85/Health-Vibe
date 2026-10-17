/**
 * Health Vibe AI - Cross-Browser & Device QA: UI Binding, Loading States & Error Handling Test Suite
 * File: tests/cross_browser_device_ui_binding_and_error_handling.test.js
 * 
 * Verifies:
 * 1. Backend Telemetry Ingestion (POST /api/device/telemetry) & Recommendations.
 * 2. Zero-PHI payload scrubbing (National ID, Phone, Email).
 * 3. UI Loading States & Compatibility Toast Notifications.
 * 4. Offline Detection, Offline Queueing & Online Flush.
 * 5. Network Failure Fallback Resilience (HTTP 500 / timeout).
 * 6. Interactive Device Compatibility Diagnostics Dialog/Drawer DOM rendering.
 * 7. Window Controller Bindings in app.js.
 */

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const {
  DeviceCompatibilityService,
  defaultDeviceCompatibilityService,
  BROWSER_ENGINES,
  DEVICE_TIERS
} = require('../backend/device-compatibility-service');

const DeviceCompatibilityEngine = require('../app/modules/core/device-compatibility');

test('DEVICE UI 1: Backend service processes telemetry and returns browser-specific optimizations', () => {
  const service = new DeviceCompatibilityService();

  // Test Samsung Internet payload
  const samsungRes = service.recordTelemetry({
    engine: BROWSER_ENGINES.SAMSUNG_INTERNET,
    browserName: 'Samsung Internet 24.0',
    deviceTier: DEVICE_TIERS.MIDRANGE,
    isLowPowerMode: false,
    connectionType: '4g',
    screenWidth: 384,
    screenHeight: 854
  });

  assert.strictEqual(samsungRes.success, true);
  assert.strictEqual(samsungRes.optimizations.applyForcedColorAdjustNone, true);
  assert.ok(samsungRes.recommendations.some(r => r.code === 'SAMSUNG_DARK_MODE_FIX'));

  // Test iOS Safari payload
  const safariRes = service.recordTelemetry({
    engine: BROWSER_ENGINES.SAFARI,
    browserName: 'Mobile Safari 17.0',
    deviceTier: DEVICE_TIERS.FLAGSHIP,
    isIOS: true,
    screenWidth: 390,
    screenHeight: 844
  });

  assert.strictEqual(safariRes.success, true);
  assert.strictEqual(safariRes.optimizations.enforceMinFontSize16px, true);
  assert.ok(safariRes.recommendations.some(r => r.code === 'SAFARI_IOS_ZOOM_FIX'));

  // Test Budget Phone payload
  const budgetRes = service.recordTelemetry({
    engine: BROWSER_ENGINES.CHROME,
    browserName: 'Chrome Mobile 120.0',
    deviceTier: DEVICE_TIERS.BUDGET,
    connectionType: '3g',
    rtt: 650,
    screenWidth: 360,
    screenHeight: 800
  });

  assert.strictEqual(budgetRes.success, true);
  assert.strictEqual(budgetRes.optimizations.disableBackdropFilter, true);
  assert.strictEqual(budgetRes.optimizations.lowPowerModeActive, true);
  assert.ok(budgetRes.recommendations.some(r => r.code === 'LOW_BANDWIDTH_BUDGET_ADAPTATION'));
});

test('DEVICE UI 2: Zero-PHI scrubbing protects telemetry payloads from accidental PII leaks', () => {
  const service = new DeviceCompatibilityService();

  const taintedPayload = {
    engine: BROWSER_ENGINES.CHROME,
    browserName: 'Chrome 122.0',
    userNote: 'Patient NID: 29812250102345, Phone: 01012345678, Email: patient.ahmed@example.com'
  };

  const scrubbed = service.scrubPayload(taintedPayload);
  assert.strictEqual(scrubbed.userNote.includes('29812250102345'), false);
  assert.strictEqual(scrubbed.userNote.includes('01012345678'), false);
  assert.strictEqual(scrubbed.userNote.includes('patient.ahmed@example.com'), false);
  assert.ok(scrubbed.userNote.includes('[SCRUBBED_NID]'));
  assert.ok(scrubbed.userNote.includes('[SCRUBBED_PHONE]'));
  assert.ok(scrubbed.userNote.includes('[SCRUBBED_EMAIL]'));
});

test('DEVICE UI 3: showToast() and hideToast() control compatibility feedback banner', () => {
  let createdElement = null;
  const mockDoc = {
    getElementById: (id) => (createdElement && createdElement.id === id ? createdElement : null),
    createElement: (tag) => {
      createdElement = {
        tagName: tag,
        id: '',
        className: '',
        innerHTML: '',
        classList: {
          add: function(cls) { if (!this.classes.includes(cls)) this.classes.push(cls); },
          remove: function(cls) { this.classes = this.classes.filter(c => c !== cls); },
          contains: function(cls) { return this.classes.includes(cls); },
          classes: []
        },
        setAttribute: function(name, val) { this[name] = val; }
      };
      return createdElement;
    },
    body: {
      appendChild: (el) => { createdElement = el; }
    }
  };

  const engine = new DeviceCompatibilityEngine({ document: mockDoc });

  // Show loading toast
  const toast = engine.showToast('جارٍ فحص التوافقية...', 'loading', 0);
  assert.ok(toast);
  assert.ok(toast.className.includes('hv-device-toast'));
  assert.ok(toast.className.includes('active'));
  assert.ok(toast.className.includes('toast-loading'));
  assert.ok(toast.innerHTML.includes('hv-device-spinner'));

  // Show success toast
  engine.showToast('تم التوافق بنجاح', 'success', 0);
  assert.ok(toast.className.includes('toast-success'));
  assert.ok(toast.innerHTML.includes('تم التوافق بنجاح'));

  // Hide toast
  engine.hideToast();
  assert.strictEqual(toast.classList.contains('active'), false);
});

test('DEVICE UI 4: Offline detection queues telemetry and shows offline fallback banner', async () => {
  const mockNav = {
    userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A536B) AppleWebKit/537.36 SamsungBrowser/23.0',
    onLine: false,
    hardwareConcurrency: 8
  };

  let toastMessage = '';
  let toastType = '';
  const mockDoc = {
    body: { classList: { add: () => {}, remove: () => {} } },
    getElementById: () => null,
    createElement: () => ({
      setAttribute: () => {},
      classList: { add: () => {}, remove: () => {} },
      innerHTML: ''
    })
  };

  const engine = new DeviceCompatibilityEngine({ navigator: mockNav, document: mockDoc });
  engine.showToast = (msg, type) => {
    toastMessage = msg;
    toastType = type;
  };

  const res = await engine.syncDeviceTelemetry();
  assert.strictEqual(res.success, true);
  assert.strictEqual(res.offline, true);
  assert.strictEqual(engine.syncState, 'OFFLINE');
  assert.strictEqual(engine._offlineQueue.length, 1);
  assert.strictEqual(toastType, 'offline');
  assert.ok(toastMessage.includes('أنت في وضع عدم الاتصال'));
});

test('DEVICE UI 5: flushOfflineQueue() synchronizes queued telemetry upon reconnecting', async () => {
  const mockNav = {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    onLine: true,
    hardwareConcurrency: 6
  };

  const engine = new DeviceCompatibilityEngine({ navigator: mockNav });
  engine._offlineQueue = [{ engine: 'safari_webkit', queuedAt: Date.now() }];

  let syncCalled = false;
  engine.syncDeviceTelemetry = async () => {
    syncCalled = true;
    return { success: true, state: 'SYNCED' };
  };

  const flushRes = await engine.flushOfflineQueue();
  assert.strictEqual(flushRes.flushed, 1);
  assert.strictEqual(syncCalled, true);
  assert.strictEqual(engine._offlineQueue.length, 0);
});

test('DEVICE UI 6: Network error/timeout triggers FALLBACK state without crashing', async () => {
  const mockNav = {
    userAgent: 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
    onLine: true
  };

  const mockWin = {
    fetch: async () => {
      throw new Error('Connection refused (net::ERR_CONNECTION_REFUSED)');
    }
  };

  let toastMessage = '';
  let toastType = '';
  const engine = new DeviceCompatibilityEngine({ navigator: mockNav, window: mockWin });
  engine.showToast = (msg, type) => {
    toastMessage = msg;
    toastType = type;
  };

  const res = await engine.syncDeviceTelemetry('http://127.0.0.1:9999');
  assert.strictEqual(res.success, false);
  assert.strictEqual(res.fallback, true);
  assert.strictEqual(engine.syncState, 'FALLBACK');
  assert.strictEqual(toastType, 'warning');
  assert.ok(toastMessage.includes('تعذر الاتصال بالخادم'));
});

test('DEVICE UI 7: renderDeviceDiagnosticsModal() creates accessible dialog with device metrics', () => {
  let createdElement = null;
  const mockDoc = {
    getElementById: (id) => (createdElement && createdElement.id === id ? createdElement : null),
    createElement: (tag) => {
      createdElement = {
        tagName: tag,
        id: '',
        className: '',
        innerHTML: '',
        classList: {
          add: function(cls) { if (!this.classes.includes(cls)) this.classes.push(cls); },
          remove: function(cls) { this.classes = this.classes.filter(c => c !== cls); },
          contains: function(cls) { return this.classes.includes(cls); },
          classes: []
        },
        setAttribute: function(name, val) { this[name] = val; },
        querySelector: () => ({ addEventListener: () => {} }),
        querySelectorAll: () => [],
        addEventListener: () => {}
      };
      return createdElement;
    },
    body: {
      appendChild: (el) => { createdElement = el; }
    }
  };

  const mockNav = {
    userAgent: 'Mozilla/5.0 (Linux; Android 10; SM-A205F) AppleWebKit/537.36 SamsungBrowser/22.0 Mobile Safari/537.36',
    hardwareConcurrency: 8
  };

  const engine = new DeviceCompatibilityEngine({ document: mockDoc, navigator: mockNav });
  const modal = engine.renderDeviceDiagnosticsModal();

  assert.ok(modal);
  assert.strictEqual(modal.id, 'hvDeviceDiagnosticsModal');
  assert.strictEqual(modal['aria-modal'], 'true');
  assert.strictEqual(modal.role, 'dialog');
  assert.ok(modal.innerHTML.includes('فحص توافقية المتصفح والهاتف'));
  assert.ok(modal.innerHTML.includes('Samsung Internet'));
  assert.ok(modal.classList.contains('active'));

  // Close modal
  engine.closeDeviceDiagnosticsModal();
  assert.strictEqual(modal.classList.contains('active'), false);
});

test('DEVICE UI 8: app/app.js binds UI and telemetry controller methods to window', () => {
  const appJsPath = path.resolve(__dirname, '../app/app.js');
  const appJsContent = fs.readFileSync(appJsPath, 'utf8');

  assert.ok(appJsContent.includes('window.syncDeviceCompatibilityTelemetry = syncDeviceCompatibilityTelemetry;'));
  assert.ok(appJsContent.includes('window.showDeviceDiagnosticsModal = showDeviceDiagnosticsModal;'));
  assert.ok(appJsContent.includes('window.closeDeviceDiagnosticsModal = closeDeviceDiagnosticsModal;'));
});

test('DEVICE UI 9: app/styles.css provides styling for toast, modal and loading spinner', () => {
  const cssPath = path.resolve(__dirname, '../app/styles.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');

  assert.ok(cssContent.includes('.hv-device-toast'));
  assert.ok(cssContent.includes('.hv-device-spinner'));
  assert.ok(cssContent.includes('.hv-device-modal-overlay'));
  assert.ok(cssContent.includes('.hv-device-modal-card'));
  assert.ok(cssContent.includes('@keyframes hvSpin'));
});
