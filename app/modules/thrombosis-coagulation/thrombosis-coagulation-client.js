/**
 * Health Vibe AI - Thrombosis & Coagulation REST API Client
 * File: app/modules/thrombosis-coagulation/thrombosis-coagulation-client.js
 */

(function (global) {
  'use strict';

  class ThrombosisCoagulationClient {
    constructor(options = {}) {
      this.baseUrl = options.baseUrl || '/api/chronic/thrombosis-coagulation';
      this.fastApiUrl = options.fastApiUrl || '/api/v1/thrombosis-coagulation';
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
      if (!res.ok) throw new Error(data.message || 'تعذر تحميل المتغيرات السريرية للتجلط والسيولة');
      return data.schema || data;
    }

    async submitAssessment(payload) {
      const res = await fetch(`${this.baseUrl}/assess`, { method: 'POST', headers: this._getHeaders(), body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'فشل تقييم مخاطر التجلط والسيولة');
      return data.assessment || data;
    }

    async predictMlRisk(payload) {
      const res = await fetch(`${this.baseUrl}/predict-ml`, { method: 'POST', headers: this._getHeaders(), body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'فشل استدلال نموذج التجلط والسيولة');
      return data.prediction || data;
    }

    async getModelBenchmark() {
      const res = await fetch(`${this.baseUrl}/model-benchmark`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'تعذر تحميل معيار الدقة');
      return data.benchmark || data;
    }

    async getAssessment(assessmentId) {
      const res = await fetch(`${this.baseUrl}/assessment/${encodeURIComponent(assessmentId)}`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'تعذر استرجاع التقييم');
      return data.assessment || data;
    }

    async getPatientAssessments(patientId) {
      const res = await fetch(`${this.baseUrl}/patient/${encodeURIComponent(patientId)}`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'تعذر استرجاع سجل المريض');
      return data.assessments || data;
    }

    async submitSpecialistReview(reviewData) {
      const res = await fetch(`${this.baseUrl}/review`, { method: 'POST', headers: this._getHeaders(), body: JSON.stringify(reviewData) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'فشل اعتماد المراجعة الطبية العاجلة');
      return data.assessment || data;
    }

    async getCertifiedReport(assessmentId) {
      const res = await fetch(`${this.baseUrl}/report/${encodeURIComponent(assessmentId)}`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'تعذر إصدار التقرير المعتمد');
      return data.report || data;
    }

    async verifyCertifiedReport(report) {
      const res = await fetch(`${this.baseUrl}/report/verify`, { method: 'POST', headers: this._getHeaders(), body: JSON.stringify({ report }) });
      const data = await res.json();
      return data.verification || data;
    }

    async getComplianceRoPA() {
      const res = await fetch(`${this.baseUrl}/compliance/ropa`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'تعذر تحميل سجل المعالجة ROPA-18');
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
    module.exports = { ThrombosisCoagulationClient };
  } else {
    global.ThrombosisCoagulationClient = ThrombosisCoagulationClient;
  }
})(typeof window !== 'undefined' ? window : globalThis);
