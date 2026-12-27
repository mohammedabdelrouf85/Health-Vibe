/**
 * Health Vibe AI - Lipid & Dyslipidemia 3-Screen UI Controller
 * File: app/modules/lipid-dyslipidemia/lipid-dyslipidemia-ui-controller.js
 */

(function (global) {
  'use strict';

  class LipidDyslipidemiaUIController {
    constructor(options = {}) {
      this.client = options.client || (global.LipidDyslipidemiaClient ? new global.LipidDyslipidemiaClient() : null);
      this.ui = options.ui || global.LipidDyslipidemiaUI;
      this.currentAssessment = null;
      this.currentMlPrediction = null;
      this.currentCertifiedReport = null;
    }

    init() {
      if (typeof document === 'undefined') return;
      this._bindTabs();
      this._bindLiveInputs();
      this._bindActions();
      this.updateLivePreview();
    }

    _el(id) { return document.getElementById(id); }
    _num(id) {
      const el = this._el(id);
      if (!el || el.value === '' || el.value === null) return undefined;
      const val = Number(el.value);
      return Number.isNaN(val) ? undefined : val;
    }
    _checked(id) { const el = this._el(id); return Boolean(el && el.checked); }

    switchTab(tabName) {
      document.querySelectorAll('.hv-lip-tab-btn').forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tabName));
      document.querySelectorAll('.hv-lip-screen').forEach((sec) => sec.classList.toggle('active', sec.id === `screen-${tabName}`));
    }

    _bindTabs() {
      document.querySelectorAll('.hv-lip-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
      });
    }

    collectFormPayload() {
      return {
        patient_id: (this._el('lip-patient-id') && this._el('lip-patient-id').value.trim()) || 'PAT-LIP-GUEST',
        age: this._num('lip-age'),
        gender: (this._el('lip-gender') && this._el('lip-gender').value) || 'male',
        fasting_hours: this._num('lip-fasting'),
        total_cholesterol: this._num('lip-tc'),
        ldl_c: this._num('lip-ldl'),
        hdl_c: this._num('lip-hdl'),
        triglycerides: this._num('lip-tg'),
        apob_mg_dl: this._num('lip-apob'),
        lp_a_nmol_l: this._num('lip-lpa'),
        cac_score: this._num('lip-cac'),
        systolic: this._num('lip-sbp'),
        diastolic: this._num('lip-dbp'),
        smoking_status: (this._el('lip-smoking') && this._el('lip-smoking').value) || 'never',
        hba1c: this._num('lip-hba1c'),
        on_bp_treatment: this._checked('chk-lip-bp-tx'),
        shisha_waterpipe_use: this._checked('chk-lip-shisha'),
        has_diabetes: this._checked('chk-lip-diabetes'),
        family_history_premature_cad: this._checked('chk-lip-fam-cad'),
        family_history_high_ldl: this._checked('chk-lip-fam-ldl'),
        tendon_xanthomas: this._checked('chk-lip-xanthoma'),
        premature_corneal_arcus_under_45: this._checked('chk-lip-arcus'),
        alt_u_l: this._num('lip-alt'),
        ck_u_l: this._num('lip-ck'),
        tsh_miu_l: this._num('lip-tsh'),
        on_statin_therapy: this._checked('chk-lip-on-statin'),
        statin_intensity: (this._el('lip-statin-intensity') && this._el('lip-statin-intensity').value) || 'none',
        has_ckd_or_nephrotic: this._checked('chk-lip-ckd'),
        has_fatty_liver_masld: this._checked('chk-lip-masld'),
        statin_muscle_pain_myalgia: this._checked('chk-lip-myalgia'),
        established_ascvd: this._checked('chk-lip-ascvd'),
        is_pregnant_or_breastfeeding: this._checked('chk-lip-pregnant'),
        acute_epigastric_pain_radiating_back: this._checked('chk-lip-pancreatitis-pain')
      };
    }

    _bindLiveInputs() {
      const ids = [
        'lip-age', 'lip-gender', 'lip-tc', 'lip-ldl', 'lip-hdl', 'lip-tg', 'lip-sbp', 'lip-cac', 'lip-smoking',
        'chk-lip-shisha', 'chk-lip-diabetes', 'chk-lip-fam-cad', 'chk-lip-fam-ldl', 'chk-lip-xanthoma', 'chk-lip-arcus', 'chk-lip-ascvd'
      ];
      ids.forEach((id) => {
        const el = this._el(id);
        if (el) {
          el.addEventListener('input', () => this.updateLivePreview());
          el.addEventListener('change', () => this.updateLivePreview());
        }
      });
    }

    updateLivePreview() {
      if (!this.ui) return;
      const p = this.ui.computeLivePreview(this.collectFormPayload());
      if (this._el('live-lip-ldl')) this._el('live-lip-ldl').textContent = p.ldl !== null ? `${p.ldl} mg/dL` : '--';
      if (this._el('live-lip-ldl-source')) this._el('live-lip-ldl-source').textContent = p.ldlSource;
      if (this._el('live-lip-nonhdl')) this._el('live-lip-nonhdl').textContent = p.nonHdl !== null ? `${p.nonHdl} / ${p.remnant ?? '--'}` : '--';
      if (this._el('live-lip-ratios')) this._el('live-lip-ratios').textContent = `TC/HDL: ${p.tcHdl ?? '--'} • TG/HDL: ${p.tgHdl ?? '--'}`;
      if (this._el('live-lip-aip')) this._el('live-lip-aip').textContent = p.aip !== null ? `${p.aip}` : '--';
      if (this._el('live-lip-fh')) this._el('live-lip-fh').textContent = `DLCN FH: ${p.dlcnPoints} نقاط`;
      if (this._el('live-lip-ascvd')) this._el('live-lip-ascvd').textContent = `${p.ascvdRiskPct}%`;
      if (this._el('live-lip-target')) this._el('live-lip-target').textContent = `هدف LDL < ${p.ldlTarget} mg/dL`;

      const clsMap = { LOW_RISK: 'active-low', BORDERLINE_RISK: 'active-border', INTERMEDIATE_RISK: 'active-interm', HIGH_RISK: 'active-high' };
      document.querySelectorAll('[data-ascvd-cat]').forEach((step) => {
        step.className = 'hv-lip-ladder-step';
        if (step.dataset.ascvdCat === p.ascvdCategory && clsMap[p.ascvdCategory]) {
          step.classList.add(clsMap[p.ascvdCategory]);
        }
      });
    }

    _bindActions() {
      const submitBtn = this._el('btn-submit-lip-assessment');
      if (submitBtn) submitBtn.addEventListener('click', () => this.handleEvaluateAssessment());
      const toRevBtn = this._el('btn-go-to-review');
      if (toRevBtn) toRevBtn.addEventListener('click', () => this.switchTab('review'));
      const certBtn = this._el('btn-certify-lip-assessment');
      if (certBtn) certBtn.addEventListener('click', () => this.handleSpecialistCertification());
      const printBtn = this._el('btn-print-lip-report');
      if (printBtn) printBtn.addEventListener('click', () => global.print && global.print());
      const verifyBtn = this._el('btn-verify-lip-signature');
      if (verifyBtn) verifyBtn.addEventListener('click', () => this.handleVerifySignature());

      const revokeBtn = this._el('btn-revoke-lip-consent');
      if (revokeBtn) revokeBtn.addEventListener('click', () => this.handleRevokeConsent());
    }

    async handleEvaluateAssessment() {
      const statusEl = this._el('lip-submit-status');
      if (!this._checked('chk-lip-consent-law151')) {
        if (statusEl) statusEl.textContent = '⚠️ يجب تأكيد الموافقة الصريحة وفق القانون 151 لسنة 2020 أولاً.';
        return;
      }
      const payload = this.collectFormPayload();
      if (statusEl) statusEl.textContent = '⏳ جارٍ تحليل ملف الدهون وحساب خطر تصلب الشرايين المعاير...';
      try {
        const [assessment, mlPred] = await Promise.all([
          this.client.submitAssessment(payload),
          this.client.predictMlRisk(payload)
        ]);
        this.currentAssessment = assessment;
        this.currentMlPrediction = mlPred;
        this._renderResults(assessment, mlPred);
        this._populateReviewWorkspace(assessment);
        if (statusEl) statusEl.textContent = `✅ تم حفظ التقييم بنجاح (${assessment.assessment_id}).`;
      } catch (err) {
        if (statusEl) statusEl.textContent = `❌ ${err.message}`;
      }
    }

    _renderResults(assessment, mlPred) {
      const box = this._el('lip-results-box');
      if (box) box.style.display = 'block';
      const lp = assessment.lipid_panel;
      const ascvd = assessment.ascvd_10yr_assessment;
      const fh = assessment.familial_hypercholesterolemia;

      if (this._el('res-lip-ldl')) this._el('res-lip-ldl').textContent = `${lp.ldl_c ?? '--'} mg/dL`;
      if (this._el('res-lip-ldl-gap')) this._el('res-lip-ldl-gap').textContent = `الهدف <${ascvd.personalized_ldl_target_mg_dl} (خفض مطلوب ${ascvd.ldl_percent_reduction_needed}%)`;
      if (this._el('res-lip-nonhdl')) this._el('res-lip-nonhdl').textContent = `${lp.non_hdl_c} / TG ${lp.triglycerides}`;
      if (this._el('res-lip-remnant')) this._el('res-lip-remnant').textContent = `Remnant: ${lp.remnant_cholesterol} mg/dL`;
      if (this._el('res-lip-ascvd')) this._el('res-lip-ascvd').textContent = `${ascvd.ten_year_ascvd_risk_percent}%`;
      if (this._el('res-lip-ascvd-cat')) this._el('res-lip-ascvd-cat').textContent = `${ascvd.ascvd_risk_category} (ESC: ${ascvd.esc_eas_risk_tier})`;
      if (this._el('res-lip-fh-aip')) this._el('res-lip-fh-aip').textContent = `DLCN ${fh.dlcn_points} | AIP ${mlPred.atherogenic_index_of_plasma.aip_value}`;
      if (this._el('res-lip-guidance')) this._el('res-lip-guidance').textContent = assessment.decision_support_therapy_guidance;

      const banner = this._el('lip-safety-banner');
      if (banner) {
        const alerts = assessment.clinical_safety_alerts || [];
        if (alerts.length) {
          banner.classList.add('visible');
          banner.innerHTML = alerts.map((a) => `<div style="margin-bottom:6px;"><strong>🚨 ${a.title_ar || a.code}:</strong> ${a.message_ar}</div>`).join('');
        } else {
          banner.classList.remove('visible');
          banner.innerHTML = '';
        }
      }

      if (this._el('lip-panel-svg')) this._el('lip-panel-svg').innerHTML = this.ui.renderLipidPanelSvg(lp, ascvd.personalized_ldl_target_mg_dl);
      if (this._el('res-lip-xai-container')) this._el('res-lip-xai-container').innerHTML = this.ui.renderXaiHtml(mlPred.xai_feature_attributions);
      if (this._el('res-lip-counterfactuals')) this._el('res-lip-counterfactuals').innerHTML = this.ui.renderCounterfactualsHtml(mlPred.modifiable_lipid_counterfactuals);
    }

    _populateReviewWorkspace(assessment) {
      const lp = assessment.lipid_panel;
      const ascvd = assessment.ascvd_10yr_assessment;
      if (this._el('rev-lip-case-id')) this._el('rev-lip-case-id').textContent = assessment.assessment_id;
      if (this._el('rev-lip-panel')) this._el('rev-lip-panel').textContent = `TC ${lp.total_cholesterol} | LDL ${lp.ldl_c ?? '--'} | HDL ${lp.hdl_c} | TG ${lp.triglycerides}`;
      if (this._el('rev-lip-ascvd')) this._el('rev-lip-ascvd').textContent = `ASCVD ${ascvd.ten_year_ascvd_risk_percent}% | هدف <${ascvd.personalized_ldl_target_mg_dl}`;
      if (this._el('rev-lip-guidance')) this._el('rev-lip-guidance').textContent = assessment.decision_support_therapy_guidance;
      if (this._el('lip-approved-ldl')) this._el('lip-approved-ldl').value = ascvd.personalized_ldl_target_mg_dl;
      if (this._el('lip-approved-therapy')) this._el('lip-approved-therapy').value = assessment.decision_support_therapy_guidance;

      const list = this._el('rev-lip-alerts-list');
      if (list) {
        const alerts = assessment.clinical_safety_alerts || [];
        list.innerHTML = alerts.length
          ? alerts.map((a) => `<div style="background:#fef2f2;border:1px solid #fecaca;padding:8px 12px;border-radius:8px;margin-bottom:6px;font-size:12.5px;color:#991b1b;"><strong>${a.title_ar}:</strong> ${a.message_ar}</div>`).join('')
          : '<div style="background:#eef2ff;border:1px solid #c7d2fe;padding:8px 12px;border-radius:8px;font-size:12.5px;color:#312e81;">لا توجد إنذارات طوارئ حرجة في ملف الدهون.</div>';
      }
    }

    async handleSpecialistCertification() {
      const statusEl = this._el('lip-review-status');
      if (!this.currentAssessment) {
        if (statusEl) statusEl.textContent = '⚠️ يرجى إتمام التقييم في الشاشة ١ أولاً.';
        return;
      }
      const reviewData = {
        assessment_id: this.currentAssessment.assessment_id,
        reviewer_name: this._el('lip-doc-name') ? this._el('lip-doc-name').value.trim() : '',
        specialist_role: this._el('lip-doc-role') ? this._el('lip-doc-role').value : 'cardiologist',
        license_number: this._el('lip-doc-license') ? this._el('lip-doc-license').value.trim() : '',
        approved_ldl_target_mg_dl: this._num('lip-approved-ldl'),
        approved_lipid_therapy_plan: this._el('lip-approved-therapy') ? this._el('lip-approved-therapy').value : undefined,
        retest_interval_weeks: this._num('lip-retest-weeks') || 8,
        clinical_notes: this._el('lip-doc-notes') ? this._el('lip-doc-notes').value.trim() : ''
      };
      if (statusEl) statusEl.textContent = '⏳ جارٍ توثيق الاعتماد الطبي وتوليد التقرير المعتمد...';
      try {
        const updated = await this.client.submitSpecialistReview(reviewData);
        this.currentAssessment = updated;
        const report = await this.client.getCertifiedReport(updated.assessment_id);
        this.currentCertifiedReport = report;
        this._renderCertifiedReport(report);
        if (statusEl) statusEl.textContent = `✅ تم اعتماد التقييم وإصدار التقرير (${report.report_id}).`;
        this.switchTab('report');
      } catch (err) {
        if (statusEl) statusEl.textContent = `❌ ${err.message}`;
      }
    }

    _renderCertifiedReport(report) {
      const rev = report.specialist_review;
      const lp = report.lipid_panel;
      const ascvd = report.ascvd_10yr_assessment;
      if (this._el('cert-lip-report-id')) this._el('cert-lip-report-id').textContent = report.report_id;
      if (this._el('cert-lip-issued-at')) this._el('cert-lip-issued-at').textContent = new Date(report.issued_at).toLocaleString('ar-EG');
      if (this._el('cert-lip-patient-id')) this._el('cert-lip-patient-id').textContent = report.patient_id;
      if (this._el('cert-lip-tc-ldl')) this._el('cert-lip-tc-ldl').textContent = `TC ${lp.total_cholesterol} / LDL ${lp.ldl_c ?? '--'}`;
      if (this._el('cert-lip-hdl-tg')) this._el('cert-lip-hdl-tg').textContent = `HDL ${lp.hdl_c} / TG ${lp.triglycerides}`;
      if (this._el('cert-lip-ascvd')) this._el('cert-lip-ascvd').textContent = `${ascvd.ten_year_ascvd_risk_percent}% (${ascvd.ascvd_risk_category})`;
      if (this._el('cert-lip-target')) this._el('cert-lip-target').textContent = `<${rev.approved_ldl_target_mg_dl} mg/dL (${rev.retest_interval_weeks} أسابيع)`;
      if (this._el('cert-lip-therapy')) this._el('cert-lip-therapy').textContent = `الخطة المعتمدة: ${rev.approved_lipid_therapy_plan}`;
      if (this._el('cert-lip-notes')) this._el('cert-lip-notes').textContent = rev.clinical_notes || '';
      if (this._el('cert-lip-alerts')) {
        const alerts = report.clinical_safety_alerts || [];
        this._el('cert-lip-alerts').textContent = alerts.length ? `تنبيهات مسجلة: ${alerts.map((a) => a.title_ar).join(' | ')}` : '';
      }
      if (this._el('cert-lip-doc-name')) this._el('cert-lip-doc-name').textContent = rev.reviewer_name;
      if (this._el('cert-lip-doc-role')) this._el('cert-lip-doc-role').textContent = rev.specialist_role;
      if (this._el('cert-lip-doc-license')) this._el('cert-lip-doc-license').textContent = rev.license_number;
      if (this._el('cert-lip-digital-sig')) {
        this._el('cert-lip-digital-sig').textContent = `HMAC-SHA256: ${report.digital_signature.hash} | Lipid SHA-256: ${report.digital_signature.lipid_panel_integrity_hash}`;
      }
      if (this._el('cert-lip-panel-svg')) {
        this._el('cert-lip-panel-svg').innerHTML = this.ui.renderLipidPanelSvg(lp, rev.approved_ldl_target_mg_dl);
      }
    }

    async handleVerifySignature() {
      const statusEl = this._el('lip-verify-status');
      if (!this.currentCertifiedReport) {
        if (statusEl) statusEl.textContent = '⚠️ لا يوجد تقرير معتمد للتحقق منه بعد.';
        return;
      }
      const res = await this.client.verifyCertifiedReport(this.currentCertifiedReport);
      if (statusEl) {
        statusEl.textContent = res.valid
          ? `✅ التوقيع التشفيري وبصمة ملف الدهون سليمان 100% (${res.algorithm}).`
          : `❌ فشل التحقق: ${res.reason}`;
      }
    }

    async handleRevokeConsent() {
      const statusEl = this._el('lip-consent-status');
      const patientId = (this._el('lip-patient-id') && this._el('lip-patient-id').value.trim()) || 'PAT-LIP-GUEST';
      try {
        await this.client.revokeConsentAndErase(patientId, 'PATIENT_ARTICLE_13_UI_REVOCATION', true);
        if (this._el('chk-lip-consent-law151')) this._el('chk-lip-consent-law151').checked = false;
        this.currentAssessment = null;
        this.currentMlPrediction = null;
        this.currentCertifiedReport = null;
        if (statusEl) statusEl.textContent = '🚫 تم سحب الموافقة ومحو البيانات وفق المادتين 13 و14 من القانون 151 لسنة 2020.';
      } catch (err) {
        if (statusEl) statusEl.textContent = `❌ ${err.message}`;
      }
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      if (document.getElementById('btn-submit-lip-assessment')) {
        const controller = new LipidDyslipidemiaUIController();
        controller.init();
        global.lipidDyslipidemiaController = controller;
      }
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LipidDyslipidemiaUIController };
  }
  if (global) {
    global.LipidDyslipidemiaUIController = LipidDyslipidemiaUIController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
