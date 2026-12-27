/**
 * Health Vibe AI - Thrombosis & Coagulation 3-Screen Controller
 * File: app/modules/thrombosis-coagulation/thrombosis-coagulation-ui-controller.js
 */

(function (global) {
  'use strict';

  class ThrombosisCoagulationUIController {
    constructor(options = {}) {
      this.client = options.client || (global.ThrombosisCoagulationClient ? new global.ThrombosisCoagulationClient() : null);
      this.ui = options.ui || global.ThrombosisCoagulationUI;
      this.doc = options.document || (typeof document !== 'undefined' ? document : null);
      this.state = {
        activeTab: 'input',
        latestAssessment: null,
        latestMlPrediction: null,
        latestReport: null
      };
    }

    init() {
      if (!this.doc) return;
      ['input', 'review', 'report'].forEach((t) => {
        const btn = this._el(`tab-btn-${t}`);
        if (btn) btn.addEventListener('click', () => this.switchTab(t));
      });
      const form = this._el('thb-input-form');
      if (form) {
        form.addEventListener('input', () => this.updateLivePreview());
        form.addEventListener('change', () => this.updateLivePreview());
      }
      const submitBtn = this._el('btn-thb-submit');
      if (submitBtn) submitBtn.addEventListener('click', () => this.handleAssess());
      const approveBtn = this._el('btn-thb-approve');
      if (approveBtn) approveBtn.addEventListener('click', () => this.handleApprove());
      const verifyBtn = this._el('btn-thb-verify-report');
      if (verifyBtn) verifyBtn.addEventListener('click', () => this.handleVerifyReport());
      const printBtn = this._el('btn-thb-print-report');
      if (printBtn) printBtn.addEventListener('click', () => {
        if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
      });
      const revokeBtn = this._el('btn-thb-revoke-erase');
      if (revokeBtn) revokeBtn.addEventListener('click', () => this.handleRevokeAndErase());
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

    collectPayload() {
      const val = (id) => (this._el(id) ? this._el(id).value : '');
      const num = (id) => {
        const v = val(id);
        return v === '' || v === null || v === undefined ? undefined : Number(v);
      };
      const chk = (id) => Boolean(this._el(id) && this._el(id).checked);

      return {
        patient_id: val('thb-patient-id') || 'PAT-THB-DEMO-01',
        age: num('thb-age'),
        bmi: num('thb-bmi'),
        heart_rate_bpm: num('thb-hr'),
        spo2_percent: num('thb-spo2'),
        systolic_bp: num('thb-sbp'),
        calf_circumference_diff_cm: num('thb-calf-diff'),
        d_dimer_ng_ml: num('thb-ddimer'),
        inr: num('thb-inr'),
        platelets_k_ul: num('thb-platelets'),
        hemoglobin_g_dl: num('thb-hb'),
        egfr: num('thb-egfr'),
        current_anticoagulant: val('thb-anticoag') || 'none',
        severe_chest_pain_or_sudden_dyspnea: chk('chk-thb-dyspnea'),
        syncope_or_near_collapse: chk('chk-thb-syncope'),
        hemoptysis: chk('chk-thb-hemoptysis'),
        active_major_bleeding: chk('chk-thb-bleeding'),
        active_cancer: chk('chk-thb-cancer'),
        paralysis_or_plaster_immobilization: chk('chk-thb-plaster'),
        bedridden_gt_3_days_or_major_surgery_12w: chk('chk-thb-bedridden'),
        localized_tenderness_deep_veins: chk('chk-thb-tenderness'),
        entire_leg_swollen: chk('chk-thb-leg-swollen'),
        pitting_edema_symptomatic_leg: chk('chk-thb-pitting'),
        collateral_superficial_veins: chk('chk-thb-collateral'),
        previous_dvt_or_pe: chk('chk-thb-prior-vte'),
        alternative_diagnosis_as_likely_as_dvt: chk('chk-thb-alt-dx'),
        clinical_signs_of_dvt: chk('chk-thb-dvt-signs'),
        pe_most_likely_diagnosis: chk('chk-thb-pe-likely'),
        surgery_or_immobilization_4w: chk('chk-thb-surg-4w'),
        major_surgery_gt_45_min: chk('chk-thb-major-surg'),
        family_history_vte: chk('chk-thb-fam-vte'),
        known_thrombophilia: chk('chk-thb-thrombophilia'),
        hip_pelvis_leg_fracture_or_arthroplasty_1m: chk('chk-thb-fracture'),
        is_pregnant_or_postpartum_6w: chk('chk-thb-pregnant'),
        recent_heparin_exposure_14d: chk('chk-thb-heparin-14d')
      };
    }

    updateLivePreview() {
      if (!this.ui || !this.doc) return;
      const preview = this.ui.computeLiveTriScorePreview(this.collectPayload());
      const kpi = this._el('thb-live-kpis');
      if (kpi) {
        kpi.innerHTML = `
          <div class="hv-thb-kpi-box"><div>Wells DVT</div><div class="hv-thb-kpi-val">${preview.wellsDvtScore}</div><small>${preview.wellsDvtClass}</small></div>
          <div class="hv-thb-kpi-box"><div>Wells PE</div><div class="hv-thb-kpi-val">${preview.wellsPeScore}</div><small>${preview.wellsPeClass}</small></div>
          <div class="hv-thb-kpi-box"><div>Caprini VTE</div><div class="hv-thb-kpi-val">${preview.capriniScore}</div><small>${preview.capriniTier}</small></div>
        `;
      }
      const banner = this._el('thb-live-urgency');
      if (banner) {
        banner.style.background = preview.urgencyMeta.bg;
        banner.style.borderRightColor = preview.urgencyMeta.color;
        banner.innerHTML = `<strong style="color:${preview.urgencyMeta.color};">● ${preview.urgencyMeta.label_ar}</strong><div style="font-size:0.82rem;color:#334155;margin-top:4px;">حد D-Dimer المعدّل بالعمر: &lt; ${preview.ageAdjustedDDimerCutoff} ng/mL FEU</div>`;
      }
      const svgBox = this._el('thb-live-svg');
      if (svgBox) svgBox.innerHTML = this.ui.renderTriScoreSvg(preview);
    }

    async handleAssess() {
      const status = this._el('thb-submit-status');
      const consent = this._el('chk-thb-consent');
      if (consent && !consent.checked) {
        if (status) status.textContent = '⚠️ يرجى الموافقة على إقرار قانون 151 لسنة 2020 أولاً.';
        return;
      }
      try {
        const payload = this.collectPayload();
        const [asm, ml] = await Promise.all([
          this.client.submitAssessment(payload),
          this.client.predictMlRisk(payload)
        ]);
        this.state.latestAssessment = asm;
        this.state.latestMlPrediction = ml;
        if (this._el('rev-thb-id')) this._el('rev-thb-id').value = asm.assessment_id;
        if (this._el('rev-thb-disposition')) this._el('rev-thb-disposition').value = asm.urgency_tier;
        if (this._el('thb-ml-probs-svg')) this._el('thb-ml-probs-svg').innerHTML = this.ui.renderProbabilitiesSvg(ml.calibrated_probabilities);
        if (this._el('thb-xai-container')) this._el('thb-xai-container').innerHTML = this.ui.renderXaiHtml(ml.xai_feature_attributions);
        if (status) status.textContent = `✅ تم تسجيل التقييم (${asm.assessment_id}) وتحويله للمراجعة العاجلة.`;
        this.switchTab('review');
      } catch (err) {
        if (status) status.textContent = `❌ ${err.message}`;
      }
    }

    async handleApprove() {
      const status = this._el('rev-thb-status');
      try {
        const updated = await this.client.submitSpecialistReview({
          assessment_id: (this._el('rev-thb-id') || {}).value,
          reviewer_name: (this._el('rev-thb-doctor-name') || {}).value,
          specialist_role: (this._el('rev-thb-role') || {}).value,
          license_number: (this._el('rev-thb-license') || {}).value,
          approved_clinical_disposition: (this._el('rev-thb-disposition') || {}).value,
          imaging_order: (this._el('rev-thb-imaging') || {}).value,
          anticoagulation_plan_ar: (this._el('rev-thb-plan') || {}).value
        });
        const report = await this.client.getCertifiedReport(updated.assessment_id);
        this.state.latestReport = report;
        if (this._el('thb-certified-report-container')) {
          this._el('thb-certified-report-container').innerHTML = this.ui.renderCertifiedReportHtml(report);
        }
        if (status) status.textContent = `✅ تم اعتماد القرار العاجل وتوقيعه بـ HMAC-SHA256 (${report.report_id}).`;
        this.switchTab('report');
      } catch (err) {
        if (status) status.textContent = `❌ ${err.message}`;
      }
    }

    async handleVerifyReport() {
      const box = this._el('thb-verify-result');
      if (!this.state.latestReport) return;
      const res = await this.client.verifyCertifiedReport(this.state.latestReport);
      if (box) {
        box.textContent = res.valid
          ? `✅ التقرير سليم وموثّق رقمياً (${res.algorithm}) دون أي تلاعب.`
          : `🚨 فشل التحقق: ${res.message || res.reason}`;
      }
    }

    async handleRevokeAndErase() {
      const box = this._el('thb-privacy-status');
      try {
        const patientId = (this._el('thb-patient-id') || {}).value || 'PAT-THB-DEMO-01';
        const res = await this.client.revokeConsentAndErase(patientId, 'PATIENT_ARTICLE_13_UI_REVOCATION', true);
        this.state.latestAssessment = null;
        this.state.latestReport = null;
        if (box) {
          box.textContent = `✅ تم سحب الموافقة ومحو ${res.erasure ? res.erasure.purged_assessments : 0} سجل وفق المادة 13 من القانون 151 لسنة 2020.`;
        }
      } catch (err) {
        if (box) box.textContent = `❌ ${err.message}`;
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ThrombosisCoagulationUIController };
  } else {
    global.ThrombosisCoagulationUIController = ThrombosisCoagulationUIController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
