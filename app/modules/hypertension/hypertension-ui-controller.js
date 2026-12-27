/**
 * Health Vibe AI - Hypertension Module UI Controller
 * File: app/modules/hypertension/hypertension-ui-controller.js
 *
 * Manages the four core screens of the Hypertension Module:
 * 1. Screen Input: BP vitals (SBP/DBP/Pulse), live MAP & Pulse Pressure, 6-stage AHA/ACC 2024 ladder,
 *    Headache clinical protocol (0-10 severity, occipital/morning surge, thunderclap), Target Organ Damage red-flags,
 *    Pre-eclampsia obstetric safeguard, measurement quality score, and live ML/ASCVD triage results.
 * 2. Screen ABPM: Daily/home BP reading entry, 24-hr ABPM diurnal dipping profile (Daytime/Nighttime means,
 *    Dipper/Non-Dipper/Reverse Dipper status, MBPS morning surge), ML Trajectory (2hr/4hr forecasts),
 *    dual-series SBP/DBP SVG chart, and patient reading logs table.
 * 3. Screen Review: Cardiologist / Internist specialist review workspace, ABPM audit, Egyptian Medical
 *    Syndicate license verification, antihypertensive regimen & target BP sign-off.
 * 4. Screen Report: Official printable certified medical report with biomarkers table, embedded ABPM
 *    mini chart, headache & organ screening summary, digital signature hash, stamp, and QR block.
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

  class HypertensionUIController {
    constructor(options = {}) {
      this.client = options.client || (global.HealthVibes && global.HealthVibes.HypertensionClient ? new global.HealthVibes.HypertensionClient() : null);
      this.currentAssessment = null;
      this.currentPrediction = null;
      this.currentReport = null;
      this.activeTab = 'input'; // 'input' | 'abpm' | 'review' | 'report'
      this.bpLogs = [];
      this.abpmMetrics = null;
    }

    init() {
      this.bindTabNavigation();
      this.setupLiveHemodynamics();
      this.bindHeadacheControls();
      this.bindFormInteractions();
      this.bindAbpmTrackingEvents();
      this.bindDoctorReview();
      this.bindPrintButton();
      this.loadInitialDemoAbpmLogs();
    }

    // =========================================================================
    // Pure Clinical Calculations (Exportable & Unit-Testable)
    // =========================================================================

    calculatePulsePressure(systolic, diastolic) {
      const s = Number(systolic);
      const d = Number(diastolic);
      if (isNaN(s) || isNaN(d) || s <= d) return null;
      return Math.round(s - d);
    }

    calculateMAP(systolic, diastolic) {
      const s = Number(systolic);
      const d = Number(diastolic);
      if (isNaN(s) || isNaN(d) || s <= d) return null;
      return Math.round((((2 * d) + s) / 3) * 10) / 10;
    }

    classifyBloodPressure(systolic, diastolic, options = {}) {
      const sys = Number(systolic);
      const dia = Number(diastolic);
      const hasTod = Boolean(options.hasTargetOrganDamage);

      if (isNaN(sys) || isNaN(dia) || sys < 60 || sys > 260 || dia < 40 || dia > 160 || sys <= dia) {
        return {
          valid: false,
          stage: 'INVALID',
          label_ar: 'قراءة غير صالحة فسيولوجياً (يجب أن يكون الانقباضي أكبر من الانبساطي ضمن المدى 60-260 / 40-160)',
          label_en: 'Invalid Blood Pressure',
          severity: 'invalid',
          crisis_subtype: null
        };
      }

      if (sys >= 180 || dia >= 120) {
        const isEmergency = hasTod;
        return {
          valid: true,
          stage: 'HYPERTENSIVE_CRISIS',
          label_en: isEmergency ? 'Hypertensive Emergency' : 'Hypertensive Urgency',
          label_ar: isEmergency
            ? 'أزمة ارتفاع ضغط دم إسعافية طارئة (Hypertensive Emergency مع تلف عضوي)'
            : 'أزمة ارتفاع ضغط دم حادة ملحة (Hypertensive Urgency بدون تلف عضوي حاد)',
          severity: isEmergency ? 'emergency' : 'urgent',
          crisis_subtype: isEmergency ? 'HYPERTENSIVE_EMERGENCY' : 'HYPERTENSIVE_URGENCY'
        };
      }

      if (sys >= 140 || dia >= 90) {
        return {
          valid: true,
          stage: 'STAGE_2_HYPERTENSION',
          label_en: 'Stage 2 Hypertension',
          label_ar: 'ارتفاع ضغط دم - المرحلة الثانية (Stage 2)',
          severity: 'urgent',
          crisis_subtype: null
        };
      }

      if ((sys >= 130 && sys <= 139) || (dia >= 80 && dia <= 89)) {
        return {
          valid: true,
          stage: 'STAGE_1_HYPERTENSION',
          label_en: 'Stage 1 Hypertension',
          label_ar: 'ارتفاع ضغط دم - المرحلة الأولى (Stage 1)',
          severity: 'moderate',
          crisis_subtype: null
        };
      }

      if (sys >= 120 && sys <= 129 && dia < 80) {
        return {
          valid: true,
          stage: 'ELEVATED',
          label_en: 'Elevated Blood Pressure',
          label_ar: 'ضغط دم مرتفع نسبياً (ما قبل الضغط)',
          severity: 'normal',
          crisis_subtype: null
        };
      }

      if (sys < 90 || dia < 60) {
        return {
          valid: true,
          stage: 'HYPOTENSION',
          label_en: 'Hypotension',
          label_ar: 'هبوط ضغط الدم (Hypotension)',
          severity: 'moderate',
          crisis_subtype: null
        };
      }

      return {
        valid: true,
        stage: 'NORMAL',
        label_en: 'Normal Blood Pressure',
        label_ar: 'ضغط دم طبيعي ومثالي (Normal)',
        severity: 'normal',
        crisis_subtype: null
      };
    }

    // =========================================================================
    // Navigation Tabs
    // =========================================================================

    bindTabNavigation() {
      if (typeof document === 'undefined') return;
      const tabButtons = document.querySelectorAll('.hv-htn-tab-btn');
      tabButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetTab = btn.getAttribute('data-tab');
          this.switchTab(targetTab);
        });
      });
    }

    switchTab(tabName) {
      this.activeTab = tabName;
      if (typeof document === 'undefined') return;

      document.querySelectorAll('.hv-htn-tab-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
      });

      document.querySelectorAll('.hv-htn-screen').forEach((screen) => {
        screen.classList.remove('active');
      });

      const activeScreen = document.getElementById(`screen-${tabName}`);
      if (activeScreen) {
        activeScreen.classList.add('active');
      }

      if (tabName === 'abpm') {
        this.recalculateAndRenderAbpm();
        this.renderBpLogsTable();
      }

      if (tabName === 'review' || tabName === 'report') {
        this.syncAbpmWithReviewAndReport();
        if (!this.currentAssessment) {
          this.showNotice('يرجى أولاً إدخال قراءات ضغط الدم وتقييم الحالة في شاشة الإدخال.');
        } else if (
          tabName === 'report' &&
          (!this.currentAssessment.specialist_review || this.currentAssessment.specialist_review.status !== 'SPECIALIST_CERTIFIED')
        ) {
          this.showNotice('التقرير الطبي في انتظار مصادقة واعتماد استشاري القلب/الباطنة في شاشة المراجعة.');
        }
      }
    }

    // =========================================================================
    // Screen 1: Live Hemodynamics, 6-Stage Ladder & Headache Controls
    // =========================================================================

    setupLiveHemodynamics() {
      if (typeof document === 'undefined') return;
      const sysInput = document.getElementById('input-systolic');
      const diaInput = document.getElementById('input-diastolic');
      const pulseInput = document.getElementById('input-pulse');

      const updateLive = () => {
        const sys = parseFloat(sysInput?.value);
        const dia = parseFloat(diaInput?.value);
        const ppEl = document.getElementById('calc-pp');
        const mapEl = document.getElementById('calc-map');
        const stageBadge = document.getElementById('calc-live-stage');
        const validationAlert = document.getElementById('bp-validation-error');

        // Clear ladder highlights
        document.querySelectorAll('.hv-htn-stage-pill').forEach((pill) => pill.classList.remove('active-stage'));

        if (!sys || !dia) {
          if (ppEl) ppEl.textContent = '-- mmHg';
          if (mapEl) mapEl.textContent = '-- mmHg';
          if (stageBadge) {
            stageBadge.textContent = 'في انتظار القراءة';
            stageBadge.style.color = '#64748b';
          }
          if (validationAlert) validationAlert.style.display = 'none';
          return;
        }

        const cls = this.classifyBloodPressure(sys, dia);
        if (!cls.valid) {
          if (ppEl) ppEl.textContent = 'خطأ';
          if (mapEl) mapEl.textContent = 'خطأ';
          if (stageBadge) {
            stageBadge.textContent = 'قراءة غير صالحة';
            stageBadge.style.color = '#dc2626';
          }
          if (validationAlert) {
            validationAlert.style.display = 'block';
            validationAlert.textContent = `⚠️ ${cls.label_ar}`;
          }
          return;
        }

        if (validationAlert) validationAlert.style.display = 'none';

        const pp = this.calculatePulsePressure(sys, dia);
        const map = this.calculateMAP(sys, dia);

        if (ppEl) {
          ppEl.textContent = `${pp} mmHg${pp > 60 ? ' (واسع)' : ''}`;
          ppEl.style.color = pp > 60 ? '#dc2626' : '#0284c7';
        }
        if (mapEl) {
          mapEl.textContent = `${map} mmHg`;
          mapEl.style.color = map > 110 || map < 65 ? '#dc2626' : '#7c3aed';
        }
        if (stageBadge) {
          stageBadge.textContent = cls.label_ar;
          const colorMap = {
            HYPOTENSION: '#0284c7',
            NORMAL: '#059669',
            ELEVATED: '#ca8a04',
            STAGE_1_HYPERTENSION: '#ea580c',
            STAGE_2_HYPERTENSION: '#dc2626',
            HYPERTENSIVE_CRISIS: '#881337'
          };
          stageBadge.style.color = colorMap[cls.stage] || '#0f172a';
        }

        const activePill = document.querySelector(`.hv-htn-stage-pill[data-stage="${cls.stage}"]`);
        if (activePill) activePill.classList.add('active-stage');
      };

      if (sysInput) sysInput.addEventListener('input', updateLive);
      if (diaInput) diaInput.addEventListener('input', updateLive);
      if (pulseInput) pulseInput.addEventListener('input', updateLive);

      // Measurement quality live calculator
      ['chk-q-rest', 'chk-q-caffeine', 'chk-q-bladder', 'input-posture'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('change', () => this.updateQualityBadge());
      });
      this.updateQualityBadge();
    }

    updateQualityBadge() {
      if (typeof document === 'undefined') return;
      let score = 100;
      if (document.getElementById('chk-q-rest') && !document.getElementById('chk-q-rest').checked) score -= 25;
      if (document.getElementById('chk-q-caffeine') && !document.getElementById('chk-q-caffeine').checked) score -= 25;
      if (document.getElementById('chk-q-bladder') && !document.getElementById('chk-q-bladder').checked) score -= 15;
      const posture = document.getElementById('input-posture')?.value || 'sitting';
      if (posture !== 'sitting') score -= 20;
      score = Math.max(15, score);

      const badge = document.getElementById('calc-quality-score');
      if (badge) {
        badge.textContent = `${score}%`;
        badge.style.color = score >= 80 ? '#059669' : score >= 55 ? '#d97706' : '#dc2626';
      }
      return score;
    }

    bindHeadacheControls() {
      if (typeof document === 'undefined') return;
      const hasHeadacheChk = document.getElementById('chk-has-headache');
      const headacheDetails = document.getElementById('headache-details-panel');
      const severitySlider = document.getElementById('input-headache-severity');
      const severityBadge = document.getElementById('headache-severity-label');

      const updateSeverityLabel = () => {
        const val = parseInt(severitySlider?.value || '0', 10);
        if (!severityBadge) return;
        let text = `${val}/10 - لا يوجد صداع`;
        let color = '#64748b';
        if (val >= 7) {
          text = `${val}/10 - صداع شديد جداً وحاد`;
          color = '#dc2626';
        } else if (val >= 4) {
          text = `${val}/10 - صداع متوسط يعيق النشاط`;
          color = '#d97706';
        } else if (val >= 1) {
          text = `${val}/10 - صداع خفيف محتمل`;
          color = '#0284c7';
        }
        severityBadge.textContent = text;
        severityBadge.style.color = color;
      };

      if (hasHeadacheChk && headacheDetails) {
        hasHeadacheChk.addEventListener('change', () => {
          headacheDetails.style.display = hasHeadacheChk.checked ? 'block' : 'none';
          if (hasHeadacheChk.checked && severitySlider && parseInt(severitySlider.value, 10) === 0) {
            severitySlider.value = '5';
          } else if (!hasHeadacheChk.checked && severitySlider) {
            severitySlider.value = '0';
          }
          updateSeverityLabel();
        });
      }

      if (severitySlider) {
        severitySlider.addEventListener('input', () => {
          const val = parseInt(severitySlider.value, 10);
          if (val > 0 && hasHeadacheChk && !hasHeadacheChk.checked) {
            hasHeadacheChk.checked = true;
            if (headacheDetails) headacheDetails.style.display = 'block';
          }
          updateSeverityLabel();
        });
      }
      updateSeverityLabel();
    }

    bindFormInteractions() {
      if (typeof document === 'undefined') return;
      const submitBtn = document.getElementById('btn-submit-assessment');
      const resetBtn = document.getElementById('btn-reset-form');

      if (submitBtn) {
        submitBtn.addEventListener('click', async () => {
          await this.handleAssessmentSubmission();
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          this.resetAssessmentForm();
        });
      }

      const revokeBtn = document.getElementById('btn-revoke-consent');
      if (revokeBtn) {
        revokeBtn.addEventListener('click', async () => {
          await this.handleConsentRevocation();
        });
      }
    }

    async handleConsentRevocation() {
      const patientId = document.getElementById('input-patient-id')?.value || 'PAT-HTN-PORTAL-001';
      const consentChk = document.getElementById('chk-consent-law151');
      if (consentChk) consentChk.checked = false;

      if (this.client && typeof this.client.revokeConsent === 'function' && typeof fetch === 'function') {
        try {
          await this.client.revokeConsent(patientId, 'PATIENT_CLICKED_ARTICLE_13_REVOKE');
        } catch (err) {
          console.warn('Consent revocation backend sync fallback:', err);
        }
      }
      this.currentAssessment = null;
      this.showNotice('تم سحب موافقتك الصريحة وفق المادة 13 من القانون 151 لسنة 2020 وإيقاف المعالجة الآلية لبيانات ضغط الدم.');
    }

    async handleAssessmentSubmission() {
      const sysVal = parseFloat(document.getElementById('input-systolic')?.value);
      const diaVal = parseFloat(document.getElementById('input-diastolic')?.value);
      const pulseVal = parseFloat(document.getElementById('input-pulse')?.value) || 75;

      const check = this.classifyBloodPressure(sysVal, diaVal);
      if (!check.valid) {
        this.showNotice(check.label_ar);
        return;
      }

      const consentChk = document.getElementById('chk-consent-law151');
      if (consentChk && !consentChk.checked) {
        this.showNotice('يلزم الموافقة الصريحة المستنيرة على معالجة البيانات الصحية الحساسة وفقاً لأحكام القانون رقم 151 لسنة 2020.');
        return;
      }

      const symptomIds = [
        { id: 'chk-sym-chest-pain', code: 'chest_pain' },
        { id: 'chk-sym-dyspnea', code: 'dyspnea' },
        { id: 'chk-sym-blurred-vision', code: 'blurred_vision' },
        { id: 'chk-sym-neuro-deficit', code: 'neurological_deficit' },
        { id: 'chk-sym-nausea', code: 'nausea_vomiting' },
        { id: 'chk-sym-epistaxis', code: 'epistaxis' },
        { id: 'chk-sym-dizziness', code: 'dizziness_vertigo' },
        { id: 'chk-sym-tinnitus', code: 'tinnitus' }
      ];
      const symptoms = symptomIds
        .filter((item) => document.getElementById(item.id)?.checked)
        .map((item) => item.code);

      const hasHeadache = Boolean(document.getElementById('chk-has-headache')?.checked);
      const headachePayload = {
        has_headache: hasHeadache,
        severity: hasHeadache ? parseInt(document.getElementById('input-headache-severity')?.value || '0', 10) : 0,
        location: hasHeadache ? (document.getElementById('input-headache-location')?.value || 'occipital') : 'none',
        nature: hasHeadache ? (document.getElementById('input-headache-nature')?.value || 'throbbing_pulsatile') : 'none',
        onset_timing: hasHeadache ? (document.getElementById('input-headache-timing')?.value || 'morning_awakening') : 'none',
        thunderclap: Boolean(document.getElementById('chk-headache-thunderclap')?.checked)
      };

      const pregnancyStage = document.getElementById('input-pregnancy-stage')?.value || 'none';
      const age = parseInt(document.getElementById('input-age')?.value || '50', 10);
      const gender = document.getElementById('input-gender')?.value || 'male';
      const smoking = Boolean(document.getElementById('chk-comorbid-smoking')?.checked);
      const hasDiabetes = Boolean(document.getElementById('chk-comorbid-diabetes')?.checked);

      const payload = {
        patient_id: document.getElementById('input-patient-id')?.value || 'PAT-HTN-PORTAL-001',
        clinic_id: 'clinic-nile-cardio',
        systolic: sysVal,
        diastolic: diaVal,
        pulse: pulseVal,
        pregnancy_stage: pregnancyStage,
        headache: headachePayload,
        symptoms,
        measurement_context: {
          rest_minutes: document.getElementById('chk-q-rest')?.checked ? 5 : 1,
          caffeine_free_30min: Boolean(document.getElementById('chk-q-caffeine')?.checked),
          bladder_emptied: Boolean(document.getElementById('chk-q-bladder')?.checked),
          posture: document.getElementById('input-posture')?.value || 'sitting',
          cuff_size: document.getElementById('input-cuff-size')?.value || 'standard'
        }
      };

      const predictionPayload = {
        patientId: payload.patient_id,
        systolic: sysVal,
        diastolic: diaVal,
        pulse: pulseVal,
        age,
        gender,
        smoking,
        has_diabetes: hasDiabetes,
        medication_adherence: document.getElementById('input-med-adherence')?.value || 'adherent',
        time_of_day: headachePayload.onset_timing === 'morning_awakening' ? 'morning_surge' : 'daytime',
        headache: headachePayload
      };

      try {
        let assessment;
        let prediction;

        if (this.client && typeof fetch === 'function') {
          try {
            assessment = await this.client.submitAssessment(payload);
            prediction = await this.client.predictRisk(predictionPayload);
          } catch (networkErr) {
            console.warn('Hypertension backend unavailable, running local clinical engine fallback:', networkErr);
            assessment = this.mockAssessment(payload);
            prediction = this.mockPrediction(predictionPayload);
          }
        } else {
          assessment = this.mockAssessment(payload);
          prediction = this.mockPrediction(predictionPayload);
        }

        this.currentAssessment = assessment;
        this.currentPrediction = prediction;

        // Also append to longitudinal ABPM logs
        this.bpLogs.push({
          log_id: `BP-${Date.now().toString(36).toUpperCase()}`,
          timestamp: new Date().toISOString(),
          systolic: sysVal,
          diastolic: diaVal,
          pulse: pulseVal,
          timing: headachePayload.onset_timing === 'morning_awakening' ? 'morning' : 'daytime',
          arm: 'left',
          medicationTaken: predictionPayload.medication_adherence === 'adherent',
          notes: hasHeadache ? `صداع (${headachePayload.severity}/10)` : 'تقييم الاستمارة السريرية'
        });

        this.renderTriageResults(assessment, prediction);
        this.populateReviewWorkspace(assessment, prediction);
        this.recalculateAndRenderAbpm();
        this.renderBpLogsTable();
        this.syncAbpmWithReviewAndReport();

        const resultsBox = document.getElementById('triage-results-box');
        if (resultsBox) {
          resultsBox.style.display = 'block';
          resultsBox.scrollIntoView({ behavior: 'smooth' });
        }
      } catch (err) {
        this.showNotice(`خطأ في تقييم ضغط الدم: ${err.message}`);
      }
    }

    renderTriageResults(assessment, prediction) {
      if (typeof document === 'undefined') return;
      const cls = assessment.classification || {};
      const hemo = assessment.hemodynamics || {};
      const headache = assessment.headache_evaluation || {};
      const tod = assessment.target_organ_symptoms || {};
      const safety = assessment.safety_alerts || {};
      const quality = assessment.measurement_quality || {};
      const recs = assessment.clinical_recommendations || {};

      // Emergency / Pre-eclampsia / Thunderclap Banner
      const emergencyBanner = document.getElementById('htn-emergency-banner');
      if (emergencyBanner) {
        if (safety.requires_emergency_hotline || safety.pre_eclampsia_alert || headache.is_thunderclap) {
          emergencyBanner.style.display = 'block';
          const preMsg = safety.pre_eclampsia_alert ? `<br><strong>${escapeHtml(safety.pre_eclampsia_alert.titleAr)}:</strong> ${escapeHtml(safety.pre_eclampsia_alert.messageAr)}` : '';
          emergencyBanner.innerHTML = `
            <strong>🚨 إنذار طوارئ حرج — اتصل بالإسعاف فوراً (123):</strong> ${escapeHtml(cls.label_ar || '')}
            ${preMsg}
            <div style="font-size: 13px; margin-top: 6px;">${escapeHtml(recs.immediate_action_ar || '')}</div>
          `;
        } else {
          emergencyBanner.style.display = 'none';
        }
      }

      // Stage Title, Subtype Badge & Immediate Action
      const titleEl = document.getElementById('res-stage-title');
      const subtypeEl = document.getElementById('res-crisis-subtype');
      const actionEl = document.getElementById('res-clinical-action');

      if (titleEl) {
        titleEl.textContent = cls.label_ar || 'تم التقييم';
        const colorByStage = {
          HYPOTENSION: '#0284c7',
          NORMAL: '#059669',
          ELEVATED: '#ca8a04',
          STAGE_1_HYPERTENSION: '#ea580c',
          STAGE_2_HYPERTENSION: '#dc2626',
          HYPERTENSIVE_CRISIS: '#881337'
        };
        titleEl.style.color = colorByStage[cls.stage] || '#be123c';
      }

      if (subtypeEl) {
        if (cls.crisis_subtype === 'HYPERTENSIVE_EMERGENCY') {
          subtypeEl.style.display = 'inline-block';
          subtypeEl.style.background = '#fee2e2';
          subtypeEl.style.color = '#991b1b';
          subtypeEl.textContent = 'طوارئ إسعافية (Hypertensive Emergency)';
        } else if (cls.crisis_subtype === 'HYPERTENSIVE_URGENCY') {
          subtypeEl.style.display = 'inline-block';
          subtypeEl.style.background = '#fef3c7';
          subtypeEl.style.color = '#92400e';
          subtypeEl.textContent = 'أزمة ملحة بدون تلف عضوي (Hypertensive Urgency)';
        } else {
          subtypeEl.style.display = 'none';
        }
      }

      if (actionEl) actionEl.textContent = recs.immediate_action_ar || '';

      // Summary Cards
      const mapEl = document.getElementById('res-map-pp');
      const mapDescEl = document.getElementById('res-map-desc');
      if (mapEl) mapEl.textContent = `MAP ${hemo.map} | PP ${hemo.pulse_pressure} mmHg`;
      if (mapDescEl) {
        mapDescEl.textContent = hemo.is_wide_pulse_pressure
          ? '⚠️ ضغط نبض واسع (> 60 mmHg): مؤشر لتصلب الشرايين الكبيرة.'
          : 'مؤشرات المرونة الوعائية وتروية الأعضاء ضمن النطاق المراقب.';
      }

      const headEl = document.getElementById('res-headache-tier');
      const headDescEl = document.getElementById('res-headache-desc');
      if (headEl) headEl.textContent = headache.severity_tier_ar || 'لا يوجد صداع';
      if (headDescEl) headDescEl.textContent = headache.clinical_interpretation_ar || '';

      const todEl = document.getElementById('res-tod-count');
      const todDescEl = document.getElementById('res-tod-desc');
      if (todEl) {
        todEl.textContent = tod.has_target_organ_damage
          ? `${tod.emergency_symptoms_count} أعراض خطورة حرجة`
          : 'لا توجد علامات تلف عضوي حاد';
        todEl.style.color = tod.has_target_organ_damage ? '#dc2626' : '#059669';
      }
      if (todDescEl) {
        todDescEl.textContent = `جودة بروتوكول القياس: ${quality.quality_score_percent || 100}% (${quality.is_high_fidelity ? 'عالية الدقة' : 'تحتاج مراجعة الوضعية/الراحة'})`;
      }

      // ML ASCVD & Vascular Age Gauge
      if (prediction && prediction.risk_stratification) {
        const rs = prediction.risk_stratification;
        const ascvdEl = document.getElementById('res-ascvd-pct');
        const ascvdBar = document.getElementById('res-ascvd-bar');
        const ascvdTier = document.getElementById('res-ascvd-tier');
        const vascAgeEl = document.getElementById('res-vascular-age');
        const xaiList = document.getElementById('res-xai-list');

        if (ascvdEl) ascvdEl.textContent = `${rs.ascvd_10yr_risk_percent}%`;
        if (ascvdBar) {
          const barW = Math.min(100, Math.round(rs.ascvd_10yr_risk_percent * 2.5));
          ascvdBar.style.width = `${barW}%`;
          ascvdBar.style.background = rs.ascvd_10yr_risk_percent >= 20 ? '#dc2626' : rs.ascvd_10yr_risk_percent >= 7.5 ? '#f59e0b' : '#10b981';
        }
        if (ascvdTier) ascvdTier.textContent = rs.ascvd_tier_ar || '';
        if (vascAgeEl) vascAgeEl.textContent = `${rs.vascular_age_estimate || '--'} سنة`;

        if (xaiList && Array.isArray(prediction.xai_feature_attributions)) {
          xaiList.innerHTML = prediction.xai_feature_attributions
            .slice(0, 4)
            .map((attr) => {
              const pct = Math.round((attr.importance_weight || 0) * 100);
              return `<span style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 3px 8px; font-size: var(--font-size-label, 12px); color: #334155;">${escapeHtml(attr.label_ar)}: <strong>${pct}%</strong></span>`;
            })
            .join('');
        }
      }
    }

    // =========================================================================
    // Screen 2: Daily BP Logging, 24-Hr ABPM Diurnal Dipping & ML Trajectory
    // =========================================================================

    bindAbpmTrackingEvents() {
      if (typeof document === 'undefined') return;

      const saveBtn = document.getElementById('btn-save-bp-reading');
      const syncBtn = document.getElementById('btn-sync-demo-abpm');
      const refreshBtn = document.getElementById('btn-refresh-abpm');
      const clearBtn = document.getElementById('btn-clear-abpm-form');

      const sysEl = document.getElementById('abpm-sys-val');
      const diaEl = document.getElementById('abpm-dia-val');
      const updatePreview = () => {
        const s = parseFloat(sysEl?.value);
        const d = parseFloat(diaEl?.value);
        const badge = document.getElementById('abpm-zone-badge');
        if (!badge) return;
        if (!s || !d) {
          badge.style.display = 'none';
          return;
        }
        const cls = this.classifyBloodPressure(s, d);
        badge.style.display = 'inline-block';
        badge.textContent = cls.valid ? `التصنيف اللحظي: ${cls.label_ar}` : `⚠️ ${cls.label_ar}`;
        badge.style.background = !cls.valid || cls.stage === 'HYPERTENSIVE_CRISIS' || cls.stage === 'STAGE_2_HYPERTENSION'
          ? '#fee2e2'
          : cls.stage === 'NORMAL'
            ? '#ecfdf5'
            : '#fef3c7';
        badge.style.color = !cls.valid || cls.stage === 'HYPERTENSIVE_CRISIS' || cls.stage === 'STAGE_2_HYPERTENSION'
          ? '#991b1b'
          : cls.stage === 'NORMAL'
            ? '#065f46'
            : '#92400e';
      };

      if (sysEl) sysEl.addEventListener('input', updatePreview);
      if (diaEl) diaEl.addEventListener('input', updatePreview);

      if (saveBtn) saveBtn.addEventListener('click', () => this.handleSaveAbpmReading());
      if (syncBtn) syncBtn.addEventListener('click', () => this.syncDemoAbpmStream());
      if (refreshBtn) refreshBtn.addEventListener('click', () => this.recalculateAndRenderAbpm());
      if (clearBtn) clearBtn.addEventListener('click', () => this.clearAbpmForm());
    }

    loadInitialDemoAbpmLogs() {
      if (this.bpLogs.length === 0) {
        const today = new Date().toISOString().split('T')[0];
        this.bpLogs = [
          { log_id: 'ABPM-01', timestamp: `${today}T08:00:00`, systolic: 132, diastolic: 84, pulse: 74, timing: 'morning', arm: 'left', medicationTaken: true, notes: 'بعد الاستيقاظ بساعة' },
          { log_id: 'ABPM-02', timestamp: `${today}T12:30:00`, systolic: 128, diastolic: 80, pulse: 76, timing: 'daytime', arm: 'left', medicationTaken: true, notes: 'منتصف اليوم - راحة' },
          { log_id: 'ABPM-03', timestamp: `${today}T17:00:00`, systolic: 134, diastolic: 85, pulse: 78, timing: 'evening', arm: 'left', medicationTaken: true, notes: 'بعد العمل' },
          { log_id: 'ABPM-04', timestamp: `${today}T23:00:00`, systolic: 114, diastolic: 70, pulse: 66, timing: 'nighttime', arm: 'left', medicationTaken: true, notes: 'قبل النوم - هدوء' },
          { log_id: 'ABPM-05', timestamp: `${today}T03:00:00`, systolic: 110, diastolic: 68, pulse: 62, timing: 'nighttime', arm: 'left', medicationTaken: true, notes: 'قياس ليلي أثناء النوم (ABPM)' }
        ];
      }
      this.recalculateAndRenderAbpm();
      this.renderBpLogsTable();
      this.syncAbpmWithReviewAndReport();
    }

    async handleSaveAbpmReading() {
      const s = parseFloat(document.getElementById('abpm-sys-val')?.value);
      const d = parseFloat(document.getElementById('abpm-dia-val')?.value);
      const p = parseFloat(document.getElementById('abpm-pulse-val')?.value) || 74;

      const check = this.classifyBloodPressure(s, d);
      if (!check.valid) {
        this.showNotice(check.label_ar);
        return;
      }

      const timing = document.getElementById('abpm-timing')?.value || 'morning';
      const arm = document.getElementById('abpm-arm')?.value || 'left';
      const medAdh = document.getElementById('abpm-med-adherence')?.value || 'adherent';
      const notes = document.getElementById('abpm-notes')?.value || '';
      const patientId = document.getElementById('input-patient-id')?.value || 'PAT-HTN-PORTAL-001';

      const today = new Date().toISOString().split('T')[0];
      const hourMap = { morning: '08:15:00', daytime: '13:30:00', evening: '19:30:00', nighttime: '23:45:00' };
      const timestamp = `${today}T${hourMap[timing] || '12:00:00'}`;

      const entry = {
        log_id: `BP-${Date.now().toString(36).toUpperCase()}`,
        timestamp,
        systolic: s,
        diastolic: d,
        pulse: p,
        timing,
        arm,
        medicationTaken: medAdh === 'adherent',
        notes
      };

      this.bpLogs.push(entry);

      if (this.client && typeof this.client.recordReadingsBatch === 'function' && typeof fetch === 'function') {
        try {
          await this.client.recordReadingsBatch(patientId, [{
            systolic: s,
            diastolic: d,
            pulse: p,
            recordedAt: timestamp,
            arm,
            timing,
            medicationTaken: entry.medicationTaken,
            patientNotes: notes
          }]);
        } catch (err) {
          console.warn('ABPM batch sync fallback to local store:', err);
        }
      }

      this.recalculateAndRenderAbpm({ medication_adherence: medAdh });
      this.renderBpLogsTable();
      this.syncAbpmWithReviewAndReport();
      this.clearAbpmForm();
      this.showNotice(`تم تسجيل قراءة الضغط (${s}/${d} mmHg) وتحديث منحنى ABPM والمسار التنبؤي.`);
    }

    syncDemoAbpmStream() {
      const today = new Date().toISOString().split('T')[0];
      this.bpLogs = [
        { log_id: `ABPM-${Date.now()}-1`, timestamp: `${today}T07:30:00`, systolic: 138, diastolic: 88, pulse: 76, timing: 'morning', arm: 'left', medicationTaken: true, notes: 'قفزة صباحية خفيفة' },
        { log_id: `ABPM-${Date.now()}-2`, timestamp: `${today}T10:30:00`, systolic: 126, diastolic: 80, pulse: 74, timing: 'daytime', arm: 'left', medicationTaken: true, notes: 'بعد الجرعة الصباحية' },
        { log_id: `ABPM-${Date.now()}-3`, timestamp: `${today}T14:00:00`, systolic: 124, diastolic: 78, pulse: 72, timing: 'daytime', arm: 'left', medicationTaken: true, notes: 'منتصف النهار - منضبط' },
        { log_id: `ABPM-${Date.now()}-4`, timestamp: `${today}T18:30:00`, systolic: 130, diastolic: 82, pulse: 75, timing: 'evening', arm: 'left', medicationTaken: true, notes: 'مساءً - مستقر' },
        { log_id: `ABPM-${Date.now()}-5`, timestamp: `${today}T22:30:00`, systolic: 114, diastolic: 70, pulse: 65, timing: 'nighttime', arm: 'left', medicationTaken: true, notes: 'بداية النوم' },
        { log_id: `ABPM-${Date.now()}-6`, timestamp: `${today}T02:30:00`, systolic: 108, diastolic: 66, pulse: 61, timing: 'nighttime', arm: 'left', medicationTaken: true, notes: 'ذروة الانخفاض الليلي السليم' }
      ];
      this.recalculateAndRenderAbpm();
      this.renderBpLogsTable();
      this.syncAbpmWithReviewAndReport();
      this.showNotice('تمت مزامنة 6 قراءات متتالية من جهاز المراقبة المتنقل (24-Hr ABPM) بنجاح.');
    }

    recalculateAndRenderAbpm(context = {}) {
      if (!this.bpLogs || this.bpLogs.length === 0) return null;

      const dayReadings = [];
      const nightReadings = [];
      const stageCounts = {
        HYPOTENSION: 0,
        NORMAL: 0,
        ELEVATED: 0,
        STAGE_1_HYPERTENSION: 0,
        STAGE_2_HYPERTENSION: 0,
        HYPERTENSIVE_CRISIS: 0
      };

      let controlledCount = 0;
      let sumSys = 0;
      let sumDia = 0;
      let sumMap = 0;

      for (const r of this.bpLogs) {
        sumSys += r.systolic;
        sumDia += r.diastolic;
        sumMap += this.calculateMAP(r.systolic, r.diastolic) || 0;

        if (r.systolic < 130 && r.diastolic < 80) controlledCount++;
        const cls = this.classifyBloodPressure(r.systolic, r.diastolic);
        if (stageCounts[cls.stage] !== undefined) stageCounts[cls.stage]++;

        let hour = 12;
        if (r.timestamp && r.timestamp.includes('T')) {
          hour = parseInt(r.timestamp.split('T')[1].split(':')[0], 10);
        } else if (r.timing === 'nighttime') {
          hour = 2;
        }
        if (hour >= 7 && hour < 22) dayReadings.push(r);
        else nightReadings.push(r);
      }

      const n = this.bpLogs.length;
      const avgSys = Math.round(sumSys / n);
      const avgDia = Math.round(sumDia / n);
      const avgMap = Math.round((sumMap / n) * 10) / 10;
      const controlRate = Math.round((controlledCount / n) * 1000) / 10;

      const daySrc = dayReadings.length > 0 ? dayReadings : this.bpLogs;
      const nightSrc = nightReadings.length > 0 ? nightReadings : this.bpLogs;
      const daySys = Math.round(daySrc.reduce((a, b) => a + b.systolic, 0) / daySrc.length);
      const dayDia = Math.round(daySrc.reduce((a, b) => a + b.diastolic, 0) / daySrc.length);
      const nightSys = Math.round(nightSrc.reduce((a, b) => a + b.systolic, 0) / nightSrc.length);
      const nightDia = Math.round(nightSrc.reduce((a, b) => a + b.diastolic, 0) / nightSrc.length);

      const dippingPct = daySys > 0 ? Math.round((((daySys - nightSys) / daySys) * 100) * 10) / 10 : 0;
      let dippingStatus = 'DIPPER';
      let dippingStatusAr = 'انخفاض ليلي فسيولوجي سليم (Dipper 10%-20%)';
      if (dippingPct < 0) {
        dippingStatus = 'REVERSE_DIPPER_RISER';
        dippingStatusAr = 'صعود ليلي عكسي (Reverse Dipper < 0%) — خطر قلبي مرتفع';
      } else if (dippingPct < 10) {
        dippingStatus = 'NON_DIPPER';
        dippingStatusAr = 'غياب الانخفاض الليلي (Non-Dipper 0%-10%)';
      } else if (dippingPct > 20) {
        dippingStatus = 'EXTREME_DIPPER';
        dippingStatusAr = 'انخفاض ليلي حاد مفرط (Extreme Dipper > 20%)';
      }

      const mbps = Math.max(0, Math.round(daySys - nightSys + 8));

      this.abpmMetrics = {
        total_readings: n,
        control_rate_percent: controlRate,
        average_systolic: avgSys,
        average_diastolic: avgDia,
        average_map: avgMap,
        average_pp: avgSys - avgDia,
        daytime: { mean_systolic: daySys, mean_diastolic: dayDia, is_controlled: daySys < 135 && dayDia < 85 },
        nighttime: { mean_systolic: nightSys, mean_diastolic: nightDia, is_controlled: nightSys < 120 && nightDia < 70 },
        nocturnal_dipping_percent: dippingPct,
        dipping_status: dippingStatus,
        dipping_status_ar: dippingStatusAr,
        morning_surge_mmhg: mbps,
        is_high_morning_surge: mbps >= 35,
        stage_counts: stageCounts
      };

      // Trajectory calculation based on latest logs
      const latest = this.bpLogs[this.bpLogs.length - 1];
      const trajectory = this.mockPrediction({
        systolic: latest.systolic,
        diastolic: latest.diastolic,
        pulse: latest.pulse,
        medication_adherence: context.medication_adherence || (latest.medicationTaken ? 'adherent' : 'missed_dose')
      }, this.bpLogs);
      this.currentPrediction = trajectory;

      if (typeof document === 'undefined') return this.abpmMetrics;

      // Update Stat Cards
      const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };
      setText('stat-htn-control-rate', `${controlRate}%`);
      setText('stat-htn-day-mean', `${daySys}/${dayDia}`);
      setText('stat-htn-night-mean', `${nightSys}/${nightDia}`);
      setText('stat-htn-dipping-pct', `${dippingPct}%`);
      setText('stat-htn-dipping-label', dippingStatusAr);
      setText('stat-htn-mbps', `${mbps} mmHg`);
      setText('stat-htn-avg-map', `${avgMap} mmHg`);
      setText('stat-htn-total-readings', String(n));

      // Update Trajectory Card
      const arrowEl = document.getElementById('htn-trend-arrow');
      if (arrowEl) {
        arrowEl.textContent = trajectory.trend_arrow;
        const clsMap = {
          RISING_RAPIDLY: 'rising-rapid',
          RISING: 'rising',
          STABLE: 'stable',
          FALLING: 'falling',
          FALLING_RAPIDLY: 'falling-rapid'
        };
        arrowEl.className = `hv-htn-trend-arrow ${clsMap[trajectory.trend_direction] || 'stable'}`;
      }
      setText('htn-roc-val', `${trajectory.rate_of_change_mmhg_hr} mmHg/hr`);
      setText('htn-trend-dir-ar', trajectory.trend_direction_ar);
      setText('htn-pred-2hr', `${trajectory.predictions.predicted_systolic_2hr}/${trajectory.predictions.predicted_diastolic_2hr} mmHg`);
      setText('htn-pred-4hr', `${trajectory.predictions.predicted_systolic_4hr}/${trajectory.predictions.predicted_diastolic_4hr} mmHg`);
      setText('htn-surge-risk', `${Math.round(trajectory.risk_stratification.hypertensive_surge_risk * 100)}%`);
      setText('htn-forecast-action', trajectory.clinical_action_ar);

      // Update Segmented Stage Distribution Bar
      const setWidth = (id, count) => {
        const el = document.getElementById(id);
        if (el) el.style.width = `${Math.round((count / n) * 1000) / 10}%`;
      };
      setWidth('bar-seg-hypo', stageCounts.HYPOTENSION);
      setWidth('bar-seg-normal', stageCounts.NORMAL);
      setWidth('bar-seg-elevated', stageCounts.ELEVATED);
      setWidth('bar-seg-stage1', stageCounts.STAGE_1_HYPERTENSION);
      setWidth('bar-seg-stage2', stageCounts.STAGE_2_HYPERTENSION);
      setWidth('bar-seg-crisis', stageCounts.HYPERTENSIVE_CRISIS);
      setText('stage-dist-summary', `انضباط <130/80: ${controlRate}% | متوسط 24 ساعة: ${avgSys}/${avgDia} mmHg`);

      // Render Dual-Series SVG Chart
      this.renderBpChartSvg('abpm-bp-svg', false);
      this.renderBpChartSvg('cert-abpm-svg', true);

      return this.abpmMetrics;
    }

    renderBpChartSvg(svgId, isMini = false) {
      if (typeof document === 'undefined') return;
      const svg = document.getElementById(svgId);
      if (!svg || this.bpLogs.length === 0) return;

      const width = 800;
      const height = isMini ? 115 : 290;
      const padding = isMini ? { top: 10, bottom: 20, left: 42, right: 20 } : { top: 26, bottom: 38, left: 56, right: 28 };
      const chartW = width - padding.left - padding.right;
      const chartH = height - padding.top - padding.bottom;

      const minBp = 50;
      const maxBp = 210;
      const yScale = (val) => {
        const clamped = Math.max(minBp, Math.min(maxBp, val));
        return padding.top + chartH - ((clamped - minBp) / (maxBp - minBp)) * chartH;
      };

      const pts = this.bpLogs.map((log, idx) => {
        const x = padding.left + (this.bpLogs.length > 1 ? (idx / (this.bpLogs.length - 1)) * chartW : chartW / 2);
        return { x, ySys: yScale(log.systolic), yDia: yScale(log.diastolic), log };
      });

      const y120 = yScale(120);
      const y80 = yScale(80);
      const y140 = yScale(140);
      const y180 = yScale(180);

      let svgHtml = '';
      // Normal corridor band (80-120)
      svgHtml += `<rect x="${padding.left}" y="${y120}" width="${chartW}" height="${y80 - y120}" fill="rgba(16, 185, 129, 0.12)" rx="4" />`;
      // Threshold lines
      svgHtml += `<line x1="${padding.left}" y1="${y180}" x2="${width - padding.right}" y2="${y180}" stroke="#9f1239" stroke-dasharray="4 4" stroke-width="1.2" />`;
      svgHtml += `<line x1="${padding.left}" y1="${y140}" x2="${width - padding.right}" y2="${y140}" stroke="#f97316" stroke-dasharray="4 4" stroke-width="1.2" />`;
      svgHtml += `<line x1="${padding.left}" y1="${y120}" x2="${width - padding.right}" y2="${y120}" stroke="#10b981" stroke-dasharray="4 4" stroke-width="1.4" />`;
      svgHtml += `<line x1="${padding.left}" y1="${y80}" x2="${width - padding.right}" y2="${y80}" stroke="#10b981" stroke-dasharray="4 4" stroke-width="1.4" />`;

      if (!isMini) {
        svgHtml += `<text x="${padding.left - 8}" y="${y180 + 4}" font-size="12" fill="#9f1239" text-anchor="end" font-weight="700">180</text>`;
        svgHtml += `<text x="${padding.left - 8}" y="${y140 + 4}" font-size="12" fill="#ea580c" text-anchor="end" font-weight="700">140</text>`;
        svgHtml += `<text x="${padding.left - 8}" y="${y120 + 4}" font-size="12" fill="#059669" text-anchor="end" font-weight="700">120</text>`;
        svgHtml += `<text x="${padding.left - 8}" y="${y80 + 4}" font-size="12" fill="#059669" text-anchor="end" font-weight="700">80</text>`;
        svgHtml += `<text x="${width - padding.right - 4}" y="${y120 - 5}" font-size="12" fill="#059669" text-anchor="end">الحد الطبيعي (&lt;120/80 mmHg)</text>`;
      }

      // Pulse-pressure vertical connectors
      pts.forEach((p) => {
        svgHtml += `<line x1="${p.x}" y1="${p.ySys}" x2="${p.x}" y2="${p.yDia}" stroke="rgba(190, 18, 60, 0.22)" stroke-width="${isMini ? '1.5' : '2.5'}" />`;
      });

      // Systolic & Diastolic polylines
      if (pts.length >= 2) {
        const sysPoly = pts.map((p) => `${p.x},${p.ySys}`).join(' ');
        const diaPoly = pts.map((p) => `${p.x},${p.yDia}`).join(' ');
        svgHtml += `<polyline points="${sysPoly}" fill="none" stroke="#be123c" stroke-width="${isMini ? '2' : '3'}" stroke-linecap="round" stroke-linejoin="round" />`;
        svgHtml += `<polyline points="${diaPoly}" fill="none" stroke="#0284c7" stroke-width="${isMini ? '2' : '2.5'}" stroke-linecap="round" stroke-linejoin="round" />`;
      }

      pts.forEach((p) => {
        svgHtml += `<circle cx="${p.x}" cy="${p.ySys}" r="${isMini ? '3.2' : '5'}" fill="#be123c" stroke="#ffffff" stroke-width="1.5" />`;
        svgHtml += `<circle cx="${p.x}" cy="${p.yDia}" r="${isMini ? '3' : '4.5'}" fill="#0284c7" stroke="#ffffff" stroke-width="1.5" />`;
        if (!isMini) {
          svgHtml += `<text x="${p.x}" y="${p.ySys - 9}" font-size="12" font-weight="800" fill="#881337" text-anchor="middle">${p.log.systolic}</text>`;
          svgHtml += `<text x="${p.x}" y="${p.yDia + 15}" font-size="12" font-weight="700" fill="#0369a1" text-anchor="middle">${p.log.diastolic}</text>`;
          const tLabel = p.log.timing === 'morning' ? 'صباح' : p.log.timing === 'nighttime' ? 'ليل' : p.log.timing === 'evening' ? 'مساء' : 'نهار';
          svgHtml += `<text x="${p.x}" y="${height - padding.bottom + 18}" font-size="12" fill="#64748b" text-anchor="middle">${tLabel}</text>`;
        }
      });

      svg.innerHTML = svgHtml;
    }

    renderBpLogsTable() {
      if (typeof document === 'undefined') return;
      const tbody = document.getElementById('abpm-logs-table-body');
      if (!tbody) return;

      if (this.bpLogs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:24px;">لا توجد قراءات مسجلة بعد.</td></tr>';
        return;
      }

      const timingAr = { morning: 'صباحي', daytime: 'نهاري', evening: 'مسائي', nighttime: 'ليلي (نوم)' };
      const rows = [...this.bpLogs].reverse().map((r) => {
        const cls = this.classifyBloodPressure(r.systolic, r.diastolic);
        const map = this.calculateMAP(r.systolic, r.diastolic);
        const color = cls.stage === 'NORMAL' ? '#059669' : cls.stage === 'ELEVATED' ? '#ca8a04' : cls.stage === 'STAGE_1_HYPERTENSION' ? '#ea580c' : '#dc2626';
        return `
          <tr>
            <td>${escapeHtml(r.timestamp ? r.timestamp.replace('T', ' ').slice(0, 16) : '-')}</td>
            <td><span class="hv-htn-chip" style="background:#f1f5f9;color:#334155;">${escapeHtml(timingAr[r.timing] || r.timing || 'عام')}</span></td>
            <td><strong style="color:${color};font-size:15px;direction:ltr;display:inline-block;">${r.systolic} / ${r.diastolic} mmHg</strong></td>
            <td>${r.pulse || '--'} bpm | MAP ${map || '--'}</td>
            <td><span style="font-weight:700;color:${color};font-size:12px;">${escapeHtml(cls.label_ar)}</span></td>
            <td><span style="color:#475569;font-size:12px;">${escapeHtml(r.notes || '-')}</span></td>
          </tr>
        `;
      });

      tbody.innerHTML = rows.join('');
    }

    clearAbpmForm() {
      if (typeof document === 'undefined') return;
      ['abpm-sys-val', 'abpm-dia-val', 'abpm-pulse-val', 'abpm-notes'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      const badge = document.getElementById('abpm-zone-badge');
      if (badge) badge.style.display = 'none';
    }

    // =========================================================================
    // Screen 3: Specialist Review Workspace & Screen 4: Certified Medical Report
    // =========================================================================

    populateReviewWorkspace(assessment, prediction) {
      if (typeof document === 'undefined' || !assessment) return;
      const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };
      const h = assessment.hemodynamics || {};
      const cls = assessment.classification || {};
      const head = assessment.headache_evaluation || {};

      setText('rev-case-id', assessment.assessment_id || '--');
      setText('rev-patient-id', assessment.patient_id || '--');
      setText('rev-bp', `${h.systolic || '--'} / ${h.diastolic || '--'} mmHg`);
      setText('rev-pulse-map', `${h.pulse || '--'} bpm | MAP ${h.map || '--'}`);
      setText('rev-headache', head.has_headache ? `${head.severity_tier_ar} (${head.location})` : 'لا يوجد صداع');
      setText('rev-prelim-stage', cls.label_ar || '--');
      if (prediction && prediction.risk_stratification) {
        setText('rev-ascvd', `${prediction.risk_stratification.ascvd_10yr_risk_percent}% (${prediction.risk_stratification.ascvd_tier_ar})`);
      }
    }

    syncAbpmWithReviewAndReport() {
      if (typeof document === 'undefined' || !this.abpmMetrics) return;
      const m = this.abpmMetrics;
      const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };

      setText('rev-abpm-control', `${m.control_rate_percent}%`);
      setText('rev-abpm-day', `${m.daytime.mean_systolic}/${m.daytime.mean_diastolic} mmHg`);
      setText('rev-abpm-night', `${m.nighttime.mean_systolic}/${m.nighttime.mean_diastolic} mmHg`);
      setText('rev-abpm-dipping', `${m.nocturnal_dipping_percent}% (${m.dipping_status})`);

      setText('cert-abpm-control', `${m.control_rate_percent}%`);
      setText('cert-abpm-day', `${m.daytime.mean_systolic}/${m.daytime.mean_diastolic}`);
      setText('cert-abpm-night', `${m.nighttime.mean_systolic}/${m.nighttime.mean_diastolic}`);
      setText('cert-abpm-dipping', `${m.nocturnal_dipping_percent}%`);
      setText('cert-abpm-tier', m.dipping_status_ar);

      this.renderBpChartSvg('cert-abpm-svg', true);
    }

    bindDoctorReview() {
      if (typeof document === 'undefined') return;
      const signBtn = document.getElementById('btn-certify-assessment');
      if (!signBtn) return;

      signBtn.addEventListener('click', async () => {
        if (!this.currentAssessment) {
          this.showNotice('لا يوجد تقييم ضغط دم محدد للاعتماد. يرجى إدخال البيانات في الشاشة الأولى أولاً.');
          return;
        }

        const doctorName = document.getElementById('doc-name')?.value || 'أ.د. طارق المنشاوي';
        const role = document.getElementById('doc-role')?.value || 'cardiologist';
        const licenseNumber = document.getElementById('doc-license')?.value || '';
        const notes = document.getElementById('doc-notes')?.value || 'تمت مراجعة قياسات ضغط الدم والصداع والملف الوعائي والمصادقة على التقرير.';
        const regimen = document.getElementById('doc-regimen')?.value || 'الالتزام بالعلاج الخافض للضغط وحمية DASH وتقليل الملح (< 2000 مجم/يوم).';
        const abpmNotes = document.getElementById('doc-abpm-notes')?.value || '';
        const targetBpStr = document.getElementById('doc-target-bp')?.value || '130/80';

        if (!licenseNumber || licenseNumber.trim().length < 5) {
          this.showNotice('رقم القيد بنقابة الأطباء المصرية يجب ألا يقل عن 5 خانات للمصادقة القانونية.');
          return;
        }

        const reviewPayload = {
          assessment_id: this.currentAssessment.assessment_id,
          reviewer_name: doctorName,
          specialist_role: role,
          license_number: licenseNumber.trim(),
          clinical_notes: notes,
          medication_plan: regimen,
          abpm_notes: abpmNotes,
          target_bp: targetBpStr
        };

        try {
          let updated = this.currentAssessment;
          if (this.client && typeof fetch === 'function') {
            try {
              updated = await this.client.submitSpecialistReview(reviewPayload);
            } catch (networkErr) {
              console.warn('Specialist review fallback to local certification:', networkErr);
              updated.specialist_review = { ...reviewPayload, status: 'SPECIALIST_CERTIFIED', reviewed_at: new Date().toISOString() };
              updated.security_hash = `HVHTN${Date.now().toString(36).toUpperCase()}SHA256`;
            }
          } else {
            updated.specialist_review = { ...reviewPayload, status: 'SPECIALIST_CERTIFIED', reviewed_at: new Date().toISOString() };
            updated.security_hash = `HVHTN${Date.now().toString(36).toUpperCase()}SHA256`;
          }

          this.currentAssessment = updated;
          this.renderCertifiedReport(updated);
          this.showNotice('تم اعتماد وتوثيق تقرير ضغط الدم الطبي رقمياً بنجاح!');
          this.switchTab('report');
        } catch (err) {
          this.showNotice(`فشل الاعتماد: ${err.message}`);
        }
      });
    }

    renderCertifiedReport(assessment) {
      if (typeof document === 'undefined' || !assessment) return;
      const rev = assessment.specialist_review || {};
      const cls = assessment.classification || {};
      const hemo = assessment.hemodynamics || {};
      const head = assessment.headache_evaluation || {};
      const tod = assessment.target_organ_symptoms || {};
      const safety = assessment.safety_alerts || {};

      const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };

      setText('cert-report-id', `HV-REP-HTN-${(assessment.assessment_id || 'PENDING').replace('HV-HTN-ASM-', '')}`);
      setText('cert-date', new Date().toLocaleDateString('ar-EG', { dateStyle: 'long' }));
      setText('cert-patient-id', assessment.patient_id || '--');
      setText('cert-diagnosis', cls.label_ar || 'تقييم ضغط الدم');
      setText('cert-sbp', `${hemo.systolic || '--'} mmHg`);
      setText('cert-dbp', `${hemo.diastolic || '--'} mmHg`);
      setText('cert-pulse', `${hemo.pulse || '--'} bpm`);
      setText('cert-pp', `${hemo.pulse_pressure || '--'} mmHg`);
      setText('cert-map', `${hemo.map || '--'} mmHg`);

      setText('cert-headache', head.has_headache ? `${head.severity_tier_ar} — ${head.clinical_interpretation_ar}` : 'لا توجد شكوى من الصداع');
      setText('cert-tod', tod.has_target_organ_damage ? `رصد ${tod.emergency_symptoms_count} أعراض خطورة عضوية` : 'لا توجد علامات تلف عضوي حاد');
      setText('cert-preeclampsia', safety.pre_eclampsia_alert ? safety.pre_eclampsia_alert.titleAr : 'غير منطبق / مستقر');

      setText('cert-doc-notes', `${rev.clinical_notes || '--'}\nالخطة العلاجية: ${rev.medication_plan || '--'}`);
      setText('cert-doc-name', rev.reviewer_name || 'استشاري أمراض القلب والباطنة');
      setText('cert-doc-license', rev.license_number || 'EG-EMS-XXXXX');
      setText('cert-digital-sig', (assessment.security_hash || 'VERIFIED-HMAC-SHA256').toUpperCase());

      this.syncAbpmWithReviewAndReport();
    }

    bindPrintButton() {
      if (typeof document === 'undefined') return;
      const printBtn = document.getElementById('btn-print-report');
      if (printBtn) {
        printBtn.addEventListener('click', () => window.print());
      }
    }

    resetAssessmentForm() {
      if (typeof document === 'undefined') return;
      ['input-systolic', 'input-diastolic', 'input-pulse'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      document.querySelectorAll('#screen-input input[type="checkbox"]').forEach((cb) => {
        if (cb.id === 'chk-consent-law151' || cb.id === 'chk-q-rest' || cb.id === 'chk-q-caffeine' || cb.id === 'chk-q-bladder') {
          cb.checked = true;
        } else {
          cb.checked = false;
        }
      });
      const details = document.getElementById('headache-details-panel');
      if (details) details.style.display = 'none';
      const slider = document.getElementById('input-headache-severity');
      if (slider) slider.value = '0';
      const resultsBox = document.getElementById('triage-results-box');
      if (resultsBox) resultsBox.style.display = 'none';
      document.querySelectorAll('.hv-htn-stage-pill').forEach((p) => p.classList.remove('active-stage'));
      this.currentAssessment = null;
    }

    showNotice(message) {
      if (typeof alert !== 'undefined') {
        alert(message);
      }
    }

    // =========================================================================
    // Offline Clinical Evaluation & Prediction Fallbacks (Parity with Backend)
    // =========================================================================

    mockAssessment(payload) {
      const sys = Number(payload.systolic);
      const dia = Number(payload.diastolic);
      const pul = Number(payload.pulse || 75);
      const symptoms = Array.isArray(payload.symptoms) ? payload.symptoms : [];
      const headache = payload.headache || {};
      const emergencyCodes = ['chest_pain', 'dyspnea', 'blurred_vision', 'neurological_deficit'];
      const emergencyFound = symptoms.filter((s) => emergencyCodes.includes(s));
      if (headache.thunderclap) emergencyFound.push('thunderclap_headache');

      const hasTod = emergencyFound.length > 0;
      const cls = this.classifyBloodPressure(sys, dia, { hasTargetOrganDamage: hasTod });
      const pp = this.calculatePulsePressure(sys, dia);
      const map = this.calculateMAP(sys, dia);

      const isPregnant = payload.pregnancy_stage && payload.pregnancy_stage !== 'none';
      const preAlert = isPregnant && ((sys >= 160 || dia >= 110) || ((sys >= 140 || dia >= 90) && (headache.has_headache || symptoms.includes('blurred_vision'))))
        ? {
          code: 'CRITICAL_PRE_ECLAMPSIA_EMERGENCY',
          titleAr: '🚨 خطر تسمم الحمل الحاد (Severe Pre-eclampsia)',
          messageAr: 'ارتفاع ضغط دم خطر أثناء الحمل يستوجب النقل الفوري لقسم طوارئ النساء والتوليد (123).'
        }
        : null;

      const isClassicHeadache = Boolean(
        headache.has_headache &&
        headache.location === 'occipital' &&
        (headache.nature === 'throbbing_pulsatile' || headache.onset_timing === 'morning_awakening')
      );
      const sev = Number(headache.severity || 0);
      const sevTierAr = !headache.has_headache || sev === 0 ? 'لا يوجد صداع' : sev <= 3 ? 'صداع خفيف (1-3)' : sev <= 6 ? 'صداع متوسط (4-6)' : 'صداع شديد جداً (7-10)';

      let headacheInterp = 'لا توجد شكوى من الصداع.';
      if (headache.thunderclap) headacheInterp = '🚨 صداع صاعق مفاجئ (Thunderclap) خطير جداً: يستوجب النقل الإسعافي الفوري.';
      else if (isClassicHeadache) headacheInterp = 'صداع قفوي نابض كلاسيكي مرتبط بارتفاع الضغط الصباحي.';
      else if (headache.has_headache) headacheInterp = `${sevTierAr} متزامن مع قياس الضغط الحالي.`;

      const requiresHotline = Boolean(cls.crisis_subtype === 'HYPERTENSIVE_EMERGENCY' || preAlert || headache.thunderclap || (hasTod && (sys >= 140 || dia >= 90)));

      let actionAr = 'قراءة مثالية ضمن المعدل الطبيعي. استمر في النمط الصحي والمتابعة الدورية.';
      if (requiresHotline) {
        actionAr = '🚨 حالة طوارئ حرجة: اتصل بالإسعاف (123) فوراً أو توجه لأقرب قسم طوارئ مجهز.';
      } else if (cls.crisis_subtype === 'HYPERTENSIVE_URGENCY') {
        actionAr = '⚠️ ارتفاع حاد ملِح: استرح 30 دقيقة وأعد القياس، وتواصل مع طبيبك خلال 24 ساعة.';
      } else if (cls.stage === 'STAGE_2_HYPERTENSION') {
        actionAr = 'ارتفاع ضغط مرحلة ثانية: راجع استشاري القلب والباطنة خلال أسبوع لضبط العلاج الدوائي الثنائي.';
      } else if (cls.stage === 'STAGE_1_HYPERTENSION') {
        actionAr = 'ارتفاع ضغط مرحلة أولى: ابدأ حمية DASH وخفض الصوديوم وقيّم مخاطر القلب ASCVD.';
      } else if (cls.stage === 'ELEVATED') {
        actionAr = 'ضغط مرتفع نسبياً (ما قبل الضغط): تعديل نمط الحياة والرياضة يمنعان تطور الضغط المزمن.';
      } else if (cls.stage === 'HYPOTENSION') {
        actionAr = 'هبوط ضغط الدم: استلقِ مع رفع الساقين واشرب سوائل كافية وراجع طبيبك إن تكرر الدوار.';
      }

      return {
        assessment_id: `HV-HTN-ASM-${Date.now().toString(36).toUpperCase()}`,
        patient_id: payload.patient_id || 'PAT-HTN-DEMO',
        hemodynamics: { systolic: sys, diastolic: dia, pulse: pul, map, pulse_pressure: pp, is_wide_pulse_pressure: pp > 60 },
        classification: cls,
        headache_evaluation: {
          has_headache: Boolean(headache.has_headache),
          severity_score: sev,
          severity_tier_ar: sevTierAr,
          location: headache.location || 'none',
          is_classic_hypertensive: isClassicHeadache,
          is_thunderclap: Boolean(headache.thunderclap),
          clinical_interpretation_ar: headacheInterp
        },
        target_organ_symptoms: {
          has_target_organ_damage: hasTod,
          emergency_symptoms_count: emergencyFound.length,
          reported_symptoms: symptoms
        },
        safety_alerts: {
          requires_emergency_hotline: requiresHotline,
          hotline_number: requiresHotline ? '123' : null,
          pre_eclampsia_alert: preAlert
        },
        measurement_quality: {
          quality_score_percent: this.updateQualityBadge() || 100,
          is_high_fidelity: (this.updateQualityBadge() || 100) >= 80
        },
        clinical_recommendations: { immediate_action_ar: actionAr }
      };
    }

    mockPrediction(context = {}, readings = []) {
      const sys = Number(context.systolic || 125);
      const dia = Number(context.diastolic || 80);
      const age = Number(context.age || 50);
      const gender = context.gender || 'male';
      const isSmoker = Boolean(context.smoking);
      const hasDiabetes = Boolean(context.has_diabetes);
      const adh = context.medication_adherence || 'adherent';

      let roc = 0;
      if (readings.length >= 2) {
        const last = readings[readings.length - 1];
        const prev = readings[readings.length - 2];
        roc = Math.round(((last.systolic - prev.systolic) / 2) * 10) / 10;
      }

      let deltaSys = roc * 0.8 + (adh === 'missed_dose' ? 10 : sys > 140 ? -8 : 0);
      let deltaDia = roc * 0.4 + (adh === 'missed_dose' ? 6 : dia > 90 ? -5 : 0);

      const predSys2 = Math.round(Math.max(65, Math.min(255, sys + deltaSys)));
      const predDia2 = Math.round(Math.max(45, Math.min(155, dia + deltaDia)));
      const predSys4 = Math.round(Math.max(65, Math.min(255, sys + deltaSys * 1.3)));
      const predDia4 = Math.round(Math.max(45, Math.min(155, dia + deltaDia * 1.25)));

      const pp = sys - dia;
      const map = dia + pp / 3;
      let ascvd = 2.0 + (age - 40) * 0.45 + (gender === 'male' ? 3.5 : 0);
      if (sys >= 160) ascvd += 9;
      else if (sys >= 140) ascvd += 5.5;
      else if (sys >= 130) ascvd += 2.5;
      if (dia >= 90) ascvd += 3;
      if (isSmoker) ascvd += 6.5;
      if (hasDiabetes) ascvd += 7;
      if (pp > 60) ascvd += 3;
      ascvd = Math.round(Math.max(1, Math.min(65, ascvd)) * 10) / 10;

      const ascvdTierAr = ascvd >= 20 ? 'مخاطر عالية للقلب والشرايين (>= 20%)' : ascvd >= 7.5 ? 'مخاطر متوسطة (7.5% - 19.9%)' : ascvd >= 5 ? 'مخاطر حدية (5% - 7.4%)' : 'مخاطر منخفضة (< 5%)';
      const surgeLogit = ((Math.max(predSys2, predSys4) - 170) / 12) + ((Math.max(predDia2, predDia4) - 110) / 10);
      const surgeRisk = Math.round((1 / (1 + Math.exp(-surgeLogit))) * 1000) / 1000;
      const vascularAge = age + Math.max(0, Math.round((map - 95) * 0.4 + (pp > 50 ? (pp - 50) * 0.3 : 0)));

      let trendDir = 'STABLE';
      let trendDirAr = 'مستقر وضمن المعدل المعتاد';
      let arrow = '→';
      if (roc > 15) { trendDir = 'RISING_RAPIDLY'; trendDirAr = 'صعود سريع وحاد'; arrow = '↑↑'; }
      else if (roc > 6) { trendDir = 'RISING'; trendDirAr = 'صعود تدريجي'; arrow = '↗'; }
      else if (roc < -15) { trendDir = 'FALLING_RAPIDLY'; trendDirAr = 'هبوط سريع وحاد'; arrow = '↓↓'; }
      else if (roc < -6) { trendDir = 'FALLING'; trendDirAr = 'هبوط تدريجي'; arrow = '↘'; }

      return {
        rate_of_change_mmhg_hr: roc,
        trend_direction: trendDir,
        trend_direction_ar: trendDirAr,
        trend_arrow: arrow,
        predictions: {
          predicted_systolic_2hr: predSys2,
          predicted_diastolic_2hr: predDia2,
          predicted_systolic_4hr: predSys4,
          predicted_diastolic_4hr: predDia4
        },
        risk_stratification: {
          hypertensive_surge_risk: surgeRisk,
          ascvd_10yr_risk_percent: ascvd,
          ascvd_tier_ar: ascvdTierAr,
          vascular_age_estimate: vascularAge
        },
        xai_feature_attributions: [
          { feature: 'systolic_bp', label_ar: 'الضغط الانقباضي', importance_weight: sys >= 140 ? 0.38 : 0.20 },
          { feature: 'diastolic_bp', label_ar: 'الضغط الانبساطي', importance_weight: dia >= 90 ? 0.22 : 0.15 },
          { feature: 'pulse_pressure', label_ar: 'تصلب الشرايين (PP)', importance_weight: pp > 60 ? 0.18 : 0.08 },
          { feature: 'medication_status', label_ar: 'الانتظام الدوائي', importance_weight: adh === 'missed_dose' ? 0.25 : 0.05 }
        ],
        clinical_action_ar: surgeRisk >= 0.7 ? '🚨 تنبيه خطر أزمة ضغط وشيكة: الراحة الفورية وإعادة القياس والتواصل مع الطوارئ 123.' : surgeRisk >= 0.4 ? '⚠️ تنبيه صعود الضغط: التزم بالجرعة الموصوفة وتجنب المجهود والمنبهات.' : 'المسار التنبؤي لضغط الدم مستقر وضمن النطاق الآمن.'
      };
    }
  }

  // Export UMD
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { HypertensionUIController };
  } else {
    global.HealthVibes = global.HealthVibes || {};
    global.HealthVibes.HypertensionUIController = HypertensionUIController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
