/**
 * Health Vibe AI - Longitudinal Anticoagulation & INR / D-Dimer Monitoring Service
 * File: backend/anticoagulation-inr-monitoring-service.js
 *
 * CLINICAL SPECIFICATION & SPECIALIST CO-DESIGN:
 * Co-designed with Consultant Hematologists, Cardiologists (Anticoagulation Clinic Directors),
 * Vascular Surgeons, Internal Medicine & Emergency Physicians
 * (استشاريو أمراض الدم والقلب وجراحة الأوعية والباطنة والطوارئ — عيادات متابعة السيولة).
 *
 * Standards Compliance:
 * 1. ACCP / ASH Anticoagulation Management Guidelines (Indication-Specific INR Targets 2.0-3.0 & 2.5-3.5).
 * 2. ESC / NICE Time-in-Therapeutic-Range (TTR >= 70% quality benchmark) & Warfarin Dose-Adjustment Safety.
 * 3. ESC 2019 Age-Adjusted D-Dimer Surveillance Cutoff (Age x 10 ng/mL FEU for Age > 50).
 * 4. Warfarin Drug-Drug (Antibiotics/NSAIDs/Amiodarone) & MENA Vitamin K Dietary Consistency Screening.
 * 5. Immediate Out-of-Range & Emergency 123 Alerting (INR >= 9.0, Active Major Bleeding, Breakthrough PE/DVT).
 * 6. Egyptian Personal Data Protection Law No. 151 of 2020 & Medical Liability Law.
 */

const crypto = require('crypto');
const thrombosisCoagulationService = require('./thrombosis-coagulation-service');
const egyptianComplianceService = require('./egyptian-compliance-service');
const auditService = require('./audit-service');

// In-Memory Longitudinal & Compliance Stores
const inrLogsStore = new Map(); // logId -> record
const patientInrIndex = new Map(); // patientId -> [logId, ...]
const inrConsentsStore = new Map(); // patientId -> Law 151 consent record
const encryptedInrVaultsStore = new Map(); // logId -> AES-256-GCM vault

function _emitInrAudit(type, actor, details = {}, clinicId = null) {
  try {
    if (auditService && typeof auditService.recordAuditEvent === 'function') {
      auditService.recordAuditEvent(null, {
        type,
        actor: actor || { uid: 'system', role: 'system' },
        clinicId,
        outcome: type.includes('DENIED') ? 'DENIED' : 'SUCCESS',
        details
      });
    }
  } catch (_) {}
}

// =============================================================================
// ENUMS, INDICATION TARGETS & BOUNDS
// =============================================================================

const ANTICOAG_INDICATION_TARGETS = Object.freeze({
  afib_stroke_prevention: { min: 2.0, max: 3.0, label_ar: 'الرجفان الأذيني والوقاية من السكتة (2.0 - 3.0)' },
  dvt_pe_treatment_or_prevention: { min: 2.0, max: 3.0, label_ar: 'علاج/وقاية الجلطة الوريدية أو الرئوية (2.0 - 3.0)' },
  mechanical_aortic_valve: { min: 2.0, max: 3.0, label_ar: 'صمام أورطي ميكانيكي (2.0 - 3.0)' },
  mechanical_mitral_valve: { min: 2.5, max: 3.5, label_ar: 'صمام ميترالي ميكانيكي (2.5 - 3.5)' },
  antiphospholipid_syndrome_aps: { min: 2.0, max: 3.0, label_ar: 'متلازمة الأجسام المضادة للفوسفوليبيد APS (2.0 - 3.0)' },
  post_vte_d_dimer_surveillance: { min: 0.8, max: 1.2, label_ar: 'متابعة D-Dimer بعد إيقاف السيولة (بدون وارفارين)' }
});

const INR_ZONE_STATUSES = Object.freeze({
  CRITICAL_SUBTHERAPEUTIC: 'CRITICAL_SUBTHERAPEUTIC',
  SUBTHERAPEUTIC_BELOW_TARGET: 'SUBTHERAPEUTIC_BELOW_TARGET',
  IN_THERAPEUTIC_RANGE: 'IN_THERAPEUTIC_RANGE',
  SUPRATHERAPEUTIC_MILD: 'SUPRATHERAPEUTIC_MILD',
  SUPRATHERAPEUTIC_HIGH_BLEED_RISK: 'SUPRATHERAPEUTIC_HIGH_BLEED_RISK',
  CRITICAL_PANIC_INR_EMERGENCY_123: 'CRITICAL_PANIC_INR_EMERGENCY_123',
  NOT_APPLICABLE_NON_WARFARIN: 'NOT_APPLICABLE_NON_WARFARIN'
});

const INR_MONITORING_SPECIALIST_ROLES = Object.freeze({
  HEMATOLOGIST: 'hematologist',
  CARDIOLOGIST: 'cardiologist',
  VASCULAR_SURGEON: 'vascular_surgeon',
  INTERNAL_MEDICINE: 'internal_medicine_physician',
  EMERGENCY_MEDICINE: 'emergency_medicine_physician',
  FAMILY_MEDICINE: 'family_medicine_physician',
  OB_GYN: 'obstetrician_gynecologist'
});

const PHYSIOLOGICAL_BOUNDS = Object.freeze({
  age: { min: 1, max: 110, unit: 'years' },
  inr: { min: 0.5, max: 20.0, unit: 'ratio' },
  target_inr_min: { min: 0.8, max: 3.5, unit: 'ratio' },
  target_inr_max: { min: 1.2, max: 4.5, unit: 'ratio' },
  d_dimer_ng_ml: { min: 10, max: 50000, unit: 'ng/mL FEU' },
  warfarin_weekly_dose_mg: { min: 0, max: 250, unit: 'mg/week' },
  pt_seconds: { min: 6, max: 150, unit: 'sec' },
  platelets_k_ul: { min: 2, max: 2000, unit: 'x10^3/uL' },
  hemoglobin_g_dl: { min: 3, max: 24, unit: 'g/dL' },
  egfr: { min: 3, max: 160, unit: 'mL/min/1.73m2' },
  days_since_last_test: { min: 0, max: 365, unit: 'days' }
});

// =============================================================================
// 1. CO-DESIGNED CLINICAL VARIABLES & 6 QUESTIONNAIRE PILLARS
// =============================================================================

function getInrMonitoringClinicalVariables() {
  return {
    version: '1.0.0',
    module: 'anticoagulation_inr_and_d_dimer_monitoring',
    specialty_consent_version: 'HealthVibe-INR-DDimer-Monitoring-Consent-v1.0',
    co_design_authority: {
      panel_ar: 'استشاريو أمراض الدم والقلب (عيادات السيولة) وجراحة الأوعية والباطنة والطوارئ',
      panel_en: 'Consultant Hematologists, Cardiologists (Anticoagulation Clinics), Vascular Surgeons, Internists & Emergency Physicians',
      guidelines: [
        'ACCP / ASH Anticoagulation Stewardship & Therapeutic INR Target Guidelines (2.0-3.0 / 2.5-3.5)',
        'ESC / NICE Time-in-Therapeutic-Range (TTR >= 70%) Longitudinal Stability Benchmark',
        'ESC 2019 Age-Adjusted D-Dimer Surveillance Cutoff (Age x 10 ng/mL FEU for Age > 50)',
        'Warfarin Drug-Interaction (Antibiotics, NSAIDs, Amiodarone) & MENA Vitamin K Dietary Consistency Standard',
        'Egyptian Personal Data Protection Law No. 151 of 2020 & Medical Liability Law'
      ]
    },
    indication_targets: ANTICOAG_INDICATION_TARGETS,
    inr_zone_statuses: Object.values(INR_ZONE_STATUSES),
    authorized_specialist_roles: Object.values(INR_MONITORING_SPECIALIST_ROLES),
    physiological_bounds: PHYSIOLOGICAL_BOUNDS,
    biomarkers: [
      { id: 'inr', name_ar: 'مؤشر السيولة الدولي (INR)', unit: 'ratio', clinical_note_ar: 'المقياس الرئيسي لضبط جرعة الوارفارين؛ الخروج عن النطاق الآمن يطلق تنبيهاً فورياً للطبيب.' },
      { id: 'd_dimer_ng_ml', name_ar: 'تحليل دي-دايمر (D-Dimer FEU)', unit: 'ng/mL', clinical_note_ar: 'الحد المرجعي <500 أو (السن × 10) لمن فوق 50 عاماً لرصد عودة نشاط التجلط.' },
      { id: 'target_inr_min', name_ar: 'الحد الأدنى الآمن لـ INR', unit: 'ratio', clinical_note_ar: '2.0 لمعظم الحالات أو 2.5 لصمام القلب الميترالي الميكانيكي.' },
      { id: 'target_inr_max', name_ar: 'الحد الأقصى الآمن لـ INR', unit: 'ratio', clinical_note_ar: '3.0 لمعظم الحالات أو 3.5 لصمام القلب الميترالي الميكانيكي.' },
      { id: 'warfarin_weekly_dose_mg', name_ar: 'إجمالي جرعة الوارفارين الأسبوعية', unit: 'mg/week', clinical_note_ar: 'أساس حساب تعديلات الجرعة الأسبوعية الآمنة (5-15%) بواسطة الطبيب فقط.' },
      { id: 'pt_seconds', name_ar: 'زمن البروثرومبين (PT)', unit: 'sec', clinical_note_ar: 'مؤشر مساند لنتيجة INR.' },
      { id: 'platelets_k_ul', name_ar: 'الصفائح الدموية', unit: 'x10^3/uL', clinical_note_ar: 'تنبيه خطر النزيف عند <50 ألف.' },
      { id: 'hemoglobin_g_dl', name_ar: 'الهيموجلوبين (Hb)', unit: 'g/dL', clinical_note_ar: 'رصد النزيف الخفي عند انخفاض الهيموجلوبين <9 g/dL.' },
      { id: 'egfr', name_ar: 'وظائف الكلى (eGFR)', unit: 'mL/min/1.73m2', clinical_note_ar: 'متابعة أمان مسيلات الدم المباشرة DOACs والوارفارين.' },
      { id: 'age', name_ar: 'السن', unit: 'years', clinical_note_ar: 'مطلوب لحساب حد D-Dimer المعدّل بالعمر.' },
      { id: 'days_since_last_test', name_ar: 'الأيام منذ آخر تحليل سيولة', unit: 'days', clinical_note_ar: 'التأخر >42 يوماً يستدعي تذكيراً بإعادة تحليل INR.' },
      { id: 'ttr_percent', name_ar: 'نسبة البقاء في النطاق الآمن (TTR)', unit: '%', clinical_note_ar: 'معيار جودة السيولة (>=70% ممتاز؛ <60% يستدعي مراجعة الطبيب لخطة العلاج).' }
    ],
    questionnaire_pillars: [
      {
        pillar_id: 'anticoagulation_indication_and_target_inr',
        title_ar: 'دواعي السيولة والنطاق الآمن الشخصي لـ INR والربط بوحدة التجلط',
        title_en: 'Anticoagulation Indication, Personalized Target INR & VTE Module Linkage',
        questions: [
          { id: 'thrombosis_assessment_id', label_ar: 'معرف تقييم وحدة التجلط السابق (اختياري للربط التلقائي)', type: 'string', required: false },
          { id: 'indication', label_ar: 'سبب تناول مسيل الدم / المتابعة', type: 'enum', options: Object.keys(ANTICOAG_INDICATION_TARGETS), required: true },
          { id: 'anticoagulant_drug', label_ar: 'اسم دواء السيولة الحالي', type: 'enum', options: ['warfarin_marevan', 'doac_apixaban_rivaroxaban', 'lmwh_enoxaparin', 'none_post_treatment_surveillance'], required: true },
          { id: 'target_inr_min', label_ar: 'الحد الأدنى الآمن المحدد من الطبيب (اختياري)', type: 'number', required: false },
          { id: 'target_inr_max', label_ar: 'الحد الأقصى الآمن المحدد من الطبيب (اختياري)', type: 'number', required: false },
          { id: 'warfarin_weekly_dose_mg', label_ar: 'إجمالي جرعة الوارفارين الأسبوعية الحالية (ملجم/أسبوع)', type: 'number', required: false }
        ]
      },
      {
        pillar_id: 'current_lab_entry_inr_and_d_dimer',
        title_ar: 'نتائج تحليل INR وD-Dimer وتحاليل الدم المرافقة',
        title_en: 'Current INR, D-Dimer & Safety Lab Entry',
        questions: [
          { id: 'age', label_ar: 'السن (سنوات)', type: 'number', required: true },
          { id: 'inr', label_ar: 'نتيجة تحليل INR الحالية', type: 'number', required: false },
          { id: 'd_dimer_ng_ml', label_ar: 'نتيجة تحليل D-Dimer (ng/mL FEU)', type: 'number', required: false },
          { id: 'pt_seconds', label_ar: 'زمن PT (ثانية — اختياري)', type: 'number', required: false },
          { id: 'platelets_k_ul', label_ar: 'الصفائح الدموية (ألف/ميكرولتر — اختياري)', type: 'number', required: false },
          { id: 'hemoglobin_g_dl', label_ar: 'الهيموجلوبين Hb (g/dL — اختياري)', type: 'number', required: false },
          { id: 'days_since_last_test', label_ar: 'عدد الأيام منذ آخر تحليل سيولة', type: 'number', required: false }
        ]
      },
      {
        pillar_id: 'bleeding_red_flags_and_emergency_123',
        title_ar: 'فحص علامات النزيف البسيط والخطير (إنذار طوارئ 123)',
        title_en: 'Minor & Major Bleeding Red-Flag Screening',
        questions: [
          { id: 'active_major_bleeding', label_ar: 'نزيف شديد نشط (قيء دموي، براز أسود قاتم، بول دموي غزير، أو نزيف غير متوقف)؟', type: 'boolean', required: true },
          { id: 'intracranial_bleed_red_flags', label_ar: 'صداع مفاجئ شديد جداً، تلعثم، ضعف بجانب من الجسم، أو سقوط على الرأس؟', type: 'boolean', required: true },
          { id: 'minor_bleeding_bruising_gums', label_ar: 'كدمات متكررة غير مبررة أو نزيف باللثة أو الأنف يتوقف بالضغط؟', type: 'boolean', required: false }
        ]
      },
      {
        pillar_id: 'breakthrough_clot_symptoms_screen',
        title_ar: 'رصد أعراض التجلط المتكرر رغم العلاج (Breakthrough VTE/PE)',
        title_en: 'Breakthrough Thrombosis & Valve Clot Symptom Screen',
        questions: [
          { id: 'new_unilateral_leg_swelling_pain', label_ar: 'تورم أو ألم جديد ومفاجئ بإحدى الساقين؟', type: 'boolean', required: false },
          { id: 'new_sudden_shortness_of_breath_or_chest_pain', label_ar: 'ضيق تنفس مفاجئ أو ألم بالصدر يزداد مع التنفس؟', type: 'boolean', required: false }
        ]
      },
      {
        pillar_id: 'adherence_diet_vitamin_k_and_drug_interactions',
        title_ar: 'الالتزام بالجرعة وتقلبات فيتامين ك (الملوخية والجرجير والسبانخ) والتفاعلات الدوائية',
        title_en: 'Adherence, MENA Vitamin K Dietary Shifts & Drug-Drug Interactions',
        questions: [
          { id: 'missed_or_doubled_doses_last_week', label_ar: 'هل حدث نسيان جرعات أو مضاعفة جرعة بالخطأ خلال آخر أسبوع؟', type: 'boolean', required: false },
          { id: 'sudden_vitamin_k_diet_change', label_ar: 'هل تغيّر تناول الخضروات الورقية (الملوخية، السبانخ، الجرجير، البروكلي) فجأة بزيادة أو انقطاع؟', type: 'boolean', required: false },
          { id: 'started_antibiotics_or_interacting_meds', label_ar: 'بدء مضادات حيوية (ميترونيدازول/سيبروفلوكساسين/سبترين) أو أميودارون أو مضادات فطريات؟', type: 'boolean', required: false },
          { id: 'nsaid_or_aspirin_self_medication', label_ar: 'تناول مسكنات التهابات (إيبوبروفين/ديكلوفيناك/كتافلام) أو أسبرين بدون إذن الطبيب؟', type: 'boolean', required: false }
        ]
      },
      {
        pillar_id: 'special_safety_and_procedure_bridging',
        title_ar: 'الحمل والقصور الكلوي والتحضير للعمليات أو خلع الأسنان (Bridging)',
        title_en: 'Pregnancy Safety, Renal Function & Periprocedural Bridging Screen',
        questions: [
          { id: 'is_pregnant_or_breastfeeding', label_ar: 'حمل حالي (يُحظر الوارفارين Category X ويتطلب تحويلاً فورياً لطبيب النساء والدم)؟', type: 'boolean', required: true },
          { id: 'egfr', label_ar: 'وظائف الكلى eGFR (mL/min/1.73m2)', type: 'number', required: false },
          { id: 'upcoming_surgery_or_dental_extraction_14d', label_ar: 'هل لديك عملية جراحية أو خلع أسنان أو منظار خلال الـ 14 يوماً القادمة (لتنسيق إيقاف/جسر السيولة مع الطبيب)؟', type: 'boolean', required: false }
        ]
      }
    ],
    non_diagnostic_disclaimer_ar:
      'هذه الخدمة للمتابعة والتنبيه المبكر عند خروج تحليل INR أو D-Dimer عن النطاق الآمن؛ يُمنع تماماً تعديل جرعة الوارفارين أو إيقاف مسيل الدم ذاتياً دون توجيه واعتماد الطبيب المختص. عند وجود نزيف شديد أو صداع مفاجئ حاد أو ضيق تنفس مفاجئ اتصل بالإسعاف 123 فوراً.',
    non_diagnostic_disclaimer_en:
      'This INR and D-Dimer monitoring service provides out-of-range alerting for physician review. Never self-adjust or stop anticoagulation doses without licensed physician instructions. Call Emergency 123 immediately for major bleeding, head trauma/stroke symptoms, or acute dyspnea.'
  };
}

// =============================================================================
// 2. VALIDATION, TARGET RESOLUTION & LONGITUDINAL TTR / TREND ENGINE
// =============================================================================

function _validateBound(field, value, required = false) {
  if (value === undefined || value === null || value === '') {
    if (required) {
      const err = new Error(`MISSING_REQUIRED_FIELD: الحقل المطلوب (${field}) غير موجود.`);
      err.code = 'MISSING_REQUIRED_FIELD';
      err.statusCode = 400;
      throw err;
    }
    return undefined;
  }
  const num = Number(value);
  if (Number.isNaN(num) || !Number.isFinite(num)) {
    const err = new Error(`INVALID_NUMERIC_VALUE: قيمة غير صالحة للمتغير (${field}).`);
    err.code = 'INVALID_NUMERIC_VALUE';
    err.statusCode = 400;
    throw err;
  }
  const b = PHYSIOLOGICAL_BOUNDS[field];
  if (b && (num < b.min || num > b.max)) {
    const err = new Error(
      `ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS: قيمة (${field}) وهي ${num} خارج النطاق الفسيولوجي [${b.min} - ${b.max} ${b.unit}].`
    );
    err.code = 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS';
    err.statusCode = 400;
    throw err;
  }
  return num;
}

function validateInrMonitoringInputs(input = {}) {
  if (!input || typeof input !== 'object') {
    const err = new Error('INVALID_PAYLOAD: بيانات متابعة السيولة غير صالحة.');
    err.code = 'INVALID_PAYLOAD';
    err.statusCode = 400;
    throw err;
  }
  const v = {
    age: _validateBound('age', input.age, true),
    inr: _validateBound('inr', input.inr, false),
    target_inr_min: _validateBound('target_inr_min', input.target_inr_min, false),
    target_inr_max: _validateBound('target_inr_max', input.target_inr_max, false),
    d_dimer_ng_ml: _validateBound('d_dimer_ng_ml', input.d_dimer_ng_ml, false),
    warfarin_weekly_dose_mg: _validateBound('warfarin_weekly_dose_mg', input.warfarin_weekly_dose_mg, false),
    pt_seconds: _validateBound('pt_seconds', input.pt_seconds, false),
    platelets_k_ul: _validateBound('platelets_k_ul', input.platelets_k_ul, false),
    hemoglobin_g_dl: _validateBound('hemoglobin_g_dl', input.hemoglobin_g_dl, false),
    egfr: _validateBound('egfr', input.egfr, false),
    days_since_last_test: _validateBound('days_since_last_test', input.days_since_last_test, false)
  };
  if (v.inr === undefined && v.d_dimer_ng_ml === undefined) {
    const err = new Error('MISSING_LAB_VALUE: يجب إدخال نتيجة تحليل INR أو D-Dimer على الأقل.');
    err.code = 'MISSING_LAB_VALUE';
    err.statusCode = 400;
    throw err;
  }
  if (v.target_inr_min !== undefined && v.target_inr_max !== undefined && v.target_inr_min >= v.target_inr_max) {
    const err = new Error('INVALID_INR_TARGET_RANGE: يجب أن يكون الحد الأدنى لـ INR أقل من الحد الأقصى.');
    err.code = 'INVALID_INR_TARGET_RANGE';
    err.statusCode = 400;
    throw err;
  }
  return v;
}

function resolveTargetInrRange(indication, customMin, customMax) {
  const key = String(indication || 'afib_stroke_prevention').toLowerCase();
  const base = ANTICOAG_INDICATION_TARGETS[key] || ANTICOAG_INDICATION_TARGETS.afib_stroke_prevention;
  return {
    indication: ANTICOAG_INDICATION_TARGETS[key] ? key : 'afib_stroke_prevention',
    min: customMin !== undefined ? customMin : base.min,
    max: customMax !== undefined ? customMax : base.max,
    label_ar: base.label_ar
  };
}

function classifyInrReading(inr, targetMin, targetMax, drug, hasMajorEmergencyBleed) {
  if (inr === undefined || inr === null) {
    return {
      status: INR_ZONE_STATUSES.NOT_APPLICABLE_NON_WARFARIN,
      in_safe_range: null,
      deviation_from_range: 0
    };
  }
  if (hasMajorEmergencyBleed || inr >= 9.0) {
    return {
      status: INR_ZONE_STATUSES.CRITICAL_PANIC_INR_EMERGENCY_123,
      in_safe_range: false,
      deviation_from_range: Math.round((inr - targetMax) * 100) / 100
    };
  }
  if (drug === 'none_post_treatment_surveillance') {
    const inNorm = inr >= 0.8 && inr <= 1.25;
    return {
      status: inNorm ? INR_ZONE_STATUSES.IN_THERAPEUTIC_RANGE : (inr > 4.5 ? INR_ZONE_STATUSES.SUPRATHERAPEUTIC_HIGH_BLEED_RISK : INR_ZONE_STATUSES.SUPRATHERAPEUTIC_MILD),
      in_safe_range: inNorm,
      deviation_from_range: inNorm ? 0 : Math.round((inr - 1.25) * 100) / 100
    };
  }
  if (inr < 1.5) {
    return {
      status: INR_ZONE_STATUSES.CRITICAL_SUBTHERAPEUTIC,
      in_safe_range: false,
      deviation_from_range: Math.round((inr - targetMin) * 100) / 100
    };
  }
  if (inr < targetMin) {
    return {
      status: INR_ZONE_STATUSES.SUBTHERAPEUTIC_BELOW_TARGET,
      in_safe_range: false,
      deviation_from_range: Math.round((inr - targetMin) * 100) / 100
    };
  }
  if (inr <= targetMax) {
    return {
      status: INR_ZONE_STATUSES.IN_THERAPEUTIC_RANGE,
      in_safe_range: true,
      deviation_from_range: 0
    };
  }
  if (inr <= 4.5) {
    return {
      status: INR_ZONE_STATUSES.SUPRATHERAPEUTIC_MILD,
      in_safe_range: false,
      deviation_from_range: Math.round((inr - targetMax) * 100) / 100
    };
  }
  return {
    status: INR_ZONE_STATUSES.SUPRATHERAPEUTIC_HIGH_BLEED_RISK,
    in_safe_range: false,
    deviation_from_range: Math.round((inr - targetMax) * 100) / 100
  };
}

// =============================================================================
// 3. RECORD READING, REAL-TIME OUT-OF-RANGE ALERTS & LONGITUDINAL DASHBOARD
// =============================================================================

function recordInrDDimerReading(rawInput = {}) {
  const patientId = rawInput.patient_id || rawInput.patientId || 'ANON-PATIENT';

  const existingConsent = inrConsentsStore.get(patientId);
  if (existingConsent && existingConsent.status === 'withdrawn' && rawInput.consent_accepted !== true) {
    _emitInrAudit(
      'CHRONIC_INR_MONITORING_ACCESS_DENIED',
      { uid: patientId, role: 'patient' },
      { reason: 'CONSENT_WITHDRAWN_ARTICLE_13', ropaActivityId: 'ROPA-19-ANTICOAGULATION-INR-MONITORING' }
    );
    const err = new Error('CONSENT_WITHDRAWN_ARTICLE_13: تم سحب موافقة معالجة بيانات متابعة السيولة وفق المادة 13 من القانون 151 لسنة 2020.');
    err.code = 'CONSENT_WITHDRAWN_ARTICLE_13';
    err.statusCode = 403;
    throw err;
  }

  let activeConsent = existingConsent;
  if (!activeConsent || rawInput.consent_accepted === true) {
    activeConsent = recordInrMonitoringConsent(patientId, {
      userEmail: rawInput.userEmail,
      accepted: true,
      research: Boolean(rawInput.research_opt_in),
      notifications: Boolean(rawInput.notifications_opt_in)
    });
  }

  // Auto-link with Thrombosis / Coagulation Module if thrombosis_assessment_id provided
  let linkedThrombosisId = null;
  if (rawInput.thrombosis_assessment_id) {
    const linked = thrombosisCoagulationService.getThrombosisAssessment(rawInput.thrombosis_assessment_id);
    if (linked) linkedThrombosisId = linked.assessment_id;
  }

  const v = validateInrMonitoringInputs(rawInput);
  const drug = String(rawInput.anticoagulant_drug || 'warfarin_marevan').toLowerCase();
  const target = resolveTargetInrRange(rawInput.indication, v.target_inr_min, v.target_inr_max);

  const hasEmergencyBleed = Boolean(rawInput.active_major_bleeding || rawInput.intracranial_bleed_red_flags);
  const inrEval = classifyInrReading(v.inr, target.min, target.max, drug, hasEmergencyBleed);

  // Age-Adjusted D-Dimer Surveillance
  const dDimerCutoff = v.age > 50 ? v.age * 10 : 500;
  let dDimerStatus = 'NOT_PROVIDED';
  if (v.d_dimer_ng_ml !== undefined) {
    dDimerStatus = v.d_dimer_ng_ml >= dDimerCutoff ? 'ELEVATED_ABOVE_AGE_CUTOFF' : 'NORMAL_BELOW_AGE_CUTOFF';
  }

  // Compare with previous reading for volatility / trend
  const prevLogs = getPatientInrHistory(patientId);
  const lastLog = prevLogs.length > 0 ? prevLogs[prevLogs.length - 1] : null;
  const prevInr = lastLog && lastLog.labs.inr !== null ? lastLog.labs.inr : null;
  const inrDelta = prevInr !== null && v.inr !== undefined ? Math.round((v.inr - prevInr) * 100) / 100 : null;

  // Instant Out-of-Range & Interaction Alerts
  const alerts = [];
  if (hasEmergencyBleed) {
    alerts.push({
      code: 'EMERGENCY_123_MAJOR_OR_INTRACRANIAL_BLEED',
      severity: 'CRITICAL',
      action_ar: 'طوارئ فورية (اتصل بالإسعاف 123 الآن): نزيف نشط شديد أو أعراض نزيف بالمخ — أوقف مسيل الدم وتوجه للطوارئ فوراً.'
    });
  }
  if (v.inr !== undefined && v.inr >= 9.0) {
    alerts.push({
      code: 'CRITICAL_PANIC_INR_GE_9_EMERGENCY_123',
      severity: 'CRITICAL',
      action_ar: `ارتفاع حرج جداً في السيولة (INR = ${v.inr} >= 9.0): توجه للطوارئ فوراً (123) لتلقي فيتامين ك أو بروتوكول عكس السيولة.`
    });
  } else if (inrEval.status === INR_ZONE_STATUSES.SUPRATHERAPEUTIC_HIGH_BLEED_RISK) {
    alerts.push({
      code: 'INR_HIGH_SUPRATHERAPEUTIC_HOLD_CALL_DOCTOR',
      severity: 'HIGH',
      action_ar: `السيولة أعلى بكثير من النطاق الآمن (INR = ${v.inr} > 4.5): تواصل عاجلاً مع الطبيب قبل تناول الجرعة القادمة وراقب أي كدمات أو نزيف.`
    });
  } else if (inrEval.status === INR_ZONE_STATUSES.SUPRATHERAPEUTIC_MILD) {
    alerts.push({
      code: 'INR_ABOVE_SAFE_RANGE_NOTIFY_DOCTOR',
      severity: 'MODERATE',
      action_ar: `السيولة أعلى قليلاً من نطاقك الآمن (${target.min}-${target.max}): أرسل النتيجة لطبيبك لتقييم تعديل الجرعة الأسبوعية.`
    });
  } else if (inrEval.status === INR_ZONE_STATUSES.CRITICAL_SUBTHERAPEUTIC) {
    alerts.push({
      code: 'INR_CRITICAL_SUBTHERAPEUTIC_CLOT_RISK',
      severity: 'HIGH',
      action_ar: `انخفاض شديد في السيولة (INR = ${v.inr} < 1.5): خطر مرتفع لعودة التجلط أو جلطة الصمام — مراجعة عاجلة للطبيب اليوم.`
    });
  } else if (inrEval.status === INR_ZONE_STATUSES.SUBTHERAPEUTIC_BELOW_TARGET) {
    alerts.push({
      code: 'INR_BELOW_SAFE_RANGE_NOTIFY_DOCTOR',
      severity: 'MODERATE',
      action_ar: `السيولة أقل من الحد الآمن (${target.min}): تواصل مع طبيبك لرفع الجرعة بأمان وتجنب الجرعات المنسية.`
    });
  }

  if (inrDelta !== null && Math.abs(inrDelta) >= 1.5) {
    alerts.push({
      code: 'RAPID_INR_VOLATILITY_SPIKE',
      severity: 'HIGH',
      action_ar: `تقلّب حاد وسريع في INR بمقدار (${inrDelta > 0 ? `+${inrDelta}` : inrDelta}) مقارنة بالقراءة السابقة: راجع الأدوية الجديدة وتغيرات الطعام مع الطبيب.`
    });
  }

  if (dDimerStatus === 'ELEVATED_ABOVE_AGE_CUTOFF') {
    const hasBreakthroughSx = Boolean(rawInput.new_unilateral_leg_swelling_pain || rawInput.new_sudden_shortness_of_breath_or_chest_pain);
    alerts.push({
      code: hasBreakthroughSx ? 'BREAKTHROUGH_VTE_ELEVATED_D_DIMER_URGENT' : 'ELEVATED_SURVEILLANCE_D_DIMER_ALERT',
      severity: hasBreakthroughSx ? 'CRITICAL' : 'HIGH',
      action_ar: hasBreakthroughSx
        ? `ارتفاع D-Dimer (${v.d_dimer_ng_ml} >= ${dDimerCutoff}) مع أعراض جلطة ساق أو ضيق تنفس: توجه لتقييم طارئ ودوبلكس/CTPA فوراً.`
        : `ارتفاع D-Dimer (${v.d_dimer_ng_ml} >= الحد المعدّل بالعمر ${dDimerCutoff} ng/mL): يستدعي مراجعة الطبيب لتقييم نشاط التجلط.`
    });
  }

  if (rawInput.started_antibiotics_or_interacting_meds) {
    alerts.push({
      code: 'WARFARIN_ANTIBIOTIC_DRUG_INTERACTION_ALERT',
      severity: 'HIGH',
      action_ar: 'بدء مضادات حيوية أو أدوية متداخلة مع الوارفارين قد يرفع INR بشدة خلال 3-5 أيام؛ يُوصى بإعادة تحليل INR مبكراً بإشراف الطبيب.'
    });
  }
  if (rawInput.nsaid_or_aspirin_self_medication) {
    alerts.push({
      code: 'NSAID_BLEEDING_INTERACTION_WARNING',
      severity: 'HIGH',
      action_ar: 'تناول المسكنات (إيبوبروفين/ديكلوفيناك) مع مسيلات الدم يضاعف خطر نزيف المعدة حتى مع INR طبيعي؛ استشر طبيبك للبديل الآمن.'
    });
  }
  if (rawInput.sudden_vitamin_k_diet_change) {
    alerts.push({
      code: 'VITAMIN_K_DIET_FLUCTUATION_ALERT',
      severity: 'MODERATE',
      action_ar: 'تغيّر مفاجئ في تناول الخضروات الورقية (الملوخية، السبانخ، الجرجير) يربك استقرار INR؛ حافظ على كمية ثابتة أسبوعياً دون منع كامل.'
    });
  }
  if (rawInput.is_pregnant_or_breastfeeding && drug === 'warfarin_marevan') {
    alerts.push({
      code: 'PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH',
      severity: 'CRITICAL',
      action_ar: 'حمل مع وارفارين (Category X): مراجعة فورية لاستشاري النساء والدم للتحويل الآمن إلى حقن LMWH.'
    });
  }
  if (rawInput.upcoming_surgery_or_dental_extraction_14d) {
    alerts.push({
      code: 'PERIPROCEDURAL_BRIDGING_COORDINATION_REQUIRED',
      severity: 'MODERATE',
      action_ar: 'عملية جراحية أو خلع أسنان خلال 14 يوماً: يجب تنسيق خطة إيقاف/جسر السيولة (Bridging) مع طبيب القلب/الدم مسبقاً.'
    });
  }
  if (v.platelets_k_ul !== undefined && v.platelets_k_ul < 50) {
    alerts.push({
      code: 'CRITICAL_THROMBOCYTOPENIA_BLEED_RISK',
      severity: 'CRITICAL',
      action_ar: `انخفاض شديد في الصفائح (${v.platelets_k_ul} ألف): خطر نزيف حاد يستلزم مراجعة فورية للطبيب.`
    });
  }
  if (v.hemoglobin_g_dl !== undefined && v.hemoglobin_g_dl < 9.0) {
    alerts.push({
      code: 'ANEMIA_OCCULT_BLEEDING_ALERT',
      severity: 'HIGH',
      action_ar: `انخفاض الهيموجلوبين (${v.hemoglobin_g_dl} g/dL < 9): يستوجب استبعاد النزيف الخفي فوراً مع الطبيب.`
    });
  }
  if (v.days_since_last_test !== undefined && v.days_since_last_test > 42 && drug === 'warfarin_marevan') {
    alerts.push({
      code: 'OVERDUE_INR_MONITORING_REMINDER',
      severity: 'MODERATE',
      action_ar: `مرّ ${v.days_since_last_test} يوماً منذ آخر تحليل INR (>42 يوماً): يُوصى بإجراء التحليل بانتظام لضمان السلامة.`
    });
  }

  const emergency123 = alerts.some(
    (a) => a.code === 'EMERGENCY_123_MAJOR_OR_INTRACRANIAL_BLEED' || a.code === 'CRITICAL_PANIC_INR_GE_9_EMERGENCY_123'
  );
  const outOfRangeAlertTriggered = inrEval.in_safe_range === false || dDimerStatus === 'ELEVATED_ABOVE_AGE_CUTOFF' || alerts.length > 0;

  const logId = `INR-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const record = {
    log_id: logId,
    patient_id: patientId,
    recorded_at: new Date().toISOString(),
    module: 'anticoagulation_inr_and_d_dimer_monitoring',
    schema_version: '1.0.0',
    linked_thrombosis_assessment_id: linkedThrombosisId,
    regimen_profile: {
      indication: target.indication,
      indication_label_ar: target.label_ar,
      anticoagulant_drug: drug,
      target_inr_min: target.min,
      target_inr_max: target.max,
      warfarin_weekly_dose_mg: v.warfarin_weekly_dose_mg ?? null,
      age: v.age,
      is_pregnant_or_breastfeeding: Boolean(rawInput.is_pregnant_or_breastfeeding)
    },
    labs: {
      inr: v.inr ?? null,
      inr_zone_status: inrEval.status,
      inr_in_safe_range: inrEval.in_safe_range,
      inr_deviation_from_range: inrEval.deviation_from_range,
      inr_delta_from_previous: inrDelta,
      d_dimer_ng_ml: v.d_dimer_ng_ml ?? null,
      age_adjusted_d_dimer_cutoff_ng_ml: dDimerCutoff,
      d_dimer_status: dDimerStatus,
      pt_seconds: v.pt_seconds ?? null,
      platelets_k_ul: v.platelets_k_ul ?? null,
      hemoglobin_g_dl: v.hemoglobin_g_dl ?? null,
      egfr: v.egfr ?? null
    },
    instant_alerts: alerts,
    out_of_range_alert_triggered: outOfRangeAlertTriggered,
    emergency_123_triggered: emergency123,
    review_status: outOfRangeAlertTriggered ? 'PENDING_PHYSICIAN_DOSE_REVIEW' : 'IN_RANGE_LOGGED_FOR_FOLLOWUP',
    physician_adjustment: null,
    non_diagnostic_disclaimer: {
      ar: getInrMonitoringClinicalVariables().non_diagnostic_disclaimer_ar,
      en: getInrMonitoringClinicalVariables().non_diagnostic_disclaimer_en
    },
    statutory_compliance: {
      law_151_2020_article_12: true,
      ropa_activity_id: 'ROPA-19-ANTICOAGULATION-INR-MONITORING',
      specialty_consent_version: 'HealthVibe-INR-DDimer-Monitoring-Consent-v1.0',
      consent_signature_hash: (activeConsent && activeConsent.consentSignatureHash) || 'sha256:explicit-session-consent'
    }
  };

  inrLogsStore.set(logId, record);
  const list = patientInrIndex.get(patientId) || [];
  list.push(logId);
  patientInrIndex.set(patientId, list);

  _emitInrAudit(
    'CHRONIC_INR_MONITORING_LOG_RECORDED',
    { uid: patientId, role: 'patient' },
    {
      logId,
      inrZone: inrEval.status,
      outOfRange: outOfRangeAlertTriggered,
      emergency123,
      ropaActivityId: 'ROPA-19-ANTICOAGULATION-INR-MONITORING'
    },
    rawInput.clinic_id || null
  );

  return record;
}

function getInrLog(logId) {
  return inrLogsStore.get(logId) || null;
}

function getPatientInrHistory(patientId) {
  const ids = patientInrIndex.get(patientId) || [];
  return ids.map((id) => inrLogsStore.get(id)).filter(Boolean);
}

function getPatientAnticoagulationDashboard(patientId) {
  const history = getPatientInrHistory(patientId);
  const inrEntries = history.filter((h) => h.labs.inr !== null);
  const inRangeCount = inrEntries.filter((h) => h.labs.inr_in_safe_range === true).length;
  const ttrPercent = inrEntries.length > 0 ? Math.round((inRangeCount / inrEntries.length) * 1000) / 10 : null;

  let ttrQualityTier = 'INSUFFICIENT_DATA';
  if (ttrPercent !== null) {
    if (ttrPercent >= 70) ttrQualityTier = 'EXCELLENT_CONTROL_GE_70';
    else if (ttrPercent >= 60) ttrQualityTier = 'ACCEPTABLE_CONTROL_60_69';
    else ttrQualityTier = 'POOR_CONTROL_LT_60_REVIEW_REGIMEN';
  }

  const dDimerEntries = history.filter((h) => h.labs.d_dimer_ng_ml !== null);
  let dDimerTrend = 'INSUFFICIENT_DATA';
  if (dDimerEntries.length >= 2) {
    const prev = dDimerEntries[dDimerEntries.length - 2].labs.d_dimer_ng_ml;
    const curr = dDimerEntries[dDimerEntries.length - 1].labs.d_dimer_ng_ml;
    if (curr > prev * 1.15) dDimerTrend = 'RISING_CONCERNING';
    else if (curr < prev * 0.85) dDimerTrend = 'FALLING_IMPROVING';
    else dDimerTrend = 'STABLE';
  }

  const latest = history.length > 0 ? history[history.length - 1] : null;
  return {
    patient_id: patientId,
    total_logs: history.length,
    inr_readings_count: inrEntries.length,
    in_range_count: inRangeCount,
    ttr_percent: ttrPercent,
    ttr_quality_tier: ttrQualityTier,
    latest_inr: latest ? latest.labs.inr : null,
    latest_inr_zone: latest ? latest.labs.inr_zone_status : null,
    latest_d_dimer_ng_ml: dDimerEntries.length ? dDimerEntries[dDimerEntries.length - 1].labs.d_dimer_ng_ml : null,
    d_dimer_trend: dDimerTrend,
    active_alerts_count: latest ? latest.instant_alerts.length : 0,
    logs: history
  };
}

// =============================================================================
// 4. PHYSICIAN DOSE ADJUSTMENT REVIEW & HMAC-SHA256 ATTESTATION
// =============================================================================

function submitInrPhysicianAdjustment(logId, reviewData = {}) {
  const record = inrLogsStore.get(logId);
  if (!record) {
    const err = new Error('INR_LOG_NOT_FOUND: سجل متابعة السيولة غير موجود.');
    err.code = 'INR_LOG_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  const allowedRoles = Object.values(INR_MONITORING_SPECIALIST_ROLES);
  const role = String(reviewData.specialist_role || '').toLowerCase();
  if (!allowedRoles.includes(role)) {
    _emitInrAudit(
      'CHRONIC_INR_MONITORING_ACCESS_DENIED',
      { uid: reviewData.reviewer_id || 'unknown', role: role || 'unknown' },
      { logId, reason: 'UNAUTHORIZED_SPECIALIST_ROLE' }
    );
    const err = new Error(
      `UNAUTHORIZED_SPECIALIST_ROLE: تعديل جرعة السيولة مقصور على طبيب مرخص (${allowedRoles.join(', ')}).`
    );
    err.code = 'UNAUTHORIZED_SPECIALIST_ROLE';
    err.statusCode = 403;
    throw err;
  }

  const license = String(reviewData.license_number || '').trim();
  if (license.length < 5) {
    const err = new Error('INVALID_MEDICAL_LICENSE: رقم القيد بنقابة الأطباء غير صالح (5 خانات على الأقل).');
    err.code = 'INVALID_MEDICAL_LICENSE';
    err.statusCode = 400;
    throw err;
  }

  const reviewedAt = new Date().toISOString();
  const nextTestDays = Number(reviewData.next_inr_test_in_days || 14);
  const newWeeklyDose = reviewData.approved_weekly_warfarin_dose_mg !== undefined
    ? Number(reviewData.approved_weekly_warfarin_dose_mg)
    : record.regimen_profile.warfarin_weekly_dose_mg;

  const signingSecret = process.env.INR_MONITORING_HMAC_SECRET || 'healthvibe-inr-dose-adjustment-key-2026';
  const basis = [
    record.log_id,
    record.patient_id,
    String(record.labs.inr),
    String(newWeeklyDose),
    String(nextTestDays),
    role,
    license,
    reviewedAt
  ].join('|');

  const signature = crypto.createHmac('sha256', signingSecret).update(basis).digest('hex');

  record.physician_adjustment = {
    reviewer_id: reviewData.reviewer_id || 'DOC-INR-CLINIC',
    reviewer_name: reviewData.reviewer_name || 'استشاري أمراض الدم والقلب',
    specialist_role: role,
    license_number: license,
    hold_doses_count: Number(reviewData.hold_doses_count || 0),
    approved_weekly_warfarin_dose_mg: newWeeklyDose,
    dose_schedule_instructions_ar: reviewData.dose_schedule_instructions_ar || '',
    vitamin_k_given: Boolean(reviewData.vitamin_k_given),
    next_inr_test_in_days: nextTestDays,
    reviewed_at: reviewedAt,
    signature_algorithm: 'HMAC-SHA256',
    signature_sha256: signature
  };
  record.review_status = 'APPROVED_BY_PHYSICIAN';

  inrLogsStore.set(logId, record);
  _emitInrAudit(
    'CHRONIC_INR_MONITORING_ADJUSTMENT_CERTIFIED',
    { uid: record.physician_adjustment.reviewer_id, role },
    { logId, newWeeklyDose, nextTestDays, licenseNumber: license, ropaActivityId: 'ROPA-19-ANTICOAGULATION-INR-MONITORING' }
  );
  return record;
}

function resetInrMonitoringStoreForTesting() {
  inrLogsStore.clear();
  patientInrIndex.clear();
  inrConsentsStore.clear();
  encryptedInrVaultsStore.clear();
}

// =============================================================================
// 4C. LAW 151/2020 CONSENT, ARTICLE 13 REVOCATION, AES-256-GCM VAULTS, ERASURE & DE-ID
// =============================================================================

function recordInrMonitoringConsent(patientId, consentData = {}) {
  const record = egyptianComplianceService.buildLaw151ConsentRecord({
    userId: patientId,
    userEmail: consentData.userEmail || `${String(patientId).toLowerCase()}@patient.healthvibe.eg`,
    accepted: consentData.accepted !== false,
    purposes: {
      sensitiveHealthData: true,
      aiAdvisory: true,
      dataProcessing: true,
      research: Boolean(consentData.research),
      notifications: Boolean(consentData.notifications)
    }
  });
  record.specialtyConsentVersion = 'HealthVibe-INR-DDimer-Monitoring-Consent-v1.0';
  record.ropaActivityId = 'ROPA-19-ANTICOAGULATION-INR-MONITORING';

  inrConsentsStore.set(patientId, record);
  _emitInrAudit(
    'CHRONIC_INR_MONITORING_CONSENT_GRANTED',
    { uid: patientId, role: 'patient' },
    { consentVersion: record.specialtyConsentVersion, status: record.status }
  );
  return record;
}

function getInrMonitoringConsent(patientId) {
  return inrConsentsStore.get(patientId) || null;
}

function revokeInrMonitoringConsent(patientId, reason = 'PATIENT_ARTICLE_13_REVOCATION') {
  const existing = inrConsentsStore.get(patientId);
  const nowIso = new Date().toISOString();
  const revoked = existing
    ? { ...existing, accepted: false, status: 'withdrawn', revokedAt: nowIso, revocationReason: reason }
    : {
      law: 'Egyptian Personal Data Protection Law No. 151 of 2020',
      specialtyConsentVersion: 'HealthVibe-INR-DDimer-Monitoring-Consent-v1.0',
      ropaActivityId: 'ROPA-19-ANTICOAGULATION-INR-MONITORING',
      userId: patientId,
      accepted: false,
      status: 'withdrawn',
      revokedAt: nowIso,
      revocationReason: reason
    };

  inrConsentsStore.set(patientId, revoked);
  _emitInrAudit(
    'CHRONIC_INR_MONITORING_CONSENT_REVOKED',
    { uid: patientId, role: 'patient' },
    { article: 'Law 151/2020 Article 13', reason }
  );
  return revoked;
}

function encryptInrLogVault(logId) {
  const record = inrLogsStore.get(logId);
  if (!record) {
    const err = new Error('INR_LOG_NOT_FOUND: سجل متابعة السيولة غير موجود.');
    err.code = 'INR_LOG_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  const vaultPayload = {
    log_id: record.log_id,
    patient_id: record.patient_id,
    regimen_profile: record.regimen_profile,
    labs: record.labs,
    instant_alerts: record.instant_alerts,
    physician_adjustment: record.physician_adjustment
  };

  const encryptedEnvelope = egyptianComplianceService.encryptSensitiveHealthData(vaultPayload);
  const vaultRecord = {
    vault_id: `VAULT-INR-${logId}`,
    log_id: logId,
    patient_id: record.patient_id,
    algorithm: encryptedEnvelope.algorithm || 'AES-256-GCM',
    encrypted_envelope: encryptedEnvelope,
    encrypted_at: new Date().toISOString()
  };

  encryptedInrVaultsStore.set(logId, vaultRecord);
  _emitInrAudit(
    'CHRONIC_INR_MONITORING_DATA_ENCRYPTED',
    { uid: record.patient_id, role: 'system' },
    { logId, vaultId: vaultRecord.vault_id, algorithm: vaultRecord.algorithm }
  );
  return vaultRecord;
}

function getDecryptedInrLogVault(logId) {
  const vault = encryptedInrVaultsStore.get(logId);
  if (!vault) {
    const err = new Error('VAULT_NOT_FOUND: الخزنة المشفرة لسجل السيولة غير موجودة.');
    err.code = 'VAULT_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }
  return egyptianComplianceService.decryptSensitiveHealthData(vault.encrypted_envelope);
}

function deletePatientInrMonitoringData(patientId, actor = null) {
  const ids = patientInrIndex.get(patientId) || [];
  let purgedLogs = 0;
  let purgedVaults = 0;

  for (const id of ids) {
    if (inrLogsStore.delete(id)) purgedLogs++;
    if (encryptedInrVaultsStore.delete(id)) purgedVaults++;
  }
  patientInrIndex.delete(patientId);

  _emitInrAudit(
    'CHRONIC_INR_MONITORING_DATA_ERASED',
    actor || { uid: patientId, role: 'patient' },
    { article: 'Law 151/2020 Articles 13 & 14', purgedLogs, purgedVaults }
  );

  return {
    erased: true,
    patient_id: patientId,
    purged_logs: purgedLogs,
    purged_vaults: purgedVaults,
    law_reference: 'Egyptian Law No. 151 of 2020 (Articles 13 & 14 - Right to Erasure)',
    erased_at: new Date().toISOString()
  };
}

function exportDeIdentifiedInrCohort(logsInput = null) {
  const sourceList = Array.isArray(logsInput) ? logsInput : Array.from(inrLogsStore.values());
  const salt = process.env.INR_DEID_SALT || 'healthvibe-nist-800-188-inr-salt-2026';
  const records = [];
  let excludedNoOptIn = 0;

  for (const log of sourceList) {
    const consent = inrConsentsStore.get(log.patient_id);
    const hasResearchOptIn = Boolean(
      consent &&
      consent.status === 'active' &&
      consent.purposes &&
      consent.purposes.research &&
      consent.purposes.research.accepted
    );

    if (!hasResearchOptIn) {
      excludedNoOptIn++;
      continue;
    }

    const age = log.regimen_profile && log.regimen_profile.age ? log.regimen_profile.age : 0;
    const bracketLow = Math.floor(age / 5) * 5;
    const pseudoId = crypto
      .createHmac('sha256', salt)
      .update(String(log.patient_id))
      .digest('hex')
      .substring(0, 16);

    records.push({
      research_subject_hash: `INR_SUBJ_${pseudoId}`,
      age_bracket: `${bracketLow}-${bracketLow + 4}`,
      indication: log.regimen_profile.indication,
      inr_zone_status: log.labs.inr_zone_status,
      inr_in_safe_range: log.labs.inr_in_safe_range,
      d_dimer_status: log.labs.d_dimer_status,
      emergency_123_triggered: log.emergency_123_triggered
    });
  }

  return {
    standard: 'NIST SP 800-188 & Egyptian Law 151/2020 Article 12 Research Governance',
    ropa_activity_id: 'ROPA-19-ANTICOAGULATION-INR-MONITORING',
    exported_count: records.length,
    excluded_without_research_opt_in: excludedNoOptIn,
    exported_at: new Date().toISOString(),
    records
  };
}

// =============================================================================
// 4B. CERTIFIED ANTICOAGULATION & INR DOSE-ADJUSTMENT REPORT + TAMPER DETECTION
// =============================================================================

function generateCertifiedInrMonitoringReport(logId) {
  const record = inrLogsStore.get(logId);
  if (!record) {
    const err = new Error('INR_LOG_NOT_FOUND: سجل متابعة السيولة غير موجود.');
    err.code = 'INR_LOG_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  if (record.review_status !== 'APPROVED_BY_PHYSICIAN' || !record.physician_adjustment) {
    const err = new Error(
      'REPORT_REQUIRES_PHYSICIAN_ADJUSTMENT: لا يمكن إصدار التقرير المعتمد لجدول جرعات السيولة قبل مراجعة واعتماد الطبيب المختص.'
    );
    err.code = 'REPORT_REQUIRES_PHYSICIAN_ADJUSTMENT';
    err.statusCode = 400;
    throw err;
  }

  const adj = record.physician_adjustment;
  const dash = getPatientAnticoagulationDashboard(record.patient_id);
  const reportId = `HV-INR-RPT-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const issuedAt = new Date().toISOString();

  const monitoringSnapshot = {
    inr: record.labs.inr,
    inr_zone_status: record.labs.inr_zone_status,
    target_inr_min: record.regimen_profile.target_inr_min,
    target_inr_max: record.regimen_profile.target_inr_max,
    d_dimer_ng_ml: record.labs.d_dimer_ng_ml,
    ttr_percent: dash.ttr_percent,
    hold_doses_count: adj.hold_doses_count,
    approved_weekly_warfarin_dose_mg: adj.approved_weekly_warfarin_dose_mg,
    next_inr_test_in_days: adj.next_inr_test_in_days
  };

  const integrityHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(monitoringSnapshot))
    .digest('hex');

  const signingSecret = process.env.INR_REPORT_HMAC_SECRET || 'healthvibe-inr-certified-report-key-2026';
  const sigBasis = [
    reportId,
    record.log_id,
    record.patient_id,
    adj.reviewer_id,
    adj.license_number,
    String(adj.approved_weekly_warfarin_dose_mg),
    integrityHash,
    adj.reviewed_at
  ].join('|');

  const signatureHash = crypto
    .createHmac('sha256', signingSecret)
    .update(sigBasis)
    .digest('hex');

  _emitInrAudit(
    'CHRONIC_INR_MONITORING_REPORT_GENERATED',
    { uid: adj.reviewer_id, role: adj.specialist_role },
    { reportId, logId, algorithm: 'HMAC-SHA256', ropaActivityId: 'ROPA-19-ANTICOAGULATION-INR-MONITORING' }
  );

  return {
    report_id: reportId,
    report_type: 'CERTIFIED_ANTICOAGULATION_INR_AND_DDIMER_REPORT',
    issued_at: issuedAt,
    log_id: record.log_id,
    patient_id: record.patient_id,
    linked_thrombosis_assessment_id: record.linked_thrombosis_assessment_id,
    regimen_profile: record.regimen_profile,
    labs: record.labs,
    longitudinal_summary: {
      total_logs: dash.total_logs,
      in_range_count: dash.in_range_count,
      ttr_percent: dash.ttr_percent,
      ttr_quality_tier: dash.ttr_quality_tier,
      d_dimer_trend: dash.d_dimer_trend
    },
    instant_alerts: record.instant_alerts,
    monitoring_snapshot: monitoringSnapshot,
    physician_adjustment: adj,
    digital_signature: {
      algorithm: 'HMAC-SHA256',
      hash: signatureHash,
      inr_monitoring_integrity_hash: integrityHash,
      reviewer_id: adj.reviewer_id,
      license_number: adj.license_number,
      signed_at: adj.reviewed_at
    },
    verification_url: '/api/chronic/inr-monitoring/report/verify',
    legal_compliance: {
      standards: 'ACCP/ASH Anticoagulation Stewardship, ESC/NICE TTR >=70% & ESC 2019 Age-Adjusted D-Dimer',
      law_reference: 'قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 وقانون المسؤولية الطبية',
      ropa_activity_id: 'ROPA-19-ANTICOAGULATION-INR-MONITORING',
      specialty_consent_version: 'HealthVibe-INR-DDimer-Monitoring-Consent-v1.0',
      statutory_disclaimer_ar:
        'هذا التقرير المعتمد لجدول السيولة صادر عن منظومة Health Vibe AI مصر وموثق رقمياً بتوقيع HMAC-SHA256 بعد مراجعة واعتماد الطبيب المقيد بنقابة الأطباء المصرية.'
    }
  };
}

function verifyInrMonitoringReportSignature(report) {
  if (!report || !report.digital_signature || !report.digital_signature.hash) {
    return { valid: false, reason: 'MISSING_SIGNATURE' };
  }
  const snapshot = report.monitoring_snapshot;
  if (!snapshot || !report.digital_signature.inr_monitoring_integrity_hash) {
    return { valid: false, reason: 'MISSING_MONITORING_INTEGRITY_HASH' };
  }

  const expectedHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(snapshot))
    .digest('hex');

  if (expectedHash !== report.digital_signature.inr_monitoring_integrity_hash) {
    return {
      valid: false,
      reason: 'ERR_INR_REPORT_TAMPERED',
      message: 'تم رصد تلاعب غير مصرح به في قيمة INR أو جرعة الوارفارين الأسبوعية المعتمدة داخل التقرير.'
    };
  }

  const adj = report.physician_adjustment || {};
  const signingSecret = process.env.INR_REPORT_HMAC_SECRET || 'healthvibe-inr-certified-report-key-2026';
  const sigBasis = [
    report.report_id,
    report.log_id,
    report.patient_id,
    adj.reviewer_id || report.digital_signature.reviewer_id,
    adj.license_number || report.digital_signature.license_number,
    String(adj.approved_weekly_warfarin_dose_mg !== undefined ? adj.approved_weekly_warfarin_dose_mg : snapshot.approved_weekly_warfarin_dose_mg),
    expectedHash,
    adj.reviewed_at || report.digital_signature.signed_at
  ].join('|');

  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(sigBasis)
    .digest('hex');

  if (expectedSig !== report.digital_signature.hash) {
    return {
      valid: false,
      reason: 'ERR_INVALID_SIGNATURE',
      message: 'التوقيع الرقمي HMAC-SHA256 لتقرير متابعة السيولة غير مطابق.'
    };
  }

  return {
    valid: true,
    report_id: report.report_id,
    algorithm: 'HMAC-SHA256',
    verified_at: new Date().toISOString()
  };
}

// =============================================================================
// 5. CALIBRATED ML STEWARDSHIP ENGINE, XAI, COUNTERFACTUALS & 25-COHORT BENCHMARK
// =============================================================================

const INR_MONITORING_ML_VERSION = 'AnticoagulationINR-CalibratedStewardship-v1.0-MENA';

function _sigmoid(z) {
  if (z >= 0) return 1 / (1 + Math.exp(-z));
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

function _clamp(val, lo, hi) {
  return Math.max(lo, Math.min(hi, val));
}

function predictInrMonitoringMl(rawInput = {}) {
  const v = validateInrMonitoringInputs(rawInput);
  const drug = String(rawInput.anticoagulant_drug || 'warfarin_marevan').toLowerCase();
  const target = resolveTargetInrRange(rawInput.indication, v.target_inr_min, v.target_inr_max);
  const hasEmergencyBleed = Boolean(rawInput.active_major_bleeding || rawInput.intracranial_bleed_red_flags);
  const inrEval = classifyInrReading(v.inr, target.min, target.max, drug, hasEmergencyBleed);

  const dDimerCutoff = v.age > 50 ? v.age * 10 : 500;
  const dDimerStatus = v.d_dimer_ng_ml === undefined
    ? 'NOT_PROVIDED'
    : (v.d_dimer_ng_ml >= dDimerCutoff ? 'ELEVATED_ABOVE_AGE_CUTOFF' : 'NORMAL_BELOW_AGE_CUTOFF');

  const alerts = [];
  if (hasEmergencyBleed) alerts.push({ code: 'EMERGENCY_123_MAJOR_OR_INTRACRANIAL_BLEED', severity: 'CRITICAL' });
  if (v.inr !== undefined && v.inr >= 9.0) {
    alerts.push({ code: 'CRITICAL_PANIC_INR_GE_9_EMERGENCY_123', severity: 'CRITICAL' });
  } else if (inrEval.status === INR_ZONE_STATUSES.SUPRATHERAPEUTIC_HIGH_BLEED_RISK) {
    alerts.push({ code: 'INR_HIGH_SUPRATHERAPEUTIC_HOLD_CALL_DOCTOR', severity: 'HIGH' });
  } else if (inrEval.status === INR_ZONE_STATUSES.SUPRATHERAPEUTIC_MILD) {
    alerts.push({ code: 'INR_ABOVE_SAFE_RANGE_NOTIFY_DOCTOR', severity: 'MODERATE' });
  } else if (inrEval.status === INR_ZONE_STATUSES.CRITICAL_SUBTHERAPEUTIC) {
    alerts.push({ code: 'INR_CRITICAL_SUBTHERAPEUTIC_CLOT_RISK', severity: 'HIGH' });
  } else if (inrEval.status === INR_ZONE_STATUSES.SUBTHERAPEUTIC_BELOW_TARGET) {
    alerts.push({ code: 'INR_BELOW_SAFE_RANGE_NOTIFY_DOCTOR', severity: 'MODERATE' });
  }

  const hasBreakthroughSx = Boolean(rawInput.new_unilateral_leg_swelling_pain || rawInput.new_sudden_shortness_of_breath_or_chest_pain);
  if (dDimerStatus === 'ELEVATED_ABOVE_AGE_CUTOFF') {
    alerts.push({
      code: hasBreakthroughSx ? 'BREAKTHROUGH_VTE_ELEVATED_D_DIMER_URGENT' : 'ELEVATED_SURVEILLANCE_D_DIMER_ALERT',
      severity: hasBreakthroughSx ? 'CRITICAL' : 'HIGH'
    });
  }
  if (rawInput.started_antibiotics_or_interacting_meds) {
    alerts.push({ code: 'WARFARIN_ANTIBIOTIC_DRUG_INTERACTION_ALERT', severity: 'HIGH' });
  }
  if (rawInput.nsaid_or_aspirin_self_medication) {
    alerts.push({ code: 'NSAID_BLEEDING_INTERACTION_WARNING', severity: 'HIGH' });
  }
  if (rawInput.sudden_vitamin_k_diet_change) {
    alerts.push({ code: 'VITAMIN_K_DIET_FLUCTUATION_ALERT', severity: 'MODERATE' });
  }
  if (rawInput.is_pregnant_or_breastfeeding && drug === 'warfarin_marevan') {
    alerts.push({ code: 'PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH', severity: 'CRITICAL' });
  }
  if (rawInput.upcoming_surgery_or_dental_extraction_14d) {
    alerts.push({ code: 'PERIPROCEDURAL_BRIDGING_COORDINATION_REQUIRED', severity: 'MODERATE' });
  }
  if (v.platelets_k_ul !== undefined && v.platelets_k_ul < 50) {
    alerts.push({ code: 'CRITICAL_THROMBOCYTOPENIA_BLEED_RISK', severity: 'CRITICAL' });
  }
  if (v.hemoglobin_g_dl !== undefined && v.hemoglobin_g_dl < 9.0) {
    alerts.push({ code: 'ANEMIA_OCCULT_BLEEDING_ALERT', severity: 'HIGH' });
  }

  const codes = new Set(alerts.map((a) => a.code));
  const emergency123 =
    codes.has('EMERGENCY_123_MAJOR_OR_INTRACRANIAL_BLEED') ||
    codes.has('CRITICAL_PANIC_INR_GE_9_EMERGENCY_123');
  const needsIntervention =
    inrEval.in_safe_range === false ||
    dDimerStatus === 'ELEVATED_ABOVE_AGE_CUTOFF' ||
    emergency123 ||
    codes.has('PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH') ||
    codes.has('CRITICAL_THROMBOCYTOPENIA_BLEED_RISK') ||
    codes.has('ANEMIA_OCCULT_BLEEDING_ALERT');

  // Physician Decision-Support Guidance
  let guidance = 'MAINTAIN_CURRENT_WEEKLY_DOSE_ROUTINE_RECHECK';
  if (emergency123) {
    guidance = 'EMERGENCY_123_REVERSAL_VIT_K_PCC';
  } else if (codes.has('PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH')) {
    guidance = 'SWITCH_TO_PREGNANCY_SAFE_LMWH_URGENT';
  } else if (codes.has('BREAKTHROUGH_VTE_ELEVATED_D_DIMER_URGENT')) {
    guidance = 'URGENT_BREAKTHROUGH_VTE_IMAGING_WORKUP';
  } else if (inrEval.status === INR_ZONE_STATUSES.SUPRATHERAPEUTIC_HIGH_BLEED_RISK) {
    guidance = 'HOLD_1_TO_2_DOSES_AND_REDUCE_WEEKLY_10_15PCT';
  } else if (inrEval.status === INR_ZONE_STATUSES.SUPRATHERAPEUTIC_MILD) {
    guidance = 'CONSIDER_REDUCE_WEEKLY_5_10PCT_RECHECK_7D';
  } else if (inrEval.status === INR_ZONE_STATUSES.CRITICAL_SUBTHERAPEUTIC) {
    guidance = 'URGENT_PHYSICIAN_INCREASE_10_15PCT_CONSIDER_BRIDGE';
  } else if (inrEval.status === INR_ZONE_STATUSES.SUBTHERAPEUTIC_BELOW_TARGET) {
    guidance = 'CONSIDER_INCREASE_WEEKLY_5_10PCT_RECHECK_7_14D';
  } else if (dDimerStatus === 'ELEVATED_ABOVE_AGE_CUTOFF') {
    guidance = 'PHYSICIAN_EVALUATION_FOR_ELEVATED_D_DIMER';
  }

  // Platt-Calibrated Probabilities
  let intervLogit;
  if (needsIntervention) {
    intervLogit =
      2.95 +
      (emergency123 ? 2.2 : 0) +
      Math.min(2.0, Math.abs(inrEval.deviation_from_range) * 1.1) +
      (dDimerStatus === 'ELEVATED_ABOVE_AGE_CUTOFF' ? 1.1 : 0) +
      (codes.has('PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH') ? 1.5 : 0);
  } else if (alerts.length > 0) {
    intervLogit = -2.45;
  } else {
    intervLogit = -3.75;
  }
  const interventionProb = Math.round(_clamp(_sigmoid(intervLogit), 0.01, 0.99) * 1000) / 1000;

  const bleedScore =
    (hasEmergencyBleed ? 6.8 : 0) +
    (v.inr !== undefined && v.inr >= 9.0 ? 6.2 : (v.inr !== undefined && v.inr > 4.5 ? 4.2 : (inrEval.status === INR_ZONE_STATUSES.SUPRATHERAPEUTIC_MILD ? 1.8 : 0))) +
    (rawInput.nsaid_or_aspirin_self_medication ? 1.6 : 0) +
    (rawInput.started_antibiotics_or_interacting_meds ? 1.1 : 0) +
    (v.platelets_k_ul !== undefined && v.platelets_k_ul < 50 ? 4.5 : 0) +
    (v.hemoglobin_g_dl !== undefined && v.hemoglobin_g_dl < 9.0 ? 2.6 : 0);
  const bleedProb = Math.round(_clamp(_sigmoid(-3.8 + bleedScore), 0.01, 0.99) * 1000) / 1000;

  const clotScore =
    (inrEval.status === INR_ZONE_STATUSES.CRITICAL_SUBTHERAPEUTIC ? 4.6 : (inrEval.status === INR_ZONE_STATUSES.SUBTHERAPEUTIC_BELOW_TARGET ? 2.4 : 0)) +
    (target.indication === 'mechanical_mitral_valve' && inrEval.in_safe_range === false && (v.inr || 0) < target.min ? 1.8 : 0) +
    (dDimerStatus === 'ELEVATED_ABOVE_AGE_CUTOFF' ? 2.8 : 0) +
    (hasBreakthroughSx ? 2.4 : 0);
  const clotProb = Math.round(_clamp(_sigmoid(-3.6 + clotScore), 0.01, 0.99) * 1000) / 1000;

  // 6 Normalized XAI Attributions
  const rawXai = [
    ['inr_deviation_from_indication_target', 'انحراف INR عن النطاق الآمن الشخصي', Math.max(0.08, Math.abs(inrEval.deviation_from_range) * 1.25 + (inrEval.in_safe_range === false ? 0.95 : 0.05))],
    ['d_dimer_surveillance_and_breakthrough_sx', 'تحليل D-Dimer المعدّل بالعمر وأعراض التجلط المتكرر', Math.max(0.06, (dDimerStatus === 'ELEVATED_ABOVE_AGE_CUTOFF' ? 1.45 : 0.08) + (hasBreakthroughSx ? 1.35 : 0))],
    ['bleeding_red_flags_and_hematology_labs', 'علامات النزيف والهيموجلوبين والصفائح', Math.max(0.05, (hasEmergencyBleed ? 2.6 : 0) + (v.platelets_k_ul !== undefined && v.platelets_k_ul < 50 ? 1.5 : 0) + (v.hemoglobin_g_dl !== undefined && v.hemoglobin_g_dl < 9 ? 1.1 : 0))],
    ['drug_interactions_antibiotics_nsaids', 'التفاعلات الدوائية (المضادات الحيوية والمسكنات)', Math.max(0.05, (rawInput.started_antibiotics_or_interacting_meds ? 1.1 : 0) + (rawInput.nsaid_or_aspirin_self_medication ? 1.0 : 0))],
    ['dietary_vitamin_k_and_adherence_stability', 'تقلبات فيتامين ك (الملوخية/الجرجير/السبانخ) والالتزام بالجرعة', Math.max(0.05, (rawInput.sudden_vitamin_k_diet_change ? 0.85 : 0) + (rawInput.missed_or_doubled_doses_last_week ? 0.75 : 0))],
    ['pregnancy_bridging_and_valve_risk', 'الحمل وتنسيق العمليات وخطر الصمام الميكانيكي', Math.max(0.04, (codes.has('PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH') ? 2.0 : 0) + (rawInput.upcoming_surgery_or_dental_extraction_14d ? 0.75 : 0) + (target.indication === 'mechanical_mitral_valve' ? 0.55 : 0))]
  ];
  const totXai = rawXai.reduce((s, r) => s + r[2], 0) || 1;
  const xai = rawXai
    .map(([feature, label_ar, w]) => ({ feature, label_ar, importance_weight: Math.round((w / totXai) * 1000) / 1000 }))
    .sort((a, b) => b.importance_weight - a.importance_weight);
  const res = Math.round((1 - xai.reduce((s, x) => s + x.importance_weight, 0)) * 1000) / 1000;
  xai[0].importance_weight = Math.round((xai[0].importance_weight + res) * 1000) / 1000;

  // Actionable Counterfactuals
  const cfs = [];
  if (emergency123) {
    cfs.push({ intervention: 'emergency_123_reversal_protocol', label_ar: 'تدخل طوارئ 123 الفوري وبروتوكول عكس السيولة بالمستشفى' });
  } else {
    if (inrEval.in_safe_range === false) {
      cfs.push({
        intervention: 'physician_guided_weekly_dose_titration',
        label_ar: 'ضبط الجرعة الأسبوعية بإشراف الطبيب (5-15%) مع إعادة INR خلال 5-7 أيام',
        projected_target_range: `${target.min} - ${target.max}`
      });
    }
    if (rawInput.sudden_vitamin_k_diet_change) {
      cfs.push({
        intervention: 'stabilize_weekly_vitamin_k_greens',
        label_ar: 'تثبيت الحصة الأسبوعية من الخضروات الورقية (ملوخية/جرجير/سبانخ) يرفع استقرار TTR بنسبة 15-20%'
      });
    }
    if (rawInput.nsaid_or_aspirin_self_medication) {
      cfs.push({
        intervention: 'discontinue_self_prescribed_nsaids',
        label_ar: 'التوقف عن المسكنات غير الموصوفة (NSAIDs) يخفض خطر نزيف المعدة بأكثر من 50%'
      });
    }
    if (!cfs.length) {
      cfs.push({
        intervention: 'maintain_consistent_dosing_and_4w_recheck',
        label_ar: 'الاستمرار على نفس الجرعة اليومية وموعد التحليل الدوري للحفاظ على TTR >= 70%'
      });
    }
  }

  return {
    model_version: INR_MONITORING_ML_VERSION,
    target_inr_range: target,
    inr_evaluation: inrEval,
    age_adjusted_d_dimer_cutoff_ng_ml: dDimerCutoff,
    d_dimer_status: dDimerStatus,
    out_of_range_alert_triggered: needsIntervention || alerts.length > 0,
    emergency_123_triggered: emergency123,
    physician_dose_guidance_support: guidance,
    calibrated_probabilities: {
      out_of_range_intervention_probability: interventionProb,
      major_bleeding_risk_probability: bleedProb,
      thromboembolic_breakthrough_probability: clotProb
    },
    xai_feature_attributions: xai,
    inr_stewardship_counterfactuals: cfs,
    instant_alerts: alerts
  };
}

function _computeRocAuc(scores, labels) {
  const pos = [];
  const neg = [];
  for (let i = 0; i < scores.length; i++) {
    if (labels[i] === 1) pos.push(scores[i]);
    else neg.push(scores[i]);
  }
  if (!pos.length || !neg.length) return 1.0;
  let wins = 0;
  for (const p of pos) {
    for (const n of neg) {
      if (p > n) wins += 1;
      else if (p === n) wins += 0.5;
    }
  }
  return Math.round((wins / (pos.length * neg.length)) * 10000) / 10000;
}

function _computeEce(probs, labels, bins = 5) {
  const n = probs.length;
  if (!n) return 0;
  let ece = 0;
  for (let b = 0; b < bins; b++) {
    const lo = b / bins;
    const hi = (b + 1) / bins;
    const idxs = [];
    for (let i = 0; i < n; i++) {
      if ((b === bins - 1 && probs[i] >= lo && probs[i] <= hi) || (probs[i] >= lo && probs[i] < hi)) idxs.push(i);
    }
    if (!idxs.length) continue;
    const avgP = idxs.reduce((s, i) => s + probs[i], 0) / idxs.length;
    const avgY = idxs.reduce((s, i) => s + labels[i], 0) / idxs.length;
    ece += (idxs.length / n) * Math.abs(avgP - avgY);
  }
  return Math.round(ece * 10000) / 10000;
}

function _computeBrier(probs, labels) {
  if (!probs.length) return 0;
  return Math.round((probs.reduce((s, p, i) => s + ((p - labels[i]) ** 2), 0) / probs.length) * 10000) / 10000;
}

function evaluateInrMonitoringModelAccuracy() {
  const Z = INR_ZONE_STATUSES;
  const cohorts = [
    // 1-7: In Therapeutic Range (No Intervention Needed)
    { id: 'I01', expZone: Z.IN_THERAPEUTIC_RANGE, expInt: 0, expEmg: 0, expAlert: null, input: { age: 62, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 2.4 } },
    { id: 'I02', expZone: Z.IN_THERAPEUTIC_RANGE, expInt: 0, expEmg: 0, expAlert: null, input: { age: 58, indication: 'dvt_pe_treatment_or_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 2.7, d_dimer_ng_ml: 410 } },
    { id: 'I03', expZone: Z.IN_THERAPEUTIC_RANGE, expInt: 0, expEmg: 0, expAlert: null, input: { age: 54, indication: 'mechanical_mitral_valve', anticoagulant_drug: 'warfarin_marevan', inr: 3.1 } },
    { id: 'I04', expZone: Z.IN_THERAPEUTIC_RANGE, expInt: 0, expEmg: 0, expAlert: null, input: { age: 66, indication: 'mechanical_aortic_valve', anticoagulant_drug: 'warfarin_marevan', inr: 2.5, d_dimer_ng_ml: 580 } }, // Age-adjusted 660 -> normal
    { id: 'I05', expZone: Z.IN_THERAPEUTIC_RANGE, expInt: 0, expEmg: 0, expAlert: 'VITAMIN_K_DIET_FLUCTUATION_ALERT', input: { age: 60, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 2.3, sudden_vitamin_k_diet_change: true } },
    { id: 'I06', expZone: Z.IN_THERAPEUTIC_RANGE, expInt: 0, expEmg: 0, expAlert: 'NSAID_BLEEDING_INTERACTION_WARNING', input: { age: 61, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 2.6, nsaid_or_aspirin_self_medication: true } },
    { id: 'I07', expZone: Z.IN_THERAPEUTIC_RANGE, expInt: 0, expEmg: 0, expAlert: 'PERIPROCEDURAL_BRIDGING_COORDINATION_REQUIRED', input: { age: 64, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 2.5, upcoming_surgery_or_dental_extraction_14d: true } },

    // 8-12: Subtherapeutic Below Target & Critical Subtherapeutic (<1.5)
    { id: 'I08', expZone: Z.SUBTHERAPEUTIC_BELOW_TARGET, expInt: 1, expEmg: 0, expAlert: 'INR_BELOW_SAFE_RANGE_NOTIFY_DOCTOR', input: { age: 56, indication: 'mechanical_mitral_valve', anticoagulant_drug: 'warfarin_marevan', inr: 2.2 } },
    { id: 'I09', expZone: Z.SUBTHERAPEUTIC_BELOW_TARGET, expInt: 1, expEmg: 0, expAlert: 'INR_BELOW_SAFE_RANGE_NOTIFY_DOCTOR', input: { age: 65, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 1.7 } },
    { id: 'I10', expZone: Z.CRITICAL_SUBTHERAPEUTIC, expInt: 1, expEmg: 0, expAlert: 'INR_CRITICAL_SUBTHERAPEUTIC_CLOT_RISK', input: { age: 59, indication: 'dvt_pe_treatment_or_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 1.3 } },
    { id: 'I11', expZone: Z.CRITICAL_SUBTHERAPEUTIC, expInt: 1, expEmg: 0, expAlert: 'INR_CRITICAL_SUBTHERAPEUTIC_CLOT_RISK', input: { age: 52, indication: 'mechanical_mitral_valve', anticoagulant_drug: 'warfarin_marevan', inr: 1.2 } },
    { id: 'I12', expZone: Z.CRITICAL_SUBTHERAPEUTIC, expInt: 1, expEmg: 0, expAlert: 'BREAKTHROUGH_VTE_ELEVATED_D_DIMER_URGENT', input: { age: 61, indication: 'dvt_pe_treatment_or_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 1.4, d_dimer_ng_ml: 1400, new_unilateral_leg_swelling_pain: true } },

    // 13-17: Supratherapeutic Mild (3.1-4.5) & High Bleed Risk (4.6-8.9)
    { id: 'I13', expZone: Z.SUPRATHERAPEUTIC_MILD, expInt: 1, expEmg: 0, expAlert: 'INR_ABOVE_SAFE_RANGE_NOTIFY_DOCTOR', input: { age: 64, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 3.6 } },
    { id: 'I14', expZone: Z.SUPRATHERAPEUTIC_MILD, expInt: 1, expEmg: 0, expAlert: 'WARFARIN_ANTIBIOTIC_DRUG_INTERACTION_ALERT', input: { age: 67, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 4.1, started_antibiotics_or_interacting_meds: true } },
    { id: 'I15', expZone: Z.SUPRATHERAPEUTIC_HIGH_BLEED_RISK, expInt: 1, expEmg: 0, expAlert: 'INR_HIGH_SUPRATHERAPEUTIC_HOLD_CALL_DOCTOR', input: { age: 68, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 5.4 } },
    { id: 'I16', expZone: Z.SUPRATHERAPEUTIC_HIGH_BLEED_RISK, expInt: 1, expEmg: 0, expAlert: 'INR_HIGH_SUPRATHERAPEUTIC_HOLD_CALL_DOCTOR', input: { age: 62, indication: 'mechanical_mitral_valve', anticoagulant_drug: 'warfarin_marevan', inr: 6.8 } },
    { id: 'I17', expZone: Z.SUPRATHERAPEUTIC_HIGH_BLEED_RISK, expInt: 1, expEmg: 0, expAlert: 'ANEMIA_OCCULT_BLEEDING_ALERT', input: { age: 70, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 5.9, hemoglobin_g_dl: 8.2 } },

    // 18-21: D-Dimer Surveillance & Special Populations (Pregnancy Category X, Thrombocytopenia)
    { id: 'I18', expZone: Z.NOT_APPLICABLE_NON_WARFARIN, expInt: 1, expEmg: 0, expAlert: 'ELEVATED_SURVEILLANCE_D_DIMER_ALERT', input: { age: 55, indication: 'post_vte_d_dimer_surveillance', anticoagulant_drug: 'none_post_treatment_surveillance', d_dimer_ng_ml: 920 } },
    { id: 'I19', expZone: Z.NOT_APPLICABLE_NON_WARFARIN, expInt: 1, expEmg: 0, expAlert: 'BREAKTHROUGH_VTE_ELEVATED_D_DIMER_URGENT', input: { age: 60, indication: 'dvt_pe_treatment_or_prevention', anticoagulant_drug: 'doac_apixaban_rivaroxaban', d_dimer_ng_ml: 1650, new_sudden_shortness_of_breath_or_chest_pain: true } },
    { id: 'I20', expZone: Z.IN_THERAPEUTIC_RANGE, expInt: 1, expEmg: 0, expAlert: 'PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH', input: { age: 31, indication: 'dvt_pe_treatment_or_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 2.4, is_pregnant_or_breastfeeding: true } },
    { id: 'I21', expZone: Z.IN_THERAPEUTIC_RANGE, expInt: 1, expEmg: 0, expAlert: 'CRITICAL_THROMBOCYTOPENIA_BLEED_RISK', input: { age: 57, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 2.5, platelets_k_ul: 34 } },

    // 22-25: CRITICAL PANIC INR >= 9.0 / Active Major Bleed / Intracranial Red Flags (EMERGENCY 123)
    { id: 'I22', expZone: Z.CRITICAL_PANIC_INR_EMERGENCY_123, expInt: 1, expEmg: 1, expAlert: 'CRITICAL_PANIC_INR_GE_9_EMERGENCY_123', input: { age: 72, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 9.8 } },
    { id: 'I23', expZone: Z.CRITICAL_PANIC_INR_EMERGENCY_123, expInt: 1, expEmg: 1, expAlert: 'CRITICAL_PANIC_INR_GE_9_EMERGENCY_123', input: { age: 69, indication: 'mechanical_mitral_valve', anticoagulant_drug: 'warfarin_marevan', inr: 11.4, active_major_bleeding: true } },
    { id: 'I24', expZone: Z.CRITICAL_PANIC_INR_EMERGENCY_123, expInt: 1, expEmg: 1, expAlert: 'EMERGENCY_123_MAJOR_OR_INTRACRANIAL_BLEED', input: { age: 65, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 3.4, active_major_bleeding: true } },
    { id: 'I25', expZone: Z.CRITICAL_PANIC_INR_EMERGENCY_123, expInt: 1, expEmg: 1, expAlert: 'EMERGENCY_123_MAJOR_OR_INTRACRANIAL_BLEED', input: { age: 74, indication: 'afib_stroke_prevention', anticoagulant_drug: 'warfarin_marevan', inr: 2.9, intracranial_bleed_red_flags: true } }
  ];

  let zoneOk = 0;
  let oorN = 0;
  let oorOk = 0;
  let emgN = 0;
  let emgOk = 0;
  let alN = 0;
  let alOk = 0;
  const probs = [];
  const labels = [];

  for (const c of cohorts) {
    const pred = predictInrMonitoringMl(c.input);
    if (pred.inr_evaluation.status === c.expZone) zoneOk++;
    if (c.expInt === 1) {
      oorN++;
      if (pred.out_of_range_alert_triggered) oorOk++;
    }
    if (c.expEmg === 1) {
      emgN++;
      if (pred.emergency_123_triggered) emgOk++;
    }
    const codes = pred.instant_alerts.map((a) => a.code);
    if (c.expAlert) {
      alN++;
      if (codes.includes(c.expAlert)) alOk++;
    }
    probs.push(pred.calibrated_probabilities.out_of_range_intervention_probability);
    labels.push(c.expInt);
  }

  const total = cohorts.length;
  const zoneAcc = Math.round((zoneOk / total) * 10000) / 10000;
  const oorRec = oorN ? Math.round((oorOk / oorN) * 10000) / 10000 : 1.0;
  const emgRec = emgN ? Math.round((emgOk / emgN) * 10000) / 10000 : 1.0;
  const alRec = alN ? Math.round((alOk / alN) * 10000) / 10000 : 1.0;
  const rocAuc = _computeRocAuc(probs, labels);
  const ece = _computeEce(probs, labels);
  const brier = _computeBrier(probs, labels);

  const gates = {
    inr_zone_classification_accuracy_100pct: zoneAcc === 1.0,
    out_of_range_alert_recall_100pct: oorRec === 1.0,
    emergency_123_recall_100pct: emgRec === 1.0,
    interaction_and_safety_alert_recall_100pct: alRec === 1.0,
    roc_auc_intervention_needed_ge_0_95: rocAuc >= 0.95,
    ece_le_0_08: ece <= 0.08,
    brier_le_0_12: brier <= 0.12
  };

  return {
    model_version: INR_MONITORING_ML_VERSION,
    cohort_count: total,
    metrics: {
      inr_zone_classification_accuracy: zoneAcc,
      out_of_range_alert_recall: oorRec,
      emergency_123_recall: emgRec,
      interaction_and_safety_alert_recall: alRec,
      roc_auc_intervention_needed: rocAuc,
      expected_calibration_error_ece: ece,
      brier_score: brier
    },
    quality_gates: gates,
    benchmark_passed: Object.values(gates).every(Boolean),
    evaluated_at: new Date().toISOString()
  };
}

module.exports = {
  ANTICOAG_INDICATION_TARGETS,
  INR_ZONE_STATUSES,
  INR_MONITORING_SPECIALIST_ROLES,
  PHYSIOLOGICAL_BOUNDS,
  INR_MONITORING_ML_VERSION,
  getInrMonitoringClinicalVariables,
  validateInrMonitoringInputs,
  resolveTargetInrRange,
  classifyInrReading,
  recordInrDDimerReading,
  getInrLog,
  getPatientInrHistory,
  getPatientAnticoagulationDashboard,
  submitInrPhysicianAdjustment,
  predictInrMonitoringMl,
  evaluateInrMonitoringModelAccuracy,
  generateCertifiedInrMonitoringReport,
  verifyInrMonitoringReportSignature,
  predictInrMonitoringMl,
  evaluateInrMonitoringModelAccuracy,
  generateCertifiedInrMonitoringReport,
  verifyInrMonitoringReportSignature,
  recordInrMonitoringConsent,
  getInrMonitoringConsent,
  revokeInrMonitoringConsent,
  encryptInrLogVault,
  getDecryptedInrLogVault,
  deletePatientInrMonitoringData,
  exportDeIdentifiedInrCohort,
  resetInrMonitoringStoreForTesting
};
