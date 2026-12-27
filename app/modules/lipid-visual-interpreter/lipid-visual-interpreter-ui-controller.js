/**
 * Health Vibe AI - Simplified Visual Lipid Interpreter 3-Screen Controller
 * File: app/modules/lipid-visual-interpreter/lipid-visual-interpreter-ui-controller.js
 */

(function (global) {
  'use strict';

  class LipidVisualInterpreterUIController {
    constructor(options = {}) {
      this.client = options.client || (global.LipidVisualInterpreterClient ? new global.LipidVisualInterpreterClient() : null);
      this.ui = options.ui || global.LipidVisualInterpreterUI;
      this.doc = options.document || (typeof document !== 'undefined' ? document : null);
      this.state = {
        activeTab: 'input',
        latestInterpretation: null,
        latestMlPrediction: null,
        latestReport: null
      };
    }

    init() {
      if (!this.doc) return;
      this._bindTabs();
      this._bindLivePreview();
      this._bindActions();
      this.updateLivePreview();
    }

    _el(id) {
      return this.doc ? this.doc.getElementById(id) : null;
    }

    switchTab(tabName) {
      this.state.activeTab = tabName;
      if (!this.doc) return;
      ['input', 'review', 'report'].forEach((t) => {
        const btn = this._el(`tab-btn-${t}`);
        const scr = this._el(`screen-${t}`);
        if (btn) btn.setAttribute('aria-selected', t === tabName ? 'true' : 'false');
        if (scr) scr.classList.toggle('active', t === tabName);
      });
    }

    _bindTabs() {
      ['input', 'review', 'report'].forEach((t) => {
        const btn = this._el(`tab-btn-${t}`);
        if (btn) btn.addEventListener('click', () => this.switchTab(t));
      });
    }

    collectInputPayload() {
      const val = (id) => {
        const el = this._el(id);
        return el ? el.value : '';
      };
      const num = (id) => {
        const v = val(id);
        return v === '' || v === null || v === undefined ? undefined : Number(v);
      };
      const chk = (id) => {
        const el = this._el(id);
        return Boolean(el && el.checked);
      };

      return {
        patient_id: val('lvi-patient-id') || 'PAT-LVI-DEMO-01',
        lipid_assessment_id: val('lvi-linked-lipid-id') || undefined,
        age: num('lvi-age'),
        gender: val('lvi-gender') || 'male',
        total_cholesterol: num('lvi-tc'),
        ldl_c: num('lvi-ldl'),
        hdl_c: num('lvi-hdl'),
        triglycerides: num('lvi-tg'),
        fasting_hours: num('lvi-fasting-hours'),
        systolic: num('lvi-sbp'),
        hba1c: num('lvi-hba1c'),
        cac_score: num('lvi-cac'),
        preferred_communication_level: val('lvi-comm-level') || 'simple_patient_ar',
        recent_acute_illness_or_infection: chk('chk-lvi-acute-illness'),
        smoking_or_shisha_active: chk('chk-lvi-smoking'),
        refined_carbs_and_sugars_high: chk('chk-lvi-sugars'),
        tried_lifestyle_3_months_before: chk('chk-lvi-tried-lifestyle'),
        prior_statin_intolerance_or_fear: chk('chk-lvi-statin-fear'),
        has_diabetes: chk('chk-lvi-diabetes'),
        established_ascvd: chk('chk-lvi-ascvd'),
        is_pregnant_or_breastfeeding: chk('chk-lvi-pregnant'),
        active_liver_disease_or_high_alt: chk('chk-lvi-liver-alt'),
        unexplained_muscle_pain_or_high_ck: chk('chk-lvi-muscle-ck'),
        takes_interacting_meds_cyclosporine_macrolides: chk('chk-lvi-interacting-meds'),
        acute_epigastric_pain_radiating_back: chk('chk-lvi-epigastric')
      };
    }

    updateLivePreview() {
      if (!this.ui || !this.doc) return;
      const payload = this.collectInputPayload();
      const preview = this.ui.computeLiveVisualPreview(payload);

      const banner = this._el('lvi-live-banner');
      if (banner) {
        banner.style.background = preview.overallZone.bg;
        banner.style.borderRightColor = preview.overallZone.hex;
        banner.innerHTML = `
          <div style="font-size:0.84rem;font-weight:900;color:${preview.overallZone.hex};">● المنطقة اللونية المتوقعة: ${preview.overallZone.label_ar} (${preview.overallZone.code})</div>
          <div style="font-size:0.95rem;font-weight:800;margin-top:4px;color:#0f172a;">المسار المقترح: ${preview.pathwayLabelAr}</div>
        `;
      }

      const cardsBox = this._el('lvi-live-cards');
      if (cardsBox) cardsBox.innerHTML = this.ui.renderTrafficLightCardsHtml(preview.cards);

      const svgBox = this._el('lvi-live-svg');
      if (svgBox) svgBox.innerHTML = this.ui.renderVisualComparisonSvg(preview.cards, preview.ldlTarget);
    }

    _bindLivePreview() {
      const form = this._el('lvi-input-form');
      if (form) {
        form.addEventListener('input', () => this.updateLivePreview());
        form.addEventListener('change', () => this.updateLivePreview());
      }
    }

    _bindActions() {
      const submitBtn = this._el('btn-lvi-submit');
      if (submitBtn) submitBtn.addEventListener('click', () => this.handleGenerateInterpretation());

      const approveBtn = this._el('btn-lvi-approve');
      if (approveBtn) approveBtn.addEventListener('click', () => this.handlePhysicianApproval());

      const verifyBtn = this._el('btn-lvi-verify-report');
      if (verifyBtn) verifyBtn.addEventListener('click', () => this.handleVerifyReport());

      const printBtn = this._el('btn-lvi-print-report');
      if (printBtn) printBtn.addEventListener('click', () => {
        if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
      });

      const revokeBtn = this._el('btn-lvi-revoke-erase');
      if (revokeBtn) revokeBtn.addEventListener('click', () => this.handleRevokeAndErase());
    }

    async handleGenerateInterpretation() {
      const statusBox = this._el('lvi-submit-status');
      const consentChk = this._el('chk-lvi-consent');
      if (consentChk && !consentChk.checked) {
        if (statusBox) statusBox.textContent = '⚠️ يرجى الموافقة على إقرار الخصوصية (قانون 151 لسنة 2020) قبل توليد التقرير.';
        return;
      }

      try {
        const payload = this.collectInputPayload();
        const [interpretation, mlPred] = await Promise.all([
          this.client.submitInterpretation(payload),
          this.client.predictMlDecision(payload)
        ]);
        this.state.latestInterpretation = interpretation;
        this.state.latestMlPrediction = mlPred;

        const interpIdInput = this._el('rev-interpretation-id');
        if (interpIdInput) interpIdInput.value = interpretation.interpretation_id;

        const decisionSel = this._el('rev-final-decision');
        if (decisionSel) decisionSel.value = interpretation.treatment_decision_matrix.recommended_pathway;

        const probsSvg = this._el('lvi-ml-probs-svg');
        if (probsSvg) probsSvg.innerHTML = this.ui.renderDecisionProbabilitiesSvg(mlPred.calibrated_probabilities);

        const xaiBox = this._el('lvi-xai-container');
        if (xaiBox) xaiBox.innerHTML = this.ui.renderXaiHtml(mlPred.xai_feature_attributions);

        const cfBox = this._el('lvi-counterfactuals-container');
        if (cfBox) cfBox.innerHTML = this.ui.renderCounterfactualsHtml(mlPred.visual_zone_counterfactuals);

        const revSummary = this._el('rev-case-summary');
        if (revSummary) {
          revSummary.innerHTML = `
            <div style="font-weight:800;margin-bottom:6px;">رقم التقرير البصري: ${interpretation.interpretation_id}</div>
            <div>المنطقة اللونية: <strong>${interpretation.overall_visual_summary.badge_ar}</strong> • هدف LDL: <strong>&lt; ${interpretation.ascvd_context.personalized_ldl_target_mg_dl} mg/dL</strong></div>
            <div style="margin-top:6px;color:#fcd34d;">توصية المحرك: ${this.ui.getPathwayLabelAr(interpretation.treatment_decision_matrix.recommended_pathway)}</div>
          `;
        }

        if (statusBox) statusBox.textContent = `✅ تم توليد التقرير البصري (${interpretation.interpretation_id}) وإرساله لمراجعة الطبيب.`;
        this.switchTab('review');
      } catch (err) {
        if (statusBox) statusBox.textContent = `❌ ${err.message}`;
      }
    }

    async handlePhysicianApproval() {
      const statusBox = this._el('rev-status-box');
      try {
        const interpretationId = (this._el('rev-interpretation-id') || {}).value;
        const reviewData = {
          interpretation_id: interpretationId,
          reviewer_name: (this._el('rev-doctor-name') || {}).value,
          specialist_role: (this._el('rev-specialist-role') || {}).value,
          license_number: (this._el('rev-license-number') || {}).value,
          final_treatment_decision: (this._el('rev-final-decision') || {}).value,
          patient_friendly_doctor_message_ar: (this._el('rev-doctor-message') || {}).value,
          prescribed_regimen_summary: (this._el('rev-regimen-summary') || {}).value,
          recheck_weeks: Number((this._el('rev-recheck-weeks') || {}).value || 12)
        };

        const updated = await this.client.submitPhysicianDecision(reviewData);
        this.state.latestInterpretation = updated;

        const report = await this.client.getCertifiedReport(updated.interpretation_id);
        this.state.latestReport = report;

        const reportContainer = this._el('lvi-certified-report-container');
        if (reportContainer) reportContainer.innerHTML = this.ui.renderCertifiedVisualReportHtml(report);

        if (statusBox) statusBox.textContent = `✅ تم اعتماد القرار الطبي وتوقيعه بـ HMAC-SHA256 وإصدار التقرير (${report.report_id}).`;
        this.switchTab('report');
      } catch (err) {
        if (statusBox) statusBox.textContent = `❌ ${err.message}`;
      }
    }

    async handleVerifyReport() {
      const verifyBox = this._el('lvi-verify-result');
      if (!this.state.latestReport) {
        if (verifyBox) verifyBox.textContent = '⚠️ لا يوجد تقرير معتمد للتحقق منه حالياً.';
        return;
      }
      const result = await this.client.verifyCertifiedReport(this.state.latestReport);
      if (verifyBox) {
        verifyBox.textContent = result.valid
          ? `✅ التقرير سليم وموثق رقمياً (${result.algorithm}) دون أي تلاعب.`
          : `🚨 فشل التحقق: ${result.message || result.reason}`;
      }
    }

    async handleRevokeAndErase() {
      const statusBox = this._el('lvi-privacy-status');
      try {
        const patientId = (this._el('lvi-patient-id') || {}).value || 'PAT-LVI-DEMO-01';
        const res = await this.client.revokeConsentAndErase(patientId, 'PATIENT_ARTICLE_13_UI_REVOCATION', true);
        this.state.latestInterpretation = null;
        this.state.latestReport = null;
        if (statusBox) {
          statusBox.textContent = `✅ تم سحب الموافقة ومحو ${res.erasure ? res.erasure.purged_interpretations : 0} سجل وفق المادة 13 من القانون 151 لسنة 2020.`;
        }
      } catch (err) {
        if (statusBox) statusBox.textContent = `❌ ${err.message}`;
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LipidVisualInterpreterUIController };
  } else {
    global.LipidVisualInterpreterUIController = LipidVisualInterpreterUIController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
