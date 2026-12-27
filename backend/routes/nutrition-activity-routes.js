/**
 * Health Vibe AI - Modular Clinical Nutrition (MNT) & Physical Activity Express Router
 * File: backend/routes/nutrition-activity-routes.js
 *
 * Mounts at `/api/chronic`:
 * - GET  /api/chronic/nutrition-activity/clinical-variables
 * - POST /api/chronic/nutrition-activity/assess
 * - GET  /api/chronic/nutrition-activity/plan/:id
 * - GET  /api/chronic/nutrition-activity/patient/:patientId
 * - POST /api/chronic/nutrition-activity/review
 */

const express = require('express');
const defaultComplianceService = require('../egyptian-compliance-service');

function createNutritionActivityRouter({ nutritionActivityService, egyptianComplianceService }) {
  const complianceSvc = egyptianComplianceService || defaultComplianceService;
  const router = express.Router();

  router.get('/nutrition-activity/clinical-variables', (req, res) => {
    try {
      const schema = nutritionActivityService.getNutritionActivityClinicalVariables();
      res.json({ success: true, schema });
    } catch (err) {
      res.status(500).json({ error: 'NUTRITION_SCHEMA_ERROR', message: err.message });
    }
  });

  router.post('/nutrition-activity/assess', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'ANON-PATIENT'
      };
      const plan = nutritionActivityService.evaluateNutritionAndActivityAssessment(payload);
      res.status(201).json({ success: true, plan });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'NUTRITION_ASSESSMENT_FAILED',
        message: err.message
      });
    }
  });

  router.get('/nutrition-activity/plan/:id', (req, res) => {
    try {
      const plan = nutritionActivityService.getNutritionPlan(req.params.id);
      if (!plan) {
        return res.status(404).json({
          error: 'NUTRITION_PLAN_NOT_FOUND',
          message: 'خطة المتابعة الغذائية والنشاط البدني غير موجودة.'
        });
      }
      res.json({ success: true, plan });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.get('/nutrition-activity/patient/:patientId', (req, res) => {
    try {
      const plans = nutritionActivityService.getPatientNutritionPlans(req.params.patientId);
      res.json({
        success: true,
        patient_id: req.params.patientId,
        count: plans.length,
        plans
      });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.post('/nutrition-activity/predict-ml', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'MNT-ML-SIM'
      };
      const prediction = nutritionActivityService.predictNutritionActivityMlPlan(payload);
      res.status(200).json({ success: true, prediction });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'NUTRITION_ML_PREDICTION_FAILED',
        message: err.message
      });
    }
  });

  router.get('/nutrition-activity/model-benchmark', (req, res) => {
    try {
      const benchmark = nutritionActivityService.evaluateNutritionActivityModelAccuracy();
      res.status(200).json({ success: true, benchmark });
    } catch (err) {
      res.status(500).json({ error: 'NUTRITION_BENCHMARK_ERROR', message: err.message });
    }
  });

  router.post('/nutrition-activity/review', (req, res) => {
    try {
      const {
        plan_id,
        reviewer_name,
        specialist_role,
        license_number,
        approved_diet_protocol,
        approved_calorie_target_kcal,
        approved_protein_g,
        approved_sodium_cap_mg,
        exercise_prescription_ar,
        supplement_recommendations_ar,
        clinical_notes,
        followup_interval_weeks
      } = req.body || {};

      if (!plan_id) {
        return res.status(400).json({
          error: 'MISSING_PLAN_ID',
          message: 'معرف خطة المتابعة الغذائية مطلوب.'
        });
      }

      const updated = nutritionActivityService.submitNutritionSpecialistPlanReview(plan_id, {
        reviewer_id: (req.user && req.user.uid) || 'DOC-NUTRITION-SPECIALIST',
        reviewer_name: reviewer_name || (req.user && req.user.name) || 'استشاري التغذية العلاجية والباطنة',
        specialist_role: specialist_role || 'clinical_nutritionist',
        license_number: license_number || (req.user && req.user.licenseNumber) || '',
        approved_diet_protocol,
        approved_calorie_target_kcal,
        approved_protein_g,
        approved_sodium_cap_mg,
        exercise_prescription_ar,
        supplement_recommendations_ar,
        clinical_notes,
        followup_interval_weeks
      });

      res.status(200).json({ success: true, plan: updated });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'NUTRITION_REVIEW_FAILED',
        message: err.message
      });
    }
  });

  router.get('/nutrition-activity/report/:id', (req, res) => {
    try {
      const report = nutritionActivityService.generateCertifiedNutritionActivityReport(req.params.id);
      res.status(200).json({ success: true, report });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'NUTRITION_REPORT_FAILED',
        message: err.message
      });
    }
  });

  router.post('/nutrition-activity/report/verify', (req, res) => {
    try {
      const report = (req.body && req.body.report) || req.body;
      const verification = nutritionActivityService.verifyNutritionActivityReportSignature(report);
      res.status(verification.valid ? 200 : 400).json({ success: verification.valid, verification });
    } catch (err) {
      res.status(400).json({ error: 'REPORT_VERIFICATION_FAILED', message: err.message });
    }
  });

  // ===========================================================================
  // LAW 151/2020 COMPLIANCE, CONSENT, ARTICLE 13 REVOCATION, VAULT & ERASURE
  // ===========================================================================

  router.get('/nutrition-activity/compliance/ropa', (req, res) => {
    try {
      const ropa = complianceSvc.getSpecialtyRoPA('nutrition_activity');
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

  router.post('/nutrition-activity/consent', (req, res) => {
    try {
      const { patient_id, patientId, userEmail, accepted, research, notifications } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لتسجيل الموافقة.' });
      }
      const consent = nutritionActivityService.recordNutritionPatientConsent(targetPatientId, {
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

  router.post('/nutrition-activity/consent/revoke', (req, res) => {
    try {
      const { patient_id, patientId, reason, erase_data } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لسحب الموافقة.' });
      }
      const consent = nutritionActivityService.revokeNutritionPatientConsent(
        targetPatientId,
        reason || 'PATIENT_ARTICLE_13_REVOCATION'
      );
      let erasure = null;
      if (erase_data) {
        erasure = nutritionActivityService.deletePatientNutritionData(targetPatientId, {
          uid: targetPatientId,
          role: 'patient'
        });
      }
      res.status(200).json({ success: true, consent, erasure });
    } catch (err) {
      res.status(400).json({ error: 'CONSENT_REVOCATION_FAILED', message: err.message });
    }
  });

  router.delete('/nutrition-activity/patient/:patientId', (req, res) => {
    try {
      const result = nutritionActivityService.deletePatientNutritionData(req.params.patientId, {
        uid: (req.user && req.user.uid) || req.params.patientId,
        role: (req.user && req.user.role) || 'patient'
      });
      res.status(200).json({ success: true, erasure: result });
    } catch (err) {
      res.status(400).json({ error: 'ERASURE_FAILED', message: err.message });
    }
  });

  router.post('/nutrition-activity/vault/encrypt/:id', (req, res) => {
    try {
      const vault = nutritionActivityService.encryptNutritionPlanVault(req.params.id);
      res.status(200).json({
        success: true,
        vault: {
          vault_id: vault.vault_id,
          plan_id: vault.plan_id,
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

module.exports = { createNutritionActivityRouter };
