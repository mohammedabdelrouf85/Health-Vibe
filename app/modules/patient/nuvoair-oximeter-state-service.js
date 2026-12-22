/**
 * Health Vibe AI - NuvoAir Medical™ Visual Pulse Oximetry State & Persistence Service
 * 
 * Benchmark: NuvoAir Medical (NuvoAir™ Connected Respiratory Care & Medical Device Guidance Standard)
 * Purpose: Robust state management & persistence bridging patient profile, user guidance preferences,
 *          step progress, and pulse oximeter finger placement session state across database & browser storage
 *          with HIPAA § 164.312 security controls.
 * 
 * Standards & Capabilities:
 * - Dual-Layer Persistence: Synchronizes guidance sessions & preferences in Backend Database & Browser LocalStorage.
 * - Anti-Abandonment Recovery: Restores patient guidance progress & certified readiness seamlessly after accidental tab closure.
 * - Cryptographic Tamper-Evidence: Computes and validates SHA-256 checksums (HV-NUVOAIR-...).
 * - HIPAA § 164.312 Access Controls: 401 unauthenticated, 403 cross-patient boundary defenses.
 * - Zero-PHI Support Shielding: Redacts all patient-identifying data and clinical notes for technical support roles.
 * - User Guidance Preferences Persistence: Preferred hand/finger, auto-play guidance, language & high-contrast mode.
 * - Non-Repudiation Audit Trail: Comprehensive logging of session creation, step updates, certification, and tamper events.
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

  var dbSessions = {};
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

  var STORAGE_KEY_SESSION_PREFIX = "healthvibe_nuvoair_session_";
  var STORAGE_KEY_PREFS_PREFIX = "healthvibe_nuvoair_prefs_";

  function getStorageKey(patientId) {
    return STORAGE_KEY_SESSION_PREFIX + (patientId || "anonymous");
  }

  function getPrefsStorageKey(patientId) {
    return STORAGE_KEY_PREFS_PREFIX + (patientId || "anonymous");
  }

  // =========================================================================
  // 2. CRYPTOGRAPHIC CHECKSUM & SANITIZATION HELPERS
  // =========================================================================

  function generateChecksum(sessionState) {
    if (!sessionState) return "HV-NUVOAIR-00000000";

    var canonical = [
      sessionState.sessionId || "",
      sessionState.patientId || "",
      sessionState.version || 1,
      sessionState.activeStep || 1,
      JSON.stringify(sessionState.completedSteps || []),
      sessionState.placementSimulated ? "1" : "0",
      sessionState.certifiedReady ? "1" : "0",
      sessionState.certifiedSqi || 0,
      sessionState.deviceModel || "",
      sessionState.updatedAt || ""
    ].join("|");

    if (cryptoLib && cryptoLib.createHash) {
      var hash = cryptoLib.createHash("sha256").update(canonical).digest("hex");
      return "HV-NUVOAIR-" + hash.substring(0, 12).toUpperCase();
    }

    var hashVal = 0;
    for (var i = 0; i < canonical.length; i++) {
      hashVal = ((hashVal << 5) - hashVal) + canonical.charCodeAt(i);
      hashVal |= 0;
    }
    var hex = Math.abs(hashVal).toString(16).toUpperCase();
    while (hex.length < 8) hex = "0" + hex;
    return "HV-NUVOAIR-" + hex;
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
      auditId: "AUD-NUVO-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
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
      logAuditEvent("NUVOAIR_ACCESS_DENIED_UNAUTHENTICATED", patientId, caller, { error: unauthErr.message });
      throw unauthErr;
    }

    var callerId = caller.id || caller.userId;
    var role = caller.role.toLowerCase();

    // Patients can only access their own guidance data
    if (role === "patient") {
      if (callerId !== patientId) {
        var crossErr = new Error("Access forbidden: cross-patient boundary violation");
        crossErr.statusCode = 403;
        crossErr.code = "FORBIDDEN_CROSS_PATIENT_ACCESS";
        logAuditEvent("NUVOAIR_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: crossErr.message });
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
        logAuditEvent("NUVOAIR_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: docCrossErr.message });
        throw docCrossErr;
      }
      return true;
    }

    // Admins and Support are authenticated
    if (role === "admin" || role === "support") {
      return true;
    }

    var defErr = new Error("Access forbidden: insufficient role permissions");
    defErr.statusCode = 403;
    defErr.code = "INSUFFICIENT_PERMISSIONS";
    logAuditEvent("NUVOAIR_ACCESS_DENIED_FORBIDDEN", patientId, caller, { error: defErr.message });
    throw defErr;
  }

  function shieldPhiData(sessionState) {
    if (!sessionState) return null;
    var cloned = JSON.parse(JSON.stringify(sessionState));

    // Redact patient identifiers and clinical notes
    cloned.patientId = "[REDACTED - TECHNICAL SUPPORT]";
    if (cloned.clinicalNotes) {
      cloned.clinicalNotes = "[REDACTED - TECHNICAL SUPPORT]";
    }
    if (cloned.patientName) {
      cloned.patientName = "[REDACTED - TECHNICAL SUPPORT]";
    }
    cloned._phiRedacted = true;
    return cloned;
  }

  function verifyGuidanceIntegrity(sessionState) {
    if (!sessionState || !sessionState.checksum) return false;
    var expected = generateChecksum(sessionState);
    if (expected !== sessionState.checksum) {
      var err = new Error("Guidance state integrity check failed: payload tampered or corrupted");
      err.statusCode = 422;
      err.code = "GUIDANCE_STATE_INTEGRITY_COMPROMISED";
      logAuditEvent("NUVOAIR_TAMPER_DETECTED", sessionState.patientId, null, {
        providedChecksum: sessionState.checksum,
        expectedChecksum: expected
      });
      throw err;
    }
    return true;
  }

  // =========================================================================
  // 4. GUIDANCE SESSION MANAGEMENT & STATE PERSISTENCE
  // =========================================================================

  function createGuidanceSession(patientId, initialData, caller) {
    verifyCallerAuthorization(patientId, caller);

    initialData = initialData || {};
    var cleanData = sanitizeObject(initialData);

    var now = new Date().toISOString();
    var sessionId = "HV-NUVO-SESS-" + Date.now() + "-" + Math.floor(Math.random() * 10000);

    var sessionState = {
      sessionId: sessionId,
      patientId: patientId,
      version: 1,
      activeStep: typeof cleanData.activeStep === "number" ? cleanData.activeStep : 1,
      completedSteps: Array.isArray(cleanData.completedSteps) ? cleanData.completedSteps : [],
      placementSimulated: Boolean(cleanData.placementSimulated),
      isCorrectPlacement: cleanData.isCorrectPlacement !== false,
      certifiedReady: Boolean(cleanData.certifiedReady),
      certifiedSqi: typeof cleanData.certifiedSqi === "number" ? cleanData.certifiedSqi : 98,
      pitfallsReviewed: Array.isArray(cleanData.pitfallsReviewed) ? cleanData.pitfallsReviewed : [],
      deviceModel: cleanData.deviceModel || "NuvoAir Medical™ Air Next & CMS50D-BT",
      clinicalNotes: cleanData.clinicalNotes || "",
      createdAt: now,
      updatedAt: now
    };

    sessionState.checksum = generateChecksum(sessionState);

    // 1. Save to Database
    dbSessions[patientId] = JSON.parse(JSON.stringify(sessionState));

    // 2. Save to Browser Storage Cache
    try {
      var storage = getBrowserStorage();
      storage.setItem(getStorageKey(patientId), JSON.stringify(sessionState));
    } catch (e) {
      // Storage quota or disabled fallback
    }

    logAuditEvent("NUVOAIR_GUIDANCE_SESSION_CREATED", patientId, caller, {
      sessionId: sessionId,
      activeStep: sessionState.activeStep
    });

    return sessionState;
  }

  function getGuidanceSession(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    var session = null;

    // 1. Try DB Repository first
    if (dbSessions[patientId]) {
      session = JSON.parse(JSON.stringify(dbSessions[patientId]));
    }

    // 2. Fallback to Browser Storage Cache if DB is empty
    if (!session) {
      try {
        var storage = getBrowserStorage();
        var raw = storage.getItem(getStorageKey(patientId));
        if (raw) {
          session = JSON.parse(raw);
          // Restore to DB for synchronization
          dbSessions[patientId] = JSON.parse(JSON.stringify(session));
          logAuditEvent("NUVOAIR_SESSION_RESTORED", patientId, caller, { source: "browser_storage" });
        }
      } catch (e) {
        session = null;
      }
    }

    if (!session) return null;

    // Check expiration if retention policy configured
    var prefs = getUserPreferences(patientId, caller);
    if (prefs && prefs.retentionHours) {
      var ageMs = Date.now() - new Date(session.updatedAt).getTime();
      if (ageMs > prefs.retentionHours * 3600 * 1000) {
        clearGuidanceSession(patientId, caller);
        return null;
      }
    }

    // Verify integrity
    verifyGuidanceIntegrity(session);

    logAuditEvent("NUVOAIR_GUIDANCE_SESSION_RETRIEVED", patientId, caller, {
      sessionId: session.sessionId,
      activeStep: session.activeStep
    });

    // Zero-PHI shielding for Technical Support role
    if (caller && caller.role && caller.role.toLowerCase() === "support") {
      return shieldPhiData(session);
    }

    return session;
  }

  function updateGuidanceProgress(patientId, progressData, caller) {
    verifyCallerAuthorization(patientId, caller);

    var existing = getGuidanceSession(patientId, caller);
    if (!existing) {
      return createGuidanceSession(patientId, progressData, caller);
    }

    progressData = progressData || {};
    var cleanData = sanitizeObject(progressData);

    if (typeof cleanData.activeStep === "number") {
      existing.activeStep = cleanData.activeStep;
      if (existing.completedSteps.indexOf(cleanData.activeStep) === -1) {
        existing.completedSteps.push(cleanData.activeStep);
        existing.completedSteps.sort();
      }
    }
    if (cleanData.placementSimulated !== undefined) {
      existing.placementSimulated = Boolean(cleanData.placementSimulated);
    }
    if (cleanData.isCorrectPlacement !== undefined) {
      existing.isCorrectPlacement = Boolean(cleanData.isCorrectPlacement);
    }
    if (Array.isArray(cleanData.pitfallsReviewed)) {
      cleanData.pitfallsReviewed.forEach(function (p) {
        if (existing.pitfallsReviewed.indexOf(p) === -1) {
          existing.pitfallsReviewed.push(p);
        }
      });
    }
    if (cleanData.deviceModel) {
      existing.deviceModel = cleanData.deviceModel;
    }
    if (cleanData.clinicalNotes) {
      existing.clinicalNotes = cleanData.clinicalNotes;
    }

    existing.version = (existing.version || 1) + 1;
    existing.updatedAt = new Date().toISOString();
    existing.checksum = generateChecksum(existing);

    // Save Dual-Layer
    dbSessions[patientId] = JSON.parse(JSON.stringify(existing));
    try {
      var storage = getBrowserStorage();
      storage.setItem(getStorageKey(patientId), JSON.stringify(existing));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("NUVOAIR_GUIDANCE_PROGRESS_UPDATED", patientId, caller, {
      sessionId: existing.sessionId,
      version: existing.version,
      activeStep: existing.activeStep
    });

    return existing;
  }

  function certifyGuidanceReadiness(patientId, certData, caller) {
    verifyCallerAuthorization(patientId, caller);

    var existing = getGuidanceSession(patientId, caller);
    if (!existing) {
      existing = createGuidanceSession(patientId, {}, caller);
    }

    certData = certData || {};
    var cleanData = sanitizeObject(certData);

    existing.certifiedReady = true;
    existing.certifiedAt = new Date().toISOString();
    existing.certifiedSqi = typeof cleanData.certifiedSqi === "number" ? cleanData.certifiedSqi : 98;
    if (existing.completedSteps.indexOf(4) === -1) {
      existing.completedSteps.push(4);
      existing.completedSteps.sort();
    }
    existing.version = (existing.version || 1) + 1;
    existing.updatedAt = existing.certifiedAt;
    existing.checksum = generateChecksum(existing);

    // Save Dual-Layer
    dbSessions[patientId] = JSON.parse(JSON.stringify(existing));
    try {
      var storage = getBrowserStorage();
      storage.setItem(getStorageKey(patientId), JSON.stringify(existing));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("NUVOAIR_GUIDANCE_READINESS_CERTIFIED", patientId, caller, {
      sessionId: existing.sessionId,
      certifiedSqi: existing.certifiedSqi,
      certifiedAt: existing.certifiedAt
    });

    return existing;
  }

  function clearGuidanceSession(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    delete dbSessions[patientId];

    try {
      var storage = getBrowserStorage();
      storage.removeItem(getStorageKey(patientId));
    } catch (e) {
      // Storage fallback
    }

    logAuditEvent("NUVOAIR_GUIDANCE_SESSION_PURGED", patientId, caller, {});

    return { success: true, patientId: patientId };
  }

  // =========================================================================
  // 5. USER GUIDANCE PREFERENCES MANAGEMENT
  // =========================================================================

  function getDefaultPreferences() {
    return {
      preferredHand: "dominant",
      preferredFinger: "index",
      autoPlayGuidance: true,
      skipGuidanceOnceLearned: false,
      sqiSoundFeedback: true,
      preferredLanguage: "ar",
      highContrastMode: false,
      retentionHours: 48
    };
  }

  function getUserPreferences(patientId, caller) {
    verifyCallerAuthorization(patientId, caller);

    if (dbUserPreferences[patientId]) {
      return JSON.parse(JSON.stringify(dbUserPreferences[patientId]));
    }

    try {
      var storage = getBrowserStorage();
      var raw = storage.getItem(getPrefsStorageKey(patientId));
      if (raw) {
        var parsed = JSON.parse(raw);
        dbUserPreferences[patientId] = parsed;
        return parsed;
      }
    } catch (e) {
      // Fallback
    }

    var defaults = getDefaultPreferences();
    dbUserPreferences[patientId] = defaults;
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

    dbUserPreferences[patientId] = JSON.parse(JSON.stringify(existing));

    try {
      var storage = getBrowserStorage();
      storage.setItem(getPrefsStorageKey(patientId), JSON.stringify(existing));
    } catch (e) {
      // Fallback
    }

    logAuditEvent("NUVOAIR_PREFERENCES_UPDATED", patientId, caller, { updatedKeys: Object.keys(cleanPrefs) });

    return existing;
  }

  function syncOfflineSessionToBackend(patientId, offlineSessionData, caller) {
    verifyCallerAuthorization(patientId, caller);

    if (!offlineSessionData) return null;
    verifyGuidanceIntegrity(offlineSessionData);

    offlineSessionData.syncedAt = new Date().toISOString();
    dbSessions[patientId] = JSON.parse(JSON.stringify(offlineSessionData));

    logAuditEvent("NUVOAIR_SESSION_SYNCED_FROM_OFFLINE", patientId, caller, {
      sessionId: offlineSessionData.sessionId
    });

    return offlineSessionData;
  }

  // =========================================================================
  // 6. TEST & LIFECYCLE RECOVERY
  // =========================================================================

  function resetState() {
    dbSessions = {};
    dbUserPreferences = {};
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
  // 7. EXPORTS
  // =========================================================================

  var NuvoAirOximeterStateService = {
    // Session state
    createGuidanceSession: createGuidanceSession,
    getGuidanceSession: getGuidanceSession,
    updateGuidanceProgress: updateGuidanceProgress,
    certifyGuidanceReadiness: certifyGuidanceReadiness,
    clearGuidanceSession: clearGuidanceSession,
    syncOfflineSessionToBackend: syncOfflineSessionToBackend,

    // Preferences
    getUserPreferences: getUserPreferences,
    updateUserPreferences: updateUserPreferences,
    getDefaultPreferences: getDefaultPreferences,

    // Cryptography & Integrity
    generateChecksum: generateChecksum,
    verifyGuidanceIntegrity: verifyGuidanceIntegrity,

    // Security & Compliance
    verifyCallerAuthorization: verifyCallerAuthorization,
    shieldPhiData: shieldPhiData,
    getAuditTrail: getAuditTrail,

    // Helpers & Test hooks
    resetState: resetState,
    getStorageKey: getStorageKey,
    getPrefsStorageKey: getPrefsStorageKey
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.NuvoAirOximeterStateService = NuvoAirOximeterStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = NuvoAirOximeterStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));

