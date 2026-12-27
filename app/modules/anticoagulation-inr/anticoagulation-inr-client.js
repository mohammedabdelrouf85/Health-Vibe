/**
 * Health Vibe AI - Anticoagulation INR & D-Dimer Monitoring REST Client
 * File: app/modules/anticoagulation-inr/anticoagulation-inr-client.js
 */

(function (global) {
  'use strict';

  class AnticoagulationInrClient {
    constructor(options = {}) {
      this.baseUrl = options.baseUrl || '/api/chronic/inr-monitoring';
      this.fastApiUrl = options.fastApiUrl || '/api/v1/inr-monitoring';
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
      if (!res.ok) throw new Error(data.message || 'تعذر تحميل المتغيرات السريرية لمتابعة السيولة');
      return data.schema || data;
    }

    async submitReading(payload) {
      const res = await fetch(`${this.baseUrl}/log`, { method: 'POST', headers: this._getHeaders(), body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'فشل تسجيل نتيجة تحليل السيولة');
      return data.log || data;
    }

    async predictMlStewardship(payload) {
      const res = await fetch(`${this.baseUrl}/predict-ml`, { method: 'POST', headers: this._getHeaders(), body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'فشل استدلال نموذج متابعة السيولة');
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
      if (!res.ok) throw new Error(data.message || 'تعذر تحميل لوحة متابعة السيولة');
      return data.dashboard || data;
    }

    async submitPhysicianAdjustment(reviewData) {
      const res = await fetch(`${this.baseUrl}/review`, { method: 'POST', headers: this._getHeaders(), body: JSON.stringify(reviewData) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'فشل اعتماد تعديل جرعة السيولة');
      return data.log || data;
    }

    async getCertifiedReport(logId) {
      const res = await fetch(`${this.baseUrl}/report/${encodeURIComponent(logId)}`, { method: 'GET', headers: this._getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'تعذر إصدار التقرير المعتمد لجدول السيولة');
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
      if (!res.ok) throw new Error(data.message || 'تعذر تحميل سجل المعالجة ROPA-19');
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
    module.exports = { AnticoagulationInrClient };
  } else {
    global.AnticoagulationInrClient = AnticoagulationInrClient;
  }
})(typeof window !== 'undefined' ? window : globalThis);
