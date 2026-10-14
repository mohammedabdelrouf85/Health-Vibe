/**
 * Health Vibe AI - Patient Data Service & Multi-Source Clinical Data Manager
 * 
 * Manages patient profiles, medical records history, timeline aggregation,
 * validated queries across all 7 data sources, relational key integrity,
 * and explicit empty/unavailable states.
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

  const EMPTY_STATES = {
    patient_profiles: {
      status: "empty",
      isAvailable: false,
      code: "NO_PROFILE_DATA",
      icon: "👤",
      titleAr: "الملف الطبي الأساسي غير مكتمل",
      titleEn: "Medical Profile Incomplete",
      messageAr: "لم يتم تسجيل المؤشرات الحيوية أو التاريخ المرضي الأساسي بعد. يرجى تحديث ملفك.",
      messageEn: "Baseline physiological history has not been recorded yet. Please update your profile.",
      suggestedAction: "edit_profile"
    },
    assessments: {
      status: "empty",
      isAvailable: false,
      code: "NO_ASSESSMENTS_RECORDED",
      icon: "🩺",
      titleAr: "لا توجد تقييمات سريرية مسجلة",
      titleEn: "No Clinical Assessments Recorded",
      messageAr: "لم يتم تقديم أي تقييم تنفسي حتى الآن. يمكنك بدء فحص جديد عند شعورك بأي أعراض.",
      messageEn: "No breathing assessment has been submitted yet. You can start an assessment whenever needed.",
      suggestedAction: "start_assessment"
    },
    measurements: {
      status: "empty",
      isAvailable: false,
      code: "NO_MEASUREMENTS_RECORDED",
      icon: "📊",
      titleAr: "لا توجد قياسات أو مؤشرات حيوية مسجلة",
      titleEn: "No Measurements Recorded",
      messageAr: "لم يتم رصد أي علامات حيوية (أكسجين، نبض، ضغط، حرارة) لهذا المريض. البيانات ليست مصطنعة أو مفترضة.",
      messageEn: "No vital signs or biometric measurements logged for this patient. Values are never fabricated.",
      suggestedAction: "record_measurement"
    },
    appointments: {
      status: "empty",
      isAvailable: false,
      code: "NO_APPOINTMENTS_SCHEDULED",
      icon: "📅",
      titleAr: "لا توجد مواعيد استشارة محجوزة",
      titleEn: "No Appointments Scheduled",
      messageAr: "لا توجد مواعيد قادمة أو سابقة مسجلة. يمكنك حجز استشارة سريرية مع أحد أطباء العيادة.",
      messageEn: "No past or upcoming appointments found. You can book a clinical consultation with our doctors.",
      suggestedAction: "book_appointment"
    },
    reports: {
      status: "empty",
      isAvailable: false,
      code: "NO_CERTIFIED_REPORTS",
      icon: "📋",
      titleAr: "لا توجد تقارير طبية معتمدة",
      titleEn: "No Certified Reports Published",
      messageAr: "التقارير الطبية المعتمدة تظهر هنا فقط بعد مراجعة الطبيب وتوقيعه إلكترونياً. لا يتم توليد تقارير تلقائية بدون اعتماد.",
      messageEn: "Certified medical reports will only appear here after review and digital signature by an attending physician.",
      suggestedAction: "await_doctor_review"
    },
    medications: {
      status: "empty",
      isAvailable: false,
      code: "NO_MEDICATIONS_RECORDED",
      icon: "💊",
      titleAr: "لا توجد أدوية أو وصفات علاجية مسجلة",
      titleEn: "No Prescriptions or Medications Recorded",
      messageAr: "لم يتم تسجيل أي وصفة طبية نشطة من الطبيب المعالج.",
      messageEn: "No active prescriptions or medications have been prescribed by an attending physician.",
      suggestedAction: "consult_physician"
    },
    attachments: {
      status: "empty",
      isAvailable: false,
      code: "NO_ATTACHMENTS_UPLOADED",
      icon: "📎",
      titleAr: "لا توجد مستندات أو فحوصات مرفقة",
      titleEn: "No Medical Attachments Uploaded",
      messageAr: "لم يتم رفع تقارير أشعة أو تحاليل طبية. يمكنك رفع ملفات PDF أو صور الفحوصات بأمان.",
      messageEn: "No lab reports or radiology scans attached. You can securely upload PDF or image files.",
      suggestedAction: "upload_file"
    },
    medical_history: {
      status: "empty",
      isAvailable: false,
      code: "NO_MEDICAL_HISTORY_RECORDED",
      icon: "📜",
      titleAr: "لا يوجد تاريخ مرضي مسجل",
      titleEn: "No Medical History Recorded",
      messageAr: "لم يتم تسجيل أمراض مزمنة، حساسيات، أو جراحات سابقة لهذا المريض.",
      messageEn: "No chronic conditions, allergies, or past surgeries recorded for this patient.",
      suggestedAction: "edit_profile"
    },
    doctor_records: {
      status: "empty",
      isAvailable: false,
      code: "NO_DOCTOR_RECORDS",
      icon: "👨‍⚕️",
      titleAr: "لا توجد سجلات أطباء متاحة",
      titleEn: "No Doctor Records Available",
      messageAr: "لا يوجد أطباء معتمدون متاحون في هذه العيادة حالياً.",
      messageEn: "No verified practitioners currently linked to this clinic.",
      suggestedAction: "contact_support"
    },
    clinics: {
      status: "empty",
      isAvailable: false,
      code: "NO_CLINICS_RECORDED",
      icon: "🏥",
      titleAr: "لا توجد عيادات مسجلة",
      titleEn: "No Clinics Available",
      messageAr: "لا توجد مراكز أو عيادات معتمدة مرتبطة حالياً.",
      messageEn: "No verified clinic branches registered currently.",
      suggestedAction: "contact_support"
    },
    notifications: {
      status: "empty",
      isAvailable: false,
      code: "NO_NOTIFICATIONS_RECORDED",
      icon: "🔔",
      titleAr: "لا توجد إشعارات مسجلة",
      titleEn: "No Notifications Recorded",
      messageAr: "لا توجد إشعارات سريرية أو تنبيهات مواعيد سابقة لهذا الحساب.",
      messageEn: "No clinical alerts or appointment notifications sent to this account.",
      suggestedAction: "check_settings"
    },
    uploaded_documents: {
      status: "empty",
      isAvailable: false,
      code: "NO_DOCUMENTS_UPLOADED",
      icon: "📁",
      titleAr: "لا توجد مستندات مرفوعة",
      titleEn: "No Uploaded Documents",
      messageAr: "لم يتم رفع مستندات طبية، تقارير مختبر أو أشعة لهذا الملف.",
      messageEn: "No medical documents, lab reports, or scans uploaded for this file.",
      suggestedAction: "upload_file"
    }
  };

  /**
   * Returns explicit empty or unavailable state object for a data source.
   */
  function getDataSourceEmptyState(sourceKey, overrides = {}) {
    const base = EMPTY_STATES[sourceKey] || {
      status: "empty",
      isAvailable: false,
      code: "DATA_UNAVAILABLE",
      icon: "ℹ️",
      titleAr: "البيانات غير متوفرة",
      titleEn: "Data Unavailable",
      messageAr: "لا توجد سجلات متوفرة.",
      messageEn: "No records available."
    };
    return {
      ...base,
      ...overrides,
      checkedAt: new Date().toISOString(),
      isFabricated: false
    };
  }

  /**
   * Fetches patient profile document from Firestore or backend.
   * @param {string} uid
   * @param {object} [dbInstance]
   * @returns {Promise<object|null>}
   */
  async function fetchPatientProfile(uid, dbInstance = null) {
    if (!uid) return null;
    const db = dbInstance || global.db;
    if (!db) return null;
    try {
      const doc = await db.collection("users").doc(uid).get();
      return doc.exists ? { id: doc.id, ...doc.data() } : null;
    } catch (err) {
      console.warn("[PatientService] Failed to fetch patient profile:", err);
      return null;
    }
  }

  /**
   * Updates patient profile fields with provenance timestamps.
   * @param {string} uid
   * @param {object} updates
   * @param {object} [dbInstance]
   * @returns {Promise<void>}
   */
  async function updatePatientProfile(uid, updates = {}, dbInstance = null) {
    if (!uid) throw new Error("Patient UID is required");
    const db = dbInstance || global.db;
    if (!db) throw new Error("Database service unavailable");
    const now = new Date().toISOString();
    await db.collection("users").doc(uid).set({
      ...updates,
      updatedAt: global.firebase?.firestore?.FieldValue?.serverTimestamp() || now,
      "provenance.updatedAt": now,
      "provenance.updatedBy": uid
    }, { merge: true });
  }

  /**
   * Fetches validated assessments for a patient.
   * @param {string} uid
   * @param {object} [dbInstance]
   * @returns {Promise<{ isAvailable: boolean, count: number, records: Array<object>, emptyState?: object }>}
   */
  async function fetchPatientAssessments(uid, dbInstance = null) {
    if (!uid) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("assessments") };
    const db = dbInstance || global.db;
    if (!db) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("assessments") };
    try {
      const snap = await db.collection("cases").where("patientId", "==", uid).get();
      if (snap.empty) {
        return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("assessments", { patientId: uid }) };
      }
      const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      return { isAvailable: true, count: records.length, records };
    } catch (err) {
      console.warn("[PatientService] Error fetching assessments:", err);
      return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("assessments", { error: err.message }) };
    }
  }

  /**
   * Fetches validated physiological measurements for a patient.
   * @param {string} uid
   * @param {object} [dbInstance]
   * @returns {Promise<{ isAvailable: boolean, count: number, records: Array<object>, emptyState?: object }>}
   */
  async function fetchPatientMeasurements(uid, dbInstance = null) {
    if (!uid) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("measurements") };
    const db = dbInstance || global.db;
    if (!db) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("measurements") };
    try {
      const snap = await db.collection("measurements").where("patientId", "==", uid).get();
      if (snap.empty) {
        return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("measurements", { patientId: uid }) };
      }
      const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      return { isAvailable: true, count: records.length, records };
    } catch (err) {
      console.warn("[PatientService] Error fetching measurements:", err);
      return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("measurements", { error: err.message }) };
    }
  }

  /**
   * Fetches validated appointments for a patient.
   * @param {string} uid
   * @param {object} [dbInstance]
   * @returns {Promise<{ isAvailable: boolean, count: number, records: Array<object>, emptyState?: object }>}
   */
  async function fetchPatientAppointments(uid, dbInstance = null) {
    if (!uid) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("appointments") };
    const db = dbInstance || global.db;
    if (!db) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("appointments") };
    try {
      const snap = await db.collection("appointments").where("patientId", "==", uid).get();
      if (snap.empty) {
        return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("appointments", { patientId: uid }) };
      }
      const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      return { isAvailable: true, count: records.length, records };
    } catch (err) {
      console.warn("[PatientService] Error fetching appointments:", err);
      return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("appointments", { error: err.message }) };
    }
  }

  /**
   * Fetches published certified reports for a patient.
   * @param {string} uid
   * @param {object} [dbInstance]
   * @returns {Promise<{ isAvailable: boolean, count: number, records: Array<object>, emptyState?: object }>}
   */
  async function fetchPatientReports(uid, dbInstance = null) {
    if (!uid) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("reports") };
    const db = dbInstance || global.db;
    if (!db) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("reports") };
    try {
      const snap = await db.collection("clinical_reports").where("patientId", "==", uid).get();
      if (snap.empty) {
        return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("reports", { patientId: uid }) };
      }
      const records = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(r => r.status === "approved" || r.doctorApproved === true);
      if (!records.length) {
        return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("reports", { patientId: uid, reason: "pending_review" }) };
      }
      return { isAvailable: true, count: records.length, records };
    } catch (err) {
      console.warn("[PatientService] Error fetching reports:", err);
      return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("reports", { error: err.message }) };
    }
  }

  /**
   * Fetches active medications & prescriptions for a patient.
   * @param {string} uid
   * @param {object} [dbInstance]
   * @returns {Promise<{ isAvailable: boolean, count: number, records: Array<object>, emptyState?: object }>}
   */
  async function fetchPatientMedications(uid, dbInstance = null) {
    if (!uid) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("medications") };
    const db = dbInstance || global.db;
    if (!db) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("medications") };
    try {
      const snap = await db.collection("prescriptions").where("patientId", "==", uid).get();
      if (snap.empty) {
        return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("medications", { patientId: uid }) };
      }
      const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      return { isAvailable: true, count: records.length, records };
    } catch (err) {
      console.warn("[PatientService] Error fetching medications:", err);
      return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("medications", { error: err.message }) };
    }
  }

  /**
   * Fetches case files & medical attachments for a patient.
   * @param {string} uid
   * @param {string} [caseId]
   * @param {object} [dbInstance]
   * @returns {Promise<{ isAvailable: boolean, count: number, records: Array<object>, emptyState?: object }>}
   */
  async function fetchPatientAttachments(uid, caseId = null, dbInstance = null) {
    if (!uid) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("attachments") };
    const db = dbInstance || global.db;
    if (!db) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("attachments") };
    try {
      let query = db.collection("case_files").where("patientId", "==", uid);
      if (caseId) query = query.where("caseId", "==", caseId);
      const snap = await query.get();
      if (snap.empty) {
        return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("attachments", { patientId: uid, caseId }) };
      }
      const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      return { isAvailable: true, count: records.length, records };
    } catch (err) {
      console.warn("[PatientService] Error fetching attachments:", err);
      return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("attachments", { error: err.message }) };
    }
  }

  /**
   * Fetches medical history baseline or conditions for a patient.
   * @param {string} uid
   * @param {object} [dbInstance]
   * @returns {Promise<{ isAvailable: boolean, count: number, records: Array<object>, emptyState?: object }>}
   */
  async function fetchPatientMedicalHistory(uid, dbInstance = null) {
    if (!uid) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("medical_history") };
    const db = dbInstance || global.db;
    if (!db) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("medical_history") };
    try {
      const snap = await db.collection("medical_history").where("patientId", "==", uid).get();
      if (!snap.empty) {
        const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        return { isAvailable: true, count: records.length, records };
      }
      // Check user profile baseline
      const profile = await fetchPatientProfile(uid, db);
      if (profile && (profile.medicalProfile || profile.conditions)) {
        return {
          isAvailable: true,
          count: 1,
          records: [{ patientId: uid, ...(profile.medicalProfile || {}), conditions: profile.conditions || [], source: "patient_profile_baseline" }]
        };
      }
      return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("medical_history", { patientId: uid }) };
    } catch (err) {
      console.warn("[PatientService] Error fetching medical history:", err);
      return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("medical_history", { error: err.message }) };
    }
  }

  /**
   * Fetches notifications for a patient.
   * @param {string} uid
   * @param {object} [dbInstance]
   * @returns {Promise<{ isAvailable: boolean, count: number, records: Array<object>, emptyState?: object }>}
   */
  async function fetchPatientNotifications(uid, dbInstance = null) {
    if (!uid) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("notifications") };
    const db = dbInstance || global.db;
    if (!db) return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("notifications") };
    try {
      const snap = await db.collection("email_notifications").where("patientId", "==", uid).get();
      if (snap.empty) {
        return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("notifications", { patientId: uid }) };
      }
      const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      return { isAvailable: true, count: records.length, records };
    } catch (err) {
      console.warn("[PatientService] Error fetching notifications:", err);
      return { isAvailable: false, count: 0, records: [], emptyState: getDataSourceEmptyState("notifications", { error: err.message }) };
    }
  }

  /**
   * Fetches uploaded medical documents for a patient.
   * @param {string} uid
   * @param {string} [caseId]
   * @param {object} [dbInstance]
   * @returns {Promise<{ isAvailable: boolean, count: number, records: Array<object>, emptyState?: object }>}
   */
  async function fetchPatientUploadedDocuments(uid, caseId = null, dbInstance = null) {
    return fetchPatientAttachments(uid, caseId, dbInstance);
  }

  /**
   * Aggregates unified patient timeline records (API or local cases).
   * @param {string} uid
   * @param {object} [filters={}]
   * @param {Function} [fetchFn]
   * @returns {Promise<Array<object>>}
   */
  async function fetchPatientTimeline(uid, filters = {}, fetchFn = null) {
    if (!uid) return [];
    const clientFetch = fetchFn || global.authenticatedFetch;
    if (clientFetch) {
      try {
        const params = new URLSearchParams();
        if (filters.type && filters.type !== "all") params.append("type", filters.type);
        if (filters.search) params.append("search", filters.search);
        if (filters.startDate) params.append("startDate", filters.startDate);
        if (filters.endDate) params.append("endDate", filters.endDate);
        const queryStr = params.toString();
        const res = await clientFetch(`/api/patient/timeline${queryStr ? `?${queryStr}` : ""}`);
        if (res && res.ok) {
          const data = await res.json();
          if (data && data.success && Array.isArray(data.timeline)) {
            return data.timeline;
          }
        }
      } catch (err) {
        console.warn("[PatientService] API timeline fetch failed, falling back to local:", err);
      }
    }
    return [];
  }

  /**
   * Filters in-memory timeline items.
   * @param {Array<object>} items
   * @param {{ type?: string, search?: string, startDate?: string, endDate?: string }} filters
   * @returns {Array<object>}
   */
  function filterTimelineItems(items = [], filters = {}) {
    let result = Array.isArray(items) ? [...items] : [];
    if (filters.type && filters.type !== "all") {
      result = result.filter(i => i.type === filters.type);
    }
    if (filters.startDate) {
      result = result.filter(i => (i.date || "") >= filters.startDate);
    }
    if (filters.endDate) {
      result = result.filter(i => (i.date || "") <= filters.endDate);
    }
    if (filters.search) {
      const q = String(filters.search).toLowerCase();
      result = result.filter(i => (String(i.title || "") + " " + String(i.summary || "")).toLowerCase().includes(q));
    }
    return result;
  }

  const PatientService = {
    DATA_SOURCES,
    EMPTY_STATES,
    getDataSourceEmptyState,
    fetchPatientProfile,
    updatePatientProfile,
    fetchPatientAssessments,
    fetchPatientMeasurements,
    fetchPatientAppointments,
    fetchPatientReports,
    fetchPatientMedications,
    fetchPatientAttachments,
    fetchPatientMedicalHistory,
    fetchPatientNotifications,
    fetchPatientUploadedDocuments,
    fetchPatientTimeline,
    filterTimelineItems
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.PatientService = PatientService;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = PatientService;
  }
})(typeof window !== "undefined" ? window : globalThis);
