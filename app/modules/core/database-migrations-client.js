/**
 * Health Vibe AI - Database Migrations (Alembic) Client SDK & Lifecycle Orchestrator
 * File: app/modules/core/database-migrations-client.js
 *
 * Client-side SDK for:
 * 1. Real-time Alembic schema status monitoring & revision DAG visualization.
 * 2. Safe Zero-PHI SQL Dry-Run generation and destructive DDL previewing.
 * 3. Zero-Patient-Data-Loss migration execution with automated snapshot verification.
 * 4. Forensic Law 151/2020 tamper-evident audit trail querying and verification.
 * 5. Actionable bilingual (Arabic / English) error normalization and WCAG-accessible loading states.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DatabaseMigrationsClient = factory();
    if (typeof root.DATABASE_MIGRATION_STATES === 'undefined') {
      root.DATABASE_MIGRATION_STATES = root.DatabaseMigrationsClient.STATES;
      root.DATABASE_MIGRATION_ERRORS_AR = root.DatabaseMigrationsClient.ERROR_MESSAGES_AR;
    }
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  const DATABASE_MIGRATION_STATES = Object.freeze({
    IDLE: 'idle',
    FETCHING_STATUS: 'fetching_status',
    FETCHING_HISTORY: 'fetching_history',
    GENERATING_DRY_RUN: 'generating_dry_run',
    EXECUTING_MIGRATION: 'executing_migration',
    FETCHING_AUDIT_LOGS: 'fetching_audit_logs',
    VERIFYING_INTEGRITY: 'verifying_integrity',
    SUCCESS: 'success',
    ERROR: 'error'
  });

  const DATABASE_MIGRATION_ERRORS_AR = Object.freeze({
    ZERO_DATA_LOSS_VIOLATION: 'تنبيه حرج لحماية بيانات المرضى: تم رصد انخفاض في عدد السجلات الطبية أثناء محاولة الترحيل. تم إلغاء العملية فوراً ودحرجة التعديل دون فقدان أي بيانات.',
    DESTRUCTIVE_DDL_BLOCKED: 'محظور أمنياً: تم حظر عملية حذف أو تفريغ جداول سريرية (DROP / TRUNCATE). يتطلب تشغيل هذا الإجراء رمز تجاوز طوارئ مصدق تشفيرياً.',
    MIGRATIONS_ACCESS_FORBIDDEN: 'صلاحيات غير كافية: عمليات ترحيل وتعديل قواعد البيانات مقتصرة حصرياً على مدراء المنظومة المعتمدين بموجب القانون 151 لسنة 2020.',
    DRY_RUN_GENERATION_FAILED: 'فشل توليد أوامر محاكاة SQL. يرجى مراجعة إعدادات الاتصال وشجرة مراجعات Alembic.',
    MIGRATION_EXECUTION_FAILED: 'فشل تنفيذ عملية الترحيل في قاعدة البيانات. تم التراجع التلقائي لحماية استقرار النظام.',
    SCHEMA_DRIFT_DETECTED: 'تم رصد انحراف بين هيكل قاعدة البيانات الفعلي ونماذج SQLAlchemy 2.0 ORM.',
    BROKEN_AUDIT_CHAIN: 'تحذير جنائي: تم رصد انقطاع في سلسلة التجزئة التشفيرية لسجلات التدقيق وفق القانون 151/2020.',
    NETWORK_ERROR: 'تعذر الاتصال بخادم الترحيل السحابي. يرجى التحقق من اتصال الشبكة وصلاحية الجلسة.',
    TIMEOUT_ERROR: 'انتهت مهلة استجابة خادم الترحيل (Timeout). العمليات الجارية محمية بصمام الأمان المعاملي.',
    GENERIC_ERROR: 'حدث خطأ غير متوقع أثناء معالجة طلب الترحيل.'
  });

  class DatabaseMigrationsClient {
    /**
     * @param {Object} options
     * @param {string} [options.baseUrl] - Base server URL (default: http://127.0.0.1:8000)
     * @param {string} [options.apiPrefix] - API prefix (default: /api/v1)
     * @param {string} [options.token] - JWT authentication token for admin authorization
     * @param {number} [options.timeoutMs] - Request timeout (default: 15000ms)
     * @param {Function} [options.fetch] - Custom fetch polyfill / mock for testing
     */
    constructor(options = {}) {
      this.baseUrl = (options.baseUrl || 'http://127.0.0.1:8000').replace(/\/+$/, '');
      this.apiPrefix = options.apiPrefix || '/api/v1';
      this.token = options.token || null;
      this.timeoutMs = options.timeoutMs || 15000;
      this.fetchFn = options.fetch || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);

      this.state = DATABASE_MIGRATION_STATES.IDLE;
      this.currentStatus = null;
      this.history = [];
      this.lastDryRun = null;
      this.lastExecution = null;
      this.lastError = null;

      this.listeners = {
        stateChange: new Set(),
        loading: new Set(),
        error: new Set(),
        statusChange: new Set(),
        dryRunReady: new Set(),
        migrationSuccess: new Set()
      };
    }

    static get STATES() {
      return DATABASE_MIGRATION_STATES;
    }

    static get ERROR_MESSAGES_AR() {
      return DATABASE_MIGRATION_ERRORS_AR;
    }

    // =========================================================================
    // Event Subscription API
    // =========================================================================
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

    _setState(newState, operation = '', messageAr = '') {
      this.state = newState;
      const isLoading = [
        DATABASE_MIGRATION_STATES.FETCHING_STATUS,
        DATABASE_MIGRATION_STATES.FETCHING_HISTORY,
        DATABASE_MIGRATION_STATES.GENERATING_DRY_RUN,
        DATABASE_MIGRATION_STATES.EXECUTING_MIGRATION,
        DATABASE_MIGRATION_STATES.FETCHING_AUDIT_LOGS,
        DATABASE_MIGRATION_STATES.VERIFYING_INTEGRITY
      ].includes(newState);

      for (const cb of this.listeners.stateChange) {
        try { cb({ state: newState, operation, messageAr }); } catch (e) { console.error(e); }
      }
      for (const cb of this.listeners.loading) {
        try { cb({ isLoading, state: newState, operation, messageAr }); } catch (e) { console.error(e); }
      }
    }

    _emitError(errCode, originalError = null, customMessageAr = null) {
      const messageAr = customMessageAr || DATABASE_MIGRATION_ERRORS_AR[errCode] || DATABASE_MIGRATION_ERRORS_AR.GENERIC_ERROR;
      const errorPayload = {
        code: errCode,
        messageAr: this.scrubPhi(messageAr),
        originalError: originalError ? String(originalError.message || originalError) : null,
        timestamp: new Date().toISOString()
      };
      this.lastError = errorPayload;
      this._setState(DATABASE_MIGRATION_STATES.ERROR, 'error', messageAr);

      for (const cb of this.listeners.error) {
        try { cb(errorPayload); } catch (e) { console.error(e); }
      }
      return errorPayload;
    }

    setToken(token) {
      this.token = token;
    }

    // =========================================================================
    // Zero-PHI Sanitization Guard
    // =========================================================================
    scrubPhi(text) {
      if (typeof text !== 'string') return text;
      return text
        // Egyptian National ID (14 digits)
        .replace(/\b[23]\d{13}\b/g, '[REDACTED_NATIONAL_ID]')
        // Egyptian mobile phone numbers
        .replace(/\b(?:\+?20|0)?1[0125]\d{8}\b/g, '[REDACTED_PHONE]')
        // Passwords & secrets
        .replace(/(password|secret|pwd|bearer\s+[\w.-]+)=['"][^'"]+['"]/gi, '$1="[REDACTED]"');
    }

    // =========================================================================
    // Internal HTTP Dispatcher with Timeout & Headers
    // =========================================================================
    async _request(endpoint, method = 'GET', body = null) {
      if (!this.fetchFn) {
        throw new Error('No fetch implementation available');
      }

      const url = `${this.baseUrl}${this.apiPrefix}${endpoint}`;
      const headers = {
        'Accept': 'application/json',
        'X-Client-Platform': 'health-vibe-ai-admin-web',
        'X-Request-Timestamp': new Date().toISOString()
      };

      if (this.token) {
        headers['Authorization'] = `Bearer ${this.token}`;
      }
      if (body) {
        headers['Content-Type'] = 'application/json';
      }

      let timeoutHandle;
      const timeoutPromise = new Promise((_, reject) => {
        timeoutHandle = setTimeout(() => {
          const err = new Error('Request Timeout');
          err.name = 'TimeoutError';
          reject(err);
        }, this.timeoutMs);
      });

      try {
        const fetchPromise = this.fetchFn(url, {
          method,
          headers,
          body: body ? JSON.stringify(body) : undefined
        });

        const response = await Promise.race([fetchPromise, timeoutPromise]);
        clearTimeout(timeoutHandle);

        const contentType = response.headers && typeof response.headers.get === 'function'
          ? response.headers.get('content-type')
          : 'application/json';

        let data = null;
        if (contentType && contentType.includes('application/json')) {
          data = await response.json();
        } else {
          data = { message: await response.text() };
        }

        if (!response.ok) {
          const detail = data && data.detail ? data.detail : {};
          const errCode = (typeof detail === 'object' && detail.code) ? detail.code : `HTTP_${response.status}`;
          const msgAr = (typeof detail === 'object' && detail.message_ar) ? detail.message_ar : null;

          const error = new Error(msgAr || (typeof detail === 'string' ? detail : `HTTP ${response.status}`));
          error.status = response.status;
          error.code = errCode;
          error.messageAr = msgAr;
          throw error;
        }

        return data;
      } catch (err) {
        clearTimeout(timeoutHandle);
        if (err.name === 'TimeoutError') {
          this._emitError('TIMEOUT_ERROR', err);
        } else if (err.code) {
          this._emitError(err.code, err, err.messageAr);
        } else {
          this._emitError('NETWORK_ERROR', err);
        }
        throw err;
      }
    }

    // =========================================================================
    // 1. Fetch Real-Time Migration Status
    // =========================================================================
    async fetchStatus() {
      this._setState(DATABASE_MIGRATION_STATES.FETCHING_STATUS, 'fetchStatus', 'جاري فحص حالة ترحيل قاعدة البيانات ومطابقة المراجعات...');
      try {
        const data = await this._request('/migrations/status', 'GET');
        this.currentStatus = data;
        this._setState(DATABASE_MIGRATION_STATES.IDLE, 'fetchStatus', 'تم تحديث حالة المراجعة بنجاح.');

        for (const cb of this.listeners.statusChange) {
          try { cb(data); } catch (e) { console.error(e); }
        }
        return data;
      } catch (err) {
        throw err;
      }
    }

    // =========================================================================
    // 2. Fetch Full Revision DAG History
    // =========================================================================
    async fetchHistory() {
      this._setState(DATABASE_MIGRATION_STATES.FETCHING_HISTORY, 'fetchHistory', 'جاري تحميل شجرة مراجعات الترحيل (Alembic DAG)...');
      try {
        const data = await this._request('/migrations/history', 'GET');
        this.history = data.history || [];
        this._setState(DATABASE_MIGRATION_STATES.IDLE, 'fetchHistory', 'تم تحميل شجرة المراجعات بنجاح.');
        return data;
      } catch (err) {
        throw err;
      }
    }

    // =========================================================================
    // 3. Generate Safe SQL Dry-Run
    // =========================================================================
    async generateDryRun(targetRevision = 'head', direction = 'upgrade') {
      this._setState(
        DATABASE_MIGRATION_STATES.GENERATING_DRY_RUN,
        'generateDryRun',
        `جاري محاكاة أوامر SQL الآمنة للمراجعة (${targetRevision}) مع فحص الـ PHI...`
      );
      try {
        const data = await this._request('/migrations/dry-run', 'POST', {
          target_revision: targetRevision,
          direction: direction
        });
        this.lastDryRun = data;
        this._setState(DATABASE_MIGRATION_STATES.IDLE, 'generateDryRun', 'تمت محاكاة الترحيل وتوليد أوامر SQL بنجاح.');

        for (const cb of this.listeners.dryRunReady) {
          try { cb(data); } catch (e) { console.error(e); }
        }
        return data;
      } catch (err) {
        throw err;
      }
    }

    // =========================================================================
    // 4. Execute Safe Zero-Patient-Data-Loss Migration
    // =========================================================================
    async executeMigration({
      targetRevision = 'head',
      direction = 'upgrade',
      verifyDataLoss = true,
      emergencyOverrideToken = null,
      operatorNotes = null
    } = {}) {
      this._setState(
        DATABASE_MIGRATION_STATES.EXECUTING_MIGRATION,
        'executeMigration',
        `جاري تنفيذ الترحيل إلى (${targetRevision}) مع التحقق الحتمي من عدم فقدان بيانات المرضى...`
      );
      try {
        const payload = {
          target_revision: targetRevision,
          direction: direction,
          verify_data_loss: verifyDataLoss,
          emergency_override_token: emergencyOverrideToken,
          operator_notes: operatorNotes
        };
        const data = await this._request('/migrations/execute', 'POST', payload);
        this.lastExecution = data;
        this._setState(DATABASE_MIGRATION_STATES.SUCCESS, 'executeMigration', data.message_ar || 'اكتمل الترحيل بنجاح.');

        for (const cb of this.listeners.migrationSuccess) {
          try { cb(data); } catch (e) { console.error(e); }
        }
        return data;
      } catch (err) {
        throw err;
      }
    }

    // =========================================================================
    // 5. Fetch Tamper-Evident Migration Audit Logs
    // =========================================================================
    async fetchAuditLogs(limit = 50) {
      this._setState(
        DATABASE_MIGRATION_STATES.FETCHING_AUDIT_LOGS,
        'fetchAuditLogs',
        'جاري استرجاع سجل التدقيق الجنائي للترحيل وفحص سلسلة التجزئة (Law 151/2020)...'
      );
      try {
        const data = await this._request(`/migrations/audit-logs?limit=${limit}`, 'GET');
        this._setState(DATABASE_MIGRATION_STATES.IDLE, 'fetchAuditLogs', 'تم استرجاع سجلات التدقيق بنجاح.');
        return data;
      } catch (err) {
        throw err;
      }
    }

    // =========================================================================
    // 6. Verify Schema Drift & Cryptographic Integrity
    // =========================================================================
    async verifyIntegrity() {
      this._setState(
        DATABASE_MIGRATION_STATES.VERIFYING_INTEGRITY,
        'verifyIntegrity',
        'جاري فحص تطابق الهيكل مع نماذج SQLAlchemy 2.0 والتحقق من عدم وجود Schema Drift...'
      );
      try {
        const data = await this._request('/migrations/verify-integrity', 'POST', {});
        this._setState(DATABASE_MIGRATION_STATES.IDLE, 'verifyIntegrity', 'اكتمل فحص النزاهة الهيكلية.');
        return data;
      } catch (err) {
        throw err;
      }
    }
  }

  return DatabaseMigrationsClient;
});
