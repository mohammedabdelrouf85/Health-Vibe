/**
 * @file pilot_feedback_tracker.test.js
 * @description Comprehensive automated tests for Clinical Pilot Feedback & Readiness Decision Engine (After Oct 20)
 */

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const pilotFeedbackService = require('../backend/pilot-feedback-service');

describe('🚀 Clinical Pilot Feedback & Readiness Decision Engine (After Oct 20)', () => {
  beforeEach(() => {
    pilotFeedbackService.resetPilotFeedbackToBaseline();
  });

  describe('1. Baseline Catalog & Integrity', () => {
    it('should initialize with baseline items and valid structures', () => {
      const items = pilotFeedbackService.getAllPilotFeedback();
      assert.ok(Array.isArray(items));
      assert.ok(items.length >= 10, 'Expected at least 10 baseline pilot feedback items');

      items.forEach(item => {
        assert.ok(item.id, 'Item must have an id');
        assert.ok(['DOCTOR', 'PATIENT'].includes(item.stakeholderType));
        assert.ok(typeof item.rating === 'number' && item.rating >= 1 && item.rating <= 5);
        assert.ok(['BLOCKER', 'IMPROVEMENT', 'ENDORSEMENT', 'NEUTRAL'].includes(item.readinessImpact));
        assert.ok(['NEW', 'UNDER_REVIEW', 'ADDRESSED', 'RESOLVED'].includes(item.status));
        assert.ok(item.feedbackText && item.feedbackText.length > 5);
      });
    });

    it('should generate valid HMAC-SHA256 integrity signature', () => {
      const items = pilotFeedbackService.getAllPilotFeedback();
      const sig1 = pilotFeedbackService.generatePilotIntegritySignature(items);
      const sig2 = pilotFeedbackService.generatePilotIntegritySignature(items);
      assert.equal(sig1, sig2, 'Signatures must be deterministic');
      assert.equal(typeof sig1, 'string');
      assert.equal(sig1.length, 64, 'HMAC-SHA256 hex string must be 64 characters');
    });
  });

  describe('2. KPI Summaries & Aggregations', () => {
    it('should calculate accurate KPI metrics from baseline items', () => {
      const summary = pilotFeedbackService.getPilotFeedbackSummary();

      assert.ok(summary.totalFeedback >= 10);
      assert.ok(summary.doctorCount >= 5);
      assert.ok(summary.patientCount >= 3);
      assert.ok(summary.avgOverallRating >= 4.0, 'Average overall rating should be high in baseline');
      assert.ok(summary.avgDoctorRating >= 4.0);
      assert.ok(summary.avgPatientRating >= 4.0);
      assert.equal(summary.unresolvedBlockers, 0, 'Baseline should have 0 unresolved blockers');
    });
  });

  describe('3. Operational Readiness Decision Engine (Go / No-Go)', () => {
    it('should produce GO decision with healthy baseline data', () => {
      const readiness = pilotFeedbackService.evaluatePilotReadinessDecision();

      assert.ok(['GO', 'GO_FOR_FULL_ROLLOUT'].includes(readiness.decision));
      assert.ok(readiness.readinessScore >= 90);
      assert.equal(readiness.metrics.concordancePassed, true);
      assert.equal(readiness.metrics.zeroBlockersPassed, true);
      assert.equal(readiness.metrics.doctorCsatPassed, true);
      assert.equal(readiness.metrics.patientCsatPassed, true);
      assert.ok(readiness.decisionAr.includes('جاهزية تامة') || readiness.recommendationAr.includes('الإطلاق الكامل'));
    });

    it('should trigger NO_GO decision when an unresolved blocker is introduced', () => {
      // Inject an unresolved blocker
      pilotFeedbackService.submitPilotFeedback({
        stakeholderType: 'DOCTOR',
        authorName: 'د. طوارئ',
        category: 'SAFETY_CONCERN',
        rating: 1,
        concordanceStatus: 'DISCORDANT',
        readinessImpact: 'BLOCKER',
        title: 'عطل حرج في استجابة الفرز',
        feedbackText: 'حدث تأخير في التنبيه بالحالة الحرجة.',
        actionItem: 'فحص فوري لقاطع الدائرة'
      }, 'safety@healthvibe.eg');

      const readiness = pilotFeedbackService.evaluatePilotReadinessDecision();
      assert.ok(['NO_GO', 'NO_GO_EXTEND_PILOT'].includes(readiness.decision));
      assert.equal(readiness.metrics.zeroBlockersPassed, false);
      assert.ok(readiness.metrics.unresolvedBlockers > 0);
      assert.ok(readiness.readinessScore < 70);
    });

    it('should trigger CONDITIONAL_GO if doctor CSAT or concordance is slightly below threshold', () => {
      // Submit multiple discordant ratings to drag concordance down below 90%
      for (let i = 0; i < 5; i++) {
        pilotFeedbackService.submitPilotFeedback({
          stakeholderType: 'DOCTOR',
          authorName: `د. مراجع ${i}`,
          category: 'CLINICAL_CONCORDANCE',
          rating: 3,
          concordanceStatus: 'DISCORDANT',
          readinessImpact: 'IMPROVEMENT',
          title: `اختلاف في التقييم ${i}`,
          feedbackText: 'التقييم الذكي اقترح تصنيف متوسط بينما الرأي السريري اقترح منخفض.'
        }, 'doctor@healthvibe.eg');
      }

      const readiness = pilotFeedbackService.evaluatePilotReadinessDecision();
      assert.ok(['CONDITIONAL_GO', 'CONDITIONAL_GO_TARGETED_AUDIT', 'NO_GO_EXTEND_PILOT'].includes(readiness.decision));
    });
  });

  describe('4. Submission & Input Sanitization', () => {
    it('should record a valid feedback item and sanitize XSS tags', () => {
      const newItem = pilotFeedbackService.submitPilotFeedback({
        stakeholderType: 'PATIENT',
        authorName: 'مريض تجربة <script>alert("xss")</script>',
        category: 'PATIENT_COMPREHENSION',
        rating: 5,
        readinessImpact: 'ENDORSEMENT',
        title: 'تجربة ممتازة <b>جداً</b>',
        feedbackText: 'الإرشادات كانت باللغة العربية البسيطة وفهمتها دون صعوبة.',
        actionItem: 'تعميم نفس أسلوب الشرح'
      }, 'patient@healthvibe.eg');

      assert.ok(newItem.id.startsWith('pfb-'));
      assert.ok(!newItem.authorName.includes('<script>'), 'Script tag should be neutralized');
      assert.equal(newItem.rating, 5);
      assert.equal(newItem.status, 'NEW');
      assert.equal(newItem.stakeholderType, 'PATIENT');
    });

    it('should reject invalid or missing fields', () => {
      assert.throws(() => {
        pilotFeedbackService.submitPilotFeedback({
          stakeholderType: 'INVALID_TYPE',
          title: 'test'
        }, 'test@healthvibe.eg');
      }, /نوع المشارك في التجربة إلزامي/);

      assert.throws(() => {
        pilotFeedbackService.submitPilotFeedback({
          stakeholderType: 'DOCTOR',
          title: '',
          feedbackText: ''
        }, 'test@healthvibe.eg');
      }, /عنوان الملاحظة إلزامي/);
    });
  });

  describe('5. Status Workflow & Action Resolution', () => {
    it('should transition status and update action plans', () => {
      const items = pilotFeedbackService.getAllPilotFeedback();
      const target = items[0];

      const updated = pilotFeedbackService.updatePilotFeedbackStatus(target.id, {
        status: 'RESOLVED',
        actionItem: 'تم تطبيق التحديث السريري واعتماده رسمياً.'
      }, 'admin@healthvibe.eg');

      assert.equal(updated.status, 'RESOLVED');
      assert.equal(updated.actionItem, 'تم تطبيق التحديث السريري واعتماده رسمياً.');
      assert.ok(updated.resolvedAt);
      assert.equal(updated.resolvedBy, 'admin@healthvibe.eg');
    });

    it('should reject invalid status transitions', () => {
      const items = pilotFeedbackService.getAllPilotFeedback();
      assert.throws(() => {
        pilotFeedbackService.updatePilotFeedbackStatus(items[0].id, {
          status: 'INVALID_STATUS'
        }, 'admin@healthvibe.eg');
      }, /حالة الملاحظة غير صحيحة/);
    });
  });

  describe('6. Multi-Criteria Fast Filters', () => {
    it('should filter items by stakeholder type', () => {
      const docItems = pilotFeedbackService.getAllPilotFeedback({ stakeholder: 'DOCTOR' });
      assert.ok(docItems.length > 0);
      assert.ok(docItems.every(i => i.stakeholderType === 'DOCTOR'));

      const patItems = pilotFeedbackService.getAllPilotFeedback({ stakeholder: 'PATIENT' });
      assert.ok(patItems.length > 0);
      assert.ok(patItems.every(i => i.stakeholderType === 'PATIENT'));
    });

    it('should filter items by category and readiness impact', () => {
      const concItems = pilotFeedbackService.getAllPilotFeedback({ category: 'CLINICAL_CONCORDANCE' });
      assert.ok(concItems.every(i => i.category === 'CLINICAL_CONCORDANCE'));

      const endorseItems = pilotFeedbackService.getAllPilotFeedback({ impact: 'ENDORSEMENT' });
      assert.ok(endorseItems.every(i => i.readinessImpact === 'ENDORSEMENT'));
    });

    it('should search across title, feedbackText, and authorName', () => {
      const results = pilotFeedbackService.getAllPilotFeedback({ search: 'ربو' });
      assert.ok(results.length > 0);
      results.forEach(i => {
        const match = (i.title + i.feedbackText + i.authorName).includes('ربو');
        assert.ok(match, 'Each result must match query');
      });
    });
  });

  describe('7. CSV Export & CWE-1236 Defense', () => {
    it('should export formatted CSV with formula injection neutralization', () => {
      // Submit an item with dangerous spreadsheet formula
      pilotFeedbackService.submitPilotFeedback({
        stakeholderType: 'DOCTOR',
        authorName: '=cmd|’ /C calc’!A0',
        category: 'UI_UX_WORKFLOW',
        rating: 4,
        title: '@SUM(1,2)',
        feedbackText: '-2+5 dangerous calculation test',
        actionItem: '+formulaInjection'
      }, 'tester@healthvibe.eg');

      const csv = pilotFeedbackService.exportPilotFeedbackCsv();
      assert.ok(csv.startsWith('\uFEFF'), 'CSV must include UTF-8 BOM');
      assert.ok(csv.includes('Feedback_ID,Pilot_Day,Submitted_At,Stakeholder'));

      // Check CWE-1236 leading quote defense
      assert.ok(csv.includes("'=cmd") || csv.includes("'@SUM") || csv.includes("'-2+5"));
    });
  });
});
