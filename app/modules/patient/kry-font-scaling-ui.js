/**
 * Health Vibe AI - Kry™ High-Contrast Mode & Accessibility Font Scaling (A+ / A-) UI Module
 *
 * Benchmark: Kry (European Digital Healthcare Senior & Low-Vision Accessibility Standard)
 * Purpose: Provides large A+ / A- font scaling buttons (90%–150%) and a WCAG AAA High-Contrast
 *          toggle for reading app screens and medical reports comfortably.
 *
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  var FONT_SCALE_LEVELS = [90, 100, 115, 130, 150];

  var SCALE_LABELS = {
    90: { ar: "مضغوط", en: "Compact" },
    100: { ar: "عادي", en: "Normal" },
    115: { ar: "كبير", en: "Large" },
    130: { ar: "كبير جداً", en: "Extra Large" },
    150: { ar: "أقصى حجم", en: "Maximum" }
  };

  function getTranslations(lang) {
    lang = lang === "en" ? "en" : "ar";
    if (global.HealthVibes && global.HealthVibes.i18n && global.HealthVibes.i18n.translations) {
      var dict = global.HealthVibes.i18n.translations[lang];
      if (dict && dict.kryFontScale) return dict.kryFontScale;
    }
    if (typeof require !== "undefined") {
      try {
        var i18nModule = require("../../i18n.js");
        if (i18nModule && i18nModule.translations && i18nModule.translations[lang] && i18nModule.translations[lang].kryFontScale) {
          return i18nModule.translations[lang].kryFontScale;
        }
      } catch (e) {
        // Fallback
      }
    }
    if (lang === "en") {
      return {
        brandTag: "Vision Care™",
        mainTitle: "HealthVibe High-Contrast & Font Scaling (A+ / A-)",
        mainSubtitle: "Resize text across screens and medical reports for comfortable reading",
        decreaseBtn: "A-",
        increaseBtn: "A+",
        resetBtn: "Reset",
        scaleLabel: "Text Size",
        contrastTitle: "High-Contrast Mode",
        contrastOn: "Active",
        contrastOff: "Off",
        previewHeading: "Live Report Text Preview",
        previewSample: "Oxygen saturation (SpO2) is 97%. Breathing rate is normal and stable. Continue prescribed care and follow up in 48 hours.",
        footerNote: "Designed for seniors and low-vision patients following HealthVibe WCAG accessibility standards."
      };
    }
    return {
      brandTag: "وضوح بصري™",
      mainTitle: "وضع التباين العالي وتكبير الخط (HealthVibe A+ / A-)",
      mainSubtitle: "أزرار سهلة لتكبير أو تصغير حجم الخط داخل التطبيق والتقارير للمرضى كبار السن",
      decreaseBtn: "A-",
      increaseBtn: "A+",
      resetBtn: "إعادة ضبط",
      scaleLabel: "حجم الخط",
      contrastTitle: "وضع التباين العالي",
      contrastOn: "مُفعّل",
      contrastOff: "متوقف",
      previewHeading: "معاينة مباشرة لنص التقرير الطبي",
      previewSample: "نسبة الأكسجين في الدم (SpO2) هي 97%. معدل التنفس طبيعي ومستقر. استمر على الخطة العلاجية مع المتابعة خلال 48 ساعة.",
      footerNote: "مصمم لكبار السن وضعاف البصر وفق معايير HealthVibe لإتاحة الرعاية الصحية."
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

  var _state = {
    lang: "ar",
    fontScale: 100,
    highContrast: false
  };

  function getControllerState() {
    return {
      lang: _state.lang,
      fontScale: _state.fontScale,
      highContrast: _state.highContrast
    };
  }

  function setFontScale(percent) {
    if (FONT_SCALE_LEVELS.indexOf(percent) !== -1) {
      _state.fontScale = percent;
      rerenderIfMounted();
    }
    return _state.fontScale;
  }

  function increaseFontScale() {
    var idx = FONT_SCALE_LEVELS.indexOf(_state.fontScale);
    if (idx < FONT_SCALE_LEVELS.length - 1) {
      _state.fontScale = FONT_SCALE_LEVELS[idx + 1];
      rerenderIfMounted();
    }
    return _state.fontScale;
  }

  function decreaseFontScale() {
    var idx = FONT_SCALE_LEVELS.indexOf(_state.fontScale);
    if (idx > 0) {
      _state.fontScale = FONT_SCALE_LEVELS[idx - 1];
      rerenderIfMounted();
    }
    return _state.fontScale;
  }

  function resetFontScale() {
    _state.fontScale = 100;
    rerenderIfMounted();
    return _state.fontScale;
  }

  function toggleHighContrast() {
    _state.highContrast = !_state.highContrast;
    rerenderIfMounted();
    return _state.highContrast;
  }

  function switchLanguage(newLang) {
    _state.lang = newLang === "en" ? "en" : "ar";
    rerenderIfMounted();
    return _state.lang;
  }

  function resetControllerState() {
    _state = {
      lang: "ar",
      fontScale: 100,
      highContrast: false
    };
  }

  function rerenderIfMounted() {
    if (typeof document === "undefined") return;
    var root = document.getElementById("kryScaleRoot");
    if (root && root.parentElement) {
      root.parentElement.innerHTML = renderKryFontScalingShowcase({
        lang: _state.lang,
        fontScale: _state.fontScale,
        highContrast: _state.highContrast
      });
    }
  }

  function renderFontScaleControls(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var scale = typeof options.fontScale === "number" ? options.fontScale : _state.fontScale;
    var labelMeta = SCALE_LABELS[scale] || SCALE_LABELS[100];
    var isMin = scale <= FONT_SCALE_LEVELS[0];
    var isMax = scale >= FONT_SCALE_LEVELS[FONT_SCALE_LEVELS.length - 1];

    return [
      '<div class="kry-scale-controls" role="group" aria-label="' + escapeHtml(t.scaleLabel) + '">',
      '  <button type="button" class="kry-scale-btn kry-scale-touch-target" id="kryScaleDecBtn"' + (isMin ? ' disabled' : '') + ' aria-label="' + (isAr ? 'تصغير حجم الخط' : 'Decrease font size') + '" onclick="HealthVibes.KryFontScalingUI.decreaseFontScale()"><bdi class="kry-scale-bidi">' + escapeHtml(t.decreaseBtn) + '</bdi></button>',
      '  <div class="kry-scale-readout" role="status" aria-live="polite">',
      '    <span class="kry-scale-percent"><bdi class="kry-scale-bidi">' + scale + '%</bdi></span>',
      '    <span class="kry-scale-name">' + escapeHtml(isAr ? labelMeta.ar : labelMeta.en) + '</span>',
      '  </div>',
      '  <button type="button" class="kry-scale-btn kry-scale-btn-primary kry-scale-touch-target" id="kryScaleIncBtn"' + (isMax ? ' disabled' : '') + ' aria-label="' + (isAr ? 'تكبير حجم الخط' : 'Increase font size') + '" onclick="HealthVibes.KryFontScalingUI.increaseFontScale()"><bdi class="kry-scale-bidi">' + escapeHtml(t.increaseBtn) + '</bdi></button>',
      '  <button type="button" class="kry-scale-reset-btn kry-scale-touch-target" id="kryScaleResetBtn" onclick="HealthVibes.KryFontScalingUI.resetFontScale()">' + escapeHtml(t.resetBtn) + '</button>',
      '</div>'
    ].join("\n");
  }

  function renderHighContrastToggle(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var t = getTranslations(lang);
    var enabled = options.hasOwnProperty("highContrast") ? Boolean(options.highContrast) : _state.highContrast;

    return [
      '<div class="kry-scale-contrast-row">',
      '  <span class="kry-scale-contrast-title">◐ ' + escapeHtml(t.contrastTitle) + '</span>',
      '  <button type="button" class="kry-scale-contrast-btn kry-scale-touch-target ' + (enabled ? 'is-on' : '') + '" id="kryScaleContrastBtn" aria-pressed="' + (enabled ? 'true' : 'false') + '" onclick="HealthVibes.KryFontScalingUI.toggleHighContrast()">' + escapeHtml(enabled ? t.contrastOn : t.contrastOff) + '</button>',
      '</div>'
    ].join("\n");
  }

  function renderLivePreviewCard(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var t = getTranslations(lang);
    var scale = typeof options.fontScale === "number" ? options.fontScale : _state.fontScale;

    return [
      '<section class="kry-scale-preview" id="kryScalePreview" role="region" aria-label="' + escapeHtml(t.previewHeading) + '">',
      '  <h3 class="kry-scale-preview-heading">' + escapeHtml(t.previewHeading) + '</h3>',
      '  <p class="kry-scale-preview-text" style="font-size: ' + scale + '%;">' + escapeHtml(t.previewSample) + '</p>',
      '</section>'
    ].join("\n");
  }

  function renderKryFontScalingShowcase(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var scale = typeof options.fontScale === "number" ? options.fontScale : _state.fontScale;
    var contrast = options.hasOwnProperty("highContrast") ? Boolean(options.highContrast) : _state.highContrast;

    return [
      '<div class="kry-scale-container ' + (isAr ? 'kry-scale-rtl' : 'kry-scale-ltr') + (contrast ? ' is-high-contrast' : '') + '" id="kryScaleRoot" dir="' + (isAr ? 'rtl' : 'ltr') + '" lang="' + lang + '" role="region" aria-label="' + escapeHtml(t.mainTitle) + '">',
      '  <div class="kry-scale-header">',
      '    <div class="kry-scale-titles">',
      '      <div class="kry-scale-title-row">',
      '        <h2 class="kry-scale-main-title">' + escapeHtml(t.mainTitle) + '</h2>',
      '        <span class="kry-scale-brand-tag">' + escapeHtml(t.brandTag) + '</span>',
      '      </div>',
      '      <p class="kry-scale-main-subtitle">' + escapeHtml(t.mainSubtitle) + '</p>',
      '    </div>',
      '    <div class="kry-scale-lang-group">',
      '      <button type="button" class="kry-scale-lang-btn kry-scale-touch-target ' + (isAr ? 'active' : '') + '" id="kryScaleLangAr" onclick="HealthVibes.KryFontScalingUI.switchLanguage(\'ar\')">العربية</button>',
      '      <button type="button" class="kry-scale-lang-btn kry-scale-touch-target ' + (!isAr ? 'active' : '') + '" id="kryScaleLangEn" onclick="HealthVibes.KryFontScalingUI.switchLanguage(\'en\')">English</button>',
      '    </div>',
      '  </div>',
      renderFontScaleControls({ lang: lang, fontScale: scale }),
      renderHighContrastToggle({ lang: lang, highContrast: contrast }),
      renderLivePreviewCard({ lang: lang, fontScale: scale }),
      '  <div class="kry-scale-footer-note">',
      '    <span>' + escapeHtml(t.footerNote) + '</span>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  function auditKryFontScalingUI(renderedHtml) {
    var html = renderedHtml || renderKryFontScalingShowcase();
    var checks = [];
    var failures = [];

    if (html.indexOf("kry-scale-touch-target") !== -1) {
      checks.push("TOUCH_TARGET_CLASSES_PRESENT");
    } else {
      failures.push("MISSING_TOUCH_TARGET_CLASSES");
    }

    if (html.indexOf('role="region"') !== -1 && html.indexOf('role="group"') !== -1 && html.indexOf('role="status"') !== -1) {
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

    if (html.indexOf("kryScaleIncBtn") !== -1 && html.indexOf("kryScaleDecBtn") !== -1 && html.indexOf("kryScaleContrastBtn") !== -1) {
      checks.push("ALL_CONTROLS_PRESENT");
    } else {
      failures.push("MISSING_CONTROLS");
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

  var KryFontScalingUI = {
    FONT_SCALE_LEVELS: FONT_SCALE_LEVELS,
    SCALE_LABELS: SCALE_LABELS,
    escapeHtml: escapeHtml,
    getTranslations: getTranslations,
    getControllerState: getControllerState,
    setFontScale: setFontScale,
    increaseFontScale: increaseFontScale,
    decreaseFontScale: decreaseFontScale,
    resetFontScale: resetFontScale,
    toggleHighContrast: toggleHighContrast,
    switchLanguage: switchLanguage,
    resetControllerState: resetControllerState,
    renderFontScaleControls: renderFontScaleControls,
    renderHighContrastToggle: renderHighContrastToggle,
    renderLivePreviewCard: renderLivePreviewCard,
    renderKryFontScalingShowcase: renderKryFontScalingShowcase,
    auditKryFontScalingUI: auditKryFontScalingUI
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.KryFontScalingUI = KryFontScalingUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = KryFontScalingUI;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
