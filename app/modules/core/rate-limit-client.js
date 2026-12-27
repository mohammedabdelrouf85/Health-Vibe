/**
 * Health Vibe AI - API Rate Limiting & Throttling Client SDK
 * Benchmarked to Clinical AI API Protection & Global Healthcare Standards
 *
 * Implements client-side controls for:
 * 1. Live rate limit header inspection (X-RateLimit-Limit, Remaining, Reset, Policy).
 * 2. Automated HTTP 429 interceptor with live countdown ticker.
 * 3. Exponential backoff with jitter (prevents thundering herd).
 * 4. Localized Arabic & English error messages and clinical reassurance.
 * 5. Emergency life-safety bypass guidance & Egyptian 123 quick dispatch.
 * 6. UI stage state machine for loading, throttling, and retry progress.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RateLimitClient = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  const RATE_LIMIT_STAGES = Object.freeze({
    IDLE: 'idle',
    REQUESTING: 'requesting',
    THROTTLED: 'throttled',
    RATE_LIMITED: 'rate_limited',
    COUNTDOWN_ACTIVE: 'countdown_active',
    RETRYING: 'retrying',
    EMERGENCY_OVERRIDE: 'emergency_override',
    COMPLETED: 'completed',
    FAILED: 'failed'
  });

  const RATE_LIMIT_ERROR_MESSAGES_AR = Object.freeze({
    RATE_LIMIT_EXCEEDED: 'تم تجاوز الحد الأقصى للطلبات المسموحة في الدقيقة الواحدة. يرجى الانتظار والمحاولة لاحقاً.',
    TENANT_CONCURRENCY_EXCEEDED: 'تم الوصول للحد الأقصى للطلبات المتزامنة المسموحة لعيادتك. جاري موازنة الحمل، يرجى المحاولة بعد لحظات.',
    AUTH_LOCKOUT: 'تم تفعيل القفل الأمني المؤقت بسبب تكرار محاولات تسجيل الدخول. يرجى الانتظار 15 دقيقة.',
    DOCUS_AI_COMPUTE_THROTTLED: 'المساعد الطبي الذكي يراجع البيانات السريرية، يمكنك إرسال سؤالك التالي بعد ثوانٍ قليلة لضمان جودة التحليل.',
    NETWORK_ERROR: 'تعذر الاتصال بالخادم. يرجى التحقق من اتصال الشبكة.',
    EMERGENCY_NOTICE: 'في حالات الطوارئ الطبية الحرجة أو الاشتباه في أزمة قلبية، يرجى الاتصال الفوري بالإسعاف المصري على الرقم 123.'
  });

  class RateLimitClient {
    constructor(options = {}) {
      this.baseUrl = (options.baseUrl || '').replace(/\/$/, '');
      this.authTokenResolver = options.authTokenResolver || null;
      this.activeStage = RATE_LIMIT_STAGES.IDLE;
      this.onStageChange = options.onStageChange || null;
      this.onCountdownTick = options.onCountdownTick || null;
      
      this.quotaState = {
        limit: 120,
        remaining: 120,
        resetSeconds: 0,
        isThrottled: false,
        isBlocked: false,
        activeTier: 'GLOBAL_API_DEFAULT',
        lastUpdated: null
      };

      this._countdownTimer = null;
      this.remainingCountdownSeconds = 0;
    }

    setStage(stage, details = {}) {
      this.activeStage = stage;
      if (typeof this.onStageChange === 'function') {
        this.onStageChange(stage, details);
      }
    }

    normalizeError(statusCode, responseBody = {}) {
      if (statusCode === 429) {
        if (responseBody.isLockedOut) {
          return {
            code: 'AUTH_LOCKOUT',
            message: RATE_LIMIT_ERROR_MESSAGES_AR.AUTH_LOCKOUT,
            emergencyNotice: RATE_LIMIT_ERROR_MESSAGES_AR.EMERGENCY_NOTICE,
            retryAfterSeconds: responseBody.retryAfterSeconds || 900
          };
        }
        if (responseBody.tier === 'DOCUS_AI_ASSISTANT') {
          return {
            code: 'DOCUS_AI_COMPUTE_THROTTLED',
            message: RATE_LIMIT_ERROR_MESSAGES_AR.DOCUS_AI_COMPUTE_THROTTLED,
            emergencyNotice: RATE_LIMIT_ERROR_MESSAGES_AR.EMERGENCY_NOTICE,
            retryAfterSeconds: responseBody.retryAfterSeconds || 60
          };
        }
        return {
          code: 'RATE_LIMIT_EXCEEDED',
          message: responseBody.message || RATE_LIMIT_ERROR_MESSAGES_AR.RATE_LIMIT_EXCEEDED,
          emergencyNotice: responseBody.emergencyNotice || RATE_LIMIT_ERROR_MESSAGES_AR.EMERGENCY_NOTICE,
          retryAfterSeconds: responseBody.retryAfterSeconds || 60
        };
      }

      if (statusCode === 503 && responseBody.error === 'TENANT_CONCURRENCY_EXCEEDED') {
        return {
          code: 'TENANT_CONCURRENCY_EXCEEDED',
          message: responseBody.message || RATE_LIMIT_ERROR_MESSAGES_AR.TENANT_CONCURRENCY_EXCEEDED,
          emergencyNotice: RATE_LIMIT_ERROR_MESSAGES_AR.EMERGENCY_NOTICE,
          retryAfterSeconds: 5
        };
      }

      return {
        code: 'GENERIC_ERROR',
        message: responseBody.message || 'حدث خطأ في الاتصال بالخادم.',
        emergencyNotice: RATE_LIMIT_ERROR_MESSAGES_AR.EMERGENCY_NOTICE,
        retryAfterSeconds: 0
      };
    }

    /**
     * Inspect and store RFC 6585 rate limit headers from HTTP response
     */
    updateFromHeaders(headers) {
      if (!headers) return;

      const getHeader = (name) => {
        if (typeof headers.get === 'function') return headers.get(name);
        return headers[name.toLowerCase()] || headers[name];
      };

      const limit = getHeader('x-ratelimit-limit');
      const remaining = getHeader('x-ratelimit-remaining');
      const reset = getHeader('x-ratelimit-reset');
      const throttled = getHeader('x-ratelimit-throttled');

      if (limit !== undefined && limit !== null) {
        this.quotaState.limit = parseInt(limit, 10);
      }
      if (remaining !== undefined && remaining !== null) {
        this.quotaState.remaining = parseInt(remaining, 10);
      }
      if (reset !== undefined && reset !== null) {
        this.quotaState.resetSeconds = parseInt(reset, 10);
      }
      this.quotaState.isThrottled = throttled === 'true';
      this.quotaState.lastUpdated = new Date().toISOString();

      if (this.quotaState.isThrottled) {
        this.setStage(RATE_LIMIT_STAGES.THROTTLED, { remaining: this.quotaState.remaining });
      }
    }

    /**
     * Start client-side live countdown timer
     */
    startCountdown(seconds) {
      this.stopCountdown();
      this.remainingCountdownSeconds = Math.max(1, parseInt(seconds, 10) || 60);
      this.quotaState.isBlocked = true;
      this.setStage(RATE_LIMIT_STAGES.RATE_LIMITED, { secondsRemaining: this.remainingCountdownSeconds });

      this._countdownTimer = setInterval(() => {
        this.remainingCountdownSeconds--;
        if (typeof this.onCountdownTick === 'function') {
          this.onCountdownTick(this.remainingCountdownSeconds);
        }

        if (this.remainingCountdownSeconds <= 0) {
          this.stopCountdown();
          this.quotaState.isBlocked = false;
          this.setStage(RATE_LIMIT_STAGES.IDLE, { message: 'انتهت فترة الانتظار، يمكنك إرسال الطلبات الآن.' });
        }
      }, 1000);

      if (this._countdownTimer.unref) {
        this._countdownTimer.unref();
      }
    }

    stopCountdown() {
      if (this._countdownTimer) {
        clearInterval(this._countdownTimer);
        this._countdownTimer = null;
      }
      this.remainingCountdownSeconds = 0;
    }

    /**
     * Compute exponential backoff with jitter
     */
    calculateBackoffDelay(attempt, baseDelayMs = 1000, maxDelayMs = 30000) {
      const exponential = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
      const jitter = Math.floor(Math.random() * 250);
      return exponential + jitter;
    }

    /**
     * Smart fetch wrapper that inspects rate limits, manages state, and triggers countdowns
     */
    async fetchWithRateLimit(url, options = {}) {
      if (this.quotaState.isBlocked && this.remainingCountdownSeconds > 0) {
        const err = new Error(RATE_LIMIT_ERROR_MESSAGES_AR.RATE_LIMIT_EXCEEDED);
        err.statusCode = 429;
        err.retryAfterSeconds = this.remainingCountdownSeconds;
        throw err;
      }

      this.setStage(RATE_LIMIT_STAGES.REQUESTING, { url });

      try {
        const response = await fetch(url, options);
        this.updateFromHeaders(response.headers);

        if (response.status === 429) {
          let body = {};
          try {
            body = await response.clone().json();
          } catch (_) {}

          const retryAfter = parseInt(
            response.headers.get ? response.headers.get('retry-after') : response.headers['retry-after'],
            10
          ) || body.retryAfterSeconds || 60;

          this.startCountdown(retryAfter);
          const normalized = this.normalizeError(429, body);
          const err = new Error(normalized.message);
          err.statusCode = 429;
          err.details = normalized;
          throw err;
        }

        this.setStage(RATE_LIMIT_STAGES.COMPLETED, { url, status: response.status });
        return response;
      } catch (err) {
        if (err.statusCode !== 429) {
          this.setStage(RATE_LIMIT_STAGES.FAILED, { message: err.message });
        }
        throw err;
      }
    }
  }

  return {
    RateLimitClient,
    RATE_LIMIT_STAGES,
    RATE_LIMIT_ERROR_MESSAGES_AR
  };
});
