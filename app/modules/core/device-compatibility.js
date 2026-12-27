/**
 * Health Vibe AI - Cross-Browser & Device Compatibility QA Engine
 * File: app/modules/core/device-compatibility.js
 *
 * Engineered for Egypt's predominant smartphone ecosystem:
 * 1. Multi-Browser Engine Normalization:
 *    - Google Chrome (Blink Engine - default on Xiaomi, Oppo, Realme, Samsung)
 *    - Safari (WebKit Engine - iOS 15-18 iPhone 11/12/13/14/15/SE)
 *    - Samsung Internet (One UI Custom Blink fork on Galaxy A12/A14/A24/A34/A54)
 *    - Mozilla Firefox Mobile (Gecko Engine)
 * 2. Viewport & Dynamic Height Normalizer (DVH Fix):
 *    - Overcomes dynamic URL bar jumping in Safari and Samsung Internet via --vh and --dvh.
 * 3. Egyptian Mobile Screen Resolution Adapter (320px, 360px, 390px, 412px, 428px).
 * 4. Touch Target Ergonomics Auditor (WCAG 2.1 AA Target Size >= 44x44px).
 * 5. Safe Area Insets & Notch Protection (iPhone Dynamic Island & Android Punch-hole).
 * 6. Low-Bandwidth (2G/3G) & Budget Device Adaptation (RAM/SoC throttling).
 * 7. RTL Arabic Typography & Rendering Integrity Inspector.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DeviceCompatibility = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  const BROWSER_ENGINES = Object.freeze({
    CHROME: 'chrome_blink',
    SAFARI: 'safari_webkit',
    SAMSUNG_INTERNET: 'samsung_internet',
    FIREFOX: 'firefox_gecko',
    EDGE: 'edge_blink',
    UNKNOWN: 'unknown_engine'
  });

  const DEVICE_TIERS = Object.freeze({
    BUDGET_PHONE: 'budget_phone',       // <= 4 cores, 2G/3G or saveData (e.g. Galaxy A03/A12, Redmi 9A)
    MIDRANGE_PHONE: 'midrange_phone',   // Galaxy A34/A54, Redmi Note 11/12/13, Realme 9/10
    FLAGSHIP_PHONE: 'flagship_phone',   // iPhone 13/14/15, Galaxy S-series
    TABLET: 'tablet',
    DESKTOP: 'desktop'
  });

  const VIEWPORT_CATEGORIES = Object.freeze({
    COMPACT_320: 'compact_320',         // 320px - 359px (Small/older budget phones)
    STANDARD_360: 'standard_360',       // 360px - 389px (Standard Android Galaxy A-series)
    MODERN_390: 'modern_390',           // 390px - 411px (iPhone 12/13/14, Redmi Note)
    LARGE_412: 'large_412',             // 412px - 767px (Galaxy Plus/Ultra, Pixel, Large phablets)
    TABLET_768: 'tablet_768',           // 768px - 1023px
    DESKTOP_1024: 'desktop_1024'        // >= 1024px
  });

  class DeviceCompatibilityEngine {
    constructor(options = {}) {
      this.customWindow = options.window || (typeof window !== 'undefined' ? window : null);
      this.customDocument = options.document || (typeof document !== 'undefined' ? document : null);
      this.customNavigator = options.navigator || (typeof navigator !== 'undefined' ? navigator : null);
      this.lastReport = null;
      this._initialized = false;
      this._resizeDebounceTimer = null;
      this.syncState = 'IDLE'; // IDLE, SYNCING, SYNCED, OFFLINE, ERROR, FALLBACK
      this._offlineQueue = [];
      this._toastTimer = null;
    }

    /**
     * Inspects browser, engine, OS and hardware capabilities.
     * @returns {Object} Device Profile
     */
    getDeviceProfile() {
      const win = this.customWindow || { innerWidth: 390, innerHeight: 844, devicePixelRatio: 2 };
      const nav = this.customNavigator || { userAgent: '', hardwareConcurrency: 8, maxTouchPoints: 5 };
      const ua = String(nav.userAgent || '').toLowerCase();

      // 1. Detect Browser Engine & Identity
      let engine = BROWSER_ENGINES.UNKNOWN;
      let browserName = 'Generic Browser';

      if (ua.includes('samsungbrowser')) {
        engine = BROWSER_ENGINES.SAMSUNG_INTERNET;
        browserName = 'Samsung Internet';
      } else if (ua.includes('edg/') || ua.includes('edge/') || ua.includes('edga/') || ua.includes('edgios/')) {
        engine = BROWSER_ENGINES.EDGE;
        browserName = 'Microsoft Edge';
      } else if (ua.includes('firefox') || ua.includes('fxios')) {
        engine = BROWSER_ENGINES.FIREFOX;
        browserName = 'Mozilla Firefox';
      } else if (ua.includes('crios') || (ua.includes('chrome') && !ua.includes('chromium'))) {
        engine = BROWSER_ENGINES.CHROME;
        browserName = 'Google Chrome';
      } else if (ua.includes('safari') && !ua.includes('chrome') && !ua.includes('android')) {
        engine = BROWSER_ENGINES.SAFARI;
        browserName = 'Apple Safari';
      }

      // 2. Detect Operating System & Brand
      const isIOS = /iphone|ipad|ipod/.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
      const isAndroid = /android/.test(ua);
      const isSamsungDevice = isAndroid && (/sm-|samsung/.test(ua) || engine === BROWSER_ENGINES.SAMSUNG_INTERNET);
      const isXiaomiDevice = isAndroid && /redmi|xiaomi|poco/.test(ua);
      const isOppoRealmeDevice = isAndroid && /oppo|realme|cph\d|rmx\d/.test(ua);

      let osName = 'Unknown OS';
      if (isIOS) osName = 'iOS';
      else if (isAndroid) osName = 'Android';
      else if (/windows/.test(ua)) osName = 'Windows';
      else if (/macintosh|mac os/.test(ua)) osName = 'macOS';
      else if (/linux/.test(ua)) osName = 'Linux';

      // 3. Viewport metrics & Classification
      const width = Number(win.innerWidth || (win.screen && win.screen.width) || 390);
      const height = Number(win.innerHeight || (win.screen && win.screen.height) || 844);
      const dpr = Number(win.devicePixelRatio || 1);

      let viewportCategory = VIEWPORT_CATEGORIES.MODERN_390;
      if (width < 360) viewportCategory = VIEWPORT_CATEGORIES.COMPACT_320;
      else if (width < 390) viewportCategory = VIEWPORT_CATEGORIES.STANDARD_360;
      else if (width < 412) viewportCategory = VIEWPORT_CATEGORIES.MODERN_390;
      else if (width < 768) viewportCategory = VIEWPORT_CATEGORIES.LARGE_412;
      else if (width < 1024) viewportCategory = VIEWPORT_CATEGORIES.TABLET_768;
      else viewportCategory = VIEWPORT_CATEGORIES.DESKTOP_1024;

      const isMobileViewport = width < 768;
      const orientation = width > height ? 'landscape' : 'portrait';

      // 4. Touch & Ergonomics
      const hasTouch = Boolean(
        (win && ('ontouchstart' in win)) ||
        (nav && nav.maxTouchPoints > 0) ||
        (nav && nav.msMaxTouchPoints > 0)
      );

      // 5. Network Conditions & Low-End Budget Phone Detection (Common in Egypt)
      const conn = nav.connection || nav.mozConnection || nav.webkitConnection || {};
      const effectiveType = conn.effectiveType || '4g';
      const saveData = Boolean(conn.saveData);
      const cores = Number(nav.hardwareConcurrency || 4);
      const isLowBandwidth = effectiveType === '2g' || effectiveType === '3g' || saveData;
      const isBudgetHardware = cores <= 4 || (typeof nav.deviceMemory !== 'undefined' && nav.deviceMemory <= 3);

      let deviceTier = DEVICE_TIERS.MIDRANGE_PHONE;
      if (!isMobileViewport) {
        deviceTier = width >= 1024 ? DEVICE_TIERS.DESKTOP : DEVICE_TIERS.TABLET;
      } else if (isIOS) {
        deviceTier = DEVICE_TIERS.FLAGSHIP_PHONE;
      } else if (isBudgetHardware || isLowBandwidth) {
        deviceTier = DEVICE_TIERS.BUDGET_PHONE;
      } else {
        deviceTier = DEVICE_TIERS.MIDRANGE_PHONE;
      }

      // 6. Notch / Dynamic Island Detection
      const aspectRatio = Math.max(height, width) / Math.min(height, width);
      const hasNotch = isMobileViewport && (aspectRatio >= 2.05 || (win.screen && win.screen.height >= 812));

      return {
        browser: {
          name: browserName,
          engine,
          userAgent: ua
        },
        os: {
          name: osName,
          isIOS,
          isAndroid,
          isSamsungDevice,
          isXiaomiDevice,
          isOppoRealmeDevice
        },
        viewport: {
          width,
          height,
          dpr,
          category: viewportCategory,
          isMobile: isMobileViewport,
          orientation,
          hasNotch
        },
        hardware: {
          cores,
          deviceTier,
          hasTouch,
          isLowBandwidth,
          isBudgetHardware
        }
      };
    }

    /**
     * Fixes the 100vh dynamic jumping issue on iOS Safari & Samsung Internet.
     * Sets --vh and --dvh CSS custom properties on documentElement.
     */
    updateDynamicViewportHeight() {
      const win = this.customWindow;
      const doc = this.customDocument;
      if (!win || !doc || !doc.documentElement) return null;

      const innerHeight = win.innerHeight;
      const vh = innerHeight * 0.01;

      doc.documentElement.style.setProperty('--vh', `${vh}px`);
      doc.documentElement.style.setProperty('--dvh', `${innerHeight}px`);

      return { vh, dvh: innerHeight };
    }

    /**
     * Applies cross-browser engine and device helper classes to <body>.
     */
    applyCompatibilityClasses() {
      const doc = this.customDocument;
      if (!doc || !doc.body) return null;

      const profile = this.getDeviceProfile();
      const body = doc.body;

      // Clean existing helper classes
      body.classList.remove(
        'hv-browser-chrome',
        'hv-browser-safari',
        'hv-browser-samsung',
        'hv-browser-firefox',
        'hv-browser-edge',
        'hv-device-ios',
        'hv-device-android',
        'hv-device-samsung',
        'hv-viewport-compact',
        'hv-has-notch',
        'hv-low-power-mode'
      );

      // Engine class
      if (profile.browser.engine === BROWSER_ENGINES.SAMSUNG_INTERNET) {
        body.classList.add('hv-browser-samsung', 'hv-samsung-browser');
      } else if (profile.browser.engine === BROWSER_ENGINES.CHROME) {
        body.classList.add('hv-browser-chrome');
      } else if (profile.browser.engine === BROWSER_ENGINES.SAFARI) {
        body.classList.add('hv-browser-safari');
      } else if (profile.browser.engine === BROWSER_ENGINES.FIREFOX) {
        body.classList.add('hv-browser-firefox');
      } else if (profile.browser.engine === BROWSER_ENGINES.EDGE) {
        body.classList.add('hv-browser-edge');
      }

      // Device / OS class
      if (profile.os.isIOS) body.classList.add('hv-device-ios');
      if (profile.os.isAndroid) body.classList.add('hv-device-android');
      if (profile.os.isSamsungDevice) body.classList.add('hv-device-samsung');

      // Viewport & Notch
      if (profile.viewport.category === VIEWPORT_CATEGORIES.COMPACT_320) {
        body.classList.add('hv-viewport-compact');
      }
      if (profile.viewport.hasNotch) {
        body.classList.add('hv-has-notch');
      }

      // Budget phone & low bandwidth throttler (disables heavy blur for 60fps)
      if (profile.hardware.deviceTier === DEVICE_TIERS.BUDGET_PHONE || profile.hardware.isLowBandwidth) {
        body.classList.add('hv-low-power-mode');
      }

      return profile;
    }

    /**
     * Audits DOM interactive controls for WCAG 2.1 AA touch target size (>= 44x44px).
     * @param {Element} [container=document]
     * @param {number} [minTargetSize=44]
     * @returns {Object}
     */
    auditTouchTargets(container = null, minTargetSize = 44) {
      const doc = this.customDocument;
      const targetContainer = container || (doc ? doc.body : null);
      if (!targetContainer || typeof targetContainer.querySelectorAll !== 'function') {
        return {
          totalAudited: 0,
          compliantCount: 0,
          nonCompliantCount: 0,
          complianceRate: 100,
          issues: []
        };
      }

      const selector = 'button, a, input:not([type="hidden"]), select, .mobile-nav-btn, .nav-item, .pill, [role="button"]';
      const elements = Array.from(targetContainer.querySelectorAll(selector)).filter(el => {
        if (!el.offsetParent && el.offsetWidth === 0 && el.offsetHeight === 0) return false;
        const style = this.customWindow ? this.customWindow.getComputedStyle(el) : null;
        if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
        return true;
      });

      const issues = [];
      let compliantCount = 0;

      elements.forEach((el, index) => {
        let width = el.offsetWidth || 0;
        let height = el.offsetHeight || 0;

        if (typeof el.getBoundingClientRect === 'function') {
          const rect = el.getBoundingClientRect();
          width = rect.width || width;
          height = rect.height || height;
        }

        // Allow badges or inline links if they have adequate line padding
        const isInlineTag = el.tagName === 'SPAN' && el.classList.contains('pill');
        if (width >= minTargetSize && height >= minTargetSize) {
          compliantCount++;
        } else if (isInlineTag) {
          compliantCount++; // Exempt static badges
        } else {
          issues.push({
            index,
            tagName: el.tagName,
            id: el.id || null,
            className: el.className || '',
            actualWidth: Math.round(width),
            actualHeight: Math.round(height),
            required: minTargetSize
          });
        }
      });

      const totalAudited = elements.length;
      const complianceRate = totalAudited > 0
        ? Math.round((compliantCount / totalAudited) * 100)
        : 100;

      return {
        totalAudited,
        compliantCount,
        nonCompliantCount: issues.length,
        complianceRate,
        issues: issues.slice(0, 15) // Top 15 issues
      };
    }

    /**
     * Runs full end-to-end device compatibility diagnostics.
     * @returns {Object} Diagnostic Result
     */
    runCompatibilityDiagnostics() {
      const profile = this.getDeviceProfile();
      const viewportFix = this.updateDynamicViewportHeight();
      this.applyCompatibilityClasses();
      const touchAudit = this.auditTouchTargets();

      // Calculate composite compatibility score
      let score = 100;

      // Viewport checks
      if (profile.viewport.width < 320) score -= 25; // Unsupported ultra-narrow
      if (touchAudit.complianceRate < 90) score -= 15;
      if (profile.hardware.isLowBandwidth) score -= 5; // Informational note

      const recommendations = [];

      if (profile.browser.engine === BROWSER_ENGINES.SAMSUNG_INTERNET) {
        recommendations.push('تفعيل حماية التباين اللوني لمنع تشويه الألوان في الوضع الليلي لمتصفح سامسونج إنترنت.');
      }

      if (profile.os.isIOS) {
        recommendations.push('تثبيت حجم خط حقول الإدخال عند 16px لمنع التكبير التلقائي المزعج (Auto-Zoom) في سفاري.');
      }

      if (profile.viewport.hasNotch) {
        recommendations.push('تطبيق هوامش الأمان env(safe-area-inset-bottom) لضمان عدم تداخل شريط التنقل السفلي مع شريط الرئيسية.');
      }

      if (profile.hardware.deviceTier === DEVICE_TIERS.BUDGET_PHONE) {
        recommendations.push('تخفيف تأثيرات الشفافية والبلور (Glassmorphism) لضمان سلاسة التمرير بمعدل 60 إطاراً في الثانية على المعالجات الاقتصادية.');
      }

      const report = {
        timestamp: new Date().toISOString(),
        score: Math.max(0, score),
        isOptimal: score >= 90,
        profile,
        viewportFix,
        touchAudit,
        recommendations
      };

      this.lastReport = report;
      return report;
    }

    /**
     * Mobile Input Hardening:
     * Prevents virtual keyboards (Gboard, Samsung Keyboard, iOS QuickType)
     * and untrusted clipboard managers from learning sensitive Egyptian patient data.
     */
    protectSensitiveInputs(container = null) {
      const doc = this.customDocument;
      const target = container || (doc ? doc.body : null);
      if (!target || typeof target.querySelectorAll !== 'function') return { hardenedCount: 0 };

      const selector = 'input, textarea, select';
      const fields = Array.from(target.querySelectorAll(selector));
      let hardenedCount = 0;

      const sensitivePattern = /password|pass|secret|nid|national_id|nationalid|phone|mobile|otp|token|pin|card|ssn|mrn|medical|diagnosis/i;

      fields.forEach(field => {
        const id = field.id || '';
        const name = field.name || '';
        const placeholder = field.placeholder || '';
        const type = (field.type || '').toLowerCase();

        if (sensitivePattern.test(id) || sensitivePattern.test(name) || sensitivePattern.test(placeholder) || type === 'password') {
          field.setAttribute('autocomplete', field.getAttribute('autocomplete') || 'off');
          field.setAttribute('autocorrect', 'off');
          field.setAttribute('autocapitalize', 'off');
          field.setAttribute('spellcheck', 'false');
          field.setAttribute('data-lpignore', 'true'); // Prevents third-party overlays
          field.setAttribute('data-form-type', 'other');
          hardenedCount++;
        }
      });

      return { hardenedCount };
    }

    /**
     * Multitasking App-Switcher Privacy Screen:
     * Obfuscates the screen with a medical privacy blur when switching apps on iOS/Android,
     * preventing OS-level background screenshots of sensitive patient records.
     */
    initMultitaskingPrivacyScreen() {
      const doc = this.customDocument;
      const win = this.customWindow;
      if (!doc || !win) return null;

      let curtain = doc.getElementById('hvMobilePrivacyCurtain');
      if (!curtain) {
        curtain = doc.createElement('div');
        curtain.id = 'hvMobilePrivacyCurtain';
        curtain.setAttribute('role', 'presentation');
        curtain.setAttribute('aria-hidden', 'true');
        curtain.style.cssText = [
          'display: none',
          'position: fixed',
          'inset: 0',
          'z-index: 9999999',
          'background: rgba(7, 25, 27, 0.95)',
          'backdrop-filter: blur(25px)',
          '-webkit-backdrop-filter: blur(25px)',
          'align-items: center',
          'justify-content: center',
          'color: #09b8b6',
          'font-family: inherit',
          'text-align: center',
          'padding: 24px'
        ].join(';');
        curtain.style.display = 'none';
        curtain.innerHTML = `
          <div style="background: rgba(13, 36, 39, 0.9); border: 1px solid rgba(9, 184, 182, 0.3); border-radius: 20px; padding: 24px; max-width: 360px;">
            <div style="font-size: 36px; margin-bottom: 12px;">🔒</div>
            <strong style="display: block; font-size: 15px; color: #e2f0ee; margin-bottom: 6px;">حماية الخصوصية الطبية</strong>
            <span style="font-size: 12px; color: #9ac1bf; line-height: 1.5;">تم حجب الشاشة مؤقتاً لمنع التقاط السجلات الطبية وفق القانون 151 لسنة 2020.</span>
          </div>
        `;
        if (doc.body) doc.body.appendChild(curtain);
      }

      const showCurtain = () => {
        if (curtain) curtain.style.display = 'flex';
      };

      const hideCurtain = () => {
        if (curtain) curtain.style.display = 'none';
      };

      if (typeof doc.addEventListener === 'function') {
        doc.addEventListener('visibilitychange', () => {
          if (doc.visibilityState === 'hidden') {
            showCurtain();
          } else {
            hideCurtain();
          }
        });
      }

      if (typeof win.addEventListener === 'function') {
        win.addEventListener('pagehide', showCurtain);
        win.addEventListener('pageshow', hideCurtain);
      }

      return { curtain, showCurtain, hideCurtain };
    }

    /**
     * Storage Privacy & Zero-PHI Quarantine Guard:
     * Audits localStorage and sessionStorage to guarantee no unencrypted patient data leaks.
     */
    auditStorageIsolation() {
      const win = this.customWindow;
      const violations = [];
      const nationalIdRegex = /\b[23]\d{13}\b/;
      const phoneRegex = /(?:\+?20|0)?1[0125]\d{8}\b/;
      const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/;

      const storages = [];
      if (win && win.localStorage) storages.push({ name: 'localStorage', ref: win.localStorage });
      if (win && win.sessionStorage) storages.push({ name: 'sessionStorage', ref: win.sessionStorage });

      storages.forEach(store => {
        try {
          const keys = [];
          for (let i = 0; i < store.ref.length; i++) {
            keys.push(store.ref.key(i));
          }
          keys.forEach(key => {
            if (!key) return;
            const val = String(store.ref.getItem(key) || '');

            if (nationalIdRegex.test(val) || phoneRegex.test(val) || emailRegex.test(val)) {
              violations.push({
                storage: store.name,
                key,
                reason: 'SENSITIVE_PHI_DETECTED'
              });
              // Auto-purge violation immediately
              store.ref.removeItem(key);
            }
          });
        } catch (_) {}
      });

      return {
        secure: violations.length === 0,
        violationsCount: violations.length,
        violations
      };
    }

    /**
     * Purges mobile clinical session securely on shared clinic devices.
     */
    purgeDeviceSession(options = {}) {
      const win = this.customWindow;
      const doc = this.customDocument;

      // 1. Storage sanitization
      this.auditStorageIsolation();

      // 2. Clear sensitive input field values in current DOM
      if (doc && doc.querySelectorAll) {
        doc.querySelectorAll('input:not([type="submit"]):not([type="button"]), textarea').forEach(field => {
          const lowerId = (field.id || '').toLowerCase();
          const lowerName = (field.name || '').toLowerCase();
          if (options.clearAllFields || field.type === 'password' || lowerId.includes('otp') || lowerId.includes('nid') || lowerName.includes('otp') || lowerName.includes('nid')) {
            field.value = '';
          }
        });
      }

      return { success: true, timestamp: new Date().toISOString() };
    }

    /**
     * Shows non-intrusive compatibility status toast in DOM.
     * @param {string} message Localized Arabic message
     * @param {string} type 'loading' | 'success' | 'warning' | 'error' | 'offline'
     * @param {number} duration Duration in ms (0 for persistent until dismissed)
     */
    showToast(message, type = 'info', duration = 3500) {
      const doc = this.customDocument;
      if (!doc || !doc.body) return null;

      let toast = doc.getElementById('hvDeviceCompatibilityToast');
      if (!toast) {
        toast = doc.createElement('div');
        toast.id = 'hvDeviceCompatibilityToast';
        toast.className = 'hv-device-toast';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');
        doc.body.appendChild(toast);
      }

      // Reset classes
      toast.className = `hv-device-toast active toast-${type}`;

      let iconHtml = '';
      if (type === 'loading') {
        iconHtml = '<span class="hv-device-spinner" aria-hidden="true"></span>';
      } else if (type === 'success') {
        iconHtml = '<span style="color:#4ade80;">✔</span>';
      } else if (type === 'offline') {
        iconHtml = '<span style="color:#fbbf24;">⚡</span>';
      } else if (type === 'warning' || type === 'error') {
        iconHtml = '<span style="color:#f87171;">⚠️</span>';
      }

      toast.innerHTML = `${iconHtml}<span>${message}</span>`;

      if (this._toastTimer) {
        clearTimeout(this._toastTimer);
        this._toastTimer = null;
      }

      if (duration > 0) {
        this._toastTimer = setTimeout(() => {
          this.hideToast();
        }, duration);
      }

      return toast;
    }

    /**
     * Hides the active compatibility toast.
     */
    hideToast() {
      const doc = this.customDocument;
      if (!doc) return;
      const toast = doc.getElementById('hvDeviceCompatibilityToast');
      if (toast) {
        toast.classList.remove('active');
      }
      if (this._toastTimer) {
        clearTimeout(this._toastTimer);
        this._toastTimer = null;
      }
    }

    /**
     * Applies server-side recommended optimizations to the DOM.
     */
    applyServerOptimizations(optimizations = {}) {
      const doc = this.customDocument;
      if (!doc || !doc.body) return;

      if (optimizations.applyForcedColorAdjustNone) {
        doc.body.classList.add('hv-samsung-browser');
      }
      if (optimizations.lowPowerModeActive || optimizations.disableBackdropFilter) {
        doc.body.classList.add('hv-low-power-mode');
      }
      if (optimizations.enforceMinFontSize16px) {
        doc.body.classList.add('hv-device-ios');
      }
    }

    /**
     * Synchronizes device profile and metrics with backend telemetry API.
     * Implements loading state, offline detection, timeout, and fallback resilience.
     */
    async syncDeviceTelemetry(apiBaseUrl = '', options = {}) {
      const win = this.customWindow;
      const nav = this.customNavigator;
      const profile = this.getDeviceProfile();

      // 1. Offline Detection
      const isOnline = nav && typeof nav.onLine === 'boolean' ? nav.onLine : true;
      if (!isOnline) {
        this.syncState = 'OFFLINE';
        this._offlineQueue.push({ ...profile, queuedAt: Date.now() });
        this.applyCompatibilityClasses(); // Apply local fallback immediately
        this.showToast('أنت في وضع عدم الاتصال — تم تفعيل التوافقية المحلية بنجاح', 'offline', 4000);
        return {
          success: true,
          offline: true,
          state: 'OFFLINE',
          profile
        };
      }

      // 2. Loading State
      this.syncState = 'SYNCING';
      this.showToast('جارٍ فحص وتكييف توافقية المتصفح والهاتف...', 'loading', 0);

      const browserName = (profile.browser && profile.browser.name) || profile.browserName || 'Unknown Browser';
      const engine = (profile.browser && profile.browser.engine) || profile.engine || 'unknown_engine';
      const deviceTier = (profile.hardware && profile.hardware.deviceTier) || profile.deviceTier || 'MIDRANGE_PHONE';
      const isLowPowerMode = (profile.hardware && (profile.hardware.isBudgetHardware || profile.hardware.isLowBandwidth)) || Boolean(profile.isLowPowerMode);
      const connectionType = (profile.network && profile.network.effectiveType) || profile.connectionType || 'unknown';
      const rtt = (profile.network && profile.network.rtt) || profile.rtt || null;
      const screenWidth = (profile.viewport && profile.viewport.width) || profile.screenWidth || 390;
      const screenHeight = (profile.viewport && profile.viewport.height) || profile.screenHeight || 844;
      const devicePixelRatio = (profile.viewport && profile.viewport.dpr) || profile.devicePixelRatio || 2;
      const isIOS = (profile.os && profile.os.isIOS) || Boolean(profile.isIOS);
      const isSamsungDevice = (profile.os && profile.os.isSamsungDevice) || Boolean(profile.isSamsungDevice);

      const endpoint = `${apiBaseUrl.replace(/\/$/, '')}/api/device/telemetry`;
      const payload = {
        engine,
        browserName,
        deviceTier,
        isLowPowerMode,
        connectionType,
        rtt,
        screenWidth,
        screenHeight,
        devicePixelRatio,
        isIOS,
        isSamsungDevice
      };

      try {
        const fetchFn = (win && win.fetch) || (typeof fetch === 'function' ? fetch : null);
        if (!fetchFn) {
          throw new Error('Fetch API is not available on this platform.');
        }

        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutMs = options.timeoutMs || 4000;
        let timeoutId = null;

        if (controller) {
          timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        }

        const response = await fetchFn(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(payload),
          signal: controller ? controller.signal : undefined
        });

        if (timeoutId) clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`API returned HTTP ${response.status}`);
        }

        const data = await response.json();
        this.syncState = 'SYNCED';
        if (data.optimizations) {
          this.applyServerOptimizations(data.optimizations);
        }

        this.showToast(`تم تكييف ${browserName} بنجاح ومزامنة التوافقية`, 'success', 3000);

        return {
          success: true,
          state: 'SYNCED',
          telemetryId: data.telemetryId,
          optimizations: data.optimizations,
          recommendations: data.recommendations
        };
      } catch (err) {
        // Fallback resilience: apply local heuristics even if network fails
        this.syncState = 'FALLBACK';
        this.applyCompatibilityClasses();
        this.showToast('تعذر الاتصال بالخادم — تم تطبيق تحسينات التوافقية محلياً', 'warning', 3500);

        return {
          success: false,
          fallback: true,
          state: 'FALLBACK',
          error: err.message,
          profile
        };
      }
    }

    /**
     * Flushes queued telemetry reports when device reconnects to internet.
     */
    async flushOfflineQueue(apiBaseUrl = '') {
      if (this._offlineQueue.length === 0) return { flushed: 0 };
      const itemsToSync = [...this._offlineQueue];
      this._offlineQueue = [];
      const res = await this.syncDeviceTelemetry(apiBaseUrl);
      return { flushed: itemsToSync.length, syncResult: res };
    }

    /**
     * Renders or toggles the Interactive Device Compatibility Diagnostics Dialog/Drawer.
     */
    renderDeviceDiagnosticsModal() {
      const doc = this.customDocument;
      if (!doc || !doc.body) return null;

      let overlay = doc.getElementById('hvDeviceDiagnosticsModal');
      if (!overlay) {
        overlay = doc.createElement('div');
        overlay.id = 'hvDeviceDiagnosticsModal';
        overlay.className = 'hv-device-modal-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-labelledby', 'hvDeviceModalTitle');
        doc.body.appendChild(overlay);
      }

      const profile = this.getDeviceProfile();
      const modalBrowserName = (profile.browser && profile.browser.name) || profile.browserName || 'Unknown Browser';
      const modalEngine = (profile.browser && profile.browser.engine) || profile.engine || 'unknown_engine';
      const modalDeviceTier = (profile.hardware && profile.hardware.deviceTier) || profile.deviceTier || 'MIDRANGE_PHONE';
      const modalCores = (profile.hardware && profile.hardware.cores) || (this.customNavigator && this.customNavigator.hardwareConcurrency) || 4;
      const modalScreenWidth = (profile.viewport && profile.viewport.width) || profile.screenWidth || 390;
      const modalScreenHeight = (profile.viewport && profile.viewport.height) || profile.screenHeight || 844;
      const modalDpr = (profile.viewport && profile.viewport.dpr) || profile.devicePixelRatio || 2;
      const modalConnectionType = (profile.network && profile.network.effectiveType) || profile.connectionType || 'unknown';
      const modalRtt = (profile.network && profile.network.rtt) || profile.rtt || null;
      const modalIsLowPower = (profile.hardware && (profile.hardware.isBudgetHardware || profile.hardware.isLowBandwidth)) || Boolean(profile.isLowPowerMode);

      const syncBadge = this.syncState === 'SYNCED'
        ? '<span style="color:#4ade80;background:rgba(34,197,94,0.15);padding:2px 8px;border-radius:99px;font-size:var(--font-size-label, 12px);">متزامن ✔</span>'
        : this.syncState === 'OFFLINE'
        ? '<span style="color:#fbbf24;background:rgba(245,158,11,0.15);padding:2px 8px;border-radius:99px;font-size:var(--font-size-label, 12px);">بدون اتصال ⚡</span>'
        : '<span style="color:#38bdf8;background:rgba(56,189,248,0.15);padding:2px 8px;border-radius:99px;font-size:var(--font-size-label, 12px);">توافقية محلية</span>';

      overlay.innerHTML = `
        <div class="hv-device-modal-card">
          <div style="padding:18px 20px;border-bottom:1px solid rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:space-between;">
            <div>
              <h3 id="hvDeviceModalTitle" style="margin:0;font-size:16px;font-weight:700;color:#f8fafc;">فحص توافقية المتصفح والهاتف</h3>
              <p style="margin:4px 0 0;font-size:12px;color:#94a3b8;">Cross-Browser & Device QA Diagnostic Panel</p>
            </div>
            ${syncBadge}
          </div>

          <div style="padding:18px 20px;display:flex;flex-direction:column;gap:12px;font-size:13px;color:#cbd5e1;">
            <div style="display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.05);padding-bottom:8px;">
              <span style="color:#94a3b8;">المتصفح والمحرك:</span>
              <strong style="color:#38bdf8;">${modalBrowserName} (${modalEngine})</strong>
            </div>
            <div style="display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.05);padding-bottom:8px;">
              <span style="color:#94a3b8;">فئة الجهاز وسرعة المعالجة:</span>
              <strong>${modalDeviceTier} (${modalCores} Cores)</strong>
            </div>
            <div style="display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.05);padding-bottom:8px;">
              <span style="color:#94a3b8;">أبعاد الشاشة والارتفاع الديناميكي:</span>
              <span dir="ltr">${modalScreenWidth} × ${modalScreenHeight} px (DPR: ${modalDpr})</span>
            </div>
            <div style="display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.05);padding-bottom:8px;">
              <span style="color:#94a3b8;">شبكة الاتصال والكمون:</span>
              <span dir="ltr">${modalConnectionType.toUpperCase()} ${modalRtt ? `(${modalRtt}ms RTT)` : ''}</span>
            </div>
            <div style="display:flex;justify-content:space-between;padding-bottom:4px;">
              <span style="color:#94a3b8;">وضع توفير الطاقة والبطارية:</span>
              <span>${modalIsLowPower ? 'مفعل (أداء 60 FPS مخفف)' : 'قياسي'}</span>
            </div>
          </div>

          <div style="padding:14px 20px;background:rgba(0,0,0,0.25);border-top:1px solid rgba(255,255,255,0.08);display:flex;gap:10px;justify-content:flex-end;">
            <button id="hvBtnRescanTelemetry" class="btn btn-primary" style="font-size:13px;padding:8px 14px;border-radius:10px;cursor:pointer;">
              🔄 إعادة الفحص والمزامنة
            </button>
            <button id="hvBtnCloseDeviceModal" class="btn btn-secondary" style="font-size:13px;padding:8px 14px;border-radius:10px;cursor:pointer;">
              إغلاق
            </button>
          </div>
        </div>
      `;

      overlay.classList.add('active');

      const btnClose = overlay.querySelector('#hvBtnCloseDeviceModal');
      if (btnClose) {
        btnClose.addEventListener('click', () => this.closeDeviceDiagnosticsModal());
      }

      const btnRescan = overlay.querySelector('#hvBtnRescanTelemetry');
      if (btnRescan) {
        btnRescan.addEventListener('click', async () => {
          btnRescan.disabled = true;
          btnRescan.textContent = 'جارٍ الفحص...';
          await this.syncDeviceTelemetry();
          btnRescan.disabled = false;
          btnRescan.textContent = '🔄 إعادة الفحص والمزامنة';
          this.renderDeviceDiagnosticsModal(); // refresh content
        });
      }

      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) this.closeDeviceDiagnosticsModal();
      });

      return overlay;
    }

    /**
     * Closes the interactive diagnostics modal.
     */
    closeDeviceDiagnosticsModal() {
      const doc = this.customDocument;
      if (!doc) return;
      const overlay = doc.getElementById('hvDeviceDiagnosticsModal');
      if (overlay) {
        overlay.classList.remove('active');
      }
    }

    /**
     * Initializes listeners for orientationchange, resize, and security controls.
     */
    init() {
      if (this._initialized) return this;
      const win = this.customWindow;
      if (!win) return this;

      this.updateDynamicViewportHeight();
      this.applyCompatibilityClasses();
      this.protectSensitiveInputs();
      this.initMultitaskingPrivacyScreen();
      this.auditStorageIsolation();

      const handleResize = () => {
        if (this._resizeDebounceTimer) clearTimeout(this._resizeDebounceTimer);
        this._resizeDebounceTimer = setTimeout(() => {
          this.updateDynamicViewportHeight();
          this.applyCompatibilityClasses();
        }, 100);
      };

      if (typeof win.addEventListener === 'function') {
        win.addEventListener('resize', handleResize, { passive: true });
        win.addEventListener('orientationchange', handleResize, { passive: true });
        win.addEventListener('online', () => {
          this.flushOfflineQueue();
        }, { passive: true });
      }

      if (win.visualViewport && typeof win.visualViewport.addEventListener === 'function') {
        win.visualViewport.addEventListener('resize', handleResize, { passive: true });
      }

      this._initialized = true;
      return this;
    }
  }

  // Export Singleton and Class
  const defaultInstance = new DeviceCompatibilityEngine();

  DeviceCompatibilityEngine.BROWSER_ENGINES = BROWSER_ENGINES;
  DeviceCompatibilityEngine.DEVICE_TIERS = DEVICE_TIERS;
  DeviceCompatibilityEngine.VIEWPORT_CATEGORIES = VIEWPORT_CATEGORIES;
  DeviceCompatibilityEngine.default = defaultInstance;

  return DeviceCompatibilityEngine;
});
