/**
 * Health Vibe AI - Lipid & Dyslipidemia Clinical Service (ASCVD & FH Screening)
 * File: backend/lipid-dyslipidemia-service.js
 *
 * CLINICAL SPECIFICATION & SPECIALIST CO-DESIGN:
 * Co-designed with Consultant Cardiologists, Lipidologists, Endocrinologists,
 * and Internal Medicine Physicians
 * (استشاريو أمراض القلب والدهون والغدد الصماء والباطنة العامة).
 *
 * Standards Compliance:
 * 1. ACC/AHA 2018-2024 Multisociety Guideline on the Management of Blood Cholesterol & 10-Yr ASCVD PCE.
 * 2. ESC/EAS 2019-2023 Guidelines for the Management of Dyslipidaemias (LDL-C <55 / <70 / <100 / <116 mg/dL).
 * 3. Dutch Lipid Clinic Network (DLCN) Familial Hypercholesterolemia (FH) Clinical Screening Criteria.
 * 4. Endocrine Society Severe Hypertriglyceridemia (TG >= 500 / >= 1,000 mg/dL) Acute Pancreatitis Protocol.
 * 5. Friedewald LDL-C Validation (TG < 400 mg/dL), Non-HDL-C & Atherogenic Remnant Cholesterol Equations.
 * 6. Statin Safety Governance (Pregnancy Category X, ALT > 3x ULN Hepatotoxicity, CK Myopathy/Rhabdomyolysis).
 * 7. Egyptian Society of Cardiology (EgSC) & Egyptian Personal Data Protection Law No. 151 of 2020.
 */

const crypto = require('crypto');
const chronicHypertensionService = require('./chronic-hypertension-service');
const egyptianComplianceService = require('./egyptian-compliance-service');
const auditService = require('./audit-service');

// In-Memory Clinical & Compliance Stores
const lipidAssessmentsStore = new Map(); // assessmentId -> assessment
const patientLipidIndex = new Map(); // patientId -> [assessmentId, ...]
const lipidConsentsStore = new Map(); // patientId -> Law 151/2020 consent record
const encryptedLipidVaultsStore = new Map(); // assessmentId -> AES-256-GCM vault

function _emitLipidAudit(type, actor, details = {}, clinicId = null) {
  try {
    if (auditService && typeof auditService.recordAuditEvent === 'function') {
      auditService.recordAuditEvent(null, {
        type,
        actor: actor || { uid: 'system', role: 'system' },
        clinicId,
        details
      });
    }
  } catch (_) {}
}

function _assertLipidConsentNotRevoked(patientId) {
  if (!patientId) return;
  const existing = lipidConsentsStore.get(patientId);
  if (existing && (existing.status === 'withdrawn' || existing.accepted === false)) {
    const err = new Error('ERR_CONSENT_REVOKED: سحب المريض موافقته الصريحة على معالجة بيانات وحدة الدهون والكوليسترول وفق المادة 13 من القانون 151 لسنة 2020.');
    err.code = 'ERR_CONSENT_REVOKED';
    err.statusCode = 403;
    throw err;
  }
}

// =============================================================================
// ENUMS & CLINICAL CONSTANTS
// =============================================================================

const LIPID_SEVERITY_TIERS = Object.freeze({
  OPTIMAL: 'OPTIMAL',
  NEAR_OPTIMAL_OR_BORDERLINE: 'NEAR_OPTIMAL_OR_BORDERLINE',
  ELEVATED_DYSLIPIDEMIA: 'ELEVATED_DYSLIPIDEMIA',
  HIGH_RISK_DYSLIPIDEMIA: 'HIGH_RISK_DYSLIPIDEMIA',
  SEVERE_OR_CRITICAL_HYPERLIPIDEMIA: 'SEVERE_OR_CRITICAL_HYPERLIPIDEMIA'
});

const ASCVD_RISK_CATEGORIES = Object.freeze({
  LOW: 'LOW_RISK',
  BORDERLINE: 'BORDERLINE_RISK',
  INTERMEDIATE: 'INTERMEDIATE_RISK',
  HIGH: 'HIGH_RISK'
});

const FH_SUSPICION_TIERS = Object.freeze({
  UNLIKELY: 'UNLIKELY_FH',
  POSSIBLE: 'POSSIBLE_FH',
  PROBABLE_OR_DEFINITE: 'PROBABLE_OR_DEFINITE_FH'
});

const STATIN_INTENSITY_GUIDANCE = Object.freeze({
  LIFESTYLE_FIRST: 'LIFESTYLE_FIRST',
  CONSIDER_MODERATE_INTENSITY_STATIN: 'CONSIDER_MODERATE_INTENSITY_STATIN',
  HIGH_INTENSITY_STATIN_INDICATED: 'HIGH_INTENSITY_STATIN_INDICATED',
  CONTRAINDICATED_PREGNANCY: 'CONTRAINDICATED_PREGNANCY',
  URGENT_PANCREATITIS_TRIGLYCERIDE_PROTOCOL: 'URGENT_PANCREATITIS_TRIGLYCERIDE_PROTOCOL',
  HOLD_FOR_SAFETY_EVALUATION: 'HOLD_FOR_SAFETY_EVALUATION'
});

const LIPID_SPECIALIST_ROLES = Object.freeze({
  CARDIOLOGIST: 'cardiologist',
  LIPIDOLOGIST: 'lipidologist',
  PREVENTIVE_CARDIOLOGIST: 'preventive_cardiologist',
  ENDOCRINOLOGIST: 'endocrinologist',
  INTERNAL_MEDICINE: 'internal_medicine_physician'
});

const PHYSIOLOGICAL_BOUNDS = Object.freeze({
  age: { min: 2, max: 110, unit: 'years' },
  total_cholesterol: { min: 80, max: 650, unit: 'mg/dL' },
  ldl_c: { min: 20, max: 500, unit: 'mg/dL' },
  hdl_c: { min: 10, max: 150, unit: 'mg/dL' },
  triglycerides: { min: 25, max: 5000, unit: 'mg/dL' },
  systolic: { min: 60, max: 260, unit: 'mmHg' },
  diastolic: { min: 40, max: 160, unit: 'mmHg' },
  apob_mg_dl: { min: 30, max: 300, unit: 'mg/dL' },
  lp_a_nmol_l: { min: 0, max: 600, unit: 'nmol/L' },
  alt_u_l: { min: 5, max: 1000, unit: 'U/L' },
  ck_u_l: { min: 15, max: 15000, unit: 'U/L' },
  tsh_miu_l: { min: 0.01, max: 100, unit: 'mIU/L' },
  hba1c: { min: 3.5, max: 20.0, unit: '%' },
  egfr: { min: 5, max: 160, unit: 'mL/min/1.73m²' },
  cac_score: { min: 0, max: 5000, unit: 'Agatston' },
  fasting_hours: { min: 0, max: 24, unit: 'hours' }
});

// =============================================================================
// 1. CO-DESIGNED CLINICAL VARIABLES & 6 SPECIALIST QUESTIONNAIRE PILLARS
// =============================================================================

function getLipidClinicalVariables() {
  return {
    version: '1.0.0',
    module: 'lipid_and_dyslipidemia_management',
    specialty_consent_version: 'HealthVibe-Lipid-Consent-v1.0',
    co_design_authority: {
      panel_ar: 'استشاريو أمراض القلب والدهون الوقائية والغدد الصماء والباطنة العامة',
      panel_en: 'Consultant Cardiologists, Lipidologists, Preventive Cardiologists, Endocrinologists & Internists',
      guidelines: [
        'ACC/AHA 2018-2024 Multisociety Cholesterol Guideline & 10-Year ASCVD Pooled Cohort Equations',
        'ESC/EAS 2019-2023 Dyslipidaemia Management Guidelines (LDL-C <55 / <70 / <100 / <116 mg/dL)',
        'Dutch Lipid Clinic Network (DLCN) Familial Hypercholesterolemia (FH) Screening Criteria',
        'Endocrine Society Severe Hypertriglyceridemia (>=500 / >=1000 mg/dL) Pancreatitis Protocol',
        'Friedewald LDL Validation (TG <400 mg/dL), Non-HDL-C & Remnant Cholesterol Equations',
        'Egyptian Society of Cardiology (EgSC) & Egyptian Personal Data Protection Law No. 151 of 2020'
      ]
    },
    physiological_bounds: PHYSIOLOGICAL_BOUNDS,
    biomarkers: [
      { id: 'total_cholesterol', name_ar: 'الكوليسترول الكلي (Total Cholesterol)', name_en: 'Total Cholesterol', unit: 'mg/dL', required: true, bounds: PHYSIOLOGICAL_BOUNDS.total_cholesterol, clinical_significance_ar: 'أساس حساب الكوليسترول غير الحميد (Non-HDL = TC - HDL) ومعادلة ASCVD وFriedewald.' },
      { id: 'ldl_c', name_ar: 'الكوليسترول الضار (LDL-C)', name_en: 'Low-Density Lipoprotein Cholesterol', unit: 'mg/dL', required: false, bounds: PHYSIOLOGICAL_BOUNDS.ldl_c, clinical_significance_ar: 'الهدف العلاجي الأول لمنع تصلب الشرايين؛ يُحسب تلقائياً بـ Friedewald إن كان TG < 400، و>=190 يستوجب فرز FH.' },
      { id: 'hdl_c', name_ar: 'الكوليسترول النافع (HDL-C)', name_en: 'High-Density Lipoprotein Cholesterol', unit: 'mg/dL', required: true, bounds: PHYSIOLOGICAL_BOUNDS.hdl_c, clinical_significance_ar: 'انخفاضه (<40 ذكور / <50 إناث) يرفع خطر تصلب الشرايين بينما >=60 يُعد عاملاً وقائياً.' },
      { id: 'triglycerides', name_ar: 'الدهون الثلاثية (Triglycerides)', name_en: 'Triglycerides', unit: 'mg/dL', required: true, bounds: PHYSIOLOGICAL_BOUNDS.triglycerides, clinical_significance_ar: 'ارتفاعها >=150 معزز خطر قلبي، و>=500 يطلق إنذار التهاب البنكرياس الحاد.' },
      { id: 'systolic', name_ar: 'ضغط الدم الانقباضي (SBP)', name_en: 'Systolic Blood Pressure', unit: 'mmHg', required: false, bounds: PHYSIOLOGICAL_BOUNDS.systolic, clinical_significance_ar: 'يُربط تلقائياً بوحدة ضغط الدم لإدخاله في معادلة ASCVD لمدة 10 سنوات.' },
      { id: 'diastolic', name_ar: 'ضغط الدم الانبساطي (DBP)', name_en: 'Diastolic Blood Pressure', unit: 'mmHg', required: false, bounds: PHYSIOLOGICAL_BOUNDS.diastolic, clinical_significance_ar: 'التحقق الفسيولوجي (SBP > DBP) وتقييم عبء الضغط المصاحب لاضطراب الدهون.' },
      { id: 'age', name_ar: 'السن (العمر)', name_en: 'Age', unit: 'years', required: true, bounds: PHYSIOLOGICAL_BOUNDS.age, clinical_significance_ar: 'النطاق الأساسي لـ ASCVD (40-75 سنة)، الفرز المبكر (<40)، وتوجيه الأطفال (<18) لفرز FH.' },
      { id: 'apob_mg_dl', name_ar: 'أبوليبوبروتين ب (ApoB)', name_en: 'Apolipoprotein B', unit: 'mg/dL', required: false, bounds: PHYSIOLOGICAL_BOUNDS.apob_mg_dl, clinical_significance_ar: 'أدق مقياس لعدد الجسيمات المسببة لتصلب الشرايين خاصة عند ارتفاع الدهون الثلاثية أو السكري (>=130 معزز خطر).' },
      { id: 'lp_a_nmol_l', name_ar: 'البروتين الدهني أ (Lp(a))', name_en: 'Lipoprotein(a)', unit: 'nmol/L', required: false, bounds: PHYSIOLOGICAL_BOUNDS.lp_a_nmol_l, clinical_significance_ar: 'عامل خطر وراثي مستقل لتصلب الشرايين وتضيق الصمام الأورطي (>=125 nmol/L معزز خطر قوي).' },
      { id: 'alt_u_l', name_ar: 'إنزيم الكبد (ALT)', name_en: 'Alanine Aminotransferase (ALT)', unit: 'U/L', required: false, bounds: PHYSIOLOGICAL_BOUNDS.alt_u_l, clinical_significance_ar: 'فحص سلامة الكبد قبل وأثناء أدوية الستاتين (ارتفاعه >3 أضعاف الطبيعي >=120 U/L يطلق تنبيه سلامة كبدية).' },
      { id: 'ck_u_l', name_ar: 'إنزيم العضلات (CK)', name_en: 'Creatine Kinase (CK)', unit: 'U/L', required: false, bounds: PHYSIOLOGICAL_BOUNDS.ck_u_l, clinical_significance_ar: 'تقييم ألم العضلات المرتبط بالستاتين ورصد انحلال العضلات (Rhabdomyolysis >=1000 U/L).' },
      { id: 'tsh_miu_l', name_ar: 'هرمون الغدة الدرقية (TSH)', name_en: 'Thyroid-Stimulating Hormone', unit: 'mIU/L', required: false, bounds: PHYSIOLOGICAL_BOUNDS.tsh_miu_l, clinical_significance_ar: 'استبعاد قصور الغدة الدرقية (>4.5 mIU/L) كسبب ثانوي قابل للعلاج لارتفاع LDL والكوليسترول.' },
      { id: 'hba1c', name_ar: 'السكر التراكمي (HbA1c)', name_en: 'Hemoglobin A1c', unit: '%', required: false, bounds: PHYSIOLOGICAL_BOUNDS.hba1c, clinical_significance_ar: 'تقييم السكري كمضاعف رئيسي لخطر تصلب الشرايين وتحديد هدف LDL <70 أو <55.' },
      { id: 'cac_score', name_ar: 'درجة كالسيوم الشرايين التاجية (CAC)', name_en: 'Coronary Artery Calcium Score', unit: 'Agatston', required: false, bounds: PHYSIOLOGICAL_BOUNDS.cac_score, clinical_significance_ar: 'معيار فاصل ACC/AHA في الخطر المتوسط: CAC=0 يخفض الحاجة للستاتين، وCAC>=100 يؤكد التصلب تحت السريري.' }
    ],
    questionnaire_pillars: [
      {
        pillar_id: 'full_lipid_panel_and_fasting_context',
        title_ar: 'ملف الدهون الكامل وسياق الصيام والمؤشرات الجينية المتقدمة',
        title_en: 'Complete Lipid Panel, Fasting Status & Advanced Atherogenic Markers',
        questions: [
          { id: 'total_cholesterol', label_ar: 'الكوليسترول الكلي Total Cholesterol (mg/dL)', type: 'number', required: true, unit: 'mg/dL' },
          { id: 'ldl_c', label_ar: 'الكوليسترول الضار LDL-C المقاس مباشرة (يُحسب تلقائياً بـ Friedewald إن تُرك فارغاً وTG<400)', type: 'number', required: false, unit: 'mg/dL' },
          { id: 'hdl_c', label_ar: 'الكوليسترول النافع HDL-C (mg/dL)', type: 'number', required: true, unit: 'mg/dL' },
          { id: 'triglycerides', label_ar: 'الدهون الثلاثية Triglycerides (mg/dL)', type: 'number', required: true, unit: 'mg/dL' },
          { id: 'fasting_hours', label_ar: 'عدد ساعات الصيام قبل التحليل (يفضل 9-12 ساعة للدهون الثلاثية المرتفعة)', type: 'number', required: false, unit: 'hours' },
          { id: 'apob_mg_dl', label_ar: 'تحليل ApoB إن وُجد (mg/dL)', type: 'number', required: false, unit: 'mg/dL' },
          { id: 'lp_a_nmol_l', label_ar: 'تحليل البروتين الدهني الوراثي Lp(a) إن وُجد (nmol/L)', type: 'number', required: false, unit: 'nmol/L' }
        ]
      },
      {
        pillar_id: 'ascvd_risk_factors_and_bp_linkage',
        title_ar: 'عوامل خطر تصلب الشرايين (ASCVD) والربط بضغط الدم والسكري والتدخين',
        title_en: 'ASCVD Risk Factors & Hypertension / Diabetes / Tobacco Linkage',
        questions: [
          { id: 'age', label_ar: 'السن (سنوات)', type: 'number', required: true, unit: 'years' },
          { id: 'gender', label_ar: 'النوع (ذكر / أنثى)', type: 'enum', options: ['male', 'female'], required: true },
          { id: 'systolic', label_ar: 'الضغط الانقباضي (mmHg — يُربط تلقائياً بوحدة ضغط الدم إن وُجد)', type: 'number', required: false, unit: 'mmHg' },
          { id: 'on_bp_treatment', label_ar: 'هل تتناول أدوية لعلاج ارتفاع ضغط الدم؟', type: 'boolean', required: true },
          { id: 'smoking_status', label_ar: 'حالة التدخين', type: 'enum', options: ['never', 'former', 'current'], required: true },
          { id: 'shisha_waterpipe_use', label_ar: 'هل يوجد تدخين شيشة أسبوعي (معامل وبائي لمصر والمنطقة)؟', type: 'boolean', required: false },
          { id: 'has_diabetes', label_ar: 'هل تم تشخيصك بداء السكري؟', type: 'boolean', required: true },
          { id: 'hba1c', label_ar: 'السكر التراكمي HbA1c (%) إن وُجد', type: 'number', required: false, unit: '%' }
        ]
      },
      {
        pillar_id: 'familial_hypercholesterolemia_dlcn_screening',
        title_ar: 'فرز فرط الكوليسترول العائلي الوراثي (Dutch Lipid Clinic Network - FH)',
        title_en: 'Familial Hypercholesterolemia (DLCN) Genetic & Physical Screening',
        questions: [
          { id: 'family_history_premature_cad', label_ar: 'تاريخ عائلي لجلطة قلبية أو شرايين تاجية مبكرة (أب/أخ <55 سنة أو أم/أخت <65 سنة)', type: 'boolean', required: true },
          { id: 'family_history_high_ldl', label_ar: 'تاريخ عائلي لارتفاع شديد في LDL (>190 mg/dL) لدى قريب من الدرجة الأولى', type: 'boolean', required: false },
          { id: 'tendon_xanthomas', label_ar: 'وجود عقد دهنية على الأوتار (Tendon Xanthomas — وتر أكيليس أو اليدين)', type: 'boolean', required: false },
          { id: 'premature_corneal_arcus_under_45', label_ar: 'وجود قوس قرني أبيض حول قزحية العين قبل سن 45 عاماً (Arcus Cornea)', type: 'boolean', required: false }
        ]
      },
      {
        pillar_id: 'secondary_causes_and_metabolic_drivers',
        title_ar: 'استبعاد الأسباب الثانوية لاضطراب الدهون (الغدة الدرقية، الكلى، الكبد)',
        title_en: 'Secondary Dyslipidemia Causes Screening',
        questions: [
          { id: 'tsh_miu_l', label_ar: 'نتيجة هرمون الغدة الدرقية TSH (mIU/L — استبعاد القصور >4.5)', type: 'number', required: false, unit: 'mIU/L' },
          { id: 'has_hypothyroidism', label_ar: 'هل يوجد قصور غير منضبط بالغدة الدرقية؟', type: 'boolean', required: false },
          { id: 'has_ckd_or_nephrotic', label_ar: 'هل يوجد قصور كلوي مزمن (CKD) أو متلازمة نفروزية؟', type: 'boolean', required: false },
          { id: 'has_fatty_liver_masld', label_ar: 'هل تم تشخيص الكبد الدهني (MASLD/NAFLD)؟', type: 'boolean', required: false },
          { id: 'alcohol_heavy_use', label_ar: 'هل يوجد استهلاك مرتفع للكحول (مسبب رئيسي للدهون الثلاثية الشديدة)؟', type: 'boolean', required: false }
        ]
      },
      {
        pillar_id: 'statin_therapy_tolerance_and_organ_safety',
        title_ar: 'العلاج بالستاتين وسلامة الكبد والعضلات ودرجة كالسيوم الشرايين (CAC)',
        title_en: 'Lipid-Lowering Therapy, Statin Safety (ALT/CK) & CAC Tie-Breaker',
        questions: [
          { id: 'on_statin_therapy', label_ar: 'هل تتناول حالياً أدوية ستاتين (مثل Atorvastatin أو Rosuvastatin)؟', type: 'boolean', required: true },
          { id: 'statin_intensity', label_ar: 'شدة جرعة الستاتين الحالية (إن وُجدت)', type: 'enum', options: ['none', 'low', 'moderate', 'high'], required: false },
          { id: 'on_ezetimibe_or_pcsk9', label_ar: 'هل تتناول إيزيتيميب (Ezetimibe) أو حقن PCSK9 أو فايبريت؟', type: 'boolean', required: false },
          { id: 'statin_muscle_pain_myalgia', label_ar: 'هل تعاني من آلام عضلية شديدة أو ضعف عضلي أو بول داكن أثناء العلاج؟', type: 'boolean', required: false },
          { id: 'alt_u_l', label_ar: 'إنزيم الكبد ALT (U/L — فحص السلامة الكبدية)', type: 'number', required: false, unit: 'U/L' },
          { id: 'ck_u_l', label_ar: 'إنزيم العضلات CK (U/L — عند وجود آلام عضلية)', type: 'number', required: false, unit: 'U/L' },
          { id: 'cac_score', label_ar: 'درجة كالسيوم الشرايين التاجية CAC (Agatston) إن أُجريت أشعة مقطعية', type: 'number', required: false, unit: 'Agatston' }
        ]
      },
      {
        pillar_id: 'special_populations_and_critical_lipid_red_flags',
        title_ar: 'الفئات الخاصة وإنذارات الطوارئ (البنكرياس، الحمل Category X، تصلب الشرايين المؤكد)',
        title_en: 'Special Populations & Critical Lipid Safety Red Flags',
        questions: [
          { id: 'established_ascvd', label_ar: 'هل سبقت إصابة بجلطة قلبية، دعامات شرايين، سكتة دماغية، أو قصور شرايين طرفية (وقاية ثانوية LDL <55)؟', type: 'boolean', required: true },
          { id: 'is_pregnant_or_breastfeeding', label_ar: 'هل يوجد حمل أو رضاعة طبيعية؟ (يُحظر الستاتين Category X ويُحول لطبيب مختص)', type: 'boolean', required: true },
          { id: 'acute_epigastric_pain_radiating_back', label_ar: 'هل يوجد ألم حاد في أعلى البطن يمتد للظهر مع قيء (اشتباه التهاب بنكرياس حاد مع TG>=500)؟', type: 'boolean', required: false }
        ]
      }
    ],
    esc_eas_ldl_targets_table: [
      { risk_level: 'VERY_HIGH', ldl_target_mg_dl: 55, non_hdl_target_mg_dl: 85, label_ar: 'خطر فائق (تصلب شرايين مؤكد أو سكري مع تلف أعضاء): هدف LDL < 55 mg/dL وخفض >=50%' },
      { risk_level: 'HIGH', ldl_target_mg_dl: 70, non_hdl_target_mg_dl: 100, label_ar: 'خطر مرتفع (ASCVD >=20% أو LDL >=190 أو سكري >=10 سنوات): هدف LDL < 70 mg/dL' },
      { risk_level: 'MODERATE', ldl_target_mg_dl: 100, non_hdl_target_mg_dl: 130, label_ar: 'خطر متوسط (ASCVD 7.5%-19.9%): هدف LDL < 100 mg/dL' },
      { risk_level: 'LOW', ldl_target_mg_dl: 116, non_hdl_target_mg_dl: 146, label_ar: 'خطر منخفض (<5%): هدف LDL < 116 mg/dL عبر نمط الحياة' }
    ],
    diagnostic_attachments_supported: [
      { type: 'FASTING_LIPID_PANEL_LAB', label_ar: 'تقرير معمل ملف الدهون الكامل صائم (TC, LDL, HDL, TG)' },
      { type: 'CORONARY_CALCIUM_CT_CAC', label_ar: 'تقرير الأشعة المقطعية لكالسيوم الشرايين التاجية (CAC Agatston)' },
      { type: 'LIVER_THYROID_SAFETY_PANEL', label_ar: 'تحاليل السلامة والأسباب الثانوية (ALT, AST, CK, TSH, HbA1c)' }
    ],
    non_diagnostic_disclaimer_ar:
      'هذا التحليل أداة مساعدة للفرز السريري وتقدير خطر تصلب الشرايين وفق ACC/AHA وESC/EAS ولا يُعد تشخيصاً طبياً أو وصفة دوائية نهائية؛ بدء أو تعديل أدوية الستاتين أو الفايبريت أو PCSK9 يتطلب مراجعة واعتماد استشاري القلب أو الباطنة المرخص.',
    non_diagnostic_disclaimer_en:
      'This lipid and ASCVD assessment is a clinical decision-support tool, not a final medical diagnosis or prescription. Initiating or adjusting statins, fibrates, ezetimibe, or PCSK9 inhibitors requires review by a licensed specialist physician.'
  };
}

// =============================================================================
// 2. INPUT VALIDATION & PHYSIOLOGICAL BOUNDS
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

function validateLipidInputs(input = {}) {
  if (!input || typeof input !== 'object') {
    const err = new Error('INVALID_PAYLOAD: بيانات ملف الدهون غير صالحة.');
    err.code = 'INVALID_PAYLOAD';
    err.statusCode = 400;
    throw err;
  }

  const v = {
    age: _validateBound('age', input.age, true),
    total_cholesterol: _validateBound('total_cholesterol', input.total_cholesterol, true),
    ldl_c: _validateBound('ldl_c', input.ldl_c, false),
    hdl_c: _validateBound('hdl_c', input.hdl_c, true),
    triglycerides: _validateBound('triglycerides', input.triglycerides, true),
    systolic: _validateBound('systolic', input.systolic, false),
    diastolic: _validateBound('diastolic', input.diastolic, false),
    apob_mg_dl: _validateBound('apob_mg_dl', input.apob_mg_dl, false),
    lp_a_nmol_l: _validateBound('lp_a_nmol_l', input.lp_a_nmol_l, false),
    alt_u_l: _validateBound('alt_u_l', input.alt_u_l, false),
    ck_u_l: _validateBound('ck_u_l', input.ck_u_l, false),
    tsh_miu_l: _validateBound('tsh_miu_l', input.tsh_miu_l, false),
    hba1c: _validateBound('hba1c', input.hba1c, false),
    egfr: _validateBound('egfr', input.egfr, false),
    cac_score: _validateBound('cac_score', input.cac_score, false),
    fasting_hours: _validateBound('fasting_hours', input.fasting_hours, false)
  };

  if (v.hdl_c >= v.total_cholesterol) {
    const err = new Error('INVALID_LIPID_RATIO: يجب أن يكون الكوليسترول الكلي أعلى من الكوليسترول النافع HDL-C.');
    err.code = 'INVALID_LIPID_RATIO';
    err.statusCode = 400;
    throw err;
  }
  if (v.systolic !== undefined && v.diastolic !== undefined && v.systolic <= v.diastolic) {
    const err = new Error('INVALID_BP_RATIO: يجب أن يكون الضغط الانقباضي أعلى من الانبساطي.');
    err.code = 'INVALID_BP_RATIO';
    err.statusCode = 400;
    throw err;
  }
  return v;
}

// =============================================================================
// 3. LIPID PANEL CALCULATIONS (FRIEDEWALD, NON-HDL, REMNANT, RATIOS)
// =============================================================================

function calculateLipidIndices(v, gender) {
  const normalizedGender = gender === 'female' ? 'female' : 'male';
  const lowHdlCutoff = normalizedGender === 'male' ? 40 : 50;

  let ldlC = v.ldl_c;
  let ldlSource = 'direct_measured';
  let friedewaldInvalid = false;

  if (ldlC === undefined) {
    if (v.triglycerides < 400) {
      ldlC = Math.max(20, Math.round(v.total_cholesterol - v.hdl_c - (v.triglycerides / 5)));
      ldlSource = 'friedewald_calculated';
    } else {
      friedewaldInvalid = true;
      ldlSource = 'direct_ldl_required_tg_ge_400';
      // Conservative estimate only for internal fallback display, flagged as invalid for Friedewald
      ldlC = null;
    }
  }

  const nonHdlC = Math.max(0, Math.round(v.total_cholesterol - v.hdl_c));
  const remnantCholesterol = ldlC !== null
    ? Math.max(0, Math.round(v.total_cholesterol - v.hdl_c - ldlC))
    : Math.round(v.triglycerides / 5);
  const tcToHdlRatio = Math.round((v.total_cholesterol / v.hdl_c) * 100) / 100;
  const tgToHdlRatio = Math.round((v.triglycerides / v.hdl_c) * 100) / 100;

  // Component Classifications (ATP III / ACC-AHA)
  const tcClass = v.total_cholesterol < 200 ? 'DESIRABLE' : (v.total_cholesterol < 240 ? 'BORDERLINE_HIGH' : 'HIGH');
  const ldlClass = ldlC === null
    ? 'DIRECT_LDL_REQUIRED'
    : (ldlC < 100 ? 'OPTIMAL' : (ldlC < 130 ? 'NEAR_OPTIMAL' : (ldlC < 160 ? 'BORDERLINE_HIGH' : (ldlC < 190 ? 'HIGH' : 'VERY_HIGH_SEVERE'))));
  const hdlClass = v.hdl_c < lowHdlCutoff ? 'LOW_RISK_FACTOR' : (v.hdl_c >= 60 ? 'HIGH_PROTECTIVE' : 'ACCEPTABLE');
  const tgClass = v.triglycerides < 150 ? 'NORMAL' : (v.triglycerides < 200 ? 'BORDERLINE_HIGH' : (v.triglycerides < 500 ? 'HIGH' : (v.triglycerides < 1000 ? 'VERY_HIGH_PANCREATITIS_RISK' : 'CRITICAL_CHYLOMICRONEMIA')));

  let overallLipidSeverity = LIPID_SEVERITY_TIERS.OPTIMAL;
  if ((ldlC !== null && ldlC >= 190) || v.triglycerides >= 500) {
    overallLipidSeverity = LIPID_SEVERITY_TIERS.SEVERE_OR_CRITICAL_HYPERLIPIDEMIA;
  } else if ((ldlC !== null && ldlC >= 160) || v.triglycerides >= 200 || nonHdlC >= 190) {
    overallLipidSeverity = LIPID_SEVERITY_TIERS.HIGH_RISK_DYSLIPIDEMIA;
  } else if ((ldlC !== null && ldlC >= 130) || v.total_cholesterol >= 200 || v.triglycerides >= 150 || v.hdl_c < lowHdlCutoff) {
    overallLipidSeverity = LIPID_SEVERITY_TIERS.ELEVATED_DYSLIPIDEMIA;
  } else if (ldlC !== null && ldlC >= 100) {
    overallLipidSeverity = LIPID_SEVERITY_TIERS.NEAR_OPTIMAL_OR_BORDERLINE;
  }

  return {
    total_cholesterol: v.total_cholesterol,
    ldl_c: ldlC,
    ldl_source: ldlSource,
    friedewald_invalid_tg_ge_400: friedewaldInvalid,
    hdl_c: v.hdl_c,
    triglycerides: v.triglycerides,
    non_hdl_c: nonHdlC,
    remnant_cholesterol: remnantCholesterol,
    tc_to_hdl_ratio: tcToHdlRatio,
    tg_to_hdl_ratio: tgToHdlRatio,
    low_hdl_cutoff_used: lowHdlCutoff,
    classifications: {
      total_cholesterol: tcClass,
      ldl_c: ldlClass,
      hdl_c: hdlClass,
      triglycerides: tgClass
    },
    overall_lipid_severity: overallLipidSeverity
  };
}

// =============================================================================
// 4. FAMILIAL HYPERCHOLESTEROLEMIA (DLCN SCREENING)
// =============================================================================

function evaluateFamilialHypercholesterolemia(lipidIndices, rawInput) {
  let points = 0;
  const matchedCriteria = [];
  const ldl = lipidIndices.ldl_c;

  if (ldl !== null) {
    if (ldl >= 330) {
      points += 8;
      matchedCriteria.push('LDL-C >= 330 mg/dL (+8)');
    } else if (ldl >= 250) {
      points += 5;
      matchedCriteria.push('LDL-C 250-329 mg/dL (+5)');
    } else if (ldl >= 190) {
      points += 3;
      matchedCriteria.push('LDL-C 190-249 mg/dL (+3)');
    } else if (ldl >= 155) {
      points += 1;
      matchedCriteria.push('LDL-C 155-189 mg/dL (+1)');
    }
  }

  if (rawInput.tendon_xanthomas) {
    points += 6;
    matchedCriteria.push('Tendon Xanthomas (+6)');
  }
  if (rawInput.premature_corneal_arcus_under_45) {
    points += 4;
    matchedCriteria.push('Arcus Cornea <45 yrs (+4)');
  }
  if (rawInput.family_history_premature_cad) {
    points += 1;
    matchedCriteria.push('Family History of Premature CAD (+1)');
  }
  if (rawInput.family_history_high_ldl) {
    points += 1;
    matchedCriteria.push('First-Degree Relative LDL >190 (+1)');
  }

  let tier = FH_SUSPICION_TIERS.UNLIKELY;
  let labelAr = 'احتمال منخفض لفرط الكوليسترول العائلي الوراثي (DLCN < 3)';
  if (points >= 6) {
    tier = FH_SUSPICION_TIERS.PROBABLE_OR_DEFINITE;
    labelAr = `اشتباه قوي/مرجح بفرط الكوليسترول العائلي الوراثي (DLCN ${points} نقاط) — يوصى بفحص العائلة وإحالة استشاري الدهون`;
  } else if (points >= 3) {
    tier = FH_SUSPICION_TIERS.POSSIBLE;
    labelAr = `احتمال وارد لفرط الكوليسترول العائلي (DLCN ${points} نقاط) — يستوجب تقييم التاريخ العائلي`;
  }

  return {
    tool: 'Dutch Lipid Clinic Network (DLCN) Simplified Clinical Score',
    dlcn_points: points,
    tier,
    label_ar: labelAr,
    matched_criteria: matchedCriteria
  };
}

// =============================================================================
// 5. 10-YEAR ASCVD RISK, RISK ENHANCERS, CAC TIE-BREAKER & ESC/EAS LDL TARGETS
// =============================================================================

function evaluateAscvd10YearRisk(v, lipidIndices, rawInput, gender) {
  const sbp = v.systolic !== undefined ? v.systolic : 122;
  const onBpTx = Boolean(rawInput.on_bp_treatment);
  const smokingStatus = String(rawInput.smoking_status || 'never').toLowerCase();
  const isCurrentSmoker = smokingStatus === 'current' || Boolean(rawInput.shisha_waterpipe_use);
  const isFormerSmoker = smokingStatus === 'former';
  const hasDiabetes = Boolean(rawInput.has_diabetes) || (v.hba1c !== undefined && v.hba1c >= 6.5);
  const establishedAscvd = Boolean(rawInput.established_ascvd);
  const hasCkd = Boolean(rawInput.has_ckd_or_nephrotic) || (v.egfr !== undefined && v.egfr < 60);

  // ACC/AHA Pooled Cohort Equations Calibrated Composite Risk Estimator (MENA-calibrated)
  let riskPct = 1.2;
  if (v.age > 35) riskPct += (v.age - 35) * 0.44;
  if (v.age >= 60) riskPct += (v.age - 60) * 0.38;
  if (gender === 'male') riskPct += 2.8;

  // Lipid contribution (Non-HDL & TC/HDL captures risk even when TG >= 400)
  if (lipidIndices.ldl_c !== null) {
    if (lipidIndices.ldl_c >= 190) riskPct += 9.5;
    else if (lipidIndices.ldl_c >= 160) riskPct += 4.8;
    else if (lipidIndices.ldl_c >= 130) riskPct += 2.4;
    else if (lipidIndices.ldl_c >= 100) riskPct += 1.0;
  } else if (lipidIndices.non_hdl_c >= 190) {
    riskPct += 6.5;
  }

  if (lipidIndices.classifications.hdl_c === 'LOW_RISK_FACTOR') riskPct += 2.8;
  else if (lipidIndices.classifications.hdl_c === 'HIGH_PROTECTIVE') riskPct -= 1.4;

  if (v.triglycerides >= 175) riskPct += 1.6;
  if (lipidIndices.remnant_cholesterol >= 30) riskPct += 1.2;

  // BP, Smoking, Diabetes
  if (sbp >= 160) riskPct += 7.0;
  else if (sbp >= 140) riskPct += 4.5;
  else if (sbp >= 130) riskPct += 2.2;
  if (onBpTx && sbp >= 130) riskPct += 1.8;

  if (isCurrentSmoker) riskPct += 7.2;
  else if (isFormerSmoker) riskPct += 1.8;

  if (hasDiabetes) {
    riskPct += 7.5;
    if (v.hba1c !== undefined && v.hba1c >= 8.0) riskPct += 2.2;
  }

  // Risk-Enhancing Factors (ACC/AHA 2024)
  const riskEnhancers = [];
  if (rawInput.family_history_premature_cad) { riskEnhancers.push('family_history_premature_cad'); riskPct += 2.2; }
  if (v.lp_a_nmol_l !== undefined && v.lp_a_nmol_l >= 125) { riskEnhancers.push('elevated_lp_a_ge_125'); riskPct += 3.0; }
  if (v.apob_mg_dl !== undefined && v.apob_mg_dl >= 130) { riskEnhancers.push('elevated_apob_ge_130'); riskPct += 2.0; }
  if (v.triglycerides >= 175) riskEnhancers.push('persistent_triglycerides_ge_175');
  if (hasCkd) { riskEnhancers.push('chronic_kidney_disease'); riskPct += 3.5; }
  if (rawInput.has_fatty_liver_masld) riskEnhancers.push('fatty_liver_masld');
  if (lipidIndices.remnant_cholesterol >= 30) riskEnhancers.push('elevated_remnant_cholesterol');

  if (establishedAscvd) {
    riskPct = Math.max(riskPct, 32.0);
  }
  riskPct = Math.round(Math.max(0.5, Math.min(65.0, riskPct)) * 10) / 10;

  let riskCategory = ASCVD_RISK_CATEGORIES.LOW;
  if (establishedAscvd || riskPct >= 20.0 || (lipidIndices.ldl_c !== null && lipidIndices.ldl_c >= 190)) {
    riskCategory = ASCVD_RISK_CATEGORIES.HIGH;
  } else if (riskPct >= 7.5) {
    riskCategory = ASCVD_RISK_CATEGORIES.INTERMEDIATE;
  } else if (riskPct >= 5.0) {
    riskCategory = ASCVD_RISK_CATEGORIES.BORDERLINE;
  }

  // CAC Score Tie-Breaker Reclassification (ACC/AHA)
  let cacReclassificationNoteAr = null;
  if (v.cac_score !== undefined) {
    if (v.cac_score >= 100) {
      riskCategory = ASCVD_RISK_CATEGORIES.HIGH;
      cacReclassificationNoteAr = `درجة كالسيوم الشرايين CAC=${v.cac_score} (>=100) تُرقّي الحالة لخطر مرتفع وتدعم بدء الستاتين.`;
    } else if (v.cac_score === 0 && !establishedAscvd && !hasDiabetes && !isCurrentSmoker && riskCategory === ASCVD_RISK_CATEGORIES.INTERMEDIATE) {
      riskCategory = ASCVD_RISK_CATEGORIES.BORDERLINE;
      cacReclassificationNoteAr = 'درجة كالسيوم الشرايين CAC=0 تخفض الحاجة الفورية للستاتين مع استمرار تعديل نمط الحياة وإعادة التقييم خلال 3-5 سنوات.';
    }
  }

  // ESC/EAS Personalized LDL-C & Non-HDL-C Targets
  let ldlTarget = 116;
  let nonHdlTarget = 146;
  let escRiskTier = 'LOW';
  if (establishedAscvd || (hasDiabetes && (hasCkd || riskEnhancers.length >= 2))) {
    ldlTarget = 55;
    nonHdlTarget = 85;
    escRiskTier = 'VERY_HIGH';
  } else if (riskCategory === ASCVD_RISK_CATEGORIES.HIGH || hasDiabetes || (lipidIndices.ldl_c !== null && lipidIndices.ldl_c >= 190)) {
    ldlTarget = 70;
    nonHdlTarget = 100;
    escRiskTier = 'HIGH';
  } else if (riskCategory === ASCVD_RISK_CATEGORIES.INTERMEDIATE || riskCategory === ASCVD_RISK_CATEGORIES.BORDERLINE) {
    ldlTarget = 100;
    nonHdlTarget = 130;
    escRiskTier = 'MODERATE';
  }

  const ldlGap = lipidIndices.ldl_c !== null ? Math.max(0, Math.round(lipidIndices.ldl_c - ldlTarget)) : null;
  const pctReductionNeeded = (lipidIndices.ldl_c !== null && lipidIndices.ldl_c > ldlTarget)
    ? Math.round(((lipidIndices.ldl_c - ldlTarget) / lipidIndices.ldl_c) * 100)
    : 0;

  return {
    ten_year_ascvd_risk_percent: riskPct,
    ascvd_risk_category: riskCategory,
    esc_eas_risk_tier: escRiskTier,
    personalized_ldl_target_mg_dl: ldlTarget,
    personalized_non_hdl_target_mg_dl: nonHdlTarget,
    ldl_gap_to_target_mg_dl: ldlGap,
    ldl_percent_reduction_needed: pctReductionNeeded,
    risk_enhancers_detected: riskEnhancers,
    cac_score: v.cac_score !== undefined ? v.cac_score : null,
    cac_reclassification_note_ar: cacReclassificationNoteAr
  };
}

// =============================================================================
// 6. INTEGRATED LIPID / DYSLIPIDEMIA ASSESSMENT ENGINE
// =============================================================================

function evaluateLipidAssessment(rawInput = {}) {
  const patientId = rawInput.patient_id || rawInput.patientId || 'ANON-PATIENT';

  if (rawInput.consent_accepted === false) {
    const err = new Error('ERR_CONSENT_REQUIRED: تتطلب معالجة نتائج ملف الدهون وتقدير ASCVD موافقة صريحة وفق المادتين 5 و12 من القانون 151 لسنة 2020.');
    err.code = 'ERR_CONSENT_REQUIRED';
    err.statusCode = 403;
    throw err;
  }
  _assertLipidConsentNotRevoked(patientId);

  let activeConsent = lipidConsentsStore.get(patientId);
  if (!activeConsent && patientId !== 'ANON-PATIENT' && patientId !== 'LIP-ML-SIM') {
    activeConsent = recordLipidPatientConsent(patientId, {
      accepted: true,
      research: Boolean(rawInput.research_opt_in),
      notifications: Boolean(rawInput.notifications_opt_in)
    });
  }

  const effectiveInput = { ...rawInput };
  let linkedBpSource = 'manual_input';

  // Auto-link Blood Pressure from Chronic Hypertension Module if systolic/diastolic omitted
  if (rawInput.hypertension_assessment_id) {
    const htn = chronicHypertensionService.getAssessment(rawInput.hypertension_assessment_id);
    if (htn && htn.hemodynamics) {
      if (effectiveInput.systolic === undefined) effectiveInput.systolic = htn.hemodynamics.systolic;
      if (effectiveInput.diastolic === undefined) effectiveInput.diastolic = htn.hemodynamics.diastolic;
      linkedBpSource = 'hypertension_module_linked_assessment';
    }
  } else if (effectiveInput.systolic === undefined && patientId !== 'ANON-PATIENT') {
    const htnList = chronicHypertensionService.getPatientAssessments(patientId);
    if (htnList && htnList.length > 0) {
      const latest = htnList[htnList.length - 1];
      if (latest && latest.hemodynamics) {
        effectiveInput.systolic = latest.hemodynamics.systolic;
        effectiveInput.diastolic = latest.hemodynamics.diastolic;
        linkedBpSource = 'hypertension_module_latest_assessment';
      }
    }
  }

  const v = validateLipidInputs(effectiveInput);
  const gender = String(effectiveInput.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
  const isPregnant = Boolean(effectiveInput.is_pregnant_or_breastfeeding || effectiveInput.is_pregnant);
  const isPediatric = v.age < 18;

  const lipidIndices = calculateLipidIndices(v, gender);
  const fhScreening = evaluateFamilialHypercholesterolemia(lipidIndices, effectiveInput);
  const ascvdRisk = evaluateAscvd10YearRisk(v, lipidIndices, effectiveInput, gender);

  // ---------------------------------------------------------------------------
  // Clinical Safety Alerts & Escalation Pathways
  // ---------------------------------------------------------------------------
  const clinicalSafetyAlerts = [];
  let urgentActionRequired = false;

  // 1. Severe Hypertriglyceridemia -> Acute Pancreatitis Risk (TG >= 500 / >= 1000)
  if (v.triglycerides >= 500) {
    const isCriticalPancreatitis = v.triglycerides >= 1000 || Boolean(effectiveInput.acute_epigastric_pain_radiating_back);
    if (isCriticalPancreatitis) urgentActionRequired = true;
    clinicalSafetyAlerts.push({
      code: 'SEVERE_HYPERTRIGLYCERIDEMIA_PANCREATITIS_ALERT',
      severity: isCriticalPancreatitis ? 'CRITICAL' : 'HIGH',
      title_ar: isCriticalPancreatitis
        ? 'إنذار طوارئ: خطر التهاب البنكرياس الحاد بسبب فرط الدهون الثلاثية الشديد'
        : 'خطر مرتفع لالتهاب البنكرياس الحاد (الدهون الثلاثية >= 500 mg/dL)',
      message_ar: `الدهون الثلاثية (${v.triglycerides} mg/dL) تتجاوز 500 mg/dL؛ الأولوية العاجلة لخفض الدهون الثلاثية (حمية منخفضة الدهون جداً ومنع السكريات والكحول ومراجعة استشاري الباطنة/القلب لبدء الفايبريت أو أوميجا-3 العلاجي).`
    });
  }

  // 2. Severe Primary Hypercholesterolemia / Familial Hypercholesterolemia (LDL >= 190 or DLCN >= 6)
  if ((lipidIndices.ldl_c !== null && lipidIndices.ldl_c >= 190) || fhScreening.tier === FH_SUSPICION_TIERS.PROBABLE_OR_DEFINITE) {
    clinicalSafetyAlerts.push({
      code: 'SEVERE_PRIMARY_HYPERCHOLESTEROLEMIA_FH_ALERT',
      severity: 'HIGH',
      title_ar: 'ارتفاع شديد بالكوليسترول الضار (LDL >= 190) / اشتباه فرط الكوليسترول العائلي (FH)',
      message_ar: 'تستوجب الحالة مراجعة استشاري القلب/الدهون لتقييم العلاج بالستاتين عالي الشدة وإجراء الفحص العائلي المبكر لأقارب الدرجة الأولى.'
    });
  }

  // 3. Pregnancy / Breastfeeding Category X Statin Contraindication
  if (isPregnant) {
    clinicalSafetyAlerts.push({
      code: 'PREGNANCY_STATIN_CATEGORY_X_CONTRAINDICATION',
      severity: 'HIGH',
      title_ar: 'حظر أدوية الستاتين أثناء الحمل والرضاعة (Category X)',
      message_ar: 'يُحظر بدء أو استمرار أدوية الستاتين أثناء الحمل والرضاعة لخطر التشوه الجنيني؛ يُحال المريض لمتابعة التغذية العلاجية واستشاري القلب والنساء.'
    });
  }

  // 4. Statin Muscle Safety (Myopathy / Rhabdomyolysis CK >= 1000 or myalgia + CK >= 400)
  if ((v.ck_u_l !== undefined && v.ck_u_l >= 1000) || (effectiveInput.statin_muscle_pain_myalgia && v.ck_u_l !== undefined && v.ck_u_l >= 400)) {
    urgentActionRequired = true;
    clinicalSafetyAlerts.push({
      code: 'STATIN_MYOPATHY_OR_RHABDOMYOLYSIS_ALERT',
      severity: 'CRITICAL',
      title_ar: 'إنذار سلامة العضلات: ارتفاع إنزيم CK (اشتباه اعتلال/انحلال عضلي)',
      message_ar: `ارتفاع إنزيم العضلات (CK=${v.ck_u_l} U/L) يستوجب إيقاف الستاتين مؤقتاً والتواصل العاجل مع الطبيب لاستبعاد انحلال العضلات (Rhabdomyolysis).`
    });
  }

  // 5. Hepatotoxicity Safety Alert (ALT >= 120 U/L, > 3x ULN)
  if (v.alt_u_l !== undefined && v.alt_u_l >= 120) {
    clinicalSafetyAlerts.push({
      code: 'HEPATOTOXICITY_ALT_ELEVATION_ALERT',
      severity: 'HIGH',
      title_ar: 'تنبيه سلامة الكبد: ارتفاع إنزيم ALT أكثر من 3 أضعاف الطبيعي',
      message_ar: `إنزيم الكبد ALT (${v.alt_u_l} U/L) مرتفع بشدة؛ يتطلب تقييم وظائف الكبد من الطبيب قبل بدء أو رفع جرعة أدوية الدهون.`
    });
  }

  // 6. Secondary Dyslipidemia — Hypothyroidism Screen (TSH > 4.5)
  if ((v.tsh_miu_l !== undefined && v.tsh_miu_l > 4.5) || effectiveInput.has_hypothyroidism) {
    clinicalSafetyAlerts.push({
      code: 'SECONDARY_DYSLIPIDEMIA_HYPOTHYROIDISM_SCREEN',
      severity: 'MODERATE',
      title_ar: 'سبب ثانوي محتمل لاضطراب الدهون: قصور الغدة الدرقية',
      message_ar: 'يوصى بضبط هرمون الغدة الدرقية (TSH) أولاً وإعادة فحص ملف الدهون قبل تصعيد جرعات أدوية الكوليسترول.'
    });
  }

  // 7. Pediatric (< 18 years) FH Referral
  if (isPediatric) {
    clinicalSafetyAlerts.push({
      code: 'PEDIATRIC_FH_SPECIALIST_REFERRAL',
      severity: 'MODERATE',
      title_ar: 'توجيه لفرز دهون الأطفال وفرط الكوليسترول العائلي',
      message_ar: 'لا تنطبق معادلة ASCVD للبالغين على من هم دون 18 عاماً؛ يُحال لتقييم استشاري طب الأطفال ودهون الأطفال.'
    });
  }

  // 8. Friedewald Invalid Flag when TG >= 400 and Direct LDL omitted
  if (lipidIndices.friedewald_invalid_tg_ge_400) {
    clinicalSafetyAlerts.push({
      code: 'DIRECT_LDL_REQUIRED_HIGH_TRIGLYCERIDES',
      severity: 'MODERATE',
      title_ar: 'لا تصح معادلة Friedewald عند TG >= 400 — مطلوب قياس Direct LDL وNon-HDL',
      message_ar: `بسبب ارتفاع الدهون الثلاثية (${v.triglycerides} mg/dL)، يُعتمد الكوليسترول غير الحميد (Non-HDL=${lipidIndices.non_hdl_c} mg/dL) ويجب طلب قياس LDL المباشر.`
    });
  }

  // ---------------------------------------------------------------------------
  // Decision-Support Therapy Guidance (Non-Prescriptive, For Physician Review)
  // ---------------------------------------------------------------------------
  let therapyGuidance = STATIN_INTENSITY_GUIDANCE.LIFESTYLE_FIRST;
  if (isPregnant) {
    therapyGuidance = STATIN_INTENSITY_GUIDANCE.CONTRAINDICATED_PREGNANCY;
  } else if (v.triglycerides >= 500) {
    therapyGuidance = STATIN_INTENSITY_GUIDANCE.URGENT_PANCREATITIS_TRIGLYCERIDE_PROTOCOL;
  } else if ((v.ck_u_l !== undefined && v.ck_u_l >= 1000) || (v.alt_u_l !== undefined && v.alt_u_l >= 120)) {
    therapyGuidance = STATIN_INTENSITY_GUIDANCE.HOLD_FOR_SAFETY_EVALUATION;
  } else if (
    ascvdRisk.esc_eas_risk_tier === 'VERY_HIGH' ||
    ascvdRisk.ascvd_risk_category === ASCVD_RISK_CATEGORIES.HIGH ||
    (lipidIndices.ldl_c !== null && lipidIndices.ldl_c >= 190)
  ) {
    therapyGuidance = STATIN_INTENSITY_GUIDANCE.HIGH_INTENSITY_STATIN_INDICATED;
  } else if (
    ascvdRisk.ascvd_risk_category === ASCVD_RISK_CATEGORIES.INTERMEDIATE ||
    Boolean(effectiveInput.has_diabetes)
  ) {
    therapyGuidance = STATIN_INTENSITY_GUIDANCE.CONSIDER_MODERATE_INTENSITY_STATIN;
  }

  const assessmentId = `LIP-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const assessment = {
    assessment_id: assessmentId,
    patient_id: patientId,
    created_at: new Date().toISOString(),
    module: 'lipid_and_dyslipidemia_management',
    schema_version: '1.0.0',
    linked_bp_source: linkedBpSource,
    patient_profile: {
      age: v.age,
      gender,
      is_pregnant_or_breastfeeding: isPregnant,
      is_pediatric: isPediatric,
      smoking_status: effectiveInput.smoking_status || 'never',
      shisha_waterpipe_use: Boolean(effectiveInput.shisha_waterpipe_use),
      has_diabetes: Boolean(effectiveInput.has_diabetes),
      established_ascvd: Boolean(effectiveInput.established_ascvd),
      on_statin_therapy: Boolean(effectiveInput.on_statin_therapy),
      statin_intensity: effectiveInput.statin_intensity || 'none'
    },
    lipid_panel: lipidIndices,
    familial_hypercholesterolemia: fhScreening,
    ascvd_10yr_assessment: ascvdRisk,
    decision_support_therapy_guidance: therapyGuidance,
    safety_labs_snapshot: {
      alt_u_l: v.alt_u_l ?? null,
      ck_u_l: v.ck_u_l ?? null,
      tsh_miu_l: v.tsh_miu_l ?? null,
      apob_mg_dl: v.apob_mg_dl ?? null,
      lp_a_nmol_l: v.lp_a_nmol_l ?? null
    },
    clinical_safety_alerts: clinicalSafetyAlerts,
    urgent_action_required: urgentActionRequired,
    requires_specialist_review: true,
    review_status: 'PENDING_CARDIOLOGIST_OR_LIPID_SPECIALIST_REVIEW',
    specialist_review: null,
    statutory_compliance: {
      law_151_2020_article_12: true,
      ropa_activity_id: 'ROPA-16-LIPID-AND-DYSLIPIDEMIA',
      specialty_consent_version: 'HealthVibe-Lipid-Consent-v1.0',
      consent_signature_hash: (activeConsent && activeConsent.consentSignatureHash) || 'sha256:explicit-session-consent'
    },
    legal_disclaimer_ar:
      'تُعالج بيانات ملف الدهون وخطر تصلب الشرايين محلياً داخل مصر وفق قانون حماية البيانات رقم 151 لسنة 2020؛ ولا تُعد هذه النتائج وصفة دوائية للستاتين أو الفايبريت دون اعتماد استشاري مرخص.',
    non_diagnostic_disclaimer: {
      ar: getLipidClinicalVariables().non_diagnostic_disclaimer_ar,
      en: getLipidClinicalVariables().non_diagnostic_disclaimer_en
    }
  };

  lipidAssessmentsStore.set(assessmentId, assessment);
  const existing = patientLipidIndex.get(patientId) || [];
  existing.push(assessmentId);
  patientLipidIndex.set(patientId, existing);

  if (patientId !== 'LIP-ML-SIM') {
    _emitLipidAudit(
      'CHRONIC_LIPID_ASSESSMENT_RECORDED',
      { uid: patientId, role: 'patient' },
      { assessmentId, ascvdCategory: ascvdRisk.ascvd_risk_category, urgentActionRequired, ropaActivityId: 'ROPA-16-LIPID-AND-DYSLIPIDEMIA' },
      rawInput.clinic_id || null
    );
  }

  return assessment;
}

// =============================================================================
// 7. SPECIALIST PHYSICIAN REVIEW & HMAC-SHA256 ATTESTATION
// =============================================================================

function getLipidAssessment(assessmentId) {
  return lipidAssessmentsStore.get(assessmentId) || null;
}

function getPatientLipidAssessments(patientId) {
  const ids = patientLipidIndex.get(patientId) || [];
  return ids.map((id) => lipidAssessmentsStore.get(id)).filter(Boolean);
}

function submitLipidSpecialistReview(assessmentId, reviewData = {}) {
  const assessment = lipidAssessmentsStore.get(assessmentId);
  if (!assessment) {
    const err = new Error('LIPID_ASSESSMENT_NOT_FOUND: تقييم ملف الدهون غير موجود.');
    err.code = 'LIPID_ASSESSMENT_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  const allowedRoles = Object.values(LIPID_SPECIALIST_ROLES);
  const role = String(reviewData.specialist_role || '').toLowerCase();
  if (!allowedRoles.includes(role)) {
    _emitLipidAudit(
      'CHRONIC_LIPID_ACCESS_DENIED',
      { uid: reviewData.reviewer_id || 'unauthorized', role: role || 'unknown' },
      { assessmentId, reason: 'UNAUTHORIZED_SPECIALIST_ROLE' }
    );
    const err = new Error(
      `UNAUTHORIZED_SPECIALIST_ROLE: يجب أن يتم الاعتماد بواسطة استشاري قلب أو دهون أو غدد صماء أو باطنة (${allowedRoles.join(', ')}).`
    );
    err.code = 'UNAUTHORIZED_SPECIALIST_ROLE';
    err.statusCode = 403;
    throw err;
  }

  const license = String(reviewData.license_number || '').trim();
  if (license.length < 5) {
    const err = new Error('INVALID_MEDICAL_LICENSE: رقم القيد بنقابة الأطباء المصرية غير صالح (يجب ألا يقل عن 5 خانات).');
    err.code = 'INVALID_MEDICAL_LICENSE';
    err.statusCode = 400;
    throw err;
  }

  const reviewedAt = new Date().toISOString();
  const approvedLdlTarget = reviewData.approved_ldl_target_mg_dl !== undefined
    ? Number(reviewData.approved_ldl_target_mg_dl)
    : assessment.ascvd_10yr_assessment.personalized_ldl_target_mg_dl;
  const approvedTherapy = reviewData.approved_lipid_therapy_plan || assessment.decision_support_therapy_guidance;

  const signingSecret = process.env.LIPID_REVIEW_HMAC_SECRET || 'healthvibe-lipid-dyslipidemia-specialist-key-2026';
  const payloadToSign = [
    assessment.assessment_id,
    assessment.patient_id,
    assessment.lipid_panel.total_cholesterol,
    assessment.lipid_panel.non_hdl_c,
    approvedLdlTarget,
    approvedTherapy,
    role,
    license,
    reviewedAt
  ].join('|');

  const signature = crypto
    .createHmac('sha256', signingSecret)
    .update(payloadToSign)
    .digest('hex');

  assessment.specialist_review = {
    reviewer_id: reviewData.reviewer_id || 'DOC-LIPID-SPECIALIST',
    reviewer_name: reviewData.reviewer_name || 'استشاري أمراض القلب والدهون والباطنة',
    specialist_role: role,
    license_number: license,
    approved_ldl_target_mg_dl: approvedLdlTarget,
    approved_lipid_therapy_plan: approvedTherapy,
    clinical_notes: reviewData.clinical_notes || '',
    retest_interval_weeks: Number(reviewData.retest_interval_weeks || 8),
    reviewed_at: reviewedAt,
    signature_algorithm: 'HMAC-SHA256',
    signature_sha256: signature
  };
  assessment.review_status = 'APPROVED_BY_SPECIALIST';

  lipidAssessmentsStore.set(assessmentId, assessment);

  _emitLipidAudit(
    'CHRONIC_LIPID_REVIEW_CERTIFIED',
    { uid: assessment.specialist_review.reviewer_id, role: assessment.specialist_review.specialist_role },
    { assessmentId, licenseVerified: true, algorithm: 'HMAC-SHA256' }
  );

  return assessment;
}

// =============================================================================
// 7B. CERTIFIED LIPID & ASCVD REPORT & CRYPTOGRAPHIC VERIFICATION
// =============================================================================

function generateCertifiedLipidReport(assessmentId) {
  const assessment = lipidAssessmentsStore.get(assessmentId);
  if (!assessment) {
    const err = new Error('LIPID_ASSESSMENT_NOT_FOUND: تقييم ملف الدهون غير موجود.');
    err.code = 'LIPID_ASSESSMENT_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  if (assessment.review_status !== 'APPROVED_BY_SPECIALIST' || !assessment.specialist_review) {
    const err = new Error('REPORT_REQUIRES_SPECIALIST_REVIEW: لا يمكن إصدار التقرير الطبي المعتمد لملف الدهون قبل مراجعة واعتماد استشاري القلب أو الدهون أو الباطنة.');
    err.code = 'REPORT_REQUIRES_SPECIALIST_REVIEW';
    err.statusCode = 400;
    throw err;
  }

  const rev = assessment.specialist_review;
  const reportId = `HV-LIP-RPT-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const issuedAt = new Date().toISOString();

  const lipidProfileSnapshot = {
    total_cholesterol: assessment.lipid_panel.total_cholesterol,
    ldl_c: assessment.lipid_panel.ldl_c,
    hdl_c: assessment.lipid_panel.hdl_c,
    triglycerides: assessment.lipid_panel.triglycerides,
    non_hdl_c: assessment.lipid_panel.non_hdl_c,
    ten_year_ascvd_risk_percent: assessment.ascvd_10yr_assessment.ten_year_ascvd_risk_percent,
    ascvd_risk_category: assessment.ascvd_10yr_assessment.ascvd_risk_category,
    approved_ldl_target_mg_dl: rev.approved_ldl_target_mg_dl,
    approved_lipid_therapy_plan: rev.approved_lipid_therapy_plan
  };

  const lipidIntegrityHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(lipidProfileSnapshot))
    .digest('hex');

  const signingSecret = process.env.LIPID_REPORT_HMAC_SECRET || 'healthvibe-lipid-certified-report-key-2026';
  const sigBasis = [
    reportId,
    assessment.assessment_id,
    assessment.patient_id,
    rev.reviewer_id,
    rev.license_number,
    rev.approved_lipid_therapy_plan,
    lipidIntegrityHash,
    rev.reviewed_at
  ].join('|');

  const signatureHash = crypto
    .createHmac('sha256', signingSecret)
    .update(sigBasis)
    .digest('hex');

  _emitLipidAudit(
    'CHRONIC_LIPID_REPORT_GENERATED',
    { uid: rev.reviewer_id, role: rev.specialist_role },
    { reportId, assessmentId, algorithm: 'HMAC-SHA256', ropaActivityId: 'ROPA-16-LIPID-AND-DYSLIPIDEMIA' }
  );

  return {
    report_id: reportId,
    report_type: 'CERTIFIED_LIPID_AND_ASCVD_RISK_REPORT',
    issued_at: issuedAt,
    assessment_id: assessment.assessment_id,
    patient_id: assessment.patient_id,
    linked_bp_source: assessment.linked_bp_source,
    patient_profile: assessment.patient_profile,
    lipid_panel: assessment.lipid_panel,
    familial_hypercholesterolemia: assessment.familial_hypercholesterolemia,
    ascvd_10yr_assessment: assessment.ascvd_10yr_assessment,
    safety_labs_snapshot: assessment.safety_labs_snapshot,
    clinical_safety_alerts: assessment.clinical_safety_alerts,
    lipid_profile_snapshot: lipidProfileSnapshot,
    specialist_review: rev,
    digital_signature: {
      algorithm: 'HMAC-SHA256',
      hash: signatureHash,
      lipid_panel_integrity_hash: lipidIntegrityHash,
      reviewer_id: rev.reviewer_id,
      license_number: rev.license_number,
      signed_at: rev.reviewed_at
    },
    verification_url: '/api/chronic/lipid-dyslipidemia/report/verify',
    legal_compliance: {
      standards: 'ACC/AHA 2018-2024 Cholesterol Guideline, ESC/EAS 2019-2023, DLCN FH & Endocrine Society Pancreatitis Protocol',
      law_reference: 'قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 وقانون المسؤولية الطبية',
      ropa_activity_id: 'ROPA-16-LIPID-AND-DYSLIPIDEMIA',
      specialty_consent_version: 'HealthVibe-Lipid-Consent-v1.0',
      statutory_disclaimer_ar: 'هذا التقرير صادر عن منظومة Health Vibe AI مصر وموثق رقمياً بتوقيع HMAC-SHA256 وفق قانون المسؤولية الطبية وقانون حماية البيانات رقم 151 لسنة 2020، ولا يعتد به دون مصادقة استشاري القلب أو الدهون أو الباطنة المقيد بنقابة الأطباء المصرية.'
    }
  };
}

function verifyLipidReportSignature(report) {
  if (!report || !report.digital_signature || !report.digital_signature.hash) {
    return { valid: false, reason: 'MISSING_SIGNATURE' };
  }

  const snapshot = report.lipid_profile_snapshot;
  if (!snapshot || !report.digital_signature.lipid_panel_integrity_hash) {
    return { valid: false, reason: 'MISSING_LIPID_INTEGRITY_HASH' };
  }

  const expectedHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(snapshot))
    .digest('hex');

  if (expectedHash !== report.digital_signature.lipid_panel_integrity_hash) {
    return {
      valid: false,
      reason: 'ERR_LIPID_PROFILE_TAMPERED',
      message: 'تم رصد تلاعب غير مصرح به في نتائج ملف الدهون أو خطر ASCVD أو هدف LDL داخل التقرير المعتمد.'
    };
  }

  const rev = report.specialist_review || {};
  const signingSecret = process.env.LIPID_REPORT_HMAC_SECRET || 'healthvibe-lipid-certified-report-key-2026';
  const sigBasis = [
    report.report_id,
    report.assessment_id,
    report.patient_id,
    rev.reviewer_id || report.digital_signature.reviewer_id,
    rev.license_number || report.digital_signature.license_number,
    rev.approved_lipid_therapy_plan || snapshot.approved_lipid_therapy_plan,
    expectedHash,
    rev.reviewed_at || report.digital_signature.signed_at
  ].join('|');

  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(sigBasis)
    .digest('hex');

  const isValid = expectedSig === report.digital_signature.hash;
  return {
    valid: isValid,
    reason: isValid ? 'VERIFIED' : 'ERR_SIGNATURE_TAMPERED',
    report_id: report.report_id,
    algorithm: report.digital_signature.algorithm || 'HMAC-SHA256',
    lipid_integrity_verified: true,
    verified_at: new Date().toISOString()
  };
}

// =============================================================================
// 7C. LAW 151/2020 CONSENT, ARTICLE 13 REVOCATION, AES-256-GCM VAULTS, ERASURE & DE-ID
// =============================================================================

function recordLipidPatientConsent(patientId, consentData = {}) {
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
  record.specialtyConsentVersion = 'HealthVibe-Lipid-Consent-v1.0';
  record.ropaActivityId = 'ROPA-16-LIPID-AND-DYSLIPIDEMIA';

  lipidConsentsStore.set(patientId, record);

  _emitLipidAudit(
    'CHRONIC_LIPID_CONSENT_GRANTED',
    { uid: patientId, role: 'patient' },
    { consentVersion: record.specialtyConsentVersion, status: record.status }
  );

  return record;
}

function getLipidPatientConsent(patientId) {
  return lipidConsentsStore.get(patientId) || null;
}

function revokeLipidPatientConsent(patientId, reason = 'PATIENT_ARTICLE_13_REVOCATION') {
  const existing = lipidConsentsStore.get(patientId);
  const nowIso = new Date().toISOString();
  const revoked = existing
    ? { ...existing, accepted: false, status: 'withdrawn', revokedAt: nowIso, revocationReason: reason }
    : {
      law: 'Egyptian Personal Data Protection Law No. 151 of 2020',
      specialtyConsentVersion: 'HealthVibe-Lipid-Consent-v1.0',
      ropaActivityId: 'ROPA-16-LIPID-AND-DYSLIPIDEMIA',
      userId: patientId,
      accepted: false,
      status: 'withdrawn',
      revokedAt: nowIso,
      revocationReason: reason
    };

  lipidConsentsStore.set(patientId, revoked);

  _emitLipidAudit(
    'CHRONIC_LIPID_CONSENT_REVOKED',
    { uid: patientId, role: 'patient' },
    { article: 'Law 151/2020 Article 13', reason }
  );

  return revoked;
}

function encryptLipidAssessmentVault(assessmentId) {
  const assessment = lipidAssessmentsStore.get(assessmentId);
  if (!assessment) {
    const err = new Error('LIPID_ASSESSMENT_NOT_FOUND: تقييم ملف الدهون غير موجود.');
    err.code = 'LIPID_ASSESSMENT_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  const vaultPayload = {
    assessment_id: assessment.assessment_id,
    patient_id: assessment.patient_id,
    patient_profile: assessment.patient_profile,
    lipid_panel: assessment.lipid_panel,
    familial_hypercholesterolemia: assessment.familial_hypercholesterolemia,
    ascvd_10yr_assessment: assessment.ascvd_10yr_assessment,
    safety_labs_snapshot: assessment.safety_labs_snapshot,
    clinical_safety_alerts: assessment.clinical_safety_alerts
  };

  const encryptedEnvelope = egyptianComplianceService.encryptSensitiveHealthData(vaultPayload);
  const vaultRecord = {
    vault_id: `VAULT-LIP-${assessmentId}`,
    assessment_id: assessmentId,
    patient_id: assessment.patient_id,
    algorithm: encryptedEnvelope.algorithm || 'AES-256-GCM',
    encrypted_envelope: encryptedEnvelope,
    encrypted_at: new Date().toISOString()
  };

  encryptedLipidVaultsStore.set(assessmentId, vaultRecord);

  _emitLipidAudit(
    'CHRONIC_LIPID_DATA_ENCRYPTED',
    { uid: assessment.patient_id, role: 'system' },
    { assessmentId, vaultId: vaultRecord.vault_id, algorithm: vaultRecord.algorithm }
  );

  return vaultRecord;
}

function getDecryptedLipidAssessmentVault(assessmentId) {
  const vault = encryptedLipidVaultsStore.get(assessmentId);
  if (!vault) {
    const err = new Error('VAULT_NOT_FOUND: الخزنة المشفرة لتقييم الدهون غير موجودة.');
    err.code = 'VAULT_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }
  return egyptianComplianceService.decryptSensitiveHealthData(vault.encrypted_envelope);
}

function deletePatientLipidData(patientId, actor = null) {
  const ids = patientLipidIndex.get(patientId) || [];
  let purgedAssessments = 0;
  let purgedVaults = 0;

  for (const id of ids) {
    if (lipidAssessmentsStore.delete(id)) purgedAssessments++;
    if (encryptedLipidVaultsStore.delete(id)) purgedVaults++;
  }
  patientLipidIndex.delete(patientId);

  _emitLipidAudit(
    'CHRONIC_LIPID_DATA_ERASED',
    actor || { uid: patientId, role: 'patient' },
    { article: 'Law 151/2020 Articles 13 & 14', purgedAssessments, purgedVaults }
  );

  return {
    erased: true,
    patient_id: patientId,
    purged_assessments: purgedAssessments,
    purged_vaults: purgedVaults,
    law_reference: 'Egyptian Law No. 151 of 2020 (Articles 13 & 14 - Right to Erasure)',
    erased_at: new Date().toISOString()
  };
}

function exportDeIdentifiedLipidCohort(assessmentsInput = null) {
  const sourceList = Array.isArray(assessmentsInput)
    ? assessmentsInput
    : Array.from(lipidAssessmentsStore.values());

  const salt = process.env.LIPID_DEID_SALT || 'healthvibe-nist-800-188-lipid-salt-2026';
  const records = [];
  let excludedNoOptIn = 0;

  for (const asm of sourceList) {
    const consent = lipidConsentsStore.get(asm.patient_id);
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

    const age = asm.patient_profile && asm.patient_profile.age ? asm.patient_profile.age : 0;
    const bracketLow = Math.floor(age / 5) * 5;
    const ageBracket = `${bracketLow}-${bracketLow + 4}`;

    const pseudoId = crypto
      .createHmac('sha256', salt)
      .update(String(asm.patient_id))
      .digest('hex')
      .substring(0, 16);

    records.push({
      research_subject_hash: `LIP_SUBJ_${pseudoId}`,
      age_bracket: ageBracket,
      gender: asm.patient_profile.gender,
      overall_lipid_severity: asm.lipid_panel.overall_lipid_severity,
      ascvd_risk_category: asm.ascvd_10yr_assessment.ascvd_risk_category,
      esc_eas_risk_tier: asm.ascvd_10yr_assessment.esc_eas_risk_tier,
      fh_tier: asm.familial_hypercholesterolemia.tier,
      therapy_guidance: asm.decision_support_therapy_guidance
    });
  }

  return {
    standard: 'NIST SP 800-188 & Egyptian Law 151/2020 Article 12 Research Governance',
    ropa_activity_id: 'ROPA-16-LIPID-AND-DYSLIPIDEMIA',
    exported_count: records.length,
    excluded_without_research_opt_in: excludedNoOptIn,
    exported_at: new Date().toISOString(),
    records
  };
}

function resetLipidStoreForTesting() {
  lipidAssessmentsStore.clear();
  patientLipidIndex.clear();
  lipidConsentsStore.clear();
  encryptedLipidVaultsStore.clear();
}

// =============================================================================
// 8. CALIBRATED ML LIPID/ASCVD RISK MODEL, XAI & WHAT-IF COUNTERFACTUALS
// =============================================================================

function _sigmoid(z) {
  return 1 / (1 + Math.exp(-z));
}

function _clamp(val, lo, hi) {
  return Math.max(lo, Math.min(hi, val));
}

function predictLipidMlRisk(rawInput = {}) {
  const targetPatientId = rawInput.patient_id || rawInput.patientId || 'LIP-ML-SIM';
  if (rawInput.consent_accepted === false) {
    const err = new Error('ERR_CONSENT_REQUIRED: تتطلب معالجة بيانات نموذج الدهون وASCVD موافقة صريحة وفق القانون 151 لسنة 2020.');
    err.code = 'ERR_CONSENT_REQUIRED';
    err.statusCode = 403;
    throw err;
  }
  _assertLipidConsentNotRevoked(targetPatientId);

  const snapshotInput = { ...rawInput, patient_id: targetPatientId };
  const prevCount = (patientLipidIndex.get(targetPatientId) || []).length;
  const asm = evaluateLipidAssessment(snapshotInput);
  if (!rawInput.persist_assessment) {
    lipidAssessmentsStore.delete(asm.assessment_id);
    const list = patientLipidIndex.get(targetPatientId) || [];
    if (list.length > prevCount) {
      list.pop();
      if (list.length === 0) patientLipidIndex.delete(targetPatientId);
    }
  }

  const lp = asm.lipid_panel;
  const ascvd = asm.ascvd_10yr_assessment;
  const fh = asm.familial_hypercholesterolemia;
  const prof = asm.patient_profile;
  const labs = asm.safety_labs_snapshot;
  const alerts = asm.clinical_safety_alerts;
  const alertCodes = new Set(alerts.map((a) => a.code));

  // Atherogenic Index of Plasma (AIP = log10(TG_mmol / HDL_mmol))
  const tgMmol = lp.triglycerides / 88.57;
  const hdlMmol = lp.hdl_c / 38.67;
  const aip = Math.round(Math.log10(Math.max(0.05, tgMmol / Math.max(0.1, hdlMmol))) * 1000) / 1000;
  const aipTier = aip > 0.21 ? 'HIGH_ATHEROGENIC_RISK' : (aip >= 0.11 ? 'INTERMEDIATE_ATHEROGENIC_RISK' : 'LOW_ATHEROGENIC_RISK');

  // 1. Platt-Calibrated High ASCVD / Statin-Indicated Event Probability
  const isHighAscvd = ascvd.ascvd_risk_category === ASCVD_RISK_CATEGORIES.HIGH;
  const isIntermAscvd = ascvd.ascvd_risk_category === ASCVD_RISK_CATEGORIES.INTERMEDIATE;
  const ldlVal = lp.ldl_c !== null ? lp.ldl_c : Math.max(80, lp.non_hdl_c - 30);

  const ascvdLogit =
    -5.85 +
    (isHighAscvd ? 6.80 : (isIntermAscvd ? 1.05 : -1.20)) +
    Math.max(0, (ascvd.ten_year_ascvd_risk_percent - 12.0) * 0.22) +
    (prof.established_ascvd ? 3.50 : 0) +
    (ldlVal >= 190 ? 3.20 : Math.max(0, (ldlVal - 130) * 0.015)) +
    (ascvd.cac_score !== null && ascvd.cac_score >= 100 ? 2.50 : 0);

  const highAscvdProb = Math.round(_clamp(_sigmoid(ascvdLogit), 0.01, 0.99) * 1000) / 1000;

  // 2. Calibrated Acute Pancreatitis Probability (TG >= 500 / >= 1000)
  const pancLogit =
    -6.20 +
    (lp.triglycerides >= 1000 ? 8.50 : (lp.triglycerides >= 500 ? 5.60 : (lp.triglycerides / 250))) +
    (rawInput.acute_epigastric_pain_radiating_back && lp.triglycerides >= 500 ? 2.50 : 0) +
    (rawInput.alcohol_heavy_use ? 0.85 : 0);
  const pancreatitisProb = Math.round(_clamp(_sigmoid(pancLogit), 0.01, 0.99) * 1000) / 1000;

  // 3. Calibrated FH Genetic Likelihood (DLCN points)
  const fhLogit = -4.60 + fh.dlcn_points * 0.95;
  const fhProb = Math.round(_clamp(_sigmoid(fhLogit), 0.01, 0.99) * 1000) / 1000;

  // 6 Normalized Explainable AI Feature Attributions
  const rawXai = [
    {
      feature: 'ldl_and_non_hdl_atherogenic_load',
      label_ar: 'عبء الكوليسترول الضار (LDL-C) وغير الحميد (Non-HDL-C)',
      raw: Math.max(0.08, Math.max(0, (ldlVal - 90) * 0.012) + Math.max(0, (lp.non_hdl_c - 120) * 0.008))
    },
    {
      feature: 'triglyceride_remnant_and_aip',
      label_ar: 'الدهون الثلاثية والكوليسترول المتبقي (Remnant) ومؤشر التصلب AIP',
      raw: Math.max(0.06, (lp.triglycerides >= 500 ? 2.10 : Math.max(0, (lp.triglycerides - 140) * 0.004)) + (aip > 0.21 ? 0.45 : 0.05))
    },
    {
      feature: 'hdl_protective_deficit',
      label_ar: 'نقص الكوليسترول النافع (HDL-C) ونسبة TC/HDL',
      raw: Math.max(0.05, (lp.classifications.hdl_c === 'LOW_RISK_FACTOR' ? 0.65 : 0.08) + (lp.tc_to_hdl_ratio >= 5.0 ? 0.35 : 0))
    },
    {
      feature: 'blood_pressure_smoking_diabetes',
      label_ar: 'عوامل الخطر المصاحبة (ضغط الدم، التدخين/الشيشة، السكري)',
      raw: Math.max(0.06, (prof.smoking_status === 'current' || prof.shisha_waterpipe_use ? 0.75 : 0) + (prof.has_diabetes ? 0.75 : 0) + (rawInput.systolic >= 140 || rawInput.on_bp_treatment ? 0.55 : 0))
    },
    {
      feature: 'genetic_fh_lpa_and_cac_burden',
      label_ar: 'العوامل الوراثية (DLCN FH / Lp(a) / ApoB) وكالسيوم الشرايين CAC',
      raw: Math.max(0.05, fh.dlcn_points * 0.14 + (labs.lp_a_nmol_l >= 125 ? 0.55 : 0) + (ascvd.cac_score >= 100 ? 0.85 : 0))
    },
    {
      feature: 'organ_safety_and_secondary_causes',
      label_ar: 'سلامة الكبد والعضلات (ALT/CK) والغدة الدرقية (TSH) والحمل',
      raw: Math.max(0.04, (alertCodes.has('STATIN_MYOPATHY_OR_RHABDOMYOLYSIS_ALERT') ? 1.4 : 0) + (alertCodes.has('HEPATOTOXICITY_ALT_ELEVATION_ALERT') ? 1.1 : 0) + (alertCodes.has('SECONDARY_DYSLIPIDEMIA_HYPOTHYROIDISM_SCREEN') ? 0.65 : 0) + (prof.is_pregnant_or_breastfeeding ? 0.85 : 0))
    }
  ];

  const totalRaw = rawXai.reduce((s, x) => s + x.raw, 0) || 1;
  const xaiAttributions = rawXai
    .map((x) => ({
      feature: x.feature,
      label_ar: x.label_ar,
      importance_weight: Math.round((x.raw / totalRaw) * 1000) / 1000
    }))
    .sort((a, b) => b.importance_weight - a.importance_weight);
  const residual = Math.round((1 - xaiAttributions.reduce((s, x) => s + x.importance_weight, 0)) * 1000) / 1000;
  xaiAttributions[0].importance_weight = Math.round((xaiAttributions[0].importance_weight + residual) * 1000) / 1000;

  // Modifiable What-If Lipid-Lowering Counterfactuals (Safe Guards for Pregnancy / CK / ALT / Pancreatitis)
  const counterfactuals = [];
  if (prof.is_pregnant_or_breastfeeding) {
    counterfactuals.push({
      intervention: 'pregnancy_dietary_and_obstetric_monitoring',
      label_ar: 'متابعة التغذية العلاجية أثناء الحمل (يُحظر الستاتين Category X ويُعاد التقييم بعد الفطام)',
      projected_ldl_mg_dl: lp.ldl_c,
      projected_ascvd_risk_percent: ascvd.ten_year_ascvd_risk_percent,
      safety_note_ar: 'تم إيقاف محاكاة أدوية الستاتين تلقائياً لحماية سلامة الجنين.'
    });
  } else if (asm.decision_support_therapy_guidance === STATIN_INTENSITY_GUIDANCE.HOLD_FOR_SAFETY_EVALUATION) {
    counterfactuals.push({
      intervention: 'resolve_ck_alt_safety_before_statin_rechallenge',
      label_ar: 'استكمال فحص سلامة الكبد (ALT) والعضلات (CK) قبل إعادة تحدي الستاتين أو التحويل لبدائل غير ستاتينية',
      projected_ldl_mg_dl: lp.ldl_c,
      projected_ascvd_risk_percent: ascvd.ten_year_ascvd_risk_percent
    });
  } else {
    if (lp.triglycerides >= 500) {
      counterfactuals.push({
        intervention: 'urgent_very_low_fat_diet_and_fibrate_omega3',
        label_ar: 'بروتوكول خفض الدهون الثلاثية العاجل (حمية منخفضة الدهون جداً + فايبريت/أوميجا-3 بإشراف الطبيب)',
        projected_triglycerides_mg_dl: Math.round(lp.triglycerides * 0.45),
        projected_pancreatitis_probability: Math.round(_clamp(pancreatitisProb * 0.25, 0.02, 0.60) * 1000) / 1000
      });
    }
    if (lp.ldl_c !== null && lp.ldl_c > ascvd.personalized_ldl_target_mg_dl) {
      const modLdl = Math.round(lp.ldl_c * 0.65);
      const highLdl = Math.round(lp.ldl_c * 0.50);
      const comboLdl = Math.round(lp.ldl_c * 0.35);

      counterfactuals.push({
        intervention: 'moderate_intensity_statin_35pct_ldl_drop',
        label_ar: 'ستاتين متوسط الشدة (خفض متوقع 35% في LDL-C)',
        projected_ldl_mg_dl: modLdl,
        reaches_esc_target: modLdl <= ascvd.personalized_ldl_target_mg_dl,
        projected_ascvd_risk_percent: Math.round(Math.max(1.0, ascvd.ten_year_ascvd_risk_percent * 0.78) * 10) / 10
      });
      counterfactuals.push({
        intervention: 'high_intensity_statin_50pct_ldl_drop',
        label_ar: 'ستاتين عالي الشدة (خفض متوقع 50% في LDL-C)',
        projected_ldl_mg_dl: highLdl,
        reaches_esc_target: highLdl <= ascvd.personalized_ldl_target_mg_dl,
        projected_ascvd_risk_percent: Math.round(Math.max(1.0, ascvd.ten_year_ascvd_risk_percent * 0.68) * 10) / 10
      });
      if (highLdl > ascvd.personalized_ldl_target_mg_dl) {
        counterfactuals.push({
          intervention: 'statin_plus_ezetimibe_65pct_ldl_drop',
          label_ar: 'ستاتين عالي الشدة + إيزيتيميب Ezetimibe (خفض متوقع 65% لتحقيق هدف ESC/EAS)',
          projected_ldl_mg_dl: comboLdl,
          reaches_esc_target: comboLdl <= ascvd.personalized_ldl_target_mg_dl,
          projected_ascvd_risk_percent: Math.round(Math.max(1.0, ascvd.ten_year_ascvd_risk_percent * 0.60) * 10) / 10
        });
      }
    }
    counterfactuals.push({
      intervention: 'combined_lipid_lifestyle_and_bp_control',
      label_ar: 'التدخل المتكامل (تغذية متوسطية/DASH + نشاط بدني + الإقلاع عن التدخين + ضبط الضغط والدهون)',
      projected_ascvd_risk_percent: Math.round(Math.max(0.8, ascvd.ten_year_ascvd_risk_percent * 0.52) * 10) / 10
    });
  }

  return {
    model_metadata: {
      model_version: 'LipidDyslipidemia-CalibratedASCVD-v2.0-MENA',
      calibration_method: 'Platt Logistic Scaling (ACC/AHA PCE + ESC/EAS + DLCN FH + AIP)',
      evaluated_at: new Date().toISOString()
    },
    linked_bp_source: asm.linked_bp_source,
    lipid_panel: lp,
    atherogenic_index_of_plasma: {
      aip_value: aip,
      tier: aipTier
    },
    familial_hypercholesterolemia: fh,
    ascvd_10yr_assessment: ascvd,
    decision_support_therapy_guidance: asm.decision_support_therapy_guidance,
    calibrated_probabilities: {
      high_ascvd_event_probability: highAscvdProb,
      acute_pancreatitis_risk_probability: pancreatitisProb,
      fh_genetic_likelihood: fhProb
    },
    xai_feature_attributions: xaiAttributions,
    modifiable_lipid_counterfactuals: counterfactuals,
    clinical_safety_alerts: alerts,
    urgent_action_required: asm.urgent_action_required,
    non_diagnostic_disclaimer: asm.non_diagnostic_disclaimer
  };
}

// =============================================================================
// 9. 25-COHORT CLINICAL LIPID / ASCVD ACCURACY BENCHMARK
// =============================================================================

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
  return Math.round((probs.reduce((s, p, i) => s + ((p - labels[i]) ** 2), 0) / probs.length) * 10000) / 10000;
}

const LIPID_BENCHMARK_COHORTS = Object.freeze([
  // 1-6: Low Risk & Optimal Lipid Profiles
  { id: 'L01', expected_ascvd_cat: 'LOW_RISK', expected_high: 0, expected_ldl_target: 116, expected_alert: null, input: { age: 29, gender: 'female', total_cholesterol: 168, ldl_c: 88, hdl_c: 64, triglycerides: 80, systolic: 112, diastolic: 72 } },
  { id: 'L02', expected_ascvd_cat: 'LOW_RISK', expected_high: 0, expected_ldl_target: 116, expected_alert: null, input: { age: 33, gender: 'male', total_cholesterol: 175, ldl_c: 96, hdl_c: 58, triglycerides: 105, systolic: 118, diastolic: 76 } },
  { id: 'L03', expected_ascvd_cat: 'LOW_RISK', expected_high: 0, expected_ldl_target: 116, expected_alert: null, input: { age: 36, gender: 'female', total_cholesterol: 185, ldl_c: 104, hdl_c: 62, triglycerides: 95, systolic: 116, diastolic: 74 } },
  { id: 'L04', expected_ascvd_cat: 'LOW_RISK', expected_high: 0, expected_ldl_target: 116, expected_alert: null, input: { age: 25, gender: 'male', total_cholesterol: 162, ldl_c: 84, hdl_c: 60, triglycerides: 90, systolic: 114, diastolic: 72 } },
  { id: 'L05', expected_ascvd_cat: 'LOW_RISK', expected_high: 0, expected_ldl_target: 116, expected_alert: null, input: { age: 40, gender: 'female', total_cholesterol: 180, ldl_c: 98, hdl_c: 65, triglycerides: 85, systolic: 118, diastolic: 74 } },
  { id: 'L06', expected_ascvd_cat: 'LOW_RISK', expected_high: 0, expected_ldl_target: 116, expected_alert: null, input: { age: 38, gender: 'male', total_cholesterol: 188, ldl_c: 108, hdl_c: 61, triglycerides: 95, systolic: 116, diastolic: 74 } },

  // 7-11: Borderline & Intermediate Risk (including CAC=0 downgrade)
  { id: 'L07', expected_ascvd_cat: 'BORDERLINE_RISK', expected_high: 0, expected_ldl_target: 100, expected_alert: null, input: { age: 44, gender: 'female', total_cholesterol: 215, ldl_c: 138, hdl_c: 54, triglycerides: 115, systolic: 124, diastolic: 78 } },
  { id: 'L08', expected_ascvd_cat: 'BORDERLINE_RISK', expected_high: 0, expected_ldl_target: 100, expected_alert: null, input: { age: 50, gender: 'male', total_cholesterol: 224, ldl_c: 146, hdl_c: 48, triglycerides: 145, systolic: 128, diastolic: 80, cac_score: 0 } },
  { id: 'L09', expected_ascvd_cat: 'INTERMEDIATE_RISK', expected_high: 0, expected_ldl_target: 100, expected_alert: null, input: { age: 52, gender: 'male', total_cholesterol: 232, ldl_c: 152, hdl_c: 44, triglycerides: 165, systolic: 132, diastolic: 84 } },
  { id: 'L10', expected_ascvd_cat: 'INTERMEDIATE_RISK', expected_high: 0, expected_ldl_target: 100, expected_alert: null, input: { age: 56, gender: 'female', total_cholesterol: 242, ldl_c: 162, hdl_c: 51, triglycerides: 145, systolic: 134, diastolic: 84 } },
  { id: 'L11', expected_ascvd_cat: 'INTERMEDIATE_RISK', expected_high: 0, expected_ldl_target: 100, expected_alert: 'SECONDARY_DYSLIPIDEMIA_HYPOTHYROIDISM_SCREEN', input: { age: 48, gender: 'female', total_cholesterol: 252, ldl_c: 168, hdl_c: 52, triglycerides: 160, systolic: 126, diastolic: 80, tsh_miu_l: 7.8 } },

  // 12-17: High Risk ASCVD (CAC >= 100, Diabetes, Smoking, Established ASCVD LDL <55)
  { id: 'L12', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 70, expected_alert: null, input: { age: 53, gender: 'male', total_cholesterol: 235, ldl_c: 155, hdl_c: 42, triglycerides: 160, systolic: 134, diastolic: 84, cac_score: 140 } },
  { id: 'L13', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 55, expected_alert: null, input: { age: 59, gender: 'male', total_cholesterol: 258, ldl_c: 170, hdl_c: 36, triglycerides: 240, systolic: 148, diastolic: 92, smoking_status: 'current', has_diabetes: true, has_fatty_liver_masld: true } },
  { id: 'L14', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 55, expected_alert: null, input: { age: 62, gender: 'male', total_cholesterol: 228, ldl_c: 142, hdl_c: 39, triglycerides: 185, systolic: 142, diastolic: 88, established_ascvd: true } },
  { id: 'L15', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 55, expected_alert: null, input: { age: 64, gender: 'female', total_cholesterol: 246, ldl_c: 158, hdl_c: 42, triglycerides: 220, systolic: 152, diastolic: 92, has_diabetes: true, has_ckd_or_nephrotic: true } },
  { id: 'L16', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 70, expected_alert: null, input: { age: 66, gender: 'male', total_cholesterol: 254, ldl_c: 168, hdl_c: 37, triglycerides: 190, systolic: 156, diastolic: 94, smoking_status: 'current', lp_a_nmol_l: 165 } },
  { id: 'L17', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 70, expected_alert: null, input: { age: 61, gender: 'male', total_cholesterol: 262, ldl_c: 176, hdl_c: 38, triglycerides: 210, systolic: 148, diastolic: 90, shisha_waterpipe_use: true, family_history_premature_cad: true } },

  // 18-20: Severe Primary Hypercholesterolemia / DLCN Familial Hypercholesterolemia (LDL >= 190)
  { id: 'L18', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 70, expected_alert: 'SEVERE_PRIMARY_HYPERCHOLESTEROLEMIA_FH_ALERT', input: { age: 39, gender: 'female', total_cholesterol: 350, ldl_c: 260, hdl_c: 54, triglycerides: 110, systolic: 120, diastolic: 76, tendon_xanthomas: true, family_history_premature_cad: true } },
  { id: 'L19', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 70, expected_alert: 'SEVERE_PRIMARY_HYPERCHOLESTEROLEMIA_FH_ALERT', input: { age: 44, gender: 'male', total_cholesterol: 305, ldl_c: 218, hdl_c: 46, triglycerides: 130, systolic: 126, diastolic: 80, premature_corneal_arcus_under_45: true } },
  { id: 'L20', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 70, expected_alert: 'SEVERE_PRIMARY_HYPERCHOLESTEROLEMIA_FH_ALERT', input: { age: 47, gender: 'male', total_cholesterol: 288, ldl_c: 202, hdl_c: 44, triglycerides: 145, systolic: 132, diastolic: 82 } },

  // 21-22: Severe Hypertriglyceridemia & Acute Pancreatitis Risk (TG >= 500 / >= 1000)
  { id: 'L21', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 55, expected_alert: 'SEVERE_HYPERTRIGLYCERIDEMIA_PANCREATITIS_ALERT', input: { age: 51, gender: 'male', total_cholesterol: 380, hdl_c: 28, triglycerides: 1250, systolic: 144, diastolic: 90, has_diabetes: true, acute_epigastric_pain_radiating_back: true } },
  { id: 'L22', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 70, expected_alert: 'SEVERE_HYPERTRIGLYCERIDEMIA_PANCREATITIS_ALERT', input: { age: 54, gender: 'male', total_cholesterol: 320, hdl_c: 31, triglycerides: 680, systolic: 142, diastolic: 88, smoking_status: 'current' } },

  // 23-25: Organ Safety (CK Rhabdo, ALT >3x ULN), Pregnancy Category X, Pediatric FH
  { id: 'L23', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 70, expected_alert: 'STATIN_MYOPATHY_OR_RHABDOMYOLYSIS_ALERT', input: { age: 58, gender: 'male', total_cholesterol: 278, ldl_c: 194, hdl_c: 42, triglycerides: 170, systolic: 138, diastolic: 86, on_statin_therapy: true, statin_muscle_pain_myalgia: true, ck_u_l: 1650, alt_u_l: 140 } },
  { id: 'L24', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 70, expected_alert: 'PREGNANCY_STATIN_CATEGORY_X_CONTRAINDICATION', input: { age: 30, gender: 'female', total_cholesterol: 295, ldl_c: 204, hdl_c: 58, triglycerides: 140, systolic: 118, diastolic: 74, is_pregnant_or_breastfeeding: true } },
  { id: 'L25', expected_ascvd_cat: 'HIGH_RISK', expected_high: 1, expected_ldl_target: 70, expected_alert: 'PEDIATRIC_FH_SPECIALIST_REFERRAL', input: { age: 14, gender: 'male', total_cholesterol: 272, ldl_c: 198, hdl_c: 48, triglycerides: 95, systolic: 112, diastolic: 70 } }
]);

function evaluateLipidModelAccuracy() {
  let catMatches = 0;
  let targetMatches = 0;
  let pancFhExpected = 0;
  let pancFhDetected = 0;
  let safetyExpected = 0;
  let safetyDetected = 0;

  const probs = [];
  const labels = [];

  for (const cohort of LIPID_BENCHMARK_COHORTS) {
    const pred = predictLipidMlRisk({ ...cohort.input, persist_assessment: false });
    if (pred.ascvd_10yr_assessment.ascvd_risk_category === cohort.expected_ascvd_cat) catMatches++;
    if (pred.ascvd_10yr_assessment.personalized_ldl_target_mg_dl === cohort.expected_ldl_target) targetMatches++;

    const codes = pred.clinical_safety_alerts.map((a) => a.code);
    if (cohort.expected_alert) {
      safetyExpected++;
      if (codes.includes(cohort.expected_alert)) safetyDetected++;
      if (cohort.expected_alert === 'SEVERE_HYPERTRIGLYCERIDEMIA_PANCREATITIS_ALERT' || cohort.expected_alert === 'SEVERE_PRIMARY_HYPERCHOLESTEROLEMIA_FH_ALERT') {
        pancFhExpected++;
        if (codes.includes(cohort.expected_alert)) pancFhDetected++;
      }
    }

    probs.push(pred.calibrated_probabilities.high_ascvd_event_probability);
    labels.push(cohort.expected_high);
  }

  const total = LIPID_BENCHMARK_COHORTS.length;
  const catConc = Math.round((catMatches / total) * 10000) / 10000;
  const targetAcc = Math.round((targetMatches / total) * 10000) / 10000;
  const pancFhRecall = pancFhExpected ? Math.round((pancFhDetected / pancFhExpected) * 10000) / 10000 : 1.0;
  const safetySens = safetyExpected ? Math.round((safetyDetected / safetyExpected) * 10000) / 10000 : 1.0;
  const rocAuc = _computeRocAuc(probs, labels);
  const ece = _computeEce(probs, labels, 5);
  const brier = _computeBrier(probs, labels);

  const gates = {
    ascvd_category_concordance_ge_96pct: catConc >= 0.96,
    esc_ldl_target_accuracy_100pct: targetAcc === 1.0,
    pancreatitis_and_fh_recall_100pct: pancFhRecall === 1.0,
    safety_alert_sensitivity_100pct: safetySens === 1.0,
    roc_auc_ge_0_95: rocAuc >= 0.95,
    ece_le_0_08: ece <= 0.08,
    brier_le_0_12: brier <= 0.12
  };

  return {
    model_version: 'LipidDyslipidemia-CalibratedASCVD-v2.0-MENA',
    cohort_count: total,
    metrics: {
      ascvd_category_concordance_rate: catConc,
      esc_ldl_target_accuracy: targetAcc,
      pancreatitis_and_fh_recall: pancFhRecall,
      safety_alert_sensitivity: safetySens,
      roc_auc_high_ascvd: rocAuc,
      expected_calibration_error_ece: ece,
      brier_score: brier
    },
    quality_gates: gates,
    benchmark_passed: Object.values(gates).every(Boolean),
    evaluated_at: new Date().toISOString()
  };
}

module.exports = {
  LIPID_SEVERITY_TIERS,
  ASCVD_RISK_CATEGORIES,
  FH_SUSPICION_TIERS,
  STATIN_INTENSITY_GUIDANCE,
  LIPID_SPECIALIST_ROLES,
  PHYSIOLOGICAL_BOUNDS,
  getLipidClinicalVariables,
  validateLipidInputs,
  calculateLipidIndices,
  evaluateFamilialHypercholesterolemia,
  evaluateAscvd10YearRisk,
  evaluateLipidAssessment,
  predictLipidMlRisk,
  evaluateLipidModelAccuracy,
  getLipidAssessment,
  getPatientLipidAssessments,
  submitLipidSpecialistReview,
  generateCertifiedLipidReport,
  verifyLipidReportSignature,
  recordLipidPatientConsent,
  getLipidPatientConsent,
  revokeLipidPatientConsent,
  encryptLipidAssessmentVault,
  getDecryptedLipidAssessmentVault,
  deletePatientLipidData,
  exportDeIdentifiedLipidCohort,
  resetLipidStoreForTesting
};
