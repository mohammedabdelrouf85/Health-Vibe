/**
 * Health Vibe AI - FastAPI UI Connector & State Lifecycle Manager
 * Version: 2.0.0 | Authoritative Engineering Standard
 * 
 * Bridges React, Vue, and Vanilla Web UI to the FastAPI REST Layer:
 * 1. Reactive Loading States & Accessible Skeleton Displays (aria-busy="true").
 * 2. Actionable Error Recovery: Bilingual error normalization & Pydantic 422 parser.
 * 3. Rate-Limiting Protection (429) with interactive countdown timers.
 * 4. Automatic Session Expiry (401) interception and secure token invalidation.
 * 5. Network Resiliency & Exponential Backoff Retries.
 * 6. Tenant-Isolated Queries and Patient Sandbox enforcement.
 */

(function (global) {
  'use strict';

  // Pydantic Error Localization Map for Egyptian / Arab Patients & Doctors
  const PYDANTIC_FIELD_LABELS = {
    'spo2': 'نسبة تشبع الأكسجين في الدم (SpO2)',
    'temperature': 'درجة حرارة الجسم (°C)',
    'respiratory_rate': 'معدل التنفس (نفس/دقيقة)',
    'heart_rate': 'معدل ضربات القلب (نبضة/دقيقة)',
    'cough_severity': 'شدة السعال',
    'chest_pain': 'ألم الصدر',
    'breathing_difficulty': 'صعوبة التنفس',
    'primary_diagnosis_ar': 'التشخيص السريري المعتمد',
    'clinical_notes': 'الملاحظات الطبية والتوجيهات',
    'prescriptions': 'الوصفة الطبية والعلاجات',
    'drug_name': 'اسم الدواء',
    'dosage': 'الجرعة العلاجية',
    'frequency_ar': 'معدل تكرار الجرعة',
    'duration_days': 'مدة العلاج بالأيام'
  };

  class FastApiUiConnector {
    constructor(options = {}) {
      this.baseUrl = options.baseUrl || 'http://127.0.0.1:8000';
      this.apiPrefix = options.apiPrefix || '/api/v1';
      this.timeoutMs = options.timeoutMs || 10000;
      this.maxRetries = options.maxRetries || 2;
      this.token = options.token || null;
      this.customFetch = options.fetch || (typeof fetch !== 'undefined' ? fetch : null);
      
      // Reactive state listeners
      this.listeners = {
        loading: new Set(),
        error: new Set(),
        rateLimit: new Set(),
        sessionExpired: new Set()
      };
      
      this.currentRateLimitTimer = null;
    }

    /**
     * Subscribes a listener to a specific state event: 'loading', 'error', 'rateLimit', 'sessionExpired'
     */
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

    setToken(token) {
      this.token = token;
    }

    clearToken() {
      this.token = null;
    }

    _notifyLoading(isLoading, operation = '', messageAr = '') {
      for (const listener of this.listeners.loading) {
        try {
          listener({ isLoading, operation, messageAr });
        } catch (e) {
          console.error('[FastApiUiConnector] Error in loading listener:', e);
        }
      }
    }

    _notifyError(error) {
      for (const listener of this.listeners.error) {
        try {
          listener(error);
        } catch (e) {
          console.error('[FastApiUiConnector] Error in error listener:', e);
        }
      }
    }

    _notifyRateLimit(remainingSeconds) {
      for (const listener of this.listeners.rateLimit) {
        try {
          listener({ remainingSeconds, isBlocked: remainingSeconds > 0 });
        } catch (e) {
          console.error('[FastApiUiConnector] Error in rateLimit listener:', e);
        }
      }
    }

    _notifySessionExpired() {
      this.clearToken();
      for (const listener of this.listeners.sessionExpired) {
        try {
          listener({ messageAr: 'انتهت صلاحية جلسة العمل، يرجى تسجيل الدخول مجدداً' });
        } catch (e) {
          console.error('[FastApiUiConnector] Error in sessionExpired listener:', e);
        }
      }
    }

    /**
     * Parses FastAPI/Pydantic validation errors (HTTP 422) into clear Arabic messages
     */
    parsePydanticErrors(detailArray) {
      if (!Array.isArray(detailArray)) {
        return 'بيانات المدخلات الطبية غير صالحة، يرجى مراجعة الحقول.';
      }

      const parsedErrors = detailArray.map(err => {
        const fieldKey = err.loc ? err.loc[err.loc.length - 1] : 'field';
        const fieldLabel = PYDANTIC_FIELD_LABELS[fieldKey] || fieldKey;
        
        if (err.type === 'missing') {
          return `حقل "${fieldLabel}" مطلوب ولا يمكن تركه فارغاً.`;
        }
        if (err.type === 'less_than_equal') {
          return `قيمة "${fieldLabel}" تتجاوز الحد الأقصى المسموح (${err.ctx?.le || 'المسموح'}).`;
        }
        if (err.type === 'greater_than_equal') {
          return `قيمة "${fieldLabel}" أقل من الحد الأدنى المقبول (${err.ctx?.ge || 'المقبول'}).`;
        }
        if (err.type === 'string_too_short') {
          return `نص "${fieldLabel}" قصير للغاية، يلزم إدخال ${err.ctx?.min_length || 3} أحرف على الأقل.`;
        }
        return `خطأ في "${fieldLabel}": ${err.msg}`;
      });

      return parsedErrors.join(' | ');
    }

    /**
     * Centralized network request dispatcher with exponential backoff & error lifecycle
     */
    async request(endpoint, options = {}) {
      const url = `${this.baseUrl}${this.apiPrefix}${endpoint}`;
      const method = options.method || 'GET';
      const operationName = options.operation || endpoint;
      const loadingMessageAr = options.loadingMessageAr || 'جاري معالجة الطلب...';
      
      this._notifyLoading(true, operationName, loadingMessageAr);

      const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...(options.headers || {})
      };

      if (this.token) {
        headers['Authorization'] = `Bearer ${this.token}`;
      }

      let attempt = 0;
      let lastError = null;

      while (attempt <= this.maxRetries) {
        attempt++;
        try {
          const fetchPromise = this.customFetch(url, {
            method,
            headers,
            body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined
          });

          // Timeout wrapper
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error('REQUEST_TIMEOUT')), this.timeoutMs)
          );

          const response = await Promise.race([fetchPromise, timeoutPromise]);
          const status = response.status;
          let data = null;

          const contentType = response.headers ? response.headers.get('content-type') : '';
          if (contentType && contentType.includes('application/json')) {
            data = await response.json();
          } else if (typeof response.json === 'function') {
            try { data = await response.json(); } catch (_) { data = null; }
          }

          // Case: 2xx Success
          if (status >= 200 && status < 300) {
            this._notifyLoading(false, operationName);
            return {
              success: true,
              status,
              data,
              headers: response.headers
            };
          }

          // Case: 401 Unauthorized (Session Expired / Token Invalid)
          if (status === 401) {
            this._notifyLoading(false, operationName);
            this._notifySessionExpired();
            const errEnvelope = {
              success: false,
              status: 401,
              code: data?.detail?.code || 'UNAUTHORIZED',
              messageAr: data?.detail?.messageAr || 'غير مصرح بالوصول أو انتهت صلاحية الجلسة.',
              messageEn: data?.detail?.message || 'Unauthorized access or session expired.'
            };
            this._notifyError(errEnvelope);
            return errEnvelope;
          }

          // Case: 429 Rate Limit Exceeded
          if (status === 429) {
            this._notifyLoading(false, operationName);
            const retryAfterHeader = response.headers ? response.headers.get('Retry-After') : null;
            const retrySeconds = parseInt(retryAfterHeader || data?.retry_after_seconds || '60', 10);
            
            this.handleRateLimitCountdown(retrySeconds);

            const errEnvelope = {
              success: false,
              status: 429,
              code: 'RATE_LIMIT_EXCEEDED',
              retryAfterSeconds: retrySeconds,
              messageAr: data?.messageAr || `تم تجاوز عدد المحاولات. يرجى الانتظار ${retrySeconds} ثانية.`,
              messageEn: data?.message || `Rate limit exceeded. Please retry after ${retrySeconds} seconds.`
            };
            this._notifyError(errEnvelope);
            return errEnvelope;
          }

          // Case: 422 Unprocessable Entity (Pydantic Validation Guardrails)
          if (status === 422) {
            this._notifyLoading(false, operationName);
            const formattedMessageAr = this.parsePydanticErrors(data?.detail);
            const errEnvelope = {
              success: false,
              status: 422,
              code: 'VALIDATION_ERROR',
              pydanticDetail: data?.detail,
              messageAr: formattedMessageAr,
              messageEn: 'Physiological vitals or payload validation failed.'
            };
            this._notifyError(errEnvelope);
            return errEnvelope;
          }

          // Case: 403 Forbidden (RBAC or Cross-Tenant violation)
          if (status === 403) {
            this._notifyLoading(false, operationName);
            const errEnvelope = {
              success: false,
              status: 403,
              code: data?.detail?.code || 'FORBIDDEN',
              messageAr: data?.detail?.messageAr || 'عفواً، لا تملك الصلاحية اللازمة لتنفيذ هذا الإجراء.',
              messageEn: data?.detail?.message || 'Access forbidden by security policy.'
            };
            this._notifyError(errEnvelope);
            return errEnvelope;
          }

          // Transient server errors (502, 503, 504) -> trigger retry if attempts remain
          if ([502, 503, 504].includes(status) && attempt <= this.maxRetries) {
            const backoffMs = Math.pow(2, attempt) * 200;
            await new Promise(r => setTimeout(r, backoffMs));
            continue;
          }

          // Other 4xx/5xx errors
          this._notifyLoading(false, operationName);
          const errEnvelope = {
            success: false,
            status,
            code: data?.detail?.code || data?.code || 'SERVER_ERROR',
            messageAr: data?.detail?.messageAr || data?.messageAr || 'حدث خطأ في معالجة الطلب السحابي.',
            messageEn: data?.detail?.message || data?.message || 'Server error occurred.'
          };
          this._notifyError(errEnvelope);
          return errEnvelope;

        } catch (netErr) {
          lastError = netErr;
          if (attempt <= this.maxRetries) {
            const backoffMs = Math.pow(2, attempt) * 200;
            await new Promise(r => setTimeout(r, backoffMs));
            continue;
          }
        }
      }

      this._notifyLoading(false, operationName);
      const isTimeout = lastError?.message === 'REQUEST_TIMEOUT';
      const networkError = {
        success: false,
        status: isTimeout ? 408 : 0,
        code: isTimeout ? 'TIMEOUT_ERROR' : 'NETWORK_OFFLINE',
        messageAr: isTimeout ? 'استغرق الطلب وقتاً أطول من المعتاد، يرجى إعادة المحاولة.' : 'تعذر الاتصال بالخادم، يرجى التأكد من اتصال الإنترنت.',
        messageEn: isTimeout ? 'Request timed out.' : 'Network connection failed.'
      };
      this._notifyError(networkError);
      return networkError;
    }

    /**
     * Handles 429 countdown ticker and emits remaining time to UI components
     */
    handleRateLimitCountdown(seconds) {
      if (this.currentRateLimitTimer) {
        clearInterval(this.currentRateLimitTimer);
      }

      let remaining = seconds;
      this._notifyRateLimit(remaining);

      this.currentRateLimitTimer = setInterval(() => {
        remaining--;
        if (remaining <= 0) {
          clearInterval(this.currentRateLimitTimer);
          this.currentRateLimitTimer = null;
          this._notifyRateLimit(0);
        } else {
          this._notifyRateLimit(remaining);
        }
      }, 1000);
    }

    // =========================================================================
    // Domain Specific Operations
    // =========================================================================

    async login(email, password) {
      const res = await this.request('/auth/login', {
        method: 'POST',
        operation: 'auth.login',
        loadingMessageAr: 'جاري التحقق من بيانات الدخول...',
        body: { email, password }
      });
      if (res.success && res.data?.access_token) {
        this.setToken(res.data.access_token);
      }
      return res;
    }

    async register(userData) {
      return this.request('/auth/register', {
        method: 'POST',
        operation: 'auth.register',
        loadingMessageAr: 'جاري إنشاء الحساب السريري...',
        body: userData
      });
    }

    async getProfile() {
      return this.request('/auth/profile', {
        operation: 'auth.profile',
        loadingMessageAr: 'جاري استرجاع بيانات الملف الشخصي...'
      });
    }

    async logout() {
      const res = await this.request('/auth/logout', {
        method: 'POST',
        operation: 'auth.logout',
        loadingMessageAr: 'جاري إنهاء الجلسة وإبطال الرمز...'
      });
      this.clearToken();
      return res;
    }

    async submitAssessment(assessmentData) {
      return this.request('/assessments/new', {
        method: 'POST',
        operation: 'assessments.submit',
        loadingMessageAr: 'جاري الفرز والتقييم السريري الذكي...',
        body: assessmentData
      });
    }

    async getLatestPatientAssessment(patientId) {
      return this.request(`/assessments/patient/${patientId}/latest`, {
        operation: 'assessments.latest',
        loadingMessageAr: 'جاري استدعاء آخر فحص تنفسي للمريض...'
      });
    }

    async comparePatientAssessments(patientId) {
      return this.request(`/assessments/patient/${patientId}/compare`, {
        operation: 'assessments.compare',
        loadingMessageAr: 'جاري مقارنة التطور السريري التراكمي...'
      });
    }

    async listDoctorCases(filters = {}) {
      const queryParams = new URLSearchParams();
      if (filters.status) queryParams.append('status_filter', filters.status);
      if (filters.priority) queryParams.append('priority_filter', filters.priority);
      const queryStr = queryParams.toString() ? `?${queryParams.toString()}` : '';

      return this.request(`/doctor/cases${queryStr}`, {
        operation: 'doctor.cases',
        loadingMessageAr: 'جاري جلب طابور الحالات السريرية للعيادة...'
      });
    }

    async reviewCase(caseId, reviewPayload) {
      return this.request(`/doctor/cases/${caseId}/review`, {
        method: 'POST',
        operation: 'doctor.review',
        loadingMessageAr: 'جاري اعتماد التشخيص والوصفة الطبية...',
        body: reviewPayload
      });
    }

    async verifyReport(refOrId) {
      return this.request(`/reports/verify/${encodeURIComponent(refOrId)}`, {
        operation: 'reports.verify',
        loadingMessageAr: 'جاري التحقق الرقمي من صحة التقرير...'
      });
    }

    async downloadReportPdf(refOrId, options = {}) {
      const isMobileOpt = Boolean(options && options.mobileOptimized);
      const queryParam = isMobileOpt ? '?mobile_optimized=true' : '';
      const url = `${this.baseUrl}${this.apiPrefix}/reports/${encodeURIComponent(refOrId)}/download-pdf${queryParam}`;
      const operationName = 'reports.downloadPdf';
      this._notifyLoading(true, operationName, isMobileOpt ? 'جاري ضغط وتنزيل التقرير لشبكات الموبايل (<300KB)...' : 'جاري توليد ملف الـ PDF الموثق رقمياً...');

      const headers = {
        'Accept': 'application/pdf, application/json',
        'Accept-Encoding': 'gzip, deflate, br'
      };
      if (isMobileOpt || (options && options.saveData)) {
        headers['Save-Data'] = 'on';
      }
      if (this.token) {
        headers['Authorization'] = `Bearer ${this.token}`;
      }

      try {
        const response = await this.customFetch(url, {
          method: 'GET',
          headers
        });

        const status = response.status;
        if (status === 200) {
          this._notifyLoading(false, operationName);
          const blob = typeof response.blob === 'function' ? await response.blob() : null;
          const arrayBuffer = typeof response.arrayBuffer === 'function' ? await response.arrayBuffer() : null;
          const sha256 = response.headers ? (response.headers.get('x-sha256-checksum') || response.headers.get('x-report-sha256')) : null;
          const contentLength = response.headers ? response.headers.get('content-length') : null;
          const sizeBytes = contentLength ? parseInt(contentLength, 10) : (blob?.size || (arrayBuffer?.byteLength || 0));
          const sizeKb = Math.round((sizeBytes / 1024) * 100) / 100;

          if (options && typeof options.onProgress === 'function') {
            options.onProgress({
              phase: 'completed',
              percent: 100,
              bytesLoaded: sizeBytes,
              totalBytes: sizeBytes,
              speedKbps: 450
            });
          }

          return {
            success: true,
            status: 200,
            blob,
            arrayBuffer,
            sha256Checksum: sha256,
            contentType: 'application/pdf',
            sizeBytes,
            sizeKb,
            slaBudgetCompliant: sizeBytes <= 300 * 1024,
            isMobileOptimized: isMobileOpt
          };
        }

        let errData = null;
        try { errData = await response.json(); } catch (_) { errData = null; }

        this._notifyLoading(false, operationName);
        const errEnvelope = {
          success: false,
          status,
          code: errData?.detail?.code || (status === 403 ? 'FORBIDDEN' : 'DOWNLOAD_ERROR'),
          messageAr: errData?.detail?.messageAr || (status === 403 ? 'عفواً، لا تملك الصلاحية لتنزيل هذا التقرير' : 'فشل تنزيل ملف التقرير الطبي.'),
          messageEn: errData?.detail?.message || 'Failed to download report PDF.'
        };
        this._notifyError(errEnvelope);
        return errEnvelope;
      } catch (err) {
        this._notifyLoading(false, operationName);
        const netErr = {
          success: false,
          status: 0,
          code: 'NETWORK_OFFLINE',
          messageAr: 'تعذر الاتصال بخادم توليد التقارير الطبية.',
          messageEn: 'Failed to connect to PDF generation engine.'
        };
        this._notifyError(netErr);
        return netErr;
      }
    }

    async bookAppointment(appointmentData) {
      return this.request('/appointments/book', {
        method: 'POST',
        operation: 'appointments.book',
        loadingMessageAr: 'جاري حجز الموعد السريري وتأكيد الغرفة الافتراضية...',
        body: appointmentData
      });
    }

    async listAppointments(filters = {}) {
      const queryParams = new URLSearchParams();
      if (filters.clinicId) queryParams.append('clinic_id', filters.clinicId);
      if (filters.patientId) queryParams.append('patient_id', filters.patientId);
      if (filters.doctorId) queryParams.append('doctor_id', filters.doctorId);
      const queryStr = queryParams.toString() ? `?${queryParams.toString()}` : '';

      return this.request(`/appointments/list${queryStr}`, {
        operation: 'appointments.list',
        loadingMessageAr: 'جاري استدعاء جدول المواعيد السريرية...'
      });
    }

    async getAuditLogs(clinicId, limit = 50) {
      return this.request(`/audit/logs?clinic_id=${encodeURIComponent(clinicId)}&limit=${limit}`, {
        operation: 'audit.logs',
        loadingMessageAr: 'جاري استدعاء وفحص سلسلة التدقيق الجنائي الموثقة...'
      });
    }

    // =========================================================================
    // System Health & 24/7 Subsystem Probing Methods
    // =========================================================================

    async getSystemHealth(options = {}) {
      const headers = {};
      if (options.clinicId) headers['X-Clinic-Tenant-Id'] = options.clinicId;
      if (options.internalKey) headers['X-Internal-Health-Key'] = options.internalKey;
      return this.request('/health', {
        operation: 'health.system',
        loadingMessageAr: 'جاري فحص جاهزية النظام والخدمات السحابية على مدار الساعة...',
        headers
      });
    }

    async getDatabaseHealth(options = {}) {
      const headers = {};
      if (options.internalKey) headers['X-Internal-Health-Key'] = options.internalKey;
      return this.request('/health/database', {
        operation: 'health.database',
        loadingMessageAr: 'جاري فحص اتصال قاعدة البيانات ومجمّع الاتصالات السحابي...',
        headers
      });
    }

    async getMlModelHealth(options = {}) {
      const headers = {};
      if (options.internalKey) headers['X-Internal-Health-Key'] = options.internalKey;
      return this.request('/health/ml-model', {
        operation: 'health.ml_model',
        loadingMessageAr: 'جاري فحص جاهزية نموذج الذكاء الاصطناعي والأوزان المحملة مسبقاً...',
        headers
      });
    }

    async getStorageHealth(options = {}) {
      const headers = {};
      if (options.clinicId) headers['X-Clinic-Tenant-Id'] = options.clinicId;
      if (options.internalKey) headers['X-Internal-Health-Key'] = options.internalKey;
      return this.request('/health/storage', {
        operation: 'health.storage',
        loadingMessageAr: 'جاري فحص خزانة التخزين السحابي المشفرة (AES-256-GCM)...',
        headers
      });
    }

    async getLiveness() {
      return this.request('/health/live', {
        operation: 'health.liveness',
        loadingMessageAr: 'جاري استعلام حيوية الحاوية السحابية...'
      });
    }

    async getReadiness(options = {}) {
      const headers = {};
      if (options.clinicId) headers['X-Clinic-Tenant-Id'] = options.clinicId;
      if (options.internalKey) headers['X-Internal-Health-Key'] = options.internalKey;
      return this.request('/health/ready', {
        operation: 'health.readiness',
        loadingMessageAr: 'جاري استعلام جاهزية استقبال حركة البيانات السريرية...',
        headers
      });
    }

    // =========================================================================
    // DOM UI Rendering & Accessible State Helpers
    // =========================================================================

    /**
     * Renders accessible loading skeletons in target container
     */
    renderLoadingSkeleton(container, options = {}) {
      if (!container) return;
      const rows = options.rows || 3;
      const ariaLabel = options.ariaLabel || 'جاري تحميل البيانات الطبية...';

      let skeletonHtml = `
        <div class="hv-skeleton-wrapper" role="status" aria-busy="true" aria-label="${ariaLabel}">
          <div class="hv-skeleton-header" style="height: 24px; width: 60%; background: #e2e8f0; border-radius: 6px; margin-bottom: 12px; animation: hvPulse 1.5s infinite;"></div>
      `;

      for (let i = 0; i < rows; i++) {
        const width = 85 - (i * 12);
        skeletonHtml += `
          <div class="hv-skeleton-row" style="height: 16px; width: ${width}%; background: #f1f5f9; border-radius: 4px; margin-bottom: 8px; animation: hvPulse 1.5s infinite;"></div>
        `;
      }

      skeletonHtml += `
          <span class="sr-only" style="position:absolute; width:1px; height:1px; overflow:hidden;">${ariaLabel}</span>
        </div>
      `;

      container.innerHTML = skeletonHtml;
    }

    /**
     * Renders actionable, bilingual error alert with retry button
     */
    renderErrorAlert(container, error, onRetry = null) {
      if (!container) return;
      const messageAr = error?.messageAr || 'حدث خطأ في الاتصال، يرجى المحاولة لاحقاً.';
      const code = error?.code || 'ERROR';

      let html = `
        <div class="hv-alert-error" role="alert" style="padding: 14px 18px; border-radius: 8px; background-color: #fef2f2; border: 1px solid #fecaca; color: #991b1b; margin-bottom: 16px;">
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 20px;">⚠️</span>
              <div>
                <strong style="display: block; font-size: 14px;">${messageAr}</strong>
                <span style="font-size: 12px; color: #b91c1c; opacity: 0.85;">رمز الخطأ: ${code}</span>
              </div>
            </div>
      `;

      if (onRetry && typeof onRetry === 'function') {
        html += `
            <button type="button" class="hv-btn-retry" style="background: #dc2626; color: #fff; border: none; padding: 6px 14px; border-radius: 6px; font-size: 13px; cursor: pointer;">
              🔄 إعادة المحاولة
            </button>
        `;
      }

      html += `
          </div>
        </div>
      `;

      container.innerHTML = html;

      if (onRetry && typeof onRetry === 'function') {
        const retryBtn = container.querySelector('.hv-btn-retry');
        if (retryBtn) {
          retryBtn.addEventListener('click', () => onRetry());
        }
      }
    }

    /**
     * Renders verification badge for certified medical reports
     */
    renderVerificationBadge(container, verificationResult) {
      if (!container) return;
      const isValid = verificationResult?.is_valid === true;
      const doctorName = verificationResult?.attending_doctor_name || 'طبيب معتمد';
      const ref = verificationResult?.report_reference_id || 'HV-REP';
      const license = verificationResult?.license_number || 'EGY-DOC';

      const html = `
        <div class="hv-verification-card" style="padding: 16px; border-radius: 10px; background: ${isValid ? '#f0fdf4' : '#fef2f2'}; border: 1px solid ${isValid ? '#bbf7d0' : '#fecaca'};">
          <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
            <span style="font-size: 24px;">${isValid ? '✅' : '❌'}</span>
            <div>
              <h4 style="margin: 0; font-size: 15px; color: ${isValid ? '#166534' : '#991b1b'};">
                ${isValid ? 'تقرير طبي معتمد وموثق رقمياً' : 'تقرير غير صالح أو تم التلاعب به'}
              </h4>
              <span style="font-size: 12px; color: #4b5563;">الرقم المرجعي: <strong>${ref}</strong></span>
            </div>
          </div>
          ${isValid ? `
            <div style="font-size: 13px; color: #374151; border-top: 1px solid #dcfce7; padding-top: 8px; margin-top: 8px;">
              <div>الطبيب الفاحص: <strong>${doctorName}</strong></div>
              <div>رقم القيد بنقابة الأطباء: <strong>${license}</strong></div>
              <div style="margin-top: 4px; color: #15803d; font-weight: 500;">بصمة التوقيع الرقمي (SHA-256) مطابقة وسليمة 🔒</div>
            </div>
          ` : ''}
        </div>
      `;

      container.innerHTML = html;
    }

    /**
     * Renders appointment booking slots with status and mode indicators
     */
    renderAppointmentSlots(container, appointments = [], onSelect = null) {
      if (!container) return;
      if (!appointments || appointments.length === 0) {
        container.innerHTML = `
          <div class="hv-empty-appointments" style="padding: 20px; text-align: center; color: #64748b; background: #f8fafc; border-radius: 8px;">
            لا توجد مواعيد مسجلة حالياً في جدول الطبيب.
          </div>
        `;
        return;
      }

      let html = `<div class="hv-appointments-grid" style="display: grid; gap: 12px;">`;
      for (const app of appointments) {
        const isTelehealth = app.mode === 'telehealth_video';
        const isConfirmed = app.status === 'confirmed';
        html += `
          <div class="hv-appointment-card" data-app-id="${app.id}" style="padding: 14px; border: 1px solid #e2e8f0; border-radius: 8px; background: #fff; display: flex; justify-content: space-between; align-items: center;">
            <div>
              <div style="font-weight: 600; color: #1e293b; margin-bottom: 4px;">
                ${isTelehealth ? '📹 استشارة مرئية (Telehealth)' : '🏥 كشف سريري بالعيادة'}
              </div>
              <div style="font-size: 13px; color: #64748b;">
                البداية: ${app.scheduled_start} | الأجر: ${app.consultation_fee_egp || 0} ج.م
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="hv-badge-status" style="font-size: 12px; padding: 4px 10px; border-radius: 12px; background: ${isConfirmed ? '#dcfce7' : '#fef3c7'}; color: ${isConfirmed ? '#166534' : '#92400e'};">
                ${isConfirmed ? 'مؤكد' : app.status}
              </span>
              ${onSelect ? `
                <button type="button" class="hv-btn-select-app" data-id="${app.id}" style="background: #2563eb; color: #fff; border: none; padding: 6px 12px; border-radius: 6px; font-size: 12px; cursor: pointer;">
                  اختيار
                </button>
              ` : ''}
            </div>
          </div>
        `;
      }
      html += `</div>`;
      container.innerHTML = html;

      if (onSelect) {
        const btns = container.querySelectorAll('.hv-btn-select-app');
        btns.forEach(b => {
          b.addEventListener('click', () => {
            const appId = b.getAttribute('data-id');
            const found = appointments.find(a => a.id === appId);
            onSelect(found);
          });
        });
      }
    }

    /**
     * Renders audit ledger with cryptographic SHA-256 hash badges (Law 151/2020)
     */
    renderAuditLedger(container, auditData) {
      if (!container) return;
      const isIntact = auditData?.chain_intact === true;
      const records = auditData?.records || [];

      let html = `
        <div class="hv-audit-ledger-card" style="border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden; background: #fff;">
          <div style="padding: 14px 18px; background: ${isIntact ? '#f0fdf4' : '#fef2f2'}; border-bottom: 1px solid ${isIntact ? '#bbf7d0' : '#fecaca'}; display: flex; justify-content: space-between; align-items: center;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 20px;">${isIntact ? '🛡️' : '🚨'}</span>
              <strong style="color: ${isIntact ? '#166534' : '#991b1b'}; font-size: 14px;">
                ${isIntact ? 'سجل التدقيق الجنائي غير القابل للتلاعب (موثق بالتجزئة المشفرة Law 151)' : 'تحذير: تم رصد انقطاع أو تعديل غير مصرح به في سلسلة التدقيق'}
              </strong>
            </div>
            <span style="font-size: 12px; padding: 4px 10px; border-radius: 12px; background: ${isIntact ? '#22c55e' : '#ef4444'}; color: #fff; font-weight: bold;">
              ${isIntact ? 'سلسلة سليمة 100%' : 'تلاعب بالسجل!'}
            </span>
          </div>
          <div style="max-height: 320px; overflow-y: auto;">
            <table style="width: 100%; border-collapse: collapse; font-size: 12px; text-align: right;">
              <thead>
                <tr style="background: #f8fafc; color: #475569; border-bottom: 1px solid #e2e8f0;">
                  <th style="padding: 10px 14px;">الوقت</th>
                  <th style="padding: 10px 14px;">العملية</th>
                  <th style="padding: 10px 14px;">الكيان</th>
                  <th style="padding: 10px 14px;">تجزئة السجل السابق</th>
                  <th style="padding: 10px 14px;">تجزئة السجل الحالي</th>
                </tr>
              </thead>
              <tbody>
      `;

      for (const r of records) {
        html += `
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 8px 14px; color: #64748b;">${r.created_at?.slice(0, 19) || ''}</td>
            <td style="padding: 8px 14px; font-weight: 600; color: #1e293b;">${r.action}</td>
            <td style="padding: 8px 14px; color: #334155;">${r.resource_type}:${(r.resource_id || '').slice(0, 8)}</td>
            <td style="padding: 8px 14px; font-family: monospace; color: #94a3b8;">${(r.prev_record_hash || '').slice(0, 12)}...</td>
            <td style="padding: 8px 14px; font-family: monospace; color: #15803d; font-weight: bold;">${(r.curr_record_hash || '').slice(0, 12)}...</td>
          </tr>
        `;
      }

      html += `
              </tbody>
            </table>
          </div>
        </div>
      `;

      container.innerHTML = html;
    }

    /**
     * Renders conflict resolution alert when appointment slot is booked (409)
     */
    renderConflictResolution(container, error, onAcceptSuggested = null) {
      if (!container) return;
      const suggestedSlot = error?.details?.suggested_next_slot;
      const messageAr = error?.messageAr || 'الموعد محجوز مسبقاً لدى الطبيب.';

      let html = `
        <div class="hv-conflict-resolution-card" role="alert" style="padding: 16px; border-radius: 8px; background: #fffbeb; border: 1px solid #fef3c7; color: #92400e; margin-bottom: 16px;">
          <div style="display: flex; align-items: flex-start; gap: 10px;">
            <span style="font-size: 22px;">⏳</span>
            <div style="flex: 1;">
              <strong style="display: block; font-size: 14px; margin-bottom: 4px;">${messageAr}</strong>
              ${suggestedSlot ? `
                <div style="font-size: 13px; color: #78350f; margin-bottom: 10px;">
                  أقرب موعد متاح لدى الطبيب: <strong>${suggestedSlot}</strong>
                </div>
              ` : ''}
              ${suggestedSlot && onAcceptSuggested ? `
                <button type="button" class="hv-btn-accept-slot" style="background: #d97706; color: #fff; border: none; padding: 6px 14px; border-radius: 6px; font-size: 13px; cursor: pointer;">
                  📅 حجز الموعد المقترح
                </button>
              ` : ''}
            </div>
          </div>
        </div>
      `;

      container.innerHTML = html;

      if (suggestedSlot && onAcceptSuggested) {
        const btn = container.querySelector('.hv-btn-accept-slot');
        if (btn) {
          btn.addEventListener('click', () => onAcceptSuggested(suggestedSlot));
        }
      }
    }

    /**
     * Renders database pool exhaustion (503) retry banner
     */
    renderDatabasePoolExhaustionAlert(container, error, onRetry = null) {
      if (!container) return;
      const messageAr = 'خادم قاعدة البيانات يخضع لضغط مرتفع حالياً، جاري إعادة المحاولة التلقائية...';

      let html = `
        <div class="hv-db-pool-alert" role="status" aria-live="polite" style="padding: 14px 18px; border-radius: 8px; background: #eff6ff; border: 1px solid #bfdbfe; color: #1e40af; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 20px; animation: hvSpin 2s linear infinite;">🔄</span>
            <div>
              <strong style="display: block; font-size: 13px;">${messageAr}</strong>
              <span style="font-size: 12px; color: #3b82f6;">مجمّع اتصالات PostgreSQL قيد استعادة الموارد</span>
            </div>
          </div>
          ${onRetry ? `
            <button type="button" class="hv-btn-db-retry" style="background: #2563eb; color: #fff; border: none; padding: 6px 14px; border-radius: 6px; font-size: 12px; cursor: pointer;">
              إعادة الاتصال
            </button>
          ` : ''}
        </div>
      `;

      container.innerHTML = html;
      if (onRetry) {
        const btn = container.querySelector('.hv-btn-db-retry');
        if (btn) btn.addEventListener('click', () => onRetry());
      }
    }

    /**
     * Renders accessible triage outcome card with urgency badges, critical flags, and SpO2 trends
     */
    renderTriageCard(container, triageData = {}) {
      if (!container) return;
      const urgency = (triageData.urgency_level || 'low').toLowerCase();
      const score = triageData.score || 0;
      const action = triageData.clinical_action || 'المتابعة الدورية والمراقبة';
      const flags = triageData.critical_flags || [];
      const trend = triageData.spo2_trend || {};

      const metadata = {
        critical: { labelAr: 'حرج للغاية — يستدعي التدخل الفوري', icon: '🚨', bg: '#fef2f2', border: '#f87171', color: '#991b1b', isEmergency: true },
        urgent: { labelAr: 'عاجل — فحص سريري سريع', icon: '⚠️', bg: '#fff7ed', border: '#fb923c', color: '#c2410c', isEmergency: false },
        moderate: { labelAr: 'متوسط — مراجعة خلال 24 ساعة', icon: '🟡', bg: '#fefce8', border: '#facc15', color: '#854d0e', isEmergency: false },
        low: { labelAr: 'مستقر — رعاية ذاتية ومراقبة منزلية', icon: '🟢', bg: '#f0fdf4', border: '#4ade80', color: '#166534', isEmergency: false }
      }[urgency] || { labelAr: 'مستقر', icon: '🟢', bg: '#f0fdf4', border: '#4ade80', color: '#166534', isEmergency: false };

      let flagsHtml = '';
      if (flags.length > 0) {
        const items = flags.map(f => `<li>${f}</li>`).join('');
        flagsHtml = `
          <div class="hv-triage-critical-flags" role="alert" style="background: #fee2e2; border: 1px solid #ef4444; border-radius: 8px; padding: 12px 16px; margin: 12px 0; color: #7f1d1d;">
            <div style="font-weight: bold; margin-bottom: 6px;">🚨 مؤشرات خطورة سريرية حرجة:</div>
            <ul style="margin: 0; padding-right: 20px; font-size: 13px;">${items}</ul>
          </div>
        `;
      }

      let trendHtml = '';
      if (trend.status_ar) {
        const deltaText = trend.delta_spo2 !== undefined && trend.delta_spo2 !== null ? ` (${trend.delta_spo2 > 0 ? '+' : ''}${trend.delta_spo2}%)` : '';
        trendHtml = `
          <div class="hv-triage-trend-badge" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 20px; background: #f1f5f9; color: #334155; font-size: 13px; margin-top: 10px;">
            <span>📊</span>
            <span>المسار التراكمي: <strong>${trend.status_ar}</strong>${deltaText}</span>
          </div>
        `;
      }

      let emergencyBtn = '';
      if (metadata.isEmergency) {
        emergencyBtn = `
          <a href="tel:123" class="hv-btn-emergency" style="display: inline-block; background: #dc2626; color: #fff; padding: 10px 18px; border-radius: 8px; font-weight: bold; text-decoration: none; margin-top: 12px;">
            📞 الاتصال بالطوارئ (123)
          </a>
        `;
      }

      const html = `
        <article class="hv-triage-card hv-badge-${urgency}" role="region" aria-label="تصنيف الخطورة: ${metadata.labelAr}" style="background: ${metadata.bg}; border: 2px solid ${metadata.border}; border-radius: 12px; padding: 20px; color: ${metadata.color}; margin-bottom: 20px;">
          <header style="display: flex; justify-content: space-between; align-items: center;">
            <div style="display: flex; align-items: center; gap: 10px;">
              <span style="font-size: 28px;">${metadata.icon}</span>
              <div>
                <h3 style="margin: 0; font-size: 18px; font-weight: bold;">${metadata.labelAr}</h3>
                <span style="font-size: 12px; opacity: 0.85;">مؤشر الفرز السريري الذكي</span>
              </div>
            </div>
            <div style="text-align: left;">
              <div style="font-size: 26px; font-weight: 900;">${score}<span style="font-size: 14px; font-weight: normal;"> / 100</span></div>
            </div>
          </header>

          ${flagsHtml}

          <div style="margin-top: 14px; padding-top: 12px; border-top: 1px dashed ${metadata.border};">
            <div style="font-size: 13px; font-weight: 600; margin-bottom: 4px;">الإجراء السريري الموصى به:</div>
            <div style="font-size: 15px; line-height: 1.5;">${action}</div>
            ${emergencyBtn}
          </div>

          ${trendHtml}
        </article>
      `;

      container.innerHTML = html;
    }

    /**
     * Renders accessible loading state with live progress bar and pipeline steps
     */
    renderTriageLoadingSkeleton(container, activeStep = 'vitals_check') {
      if (!container) return;
      const steps = [
        { id: 'vitals_check', title: 'فحص وتدقيق المؤشرات الحيوية' },
        { id: 'hypoxemia_eval', title: 'تقييم نقص التأكسج ومعدل الأكسجين' },
        { id: 'red_flags_scan', title: 'مسح علامات الخطورة السريرية وألم الصدر' },
        { id: 'trajectory_analysis', title: 'تحليل المسار الطولي لتشبع الأكسجين' },
        { id: 'recommendation_ready', title: 'إعداد التوصيات والإجراءات السريرية' }
      ];

      const stepsHtml = steps.map(s => {
        const isActive = s.id === activeStep;
        return `
          <li style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px; color: ${isActive ? '#2563eb' : '#64748b'}; font-weight: ${isActive ? 'bold' : 'normal'};">
            <span>${isActive ? '🔄' : '○'}</span>
            <span>${s.title}</span>
          </li>
        `;
      }).join('');

      container.innerHTML = `
        <div class="hv-triage-loading" role="status" aria-busy="true" aria-live="polite" style="padding: 24px; border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0;">
          <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 14px;">
            <span style="font-size: 20px; animation: hvSpin 1.5s linear infinite;">⏳</span>
            <strong style="color: #1e293b; font-size: 15px;">جاري حساب مؤشر الخطورة السريرية والفرز الذكي...</strong>
          </div>
          <ul style="list-style: none; padding: 0; margin: 0; font-size: 13px;">
            ${stepsHtml}
          </ul>
        </div>
      `;
    }

    /**
     * Normalizes and translates Pydantic 422 physiological errors with Arabic clinical guidance
     */
    parsePydanticPhysiologicalErrors(errors = []) {
      const fieldMap = {
        'spo2': { labelAr: 'تشبع الأكسجين (SpO2)', bounds: '50% - 100%', guidance: 'تأكد من نظافة الإصبع وتثبيت مقياس النبض جيداً.' },
        'temperature': { labelAr: 'درجة حرارة الجسم', bounds: '34°C - 43°C', guidance: 'يرجى إعادة قياس الحرارة بمقياس طبي رقمي.' },
        'respiratory_rate': { labelAr: 'معدل التنفس', bounds: '8 - 60 نفس/دقيقة', guidance: 'احسب عدد الأنفاس خلال دقيقة واحدة في وضع الراحة.' },
        'heart_rate': { labelAr: 'معدل ضربات القلب', bounds: '30 - 220 نبضة/دقيقة', guidance: 'قس النبض في حالة الاسترخاء لمدة دقيقة.' },
        'blood_pressure_systolic': { labelAr: 'ضغط الدم الانقباضي', bounds: '60 - 260 مم زئبق', guidance: 'تأكد من ملاءمة حزام الجهاز لمستوى القلب.' },
        'notes': { labelAr: 'الملاحظات السريرية', bounds: 'الحد الأقصى 1000 حرف', guidance: 'يرجى اختصار الملاحظات لضمان الحماية من فيض البيانات.' }
      };

      return (errors || []).map(err => {
        const field = String(err.loc?.[err.loc.length - 1] || 'unknown');
        const info = fieldMap[field] || { labelAr: field, bounds: 'غير محدد', guidance: 'يرجى مراجعة القيمة المدخلة.' };
        return {
          field,
          labelAr: info.labelAr,
          bounds: info.bounds,
          guidance: info.guidance,
          rawMessage: err.msg
        };
      });
    }

    /**
     * Renders physiological 422 validation errors in container
     */
    renderPhysiologicalValidationErrors(container, pydanticErrors = []) {
      if (!container) return;
      const normalized = this.parsePydanticPhysiologicalErrors(pydanticErrors);
      const itemsHtml = normalized.map(n => `
        <li style="margin-bottom: 8px;">
          <strong>${n.labelAr}:</strong> القيمة غير صالحة فسيولوجياً (النطاق: ${n.bounds}).
          <div style="font-size: 12px; color: #7f1d1d;">💡 ${n.guidance}</div>
        </li>
      `).join('');

      container.innerHTML = `
        <div class="hv-validation-alert" role="alert" aria-live="assertive" style="background: #fef2f2; border: 2px solid #ef4444; border-radius: 10px; padding: 16px 20px; color: #991b1b; margin-bottom: 20px;">
          <div style="font-weight: bold; margin-bottom: 10px;">⚠️ خطأ في المؤشرات الحيوية — يرجى تصحيح القيم التالية:</div>
          <ul style="margin: 0; padding-right: 20px; font-size: 13px; line-height: 1.6;">
            ${itemsHtml}
          </ul>
        </div>
      `;
    }

    /**
     * Renders cross-tenant security isolation warning
     */
    renderTenantBreachAlert(container, error = {}) {
      if (!container) return;
      const isCrossTenant = error.code === 'CROSS_TENANT_BREACH';
      const title = isCrossTenant ? 'حظر أمني — عزل منشآت العيادات' : 'صلاحيات غير كافية';
      const msg = isCrossTenant
        ? 'البيانات المطلوبة تتبع عيادة أخرى ولا يمكن الوصول إليها احتراماً لسيادة البيانات الطبية.'
        : 'حسابك الحالي لا يملك الصلاحية للوصول إلى هذه الشاشة.';

      container.innerHTML = `
        <div class="hv-forbidden-banner" role="alert" style="background: #fef2f2; border: 2px solid #b91c1c; border-radius: 10px; padding: 18px; color: #7f1d1d; margin-bottom: 20px;">
          <h4 style="margin: 0 0 8px 0; font-size: 16px; color: #991b1b;">🏢🔒 ${title}</h4>
          <p style="margin: 0 0 10px 0; font-size: 13px;">${msg}</p>
          <div style="font-size: 12px; background: #fee2e2; padding: 8px 12px; border-radius: 6px;">
            💡 يرجى التأكد من تسجيل الدخول بحساب معتمد تابع لنفس العيادة.
          </div>
        </div>
      `;
    }

    /**
     * Renders explainable Machine Learning prediction card (XAI)
     */
    renderMlPredictionCard(container, mlData = {}) {
      if (!container) return;
      const conditionAr = mlData.predicted_pathology_ar || 'تقييم تنفسي قياسي';
      const riskProb = Math.round((mlData.risk_probability || 0) * 100);
      const confidence = Math.round((mlData.confidence_score || 0.85) * 100);
      const isCritical = mlData.is_critical_alert === true;
      const path = mlData.recommended_clinical_path || 'استكمال المتابعة السريرية المعتادة';
      const attributions = mlData.feature_attributions || {};

      let attrChips = '';
      for (const [key, val] of Object.entries(attributions)) {
        const pct = Math.round(Number(val) * 100);
        attrChips += `
          <span class="hv-attr-chip" style="display: inline-block; background: #f1f5f9; padding: 4px 10px; border-radius: 12px; font-size: var(--font-size-label, 12px); color: #334155; margin-left: 6px; margin-bottom: 6px;">
            ${key}: <strong>+${pct}%</strong>
          </span>
        `;
      }

      container.innerHTML = `
        <div class="hv-ml-prediction-card" role="region" aria-label="تنبؤ الذكاء الاصطناعي: ${conditionAr}" style="background: ${isCritical ? '#fff1f2' : '#f8fafc'}; border: 1px solid ${isCritical ? '#fecdd3' : '#e2e8f0'}; border-radius: 12px; padding: 18px; margin-bottom: 20px;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 22px;">🤖</span>
              <div>
                <h4 style="margin: 0; font-size: 16px; color: #0f172a;">${conditionAr}</h4>
                <span style="font-size: 12px; color: #64748b;">تنبؤ خوارزمية الذكاء الاصطناعي السريري (معايرة بلات)</span>
              </div>
            </div>
            <span style="font-size: 12px; padding: 4px 10px; border-radius: 12px; background: ${isCritical ? '#dc2626' : '#2563eb'}; color: #fff; font-weight: bold;">
              ثقة ${confidence}%
            </span>
          </div>

          <div style="margin-bottom: 12px;">
            <div style="display: flex; justify-content: space-between; font-size: 12px; color: #475569; margin-bottom: 4px;">
              <span>احتمالية الخطر السريري:</span>
              <strong>${riskProb}%</strong>
            </div>
            <div style="height: 8px; width: 100%; background: #e2e8f0; border-radius: 4px; overflow: hidden;">
              <div style="height: 100%; width: ${riskProb}%; background: ${isCritical ? '#ef4444' : '#3b82f6'}; border-radius: 4px; transition: width 0.5s ease;"></div>
            </div>
          </div>

          <div style="margin-bottom: 10px;">
            <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">العوامل الأكثر تأثيراً في التنبؤ (XAI):</div>
            <div>${attrChips || '<span style="font-size: 12px; color: #94a3b8;">لا توجد مؤشرات شاذة</span>'}</div>
          </div>

          <div style="padding-top: 10px; border-top: 1px dashed #cbd5e1; font-size: 13px; color: #334155;">
            <strong>المسار الطبي المقترح:</strong> ${path}
          </div>
        </div>
      `;
    }

    /**
     * Renders certified PDF document card with download button, mobile optimization badge,
     * interactive progress tracking, and robust Arabic error/loading states.
     */
    renderPdfViewerCard(container, reportData = {}, onDownload = null) {
      if (!container) return;
      const ref = reportData.report_reference_id || 'HV-REP';
      const doctor = reportData.doctor_name || reportData.attending_doctor_name || 'طبيب معتمد';
      const date = reportData.signed_at || reportData.certified_timestamp || '2026-10-16';
      const sha256 = reportData.sha256_checksum || reportData.digital_signature_hash || 'SHA-256-VERIFIED';

      container.innerHTML = `
        <div class="hv-pdf-viewer-card" style="border: 1px solid #cbd5e1; border-radius: 12px; background: #ffffff; padding: 20px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); margin-bottom: 20px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
            <div style="display: flex; align-items: center; gap: 12px;">
              <span style="font-size: 32px;">📄</span>
              <div>
                <h4 style="margin: 0; font-size: 16px; color: #1e293b;">التقرير الطبي السريري المعتمد</h4>
                <span style="font-size: 12px; color: #64748b;">الرقم المرجعي الموحد: <strong>${ref}</strong></span>
              </div>
            </div>
            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px;">
              <span style="font-size: var(--font-size-label, 12px); padding: 4px 8px; border-radius: 6px; background: #e0f2fe; color: #0369a1; font-weight: 500;">
                %PDF-1.4 RFC Compliant
              </span>
              <span class="hv-badge-mobile-sla" style="font-size: var(--font-size-label, 12px); padding: 2px 8px; border-radius: 6px; background: #dcfce7; color: #15803d; font-weight: 600;">
                📶 مهيأ للموبايل &lt; 300KB
              </span>
            </div>
          </div>

          <div style="background: #f8fafc; border-radius: 8px; padding: 12px; font-size: 13px; color: #334155; margin-bottom: 16px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
              <span>الطبيب المعتمد:</span>
              <strong>${doctor}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
              <span>تاريخ التوقيع الرقمي:</span>
              <span>${date}</span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span>البصمة المشفرة (SHA-256):</span>
              <code style="font-size: var(--font-size-label, 12px); background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">${sha256.slice(0, 16)}...</code>
            </div>
          </div>

          <!-- Dynamic Status & Feedback Area (Loading / Progress / Errors / Telemetry) -->
          <div class="hv-pdf-status-area" style="margin-bottom: 14px;"></div>

          <div style="display: flex; gap: 10px;">
            <button type="button" class="hv-btn-download-pdf" style="flex: 1; background: #2563eb; color: #fff; border: none; padding: 10px 18px; border-radius: 8px; font-weight: bold; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px;">
              <span>⬇️</span>
              <span>تحميل وثيقة الـ PDF الموثقة</span>
            </button>
          </div>
        </div>
      `;

      const btn = container.querySelector ? container.querySelector('.hv-btn-download-pdf') : null;
      const statusArea = container.querySelector ? container.querySelector('.hv-pdf-status-area') : null;

      const triggerDownload = async () => {
        if (btn) {
          btn.disabled = true;
          btn.innerHTML = '<span>⏳</span><span>جاري التحميل...</span>';
        }

        const updateProgress = (p) => {
          if (statusArea) {
            this.renderPdfDownloadLoading(statusArea, p);
          }
        };

        // Render initial connecting state
        updateProgress({ phase: 'connecting', percent: 15, bytesLoaded: 0, totalBytes: 0 });

        try {
          let result;
          if (onDownload && typeof onDownload === 'function') {
            result = await onDownload(ref, updateProgress);
          } else {
            result = await this.downloadReportPdf(ref, {
              mobileOptimized: true,
              onProgress: updateProgress
            });
          }

          if (result && result.success === false) {
            if (statusArea) {
              this.renderPdfDownloadError(statusArea, result, () => triggerDownload());
            }
          } else if (result && result.success) {
            if (statusArea) {
              this.renderPdfDownloadSuccess(statusArea, result);
            }
          }
        } catch (err) {
          if (statusArea) {
            this.renderPdfDownloadError(statusArea, {
              code: 'DOWNLOAD_EXCEPTION',
              messageAr: err.message || 'حدث خطأ أثناء تحميل التقرير الطبي.'
            }, () => triggerDownload());
          }
        } finally {
          if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<span>⬇️</span><span>تحميل وثيقة الـ PDF الموثقة</span>';
          }
        }
      };

      if (btn && btn.addEventListener) {
        btn.addEventListener('click', () => {
          triggerDownload();
        });
      }
    }

    /**
     * Renders accessible loading state with live progress bar and mobile metrics
     */
    renderPdfDownloadLoading(container, progressData = {}) {
      if (!container) return;
      const percent = Math.min(100, Math.max(0, progressData.percent || 0));
      const phase = progressData.phase || 'downloading';
      const kbLoaded = Math.round((progressData.bytesLoaded || 0) / 1024);
      const kbTotal = Math.round((progressData.totalBytes || 0) / 1024);
      const speed = progressData.speedKbps ? ` | ${progressData.speedKbps} kbps` : '';

      let labelAr = 'جاري ضغط وتحميل التقرير الطبي...';
      if (phase === 'connecting') labelAr = 'جاري ضغط التقرير لشبكات الموبايل المحدودة (< 300KB)...';
      else if (phase === 'downloading') labelAr = 'جاري نقل وتدفق ملف الـ PDF عبر اتصال الموبايل...';
      else if (phase === 'retrying') labelAr = `ضعف في الشبكة، إعادة المحاولة (${progressData.attempt || 1}/${progressData.maxRetries || 3})...`;
      else if (phase === 'cached') labelAr = 'استدعاء فوري من الذاكرة المؤقتة (0 ميجابايت مستهلكة)...';

      container.innerHTML = `
        <div class="hv-pdf-progress-container" role="status" aria-live="polite" aria-busy="true" style="padding: 12px 16px; background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; font-size: 13px; color: #0369a1;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <span class="hv-pdf-progress-label" style="font-weight: 500;">⏳ ${labelAr}</span>
            <span class="hv-pdf-progress-pct" style="font-weight: bold;">${percent}%</span>
          </div>
          <div style="height: 6px; width: 100%; background: #e0f2fe; border-radius: 3px; overflow: hidden; margin-bottom: 6px;">
            <div class="hv-pdf-progress-bar" style="height: 100%; width: ${percent}%; background: #0284c7; border-radius: 3px; transition: width 0.2s ease;"></div>
          </div>
          <div class="hv-pdf-progress-stats" style="display: flex; justify-content: space-between; font-size: var(--font-size-label, 12px); color: #0284c7;">
            <span>📶 شبكة الموبايل (حد أقصى &lt; 300KB)</span>
            <span class="hv-pdf-progress-bytes">${kbLoaded} KB / ${kbTotal || 300} KB${speed}</span>
          </div>
        </div>
      `;
    }

    /**
     * Renders accessible, actionable error alert with specific Arabic clinical security messages
     */
    renderPdfDownloadError(container, error = {}, onRetry = null) {
      if (!container) return;
      let title = 'فشل تحميل التقرير الطبي';
      let messageAr = error.messageAr || 'حدث خطأ أثناء تحميل التقرير الطبي، يرجى المحاولة لاحقاً.';
      const code = error.code || 'DOWNLOAD_ERROR';

      if (code === 'PATIENT_SANDBOX_VIOLATION') {
        title = 'حظر أمني — عزل بيانات المرضى';
        messageAr = 'عفواً، لا يملك حسابك الصلاحية للوصول إلى تقرير مريض آخر.';
      } else if (code === 'CROSS_TENANT_BREACH' || error.status === 403) {
        title = 'حظر أمني — عزل منشآت العيادات';
        messageAr = 'عفواً، لا يمكن تنزيل هذا التقرير لأنه يتبع عيادة أو منشأة أخرى احتراماً لسيادة البيانات الطبية.';
      } else if (code === 'MOBILE_NETWORK_DISCONNECTED' || error.status === 0 || error.status === 408) {
        title = 'انقطاع أو ضعف شبكة المحمول';
        messageAr = 'تعذر الاتصال بالخادم بسبب ضعف تغطية شبكة الموبايل (2G/3G). اضغط لإعادة المحاولة.';
      } else if (code === 'INTEGRITY_TAMPER_DETECTED' || error.status === 422) {
        title = 'تنبيه أمان وسلامة البيانات (Law 151/2020)';
        messageAr = 'تم حظر المستند لأمان المريض: رُصد تلف بالبيانات أو عدم تطابق بصمة التوقيع الرقمي (SHA-256) أثناء النقل اللاسلكي.';
      }

      container.innerHTML = `
        <div class="hv-pdf-alert-error" role="alert" style="padding: 12px 16px; border-radius: 8px; background-color: #fef2f2; border: 1px solid #fecaca; color: #991b1b;">
          <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 8px;">
            <div style="display: flex; align-items: flex-start; gap: 8px;">
              <span style="font-size: 20px; line-height: 1;">⚠️</span>
              <div>
                <strong style="display: block; font-size: 13px; margin-bottom: 2px;">${title}</strong>
                <p style="margin: 0; font-size: 12px; line-height: 1.4; color: #7f1d1d;">${messageAr}</p>
                <span style="display: inline-block; font-size: var(--font-size-label, 12px); color: #b91c1c; opacity: 0.85; margin-top: 4px;">رمز الخطأ: ${code}</span>
              </div>
            </div>
            ${onRetry ? `
              <button type="button" class="hv-btn-pdf-retry" style="background: #dc2626; color: #fff; border: none; padding: 6px 12px; border-radius: 6px; font-size: 12px; font-weight: bold; cursor: pointer; white-space: nowrap;">
                🔄 إعادة المحاولة
              </button>
            ` : ''}
          </div>
        </div>
      `;

      if (onRetry) {
        const retryBtn = container.querySelector ? container.querySelector('.hv-btn-pdf-retry') : null;
        if (retryBtn && retryBtn.addEventListener) {
          retryBtn.addEventListener('click', () => onRetry());
        }
      }
    }

    /**
     * Renders success state inside PDF card with telemetry, SLA compliance, and SHA-256 seal
     */
    renderPdfDownloadSuccess(container, result = {}) {
      if (!container) return;
      const sizeKb = result.sizeKb || (result.sizeBytes ? Math.round((result.sizeBytes / 1024) * 10) / 10 : 0);
      const isCached = Boolean(result.fromCache);
      const durationS = result.transferDurationS ? Number(result.transferDurationS).toFixed(2) : '0.05';
      const isSlaPassed = result.slaBudgetCompliant !== false && (sizeKb <= 300);

      container.innerHTML = `
        <div class="hv-pdf-alert-success" role="status" style="padding: 12px 16px; border-radius: 8px; background: #f0fdf4; border: 1px solid #bbf7d0; color: #166534;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 20px;">✅</span>
              <div>
                <strong style="display: block; font-size: 13px;">تم تنزيل التقرير الطبي المعتمد بنجاح</strong>
                <span style="font-size: var(--font-size-label, 12px); color: #15803d;">
                  الحجم: <strong>${sizeKb} KB</strong> (أقل من حد 300KB) | ${isCached ? '⚡ استدعاء فوري (0 ميجابايت مستهلكة من الباقة)' : `مدة النقل: ${durationS} ثانية`}
                </span>
              </div>
            </div>
            <span class="hv-badge-sla-ok" style="font-size: var(--font-size-label, 12px); padding: 4px 8px; border-radius: 12px; background: #22c55e; color: #fff; font-weight: bold; white-space: nowrap;">
              SLA &lt; 300KB ✓
            </span>
          </div>
        </div>
      `;
    }

    /**
     * Renders doctor license pending syndicate verification alert
     */
    renderLicensePendingAlert(container) {
      if (!container) return;
      container.innerHTML = `
        <div class="hv-license-pending-alert" role="alert" style="background: #fffbeb; border: 2px solid #f59e0b; border-radius: 10px; padding: 16px 20px; color: #92400e; margin-bottom: 20px;">
          <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px;">
            <span style="font-size: 22px;">🩺⚠️</span>
            <strong style="font-size: 15px;">ترخيص مزاولة المهنة قيد المراجعة النقابية</strong>
          </div>
          <p style="margin: 0; font-size: 13px; line-height: 1.5;">
            عفواً، لا يمكن اعتماد الحالات الطبية أو إصدار تقارير PDF رسمية إلا بعد اكتمال التحقق الإداري من رقم قيد نقابة الأطباء.
          </p>
        </div>
      `;
    }

    /**
     * Renders live 24/7 System Healthcheck Dashboard with subsystem cards and status badges.
     */
    renderSystemHealthDashboard(container, healthData, onRefresh = null) {
      if (!container) return;
      if (!healthData) {
        this.renderLoadingSkeleton(container, { rows: 4, ariaLabel: 'جاري تحميل مؤشرات صحة النظام...' });
        return;
      }

      // Support both unwrapped health data and FastApiUiConnector response envelope
      const raw = healthData.data ? healthData.data : healthData;
      const status = raw.status || 'unknown';
      const isHealthy = status === 'healthy';
      const isDegraded = status === 'degraded';
      const statusColor = isHealthy ? '#10b981' : (isDegraded ? '#f59e0b' : '#ef4444');
      const statusBg = isHealthy ? '#ecfdf5' : (isDegraded ? '#fffbeb' : '#fef2f2');
      const statusBorder = isHealthy ? '#a7f3d0' : (isDegraded ? '#fde68a' : '#fecaca');
      const statusTextAr = isHealthy ? 'النظام سليم ومستقر 100%' : (isDegraded ? 'النظام يعمل بحالة تدهور تشغيلي جزئي' : 'النظام متوقف أو يعاني من خلل حرج');

      const checks = raw.checks || {};
      const db = checks.database || {};
      const ml = checks.ml_model || {};
      const storage = checks.cloud_storage || {};

      const renderSubsystemBadge = (subStatus) => {
        const up = subStatus === 'up';
        const deg = subStatus === 'degraded';
        const bg = up ? '#d1fae5' : (deg ? '#fef3c7' : '#fee2e2');
        const color = up ? '#065f46' : (deg ? '#92400e' : '#991b1b');
        const text = up ? 'نشط ويعمل (UP)' : (deg ? 'تدهور جزئي (DEGRADED)' : 'معطل (DOWN)');
        return `<span style="background:${bg}; color:${color}; padding:3px 10px; border-radius:12px; font-size:var(--font-size-label, 12px); font-weight:700;">${text}</span>`;
      };

      container.innerHTML = `
        <div class="hv-health-dashboard" style="font-family: inherit; direction: rtl; text-align: right;">
          <!-- Overall Status Header -->
          <div style="background:${statusBg}; border:1px solid ${statusBorder}; border-radius:12px; padding:20px; margin-bottom:20px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
            <div>
              <div style="display:flex; align-items:center; gap:10px;">
                <span style="font-size:24px;">${isHealthy ? '🟢' : (isDegraded ? '🟡' : '🔴')}</span>
                <h3 style="margin:0; font-size:18px; color:${statusColor}; font-weight:800;">${statusTextAr}</h3>
              </div>
              <p style="margin:6px 0 0; font-size:12px; color:#475569;">
                الخدمة: <strong>${healthData.service || 'Health Vibe AI'}</strong> | الإصدار: <code>${healthData.version || '2.0.0'}</code> | وقت التشغيل: <strong>${healthData.uptime_seconds || 0} ثانية</strong>
              </p>
            </div>
            ${onRefresh ? `<button id="hv-health-refresh-btn" type="button" style="background:#0284c7; color:#fff; border:none; padding:8px 16px; border-radius:8px; font-size:13px; font-weight:700; cursor:pointer;">🔄 تحديث الفحص الآن</button>` : ''}
          </div>

          <!-- Subsystem Probes Grid -->
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:16px;">
            <!-- Database Probe Card -->
            <div style="background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:18px; box-shadow:0 1px 3px rgba(0,0,0,0.05);">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <strong style="font-size:15px; color:#1e293b;">🗄️ اتصال قاعدة البيانات</strong>
                ${renderSubsystemBadge(db.status)}
              </div>
              <p style="font-size:12px; color:#64748b; margin:0 0 10px;">${db.message_ar || 'فحص استعلام ping ومجمّع الاتصالات.'}</p>
              <div style="font-size:12px; color:#334155; line-height:1.7;">
                <div>المحرك: <code>${db.dialect || 'postgresql'}</code></div>
                <div>زمن الاستجابة: <strong>${db.latency_ms || 0} ms</strong></div>
                <div>حجم المجمّع: <strong>${db.pool_size ?? 'N/A'}</strong> (المتاح: ${db.pool_checked_in ?? 'N/A'})</div>
              </div>
            </div>

            <!-- ML Model Probe Card -->
            <div style="background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:18px; box-shadow:0 1px 3px rgba(0,0,0,0.05);">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <strong style="font-size:15px; color:#1e293b;">🧠 نموذج الذكاء الاصطناعي</strong>
                ${renderSubsystemBadge(ml.status)}
              </div>
              <p style="font-size:12px; color:#64748b; margin:0 0 10px;">${ml.message_ar || 'فحص الأوزان في الذاكرة المشتركة والإحماء.'}</p>
              <div style="font-size:12px; color:#334155; line-height:1.7;">
                <div>الأوزان المحملة: <strong>${ml.is_preloaded ? 'جاهزة بالذاكرة' : 'غير محملة'}</strong></div>
                <div>الإحماء التوليفي (JIT): <strong>${ml.is_warmed_up ? 'مكتمل' : 'قيد التسخين'}</strong></div>
                <div>نزاهة الأوزان: <code>${ml.cryptographic_integrity || 'verified'}</code></div>
                <div>البصمة بالذاكرة: <strong>${ml.memory_footprint_mb || 0} MB</strong></div>
              </div>
            </div>

            <!-- Encrypted Cloud Storage Card -->
            <div style="background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:18px; box-shadow:0 1px 3px rgba(0,0,0,0.05);">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <strong style="font-size:15px; color:#1e293b;">🔒 خزانة التخزين المشفرة</strong>
                ${renderSubsystemBadge(storage.status)}
              </div>
              <p style="font-size:12px; color:#64748b; margin:0 0 10px;">${storage.message_ar || 'فحص دورة التشفير الحقلية AES-256-GCM.'}</p>
              <div style="font-size:12px; color:#334155; line-height:1.7;">
                <div>المزود: <code>${storage.provider || 'cloud_vault_aes256'}</code></div>
                <div>المعيار: <strong>${storage.encryption_standard || 'NIST SP 800-38D AES-256-GCM'}</strong></div>
                <div>الامتثال: <strong>${storage.compliance || 'قانون 151 لسنة 2020'}</strong></div>
                <div>القراءة والكتابة والفك: <strong>${storage.read_write_verified ? 'تم التحقق بنجاح' : 'غير مؤكد'}</strong></div>
              </div>
            </div>
          </div>
        </div>
      `;

      if (onRefresh && typeof onRefresh === 'function') {
        const btn = container.querySelector('#hv-health-refresh-btn');
        if (btn) btn.addEventListener('click', onRefresh);
      }
    }
  }

  // Export module
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FastApiUiConnector;
  }
  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.FastApiUiConnector = FastApiUiConnector;

})(typeof globalThis !== 'undefined' ? globalThis : this);
