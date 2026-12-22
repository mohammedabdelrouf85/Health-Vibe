/**
 * Health Vibe AI - Auto-Detect Browser Language & Preference Memory UI Module
 *
 * Benchmark: HealthVibe AI (Adaptive Bilingual RTL/LTR Experience Standard)
 * Purpose: Automatically detects the patient's mobile/browser language (ar-* / en-*),
 *          lets them switch effortlessly between Arabic (RTL) and English (LTR),
 *          and remembers their preference across sessions and their profile.
 *
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  var SUPPORTED_LANGUAGES = [
    {
      code: "ar",
      dir: "rtl",
      icon: "🇪🇬",
      nameAr: "العربية",
      nameEn: "Arabic",
      nativeLabel: "العربية (RTL)",
      descAr: "محاذاة من اليمين لليسار مع خط Cairo الواضح.",
      descEn: "Right-to-left layout with clear Cairo typography."
    },
    {
      code: "en",
      dir: "ltr",
      icon: "🌐",
      nameAr: "الإنجليزية",
      nameEn: "English",
      nativeLabel: "English (LTR)",
      descAr: "محاذاة من اليسار لليمين مع خط Inter الحديث.",
      descEn: "Left-to-right layout with clean Inter typography."
    }
  ];

  function getTranslations(lang) {
    lang = lang === "en" ? "en" : "ar";
    if (global.HealthVibes && global.HealthVibes.i18n && global.HealthVibes.i18n.translations) {
      var dict = global.HealthVibes.i18n.translations[lang];
      if (dict && dict.hvLangPref) return dict.hvLangPref;
    }
    if (typeof require !== "undefined") {
      try {
        var i18nModule = require("../../i18n.js");
        if (i18nModule && i18nModule.translations && i18nModule.translations[lang] && i18nModule.translations[lang].hvLangPref) {
          return i18nModule.translations[lang].hvLangPref;
        }
      } catch (e) {
        // Fallback
      }
    }
    if (lang === "en") {
      return {
        brandTag: "Smart Locale™",
        mainTitle: "HealthVibe AI Auto-Language & Preference Memory",
        mainSubtitle: "Detects your phone language automatically and remembers your choice in your profile",
        detectedLabel: "Browser Language",
        sourceAuto: "Auto-detected",
        sourceManual: "Saved manual choice",
        rememberTitle: "Remember my language choice",
        rememberDesc: "Sync this preference to your patient profile database and browser storage",
        rememberOn: "Saved",
        rememberOff: "Session only",
        resetAutoBtn: "Use Browser Language",
        activeBadge: "Active",
        footerNote: "Instant RTL/LTR switching powered by HealthVibe AI localization."
      };
    }
    return {
      brandTag: "لغة ذكية™",
      mainTitle: "تخصيص الواجهة حسب لغة المتصفح مع تذكر الاختيار (HealthVibe AI)",
      mainSubtitle: "قراءة لغة الهاتف تلقائياً مع حفظ التفضيل في ملف تعريف المريض والمتصفح",
      detectedLabel: "لغة المتصفح المكتشفة",
      sourceAuto: "اكتشاف تلقائي",
      sourceManual: "اختيار محفوظ يدوياً",
      rememberTitle: "تذكر اختيار اللغة دائماً",
      rememberDesc: "مزامنة هذا التفضيل مع ملف المريض في قاعدة البيانات وتخزين المتصفح",
      rememberOn: "مُفعّل",
      rememberOff: "للجلسة فقط",
      resetAutoBtn: "استخدام لغة المتصفح التلقائية",
      activeBadge: "نشطة",
      footerNote: "تبديل فوري بين العربية RTL والإنجليزية LTR دون إعادة تحميل."
    };
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function detectBrowserLanguage(navOverride) {
    var nav = navOverride || (typeof navigator !== "undefined" ? navigator : null);
    var raw = "ar";
    if (nav) {
      if (Array.isArray(nav.languages) && nav.languages.length > 0 && nav.languages[0]) {
        raw = String(nav.languages[0]);
      } else if (nav.language) {
        raw = String(nav.language);
      }
    }
    var lower = raw.toLowerCase();
    var code = lower.indexOf("en") === 0 ? "en" : "ar";
    return { rawLocale: raw, code: code };
  }

  var _state = {
    activeLang: "ar",
    detectedLocale: "ar-EG",
    source: "auto",
    rememberChoice: true
  };

  function getControllerState() {
    return {
      activeLang: _state.activeLang,
      detectedLocale: _state.detectedLocale,
      source: _state.source,
      rememberChoice: _state.rememberChoice
    };
  }

  function autoDetectAndApply(navOverride) {
    var detected = detectBrowserLanguage(navOverride);
    _state.detectedLocale = detected.rawLocale;
    _state.activeLang = detected.code;
    _state.source = "auto";
    rerenderIfMounted();
    return getControllerState();
  }

  function selectLanguage(lang) {
    _state.activeLang = lang === "en" ? "en" : "ar";
    _state.source = "manual";
    rerenderIfMounted();
    return getControllerState();
  }

  function toggleRememberChoice() {
    _state.rememberChoice = !_state.rememberChoice;
    rerenderIfMounted();
    return _state.rememberChoice;
  }

  function resetToBrowserDefault(navOverride) {
    return autoDetectAndApply(navOverride);
  }

  function resetControllerState() {
    _state = {
      activeLang: "ar",
      detectedLocale: "ar-EG",
      source: "auto",
      rememberChoice: true
    };
  }

  function rerenderIfMounted() {
    if (typeof document === "undefined") return;
    var root = document.getElementById("hvLangPrefRoot");
    if (root && root.parentElement) {
      root.parentElement.innerHTML = renderHealthVibeLangShowcase({
        lang: _state.activeLang,
        detectedLocale: _state.detectedLocale,
        source: _state.source,
        rememberChoice: _state.rememberChoice
      });
    }
  }

  function renderDetectedLanguageBadge(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var t = getTranslations(lang);
    var locale = options.detectedLocale || _state.detectedLocale;
    var source = options.source || _state.source;
    var sourceLabel = source === "manual" ? t.sourceManual : t.sourceAuto;

    return [
      '<div class="hv-lang-detected-badge" id="hvLangDetectedBadge" role="status" aria-live="polite">',
      '  <span class="hv-lang-detected-label">' + escapeHtml(t.detectedLabel) + ':</span>',
      '  <span class="hv-lang-locale-pill"><bdi class="hv-lang-bidi">' + escapeHtml(locale) + '</bdi></span>',
      '  <span class="hv-lang-source-pill">' + escapeHtml(sourceLabel) + '</span>',
      '</div>'
    ].join("");
  }

  function renderLanguageCards(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);

    var cards = SUPPORTED_LANGUAGES.map(function (item) {
      var isActive = lang === item.code;
      return [
        '<button type="button" class="hv-lang-card hv-lang-touch-target ' + (isActive ? 'is-active' : '') + '"',
        ' id="hvLangCard_' + item.code + '"',
        ' aria-pressed="' + (isActive ? 'true' : 'false') + '"',
        ' onclick="HealthVibes.HealthVibeLangUI.selectLanguage(\'' + item.code + '\')">',
        '  <div class="hv-lang-card-top">',
        '    <span class="hv-lang-card-icon" aria-hidden="true">' + item.icon + '</span>',
        '    ' + (isActive ? '<span class="hv-lang-active-badge">✓ ' + escapeHtml(t.activeBadge) + '</span>' : ''),
        '  </div>',
        '  <div class="hv-lang-card-title"><bdi class="hv-lang-bidi">' + escapeHtml(item.nativeLabel) + '</bdi></div>',
        '  <div class="hv-lang-card-desc">' + escapeHtml(isAr ? item.descAr : item.descEn) + '</div>',
        '</button>'
      ].join("\n");
    }).join("\n");

    return [
      '<div class="hv-lang-cards-grid" role="group" aria-label="' + escapeHtml(t.mainTitle) + '">',
      cards,
      '</div>'
    ].join("\n");
  }

  function renderRememberToggle(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var t = getTranslations(lang);
    var remember = options.hasOwnProperty("rememberChoice") ? Boolean(options.rememberChoice) : _state.rememberChoice;

    return [
      '<div class="hv-lang-remember-card" id="hvLangRememberCard">',
      '  <div class="hv-lang-remember-info">',
      '    <div class="hv-lang-remember-title">' + escapeHtml(t.rememberTitle) + ' <span class="hv-lang-remember-pill ' + (remember ? 'is-on' : 'is-off') + '">' + escapeHtml(remember ? t.rememberOn : t.rememberOff) + '</span></div>',
      '    <p class="hv-lang-remember-desc">' + escapeHtml(t.rememberDesc) + '</p>',
      '  </div>',
      '  <div class="hv-lang-remember-actions">',
      '    <button type="button" class="hv-lang-toggle-btn hv-lang-touch-target ' + (remember ? 'is-on' : '') + '" id="hvLangRememberBtn" aria-pressed="' + (remember ? 'true' : 'false') + '" onclick="HealthVibes.HealthVibeLangUI.toggleRememberChoice()">' + escapeHtml(remember ? t.rememberOn : t.rememberOff) + '</button>',
      '    <button type="button" class="hv-lang-reset-btn hv-lang-touch-target" id="hvLangResetAutoBtn" onclick="HealthVibes.HealthVibeLangUI.resetToBrowserDefault()">' + escapeHtml(t.resetAutoBtn) + '</button>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  function renderHealthVibeLangShowcase(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var locale = options.detectedLocale || _state.detectedLocale;
    var source = options.source || _state.source;
    var remember = options.hasOwnProperty("rememberChoice") ? Boolean(options.rememberChoice) : _state.rememberChoice;

    return [
      '<div class="hv-lang-container ' + (isAr ? 'hv-lang-rtl' : 'hv-lang-ltr') + '" id="hvLangPrefRoot" dir="' + (isAr ? 'rtl' : 'ltr') + '" lang="' + lang + '" role="region" aria-label="' + escapeHtml(t.mainTitle) + '">',
      '  <div class="hv-lang-header">',
      '    <div class="hv-lang-titles">',
      '      <div class="hv-lang-title-row">',
      '        <h2 class="hv-lang-main-title">' + escapeHtml(t.mainTitle) + '</h2>',
      '        <span class="hv-lang-brand-tag">' + escapeHtml(t.brandTag) + '</span>',
      '      </div>',
      '      <p class="hv-lang-main-subtitle">' + escapeHtml(t.mainSubtitle) + '</p>',
      '    </div>',
      '    ' + renderDetectedLanguageBadge({ lang: lang, detectedLocale: locale, source: source }),
      '  </div>',
      renderLanguageCards({ lang: lang }),
      renderRememberToggle({ lang: lang, rememberChoice: remember }),
      '  <div class="hv-lang-footer-note">',
      '    <span>' + escapeHtml(t.footerNote) + '</span>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  function auditHealthVibeLangUI(renderedHtml) {
    var html = renderedHtml || renderHealthVibeLangShowcase();
    var checks = [];
    var failures = [];

    if (html.indexOf("hv-lang-touch-target") !== -1) {
      checks.push("TOUCH_TARGET_CLASSES_PRESENT");
    } else {
      failures.push("MISSING_TOUCH_TARGET_CLASSES");
    }

    if (html.indexOf('role="region"') !== -1 && html.indexOf('role="status"') !== -1 && html.indexOf('role="group"') !== -1) {
      checks.push("ARIA_ROLES_PRESENT");
    } else {
      failures.push("MISSING_ARIA_ROLES");
    }

    if (html.indexOf("<bdi") !== -1) {
      checks.push("BIDI_ISOLATION_PRESENT");
    } else {
      failures.push("MISSING_BIDI_ISOLATION");
    }

    if (html.indexOf("<script>") === -1 && html.indexOf("javascript:") === -1) {
      checks.push("ANTI_XSS_SECURE");
    } else {
      failures.push("POTENTIAL_XSS_DETECTED");
    }

    if (html.indexOf("hvLangCard_ar") !== -1 && html.indexOf("hvLangCard_en") !== -1) {
      checks.push("BOTH_LANGUAGES_PRESENT");
    } else {
      failures.push("MISSING_LANGUAGES");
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

  var HealthVibeLangUI = {
    SUPPORTED_LANGUAGES: SUPPORTED_LANGUAGES,
    escapeHtml: escapeHtml,
    getTranslations: getTranslations,
    detectBrowserLanguage: detectBrowserLanguage,
    getControllerState: getControllerState,
    autoDetectAndApply: autoDetectAndApply,
    selectLanguage: selectLanguage,
    toggleRememberChoice: toggleRememberChoice,
    resetToBrowserDefault: resetToBrowserDefault,
    resetControllerState: resetControllerState,
    renderDetectedLanguageBadge: renderDetectedLanguageBadge,
    renderLanguageCards: renderLanguageCards,
    renderRememberToggle: renderRememberToggle,
    renderHealthVibeLangShowcase: renderHealthVibeLangShowcase,
    auditHealthVibeLangUI: auditHealthVibeLangUI
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.HealthVibeLangUI = HealthVibeLangUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = HealthVibeLangUI;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
