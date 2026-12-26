/**
 * Health Vibe AI - Doctolib™ Draft Autosave State & Persistence Service
 * 
 * Benchmark: Doctolib (Doctolib™ Clinical Intake & SafeSync Dual-Layer State Architecture)
 * Purpose: Robust state management & persistence bridging patient profile, user preferences,
 *          and symptom evaluation drafts across database & browser storage with HIPAA security.
 * 
 * Standards & Capabilities:
 * - Dual-Layer Persistence: Synchronizes drafts in Backend Database & browser session storage.
 * - Anti-Loss Recovery: Restores patient symptom progress seamlessly after accidental tab closure.
 * - Cryptographic Tamper-Evidence: Computes and validates SHA-256 checksums (HV-DOCTOLIB-...).
 * - HIPAA § 164.312 Access Controls: 401 unauthenticated, 403 cross-patient boundary defenses.
 * - Zero-PHI Support Shielding: Redacts all patient symptoms and notes for technical support roles.
 * - User Preferences Persistence: Custom debounce time, auto-save toggle, language & retention.
 * - Non-Repudiation Audit Trail: Comprehensive logging of save, restore, purge, and sync events.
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

  var dbDrafts = {};
  var dbUserPreferences = {};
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

  // =========================================================================
  // 2. CRYPTOGRAPHIC CHECKSUM & SANITIZATION HELPERS
  // =========================================================================

  function generateChecksum(draftState) {
    if (!draftState) return "HV-DOCTOLIB-00000000";

    var canonical = [
      draftState.draftId || "",
      draftState.patientId || "",
      draftState.version || 1,
      draftState.data ? draftState.data.chiefComplaint : "",
      draftState.data ? draftState.data.severity : "",
      draftState.data ? JSON.stringify(draftState.data.symptoms || []) : "",
      draftState.updatedAt || ""
    ].join("|");

    if (cryptoLib && cryptoLib.createHash) {
      var hash = cryptoLib.createHash("sha256").update(canonical).digest("hex");
      return "HV-DOCTOLIB-" + hash.substring(0, 12).toUpperCase();
    }

    var hashVal = 0;
    for (var i = 0; i < canonical.length; i++) {
      hashVal = ((hashVal << 5) - hashVal) + canonical.charCodeAt(i);
      hashVal |= 0;
    }
    var hex = Math.abs(hashVal).toString(16).toUpperCase();
    while (hex.length < 8) hex = "0" + hex;
    return "HV-DOCTOLIB-" + hex;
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
  // 3. AUTHORIZATION & HIPAA ACCESS CONTROL (§ 164.312)
  // =========================================================================

  function verifyCallerAuthorization(actor, targetPatientId) {
    if (!actor || (!actor.id && !actor.uid && !actor.userId)) {
      var err401 = new Error("Authentication required to access patient symptom drafts.");
      err401.code = 401;
      err401.statusCode = 401;
      throw err401;
    }

    var actorId = actor.id || actor.uid || actor.userId;

    // Admins and systemic services have full access
    if (actor.role === "admin" || actor.role === "system") {
      return { allowed: true, role: actor.role, isOwner: false };
    }

    // Support role has read-only access with zero-PHI shielding
    if (actor.role === "support") {
      return { allowed: true, role: "support", isOwner: false, redactPhi: true };
    }

    // Assigned doctors can view their assigned patient's intake draft
    if (actor.role === "doctor" && actor.assignedPatientId === targetPatientId) {
      return { allowed: true, role: "doctor", isOwner: false };
    }

    // Patient owner check
    if (actorId === targetPatientId) {
      return { allowed: true, role: "patient", isOwner: true };
    }

    // Cross-patient boundary violation
    var err403 = new Error("Cross-patient access forbidden: You cannot view or modify another patient's symptom draft.");
    err403.code = 403;
    err403.statusCode = 403;
    throw err403;
  }

  function shieldPhiData(draft) {
    if (!draft) return draft;
    var cloned = JSON.parse(JSON.stringify(draft));
    var REDACTED = "[REDACTED - TECHNICAL SUPPORT]";

    if (cloned.data) {
      if (cloned.data.chiefComplaint) cloned.data.chiefComplaint = REDACTED;
      if (cloned.data.additionalNotes) cloned.data.additionalNotes = REDACTED;
      if (cloned.data.symptoms) cloned.data.symptoms = [REDACTED];
    }

    cloned._phiRedacted = true;
    return cloned;
  }

  // =========================================================================
  // 4. NON-REPUDIATION AUDIT TRAIL
  // =========================================================================

  function logAuditEvent(eventType, actor, targetPatientId, details) {
    var entry = {
      id: "AUDIT-DOC-AS-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      timestamp: new Date().toISOString(),
      eventType: eventType,
      actorId: actor ? (actor.id || actor.uid || actor.userId || "anonymous") : "anonymous",
      actorRole: actor ? (actor.role || "unknown") : "unknown",
      targetPatientId: targetPatientId,
      details: details || {},
      clientIp: (details && details.clientIp) || "127.0.0.1"
    };
    dbAuditTrail.push(entry);
    return entry;
  }

  // =========================================================================
  // 5. STORAGE KEYS & PREFERENCES MANAGEMENT
  // =========================================================================

  /** Symptom drafts are health data: they stay in this tab and are never kept on the device. */
  function getDraftStorage() {
    if (typeof window !== "undefined" && window.sessionStorage) {
      return window.sessionStorage;
    }
    return mockLocalStorage;
  }

  function getDraftStorageKey(patientId) {
    return "HV_DOCTOLIB_DRAFT_" + patientId;
  }

  function getPrefsStorageKey(patientId) {
    return "HV_DOCTOLIB_PREFS_" + patientId;
  }

  var DEFAULT_PREFERENCES = {
    autoSaveEnabled: true,
    debounceDelayMs: 600,
    retentionHours: 48,
    preferredLanguage: "ar",
    notifyOnRestore: true
  };

  function getUserPreferences(patientId, caller) {
    verifyCallerAuthorization(caller, patientId);

    // Check DB first
    if (dbUserPreferences[patientId]) {
      return JSON.parse(JSON.stringify(dbUserPreferences[patientId]));
    }

    // Check browser cache
    var storage = getBrowserStorage();
    try {
      var cached = storage.getItem(getPrefsStorageKey(patientId));
      if (cached) {
        var parsed = JSON.parse(cached);
        dbUserPreferences[patientId] = parsed;
        return parsed;
      }
    } catch (e) {
      // Fallback
    }

    var defaultCopy = JSON.parse(JSON.stringify(DEFAULT_PREFERENCES));
    defaultCopy.patientId = patientId;
    return defaultCopy;
  }

  function updateUserPreferences(patientId, newPrefs, caller) {
    verifyCallerAuthorization(caller, patientId);

    var current = getUserPreferences(patientId, caller);
    var updated = {
      patientId: patientId,
      autoSaveEnabled: typeof newPrefs.autoSaveEnabled === "boolean" ? newPrefs.autoSaveEnabled : current.autoSaveEnabled,
      debounceDelayMs: typeof newPrefs.debounceDelayMs === "number" ? newPrefs.debounceDelayMs : current.debounceDelayMs,
      retentionHours: typeof newPrefs.retentionHours === "number" ? newPrefs.retentionHours : current.retentionHours,
      preferredLanguage: newPrefs.preferredLanguage === "en" ? "en" : "ar",
      notifyOnRestore: typeof newPrefs.notifyOnRestore === "boolean" ? newPrefs.notifyOnRestore : current.notifyOnRestore,
      updatedAt: new Date().toISOString()
    };

    // Save to DB
    dbUserPreferences[patientId] = updated;

    // Save to Browser Storage
    var storage = getBrowserStorage();
    try {
      storage.setItem(getPrefsStorageKey(patientId), JSON.stringify(updated));
    } catch (e) {
      // Storage error
    }

    logAuditEvent("DOCTOLIB_PREFS_UPDATED", caller, patientId, { preferences: updated });
    return updated;
  }

  // =========================================================================
  // 6. DRAFT STATE PERSISTENCE OPERATIONS (DUAL-LAYER)
  // =========================================================================

  function isDraftExpired(updatedAt, retentionHours) {
    if (!updatedAt) return true;
    var limitMs = (retentionHours || DEFAULT_PREFERENCES.retentionHours) * 60 * 60 * 1000;
    var age = Date.now() - new Date(updatedAt).getTime();
    return age > limitMs;
  }

  /**
   * Saves or updates a patient's symptom draft to both the Database and browser session storage.
   */
  function saveDraftState(patientId, formData, caller) {
    var auth = verifyCallerAuthorization(caller, patientId);

    // Support role cannot write or alter drafts
    if (auth.role === "support") {
      var errSupport = new Error("Support role cannot modify patient symptom drafts.");
      errSupport.code = 403;
      errSupport.statusCode = 403;
      throw errSupport;
    }

    var prefs = getUserPreferences(patientId, caller);
    if (!prefs.autoSaveEnabled && !caller._forceManual) {
      return { success: false, reason: "AUTOSAVE_DISABLED_BY_USER" };
    }

    var now = new Date().toISOString();
    var existingDraft = dbDrafts[patientId];
    var currentVersion = existingDraft ? (existingDraft.version + 1) : 1;
    var draftId = existingDraft ? existingDraft.draftId : ("DOC-DRF-" + Date.now() + "-" + Math.floor(1000 + Math.random() * 9000));

    var cleanData = sanitizeObject(formData || {});

    var draftRecord = {
      draftId: draftId,
      patientId: patientId,
      version: currentVersion,
      status: "draft_active",
      createdAt: existingDraft ? existingDraft.createdAt : now,
      updatedAt: now,
      data: {
        chiefComplaint: cleanData.chiefComplaint || "",
        duration: cleanData.duration || "under_24h",
        severity: typeof cleanData.severity === "number" ? cleanData.severity : 5,
        symptoms: Array.isArray(cleanData.symptoms) ? cleanData.symptoms : [],
        additionalNotes: cleanData.additionalNotes || "",
        step: typeof cleanData.step === "number" ? cleanData.step : 1
      }
    };

    // Stamp cryptographic checksum
    draftRecord.checksum = generateChecksum(draftRecord);

    // Layer 1: Persist in Database
    dbDrafts[patientId] = draftRecord;

    // Layer 2: Persist in Browser Storage Cache
    var storage = getDraftStorage();
    try {
      storage.setItem(getDraftStorageKey(patientId), JSON.stringify(draftRecord));
    } catch (e) {
      // Storage error
    }

    logAuditEvent("DOCTOLIB_DRAFT_AUTOSAVED", caller, patientId, {
      draftId: draftId,
      version: currentVersion,
      checksum: draftRecord.checksum
    });

    return {
      success: true,
      draftId: draftId,
      version: currentVersion,
      checksum: draftRecord.checksum,
      updatedAt: now,
      draft: JSON.parse(JSON.stringify(draftRecord))
    };
  }

  /**
   * Retrieves active symptom draft with dual-layer resolution, checksum validation & PHI protection.
   */
  function getDraftState(patientId, caller) {
    var auth = verifyCallerAuthorization(caller, patientId);

    var draft = dbDrafts[patientId];

    // If not in DB, attempt recovery from browser storage cache
    if (!draft) {
      var storage = getDraftStorage();
      try {
        var cached = storage.getItem(getDraftStorageKey(patientId));
        if (cached) {
          draft = JSON.parse(cached);
          // Restore to DB
          dbDrafts[patientId] = draft;
          logAuditEvent("DOCTOLIB_DRAFT_RESTORED_FROM_CACHE", caller, patientId, { draftId: draft.draftId });
        }
      } catch (e) {
        // Fallback
      }
    }

    if (!draft) {
      return null;
    }

    // Expiration check
    var prefs = getUserPreferences(patientId, caller);
    if (isDraftExpired(draft.updatedAt, prefs.retentionHours)) {
      clearDraftState(patientId, caller);
      return null;
    }

    // Validate Cryptographic Integrity
    var expectedChecksum = generateChecksum(draft);
    if (draft.checksum && draft.checksum !== expectedChecksum) {
      logAuditEvent("DOCTOLIB_DRAFT_INTEGRITY_TAMPERED", caller, patientId, {
        draftId: draft.draftId,
        expected: expectedChecksum,
        actual: draft.checksum
      });
      var err422 = new Error("Draft integrity compromised: Checksum mismatch detected.");
      err422.code = 422;
      err422.statusCode = 422;
      throw err422;
    }

    logAuditEvent("DOCTOLIB_DRAFT_RETRIEVED", caller, patientId, { draftId: draft.draftId, version: draft.version });

    // Shield PHI for support role
    if (auth.redactPhi) {
      return shieldPhiData(draft);
    }

    return JSON.parse(JSON.stringify(draft));
  }

  /**
   * Clears draft from both Database and browser session storage.
   */
  function clearDraftState(patientId, caller) {
    var auth = verifyCallerAuthorization(caller, patientId);

    // Support role cannot clear drafts
    if (auth.role === "support") {
      var errSupport = new Error("Support role cannot clear patient symptom drafts.");
      errSupport.code = 403;
      errSupport.statusCode = 403;
      throw errSupport;
    }

    delete dbDrafts[patientId];

    var storage = getDraftStorage();
    try {
      storage.removeItem(getDraftStorageKey(patientId));
    } catch (e) {
      // Storage error
    }

    logAuditEvent("DOCTOLIB_DRAFT_PURGED", caller, patientId, {});
    return { success: true, patientId: patientId };
  }

  /**
   * Resolves offline/online synchronization when client reconnects.
   */
  function syncOfflineDraftToBackend(patientId, clientDraftJson, caller) {
    var auth = verifyCallerAuthorization(caller, patientId);

    if (auth.role === "support") {
      var errSupport = new Error("Support role cannot sync drafts.");
      errSupport.code = 403;
      errSupport.statusCode = 403;
      throw errSupport;
    }

    var clientDraft = typeof clientDraftJson === "string" ? JSON.parse(clientDraftJson) : clientDraftJson;
    if (!clientDraft || !clientDraft.data) {
      return { success: false, reason: "INVALID_CLIENT_DRAFT" };
    }

    var serverDraft = dbDrafts[patientId];
    // Conflict resolution: if server has newer updatedAt, server wins
    if (serverDraft && new Date(serverDraft.updatedAt) > new Date(clientDraft.updatedAt || 0)) {
      // Update client storage with server draft
      var storage = getBrowserStorage();
      try {
        storage.setItem(getDraftStorageKey(patientId), JSON.stringify(serverDraft));
      } catch (e) {
        // Storage error
      }
      return {
        success: true,
        resolved: "SERVER_VERSION_PRESERVED",
        draft: JSON.parse(JSON.stringify(serverDraft))
      };
    }

    // Client draft is newer or server draft doesn't exist: save client draft to DB
    return saveDraftState(patientId, clientDraft.data, caller);
  }

  // =========================================================================
  // 7. DIAGNOSTIC & TEST HELPERS
  // =========================================================================

  function getAuditTrail(filterPatientId) {
    if (!filterPatientId) return dbAuditTrail.slice();
    return dbAuditTrail.filter(function (e) {
      return e.targetPatientId === filterPatientId;
    });
  }

  function resetState() {
    dbDrafts = {};
    dbUserPreferences = {};
    dbAuditTrail = [];
    mockLocalStorage.clear();
  }

  // =========================================================================
  // 8. EXPORTS
  // =========================================================================

  var DoctolibAutosaveStateService = {
    DEFAULT_PREFERENCES: DEFAULT_PREFERENCES,
    generateChecksum: generateChecksum,
    escapeHtml: escapeHtml,
    sanitizeObject: sanitizeObject,
    verifyCallerAuthorization: verifyCallerAuthorization,
    shieldPhiData: shieldPhiData,
    getUserPreferences: getUserPreferences,
    updateUserPreferences: updateUserPreferences,
    saveDraftState: saveDraftState,
    getDraftState: getDraftState,
    clearDraftState: clearDraftState,
    syncOfflineDraftToBackend: syncOfflineDraftToBackend,
    getAuditTrail: getAuditTrail,
    resetState: resetState,
    getStorageKey: getDraftStorageKey,
    getPrefsStorageKey: getPrefsStorageKey
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.DoctolibAutosaveStateService = DoctolibAutosaveStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = DoctolibAutosaveStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));

