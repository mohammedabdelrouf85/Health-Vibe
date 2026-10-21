/**
 * Health Vibe AI - Diabetes & Glycemic Management API Client
 * File: app/modules/diabetes/diabetes-client.js
 * 
 * Communicates with backend endpoints (/api/diabetes/* or /api/v1/diabetes/*)
 * Adheres to ADA 2024 / EDA Clinical Specifications.
 */

(function (global) {
  'use strict';

  class DiabetesClient {
    constructor(options = {}) {
      this.baseUrl = options.baseUrl || '/api/diabetes';
      this.fastApiUrl = options.fastApiUrl || '/api/v1/diabetes';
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
     * Fetches clinical variables definitions, reference ranges, and survey questions.
     */
    async getClinicalVariables() {
      try {
        const response = await fetch(`${this.baseUrl}/clinical-variables`, {
          method: 'GET',
          headers: this._getHeaders()
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: Failed to load clinical variables`);
        }
        const data = await response.json();
        return data.data || data;
      } catch (err) {
        // Fallback or rethrow
        console.warn('DiabetesClient: Failed to fetch from primary, trying fallback', err);
        return this.getDefaultClinicalVariables();
      }
    }

    /**
     * Submits a diabetes assessment with glycemic markers, osmotic symptoms, and complications.
     */
    async submitAssessment(payload) {
      const response = await fetch(`${this.baseUrl}/assess`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || result.error || 'فشل في حفظ تقييم السكري');
      }
      return result.assessment || result;
    }

    /**
     * Retrieves an existing assessment by ID.
     */
    async getAssessment(assessmentId) {
      const response = await fetch(`${this.baseUrl}/assessment/${encodeURIComponent(assessmentId)}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر استرجاع تقييم السكري');
      }
      return result.assessment || result;
    }

    /**
     * Retrieves all assessments for a specific patient.
     */
    async getPatientAssessments(patientId) {
      const response = await fetch(`${this.baseUrl}/patient/${encodeURIComponent(patientId)}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر استرجاع سجلات المريض');
      }
      return result.assessments || result;
    }

    /**
     * Submits a formal specialist review (Endocrinologist / Internist).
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
     * Retrieves certified clinical diabetes report.
     */
    async getCertifiedReport(assessmentId) {
      const response = await fetch(`${this.baseUrl}/report/${encodeURIComponent(assessmentId)}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || result.error || 'تعذر استخراج التقرير الطبي المعتمد');
      }
      return result.report || result;
    }

    /**
     * Executes real-time ML risk scoring with Platt calibration & complication projections.
     */
    async inferMlRisk(payload) {
      const response = await fetch(`${this.baseUrl}/ml-inference`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || result.error || 'فشل استدلال نموذج الذكاء الاصطناعي');
      }
      return result.prediction || result;
    }

    /**
     * Records a single SMBG daily glucose reading with instant trajectory prediction.
     */
    async recordDailyGlucoseReading(payload) {
      const response = await fetch(`${this.baseUrl}/daily-log`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || result.error || 'فشل في تسجيل قراءة السكر اليومية');
      }
      return result;
    }

    /**
     * Ingests a batch of daily glucose readings (CGM/BGM stream).
     */
    async recordDailyGlucoseBatch(patientId, readingsArray, metadata = {}) {
      const response = await fetch(`${this.baseUrl}/daily-log/batch`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify({
          patient_id: patientId,
          readings: readingsArray,
          metadata: metadata
        })
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || result.error || 'فشل في مزامنة حزمة قراءات السكر');
      }
      return result;
    }

    /**
     * Retrieves daily glucose logs for a patient.
     */
    async getPatientDailyGlucoseLogs(patientId, options = {}) {
      const limit = options.limit || 50;
      const response = await fetch(`${this.baseUrl}/daily-log/${encodeURIComponent(patientId)}?limit=${limit}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر استرجاع قراءات السكر اليومية');
      }
      return result.readings || result.logs || [];
    }

    /**
     * Computes the Ambulatory Glucose Profile (AGP) Curve and TIR metrics.
     */
    async getPatientGlucoseCurve(patientId) {
      const response = await fetch(`${this.baseUrl}/daily-log/${encodeURIComponent(patientId)}/curve`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر حساب منحنى الانضباط السكري');
      }
      return result.curve_metrics || result.metrics || result;
    }

    /**
     * Fetches forward trajectory forecast and excursion risk alerts.
     */
    async getPatientGlucoseForecast(patientId, currentContext = {}) {
      const response = await fetch(`${this.baseUrl}/daily-log/${encodeURIComponent(patientId)}/forecast`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر استرجاع المسار التنبؤي للجلوكوز');
      }
      return result.forecast || result;
    }

    /**
     * Retrieves daily tracking model accuracy and Clarke Error Grid benchmark.
     */
    async getDailyTrackingBenchmark() {
      const response = await fetch(`${this.baseUrl}/daily-log-benchmark/accuracy`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'تعذر تحميل مقاييس الدقة المعتمدة');
      }
      return result;
    }

    /**
     * Default offline definitions if network is offline
     */
    getDefaultClinicalVariables() {
      return {
        specialty: 'Diabetes Mellitus & Endocrinology',
        specialty_ar: 'السكري والغدد الصماء وأمراض الباطنة',
        guidelines_reference: 'ADA Standards of Care 2024 & Egyptian Diabetes Association',
        biomarkers: [
          { id: 'fbg', name_ar: 'سكر صائم (Fasting Blood Glucose)', unit: 'mg/dL', normal_range: '70 - 99 mg/dL', prediabetes_range: '100 - 125 mg/dL', diabetes_range: '>= 126 mg/dL' },
          { id: 'ppg', name_ar: 'سكر فاطر بعد الأكل بساعتين (Postprandial)', unit: 'mg/dL', normal_range: '< 140 mg/dL', prediabetes_range: '140 - 199 mg/dL', diabetes_range: '>= 200 mg/dL' },
          { id: 'hba1c', name_ar: 'السكر التراكمي (HbA1c)', unit: '%', normal_range: '< 5.7%', prediabetes_range: '5.7% - 6.4%', diabetes_range: '>= 6.5%' },
          { id: 'random_bg', name_ar: 'سكر عشوائي (Random Blood Glucose)', unit: 'mg/dL', normal_range: '< 140 mg/dL', diabetes_range: '>= 200 mg/dL مع أعراض' }
        ],
        osmotic_symptoms_questions: [
          { id: 'polydipsia', question_ar: 'هل تشعر بعطش شديد مستمر وجفاف في الحلق رغم شرب الماء بكثرة؟' },
          { id: 'polyuria', question_ar: 'هل تعاني من كثرة التبول والاستيقاظ عدة مرات ليلاً للتبول؟' },
          { id: 'polyphagia', question_ar: 'هل تشعر بجوع شديد غير معتاد مع رغبة متكررة في تناول الطعام؟' },
          { id: 'unexplained_weight_loss', question_ar: 'هل لاحظت نقصاً ملحوظاً في الوزن دون اتباع حمية غذائية؟' },
          { id: 'fatigue', question_ar: 'هل تشعر بخمول وإجهاد عام مستمر وتشوش في الرؤية؟' }
        ],
        complication_screening_questions: [
          { id: 'peripheral_numbness', question_ar: 'هل تشعر بخدر أو تنميل في أصابع اليدين أو القدمين (شكشكة)؟' },
          { id: 'burning_feet', question_ar: 'هل تعاني من حرقة أو سخونة شديدة في باطن القدمين خاصة عند النوم؟' },
          { id: 'loss_of_sensation', question_ar: 'هل تشعر بضعف الإحساس بملمس الأرض أو الماء الساخن/البارد في قدميك؟' },
          { id: 'foamy_urine', question_ar: 'هل تلاحظ وجود رغوة غير معتادة مستمرة في البول (مؤشر زلال البول)؟' },
          { id: 'ankle_swelling', question_ar: 'هل تعاني من تورم أو انتفاخ في القدمين أو محيط الكاحلين؟' },
          { id: 'blurred_vision', question_ar: 'هل تعاني من تشوش مفاجئ أو زغللة في الرؤية وصعوبة في القراءة؟' },
          { id: 'prior_foot_ulcer', question_ar: 'هل سبق وأصبت بأي قرحة أو جرح بطيء الالتئام في قدميك؟' }
        ]
      };
    }
  }

  // Export UMD
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { DiabetesClient };
  } else {
    global.HealthVibes = global.HealthVibes || {};
    global.HealthVibes.DiabetesClient = DiabetesClient;
  }
})(typeof window !== 'undefined' ? window : globalThis);
