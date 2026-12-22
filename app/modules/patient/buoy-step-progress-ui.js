/**
 * Health Vibe AI - Buoy Health™ Step Progress Bar & Clinical Assessment Module
 * 
 * Benchmark: Buoy Health (Buoy™ AI Clinical Triage & Symptom Assessment Experience)
 * Purpose: Visual multi-step progress bar (e.g. "الخطوة 2 من 4" / "Step 2 of 4")
 *          to guide patients through symptom intake and dramatically decrease form abandonment.
 * 
 * Standards:
 * - WAI-ARIA 1.2 Progressbar pattern (role="progressbar", aria-valuenow, aria-valuetext, aria-current="step").
 * - Dynamic remaining time estimation to maintain patient motivation.
 * - Mobile-first sticky progress header for seamless questionnaire scrolling.
 * - BiDi isolation (<bdi>) for numbers, percentages, and steps.
 * - Bilingual Arabic RTL (Cairo) & English LTR (Inter) styling.
 * 
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  // =========================================================================
  // 1. CLINICAL ASSESSMENT STEPS CATALOG
  // =========================================================================

  var BUOY_CLINICAL_STEPS = [
    {
      step: 1,
      id: "chief_complaint",
      icon: "🩺",
      titleAr: "الشكوى الرئيسية والأعراض الأولية",
      titleEn: "Primary Complaint & Symptoms",
      descAr: "تحديد موقع العَرَض الأساسي ووقت ظهوره لأول مرة",
      descEn: "Identify chief symptom location and onset",
      estimatedMins: 1
    },
    {
      step: 2,
      id: "severity_duration",
      icon: "⏱️",
      titleAr: "شدة الأعراض والمدة الزمنية",
      titleEn: "Symptom Severity & Duration",
      descAr: "قياس مدى تأثير الألم وضيق التنفس وعدد أيام المعاناة",
      descEn: "Measure pain/dyspnea impact and timeline",
      estimatedMins: 1
    },
    {
      step: 3,
      id: "medical_profile",
      icon: "📋",
      titleAr: "السجل الطبي وعوامل الخطورة",
      titleEn: "Medical History & Risk Factors",
      descAr: "الأمراض المزمنة، الحساسية، والأدوية الحالية للمريض",
      descEn: "Chronic illnesses, allergies, and active medications",
      estimatedMins: 1
    },
    {
      step: 4,
      id: "review_triage",
      icon: "🧭",
      titleAr: "المراجعة السريرية والتوجيه الطبي",
      titleEn: "Clinical Review & Triage",
      descAr: "التحقق من صحة المدخلات وتوجيه الحالة للمسار السريري الملائم",
      descEn: "Review answers and generate safe clinical guidance",
      estimatedMins: 1
    }
  ];

  // =========================================================================
  // 2. SANITIZATION & SECURITY HELPERS
  // =========================================================================

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // =========================================================================
  // 3. PROGRESS CALCULATION & METRICS
  // =========================================================================

  function calculateProgress(currentStep, totalStepsParam) {
    var total = totalStepsParam || BUOY_CLINICAL_STEPS.length;
    var step = parseInt(currentStep, 10);
    if (isNaN(step) || step < 1) step = 1;
    if (step > total) step = total;

    var percentage = Math.round((step / total) * 100);
    var remainingSteps = total - step;

    // Remaining minutes calculation
    var remainingMins = Math.max(1, remainingSteps + 1);
    if (step === total) remainingMins = 1;

    return {
      currentStep: step,
      totalSteps: total,
      percentage: percentage,
      remainingSteps: remainingSteps,
      remainingMins: remainingMins,
      isFirstStep: step === 1,
      isLastStep: step === total,
      isComplete: step === total
    };
  }

  // =========================================================================
  // 4. COMPONENT RENDERERS
  // =========================================================================

  /**
   * Renders the primary Buoy Step Progress Bar with stepper nodes and progress track.
   */
  function renderStepProgressBar(options) {
    var opt = options || {};
    var currentStep = opt.currentStep || 1;
    var totalSteps = opt.totalSteps || BUOY_CLINICAL_STEPS.length;
    var lang = opt.lang || "ar";
    var isEn = lang === "en";
    var steps = opt.steps || BUOY_CLINICAL_STEPS;

    var metrics = calculateProgress(currentStep, totalSteps);
    var pct = metrics.percentage;

    var stepCounterText = isEn
      ? "Step " + metrics.currentStep + " of " + metrics.totalSteps
      : "الخطوة " + metrics.currentStep + " من " + metrics.totalSteps;

    var timeRemainingText = isEn
      ? "~ " + metrics.remainingMins + " mins remaining"
      : "متبقي حوالي " + metrics.remainingMins + " دقيقة";

    var completedText = isEn ? "Completed" : "مكتمل";

    var currentStepObj = steps[metrics.currentStep - 1] || steps[0];
    var currentStepTitle = isEn ? currentStepObj.titleEn : currentStepObj.titleAr;

    var ariaText = isEn
      ? "Clinical assessment progress: Step " + metrics.currentStep + " of " + metrics.totalSteps + " (" + pct + "% completed)"
      : "شريط تقدم التقييم السريري: الخطوة " + metrics.currentStep + " من " + metrics.totalSteps + " (" + pct + "% مكتمل)";

    // Stepper nodes list
    var nodesHtml = steps.map(function (s) {
      var sNum = s.step;
      var isCompleted = sNum < metrics.currentStep;
      var isActive = sNum === metrics.currentStep;
      var isUpcoming = sNum > metrics.currentStep;

      var statusClass = isCompleted ? "buoy-node-completed" : (isActive ? "buoy-node-active" : "buoy-node-upcoming");
      var title = isEn ? s.titleEn : s.titleAr;
      var desc = isEn ? s.descEn : s.descAr;

      var nodeBadgeContent = isCompleted
        ? `<span class="buoy-node-check">✓</span>`
        : `<span class="buoy-node-num"><bdi>${sNum}</bdi></span>`;

      var currentAttr = isActive ? 'aria-current="step"' : "";
      var ariaLabel = `${isEn ? "Step" : "الخطوة"} ${sNum}: ${title} - ${isCompleted ? (isEn ? "Completed" : "مكتمل") : (isActive ? (isEn ? "In Progress" : "الحالية") : (isEn ? "Pending" : "قيد الانتظار"))}`;

      return `
        <li class="buoy-stepper-node ${statusClass}"
            data-step="${sNum}"
            ${currentAttr}
            aria-label="${escapeHtml(ariaLabel)}">
          <button type="button"
                  class="buoy-node-btn"
                  data-step-target="${sNum}"
                  ${isUpcoming ? "disabled" : ""}
                  title="${escapeHtml(title)}">
            <div class="buoy-node-circle">
              ${nodeBadgeContent}
            </div>
            <div class="buoy-node-meta">
              <span class="buoy-node-subtitle">${isEn ? "Step" : "الخطوة"} <bdi>${sNum}</bdi></span>
              <strong class="buoy-node-title">${escapeHtml(title)}</strong>
            </div>
          </button>
        </li>
      `;
    }).join("");

    return `
      <div class="buoy-progress-wrapper" dir="${isEn ? "ltr" : "rtl"}" data-buoy-step="${metrics.currentStep}">
        <!-- Top Status Bar -->
        <div class="buoy-progress-header">
          <div class="buoy-header-branding">
            <span class="buoy-brand-dot"></span>
            <strong>Buoy Health™</strong>
            <span class="buoy-standard-pill">${isEn ? "AI Clinical Intake" : "التقييم السريري الذكي"}</span>
          </div>
          <div class="buoy-header-pills">
            <span class="buoy-time-pill">
              ⏱️ <bdi>${escapeHtml(timeRemainingText)}</bdi>
            </span>
            <span class="buoy-percentage-pill">
              <bdi>${pct}%</bdi> ${completedText}
            </span>
          </div>
        </div>

        <!-- Prominent Step Headline -->
        <div class="buoy-step-headline">
          <div class="buoy-step-counter-tag">
            <span class="buoy-step-counter"><bdi>${escapeHtml(stepCounterText)}</bdi></span>
          </div>
          <h3 class="buoy-current-step-title">${escapeHtml(currentStepTitle)}</h3>
        </div>

        <!-- Animated Progress Bar -->
        <div class="buoy-progress-track"
             role="progressbar"
             aria-valuenow="${pct}"
             aria-valuemin="0"
             aria-valuemax="100"
             aria-valuetext="${escapeHtml(ariaText)}">
          <div class="buoy-progress-bar-fill" style="width: ${pct}%;"></div>
        </div>

        <!-- Stepper Segmented Nodes -->
        <ol class="buoy-stepper-list">
          ${nodesHtml}
        </ol>

        <!-- Abandonment Mitigation Notice -->
        <div class="buoy-abandonment-notice">
          <span class="buoy-notice-icon">🛡️</span>
          <span class="buoy-notice-text">
            ${isEn
              ? "Short 4-step assessment tailored to your symptoms. Every answer helps refine your clinical direction."
              : "تقييم سريري موجز في 4 خطوات لمساعدتك بدقة. كل إجابة تقلل احتمالات التشخيص الخاطئ."}
          </span>
        </div>
      </div>
    `;
  }

  /**
   * Compact Sticky Header for mobile viewports while scrolling long questionnaires.
   */
  function renderStickyMobileProgressHeader(options) {
    var opt = options || {};
    var currentStep = opt.currentStep || 1;
    var totalSteps = opt.totalSteps || BUOY_CLINICAL_STEPS.length;
    var lang = opt.lang || "ar";
    var isEn = lang === "en";

    var metrics = calculateProgress(currentStep, totalSteps);
    var pct = metrics.percentage;

    var stepCounterText = isEn
      ? "Step " + metrics.currentStep + " of " + metrics.totalSteps
      : "الخطوة " + metrics.currentStep + " من " + metrics.totalSteps;

    return `
      <div class="buoy-sticky-mobile-header" dir="${isEn ? "ltr" : "rtl"}" role="region" aria-label="${isEn ? "Mobile Assessment Progress" : "شريط تقدم التقييم للموبايل"}">
        <div class="buoy-sticky-row">
          <button type="button" class="buoy-sticky-back-btn" aria-label="${isEn ? "Back" : "الرجوع"}" ${metrics.isFirstStep ? "disabled" : ""}>
            <span>${isEn ? "←" : "→"}</span>
          </button>
          <div class="buoy-sticky-center">
            <span class="buoy-sticky-counter"><bdi>${escapeHtml(stepCounterText)}</bdi></span>
            <span class="buoy-sticky-pct"><bdi>${pct}%</bdi></span>
          </div>
          <span class="buoy-sticky-pill">Buoy™</span>
        </div>
        <div class="buoy-sticky-progress-line" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="buoy-sticky-progress-fill" style="width: ${pct}%;"></div>
        </div>
      </div>
    `;
  }

  /**
   * Renders the interactive Question Step Card for the active step.
   */
  function renderAssessmentStepCard(stepNumber, options) {
    var opt = options || {};
    var lang = opt.lang || "ar";
    var isEn = lang === "en";
    var stepNum = parseInt(stepNumber, 10) || 1;
    var totalSteps = opt.totalSteps || BUOY_CLINICAL_STEPS.length;

    var metrics = calculateProgress(stepNum, totalSteps);
    var stepObj = BUOY_CLINICAL_STEPS[stepNum - 1] || BUOY_CLINICAL_STEPS[0];

    var title = isEn ? stepObj.titleEn : stepObj.titleAr;
    var desc = isEn ? stepObj.descEn : stepObj.descAr;

    // Sample step body content
    var bodyHtml = "";
    if (stepNum === 1) {
      bodyHtml = `
        <div class="buoy-step-content-section">
          <label class="buoy-content-label">${isEn ? "What is your main symptom today?" : "ما هو العَرَض الأساسي الذي تشعر به اليوم؟"}</label>
          <div class="buoy-chip-group" role="group">
            <button type="button" class="buoy-option-chip active" role="checkbox" aria-checked="true"><span class="chip-icon">🫁</span> ${isEn ? "Shortness of breath (Dyspnea)" : "ضيق في التنفس (نهجان)"}</button>
            <button type="button" class="buoy-option-chip" role="checkbox" aria-checked="false"><span class="chip-icon">💨</span> ${isEn ? "Persistent Cough" : "سعال مستمر"}</button>
            <button type="button" class="buoy-option-chip" role="checkbox" aria-checked="false"><span class="chip-icon">🌡️</span> ${isEn ? "Fever & Chills" : "حرارة وقشعريرة"}</button>
            <button type="button" class="buoy-option-chip" role="checkbox" aria-checked="false"><span class="chip-icon">❤️</span> ${isEn ? "Chest Tightness" : "ثقل وألم في الصدر"}</button>
          </div>
        </div>
      `;
    } else if (stepNum === 2) {
      bodyHtml = `
        <div class="buoy-step-content-section">
          <label class="buoy-content-label">${isEn ? "How long have you had this symptom?" : "منذ متى بدأت هذه الأعراض في الظهور؟"}</label>
          <div class="buoy-chip-group" role="group">
            <button type="button" class="buoy-option-chip active" role="radio" aria-checked="true">⏱️ ${isEn ? "Less than 24 hours" : "أقل من 24 ساعة (طوارئ)"}</button>
            <button type="button" class="buoy-option-chip" role="radio" aria-checked="false">📅 ${isEn ? "1 to 3 days" : "من 1 إلى 3 أيام"}</button>
            <button type="button" class="buoy-option-chip" role="radio" aria-checked="false">🗓️ ${isEn ? "Over a week" : "أكثر من أسبوع"}</button>
          </div>
        </div>
      `;
    } else if (stepNum === 3) {
      bodyHtml = `
        <div class="buoy-step-content-section">
          <label class="buoy-content-label">${isEn ? "Do you have any existing chronic conditions?" : "هل تم تشخيصك مسبقاً بأي من الحالات التالية؟"}</label>
          <div class="buoy-chip-group" role="group">
            <button type="button" class="buoy-option-chip active" role="checkbox" aria-checked="true">🩺 ${isEn ? "Asthma / Bronchitis" : "الربو أو حساسية الصدر"}</button>
            <button type="button" class="buoy-option-chip" role="checkbox" aria-checked="false">🩸 ${isEn ? "High Blood Pressure" : "ارتفاع ضغط الدم"}</button>
            <button type="button" class="buoy-option-chip" role="checkbox" aria-checked="false">🛡️ ${isEn ? "No chronic conditions" : "لا توجد أمراض مزمنة"}</button>
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="buoy-step-content-section">
          <div class="buoy-summary-card">
            <h4>${isEn ? "Summary of Responses" : "ملخص إجابات التقييم"}</h4>
            <p>${isEn ? "All 3 preliminary sections complete. Ready to generate AI triage recommendation." : "تم اكتمال المراحل الثلاث الأولية بنجاح. جاهز لتوليد التوجيه السريري الذكي."}</p>
          </div>
        </div>
      `;
    }

    var nextBtnLabel = metrics.isLastStep
      ? (isEn ? "Submit Clinical Assessment" : "إرسال التقييم السريري")
      : (isEn ? "Continue to Step " + (stepNum + 1) : "متابعة الخطوة " + (stepNum + 1));

    var prevBtnLabel = isEn ? "Back" : "الرجوع";

    return `
      <div class="buoy-card-container" dir="${isEn ? "ltr" : "rtl"}">
        <div class="buoy-card-header">
          <span class="buoy-card-icon">${stepObj.icon}</span>
          <div>
            <h4 class="buoy-card-title">${escapeHtml(title)}</h4>
            <p class="buoy-card-desc">${escapeHtml(desc)}</p>
          </div>
        </div>

        <div class="buoy-card-body">
          ${bodyHtml}
        </div>

        <div class="buoy-card-footer">
          <button type="button"
                  id="buoy_btn_prev"
                  class="buoy-nav-btn buoy-btn-secondary"
                  ${metrics.isFirstStep ? "disabled" : ""}
                  aria-label="${escapeHtml(prevBtnLabel)}">
            <span>${isEn ? "←" : "→"}</span>
            <span>${escapeHtml(prevBtnLabel)}</span>
          </button>

          <button type="button"
                  id="buoy_btn_next"
                  class="buoy-nav-btn buoy-btn-primary"
                  aria-label="${escapeHtml(nextBtnLabel)}">
            <span>${escapeHtml(nextBtnLabel)}</span>
            <span>${isEn ? "→" : "←"}</span>
          </button>
        </div>
      </div>
    `;
  }

  /**
   * Showcase component integrating the step progress bar, sticky preview, and card.
   */
  function renderBuoyProgressShowcase(state, options) {
    var st = state || {};
    var opt = options || {};
    var currentStep = opt.currentStep || st.currentStep || 2;
    var lang = opt.lang || st.lang || "ar";

    return `
      <div class="buoy-showcase-container" data-buoy-showcase="true">
        ${renderStepProgressBar({ currentStep: currentStep, lang: lang })}
        ${renderAssessmentStepCard(currentStep, { lang: lang })}
      </div>
    `;
  }

  // =========================================================================
  // 5. ACCESSIBILITY & USABILITY AUDITOR
  // =========================================================================

  function auditStepProgress(html) {
    var str = String(html || "");
    var failures = [];
    var checks = [];

    // Check 1: role="progressbar" present
    if (str.indexOf('role="progressbar"') !== -1) {
      checks.push("ROLE_PROGRESSBAR_PRESENT");
    } else {
      failures.push("MISSING_ROLE_PROGRESSBAR");
    }

    // Check 2: aria-valuenow present
    if (str.indexOf('aria-valuenow="') !== -1) {
      checks.push("ARIA_VALUENOW_PRESENT");
    } else {
      failures.push("MISSING_ARIA_VALUENOW");
    }

    // Check 3: aria-valuemin and aria-valuemax
    if (str.indexOf('aria-valuemin="0"') !== -1 && str.indexOf('aria-valuemax="100"') !== -1) {
      checks.push("ARIA_MIN_MAX_BOUNDS_VALID");
    } else {
      failures.push("MISSING_ARIA_BOUNDS");
    }

    // Check 4: aria-current="step" on active step
    if (str.indexOf('aria-current="step"') !== -1) {
      checks.push("ARIA_CURRENT_STEP_PRESENT");
    } else {
      failures.push("MISSING_ARIA_CURRENT_STEP");
    }

    // Check 5: BiDi isolation present (<bdi>)
    if (str.indexOf("<bdi>") !== -1) {
      checks.push("BIDI_ISOLATION_PRESENT");
    } else {
      failures.push("MISSING_BIDI_ISOLATION");
    }

    // Check 6: Stepper segmented list <ol>
    if (str.indexOf("<ol class=") !== -1) {
      checks.push("SEMANTIC_ORDERED_STEPPER_LIST");
    } else {
      failures.push("MISSING_ORDERED_STEPPER_LIST");
    }

    var total = checks.length + failures.length;
    var score = total > 0 ? Math.round((checks.length / total) * 100) : 100;

    return {
      score: score,
      isCompliant: failures.length === 0,
      passedChecks: checks,
      failures: failures
    };
  }

  // =========================================================================
  // 6. EXPORTS
  // =========================================================================

  var BuoyStepProgressUI = {
    BUOY_CLINICAL_STEPS: BUOY_CLINICAL_STEPS,
    escapeHtml: escapeHtml,
    calculateProgress: calculateProgress,
    renderStepProgressBar: renderStepProgressBar,
    renderStickyMobileProgressHeader: renderStickyMobileProgressHeader,
    renderAssessmentStepCard: renderAssessmentStepCard,
    renderBuoyProgressShowcase: renderBuoyProgressShowcase,
    auditStepProgress: auditStepProgress
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.BuoyStepProgressUI = BuoyStepProgressUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = BuoyStepProgressUI;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));

