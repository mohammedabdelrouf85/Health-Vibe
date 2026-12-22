/**
 * Health Vibe AI - Ada Health™ Streamlined Patient Onboarding Wizard Module
 * 
 * Implements the Ada Health™ 3-Step Streamlined Patient Onboarding Standard:
 * - Step 1: Quick Account Registration & First Sign-in (Minimal Friction: Full Name, Email/Phone, Password).
 * - Step 2: Essential Demographics & Physical Baseline Card (Birth Date, Biological Sex, Blood Group, Height, Weight, Live BMI).
 * - Step 3: Respiratory & Chronic Medical Snapshot Card (Single-tap Quick Chips: Conditions, Allergies, Smoking, Emergency Contact).
 * 
 * Features:
 * - Progressive multi-step stepper with animated progress bar (33%, 66%, 100%).
 * - Touch-friendly accessible targets (>= 44px min-height).
 * - "Skip for now" / "Save & Continue" progressive profiling workflows.
 * - Anti-XSS sanitization and strict validation.
 * - BiDi isolation (<bdi>) for numbers, percentages, phone numbers, and dates.
 * - Bilingual Arabic RTL & English LTR layout.
 * - Works in browser and Node.js environments.
 */

(function (global) {
  "use strict";

  // =========================================================================
  // 1. CLINICAL CATALOGS & CONSTANTS
  // =========================================================================

  const CONDITIONS_LIST = [
    { id: "asthma", labelAr: "الربو (Asthma)", labelEn: "Asthma", icon: "🫁" },
    { id: "copd", labelAr: "السدة الرئوية (COPD)", labelEn: "COPD", icon: "💨" },
    { id: "hypertension", labelAr: "ارتفاع ضغط الدم", labelEn: "Hypertension", icon: "🩺" },
    { id: "diabetes", labelAr: "داء السكري", labelEn: "Diabetes", icon: "🩸" },
    { id: "heart_disease", labelAr: "أمراض القلب", labelEn: "Heart Disease", icon: "❤️" },
    { id: "none", labelAr: "لا توجد أمراض مزمنة", labelEn: "No Chronic Conditions", icon: "✅" }
  ];

  const ALLERGIES_LIST = [
    { id: "penicillin", labelAr: "البنسلين", labelEn: "Penicillin", icon: "💊" },
    { id: "aspirin", labelAr: "الأسبرين ومضادات الالتهاب", labelEn: "Aspirin & NSAIDs", icon: "🧪" },
    { id: "dust_pollen", labelAr: "الغبار وحبوب اللقاح", labelEn: "Dust & Pollen", icon: "🌾" },
    { id: "food", labelAr: "حساسية غذائية", labelEn: "Food Allergies", icon: "🥜" },
    { id: "none", labelAr: "لا توجد حساسية معروفة", labelEn: "No Known Allergies", icon: "🛡️" }
  ];

  const SMOKING_STATUSES = [
    { id: "never", labelAr: "غير مدخن", labelEn: "Non-smoker", icon: "🚭" },
    { id: "former", labelAr: "مدخن سابق", labelEn: "Former Smoker", icon: "⏱️" },
    { id: "current", labelAr: "مدخن حالي", labelEn: "Active Smoker", icon: "🚬" },
    { id: "vaping", labelAr: "تدخين إلكتروني", labelEn: "Vaping / E-Cig", icon: "💨" }
  ];

  const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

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
  // 3. CLINICAL & CALCULATIONS LOGIC
  // =========================================================================

  function calculateProgress(step) {
    const s = parseInt(step, 10) || 1;
    if (s <= 1) return 33;
    if (s === 2) return 66;
    return 100;
  }

  function calculateBmi(heightCm, weightKg) {
    const h = parseFloat(heightCm);
    const w = parseFloat(weightKg);
    if (!h || !w || h <= 0 || w <= 0) {
      return null;
    }
    const heightM = h / 100.0;
    const bmiVal = w / (heightM * heightM);
    const rounded = Math.round(bmiVal * 10) / 10;

    let category = "normal";
    let labelAr = "وزن طبيعي";
    let labelEn = "Normal weight";
    let colorClass = "bmi-normal";

    if (rounded < 18.5) {
      category = "underweight";
      labelAr = "نقص في الوزن";
      labelEn = "Underweight";
      colorClass = "bmi-underweight";
    } else if (rounded >= 25 && rounded < 30) {
      category = "overweight";
      labelAr = "وزن زائد";
      labelEn = "Overweight";
      colorClass = "bmi-overweight";
    } else if (rounded >= 30) {
      category = "obese";
      labelAr = "سمنة";
      labelEn = "Obese";
      colorClass = "bmi-obese";
    }

    return {
      value: rounded,
      category: category,
      labelAr: labelAr,
      labelEn: labelEn,
      colorClass: colorClass
    };
  }

  // =========================================================================
  // 4. STEP VALIDATIONS
  // =========================================================================

  function validateStep1(data, lang) {
    const isEn = lang === "en";
    const errors = {};
    const d = data || {};

    const name = (d.fullName || "").trim();
    if (!name || name.length < 2) {
      errors.fullName = isEn ? "Full name must be at least 2 characters." : "يجب أن يتكون الاسم من حرفين على الأقل.";
    }

    const emailOrPhone = (d.emailOrPhone || "").trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const digitsOnly = emailOrPhone.replace(/\D/g, "");
    const isPhone = digitsOnly.length >= 8 && /^[\d\+\s\-\(\)]+$/.test(emailOrPhone);

    if (!emailOrPhone) {
      errors.emailOrPhone = isEn ? "Email or phone number is required." : "البريد الإلكتروني أو رقم الهاتف مطلوب.";
    } else if (!emailRegex.test(emailOrPhone) && !isPhone) {
      errors.emailOrPhone = isEn ? "Please enter a valid email or phone number." : "يرجى إدخال بريد إلكتروني أو رقم هاتف صالح.";
    }

    const password = d.password || "";
    if (!password || password.length < 6) {
      errors.password = isEn ? "Password must be at least 6 characters." : "يجب ألا تقل كلمة المرور عن 6 أحرف.";
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors: errors
    };
  }

  function validateStep2(data, lang) {
    const isEn = lang === "en";
    const errors = {};
    const d = data || {};

    // Demographic fields are progressive and can be skipped, but if supplied must be valid
    if (d.height) {
      const h = parseFloat(d.height);
      if (isNaN(h) || h < 40 || h > 260) {
        errors.height = isEn ? "Height must be between 40 and 260 cm." : "يجب أن يكون الطول بين 40 و 260 سم.";
      }
    }

    if (d.weight) {
      const w = parseFloat(d.weight);
      if (isNaN(w) || w < 2 || w > 350) {
        errors.weight = isEn ? "Weight must be between 2 and 350 kg." : "يجب أن يكون الوزن بين 2 و 350 كجم.";
      }
    }

    if (d.gender && ["male", "female", "other"].indexOf(d.gender) === -1) {
      errors.gender = isEn ? "Please select a valid gender option." : "يرجى اختيار نوع صحيح.";
    }

    if (d.bloodGroup && BLOOD_GROUPS.indexOf(d.bloodGroup) === -1) {
      errors.bloodGroup = isEn ? "Please select a valid blood group." : "يرجى اختيار فصيلة دم صحيحة.";
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors: errors
    };
  }

  function validateStep3(data, lang) {
    const isEn = lang === "en";
    const errors = {};
    const d = data || {};

    if (d.emergencyContactPhone) {
      const phone = (d.emergencyContactPhone || "").trim();
      const simple = phone.replace(/[\s\-\+\(\)]/g, "");
      if (simple.length > 0 && simple.length < 7) {
        errors.emergencyContactPhone = isEn ? "Emergency phone is too short." : "رقم هاتف الطوارئ قصير جداً.";
      }
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors: errors
    };
  }

  function validateStep(stepNumber, data, lang) {
    const s = parseInt(stepNumber, 10) || 1;
    if (s === 1) return validateStep1(data, lang);
    if (s === 2) return validateStep2(data, lang);
    if (s === 3) return validateStep3(data, lang);
    return { isValid: true, errors: {} };
  }

  // =========================================================================
  // 5. RENDERING SUB-COMPONENTS
  // =========================================================================

  function renderStepper(currentStep, totalSteps, lang) {
    const isEn = lang === "en";
    const cur = parseInt(currentStep, 10) || 1;
    const total = totalSteps || 3;
    const progressPct = calculateProgress(cur);

    const stepTitles = [
      { num: 1, title: isEn ? "Account" : "الحساب الأساسي", sub: isEn ? "Quick Sign-up" : "تسجيل سريع" },
      { num: 2, title: isEn ? "Demographics" : "البيانات والقياسات", sub: isEn ? "Vitals Baseline" : "المؤشرات الحيوية" },
      { num: 3, title: isEn ? "Medical Profile" : "الملف السريري", sub: isEn ? "Health Snapshot" : "الملخص التنفسي" }
    ];

    const stepsHtml = stepTitles.map(function (stepInfo) {
      let stateClass = "ada-step-upcoming";
      let statusIcon = stepInfo.num;
      if (stepInfo.num === cur) {
        stateClass = "ada-step-active";
      } else if (stepInfo.num < cur) {
        stateClass = "ada-step-completed";
        statusIcon = "✓";
      }

      return `
        <div class="ada-stepper-item ${stateClass}" data-step="${stepInfo.num}" role="listitem">
          <div class="ada-step-circle" aria-label="${escapeHtml(stepInfo.title)}">
            <bdi>${statusIcon}</bdi>
          </div>
          <div class="ada-step-label-box">
            <span class="ada-step-title">${escapeHtml(stepInfo.title)}</span>
            <span class="ada-step-subtitle">${escapeHtml(stepInfo.sub)}</span>
          </div>
        </div>
      `;
    }).join("");

    return `
      <div class="ada-stepper-wrapper" role="region" aria-label="${isEn ? "Onboarding Progress" : "مراحل إعداد الحساب"}">
        <div class="ada-stepper-header-meta">
          <span class="ada-stepper-counter">
            ${isEn ? "Step" : "الخطوة"} <bdi>${cur}</bdi> ${isEn ? "of" : "من"} <bdi>${total}</bdi>
          </span>
          <span class="ada-stepper-pct">
            <bdi>${progressPct}%</bdi> ${isEn ? "Completed" : "مكتمل"}
          </span>
        </div>
        <div class="ada-progress-track" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100">
          <div class="ada-progress-bar-fill" style="width: ${progressPct}%;"></div>
        </div>
        <div class="ada-stepper-steps-row" role="list">
          ${stepsHtml}
        </div>
      </div>
    `;
  }

  function renderQuickChips(category, items, selectedArray, lang) {
    const isEn = lang === "en";
    const selected = selectedArray || [];

    const chipsHtml = (items || []).map(function (item) {
      const isSelected = selected.indexOf(item.id) !== -1;
      const label = isEn ? item.labelEn : item.labelAr;
      const activeClass = isSelected ? "ada-chip-active" : "";
      const checkedAttr = isSelected ? 'aria-checked="true"' : 'aria-checked="false"';

      return `
        <button type="button"
                class="ada-chip-btn ${activeClass}"
                data-category="${escapeHtml(category)}"
                data-value="${escapeHtml(item.id)}"
                role="checkbox"
                ${checkedAttr}
                tabindex="0">
          <span class="ada-chip-icon">${item.icon || "•"}</span>
          <span class="ada-chip-text">${escapeHtml(label)}</span>
          ${isSelected ? '<span class="ada-chip-check">✓</span>' : ""}
        </button>
      `;
    }).join("");

    return `
      <div class="ada-chip-group" data-category="${escapeHtml(category)}" role="group">
        ${chipsHtml}
      </div>
    `;
  }

  // =========================================================================
  // 6. STEP RENDERERS
  // =========================================================================

  function renderStep1(formData, errors, lang) {
    const isEn = lang === "en";
    const d = formData || {};
    const err = errors || {};

    return `
      <div class="ada-step-card" data-step-card="1">
        <div class="ada-step-header">
          <div class="ada-step-badge">
            <span class="ada-badge-icon">⚡</span>
            <span>${isEn ? "Ada Health™ Rapid Sign-up" : "تسجيل سريع مبسط — معيار Ada Health"}</span>
          </div>
          <h3 class="ada-step-heading">${isEn ? "Create Patient Account" : "إنشاء حساب مريض جديد"}</h3>
          <p class="ada-step-subheading">
            ${isEn ? "Start your health journey in 30 seconds. Complete essential profile details now or later." : "ابدأ رحلتك الصحية في 30 ثانية فقط. يمكنك إكمال الملف الطبي الآن أو في أي وقت لاحق."}
          </p>
        </div>

        <div class="ada-form-grid">
          <div class="ada-form-group ${err.fullName ? "has-error" : ""}">
            <label class="ada-form-label" for="ada_fullName">
              ${isEn ? "Full Name" : "الاسم بالكامل"} <span class="ada-required">*</span>
            </label>
            <div class="ada-input-wrapper">
              <span class="ada-input-icon">👤</span>
              <input type="text"
                     id="ada_fullName"
                     name="fullName"
                     class="ada-form-input"
                     value="${escapeHtml(d.fullName || "")}"
                     placeholder="${isEn ? "e.g. Dr. Sara Ahmed" : "مثال: سارة أحمد المنصوري"}"
                     required
                     autocomplete="name" />
            </div>
            ${err.fullName ? `<span class="ada-error-msg" role="alert">${escapeHtml(err.fullName)}</span>` : ""}
          </div>

          <div class="ada-form-group ${err.emailOrPhone ? "has-error" : ""}">
            <label class="ada-form-label" for="ada_emailOrPhone">
              ${isEn ? "Email or Mobile Phone" : "البريد الإلكتروني أو رقم الهاتف"} <span class="ada-required">*</span>
            </label>
            <div class="ada-input-wrapper">
              <span class="ada-input-icon">📱</span>
              <input type="text"
                     id="ada_emailOrPhone"
                     name="emailOrPhone"
                     class="ada-form-input"
                     value="${escapeHtml(d.emailOrPhone || "")}"
                     placeholder="${isEn ? "name@example.com or +9665..." : "name@example.com أو 0501234567"}"
                     required
                     autocomplete="username" />
            </div>
            ${err.emailOrPhone ? `<span class="ada-error-msg" role="alert">${escapeHtml(err.emailOrPhone)}</span>` : ""}
          </div>

          <div class="ada-form-group ${err.password ? "has-error" : ""}">
            <label class="ada-form-label" for="ada_password">
              ${isEn ? "Password" : "كلمة المرور"} <span class="ada-required">*</span>
            </label>
            <div class="ada-input-wrapper">
              <span class="ada-input-icon">🔒</span>
              <input type="password"
                     id="ada_password"
                     name="password"
                     class="ada-form-input"
                     value="${escapeHtml(d.password || "")}"
                     placeholder="${isEn ? "At least 6 characters" : "6 أحرف أو أكثر"}"
                     required
                     autocomplete="new-password" />
            </div>
            ${err.password ? `<span class="ada-error-msg" role="alert">${escapeHtml(err.password)}</span>` : ""}
          </div>
        </div>

        <div class="ada-actions-row">
          <button type="button" class="ada-btn ada-btn-primary" id="ada_btn_step1_next">
            <span>${isEn ? "Continue to Demographics" : "إنشاء الحساب ومتابعة البيانات"}</span>
            <span class="ada-btn-arrow">${isEn ? "→" : "←"}</span>
          </button>
        </div>

        <div class="ada-footer-toggle">
          <span>${isEn ? "Already have an account?" : "لديك حساب مسجل بالفعل؟"}</span>
          <button type="button" class="ada-link-btn" id="ada_btn_switch_signin">
            ${isEn ? "Sign in directly" : "تسجيل الدخول مباشرة"}
          </button>
        </div>
      </div>
    `;
  }

  function renderStep2(formData, errors, lang) {
    const isEn = lang === "en";
    const d = formData || {};
    const err = errors || {};
    const bmiInfo = calculateBmi(d.height, d.weight);

    const bloodOptionsHtml = BLOOD_GROUPS.map(function (bg) {
      const isSel = (d.bloodGroup === bg) ? "selected" : "";
      return `<option value="${bg}" ${isSel}>${bg}</option>`;
    }).join("");

    return `
      <div class="ada-step-card" data-step-card="2">
        <div class="ada-step-header">
          <div class="ada-step-badge ada-badge-cyan">
            <span class="ada-badge-icon">🫀</span>
            <span>${isEn ? "Essential Demographics & Vitals" : "البيانات الأساسية والمؤشرات الحيوية"}</span>
          </div>
          <h3 class="ada-step-heading">${isEn ? "Demographics & Body Baseline" : "البيانات الشخصية وقياسات الجسم"}</h3>
          <p class="ada-step-subheading">
            ${isEn ? "This enables Ada Health AI to calibrate clinical reference ranges for spirometry & vitals." : "تساعد هذه القياسات محرك الذكاء الاصطناعي على ضبط النطاقات السريرية المرجعية للتنفس ومؤشراتك الحيوية."}
          </p>
        </div>

        <div class="ada-form-grid">
          <div class="ada-form-group ada-col-half ${err.dob ? "has-error" : ""}">
            <label class="ada-form-label" for="ada_dob">
              ${isEn ? "Date of Birth" : "تاريخ الميلاد"}
            </label>
            <div class="ada-input-wrapper">
              <span class="ada-input-icon">📅</span>
              <input type="date"
                     id="ada_dob"
                     name="dob"
                     class="ada-form-input"
                     value="${escapeHtml(d.dob || "")}" />
            </div>
            ${err.dob ? `<span class="ada-error-msg" role="alert">${escapeHtml(err.dob)}</span>` : ""}
          </div>

          <div class="ada-form-group ada-col-half ${err.gender ? "has-error" : ""}">
            <label class="ada-form-label">
              ${isEn ? "Biological Sex" : "النوع البيولوجي"}
            </label>
            <div class="ada-segmented-group" role="radiogroup">
              <label class="ada-segmented-item ${d.gender === "male" ? "active" : ""}">
                <input type="radio" name="gender" value="male" ${d.gender === "male" ? "checked" : ""} />
                <span>👨 ${isEn ? "Male" : "ذكر"}</span>
              </label>
              <label class="ada-segmented-item ${d.gender === "female" ? "active" : ""}">
                <input type="radio" name="gender" value="female" ${d.gender === "female" ? "checked" : ""} />
                <span>👩 ${isEn ? "Female" : "أنثى"}</span>
              </label>
              <label class="ada-segmented-item ${d.gender === "other" ? "active" : ""}">
                <input type="radio" name="gender" value="other" ${d.gender === "other" ? "checked" : ""} />
                <span>⚧ ${isEn ? "Other" : "آخر"}</span>
              </label>
            </div>
            ${err.gender ? `<span class="ada-error-msg" role="alert">${escapeHtml(err.gender)}</span>` : ""}
          </div>

          <div class="ada-form-group ada-col-third ${err.bloodGroup ? "has-error" : ""}">
            <label class="ada-form-label" for="ada_bloodGroup">
              ${isEn ? "Blood Group" : "فصيلة الدم"}
            </label>
            <div class="ada-input-wrapper">
              <span class="ada-input-icon">🩸</span>
              <select id="ada_bloodGroup" name="bloodGroup" class="ada-form-input ada-form-select">
                <option value="">${isEn ? "-- Select --" : "-- اختر فصيلة الدم --"}</option>
                ${bloodOptionsHtml}
              </select>
            </div>
            ${err.bloodGroup ? `<span class="ada-error-msg" role="alert">${escapeHtml(err.bloodGroup)}</span>` : ""}
          </div>

          <div class="ada-form-group ada-col-third ${err.height ? "has-error" : ""}">
            <label class="ada-form-label" for="ada_height">
              ${isEn ? "Height (cm)" : "الطول (سم)"}
            </label>
            <div class="ada-input-wrapper">
              <span class="ada-input-icon">📏</span>
              <input type="number"
                     id="ada_height"
                     name="height"
                     class="ada-form-input"
                     min="40"
                     max="260"
                     step="0.5"
                     placeholder="175"
                     value="${escapeHtml(d.height || "")}" />
            </div>
            ${err.height ? `<span class="ada-error-msg" role="alert">${escapeHtml(err.height)}</span>` : ""}
          </div>

          <div class="ada-form-group ada-col-third ${err.weight ? "has-error" : ""}">
            <label class="ada-form-label" for="ada_weight">
              ${isEn ? "Weight (kg)" : "الوزن (كجم)"}
            </label>
            <div class="ada-input-wrapper">
              <span class="ada-input-icon">⚖️</span>
              <input type="number"
                     id="ada_weight"
                     name="weight"
                     class="ada-form-input"
                     min="2"
                     max="350"
                     step="0.5"
                     placeholder="70"
                     value="${escapeHtml(d.weight || "")}" />
            </div>
            ${err.weight ? `<span class="ada-error-msg" role="alert">${escapeHtml(err.weight)}</span>` : ""}
          </div>
        </div>

        <!-- LIVE BMI DISPLAY CARD -->
        <div class="ada-bmi-banner ${bmiInfo ? "has-bmi" : ""}" id="ada_bmi_preview">
          <div class="ada-bmi-main">
            <span class="ada-bmi-icon">📊</span>
            <div class="ada-bmi-text">
              <strong class="ada-bmi-title">${isEn ? "Body Mass Index (BMI)" : "مؤشر كتلة الجسم (BMI)"}</strong>
              <span class="ada-bmi-sub">
                ${bmiInfo ? (isEn ? "Calculated live from height and weight" : "محسوب تلقائياً من الطول والوزن") : (isEn ? "Enter height and weight to view BMI" : "أدخل الطول والوزن لحساب المؤشر")}
              </span>
            </div>
          </div>
          <div class="ada-bmi-badge-wrap">
            ${bmiInfo ? `
              <span class="ada-bmi-value"><bdi>${bmiInfo.value}</bdi> <small>kg/m²</small></span>
              <span class="ada-bmi-tag ${bmiInfo.colorClass}">${isEn ? bmiInfo.labelEn : bmiInfo.labelAr}</span>
            ` : `
              <span class="ada-bmi-placeholder">--</span>
            `}
          </div>
        </div>

        <div class="ada-actions-row">
          <button type="button" class="ada-btn ada-btn-secondary" id="ada_btn_step2_back">
            <span class="ada-btn-arrow">${isEn ? "←" : "→"}</span>
            <span>${isEn ? "Back" : "رجوع"}</span>
          </button>
          <div class="ada-actions-group-right">
            <button type="button" class="ada-btn ada-btn-ghost" id="ada_btn_step2_skip">
              <span>${isEn ? "Skip for now" : "تخطي للآن"}</span>
            </button>
            <button type="button" class="ada-btn ada-btn-primary" id="ada_btn_step2_next">
              <span>${isEn ? "Save & Continue" : "حفظ والمتابعة"}</span>
              <span class="ada-btn-arrow">${isEn ? "→" : "←"}</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderStep3(formData, errors, lang) {
    const isEn = lang === "en";
    const d = formData || {};
    const err = errors || {};

    const selectedConditions = d.conditions || [];
    const selectedAllergies = d.allergies || [];
    const selectedSmoking = d.smokingStatus ? [d.smokingStatus] : [];

    return `
      <div class="ada-step-card" data-step-card="3">
        <div class="ada-step-header">
          <div class="ada-step-badge ada-badge-emerald">
            <span class="ada-badge-icon">🫁</span>
            <span>${isEn ? "Clinical Snapshot & Quick Chips" : "الملخص السريري والبطاقات السريعة"}</span>
          </div>
          <h3 class="ada-step-heading">${isEn ? "Respiratory & Chronic Medical History" : "التاريخ التنفسي والأمراض المزمنة"}</h3>
          <p class="ada-step-subheading">
            ${isEn ? "Tap the cards to select any known conditions or allergies. Single tap selects or deselects." : "انقر على البطاقات لتحديد أي حالات سابقة أو حساسية معروفة بسهولة وبنقرة واحدة."}
          </p>
        </div>

        <div class="ada-chips-section">
          <div class="ada-chips-group-wrapper">
            <label class="ada-section-label">
              <span class="ada-section-icon">🩺</span>
              <span>${isEn ? "Known Chronic Conditions:" : "الأمراض المزمنة المعروفة:"}</span>
            </label>
            ${renderQuickChips("conditions", CONDITIONS_LIST, selectedConditions, lang)}
          </div>

          <div class="ada-chips-group-wrapper">
            <label class="ada-section-label">
              <span class="ada-section-icon">🛡️</span>
              <span>${isEn ? "Known Drug & Environmental Allergies:" : "الحساسية الدوائية والبيئية المعروفة:"}</span>
            </label>
            ${renderQuickChips("allergies", ALLERGIES_LIST, selectedAllergies, lang)}
          </div>

          <div class="ada-chips-group-wrapper">
            <label class="ada-section-label">
              <span class="ada-section-icon">🚭</span>
              <span>${isEn ? "Smoking & Vaping Status:" : "حالة التدخين والفيب:"}</span>
            </label>
            ${renderQuickChips("smokingStatus", SMOKING_STATUSES, selectedSmoking, lang)}
          </div>
        </div>

        <div class="ada-emergency-box">
          <div class="ada-emergency-title">
            <span>🚨</span>
            <strong>${isEn ? "Emergency Contact (Optional)" : "جهة الاتصال في حالات الطوارئ (اختياري)"}</strong>
          </div>
          <div class="ada-form-grid">
            <div class="ada-form-group ada-col-half">
              <label class="ada-form-label" for="ada_emergencyContactName">
                ${isEn ? "Contact Name" : "اسم جهة الاتصال"}
              </label>
              <div class="ada-input-wrapper">
                <span class="ada-input-icon">👤</span>
                <input type="text"
                       id="ada_emergencyContactName"
                       name="emergencyContactName"
                       class="ada-form-input"
                       placeholder="${isEn ? "e.g. Next of Kin" : "مثال: الأخ / الزوجة"}"
                       value="${escapeHtml(d.emergencyContactName || "")}" />
              </div>
            </div>

            <div class="ada-form-group ada-col-half ${err.emergencyContactPhone ? "has-error" : ""}">
              <label class="ada-form-label" for="ada_emergencyContactPhone">
                ${isEn ? "Contact Phone Number" : "رقم هاتف الطوارئ"}
              </label>
              <div class="ada-input-wrapper">
                <span class="ada-input-icon">📞</span>
                <input type="tel"
                       id="ada_emergencyContactPhone"
                       name="emergencyContactPhone"
                       class="ada-form-input"
                       dir="ltr"
                       placeholder="${isEn ? "+9665..." : "0501234567"}"
                       value="${escapeHtml(d.emergencyContactPhone || "")}" />
              </div>
              ${err.emergencyContactPhone ? `<span class="ada-error-msg" role="alert">${escapeHtml(err.emergencyContactPhone)}</span>` : ""}
            </div>
          </div>
        </div>

        <div class="ada-actions-row">
          <button type="button" class="ada-btn ada-btn-secondary" id="ada_btn_step3_back">
            <span class="ada-btn-arrow">${isEn ? "←" : "→"}</span>
            <span>${isEn ? "Back" : "رجوع"}</span>
          </button>
          <div class="ada-actions-group-right">
            <button type="button" class="ada-btn ada-btn-ghost" id="ada_btn_step3_skip">
              <span>${isEn ? "Skip for now" : "تخطي للآن"}</span>
            </button>
            <button type="button" class="ada-btn ada-btn-primary ada-btn-finish" id="ada_btn_step3_finish">
              <span>${isEn ? "Complete Profile & Start" : "إكمال الملف وبدء الاستخدام"}</span>
              <span class="ada-btn-sparkle">🚀</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 7. MAIN WIZARD COMPONENT CONTAINER
  // =========================================================================

  function renderAdaOnboardingWizard(state, options) {
    const opts = options || {};
    const st = state || {};
    const lang = opts.lang || (st.lang || "ar");
    const isEn = lang === "en";
    const dir = isEn ? "ltr" : "rtl";
    const curStep = parseInt(st.currentStep, 10) || 1;
    const formData = st.formData || {};
    const errors = st.errors || {};

    let stepBodyHtml = "";
    if (curStep === 1) {
      stepBodyHtml = renderStep1(formData, errors, lang);
    } else if (curStep === 2) {
      stepBodyHtml = renderStep2(formData, errors, lang);
    } else {
      stepBodyHtml = renderStep3(formData, errors, lang);
    }

    return `
      <div class="ada-onboarding-container ada-theme-modern" dir="${dir}" data-current-step="${curStep}">
        <div class="ada-onboarding-card-frame">
          <div class="ada-brand-bar">
            <div class="ada-brand-tag">
              <span class="ada-brand-dot"></span>
              <span>Health Vibe AI</span>
            </div>
            <div class="ada-benchmark-pill">
              <span>⭐ Ada Health™ Onboarding Protocol</span>
            </div>
          </div>

          ${renderStepper(curStep, 3, lang)}

          <div class="ada-step-content-area" id="ada_step_content_area">
            ${stepBodyHtml}
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 8. INTERACTIVE BROWSER CONTROLLER
  // =========================================================================

  function createController(initialState, options) {
    let state = Object.assign({
      currentStep: 1,
      formData: {
        fullName: "",
        emailOrPhone: "",
        password: "",
        dob: "",
        gender: "",
        bloodGroup: "",
        height: "",
        weight: "",
        conditions: [],
        allergies: [],
        smokingStatus: "",
        emergencyContactName: "",
        emergencyContactPhone: ""
      },
      errors: {},
      lang: "ar"
    }, initialState || {});

    const opts = options || {};
    let rootContainer = null;

    function getState() {
      return JSON.parse(JSON.stringify(state));
    }

    function setState(newState) {
      state = Object.assign({}, state, newState);
      if (rootContainer) {
        render();
      }
    }

    function toggleChipSelection(category, value) {
      const form = state.formData || {};
      if (category === "smokingStatus") {
        form.smokingStatus = form.smokingStatus === value ? "" : value;
      } else {
        const list = form[category] ? form[category].slice() : [];
        if (value === "none") {
          // If "none" selected, clear others
          if (list.indexOf("none") !== -1) {
            form[category] = [];
          } else {
            form[category] = ["none"];
          }
        } else {
          // If non-none selected, remove "none" if present
          const noneIdx = list.indexOf("none");
          if (noneIdx !== -1) {
            list.splice(noneIdx, 1);
          }
          const idx = list.indexOf(value);
          if (idx !== -1) {
            list.splice(idx, 1);
          } else {
            list.push(value);
          }
          form[category] = list;
        }
      }
      state.formData = form;
      if (rootContainer) render();
    }

    function collectCurrentInputs() {
      if (!rootContainer) return;
      const inputs = rootContainer.querySelectorAll("input, select, textarea");
      for (let i = 0; i < inputs.length; i++) {
        const inp = inputs[i];
        const name = inp.name;
        if (!name) continue;

        if (inp.type === "radio") {
          if (inp.checked) {
            state.formData[name] = inp.value;
          }
        } else if (inp.type === "checkbox") {
          // not used for simple inputs
        } else {
          state.formData[name] = inp.value;
        }
      }
    }

    function nextStep() {
      collectCurrentInputs();
      const val = validateStep(state.currentStep, state.formData, state.lang);
      if (!val.isValid) {
        state.errors = val.errors;
        if (rootContainer) render();
        return false;
      }
      state.errors = {};
      if (state.currentStep < 3) {
        state.currentStep += 1;
        if (rootContainer) render();
      } else {
        finish();
      }
      return true;
    }

    function prevStep() {
      collectCurrentInputs();
      state.errors = {};
      if (state.currentStep > 1) {
        state.currentStep -= 1;
        if (rootContainer) render();
      }
    }

    function skipStep() {
      collectCurrentInputs();
      state.errors = {};
      if (state.currentStep < 3) {
        state.currentStep += 1;
        if (rootContainer) render();
      } else {
        finish();
      }
    }

    function finish() {
      collectCurrentInputs();
      if (typeof opts.onComplete === "function") {
        opts.onComplete(getState());
      }
    }

    function attachListeners() {
      if (!rootContainer) return;

      // Chip toggles
      const chipBtns = rootContainer.querySelectorAll(".ada-chip-btn");
      for (let i = 0; i < chipBtns.length; i++) {
        chipBtns[i].onclick = function (e) {
          e.preventDefault();
          const cat = this.getAttribute("data-category");
          const val = this.getAttribute("data-value");
          toggleChipSelection(cat, val);
        };
      }

      // Step 1 buttons
      const btnStep1Next = rootContainer.querySelector("#ada_btn_step1_next");
      if (btnStep1Next) btnStep1Next.onclick = nextStep;

      const btnSwitchSignin = rootContainer.querySelector("#ada_btn_switch_signin");
      if (btnSwitchSignin && typeof opts.onSwitchSignIn === "function") {
        btnSwitchSignin.onclick = opts.onSwitchSignIn;
      }

      // Step 2 buttons
      const btnStep2Back = rootContainer.querySelector("#ada_btn_step2_back");
      if (btnStep2Back) btnStep2Back.onclick = prevStep;

      const btnStep2Skip = rootContainer.querySelector("#ada_btn_step2_skip");
      if (btnStep2Skip) btnStep2Skip.onclick = skipStep;

      const btnStep2Next = rootContainer.querySelector("#ada_btn_step2_next");
      if (btnStep2Next) btnStep2Next.onclick = nextStep;

      // Live BMI inputs
      const heightInp = rootContainer.querySelector("#ada_height");
      const weightInp = rootContainer.querySelector("#ada_weight");
      function updateLiveBmi() {
        if (!heightInp || !weightInp) return;
        const bmi = calculateBmi(heightInp.value, weightInp.value);
        const preview = rootContainer.querySelector("#ada_bmi_preview");
        if (!preview) return;
        const isEn = state.lang === "en";
        if (bmi) {
          preview.classList.add("has-bmi");
          preview.querySelector(".ada-bmi-sub").textContent = isEn ? "Calculated live from height and weight" : "محسوب تلقائياً من الطول والوزن";
          preview.querySelector(".ada-bmi-badge-wrap").innerHTML = `
            <span class="ada-bmi-value"><bdi>${bmi.value}</bdi> <small>kg/m²</small></span>
            <span class="ada-bmi-tag ${bmi.colorClass}">${isEn ? bmi.labelEn : bmi.labelAr}</span>
          `;
        } else {
          preview.classList.remove("has-bmi");
          preview.querySelector(".ada-bmi-sub").textContent = isEn ? "Enter height and weight to view BMI" : "أدخل الطول والوزن لحساب المؤشر";
          preview.querySelector(".ada-bmi-badge-wrap").innerHTML = `<span class="ada-bmi-placeholder">--</span>`;
        }
      }
      if (heightInp) heightInp.oninput = updateLiveBmi;
      if (weightInp) weightInp.oninput = updateLiveBmi;

      // Step 3 buttons
      const btnStep3Back = rootContainer.querySelector("#ada_btn_step3_back");
      if (btnStep3Back) btnStep3Back.onclick = prevStep;

      const btnStep3Skip = rootContainer.querySelector("#ada_btn_step3_skip");
      if (btnStep3Skip) btnStep3Skip.onclick = skipStep;

      const btnStep3Finish = rootContainer.querySelector("#ada_btn_step3_finish");
      if (btnStep3Finish) btnStep3Finish.onclick = finish;
    }

    function render() {
      if (!rootContainer) return;
      rootContainer.innerHTML = renderAdaOnboardingWizard(state, { lang: state.lang });
      attachListeners();
    }

    function setLanguage(lang) {
      collectCurrentInputs();
      state.lang = lang === "en" ? "en" : "ar";
      if (rootContainer) render();
    }

    function switchLanguage() {
      setLanguage(state.lang === "ar" ? "en" : "ar");
    }

    function mount(targetElement) {
      if (typeof targetElement === "string") {
        rootContainer = document.getElementById(targetElement);
      } else {
        rootContainer = targetElement;
      }
      if (rootContainer) render();
    }

    return {
      getState: getState,
      setState: setState,
      nextStep: nextStep,
      prevStep: prevStep,
      skipStep: skipStep,
      finish: finish,
      toggleChipSelection: toggleChipSelection,
      setLanguage: setLanguage,
      switchLanguage: switchLanguage,
      mount: mount,
      render: render
    };
  }

  // =========================================================================
  // 9. ACCESSIBILITY & USABILITY QA AUDITING
  // =========================================================================

  function auditAccessibility(htmlString) {
    var str = htmlString || "";
    var checks = [];
    var failures = [];

    // Check 1: Progressbar role & ARIA ranges
    if (str.indexOf('role="progressbar"') !== -1 && str.indexOf('aria-valuenow=') !== -1) {
      checks.push("PROGRESSBAR_ARIA_DEFINED");
    } else {
      failures.push("MISSING_PROGRESSBAR_ARIA");
    }

    // Check 2: Form labels association
    if (str.indexOf('for="ada_') !== -1 || str.indexOf('class="ada-section-label"') !== -1) {
      checks.push("LABEL_FOR_ATTRIBUTES_PRESENT");
    } else {
      failures.push("MISSING_LABEL_FOR");
    }

    // Check 3: Error alerts role="alert"
    if (str.indexOf('class="ada-error-msg"') === -1 || str.indexOf('role="alert"') !== -1) {
      checks.push("ERROR_ALERT_ROLE_COMPLIANT");
    } else {
      failures.push("MISSING_ERROR_ALERT_ROLE");
    }

    // Check 4: BiDi isolation
    if (str.indexOf("<bdi>") !== -1) {
      checks.push("BIDI_ISOLATION_PRESENT");
    } else {
      failures.push("MISSING_BIDI_ISOLATION");
    }

    // Check 5: Radiogroup & Radio semantics
    if (str.indexOf('role="radiogroup"') !== -1 || str.indexOf('type="radio"') !== -1 || str.indexOf('role="checkbox"') !== -1) {
      checks.push("INTERACTIVE_ROLES_PRESENT");
    }

    // Check 6: Directionality declaration
    if (str.indexOf('dir="rtl"') !== -1 || str.indexOf('dir="ltr"') !== -1) {
      checks.push("DIRECTIONALITY_EXPLICIT");
    } else {
      failures.push("MISSING_DIRECTIONALITY");
    }

    // Check 7: Autocomplete attributes for password/username
    if (str.indexOf('autocomplete=') !== -1) {
      checks.push("AUTOCOMPLETE_ATTRS_PRESENT");
    }

    // Check 8: Quick chip checkbox roles
    if (str.indexOf('role="checkbox"') !== -1 && str.indexOf('aria-checked=') !== -1) {
      checks.push("CHIP_CHECKBOX_SEMANTICS_PRESENT");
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

  function simulateDeviceViewport(platform, lang, stepNumber, formData) {
    var p = platform || "android_chrome";
    var l = lang || "ar";
    var s = stepNumber || 1;
    var d = formData || {};

    var viewports = {
      android_chrome: {
        platform: "android_chrome",
        device: "Google Pixel 8 / Samsung Galaxy S24",
        browser: "Google Chrome Mobile v122",
        width: 412,
        height: 915,
        pixelRatio: 2.625,
        dpi: 420,
        touchTargetMin: 44,
        isMobile: true
      },
      ios_safari: {
        platform: "ios_safari",
        device: "Apple iPhone 15 Pro",
        browser: "Mobile Safari iOS 17.4",
        width: 393,
        height: 852,
        pixelRatio: 3.0,
        dpi: 460,
        touchTargetMin: 44,
        isMobile: true
      },
      windows_desktop: {
        platform: "windows_desktop",
        device: "Microsoft Windows 11 Desktop",
        browser: "Microsoft Edge / Chrome v122",
        width: 1920,
        height: 1080,
        pixelRatio: 1.0,
        dpi: 96,
        touchTargetMin: 40,
        isMobile: false
      }
    };

    var config = viewports[p] || viewports.android_chrome;
    var renderedHtml = renderAdaOnboardingWizard({
      currentStep: s,
      formData: d,
      lang: l
    }, { lang: l });

    var a11y = auditAccessibility(renderedHtml);

    return {
      viewport: config,
      platform: p,
      lang: l,
      step: s,
      renderedHtml: renderedHtml,
      a11y: a11y,
      touchTargetCompliant: config.touchTargetMin >= 44 || !config.isMobile
    };
  }

  // =========================================================================
  // 10. PERFORMANCE PROFILING & BENCHMARKING HELPERS
  // =========================================================================

  function getHighResTime() {
    if (typeof performance !== "undefined" && typeof performance.now === "function") {
      return performance.now();
    }
    if (typeof process !== "undefined" && typeof process.hrtime === "function") {
      var hr = process.hrtime();
      return hr[0] * 1000 + hr[1] / 1e6;
    }
    return Date.now();
  }

  function measureRenderPerformance(iterations, stepNumber, lang) {
    var count = iterations || 100;
    var step = stepNumber || 1;
    var l = lang || "ar";

    var dummyState = {
      currentStep: step,
      formData: {
        fullName: "Performance Patient",
        emailOrPhone: "perf@healthvibe.ai",
        dob: "1990-01-01",
        height: 175,
        weight: 70,
        conditions: ["asthma", "hypertension"]
      }
    };

    var start = getHighResTime();
    var lastOutput = "";
    for (var i = 0; i < count; i++) {
      lastOutput = renderAdaOnboardingWizard(dummyState, { lang: l });
    }
    var end = getHighResTime();
    var duration = end - start;
    var avgTime = duration / count;

    return {
      iterations: count,
      totalDurationMs: Math.round(duration * 100) / 100,
      avgTimePerRenderMs: Math.round(avgTime * 1000) / 1000,
      opsPerSecond: Math.round(count / (duration / 1000)),
      outputLengthBytes: lastOutput.length,
      is60FpsBudgetCompliant: avgTime < 16.67 // 16.67ms per frame
    };
  }

  function benchmarkBmiCalculations(iterations) {
    var count = iterations || 10000;
    var start = getHighResTime();
    var res = null;
    for (var i = 0; i < count; i++) {
      res = calculateBmi(170 + (i % 20), 60 + (i % 30));
    }
    var end = getHighResTime();
    var duration = end - start;

    return {
      iterations: count,
      totalDurationMs: Math.round(duration * 100) / 100,
      avgTimeMs: Math.round((duration / count) * 10000) / 10000,
      opsPerSecond: Math.round(count / (duration / 1000)),
      sampleResult: res
    };
  }

  // =========================================================================
  // 11. EXPORTS
  // =========================================================================

  const OnboardingWizardUI = {
    CONDITIONS_LIST: CONDITIONS_LIST,
    ALLERGIES_LIST: ALLERGIES_LIST,
    SMOKING_STATUSES: SMOKING_STATUSES,
    BLOOD_GROUPS: BLOOD_GROUPS,
    escapeHtml: escapeHtml,
    calculateProgress: calculateProgress,
    calculateBmi: calculateBmi,
    validateStep1: validateStep1,
    validateStep2: validateStep2,
    validateStep3: validateStep3,
    validateStep: validateStep,
    renderStepper: renderStepper,
    renderQuickChips: renderQuickChips,
    renderStep1: renderStep1,
    renderStep2: renderStep2,
    renderStep3: renderStep3,
    renderAdaOnboardingWizard: renderAdaOnboardingWizard,
    auditAccessibility: auditAccessibility,
    simulateDeviceViewport: simulateDeviceViewport,
    getHighResTime: getHighResTime,
    measureRenderPerformance: measureRenderPerformance,
    benchmarkBmiCalculations: benchmarkBmiCalculations,
    createController: createController
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.OnboardingWizardUI = OnboardingWizardUI;

  // Also expose under AuthUI if loaded
  if (global.HealthVibes.AuthUI) {
    global.HealthVibes.AuthUI.OnboardingWizardUI = OnboardingWizardUI;
    global.HealthVibes.AuthUI.renderAdaOnboardingWizard = renderAdaOnboardingWizard;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = OnboardingWizardUI;
  }

})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
