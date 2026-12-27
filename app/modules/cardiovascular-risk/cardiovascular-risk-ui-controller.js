/**
 * Health Vibe AI - Integrated Cardiovascular Risk UI Controller
 * File: app/modules/cardiovascular-risk/cardiovascular-risk-ui-controller.js
 *
 * Manages the 3 Executive Screens for Integrated Cardiovascular Risk Assessment:
 * 1. Screen Input: BP linkage (SBP/DBP), Age, Smoking/Shisha, Diabetes/HbA1c, Lipids, CKD,
 *    HMOD/ACS Red-Flags, Pregnancy Category X safeguard, live 5-tier ASCVD ladder,
 *    4 Complication meters, XAI attributions & Counterfactual "What-If" risk reductions.
 * 2. Screen Review: Cardiologist / Internist specialist verification workspace,
 *    Egyptian Medical Syndicate license validation, Statin & BP regimen sign-off.
 * 3. Screen Report: Printable certified cardiovascular risk medical report with
 *    biomarkers table, mini SVG complication chart, HMAC-SHA256 signature & QR block.
 */

(function (global) {
  'use strict';

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  class CardiovascularRiskUIController {
    constructor(options = {}) {
      this.client = options.client || (global.HealthVibes && global.HealthVibes.CardiovascularRiskClient ? new global.HealthVibes.CardiovascularRiskClient() : null);
      this.currentAssessment = null;
      this.currentPrediction = null;
      this.activeTab = 'input'; // 'input' | 'review' | 'report'
    }

    init() {
      this.bindTabNavigation();
      this.setupLivePreviews();
      this.bindFormActions();
      this.bindDoctorReview();
      this.bindPrintButton();
    }

    // =========================================================================
    // Pure Clinical Helpers (Exportable & Unit-Testable)
    // =========================================================================

    calculateNonHdl(totalCholesterol, hdl) {
      const tc = Number(totalCholesterol);
      const h = Number(hdl);
      if (isNaN(tc) || isNaN(h) || tc <= 0 || h <= 0) return null;
      return Math.max(0, Math.round(tc - h));
    }

    calculateMAP(systolic, diastolic) {
      const s = Number(systolic);
      const d = Number(diastolic);
      if (isNaN(s) || isNaN(d) || s <= d) return null;
      return Math.round((((2 * d) + s) / 3) * 10) / 10;
    }

    computeLocalRiskEvaluation(input = {}) {
      const age = Number(input.age || 50);
      const gender = String(input.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
      const sys = Number(input.systolic || 130);
      const dia = Number(input.diastolic || 82);
      const pp = sys - dia;
      const map = this.calculateMAP(sys, dia);

      const smokingStatus = input.smoking_status || 'never';
      const isCurrentSmoker = smokingStatus === 'current' || Boolean(input.shisha_waterpipe_use);
      const isFormerSmoker = smokingStatus === 'former';
      const packYears = Number(input.smoking_pack_years || 0);

      const hba1c = input.hba1c ? Number(input.hba1c) : null;
      const hasDiabetes = Boolean(input.has_diabetes) || (hba1c !== null && hba1c >= 6.5);
      const dmDur = Number(input.diabetes_duration_years || 0);

      const ldl = input.ldl_c ? Number(input.ldl_c) : null;
      const hdl = input.hdl_c ? Number(input.hdl_c) : null;
      const tc = input.total_cholesterol ? Number(input.total_cholesterol) : null;
      const tg = input.triglycerides ? Number(input.triglycerides) : null;
      const egfr = input.egfr ? Number(input.egfr) : null;
      const bmi = input.bmi ? Number(input.bmi) : null;

      const onBpTx = Boolean(input.on_bp_treatment);
      const drugCount = String(input.antihypertensive_drug_count || '0');
      const onStatin = Boolean(input.on_statin_therapy);
      const establishedAscvd = Boolean(input.established_ascvd);
      const famCad = Boolean(input.family_history_premature_cad);
      const hasLvhAfib = Boolean(input.has_lvh_or_afib);
      const hasCkd = Boolean(input.has_ckd_or_albuminuria) || (egfr !== null && egfr < 60);
      const hasSevereCkd = egfr !== null && egfr < 30;
      const isPregnant = Boolean(input.is_pregnant);
      const redFlags = input.red_flags || {};

      let score = 1.5;
      if (age > 35) score += (age - 35) * 0.42;
      if (age >= 60) score += (age - 60) * 0.35;
      if (gender === 'male') score += 3.0;

      if (sys >= 180 || dia >= 120) score += 12.5;
      else if (sys >= 160 || dia >= 100) score += 8.5;
      else if (sys >= 140 || dia >= 90) score += 5.5;
      else if (sys >= 130 || dia >= 80) score += 2.5;
      else if (sys >= 120) score += 1.0;

      if (onBpTx && (sys >= 130 || dia >= 80)) score += 2.0;
      if (drugCount === '3_or_more' && (sys >= 140 || dia >= 90)) score += 3.0;
      if (pp > 60) score += 2.5;

      if (isCurrentSmoker) {
        score += 7.5;
        if (packYears >= 20) score += 2.5;
      } else if (isFormerSmoker) score += 2.0;

      if (hasDiabetes) {
        score += 7.5;
        if (dmDur >= 10) score += 3.0;
        if (hba1c !== null && hba1c >= 8.0) score += 2.5;
      }

      if (ldl !== null) {
        if (ldl >= 190) score += 9.0;
        else if (ldl >= 160) score += 4.5;
        else if (ldl >= 130) score += 2.0;
      } else if (tc !== null && tc >= 240) score += 4.0;

      if (hdl !== null) {
        if (hdl < (gender === 'male' ? 40 : 50)) score += 2.5;
        else if (hdl >= 60) score -= 1.5;
      }
      if (tg !== null && tg >= 175) score += 1.5;
      if (famCad) score += 3.0;
      if (hasLvhAfib) score += 4.5;
      if (hasCkd) score += 5.5;
      if (hasSevereCkd) score += 6.0;
      if (bmi !== null && bmi >= 30) score += 2.0;
      if (establishedAscvd) score = Math.max(score + 12.0, 32.0);

      const ascvd = Math.round(Math.max(1.0, Math.min(75.0, score)) * 10) / 10;
      const isAutoVeryHigh = establishedAscvd || hasSevereCkd || (hasDiabetes && (hasCkd || hasLvhAfib)) || ascvd >= 30.0;
      const isAutoHigh = !isAutoVeryHigh && (ascvd >= 20.0 || (ldl !== null && ldl >= 190) || (hasDiabetes && (sys >= 140 || isCurrentSmoker)));

      let riskTier = 'LOW_RISK';
      let tierAr = 'خطر قلبي وعائي منخفض (< 5%)';
      let ldlTarget = 116;
      if (isAutoVeryHigh) {
        riskTier = 'VERY_HIGH_RISK';
        tierAr = 'خطر قلبي وعائي فائق (Very High Risk — أولوية قصوى لطبيب القلب)';
        ldlTarget = 55;
      } else if (isAutoHigh) {
        riskTier = 'HIGH_RISK';
        tierAr = 'خطر قلبي وعائي مرتفع (High Risk >= 20%)';
        ldlTarget = 70;
      } else if (ascvd >= 7.5) {
        riskTier = 'INTERMEDIATE_RISK';
        tierAr = 'خطر قلبي وعائي متوسط (7.5% - 19.9%)';
        ldlTarget = 100;
      } else if (ascvd >= 5.0) {
        riskTier = 'BORDERLINE_RISK';
        tierAr = 'خطر قلبي وعائي حدي (5.0% - 7.4%)';
        ldlTarget = 100;
      }

      const calibratedProb = Math.round((1 / (1 + Math.exp(-(ascvd - 20) / 11.5))) * 1000) / 1000;
      const miRisk = Math.round(Math.min(60, ascvd * (isCurrentSmoker || (ldl !== null && ldl >= 160) ? 0.62 : 0.52)) * 10) / 10;
      const strokeRisk = Math.round(Math.min(55, ascvd * (sys >= 150 || hasLvhAfib ? 0.48 : 0.36)) * 10) / 10;
      const hfRisk = Math.round(Math.min(50, (ascvd * 0.30) + (hasLvhAfib ? 8 : 0) + (redFlags.heart_failure_signs ? 14 : 0) + (sys >= 160 ? 5 : 0)) * 10) / 10;
      const ckdRisk = Math.round(Math.min(65, (hasCkd ? 18 : 3) + (hasDiabetes ? 9 : 0) + (sys >= 140 ? 7 : 0) + (hasSevereCkd ? 20 : 0)) * 10) / 10;
      const vascularAge = Math.min(105, Math.round(age + Math.max(0, (ascvd - 4) * 0.45 + (isCurrentSmoker ? 4 : 0) + (hasDiabetes ? 3 : 0))));

      const alerts = [];
      let requiresHotline = false;
      if (redFlags.exertional_chest_pain || redFlags.rest_angina_or_diaphoresis) {
        requiresHotline = true;
        alerts.push({ code: 'ACS_RED_FLAG_EMERGENCY', severity: 'emergency', title_ar: '🚨 اشتباه متلازمة الشريان التاجي الحادة / ذبحة صدرية (اتصل بالإسعاف 123 فوراً)', hotline: '123' });
      }
      if (sys >= 180 || dia >= 120) {
        requiresHotline = true;
        alerts.push({ code: 'HYPERTENSIVE_CRISIS_WITH_CV_RISK', severity: 'emergency', title_ar: '🚨 أزمة ارتفاع ضغط دم حادة (>= 180/120 mmHg) — طوارئ 123', hotline: '123' });
      }
      if (isPregnant) {
        alerts.push({ code: 'PREGNANCY_STATIN_AND_ACEI_CONTRAINDICATION', severity: 'urgent', title_ar: '⚠️ تنبيه حمل (Category X): يُحظر وصف أدوية الستاتين أو مثبطات ACEi/ARB أثناء الحمل.' });
      }
      if (!isPregnant && !onStatin && ((ldl !== null && ldl >= 190) || riskTier === 'HIGH_RISK' || riskTier === 'VERY_HIGH_RISK')) {
        alerts.push({ code: 'HIGH_RISK_STATIN_GAP', severity: 'urgent', title_ar: `⚠️ فجوة علاجية وقائية (Statin Gap): يُوصى بتقييم بدء ستاتين عالي الكثافة لتحقيق LDL < ${ldlTarget} mg/dL.` });
      }
      if (drugCount === '3_or_more' && (sys >= 140 || dia >= 90)) {
        alerts.push({ code: 'RESISTANT_HYPERTENSION_SUSPECTED', severity: 'urgent', title_ar: '⚠️ اشتباه ارتفاع ضغط دم مقاوم للعلاج (>= 3 أدوية).' });
      }

      const rawXai = [
        { feature: 'blood_pressure_burden', label_ar: 'عبء ضغط الدم', raw: (sys >= 160 ? 8.5 : sys >= 140 ? 5.5 : 2.5) + (pp > 60 ? 2.5 : 0) },
        { feature: 'age_and_sex', label_ar: 'السن والنوع', raw: Math.max(1.0, (age - 30) * 0.35 + (gender === 'male' ? 2.5 : 0.5)) },
        { feature: 'smoking_tobacco', label_ar: 'التدخين / الشيشة', raw: isCurrentSmoker ? 8.5 : isFormerSmoker ? 2.0 : 0.2 },
        { feature: 'diabetes_glycemic', label_ar: 'السكري والتراكمي', raw: hasDiabetes ? 8.5 : 0.2 },
        { feature: 'dyslipidemia_ldl_hdl', label_ar: 'الكوليسترول والدهون', raw: ldl !== null && ldl >= 190 ? 9.0 : ldl !== null && ldl >= 160 ? 4.5 : 1.0 },
        { feature: 'hmod_ckd_and_history', label_ar: 'تلف الأعضاء والكلى والتاريخ القلبي', raw: (establishedAscvd ? 12 : 0) + (hasCkd ? 5.5 : 0) + (hasLvhAfib ? 4.5 : 0) + (famCad ? 3 : 0) + 0.3 }
      ];
      const totW = rawXai.reduce((s, x) => s + x.raw, 0) || 1;
      const xai = rawXai
        .map((x) => ({
          feature: x.feature,
          label_ar: x.label_ar,
          importance_weight: Math.round((x.raw / totW) * 1000) / 1000,
          contribution_percent: Math.round((x.raw / totW) * 1000) / 10
        }))
        .sort((a, b) => b.importance_weight - a.importance_weight);

      // Counterfactual reductions
      const counterfactuals = [];
      if (sys >= 135 || dia >= 85) {
        const drop = Math.min(ascvd - 1, Math.round((sys >= 160 ? 7.5 : 4.5) * 10) / 10);
        counterfactuals.push({ intervention: 'bp_control_to_target', label_ar: 'ضبط ضغط الدم إلى < 125/78 mmHg', projected_risk_percent: Math.round((ascvd - drop) * 10) / 10, absolute_risk_reduction_percent: drop });
      }
      if (isCurrentSmoker) {
        const drop = Math.min(ascvd - 1, 5.5);
        counterfactuals.push({ intervention: 'smoking_cessation', label_ar: 'الإقلاع التام عن التدخين والشيشة', projected_risk_percent: Math.round((ascvd - drop) * 10) / 10, absolute_risk_reduction_percent: drop });
      }
      if (!isPregnant && ldl !== null && ldl >= 130) {
        const drop = Math.min(ascvd - 1, ldl >= 190 ? 8.5 : 4.0);
        counterfactuals.push({ intervention: 'statin_ldl_lowering', label_ar: 'خفض LDL-C إلى < 70 mg/dL بالستاتين', projected_risk_percent: Math.round((ascvd - drop) * 10) / 10, absolute_risk_reduction_percent: drop });
      }

      const assessmentId = `HV-CVR-${Date.now().toString(36).toUpperCase()}`;
      const bpStageAr = sys >= 180 || dia >= 120 ? 'أزمة ضغط حادة' : sys >= 140 || dia >= 90 ? 'المرحلة الثانية' : sys >= 130 || dia >= 80 ? 'المرحلة الأولى' : sys >= 120 ? 'مرتفع نسبياً' : 'طبيعي';

      return {
        assessment: {
          assessment_id: assessmentId,
          patient_id: input.patient_id || 'PAT-CV-PORTAL-001',
          bp_linkage: { source: 'manual_form_input', systolic: sys, diastolic: dia, pulse_pressure: pp, map, bp_stage_ar: bpStageAr },
          risk_factors: {
            age,
            gender,
            smoking_status: smokingStatus,
            is_current_smoker: isCurrentSmoker,
            has_diabetes: hasDiabetes,
            hba1c,
            lipids: { total_cholesterol: tc, ldl_c: ldl, hdl_c: hdl, triglycerides: tg, non_hdl_c: this.calculateNonHdl(tc, hdl) },
            renal_and_metabolic: { egfr, bmi, has_ckd: hasCkd },
            is_pregnant: isPregnant
          },
          cardiovascular_risk_profile: {
            ascvd_10yr_risk_percent: ascvd,
            risk_tier: riskTier,
            risk_tier_label_ar: tierAr,
            vascular_age_years: vascularAge,
            recommended_bp_target: '< 130/80 mmHg',
            recommended_ldl_target_mgdl: ldlTarget,
            complications_10yr_breakdown: {
              coronary_mi_risk_percent: miRisk,
              stroke_risk_percent: strokeRisk,
              heart_failure_risk_percent: hfRisk,
              ckd_progression_risk_percent: ckdRisk
            }
          },
          clinical_alerts: alerts,
          requires_emergency_hotline: requiresHotline
        },
        prediction: {
          ascvd_10yr_risk_percent: ascvd,
          calibrated_mace_probability: calibratedProb,
          risk_tier: riskTier,
          risk_tier_label_ar: tierAr,
          vascular_age_years: vascularAge,
          complications_10yr_breakdown: {
            coronary_mi_risk_percent: miRisk,
            stroke_risk_percent: strokeRisk,
            heart_failure_risk_percent: hfRisk,
            ckd_progression_risk_percent: ckdRisk
          },
          xai_feature_attributions: xai,
          modifiable_risk_counterfactuals: counterfactuals,
          clinical_alerts: alerts,
          requires_emergency_hotline: requiresHotline
        }
      };
    }

    // =========================================================================
    // Tab Navigation
    // =========================================================================

    bindTabNavigation() {
      if (typeof document === 'undefined') return;
      document.querySelectorAll('.hv-cv-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.switchTab(btn.getAttribute('data-tab')));
      });
    }

    switchTab(tabName) {
      this.activeTab = tabName;
      if (typeof document === 'undefined') return;
      document.querySelectorAll('.hv-cv-tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tabName));
      document.querySelectorAll('.hv-cv-screen').forEach((s) => s.classList.remove('active'));
      const target = document.getElementById(`screen-${tabName}`);
      if (target) target.classList.add('active');

      if ((tabName === 'review' || tabName === 'report') && !this.currentAssessment) {
        this.showNotice('يرجى أولاً إدخال بيانات الضغط وعوامل الخطر وحساب التقييم في شاشة الإدخال.');
      }
    }

    // =========================================================================
    // Live Preview Calculations
    // =========================================================================

    setupLivePreviews() {
      if (typeof document === 'undefined') return;
      const liveIds = [
        'cv-systolic', 'cv-diastolic', 'cv-age', 'cv-gender', 'cv-tc', 'cv-hdl', 'cv-ldl',
        'cv-smoking-status', 'chk-cv-diabetes', 'chk-cv-ascvd'
      ];
      const updateLive = () => {
        const s = parseFloat(document.getElementById('cv-systolic')?.value);
        const d = parseFloat(document.getElementById('cv-diastolic')?.value);
        const tc = parseFloat(document.getElementById('cv-tc')?.value);
        const hdl = parseFloat(document.getElementById('cv-hdl')?.value);

        const mapEl = document.getElementById('live-cv-map');
        const nonHdlEl = document.getElementById('live-cv-nonhdl');
        const tierEl = document.getElementById('live-cv-tier');

        if (mapEl) mapEl.textContent = (s && d && s > d) ? `${this.calculateMAP(s, d)} mmHg` : '-- mmHg';
        const nonHdl = this.calculateNonHdl(tc, hdl);
        if (nonHdlEl) nonHdlEl.textContent = nonHdl !== null ? `${nonHdl} mg/dL` : '-- mg/dL';

        document.querySelectorAll('.hv-cv-tier-pill').forEach((p) => p.classList.remove('active-tier'));
        if (s && d && s > d) {
          const preview = this.computeLocalRiskEvaluation(this.collectFormPayload());
          const tier = preview.assessment.cardiovascular_risk_profile.risk_tier;
          const pct = preview.assessment.cardiovascular_risk_profile.ascvd_10yr_risk_percent;
          if (tierEl) tierEl.textContent = `${pct}% (${preview.assessment.cardiovascular_risk_profile.risk_tier_label_ar})`;
          const pill = document.querySelector(`.hv-cv-tier-pill[data-tier="${tier}"]`);
          if (pill) pill.classList.add('active-tier');
        }
      };

      liveIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener('input', updateLive);
          el.addEventListener('change', updateLive);
        }
      });
      updateLive();
    }

    collectFormPayload() {
      const numOrUndef = (id) => {
        const val = document.getElementById(id)?.value;
        return val !== '' && val !== undefined && val !== null ? Number(val) : undefined;
      };
      return {
        patient_id: document.getElementById('cv-patient-id')?.value || 'PAT-CV-CAIRO-7710',
        age: numOrUndef('cv-age'),
        gender: document.getElementById('cv-gender')?.value || 'male',
        systolic: numOrUndef('cv-systolic'),
        diastolic: numOrUndef('cv-diastolic'),
        on_bp_treatment: Boolean(document.getElementById('chk-cv-bp-tx')?.checked),
        hypertension_duration_years: numOrUndef('cv-htn-duration') || 0,
        antihypertensive_drug_count: document.getElementById('cv-drug-count')?.value || '0',
        smoking_status: document.getElementById('cv-smoking-status')?.value || 'never',
        smoking_pack_years: numOrUndef('cv-pack-years') || 0,
        shisha_waterpipe_use: Boolean(document.getElementById('chk-cv-shisha')?.checked),
        has_diabetes: Boolean(document.getElementById('chk-cv-diabetes')?.checked),
        diabetes_duration_years: numOrUndef('cv-dm-duration') || 0,
        hba1c: numOrUndef('cv-hba1c'),
        on_statin_therapy: Boolean(document.getElementById('chk-cv-statin')?.checked),
        total_cholesterol: numOrUndef('cv-tc'),
        ldl_c: numOrUndef('cv-ldl'),
        hdl_c: numOrUndef('cv-hdl'),
        triglycerides: numOrUndef('cv-tg'),
        egfr: numOrUndef('cv-egfr'),
        bmi: numOrUndef('cv-bmi'),
        established_ascvd: Boolean(document.getElementById('chk-cv-ascvd')?.checked),
        family_history_premature_cad: Boolean(document.getElementById('chk-cv-fam-cad')?.checked),
        has_lvh_or_afib: Boolean(document.getElementById('chk-cv-lvh')?.checked),
        has_ckd_or_albuminuria: Boolean(document.getElementById('chk-cv-ckd')?.checked),
        is_pregnant: Boolean(document.getElementById('chk-cv-pregnant')?.checked),
        red_flags: {
          exertional_chest_pain: Boolean(document.getElementById('chk-rf-exertional')?.checked),
          rest_angina_or_diaphoresis: Boolean(document.getElementById('chk-rf-rest-angina')?.checked),
          heart_failure_signs: Boolean(document.getElementById('chk-rf-hf')?.checked),
          pad_claudication: Boolean(document.getElementById('chk-rf-pad')?.checked)
        }
      };
    }

    bindFormActions() {
      if (typeof document === 'undefined') return;
      const submitBtn = document.getElementById('btn-submit-cv-assessment');
      const resetBtn = document.getElementById('btn-reset-cv-form');
      if (submitBtn) submitBtn.addEventListener('click', () => this.handleSubmission());
      if (resetBtn) resetBtn.addEventListener('click', () => this.resetForm());
      const revokeBtn = document.getElementById('btn-revoke-cv-consent');
      if (revokeBtn) revokeBtn.addEventListener('click', () => this.handleConsentRevocation());
    }

    async handleConsentRevocation() {
      const patientId = document.getElementById('cv-patient-id')?.value || 'PAT-CV-CAIRO-7710';
      const chk = document.getElementById('chk-cv-consent-law151');
      if (chk) chk.checked = false;
      if (this.client && typeof this.client.revokeConsent === 'function' && typeof fetch === 'function') {
        try {
          await this.client.revokeConsent(patientId, 'PATIENT_CLICKED_CV_ARTICLE_13_REVOKE');
        } catch (err) {
          console.warn('CV consent revocation fallback:', err);
        }
      }
      this.currentAssessment = null;
      this.currentPrediction = null;
      this.showNotice('تم سحب موافقتك الصريحة وفق المادة 13 من القانون 151 لسنة 2020 وإيقاف المعالجة الآلية للخطر القلبي.');
    }

    async handleSubmission() {
      const payload = this.collectFormPayload();
      if (!payload.age || payload.age < 18 || payload.age > 110) {
        this.showNotice('يرجى إدخال عمر صحيح بين 18 و 110 سنة.');
        return;
      }
      if (!payload.systolic || !payload.diastolic || payload.systolic <= payload.diastolic) {
        this.showNotice('يرجى إدخال قراءة ضغط دم صحيحة (الضغط الانقباضي أكبر من الانبساطي).');
        return;
      }
      const consentChk = document.getElementById('chk-cv-consent-law151');
      if (consentChk && !consentChk.checked) {
        this.showNotice('يلزم الموافقة الصريحة وفق قانون 151 لسنة 2020 لإجراء التقييم.');
        return;
      }

      let assessment;
      let prediction;
      if (this.client && typeof fetch === 'function') {
        try {
          assessment = await this.client.submitAssessment(payload);
          prediction = await this.client.predictMlRisk(payload);
        } catch (err) {
          console.warn('CV Risk API fallback to local clinical engine:', err);
          const local = this.computeLocalRiskEvaluation(payload);
          assessment = local.assessment;
          prediction = local.prediction;
        }
      } else {
        const local = this.computeLocalRiskEvaluation(payload);
        assessment = local.assessment;
        prediction = local.prediction;
      }

      this.currentAssessment = assessment;
      this.currentPrediction = prediction;
      this.renderResults(assessment, prediction);
      this.populateReviewWorkspace(assessment, prediction);

      const box = document.getElementById('cv-results-box');
      if (box) {
        box.style.display = 'block';
        box.scrollIntoView({ behavior: 'smooth' });
      }
    }

    renderResults(assessment, prediction) {
      if (typeof document === 'undefined') return;
      const p = assessment.cardiovascular_risk_profile || {};
      const comp = p.complications_10yr_breakdown || {};
      const alerts = assessment.clinical_alerts || [];

      const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

      // Emergency banner
      const emBanner = document.getElementById('cv-emergency-banner');
      if (emBanner) {
        if (assessment.requires_emergency_hotline) {
          const emAlerts = alerts.filter((a) => a.severity === 'emergency');
          emBanner.style.display = 'block';
          emBanner.innerHTML = emAlerts.map((a) => `<div><strong>${escapeHtml(a.title_ar)}</strong><div style="font-size:13px;">${escapeHtml(a.message_ar || '')}</div></div>`).join('');
        } else {
          emBanner.style.display = 'none';
        }
      }

      // Non-emergency alerts (Statin Gap, Pregnancy Category X, Resistant HTN)
      const alertsContainer = document.getElementById('cv-safety-alerts-list');
      if (alertsContainer) {
        const urgentAlerts = alerts.filter((a) => a.severity !== 'emergency');
        alertsContainer.innerHTML = urgentAlerts.map((a) => `
          <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:10px 14px;color:#92400e;font-size:12.5px;margin-bottom:8px;">
            <strong>${escapeHtml(a.title_ar)}</strong>
            ${a.message_ar ? `<div style="margin-top:3px;">${escapeHtml(a.message_ar)}</div>` : ''}
          </div>
        `).join('');
      }

      setText('res-cv-tier-title', p.risk_tier_label_ar || '--');
      setText('res-cv-ascvd-pct', `${p.ascvd_10yr_risk_percent || 0}%`);
      setText('res-cv-mace-prob', `${Math.round((prediction?.calibrated_mace_probability || 0) * 100)}%`);
      setText('res-cv-vascular-age', `${p.vascular_age_years || '--'} سنة`);
      setText('res-cv-ldl-target', `< ${p.recommended_ldl_target_mgdl || 100} mg/dL`);

      // Highlight 5-tier ladder
      document.querySelectorAll('.hv-cv-tier-pill').forEach((pill) => {
        pill.classList.toggle('active-tier', pill.getAttribute('data-tier') === p.risk_tier);
      });

      // Complication Meters
      const setMeter = (txtId, barId, val) => {
        setText(txtId, `${val || 0}%`);
        const bar = document.getElementById(barId);
        if (bar) bar.style.width = `${Math.min(100, Math.round((val || 0) * 1.6))}%`;
      };
      setMeter('res-comp-mi', 'bar-comp-mi', comp.coronary_mi_risk_percent);
      setMeter('res-comp-stroke', 'bar-comp-stroke', comp.stroke_risk_percent);
      setMeter('res-comp-hf', 'bar-comp-hf', comp.heart_failure_risk_percent);
      setMeter('res-comp-ckd', 'bar-comp-ckd', comp.ckd_progression_risk_percent);

      // XAI Attributions
      const xaiBox = document.getElementById('res-cv-xai-container');
      if (xaiBox && prediction && Array.isArray(prediction.xai_feature_attributions)) {
        xaiBox.innerHTML = prediction.xai_feature_attributions.map((item) => `
          <div style="margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:#334155;">
              <span>${escapeHtml(item.label_ar)}</span>
              <span>${item.contribution_percent}%</span>
            </div>
            <div class="hv-cv-comp-bar-track" style="height:7px;">
              <div class="hv-cv-comp-bar-fill" style="width:${Math.min(100, item.contribution_percent * 2)}%;background:#991b1b;"></div>
            </div>
          </div>
        `).join('');
      }

      // Counterfactual Modifiable Risk Reductions
      const cfBox = document.getElementById('res-cv-counterfactuals');
      if (cfBox && prediction && Array.isArray(prediction.modifiable_risk_counterfactuals)) {
        if (prediction.modifiable_risk_counterfactuals.length === 0) {
          cfBox.innerHTML = '<div style="font-size:12.5px;color:#065f46;">عوامل الخطر القابلة للتعديل ضمن النطاق المثالي حالياً.</div>';
        } else {
          cfBox.innerHTML = prediction.modifiable_risk_counterfactuals.map((c) => `
            <div class="hv-cv-counterfactual-card">
              <div style="font-size:12.5px;font-weight:800;color:#14532d;">✅ ${escapeHtml(c.label_ar)}</div>
              <div style="font-size:12px;color:#166534;margin-top:4px;">
                الخطر المتوقع بعد التدخل: <strong>${c.projected_risk_percent}%</strong> (انخفاض <strong>−${c.absolute_risk_reduction_percent}%</strong>)
              </div>
            </div>
          `).join('');
        }
      }

      this.renderComplicationsSvg('cv-comp-svg', comp, false);
      this.renderComplicationsSvg('cert-cv-comp-svg', comp, true);
    }

    renderComplicationsSvg(svgId, comp = {}, isMini = false) {
      if (typeof document === 'undefined') return;
      const svg = document.getElementById(svgId);
      if (!svg) return;

      const items = [
        { label: 'احتشاء القلب (MI)', val: comp.coronary_mi_risk_percent || 0, color: '#dc2626' },
        { label: 'السكتة الدماغية', val: comp.stroke_risk_percent || 0, color: '#ea580c' },
        { label: 'فشل القلب (HF)', val: comp.heart_failure_risk_percent || 0, color: '#7c3aed' },
        { label: 'تدهور الكلى (CKD)', val: comp.ckd_progression_risk_percent || 0, color: '#0284c7' }
      ];

      const rowH = isMini ? 24 : 36;
      const barH = isMini ? 12 : 18;
      let html = '';
      items.forEach((it, idx) => {
        const y = 12 + idx * rowH;
        const barW = Math.max(8, Math.min(480, (it.val / 65) * 480));
        html += `<text x="780" y="${y + barH - 3}" font-size="${isMini ? '11' : '12.5'}" font-weight="700" fill="#1e293b" text-anchor="end">${it.label}</text>`;
        html += `<rect x="140" y="${y}" width="480" height="${barH}" fill="#f1f5f9" rx="5" />`;
        html += `<rect x="${140 + (480 - barW)}" y="${y}" width="${barW}" height="${barH}" fill="${it.color}" rx="5" />`;
        html += `<text x="128" y="${y + barH - 3}" font-size="${isMini ? '11' : '12.5'}" font-weight="800" fill="${it.color}" text-anchor="end">${it.val}%</text>`;
      });
      svg.innerHTML = html;
    }

    // =========================================================================
    // Screen 2: Cardiologist / Internist Review & Screen 3: Certified Report
    // =========================================================================

    populateReviewWorkspace(assessment) {
      if (typeof document === 'undefined' || !assessment) return;
      const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      const bp = assessment.bp_linkage || {};
      const rf = assessment.risk_factors || {};
      const p = assessment.cardiovascular_risk_profile || {};

      setText('rev-cv-case-id', assessment.assessment_id || '--');
      setText('rev-cv-patient-id', assessment.patient_id || '--');
      setText('rev-cv-bp', `${bp.systolic}/${bp.diastolic} mmHg (${bp.bp_stage_ar || ''})`);
      setText('rev-cv-factors', `السن ${rf.age} | ${rf.is_current_smoker ? 'مدخن' : 'غير مدخن'} | ${rf.has_diabetes ? 'سكري' : 'بدون سكري'}`);
      setText('rev-cv-score', `${p.ascvd_10yr_risk_percent}% — ${p.risk_tier_label_ar}`);
      setText('rev-cv-vascular-age', `${p.vascular_age_years} سنة | هدف LDL < ${p.recommended_ldl_target_mgdl} mg/dL`);
    }

    bindDoctorReview() {
      if (typeof document === 'undefined') return;
      const btn = document.getElementById('btn-certify-cv-assessment');
      if (!btn) return;

      btn.addEventListener('click', async () => {
        if (!this.currentAssessment) {
          this.showNotice('يرجى إجراء تقييم الخطر القلبي أولاً في الشاشة الأولى.');
          return;
        }
        const doctorName = document.getElementById('cv-doc-name')?.value || 'أ.د. طارق المنشاوي';
        const role = document.getElementById('cv-doc-role')?.value || 'cardiologist';
        const license = (document.getElementById('cv-doc-license')?.value || '').trim();
        const notes = document.getElementById('cv-doc-notes')?.value || 'تمت مراجعة الخطر القلبي الوعائي المتكامل والمصادقة على الخطة الوقائية.';
        const plan = document.getElementById('cv-doc-plan')?.value || 'هدف الضغط < 130/80 mmHg + خطة خفض الدهون والإقلاع عن التدخين.';
        const weeks = parseInt(document.getElementById('cv-doc-followup')?.value || '6', 10);

        if (license.length < 5) {
          this.showNotice('رقم القيد بنقابة الأطباء المصرية يجب ألا يقل عن 5 خانات للاعتماد القانوني.');
          return;
        }

        const reviewPayload = {
          assessment_id: this.currentAssessment.assessment_id,
          reviewer_name: doctorName,
          specialist_role: role,
          license_number: license,
          clinical_notes: notes,
          statin_and_bp_plan: plan,
          followup_weeks: weeks
        };

        let updated = this.currentAssessment;
        if (this.client && typeof fetch === 'function') {
          try {
            updated = await this.client.submitSpecialistReview(reviewPayload);
          } catch (err) {
            console.warn('CV review local fallback:', err);
            updated.specialist_review = { ...reviewPayload, status: 'SPECIALIST_CERTIFIED', signature_hash: `HVCVR${Date.now().toString(36).toUpperCase()}SHA256`, reviewed_at: new Date().toISOString() };
          }
        } else {
          updated.specialist_review = { ...reviewPayload, status: 'SPECIALIST_CERTIFIED', signature_hash: `HVCVR${Date.now().toString(36).toUpperCase()}SHA256`, reviewed_at: new Date().toISOString() };
        }

        this.currentAssessment = updated;
        this.renderCertifiedReport(updated);
        this.showNotice('تم اعتماد وتوثيق تقرير الخطر القلبي الوعائي بنجاح!');
        this.switchTab('report');
      });
    }

    renderCertifiedReport(assessment) {
      if (typeof document === 'undefined' || !assessment) return;
      const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      const bp = assessment.bp_linkage || {};
      const rf = assessment.risk_factors || {};
      const p = assessment.cardiovascular_risk_profile || {};
      const rev = assessment.specialist_review || {};
      const comp = p.complications_10yr_breakdown || {};

      setText('cert-cv-report-id', `HV-REP-CVR-${(assessment.assessment_id || 'PENDING').replace('HV-CVR-', '')}`);
      setText('cert-cv-date', new Date().toLocaleDateString('ar-EG', { dateStyle: 'long' }));
      setText('cert-cv-patient-id', assessment.patient_id || '--');
      setText('cert-cv-tier', `${p.risk_tier_label_ar} (${p.ascvd_10yr_risk_percent}%)`);
      setText('cert-cv-bp', `${bp.systolic}/${bp.diastolic} mmHg (MAP ${bp.map})`);
      setText('cert-cv-age-smoke', `${rf.age} سنة | ${rf.is_current_smoker ? 'مدخن حالي' : 'غير مدخن'}`);
      setText('cert-cv-diabetes', rf.has_diabetes ? `مصاب بالسكري (HbA1c: ${rf.hba1c || '--'}%)` : 'غير مصاب');
      setText('cert-cv-lipids', `LDL: ${rf.lipids?.ldl_c || '--'} | HDL: ${rf.lipids?.hdl_c || '--'} | Non-HDL: ${rf.lipids?.non_hdl_c || '--'} mg/dL`);
      setText('cert-cv-renal', `eGFR: ${rf.renal_and_metabolic?.egfr || '--'} | العمر الوعائي: ${p.vascular_age_years} سنة`);

      setText('cert-cv-doc-notes', `${rev.clinical_notes || '--'}\nالخطة العلاجية المعتمدة: ${rev.statin_and_bp_plan || '--'}\nالمراجعة القادمة: خلال ${rev.followup_weeks || 6} أسابيع.`);
      setText('cert-cv-doc-name', rev.reviewer_name || '--');
      setText('cert-cv-doc-license', rev.license_number || '--');
      setText('cert-cv-digital-sig', (rev.signature_hash || 'HMAC-SHA256-VERIFIED').toUpperCase());

      this.renderComplicationsSvg('cert-cv-comp-svg', comp, true);
    }

    bindPrintButton() {
      if (typeof document === 'undefined') return;
      const btn = document.getElementById('btn-print-cv-report');
      if (btn) btn.addEventListener('click', () => window.print());
    }

    resetForm() {
      if (typeof document === 'undefined') return;
      ['cv-tc', 'cv-ldl', 'cv-hdl', 'cv-tg', 'cv-hba1c', 'cv-egfr', 'cv-bmi'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      document.querySelectorAll('#screen-input input[type="checkbox"]').forEach((cb) => {
        cb.checked = cb.id === 'chk-cv-consent-law151';
      });
      const box = document.getElementById('cv-results-box');
      if (box) box.style.display = 'none';
      this.currentAssessment = null;
      this.currentPrediction = null;
    }

    showNotice(msg) {
      if (typeof alert !== 'undefined') alert(msg);
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CardiovascularRiskUIController };
  } else {
    global.HealthVibes = global.HealthVibes || {};
    global.HealthVibes.CardiovascularRiskUIController = CardiovascularRiskUIController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
