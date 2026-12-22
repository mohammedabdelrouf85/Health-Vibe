/**
 * Health Vibe AI - Ada Health™ Text-to-Speech (TTS) Voice Reader UI Module
 *
 * Benchmark: Ada Health (Global Clinical Accessibility & Inclusive Patient Guidance Standard)
 * Purpose: Provides Arabic & English Text-to-Speech (TTS) audio playback buttons and control bar
 *          for reading medical questions, clinical reports, and doctor recommendations aloud
 *          for low-vision, elderly, or low-literacy patients.
 *
 * Standards & Capabilities:
 * - Web Speech API (speechSynthesis) with automatic Arabic (ar-EG / ar-SA / ar) & English voice selection.
 * - Large accessible >= 48x48px touch targets (.ada-tts-touch-target) per W3C WCAG 2.5.5.
 * - Playback rate presets (0.75x slow, 1.0x normal, 1.25x fast) for clear medical comprehension.
 * - WAI-ARIA live status announcements (role="region", role="status", aria-live="polite", aria-pressed).
 * - BiDi isolation (<bdi class="ada-tts-bidi">) protecting speed multipliers and numbers in RTL Arabic.
 * - Strict Anti-XSS sanitization (escapeHtml) on all user/clinical text inputs.
 * - Graceful degradation when browser speechSynthesis is unavailable.
 *
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  // =========================================================================
  // 1. CATALOGS & CONSTANTS
  // =========================================================================

  var TTS_RATE_PRESETS = [
    { id: "slow", value: 0.75, labelAr: "بطيء (0.75x)", labelEn: "Slow (0.75x)" },
    { id: "normal", value: 1.0, labelAr: "عادي (1.0x)", labelEn: "Normal (1.0x)" },
    { id: "fast", value: 1.25, labelAr: "سريع (1.25x)", labelEn: "Fast (1.25x)" }
  ];

  var TTS_CONTENT_TYPES = [
    {
      id: "question",
      icon: "❓",
      badgeAr: "سؤال طبي",
      badgeEn: "Medical Question",
      titleAr: "هل تشعر بضيق في التنفس أو ألم في الصدر الآن؟",
      titleEn: "Are you experiencing shortness of breath or chest pain right now?",
      bodyAr: "اختر الإجابة الأقرب لحالتك الآن، أو اضغط على زر الاستماع لقراءة السؤال بوضوح.",
      bodyEn: "Choose the answer that best describes your condition, or tap Listen to hear this question clearly."
    },
    {
      id: "report",
      icon: "📄",
      badgeAr: "ملخص التقرير الطبي",
      badgeEn: "Clinical Report Summary",
      titleAr: "ملخص التقرير السريري المعتمد",
      titleEn: "Certified Clinical Report Summary",
      bodyAr: "تشبع الأكسجين 97% ومعدل التنفس طبيعي. الحالة مستقرة مع متابعة الأعراض خلال 48 ساعة.",
      bodyEn: "Oxygen saturation is 97% and respiratory rate is normal. Condition is stable with follow-up in 48 hours."
    },
    {
      id: "recommendation",
      icon: "💊",
      badgeAr: "توصيات الطبيب",
      badgeEn: "Doctor Recommendations",
      titleAr: "إرشادات العناية المنزلية والعلاج",
      titleEn: "Home Care & Treatment Guidance",
      bodyAr: "احرص على الراحة وشرب السوائل الدافئة، واستخدم البخاخ الموصوف عند اللزوم فقط.",
      bodyEn: "Prioritize rest and warm fluids, and use the prescribed inhaler only as needed."
    },
    {
      id: "emergency",
      icon: "🚨",
      badgeAr: "تنبيه طوارئ",
      badgeEn: "Emergency Alert",
      titleAr: "متى تتوجه إلى الطوارئ فوراً؟",
      titleEn: "When to seek emergency care immediately",
      bodyAr: "إذا انخفض الأكسجين عن 90% أو زاد ضيق التنفس بشكل مفاجئ، اتصل بالإسعاف فوراً.",
      bodyEn: "If oxygen drops below 90% or shortness of breath worsens suddenly, call emergency services immediately."
    }
  ];

  // =========================================================================
  // 2. TRANSLATIONS & HELPERS
  // =========================================================================

  function getTranslations(lang) {
    lang = lang === "en" ? "en" : "ar";
    if (global.HealthVibes && global.HealthVibes.i18n && global.HealthVibes.i18n.translations) {
      var dict = global.HealthVibes.i18n.translations[lang];
      if (dict && dict.adaTts) return dict.adaTts;
    }
    if (typeof require !== "undefined") {
      try {
        var i18nModule = require("../../i18n.js");
        if (i18nModule && i18nModule.translations && i18nModule.translations[lang] && i18nModule.translations[lang].adaTts) {
          return i18nModule.translations[lang].adaTts;
        }
      } catch (e) {
        // Fallback to built-in dictionary
      }
    }
    if (lang === "en") {
      return {
        brandTag: "Voice Accessibility™",
        mainTitle: "Ada Health™ Arabic & English Voice Reader (TTS)",
        mainSubtitle: "One-tap audio reading for medical questions, reports, and doctor recommendations",
        listenLabel: "Listen",
        stopLabel: "Stop",
        pauseLabel: "Pause",
        resumeLabel: "Resume",
        readyStatus: "Ready to read aloud",
        speakingStatus: "Reading aloud...",
        pausedStatus: "Paused",
        unsupportedStatus: "Voice synthesis is not supported on this browser",
        speedHeading: "Reading Speed",
        controlBarHeading: "Audio Playback Controls",
        sampleHeading: "Medical Questions & Report Reader",
        voiceBadgeAr: "Arabic Voice (ar-EG)",
        voiceBadgeEn: "English Voice (en-US)",
        footerNote: "Designed for low-vision, elderly, and low-literacy patients following Ada Health accessibility standards."
      };
    }
    return {
      brandTag: "سهولة الوصول الصوتي™",
      mainTitle: "القارئ الصوتي الطبي باللغة العربية (Ada Health™ TTS)",
      mainSubtitle: "زر استماع صوتي واضح لقراءة الأسئلة الطبية والتقارير وتوصيات الطبيب بسهولة",
      listenLabel: "استمع",
      stopLabel: "إيقاف",
      pauseLabel: "إيقاف مؤقت",
      resumeLabel: "استئناف",
      readyStatus: "جاهز للقراءة الصوتية",
      speakingStatus: "جاري القراءة الصوتية...",
      pausedStatus: "تم الإيقاف المؤقت",
      unsupportedStatus: "المتصفح الحالي لا يدعم القراءة الصوتية التلقائية",
      speedHeading: "سرعة القراءة",
      controlBarHeading: "أدوات التحكم في القراءة الصوتية",
      sampleHeading: "قراءة الأسئلة والتقرير والتوصيات الطبية",
      voiceBadgeAr: "الصوت العربي (ar-EG)",
      voiceBadgeEn: "الصوت الإنجليزي (en-US)",
      footerNote: "مصمم لضعاف البصر وكبار السن وغير القادرين على القراءة وفق معايير إتاحة Ada Health."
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

  // =========================================================================
  // 3. RUNTIME TTS STATE & WEB SPEECH API CONTROLLER
  // =========================================================================

  var _state = {
    lang: "ar",
    rate: 1.0,
    isSpeaking: false,
    isPaused: false,
    activeId: null,
    lastSpokenText: "",
    lastStatusMessage: ""
  };

  function isSpeechSupported() {
    return typeof global !== "undefined" &&
      typeof global.speechSynthesis !== "undefined" &&
      global.speechSynthesis !== null &&
      typeof global.SpeechSynthesisUtterance !== "undefined";
  }

  function selectPreferredVoice(lang) {
    if (!isSpeechSupported() || typeof global.speechSynthesis.getVoices !== "function") {
      return null;
    }
    var voices = global.speechSynthesis.getVoices() || [];
    var targetPrefix = lang === "en" ? "en" : "ar";
    var preferredCodes = lang === "en" ? ["en-US", "en-GB"] : ["ar-EG", "ar-SA", "ar-AE"];

    for (var p = 0; p < preferredCodes.length; p++) {
      for (var i = 0; i < voices.length; i++) {
        if (voices[i] && voices[i].lang && voices[i].lang.toLowerCase() === preferredCodes[p].toLowerCase()) {
          return voices[i];
        }
      }
    }
    for (var j = 0; j < voices.length; j++) {
      if (voices[j] && voices[j].lang && voices[j].lang.toLowerCase().indexOf(targetPrefix) === 0) {
        return voices[j];
      }
    }
    return null;
  }

  function getControllerState() {
    return {
      lang: _state.lang,
      rate: _state.rate,
      isSpeaking: _state.isSpeaking,
      isPaused: _state.isPaused,
      activeId: _state.activeId,
      lastSpokenText: _state.lastSpokenText,
      lastStatusMessage: _state.lastStatusMessage,
      speechSupported: isSpeechSupported()
    };
  }

  function speakText(text, options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : _state.lang;
    var rate = typeof options.rate === "number" ? options.rate : _state.rate;
    var id = options.id || "default";
    var t = getTranslations(lang);
    var safeText = text === null || text === undefined ? "" : String(text).trim();

    if (!safeText) {
      return { started: false, reason: "EMPTY_TEXT", state: getControllerState() };
    }

    _state.lang = lang;
    _state.rate = rate;
    _state.activeId = id;
    _state.lastSpokenText = safeText;

    if (!isSpeechSupported()) {
      _state.isSpeaking = false;
      _state.isPaused = false;
      _state.lastStatusMessage = t.unsupportedStatus;
      rerenderIfMounted();
      return { started: false, reason: "SPEECH_API_UNSUPPORTED", state: getControllerState() };
    }

    try {
      global.speechSynthesis.cancel();
      var utterance = new global.SpeechSynthesisUtterance(safeText);
      utterance.lang = lang === "en" ? "en-US" : "ar-EG";
      utterance.rate = rate;
      utterance.pitch = 1.0;

      var matchedVoice = selectPreferredVoice(lang);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      utterance.onend = function () {
        _state.isSpeaking = false;
        _state.isPaused = false;
        _state.activeId = null;
        _state.lastStatusMessage = t.readyStatus;
        rerenderIfMounted();
      };
      utterance.onerror = function () {
        _state.isSpeaking = false;
        _state.isPaused = false;
        _state.activeId = null;
        _state.lastStatusMessage = t.readyStatus;
        rerenderIfMounted();
      };

      global.speechSynthesis.speak(utterance);
      _state.isSpeaking = true;
      _state.isPaused = false;
      _state.lastStatusMessage = t.speakingStatus;
      rerenderIfMounted();
      return { started: true, reason: null, state: getControllerState() };
    } catch (e) {
      _state.isSpeaking = false;
      _state.isPaused = false;
      _state.lastStatusMessage = t.unsupportedStatus;
      return { started: false, reason: "SPEECH_API_ERROR", state: getControllerState() };
    }
  }

  function pauseSpeech() {
    var t = getTranslations(_state.lang);
    if (isSpeechSupported() && _state.isSpeaking && !_state.isPaused) {
      try {
        global.speechSynthesis.pause();
      } catch (e) {
        // Ignore browser pause error
      }
      _state.isPaused = true;
      _state.lastStatusMessage = t.pausedStatus;
      rerenderIfMounted();
    }
    return getControllerState();
  }

  function resumeSpeech() {
    var t = getTranslations(_state.lang);
    if (isSpeechSupported() && _state.isPaused) {
      try {
        global.speechSynthesis.resume();
      } catch (e) {
        // Ignore browser resume error
      }
      _state.isPaused = false;
      _state.lastStatusMessage = t.speakingStatus;
      rerenderIfMounted();
    }
    return getControllerState();
  }

  function stopSpeech() {
    var t = getTranslations(_state.lang);
    if (isSpeechSupported()) {
      try {
        global.speechSynthesis.cancel();
      } catch (e) {
        // Ignore browser cancel error
      }
    }
    _state.isSpeaking = false;
    _state.isPaused = false;
    _state.activeId = null;
    _state.lastStatusMessage = t.readyStatus;
    rerenderIfMounted();
    return getControllerState();
  }

  function setRate(newRate) {
    var allowed = [0.75, 1.0, 1.25];
    if (allowed.indexOf(newRate) !== -1) {
      _state.rate = newRate;
      rerenderIfMounted();
    }
    return _state.rate;
  }

  function toggleSpeak(id, text, options) {
    if (_state.isSpeaking && _state.activeId === id) {
      stopSpeech();
      return { action: "stopped", state: getControllerState() };
    }
    var opts = options || {};
    opts.id = id;
    var res = speakText(text, opts);
    return { action: res.started ? "started" : "unavailable", result: res, state: getControllerState() };
  }

  function speakContentItem(itemId) {
    for (var i = 0; i < TTS_CONTENT_TYPES.length; i++) {
      var item = TTS_CONTENT_TYPES[i];
      if (item.id === itemId) {
        var text = _state.lang === "en"
          ? (item.titleEn + ". " + item.bodyEn)
          : (item.titleAr + ". " + item.bodyAr);
        return toggleSpeak(item.id, text, { lang: _state.lang });
      }
    }
    return { action: "not_found", state: getControllerState() };
  }

  function switchLanguage(newLang) {
    _state.lang = newLang === "en" ? "en" : "ar";
    stopSpeech();
    rerenderIfMounted();
    return _state.lang;
  }

  function resetControllerState() {
    _state = {
      lang: "ar",
      rate: 1.0,
      isSpeaking: false,
      isPaused: false,
      activeId: null,
      lastSpokenText: "",
      lastStatusMessage: ""
    };
  }

  function rerenderIfMounted() {
    if (typeof document === "undefined") return;
    var root = document.getElementById("adaTtsRoot");
    if (root && root.parentElement) {
      root.parentElement.innerHTML = renderAdaTtsShowcase({
        lang: _state.lang,
        rate: _state.rate,
        isSpeaking: _state.isSpeaking,
        isPaused: _state.isPaused,
        activeId: _state.activeId
      });
    }
  }

  // =========================================================================
  // 4. UI RENDERERS
  // =========================================================================

  function renderTtsListenButton(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var id = escapeHtml(options.id || "default");
    var isActive = Boolean(options.isActive);
    var label = isActive ? t.stopLabel : (options.label ? escapeHtml(options.label) : t.listenLabel);
    var ariaLabel = isActive
      ? (isAr ? "إيقاف القراءة الصوتية" : "Stop reading aloud")
      : (isAr ? "استمع إلى النص بصوت واضح" : "Listen to this text aloud");

    return [
      '<button type="button" class="ada-tts-listen-btn ada-tts-touch-target ' + (isActive ? 'is-speaking' : '') + '"',
      ' id="adaTtsBtn_' + id + '"',
      ' data-tts-id="' + id + '"',
      ' aria-pressed="' + (isActive ? 'true' : 'false') + '"',
      ' aria-label="' + escapeHtml(ariaLabel) + '"',
      ' onclick="HealthVibes.AdaTtsVoiceUI.speakContentItem(\'' + id + '\')">',
      '  <span class="ada-tts-btn-icon" aria-hidden="true">' + (isActive ? '⏹️' : '🔊') + '</span>',
      '  <span class="ada-tts-btn-text">' + label + '</span>',
      '</button>'
    ].join("");
  }

  function renderTtsControlBar(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var rate = typeof options.rate === "number" ? options.rate : _state.rate;
    var isSpeaking = Boolean(options.isSpeaking);
    var isPaused = Boolean(options.isPaused);

    var statusText = isSpeaking
      ? (isPaused ? t.pausedStatus : t.speakingStatus)
      : t.readyStatus;

    var speedButtons = TTS_RATE_PRESETS.map(function (preset) {
      var active = rate === preset.value;
      var label = isAr ? preset.labelAr : preset.labelEn;
      return [
        '<button type="button" class="ada-tts-rate-btn ada-tts-touch-target ' + (active ? 'active' : '') + '"',
        ' id="adaTtsRate_' + preset.id + '"',
        ' aria-pressed="' + (active ? 'true' : 'false') + '"',
        ' onclick="HealthVibes.AdaTtsVoiceUI.setRate(' + preset.value + ')">',
        '  <bdi class="ada-tts-bidi">' + escapeHtml(label) + '</bdi>',
        '</button>'
      ].join("");
    }).join("\n      ");

    return [
      '<div class="ada-tts-control-bar" id="adaTtsControlBar" role="region" aria-label="' + escapeHtml(t.controlBarHeading) + '">',
      '  <div class="ada-tts-status-group" role="status" aria-live="polite">',
      '    <span class="ada-tts-status-dot ' + (isSpeaking && !isPaused ? 'is-active' : '') + '" aria-hidden="true"></span>',
      '    <span class="ada-tts-status-text">' + escapeHtml(statusText) + '</span>',
      '    <span class="ada-tts-voice-badge"><bdi class="ada-tts-bidi">' + escapeHtml(isAr ? t.voiceBadgeAr : t.voiceBadgeEn) + '</bdi></span>',
      '  </div>',
      '  <div class="ada-tts-playback-group">',
      '    <button type="button" class="ada-tts-ctrl-btn ada-tts-touch-target" id="adaTtsPauseBtn" onclick="' + (isPaused ? 'HealthVibes.AdaTtsVoiceUI.resumeSpeech()' : 'HealthVibes.AdaTtsVoiceUI.pauseSpeech()') + '" aria-label="' + escapeHtml(isPaused ? t.resumeLabel : t.pauseLabel) + '">',
      '      <span aria-hidden="true">' + (isPaused ? '▶️' : '⏸️') + '</span> ' + escapeHtml(isPaused ? t.resumeLabel : t.pauseLabel),
      '    </button>',
      '    <button type="button" class="ada-tts-ctrl-btn ada-tts-ctrl-stop ada-tts-touch-target" id="adaTtsStopBtn" onclick="HealthVibes.AdaTtsVoiceUI.stopSpeech()" aria-label="' + escapeHtml(t.stopLabel) + '">',
      '      <span aria-hidden="true">⏹️</span> ' + escapeHtml(t.stopLabel),
      '    </button>',
      '  </div>',
      '  <div class="ada-tts-speed-group" role="group" aria-label="' + escapeHtml(t.speedHeading) + '">',
      '    <span class="ada-tts-speed-label">' + escapeHtml(t.speedHeading) + ':</span>',
      '    <div class="ada-tts-rate-buttons">',
      '      ' + speedButtons,
      '    </div>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  function renderTtsReaderCard(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var id = options.id || "question";
    var icon = options.icon || "🔊";
    var badge = options.badge || "";
    var title = options.title || "";
    var body = options.body || "";
    var isActive = Boolean(options.isActive);

    var listenBtn = renderTtsListenButton({
      id: id,
      lang: lang,
      isActive: isActive
    });

    return [
      '<article class="ada-tts-reader-card ' + (isActive ? 'is-reading' : '') + (id === 'emergency' ? ' is-emergency' : '') + '" id="adaTtsCard_' + escapeHtml(id) + '">',
      '  <div class="ada-tts-card-top">',
      '    <span class="ada-tts-card-badge"><span aria-hidden="true">' + escapeHtml(icon) + '</span> ' + escapeHtml(badge) + '</span>',
      '    ' + listenBtn,
      '  </div>',
      '  <h4 class="ada-tts-card-title">' + escapeHtml(title) + '</h4>',
      '  <p class="ada-tts-card-body">' + escapeHtml(body) + '</p>',
      '  <div class="ada-tts-card-indicator" aria-hidden="true">' + (isActive ? (isAr ? '🔊 يتم الآن قراءة هذه البطاقة بصوت واضح' : '🔊 Currently reading this card aloud') : '') + '</div>',
      '</article>'
    ].join("\n");
  }

  function renderAdaTtsShowcase(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var rate = typeof options.rate === "number" ? options.rate : _state.rate;
    var isSpeaking = Boolean(options.isSpeaking);
    var isPaused = Boolean(options.isPaused);
    var activeId = options.activeId || null;

    var controlBarHtml = renderTtsControlBar({
      lang: lang,
      rate: rate,
      isSpeaking: isSpeaking,
      isPaused: isPaused
    });

    var cardsHtml = TTS_CONTENT_TYPES.map(function (item) {
      return renderTtsReaderCard({
        id: item.id,
        lang: lang,
        icon: item.icon,
        badge: isAr ? item.badgeAr : item.badgeEn,
        title: isAr ? item.titleAr : item.titleEn,
        body: isAr ? item.bodyAr : item.bodyEn,
        isActive: isSpeaking && activeId === item.id
      });
    }).join("\n");

    return [
      '<div class="ada-tts-container ' + (isAr ? 'ada-tts-rtl' : 'ada-tts-ltr') + '" id="adaTtsRoot" dir="' + (isAr ? 'rtl' : 'ltr') + '" lang="' + lang + '" role="region" aria-label="' + escapeHtml(t.mainTitle) + '">',
      '  <div class="ada-tts-header">',
      '    <div class="ada-tts-brand-group">',
      '      <span class="ada-tts-logo" aria-hidden="true">🔊</span>',
      '      <div class="ada-tts-titles">',
      '        <div class="ada-tts-title-row">',
      '          <h2 class="ada-tts-main-title">' + escapeHtml(t.mainTitle) + '</h2>',
      '          <span class="ada-tts-brand-tag">' + escapeHtml(t.brandTag) + '</span>',
      '        </div>',
      '        <p class="ada-tts-main-subtitle">' + escapeHtml(t.mainSubtitle) + '</p>',
      '      </div>',
      '    </div>',
      '    <div class="ada-tts-lang-group">',
      '      <button type="button" class="ada-tts-lang-btn ada-tts-touch-target ' + (isAr ? 'active' : '') + '" id="adaTtsLangAr" onclick="HealthVibes.AdaTtsVoiceUI.switchLanguage(\'ar\')">العربية</button>',
      '      <button type="button" class="ada-tts-lang-btn ada-tts-touch-target ' + (!isAr ? 'active' : '') + '" id="adaTtsLangEn" onclick="HealthVibes.AdaTtsVoiceUI.switchLanguage(\'en\')">English</button>',
      '    </div>',
      '  </div>',
      '',
      controlBarHtml,
      '',
      '  <div class="ada-tts-samples-section">',
      '    <h3 class="ada-tts-section-heading">' + escapeHtml(t.sampleHeading) + '</h3>',
      '    <div class="ada-tts-cards-grid">',
      cardsHtml,
      '    </div>',
      '  </div>',
      '',
      '  <div class="ada-tts-footer-note">',
      '    <span>' + escapeHtml(t.footerNote) + '</span>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  // =========================================================================
  // 5. ACCESSIBILITY & SECURITY AUDIT HELPER
  // =========================================================================

  function auditAdaTtsUI(renderedHtml) {
    var html = renderedHtml || renderAdaTtsShowcase();
    var checks = [];
    var failures = [];

    if (html.indexOf("ada-tts-touch-target") !== -1) {
      checks.push("TOUCH_TARGET_CLASSES_PRESENT");
    } else {
      failures.push("MISSING_TOUCH_TARGET_CLASSES");
    }

    if (html.indexOf('role="region"') !== -1 && html.indexOf('role="status"') !== -1 && html.indexOf('aria-live="polite"') !== -1) {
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

    if (html.indexOf("Ada Health") !== -1) {
      checks.push("ADA_BRANDING_PRESENT");
    } else {
      failures.push("MISSING_ADA_BRANDING");
    }

    var hasAllCards = TTS_CONTENT_TYPES.every(function (item) {
      return html.indexOf("adaTtsCard_" + item.id) !== -1 && html.indexOf("adaTtsBtn_" + item.id) !== -1;
    });
    if (hasAllCards) {
      checks.push("ALL_CONTENT_CARDS_PRESENT");
    } else {
      failures.push("MISSING_CONTENT_CARDS");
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

  var AdaTtsVoiceUI = {
    TTS_RATE_PRESETS: TTS_RATE_PRESETS,
    TTS_CONTENT_TYPES: TTS_CONTENT_TYPES,
    escapeHtml: escapeHtml,
    getTranslations: getTranslations,
    isSpeechSupported: isSpeechSupported,
    selectPreferredVoice: selectPreferredVoice,
    getControllerState: getControllerState,
    speakText: speakText,
    pauseSpeech: pauseSpeech,
    resumeSpeech: resumeSpeech,
    stopSpeech: stopSpeech,
    setRate: setRate,
    toggleSpeak: toggleSpeak,
    speakContentItem: speakContentItem,
    switchLanguage: switchLanguage,
    resetControllerState: resetControllerState,
    renderTtsListenButton: renderTtsListenButton,
    renderTtsControlBar: renderTtsControlBar,
    renderTtsReaderCard: renderTtsReaderCard,
    renderAdaTtsShowcase: renderAdaTtsShowcase,
    auditAdaTtsUI: auditAdaTtsUI
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.AdaTtsVoiceUI = AdaTtsVoiceUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = AdaTtsVoiceUI;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
