/**
 * Health Vibe AI — Single Source of Truth for Clinical Thresholds
 *
 * IMPORTANT CLINICAL GOVERNANCE NOTE:
 * These threshold values are centralized here so every screen, service,
 * triage engine, and backend module classifies vital signs identically.
 * Final clinical cutoffs MUST be reviewed, approved, and signed off by a
 * licensed pulmonologist before live clinical deployment.
 *
 * Keep in sync with app/modules/core/clinical-thresholds.js (bundled separately
 * for Firebase Cloud Functions deployment).
 */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) {
    root.HealthVibes = root.HealthVibes || {};
    root.HealthVibes.ClinicalThresholds = api;
  }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  const VERSION = "clinical-thresholds-v1.0.0";
  const REVIEW_REQUIRED = true;

  // No module may be treated as clinically approved without a signed document, reviewer, and date.
  const CLINICAL_APPROVAL_STATUS = Object.freeze({
    respiratoryTriageRules: Object.freeze({ version: "1.0.0", approved: false, signedBy: null, signedAt: null, signedDoc: null }),
    respiratoryMlModel: Object.freeze({ version: "resp_rf_v2.0.0", approved: false, signedBy: null, signedAt: null, signedDoc: null }),
    spo2Thresholds: Object.freeze({ version: "1.0.0", approved: false, signedBy: null, signedAt: null, signedDoc: null }),
    clinicalAssistantGuardrails: Object.freeze({ version: "1.0.0", approved: false, signedBy: null, signedAt: null, signedDoc: null })
  });

  function isModuleClinicallyApproved(moduleKey) {
    const entry = CLINICAL_APPROVAL_STATUS[moduleKey];
    return Boolean(entry && entry.approved === true && entry.signedBy && entry.signedAt && entry.signedDoc);
  }

  const SPO2 = Object.freeze({
    minValid: 50,
    maxValid: 100,
    urgentBelow: 90,
    highBelow: 93
  });

  // What the patient is told while filling in the form. Wider than the triage tiers above on purpose: until a
  // pulmonologist signs the cutoffs, a borderline reading keeps its warning. The front page uses the same values.
  const PATIENT_SPO2_ALERT = Object.freeze({ criticalBelow: 92, moderateBelow: 95 });

  function parseSpo2(raw) {
    if (raw === null || raw === undefined || raw === "") return null;
    const n = Number(raw);
    if (!Number.isFinite(n)) return null;
    return n;
  }

  /**
   * Classifies an SpO2 reading using the single canonical thresholds.
   * @param {number|string|null|undefined} rawValue
   * @returns {{ valid: boolean, value: number|null, tier: "urgent"|"high"|"normal"|null, severity: "critical"|"moderate"|"normal"|null, isUrgent: boolean, isHigh: boolean, isNormal: boolean }}
   */
  function classifySpo2(rawValue) {
    const value = parseSpo2(rawValue);
    if (value === null || value < SPO2.minValid || value > SPO2.maxValid) {
      return {
        valid: false,
        value,
        tier: null,
        severity: null,
        isUrgent: false,
        isHigh: false,
        isNormal: false
      };
    }
    if (value < SPO2.urgentBelow) {
      return {
        valid: true,
        value,
        tier: "urgent",
        severity: "critical",
        isUrgent: true,
        isHigh: false,
        isNormal: false
      };
    }
    if (value < SPO2.highBelow) {
      return {
        valid: true,
        value,
        tier: "high",
        severity: "moderate",
        isUrgent: false,
        isHigh: true,
        isNormal: false
      };
    }
    return {
      valid: true,
      value,
      tier: "normal",
      severity: "normal",
      isUrgent: false,
      isHigh: false,
      isNormal: true
    };
  }

  /** @returns {"critical"|"moderate"|"normal"|null} the warning shown to the patient */
  function patientSpo2Alert(rawValue) {
    const { valid, value } = classifySpo2(rawValue);
    if (!valid) return null;
    if (value < PATIENT_SPO2_ALERT.criticalBelow) return "critical";
    return value < PATIENT_SPO2_ALERT.moderateBelow ? "moderate" : "normal";
  }

  return Object.freeze({
    VERSION,
    REVIEW_REQUIRED,
    CLINICAL_APPROVAL_STATUS,
    isModuleClinicallyApproved,
    SPO2,
    PATIENT_SPO2_ALERT,
    patientSpo2Alert,
    classifySpo2
  });
});
