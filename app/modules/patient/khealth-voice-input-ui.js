/**
 * Health Vibe AI - K Health™ Egyptian Arabic Voice Input (Speech-to-Text) UI Module
 *
 * Benchmark: K Health (Conversational Symptom Intake & Inclusive Voice Accessibility)
 * Purpose: Enables patients to speak their symptoms naturally in Egyptian colloquial Arabic (ar-EG)
 *          or English (en-US), converts speech to text via Web Speech API (SpeechRecognition),
 *          and automatically selects the matching structured symptom options in the intake form.
 *
 * Standards & Capabilities:
 * - Web Speech API (SpeechRecognition / webkitSpeechRecognition) tuned to ar-EG dialect.
 * - Deterministic Egyptian Arabic colloquial phrase -> structured symptom mapping.
 * - Large accessible >= 48px touch targets (.khealth-voice-touch-target) per W3C WCAG 2.5.5.
 * - WAI-ARIA live regions (role="region", role="status", aria-live="polite", aria-pressed).
 * - BiDi isolation (<bdi class="khealth-voice-bidi">) for dialect tags (ar-EG) and counts.
 * - Strict Anti-XSS sanitization (escapeHtml) on spoken/custom transcripts.
 * - Graceful degradation when browser SpeechRecognition is unavailable.
 *
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  // =========================================================================
  // 1. EGYPTIAN ARABIC SYMPTOM CATALOG & COLLOQUIAL PHRASE MAP
  // =========================================================================

  var EGYPTIAN_SYMPTOM_MAP = [
    {
      id: "shortness_of_breath",
      icon: "🫁",
      labelAr: "ضيق في التنفس",
      labelEn: "Shortness of Breath",
      hintAr: "مثال: «مش قادر آخد نفسي» أو «عندي نهجان»",
      keywords: ["ضيق", "تنفس", "نفسي", "نهجان", "كتمة", "مخنوق", "مش قادر", "طابق", "breath", "dyspnea", "shortness"]
    },
    {
      id: "cough",
      icon: "🗣️",
      labelAr: "كحة / سعال",
      labelEn: "Cough",
      hintAr: "مثال: «عندي كحة ناشفة» أو «بكح ببلغم»",
      keywords: ["كحة", "كحه", "بكح", "سعال", "بلغم", "بشرق", "شرقة", "cough", "phlegm"]
    },
    {
      id: "chest_pain",
      icon: "🫀",
      labelAr: "ألم أو تقل في الصدر",
      labelEn: "Chest Pain / Tightness",
      hintAr: "مثال: «وجع في صدري» أو «نغزة في صدري»",
      keywords: ["صدر", "صدري", "وجع في صدر", "نغزة", "نغزه", "تقل", "ألم", "الم", "chest pain", "tightness"]
    },
    {
      id: "fever",
      icon: "🌡️",
      labelAr: "سخونية / ارتفاع حرارة",
      labelEn: "Fever",
      hintAr: "مثال: «جسمي سخن» أو «عندي سخونية ورعشة»",
      keywords: ["سخونية", "سخونيه", "سخن", "حرارة", "حراره", "حمى", "بردية", "رعشة", "fever", "temperature"]
    },
    {
      id: "wheezing",
      icon: "🎵",
      labelAr: "تزييق أو صفير في الصدر",
      labelEn: "Wheezing",
      hintAr: "مثال: «صدري بيزيق» أو «فيه صفير وأنا بتنفس»",
      keywords: ["تزييق", "بيزيق", "يزيق", "صفير", "صوت في صدر", "wheez", "whistl"]
    },
    {
      id: "fatigue",
      icon: "😮‍💨",
      labelAr: "تعب / همدان أو دوخة",
      labelEn: "Fatigue / Dizziness",
      hintAr: "مثال: «حاسس بهمدان» أو «تعبان ودايخ»",
      keywords: ["تعب", "تعبان", "همدان", "إرهاق", "ارهاق", "دوخة", "دوخه", "دايخ", "fatigue", "tired", "dizz"]
    }
  ];

  // =========================================================================
  // 2. TRANSLATIONS & HELPERS
  // =========================================================================

  function getTranslations(lang) {
    lang = lang === "en" ? "en" : "ar";
    if (global.HealthVibes && global.HealthVibes.i18n && global.HealthVibes.i18n.translations) {
      var dict = global.HealthVibes.i18n.translations[lang];
      if (dict && dict.khealthVoice) return dict.khealthVoice;
    }
    if (typeof require !== "undefined") {
      try {
        var i18nModule = require("../../i18n.js");
        if (i18nModule && i18nModule.translations && i18nModule.translations[lang] && i18nModule.translations[lang].khealthVoice) {
          return i18nModule.translations[lang].khealthVoice;
        }
      } catch (e) {
        // Fallback
      }
    }
    if (lang === "en") {
      return {
        brandTag: "Voice Intake™",
        mainTitle: "HealthVibe Egyptian Arabic Voice Symptom Input",
        mainSubtitle: "Speak naturally in Egyptian Arabic or English to transcribe symptoms and auto-select form options",
        micStartLabel: "Tap to Speak",
        micStopLabel: "Stop Recording",
        statusIdle: "Tap the microphone and describe how you feel",
        statusListening: "Listening now... speak clearly",
        statusMatched: "Matched symptoms selected automatically",
        statusUnsupported: "Voice recognition is not supported on this browser",
        transcriptHeading: "Live Voice Transcript",
        transcriptPlaceholder: "Example: \"I have a dry cough and shortness of breath...\"",
        symptomsHeading: "Detected Form Options",
        clearBtn: "Clear",
        dialectBadgeAr: "Egyptian Arabic (ar-EG)",
        dialectBadgeEn: "English (en-US)",
        selectedCountLabel: "Selected",
        footerNote: "You can always review or toggle any selected symptom manually before submitting."
      };
    }
    return {
      brandTag: "إدخال صوتي™",
      mainTitle: "إدخال الأعراض بالصوت باللهجة المصرية (HealthVibe Voice)",
      mainSubtitle: "احكي أعراضك بطبيعتك بالعامية المصرية لتحويل كلامك لنص وتحديد الخيارات المقابلة تلقائياً",
      micStartLabel: "اضغط واتكلم",
      micStopLabel: "إيقاف التسجيل",
      statusIdle: "اضغط على الميكروفون وقول حاسس بإيه",
      statusListening: "جاري الاستماع... اتكلم بوضوح",
      statusMatched: "تم تحديد الأعراض المطابقة في الاستمارة تلقائياً",
      statusUnsupported: "المتصفح الحالي لا يدعم التعرف الصوتي تلقائياً",
      transcriptHeading: "النص المُحوّل من صوتك",
      transcriptPlaceholder: "مثال: «عندي كحة ناشفة ومش قادر آخد نفسي وصدري بيزيق...»",
      symptomsHeading: "الخيارات المحددة في الاستمارة",
      clearBtn: "مسح",
      dialectBadgeAr: "عامية مصرية (ar-EG)",
      dialectBadgeEn: "الإنجليزية (en-US)",
      selectedCountLabel: "تم تحديد",
      footerNote: "يمكنك دائماً مراجعة الأعراض المحددة أو تعديلها باللمس قبل إرسال الاستمارة."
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
  // 3. EGYPTIAN ARABIC SYMPTOM EXTRACTOR
  // =========================================================================

  function normalizeArabic(text) {
    if (!text) return "";
    return String(text)
      .toLowerCase()
      .replace(/[ًٌٍَُِّْـ]/g, "") // strip tashkeel & tatweel
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .trim();
  }

  function extractEgyptianSymptoms(transcript) {
    var normalized = normalizeArabic(transcript);
    if (!normalized) return [];

    var matched = [];
    for (var i = 0; i < EGYPTIAN_SYMPTOM_MAP.length; i++) {
      var item = EGYPTIAN_SYMPTOM_MAP[i];
      for (var k = 0; k < item.keywords.length; k++) {
        var kw = normalizeArabic(item.keywords[k]);
        if (kw && normalized.indexOf(kw) !== -1) {
          matched.push(item.id);
          break;
        }
      }
    }
    return matched;
  }

  // =========================================================================
  // 4. SPEECH RECOGNITION RUNTIME CONTROLLER
  // =========================================================================

  var _recognition = null;
  var _state = {
    lang: "ar",
    isListening: false,
    transcript: "",
    selectedSymptoms: [],
    statusMessage: ""
  };

  function getRecognitionCtor() {
    if (typeof global === "undefined") return null;
    return global.SpeechRecognition || global.webkitSpeechRecognition || null;
  }

  function isRecognitionSupported() {
    return typeof getRecognitionCtor() === "function";
  }

  function getControllerState() {
    return {
      lang: _state.lang,
      isListening: _state.isListening,
      transcript: _state.transcript,
      selectedSymptoms: _state.selectedSymptoms.slice(),
      statusMessage: _state.statusMessage,
      recognitionSupported: isRecognitionSupported()
    };
  }

  function processTranscript(text) {
    var t = getTranslations(_state.lang);
    _state.transcript = text === null || text === undefined ? "" : String(text).trim();
    var matched = extractEgyptianSymptoms(_state.transcript);
    _state.selectedSymptoms = matched;
    _state.statusMessage = matched.length > 0 ? t.statusMatched : t.statusIdle;
    rerenderIfMounted();
    return { transcript: _state.transcript, matchedSymptoms: matched.slice() };
  }

  function startListening(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : _state.lang;
    var t = getTranslations(lang);
    _state.lang = lang;

    var Ctor = getRecognitionCtor();
    if (!Ctor) {
      _state.isListening = false;
      _state.statusMessage = t.statusUnsupported;
      rerenderIfMounted();
      return { started: false, reason: "SPEECH_RECOGNITION_UNSUPPORTED", state: getControllerState() };
    }

    try {
      _recognition = new Ctor();
      _recognition.lang = lang === "en" ? "en-US" : "ar-EG";
      _recognition.continuous = false;
      _recognition.interimResults = true;

      _recognition.onresult = function (event) {
        var combined = "";
        if (event && event.results) {
          for (var i = 0; i < event.results.length; i++) {
            var res = event.results[i];
            if (res && res[0] && res[0].transcript) {
              combined += (combined ? " " : "") + res[0].transcript;
            }
          }
        }
        processTranscript(combined);
      };

      _recognition.onerror = function () {
        _state.isListening = false;
        _state.statusMessage = t.statusIdle;
        rerenderIfMounted();
      };

      _recognition.onend = function () {
        _state.isListening = false;
        rerenderIfMounted();
      };

      _recognition.start();
      _state.isListening = true;
      _state.statusMessage = t.statusListening;
      rerenderIfMounted();
      return { started: true, reason: null, state: getControllerState() };
    } catch (e) {
      _state.isListening = false;
      _state.statusMessage = t.statusUnsupported;
      return { started: false, reason: "SPEECH_RECOGNITION_ERROR", state: getControllerState() };
    }
  }

  function stopListening() {
    if (_recognition && typeof _recognition.stop === "function") {
      try {
        _recognition.stop();
      } catch (e) {
        // Ignore stop error
      }
    }
    _state.isListening = false;
    rerenderIfMounted();
    return getControllerState();
  }

  function toggleListening() {
    if (_state.isListening) {
      return { action: "stopped", state: stopListening() };
    }
    var res = startListening({ lang: _state.lang });
    return { action: res.started ? "started" : "unavailable", result: res, state: getControllerState() };
  }

  function toggleSymptom(symptomId) {
    var idx = _state.selectedSymptoms.indexOf(symptomId);
    if (idx === -1) {
      _state.selectedSymptoms.push(symptomId);
    } else {
      _state.selectedSymptoms.splice(idx, 1);
    }
    rerenderIfMounted();
    return _state.selectedSymptoms.slice();
  }

  function clearTranscript() {
    var t = getTranslations(_state.lang);
    stopListening();
    _state.transcript = "";
    _state.selectedSymptoms = [];
    _state.statusMessage = t.statusIdle;
    rerenderIfMounted();
    return getControllerState();
  }

  function switchLanguage(newLang) {
    _state.lang = newLang === "en" ? "en" : "ar";
    stopListening();
    rerenderIfMounted();
    return _state.lang;
  }

  function resetControllerState() {
    _recognition = null;
    _state = {
      lang: "ar",
      isListening: false,
      transcript: "",
      selectedSymptoms: [],
      statusMessage: ""
    };
  }

  function rerenderIfMounted() {
    if (typeof document === "undefined") return;
    var root = document.getElementById("khealthVoiceRoot");
    if (root && root.parentElement) {
      root.parentElement.innerHTML = renderKHealthVoiceShowcase({
        lang: _state.lang,
        isListening: _state.isListening,
        transcript: _state.transcript,
        selectedSymptoms: _state.selectedSymptoms,
        statusMessage: _state.statusMessage
      });
    }
  }

  // =========================================================================
  // 5. UI RENDERERS
  // =========================================================================

  function renderVoiceMicButton(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var isListening = Boolean(options.isListening);
    var t = getTranslations(lang);
    var label = isListening ? t.micStopLabel : t.micStartLabel;
    var ariaLabel = isListening
      ? (isAr ? "إيقاف التسجيل الصوتي" : "Stop voice recording")
      : (isAr ? "ابدأ التحدث لإدخال الأعراض" : "Start speaking to enter symptoms");

    return [
      '<button type="button" class="khealth-voice-mic-btn khealth-voice-touch-target ' + (isListening ? 'is-listening' : '') + '"',
      ' id="khealthVoiceMicBtn"',
      ' aria-pressed="' + (isListening ? 'true' : 'false') + '"',
      ' aria-label="' + escapeHtml(ariaLabel) + '"',
      ' onclick="HealthVibes.KHealthVoiceUI.toggleListening()">',
      '  <span class="khealth-voice-mic-icon" aria-hidden="true">' + (isListening ? '⏹️' : '🎙️') + '</span>',
      '  <span class="khealth-voice-mic-label">' + escapeHtml(label) + '</span>',
      '</button>'
    ].join("");
  }

  function renderTranscriptBox(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var t = getTranslations(lang);
    var transcript = options.transcript ? String(options.transcript) : "";
    var isListening = Boolean(options.isListening);
    var statusText = options.statusMessage || (isListening ? t.statusListening : t.statusIdle);

    return [
      '<div class="khealth-voice-transcript-box" id="khealthVoiceTranscriptBox">',
      '  <div class="khealth-voice-transcript-header">',
      '    <span class="khealth-voice-transcript-title">' + escapeHtml(t.transcriptHeading) + '</span>',
      '    <span class="khealth-voice-status" role="status" aria-live="polite">',
      '      <span class="khealth-voice-dot ' + (isListening ? 'is-active' : '') + '" aria-hidden="true"></span>',
      '      ' + escapeHtml(statusText),
      '    </span>',
      '  </div>',
      '  <p class="khealth-voice-transcript-text ' + (transcript ? '' : 'is-placeholder') + '" id="khealthVoiceTranscriptText">',
      '    ' + escapeHtml(transcript || t.transcriptPlaceholder),
      '  </p>',
      '</div>'
    ].join("\n");
  }

  function renderMatchedSymptomsGrid(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var selected = Array.isArray(options.selectedSymptoms) ? options.selectedSymptoms : [];

    var chips = EGYPTIAN_SYMPTOM_MAP.map(function (item) {
      var isSelected = selected.indexOf(item.id) !== -1;
      var label = isAr ? item.labelAr : item.labelEn;
      return [
        '<button type="button" class="khealth-voice-symptom-chip khealth-voice-touch-target ' + (isSelected ? 'is-selected' : '') + '"',
        ' id="khealthVoiceSymptom_' + item.id + '"',
        ' aria-pressed="' + (isSelected ? 'true' : 'false') + '"',
        ' onclick="HealthVibes.KHealthVoiceUI.toggleSymptom(\'' + item.id + '\')">',
        '  <span class="khealth-voice-chip-icon" aria-hidden="true">' + item.icon + '</span>',
        '  <span class="khealth-voice-chip-label">' + escapeHtml(label) + '</span>',
        '  <span class="khealth-voice-chip-check" aria-hidden="true">' + (isSelected ? '✓' : '+') + '</span>',
        '</button>'
      ].join("");
    }).join("\n    ");

    return [
      '<div class="khealth-voice-symptoms-section">',
      '  <div class="khealth-voice-symptoms-header">',
      '    <h3 class="khealth-voice-section-heading">' + escapeHtml(t.symptomsHeading) + '</h3>',
      '    <span class="khealth-voice-count-badge">' + escapeHtml(t.selectedCountLabel) + ': <bdi class="khealth-voice-bidi">' + selected.length + '/' + EGYPTIAN_SYMPTOM_MAP.length + '</bdi></span>',
      '  </div>',
      '  <div class="khealth-voice-symptoms-grid" role="group" aria-label="' + escapeHtml(t.symptomsHeading) + '">',
      '    ' + chips,
      '  </div>',
      '</div>'
    ].join("\n");
  }

  function renderKHealthVoiceShowcase(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var isListening = Boolean(options.isListening);
    var transcript = options.transcript || "";
    var selectedSymptoms = Array.isArray(options.selectedSymptoms) ? options.selectedSymptoms : [];
    var statusMessage = options.statusMessage || "";

    return [
      '<div class="khealth-voice-container ' + (isAr ? 'khealth-voice-rtl' : 'khealth-voice-ltr') + '" id="khealthVoiceRoot" dir="' + (isAr ? 'rtl' : 'ltr') + '" lang="' + lang + '" role="region" aria-label="' + escapeHtml(t.mainTitle) + '">',
      '  <div class="khealth-voice-header">',
      '    <div class="khealth-voice-brand-group">',
      '      <span class="khealth-voice-logo" aria-hidden="true">🎙️</span>',
      '      <div class="khealth-voice-titles">',
      '        <div class="khealth-voice-title-row">',
      '          <h2 class="khealth-voice-main-title">' + escapeHtml(t.mainTitle) + '</h2>',
      '          <span class="khealth-voice-brand-tag">' + escapeHtml(t.brandTag) + '</span>',
      '        </div>',
      '        <p class="khealth-voice-main-subtitle">' + escapeHtml(t.mainSubtitle) + '</p>',
      '      </div>',
      '    </div>',
      '    <div class="khealth-voice-header-actions">',
      '      <span class="khealth-voice-dialect-badge"><bdi class="khealth-voice-bidi">' + escapeHtml(isAr ? t.dialectBadgeAr : t.dialectBadgeEn) + '</bdi></span>',
      '      <div class="khealth-voice-lang-group">',
      '        <button type="button" class="khealth-voice-lang-btn khealth-voice-touch-target ' + (isAr ? 'active' : '') + '" id="khealthVoiceLangAr" onclick="HealthVibes.KHealthVoiceUI.switchLanguage(\'ar\')">العربية</button>',
      '        <button type="button" class="khealth-voice-lang-btn khealth-voice-touch-target ' + (!isAr ? 'active' : '') + '" id="khealthVoiceLangEn" onclick="HealthVibes.KHealthVoiceUI.switchLanguage(\'en\')">English</button>',
      '      </div>',
      '    </div>',
      '  </div>',
      '',
      '  <div class="khealth-voice-controls-row">',
      '    ' + renderVoiceMicButton({ lang: lang, isListening: isListening }),
      '    <button type="button" class="khealth-voice-clear-btn khealth-voice-touch-target" id="khealthVoiceClearBtn" onclick="HealthVibes.KHealthVoiceUI.clearTranscript()">',
      '      <span aria-hidden="true">🗑️</span> ' + escapeHtml(t.clearBtn),
      '    </button>',
      '  </div>',
      '',
      renderTranscriptBox({ lang: lang, transcript: transcript, isListening: isListening, statusMessage: statusMessage }),
      '',
      renderMatchedSymptomsGrid({ lang: lang, selectedSymptoms: selectedSymptoms }),
      '',
      '  <div class="khealth-voice-footer-note">',
      '    <span>' + escapeHtml(t.footerNote) + '</span>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  // =========================================================================
  // 6. ACCESSIBILITY & SECURITY AUDIT
  // =========================================================================

  function auditKHealthVoiceUI(renderedHtml) {
    var html = renderedHtml || renderKHealthVoiceShowcase();
    var checks = [];
    var failures = [];

    if (html.indexOf("khealth-voice-touch-target") !== -1) {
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

    if (html.indexOf("HealthVibe") !== -1) {
      checks.push("KHEALTH_BRANDING_PRESENT");
    } else {
      failures.push("MISSING_KHEALTH_BRANDING");
    }

    var allSymptoms = EGYPTIAN_SYMPTOM_MAP.every(function (s) {
      return html.indexOf("khealthVoiceSymptom_" + s.id) !== -1;
    });
    if (allSymptoms) {
      checks.push("ALL_SYMPTOMS_PRESENT");
    } else {
      failures.push("MISSING_SYMPTOMS");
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

  var KHealthVoiceUI = {
    EGYPTIAN_SYMPTOM_MAP: EGYPTIAN_SYMPTOM_MAP,
    escapeHtml: escapeHtml,
    getTranslations: getTranslations,
    normalizeArabic: normalizeArabic,
    extractEgyptianSymptoms: extractEgyptianSymptoms,
    isRecognitionSupported: isRecognitionSupported,
    getControllerState: getControllerState,
    processTranscript: processTranscript,
    startListening: startListening,
    stopListening: stopListening,
    toggleListening: toggleListening,
    toggleSymptom: toggleSymptom,
    clearTranscript: clearTranscript,
    switchLanguage: switchLanguage,
    resetControllerState: resetControllerState,
    renderVoiceMicButton: renderVoiceMicButton,
    renderTranscriptBox: renderTranscriptBox,
    renderMatchedSymptomsGrid: renderMatchedSymptomsGrid,
    renderKHealthVoiceShowcase: renderKHealthVoiceShowcase,
    auditKHealthVoiceUI: auditKHealthVoiceUI
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.KHealthVoiceUI = KHealthVoiceUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = KHealthVoiceUI;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
