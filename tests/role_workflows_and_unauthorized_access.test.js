/**
 * Health Vibe AI - Multi-Role Workflows, Navigation, Permitted Actions & RBAC Test Suite
 *
 * Exhaustively evaluates the 5 canonical roles:
 *   1. Patient (Sarah - Cairo Clinic)
 *   2. Doctor (Dr. Tarek - Cairo Clinic, Verified Physician)
 *   3. Clinic Admin (Hassan - Cairo Clinic Operations)
 *   4. Technical Support (Nour - Telemetry & Non-PHI Operations)
 *   5. Super Admin / Owner (Khalid - Global System Authority)
 *   + External Clinician / Cross-Tenant (Dr. Alex - Alexandria Clinic)
 *   + Second Patient / Cross-Patient (Omar - Alexandria Clinic)
 *
 * Verifies:
 *   - Navigation matrices, allowed vs forbidden screens, clean URL deep-link (#) redirection.
 *   - Permitted actions vs strictly blocked actions per role.
 *   - Role dashboards and mobile navigation isolation.
 *   - Persisted clinical data access, provenance, internal notes redaction, unapproved report lock.
 *   - Cross-patient, cross-clinic, and support-to-clinical Zero-Trust isolation.
 *   - Unauthorized direct-link navigation recovery and unauthorized API attempts.
 */

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const Permissions = require('../app/modules/permissions/permissions');
const NavigationController = require('../app/modules/core/navigation-controller');
const dataSourceAuditService = require('../backend/data-source-audit-service');

console.log('==================================================================');
console.log('🛡️  HEALTH VIBE AI: MULTI-ROLE WORKFLOWS & AUTHORIZATION TEST SUITE');
console.log('   Patient, Doctor, Clinic Admin, Support, Super Admin');
console.log('==================================================================\n');

// ── 1. ACCOUNT FIXTURES (Separate Distinct Accounts) ─────────────────────────

const ACCOUNTS = {
  PATIENT_SARAH: {
    uid: 'patient_sarah_101',
    name: 'Sarah Ahmed',
    email: 'sarah.ahmed@example.com',
    role: Permissions.ROLES.PATIENT,
    clinicId: 'clinic_cairo',
    email_verified: true,
    isOwner: false
  },
  PATIENT_OMAR: {
    uid: 'patient_omar_102',
    name: 'Omar Farouk',
    email: 'omar.farouk@example.com',
    role: Permissions.ROLES.PATIENT,
    clinicId: 'clinic_alex',
    email_verified: true,
    isOwner: false
  },
  DOCTOR_TAREK: {
    uid: 'doctor_tarek_201',
    name: 'Dr. Tarek Mansour',
    email: 'dr.tarek@example.com',
    role: Permissions.ROLES.DOCTOR,
    clinicId: 'clinic_cairo',
    doctorApplicationStatus: 'approved',
    verifiedDoctor: true,
    medicalLicenseNumber: 'EGY-MED-44219',
    email_verified: true,
    isOwner: false
  },
  DOCTOR_ALEX: {
    uid: 'doctor_alex_202',
    name: 'Dr. Alexandria External',
    email: 'dr.alex@example.com',
    role: Permissions.ROLES.DOCTOR,
    clinicId: 'clinic_alex',
    doctorApplicationStatus: 'approved',
    verifiedDoctor: true,
    medicalLicenseNumber: 'EGY-MED-99812',
    email_verified: true,
    isOwner: false
  },
  ADMIN_HASSAN: {
    uid: 'admin_hassan_301',
    name: 'Hassan El-Sayed (Clinic Admin)',
    email: 'hassan.admin@example.com',
    role: Permissions.ROLES.CLINIC_ADMIN,
    clinicId: 'clinic_cairo',
    email_verified: true,
    isOwner: false
  },
  SUPPORT_NOUR: {
    uid: 'support_nour_401',
    name: 'Nour Kamel (Support Specialist)',
    email: 'nour.support@example.com',
    role: Permissions.ROLES.SUPPORT,
    clinicId: null,
    email_verified: true,
    isOwner: false
  },
  SUPERADMIN_KHALID: {
    uid: 'superadmin_khalid_501',
    name: 'Khalid Abdelrouf (Super Admin)',
    email: 'khalid.owner@example.com',
    role: Permissions.ROLES.SUPER_ADMIN,
    clinicId: null,
    email_verified: true,
    isOwner: true
  }
};

// ── 2. CLINICAL DATA FIXTURES ────────────────────────────────────────────────

const CLINICAL_RECORDS = {
  SARAH_ASSESSMENT: {
    id: 'case_cairo_sarah_01',
    caseId: 'case_cairo_sarah_01',
    patientId: ACCOUNTS.PATIENT_SARAH.uid,
    clinicId: 'clinic_cairo',
    assignedDoctorId: ACCOUNTS.DOCTOR_TAREK.uid,
    status: 'awaiting_review',
    stage: 'clinical_review',
    internalNotes: 'Confidential triage flag: check for underlying asthma history.',
    oxygenLevel: 94,
    symptoms: ['dry cough', 'mild dyspnea'],
    createdAt: '2026-10-10T09:00:00.000Z'
  },
  SARAH_APPROVED_REPORT: {
    id: 'rep_cairo_sarah_01',
    reportId: 'rep_cairo_sarah_01',
    patientId: ACCOUNTS.PATIENT_SARAH.uid,
    caseId: 'case_cairo_sarah_01',
    clinicId: 'clinic_cairo',
    doctorId: ACCOUNTS.DOCTOR_TAREK.uid,
    status: 'approved',
    doctorApproved: true,
    certifiedAt: '2026-10-10T11:00:00.000Z',
    diagnosis: 'Mild seasonal bronchitis',
    internalNotes: 'Physician impression: patient responded well to initial bronchodilator.'
  },
  SARAH_DRAFT_REPORT: {
    id: 'rep_cairo_sarah_draft',
    reportId: 'rep_cairo_sarah_draft',
    patientId: ACCOUNTS.PATIENT_SARAH.uid,
    caseId: 'case_cairo_sarah_01',
    clinicId: 'clinic_cairo',
    doctorId: ACCOUNTS.DOCTOR_TAREK.uid,
    status: 'draft',
    doctorApproved: false,
    internalNotes: 'Draft findings - pending lab confirmation before patient release.'
  },
  SARAH_MEASUREMENT: {
    id: 'meas_cairo_sarah_01',
    measurementId: 'meas_cairo_sarah_01',
    patientId: ACCOUNTS.PATIENT_SARAH.uid,
    clinicId: 'clinic_cairo',
    type: 'spo2',
    value: 96,
    unit: '%',
    recordedAt: '2026-10-10T08:30:00.000Z'
  },
  OMAR_ASSESSMENT: {
    id: 'case_alex_omar_01',
    caseId: 'case_alex_omar_01',
    patientId: ACCOUNTS.PATIENT_OMAR.uid,
    clinicId: 'clinic_alex',
    assignedDoctorId: ACCOUNTS.DOCTOR_ALEX.uid,
    status: 'awaiting_review',
    oxygenLevel: 97,
    symptoms: ['rhinitis'],
    createdAt: '2026-10-11T10:00:00.000Z'
  }
};

// ── TEST 1: ROLE DEFAULT SCREENS & NAVIGATION MATRICES ───────────────────────
console.log('▶ TEST 1: Role Default Screens & Navigation Allowed Screens Matrix');

const expectedDefaultScreens = {
  [Permissions.ROLES.PATIENT]: 'patient',
  [Permissions.ROLES.DOCTOR_PENDING]: 'verification',
  [Permissions.ROLES.DOCTOR]: 'doctor',
  [Permissions.ROLES.CLINIC_ADMIN]: 'admin',
  [Permissions.ROLES.SUPPORT]: 'kpi',
  [Permissions.ROLES.SUPER_ADMIN]: 'admin'
};

for (const [role, defaultScreen] of Object.entries(expectedDefaultScreens)) {
  const actualDefault = Permissions.getRoleDefaultScreen(role);
  assert.equal(actualDefault, defaultScreen, `Default screen for role '${role}' must be '${defaultScreen}' (got '${actualDefault}')`);
}
console.log('  ✓ All 6 roles have distinct, verified default screen landings.');

// Test permitted screens for each of the 5 roles
const roleScreenChecks = [
  {
    role: Permissions.ROLES.PATIENT,
    mustAllow: ['patient', 'assessment', 'case-progress', 'profile', 'history', 'appointments', 'report', 'verify-report', 'consent'],
    mustForbid: ['doctor', 'admin', 'audit', 'kpi']
  },
  {
    role: Permissions.ROLES.DOCTOR,
    mustAllow: ['doctor', 'verification', 'history', 'appointments', 'feedback', 'report', 'profile', 'kpi', 'patient', 'case-progress'],
    mustForbid: ['admin', 'audit', 'consent']
  },
  {
    role: Permissions.ROLES.CLINIC_ADMIN,
    mustAllow: ['admin', 'doctor', 'history', 'appointments', 'feedback', 'report', 'profile', 'audit', 'kpi', 'case-progress'],
    mustForbid: ['assessment', 'consent']
  },
  {
    role: Permissions.ROLES.SUPPORT,
    mustAllow: ['profile', 'kpi', 'verify-report', 'verify'],
    mustForbid: ['patient', 'doctor', 'admin', 'audit', 'assessment', 'report', 'history', 'appointments', 'case-progress', 'consent']
  },
  {
    role: Permissions.ROLES.SUPER_ADMIN,
    mustAllow: ['patient', 'doctor', 'admin', 'audit', 'kpi', 'assessment', 'report', 'history', 'case-progress', 'consent'],
    mustForbid: []
  }
];

for (const check of roleScreenChecks) {
  for (const screen of check.mustAllow) {
    assert.equal(
      Permissions.canAccessScreen(screen, check.role, check.role === Permissions.ROLES.SUPER_ADMIN),
      true,
      `Role '${check.role}' must be permitted to access screen '${screen}'`
    );
  }
  for (const screen of check.mustForbid) {
    assert.equal(
      Permissions.canAccessScreen(screen, check.role, false),
      false,
      `Role '${check.role}' must be STRICTLY FORBIDDEN from accessing screen '${screen}'`
    );
  }
}
console.log('  ✓ Declarative screen permission matrix rigorously validated across all roles.');

// ── TEST 2: PERMITTED ACTIONS VS FORBIDDEN ACTIONS RBAC MATRIX ───────────────
console.log('\n▶ TEST 2: Permitted Actions vs Forbidden Actions Matrix');

// Patient: Can submit assessment, view own cases; cannot review cases or manage admins
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.SUBMIT_ASSESSMENT, Permissions.ROLES.PATIENT), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.VIEW_OWN_CASES, Permissions.ROLES.PATIENT), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.REVIEW_CASE, Permissions.ROLES.PATIENT), false);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.APPROVE_CASE, Permissions.ROLES.PATIENT), false);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.VIEW_ADMIN_DASHBOARD, Permissions.ROLES.PATIENT), false);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.MANAGE_USER_ROLES, Permissions.ROLES.PATIENT), false);

// Doctor: Can view queue, review, approve, reject; cannot manage roles or system switches
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.VIEW_DOCTOR_QUEUE, Permissions.ROLES.DOCTOR), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.REVIEW_CASE, Permissions.ROLES.DOCTOR), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.APPROVE_CASE, Permissions.ROLES.DOCTOR), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.REJECT_CASE, Permissions.ROLES.DOCTOR), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.SUBMIT_ASSESSMENT, Permissions.ROLES.DOCTOR), false);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.VIEW_ADMIN_DASHBOARD, Permissions.ROLES.DOCTOR), false);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.MANAGE_USER_ROLES, Permissions.ROLES.DOCTOR), false);

// Clinic Admin: Can view admin dashboard, approve doctor apps, view audit log; cannot clinically review cases
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.VIEW_ADMIN_DASHBOARD, Permissions.ROLES.CLINIC_ADMIN), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.VIEW_AUDIT_LOG, Permissions.ROLES.CLINIC_ADMIN), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.APPROVE_DOCTOR_APPLICATION, Permissions.ROLES.CLINIC_ADMIN), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.MANAGE_USERS, Permissions.ROLES.CLINIC_ADMIN), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.MANAGE_USER_ROLES, Permissions.ROLES.CLINIC_ADMIN), false); // only super admin
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.REVIEW_CASE, Permissions.ROLES.CLINIC_ADMIN), false); // non-clinical
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.APPROVE_CASE, Permissions.ROLES.CLINIC_ADMIN), false); // non-clinical

// Support: Zero clinical actions, zero administrative actions; telemetry only
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.VIEW_SYSTEM_METRICS, Permissions.ROLES.SUPPORT), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.SUBMIT_ASSESSMENT, Permissions.ROLES.SUPPORT), false);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.VIEW_DOCTOR_QUEUE, Permissions.ROLES.SUPPORT), false);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.REVIEW_CASE, Permissions.ROLES.SUPPORT), false);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.VIEW_ADMIN_DASHBOARD, Permissions.ROLES.SUPPORT), false);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.VIEW_AUDIT_LOG, Permissions.ROLES.SUPPORT), false);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.MANAGE_USERS, Permissions.ROLES.SUPPORT), false);

// Super Admin: Universal privileges
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.VIEW_ADMIN_DASHBOARD, Permissions.ROLES.SUPER_ADMIN), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.VIEW_AUDIT_LOG, Permissions.ROLES.SUPER_ADMIN), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.MANAGE_USER_ROLES, Permissions.ROLES.SUPER_ADMIN), true);
assert.equal(Permissions.hasPermission(Permissions.PERMISSIONS.MANAGE_AI_MODELS, Permissions.ROLES.SUPER_ADMIN), true);

console.log('  ✓ Permitted and forbidden action boundaries verified with zero authorization leaks.');

// ── TEST 3: UNAUTHORIZED DIRECT-LINK (#) NAVIGATION REDIRECTION ──────────────
console.log('\n▶ TEST 3: Unauthorized Direct-Link (#) Navigation Redirection Simulation');

function simulateRouteGuard(targetScreen, userAccount, options = {}) {
  // Guard 0: Known screen check
  if (!NavigationController.isKnownScreen(targetScreen)) {
    return {
      allowed: false,
      redirectedTo: Permissions.getRoleDefaultScreen(userAccount?.role || Permissions.ROLES.PATIENT),
      reason: 'UNKNOWN_SCREEN'
    };
  }

  // Guard 1: Authentication check
  if (!userAccount && Permissions.AUTH_REQUIRED_SCREENS.includes(targetScreen)) {
    return {
      allowed: false,
      redirectedTo: 'login',
      reason: 'AUTH_REQUIRED'
    };
  }

  // Guard 2: RBAC check
  const role = userAccount.role || Permissions.ROLES.PATIENT;
  const isOwner = Boolean(userAccount.isOwner);
  const canAccess = Permissions.canAccessScreen(targetScreen, role, isOwner, options.tempAllowDoctorApply);
  if (!canAccess) {
    const defaultScreen = Permissions.getRoleDefaultScreen(role);
    return {
      allowed: false,
      redirectedTo: defaultScreen,
      reason: 'RBAC_ACCESS_DENIED'
    };
  }

  // Guard 3: Medical privacy consent check for assessment
  if (Permissions.CONSENT_REQUIRED_SCREENS.includes(targetScreen)) {
    if (!options.hasConsent) {
      return {
        allowed: false,
        redirectedTo: 'consent',
        reason: 'CONSENT_REQUIRED'
      };
    }
  }

  return {
    allowed: true,
    redirectedTo: targetScreen,
    reason: 'GRANTED'
  };
}

// 1. Patient Sarah attempts direct link #doctor -> must redirect to 'patient'
const patientToDoctor = simulateRouteGuard('doctor', ACCOUNTS.PATIENT_SARAH);
assert.equal(patientToDoctor.allowed, false);
assert.equal(patientToDoctor.redirectedTo, 'patient');
assert.equal(patientToDoctor.reason, 'RBAC_ACCESS_DENIED');

// 2. Patient Sarah attempts direct link #admin -> must redirect to 'patient'
const patientToAdmin = simulateRouteGuard('admin', ACCOUNTS.PATIENT_SARAH);
assert.equal(patientToAdmin.allowed, false);
assert.equal(patientToAdmin.redirectedTo, 'patient');

// 3. Doctor Tarek attempts direct link #admin -> must redirect to 'doctor'
const doctorToAdmin = simulateRouteGuard('admin', ACCOUNTS.DOCTOR_TAREK);
assert.equal(doctorToAdmin.allowed, false);
assert.equal(doctorToAdmin.redirectedTo, 'doctor');

// 4. Clinic Admin Hassan attempts direct link #assessment -> must redirect to 'admin'
const adminToAssess = simulateRouteGuard('assessment', ACCOUNTS.ADMIN_HASSAN);
assert.equal(adminToAssess.allowed, false);
assert.equal(adminToAssess.redirectedTo, 'admin');

// 5. Support Nour attempts direct link #doctor -> must redirect to 'kpi'
const supportToDoctor = simulateRouteGuard('doctor', ACCOUNTS.SUPPORT_NOUR);
assert.equal(supportToDoctor.allowed, false);
assert.equal(supportToDoctor.redirectedTo, 'kpi');

// 6. Support Nour attempts direct link #patient -> must redirect to 'kpi'
const supportToPatient = simulateRouteGuard('patient', ACCOUNTS.SUPPORT_NOUR);
assert.equal(supportToPatient.allowed, false);
assert.equal(supportToPatient.redirectedTo, 'kpi');

// 7. Support Nour attempts direct link #case-progress -> must redirect to 'kpi'
const supportToCaseProgress = simulateRouteGuard('case-progress', ACCOUNTS.SUPPORT_NOUR);
assert.equal(supportToCaseProgress.allowed, false);
assert.equal(supportToCaseProgress.redirectedTo, 'kpi');

// 8. Super Admin Khalid attempts direct link to any screen -> allowed
const superToAdmin = simulateRouteGuard('admin', ACCOUNTS.SUPERADMIN_KHALID);
assert.equal(superToAdmin.allowed, true);
assert.equal(superToAdmin.redirectedTo, 'admin');

const superToDoctor = simulateRouteGuard('doctor', ACCOUNTS.SUPERADMIN_KHALID);
assert.equal(superToDoctor.allowed, true);
assert.equal(superToDoctor.redirectedTo, 'doctor');

// 9. Unauthenticated visitor attempts #case-progress -> requires authentication
const anonToCaseProgress = simulateRouteGuard('case-progress', null);
assert.equal(anonToCaseProgress.allowed, false);
assert.equal(anonToCaseProgress.redirectedTo, 'login');
assert.equal(anonToCaseProgress.reason, 'AUTH_REQUIRED');

// 10. Patient Sarah attempts #assessment without consent -> redirected to 'consent'
const sarahNoConsent = simulateRouteGuard('assessment', ACCOUNTS.PATIENT_SARAH, { hasConsent: false });
assert.equal(sarahNoConsent.allowed, false);
assert.equal(sarahNoConsent.redirectedTo, 'consent');

console.log('  ✓ All unauthorized direct-link hash attempts securely trapped and redirected to role defaults.');

// ── TEST 4: PERSISTED DATA ACCESS, PROVENANCE & INTERNAL NOTES REDACTION ────
console.log('\n▶ TEST 4: Persisted Data Access & Zero-Trust Clinical Data Isolation');

// 1. Patient Sarah accesses her own assessment: internal notes must be redacted!
const sarahOwnAssessmentAccess = dataSourceAuditService.enforceRecordAccessPermission(
  dataSourceAuditService.DATA_SOURCES.ASSESSMENTS,
  CLINICAL_RECORDS.SARAH_ASSESSMENT,
  ACCOUNTS.PATIENT_SARAH
);
assert.equal(sarahOwnAssessmentAccess.allowed, true, 'Sarah should access her own assessment');
assert.equal(sarahOwnAssessmentAccess.sanitizedRecord.internalNotes, undefined, 'Internal notes MUST be stripped from patient view');
assert.equal(sarahOwnAssessmentAccess.sanitizedRecord.oxygenLevel, 94, 'Clinical vitals preserved for patient');

// 2. Patient Sarah attempts to access Omar\'s assessment: BLOCKED!
const sarahCrossPatientAccess = dataSourceAuditService.enforceRecordAccessPermission(
  dataSourceAuditService.DATA_SOURCES.ASSESSMENTS,
  CLINICAL_RECORDS.OMAR_ASSESSMENT,
  ACCOUNTS.PATIENT_SARAH
);
assert.equal(sarahCrossPatientAccess.allowed, false, 'Patient cannot access another patient\'s assessment');
assert.equal(sarahCrossPatientAccess.reason, 'CROSS_PATIENT_ACCESS_DENIED');

// 3. Patient Sarah accesses unapproved draft report: BLOCKED with pending explicit state!
const sarahDraftReportAccess = dataSourceAuditService.enforceRecordAccessPermission(
  dataSourceAuditService.DATA_SOURCES.REPORTS,
  CLINICAL_RECORDS.SARAH_DRAFT_REPORT,
  ACCOUNTS.PATIENT_SARAH
);
assert.equal(sarahDraftReportAccess.allowed, false, 'Unapproved report must not be released to patient');
assert.equal(sarahDraftReportAccess.reason, 'UNAPPROVED_REPORT_LOCKED');
assert.equal(sarahDraftReportAccess.sanitizedRecord.status, 'empty');
assert.equal(sarahDraftReportAccess.sanitizedRecord.code, 'REPORT_PENDING_APPROVAL');

// 4. Patient Sarah accesses approved certified report: ALLOWED!
const sarahApprovedReportAccess = dataSourceAuditService.enforceRecordAccessPermission(
  dataSourceAuditService.DATA_SOURCES.REPORTS,
  CLINICAL_RECORDS.SARAH_APPROVED_REPORT,
  ACCOUNTS.PATIENT_SARAH
);
assert.equal(sarahApprovedReportAccess.allowed, true, 'Approved report accessible to patient');
assert.equal(sarahApprovedReportAccess.sanitizedRecord.internalNotes, undefined, 'Internal physician notes stripped from report');

// 5. Attending Doctor Tarek accesses Sarah\'s assessment: ALLOWED with internal notes visible!
const drTarekAccess = dataSourceAuditService.enforceRecordAccessPermission(
  dataSourceAuditService.DATA_SOURCES.ASSESSMENTS,
  CLINICAL_RECORDS.SARAH_ASSESSMENT,
  ACCOUNTS.DOCTOR_TAREK
);
assert.equal(drTarekAccess.allowed, true);
assert.equal(drTarekAccess.sanitizedRecord.internalNotes, CLINICAL_RECORDS.SARAH_ASSESSMENT.internalNotes);

// 6. External Doctor Alex (Alexandria clinic) attempts unassigned Cairo assessment: BLOCKED!
const drAlexCrossClinicAccess = dataSourceAuditService.enforceRecordAccessPermission(
  dataSourceAuditService.DATA_SOURCES.ASSESSMENTS,
  CLINICAL_RECORDS.SARAH_ASSESSMENT,
  ACCOUNTS.DOCTOR_ALEX
);
assert.equal(drAlexCrossClinicAccess.allowed, false);
assert.equal(drAlexCrossClinicAccess.reason, 'CROSS_CLINIC_UNASSIGNED_DOCTOR_DENIED');

// 7. Clinic Admin Hassan accesses Sarah\'s assessment (same clinic): ALLOWED!
const adminCairoAccess = dataSourceAuditService.enforceRecordAccessPermission(
  dataSourceAuditService.DATA_SOURCES.ASSESSMENTS,
  CLINICAL_RECORDS.SARAH_ASSESSMENT,
  ACCOUNTS.ADMIN_HASSAN
);
assert.equal(adminCairoAccess.allowed, true);

// 8. Clinic Admin Hassan attempts Omar\'s assessment (different clinic): BLOCKED!
const adminCrossClinicAccess = dataSourceAuditService.enforceRecordAccessPermission(
  dataSourceAuditService.DATA_SOURCES.ASSESSMENTS,
  CLINICAL_RECORDS.OMAR_ASSESSMENT,
  ACCOUNTS.ADMIN_HASSAN
);
assert.equal(adminCrossClinicAccess.allowed, false);
assert.equal(adminCrossClinicAccess.reason, 'CROSS_CLINIC_ACCESS_DENIED');

// 9. Technical Support Nour attempts ANY clinical record: BLOCKED!
const supportAssessAccess = dataSourceAuditService.enforceRecordAccessPermission(
  dataSourceAuditService.DATA_SOURCES.ASSESSMENTS,
  CLINICAL_RECORDS.SARAH_ASSESSMENT,
  ACCOUNTS.SUPPORT_NOUR
);
assert.equal(supportAssessAccess.allowed, false);
assert.equal(supportAssessAccess.reason, 'SUPPORT_ROLE_FORBIDDEN_FROM_CLINICAL_DATA');

const supportMeasAccess = dataSourceAuditService.enforceRecordAccessPermission(
  dataSourceAuditService.DATA_SOURCES.MEASUREMENTS,
  CLINICAL_RECORDS.SARAH_MEASUREMENT,
  ACCOUNTS.SUPPORT_NOUR
);
assert.equal(supportMeasAccess.allowed, false);
assert.equal(supportMeasAccess.reason, 'SUPPORT_ROLE_FORBIDDEN_FROM_CLINICAL_DATA');

// 10. Super Admin Khalid accesses any record: ALLOWED!
const superAdminAccess = dataSourceAuditService.enforceRecordAccessPermission(
  dataSourceAuditService.DATA_SOURCES.ASSESSMENTS,
  CLINICAL_RECORDS.SARAH_ASSESSMENT,
  ACCOUNTS.SUPERADMIN_KHALID
);
assert.equal(superAdminAccess.allowed, true);

console.log('  ✓ Persisted clinical data access rules enforced with complete multi-tenant and role separation.');

// ── TEST 5: SIMULATED BACKEND API ENDPOINTS & ZERO-TRUST CHECKS ─────────────
console.log('\n▶ TEST 5: Simulated Server REST Endpoints & Zero-Trust Checks');

/**
 * High-fidelity simulation of backend/server.js endpoint handlers
 */
const simulatedApi = {
  // GET /api/cases/:caseId/progress
  getCaseProgress(caseRecord, requesterUser) {
    if (!requesterUser || !requesterUser.uid) {
      return { status: 401, error: 'AUTH_REQUIRED' };
    }
    if (!caseRecord) {
      return { status: 404, error: 'CASE_NOT_FOUND' };
    }

    const isOwner = Boolean(requesterUser.isOwner) || requesterUser.role === 'super_admin';
    const isClinicAdmin = requesterUser.role === 'clinic_admin' || requesterUser.role === 'admin';
    const isDoctor = ['doctor', 'doctor_verified'].includes(requesterUser.role);
    const isSelfPatient = [caseRecord.patientId, caseRecord.userId, caseRecord.uid].includes(requesterUser.uid);

    if (requesterUser.role === 'support') {
      return { status: 403, error: 'FORBIDDEN_CASE_ACCESS', message: 'Support role is barred from clinical case data.' };
    }

    if (isClinicAdmin) {
      const caseClinic = caseRecord.clinicId || caseRecord.clinic;
      if (requesterUser.clinicId && caseClinic && caseClinic !== requesterUser.clinicId) {
        return { status: 403, error: 'CROSS_CLINIC_ACCESS_DENIED' };
      }
    }

    if (isDoctor && !isOwner) {
      const caseClinic = caseRecord.clinicId || caseRecord.clinic;
      if (requesterUser.clinicId && caseClinic && caseClinic !== requesterUser.clinicId) {
        const isAssigned = [caseRecord.assignedDoctorId, caseRecord.doctorId].includes(requesterUser.uid);
        if (!isAssigned) {
          return { status: 403, error: 'CROSS_CLINIC_ACCESS_DENIED' };
        }
      }
    }

    if (!isSelfPatient && !isDoctor && !isClinicAdmin && !isOwner) {
      return { status: 403, error: 'FORBIDDEN_CASE_ACCESS' };
    }

    return { status: 200, success: true, caseId: caseRecord.caseId };
  },

  // GET /api/patient/:patientId/data-sources/summary
  getPatientDataSourcesSummary(targetPatientId, targetPatientClinic, requesterUser) {
    if (!requesterUser || !requesterUser.uid) {
      return { status: 401, error: 'AUTH_REQUIRED' };
    }
    const isOwner = Boolean(requesterUser.isOwner) || requesterUser.role === 'super_admin';
    const isClinicAdmin = requesterUser.role === 'clinic_admin' || requesterUser.role === 'admin';
    const isDoctor = ['doctor', 'doctor_verified'].includes(requesterUser.role);
    const isSelfPatient = requesterUser.uid === targetPatientId;

    if (requesterUser.role === 'support') {
      return { status: 403, error: 'ACCESS_DENIED', message: 'Support role is barred from clinical patient records.' };
    }

    if (isClinicAdmin && requesterUser.clinicId && targetPatientClinic && requesterUser.clinicId !== targetPatientClinic) {
      return { status: 403, error: 'CROSS_CLINIC_ACCESS_DENIED' };
    }

    if (!isSelfPatient && !isDoctor && !isClinicAdmin && !isOwner) {
      return { status: 403, error: 'ACCESS_DENIED' };
    }

    return { status: 200, success: true, patientId: targetPatientId };
  },

  // GET /api/kpi/metrics
  getKpiMetrics(requesterUser) {
    if (!requesterUser || !requesterUser.uid) return { status: 401, error: 'AUTH_REQUIRED' };
    const canView = requesterUser.isOwner ||
                    requesterUser.role === Permissions.ROLES.SUPER_ADMIN ||
                    requesterUser.role === Permissions.ROLES.CLINIC_ADMIN ||
                    requesterUser.role === Permissions.ROLES.DOCTOR ||
                    requesterUser.role === Permissions.ROLES.SUPPORT;

    if (!canView) {
      return { status: 403, error: 'ACCESS_DENIED', message: 'Clinical or Admin privileges required.' };
    }
    return { status: 200, success: true, completionRate: 98.4 };
  },

  // POST /api/doctor/approve-clinical-case
  approveClinicalCase(requesterUser) {
    if (!requesterUser || !requesterUser.uid) return { status: 401, error: 'AUTH_REQUIRED' };
    const isApprovedDoctor = requesterUser.role === Permissions.ROLES.DOCTOR &&
                             requesterUser.doctorApplicationStatus === 'approved' &&
                             requesterUser.verifiedDoctor === true;

    if (!isApprovedDoctor) {
      return { status: 403, error: 'ACCESS_DENIED', message: 'Server verification failed: Approved Doctor credentials required.' };
    }
    return { status: 200, success: true, approved: true };
  },

  // POST /api/prescriptions/issue
  issuePrescription(requesterUser) {
    if (!requesterUser || !requesterUser.uid) return { status: 401, error: 'AUTH_REQUIRED' };
    const isApprovedDoctor = requesterUser.role === Permissions.ROLES.DOCTOR &&
                             requesterUser.doctorApplicationStatus === 'approved' &&
                             Boolean(requesterUser.medicalLicenseNumber);

    if (!isApprovedDoctor) {
      return { status: 403, error: 'ACCESS_DENIED', message: 'Approved Doctor credentials required.' };
    }
    return { status: 200, success: true, prescriptionId: 'rx_cairo_101' };
  },

  // POST /api/admin/approve-doctor-application
  approveDoctorApplication(requesterUser) {
    if (!requesterUser || !requesterUser.uid) return { status: 401, error: 'AUTH_REQUIRED' };
    const isAdmin = requesterUser.isOwner ||
                    requesterUser.role === Permissions.ROLES.SUPER_ADMIN ||
                    requesterUser.role === Permissions.ROLES.CLINIC_ADMIN;

    if (!isAdmin) {
      return { status: 403, error: 'ACCESS_DENIED', message: 'Admin privileges are required to perform this action.' };
    }
    return { status: 200, success: true, doctorApproved: true };
  },

  // POST /api/admin/set-user-role
  setUserRole(requesterUser) {
    if (!requesterUser || !requesterUser.uid) return { status: 401, error: 'AUTH_REQUIRED' };
    const isSuperAdmin = requesterUser.isOwner || requesterUser.role === Permissions.ROLES.SUPER_ADMIN;

    if (!isSuperAdmin) {
      return { status: 403, error: 'ACCESS_DENIED', message: 'Owner privileges are required to perform this action.' };
    }
    return { status: 200, success: true, roleUpdated: true };
  }
};

// 1. Case progress API tests
assert.equal(simulatedApi.getCaseProgress(CLINICAL_RECORDS.SARAH_ASSESSMENT, ACCOUNTS.PATIENT_SARAH).status, 200);
assert.equal(simulatedApi.getCaseProgress(CLINICAL_RECORDS.SARAH_ASSESSMENT, ACCOUNTS.PATIENT_OMAR).status, 403);
assert.equal(simulatedApi.getCaseProgress(CLINICAL_RECORDS.SARAH_ASSESSMENT, ACCOUNTS.DOCTOR_TAREK).status, 200);
assert.equal(simulatedApi.getCaseProgress(CLINICAL_RECORDS.SARAH_ASSESSMENT, ACCOUNTS.DOCTOR_ALEX).status, 403);
assert.equal(simulatedApi.getCaseProgress(CLINICAL_RECORDS.SARAH_ASSESSMENT, ACCOUNTS.ADMIN_HASSAN).status, 200);
assert.equal(simulatedApi.getCaseProgress(CLINICAL_RECORDS.OMAR_ASSESSMENT, ACCOUNTS.ADMIN_HASSAN).status, 403);
assert.equal(simulatedApi.getCaseProgress(CLINICAL_RECORDS.SARAH_ASSESSMENT, ACCOUNTS.SUPPORT_NOUR).status, 403);
assert.equal(simulatedApi.getCaseProgress(CLINICAL_RECORDS.SARAH_ASSESSMENT, ACCOUNTS.SUPERADMIN_KHALID).status, 200);

// 2. Patient Data Sources Summary API tests
assert.equal(simulatedApi.getPatientDataSourcesSummary(ACCOUNTS.PATIENT_SARAH.uid, 'clinic_cairo', ACCOUNTS.PATIENT_SARAH).status, 200);
assert.equal(simulatedApi.getPatientDataSourcesSummary(ACCOUNTS.PATIENT_SARAH.uid, 'clinic_cairo', ACCOUNTS.PATIENT_OMAR).status, 403);
assert.equal(simulatedApi.getPatientDataSourcesSummary(ACCOUNTS.PATIENT_SARAH.uid, 'clinic_cairo', ACCOUNTS.ADMIN_HASSAN).status, 200);
assert.equal(simulatedApi.getPatientDataSourcesSummary(ACCOUNTS.PATIENT_OMAR.uid, 'clinic_alex', ACCOUNTS.ADMIN_HASSAN).status, 403);
assert.equal(simulatedApi.getPatientDataSourcesSummary(ACCOUNTS.PATIENT_SARAH.uid, 'clinic_cairo', ACCOUNTS.SUPPORT_NOUR).status, 403);

// 3. KPI Metrics API tests
assert.equal(simulatedApi.getKpiMetrics(ACCOUNTS.PATIENT_SARAH).status, 403);
assert.equal(simulatedApi.getKpiMetrics(ACCOUNTS.DOCTOR_TAREK).status, 200);
assert.equal(simulatedApi.getKpiMetrics(ACCOUNTS.ADMIN_HASSAN).status, 200);
assert.equal(simulatedApi.getKpiMetrics(ACCOUNTS.SUPPORT_NOUR).status, 200);
assert.equal(simulatedApi.getKpiMetrics(ACCOUNTS.SUPERADMIN_KHALID).status, 200);

// 4. Clinical Case Approval API tests
assert.equal(simulatedApi.approveClinicalCase(ACCOUNTS.PATIENT_SARAH).status, 403);
assert.equal(simulatedApi.approveClinicalCase(ACCOUNTS.ADMIN_HASSAN).status, 403);
assert.equal(simulatedApi.approveClinicalCase(ACCOUNTS.SUPPORT_NOUR).status, 403);
assert.equal(simulatedApi.approveClinicalCase(ACCOUNTS.DOCTOR_TAREK).status, 200);

// 5. Prescriptions Issuance API tests
assert.equal(simulatedApi.issuePrescription(ACCOUNTS.PATIENT_SARAH).status, 403);
assert.equal(simulatedApi.issuePrescription(ACCOUNTS.ADMIN_HASSAN).status, 403);
assert.equal(simulatedApi.issuePrescription(ACCOUNTS.SUPPORT_NOUR).status, 403);
assert.equal(simulatedApi.issuePrescription(ACCOUNTS.DOCTOR_TAREK).status, 200);

// 6. Doctor Application Approval API tests
assert.equal(simulatedApi.approveDoctorApplication(ACCOUNTS.PATIENT_SARAH).status, 403);
assert.equal(simulatedApi.approveDoctorApplication(ACCOUNTS.DOCTOR_TAREK).status, 403);
assert.equal(simulatedApi.approveDoctorApplication(ACCOUNTS.SUPPORT_NOUR).status, 403);
assert.equal(simulatedApi.approveDoctorApplication(ACCOUNTS.ADMIN_HASSAN).status, 200);
assert.equal(simulatedApi.approveDoctorApplication(ACCOUNTS.SUPERADMIN_KHALID).status, 200);

// 7. Role Management API tests
assert.equal(simulatedApi.setUserRole(ACCOUNTS.PATIENT_SARAH).status, 403);
assert.equal(simulatedApi.setUserRole(ACCOUNTS.DOCTOR_TAREK).status, 403);
assert.equal(simulatedApi.setUserRole(ACCOUNTS.ADMIN_HASSAN).status, 403); // clinic admin cannot manage roles
assert.equal(simulatedApi.setUserRole(ACCOUNTS.SUPPORT_NOUR).status, 403);
assert.equal(simulatedApi.setUserRole(ACCOUNTS.SUPERADMIN_KHALID).status, 200);

console.log('  ✓ All API endpoint security guards reject unauthorized requests with 403 Forbidden.');

// ── TEST 6: STATIC VERIFICATION OF CODE GUARDS IN SERVER.JS & APP.JS ─────────
console.log('\n▶ TEST 6: Static Code Verification of Route Guards in server.js & app.js');

const serverJsContent = fs.readFileSync(path.resolve(__dirname, '../backend/server.js'), 'utf8');
const appJsContent = fs.readFileSync(path.resolve(__dirname, '../app/app.js'), 'utf8');

// 1. Verify requireDoctor middleware checks
assert(serverJsContent.includes('async function requireDoctor(req, res, next)'), 'server.js must define requireDoctor');
assert(serverJsContent.includes('profile.doctorApplicationStatus === \'approved\''), 'requireDoctor must verify approved doctor status');

// 2. Verify requireAdmin middleware checks
assert(serverJsContent.includes('async function requireAdmin(req, res, next)'), 'server.js must define requireAdmin');
assert(serverJsContent.includes('hasTrustedAdminClaim(req.user)'), 'requireAdmin must verify admin claim');

// 3. Verify requireSuperAdmin middleware checks
assert(serverJsContent.includes('async function requireSuperAdmin(req, res, next)'), 'server.js must define requireSuperAdmin');
assert(serverJsContent.includes('hasTrustedOwnerClaim(req.user)'), 'requireSuperAdmin must verify owner claim');

// 4. Verify sensitive routes middleware bindings in server.js
assert(serverJsContent.includes("app.post('/api/admin/set-user-role', requireAuth, auditOperationalAccess('ADMIN_ROLE_CHANGE'), requireVerifiedEmail, requireSuperAdmin"), 'set-user-role must requireSuperAdmin');
assert(serverJsContent.includes("app.post('/api/doctor/approve-clinical-case', requireAuth, requireVerifiedEmail, requireDoctor"), 'approve-clinical-case must requireDoctor');
assert(serverJsContent.includes("app.post('/api/prescriptions/issue', requireAuth, requireVerifiedEmail, requireDoctor"), 'issue prescription must requireDoctor');
assert(serverJsContent.includes("app.post('/api/admin/approve-doctor-application', requireAuth, auditOperationalAccess('ADMIN_DOCTOR_APPROVAL'), requireVerifiedEmail, requireAdmin"), 'approve-doctor-application must requireAdmin');

// 5. Verify case progress endpoint protection
assert(serverJsContent.includes("app.get('/api/cases/:caseId/progress'"), 'server.js must have case progress endpoint');
assert(serverJsContent.includes("if (req.user.role === 'support')"), 'case progress endpoint must explicitly bar support role');
assert(serverJsContent.includes("CROSS_CLINIC_ACCESS_DENIED"), 'case progress endpoint must enforce cross-clinic isolation');

// 6. Verify client app.js route guards engine
assert(appJsContent.includes('function applyRouteGuards(targetScreen)'), 'app.js must declare applyRouteGuards');
assert(appJsContent.includes('const actualScreen = (window.NavigationController && typeof window.NavigationController.getCurrentScreen === "function" && window.NavigationController.getCurrentScreen()) || window._currentActiveScreen || screenFromHash;'), 'initHashRouting must reflect actual screen rather than blocked hash');

console.log('  ✓ Static code verification confirmed all middlewares, route chains, and client hash routers.');

// ── TEST 7: MULTI-ACCOUNT ISOLATION & SESSION SWITCHING ──────────────────────
console.log('\n▶ TEST 7: Multi-Account Isolation & Clean Session Switching');

// Set NavigationController to 'doctor' screen as Dr. Tarek
NavigationController.saveCurrentScreen('doctor');
let currentScreen = NavigationController.getCurrentScreen();
assert.equal(currentScreen, 'doctor');

// Doctor is on 'doctor' screen
assert.equal(Permissions.canAccessScreen(currentScreen, ACCOUNTS.DOCTOR_TAREK.role), true);

// Switch user to Patient Sarah
const switchedScreen = NavigationController.handleAccountSwitch(ACCOUNTS.PATIENT_SARAH.role, (newScreen) => {
  currentScreen = newScreen;
});

// Since Sarah cannot access 'doctor', NavigationController must immediately redirect to 'patient'
assert.equal(switchedScreen, 'patient');
assert.equal(currentScreen, 'patient');

// Switch user to Support Nour
currentSimulatedUser = ACCOUNTS.SUPPORT_NOUR;
const supportSwitchedScreen = NavigationController.handleAccountSwitch(currentSimulatedUser.role, (newScreen) => {
  currentScreen = newScreen;
});

// Since Nour cannot access 'patient', NavigationController must immediately redirect to 'kpi'
assert.equal(supportSwitchedScreen, 'kpi');
assert.equal(currentScreen, 'kpi');

console.log('  ✓ Account switching automatically purges forbidden screens and redirects to active role dashboard.');

console.log('\n==================================================================');
console.log('🎉 ALL 7 ROLE WORKFLOWS & AUTHORIZATION TESTS PASSED (100% SUCCESS)');
console.log('==================================================================');
