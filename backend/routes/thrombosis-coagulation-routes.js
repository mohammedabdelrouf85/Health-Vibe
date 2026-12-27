/**
 * Health Vibe AI - Modular Thrombosis & Coagulation Express Router
 * File: backend/routes/thrombosis-coagulation-routes.js
 *
 * Mounts at `/api/chronic`:
 * - GET  /api/chronic/thrombosis-coagulation/clinical-variables
 * - POST /api/chronic/thrombosis-coagulation/assess
 * - GET  /api/chronic/thrombosis-coagulation/assessment/:id
 * - GET  /api/chronic/thrombosis-coagulation/patient/:patientId
 * - POST /api/chronic/thrombosis-coagulation/review
 */

const express = require('express');
const defaultComplianceService = require('../egyptian-compliance-service');
const auditService = require('../audit-service');

function createThrombosisCoagulationRouter({ thrombosisCoagulationService, egyptianComplianceService }) {
  const complianceSvc = egyptianComplianceService || defaultComplianceService;
  const router = express.Router();

  router.get('/thrombosis-coagulation/clinical-variables', (req, res) => {
    try {
      const schema = thrombosisCoagulationService.getThrombosisClinicalVariables();
      res.json({ success: true, schema });
    } catch (err) {
      res.status(500).json({ error: 'THROMBOSIS_SCHEMA_ERROR', message: err.message });
    }
  });

  router.post('/thrombosis-coagulation/assess', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'ANON-PATIENT'
      };
      const assessment = thrombosisCoagulationService.evaluateThrombosisAssessment(payload);
      res.status(201).json({ success: true, assessment });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'THROMBOSIS_ASSESSMENT_FAILED',
        message: err.message
      });
    }
  });

  router.get('/thrombosis-coagulation/assessment/:id', (req, res) => {
    try {
      const assessment = thrombosisCoagulationService.getThrombosisAssessment(req.params.id);
      if (!assessment) {
        return res.status(404).json({
          error: 'THROMBOSIS_ASSESSMENT_NOT_FOUND',
          message: 'تقييم مخاطر التجلط والسيولة غير موجود.'
        });
      }
      res.json({ success: true, assessment });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.get('/thrombosis-coagulation/patient/:patientId', (req, res) => {
    try {
      const assessments = thrombosisCoagulationService.getPatientThrombosisAssessments(req.params.patientId);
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

  router.post('/thrombosis-coagulation/predict-ml', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'THB-ML-SIM'
      };
      const prediction = thrombosisCoagulationService.predictThrombosisMlRisk(payload);
      try {
        if (auditService && typeof auditService.recordAuditEvent === 'function') {
          auditService.recordAuditEvent(null, {
            type: 'CHRONIC_THROMBOSIS_ML_PREDICTED',
            actor: { uid: payload.patient_id, role: (req.user && req.user.role) || 'patient' },
            outcome: 'SUCCESS',
            details: {
              urgencyTier: prediction.urgency_tier,
              emergency123: prediction.emergency_123_triggered,
              ropaActivityId: 'ROPA-18-THROMBOSIS-AND-COAGULATION'
            }
          });
        }
      } catch (_) {}
      res.status(200).json({ success: true, prediction });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'THROMBOSIS_ML_PREDICTION_FAILED',
        message: err.message
      });
    }
  });

  router.get('/thrombosis-coagulation/model-benchmark', (req, res) => {
    try {
      const benchmark = thrombosisCoagulationService.evaluateThrombosisModelAccuracy();
      res.status(200).json({ success: true, benchmark });
    } catch (err) {
      res.status(500).json({ error: 'THROMBOSIS_BENCHMARK_ERROR', message: err.message });
    }
  });

  router.post('/thrombosis-coagulation/review', (req, res) => {
    try {
      const {
        assessment_id,
        reviewer_name,
        specialist_role,
        license_number,
        approved_clinical_disposition,
        imaging_order,
        anticoagulation_plan_ar,
        clinical_notes
      } = req.body || {};

      if (!assessment_id) {
        return res.status(400).json({
          error: 'MISSING_ASSESSMENT_ID',
          message: 'معرف تقييم مخاطر التجلط والسيولة مطلوب.'
        });
      }

      const updated = thrombosisCoagulationService.submitThrombosisSpecialistReview(assessment_id, {
        reviewer_id: (req.user && req.user.uid) || 'DOC-THROMBOSIS-SPECIALIST',
        reviewer_name,
        specialist_role,
        license_number,
        approved_clinical_disposition,
        imaging_order,
        anticoagulation_plan_ar,
        clinical_notes
      });

      res.json({ success: true, assessment: updated });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'THROMBOSIS_REVIEW_FAILED',
        message: err.message
      });
    }
  });

  router.get('/thrombosis-coagulation/report/:id', (req, res) => {
    try {
      const report = thrombosisCoagulationService.generateCertifiedThrombosisReport(req.params.id);
      res.status(200).json({ success: true, report });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'THROMBOSIS_REPORT_FAILED',
        message: err.message
      });
    }
  });

  router.post('/thrombosis-coagulation/report/verify', (req, res) => {
    try {
      const report = (req.body && req.body.report) || req.body;
      const verification = thrombosisCoagulationService.verifyThrombosisReportSignature(report);
      res.status(verification.valid ? 200 : 400).json({ success: verification.valid, verification });
    } catch (err) {
      res.status(400).json({ error: 'THROMBOSIS_REPORT_VERIFY_ERROR', message: err.message });
    }
  });

  // ===========================================================================
  // LAW 151/2020 COMPLIANCE, CONSENT, ARTICLE 13 REVOCATION, VAULT & ERASURE
  // ===========================================================================

  router.get('/thrombosis-coagulation/compliance/ropa', (req, res) => {
    try {
      const ropa = complianceSvc.getSpecialtyRoPA('thrombosis_coagulation');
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

  router.post('/thrombosis-coagulation/consent', (req, res) => {
    try {
      const { patient_id, patientId, userEmail, accepted, research, notifications } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لتسجيل الموافقة.' });
      }
      const consent = thrombosisCoagulationService.recordThrombosisConsent(targetPatientId, {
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

  router.post('/thrombosis-coagulation/consent/revoke', (req, res) => {
    try {
      const { patient_id, patientId, reason, erase_data } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لسحب الموافقة.' });
      }
      const consent = thrombosisCoagulationService.revokeThrombosisConsent(
        targetPatientId,
        reason || 'PATIENT_ARTICLE_13_REVOCATION'
      );
      let erasure = null;
      if (erase_data) {
        erasure = thrombosisCoagulationService.deletePatientThrombosisData(targetPatientId, {
          uid: targetPatientId,
          role: 'patient'
        });
      }
      res.status(200).json({ success: true, consent, erasure });
    } catch (err) {
      res.status(400).json({ error: 'CONSENT_REVOCATION_FAILED', message: err.message });
    }
  });

  router.delete('/thrombosis-coagulation/patient/:patientId', (req, res) => {
    try {
      const result = thrombosisCoagulationService.deletePatientThrombosisData(req.params.patientId, {
        uid: (req.user && req.user.uid) || req.params.patientId,
        role: (req.user && req.user.role) || 'patient'
      });
      res.status(200).json({ success: true, erasure: result });
    } catch (err) {
      res.status(400).json({ error: 'ERASURE_FAILED', message: err.message });
    }
  });

  router.post('/thrombosis-coagulation/vault/encrypt/:id', (req, res) => {
    try {
      const vault = thrombosisCoagulationService.encryptThrombosisAssessmentVault(req.params.id);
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

module.exports = { createThrombosisCoagulationRouter };
