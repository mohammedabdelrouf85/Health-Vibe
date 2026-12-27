/**
 * Health Vibe AI - Obesity & Metabolic Health API Client
 * File: app/modules/obesity-metabolic/obesity-metabolic-client.js
 *
 * Communicates with /api/chronic/obesity-metabolic/* and /api/v1/obesity-metabolic/*
 * Standards: WHO BMI, NICE NG246 WHtR, IDF MENA / NCEP ATP III, Chung STOP-BANG, IOM.
 */

(function (global) {
  'use strict';

  class ObesityMetabolicClient {
    constructor(options = {}) {
      this.baseUrl = options.baseUrl || '/api/chronic/obesity-metabolic';
      this.fastApiUrl = options.fastApiUrl || '/api/v1/obesity-metabolic';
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
      const response = await fetch(`${this.baseUrl}/clinical-variables`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر تحميل المتغيرات السريرية لوحدة السمنة والتمثيل الغذائي');
      return result.schema || result;
    }

    async submitAssessment(payload) {
      const response = await fetch(`${this.baseUrl}/assess`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || 'فشل تقييم السمنة والتمثيل الغذائي');
      return result.assessment || result;
    }

    async predictMlRisk(payload) {
      const response = await fetch(`${this.baseUrl}/predict-ml`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || 'فشل استدلال نموذج السمنة والتمثيل الغذائي');
      return result.prediction || result;
    }

    async getModelBenchmark() {
      const response = await fetch(`${this.baseUrl}/model-benchmark`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر تحميل معيار دقة النموذج');
      return result.benchmark || result;
    }

    async getAssessment(assessmentId) {
      const response = await fetch(`${this.baseUrl}/assessment/${encodeURIComponent(assessmentId)}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر استرجاع التقييم');
      return result.assessment || result;
    }

    async getPatientAssessments(patientId) {
      const response = await fetch(`${this.baseUrl}/patient/${encodeURIComponent(patientId)}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر استرجاع سجل المريض');
      return result.assessments || result;
    }

    async submitSpecialistReview(reviewData) {
      const response = await fetch(`${this.baseUrl}/review`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(reviewData)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || 'فشل اعتماد الاستشاري');
      return result.assessment || result;
    }

    async getCertifiedReport(assessmentId) {
      const response = await fetch(`${this.baseUrl}/report/${encodeURIComponent(assessmentId)}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || 'تعذر إصدار التقرير الطبي المعتمد');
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
      const response = await fetch(`${this.baseUrl}/compliance/ropa`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر تحميل سجل المعالجة ROPA-14');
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
    module.exports = { ObesityMetabolicClient };
  }
  if (global) {
    global.ObesityMetabolicClient = ObesityMetabolicClient;
  }
})(typeof window !== 'undefined' ? window : globalThis);
