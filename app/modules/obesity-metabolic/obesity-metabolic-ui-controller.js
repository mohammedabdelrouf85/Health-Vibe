/**
 * Health Vibe AI - Obesity & Metabolic Health 3-Screen UI Controller
 * File: app/modules/obesity-metabolic/obesity-metabolic-ui-controller.js
 *
 * Orchestrates:
 * - Screen 1: Live BMI/WHtR/MetS/STOP-BANG preview, WHO & NICE ladders, Assessment + ML/XAI/What-If
 * - Screen 2: Obesity/Bariatric/Endocrinologist Review Workspace + RBAC + Egyptian Syndicate License
 * - Screen 3: Printable Certified Report + HMAC-SHA256 Cryptographic Verification
 */

(function (global) {
  'use strict';

  class ObesityMetabolicUIController {
    constructor(options = {}) {
      this.client = options.client || (global.ObesityMetabolicClient ? new global.ObesityMetabolicClient() : null);
      this.ui = options.ui || global.ObesityMetabolicUI;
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

    _el(id) {
      return document.getElementById(id);
    }

    _num(id) {
      const el = this._el(id);
      if (!el || el.value === '' || el.value === null) return undefined;
      const val = Number(el.value);
      return Number.isNaN(val) ? undefined : val;
    }

    _checked(id) {
      const el = this._el(id);
      return Boolean(el && el.checked);
    }

    switchTab(tabName) {
      document.querySelectorAll('.hv-obm-tab-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
      });
      document.querySelectorAll('.hv-obm-screen').forEach((sec) => {
        sec.classList.toggle('active', sec.id === `screen-${tabName}`);
      });
    }

    _bindTabs() {
      document.querySelectorAll('.hv-obm-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
      });
    }

    collectFormPayload() {
      const patientId = (this._el('obm-patient-id') && this._el('obm-patient-id').value.trim()) || 'PAT-OBM-GUEST';
      const gender = (this._el('obm-gender') && this._el('obm-gender').value) || 'male';
      const glp1Adherence = (this._el('obm-glp1-adherence') && this._el('obm-glp1-adherence').value) || 'none';

      return {
        patient_id: patientId,
        age: this._num('obm-age'),
        gender,
        weight_kg: this._num('obm-weight'),
        height_cm: this._num('obm-height'),
        waist_cm: this._num('obm-waist'),
        neck_cm: this._num('obm-neck'),
        hip_cm: this._num('obm-hip'),
        body_fat_pct: this._num('obm-body-fat'),
        muscle_mass_kg: this._num('obm-muscle-mass'),
        satiety_rating: this._num('obm-satiety'),
        systolic: this._num('obm-systolic'),
        diastolic: this._num('obm-diastolic'),
        fasting_glucose: this._num('obm-fbg'),
        hba1c: this._num('obm-hba1c'),
        triglycerides: this._num('obm-tg'),
        hdl_c: this._num('obm-hdl'),
        has_diabetes: this._checked('chk-obm-diabetes'),
        on_bp_treatment: this._checked('chk-obm-bp-tx'),
        on_lipid_treatment: this._checked('chk-obm-lipid-tx'),
        snoring_loudly: this._checked('chk-sb-snoring'),
        daytime_tiredness: this._checked('chk-sb-tired'),
        observed_apnea: this._checked('chk-sb-apnea'),
        high_blood_pressure: this._checked('chk-sb-bp'),
        morning_headache_or_choking: this._checked('chk-sb-morning-headache'),
        has_fatty_liver_masld: this._checked('chk-obm-masld'),
        has_pcos_or_hypothyroidism: this._checked('chk-obm-pcos'),
        has_osteoarthritis_or_gerd: this._checked('chk-obm-oa-gerd'),
        has_heart_failure_or_ckd: this._checked('chk-obm-hf-ckd'),
        on_glp1_or_anti_obesity_meds: this._checked('chk-obm-glp1'),
        glp1_adherence_level: glp1Adherence,
        prior_bariatric_surgery: this._checked('chk-obm-bariatric'),
        is_pregnant: this._checked('chk-obm-pregnant'),
        pre_pregnancy_bmi: this._num('obm-pre-preg-bmi'),
        unexplained_weight_loss_30d_pct: this._num('obm-loss-30d'),
        acute_weight_gain_72h_kg: this._num('obm-gain-72h'),
        daytime_hypoventilation_or_cyanosis: this._checked('chk-obm-ohs')
      };
    }

    _bindLiveInputs() {
      const ids = [
        'obm-age', 'obm-gender', 'obm-weight', 'obm-height', 'obm-waist', 'obm-neck',
        'obm-systolic', 'obm-diastolic', 'obm-fbg', 'obm-hba1c', 'obm-tg', 'obm-hdl',
        'chk-obm-diabetes', 'chk-obm-bp-tx', 'chk-obm-lipid-tx',
        'chk-sb-snoring', 'chk-sb-tired', 'chk-sb-apnea', 'chk-sb-bp'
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
      const payload = this.collectFormPayload();
      const preview = this.ui.computeLivePreview(payload);

      if (this._el('live-obm-bmi')) this._el('live-obm-bmi').textContent = preview.bmi !== null ? `${preview.bmi}` : '--';
      if (this._el('live-obm-bmi-label')) this._el('live-obm-bmi-label').textContent = preview.bmiLabelAr;
      if (this._el('live-obm-whtr')) this._el('live-obm-whtr').textContent = preview.whtr !== null ? `${preview.whtr}` : '--';
      if (this._el('live-obm-whtr-label')) this._el('live-obm-whtr-label').textContent = preview.whtrLabelAr;
      if (this._el('live-obm-mets')) this._el('live-obm-mets').textContent = `${preview.metsCount} / 5`;
      if (this._el('live-obm-mets-label')) {
        this._el('live-obm-mets-label').textContent = preview.hasMetabolicSyndrome ? 'متحققة (>=3/5)' : 'دون العتبة التشخيصية';
      }
      if (this._el('live-obm-stopbang')) this._el('live-obm-stopbang').textContent = `${preview.stopBangTotal} / 8`;
      if (this._el('live-obm-stopbang-label')) {
        this._el('live-obm-stopbang-label').textContent = preview.osaTier === 'HIGH_RISK'
          ? 'خطر مرتفع (دراسة نوم)'
          : (preview.osaTier === 'INTERMEDIATE_RISK' ? 'خطر متوسط' : 'خطر منخفض');
      }

      // Highlight WHO BMI Ladder
      const bmiClassMap = {
        UNDERWEIGHT: 'active-under',
        NORMAL: 'active-normal',
        OVERWEIGHT: 'active-over',
        OBESITY_CLASS_1: 'active-c1',
        OBESITY_CLASS_2: 'active-c2',
        OBESITY_CLASS_3: 'active-c3'
      };
      document.querySelectorAll('[data-bmi-cat]').forEach((step) => {
        step.className = 'hv-obm-ladder-step';
        if (step.dataset.bmiCat === preview.bmiCategory && bmiClassMap[preview.bmiCategory]) {
          step.classList.add(bmiClassMap[preview.bmiCategory]);
        }
      });

      // Highlight NICE WHtR Ladder
      const whtrClassMap = {
        UNDERWEIGHT_CAUTION: 'active-under',
        HEALTHY_CENTRAL_ADIPOSITY: 'active-normal',
        INCREASED_CENTRAL_ADIPOSITY: 'active-over',
        HIGH_CARDIOMETABOLIC_RISK: 'active-c3'
      };
      document.querySelectorAll('[data-whtr-tier]').forEach((step) => {
        step.className = 'hv-obm-ladder-step';
        if (step.dataset.whtrTier === preview.whtrTier && whtrClassMap[preview.whtrTier]) {
          step.classList.add(whtrClassMap[preview.whtrTier]);
        }
      });
    }

    _bindActions() {
      const submitBtn = this._el('btn-submit-obm-assessment');
      if (submitBtn) submitBtn.addEventListener('click', () => this.handleEvaluateAssessment());

      const toReviewBtn = this._el('btn-go-to-review');
      if (toReviewBtn) toReviewBtn.addEventListener('click', () => this.switchTab('review'));

      const certifyBtn = this._el('btn-certify-obm-assessment');
      if (certifyBtn) certifyBtn.addEventListener('click', () => this.handleSpecialistCertification());

      const printBtn = this._el('btn-print-obm-report');
      if (printBtn) printBtn.addEventListener('click', () => global.print && global.print());

      const verifyBtn = this._el('btn-verify-obm-signature');
      if (verifyBtn) verifyBtn.addEventListener('click', () => this.handleVerifySignature());

      const revokeBtn = this._el('btn-revoke-obm-consent');
      if (revokeBtn) revokeBtn.addEventListener('click', () => this.handleRevokeConsent());
    }

    async handleEvaluateAssessment() {
      const statusEl = this._el('obm-submit-status');
      if (!this._checked('chk-obm-consent-law151')) {
        if (statusEl) statusEl.textContent = '⚠️ يجب تأكيد الموافقة الصريحة وفق القانون 151 لسنة 2020 قبل تشغيل التقييم.';
        return;
      }

      const payload = this.collectFormPayload();
      if (statusEl) statusEl.textContent = '⏳ جارٍ تشغيل التقييم الأيضي ونموذج التنبؤ المعاير...';

      try {
        const [assessment, mlPrediction] = await Promise.all([
          this.client.submitAssessment(payload),
          this.client.predictMlRisk(payload)
        ]);

        this.currentAssessment = assessment;
        this.currentMlPrediction = mlPrediction;
        this._renderResults(assessment, mlPrediction);
        this._populateReviewWorkspace(assessment);
        if (statusEl) statusEl.textContent = `✅ تم حفظ التقييم بنجاح (${assessment.assessment_id}).`;
      } catch (err) {
        if (statusEl) statusEl.textContent = `❌ ${err.message}`;
      }
    }

    _renderResults(assessment, mlPrediction) {
      const box = this._el('obm-results-box');
      if (box) box.style.display = 'block';

      const anth = assessment.anthropometrics;
      const mets = assessment.metabolic_syndrome;
      const osa = assessment.sleep_apnea_osa;
      const probs = mlPrediction.calibrated_probabilities;

      if (this._el('res-obm-bmi')) this._el('res-obm-bmi').textContent = `${anth.bmi} kg/m²`;
      if (this._el('res-obm-bmi-cat')) this._el('res-obm-bmi-cat').textContent = anth.bmi_label_ar;
      if (this._el('res-obm-whtr')) this._el('res-obm-whtr').textContent = anth.waist_to_height_ratio !== null ? `${anth.waist_to_height_ratio}` : '--';
      if (this._el('res-obm-whtr-tier')) this._el('res-obm-whtr-tier').textContent = anth.whtr_label_ar;
      if (this._el('res-obm-mets-score')) this._el('res-obm-mets-score').textContent = `${mets.criteria_met_count} / 5`;
      if (this._el('res-obm-mets-prob')) this._el('res-obm-mets-prob').textContent = `احتمال معاير: ${Math.round(probs.metabolic_syndrome_probability * 100)}%`;
      if (this._el('res-obm-stopbang-score')) this._el('res-obm-stopbang-score').textContent = `${osa.total_score} / 8`;
      if (this._el('res-obm-osa-prob')) this._el('res-obm-osa-prob').textContent = `احتمال OSA: ${Math.round(probs.moderate_to_severe_osa_probability * 100)}%`;

      // Alerts Banner
      const banner = this._el('obm-safety-banner');
      if (banner) {
        const alerts = assessment.clinical_safety_alerts || [];
        if (alerts.length > 0) {
          banner.classList.add('visible');
          banner.innerHTML = alerts.map((a) => `<div style="margin-bottom:6px;"><strong>🚨 ${a.title_ar || a.code}:</strong> ${a.message_ar}</div>`).join('');
        } else {
          banner.classList.remove('visible');
          banner.innerHTML = '';
        }
      }

      if (this._el('obm-risk-svg')) {
        this._el('obm-risk-svg').innerHTML = this.ui.renderMetabolicRiskSvg(probs);
      }
      if (this._el('res-obm-mets-breakdown')) {
        this._el('res-obm-mets-breakdown').innerHTML = this.ui.renderMetsCriteriaHtml(mets.criteria_breakdown);
      }
      if (this._el('res-obm-xai-container')) {
        this._el('res-obm-xai-container').innerHTML = this.ui.renderXaiAttributionsHtml(mlPrediction.xai_feature_attributions);
      }
      if (this._el('res-obm-counterfactuals')) {
        this._el('res-obm-counterfactuals').innerHTML = this.ui.renderCounterfactualsHtml(mlPrediction.modifiable_risk_counterfactuals);
      }
      if (this._el('res-obm-bariatric-note')) {
        this._el('res-obm-bariatric-note').textContent = `📋 ${assessment.bariatric_and_pharmacotherapy_screening.note_ar}`;
      }
    }

    _populateReviewWorkspace(assessment) {
      if (this._el('rev-obm-case-id')) this._el('rev-obm-case-id').textContent = assessment.assessment_id;
      if (this._el('rev-obm-bmi-whtr')) {
        this._el('rev-obm-bmi-whtr').textContent = `BMI ${assessment.anthropometrics.bmi} | WHtR ${assessment.anthropometrics.waist_to_height_ratio ?? '--'}`;
      }
      if (this._el('rev-obm-mets-osa')) {
        this._el('rev-obm-mets-osa').textContent = `MetS ${assessment.metabolic_syndrome.criteria_met_count}/5 | STOP-BANG ${assessment.sleep_apnea_osa.total_score}/8`;
      }
      if (this._el('rev-obm-bariatric-status')) {
        this._el('rev-obm-bariatric-status').textContent = assessment.bariatric_and_pharmacotherapy_screening.status;
      }
      const list = this._el('rev-obm-alerts-list');
      if (list) {
        const alerts = assessment.clinical_safety_alerts || [];
        list.innerHTML = alerts.length
          ? alerts.map((a) => `<div style="background:#fef2f2;border:1px solid #fecaca;padding:8px 12px;border-radius:8px;margin-bottom:6px;font-size:12.5px;color:#991b1b;"><strong>${a.title_ar}:</strong> ${a.message_ar}</div>`).join('')
          : '<div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:8px 12px;border-radius:8px;font-size:12.5px;color:#065f46;">لا توجد إنذارات طوارئ سريرية حرجة في هذه الحالة.</div>';
      }
    }

    async handleSpecialistCertification() {
      const statusEl = this._el('obm-review-status');
      if (!this.currentAssessment) {
        if (statusEl) statusEl.textContent = '⚠️ يرجى إتمام التقييم في الشاشة ١ أولاً.';
        return;
      }

      const reviewData = {
        assessment_id: this.currentAssessment.assessment_id,
        reviewer_name: this._el('obm-doc-name') ? this._el('obm-doc-name').value.trim() : '',
        specialist_role: this._el('obm-doc-role') ? this._el('obm-doc-role').value : 'obesity_medicine_physician',
        license_number: this._el('obm-doc-license') ? this._el('obm-doc-license').value.trim() : '',
        pharmacotherapy_or_bariatric_decision: this._el('obm-doc-decision') ? this._el('obm-doc-decision').value : 'lifestyle_and_mnt_first',
        sleep_study_referral_ordered: this._checked('chk-obm-psg-referral'),
        clinical_notes: this._el('obm-doc-notes') ? this._el('obm-doc-notes').value.trim() : '',
        metabolic_care_plan: this._el('obm-doc-plan') ? this._el('obm-doc-plan').value.trim() : ''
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
      if (this._el('cert-obm-report-id')) this._el('cert-obm-report-id').textContent = report.report_id;
      if (this._el('cert-obm-issued-at')) this._el('cert-obm-issued-at').textContent = new Date(report.issued_at).toLocaleString('ar-EG');
      if (this._el('cert-obm-patient-id')) this._el('cert-obm-patient-id').textContent = report.patient_id;
      if (this._el('cert-obm-tier')) this._el('cert-obm-tier').textContent = report.overall_metabolic_risk.label_ar;
      if (this._el('cert-obm-bmi')) this._el('cert-obm-bmi').textContent = `${report.anthropometrics.bmi} (${report.anthropometrics.bmi_label_ar})`;
      if (this._el('cert-obm-whtr')) this._el('cert-obm-whtr').textContent = `${report.anthropometrics.waist_to_height_ratio ?? '--'}`;
      if (this._el('cert-obm-mets-osa')) {
        this._el('cert-obm-mets-osa').textContent = `MetS ${report.metabolic_syndrome.criteria_met_count}/5 • STOP-BANG ${report.sleep_apnea_osa.total_score}/8`;
      }
      if (this._el('cert-obm-plan')) {
        const rev = report.specialist_review;
        this._el('cert-obm-plan').textContent = `${rev.metabolic_care_plan || ''} — ${rev.clinical_notes || ''}`;
      }
      if (this._el('cert-obm-alerts')) {
        const alerts = report.clinical_safety_alerts || [];
        this._el('cert-obm-alerts').textContent = alerts.length
          ? `إنذارات مسجلة: ${alerts.map((a) => a.title_ar).join(' | ')}`
          : 'لا توجد إنذارات طوارئ حرجة.';
      }
      if (this._el('cert-obm-doc-name')) this._el('cert-obm-doc-name').textContent = report.specialist_review.reviewer_name;
      if (this._el('cert-obm-doc-role')) this._el('cert-obm-doc-role').textContent = report.specialist_review.specialist_role;
      if (this._el('cert-obm-doc-license')) this._el('cert-obm-doc-license').textContent = report.specialist_review.license_number;
      if (this._el('cert-obm-digital-sig')) {
        this._el('cert-obm-digital-sig').textContent = `HMAC-SHA256: ${report.digital_signature.hash} | Profile SHA-256: ${report.digital_signature.metabolic_profile_integrity_hash}`;
      }
      if (this._el('cert-obm-risk-svg') && this.currentMlPrediction) {
        this._el('cert-obm-risk-svg').innerHTML = this.ui.renderMetabolicRiskSvg(this.currentMlPrediction.calibrated_probabilities);
      }
    }

    async handleVerifySignature() {
      const statusEl = this._el('obm-verify-status');
      if (!this.currentCertifiedReport) {
        if (statusEl) statusEl.textContent = '⚠️ لا يوجد تقرير معتمد للتحقق منه بعد.';
        return;
      }
      const res = await this.client.verifyCertifiedReport(this.currentCertifiedReport);
      if (statusEl) {
        statusEl.textContent = res.valid
          ? `✅ التوقيع التشفيري وبصمة الملف الأيضي سليمان 100% (${res.algorithm}).`
          : `❌ فشل التحقق: ${res.reason}`;
      }
    }

    async handleRevokeConsent() {
      const statusEl = this._el('obm-consent-status');
      const patientId = (this._el('obm-patient-id') && this._el('obm-patient-id').value.trim()) || 'PAT-OBM-GUEST';
      try {
        await this.client.revokeConsentAndErase(patientId, 'PATIENT_ARTICLE_13_UI_REVOCATION', true);
        if (this._el('chk-obm-consent-law151')) this._el('chk-obm-consent-law151').checked = false;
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
      if (document.getElementById('btn-submit-obm-assessment')) {
        const controller = new ObesityMetabolicUIController();
        controller.init();
        global.obesityMetabolicController = controller;
      }
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ObesityMetabolicUIController };
  }
  if (global) {
    global.ObesityMetabolicUIController = ObesityMetabolicUIController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
