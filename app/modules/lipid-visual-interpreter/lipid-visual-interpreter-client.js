/**
 * Health Vibe AI - Simplified Visual Lipid Interpreter API Client
 * File: app/modules/lipid-visual-interpreter/lipid-visual-interpreter-client.js
 */

(function (global) {
  'use strict';

  class LipidVisualInterpreterClient {
    constructor(options = {}) {
      this.baseUrl = options.baseUrl || '/api/chronic/lipid-interpreter';
      this.fastApiUrl = options.fastApiUrl || '/api/v1/lipid-interpreter';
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
      const res = await fetch(`${this.baseUrl}/clinical-variables`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'تعذر تحميل المتغيرات السريرية للتفسير البصري للدهون');
      return data.schema || data;
    }

    async submitInterpretation(payload) {
      const res = await fetch(`${this.baseUrl}/interpret`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'فشل توليد التقرير البصري الملوّن');
      return data.interpretation || data;
    }

    async predictMlDecision(payload) {
      const res = await fetch(`${this.baseUrl}/predict-ml`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'فشل استدلال نموذج القرار العلاجي للدهون');
      return data.prediction || data;
    }

    async getModelBenchmark() {
      const res = await fetch(`${this.baseUrl}/model-benchmark`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'تعذر تحميل معيار دقة النموذج');
      return data.benchmark || data;
    }

    async getInterpretation(interpretationId) {
      const res = await fetch(`${this.baseUrl}/interpretation/${encodeURIComponent(interpretationId)}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'تعذر استرجاع تقرير التفسير البصري');
      return data.interpretation || data;
    }

    async getPatientInterpretations(patientId) {
      const res = await fetch(`${this.baseUrl}/patient/${encodeURIComponent(patientId)}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'تعذر استرجاع سجل التقارير البصرية للمريض');
      return data.interpretations || data;
    }

    async submitPhysicianDecision(reviewData) {
      const res = await fetch(`${this.baseUrl}/review`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(reviewData)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'فشل اعتماد قرار الطبيب المختص');
      return data.interpretation || data;
    }

    async getCertifiedReport(interpretationId) {
      const res = await fetch(`${this.baseUrl}/report/${encodeURIComponent(interpretationId)}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'تعذر إصدار التقرير البصري المعتمد');
      return data.report || data;
    }

    async verifyCertifiedReport(report) {
      const res = await fetch(`${this.baseUrl}/report/verify`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify({ report })
      });
      const data = await res.json();
      return data.verification || data;
    }

    async getComplianceRoPA() {
      const res = await fetch(`${this.baseUrl}/compliance/ropa`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'تعذر تحميل سجل المعالجة ROPA-17');
      return data;
    }

    async revokeConsentAndErase(patientId, reason = 'PATIENT_ARTICLE_13_UI_REVOCATION', eraseData = true) {
      const res = await fetch(`${this.baseUrl}/consent/revoke`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify({ patient_id: patientId, reason, erase_data: eraseData })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'فشل سحب الموافقة وفق المادة 13');
      return data;
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LipidVisualInterpreterClient };
  } else {
    global.LipidVisualInterpreterClient = LipidVisualInterpreterClient;
  }
})(typeof window !== 'undefined' ? window : globalThis);
