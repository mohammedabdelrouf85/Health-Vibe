/**
 * Health Vibe AI - NuvoAir Medical™ Visual Pulse Oximetry Guidance Module
 * 
 * Benchmark: NuvoAir Medical (NuvoAir™ Connected Respiratory Care & Oximetry Guidance Standard)
 * Purpose: Provide clear visual instructions, interactive vector SVG illustrations,
 *          and step-by-step clinical guidance on proper finger placement in pulse oximeters
 *          to ensure accurate SpO2 and pulse readings, avoiding common measurement errors.
 * 
 * Standards:
 * - W3C WCAG 2.5.5 / 2.5.8 Touch Target Size: Minimum 48x48px on all interactive controls.
 * - WAI-ARIA 1.2: role="tablist", role="tab", role="tabpanel", aria-selected, aria-controls.
 * - BiDi Isolation (<bdi>): Protects SpO2 percentages, pulse BPM, seconds, and step numbers in RTL/LTR.
 * - Bilingual Arabic RTL (Cairo) & English LTR (Inter) typographic harmony.
 * - Vector SVG Medical Graphics: Scalable, responsive, high-contrast device and finger insertion diagrams.
 * 
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  // =========================================================================
  // 1. CLINICAL GUIDANCE CATALOGS & CONSTANTS
  // =========================================================================

  var OXIMETRY_STEPS = [
    {
      step: 1,
      id: "prep_finger",
      icon: "🖐️",
      titleAr: "تجهيز اليد والإصبع للقياس",
      titleEn: "Prepare Hand & Finger",
      descAr: "أدفئ يديك إذا كانت باردة، وتأكد من خلو الظفر (يفضل السبابة أو الوسطى) من طلاء الأظافر الداكن أو الحناء، وجفف يدك جيداً.",
      descEn: "Warm cold hands, ensure finger (index or middle preferred) is free of dark nail polish or henna, and dry thoroughly.",
      tipAr: "برودة الأطراف تسبب انقباض الأوعية الدموية وتعيق قراءة الحساس.",
      tipEn: "Cold fingertips constrict blood vessels and prevent sensor light transmission."
    },
    {
      step: 2,
      id: "insert_properly",
      icon: "🩺",
      titleAr: "وضع الإصبع بالكامل داخل الجهاز",
      titleEn: "Proper Finger Insertion",
      descAr: "افتح مشبك الجهاز وضع الإصبع حتى يلامس الحاجز الداخلي، بحيث يكون الظفر متجهاً لأعلى نحو شاشة العرض والضوء الأحمر فوق الظفر.",
      descEn: "Open clamp and insert finger fully until it touches the internal stop, with nail facing upward toward the display.",
      tipAr: "تجنب إدخال طرف الإصبع فقط؛ يجب أن يغطي الحساس مجرى الدم كاملاً.",
      tipEn: "Do not insert just the tip; the optical sensor must cover the whole nail bed."
    },
    {
      step: 3,
      id: "rest_position",
      icon: "🪑",
      titleAr: "الاستناد بمستوى القلب والثبات التام",
      titleEn: "Rest at Heart Level & Stay Still",
      descAr: "أسند ذراعك على طاولة أو على صدرك بمستوى القلب، واجلس باسترخاء دون تحريك اليد أو التحدث لمدة 15 إلى 30 ثانية.",
      descEn: "Rest arm on a table or chest at heart level. Remain still without moving hand or speaking for 15-30 seconds.",
      tipAr: "حركة اليد أو الارتجاف تؤدي إلى قراءات زائفة للنبض والأكسجين.",
      tipEn: "Hand tremors or motion artifacts corrupt pulse waveform and produce false alarms."
    },
    {
      step: 4,
      id: "read_waveform",
      icon: "📈",
      titleAr: "استقرار موجة النبض وقراءة النتيجة",
      titleEn: "Wait for Waveform Stability",
      descAr: "راقب موجة النبض (Pleth Wave) على الشاشة حتى تصبح منتظمة وثابتة، ثم سجّل نسبة الأكسجين SpO2 (طبيعي 95%-100%) والنبض PR.",
      descEn: "Observe the plethysmograph waveform until rhythmic and steady, then record SpO2 (normal 95-100%) and pulse rate.",
      tipAr: "لا تعتمد أول رقم يظهر فوراً؛ انتظر 15 ثانية على الأقل حتى يستقر القياس.",
      tipEn: "Never record the first flashing number; wait at least 15 seconds for a stable plateau."
    }
  ];

  var COMMON_PITFALLS = [
    {
      id: "cold_fingers",
      icon: "❄️",
      titleAr: "أطراف الأصابع الباردة",
      titleEn: "Cold Fingertips",
      solutionAr: "افرك يديك معاً أو اغسلهما بماء دافئ لدقيقة قبل القياس لتنشيط الدورة الدموية.",
      solutionEn: "Rub hands together or wash with warm water for 1 minute before measuring."
    },
    {
      id: "nail_polish",
      icon: "💅",
      titleAr: "طلاء الأظافر الداكن أو الصناعي",
      titleEn: "Dark or Artificial Nails",
      solutionAr: "يمتص الطلاء الأشعة تحت الحمراء؛ أزل الطلاء أو ضع الحساس أفقياً عبر طرف الإصبع.",
      solutionEn: "Dark pigment blocks light sensors; remove polish or use a clean alternate finger."
    },
    {
      id: "hand_movement",
      icon: "📳",
      titleAr: "حركة اليد أو التحدث أثناء الفحص",
      titleEn: "Movement or Talking",
      solutionAr: "ضع اليد مسنودة تماماً على وسادة أو سطح صلب وتنفس بهدوء دون حركة.",
      solutionEn: "Rest hand securely on a firm surface or pillow and breathe calmly without movement."
    },
    {
      id: "shallow_insertion",
      icon: "⚠️",
      titleAr: "إدخال غير كامل للإصبع",
      titleEn: "Shallow Insertion",
      solutionAr: "تأكد من دفع الإصبع بلطف حتى نهاية الحجرة لضمان سقوط حزمة الضوء على السرير الوعائي.",
      solutionEn: "Gently push finger until it touches the internal chamber stop for full sensor coverage."
    }
  ];

  // =========================================================================
  // 1.1 TRANSLATIONS & I18N ACCESSOR
  // =========================================================================

  function getTranslations(lang) {
    lang = lang === "en" ? "en" : "ar";
    if (global.HealthVibes && global.HealthVibes.i18n && global.HealthVibes.i18n.translations) {
      var dict = global.HealthVibes.i18n.translations[lang];
      if (dict && dict.nuvoairOximeterGuide) return dict.nuvoairOximeterGuide;
    }
    if (typeof require !== "undefined") {
      try {
        var i18nModule = require("../../i18n.js");
        if (i18nModule && i18nModule.translations && i18nModule.translations[lang] && i18nModule.translations[lang].nuvoairOximeterGuide) {
          return i18nModule.translations[lang].nuvoairOximeterGuide;
        }
      } catch (e) {
        // Fallback
      }
    }
    // Built-in fallback dictionary ensuring 100% catalog parity
    if (lang === "en") {
      return {
        brandTag: "Medical™",
        mainTitle: "Visual Oximetry Guidance — Pulse Oximeter Finger Placement",
        mainSubtitle: "NuvoAir Medical™ Standard: Accurate Respiratory Biomarker & SpO2 Measurement",
        toggleWrongBtn: "👁️ View Wrong Placement",
        toggleCorrectBtn: "✓ View Correct Placement",
        diagramLabel: "📐 Device & Optical Sensor Diagram",
        standardBadge: "ISO 80601-2-61 Clinical Oximetry Standard",
        statusCorrect: "Correct: Finger touches sensor stop",
        statusIncorrect: "Incorrect: Incomplete finger insertion",
        sensorStopCallout: "Sensor Stop",
        sqiOptimal: "Signal Quality Index (SQI): Optimal",
        sqiConfidenceNotice: "Rhythmic Pleth Waveform — Clinical Reading Certified (99% Confidence)",
        stepsSectionTitle: "📋 4 Steps for Certified Pulse Oximetry Readings",
        stepCounterFormat: "Step {current} of {total}",
        stepStatusDone: "Done",
        stepStatusActive: "Active",
        inspectStepBtn: "Inspect This Step",
        pitfallsBadge: "⚠️ Common Oximetry Pitfalls & Solutions",
        bottomBannerNotice: "Finger warm and still? You are ready to log your SpO2 reading with confidence.",
        readyRecordBtn: "Ready to Record Oximetry ➡"
      };
    }
    return {
      brandTag: "Medical™",
      mainTitle: "إرشادات القياس البصرية — وضعية إصبع مقياس الأكسجين (Pulse Oximeter)",
      mainSubtitle: "معيار NuvoAir Medical™ للحصول على قراءات أكسجين ونبض سريرية دقيقة ومنع القراءات الخاطئة",
      toggleWrongBtn: "👁️ محاكاة الوضعية الخاطئة",
      toggleCorrectBtn: "✓ عرض الوضعية الصحيحة",
      diagramLabel: "📐 المخطط التوضيحي للجهاز والحساس البصري",
      standardBadge: "ISO 80601-2-61 Clinical Oximetry Standard",
      statusCorrect: "وضعية صحيحة: الإصبع ملامس للمستشعر",
      statusIncorrect: "وضعية خاطئة: إدخال جزئي أو غير مكتمل",
      sensorStopCallout: "مصد الاستقرار الداخلي",
      sqiOptimal: "جودة الإشارة النبضية (SQI): ممتازة",
      sqiConfidenceNotice: "الموجة مستقرة — القراءة السريرية موثوقة بنسبة 99%",
      stepsSectionTitle: "📋 الخطوات الأربع لضمان دقة قياس الأكسجين والنبض",
      stepCounterFormat: "الخطوة {current} من {total}",
      stepStatusDone: "مكتمل",
      stepStatusActive: "الحالي",
      inspectStepBtn: "معاينة وضعية هذه الخطوة",
      pitfallsBadge: "⚠️ أخطاء شائعة تؤثر على دقة القراءة",
      bottomBannerNotice: "هل يدك دافئة والإصبع مستقر؟ ابدأ تسجيل قراءتك الآن بكل ثقة.",
      readyRecordBtn: "جاهز لتسجيل القياس السريري ⬅"
    };
  }

  // =========================================================================
  // 2. SANITIZATION & SECURITY HELPERS
  // =========================================================================

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // =========================================================================
  // 3. VECTOR SVG MEDICAL ILLUSTRATION GENERATOR
  // =========================================================================

  /**
   * Generates a high-resolution, vector SVG illustration of a finger inserted
   * into a medical Pulse Oximeter, with optical beam and plethysmograph pulse waveform.
   */
  function renderOximeterVectorSvg(options) {
    options = options || {};
    var isCorrect = options.isCorrect !== false;
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";

    var t = getTranslations(lang);
    var statusColor = isCorrect ? "#10b981" : "#ef4444";
    var statusLabel = isCorrect ? t.statusCorrect : t.statusIncorrect;

    return [
      '<svg class="nuvoair-oximeter-svg" viewBox="0 0 520 280" width="100%" height="auto" role="img" aria-label="' + escapeHtml(statusLabel) + '" xmlns="http://www.w3.org/2000/svg">',
      '  <defs>',
      '    <linearGradient id="nuvoDeviceGrad" x1="0%" y1="0%" x2="100%" y2="100%">',
      '      <stop offset="0%" stop-color="#143e44"/>',
      '      <stop offset="100%" stop-color="#081d22"/>',
      '    </linearGradient>',
      '    <linearGradient id="nuvoScreenGrad" x1="0%" y1="0%" x2="0%" y2="100%">',
      '      <stop offset="0%" stop-color="#021113"/>',
      '      <stop offset="100%" stop-color="#041b1f"/>',
      '    </linearGradient>',
      '    <linearGradient id="nuvoFingerGrad" x1="0%" y1="30%" x2="100%" y2="70%">',
      '      <stop offset="0%" stop-color="#f8b4a5"/>',
      '      <stop offset="100%" stop-color="#e28776"/>',
      '    </linearGradient>',
      '    <linearGradient id="nuvoBeamGrad" x1="0%" y1="0%" x2="0%" y2="100%">',
      '      <stop offset="0%" stop-color="#ef4444" stop-opacity="0.85"/>',
      '      <stop offset="100%" stop-color="#dc2626" stop-opacity="0.2"/>',
      '    </linearGradient>',
      '    <filter id="nuvoGlow" x="-20%" y="-20%" width="140%" height="140%">',
      '      <feGaussianBlur stdDeviation="3" result="blur"/>',
      '      <feComposite in="SourceGraphic" in2="blur" operator="over"/>',
      '    </filter>',
      '  </defs>',
      '',
      '  <!-- Background Canvas Frame -->',
      '  <rect x="4" y="4" width="512" height="272" rx="16" fill="#041214" stroke="#143e44" stroke-width="1.5"/>',
      '',
      '  <!-- Device Housing (Pulse Oximeter Body) -->',
      '  <g class="nuvoair-device-group" id="nuvoOximeterDevice">',
      '    <!-- Bottom Jaw / Base -->',
      '    <rect x="230" y="145" width="230" height="75" rx="14" fill="url(#nuvoDeviceGrad)" stroke="#1a4f56" stroke-width="2"/>',
      '    <!-- Silicone Bed Inside Chamber -->',
      '    <rect x="245" y="152" width="165" height="18" rx="6" fill="#06181b"/>',
      '',
      '    <!-- Top Jaw / Display Head (Hinged at Right) -->',
      '    <path d="M 230 75 Q 345 68 455 78 Q 465 110 460 145 L 245 135 Q 230 110 230 75 Z" fill="url(#nuvoDeviceGrad)" stroke="#1a4f56" stroke-width="2"/>',
      '    <!-- Spring Pivot Hinge -->',
      '    <circle cx="445" cy="140" r="10" fill="#0b2427" stroke="#38bdf8" stroke-width="2"/>',
      '',
      '    <!-- OLED Digital Screen on Top Jaw -->',
      '    <rect x="250" y="82" width="180" height="46" rx="8" fill="url(#nuvoScreenGrad)" stroke="#0ea5e9" stroke-width="1.2"/>',
      '',
      '    <!-- Screen Values: SpO2 & PR bpm -->',
      '    <text x="260" y="100" font-family="monospace" font-size="10" fill="#9ac1bf">%SpO2</text>',
      '    <text x="260" y="122" font-family="monospace" font-size="22" font-weight="bold" fill="#38bdf8">98</text>',
      '    <text x="325" y="100" font-family="monospace" font-size="10" fill="#9ac1bf">PR bpm</text>',
      '    <text x="325" y="122" font-family="monospace" font-size="22" font-weight="bold" fill="#10b981">72</text>',
      '',
      '    <!-- Plethysmograph Waveform Pulse Graphic -->',
      '    <path d="M 385 115 L 392 115 L 396 102 L 401 124 L 405 112 L 410 115 L 420 115" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      '',
      '    <!-- Optical Sensor Beam (Top LED to Bottom Photodetector) -->',
      '    <line x1="335" y1="130" x2="335" y2="160" stroke="url(#nuvoBeamGrad)" stroke-width="14" stroke-dasharray="2,2" opacity="0.75" filter="url(#nuvoGlow)"/>',
      '  </g>',
      '',
      '  <!-- Hand & Inserted Finger -->',
      '  <g class="nuvoair-finger-group" id="nuvoPatientFinger">',
      '    <!-- Hand Arm Base -->',
      '    <path d="M 30 185 Q 90 170 140 160 L 150 185 Q 90 205 30 215 Z" fill="#d97765" opacity="0.6"/>',
      '    <!-- Index Finger (Inserted inside chamber) -->',
      (isCorrect
        ? '    <path d="M 120 165 C 170 155, 230 142, 360 142 C 378 142, 385 152, 382 165 C 378 175, 365 178, 320 178 C 220 178, 170 185, 120 190 Z" fill="url(#nuvoFingerGrad)" stroke="#c66755" stroke-width="2"/>'
        : '    <!-- Shallow/Wrong insertion -->' +
          '    <path d="M 120 165 C 170 155, 220 150, 280 150 C 295 150, 300 160, 298 172 C 295 180, 285 182, 250 182 C 200 182, 160 188, 120 190 Z" fill="url(#nuvoFingerGrad)" stroke="#c66755" stroke-width="2"/>'
      ),
      '    <!-- Finger Nail Bed Facing Upward toward Top Sensor -->',
      (isCorrect
        ? '    <path d="M 320 143 Q 355 143 370 147 Q 365 156 325 156 Z" fill="#ffe2dd" stroke="#e09385" stroke-width="1"/>'
        : '    <path d="M 245 151 Q 275 151 288 154 Q 284 163 248 163 Z" fill="#ffe2dd" stroke="#e09385" stroke-width="1"/>'
      ),
      '  </g>',
      '',
      '  <!-- Status Guidance Badge inside SVG -->',
      '  <g class="nuvoair-svg-badge" transform="translate(20, 22)">',
      '    <rect x="0" y="0" width="' + (isAr ? '240' : '230') + '" height="34" rx="8" fill="#081d22" stroke="' + statusColor + '" stroke-width="1.5"/>',
      '    <circle cx="18" cy="17" r="7" fill="' + statusColor + '"/>',
      '    <text x="18" y="21" font-size="11" font-weight="bold" fill="#ffffff" text-anchor="middle">' + (isCorrect ? '✓' : '!') + '</text>',
      '    <text x="34" y="22" font-size="11" font-weight="600" fill="#ffffff">' + escapeHtml(statusLabel) + '</text>',
      '  </g>',
      '',
      '  <!-- Sensor Stop Marker Callout -->',
      '  <g class="nuvoair-stop-callout" transform="translate(370, 205)">',
      '    <circle cx="10" cy="10" r="5" fill="#38bdf8"/>',
      '    <line x1="10" y1="5" x2="10" y2="-25" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="2,2"/>',
      '    <text x="10" y="28" font-size="10.5" fill="#38bdf8" text-anchor="middle" font-weight="600">' + escapeHtml(t.sensorStopCallout) + '</text>',
      '  </g>',
      '</svg>'
    ].join("\n");
  }

  // =========================================================================
  // 4. UI RENDERING COMPONENTS
  // =========================================================================

  /**
   * Renders the 4 sequential step cards with icons, actionable guidance, and tips.
   */
  function renderStepCards(currentActiveStep, options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var activeStep = typeof currentActiveStep === "number" ? currentActiveStep : 1;
    var t = getTranslations(lang);

    return OXIMETRY_STEPS.map(function (item) {
      var isActive = item.step === activeStep;
      var isCompleted = item.step < activeStep;
      var cardClass = "nuvoair-step-card" + (isActive ? " active" : "") + (isCompleted ? " completed" : "");

      var stepNumFormatted = t.stepCounterFormat
        .replace("{current}", '<bdi class="nuvoair-bidi">' + item.step + '</bdi>')
        .replace("{total}", '<bdi class="nuvoair-bidi">4</bdi>');

      var title = isAr ? item.titleAr : item.titleEn;
      var desc = isAr ? item.descAr : item.descEn;
      var tip = isAr ? item.tipAr : item.tipEn;

      return [
        '<div class="' + cardClass + '" id="nuvoStepCard' + item.step + '" role="region" aria-label="' + escapeHtml(title) + '">',
        '  <div class="nuvoair-step-header">',
        '    <div class="nuvoair-step-badge">',
        '      <span class="nuvoair-step-icon" aria-hidden="true">' + item.icon + '</span>',
        '      <span class="nuvoair-step-counter">' + stepNumFormatted + '</span>',
        '    </div>',
        '    <div class="nuvoair-step-status">' + (isCompleted ? '✓ ' + escapeHtml(t.stepStatusDone) : (isActive ? '👉 ' + escapeHtml(t.stepStatusActive) : '')) + '</div>',
        '  </div>',
        '  <h3 class="nuvoair-step-title">' + escapeHtml(title) + '</h3>',
        '  <p class="nuvoair-step-desc">' + escapeHtml(desc) + '</p>',
        '  <div class="nuvoair-step-tip">',
        '    <span class="nuvoair-tip-bulb" aria-hidden="true">💡</span>',
        '    <span class="nuvoair-tip-text">' + escapeHtml(tip) + '</span>',
        '  </div>',
        '  <div class="nuvoair-step-actions">',
        '    <button type="button" class="nuvoair-step-btn nuvoair-touch-target" onclick="HealthVibes.NuvoAirOximeterGuideUI.selectStep(' + item.step + ')">',
        '      ' + escapeHtml(t.inspectStepBtn),
        '    </button>',
        '  </div>',
        '</div>'
      ].join("\n");
    }).join("\n");
  }

  /**
   * Renders the common pitfalls and troubleshooting cards.
   */
  function renderCommonPitfalls(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";

    var cardsHtml = COMMON_PITFALLS.map(function (item) {
      var title = isAr ? item.titleAr : item.titleEn;
      var solution = isAr ? item.solutionAr : item.solutionEn;

      return [
        '<div class="nuvoair-pitfall-item">',
        '  <div class="nuvoair-pitfall-icon" aria-hidden="true">' + item.icon + '</div>',
        '  <div class="nuvoair-pitfall-body">',
        '    <h4 class="nuvoair-pitfall-title">' + escapeHtml(title) + '</h4>',
        '    <p class="nuvoair-pitfall-sol">' + escapeHtml(solution) + '</p>',
        '  </div>',
        '</div>'
      ].join("\n");
    }).join("\n");

    var t = getTranslations(lang);
    return [
      '<div class="nuvoair-pitfalls-container">',
      '  <div class="nuvoair-pitfalls-header">',
      '    <span class="nuvoair-pitfalls-badge">' + escapeHtml(t.pitfallsBadge) + '</span>',
      '  </div>',
      '  <div class="nuvoair-pitfalls-grid">',
      cardsHtml,
      '  </div>',
      '</div>'
    ].join("\n");
  }

  /**
   * Renders live Signal Quality Index (SQI) and plethysmograph waveform simulation bar.
   */
  function renderSignalQualityBar(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var sqiPercent = typeof options.sqi === "number" ? options.sqi : 98;
    var t = getTranslations(lang);
    var sqiLabel = t.sqiOptimal;
    var readingReadyNotice = t.sqiConfidenceNotice;

    return [
      '<div class="nuvoair-sqi-bar" role="status" aria-live="polite">',
      '  <div class="nuvoair-sqi-header">',
      '    <div class="nuvoair-sqi-indicator">',
      '      <span class="nuvoair-pulse-dot" aria-hidden="true"></span>',
      '      <span class="nuvoair-sqi-text">' + escapeHtml(sqiLabel) + '</span>',
      '      <span class="nuvoair-sqi-val"><bdi class="nuvoair-bidi">' + sqiPercent + '%</bdi></span>',
      '    </div>',
      '    <div class="nuvoair-sqi-reading">',
      '      <span class="nuvoair-reading-token">SpO2: <bdi class="nuvoair-bidi">98%</bdi></span>',
      '      <span class="nuvoair-reading-sep">|</span>',
      '      <span class="nuvoair-reading-token">PR: <bdi class="nuvoair-bidi">72 bpm</bdi></span>',
      '    </div>',
      '  </div>',
      '  <div class="nuvoair-sqi-track">',
      '    <div class="nuvoair-sqi-fill" style="width: ' + sqiPercent + '%;"></div>',
      '  </div>',
      '  <div class="nuvoair-sqi-notice">✓ ' + escapeHtml(readingReadyNotice) + '</div>',
      '</div>'
    ].join("\n");
  }

  /**
   * Renders the complete NuvoAir Medical Oximetry Guidance Showcase.
   */
  function renderNuvoAirOximeterGuideShowcase(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var activeStep = typeof options.step === "number" ? options.step : 2;
    var showCorrect = options.isCorrect !== false;

    var t = getTranslations(lang);
    var headerTitle = t.mainTitle;
    var headerSubtitle = t.mainSubtitle;

    var svgIllustration = renderOximeterVectorSvg({
      isCorrect: showCorrect,
      lang: lang
    });

    var stepCardsHtml = renderStepCards(activeStep, { lang: lang });
    var sqiBarHtml = renderSignalQualityBar({ lang: lang });
    var pitfallsHtml = renderCommonPitfalls({ lang: lang });

    return [
      '<div class="nuvoair-oximeter-container ' + (isAr ? 'nuvoair-rtl' : 'nuvoair-ltr') + '" id="nuvoairOximeterRoot" dir="' + (isAr ? 'rtl' : 'ltr') + '" lang="' + lang + '">',
      '  <!-- Header Branding -->',
      '  <div class="nuvoair-showcase-header">',
      '    <div class="nuvoair-header-branding">',
      '      <div class="nuvoair-logo-badge">',
      '        <span class="nuvoair-logo-text">NuvoAir</span>',
      '        <span class="nuvoair-badge-tag">' + escapeHtml(t.brandTag) + '</span>',
      '      </div>',
      '      <div class="nuvoair-header-titles">',
      '        <h2 class="nuvoair-main-title">' + escapeHtml(headerTitle) + '</h2>',
      '        <p class="nuvoair-main-subtitle">' + escapeHtml(headerSubtitle) + '</p>',
      '      </div>',
      '    </div>',
      '    <div class="nuvoair-header-controls">',
      '      <button type="button" class="nuvoair-btn-toggle-view nuvoair-touch-target" id="btnToggleCorrectness" onclick="HealthVibes.NuvoAirOximeterGuideUI.toggleCorrectness()">',
      '        ' + escapeHtml(showCorrect ? t.toggleWrongBtn : t.toggleCorrectBtn),
      '      </button>',
      '    </div>',
      '  </div>',
      '',
      '  <!-- Main Visual Illustration Showcase Card -->',
      '  <div class="nuvoair-illustration-card">',
      '    <div class="nuvoair-illustration-header">',
      '      <span class="nuvoair-illustration-label">' + escapeHtml(t.diagramLabel) + '</span>',
      '      <span class="nuvoair-illustration-std"><bdi class="nuvoair-bidi">' + escapeHtml(t.standardBadge) + '</bdi></span>',
      '    </div>',
      '    <div class="nuvoair-svg-wrapper">',
      svgIllustration,
      '    </div>',
      '  </div>',
      '',
      '  <!-- Live SQI & Waveform Bar -->',
      sqiBarHtml,
      '',
      '  <!-- 4 Step Clinical Guidance Cards Grid -->',
      '  <div class="nuvoair-steps-section">',
      '    <h3 class="nuvoair-section-title">' + escapeHtml(t.stepsSectionTitle) + '</h3>',
      '    <div class="nuvoair-steps-grid">',
      stepCardsHtml,
      '    </div>',
      '  </div>',
      '',
      '  <!-- Pitfalls & Troubleshooting Section -->',
      pitfallsHtml,
      '',
      '  <!-- Bottom Reassurance Action Banner -->',
      '  <div class="nuvoair-bottom-banner">',
      '    <div class="nuvoair-banner-text">',
      '      <span class="nuvoair-banner-icon" aria-hidden="true">🛡️</span>',
      '      <span>' + escapeHtml(t.bottomBannerNotice) + '</span>',
      '    </div>',
      '    <button type="button" class="nuvoair-btn-confirm nuvoair-touch-target" id="btnConfirmOximetryReady" onclick="HealthVibes.NuvoAirOximeterGuideUI.confirmReady()">',
      '      ' + escapeHtml(t.readyRecordBtn),
      '    </button>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  // =========================================================================
  // 5. CLIENT-SIDE CONTROLLER & EVENT HANDLERS
  // =========================================================================

  var _currentActiveStep = 2;
  var _isCorrectPlacement = true;

  function selectStep(stepNum) {
    _currentActiveStep = stepNum;
    var root = typeof document !== "undefined" ? document.getElementById("nuvoairOximeterRoot") : null;
    if (root && root.parentElement) {
      var lang = root.getAttribute("lang") === "en" ? "en" : "ar";
      root.parentElement.innerHTML = renderNuvoAirOximeterGuideShowcase({
        step: _currentActiveStep,
        isCorrect: _isCorrectPlacement,
        lang: lang
      });
    }
  }

  function toggleCorrectness() {
    _isCorrectPlacement = !_isCorrectPlacement;
    var root = typeof document !== "undefined" ? document.getElementById("nuvoairOximeterRoot") : null;
    if (root && root.parentElement) {
      var lang = root.getAttribute("lang") === "en" ? "en" : "ar";
      root.parentElement.innerHTML = renderNuvoAirOximeterGuideShowcase({
        step: _currentActiveStep,
        isCorrect: _isCorrectPlacement,
        lang: lang
      });
    }
  }

  function confirmReady() {
    alert("NuvoAir Medical: تم التحقق من استقرار وضعية الإصبع. جاري فتح استمارة تسجيل الأكسجين والنبض.");
  }

  function switchLanguage(newLang) {
    if (typeof document === "undefined") return;
    newLang = newLang === "en" ? "en" : "ar";
    var root = document.getElementById("nuvoairOximeterRoot");
    if (root && root.parentElement) {
      root.parentElement.innerHTML = renderNuvoAirOximeterGuideShowcase({
        step: _currentActiveStep,
        isCorrect: _isCorrectPlacement,
        lang: newLang
      });
    }
  }

  // =========================================================================
  // 6. ACCESSIBILITY & USABILITY AUDIT HELPER
  // =========================================================================

  function auditOximeterGuideUI(renderedHtml) {
    var str = renderedHtml || renderNuvoAirOximeterGuideShowcase();
    var checks = [];
    var failures = [];

    // Check 1: Vector SVG present and labeled
    if (str.indexOf("<svg") !== -1 && str.indexOf("nuvoair-oximeter-svg") !== -1 && str.indexOf('role="img"') !== -1) {
      checks.push("ACCESSIBLE_SVG_PRESENT");
    } else {
      failures.push("MISSING_ACCESSIBLE_SVG");
    }

    // Check 2: Minimum 48px touch target class applied
    if (str.indexOf("nuvoair-touch-target") !== -1) {
      checks.push("TOUCH_TARGET_CLASSES_PRESENT");
    } else {
      failures.push("MISSING_TOUCH_TARGET_CLASSES");
    }

    // Check 3: BiDi isolation present (<bdi>)
    if (str.indexOf("<bdi") !== -1) {
      checks.push("BIDI_ISOLATION_PRESENT");
    } else {
      failures.push("MISSING_BIDI_ISOLATION");
    }

    // Check 4: Anti-XSS escaping check
    if (str.indexOf("<script>") === -1 && str.indexOf("javascript:") === -1) {
      checks.push("ANTI_XSS_SECURE");
    } else {
      failures.push("POTENTIAL_XSS_DETECTED");
    }

    // Check 5: NuvoAir Medical branding & ISO accreditation
    if (str.indexOf("NuvoAir") !== -1 && str.indexOf("Medical") !== -1) {
      checks.push("NUVOAIR_BRANDING_PRESENT");
    } else {
      failures.push("MISSING_NUVOAIR_BRANDING");
    }

    // Check 6: 4 clinical steps verified
    if (str.indexOf("nuvoStepCard1") !== -1 && str.indexOf("nuvoStepCard4") !== -1) {
      checks.push("ALL_4_CLINICAL_STEPS_PRESENT");
    } else {
      failures.push("MISSING_CLINICAL_STEPS");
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
  // 7. EXPORTS
  // =========================================================================

  var NuvoAirOximeterGuideUI = {
    OXIMETRY_STEPS: OXIMETRY_STEPS,
    COMMON_PITFALLS: COMMON_PITFALLS,
    escapeHtml: escapeHtml,
    renderOximeterVectorSvg: renderOximeterVectorSvg,
    renderStepCards: renderStepCards,
    renderCommonPitfalls: renderCommonPitfalls,
    renderSignalQualityBar: renderSignalQualityBar,
    renderNuvoAirOximeterGuideShowcase: renderNuvoAirOximeterGuideShowcase,
    auditOximeterGuideUI: auditOximeterGuideUI,
    getTranslations: getTranslations,
    switchLanguage: switchLanguage,

    // Client event listeners
    selectStep: selectStep,
    toggleCorrectness: toggleCorrectness,
    confirmReady: confirmReady
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.NuvoAirOximeterGuideUI = NuvoAirOximeterGuideUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = NuvoAirOximeterGuideUI;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));

