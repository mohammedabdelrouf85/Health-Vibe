/**
 * Health Vibe AI - Buoy Health™ Step Progress State & Persistence Service
 * 
 * Benchmark: Buoy Health (Buoy™ AI Clinical Triage & Intake State Architecture)
 * Standards: Dual-Layer Persistence (DB & LocalStorage), Session Recovery & Resume,
 *            HIPAA § 164.312 Access Controls (401/403), Cryptographic Checksums (HV-BUOY-...),
 *            Zero-PHI Shielding, Security Audit Trail, Anti-Abandonment Recovery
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
  // 1. IN-MEMORY DATABASE & REPOSITORIES (SIMULATION FOR PERSISTENCE)
  // =========================================================================

  var dbAssessmentSessions = {};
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

  function getStorage() {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
    return mockLocalStorage;
  }

  // =========================================================================
  // 2. CRYPTOGRAPHIC INTEGRITY & SANITIZATION HELPERS
  // =========================================================================

  function generateChecksum(sessionState) {
    if (!sessionState) return "HV-BUOY-00000000";

    var canonical = [
      sessionState.sessionId || "",
      sessionState.patientId || "",
      sessionState.currentStep || 1,
      sessionState.percentage || 0,
      JSON.stringify(sessionState.completedSteps || []),
      sessionState.status || "in_progress",
      sessionState.updatedAt || ""
    ].join("|");

    if (cryptoLib && cryptoLib.createHash) {
      var hash = cryptoLib.createHash("sha256").update(canonical).digest("hex");
      return "HV-BUOY-" + hash.substring(0, 12).toUpperCase();
    }

    var hashVal = 0;
    for (var i = 0; i < canonical.length; i++) {
      hashVal = ((hashVal << 5) - hashVal) + canonical.charCodeAt(i);
      hashVal |= 0;
    }
    var hex = Math.abs(hashVal).toString(16).toUpperCase();
    while (hex.length < 8) hex = "0" + hex;
    return "HV-BUOY-" + hex;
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
  // 3. AUTHORIZATION & ZERO-PHI SHIELDING (HIPAA § 164.312)
  // =========================================================================

  function verifyCallerAuthorization(actor, targetPatientId) {
    if (!actor || (!actor.id && !actor.uid && !actor.userId)) {
      var err401 = new Error("Authentication required to access patient clinical assessment.");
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

    // Assigned doctors can view their patient's assessment progress
    if (actor.role === "doctor" && actor.assignedPatientId === targetPatientId) {
      return { allowed: true, role: "doctor", isOwner: false };
    }

    // Patient owner check
    if (actorId === targetPatientId) {
      return { allowed: true, role: "patient", isOwner: true };
    }

    // Cross-patient boundary violation
    var err403 = new Error("Cross-patient access forbidden: You cannot view or modify another patient's assessment session.");
    err403.code = 403;
    err403.statusCode = 403;
    throw err403;
  }

  function shieldPhiData(session) {
    if (!session) return session;
    var cloned = JSON.parse(JSON.stringify(session));
    var REDACTED = "[REDACTED - TECHNICAL SUPPORT]";

    if (cloned.answers) {
      for (var k in cloned.answers) {
        if (Object.prototype.hasOwnProperty.call(cloned.answers, k)) {
          cloned.answers[k] = REDACTED;
        }
      }
    }

    if (cloned.clinicalNotes) {
      cloned.clinicalNotes = REDACTED;
    }

    cloned._phiRedacted = true;
    return cloned;
  }

  // =========================================================================
  // 4. AUDIT TRAIL LOGGING
  // =========================================================================

  function logAuditEvent(eventType, actor, targetPatientId, details) {
    var entry = {
      id: "AUDIT-BUOY-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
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
  // 5. SESSION & PERSISTENCE OPERATIONS
  // =========================================================================

  function getStorageKey(patientId) {
    return "HV_BUOY_PROGRESS_SESS_" + patientId;
  }

  function createInitialSession(patientId) {
    var now = new Date().toISOString();
    var session = {
      sessionId: "BUOY-SESS-" + new Date().getFullYear() + ("0" + (new Date().getMonth() + 1)).slice(-2) + ("0" + new Date().getDate()).slice(-2) + "-" + Math.floor(1000 + Math.random() * 9000),
      patientId: patientId,
      currentStep: 1,
      totalSteps: 4,
      completedSteps: [],
      percentage: 25,
      answers: {},
      status: "in_progress",
      abandonmentRisk: "low",
      estimatedMinsRemaining: 4,
      lastActiveAt: now,
      createdAt: now,
      updatedAt: now
    };
    session.checksum = generateChecksum(session);
    return session;
  }

  /**
   * Retrieves or initializes clinical assessment session.
   */
  function getAssessmentSession(patientId, caller) {
    var auth = verifyCallerAuthorization(caller, patientId);

    var session = dbAssessmentSessions[patientId];
    if (!session) {
      // Check client storage fallback
      var cached = loadFromBrowserStorage(patientId);
      if (cached && cached.checksum === generateChecksum(cached)) {
        session = cached;
        dbAssessmentSessions[patientId] = cached;
      } else {
        session = createInitialSession(patientId);
        dbAssessmentSessions[patientId] = session;
        saveToBrowserStorage(patientId, session);
        logAuditEvent("BUOY_SESSION_CREATED", caller, patientId, { sessionId: session.sessionId });
      }
    }

    if (auth.redactPhi) {
      return shieldPhiData(session);
    }
    return JSON.parse(JSON.stringify(session));
  }

  /**
   * Saves step progress, updates answers, and re-calculates completion metrics.
   */
  function saveStepProgress(patientId, stepData, caller) {
    var auth = verifyCallerAuthorization(caller, patientId);

    if (auth.role === "support") {
      var err403 = new Error("Technical support role is read-only and cannot mutate assessment state.");
      err403.code = 403;
      err403.statusCode = 403;
      throw err403;
    }

    var data = stepData || {};
    var session = dbAssessmentSessions[patientId] || createInitialSession(patientId);

    var step = parseInt(data.step || data.currentStep || session.currentStep, 10);
    if (isNaN(step) || step < 1) step = 1;
    if (step > 4) step = 4;

    session.currentStep = step;
    session.totalSteps = 4;

    // Record completed steps
    var completedSet = {};
    (session.completedSteps || []).forEach(function (s) { completedSet[s] = true; });
    if (data.markCompletedStep) {
      completedSet[parseInt(data.markCompletedStep, 10)] = true;
    }
    for (var i = 1; i < step; i++) {
      completedSet[i] = true;
    }
    session.completedSteps = Object.keys(completedSet).map(function (k) { return parseInt(k, 10); }).sort();

    // Recalculate percentage based on step
    session.percentage = Math.round((step / 4) * 100);
    session.estimatedMinsRemaining = Math.max(1, 5 - step);

    // Merge sanitized answers
    session.answers = session.answers || {};
    if (data.answers && typeof data.answers === "object") {
      var cleanAnswers = sanitizeObject(data.answers);
      for (var key in cleanAnswers) {
        if (Object.prototype.hasOwnProperty.call(cleanAnswers, key)) {
          session.answers[key] = cleanAnswers[key];
        }
      }
    }

    if (data.status) {
      session.status = data.status;
    }

    if (data.status === "completed" || (step === 4 && data.isComplete)) {
      session.status = "completed";
      session.percentage = 100;
      session.completedSteps = [1, 2, 3, 4];
      session.estimatedMinsRemaining = 0;
    }

    session.updatedAt = new Date().toISOString();
    session.lastActiveAt = session.updatedAt;
    session.checksum = generateChecksum(session);

    // Persist to Database
    dbAssessmentSessions[patientId] = JSON.parse(JSON.stringify(session));

    // Persist to Browser Storage
    saveToBrowserStorage(patientId, session);

    // Audit log
    logAuditEvent("BUOY_STEP_SAVED", caller, patientId, {
      sessionId: session.sessionId,
      step: session.currentStep,
      percentage: session.percentage,
      checksum: session.checksum
    });

    return JSON.parse(JSON.stringify(session));
  }

  /**
   * Recovers and resumes an active assessment session to eliminate form abandonment.
   */
  function resumeAssessmentSession(patientId, caller) {
    var session = getAssessmentSession(patientId, caller);

    // If session was interrupted, flag as recovered
    var isRecovered = session.status === "in_progress" && session.currentStep > 1;

    logAuditEvent("BUOY_SESSION_RESUMED", caller, patientId, {
      sessionId: session.sessionId,
      resumeStep: session.currentStep,
      percentage: session.percentage,
      isRecovered: isRecovered
    });

    return {
      success: true,
      sessionId: session.sessionId,
      resumeStep: session.currentStep,
      totalSteps: session.totalSteps,
      percentage: session.percentage,
      completedSteps: session.completedSteps,
      savedAnswers: session.answers,
      estimatedMinsRemaining: session.estimatedMinsRemaining,
      status: session.status,
      checksum: session.checksum,
      isRecovered: isRecovered
    };
  }

  /**
   * Finalizes and submits the completed clinical assessment.
   */
  function completeAssessmentSession(patientId, caller) {
    return saveStepProgress(patientId, {
      currentStep: 4,
      isComplete: true,
      status: "completed"
    }, caller);
  }

  // =========================================================================
  // 6. CLIENT BROWSER STORAGE & SYNCHRONIZATION
  // =========================================================================

  function saveToBrowserStorage(patientId, sessionState) {
    try {
      var storage = getStorage();
      var key = getStorageKey(patientId);
      storage.setItem(key, JSON.stringify(sessionState));
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadFromBrowserStorage(patientId) {
    try {
      var storage = getStorage();
      var key = getStorageKey(patientId);
      var raw = storage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function clearBrowserStorage(patientId) {
    try {
      var storage = getStorage();
      var key = getStorageKey(patientId);
      storage.removeItem(key);
      return true;
    } catch (e) {
      return false;
    }
  }

  function syncBrowserState(patientId, caller) {
    verifyCallerAuthorization(caller, patientId);

    var dbState = dbAssessmentSessions[patientId];
    var localState = loadFromBrowserStorage(patientId);

    var selected = null;
    if (dbState && localState) {
      var dbTime = new Date(dbState.updatedAt || 0).getTime();
      var localTime = new Date(localState.updatedAt || 0).getTime();

      // Check for tampering
      var localValid = localState.checksum === generateChecksum(localState);
      if (!localValid) {
        selected = dbState;
      } else {
        selected = localTime >= dbTime ? localState : dbState;
      }
    } else {
      selected = dbState || localState || createInitialSession(patientId);
    }

    selected.checksum = generateChecksum(selected);
    dbAssessmentSessions[patientId] = selected;
    saveToBrowserStorage(patientId, selected);

    logAuditEvent("BUOY_CACHE_SYNCED", caller, patientId, {
      sessionId: selected.sessionId,
      step: selected.currentStep
    });

    return JSON.parse(JSON.stringify(selected));
  }

  function getAuditTrail(patientId, caller) {
    verifyCallerAuthorization(caller, patientId);
    return dbAuditTrail.filter(function (entry) {
      return entry.targetPatientId === patientId;
    });
  }

  function resetDatabase() {
    dbAssessmentSessions = {};
    dbAuditTrail = [];
    mockLocalStorage.clear();
  }

  // =========================================================================
  // 7. EXPORTS
  // =========================================================================

  var BuoyStepStateService = {
    getAssessmentSession: getAssessmentSession,
    saveStepProgress: saveStepProgress,
    resumeAssessmentSession: resumeAssessmentSession,
    completeAssessmentSession: completeAssessmentSession,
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
  global.HealthVibes.BuoyStepStateService = BuoyStepStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = BuoyStepStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
