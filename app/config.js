/**
 * Health Vibe AI - Environment Configuration Engine
 * Isolates Development, Demo, Staging, and Production Firebase/API targets.
 */

(function () {
  const PROD_PROJECT_ID = "health-vibes-a4b3b";
  const STAGING_PROJECT_ID = "health-vibes-staging";
  const DEMO_PROJECT_ID = "health-vibes-demo";
  const DEV_PROJECT_ID = "health-vibes-dev";
  const LOCAL_HOSTS = ["localhost", "127.0.0.1", "0.0.0.0", ""];
  const CANONICAL_ORIGIN = "https://healthvibes.app";
  const PRODUCTION_HOSTS = ["healthvibes.app", "app.healthvibes.app", "healthvibe.ai", "app.healthvibe.ai", "health-vibes-a4b3b.web.app", "health-vibes-a4b3b.firebaseapp.com"];
  const STAGING_HOSTS = ["staging.healthvibes.app", "staging.healthvibe.ai", "health-vibes-staging.web.app", "health-vibes-staging.firebaseapp.com"];
  const DEMO_HOSTS = ["demo.healthvibes.app", "demo.healthvibe.ai", "health-vibes-demo.web.app", "health-vibes-demo.firebaseapp.com"];

  // Live Production Firebase Project Configuration
  const PROD_FIREBASE = {
    apiKey: "AIzaSyANyIglmiKcdM0I2EKkjPhzMjKR58o8BRM",
    authDomain: "health-vibes-a4b3b.firebaseapp.com",
    projectId: PROD_PROJECT_ID,
    storageBucket: "health-vibes-a4b3b.firebasestorage.app",
    messagingSenderId: "21682568356",
    appId: "1:21682568356:web:d38947f11647fdfef13a31",
    measurementId: "G-FSHSN2XB4L"
  };

  // Dedicated Staging Firebase Project (replace placeholders with real Firebase Console keys)
  const STAGING_FIREBASE = {
    apiKey: "STAGING_FIREBASE_API_KEY",
    authDomain: `${STAGING_PROJECT_ID}.firebaseapp.com`,
    projectId: STAGING_PROJECT_ID,
    storageBucket: `${STAGING_PROJECT_ID}.firebasestorage.app`,
    messagingSenderId: "STAGING_MESSAGING_SENDER_ID",
    appId: "STAGING_FIREBASE_APP_ID",
    measurementId: "STAGING_MEASUREMENT_ID"
  };

  // Dedicated Demo Firebase Project — strictly isolated from Production (replace placeholders with real Firebase Console keys)
  const DEMO_FIREBASE = {
    apiKey: "DEMO_FIREBASE_API_KEY",
    authDomain: `${DEMO_PROJECT_ID}.firebaseapp.com`,
    projectId: DEMO_PROJECT_ID,
    storageBucket: `${DEMO_PROJECT_ID}.firebasestorage.app`,
    messagingSenderId: "DEMO_MESSAGING_SENDER_ID",
    appId: "DEMO_FIREBASE_APP_ID",
    measurementId: "DEMO_MEASUREMENT_ID"
  };

  // Development must use local emulators or a non-production Firebase project (replace placeholders with real Firebase Console keys).
  const DEV_FIREBASE = {
    apiKey: "DEV_FIREBASE_API_KEY",
    authDomain: `${DEV_PROJECT_ID}.firebaseapp.com`,
    projectId: DEV_PROJECT_ID,
    storageBucket: `${DEV_PROJECT_ID}.firebasestorage.app`,
    messagingSenderId: "DEV_MESSAGING_SENDER_ID",
    appId: "DEV_FIREBASE_APP_ID",
    measurementId: "DEV_MEASUREMENT_ID"
  };

  function hasPlaceholderFirebaseConfig(firebaseCfg) {
    if (!firebaseCfg || typeof firebaseCfg !== "object") return true;
    const key = String(firebaseCfg.apiKey || "").trim();
    const appId = String(firebaseCfg.appId || "").trim();
    const senderId = String(firebaseCfg.messagingSenderId || "").trim();
    return (
      !key ||
      !appId ||
      !senderId ||
      /^(DEV|DEMO|STAGING|YOUR)_/i.test(key) ||
      /^(DEV|DEMO|STAGING|YOUR)_/i.test(appId) ||
      /^(DEV|DEMO|STAGING|YOUR)_/i.test(senderId)
    );
  }

  const ENVIRONMENTS = {
    development: {
      name: "development",
      label: "Development (بيئة التطوير)",
      badge: "🛠️ DEV",
      apiBaseUrl: "http://localhost:4000",
      allowDemoSeed: true,
      debug: true,
      emulators: {
        enabled: true,
        authUrl: "http://localhost:9099",
        firestoreHost: "localhost",
        firestorePort: 8080,
        storageHost: "localhost",
        storagePort: 9199
      },
      appCheck: {
        provider: "debug",
        debugToken: "healthvibe-dev-debug-token",
        isTokenAutoRefreshEnabled: true
      },
      firebase: DEV_FIREBASE
    },
    demo: {
      name: "demo",
      label: "Demo (البيئة التجريبية المعزولة)",
      badge: "DEMO",
      apiBaseUrl: "http://localhost:4000",
      allowDemoSeed: true,
      debug: true,
      emulators: {
        enabled: true,
        authUrl: "http://localhost:9099",
        firestoreHost: "localhost",
        firestorePort: 8080,
        storageHost: "localhost",
        storagePort: 9199
      },
      appCheck: {
        provider: "debug",
        debugToken: "healthvibe-demo-debug-token",
        isTokenAutoRefreshEnabled: true
      },
      firebase: DEMO_FIREBASE
    },
    staging: {
      name: "staging",
      label: "Staging (بيئة ما قبل الإنتاج)",
      badge: "STAGING",
      apiBaseUrl: "https://staging.healthvibes.app",
      allowDemoSeed: false,
      debug: true,
      emulators: {
        enabled: false
      },
      appCheck: {
        provider: "recaptcha-v3",
        siteKey: "STAGING_RECAPTCHA_SITE_KEY",
        isTokenAutoRefreshEnabled: true
      },
      firebase: STAGING_FIREBASE
    },
    production: {
      name: "production",
      label: "Production (البيئة التشغيلية)",
      badge: null,
      apiBaseUrl: "",
      allowDemoSeed: false,
      debug: false,
      emulators: {
        enabled: false
      },
      appCheck: {
        provider: "recaptcha-v3",
        siteKey: "6LcHealthVibesProductionSiteKeyConfigured",
        isTokenAutoRefreshEnabled: true
      },
      firebase: PROD_FIREBASE
    }
  };

  // Determine active environment
  function resolveEnvironment() {
    if (typeof window === "undefined") return "production";

    const hostname = ((window.location && window.location.hostname) || "").toLowerCase();
    const isLocalHost = LOCAL_HOSTS.includes(hostname) || hostname.endsWith(".local");
    const isProductionHost = PRODUCTION_HOSTS.includes(hostname);
    const isStagingHost = STAGING_HOSTS.includes(hostname);
    const isDemoHost = DEMO_HOSTS.includes(hostname);

    if (isProductionHost) return "production";
    if (isStagingHost) return "staging";
    if (isDemoHost) return "demo";

    // Query and localStorage overrides are available only outside production hosts.
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const queryEnv = (urlParams.get("env") || "").toLowerCase().trim();
      if (queryEnv === "development" || queryEnv === "dev") return "development";
      if (queryEnv === "demo") return "demo";
      if (queryEnv === "staging" || queryEnv === "stage") return "staging";
      if (queryEnv === "production" || queryEnv === "prod") return "production";
    } catch (e) {}

    try {
      const stored = (localStorage.getItem("HV_ENVIRONMENT") || "").toLowerCase().trim();
      if (stored === "development" || stored === "demo" || stored === "staging" || stored === "production") return stored;
    } catch (e) {}

    if (isLocalHost) return "development";

    return "production";
  }

  const activeEnvName = resolveEnvironment();
  const activeConfig = ENVIRONMENTS[activeEnvName] || ENVIRONMENTS.production;

  function validateEnvironmentConfig(config) {
    const env = config && config.name;
    const projectId = config && config.firebase && config.firebase.projectId;
    const usingEmulators = Boolean(config && config.emulators && config.emulators.enabled);
    const expectedMap = {
      development: DEV_PROJECT_ID,
      demo: DEMO_PROJECT_ID,
      staging: STAGING_PROJECT_ID,
      production: PROD_PROJECT_ID
    };
    const expected = expectedMap[env];
    const configuredIds = Object.values(expectedMap);
    if (new Set(configuredIds).size !== configuredIds.length) {
      throw new Error("[Health Vibe AI] CRITICAL: development, demo, staging, and production must each use a distinct Firebase projectId.");
    }

    const appCheck = (config && config.appCheck) || {};
    const appCheckProvider = String(appCheck.provider || "").trim();
    const appCheckSiteKey = String(appCheck.siteKey || "").trim();
    const appCheckDebugToken = String(appCheck.debugToken || "").trim();
    const RECAPTCHA_TEST_SITE_KEY = "6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI";

    if (!expected) {
      throw new Error(`[Health Vibe AI] Unknown environment: ${env}.`);
    }
    if (!projectId) {
      throw new Error(`[Health Vibe AI] Missing Firebase projectId for ${env}.`);
    }
    if (env === "development" || env === "demo") {
      if (appCheckProvider !== "debug" || !appCheckDebugToken) {
        throw new Error(`[Health Vibe AI] ${env} App Check requires the debug provider and a configured debug token.`);
      }
    } else {
      if (appCheckProvider !== "recaptcha-v3" || !appCheckSiteKey) {
        throw new Error(`[Health Vibe AI] ${env} App Check requires the recaptcha-v3 provider and a configured site key.`);
      }
    }
    if (env === "demo" && projectId === PROD_PROJECT_ID) {
      throw new Error(`[Health Vibe AI] CRITICAL: Demo environment cannot connect to the production Firebase project (${PROD_PROJECT_ID}).`);
    }
    if (env === "demo" && projectId !== DEMO_PROJECT_ID) {
      throw new Error(`[Health Vibe AI] Demo must use Firebase project ${DEMO_PROJECT_ID}; got ${projectId}.`);
    }
    if (env === "development" && projectId === PROD_PROJECT_ID && !usingEmulators) {
      throw new Error("[Health Vibe AI] Development cannot connect to the production Firebase project without emulators.");
    }
    if (env === "staging" && projectId !== STAGING_PROJECT_ID) {
      throw new Error(`[Health Vibe AI] Staging must use Firebase project ${STAGING_PROJECT_ID}; got ${projectId}.`);
    }
    if (env === "production") {
      if (projectId !== PROD_PROJECT_ID) {
        throw new Error(`[Health Vibe AI] Production must use Firebase project ${PROD_PROJECT_ID}; got ${projectId}.`);
      }
      if (usingEmulators || config.allowDemoSeed === true || config.debug === true) {
        throw new Error("[Health Vibe AI] Production cannot enable emulators, demo seeding, or debug mode.");
      }
      if (appCheckSiteKey === RECAPTCHA_TEST_SITE_KEY) {
        throw new Error("[Health Vibe AI] Production App Check cannot use the public reCAPTCHA test site key.");
      }
    }
    config.expectedFirebaseProjectId = expected;
  }

  validateEnvironmentConfig(activeConfig);

  const isPlaceholderConfig = hasPlaceholderFirebaseConfig(activeConfig.firebase);
  if (isPlaceholderConfig && activeEnvName !== "production" && typeof console !== "undefined" && typeof console.warn === "function") {
    console.warn(`[Health Vibe AI] ${activeEnvName} is using placeholder Firebase credentials for project "${activeConfig.firebase.projectId}". Replace them with real keys from Firebase Console before connecting to live ${activeEnvName} services.`);
  }

  const ADMIN_ACCESS = {
    revokedVerificationEmails: [
      "devilunderurwater@gmail.com"
    ],
    ownerEmails: [
      "mennamahmoudtawfik281@gmail.com",
      "mohammedabdelrouf85@gmail.com",
      "sondoselbehery287@gmail.com",
      "badr46694@gmail.com"
    ]
  };

  // Check emulator toggle via URL param or localStorage in dev/demo only.
  if (typeof window !== "undefined" && (activeEnvName === "development" || activeEnvName === "demo")) {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("emulator") === "false" || urlParams.get("emulators") === "false" || localStorage.getItem("HV_USE_EMULATORS") === "false") {
        activeConfig.emulators.enabled = false;
      }
      if (urlParams.get("emulator") === "true" || urlParams.get("emulators") === "true" || localStorage.getItem("HV_USE_EMULATORS") === "true") {
        activeConfig.emulators.enabled = true;
      }
    } catch (e) {}
    validateEnvironmentConfig(activeConfig);
  }

  // Official Support / Sales Contact (single source of truth; null hides WhatsApp buttons)
  const SUPPORT_CONTACT = {
    whatsappNumber: null,
    displayPhone: null
  };

  function getOfficialWhatsAppUrl(message) {
    const raw = String((SUPPORT_CONTACT && SUPPORT_CONTACT.whatsappNumber) || "").replace(/\D+/g, "");
    const placeholderNumbers = ["201000000000", "201009876543", "201001234567"];
    if (!raw || raw.length < 10 || placeholderNumbers.includes(raw)) {
      return null;
    }
    const base = `https://wa.me/${raw}`;
    return message ? `${base}?text=${encodeURIComponent(String(message))}` : base;
  }

  // Construct global config object (100% backward compatible top-level fields)
  const CONFIG = {
    // Active environment properties
    environment: activeConfig.name,
    siteOrigin: CANONICAL_ORIGIN,
    apiBaseUrl: activeConfig.apiBaseUrl,
    allowDemoSeed: activeConfig.allowDemoSeed,
    debug: activeConfig.debug,
    emulators: activeConfig.emulators,
    appCheck: activeConfig.appCheck,
    adminAccess: ADMIN_ACCESS,
    supportContact: SUPPORT_CONTACT,
    getOfficialWhatsAppUrl,
    firebase: activeConfig.firebase,
    expectedFirebaseProjectId: activeConfig.expectedFirebaseProjectId,
    isPlaceholderFirebaseConfig: isPlaceholderConfig,
    validateEnvironmentConfig,

    // Environment dictionary & details
    current: activeConfig,
    environments: ENVIRONMENTS,

    // Environment helpers
    isDevelopment: () => CONFIG.environment === "development",
    isDemo: () => CONFIG.environment === "demo",
    isStaging: () => CONFIG.environment === "staging",
    isProduction: () => CONFIG.environment === "production",

    // Environment Switchers
    setEnvironment(envName) {
      if (!["development", "demo", "staging", "production"].includes(envName)) {
        throw new Error("Invalid environment: must be 'development', 'demo', 'staging', or 'production'");
      }
      try {
        const host = ((window.location && window.location.hostname) || "").toLowerCase();
        if (PRODUCTION_HOSTS.includes(host)) {
          throw new Error("Production hosts do not allow runtime environment switching.");
        }
        localStorage.setItem("HV_ENVIRONMENT", envName);
        console.log(`[Health Vibe AI] Environment switched to ${envName}. Reloading...`);
        window.location.reload();
      } catch (e) {
        console.warn("Could not save environment preference:", e);
      }
    },

    resetToDefault() {
      try {
        localStorage.removeItem("HV_ENVIRONMENT");
        localStorage.removeItem("HV_USE_EMULATORS");
        window.location.reload();
      } catch (e) {}
    },

    toggleEmulators(enable) {
      try {
        if (CONFIG.environment !== "development" && CONFIG.environment !== "demo") {
          throw new Error("Firebase emulators can only be toggled in development or demo.");
        }
        localStorage.setItem("HV_USE_EMULATORS", enable ? "true" : "false");
        window.location.reload();
      } catch (e) {}
    }
  };

  if (typeof window !== "undefined") {
    window.HEALTH_VIBE_CONFIG = CONFIG;
    window.HEALTH_VIBE_SITE_ORIGIN = CANONICAL_ORIGIN;
    window.getOfficialWhatsAppUrl = getOfficialWhatsAppUrl;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = CONFIG;
  }
})();
