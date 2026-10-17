/**
 * Health Vibe AI - Automated Security Scanning Client SDK
 * File: app/modules/core/security-scanning-client.js
 *
 * Client-side orchestrator for:
 * 1. Fetching real-time automated security scanning status (Bandit, Dependabot, OWASP ZAP, Secrets & SCA).
 * 2. Triggering on-demand security scans with progressive stage notifications.
 * 3. Polling scan progress (0% - 100%) across the DevSecOps scanning pipeline.
 * 4. Actionable Arabic error normalization for RBAC (Law 151), network timeouts, and vulnerability gates.
 * 5. Full WCAG 2.1 AA accessible loading states, steppers, and alert announcements.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SecurityScanningClient = factory();
    if (typeof root.SECURITY_SCAN_STAGES === 'undefined') {
      root.SECURITY_SCAN_STAGES = root.SecurityScanningClient.STAGES;
      root.SECURITY_SCAN_ERROR_MESSAGES_AR = root.SecurityScanningClient.ERROR_MESSAGES_AR;
    }
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  const SECURITY_SCAN_STAGES = Object.freeze({
    IDLE: 'idle',
    STARTING: 'starting',
    SECRET_SCAN: 'secret_scan',
    SCA_AUDIT: 'sca_audit',
    BANDIT_SAST: 'bandit_sast',
    DEPENDABOT_CHECK: 'dependabot_check',
    OWASP_ZAP_DAST: 'owasp_zap_dast',
    EVALUATING_GATE: 'evaluating_gate',
    COMPLETED: 'completed',
    FAILED: 'failed',
    CANCELLED: 'cancelled'
  });

  const SECURITY_STAGE_METADATA_AR = Object.freeze({
    [SECURITY_SCAN_STAGES.IDLE]: {
      titleAr: 'في وضع الاستعداد',
      descriptionAr: 'منظومة الفحص الأمني جاهزة لتنفيذ التدقيق على الأكواد والتبعيات ومسارات الـ API.'
    },
    [SECURITY_SCAN_STAGES.STARTING]: {
      titleAr: 'بدء تهيئة محرك الفحص',
      descriptionAr: 'تهيئة بيئة الاختبارات، وتجهيز قواعد AST، ومطابقة الصلاحيات السحابية.'
    },
    [SECURITY_SCAN_STAGES.SECRET_SCAN]: {
      titleAr: '1. فحص كشف الأسرار والاعتمادات (Secret Leak Detection)',
      descriptionAr: 'مسح شامل لمنع تسريب المفاتيح السحابية، وشهادات SSL، والرموز المشفرة.'
    },
    [SECURITY_SCAN_STAGES.SCA_AUDIT]: {
      titleAr: '2. تدقيق سلسلة التوريد والتبعيات (SCA Dependency Audit)',
      descriptionAr: 'فحص حزم NPM و Python والتحقق من تطبيق الرقع الأمنية وتجاوزات الـ Overrides.'
    },
    [SECURITY_SCAN_STAGES.BANDIT_SAST]: {
      titleAr: '3. الفحص البرمجي الساكن (Bandit Python SAST)',
      descriptionAr: 'تحليل شجرة الصياغة المجردة (AST) لأكواد FastAPI ونماذج الـ ML وخلوها من الثغرات.'
    },
    [SECURITY_SCAN_STAGES.DEPENDABOT_CHECK]: {
      titleAr: '4. التحقق من سياسات Dependabot (Dependabot Multi-Ecosystem)',
      descriptionAr: 'مطابقة تغطية بيئات NPM، و Pip، و GitHub Actions ومواعيد التحديث الأسبوعي.'
    },
    [SECURITY_SCAN_STAGES.OWASP_ZAP_DAST]: {
      titleAr: '5. الفحص الديناميكي النشط (OWASP ZAP Baseline DAST)',
      descriptionAr: 'فحص المنافذ والـ Endpoints الحية لاكتشاف ثغرات SQLi و XSS وحماية ترويسات CSP.'
    },
    [SECURITY_SCAN_STAGES.EVALUATING_GATE]: {
      titleAr: '6. تقييم بوابة الأمان الموحدة (Zero-Vulnerability Gate)',
      descriptionAr: 'التحقق الحاسم من نظافة كافة التقارير وشرط 0 ثغرات من فئة High و Medium.'
    },
    [SECURITY_SCAN_STAGES.COMPLETED]: {
      titleAr: 'اكتمل الفحص الأمني بنجاح',
      descriptionAr: 'كافة أدوات الفحص اجتازت بوابات الأمان بنسبة امتثال 100% دون أي ثغرات حرجة.'
    },
    [SECURITY_SCAN_STAGES.FAILED]: {
      titleAr: 'فشل الفحص الأمني / انتهاك بوابة الأمان',
      descriptionAr: 'تم رصد مخالفات أمنية أو ثغرات تمنع الاعتماد البرمجي والنشر السحابي.'
    },
    [SECURITY_SCAN_STAGES.CANCELLED]: {
      titleAr: 'تم إلغاء الفحص الأمني',
      descriptionAr: 'تم إيقاف عملية الفحص بناءً على طلب مسؤول المنظومة.'
    }
  });

  const SECURITY_SCAN_ERROR_MESSAGES_AR = Object.freeze({
    UNAUTHORIZED_OPERATOR: 'صلاحيات غير كافية: تشغيل وإدارة الفحص الأمني مقتصر على مسؤولي المنظومة المعتمدين (Security / Platform Admins) بموجب القانون 151 لسنة 2020.',
    VULNERABILITY_GATE_FAILED: 'فشل بوابة الأمان: تم رصد ثغرات أمنية من فئة High أو Medium تستوجب المعالجة الفورية قبل النشر.',
    SCANNER_TIMEOUT: 'انتهت مهلة استجابة محرك الفحص الأمني السحابي (Timeout). يرجى المحاولة لاحقاً أو التحقق من أداء الخادم.',
    TARGET_BOUNDARY_VIOLATION: 'انتهاك حدود شبكة الفحص DAST: النطاق المستهدف يقع خارج الشبكة المعزولة المصرح بها.',
    RATE_LIMIT_EXCEEDED: 'تجاوزت العيادة الحد الأقصى لعدد طلبات الفحص الأمني في الدقيقة. يرجى الانتظار دقيقة واحدة.',
    NETWORK_ERROR: 'تعذر الاتصال بخدمة الفحص الأمني السحابية. تأكد من اتصال الشبكة وصلاحية الشهادات.',
    INVALID_SCAN_PARAMETERS: 'معاملات طلب الفحص غير صالحة. يرجى اختيار نوع فحص معتمد (all, bandit, owasp_zap, secrets, sca).',
    GENERIC_ERROR: 'حدث خطأ غير متوقع أثناء معالجة الفحص الأمني الآلي.'
  });

  class SecurityScanningClient {
    /**
     * @param {Object} options
     * @param {string} [options.baseUrl='']
     * @param {string} [options.monitoringKey=null]
     * @param {Function} [options.authTokenResolver=null]
     * @param {Function} [options.onStageChange=null]
     */
    constructor(options = {}) {
      this.baseUrl = (options.baseUrl || '').replace(/\/$/, '');
      this.monitoringKey = options.monitoringKey || null;
      this.authTokenResolver = options.authTokenResolver || null;
      this.activeStage = SECURITY_SCAN_STAGES.IDLE;
      this.onStageChange = options.onStageChange || null;
      this._activeScanPollInterval = null;
      this._cancelled = false;
    }

    /**
     * Set active stage and invoke callback
     */
    setStage(stage, details = {}) {
      this.activeStage = stage;
      const metadata = SECURITY_STAGE_METADATA_AR[stage] || {};
      const payload = {
        stage,
        titleAr: metadata.titleAr || stage,
        descriptionAr: metadata.descriptionAr || '',
        ...details
      };

      if (typeof this.onStageChange === 'function') {
        this.onStageChange(stage, payload);
      }
      return payload;
    }

    /**
     * Build authorized headers
     */
    async getHeaders() {
      const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };

      if (this.monitoringKey) {
        headers['x-monitoring-key'] = this.monitoringKey;
      }

      if (typeof this.authTokenResolver === 'function') {
        const token = await this.authTokenResolver();
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
      }

      return headers;
    }

    /**
     * Fetch current overall security status and tool health
     */
    async getStatus() {
      const headers = await this.getHeaders();
      const res = await fetch(`${this.baseUrl}/api/security/status`, {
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
     * Fetch Prometheus exposition metrics
     */
    async getTelemetry() {
      const headers = await this.getHeaders();
      const res = await fetch(`${this.baseUrl}/api/security/telemetry`, {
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
     * Trigger on-demand security scan with progressive stage callbacks
     * @param {Object} [params]
     * @param {string} [params.scanType='all'] - 'all' | 'bandit' | 'owasp_zap' | 'secrets' | 'sca'
     * @param {Function} [params.onProgress]
     * @param {number} [params.pollIntervalMs=100]
     */
    async triggerScan({ scanType = 'all', onProgress = null, pollIntervalMs = 100 } = {}) {
      this._cancelled = false;
      this.setStage(SECURITY_SCAN_STAGES.STARTING, { scanType, progress: 5 });

      const headers = await this.getHeaders();
      const res = await fetch(`${this.baseUrl}/api/security/scan/trigger`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ scanType })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const normalized = this.normalizeError(res.status, errData);
        this.setStage(SECURITY_SCAN_STAGES.FAILED, { error: normalized.message });
        throw normalized;
      }

      const launchData = await res.json();
      const scanId = launchData.scanId || launchData.id;

      if (!scanId) {
        throw new Error('Server returned invalid scan launch response without scanId.');
      }

      return await this.pollScanProgress(scanId, { onProgress, pollIntervalMs });
    }

    /**
     * Poll scan progress until terminal state (completed, failed, cancelled)
     * @param {string} scanId
     * @param {Object} [options]
     */
    async pollScanProgress(scanId, { onProgress = null, pollIntervalMs = 100 } = {}) {
      return new Promise((resolve, reject) => {
        let attempts = 0;
        const maxAttempts = 300;

        const checkProgress = async () => {
          if (this._cancelled) {
            this.setStage(SECURITY_SCAN_STAGES.CANCELLED, { scanId, progress: 0 });
            return resolve({
              id: scanId,
              status: 'cancelled',
              messageAr: 'تم إلغاء عملية الفحص الأمني.'
            });
          }

          attempts++;
          if (attempts > maxAttempts) {
            clearInterval(this._activeScanPollInterval);
            const timeoutErr = this.normalizeError(408, { error: 'SCANNER_TIMEOUT' });
            this.setStage(SECURITY_SCAN_STAGES.FAILED, { error: timeoutErr.message });
            return reject(timeoutErr);
          }

          try {
            const headers = await this.getHeaders();
            const res = await fetch(`${this.baseUrl}/api/security/scan/${scanId}`, {
              method: 'GET',
              headers
            });

            if (!res.ok) {
              clearInterval(this._activeScanPollInterval);
              const errData = await res.json().catch(() => ({}));
              const normalized = this.normalizeError(res.status, errData);
              this.setStage(SECURITY_SCAN_STAGES.FAILED, { error: normalized.message });
              return reject(normalized);
            }

            const data = await res.json();
            const scan = data.scan || data;
            const progress = typeof scan.progress === 'number' ? scan.progress : 0;
            const currentStage = scan.currentStage || scan.stage || SECURITY_SCAN_STAGES.STARTING;

            this.setStage(currentStage, {
              scanId,
              progress,
              stepName: scan.stepName || currentStage,
              highMedIssues: scan.highMedIssues || 0
            });

            if (typeof onProgress === 'function') {
              onProgress({
                scanId,
                progress,
                status: scan.status,
                currentStage,
                stepName: scan.stepName,
                results: scan.results
              });
            }

            if (scan.status === 'completed') {
              clearInterval(this._activeScanPollInterval);
              this.setStage(SECURITY_SCAN_STAGES.COMPLETED, {
                scanId,
                progress: 100,
                results: scan.results,
                highMedIssues: scan.highMedIssues || 0
              });
              return resolve(scan);
            }

            if (scan.status === 'failed') {
              clearInterval(this._activeScanPollInterval);
              const errMsg = scan.error || 'VULNERABILITY_GATE_FAILED';
              const normalized = this.normalizeError(500, { error: errMsg, details: scan.errorDetails });
              this.setStage(SECURITY_SCAN_STAGES.FAILED, { error: normalized.message });
              return reject(normalized);
            }

            if (scan.status === 'cancelled') {
              clearInterval(this._activeScanPollInterval);
              this.setStage(SECURITY_SCAN_STAGES.CANCELLED, { scanId });
              return resolve(scan);
            }
          } catch (err) {
            clearInterval(this._activeScanPollInterval);
            const normalized = this.normalizeError(0, { error: err.message });
            this.setStage(SECURITY_SCAN_STAGES.FAILED, { error: normalized.message });
            return reject(normalized);
          }
        };

        this._activeScanPollInterval = setInterval(checkProgress, pollIntervalMs);
        checkProgress();
      });
    }

    /**
     * Cancel an ongoing scan
     */
    async cancelScan(scanId) {
      this._cancelled = true;
      if (this._activeScanPollInterval) {
        clearInterval(this._activeScanPollInterval);
      }

      try {
        const headers = await this.getHeaders();
        await fetch(`${this.baseUrl}/api/security/scan/${scanId}/cancel`, {
          method: 'POST',
          headers
        }).catch(() => {});
      } catch (_) {}

      this.setStage(SECURITY_SCAN_STAGES.CANCELLED, { scanId });
      return { success: true, status: 'cancelled' };
    }

    /**
     * Map HTTP and business error codes to user-friendly Arabic explanations
     */
    normalizeError(statusCode, errorPayload = {}) {
      const rawCode = (errorPayload.error || errorPayload.code || '').toUpperCase();
      let message = SECURITY_SCAN_ERROR_MESSAGES_AR.GENERIC_ERROR;

      if (statusCode === 401 || statusCode === 403 || rawCode.includes('UNAUTHORIZED') || rawCode.includes('FORBIDDEN') || rawCode.includes('PERMISSION')) {
        message = SECURITY_SCAN_ERROR_MESSAGES_AR.UNAUTHORIZED_OPERATOR;
      } else if (statusCode === 429 || rawCode.includes('RATE_LIMIT')) {
        message = SECURITY_SCAN_ERROR_MESSAGES_AR.RATE_LIMIT_EXCEEDED;
      } else if (statusCode === 422 || rawCode.includes('INVALID_PARAM')) {
        message = SECURITY_SCAN_ERROR_MESSAGES_AR.INVALID_SCAN_PARAMETERS;
      } else if (statusCode === 400 && (rawCode.includes('BOUNDARY') || rawCode.includes('SSRF'))) {
        message = SECURITY_SCAN_ERROR_MESSAGES_AR.TARGET_BOUNDARY_VIOLATION;
      } else if (statusCode === 408 || rawCode.includes('TIMEOUT')) {
        message = SECURITY_SCAN_ERROR_MESSAGES_AR.SCANNER_TIMEOUT;
      } else if (statusCode === 500 && (rawCode.includes('VULNERABILITY') || rawCode.includes('GATE_FAIL'))) {
        message = SECURITY_SCAN_ERROR_MESSAGES_AR.VULNERABILITY_GATE_FAILED;
      } else if (statusCode === 0 || rawCode.includes('FETCH') || rawCode.includes('NETWORK')) {
        message = SECURITY_SCAN_ERROR_MESSAGES_AR.NETWORK_ERROR;
      } else if (errorPayload.message) {
        message = errorPayload.message;
      }

      const err = new Error(message);
      err.statusCode = statusCode;
      err.code = rawCode || 'SECURITY_SCAN_ERROR';
      err.details = errorPayload.details || null;
      return err;
    }
  }

  SecurityScanningClient.STAGES = SECURITY_SCAN_STAGES;
  SecurityScanningClient.STAGE_METADATA_AR = SECURITY_STAGE_METADATA_AR;
  SecurityScanningClient.ERROR_MESSAGES_AR = SECURITY_SCAN_ERROR_MESSAGES_AR;

  return SecurityScanningClient;
});
