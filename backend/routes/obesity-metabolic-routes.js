/**
 * Health Vibe AI - Modular Obesity & Metabolic Health Express Router
 * File: backend/routes/obesity-metabolic-routes.js
 *
 * Mounts at `/api/chronic`:
 * - GET  /api/chronic/obesity-metabolic/clinical-variables
 * - POST /api/chronic/obesity-metabolic/assess
 * - GET  /api/chronic/obesity-metabolic/assessment/:id
 * - GET  /api/chronic/obesity-metabolic/patient/:patientId
 * - POST /api/chronic/obesity-metabolic/review
 */

const express = require('express');
const defaultComplianceService = require('../egyptian-compliance-service');

function createObesityMetabolicRouter({ obesityMetabolicService, egyptianComplianceService }) {
  const complianceSvc = egyptianComplianceService || defaultComplianceService;
  const router = express.Router();

  router.get('/obesity-metabolic/clinical-variables', (req, res) => {
    try {
      const schema = obesityMetabolicService.getObesityMetabolicClinicalVariables();
      res.json({ success: true, schema });
    } catch (err) {
      res.status(500).json({ error: 'OBESITY_SCHEMA_ERROR', message: err.message });
    }
  });

  router.post('/obesity-metabolic/assess', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'ANON-PATIENT'
      };
      const assessment = obesityMetabolicService.evaluateObesityMetabolicAssessment(payload);
      res.status(201).json({ success: true, assessment });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'OBESITY_ASSESSMENT_FAILED',
        message: err.message
      });
    }
  });

  router.get('/obesity-metabolic/assessment/:id', (req, res) => {
    try {
      const assessment = obesityMetabolicService.getAssessment(req.params.id);
      if (!assessment) {
        return res.status(404).json({
          error: 'ASSESSMENT_NOT_FOUND',
          message: 'تقييم السمنة والتمثيل الغذائي غير موجود.'
        });
      }
      res.json({ success: true, assessment });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.get('/obesity-metabolic/patient/:patientId', (req, res) => {
    try {
      const assessments = obesityMetabolicService.getPatientAssessments(req.params.patientId);
      res.json({
        success: true,
        patient_id: req.params.patientId,
        count: assessments.length,
        assessments
      });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.post('/obesity-metabolic/predict-ml', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'ML-SIM-PATIENT'
      };
      const prediction = obesityMetabolicService.predictObesityMetabolicMlRisk(payload);
      res.status(200).json({ success: true, prediction });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'OBESITY_ML_PREDICTION_FAILED',
        message: err.message
      });
    }
  });

  router.get('/obesity-metabolic/model-benchmark', (req, res) => {
    try {
      const benchmark = obesityMetabolicService.evaluateObesityMetabolicModelAccuracy();
      res.status(200).json({ success: true, benchmark });
    } catch (err) {
      res.status(500).json({ error: 'OBESITY_BENCHMARK_ERROR', message: err.message });
    }
  });

  router.post('/obesity-metabolic/review', (req, res) => {
    try {
      const {
        assessment_id,
        reviewer_name,
        specialist_role,
        license_number,
        clinical_notes,
        metabolic_care_plan,
        pharmacotherapy_or_bariatric_decision,
        sleep_study_referral_ordered
      } = req.body || {};

      if (!assessment_id) {
        return res.status(400).json({
          error: 'MISSING_ASSESSMENT_ID',
          message: 'معرف تقييم السمنة والتمثيل الغذائي مطلوب.'
        });
      }

      const updated = obesityMetabolicService.submitObesitySpecialistReview(assessment_id, {
        reviewer_id: (req.user && req.user.uid) || 'DOC-OBESITY-SPECIALIST',
        reviewer_name: reviewer_name || (req.user && req.user.name) || 'استشاري طب السمنة والغدد الصماء',
        specialist_role: specialist_role || 'obesity_medicine_physician',
        license_number: license_number || (req.user && req.user.licenseNumber) || '',
        clinical_notes,
        metabolic_care_plan,
        pharmacotherapy_or_bariatric_decision,
        sleep_study_referral_ordered
      });

      res.status(200).json({ success: true, assessment: updated });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'OBESITY_REVIEW_FAILED',
        message: err.message
      });
    }
  });

  router.get('/obesity-metabolic/report/:id', (req, res) => {
    try {
      const report = obesityMetabolicService.generateCertifiedObesityMetabolicReport(req.params.id);
      res.status(200).json({ success: true, report });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'OBESITY_REPORT_FAILED',
        message: err.message
      });
    }
  });

  router.post('/obesity-metabolic/report/verify', (req, res) => {
    try {
      const report = (req.body && req.body.report) || req.body;
      const verification = obesityMetabolicService.verifyObesityMetabolicReportSignature(report);
      res.status(verification.valid ? 200 : 400).json({ success: verification.valid, verification });
    } catch (err) {
      res.status(400).json({ error: 'REPORT_VERIFICATION_FAILED', message: err.message });
    }
  });

  // ===========================================================================
  // LAW 151/2020 COMPLIANCE, CONSENT, ARTICLE 13 REVOCATION, VAULT & ERASURE
  // ===========================================================================

  router.get('/obesity-metabolic/compliance/ropa', (req, res) => {
    try {
      const ropa = complianceSvc.getSpecialtyRoPA('obesity_metabolic');
      res.status(200).json({
        success: true,
        ropa,
        dpo: {
          officerName: complianceSvc.DPO_STATUTORY_REGISTRY.officerName,
          email: complianceSvc.DPO_STATUTORY_REGISTRY.email,
          registrationReference: complianceSvc.DPO_STATUTORY_REGISTRY.registrationReference
        }
      });
    } catch (err) {
      res.status(500).json({ error: 'COMPLIANCE_ROPA_ERROR', message: err.message });
    }
  });

  router.post('/obesity-metabolic/consent', (req, res) => {
    try {
      const { patient_id, patientId, userEmail, accepted, research, notifications } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لتسجيل الموافقة.' });
      }
      const consent = obesityMetabolicService.recordObesityPatientConsent(targetPatientId, {
        userEmail,
        accepted: accepted !== false,
        research: Boolean(research),
        notifications: Boolean(notifications)
      });
      res.status(200).json({ success: true, consent });
    } catch (err) {
      res.status(400).json({ error: 'CONSENT_RECORD_FAILED', message: err.message });
    }
  });

  router.post('/obesity-metabolic/consent/revoke', (req, res) => {
    try {
      const { patient_id, patientId, reason, erase_data } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لسحب الموافقة.' });
      }
      const consent = obesityMetabolicService.revokeObesityPatientConsent(
        targetPatientId,
        reason || 'PATIENT_ARTICLE_13_REVOCATION'
      );
      let erasure = null;
      if (erase_data) {
        erasure = obesityMetabolicService.deletePatientObesityData(targetPatientId, {
          uid: targetPatientId,
          role: 'patient'
        });
      }
      res.status(200).json({ success: true, consent, erasure });
    } catch (err) {
      res.status(400).json({ error: 'CONSENT_REVOCATION_FAILED', message: err.message });
    }
  });

  router.delete('/obesity-metabolic/patient/:patientId', (req, res) => {
    try {
      const result = obesityMetabolicService.deletePatientObesityData(req.params.patientId, {
        uid: (req.user && req.user.uid) || req.params.patientId,
        role: (req.user && req.user.role) || 'patient'
      });
      res.status(200).json({ success: true, erasure: result });
    } catch (err) {
      res.status(400).json({ error: 'ERASURE_FAILED', message: err.message });
    }
  });

  router.post('/obesity-metabolic/vault/encrypt/:id', (req, res) => {
    try {
      const vault = obesityMetabolicService.encryptObesityAssessmentVault(req.params.id);
      res.status(200).json({
        success: true,
        vault: {
          vault_id: vault.vault_id,
          assessment_id: vault.assessment_id,
          algorithm: vault.algorithm,
          encrypted_at: vault.encrypted_at
        }
      });
    } catch (err) {
      res.status(err.statusCode || 400).json({ error: err.code || 'VAULT_ENCRYPT_FAILED', message: err.message });
    }
  });

  return router;
}

module.exports = { createObesityMetabolicRouter };
