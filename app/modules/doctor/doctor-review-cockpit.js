/**
 * Health Vibe AI - Doctor Clinical Review & Approval Cockpit
 * Benchmark: Rology (Unified Diagnostic & Verification Workstation)
 *
 * Implements a single-screen clinical review workspace displaying:
 * 1. Patient Demographics & Profile (بيانات المريض)
 * 2. Patient Medical History (التاريخ المرضي)
 * 3. Current Clinical Inputs & Vitals (المدخلات الحالية)
 * 4. AI Diagnostic Predictions & Confidence Score (مخرجات الـ AI ونسبة الثقة)
 * 5. Clinical Action Buttons:
 *    - Approve (اعتماد فوري)
 *    - Modify & Approve (تعديل ثم اعتماد)
 *    - Reject (رفض الحالة)
 *    - Request Follow-up (طلب متابعة سريرية)
 */

(function (global) {
  "use strict";

  // Prevent multiple executions if already loaded
  if (global.HealthVibes && global.HealthVibes.DoctorReviewCockpit) {
    return;
  }

  // Clinical helper utilities
  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function getOxygenValue(c) {
    const val = Number(c && (c.oxygenLevel ?? c.o2 ?? c.assessment?.oxygenLevel ?? c.assessment?.o2));
    return Number.isFinite(val) ? val : 0;
  }

  function deriveAiCondition(c, isEn) {
    if (c?.clinicalDiagnosis && c?.clinicalDiagnosis.trim()) {
      return c.clinicalDiagnosis.trim();
    }
    if (c?.suggestedDiagnosis && c?.suggestedDiagnosis.trim()) {
      return c.suggestedDiagnosis.trim();
    }
    if (c?.aiPrediction && c?.aiPrediction.trim()) {
      return c.aiPrediction.trim();
    }

    const o2 = getOxygenValue(c);
    const hasAsthma = Boolean(c?.asthma || c?.asthmaCopd || String(c?.asthmaCopd).includes("yes"));
    const cough = String(c?.coughLevel || c?.symptoms || "").toLowerCase();
    const temp = Number(c?.temperature) || 37.0;

    if (o2 > 0 && o2 < 92 && hasAsthma) {
      return isEn
        ? "Acute Bronchial Asthma Flare with Hypoxemia (Moderate-Severe)"
        : "نوبة ربو شعبي حادة مع نقص أكسجين (متوسطة إلى شديدة)";
    }
    if (temp >= 38.0 || cough.includes("severe") || cough.includes("شديد")) {
      return isEn
        ? "Acute Community-Acquired Lower Respiratory Infection (Suspected Pneumonia)"
        : "التهاب حاد بالجهاز التنفسي السفلي مكتسب مجتمعياً (اشتباه التهاب رئوي)";
    }
    if (hasAsthma) {
      return isEn
        ? "Bronchial Asthma Exacerbation (Mild to Moderate)"
        : "تفاقم حساسية صدرية وربو شعبي (خفيفة إلى متوسطة)";
    }
    return isEn
      ? "Acute Bronchitis & Reactive Airway Inflammation"
      : "التهاب شعبي حاد وتهيج بالقصبات الهوائية";
  }

  function deriveAiConfidence(c) {
    if (!c) return null;
    if (typeof c.modelConfidenceNumeric === "number" && Number.isFinite(c.modelConfidenceNumeric)) return c.modelConfidenceNumeric;
    if (typeof c?.aiConfidence === "number" && c.aiConfidence > 0) {
      return c.aiConfidence;
    }
    if (typeof c?.confidenceScore === "number" && c.confidenceScore > 0) {
      return c.confidenceScore;
    }
    if (typeof c?.confidence === "number" && c.confidence > 0) {
      const pct = c.confidence <= 1 ? c.confidence * 100 : c.confidence;
      return pct;
    }
    return null;
  }

  // Medicines are never suggested automatically: only the doctor writes them (#170).
  function getStandardCareProtocol(_conditionTitle, isEn, caseData = {}) {
    const core = global.HealthVibes?.RespiratoryCore;
    const draft = core ? core.analyzeCase({ ...caseData, mlAssessment: null }, []).recommendations : { ar: [], en: [] };
    return { medications: "", recommendations: (isEn ? draft.en : draft.ar).join("\n") };
  }

  /**
   * Main Render Function: Generates the Unified Single-Screen Rology Cockpit HTML
   */
  function renderRologyCockpit(c, isEn = false, options = {}) {
    if (!c) return "";

    const caseId = escapeHtml(c.id || "");
    const patientName = escapeHtml(c.name || c.patientName || c.nameEn || (isEn ? "Patient" : "المريض"));
    const age = escapeHtml(c.calculatedAge || c.age || c.patientAge || "--");
    const gender = ((c.gender || c.patientGender) === "female" || c.gender === "أنثى") ? (isEn ? "Female 👩" : "أنثى 👩") : ((c.gender || c.patientGender) === "male" || c.gender === "ذكر") ? (isEn ? "Male 👨" : "ذكر 👨") : (isEn ? "Not recorded" : "غير مسجل");
    const mrn = escapeHtml(c.mrn || (isEn ? "Not recorded" : "غير مسجل"));
    const phone = escapeHtml(c.phone || c.patientPhone || c.emergencyContact || (isEn ? "Not recorded" : "غير مسجل"));

    // Attending Physician details
    const doctorName = escapeHtml(c.attendingPhysicianName || c.assignedDoctorName || options.doctorName || (isEn ? "Not recorded" : "غير مسجل"));
    const doctorLicense = escapeHtml(c.attendingPhysicianLicense || c.assignedDoctorLicense || options.doctorLicense || (isEn ? "Not recorded" : "غير مسجل"));
    const doctorHospital = escapeHtml(c.attendingPhysicianHospital || c.assignedDoctorHospital || (isEn ? "Not recorded" : "غير مسجل"));

    // Triage & Priority
    const o2 = getOxygenValue(c);
    const priorityKey = String(c.priority || c.risk || "normal").toLowerCase();
    const isUrgent = priorityKey.includes("urgent") || priorityKey.includes("عاجل") || (o2 > 0 && o2 < 90);
    const isHigh = priorityKey.includes("high") || priorityKey.includes("عالية") || (o2 >= 90 && o2 < 93);
    const priorityBadgeClass = isUrgent ? "danger" : (isHigh ? "pending" : "ok");
    const priorityLabel = isUrgent ? (isEn ? "CRITICAL TRIAGE 🚨" : "فرز حرج جداً 🚨") : (isHigh ? (isEn ? "HIGH PRIORITY 🟠" : "أولوية عالية 🟠") : (isEn ? "ROUTINE 🟢" : "فرز اعتيادي 🟢"));

    // Vitals
    const heartRate = escapeHtml(c.heartRate || c.pulse || c.assessment?.extended?.heartRate || "--");
    const bp = escapeHtml((c.systolic && c.diastolic) ? `${c.systolic}/${c.diastolic}` : (c.systolicBp ? `${c.systolicBp}/${c.diastolicBp}` : "--"));
    const respRate = escapeHtml(c.respiratoryRate || "--");
    const temp = escapeHtml(c.temperature ? `${c.temperature}°C` : "--");
    const duration = escapeHtml(isEn ? (c.durationEn || c.duration || "Not recorded") : (c.duration || "غير مسجل"));
    const chiefComplaint = escapeHtml(c.chiefComplaint || c.patientNotes || c.symptoms || (isEn ? "Not recorded" : "غير مسجل"));

    // Medical History
    const hasAsthma = Boolean(c.asthma || c.asthmaCopd || String(c.asthmaCopd).includes("yes"));
    const hasHypertension = Boolean(c.hypertension || c.chronicHypertension);
    const hasDiabetes = Boolean(c.diabetes || c.diabetesType);
    const smoking = escapeHtml(c.smokingStatus || (c.smoker === true ? (isEn ? "Active smoker" : "مدخن حالي") : (isEn ? "Not recorded" : "غير مسجل")));
    const allergies = escapeHtml(c.allergies || c.drugAllergies || (isEn ? "Not recorded" : "غير مسجل"));
    const medications = escapeHtml(c.currentMedications || c.medications || (isEn ? "Not recorded" : "غير مسجل"));

    // AI Prediction & Confidence
    const aiCondition = deriveAiCondition(c, isEn);
    const aiConfidence = deriveAiConfidence(c);
    const confidenceColor = aiConfidence === null ? "#64748b" : (aiConfidence >= 88 ? "#10b981" : (aiConfidence >= 75 ? "#f59e0b" : "#ef4444"));

    // Standard Protocol
    const protocol = getStandardCareProtocol(aiCondition, isEn, c);

    return `
      <div class="rology-cockpit-container" id="rologyCockpitRoot" data-case-id="${caseId}">

        <!-- ================================================================= -->
        <!-- 1. PERSISTENT CLINICAL HEADER & PATIENT DEMOGRAPHICS              -->
        <!-- ================================================================= -->
        <header class="cockpit-patient-header">
          <div class="header-left">
            <div class="patient-avatar-box">🫁</div>
            <div class="patient-main-meta">
              <div class="title-row">
                <h3 class="patient-name">${patientName}</h3>
                <span class="pill ${priorityBadgeClass} priority-pill">${priorityLabel}</span>
                <span class="pill info mrn-pill">${mrn}</span>
              </div>
              <div class="sub-meta-row">
                <span class="meta-item"><strong>${isEn ? "Age/Sex" : "العمر/الجنس"}:</strong> ${age} ${isEn ? "yrs" : "سنة"} • ${gender}</span>
                <span class="meta-separator">•</span>
                <span class="meta-item"><strong>${isEn ? "Phone" : "الهاتف"}:</strong> <bdo dir="ltr">${phone}</bdo></span>
                <span class="meta-separator">•</span>
                <span class="meta-item doctor-linkage-badge">
                  <span>👨‍⚕️</span> <strong>${isEn ? "Attending Physician" : "الطبيب المعالج المعتمد"}:</strong>
                  <span class="doctor-name-tag">${doctorName} (${doctorLicense})</span>
                </span>
              </div>
            </div>
          </div>

          <div class="header-actions">
            <button type="button" class="btn-cockpit approve" onclick="HealthVibes.DoctorReviewCockpit.approveDirect('${caseId}')" title="${isEn ? 'Instant 1-Click Approval' : 'اعتماد سريري فوري للتقرير بنقرة واحدة'}">
              <span>✅</span>
              <span>${isEn ? "Approve" : "اعتماد فوري (Approve)"}</span>
            </button>
            <button type="button" class="btn-cockpit modify-approve" onclick="HealthVibes.DoctorReviewCockpit.openModifyAndApproveModal('${caseId}')" title="${isEn ? 'Edit Diagnosis & Regimen then Approve' : 'تعديل التشخيص والروشتة ثم الاعتماد'}">
              <span>✏️</span>
              <span>${isEn ? "Modify & Approve" : "تعديل ثم اعتماد (Modify & Approve)"}</span>
            </button>
            <button type="button" class="btn-cockpit reject" onclick="HealthVibes.DoctorReviewCockpit.openRejectCaseModal('${caseId}')" title="${isEn ? 'Reject case with clinical justification' : 'رفض الحالة وتوثيق السبب الطبي'}">
              <span>🚫</span>
              <span>${isEn ? "Reject" : "رفض (Reject)"}</span>
            </button>
            <button type="button" class="btn-cockpit request-followup" onclick="HealthVibes.DoctorReviewCockpit.openRequestFollowUpModal('${caseId}')" title="${isEn ? 'Request patient follow-up or test' : 'طلب متابعة سريرية أو فحوصات إضافية من المريض'}">
              <span>🔄</span>
              <span>${isEn ? "Request Follow-up" : "طلب متابعة (Request Follow-up)"}</span>
            </button>
          </div>
        </header>

        <!-- EMERGENCY CRITICAL SATURATION BANNER IF SpO2 < 90 -->
        ${(o2 > 0 && o2 < 90) ? `
          <div class="cockpit-emergency-banner">
            <span class="banner-icon">🚨</span>
            <div class="banner-text">
              <strong>${isEn ? 'CRITICAL HYPOXEMIA DETECTED (SpO2 ' + o2 + '%)' : 'تنبيه سريري عاجل: نقص أكسجين حاد (SpO2 ' + o2 + '%)'}</strong>
              <p>${isEn ? 'Oxygen saturation is below 90%. Immediate clinical intervention, oxygen therapy, or referral to emergency services (123) is urgently warranted.' : 'نسبة تشبع الأكسجين أقل من 90%. يوصى ببدء العلاج بالأكسجين فوراً أو توجيه الحالة عاجلاً لأقرب قسم طوارئ (123).'}</p>
            </div>
          </div>
        ` : ''}

        <!-- ================================================================= -->
        <!-- 2. UNIFIED SINGLE-SCREEN 2-COLUMN ERGONOMIC WORKSPACE             -->
        <!-- ================================================================= -->
        <main class="cockpit-unified-grid">

          <!-- ── COLUMN 1: PATIENT HISTORY & CURRENT CLINICAL INPUTS ── -->
          <div class="cockpit-col-inputs">

            <!-- CARD 1.1: MEDICAL HISTORY (التاريخ المرضي) -->
            <section class="cockpit-card history-card" id="cockpitSectionHistory">
              <div class="card-header">
                <div class="card-title-group">
                  <span class="card-icon">📜</span>
                  <h4>${isEn ? "Patient Medical History" : "التاريخ المرضي السريري"}</h4>
                </div>
                <span class="pill info" style="font-size: 11px;">${isEn ? "Baseline Profile" : "الملف السريري الأساسي"}</span>
              </div>

              <div class="history-content-grid">
                <div class="history-block">
                  <span class="block-label">${isEn ? "Chronic Conditions" : "الأمراض المزمنة"}:</span>
                  <div class="tags-row">
                    <span class="chip-condition ${hasAsthma ? 'active danger' : 'neutral'}">🫁 ${isEn ? "Asthma / COPD" : "حساسية صدرية / ربو"}</span>
                    <span class="chip-condition ${hasHypertension ? 'active danger' : 'neutral'}">🩸 ${isEn ? "Hypertension" : "ارتفاع ضغط الدم"}</span>
                    <span class="chip-condition ${hasDiabetes ? 'active danger' : 'neutral'}">🍬 ${isEn ? "Diabetes" : "داء السكري"}</span>
                  </div>
                </div>

                <div class="history-block">
                  <span class="block-label">${isEn ? "Smoking Status" : "التدخين"}:</span>
                  <span class="block-value">🚬 ${smoking}</span>
                </div>

                <div class="history-block allergy-block">
                  <span class="block-label">${isEn ? "Drug Allergies" : "الحساسية الدوائية"}:</span>
                  <span class="block-value allergy-val ${c.allergies || c.drugAllergies ? 'alert' : ''}">
                    ⚠️ ${allergies}
                  </span>
                </div>

                <div class="history-block">
                  <span class="block-label">${isEn ? "Active Maintenance Medications" : "الأدوية الحالية المستمرة"}:</span>
                  <span class="block-value">💊 ${medications}</span>
                </div>
              </div>
            </section>

            <!-- CARD 1.2: CURRENT INPUTS & VITALS (المدخلات الحالية) -->
            <section class="cockpit-card inputs-card" id="cockpitSectionInputs">
              <div class="card-header">
                <div class="card-title-group">
                  <span class="card-icon">🩺</span>
                  <h4>${isEn ? "Current Inputs & Clinical Vitals" : "المدخلات الحالية والمؤشرات الحيوية"}</h4>
                </div>
                <span class="pill ok" style="font-size: 11px;">${isEn ? "Live Vitals" : "مؤشرات حية"}</span>
              </div>

              <!-- VITALS TILES MATRIX -->
              <div class="vitals-matrix">
                <div class="vital-tile ${!o2 ? '' : o2 < 92 ? 'critical' : (o2 < 95 ? 'warning' : 'optimal')}">
                  <span class="vital-name">SpO2</span>
                  <strong class="vital-num">${o2 || '--'}%</strong>
                  <span class="vital-sub">${!o2 ? (isEn ? 'Not measured' : 'لم يُقَس') : o2 >= 95 ? (isEn ? 'Optimal' : 'طبيعي') : (o2 >= 92 ? (isEn ? 'Borderline' : 'حذر') : (isEn ? 'Hypoxemia 🚨' : 'نقص حاد 🚨'))}</span>
                </div>

                <div class="vital-tile">
                  <span class="vital-name">${isEn ? 'Heart Rate' : 'النبض'}</span>
                  <strong class="vital-num">${heartRate} <small>bpm</small></strong>
                  <span class="vital-sub"></span>
                </div>

                <div class="vital-tile">
                  <span class="vital-name">${isEn ? 'Blood Pressure' : 'ضغط الدم'}</span>
                  <strong class="vital-num">${bp} <small>mmHg</small></strong>
                  <span class="vital-sub"></span>
                </div>

                <div class="vital-tile">
                  <span class="vital-name">${isEn ? 'Resp Rate' : 'معدل التنفس'}</span>
                  <strong class="vital-num">${respRate} <small>/min</small></strong>
                  <span class="vital-sub"></span>
                </div>

                <div class="vital-tile">
                  <span class="vital-name">${isEn ? 'Temperature' : 'الحرارة'}</span>
                  <strong class="vital-num">${temp}</strong>
                  <span class="vital-sub"></span>
                </div>
              </div>

              <!-- CHIEF COMPLAINT & SYMPTOMS -->
              <div class="complaint-box">
                <div class="complaint-row">
                  <strong class="complaint-label">🗣️ ${isEn ? "Chief Complaint" : "الشكوى الرئيسية"}:</strong>
                  <span class="complaint-text">${chiefComplaint}</span>
                </div>
                <div class="complaint-meta">
                  <span>⏱️ <strong>${isEn ? "Duration" : "مدة الأعراض"}:</strong> ${duration}</span>
                  <span>🫁 <strong>${isEn ? "Dyspnea Severity" : "درجة صعوبة التنفس"}:</strong> ${escapeHtml(c.breathingDifficulty || (isEn ? "Not recorded" : "غير مسجل"))}</span>
                  <span>🌡️ <strong>${isEn ? "Cough Type" : "طبيعة السعال"}:</strong> ${escapeHtml(c.coughLevel || (isEn ? "Not recorded" : "غير مسجل"))}</span>
                </div>
              </div>

              <!-- ATTACHED RADIOLOGY & LAB IMAGES -->
              <div class="cockpit-attachments-preview">
                <div class="att-head">
                  <strong style="font-size: 13px; display: flex; align-items: center; gap: 6px;">
                    <span>📸</span> ${isEn ? "Radiology Scans & Diagnostics (X-Ray / CT)" : "الفحوصات والأشعة التشخيصية المرفقة"}
                  </strong>
                  
                </div>
                <p style="margin: 0; font-size: 12.5px; color: var(--muted);">${isEn ? "Chest X-Rays and lab files appear in the patient's medical files only when the patient uploads them." : "أي أشعة سينية أو تحاليل يرفعها المريض تظهر في ملفاته الطبية. لا توجد صور تجريبية هنا."}</p>
              </div>
            </section>

          </div>

          <!-- ── COLUMN 2: AI MODEL OUTPUTS & DECISION COCKPIT ── -->
          <div class="cockpit-col-decision">

            <!-- CARD 2.1: AI DIAGNOSTIC OUTPUTS & CONFIDENCE (مخرجات الـ AI ونسبة الثقة) -->
            <section class="cockpit-card ai-outputs-card" id="cockpitSectionAiOutputs">
              <div class="card-header">
                <div class="card-title-group">
                  <span class="card-icon">🤖</span>
                  <h4>${isEn ? "AI Model Outputs & Confidence Score" : "مخرجات الذكاء الاصطناعي ونسبة الثقة"}</h4>
                </div>
                <span class="pill ok" style="font-size: 11px;">${escapeHtml(c.model_version || c.modelVersion || (isEn ? "Rules" : "قواعد"))}</span>
              </div>

              <!-- PRIMARY AI DIAGNOSTIC PREDICTION BOX -->
              <div class="ai-prediction-box">
                <div class="pred-label">${isEn ? "Rule-based possibility, not a diagnosis" : "احتمال أولي من قواعد بسيطة، وليس تشخيصاً"}:</div>
                <div class="pred-title">🫁 ${escapeHtml(aiCondition)}</div>
              </div>

              <!-- AI CONFIDENCE GAUGE & METRIC -->
              ${aiConfidence !== null ? `<div class="ai-confidence-container">
                <div class="gauge-wrapper">
                  <svg class="confidence-circle" viewBox="0 0 100 100">
                    <circle class="circle-bg" cx="50" cy="50" r="40" />
                    <circle class="circle-progress" cx="50" cy="50" r="40" style="stroke-dashoffset: calc(251.2 - (251.2 * ${aiConfidence}) / 100); stroke: ${confidenceColor};" />
                  </svg>
                  <div class="gauge-center-text">
                    <span class="pct-num" style="color: ${confidenceColor};">${aiConfidence}%</span>
                    <span class="pct-sub">${isEn ? "Confidence" : "دقة النموذج"}</span>
                  </div>
                </div>

                <div class="confidence-details">
                  <div class="conf-badge-row">
                    <span class="pill ok" style="font-size: 12px; font-weight: 800; background: ${confidenceColor}22; color: ${confidenceColor}; border: 1px solid ${confidenceColor};">
                      ${aiConfidence >= 88 ? (isEn ? "High recorded confidence" : "ثقة سريرية عالية كما سُجلت") : (isEn ? "Recorded confidence" : "نسبة الثقة المسجلة")}
                    </span>
                  </div>
                  <p class="conf-desc">
                    ${isEn
                      ? "Score stored with this case. It does not replace clinical judgement."
                      : "النسبة محفوظة مع الحالة، ولا تغني عن التقييم السريري."}
                  </p>
                </div>
              </div>` : `<div class="ai-confidence-container"><div class="confidence-details"><span class="pill info">${isEn ? "No recorded statistical confidence score" : "لا توجد نسبة ثقة إحصائية مسجلة"}</span><p class="conf-desc">${isEn ? "This rules-based triage indicator is not a validated statistical confidence score." : "مؤشر الفرز الحالي مبني على قواعد، وليس نسبة ثقة إحصائية متحققاً منها."}</p></div></div>`}

              <!-- KEY CONTRIBUTING FACTORS & CLINICAL EVIDENCE -->
              <div class="ai-evidence-box">
                <strong class="evidence-title">🧬 ${isEn ? "Key Diagnostic Drivers & Clinical Findings" : "الدلائل السريرية والمؤشرات المرجحة للتشخيص"}:</strong>
                <ul class="evidence-list">
                  <li><span>${isEn ? "Oxygen saturation" : "نسبة تشبع الأكسجين"}: ${o2 ? `${o2}%` : (isEn ? "Not measured" : "لم تُقَس")}</span></li>
                  <li><span>${isEn ? "Symptom duration" : "مدة الأعراض"}: ${duration}</span></li>
                  <li><span>${isEn ? "Asthma / COPD history" : "تاريخ ربو أو سدة رئوية"}: ${hasAsthma ? (isEn ? "Yes" : "نعم") : (isEn ? "Not recorded" : "غير مسجل")}</span></li>
                </ul>
              </div>

              <!-- REGULATORY ADVISORY NOTICE -->
              <div class="ai-regulatory-notice">
                <span>⚖️</span>
                <p>
                  ${isEn
                    ? "Clinical Decision Support Notice: This AI assessment is advisory. Full diagnostic autonomy and legal medical certification remain strictly with the licensed attending physician."
                    : "تنبيه سريري وتنظيمي: اقتراح الذكاء الاصطناعي هو أداة فرز استرشادية، وتظل المسؤولية التشخيصية والاعتماد القانوني الكامل حقاً حصرياً ومسؤولية للطبيب البشري المرخص."}
                </p>
              </div>
            </section>

            <!-- CARD 2.2: RECOMMENDED TREATMENT PLAN PREVIEW -->
            <section class="cockpit-card regimen-card">
              <div class="card-header">
                <div class="card-title-group">
                  <span class="card-icon">💊</span>
                  <h4>${isEn ? "Suggested recommendations (draft)" : "توصيات مقترحة (مسودة)"}</h4>
                </div>
                <span class="pill info" style="font-size: 11px;">${isEn ? "Needs your approval" : "تحتاج موافقتك"}</span>
              </div>

              <div class="regimen-preview-box">
                <strong style="font-size: 12.5px; color: var(--teal); display: block; margin: 12px 0 6px;">
                  💡 ${isEn ? "Clinical Recommendations:" : "التوصيات الطبية والمتابعة:"}
                </strong>
                <pre class="regimen-text">${escapeHtml(protocol.recommendations)}</pre>
              </div>
            </section>

          </div>
        </main>

        <!-- ================================================================= -->
        <!-- 3. FIXED BOTTOM CLINICAL ACTION BAR                               -->
        <!-- ================================================================= -->
        <footer class="cockpit-bottom-bar">
          <div class="bar-info">
            <span class="status-indicator-dot"></span>
            <span><strong>${isEn ? "Case Status" : "حالة السجل"}:</strong> ${isEn ? "Pending Physician Final Certification" : "بانتظار الاعتماد السريري النهائي للطبيب"}</span>
          </div>

          <div class="bar-actions">
            <button type="button" class="btn-cockpit approve" onclick="HealthVibes.DoctorReviewCockpit.approveDirect('${caseId}')">
              <span>✅</span>
              <span>${isEn ? "Approve (Instant Sign-off)" : "اعتماد فوري (Approve)"}</span>
            </button>
            <button type="button" class="btn-cockpit modify-approve" onclick="HealthVibes.DoctorReviewCockpit.openModifyAndApproveModal('${caseId}')">
              <span>✏️</span>
              <span>${isEn ? "Modify & Approve" : "تعديل ثم اعتماد (Modify & Approve)"}</span>
            </button>
            <button type="button" class="btn-cockpit reject" onclick="HealthVibes.DoctorReviewCockpit.openRejectCaseModal('${caseId}')">
              <span>🚫</span>
              <span>${isEn ? "Reject" : "رفض (Reject)"}</span>
            </button>
            <button type="button" class="btn-cockpit request-followup" onclick="HealthVibes.DoctorReviewCockpit.openRequestFollowUpModal('${caseId}')">
              <span>🔄</span>
              <span>${isEn ? "Request Follow-up" : "طلب متابعة (Request Follow-up)"}</span>
            </button>
          </div>
        </footer>

        <!-- MODAL CONTAINERS (Rendered Dynamically into Document) -->
        <div id="doctorCockpitModalContainer"></div>
      </div>
    `;
  }

  // ===========================================================================
  // CLINICAL DECISION ACTION IMPLEMENTATIONS (APPROVE, MODIFY, REJECT, FOLLOW-UP)
  // ===========================================================================

  /**
   * 1. Direct Instant Approval
   */
  async function approveDirect(caseId) {
    const isEn = (global.currentLanguage || "ar") === "en";

    // Check stale revision locking
    if (global.HealthVibes?.DoctorUI?.isRevisionStale) {
      const cases = (typeof global.getCases === "function") ? await global.getCases({ includeTest: true }) : [];
      const targetCase = cases.find(c => c.id === caseId);
      if (global.HealthVibes.DoctorUI.isRevisionStale(targetCase)) {
        if (typeof global.showToast === "function") {
          global.showToast(isEn ? "Approval locked: Please acknowledge new patient revision first." : "الاعتماد مقفل: يرجى مراجعة وتأكيد البيانات الجديدة أولاً.");
        }
        return;
      }
    }

    // Approve only what the doctor wrote. Nothing is filled in on their behalf.
    const diagnosis = document.getElementById("doctorDiagnosisInput")?.value.trim();
    const recommendations = document.getElementById("doctorRecommendationsInput")?.value.trim();
    if (!diagnosis || !recommendations) {
      if (typeof global.showToast === "function") {
        global.showToast(isEn ? "Write the diagnosis and recommendations first." : "اكتب التشخيص والتوصيات أولاً.");
      }
      await openModifyAndApproveModal(caseId);
      return;
    }

    if (typeof global.generateAndApproveReport === "function") {
      await global.generateAndApproveReport(caseId);
    } else {
      console.log(`[DoctorReviewCockpit] Approved case ${caseId} directly`);
    }
  }

  /**
   * 2. Modify & Approve Modal
   */
  async function openModifyAndApproveModal(caseId) {
    const isEn = (global.currentLanguage || "ar") === "en";
    const container = document.getElementById("doctorCockpitModalContainer") || document.body;

    const cases = (typeof global.getCases === "function") ? await global.getCases({ includeTest: true }) : [];
    const targetCase = cases.find(c => c.id === caseId) || { id: caseId };
    const defaultCondition = deriveAiCondition(targetCase, isEn);
    const defaultPriority = targetCase.priority || "routine";
    const written = id => document.getElementById(id)?.value.trim() || "";
    const protocol = {
      medications: written("doctorMedicationsInput"),
      recommendations: written("doctorRecommendationsInput") || getStandardCareProtocol(defaultCondition, isEn, targetCase).recommendations
    };

    const modalHtml = `
      <div class="cockpit-modal-backdrop" id="modifyApproveModalBackdrop" onclick="if(event.target===this) HealthVibes.DoctorReviewCockpit.closeCockpitModal()">
        <div class="cockpit-modal-dialog">
          <div class="modal-head">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 22px;">✏️</span>
              <h4 style="margin: 0; font-size: 16px; font-weight: 800;">${isEn ? "Modify & Approve Clinical Case" : "تعديل التشخيص والروشتة ثم الاعتماد الطبي"}</h4>
            </div>
            <button type="button" class="modal-close-btn" onclick="HealthVibes.DoctorReviewCockpit.closeCockpitModal()">✕</button>
          </div>

          <div class="modal-body">
            <p style="margin: 0 0 12px; font-size: 13px; color: var(--muted);">
              ${isEn
                ? "Refine the AI suggested diagnosis, adjust medication dosages (Rx), or customize recommendations before issuing the certified report."
                : "يمكنك تعديل التشخيص السريري المقترح، تعديل جرعات الأدوية والروشتة، أو تخصيص التوصيات الطبية قبل توقيع واعتماد التقرير الرسمي."}
            </p>

            <!-- Diagnostic Preset Shortcuts -->
            <div style="margin-bottom: 12px;">
              <label style="font-size: 12px; font-weight: 700; color: var(--muted); display: block; margin-bottom: 4px;">
                ${isEn ? "Quick Presets:" : "اختصارات تشخيصية سريعة:"}
              </label>
              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                <button type="button" class="soft-button" style="font-size: 11.5px; padding: 4px 8px;" onclick="document.getElementById('modalDiagInput').value='${isEn ? "Acute Bronchial Asthma Exacerbation" : "حساسية صدرية ونوبة ربو شعبي حادة"}'; HealthVibes.DoctorReviewCockpit.checkOverrideState('${escapeHtml(defaultCondition)}', '${escapeHtml(defaultPriority)}')">🫁 ${isEn ? "Asthma Flare" : "نوبة ربو"}</button>
                <button type="button" class="soft-button" style="font-size: 11.5px; padding: 4px 8px;" onclick="document.getElementById('modalDiagInput').value='${isEn ? "Acute Bronchitis & Reactive Airway" : "التهاب شعبي حاد وتهيج بالقصبات"}'; HealthVibes.DoctorReviewCockpit.checkOverrideState('${escapeHtml(defaultCondition)}', '${escapeHtml(defaultPriority)}')">🌡️ ${isEn ? "Bronchitis" : "التهاب شعبي"}</button>
                <button type="button" class="soft-button" style="font-size: 11.5px; padding: 4px 8px;" onclick="document.getElementById('modalDiagInput').value='${isEn ? "Community-Acquired Lower Respiratory Infection (Suspected Pneumonia)" : "التهاب رئوي مكتسب مجتمعياً"}'; HealthVibes.DoctorReviewCockpit.checkOverrideState('${escapeHtml(defaultCondition)}', '${escapeHtml(defaultPriority)}')">🩻 ${isEn ? "Pneumonia" : "اشتباه التهاب رئوي"}</button>
              </div>
            </div>

            <!-- Diagnosis Input -->
            <div style="margin-bottom: 12px;">
              <label for="modalDiagInput" style="font-size: 13px; font-weight: 800; display: block; margin-bottom: 4px;">
                ${isEn ? "1. Physician Clinical Diagnosis *" : "1. التشخيص الطبي السريري المعتمد *"}
              </label>
              <input type="text" id="modalDiagInput" value="${escapeHtml(defaultCondition)}" style="width: 100%; padding: 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-family: inherit; font-size: 13.5px;" oninput="HealthVibes.DoctorReviewCockpit.checkOverrideState('${escapeHtml(defaultCondition)}', '${escapeHtml(defaultPriority)}')" />
            </div>

            <!-- Risk Level / Priority Selector -->
            <div style="margin-bottom: 12px;">
              <label for="modalRiskSelect" style="font-size: 13px; font-weight: 800; display: block; margin-bottom: 4px;">
                ${isEn ? "2. Triage Priority & Risk Level *" : "2. مستوى الخطورة والأولوية السريرية *"}
              </label>
              <select id="modalRiskSelect" style="width: 100%; padding: 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-family: inherit; font-size: 13.5px;" onchange="HealthVibes.DoctorReviewCockpit.checkOverrideState('${escapeHtml(defaultCondition)}', '${escapeHtml(defaultPriority)}')">
                <option value="urgent" ${targetCase.priority === 'urgent' ? 'selected' : ''}>🚨 ${isEn ? "Urgent / Critical (Tier 1)" : "حرج / عاجل (المستوى 1)"}</option>
                <option value="high" ${targetCase.priority === 'high' ? 'selected' : ''}>⚠️ ${isEn ? "High Priority (Tier 2)" : "أولوية عالية (المستوى 2)"}</option>
                <option value="routine" ${(!targetCase.priority || targetCase.priority === 'routine') ? 'selected' : ''}>🟢 ${isEn ? "Routine / Standard (Tier 3)" : "اعتيادي / مستقر (المستوى 3)"}</option>
              </select>
            </div>

            <!-- 🛡️ HealthVibe Mandatory Clinical Override Box (Revealed upon AI Diagnosis or Risk Modification) -->
            <div id="mandatoryOverrideBox" class="mandatory-override-box" style="display: none;">
              <div class="docus-override-notice">
                <span style="font-size: 20px;">🛡️</span>
                <div>
                  <strong>${isEn ? "HealthVibe Clinical Override Governance:" : "معيار HealthVibe للحوكمة السريرية عند التعديل:"}</strong>
                  <div style="margin-top: 2px;">
                    ${isEn
                      ? "You are overriding the AI diagnosis or modifying the clinical risk level. Documenting a clear medical rationale and guidance for the patient is strictly required (minimum 15 characters) before certifying the report."
                      : "لقد قمت بتعديل تشخيص الذكاء الاصطناعي أو تغيير مستوى الخطورة. يلزم توثيق سبب سريري وتوجيه واضح للمريض (15 حرفاً على الأقل) قبل اعتماد التقرير الطبي."}
                  </div>
                </div>
              </div>

              <label for="modalOverrideReasonInput" style="font-size: 13px; font-weight: 800; display: block; margin-bottom: 4px; color: #d97706;">
                ${isEn ? "Clinical Justification for AI Override & Patient Guidance *" : "سبب التعديل السريري وتوجيه المريض *"}
              </label>
              <textarea id="modalOverrideReasonInput" placeholder="${isEn ? 'Specify reason for altering AI outcome and instructions for patient (minimum 15 characters)...' : 'اكتب السبب السريري لتعديل التشخيص أو مستوى الخطورة مع التوجيه الموجه للمريض (15 حرفاً على الأقل)...'}" style="width: 100%; min-height: 75px; padding: 10px; border-radius: 10px; border: 1.5px solid #f59e0b; background: var(--surface); color: var(--ink); font-family: inherit; font-size: 13px;" oninput="HealthVibes.DoctorReviewCockpit.updateOverrideCharCount(this.value)"></textarea>
              <div id="overrideCharCounter" class="override-validation-badge invalid">0 / 15 ${isEn ? "characters minimum" : "حرف كحد أدنى"}</div>
            </div>

            <!-- Medications Input -->
            <div style="margin-bottom: 12px;">
              <label for="modalMedsInput" style="font-size: 13px; font-weight: 800; display: block; margin-bottom: 4px;">
                ${isEn ? "3. Prescriptions & Medication Regimen (Rx) *" : "3. الروشتة والأدوية الموصوفة (Rx) *"}
              </label>
              <textarea id="modalMedsInput" style="width: 100%; min-height: 85px; padding: 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-family: inherit; font-size: 13px;">${escapeHtml(protocol.medications)}</textarea>
            </div>

            <!-- Recommendations Input -->
            <div style="margin-bottom: 14px;">
              <label for="modalRecsInput" style="font-size: 13px; font-weight: 800; display: block; margin-bottom: 4px;">
                ${isEn ? "4. Clinical Care Plan & Follow-up Instructions *" : "4. خطة الرعاية والتوصيات السريرية *"}
              </label>
              <textarea id="modalRecsInput" style="width: 100%; min-height: 85px; padding: 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-family: inherit; font-size: 13px;">${escapeHtml(protocol.recommendations)}</textarea>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="outline-button" onclick="HealthVibes.DoctorReviewCockpit.closeCockpitModal()">${isEn ? "Cancel" : "إلغاء"}</button>
            <button type="button" class="btn-cockpit approve" onclick="HealthVibes.DoctorReviewCockpit.submitModifiedApproval('${caseId}', '${escapeHtml(defaultCondition)}', '${escapeHtml(defaultPriority)}')">
              <span>✨</span>
              <span>${isEn ? "Confirm & Certify Report" : "تأكيد واعتماد التقرير الطبي"}</span>
            </button>
          </div>
        </div>
      </div>
    `;

    const el = document.createElement("div");
    el.id = "modifyApproveModalWrapper";
    el.innerHTML = modalHtml;
    container.appendChild(el);
  }

  function checkOverrideState(defaultCondition, defaultPriority) {
    const isEn = (global.currentLanguage || "ar") === "en";
    const currentDiag = (document.getElementById("modalDiagInput")?.value || "").trim();
    const currentRisk = (document.getElementById("modalRiskSelect")?.value || "").trim();
    const overrideBox = document.getElementById("mandatoryOverrideBox");

    const isDiagModified = currentDiag.toLowerCase() !== String(defaultCondition || "").trim().toLowerCase();
    const isRiskModified = currentRisk.toLowerCase() !== String(defaultPriority || "routine").trim().toLowerCase();
    const isOverridden = isDiagModified || isRiskModified;

    if (overrideBox) {
      if (isOverridden) {
        overrideBox.style.display = "block";
        overrideBox.classList.add("highlight-required");
      } else {
        overrideBox.style.display = "none";
        overrideBox.classList.remove("highlight-required");
      }
    }
    return isOverridden;
  }

  function updateOverrideCharCount(text) {
    const isEn = (global.currentLanguage || "ar") === "en";
    const counter = document.getElementById("overrideCharCounter");
    const len = String(text || "").trim().length;
    if (counter) {
      if (len >= 15) {
        counter.className = "override-validation-badge valid";
        counter.innerHTML = `✓ ${len} / 15 ${isEn ? "characters (Valid justification)" : "حرف (السبب موثق سريرياً)"}`;
      } else {
        counter.className = "override-validation-badge invalid";
        counter.innerHTML = `⚠️ ${len} / 15 ${isEn ? "characters (15 characters minimum required)" : "حرف (يلزم 15 حرفاً على الأقل)"}`;
      }
    }
    return len >= 15;
  }

  async function submitModifiedApproval(caseId, defaultCondition, defaultPriority) {
    const isEn = (global.currentLanguage || "ar") === "en";
    const diag = (document.getElementById("modalDiagInput")?.value || "").trim();
    const risk = (document.getElementById("modalRiskSelect")?.value || "").trim();
    const meds = (document.getElementById("modalMedsInput")?.value || "").trim();
    const recs = (document.getElementById("modalRecsInput")?.value || "").trim();
    const overrideReason = (document.getElementById("modalOverrideReasonInput")?.value || "").trim();

    if (!diag || !recs) {
      if (typeof global.showToast === "function") {
        global.showToast(isEn ? "Please enter both diagnosis and recommendations." : "يرجى تسجيل التشخيص والتوصيات قبل الاعتماد.");
      }
      return;
    }

    // Check if physician modified AI diagnosis or altered risk tier (Docus AI Benchmark)
    const isDiagModified = diag.toLowerCase() !== String(defaultCondition || "").trim().toLowerCase();
    const isRiskModified = risk.toLowerCase() !== String(defaultPriority || "routine").trim().toLowerCase();
    const isOverridden = isDiagModified || isRiskModified;

    if (isOverridden) {
      if (!overrideReason || overrideReason.length < 15) {
        const overrideBox = document.getElementById("mandatoryOverrideBox");
        if (overrideBox) {
          overrideBox.style.display = "block";
          overrideBox.classList.add("highlight-required");
        }
        const reasonInput = document.getElementById("modalOverrideReasonInput");
        if (reasonInput) reasonInput.focus();

        if (typeof global.showToast === "function") {
          global.showToast(isEn
            ? "A clinical justification or patient guidance is mandatory when modifying AI diagnosis or risk level (minimum 15 characters)."
            : "يلزم كتابة سبب سريري أو توجيه واضح للمريض عند تعديل نتيجة الذكاء الاصطناعي أو مستوى الخطورة (15 حرفاً على الأقل).");
        }
        return;
      }
    }

    // Store active override details on window for approval payload
    global._doctorActiveModifiedOverride = {
      isAiOverridden: isOverridden,
      riskModified: isRiskModified,
      clinicalOverrideReason: overrideReason,
      aiOverrideReason: overrideReason,
      originalDiagnosis: defaultCondition,
      newDiagnosis: diag,
      originalRisk: defaultPriority,
      newRisk: risk
    };

    // Sync to DOM fields in review panel
    const diagInput = document.getElementById("doctorDiagnosisInput");
    const medsInput = document.getElementById("doctorMedicationsInput");
    const recsInput = document.getElementById("doctorRecommendationsInput");
    if (diagInput) diagInput.value = diag;
    if (medsInput) medsInput.value = meds;
    if (recsInput) recsInput.value = recs;

    closeCockpitModal();

    if (typeof global.generateAndApproveReport === "function") {
      await global.generateAndApproveReport(caseId);
    } else {
      console.log(`[DoctorReviewCockpit] Modified and approved case ${caseId}`);
    }
  }

  /**
   * 3. Reject Modal with 1-Click Clinical Rationale & Docus AI Mandatory Reason Requirement
   */
  function openRejectCaseModal(caseId) {
    const isEn = (global.currentLanguage || "ar") === "en";
    const container = document.getElementById("doctorCockpitModalContainer") || document.body;

    const modalHtml = `
      <div class="cockpit-modal-backdrop" id="rejectCaseModalBackdrop" onclick="if(event.target===this) HealthVibes.DoctorReviewCockpit.closeCockpitModal()">
        <div class="cockpit-modal-dialog">
          <div class="modal-head">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 22px;">🚫</span>
              <h4 style="margin: 0; font-size: 16px; font-weight: 800; color: #dc2626;">${isEn ? "Reject Clinical Case" : "رفض الحالة السريرية وتوثيق السبب"}</h4>
            </div>
            <button type="button" class="modal-close-btn" onclick="HealthVibes.DoctorReviewCockpit.closeCockpitModal()">✕</button>
          </div>

          <div class="modal-body">
            <!-- 🛡️ HealthVibe Mandatory Rejection Guidance Notice -->
            <div class="docus-override-notice rejection">
              <span style="font-size: 20px;">🛡️</span>
              <div>
                <strong>${isEn ? "HealthVibe Rejection Requirement:" : "معيار HealthVibe الإلزامي لرفض الحالة:"}</strong>
                <div style="margin-top: 2px;">
                  ${isEn
                    ? "A documented clinical reason or clear directive for the patient is strictly mandatory (minimum 15 characters) before rejecting an assessment."
                    : "يلزم توثيق سبب سريري دقيق أو توجيه واضح للمريض (15 حرفاً على الأقل) عند رفض الحالة لضمان السلامة السريرية والمسؤولية الطبية."}
                </div>
              </div>
            </div>

            <div style="margin-bottom: 12px;">
              <label style="font-size: 12px; font-weight: 700; color: var(--muted); display: block; margin-bottom: 6px;">
                ${isEn ? "Quick Justification Presets:" : "أسباب شائعة للرفض السريع:"}
              </label>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                <button type="button" class="soft-button" style="text-align: inherit; font-size: 12.5px; padding: 7px 12px;" onclick="document.getElementById('rejectReasonInput').value='${isEn ? "Unreadable or blurred radiology images requiring re-examination" : "صور الأشعة غير واضحة أو غير مقروءة طبياً ويلزم إعادة التصوير"}'; HealthVibes.DoctorReviewCockpit.updateRejectCharCount(document.getElementById('rejectReasonInput').value)">
                  ❌ ${isEn ? "Unreadable or blurred radiology images" : "صور الأشعة غير واضحة أو غير مقروءة طبياً"}
                </button>
                <button type="button" class="soft-button" style="text-align: inherit; font-size: 12.5px; padding: 7px 12px;" onclick="document.getElementById('rejectReasonInput').value='${isEn ? "Duplicate case evaluation submitted by patient within short interval" : "تقييم سريري مكرر لنفس المريض في فترة زمنية متقاربة"}'; HealthVibes.DoctorReviewCockpit.updateRejectCharCount(document.getElementById('rejectReasonInput').value)">
                  📄 ${isEn ? "Duplicate case evaluation submitted by patient" : "تقييم سريري مكرر لنفس المريض"}
                </button>
                <button type="button" class="soft-button" style="text-align: inherit; font-size: 12.5px; padding: 7px 12px;" onclick="document.getElementById('rejectReasonInput').value='${isEn ? "Non-clinical data or invalid vital entry, please retake vitals" : "بيانات غير طبية أو إدخال غير منطقي للمؤشرات الحيوية"}'; HealthVibes.DoctorReviewCockpit.updateRejectCharCount(document.getElementById('rejectReasonInput').value)">
                  ⚠️ ${isEn ? "Non-clinical data or invalid vital entry" : "بيانات غير طبية أو إدخال غير منطقي للمؤشرات"}
                </button>
                <button type="button" class="soft-button" style="text-align: inherit; font-size: 12.5px; padding: 7px 12px;" onclick="document.getElementById('rejectReasonInput').value='${isEn ? "Outside pulmonary scope: Referred to Cardiology/ENT for evaluation" : "حالة غير تنفسية خارج نطاق الصدر: تم التوجيه لقسم القلب/الأنف والأذن"}'; HealthVibes.DoctorReviewCockpit.updateRejectCharCount(document.getElementById('rejectReasonInput').value)">
                  🏥 ${isEn ? "Outside pulmonary scope: Referred to Cardiology/ENT" : "حالة غير تنفسية: تم التوجيه لقسم القلب/الأنف والأذن"}
                </button>
              </div>
            </div>

            <div style="margin-bottom: 12px;">
              <label for="rejectReasonInput" style="font-size: 13px; font-weight: 800; display: block; margin-bottom: 4px;">
                ${isEn ? "Documented Reason for Rejection & Patient Guidance *" : "السبب السريري الموثق للرفض وتوجيه المريض *"}
              </label>
              <textarea id="rejectReasonInput" placeholder="${isEn ? 'Specify detailed medical rationale (minimum 15 characters)...' : 'حدد سبب الرفض السريري وتوجيه المريض بالتفصيل (15 حرفاً على الأقل)...'}" style="width: 100%; min-height: 85px; padding: 10px; border-radius: 10px; border: 1.5px solid var(--line); background: var(--surface); color: var(--ink); font-family: inherit; font-size: 13px;" oninput="HealthVibes.DoctorReviewCockpit.updateRejectCharCount(this.value)">${isEn ? "Unreadable or blurred radiology images requiring re-examination" : "صور الأشعة غير واضحة أو غير مقروءة طبياً ويلزم إعادة التصوير"}</textarea>
              <div id="rejectCharCounter" class="override-validation-badge valid">✓ ${isEn ? "Valid clinical justification" : "السبب السريري مستوفٍ للشروط"}</div>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="outline-button" onclick="HealthVibes.DoctorReviewCockpit.closeCockpitModal()">${isEn ? "Cancel" : "إلغاء"}</button>
            <button type="button" class="btn-cockpit reject" onclick="HealthVibes.DoctorReviewCockpit.submitCaseRejection('${caseId}')">
              <span>🚫</span>
              <span>${isEn ? "Confirm Rejection" : "تأكيد رفض الحالة"}</span>
            </button>
          </div>
        </div>
      </div>
    `;

    const el = document.createElement("div");
    el.id = "rejectCaseModalWrapper";
    el.innerHTML = modalHtml;
    container.appendChild(el);
  }

  function updateRejectCharCount(text) {
    const isEn = (global.currentLanguage || "ar") === "en";
    const counter = document.getElementById("rejectCharCounter");
    const len = String(text || "").trim().length;
    if (counter) {
      if (len >= 15) {
        counter.className = "override-validation-badge valid";
        counter.innerHTML = `✓ ${len} / 15 ${isEn ? "characters (Valid justification)" : "حرف (السبب موثق سريرياً)"}`;
      } else {
        counter.className = "override-validation-badge invalid";
        counter.innerHTML = `⚠️ ${len} / 15 ${isEn ? "characters (15 characters minimum required)" : "حرف (يلزم 15 حرفاً على الأقل)"}`;
      }
    }
    return len >= 15;
  }

  async function submitCaseRejection(caseId) {
    const isEn = (global.currentLanguage || "ar") === "en";
    const reason = (document.getElementById("rejectReasonInput")?.value || "").trim();

    // Docus AI Benchmark: Strictly enforce minimum 15 characters
    if (!reason || reason.length < 15) {
      const reasonInput = document.getElementById("rejectReasonInput");
      if (reasonInput) reasonInput.focus();
      if (typeof global.showToast === "function") {
        global.showToast(isEn
          ? "A clinical justification or clear directive for the patient is required (minimum 15 characters)."
          : "يلزم كتابة سبب سريري أو توجيه واضح للمريض لرفض الحالة (15 حرفاً على الأقل).");
      }
      return;
    }

    closeCockpitModal();

    if (typeof global.rejectCase === "function") {
      const diagInput = document.getElementById("doctorDiagnosisInput");
      if (diagInput) diagInput.value = reason;
      await global.rejectCase(caseId, reason);
    } else if (typeof global.updateCaseStatus === "function") {
      await global.updateCaseStatus(caseId, "rejected", reason, {
        rejectionReason: reason,
        clinicalOverrideReason: reason,
        doctorNote: reason,
        doctorApproved: false
      });
    }
  }

  /**
   * 4. Request Follow-up Modal with 1-Click Clinical Directives
   */
  function openRequestFollowUpModal(caseId) {
    const isEn = (global.currentLanguage || "ar") === "en";
    const container = document.getElementById("doctorCockpitModalContainer") || document.body;

    const modalHtml = `
      <div class="cockpit-modal-backdrop" id="requestFollowUpModalBackdrop" onclick="if(event.target===this) HealthVibes.DoctorReviewCockpit.closeCockpitModal()">
        <div class="cockpit-modal-dialog">
          <div class="modal-head">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 22px;">🔄</span>
              <h4 style="margin: 0; font-size: 16px; font-weight: 800; color: #f59e0b;">${isEn ? "Request Clinical Follow-up & Clarifications" : "طلب متابعة سريرية وفحوصات إضافية"}</h4>
            </div>
            <button type="button" class="modal-close-btn" onclick="HealthVibes.DoctorReviewCockpit.closeCockpitModal()">✕</button>
          </div>

          <div class="modal-body">
            <p style="margin: 0 0 12px; font-size: 13px; color: var(--muted);">
              ${isEn
                ? "Select or dictate instructions for the patient. The case will be marked as Awaiting Follow-up and an instant notification will be sent."
                : "حدد التوجيه المطلوب من المريض (مثل إعادة قياس الأكسجين أو رفع روشتة قديمة)، وسيتم إرسال إشعار فوري للمريض لتحويل الحالة لقيد المتابعة."}
            </p>

            <div style="margin-bottom: 12px;">
              <label style="font-size: 12px; font-weight: 700; color: var(--muted); display: block; margin-bottom: 6px;">
                ${isEn ? "Common Follow-up Directives:" : "توجيهات المتابعة الشائعة:"}
              </label>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                <button type="button" class="soft-button" style="text-align: inherit; font-size: 12.5px; padding: 7px 12px;" onclick="document.getElementById('followUpNoteInput').value=this.textContent.trim()">
                  🫁 ${isEn ? "Re-check oxygen saturation SpO2 in morning at rest and log reading" : "إعادة قياس نسبة الأكسجين SpO2 صباحاً أثناء الراحة وتسجيل القراءة"}
                </button>
                <button type="button" class="soft-button" style="text-align: inherit; font-size: 12.5px; padding: 7px 12px;" onclick="document.getElementById('followUpNoteInput').value=this.textContent.trim()">
                  📸 ${isEn ? "Upload clearer high-resolution photo of previous prescription / lab" : "رفع صورة واضحة وعالية الدقة للروشتة السابقة أو التحاليل المخبرية"}
                </button>
                <button type="button" class="soft-button" style="text-align: inherit; font-size: 12.5px; padding: 7px 12px;" onclick="document.getElementById('followUpNoteInput').value=this.textContent.trim()">
                  🌡️ ${isEn ? "Record body temperature every 6 hours and report any fever spikes" : "قياس درجة الحرارة كل 6 ساعات وتوثيق أي ارتفاع فوق 38 درجة"}
                </button>
                <button type="button" class="soft-button" style="text-align: inherit; font-size: 12.5px; padding: 7px 12px;" onclick="document.getElementById('followUpNoteInput').value=this.textContent.trim()">
                  📹 ${isEn ? "Urgent recommendation: Schedule a Telehealth video consultation" : "توصية هامة: حجز موعد استشارة افتراضية عاجلة بالفيديو للمعاينة"}
                </button>
              </div>
            </div>

            <div style="margin-bottom: 12px;">
              <label for="followUpNoteInput" style="font-size: 13px; font-weight: 800; display: block; margin-bottom: 4px;">
                ${isEn ? "Instructions Sent to Patient *" : "التوجيه الطبي الموجه للمريض *"}
              </label>
              <textarea id="followUpNoteInput" placeholder="${isEn ? 'Enter instructions...' : 'أدخل التعليمات المطلوبة من المريض...'}" style="width: 100%; min-height: 80px; padding: 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-family: inherit; font-size: 13px;">${isEn ? "Re-check oxygen saturation SpO2 in morning at rest and log reading" : "إعادة قياس نسبة الأكسجين SpO2 صباحاً أثناء الراحة وتسجيل القراءة"}</textarea>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="outline-button" onclick="HealthVibes.DoctorReviewCockpit.closeCockpitModal()">${isEn ? "Cancel" : "إلغاء"}</button>
            <button type="button" class="btn-cockpit request-followup" onclick="HealthVibes.DoctorReviewCockpit.submitFollowUpRequest('${caseId}')">
              <span>📩</span>
              <span>${isEn ? "Send Follow-up Directive" : "إرسال التوجيه للمريض"}</span>
            </button>
          </div>
        </div>
      </div>
    `;

    const el = document.createElement("div");
    el.id = "requestFollowUpModalWrapper";
    el.innerHTML = modalHtml;
    container.appendChild(el);
  }

  async function submitFollowUpRequest(caseId) {
    const isEn = (global.currentLanguage || "ar") === "en";
    const note = (document.getElementById("followUpNoteInput")?.value || "").trim() || (isEn ? "Re-check oxygen saturation SpO2 and upload latest prescription" : "إعادة قياس نسبة الأكسجين SpO2 وإرفاق الروشتة السابقة");

    closeCockpitModal();

    if (typeof global.requestMoreInfo === "function") {
      const diagInput = document.getElementById("doctorDiagnosisInput");
      if (diagInput) diagInput.value = note;
      await global.requestMoreInfo(caseId);
    } else if (typeof global.updateCaseStatus === "function") {
      await global.updateCaseStatus(caseId, "more_info_requested", note, { moreInfoNote: note, doctorNote: note, doctorApproved: false });
    }
  }

  function closeCockpitModal() {
    const ids = [
      "modifyApproveModalWrapper",
      "rejectCaseModalWrapper",
      "requestFollowUpModalWrapper",
      "radiologyViewerModalWrapper"
    ];
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el && el.parentNode) {
        el.parentNode.removeChild(el);
      }
    });
  }

  // ===========================================================================
  // EXPORT TO GLOBAL NAMESPACE
  // ===========================================================================

  const DoctorReviewCockpit = {
    renderRologyCockpit,
    deriveAiCondition,
    deriveAiConfidence,
    getStandardCareProtocol,
    approveDirect,
    openModifyAndApproveModal,
    submitModifiedApproval,
    checkOverrideState,
    updateOverrideCharCount,
    openRejectCaseModal,
    submitCaseRejection,
    updateRejectCharCount,
    openRequestFollowUpModal,
    submitFollowUpRequest,
    closeCockpitModal
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.DoctorReviewCockpit = DoctorReviewCockpit;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = DoctorReviewCockpit;
  }

})(typeof window !== "undefined" ? window : globalThis);
