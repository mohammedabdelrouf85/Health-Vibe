/**
 * Health Vibe AI - Clinical Nutrition (MNT) & Physical Activity 3-Screen Controller
 * File: app/modules/nutrition-activity/nutrition-activity-ui-controller.js
 */

(function (global) {
  'use strict';

  class NutritionActivityUIController {
    constructor(options = {}) {
      this.client = options.client || (global.NutritionActivityClient ? new global.NutritionActivityClient() : null);
      this.ui = options.ui || global.NutritionActivityUI;
      this.currentPlan = null;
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
      document.querySelectorAll('.hv-mnt-tab-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
      });
      document.querySelectorAll('.hv-mnt-screen').forEach((sec) => {
        sec.classList.toggle('active', sec.id === `screen-${tabName}`);
      });
    }

    _bindTabs() {
      document.querySelectorAll('.hv-mnt-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
      });
    }

    collectFormPayload() {
      const patientId = (this._el('mnt-patient-id') && this._el('mnt-patient-id').value.trim()) || 'PAT-MNT-GUEST';
      const obesityId = (this._el('mnt-obesity-id') && this._el('mnt-obesity-id').value.trim()) || undefined;

      return {
        patient_id: patientId,
        obesity_assessment_id: obesityId,
        age: this._num('mnt-age'),
        gender: (this._el('mnt-gender') && this._el('mnt-gender').value) || 'male',
        weight_kg: this._num('mnt-weight'),
        height_cm: this._num('mnt-height'),
        indirect_calorimetry_rmr: this._num('mnt-rmr'),
        daily_calories_kcal: this._num('mnt-calories'),
        protein_g: this._num('mnt-protein'),
        carbs_g: this._num('mnt-carbs'),
        fat_g: this._num('mnt-fat'),
        fiber_g: this._num('mnt-fiber'),
        sodium_mg: this._num('mnt-sodium'),
        potassium_mg: this._num('mnt-potassium'),
        water_liters: this._num('mnt-water'),
        meal_timing_pattern: (this._el('mnt-meal-timing') && this._el('mnt-meal-timing').value) || 'regular_3_meals',
        activity_level: (this._el('mnt-activity-level') && this._el('mnt-activity-level').value) || 'sedentary',
        weekly_aerobic_minutes: this._num('mnt-aerobic-min'),
        weekly_resistance_days: this._num('mnt-resistance-days'),
        egfr: this._num('mnt-egfr'),
        has_hypertension: this._checked('chk-mnt-htn'),
        has_diabetes_or_prediabetes: this._checked('chk-mnt-diabetes'),
        has_ckd_or_renal_disease: this._checked('chk-mnt-ckd'),
        on_glp1_or_bariatric_history: this._checked('chk-mnt-glp1'),
        joint_or_mobility_limitations: this._checked('chk-mnt-joints'),
        cardiac_exertional_red_flags: this._checked('chk-mnt-parq-cardiac'),
        gi_bloating_or_reflux: this._checked('chk-mnt-gi'),
        vitamin_d_ng_ml: this._num('mnt-vit-d'),
        vitamin_b12_pg_ml: this._num('mnt-vit-b12'),
        ferritin_ng_ml: this._num('mnt-ferritin'),
        is_pregnant: this._checked('chk-mnt-pregnant'),
        pregnancy_trimester: (this._el('mnt-trimester') && this._el('mnt-trimester').value) || '2',
        unpasteurized_or_listeria_exposure: this._checked('chk-mnt-listeria'),
        pediatric_failure_to_thrive_concern: this._checked('chk-mnt-ftt')
      };
    }

    _bindLiveInputs() {
      const ids = [
        'mnt-age', 'mnt-gender', 'mnt-weight', 'mnt-height', 'mnt-rmr', 'mnt-calories',
        'mnt-sodium', 'mnt-activity-level', 'mnt-aerobic-min', 'mnt-resistance-days',
        'chk-mnt-htn', 'chk-mnt-diabetes', 'chk-mnt-ckd', 'chk-mnt-glp1',
        'chk-mnt-joints', 'chk-mnt-parq-cardiac', 'chk-mnt-pregnant', 'mnt-trimester'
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
      const preview = this.ui.computeLivePreview(this.collectFormPayload());

      if (this._el('live-mnt-bmr')) this._el('live-mnt-bmr').textContent = preview.bmr ? `${preview.bmr} / ${preview.tdee}` : '--';
      if (this._el('live-mnt-target-kcal')) this._el('live-mnt-target-kcal').textContent = preview.targetKcal ? `${preview.targetKcal} kcal` : '--';
      if (this._el('live-mnt-protein')) this._el('live-mnt-protein').textContent = preview.targetProteinG ? `البروتين المستهدف: ${preview.targetProteinG} جم/يوم` : '--';
      if (this._el('live-mnt-sodium-cap')) this._el('live-mnt-sodium-cap').textContent = `< ${preview.sodiumCap} mg`;
      if (this._el('live-mnt-sodium-status')) this._el('live-mnt-sodium-status').textContent = preview.sodiumExcess ? '⚠️ تجاوز الحد الآمن!' : '✅ ضمن الحد الآمن';
      if (this._el('live-mnt-who-activity')) this._el('live-mnt-who-activity').textContent = `${preview.aerobic} د / ${preview.resistance} أيام`;
      if (this._el('live-mnt-clearance')) {
        this._el('live-mnt-clearance').textContent = preview.clearanceStatus === 'MEDICAL_CLEARANCE_REQUIRED'
          ? '🚨 يتطلب تصريح قلبي PAR-Q+'
          : (preview.meetsWho ? '✅ يستوفي معيار WHO' : 'يحتاج رفع النشاط تدريجياً');
      }

      document.querySelectorAll('[data-protocol]').forEach((el) => {
        el.classList.toggle('active-protocol', el.dataset.protocol === preview.recommendedProtocol);
      });
    }

    _bindActions() {
      const submitBtn = this._el('btn-submit-mnt-plan');
      if (submitBtn) submitBtn.addEventListener('click', () => this.handleGeneratePlan());

      const toReviewBtn = this._el('btn-go-to-review');
      if (toReviewBtn) toReviewBtn.addEventListener('click', () => this.switchTab('review'));

      const certifyBtn = this._el('btn-certify-mnt-plan');
      if (certifyBtn) certifyBtn.addEventListener('click', () => this.handleCertifyPlan());

      const printBtn = this._el('btn-print-mnt-report');
      if (printBtn) printBtn.addEventListener('click', () => global.print && global.print());

      const verifyBtn = this._el('btn-verify-mnt-signature');
      if (verifyBtn) verifyBtn.addEventListener('click', () => this.handleVerifySignature());

      const revokeBtn = this._el('btn-revoke-mnt-consent');
      if (revokeBtn) revokeBtn.addEventListener('click', () => this.handleRevokeConsent());
    }

    async handleGeneratePlan() {
      const statusEl = this._el('mnt-submit-status');
      if (!this._checked('chk-mnt-consent-law151')) {
        if (statusEl) statusEl.textContent = '⚠️ يجب تأكيد الموافقة الصريحة وفق القانون 151 لسنة 2020 أولاً.';
        return;
      }

      const payload = this.collectFormPayload();
      if (statusEl) statusEl.textContent = '⏳ جارٍ توليد خطة التغذية العلاجية ونموذج التنبؤ المعاير...';

      try {
        const [plan, mlPred] = await Promise.all([
          this.client.submitAssessment(payload),
          this.client.predictMlPlan(payload)
        ]);
        this.currentPlan = plan;
        this.currentMlPrediction = mlPred;
        this._renderResults(plan, mlPred);
        this._populateReviewWorkspace(plan);
        if (statusEl) statusEl.textContent = `✅ تم حفظ مسودة الخطة بنجاح (${plan.plan_id}).`;
      } catch (err) {
        if (statusEl) statusEl.textContent = `❌ ${err.message}`;
      }
    }

    _renderResults(plan, mlPred) {
      const box = this._el('mnt-results-box');
      if (box) box.style.display = 'block';

      const em = plan.energy_and_macro_targets;
      const pa = plan.physical_activity_assessment;
      const pred = mlPred.calibrated_predictions;

      if (this._el('res-mnt-kcal')) this._el('res-mnt-kcal').textContent = `${em.target_calories_kcal} kcal`;
      if (this._el('res-mnt-protocol')) this._el('res-mnt-protocol').textContent = plan.recommended_diet_protocol;
      if (this._el('res-mnt-macros')) this._el('res-mnt-macros').textContent = `${em.macros.protein_g}g P / ${em.macros.carbs_g}g C / ${em.macros.fat_g}g F`;
      if (this._el('res-mnt-fiber')) this._el('res-mnt-fiber').textContent = `الألياف المستهدفة: ${em.macros.fiber_g} جم/يوم`;
      if (this._el('res-mnt-sodium')) this._el('res-mnt-sodium').textContent = `< ${em.electrolytes_and_hydration.sodium_limit_mg} mg | ${em.electrolytes_and_hydration.water_target_liters}L`;
      if (this._el('res-mnt-sbp-drop')) this._el('res-mnt-sbp-drop').textContent = `انخفاض متوقع في الضغط: -${pred.projected_sbp_reduction_mmhg} mmHg`;
      if (this._el('res-mnt-activity')) this._el('res-mnt-activity').textContent = `${pred.projected_12wk_weight_change_kg > 0 ? '+' : ''}${pred.projected_12wk_weight_change_kg} كجم / 12 أسبوع`;
      if (this._el('res-mnt-12wk')) this._el('res-mnt-12wk').textContent = `احتمال تحقيق الهدف: ${Math.round(pred.twelve_week_goal_attainment_probability * 100)}% (${pa.clearance_status})`;

      const banner = this._el('mnt-safety-banner');
      if (banner) {
        const alerts = plan.clinical_safety_alerts || [];
        if (alerts.length) {
          banner.classList.add('visible');
          banner.innerHTML = alerts.map((a) => `<div style="margin-bottom:6px;"><strong>🚨 ${a.title_ar || a.code}:</strong> ${a.message_ar}</div>`).join('');
        } else {
          banner.classList.remove('visible');
          banner.innerHTML = '';
        }
      }

      if (this._el('mnt-macros-svg')) this._el('mnt-macros-svg').innerHTML = this.ui.renderMacrosSvg(em.macros);
      if (this._el('res-mnt-xai-container')) this._el('res-mnt-xai-container').innerHTML = this.ui.renderXaiHtml(mlPred.xai_feature_attributions);
      if (this._el('res-mnt-counterfactuals')) this._el('res-mnt-counterfactuals').innerHTML = this.ui.renderCounterfactualsHtml(mlPred.modifiable_intervention_counterfactuals);
    }

    _populateReviewWorkspace(plan) {
      const em = plan.energy_and_macro_targets;
      if (this._el('rev-mnt-plan-id')) this._el('rev-mnt-plan-id').textContent = plan.plan_id;
      if (this._el('rev-mnt-protocol')) this._el('rev-mnt-protocol').textContent = plan.recommended_diet_protocol;
      if (this._el('rev-mnt-targets')) {
        this._el('rev-mnt-targets').textContent = `${em.target_calories_kcal} kcal | ${em.macros.protein_g}g P | <${em.electrolytes_and_hydration.sodium_limit_mg}mg Na`;
      }
      if (this._el('rev-mnt-clearance')) this._el('rev-mnt-clearance').textContent = plan.physical_activity_assessment.clearance_status;

      if (this._el('mnt-approved-protocol')) this._el('mnt-approved-protocol').value = plan.recommended_diet_protocol;
      if (this._el('mnt-approved-kcal')) this._el('mnt-approved-kcal').value = em.target_calories_kcal;
      if (this._el('mnt-approved-protein')) this._el('mnt-approved-protein').value = em.macros.protein_g;
      if (this._el('mnt-approved-sodium')) this._el('mnt-approved-sodium').value = em.electrolytes_and_hydration.optimal_dash_sodium_mg;
      if (this._el('mnt-exercise-rx')) this._el('mnt-exercise-rx').value = plan.physical_activity_assessment.recommended_exercise_prescription_ar;

      const list = this._el('rev-mnt-alerts-list');
      if (list) {
        const alerts = plan.clinical_safety_alerts || [];
        list.innerHTML = alerts.length
          ? alerts.map((a) => `<div style="background:#fef2f2;border:1px solid #fecaca;padding:8px 12px;border-radius:8px;margin-bottom:6px;font-size:12.5px;color:#991b1b;"><strong>${a.title_ar}:</strong> ${a.message_ar}</div>`).join('')
          : '<div style="background:#f0fdfa;border:1px solid #99f6e4;padding:8px 12px;border-radius:8px;font-size:12.5px;color:#115e59;">لا توجد إنذارات غذائية طارئة.</div>';
      }
    }

    async handleCertifyPlan() {
      const statusEl = this._el('mnt-review-status');
      if (!this.currentPlan) {
        if (statusEl) statusEl.textContent = '⚠️ يرجى توليد الخطة في الشاشة ١ أولاً.';
        return;
      }

      const reviewData = {
        plan_id: this.currentPlan.plan_id,
        reviewer_name: this._el('mnt-doc-name') ? this._el('mnt-doc-name').value.trim() : '',
        specialist_role: this._el('mnt-doc-role') ? this._el('mnt-doc-role').value : 'clinical_nutritionist',
        license_number: this._el('mnt-doc-license') ? this._el('mnt-doc-license').value.trim() : '',
        approved_diet_protocol: this._el('mnt-approved-protocol') ? this._el('mnt-approved-protocol').value : undefined,
        approved_calorie_target_kcal: this._num('mnt-approved-kcal'),
        approved_protein_g: this._num('mnt-approved-protein'),
        approved_sodium_cap_mg: this._num('mnt-approved-sodium'),
        exercise_prescription_ar: this._el('mnt-exercise-rx') ? this._el('mnt-exercise-rx').value.trim() : '',
        supplement_recommendations_ar: this._el('mnt-supplements-rx') ? this._el('mnt-supplements-rx').value.trim() : '',
        clinical_notes: this._el('mnt-doc-notes') ? this._el('mnt-doc-notes').value.trim() : '',
        followup_interval_weeks: this._num('mnt-followup-weeks') || 4
      };

      if (statusEl) statusEl.textContent = '⏳ جارٍ توثيق الاعتماد الطبي وإصدار التقرير الغذائي المعتمد...';
      try {
        const updated = await this.client.submitSpecialistReview(reviewData);
        this.currentPlan = updated;
        const report = await this.client.getCertifiedReport(updated.plan_id);
        this.currentCertifiedReport = report;
        this._renderCertifiedReport(report);
        if (statusEl) statusEl.textContent = `✅ تم اعتماد الخطة وإصدار التقرير (${report.report_id}).`;
        this.switchTab('report');
      } catch (err) {
        if (statusEl) statusEl.textContent = `❌ ${err.message}`;
      }
    }

    _renderCertifiedReport(report) {
      const rev = report.specialist_review;
      if (this._el('cert-mnt-report-id')) this._el('cert-mnt-report-id').textContent = report.report_id;
      if (this._el('cert-mnt-issued-at')) this._el('cert-mnt-issued-at').textContent = new Date(report.issued_at).toLocaleString('ar-EG');
      if (this._el('cert-mnt-patient-id')) this._el('cert-mnt-patient-id').textContent = report.patient_id;
      if (this._el('cert-mnt-protocol')) this._el('cert-mnt-protocol').textContent = rev.approved_diet_protocol;
      if (this._el('cert-mnt-kcal')) this._el('cert-mnt-kcal').textContent = `${rev.approved_calorie_target_kcal} kcal/يوم`;
      if (this._el('cert-mnt-protein')) this._el('cert-mnt-protein').textContent = `${rev.approved_protein_g} جم/يوم`;
      if (this._el('cert-mnt-sodium')) this._el('cert-mnt-sodium').textContent = `< ${rev.approved_sodium_cap_mg} مجم/يوم`;
      if (this._el('cert-mnt-exercise-rx')) this._el('cert-mnt-exercise-rx').textContent = `${rev.exercise_prescription_ar} (متابعة بعد ${rev.followup_interval_weeks} أسابيع)`;
      if (this._el('cert-mnt-supplements-rx')) this._el('cert-mnt-supplements-rx').textContent = rev.supplement_recommendations_ar ? `💊 المكملات: ${rev.supplement_recommendations_ar}` : '';
      if (this._el('cert-mnt-alerts')) {
        const alerts = report.clinical_safety_alerts || [];
        this._el('cert-mnt-alerts').textContent = alerts.length ? `ضوابط وإنذارات: ${alerts.map((a) => a.title_ar).join(' | ')}` : '';
      }
      if (this._el('cert-mnt-doc-name')) this._el('cert-mnt-doc-name').textContent = rev.reviewer_name;
      if (this._el('cert-mnt-doc-role')) this._el('cert-mnt-doc-role').textContent = rev.specialist_role;
      if (this._el('cert-mnt-doc-license')) this._el('cert-mnt-doc-license').textContent = rev.license_number;
      if (this._el('cert-mnt-digital-sig')) {
        this._el('cert-mnt-digital-sig').textContent = `HMAC-SHA256: ${report.digital_signature.hash} | Prescription SHA-256: ${report.digital_signature.mnt_prescription_integrity_hash}`;
      }
      if (this._el('cert-mnt-macros-svg')) {
        this._el('cert-mnt-macros-svg').innerHTML = this.ui.renderMacrosSvg(report.energy_and_macro_targets.macros);
      }
    }

    async handleVerifySignature() {
      const statusEl = this._el('mnt-verify-status');
      if (!this.currentCertifiedReport) {
        if (statusEl) statusEl.textContent = '⚠️ لا يوجد تقرير معتمد للتحقق منه بعد.';
        return;
      }
      const res = await this.client.verifyCertifiedReport(this.currentCertifiedReport);
      if (statusEl) {
        statusEl.textContent = res.valid
          ? `✅ التوقيع التشفيري وبصمة الروشتة الغذائية سليمان 100% (${res.algorithm}).`
          : `❌ فشل التحقق: ${res.reason}`;
      }
    }

    async handleRevokeConsent() {
      const statusEl = this._el('mnt-consent-status');
      const patientId = (this._el('mnt-patient-id') && this._el('mnt-patient-id').value.trim()) || 'PAT-MNT-GUEST';
      try {
        await this.client.revokeConsentAndErase(patientId, 'PATIENT_ARTICLE_13_UI_REVOCATION', true);
        if (this._el('chk-mnt-consent-law151')) this._el('chk-mnt-consent-law151').checked = false;
        this.currentPlan = null;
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
      if (document.getElementById('btn-submit-mnt-plan')) {
        const controller = new NutritionActivityUIController();
        controller.init();
        global.nutritionActivityController = controller;
      }
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NutritionActivityUIController };
  }
  if (global) {
    global.NutritionActivityUIController = NutritionActivityUIController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
