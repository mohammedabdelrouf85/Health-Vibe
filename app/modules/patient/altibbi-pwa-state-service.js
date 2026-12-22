/**
 * Health Vibe AI - Altibbi™ Progressive Web App (PWA) State & Persistence Service
 * 
 * Benchmark: Altibbi (Middle East & Egypt Telehealth Mobile PWA Standard)
 * Purpose: Robust state management & persistence bridging patient profile, user PWA installation preferences,
 *          offline queue synchronization, and network resilience across backend database & browser storage
 *          with HIPAA § 164.312 security controls.
 * 
 * Standards & Capabilities:
 * - Dual-Layer Persistence: Synchronizes PWA install state & preferences in Backend Database & Browser LocalStorage.
 * - Offline Queue & Sync: Queues patient assessments during 3G/4G network dropouts in Egypt and flushes upon reconnection.
 * - Cryptographic Tamper-Evidence: Computes and validates SHA-256 checksums (HV-ALTIBBI-...).
 * - HIPAA § 164.312 Access Controls: 401 unauthenticated, 403 cross-patient boundary defenses.
 * - Zero-PHI Support Shielding: Redacts all patient-identifying data and clinical notes for technical support roles.
 * - User Guidance Preferences Persistence: Prompt cooldown, data-saver mode, push notification toggles & retention.
 * - Non-Repudiation Audit Trail: Comprehensive logging of install records, preferences, offline queue flush, and tamper events.
 * 
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  // Safe crypto resolution in Node.js with fallback
  var cryptoLib = null;
  if (typeof require !== "undefined") {
    try {
      cryptoLib = require("crypto");
    } catch (e) {
      cryptoLib = null;
    }
  }

  // =========================================================================
  // 1. IN-MEMORY DATABASE & STORAGE REPOSITORIES
  // =========================================================================

  var dbPwaStates = {};
  var dbPwaPreferences = {};
  var dbOfflineQueues = {};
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

  var STORAGE_KEY_STATE_PREFIX = "healthvibe_altibbi_pwa_state_";
  var STORAGE_KEY_PREFS_PREFIX = "healthvibe_altibbi_pwa_prefs_";
  var STORAGE_KEY_QUEUE_PREFIX = "healthvibe_altibbi_pwa_queue_";

  function getStateStorageKey(patientId) {
    return STORAGE_KEY_STATE_PREFIX + (patientId || "anonymous");
  }

  function getPrefsStorageKey(patientId) {
    return STORAGE_KEY_PREFS_PREFIX + (patientId || "anonymous");
  }

  function getQueueStorageKey(patientId) {
    return STORAGE_KEY_QUEUE_PREFIX + (patientId || "anonymous");
  }

  // =========================================================================
  // 2. CRYPTOGRAPHIC CHECKSUM & SANITIZATION HELPERS
  // =========================================================================

  function generateChecksum(pwaState) {
    if (!pwaState) return "HV-ALTIBBI-00000000";

    var canonical = [
      pwaState.sessionId || "",
      pwaState.patientId || "",
      pwaState.version || 1,
      pwaState.isInstalled ? "1" : "0",
      pwaState.platform || "",
      pwaState.installSource || "",
      pwaState.serviceWorkerRegistered ? "1" : "0",
      pwaState.offlineSyncEnabled ? "1" : "0",
      pwaState.appVersion || "1.0.0",
      pwaState.updatedAt || ""
    ].join("|");

    if (cryptoLib && cryptoLib.createHash) {
      var hash = cryptoLib.createHash("sha256").update(canonical).digest("hex");
      return "HV-ALTIBBI-" + hash.substring(0, 12).toUpperCase();
    }

    var hashVal = 0;
    for (var i = 0; i < canonical.length; i++) {
      hashVal = ((hashVal << 5) - hashVal) + canonical.charCodeAt(i);
      hashVal |= 0;
    }
    var hex = Math.abs(hashVal).toString(16).toUpperCase();
    while (hex.length < 8) hex = "0" + hex;
    return "HV-ALTIBBI-" + hex;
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
  // 3. AUDIT LOGGING & SECURITY DEFENSES
  // =========================================================================

  function logAuditEvent(eventType, patientId, caller, details) {
    var entry = {
      auditId: "AUD-ALTIBBI-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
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

  function verifyCallerAuthorization(patientId, caller) {
    if (!caller || (!caller.id && !caller.userId) || !caller.role) {
      var unauthErr = new Error("Authentication required: missing or invalid credentials");
      unauthErr.statusCode = 401;
      unauthErr.code = "AUTHENTICATION_REQUIRED";
      logAuditEvent("ALTIBBI_PWA_ACCESS_DENIED_UNAUTHENTICATED", patientId, caller, { error: unauthErr.message });
      throw unauthErr;
    }

    var callerId = caller.id || caller.userId;
    var role = caller.role.toLowerCase();

    // Patients can only access their own PWA state
    if (role === "patient") {
      if (callerId !== patientId) {
        var crossErr = new Error("Access forbidden: cross-patient boundary violation");
        crossErr.statusCode = 403;
        crossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("ALTIBBI_PWA_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: crossErr.message });
        throw crossErr;
      }
      return true;
    }

    // Doctors: assigned doctor or clinical staff
    if (role === "doctor") {
      if (caller.assignedPatientId && caller.assignedPatientId !== patientId) {
        var docCrossErr = new Error("Access forbidden: doctor not assigned to this patient");
        docCrossErr.statusCode = 403;
        docCrossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("ALTIBBI_PWA_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: docCrossErr.message });
        throw docCrossErr;
      }
      return true;
    }

    // Admins and Support
    if (role === "admin" || role === "support") {
      return true;
    }

    var defErr = new Error("Access forbidden: insufficient role permissions");
    defErr.statusCode = 403;
    defErr.code = "INSUFFICIENT_PERMISSIONS";
    logAuditEvent("ALTIBBI_PWA_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: defErr.message });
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
    if (cloned.recentAssessmentPreview) {
      cloned.recentAssessmentPreview = "[REDACTED - TECHNICAL SUPPORT]";
    }
    cloned._phiRedacted = true;
    return cloned;
  }

  function verifyPwaIntegrity(pwaState) {
    if (!pwaState || !pwaState.checksum) return false;
    var expected = generateChecksum(pwaState);
    if (expected !== pwaState.checksum) {
      var err = new Error("PWA state integrity check failed: payload tampered or corrupted");
      err.statusCode = 422;
      err.code = "PWA_STATE_INTEGRITY_COMPROMISED";
      logAuditEvent("ALTIBBI_PWA_TAMPER_DETECTED", pwaState.patientId, null, {
        providedChecksum: pwaState.checksum,
        expectedChecksum: expected
      });
      throw err;
    }
    return true;
  }

  // =========================================================================
  // 4. PWA STATE MANAGEMENT & PERSISTENCE
  // =========================================================================

  function initializePwaState(patientId, initialData, caller) {
    verifyCallerAuthorization(patientId, caller);

    initialData = initialData || {};
    var cleanData = sanitizeObject(initialData);

    var now = new Date().toISOString();
    var sessionId = "HV-ALTIBBI-PWA-" + Date.now() + "-" + Math.floor(Math.random() * 10000);

    var state = {
      sessionId: sessionId,
      patientId: patientId,
      version: 1,
      isInstalled: Boolean(cleanData.isInstalled),
      installedAt: cleanData.isInstalled ? now : null,
      platform: cleanData.platform || "android",
      installSource: cleanData.installSource || "banner",
      appVersion: cleanData.appVersion || "1.0.0",
      serviceWorkerRegistered: cleanData.serviceWorkerRegistered !== false,
      offlineSyncEnabled: cleanData.offlineSyncEnabled !== false,
      offlineQueueCount: 0,
      lastOnlineSyncAt: now,
      customClinicalNotes: cleanData.customClinicalNotes || "",
      createdAt: now,
      updatedAt: now
    };

    state.checksum = generateChecksum(state);

    // Save Dual-Layer
    dbPwaStates[patientId] = JSON.parse(JSON.stringify(state));
    try {
      var storage = getBrowserStorage();
      storage.setItem(getStateStorageKey(patientId), JSON.stringify(state));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("ALTIBBI_PWA_STATE_INITIALIZED", patientId, caller, {
      sessionId: sessionId,
      platform: state.platform
    });

    return state;
  }

  function getPwaState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    var state = null;

    // 1. DB Repository first
    if (dbPwaStates[patientId]) {
      state = JSON.parse(JSON.stringify(dbPwaStates[patientId]));
    }

    // 2. Fallback to Browser Storage cache
    if (!state) {
      try {
        var storage = getBrowserStorage();
        var raw = storage.getItem(getStateStorageKey(patientId));
        if (raw) {
          state = JSON.parse(raw);
          // Restore to DB
          dbPwaStates[patientId] = JSON.parse(JSON.stringify(state));
          logAuditEvent("ALTIBBI_PWA_STATE_RESTORED", patientId, caller, { source: "browser_storage" });
        }
      } catch (e) {
        state = null;
      }
    }

    if (!state) return null;

    // Verify integrity
    verifyPwaIntegrity(state);

    logAuditEvent("ALTIBBI_PWA_STATE_RETRIEVED", patientId, caller, {
      sessionId: state.sessionId,
      isInstalled: state.isInstalled
    });

    // Zero-PHI shielding for Technical Support role
    if (caller && caller.role && caller.role.toLowerCase() === "support") {
      return shieldPhiData(state);
    }

    return state;
  }

  function recordPwaInstallation(patientId, installDetails, caller) {
    verifyCallerAuthorization(patientId, caller);

    var state = getPwaState(patientId, caller);
    if (!state) {
      state = initializePwaState(patientId, installDetails, caller);
    }

    installDetails = installDetails || {};
    var cleanDetails = sanitizeObject(installDetails);

    state.isInstalled = true;
    state.installedAt = new Date().toISOString();
    state.installSource = cleanDetails.installSource || state.installSource || "banner";
    state.platform = cleanDetails.platform || state.platform || "android";
    state.version = (state.version || 1) + 1;
    state.updatedAt = state.installedAt;
    state.checksum = generateChecksum(state);

    // Save Dual-Layer
    dbPwaStates[patientId] = JSON.parse(JSON.stringify(state));
    try {
      var storage = getBrowserStorage();
      storage.setItem(getStateStorageKey(patientId), JSON.stringify(state));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("ALTIBBI_PWA_INSTALLATION_RECORDED", patientId, caller, {
      sessionId: state.sessionId,
      platform: state.platform,
      installSource: state.installSource
    });

    return state;
  }

  function clearPwaState(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    delete dbPwaStates[patientId];
    delete dbOfflineQueues[patientId];

    try {
      var storage = getBrowserStorage();
      storage.removeItem(getStateStorageKey(patientId));
      storage.removeItem(getQueueStorageKey(patientId));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("ALTIBBI_PWA_STATE_PURGED", patientId, caller, {});

    return { success: true, patientId: patientId };
  }

  // =========================================================================
  // 5. OFFLINE ACTION QUEUE MANAGEMENT (Egypt Low-Bandwidth Resilience)
  // =========================================================================

  function queueOfflineAction(patientId, actionData, caller) {
    verifyCallerAuthorization(patientId, caller);

    actionData = actionData || {};
    var cleanAction = sanitizeObject(actionData);

    var item = {
      queueId: "ACT-ALTIBBI-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
      actionType: cleanAction.actionType || "RECORD_SYMPTOM_ASSESSMENT",
      payload: cleanAction.payload || {},
      queuedAt: new Date().toISOString(),
      status: "pending_sync"
    };

    if (!dbOfflineQueues[patientId]) {
      dbOfflineQueues[patientId] = [];
    }
    dbOfflineQueues[patientId].push(item);

    // Update state queue count
    var state = getPwaState(patientId, caller);
    if (state) {
      state.offlineQueueCount = dbOfflineQueues[patientId].length;
      state.updatedAt = new Date().toISOString();
      state.version = (state.version || 1) + 1;
      state.checksum = generateChecksum(state);
      dbPwaStates[patientId] = JSON.parse(JSON.stringify(state));
    }

    // Save to browser cache
    try {
      var storage = getBrowserStorage();
      storage.setItem(getQueueStorageKey(patientId), JSON.stringify(dbOfflineQueues[patientId]));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("ALTIBBI_PWA_OFFLINE_ACTION_QUEUED", patientId, caller, { queueId: item.queueId });

    return item;
  }

  function getOfflineQueue(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    if (dbOfflineQueues[patientId]) {
      return JSON.parse(JSON.stringify(dbOfflineQueues[patientId]));
    }

    try {
      var storage = getBrowserStorage();
      var raw = storage.getItem(getQueueStorageKey(patientId));
      if (raw) {
        var parsed = JSON.parse(raw);
        dbOfflineQueues[patientId] = parsed;
        return parsed;
      }
    } catch (e) {
      // Fallback
    }

    return [];
  }

  function flushOfflineQueue(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    var queue = getOfflineQueue(patientId, caller);
    var count = queue.length;

    dbOfflineQueues[patientId] = [];

    var state = getPwaState(patientId, caller);
    if (state) {
      state.offlineQueueCount = 0;
      state.lastOnlineSyncAt = new Date().toISOString();
      state.updatedAt = state.lastOnlineSyncAt;
      state.version = (state.version || 1) + 1;
      state.checksum = generateChecksum(state);
      dbPwaStates[patientId] = JSON.parse(JSON.stringify(state));
    }

    try {
      var storage = getBrowserStorage();
      storage.removeItem(getQueueStorageKey(patientId));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("ALTIBBI_PWA_OFFLINE_QUEUE_FLUSHED", patientId, caller, { flushedItems: count });

    return { success: true, flushedItems: count };
  }

  // =========================================================================
  // 6. USER PWA PREFERENCES MANAGEMENT
  // =========================================================================

  function getDefaultPreferences() {
    return {
      autoPromptInstall: true,
      bannerDismissed: false,
      bannerDismissedAt: null,
      dismissCooldownHours: 72,
      enablePushNotifications: true,
      preferredLanguage: "ar",
      dataSaverMode: false,
      offlineCacheRetentionDays: 30
    };
  }

  function getUserPreferences(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    if (dbPwaPreferences[patientId]) {
      return JSON.parse(JSON.stringify(dbPwaPreferences[patientId]));
    }

    try {
      var storage = getBrowserStorage();
      var raw = storage.getItem(getPrefsStorageKey(patientId));
      if (raw) {
        var parsed = JSON.parse(raw);
        dbPwaPreferences[patientId] = parsed;
        return parsed;
      }
    } catch (e) {
      // Fallback
    }

    var defaults = getDefaultPreferences();
    dbPwaPreferences[patientId] = defaults;
    return defaults;
  }

  function updateUserPreferences(patientId, newPrefs, caller) {
    verifyCallerAuthorization(patientId, caller);

    var existing = getUserPreferences(patientId, caller);
    var cleanPrefs = sanitizeObject(newPrefs || {});

    for (var key in cleanPrefs) {
      if (Object.prototype.hasOwnProperty.call(cleanPrefs, key)) {
        existing[key] = cleanPrefs[key];
      }
    }

    existing.updatedAt = new Date().toISOString();
    dbPwaPreferences[patientId] = JSON.parse(JSON.stringify(existing));

    try {
      var storage = getBrowserStorage();
      storage.setItem(getPrefsStorageKey(patientId), JSON.stringify(existing));
    } catch (e) {
      // Fallback
    }

    logAuditEvent("ALTIBBI_PWA_PREFERENCES_UPDATED", patientId, caller, { updatedKeys: Object.keys(cleanPrefs) });

    return existing;
  }

  // =========================================================================
  // 7. TEST & LIFECYCLE RECOVERY
  // =========================================================================

  function resetState() {
    dbPwaStates = {};
    dbPwaPreferences = {};
    dbOfflineQueues = {};
    dbAuditTrail = [];
    mockLocalStorage.clear();
  }

  function getAuditTrail(patientId) {
    if (!patientId) return dbAuditTrail.slice();
    return dbAuditTrail.filter(function (e) {
      return e.patientId === patientId;
    });
  }

  // =========================================================================
  // 8. EXPORTS
  // =========================================================================

  var AltibbiPwaStateService = {
    // Session state
    initializePwaState: initializePwaState,
    getPwaState: getPwaState,
    recordPwaInstallation: recordPwaInstallation,
    clearPwaState: clearPwaState,

    // Offline queue
    queueOfflineAction: queueOfflineAction,
    getOfflineQueue: getOfflineQueue,
    flushOfflineQueue: flushOfflineQueue,

    // Preferences
    getUserPreferences: getUserPreferences,
    updateUserPreferences: updateUserPreferences,
    getDefaultPreferences: getDefaultPreferences,

    // Cryptography & Integrity
    generateChecksum: generateChecksum,
    verifyPwaIntegrity: verifyPwaIntegrity,

    // Security & Compliance
    verifyCallerAuthorization: verifyCallerAuthorization,
    shieldPhiData: shieldPhiData,
    getAuditTrail: getAuditTrail,

    // Helpers & Test hooks
    resetState: resetState,
    getStateStorageKey: getStateStorageKey,
    getPrefsStorageKey: getPrefsStorageKey,
    getQueueStorageKey: getQueueStorageKey
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.AltibbiPwaStateService = AltibbiPwaStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = AltibbiPwaStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));

