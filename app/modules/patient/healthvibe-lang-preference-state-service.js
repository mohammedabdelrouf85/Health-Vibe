/**
 * Health Vibe AI - Auto-Language & Preference Memory State & Persistence Service
 *
 * Benchmark: HealthVibe AI (Adaptive Bilingual Profile Sync & HIPAA-aligned Persistence)
 * Purpose: Dual-layer persistence storing browser-detected locale, active UI language,
 *          manual vs auto source, and "remember choice" toggle across backend DB & localStorage
 *          with HIPAA § 164.312 security controls.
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

  var dbLangStates = {};
  var dbLangPreferences = {};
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

  var STORAGE_KEY_STATE_PREFIX = "healthvibe_lang_state_";
  var STORAGE_KEY_PREFS_PREFIX = "healthvibe_lang_prefs_";

  function getStateStorageKey(patientId) {
    return STORAGE_KEY_STATE_PREFIX + (patientId || "anonymous");
  }

  function getPrefsStorageKey(patientId) {
    return STORAGE_KEY_PREFS_PREFIX + (patientId || "anonymous");
  }

  function generateChecksum(langState) {
    if (!langState) return "HV-LANG-00000000";

    var canonical = [
      langState.sessionId || "",
      langState.patientId || "",
      langState.version || 1,
      langState.activeLang || "ar",
      langState.detectedLocale || "ar-EG",
      langState.source || "auto",
      langState.rememberChoice ? "1" : "0",
      langState.updatedAt || ""
    ].join("|");

    if (cryptoLib && cryptoLib.createHash) {
      var hash = cryptoLib.createHash("sha256").update(canonical).digest("hex");
      return "HV-LANG-" + hash.substring(0, 12).toUpperCase();
    }

    var hashVal = 0;
    for (var i = 0; i < canonical.length; i++) {
      hashVal = ((hashVal << 5) - hashVal) + canonical.charCodeAt(i);
      hashVal |= 0;
    }
    var hex = Math.abs(hashVal).toString(16).toUpperCase();
    while (hex.length < 8) hex = "0" + hex;
    return "HV-LANG-" + hex;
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

  function logAuditEvent(eventType, patientId, caller, details) {
    var entry = {
      auditId: "AUD-HV-LNG-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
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
      logAuditEvent("HV_LNG_ACCESS_DENIED_UNAUTHENTICATED", patientId, caller, { error: unauthErr.message });
      throw unauthErr;
    }

    var callerId = caller.id || caller.userId;
    var role = caller.role.toLowerCase();

    if (role === "patient") {
      if (callerId !== patientId) {
        var crossErr = new Error("Access forbidden: cross-patient boundary violation");
        crossErr.statusCode = 403;
        crossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("HV_LNG_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: crossErr.message });
        throw crossErr;
      }
      return true;
    }

    if (role === "doctor") {
      if (caller.assignedPatientId && caller.assignedPatientId !== patientId) {
        var docCrossErr = new Error("Access forbidden: doctor not assigned to this patient");
        docCrossErr.statusCode = 403;
        docCrossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("HV_LNG_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: docCrossErr.message });
        throw docCrossErr;
      }
      return true;
    }

    if (role === "support") {
      if (requireWrite) {
        var readOnlyErr = new Error("Access forbidden: technical support role is read-only");
        readOnlyErr.statusCode = 403;
        readOnlyErr.code = "FORBIDDEN_READ_ONLY_ROLE";
        logAuditEvent("HV_LNG_WRITE_DENIED_SUPPORT", patientId, caller, { error: readOnlyErr.message });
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
    logAuditEvent("HV_LNG_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: defErr.message });
    throw defErr;
  }

  function shieldPhiData(stateObj) {
    if (!stateObj) return null;
    var cloned = JSON.parse(JSON.stringify(stateObj));
    cloned.patientId = "[REDACTED - TECHNICAL SUPPORT]";
    cloned._phiRedacted = true;
    return cloned;
  }

  function verifyLangStateIntegrity(langState) {
    if (!langState || !langState.checksum) return false;
    var expected = generateChecksum(langState);
    if (expected !== langState.checksum) {
      var err = new Error("Language state integrity check failed: payload tampered or corrupted");
      err.statusCode = 422;
      err.code = "LANG_STATE_INTEGRITY_COMPROMISED";
      logAuditEvent("HV_LNG_TAMPER_DETECTED", langState.patientId, null, {
        providedChecksum: langState.checksum,
        expectedChecksum: expected
      });
      throw err;
    }
    return true;
  }

  function persistState(patientId, state) {
    dbLangStates[patientId] = JSON.parse(JSON.stringify(state));
    if (state.rememberChoice !== false) {
      try {
        getBrowserStorage().setItem(getStateStorageKey(patientId), JSON.stringify(state));
      } catch (e) {
        // Storage fallback
      }
    }
  }

  function initializeLangState(patientId, initialData, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var clean = sanitizeObject(initialData || {});
    var now = new Date().toISOString();
    var lang = clean.activeLang === "en" ? "en" : "ar";

    var state = {
      sessionId: "HV-LANG-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
      patientId: patientId,
      version: 1,
      activeLang: lang,
      detectedLocale: clean.detectedLocale || (lang === "en" ? "en-US" : "ar-EG"),
      source: clean.source === "manual" ? "manual" : "auto",
      rememberChoice: clean.rememberChoice !== false,
      createdAt: now,
      updatedAt: now
    };
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("HV_LNG_STATE_INITIALIZED", patientId, caller, {
      sessionId: state.sessionId,
      activeLang: state.activeLang,
      source: state.source
    });

    return JSON.parse(JSON.stringify(state));
  }

  function getLangState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    var state = null;
    if (dbLangStates[patientId]) {
      state = JSON.parse(JSON.stringify(dbLangStates[patientId]));
    } else {
      try {
        var raw = getBrowserStorage().getItem(getStateStorageKey(patientId));
        if (raw) {
          state = JSON.parse(raw);
          verifyLangStateIntegrity(state);
          dbLangStates[patientId] = JSON.parse(JSON.stringify(state));
          logAuditEvent("HV_LNG_STATE_RESTORED", patientId, caller, { source: "browser_storage" });
        }
      } catch (e) {
        if (e && e.code === "LANG_STATE_INTEGRITY_COMPROMISED") throw e;
        state = null;
      }
    }

    if (!state) return null;
    verifyLangStateIntegrity(state);

    logAuditEvent("HV_LNG_STATE_RETRIEVED", patientId, caller, {
      sessionId: state.sessionId,
      activeLang: state.activeLang
    });

    if (caller && caller.role && caller.role.toLowerCase() === "support") {
      return shieldPhiData(state);
    }

    return state;
  }

  function updateLangChoice(patientId, patch, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var state = getLangState(patientId, caller);
    if (!state) {
      state = initializeLangState(patientId, patch, caller);
    }

    var clean = sanitizeObject(patch || {});
    if (clean.activeLang === "ar" || clean.activeLang === "en") {
      state.activeLang = clean.activeLang;
    }
    if (typeof clean.detectedLocale === "string" && clean.detectedLocale) {
      state.detectedLocale = clean.detectedLocale;
    }
    if (clean.source === "auto" || clean.source === "manual") {
      state.source = clean.source;
    }
    if (typeof clean.rememberChoice === "boolean") {
      state.rememberChoice = clean.rememberChoice;
    }

    state.version = (state.version || 1) + 1;
    state.updatedAt = new Date().toISOString();
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("HV_LNG_CHOICE_UPDATED", patientId, caller, {
      activeLang: state.activeLang,
      source: state.source,
      rememberChoice: state.rememberChoice
    });

    return JSON.parse(JSON.stringify(state));
  }

  function clearLangState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    delete dbLangStates[patientId];
    delete dbLangPreferences[patientId];
    try {
      var storage = getBrowserStorage();
      storage.removeItem(getStateStorageKey(patientId));
      storage.removeItem(getPrefsStorageKey(patientId));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("HV_LNG_STATE_PURGED", patientId, caller, {});
    return { success: true, patientId: patientId };
  }

  function getDefaultPreferences() {
    return {
      preferredLang: "ar",
      autoDetectBrowserLang: true,
      rememberChoice: true
    };
  }

  function getUserPreferences(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    if (dbLangPreferences[patientId]) {
      return JSON.parse(JSON.stringify(dbLangPreferences[patientId]));
    }

    try {
      var raw = getBrowserStorage().getItem(getPrefsStorageKey(patientId));
      if (raw) {
        var parsed = sanitizeObject(JSON.parse(raw));
        dbLangPreferences[patientId] = JSON.parse(JSON.stringify(parsed));
        return parsed;
      }
    } catch (e) {
      // Fallback
    }

    var defaults = getDefaultPreferences();
    dbLangPreferences[patientId] = JSON.parse(JSON.stringify(defaults));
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

    dbLangPreferences[patientId] = JSON.parse(JSON.stringify(existing));
    try {
      getBrowserStorage().setItem(getPrefsStorageKey(patientId), JSON.stringify(existing));
    } catch (e) {
      // Fallback
    }

    logAuditEvent("HV_LNG_PREFERENCES_UPDATED", patientId, caller, {
      updatedKeys: Object.keys(clean)
    });

    return JSON.parse(JSON.stringify(existing));
  }

  function resetState() {
    dbLangStates = {};
    dbLangPreferences = {};
    dbAuditTrail = [];
    mockLocalStorage.clear();
  }

  function getAuditTrail(patientId) {
    if (!patientId) return dbAuditTrail.slice();
    return dbAuditTrail.filter(function (entry) {
      return entry.patientId === patientId;
    });
  }

  var HealthVibeLangStateService = {
    initializeLangState: initializeLangState,
    getLangState: getLangState,
    updateLangChoice: updateLangChoice,
    clearLangState: clearLangState,
    getUserPreferences: getUserPreferences,
    updateUserPreferences: updateUserPreferences,
    getDefaultPreferences: getDefaultPreferences,
    generateChecksum: generateChecksum,
    verifyLangStateIntegrity: verifyLangStateIntegrity,
    verifyCallerAuthorization: verifyCallerAuthorization,
    shieldPhiData: shieldPhiData,
    getAuditTrail: getAuditTrail,
    resetState: resetState,
    getStateStorageKey: getStateStorageKey,
    getPrefsStorageKey: getPrefsStorageKey
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.HealthVibeLangStateService = HealthVibeLangStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = HealthVibeLangStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
