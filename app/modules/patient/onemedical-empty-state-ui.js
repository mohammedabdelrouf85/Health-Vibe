/**
 * Health Vibe AI - One Medical™ Welcome Empty States UX UI Module
 *
 * Benchmark: One Medical (Warm, Guided First-Time Patient Experience Standard)
 * Purpose: Provides friendly, reassuring empty state screens when a new patient has
 *          no assessments, reports, appointments, or timeline events yet, guiding them
 *          to start their first respiratory check in one tap.
 *
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  var EMPTY_STATE_SCREENS = [
    {
      id: "assessments",
      icon: "🫁",
      badgeAr: "التقييمات",
      badgeEn: "Assessments",
      titleAr: "أهلاً بك! لنبدأ أول تقييم تنفسي لك",
      titleEn: "Welcome! Let's start your first respiratory check",
      bodyAr: "سجلك الصحي فارغ حالياً. يمكنك إجراء فحص أولي سهل للأعراض في أقل من دقيقتين ومشاركته مع طبيب متخصص.",
      bodyEn: "Your record is empty right now. Complete a simple guided symptom check in under 2 minutes to share with a specialist.",
      ctaAr: "ابدأ أول تقييم تنفسي الآن",
      ctaEn: "Start First Respiratory Check",
      timeBadgeAr: "دقيقتان فقط",
      timeBadgeEn: "~2 min"
    },
    {
      id: "reports",
      icon: "📄",
      badgeAr: "التقارير",
      badgeEn: "Reports",
      titleAr: "لا توجد تقارير طبية بعد",
      titleEn: "No medical reports yet",
      bodyAr: "بمجرد إتمام تقييمك الأول ومراجعة الطبيب، سيظهر تقريرك المعتمد هنا جاهزاً للعرض والتحميل.",
      bodyEn: "Once your first check is completed and reviewed by a doctor, your certified report will appear here.",
      ctaAr: "إجراء تقييم للحصول على تقرير",
      ctaEn: "Run a Check to Get a Report",
      timeBadgeAr: "تقرير معتمد",
      timeBadgeEn: "Certified PDF"
    },
    {
      id: "appointments",
      icon: "📅",
      badgeAr: "المواعيد",
      badgeEn: "Appointments",
      titleAr: "جدول متابعتك فارغ حالياً",
      titleEn: "No follow-up appointments yet",
      bodyAr: "يمكنك البدء بتقييم الأعراض أو حجز موعد متابعة مباشر مع طبيب الصدرية في الوقت المناسب لك.",
      bodyEn: "Start with a quick symptom check or book a direct follow-up visit with a pulmonologist at your convenience.",
      ctaAr: "استعراض المواعيد المتاحة",
      ctaEn: "Browse Available Slots",
      timeBadgeAr: "حجز فوري",
      timeBadgeEn: "Instant Booking"
    },
    {
      id: "timeline",
      icon: "📈",
      badgeAr: "الخط الزمني",
      badgeEn: "Timeline",
      titleAr: "قصتك الصحية تبدأ من هنا",
      titleEn: "Your health timeline starts here",
      bodyAr: "كل تقييم وقراءة أكسجين ومراجعة طبيب ستُحفظ هنا تلقائياً لمساعدتك أنت وطبيبك على متابعة التحسن.",
      bodyEn: "Every check, oxygen reading, and doctor note will automatically appear here to track your progress over time.",
      ctaAr: "أضف أول خطوة في سجلك",
      ctaEn: "Add Your First Entry",
      timeBadgeAr: "متابعة مستمرة",
      timeBadgeEn: "Longitudinal Care"
    }
  ];

  var FIRST_VISIT_STEPS = [
    { id: "step_check", icon: "1️⃣", titleAr: "أجب عن أسئلة بسيطة", titleEn: "Answer simple questions" },
    { id: "step_review", icon: "2️⃣", titleAr: "مراجعة طبيب مختص", titleEn: "Clinician review" },
    { id: "step_plan", icon: "3️⃣", titleAr: "خطة وتقرير معتمد", titleEn: "Certified report & plan" }
  ];

  function getTranslations(lang) {
    lang = lang === "en" ? "en" : "ar";
    if (global.HealthVibes && global.HealthVibes.i18n && global.HealthVibes.i18n.translations) {
      var dict = global.HealthVibes.i18n.translations[lang];
      if (dict && dict.onemedicalEmpty) return dict.onemedicalEmpty;
    }
    if (typeof require !== "undefined") {
      try {
        var i18nModule = require("../../i18n.js");
        if (i18nModule && i18nModule.translations && i18nModule.translations[lang] && i18nModule.translations[lang].onemedicalEmpty) {
          return i18nModule.translations[lang].onemedicalEmpty;
        }
      } catch (e) {
        // Fallback
      }
    }
    if (lang === "en") {
      return {
        brandTag: "Welcome Care™",
        mainTitle: "One Medical™ Guided Empty States",
        mainSubtitle: "Warm, reassuring onboarding cards guiding new patients to their first respiratory check",
        howItWorksHeading: "How your first check works",
        skipBtn: "Maybe later",
        restoreBtn: "Show welcome guide",
        dismissedNotice: "Welcome guide hidden. You can restore it anytime.",
        footerNote: "Designed for calm, stress-free first visits following One Medical UX standards."
      };
    }
    return {
      brandTag: "بداية ترحيبية™",
      mainTitle: "شاشات الحالة الفارغة الترحيبية (One Medical™)",
      mainSubtitle: "شاشات إرشادية ودودة توجه المستخدم الجديد لإجراء أول تقييم تنفسي بضغطة زر",
      howItWorksHeading: "كيف تتم خطواتك الأولى؟",
      skipBtn: "لاحقاً",
      restoreBtn: "إظهار الدليل الترحيبي",
      dismissedNotice: "تم إخفاء الدليل الترحيبي. يمكنك إظهاره في أي وقت.",
      footerNote: "تجربة هادئة وواضحة للزيارة الأولى وفق معايير One Medical."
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
    activeScreen: "assessments",
    dismissed: false,
    lastActionScreen: null
  };

  function getScreenById(id) {
    for (var i = 0; i < EMPTY_STATE_SCREENS.length; i++) {
      if (EMPTY_STATE_SCREENS[i].id === id) return EMPTY_STATE_SCREENS[i];
    }
    return EMPTY_STATE_SCREENS[0];
  }

  function getControllerState() {
    return {
      lang: _state.lang,
      activeScreen: _state.activeScreen,
      dismissed: _state.dismissed,
      lastActionScreen: _state.lastActionScreen
    };
  }

  function setActiveScreen(screenId) {
    var exists = EMPTY_STATE_SCREENS.some(function (s) { return s.id === screenId; });
    if (exists) {
      _state.activeScreen = screenId;
      _state.dismissed = false;
      rerenderIfMounted();
    }
    return _state.activeScreen;
  }

  function triggerPrimaryAction(screenId) {
    _state.lastActionScreen = screenId || _state.activeScreen;
    return _state.lastActionScreen;
  }

  function dismissWelcome() {
    _state.dismissed = true;
    rerenderIfMounted();
    return true;
  }

  function restoreWelcome() {
    _state.dismissed = false;
    rerenderIfMounted();
    return false;
  }

  function switchLanguage(newLang) {
    _state.lang = newLang === "en" ? "en" : "ar";
    rerenderIfMounted();
    return _state.lang;
  }

  function resetControllerState() {
    _state = {
      lang: "ar",
      activeScreen: "assessments",
      dismissed: false,
      lastActionScreen: null
    };
  }

  function rerenderIfMounted() {
    if (typeof document === "undefined") return;
    var root = document.getElementById("onemedicalEmptyRoot");
    if (root && root.parentElement) {
      root.parentElement.innerHTML = renderOneMedicalEmptyShowcase({
        lang: _state.lang,
        activeScreen: _state.activeScreen,
        dismissed: _state.dismissed
      });
    }
  }

  function renderScreenSwitcher(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var activeScreen = options.activeScreen || "assessments";

    var buttons = EMPTY_STATE_SCREENS.map(function (s) {
      var active = s.id === activeScreen;
      var label = isAr ? s.badgeAr : s.badgeEn;
      return [
        '<button type="button" class="onemedical-empty-tab onemedical-empty-touch-target ' + (active ? 'active' : '') + '"',
        ' id="onemedicalEmptyTab_' + s.id + '"',
        ' aria-pressed="' + (active ? 'true' : 'false') + '"',
        ' onclick="HealthVibes.OneMedicalEmptyUI.setActiveScreen(\'' + s.id + '\')">',
        '  <span aria-hidden="true">' + s.icon + '</span> ' + escapeHtml(label),
        '</button>'
      ].join("");
    }).join("\n    ");

    return [
      '<div class="onemedical-empty-tabs" role="group" aria-label="' + (isAr ? 'اختر شاشة الحالة الفارغة' : 'Choose empty state screen') + '">',
      '    ' + buttons,
      '</div>'
    ].join("\n");
  }

  function renderEmptyStateCard(screenId, options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var s = getScreenById(screenId || options.activeScreen || "assessments");

    var stepsHtml = FIRST_VISIT_STEPS.map(function (step) {
      return '<div class="onemedical-empty-step"><span aria-hidden="true">' + step.icon + '</span> <span>' + escapeHtml(isAr ? step.titleAr : step.titleEn) + '</span></div>';
    }).join("\n      ");

    return [
      '<section class="onemedical-empty-card" id="onemedicalEmptyCard_' + s.id + '" role="region" aria-label="' + escapeHtml(isAr ? s.titleAr : s.titleEn) + '">',
      '  <div class="onemedical-empty-illustration" aria-hidden="true">' + s.icon + '</div>',
      '  <span class="onemedical-empty-time-badge"><bdi class="onemedical-empty-bidi">' + escapeHtml(isAr ? s.timeBadgeAr : s.timeBadgeEn) + '</bdi></span>',
      '  <h3 class="onemedical-empty-card-title">' + escapeHtml(isAr ? s.titleAr : s.titleEn) + '</h3>',
      '  <p class="onemedical-empty-card-body">' + escapeHtml(isAr ? s.bodyAr : s.bodyEn) + '</p>',
      '  <div class="onemedical-empty-steps-wrap">',
      '    <div class="onemedical-empty-steps-title">' + escapeHtml(t.howItWorksHeading) + '</div>',
      '    <div class="onemedical-empty-steps-row">',
      '      ' + stepsHtml,
      '    </div>',
      '  </div>',
      '  <div class="onemedical-empty-cta-row">',
      '    <button type="button" class="onemedical-empty-cta-btn onemedical-empty-touch-target" id="onemedicalEmptyCta_' + s.id + '" onclick="HealthVibes.OneMedicalEmptyUI.triggerPrimaryAction(\'' + s.id + '\')">' + escapeHtml(isAr ? s.ctaAr : s.ctaEn) + '</button>',
      '    <button type="button" class="onemedical-empty-skip-btn onemedical-empty-touch-target" id="onemedicalEmptySkipBtn" onclick="HealthVibes.OneMedicalEmptyUI.dismissWelcome()">' + escapeHtml(t.skipBtn) + '</button>',
      '  </div>',
      '</section>'
    ].join("\n");
  }

  function renderOneMedicalEmptyShowcase(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var activeScreen = options.activeScreen || "assessments";
    var dismissed = Boolean(options.dismissed);

    var bodyHtml = dismissed
      ? [
          '<div class="onemedical-empty-dismissed" role="status" aria-live="polite">',
          '  <p>' + escapeHtml(t.dismissedNotice) + '</p>',
          '  <button type="button" class="onemedical-empty-cta-btn onemedical-empty-touch-target" id="onemedicalEmptyRestoreBtn" onclick="HealthVibes.OneMedicalEmptyUI.restoreWelcome()">' + escapeHtml(t.restoreBtn) + '</button>',
          '</div>'
        ].join("\n")
      : [
          renderScreenSwitcher({ lang: lang, activeScreen: activeScreen }),
          renderEmptyStateCard(activeScreen, { lang: lang })
        ].join("\n");

    return [
      '<div class="onemedical-empty-container ' + (isAr ? 'onemedical-empty-rtl' : 'onemedical-empty-ltr') + '" id="onemedicalEmptyRoot" dir="' + (isAr ? 'rtl' : 'ltr') + '" lang="' + lang + '" role="region" aria-label="' + escapeHtml(t.mainTitle) + '">',
      '  <div class="onemedical-empty-header">',
      '    <div class="onemedical-empty-titles">',
      '      <div class="onemedical-empty-title-row">',
      '        <h2 class="onemedical-empty-main-title">' + escapeHtml(t.mainTitle) + '</h2>',
      '        <span class="onemedical-empty-brand-tag">' + escapeHtml(t.brandTag) + '</span>',
      '      </div>',
      '      <p class="onemedical-empty-main-subtitle">' + escapeHtml(t.mainSubtitle) + '</p>',
      '    </div>',
      '    <div class="onemedical-empty-lang-group">',
      '      <button type="button" class="onemedical-empty-lang-btn onemedical-empty-touch-target ' + (isAr ? 'active' : '') + '" id="onemedicalEmptyLangAr" onclick="HealthVibes.OneMedicalEmptyUI.switchLanguage(\'ar\')">العربية</button>',
      '      <button type="button" class="onemedical-empty-lang-btn onemedical-empty-touch-target ' + (!isAr ? 'active' : '') + '" id="onemedicalEmptyLangEn" onclick="HealthVibes.OneMedicalEmptyUI.switchLanguage(\'en\')">English</button>',
      '    </div>',
      '  </div>',
      bodyHtml,
      '  <div class="onemedical-empty-footer-note">',
      '    <span>' + escapeHtml(t.footerNote) + '</span>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  function auditOneMedicalEmptyUI(renderedHtml) {
    var html = renderedHtml || renderOneMedicalEmptyShowcase();
    var checks = [];
    var failures = [];

    if (html.indexOf("onemedical-empty-touch-target") !== -1) {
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

    if (html.indexOf("One Medical") !== -1) {
      checks.push("ONEMEDICAL_BRANDING_PRESENT");
    } else {
      failures.push("MISSING_ONEMEDICAL_BRANDING");
    }

    var allTabs = EMPTY_STATE_SCREENS.every(function (s) {
      return html.indexOf("onemedicalEmptyTab_" + s.id) !== -1;
    });
    if (allTabs) {
      checks.push("ALL_SCREENS_PRESENT");
    } else {
      failures.push("MISSING_SCREENS");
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

  var OneMedicalEmptyUI = {
    EMPTY_STATE_SCREENS: EMPTY_STATE_SCREENS,
    FIRST_VISIT_STEPS: FIRST_VISIT_STEPS,
    escapeHtml: escapeHtml,
    getTranslations: getTranslations,
    getScreenById: getScreenById,
    getControllerState: getControllerState,
    setActiveScreen: setActiveScreen,
    triggerPrimaryAction: triggerPrimaryAction,
    dismissWelcome: dismissWelcome,
    restoreWelcome: restoreWelcome,
    switchLanguage: switchLanguage,
    resetControllerState: resetControllerState,
    renderScreenSwitcher: renderScreenSwitcher,
    renderEmptyStateCard: renderEmptyStateCard,
    renderOneMedicalEmptyShowcase: renderOneMedicalEmptyShowcase,
    auditOneMedicalEmptyUI: auditOneMedicalEmptyUI
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.OneMedicalEmptyUI = OneMedicalEmptyUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = OneMedicalEmptyUI;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
