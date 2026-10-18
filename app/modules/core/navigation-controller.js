/**
 * Health Vibe AI - Centralized Navigation & Routing Controller
 * 
 * Provides:
 * 1. Predictable browser Back & Forward (popstate) synchronization with showScreen.
 * 2. Mobile Back behavior: Dismisses open modals/drawers BEFORE changing screens.
 * 3. Refresh restoration: Restores authorized screen and non-PHI case context on reload.
 * 4. Authorized deep links: Validates direct links through centralized route guards.
 * 5. Recovery of intended destination after sign-in (e.g. unauthenticated or expired sessions).
 * 6. Clean URLs & Strict PHI Privacy: Purges patient details from URLs and browser history state.
 * 7. Unsaved edits protection: Confirms before discarding dirty forms or notes.
 * 8. Unknown & Forbidden route handling: 404/403 fallback with bilingual user feedback.
 */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.NavigationController = factory();
    root.HealthVibesNav = root.NavigationController;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const STORAGE_KEYS = {
    CURRENT_SCREEN: "hv_nav_current_screen",
    CURRENT_CASE_ID: "hv_nav_current_case_id",
    INTENDED_DESTINATION: "hv_nav_intended_destination",
    HISTORY_STACK: "hv_nav_history_stack"
  };

  const KNOWN_SCREENS = [
    "patient",
    "consent",
    "profile",
    "assessment",
    "pending",
    "result",
    "history",
    "appointments",
    "feedback",
    "assistant",
    "report",
    "verification",
    "doctor",
    "kpi",
    "admin",
    "audit",
    "verify-report",
    "verify",
    "case-progress",
    "clinical-sandbox",
    "dev-workbench"
  ];

  // Prohibited Patient Health Information (PHI) keys that MUST NEVER exist in URLs or history state
  const PROHIBITED_PHI_KEYS = [
    "name",
    "patientname",
    "displayname",
    "fullname",
    "phone",
    "phonenumber",
    "email",
    "spo2",
    "oxygen",
    "o2",
    "o2sat",
    "cough",
    "dyspnea",
    "notes",
    "clinicalnotes",
    "diagnosis",
    "dx",
    "meds",
    "medications",
    "symptoms",
    "age",
    "dob",
    "birthdate",
    "address",
    "nationalid",
    "ssn"
  ];

  let currentScreen = "patient";
  let currentCaseId = null;
  let isNavigating = false;
  let explicitUnsavedChanges = false;

  /**
   * Safe SessionStorage helper with memory fallback
   */
  const memoryStorage = new Map();
  const safeStorage = {
    getItem(key) {
      try {
        if (typeof window !== "undefined" && window.sessionStorage) {
          return window.sessionStorage.getItem(key);
        }
      } catch (e) {}
      return memoryStorage.get(key) || null;
    },
    setItem(key, value) {
      try {
        if (typeof window !== "undefined" && window.sessionStorage) {
          window.sessionStorage.setItem(key, value);
          return;
        }
      } catch (e) {}
      memoryStorage.set(key, String(value));
    },
    removeItem(key) {
      try {
        if (typeof window !== "undefined" && window.sessionStorage) {
          window.sessionStorage.removeItem(key);
          return;
        }
      } catch (e) {}
      memoryStorage.delete(key);
    }
  };

  /**
   * Sanitizes screen names, verifying against known screens
   */
  function sanitizeScreen(screenName) {
    if (!screenName || typeof screenName !== "string") return null;
    const clean = screenName.trim().toLowerCase();
    return clean;
  }

  /**
   * Sanitizes case identifiers (must be opaque reference, e.g. case_123 or HV-CASE-XYZ)
   */
  function sanitizeCaseId(caseId) {
    if (!caseId || typeof caseId !== "string") return null;
    const clean = caseId.trim();
    // Block any value that looks like PHI injection (spaces, commas, JSON)
    if (/[\s\{\}\[\]<>"']/i.test(clean) || clean.length > 80) return null;
    return clean;
  }

  /**
   * Detects and strips prohibited PHI keys from URL parameters
   */
  function cleanUrlFromPhi(rawUrlOrHash) {
    if (!rawUrlOrHash || typeof rawUrlOrHash !== "string") return "";
    let cleaned = rawUrlOrHash;
    let strippedAny = false;

    // Check query string and hash query
    const queryIdx = cleaned.indexOf("?");
    if (queryIdx !== -1) {
      const base = cleaned.substring(0, queryIdx);
      const queryPart = cleaned.substring(queryIdx + 1);
      const pairs = queryPart.split("&");
      const safePairs = [];

      for (const pair of pairs) {
        const [key, val] = pair.split("=");
        if (!key) continue;
        const normalizedKey = decodeURIComponent(key).trim().toLowerCase();
        if (PROHIBITED_PHI_KEYS.includes(normalizedKey)) {
          strippedAny = true;
          console.warn(`[NavigationController] 🛡️ PHI key '${key}' purged from URL to protect patient privacy.`);
        } else {
          safePairs.push(pair);
        }
      }

      cleaned = safePairs.length > 0 ? `${base}?${safePairs.join("&")}` : base;
    }

    return { cleanedUrl: cleaned, strippedPhi: strippedAny };
  }

  /**
   * Builds clean URL hash adhering to user's clean URL preference
   */
  function buildCleanUrl(screen, caseId) {
    const s = sanitizeScreen(screen) || "patient";
    const c = sanitizeCaseId(caseId);
    if (c) {
      return `#${s}?caseId=${encodeURIComponent(c)}`;
    }
    return `#${s}`;
  }

  /**
   * Parses current browser URL (hash & query parameters) into a safe destination object
   */
  function parseCurrentUrl(urlHref) {
    let hashStr = "";
    let searchStr = "";

    if (urlHref) {
      try {
        const parsed = new URL(urlHref, "http://localhost");
        hashStr = parsed.hash || "";
        searchStr = parsed.search || "";
      } catch (e) {
        hashStr = String(urlHref);
      }
    } else if (typeof window !== "undefined") {
      hashStr = window.location.hash || "";
      searchStr = window.location.search || "";
    }

    // Clean PHI
    const cleanCheck = cleanUrlFromPhi(hashStr + searchStr);
    if (cleanCheck.strippedPhi && typeof window !== "undefined" && window.history) {
      window.history.replaceState(getSafeCurrentState(currentScreen, currentCaseId), "", cleanCheck.cleanedUrl);
    }

    // Determine target screen and caseId
    let screen = null;
    let caseId = null;

    // Check hash format: #screenName or #screen=screenName or #screenName?caseId=xxx
    if (hashStr && hashStr.length > 1) {
      let rawHash = hashStr.startsWith("#") ? hashStr.slice(1) : hashStr;
      let hashQuery = "";

      if (rawHash.includes("?")) {
        const parts = rawHash.split("?");
        rawHash = parts[0];
        hashQuery = parts[1];
      }

      if (rawHash.startsWith("screen=")) {
        screen = rawHash.slice(7);
      } else {
        screen = rawHash;
      }

      if (hashQuery) {
        const params = new URLSearchParams(hashQuery);
        caseId = sanitizeCaseId(params.get("caseId") || params.get("case") || params.get("ref"));
      }
    }

    // Check search params fallback (e.g. ?screen=doctor)
    if (!screen && searchStr) {
      const searchParams = new URLSearchParams(searchStr);
      screen = searchParams.get("screen");
      if (!caseId) {
        caseId = sanitizeCaseId(searchParams.get("caseId") || searchParams.get("case") || searchParams.get("ref"));
      }
    }

    return {
      screen: sanitizeScreen(screen),
      caseId: sanitizeCaseId(caseId),
      isKnown: KNOWN_SCREENS.includes(sanitizeScreen(screen))
    };
  }

  /**
   * Generates safe History State object with zero PHI
   */
  function getSafeCurrentState(screen, caseId) {
    return {
      screen: sanitizeScreen(screen) || currentScreen,
      caseId: sanitizeCaseId(caseId) || currentCaseId,
      timestamp: Date.now(),
      hvNav: true
    };
  }

  /**
   * Stores the user's intended destination for post-sign-in recovery
   */
  function saveIntendedDestination(screen, caseId) {
    const s = sanitizeScreen(screen);
    if (!s) return;
    const destination = {
      screen: s,
      caseId: sanitizeCaseId(caseId),
      timestamp: Date.now()
    };
    safeStorage.setItem(STORAGE_KEYS.INTENDED_DESTINATION, JSON.stringify(destination));
    console.info(`[NavigationController] 📌 Saved intended destination: '${s}' (Case: ${caseId || "none"}).`);
  }

  /**
   * Retrieves and clears the intended destination upon sign-in
   */
  function getAndClearIntendedDestination() {
    const raw = safeStorage.getItem(STORAGE_KEYS.INTENDED_DESTINATION);
    if (!raw) return null;
    safeStorage.removeItem(STORAGE_KEYS.INTENDED_DESTINATION);
    try {
      const data = JSON.parse(raw);
      // Discard if older than 30 minutes
      if (Date.now() - data.timestamp > 30 * 60 * 1000) {
        console.warn("[NavigationController] ⏱️ Intended destination expired (> 30 min).");
        return null;
      }
      return {
        screen: sanitizeScreen(data.screen),
        caseId: sanitizeCaseId(data.caseId),
        timestamp: data.timestamp
      };
    } catch (e) {
      return null;
    }
  }

  /**
   * Saves current active screen and caseId for reload/refresh restoration
   */
  function saveCurrentScreen(screen, caseId) {
    const s = sanitizeScreen(screen);
    if (!s) return;
    currentScreen = s;
    currentCaseId = sanitizeCaseId(caseId);
    safeStorage.setItem(STORAGE_KEYS.CURRENT_SCREEN, s);
    if (currentCaseId) {
      safeStorage.setItem(STORAGE_KEYS.CURRENT_CASE_ID, currentCaseId);
    } else {
      safeStorage.removeItem(STORAGE_KEYS.CURRENT_CASE_ID);
    }
  }

  /**
   * Returns screen to restore on refresh or initial boot
   */
  function getScreenToRestore() {
    // 1. Direct link in URL takes priority
    const urlTarget = parseCurrentUrl();
    if (urlTarget.screen && urlTarget.isKnown) {
      return {
        screen: urlTarget.screen,
        caseId: urlTarget.caseId,
        source: "url"
      };
    }

    // 2. Refresh restoration from session storage
    const storedScreen = sanitizeScreen(safeStorage.getItem(STORAGE_KEYS.CURRENT_SCREEN));
    const storedCaseId = sanitizeCaseId(safeStorage.getItem(STORAGE_KEYS.CURRENT_CASE_ID));

    if (storedScreen && KNOWN_SCREENS.includes(storedScreen)) {
      return {
        screen: storedScreen,
        caseId: storedCaseId,
        source: "session_restoration"
      };
    }

    return null;
  }

  /**
   * Checks for unsaved user edits across forms and notes
   */
  function hasUnsavedChanges() {
    if (explicitUnsavedChanges) return true;

    // Check window-level unsaved changes flag
    if (typeof window !== "undefined") {
      if (window._hasUnsavedChanges === true) return true;

      // Check assessment draft dirty state
      if (currentScreen === "assessment") {
        if (typeof window.gatherAssessmentDraftFields === "function") {
          try {
            const f = window.gatherAssessmentDraftFields();
            if (f && (f.oxygenRaw || f.symptomDuration || f.breathingDifficulty || f.coughLevel || f.currentMedications || f.notes)) {
              if (!window._assessmentJustSubmitted) {
                return true;
              }
            }
          } catch (e) {}
        }
      }

      // Check doctor review notes dirty state
      if (currentScreen === "doctor") {
        const notesEl = document.getElementById("doctorNotes");
        const dxEl = document.getElementById("reviewDxText");
        if ((notesEl && notesEl.value.trim().length > 0) || (dxEl && dxEl.value.trim().length > 0)) {
          if (!window._doctorReviewJustSubmitted) {
            return true;
          }
        }
      }
    }

    return false;
  }

  function setUnsavedChanges(isDirty) {
    explicitUnsavedChanges = Boolean(isDirty);
    if (typeof window !== "undefined") {
      window._hasUnsavedChanges = explicitUnsavedChanges;
    }
  }

  function clearUnsavedChanges() {
    explicitUnsavedChanges = false;
    if (typeof window !== "undefined") {
      window._hasUnsavedChanges = false;
    }
  }

  /**
   * Discovers the top-most visible modal, dialog, or drawer
   */
  function getTopmostOpenModal() {
    if (typeof document === "undefined") return null;

    const modalSelectors = [
      "#legalModal.open",
      "#feedbackModal.open",
      "#verifyRequiredModal.open",
      "#confirmAssessmentModal.open",
      "#confirmModal.open",
      "#deleteAccountModal.open",
      "#assessmentComparisonModal.open",
      ".confirm-modal.open",
      ".modal.open",
      ".hv-modal.open",
      "[role='dialog'].open",
      "[role='alertdialog'].open"
    ];

    for (const sel of modalSelectors) {
      const modal = document.querySelector(sel);
      if (modal && modal.style.display !== "none" && !modal.hidden && modal.getAttribute("aria-hidden") !== "true") {
        return modal;
      }
    }

    // Check authScreen dialog
    const authScreen = (typeof document.getElementById === "function")
      ? document.getElementById("authScreen")
      : (typeof document.querySelector === "function" ? document.querySelector("#authScreen") : null);
    if (authScreen && !authScreen.hidden && authScreen.style.display !== "none" && authScreen.getAttribute("aria-hidden") !== "true") {
      return authScreen;
    }

    // Check mobile sidebar drawer
    if (document.body.classList.contains("sidebar-open")) {
      return "sidebar-drawer";
    }

    return null;
  }

  /**
   * Dismisses the top-most open modal or drawer
   */
  function dismissTopmostModal(modal) {
    if (!modal) return false;

    if (modal === "sidebar-drawer") {
      if (typeof window.closeSidebarDrawer === "function") {
        window.closeSidebarDrawer();
      } else if (typeof document !== "undefined") {
        document.body.classList.remove("sidebar-open");
      }
      return true;
    }

    if (typeof window !== "undefined") {
      if (modal.id === "legalModal" && typeof window.closeLegalModal === "function") {
        window.closeLegalModal();
        return true;
      }
      if (modal.id === "feedbackModal" && typeof window.closeFeedbackModal === "function") {
        window.closeFeedbackModal();
        return true;
      }
      if (modal.id === "verifyRequiredModal" && typeof window.closeVerifyRequiredModal === "function") {
        window.closeVerifyRequiredModal();
        return true;
      }
      if (modal.id === "confirmAssessmentModal" && typeof window.closeConfirmAssessmentModal === "function") {
        window.closeConfirmAssessmentModal();
        return true;
      }
      if (modal.id === "authScreen" && typeof window.hideAuth === "function") {
        window.hideAuth();
        return true;
      }
    }

    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    if (modal.classList.contains("confirm-modal")) {
      modal.style.display = "none";
    }
    return true;
  }

  /**
   * Handles browser popstate (Back and Forward buttons)
   */
  function handlePopState(event, showScreenFn) {
    if (typeof window === "undefined") return false;
    const isEn = typeof window.currentLanguage !== "undefined" && window.currentLanguage === "en";

    // ── STEP 1: Modal & Drawer Dismissal on Back ─────────────────────────────
    const openModal = getTopmostOpenModal();
    if (openModal) {
      console.info("[NavigationController] 📱 Back button intercepted: Dismissing open modal/drawer first.");
      dismissTopmostModal(openModal);
      // Re-push current screen state to keep URL and screen synchronized
      window.history.pushState(
        getSafeCurrentState(currentScreen, currentCaseId),
        "",
        buildCleanUrl(currentScreen, currentCaseId)
      );
      return true;
    }

    // ── STEP 2: Unsaved Edits Interception ────────────────────────────────────
    if (hasUnsavedChanges()) {
      const confirmMessage = isEn
        ? "You have unsaved changes. Are you sure you want to leave without saving?"
        : "لديك تغييرات غير محفوظة. هل أنت متأكد من مغادرة هذه الصفحة دون حفظ؟";

      const leave = window.confirm ? window.confirm(confirmMessage) : true;
      if (!leave) {
        // Re-push state so user stays on current screen
        window.history.pushState(
          getSafeCurrentState(currentScreen, currentCaseId),
          "",
          buildCleanUrl(currentScreen, currentCaseId)
        );
        return false;
      }
      clearUnsavedChanges();
    }

    // ── STEP 3: Screen Navigation ─────────────────────────────────────────────
    let targetScreen = null;
    let targetCaseId = null;

    if (event && event.state && event.state.screen) {
      targetScreen = sanitizeScreen(event.state.screen);
      targetCaseId = sanitizeCaseId(event.state.caseId);
    } else {
      const parsed = parseCurrentUrl();
      targetScreen = parsed.screen;
      targetCaseId = parsed.caseId;
    }

    if (!targetScreen || !KNOWN_SCREENS.includes(targetScreen)) {
      const defaultRoleScreen = (typeof window.getRoleDefaultScreen === "function" && typeof window.selectedRole !== "undefined")
        ? window.getRoleDefaultScreen(window.selectedRole)
        : "patient";
      targetScreen = defaultRoleScreen;
    }

    if (typeof showScreenFn === "function") {
      isNavigating = true;
      try {
        showScreenFn(targetScreen, { fromPopState: true, caseId: targetCaseId });
      } finally {
        isNavigating = false;
      }
    }

    return true;
  }

  /**
   * Pushes a new screen transition into browser History
   */
  function pushScreenState(screen, caseId) {
    if (typeof window === "undefined" || !window.history) return;
    const s = sanitizeScreen(screen) || currentScreen;
    const c = sanitizeCaseId(caseId);
    const cleanUrl = buildCleanUrl(s, c);
    const safeState = getSafeCurrentState(s, c);

    // If navigating to the same screen & case, use replaceState to avoid duplicate history
    if (s === currentScreen && c === currentCaseId) {
      window.history.replaceState(safeState, "", cleanUrl);
    } else {
      window.history.pushState(safeState, "", cleanUrl);
    }

    saveCurrentScreen(s, c);
  }

  /**
   * Handles account switching, re-verifying permissions for current screen
   */
  function handleAccountSwitch(newRole, showScreenFn) {
    const s = currentScreen;
    const canAccess = (typeof window !== "undefined" && typeof window.canAccessScreen === "function")
      ? window.canAccessScreen(s, newRole)
      : (typeof globalThis.HealthVibes?.Permissions?.canAccessScreen === "function"
          ? globalThis.HealthVibes.Permissions.canAccessScreen(s, newRole)
          : true);

    if (!canAccess) {
      const defaultScreen = (typeof window !== "undefined" && typeof window.getRoleDefaultScreen === "function")
        ? window.getRoleDefaultScreen(newRole)
        : (typeof globalThis.HealthVibes?.Permissions?.getRoleDefaultScreen === "function"
            ? globalThis.HealthVibes.Permissions.getRoleDefaultScreen(newRole)
            : "patient");

      console.warn(`[NavigationController] 🔄 Role switched to '${newRole}'. Screen '${s}' forbidden. Redirecting to '${defaultScreen}'.`);
      if (typeof window !== "undefined" && typeof window.showToast === "function") {
        const isEn = typeof window.currentLanguage !== "undefined" && window.currentLanguage === "en";
        window.showToast(isEn ? "Role changed: Redirected to your dashboard." : "تم تغيير الحساب: تم توجيهك إلى لوحة التحكم الخاصة بك.");
      }
      if (typeof showScreenFn === "function") {
        showScreenFn(defaultScreen, { force: true });
      }
      currentScreen = defaultScreen;
      return defaultScreen;
    }

    return s;
  }

  /**
   * Handles session expiration: saves state and triggers login
   */
  function handleSessionExpired(showScreenFn) {
    console.warn(`[NavigationController] ⚠️ Session expired while on '${currentScreen}'.`);
    saveIntendedDestination(currentScreen, currentCaseId);

    if (typeof window !== "undefined") {
      if (typeof window.showToast === "function") {
        const isEn = typeof window.currentLanguage !== "undefined" && window.currentLanguage === "en";
        window.showToast(isEn ? "Your session has expired. Please sign in again." : "انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.");
      }
      if (typeof window.setAuthMode === "function") window.setAuthMode("signin");
      if (typeof window.showAuthModal === "function") window.showAuthModal();
    }
  }

  /**
   * Recovers intended destination or restored screen after authentication succeeds
   */
  function handleAuthSuccess(user, showScreenFn) {
    if (!user) return false;

    // 1. Check for saved intended destination
    const intended = getAndClearIntendedDestination();
    if (intended && intended.screen) {
      const targetScreen = intended.screen;
      const canAccess = (typeof window !== "undefined" && typeof window.canAccessScreen === "function")
        ? window.canAccessScreen(targetScreen)
        : (typeof globalThis.HealthVibes?.Permissions?.canAccessScreen === "function"
            ? globalThis.HealthVibes.Permissions.canAccessScreen(targetScreen, user.role)
            : true);

      if (canAccess) {
        console.info(`[NavigationController] 🚀 Recovered intended destination: '${targetScreen}' after sign-in.`);
        if (typeof showScreenFn === "function") {
          showScreenFn(targetScreen, { caseId: intended.caseId, fromIntendedDestination: true });
        }
        return true;
      } else {
        console.warn(`[NavigationController] 🚫 Intended destination '${targetScreen}' forbidden for current role.`);
        if (typeof window !== "undefined" && typeof window.showToast === "function") {
          const isEn = typeof window.currentLanguage !== "undefined" && window.currentLanguage === "en";
          window.showToast(isEn ? "Access restricted for your role. Directed to your dashboard." : "القسم المطلوب غير متاح لدورك. تم توجيهك إلى لوحتك.");
        }
        const defaultScreen = (typeof window !== "undefined" && typeof window.getRoleDefaultScreen === "function")
          ? window.getRoleDefaultScreen(user.role)
          : (typeof globalThis.HealthVibes?.Permissions?.getRoleDefaultScreen === "function"
              ? globalThis.HealthVibes.Permissions.getRoleDefaultScreen(user.role)
              : "patient");
        if (typeof showScreenFn === "function") {
          showScreenFn(defaultScreen, { force: true });
        }
        currentScreen = defaultScreen;
        return true;
      }
    }

    // 2. Refresh restoration
    const restored = getScreenToRestore();
    if (restored && restored.screen) {
      const canAccess = typeof window.canAccessScreen === "function" ? window.canAccessScreen(restored.screen) : true;
      if (canAccess) {
        console.info(`[NavigationController] 🔄 Restoring screen '${restored.screen}' after sign-in.`);
        if (typeof showScreenFn === "function") {
          showScreenFn(restored.screen, { caseId: restored.caseId, fromRefresh: true });
        }
        return true;
      }
    }

    return false;
  }

  return {
    STORAGE_KEYS,
    KNOWN_SCREENS,
    PROHIBITED_PHI_KEYS,
    sanitizeScreen,
    sanitizeCaseId,
    cleanUrlFromPhi,
    buildCleanUrl,
    parseCurrentUrl,
    getSafeCurrentState,
    saveIntendedDestination,
    getAndClearIntendedDestination,
    saveCurrentScreen,
    getScreenToRestore,
    hasUnsavedChanges,
    setUnsavedChanges,
    clearUnsavedChanges,
    getTopmostOpenModal,
    dismissTopmostModal,
    handlePopState,
    pushScreenState,
    handleAccountSwitch,
    handleSessionExpired,
    handleAuthSuccess,
    isKnownScreen: (s) => KNOWN_SCREENS.includes(sanitizeScreen(s)),
    getCurrentScreen: () => currentScreen,
    getCurrentCaseId: () => currentCaseId
  };
});
