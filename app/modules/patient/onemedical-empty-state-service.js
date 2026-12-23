/**
 * Health Vibe AI - One Medical™ Welcome Empty States State & Persistence Service
 *
 * Benchmark: One Medical (First-Time Patient Onboarding & HIPAA-aligned Persistence)
 * Purpose: Dual-layer persistence tracking whether a new patient dismissed/completed
 *          welcome empty-state guides, last active empty screen, and preferences
 *          across backend DB & browser localStorage with HIPAA § 164.312 security controls.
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

  var dbEmptyStates = {};
  var dbEmptyPreferences = {};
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

  var STORAGE_KEY_STATE_PREFIX = "healthvibe_onemedical_empty_state_";
  var STORAGE_KEY_PREFS_PREFIX = "healthvibe_onemedical_empty_prefs_";

  function getStateStorageKey(patientId) {
    return STORAGE_KEY_STATE_PREFIX + (patientId || "anonymous");
  }

  function getPrefsStorageKey(patientId) {
    return STORAGE_KEY_PREFS_PREFIX + (patientId || "anonymous");
  }

  function generateChecksum(emptyState) {
    if (!emptyState) return "HV-OM-EMP-00000000";

    var canonical = [
      emptyState.sessionId || "",
      emptyState.patientId || "",
      emptyState.version || 1,
      emptyState.activeScreen || "assessments",
      emptyState.dismissed ? "1" : "0",
      emptyState.firstAssessmentStarted ? "1" : "0",
      emptyState.updatedAt || ""
    ].join("|");

    if (cryptoLib && cryptoLib.createHash) {
      var hash = cryptoLib.createHash("sha256").update(canonical).digest("hex");
      return "HV-OM-EMP-" + hash.substring(0, 12).toUpperCase();
    }

    var hashVal = 0;
    for (var i = 0; i < canonical.length; i++) {
      hashVal = ((hashVal << 5) - hashVal) + canonical.charCodeAt(i);
      hashVal |= 0;
    }
    var hex = Math.abs(hashVal).toString(16).toUpperCase();
    while (hex.length < 8) hex = "0" + hex;
    return "HV-OM-EMP-" + hex;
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
      auditId: "AUD-OM-EMP-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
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
      logAuditEvent("OM_EMP_ACCESS_DENIED_UNAUTHENTICATED", patientId, caller, { error: unauthErr.message });
      throw unauthErr;
    }

    var callerId = caller.id || caller.userId;
    var role = caller.role.toLowerCase();

    if (role === "patient") {
      if (callerId !== patientId) {
        var crossErr = new Error("Access forbidden: cross-patient boundary violation");
        crossErr.statusCode = 403;
        crossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("OM_EMP_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: crossErr.message });
        throw crossErr;
      }
      return true;
    }

    if (role === "doctor") {
      if (caller.assignedPatientId && caller.assignedPatientId !== patientId) {
        var docCrossErr = new Error("Access forbidden: doctor not assigned to this patient");
        docCrossErr.statusCode = 403;
        docCrossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("OM_EMP_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: docCrossErr.message });
        throw docCrossErr;
      }
      return true;
    }

    if (role === "support") {
      if (requireWrite) {
        var readOnlyErr = new Error("Access forbidden: technical support role is read-only");
        readOnlyErr.statusCode = 403;
        readOnlyErr.code = "FORBIDDEN_READ_ONLY_ROLE";
        logAuditEvent("OM_EMP_WRITE_DENIED_SUPPORT", patientId, caller, { error: readOnlyErr.message });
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
    logAuditEvent("OM_EMP_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: defErr.message });
    throw defErr;
  }

  function shieldPhiData(stateObj) {
    if (!stateObj) return null;
    var cloned = JSON.parse(JSON.stringify(stateObj));
    cloned.patientId = "[REDACTED - TECHNICAL SUPPORT]";
    if (cloned.customClinicalNotes) {
      cloned.customClinicalNotes = "[REDACTED - TECHNICAL SUPPORT]";
    }
    cloned._phiRedacted = true;
    return cloned;
  }

  function verifyEmptyStateIntegrity(emptyState) {
    if (!emptyState || !emptyState.checksum) return false;
    var expected = generateChecksum(emptyState);
    if (expected !== emptyState.checksum) {
      var err = new Error("Empty state integrity check failed: payload tampered or corrupted");
      err.statusCode = 422;
      err.code = "EMPTY_STATE_INTEGRITY_COMPROMISED";
      logAuditEvent("OM_EMP_TAMPER_DETECTED", emptyState.patientId, null, {
        providedChecksum: emptyState.checksum,
        expectedChecksum: expected
      });
      throw err;
    }
    return true;
  }

  function persistState(patientId, state) {
    dbEmptyStates[patientId] = JSON.parse(JSON.stringify(state));
    try {
      getBrowserStorage().setItem(getStateStorageKey(patientId), JSON.stringify(state));
    } catch (e) {
      // Storage fallback
    }
  }

  function initializeEmptyState(patientId, initialData, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var clean = sanitizeObject(initialData || {});
    var now = new Date().toISOString();

    var state = {
      sessionId: "HV-OM-EMP-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
      patientId: patientId,
      version: 1,
      activeScreen: clean.activeScreen || "assessments",
      dismissed: Boolean(clean.dismissed),
      firstAssessmentStarted: Boolean(clean.firstAssessmentStarted),
      customClinicalNotes: clean.customClinicalNotes || "",
      createdAt: now,
      updatedAt: now
    };
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("OM_EMP_STATE_INITIALIZED", patientId, caller, {
      sessionId: state.sessionId,
      activeScreen: state.activeScreen
    });

    return JSON.parse(JSON.stringify(state));
  }

  function getEmptyState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    var state = null;
    if (dbEmptyStates[patientId]) {
      state = JSON.parse(JSON.stringify(dbEmptyStates[patientId]));
    } else {
      try {
        var raw = getBrowserStorage().getItem(getStateStorageKey(patientId));
        if (raw) {
          state = JSON.parse(raw);
          verifyEmptyStateIntegrity(state);
          dbEmptyStates[patientId] = JSON.parse(JSON.stringify(state));
          logAuditEvent("OM_EMP_STATE_RESTORED", patientId, caller, { source: "browser_storage" });
        }
      } catch (e) {
        if (e && e.code === "EMPTY_STATE_INTEGRITY_COMPROMISED") throw e;
        state = null;
      }
    }

    if (!state) return null;
    verifyEmptyStateIntegrity(state);

    logAuditEvent("OM_EMP_STATE_RETRIEVED", patientId, caller, {
      sessionId: state.sessionId,
      dismissed: state.dismissed
    });

    if (caller && caller.role && caller.role.toLowerCase() === "support") {
      return shieldPhiData(state);
    }

    return state;
  }

  function updateEmptyState(patientId, patch, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var state = getEmptyState(patientId, caller);
    if (!state) {
      state = initializeEmptyState(patientId, patch, caller);
    }

    var clean = sanitizeObject(patch || {});
    if (typeof clean.activeScreen === "string" && clean.activeScreen) {
      state.activeScreen = clean.activeScreen;
    }
    if (typeof clean.dismissed === "boolean") {
      state.dismissed = clean.dismissed;
    }
    if (typeof clean.firstAssessmentStarted === "boolean") {
      state.firstAssessmentStarted = clean.firstAssessmentStarted;
    }

    state.version = (state.version || 1) + 1;
    state.updatedAt = new Date().toISOString();
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("OM_EMP_STATE_UPDATED", patientId, caller, {
      sessionId: state.sessionId,
      activeScreen: state.activeScreen,
      dismissed: state.dismissed,
      firstAssessmentStarted: state.firstAssessmentStarted
    });

    return JSON.parse(JSON.stringify(state));
  }

  function clearEmptyState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    delete dbEmptyStates[patientId];
    delete dbEmptyPreferences[patientId];
    try {
      var storage = getBrowserStorage();
      storage.removeItem(getStateStorageKey(patientId));
      storage.removeItem(getPrefsStorageKey(patientId));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("OM_EMP_STATE_PURGED", patientId, caller, {});
    return { success: true, patientId: patientId };
  }

  function getDefaultPreferences() {
    return {
      showWelcomeGuides: true,
      preferredLanguage: "ar",
      defaultEntryScreen: "assessments"
    };
  }

  function getUserPreferences(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    if (dbEmptyPreferences[patientId]) {
      return JSON.parse(JSON.stringify(dbEmptyPreferences[patientId]));
    }

    try {
      var raw = getBrowserStorage().getItem(getPrefsStorageKey(patientId));
      if (raw) {
        var parsed = sanitizeObject(JSON.parse(raw));
        dbEmptyPreferences[patientId] = JSON.parse(JSON.stringify(parsed));
        return parsed;
      }
    } catch (e) {
      // Fallback
    }

    var defaults = getDefaultPreferences();
    dbEmptyPreferences[patientId] = JSON.parse(JSON.stringify(defaults));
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

    dbEmptyPreferences[patientId] = JSON.parse(JSON.stringify(existing));
    try {
      getBrowserStorage().setItem(getPrefsStorageKey(patientId), JSON.stringify(existing));
    } catch (e) {
      // Fallback
    }

    logAuditEvent("OM_EMP_PREFERENCES_UPDATED", patientId, caller, {
      updatedKeys: Object.keys(clean)
    });

    return JSON.parse(JSON.stringify(existing));
  }

  function resetState() {
    dbEmptyStates = {};
    dbEmptyPreferences = {};
    dbAuditTrail = [];
    mockLocalStorage.clear();
  }

  function getAuditTrail(patientId) {
    if (!patientId) return dbAuditTrail.slice();
    return dbAuditTrail.filter(function (entry) {
      return entry.patientId === patientId;
    });
  }

  var OneMedicalEmptyStateService = {
    initializeEmptyState: initializeEmptyState,
    getEmptyState: getEmptyState,
    updateEmptyState: updateEmptyState,
    clearEmptyState: clearEmptyState,
    getUserPreferences: getUserPreferences,
    updateUserPreferences: updateUserPreferences,
    getDefaultPreferences: getDefaultPreferences,
    generateChecksum: generateChecksum,
    verifyEmptyStateIntegrity: verifyEmptyStateIntegrity,
    verifyCallerAuthorization: verifyCallerAuthorization,
    shieldPhiData: shieldPhiData,
    getAuditTrail: getAuditTrail,
    resetState: resetState,
    getStateStorageKey: getStateStorageKey,
    getPrefsStorageKey: getPrefsStorageKey
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.OneMedicalEmptyStateService = OneMedicalEmptyStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = OneMedicalEmptyStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
