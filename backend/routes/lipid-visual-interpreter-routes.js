/**
 * Health Vibe AI - Modular Simplified Visual Lipid Interpreter & Treatment Guidance Express Router
 * File: backend/routes/lipid-visual-interpreter-routes.js
 *
 * Mounts at `/api/chronic`:
 * - GET  /api/chronic/lipid-interpreter/clinical-variables
 * - POST /api/chronic/lipid-interpreter/interpret
 * - GET  /api/chronic/lipid-interpreter/interpretation/:id
 * - GET  /api/chronic/lipid-interpreter/patient/:patientId
 * - POST /api/chronic/lipid-interpreter/review
 */

const express = require('express');
const defaultComplianceService = require('../egyptian-compliance-service');
const auditService = require('../audit-service');

function createLipidVisualInterpreterRouter({ lipidVisualInterpreterService, egyptianComplianceService }) {
  const complianceSvc = egyptianComplianceService || defaultComplianceService;
  const router = express.Router();

  router.get('/lipid-interpreter/clinical-variables', (req, res) => {
    try {
      const schema = lipidVisualInterpreterService.getLipidInterpreterClinicalVariables();
      res.json({ success: true, schema });
    } catch (err) {
      res.status(500).json({ error: 'LIPID_INTERPRETER_SCHEMA_ERROR', message: err.message });
    }
  });

  router.post('/lipid-interpreter/interpret', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'ANON-PATIENT'
      };
      const interpretation = lipidVisualInterpreterService.evaluateLipidVisualInterpretation(payload);
      res.status(201).json({ success: true, interpretation });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'LIPID_VISUAL_INTERPRETATION_FAILED',
        message: err.message
      });
    }
  });

  router.get('/lipid-interpreter/interpretation/:id', (req, res) => {
    try {
      const interpretation = lipidVisualInterpreterService.getVisualInterpretation(req.params.id);
      if (!interpretation) {
        return res.status(404).json({
          error: 'INTERPRETATION_NOT_FOUND',
          message: 'تقرير التفسير البصري لتحاليل الدهون غير موجود.'
        });
      }
      res.json({ success: true, interpretation });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.get('/lipid-interpreter/patient/:patientId', (req, res) => {
    try {
      const interpretations = lipidVisualInterpreterService.getPatientVisualInterpretations(req.params.patientId);
      res.json({
        success: true,
        patient_id: req.params.patientId,
        count: interpretations.length,
        interpretations
      });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.post('/lipid-interpreter/predict-ml', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'LVI-ML-SIM'
      };
      const prediction = lipidVisualInterpreterService.predictVisualTreatmentDecisionMl(payload);
      try {
        if (auditService && typeof auditService.recordAuditEvent === 'function') {
          auditService.recordAuditEvent(null, {
            type: 'CHRONIC_LIPID_VISUAL_ML_PREDICTED',
            actor: { uid: payload.patient_id, role: (req.user && req.user.role) || 'patient' },
            outcome: 'SUCCESS',
            details: {
              colorZone: prediction.overall_visual_summary.color_zone,
              pathway: prediction.recommended_pathway,
              ropaActivityId: 'ROPA-17-LIPID-VISUAL-INTERPRETER'
            }
          });
        }
      } catch (_) {}
      res.status(200).json({ success: true, prediction });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'LIPID_VISUAL_ML_PREDICTION_FAILED',
        message: err.message
      });
    }
  });

  router.get('/lipid-interpreter/model-benchmark', (req, res) => {
    try {
      const benchmark = lipidVisualInterpreterService.evaluateVisualInterpreterAccuracy();
      res.status(200).json({ success: true, benchmark });
    } catch (err) {
      res.status(500).json({ error: 'LIPID_VISUAL_BENCHMARK_ERROR', message: err.message });
    }
  });

  router.post('/lipid-interpreter/review', (req, res) => {
    try {
      const {
        interpretation_id,
        reviewer_name,
        specialist_role,
        license_number,
        final_treatment_decision,
        patient_friendly_doctor_message_ar,
        prescribed_regimen_summary,
        recheck_weeks,
        released_to_patient
      } = req.body || {};

      if (!interpretation_id) {
        return res.status(400).json({
          error: 'MISSING_INTERPRETATION_ID',
          message: 'معرف تقرير التفسير البصري للدهون مطلوب.'
        });
      }

      const updated = lipidVisualInterpreterService.submitPhysicianTreatmentDecision(interpretation_id, {
        reviewer_id: (req.user && req.user.uid) || 'DOC-LIPID-VISUAL',
        reviewer_name,
        specialist_role,
        license_number,
        final_treatment_decision,
        patient_friendly_doctor_message_ar,
        prescribed_regimen_summary,
        recheck_weeks,
        released_to_patient
      });

      res.json({ success: true, interpretation: updated });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'PHYSICIAN_TREATMENT_DECISION_FAILED',
        message: err.message
      });
    }
  });

  router.get('/lipid-interpreter/report/:id', (req, res) => {
    try {
      const report = lipidVisualInterpreterService.generateCertifiedVisualLipidReport(req.params.id);
      res.status(200).json({ success: true, report });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'VISUAL_REPORT_GENERATION_FAILED',
        message: err.message
      });
    }
  });

  router.post('/lipid-interpreter/report/verify', (req, res) => {
    try {
      const report = (req.body && req.body.report) || req.body;
      const verification = lipidVisualInterpreterService.verifyVisualLipidReportSignature(report);
      res.status(verification.valid ? 200 : 400).json({ success: verification.valid, verification });
    } catch (err) {
      res.status(400).json({ error: 'VISUAL_REPORT_VERIFY_ERROR', message: err.message });
    }
  });

  // ===========================================================================
  // LAW 151/2020 COMPLIANCE, CONSENT, ARTICLE 13 REVOCATION, VAULT & ERASURE
  // ===========================================================================

  router.get('/lipid-interpreter/compliance/ropa', (req, res) => {
    try {
      const ropa = complianceSvc.getSpecialtyRoPA('lipid_visual_interpreter');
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

  router.post('/lipid-interpreter/consent', (req, res) => {
    try {
      const { patient_id, patientId, userEmail, accepted, research, notifications } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لتسجيل الموافقة.' });
      }
      const consent = lipidVisualInterpreterService.recordVisualLipidConsent(targetPatientId, {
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

  router.post('/lipid-interpreter/consent/revoke', (req, res) => {
    try {
      const { patient_id, patientId, reason, erase_data } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لسحب الموافقة.' });
      }
      const consent = lipidVisualInterpreterService.revokeVisualLipidConsent(
        targetPatientId,
        reason || 'PATIENT_ARTICLE_13_REVOCATION'
      );
      let erasure = null;
      if (erase_data) {
        erasure = lipidVisualInterpreterService.deletePatientVisualLipidData(targetPatientId, {
          uid: targetPatientId,
          role: 'patient'
        });
      }
      res.status(200).json({ success: true, consent, erasure });
    } catch (err) {
      res.status(400).json({ error: 'CONSENT_REVOCATION_FAILED', message: err.message });
    }
  });

  router.delete('/lipid-interpreter/patient/:patientId', (req, res) => {
    try {
      const result = lipidVisualInterpreterService.deletePatientVisualLipidData(req.params.patientId, {
        uid: (req.user && req.user.uid) || req.params.patientId,
        role: (req.user && req.user.role) || 'patient'
      });
      res.status(200).json({ success: true, erasure: result });
    } catch (err) {
      res.status(400).json({ error: 'ERASURE_FAILED', message: err.message });
    }
  });

  router.post('/lipid-interpreter/vault/encrypt/:id', (req, res) => {
    try {
      const vault = lipidVisualInterpreterService.encryptVisualInterpretationVault(req.params.id);
      res.status(200).json({
        success: true,
        vault: {
          vault_id: vault.vault_id,
          interpretation_id: vault.interpretation_id,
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

module.exports = { createLipidVisualInterpreterRouter };
