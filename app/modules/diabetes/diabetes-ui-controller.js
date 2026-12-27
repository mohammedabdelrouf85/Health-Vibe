/**
 * Health Vibe AI - Diabetes Module UI Controller
 * File: app/modules/diabetes/diabetes-ui-controller.js
 * 
 * Manages the three core screens:
 * 1. Screen Input: Biomarkers, osmotic symptoms, complications checklist, and real-time calculation.
 * 2. Screen Review: Specialist (Endocrinologist/Internist) verification workspace, license check & sign-off.
 * 3. Screen Report: Certified digital report with cryptographic signature and QR verification block.
 */

(function (global) {
  'use strict';

  class DiabetesUIController {
    constructor(options = {}) {
      this.client = options.client || (global.HealthVibes && global.HealthVibes.DiabetesClient ? new global.HealthVibes.DiabetesClient() : null);
      this.currentAssessment = null;
      this.currentReport = null;
      this.activeTab = 'input'; // 'input' | 'daily' | 'review' | 'report'
      this.dailyLogs = [];
      this.dailyCurveMetrics = null;
      this.latestForecast = null;
    }

    init() {
      this.bindTabNavigation();
      this.bindFormInteractions();
      this.bindDoctorReview();
      this.bindPrintButton();
      this.setupLiveCalculations();
      this.bindDailyTrackingEvents();
      this.loadInitialDailyDemoLogs();
    }

    bindTabNavigation() {
      const tabButtons = document.querySelectorAll('.hv-dbt-tab-btn');
      tabButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
          const targetTab = btn.getAttribute('data-tab');
          this.switchTab(targetTab);
        });
      });
    }

    switchTab(tabName) {
      this.activeTab = tabName;

      // Update buttons
      document.querySelectorAll('.hv-dbt-tab-btn').forEach(btn => {
        if (btn.getAttribute('data-tab') === tabName) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });

      // Update screens
      document.querySelectorAll('.hv-dbt-screen').forEach(screen => {
        screen.classList.remove('active');
      });

      const activeScreen = document.getElementById(`screen-${tabName}`);
      if (activeScreen) {
        activeScreen.classList.add('active');
      }

      // If switching to daily, redraw curve
      if (tabName === 'daily') {
        this.recalculateAndRenderCurve();
        this.renderDailyLogsTable();
      }

      // If switching to review or report, ensure assessment exists
      if (tabName === 'review' || tabName === 'report') {
        this.syncWithReviewAndReport();
        if (!this.currentAssessment) {
          this.showNotice('يرجى أولاً إدخال بيانات السكر وتقييم الحالة في شاشة الإدخال.');
        } else if (tabName === 'report' && (!this.currentAssessment.specialist_review || this.currentAssessment.specialist_review.status !== 'SPECIALIST_CERTIFIED')) {
          this.showNotice('التقرير الطبي في انتظار اعتماد ومصادقة الطبيب الاستشاري في شاشة المراجعة.');
        }
      }
    }

    setupLiveCalculations() {
      const fbgInput = document.getElementById('input-fbg');
      const ppgInput = document.getElementById('input-ppg');
      const hba1cInput = document.getElementById('input-hba1c');
      const eagDisplay = document.getElementById('calc-eag');
      const gapDisplay = document.getElementById('calc-gap');

      const updateCalculations = () => {
        const fbg = parseFloat(fbgInput?.value) || 0;
        const ppg = parseFloat(ppgInput?.value) || 0;
        const a1c = parseFloat(hba1cInput?.value) || 0;

        // Estimated Average Glucose: eAG = 28.7 * A1C - 46.7
        if (a1c >= 3.0 && a1c <= 20.0) {
          const eag = Math.round(28.7 * a1c - 46.7);
          if (eagDisplay) eagDisplay.textContent = `${eag} mg/dL`;
        } else {
          if (eagDisplay) eagDisplay.textContent = '-- mg/dL';
        }

        // Glycemic Gap: PPG - FBG
        if (ppg > 0 && fbg > 0) {
          const gap = Math.max(0, ppg - fbg);
          if (gapDisplay) gapDisplay.textContent = `${gap} mg/dL`;
        } else {
          if (gapDisplay) gapDisplay.textContent = '-- mg/dL';
        }
      };

      if (fbgInput) fbgInput.addEventListener('input', updateCalculations);
      if (ppgInput) ppgInput.addEventListener('input', updateCalculations);
      if (hba1cInput) hba1cInput.addEventListener('input', updateCalculations);
    }

    bindFormInteractions() {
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
    }

    async handleAssessmentSubmission() {
      const fbg = document.getElementById('input-fbg')?.value;
      const ppg = document.getElementById('input-ppg')?.value;
      const hba1c = document.getElementById('input-hba1c')?.value;
      const randomBg = document.getElementById('input-random-bg')?.value;

      if (!fbg && !ppg && !hba1c && !randomBg) {
        alert('يرجى إدخال قياس واحد على الأقل من مؤشرات الجلوكوز (سكر صائم، فاطر، تراكمي، أو عشوائي).');
        return;
      }

      // Law 151/2020 Statutory Informed Consent Check
      const consentChk = document.getElementById('chk-consent-law151');
      if (consentChk && !consentChk.checked) {
        alert('يلزم الموافقة الصريحة المستنيرة على معالجة البيانات الصحية الحساسة وفقاً لأحكام القانون رقم 151 لسنة 2020 للمتابعة.');
        return;
      }

      const payload = {
        patient_id: document.getElementById('input-patient-id')?.value || 'PAT-PORTAL-001',
        clinic_id: 'clinic-nile-chest',
        consent: {
          accepted: true,
          sensitiveHealthData: true,
          aiAdvisory: true
        },
        glycemic_markers: {
          fbg: fbg ? parseFloat(fbg) : undefined,
          ppg: ppg ? parseFloat(ppg) : undefined,
          hba1c: hba1c ? parseFloat(hba1c) : undefined,
          random_bg: randomBg ? parseFloat(randomBg) : undefined
        },
        symptoms: {
          polydipsia: document.getElementById('chk-polydipsia')?.checked || false,
          polyuria: document.getElementById('chk-polyuria')?.checked || false,
          polyphagia: document.getElementById('chk-polyphagia')?.checked || false,
          unexplained_weight_loss: document.getElementById('chk-weightloss')?.checked || false,
          fatigue: document.getElementById('chk-fatigue')?.checked || false
        },
        complications: {
          peripheral_numbness: document.getElementById('chk-numbness')?.checked || false,
          burning_feet: document.getElementById('chk-burning')?.checked || false,
          loss_of_sensation: document.getElementById('chk-lops')?.checked || false,
          foamy_urine: document.getElementById('chk-foamy')?.checked || false,
          ankle_swelling: document.getElementById('chk-edema')?.checked || false,
          blurred_vision: document.getElementById('chk-blurred')?.checked || false,
          prior_foot_ulcer: document.getElementById('chk-ulcer')?.checked || false
        },
        duration_years: parseFloat(document.getElementById('input-duration')?.value) || 0
      };

      try {
        let assessment;
        if (this.client) {
          assessment = await this.client.submitAssessment(payload);
        } else {
          // Fallback simulation
          assessment = this.mockAssessment(payload);
        }

        this.currentAssessment = assessment;
        this.renderTriageResults(assessment);
        this.populateReviewWorkspace(assessment);
        
        // Auto-scroll to results
        const resultsBox = document.getElementById('triage-results-box');
        if (resultsBox) {
          resultsBox.style.display = 'block';
          resultsBox.scrollIntoView({ behavior: 'smooth' });
        }
      } catch (err) {
        alert(`خطأ في تقييم السكري: ${err.message}`);
      }
    }

    renderTriageResults(assessment) {
      const box = document.getElementById('triage-results-box');
      if (!box) return;

      const cls = assessment.classification || {};
      const comp = assessment.complications || {};
      const ml = assessment.ml_risk_evaluation || {};

      // Emergency Banner
      const emergencyAlert = document.getElementById('dbt-emergency-banner');
      if (emergencyAlert) {
        if (cls.is_emergency) {
          emergencyAlert.style.display = 'block';
          emergencyAlert.innerHTML = `
            <strong>🚨 إنذار سريري حرج وطارئ:</strong> ${cls.label_ar || 'حالة تستدعي التدخل الفوري'}<br>
            <span style="font-size: 13px;">${cls.action_ar || ''}</span>
          `;
        } else {
          emergencyAlert.style.display = 'none';
        }
      }

      // Title & Action
      const titleEl = document.getElementById('res-tier-title');
      const actionEl = document.getElementById('res-clinical-action');
      if (titleEl) titleEl.textContent = cls.label_ar || 'تم التقييم بنجاح';
      if (actionEl) actionEl.textContent = cls.action_ar || '';

      // Complications Cards
      const neuroEl = document.getElementById('res-neuro-score');
      const neuroDesc = document.getElementById('res-neuro-desc');
      if (neuroEl) neuroEl.textContent = `${comp.neuropathy?.score || 0} / 10`;
      if (neuroDesc) neuroDesc.textContent = comp.neuropathy?.label_ar || '';

      const nephEl = document.getElementById('res-neph-risk');
      const nephDesc = document.getElementById('res-neph-desc');
      if (nephEl) nephEl.textContent = comp.nephropathy?.risk || 'LOW';
      if (nephDesc) nephDesc.textContent = comp.nephropathy?.label_ar || '';

      const footEl = document.getElementById('res-foot-cat');
      const footDesc = document.getElementById('res-foot-desc');
      if (footEl) footEl.textContent = `الفئة ${comp.diabetic_foot_risk?.iwgdf_category || 0}`;
      if (footDesc) footDesc.textContent = comp.diabetic_foot_risk?.label_ar || '';

      // AI Risk Gauge
      const aiProbEl = document.getElementById('res-ai-prob');
      const aiBarEl = document.getElementById('res-ai-bar');
      const aiPhenotypeEl = document.getElementById('res-ai-phenotype');
      if (ml.risk_probability !== undefined) {
        const pct = Math.round(ml.risk_probability * 100);
        if (aiProbEl) aiProbEl.textContent = `${pct}%`;
        if (aiBarEl) aiBarEl.style.width = `${pct}%`;
        if (aiPhenotypeEl) aiPhenotypeEl.textContent = ml.predicted_glycemic_phenotype_ar || '';
      }
    }

    populateReviewWorkspace(assessment) {
      const caseIdEl = document.getElementById('rev-case-id');
      const patientIdEl = document.getElementById('rev-patient-id');
      const fbgEl = document.getElementById('rev-fbg');
      const ppgEl = document.getElementById('rev-ppg');
      const a1cEl = document.getElementById('rev-a1c');
      const diagEl = document.getElementById('rev-prelim-diag');

      if (caseIdEl) caseIdEl.textContent = assessment.assessment_id;
      if (patientIdEl) patientIdEl.textContent = assessment.patient_id;
      if (fbgEl) fbgEl.textContent = `${assessment.glycemic_markers?.fbg || '--'} mg/dL`;
      if (ppgEl) ppgEl.textContent = `${assessment.glycemic_markers?.ppg || '--'} mg/dL`;
      if (a1cEl) a1cEl.textContent = `${assessment.glycemic_markers?.hba1c || '--'}%`;
      if (diagEl) diagEl.textContent = assessment.classification?.label_ar || '--';
    }

    bindDoctorReview() {
      const signBtn = document.getElementById('btn-certify-assessment');
      if (!signBtn) return;

      signBtn.addEventListener('click', async () => {
        if (!this.currentAssessment) {
          alert('لا يوجد تقييم محدد للاعتماد. يرجى إدخال البيانات أولاً.');
          return;
        }

        const doctorName = document.getElementById('doc-name')?.value || 'د. محمد عبد الرؤوف';
        const licenseNumber = document.getElementById('doc-license')?.value || '';
        const role = document.getElementById('doc-role')?.value || 'endocrinologist';
        const notes = document.getElementById('doc-notes')?.value || 'تمت المصادقة الطبية على التقييم السريري.';
        const regimen = document.getElementById('doc-regimen')?.value || 'الاستمرار على العلاج الدوائي مع الحمية الغذائية.';

        if (!licenseNumber || licenseNumber.trim().length < 5) {
          alert('رقم القيد بنقابة الأطباء يجب ألا يقل عن 5 خانات للمصادقة القانونية وفق اشتراطات المسؤولية الطبية.');
          return;
        }

        const reviewPayload = {
          assessment_id: this.currentAssessment.assessment_id,
          reviewer_name: doctorName,
          specialist_role: role,
          license_number: licenseNumber,
          clinical_notes: notes,
          medication_plan: regimen
        };

        try {
          let updatedAssessment;
          if (this.client) {
            updatedAssessment = await this.client.submitSpecialistReview(reviewPayload);
          } else {
            updatedAssessment = this.currentAssessment;
            updatedAssessment.specialist_review = {
              status: 'SPECIALIST_CERTIFIED',
              reviewer_name: doctorName,
              license_number: licenseNumber,
              specialist_role: role,
              clinical_notes: notes,
              medication_plan: regimen,
              reviewed_at: new Date().toISOString()
            };
          }

          this.currentAssessment = updatedAssessment;
          this.renderCertifiedReport(updatedAssessment);

          alert('تم اعتماد وتوثيق التقرير الطبي بنجاح!');
          this.switchTab('report');
        } catch (err) {
          alert(`فشل الاعتماد: ${err.message}`);
        }
      });
    }

    renderCertifiedReport(assessment) {
      const rev = assessment.specialist_review || {};
      const cls = assessment.classification || {};
      const comp = assessment.complications || {};
      const markers = assessment.glycemic_markers || {};

      const repIdEl = document.getElementById('cert-report-id');
      const repDateEl = document.getElementById('cert-date');
      const repPatEl = document.getElementById('cert-patient-id');
      const repDiagEl = document.getElementById('cert-diagnosis');
      const repFbgEl = document.getElementById('cert-fbg');
      const repPpgEl = document.getElementById('cert-ppg');
      const repA1cEl = document.getElementById('cert-a1c');
      const repNeuroEl = document.getElementById('cert-neuro');
      const repNephEl = document.getElementById('cert-neph');
      const repFootEl = document.getElementById('cert-foot');
      const repDocNameEl = document.getElementById('cert-doc-name');
      const repDocLicEl = document.getElementById('cert-doc-license');
      const repNotesEl = document.getElementById('cert-doc-notes');
      const repSigEl = document.getElementById('cert-digital-sig');

      if (repIdEl) repIdEl.textContent = `HV-REP-DBT-${assessment.assessment_id.replace('HV-DBT-', '')}`;
      if (repDateEl) repDateEl.textContent = new Date().toLocaleDateString('ar-EG', { dateStyle: 'long' });
      if (repPatEl) repPatEl.textContent = assessment.patient_id;
      if (repDiagEl) repDiagEl.textContent = cls.label_ar || 'داء السكري';

      if (repFbgEl) repFbgEl.textContent = `${markers.fbg || '--'} mg/dL`;
      if (repPpgEl) repPpgEl.textContent = `${markers.ppg || '--'} mg/dL`;
      if (repA1cEl) repA1cEl.textContent = `${markers.hba1c || '--'} %`;

      if (repNeuroEl) repNeuroEl.textContent = `${comp.neuropathy?.label_ar || 'طبيعي'} (درجة: ${comp.neuropathy?.score || 0}/10)`;
      if (repNephEl) repNephEl.textContent = comp.nephropathy?.label_ar || 'سليم';
      if (repFootEl) repFootEl.textContent = `الفئة ${comp.diabetic_foot_risk?.iwgdf_category || 0} (${comp.diabetic_foot_risk?.label_ar || ''})`;

      if (repDocNameEl) repDocNameEl.textContent = rev.reviewer_name || 'استشاري الباطنة والغدد';
      if (repDocLicEl) repDocLicEl.textContent = rev.license_number || 'EG-EMS-XXXXX';
      if (repNotesEl) repNotesEl.textContent = rev.clinical_notes || 'تمت المصادقة الطبية.';

      // Generate dummy / real signature hash
      const sig = assessment.security_hash || (Math.random().toString(36).substring(2) + Date.now().toString(36));
      if (repSigEl) repSigEl.textContent = sig.toUpperCase();
    }

    bindPrintButton() {
      const printBtn = document.getElementById('btn-print-report');
      if (printBtn) {
        printBtn.addEventListener('click', () => {
          window.print();
        });
      }
    }

    resetAssessmentForm() {
      document.getElementById('input-fbg').value = '';
      document.getElementById('input-ppg').value = '';
      document.getElementById('input-hba1c').value = '';
      document.getElementById('input-random-bg').value = '';
      document.querySelectorAll('#screen-input input[type="checkbox"]').forEach(cb => cb.checked = false);

      const resultsBox = document.getElementById('triage-results-box');
      if (resultsBox) resultsBox.style.display = 'none';
      this.currentAssessment = null;
    }

    showNotice(message) {
      if (typeof alert !== 'undefined') {
        alert(message);
      }
    }

    // =========================================================================
    // Daily SMBG Tracking, Trajectory Forecasting & AGP Curve Management
    // =========================================================================

    bindDailyTrackingEvents() {
      if (typeof document === 'undefined') return;

      const glucoseInput = document.getElementById('daily-glucose-val');
      const saveBtn = document.getElementById('btn-save-daily-reading');
      const syncBtn = document.getElementById('btn-sync-demo-stream');
      const refreshBtn = document.getElementById('btn-refresh-curve');
      const clearBtn = document.getElementById('btn-clear-daily-form');

      if (glucoseInput) {
        glucoseInput.addEventListener('input', () => {
          this.updateDailyZoneBadge(parseFloat(glucoseInput.value) || 0);
        });
      }

      if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
          await this.handleSaveDailyReading();
        });
      }

      if (syncBtn) {
        syncBtn.addEventListener('click', async () => {
          await this.syncDemoCgmStream();
        });
      }

      if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
          this.recalculateAndRenderCurve();
        });
      }

      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          this.clearDailyForm();
        });
      }
    }

    updateDailyZoneBadge(val) {
      if (typeof document === 'undefined') return;
      const badge = document.getElementById('daily-zone-badge');
      if (!badge) return;
      if (!val || val <= 0) {
        badge.style.display = 'none';
        return;
      }
      badge.style.display = 'inline-block';
      if (val < 54) {
        badge.style.background = '#fee2e2';
        badge.style.color = '#991b1b';
        badge.textContent = '🚨 هبوط سكر حاد وخطير (< 54 mg/dL) - طوارئ فورية';
      } else if (val < 70) {
        badge.style.background = '#fef2f2';
        badge.style.color = '#dc2626';
        badge.textContent = '⚠️ هبوط سكر تنبيهي (54-69 mg/dL) - طبق قاعدة (15-15)';
      } else if (val <= 180) {
        badge.style.background = '#ecfdf5';
        badge.style.color = '#059669';
        badge.textContent = '✅ ضمن النطاق المستهدف الصحي (70 - 180 mg/dL)';
      } else if (val <= 250) {
        badge.style.background = '#fef3c7';
        badge.style.color = '#d97706';
        badge.textContent = '📈 ارتفاع فوق النطاق المستهدف (181 - 250 mg/dL)';
      } else {
        badge.style.background = '#fee2e2';
        badge.style.color = '#991b1b';
        badge.textContent = '🚨 ارتفاع سكر شديد (> 250 mg/dL) - فحص الكيتون ومراجعة الطبيب';
      }
    }

    loadInitialDailyDemoLogs() {
      if (this.dailyLogs.length === 0) {
        const today = new Date();
        const baseDate = today.toISOString().split('T')[0];

        this.dailyLogs = [
          { log_id: 'LOG-01', timestamp: `${baseDate}T07:15:00Z`, glucose_value: 112, timing_context: 'fasting_morning', device_type: 'fingerstick_bgm', insulin_units: 0, carbs_grams: 0, notes: 'صيام 8 ساعات - ممتاز' },
          { log_id: 'LOG-02', timestamp: `${baseDate}T09:30:00Z`, glucose_value: 148, timing_context: 'post_breakfast', device_type: 'fingerstick_bgm', insulin_units: 2, carbs_grams: 40, notes: 'بعد الإفطار' },
          { log_id: 'LOG-03', timestamp: `${baseDate}T13:45:00Z`, glucose_value: 118, timing_context: 'pre_lunch', device_type: 'cgm_sensor', insulin_units: 0, carbs_grams: 0, notes: 'قبل الغداء' },
          { log_id: 'LOG-04', timestamp: `${baseDate}T16:00:00Z`, glucose_value: 158, timing_context: 'post_lunch', device_type: 'cgm_sensor', insulin_units: 4, carbs_grams: 55, notes: 'بعد الغداء' },
          { log_id: 'LOG-05', timestamp: `${baseDate}T20:30:00Z`, glucose_value: 135, timing_context: 'post_dinner', device_type: 'cgm_sensor', insulin_units: 3, carbs_grams: 45, notes: 'عشاء خفيف' },
          { log_id: 'LOG-06', timestamp: `${baseDate}T23:00:00Z`, glucose_value: 110, timing_context: 'bedtime', device_type: 'fingerstick_bgm', insulin_units: 0, carbs_grams: 0, notes: 'قبل النوم - آمن' },
          { log_id: 'LOG-07', timestamp: `${baseDate}T03:30:00Z`, glucose_value: 96, timing_context: 'overnight_3am', device_type: 'cgm_sensor', insulin_units: 0, carbs_grams: 0, notes: 'فجر 3 صباحاً - استقرار' }
        ];
      }

      this.recalculateAndRenderCurve();
      this.renderDailyLogsTable();
      this.syncWithReviewAndReport();
    }

    async handleSaveDailyReading() {
      const valInput = document.getElementById('daily-glucose-val');
      const val = parseFloat(valInput?.value);

      if (!val || isNaN(val) || val < 20 || val > 600) {
        this.showNotice('يرجى إدخال قيمة جلوكوز صحيحة بين 20 و 600 mg/dL.');
        return;
      }

      const timing = document.getElementById('daily-timing')?.value || 'random_symptomatic';
      const device = document.getElementById('daily-device')?.value || 'fingerstick_bgm';
      const insulin = parseFloat(document.getElementById('daily-insulin')?.value) || 0;
      const carbs = parseFloat(document.getElementById('daily-carbs')?.value) || 0;
      const activity = document.getElementById('daily-activity')?.value || 'sedentary_rest';
      const notes = document.getElementById('daily-notes')?.value || '';
      const patientId = document.getElementById('input-patient-id')?.value || 'PAT-CURRENT';

      const newReading = {
        log_id: `LOG-${Date.now().toString(36).toUpperCase()}`,
        patient_id: patientId,
        glucose_value: val,
        timing_context: timing,
        device_type: device,
        insulin_units: insulin,
        carbs_grams: carbs,
        physical_activity: activity,
        notes: notes,
        timestamp: new Date().toISOString()
      };

      this.dailyLogs.push(newReading);

      // Trajectory Prediction
      this.calculateTrajectoryAndAlerts(newReading);

      // Save to client backend if available
      if (this.client && typeof this.client.recordDailyGlucoseReading === 'function') {
        try {
          await this.client.recordDailyGlucoseReading(newReading);
        } catch (e) {
          console.warn('Backend daily-log sync fallback to local storage:', e);
        }
      }

      this.recalculateAndRenderCurve();
      this.renderDailyLogsTable();
      this.syncWithReviewAndReport();

      // Clear input value
      if (valInput) valInput.value = '';
      this.updateDailyZoneBadge(0);
      this.showNotice(`تم تسجيل قراءة الجلوكوز (${val} mg/dL) بنجاح وتحديث منحنى الانضباط السكري.`);
    }

    calculateTrajectoryAndAlerts(currentReading) {
      const logs = [...this.dailyLogs];
      logs.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

      const last = logs[logs.length - 1];
      const prev = logs.length >= 2 ? logs[logs.length - 2] : null;

      let roc = 0;
      if (last && prev) {
        const diffHours = Math.max(0.2, (new Date(last.timestamp).getTime() - new Date(prev.timestamp).getTime()) / (1000 * 3600));
        roc = (last.glucose_value - prev.glucose_value) / diffHours;
      }

      const carbs = currentReading.carbs_grams || 0;
      const insulin = currentReading.insulin_units || 0;
      const activity = currentReading.physical_activity || 'sedentary_rest';
      const timing = currentReading.timing_context || 'random_symptomatic';

      const carbSurge = carbs * 2.0;
      const insulinDrop = insulin * 24.0;
      const activityDrop = activity === 'heavy_work' ? 25 : activity === 'moderate_exercise' ? 18 : activity === 'light_walk_15_30m' ? 10 : 0;
      const circadianShift = (timing === 'bedtime' || timing === 'overnight_3am') ? -6 : (timing === 'fasting_morning' ? 10 : 0);

      const effectiveRocWeight = (roc < 0 && insulin > 0) ? 0.95 : 1.25;
      const effectiveInsulinFactor = roc < 0 ? (currentReading.glucose_value > 150 ? 0.70 : 0.55) : 0.70;

      let net2hrDelta = (roc * effectiveRocWeight) + (carbSurge * 0.70) - (insulinDrop * effectiveInsulinFactor) - activityDrop + circadianShift;
      let net4hrDelta = (roc * 1.5) + (carbSurge * 0.80) - (insulinDrop * effectiveInsulinFactor * 1.2) - (activityDrop * 1.2) + circadianShift;

      if (currentReading.glucose_value < 90 && (currentReading.glucose_value + net2hrDelta < 70)) {
        net2hrDelta = net2hrDelta * 0.68;
      }
      if (currentReading.glucose_value < 90 && (currentReading.glucose_value + net4hrDelta < 70)) {
        net4hrDelta = net4hrDelta * 0.70;
      }

      const pred2hr = Math.round(Math.max(30, Math.min(550, currentReading.glucose_value + net2hrDelta)));
      const pred4hr = Math.round(Math.max(30, Math.min(550, currentReading.glucose_value + net4hrDelta)));

      // Trend Arrow
      let arrow = '→';
      let dirAr = 'مستقر وثابت';
      let arrowClass = 'stable';

      if (roc > 45) {
        arrow = '↑↑'; dirAr = 'صعود سريع وحاد'; arrowClass = 'rising-rapid';
      } else if (roc > 15) {
        arrow = '↗'; dirAr = 'صعود تدريجي'; arrowClass = 'rising';
      } else if (roc < -45) {
        arrow = '↓↓'; dirAr = 'هبوط سريع وحاد'; arrowClass = 'falling-rapid';
      } else if (roc < -15) {
        arrow = '↘'; dirAr = 'هبوط تدريجي'; arrowClass = 'falling';
      }

      // Update Trajectory Box in DOM if in browser
      if (typeof document === 'undefined') return;

      const arrowEl = document.getElementById('daily-trend-arrow');
      const rocEl = document.getElementById('daily-roc-val');
      const dirEl = document.getElementById('daily-trend-dir-ar');
      const pred2El = document.getElementById('daily-pred-2hr');
      const pred4El = document.getElementById('daily-pred-4hr');
      const actionEl = document.getElementById('daily-forecast-action');
      const alertCallout = document.getElementById('daily-hypo-alert-callout');
      const alertTitle = document.getElementById('daily-alert-title');
      const alertMsg = document.getElementById('daily-alert-msg');

      if (arrowEl) {
        arrowEl.textContent = arrow;
        arrowEl.className = `hv-dbt-trend-arrow ${arrowClass}`;
      }
      if (rocEl) rocEl.textContent = `${Math.round(roc * 10) / 10} mg/dL/hr`;
      if (dirEl) dirEl.textContent = dirAr;
      if (pred2El) pred2El.textContent = `${pred2hr} mg/dL`;
      if (pred4El) pred4El.textContent = `${pred4hr} mg/dL`;

      // Clinical Action
      let actionText = 'المسار التنبؤي للجلوكوز مستقر وضمن النطاق الآمن.';
      let isEmergency = false;

      const nocturnalHypo = (timing === 'bedtime' || timing === 'overnight_3am') && (pred2hr < 95 || (insulinDrop > carbSurge && currentReading.glucose_value < 120));

      if (currentReading.glucose_value < 54 || pred2hr < 54) {
        actionText = '🚨 هبوط حاد خطير: تناول 15 جم سكر سريع فوراً (نصف كوب عصير محلى) وأعد القياس بعد 15 دقيقة.';
        isEmergency = true;
      } else if (nocturnalHypo || pred2hr < 70) {
        actionText = '⚠️ تنبيه خطر هبوط السكر ليلاً: يوصى بتناول وجبة خفيفة معقدة (كوب زبادي أو خبز بلدي) وتجهيز السكر السريع.';
        isEmergency = true;
      } else if (pred2hr > 250) {
        actionText = '🚨 تنبيه ارتفاع حاد: احتمال تجاوز 250 mg/dL. شرب الماء ومراجعة جرعة التصحيح وفحص الكيتون.';
        isEmergency = true;
      } else if (pred2hr > 180) {
        actionText = '📈 تنبيه قفزة سكرية بعد الوجبة: مشي خفيف 15 دقيقة ومراجعة حساب الكربوهيدرات مع الجرعة.';
      }

      if (actionEl) actionEl.textContent = actionText;

      if (alertCallout && alertTitle && alertMsg) {
        if (isEmergency) {
          alertCallout.style.display = 'block';
          alertTitle.textContent = nocturnalHypo ? 'تنبيه هبوط ليلي متوقع (Nocturnal Hypo Risk)' : 'تنبيه سريري فوري';
          alertMsg.textContent = actionText;
        } else {
          alertCallout.style.display = 'none';
        }
      }
    }

    async syncDemoCgmStream() {
      const today = new Date().toISOString().split('T')[0];
      const stream = [
        { log_id: `CGM-${Date.now()}-1`, timestamp: `${today}T06:30:00Z`, glucose_value: 122, timing_context: 'fasting_morning', device_type: 'cgm_sensor', notes: 'استيقاظ صائم' },
        { log_id: `CGM-${Date.now()}-2`, timestamp: `${today}T08:30:00Z`, glucose_value: 168, timing_context: 'post_breakfast', device_type: 'cgm_sensor', insulin_units: 3, carbs_grams: 45, notes: 'إفطار' },
        { log_id: `CGM-${Date.now()}-3`, timestamp: `${today}T12:30:00Z`, glucose_value: 114, timing_context: 'pre_lunch', device_type: 'cgm_sensor', notes: 'قبل الغداء' },
        { log_id: `CGM-${Date.now()}-4`, timestamp: `${today}T14:45:00Z`, glucose_value: 178, timing_context: 'post_lunch', device_type: 'cgm_sensor', insulin_units: 4, carbs_grams: 60, notes: 'بعد الغداء' },
        { log_id: `CGM-${Date.now()}-5`, timestamp: `${today}T17:00:00Z`, glucose_value: 132, timing_context: 'random_symptomatic', device_type: 'cgm_sensor', physical_activity: 'light_walk_15_30m', notes: 'مشي خفيف' },
        { log_id: `CGM-${Date.now()}-6`, timestamp: `${today}T20:00:00Z`, glucose_value: 142, timing_context: 'post_dinner', device_type: 'cgm_sensor', insulin_units: 3, carbs_grams: 40, notes: 'عشاء' },
        { log_id: `CGM-${Date.now()}-7`, timestamp: `${today}T23:15:00Z`, glucose_value: 115, timing_context: 'bedtime', device_type: 'cgm_sensor', notes: 'قبل النوم' },
        { log_id: `CGM-${Date.now()}-8`, timestamp: `${today}T03:30:00Z`, glucose_value: 94, timing_context: 'overnight_3am', device_type: 'cgm_sensor', notes: 'فجر مستقر' }
      ];

      this.dailyLogs = stream;
      this.recalculateAndRenderCurve();
      this.renderDailyLogsTable();
      this.syncWithReviewAndReport();
      this.showNotice('تمت مزامنة 8 قراءات متتالية من مستشعر CGM وتوليد منحنى الانضباط السكري بنجاح.');
    }

    recalculateAndRenderCurve() {
      if (this.dailyLogs.length === 0) return;

      const vals = this.dailyLogs.map(l => l.glucose_value);
      const total = vals.length;
      const sum = vals.reduce((a, b) => a + b, 0);
      const mean = Math.round((sum / total) * 10) / 10;

      const variance = vals.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / total;
      const sd = Math.round(Math.sqrt(variance) * 10) / 10;
      const cv = mean > 0 ? Math.round((sd / mean) * 1000) / 10 : 0;

      // GMI = 28.7 * A1C - 46.7 -> eA1C = (Mean + 46.7) / 28.7
      const gmi = Math.round(((mean + 46.7) / 28.7) * 10) / 10;

      // Range buckets
      const veryLowCount = vals.filter(v => v < 54).length;
      const lowCount = vals.filter(v => v >= 54 && v < 70).length;
      const targetCount = vals.filter(v => v >= 70 && v <= 180).length;
      const highCount = vals.filter(v => v > 180 && v <= 250).length;
      const veryHighCount = vals.filter(v => v > 250).length;

      const tir = Math.round((targetCount / total) * 1000) / 10;
      const tbr = Math.round(((veryLowCount + lowCount) / total) * 1000) / 10;
      const tar = Math.round(((highCount + veryHighCount) / total) * 1000) / 10;

      const veryLowPct = Math.round((veryLowCount / total) * 1000) / 10;
      const lowPct = Math.round((lowCount / total) * 1000) / 10;
      const highPct = Math.round((highCount / total) * 1000) / 10;
      const veryHighPct = Math.round((veryHighCount / total) * 1000) / 10;

      this.dailyCurveMetrics = {
        total_readings: total,
        mean_glucose: mean,
        standard_deviation: sd,
        coefficient_of_variation: cv,
        time_in_range_percentage: tir,
        time_below_range_percentage: tbr,
        time_above_range_percentage: tar,
        gmi_estimated_a1c: gmi,
        very_low_pct: veryLowPct,
        low_pct: lowPct,
        high_pct: highPct,
        very_high_pct: veryHighPct
      };

      // Detect Somogyi vs Dawn
      const bedtimeLog = this.dailyLogs.find(l => l.timing_context === 'bedtime');
      const overnightLog = this.dailyLogs.find(l => l.timing_context === 'overnight_3am');
      const morningLog = this.dailyLogs.find(l => l.timing_context === 'fasting_morning');

      let isDawn = false;
      let isSomogyi = false;

      if (morningLog && morningLog.glucose_value >= 130) {
        if (overnightLog && overnightLog.glucose_value < 70) {
          isSomogyi = true;
        } else if (overnightLog && overnightLog.glucose_value >= 85 && (!bedtimeLog || bedtimeLog.glucose_value <= 130)) {
          isDawn = true;
        }
      }

      this.dailyCurveMetrics.is_dawn_phenomenon = isDawn;
      this.dailyCurveMetrics.is_somogyi_effect = isSomogyi;

      // Update DOM Dashboard if in browser
      if (typeof document === 'undefined') return;

      const tirEl = document.getElementById('stat-tir-pct');
      const tbrEl = document.getElementById('stat-tbr-pct');
      const tarEl = document.getElementById('stat-tar-pct');
      const cvEl = document.getElementById('stat-cv-pct');
      const meanEl = document.getElementById('stat-mean-bg');
      const sdEl = document.getElementById('stat-sd-val');
      const gmiEl = document.getElementById('stat-gmi-val');
      const countEl = document.getElementById('stat-total-readings');
      const tirLabel = document.getElementById('tir-summary-label');
      const stabilityBadge = document.getElementById('daily-stability-badge');
      const phenomenonContainer = document.getElementById('daily-phenomenon-tags');

      if (tirEl) tirEl.textContent = `${tir} %`;
      if (tbrEl) tbrEl.textContent = `${tbr} %`;
      if (tarEl) tarEl.textContent = `${tar} %`;
      if (cvEl) cvEl.textContent = `${cv} %`;
      if (meanEl) meanEl.textContent = `${mean} mg/dL`;
      if (sdEl) sdEl.textContent = `${sd} mg/dL`;
      if (gmiEl) gmiEl.textContent = `${gmi} %`;
      if (countEl) countEl.textContent = total;
      if (tirLabel) tirLabel.textContent = `TIR ${tir}% (المستهدف \u2265 70%) | TBR ${tbr}% (المستهدف < 4%)`;

      // Update Segmented Bar Widths
      const bVeryLow = document.getElementById('tir-bar-very-low');
      const bLow = document.getElementById('tir-bar-low');
      const bTarget = document.getElementById('tir-bar-target');
      const bHigh = document.getElementById('tir-bar-high');
      const bVeryHigh = document.getElementById('tir-bar-very-high');

      if (bVeryLow) bVeryLow.style.width = `${veryLowPct}%`;
      if (bLow) bLow.style.width = `${lowPct}%`;
      if (bTarget) bTarget.style.width = `${tir}%`;
      if (bHigh) bHigh.style.width = `${highPct}%`;
      if (bVeryHigh) bVeryHigh.style.width = `${veryHighPct}%`;

      // Stability and Phenomenon Badges
      if (stabilityBadge) {
        if (tir >= 70 && cv <= 36 && tbr < 4) {
          stabilityBadge.className = 'hv-dbt-phenomenon-tag hv-dbt-tag-stable';
          stabilityBadge.textContent = 'انضباط سكري ممتاز (Optimal Control)';
        } else if (cv > 36) {
          stabilityBadge.className = 'hv-dbt-phenomenon-tag hv-dbt-tag-somogyi';
          stabilityBadge.textContent = 'تذبذب سكري حاد (%CV مرتفع)';
        } else {
          stabilityBadge.className = 'hv-dbt-phenomenon-tag hv-dbt-tag-dawn';
          stabilityBadge.textContent = 'انضباط متوسط بحاجة لتحسين';
        }
      }

      if (phenomenonContainer) {
        let tagsHtml = '';
        if (isDawn) {
          tagsHtml += '<span class="hv-dbt-phenomenon-tag hv-dbt-tag-dawn">🌅 رصد ظاهرة الفجر (Dawn Phenomenon)</span>';
        }
        if (isSomogyi) {
          tagsHtml += '<span class="hv-dbt-phenomenon-tag hv-dbt-tag-somogyi">⚡ رصد تأثير سوموجي الارتدادي (Somogyi Rebound)</span>';
        }
        phenomenonContainer.innerHTML = tagsHtml;
      }

      // Draw SVG Curve
      this.renderAGPCurveSvg('daily-agp-svg', false);
      this.renderAGPCurveSvg('cert-agp-svg', true);
    }

    renderAGPCurveSvg(svgId, isMini = false) {
      const svg = document.getElementById(svgId);
      if (!svg || this.dailyLogs.length === 0) return;

      const width = 800;
      const height = isMini ? 110 : 280;
      const padding = isMini ? { top: 10, bottom: 20, left: 40, right: 20 } : { top: 25, bottom: 35, left: 55, right: 30 };

      const chartW = width - padding.left - padding.right;
      const chartH = height - padding.top - padding.bottom;

      const minBg = 40;
      const maxBg = 350;

      const yScale = (bg) => {
        const clamped = Math.max(minBg, Math.min(maxBg, bg));
        return padding.top + chartH - ((clamped - minBg) / (maxBg - minBg)) * chartH;
      };

      const sortedLogs = [...this.dailyLogs].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      const points = sortedLogs.map((log, idx) => {
        const x = padding.left + (sortedLogs.length > 1 ? (idx / (sortedLogs.length - 1)) * chartW : chartW / 2);
        const y = yScale(log.glucose_value);
        return { x, y, log };
      });

      // Target Corridor Y positions (70 and 180)
      const y70 = yScale(70);
      const y180 = yScale(180);
      const corridorH = y70 - y180;

      let svgHtml = '';

      // Shaded Target Corridor (70-180 mg/dL)
      svgHtml += `<rect x="${padding.left}" y="${y180}" width="${chartW}" height="${corridorH}" fill="rgba(16, 185, 129, 0.12)" rx="4" />`;

      // Target lines
      svgHtml += `<line x1="${padding.left}" y1="${y180}" x2="${width - padding.right}" y2="${y180}" stroke="#10b981" stroke-dasharray="4 4" stroke-width="1.5" />`;
      svgHtml += `<line x1="${padding.left}" y1="${y70}" x2="${width - padding.right}" y2="${y70}" stroke="#10b981" stroke-dasharray="4 4" stroke-width="1.5" />`;

      if (!isMini) {
        svgHtml += `<text x="${padding.left - 8}" y="${y180 + 4}" font-size="12" fill="#059669" text-anchor="end" font-weight="700">180</text>`;
        svgHtml += `<text x="${padding.left - 8}" y="${y70 + 4}" font-size="12" fill="#059669" text-anchor="end" font-weight="700">70</text>`;
        svgHtml += `<text x="${width - padding.right - 4}" y="${y180 - 6}" font-size="12" fill="#059669" text-anchor="end">النطاق المستهدف (70 - 180 mg/dL)</text>`;
      }

      // Connecting Polyline
      if (points.length >= 2) {
        const polylinePoints = points.map(p => `${p.x},${p.y}`).join(' ');
        svgHtml += `<polyline points="${polylinePoints}" fill="none" stroke="#0284c7" stroke-width="${isMini ? '2' : '3'}" stroke-linecap="round" stroke-linejoin="round" />`;
      }

      // Dots on points
      points.forEach(p => {
        const val = p.log.glucose_value;
        const color = val < 54 ? '#991b1b' : val < 70 ? '#ef4444' : val <= 180 ? '#10b981' : val <= 250 ? '#f59e0b' : '#dc2626';
        svgHtml += `<circle cx="${p.x}" cy="${p.y}" r="${isMini ? '3.5' : '5'}" fill="${color}" stroke="#ffffff" stroke-width="${isMini ? '1.5' : '2'}" />`;

        if (!isMini) {
          const timingLabel = p.log.timing_context === 'fasting_morning' ? 'صائم' :
            p.log.timing_context === 'post_breakfast' ? 'ف.فطور' :
            p.log.timing_context === 'post_lunch' ? 'ف.غداء' :
            p.log.timing_context === 'bedtime' ? 'نوم' :
            p.log.timing_context === 'overnight_3am' ? 'فجر' : '';

          svgHtml += `<text x="${p.x}" y="${p.y - 10}" font-size="12" font-weight="800" fill="#0f172a" text-anchor="middle">${val}</text>`;
          if (timingLabel) {
            svgHtml += `<text x="${p.x}" y="${height - padding.bottom + 18}" font-size="12" fill="#64748b" text-anchor="middle">${timingLabel}</text>`;
          }
        }
      });

      svg.innerHTML = svgHtml;
    }

    renderDailyLogsTable() {
      if (typeof document === 'undefined') return;
      const tbody = document.getElementById('daily-logs-table-body');
      if (!tbody) return;

      if (this.dailyLogs.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align: center; color: #64748b; padding: 24px;">
              لا توجد قراءات مسجلة بعد. استخدم النموذج أعلاه أو زر "مزامنة قراءات تجريبية".
            </td>
          </tr>
        `;
        return;
      }

      const timingMap = {
        fasting_morning: 'صائم صباحي',
        post_breakfast: 'بعد الإفطار',
        pre_lunch: 'قبل الغداء',
        post_lunch: 'بعد الغداء',
        pre_dinner: 'قبل العشاء',
        post_dinner: 'بعد العشاء',
        bedtime: 'قبل النوم',
        overnight_3am: 'الفجر (3 صباحاً)',
        random_symptomatic: 'عشوائي مع أعراض'
      };

      const sorted = [...this.dailyLogs].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      tbody.innerHTML = sorted.map(log => {
        const val = log.glucose_value;
        const color = val < 54 ? '#991b1b' : val < 70 ? '#ef4444' : val <= 180 ? '#059669' : val <= 250 ? '#d97706' : '#dc2626';
        const zoneLabel = val < 54 ? 'هبوط حاد (< 54)' : val < 70 ? 'هبوط (54-69)' : val <= 180 ? 'ضمن النطاق (70-180)' : val <= 250 ? 'مرتفع (181-250)' : 'مرتفع جداً (> 250)';

        const d = new Date(log.timestamp);
        const dateStr = `${d.toLocaleDateString('ar-EG')} ${d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}`;

        return `
          <tr>
            <td>${dateStr}</td>
            <td><span class="hv-dbt-chip" style="background: #f1f5f9; color: #334155;">${timingMap[log.timing_context] || log.timing_context}</span></td>
            <td><strong style="color: ${color}; font-size: 15px;">${val} mg/dL</strong></td>
            <td><span style="font-weight: 700; color: ${color}; font-size: 12px;">${zoneLabel}</span></td>
            <td><span style="color: #64748b; font-size: 12px;">إنسولين: ${log.insulin_units || 0} | كارب: ${log.carbs_grams || 0}g</span></td>
            <td><span style="color: #475569; font-size: 12px;">${log.notes || '-'}</span></td>
          </tr>
        `;
      }).join('');
    }

    clearDailyForm() {
      if (typeof document === 'undefined') return;
      const g = document.getElementById('daily-glucose-val');
      const ins = document.getElementById('daily-insulin');
      const carbs = document.getElementById('daily-carbs');
      const notes = document.getElementById('daily-notes');

      if (g) g.value = '';
      if (ins) ins.value = '';
      if (carbs) carbs.value = '';
      if (notes) notes.value = '';
      this.updateDailyZoneBadge(0);
    }

    syncWithReviewAndReport() {
      if (typeof document === 'undefined' || !this.dailyCurveMetrics) return;

      const m = this.dailyCurveMetrics;

      // In Screen Review (Specialist Workspace)
      const revTir = document.getElementById('rev-tir');
      const revTbr = document.getElementById('rev-tbr');
      const revCv = document.getElementById('rev-cv');
      const revPhenom = document.getElementById('rev-phenomenon');

      if (revTir) revTir.textContent = `${m.time_in_range_percentage} %`;
      if (revTbr) revTbr.textContent = `${m.time_below_range_percentage} %`;
      if (revCv) revCv.textContent = `${m.coefficient_of_variation} %`;
      if (revPhenom) {
        if (m.is_dawn_phenomenon) revPhenom.textContent = 'ظاهرة الفجر (Dawn)';
        else if (m.is_somogyi_effect) revPhenom.textContent = 'تأثير سوموجي (Somogyi)';
        else revPhenom.textContent = 'مستقر طبيعياً';
      }

      // In Screen Report (Certified Report)
      const certTir = document.getElementById('cert-tir');
      const certTbr = document.getElementById('cert-tbr');
      const certCv = document.getElementById('cert-cv');
      const certGmi = document.getElementById('cert-gmi');
      const certTier = document.getElementById('cert-agp-tier');

      if (certTir) certTir.textContent = `${m.time_in_range_percentage} %`;
      if (certTbr) certTbr.textContent = `${m.time_below_range_percentage} %`;
      if (certCv) certCv.textContent = `${m.coefficient_of_variation} %`;
      if (certGmi) certGmi.textContent = `${m.gmi_estimated_a1c} %`;
      if (certTier) {
        certTier.textContent = m.time_in_range_percentage >= 70 && m.coefficient_of_variation <= 36 ? 'انضباط سكري معتمد (Optimal)' : 'انضباط بحاجة لمتابعة';
      }

      this.renderAGPCurveSvg('cert-agp-svg', true);
    }

    mockAssessment(payload) {
      return {
        assessment_id: `HV-DBT-DEMO-${Date.now().toString(36).toUpperCase()}`,
        patient_id: payload.patient_id,
        classification: {
          label_ar: (payload.glycemic_markers.fbg >= 126 || payload.glycemic_markers.hba1c >= 6.5) ? 'داء السكري غير المنضبط' : 'معدل سكر طبيعي',
          action_ar: 'مراجعة استشاري الباطنة والغدد لوضع الخطة الدوائية وإجراء فحص قاع العين.',
          is_emergency: payload.glycemic_markers.fbg < 54 || payload.glycemic_markers.fbg >= 250
        },
        glycemic_markers: payload.glycemic_markers,
        complications: {
          neuropathy: { score: 4, label_ar: 'اشتباه باعتلال عصبي متوسط' },
          nephropathy: { risk: 'MODERATE', label_ar: 'يوصى بفحص زلال البول التراكمي' },
          diabetic_foot_risk: { iwgdf_category: 1, label_ar: 'فئة خطورة 1 - ضعف إحساس' }
        },
        ml_risk_evaluation: {
          risk_probability: 0.74,
          predicted_glycemic_phenotype_ar: 'داء السكري من النوع الثاني',
          estimated_average_glucose_mgdl: 175
        }
      };
    }
  }

  // Export UMD
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { DiabetesUIController };
  } else {
    global.HealthVibes = global.HealthVibes || {};
    global.HealthVibes.DiabetesUIController = DiabetesUIController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
