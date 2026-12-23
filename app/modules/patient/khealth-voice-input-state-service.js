/**
 * Health Vibe AI - K Health™ Egyptian Arabic Voice Input State & Persistence Service
 *
 * Benchmark: K Health (Conversational Voice Intake & HIPAA-aligned Persistence)
 * Purpose: Dual-layer state & preferences persistence for Egyptian Arabic voice transcripts,
 *          auto-matched symptom selections, and patient voice preferences across backend DB
 *          & browser localStorage with HIPAA § 164.312 security controls.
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

  var dbVoiceStates = {};
  var dbVoicePreferences = {};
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

  var STORAGE_KEY_STATE_PREFIX = "healthvibe_khealth_voice_state_";
  var STORAGE_KEY_PREFS_PREFIX = "healthvibe_khealth_voice_prefs_";

  function getStateStorageKey(patientId) {
    return STORAGE_KEY_STATE_PREFIX + (patientId || "anonymous");
  }

  function getPrefsStorageKey(patientId) {
    return STORAGE_KEY_PREFS_PREFIX + (patientId || "anonymous");
  }

  function generateChecksum(voiceState) {
    if (!voiceState) return "HV-KH-VOI-00000000";

    var canonical = [
      voiceState.sessionId || "",
      voiceState.patientId || "",
      voiceState.version || 1,
      voiceState.dialectCode || "ar-EG",
      voiceState.lastTranscript || "",
      (voiceState.selectedSymptoms || []).join(","),
      voiceState.totalDictationsCount || 0,
      voiceState.updatedAt || ""
    ].join("|");

    if (cryptoLib && cryptoLib.createHash) {
      var hash = cryptoLib.createHash("sha256").update(canonical).digest("hex");
      return "HV-KH-VOI-" + hash.substring(0, 12).toUpperCase();
    }

    var hashVal = 0;
    for (var i = 0; i < canonical.length; i++) {
      hashVal = ((hashVal << 5) - hashVal) + canonical.charCodeAt(i);
      hashVal |= 0;
    }
    var hex = Math.abs(hashVal).toString(16).toUpperCase();
    while (hex.length < 8) hex = "0" + hex;
    return "HV-KH-VOI-" + hex;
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
      auditId: "AUD-KH-VOI-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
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
      logAuditEvent("KH_VOI_ACCESS_DENIED_UNAUTHENTICATED", patientId, caller, { error: unauthErr.message });
      throw unauthErr;
    }

    var callerId = caller.id || caller.userId;
    var role = caller.role.toLowerCase();

    if (role === "patient") {
      if (callerId !== patientId) {
        var crossErr = new Error("Access forbidden: cross-patient boundary violation");
        crossErr.statusCode = 403;
        crossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("KH_VOI_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: crossErr.message });
        throw crossErr;
      }
      return true;
    }

    if (role === "doctor") {
      if (caller.assignedPatientId && caller.assignedPatientId !== patientId) {
        var docCrossErr = new Error("Access forbidden: doctor not assigned to this patient");
        docCrossErr.statusCode = 403;
        docCrossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("KH_VOI_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: docCrossErr.message });
        throw docCrossErr;
      }
      return true;
    }

    if (role === "support") {
      if (requireWrite) {
        var readOnlyErr = new Error("Access forbidden: technical support role is read-only");
        readOnlyErr.statusCode = 403;
        readOnlyErr.code = "FORBIDDEN_READ_ONLY_ROLE";
        logAuditEvent("KH_VOI_WRITE_DENIED_SUPPORT", patientId, caller, { error: readOnlyErr.message });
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
    logAuditEvent("KH_VOI_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: defErr.message });
    throw defErr;
  }

  function shieldPhiData(stateObj) {
    if (!stateObj) return null;
    var cloned = JSON.parse(JSON.stringify(stateObj));
    cloned.patientId = "[REDACTED - TECHNICAL SUPPORT]";
    if (cloned.lastTranscript) {
      cloned.lastTranscript = "[REDACTED - TECHNICAL SUPPORT]";
    }
    if (cloned.customClinicalNotes) {
      cloned.customClinicalNotes = "[REDACTED - TECHNICAL SUPPORT]";
    }
    cloned._phiRedacted = true;
    return cloned;
  }

  function verifyVoiceStateIntegrity(voiceState) {
    if (!voiceState || !voiceState.checksum) return false;
    var expected = generateChecksum(voiceState);
    if (expected !== voiceState.checksum) {
      var err = new Error("Voice input state integrity check failed: payload tampered or corrupted");
      err.statusCode = 422;
      err.code = "VOICE_STATE_INTEGRITY_COMPROMISED";
      logAuditEvent("KH_VOI_TAMPER_DETECTED", voiceState.patientId, null, {
        providedChecksum: voiceState.checksum,
        expectedChecksum: expected
      });
      throw err;
    }
    return true;
  }

  function persistState(patientId, state) {
    dbVoiceStates[patientId] = JSON.parse(JSON.stringify(state));
    try {
      getBrowserStorage().setItem(getStateStorageKey(patientId), JSON.stringify(state));
    } catch (e) {
      // Storage fallback
    }
  }

  function initializeVoiceState(patientId, initialData, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var clean = sanitizeObject(initialData || {});
    var now = new Date().toISOString();
    var dialect = clean.dialectCode === "en-US" ? "en-US" : "ar-EG";

    var state = {
      sessionId: "HV-KH-VOI-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
      patientId: patientId,
      version: 1,
      dialectCode: dialect,
      lastTranscript: clean.lastTranscript || "",
      selectedSymptoms: Array.isArray(clean.selectedSymptoms) ? clean.selectedSymptoms : [],
      autoMatchEnabled: clean.autoMatchEnabled !== false,
      totalDictationsCount: typeof clean.totalDictationsCount === "number" ? clean.totalDictationsCount : 0,
      customClinicalNotes: clean.customClinicalNotes || "",
      createdAt: now,
      updatedAt: now
    };
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("KH_VOI_STATE_INITIALIZED", patientId, caller, {
      sessionId: state.sessionId,
      dialectCode: state.dialectCode
    });

    return JSON.parse(JSON.stringify(state));
  }

  function getVoiceState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    var state = null;
    if (dbVoiceStates[patientId]) {
      state = JSON.parse(JSON.stringify(dbVoiceStates[patientId]));
    } else {
      try {
        var raw = getBrowserStorage().getItem(getStateStorageKey(patientId));
        if (raw) {
          state = JSON.parse(raw);
          verifyVoiceStateIntegrity(state);
          dbVoiceStates[patientId] = JSON.parse(JSON.stringify(state));
          logAuditEvent("KH_VOI_STATE_RESTORED", patientId, caller, { source: "browser_storage" });
        }
      } catch (e) {
        if (e && e.code === "VOICE_STATE_INTEGRITY_COMPROMISED") throw e;
        state = null;
      }
    }

    if (!state) return null;
    verifyVoiceStateIntegrity(state);

    logAuditEvent("KH_VOI_STATE_RETRIEVED", patientId, caller, {
      sessionId: state.sessionId,
      totalDictationsCount: state.totalDictationsCount
    });

    if (caller && caller.role && caller.role.toLowerCase() === "support") {
      return shieldPhiData(state);
    }

    return state;
  }

  function recordDictation(patientId, dictationData, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var state = getVoiceState(patientId, caller);
    if (!state) {
      state = initializeVoiceState(patientId, dictationData, caller);
    }

    var clean = sanitizeObject(dictationData || {});
    if (clean.dialectCode === "ar-EG" || clean.dialectCode === "en-US") {
      state.dialectCode = clean.dialectCode;
    }
    if (typeof clean.transcript === "string") {
      state.lastTranscript = clean.transcript;
    }
    if (Array.isArray(clean.selectedSymptoms)) {
      state.selectedSymptoms = clean.selectedSymptoms;
    }
    state.totalDictationsCount = (state.totalDictationsCount || 0) + 1;
    state.version = (state.version || 1) + 1;
    state.updatedAt = new Date().toISOString();
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("KH_VOI_DICTATION_RECORDED", patientId, caller, {
      sessionId: state.sessionId,
      matchedCount: state.selectedSymptoms.length,
      totalDictationsCount: state.totalDictationsCount
    });

    return JSON.parse(JSON.stringify(state));
  }

  function clearVoiceState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    delete dbVoiceStates[patientId];
    delete dbVoicePreferences[patientId];
    try {
      var storage = getBrowserStorage();
      storage.removeItem(getStateStorageKey(patientId));
      storage.removeItem(getPrefsStorageKey(patientId));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("KH_VOI_STATE_PURGED", patientId, caller, {});
    return { success: true, patientId: patientId };
  }

  function getDefaultPreferences() {
    return {
      dialectCode: "ar-EG",
      autoMatchEnabled: true,
      saveTranscriptHistory: true,
      continuousListening: false
    };
  }

  function getUserPreferences(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    if (dbVoicePreferences[patientId]) {
      return JSON.parse(JSON.stringify(dbVoicePreferences[patientId]));
    }

    try {
      var raw = getBrowserStorage().getItem(getPrefsStorageKey(patientId));
      if (raw) {
        var parsed = sanitizeObject(JSON.parse(raw));
        dbVoicePreferences[patientId] = JSON.parse(JSON.stringify(parsed));
        return parsed;
      }
    } catch (e) {
      // Fallback
    }

    var defaults = getDefaultPreferences();
    dbVoicePreferences[patientId] = JSON.parse(JSON.stringify(defaults));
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

    dbVoicePreferences[patientId] = JSON.parse(JSON.stringify(existing));
    try {
      getBrowserStorage().setItem(getPrefsStorageKey(patientId), JSON.stringify(existing));
    } catch (e) {
      // Fallback
    }

    logAuditEvent("KH_VOI_PREFERENCES_UPDATED", patientId, caller, {
      updatedKeys: Object.keys(clean)
    });

    return JSON.parse(JSON.stringify(existing));
  }

  function resetState() {
    dbVoiceStates = {};
    dbVoicePreferences = {};
    dbAuditTrail = [];
    mockLocalStorage.clear();
  }

  function getAuditTrail(patientId) {
    if (!patientId) return dbAuditTrail.slice();
    return dbAuditTrail.filter(function (entry) {
      return entry.patientId === patientId;
    });
  }

  var KHealthVoiceStateService = {
    initializeVoiceState: initializeVoiceState,
    getVoiceState: getVoiceState,
    recordDictation: recordDictation,
    clearVoiceState: clearVoiceState,
    getUserPreferences: getUserPreferences,
    updateUserPreferences: updateUserPreferences,
    getDefaultPreferences: getDefaultPreferences,
    generateChecksum: generateChecksum,
    verifyVoiceStateIntegrity: verifyVoiceStateIntegrity,
    verifyCallerAuthorization: verifyCallerAuthorization,
    shieldPhiData: shieldPhiData,
    getAuditTrail: getAuditTrail,
    resetState: resetState,
    getStateStorageKey: getStateStorageKey,
    getPrefsStorageKey: getPrefsStorageKey
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.KHealthVoiceStateService = KHealthVoiceStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = KHealthVoiceStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
