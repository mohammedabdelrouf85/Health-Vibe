/**
 * Health Vibe AI - Ada Health™ Text-to-Speech (TTS) Voice Reader State & Persistence Service
 *
 * Benchmark: Ada Health (Inclusive Clinical Audio Accessibility & HIPAA-aligned Persistence)
 * Purpose: Dual-layer state & preferences persistence linking patient TTS preferences
 *          (Arabic/English voice, reading speed, auto-read toggles) and reading session state
 *          across backend database & browser localStorage with HIPAA § 164.312 security controls.
 *
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  var cryptoLib = null;
  if (typeof require !== "undefined") {
    try {
      cryptoLib = require("crypto");
    } catch (e) {
      cryptoLib = null;
    }
  }

  // =========================================================================
  // 1. IN-MEMORY DB & BROWSER STORAGE
  // =========================================================================

  var dbTtsStates = {};
  var dbTtsPreferences = {};
  var dbAuditTrail = [];

  var mockLocalStorageData = {};
  var mockLocalStorage = {
    getItem: function (key) {
      return Object.prototype.hasOwnProperty.call(mockLocalStorageData, key)
        ? mockLocalStorageData[key]
        : null;
    },
    setItem: function (key, value) {
      mockLocalStorageData[key] = String(value);
    },
    removeItem: function (key) {
      delete mockLocalStorageData[key];
    },
    clear: function () {
      mockLocalStorageData = {};
    }
  };

  function getBrowserStorage() {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
    return mockLocalStorage;
  }

  var STORAGE_KEY_STATE_PREFIX = "healthvibe_ada_tts_state_";
  var STORAGE_KEY_PREFS_PREFIX = "healthvibe_ada_tts_prefs_";

  function getStateStorageKey(patientId) {
    return STORAGE_KEY_STATE_PREFIX + (patientId || "anonymous");
  }

  function getPrefsStorageKey(patientId) {
    return STORAGE_KEY_PREFS_PREFIX + (patientId || "anonymous");
  }

  // =========================================================================
  // 2. CRYPTOGRAPHY & SANITIZATION
  // =========================================================================

  function generateChecksum(ttsState) {
    if (!ttsState) return "HV-ADA-TTS-00000000";

    var canonical = [
      ttsState.sessionId || "",
      ttsState.patientId || "",
      ttsState.version || 1,
      ttsState.activeLang || "ar",
      typeof ttsState.playbackRate === "number" ? ttsState.playbackRate.toFixed(2) : "1.00",
      ttsState.autoReadQuestions ? "1" : "0",
      ttsState.autoReadReports ? "1" : "0",
      ttsState.preferredVoiceCode || "ar-EG",
      ttsState.lastReadContentId || "",
      ttsState.totalReadsCount || 0,
      ttsState.updatedAt || ""
    ].join("|");

    if (cryptoLib && cryptoLib.createHash) {
      var hash = cryptoLib.createHash("sha256").update(canonical).digest("hex");
      return "HV-ADA-TTS-" + hash.substring(0, 12).toUpperCase();
    }

    var hashVal = 0;
    for (var i = 0; i < canonical.length; i++) {
      hashVal = ((hashVal << 5) - hashVal) + canonical.charCodeAt(i);
      hashVal |= 0;
    }
    var hex = Math.abs(hashVal).toString(16).toUpperCase();
    while (hex.length < 8) hex = "0" + hex;
    return "HV-ADA-TTS-" + hex;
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

  function sanitizeObject(obj) {
    if (!obj || typeof obj !== "object") {
      return typeof obj === "string" ? escapeHtml(obj) : obj;
    }
    if (Array.isArray(obj)) {
      return obj.map(sanitizeObject);
    }
    var clean = {};
    for (var key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        clean[escapeHtml(key)] = sanitizeObject(obj[key]);
      }
    }
    return clean;
  }

  // =========================================================================
  // 3. AUDIT LOGGING & HIPAA § 164.312 ACCESS CONTROL
  // =========================================================================

  function logAuditEvent(eventType, patientId, caller, details) {
    var entry = {
      auditId: "AUD-ADA-TTS-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
      timestamp: new Date().toISOString(),
      eventType: eventType,
      patientId: patientId || "UNKNOWN",
      actorId: caller ? (caller.id || caller.userId || "UNKNOWN") : "ANONYMOUS",
      actorRole: caller ? (caller.role || "UNKNOWN") : "UNAUTHENTICATED",
      details: details || {}
    };
    dbAuditTrail.push(entry);
    return entry;
  }

  function verifyCallerAuthorization(patientId, caller, options) {
    var requireWrite = options && options.requireWrite === true;
    if (!caller || (!caller.id && !caller.userId) || !caller.role) {
      var unauthErr = new Error("Authentication required: missing or invalid credentials");
      unauthErr.statusCode = 401;
      unauthErr.code = "AUTHENTICATION_REQUIRED";
      logAuditEvent("ADA_TTS_ACCESS_DENIED_UNAUTHENTICATED", patientId, caller, { error: unauthErr.message });
      throw unauthErr;
    }

    var callerId = caller.id || caller.userId;
    var role = caller.role.toLowerCase();

    if (role === "patient") {
      if (callerId !== patientId) {
        var crossErr = new Error("Access forbidden: cross-patient boundary violation");
        crossErr.statusCode = 403;
        crossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("ADA_TTS_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: crossErr.message });
        throw crossErr;
      }
      return true;
    }

    if (role === "doctor") {
      if (caller.assignedPatientId && caller.assignedPatientId !== patientId) {
        var docCrossErr = new Error("Access forbidden: doctor not assigned to this patient");
        docCrossErr.statusCode = 403;
        docCrossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("ADA_TTS_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: docCrossErr.message });
        throw docCrossErr;
      }
      return true;
    }

    if (role === "support") {
      if (requireWrite) {
        var readOnlyErr = new Error("Access forbidden: technical support role is read-only");
        readOnlyErr.statusCode = 403;
        readOnlyErr.code = "FORBIDDEN_READ_ONLY_ROLE";
        logAuditEvent("ADA_TTS_WRITE_DENIED_SUPPORT", patientId, caller, { error: readOnlyErr.message });
        throw readOnlyErr;
      }
      return true;
    }

    if (role === "admin") {
      return true;
    }

    var defErr = new Error("Access forbidden: insufficient role permissions");
    defErr.statusCode = 403;
    defErr.code = "INSUFFICIENT_PERMISSIONS";
    logAuditEvent("ADA_TTS_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: defErr.message });
    throw defErr;
  }

  function shieldPhiData(stateObj) {
    if (!stateObj) return null;
    var cloned = JSON.parse(JSON.stringify(stateObj));
    cloned.patientId = "[REDACTED - TECHNICAL SUPPORT]";
    if (cloned.patientName) {
      cloned.patientName = "[REDACTED - TECHNICAL SUPPORT]";
    }
    if (cloned.customClinicalNotes) {
      cloned.customClinicalNotes = "[REDACTED - TECHNICAL SUPPORT]";
    }
    cloned._phiRedacted = true;
    return cloned;
  }

  function verifyTtsStateIntegrity(ttsState) {
    if (!ttsState || !ttsState.checksum) return false;
    var expected = generateChecksum(ttsState);
    if (expected !== ttsState.checksum) {
      var err = new Error("TTS state integrity check failed: payload tampered or corrupted");
      err.statusCode = 422;
      err.code = "TTS_STATE_INTEGRITY_COMPROMISED";
      logAuditEvent("ADA_TTS_TAMPER_DETECTED", ttsState.patientId, null, {
        providedChecksum: ttsState.checksum,
        expectedChecksum: expected
      });
      throw err;
    }
    return true;
  }

  function persistState(patientId, state) {
    dbTtsStates[patientId] = JSON.parse(JSON.stringify(state));
    try {
      getBrowserStorage().setItem(getStateStorageKey(patientId), JSON.stringify(state));
    } catch (e) {
      // Storage fallback
    }
  }

  // =========================================================================
  // 4. SESSION STATE MANAGEMENT
  // =========================================================================

  function initializeTtsState(patientId, initialData, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var clean = sanitizeObject(initialData || {});
    var now = new Date().toISOString();
    var allowedRates = [0.75, 1.0, 1.25];
    var rate = allowedRates.indexOf(clean.playbackRate) !== -1 ? clean.playbackRate : 1.0;
    var lang = clean.activeLang === "en" ? "en" : "ar";

    var state = {
      sessionId: "HV-ADA-TTS-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
      patientId: patientId,
      version: 1,
      activeLang: lang,
      playbackRate: rate,
      autoReadQuestions: Boolean(clean.autoReadQuestions),
      autoReadReports: Boolean(clean.autoReadReports),
      preferredVoiceCode: clean.preferredVoiceCode || (lang === "en" ? "en-US" : "ar-EG"),
      lastReadContentId: clean.lastReadContentId || "",
      totalReadsCount: typeof clean.totalReadsCount === "number" ? clean.totalReadsCount : 0,
      customClinicalNotes: clean.customClinicalNotes || "",
      createdAt: now,
      updatedAt: now
    };
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("ADA_TTS_STATE_INITIALIZED", patientId, caller, {
      sessionId: state.sessionId,
      activeLang: state.activeLang,
      playbackRate: state.playbackRate
    });

    return JSON.parse(JSON.stringify(state));
  }

  function getTtsState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    var state = null;
    if (dbTtsStates[patientId]) {
      state = JSON.parse(JSON.stringify(dbTtsStates[patientId]));
    } else {
      try {
        var raw = getBrowserStorage().getItem(getStateStorageKey(patientId));
        if (raw) {
          state = JSON.parse(raw);
          verifyTtsStateIntegrity(state);
          dbTtsStates[patientId] = JSON.parse(JSON.stringify(state));
          logAuditEvent("ADA_TTS_STATE_RESTORED", patientId, caller, { source: "browser_storage" });
        }
      } catch (e) {
        if (e && e.code === "TTS_STATE_INTEGRITY_COMPROMISED") throw e;
        state = null;
      }
    }

    if (!state) return null;
    verifyTtsStateIntegrity(state);

    logAuditEvent("ADA_TTS_STATE_RETRIEVED", patientId, caller, {
      sessionId: state.sessionId,
      totalReadsCount: state.totalReadsCount
    });

    if (caller && caller.role && caller.role.toLowerCase() === "support") {
      return shieldPhiData(state);
    }

    return state;
  }

  function recordTtsPlayback(patientId, playbackData, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var state = getTtsState(patientId, caller);
    if (!state) {
      state = initializeTtsState(patientId, playbackData, caller);
    }

    var clean = sanitizeObject(playbackData || {});
    var allowedRates = [0.75, 1.0, 1.25];
    if (clean.activeLang === "ar" || clean.activeLang === "en") {
      state.activeLang = clean.activeLang;
    }
    if (allowedRates.indexOf(clean.playbackRate) !== -1) {
      state.playbackRate = clean.playbackRate;
    }
    if (clean.preferredVoiceCode) {
      state.preferredVoiceCode = clean.preferredVoiceCode;
    }
    if (clean.contentId) {
      state.lastReadContentId = clean.contentId;
    }
    if (typeof clean.autoReadQuestions === "boolean") {
      state.autoReadQuestions = clean.autoReadQuestions;
    }
    if (typeof clean.autoReadReports === "boolean") {
      state.autoReadReports = clean.autoReadReports;
    }

    state.totalReadsCount = (state.totalReadsCount || 0) + 1;
    state.version = (state.version || 1) + 1;
    state.updatedAt = new Date().toISOString();
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("ADA_TTS_PLAYBACK_RECORDED", patientId, caller, {
      sessionId: state.sessionId,
      contentId: state.lastReadContentId,
      playbackRate: state.playbackRate,
      totalReadsCount: state.totalReadsCount
    });

    return JSON.parse(JSON.stringify(state));
  }

  function clearTtsState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    delete dbTtsStates[patientId];
    delete dbTtsPreferences[patientId];
    try {
      var storage = getBrowserStorage();
      storage.removeItem(getStateStorageKey(patientId));
      storage.removeItem(getPrefsStorageKey(patientId));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("ADA_TTS_STATE_PURGED", patientId, caller, {});
    return { success: true, patientId: patientId };
  }

  // =========================================================================
  // 5. USER TTS PREFERENCES
  // =========================================================================

  function getDefaultPreferences() {
    return {
      preferredLang: "ar",
      playbackRate: 1.0,
      preferredVoiceCode: "ar-EG",
      autoReadQuestions: false,
      autoReadReports: false,
      highContrastFocus: true
    };
  }

  function getUserPreferences(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    if (dbTtsPreferences[patientId]) {
      return JSON.parse(JSON.stringify(dbTtsPreferences[patientId]));
    }

    try {
      var raw = getBrowserStorage().getItem(getPrefsStorageKey(patientId));
      if (raw) {
        var parsed = sanitizeObject(JSON.parse(raw));
        dbTtsPreferences[patientId] = JSON.parse(JSON.stringify(parsed));
        return parsed;
      }
    } catch (e) {
      // Fallback
    }

    var defaults = getDefaultPreferences();
    dbTtsPreferences[patientId] = JSON.parse(JSON.stringify(defaults));
    return defaults;
  }

  function updateUserPreferences(patientId, newPrefs, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var existing = getUserPreferences(patientId, caller);
    var clean = sanitizeObject(newPrefs || {});
    for (var key in clean) {
      if (Object.prototype.hasOwnProperty.call(clean, key)) {
        existing[key] = clean[key];
      }
    }
    existing.updatedAt = new Date().toISOString();

    dbTtsPreferences[patientId] = JSON.parse(JSON.stringify(existing));
    try {
      getBrowserStorage().setItem(getPrefsStorageKey(patientId), JSON.stringify(existing));
    } catch (e) {
      // Fallback
    }

    logAuditEvent("ADA_TTS_PREFERENCES_UPDATED", patientId, caller, {
      updatedKeys: Object.keys(clean)
    });

    return JSON.parse(JSON.stringify(existing));
  }

  // =========================================================================
  // 6. HELPERS & EXPORTS
  // =========================================================================

  function resetState() {
    dbTtsStates = {};
    dbTtsPreferences = {};
    dbAuditTrail = [];
    mockLocalStorage.clear();
  }

  function getAuditTrail(patientId) {
    if (!patientId) return dbAuditTrail.slice();
    return dbAuditTrail.filter(function (entry) {
      return entry.patientId === patientId;
    });
  }

  var AdaTtsStateService = {
    initializeTtsState: initializeTtsState,
    getTtsState: getTtsState,
    recordTtsPlayback: recordTtsPlayback,
    clearTtsState: clearTtsState,
    getUserPreferences: getUserPreferences,
    updateUserPreferences: updateUserPreferences,
    getDefaultPreferences: getDefaultPreferences,
    generateChecksum: generateChecksum,
    verifyTtsStateIntegrity: verifyTtsStateIntegrity,
    verifyCallerAuthorization: verifyCallerAuthorization,
    shieldPhiData: shieldPhiData,
    getAuditTrail: getAuditTrail,
    resetState: resetState,
    getStateStorageKey: getStateStorageKey,
    getPrefsStorageKey: getPrefsStorageKey
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.AdaTtsStateService = AdaTtsStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = AdaTtsStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
