/**
 * Health Vibe AI - Universal Headless API Client & Decoupled SDK
 * Version: 2.0.0 | Authoritative Engineering Standard
 * 
 * An isomorphic, zero-dependency client SDK for decoupled frontend applications:
 * - Next.js (App Router / Pages Router / SSR / CSR / Edge)
 * - React (SPA / Vite)
 * - Node.js microservices & CLI tools
 * - Mobile Web & React Native
 * 
 * Features:
 * - Zero DOM / browser lock-in: works seamlessly in SSR and Node environments.
 * - Server-Authoritative Zero-Trust compliance: handles JWT Bearer authentication.
 * - Pluggable Token Storage (Memory, LocalStorage, SecureStorage, Cookie adapter).
 * - Automatic Exponential Backoff Retry with Jitter for transient network faults.
 * - Standardized ApiResponse envelope and bilingual error normalization.
 * - Full parity with Health Vibe AI REST API contracts.
 */

(function (root, factory) {
  if (typeof module === 'object' && typeof module.exports === 'object') {
    module.exports = factory();
  } else if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else {
    root.HealthVibeClient = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * Default In-Memory Token Storage (SSR / Server-safe)
   */
  class MemoryTokenStorage {
    constructor() {
      this._token = null;
      this._refreshToken = null;
      this._user = null;
    }

    async getIdToken() {
      return this._token;
    }

    async setIdToken(token) {
      this._token = token || null;
    }

    async getRefreshToken() {
      return this._refreshToken;
    }

    async setRefreshToken(token) {
      this._refreshToken = token || null;
    }

    async getUser() {
      return this._user;
    }

    async setUser(user) {
      this._user = user ? JSON.parse(JSON.stringify(user)) : null;
    }

    async clear() {
      this._token = null;
      this._refreshToken = null;
      this._user = null;
    }
  }

  /**
   * Browser LocalStorage Token Storage (Optional adapter for Browser SPAs)
   */
  class LocalStorageTokenStorage {
    constructor(prefix = 'hv_auth_') {
      this.prefix = prefix;
    }

    _isAvailable() {
      return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
    }

    async getIdToken() {
      if (!this._isAvailable()) return null;
      try {
        return window.localStorage.getItem(this.prefix + 'id_token');
      } catch (e) {
        return null;
      }
    }

    async setIdToken(token) {
      if (!this._isAvailable()) return;
      try {
        if (token) {
          window.localStorage.setItem(this.prefix + 'id_token', token);
        } else {
          window.localStorage.removeItem(this.prefix + 'id_token');
        }
      } catch (e) {}
    }

    async getRefreshToken() {
      if (!this._isAvailable()) return null;
      try {
        return window.localStorage.getItem(this.prefix + 'refresh_token');
      } catch (e) {
        return null;
      }
    }

    async setRefreshToken(token) {
      if (!this._isAvailable()) return;
      try {
        if (token) {
          window.localStorage.setItem(this.prefix + 'refresh_token', token);
        } else {
          window.localStorage.removeItem(this.prefix + 'refresh_token');
        }
      } catch (e) {}
    }

    async getUser() {
      if (!this._isAvailable()) return null;
      try {
        const raw = window.localStorage.getItem(this.prefix + 'user');
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }

    async setUser(user) {
      if (!this._isAvailable()) return;
      try {
        if (user) {
          window.localStorage.setItem(this.prefix + 'user', JSON.stringify(user));
        } else {
          window.localStorage.removeItem(this.prefix + 'user');
        }
      } catch (e) {}
    }

    async clear() {
      if (!this._isAvailable()) return;
      try {
        window.localStorage.removeItem(this.prefix + 'id_token');
        window.localStorage.removeItem(this.prefix + 'refresh_token');
        window.localStorage.removeItem(this.prefix + 'user');
      } catch (e) {}
    }
  }

  /**
   * Standardized Response Envelope
   */
  class ApiResponse {
    constructor({ success, status, data = null, error = null, meta = {} }) {
      this.success = Boolean(success);
      this.status = Number(status) || (this.success ? 200 : 500);
      this.data = data;
      this.error = error;
      this.meta = {
        timestamp: new Date().toISOString(),
        ...meta
      };
    }

    static ok(data, status = 200, meta = {}) {
      return new ApiResponse({ success: true, status, data, error: null, meta });
    }

    static fail(error, status = 400, meta = {}) {
      const normalizedError = typeof error === 'string'
        ? { code: 'CLIENT_ERROR', message: error, messageAr: error }
        : {
            code: error?.code || 'UNKNOWN_ERROR',
            message: error?.message || 'An unexpected error occurred',
            messageAr: error?.messageAr || error?.message || 'حدث خطأ غير متوقع',
            details: error?.details || null
          };
      return new ApiResponse({ success: false, status, data: null, error: normalizedError, meta });
    }
  }

  /**
   * Helper: Wait with promise
   */
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  /**
   * Universal HTTP Transport with Timeout, Backoff & Error Normalization
   */
  class HttpTransport {
    constructor(config) {
      this.baseUrl = (config.baseUrl || '').replace(/\/+$/, '');
      this.timeoutMs = Number(config.timeoutMs) || 15000;
      this.maxRetries = Number(config.maxRetries) >= 0 ? Number(config.maxRetries) : 2;
      this.retryDelayMs = Number(config.retryDelayMs) || 300;
      this.storage = config.storage || new MemoryTokenStorage();
      this.clientPlatform = config.clientPlatform || 'HealthVibe_Web_Decoupled_SDK/2.0';
      this.customFetch = config.fetch || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);
      this.onUnauthorized = typeof config.onUnauthorized === 'function' ? config.onUnauthorized : null;
      this.appCheckTokenProvider = typeof config.appCheckTokenProvider === 'function' ? config.appCheckTokenProvider : null;

      if (!this.customFetch) {
        throw new Error('HealthVibeClient: No fetch implementation available. Pass custom fetch in configuration.');
      }
    }

    async _buildHeaders(customHeaders = {}, requiresAuth = true) {
      const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-Client-Platform': this.clientPlatform,
        ...customHeaders
      };

      if (requiresAuth) {
        const token = await this.storage.getIdToken();
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
      }

      if (this.appCheckTokenProvider) {
        try {
          const appCheckToken = await this.appCheckTokenProvider();
          if (appCheckToken) {
            headers['X-Firebase-AppCheck'] = appCheckToken;
          }
        } catch (e) {
          // Non-blocking app-check header resolution failure
        }
      }

      return headers;
    }

    _isRetryable(status, error) {
      if (error && (error.name === 'AbortError' || error.name === 'TimeoutError' || error.code === 'ECONNRESET')) {
        return true;
      }
      return status === 502 || status === 503 || status === 504 || status === 408;
    }

    async request(endpoint, options = {}) {
      const {
        method = 'GET',
        body = null,
        headers: customHeaders = {},
        requiresAuth = true,
        query = null,
        retries = this.maxRetries
      } = options;

      let url = endpoint.startsWith('http') ? endpoint : `${this.baseUrl}${endpoint}`;
      if (query && Object.keys(query).length > 0) {
        const searchParams = new URLSearchParams();
        Object.entries(query).forEach(([k, v]) => {
          if (v !== undefined && v !== null && v !== '') {
            searchParams.append(k, String(v));
          }
        });
        const qs = searchParams.toString();
        if (qs) {
          url += (url.includes('?') ? '&' : '?') + qs;
        }
      }

      let attempt = 0;
      let lastError = null;

      while (attempt <= retries) {
        const headers = await this._buildHeaders(customHeaders, requiresAuth);
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timerId = controller ? setTimeout(() => controller.abort(), this.timeoutMs) : null;

        try {
          const fetchOptions = {
            method,
            headers,
            signal: controller ? controller.signal : undefined
          };

          if (body && method !== 'GET' && method !== 'HEAD') {
            fetchOptions.body = typeof body === 'string' ? body : JSON.stringify(body);
          }

          const response = await this.customFetch(url, fetchOptions);
          if (timerId) clearTimeout(timerId);

          const status = response.status;
          let responseData = null;
          const contentType = response.headers?.get ? response.headers.get('content-type') : '';

          if (contentType && contentType.includes('application/json')) {
            try {
              responseData = await response.json();
            } catch (parseErr) {
              responseData = null;
            }
          } else {
            try {
              const text = await response.text();
              responseData = text ? { raw: text } : null;
            } catch (e) {
              responseData = null;
            }
          }

          if (status === 401) {
            if (this.onUnauthorized) {
              try {
                await this.onUnauthorized();
              } catch (e) {}
            }
            return ApiResponse.fail({
              code: 'UNAUTHORIZED',
              message: responseData?.error || 'Authentication required or session expired',
              messageAr: 'انتهت صلاحية الجلسة أو يلزم تسجيل الدخول مجدداً'
            }, 401);
          }

          if (status >= 200 && status < 300) {
            return ApiResponse.ok(responseData, status);
          }

          // Check if error is retryable
          if (this._isRetryable(status, null) && attempt < retries) {
            attempt++;
            const backoff = this.retryDelayMs * Math.pow(2, attempt - 1) + Math.random() * 50;
            await delay(backoff);
            continue;
          }

          const errorCode = responseData?.code || responseData?.errorCode || `HTTP_${status}`;
          const errorMessage = responseData?.message || responseData?.error || response.statusText || 'Server error';
          const errorMessageAr = responseData?.messageAr || errorMessage;

          return ApiResponse.fail({
            code: errorCode,
            message: errorMessage,
            messageAr: errorMessageAr,
            details: responseData
          }, status);

        } catch (netErr) {
          if (timerId) clearTimeout(timerId);
          lastError = netErr;

          const isTimeout = netErr.name === 'AbortError' || netErr.name === 'TimeoutError';
          if (this._isRetryable(isTimeout ? 408 : 0, netErr) && attempt < retries) {
            attempt++;
            const backoff = this.retryDelayMs * Math.pow(2, attempt - 1) + Math.random() * 50;
            await delay(backoff);
            continue;
          }

          if (isTimeout) {
            return ApiResponse.fail({
              code: 'REQUEST_TIMEOUT',
              message: `Request timed out after ${this.timeoutMs}ms`,
              messageAr: 'استغرقت الاستجابة وقتاً أطول من المتوقع، يرجى التحقق من اتصالك'
            }, 408);
          }

          return ApiResponse.fail({
            code: 'NETWORK_ERROR',
            message: netErr.message || 'Network communication failed',
            messageAr: 'فشل الاتصال بالخادم، يرجى التأكد من اتصال الإنترنت'
          }, 0);
        }
      }

      return ApiResponse.fail(lastError || 'Max retries exceeded', 500);
    }
  }

  // =========================================================================
  // DOMAIN SERVICES
  // =========================================================================

  /**
   * Authentication & Session Service
   */
  class AuthService {
    constructor(transport, storage) {
      this.transport = transport;
      this.storage = storage;
    }

    async getStoredUser() {
      return await this.storage.getUser();
    }

    async isAuthenticated() {
      const token = await this.storage.getIdToken();
      return Boolean(token && token.trim().length > 0);
    }

    async setSession({ idToken, refreshToken = null, user = null }) {
      await this.storage.setIdToken(idToken);
      if (refreshToken) await this.storage.setRefreshToken(refreshToken);
      if (user) await this.storage.setUser(user);
    }

    async clearSession() {
      await this.storage.clear();
    }

    async getProfile() {
      const res = await this.transport.request('/api/auth/profile', {
        method: 'GET',
        requiresAuth: true
      });
      if (res.success && res.data) {
        if (res.data.serverVerifiedRole && !res.data.role) {
          res.data.role = res.data.serverVerifiedRole;
        }
        await this.storage.setUser(res.data);
      }
      return res;
    }

    async login({ email, password }) {
      const res = await this.transport.request('/api/auth/login', {
        method: 'POST',
        body: { email, password },
        requiresAuth: false
      });
      if (res.success && res.data?.token) {
        await this.setSession({
          idToken: res.data.token,
          refreshToken: res.data.refreshToken || null,
          user: res.data.user || null
        });
      }
      return res;
    }

    async register({ email, password, name, phone = '', role = 'patient' }) {
      const res = await this.transport.request('/api/auth/register', {
        method: 'POST',
        body: { email, password, name, phone, role },
        requiresAuth: false
      });
      if (res.success && res.data?.token) {
        await this.setSession({
          idToken: res.data.token,
          refreshToken: res.data.refreshToken || null,
          user: res.data.user || null
        });
      }
      return res;
    }

    async logout() {
      try {
        await this.transport.request('/api/auth/logout', {
          method: 'POST',
          requiresAuth: true
        });
      } catch (e) {
        // Safe clear even if network fails
      } finally {
        await this.clearSession();
      }
      return ApiResponse.ok({ message: 'Logged out successfully' });
    }

    async requestPasswordReset(email) {
      return await this.transport.request('/api/auth/password-reset', {
        method: 'POST',
        body: { email },
        requiresAuth: false
      });
    }

    async syncRole() {
      return await this.transport.request('/api/user/sync-role', {
        method: 'POST',
        requiresAuth: true
      });
    }
  }

  /**
   * Respiratory Assessment & Clinical Triage Service
   */
  class AssessmentService {
    constructor(transport) {
      this.transport = transport;
    }

    async submitAssessment(payload) {
      return await this.transport.request('/api/assessment/new', {
        method: 'POST',
        body: payload,
        requiresAuth: true
      });
    }

    async getLatest(patientId) {
      return await this.transport.request(`/api/patient/${encodeURIComponent(patientId)}/assessments/latest`, {
        method: 'GET',
        requiresAuth: true
      });
    }

    async getHistory(patientId, query = {}) {
      return await this.transport.request(`/api/patient/${encodeURIComponent(patientId)}/assessments/history`, {
        method: 'GET',
        query,
        requiresAuth: true
      });
    }

    async compareAssessments(patientId, query = {}) {
      return await this.transport.request(`/api/patient/${encodeURIComponent(patientId)}/assessments/compare`, {
        method: 'GET',
        query,
        requiresAuth: true
      });
    }

    async getMedicalSummary(patientId) {
      return await this.transport.request(`/api/patient/${encodeURIComponent(patientId)}/medical-summary`, {
        method: 'GET',
        requiresAuth: true
      });
    }
  }

  /**
   * Cases & Clinical Queue Service (Doctor & Clinic Triage)
   */
  class CasesService {
    constructor(transport) {
      this.transport = transport;
    }

    async listCases(query = {}) {
      return await this.transport.request('/api/cases', {
        method: 'GET',
        query,
        requiresAuth: true
      });
    }

    async getCaseDetails(caseId) {
      return await this.transport.request(`/api/cases/${encodeURIComponent(caseId)}`, {
        method: 'GET',
        requiresAuth: true
      });
    }

    async updateCaseStatus(caseId, { status, note = '', escalationReason = null }) {
      return await this.transport.request(`/api/cases/${encodeURIComponent(caseId)}/status`, {
        method: 'POST',
        body: { status, note, escalationReason },
        requiresAuth: true
      });
    }

    async assignDoctor({ caseId, doctorId, doctorName, clinicId = null }) {
      return await this.transport.request('/api/admin/assign-case', {
        method: 'POST',
        body: { caseId, doctorId, doctorName, clinicId },
        requiresAuth: true
      });
    }

    async reviewCase(caseId, reviewPayload) {
      return await this.transport.request('/api/doctor/review-case', {
        method: 'POST',
        body: { caseId, ...reviewPayload },
        requiresAuth: true
      });
    }
  }

  /**
   * Appointments & Scheduling Service
   */
  class AppointmentsService {
    constructor(transport) {
      this.transport = transport;
    }

    async getAvailableSlots(query = {}) {
      return await this.transport.request('/api/appointments/available-slots', {
        method: 'GET',
        query,
        requiresAuth: true
      });
    }

    async bookAppointment({ doctorId, slotTime, clinicId, reason = '', consultationType = 'in_clinic' }) {
      return await this.transport.request('/api/appointments/book', {
        method: 'POST',
        body: { doctorId, slotTime, clinicId, reason, consultationType },
        requiresAuth: true
      });
    }

    async cancelAppointment(appointmentId, reason = '') {
      return await this.transport.request('/api/appointments/cancel', {
        method: 'POST',
        body: { appointmentId, reason },
        requiresAuth: true
      });
    }

    async rescheduleAppointment(appointmentId, newSlotTime) {
      return await this.transport.request('/api/appointments/reschedule', {
        method: 'POST',
        body: { appointmentId, newSlotTime },
        requiresAuth: true
      });
    }
  }

  /**
   * Certified Reports & Verification Service
   */
  class ReportsService {
    constructor(transport) {
      this.transport = transport;
    }

    async getDoctorIdentity(caseId) {
      return await this.transport.request(`/api/reports/${encodeURIComponent(caseId)}/doctor-identity`, {
        method: 'GET',
        requiresAuth: true
      });
    }

    async verifyReport(refOrId) {
      return await this.transport.request(`/api/reports/verify/${encodeURIComponent(refOrId)}`, {
        method: 'GET',
        requiresAuth: false
      });
    }
  }

  /**
   * Notifications & User Preferences Service
   */
  class NotificationsService {
    constructor(transport) {
      this.transport = transport;
    }

    async getPreferences() {
      return await this.transport.request('/api/notifications/preferences', {
        method: 'GET',
        requiresAuth: true
      });
    }

    async updatePreferences(preferences) {
      return await this.transport.request('/api/notifications/preferences', {
        method: 'POST',
        body: preferences,
        requiresAuth: true
      });
    }

    async getHistory(query = {}) {
      return await this.transport.request('/api/notifications/history', {
        method: 'GET',
        query,
        requiresAuth: true
      });
    }

    async subscribePush(subscription) {
      return await this.transport.request('/api/notifications/push-subscription', {
        method: 'POST',
        body: { subscription },
        requiresAuth: true
      });
    }
  }

  /**
   * Telehealth & Video Consultation Service
   */
  class TelehealthService {
    constructor(transport) {
      this.transport = transport;
    }

    async getSessionToken(sessionId) {
      return await this.transport.request(`/api/telehealth/session/${encodeURIComponent(sessionId)}/token`, {
        method: 'POST',
        requiresAuth: true
      });
    }

    async recordConsent(sessionId, consentData) {
      return await this.transport.request(`/api/telehealth/session/${encodeURIComponent(sessionId)}/consent`, {
        method: 'POST',
        body: consentData,
        requiresAuth: true
      });
    }
  }

  /**
   * Administrative KPI & Telemetry Service
   */
  class KpiService {
    constructor(transport) {
      this.transport = transport;
    }

    async getMetrics(query = {}) {
      return await this.transport.request('/api/kpi/metrics', {
        method: 'GET',
        query,
        requiresAuth: true
      });
    }

    async getUnusualAccessMetrics() {
      return await this.transport.request('/api/admin/security/unusual-access/metrics', {
        method: 'GET',
        requiresAuth: true
      });
    }
  }

  // =========================================================================
  // MAIN HEALTH VIBE CLIENT FACADE
  // =========================================================================

  class HealthVibeClient {
    /**
     * @param {object} config
     * @param {string} [config.baseUrl] API Base URL (e.g. 'https://healthvibe.ai' or 'http://localhost:4000')
     * @param {number} [config.timeoutMs] Network timeout in ms (default: 15000)
     * @param {number} [config.maxRetries] Max exponential retry attempts (default: 2)
     * @param {object} [config.storage] Pluggable token storage implementation
     * @param {string} [config.clientPlatform] Custom client identification header
     * @param {Function} [config.fetch] Custom fetch implementation
     * @param {Function} [config.onUnauthorized] Callback when a 401 is received
     * @param {Function} [config.appCheckTokenProvider] Optional AppCheck token provider
     */
    constructor(config = {}) {
      this.config = Object.freeze({ ...config });
      this.storage = config.storage || new MemoryTokenStorage();
      this.transport = new HttpTransport({
        ...config,
        storage: this.storage
      });

      // Domain service bindings
      this.auth = new AuthService(this.transport, this.storage);
      this.assessments = new AssessmentService(this.transport);
      this.cases = new CasesService(this.transport);
      this.appointments = new AppointmentsService(this.transport);
      this.reports = new ReportsService(this.transport);
      this.notifications = new NotificationsService(this.transport);
      this.telehealth = new TelehealthService(this.transport);
      this.kpi = new KpiService(this.transport);
    }

    /**
     * Raw request escape hatch for custom endpoints
     */
    async request(endpoint, options = {}) {
      return await this.transport.request(endpoint, options);
    }

    static create(config = {}) {
      return new HealthVibeClient(config);
    }

    static get MemoryTokenStorage() {
      return MemoryTokenStorage;
    }

    static get LocalStorageTokenStorage() {
      return LocalStorageTokenStorage;
    }

    static get EncryptedTokenStorage() {
      try {
        const sec = typeof require !== 'undefined' ? require('./security-vault') : (typeof globalThis !== 'undefined' ? globalThis.HealthVibeSecurity : null);
        return sec?.EncryptedTokenStorage || null;
      } catch (e) {
        return null;
      }
    }

    static get CryptoEngine() {
      try {
        const sec = typeof require !== 'undefined' ? require('./security-vault') : (typeof globalThis !== 'undefined' ? globalThis.HealthVibeSecurity : null);
        return sec?.CryptoEngine || null;
      } catch (e) {
        return null;
      }
    }

    static get TenantIsolationGuard() {
      try {
        const sec = typeof require !== 'undefined' ? require('./security-vault') : (typeof globalThis !== 'undefined' ? globalThis.HealthVibeSecurity : null);
        return sec?.TenantIsolationGuard || null;
      } catch (e) {
        return null;
      }
    }

    static get ApiResponse() {
      return ApiResponse;
    }
  }

  return HealthVibeClient;
});
