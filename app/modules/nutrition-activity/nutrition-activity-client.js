/**
 * Health Vibe AI - Clinical Nutrition (MNT) & Physical Activity API Client
 * File: app/modules/nutrition-activity/nutrition-activity-client.js
 */

(function (global) {
  'use strict';

  class NutritionActivityClient {
    constructor(options = {}) {
      this.baseUrl = options.baseUrl || '/api/chronic/nutrition-activity';
      this.fastApiUrl = options.fastApiUrl || '/api/v1/nutrition-activity';
      this.authProvider = options.authProvider || null;
    }

    _getHeaders() {
      const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      };
      if (this.authProvider && typeof this.authProvider.getToken === 'function') {
        const token = this.authProvider.getToken();
        if (token) headers['Authorization'] = `Bearer ${token}`;
      }
      return headers;
    }

    async getClinicalVariables() {
      const response = await fetch(`${this.baseUrl}/clinical-variables`, { method: 'GET', headers: this._getHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر تحميل المتغيرات السريرية للتغذية العلاجية');
      return result.schema || result;
    }

    async submitAssessment(payload) {
      const response = await fetch(`${this.baseUrl}/assess`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || 'فشل توليد خطة التغذية العلاجية');
      return result.plan || result;
    }

    async predictMlPlan(payload) {
      const response = await fetch(`${this.baseUrl}/predict-ml`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || 'فشل استدلال نموذج التغذية والنشاط البدني');
      return result.prediction || result;
    }

    async getModelBenchmark() {
      const response = await fetch(`${this.baseUrl}/model-benchmark`, { method: 'GET', headers: this._getHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر تحميل معيار الدقة');
      return result.benchmark || result;
    }

    async getPlan(planId) {
      const response = await fetch(`${this.baseUrl}/plan/${encodeURIComponent(planId)}`, { method: 'GET', headers: this._getHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر استرجاع خطة التغذية');
      return result.plan || result;
    }

    async getPatientPlans(patientId) {
      const response = await fetch(`${this.baseUrl}/patient/${encodeURIComponent(patientId)}`, { method: 'GET', headers: this._getHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر استرجاع خطط المريض');
      return result.plans || result;
    }

    async submitSpecialistReview(reviewData) {
      const response = await fetch(`${this.baseUrl}/review`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(reviewData)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || 'فشل اعتماد أخصائي التغذية/الباطنة');
      return result.plan || result;
    }

    async getCertifiedReport(planId) {
      const response = await fetch(`${this.baseUrl}/report/${encodeURIComponent(planId)}`, { method: 'GET', headers: this._getHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || 'تعذر إصدار التقرير المعتمد');
      return result.report || result;
    }

    async verifyCertifiedReport(report) {
      const response = await fetch(`${this.baseUrl}/report/verify`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify({ report })
      });
      const result = await response.json();
      return result.verification || result;
    }

    async getComplianceRoPA() {
      const response = await fetch(`${this.baseUrl}/compliance/ropa`, { method: 'GET', headers: this._getHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر تحميل سجل المعالجة ROPA-15');
      return result;
    }

    async revokeConsentAndErase(patientId, reason = 'PATIENT_ARTICLE_13_UI_REVOCATION', eraseData = true) {
      const response = await fetch(`${this.baseUrl}/consent/revoke`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify({ patient_id: patientId, reason, erase_data: eraseData })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'فشل سحب الموافقة وفق المادة 13');
      return result;
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NutritionActivityClient };
  }
  if (global) {
    global.NutritionActivityClient = NutritionActivityClient;
  }
})(typeof window !== 'undefined' ? window : globalThis);
