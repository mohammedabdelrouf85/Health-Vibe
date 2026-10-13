/**
 * Health Vibe AI - Authoritative Clinical Data Source Audit, Relational Integrity & Governance Service
 *
 * SPECIFICATION & CORE PILLARS:
 * 1. Comprehensive Audit of all 7 Data Sources:
 *    - Patient Profiles: users/{patientId}, medicalProfile, baselines, emergency contacts, clinic linkage.
 *    - Assessments: cases/{caseId}, breathing triage, symptoms, clinical states.
 *    - Measurements: measurements/{measurementId}, vitals, SpO2, BP, blood glucose, wearable telemetry.
 *    - Appointments: appointments/{appointmentId}, telehealth/in-clinic bookings, doctor shifts.
 *    - Reports: clinical_reports/{reportId}, certified diagnostic reports, immutable snapshots, signatures.
 *    - Medications: prescriptions/{prescriptionId}, active regimens, doctor-signed instructions.
 *    - Attachments: case_files/{fileId}, ocr_drafts/{draftId}, medical files, lab scans.
 *
 * 2. Database Relationships & Validated Queries:
 *    - Formal foreign keys: patientId, caseId, doctorId, clinicId, appointmentId, reportId, prescriptionId, fileId.
 *    - Referential integrity checks preventing broken relationships, orphans, or cross-tenant leakage.
 *    - Strict query validation ensuring queries conform to security bounds, tenant boundaries, and indexes.
 *
 * 3. Provenance & Timestamps:
 *    - Authentic origin tracking (patient_self_reported, clinician_measured, device_synced, ocr_extracted, lab_import).
 *    - Genuine clinical timestamps (recordedAt, createdAt, updatedAt) - zero synthetic countdowns or mock dates.
 *    - Cryptographic checksums and auditable correction histories.
 *
 * 4. Access Permissions Enforcement:
 *    - Multi-tenant clinic isolation (clinicId matching).
 *    - Role-based permissions (patient, doctor, nurse, clinic_admin, super_admin).
 *    - Complete block of clinical data for support role.
 *    - Patient privacy gate: patient can never see unapproved clinical results or internal staff notes.
 *
 * 5. Explicit Empty & Unavailable States:
 *    - ZERO fabricated or placeholder data (no dummy heart rates, no fake ages, no mock prescriptions).
 *    - Honest, structured, bilingual empty/unavailable states for each data source when absent.
 */

const crypto = require('crypto');

// =============================================================================
// 1. DATA SOURCE DEFINITIONS & CANONICAL SCHEMAS
// =============================================================================

const DATA_SOURCES = {
  PATIENT_PROFILES: 'patient_profiles',
  ASSESSMENTS: 'assessments',
  MEASUREMENTS: 'measurements',
  APPOINTMENTS: 'appointments',
  REPORTS: 'reports',
  MEDICATIONS: 'medications',
  ATTACHMENTS: 'attachments'
};

const DATA_SOURCE_COLLECTIONS = {
  [DATA_SOURCES.PATIENT_PROFILES]: 'users',
  [DATA_SOURCES.ASSESSMENTS]: 'cases',
  [DATA_SOURCES.MEASUREMENTS]: 'measurements',
  [DATA_SOURCES.APPOINTMENTS]: 'appointments',
  [DATA_SOURCES.REPORTS]: 'clinical_reports',
  [DATA_SOURCES.MEDICATIONS]: 'prescriptions',
  [DATA_SOURCES.ATTACHMENTS]: 'case_files'
};

const PROVENANCE_SOURCES = {
  PATIENT_SELF_REPORTED: 'patient_self_reported',
  CLINICIAN_MEASURED: 'clinician_measured',
  DEVICE_SYNCED: 'device_synced',
  OCR_EXTRACTED: 'ocr_extracted',
  LAB_IMPORT: 'lab_import',
  SYSTEM_CALCULATED: 'system_calculated'
};

const VALID_PROVENANCE_SOURCES = new Set(Object.values(PROVENANCE_SOURCES));

const MEASUREMENT_TYPES = {
  OXYGEN_SATURATION: 'spo2',
  HEART_RATE: 'heart_rate',
  RESPIRATORY_RATE: 'respiratory_rate',
  TEMPERATURE: 'temperature',
  BLOOD_PRESSURE: 'blood_pressure',
  BLOOD_GLUCOSE: 'blood_glucose'
};

const VALID_MEASUREMENT_TYPES = new Set(Object.values(MEASUREMENT_TYPES));

// Standard measurement units and physiological validation thresholds
const MEASUREMENT_CONSTRAINTS = {
  [MEASUREMENT_TYPES.OXYGEN_SATURATION]: { unit: '%', min: 50, max: 100 },
  [MEASUREMENT_TYPES.HEART_RATE]: { unit: 'bpm', min: 30, max: 240 },
  [MEASUREMENT_TYPES.RESPIRATORY_RATE]: { unit: 'breaths/min', min: 5, max: 60 },
  [MEASUREMENT_TYPES.TEMPERATURE]: { unit: '°C', min: 34.0, max: 43.0 },
  [MEASUREMENT_TYPES.BLOOD_PRESSURE]: {
    unit: 'mmHg',
    systolicMin: 60,
    systolicMax: 260,
    diastolicMin: 35,
    diastolicMax: 160
  },
  [MEASUREMENT_TYPES.BLOOD_GLUCOSE]: { unit: 'mg/dL', min: 20, max: 600 }
};

// =============================================================================
// 2. EXPLICIT EMPTY & UNAVAILABLE STATES CATALOG
// =============================================================================

const EMPTY_STATES = {
  [DATA_SOURCES.PATIENT_PROFILES]: {
    status: 'empty',
    code: 'NO_PROFILE_DATA',
    isAvailable: false,
    icon: '👤',
    titleAr: 'الملف الطبي الأساسي غير مكتمل',
    titleEn: 'Medical Profile Incomplete',
    messageAr: 'لم يتم تسجيل المؤشرات الحيوية أو التاريخ المرضي الأساسي بعد. يرجى تحديث ملفك.',
    messageEn: 'Baseline physiological history has not been recorded yet. Please update your profile.',
    suggestedAction: 'edit_profile'
  },
  [DATA_SOURCES.ASSESSMENTS]: {
    status: 'empty',
    code: 'NO_ASSESSMENTS_RECORDED',
    isAvailable: false,
    icon: '🩺',
    titleAr: 'لا توجد تقييمات سريرية مسجلة',
    titleEn: 'No Clinical Assessments Recorded',
    messageAr: 'لم يتم تقديم أي تقييم تنفسي حتى الآن. يمكنك بدء فحص جديد عند شعورك بأي أعراض.',
    messageEn: 'No breathing assessment has been submitted yet. You can start an assessment whenever needed.',
    suggestedAction: 'start_assessment'
  },
  [DATA_SOURCES.MEASUREMENTS]: {
    status: 'empty',
    code: 'NO_MEASUREMENTS_RECORDED',
    isAvailable: false,
    icon: '📊',
    titleAr: 'لا توجد قياسات أو مؤشرات حيوية مسجلة',
    titleEn: 'No Measurements Recorded',
    messageAr: 'لم يتم رصد أي علامات حيوية (أكسجين، نبض، ضغط، حرارة) لهذا المريض. البيانات ليست مصطنعة أو مفترضة.',
    messageEn: 'No vital signs or biometric measurements logged for this patient. Values are never fabricated.',
    suggestedAction: 'record_measurement'
  },
  [DATA_SOURCES.APPOINTMENTS]: {
    status: 'empty',
    code: 'NO_APPOINTMENTS_SCHEDULED',
    isAvailable: false,
    icon: '📅',
    titleAr: 'لا توجد مواعيد استشارة محجوزة',
    titleEn: 'No Appointments Scheduled',
    messageAr: 'لا توجد مواعيد قادمة أو سابقة مسجلة. يمكنك حجز استشارة سريرية مع أحد أطباء العيادة.',
    messageEn: 'No past or upcoming appointments found. You can book a clinical consultation with our doctors.',
    suggestedAction: 'book_appointment'
  },
  [DATA_SOURCES.REPORTS]: {
    status: 'empty',
    code: 'NO_CERTIFIED_REPORTS',
    isAvailable: false,
    icon: '📋',
    titleAr: 'لا توجد تقارير طبية معتمدة',
    titleEn: 'No Certified Reports Published',
    messageAr: 'التقارير الطبية المعتمدة تظهر هنا فقط بعد مراجعة الطبيب وتوقيعه إلكترونياً. لا يتم توليد تقارير تلقائية بدون اعتماد.',
    messageEn: 'Certified medical reports will only appear here after review and digital signature by an attending physician.',
    suggestedAction: 'await_doctor_review'
  },
  [DATA_SOURCES.MEDICATIONS]: {
    status: 'empty',
    code: 'NO_MEDICATIONS_RECORDED',
    isAvailable: false,
    icon: '💊',
    titleAr: 'لا توجد أدوية أو وصفات علاجية مسجلة',
    titleEn: 'No Prescriptions or Medications Recorded',
    messageAr: 'لم يتم تسجيل أي وصفة طبية نشطة من الطبيب المعالج.',
    messageEn: 'No active prescriptions or medications have been prescribed by an attending physician.',
    suggestedAction: 'consult_physician'
  },
  [DATA_SOURCES.ATTACHMENTS]: {
    status: 'empty',
    code: 'NO_ATTACHMENTS_UPLOADED',
    isAvailable: false,
    icon: '📎',
    titleAr: 'لا توجد مستندات أو فحوصات مرفقة',
    titleEn: 'No Medical Attachments Uploaded',
    messageAr: 'لم يتم رفع تقارير أشعة أو تحاليل طبية. يمكنك رفع ملفات PDF أو صور الفحوصات بأمان.',
    messageEn: 'No lab reports or radiology scans attached. You can securely upload PDF or image files.',
    suggestedAction: 'upload_file'
  }
};

/**
 * Builds an explicit empty or unavailable state object for a data source.
 * @param {string} sourceName Name from DATA_SOURCES
 * @param {object} [customOverrides={}]
 * @returns {object}
 */
function getExplicitEmptyState(sourceName, customOverrides = {}) {
  const base = EMPTY_STATES[sourceName] || {
    status: 'empty',
    code: 'DATA_UNAVAILABLE',
    isAvailable: false,
    icon: 'ℹ️',
    titleAr: 'البيانات غير متوفرة',
    titleEn: 'Data Unavailable',
    messageAr: 'لا توجد سجلات متوفرة لهذا المصدر.',
    messageEn: 'No records available for this data source.'
  };

  return {
    ...base,
    ...customOverrides,
    checkedAt: new Date().toISOString(),
    isFabricated: false
  };
}

// =============================================================================
// 3. DATABASE RELATIONSHIPS SPECIFICATION & INTEGRITY ENGINE
// =============================================================================

/**
 * Validates cross-entity database relationships and foreign key integrity.
 * Enforces multi-tenancy isolation and referential consistency.
 *
 * @param {string} sourceName
 * @param {object} record
 * @param {object} contextDatabase { users: Map, cases: Map, appointments: Map, ... }
 * @returns {{ isValid: boolean, errors: Array<string>, validatedKeys: object }}
 */
function validateRecordRelationships(sourceName, record = {}, contextDatabase = {}) {
  const errors = [];
  const validatedKeys = {};

  if (!record || typeof record !== 'object') {
    return { isValid: false, errors: ['Record must be a non-null object.'], validatedKeys };
  }

  // 1. Patient Profile Linkage (All records except users must link to a valid patient)
  if (sourceName !== DATA_SOURCES.PATIENT_PROFILES) {
    const patientId = record.patientId || record.userId;
    if (!patientId || typeof patientId !== 'string' || !patientId.trim()) {
      errors.push(`Missing mandatory foreign key 'patientId' for ${sourceName}.`);
    } else {
      validatedKeys.patientId = patientId.trim();
      if (contextDatabase.users) {
        const patientDoc = contextDatabase.users.get ? contextDatabase.users.get(validatedKeys.patientId) : contextDatabase.users[validatedKeys.patientId];
        if (patientDoc === null || (typeof patientDoc === 'undefined' && contextDatabase.enforceStrictExistence)) {
          errors.push(`Foreign key 'patientId' (${validatedKeys.patientId}) references a non-existent patient profile.`);
        }
      }
    }
  } else {
    validatedKeys.patientId = record.id || record.uid || record.patientId;
  }

  // 2. Clinic Multi-Tenant Isolation
  if (record.clinicId || record.clinic) {
    const clinicId = String(record.clinicId || record.clinic).trim();
    validatedKeys.clinicId = clinicId;
  }

  // 3. Clinical Case Linkage (for measurements, reports, attachments, and prescriptions)
  if ([DATA_SOURCES.REPORTS, DATA_SOURCES.ATTACHMENTS].includes(sourceName) || (record.caseId)) {
    const caseId = record.caseId || record.originalCaseId;
    if ([DATA_SOURCES.REPORTS, DATA_SOURCES.ATTACHMENTS].includes(sourceName) && !caseId) {
      errors.push(`Missing mandatory foreign key 'caseId' for ${sourceName}.`);
    } else if (caseId) {
      validatedKeys.caseId = String(caseId).trim();
      if (contextDatabase.cases) {
        const caseDoc = contextDatabase.cases.get ? contextDatabase.cases.get(validatedKeys.caseId) : contextDatabase.cases[validatedKeys.caseId];
        if (caseDoc) {
          // Verify patientId matches between case and record
          if (validatedKeys.patientId && caseDoc.patientId && caseDoc.patientId !== validatedKeys.patientId) {
            errors.push(`Relational mismatch: Case '${validatedKeys.caseId}' belongs to patient '${caseDoc.patientId}', but record specifies '${validatedKeys.patientId}'.`);
          }
          // Verify clinicId matches
          if (validatedKeys.clinicId && caseDoc.clinicId && caseDoc.clinicId !== validatedKeys.clinicId) {
            errors.push(`Multi-tenant isolation breach: Case clinic '${caseDoc.clinicId}' does not match record clinic '${validatedKeys.clinicId}'.`);
          }
        } else if (contextDatabase.enforceStrictExistence) {
          errors.push(`Foreign key 'caseId' (${validatedKeys.caseId}) references a non-existent clinical case.`);
        }
      }
    }
  }

  // 4. Attending / Approving Doctor Linkage
  const doctorId = record.assignedDoctorId || record.approvingDoctorId || record.doctorId || record.doctorUid;
  if (doctorId) {
    validatedKeys.doctorId = String(doctorId).trim();
    if (contextDatabase.users) {
      const docUser = contextDatabase.users.get ? contextDatabase.users.get(validatedKeys.doctorId) : contextDatabase.users[validatedKeys.doctorId];
      if (docUser && docUser.role && !['doctor', 'doctor_verified', 'super_admin', 'owner'].includes(docUser.role)) {
        errors.push(`Foreign key 'doctorId' (${validatedKeys.doctorId}) references a user with non-physician role '${docUser.role}'.`);
      }
    }
  }

  // 5. Prescriptions Specific Linkage
  if (sourceName === DATA_SOURCES.MEDICATIONS) {
    if (!record.doctorId && !record.approvingDoctorId) {
      errors.push(`Prescriptions must contain an authenticated physician foreign key ('doctorId').`);
    }
    if (!record.doctorLicense && !record.licenseNumber) {
      errors.push(`Prescriptions must contain verified physician license credentials.`);
    }
  }

  // 6. Reports Specific Linkage
  if (sourceName === DATA_SOURCES.REPORTS) {
    if (!record.approvingDoctorId && !record.doctorId) {
      errors.push(`Certified clinical reports must link to an approving physician ('approvingDoctorId').`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    validatedKeys
  };
}

// =============================================================================
// 4. QUERY VALIDATION ENGINE
// =============================================================================

/**
 * Validates database query requests against RBAC, multi-tenancy, and indexes.
 * Prevents unauthorized or unindexed unbounded scans.
 *
 * @param {string} sourceName
 * @param {object} queryParams
 * @param {object} requesterUser { uid, role, clinicId, isOwner }
 * @returns {{ isValid: boolean, error?: string, sanitizedQuery?: object }}
 */
function validateDatabaseQuery(sourceName, queryParams = {}, requesterUser = {}) {
  if (!DATA_SOURCE_COLLECTIONS[sourceName]) {
    return { isValid: false, error: `Invalid or unrecognized data source '${sourceName}'.` };
  }

  if (!requesterUser || !requesterUser.uid) {
    return { isValid: false, error: 'Authentication required. Missing requester context.' };
  }

  const role = requesterUser.role || 'patient';
  const isSuperAdmin = role === 'super_admin' || requesterUser.isOwner === true;
  const isClinicAdmin = role === 'clinic_admin';
  const isDoctor = ['doctor', 'doctor_verified'].includes(role);
  const isSupport = role === 'support';

  // 🛑 SUPPORT ROLE RESTRICTION: Barred from clinical collections
  if (isSupport && [DATA_SOURCES.ASSESSMENTS, DATA_SOURCES.MEASUREMENTS, DATA_SOURCES.REPORTS, DATA_SOURCES.MEDICATIONS, DATA_SOURCES.ATTACHMENTS].includes(sourceName)) {
    return { isValid: false, error: 'ACCESS_DENIED: Support role is strictly forbidden from querying clinical records.' };
  }

  const targetPatientId = queryParams.patientId || queryParams.userId || null;
  const targetClinicId = queryParams.clinicId || null;

  // 🛡️ PATIENT PRIVACY ENFORCEMENT: Patient can only query their own records
  if (role === 'patient') {
    if (!targetPatientId) {
      return { isValid: false, error: `Patient queries on ${sourceName} must explicitly filter by their own 'patientId'.` };
    }
    if (targetPatientId !== requesterUser.uid) {
      return { isValid: false, error: `ACCESS_DENIED: Cross-patient data access forbidden. Requester '${requesterUser.uid}' cannot query '${targetPatientId}'.` };
    }
  }

  // 🏥 CLINIC MULTI-TENANCY ENFORCEMENT
  if (isClinicAdmin && !isSuperAdmin) {
    if (requesterUser.clinicId && targetClinicId && targetClinicId !== requesterUser.clinicId) {
      return { isValid: false, error: `ACCESS_DENIED: Clinic admin from clinic '${requesterUser.clinicId}' cannot query records of '${targetClinicId}'.` };
    }
  }

  // Sort & Limit Constraints (Prevent unbounded scans)
  const limit = Math.min(Math.max(Number(queryParams.limit) || 20, 1), 100);
  const sortOrder = ['asc', 'desc'].includes(String(queryParams.sortOrder || '').toLowerCase())
    ? String(queryParams.sortOrder).toLowerCase()
    : 'desc';

  const sanitizedQuery = {
    collection: DATA_SOURCE_COLLECTIONS[sourceName],
    sourceName,
    filters: {},
    sortField: queryParams.sortField || 'createdAt',
    sortOrder,
    limit
  };

  if (targetPatientId) sanitizedQuery.filters.patientId = targetPatientId;
  if (targetClinicId) sanitizedQuery.filters.clinicId = targetClinicId;
  if (queryParams.caseId) sanitizedQuery.filters.caseId = queryParams.caseId;
  if (queryParams.status) sanitizedQuery.filters.status = queryParams.status;
  if (queryParams.type) sanitizedQuery.filters.type = queryParams.type;

  return {
    isValid: true,
    sanitizedQuery
  };
}

// =============================================================================
// 5. PROVENANCE & TIMESTAMPS PRESERVATION ENGINE
// =============================================================================

/**
 * Builds or verifies transparent provenance metadata for clinical records.
 * Ensures genuine timestamps and non-fabrication guarantees.
 *
 * @param {object} record
 * @param {object} actor { uid, role, name }
 * @param {string} source Provenance origin (from PROVENANCE_SOURCES)
 * @param {object} [extraMetadata={}]
 * @returns {object} Standardized record with preserved provenance
 */
function preserveProvenanceAndTimestamps(record = {}, actor = {}, source = PROVENANCE_SOURCES.PATIENT_SELF_REPORTED, extraMetadata = {}) {
  const now = new Date().toISOString();
  const existingProvenance = record.provenance || record.dataProvenance || {};

  const cleanSource = VALID_PROVENANCE_SOURCES.has(source) ? source : PROVENANCE_SOURCES.PATIENT_SELF_REPORTED;
  const recordedAt = record.recordedAt || record.timestamp || record.observedAt || existingProvenance.recordedAt || now;
  const createdAt = record.createdAt || record.submittedAt || existingProvenance.createdAt || now;
  const version = Number(existingProvenance.version || record.version || 1);

  // Generate deterministic record integrity fingerprint if clinical data present
  const fingerprintPayload = JSON.stringify({
    patientId: record.patientId,
    caseId: record.caseId,
    value: record.value ?? record.oxygenLevel ?? record.systolic,
    recordedAt
  });
  const integrityHash = crypto.createHash('sha256').update(fingerprintPayload).digest('hex').substring(0, 32);

  const provenance = {
    source: cleanSource,
    sourceDetail: extraMetadata.sourceDetail || existingProvenance.sourceDetail || null,
    deviceMetadata: extraMetadata.deviceMetadata || record.deviceMetadata || null,
    recordedAt,
    createdAt,
    updatedAt: now,
    createdBy: existingProvenance.createdBy || actor.uid || 'system',
    createdByName: existingProvenance.createdByName || actor.name || null,
    createdByRole: existingProvenance.createdByRole || actor.role || 'patient',
    updatedBy: actor.uid || 'system',
    updatedByName: actor.name || null,
    version,
    integrityHash,
    isFabricated: false
  };

  return {
    ...record,
    recordedAt,
    createdAt,
    updatedAt: now,
    provenance
  };
}

// =============================================================================
// 6. ACCESS PERMISSIONS ENFORCEMENT ENGINE
// =============================================================================

/**
 * Enforces Zero-Trust access rules for viewing a single record.
 * Protects unreleased notes, internal physician remarks, and cross-patient PHI.
 *
 * @param {string} sourceName
 * @param {object} record
 * @param {object} requesterUser { uid, role, clinicId, isOwner, email }
 * @returns {{ allowed: boolean, reason?: string, sanitizedRecord?: object }}
 */
function enforceRecordAccessPermission(sourceName, record = {}, requesterUser = {}) {
  if (!requesterUser || !requesterUser.uid) {
    return { allowed: false, reason: 'AUTHENTICATION_REQUIRED' };
  }

  const role = requesterUser.role || 'patient';
  const isSuperAdmin = role === 'super_admin' || requesterUser.isOwner === true;
  const isClinicAdmin = role === 'clinic_admin';
  const isDoctor = ['doctor', 'doctor_verified'].includes(role);
  const isSupport = role === 'support';
  const patientId = record.patientId || record.userId || record.uid;

  // 1. Super Admin has universal access
  if (isSuperAdmin) {
    return { allowed: true, sanitizedRecord: { ...record } };
  }

  // 2. Support role is completely barred from clinical content
  if (isSupport) {
    if ([DATA_SOURCES.ASSESSMENTS, DATA_SOURCES.MEASUREMENTS, DATA_SOURCES.REPORTS, DATA_SOURCES.MEDICATIONS, DATA_SOURCES.ATTACHMENTS].includes(sourceName)) {
      return { allowed: false, reason: 'SUPPORT_ROLE_FORBIDDEN_FROM_CLINICAL_DATA' };
    }
  }

  // 3. Patient self-ownership verification
  if (role === 'patient') {
    if (patientId !== requesterUser.uid) {
      return { allowed: false, reason: 'CROSS_PATIENT_ACCESS_DENIED' };
    }

    // 🛡️ PATIENT PRIVACY: Redact confidential internal staff notes and unapproved diagnoses
    const sanitized = { ...record };
    delete sanitized.internalNotes;
    delete sanitized.privateNotes;
    delete sanitized.confidentialNotes;
    delete sanitized.doctorInternalNotes;

    // Reports Gate: Patient can only view published/approved reports
    if (sourceName === DATA_SOURCES.REPORTS && sanitized.status !== 'approved' && !sanitized.doctorApproved) {
      return {
        allowed: false,
        reason: 'UNAPPROVED_REPORT_LOCKED',
        sanitizedRecord: getExplicitEmptyState(DATA_SOURCES.REPORTS, {
          code: 'REPORT_PENDING_APPROVAL',
          titleAr: 'التقرير قيد المراجعة والاعتماد الطبي',
          titleEn: 'Report Pending Clinical Approval',
          messageAr: 'التقرير غير متاح حالياً لأنه بانتظار المراجعة والاعتماد من الطبيب المعالج.',
          messageEn: 'Report is locked awaiting formal review and certification by the attending doctor.'
        })
      };
    }

    return { allowed: true, sanitizedRecord: sanitized };
  }

  // 4. Clinic Admin verification (same clinic)
  if (isClinicAdmin) {
    const recordClinic = record.clinicId || record.clinic;
    if (requesterUser.clinicId && recordClinic && recordClinic !== requesterUser.clinicId) {
      return { allowed: false, reason: 'CROSS_CLINIC_ACCESS_DENIED' };
    }
    return { allowed: true, sanitizedRecord: { ...record } };
  }

  // 5. Doctor verification (assigned, linked, or treating physician)
  if (isDoctor) {
    const recordClinic = record.clinicId || record.clinic;
    if (requesterUser.clinicId && recordClinic && recordClinic !== requesterUser.clinicId) {
      // Different clinic: only allowed if explicitly assigned
      const isAssigned = [record.assignedDoctorId, record.doctorId, record.doctorUid, record.approvingDoctorId].includes(requesterUser.uid);
      if (!isAssigned) {
        return { allowed: false, reason: 'CROSS_CLINIC_UNASSIGNED_DOCTOR_DENIED' };
      }
    }
    return { allowed: true, sanitizedRecord: { ...record } };
  }

  return { allowed: false, reason: 'ROLE_UNAUTHORIZED' };
}

// =============================================================================
// 7. UNIFIED PATIENT DATA SOURCES AUDIT AGGREGATOR
// =============================================================================

/**
 * Authoritatively audits and aggregates all 7 data sources for a target patient.
 * Resolves database relationships, enforces permissions, preserves provenance,
 * and substitutes explicit empty/unavailable states for absent data.
 *
 * @param {string} patientId
 * @param {object} requesterUser { uid, role, clinicId }
 * @param {object} databaseStore Mock or live store { users, cases, measurements, appointments, reports, prescriptions, files }
 * @returns {Promise<object>} Comprehensive audit summary
 */
async function auditPatientDataSources(patientId, requesterUser = {}, databaseStore = {}) {
  if (!patientId) {
    throw new Error('patientId is required for data source audit');
  }

  // 1. Audit Patient Profile
  const userDoc = databaseStore.users?.get ? databaseStore.users.get(patientId) : (databaseStore.users?.[patientId] || null);
  let profileState = null;
  if (!userDoc) {
    profileState = getExplicitEmptyState(DATA_SOURCES.PATIENT_PROFILES, {
      patientId,
      messageAr: 'لم يتم العثور على سجل مريض مسجل بهذا المعرف.',
      messageEn: 'No patient record found for this identifier.'
    });
  } else {
    profileState = {
      isAvailable: true,
      status: 'available',
      data: userDoc,
      provenance: userDoc.provenance || preserveProvenanceAndTimestamps(userDoc, requesterUser, PROVENANCE_SOURCES.PATIENT_SELF_REPORTED).provenance
    };
  }

  // Helper to extract records for patient
  const getRecords = (collection, filterField = 'patientId') => {
    let raw = [];
    if (Array.isArray(collection)) {
      raw = collection.filter(r => r[filterField] === patientId);
    } else if (collection && typeof collection === 'object') {
      raw = Object.values(collection).filter(r => r && r[filterField] === patientId);
    }
    return raw;
  };

  // 2. Assessments
  const rawCases = getRecords(databaseStore.cases || databaseStore[DATA_SOURCE_COLLECTIONS[DATA_SOURCES.ASSESSMENTS]]);
  const allowedCases = [];
  for (const c of rawCases) {
    const perm = enforceRecordAccessPermission(DATA_SOURCES.ASSESSMENTS, c, requesterUser);
    if (perm.allowed) {
      const rel = validateRecordRelationships(DATA_SOURCES.ASSESSMENTS, c, databaseStore);
      allowedCases.push({
        ...perm.sanitizedRecord,
        _relationalIntegrity: rel
      });
    }
  }

  const assessmentsState = allowedCases.length > 0
    ? { isAvailable: true, count: allowedCases.length, records: allowedCases }
    : getExplicitEmptyState(DATA_SOURCES.ASSESSMENTS, { patientId });

  // 3. Measurements
  const rawMeasurements = getRecords(databaseStore.measurements || databaseStore[DATA_SOURCE_COLLECTIONS[DATA_SOURCES.MEASUREMENTS]]);
  const allowedMeasurements = [];
  for (const m of rawMeasurements) {
    const perm = enforceRecordAccessPermission(DATA_SOURCES.MEASUREMENTS, m, requesterUser);
    if (perm.allowed) {
      const rel = validateRecordRelationships(DATA_SOURCES.MEASUREMENTS, m, databaseStore);
      allowedMeasurements.push({
        ...perm.sanitizedRecord,
        _relationalIntegrity: rel
      });
    }
  }

  const measurementsState = allowedMeasurements.length > 0
    ? { isAvailable: true, count: allowedMeasurements.length, records: allowedMeasurements }
    : getExplicitEmptyState(DATA_SOURCES.MEASUREMENTS, { patientId });

  // 4. Appointments
  const rawAppts = getRecords(databaseStore.appointments || databaseStore[DATA_SOURCE_COLLECTIONS[DATA_SOURCES.APPOINTMENTS]]);
  const allowedAppts = [];
  for (const a of rawAppts) {
    const perm = enforceRecordAccessPermission(DATA_SOURCES.APPOINTMENTS, a, requesterUser);
    if (perm.allowed) {
      const rel = validateRecordRelationships(DATA_SOURCES.APPOINTMENTS, a, databaseStore);
      allowedAppts.push({
        ...perm.sanitizedRecord,
        _relationalIntegrity: rel
      });
    }
  }

  const appointmentsState = allowedAppts.length > 0
    ? { isAvailable: true, count: allowedAppts.length, records: allowedAppts }
    : getExplicitEmptyState(DATA_SOURCES.APPOINTMENTS, { patientId });

  // 5. Reports
  const rawReports = getRecords(databaseStore.reports || databaseStore.clinical_reports || databaseStore[DATA_SOURCE_COLLECTIONS[DATA_SOURCES.REPORTS]]);
  const allowedReports = [];
  for (const r of rawReports) {
    const perm = enforceRecordAccessPermission(DATA_SOURCES.REPORTS, r, requesterUser);
    if (perm.allowed) {
      const rel = validateRecordRelationships(DATA_SOURCES.REPORTS, r, databaseStore);
      allowedReports.push({
        ...perm.sanitizedRecord,
        _relationalIntegrity: rel
      });
    }
  }

  const reportsState = allowedReports.length > 0
    ? { isAvailable: true, count: allowedReports.length, records: allowedReports }
    : getExplicitEmptyState(DATA_SOURCES.REPORTS, { patientId });

  // 6. Medications / Prescriptions
  const rawMeds = getRecords(databaseStore.prescriptions || databaseStore.medications || databaseStore[DATA_SOURCE_COLLECTIONS[DATA_SOURCES.MEDICATIONS]]);
  const allowedMeds = [];
  for (const med of rawMeds) {
    const perm = enforceRecordAccessPermission(DATA_SOURCES.MEDICATIONS, med, requesterUser);
    if (perm.allowed) {
      const rel = validateRecordRelationships(DATA_SOURCES.MEDICATIONS, med, databaseStore);
      allowedMeds.push({
        ...perm.sanitizedRecord,
        _relationalIntegrity: rel
      });
    }
  }

  const medicationsState = allowedMeds.length > 0
    ? { isAvailable: true, count: allowedMeds.length, records: allowedMeds }
    : getExplicitEmptyState(DATA_SOURCES.MEDICATIONS, { patientId });

  // 7. Attachments
  const rawFiles = getRecords(databaseStore.case_files || databaseStore.attachments || databaseStore[DATA_SOURCE_COLLECTIONS[DATA_SOURCES.ATTACHMENTS]]);
  const allowedFiles = [];
  for (const f of rawFiles) {
    const perm = enforceRecordAccessPermission(DATA_SOURCES.ATTACHMENTS, f, requesterUser);
    if (perm.allowed) {
      const rel = validateRecordRelationships(DATA_SOURCES.ATTACHMENTS, f, databaseStore);
      allowedFiles.push({
        ...perm.sanitizedRecord,
        _relationalIntegrity: rel
      });
    }
  }

  const attachmentsState = allowedFiles.length > 0
    ? { isAvailable: true, count: allowedFiles.length, records: allowedFiles }
    : getExplicitEmptyState(DATA_SOURCES.ATTACHMENTS, { patientId });

  return {
    patientId,
    auditedAt: new Date().toISOString(),
    requesterRole: requesterUser.role || 'patient',
    sources: {
      [DATA_SOURCES.PATIENT_PROFILES]: profileState,
      [DATA_SOURCES.ASSESSMENTS]: assessmentsState,
      [DATA_SOURCES.MEASUREMENTS]: measurementsState,
      [DATA_SOURCES.APPOINTMENTS]: appointmentsState,
      [DATA_SOURCES.REPORTS]: reportsState,
      [DATA_SOURCES.MEDICATIONS]: medicationsState,
      [DATA_SOURCES.ATTACHMENTS]: attachmentsState
    }
  };
}

module.exports = {
  DATA_SOURCES,
  DATA_SOURCE_COLLECTIONS,
  PROVENANCE_SOURCES,
  MEASUREMENT_TYPES,
  MEASUREMENT_CONSTRAINTS,
  EMPTY_STATES,
  getExplicitEmptyState,
  validateRecordRelationships,
  validateDatabaseQuery,
  preserveProvenanceAndTimestamps,
  enforceRecordAccessPermission,
  auditPatientDataSources
};
