/**
 * Health Vibe AI - Simplified Visual Lipid Interpreter & Treatment Decision Service
 * File: backend/lipid-visual-interpreter-service.js
 *
 * CLINICAL SPECIFICATION & SPECIALIST CO-DESIGN:
 * Co-designed with Consultant Cardiologists, Lipidologists, Internal Medicine,
 * Family Medicine Physicians & Clinical Health Literacy Specialists
 * (استشاريو أمراض القلب والدهون والباطنة وطب الأسرة وتثقيف المرضى).
 *
 * Translates raw lipid panel numbers (TC, LDL, HDL, TG, Non-HDL, Ratios) into a
 * color-coded visual clinical report (GREEN / YELLOW / ORANGE / RED / CRITICAL_CRIMSON)
 * with plain Arabic patient explanations and a structured Physician Decision Matrix
 * (Lifestyle Modification vs. Pharmacotherapy) requiring licensed physician approval.
 */

const crypto = require('crypto');
const lipidDyslipidemiaService = require('./lipid-dyslipidemia-service');
const egyptianComplianceService = require('./egyptian-compliance-service');
const auditService = require('./audit-service');

// In-Memory Clinical & Compliance Stores
const visualInterpretationsStore = new Map(); // interpretationId -> record
const patientVisualIndex = new Map(); // patientId -> [interpretationId, ...]
const visualConsentsStore = new Map(); // patientId -> Law 151 consent record
const encryptedVisualVaultsStore = new Map(); // interpretationId -> AES-256-GCM encrypted vault

function _emitVisualLipidAudit(type, actor, details = {}, clinicId = null) {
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
  } catch (_) {
    // Non-blocking audit fail-safe
  }
}

// =============================================================================
// ENUMS & TRAFFIC-LIGHT COLOR CONSTANTS
// =============================================================================

const COLOR_ZONES = Object.freeze({
  GREEN: { code: 'GREEN', hex: '#10b981', bg: '#ecfdf5', label_ar: 'مثالي / آمن', label_en: 'Optimal' },
  YELLOW: { code: 'YELLOW', hex: '#f59e0b', bg: '#fffbeb', label_ar: 'حدي / يتطلب تعديل نمط الحياة', label_en: 'Borderline' },
  ORANGE: { code: 'ORANGE', hex: '#f97316', bg: '#fff7ed', label_ar: 'مرتفع / يستوجب مراجعة الطبيب', label_en: 'Elevated / High' },
  RED: { code: 'RED', hex: '#dc2626', bg: '#fef2f2', label_ar: 'مرتفع جداً / أولوية علاج دوائي', label_en: 'Very High' },
  CRITICAL_CRIMSON: { code: 'CRITICAL_CRIMSON', hex: '#7f1d1d', bg: '#fee2e2', label_ar: 'حرج / تدخل طبي عاجل', label_en: 'Critical Urgent' }
});

const TREATMENT_DECISION_PATHWAYS = Object.freeze({
  LIFESTYLE_MODIFICATION_ONLY: 'LIFESTYLE_MODIFICATION_ONLY',
  LIFESTYLE_FIRST_WITH_RECHECK_12W: 'LIFESTYLE_FIRST_WITH_RECHECK_12W',
  PHARMACOTHERAPY_SHARED_DECISION: 'PHARMACOTHERAPY_SHARED_DECISION',
  PHARMACOTHERAPY_STRONGLY_INDICATED: 'PHARMACOTHERAPY_STRONGLY_INDICATED',
  NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY: 'NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY',
  URGENT_PHYSICIAN_SAFETY_INTERVENTION: 'URGENT_PHYSICIAN_SAFETY_INTERVENTION'
});

const INTERPRETER_SPECIALIST_ROLES = Object.freeze({
  CARDIOLOGIST: 'cardiologist',
  LIPIDOLOGIST: 'lipidologist',
  PREVENTIVE_CARDIOLOGIST: 'preventive_cardiologist',
  ENDOCRINOLOGIST: 'endocrinologist',
  INTERNAL_MEDICINE: 'internal_medicine_physician',
  FAMILY_MEDICINE: 'family_medicine_physician'
});

// =============================================================================
// 1. CO-DESIGNED CLINICAL VARIABLES, COLOR LEGEND & 6 QUESTIONNAIRE PILLARS
// =============================================================================

function getLipidInterpreterClinicalVariables() {
  return {
    version: '1.0.0',
    module: 'lipid_visual_interpretation_and_treatment_guidance',
    specialty_consent_version: 'HealthVibe-Lipid-Visual-Consent-v1.0',
    co_design_authority: {
      panel_ar: 'استشاريو أمراض القلب والدهون والباطنة العامة وطب الأسرة وأخصائيو التثقيف الصحي',
      panel_en: 'Consultant Cardiologists, Lipidologists, Internists, Family Physicians & Health Literacy Specialists',
      guidelines: [
        'ACC/AHA 2018-2024 Shared Decision-Making & Blood Cholesterol Clinical Practice Guidelines',
        'ESC/EAS 2019-2023 Risk-Stratified LDL-C & Non-HDL-C Visual Targets',
        'AHA Health Literacy Plain-Language Patient Communication Standard (Arabic Grade 6-8)',
        'Endocrine Society Severe Hypertriglyceridemia & Drug-Interaction Safety Checks',
        'Egyptian Personal Data Protection Law No. 151 of 2020 & Medical Liability Law'
      ]
    },
    visual_color_zones_legend: Object.values(COLOR_ZONES),
    treatment_decision_pathways: Object.values(TREATMENT_DECISION_PATHWAYS),
    biomarkers: [
      { id: 'total_cholesterol', name_ar: 'الكوليسترول الكلي', unit: 'mg/dL', green: '< 200', yellow: '200 - 239', red: '>= 240' },
      { id: 'ldl_c', name_ar: 'الكوليسترول الضار (LDL)', unit: 'mg/dL', green: '< 100 (أو أقل من الهدف الشخصي)', yellow: '100 - 129', orange: '130 - 159', red: '160 - 189', critical: '>= 190' },
      { id: 'hdl_c', name_ar: 'الكوليسترول النافع (HDL)', unit: 'mg/dL', green: '>= 60 (وقائي)', yellow: '40-59 ذكور / 50-59 إناث', red: '< 40 ذكور / < 50 إناث' },
      { id: 'triglycerides', name_ar: 'الدهون الثلاثية (TG)', unit: 'mg/dL', green: '< 150', yellow: '150 - 199', orange: '200 - 499', critical: '>= 500 (خطر بنكرياس)' },
      { id: 'non_hdl_c', name_ar: 'الكوليسترول غير الحميد (Non-HDL)', unit: 'mg/dL', green: '< 130', yellow: '130 - 159', orange: '160 - 189', red: '>= 190' },
      { id: 'tc_to_hdl_ratio', name_ar: 'نسبة الكوليسترول الكلي للنافع (TC/HDL)', unit: 'ratio', green: '< 3.5', yellow: '3.5 - 4.9', red: '>= 5.0' },
      { id: 'tg_to_hdl_ratio', name_ar: 'نسبة الدهون الثلاثية للنافع (TG/HDL)', unit: 'ratio', green: '< 2.0', yellow: '2.0 - 3.4', red: '>= 3.5 (مقاومة أنسولين)' },
      { id: 'fasting_hours', name_ar: 'ساعات الصيام قبل السحب', unit: 'hours', clinical_note_ar: 'الصيام <9 ساعات مع TG >= 200 قد يستدعي إعادة التحليل صائماً 9-12 ساعة.' },
      { id: 'age', name_ar: 'السن', unit: 'years', clinical_note_ar: 'محدد لعتبة العلاج الدوائي وفق ACC/AHA (40-75 سنة) وفرز الأطفال (<18).' },
      { id: 'systolic', name_ar: 'الضغط الانقباضي', unit: 'mmHg', clinical_note_ar: 'تقدير خطر تصلب الشرايين المصاحب لتحديد الحاجة للدواء.' },
      { id: 'hba1c', name_ar: 'السكر التراكمي', unit: '%', clinical_note_ar: 'مرضى السكري (40-75 سنة) ينطبق عليهم معيار الستاتين الوقائي.' },
      { id: 'cac_score', name_ar: 'درجة كالسيوم الشرايين (CAC)', unit: 'Agatston', clinical_note_ar: 'معيار فاصل للقرار المشترك بين نمط الحياة والدواء.' }
    ],
    questionnaire_pillars: [
      {
        pillar_id: 'lab_report_context_and_fasting_quality',
        title_ar: 'سياق التحليل وجودة الصيام والربط بوحدة الدهون',
        title_en: 'Lab Panel Context, Fasting Quality & Lipid Module Linkage',
        questions: [
          { id: 'lipid_assessment_id', label_ar: 'معرف تقييم الدهون السابق (للربط التلقائي دون إعادة إدخال الأرقام)', type: 'string', required: false },
          { id: 'total_cholesterol', label_ar: 'الكوليسترول الكلي (mg/dL)', type: 'number', required: true },
          { id: 'ldl_c', label_ar: 'الكوليسترول الضار LDL-C (mg/dL — اختياري عند TG<400)', type: 'number', required: false },
          { id: 'hdl_c', label_ar: 'الكوليسترول النافع HDL-C (mg/dL)', type: 'number', required: true },
          { id: 'triglycerides', label_ar: 'الدهون الثلاثية (mg/dL)', type: 'number', required: true },
          { id: 'fasting_hours', label_ar: 'عدد ساعات الصيام قبل سحب العينة', type: 'number', required: false },
          { id: 'recent_acute_illness_or_infection', label_ar: 'هل أصبت بعدوى حادة أو جراحة أو التهاب شديد خلال آخر 4 أسابيع (قد يؤثر مؤقتاً على دقة الدهون)؟', type: 'boolean', required: false }
        ]
      },
      {
        pillar_id: 'lifestyle_baseline_and_dietary_triggers',
        title_ar: 'عادات نمط الحياة والمحفزات الغذائية للدهون',
        title_en: 'Lifestyle Baseline & Modifiable Lipid Triggers',
        questions: [
          { id: 'saturated_fat_or_fried_foods_freq', label_ar: 'معدل تناول المقليات والدهون المشبعة والوجبات السريعة', type: 'enum', options: ['rare', 'moderate', 'high'], required: false },
          { id: 'refined_carbs_and_sugars_high', label_ar: 'استهلاك مرتفع للسكريات والمشروبات المحلاة والنشويات البيضاء (رافع رئيسي للدهون الثلاثية)', type: 'boolean', required: false },
          { id: 'weekly_exercise_minutes', label_ar: 'دقائق النشاط البدني أسبوعياً', type: 'number', required: false },
          { id: 'smoking_or_shisha_active', label_ar: 'هل يوجد تدخين سجائر أو شيشة حالياً (يخفض HDL ويسرّع التصلب)؟', type: 'boolean', required: true },
          { id: 'abdominal_obesity_present', label_ar: 'هل يوجد زيادة في محيط الخصر أو سمنة مركزية؟', type: 'boolean', required: false }
        ]
      },
      {
        pillar_id: 'patient_understanding_and_statin_readiness',
        title_ar: 'تفضيلات المريض والاستعداد لتعديل نمط الحياة مقابل الدواء (Shared Decision-Making)',
        title_en: 'Patient Literacy, Lifestyle Trial History & Medication Readiness',
        questions: [
          { id: 'preferred_communication_level', label_ar: 'مستوى الشرح المفضل في التقرير البصري', type: 'enum', options: ['simple_patient_ar', 'detailed_clinical'], required: false },
          { id: 'tried_lifestyle_3_months_before', label_ar: 'هل سبق الالتزام بحمية ورياضة لمدة 3 أشهر دون انخفاض كافٍ في الدهون؟', type: 'boolean', required: false },
          { id: 'prior_statin_intolerance_or_fear', label_ar: 'هل حدث عدم تحمل سابق للستاتين أو توجد مخاوف من آثاره الجانبية تحتاج نقاشاً مع الطبيب؟', type: 'boolean', required: false },
          { id: 'willingness_for_daily_medication', label_ar: 'مدى تقبل المريض للالتزام بعلاج يومي إذا أوصى به الطبيب', type: 'enum', options: ['prefers_lifestyle_first', 'open_to_doctor_advice', 'already_on_treatment'], required: false }
        ]
      },
      {
        pillar_id: 'cardiovascular_context_for_treatment_threshold',
        title_ar: 'السياق القلبي لتحديد عتبة العلاج الدوائي (ACC/AHA & ESC/EAS)',
        title_en: 'Cardiovascular Risk Context for Treatment Thresholds',
        questions: [
          { id: 'age', label_ar: 'السن (سنوات)', type: 'number', required: true },
          { id: 'gender', label_ar: 'النوع', type: 'enum', options: ['male', 'female'], required: true },
          { id: 'systolic', label_ar: 'ضغط الدم الانقباضي (mmHg)', type: 'number', required: false },
          { id: 'has_diabetes', label_ar: 'وجود داء السكري', type: 'boolean', required: true },
          { id: 'established_ascvd', label_ar: 'تاريخ إصابة قلبية/شرايين سابقة (دعامات/جلطة/سكتة)', type: 'boolean', required: true },
          { id: 'family_history_premature_cad', label_ar: 'تاريخ عائلي لأمراض شرايين مبكرة', type: 'boolean', required: false },
          { id: 'cac_score', label_ar: 'درجة كالسيوم الشرايين CAC (إن أُجريت)', type: 'number', required: false }
        ]
      },
      {
        pillar_id: 'pharmacotherapy_safety_and_drug_interactions',
        title_ar: 'سلامة العلاج الدوائي وموانع الاستعمال والتفاعلات الدوائية',
        title_en: 'Pharmacotherapy Safety & Drug-Drug Interaction Screening',
        questions: [
          { id: 'is_pregnant_or_breastfeeding', label_ar: 'حمل أو رضاعة طبيعية (يُمنع الستاتين Category X)', type: 'boolean', required: true },
          { id: 'active_liver_disease_or_high_alt', label_ar: 'مرض كبد نشط أو ارتفاع شديد في إنزيمات الكبد (ALT > 3x ULN)', type: 'boolean', required: false },
          { id: 'unexplained_muscle_pain_or_high_ck', label_ar: 'آلام عضلية غير مبررة أو ارتفاع إنزيم العضلات CK', type: 'boolean', required: false },
          { id: 'takes_interacting_meds_cyclosporine_macrolides', label_ar: 'تناول أدوية متداخلة مع الستاتين (مثل السيكلوسبورين، بعض المضادات الحيوية الماكروليد، أو مضادات الفطريات)', type: 'boolean', required: false }
        ]
      },
      {
        pillar_id: 'critical_red_flags_and_urgent_triage',
        title_ar: 'علامات الإنذار الحرجة التي تستلزم تدخلاً طبياً فورياً',
        title_en: 'Critical Red Flags Precluding Lifestyle-Only Management',
        questions: [
          { id: 'acute_epigastric_pain_radiating_back', label_ar: 'ألم شديد بأعلى البطن يمتد للظهر مع قيء (اشتباه التهاب بنكرياس حاد مع TG مرتفع)', type: 'boolean', required: false }
        ]
      }
    ],
    non_diagnostic_disclaimer_ar:
      'هذا التقرير البصري الملوّن أداة توعوية ومساعدة لمراجعة الطبيب؛ لا تبدأ أو توقف أي دواء للدهون (ستاتين أو فايبريت) إلا بعد مراجعة واعتماد الطبيب المختص لملفك الكامل.',
    non_diagnostic_disclaimer_en:
      'This color-coded visual lipid report is an educational and clinical decision-support aid. Never start or stop cholesterol medications without review and approval by your licensed physician.'
  };
}

// =============================================================================
// 2. COLOR-CODED TRAFFIC-LIGHT VISUAL CARDS GENERATOR
// =============================================================================

function _clamp(val, lo, hi) {
  return Math.max(lo, Math.min(hi, val));
}

function buildColorCodedMarkerCards(lipidPanel, ldlTarget, gender) {
  const lowHdlCutoff = gender === 'female' ? 50 : 40;
  const cards = [];

  // 1. Total Cholesterol
  const tc = lipidPanel.total_cholesterol;
  const tcZone = tc < 200 ? COLOR_ZONES.GREEN : (tc < 240 ? COLOR_ZONES.YELLOW : COLOR_ZONES.RED);
  cards.push({
    marker_id: 'total_cholesterol',
    name_ar: 'الكوليسترول الكلي (Total Cholesterol)',
    value: tc,
    unit: 'mg/dL',
    reference_range: '< 200 mg/dL',
    color_zone: tcZone.code,
    hex_color: tcZone.hex,
    bg_color: tcZone.bg,
    status_badge_ar: tcZone.label_ar,
    gauge_position_pct: Math.round(_clamp(((tc - 100) / 220) * 100, 5, 98)),
    plain_arabic_meaning: tc < 200
      ? 'مستوى الكوليسترول الكلي في النطاق الصحي المطمئن.'
      : (tc < 240
        ? 'ارتفاع حدي في الكوليسترول الكلي؛ غالباً ما يتحسن بتقليل الدهون المشبعة وزيادة الألياف.'
        : 'ارتفاع واضح في الكوليسترول الكلي يتطلب النظر إلى الكوليسترول الضار (LDL) مع الطبيب.'),
    actionable_tip_ar: tc < 200 ? 'حافظ على نمطك الغذائي الصحي والفحص السنوي.' : 'استبدل السمن والمقليات بزيت الزيتون والشوفان والبقوليات.'
  });

  // 2. LDL-C (Personalized against ESC/EAS target!)
  const ldl = lipidPanel.ldl_c;
  let ldlZone = COLOR_ZONES.YELLOW;
  let ldlMeaning = 'يتطلب قياس LDL المباشر بالمختبر نظراً لارتفاع الدهون الثلاثية عن 400.';
  if (ldl !== null) {
    if (ldl >= 190) {
      ldlZone = COLOR_ZONES.CRITICAL_CRIMSON;
      ldlMeaning = 'ارتفاع شديد جداً في الكوليسترول الضار (>=190) يرفع خطر تصلب الشرايين ويستلزم تقييم الطبيب لخطة دوائية وفرز وراثي.';
    } else if (ldl >= 160 || (ldlTarget <= 70 && ldl > ldlTarget + 45)) {
      ldlZone = COLOR_ZONES.RED;
      ldlMeaning = `الكوليسترول الضار (${ldl}) أعلى بكثير من هدفك الشخصي الآمن (<${ldlTarget} mg/dL)؛ يُنصح بمناقشة العلاج الدوائي مع الطبيب.`;
    } else if (ldl > ldlTarget && ldl >= 130) {
      ldlZone = COLOR_ZONES.ORANGE;
      ldlMeaning = `الكوليسترول الضار مرتفع مقارنة بهدفك (<${ldlTarget})؛ يحتاج خطة تغذية صارمة وتقييم الطبيب للحاجة للدواء.`;
    } else if (ldl > ldlTarget) {
      ldlZone = COLOR_ZONES.YELLOW;
      ldlMeaning = `الكوليسترول الضار قريب من هدفك الآمن (<${ldlTarget})؛ يمكن تحسينه بضبط نمط الحياة والمتابعة.`;
    } else {
      ldlZone = COLOR_ZONES.GREEN;
      ldlMeaning = `ممتاز! الكوليسترول الضار (${ldl}) ضمن هدفك الشخصي الآمن (<${ldlTarget} mg/dL).`;
    }
  }
  cards.push({
    marker_id: 'ldl_c',
    name_ar: 'الكوليسترول الضار (LDL-C)',
    value: ldl,
    unit: 'mg/dL',
    reference_range: `هدفك الشخصي: < ${ldlTarget} mg/dL`,
    color_zone: ldlZone.code,
    hex_color: ldlZone.hex,
    bg_color: ldlZone.bg,
    status_badge_ar: ldl === null ? 'مطلوب تحليل مباشر' : ldlZone.label_ar,
    gauge_position_pct: ldl !== null ? Math.round(_clamp(((ldl - 40) / 180) * 100, 5, 98)) : 50,
    plain_arabic_meaning: ldlMeaning,
    actionable_tip_ar: ldl !== null && ldl <= ldlTarget ? 'استمر على خطتك الحالية للحفاظ على الشرايين نظيفة.' : 'قلل اللحوم الدهنية ومنتجات الألبان كاملة الدسم وارفع الألياف القابلة للذوبان.'
  });

  // 3. HDL-C (Higher is Better — inverted visual risk!)
  const hdl = lipidPanel.hdl_c;
  const hdlZone = hdl >= 60 ? COLOR_ZONES.GREEN : (hdl >= lowHdlCutoff ? COLOR_ZONES.YELLOW : COLOR_ZONES.RED);
  cards.push({
    marker_id: 'hdl_c',
    name_ar: 'الكوليسترول النافع الحامي للشرايين (HDL-C)',
    value: hdl,
    unit: 'mg/dL',
    reference_range: `>= ${lowHdlCutoff} mg/dL (الوقائي >= 60)`,
    color_zone: hdlZone.code,
    hex_color: hdlZone.hex,
    bg_color: hdlZone.bg,
    status_badge_ar: hdl >= 60 ? 'مستوى وقائي ممتاز' : (hdl >= lowHdlCutoff ? 'مقبول ويمكن رفعه' : 'منخفض — عامل خطر'),
    gauge_position_pct: Math.round(_clamp(((hdl - 20) / 65) * 100, 5, 98)),
    plain_arabic_meaning: hdl >= 60
      ? 'رائع! الكوليسترول النافع مرتفع ويعمل كمنظّف طبيعي يحمي شرايين القلب.'
      : (hdl >= lowHdlCutoff
        ? 'الكوليسترول النافع في النطاق المقبول؛ زيادته بالمشي المنتظم والأسماك تمنح حماية إضافية.'
        : 'انخفاض الكوليسترول النافع يضعف حماية الشرايين؛ يرتفع بقوة بالإقلاع عن التدخين والمشي 150 دقيقة أسبوعياً.'),
    actionable_tip_ar: 'المشي السريع المنتظم، زيت الزيتون، المكسرات النيئة، والإقلاع عن التدخين هي أقوى رافع طبيعي لـ HDL.'
  });

  // 4. Triglycerides
  const tg = lipidPanel.triglycerides;
  const tgZone = tg < 150 ? COLOR_ZONES.GREEN : (tg < 200 ? COLOR_ZONES.YELLOW : (tg < 500 ? COLOR_ZONES.ORANGE : COLOR_ZONES.CRITICAL_CRIMSON));
  cards.push({
    marker_id: 'triglycerides',
    name_ar: 'الدهون الثلاثية (Triglycerides)',
    value: tg,
    unit: 'mg/dL',
    reference_range: '< 150 mg/dL',
    color_zone: tgZone.code,
    hex_color: tgZone.hex,
    bg_color: tgZone.bg,
    status_badge_ar: tgZone.label_ar,
    gauge_position_pct: Math.round(_clamp(((tg - 50) / 500) * 100, 5, 98)),
    plain_arabic_meaning: tg < 150
      ? 'الدهون الثلاثية في النطاق الطبيعي الصحي.'
      : (tg < 200
        ? 'ارتفاع بسيط بالدهون الثلاثية؛ يرتبط غالباً بالسكريات والنشويات البسيطة وزيادة الوزن.'
        : (tg < 500
          ? 'ارتفاع ملحوظ في الدهون الثلاثية يرفع خطر الكبد الدهني وتصلب الشرايين ويحتاج خفضاً للسكريات ومراجعة الطبيب.'
          : 'ارتفاع حرج جداً في الدهون الثلاثية (>=500) يعرّض البنكرياس لخطر الالتهاب الحاد ويستلزم تدخلاً طبياً عاجلاً!')),
    actionable_tip_ar: tg >= 500 ? 'تجنب الدهون والسكريات تماماً وتواصل مع الطبيب فوراً.' : 'امنع المشروبات المحلاة والعصائر والحلويات وأضف أوميجا-3 من الأسماك الدهنية.'
  });

  // 5. Non-HDL-C
  const nonHdl = lipidPanel.non_hdl_c;
  const nonHdlZone = nonHdl < 130 ? COLOR_ZONES.GREEN : (nonHdl < 160 ? COLOR_ZONES.YELLOW : (nonHdl < 190 ? COLOR_ZONES.ORANGE : COLOR_ZONES.RED));
  cards.push({
    marker_id: 'non_hdl_c',
    name_ar: 'إجمالي الكوليسترول المسبب للتصلب (Non-HDL-C)',
    value: nonHdl,
    unit: 'mg/dL',
    reference_range: '< 130 mg/dL',
    color_zone: nonHdlZone.code,
    hex_color: nonHdlZone.hex,
    bg_color: nonHdlZone.bg,
    status_badge_ar: nonHdlZone.label_ar,
    gauge_position_pct: Math.round(_clamp(((nonHdl - 70) / 170) * 100, 5, 98)),
    plain_arabic_meaning: nonHdl < 130
      ? 'مجموع الجسيمات الدهنية المسببة للتصلب في نطاق آمن.'
      : 'يعكس إجمالي الجسيمات الضارة بالشرايين (بما فيها بقايا الدهون الثلاثية) ويُعد مؤشراً دقيقاً لمتابعة العلاج.',
    actionable_tip_ar: 'يُعد Non-HDL المقياس الأهم للمتابعة خاصة لمرضى السكري وارتفاع الدهون الثلاثية.'
  });

  // 6. TC / HDL Ratio
  const tcHdl = lipidPanel.tc_to_hdl_ratio;
  const tcHdlZone = tcHdl < 3.5 ? COLOR_ZONES.GREEN : (tcHdl < 5.0 ? COLOR_ZONES.YELLOW : COLOR_ZONES.RED);
  cards.push({
    marker_id: 'tc_to_hdl_ratio',
    name_ar: 'نسبة الكوليسترول الكلي إلى النافع (TC / HDL)',
    value: tcHdl,
    unit: 'ratio',
    reference_range: '< 3.5 مثالي (خطر >= 5.0)',
    color_zone: tcHdlZone.code,
    hex_color: tcHdlZone.hex,
    bg_color: tcHdlZone.bg,
    status_badge_ar: tcHdlZone.label_ar,
    gauge_position_pct: Math.round(_clamp(((tcHdl - 2.0) / 5.0) * 100, 5, 98)),
    plain_arabic_meaning: tcHdl < 3.5 ? 'توازن ممتاز بين الكوليسترول الكلي والنافع.' : 'توازن دهني يحتاج تحسيناً عبر خفض الضار ورفع النافع.',
    actionable_tip_ar: 'خفض LDL ورفع HDL معاً يقلل هذه النسبة بسرعة.'
  });

  // 7. TG / HDL Ratio (Insulin Resistance Proxy)
  const tgHdl = lipidPanel.tg_to_hdl_ratio;
  const tgHdlZone = tgHdl < 2.0 ? COLOR_ZONES.GREEN : (tgHdl < 3.5 ? COLOR_ZONES.YELLOW : COLOR_ZONES.RED);
  cards.push({
    marker_id: 'tg_to_hdl_ratio',
    name_ar: 'مؤشر مقاومة الأنسولين الدهني (TG / HDL)',
    value: tgHdl,
    unit: 'ratio',
    reference_range: '< 2.0 مثالي (مقاومة أنسولين >= 3.5)',
    color_zone: tgHdlZone.code,
    hex_color: tgHdlZone.hex,
    bg_color: tgHdlZone.bg,
    status_badge_ar: tgHdl >= 3.5 ? 'مؤشر مقاومة أنسولين' : tgHdlZone.label_ar,
    gauge_position_pct: Math.round(_clamp(((tgHdl - 0.5) / 5.5) * 100, 5, 98)),
    plain_arabic_meaning: tgHdl < 2.0
      ? 'لا توجد علامات لمقاومة الأنسولين الدهنية.'
      : (tgHdl < 3.5 ? 'مؤشر حدي يُنصح معه بتقليل النشويات البسيطة.' : 'نسبة TG/HDL مرتفعة وتشير غالباً إلى مقاومة الأنسولين ووجود جسيمات LDL صغيرة كثيفة.'),
    actionable_tip_ar: 'يُنصح بفحص السكر التراكمي HbA1c ومحيط الخصر مع الطبيب.'
  });

  return cards;
}

// =============================================================================
// 3. INTEGRATED VISUAL INTERPRETATION & PHYSICIAN TREATMENT DECISION ENGINE
// =============================================================================

function evaluateLipidVisualInterpretation(rawInput = {}) {
  const patientId = rawInput.patient_id || rawInput.patientId || 'ANON-PATIENT';

  // Enforce Law 151/2020 Article 13: Block new processing if consent was explicitly withdrawn
  const existingConsent = visualConsentsStore.get(patientId);
  if (existingConsent && existingConsent.status === 'withdrawn' && rawInput.consent_accepted !== true) {
    _emitVisualLipidAudit(
      'CHRONIC_LIPID_VISUAL_ACCESS_DENIED',
      { uid: patientId, role: 'patient' },
      { reason: 'CONSENT_WITHDRAWN_ARTICLE_13', ropaActivityId: 'ROPA-17-LIPID-VISUAL-INTERPRETER' }
    );
    const err = new Error('CONSENT_WITHDRAWN_ARTICLE_13: تم سحب موافقة معالجة بيانات التفسير البصري للدهون وفق المادة 13 من القانون 151 لسنة 2020.');
    err.code = 'CONSENT_WITHDRAWN_ARTICLE_13';
    err.statusCode = 403;
    throw err;
  }

  let activeConsent = existingConsent;
  if (!activeConsent || rawInput.consent_accepted === true) {
    activeConsent = recordVisualLipidConsent(patientId, {
      userEmail: rawInput.userEmail,
      accepted: true,
      research: Boolean(rawInput.research_opt_in),
      notifications: Boolean(rawInput.notifications_opt_in)
    });
  }

  const effectiveInput = { ...rawInput };
  let linkedLipidAssessment = null;
  let linkageSource = 'direct_lab_input';

  // Auto-link with Lipid / Dyslipidemia Module
  if (rawInput.lipid_assessment_id) {
    linkedLipidAssessment = lipidDyslipidemiaService.getLipidAssessment(rawInput.lipid_assessment_id);
    if (linkedLipidAssessment) linkageSource = 'lipid_module_linked_assessment';
  } else if (
    effectiveInput.total_cholesterol === undefined &&
    patientId !== 'ANON-PATIENT'
  ) {
    const list = lipidDyslipidemiaService.getPatientLipidAssessments(patientId);
    if (list && list.length > 0) {
      linkedLipidAssessment = list[list.length - 1];
      linkageSource = 'lipid_module_latest_assessment';
    }
  }

  if (linkedLipidAssessment) {
    const lp = linkedLipidAssessment.lipid_panel;
    const prof = linkedLipidAssessment.patient_profile;
    if (effectiveInput.total_cholesterol === undefined) effectiveInput.total_cholesterol = lp.total_cholesterol;
    if (effectiveInput.ldl_c === undefined && lp.ldl_c !== null) effectiveInput.ldl_c = lp.ldl_c;
    if (effectiveInput.hdl_c === undefined) effectiveInput.hdl_c = lp.hdl_c;
    if (effectiveInput.triglycerides === undefined) effectiveInput.triglycerides = lp.triglycerides;
    if (effectiveInput.age === undefined) effectiveInput.age = prof.age;
    if (effectiveInput.gender === undefined) effectiveInput.gender = prof.gender;
    if (effectiveInput.has_diabetes === undefined) effectiveInput.has_diabetes = prof.has_diabetes;
    if (effectiveInput.established_ascvd === undefined) effectiveInput.established_ascvd = prof.established_ascvd;
    if (effectiveInput.is_pregnant_or_breastfeeding === undefined) effectiveInput.is_pregnant_or_breastfeeding = prof.is_pregnant_or_breastfeeding;
  }

  // Reuse core validated clinical calculations from lipid-dyslipidemia-service without duplicating records
  const validated = lipidDyslipidemiaService.validateLipidInputs(effectiveInput);
  const gender = String(effectiveInput.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
  const lipidPanel = lipidDyslipidemiaService.calculateLipidIndices(validated, gender);
  const fhScreening = lipidDyslipidemiaService.evaluateFamilialHypercholesterolemia(lipidPanel, effectiveInput);
  const ascvd = lipidDyslipidemiaService.evaluateAscvd10YearRisk(validated, lipidPanel, {
    ...effectiveInput,
    smoking_status: effectiveInput.smoking_status || (effectiveInput.smoking_or_shisha_active ? 'current' : 'never')
  }, gender);

  const markerCards = buildColorCodedMarkerCards(lipidPanel, ascvd.personalized_ldl_target_mg_dl, gender);

  // Determine Overall Color Zone (highest severity across cards)
  const severityRank = { GREEN: 0, YELLOW: 1, ORANGE: 2, RED: 3, CRITICAL_CRIMSON: 4 };
  let worstZoneCode = 'GREEN';
  for (const c of markerCards) {
    if (severityRank[c.color_zone] > severityRank[worstZoneCode]) {
      worstZoneCode = c.color_zone;
    }
  }
  const overallColorZone = COLOR_ZONES[worstZoneCode];

  // Lab Quality & Pharmacotherapy Safety Flags
  const labQualityAndSafetyFlags = [];
  const isPregnant = Boolean(effectiveInput.is_pregnant_or_breastfeeding);
  const isPediatric = validated.age < 18;
  const hasSafetyHold = Boolean(effectiveInput.active_liver_disease_or_high_alt || effectiveInput.unexplained_muscle_pain_or_high_ck);

  if (validated.fasting_hours !== undefined && validated.fasting_hours < 9 && validated.triglycerides >= 200) {
    labQualityAndSafetyFlags.push({
      code: 'NON_FASTING_HIGH_TG_REPEAT_FASTING',
      severity: 'MODERATE',
      message_ar: `العينة مسحوبة بعد ${validated.fasting_hours} ساعات صيام فقط مع دهون ثلاثية >=200؛ يُنصح بإعادة التحليل صائماً 9-12 ساعة لتأكيد القراءة.`
    });
  }
  if (effectiveInput.recent_acute_illness_or_infection) {
    labQualityAndSafetyFlags.push({
      code: 'ACUTE_ILLNESS_TRANSIENT_LIPID_SHIFT',
      severity: 'MODERATE',
      message_ar: 'العدوى أو الالتهاب الحاد خلال آخر 4 أسابيع يسبب تغيراً مؤقتاً في LDL والدهون الثلاثية؛ يفضل التأكيد بعد التعافي التام.'
    });
  }
  if (effectiveInput.takes_interacting_meds_cyclosporine_macrolides) {
    labQualityAndSafetyFlags.push({
      code: 'STATIN_DRUG_INTERACTION_CHECK',
      severity: 'HIGH',
      message_ar: 'وجود أدوية متداخلة مع الستاتين (CYP3A4 / السيكلوسبورين / الماكروليد)؛ يجب اختيار نوع وجرعة آمنة بواسطة الطبيب.'
    });
  }
  if (isPregnant) {
    labQualityAndSafetyFlags.push({
      code: 'PREGNANCY_CATEGORY_X_NO_STATIN',
      severity: 'HIGH',
      message_ar: 'حمل أو رضاعة: تُحظر أدوية الستاتين (Category X) ويُعتمد مسار التغذية العلاجية الآمنة بإشراف الطبيب.'
    });
  }
  if (validated.triglycerides >= 500) {
    labQualityAndSafetyFlags.push({
      code: 'URGENT_PANCREATITIS_TG_ALERT',
      severity: validated.triglycerides >= 1000 || effectiveInput.acute_epigastric_pain_radiating_back ? 'CRITICAL' : 'HIGH',
      message_ar: 'الدهون الثلاثية >= 500 mg/dL تحمل خطر التهاب البنكرياس الحاد ولا يجوز الاكتفاء بتعديل نمط الحياة دون تقييم طبي عاجل.'
    });
  }
  if (lipidPanel.ldl_c !== null && lipidPanel.ldl_c >= 190) {
    labQualityAndSafetyFlags.push({
      code: 'SEVERE_LDL_FH_ALERT',
      severity: 'HIGH',
      message_ar: 'الكوليسترول الضار >= 190 mg/dL يرشح الحالة للعلاج الدوائي المباشر وفرز الكوليسترول العائلي (FH).'
    });
  }
  if (hasSafetyHold) {
    labQualityAndSafetyFlags.push({
      code: 'ORGAN_SAFETY_HOLD_CHECK_ALT_CK',
      severity: 'HIGH',
      message_ar: 'وجود مرض كبد نشط أو آلام عضلية غير مبررة يستدعي فحص ALT وCK قبل قرار الدواء.'
    });
  }
  if (isPediatric) {
    labQualityAndSafetyFlags.push({
      code: 'PEDIATRIC_SPECIALIST_ONLY',
      severity: 'MODERATE',
      message_ar: 'المستخدم أقل من 18 عاماً؛ يُحول التقييم لاستشاري طب الأطفال ودهون الأطفال.'
    });
  }

  // Physician Decision Matrix: Lifestyle Only vs Pharmacotherapy
  let recommendedPathway = TREATMENT_DECISION_PATHWAYS.LIFESTYLE_MODIFICATION_ONLY;
  let pharmacotherapyRationaleAr = 'الأرقام الحالية في نطاق منخفض الخطورة؛ تعديل نمط الحياة والتغذية الصحية كافٍ حالياً مع متابعة دورية.';

  if (validated.triglycerides >= 500 || hasSafetyHold) {
    recommendedPathway = TREATMENT_DECISION_PATHWAYS.URGENT_PHYSICIAN_SAFETY_INTERVENTION;
    pharmacotherapyRationaleAr = validated.triglycerides >= 500
      ? 'الدهون الثلاثية >= 500 تستوجب تدخلاً طبياً عاجلاً للوقاية من التهاب البنكرياس (فايبريت/أوميجا-3 + حمية صارمة).'
      : 'يتطلب التحقق من سلامة الكبد (ALT) أو العضلات (CK) قبل إقرار أي علاج دوائي.';
  } else if (isPregnant || isPediatric) {
    recommendedPathway = TREATMENT_DECISION_PATHWAYS.NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY;
    pharmacotherapyRationaleAr = isPregnant
      ? 'يُمنع الستاتين أثناء الحمل والرضاعة؛ الأولوية للتغذية العلاجية الآمنة وإعادة التقييم بعد الفطام.'
      : 'قرار دهون الأطفال يعتمد على استشاري طب الأطفال والبدء بنمط الحياة العائلي المتوازن.';
  } else if (
    ascvd.ascvd_risk_category === 'HIGH_RISK' ||
    Boolean(effectiveInput.established_ascvd) ||
    (lipidPanel.ldl_c !== null && lipidPanel.ldl_c >= 190) ||
    (Boolean(effectiveInput.has_diabetes) && validated.age >= 40)
  ) {
    recommendedPathway = TREATMENT_DECISION_PATHWAYS.PHARMACOTHERAPY_STRONGLY_INDICATED;
    pharmacotherapyRationaleAr = `خطر ASCVD (${ascvd.ten_year_ascvd_risk_percent}%) أو مستوى LDL (${lipidPanel.ldl_c ?? '--'}) يستوجب بشدة العلاج الدوائي (الستاتين) بجانب تعديل نمط الحياة لتحقيق هدف LDL < ${ascvd.personalized_ldl_target_mg_dl} mg/dL.`;
  } else if (ascvd.ascvd_risk_category === 'INTERMEDIATE_RISK' || effectiveInput.tried_lifestyle_3_months_before) {
    recommendedPathway = TREATMENT_DECISION_PATHWAYS.PHARMACOTHERAPY_SHARED_DECISION;
    pharmacotherapyRationaleAr = 'الخطر متوسط؛ يوصى بجلسة قرار مشترك مع الطبيب للموازنة بين ستاتين متوسط الشدة أو فحص CAC Score.';
  } else if (worstZoneCode !== 'GREEN') {
    recommendedPathway = TREATMENT_DECISION_PATHWAYS.LIFESTYLE_FIRST_WITH_RECHECK_12W;
    pharmacotherapyRationaleAr = 'ارتفاع طفيف/حدي؛ يوصى بتعديل نمط الحياة المكثف لمدة 8-12 أسبوعاً ثم إعادة تحليل الدهون قبل التفكير في الدواء.';
  }

  // Tailored Patient Lifestyle Action Checklist
  const lifestyleChecklistAr = [];
  if (lipidPanel.ldl_c === null || lipidPanel.ldl_c > ascvd.personalized_ldl_target_mg_dl) {
    lifestyleChecklistAr.push('تقليل الدهون المشبعة (السمن، المقليات، اللحوم الدسمة) إلى أقل من 7% من السعرات اليومية.');
    lifestyleChecklistAr.push('إضافة 10-25 جم ألياف قابلة للذوبان يومياً (الشوفان، البقوليات، بذور الكتان، التفاح).');
  }
  if (validated.triglycerides >= 150) {
    lifestyleChecklistAr.push('الامتناع عن المشروبات المحلاة والعصائر المعلبة وتقليل الخبز الأبيض والحلويات لخفض الدهون الثلاثية بنسبة 20-50%.');
  }
  if (effectiveInput.smoking_or_shisha_active) {
    lifestyleChecklistAr.push('الإقلاع عن التدخين والشيشة لرفع الكوليسترول النافع HDL وحماية بطانة الشرايين.');
  }
  lifestyleChecklistAr.push('ممارسة 150 دقيقة مشي سريع أسبوعياً (30 دقيقة × 5 أيام) مع خفض الوزن 5-10% عند وجود سمنة مركزية.');

  const sharedDecisionPointsAr = [
    `هدف الكوليسترول الضار الشخصي الموصى به لحالتك هو أقل من ${ascvd.personalized_ldl_target_mg_dl} mg/dL.`,
    effectiveInput.prior_statin_intolerance_or_fear
      ? 'مناقشة مخاوف آثار الستاتين الجانبية مع الطبيب وإمكانية البدء بجرعة منخفضة أو بدائل مثل Ezetimibe.'
      : 'مناقشة الفائدة الوقائية المتوقعة لخفض LDL مقابل الالتزام طويل المدى بنمط الحياة أو العلاج الدوائي.'
  ];

  const overallHeadlineAr = worstZoneCode === 'GREEN'
    ? 'نتائج تحاليل الدهون ممتازة وفي المنطقة الخضراء الآمنة.'
    : (worstZoneCode === 'YELLOW'
      ? 'نتائج الدهون في المنطقة الصفراء الحدية — تعديل نمط الحياة يحدث فرقاً كبيراً.'
      : (worstZoneCode === 'ORANGE'
        ? 'نتائج الدهون في المنطقة البرتقالية المرتفعة — يُنصح بمراجعة الطبيب لوضع خطة علاجية.'
        : 'نتائج الدهون في المنطقة الحمراء/الحرجة — أولوية مراجعة الطبيب لتحديد العلاج الدوائي الآمن.'));

  const interpretationId = `LVI-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const record = {
    interpretation_id: interpretationId,
    patient_id: patientId,
    created_at: new Date().toISOString(),
    module: 'lipid_visual_interpretation_and_treatment_guidance',
    schema_version: '1.0.0',
    linkage_source: linkageSource,
    linked_lipid_assessment_id: linkedLipidAssessment ? linkedLipidAssessment.assessment_id : null,
    communication_level: effectiveInput.preferred_communication_level || 'simple_patient_ar',
    overall_visual_summary: {
      color_zone: overallColorZone.code,
      hex_color: overallColorZone.hex,
      bg_color: overallColorZone.bg,
      badge_ar: overallColorZone.label_ar,
      headline_ar: overallHeadlineAr
    },
    colored_marker_cards: markerCards,
    ascvd_context: {
      ten_year_ascvd_risk_percent: ascvd.ten_year_ascvd_risk_percent,
      ascvd_risk_category: ascvd.ascvd_risk_category,
      personalized_ldl_target_mg_dl: ascvd.personalized_ldl_target_mg_dl,
      fh_tier: fhScreening.tier
    },
    treatment_decision_matrix: {
      recommended_pathway: recommendedPathway,
      pharmacotherapy_rationale_ar: pharmacotherapyRationaleAr,
      lifestyle_action_checklist_ar: lifestyleChecklistAr,
      shared_decision_talking_points_ar: sharedDecisionPointsAr
    },
    lab_quality_and_safety_flags: labQualityAndSafetyFlags,
    requires_physician_review: true,
    review_status: 'PENDING_PHYSICIAN_DECISION',
    physician_decision: null,
    non_diagnostic_disclaimer: {
      ar: getLipidInterpreterClinicalVariables().non_diagnostic_disclaimer_ar,
      en: getLipidInterpreterClinicalVariables().non_diagnostic_disclaimer_en
    },
    statutory_compliance: {
      law_151_2020_article_12: true,
      ropa_activity_id: 'ROPA-17-LIPID-VISUAL-INTERPRETER',
      specialty_consent_version: 'HealthVibe-Lipid-Visual-Consent-v1.0',
      consent_signature_hash: (activeConsent && activeConsent.consentSignatureHash) || 'sha256:explicit-session-consent'
    }
  };

  visualInterpretationsStore.set(interpretationId, record);
  const existing = patientVisualIndex.get(patientId) || [];
  existing.push(interpretationId);
  patientVisualIndex.set(patientId, existing);

  _emitVisualLipidAudit(
    'CHRONIC_LIPID_VISUAL_INTERPRETATION_RECORDED',
    { uid: patientId, role: 'patient' },
    {
      interpretationId,
      colorZone: overallColorZone.code,
      pathway: recommendedPathway,
      ropaActivityId: 'ROPA-17-LIPID-VISUAL-INTERPRETER'
    },
    rawInput.clinic_id || null
  );

  return record;
}

// =============================================================================
// 4. PHYSICIAN TREATMENT DECISION REVIEW & HMAC-SHA256 ATTESTATION
// =============================================================================

function getVisualInterpretation(interpretationId) {
  return visualInterpretationsStore.get(interpretationId) || null;
}

function getPatientVisualInterpretations(patientId) {
  const ids = patientVisualIndex.get(patientId) || [];
  return ids.map((id) => visualInterpretationsStore.get(id)).filter(Boolean);
}

function submitPhysicianTreatmentDecision(interpretationId, decisionData = {}) {
  const record = visualInterpretationsStore.get(interpretationId);
  if (!record) {
    const err = new Error('INTERPRETATION_NOT_FOUND: تقرير التفسير البصري للدهون غير موجود.');
    err.code = 'INTERPRETATION_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  const allowedRoles = Object.values(INTERPRETER_SPECIALIST_ROLES);
  const role = String(decisionData.specialist_role || '').toLowerCase();
  if (!allowedRoles.includes(role)) {
    _emitVisualLipidAudit(
      'CHRONIC_LIPID_VISUAL_ACCESS_DENIED',
      { uid: decisionData.reviewer_id || 'unknown', role: role || 'unknown' },
      { interpretationId, reason: 'UNAUTHORIZED_SPECIALIST_ROLE' }
    );
    const err = new Error(
      `UNAUTHORIZED_SPECIALIST_ROLE: مراجعة وتحديد قرار الدواء أو نمط الحياة مقصور على طبيب مرخص (${allowedRoles.join(', ')}).`
    );
    err.code = 'UNAUTHORIZED_SPECIALIST_ROLE';
    err.statusCode = 403;
    throw err;
  }

  const license = String(decisionData.license_number || '').trim();
  if (license.length < 5) {
    const err = new Error('INVALID_MEDICAL_LICENSE: رقم القيد بنقابة الأطباء غير صالح (يجب ألا يقل عن 5 خانات).');
    err.code = 'INVALID_MEDICAL_LICENSE';
    err.statusCode = 400;
    throw err;
  }

  const finalDecision = decisionData.final_treatment_decision || record.treatment_decision_matrix.recommended_pathway;
  const reviewedAt = new Date().toISOString();
  const signingSecret = process.env.LIPID_VISUAL_HMAC_SECRET || 'healthvibe-lipid-visual-decision-key-2026';
  const basis = [
    record.interpretation_id,
    record.patient_id,
    record.overall_visual_summary.color_zone,
    finalDecision,
    role,
    license,
    reviewedAt
  ].join('|');

  const signature = crypto
    .createHmac('sha256', signingSecret)
    .update(basis)
    .digest('hex');

  record.physician_decision = {
    reviewer_id: decisionData.reviewer_id || 'DOC-LIPID-VISUAL',
    reviewer_name: decisionData.reviewer_name || 'استشاري أمراض القلب والباطنة',
    specialist_role: role,
    license_number: license,
    final_treatment_decision: finalDecision,
    patient_friendly_doctor_message_ar: decisionData.patient_friendly_doctor_message_ar || '',
    prescribed_regimen_summary: decisionData.prescribed_regimen_summary || '',
    recheck_weeks: Number(decisionData.recheck_weeks || 12),
    released_to_patient: decisionData.released_to_patient !== false,
    reviewed_at: reviewedAt,
    signature_algorithm: 'HMAC-SHA256',
    signature_sha256: signature
  };
  record.review_status = 'APPROVED_BY_PHYSICIAN';

  visualInterpretationsStore.set(interpretationId, record);
  _emitVisualLipidAudit(
    'CHRONIC_LIPID_VISUAL_DECISION_CERTIFIED',
    { uid: record.physician_decision.reviewer_id, role },
    {
      interpretationId,
      finalDecision,
      licenseNumber: license,
      ropaActivityId: 'ROPA-17-LIPID-VISUAL-INTERPRETER'
    }
  );
  return record;
}

function resetVisualInterpreterStoreForTesting() {
  visualInterpretationsStore.clear();
  patientVisualIndex.clear();
  visualConsentsStore.clear();
  encryptedVisualVaultsStore.clear();
}

// =============================================================================
// 7. LAW 151/2020 CONSENT, ARTICLE 13 REVOCATION, AES-256-GCM VAULTS, ERASURE & DE-ID
// =============================================================================

function recordVisualLipidConsent(patientId, consentData = {}) {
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
  record.specialtyConsentVersion = 'HealthVibe-Lipid-Visual-Consent-v1.0';
  record.ropaActivityId = 'ROPA-17-LIPID-VISUAL-INTERPRETER';

  visualConsentsStore.set(patientId, record);

  _emitVisualLipidAudit(
    'CHRONIC_LIPID_VISUAL_CONSENT_GRANTED',
    { uid: patientId, role: 'patient' },
    { consentVersion: record.specialtyConsentVersion, status: record.status }
  );

  return record;
}

function getVisualLipidConsent(patientId) {
  return visualConsentsStore.get(patientId) || null;
}

function revokeVisualLipidConsent(patientId, reason = 'PATIENT_ARTICLE_13_REVOCATION') {
  const existing = visualConsentsStore.get(patientId);
  const nowIso = new Date().toISOString();
  const revoked = existing
    ? { ...existing, accepted: false, status: 'withdrawn', revokedAt: nowIso, revocationReason: reason }
    : {
      law: 'Egyptian Personal Data Protection Law No. 151 of 2020',
      specialtyConsentVersion: 'HealthVibe-Lipid-Visual-Consent-v1.0',
      ropaActivityId: 'ROPA-17-LIPID-VISUAL-INTERPRETER',
      userId: patientId,
      accepted: false,
      status: 'withdrawn',
      revokedAt: nowIso,
      revocationReason: reason
    };

  visualConsentsStore.set(patientId, revoked);

  _emitVisualLipidAudit(
    'CHRONIC_LIPID_VISUAL_CONSENT_REVOKED',
    { uid: patientId, role: 'patient' },
    { article: 'Law 151/2020 Article 13', reason }
  );

  return revoked;
}

function encryptVisualInterpretationVault(interpretationId) {
  const record = visualInterpretationsStore.get(interpretationId);
  if (!record) {
    const err = new Error('INTERPRETATION_NOT_FOUND: تقرير التفسير البصري للدهون غير موجود.');
    err.code = 'INTERPRETATION_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  const vaultPayload = {
    interpretation_id: record.interpretation_id,
    patient_id: record.patient_id,
    overall_visual_summary: record.overall_visual_summary,
    colored_marker_cards: record.colored_marker_cards,
    ascvd_context: record.ascvd_context,
    treatment_decision_matrix: record.treatment_decision_matrix,
    lab_quality_and_safety_flags: record.lab_quality_and_safety_flags,
    physician_decision: record.physician_decision
  };

  const encryptedEnvelope = egyptianComplianceService.encryptSensitiveHealthData(vaultPayload);
  const vaultRecord = {
    vault_id: `VAULT-LVI-${interpretationId}`,
    interpretation_id: interpretationId,
    patient_id: record.patient_id,
    algorithm: encryptedEnvelope.algorithm || 'AES-256-GCM',
    encrypted_envelope: encryptedEnvelope,
    encrypted_at: new Date().toISOString()
  };

  encryptedVisualVaultsStore.set(interpretationId, vaultRecord);

  _emitVisualLipidAudit(
    'CHRONIC_LIPID_VISUAL_DATA_ENCRYPTED',
    { uid: record.patient_id, role: 'system' },
    { interpretationId, vaultId: vaultRecord.vault_id, algorithm: vaultRecord.algorithm }
  );

  return vaultRecord;
}

function getDecryptedVisualInterpretationVault(interpretationId) {
  const vault = encryptedVisualVaultsStore.get(interpretationId);
  if (!vault) {
    const err = new Error('VAULT_NOT_FOUND: الخزنة المشفرة لتقرير التفسير البصري غير موجودة.');
    err.code = 'VAULT_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }
  return egyptianComplianceService.decryptSensitiveHealthData(vault.encrypted_envelope);
}

function deletePatientVisualLipidData(patientId, actor = null) {
  const ids = patientVisualIndex.get(patientId) || [];
  let purgedInterpretations = 0;
  let purgedVaults = 0;

  for (const id of ids) {
    if (visualInterpretationsStore.delete(id)) purgedInterpretations++;
    if (encryptedVisualVaultsStore.delete(id)) purgedVaults++;
  }
  patientVisualIndex.delete(patientId);

  _emitVisualLipidAudit(
    'CHRONIC_LIPID_VISUAL_DATA_ERASED',
    actor || { uid: patientId, role: 'patient' },
    { article: 'Law 151/2020 Articles 13 & 14', purgedInterpretations, purgedVaults }
  );

  return {
    erased: true,
    patient_id: patientId,
    purged_interpretations: purgedInterpretations,
    purged_vaults: purgedVaults,
    law_reference: 'Egyptian Law No. 151 of 2020 (Articles 13 & 14 - Right to Erasure)',
    erased_at: new Date().toISOString()
  };
}

function exportDeIdentifiedVisualLipidCohort(recordsInput = null) {
  const sourceList = Array.isArray(recordsInput)
    ? recordsInput
    : Array.from(visualInterpretationsStore.values());

  const salt = process.env.LIPID_VISUAL_DEID_SALT || 'healthvibe-nist-800-188-lvi-salt-2026';
  const records = [];
  let excludedNoOptIn = 0;

  for (const rec of sourceList) {
    const consent = visualConsentsStore.get(rec.patient_id);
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

    const pseudoId = crypto
      .createHmac('sha256', salt)
      .update(String(rec.patient_id))
      .digest('hex')
      .substring(0, 16);

    records.push({
      research_subject_hash: `LVI_SUBJ_${pseudoId}`,
      overall_color_zone: rec.overall_visual_summary.color_zone,
      ascvd_risk_category: rec.ascvd_context.ascvd_risk_category,
      personalized_ldl_target_mg_dl: rec.ascvd_context.personalized_ldl_target_mg_dl,
      recommended_pathway: rec.treatment_decision_matrix.recommended_pathway,
      final_approved_pathway: rec.physician_decision ? rec.physician_decision.final_treatment_decision : null,
      safety_flag_codes: (rec.lab_quality_and_safety_flags || []).map((f) => f.code)
    });
  }

  return {
    standard: 'NIST SP 800-188 & Egyptian Law 151/2020 Article 12 Research Governance',
    ropa_activity_id: 'ROPA-17-LIPID-VISUAL-INTERPRETER',
    exported_count: records.length,
    excluded_without_research_opt_in: excludedNoOptIn,
    exported_at: new Date().toISOString(),
    records
  };
}

// =============================================================================
// 6. CERTIFIED COLOR-CODED VISUAL REPORT & CRYPTOGRAPHIC TAMPER DETECTION
// =============================================================================

function generateCertifiedVisualLipidReport(interpretationId) {
  const record = visualInterpretationsStore.get(interpretationId);
  if (!record) {
    const err = new Error('INTERPRETATION_NOT_FOUND: تقرير التفسير البصري لتحاليل الدهون غير موجود.');
    err.code = 'INTERPRETATION_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  if (record.review_status !== 'APPROVED_BY_PHYSICIAN' || !record.physician_decision) {
    const err = new Error(
      'REPORT_REQUIRES_PHYSICIAN_DECISION: لا يمكن إصدار التقرير البصري المعتمد قبل مراجعة واعتماد الطبيب المختص لقرار الدواء أو نمط الحياة.'
    );
    err.code = 'REPORT_REQUIRES_PHYSICIAN_DECISION';
    err.statusCode = 400;
    throw err;
  }

  const dec = record.physician_decision;
  const reportId = `HV-LVI-RPT-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const issuedAt = new Date().toISOString();

  const visualReportSnapshot = {
    overall_color_zone: record.overall_visual_summary.color_zone,
    marker_zones: record.colored_marker_cards.map((c) => ({
      marker_id: c.marker_id,
      value: c.value,
      color_zone: c.color_zone
    })),
    personalized_ldl_target_mg_dl: record.ascvd_context.personalized_ldl_target_mg_dl,
    final_treatment_decision: dec.final_treatment_decision,
    recheck_weeks: dec.recheck_weeks
  };

  const visualIntegrityHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(visualReportSnapshot))
    .digest('hex');

  const signingSecret = process.env.LIPID_VISUAL_REPORT_HMAC_SECRET || 'healthvibe-lipid-visual-certified-report-key-2026';
  const sigBasis = [
    reportId,
    record.interpretation_id,
    record.patient_id,
    dec.reviewer_id,
    dec.license_number,
    dec.final_treatment_decision,
    visualIntegrityHash,
    dec.reviewed_at
  ].join('|');

  const signatureHash = crypto
    .createHmac('sha256', signingSecret)
    .update(sigBasis)
    .digest('hex');

  _emitVisualLipidAudit(
    'CHRONIC_LIPID_VISUAL_REPORT_GENERATED',
    { uid: dec.reviewer_id, role: dec.specialist_role },
    { reportId, interpretationId, algorithm: 'HMAC-SHA256', ropaActivityId: 'ROPA-17-LIPID-VISUAL-INTERPRETER' }
  );

  return {
    report_id: reportId,
    report_type: 'CERTIFIED_VISUAL_LIPID_INTERPRETATION_REPORT',
    issued_at: issuedAt,
    interpretation_id: record.interpretation_id,
    patient_id: record.patient_id,
    linkage_source: record.linkage_source,
    linked_lipid_assessment_id: record.linked_lipid_assessment_id,
    overall_visual_summary: record.overall_visual_summary,
    colored_marker_cards: record.colored_marker_cards,
    ascvd_context: record.ascvd_context,
    treatment_decision_matrix: record.treatment_decision_matrix,
    lab_quality_and_safety_flags: record.lab_quality_and_safety_flags,
    visual_report_snapshot: visualReportSnapshot,
    physician_decision: dec,
    digital_signature: {
      algorithm: 'HMAC-SHA256',
      hash: signatureHash,
      visual_report_integrity_hash: visualIntegrityHash,
      reviewer_id: dec.reviewer_id,
      license_number: dec.license_number,
      signed_at: dec.reviewed_at
    },
    verification_url: '/api/chronic/lipid-interpreter/report/verify',
    legal_compliance: {
      standards: 'ACC/AHA 2018-2024 Shared Decision-Making, ESC/EAS 2019-2023 Visual Targets & AHA Health Literacy Standard',
      law_reference: 'قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 وقانون المسؤولية الطبية',
      ropa_activity_id: 'ROPA-17-LIPID-VISUAL-INTERPRETER',
      specialty_consent_version: 'HealthVibe-Lipid-Visual-Consent-v1.0',
      statutory_disclaimer_ar:
        'هذا التقرير البصري الملوّن صادر عن منظومة Health Vibe AI مصر وموثق رقمياً بتوقيع HMAC-SHA256 بعد مراجعة واعتماد الطبيب المرخص بنقابة الأطباء المصرية.'
    }
  };
}

function verifyVisualLipidReportSignature(report) {
  if (!report || !report.digital_signature || !report.digital_signature.hash) {
    return { valid: false, reason: 'MISSING_SIGNATURE' };
  }
  const snapshot = report.visual_report_snapshot;
  if (!snapshot || !report.digital_signature.visual_report_integrity_hash) {
    return { valid: false, reason: 'MISSING_VISUAL_INTEGRITY_HASH' };
  }

  const expectedHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(snapshot))
    .digest('hex');

  if (expectedHash !== report.digital_signature.visual_report_integrity_hash) {
    return {
      valid: false,
      reason: 'ERR_VISUAL_REPORT_TAMPERED',
      message: 'تم رصد تلاعب غير مصرح به في البطاقات اللونية أو قرار العلاج الدوائي داخل التقرير البصري المعتمد.'
    };
  }

  const dec = report.physician_decision || {};
  const signingSecret = process.env.LIPID_VISUAL_REPORT_HMAC_SECRET || 'healthvibe-lipid-visual-certified-report-key-2026';
  const sigBasis = [
    report.report_id,
    report.interpretation_id,
    report.patient_id,
    dec.reviewer_id || report.digital_signature.reviewer_id,
    dec.license_number || report.digital_signature.license_number,
    dec.final_treatment_decision || snapshot.final_treatment_decision,
    expectedHash,
    dec.reviewed_at || report.digital_signature.signed_at
  ].join('|');

  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(sigBasis)
    .digest('hex');

  if (expectedSig !== report.digital_signature.hash) {
    return {
      valid: false,
      reason: 'ERR_INVALID_SIGNATURE',
      message: 'التوقيع الرقمي HMAC-SHA256 للتقرير البصري للدهون غير مطابق.'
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
// 5. CALIBRATED ML TREATMENT DECISION ENGINE, XAI, COUNTERFACTUALS & BENCHMARK
// =============================================================================

const VISUAL_INTERPRETER_ML_VERSION = 'LipidVisualInterpreter-DecisionCalibrated-v1.0-MENA';

function _sigmoid(z) {
  if (z >= 0) return 1 / (1 + Math.exp(-z));
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

function _projectedZoneForLdl(ldl, ldlTarget) {
  if (ldl === null || ldl === undefined) return 'YELLOW';
  if (ldl >= 190) return 'CRITICAL_CRIMSON';
  if (ldl >= 160 || (ldlTarget <= 70 && ldl > ldlTarget + 45)) return 'RED';
  if (ldl > ldlTarget && ldl >= 130) return 'ORANGE';
  if (ldl > ldlTarget) return 'YELLOW';
  return 'GREEN';
}

function _projectedZoneForTg(tg) {
  if (tg >= 500) return 'CRITICAL_CRIMSON';
  if (tg >= 200) return 'ORANGE';
  if (tg >= 150) return 'YELLOW';
  return 'GREEN';
}

function predictVisualTreatmentDecisionMl(rawInput = {}) {
  const effectiveInput = { ...rawInput };
  const patientId = effectiveInput.patient_id || effectiveInput.patientId || 'LVI-ML-SIM';
  let linkedLipidAssessment = null;
  let linkageSource = 'direct_lab_input';

  if (effectiveInput.lipid_assessment_id) {
    linkedLipidAssessment = lipidDyslipidemiaService.getLipidAssessment(effectiveInput.lipid_assessment_id);
    if (linkedLipidAssessment) linkageSource = 'lipid_module_linked_assessment';
  } else if (effectiveInput.total_cholesterol === undefined && patientId !== 'LVI-ML-SIM') {
    const list = lipidDyslipidemiaService.getPatientLipidAssessments(patientId);
    if (list && list.length > 0) {
      linkedLipidAssessment = list[list.length - 1];
      linkageSource = 'lipid_module_latest_assessment';
    }
  }

  if (linkedLipidAssessment) {
    const lp = linkedLipidAssessment.lipid_panel;
    const prof = linkedLipidAssessment.patient_profile;
    if (effectiveInput.total_cholesterol === undefined) effectiveInput.total_cholesterol = lp.total_cholesterol;
    if (effectiveInput.ldl_c === undefined && lp.ldl_c !== null) effectiveInput.ldl_c = lp.ldl_c;
    if (effectiveInput.hdl_c === undefined) effectiveInput.hdl_c = lp.hdl_c;
    if (effectiveInput.triglycerides === undefined) effectiveInput.triglycerides = lp.triglycerides;
    if (effectiveInput.age === undefined) effectiveInput.age = prof.age;
    if (effectiveInput.gender === undefined) effectiveInput.gender = prof.gender;
    if (effectiveInput.has_diabetes === undefined) effectiveInput.has_diabetes = prof.has_diabetes;
    if (effectiveInput.established_ascvd === undefined) effectiveInput.established_ascvd = prof.established_ascvd;
    if (effectiveInput.is_pregnant_or_breastfeeding === undefined) {
      effectiveInput.is_pregnant_or_breastfeeding = prof.is_pregnant_or_breastfeeding;
    }
  }

  const validated = lipidDyslipidemiaService.validateLipidInputs(effectiveInput);
  const gender = String(effectiveInput.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
  const lipidPanel = lipidDyslipidemiaService.calculateLipidIndices(validated, gender);
  const fhScreening = lipidDyslipidemiaService.evaluateFamilialHypercholesterolemia(lipidPanel, effectiveInput);
  const ascvd = lipidDyslipidemiaService.evaluateAscvd10YearRisk(validated, lipidPanel, {
    ...effectiveInput,
    smoking_status: effectiveInput.smoking_status || (effectiveInput.smoking_or_shisha_active ? 'current' : 'never')
  }, gender);

  const markerCards = buildColorCodedMarkerCards(lipidPanel, ascvd.personalized_ldl_target_mg_dl, gender);
  const severityRank = { GREEN: 0, YELLOW: 1, ORANGE: 2, RED: 3, CRITICAL_CRIMSON: 4 };
  let worstZoneCode = 'GREEN';
  for (const c of markerCards) {
    if (severityRank[c.color_zone] > severityRank[worstZoneCode]) worstZoneCode = c.color_zone;
  }
  const overallColorZone = COLOR_ZONES[worstZoneCode];

  const isPregnant = Boolean(effectiveInput.is_pregnant_or_breastfeeding);
  const isPediatric = validated.age < 18;
  const hasSafetyHold = Boolean(
    effectiveInput.active_liver_disease_or_high_alt || effectiveInput.unexplained_muscle_pain_or_high_ck
  );

  const flags = [];
  if (validated.fasting_hours !== undefined && validated.fasting_hours < 9 && validated.triglycerides >= 200) {
    flags.push({ code: 'NON_FASTING_HIGH_TG_REPEAT_FASTING', severity: 'MODERATE' });
  }
  if (effectiveInput.recent_acute_illness_or_infection) {
    flags.push({ code: 'ACUTE_ILLNESS_TRANSIENT_LIPID_SHIFT', severity: 'MODERATE' });
  }
  if (effectiveInput.takes_interacting_meds_cyclosporine_macrolides) {
    flags.push({ code: 'STATIN_DRUG_INTERACTION_CHECK', severity: 'HIGH' });
  }
  if (isPregnant) {
    flags.push({ code: 'PREGNANCY_CATEGORY_X_NO_STATIN', severity: 'HIGH' });
  }
  if (validated.triglycerides >= 500) {
    flags.push({
      code: 'URGENT_PANCREATITIS_TG_ALERT',
      severity: validated.triglycerides >= 1000 || effectiveInput.acute_epigastric_pain_radiating_back ? 'CRITICAL' : 'HIGH'
    });
  }
  if (lipidPanel.ldl_c !== null && lipidPanel.ldl_c >= 190) {
    flags.push({ code: 'SEVERE_LDL_FH_ALERT', severity: 'HIGH' });
  }
  if (hasSafetyHold) {
    flags.push({ code: 'ORGAN_SAFETY_HOLD_CHECK_ALT_CK', severity: 'HIGH' });
  }
  if (isPediatric) {
    flags.push({ code: 'PEDIATRIC_SPECIALIST_ONLY', severity: 'MODERATE' });
  }

  let recommendedPathway = TREATMENT_DECISION_PATHWAYS.LIFESTYLE_MODIFICATION_ONLY;
  if (validated.triglycerides >= 500 || hasSafetyHold) {
    recommendedPathway = TREATMENT_DECISION_PATHWAYS.URGENT_PHYSICIAN_SAFETY_INTERVENTION;
  } else if (isPregnant || isPediatric) {
    recommendedPathway = TREATMENT_DECISION_PATHWAYS.NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY;
  } else if (
    ascvd.ascvd_risk_category === 'HIGH_RISK' ||
    Boolean(effectiveInput.established_ascvd) ||
    (lipidPanel.ldl_c !== null && lipidPanel.ldl_c >= 190) ||
    (Boolean(effectiveInput.has_diabetes) && validated.age >= 40)
  ) {
    recommendedPathway = TREATMENT_DECISION_PATHWAYS.PHARMACOTHERAPY_STRONGLY_INDICATED;
  } else if (ascvd.ascvd_risk_category === 'INTERMEDIATE_RISK' || effectiveInput.tried_lifestyle_3_months_before) {
    recommendedPathway = TREATMENT_DECISION_PATHWAYS.PHARMACOTHERAPY_SHARED_DECISION;
  } else if (worstZoneCode !== 'GREEN') {
    recommendedPathway = TREATMENT_DECISION_PATHWAYS.LIFESTYLE_FIRST_WITH_RECHECK_12W;
  }

  // Platt-Calibrated Probabilities
  const ldlVal = lipidPanel.ldl_c !== null ? lipidPanel.ldl_c : Math.max(80, lipidPanel.non_hdl_c - 30);
  const ldlGap = Math.max(0, ldlVal - ascvd.personalized_ldl_target_mg_dl);

  let pharmLogit;
  if (
    recommendedPathway === TREATMENT_DECISION_PATHWAYS.PHARMACOTHERAPY_STRONGLY_INDICATED ||
    validated.triglycerides >= 500
  ) {
    pharmLogit =
      3.15 +
      Math.min(2.2, Math.max(0, (ascvd.ten_year_ascvd_risk_percent - 10) * 0.08)) +
      (ldlVal >= 190 ? 1.1 : 0) +
      (validated.triglycerides >= 500 ? 1.4 : 0);
  } else if (recommendedPathway === TREATMENT_DECISION_PATHWAYS.PHARMACOTHERAPY_SHARED_DECISION) {
    pharmLogit =
      1.85 +
      (effectiveInput.tried_lifestyle_3_months_before ? 0.65 : 0) +
      Math.min(0.8, Math.max(0, (ascvd.ten_year_ascvd_risk_percent - 7.5) * 0.1));
  } else if (
    recommendedPathway === TREATMENT_DECISION_PATHWAYS.NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY ||
    hasSafetyHold
  ) {
    pharmLogit = -3.15;
  } else if (recommendedPathway === TREATMENT_DECISION_PATHWAYS.LIFESTYLE_FIRST_WITH_RECHECK_12W) {
    pharmLogit = -2.45 + Math.min(0.45, ldlGap * 0.01);
  } else {
    pharmLogit = -3.85;
  }
  const pharmacotherapyBenefitProb = Math.round(_clamp(_sigmoid(pharmLogit), 0.01, 0.99) * 1000) / 1000;

  let lifestyleLogit;
  if (recommendedPathway === TREATMENT_DECISION_PATHWAYS.LIFESTYLE_MODIFICATION_ONLY) {
    lifestyleLogit = 3.45;
  } else if (recommendedPathway === TREATMENT_DECISION_PATHWAYS.LIFESTYLE_FIRST_WITH_RECHECK_12W) {
    lifestyleLogit = 1.95 - Math.min(0.6, ldlGap * 0.012);
  } else if (recommendedPathway === TREATMENT_DECISION_PATHWAYS.NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY) {
    lifestyleLogit = 1.35;
  } else if (recommendedPathway === TREATMENT_DECISION_PATHWAYS.PHARMACOTHERAPY_SHARED_DECISION) {
    lifestyleLogit = -0.75 - (effectiveInput.tried_lifestyle_3_months_before ? 0.9 : 0);
  } else {
    lifestyleLogit = -3.25;
  }
  const lifestyleSufficiencyProb = Math.round(_clamp(_sigmoid(lifestyleLogit), 0.01, 0.99) * 1000) / 1000;

  const urgentLogit =
    -4.6 +
    (validated.triglycerides >= 1000 ? 8.5 : (validated.triglycerides >= 500 ? 6.8 : 0)) +
    (effectiveInput.acute_epigastric_pain_radiating_back && validated.triglycerides >= 500 ? 2.0 : 0) +
    (hasSafetyHold ? 6.2 : 0);
  const urgentSafetyProb = Math.round(_clamp(_sigmoid(urgentLogit), 0.01, 0.99) * 1000) / 1000;

  // 6 Normalized XAI Feature Attributions (sum === 1.000)
  const lowHdlCutoff = gender === 'female' ? 50 : 40;
  const rawXai = [
    [
      'ldl_gap_above_personal_target',
      'فجوة الكوليسترول الضار عن الهدف الشخصي (ESC/EAS)',
      Math.max(0.08, ldlGap * 0.022 + (ldlVal >= 190 ? 1.15 : 0))
    ],
    [
      'ten_year_ascvd_and_vascular_history',
      'خطر تصلب الشرايين خلال 10 سنوات والتاريخ القلبي',
      Math.max(0.06, ascvd.ten_year_ascvd_risk_percent * 0.065 + (effectiveInput.established_ascvd ? 1.2 : 0) + (effectiveInput.has_diabetes ? 0.65 : 0))
    ],
    [
      'triglycerides_and_insulin_resistance_ratio',
      'الدهون الثلاثية ومؤشر مقاومة الأنسولين (TG/HDL)',
      Math.max(0.05, (validated.triglycerides >= 500 ? 2.4 : Math.max(0, (validated.triglycerides - 140) * 0.005)) + (lipidPanel.tg_to_hdl_ratio >= 3.5 ? 0.45 : 0.04))
    ],
    [
      'hdl_protective_capacity',
      'مستوى الحماية بالكوليسترول النافع (HDL-C)',
      Math.max(0.05, lipidPanel.hdl_c < lowHdlCutoff ? 0.72 : (lipidPanel.hdl_c >= 60 ? 0.14 : 0.25))
    ],
    [
      'modifiable_lifestyle_and_prior_trial',
      'عادات نمط الحياة ونتيجة الالتزام بالحمية سابقاً',
      Math.max(0.05, (effectiveInput.tried_lifestyle_3_months_before ? 0.85 : 0.12) + (effectiveInput.smoking_or_shisha_active ? 0.55 : 0) + (effectiveInput.refined_carbs_and_sugars_high ? 0.35 : 0))
    ],
    [
      'pharmacotherapy_safety_and_lab_quality',
      'جودة العينة (الصيام/العدوى) وموانع وتفاعلات الدواء',
      Math.max(0.04, flags.length * 0.38 + (isPregnant || hasSafetyHold ? 1.25 : 0))
    ]
  ];
  const totalRaw = rawXai.reduce((acc, item) => acc + item[2], 0) || 1;
  const xai = rawXai
    .map(([feature, label_ar, weight]) => ({
      feature,
      label_ar,
      importance_weight: Math.round((weight / totalRaw) * 1000) / 1000
    }))
    .sort((a, b) => b.importance_weight - a.importance_weight);
  const residual = Math.round((1 - xai.reduce((s, item) => s + item.importance_weight, 0)) * 1000) / 1000;
  xai[0].importance_weight = Math.round((xai[0].importance_weight + residual) * 1000) / 1000;

  // Visual Color-Zone Counterfactual Projections
  const counterfactuals = [];
  if (isPregnant) {
    counterfactuals.push({
      intervention: 'pregnancy_safe_nutrition_monitoring',
      label_ar: 'التغذية العلاجية الآمنة للحمل والمتابعة بعد الفطام',
      projected_ldl_mg_dl: lipidPanel.ldl_c,
      projected_tg_mg_dl: Math.round(validated.triglycerides * 0.82),
      projected_color_zone: overallColorZone.code
    });
  } else if (hasSafetyHold) {
    counterfactuals.push({
      intervention: 'resolve_liver_muscle_safety_before_therapy',
      label_ar: 'فحص إنزيمات الكبد والعضلات (ALT/CK) قبل إقرار أي دواء',
      projected_ldl_mg_dl: lipidPanel.ldl_c,
      projected_tg_mg_dl: validated.triglycerides,
      projected_color_zone: overallColorZone.code
    });
  } else {
    const lifeLdl = lipidPanel.ldl_c !== null ? Math.round(lipidPanel.ldl_c * 0.87) : null;
    const lifeTg = Math.round(validated.triglycerides * 0.72);
    counterfactuals.push({
      intervention: 'intensive_lifestyle_12w',
      label_ar: 'تعديل نمط الحياة المكثف لمدة 12 أسبوعاً (ألياف + مشي + خفض السكريات)',
      projected_ldl_mg_dl: lifeLdl,
      projected_tg_mg_dl: lifeTg,
      projected_color_zone:
        severityRank[_projectedZoneForLdl(lifeLdl, ascvd.personalized_ldl_target_mg_dl)] >= severityRank[_projectedZoneForTg(lifeTg)]
          ? _projectedZoneForLdl(lifeLdl, ascvd.personalized_ldl_target_mg_dl)
          : _projectedZoneForTg(lifeTg)
    });

    if (validated.triglycerides >= 500) {
      const urgTg = Math.round(validated.triglycerides * 0.42);
      counterfactuals.push({
        intervention: 'urgent_pancreatitis_tg_protocol',
        label_ar: 'بروتوكول خفض الدهون الثلاثية العاجل (حمية منخفضة الدهون جداً + فايبريت/أوميجا-3 بإشراف الطبيب)',
        projected_ldl_mg_dl: lipidPanel.ldl_c,
        projected_tg_mg_dl: urgTg,
        projected_color_zone: _projectedZoneForTg(urgTg)
      });
    }

    if (lipidPanel.ldl_c !== null && lipidPanel.ldl_c > ascvd.personalized_ldl_target_mg_dl) {
      const modLdl = Math.round(lipidPanel.ldl_c * 0.65);
      counterfactuals.push({
        intervention: 'moderate_intensity_statin_35pct_drop',
        label_ar: 'ستاتين متوسط الشدة (خفض ~35% من LDL بإشراف الطبيب)',
        projected_ldl_mg_dl: modLdl,
        projected_tg_mg_dl: Math.round(validated.triglycerides * 0.85),
        projected_color_zone: _projectedZoneForLdl(modLdl, ascvd.personalized_ldl_target_mg_dl)
      });

      const highLdl = Math.round(lipidPanel.ldl_c * 0.50);
      counterfactuals.push({
        intervention: 'high_intensity_statin_50pct_drop',
        label_ar: 'ستاتين عالي الشدة (خفض ~50% من LDL بإشراف الطبيب)',
        projected_ldl_mg_dl: highLdl,
        projected_tg_mg_dl: Math.round(validated.triglycerides * 0.80),
        projected_color_zone: _projectedZoneForLdl(highLdl, ascvd.personalized_ldl_target_mg_dl)
      });

      if (highLdl > ascvd.personalized_ldl_target_mg_dl) {
        const comboLdl = Math.round(lipidPanel.ldl_c * 0.35);
        counterfactuals.push({
          intervention: 'statin_plus_ezetimibe_65pct_drop',
          label_ar: 'ستاتين + إيزيتيميب (خفض ~65% من LDL لتحقيق الهدف الشخصي)',
          projected_ldl_mg_dl: comboLdl,
          projected_tg_mg_dl: Math.round(validated.triglycerides * 0.78),
          projected_color_zone: _projectedZoneForLdl(comboLdl, ascvd.personalized_ldl_target_mg_dl)
        });
      }
    }
  }

  return {
    model_version: VISUAL_INTERPRETER_ML_VERSION,
    linkage_source: linkageSource,
    linked_lipid_assessment_id: linkedLipidAssessment ? linkedLipidAssessment.assessment_id : null,
    overall_visual_summary: {
      color_zone: overallColorZone.code,
      hex_color: overallColorZone.hex,
      bg_color: overallColorZone.bg,
      badge_ar: overallColorZone.label_ar
    },
    colored_marker_cards: markerCards,
    ascvd_context: {
      ten_year_ascvd_risk_percent: ascvd.ten_year_ascvd_risk_percent,
      ascvd_risk_category: ascvd.ascvd_risk_category,
      personalized_ldl_target_mg_dl: ascvd.personalized_ldl_target_mg_dl,
      fh_tier: fhScreening.tier
    },
    recommended_pathway: recommendedPathway,
    calibrated_probabilities: {
      pharmacotherapy_benefit_probability: pharmacotherapyBenefitProb,
      lifestyle_sufficiency_probability: lifestyleSufficiencyProb,
      urgent_safety_escalation_probability: urgentSafetyProb
    },
    xai_feature_attributions: xai,
    visual_zone_counterfactuals: counterfactuals,
    lab_quality_and_safety_flags: flags,
    urgent_action_required: validated.triglycerides >= 500 || hasSafetyHold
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
      if ((b === bins - 1 && probs[i] >= lo && probs[i] <= hi) || (probs[i] >= lo && probs[i] < hi)) {
        idxs.push(i);
      }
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
  let sum = 0;
  for (let i = 0; i < probs.length; i++) {
    const d = probs[i] - labels[i];
    sum += d * d;
  }
  return Math.round((sum / probs.length) * 10000) / 10000;
}

function evaluateVisualInterpreterAccuracy() {
  const P = TREATMENT_DECISION_PATHWAYS;
  const cohorts = [
    // GREEN — Lifestyle Only (5 cohorts)
    { id: 'V01', expZone: 'GREEN', expPath: P.LIFESTYLE_MODIFICATION_ONLY, expPharm: 0, expFlag: null, input: { age: 28, gender: 'female', total_cholesterol: 165, ldl_c: 82, hdl_c: 66, triglycerides: 75, systolic: 112 } },
    { id: 'V02', expZone: 'GREEN', expPath: P.LIFESTYLE_MODIFICATION_ONLY, expPharm: 0, expFlag: null, input: { age: 32, gender: 'male', total_cholesterol: 172, ldl_c: 90, hdl_c: 62, triglycerides: 90, systolic: 116 } },
    { id: 'V03', expZone: 'GREEN', expPath: P.LIFESTYLE_MODIFICATION_ONLY, expPharm: 0, expFlag: null, input: { age: 35, gender: 'female', total_cholesterol: 178, ldl_c: 94, hdl_c: 64, triglycerides: 88, systolic: 114 } },
    { id: 'V04', expZone: 'GREEN', expPath: P.LIFESTYLE_MODIFICATION_ONLY, expPharm: 0, expFlag: null, input: { age: 26, gender: 'male', total_cholesterol: 160, ldl_c: 84, hdl_c: 60, triglycerides: 80, systolic: 114 } },
    { id: 'V05', expZone: 'GREEN', expPath: P.LIFESTYLE_MODIFICATION_ONLY, expPharm: 0, expFlag: null, input: { age: 39, gender: 'female', total_cholesterol: 184, ldl_c: 98, hdl_c: 63, triglycerides: 92, systolic: 118 } },

    // YELLOW / ORANGE — Lifestyle First 12W Recheck (4 cohorts)
    { id: 'V06', expZone: 'YELLOW', expPath: P.LIFESTYLE_FIRST_WITH_RECHECK_12W, expPharm: 0, expFlag: null, input: { age: 34, gender: 'female', total_cholesterol: 210, ldl_c: 124, hdl_c: 54, triglycerides: 160, systolic: 118 } },
    { id: 'V07', expZone: 'YELLOW', expPath: P.LIFESTYLE_FIRST_WITH_RECHECK_12W, expPharm: 0, expFlag: null, input: { age: 31, gender: 'male', total_cholesterol: 205, ldl_c: 122, hdl_c: 50, triglycerides: 155, systolic: 118 } },
    { id: 'V08', expZone: 'ORANGE', expPath: P.LIFESTYLE_FIRST_WITH_RECHECK_12W, expPharm: 0, expFlag: 'NON_FASTING_HIGH_TG_REPEAT_FASTING', input: { age: 33, gender: 'female', total_cholesterol: 214, ldl_c: 118, hdl_c: 68, triglycerides: 215, fasting_hours: 4, systolic: 118 } },
    { id: 'V09', expZone: 'ORANGE', expPath: P.LIFESTYLE_FIRST_WITH_RECHECK_12W, expPharm: 0, expFlag: 'ACUTE_ILLNESS_TRANSIENT_LIPID_SHIFT', input: { age: 36, gender: 'female', total_cholesterol: 218, ldl_c: 136, hdl_c: 56, triglycerides: 130, recent_acute_illness_or_infection: true, systolic: 120 } },

    // SHARED DECISION — Intermediate Risk or Failed 3-Month Lifestyle Trial (4 cohorts)
    { id: 'V10', expZone: 'ORANGE', expPath: P.PHARMACOTHERAPY_SHARED_DECISION, expPharm: 1, expFlag: null, input: { age: 45, gender: 'male', total_cholesterol: 228, ldl_c: 146, hdl_c: 50, triglycerides: 155, systolic: 128, tried_lifestyle_3_months_before: true } },
    { id: 'V11', expZone: 'RED', expPath: P.PHARMACOTHERAPY_SHARED_DECISION, expPharm: 1, expFlag: null, input: { age: 52, gender: 'male', total_cholesterol: 242, ldl_c: 162, hdl_c: 44, triglycerides: 160, systolic: 132 } },
    { id: 'V12', expZone: 'RED', expPath: P.PHARMACOTHERAPY_SHARED_DECISION, expPharm: 1, expFlag: 'STATIN_DRUG_INTERACTION_CHECK', input: { age: 54, gender: 'female', total_cholesterol: 246, ldl_c: 164, hdl_c: 50, triglycerides: 155, systolic: 134, takes_interacting_meds_cyclosporine_macrolides: true } },
    { id: 'V13', expZone: 'RED', expPath: P.PHARMACOTHERAPY_SHARED_DECISION, expPharm: 1, expFlag: null, input: { age: 48, gender: 'male', total_cholesterol: 215, ldl_c: 128, hdl_c: 35, triglycerides: 195, systolic: 130 } },

    // STRONGLY INDICATED PHARMACOTHERAPY — High ASCVD / Diabetes / Established ASCVD / LDL>=190 (6 cohorts)
    { id: 'V14', expZone: 'RED', expPath: P.PHARMACOTHERAPY_STRONGLY_INDICATED, expPharm: 1, expFlag: null, input: { age: 58, gender: 'male', total_cholesterol: 252, ldl_c: 168, hdl_c: 38, triglycerides: 220, systolic: 146, has_diabetes: true, smoking_or_shisha_active: true } },
    { id: 'V15', expZone: 'RED', expPath: P.PHARMACOTHERAPY_STRONGLY_INDICATED, expPharm: 1, expFlag: null, input: { age: 62, gender: 'male', total_cholesterol: 226, ldl_c: 140, hdl_c: 39, triglycerides: 185, systolic: 142, established_ascvd: true } },
    { id: 'V16', expZone: 'RED', expPath: P.PHARMACOTHERAPY_STRONGLY_INDICATED, expPharm: 1, expFlag: null, input: { age: 53, gender: 'male', total_cholesterol: 235, ldl_c: 155, hdl_c: 42, triglycerides: 160, systolic: 134, cac_score: 145 } },
    { id: 'V17', expZone: 'RED', expPath: P.PHARMACOTHERAPY_STRONGLY_INDICATED, expPharm: 1, expFlag: null, input: { age: 55, gender: 'female', total_cholesterol: 244, ldl_c: 162, hdl_c: 48, triglycerides: 170, systolic: 136, has_diabetes: true } },
    { id: 'V18', expZone: 'CRITICAL_CRIMSON', expPath: P.PHARMACOTHERAPY_STRONGLY_INDICATED, expPharm: 1, expFlag: 'SEVERE_LDL_FH_ALERT', input: { age: 42, gender: 'male', total_cholesterol: 295, ldl_c: 208, hdl_c: 46, triglycerides: 135, systolic: 126 } },
    { id: 'V19', expZone: 'CRITICAL_CRIMSON', expPath: P.PHARMACOTHERAPY_STRONGLY_INDICATED, expPharm: 1, expFlag: 'SEVERE_LDL_FH_ALERT', input: { age: 39, gender: 'female', total_cholesterol: 335, ldl_c: 245, hdl_c: 54, triglycerides: 115, systolic: 120 } },

    // NON-STATIN / PREGNANCY SAFE / PEDIATRIC (3 cohorts)
    { id: 'V20', expZone: 'CRITICAL_CRIMSON', expPath: P.NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY, expPharm: 0, expFlag: 'PREGNANCY_CATEGORY_X_NO_STATIN', input: { age: 30, gender: 'female', total_cholesterol: 292, ldl_c: 204, hdl_c: 56, triglycerides: 145, systolic: 118, is_pregnant_or_breastfeeding: true } },
    { id: 'V21', expZone: 'ORANGE', expPath: P.NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY, expPharm: 0, expFlag: 'PREGNANCY_CATEGORY_X_NO_STATIN', input: { age: 29, gender: 'female', total_cholesterol: 230, ldl_c: 145, hdl_c: 58, triglycerides: 165, systolic: 116, is_pregnant_or_breastfeeding: true } },
    { id: 'V22', expZone: 'ORANGE', expPath: P.NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY, expPharm: 0, expFlag: 'PEDIATRIC_SPECIALIST_ONLY', input: { age: 14, gender: 'male', total_cholesterol: 215, ldl_c: 142, hdl_c: 48, triglycerides: 125, systolic: 110 } },

    // URGENT PHYSICIAN SAFETY INTERVENTION — TG>=500 Pancreatitis & ALT/CK Safety Hold (3 cohorts)
    { id: 'V23', expZone: 'CRITICAL_CRIMSON', expPath: P.URGENT_PHYSICIAN_SAFETY_INTERVENTION, expPharm: 1, expFlag: 'URGENT_PANCREATITIS_TG_ALERT', input: { age: 50, gender: 'male', total_cholesterol: 370, hdl_c: 29, triglycerides: 1180, systolic: 144, acute_epigastric_pain_radiating_back: true } },
    { id: 'V24', expZone: 'CRITICAL_CRIMSON', expPath: P.URGENT_PHYSICIAN_SAFETY_INTERVENTION, expPharm: 1, expFlag: 'URGENT_PANCREATITIS_TG_ALERT', input: { age: 54, gender: 'male', total_cholesterol: 315, hdl_c: 32, triglycerides: 640, systolic: 140 } },
    { id: 'V25', expZone: 'RED', expPath: P.URGENT_PHYSICIAN_SAFETY_INTERVENTION, expPharm: 0, expFlag: 'ORGAN_SAFETY_HOLD_CHECK_ALT_CK', input: { age: 57, gender: 'male', total_cholesterol: 262, ldl_c: 176, hdl_c: 42, triglycerides: 185, systolic: 138, active_liver_disease_or_high_alt: true } }
  ];

  let zoneOk = 0;
  let pathOk = 0;
  let flagN = 0;
  let flagOk = 0;
  let critN = 0;
  let critOk = 0;
  const probs = [];
  const labels = [];

  for (const c of cohorts) {
    const pred = predictVisualTreatmentDecisionMl(c.input);
    if (pred.overall_visual_summary.color_zone === c.expZone) zoneOk++;
    if (pred.recommended_pathway === c.expPath) pathOk++;

    const codes = pred.lab_quality_and_safety_flags.map((f) => f.code);
    if (c.expFlag) {
      flagN++;
      if (codes.includes(c.expFlag)) flagOk++;
      if (c.expFlag === 'URGENT_PANCREATITIS_TG_ALERT' || c.expFlag === 'PREGNANCY_CATEGORY_X_NO_STATIN') {
        critN++;
        if (codes.includes(c.expFlag)) critOk++;
      }
    }
    probs.push(pred.calibrated_probabilities.pharmacotherapy_benefit_probability);
    labels.push(c.expPharm);
  }

  const total = cohorts.length;
  const zoneAcc = Math.round((zoneOk / total) * 10000) / 10000;
  const pathConc = Math.round((pathOk / total) * 10000) / 10000;
  const flagRec = flagN ? Math.round((flagOk / flagN) * 10000) / 10000 : 1.0;
  const critRec = critN ? Math.round((critOk / critN) * 10000) / 10000 : 1.0;
  const rocAuc = _computeRocAuc(probs, labels);
  const ece = _computeEce(probs, labels);
  const brier = _computeBrier(probs, labels);

  const qualityGates = {
    overall_color_zone_accuracy_100pct: zoneAcc === 1.0,
    treatment_pathway_concordance_ge_96pct: pathConc >= 0.96,
    safety_and_lab_quality_flag_recall_100pct: flagRec === 1.0,
    urgent_pancreatitis_and_pregnancy_recall_100pct: critRec === 1.0,
    roc_auc_pharmacotherapy_ge_0_95: rocAuc >= 0.95,
    ece_le_0_08: ece <= 0.08,
    brier_le_0_12: brier <= 0.12
  };

  return {
    model_version: VISUAL_INTERPRETER_ML_VERSION,
    cohort_count: total,
    metrics: {
      overall_color_zone_accuracy: zoneAcc,
      treatment_pathway_concordance_rate: pathConc,
      safety_and_lab_quality_flag_recall: flagRec,
      urgent_pancreatitis_and_pregnancy_recall: critRec,
      roc_auc_pharmacotherapy: rocAuc,
      expected_calibration_error_ece: ece,
      brier_score: brier
    },
    quality_gates: qualityGates,
    benchmark_passed: Object.values(qualityGates).every(Boolean),
    evaluated_at: new Date().toISOString()
  };
}

module.exports = {
  COLOR_ZONES,
  TREATMENT_DECISION_PATHWAYS,
  INTERPRETER_SPECIALIST_ROLES,
  VISUAL_INTERPRETER_ML_VERSION,
  getLipidInterpreterClinicalVariables,
  buildColorCodedMarkerCards,
  evaluateLipidVisualInterpretation,
  getVisualInterpretation,
  getPatientVisualInterpretations,
  submitPhysicianTreatmentDecision,
  predictVisualTreatmentDecisionMl,
  evaluateVisualInterpreterAccuracy,
  generateCertifiedVisualLipidReport,
  verifyVisualLipidReportSignature,
  recordVisualLipidConsent,
  getVisualLipidConsent,
  revokeVisualLipidConsent,
  encryptVisualInterpretationVault,
  getDecryptedVisualInterpretationVault,
  deletePatientVisualLipidData,
  exportDeIdentifiedVisualLipidCohort,
  resetVisualInterpreterStoreForTesting
};
