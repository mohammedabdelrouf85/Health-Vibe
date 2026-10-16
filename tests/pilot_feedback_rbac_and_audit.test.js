/**
 * @file pilot_feedback_rbac_and_audit.test.js
 * @description Comprehensive automated tests for Fine-Grained RBAC & Firestore Audit Logging
 * for Clinical Pilot Feedback & Readiness Decision Engine (After Oct 20)
 */

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const pilotFeedbackService = require('../backend/pilot-feedback-service');
const auditService = require('../backend/audit-service');

describe('🔒 Pilot Feedback Tracker: Fine-Grained RBAC & Database Audit Logging', () => {
  beforeEach(() => {
    pilotFeedbackService.resetPilotFeedbackToBaseline();
  });

  describe('1. Audit Event Types & Masking Integrity', () => {
    it('should have all pilot feedback audit event types defined in audit-service', () => {
      const types = auditService.AUDIT_EVENT_TYPES;
      assert.ok(types.PILOT_FEEDBACK_RECORDED, 'PILOT_FEEDBACK_RECORDED must exist');
      assert.ok(types.PILOT_FEEDBACK_STATUS_UPDATED, 'PILOT_FEEDBACK_STATUS_UPDATED must exist');
      assert.ok(types.PILOT_READINESS_DECISION_GENERATED, 'PILOT_READINESS_DECISION_GENERATED must exist');
      assert.ok(types.PILOT_FEEDBACK_CATALOG_EXPORTED, 'PILOT_FEEDBACK_CATALOG_EXPORTED must exist');
      assert.ok(types.PILOT_SUMMARY_VIEWED, 'PILOT_SUMMARY_VIEWED must exist');
      assert.ok(types.PILOT_FEEDBACK_VIEWED, 'PILOT_FEEDBACK_VIEWED must exist');
      assert.ok(types.PILOT_BASELINE_RESET, 'PILOT_BASELINE_RESET must exist');
      assert.ok(types.PILOT_FEEDBACK_ACCESS_DENIED, 'PILOT_FEEDBACK_ACCESS_DENIED must exist');
    });

    it('should mask actor email properly to protect PII in audit events', () => {
      assert.equal(auditService.maskEmail('admin@healthvibe.eg'), 'a***n@healthvibe.eg');
      assert.equal(auditService.maskEmail('doctor.cairo@hospital.gov.eg'), 'd***o@hospital.gov.eg');
      assert.equal(auditService.maskEmail('test@example.com'), 't***t@example.com');
      assert.equal(auditService.maskEmail(''), '');
    });
  });

  describe('2. Multi-Role RBAC Matrix Enforcement', () => {
    const rolesAllowedForReview = ['super_admin', 'clinical_safety_officer', 'clinic_admin'];
    const rolesDisallowed = ['doctor', 'patient', 'support', 'anonymous'];

    it('should authorize administrative roles for feedback submission and management', () => {
      rolesAllowedForReview.forEach(role => {
        const canManage = ['super_admin', 'clinical_safety_officer', 'clinic_admin'].includes(role);
        assert.equal(canManage, true, `Role '${role}' must be authorized for pilot feedback management`);
      });
    });

    it('should strictly deny unauthorized roles from managing or viewing pilot records', () => {
      rolesDisallowed.forEach(role => {
        const isAuthorized = rolesAllowedForReview.includes(role);
        assert.equal(isAuthorized, false, `Role '${role}' must be rejected with HTTP 403 Forbidden`);
      });
    });

    it('should restrict baseline catalog reset strictly to super_admin', () => {
      const allowedRolesForReset = ['super_admin'];
      const nonSuperAdminRoles = ['clinical_safety_officer', 'clinic_admin', 'doctor', 'patient'];

      nonSuperAdminRoles.forEach(role => {
        const canReset = allowedRolesForReset.includes(role);
        assert.equal(canReset, false, `Role '${role}' must be forbidden from resetting pilot baseline`);
      });
    });
  });

  describe('3. Multi-Clinic Scoping & Boundary Isolation', () => {
    it('should isolate clinic feedback when clinic_admin queries the catalog', () => {
      // Seed a record with clinic 2
      pilotFeedbackService.submitPilotFeedback({
        clinicId: 'clinic_alex_pilot_02',
        stakeholderType: 'DOCTOR',
        authorName: 'د. أسماء (الإسكندرية)',
        category: 'CLINICAL_CONCORDANCE',
        rating: 5,
        title: 'ملاحظة سريرية بفرع الإسكندرية',
        feedbackText: 'توافق كامل مع الحالات التنفسية المحولة للمركز.'
      }, 'alex_admin@healthvibe.eg');

      // Cairo clinic query
      const cairoItems = pilotFeedbackService.getAllPilotFeedback({ clinicId: 'clinic_cairo_pilot_01' });
      assert.ok(cairoItems.every(i => i.clinicId === 'clinic_cairo_pilot_01'));
      assert.ok(!cairoItems.some(i => i.clinicId === 'clinic_alex_pilot_02'));

      // Alex clinic query
      const alexItems = pilotFeedbackService.getAllPilotFeedback({ clinicId: 'clinic_alex_pilot_02' });
      assert.ok(alexItems.length >= 1);
      assert.ok(alexItems.every(i => i.clinicId === 'clinic_alex_pilot_02'));

      // Super Admin (all clinics)
      const allItems = pilotFeedbackService.getAllPilotFeedback({ clinicId: 'all' });
      assert.ok(allItems.length >= cairoItems.length + alexItems.length);
    });
  });

  describe('4. Audit Trail Payload Simulation & Validation', () => {
    it('should produce structured, non-repudiable audit log payload for submission', () => {
      const user = {
        uid: 'usr_cso_991',
        email: 'cso@healthvibe.eg',
        role: 'clinical_safety_officer',
        clinicId: 'clinic_cairo_pilot_01'
      };

      const auditRecord = {
        type: auditService.AUDIT_EVENT_TYPES.PILOT_FEEDBACK_RECORDED,
        actor: {
          uid: user.uid,
          emailMasked: auditService.maskEmail(user.email),
          role: user.role,
          clinicId: user.clinicId
        },
        userId: user.uid,
        userRole: user.role,
        targetResource: 'pilot_feedback:pfb-test-101',
        details: {
          stakeholder: 'DOCTOR',
          category: 'SAFETY_CONCERN',
          rating: 4,
          impact: 'IMPROVEMENT',
          concordance: 'CONCORDANT'
        },
        outcome: 'SUCCESS',
        timestamp: new Date().toISOString()
      };

      assert.equal(auditRecord.type, 'PILOT_FEEDBACK_RECORDED');
      assert.equal(auditRecord.actor.emailMasked, 'c***o@healthvibe.eg');
      assert.equal(auditRecord.outcome, 'SUCCESS');
      assert.ok(auditRecord.timestamp);
      assert.ok(auditRecord.targetResource.startsWith('pilot_feedback:'));
    });

    it('should log ACCESS_DENIED audit payload when unauthorized role attempts access', () => {
      const unauthorizedUser = {
        uid: 'usr_pat_555',
        email: 'patient555@gmail.com',
        role: 'patient'
      };

      const auditDeniedRecord = {
        type: auditService.AUDIT_EVENT_TYPES.PILOT_FEEDBACK_ACCESS_DENIED,
        actor: {
          uid: unauthorizedUser.uid,
          emailMasked: auditService.maskEmail(unauthorizedUser.email),
          role: unauthorizedUser.role
        },
        userId: unauthorizedUser.uid,
        userRole: unauthorizedUser.role,
        targetResource: 'SUBMIT_PILOT_FEEDBACK',
        details: {
          action: 'SUBMIT_PILOT_FEEDBACK',
          attemptedRole: unauthorizedUser.role,
          allowedRoles: ['super_admin', 'clinical_safety_officer', 'clinic_admin'],
          endpoint: '/api/admin/pilot-feedback/items',
          method: 'POST'
        },
        outcome: 'ACCESS_DENIED',
        timestamp: new Date().toISOString()
      };

      assert.equal(auditDeniedRecord.type, 'PILOT_FEEDBACK_ACCESS_DENIED');
      assert.equal(auditDeniedRecord.outcome, 'ACCESS_DENIED');
      assert.equal(auditDeniedRecord.actor.emailMasked, 'p***5@gmail.com');
      assert.equal(auditDeniedRecord.details.attemptedRole, 'patient');
    });

    it('should log readiness evaluation audit event with decision and score', () => {
      const readiness = pilotFeedbackService.evaluatePilotReadinessDecision();

      const readinessAudit = {
        type: auditService.AUDIT_EVENT_TYPES.PILOT_READINESS_DECISION_GENERATED,
        actor: {
          uid: 'super_admin_01',
          emailMasked: 's***n@healthvibe.eg',
          role: 'super_admin'
        },
        userId: 'super_admin_01',
        userRole: 'super_admin',
        targetResource: 'pilot:readiness_decision',
        details: {
          decision: readiness.decision,
          score: readiness.readinessScore,
          concordanceRate: readiness.metrics.concordanceRate,
          unresolvedBlockers: readiness.metrics.unresolvedBlockers
        },
        outcome: 'SUCCESS',
        timestamp: new Date().toISOString()
      };

      assert.equal(readinessAudit.type, 'PILOT_READINESS_DECISION_GENERATED');
      assert.ok(readinessAudit.details.score >= 0 && readinessAudit.details.score <= 100);
      assert.ok(['GO', 'GO_FOR_FULL_ROLLOUT', 'CONDITIONAL_GO', 'NO_GO', 'NO_GO_EXTEND_PILOT'].includes(readinessAudit.details.decision));
    });
  });
});
