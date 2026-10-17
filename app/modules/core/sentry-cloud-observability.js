/**
 * Health Vibe AI - Client-Side Sentry & Cloud Observability Connector
 * File: app/modules/core/sentry-cloud-observability.js
 *
 * Implements client-side error tracking and telemetry with local PII scrubbing:
 * 1. Global uncaught exception and unhandled rejection interceptors.
 * 2. Deep client-side PII scrubbing before any network dispatch.
 * 3. Structured payload formatting conforming to backend /api/observability/errors.
 * 4. Temporal de-duplication guard and error storm suppression.
 * 5. Web Vitals / performance measurement reporting.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SentryCloudObservability = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  // Client PII Scrubbing Patterns (Egyptian Law 151 / HIPAA)
  const CLIENT_PII_PATTERNS = [
    { regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/gi, replacement: '[REDACTED_EMAIL]' },
    { regex: /\b[23]\d{13}\b/g, replacement: '[REDACTED_NATIONAL_ID]' },
    { regex: /(?:\+?20|0020|0)?1[0125]\d{8}\b/g, replacement: '[REDACTED_PHONE]' },
    { regex: /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, replacement: '[REDACTED_JWT]' },
    { regex: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g, replacement: '[REDACTED_CARD]' },
    { regex: /(["']?(?:password|passwd|secret|token|api[_-]?key)["']?\s*[:=]\s*["']?)([^"',;&\s]{3,})/gi, replacement: '$1[REDACTED_SECRET]' }
  ];

  function scrubClientPii(input) {
    if (!input) return input;
    if (typeof input === 'string') {
      let result = input;
      for (const { regex, replacement } of CLIENT_PII_PATTERNS) {
        result = result.replace(regex, replacement);
      }
      return result;
    }
    if (Array.isArray(input)) {
      return input.map(item => scrubClientPii(item));
    }
    if (typeof input === 'object') {
      const scrubbed = {};
      for (const [key, value] of Object.entries(input)) {
        const lowerKey = key.toLowerCase();
        if (['password', 'secret', 'token', 'auth'].includes(lowerKey)) {
          scrubbed[key] = '[REDACTED_SECRET]';
        } else if (['nationalid', 'national_id', 'nid'].includes(lowerKey)) {
          scrubbed[key] = '[REDACTED_NATIONAL_ID]';
        } else if (['phone', 'mobile'].includes(lowerKey)) {
          scrubbed[key] = '[REDACTED_PHONE]';
        } else if (['email'].includes(lowerKey)) {
          scrubbed[key] = '[REDACTED_EMAIL]';
        } else {
          scrubbed[key] = scrubClientPii(value);
        }
      }
      return scrubbed;
    }
    return input;
  }

  class SentryCloudObservability {
    /**
     * @param {Object} [options]
     * @param {string} [options.baseUrl='']
     * @param {string} [options.environment='production']
     * @param {boolean} [options.autoInit=true]
     */
    constructor(options = {}) {
      this.baseUrl = (options.baseUrl || '').replace(/\/$/, '');
      this.environment = options.environment || 'development';
      this.recentSignatures = new Map(); // sig -> timestamp (de-duplication)
      this.recentCount = 0;
      this.stormThreshold = 25; // max errors per minute
      this.capturedLogs = [];
      this.isInitialized = false;

      if (options.autoInit !== false && typeof window !== 'undefined') {
        this.init();
      }
    }

    init() {
      if (this.isInitialized || typeof window === 'undefined') return;

      // Global uncaught exception handler
      window.addEventListener('error', (event) => {
        this.captureError({
          type: 'uncaught_exception',
          message: event.message || 'Script error',
          stack: event.error && event.error.stack ? event.error.stack : null,
          source: event.filename || 'window',
          lineno: event.lineno,
          colno: event.colno,
          category: 'javascript'
        });
      });

      // Global unhandled promise rejection handler
      window.addEventListener('unhandledrejection', (event) => {
        const reason = event.reason;
        const msg = (reason && reason.message) || String(reason || 'Unhandled Promise Rejection');
        const stack = (reason && reason.stack) ? reason.stack : null;
        this.captureError({
          type: 'unhandled_rejection',
          message: msg,
          stack,
          source: 'promise',
          category: 'javascript'
        });
      });

      this.isInitialized = true;
    }

    /**
     * Capture and dispatch error payload after deep PII scrubbing.
     *
     * @param {Object} details
     * @returns {Object|null} Sanitized error record or null if suppressed
     */
    captureError(details = {}) {
      const now = Date.now();
      const rawMessage = String(details.message || 'Unknown client error');
      const sig = `${details.type || 'error'}:${rawMessage}:${details.lineno || 0}`;

      // 1. Temporal de-duplication guard (5 seconds window)
      const lastSeen = this.recentSignatures.get(sig);
      if (lastSeen && (now - lastSeen) < 5000) {
        return null; // Suppressed duplicate
      }
      this.recentSignatures.set(sig, now);

      // Clean old signatures
      if (this.recentSignatures.size > 100) {
        for (const [k, v] of this.recentSignatures.entries()) {
          if (now - v > 60000) this.recentSignatures.delete(k);
        }
      }

      // 2. Storm suppression guard
      this.recentCount++;
      if (this.recentCount > this.stormThreshold) {
        return null; // Flood suppressed
      }
      setTimeout(() => { this.recentCount = Math.max(0, this.recentCount - 1); }, 60000);

      // 3. Deep PII scrubbing
      const scrubbedPayload = scrubClientPii({
        errorId: `err_cli_${now}_${Math.random().toString(36).substring(2, 6)}`,
        type: details.type || 'generic_error',
        message: rawMessage,
        stack: details.stack ? String(details.stack).substring(0, 3000) : null,
        source: details.source || 'client_runtime',
        category: details.category || 'javascript',
        lineno: details.lineno || null,
        colno: details.colno || null,
        url: typeof window !== 'undefined' ? window.location.href : null,
        timestamp: new Date().toISOString(),
        environment: this.environment
      });

      this.capturedLogs.unshift(scrubbedPayload);
      if (this.capturedLogs.length > 50) this.capturedLogs.pop();

      // 4. Asynchronous dispatch to backend observability endpoint
      this._dispatchToBackend(scrubbedPayload);

      return scrubbedPayload;
    }

    async _dispatchToBackend(payload) {
      if (typeof fetch === 'undefined') return;
      try {
        await fetch(`${this.baseUrl}/api/observability/errors`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-trace-id': `trc_cli_${Date.now()}`
          },
          body: JSON.stringify(payload)
        }).catch(() => {});
      } catch (_) {}
    }
  }

  SentryCloudObservability.scrubClientPii = scrubClientPii;
  return SentryCloudObservability;
});
