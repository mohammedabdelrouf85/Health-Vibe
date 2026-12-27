/**
 * Health Vibe AI - Modular Hypertension Review/Compliance & Integrated Cardiovascular Risk Router
 * File: backend/routes/hypertension-and-cardio-routes.js
 *
 * Mounts:
 * 1. Hypertension Specialist Review, Certified Assessment Report, Verification & Law 151/2020 Compliance routes
 * 2. Integrated Cardiovascular Risk Assessment, Calibrated ML Inference, 25-Cohort Benchmark,
 *    Cardiologist/Internist Review, Certified Report & Law 151/2020 Compliance routes
 */

const express = require('express');

function createHypertensionAndCardioRouter({
  chronicHypertensionService,
  cardiovascularRiskService,
  egyptianComplianceService,
  requireAuth
}) {
  const router = express.Router();

  // ===========================================================================
  // 1. HYPERTENSION ASSESSMENT REVIEW, REPORT & LAW 151/2020 GOVERNANCE
  // ===========================================================================

  router.get('/hypertension/assessment/:id', (req, res) => {
    try {
      const assessment = chronicHypertensionService.getAssessment(req.params.id);
      if (!assessment) {
        return res.status(404).json({ error: 'ASSESSMENT_NOT_FOUND', message: 'تقييم ضغط الدم غير موجود.' });
      }
      res.json({ success: true, assessment });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.post('/hypertension/review', (req, res) => {
    try {
      const {
        assessment_id,
        reviewer_name,
        specialist_role,
        license_number,
        clinical_notes,
        medication_plan,
        abpm_notes,
        target_bp
      } = req.body || {};

      if (!assessment_id) {
        return res.status(400).json({ error: 'MISSING_ASSESSMENT_ID', message: 'معرف تقييم ضغط الدم مطلوب.' });
      }

      const updated = chronicHypertensionService.submitHypertensionSpecialistReview(assessment_id, {
        reviewer_id: (req.user && req.user.uid) || 'DOC-CARDIO-SPECIALIST',
        reviewer_name: reviewer_name || (req.user && req.user.name) || 'استشاري أمراض القلب والباطنة',
        specialist_role: specialist_role || 'cardiologist',
        license_number: license_number || (req.user && req.user.licenseNumber) || '',
        clinical_notes,
        medication_plan,
        abpm_notes,
        target_bp
      });

      res.status(200).json({ success: true, assessment: updated });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'HYPERTENSION_REVIEW_FAILED',
        message: err.message
      });
    }
  });

  router.get('/hypertension/report/:id', (req, res) => {
    try {
      const report = chronicHypertensionService.generateCertifiedHypertensionAssessmentReport(req.params.id);
      res.json({ success: true, report });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'HYPERTENSION_REPORT_FAILED',
        message: err.message
      });
    }
  });

  router.post('/hypertension/report/verify', (req, res) => {
    try {
      const report = (req.body && req.body.report) || req.body;
      const verification = chronicHypertensionService.verifyHypertensionReportSignature(report);
      res.status(verification.valid ? 200 : 400).json({ success: verification.valid, verification });
    } catch (err) {
      res.status(400).json({ error: 'REPORT_VERIFICATION_FAILED', message: err.message });
    }
  });

  router.get('/hypertension/compliance/ropa', (req, res) => {
    try {
      const ropa = egyptianComplianceService.getSpecialtyRoPA('hypertension');
      res.json({
        success: true,
        ropa,
        dpo: {
          officerName: egyptianComplianceService.DPO_STATUTORY_REGISTRY.officerName,
          email: egyptianComplianceService.DPO_STATUTORY_REGISTRY.email,
          registrationReference: egyptianComplianceService.DPO_STATUTORY_REGISTRY.registrationReference
        }
      });
    } catch (err) {
      res.status(500).json({ error: 'COMPLIANCE_ROPA_ERROR', message: err.message });
    }
  });

  router.post('/hypertension/consent', (req, res) => {
    try {
      const { patient_id, patientId, userEmail, accepted, research, notifications } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لتسجيل الموافقة.' });
      }
      const consent = chronicHypertensionService.recordHypertensionPatientConsent(targetPatientId, {
        userEmail,
        accepted: accepted !== false,
        research: Boolean(research),
        notifications: Boolean(notifications)
      });
      res.status(201).json({ success: true, consent });
    } catch (err) {
      res.status(400).json({ error: 'CONSENT_RECORD_FAILED', message: err.message });
    }
  });

  router.post('/hypertension/consent/revoke', (req, res) => {
    try {
      const { patient_id, patientId, reason } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لسحب الموافقة.' });
      }
      const revoked = chronicHypertensionService.revokeHypertensionPatientConsent(
        targetPatientId,
        reason || 'PATIENT_INVOKED_LAW_151_ARTICLE_13'
      );
      res.status(200).json({ success: true, consent: revoked });
    } catch (err) {
      res.status(400).json({ error: 'CONSENT_REVOKE_FAILED', message: err.message });
    }
  });

  router.delete('/hypertension/patient/:patientId/data', requireAuth, (req, res) => {
    try {
      const { patientId } = req.params;
      if (req.user.uid !== patientId && req.user.role !== 'clinic_admin' && req.user.role !== 'super_admin') {
        return res.status(403).json({ error: 'ACCESS_DENIED', message: 'غير مصرح بتنفيذ طلب المحو لهذا المريض.' });
      }
      const reason = (req.body && req.body.reason) || 'PATIENT_REQUESTED_LAW_151_ERASURE';
      const result = chronicHypertensionService.deletePatientHypertensionData(patientId, reason);
      res.status(200).json(result);
    } catch (err) {
      res.status(err.statusCode || 400).json({ error: err.code || 'ERASURE_FAILED', message: err.message });
    }
  });

  // ===========================================================================
  // 2. INTEGRATED CARDIOVASCULAR RISK ASSESSMENT, ML, REVIEW & COMPLIANCE
  // ===========================================================================

  router.get('/cardiovascular-risk/clinical-variables', (req, res) => {
    try {
      const schema = cardiovascularRiskService.getCardiovascularRiskClinicalVariables();
      res.json({ success: true, data: schema });
    } catch (err) {
      res.status(500).json({ error: 'CV_VARIABLES_ERROR', message: err.message });
    }
  });

  router.post('/cardiovascular-risk/assess', (req, res) => {
    try {
      const payload = req.body || {};
      if (!payload.patient_id && !payload.patientId && req.user && req.user.uid) {
        payload.patient_id = req.user.uid;
      }
      const assessment = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk(payload);
      res.status(201).json({ success: true, assessment });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'CV_ASSESSMENT_ERROR',
        message: err.message
      });
    }
  });

  router.post('/cardiovascular-risk/predict-ml', (req, res) => {
    try {
      const payload = req.body || {};
      if (!payload.patient_id && !payload.patientId && req.user && req.user.uid) {
        payload.patient_id = req.user.uid;
      }
      const prediction = cardiovascularRiskService.predictCardiovascularMlRisk(payload);
      res.status(200).json({ success: true, prediction });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'CV_ML_PREDICTION_ERROR',
        message: err.message
      });
    }
  });

  router.get('/cardiovascular-risk/model-benchmark', (req, res) => {
    try {
      const benchmark = cardiovascularRiskService.evaluateCardiovascularModelAccuracy();
      res.status(200).json({ success: true, benchmark });
    } catch (err) {
      res.status(500).json({ error: 'CV_BENCHMARK_ERROR', message: err.message });
    }
  });

  router.get('/cardiovascular-risk/assessment/:id', (req, res) => {
    try {
      const assessment = cardiovascularRiskService.getCardiovascularRiskAssessment(req.params.id);
      if (!assessment) {
        return res.status(404).json({ error: 'CV_ASSESSMENT_NOT_FOUND', message: 'تقييم الخطر القلبي الوعائي غير موجود.' });
      }
      res.json({ success: true, assessment });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.get('/cardiovascular-risk/patient/:patientId', (req, res) => {
    try {
      const assessments = cardiovascularRiskService.getPatientCardiovascularRiskAssessments(req.params.patientId);
      res.json({ success: true, count: assessments.length, assessments });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.post('/cardiovascular-risk/review', (req, res) => {
    try {
      const {
        assessment_id,
        reviewer_name,
        specialist_role,
        license_number,
        clinical_notes,
        statin_and_bp_plan,
        followup_weeks
      } = req.body || {};

      if (!assessment_id) {
        return res.status(400).json({ error: 'MISSING_ASSESSMENT_ID', message: 'معرف تقييم الخطر القلبي الوعائي مطلوب.' });
      }

      const updated = cardiovascularRiskService.submitCardiovascularRiskReview(assessment_id, {
        reviewer_id: (req.user && req.user.uid) || 'DOC-CARDIO-SPECIALIST',
        reviewer_name: reviewer_name || (req.user && req.user.name) || 'استشاري أمراض القلب والباطنة',
        specialist_role: specialist_role || 'cardiologist',
        license_number: license_number || (req.user && req.user.licenseNumber) || '',
        clinical_notes,
        statin_and_bp_plan,
        followup_weeks
      });

      res.status(200).json({ success: true, assessment: updated });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'CV_REVIEW_FAILED',
        message: err.message
      });
    }
  });

  router.get('/cardiovascular-risk/report/:id', (req, res) => {
    try {
      const report = cardiovascularRiskService.generateCertifiedCardiovascularReport(req.params.id);
      res.status(200).json({ success: true, report });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'CV_REPORT_FAILED',
        message: err.message
      });
    }
  });

  router.post('/cardiovascular-risk/report/verify', (req, res) => {
    try {
      const report = (req.body && req.body.report) || req.body;
      const verification = cardiovascularRiskService.verifyCardiovascularReportSignature(report);
      res.status(verification.valid ? 200 : 400).json({ success: verification.valid, verification });
    } catch (err) {
      res.status(400).json({ error: 'CV_REPORT_VERIFICATION_FAILED', message: err.message });
    }
  });

  router.get('/cardiovascular-risk/compliance/ropa', (req, res) => {
    try {
      const ropa = egyptianComplianceService.getSpecialtyRoPA('cardiovascular_risk');
      res.status(200).json({
        success: true,
        ropa,
        dpo: {
          officerName: egyptianComplianceService.DPO_STATUTORY_REGISTRY.officerName,
          email: egyptianComplianceService.DPO_STATUTORY_REGISTRY.email,
          registrationReference: egyptianComplianceService.DPO_STATUTORY_REGISTRY.registrationReference
        }
      });
    } catch (err) {
      res.status(500).json({ error: 'CV_ROPA_ERROR', message: err.message });
    }
  });

  router.post('/cardiovascular-risk/consent', (req, res) => {
    try {
      const { patient_id, patientId, userEmail, accepted, research, notifications } = req.body || {};
      const targetId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لتسجيل الموافقة.' });
      }
      const consent = cardiovascularRiskService.recordCvPatientConsent(targetId, {
        userEmail,
        accepted: accepted !== false,
        research: Boolean(research),
        notifications: Boolean(notifications)
      });
      res.status(201).json({ success: true, consent });
    } catch (err) {
      res.status(400).json({ error: 'CV_CONSENT_FAILED', message: err.message });
    }
  });

  router.post('/cardiovascular-risk/consent/revoke', (req, res) => {
    try {
      const { patient_id, patientId, reason } = req.body || {};
      const targetId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لسحب الموافقة.' });
      }
      const revoked = cardiovascularRiskService.revokeCvPatientConsent(targetId, reason || 'PATIENT_INVOKED_LAW_151_ARTICLE_13');
      res.status(200).json({ success: true, consent: revoked });
    } catch (err) {
      res.status(400).json({ error: 'CV_CONSENT_REVOKE_FAILED', message: err.message });
    }
  });

  router.delete('/cardiovascular-risk/patient/:patientId/data', requireAuth, (req, res) => {
    try {
      const { patientId } = req.params;
      if (req.user.uid !== patientId && req.user.role !== 'clinic_admin' && req.user.role !== 'super_admin') {
        return res.status(403).json({ error: 'ACCESS_DENIED', message: 'غير مصرح بتنفيذ طلب المحو لهذا المريض.' });
      }
      const result = cardiovascularRiskService.deletePatientCvRiskData(patientId, (req.body && req.body.reason) || 'LAW_151_ART_13_ERASURE');
      res.status(200).json(result);
    } catch (err) {
      res.status(err.statusCode || 400).json({ error: err.code || 'CV_ERASURE_FAILED', message: err.message });
    }
  });

  return router;
}

module.exports = { createHypertensionAndCardioRouter };
