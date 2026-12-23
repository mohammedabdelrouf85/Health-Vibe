/**
 * Health Vibe AI - Altibbi™ Plain-Language Medical Tooltips State & Persistence Service
 *
 * Benchmark: Altibbi (Plain-Language Health Literacy & HIPAA-aligned Persistence)
 * Purpose: Dual-layer persistence for patient glossary preferences (plain-language mode,
 *          preferred language, bookmarked/viewed terms) across backend DB & browser localStorage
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

  var dbTooltipStates = {};
  var dbTooltipPreferences = {};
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

  var STORAGE_KEY_STATE_PREFIX = "healthvibe_altibbi_tip_state_";
  var STORAGE_KEY_PREFS_PREFIX = "healthvibe_altibbi_tip_prefs_";

  function getStateStorageKey(patientId) {
    return STORAGE_KEY_STATE_PREFIX + (patientId || "anonymous");
  }

  function getPrefsStorageKey(patientId) {
    return STORAGE_KEY_PREFS_PREFIX + (patientId || "anonymous");
  }

  function generateChecksum(tipState) {
    if (!tipState) return "HV-ALTI-TIP-00000000";

    var canonical = [
      tipState.sessionId || "",
      tipState.patientId || "",
      tipState.version || 1,
      tipState.activeTermId || "",
      (tipState.viewedTerms || []).join(","),
      (tipState.bookmarkedTerms || []).join(","),
      tipState.totalViewsCount || 0,
      tipState.updatedAt || ""
    ].join("|");

    if (cryptoLib && cryptoLib.createHash) {
      var hash = cryptoLib.createHash("sha256").update(canonical).digest("hex");
      return "HV-ALTI-TIP-" + hash.substring(0, 12).toUpperCase();
    }

    var hashVal = 0;
    for (var i = 0; i < canonical.length; i++) {
      hashVal = ((hashVal << 5) - hashVal) + canonical.charCodeAt(i);
      hashVal |= 0;
    }
    var hex = Math.abs(hashVal).toString(16).toUpperCase();
    while (hex.length < 8) hex = "0" + hex;
    return "HV-ALTI-TIP-" + hex;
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
      auditId: "AUD-ALTI-TIP-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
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
      logAuditEvent("ALTI_TIP_ACCESS_DENIED_UNAUTHENTICATED", patientId, caller, { error: unauthErr.message });
      throw unauthErr;
    }

    var callerId = caller.id || caller.userId;
    var role = caller.role.toLowerCase();

    if (role === "patient") {
      if (callerId !== patientId) {
        var crossErr = new Error("Access forbidden: cross-patient boundary violation");
        crossErr.statusCode = 403;
        crossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("ALTI_TIP_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: crossErr.message });
        throw crossErr;
      }
      return true;
    }

    if (role === "doctor") {
      if (caller.assignedPatientId && caller.assignedPatientId !== patientId) {
        var docCrossErr = new Error("Access forbidden: doctor not assigned to this patient");
        docCrossErr.statusCode = 403;
        docCrossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("ALTI_TIP_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: docCrossErr.message });
        throw docCrossErr;
      }
      return true;
    }

    if (role === "support") {
      if (requireWrite) {
        var readOnlyErr = new Error("Access forbidden: technical support role is read-only");
        readOnlyErr.statusCode = 403;
        readOnlyErr.code = "FORBIDDEN_READ_ONLY_ROLE";
        logAuditEvent("ALTI_TIP_WRITE_DENIED_SUPPORT", patientId, caller, { error: readOnlyErr.message });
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
    logAuditEvent("ALTI_TIP_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: defErr.message });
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

  function verifyTooltipStateIntegrity(tipState) {
    if (!tipState || !tipState.checksum) return false;
    var expected = generateChecksum(tipState);
    if (expected !== tipState.checksum) {
      var err = new Error("Tooltip state integrity check failed: payload tampered or corrupted");
      err.statusCode = 422;
      err.code = "TOOLTIP_STATE_INTEGRITY_COMPROMISED";
      logAuditEvent("ALTI_TIP_TAMPER_DETECTED", tipState.patientId, null, {
        providedChecksum: tipState.checksum,
        expectedChecksum: expected
      });
      throw err;
    }
    return true;
  }

  function persistState(patientId, state) {
    dbTooltipStates[patientId] = JSON.parse(JSON.stringify(state));
    try {
      getBrowserStorage().setItem(getStateStorageKey(patientId), JSON.stringify(state));
    } catch (e) {
      // Storage fallback
    }
  }

  function initializeTooltipState(patientId, initialData, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var clean = sanitizeObject(initialData || {});
    var now = new Date().toISOString();

    var state = {
      sessionId: "HV-ALTI-TIP-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
      patientId: patientId,
      version: 1,
      activeTermId: clean.activeTermId || "spo2",
      viewedTerms: Array.isArray(clean.viewedTerms) ? clean.viewedTerms : [],
      bookmarkedTerms: Array.isArray(clean.bookmarkedTerms) ? clean.bookmarkedTerms : [],
      totalViewsCount: typeof clean.totalViewsCount === "number" ? clean.totalViewsCount : 0,
      customClinicalNotes: clean.customClinicalNotes || "",
      createdAt: now,
      updatedAt: now
    };
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("ALTI_TIP_STATE_INITIALIZED", patientId, caller, {
      sessionId: state.sessionId,
      activeTermId: state.activeTermId
    });

    return JSON.parse(JSON.stringify(state));
  }

  function getTooltipState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    var state = null;
    if (dbTooltipStates[patientId]) {
      state = JSON.parse(JSON.stringify(dbTooltipStates[patientId]));
    } else {
      try {
        var raw = getBrowserStorage().getItem(getStateStorageKey(patientId));
        if (raw) {
          state = JSON.parse(raw);
          verifyTooltipStateIntegrity(state);
          dbTooltipStates[patientId] = JSON.parse(JSON.stringify(state));
          logAuditEvent("ALTI_TIP_STATE_RESTORED", patientId, caller, { source: "browser_storage" });
        }
      } catch (e) {
        if (e && e.code === "TOOLTIP_STATE_INTEGRITY_COMPROMISED") throw e;
        state = null;
      }
    }

    if (!state) return null;
    verifyTooltipStateIntegrity(state);

    logAuditEvent("ALTI_TIP_STATE_RETRIEVED", patientId, caller, {
      sessionId: state.sessionId,
      totalViewsCount: state.totalViewsCount
    });

    if (caller && caller.role && caller.role.toLowerCase() === "support") {
      return shieldPhiData(state);
    }

    return state;
  }

  function recordTermView(patientId, termId, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var state = getTooltipState(patientId, caller);
    if (!state) {
      state = initializeTooltipState(patientId, {}, caller);
    }

    var safeTerm = escapeHtml(termId || "spo2");
    state.activeTermId = safeTerm;
    if (state.viewedTerms.indexOf(safeTerm) === -1) {
      state.viewedTerms.push(safeTerm);
    }
    state.totalViewsCount = (state.totalViewsCount || 0) + 1;
    state.version = (state.version || 1) + 1;
    state.updatedAt = new Date().toISOString();
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("ALTI_TIP_TERM_VIEWED", patientId, caller, {
      termId: safeTerm,
      totalViewsCount: state.totalViewsCount
    });

    return JSON.parse(JSON.stringify(state));
  }

  function toggleBookmarkTerm(patientId, termId, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var state = getTooltipState(patientId, caller);
    if (!state) {
      state = initializeTooltipState(patientId, {}, caller);
    }

    var safeTerm = escapeHtml(termId || "spo2");
    var idx = state.bookmarkedTerms.indexOf(safeTerm);
    if (idx === -1) {
      state.bookmarkedTerms.push(safeTerm);
    } else {
      state.bookmarkedTerms.splice(idx, 1);
    }
    state.version = (state.version || 1) + 1;
    state.updatedAt = new Date().toISOString();
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("ALTI_TIP_BOOKMARK_TOGGLED", patientId, caller, { termId: safeTerm });

    return JSON.parse(JSON.stringify(state));
  }

  function clearTooltipState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    delete dbTooltipStates[patientId];
    delete dbTooltipPreferences[patientId];
    try {
      var storage = getBrowserStorage();
      storage.removeItem(getStateStorageKey(patientId));
      storage.removeItem(getPrefsStorageKey(patientId));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("ALTI_TIP_STATE_PURGED", patientId, caller, {});
    return { success: true, patientId: patientId };
  }

  function getDefaultPreferences() {
    return {
      plainLanguageEnabled: true,
      autoShowTooltips: true,
      preferredLanguage: "ar"
    };
  }

  function getUserPreferences(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    if (dbTooltipPreferences[patientId]) {
      return JSON.parse(JSON.stringify(dbTooltipPreferences[patientId]));
    }

    try {
      var raw = getBrowserStorage().getItem(getPrefsStorageKey(patientId));
      if (raw) {
        var parsed = sanitizeObject(JSON.parse(raw));
        dbTooltipPreferences[patientId] = JSON.parse(JSON.stringify(parsed));
        return parsed;
      }
    } catch (e) {
      // Fallback
    }

    var defaults = getDefaultPreferences();
    dbTooltipPreferences[patientId] = JSON.parse(JSON.stringify(defaults));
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

    dbTooltipPreferences[patientId] = JSON.parse(JSON.stringify(existing));
    try {
      getBrowserStorage().setItem(getPrefsStorageKey(patientId), JSON.stringify(existing));
    } catch (e) {
      // Fallback
    }

    logAuditEvent("ALTI_TIP_PREFERENCES_UPDATED", patientId, caller, {
      updatedKeys: Object.keys(clean)
    });

    return JSON.parse(JSON.stringify(existing));
  }

  function resetState() {
    dbTooltipStates = {};
    dbTooltipPreferences = {};
    dbAuditTrail = [];
    mockLocalStorage.clear();
  }

  function getAuditTrail(patientId) {
    if (!patientId) return dbAuditTrail.slice();
    return dbAuditTrail.filter(function (entry) {
      return entry.patientId === patientId;
    });
  }

  var AltibbiTooltipsStateService = {
    initializeTooltipState: initializeTooltipState,
    getTooltipState: getTooltipState,
    recordTermView: recordTermView,
    toggleBookmarkTerm: toggleBookmarkTerm,
    clearTooltipState: clearTooltipState,
    getUserPreferences: getUserPreferences,
    updateUserPreferences: updateUserPreferences,
    getDefaultPreferences: getDefaultPreferences,
    generateChecksum: generateChecksum,
    verifyTooltipStateIntegrity: verifyTooltipStateIntegrity,
    verifyCallerAuthorization: verifyCallerAuthorization,
    shieldPhiData: shieldPhiData,
    getAuditTrail: getAuditTrail,
    resetState: resetState,
    getStateStorageKey: getStateStorageKey,
    getPrefsStorageKey: getPrefsStorageKey
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.AltibbiTooltipsStateService = AltibbiTooltipsStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = AltibbiTooltipsStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
