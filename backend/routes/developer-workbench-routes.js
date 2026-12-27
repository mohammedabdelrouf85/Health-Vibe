/**
 * Health Vibe AI - Modular Developer Workbench & Scaffolder Router
 * File: backend/routes/developer-workbench-routes.js
 *
 * Mounts at `/`:
 * - GET  /api/dev/environment
 * - POST /api/dev/train-model
 * - POST /api/dev/scaffold-module
 * - POST /api/dev/security-audit
 * - GET  /api/monitoring/dev-tools
 * - GET  /metrics/dev-tools
 */

'use strict';

const express = require('express');

function createDeveloperWorkbenchRouter({ defaultClinicalModuleScaffolder }) {
  const router = express.Router();

  router.get('/api/dev/environment', (req, res) => {
    const requestId = `req_dev_env_${Date.now().toString(36)}`;
    try {
      const environmentInfo = defaultClinicalModuleScaffolder.checkEnvironment();
      return res.json({
        ok: true,
        requestId,
        timestamp: new Date().toISOString(),
        data: environmentInfo
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        requestId,
        timestamp: new Date().toISOString(),
        error: 'DEV_ENV_CHECK_FAILED',
        message: err.message
      });
    }
  });

  router.post('/api/dev/train-model', (req, res) => {
    const requestId = `req_dev_train_${Date.now().toString(36)}`;
    const { seed = 42, epochs = 10, learningRate = 0.001, numSamples = 200 } = req.body || {};

    if (typeof epochs !== 'number' || epochs < 1 || epochs > 100) {
      return res.status(400).json({
        ok: false,
        requestId,
        error: 'INVALID_TRAINING_PARAM',
        message: 'Epochs must be an integer between 1 and 100.'
      });
    }

    if (typeof learningRate !== 'number' || learningRate <= 0 || learningRate > 1.0) {
      return res.status(400).json({
        ok: false,
        requestId,
        error: 'INVALID_TRAINING_PARAM',
        message: 'Learning rate must be a float between 0.0001 and 1.0.'
      });
    }

    try {
      const trainingResult = defaultClinicalModuleScaffolder.executeModelTrainingWorkflow({
        seed,
        epochs,
        learningRate,
        numSamples
      });
      return res.json({
        ok: true,
        requestId,
        timestamp: new Date().toISOString(),
        data: trainingResult
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        requestId,
        error: 'TRAINING_FAILED',
        message: err.message
      });
    }
  });

  router.post('/api/dev/scaffold-module', (req, res) => {
    const requestId = `req_dev_scaffold_${Date.now().toString(36)}`;
    const callerRole = req.headers['x-user-role'] || (req.user && req.user.role) || 'clinical_admin';
    const callerClinicId = req.headers['x-clinic-id'] || (req.user && req.user.clinicId) || 'clinic_default';

    try {
      const scaffoldResult = defaultClinicalModuleScaffolder.scaffoldDiseaseModule(req.body, {
        role: callerRole,
        tenantId: callerClinicId
      });
      return res.status(201).json({
        ok: true,
        requestId,
        timestamp: new Date().toISOString(),
        data: scaffoldResult
      });
    } catch (err) {
      let statusCode = 400;
      let errorCode = 'SCAFFOLDING_FAILED';

      if (err.message.includes('ZERO-PHI') || err.message.includes('Law 151/2020')) {
        statusCode = 403;
        errorCode = 'ZERO_PHI_VIOLATION';
      } else if (err.message.includes('UNAUTHORIZED_DEVELOPER_ROLE')) {
        statusCode = 403;
        errorCode = 'DEVELOPER_ROLE_UNAUTHORIZED';
      } else if (err.message.includes('MANDATORY_FIELD_MISSING') || err.message.includes('INVALID_MODULE_ID_FORMAT')) {
        statusCode = 400;
        errorCode = 'INVALID_MODULE_SPEC';
      }

      return res.status(statusCode).json({
        ok: false,
        requestId,
        error: errorCode,
        message: err.message,
        timestamp: new Date().toISOString()
      });
    }
  });

  router.post('/api/dev/security-audit', (req, res) => {
    const requestId = `req_dev_audit_${Date.now().toString(36)}`;
    try {
      const auditResult = defaultClinicalModuleScaffolder.runComprehensiveSecurityAudit(req.body);
      return res.json({
        ok: true,
        requestId,
        timestamp: new Date().toISOString(),
        data: auditResult
      });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        requestId,
        error: 'SECURITY_AUDIT_FAILED',
        message: err.message,
        timestamp: new Date().toISOString()
      });
    }
  });

  router.get('/api/monitoring/dev-tools', (req, res) => {
    if (req.query.format === 'prometheus' || (req.headers.accept && req.headers.accept.includes('text/plain'))) {
      res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
      return res.send(defaultClinicalModuleScaffolder.getPrometheusMetrics());
    }
    return res.json(defaultClinicalModuleScaffolder.getTelemetrySummary());
  });

  router.get('/metrics/dev-tools', (req, res) => {
    res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
    return res.send(defaultClinicalModuleScaffolder.getPrometheusMetrics());
  });

  return router;
}

module.exports = { createDeveloperWorkbenchRouter };
