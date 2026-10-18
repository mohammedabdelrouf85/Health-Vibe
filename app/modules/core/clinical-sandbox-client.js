/**
 * Health Vibe AI - Clinical Staging Sandbox Client SDK
 * Isolated Staging Protocol for Medical Reviewers & Clinical Governance
 *
 * Responsibilities:
 * 1. Cryptographic token lifecycle & authentication headers (x-sandbox-token, Bearer).
 * 2. Statutory Zero-PHI client-side validator (Egyptian Data Protection Law 151/2020).
 * 3. Reactive Stage State Machine (IDLE, CONNECTING, LOADED, SIMULATING, UPDATING, APPROVING, ERROR, LOCKED_OUT, REVOKED).
 * 4. Comparative simulation execution and delta score mapping.
 * 5. Normalized error categorization with localized Arabic & English clinical guidance.
 */

'use strict';

(function (global) {
  const SANDBOX_STAGES = Object.freeze({
    IDLE: 'IDLE',
    CONNECTING: 'CONNECTING',
    LOADED: 'LOADED',
    UPDATING: 'UPDATING',
    SIMULATING: 'SIMULATING',
    APPROVING: 'APPROVING',
    DISCARDING: 'DISCARDING',
    LOCKED_OUT: 'LOCKED_OUT',
    REVOKED: 'REVOKED',
    ERROR: 'ERROR'
  });

  const SANDBOX_ERROR_MESSAGES = Object.freeze({
    ar: {
      NETWORK_ERROR: {
        title: 'خطأ في الاتصال بالشبكة',
        message: 'تعذر الاتصال بخادم بيئة الاختبار المعزولة. تحقق من اتصال الشبكة وسرعة الاستجابة.'
      },
      SESSION_EXPIRED: {
        title: 'انتهاء صلاحية الجلسة',
        message: 'انتهت صلاحية جلسة الاختبار المعزولة (TTL Expiry). يرجى طلب رابط فحص جديد من مسؤول الحوكمة السريرية.'
      },
      INVALID_TOKEN: {
        title: 'رمز وصول تشفيري غير صالح',
        message: 'رمز الوصول الخاص غير صالح أو تم التلاعب به تشفيرياً. تم رفض الجلسة لضمان الأمان.'
      },
      TENANT_FORBIDDEN: {
        title: 'محاولة وصول غير مصرح عبر العيادات',
        message: 'غير مصرح بالوصول: هذه الجلسة مخصصة لعيادة أخرى (Cross-Tenant Access Violation).'
      },
      ROLE_UNAUTHORIZED: {
        title: 'صلاحيات غير كافية',
        message: 'الدور الحالي غير مصرح له بمراجعة مسودات القواعد السريرية. الوصول مقصور على الأطباء والمراجعين المعتمدين.'
      },
      LOCKED_OUT: {
        title: 'تجميد مؤقت للحساب',
        message: 'تم تجميد الجلسة مؤقتاً لمدة 15 دقيقة بعد 5 محاولات مصادقة فاشلة (Anti-Brute-Force Lockout).'
      },
      REVOKED: {
        title: 'تم إبطال الجلسة إدارياً',
        message: 'تم إبطال وإلغاء هذه الجلسة إدارياً من قبل ضابط الحوكمة السريرية.'
      },
      ERR_CSB_SAFETY_DOWNGRADE_BLOCKED: {
        title: 'مخالفة معايير الأمان السريري (Safety Guardrail Violation)',
        message: '⚠️ تحذير سلامة سريرية عالي: تم إيقاف الاعتماد آلياً لوجود تخفيض لأولوية حالات نقص التأكسج الحاد (SpO2 < 90%).'
      },
      SAFETY_LOCKOUT: {
        title: 'مخالفة معايير الأمان السريري',
        message: '⚠️ تحذير سلامة سريرية عالي: تم إيقاف الاعتماد آلياً لوجود تخفيض لأولوية حالات نقص التأكسج الحاد (SpO2 < 90%).'
      },
      ERR_CSB_PHI_DETECTED: {
        title: 'حظر بيانات شخصية (Zero-PHI Statutory Block)',
        message: 'مخالفة صريحة لقانون حماية البيانات الشخصية المصري 151 لسنة 2020: تم رصد رقم قومي مصري أو رقم هاتف أو بيانات تعريفية شخصية في الحالة الافتراضية.'
      },
      ZERO_PHI_VIOLATION: {
        title: 'حظر بيانات شخصية (Zero-PHI)',
        message: 'مخالفة صريحة لقانون حماية البيانات الشخصية المصري 151 لسنة 2020: تم رصد رقم قومي مصري أو رقم هاتف أو بيانات تعريفية شخصية في الحالة الافتراضية.'
      },
      TAMPER_DETECTED: {
        title: 'تلاعب في بصمة القواعد',
        message: 'تم اكتشاف عدم تطابق في البصمة التشفيرية لمسودة القواعد (SHA-256 Mismatch). يرجى إعادة تحميل الجلسة.'
      },
      GENERIC_ERROR: {
        title: 'خطأ في بيئة الاختبار السريرية',
        message: 'حدث خطأ تقني غير متوقع أثناء معالجة بيئة الاختبار السريرية.'
      }
    },
    en: {
      NETWORK_ERROR: {
        title: 'Network Communication Error',
        message: 'Unable to reach the isolated staging sandbox server. Check network connection and responsiveness.'
      },
      SESSION_EXPIRED: {
        title: 'Session Expired',
        message: 'Staging sandbox session has expired (TTL Expiry). Please request a fresh clinical reviewer link.'
      },
      INVALID_TOKEN: {
        title: 'Invalid Cryptographic Token',
        message: 'The cryptographic staging access token is invalid or has been forged. Access denied.'
      },
      TENANT_FORBIDDEN: {
        title: 'Cross-Tenant Access Forbidden',
        message: 'Access denied: this staging session belongs to another clinic partition.'
      },
      ROLE_UNAUTHORIZED: {
        title: 'Unauthorized Reviewer Role',
        message: 'Current role is not authorized to review clinical draft rules. Access is restricted to clinical reviewers.'
      },
      LOCKED_OUT: {
        title: 'Session Locked Out',
        message: 'Session temporarily locked for 15 minutes due to 5 consecutive failed authentication attempts.'
      },
      REVOKED: {
        title: 'Session Revoked',
        message: 'This session has been administratively revoked by the Chief Safety Officer.'
      },
      ERR_CSB_SAFETY_DOWNGRADE_BLOCKED: {
        title: 'Clinical Safety Guardrail Violation',
        message: 'High clinical risk detected: downgrading acute hypoxemia (SpO2 < 90%) emergency triage is blocked.'
      },
      SAFETY_LOCKOUT: {
        title: 'Clinical Safety Lockout',
        message: 'High clinical risk detected: downgrading acute hypoxemia (SpO2 < 90%) emergency triage is blocked.'
      },
      ERR_CSB_PHI_DETECTED: {
        title: 'Zero-PHI Violation (Egyptian Law 151/2020)',
        message: 'Strict compliance violation under Egyptian Law 151/2020: Egyptian National ID, Egyptian phone number, or personal identifiers detected in test archetype.'
      },
      ZERO_PHI_VIOLATION: {
        title: 'Zero-PHI Violation (Egyptian Law 151/2020)',
        message: 'Strict compliance violation under Egyptian Law 151/2020: Egyptian National ID, Egyptian phone number, or personal identifiers detected in test archetype.'
      },
      TAMPER_DETECTED: {
        title: 'Candidate Tampering Detected',
        message: 'SHA-256 cryptographic fingerprint mismatch detected for candidate rules. Reload session.'
      },
      GENERIC_ERROR: {
        title: 'Clinical Staging Sandbox Error',
        message: 'An unexpected technical error occurred while processing the clinical staging sandbox.'
      }
    }
  });

  function getLocalizedSandboxError(code, lang = 'ar') {
    const selectedLang = (lang === 'en') ? 'en' : 'ar';
    const dict = SANDBOX_ERROR_MESSAGES[selectedLang] || SANDBOX_ERROR_MESSAGES.ar;
    if (dict[code]) {
      return dict[code];
    }
    // Fallback search
    const cleanCode = String(code).toUpperCase();
    for (const key of Object.keys(dict)) {
      if (cleanCode.includes(key) || key.includes(cleanCode)) {
        return dict[key];
      }
    }
    return {
      title: selectedLang === 'en' ? 'Clinical Sandbox Error' : 'خطأ في بيئة الاختبار السريرية',
      message: `${selectedLang === 'en' ? 'Error code' : 'رمز الخطأ'}: ${code}`
    };
  }

  // Zero-PHI Regex for statutory compliance (Egyptian Law 151/2020)
  const EGYPTIAN_NATIONAL_ID_REGEX = /\b[23](?:[ -]?\d){13}\b/;
  const EGYPTIAN_PHONE_REGEX = /\b(?:010|011|012|015)[0-9]{8}\b/;
  const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

  const STORAGE_KEY_SESSION_ID = 'hv_csb_session_id';
  const STORAGE_KEY_TOKEN = 'hv_csb_token';

  class ClinicalSandboxClient {
    constructor(options = {}) {
      this.apiBaseUrl = options.apiBaseUrl || options.baseUrl || (typeof window !== 'undefined' ? (window.API_BASE_URL || window.location.origin) : 'http://localhost:3000');
      this.fetchFn = options.fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
      this.storage = options.storage || (typeof localStorage !== 'undefined' ? localStorage : null);

      this._sessionId = options.sessionId || null;
      this._token = options.stagingToken || options.token || null;
      this.callerClinicId = options.callerClinicId || null;
      this.callerRole = options.callerRole || 'clinical_reviewer';
      this.stage = SANDBOX_STAGES.IDLE;
      this.currentSession = null;
      this.latestSimulation = null;
      this.latestError = null;
      this.stageListeners = [];

      // Restore persisted session from storage if available
      if (!this._sessionId && this.storage) {
        try {
          const storedId = this.storage.getItem(STORAGE_KEY_SESSION_ID);
          const storedToken = this.storage.getItem(STORAGE_KEY_TOKEN);
          if (storedId) this._sessionId = storedId;
          if (storedToken) this._token = storedToken;
        } catch (_) {}
      }
    }

    get sessionId() {
      return this._sessionId;
    }

    set sessionId(val) {
      this._sessionId = val;
      if (this.storage) {
        try {
          if (val) this.storage.setItem(STORAGE_KEY_SESSION_ID, val);
          else this.storage.removeItem(STORAGE_KEY_SESSION_ID);
        } catch (_) {}
      }
    }

    get stagingToken() {
      return this._token;
    }

    set stagingToken(val) {
      this._token = val;
      if (this.storage) {
        try {
          if (val) this.storage.setItem(STORAGE_KEY_TOKEN, val);
          else this.storage.removeItem(STORAGE_KEY_TOKEN);
        } catch (_) {}
      }
    }

    get token() {
      return this._token;
    }

    set token(val) {
      this.stagingToken = val;
    }

    setSession(sessionId, token, callerClinicId = null, callerRole = null) {
      this.sessionId = sessionId;
      this.stagingToken = token;
      if (callerClinicId) this.callerClinicId = callerClinicId;
      if (callerRole) this.callerRole = callerRole;
    }

    setCredentials(sessionId, token, callerClinicId = null, callerRole = null) {
      this.setSession(sessionId, token, callerClinicId, callerRole);
    }

    clearSession() {
      this.sessionId = null;
      this.stagingToken = null;
      this.currentSession = null;
      this.latestSimulation = null;
      this.latestError = null;
      this.stage = SANDBOX_STAGES.IDLE;
    }

    setStage(newStage, detail = '') {
      this.stage = newStage;
      this.stageListeners.forEach(listener => {
        try {
          listener(newStage, detail);
        } catch (_) {}
      });
    }

    onStageChange(listener) {
      if (typeof listener === 'function') {
        this.stageListeners.push(listener);
      }
      return () => {
        this.stageListeners = this.stageListeners.filter(l => l !== listener);
      };
    }

    /**
     * Client-side Zero-PHI inspector complying with Egyptian Law 151/2020
     */
    validateZeroPhi(payload) {
      const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
      if (EGYPTIAN_NATIONAL_ID_REGEX.test(serialized)) {
        return { valid: false, reason: 'EGYPTIAN_NATIONAL_ID_DETECTED', message: SANDBOX_ERROR_MESSAGES.ar.ERR_CSB_PHI_DETECTED.message };
      }
      if (EGYPTIAN_PHONE_REGEX.test(serialized)) {
        return { valid: false, reason: 'EGYPTIAN_PHONE_DETECTED', message: SANDBOX_ERROR_MESSAGES.ar.ERR_CSB_PHI_DETECTED.message };
      }
      if (EMAIL_REGEX.test(serialized)) {
        return { valid: false, reason: 'EMAIL_DETECTED', message: SANDBOX_ERROR_MESSAGES.ar.ERR_CSB_PHI_DETECTED.message };
      }
      return { valid: true };
    }

    getAuthHeaders(customHeaders = {}) {
      return this._getHeaders(customHeaders);
    }

    _getHeaders(customHeaders = {}) {
      const headers = {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        ...customHeaders
      };
      if (this._sessionId) {
        headers['X-Sandbox-Session-Id'] = this._sessionId;
        headers['x-sandbox-session-id'] = this._sessionId;
      }
      if (this._token) {
        headers['X-Sandbox-Token'] = this._token;
        headers['x-sandbox-token'] = this._token;
        headers['Authorization'] = `Bearer ${this._token}`;
      }
      if (this.callerClinicId) {
        headers['x-clinic-id'] = this.callerClinicId;
      }
      if (this.callerRole) {
        headers['x-user-role'] = this.callerRole;
      }
      return headers;
    }

    _normalizeError(err, status = 0, responseBody = null) {
      const rawCode = (responseBody && responseBody.error) || (responseBody && responseBody.code) || err.code || 'GENERIC_ERROR';
      const rawMessage = (responseBody && responseBody.message) || err.message || '';
      let code = rawCode;

      if (rawCode === 'ERR_CSB_PHI_DETECTED' || rawMessage.includes('ZERO-PHI') || rawMessage.includes('National ID')) {
        code = 'ERR_CSB_PHI_DETECTED';
      } else if (rawCode === 'ERR_CSB_SAFETY_DOWNGRADE_BLOCKED' || rawMessage.includes('hypoxemia') || rawMessage.includes('SpO2')) {
        code = 'ERR_CSB_SAFETY_DOWNGRADE_BLOCKED';
      } else if (status === 401 || rawMessage.includes('Unauthorized') || rawMessage.includes('Invalid or forged')) {
        code = 'INVALID_TOKEN';
      } else if (status === 403) {
        if (rawMessage.includes('CROSS_TENANT') || rawMessage.includes('clinic')) {
          code = 'TENANT_FORBIDDEN';
        } else {
          code = 'ROLE_UNAUTHORIZED';
        }
      } else if (status === 410 || rawMessage.includes('expired')) {
        code = 'SESSION_EXPIRED';
      } else if (status === 422 || rawMessage.includes('SAFETY LOCKOUT')) {
        code = 'SAFETY_LOCKOUT';
      } else if (status === 409 || rawMessage.includes('TAMPER')) {
        code = 'TAMPER_DETECTED';
      } else if (rawMessage.includes('locked out') || rawMessage.includes('Anti-Brute-Force')) {
        code = 'LOCKED_OUT';
      } else if (rawMessage.includes('revoked')) {
        code = 'REVOKED';
      } else if (err.name === 'TypeError' || rawMessage.includes('fetch') || rawMessage.includes('ECONNREFUSED')) {
        code = 'NETWORK_ERROR';
      }

      const localized = getLocalizedSandboxError(code, 'ar');
      const errObj = new Error(localized.message);
      errObj.ok = false;
      errObj.code = code;
      errObj.status = status;
      errObj.rawMessage = rawMessage;
      errObj.localized = localized;
      errObj.timestamp = new Date().toISOString();
      return errObj;
    }

    async _doFetch(url, options = {}) {
      if (!this.fetchFn) {
        throw new Error('No fetch implementation available');
      }
      return await this.fetchFn(url, options);
    }

    /**
     * Create a brand new isolated staging sandbox session
     */
    async createSession(payload = {}) {
      this.setStage(SANDBOX_STAGES.CONNECTING, 'جاري إنشاء بيئة فحص معزولة وتوليد الروابط التشفيرية...');
      try {
        const url = `${this.apiBaseUrl}/api/clinical-sandbox/create`;
        const response = await this._doFetch(url, {
          method: 'POST',
          headers: this._getHeaders(),
          body: JSON.stringify(payload)
        });
        const data = await response.json();
        if (!response.ok) {
          throw this._normalizeError(new Error(data.message || `HTTP_${response.status}`), response.status, data);
        }
        this.sessionId = data.sessionId || data.sandboxId;
        this.stagingToken = data.stagingToken || data.accessToken;
        this.currentSession = data;
        this.latestError = null;
        this.setStage(SANDBOX_STAGES.LOADED, 'تم تجهيز بيئة الاختبار المعزولة بنجاح.');
        return data;
      } catch (err) {
        if (err.code) {
          this.latestError = err;
          this.setStage(SANDBOX_STAGES.ERROR, err.message);
          throw err;
        }
        const normalized = this._normalizeError(err, err.status || 0);
        this.latestError = normalized;
        this.setStage(SANDBOX_STAGES.ERROR, normalized.message);
        throw normalized;
      }
    }

    /**
     * Fetch active sandbox session state and metadata
     */
    async loadSession(sessionId = this._sessionId, token = this._token) {
      if (sessionId) this.sessionId = sessionId;
      if (token) this.stagingToken = token;

      if (!this._sessionId || !this._token) {
        const err = this._normalizeError(new Error('Missing session credentials'), 401);
        this.setStage(SANDBOX_STAGES.ERROR, err.message);
        throw err;
      }

      this.setStage(SANDBOX_STAGES.CONNECTING, 'جاري استدعاء تفاصيل الجلسة والتحقق من التوقيع التشفيري...');
      try {
        const response = await this._doFetch(`${this.apiBaseUrl}/api/clinical-sandbox/sessions/${encodeURIComponent(this._sessionId)}`, {
          method: 'GET',
          headers: this._getHeaders()
        });
        const data = await response.json();
        if (!response.ok) {
          const normalized = this._normalizeError(new Error(data.message || `HTTP_${response.status}`), response.status, data);
          this.latestError = normalized;
          if (normalized.code === 'LOCKED_OUT') this.setStage(SANDBOX_STAGES.LOCKED_OUT, normalized.message);
          else if (normalized.code === 'REVOKED') this.setStage(SANDBOX_STAGES.REVOKED, normalized.message);
          else this.setStage(SANDBOX_STAGES.ERROR, normalized.message);
          throw normalized;
        }

        this.currentSession = data.session || data;
        this.latestError = null;
        this.setStage(SANDBOX_STAGES.LOADED, 'تم تحميل الجلسة بنجاح.');
        return this.currentSession;
      } catch (err) {
        if (err.code) throw err;
        const normalized = this._normalizeError(err, 0);
        this.latestError = normalized;
        this.setStage(SANDBOX_STAGES.ERROR, normalized.message);
        throw normalized;
      }
    }

    async getSession() {
      return this.loadSession();
    }

    /**
     * Update candidate draft questions, rules, or recommendations
     */
    async updateConfig(candidateDraft, auditNote = 'Tuned candidate rules in staging') {
      if (!this._sessionId || !this._token) {
        throw new Error('No active sandbox session');
      }

      const phiCheck = this.validateZeroPhi(candidateDraft);
      if (!phiCheck.valid) {
        const err = this._normalizeError(new Error(phiCheck.message), 400, { error: 'ERR_CSB_PHI_DETECTED', message: phiCheck.message });
        this.latestError = err;
        this.setStage(SANDBOX_STAGES.ERROR, err.message);
        throw err;
      }

      this.setStage(SANDBOX_STAGES.UPDATING, 'جاري تحديث مسودة القواعد وحساب البصمة التشفيرية الجديدة...');
      try {
        const response = await this._doFetch(`${this.apiBaseUrl}/api/clinical-sandbox/sessions/${encodeURIComponent(this._sessionId)}/config`, {
          method: 'PUT',
          headers: this._getHeaders(),
          body: JSON.stringify({ candidateDraft, auditNote })
        });
        const data = await response.json();
        if (!response.ok) {
          const normalized = this._normalizeError(new Error(data.message || `HTTP_${response.status}`), response.status, data);
          this.latestError = normalized;
          this.setStage(SANDBOX_STAGES.ERROR, normalized.message);
          throw normalized;
        }

        if (this.currentSession) {
          this.currentSession.candidateDraft = candidateDraft;
          this.currentSession.candidateFingerprint = data.fingerprint;
          this.currentSession.status = 'evaluating';
        }
        this.setStage(SANDBOX_STAGES.LOADED, 'تم تحديث مسودة القواعد واعتماد البصمة التشفيرية.');
        return data;
      } catch (err) {
        if (err.code) throw err;
        const normalized = this._normalizeError(err, 0);
        this.latestError = normalized;
        this.setStage(SANDBOX_STAGES.ERROR, normalized.message);
        throw normalized;
      }
    }

    async updateCandidateRules(rules, note) {
      return this.updateConfig(rules, note);
    }

    /**
     * Run comparative simulation (Active Baseline vs Candidate Rules)
     */
    async runSimulation(options = {}) {
      return this.simulate(options);
    }

    async simulate(options = {}) {
      if (!this._sessionId && !options.sessionId) {
        const err = this._normalizeError(new Error('No active sandbox session'), 401);
        throw err;
      }

      const sid = options.sessionId || this._sessionId || 'active_session';
      this.setStage(SANDBOX_STAGES.SIMULATING, 'جاري تشغيل المحاكاة السريرية المقارنة عبر الحالات المعيارية...');
      try {
        // Try both route variants
        const url = `${this.apiBaseUrl}/api/clinical-sandbox/simulate`;
        const response = await this._doFetch(url, {
          method: 'POST',
          headers: this._getHeaders(),
          body: JSON.stringify({ sessionId: sid, ...options })
        });
        const data = await response.json();
        if (!response.ok) {
          const normalized = this._normalizeError(new Error(data.message || `HTTP_${response.status}`), response.status, data);
          this.latestError = normalized;
          this.setStage(SANDBOX_STAGES.ERROR, normalized.message);
          throw normalized;
        }

        this.latestSimulation = data.simulation || data;
        if (this.currentSession) {
          this.currentSession.simulationResults = this.latestSimulation;
          if (this.latestSimulation.safetyGuardrail && !this.latestSimulation.safetyGuardrail.passed) {
            this.currentSession.status = 'locked';
          }
        }

        this.setStage(SANDBOX_STAGES.LOADED, 'اكتملت المحاكاة المقارنة بنجاح.');
        return this.latestSimulation;
      } catch (err) {
        if (err.code) throw err;
        const normalized = this._normalizeError(err, 0);
        this.latestError = normalized;
        this.setStage(SANDBOX_STAGES.ERROR, normalized.message);
        throw normalized;
      }
    }

    /**
     * Submit candidate for clinical governance approval
     */
    async requestApproval(approvalRationale = 'All canonical archetypes verified concordant') {
      if (!this._sessionId) {
        throw new Error('No active sandbox session');
      }

      this.setStage(SANDBOX_STAGES.APPROVING, 'جاري إرسال طلب الاعتماد وتوقيع المراجعة السريرية...');
      try {
        const response = await this._doFetch(`${this.apiBaseUrl}/api/clinical-sandbox/sessions/${encodeURIComponent(this._sessionId)}/approve`, {
          method: 'POST',
          headers: this._getHeaders(),
          body: JSON.stringify({ approvalRationale })
        });
        const data = await response.json();
        if (!response.ok) {
          const normalized = this._normalizeError(new Error(data.message || `HTTP_${response.status}`), response.status, data);
          this.latestError = normalized;
          this.setStage(SANDBOX_STAGES.ERROR, normalized.message);
          throw normalized;
        }

        if (this.currentSession) {
          this.currentSession.status = 'approved';
        }
        this.setStage(SANDBOX_STAGES.LOADED, 'تم توثيق الاعتماد السريري بنجاح.');
        return data;
      } catch (err) {
        if (err.code) throw err;
        const normalized = this._normalizeError(err, 0);
        this.latestError = normalized;
        this.setStage(SANDBOX_STAGES.ERROR, normalized.message);
        throw normalized;
      }
    }

    /**
     * Discard staging session
     */
    async discardSession(reason = 'Reviewer discarded changes') {
      if (!this._sessionId) {
        throw new Error('No active sandbox session');
      }

      this.setStage(SANDBOX_STAGES.DISCARDING, 'جاري إغلاق الجلسة وإلغاء المسودة...');
      try {
        const response = await this._doFetch(`${this.apiBaseUrl}/api/clinical-sandbox/sessions/${encodeURIComponent(this._sessionId)}/discard`, {
          method: 'POST',
          headers: this._getHeaders(),
          body: JSON.stringify({ reason })
        });
        const data = await response.json();
        if (!response.ok) {
          const normalized = this._normalizeError(new Error(data.message || `HTTP_${response.status}`), response.status, data);
          this.latestError = normalized;
          this.setStage(SANDBOX_STAGES.ERROR, normalized.message);
          throw normalized;
        }

        if (this.currentSession) {
          this.currentSession.status = 'discarded';
        }
        this.clearSession();
        return data;
      } catch (err) {
        if (err.code) throw err;
        const normalized = this._normalizeError(err, 0);
        this.latestError = normalized;
        this.setStage(SANDBOX_STAGES.ERROR, normalized.message);
        throw normalized;
      }
    }
  }

  // Export module
  const instance = new ClinicalSandboxClient();
  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.ClinicalSandboxClient = ClinicalSandboxClient;
  global.HealthVibes.clinicalSandboxClient = instance;
  global.HealthVibes.SANDBOX_ERROR_MESSAGES = SANDBOX_ERROR_MESSAGES;
  global.HealthVibes.getLocalizedSandboxError = getLocalizedSandboxError;
  global.ClinicalSandboxClient = ClinicalSandboxClient;
  global.clinicalSandboxClient = instance;
  global.SANDBOX_ERROR_MESSAGES = SANDBOX_ERROR_MESSAGES;
  global.getLocalizedSandboxError = getLocalizedSandboxError;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      ClinicalSandboxClient,
      SANDBOX_STAGES,
      SANDBOX_ERROR_MESSAGES,
      getLocalizedSandboxError,
      defaultClient: instance
    };
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
