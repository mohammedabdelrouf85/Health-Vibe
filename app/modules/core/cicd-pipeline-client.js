/**
 * Health Vibe AI - CI/CD Pipeline & Deployment Operations Client SDK
 *
 * Implements client-side controls for:
 * 1. Real-time CI/CD pipeline & deployment status fetching (Staging & Production).
 * 2. On-demand deployment triggers with pre-flight safety gates.
 * 3. Live post-deployment smoke test probe execution.
 * 4. Fast rollback execution with release targeting.
 * 5. Deterministic loading states, step indicators, and clinical error normalization.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CicdPipelineClient = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  const DEPLOY_STAGES = Object.freeze({
    IDLE: 'idle',
    PREFLIGHT: 'preflight',
    ATTESTATION: 'attestation',
    DEPLOYING: 'deploying',
    SMOKE_TESTING: 'smoke_testing',
    COMPLETED: 'completed',
    ROLLED_BACK: 'rolled_back',
    FAILED: 'failed'
  });

  const ERROR_MESSAGES_AR = Object.freeze({
    STAGING_GATE_BLOCKED: 'بوابة النشر للإنتاج مقفلة: يلزم نشر واختبار الإصدار بنجاح في بيئة Staging أولاً.',
    UNAUTHORIZED_DEPLOYER: 'صلاحيات غير كافية: عمليات النشر والاسترجاع مقتصرة على مدراء المنظومة (Platform Admins).',
    SMOKE_PROBE_FAILED: 'فشل أحد فحوصات الدخان بعد النشر. تم تفعيل التراجع التلقائي لحماية الخدمة.',
    ROLLBACK_FAILED: 'تعذر تنفيذ الاسترجاع: لم يتم العثور على إصدار سابق صالح.',
    NETWORK_TIMEOUT: 'انتهت مهلة الاتصال بالخادم السحابي أثناء النشر.',
    GENERIC_ERROR: 'حدث خطأ غير متوقع أثناء تنفيذ عملية خط الأنابيب.'
  });

  class CicdPipelineClient {
    constructor(options = {}) {
      this.baseUrl = (options.baseUrl || '').replace(/\/$/, '');
      this.authTokenResolver = options.authTokenResolver || null;
      this.monitoringKey = options.monitoringKey || null;
      this.activeStage = DEPLOY_STAGES.IDLE;
      this.onStageChange = options.onStageChange || null;
    }

    setStage(stage, details = {}) {
      this.activeStage = stage;
      if (typeof this.onStageChange === 'function') {
        this.onStageChange(stage, details);
      }
    }

    async getHeaders() {
      const headers = { 'Content-Type': 'application/json' };
      if (this.monitoringKey) {
        headers['x-monitoring-key'] = this.monitoringKey;
      }
      if (typeof this.authTokenResolver === 'function') {
        const token = await this.authTokenResolver();
        if (token) headers['Authorization'] = `Bearer ${token}`;
      }
      return headers;
    }

    /**
     * Fetch complete status of CI/CD pipeline, Staging, and Production releases
     */
    async getPipelineStatus() {
      const headers = await this.getHeaders();
      const res = await fetch(`${this.baseUrl}/api/deployments/status`, {
        method: 'GET',
        headers
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw this.normalizeError(res.status, errData);
      }

      return await res.json();
    }

    /**
     * Trigger Staging or Production deployment with progressive stage callbacks
     */
    async triggerDeployment({ environment = 'staging', dryRun = false, force = false } = {}) {
      this.setStage(DEPLOY_STAGES.PREFLIGHT, { environment, dryRun });
      const headers = await this.getHeaders();

      this.setStage(DEPLOY_STAGES.DEPLOYING, { environment, dryRun });
      const res = await fetch(`${this.baseUrl}/api/deployments/trigger`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ environment, dryRun, force })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.setStage(DEPLOY_STAGES.FAILED, { error: data.error, message: data.message });
        throw this.normalizeError(res.status, data);
      }

      this.setStage(DEPLOY_STAGES.COMPLETED, { release: data.release });
      return data;
    }

    /**
     * Trigger live on-demand smoke test probes
     */
    async runSmokeTest({ environment = 'staging', dryRun = false } = {}) {
      this.setStage(DEPLOY_STAGES.SMOKE_TESTING, { environment });
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/deployments/smoke-test`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ environment, dryRun })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.setStage(DEPLOY_STAGES.FAILED, { error: data.error, message: data.message });
        throw this.normalizeError(res.status, data);
      }

      this.setStage(DEPLOY_STAGES.IDLE, { smokeTestPassed: true });
      return data;
    }

    /**
     * Trigger rollback to previous or targeted release
     */
    async triggerRollback({ environment = 'staging', targetRelease = null, dryRun = false } = {}) {
      this.setStage(DEPLOY_STAGES.DEPLOYING, { rollback: true, environment });
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/deployments/rollback`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ environment, targetRelease, dryRun })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.setStage(DEPLOY_STAGES.FAILED, { error: data.error });
        throw this.normalizeError(res.status, data);
      }

      this.setStage(DEPLOY_STAGES.ROLLED_BACK, { rollback: data.rollback });
      return data;
    }

    /**
     * Convert HTTP and API errors into localized, actionable structures
     */
    normalizeError(statusCode, errData = {}) {
      const code = errData.error || (statusCode === 403 ? 'UNAUTHORIZED_DEPLOYER' : 'GENERIC_ERROR');
      const messageAr = ERROR_MESSAGES_AR[code] || errData.message || ERROR_MESSAGES_AR.GENERIC_ERROR;

      const error = new Error(errData.message || messageAr);
      error.code = code;
      error.statusCode = statusCode;
      error.messageAr = messageAr;
      return error;
    }
  }

  const exported = CicdPipelineClient;
  exported.CicdPipelineClient = CicdPipelineClient;
  exported.DEPLOY_STAGES = DEPLOY_STAGES;
  exported.ERROR_MESSAGES_AR = ERROR_MESSAGES_AR;

  return exported;
});
