/**
 * Health Vibe AI - Pulmonary Fibrosis Expansion (IPF / ILD & FVC) REST Client
 * File: app/modules/pulmonary-fibrosis/pulmonary-fibrosis-client.js
 */

(function (global) {
  'use strict';

  class PulmonaryFibrosisClient {
    constructor(options = {}) {
      this.baseUrl = options.baseUrl || '/api/chronic/pulmonary-fibrosis';
      this.fastApiUrl = options.fastApiUrl || '/api/v1/pulmonary-fibrosis';
      this.authProvider = options.authProvider || null;
    }

    _getHeaders() {
      const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
      if (this.authProvider && typeof this.authProvider.getToken === 'function') {
        const token = this.authProvider.getToken();
        if (token) headers['Authorization'] = `Bearer ${token}`;
      }
      return headers;
    }

    async getClinicalVariables() {
      const res = await fetch(`${this.baseUrl}/clinical-variables`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'تعذر تحميل المتغيرات السريرية للتليف الرئوي');
      return data.schema || data;
    }

    async submitAssessment(payload) {
      const res = await fetch(`${this.baseUrl}/assess`, { method: 'POST', headers: this._getHeaders(), body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'فشل تسجيل تقييم التليف الرئوي');
      return data.assessment || data;
    }

    async predictMlRisk(payload) {
      const res = await fetch(`${this.baseUrl}/predict-ml`, { method: 'POST', headers: this._getHeaders(), body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'فشل استدلال نموذج التليف الرئوي');
      return data.prediction || data;
    }

    async getModelBenchmark() {
      const res = await fetch(`${this.baseUrl}/model-benchmark`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'تعذر تحميل معيار الدقة');
      return data.benchmark || data;
    }

    async getPatientDashboard(patientId) {
      const res = await fetch(`${this.baseUrl}/patient/${encodeURIComponent(patientId)}/dashboard`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'تعذر تحميل لوحة متابعة السعة الحيوية للرئة');
      return data.dashboard || data;
    }

    async submitSpecialistReview(reviewData) {
      const res = await fetch(`${this.baseUrl}/review`, { method: 'POST', headers: this._getHeaders(), body: JSON.stringify(reviewData) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'فشل اعتماد مراجعة استشاري الأمراض الصدرية');
      return data.assessment || data;
    }

    async getCertifiedReport(assessmentId) {
      const res = await fetch(`${this.baseUrl}/report/${encodeURIComponent(assessmentId)}`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'تعذر إصدار تقرير التليف الرئوي المعتمد');
      return data.report || data;
    }

    async verifyCertifiedReport(report) {
      const res = await fetch(`${this.baseUrl}/report/verify`, { method: 'POST', headers: this._getHeaders(), body: JSON.stringify({ report }) });
      const data = await res.json();
      return data.verification || data;
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PulmonaryFibrosisClient };
  } else {
    global.PulmonaryFibrosisClient = PulmonaryFibrosisClient;
  }
})(typeof window !== 'undefined' ? window : globalThis);
