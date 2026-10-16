/**
 * Health Vibe AI - Docker Container Operations & Health Monitoring Client SDK
 *
 * Implements client-side controls for:
 * 1. Real-time container topology and health status retrieval (Frontend, Node API, FastAPI ML, Postgres, Redis).
 * 2. On-demand multi-container health probes with latency and status measurement.
 * 3. Graceful container restart triggers for platform operators.
 * 4. Deterministic loading states, stage callbacks, and localized Arabic error normalization.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ContainerOpsClient = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  const CONTAINER_STAGES = Object.freeze({
    IDLE: 'idle',
    CONNECTING: 'connecting',
    PROBING: 'probing',
    RESTARTING: 'restarting',
    COMPLETED: 'completed',
    FAILED: 'failed'
  });

  const CONTAINER_ERROR_MESSAGES_AR = Object.freeze({
    CONTAINER_UNHEALTHY: 'إحدى الحاويات في حالة غير مستقرة أو فشل فحص الجاهزية الذاتي.',
    UNAUTHORIZED_OPERATOR: 'صلاحيات غير كافية: عمليات إدارة الحاويات مقتصرة على مسؤولي المنظومة المعتمدين.',
    SERVICE_RESTART_FAILED: 'تعذر إعادة تشغيل الحاوية المحددة. يرجى مراجعة سجلات التشغيل.',
    NETWORK_TIMEOUT: 'انتهت مهلة الاتصال بحاوية الخدمة المستهدفة.',
    GENERIC_ERROR: 'حدث خطأ غير متوقع أثناء معالجة عمليات الحاويات.'
  });

  class ContainerOpsClient {
    constructor(options = {}) {
      this.baseUrl = (options.baseUrl || '').replace(/\/$/, '');
      this.authTokenResolver = options.authTokenResolver || null;
      this.monitoringKey = options.monitoringKey || null;
      this.activeStage = CONTAINER_STAGES.IDLE;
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
     * Fetch status of all 5 microservice containers
     */
    async getContainersStatus() {
      this.setStage(CONTAINER_STAGES.CONNECTING);
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/containers/status`, {
        method: 'GET',
        headers
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        this.setStage(CONTAINER_STAGES.FAILED, { error: errData.error });
        throw this.normalizeError(res.status, errData);
      }

      const data = await res.json();
      this.setStage(CONTAINER_STAGES.IDLE);
      return data;
    }

    /**
     * Run live health probes across all containers
     */
    async probeAllContainers() {
      this.setStage(CONTAINER_STAGES.PROBING);
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/containers/probe`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ timestamp: new Date().toISOString() })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.setStage(CONTAINER_STAGES.FAILED, { error: data.error, message: data.message });
        throw this.normalizeError(res.status, data);
      }

      this.setStage(CONTAINER_STAGES.COMPLETED, { probes: data.probes });
      return data;
    }

    /**
     * Restart targeted container service
     */
    async restartService(serviceName) {
      this.setStage(CONTAINER_STAGES.RESTARTING, { service: serviceName });
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/containers/restart`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ service: serviceName })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.setStage(CONTAINER_STAGES.FAILED, { error: data.error, message: data.message });
        throw this.normalizeError(res.status, data);
      }

      this.setStage(CONTAINER_STAGES.COMPLETED, { service: serviceName, restarted: true });
      return data;
    }

    /**
     * Fetch container cluster telemetry and Prometheus metrics summary
     */
    async getTelemetry() {
      const headers = await this.getHeaders();
      const res = await fetch(`${this.baseUrl}/api/containers/telemetry`, {
        method: 'GET',
        headers
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw this.normalizeError(res.status, errData);
      }

      return await res.json();
    }

    normalizeError(statusCode, errData = {}) {
      const code = errData.error || (statusCode === 403 ? 'UNAUTHORIZED_OPERATOR' : 'GENERIC_ERROR');
      const messageAr = CONTAINER_ERROR_MESSAGES_AR[code] || errData.message || CONTAINER_ERROR_MESSAGES_AR.GENERIC_ERROR;

      const error = new Error(errData.message || messageAr);
      error.code = code;
      error.statusCode = statusCode;
      error.messageAr = messageAr;
      return error;
    }
  }

  const exported = ContainerOpsClient;
  exported.ContainerOpsClient = ContainerOpsClient;
  exported.CONTAINER_STAGES = CONTAINER_STAGES;
  exported.CONTAINER_ERROR_MESSAGES_AR = CONTAINER_ERROR_MESSAGES_AR;

  return exported;
});
