/**
 * Health Vibe AI - Developer Workbench Client SDK
 * Technical Documentation & Scaffolding Client SDK
 *
 * Responsibilities:
 * 1. Resilient API integration with /api/dev/* endpoints.
 * 2. Reactive State Machine (IDLE, CHECKING_ENV, TRAINING_MODEL, SCAFFOLDING_MODULE, RUNNING_AUDIT, ERROR).
 * 3. In-flight request cancellation via AbortController & configurable timeout protection.
 * 4. Exponential backoff retry logic with jitter on transient failures.
 * 5. Pre-flight Zero-PHI client-side validation (Egyptian Data Protection Law 151/2020).
 * 6. Normalized bilingual error mapping (Arabic & English).
 */

'use strict';

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DevWorkbenchClient = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  const WORKBENCH_STATES = Object.freeze({
    IDLE: 'IDLE',
    CHECKING_ENV: 'CHECKING_ENV',
    TRAINING_MODEL: 'TRAINING_MODEL',
    SCAFFOLDING_MODULE: 'SCAFFOLDING_MODULE',
    RUNNING_AUDIT: 'RUNNING_AUDIT',
    SUCCESS: 'SUCCESS',
    ERROR: 'ERROR'
  });

  const LOCALIZED_ERROR_MAP = Object.freeze({
    NETWORK_ERROR: {
      ar: 'تعذر الاتصال بخادم التطوير المحلي. يرجى التحقق من تشغيل الخادم.',
      en: 'Failed to connect to local developer server. Please ensure the server is running.'
    },
    TIMEOUT_ERROR: {
      ar: 'انتهت مهلة انتظار استجابة الخادم. العملية استغرقت وقتاً أطول من المتوقع.',
      en: 'Server request timed out. Operation took longer than expected.'
    },
    ABORTED: {
      ar: 'تم إلغاء الطلب من قبل المستخدم.',
      en: 'Request was cancelled by the user.'
    },
    ZERO_PHI_VIOLATION: {
      ar: 'انتهاك خصوصية البيانات الطبية (قانون 151/2020): تم رصد بيانات هوية أو أرقام هواتف.',
      en: 'Statutory Zero-PHI Violation (Law 151/2020): National ID or phone numbers detected.'
    },
    DEVELOPER_ROLE_UNAUTHORIZED: {
      ar: 'صلاحيات المطور غير كافية لتوليد وحدات سريرية معتمدة.',
      en: 'Developer role has insufficient privileges to scaffold approved clinical modules.'
    },
    INVALID_MODULE_SPEC: {
      ar: 'المواصفات الفنية للوحدة المرضية غير مكتملة أو تحتوي على صيغة غير صالحة.',
      en: 'Clinical module technical specification is invalid or contains malformed fields.'
    },
    DEFAULT: {
      ar: 'حدث خطأ غير متوقع أثناء تنفيذ العملية البرمجية.',
      en: 'An unexpected error occurred during developer operation execution.'
    }
  });

  // Client-side Zero-PHI regular expressions
  const CLIENT_PHI_PATTERNS = Object.freeze({
    nationalId: /\b[23](?:[ -]?\d){13}\b/,
    egyptPhone: /\b(?:\+?20|0)?1[0125][ -]?\d{4}[ -]?\d{4}\b/
  });

  class DevWorkbenchApiError extends Error {
    constructor({ code = 'UNKNOWN_ERROR', message, status = 500, details = null, requestId = null }) {
      super(message || code);
      this.name = 'DevWorkbenchApiError';
      this.code = code;
      this.status = status;
      this.details = details;
      this.requestId = requestId;
      this.localizedMessage = LOCALIZED_ERROR_MAP[code] || {
        ar: message || LOCALIZED_ERROR_MAP.DEFAULT.ar,
        en: message || LOCALIZED_ERROR_MAP.DEFAULT.en
      };
      this.timestamp = new Date().toISOString();
    }
  }

  class DevWorkbenchClient {
    constructor(options = {}) {
      this.apiBaseUrl = (options.apiBaseUrl || '').replace(/\/$/, '');
      this.defaultTimeoutMs = typeof options.timeoutMs === 'number' ? options.timeoutMs : 15000;
      this.maxRetries = typeof options.maxRetries === 'number' ? options.maxRetries : 2;
      this.customFetch = options.fetch || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);
      this.callerRole = options.callerRole || 'clinical_admin';
      this.callerClinicId = options.callerClinicId || 'clinic_default';

      this._state = WORKBENCH_STATES.IDLE;
      this._subscribers = new Set();
      this._activeAbortController = null;
      this._lastDiagnostics = null;
      this._lastTrainingResult = null;
      this._lastScaffoldResult = null;
      this._lastAuditResult = null;
    }

    getState() {
      return this._state;
    }

    subscribe(listener) {
      if (typeof listener === 'function') {
        this._subscribers.add(listener);
        return () => this._subscribers.delete(listener);
      }
      return () => {};
    }

    _setState(newState, payload = null) {
      this._state = newState;
      for (const listener of this._subscribers) {
        try {
          listener(this._state, payload);
        } catch (err) {
          console.error('[DevWorkbenchClient] Subscriber error:', err);
        }
      }
    }

    abortActiveRequest() {
      if (this._activeAbortController) {
        this._activeAbortController.abort('USER_ABORTED');
        this._activeAbortController = null;
        this._setState(WORKBENCH_STATES.IDLE);
        return true;
      }
      return false;
    }

    _preFlightCheckPhi(spec) {
      const serialized = JSON.stringify(spec || {});
      if (CLIENT_PHI_PATTERNS.nationalId.test(serialized)) {
        throw new DevWorkbenchApiError({
          code: 'ZERO_PHI_VIOLATION',
          message: 'Client-side check: Egyptian National ID detected in spec.',
          status: 403
        });
      }
      if (CLIENT_PHI_PATTERNS.egyptPhone.test(serialized)) {
        throw new DevWorkbenchApiError({
          code: 'ZERO_PHI_VIOLATION',
          message: 'Client-side check: Egyptian phone number detected in spec.',
          status: 403
        });
      }
    }

    async _requestWithRetry(url, requestOptions = {}) {
      const { retries = this.maxRetries, timeoutMs = this.defaultTimeoutMs, signal: externalSignal, ...init } = requestOptions;

      this.abortActiveRequest();
      const internalController = new AbortController();
      this._activeAbortController = internalController;

      // Handle external signal abort
      let externalAbortHandler = null;
      if (externalSignal) {
        if (externalSignal.aborted) {
          throw new DevWorkbenchApiError({ code: 'ABORTED', message: 'Request aborted prior to start.', status: 0 });
        }
        externalAbortHandler = () => internalController.abort('EXTERNAL_ABORT');
        externalSignal.addEventListener('abort', externalAbortHandler);
      }

      const timeoutId = setTimeout(() => {
        internalController.abort('TIMEOUT');
      }, timeoutMs);

      const headers = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'x-user-role': this.callerRole,
        'x-clinic-id': this.callerClinicId,
        ...(init.headers || {})
      };

      let attempt = 0;
      let lastError = null;

      try {
        while (attempt <= retries) {
          try {
            const response = await this.customFetch(`${this.apiBaseUrl}${url}`, {
              ...init,
              headers,
              signal: internalController.signal
            });

            clearTimeout(timeoutId);

            let json = null;
            const text = await response.text();
            try {
              json = text ? JSON.parse(text) : {};
            } catch (parseErr) {
              json = { raw: text };
            }

            if (!response.ok) {
              const code = json.error || (response.status === 403 ? 'DEVELOPER_ROLE_UNAUTHORIZED' : 'HTTP_ERROR');
              const message = json.message || `Request failed with status ${response.status}`;
              throw new DevWorkbenchApiError({
                code,
                message,
                status: response.status,
                details: json,
                requestId: json.requestId || null
              });
            }

            return json.data !== undefined ? json.data : json;
          } catch (err) {
            lastError = err;

            // Do not retry on client-side aborts, timeouts, or definitive client errors (400, 401, 403, 422)
            if (internalController.signal.aborted || (err.status && err.status >= 400 && err.status < 500)) {
              throw err;
            }

            attempt++;
            if (attempt > retries) {
              break;
            }

            // Exponential backoff with jitter (e.g. 100ms, 200ms + random jitter)
            const backoffMs = Math.min(1000, Math.pow(2, attempt) * 50 + Math.random() * 50);
            await new Promise(res => setTimeout(res, backoffMs));
          }
        }

        throw lastError;
      } catch (finalErr) {
        if (internalController.signal.aborted) {
          const reason = internalController.signal.reason;
          if (reason === 'TIMEOUT') {
            throw new DevWorkbenchApiError({ code: 'TIMEOUT_ERROR', message: 'Request timed out.', status: 408 });
          }
          throw new DevWorkbenchApiError({ code: 'ABORTED', message: 'Request was cancelled.', status: 0 });
        }

        if (finalErr instanceof DevWorkbenchApiError) {
          throw finalErr;
        }

        throw new DevWorkbenchApiError({
          code: 'NETWORK_ERROR',
          message: finalErr.message || 'Network communication error',
          status: 0
        });
      } finally {
        clearTimeout(timeoutId);
        if (externalSignal && externalAbortHandler) {
          externalSignal.removeEventListener('abort', externalAbortHandler);
        }
        if (this._activeAbortController === internalController) {
          this._activeAbortController = null;
        }
      }
    }

    async checkEnvironment(options = {}) {
      this._setState(WORKBENCH_STATES.CHECKING_ENV);
      try {
        const diagnostics = await this._requestWithRetry('/api/dev/environment', {
          method: 'GET',
          ...options
        });
        this._lastDiagnostics = diagnostics;
        this._setState(WORKBENCH_STATES.SUCCESS, { type: 'environment', data: diagnostics });
        return diagnostics;
      } catch (err) {
        this._setState(WORKBENCH_STATES.ERROR, { type: 'environment', error: err });
        throw err;
      }
    }

    async trainModel(params = {}, options = {}) {
      this._setState(WORKBENCH_STATES.TRAINING_MODEL);
      try {
        const result = await this._requestWithRetry('/api/dev/train-model', {
          method: 'POST',
          body: JSON.stringify(params),
          ...options
        });
        this._lastTrainingResult = result;
        this._setState(WORKBENCH_STATES.SUCCESS, { type: 'training', data: result });
        return result;
      } catch (err) {
        this._setState(WORKBENCH_STATES.ERROR, { type: 'training', error: err });
        throw err;
      }
    }

    async scaffoldModule(spec, options = {}) {
      this._setState(WORKBENCH_STATES.SCAFFOLDING_MODULE);
      try {
        // Edge pre-flight check
        this._preFlightCheckPhi(spec);

        const result = await this._requestWithRetry('/api/dev/scaffold-module', {
          method: 'POST',
          body: JSON.stringify(spec),
          ...options
        });
        this._lastScaffoldResult = result;
        this._setState(WORKBENCH_STATES.SUCCESS, { type: 'scaffolding', data: result });
        return result;
      } catch (err) {
        this._setState(WORKBENCH_STATES.ERROR, { type: 'scaffolding', error: err });
        throw err;
      }
    }

    async runSecurityAudit(payload, options = {}) {
      this._setState(WORKBENCH_STATES.RUNNING_AUDIT);
      try {
        const result = await this._requestWithRetry('/api/dev/security-audit', {
          method: 'POST',
          body: JSON.stringify(payload),
          ...options
        });
        this._lastAuditResult = result;
        this._setState(WORKBENCH_STATES.SUCCESS, { type: 'security_audit', data: result });
        return result;
      } catch (err) {
        this._setState(WORKBENCH_STATES.ERROR, { type: 'security_audit', error: err });
        throw err;
      }
    }
  }

  return {
    DevWorkbenchClient,
    DevWorkbenchApiError,
    WORKBENCH_STATES,
    LOCALIZED_ERROR_MAP,
    CLIENT_PHI_PATTERNS
  };
});
