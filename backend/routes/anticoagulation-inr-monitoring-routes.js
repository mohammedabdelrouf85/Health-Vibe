/**
 * Health Vibe AI - Modular Anticoagulation INR / D-Dimer Monitoring Express Router
 * File: backend/routes/anticoagulation-inr-monitoring-routes.js
 *
 * Mounts at `/api/chronic`:
 * - GET  /api/chronic/inr-monitoring/clinical-variables
 * - POST /api/chronic/inr-monitoring/log
 * - GET  /api/chronic/inr-monitoring/log/:id
 * - GET  /api/chronic/inr-monitoring/patient/:patientId/dashboard
 * - POST /api/chronic/inr-monitoring/review
 */

const express = require('express');
const defaultComplianceService = require('../egyptian-compliance-service');
const auditService = require('../audit-service');

function createAnticoagulationInrMonitoringRouter({ anticoagulationInrService, egyptianComplianceService }) {
  const complianceSvc = egyptianComplianceService || defaultComplianceService;
  const router = express.Router();

  router.get('/inr-monitoring/clinical-variables', (req, res) => {
    try {
      const schema = anticoagulationInrService.getInrMonitoringClinicalVariables();
      res.json({ success: true, schema });
    } catch (err) {
      res.status(500).json({ error: 'INR_MONITORING_SCHEMA_ERROR', message: err.message });
    }
  });

  router.post('/inr-monitoring/log', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'ANON-PATIENT'
      };
      const log = anticoagulationInrService.recordInrDDimerReading(payload);
      res.status(201).json({ success: true, log });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'INR_LOG_RECORD_FAILED',
        message: err.message
      });
    }
  });

  router.get('/inr-monitoring/log/:id', (req, res) => {
    try {
      const log = anticoagulationInrService.getInrLog(req.params.id);
      if (!log) {
        return res.status(404).json({
          error: 'INR_LOG_NOT_FOUND',
          message: 'سجل متابعة تحليل السيولة غير موجود.'
        });
      }
      res.json({ success: true, log });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.get('/inr-monitoring/patient/:patientId/dashboard', (req, res) => {
    try {
      const dashboard = anticoagulationInrService.getPatientAnticoagulationDashboard(req.params.patientId);
      res.json({ success: true, dashboard });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.post('/inr-monitoring/predict-ml', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'INR-ML-SIM'
      };
      const prediction = anticoagulationInrService.predictInrMonitoringMl(payload);
      try {
        if (auditService && typeof auditService.recordAuditEvent === 'function') {
          auditService.recordAuditEvent(null, {
            type: 'CHRONIC_INR_MONITORING_ML_PREDICTED',
            actor: { uid: payload.patient_id, role: (req.user && req.user.role) || 'patient' },
            outcome: 'SUCCESS',
            details: {
              inrStatus: prediction.inr_evaluation.status,
              emergency123: prediction.emergency_123_triggered,
              ropaActivityId: 'ROPA-19-ANTICOAGULATION-INR-MONITORING'
            }
          });
        }
      } catch (_) {}
      res.status(200).json({ success: true, prediction });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'INR_ML_PREDICTION_FAILED',
        message: err.message
      });
    }
  });

  router.get('/inr-monitoring/model-benchmark', (req, res) => {
    try {
      const benchmark = anticoagulationInrService.evaluateInrMonitoringModelAccuracy();
      res.status(200).json({ success: true, benchmark });
    } catch (err) {
      res.status(500).json({ error: 'INR_BENCHMARK_ERROR', message: err.message });
    }
  });

  router.post('/inr-monitoring/predict-ml', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'INR-ML-SIM'
      };
      const prediction = anticoagulationInrService.predictInrMonitoringMl(payload);
      try {
        if (auditService && typeof auditService.recordAuditEvent === 'function') {
          auditService.recordAuditEvent(null, {
            type: 'CHRONIC_INR_MONITORING_ML_PREDICTED',
            actor: { uid: payload.patient_id, role: (req.user && req.user.role) || 'patient' },
            outcome: 'SUCCESS',
            details: {
              inrStatus: prediction.inr_evaluation.status,
              emergency123: prediction.emergency_123_triggered,
              ropaActivityId: 'ROPA-19-ANTICOAGULATION-INR-MONITORING'
            }
          });
        }
      } catch (_) {}
      res.status(200).json({ success: true, prediction });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'INR_ML_PREDICTION_FAILED',
        message: err.message
      });
    }
  });

  router.get('/inr-monitoring/model-benchmark', (req, res) => {
    try {
      const benchmark = anticoagulationInrService.evaluateInrMonitoringModelAccuracy();
      res.status(200).json({ success: true, benchmark });
    } catch (err) {
      res.status(500).json({ error: 'INR_BENCHMARK_ERROR', message: err.message });
    }
  });

  router.post('/inr-monitoring/review', (req, res) => {
    try {
      const {
        log_id,
        reviewer_name,
        specialist_role,
        license_number,
        hold_doses_count,
        approved_weekly_warfarin_dose_mg,
        dose_schedule_instructions_ar,
        vitamin_k_given,
        next_inr_test_in_days
      } = req.body || {};

      if (!log_id) {
        return res.status(400).json({
          error: 'MISSING_LOG_ID',
          message: 'معرف سجل تحليل السيولة مطلوب.'
        });
      }

      const updated = anticoagulationInrService.submitInrPhysicianAdjustment(log_id, {
        reviewer_id: (req.user && req.user.uid) || 'DOC-INR-CLINIC',
        reviewer_name,
        specialist_role,
        license_number,
        hold_doses_count,
        approved_weekly_warfarin_dose_mg,
        dose_schedule_instructions_ar,
        vitamin_k_given,
        next_inr_test_in_days
      });

      res.json({ success: true, log: updated });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'INR_PHYSICIAN_ADJUSTMENT_FAILED',
        message: err.message
      });
    }
  });

  router.get('/inr-monitoring/report/:id', (req, res) => {
    try {
      const report = anticoagulationInrService.generateCertifiedInrMonitoringReport(req.params.id);
      res.status(200).json({ success: true, report });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'INR_REPORT_FAILED',
        message: err.message
      });
    }
  });

  router.post('/inr-monitoring/report/verify', (req, res) => {
    try {
      const report = (req.body && req.body.report) || req.body;
      const verification = anticoagulationInrService.verifyInrMonitoringReportSignature(report);
      res.status(verification.valid ? 200 : 400).json({ success: verification.valid, verification });
    } catch (err) {
      res.status(400).json({ error: 'INR_REPORT_VERIFY_ERROR', message: err.message });
    }
  });

  router.get('/inr-monitoring/report/:id', (req, res) => {
    try {
      const report = anticoagulationInrService.generateCertifiedInrMonitoringReport(req.params.id);
      res.status(200).json({ success: true, report });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'INR_REPORT_FAILED',
        message: err.message
      });
    }
  });

  router.post('/inr-monitoring/report/verify', (req, res) => {
    try {
      const report = (req.body && req.body.report) || req.body;
      const verification = anticoagulationInrService.verifyInrMonitoringReportSignature(report);
      res.status(verification.valid ? 200 : 400).json({ success: verification.valid, verification });
    } catch (err) {
      res.status(400).json({ error: 'INR_REPORT_VERIFY_ERROR', message: err.message });
    }
  });

  // ===========================================================================
  // LAW 151/2020 COMPLIANCE, CONSENT, ARTICLE 13 REVOCATION, VAULT & ERASURE
  // ===========================================================================

  router.get('/inr-monitoring/compliance/ropa', (req, res) => {
    try {
      const ropa = complianceSvc.getSpecialtyRoPA('anticoagulation_inr');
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

  router.post('/inr-monitoring/consent', (req, res) => {
    try {
      const { patient_id, patientId, userEmail, accepted, research, notifications } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لتسجيل الموافقة.' });
      }
      const consent = anticoagulationInrService.recordInrMonitoringConsent(targetPatientId, {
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

  router.post('/inr-monitoring/consent/revoke', (req, res) => {
    try {
      const { patient_id, patientId, reason, erase_data } = req.body || {};
      const targetPatientId = patient_id || patientId || (req.user && req.user.uid);
      if (!targetPatientId) {
        return res.status(400).json({ error: 'PATIENT_ID_REQUIRED', message: 'معرف المريض مطلوب لسحب الموافقة.' });
      }
      const consent = anticoagulationInrService.revokeInrMonitoringConsent(
        targetPatientId,
        reason || 'PATIENT_ARTICLE_13_REVOCATION'
      );
      let erasure = null;
      if (erase_data) {
        erasure = anticoagulationInrService.deletePatientInrMonitoringData(targetPatientId, {
          uid: targetPatientId,
          role: 'patient'
        });
      }
      res.status(200).json({ success: true, consent, erasure });
    } catch (err) {
      res.status(400).json({ error: 'CONSENT_REVOCATION_FAILED', message: err.message });
    }
  });

  router.delete('/inr-monitoring/patient/:patientId', (req, res) => {
    try {
      const result = anticoagulationInrService.deletePatientInrMonitoringData(req.params.patientId, {
        uid: (req.user && req.user.uid) || req.params.patientId,
        role: (req.user && req.user.role) || 'patient'
      });
      res.status(200).json({ success: true, erasure: result });
    } catch (err) {
      res.status(400).json({ error: 'ERASURE_FAILED', message: err.message });
    }
  });

  router.post('/inr-monitoring/vault/encrypt/:id', (req, res) => {
    try {
      const vault = anticoagulationInrService.encryptInrLogVault(req.params.id);
      res.status(200).json({
        success: true,
        vault: {
          vault_id: vault.vault_id,
          log_id: vault.log_id,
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

module.exports = { createAnticoagulationInrMonitoringRouter };
