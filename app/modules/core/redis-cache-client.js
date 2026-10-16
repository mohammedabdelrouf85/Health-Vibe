/**
 * Health Vibe AI - Non-Sensitive Redis Caching Operations Client SDK
 *
 * Implements client-side controls for:
 * 1. Real-time cache metrics inspection (Hit ratio, cached entries, memory usage, Redis status).
 * 2. On-demand catalog pre-warming (Clinics, Specialties, Catalogs, Translations).
 * 3. Granular domain-level cache invalidation (purge specialties, clinics, translations).
 * 4. Micro-benchmark query latency tester (verifies sub-5ms SLA).
 * 5. Deterministic stage callbacks and localized Arabic error normalization.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RedisCacheClient = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  const CACHE_STAGES = Object.freeze({
    IDLE: 'idle',
    CONNECTING: 'connecting',
    WARMING: 'warming',
    INVALIDATING: 'invalidating',
    BENCHMARKING: 'benchmarking',
    COMPLETED: 'completed',
    FAILED: 'failed'
  });

  const CACHE_ERROR_MESSAGES_AR = Object.freeze({
    CACHE_OFFLINE: 'خادم التخزين المؤقت Redis غير متاح حالياً. تم التحويل إلى الذاكرة المحلية الاحتياطية.',
    UNAUTHORIZED_OPERATOR: 'صلاحيات غير كافية: عمليات إدارة وتفريغ الذاكرة المؤقتة مقتصرة على المشغلين المعتمدين.',
    SENSITIVE_DATA_CACHE_VIOLATION: 'تم حظر محاولة تخزين بيانات سريرية أو شخصية حساسة وفق معايير HIPAA وقانون 151 لسنة 2020.',
    INVALIDATION_FAILED: 'فشلت عملية إبطال ومسح الذاكرة المؤقتة للنطاق المحدد.',
    WARMUP_FAILED: 'تعذر التحميل المسبق وتدفئة الذاكرة المؤقتة للكتالوجات.',
    BENCHMARK_FAILED: 'فشل اختبار سرعة استجابة الذاكرة المؤقتة.',
    NETWORK_TIMEOUT: 'انتهت مهلة الاتصال بخادم التخزين المؤقت.',
    GENERIC_ERROR: 'حدث خطأ غير متوقع أثناء معالجة عمليات التخزين المؤقت.'
  });

  class RedisCacheClient {
    constructor(options = {}) {
      this.baseUrl = (options.baseUrl || '').replace(/\/$/, '');
      this.authTokenResolver = options.authTokenResolver || null;
      this.monitoringKey = options.monitoringKey || null;
      this.activeStage = CACHE_STAGES.IDLE;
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
     * Fetch real-time cache metrics and telemetry
     */
    async getCacheMetrics() {
      this.setStage(CACHE_STAGES.CONNECTING);
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/cache/metrics`, {
        method: 'GET',
        headers
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        this.setStage(CACHE_STAGES.FAILED, { error: errData.error });
        throw this.normalizeError(res.status, errData);
      }

      const data = await res.json();
      this.setStage(CACHE_STAGES.IDLE);
      return data;
    }

    /**
     * Pre-warm catalogs into cache
     */
    async warmupCatalogs(domains = ['specialties', 'catalogs', 'translations', 'clinics']) {
      this.setStage(CACHE_STAGES.WARMING, { domains });
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/cache/warmup`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ domains })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.setStage(CACHE_STAGES.FAILED, { error: data.error, message: data.message });
        throw this.normalizeError(res.status, data);
      }

      this.setStage(CACHE_STAGES.COMPLETED, { warmed: true, count: data.warmedCount });
      return data;
    }

    /**
     * Invalidate specific domain cache or all domains
     */
    async invalidateDomain(domain = 'all') {
      this.setStage(CACHE_STAGES.INVALIDATING, { domain });
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/cache/invalidate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ domain })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.setStage(CACHE_STAGES.FAILED, { error: data.error, message: data.message });
        throw this.normalizeError(res.status, data);
      }

      this.setStage(CACHE_STAGES.COMPLETED, { invalidated: true, domain });
      return data;
    }

    /**
     * Run cache sub-5ms latency benchmark
     */
    async runCacheBenchmark(iterations = 50) {
      this.setStage(CACHE_STAGES.BENCHMARKING, { iterations });
      const headers = await this.getHeaders();

      const res = await fetch(`${this.baseUrl}/api/cache/benchmark`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ iterations })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.setStage(CACHE_STAGES.FAILED, { error: data.error, message: data.message });
        throw this.normalizeError(res.status, data);
      }

      this.setStage(CACHE_STAGES.COMPLETED, { benchmark: data });
      return data;
    }

    normalizeError(statusCode, errData = {}) {
      const code = errData.error || (
        statusCode === 403 ? 'UNAUTHORIZED_OPERATOR' :
        statusCode === 400 && String(errData.message).includes('SENSITIVE_DATA') ? 'SENSITIVE_DATA_CACHE_VIOLATION' :
        'GENERIC_ERROR'
      );
      const messageAr = CACHE_ERROR_MESSAGES_AR[code] || errData.message || CACHE_ERROR_MESSAGES_AR.GENERIC_ERROR;

      const error = new Error(errData.message || messageAr);
      error.code = code;
      error.statusCode = statusCode;
      error.messageAr = messageAr;
      return error;
    }
  }

  const exported = RedisCacheClient;
  exported.RedisCacheClient = RedisCacheClient;
  exported.CACHE_STAGES = CACHE_STAGES;
  exported.CACHE_ERROR_MESSAGES_AR = CACHE_ERROR_MESSAGES_AR;

  return exported;
});
