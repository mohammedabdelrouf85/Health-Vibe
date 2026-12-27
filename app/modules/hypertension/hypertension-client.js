/**
 * Health Vibe AI - Hypertension & Vascular Health API Client
 * File: app/modules/hypertension/hypertension-client.js
 *
 * Communicates with backend endpoints (/api/chronic/hypertension/* or /api/v1/hypertension/*)
 * Adheres to AHA/ACC 2024, ESH 2023 & Egyptian Hypertension Society (ESHS) Standards.
 */

(function (global) {
  'use strict';

  class HypertensionClient {
    constructor(options = {}) {
      this.baseUrl = options.baseUrl || '/api/chronic/hypertension';
      this.fastApiUrl = options.fastApiUrl || '/api/v1/hypertension';
      this.authProvider = options.authProvider || null;
    }

    _getHeaders() {
      const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };
      if (this.authProvider && typeof this.authProvider.getToken === 'function') {
        const token = this.authProvider.getToken();
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
      }
      return headers;
    }

    /**
     * Fetches co-designed clinical variables, BP stages, headache protocol, and quality standards.
     */
    async getClinicalVariables() {
      try {
        const response = await fetch(`${this.baseUrl}/clinical-variables`, {
          method: 'GET',
          headers: this._getHeaders()
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: Failed to load hypertension clinical variables`);
        }
        const data = await response.json();
        return data.data || data;
      } catch (err) {
        console.warn('HypertensionClient: Falling back to default clinical variables', err);
        return this.getDefaultClinicalVariables();
      }
    }

    /**
     * Submits a comprehensive hypertension & headache clinical assessment form.
     */
    async submitAssessment(payload) {
      const response = await fetch(`${this.baseUrl}/assess`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || result.error || 'فشل في حفظ وتقييم استمارة ضغط الدم');
      }
      return result.assessment || result;
    }

    /**
     * Retrieves a previously submitted hypertension assessment by ID.
     */
    async getAssessment(assessmentId) {
      const response = await fetch(`${this.baseUrl}/assessment/${encodeURIComponent(assessmentId)}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر استرجاع تقييم ضغط الدم');
      }
      return result.assessment || result;
    }

    /**
     * Submits a formal Cardiologist / Internist specialist review & digital sign-off.
     */
    async submitSpecialistReview(reviewData) {
      const response = await fetch(`${this.baseUrl}/review`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(reviewData)
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || result.error || 'فشل في اعتماد الطبيب الاستشاري');
      }
      return result.assessment || result;
    }

    /**
     * Retrieves certified hypertension assessment report with HMAC-SHA256 digital signature.
     */
    async getCertifiedReport(assessmentId) {
      const response = await fetch(`${this.baseUrl}/report/${encodeURIComponent(assessmentId)}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || result.error || 'تعذر استخراج تقرير ضغط الدم المعتمد');
      }
      return result.report || result;
    }

    /**
     * Executes ML trajectory prediction (2-hr/4-hr SBP/DBP, surge risk, 10-yr ASCVD, XAI attributions).
     */
    async predictRisk(payload) {
      const response = await fetch(`${this.baseUrl}/predict-risk`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || result.error || 'فشل التنبؤ بمسار ضغط الدم ومخاطر القلب');
      }
      return result.prediction || result;
    }

    /**
     * Retrieves 25-case clinical accuracy benchmark for the hypertension model.
     */
    async getModelBenchmark() {
      const response = await fetch(`${this.baseUrl}/model-benchmark`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر تحميل مقاييس الدقة السريرية');
      }
      return result.benchmark || result;
    }

    /**
     * Records a single blood pressure reading into patient longitudinal tracking.
     */
    async recordReading(payload) {
      const response = await fetch(`${this.baseUrl}/readings`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || result.error || 'فشل في تسجيل قراءة ضغط الدم');
      }
      return result.reading || result;
    }

    /**
     * Ingests a batch of blood pressure readings (e.g. 24-hr ABPM / Bluetooth cuff stream).
     */
    async recordReadingsBatch(patientId, readingsArray, metadata = {}) {
      const response = await fetch(`${this.baseUrl}/readings/batch`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify({
          patientId,
          readings: readingsArray,
          metadata
        })
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || result.error || 'فشل في مزامنة حزمة قراءات الضغط');
      }
      return result.result || result;
    }

    /**
     * Retrieves 24-hour ABPM diurnal dipping profile (daytime/nighttime means, dipping %, MBPS).
     */
    async getPatientAbpmProfile(patientId) {
      const response = await fetch(`${this.baseUrl}/patient/${encodeURIComponent(patientId)}/abpm-profile`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر حساب ملف المراقبة المتنقلة ABPM');
      }
      return result.abpm_profile || result;
    }

    /**
     * Retrieves longitudinal hypertension dashboard analytics for a patient.
     */
    async getPatientDashboard(patientId) {
      const response = await fetch(`${this.baseUrl}/patient/${encodeURIComponent(patientId)}/dashboard`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر تحميل لوحة متابعة ضغط الدم');
      }
      return result.dashboard || result;
    }

    /**
     * Fetches statutory Law 151/2020 RoPA entry (ROPA-12-CHRONIC-HYPERTENSION-CARE) and DPO metadata.
     */
    async getComplianceRoPA() {
      const response = await fetch(`${this.baseUrl}/compliance/ropa`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر تحميل سجل أنشطة المعالجة القانوني RoPA');
      }
      return result;
    }

    /**
     * Records explicit Law 151/2020 informed consent for hypertension data processing.
     */
    async recordConsent(patientId, options = {}) {
      const response = await fetch(`${this.baseUrl}/consent`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify({ patient_id: patientId, ...options })
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر توثيق الموافقة القانونية');
      }
      return result.consent || result;
    }

    /**
     * One-click consent withdrawal under Law 151/2020 Article 13.
     */
    async revokeConsent(patientId, reason = 'PATIENT_INVOKED_LAW_151_ARTICLE_13') {
      const response = await fetch(`${this.baseUrl}/consent/revoke`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify({ patient_id: patientId, reason })
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر سحب الموافقة');
      }
      return result.consent || result;
    }

    /**
     * Verifies cryptographic HMAC-SHA256 signature & ABPM hash of a certified report.
     */
    async verifyReportSignature(report) {
      const response = await fetch(`${this.baseUrl}/report/verify`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify({ report })
      });
      const result = await response.json();
      return result.verification || result;
    }

    /**
     * Offline fallback clinical variables schema (AHA/ACC 2024 / ESH 2023 / ESHS)
     */
    getDefaultClinicalVariables() {
      return {
        specialty: 'Hypertension & Cardiovascular Health',
        specialty_ar: 'ارتفاع ضغط الدم وصحة القلب والأوعية الدموية',
        clinical_guidelines_reference: 'AHA/ACC 2024, ESH 2023, and Egyptian Hypertension Society Guidelines',
        biomarkers: [
          { id: 'systolic', name_ar: 'ضغط الدم الانقباضي (SBP)', unit: 'mmHg', normal_range: '< 120 mmHg', elevated_range: '120 - 129 mmHg', stage_1_range: '130 - 139 mmHg', stage_2_range: '140 - 179 mmHg', crisis_range: '>= 180 mmHg' },
          { id: 'diastolic', name_ar: 'ضغط الدم الانبساطي (DBP)', unit: 'mmHg', normal_range: '< 80 mmHg', stage_1_range: '80 - 89 mmHg', stage_2_range: '90 - 119 mmHg', crisis_range: '>= 120 mmHg' },
          { id: 'pulse', name_ar: 'معدل النبض أثناء الراحة', unit: 'bpm', normal_range: '60 - 100 bpm' },
          { id: 'pulse_pressure', name_ar: 'ضغط النبض (PP)', unit: 'mmHg', normal_range: '30 - 50 mmHg', wide_risk_threshold: '> 60 mmHg' },
          { id: 'map', name_ar: 'متوسط الضغط الشرياني (MAP)', unit: 'mmHg', normal_range: '70 - 105 mmHg' }
        ],
        diagnostic_stages: [
          { stage: 'HYPOTENSION', label_ar: 'هبوط ضغط الدم', sbp: '< 90', dbp: '< 60' },
          { stage: 'NORMAL', label_ar: 'طبيعي ومثالي', sbp: '< 120', dbp: '< 80' },
          { stage: 'ELEVATED', label_ar: 'مرتفع عن الطبيعي', sbp: '120 - 129', dbp: '< 80' },
          { stage: 'STAGE_1_HYPERTENSION', label_ar: 'المرحلة الأولى', sbp: '130 - 139', dbp: '80 - 89' },
          { stage: 'STAGE_2_HYPERTENSION', label_ar: 'المرحلة الثانية', sbp: '140 - 179', dbp: '90 - 119' },
          { stage: 'HYPERTENSIVE_CRISIS', label_ar: 'أزمة ضغط حادة', sbp: '>= 180', dbp: '>= 120' }
        ]
      };
    }
  }

  // Export UMD
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { HypertensionClient };
  } else {
    global.HealthVibes = global.HealthVibes || {};
    global.HealthVibes.HypertensionClient = HypertensionClient;
  }
})(typeof window !== 'undefined' ? window : globalThis);
