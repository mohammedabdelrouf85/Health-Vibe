/**
 * Health Vibe AI - Modular Lipid & Dyslipidemia Express Router
 * File: backend/routes/lipid-dyslipidemia-routes.js
 *
 * Mounts at `/api/chronic`:
 * - GET  /api/chronic/lipid-dyslipidemia/clinical-variables
 * - POST /api/chronic/lipid-dyslipidemia/assess
 * - GET  /api/chronic/lipid-dyslipidemia/assessment/:id
 * - GET  /api/chronic/lipid-dyslipidemia/patient/:patientId
 * - POST /api/chronic/lipid-dyslipidemia/review
 */

const express = require('express');
const defaultComplianceService = require('../egyptian-compliance-service');

function createLipidDyslipidemiaRouter({ lipidDyslipidemiaService, egyptianComplianceService }) {
  const complianceSvc = egyptianComplianceService || defaultComplianceService;
  const router = express.Router();

  router.get('/lipid-dyslipidemia/clinical-variables', (req, res) => {
    try {
      const schema = lipidDyslipidemiaService.getLipidClinicalVariables();
      res.json({ success: true, schema });
    } catch (err) {
      res.status(500).json({ error: 'LIPID_SCHEMA_ERROR', message: err.message });
    }
  });

  router.post('/lipid-dyslipidemia/assess', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'ANON-PATIENT'
      };
      const assessment = lipidDyslipidemiaService.evaluateLipidAssessment(payload);
      res.status(201).json({ success: true, assessment });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'LIPID_ASSESSMENT_FAILED',
        message: err.message
      });
    }
  });

  router.get('/lipid-dyslipidemia/assessment/:id', (req, res) => {
    try {
      const assessment = lipidDyslipidemiaService.getLipidAssessment(req.params.id);
      if (!assessment) {
        return res.status(404).json({
          error: 'LIPID_ASSESSMENT_NOT_FOUND',
          message: 'تقييم ملف الدهون والكوليسترول غير موجود.'
        });
      }
      res.json({ success: true, assessment });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.get('/lipid-dyslipidemia/patient/:patientId', (req, res) => {
    try {
      const assessments = lipidDyslipidemiaService.getPatientLipidAssessments(req.params.patientId);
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

  router.post('/lipid-dyslipidemia/predict-ml', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'LIP-ML-SIM'
      };
      const prediction = lipidDyslipidemiaService.predictLipidMlRisk(payload);
      res.status(200).json({ success: true, prediction });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'LIPID_ML_PREDICTION_FAILED',
        message: err.message
      });
    }
  });

  router.get('/lipid-dyslipidemia/model-benchmark', (req, res) => {
    try {
      const benchmark = lipidDyslipidemiaService.evaluateLipidModelAccuracy();
      res.status(200).json({ success: true, benchmark });
    } catch (err) {
      res.status(500).json({ error: 'LIPID_BENCHMARK_ERROR', message: err.message });
    }
  });

  router.post('/lipid-dyslipidemia/review', (req, res) => {
    try {
      const {
        assessment_id,
        reviewer_name,
        specialist_role,
        license_number,
        approved_ldl_target_mg_dl,
        approved_lipid_therapy_plan,
        clinical_notes,
        retest_interval_weeks
      } = req.body || {};

      if (!assessment_id) {
        return res.status(400).json({
          error: 'MISSING_ASSESSMENT_ID',
          message: 'معرف تقييم ملف الدهون مطلوب.'
        });
      }

      const updated = lipidDyslipidemiaService.submitLipidSpecialistReview(assessment_id, {
        reviewer_id: (req.user && req.user.uid) || 'DOC-LIPID-SPECIALIST',
        reviewer_name: reviewer_name || (req.user && req.user.name) || 'استشاري أمراض القلب والدهون',
        specialist_role: specialist_role || 'cardiologist',
        license_number: license_number || (req.user && req.user.licenseNumber) || '',
        approved_ldl_target_mg_dl,
        approved_lipid_therapy_plan,
        clinical_notes,
        retest_interval_weeks
      });

      res.status(200).json({ success: true, assessment: updated });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'LIPID_REVIEW_FAILED',
        message: err.message
      });
    }
  });

  router.get('/lipid-dyslipidemia/report/:id', (req, res) => {
    try {
      const report = lipidDyslipidemiaService.generateCertifiedLipidReport(req.params.id);
      res.status(200).json({ success: true, report });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'LIPID_REPORT_FAILED',
        message: err.message
      });
    }
  });

  router.post('/lipid-dyslipidemia/report/verify', (req, res) => {
    try {
      const report = (req.body && req.body.report) || req.body;
      const verification = lipidDyslipidemiaService.verifyLipidReportSignature(report);
      res.status(verification.valid ? 200 : 400).json({ success: verification.valid, verification });
    } catch (err) {
      res.status(400).json({ error: 'REPORT_VERIFICATION_FAILED', message: err.message });
    }
  });

  // ===========================================================================
  // LAW 151/2020 COMPLIANCE, CONSENT, ARTICLE 13 REVOCATION, VAULT & ERASURE
  // ===========================================================================

  router.get('/lipid-dyslipidemia/compliance/ropa', (req, res) => {
    try {
      const ropa = complianceSvc.getSpecialtyRoPA('lipid_dyslipidemia');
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

  router.post('/lipid-dyslipidemia/consent', (req, res) => {
    try {
      const { patient_id, patientId, userEmail, accepted, research, notifications } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لتسجيل الموافقة.' });
      }
      const consent = lipidDyslipidemiaService.recordLipidPatientConsent(targetPatientId, {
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

  router.post('/lipid-dyslipidemia/consent/revoke', (req, res) => {
    try {
      const { patient_id, patientId, reason, erase_data } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لسحب الموافقة.' });
      }
      const consent = lipidDyslipidemiaService.revokeLipidPatientConsent(
        targetPatientId,
        reason || 'PATIENT_ARTICLE_13_REVOCATION'
      );
      let erasure = null;
      if (erase_data) {
        erasure = lipidDyslipidemiaService.deletePatientLipidData(targetPatientId, {
          uid: targetPatientId,
          role: 'patient'
        });
      }
      res.status(200).json({ success: true, consent, erasure });
    } catch (err) {
      res.status(400).json({ error: 'CONSENT_REVOCATION_FAILED', message: err.message });
    }
  });

  router.delete('/lipid-dyslipidemia/patient/:patientId', (req, res) => {
    try {
      const result = lipidDyslipidemiaService.deletePatientLipidData(req.params.patientId, {
        uid: (req.user && req.user.uid) || req.params.patientId,
        role: (req.user && req.user.role) || 'patient'
      });
      res.status(200).json({ success: true, erasure: result });
    } catch (err) {
      res.status(400).json({ error: 'ERASURE_FAILED', message: err.message });
    }
  });

  router.post('/lipid-dyslipidemia/vault/encrypt/:id', (req, res) => {
    try {
      const vault = lipidDyslipidemiaService.encryptLipidAssessmentVault(req.params.id);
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

module.exports = { createLipidDyslipidemiaRouter };
