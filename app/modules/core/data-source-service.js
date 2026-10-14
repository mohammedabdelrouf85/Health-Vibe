/**
 * Health Vibe AI - Client Data Source Audit & Relational Query Service
 * 
 * Client-side interface for auditing the 7 canonical clinical data sources,
 * validating queries before execution, enforcing relational foreign keys,
 * preserving provenance & timestamps, and displaying explicit empty/unavailable states.
 */

(function (global) {
  "use strict";

  const DATA_SOURCES = {
    PATIENT_PROFILES: "patient_profiles",
    ASSESSMENTS: "assessments",
    MEASUREMENTS: "measurements",
    APPOINTMENTS: "appointments",
    REPORTS: "reports",
    MEDICATIONS: "medications",
    ATTACHMENTS: "attachments",
    MEDICAL_HISTORY: "medical_history",
    DOCTOR_RECORDS: "doctor_records",
    CLINICS: "clinics",
    NOTIFICATIONS: "notifications",
    UPLOADED_DOCUMENTS: "uploaded_documents"
  };

  const PROVENANCE_SOURCES = {
    PATIENT_SELF_REPORTED: "patient_self_reported",
    CLINICIAN_MEASURED: "clinician_measured",
    DEVICE_SYNCED: "device_synced",
    OCR_EXTRACTED: "ocr_extracted",
    LAB_IMPORT: "lab_import",
    SYSTEM_CALCULATED: "system_calculated"
  };

  /**
   * Validates client query parameters before firing network requests.
   * Prevents cross-patient data leaks and unindexed queries.
   *
   * @param {string} sourceName
   * @param {object} params
   * @param {object} currentUser
   * @returns {{ isValid: boolean, error?: string, sanitizedParams?: object }}
   */
  function validateClientQuery(sourceName, params = {}, currentUser = null) {
    if (!Object.values(DATA_SOURCES).includes(sourceName)) {
      return { isValid: false, error: `Unknown data source '${sourceName}'.` };
    }

    if (!currentUser || !currentUser.uid) {
      return { isValid: false, error: "Authentication required to query data sources." };
    }

    const role = currentUser.role || "patient";
    const targetPatientId = params.patientId || params.userId;

    // Patient access check: can only query own records (except public doctor/clinic directories)
    if (role === "patient") {
      if (![DATA_SOURCES.DOCTOR_RECORDS, DATA_SOURCES.CLINICS].includes(sourceName)) {
        if (!targetPatientId || targetPatientId !== currentUser.uid) {
          return {
            isValid: false,
            error: "ACCESS_DENIED: Patients are strictly restricted to querying their own records."
          };
        }
      }
    }

    // Support role check: barred from clinical data sources
    if (role === "support" && [
      DATA_SOURCES.ASSESSMENTS,
      DATA_SOURCES.MEASUREMENTS,
      DATA_SOURCES.REPORTS,
      DATA_SOURCES.MEDICATIONS,
      DATA_SOURCES.ATTACHMENTS,
      DATA_SOURCES.MEDICAL_HISTORY,
      DATA_SOURCES.UPLOADED_DOCUMENTS
    ].includes(sourceName)) {
      return {
        isValid: false,
        error: "ACCESS_DENIED: Support role has no read access to clinical records."
      };
    }

    const sanitized = {
      sourceName,
      patientId: targetPatientId || currentUser.uid,
      limit: Math.min(Math.max(Number(params.limit) || 20, 1), 100),
      sortOrder: params.sortOrder === "asc" ? "asc" : "desc"
    };

    if (params.caseId) sanitized.caseId = String(params.caseId).trim();
    if (params.type) sanitized.type = String(params.type).trim();
    if (params.status) sanitized.status = String(params.status).trim();
    if (params.clinicId) sanitized.clinicId = String(params.clinicId).trim();

    return { isValid: true, sanitizedParams: sanitized };
  }

  /**
   * Generates a provenance object for a client-created observation.
   * @param {object} actor
   * @param {string} source
   * @param {object} [deviceMetadata]
   * @returns {object}
   */
  function createProvenanceRecord(actor = {}, source = PROVENANCE_SOURCES.PATIENT_SELF_REPORTED, deviceMetadata = null) {
    const now = new Date().toISOString();
    return {
      source: Object.values(PROVENANCE_SOURCES).includes(source) ? source : PROVENANCE_SOURCES.PATIENT_SELF_REPORTED,
      recordedAt: now,
      createdAt: now,
      updatedAt: now,
      createdBy: actor.uid || "anonymous",
      createdByRole: actor.role || "patient",
      deviceMetadata: deviceMetadata || null,
      isFabricated: false
    };
  }

  const DataSourceService = {
    DATA_SOURCES,
    PROVENANCE_SOURCES,
    validateClientQuery,
    createProvenanceRecord
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.DataSourceService = DataSourceService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = DataSourceService;
  }
})(typeof window !== "undefined" ? window : globalThis);
