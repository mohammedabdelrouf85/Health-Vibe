/**
 * Health Vibe AI - Anticoagulation INR & D-Dimer 3-Screen Controller
 * File: app/modules/anticoagulation-inr/anticoagulation-inr-ui-controller.js
 */

(function (global) {
  'use strict';

  class AnticoagulationInrUIController {
    constructor(options = {}) {
      this.client = options.client || (global.AnticoagulationInrClient ? new global.AnticoagulationInrClient() : null);
      this.ui = options.ui || global.AnticoagulationInrUI;
      this.doc = options.document || (typeof document !== 'undefined' ? document : null);
      this.state = {
        activeTab: 'input',
        latestLog: null,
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
      const form = this._el('inr-input-form');
      if (form) {
        form.addEventListener('input', () => this.updateLivePreview());
        form.addEventListener('change', () => this.updateLivePreview());
      }
      const submitBtn = this._el('btn-inr-submit');
      if (submitBtn) submitBtn.addEventListener('click', () => this.handleLogReading());
      const approveBtn = this._el('btn-inr-approve');
      if (approveBtn) approveBtn.addEventListener('click', () => this.handleApprove());
      const verifyBtn = this._el('btn-inr-verify-report');
      if (verifyBtn) verifyBtn.addEventListener('click', () => this.handleVerifyReport());
      const printBtn = this._el('btn-inr-print-report');
      if (printBtn) printBtn.addEventListener('click', () => {
        if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
      });
      const revokeBtn = this._el('btn-inr-revoke-erase');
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
        patient_id: val('inr-patient-id') || 'PAT-INR-DEMO-01',
        thrombosis_assessment_id: val('inr-linked-thb-id') || undefined,
        age: num('inr-age'),
        indication: val('inr-indication') || 'afib_stroke_prevention',
        anticoagulant_drug: val('inr-drug') || 'warfarin_marevan',
        target_inr_min: num('inr-target-min'),
        target_inr_max: num('inr-target-max'),
        warfarin_weekly_dose_mg: num('inr-weekly-dose'),
        inr: num('inr-value'),
        d_dimer_ng_ml: num('inr-ddimer'),
        pt_seconds: num('inr-pt'),
        platelets_k_ul: num('inr-platelets'),
        hemoglobin_g_dl: num('inr-hb'),
        egfr: num('inr-egfr'),
        days_since_last_test: num('inr-days-since'),
        active_major_bleeding: chk('chk-inr-major-bleed'),
        intracranial_bleed_red_flags: chk('chk-inr-intracranial'),
        minor_bleeding_bruising_gums: chk('chk-inr-minor-bleed'),
        new_unilateral_leg_swelling_pain: chk('chk-inr-leg-swell'),
        new_sudden_shortness_of_breath_or_chest_pain: chk('chk-inr-dyspnea'),
        missed_or_doubled_doses_last_week: chk('chk-inr-missed-dose'),
        sudden_vitamin_k_diet_change: chk('chk-inr-vitk-diet'),
        started_antibiotics_or_interacting_meds: chk('chk-inr-antibiotics'),
        nsaid_or_aspirin_self_medication: chk('chk-inr-nsaids'),
        is_pregnant_or_breastfeeding: chk('chk-inr-pregnant'),
        upcoming_surgery_or_dental_extraction_14d: chk('chk-inr-surgery-14d')
      };
    }

    updateLivePreview() {
      if (!this.ui || !this.doc) return;
      const p = this.ui.computeLiveInrPreview(this.collectPayload());
      const banner = this._el('inr-live-zone-banner');
      if (banner) {
        banner.style.background = p.zoneMeta.bg;
        banner.style.borderRightColor = p.zoneMeta.color;
        banner.innerHTML = `<strong style="color:${p.zoneMeta.color};">● ${p.zoneMeta.label_ar}</strong><div style="font-size:0.82rem;color:#334155;margin-top:4px;">النطاق الآمن: ${p.targetMin} - ${p.targetMax} • حد D-Dimer المعدّل بالعمر: &lt; ${p.ageAdjustedDDimerCutoff} ng/mL</div>`;
      }
      const svgBox = this._el('inr-live-svg');
      if (svgBox) svgBox.innerHTML = this.ui.renderInrSafeZoneSvg(p.inr, p.targetMin, p.targetMax);
    }

    async handleLogReading() {
      const status = this._el('inr-submit-status');
      const consent = this._el('chk-inr-consent');
      if (consent && !consent.checked) {
        if (status) status.textContent = '⚠️ يرجى الموافقة على إقرار قانون 151 لسنة 2020 أولاً.';
        return;
      }
      try {
        const payload = this.collectPayload();
        const [log, ml] = await Promise.all([
          this.client.submitReading(payload),
          this.client.predictMlStewardship(payload)
        ]);
        this.state.latestLog = log;
        this.state.latestMlPrediction = ml;
        if (this._el('rev-inr-log-id')) this._el('rev-inr-log-id').value = log.log_id;
        if (this._el('inr-ml-probs-svg')) this._el('inr-ml-probs-svg').innerHTML = this.ui.renderProbabilitiesSvg(ml.calibrated_probabilities);
        if (this._el('inr-xai-container')) this._el('inr-xai-container').innerHTML = this.ui.renderXaiHtml(ml.xai_feature_attributions);
        if (status) status.textContent = `✅ تم تسجيل قراءة السيولة (${log.log_id}) وإرسالها لمراجعة الطبيب.`;
        this.switchTab('review');
      } catch (err) {
        if (status) status.textContent = `❌ ${err.message}`;
      }
    }

    async handleApprove() {
      const status = this._el('rev-inr-status');
      try {
        const updated = await this.client.submitPhysicianAdjustment({
          log_id: (this._el('rev-inr-log-id') || {}).value,
          reviewer_name: (this._el('rev-inr-doctor-name') || {}).value,
          specialist_role: (this._el('rev-inr-role') || {}).value,
          license_number: (this._el('rev-inr-license') || {}).value,
          hold_doses_count: Number((this._el('rev-inr-hold-doses') || {}).value || 0),
          approved_weekly_warfarin_dose_mg: Number((this._el('rev-inr-new-weekly-dose') || {}).value || 30),
          dose_schedule_instructions_ar: (this._el('rev-inr-instructions') || {}).value,
          next_inr_test_in_days: Number((this._el('rev-inr-next-days') || {}).value || 7)
        });
        const report = await this.client.getCertifiedReport(updated.log_id);
        this.state.latestReport = report;
        if (this._el('inr-certified-report-container')) {
          this._el('inr-certified-report-container').innerHTML = this.ui.renderCertifiedReportHtml(report);
        }
        if (status) status.textContent = `✅ تم اعتماد وتوقيع جدول الجرعة بـ HMAC-SHA256 (${report.report_id}).`;
        this.switchTab('report');
      } catch (err) {
        if (status) status.textContent = `❌ ${err.message}`;
      }
    }

    async handleVerifyReport() {
      const box = this._el('inr-verify-result');
      if (!this.state.latestReport) return;
      const res = await this.client.verifyCertifiedReport(this.state.latestReport);
      if (box) {
        box.textContent = res.valid
          ? `✅ التقرير سليم وموثّق رقمياً (${res.algorithm}) دون أي تلاعب.`
          : `🚨 فشل التحقق: ${res.message || res.reason}`;
      }
    }

    async handleRevokeAndErase() {
      const box = this._el('inr-privacy-status');
      try {
        const patientId = (this._el('inr-patient-id') || {}).value || 'PAT-INR-DEMO-01';
        const res = await this.client.revokeConsentAndErase(patientId, 'PATIENT_ARTICLE_13_UI_REVOCATION', true);
        this.state.latestLog = null;
        this.state.latestReport = null;
        if (box) {
          box.textContent = `✅ تم سحب الموافقة ومحو ${res.erasure ? res.erasure.purged_logs : 0} سجل سيولة وفق المادة 13 من القانون 151 لسنة 2020.`;
        }
      } catch (err) {
        if (box) box.textContent = `❌ ${err.message}`;
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AnticoagulationInrUIController };
  } else {
    global.AnticoagulationInrUIController = AnticoagulationInrUIController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
