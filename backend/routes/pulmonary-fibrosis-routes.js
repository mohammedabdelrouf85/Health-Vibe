/**
 * Health Vibe AI - Modular Pulmonary Fibrosis (IPF / ILD) & FVC Tracking Express Router
 * File: backend/routes/pulmonary-fibrosis-routes.js
 *
 * Mounts at `/api/chronic`:
 * - GET  /api/chronic/pulmonary-fibrosis/clinical-variables
 * - POST /api/chronic/pulmonary-fibrosis/assess
 * - GET  /api/chronic/pulmonary-fibrosis/assessment/:id
 * - GET  /api/chronic/pulmonary-fibrosis/patient/:patientId/dashboard
 * - POST /api/chronic/pulmonary-fibrosis/predict-ml
 * - GET  /api/chronic/pulmonary-fibrosis/model-benchmark
 * - POST /api/chronic/pulmonary-fibrosis/review
 */

const express = require('express');

function createPulmonaryFibrosisRouter({ pulmonaryFibrosisService }) {
  const router = express.Router();

  router.get('/pulmonary-fibrosis/clinical-variables', (req, res) => {
    try {
      const schema = pulmonaryFibrosisService.getPulmonaryFibrosisClinicalVariables();
      res.json({ success: true, schema });
    } catch (err) {
      res.status(500).json({ error: 'PF_SCHEMA_ERROR', message: err.message });
    }
  });

  router.post('/pulmonary-fibrosis/assess', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'ANON-PATIENT'
      };
      const assessment = pulmonaryFibrosisService.evaluatePulmonaryFibrosisAssessment(payload);
      res.status(201).json({ success: true, assessment });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'PF_ASSESSMENT_FAILED',
        message: err.message
      });
    }
  });

  router.get('/pulmonary-fibrosis/assessment/:id', (req, res) => {
    try {
      const assessment = pulmonaryFibrosisService.getPulmonaryFibrosisAssessment(req.params.id);
      if (!assessment) {
        return res.status(404).json({
          error: 'PF_ASSESSMENT_NOT_FOUND',
          message: 'تقييم التليف الرئوي غير موجود.'
        });
      }
      res.json({ success: true, assessment });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.get('/pulmonary-fibrosis/patient/:patientId/dashboard', (req, res) => {
    try {
      const dashboard = pulmonaryFibrosisService.getPatientPulmonaryFibrosisDashboard(req.params.patientId);
      res.json({ success: true, dashboard });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.post('/pulmonary-fibrosis/predict-ml', (req, res) => {
    try {
      const payload = {
        ...(req.body || {}),
        patient_id: (req.body && (req.body.patient_id || req.body.patientId)) || (req.user && req.user.uid) || 'PF-ML-SIM'
      };
      const prediction = pulmonaryFibrosisService.predictPulmonaryFibrosisMl(payload);
      res.status(200).json({ success: true, prediction });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'PF_ML_PREDICTION_FAILED',
        message: err.message
      });
    }
  });

  router.get('/pulmonary-fibrosis/model-benchmark', (req, res) => {
    try {
      const benchmark = pulmonaryFibrosisService.evaluatePulmonaryFibrosisModelAccuracy();
      res.status(200).json({ success: true, benchmark });
    } catch (err) {
      res.status(500).json({ error: 'PF_BENCHMARK_ERROR', message: err.message });
    }
  });

  router.post('/pulmonary-fibrosis/review', (req, res) => {
    try {
      const {
        assessment_id,
        reviewer_name,
        specialist_role,
        license_number,
        confirmed_diagnosis_classification,
        approved_antifibrotic_plan,
        oxygen_prescription_ar,
        mdt_notes_ar,
        next_fvc_retest_months
      } = req.body || {};

      if (!assessment_id) {
        return res.status(400).json({
          error: 'MISSING_ASSESSMENT_ID',
          message: 'معرف تقييم التليف الرئوي مطلوب.'
        });
      }

      const updated = pulmonaryFibrosisService.submitPulmonaryFibrosisReview(assessment_id, {
        reviewer_id: (req.user && req.user.uid) || 'DOC-PULM-ILD',
        reviewer_name,
        specialist_role,
        license_number,
        confirmed_diagnosis_classification,
        approved_antifibrotic_plan,
        oxygen_prescription_ar,
        mdt_notes_ar,
        next_fvc_retest_months
      });

      res.json({ success: true, assessment: updated });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'PF_REVIEW_FAILED',
        message: err.message
      });
    }
  });

  router.get('/pulmonary-fibrosis/report/:id', (req, res) => {
    try {
      const report = pulmonaryFibrosisService.generateCertifiedPulmonaryFibrosisReport(req.params.id);
      res.status(200).json({ success: true, report });
    } catch (err) {
      res.status(err.statusCode || 400).json({
        error: err.code || 'PF_REPORT_FAILED',
        message: err.message
      });
    }
  });

  router.post('/pulmonary-fibrosis/report/verify', (req, res) => {
    try {
      const report = (req.body && req.body.report) || req.body;
      const verification = pulmonaryFibrosisService.verifyPulmonaryFibrosisReportSignature(report);
      res.status(verification.valid ? 200 : 400).json({ success: verification.valid, verification });
    } catch (err) {
      res.status(400).json({ error: 'PF_REPORT_VERIFY_ERROR', message: err.message });
    }
  });

  return router;
}

module.exports = { createPulmonaryFibrosisRouter };
