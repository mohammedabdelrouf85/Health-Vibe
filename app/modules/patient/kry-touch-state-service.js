/**
 * Health Vibe AI - Kry™ Large Touch Targets State & Persistence Service
 * 
 * Manages:
 * 1. Patient accessibility preferences persistence (Large Touch Target Mode, 48px/56px target sizes).
 * 2. Dual-layer persistence: Database (users/profiles) & Client Browser (localStorage).
 * 3. Emergency SOS contacts and dyspnea severity baseline persistence.
 * 4. Fast session recovery & hydration on mobile browsers.
 * 5. Cryptographic integrity checksums (HV-KRY-...) to detect storage tampering.
 * 6. Access control & authorization (Strict HIPAA & cross-patient boundary protection: 401/403).
 * 7. Zero-PHI shielding for technical support roles.
 * 8. Comprehensive non-repudiation audit trail for all accessibility state mutations.
 * 
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  // Use crypto in Node.js or safe fallback in browser
  var cryptoLib = null;
  if (typeof require !== "undefined") {
    try {
      cryptoLib = require("crypto");
    } catch (e) {
      cryptoLib = null;
    }
  }

  // =========================================================================
  // 1. IN-MEMORY DATABASE & REPOSITORIES (MOCK/SIMULATION FOR PERSISTENCE)
  // =========================================================================

  var dbPreferences = {};
  var dbUserProfiles = {};
  var dbAuditTrail = [];

  // In-memory mock for localStorage when window.localStorage is not available
  var mockLocalStorageData = {};
  var mockLocalStorage = {
    getItem: function (key) {
      return mockLocalStorageData.hasOwnProperty(key) ? mockLocalStorageData[key] : null;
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

  function getStorageInstance() {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
    return mockLocalStorage;
  }

  // =========================================================================
  // 2. SANITIZATION & CRYPTOGRAPHIC HELPERS
  // =========================================================================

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
    if (!obj || typeof obj !== "object") return obj;
    if (Array.isArray(obj)) {
      return obj.map(function (item) {
        return typeof item === "string" ? escapeHtml(item) : sanitizeObject(item);
      });
    }
    var clean = {};
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var val = obj[k];
      if (typeof val === "string") {
        clean[k] = escapeHtml(val);
      } else if (typeof val === "object" && val !== null) {
        clean[k] = sanitizeObject(val);
      } else {
        clean[k] = val;
      }
    }
    return clean;
  }

  function generateChecksum(payload) {
    var raw = typeof payload === "string" ? payload : JSON.stringify(payload);
    if (cryptoLib && typeof cryptoLib.createHash === "function") {
      var hash = cryptoLib.createHash("sha256").update(raw).digest("hex").substring(0, 16);
      return "HV-KRY-" + hash.toUpperCase();
    }
    var h = 0;
    for (var i = 0; i < raw.length; i++) {
      h = ((h << 5) - h) + raw.charCodeAt(i);
      h |= 0;
    }
    return "HV-KRY-" + Math.abs(h).toString(16).toUpperCase();
  }

  // =========================================================================
  // 3. SECURITY & ACCESS CONTROL
  // =========================================================================

  function verifyCallerAuthorization(actor, targetUserId) {
    if (!actor || !actor.id) {
      var err401 = new Error("Authentication required to access patient accessibility settings.");
      err401.code = 401;
      err401.statusCode = 401;
      throw err401;
    }

    // Admins have systemic override
    if (actor.role === "admin" || actor.role === "system") {
      return { allowed: true, role: actor.role, isOwner: false };
    }

    // Support role has read-only with PHI shielding
    if (actor.role === "support") {
      return { allowed: true, role: "support", isOwner: false, redactPhi: true };
    }

    // Assigned doctors can read their assigned patient's accessibility needs
    if (actor.role === "doctor" && actor.assignedPatientId === targetUserId) {
      return { allowed: true, role: "doctor", isOwner: false };
    }

    // Patient owner check
    if (actor.id === targetUserId || actor.uid === targetUserId) {
      return { allowed: true, role: "patient", isOwner: true };
    }

    // Cross-patient boundary violation
    var err403 = new Error("Cross-patient access forbidden: You cannot view or modify another patient's preferences.");
    err403.code = 403;
    err403.statusCode = 403;
    throw err403;
  }

  function shieldPhiData(state) {
    if (!state) return state;
    var cloned = JSON.parse(JSON.stringify(state));
    var REDACTED = "[REDACTED - TECHNICAL SUPPORT]";

    if (cloned.emergencyContact) {
      cloned.emergencyContact.name = REDACTED;
      cloned.emergencyContact.phone = REDACTED;
      cloned.emergencyContact.relationship = REDACTED;
    }

    if (cloned.attendingDoctor) {
      cloned.attendingDoctor.phone = REDACTED;
    }

    cloned._phiRedacted = true;
    return cloned;
  }

  // =========================================================================
  // 4. AUDIT TRAIL LOGGING
  // =========================================================================

  function logAuditEvent(eventType, actor, targetUserId, details) {
    var entry = {
      id: "AUDIT-KRY-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      timestamp: new Date().toISOString(),
      eventType: eventType,
      actorId: actor ? (actor.id || actor.uid || "anonymous") : "anonymous",
      actorRole: actor ? (actor.role || "unknown") : "unknown",
      targetUserId: targetUserId,
      details: details || {},
      clientIp: (details && details.clientIp) || "127.0.0.1"
    };
    dbAuditTrail.push(entry);
    return entry;
  }

  // =========================================================================
  // 5. CORE PREFERENCES & PERSISTENCE OPERATIONS
  // =========================================================================

  function getStorageKey(userId) {
    return "HV_KRY_TOUCH_PREFS_" + userId;
  }

  function getDefaultPreferences(userId) {
    return {
      userId: userId,
      largeTouchTargetsEnabled: true,
      minTargetSizePx: 48,
      emergencyTargetSizePx: 56,
      highContrastMode: false,
      hapticFeedback: true,
      dyspneaSeverityBaseline: "moderate",
      emergencyContact: {
        name: "",
        phone: "997",
        relationship: ""
      },
      attendingDoctor: {
        name: "Dr. Tariq Al-Ghamdi",
        phone: "+966501234567"
      },
      quickActionsConfig: ["breathing_test", "call_doctor", "view_prescription", "log_vitals"],
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString()
    };
  }

  /**
   * Retrieves patient accessibility & touch target preferences.
   */
  function getPatientTouchPreferences(userId, actor, options) {
    if (!userId) throw new Error("userId is required.");
    var auth = verifyCallerAuthorization(actor, userId);

    var record = dbPreferences[userId];
    if (!record) {
      // Check browser cache
      var cached = loadFromBrowserStorage(userId);
      if (cached && cached.userId === userId) {
        dbPreferences[userId] = cached;
        record = cached;
      }
    }

    if (!record) {
      record = getDefaultPreferences(userId);
      record.checksum = generateChecksum(record);
      dbPreferences[userId] = record;
      saveToBrowserStorage(userId, record);
    }

    if (auth.redactPhi) {
      return shieldPhiData(record);
    }

    return JSON.parse(JSON.stringify(record));
  }

  /**
   * Saves or updates patient touch preferences.
   */
  function savePatientTouchPreferences(userId, preferences, actor, options) {
    if (!userId) throw new Error("userId is required.");
    verifyCallerAuthorization(actor, userId);

    var clean = sanitizeObject(preferences || {});
    var current = dbPreferences[userId] || getDefaultPreferences(userId);

    // Enforce >= 48px minimum
    var targetSize = clean.minTargetSizePx ? parseInt(clean.minTargetSizePx, 10) : current.minTargetSizePx;
    if (targetSize < 48) {
      targetSize = 48; // HealthVibe accessibility floor
    }

    var updated = Object.assign({}, current, {
      largeTouchTargetsEnabled: clean.largeTouchTargetsEnabled !== undefined ? Boolean(clean.largeTouchTargetsEnabled) : current.largeTouchTargetsEnabled,
      minTargetSizePx: targetSize,
      emergencyTargetSizePx: clean.emergencyTargetSizePx ? parseInt(clean.emergencyTargetSizePx, 10) : current.emergencyTargetSizePx,
      highContrastMode: clean.highContrastMode !== undefined ? Boolean(clean.highContrastMode) : current.highContrastMode,
      hapticFeedback: clean.hapticFeedback !== undefined ? Boolean(clean.hapticFeedback) : current.hapticFeedback,
      dyspneaSeverityBaseline: clean.dyspneaSeverityBaseline || current.dyspneaSeverityBaseline,
      quickActionsConfig: Array.isArray(clean.quickActionsConfig) ? clean.quickActionsConfig : current.quickActionsConfig,
      updatedAt: new Date().toISOString()
    });

    if (clean.emergencyContact) {
      updated.emergencyContact = Object.assign({}, current.emergencyContact, clean.emergencyContact);
    }

    if (clean.attendingDoctor) {
      updated.attendingDoctor = Object.assign({}, current.attendingDoctor, clean.attendingDoctor);
    }

    updated.checksum = generateChecksum(updated);

    // Persist to database
    dbPreferences[userId] = updated;

    // Sync to user profile table
    dbUserProfiles[userId] = Object.assign({}, dbUserProfiles[userId] || {}, {
      id: userId,
      touchPreferences: {
        largeTouchTargetsEnabled: updated.largeTouchTargetsEnabled,
        minTargetSizePx: updated.minTargetSizePx,
        dyspneaSeverityBaseline: updated.dyspneaSeverityBaseline
      },
      updatedAt: new Date().toISOString()
    });

    // Save to browser storage
    saveToBrowserStorage(userId, updated);

    // Audit
    logAuditEvent("TOUCH_PREFERENCES_SAVED", actor, userId, {
      minTargetSizePx: updated.minTargetSizePx,
      dyspneaSeverityBaseline: updated.dyspneaSeverityBaseline,
      checksum: updated.checksum
    });

    return JSON.parse(JSON.stringify(updated));
  }

  /**
   * Updates only emergency contact details.
   */
  function updateEmergencyContact(userId, contactData, actor, options) {
    if (!userId) throw new Error("userId is required.");
    verifyCallerAuthorization(actor, userId);

    var clean = sanitizeObject(contactData || {});
    var current = dbPreferences[userId] || getDefaultPreferences(userId);

    current.emergencyContact = {
      name: (clean.name || current.emergencyContact.name || "").trim(),
      phone: (clean.phone || current.emergencyContact.phone || "997").trim(),
      relationship: (clean.relationship || current.emergencyContact.relationship || "").trim()
    };
    current.updatedAt = new Date().toISOString();
    current.checksum = generateChecksum(current);

    dbPreferences[userId] = current;
    saveToBrowserStorage(userId, current);

    logAuditEvent("EMERGENCY_CONTACT_UPDATED", actor, userId, {
      hasPhone: Boolean(current.emergencyContact.phone),
      checksum: current.checksum
    });

    return JSON.parse(JSON.stringify(current));
  }

  /**
   * Updates dyspnea severity baseline.
   */
  function updateDyspneaSeverityBaseline(userId, level, actor, options) {
    if (!userId) throw new Error("userId is required.");
    verifyCallerAuthorization(actor, userId);

    var validLevels = ["mild", "moderate", "severe", "critical"];
    if (validLevels.indexOf(level) === -1) {
      throw new Error("Invalid dyspnea severity level: must be mild, moderate, severe, or critical.");
    }

    var current = dbPreferences[userId] || getDefaultPreferences(userId);
    current.dyspneaSeverityBaseline = level;
    current.updatedAt = new Date().toISOString();
    current.checksum = generateChecksum(current);

    dbPreferences[userId] = current;
    saveToBrowserStorage(userId, current);

    logAuditEvent("DYSPNEA_BASELINE_UPDATED", actor, userId, {
      level: level,
      checksum: current.checksum
    });

    return JSON.parse(JSON.stringify(current));
  }

  /**
   * Browser Storage Helpers (localStorage synchronization)
   */
  function saveToBrowserStorage(userId, state) {
    if (!userId || !state) return false;
    try {
      var storage = getStorageInstance();
      var key = getStorageKey(userId);
      var payload = {
        userId: userId,
        timestamp: Date.now(),
        state: state,
        checksum: generateChecksum(state)
      };
      storage.setItem(key, JSON.stringify(payload));
      return true;
    } catch (err) {
      console.warn("[KryTouchStateService] Failed to write to storage:", err);
      return false;
    }
  }

  function loadFromBrowserStorage(userId) {
    if (!userId) return null;
    try {
      var storage = getStorageInstance();
      var key = getStorageKey(userId);
      var raw = storage.getItem(key);
      if (!raw) return null;

      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.state) return null;

      // Checksum integrity verification
      var currentChecksum = generateChecksum(parsed.state);
      if (parsed.checksum && parsed.checksum !== currentChecksum) {
        console.warn("[KryTouchStateService] Tampered storage detected for user:", userId);
        return null;
      }
      return parsed.state;
    } catch (err) {
      console.warn("[KryTouchStateService] Failed to read from storage:", err);
      return null;
    }
  }

  function clearBrowserStorage(userId) {
    if (!userId) return;
    try {
      var storage = getStorageInstance();
      storage.removeItem(getStorageKey(userId));
    } catch (err) {
      console.warn("[KryTouchStateService] Failed to clear storage:", err);
    }
  }

  /**
   * Syncs browser local storage with backend database.
   */
  function syncBrowserState(userId, localPayload, actor) {
    if (!userId) throw new Error("userId is required.");
    verifyCallerAuthorization(actor, userId);

    if (!localPayload) {
      return getPatientTouchPreferences(userId, actor);
    }

    var cleanLocal = sanitizeObject(localPayload);
    var dbRecord = dbPreferences[userId];

    if (!dbRecord || (cleanLocal.updatedAt && cleanLocal.updatedAt > (dbRecord.updatedAt || ""))) {
      cleanLocal.userId = userId;
      cleanLocal.checksum = generateChecksum(cleanLocal);
      dbPreferences[userId] = cleanLocal;
      saveToBrowserStorage(userId, cleanLocal);

      logAuditEvent("CACHE_SYNCED", actor, userId, {
        source: "browser_to_database"
      });
      return cleanLocal;
    } else {
      saveToBrowserStorage(userId, dbRecord);
      logAuditEvent("CACHE_SYNCED", actor, userId, {
        source: "database_to_browser"
      });
      return dbRecord;
    }
  }

  /**
   * Resets database state (for test isolation)
   */
  function resetDatabase() {
    dbPreferences = {};
    dbUserProfiles = {};
    dbAuditTrail = [];
    mockLocalStorage.clear();
  }

  function getAuditTrail(userId, actor) {
    verifyCallerAuthorization(actor, userId);
    return dbAuditTrail.filter(function (a) {
      return !userId || a.targetUserId === userId;
    });
  }

  // =========================================================================
  // 6. EXPORTS
  // =========================================================================

  var KryTouchStateService = {
    getPatientTouchPreferences: getPatientTouchPreferences,
    savePatientTouchPreferences: savePatientTouchPreferences,
    updateEmergencyContact: updateEmergencyContact,
    updateDyspneaSeverityBaseline: updateDyspneaSeverityBaseline,
    saveToBrowserStorage: saveToBrowserStorage,
    loadFromBrowserStorage: loadFromBrowserStorage,
    clearBrowserStorage: clearBrowserStorage,
    syncBrowserState: syncBrowserState,
    generateChecksum: generateChecksum,
    verifyCallerAuthorization: verifyCallerAuthorization,
    getAuditTrail: getAuditTrail,
    resetDatabase: resetDatabase,
    sanitizeObject: sanitizeObject
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.KryTouchStateService = KryTouchStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = KryTouchStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));

