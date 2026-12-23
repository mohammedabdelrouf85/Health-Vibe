/**
 * Health Vibe AI - Kry™ High-Contrast & Font Scaling State & Persistence Service
 *
 * Benchmark: Kry (Senior & Low-Vision Accessibility + HIPAA-aligned Persistence)
 * Purpose: Dual-layer persistence storing patient font scale (90%–150%) and high-contrast
 *          mode preference across backend DB & browser localStorage with HIPAA § 164.312 controls.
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

  var ALLOWED_SCALES = [90, 100, 115, 130, 150];
  var dbScaleStates = {};
  var dbScalePreferences = {};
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

  var STORAGE_KEY_STATE_PREFIX = "healthvibe_kry_scale_state_";
  var STORAGE_KEY_PREFS_PREFIX = "healthvibe_kry_scale_prefs_";

  function getStateStorageKey(patientId) {
    return STORAGE_KEY_STATE_PREFIX + (patientId || "anonymous");
  }

  function getPrefsStorageKey(patientId) {
    return STORAGE_KEY_PREFS_PREFIX + (patientId || "anonymous");
  }

  function generateChecksum(scaleState) {
    if (!scaleState) return "HV-KRY-FSC-00000000";

    var canonical = [
      scaleState.sessionId || "",
      scaleState.patientId || "",
      scaleState.version || 1,
      scaleState.fontScale || 100,
      scaleState.highContrast ? "1" : "0",
      scaleState.updatedAt || ""
    ].join("|");

    if (cryptoLib && cryptoLib.createHash) {
      var hash = cryptoLib.createHash("sha256").update(canonical).digest("hex");
      return "HV-KRY-FSC-" + hash.substring(0, 12).toUpperCase();
    }

    var hashVal = 0;
    for (var i = 0; i < canonical.length; i++) {
      hashVal = ((hashVal << 5) - hashVal) + canonical.charCodeAt(i);
      hashVal |= 0;
    }
    var hex = Math.abs(hashVal).toString(16).toUpperCase();
    while (hex.length < 8) hex = "0" + hex;
    return "HV-KRY-FSC-" + hex;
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
      auditId: "AUD-KRY-FSC-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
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
      logAuditEvent("KRY_FSC_ACCESS_DENIED_UNAUTHENTICATED", patientId, caller, { error: unauthErr.message });
      throw unauthErr;
    }

    var callerId = caller.id || caller.userId;
    var role = caller.role.toLowerCase();

    if (role === "patient") {
      if (callerId !== patientId) {
        var crossErr = new Error("Access forbidden: cross-patient boundary violation");
        crossErr.statusCode = 403;
        crossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("KRY_FSC_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: crossErr.message });
        throw crossErr;
      }
      return true;
    }

    if (role === "doctor") {
      if (caller.assignedPatientId && caller.assignedPatientId !== patientId) {
        var docCrossErr = new Error("Access forbidden: doctor not assigned to this patient");
        docCrossErr.statusCode = 403;
        docCrossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("KRY_FSC_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: docCrossErr.message });
        throw docCrossErr;
      }
      return true;
    }

    if (role === "support") {
      if (requireWrite) {
        var readOnlyErr = new Error("Access forbidden: technical support role is read-only");
        readOnlyErr.statusCode = 403;
        readOnlyErr.code = "FORBIDDEN_READ_ONLY_ROLE";
        logAuditEvent("KRY_FSC_WRITE_DENIED_SUPPORT", patientId, caller, { error: readOnlyErr.message });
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
    logAuditEvent("KRY_FSC_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: defErr.message });
    throw defErr;
  }

  function shieldPhiData(stateObj) {
    if (!stateObj) return null;
    var cloned = JSON.parse(JSON.stringify(stateObj));
    cloned.patientId = "[REDACTED - TECHNICAL SUPPORT]";
    cloned._phiRedacted = true;
    return cloned;
  }

  function verifyScaleStateIntegrity(scaleState) {
    if (!scaleState || !scaleState.checksum) return false;
    var expected = generateChecksum(scaleState);
    if (expected !== scaleState.checksum) {
      var err = new Error("Font scale state integrity check failed: payload tampered or corrupted");
      err.statusCode = 422;
      err.code = "FONT_SCALE_STATE_INTEGRITY_COMPROMISED";
      logAuditEvent("KRY_FSC_TAMPER_DETECTED", scaleState.patientId, null, {
        providedChecksum: scaleState.checksum,
        expectedChecksum: expected
      });
      throw err;
    }
    return true;
  }

  function persistState(patientId, state) {
    dbScaleStates[patientId] = JSON.parse(JSON.stringify(state));
    try {
      getBrowserStorage().setItem(getStateStorageKey(patientId), JSON.stringify(state));
    } catch (e) {
      // Storage fallback
    }
  }

  function initializeScaleState(patientId, initialData, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var clean = sanitizeObject(initialData || {});
    var now = new Date().toISOString();
    var scale = ALLOWED_SCALES.indexOf(clean.fontScale) !== -1 ? clean.fontScale : 100;

    var state = {
      sessionId: "HV-KRY-FSC-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
      patientId: patientId,
      version: 1,
      fontScale: scale,
      highContrast: Boolean(clean.highContrast),
      createdAt: now,
      updatedAt: now
    };
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("KRY_FSC_STATE_INITIALIZED", patientId, caller, {
      sessionId: state.sessionId,
      fontScale: state.fontScale,
      highContrast: state.highContrast
    });

    return JSON.parse(JSON.stringify(state));
  }

  function getScaleState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    var state = null;
    if (dbScaleStates[patientId]) {
      state = JSON.parse(JSON.stringify(dbScaleStates[patientId]));
    } else {
      try {
        var raw = getBrowserStorage().getItem(getStateStorageKey(patientId));
        if (raw) {
          state = JSON.parse(raw);
          verifyScaleStateIntegrity(state);
          dbScaleStates[patientId] = JSON.parse(JSON.stringify(state));
          logAuditEvent("KRY_FSC_STATE_RESTORED", patientId, caller, { source: "browser_storage" });
        }
      } catch (e) {
        if (e && e.code === "FONT_SCALE_STATE_INTEGRITY_COMPROMISED") throw e;
        state = null;
      }
    }

    if (!state) return null;
    verifyScaleStateIntegrity(state);

    logAuditEvent("KRY_FSC_STATE_RETRIEVED", patientId, caller, {
      sessionId: state.sessionId,
      fontScale: state.fontScale
    });

    if (caller && caller.role && caller.role.toLowerCase() === "support") {
      return shieldPhiData(state);
    }

    return state;
  }

  function updateScaleSettings(patientId, patch, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var state = getScaleState(patientId, caller);
    if (!state) {
      state = initializeScaleState(patientId, patch, caller);
    }

    var clean = sanitizeObject(patch || {});
    if (ALLOWED_SCALES.indexOf(clean.fontScale) !== -1) {
      state.fontScale = clean.fontScale;
    }
    if (typeof clean.highContrast === "boolean") {
      state.highContrast = clean.highContrast;
    }

    state.version = (state.version || 1) + 1;
    state.updatedAt = new Date().toISOString();
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("KRY_FSC_SETTINGS_UPDATED", patientId, caller, {
      fontScale: state.fontScale,
      highContrast: state.highContrast
    });

    return JSON.parse(JSON.stringify(state));
  }

  function clearScaleState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    delete dbScaleStates[patientId];
    delete dbScalePreferences[patientId];
    try {
      var storage = getBrowserStorage();
      storage.removeItem(getStateStorageKey(patientId));
      storage.removeItem(getPrefsStorageKey(patientId));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("KRY_FSC_STATE_PURGED", patientId, caller, {});
    return { success: true, patientId: patientId };
  }

  function getDefaultPreferences() {
    return {
      fontScale: 100,
      highContrast: false,
      applyToReports: true
    };
  }

  function getUserPreferences(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    if (dbScalePreferences[patientId]) {
      return JSON.parse(JSON.stringify(dbScalePreferences[patientId]));
    }

    try {
      var raw = getBrowserStorage().getItem(getPrefsStorageKey(patientId));
      if (raw) {
        var parsed = sanitizeObject(JSON.parse(raw));
        dbScalePreferences[patientId] = JSON.parse(JSON.stringify(parsed));
        return parsed;
      }
    } catch (e) {
      // Fallback
    }

    var defaults = getDefaultPreferences();
    dbScalePreferences[patientId] = JSON.parse(JSON.stringify(defaults));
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

    dbScalePreferences[patientId] = JSON.parse(JSON.stringify(existing));
    try {
      getBrowserStorage().setItem(getPrefsStorageKey(patientId), JSON.stringify(existing));
    } catch (e) {
      // Fallback
    }

    logAuditEvent("KRY_FSC_PREFERENCES_UPDATED", patientId, caller, {
      updatedKeys: Object.keys(clean)
    });

    return JSON.parse(JSON.stringify(existing));
  }

  function resetState() {
    dbScaleStates = {};
    dbScalePreferences = {};
    dbAuditTrail = [];
    mockLocalStorage.clear();
  }

  function getAuditTrail(patientId) {
    if (!patientId) return dbAuditTrail.slice();
    return dbAuditTrail.filter(function (entry) {
      return entry.patientId === patientId;
    });
  }

  var KryFontScalingStateService = {
    initializeScaleState: initializeScaleState,
    getScaleState: getScaleState,
    updateScaleSettings: updateScaleSettings,
    clearScaleState: clearScaleState,
    getUserPreferences: getUserPreferences,
    updateUserPreferences: updateUserPreferences,
    getDefaultPreferences: getDefaultPreferences,
    generateChecksum: generateChecksum,
    verifyScaleStateIntegrity: verifyScaleStateIntegrity,
    verifyCallerAuthorization: verifyCallerAuthorization,
    shieldPhiData: shieldPhiData,
    getAuditTrail: getAuditTrail,
    resetState: resetState,
    getStateStorageKey: getStateStorageKey,
    getPrefsStorageKey: getPrefsStorageKey
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.KryFontScalingStateService = KryFontScalingStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = KryFontScalingStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
