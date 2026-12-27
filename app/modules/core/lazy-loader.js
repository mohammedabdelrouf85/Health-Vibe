/**
 * Health Vibe AI - On-Demand Screen Module Loader
 *
 * Defers loading heavy feature scripts until their corresponding screen is
 * actually opened by the user, reducing initial landing/app payload size.
 */

(function (global) {
  "use strict";

  const loadedScripts = new Map();

  // Map screen names to scripts that should be lazy-loaded when the screen opens.
  const SCREEN_MODULE_MAP = {
    "doctor": ["./modules/doctor/doctor-ui.js?v=1.0"],
    "appointments": ["./modules/appointments/appointments-ui.js"],
    "report": ["./modules/reports/reports-ui.js?v=1.0"],
    "prescriptions": ["./modules/prescriptions/prescription-ui.js"],
    "assessment-comparison": ["./modules/assessment/assessment-comparison-ui.js"],
    "clinical-sandbox": [
      "./modules/core/clinical-sandbox-client.js?v=1.0",
      "./modules/doctor/clinical-sandbox-ui.js?v=1.0"
    ],
    "admin": [
      "./modules/admin/admin-service.js?v=1.0",
      "./modules/admin/admin-ui.js?v=1.0"
    ],
    "dev-workbench": ["./modules/admin/dev-workbench-ui.js?v=1.0"],
    "system-health": ["./modules/core/system-health-ui.js"],
    "backup-disaster-recovery": ["./modules/core/backup-ui.js"],
    "cloud-cost-monitoring": ["./modules/core/cost-monitoring-ui.js"],
    "dynamic-catalogs": ["./modules/core/catalogs-ui.js"],
    "translation-quality": ["./modules/core/translation-quality-ui.js"],
    "pilot-feedback": ["./modules/core/pilot-feedback-ui.js"]
  };

  // Map authenticated roles to scripts that should ONLY load after login for that role.
  // Unauthenticated visitors and patients NEVER download admin or doctor bundles.
  const ROLE_MODULE_MAP = {
    "patient": [],
    "doctor_pending": [],
    "support": [],
    "doctor": [
      "./modules/doctor/doctor-ui.js?v=1.0",
      "./modules/core/clinical-sandbox-client.js?v=1.0",
      "./modules/doctor/clinical-sandbox-ui.js?v=1.0",
      "./modules/reports/reports-ui.js?v=1.0"
    ],
    "doctor_verified": [
      "./modules/doctor/doctor-ui.js?v=1.0",
      "./modules/core/clinical-sandbox-client.js?v=1.0",
      "./modules/doctor/clinical-sandbox-ui.js?v=1.0",
      "./modules/reports/reports-ui.js?v=1.0"
    ],
    "clinic_admin": [
      "./modules/admin/admin-service.js?v=1.0",
      "./modules/admin/admin-ui.js?v=1.0",
      "./modules/admin/dev-workbench-ui.js?v=1.0",
      "./modules/doctor/doctor-ui.js?v=1.0",
      "./modules/core/clinical-sandbox-client.js?v=1.0",
      "./modules/doctor/clinical-sandbox-ui.js?v=1.0",
      "./modules/reports/reports-ui.js?v=1.0"
    ],
    "clinical_safety_officer": [
      "./modules/admin/admin-service.js?v=1.0",
      "./modules/admin/admin-ui.js?v=1.0",
      "./modules/admin/dev-workbench-ui.js?v=1.0",
      "./modules/doctor/doctor-ui.js?v=1.0",
      "./modules/core/clinical-sandbox-client.js?v=1.0",
      "./modules/doctor/clinical-sandbox-ui.js?v=1.0",
      "./modules/reports/reports-ui.js?v=1.0"
    ],
    "super_admin": [
      "./modules/admin/admin-service.js?v=1.0",
      "./modules/admin/admin-ui.js?v=1.0",
      "./modules/admin/dev-workbench-ui.js?v=1.0",
      "./modules/doctor/doctor-ui.js?v=1.0",
      "./modules/core/clinical-sandbox-client.js?v=1.0",
      "./modules/doctor/clinical-sandbox-ui.js?v=1.0",
      "./modules/reports/reports-ui.js?v=1.0"
    ]
  };

  function loadScriptOnce(src) {
    if (!src) return Promise.resolve(false);
    if (loadedScripts.has(src)) return loadedScripts.get(src);

    const promise = new Promise((resolve, reject) => {
      if (typeof document === "undefined") return resolve(false);

      const cleanTarget = String(src).split("?")[0];
      const existing = Array.from(document.querySelectorAll("script[src]"))
        .find((el) => String(el.getAttribute("src") || "").split("?")[0] === cleanTarget);
      if (existing) return resolve(true);

      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(true);
      script.onerror = (err) => {
        loadedScripts.delete(src);
        reject(new Error(`Failed to lazy-load module: ${src}`));
      };
      document.head.appendChild(script);
    });

    loadedScripts.set(src, promise);
    return promise;
  }

  async function ensureScreenModules(screenName) {
    const modules = SCREEN_MODULE_MAP[screenName];
    if (!Array.isArray(modules) || modules.length === 0) return [];
    return await Promise.allSettled(modules.map((src) => loadScriptOnce(src)));
  }

  async function ensureRoleModules(role) {
    if (!role) return [];
    const normalized = String(role).toLowerCase().trim();
    const modules = ROLE_MODULE_MAP[normalized];
    if (!Array.isArray(modules) || modules.length === 0) return [];
    return await Promise.allSettled(modules.map((src) => loadScriptOnce(src)));
  }

  function registerScreenModules(screenName, scriptUrls) {
    if (!screenName || !Array.isArray(scriptUrls)) return;
    SCREEN_MODULE_MAP[screenName] = scriptUrls.slice();
  }

  const api = {
    SCREEN_MODULE_MAP,
    ROLE_MODULE_MAP,
    loadScriptOnce,
    ensureScreenModules,
    ensureRoleModules,
    registerScreenModules
  };

  if (typeof global !== "undefined") {
    global.LazyModuleLoader = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
