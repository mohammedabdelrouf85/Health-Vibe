/**
 * Health Vibe AI - Ada Health™ Patient Onboarding State & Persistence Service
 * 
 * Manages:
 * 1. Progressive onboarding state transitions (Step 1 -> Step 2 -> Step 3 -> Completion).
 * 2. Dual-layer persistence: Database (users/profiles) & Client Browser (localStorage/sessionStorage).
 * 3. Step skipping without breaking profile integrity or mandatory compliance.
 * 4. Fast session recovery & resume capability (determines exact resume step and pre-fills data).
 * 5. Cryptographic integrity checksums (HV-ONB-...) to detect tampering.
 * 6. Access control & authorization (Strict HIPAA & cross-patient boundary protection: 401/403).
 * 7. Zero-PHI shielding for technical support roles.
 * 8. Comprehensive non-repudiation audit trail for all state mutations.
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

  var dbOnboardingRecords = {};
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
  // 2. CRYPTOGRAPHIC & SANITIZATION HELPERS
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
      return "HV-ONB-" + hash.toUpperCase();
    }
    // Simple fallback hash
    var h = 0;
    for (var i = 0; i < raw.length; i++) {
      h = ((h << 5) - h) + raw.charCodeAt(i);
      h |= 0;
    }
    return "HV-ONB-" + Math.abs(h).toString(16).toUpperCase();
  }

  function calculateBmi(heightCm, weightKg) {
    var h = parseFloat(heightCm);
    var w = parseFloat(weightKg);
    if (!h || !w || h <= 0 || w <= 0) return null;
    var hm = h / 100.0;
    var bmiVal = w / (hm * hm);
    var rounded = Math.round(bmiVal * 10) / 10;
    var cat = "normal";
    if (rounded < 18.5) cat = "underweight";
    else if (rounded >= 25 && rounded < 30) cat = "overweight";
    else if (rounded >= 30) cat = "obese";
    return { value: rounded, category: cat };
  }

  // =========================================================================
  // 3. SECURITY & ACCESS CONTROL
  // =========================================================================

  function verifyCallerAuthorization(actor, targetUserId) {
    if (!actor || !actor.id) {
      var err401 = new Error("Authentication required to access patient onboarding profile.");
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

    // Assigned doctors can read their assigned patient's onboarding profile
    if (actor.role === "doctor" && actor.assignedPatientId === targetUserId) {
      return { allowed: true, role: "doctor", isOwner: false };
    }

    // Patient owner check
    if (actor.id === targetUserId || actor.uid === targetUserId) {
      return { allowed: true, role: "patient", isOwner: true };
    }

    // Otherwise, boundary violation
    var err403 = new Error("Cross-patient access forbidden: You cannot view or modify another patient's profile.");
    err403.code = 403;
    err403.statusCode = 403;
    throw err403;
  }

  function shieldPhiData(state) {
    if (!state) return state;
    var cloned = JSON.parse(JSON.stringify(state));
    var REDACTED = "[REDACTED - TECHNICAL SUPPORT]";

    if (cloned.accountData) {
      cloned.accountData.fullName = REDACTED;
      cloned.accountData.emailOrPhone = REDACTED;
      if (cloned.accountData.password) cloned.accountData.password = "[PROTECTED]";
    }

    if (cloned.demographics) {
      cloned.demographics.dob = REDACTED;
    }

    if (cloned.medicalSnapshot && cloned.medicalSnapshot.emergencyContact) {
      cloned.medicalSnapshot.emergencyContact.name = REDACTED;
      cloned.medicalSnapshot.emergencyContact.phone = REDACTED;
    }

    cloned._phiRedacted = true;
    return cloned;
  }

  // =========================================================================
  // 4. AUDIT TRAIL LOGGING
  // =========================================================================

  function logAuditEvent(eventType, actor, targetUserId, details) {
    var entry = {
      id: "AUDIT-ONB-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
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
  // 5. CORE STATE & PERSISTENCE OPERATIONS
  // =========================================================================

  function getStorageKey(userId) {
    return "HV_ONBOARDING_STATE_" + userId;
  }

  /**
   * Retrieves persistent onboarding state for a user.
   */
  function getOnboardingState(userId, actor, options) {
    if (!userId) throw new Error("userId is required.");
    var auth = verifyCallerAuthorization(actor, userId);

    var record = dbOnboardingRecords[userId];
    if (!record) {
      // Check if user has an existing saved browser state
      var browserPayload = loadFromBrowserStorage(userId);
      if (browserPayload && browserPayload.userId === userId) {
        dbOnboardingRecords[userId] = browserPayload;
        record = browserPayload;
      }
    }

    if (!record) {
      return {
        userId: userId,
        status: "not_started",
        currentStep: 1,
        completionPercentage: 0,
        isCompleted: false,
        accountData: {},
        demographics: {},
        medicalSnapshot: {},
        steps: {}
      };
    }

    if (auth.redactPhi) {
      return shieldPhiData(record);
    }

    return JSON.parse(JSON.stringify(record));
  }

  /**
   * Saves Step 1: Rapid Account & Identity Data
   */
  function saveStep1(userId, data, actor, options) {
    if (!userId) throw new Error("userId is required.");
    verifyCallerAuthorization(actor, userId);

    var cleanData = sanitizeObject(data || {});
    var name = (cleanData.fullName || "").trim();
    var emailOrPhone = (cleanData.emailOrPhone || "").trim();

    if (!name || name.length < 2) {
      throw new Error("Full name must be at least 2 characters.");
    }
    if (!emailOrPhone) {
      throw new Error("Email or phone number is required.");
    }

    var record = dbOnboardingRecords[userId] || {
      userId: userId,
      createdAt: new Date().toISOString(),
      steps: {}
    };

    record.currentStep = 2; // Advanced to Step 2
    record.status = "step1_completed";
    record.completionPercentage = 33;
    record.isCompleted = false;
    record.updatedAt = new Date().toISOString();

    record.accountData = {
      fullName: name,
      emailOrPhone: emailOrPhone,
      passwordHash: cleanData.password ? generateChecksum(cleanData.password) : null,
      savedAt: new Date().toISOString()
    };

    record.steps[1] = {
      completed: true,
      skipped: false,
      savedAt: new Date().toISOString()
    };

    record.checksum = generateChecksum(record);

    // Persist in DB
    dbOnboardingRecords[userId] = record;

    // Sync to user profile table
    dbUserProfiles[userId] = Object.assign({}, dbUserProfiles[userId] || {}, {
      id: userId,
      fullName: name,
      emailOrPhone: emailOrPhone,
      onboardingStatus: "step1_completed",
      onboardingPercentage: 33,
      updatedAt: new Date().toISOString()
    });

    // Save to browser storage
    saveToBrowserStorage(userId, record);

    // Audit
    logAuditEvent("STEP_1_SAVED", actor, userId, {
      percentage: 33,
      nextStep: 2,
      checksum: record.checksum
    });

    return JSON.parse(JSON.stringify(record));
  }

  /**
   * Saves Step 2: Demographics & Physical Baseline
   */
  function saveStep2(userId, data, actor, options) {
    if (!userId) throw new Error("userId is required.");
    verifyCallerAuthorization(actor, userId);

    var cleanData = sanitizeObject(data || {});
    var record = dbOnboardingRecords[userId] || {
      userId: userId,
      createdAt: new Date().toISOString(),
      steps: {}
    };

    var bmiInfo = calculateBmi(cleanData.height, cleanData.weight);

    record.currentStep = 3; // Advanced to Step 3
    record.status = "step2_completed";
    record.completionPercentage = 66;
    record.updatedAt = new Date().toISOString();

    record.demographics = {
      dob: cleanData.dob || "",
      gender: cleanData.gender || "",
      bloodGroup: cleanData.bloodGroup || "",
      height: cleanData.height ? parseFloat(cleanData.height) : null,
      weight: cleanData.weight ? parseFloat(cleanData.weight) : null,
      bmi: bmiInfo ? bmiInfo.value : null,
      bmiCategory: bmiInfo ? bmiInfo.category : null,
      savedAt: new Date().toISOString()
    };

    record.steps[2] = {
      completed: true,
      skipped: false,
      savedAt: new Date().toISOString()
    };

    record.checksum = generateChecksum(record);

    // Persist in DB
    dbOnboardingRecords[userId] = record;

    // Sync to user profile
    if (dbUserProfiles[userId]) {
      dbUserProfiles[userId].demographics = record.demographics;
      dbUserProfiles[userId].onboardingStatus = "step2_completed";
      dbUserProfiles[userId].onboardingPercentage = 66;
    }

    // Save to browser storage
    saveToBrowserStorage(userId, record);

    // Audit
    logAuditEvent("STEP_2_SAVED", actor, userId, {
      percentage: 66,
      bmi: bmiInfo ? bmiInfo.value : null,
      nextStep: 3,
      checksum: record.checksum
    });

    return JSON.parse(JSON.stringify(record));
  }

  /**
   * Saves Step 3 & Finalizes Onboarding Profile
   */
  function saveStep3(userId, data, actor, options) {
    if (!userId) throw new Error("userId is required.");
    verifyCallerAuthorization(actor, userId);

    var cleanData = sanitizeObject(data || {});
    var record = dbOnboardingRecords[userId] || {
      userId: userId,
      createdAt: new Date().toISOString(),
      steps: {}
    };

    record.currentStep = 3;
    record.status = "completed";
    record.completionPercentage = 100;
    record.isCompleted = true;
    record.completedAt = new Date().toISOString();
    record.updatedAt = new Date().toISOString();

    record.medicalSnapshot = {
      conditions: Array.isArray(cleanData.conditions) ? cleanData.conditions : [],
      allergies: Array.isArray(cleanData.allergies) ? cleanData.allergies : [],
      smokingStatus: cleanData.smokingStatus || "",
      emergencyContact: {
        name: cleanData.emergencyContactName || "",
        phone: cleanData.emergencyContactPhone || ""
      },
      savedAt: new Date().toISOString()
    };

    record.steps[3] = {
      completed: true,
      skipped: false,
      savedAt: new Date().toISOString()
    };

    record.checksum = generateChecksum(record);

    // Persist in DB
    dbOnboardingRecords[userId] = record;

    // Sync to user profile
    if (dbUserProfiles[userId]) {
      dbUserProfiles[userId].medicalSnapshot = record.medicalSnapshot;
      dbUserProfiles[userId].onboardingStatus = "completed";
      dbUserProfiles[userId].onboardingPercentage = 100;
      dbUserProfiles[userId].isProfileComplete = true;
      dbUserProfiles[userId].completedAt = record.completedAt;
    }

    // Save to browser storage
    saveToBrowserStorage(userId, record);

    // Audit
    logAuditEvent("ONBOARDING_COMPLETED", actor, userId, {
      percentage: 100,
      checksum: record.checksum
    });

    return JSON.parse(JSON.stringify(record));
  }

  /**
   * Skips a step progressively (Step 2 or Step 3)
   */
  function skipStep(userId, stepNumber, actor, options) {
    if (!userId) throw new Error("userId is required.");
    verifyCallerAuthorization(actor, userId);

    var step = parseInt(stepNumber, 10);
    if (step < 2 || step > 3) {
      throw new Error("Only optional progressive steps (Step 2 and Step 3) can be skipped.");
    }

    var record = dbOnboardingRecords[userId] || {
      userId: userId,
      createdAt: new Date().toISOString(),
      steps: {}
    };

    record.steps[step] = {
      completed: false,
      skipped: true,
      skippedAt: new Date().toISOString()
    };

    if (step === 2) {
      record.currentStep = 3;
      record.status = "step2_skipped";
      // Keeps percentage at current level
      record.completionPercentage = record.completionPercentage || 33;
    } else if (step === 3) {
      record.status = "completed_with_skips";
      record.isCompleted = true;
      record.completionPercentage = 100;
      record.completedAt = new Date().toISOString();
    }

    record.updatedAt = new Date().toISOString();
    record.checksum = generateChecksum(record);

    dbOnboardingRecords[userId] = record;
    saveToBrowserStorage(userId, record);

    logAuditEvent("STEP_SKIPPED", actor, userId, {
      step: step,
      status: record.status,
      checksum: record.checksum
    });

    return JSON.parse(JSON.stringify(record));
  }

  /**
   * Resumes onboarding for a returning user.
   * Returns pre-filled data and target resume step.
   */
  function resumeOnboarding(userId, actor, options) {
    if (!userId) throw new Error("userId is required.");
    verifyCallerAuthorization(actor, userId);

    var state = getOnboardingState(userId, actor, options);

    if (state.isCompleted) {
      return {
        userId: userId,
        shouldResume: false,
        isCompleted: true,
        targetStep: 3,
        status: state.status,
        message: "Onboarding is already completed. Proceeding to clinical dashboard."
      };
    }

    var resumeStep = 1;
    if (state.status === "step1_completed") {
      resumeStep = 2;
    } else if (state.status === "step2_completed" || state.status === "step2_skipped") {
      resumeStep = 3;
    }

    logAuditEvent("ONBOARDING_RESUMED", actor, userId, {
      resumeStep: resumeStep,
      completionPercentage: state.completionPercentage
    });

    return {
      userId: userId,
      shouldResume: true,
      isCompleted: false,
      targetStep: resumeStep,
      completionPercentage: state.completionPercentage,
      status: state.status,
      formData: {
        fullName: (state.accountData && state.accountData.fullName) || "",
        emailOrPhone: (state.accountData && state.accountData.emailOrPhone) || "",
        dob: (state.demographics && state.demographics.dob) || "",
        gender: (state.demographics && state.demographics.gender) || "",
        bloodGroup: (state.demographics && state.demographics.bloodGroup) || "",
        height: (state.demographics && state.demographics.height) || "",
        weight: (state.demographics && state.demographics.weight) || "",
        conditions: (state.medicalSnapshot && state.medicalSnapshot.conditions) || [],
        allergies: (state.medicalSnapshot && state.medicalSnapshot.allergies) || [],
        smokingStatus: (state.medicalSnapshot && state.medicalSnapshot.smokingStatus) || "",
        emergencyContactName: (state.medicalSnapshot && state.medicalSnapshot.emergencyContact && state.medicalSnapshot.emergencyContact.name) || "",
        emergencyContactPhone: (state.medicalSnapshot && state.medicalSnapshot.emergencyContact && state.medicalSnapshot.emergencyContact.phone) || ""
      }
    };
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
      console.warn("[OnboardingStateService] Failed to write to storage:", err);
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
        console.warn("[OnboardingStateService] Tampered storage detected for user:", userId);
        return null;
      }
      return parsed.state;
    } catch (err) {
      console.warn("[OnboardingStateService] Failed to read from storage:", err);
      return null;
    }
  }

  function clearBrowserStorage(userId) {
    if (!userId) return;
    try {
      var storage = getStorageInstance();
      storage.removeItem(getStorageKey(userId));
    } catch (err) {
      console.warn("[OnboardingStateService] Failed to clear storage:", err);
    }
  }

  /**
   * Syncs browser local storage with backend database.
   */
  function syncBrowserState(userId, localPayload, actor) {
    if (!userId) throw new Error("userId is required.");
    verifyCallerAuthorization(actor, userId);

    if (!localPayload) {
      return getOnboardingState(userId, actor);
    }

    var cleanLocal = sanitizeObject(localPayload);
    var dbRecord = dbOnboardingRecords[userId];

    // Reconcile: use the one with higher completion or newer updatedAt
    if (!dbRecord || (cleanLocal.completionPercentage > (dbRecord.completionPercentage || 0))) {
      cleanLocal.userId = userId;
      cleanLocal.updatedAt = new Date().toISOString();
      cleanLocal.checksum = generateChecksum(cleanLocal);
      dbOnboardingRecords[userId] = cleanLocal;
      saveToBrowserStorage(userId, cleanLocal);

      logAuditEvent("STATE_SYNCED", actor, userId, {
        source: "browser_to_database",
        percentage: cleanLocal.completionPercentage
      });
      return cleanLocal;
    } else {
      saveToBrowserStorage(userId, dbRecord);
      logAuditEvent("STATE_SYNCED", actor, userId, {
        source: "database_to_browser",
        percentage: dbRecord.completionPercentage
      });
      return dbRecord;
    }
  }

  /**
   * Resets database state (for unit testing and clean state resets)
   */
  function resetDatabase() {
    dbOnboardingRecords = {};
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

  var OnboardingStateService = {
    getOnboardingState: getOnboardingState,
    saveStep1: saveStep1,
    saveStep2: saveStep2,
    saveStep3: saveStep3,
    skipStep: skipStep,
    resumeOnboarding: resumeOnboarding,
    syncBrowserState: syncBrowserState,
    saveToBrowserStorage: saveToBrowserStorage,
    loadFromBrowserStorage: loadFromBrowserStorage,
    clearBrowserStorage: clearBrowserStorage,
    generateChecksum: generateChecksum,
    verifyCallerAuthorization: verifyCallerAuthorization,
    getAuditTrail: getAuditTrail,
    resetDatabase: resetDatabase,
    calculateBmi: calculateBmi,
    sanitizeObject: sanitizeObject
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.OnboardingStateService = OnboardingStateService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = OnboardingStateService;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));

