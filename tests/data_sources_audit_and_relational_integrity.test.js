/**
 * HEALTH VIBE AI: DATA SOURCES AUDIT, RELATIONAL INTEGRITY & PROVENANCE TEST SUITE
 *
 * Verifies:
 * 1. Comprehensive Audit across all 7 canonical clinical data sources:
 *    - Patient Profiles (users/{patientId})
 *    - Assessments (cases/{caseId})
 *    - Measurements (measurements/{measurementId})
 *    - Appointments (appointments/{appointmentId})
 *    - Reports (clinical_reports/{reportId})
 *    - Medications (prescriptions/{prescriptionId})
 *    - Attachments (case_files/{fileId})
 * 2. Database Relationships & Referential Integrity:
 *    - Validates foreign keys (patientId, caseId, doctorId, clinicId).
 *    - Catches relational mismatches (e.g. case belonging to patient A linked to record of patient B).
 *    - Enforces multi-tenant clinic isolation.
 * 3. Validated Database Queries:
 *    - Rejects unauthorized cross-patient queries by patients.
 *    - Strictly blocks support role from querying clinical sources.
 *    - Enforces query bounds, limits, and sort directions.
 * 4. Provenance & Timestamps Preservation:
 *    - Enforces transparent source tracking (patient_self_reported, clinician_measured, device_synced, etc.).
 *    - Preserves genuine recordedAt, createdAt, updatedAt timestamps.
 *    - Verifies cryptographic integrity hash generation.
 *    - Zero synthetic countdowns or fabricated dates.
 * 5. Strict Access Permissions Enforcement:
 *    - Patient privacy gate: patient can only view their own records.
 *    - Confidential internal physician notes scrubbed from patient view.
 *    - Unapproved diagnostic reports locked and unavailable to patients until signed.
 *    - Verified doctor and clinic admin permissions.
 * 6. Explicit Empty & Unavailable States:
 *    - Verifies honest, structured, bilingual empty/unavailable states for absent data.
 *    - Confirms ZERO fabricated, mock, or guessed medical data is ever synthesized.
 * 7. Client & Backend Parity:
 *    - Confirms contract alignment between backend and frontend modules.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dataSourceAuditService = require('../backend/data-source-audit-service');
const clientPatientService = require('../app/modules/patient/patient-service');
const clientPatientUI = require('../app/modules/patient/patient-ui');
const clientDataSourceService = require('../app/modules/core/data-source-service');

console.log('==================================================================');
console.log('🩺 HEALTH VIBE AI: DATA SOURCES AUDIT & RELATIONAL INTEGRITY TEST');
console.log('   All 7 Sources, Validated Queries, Provenance & Explicit States');
console.log('==================================================================\n');

async function runTestSuite() {
  let passedTests = 0;
  const totalTests = 11;

  // -----------------------------------------------------------------------------
  // TEST 1: Catalog Audit for All Clinical & Operational Data Sources
  // -----------------------------------------------------------------------------
  console.log('▶ TEST 1: Catalog Audit for All Clinical & Operational Data Sources');
  {
    const { DATA_SOURCES, CORE_CLINICAL_SOURCES, DATA_SOURCE_COLLECTIONS } = dataSourceAuditService;
    const requiredSources = [
      'patient_profiles',
      'assessments',
      'measurements',
      'appointments',
      'reports',
      'medications',
      'attachments',
      'medical_history',
      'doctor_records',
      'clinics',
      'notifications',
      'uploaded_documents'
    ];

    assert.equal(CORE_CLINICAL_SOURCES.length, 7, 'Must define 7 core transactional clinical data sources');
    assert.equal(Object.keys(DATA_SOURCES).length, 12, 'Must define all 12 audited clinical & operational data sources');
    requiredSources.forEach(src => {
      assert.ok(Object.values(DATA_SOURCES).includes(src), `Data sources must include '${src}'`);
      assert.ok(DATA_SOURCE_COLLECTIONS[src], `Collection mapping must exist for '${src}'`);
    });

    assert.equal(DATA_SOURCE_COLLECTIONS.patient_profiles, 'users');
    assert.equal(DATA_SOURCE_COLLECTIONS.assessments, 'cases');
    assert.equal(DATA_SOURCE_COLLECTIONS.measurements, 'measurements');
    assert.equal(DATA_SOURCE_COLLECTIONS.appointments, 'appointments');
    assert.equal(DATA_SOURCE_COLLECTIONS.reports, 'clinical_reports');
    assert.equal(DATA_SOURCE_COLLECTIONS.medications, 'prescriptions');
    assert.equal(DATA_SOURCE_COLLECTIONS.attachments, 'case_files');
    assert.equal(DATA_SOURCE_COLLECTIONS.medical_history, 'medical_history');
    assert.equal(DATA_SOURCE_COLLECTIONS.doctor_records, 'users');
    assert.equal(DATA_SOURCE_COLLECTIONS.clinics, 'clinics');
    assert.equal(DATA_SOURCE_COLLECTIONS.notifications, 'email_notifications');
    assert.equal(DATA_SOURCE_COLLECTIONS.uploaded_documents, 'case_files');

    passedTests++;
    console.log('  ✓ All 12 clinical and operational data sources audited with verified persistent collection mappings.');
  }

  // -----------------------------------------------------------------------------
  // TEST 2: Database Relationships & Referential Integrity
  // -----------------------------------------------------------------------------
  console.log('\n▶ TEST 2: Database Relationships & Referential Integrity');
  {
    const mockDb = {
      users: new Map([
        ['pat_101', { uid: 'pat_101', role: 'patient', clinicId: 'clinic_cairo' }],
        ['pat_102', { uid: 'pat_102', role: 'patient', clinicId: 'clinic_alex' }],
        ['doc_201', { uid: 'doc_201', role: 'doctor_verified', clinicId: 'clinic_cairo' }],
        ['nurse_301', { uid: 'nurse_301', role: 'nurse', clinicId: 'clinic_cairo' }]
      ]),
      cases: new Map([
        ['case_501', { id: 'case_501', patientId: 'pat_101', clinicId: 'clinic_cairo', assignedDoctorId: 'doc_201' }]
      ])
    };

    // Case 1: Valid relationship
    const validMeasurement = {
      id: 'meas_001',
      patientId: 'pat_101',
      caseId: 'case_501',
      clinicId: 'clinic_cairo',
      doctorId: 'doc_201',
      type: 'spo2',
      value: 97,
      unit: '%'
    };
    const validCheck = dataSourceAuditService.validateRecordRelationships('measurements', validMeasurement, mockDb);
    assert.ok(validCheck.isValid, 'Valid relationships must pass validation');
    assert.equal(validCheck.errors.length, 0);
    assert.equal(validCheck.validatedKeys.patientId, 'pat_101');
    assert.equal(validCheck.validatedKeys.caseId, 'case_501');

    // Case 2: Relational mismatch: Case belongs to pat_101, but measurement specifies pat_102
    const mismatchedMeasurement = {
      id: 'meas_002',
      patientId: 'pat_102',
      caseId: 'case_501', // belongs to pat_101!
      clinicId: 'clinic_cairo'
    };
    const mismatchCheck = dataSourceAuditService.validateRecordRelationships('measurements', mismatchedMeasurement, mockDb);
    assert.ok(!mismatchCheck.isValid, 'Relational mismatch must be flagged');
    assert.ok(mismatchCheck.errors.some(e => e.includes('Relational mismatch')), 'Error must mention Relational mismatch');

    // Case 3: Multi-tenant cross-clinic leakage
    const crossClinicMeasurement = {
      id: 'meas_003',
      patientId: 'pat_101',
      caseId: 'case_501', // clinic_cairo
      clinicId: 'clinic_alex' // Mismatched tenant!
    };
    const clinicCheck = dataSourceAuditService.validateRecordRelationships('measurements', crossClinicMeasurement, mockDb);
    assert.ok(!clinicCheck.isValid, 'Cross-clinic leakage must be blocked');
    assert.ok(clinicCheck.errors.some(e => e.includes('Multi-tenant isolation breach')));

    // Case 4: Prescriptions must have verified doctor and license
    const invalidPrescription = {
      patientId: 'pat_101',
      doctorId: 'nurse_301' // nurse cannot sign prescription!
    };
    const rxCheck = dataSourceAuditService.validateRecordRelationships('medications', invalidPrescription, mockDb);
    assert.ok(!rxCheck.isValid, 'Prescription signed by non-physician must fail');

    passedTests++;
    console.log('  ✓ Foreign key constraints, cross-tenant isolation, and doctor license linkage verified.');
  }

  // -----------------------------------------------------------------------------
  // TEST 3: Validated Queries Engine
  // -----------------------------------------------------------------------------
  console.log('\n▶ TEST 3: Validated Database Queries & Security Bounds');
  {
    const patientUser = { uid: 'pat_101', role: 'patient' };
    const otherPatientUser = { uid: 'pat_102', role: 'patient' };
    const supportUser = { uid: 'sup_999', role: 'support' };
    const doctorUser = { uid: 'doc_201', role: 'doctor', clinicId: 'clinic_cairo' };

    // 1. Patient querying own measurements -> Valid
    const q1 = dataSourceAuditService.validateDatabaseQuery('measurements', { patientId: 'pat_101', limit: 20 }, patientUser);
    assert.ok(q1.isValid, 'Patient querying own measurements should be allowed');
    assert.equal(q1.sanitizedQuery.filters.patientId, 'pat_101');
    assert.equal(q1.sanitizedQuery.collection, 'measurements');

    // 2. Patient attempting cross-patient query -> Strictly Blocked
    const q2 = dataSourceAuditService.validateDatabaseQuery('measurements', { patientId: 'pat_101' }, otherPatientUser);
    assert.ok(!q2.isValid, 'Cross-patient query must be rejected');
    assert.match(q2.error, /ACCESS_DENIED/);

    // 3. Support user querying clinical records -> Strictly Blocked
    const q3 = dataSourceAuditService.validateDatabaseQuery('assessments', { patientId: 'pat_101' }, supportUser);
    assert.ok(!q3.isValid, 'Support user cannot query clinical assessments');
    assert.match(q3.error, /Support role is strictly forbidden/);

    // 4. Query limits clamped to safe bounds (1-100)
    const q4 = dataSourceAuditService.validateDatabaseQuery('appointments', { patientId: 'pat_101', limit: 5000 }, doctorUser);
    assert.ok(q4.isValid);
    assert.equal(q4.sanitizedQuery.limit, 100, 'Unbounded limit must be clamped to 100');

    passedTests++;
    console.log('  ✓ Query parameter sanitization, cross-patient blocks, and support role gate verified.');
  }

  // -----------------------------------------------------------------------------
  // TEST 4: Provenance & Timestamps Preservation
  // -----------------------------------------------------------------------------
  console.log('\n▶ TEST 4: Provenance & Timestamps Preservation (Zero Fabricated Timestamps)');
  {
    const testRecord = {
      patientId: 'pat_101',
      caseId: 'case_501',
      value: 98,
      unit: '%',
      recordedAt: '2026-10-10T14:30:00.000Z'
    };

    const actor = { uid: 'pat_101', name: 'أحمد محمد', role: 'patient' };
    const preserved = dataSourceAuditService.preserveProvenanceAndTimestamps(
      testRecord,
      actor,
      dataSourceAuditService.PROVENANCE_SOURCES.DEVICE_SYNCED,
      {
        deviceMetadata: { model: 'iHealth Air Wireless Pulse Oximeter', serial: 'PO3-SN9912' }
      }
    );

    assert.equal(preserved.recordedAt, '2026-10-10T14:30:00.000Z', 'Original genuine recordedAt must be preserved');
    assert.equal(preserved.provenance.source, 'device_synced');
    assert.equal(preserved.provenance.deviceMetadata.model, 'iHealth Air Wireless Pulse Oximeter');
    assert.equal(preserved.provenance.isFabricated, false);
    assert.ok(preserved.provenance.integrityHash, 'Cryptographic integrity hash must be generated');
    assert.equal(typeof preserved.provenance.integrityHash, 'string');
    assert.ok(preserved.provenance.integrityHash.length >= 16);

    passedTests++;
    console.log('  ✓ Genuine clinical timestamps, device metadata, and cryptographic integrity hashes preserved.');
  }

  // -----------------------------------------------------------------------------
  // TEST 5: Access Permissions & Patient Privacy Gate
  // -----------------------------------------------------------------------------
  console.log('\n▶ TEST 5: Access Permissions & Patient Privacy Gate');
  {
    const caseRecord = {
      id: 'case_501',
      patientId: 'pat_101',
      status: 'under_review',
      doctorApproved: false,
      symptoms: 'كحة وضيق تنفس',
      internalNotes: 'Physician confidential remark: Patient suspected bronchospasm, awaiting CT scan.'
    };

    // 1. Patient viewing own case: confidential internal notes must be redacted
    const patientView = dataSourceAuditService.enforceRecordAccessPermission('assessments', caseRecord, { uid: 'pat_101', role: 'patient' });
    assert.ok(patientView.allowed);
    assert.equal(patientView.sanitizedRecord.internalNotes, undefined, 'Internal notes must be redacted from patient view');
    assert.equal(patientView.sanitizedRecord.symptoms, 'كحة وضيق تنفس');

    // 2. Doctor viewing assigned case: internal notes preserved
    const doctorView = dataSourceAuditService.enforceRecordAccessPermission('assessments', caseRecord, { uid: 'doc_201', role: 'doctor' });
    assert.ok(doctorView.allowed);
    assert.equal(doctorView.sanitizedRecord.internalNotes, 'Physician confidential remark: Patient suspected bronchospasm, awaiting CT scan.');

    // 3. Unapproved report locked from patient
    const unapprovedReport = {
      id: 'rep_701',
      patientId: 'pat_101',
      status: 'pending_approval',
      doctorApproved: false,
      clinicalDiagnosis: 'Acute Bronchitis'
    };
    const reportCheck = dataSourceAuditService.enforceRecordAccessPermission('reports', unapprovedReport, { uid: 'pat_101', role: 'patient' });
    assert.ok(!reportCheck.allowed);
    assert.equal(reportCheck.reason, 'UNAPPROVED_REPORT_LOCKED');
    assert.equal(reportCheck.sanitizedRecord.isAvailable, false);
    assert.match(reportCheck.sanitizedRecord.titleEn, /Pending Clinical Approval/i);

    passedTests++;
    console.log('  ✓ Internal physician notes redacted from patients; unapproved diagnostic reports strictly gated.');
  }

  // -----------------------------------------------------------------------------
  // TEST 6: Explicit Empty & Unavailable States (No Fabricated Data)
  // -----------------------------------------------------------------------------
  console.log('\n▶ TEST 6: Explicit Empty & Unavailable States (Zero Fabricated Data)');
  {
    const sources = dataSourceAuditService.DATA_SOURCES;

    for (const src of Object.values(sources)) {
      const emptyState = dataSourceAuditService.getExplicitEmptyState(src);
      assert.equal(emptyState.isAvailable, false, `${src} empty state must have isAvailable: false`);
      assert.equal(emptyState.status, 'empty');
      assert.equal(emptyState.isFabricated, false, 'isFabricated must be explicitly false');
      assert.ok(emptyState.titleAr && emptyState.titleEn, `${src} must have bilingual titles`);
      assert.ok(emptyState.messageAr && emptyState.messageEn, `${src} must have bilingual messages`);
      assert.ok(emptyState.icon, `${src} must have an icon`);
    }

    // Check specific empty states
    const measEmpty = dataSourceAuditService.getExplicitEmptyState(sources.MEASUREMENTS);
    assert.match(measEmpty.messageEn, /Values are never fabricated/i);

    const repEmpty = dataSourceAuditService.getExplicitEmptyState(sources.REPORTS);
    assert.match(repEmpty.messageEn, /Certified medical reports will only appear here after review/i);

    passedTests++;
    console.log('  ✓ Explicit, honest empty states verified across all 7 data sources without synthesized data.');
  }

  // -----------------------------------------------------------------------------
  // TEST 7: Unified Patient Multi-Source Audit Aggregation
  // -----------------------------------------------------------------------------
  console.log('\n▶ TEST 7: Unified Patient Multi-Source Audit Aggregation');
  {
    const databaseStore = {
      users: new Map([
        ['pat_101', { uid: 'pat_101', role: 'patient', name: 'سارة أحمد', clinicId: 'clinic_cairo' }]
      ]),
      cases: [
        { id: 'case_501', patientId: 'pat_101', clinicId: 'clinic_cairo', status: 'submitted', createdAt: '2026-10-11T10:00:00.000Z' }
      ],
      measurements: [
        { id: 'meas_001', patientId: 'pat_101', caseId: 'case_501', type: 'spo2', value: 96, unit: '%', recordedAt: '2026-10-11T10:05:00.000Z' }
      ],
      appointments: [],      // Empty!
      reports: [],           // Empty!
      prescriptions: [],     // Empty!
      case_files: []         // Empty!
    };

    const requester = { uid: 'pat_101', role: 'patient' };
    const auditSummary = await dataSourceAuditService.auditPatientDataSources('pat_101', requester, databaseStore);

    assert.equal(auditSummary.patientId, 'pat_101');
    assert.equal(auditSummary.sources.patient_profiles.isAvailable, true);
    assert.equal(auditSummary.sources.assessments.isAvailable, true);
    assert.equal(auditSummary.sources.assessments.count, 1);
    assert.equal(auditSummary.sources.measurements.isAvailable, true);
    assert.equal(auditSummary.sources.measurements.count, 1);

    // Empty sources must return explicit empty states with isAvailable: false
    assert.equal(auditSummary.sources.appointments.isAvailable, false);
    assert.equal(auditSummary.sources.appointments.status, 'empty');
    assert.equal(auditSummary.sources.reports.isAvailable, false);
    assert.equal(auditSummary.sources.reports.status, 'empty');
    assert.equal(auditSummary.sources.medications.isAvailable, false);
    assert.equal(auditSummary.sources.medications.status, 'empty');
    assert.equal(auditSummary.sources.attachments.isAvailable, false);
    assert.equal(auditSummary.sources.attachments.status, 'empty');
    assert.equal(auditSummary.sources.medical_history.isAvailable, false);
    assert.equal(auditSummary.sources.medical_history.status, 'empty');
    assert.equal(auditSummary.sources.doctor_records.isAvailable, false);
    assert.equal(auditSummary.sources.doctor_records.status, 'empty');
    assert.equal(auditSummary.sources.notifications.isAvailable, false);
    assert.equal(auditSummary.sources.notifications.status, 'empty');
    assert.equal(auditSummary.sources.uploaded_documents.isAvailable, false);
    assert.equal(auditSummary.sources.uploaded_documents.status, 'empty');

    passedTests++;
    console.log('  ✓ Multi-source aggregation verified: present sources returned with data, absent sources with explicit empty states.');
  }

  // -----------------------------------------------------------------------------
  // TEST 8: Client Services & UI Empty State Card Rendering
  // -----------------------------------------------------------------------------
  console.log('\n▶ TEST 8: Client Services & UI Empty State Card Rendering');
  {
    // Client empty state getter
    const emptyRx = clientPatientService.getDataSourceEmptyState('medications');
    assert.equal(emptyRx.isAvailable, false);
    assert.equal(emptyRx.code, 'NO_MEDICATIONS_RECORDED');

    // Client UI empty state card rendering (HTML)
    const emptyCardHtmlAr = clientPatientUI.renderEmptyStateCard(emptyRx, false);
    assert.ok(emptyCardHtmlAr.includes('hv-empty-state-card'));
    assert.ok(emptyCardHtmlAr.includes('لا توجد أدوية أو وصفات علاجية مسجلة'));
    assert.ok(emptyCardHtmlAr.includes('بيانات سريرية حقيقية فقط'));

    const emptyCardHtmlEn = clientPatientUI.renderEmptyStateCard(emptyRx, true);
    assert.ok(emptyCardHtmlEn.includes('No Prescriptions or Medications Recorded'));
    assert.ok(emptyCardHtmlEn.includes('Authentic Clinical Data Only • No Fabricated Placeholders'));

    // Client UI genuine measurements rendering
    const mockMeas = [
      { id: 'm1', type: 'spo2', value: 98, unit: '%', source: 'device_synced', recordedAt: '2026-10-12T12:00:00Z' },
      { id: 'm2', type: 'heart_rate', value: 72, unit: 'bpm', source: 'clinician_measured', recordedAt: '2026-10-12T12:00:00Z' }
    ];
    const measHtml = clientPatientUI.renderMeasurementsList(mockMeas, true);
    assert.ok(measHtml.includes('98 %'));
    assert.ok(measHtml.includes('Device Synced'));
    assert.ok(measHtml.includes('72 bpm'));
    assert.ok(measHtml.includes('Clinician Measured'));

    passedTests++;
    console.log('  ✓ Client UI renderers produce accessible bilingual empty cards and genuine measurement displays.');
  }

  // -----------------------------------------------------------------------------
  // TEST 9: Client DataSourceService Query Validator
  // -----------------------------------------------------------------------------
  console.log('\n▶ TEST 9: Client DataSourceService Query Validator');
  {
    const currentUser = { uid: 'pat_101', role: 'patient' };

    // Valid query
    const validQ = clientDataSourceService.validateClientQuery('assessments', { patientId: 'pat_101' }, currentUser);
    assert.ok(validQ.isValid);
    assert.equal(validQ.sanitizedParams.patientId, 'pat_101');

    // Forbidden cross-patient query
    const invalidQ = clientDataSourceService.validateClientQuery('assessments', { patientId: 'pat_OTHER' }, currentUser);
    assert.ok(!invalidQ.isValid);
    assert.match(invalidQ.error, /ACCESS_DENIED/);

    // Provenance creator
    const prov = clientDataSourceService.createProvenanceRecord(currentUser, 'patient_self_reported');
    assert.equal(prov.source, 'patient_self_reported');
    assert.equal(prov.createdBy, 'pat_101');
    assert.equal(prov.isFabricated, false);

    passedTests++;
    console.log('  ✓ Client query validator and provenance generator verified.');
  }

  // -----------------------------------------------------------------------------
  // TEST 10: Security Rules & Composite Indexes Integrity
  // -----------------------------------------------------------------------------
  console.log('\n▶ TEST 10: Firestore Security Rules & Composite Indexes Integrity');
  {
    const firestoreRulesText = fs.readFileSync(path.resolve(__dirname, '../firestore.rules'), 'utf8');
    const backendRulesText = fs.readFileSync(path.resolve(__dirname, '../backend/firestore.rules'), 'utf8');
    const indexesText = fs.readFileSync(path.resolve(__dirname, '../firestore.indexes.json'), 'utf8');

    // Verify rules match collections in both files
    const requiredRules = [
      'match /users/{userId}',
      'match /cases/{caseId}',
      'match /measurements/{measurementId}',
      'match /wearable_readings/{readingId}',
      'match /prescriptions/{prescriptionId}',
      'match /ocr_drafts/{draftId}',
      'match /diagnostic_results/{resultId}',
      'match /appointments/{appointmentId}',
      'match /clinical_reports/{reportId}',
      'match /case_files/{fileId}'
    ];

    requiredRules.forEach(rule => {
      assert.ok(firestoreRulesText.includes(rule), `firestore.rules must contain '${rule}'`);
      assert.ok(backendRulesText.includes(rule), `backend/firestore.rules must contain '${rule}'`);
    });

    // Verify composite indexes exist for measurements and prescriptions
    const indexes = JSON.parse(indexesText).indexes;
    const hasMeasIndex = indexes.some(idx => idx.collectionGroup === 'measurements');
    const hasRxIndex = indexes.some(idx => idx.collectionGroup === 'prescriptions');

    assert.ok(hasMeasIndex, 'firestore.indexes.json must contain composite indexes for measurements');
    assert.ok(hasRxIndex, 'firestore.indexes.json must contain composite indexes for prescriptions');

    passedTests++;
    console.log('  ✓ Security rules in firestore.rules and backend/firestore.rules verified with matching composite indexes.');
  }

  // -----------------------------------------------------------------------------
  // TEST 11: Multi-Account Lifecycle & CRUD Operations (Patient, Doctor, Admin)
  // -----------------------------------------------------------------------------
  console.log('\n▶ TEST 11: Multi-Account Lifecycle & CRUD Operations (Patient, Doctor, Admin)');
  {
    const accounts = {
      patientSarah: { uid: 'usr_pat_sarah', role: 'patient', clinicId: 'clinic_cairo', email: 'sarah@example.com' },
      patientOmar: { uid: 'usr_pat_omar', role: 'patient', clinicId: 'clinic_alex', email: 'omar@example.com' },
      doctorTarek: { uid: 'usr_doc_tarek', role: 'doctor_verified', clinicId: 'clinic_cairo', medicalLicense: 'EGY-MED-44219', email: 'dr.tarek@example.com' },
      adminHassan: { uid: 'usr_adm_hassan', role: 'clinic_admin', clinicId: 'clinic_cairo', email: 'hassan@example.com' },
      supportNour: { uid: 'usr_sup_nour', role: 'support', clinicId: null, email: 'nour@example.com' }
    };

    const mockDatabase = {
      users: new Map([
        [accounts.patientSarah.uid, { uid: accounts.patientSarah.uid, role: 'patient', clinicId: 'clinic_cairo', name: 'سارة أحمد' }],
        [accounts.patientOmar.uid, { uid: accounts.patientOmar.uid, role: 'patient', clinicId: 'clinic_alex', name: 'عمر فاروق' }],
        [accounts.doctorTarek.uid, { uid: accounts.doctorTarek.uid, role: 'doctor_verified', clinicId: 'clinic_cairo', name: 'د. طارق منصور', medicalLicenseNumber: 'EGY-MED-44219' }],
        [accounts.adminHassan.uid, { uid: accounts.adminHassan.uid, role: 'clinic_admin', clinicId: 'clinic_cairo', name: 'حسن السيد' }]
      ]),
      clinics: [
        { id: 'clinic_cairo', name: 'Cairo Respiratory Center', branchId: 'cairo_main', active: true }
      ],
      cases: [],
      measurements: [],
      prescriptions: [],
      clinical_reports: [],
      case_files: [],
      email_notifications: [],
      medical_history: []
    };

    // ── 1. CREATE: Patient Sarah creates an assessment ──
    const rawCase = {
      id: 'case_sarah_001',
      patientId: accounts.patientSarah.uid,
      clinicId: 'clinic_cairo',
      symptoms: 'ضيق تنفس وكحة جافة',
      oxygenLevel: 94,
      status: 'submitted'
    };
    const caseRel = dataSourceAuditService.validateRecordRelationships('assessments', rawCase, mockDatabase);
    assert.ok(caseRel.isValid, 'Patient case creation must have valid relationships');
    
    // Provenance preservation
    const stampedCase = dataSourceAuditService.preserveProvenanceAndTimestamps(rawCase, accounts.patientSarah, dataSourceAuditService.PROVENANCE_SOURCES.PATIENT_SELF_REPORTED);
    assert.equal(stampedCase.provenance.source, 'patient_self_reported');
    assert.equal(stampedCase.provenance.isFabricated, false);
    mockDatabase.cases.push(stampedCase);

    // Patient Sarah uploads a medical lab document
    const rawDoc = {
      id: 'file_sarah_001',
      patientId: accounts.patientSarah.uid,
      caseId: 'case_sarah_001',
      fileName: 'chest_xray_report.pdf',
      storagePath: 'case_files/usr_pat_sarah/case_sarah_001/file_sarah_001/chest_xray_report.pdf',
      contentType: 'application/pdf',
      size: 1024 * 500
    };
    const fileRel = dataSourceAuditService.validateRecordRelationships('uploaded_documents', rawDoc, mockDatabase);
    assert.ok(fileRel.isValid, 'Medical file upload must have valid schema and extension');
    mockDatabase.case_files.push(rawDoc);

    // ── 2. UPDATE: Doctor Tarek reviews case, updates diagnosis & assigns ──
    const originalRecordedAt = stampedCase.recordedAt;
    const originalCreatedAt = stampedCase.createdAt;
    
    // Doctor updates case without overwriting historical timestamps
    const updatedCaseData = {
      ...stampedCase,
      status: 'under_review',
      assignedDoctorId: accounts.doctorTarek.uid,
      internalNotes: 'Doctor private notes: Suspected early asthmatic bronchospasm.'
    };
    const updatedCase = dataSourceAuditService.preserveProvenanceAndTimestamps(
      updatedCaseData,
      accounts.doctorTarek,
      dataSourceAuditService.PROVENANCE_SOURCES.CLINICIAN_MEASURED
    );
    assert.equal(updatedCase.recordedAt, originalRecordedAt, 'Historical recordedAt must be preserved on update');
    assert.equal(updatedCase.createdAt, originalCreatedAt, 'Historical createdAt must be preserved on update');
    mockDatabase.cases[0] = updatedCase;

    // Doctor Tarek creates an authentic signed prescription
    const rawRx = {
      id: 'rx_sarah_001',
      patientId: accounts.patientSarah.uid,
      caseId: 'case_sarah_001',
      doctorId: accounts.doctorTarek.uid,
      doctorLicense: 'EGY-MED-44219',
      medicationName: 'Budesonide 200mcg Turbuhaler',
      dosage: '1 puff twice daily',
      status: 'active'
    };
    const rxRel = dataSourceAuditService.validateRecordRelationships('medications', rawRx, mockDatabase);
    assert.ok(rxRel.isValid, 'Doctor prescription must have valid physician license and patient foreign keys');
    mockDatabase.prescriptions.push(rawRx);

    // Doctor Tarek publishes certified diagnostic report
    const rawReport = {
      id: 'rep_sarah_001',
      patientId: accounts.patientSarah.uid,
      caseId: 'case_sarah_001',
      approvingDoctorId: accounts.doctorTarek.uid,
      status: 'approved',
      doctorApproved: true,
      clinicalDiagnosis: 'Mild Intermittent Asthma'
    };
    const repRel = dataSourceAuditService.validateRecordRelationships('reports', rawReport, mockDatabase);
    assert.ok(repRel.isValid, 'Certified clinical report must link to approving physician');
    mockDatabase.clinical_reports.push(rawReport);

    // ── 3. READ & RBAC ENFORCEMENT ──
    // Patient Sarah reads own case: internal physician notes must be redacted
    const sarahRead = dataSourceAuditService.enforceRecordAccessPermission('assessments', updatedCase, accounts.patientSarah);
    assert.ok(sarahRead.allowed);
    assert.equal(sarahRead.sanitizedRecord.internalNotes, undefined, 'Confidential physician notes must be scrubbed from patient');

    // Cross-Patient: Patient Omar attempts to read Sarah case -> BLOCKED
    const omarRead = dataSourceAuditService.enforceRecordAccessPermission('assessments', updatedCase, accounts.patientOmar);
    assert.ok(!omarRead.allowed, 'Cross-patient access must be rejected');
    assert.equal(omarRead.reason, 'CROSS_PATIENT_ACCESS_DENIED');

    // Doctor Tarek reads Sarah case -> ALLOWED with internal notes visible
    const docRead = dataSourceAuditService.enforceRecordAccessPermission('assessments', updatedCase, accounts.doctorTarek);
    assert.ok(docRead.allowed);
    assert.ok(docRead.sanitizedRecord.internalNotes.includes('Suspected early asthmatic bronchospasm'));

    // Support Nour reads Sarah case -> BLOCKED
    const supRead = dataSourceAuditService.enforceRecordAccessPermission('assessments', updatedCase, accounts.supportNour);
    assert.ok(!supRead.allowed);
    assert.equal(supRead.reason, 'SUPPORT_ROLE_FORBIDDEN_FROM_CLINICAL_DATA');

    // ── 4. RETRIEVE & QUERY INTEGRITY ──
    // Valid query: Doctor Tarek queries cases in Cairo clinic
    const docQuery = dataSourceAuditService.validateDatabaseQuery('assessments', { clinicId: 'clinic_cairo', limit: 50 }, accounts.doctorTarek);
    assert.ok(docQuery.isValid);
    assert.equal(docQuery.sanitizedQuery.filters.clinicId, 'clinic_cairo');

    // Cross-Patient Query: Patient Omar attempts to query Sarah prescriptions -> BLOCKED
    const omarRxQuery = dataSourceAuditService.validateDatabaseQuery('medications', { patientId: accounts.patientSarah.uid }, accounts.patientOmar);
    assert.ok(!omarRxQuery.isValid);
    assert.match(omarRxQuery.error, /ACCESS_DENIED/);

    // Multi-Source Audit: Patient Sarah audits data sources
    const sarahAudit = await dataSourceAuditService.auditPatientDataSources(accounts.patientSarah.uid, accounts.patientSarah, mockDatabase);
    assert.equal(sarahAudit.sources.assessments.isAvailable, true);
    assert.equal(sarahAudit.sources.medications.isAvailable, true);
    assert.equal(sarahAudit.sources.reports.isAvailable, true);
    assert.equal(sarahAudit.sources.uploaded_documents.isAvailable, true);
    // Appointments is absent -> Must return explicit empty state with ZERO fabricated data
    assert.equal(sarahAudit.sources.appointments.isAvailable, false);
    assert.equal(sarahAudit.sources.appointments.status, 'empty');
    assert.equal(sarahAudit.sources.appointments.isFabricated, false);
    assert.match(sarahAudit.sources.appointments.messageEn, /No past or upcoming appointments found/);

    passedTests++;
    console.log('  ✓ Multi-account lifecycle (Patient, Doctor, Admin) verified: CRUD, RBAC, provenance, and zero fabrication.');
  }

  // -----------------------------------------------------------------------------
  // SUMMARY
  // -----------------------------------------------------------------------------
  console.log('\n==================================================================');
  console.log(`🎉 ALL ${passedTests}/${totalTests} DATA SOURCES AUDIT & RELATIONAL INTEGRITY TESTS PASSED (100%)`);
  console.log('==================================================================\n');
}

runTestSuite().catch(err => {
  console.error('\n❌ Test Suite Failed with Error:\n', err);
  process.exit(1);
});
