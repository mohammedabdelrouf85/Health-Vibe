/**
 * Health Vibe AI - Integrated Cardiovascular Risk Assessment API Client
 * File: app/modules/cardiovascular-risk/cardiovascular-risk-client.js
 *
 * Communicates with /api/chronic/cardiovascular-risk/* and /api/v1/cardiovascular-risk/*
 * Standards: ACC/AHA 2024 PCE, ESC/ESH 2023 SCORE2-MENA, EgSC/ESHS, KDIGO 2024.
 */

(function (global) {
  'use strict';

  class CardiovascularRiskClient {
    constructor(options = {}) {
      this.baseUrl = options.baseUrl || '/api/chronic/cardiovascular-risk';
      this.fastApiUrl = options.fastApiUrl || '/api/v1/cardiovascular-risk';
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
      if (!response.ok) throw new Error(result.message || 'تعذر تحميل المتغيرات السريرية للخطر القلبي');
      return result.data || result;
    }

    async submitAssessment(payload) {
      const response = await fetch(`${this.baseUrl}/assess`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || 'فشل في تقييم الخطر القلبي الوعائي');
      return result.assessment || result;
    }

    async predictMlRisk(payload) {
      const response = await fetch(`${this.baseUrl}/predict-ml`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || 'فشل استدلال نموذج الخطر القلبي');
      return result.prediction || result;
    }

    async getModelBenchmark() {
      const response = await fetch(`${this.baseUrl}/model-benchmark`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر تحميل معايير الدقة');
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
      if (!response.ok) throw new Error(result.message || result.error || 'فشل اعتماد استشاري القلب/الباطنة');
      return result.assessment || result;
    }

    async getCertifiedReport(assessmentId) {
      const response = await fetch(`${this.baseUrl}/report/${encodeURIComponent(assessmentId)}`, {
        method: 'GET',
        headers: this._getHeaders()
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || result.error || 'تعذر استخراج التقرير القلبي المعتمد');
      return result.report || result;
    }

    async getComplianceRoPA() {
      const response = await fetch(`${this.baseUrl}/compliance/ropa`, { method: 'GET', headers: this._getHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر تحميل سجل RoPA');
      return result;
    }

    async recordConsent(patientId, options = {}) {
      const response = await fetch(`${this.baseUrl}/consent`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify({ patient_id: patientId, ...options })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر توثيق الموافقة');
      return result.consent || result;
    }

    async revokeConsent(patientId, reason = 'PATIENT_INVOKED_LAW_151_ARTICLE_13') {
      const response = await fetch(`${this.baseUrl}/consent/revoke`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify({ patient_id: patientId, reason })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'تعذر سحب الموافقة');
      return result.consent || result;
    }

    async verifyReportSignature(report) {
      const response = await fetch(`${this.baseUrl}/report/verify`, {
        method: 'POST',
        headers: this._getHeaders(),
        body: JSON.stringify({ report })
      });
      const result = await response.json();
      return result.verification || result;
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CardiovascularRiskClient };
  } else {
    global.HealthVibes = global.HealthVibes || {};
    global.HealthVibes.CardiovascularRiskClient = CardiovascularRiskClient;
  }
})(typeof window !== 'undefined' ? window : globalThis);
