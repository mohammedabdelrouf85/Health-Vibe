/**
 * Health Vibe AI - Pulmonary Fibrosis Expansion 3-Screen Controller
 * File: app/modules/pulmonary-fibrosis/pulmonary-fibrosis-ui-controller.js
 */

(function (global) {
  'use strict';

  class PulmonaryFibrosisUIController {
    constructor(options = {}) {
      this.client = options.client || (global.PulmonaryFibrosisClient ? new global.PulmonaryFibrosisClient() : null);
      this.ui = options.ui || global.PulmonaryFibrosisUI;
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
      const form = this._el('pf-input-form');
      if (form) {
        form.addEventListener('input', () => this.updateLivePreview());
        form.addEventListener('change', () => this.updateLivePreview());
      }
      const submitBtn = this._el('btn-pf-submit');
      if (submitBtn) submitBtn.addEventListener('click', () => this.handleAssess());
      const approveBtn = this._el('btn-pf-approve');
      if (approveBtn) approveBtn.addEventListener('click', () => this.handleApprove());
      const verifyBtn = this._el('btn-pf-verify-report');
      if (verifyBtn) verifyBtn.addEventListener('click', () => this.handleVerifyReport());
      const printBtn = this._el('btn-pf-print-report');
      if (printBtn) printBtn.addEventListener('click', () => {
        if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
      });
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
        patient_id: val('pf-patient-id') || 'PAT-PF-DEMO-01',
        age: num('pf-age'),
        gender: val('pf-gender') || 'male',
        fvc_percent_predicted: num('pf-fvc-pct'),
        baseline_fvc_percent_predicted: num('pf-baseline-fvc-pct'),
        fvc_liters: num('pf-fvc-liters'),
        baseline_fvc_liters: num('pf-baseline-fvc-liters'),
        months_since_baseline_fvc: num('pf-months-baseline'),
        dlco_percent_predicted: num('pf-dlco-pct'),
        baseline_dlco_percent_predicted: num('pf-baseline-dlco-pct'),
        spo2_rest_percent: num('pf-spo2-rest'),
        spo2_exertional_nadir_percent: num('pf-spo2-exert'),
        six_mwt_distance_meters: num('pf-6mwd'),
        mmrc_dyspnea_grade: num('pf-mmrc'),
        hrct_pattern: val('pf-hrct-pattern') || 'not_performed',
        echo_rvsp_mmhg: num('pf-rvsp'),
        current_antifibrotic: val('pf-antifibrotic') || 'none',
        alt_u_l: num('pf-alt'),
        ast_u_l: num('pf-ast'),
        acute_worsening_dyspnea_lt_30d: chk('chk-pf-ae-dyspnea'),
        new_fever_or_hypoxemic_distress: chk('chk-pf-fever-hypoxia'),
        chronic_dry_cough: chk('chk-pf-dry-cough'),
        progressive_exertional_dyspnea: chk('chk-pf-prog-dyspnea'),
        velcro_bibasilar_crackles: chk('chk-pf-velcro'),
        digital_clubbing: chk('chk-pf-clubbing'),
        dlco_unable_to_perform_severe: chk('chk-pf-dlco-unable'),
        radiological_progression_hrct: chk('chk-pf-hrct-prog'),
        autoimmune_ctd_symptoms: chk('chk-pf-ctd'),
        occupational_or_antigen_exposure: chk('chk-pf-exposure'),
        smoking_history: chk('chk-pf-smoking'),
        severe_gi_diarrhea_or_rash: chk('chk-pf-gi-rash'),
        is_pregnant_or_breastfeeding: chk('chk-pf-pregnant')
      };
    }

    updateLivePreview() {
      if (!this.ui || !this.doc) return;
      const preview = this.ui.computeLivePulmonaryPreview(this.collectPayload());
      const kpi = this._el('pf-live-kpis');
      if (kpi) {
        kpi.innerHTML = `
          <div class="hv-pf-kpi-box"><div>مؤشر GAP</div><div class="hv-pf-kpi-val">${preview.gapPoints}</div><small>${preview.gapStage}</small></div>
          <div class="hv-pf-kpi-box"><div>تغير FVC</div><div class="hv-pf-kpi-val">${preview.absFvcDelta !== null ? `${preview.absFvcDelta}%` : '--'}</div><small>${preview.fvcSigDecline ? 'هبوط ملحوظ' : 'مستقر'}</small></div>
          <div class="hv-pf-kpi-box"><div>معيار PPF</div><div class="hv-pf-kpi-val" style="color:${preview.ppfLikely ? '#f87171' : '#34d399'};">${preview.ppfLikely ? 'متصاعد' : 'مستقر'}</div><small>ATS/ERS</small></div>
        `;
      }
      const banner = this._el('pf-live-urgency');
      if (banner) {
        banner.style.background = preview.urgencyMeta.bg;
        banner.style.borderRightColor = preview.urgencyMeta.color;
        banner.innerHTML = `<strong style="color:${preview.urgencyMeta.color};">● ${preview.urgencyMeta.label_ar}</strong>`;
      }
      const svgBox = this._el('pf-live-svg');
      if (svgBox) svgBox.innerHTML = this.ui.renderFvcComparisonSvg(preview);
    }

    async handleAssess() {
      const status = this._el('pf-submit-status');
      const consent = this._el('chk-pf-consent');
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
        if (this._el('rev-pf-id')) this._el('rev-pf-id').value = asm.assessment_id;
        if (this._el('pf-ml-probs-svg')) this._el('pf-ml-probs-svg').innerHTML = this.ui.renderProbabilitiesSvg(ml.calibrated_probabilities);
        if (this._el('pf-xai-container')) this._el('pf-xai-container').innerHTML = this.ui.renderXaiHtml(ml.xai_feature_attributions);
        if (status) status.textContent = `✅ تم تسجيل تقييم التليف الرئوي (${asm.assessment_id}) وإرساله لمراجعة استشاري الصدر.`;
        this.switchTab('review');
      } catch (err) {
        if (status) status.textContent = `❌ ${err.message}`;
      }
    }

    async handleApprove() {
      const status = this._el('rev-pf-status');
      try {
        const updated = await this.client.submitSpecialistReview({
          assessment_id: (this._el('rev-pf-id') || {}).value,
          reviewer_name: (this._el('rev-pf-doctor-name') || {}).value,
          specialist_role: (this._el('rev-pf-role') || {}).value,
          license_number: (this._el('rev-pf-license') || {}).value,
          approved_antifibrotic_plan: (this._el('rev-pf-plan') || {}).value,
          oxygen_prescription_ar: (this._el('rev-pf-oxygen') || {}).value,
          mdt_notes_ar: (this._el('rev-pf-mdt-notes') || {}).value,
          next_fvc_retest_months: Number((this._el('rev-pf-next-months') || {}).value || 3)
        });
        const report = await this.client.getCertifiedReport(updated.assessment_id);
        this.state.latestReport = report;
        if (this._el('pf-certified-report-container')) {
          this._el('pf-certified-report-container').innerHTML = this.ui.renderCertifiedReportHtml(report);
        }
        if (status) status.textContent = `✅ تم اعتماد خطة التليف الرئوي وتوقيع التقرير بـ HMAC-SHA256 (${report.report_id}).`;
        this.switchTab('report');
      } catch (err) {
        if (status) status.textContent = `❌ ${err.message}`;
      }
    }

    async handleVerifyReport() {
      const box = this._el('pf-verify-result');
      if (!this.state.latestReport) return;
      const res = await this.client.verifyCertifiedReport(this.state.latestReport);
      if (box) {
        box.textContent = res.valid
          ? `✅ التقرير سليم وموثّق رقمياً (${res.algorithm}) دون أي تلاعب.`
          : `🚨 فشل التحقق: ${res.message || res.reason}`;
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PulmonaryFibrosisUIController };
  } else {
    global.PulmonaryFibrosisUIController = PulmonaryFibrosisUIController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
