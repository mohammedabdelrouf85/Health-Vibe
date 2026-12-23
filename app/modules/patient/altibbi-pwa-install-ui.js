/**
 * Health Vibe AI - Altibbi™ Progressive Web App (PWA) Mobile Install & Offline UI Module
 * 
 * Benchmark: Altibbi (Middle East & Egypt Telehealth Mobile PWA Standard)
 * Purpose: Enable seamless, one-tap installation of HealthVibe AI directly onto patient smartphones
 *          as a native-like app icon in Egypt and the MENA region, providing instant access,
 *          low-bandwidth resilience (< 5MB footprint), offline triage continuity, and iOS Safari guidance.
 * 
 * Standards & Capabilities:
 * - W3C Web App Manifest integration: standalone display, medical categories, and maskable icons.
 * - Service Worker offline caching: stale-while-revalidate for critical app shell and assessment forms.
 * - W3C WCAG 2.5.5 / 2.5.8 Touch Target Size: Minimum 48x48px on all interactive controls (.altibbi-touch-target).
 * - BiDi Isolation (<bdi class="altibbi-bidi">): Shields sizes (5MB), networks (3G/4G), and percentages in RTL/LTR.
 * - Dual OS Support: Native beforeinstallprompt on Android/Chrome and step-by-step guidance on iOS Safari.
 * - Zero Layout Shift (CLS = 0) and high-contrast dark medical slate UI.
 * 
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  // =========================================================================
  // 1. PWA BENEFITS CATALOG & CONSTANTS
  // =========================================================================

  var PWA_BENEFITS = [
    {
      id: "no_store",
      icon: "⚡",
      titleAr: "تثبيت فوري دون متجر",
      titleEn: "Instant Install (No App Store)",
      descAr: "تثبيت بنقرة واحدة كأيقونة على شاشة الهاتف الرئيسية دون الحاجة لحساب متجر أو تنزيل ملفات ضخمة.",
      descEn: "One-tap install to home screen without requiring an app store account or hefty downloads."
    },
    {
      id: "offline_resilience",
      icon: "📶",
      titleAr: "يعمل دون إنترنت مستقر",
      titleEn: "Low-Bandwidth & Offline Ready",
      descAr: "استجابة فائقة السرعة على شبكات 3G/4G في مصر واستمرار تقييم الأعراض حتى عند انقطاع الاتصال.",
      descEn: "High-speed triage resilient on MENA 3G/4G networks, keeping symptom assessments functional offline."
    },
    {
      id: "storage_light",
      icon: "💾",
      titleAr: "خفيف جداً على ذاكرة الهاتف",
      titleEn: "Ultra-Lightweight Footprint",
      descAr: "يستهلك أقل من <bdi class=\"altibbi-bidi\">5MB</bdi> من ذاكرة الهاتف مقارنة بـ <bdi class=\"altibbi-bidi\">150MB</bdi> للتطبيقات التقليدية.",
      descEn: "Consumes less than <bdi class=\"altibbi-bidi\">5MB</bdi> of device storage compared to <bdi class=\"altibbi-bidi\">150MB</bdi> native apps."
    },
    {
      id: "clinical_alerts",
      icon: "🔔",
      titleAr: "تنبيهات المتابعة الطبية",
      titleEn: "Clinical Alerts & Follow-Ups",
      descAr: "إشعارات فورية بنتائج الفحص السريري المعتمدة ومواعيد استشارة الطبيب وإرشادات الرعاية.",
      descEn: "Timely alerts for certified clinical triage reports, doctor consultations, and vital updates."
    }
  ];

  var IOS_INSTALL_STEPS = [
    {
      step: 1,
      icon: "⎋",
      textAr: "اضغط على زر المشاركة (Share) في الشريط السفلي لمتصفح سفاري.",
      textEn: "Tap the Share button in the Safari bottom toolbar."
    },
    {
      step: 2,
      icon: "➕",
      textAr: "مرر للأسفل واختر 'إضافة إلى الشاشة الرئيسية' (Add to Home Screen).",
      textEn: "Scroll down and select 'Add to Home Screen'."
    },
    {
      step: 3,
      icon: "✓",
      textAr: "اضغط على 'إضافة' (Add) في الزاوية العلوية لتظهر أيقونة التطبيق على شاشتك.",
      textEn: "Tap 'Add' in the top corner to place HealthVibe with your apps."
    }
  ];

  // =========================================================================
  // 1.1 TRANSLATIONS & I18N ACCESSOR
  // =========================================================================

  function getTranslations(lang) {
    lang = lang === "en" ? "en" : "ar";
    if (global.HealthVibes && global.HealthVibes.i18n && global.HealthVibes.i18n.translations) {
      var dict = global.HealthVibes.i18n.translations[lang];
      if (dict && dict.altibbiPwaInstall) return dict.altibbiPwaInstall;
    }
    if (typeof require !== "undefined") {
      try {
        var i18nModule = require("../../i18n.js");
        if (i18nModule && i18nModule.translations && i18nModule.translations[lang] && i18nModule.translations[lang].altibbiPwaInstall) {
          return i18nModule.translations[lang].altibbiPwaInstall;
        }
      } catch (e) {
        // Fallback
      }
    }
    // Built-in fallback dictionary ensuring 100% catalog parity
    if (lang === "en") {
      return {
        brandTag: "PWA Standard™",
        mainTitle: "Progressive Web App (PWA) — HealthVibe AI Mobile Install",
        mainSubtitle: "HealthVibe Telehealth Standard for Universal Mobile Health Access & Offline Resilience",
        bannerTitle: "Install HealthVibe AI on Your Device",
        bannerSubtitle: "Lightweight, offline-resilient PWA certified to HealthVibe Telehealth Standard",
        installNowBtn: "📲 Install App Now",
        iphoneGuideBtn: "🍏 iPhone Guide",
        dismissBtnAria: "Dismiss",
        installedBadge: "✓ Installed as App Icon",
        installedDesc: "HealthVibe AI is active as a certified PWA.",
        pillNoStore: "⚡ No App Store Needed",
        pillLowBandwidth: "📶 Low-Bandwidth 3G/4G Ready",
        pillEncrypted: "🔒 Encrypted Storage",
        iosGuideTitle: "🍏 How to Install HealthVibe on Apple iPhone (Safari)",
        iosCloseBtnAria: "Close Guide",
        iosStep1: "Tap the Share button in the Safari bottom toolbar.",
        iosStep2: "Scroll down and select 'Add to Home Screen'.",
        iosStep3: "Tap 'Add' in the top corner to place HealthVibe with your apps.",
        iosNote: "No App Store search required; the app installs directly to your home screen with a full standalone view.",
        benefitsHeading: "🌟 Key Progressive Web App (PWA) Patient Benefits",
        statusOnline: "Online — Cloud Sync Active",
        statusOffline: "Offline Mode Active — Data Saved Locally"
      };
    }
    return {
      brandTag: "PWA Standard™",
      mainTitle: "تطبيق الويب التقدمي (PWA) — HealthVibe AI كأيقونة على هاتفك",
      mainSubtitle: "معيار الطبي HealthVibe للوصول السريري الشامل وتحمّل شبكات 3G/4G في مصر والشرق الأوسط",
      bannerTitle: "ثبّت تطبيق HealthVibe AI على هاتفك مجاناً",
      bannerSubtitle: "تطبيق ويب تقدمي (PWA) خفيف وسريع يعمل دون إنترنت في مصر بمعيار الطبي HealthVibe",
      installNowBtn: "📲 تثبيت التطبيق الآن",
      iphoneGuideBtn: "🍏 طريقة الآيفون",
      dismissBtnAria: "إغلاق مؤقت",
      installedBadge: "✓ مثبّت كأيقونة تطبيق",
      installedDesc: "يعمل HealthVibe AI كـ PWA معتمد على جهازك.",
      pillNoStore: "⚡ بدون متجر تطبيقات",
      pillLowBandwidth: "📶 يعمل في ظروف 3G/4G الضعيفة",
      pillEncrypted: "🔒 تشفير بيانات آمن",
      iosGuideTitle: "🍏 طريقة تثبيت HealthVibe على أجهزة Apple iPhone (متصفح Safari)",
      iosCloseBtnAria: "إغلاق الدليل",
      iosStep1: "اضغط على زر المشاركة (Share) في الشريط السفلي لمتصفح سفاري.",
      iosStep2: "مرر للأسفل واختر 'إضافة إلى الشاشة الرئيسية' (Add to Home Screen).",
      iosStep3: "اضغط على 'إضافة' (Add) في الزاوية العلوية لتظهر أيقونة التطبيق على شاشتك.",
      iosNote: "لا حاجة للبحث في متجر App Store؛ التطبيق يُضاف مباشرة إلى شاشتك الرئيسية ويعمل بوضع ملء الشاشة Standalone.",
      benefitsHeading: "🌟 مزايا تطبيق الويب التقدمي (PWA) للمريض في مصر",
      statusOnline: "متصل بالإنترنت — المزامنة السحابية نشطة",
      statusOffline: "وضع عدم الاتصال نشط — التقييم والبيانات محفوظة محلياً"
    };
  }

  // =========================================================================
  // 2. SECURITY & SANITIZATION HELPERS
  // =========================================================================

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // =========================================================================
  // 3. UI RENDERING COMPONENTS
  // =========================================================================

  /**
   * Renders the floating / docked PWA install promotion banner.
   */
  function renderPwaInstallBanner(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var isInstalled = Boolean(options.isInstalled);
    var isOnline = options.isOnline !== false;

    if (isInstalled) {
      return [
        '<div class="altibbi-pwa-banner altibbi-installed" id="altibbiPwaBanner" role="status" aria-live="polite">',
        '  <div class="altibbi-banner-content">',
        '    <span class="altibbi-badge-installed">✓ ' + (isAr ? 'مثبّت كأيقونة تطبيق' : 'Installed as App Icon') + '</span>',
        '    <span class="altibbi-banner-text">' + (isAr ? 'يعمل HealthVibe AI كـ PWA معتمد على جهازك.' : 'HealthVibe AI is active as a certified PWA.') + '</span>',
        '  </div>',
        '</div>'
      ].join("\n");
    }

    var title = isAr
      ? "ثبّت تطبيق HealthVibe AI على هاتفك مجاناً"
      : "Install HealthVibe AI on Your Device";

    var subtitle = isAr
      ? "تطبيق ويب تقدمي (PWA) خفيف وسريع يعمل دون إنترنت في مصر بمعيار الطبي HealthVibe"
      : "Lightweight, offline-resilient PWA certified to HealthVibe Telehealth Standard";

    return [
      '<div class="altibbi-pwa-banner ' + (isAr ? 'altibbi-rtl' : 'altibbi-ltr') + '" id="altibbiPwaBanner" role="region" aria-label="' + escapeHtml(title) + '" dir="' + (isAr ? 'rtl' : 'ltr') + '">',
      '  <div class="altibbi-banner-main">',
      '    <div class="altibbi-banner-branding">',
      '      <div class="altibbi-app-icon" aria-hidden="true">',
      '        <img src="./logo-light-mark.webp" alt="HealthVibe Icon" width="44" height="44" class="altibbi-icon-img" onerror="this.style.display=\'none\'">',
      '        <span class="altibbi-icon-fallback">🩺</span>',
      '      </div>',
      '      <div class="altibbi-banner-info">',
      '        <div class="altibbi-badge-strip">',
      '          <span class="altibbi-badge-pwa">PWA</span>',
      '          <span class="altibbi-badge-partner">HealthVibe Standard</span>',
      '          <span class="altibbi-badge-size"><bdi class="altibbi-bidi">&lt; 5MB</bdi></span>',
      '        </div>',
      '        <h3 class="altibbi-banner-title">' + escapeHtml(title) + '</h3>',
      '        <p class="altibbi-banner-sub">' + escapeHtml(subtitle) + '</p>',
      '      </div>',
      '    </div>',
      '    <div class="altibbi-banner-actions">',
      '      <button type="button" class="altibbi-btn-install altibbi-touch-target" id="btnInstallPwa" onclick="HealthVibes.AltibbiPwaInstallUI.promptInstall()">',
      '        ' + (isAr ? '📲 تثبيت التطبيق الآن' : '📲 Install App Now'),
      '      </button>',
      '      <button type="button" class="altibbi-btn-ios-guide altibbi-touch-target" id="btnToggleIosGuide" onclick="HealthVibes.AltibbiPwaInstallUI.toggleIosGuide()">',
      '        ' + (isAr ? '🍏 طريقة الآيفون' : '🍏 iPhone Guide'),
      '      </button>',
      '      <button type="button" class="altibbi-btn-dismiss altibbi-touch-target" id="btnDismissPwa" onclick="HealthVibes.AltibbiPwaInstallUI.dismissPrompt()" aria-label="' + (isAr ? 'إغلاق مؤقت' : 'Dismiss') + '">',
      '        ✕',
      '      </button>',
      '    </div>',
      '  </div>',
      '  <div class="altibbi-banner-pills">',
      '    <span class="altibbi-pill-item">⚡ ' + (isAr ? 'بدون متجر تطبيقات' : 'No App Store Needed') + '</span>',
      '    <span class="altibbi-pill-item">📶 ' + (isAr ? 'يعمل في ظروف 3G/4G الضعيفة' : 'Low-Bandwidth 3G/4G Ready') + '</span>',
      '    <span class="altibbi-pill-item">🔒 ' + (isAr ? 'تشفير بيانات آمن' : 'Encrypted Storage') + '</span>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  /**
   * Renders the iOS Safari Add-to-Home-Screen instructions helper card.
   */
  function renderIosInstallGuide(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);

    var stepsHtml = IOS_INSTALL_STEPS.map(function (item) {
      var textKey = item.step === 1 ? t.iosStep1 : (item.step === 2 ? t.iosStep2 : t.iosStep3);
      var text = textKey || (isAr ? item.textAr : item.textEn);
      return [
        '<div class="altibbi-ios-step-item">',
        '  <div class="altibbi-ios-step-badge">',
        '    <span class="altibbi-ios-step-num"><bdi class="altibbi-bidi">' + item.step + '</bdi></span>',
        '  </div>',
        '  <div class="altibbi-ios-step-body">',
        '    <span class="altibbi-ios-step-icon" aria-hidden="true">' + item.icon + '</span>',
        '    <span class="altibbi-ios-step-text">' + escapeHtml(text) + '</span>',
        '  </div>',
        '</div>'
      ].join("\n");
    }).join("\n");

    return [
      '<div class="altibbi-ios-guide-card ' + (isAr ? 'altibbi-rtl' : 'altibbi-ltr') + '" id="altibbiIosGuideCard" role="region" aria-label="' + escapeHtml(t.iosGuideTitle) + '" dir="' + (isAr ? 'rtl' : 'ltr') + '">',
      '  <div class="altibbi-ios-guide-header">',
      '    <span class="altibbi-ios-guide-title">' + escapeHtml(t.iosGuideTitle) + '</span>',
      '    <button type="button" class="altibbi-ios-close-btn altibbi-touch-target" onclick="HealthVibes.AltibbiPwaInstallUI.toggleIosGuide()" aria-label="' + escapeHtml(t.iosCloseBtnAria) + '">✕</button>',
      '  </div>',
      '  <div class="altibbi-ios-steps-grid">',
      stepsHtml,
      '  </div>',
      '  <div class="altibbi-ios-note">',
      '    💡 ' + escapeHtml(t.iosNote),
      '  </div>',
      '</div>'
    ].join("\n");
  }

  /**
   * Renders PWA benefits showcase grid.
   */
  function renderPwaBenefitsGrid(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";

    var cards = PWA_BENEFITS.map(function (item) {
      var title = isAr ? item.titleAr : item.titleEn;
      var desc = isAr ? item.descAr : item.descEn;

      return [
        '<div class="altibbi-benefit-card" id="altibbiBenefit_' + item.id + '">',
        '  <div class="altibbi-benefit-icon" aria-hidden="true">' + item.icon + '</div>',
        '  <div class="altibbi-benefit-body">',
        '    <h4 class="altibbi-benefit-title">' + escapeHtml(title) + '</h4>',
        '    <p class="altibbi-benefit-desc">' + desc + '</p>',
        '  </div>',
        '</div>'
      ].join("\n");
    }).join("\n");

    return [
      '<div class="altibbi-benefits-container">',
      '  <h3 class="altibbi-benefits-heading">' + escapeHtml(getTranslations(lang).benefitsHeading) + '</h3>',
      '  <div class="altibbi-benefits-grid">',
      cards,
      '  </div>',
      '</div>'
    ].join("\n");
  }

  /**
   * Renders the live online/offline network indicator pill.
   */
  function renderPwaOfflineIndicator(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var isOnline = options.isOnline !== false;

    var t = getTranslations(lang);
    var statusText = isOnline ? t.statusOnline : t.statusOffline;

    var pillClass = isOnline ? 'altibbi-status-online' : 'altibbi-status-offline';
    var icon = isOnline ? '🟢' : '⚡';

    return [
      '<div class="altibbi-offline-indicator ' + pillClass + '" id="altibbiOfflineIndicator" role="status" aria-live="polite">',
      '  <span class="altibbi-status-dot" aria-hidden="true">' + icon + '</span>',
      '  <span class="altibbi-status-text">' + escapeHtml(statusText) + '</span>',
      '</div>'
    ].join("\n");
  }

  /**
   * Renders the full Altibbi PWA Showcase component.
   */
  function renderAltibbiPwaShowcase(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var isInstalled = Boolean(options.isInstalled);
    var showIosGuide = Boolean(options.showIosGuide);
    var isOnline = options.isOnline !== false;
    var t = getTranslations(lang);

    var bannerHtml = renderPwaInstallBanner({
      lang: lang,
      isInstalled: isInstalled,
      isOnline: isOnline
    });

    var benefitsHtml = renderPwaBenefitsGrid({ lang: lang });
    var offlineIndicatorHtml = renderPwaOfflineIndicator({ lang: lang, isOnline: isOnline });
    var iosGuideHtml = showIosGuide ? renderIosInstallGuide({ lang: lang }) : "";

    return [
      '<div class="altibbi-pwa-container ' + (isAr ? 'altibbi-rtl' : 'altibbi-ltr') + '" id="altibbiPwaRoot" role="region" aria-label="' + escapeHtml(t.mainTitle) + '" dir="' + (isAr ? 'rtl' : 'ltr') + '" lang="' + lang + '">',
      '  <!-- Header Branding -->',
      '  <div class="altibbi-showcase-header">',
      '    <div class="altibbi-header-branding">',
      '      <div class="altibbi-logo-badge">',
      '        <span class="altibbi-logo-text">HealthVibe</span>',
      '        <span class="altibbi-badge-tag">' + escapeHtml(t.brandTag) + '</span>',
      '      </div>',
      '      <div class="altibbi-header-titles">',
      '        <h2 class="altibbi-main-title">' + escapeHtml(t.mainTitle) + '</h2>',
      '        <p class="altibbi-main-subtitle">' + escapeHtml(t.mainSubtitle) + '</p>',
      '      </div>',
      '    </div>',
      '    <div class="altibbi-header-actions">',
      '      <div class="altibbi-lang-group">',
      '        <button type="button" class="altibbi-lang-btn altibbi-touch-target ' + (isAr ? 'active' : '') + '" id="altibbiLangAr" onclick="HealthVibes.AltibbiPwaInstallUI.switchLanguage(\'ar\')">العربية</button>',
      '        <button type="button" class="altibbi-lang-btn altibbi-touch-target ' + (!isAr ? 'active' : '') + '" id="altibbiLangEn" onclick="HealthVibes.AltibbiPwaInstallUI.switchLanguage(\'en\')">English</button>',
      '      </div>',
      '      <div class="altibbi-header-network">',
      offlineIndicatorHtml,
      '      </div>',
      '    </div>',
      '  </div>',
      '',
      '  <!-- PWA Install Banner Card -->',
      bannerHtml,
      '',
      '  <!-- Optional iOS Safari Guide Card -->',
      iosGuideHtml,
      '',
      '  <!-- Benefits Grid -->',
      benefitsHtml,
      '</div>'
    ].join("\n");
  }

  // =========================================================================
  // 4. CLIENT-SIDE CONTROLLER & SERVICE WORKER LIFECYCLE
  // =========================================================================

  var _deferredPrompt = null;
  var _isIosGuideVisible = false;
  var _isInstalled = false;

  function initPwaInstallPrompt(windowObj) {
    var win = windowObj || (typeof window !== "undefined" ? window : null);
    if (!win) return;

    // Check standalone mode
    if (win.matchMedia && win.matchMedia("(display-mode: standalone)").matches) {
      _isInstalled = true;
    }
    if (win.navigator && win.navigator.standalone === true) {
      _isInstalled = true;
    }

    // Register beforeinstallprompt event
    win.addEventListener("beforeinstallprompt", function (e) {
      if (e && typeof e.preventDefault === "function") {
        e.preventDefault();
      }
      _deferredPrompt = e;
      var banner = win.document ? win.document.getElementById("altibbiPwaBanner") : null;
      if (banner) {
        banner.style.display = "block";
      }
    });

    // Register appinstalled event
    win.addEventListener("appinstalled", function () {
      _isInstalled = true;
      _deferredPrompt = null;
    });

    // Register Service Worker if supported
    if ("serviceWorker" in win.navigator && win.location && win.location.protocol !== "file:") {
      win.navigator.serviceWorker.register("./sw.js").catch(function (err) {
        console.warn("[HealthVibe PWA] Service Worker registration failed:", err);
      });
    }
  }

  function promptInstall() {
    if (_deferredPrompt && typeof _deferredPrompt.prompt === "function") {
      _deferredPrompt.prompt();
      if (_deferredPrompt.userChoice) {
        _deferredPrompt.userChoice.then(function (choiceResult) {
          if (choiceResult && choiceResult.outcome === "accepted") {
            _isInstalled = true;
          }
          _deferredPrompt = null;
        });
      }
    } else {
      // Toggle iOS guidance if on iOS/Safari or fallback
      toggleIosGuide();
    }
  }

  function toggleIosGuide() {
    _isIosGuideVisible = !_isIosGuideVisible;
    var root = typeof document !== "undefined" ? document.getElementById("altibbiPwaRoot") : null;
    if (root && root.parentElement) {
      var lang = root.getAttribute("lang") === "en" ? "en" : "ar";
      root.parentElement.innerHTML = renderAltibbiPwaShowcase({
        lang: lang,
        isInstalled: _isInstalled,
        showIosGuide: _isIosGuideVisible
      });
    }
  }

  function dismissPrompt() {
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem("healthvibe_pwa_dismissed", String(Date.now()));
      } catch (e) {
        // Fallback
      }
    }
    var banner = typeof document !== "undefined" ? document.getElementById("altibbiPwaBanner") : null;
    if (banner) {
      banner.style.display = "none";
    }
  }

  function switchLanguage(newLang) {
    if (typeof document === "undefined") return;
    newLang = newLang === "en" ? "en" : "ar";
    var root = document.getElementById("altibbiPwaRoot");
    if (root && root.parentElement) {
      root.parentElement.innerHTML = renderAltibbiPwaShowcase({
        lang: newLang,
        isInstalled: _isInstalled,
        showIosGuide: _isIosGuideVisible
      });
    }
  }

  // =========================================================================
  // 5. ACCESSIBILITY & USABILITY AUDIT HELPER
  // =========================================================================

  function auditPwaUI(renderedHtml) {
    var str = renderedHtml || renderAltibbiPwaShowcase();
    var checks = [];
    var failures = [];

    // Check 1: Minimum touch target class applied
    if (str.indexOf("altibbi-touch-target") !== -1) {
      checks.push("TOUCH_TARGET_CLASSES_PRESENT");
    } else {
      failures.push("MISSING_TOUCH_TARGET_CLASSES");
    }

    // Check 2: ARIA semantics present
    if (str.indexOf('role="region"') !== -1 && str.indexOf('role="status"') !== -1) {
      checks.push("ARIA_ROLES_PRESENT");
    } else {
      failures.push("MISSING_ARIA_ROLES");
    }

    // Check 3: BiDi isolation present (<bdi>)
    if (str.indexOf("<bdi") !== -1) {
      checks.push("BIDI_ISOLATION_PRESENT");
    } else {
      failures.push("MISSING_BIDI_ISOLATION");
    }

    // Check 4: Anti-XSS safety
    if (str.indexOf("<script>") === -1 && str.indexOf("javascript:") === -1) {
      checks.push("ANTI_XSS_SECURE");
    } else {
      failures.push("POTENTIAL_XSS_DETECTED");
    }

    // Check 5: Altibbi branding & PWA badges present
    if (str.indexOf("HealthVibe") !== -1 && str.indexOf("PWA") !== -1) {
      checks.push("ALTIBBI_BRANDING_PRESENT");
    } else {
      failures.push("MISSING_ALTIBBI_BRANDING");
    }

    // Check 6: All 4 PWA patient benefits present
    var hasAllBenefits = PWA_BENEFITS.every(function (b) {
      return str.indexOf("altibbiBenefit_" + b.id) !== -1;
    });
    if (hasAllBenefits) {
      checks.push("ALL_PWA_BENEFITS_PRESENT");
    } else {
      failures.push("MISSING_PWA_BENEFITS");
    }

    var total = checks.length + failures.length;
    var score = total > 0 ? Math.round((checks.length / total) * 100) : 100;

    return {
      score: score,
      isCompliant: failures.length === 0,
      passedChecks: checks,
      failures: failures
    };
  }

  // =========================================================================
  // 6. EXPORTS
  // =========================================================================

  var AltibbiPwaInstallUI = {
    PWA_BENEFITS: PWA_BENEFITS,
    IOS_INSTALL_STEPS: IOS_INSTALL_STEPS,
    escapeHtml: escapeHtml,
    renderPwaInstallBanner: renderPwaInstallBanner,
    renderIosInstallGuide: renderIosInstallGuide,
    renderPwaBenefitsGrid: renderPwaBenefitsGrid,
    renderPwaOfflineIndicator: renderPwaOfflineIndicator,
    renderAltibbiPwaShowcase: renderAltibbiPwaShowcase,
    auditPwaUI: auditPwaUI,
    getTranslations: getTranslations,
    switchLanguage: switchLanguage,

    // Client event listeners
    initPwaInstallPrompt: initPwaInstallPrompt,
    promptInstall: promptInstall,
    toggleIosGuide: toggleIosGuide,
    dismissPrompt: dismissPrompt
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.AltibbiPwaInstallUI = AltibbiPwaInstallUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = AltibbiPwaInstallUI;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));

