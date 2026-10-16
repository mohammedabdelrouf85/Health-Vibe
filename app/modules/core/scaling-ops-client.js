/**
 * Health Vibe AI - Horizontal Scaling & Load Balancer Operations Client SDK
 *
 * Implements client-side controls for:
 * 1. Real-time cluster topology and replica inventory (Backend & ML Replicas, Ingress LB mode).
 * 2. On-demand dynamic replica scaling (Node.js API & FastAPI ML Engine).
 * 3. Zero-downtime rolling worker restart orchestration.
 * 4. High-concurrency traffic surge simulation and latency benchmarking.
 * 5. Deterministic stage callbacks and localized Arabic error normalization.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ScalingOpsClient = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  const SCALING_STAGES = Object.freeze({
    IDLE: 'idle',
    CONNECTING: 'connecting',
    SCALING: 'scaling',
    RESTARTING: 'restarting',
    BENCHMARKING: 'benchmarking',
    COMPLETED: 'completed',
    FAILED: 'failed'
  });

  const SCALING_ERROR_MESSAGES_AR = Object.freeze({
    CONCURRENCY_CAPACITY_EXCEEDED: 'تم تجاوز سعة المعالجة المتزامنة للخوادم. جاري توزيع الأحمال والتوسيع التلقائي.',
    UNAUTHORIZED_OPERATOR: 'صلاحيات غير كافية: عمليات إدارة موازن الأحمال والتوسع مقتصرة على مسؤولي المنظومة المعتمدين.',
    REPLICA_SCALE_FAILED: 'تعذر تعديل عدد النسخ المتماثلة للخدمة المحددة. يرجى مراجعة السجلات.',
    ROLLING_RESTART_FAILED: 'فشلت إعادة التدوير الدوارة للخوادم العاملة بالنمط المتتابع.',
    SURGE_BENCHMARK_FAILED: 'فشل اختبار الطفرة التزامنية. تعذر قياس زمن استجابة الحزم.',
    NETWORK_TIMEOUT: 'انتهت مهلة الاتصال بموازن الأحمال السحابي.',
    GENERIC_ERROR: 'حدث خطأ غير متوقع أثناء معالجة عمليات التوسع وموازنة الأحمال.'
  });

  class ScalingOpsClient {
    constructor(options = {}) {
      this.baseUrl = (options.baseUrl || '').replace(/\/$/, '');
      this.authTokenResolver = options.authTokenResolver || null;
      this.monitoringKey = options.monitoringKey || null;
      this.activeStage = SCALING_STAGES.IDLE;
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
     * Fetch real-time cluster replica scaling status
     */
    async getClusterScalingStatus() {
      this.setStage(SCALING_STAGES.CONNECTING);
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/scaling/status`, {
        method: 'GET',
        headers
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        this.setStage(SCALING_STAGES.FAILED, { error: errData.error });
        throw this.normalizeError(res.status, errData);
      }

      const data = await res.json();
      this.setStage(SCALING_STAGES.IDLE);
      return data;
    }

    /**
     * Scale service replicas dynamically
     */
    async scaleService(serviceName, replicasCount) {
      this.setStage(SCALING_STAGES.SCALING, { service: serviceName, replicas: replicasCount });
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/scaling/scale`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ service: serviceName, replicas: replicasCount })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.setStage(SCALING_STAGES.FAILED, { error: data.error, message: data.message });
        throw this.normalizeError(res.status, data);
      }

      this.setStage(SCALING_STAGES.COMPLETED, { service: serviceName, replicas: replicasCount, scaled: true });
      return data;
    }

    /**
     * Trigger zero-downtime rolling restart
     */
    async triggerRollingRestart(serviceName = 'backend-node') {
      this.setStage(SCALING_STAGES.RESTARTING, { service: serviceName });
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/scaling/rolling-restart`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ service: serviceName })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.setStage(SCALING_STAGES.FAILED, { error: data.error, message: data.message });
        throw this.normalizeError(res.status, data);
      }

      this.setStage(SCALING_STAGES.COMPLETED, { service: serviceName, restarted: true });
      return data;
    }

    /**
     * Run high-concurrency surge benchmark test
     */
    async simulateConcurrentSurge(concurrentUsers = 100, endpoint = '/api/health') {
      this.setStage(SCALING_STAGES.BENCHMARKING, { concurrentUsers, endpoint });
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/scaling/benchmark-surge`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ concurrentUsers, endpoint })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.setStage(SCALING_STAGES.FAILED, { error: data.error, message: data.message });
        throw this.normalizeError(res.status, data);
      }

      this.setStage(SCALING_STAGES.COMPLETED, { benchmark: data });
      return data;
    }

    normalizeError(statusCode, errData = {}) {
      const code = errData.error || (
        statusCode === 403 ? 'UNAUTHORIZED_OPERATOR' :
        statusCode === 429 ? 'CONCURRENCY_CAPACITY_EXCEEDED' :
        'GENERIC_ERROR'
      );
      const messageAr = SCALING_ERROR_MESSAGES_AR[code] || errData.message || SCALING_ERROR_MESSAGES_AR.GENERIC_ERROR;

      const error = new Error(errData.message || messageAr);
      error.code = code;
      error.statusCode = statusCode;
      error.messageAr = messageAr;
      return error;
    }
  }

  const exported = ScalingOpsClient;
  exported.ScalingOpsClient = ScalingOpsClient;
  exported.SCALING_STAGES = SCALING_STAGES;
  exported.SCALING_ERROR_MESSAGES_AR = SCALING_ERROR_MESSAGES_AR;

  return exported;
});
