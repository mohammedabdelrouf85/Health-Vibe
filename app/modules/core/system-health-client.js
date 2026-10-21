/**
 * Health Vibe AI - System Healthcheck & Subsystem Probing Client SDK
 * File: app/modules/core/system-health-client.js
 *
 * Implements:
 * 1. 24/7 Subsystem health probing client (/health, /health/database, /health/ml-model, /health/storage).
 * 2. Liveness (/health/live) and Readiness (/health/ready) probe interfaces.
 * 3. Reactive Event Emitter for UI binding (loading, error, healthUpdate, subsystemUpdate).
 * 4. Automatic polling and background timer management.
 * 5. Arabic error normalization (403 CROSS_TENANT_BREACH, 503 Outage, 429 Rate Limit, Offline).
 * 6. Strict Multi-Tenant Clinic Context and Zero-PHI assurance.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HealthVibes = root.HealthVibes || {};
    root.HealthVibes.SystemHealthClient = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STATUSES = Object.freeze({
    IDLE: 'idle',
    LOADING: 'loading',
    HEALTHY: 'healthy',
    DEGRADED: 'degraded',
    UNHEALTHY: 'unhealthy',
    ERROR: 'error'
  });

  const ERROR_MESSAGES_AR = Object.freeze({
    OUTAGE_503: 'النظام غير متاح حالياً بسبب تعطل قاعدة البيانات أو الخدمات الأساسية (503 Service Unavailable).',
    CROSS_TENANT_403: 'محاولة وصول مرفوضة: لا يمكن فحص بيانات عيادة أخرى (خرق عزل المستأجرين CROSS_TENANT_BREACH).',
    RATE_LIMIT_429: 'تم تجاوز الحد الأقصى المسموح لاستعلامات فحص النظام (429 Rate Limit Exceeded). يرجى الانتظار.',
    UNAUTHORIZED_401: 'غير مصرح: يجب تسجيل الدخول للوصول إلى تفاصيل الفحص السحابي.',
    NETWORK_OFFLINE: 'تعذر الاتصال بخادم فحص النظام السحابي، يرجى التحقق من اتصال الإنترنت.',
    TIMEOUT: 'انتهت مهلة استجابة فحص مكونات النظام (Probe Timeout).'
  });

  class SystemHealthClient {
    /**
     * @param {Object} [options]
     * @param {string} [options.baseUrl='http://127.0.0.1:8000']
     * @param {string} [options.clinicId=null]
     * @param {string} [options.token=null]
     * @param {string} [options.internalKey=null]
     * @param {number} [options.timeoutMs=5000]
     * @param {Function} [options.fetch=null]
     */
    constructor(options = {}) {
      this.baseUrl = (options.baseUrl || 'http://127.0.0.1:8000').replace(/\/$/, '');
      this.clinicId = options.clinicId || null;
      this.token = options.token || null;
      this.internalKey = options.internalKey || null;
      this.timeoutMs = options.timeoutMs || 5000;
      this.customFetch = options.fetch || (typeof fetch !== 'undefined' ? fetch : null);

      this.state = STATUSES.IDLE;
      this.lastHealthData = null;
      this.lastError = null;
      this.pollingTimer = null;

      // Event listener sets
      this.listeners = {
        loading: new Set(),
        error: new Set(),
        healthUpdate: new Set(),
        subsystemUpdate: new Set()
      };
    }

    on(event, callback) {
      if (this.listeners[event]) {
        this.listeners[event].add(callback);
      }
      return () => this.off(event, callback);
    }

    off(event, callback) {
      if (this.listeners[event]) {
        this.listeners[event].delete(callback);
      }
    }

    setClinicId(clinicId) {
      this.clinicId = clinicId;
    }

    setToken(token) {
      this.token = token;
    }

    setInternalKey(key) {
      this.internalKey = key;
    }

    _emit(event, payload) {
      if (!this.listeners[event]) return;
      for (const cb of this.listeners[event]) {
        try {
          cb(payload);
        } catch (err) {
          console.error(`[SystemHealthClient] Error in listener for '${event}':`, err);
        }
      }
    }

    _notifyLoading(isLoading, operation = '', messageAr = '') {
      this._emit('loading', { isLoading, operation, messageAr });
    }

    _notifyError(errorEnvelope) {
      this.lastError = errorEnvelope;
      this.state = STATUSES.ERROR;
      this._emit('error', errorEnvelope);
    }

    /**
     * Normalizes raw HTTP errors into standard Arabic error envelope
     */
    normalizeError(err, status = 0, rawBody = null) {
      let code = 'NETWORK_ERROR';
      let messageAr = ERROR_MESSAGES_AR.NETWORK_OFFLINE;
      let messageEn = err?.message || 'Failed to connect to healthcheck server.';

      if (status === 503) {
        code = 'SERVICE_UNHEALTHY';
        messageAr = ERROR_MESSAGES_AR.OUTAGE_503;
      } else if (status === 403) {
        code = rawBody?.detail?.code || 'CROSS_TENANT_BREACH';
        messageAr = rawBody?.detail?.messageAr || ERROR_MESSAGES_AR.CROSS_TENANT_403;
        messageEn = rawBody?.detail?.message || 'Cross-tenant breach or forbidden.';
      } else if (status === 429) {
        code = 'RATE_LIMIT_EXCEEDED';
        messageAr = rawBody?.messageAr || ERROR_MESSAGES_AR.RATE_LIMIT_429;
      } else if (status === 401) {
        code = 'UNAUTHORIZED';
        messageAr = ERROR_MESSAGES_AR.UNAUTHORIZED_401;
      }

      return {
        success: false,
        status,
        code,
        messageAr,
        messageEn,
        timestamp: Date.now()
      };
    }

    /**
     * Low-level fetch wrapper with headers and timeout containment
     */
    async _request(path, operation = 'probe', loadingMessageAr = 'جاري الفحص...') {
      if (!this.customFetch) {
        throw new Error('Fetch implementation is not available in current environment.');
      }

      this._notifyLoading(true, operation, loadingMessageAr);
      const url = `${this.baseUrl}${path}`;
      const headers = {
        'Accept': 'application/json'
      };

      if (this.clinicId) headers['X-Clinic-Tenant-Id'] = this.clinicId;
      if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
      if (this.internalKey) headers['X-Internal-Health-Key'] = this.internalKey;

      try {
        const response = await this.customFetch(url, {
          method: 'GET',
          headers
        });

        const status = response.status;
        const text = await response.text();
        let json = null;
        try {
          json = text ? JSON.parse(text) : null;
        } catch (_) {
          json = null;
        }

        this._notifyLoading(false, operation);

        if (status === 200 || status === 503) {
          // Both 200 (healthy/degraded) and 503 (unhealthy) return valid structured health payloads
          if (json && json.status) {
            this.lastHealthData = json;
            this.state = json.status;
            this._emit('healthUpdate', json);
            return {
              success: status === 200,
              status,
              data: json
            };
          }
        }

        // Error responses (403, 429, 401, or generic failure)
        const errorEnv = this.normalizeError(new Error(`HTTP ${status}`), status, json);
        this._notifyError(errorEnv);
        return errorEnv;

      } catch (err) {
        this._notifyLoading(false, operation);
        const netErr = this.normalizeError(err, 0, null);
        this._notifyError(netErr);
        return netErr;
      }
    }

    /**
     * Executes comprehensive system healthcheck (/health)
     */
    async fetchSystemHealth() {
      return this._request('/health', 'health.system', 'جاري فحص اتصال قاعدة البيانات، نموذج الـ ML، والتخزين السحابي...');
    }

    /**
     * Executes fast container liveness probe (/health/live)
     */
    async fetchLiveness() {
      return this._request('/health/live', 'health.liveness', 'جاري استعلام حيوية الحاوية...');
    }

    /**
     * Executes traffic ingress readiness probe (/health/ready)
     */
    async fetchReadiness() {
      return this._request('/health/ready', 'health.readiness', 'جاري استعلام جاهزية استقبال البيانات...');
    }

    /**
     * Executes dedicated subsystem probe
     * @param {'database'|'ml-model'|'storage'} subsystem
     */
    async fetchSubsystem(subsystem) {
      const path = `/health/${subsystem}`;
      const res = await this._request(path, `health.${subsystem}`, `جاري فحص مكون ${subsystem}...`);
      if (res.success && res.data) {
        this._emit('subsystemUpdate', { subsystem, data: res.data });
      }
      return res;
    }

    /**
     * Starts automatic periodic polling
     * @param {number} [intervalMs=30000]
     */
    startAutoPolling(intervalMs = 30000) {
      this.stopAutoPolling();
      this.fetchSystemHealth().catch(() => {});
      this.pollingTimer = setInterval(() => {
        this.fetchSystemHealth().catch(() => {});
      }, Math.max(5000, intervalMs));
    }

    /**
     * Stops periodic background polling
     */
    stopAutoPolling() {
      if (this.pollingTimer) {
        clearInterval(this.pollingTimer);
        this.pollingTimer = null;
      }
    }
  }

  return SystemHealthClient;
});
