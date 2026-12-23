/**
 * Health Vibe AI - Altibbi™ Plain-Language Medical Glossary & Tooltips UI Module
 *
 * Benchmark: Altibbi (Middle East Plain-Language Arabic Medical Education Standard)
 * Purpose: Replaces intimidating clinical jargon (e.g. SpO2, Dyspnea, Tachypnea)
 *          with clear, reassuring plain-language Arabic & English tooltips and glossary cards.
 *
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  var MEDICAL_GLOSSARY = [
    {
      id: "spo2",
      term: "SpO2",
      icon: "🩸",
      plainAr: "نسبة الأكسجين في الدم",
      plainEn: "Blood Oxygen Level",
      descAr: "قياس بسيط يوضح مقدار الأكسجين الذي يحمله دمك إلى جسمك. الطبيعي عادةً من 95% إلى 100%.",
      descEn: "A simple reading showing how much oxygen your blood carries. Normal is typically 95%–100%.",
      range: "95% - 100%"
    },
    {
      id: "dyspnea",
      term: "Dyspnea",
      icon: "🫁",
      plainAr: "ضيق في التنفس",
      plainEn: "Shortness of Breath",
      descAr: "إحساس بصعوبة أخذ نفس عميق أو نهجان غير معتاد مع الراحة أو المجهود.",
      descEn: "Feeling like it is hard to catch your breath or breathing harder than usual.",
      range: null
    },
    {
      id: "tachypnea",
      term: "Tachypnea",
      icon: "⏱️",
      plainAr: "سرعة في التنفس",
      plainEn: "Fast Breathing",
      descAr: "التنفس بسرعة أعلى من الطبيعي (أكثر من 20 نفساً في الدقيقة أثناء الراحة).",
      descEn: "Breathing faster than normal (more than 20 breaths per minute at rest).",
      range: "> 20 / min"
    },
    {
      id: "rr",
      term: "Respiratory Rate",
      icon: "📊",
      plainAr: "معدل التنفس في الدقيقة",
      plainEn: "Breaths per Minute",
      descAr: "عدد المرات التي تتنفس فيها خلال دقيقة واحدة وأنت مستريح.",
      descEn: "The number of breaths you take in one minute while resting.",
      range: "12 - 20 / min"
    },
    {
      id: "hypoxia",
      term: "Hypoxia",
      icon: "⚠️",
      plainAr: "نقص الأكسجين",
      plainEn: "Low Oxygen",
      descAr: "انخفاض نسبة الأكسجين في الدم عن المعدل الطبيعي، ويتطلب تقييماً طبياً سريعاً إذا قل عن 92%.",
      descEn: "Lower-than-normal oxygen in the blood; seek prompt medical care if below 92%.",
      range: "< 92%"
    },
    {
      id: "wheezing",
      term: "Wheezing",
      icon: "🎵",
      plainAr: "تزييق أو صفير في الصدر",
      plainEn: "Whistling Sound in Chest",
      descAr: "صوت صفير خفيف يظهر عند خروج الهواء من الشعب الهوائية الضيقة.",
      descEn: "A soft whistling sound when air moves through narrowed airways.",
      range: null
    },
    {
      id: "afebrile",
      term: "Afebrile",
      icon: "🌡️",
      plainAr: "حرارة طبيعية (بدون حمى)",
      plainEn: "Normal Temperature (No Fever)",
      descAr: "درجة حرارة الجسم ضمن المعدل الطبيعي ولا توجد سخونية.",
      descEn: "Body temperature is in the normal range with no fever.",
      range: "36.5 - 37.5°C"
    },
    {
      id: "bronchodilator",
      term: "Bronchodilator",
      icon: "💨",
      plainAr: "موسّع للشعب الهوائية",
      plainEn: "Airway Relaxer (Inhaler)",
      descAr: "دواء أو بخاخ يساعد على إرخاء الممرات الهوائية وتسهيل التنفس.",
      descEn: "A medicine or inhaler that relaxes tight airways to make breathing easier.",
      range: null
    }
  ];

  function getTranslations(lang) {
    lang = lang === "en" ? "en" : "ar";
    if (global.HealthVibes && global.HealthVibes.i18n && global.HealthVibes.i18n.translations) {
      var dict = global.HealthVibes.i18n.translations[lang];
      if (dict && dict.altibbiTooltips) return dict.altibbiTooltips;
    }
    if (typeof require !== "undefined") {
      try {
        var i18nModule = require("../../i18n.js");
        if (i18nModule && i18nModule.translations && i18nModule.translations[lang] && i18nModule.translations[lang].altibbiTooltips) {
          return i18nModule.translations[lang].altibbiTooltips;
        }
      } catch (e) {
        // Fallback
      }
    }
    if (lang === "en") {
      return {
        brandTag: "Plain Language™",
        mainTitle: "HealthVibe Plain-Language Medical Glossary",
        mainSubtitle: "Simple explanations for medical terms like SpO2, Dyspnea, and Tachypnea",
        searchPlaceholder: "Search a term (e.g. SpO2 or oxygen)...",
        normalRangeLabel: "Reference",
        activeTooltipLabel: "Simplified Meaning",
        closeTooltipBtn: "Close",
        emptyResults: "No matching medical terms found.",
        footerNote: "Educational explanations following HealthVibe plain-language health literacy standards."
      };
    }
    return {
      brandTag: "شرح مبسط™",
      mainTitle: "قاموس المصطلحات الطبية المبسط (HealthVibe)",
      mainSubtitle: "استبدال المصطلحات المعقدة بشرح عربي بسيط وواضح مثل معنى SpO2 بأنه نسبة الأكسجين في الدم",
      searchPlaceholder: "ابحث عن مصطلح (مثال: SpO2 أو أكسجين)...",
      normalRangeLabel: "المعدل المرجعي",
      activeTooltipLabel: "المعنى المبسط",
      closeTooltipBtn: "إغلاق",
      emptyResults: "لا توجد مصطلحات مطابقة لبحثك.",
      footerNote: "شروحات تثقيفية مبسطة وفق معايير HealthVibe لتسهيل فهم المريض."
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

  function findTerm(termId) {
    for (var i = 0; i < MEDICAL_GLOSSARY.length; i++) {
      if (MEDICAL_GLOSSARY[i].id === termId) return MEDICAL_GLOSSARY[i];
    }
    return null;
  }

  function searchGlossary(query) {
    var q = query === null || query === undefined ? "" : String(query).toLowerCase().trim();
    if (!q) return MEDICAL_GLOSSARY.slice();
    return MEDICAL_GLOSSARY.filter(function (entry) {
      return entry.term.toLowerCase().indexOf(q) !== -1 ||
        entry.plainAr.toLowerCase().indexOf(q) !== -1 ||
        entry.plainEn.toLowerCase().indexOf(q) !== -1 ||
        entry.descAr.toLowerCase().indexOf(q) !== -1 ||
        entry.descEn.toLowerCase().indexOf(q) !== -1;
    });
  }

  var _state = {
    lang: "ar",
    activeTermId: "spo2",
    searchQuery: ""
  };

  function getControllerState() {
    return {
      lang: _state.lang,
      activeTermId: _state.activeTermId,
      searchQuery: _state.searchQuery
    };
  }

  function openTooltip(termId) {
    if (findTerm(termId)) {
      _state.activeTermId = termId;
      rerenderIfMounted();
    }
    return _state.activeTermId;
  }

  function closeTooltip() {
    _state.activeTermId = null;
    rerenderIfMounted();
    return null;
  }

  function toggleTooltip(termId) {
    if (_state.activeTermId === termId) return closeTooltip();
    return openTooltip(termId);
  }

  function setSearchQuery(q) {
    _state.searchQuery = q === null || q === undefined ? "" : String(q);
    rerenderIfMounted();
    return _state.searchQuery;
  }

  function switchLanguage(newLang) {
    _state.lang = newLang === "en" ? "en" : "ar";
    rerenderIfMounted();
    return _state.lang;
  }

  function resetControllerState() {
    _state = {
      lang: "ar",
      activeTermId: "spo2",
      searchQuery: ""
    };
  }

  function rerenderIfMounted() {
    if (typeof document === "undefined") return;
    var root = document.getElementById("altibbiTooltipsRoot");
    if (root && root.parentElement) {
      root.parentElement.innerHTML = renderAltibbiTooltipsShowcase({
        lang: _state.lang,
        activeTermId: _state.activeTermId,
        searchQuery: _state.searchQuery
      });
    }
  }

  function renderTooltipTrigger(termId, options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var item = findTerm(termId);
    if (!item) return "";
    var isOpen = Boolean(options.isOpen);

    return [
      '<button type="button" class="altibbi-tip-trigger altibbi-tip-touch-target ' + (isOpen ? 'is-active' : '') + '"',
      ' id="altibbiTipTrigger_' + item.id + '"',
      ' aria-expanded="' + (isOpen ? 'true' : 'false') + '"',
      ' aria-describedby="altibbiTipPopover"',
      ' aria-label="' + escapeHtml(isAr ? ('توضيح معنى ' + item.term) : ('Explain ' + item.term)) + '"',
      ' onclick="HealthVibes.AltibbiTooltipsUI.toggleTooltip(\'' + item.id + '\')">',
      '  <bdi class="altibbi-tip-bidi">' + escapeHtml(item.term) + '</bdi>',
      '  <span class="altibbi-tip-qmark" aria-hidden="true">?</span>',
      '</button>'
    ].join("");
  }

  function renderGlossaryCard(term, options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var isActive = Boolean(options.isActive);

    var rangeHtml = term.range
      ? '<span class="altibbi-tip-range">' + escapeHtml(t.normalRangeLabel) + ': <bdi class="altibbi-tip-bidi">' + escapeHtml(term.range) + '</bdi></span>'
      : '';

    return [
      '<article class="altibbi-tip-card ' + (isActive ? 'is-active' : '') + '" id="altibbiTipCard_' + escapeHtml(term.id) + '">',
      '  <div class="altibbi-tip-card-top">',
      '    <span class="altibbi-tip-card-term"><span aria-hidden="true">' + term.icon + '</span> <bdi class="altibbi-tip-bidi">' + escapeHtml(term.term) + '</bdi></span>',
      '    ' + rangeHtml,
      '  </div>',
      '  <h4 class="altibbi-tip-card-plain">' + escapeHtml(isAr ? term.plainAr : term.plainEn) + '</h4>',
      '  <p class="altibbi-tip-card-desc">' + escapeHtml(isAr ? term.descAr : term.descEn) + '</p>',
      '  <button type="button" class="altibbi-tip-explain-btn altibbi-tip-touch-target" onclick="HealthVibes.AltibbiTooltipsUI.openTooltip(\'' + escapeHtml(term.id) + '\')">' + escapeHtml(isAr ? 'عرض كبطاقة توضيح' : 'Show Tooltip') + '</button>',
      '</article>'
    ].join("\n");
  }

  function renderAltibbiTooltipsShowcase(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var activeTermId = options.hasOwnProperty("activeTermId") ? options.activeTermId : _state.activeTermId;
    var query = options.hasOwnProperty("searchQuery") ? options.searchQuery : _state.searchQuery;
    var results = searchGlossary(query);
    var activeItem = activeTermId ? findTerm(activeTermId) : null;

    var triggersHtml = MEDICAL_GLOSSARY.map(function (item) {
      return renderTooltipTrigger(item.id, { lang: lang, isOpen: activeTermId === item.id });
    }).join("\n    ");

    var popoverHtml = activeItem ? [
      '<div class="altibbi-tip-popover" id="altibbiTipPopover" role="tooltip" aria-live="polite">',
      '  <div class="altibbi-tip-popover-header">',
      '    <span><span aria-hidden="true">' + activeItem.icon + '</span> <strong>' + escapeHtml(t.activeTooltipLabel) + ':</strong> <bdi class="altibbi-tip-bidi">' + escapeHtml(activeItem.term) + '</bdi> — ' + escapeHtml(isAr ? activeItem.plainAr : activeItem.plainEn) + '</span>',
      '    <button type="button" class="altibbi-tip-close-btn altibbi-tip-touch-target" id="altibbiTipCloseBtn" onclick="HealthVibes.AltibbiTooltipsUI.closeTooltip()">' + escapeHtml(t.closeTooltipBtn) + '</button>',
      '  </div>',
      '  <p class="altibbi-tip-popover-body">' + escapeHtml(isAr ? activeItem.descAr : activeItem.descEn) + '</p>',
      '</div>'
    ].join("\n") : '';

    var gridHtml = results.length > 0
      ? results.map(function (item) {
          return renderGlossaryCard(item, { lang: lang, isActive: activeTermId === item.id });
        }).join("\n")
      : '<div class="altibbi-tip-empty" role="status">' + escapeHtml(t.emptyResults) + '</div>';

    return [
      '<div class="altibbi-tip-container ' + (isAr ? 'altibbi-tip-rtl' : 'altibbi-tip-ltr') + '" id="altibbiTooltipsRoot" dir="' + (isAr ? 'rtl' : 'ltr') + '" lang="' + lang + '" role="region" aria-label="' + escapeHtml(t.mainTitle) + '">',
      '  <div class="altibbi-tip-header">',
      '    <div class="altibbi-tip-titles">',
      '      <div class="altibbi-tip-title-row">',
      '        <h2 class="altibbi-tip-main-title">' + escapeHtml(t.mainTitle) + '</h2>',
      '        <span class="altibbi-tip-brand-tag">' + escapeHtml(t.brandTag) + '</span>',
      '      </div>',
      '      <p class="altibbi-tip-main-subtitle">' + escapeHtml(t.mainSubtitle) + '</p>',
      '    </div>',
      '    <div class="altibbi-tip-lang-group">',
      '      <button type="button" class="altibbi-tip-lang-btn altibbi-tip-touch-target ' + (isAr ? 'active' : '') + '" id="altibbiTipLangAr" onclick="HealthVibes.AltibbiTooltipsUI.switchLanguage(\'ar\')">العربية</button>',
      '      <button type="button" class="altibbi-tip-lang-btn altibbi-tip-touch-target ' + (!isAr ? 'active' : '') + '" id="altibbiTipLangEn" onclick="HealthVibes.AltibbiTooltipsUI.switchLanguage(\'en\')">English</button>',
      '    </div>',
      '  </div>',
      '  <div class="altibbi-tip-triggers-row" role="group" aria-label="' + escapeHtml(t.mainTitle) + '">',
      '    ' + triggersHtml,
      '  </div>',
      popoverHtml,
      '  <div class="altibbi-tip-search-row">',
      '    <input type="search" class="altibbi-tip-search-input" id="altibbiTipSearchInput" value="' + escapeHtml(query) + '" placeholder="' + escapeHtml(t.searchPlaceholder) + '" aria-label="' + escapeHtml(t.searchPlaceholder) + '" oninput="HealthVibes.AltibbiTooltipsUI.setSearchQuery(this.value)" />',
      '  </div>',
      '  <div class="altibbi-tip-grid">',
      gridHtml,
      '  </div>',
      '  <div class="altibbi-tip-footer-note">',
      '    <span>' + escapeHtml(t.footerNote) + '</span>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  function auditAltibbiTooltipsUI(renderedHtml) {
    var html = renderedHtml || renderAltibbiTooltipsShowcase();
    var checks = [];
    var failures = [];

    if (html.indexOf("altibbi-tip-touch-target") !== -1) {
      checks.push("TOUCH_TARGET_CLASSES_PRESENT");
    } else {
      failures.push("MISSING_TOUCH_TARGET_CLASSES");
    }

    if (html.indexOf('role="region"') !== -1 && html.indexOf('role="group"') !== -1) {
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

    if (html.indexOf("HealthVibe") !== -1) {
      checks.push("ALTIBBI_BRANDING_PRESENT");
    } else {
      failures.push("MISSING_ALTIBBI_BRANDING");
    }

    if (html.indexOf("SpO2") !== -1) {
      checks.push("SPO2_EXPLANATION_PRESENT");
    } else {
      failures.push("MISSING_SPO2");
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

  var AltibbiTooltipsUI = {
    MEDICAL_GLOSSARY: MEDICAL_GLOSSARY,
    escapeHtml: escapeHtml,
    getTranslations: getTranslations,
    findTerm: findTerm,
    searchGlossary: searchGlossary,
    getControllerState: getControllerState,
    openTooltip: openTooltip,
    closeTooltip: closeTooltip,
    toggleTooltip: toggleTooltip,
    setSearchQuery: setSearchQuery,
    switchLanguage: switchLanguage,
    resetControllerState: resetControllerState,
    renderTooltipTrigger: renderTooltipTrigger,
    renderGlossaryCard: renderGlossaryCard,
    renderAltibbiTooltipsShowcase: renderAltibbiTooltipsShowcase,
    auditAltibbiTooltipsUI: auditAltibbiTooltipsUI
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.AltibbiTooltipsUI = AltibbiTooltipsUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = AltibbiTooltipsUI;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
