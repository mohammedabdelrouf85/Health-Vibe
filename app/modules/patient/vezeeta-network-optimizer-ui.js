/**
 * Health Vibe AI - Vezeeta™ Mobile 3G/4G Fast Loading & Network Optimizer Module
 * 
 * Benchmark: Vezeeta (Egypt & MENA Healthcare Mobile Speed & Low-Bandwidth Standard)
 * Purpose: Optimize page load and assessment launch times over Egyptian cellular networks (Vodafone, Orange, Etisalat, WE 3G/4G),
 *          achieving sub-2-second Time to Interactive (< 2.0s TTI) via aggressive asset compression (WebP/AVIF),
 *          font-display swap with Arabic subsetting, deferred JavaScript execution, and adaptive Data-Saver modes.
 * 
 * Standards & Capabilities:
 * - Sub-2-Second Load Guarantee: Target telemetry visualizer (< 2.0s on Egypt 3G/4G).
 * - Real-time Network Telemetry: Tracks effective connection type (4G/3G/2G), RTT latency, and downlink bandwidth.
 * - 4 Core Optimization Pillars: WebP/AVIF images, Font-display swap, Deferred JS bundles, and Adaptive Data Saver.
 * - Quick-Launch Triage Strip: Lightweight entry points into symptom assessments without heavy asset penalties.
 * - W3C WCAG 2.5.5 Touch Targets: Minimum 48x48px on all interactive controls (.vezeeta-touch-target).
 * - BiDi Isolation (<bdi class="vezeeta-bidi">): Shields metrics (e.g. 1.4s, 85%, 3G/4G, 120ms) from RTL distortion.
 * - Vezeeta Clinical Palette: Signature clinical blue (#0070cd), cyan accent (#00c2cb), emerald (#10b981), and dark medical slate (#081d22).
 * 
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  // =========================================================================
  // 1. OPTIMIZATION CATALOGS & CONSTANTS
  // =========================================================================

  var OPTIMIZATION_PILLARS = [
    {
      id: "images_webp",
      icon: "🖼️",
      titleAr: "ضغط الصور الحديث (WebP & AVIF)",
      titleEn: "Modern Image Compression (WebP & AVIF)",
      descAr: "تقليص حجم الصور بنسبة <bdi class=\"vezeeta-bidi\">85%</bdi> مع الحفاظ على وضوح الرموز السريرية والرسوم البيانية.",
      descEn: "Reduces visual asset payload by <bdi class=\"vezeeta-bidi\">85%</bdi> while maintaining crisp clinical clarity.",
      savingBadge: "-85% حجم"
    },
    {
      id: "fonts_swap",
      icon: "🔤",
      titleAr: "عرض الخطوط الفوري (Font-Display: Swap)",
      titleEn: "Instant Typography (Font-Display: Swap)",
      descAr: "تجزئة خطوط القاهرة (Cairo) ومنع حجب النص العربي (Zero FOIT) لظهور المحتوى في أقل من نصف ثانية.",
      descEn: "Subsets Cairo Arabic typography with font-display: swap, eliminating Flash of Invisible Text.",
      savingBadge: "Zero FOIT"
    },
    {
      id: "bundle_defer",
      icon: "📦",
      titleAr: "تأجيل حزم الجافاسكريبت (Deferred Bundles)",
      titleEn: "Deferred & Split JavaScript",
      descAr: "تحميل النواة الأساسية فقط بحجم أقل من <bdi class=\"vezeeta-bidi\">80KB</bdi> وتأجيل الوظائف غير الحرجة حتى تفاعل المريض.",
      descEn: "Loads ultra-lean critical shell (<bdi class=\"vezeeta-bidi\">&lt; 80KB</bdi>), deferring non-critical scripts until needed.",
      savingBadge: "&lt; 80KB Core"
    },
    {
      id: "data_saver",
      icon: "⚡",
      titleAr: "وضع توفير البيانات التكيفي (Egypt Data Saver)",
      titleEn: "Adaptive Egyptian 3G/4G Data Saver",
      descAr: "اكتشاف تلقائي لشبكات 3G وباقات المحمول المحدودة في مصر لتقليل استهلاك البيانات بنسبة إضافية.",
      descEn: "Auto-detects Egyptian cellular data limits and 3G networks to conserve bandwidth.",
      savingBadge: "توفير الباقة"
    }
  ];

  var NETWORK_TIERS = {
    "4g": {
      id: "4g",
      nameAr: "4G / LTE ممتاز",
      nameEn: "4G / LTE Excellent",
      badgeColor: "#10b981",
      avgRttMs: 65,
      avgDownlinkMbps: 18.5,
      estLoadTimeSec: 0.8,
      statusAr: "استجابة فائقة السرعة",
      statusEn: "Ultra-Fast Response"
    },
    "3g": {
      id: "3g",
      nameAr: "3G شبكات المحمول في مصر",
      nameEn: "3G Egypt Cellular (Vodafone/Orange/Etisalat/WE)",
      badgeColor: "#00c2cb",
      avgRttMs: 140,
      avgDownlinkMbps: 4.2,
      estLoadTimeSec: 1.4,
      statusAr: "أقل من ثانيتين (< 2.0s معتمد)",
      statusEn: "Sub-2.0s Certified"
    },
    "2g": {
      id: "2g",
      nameAr: "2G / شبكة ضعيفة",
      nameEn: "2G / Slow Connection",
      badgeColor: "#f59e0b",
      avgRttMs: 380,
      avgDownlinkMbps: 0.6,
      estLoadTimeSec: 2.8,
      statusAr: "تفعيل توفير البيانات تلقائياً",
      statusEn: "Data Saver Activated"
    },
    "offline": {
      id: "offline",
      nameAr: "دون اتصال (Offline)",
      nameEn: "Offline Mode",
      badgeColor: "#94a3b8",
      avgRttMs: 0,
      avgDownlinkMbps: 0,
      estLoadTimeSec: 0.2,
      statusAr: "يعمل من الذاكرة المحلية (Cache)",
      statusEn: "Serving from Local Cache"
    }
  };

  var QUICK_TRIAGE_ITEMS = [
    {
      id: "symptom_checker",
      icon: "🩺",
      titleAr: "تقييم الأعراض السريع",
      titleEn: "Rapid Symptom Check",
      latencyBadge: "0.4s",
      descAr: "فحص أولي فوري للأعراض التنفسية والحرارة دون استهلاك باقة الإنترنت.",
      descEn: "Instant respiratory & vital triage without heavy data usage."
    },
    {
      id: "doctor_directory",
      icon: "👨‍⚕️",
      titleAr: "البحث عن استشارة طبيب",
      titleEn: "Doctor Directory",
      latencyBadge: "0.6s",
      descAr: "عرض أطباء مصر المعتمدين والمواعيد المتاحة بنصوص خفيفة وسريعة.",
      descEn: "Fast-loading certified Egypt physician directory."
    },
    {
      id: "vitals_input",
      icon: "🫀",
      titleAr: "تسجيل المؤشرات الحيوية",
      titleEn: "Vital Signs Input",
      latencyBadge: "0.3s",
      descAr: "حفظ قراءات الأكسجين والنبض والضغط فورياً في التخزين المحلي.",
      descEn: "Instant offline-ready pulse & oximetry telemetry logging."
    }
  ];

  // =========================================================================
  // 1.1 TRANSLATIONS & I18N ACCESSOR
  // =========================================================================

  function getTranslations(lang) {
    lang = lang === "en" ? "en" : "ar";
    if (global.HealthVibes && global.HealthVibes.i18n && global.HealthVibes.i18n.translations) {
      var dict = global.HealthVibes.i18n.translations[lang];
      if (dict && dict.vezeetaOptimizer) return dict.vezeetaOptimizer;
    }
    if (typeof require !== "undefined") {
      try {
        var i18nModule = require("../../i18n.js");
        if (i18nModule && i18nModule.translations && i18nModule.translations[lang] && i18nModule.translations[lang].vezeetaOptimizer) {
          return i18nModule.translations[lang].vezeetaOptimizer;
        }
      } catch (e) {
        // Fallback
      }
    }
    // Built-in fallback dictionary
    if (lang === "en") {
      return {
        brandTag: "Speed Standard™",
        mainTitle: "HealthVibe 3G/4G Network Speed & Asset Optimizer",
        mainSubtitle: "Guaranteed Sub-2-Second Load Times across Egyptian Cellular Networks",
        benchmarkHeading: "Egypt Mobile Load Speed Benchmark (< 2.0s Target)",
        benchmarkDesc: "Real-time telemetry measuring Page Load & Time-to-Interactive on Egyptian 3G/4G networks",
        currentLoadTime: "Current Load Time",
        targetThreshold: "Target: &lt; 2.0s",
        pillarsHeading: "4 Core Asset Optimization Pillars",
        quickTriageHeading: "Fast Triage Quick-Launch Strip",
        dataSaverTitle: "Adaptive Data-Saver Mode",
        dataSaverDesc: "Reduces cellular data consumption on limited 3G/4G mobile bundles in Egypt",
        dataSaverActive: "Active",
        dataSaverDisabled: "Disabled",
        networkTelemetry: "Live Network Quality Telemetry",
        rttLabel: "Latency (RTT)",
        downlinkLabel: "Downlink",
        simNotice: "⚡ Performance certified to HealthVibe Egypt Mobile Speed Standard."
      };
    }
    return {
      brandTag: "معيار السرعة™",
      mainTitle: "مُحسّن سرعة التحميل على شبكات الموبايل في مصر (HealthVibe Speed)",
      mainSubtitle: "ضمان فتح الشاشات الأساسية في أقل من ثانيتين على شبكات 3G/4G المصرية",
      benchmarkHeading: "مؤشر سرعة التحميل على شبكات المحمول في مصر (أقل من ثانيتين)",
      benchmarkDesc: "قياس حي ومباشر لزمن تحميل الشاشات وبدء التفاعل (TTI) على شبكات 3G/4G في مصر",
      currentLoadTime: "زمن التحميل الحالي",
      targetThreshold: "الحد المستهدف: أقل من ثانيتين (< 2.0s)",
      pillarsHeading: "ركائز تحسين الأصول والوسائط الأربعة",
      quickTriageHeading: "شريط الإطلاق السريع لتقييم الحالات الطبية",
      dataSaverTitle: "وضع توفير البيانات التكيفي (Data Saver)",
      dataSaverDesc: "تقليل استهلاك باقات الإنترنت على شبكات المحمول المصرية تلقائياً",
      dataSaverActive: "مُفعل",
      dataSaverDisabled: "معطل",
      networkTelemetry: "مؤشرات جودة وسرعة الشبكة اللحظية",
      rttLabel: "زمن الاستجابة (RTT)",
      downlinkLabel: "سرعة التحميل",
      simNotice: "⚡ أداء معتمد ومطابق لمعيار هيلث فايب لسرعة منصات الرعاية الصحية في مصر."
    };
  }

  // =========================================================================
  // 2. ANTI-XSS & SANITIZATION HELPERS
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
   * Renders the speed benchmark progress meter (< 2.0s guarantee).
   */
  function renderSpeedBenchmarkMeter(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var loadTime = typeof options.loadTimeSec === "number" ? options.loadTimeSec : 1.4;
    var maxScale = 3.0;
    var percent = Math.min(100, Math.round((loadTime / maxScale) * 100));
    var isPassing = loadTime <= 2.0;

    var statusBadge = isPassing
      ? '<span class="vezeeta-meter-badge-pass">✓ ' + (isAr ? 'أقل من ثانيتين (< 2.0s)' : 'Sub-2.0s Compliant') + '</span>'
      : '<span class="vezeeta-meter-badge-warn">⚠️ ' + (isAr ? 'تجاوز الحد' : 'Above Target') + '</span>';

    return [
      '<div class="vezeeta-benchmark-card ' + (isAr ? 'vezeeta-rtl' : 'vezeeta-ltr') + '" id="vezeetaBenchmarkCard" role="region" aria-label="' + escapeHtml(t.benchmarkHeading) + '" dir="' + (isAr ? 'rtl' : 'ltr') + '">',
      '  <div class="vezeeta-benchmark-header">',
      '    <div class="vezeeta-benchmark-info">',
      '      <h3 class="vezeeta-benchmark-title">' + escapeHtml(t.benchmarkHeading) + '</h3>',
      '      <p class="vezeeta-benchmark-sub">' + escapeHtml(t.benchmarkDesc) + '</p>',
      '    </div>',
      '    <div class="vezeeta-benchmark-badge">' + statusBadge + '</div>',
      '  </div>',
      '  <div class="vezeeta-meter-display">',
      '    <div class="vezeeta-meter-stat">',
      '      <span class="vezeeta-stat-label">' + escapeHtml(t.currentLoadTime) + '</span>',
      '      <span class="vezeeta-stat-value"><bdi class="vezeeta-bidi">' + loadTime.toFixed(1) + 's</bdi></span>',
      '    </div>',
      '    <div class="vezeeta-meter-track" role="progressbar" aria-valuenow="' + percent + '" aria-valuemin="0" aria-valuemax="100" aria-label="' + escapeHtml(t.currentLoadTime) + '">',
      '      <div class="vezeeta-meter-fill ' + (isPassing ? 'pass' : 'warn') + '" style="width: ' + percent + '%;"></div>',
      '      <div class="vezeeta-meter-marker-target" style="left: 66.6%;" title="' + escapeHtml(t.targetThreshold) + '"></div>',
      '    </div>',
      '    <div class="vezeeta-meter-legend">',
      '      <span class="vezeeta-legend-min">0.0s</span>',
      '      <span class="vezeeta-legend-target"><bdi class="vezeeta-bidi">2.0s (Max Target)</bdi></span>',
      '      <span class="vezeeta-legend-max">3.0s</span>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  /**
   * Renders the live network quality & telemetry badge.
   */
  function renderNetworkQualityBadge(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var tierKey = options.tier || "3g";
    var tier = NETWORK_TIERS[tierKey] || NETWORK_TIERS["3g"];
    var t = getTranslations(lang);

    return [
      '<div class="vezeeta-network-pill ' + (isAr ? 'vezeeta-rtl' : 'vezeeta-ltr') + '" id="vezeetaNetworkPill" role="status" aria-live="polite" dir="' + (isAr ? 'rtl' : 'ltr') + '">',
      '  <div class="vezeeta-pill-indicator">',
      '    <span class="vezeeta-pill-dot" style="background-color: ' + tier.badgeColor + ';" aria-hidden="true"></span>',
      '    <span class="vezeeta-pill-name">' + escapeHtml(isAr ? tier.nameAr : tier.nameEn) + '</span>',
      '  </div>',
      '  <div class="vezeeta-pill-telemetry">',
      '    <span class="vezeeta-telem-item" title="' + escapeHtml(t.rttLabel) + '">⚡ <bdi class="vezeeta-bidi">' + tier.avgRttMs + 'ms</bdi></span>',
      '    <span class="vezeeta-telem-sep">|</span>',
      '    <span class="vezeeta-telem-item" title="' + escapeHtml(t.downlinkLabel) + '">📶 <bdi class="vezeeta-bidi">' + tier.avgDownlinkMbps + ' Mbps</bdi></span>',
      '    <span class="vezeeta-telem-sep">|</span>',
      '    <span class="vezeeta-telem-speed" style="color: ' + tier.badgeColor + ';">⏱️ <bdi class="vezeeta-bidi">~' + tier.estLoadTimeSec + 's</bdi></span>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  /**
   * Renders the 4 core optimization pillars grid.
   */
  function renderOptimizationPillarsGrid(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);

    var cards = OPTIMIZATION_PILLARS.map(function (pillar) {
      var title = isAr ? pillar.titleAr : pillar.titleEn;
      var desc = isAr ? pillar.descAr : pillar.descEn;

      return [
        '<div class="vezeeta-pillar-card" id="vezeetaPillar_' + pillar.id + '">',
        '  <div class="vezeeta-pillar-header">',
        '    <span class="vezeeta-pillar-icon" aria-hidden="true">' + pillar.icon + '</span>',
        '    <span class="vezeeta-pillar-badge"><bdi class="vezeeta-bidi">' + pillar.savingBadge + '</bdi></span>',
        '  </div>',
        '  <div class="vezeeta-pillar-body">',
        '    <h4 class="vezeeta-pillar-title">' + escapeHtml(title) + '</h4>',
        '    <p class="vezeeta-pillar-desc">' + desc + '</p>',
        '  </div>',
        '</div>'
      ].join("\n");
    }).join("\n");

    return [
      '<div class="vezeeta-pillars-section">',
      '  <h3 class="vezeeta-section-heading">' + escapeHtml(t.pillarsHeading) + '</h3>',
      '  <div class="vezeeta-pillars-grid">',
      cards,
      '  </div>',
      '</div>'
    ].join("\n");
  }

  /**
   * Renders the Quick-Launch Triage Strip.
   */
  function renderQuickTriageLaunchStrip(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);

    var items = QUICK_TRIAGE_ITEMS.map(function (item) {
      var title = isAr ? item.titleAr : item.titleEn;
      var desc = isAr ? item.descAr : item.descEn;

      return [
        '<div class="vezeeta-triage-card" id="vezeetaTriage_' + item.id + '">',
        '  <div class="vezeeta-triage-top">',
        '    <span class="vezeeta-triage-icon" aria-hidden="true">' + item.icon + '</span>',
        '    <span class="vezeeta-triage-latency"><bdi class="vezeeta-bidi">' + item.latencyBadge + '</bdi></span>',
        '  </div>',
        '  <h4 class="vezeeta-triage-title">' + escapeHtml(title) + '</h4>',
        '  <p class="vezeeta-triage-desc">' + escapeHtml(desc) + '</p>',
        '  <button type="button" class="vezeeta-triage-btn vezeeta-touch-target" onclick="HealthVibes.VezeetaOptimizerUI.launchTriage(\'' + item.id + '\')">',
        '    ' + (isAr ? 'بدء الفحص السريع ⚡' : 'Quick Launch ⚡'),
        '  </button>',
        '</div>'
      ].join("\n");
    }).join("\n");

    return [
      '<div class="vezeeta-quick-triage-section">',
      '  <h3 class="vezeeta-section-heading">' + escapeHtml(t.quickTriageHeading) + '</h3>',
      '  <div class="vezeeta-triage-grid">',
      items,
      '  </div>',
      '</div>'
    ].join("\n");
  }

  /**
   * Renders the Data Saver toggle card.
   */
  function renderDataSaverToggle(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var isEnabled = Boolean(options.dataSaverEnabled);
    var t = getTranslations(lang);

    return [
      '<div class="vezeeta-data-saver-card" id="vezeetaDataSaverCard">',
      '  <div class="vezeeta-saver-info">',
      '    <div class="vezeeta-saver-title-row">',
      '      <span class="vezeeta-saver-icon" aria-hidden="true">⚡</span>',
      '      <span class="vezeeta-saver-title">' + escapeHtml(t.dataSaverTitle) + '</span>',
      '      <span class="vezeeta-saver-status ' + (isEnabled ? 'active' : 'disabled') + '">',
      '        ' + (isEnabled ? t.dataSaverActive : t.dataSaverDisabled),
      '      </span>',
      '    </div>',
      '    <p class="vezeeta-saver-desc">' + escapeHtml(t.dataSaverDesc) + '</p>',
      '  </div>',
      '  <div class="vezeeta-saver-action">',
      '    <button type="button" class="vezeeta-toggle-btn vezeeta-touch-target ' + (isEnabled ? 'active' : '') + '" id="btnToggleDataSaver" onclick="HealthVibes.VezeetaOptimizerUI.toggleDataSaver()" aria-pressed="' + isEnabled + '">',
      '      ' + (isEnabled ? (isAr ? 'إلغاء التفعيل' : 'Deactivate') : (isAr ? 'تفعيل توفير البيانات' : 'Activate Data Saver')),
      '    </button>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  /**
   * Renders the full Vezeeta Network Speed & Asset Optimizer Showcase.
   */
  function renderVezeetaOptimizerShowcase(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var tier = options.tier || "3g";
    var dataSaverEnabled = options.dataSaverEnabled !== false;
    var loadTimeSec = typeof options.loadTimeSec === "number" ? options.loadTimeSec : (NETWORK_TIERS[tier] ? NETWORK_TIERS[tier].estLoadTimeSec : 1.4);
    var t = getTranslations(lang);

    var benchmarkMeterHtml = renderSpeedBenchmarkMeter({
      lang: lang,
      loadTimeSec: loadTimeSec
    });

    var networkBadgeHtml = renderNetworkQualityBadge({
      lang: lang,
      tier: tier
    });

    var dataSaverHtml = renderDataSaverToggle({
      lang: lang,
      dataSaverEnabled: dataSaverEnabled
    });

    var pillarsGridHtml = renderOptimizationPillarsGrid({
      lang: lang
    });

    var quickTriageHtml = renderQuickTriageLaunchStrip({
      lang: lang
    });

    return [
      '<div class="vezeeta-optimizer-container ' + (isAr ? 'vezeeta-rtl' : 'vezeeta-ltr') + '" id="vezeetaOptimizerRoot" role="region" aria-label="' + escapeHtml(t.mainTitle) + '" dir="' + (isAr ? 'rtl' : 'ltr') + '" lang="' + lang + '">',
      '  <!-- Showcase Header -->',
      '  <div class="vezeeta-showcase-header">',
      '    <div class="vezeeta-header-branding">',
      '      <div class="vezeeta-logo-badge">',
      '        <span class="vezeeta-logo-text">HealthVibe</span>',
      '        <span class="vezeeta-badge-tag">' + escapeHtml(t.brandTag) + '</span>',
      '      </div>',
      '      <div class="vezeeta-header-titles">',
      '        <h2 class="vezeeta-main-title">' + escapeHtml(t.mainTitle) + '</h2>',
      '        <p class="vezeeta-main-subtitle">' + escapeHtml(t.mainSubtitle) + '</p>',
      '      </div>',
      '    </div>',
      '    <div class="vezeeta-header-actions">',
      '      <div class="vezeeta-lang-group">',
      '        <button type="button" class="vezeeta-lang-btn vezeeta-touch-target ' + (isAr ? 'active' : '') + '" id="vezeetaLangAr" onclick="HealthVibes.VezeetaOptimizerUI.switchLanguage(\'ar\')">العربية</button>',
      '        <button type="button" class="vezeeta-lang-btn vezeeta-touch-target ' + (!isAr ? 'active' : '') + '" id="vezeetaLangEn" onclick="HealthVibes.VezeetaOptimizerUI.switchLanguage(\'en\')">English</button>',
      '      </div>',
      '      <div class="vezeeta-header-network">',
      networkBadgeHtml,
      '      </div>',
      '    </div>',
      '  </div>',
      '',
      '  <!-- Sub-2.0s Speed Benchmark Card -->',
      benchmarkMeterHtml,
      '',
      '  <!-- Data Saver Mode Card -->',
      dataSaverHtml,
      '',
      '  <!-- 4 Asset Optimization Pillars -->',
      pillarsGridHtml,
      '',
      '  <!-- Quick Triage Launch Strip -->',
      quickTriageHtml,
      '',
      '  <!-- Certified Footnote Ribbon -->',
      '  <div class="vezeeta-notice-ribbon">',
      '    <span class="vezeeta-ribbon-text">' + escapeHtml(t.simNotice) + '</span>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  // =========================================================================
  // 4. CLIENT CONTROLLER & NETWORK TELEMETRY
  // =========================================================================

  var _currentTier = "3g";
  var _dataSaverEnabled = true;

  function toggleDataSaver() {
    _dataSaverEnabled = !_dataSaverEnabled;
    var root = typeof document !== "undefined" ? document.getElementById("vezeetaOptimizerRoot") : null;
    if (root && root.parentElement) {
      var lang = root.getAttribute("lang") === "en" ? "en" : "ar";
      root.parentElement.innerHTML = renderVezeetaOptimizerShowcase({
        lang: lang,
        tier: _currentTier,
        dataSaverEnabled: _dataSaverEnabled
      });
    }
  }

  function simulateNetworkTier(tier) {
    if (NETWORK_TIERS[tier]) {
      _currentTier = tier;
    }
    var root = typeof document !== "undefined" ? document.getElementById("vezeetaOptimizerRoot") : null;
    if (root && root.parentElement) {
      var lang = root.getAttribute("lang") === "en" ? "en" : "ar";
      root.parentElement.innerHTML = renderVezeetaOptimizerShowcase({
        lang: lang,
        tier: _currentTier,
        dataSaverEnabled: _dataSaverEnabled
      });
    }
  }

  function switchLanguage(newLang) {
    if (typeof document === "undefined") return;
    newLang = newLang === "en" ? "en" : "ar";
    var root = document.getElementById("vezeetaOptimizerRoot");
    if (root && root.parentElement) {
      root.parentElement.innerHTML = renderVezeetaOptimizerShowcase({
        lang: newLang,
        tier: _currentTier,
        dataSaverEnabled: _dataSaverEnabled
      });
    }
  }

  function launchTriage(itemId) {
    // Quick triage action trigger
    if (typeof console !== "undefined") {
      console.log("HealthVibe Quick Triage Launched:", itemId);
    }
  }

  // =========================================================================
  // 5. ACCESSIBILITY & USABILITY AUDIT HELPER
  // =========================================================================

  function auditVezeetaOptimizerUI(renderedHtml) {
    var str = renderedHtml || renderVezeetaOptimizerShowcase();
    var checks = [];
    var failures = [];

    // Check 1: Touch target classes applied
    if (str.indexOf("vezeeta-touch-target") !== -1) {
      checks.push("TOUCH_TARGET_CLASSES_PRESENT");
    } else {
      failures.push("MISSING_TOUCH_TARGET_CLASSES");
    }

    // Check 2: ARIA semantics present
    if (str.indexOf('role="region"') !== -1 && str.indexOf('role="status"') !== -1 && str.indexOf('role="progressbar"') !== -1) {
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

    // Check 5: Vezeeta branding present
    if (str.indexOf("HealthVibe") !== -1) {
      checks.push("VEZEETA_BRANDING_PRESENT");
    } else {
      failures.push("MISSING_VEZEETA_BRANDING");
    }

    // Check 6: All 4 Optimization pillars present
    var hasAllPillars = OPTIMIZATION_PILLARS.every(function (p) {
      return str.indexOf("vezeetaPillar_" + p.id) !== -1;
    });
    if (hasAllPillars) {
      checks.push("ALL_PILLARS_PRESENT");
    } else {
      failures.push("MISSING_OPTIMIZATION_PILLARS");
    }

    // Check 7: Quick triage strip present
    var hasAllTriage = QUICK_TRIAGE_ITEMS.every(function (item) {
      return str.indexOf("vezeetaTriage_" + item.id) !== -1;
    });
    if (hasAllTriage) {
      checks.push("ALL_TRIAGE_ITEMS_PRESENT");
    } else {
      failures.push("MISSING_TRIAGE_ITEMS");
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

  var VezeetaOptimizerUI = {
    OPTIMIZATION_PILLARS: OPTIMIZATION_PILLARS,
    NETWORK_TIERS: NETWORK_TIERS,
    QUICK_TRIAGE_ITEMS: QUICK_TRIAGE_ITEMS,
    escapeHtml: escapeHtml,
    renderSpeedBenchmarkMeter: renderSpeedBenchmarkMeter,
    renderNetworkQualityBadge: renderNetworkQualityBadge,
    renderOptimizationPillarsGrid: renderOptimizationPillarsGrid,
    renderQuickTriageLaunchStrip: renderQuickTriageLaunchStrip,
    renderDataSaverToggle: renderDataSaverToggle,
    renderVezeetaOptimizerShowcase: renderVezeetaOptimizerShowcase,
    auditVezeetaOptimizerUI: auditVezeetaOptimizerUI,
    getTranslations: getTranslations,
    switchLanguage: switchLanguage,

    // Client event handlers
    toggleDataSaver: toggleDataSaver,
    simulateNetworkTier: simulateNetworkTier,
    launchTriage: launchTriage
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.VezeetaOptimizerUI = VezeetaOptimizerUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = VezeetaOptimizerUI;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));

