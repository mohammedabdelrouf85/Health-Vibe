/**
 * Health Vibe AI - Practo™ In-App Notification Center State & Persistence Service
 *
 * Benchmark: Practo (Unified Patient Inbox & HIPAA-aligned Persistence)
 * Purpose: Dual-layer persistence for patient notifications, read/unread state,
 *          and notification preferences across backend DB & browser localStorage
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

  var dbNotifStates = {};
  var dbNotifPreferences = {};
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

  var STORAGE_KEY_STATE_PREFIX = "healthvibe_practo_notif_state_";
  var STORAGE_KEY_PREFS_PREFIX = "healthvibe_practo_notif_prefs_";

  function getStateStorageKey(patientId) {
    return STORAGE_KEY_STATE_PREFIX + (patientId || "anonymous");
  }

  function getPrefsStorageKey(patientId) {
    return STORAGE_KEY_PREFS_PREFIX + (patientId || "anonymous");
  }

  function generateChecksum(notifState) {
    if (!notifState) return "HV-PRACTO-NTF-00000000";

    var items = Array.isArray(notifState.notifications) ? notifState.notifications : [];
    var sigItems = items.map(function (n) {
      return (n.id || "") + ":" + (n.unread ? "1" : "0");
    }).join(",");

    var canonical = [
      notifState.sessionId || "",
      notifState.patientId || "",
      notifState.version || 1,
      notifState.unreadCount || 0,
      sigItems,
      notifState.updatedAt || ""
    ].join("|");

    if (cryptoLib && cryptoLib.createHash) {
      var hash = cryptoLib.createHash("sha256").update(canonical).digest("hex");
      return "HV-PRACTO-NTF-" + hash.substring(0, 12).toUpperCase();
    }

    var hashVal = 0;
    for (var i = 0; i < canonical.length; i++) {
      hashVal = ((hashVal << 5) - hashVal) + canonical.charCodeAt(i);
      hashVal |= 0;
    }
    var hex = Math.abs(hashVal).toString(16).toUpperCase();
    while (hex.length < 8) hex = "0" + hex;
    return "HV-PRACTO-NTF-" + hex;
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

  function computeUnread(items) {
    if (!Array.isArray(items)) return 0;
    var count = 0;
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].unread) count++;
    }
    return count;
  }

  function logAuditEvent(eventType, patientId, caller, details) {
    var entry = {
      auditId: "AUD-PRACTO-NTF-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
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
      logAuditEvent("PRACTO_NTF_ACCESS_DENIED_UNAUTHENTICATED", patientId, caller, { error: unauthErr.message });
      throw unauthErr;
    }

    var callerId = caller.id || caller.userId;
    var role = caller.role.toLowerCase();

    if (role === "patient") {
      if (callerId !== patientId) {
        var crossErr = new Error("Access forbidden: cross-patient boundary violation");
        crossErr.statusCode = 403;
        crossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("PRACTO_NTF_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: crossErr.message });
        throw crossErr;
      }
      return true;
    }

    if (role === "doctor") {
      if (caller.assignedPatientId && caller.assignedPatientId !== patientId) {
        var docCrossErr = new Error("Access forbidden: doctor not assigned to this patient");
        docCrossErr.statusCode = 403;
        docCrossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("PRACTO_NTF_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: docCrossErr.message });
        throw docCrossErr;
      }
      return true;
    }

    if (role === "support") {
      if (requireWrite) {
        var readOnlyErr = new Error("Access forbidden: technical support role is read-only");
        readOnlyErr.statusCode = 403;
        readOnlyErr.code = "FORBIDDEN_READ_ONLY_ROLE";
        logAuditEvent("PRACTO_NTF_WRITE_DENIED_SUPPORT", patientId, caller, { error: readOnlyErr.message });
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
    logAuditEvent("PRACTO_NTF_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: defErr.message });
    throw defErr;
  }

  function shieldPhiData(stateObj) {
    if (!stateObj) return null;
    var cloned = JSON.parse(JSON.stringify(stateObj));
    cloned.patientId = "[REDACTED - TECHNICAL SUPPORT]";
    cloned.notifications = (cloned.notifications || []).map(function (n) {
      return {
        id: n.id,
        category: n.category,
        unread: Boolean(n.unread),
        titleAr: "[REDACTED - TECHNICAL SUPPORT]",
        bodyAr: "[REDACTED - TECHNICAL SUPPORT]"
      };
    });
    cloned._phiRedacted = true;
    return cloned;
  }

  function verifyNotificationIntegrity(notifState) {
    if (!notifState || !notifState.checksum) return false;
    var expected = generateChecksum(notifState);
    if (expected !== notifState.checksum) {
      var err = new Error("Notification state integrity check failed: payload tampered or corrupted");
      err.statusCode = 422;
      err.code = "NOTIF_STATE_INTEGRITY_COMPROMISED";
      logAuditEvent("PRACTO_NTF_TAMPER_DETECTED", notifState.patientId, null, {
        providedChecksum: notifState.checksum,
        expectedChecksum: expected
      });
      throw err;
    }
    return true;
  }

  function persistState(patientId, state) {
    dbNotifStates[patientId] = JSON.parse(JSON.stringify(state));
    try {
      getBrowserStorage().setItem(getStateStorageKey(patientId), JSON.stringify(state));
    } catch (e) {
      // Storage fallback
    }
  }

  function initializeNotificationState(patientId, initialData, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var clean = sanitizeObject(initialData || {});
    var now = new Date().toISOString();
    var items = Array.isArray(clean.notifications) ? clean.notifications : [];

    var state = {
      sessionId: "HV-PRACTO-NTF-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
      patientId: patientId,
      version: 1,
      notifications: items,
      unreadCount: computeUnread(items),
      createdAt: now,
      updatedAt: now
    };
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("PRACTO_NTF_STATE_INITIALIZED", patientId, caller, {
      sessionId: state.sessionId,
      count: items.length,
      unreadCount: state.unreadCount
    });

    return JSON.parse(JSON.stringify(state));
  }

  function getNotificationState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    var state = null;
    if (dbNotifStates[patientId]) {
      state = JSON.parse(JSON.stringify(dbNotifStates[patientId]));
    } else {
      try {
        var raw = getBrowserStorage().getItem(getStateStorageKey(patientId));
        if (raw) {
          state = JSON.parse(raw);
          verifyNotificationIntegrity(state);
          dbNotifStates[patientId] = JSON.parse(JSON.stringify(state));
          logAuditEvent("PRACTO_NTF_STATE_RESTORED", patientId, caller, { source: "browser_storage" });
        }
      } catch (e) {
        if (e && e.code === "NOTIF_STATE_INTEGRITY_COMPROMISED") throw e;
        state = null;
      }
    }

    if (!state) return null;
    verifyNotificationIntegrity(state);

    logAuditEvent("PRACTO_NTF_STATE_RETRIEVED", patientId, caller, {
      sessionId: state.sessionId,
      unreadCount: state.unreadCount
    });

    if (caller && caller.role && caller.role.toLowerCase() === "support") {
      return shieldPhiData(state);
    }

    return state;
  }

  function pushNotification(patientId, item, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var state = getNotificationState(patientId, caller);
    if (!state) {
      state = initializeNotificationState(patientId, {}, caller);
    }

    var clean = sanitizeObject(item || {});
    var entry = {
      id: clean.id || ("NOTIF-" + Date.now() + "-" + Math.floor(Math.random() * 1000)),
      category: clean.category || "doctor_review",
      titleAr: clean.titleAr || "",
      titleEn: clean.titleEn || "",
      bodyAr: clean.bodyAr || "",
      bodyEn: clean.bodyEn || "",
      unread: clean.unread !== false,
      createdAt: new Date().toISOString()
    };

    state.notifications.unshift(entry);
    state.unreadCount = computeUnread(state.notifications);
    state.version = (state.version || 1) + 1;
    state.updatedAt = new Date().toISOString();
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("PRACTO_NTF_PUSHED", patientId, caller, {
      notifId: entry.id,
      category: entry.category,
      unreadCount: state.unreadCount
    });

    return JSON.parse(JSON.stringify(state));
  }

  function markNotificationRead(patientId, notifId, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var state = getNotificationState(patientId, caller);
    if (!state) return null;

    var changed = false;
    for (var i = 0; i < state.notifications.length; i++) {
      if (state.notifications[i].id === notifId && state.notifications[i].unread) {
        state.notifications[i].unread = false;
        changed = true;
        break;
      }
    }

    if (changed) {
      state.unreadCount = computeUnread(state.notifications);
      state.version = (state.version || 1) + 1;
      state.updatedAt = new Date().toISOString();
      state.checksum = generateChecksum(state);
      persistState(patientId, state);
      logAuditEvent("PRACTO_NTF_MARKED_READ", patientId, caller, { notifId: notifId, unreadCount: state.unreadCount });
    }

    return JSON.parse(JSON.stringify(state));
  }

  function markAllNotificationsRead(patientId, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    var state = getNotificationState(patientId, caller);
    if (!state) return null;

    for (var i = 0; i < state.notifications.length; i++) {
      state.notifications[i].unread = false;
    }
    state.unreadCount = 0;
    state.version = (state.version || 1) + 1;
    state.updatedAt = new Date().toISOString();
    state.checksum = generateChecksum(state);

    persistState(patientId, state);
    logAuditEvent("PRACTO_NTF_MARKED_ALL_READ", patientId, caller, {});
    return JSON.parse(JSON.stringify(state));
  }

  function clearNotificationState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller, { requireWrite: true });

    delete dbNotifStates[patientId];
    delete dbNotifPreferences[patientId];
    try {
      var storage = getBrowserStorage();
      storage.removeItem(getStateStorageKey(patientId));
      storage.removeItem(getPrefsStorageKey(patientId));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("PRACTO_NTF_STATE_PURGED", patientId, caller, {});
    return { success: true, patientId: patientId };
  }

  function getDefaultPreferences() {
    return {
      doctorReviewAlerts: true,
      followupReminders: true,
      newReportAlerts: true,
      soundEnabled: false
    };
  }

  function getUserPreferences(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    if (dbNotifPreferences[patientId]) {
      return JSON.parse(JSON.stringify(dbNotifPreferences[patientId]));
    }

    try {
      var raw = getBrowserStorage().getItem(getPrefsStorageKey(patientId));
      if (raw) {
        var parsed = sanitizeObject(JSON.parse(raw));
        dbNotifPreferences[patientId] = JSON.parse(JSON.stringify(parsed));
        return parsed;
      }
    } catch (e) {
      // Fallback
    }

    var defaults = getDefaultPreferences();
    dbNotifPreferences[patientId] = JSON.parse(JSON.stringify(defaults));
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

    dbNotifPreferences[patientId] = JSON.parse(JSON.stringify(existing));
    try {
      getBrowserStorage().setItem(getPrefsStorageKey(patientId), JSON.stringify(existing));
    } catch (e) {
      // Fallback
    }

    logAuditEvent("PRACTO_NTF_PREFERENCES_UPDATED", patientId, caller, {
      updatedKeys: Object.keys(clean)
    });

    return JSON.parse(JSON.stringify(existing));
  }

  function resetState() {
    dbNotifStates = {};
    dbNotifPreferences = {};
    dbAuditTrail = [];
    mockLocalStorage.clear();
  }

  function getAuditTrail(patientId) {
    if (!patientId) return dbAuditTrail.slice();
    return dbAuditTrail.filter(function (entry) {
      return entry.patientId === patientId;
    });
  }

  var PractoNotificationStateService = {
    initializeNotificationState: initializeNotificationState,
    getNotificationState: getNotificationState,
    pushNotification: pushNotification,
    markNotificationRead: markNotificationRead,
    markAllNotificationsRead: markAllNotificationsRead,
    clearNotificationState: clearNotificationState,
    getUserPreferences: getUserPreferences,
    updateUserPreferences: updateUserPreferences,
    getDefaultPreferences: getDefaultPreferences,
    generateChecksum: generateChecksum,
    verifyNotificationIntegrity: verifyNotificationIntegrity,
    verifyCallerAuthorization: verifyCallerAuthorization,
    shieldPhiData: shieldPhiData,
    getAuditTrail: getAuditTrail,
    resetState: resetState,
    getStateStorageKey: getStateStorageKey,
    getPrefsStorageKey: getPrefsStorageKey
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.PractoNotificationStateService = PractoNotificationStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = PractoNotificationStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
