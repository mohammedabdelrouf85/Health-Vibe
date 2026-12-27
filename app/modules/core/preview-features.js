/**
 * Health Vibe AI - Preview feature gate
 *
 * Some merged screens still run on sample data or have no storage behind them.
 * They stay available in the demo session, and are hidden for real accounts so
 * that nobody sees invented results or believes a file was sent when it was not.
 * The hidden panels and buttons are listed in styles.css under .hv-preview-only.
 * Remove an entry in both places once a feature has real data end to end.
 */
(function (global) {
  "use strict";

  if (!global.HealthVibes) global.HealthVibes = {};

  // Global functions that open a preview-only feature.
  const PREVIEW_ACTIONS = [
    "openChestRadiologyStudio",
    "openMedicationCaptureStudio",
    "openMedicationRemindersStudio",
    "openScheduledReassessmentWizard",
    "openAmwellSecureVault"
  ];

  function isEnabled() {
    if (global._isDemoSession === true) return true;
    const config = global.HEALTH_VIBE_CONFIG;
    return Boolean(config && typeof config.isDemo === "function" && config.isDemo());
  }

  function notifyUnavailable() {
    if (typeof global.showToast !== "function") return;
    const isEn = typeof document !== "undefined" && document.documentElement.lang === "en";
    global.showToast(isEn ? "This feature is not available yet." : "الخاصية دي لسه مش متاحة.");
  }

  function sync() {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("hv-preview-enabled", isEnabled());
  }

  function guardActions() {
    PREVIEW_ACTIONS.forEach((name) => {
      const original = global[name];
      if (typeof original !== "function" || original.__previewGuard) return;
      const guarded = function (...args) {
        if (!isEnabled()) {
          notifyUnavailable();
          return undefined;
        }
        return original.apply(this, args);
      };
      guarded.__previewGuard = true;
      global[name] = guarded;
    });
  }

  function isClinicalModuleAllowed(moduleKey) {
    if (isEnabled()) return true;
    const ct = global.HealthVibes && global.HealthVibes.ClinicalThresholds;
    if (!ct || typeof ct.isModuleClinicallyApproved !== "function") return false;
    return ct.isModuleClinicallyApproved(moduleKey);
  }

  function init() {
    guardActions();
    sync();
  }

  global.HealthVibes.PreviewFeatures = { isEnabled, isClinicalModuleAllowed, sync, init, notifyUnavailable, PREVIEW_ACTIONS };

  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
