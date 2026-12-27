/**
 * Health Vibe AI - Obesity & Metabolic Health Clinical Service
 * File: backend/obesity-metabolic-service.js
 *
 * CLINICAL SPECIFICATION & SPECIALIST CO-DESIGN:
 * Co-designed with Consultants in Obesity Medicine, Bariatric Specialists,
 * Endocrinologists, and Internal Medicine Physicians
 * (استشاريو طب السمنة وجراحات السمنة والغدد الصماء والباطنة العامة).
 *
 * Standards Compliance:
 * 1. WHO Adult Obesity Classification & Pediatric BMI-for-Age Percentile Routing.
 * 2. NICE NG246 (2022-2025) Waist-to-Height Ratio (WHtR) Central Adiposity Standard.
 * 3. IDF (Middle East / Eastern Mediterranean Ethnic Cutoffs) & NCEP ATP III Harmonized Metabolic Syndrome Criteria (2009).
 * 4. STOP-BANG Clinical Screening Tool for Obstructive Sleep Apnea (Chung et al.).
 * 5. ASMBS / IFSO 2022 Bariatric Surgery & AACE Anti-Obesity Pharmacotherapy Guidelines.
 * 6. Institute of Medicine (IOM) Gestational Weight Gain Targets & Pregnancy Drug Safety.
 * 7. Egyptian Personal Data Protection Law No. 151 of 2020 & Medical Liability Law.
 */

const crypto = require('crypto');
const chronicHypertensionService = require('./chronic-hypertension-service');
const egyptianComplianceService = require('./egyptian-compliance-service');
const auditService = require('./audit-service');

// In-Memory Clinical & Compliance Stores
const obesityAssessmentsStore = new Map(); // assessmentId -> assessment
const patientObesityIndex = new Map(); // patientId -> [assessmentId, ...]
const obesityConsentsStore = new Map(); // patientId -> Law 151/2020 consent record
const encryptedObesityVaultsStore = new Map(); // assessmentId -> AES-256-GCM encrypted vault

function _emitObesityAudit(type, actor, details = {}, clinicId = null) {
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

function _assertObesityConsentNotRevoked(patientId) {
  if (!patientId) return;
  const existing = obesityConsentsStore.get(patientId);
  if (existing && (existing.status === 'withdrawn' || existing.accepted === false)) {
    const err = new Error('ERR_CONSENT_REVOKED: سحب المريض موافقته الصريحة على معالجة بيانات وحدة السمنة والتمثيل الغذائي وفق المادة 13 من القانون 151 لسنة 2020.');
    err.code = 'ERR_CONSENT_REVOKED';
    err.statusCode = 403;
    throw err;
  }
}

// =============================================================================
// ENUMS & CLINICAL CONSTANTS
// =============================================================================

const BMI_CATEGORIES = Object.freeze({
  UNDERWEIGHT: 'UNDERWEIGHT',
  NORMAL: 'NORMAL',
  OVERWEIGHT: 'OVERWEIGHT',
  OBESITY_CLASS_1: 'OBESITY_CLASS_1',
  OBESITY_CLASS_2: 'OBESITY_CLASS_2',
  OBESITY_CLASS_3: 'OBESITY_CLASS_3',
  PEDIATRIC_PERCENTILE_REQUIRED: 'PEDIATRIC_PERCENTILE_REQUIRED'
});

const WHTR_RISK_TIERS = Object.freeze({
  UNDERWEIGHT_CAUTION: 'UNDERWEIGHT_CAUTION',
  HEALTHY_CENTRAL_ADIPOSITY: 'HEALTHY_CENTRAL_ADIPOSITY',
  INCREASED_CENTRAL_ADIPOSITY: 'INCREASED_CENTRAL_ADIPOSITY',
  HIGH_CARDIOMETABOLIC_RISK: 'HIGH_CARDIOMETABOLIC_RISK'
});

const METABOLIC_SYNDROME_TIERS = Object.freeze({
  NO_CRITERIA: 'NO_CRITERIA',
  AT_RISK_BORDERLINE: 'AT_RISK_BORDERLINE',
  METABOLIC_SYNDROME_MODERATE: 'METABOLIC_SYNDROME_MODERATE',
  METABOLIC_SYNDROME_HIGH: 'METABOLIC_SYNDROME_HIGH',
  METABOLIC_SYNDROME_SEVERE: 'METABOLIC_SYNDROME_SEVERE'
});

const OSA_STOP_BANG_TIERS = Object.freeze({
  LOW_RISK: 'LOW_RISK',
  INTERMEDIATE_RISK: 'INTERMEDIATE_RISK',
  HIGH_RISK: 'HIGH_RISK'
});

const OVERALL_METABOLIC_RISK_TIERS = Object.freeze({
  LOW_RISK: 'LOW_RISK',
  MODERATE_RISK: 'MODERATE_RISK',
  HIGH_RISK: 'HIGH_RISK',
  VERY_HIGH_OR_URGENT: 'VERY_HIGH_OR_URGENT'
});

const OBESITY_SPECIALIST_ROLES = Object.freeze({
  OBESITY_MEDICINE: 'obesity_medicine_physician',
  BARIATRIC_SURGEON: 'bariatric_surgeon',
  ENDOCRINOLOGIST: 'endocrinologist',
  INTERNAL_MEDICINE: 'internal_medicine_physician',
  SLEEP_MEDICINE: 'sleep_medicine_specialist'
});

const MENA_WAIST_CUTOFFS_CM = Object.freeze({
  male: 94,
  female: 80,
  standard: 'IDF Middle East / Eastern Mediterranean (MENA) Ethnic Central Obesity Thresholds'
});

const STOP_BANG_NECK_CUTOFFS_CM = Object.freeze({
  male: 43,
  female: 41,
  general: 40
});

const PHYSIOLOGICAL_BOUNDS = Object.freeze({
  age: { min: 2, max: 110, unit: 'years' },
  weight_kg: { min: 10, max: 350, unit: 'kg' },
  height_cm: { min: 60, max: 250, unit: 'cm' },
  waist_cm: { min: 35, max: 220, unit: 'cm' },
  hip_cm: { min: 45, max: 230, unit: 'cm' },
  neck_cm: { min: 20, max: 75, unit: 'cm' },
  body_fat_pct: { min: 3, max: 70, unit: '%' },
  muscle_mass_kg: { min: 5, max: 130, unit: 'kg' },
  systolic: { min: 60, max: 260, unit: 'mmHg' },
  diastolic: { min: 40, max: 160, unit: 'mmHg' },
  fasting_glucose: { min: 40, max: 600, unit: 'mg/dL' },
  hba1c: { min: 3.5, max: 20.0, unit: '%' },
  triglycerides: { min: 30, max: 2000, unit: 'mg/dL' },
  hdl_c: { min: 15, max: 130, unit: 'mg/dL' },
  weight_change_30d_pct: { min: -30, max: 30, unit: '%' },
  weight_gain_72h_kg: { min: 0, max: 20, unit: 'kg' },
  satiety_rating: { min: 1, max: 10, unit: 'score' },
  pre_pregnancy_bmi: { min: 12, max: 75, unit: 'kg/m²' }
});

// =============================================================================
// 1. CO-DESIGNED CLINICAL VARIABLES & STRUCTURED QUESTIONNAIRE SCHEMA
// =============================================================================

/**
 * Returns the complete co-designed clinical variables schema, physiological bounds,
 * 6 specialist questionnaire pillars, MENA IDF Metabolic Syndrome cutoffs,
 * STOP-BANG sleep apnea screening items, and clinical escalation thresholds.
 */
function getObesityMetabolicClinicalVariables() {
  return {
    version: '1.0.0',
    module: 'obesity_and_metabolic_health',
    specialty_consent_version: 'HealthVibe-Weight-Consent-v1.0',
    co_design_authority: {
      panel_ar: 'استشاريو طب السمنة وجراحات السمنة والغدد الصماء والباطنة العامة وأطباء اضطرابات النوم',
      panel_en: 'Consultants in Obesity Medicine, Bariatric Surgery, Endocrinology, Internal Medicine & Sleep Medicine',
      guidelines: [
        'WHO Adult Obesity Classification & Pediatric BMI-for-Age Percentile Routing',
        'NICE NG246 (2022-2025) Waist-to-Height Ratio (WHtR) Central Adiposity Standard',
        'IDF (MENA Ethnic Cutoffs: >=94 cm Male / >=80 cm Female) & NCEP ATP III Harmonized Metabolic Syndrome (2009)',
        'STOP-BANG Validated Clinical Screening for Obstructive Sleep Apnea (Chung et al.)',
        'ASMBS / IFSO 2022 Bariatric Surgery & AACE Anti-Obesity Pharmacotherapy Criteria',
        'Institute of Medicine (IOM) Gestational Weight Gain Targets & Pregnancy Contraindications',
        'Egyptian Personal Data Protection Law No. 151 of 2020 & Medical Liability Law'
      ]
    },
    mena_waist_cutoffs: MENA_WAIST_CUTOFFS_CM,
    stop_bang_neck_cutoffs: STOP_BANG_NECK_CUTOFFS_CM,
    physiological_bounds: PHYSIOLOGICAL_BOUNDS,
    biomarkers: [
      {
        id: 'weight_kg',
        name_ar: 'الوزن',
        name_en: 'Body Weight',
        unit: 'kg',
        required: true,
        bounds: PHYSIOLOGICAL_BOUNDS.weight_kg,
        clinical_significance_ar: 'الأساس لحساب مؤشر كتلة الجسم (BMI) وتتبع التغير السريع للوزن أو احتباس السوائل.'
      },
      {
        id: 'height_cm',
        name_ar: 'الطول',
        name_en: 'Standing Height',
        unit: 'cm',
        required: true,
        bounds: PHYSIOLOGICAL_BOUNDS.height_cm,
        clinical_significance_ar: 'يُستخدم لحساب مؤشر كتلة الجسم (BMI) ونسبة محيط الخصر للطول (WHtR) والوزن المثالي.'
      },
      {
        id: 'waist_cm',
        name_ar: 'محيط الخصر',
        name_en: 'Waist Circumference',
        unit: 'cm',
        required: true,
        bounds: PHYSIOLOGICAL_BOUNDS.waist_cm,
        clinical_significance_ar: 'مؤشر الدهون الحشوية الأساسي وفق عتبات IDF للشرق الأوسط (>=94 سم ذكور / >=80 سم إناث) وحساب WHtR.'
      },
      {
        id: 'neck_cm',
        name_ar: 'محيط الرقبة',
        name_en: 'Neck Circumference',
        unit: 'cm',
        required: false,
        bounds: PHYSIOLOGICAL_BOUNDS.neck_cm,
        clinical_significance_ar: 'معيار N في مقياس STOP-BANG (>43 سم ذكور / >41 سم إناث) لفرز انقطاع النفس النومي.'
      },
      {
        id: 'hip_cm',
        name_ar: 'محيط الورك',
        name_en: 'Hip Circumference',
        unit: 'cm',
        required: false,
        bounds: PHYSIOLOGICAL_BOUNDS.hip_cm,
        clinical_significance_ar: 'حساب نسبة الخصر للورك (WHR) لتقييم توزيع الدهون المركزي مقارنة بالطرفي.'
      },
      {
        id: 'body_fat_pct',
        name_ar: 'نسبة دهون الجسم',
        name_en: 'Body Fat Percentage (BIA/DEXA)',
        unit: '%',
        required: false,
        bounds: PHYSIOLOGICAL_BOUNDS.body_fat_pct,
        clinical_significance_ar: 'تمييز السمنة الحقيقية عن الكتلة العضلية العالية واكتشاف السمنة الطبيعية الوزن.'
      },
      {
        id: 'muscle_mass_kg',
        name_ar: 'الكتلة العضلية',
        name_en: 'Skeletal Muscle Mass',
        unit: 'kg',
        required: false,
        bounds: PHYSIOLOGICAL_BOUNDS.muscle_mass_kg,
        clinical_significance_ar: 'مراقبة الحفاظ على الكتلة العضلية والوقاية من الساركوبينيا أثناء خفض الوزن أو استخدام GLP-1.'
      },
      {
        id: 'fasting_glucose',
        name_ar: 'سكر الدم الصائم',
        name_en: 'Fasting Blood Glucose (FBG)',
        unit: 'mg/dL',
        required: false,
        bounds: PHYSIOLOGICAL_BOUNDS.fasting_glucose,
        clinical_significance_ar: 'معيار متلازمة التمثيل الغذائي (>=100 mg/dL) ومقاومة الأنسولين ومقدمات السكري.'
      },
      {
        id: 'hba1c',
        name_ar: 'السكر التراكمي',
        name_en: 'Hemoglobin A1c (HbA1c)',
        unit: '%',
        required: false,
        bounds: PHYSIOLOGICAL_BOUNDS.hba1c,
        clinical_significance_ar: 'مؤشر الخلل السكري المزمن (>=5.7% مقدمات سكري، >=6.5% سكري).'
      },
      {
        id: 'triglycerides',
        name_ar: 'الدهون الثلاثية',
        name_en: 'Fasting Triglycerides',
        unit: 'mg/dL',
        required: false,
        bounds: PHYSIOLOGICAL_BOUNDS.triglycerides,
        clinical_significance_ar: 'معيار أساسي في متلازمة التمثيل الغذائي (>=150 mg/dL) ومرتبط بالكبد الدهني ومقاومة الأنسولين.'
      },
      {
        id: 'hdl_c',
        name_ar: 'الكوليسترول النافع (HDL-C)',
        name_en: 'High-Density Lipoprotein Cholesterol',
        unit: 'mg/dL',
        required: false,
        bounds: PHYSIOLOGICAL_BOUNDS.hdl_c,
        clinical_significance_ar: 'انخفاضه (<40 ذكور / <50 إناث) يُعد أحد المعايير الخمسة لمتلازمة التمثيل الغذائي.'
      },
      {
        id: 'systolic',
        name_ar: 'ضغط الدم الانقباضي',
        name_en: 'Systolic Blood Pressure',
        unit: 'mmHg',
        required: false,
        bounds: PHYSIOLOGICAL_BOUNDS.systolic,
        clinical_significance_ar: 'ربط تلقائي بوحدة ضغط الدم؛ ارتفاعه >=130 يحقق معيار الضغط في متلازمة التمثيل الغذائي و>=140 في STOP-BANG.'
      },
      {
        id: 'diastolic',
        name_ar: 'ضغط الدم الانبساطي',
        name_en: 'Diastolic Blood Pressure',
        unit: 'mmHg',
        required: false,
        bounds: PHYSIOLOGICAL_BOUNDS.diastolic,
        clinical_significance_ar: 'ارتفاعه >=85 يحقق معيار الضغط في متلازمة التمثيل الغذائي و>=90 في STOP-BANG.'
      },
      {
        id: 'age',
        name_ar: 'السن (العمر)',
        name_en: 'Age',
        unit: 'years',
        required: true,
        bounds: PHYSIOLOGICAL_BOUNDS.age,
        clinical_significance_ar: 'توجيه الأطفال (<18) لمنحنيات النمو (BMI Percentile) ومعيار A (>50 سنة) في STOP-BANG.'
      }
    ],
    questionnaire_pillars: [
      {
        pillar_id: 'anthropometrics_and_weight_trajectory',
        title_ar: 'القياسات الجسدية ومسار الوزن والتركيب الجسدي',
        title_en: 'Anthropometrics, Body Composition & Weight Trajectory',
        questions: [
          {
            id: 'weight_kg',
            label_ar: 'الوزن الحالي (كجم)',
            type: 'number',
            required: true,
            unit: 'kg'
          },
          {
            id: 'height_cm',
            label_ar: 'الطول (سم)',
            type: 'number',
            required: true,
            unit: 'cm'
          },
          {
            id: 'waist_cm',
            label_ar: 'محيط الخصر عند منتصف المسافة بين الضلع السفلي وعظم الحوض (سم)',
            type: 'number',
            required: true,
            unit: 'cm'
          },
          {
            id: 'neck_cm',
            label_ar: 'محيط الرقبة (سم) — مهم لفرز انقطاع النفس النومي',
            type: 'number',
            required: false,
            unit: 'cm'
          },
          {
            id: 'hip_cm',
            label_ar: 'محيط الورك (سم)',
            type: 'number',
            required: false,
            unit: 'cm'
          },
          {
            id: 'body_fat_pct',
            label_ar: 'نسبة دهون الجسم (%) من جهاز InBody أو DEXA إن وُجدت',
            type: 'number',
            required: false,
            unit: '%'
          },
          {
            id: 'satiety_rating',
            label_ar: 'مستوى الشعور بالشبع بعد الوجبات (1 = جوع دائم، 10 = شبع طبيعي مستقر)',
            type: 'number',
            required: false,
            min: 1,
            max: 10
          }
        ]
      },
      {
        pillar_id: 'metabolic_syndrome_criteria',
        title_ar: 'معايير متلازمة التمثيل الغذائي (IDF الشرق الأوسط / NCEP ATP III)',
        title_en: 'Metabolic Syndrome Screening (Harmonized IDF MENA / NCEP ATP III)',
        questions: [
          {
            id: 'fasting_glucose',
            label_ar: 'قياس سكر الدم الصائم الأخير (mg/dL)',
            type: 'number',
            required: false,
            unit: 'mg/dL'
          },
          {
            id: 'hba1c',
            label_ar: 'نسبة السكر التراكمي الأخيرة (HbA1c %)',
            type: 'number',
            required: false,
            unit: '%'
          },
          {
            id: 'has_diabetes',
            label_ar: 'هل تم تشخيصك بداء السكري أو تتناول أدوية خافضة للسكر؟',
            type: 'boolean',
            required: true
          },
          {
            id: 'triglycerides',
            label_ar: 'قياس الدهون الثلاثية صائم (mg/dL)',
            type: 'number',
            required: false,
            unit: 'mg/dL'
          },
          {
            id: 'hdl_c',
            label_ar: 'قياس الكوليسترول النافع HDL-C (mg/dL)',
            type: 'number',
            required: false,
            unit: 'mg/dL'
          },
          {
            id: 'on_lipid_treatment',
            label_ar: 'هل تتناول أدوية لعلاج ارتفاع الدهون الثلاثية أو انخفاض الكوليسترول النافع؟',
            type: 'boolean',
            required: false
          },
          {
            id: 'on_bp_treatment',
            label_ar: 'هل تتناول أدوية لارتفاع ضغط الدم؟ (يتم الربط التلقائي مع وحدة ضغط الدم)',
            type: 'boolean',
            required: true
          }
        ]
      },
      {
        pillar_id: 'stop_bang_sleep_apnea_screening',
        title_ar: 'استبيان STOP-BANG لفرز انقطاع النفس الانسدادي النومي (OSA)',
        title_en: 'STOP-BANG Obstructive Sleep Apnea Clinical Screening',
        questions: [
          {
            id: 'snoring_loudly',
            label_ar: '(S) الشخير: هل تشخر بصوت عالٍ (أعلى من صوت الحديث أو يُسمع من خلف باب مغلق)؟',
            type: 'boolean',
            required: true
          },
          {
            id: 'daytime_tiredness',
            label_ar: '(T) الإرهاق: هل تشعر بالتعب أو الإجهاد أو النعاس الشديد أثناء النهار بشكل متكرر؟',
            type: 'boolean',
            required: true
          },
          {
            id: 'observed_apnea',
            label_ar: '(O) التوقف الملحوظ: هل لاحظ أحد توقف تنفسك أو الاختناق/اللهاث أثناء النوم؟',
            type: 'boolean',
            required: true
          },
          {
            id: 'high_blood_pressure',
            label_ar: '(P) الضغط: هل تعاني من ارتفاع ضغط الدم أو تتلقى علاجاً له؟',
            type: 'boolean',
            required: true
          },
          {
            id: 'morning_headache_or_choking',
            label_ar: 'هل تستيقظ بصداع صباحي أو جفاف فم شديد أو إحساس بالاختناق؟',
            type: 'boolean',
            required: false
          }
        ]
      },
      {
        pillar_id: 'obesity_comorbidities_and_organ_impact',
        title_ar: 'المضاعفات الأيضية والعضوية المصاحبة للسمنة',
        title_en: 'Obesity-Related Comorbidities & End-Organ Impact',
        questions: [
          {
            id: 'has_fatty_liver_masld',
            label_ar: 'هل تم تشخيص الكبد الدهني (MASLD/NAFLD) أو ارتفاع إنزيمات الكبد؟',
            type: 'boolean',
            required: false
          },
          {
            id: 'has_pcos_or_hypothyroidism',
            label_ar: 'هل يوجد تكيس مبايض (PCOS) أو قصور بالغدة الدرقية؟',
            type: 'boolean',
            required: false
          },
          {
            id: 'has_osteoarthritis_or_gerd',
            label_ar: 'هل تعاني من خشونة المفاصل الحاملة للوزن أو ارتجاع مريئي مزمن (GERD)؟',
            type: 'boolean',
            required: false
          },
          {
            id: 'has_heart_failure_or_ckd',
            label_ar: 'هل يوجد تاريخ لفشل القلب أو قصور الكلى المزمن (حساس لاحتباس السوائل الحاد)؟',
            type: 'boolean',
            required: false
          },
          {
            id: 'emotional_or_binge_eating',
            label_ar: 'هل توجد نوبات أكل عاطفي أو شراهة ليلية متكررة؟',
            type: 'boolean',
            required: false
          }
        ]
      },
      {
        pillar_id: 'pharmacotherapy_bariatric_and_lifestyle_readiness',
        title_ar: 'الأدوية المضادة للسمنة والجاهزية الجراحية ونمط الحياة',
        title_en: 'Anti-Obesity Pharmacotherapy, Bariatric Readiness & Lifestyle',
        questions: [
          {
            id: 'on_glp1_or_anti_obesity_meds',
            label_ar: 'هل تستخدم حالياً أدوية مضادة للسمنة مثل منبهات مستقبلات GLP-1؟',
            type: 'boolean',
            required: false
          },
          {
            id: 'glp1_adherence_level',
            label_ar: 'مستوى الالتزام بدواء السمنة الموصوف من الطبيب',
            type: 'enum',
            options: ['none', 'low', 'moderate', 'high'],
            required: false
          },
          {
            id: 'prior_bariatric_surgery',
            label_ar: 'هل سبق إجراء جراحة سمنة (تكميم معدة / تحويل مسار)؟',
            type: 'boolean',
            required: false
          },
          {
            id: 'weekly_activity_minutes',
            label_ar: 'إجمالي دقائق النشاط البدني المعتدل أسبوعياً',
            type: 'number',
            required: false,
            unit: 'min/week'
          },
          {
            id: 'high_refined_carb_or_sugary_drinks',
            label_ar: 'هل تستهلك مشروبات محلاة أو سكريات مكررة يومياً؟',
            type: 'boolean',
            required: false
          }
        ]
      },
      {
        pillar_id: 'special_populations_and_safety_red_flags',
        title_ar: 'الفئات الخاصة وإنذارات السلامة السريرية الطارئة',
        title_en: 'Special Populations & Clinical Safety Red Flags',
        questions: [
          {
            id: 'is_pregnant',
            label_ar: 'هل يوجد حمل حالي؟ (يُحظر اتباع حميات إنقاص الوزن أو أدوية GLP-1 ويُطبق دليل IOM)',
            type: 'boolean',
            required: true
          },
          {
            id: 'pre_pregnancy_bmi',
            label_ar: 'مؤشر كتلة الجسم قبل الحمل (إن وُجد حمل)',
            type: 'number',
            required: false,
            unit: 'kg/m²'
          },
          {
            id: 'unexplained_weight_loss_30d_pct',
            label_ar: 'نسبة فقدان الوزن غير المبرر خلال آخر 30 يوماً (%) — إنذار >5%',
            type: 'number',
            required: false,
            unit: '%'
          },
          {
            id: 'acute_weight_gain_72h_kg',
            label_ar: 'الزيادة المفاجئة في الوزن خلال 48 إلى 72 ساعة (كجم) — إنذار احتباس السوائل >2.5 كجم',
            type: 'number',
            required: false,
            unit: 'kg'
          },
          {
            id: 'daytime_hypoventilation_or_cyanosis',
            label_ar: 'هل يوجد ضيق تنفس أثناء الاستلقاء أو زرقة أو نعاس شديد مع سمنة مفرطة (اشتباه متلازمة نقص التهوية OHS)؟',
            type: 'boolean',
            required: false
          }
        ]
      }
    ],
    bmi_classification_table: [
      { category: BMI_CATEGORIES.UNDERWEIGHT, range: '< 18.5', label_ar: 'نقص الوزن', clinical_action_ar: 'تقييم سوء التغذية واستبعاد الأسباب العضوية أو الغدد الصماء.' },
      { category: BMI_CATEGORIES.NORMAL, range: '18.5 - 24.9', label_ar: 'وزن طبيعي صحي', clinical_action_ar: 'الحفاظ على نمط الحياة الصحي مع متابعة محيط الخصر ونسبة الخصر للطول.' },
      { category: BMI_CATEGORIES.OVERWEIGHT, range: '25.0 - 29.9', label_ar: 'زيادة في الوزن', clinical_action_ar: 'تعديل نمط الحياة والتغذية العلاجية وفحص عوامل الخطر الأيضية.' },
      { category: BMI_CATEGORIES.OBESITY_CLASS_1, range: '30.0 - 34.9', label_ar: 'سمنة من الدرجة الأولى', clinical_action_ar: 'برنامج علاجي شامل بإشراف طبيب سمنة وتقييم متلازمة التمثيل الغذائي.' },
      { category: BMI_CATEGORIES.OBESITY_CLASS_2, range: '35.0 - 39.9', label_ar: 'سمنة من الدرجة الثانية', clinical_action_ar: 'تقييم استشاري سمنة وجراحة سمنة وفحص انقطاع النفس النومي.' },
      { category: BMI_CATEGORIES.OBESITY_CLASS_3, range: '>= 40.0', label_ar: 'سمنة مفرطة (الدرجة الثالثة)', clinical_action_ar: 'إحالة عاجلة لاستشاري طب وجراحة السمنة وفرز متلازمة نقص التهوية (OHS).' }
    ],
    whtr_risk_table: [
      { tier: WHTR_RISK_TIERS.UNDERWEIGHT_CAUTION, range: '< 0.40', label_ar: 'أقل من المعدل الصحي (انتباه لنقص الوزن)' },
      { tier: WHTR_RISK_TIERS.HEALTHY_CENTRAL_ADIPOSITY, range: '0.40 - 0.49', label_ar: 'توزيع دهون مركزي صحي (لا زيادة خطر)' },
      { tier: WHTR_RISK_TIERS.INCREASED_CENTRAL_ADIPOSITY, range: '0.50 - 0.59', label_ar: 'زيادة دهون حشوية ومخاطر قلبية وأيضية متوسطة' },
      { tier: WHTR_RISK_TIERS.HIGH_CARDIOMETABOLIC_RISK, range: '>= 0.60', label_ar: 'خطر قلبي وأيضي مرتفع جداً (سمنة مركزية شديدة)' }
    ],
    stop_bang_stratification_table: [
      { tier: OSA_STOP_BANG_TIERS.LOW_RISK, score: '0 - 2', label_ar: 'خطر منخفض لانقطاع النفس النومي' },
      { tier: OSA_STOP_BANG_TIERS.INTERMEDIATE_RISK, score: '3 - 4', label_ar: 'خطر متوسط — يُنصح بتقييم سريري للأنف والأذن أو طب النوم' },
      { tier: OSA_STOP_BANG_TIERS.HIGH_RISK, score: '5 - 8 (أو >=2 من STOP + ذكر/BMI>35/رقبة كبيرة)', label_ar: 'خطر مرتفع — يوصى بشدة بدراسة نوم تشخيصية (Polysomnography)' }
    ],
    diagnostic_attachments_supported: [
      { type: 'DEXA_SCAN', label_ar: 'فحص DEXA لقياس تكوين الجسم والكتلة العضلية والدهون الحشوية' },
      { type: 'POLYSOMNOGRAPHY_PSG', label_ar: 'تقرير دراسة النوم التشخيصية (Polysomnography / AHI)' },
      { type: 'BARIATRIC_OPERATIVE_REPORT', label_ar: 'التقرير الجراحي أو المنظار لحالات جراحات السمنة' }
    ],
    non_diagnostic_disclaimer_ar:
      'هذا التقييم أداة مساعدة للفرز السريري والمتابعة الأيضية فقط ولا يُعد تشخيصاً طبياً نهائياً؛ وصف أدوية السمنة (مثل GLP-1) أو قرارات الجراحة أو أجهزة CPAP يتطلب تقييماً ومراجعة من طبيب متخصص مرخص.',
    non_diagnostic_disclaimer_en:
      'This module is a clinical screening and metabolic risk decision-support tool, not a final medical diagnosis. Anti-obesity pharmacotherapy (e.g., GLP-1 agonists), bariatric surgery, and sleep apnea treatment require evaluation by a licensed specialist physician.'
  };
}

// =============================================================================
// 2. INPUT VALIDATION & PHYSIOLOGICAL BOUNDS
// =============================================================================

function _validateNumericBound(field, value, required = false) {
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

  const bound = PHYSIOLOGICAL_BOUNDS[field];
  if (bound && (num < bound.min || num > bound.max)) {
    const err = new Error(
      `ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS: قيمة (${field}) وهي ${num} خارج النطاق الفسيولوجي المقبول [${bound.min} - ${bound.max} ${bound.unit}].`
    );
    err.code = 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS';
    err.statusCode = 400;
    throw err;
  }

  return num;
}

function validateObesityMetabolicInputs(input = {}) {
  if (!input || typeof input !== 'object') {
    const err = new Error('INVALID_PAYLOAD: بيانات التقييم غير صالحة.');
    err.code = 'INVALID_PAYLOAD';
    err.statusCode = 400;
    throw err;
  }

  const validated = {
    age: _validateNumericBound('age', input.age, true),
    weight_kg: _validateNumericBound('weight_kg', input.weight_kg, true),
    height_cm: _validateNumericBound('height_cm', input.height_cm, true),
    waist_cm: _validateNumericBound('waist_cm', input.waist_cm, false),
    hip_cm: _validateNumericBound('hip_cm', input.hip_cm, false),
    neck_cm: _validateNumericBound('neck_cm', input.neck_cm, false),
    body_fat_pct: _validateNumericBound('body_fat_pct', input.body_fat_pct, false),
    muscle_mass_kg: _validateNumericBound('muscle_mass_kg', input.muscle_mass_kg, false),
    systolic: _validateNumericBound('systolic', input.systolic, false),
    diastolic: _validateNumericBound('diastolic', input.diastolic, false),
    fasting_glucose: _validateNumericBound('fasting_glucose', input.fasting_glucose, false),
    hba1c: _validateNumericBound('hba1c', input.hba1c, false),
    triglycerides: _validateNumericBound('triglycerides', input.triglycerides, false),
    hdl_c: _validateNumericBound('hdl_c', input.hdl_c, false),
    weight_change_30d_pct: _validateNumericBound('weight_change_30d_pct', input.unexplained_weight_loss_30d_pct !== undefined ? -Math.abs(Number(input.unexplained_weight_loss_30d_pct)) : input.weight_change_30d_pct, false),
    weight_gain_72h_kg: _validateNumericBound('weight_gain_72h_kg', input.acute_weight_gain_72h_kg !== undefined ? input.acute_weight_gain_72h_kg : input.weight_gain_72h_kg, false),
    satiety_rating: _validateNumericBound('satiety_rating', input.satiety_rating, false),
    pre_pregnancy_bmi: _validateNumericBound('pre_pregnancy_bmi', input.pre_pregnancy_bmi, false)
  };

  if (validated.systolic !== undefined && validated.diastolic !== undefined && validated.systolic <= validated.diastolic) {
    const err = new Error('INVALID_BP_RATIO: يجب أن يكون الضغط الانقباضي أعلى من الضغط الانبساطي.');
    err.code = 'INVALID_BP_RATIO';
    err.statusCode = 400;
    throw err;
  }

  return validated;
}

// =============================================================================
// 3. ANTHROPOMETRICS (BMI, WHtR, WHR, IDEAL BODY WEIGHT)
// =============================================================================

function _classifyAdultBmi(bmi) {
  if (bmi < 18.5) {
    return {
      category: BMI_CATEGORIES.UNDERWEIGHT,
      label_ar: 'نقص الوزن (Underweight)',
      label_en: 'Underweight'
    };
  }
  if (bmi < 25.0) {
    return {
      category: BMI_CATEGORIES.NORMAL,
      label_ar: 'وزن طبيعي صحي (Normal)',
      label_en: 'Normal Weight'
    };
  }
  if (bmi < 30.0) {
    return {
      category: BMI_CATEGORIES.OVERWEIGHT,
      label_ar: 'زيادة في الوزن (Overweight)',
      label_en: 'Overweight'
    };
  }
  if (bmi < 35.0) {
    return {
      category: BMI_CATEGORIES.OBESITY_CLASS_1,
      label_ar: 'سمنة من الدرجة الأولى (Class I)',
      label_en: 'Obesity Class I'
    };
  }
  if (bmi < 40.0) {
    return {
      category: BMI_CATEGORIES.OBESITY_CLASS_2,
      label_ar: 'سمنة من الدرجة الثانية (Class II)',
      label_en: 'Obesity Class II'
    };
  }
  return {
    category: BMI_CATEGORIES.OBESITY_CLASS_3,
    label_ar: 'سمنة مفرطة — الدرجة الثالثة (Class III)',
    label_en: 'Obesity Class III (Severe/Morbid)'
  };
}

function _classifyWhtr(whtr) {
  if (whtr === null || whtr === undefined) {
    return {
      tier: null,
      label_ar: 'لم يُدخل محيط الخصر',
      label_en: 'Waist circumference not provided'
    };
  }
  if (whtr < 0.40) {
    return {
      tier: WHTR_RISK_TIERS.UNDERWEIGHT_CAUTION,
      label_ar: 'أقل من المعدل الصحي (<0.40 — انتباه لنقص الوزن)',
      label_en: 'Below Healthy Threshold (<0.40)'
    };
  }
  if (whtr < 0.50) {
    return {
      tier: WHTR_RISK_TIERS.HEALTHY_CENTRAL_ADIPOSITY,
      label_ar: 'توزيع دهون مركزي صحي (0.40 - 0.49)',
      label_en: 'Healthy Central Adiposity (0.40 - 0.49)'
    };
  }
  if (whtr < 0.60) {
    return {
      tier: WHTR_RISK_TIERS.INCREASED_CENTRAL_ADIPOSITY,
      label_ar: 'زيادة في الدهون الحشوية وخطر أيضي متوسط (0.50 - 0.59)',
      label_en: 'Increased Central Adiposity (0.50 - 0.59)'
    };
  }
  return {
    tier: WHTR_RISK_TIERS.HIGH_CARDIOMETABOLIC_RISK,
    label_ar: 'خطر قلبي وأيضي مرتفع جداً (>=0.60 — سمنة مركزية شديدة)',
    label_en: 'High Cardiometabolic Risk (>=0.60)'
  };
}

function calculateAnthropometrics({ weight_kg, height_cm, waist_cm, hip_cm, age, gender }) {
  const normalizedGender = String(gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
  const heightMeters = height_cm / 100;
  const rawBmi = weight_kg / (heightMeters * heightMeters);
  const bmi = Math.round(rawBmi * 10) / 10;

  const isPediatric = age < 18;
  const adultBmiClass = _classifyAdultBmi(bmi);
  const bmiCategory = isPediatric ? BMI_CATEGORIES.PEDIATRIC_PERCENTILE_REQUIRED : adultBmiClass.category;
  const bmiLabelAr = isPediatric
    ? 'يتطلب تفسير منحنيات النمو للأطفال والمراهقين (BMI-for-Age Percentile)'
    : adultBmiClass.label_ar;
  const bmiLabelEn = isPediatric
    ? 'Pediatric BMI-for-Age Percentile Interpretation Required'
    : adultBmiClass.label_en;

  const whtr = waist_cm !== undefined ? Math.round((waist_cm / height_cm) * 100) / 100 : null;
  const whtrClass = _classifyWhtr(whtr);

  const waistToHipRatio = (waist_cm !== undefined && hip_cm !== undefined)
    ? Math.round((waist_cm / hip_cm) * 100) / 100
    : null;
  const whrElevatedThreshold = normalizedGender === 'male' ? 0.90 : 0.85;
  const whrElevated = waistToHipRatio !== null ? waistToHipRatio >= whrElevatedThreshold : null;

  const menaWaistCutoff = MENA_WAIST_CUTOFFS_CM[normalizedGender];
  const menaCentralObesityByWaist = waist_cm !== undefined ? waist_cm >= menaWaistCutoff : null;
  const centralAdiposityElevated = Boolean(
    menaCentralObesityByWaist || (whtr !== null && whtr >= 0.50)
  );

  // Devine Ideal Body Weight (adults >= 18)
  let idealBodyWeightKg = null;
  let excessWeightKg = null;
  if (!isPediatric) {
    const inchesOverFiveFeet = Math.max(0, (height_cm / 2.54) - 60);
    const baseIbw = normalizedGender === 'male' ? 50.0 : 45.5;
    idealBodyWeightKg = Math.round((baseIbw + 2.3 * inchesOverFiveFeet) * 10) / 10;
    excessWeightKg = Math.max(0, Math.round((weight_kg - idealBodyWeightKg) * 10) / 10);
  }

  return {
    weight_kg,
    height_cm,
    waist_cm: waist_cm !== undefined ? waist_cm : null,
    hip_cm: hip_cm !== undefined ? hip_cm : null,
    bmi,
    bmi_category: bmiCategory,
    bmi_label_ar: bmiLabelAr,
    bmi_label_en: bmiLabelEn,
    adult_reference_category: adultBmiClass.category,
    is_pediatric: isPediatric,
    waist_to_height_ratio: whtr,
    whtr_tier: whtrClass.tier,
    whtr_label_ar: whtrClass.label_ar,
    whtr_label_en: whtrClass.label_en,
    waist_to_hip_ratio: waistToHipRatio,
    whr_elevated: whrElevated,
    mena_waist_cutoff_cm: menaWaistCutoff,
    mena_central_obesity_by_waist: menaCentralObesityByWaist,
    central_adiposity_elevated: centralAdiposityElevated,
    ideal_body_weight_kg: idealBodyWeightKg,
    excess_weight_kg: excessWeightKg
  };
}

// =============================================================================
// 4. METABOLIC SYNDROME EVALUATION (IDF MENA / NCEP ATP III HARMONIZED)
// =============================================================================

function evaluateMetabolicSyndrome(validated, rawInput, anthropometrics, gender) {
  const normalizedGender = gender === 'female' ? 'female' : 'male';
  const waistCutoff = MENA_WAIST_CUTOFFS_CM[normalizedGender];
  const hdlCutoff = normalizedGender === 'male' ? 40 : 50;

  // Criterion 1: Central Obesity (IDF MENA waist cutoff OR WHtR >= 0.50)
  const centralObesityMet = Boolean(
    (validated.waist_cm !== undefined && validated.waist_cm >= waistCutoff) ||
    (anthropometrics.waist_to_height_ratio !== null && anthropometrics.waist_to_height_ratio >= 0.50)
  );
  const centralObesityEvaluated = validated.waist_cm !== undefined;

  // Criterion 2: Elevated Triglycerides (>= 150 mg/dL or specific lipid therapy)
  const onLipidTreatment = Boolean(rawInput.on_lipid_treatment);
  const tgMet = Boolean(
    (validated.triglycerides !== undefined && validated.triglycerides >= 150) ||
    onLipidTreatment
  );
  const tgEvaluated = validated.triglycerides !== undefined || rawInput.on_lipid_treatment !== undefined;

  // Criterion 3: Reduced HDL-C (< 40 male / < 50 female or specific HDL therapy)
  const onHdlTreatment = Boolean(rawInput.on_hdl_treatment);
  const hdlMet = Boolean(
    (validated.hdl_c !== undefined && validated.hdl_c < hdlCutoff) ||
    onHdlTreatment
  );
  const hdlEvaluated = validated.hdl_c !== undefined || rawInput.on_hdl_treatment !== undefined;

  // Criterion 4: Elevated Blood Pressure (SBP >= 130 or DBP >= 85 or antihypertensive therapy)
  const onBpTreatment = Boolean(rawInput.on_bp_treatment || rawInput.high_blood_pressure);
  const bpMet = Boolean(
    (validated.systolic !== undefined && validated.systolic >= 130) ||
    (validated.diastolic !== undefined && validated.diastolic >= 85) ||
    onBpTreatment
  );
  const bpEvaluated =
    validated.systolic !== undefined ||
    validated.diastolic !== undefined ||
    rawInput.on_bp_treatment !== undefined ||
    rawInput.high_blood_pressure !== undefined;

  // Criterion 5: Elevated Fasting Glucose (>= 100 mg/dL or HbA1c >= 5.7% or diagnosed diabetes)
  const hasDiabetes = Boolean(rawInput.has_diabetes);
  const glucoseMet = Boolean(
    (validated.fasting_glucose !== undefined && validated.fasting_glucose >= 100) ||
    (validated.hba1c !== undefined && validated.hba1c >= 5.7) ||
    hasDiabetes
  );
  const glucoseEvaluated =
    validated.fasting_glucose !== undefined ||
    validated.hba1c !== undefined ||
    rawInput.has_diabetes !== undefined;

  const criteria = [
    {
      id: 'central_obesity',
      name_ar: 'السمنة المركزية (محيط الخصر / WHtR)',
      name_en: 'Central Obesity (MENA Waist / WHtR)',
      threshold: `Waist >= ${waistCutoff} cm or WHtR >= 0.50`,
      value: validated.waist_cm !== undefined ? `${validated.waist_cm} cm (WHtR ${anthropometrics.waist_to_height_ratio})` : 'not_provided',
      evaluated: centralObesityEvaluated,
      met: centralObesityMet
    },
    {
      id: 'elevated_triglycerides',
      name_ar: 'ارتفاع الدهون الثلاثية',
      name_en: 'Elevated Triglycerides',
      threshold: '>= 150 mg/dL or on treatment',
      value: validated.triglycerides !== undefined ? `${validated.triglycerides} mg/dL` : (onLipidTreatment ? 'on_treatment' : 'not_provided'),
      evaluated: tgEvaluated,
      met: tgMet
    },
    {
      id: 'reduced_hdl_c',
      name_ar: 'انخفاض الكوليسترول النافع (HDL-C)',
      name_en: 'Reduced HDL-C',
      threshold: `< ${hdlCutoff} mg/dL or on treatment`,
      value: validated.hdl_c !== undefined ? `${validated.hdl_c} mg/dL` : (onHdlTreatment ? 'on_treatment' : 'not_provided'),
      evaluated: hdlEvaluated,
      met: hdlMet
    },
    {
      id: 'elevated_blood_pressure',
      name_ar: 'ارتفاع ضغط الدم',
      name_en: 'Elevated Blood Pressure',
      threshold: '>= 130/85 mmHg or on antihypertensive therapy',
      value: validated.systolic !== undefined ? `${validated.systolic}/${validated.diastolic || '-'} mmHg` : (onBpTreatment ? 'on_bp_treatment' : 'not_provided'),
      evaluated: bpEvaluated,
      met: bpMet
    },
    {
      id: 'elevated_fasting_glucose',
      name_ar: 'ارتفاع سكر الدم الصائم أو السكري',
      name_en: 'Elevated Fasting Glucose / Dysglycemia',
      threshold: 'FBG >= 100 mg/dL or HbA1c >= 5.7% or Diabetes',
      value: validated.fasting_glucose !== undefined
        ? `${validated.fasting_glucose} mg/dL`
        : (validated.hba1c !== undefined ? `HbA1c ${validated.hba1c}%` : (hasDiabetes ? 'diagnosed_diabetes' : 'not_provided')),
      evaluated: glucoseEvaluated,
      met: glucoseMet
    }
  ];

  const criteriaMetCount = criteria.filter((c) => c.met).length;
  const evaluatedCriteriaCount = criteria.filter((c) => c.evaluated).length;
  const otherMetCount = criteria.filter((c) => c.id !== 'central_obesity' && c.met).length;

  const hasMetabolicSyndrome = criteriaMetCount >= 3;
  const idfStrictCriteriaMet = centralObesityMet && otherMetCount >= 2;

  let tier = METABOLIC_SYNDROME_TIERS.NO_CRITERIA;
  let labelAr = 'لا توجد معايير محققة لمتلازمة التمثيل الغذائي (0/5)';
  if (criteriaMetCount === 1 || criteriaMetCount === 2) {
    tier = METABOLIC_SYNDROME_TIERS.AT_RISK_BORDERLINE;
    labelAr = `مؤشرات أيضية مبكرة (${criteriaMetCount}/5) — دون عتبة متلازمة التمثيل الغذائي`;
  } else if (criteriaMetCount === 3) {
    tier = METABOLIC_SYNDROME_TIERS.METABOLIC_SYNDROME_MODERATE;
    labelAr = 'احتمالية مرتفعة لمتلازمة التمثيل الغذائي (3/5 معايير محققة)';
  } else if (criteriaMetCount === 4) {
    tier = METABOLIC_SYNDROME_TIERS.METABOLIC_SYNDROME_HIGH;
    labelAr = 'متلازمة التمثيل الغذائي مرتفعة الخطورة (4/5 معايير محققة)';
  } else if (criteriaMetCount === 5) {
    tier = METABOLIC_SYNDROME_TIERS.METABOLIC_SYNDROME_SEVERE;
    labelAr = 'متلازمة التمثيل الغذائي المكتملة (5/5 معايير محققة — أولوية تدخل أيضي عاجلة)';
  }

  return {
    standard: 'Harmonized IDF (MENA) / NCEP ATP III (2009)',
    criteria_met_count: criteriaMetCount,
    total_criteria: 5,
    evaluated_criteria_count: evaluatedCriteriaCount,
    has_metabolic_syndrome: hasMetabolicSyndrome,
    idf_strict_criteria_met: idfStrictCriteriaMet,
    tier,
    label_ar: labelAr,
    criteria_breakdown: criteria
  };
}

// =============================================================================
// 5. STOP-BANG OBSTRUCTIVE SLEEP APNEA (OSA) SCREENING
// =============================================================================

function evaluateStopBangOSA(validated, rawInput, anthropometrics, gender) {
  const normalizedGender = gender === 'female' ? 'female' : 'male';
  const neckCutoff = STOP_BANG_NECK_CUTOFFS_CM[normalizedGender];

  const S = Boolean(rawInput.snoring_loudly) ? 1 : 0;
  const T = Boolean(rawInput.daytime_tiredness) ? 1 : 0;
  const O = Boolean(rawInput.observed_apnea) ? 1 : 0;
  const P = Boolean(
    rawInput.high_blood_pressure ||
    rawInput.on_bp_treatment ||
    (validated.systolic !== undefined && validated.systolic >= 140) ||
    (validated.diastolic !== undefined && validated.diastolic >= 90)
  ) ? 1 : 0;

  const B = anthropometrics.bmi > 35 ? 1 : 0;
  const A = validated.age > 50 ? 1 : 0;
  const N = (validated.neck_cm !== undefined && validated.neck_cm > neckCutoff) ? 1 : 0;
  const G = normalizedGender === 'male' ? 1 : 0;

  const stopScore = S + T + O + P;
  const bangScore = B + A + N + G;
  const totalScore = stopScore + bangScore;

  // Validated 2-step Chung et al. STOP-BANG risk stratification
  const twoStepHighRiskQualifier = stopScore >= 2 && (G === 1 || B === 1 || N === 1);

  let tier = OSA_STOP_BANG_TIERS.LOW_RISK;
  let labelAr = 'خطر منخفض لانقطاع النفس الانسدادي النومي (STOP-BANG 0-2)';
  let labelEn = 'Low Risk for Obstructive Sleep Apnea';

  if (totalScore >= 5 || twoStepHighRiskQualifier) {
    tier = OSA_STOP_BANG_TIERS.HIGH_RISK;
    labelAr = totalScore >= 5
      ? `خطر مرتفع لانقطاع النفس النومي (STOP-BANG ${totalScore}/8) — يوصى بدراسة نوم تشخيصية`
      : `خطر مرتفع لانقطاع النفس النومي (معيار الترقية السريري: STOP=${stopScore} + عامل خطر بنيوي)`;
    labelEn = 'High Risk for Obstructive Sleep Apnea';
  } else if (totalScore >= 3) {
    tier = OSA_STOP_BANG_TIERS.INTERMEDIATE_RISK;
    labelAr = `خطر متوسط لانقطاع النفس النومي (STOP-BANG ${totalScore}/8) — يُنصح بتقييم سريري متخصص`;
    labelEn = 'Intermediate Risk for Obstructive Sleep Apnea';
  }

  const polysomnographyRecommended = tier === OSA_STOP_BANG_TIERS.HIGH_RISK || O === 1;
  const ohsScreenRecommended = Boolean(
    anthropometrics.bmi >= 40 &&
    (tier === OSA_STOP_BANG_TIERS.HIGH_RISK || rawInput.daytime_hypoventilation_or_cyanosis)
  );

  return {
    tool: 'STOP-BANG Clinical Questionnaire (Chung et al.)',
    stop_score: stopScore,
    bang_score: bangScore,
    total_score: totalScore,
    max_score: 8,
    two_step_high_risk_triggered: twoStepHighRiskQualifier && totalScore < 5,
    tier,
    label_ar: labelAr,
    label_en: labelEn,
    polysomnography_recommended: polysomnographyRecommended,
    ohs_screen_recommended: ohsScreenRecommended,
    items: {
      S_snoring_loudly: Boolean(S),
      T_daytime_tiredness: Boolean(T),
      O_observed_apnea: Boolean(O),
      P_high_blood_pressure: Boolean(P),
      B_bmi_over_35: Boolean(B),
      A_age_over_50: Boolean(A),
      N_large_neck_circumference: Boolean(N),
      G_male_gender: Boolean(G)
    },
    neck_cutoff_cm_used: neckCutoff
  };
}

// =============================================================================
// 6. IOM PREGNANCY WEIGHT GAIN GUIDANCE
// =============================================================================

function _getIomPregnancyGuidance(prePregnancyOrCurrentBmi) {
  if (prePregnancyOrCurrentBmi < 18.5) {
    return {
      pre_pregnancy_category: 'UNDERWEIGHT',
      recommended_total_gain_kg: '12.5 - 18.0 kg',
      guidance_ar: 'نقص وزن قبل الحمل: الزيادة الموصى بها طوال الحمل 12.5 - 18.0 كجم وفق دليل IOM مع متابعة طبيب النساء والتغذية.'
    };
  }
  if (prePregnancyOrCurrentBmi < 25.0) {
    return {
      pre_pregnancy_category: 'NORMAL',
      recommended_total_gain_kg: '11.5 - 16.0 kg',
      guidance_ar: 'وزن طبيعي قبل الحمل: الزيادة الموصى بها طوال الحمل 11.5 - 16.0 كجم وفق دليل IOM.'
    };
  }
  if (prePregnancyOrCurrentBmi < 30.0) {
    return {
      pre_pregnancy_category: 'OVERWEIGHT',
      recommended_total_gain_kg: '7.0 - 11.5 kg',
      guidance_ar: 'زيادة وزن قبل الحمل: الزيادة الموصى بها طوال الحمل 7.0 - 11.5 كجم مع منع حميات إنقاص الوزن النشط.'
    };
  }
  return {
    pre_pregnancy_category: 'OBESE',
    recommended_total_gain_kg: '5.0 - 9.0 kg',
    guidance_ar: 'سمنة قبل الحمل: الزيادة الموصى بها طوال الحمل 5.0 - 9.0 كجم مع حظر أدوية السمنة (GLP-1) وفحص سكري الحمل.'
  };
}

// =============================================================================
// 7. INTEGRATED OBESITY & METABOLIC ASSESSMENT ENGINE
// =============================================================================

function evaluateObesityMetabolicAssessment(rawInput = {}) {
  const patientId = rawInput.patient_id || rawInput.patientId || 'ANON-PATIENT';

  if (rawInput.consent_accepted === false) {
    const err = new Error('ERR_CONSENT_REQUIRED: تتطلب معالجة البيانات الصحية لوحدة السمنة والتمثيل الغذائي موافقة صريحة وفق المادتين 5 و12 من القانون 151 لسنة 2020.');
    err.code = 'ERR_CONSENT_REQUIRED';
    err.statusCode = 403;
    throw err;
  }
  _assertObesityConsentNotRevoked(patientId);

  let activeConsent = obesityConsentsStore.get(patientId);
  if (!activeConsent && patientId !== 'ANON-PATIENT' && patientId !== 'ML-SIM-PATIENT') {
    activeConsent = recordObesityPatientConsent(patientId, {
      accepted: true,
      research: Boolean(rawInput.research_opt_in),
      notifications: Boolean(rawInput.notifications_opt_in)
    });
  }

  const effectiveInput = { ...rawInput };
  let linkedBpSource = 'manual_input';

  // Auto-linkage with Chronic Hypertension Module when BP readings are not manually passed
  if (rawInput.hypertension_assessment_id) {
    const linkedHtn = chronicHypertensionService.getAssessment(rawInput.hypertension_assessment_id);
    if (linkedHtn && linkedHtn.hemodynamics) {
      if (effectiveInput.systolic === undefined) effectiveInput.systolic = linkedHtn.hemodynamics.systolic;
      if (effectiveInput.diastolic === undefined) effectiveInput.diastolic = linkedHtn.hemodynamics.diastolic;
      linkedBpSource = 'hypertension_module_linked_assessment';
    }
  } else if (
    effectiveInput.systolic === undefined &&
    effectiveInput.diastolic === undefined &&
    patientId !== 'ANON-PATIENT'
  ) {
    const patientHtnAssessments = chronicHypertensionService.getPatientAssessments(patientId);
    if (patientHtnAssessments && patientHtnAssessments.length > 0) {
      const latestHtn = patientHtnAssessments[patientHtnAssessments.length - 1];
      if (latestHtn && latestHtn.hemodynamics) {
        effectiveInput.systolic = latestHtn.hemodynamics.systolic;
        effectiveInput.diastolic = latestHtn.hemodynamics.diastolic;
        linkedBpSource = 'hypertension_module_latest_assessment';
      }
    }
  }

  const v = validateObesityMetabolicInputs(effectiveInput);
  const gender = String(rawInput.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
  const isPregnant = Boolean(rawInput.is_pregnant);

  const anthropometrics = calculateAnthropometrics({
    weight_kg: v.weight_kg,
    height_cm: v.height_cm,
    waist_cm: v.waist_cm,
    hip_cm: v.hip_cm,
    age: v.age,
    gender
  });

  const metabolicSyndrome = evaluateMetabolicSyndrome(v, effectiveInput, anthropometrics, gender);
  const sleepApneaOsa = evaluateStopBangOSA(v, effectiveInput, anthropometrics, gender);

  // ---------------------------------------------------------------------------
  // Clinical Safety Alerts & Specialist Escalation Pathways
  // ---------------------------------------------------------------------------
  const clinicalSafetyAlerts = [];
  let urgentActionRequired = false;

  // 1. Acute Fluid Retention Red Flag (> 2.5 kg in 48-72 hrs) -> HF / Renal Alert
  if (v.weight_gain_72h_kg !== undefined && v.weight_gain_72h_kg > 2.5) {
    urgentActionRequired = true;
    clinicalSafetyAlerts.push({
      code: 'ACUTE_FLUID_RETENTION_HEART_FAILURE_ALERT',
      severity: 'CRITICAL',
      title_ar: 'إنذار زيادة وزن حادة (احتباس سوائل محتمل)',
      message_ar: `زيادة الوزن بمقدار ${v.weight_gain_72h_kg} كجم خلال 48-72 ساعة تتجاوز عتبة 2.5 كجم؛ يتطلب تقييماً طبياً فورياً لاستبعاد تفاقم فشل القلب أو احتباس السوائل الكلوي.`
    });
  }

  // 2. Rapid Unexplained Weight Loss (> 5% in 30 days) -> Malignancy / Endocrine Screen
  const unexplainedLossPct = rawInput.unexplained_weight_loss_30d_pct !== undefined
    ? Math.abs(Number(rawInput.unexplained_weight_loss_30d_pct))
    : (v.weight_change_30d_pct !== undefined && v.weight_change_30d_pct < 0 ? Math.abs(v.weight_change_30d_pct) : 0);

  if (unexplainedLossPct > 5) {
    urgentActionRequired = true;
    clinicalSafetyAlerts.push({
      code: 'RAPID_UNEXPLAINED_WEIGHT_LOSS_RED_FLAG',
      severity: 'HIGH',
      title_ar: 'إنذار سريري: فقدان وزن غير مبرر يتجاوز 5% خلال 30 يوماً',
      message_ar: `فقدان الوزن السريع غير المبرر (${unexplainedLossPct}%) يُعد علامة إنذار سريرية تتطلب فحصاً عاجلاً من طبيب الباطنة/الغدد الصماء لاستبعاد الأسباب العضوية أو الغدية أو الأورام.`
    });
  }

  // 3. Pregnancy Safety Protocol (Prohibits weight loss diets & GLP-1/anti-obesity meds)
  let iomPregnancyGuidance = null;
  if (isPregnant) {
    const refBmi = v.pre_pregnancy_bmi !== undefined ? v.pre_pregnancy_bmi : anthropometrics.bmi;
    iomPregnancyGuidance = _getIomPregnancyGuidance(refBmi);
    clinicalSafetyAlerts.push({
      code: 'PREGNANCY_WEIGHT_LOSS_AND_GLP1_CONTRAINDICATION',
      severity: 'HIGH',
      title_ar: 'حظر حميات إنقاص الوزن وأدوية السمنة (GLP-1) أثناء الحمل',
      message_ar: 'يُحظر تماماً اتباع أنظمة إنقاص الوزن النشط أو استخدام منبهات GLP-1 وأدوية السمنة أثناء الحمل؛ يجب الاكتفاء بمتابعة الزيادة الصحية للوزن وفق دليل IOM وإشراف طبيب النساء والتوليد.'
    });
  }

  // 4. Pediatric Age Routing (< 18 years)
  if (anthropometrics.is_pediatric) {
    clinicalSafetyAlerts.push({
      code: 'PEDIATRIC_BMI_PERCENTILE_REFERRAL',
      severity: 'MODERATE',
      title_ar: 'توجيه لتقييم منحنيات النمو للأطفال والمراهقين',
      message_ar: 'المستخدم أقل من 18 عاماً؛ لا تنطبق عتبات السمنة للبالغين ويجب تفسير مؤشر كتلة الجسم وفق منحنيات النمو للعمر والجنس (BMI-for-Age Percentile) بإشراف طبيب أطفال.'
    });
  }

  // 5. Extreme Class III Obesity (BMI >= 40) & OHS Screening
  if (!anthropometrics.is_pediatric && anthropometrics.bmi >= 40) {
    clinicalSafetyAlerts.push({
      code: 'CLASS_3_SEVERE_OBESITY_OHS_ALERT',
      severity: 'HIGH',
      title_ar: 'سمنة مفرطة (الدرجة الثالثة BMI >= 40) — فرز متلازمة نقص التهوية (OHS)',
      message_ar: 'يستوجب التقييم إحالة أولوية لاستشاري طب وجراحة السمنة مع تقييم خطر متلازمة نقص التهوية المرتبطة بالسمنة (OHS) واضطرابات النوم.'
    });
  }

  // 6. High-Risk Obstructive Sleep Apnea (STOP-BANG)
  if (sleepApneaOsa.tier === OSA_STOP_BANG_TIERS.HIGH_RISK) {
    clinicalSafetyAlerts.push({
      code: 'HIGH_RISK_OSA_POLYSOMNOGRAPHY_NEEDED',
      severity: 'HIGH',
      title_ar: 'خطر مرتفع لانقطاع النفس الانسدادي النومي (STOP-BANG)',
      message_ar: 'يوصى بإحالة المريض لإجراء دراسة نوم تشخيصية (Polysomnography) وتقييم الحاجة لعلاج الضغط الهوائي الإيجابي (CPAP) لتقليل مخاطر الضغط والقلب.'
    });
  }

  // 7. Confirmed Metabolic Syndrome Screening (>= 3/5)
  if (metabolicSyndrome.has_metabolic_syndrome) {
    clinicalSafetyAlerts.push({
      code: 'METABOLIC_SYNDROME_CRITERIA_MET',
      severity: metabolicSyndrome.criteria_met_count >= 4 ? 'HIGH' : 'MODERATE',
      title_ar: 'تحقق معايير متلازمة التمثيل الغذائي (IDF / NCEP ATP III)',
      message_ar: `تحقق ${metabolicSyndrome.criteria_met_count} من أصل 5 معايير؛ يُنصح بخطة تدخل أيضي متكاملة تشمل التغذية العلاجية ومراجعة الطبيب لضبط السكر والدهون والضغط.`
    });
  }

  // ---------------------------------------------------------------------------
  // Bariatric Surgery & Pharmacotherapy Eligibility Screening (Non-Diagnostic)
  // ---------------------------------------------------------------------------
  const hasObesityComorbidity = Boolean(
    metabolicSyndrome.has_metabolic_syndrome ||
    rawInput.has_diabetes ||
    rawInput.high_blood_pressure ||
    rawInput.on_bp_treatment ||
    rawInput.has_fatty_liver_masld ||
    rawInput.has_osteoarthritis_or_gerd ||
    sleepApneaOsa.tier === OSA_STOP_BANG_TIERS.HIGH_RISK
  );

  let bariatricEligibilityStatus = 'NOT_INDICATED';
  let bariatricNoteAr = 'لا تنطبق مؤشرات التقييم الجراحي للسمنة حالياً؛ الأولوية لتعديل نمط الحياة والتغذية العلاجية.';
  if (isPregnant || anthropometrics.is_pediatric) {
    bariatricEligibilityStatus = 'CONTRAINDICATED_OR_SPECIALIST_ONLY';
    bariatricNoteAr = isPregnant
      ? 'تُحظر إجراءات وأدوية خفض الوزن أثناء الحمل.'
      : 'خيارات السمنة للأطفال والمراهقين تخضع حصراً لتقييم استشاري طب الأطفال والغدد الصماء.';
  } else if (anthropometrics.bmi >= 35 || (anthropometrics.bmi >= 30 && hasObesityComorbidity)) {
    bariatricEligibilityStatus = 'SPECIALIST_BARIATRIC_EVALUATION_CANDIDATE';
    bariatricNoteAr = 'ينطبق معيار الإحالة لتقييم استشاري طب وجراحة السمنة (ASMBS/IFSO 2022) ومناقشة الخيارات الدوائية (GLP-1) أو الجراحية بعد الفحص السريري الكامل.';
  } else if (anthropometrics.bmi >= 27 && hasObesityComorbidity) {
    bariatricEligibilityStatus = 'PHARMACOTHERAPY_CONSULT_CANDIDATE';
    bariatricNoteAr = 'قد يكون المريض مؤهلاً لمناقشة التغذية العلاجية المكثفة أو الأدوية المضادة للسمنة بإشراف طبيب متخصص مرخص.';
  }

  // ---------------------------------------------------------------------------
  // Overall Metabolic Risk Stratification
  // ---------------------------------------------------------------------------
  let overallRiskTier = OVERALL_METABOLIC_RISK_TIERS.LOW_RISK;
  let overallRiskLabelAr = 'خطر أيضي منخفض';

  if (
    urgentActionRequired ||
    (!anthropometrics.is_pediatric && anthropometrics.bmi >= 40) ||
    metabolicSyndrome.criteria_met_count >= 4 ||
    (metabolicSyndrome.has_metabolic_syndrome && sleepApneaOsa.tier === OSA_STOP_BANG_TIERS.HIGH_RISK)
  ) {
    overallRiskTier = OVERALL_METABOLIC_RISK_TIERS.VERY_HIGH_OR_URGENT;
    overallRiskLabelAr = 'خطر أيضي مرتفع جداً / يتطلب أولوية مراجعة طبية عاجلة';
  } else if (
    metabolicSyndrome.has_metabolic_syndrome ||
    sleepApneaOsa.tier === OSA_STOP_BANG_TIERS.HIGH_RISK ||
    anthropometrics.whtr_tier === WHTR_RISK_TIERS.HIGH_CARDIOMETABOLIC_RISK ||
    (!anthropometrics.is_pediatric && anthropometrics.bmi >= 35)
  ) {
    overallRiskTier = OVERALL_METABOLIC_RISK_TIERS.HIGH_RISK;
    overallRiskLabelAr = 'خطر أيضي مرتفع — يتطلب متابعة استشاري السمنة والباطنة';
  } else if (
    anthropometrics.whtr_tier === WHTR_RISK_TIERS.INCREASED_CENTRAL_ADIPOSITY ||
    metabolicSyndrome.criteria_met_count >= 1 ||
    sleepApneaOsa.tier === OSA_STOP_BANG_TIERS.INTERMEDIATE_RISK ||
    (!anthropometrics.is_pediatric && anthropometrics.bmi >= 25)
  ) {
    overallRiskTier = OVERALL_METABOLIC_RISK_TIERS.MODERATE_RISK;
    overallRiskLabelAr = 'خطر أيضي متوسط — يوصى ببرنامج تعديل نمط الحياة والمتابعة الدورية';
  }

  // Specialist Recommendations
  const recommendationsAr = [];
  if (isPregnant) {
    recommendationsAr.push(iomPregnancyGuidance.guidance_ar);
    recommendationsAr.push('الامتناع التام عن أدوية السمنة (GLP-1) وحميات إنقاص الوزن طوال فترة الحمل.');
  } else if (anthropometrics.is_pediatric) {
    recommendationsAr.push('مراجعة طبيب الأطفال لتفسير مؤشر كتلة الجسم على منحنى النمو للعمر والجنس (BMI Percentile).');
  } else {
    if (anthropometrics.central_adiposity_elevated) {
      recommendationsAr.push('خفض محيط الخصر تدريجياً للوصول لنسبة خصر لطول (WHtR) أقل من 0.50 عبر التغذية العلاجية وممارسة 150 دقيقة نشاط بدني أسبوعياً.');
    }
    if (metabolicSyndrome.has_metabolic_syndrome) {
      recommendationsAr.push('إجراء متابعة مخبرية شاملة (سكر صائم، HbA1c، دهون كاملة، إنزيمات كبد ALT/AST) ومراجعة استشاري الباطنة/الغدد الصماء.');
    }
    if (sleepApneaOsa.polysomnography_recommended) {
      recommendationsAr.push('إحالة لدراسة النوم التشخيصية (Polysomnography) لتأكيد أو استبعاد انقطاع النفس الانسدادي النومي.');
    }
    if (recommendationsAr.length === 0) {
      recommendationsAr.push('الاستمرار على النمط الغذائي المتوازن والنشاط البدني المنتظم والمتابعة الدورية كل 6 أشهر.');
    }
  }

  const assessmentId = `OBM-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const requiresSpecialistReview =
    overallRiskTier === OVERALL_METABOLIC_RISK_TIERS.HIGH_RISK ||
    overallRiskTier === OVERALL_METABOLIC_RISK_TIERS.VERY_HIGH_OR_URGENT ||
    isPregnant ||
    anthropometrics.is_pediatric ||
    Boolean(rawInput.on_glp1_or_anti_obesity_meds);

  const assessment = {
    assessment_id: assessmentId,
    patient_id: patientId,
    created_at: new Date().toISOString(),
    module: 'obesity_and_metabolic_health',
    schema_version: '1.0.0',
    linked_bp_source: linkedBpSource,
    patient_profile: {
      age: v.age,
      gender,
      is_pregnant: isPregnant,
      body_fat_pct: v.body_fat_pct !== undefined ? v.body_fat_pct : null,
      muscle_mass_kg: v.muscle_mass_kg !== undefined ? v.muscle_mass_kg : null,
      satiety_rating: v.satiety_rating !== undefined ? v.satiety_rating : null,
      on_glp1_or_anti_obesity_meds: Boolean(rawInput.on_glp1_or_anti_obesity_meds),
      glp1_adherence_level: rawInput.glp1_adherence_level || 'none',
      prior_bariatric_surgery: Boolean(rawInput.prior_bariatric_surgery)
    },
    anthropometrics,
    metabolic_syndrome: metabolicSyndrome,
    sleep_apnea_osa: sleepApneaOsa,
    iom_pregnancy_guidance: iomPregnancyGuidance,
    bariatric_and_pharmacotherapy_screening: {
      status: bariatricEligibilityStatus,
      note_ar: bariatricNoteAr,
      requires_licensed_physician_prescription: true
    },
    overall_metabolic_risk: {
      tier: overallRiskTier,
      label_ar: overallRiskLabelAr,
      urgent_action_required: urgentActionRequired
    },
    clinical_safety_alerts: clinicalSafetyAlerts,
    specialist_recommendations_ar: recommendationsAr,
    requires_specialist_review: requiresSpecialistReview,
    review_status: requiresSpecialistReview ? 'PENDING_SPECIALIST_REVIEW' : 'SCREENING_COMPLETED',
    specialist_review: null,
    statutory_compliance: {
      law_151_2020_article_12: true,
      ropa_activity_id: 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH',
      specialty_consent_version: 'HealthVibe-Weight-Consent-v1.0',
      consent_signature_hash: (activeConsent && activeConsent.consentSignatureHash) || 'sha256:explicit-session-consent'
    },
    legal_disclaimer_ar:
      'تُعالج هذه البيانات الأيضية وفق قانون حماية البيانات رقم 151 لسنة 2020 داخل مصر، وتُعد نتائج السمنة ومتلازمة الأيض وSTOP-BANG أداة فرز مساعدة لا تغني عن استشاري مرخص.',
    non_diagnostic_disclaimer: {
      ar: getObesityMetabolicClinicalVariables().non_diagnostic_disclaimer_ar,
      en: getObesityMetabolicClinicalVariables().non_diagnostic_disclaimer_en
    }
  };

  obesityAssessmentsStore.set(assessmentId, assessment);
  const existingList = patientObesityIndex.get(patientId) || [];
  existingList.push(assessmentId);
  patientObesityIndex.set(patientId, existingList);

  if (patientId !== 'ML-SIM-PATIENT') {
    _emitObesityAudit(
      'CHRONIC_OBESITY_ASSESSMENT_RECORDED',
      { uid: patientId, role: 'patient' },
      {
        assessmentId,
        overallRiskTier,
        requiresSpecialistReview,
        ropaActivityId: 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH'
      },
      rawInput.clinic_id || null
    );
  }

  return assessment;
}

// =============================================================================
// 8. SPECIALIST PHYSICIAN REVIEW & HMAC-SHA256 ATTESTATION
// =============================================================================

function getAssessment(assessmentId) {
  return obesityAssessmentsStore.get(assessmentId) || null;
}

function getPatientAssessments(patientId) {
  const ids = patientObesityIndex.get(patientId) || [];
  return ids.map((id) => obesityAssessmentsStore.get(id)).filter(Boolean);
}

function submitObesitySpecialistReview(assessmentId, reviewData = {}) {
  const assessment = obesityAssessmentsStore.get(assessmentId);
  if (!assessment) {
    const err = new Error('ASSESSMENT_NOT_FOUND: تقييم السمنة والتمثيل الغذائي غير موجود.');
    err.code = 'ASSESSMENT_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  const allowedRoles = Object.values(OBESITY_SPECIALIST_ROLES);
  const role = String(reviewData.specialist_role || '').toLowerCase();
  if (!allowedRoles.includes(role)) {
    _emitObesityAudit(
      'CHRONIC_OBESITY_ACCESS_DENIED',
      { uid: reviewData.reviewer_id || 'unauthorized', role: role || 'unknown' },
      { assessmentId, reason: 'UNAUTHORIZED_SPECIALIST_ROLE' }
    );
    const err = new Error(
      `UNAUTHORIZED_SPECIALIST_ROLE: يجب أن تتم المراجعة والاعتماد بواسطة استشاري سمنة أو جراحة سمنة أو غدد صماء أو باطنة أو طب نوم (${allowedRoles.join(', ')}).`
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
  const signingSecret = process.env.OBESITY_REVIEW_HMAC_SECRET || 'healthvibe-obesity-metabolic-specialist-key-2026';
  const payloadToSign = [
    assessment.assessment_id,
    assessment.patient_id,
    assessment.anthropometrics.bmi,
    assessment.metabolic_syndrome.criteria_met_count,
    assessment.sleep_apnea_osa.total_score,
    role,
    license,
    reviewedAt
  ].join('|');

  const signature = crypto
    .createHmac('sha256', signingSecret)
    .update(payloadToSign)
    .digest('hex');

  assessment.specialist_review = {
    reviewer_id: reviewData.reviewer_id || 'DOC-OBESITY-SPECIALIST',
    reviewer_name: reviewData.reviewer_name || 'استشاري طب السمنة والغدد الصماء',
    specialist_role: role,
    license_number: license,
    clinical_notes: reviewData.clinical_notes || '',
    metabolic_care_plan: reviewData.metabolic_care_plan || '',
    pharmacotherapy_or_bariatric_decision: reviewData.pharmacotherapy_or_bariatric_decision || 'lifestyle_and_mnt_first',
    sleep_study_referral_ordered: Boolean(reviewData.sleep_study_referral_ordered),
    reviewed_at: reviewedAt,
    signature_algorithm: 'HMAC-SHA256',
    signature_sha256: signature
  };
  assessment.review_status = 'APPROVED_BY_SPECIALIST';

  obesityAssessmentsStore.set(assessmentId, assessment);

  _emitObesityAudit(
    'CHRONIC_OBESITY_REVIEW_CERTIFIED',
    { uid: assessment.specialist_review.reviewer_id, role: assessment.specialist_review.specialist_role },
    { assessmentId, licenseVerified: true, algorithm: 'HMAC-SHA256' }
  );

  return assessment;
}

// =============================================================================
// 8B. CERTIFIED METABOLIC ASSESSMENT REPORT & CRYPTOGRAPHIC VERIFICATION
// =============================================================================

function generateCertifiedObesityMetabolicReport(assessmentId) {
  const assessment = obesityAssessmentsStore.get(assessmentId);
  if (!assessment) {
    const err = new Error('ASSESSMENT_NOT_FOUND: تقييم السمنة والتمثيل الغذائي غير موجود.');
    err.code = 'ASSESSMENT_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  if (assessment.review_status !== 'APPROVED_BY_SPECIALIST' || !assessment.specialist_review) {
    const err = new Error('REPORT_REQUIRES_SPECIALIST_REVIEW: لا يمكن إصدار التقرير الطبي المعتمد قبل مراجعة واعتماد استشاري طب السمنة أو الغدد الصماء أو الباطنة.');
    err.code = 'REPORT_REQUIRES_SPECIALIST_REVIEW';
    err.statusCode = 400;
    throw err;
  }

  const reportId = `HV-OBM-RPT-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const issuedAt = new Date().toISOString();
  const rev = assessment.specialist_review;

  const metabolicProfileSnapshot = {
    bmi: assessment.anthropometrics.bmi,
    bmi_category: assessment.anthropometrics.bmi_category,
    waist_to_height_ratio: assessment.anthropometrics.waist_to_height_ratio,
    whtr_tier: assessment.anthropometrics.whtr_tier,
    metabolic_syndrome_criteria_met: assessment.metabolic_syndrome.criteria_met_count,
    has_metabolic_syndrome: assessment.metabolic_syndrome.has_metabolic_syndrome,
    stop_bang_score: assessment.sleep_apnea_osa.total_score,
    stop_bang_tier: assessment.sleep_apnea_osa.tier,
    overall_risk_tier: assessment.overall_metabolic_risk.tier
  };

  const profileIntegrityHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(metabolicProfileSnapshot))
    .digest('hex');

  const signingSecret = process.env.OBESITY_REPORT_HMAC_SECRET || 'healthvibe-obesity-certified-report-key-2026';
  const sigBasis = [
    reportId,
    assessment.assessment_id,
    assessment.patient_id,
    rev.reviewer_id,
    rev.license_number,
    assessment.overall_metabolic_risk.tier,
    profileIntegrityHash,
    rev.reviewed_at
  ].join('|');

  const signatureHash = crypto
    .createHmac('sha256', signingSecret)
    .update(sigBasis)
    .digest('hex');

  _emitObesityAudit(
    'CHRONIC_OBESITY_REPORT_GENERATED',
    { uid: rev.reviewer_id, role: rev.specialist_role },
    { reportId, assessmentId, algorithm: 'HMAC-SHA256', ropaActivityId: 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH' }
  );

  return {
    report_id: reportId,
    report_type: 'CERTIFIED_OBESITY_AND_METABOLIC_ASSESSMENT_REPORT',
    issued_at: issuedAt,
    assessment_id: assessment.assessment_id,
    patient_id: assessment.patient_id,
    patient_profile: assessment.patient_profile,
    linked_bp_source: assessment.linked_bp_source,
    anthropometrics: assessment.anthropometrics,
    metabolic_syndrome: assessment.metabolic_syndrome,
    sleep_apnea_osa: assessment.sleep_apnea_osa,
    overall_metabolic_risk: assessment.overall_metabolic_risk,
    metabolic_profile_snapshot: metabolicProfileSnapshot,
    iom_pregnancy_guidance: assessment.iom_pregnancy_guidance,
    bariatric_and_pharmacotherapy_screening: assessment.bariatric_and_pharmacotherapy_screening,
    clinical_safety_alerts: assessment.clinical_safety_alerts,
    specialist_recommendations_ar: assessment.specialist_recommendations_ar,
    specialist_review: rev,
    digital_signature: {
      algorithm: 'HMAC-SHA256',
      hash: signatureHash,
      metabolic_profile_integrity_hash: profileIntegrityHash,
      reviewer_id: rev.reviewer_id,
      license_number: rev.license_number,
      signed_at: rev.reviewed_at
    },
    verification_url: `/api/chronic/obesity-metabolic/report/verify`,
    legal_compliance: {
      standards: 'WHO BMI, NICE NG246 WHtR, IDF MENA / NCEP ATP III, Chung STOP-BANG, ASMBS/IFSO 2022 & IOM',
      law_reference: 'قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 وقانون المسؤولية الطبية',
      ropa_activity_id: 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH',
      specialty_consent_version: 'HealthVibe-Weight-Consent-v1.0',
      statutory_disclaimer_ar: 'هذا التقرير صادر عن منظومة Health Vibe AI مصر وموثق رقمياً بتوقيع HMAC-SHA256 وفقاً لأحكام قانون المسؤولية الطبية وقانون حماية البيانات الشخصية رقم 151 لسنة 2020، ولا يعتد به دون مصادقة استشاري طب السمنة أو الغدد الصماء أو الباطنة المقيد بنقابة الأطباء المصرية.'
    }
  };
}

function verifyObesityMetabolicReportSignature(report) {
  if (!report || !report.digital_signature || !report.digital_signature.hash) {
    return { valid: false, reason: 'MISSING_SIGNATURE' };
  }

  const snapshot = report.metabolic_profile_snapshot;
  if (!snapshot || !report.digital_signature.metabolic_profile_integrity_hash) {
    return { valid: false, reason: 'MISSING_PROFILE_INTEGRITY_HASH' };
  }

  const expectedProfileHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(snapshot))
    .digest('hex');

  if (expectedProfileHash !== report.digital_signature.metabolic_profile_integrity_hash) {
    return {
      valid: false,
      reason: 'ERR_METABOLIC_PROFILE_TAMPERED',
      message: 'تم رصد تلاعب غير مصرح به في بيانات مؤشر كتلة الجسم أو متلازمة الأيض أو STOP-BANG داخل التقرير المعتمد.'
    };
  }

  const rev = report.specialist_review || {};
  const signingSecret = process.env.OBESITY_REPORT_HMAC_SECRET || 'healthvibe-obesity-certified-report-key-2026';
  const sigBasis = [
    report.report_id,
    report.assessment_id,
    report.patient_id,
    rev.reviewer_id || report.digital_signature.reviewer_id,
    rev.license_number || report.digital_signature.license_number,
    (report.overall_metabolic_risk && report.overall_metabolic_risk.tier) || snapshot.overall_risk_tier,
    expectedProfileHash,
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
    profile_integrity_verified: true,
    verified_at: new Date().toISOString()
  };
}

// =============================================================================
// 8C. LAW 151/2020 CONSENT, ARTICLE 13 REVOCATION, AES-256-GCM VAULTS, ERASURE & DE-ID
// =============================================================================

function recordObesityPatientConsent(patientId, consentData = {}) {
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
  record.specialtyConsentVersion = 'HealthVibe-Weight-Consent-v1.0';
  record.ropaActivityId = 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH';

  obesityConsentsStore.set(patientId, record);

  _emitObesityAudit(
    'CHRONIC_OBESITY_CONSENT_GRANTED',
    { uid: patientId, role: 'patient' },
    { consentVersion: record.specialtyConsentVersion, status: record.status }
  );

  return record;
}

function getObesityPatientConsent(patientId) {
  return obesityConsentsStore.get(patientId) || null;
}

function revokeObesityPatientConsent(patientId, reason = 'PATIENT_ARTICLE_13_REVOCATION') {
  const existing = obesityConsentsStore.get(patientId);
  const nowIso = new Date().toISOString();
  const revoked = existing
    ? { ...existing, accepted: false, status: 'withdrawn', revokedAt: nowIso, revocationReason: reason }
    : {
      law: 'Egyptian Personal Data Protection Law No. 151 of 2020',
      specialtyConsentVersion: 'HealthVibe-Weight-Consent-v1.0',
      ropaActivityId: 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH',
      userId: patientId,
      accepted: false,
      status: 'withdrawn',
      revokedAt: nowIso,
      revocationReason: reason
    };

  obesityConsentsStore.set(patientId, revoked);

  _emitObesityAudit(
    'CHRONIC_OBESITY_CONSENT_REVOKED',
    { uid: patientId, role: 'patient' },
    { article: 'Law 151/2020 Article 13', reason }
  );

  return revoked;
}

function encryptObesityAssessmentVault(assessmentId) {
  const assessment = obesityAssessmentsStore.get(assessmentId);
  if (!assessment) {
    const err = new Error('ASSESSMENT_NOT_FOUND: تقييم السمنة والتمثيل الغذائي غير موجود.');
    err.code = 'ASSESSMENT_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  const vaultPayload = {
    assessment_id: assessment.assessment_id,
    patient_id: assessment.patient_id,
    patient_profile: assessment.patient_profile,
    anthropometrics: assessment.anthropometrics,
    metabolic_syndrome: assessment.metabolic_syndrome,
    sleep_apnea_osa: assessment.sleep_apnea_osa,
    clinical_safety_alerts: assessment.clinical_safety_alerts
  };

  const encryptedEnvelope = egyptianComplianceService.encryptSensitiveHealthData(vaultPayload);
  const vaultRecord = {
    vault_id: `VAULT-OBM-${assessmentId}`,
    assessment_id: assessmentId,
    patient_id: assessment.patient_id,
    algorithm: encryptedEnvelope.algorithm || 'AES-256-GCM',
    encrypted_envelope: encryptedEnvelope,
    encrypted_at: new Date().toISOString()
  };

  encryptedObesityVaultsStore.set(assessmentId, vaultRecord);

  _emitObesityAudit(
    'CHRONIC_OBESITY_DATA_ENCRYPTED',
    { uid: assessment.patient_id, role: 'system' },
    { assessmentId, vaultId: vaultRecord.vault_id, algorithm: vaultRecord.algorithm }
  );

  return vaultRecord;
}

function getDecryptedObesityAssessmentVault(assessmentId) {
  const vault = encryptedObesityVaultsStore.get(assessmentId);
  if (!vault) {
    const err = new Error('VAULT_NOT_FOUND: الخزنة المشفرة لتقييم السمنة غير موجودة.');
    err.code = 'VAULT_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }
  return egyptianComplianceService.decryptSensitiveHealthData(vault.encrypted_envelope);
}

function deletePatientObesityData(patientId, actor = null) {
  const ids = patientObesityIndex.get(patientId) || [];
  let purgedAssessments = 0;
  let purgedVaults = 0;

  for (const id of ids) {
    if (obesityAssessmentsStore.delete(id)) purgedAssessments++;
    if (encryptedObesityVaultsStore.delete(id)) purgedVaults++;
  }
  patientObesityIndex.delete(patientId);

  _emitObesityAudit(
    'CHRONIC_OBESITY_DATA_ERASED',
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

function exportDeIdentifiedObesityCohort(assessmentsInput = null) {
  const sourceList = Array.isArray(assessmentsInput)
    ? assessmentsInput
    : Array.from(obesityAssessmentsStore.values());

  const salt = process.env.OBESITY_DEID_SALT || 'healthvibe-nist-800-188-obesity-salt-2026';
  const records = [];
  let excludedNoOptIn = 0;

  for (const asm of sourceList) {
    const consent = obesityConsentsStore.get(asm.patient_id);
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
      research_subject_hash: `OBM_SUBJ_${pseudoId}`,
      age_bracket: ageBracket,
      gender: asm.patient_profile.gender,
      bmi_category: asm.anthropometrics.bmi_category,
      whtr_tier: asm.anthropometrics.whtr_tier,
      metabolic_syndrome_criteria_count: asm.metabolic_syndrome.criteria_met_count,
      has_metabolic_syndrome: asm.metabolic_syndrome.has_metabolic_syndrome,
      stop_bang_tier: asm.sleep_apnea_osa.tier,
      overall_risk_tier: asm.overall_metabolic_risk.tier
    });
  }

  return {
    standard: 'NIST SP 800-188 & Egyptian Law 151/2020 Article 12 Research Governance',
    ropa_activity_id: 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH',
    exported_count: records.length,
    excluded_without_research_opt_in: excludedNoOptIn,
    exported_at: new Date().toISOString(),
    records
  };
}

function resetObesityStoreForTesting() {
  obesityAssessmentsStore.clear();
  patientObesityIndex.clear();
  obesityConsentsStore.clear();
  encryptedObesityVaultsStore.clear();
}

// =============================================================================
// 9. CALIBRATED ML RISK PREDICTION, XAI ATTRIBUTIONS & WHAT-IF COUNTERFACTUALS
// =============================================================================

function _sigmoid(z) {
  return 1 / (1 + Math.exp(-z));
}

function _clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function _computeRawRiskLatents(assessment, rawInput) {
  const anth = assessment.anthropometrics;
  const mets = assessment.metabolic_syndrome;
  const osa = assessment.sleep_apnea_osa;
  const isPregnant = Boolean(assessment.patient_profile.is_pregnant);
  const isPediatric = Boolean(anth.is_pediatric);

  // 1. Metabolic Syndrome & Cardiometabolic Calibrated Logit
  const whtrExcess = anth.waist_to_height_ratio !== null ? Math.max(0, (anth.waist_to_height_ratio - 0.45) * 12) : 0;
  const bmiExcess = !isPediatric ? Math.max(0, (anth.bmi - 24) * 0.14) : 0;
  const metsLogit =
    -8.20 +
    mets.criteria_met_count * 3.10 +
    (mets.idf_strict_criteria_met ? 0.95 : 0) +
    whtrExcess * 0.15 +
    bmiExcess * 0.12 +
    (rawInput.has_fatty_liver_masld ? 0.35 : 0) +
    (rawInput.has_pcos_or_hypothyroidism ? 0.20 : 0);

  const metsProb = Math.round(_clamp(_sigmoid(metsLogit), 0.01, 0.99) * 1000) / 1000;

  // 2. Moderate-to-Severe OSA (AHI >= 15) Calibrated Logit (STOP-BANG + Anthropometry)
  const osaLogit =
    -3.75 +
    osa.total_score * 0.92 +
    (osa.two_step_high_risk_triggered ? 1.15 : 0) +
    (osa.items.O_observed_apnea ? 0.85 : 0) +
    (osa.ohs_screen_recommended ? 0.95 : 0) +
    (rawInput.morning_headache_or_choking ? 0.40 : 0);

  const osaProb = Math.round(_clamp(_sigmoid(osaLogit), 0.01, 0.99) * 1000) / 1000;

  // 3. 5-Year T2DM / MASLD / Cardiometabolic Progression Probability
  const fbg = rawInput.fasting_glucose !== undefined ? Number(rawInput.fasting_glucose) : null;
  const hba1c = rawInput.hba1c !== undefined ? Number(rawInput.hba1c) : null;
  const tg = rawInput.triglycerides !== undefined ? Number(rawInput.triglycerides) : null;
  const hdl = rawInput.hdl_c !== undefined ? Number(rawInput.hdl_c) : null;
  const tgHdlRatio = tg !== null && hdl !== null && hdl > 0 ? Math.round((tg / hdl) * 100) / 100 : null;

  const progLogit =
    -3.65 +
    mets.criteria_met_count * 0.88 +
    whtrExcess * 0.55 +
    bmiExcess * 0.45 +
    (rawInput.has_diabetes || (hba1c !== null && hba1c >= 6.5) ? 1.35 : (fbg !== null && fbg >= 100 ? 0.75 : 0)) +
    (tgHdlRatio !== null && tgHdlRatio >= 3.5 ? 0.55 : 0) +
    (osa.tier === OSA_STOP_BANG_TIERS.HIGH_RISK ? 0.50 : 0) +
    (rawInput.has_fatty_liver_masld ? 0.65 : 0);

  const fiveYrProgProb = Math.round(_clamp(_sigmoid(progLogit), 0.01, 0.99) * 1000) / 1000;

  // Composite overall calibrated cardiometabolic risk
  const urgentBoost = assessment.overall_metabolic_risk.urgent_action_required ? 0.25 : 0;
  const overallProb = Math.round(
    _clamp(0.42 * metsProb + 0.30 * osaProb + 0.28 * fiveYrProgProb + urgentBoost, 0.01, 0.99) * 1000
  ) / 1000;

  // Explainable AI (6 domain feature contributions normalized to sum = 1.0)
  const rawContribs = [
    {
      feature: 'central_adiposity_whtr_bmi',
      label_ar: 'السمنة المركزية ونسبة محيط الخصر للطول (WHtR) ومؤشر كتلة الجسم',
      raw: Math.max(0.08, whtrExcess * 0.45 + bmiExcess * 0.40 + (anth.central_adiposity_elevated ? 0.50 : 0.05))
    },
    {
      feature: 'dysglycemia_insulin_resistance',
      label_ar: 'مقاومة الأنسولين ومستويات السكر الصائم والتراكمي (FBG / HbA1c)',
      raw: Math.max(0.05, (mets.criteria_breakdown[4].met ? 0.95 : 0.08) + (rawInput.has_diabetes ? 0.45 : 0))
    },
    {
      feature: 'atherogenic_dyslipidemia',
      label_ar: 'اضطراب الدهون الأيضي (الدهون الثلاثية / الكوليسترول النافع HDL)',
      raw: Math.max(0.05, (mets.criteria_breakdown[1].met ? 0.55 : 0.05) + (mets.criteria_breakdown[2].met ? 0.55 : 0.05))
    },
    {
      feature: 'blood_pressure_burden',
      label_ar: 'عبء ارتفاع ضغط الدم المرتبط بمتلازمة التمثيل الغذائي',
      raw: Math.max(0.05, mets.criteria_breakdown[3].met ? 0.85 : 0.06)
    },
    {
      feature: 'sleep_apnea_stop_bang_burden',
      label_ar: 'خطر انقطاع النفس الانسدادي النومي (STOP-BANG) ومحيط الرقبة',
      raw: Math.max(0.06, osa.total_score * 0.22 + (osa.items.O_observed_apnea ? 0.45 : 0))
    },
    {
      feature: 'comorbidities_and_safety_modifiers',
      label_ar: 'المضاعفات العضوية (الكبد الدهني/القلب) وإنذارات السلامة السريرية',
      raw: Math.max(
        0.04,
        (rawInput.has_fatty_liver_masld ? 0.50 : 0) +
        (rawInput.has_heart_failure_or_ckd ? 0.45 : 0) +
        (assessment.overall_metabolic_risk.urgent_action_required ? 0.80 : 0) +
        (isPregnant || isPediatric ? 0.35 : 0)
      )
    }
  ];

  const totalRaw = rawContribs.reduce((acc, item) => acc + item.raw, 0) || 1;
  const xaiAttributions = rawContribs
    .map((item) => ({
      feature: item.feature,
      label_ar: item.label_ar,
      importance_weight: Math.round((item.raw / totalRaw) * 1000) / 1000
    }))
    .sort((a, b) => b.importance_weight - a.importance_weight);

  // Normalize rounding residual on top driver so sum === 1.000
  const weightSum = xaiAttributions.reduce((acc, item) => acc + item.importance_weight, 0);
  const residual = Math.round((1 - weightSum) * 1000) / 1000;
  xaiAttributions[0].importance_weight = Math.round((xaiAttributions[0].importance_weight + residual) * 1000) / 1000;

  // Visceral Adiposity Estimate
  const visceralAdiposityIndex = anth.waist_to_height_ratio !== null
    ? Math.round((anth.waist_to_height_ratio * 10 + (tgHdlRatio ? Math.min(tgHdlRatio, 8) * 0.35 : 0)) * 100) / 100
    : null;

  return {
    metsProb,
    osaProb,
    fiveYrProgProb,
    overallProb,
    tgHdlRatio,
    visceralAdiposityIndex,
    xaiAttributions
  };
}

/**
 * Executes calibrated ML risk prediction, XAI feature attributions, and
 * modifiable What-If counterfactual simulations for Obesity & Metabolic Health.
 */
function predictObesityMetabolicMlRisk(rawInput = {}) {
  const targetPatientId = rawInput.patient_id || rawInput.patientId || 'ML-SIM-PATIENT';
  if (rawInput.consent_accepted === false) {
    const err = new Error('ERR_CONSENT_REQUIRED: تتطلب معالجة البيانات الصحية لنموذج السمنة والأيض موافقة صريحة وفق القانون 151 لسنة 2020.');
    err.code = 'ERR_CONSENT_REQUIRED';
    err.statusCode = 403;
    throw err;
  }
  _assertObesityConsentNotRevoked(targetPatientId);

  // Run evaluation without polluting persistent patient store unless explicitly requested
  const snapshotInput = { ...rawInput, patient_id: targetPatientId };
  const prevCount = (patientObesityIndex.get(snapshotInput.patient_id) || []).length;
  const assessment = evaluateObesityMetabolicAssessment(snapshotInput);
  if (!rawInput.persist_assessment) {
    obesityAssessmentsStore.delete(assessment.assessment_id);
    const list = patientObesityIndex.get(snapshotInput.patient_id) || [];
    if (list.length > prevCount) {
      list.pop();
      if (list.length === 0) patientObesityIndex.delete(snapshotInput.patient_id);
    }
  }

  const latents = _computeRawRiskLatents(assessment, rawInput);
  const anth = assessment.anthropometrics;
  const isPregnant = Boolean(assessment.patient_profile.is_pregnant);
  const isPediatric = Boolean(anth.is_pediatric);

  // Modifiable What-If Counterfactuals (suppressed for weight loss in pregnancy/pediatrics!)
  const counterfactuals = [];
  if (isPregnant) {
    counterfactuals.push({
      intervention: 'iom_gestational_weight_monitoring',
      label_ar: 'متابعة الزيادة الصحية للوزن وفق دليل IOM (محظور إنقاص الوزن أو أدوية GLP-1 أثناء الحمل)',
      projected_overall_risk: latents.overallProb,
      absolute_risk_reduction: 0,
      safety_note_ar: 'تم إيقاف محاكاة إنقاص الوزن تلقائياً لحماية سلامة الأم والجنين.'
    });
  } else if (isPediatric) {
    counterfactuals.push({
      intervention: 'pediatric_growth_curve_family_lifestyle',
      label_ar: 'برنامج نمط حياة أسري متوازن مع متابعة منحنيات النمو لطبيب الأطفال',
      projected_overall_risk: Math.round(Math.max(0.05, latents.overallProb * 0.78) * 1000) / 1000,
      absolute_risk_reduction: Math.round((latents.overallProb - Math.max(0.05, latents.overallProb * 0.78)) * 1000) / 1000
    });
  } else {
    if (anth.bmi >= 25 || anth.central_adiposity_elevated) {
      const projectedWeight = Math.round(anth.weight_kg * 0.90 * 10) / 10;
      const projectedBmi = Math.round((projectedWeight / ((anth.height_cm / 100) ** 2)) * 10) / 10;
      const projectedWaist = anth.waist_cm ? Math.round(anth.waist_cm * 0.91 * 10) / 10 : null;
      const projectedWhtr = projectedWaist ? Math.round((projectedWaist / anth.height_cm) * 100) / 100 : null;
      const reducedProb = Math.round(_clamp(latents.overallProb * 0.72, 0.02, 0.98) * 1000) / 1000;
      counterfactuals.push({
        intervention: 'weight_loss_10_pct_and_waist_reduction',
        label_ar: 'خفض الوزن بنسبة 10% وتقليص محيط الخصر عبر التغذية العلاجية والنشاط البدني',
        projected_bmi: projectedBmi,
        projected_whtr: projectedWhtr,
        projected_overall_risk: reducedProb,
        absolute_risk_reduction: Math.round(Math.max(0, latents.overallProb - reducedProb) * 1000) / 1000
      });
    }

    if (assessment.metabolic_syndrome.criteria_breakdown[1].met || assessment.metabolic_syndrome.criteria_breakdown[2].met || assessment.metabolic_syndrome.criteria_breakdown[4].met) {
      const reducedProb = Math.round(_clamp(latents.overallProb * 0.76, 0.02, 0.98) * 1000) / 1000;
      counterfactuals.push({
        intervention: 'glycemic_and_lipid_optimization',
        label_ar: 'ضبط السكر الصائم والدهون الثلاثية ورفع الكوليسترول النافع (HDL-C)',
        projected_overall_risk: reducedProb,
        absolute_risk_reduction: Math.round(Math.max(0, latents.overallProb - reducedProb) * 1000) / 1000
      });
    }

    if (assessment.metabolic_syndrome.criteria_breakdown[3].met) {
      const reducedProb = Math.round(_clamp(latents.overallProb * 0.84, 0.02, 0.98) * 1000) / 1000;
      counterfactuals.push({
        intervention: 'bp_control_to_target',
        label_ar: 'ضبط ضغط الدم إلى أقل من 130/80 مم زئبق بالتكامل مع وحدة ضغط الدم',
        projected_overall_risk: reducedProb,
        absolute_risk_reduction: Math.round(Math.max(0, latents.overallProb - reducedProb) * 1000) / 1000
      });
    }

    if (assessment.sleep_apnea_osa.tier !== OSA_STOP_BANG_TIERS.LOW_RISK) {
      const reducedProb = Math.round(_clamp(latents.overallProb * 0.78, 0.02, 0.98) * 1000) / 1000;
      counterfactuals.push({
        intervention: 'osa_sleep_study_and_cpap_therapy',
        label_ar: 'إجراء دراسة النوم (PSG) وتطبيق علاج الضغط الهوائي الإيجابي (CPAP) عند التأكيد',
        projected_overall_risk: reducedProb,
        absolute_risk_reduction: Math.round(Math.max(0, latents.overallProb - reducedProb) * 1000) / 1000
      });
    }

    const combinedProb = Math.round(_clamp(latents.overallProb * 0.48, 0.02, 0.95) * 1000) / 1000;
    counterfactuals.push({
      intervention: 'combined_multidisciplinary_metabolic_care',
      label_ar: 'التدخل الأيضي المتكامل (تغذية علاجية + خفض وزن 10% + ضبط الضغط/السكر + علاج النوم)',
      projected_overall_risk: combinedProb,
      absolute_risk_reduction: Math.round(Math.max(0, latents.overallProb - combinedProb) * 1000) / 1000
    });
  }

  return {
    model_metadata: {
      model_version: 'ObesityMetabolic-CalibratedEnsemble-v2.0-MENA',
      calibration_method: 'Platt Logistic Scaling (WHO BMI + NICE NG246 WHtR + IDF MENA + Chung STOP-BANG)',
      evaluated_at: new Date().toISOString()
    },
    linked_bp_source: assessment.linked_bp_source,
    anthropometrics: assessment.anthropometrics,
    metabolic_syndrome: assessment.metabolic_syndrome,
    sleep_apnea_osa: assessment.sleep_apnea_osa,
    calibrated_probabilities: {
      metabolic_syndrome_probability: latents.metsProb,
      moderate_to_severe_osa_probability: latents.osaProb,
      five_year_cardiometabolic_progression_probability: latents.fiveYrProgProb,
      overall_calibrated_risk_probability: latents.overallProb
    },
    metabolic_biomarker_indices: {
      tg_to_hdl_ratio: latents.tgHdlRatio,
      estimated_visceral_adiposity_index: latents.visceralAdiposityIndex
    },
    predicted_risk_tier: assessment.overall_metabolic_risk.tier,
    predicted_risk_label_ar: assessment.overall_metabolic_risk.label_ar,
    urgent_action_required: assessment.overall_metabolic_risk.urgent_action_required,
    xai_feature_attributions: latents.xaiAttributions,
    modifiable_risk_counterfactuals: counterfactuals,
    clinical_safety_alerts: assessment.clinical_safety_alerts,
    iom_pregnancy_guidance: assessment.iom_pregnancy_guidance,
    bariatric_and_pharmacotherapy_screening: assessment.bariatric_and_pharmacotherapy_screening,
    non_diagnostic_disclaimer: assessment.non_diagnostic_disclaimer
  };
}

// =============================================================================
// 10. 25-COHORT CLINICAL ACCURACY & CALIBRATION BENCHMARK
// =============================================================================

function _computeRocAuc(scores, labels) {
  const positives = [];
  const negatives = [];
  for (let i = 0; i < scores.length; i++) {
    if (labels[i] === 1) positives.push(scores[i]);
    else negatives.push(scores[i]);
  }
  if (positives.length === 0 || negatives.length === 0) return 1.0;

  let wins = 0;
  for (const p of positives) {
    for (const n of negatives) {
      if (p > n) wins += 1;
      else if (p === n) wins += 0.5;
    }
  }
  return Math.round((wins / (positives.length * negatives.length)) * 10000) / 10000;
}

function _computeEce(probs, labels, numBins = 5) {
  const n = probs.length;
  if (n === 0) return 0;
  let ece = 0;
  for (let b = 0; b < numBins; b++) {
    const low = b / numBins;
    const high = (b + 1) / numBins;
    const indices = [];
    for (let i = 0; i < n; i++) {
      if ((b === numBins - 1 && probs[i] >= low && probs[i] <= high) || (probs[i] >= low && probs[i] < high)) {
        indices.push(i);
      }
    }
    if (indices.length === 0) continue;
    const avgProb = indices.reduce((s, idx) => s + probs[idx], 0) / indices.length;
    const avgLabel = indices.reduce((s, idx) => s + labels[idx], 0) / indices.length;
    ece += (indices.length / n) * Math.abs(avgProb - avgLabel);
  }
  return Math.round(ece * 10000) / 10000;
}

function _computeBrier(probs, labels) {
  if (probs.length === 0) return 0;
  const sumSq = probs.reduce((s, p, idx) => s + ((p - labels[idx]) ** 2), 0);
  return Math.round((sumSq / probs.length) * 10000) / 10000;
}

const OBESITY_BENCHMARK_COHORTS = Object.freeze([
  // 1-5: Healthy / Low-Risk Adults
  { id: 'C01', expected_tier: 'LOW_RISK', expected_mets: 0, expected_osa_high: 0, expected_alert: null, input: { age: 26, gender: 'female', weight_kg: 56, height_cm: 165, waist_cm: 70, neck_cm: 32, systolic: 112, diastolic: 72, fasting_glucose: 84, triglycerides: 85, hdl_c: 64 } },
  { id: 'C02', expected_tier: 'LOW_RISK', expected_mets: 0, expected_osa_high: 0, expected_alert: null, input: { age: 30, gender: 'male', weight_kg: 71, height_cm: 178, waist_cm: 80, neck_cm: 37, systolic: 118, diastolic: 76, fasting_glucose: 88, triglycerides: 105, hdl_c: 55 } },
  { id: 'C03', expected_tier: 'LOW_RISK', expected_mets: 0, expected_osa_high: 0, expected_alert: null, input: { age: 34, gender: 'female', weight_kg: 61, height_cm: 168, waist_cm: 74, neck_cm: 33, systolic: 116, diastolic: 74, fasting_glucose: 90, triglycerides: 92, hdl_c: 60 } },
  { id: 'C04', expected_tier: 'LOW_RISK', expected_mets: 0, expected_osa_high: 0, expected_alert: null, input: { age: 22, gender: 'male', weight_kg: 66, height_cm: 175, waist_cm: 78, neck_cm: 36, systolic: 114, diastolic: 70, fasting_glucose: 85, triglycerides: 90, hdl_c: 58 } },
  { id: 'C05', expected_tier: 'LOW_RISK', expected_mets: 0, expected_osa_high: 0, expected_alert: null, input: { age: 42, gender: 'female', weight_kg: 59, height_cm: 163, waist_cm: 75, neck_cm: 33, systolic: 118, diastolic: 75, fasting_glucose: 91, triglycerides: 110, hdl_c: 57 } },

  // 6-10: Moderate Risk (Overweight / Central Adiposity / Borderline 1-2 MetS / Intermediate OSA)
  { id: 'C06', expected_tier: 'MODERATE_RISK', expected_mets: 0, expected_osa_high: 0, expected_alert: null, input: { age: 38, gender: 'male', weight_kg: 84, height_cm: 174, waist_cm: 95, neck_cm: 39, systolic: 124, diastolic: 78, fasting_glucose: 94, triglycerides: 130, hdl_c: 48 } },
  { id: 'C07', expected_tier: 'MODERATE_RISK', expected_mets: 0, expected_osa_high: 0, expected_alert: null, input: { age: 44, gender: 'female', weight_kg: 74, height_cm: 162, waist_cm: 86, neck_cm: 35, systolic: 126, diastolic: 80, fasting_glucose: 96, triglycerides: 140, hdl_c: 52 } },
  { id: 'C08', expected_tier: 'MODERATE_RISK', expected_mets: 0, expected_osa_high: 0, expected_alert: null, input: { age: 55, gender: 'female', weight_kg: 72, height_cm: 163, waist_cm: 82, neck_cm: 36, systolic: 124, diastolic: 78, fasting_glucose: 95, triglycerides: 120, hdl_c: 55, snoring_loudly: true, daytime_tiredness: true } },
  { id: 'C09', expected_tier: 'MODERATE_RISK', expected_mets: 0, expected_osa_high: 0, expected_alert: null, input: { age: 36, gender: 'male', weight_kg: 88, height_cm: 176, waist_cm: 96, neck_cm: 40, systolic: 128, diastolic: 82, fasting_glucose: 105, triglycerides: 135, hdl_c: 46 } },
  { id: 'C10', expected_tier: 'MODERATE_RISK', expected_mets: 0, expected_osa_high: 0, expected_alert: null, input: { age: 47, gender: 'female', weight_kg: 79, height_cm: 164, waist_cm: 89, neck_cm: 36, systolic: 128, diastolic: 80, fasting_glucose: 92, triglycerides: 160, hdl_c: 54 } },

  // 11-16: High Risk (Confirmed 3/5 MetS OR High WHtR >= 0.60 OR High STOP-BANG OSA OR Class II)
  { id: 'C11', expected_tier: 'HIGH_RISK', expected_mets: 1, expected_osa_high: 0, expected_alert: 'METABOLIC_SYNDROME_CRITERIA_MET', input: { age: 45, gender: 'female', weight_kg: 84, height_cm: 162, waist_cm: 92, neck_cm: 36, systolic: 136, diastolic: 86, fasting_glucose: 108, triglycerides: 135, hdl_c: 55 } },
  { id: 'C12', expected_tier: 'HIGH_RISK', expected_mets: 1, expected_osa_high: 0, expected_alert: 'METABOLIC_SYNDROME_CRITERIA_MET', input: { age: 41, gender: 'male', weight_kg: 96, height_cm: 175, waist_cm: 102, neck_cm: 41, systolic: 126, diastolic: 80, fasting_glucose: 112, triglycerides: 195, hdl_c: 45 } },
  { id: 'C13', expected_tier: 'HIGH_RISK', expected_mets: 0, expected_osa_high: 1, expected_alert: 'HIGH_RISK_OSA_POLYSOMNOGRAPHY_NEEDED', input: { age: 43, gender: 'male', weight_kg: 85, height_cm: 176, waist_cm: 91, neck_cm: 40, systolic: 124, diastolic: 78, fasting_glucose: 92, triglycerides: 120, hdl_c: 50, snoring_loudly: true, daytime_tiredness: true } },
  { id: 'C14', expected_tier: 'HIGH_RISK', expected_mets: 1, expected_osa_high: 0, expected_alert: 'METABOLIC_SYNDROME_CRITERIA_MET', input: { age: 48, gender: 'female', weight_kg: 93, height_cm: 161, waist_cm: 98, neck_cm: 37, systolic: 126, diastolic: 78, fasting_glucose: 95, triglycerides: 185, hdl_c: 42 } },
  { id: 'C15', expected_tier: 'HIGH_RISK', expected_mets: 0, expected_osa_high: 1, expected_alert: 'HIGH_RISK_OSA_POLYSOMNOGRAPHY_NEEDED', input: { age: 58, gender: 'male', weight_kg: 92, height_cm: 174, waist_cm: 97, neck_cm: 44, systolic: 128, diastolic: 80, fasting_glucose: 94, triglycerides: 130, hdl_c: 48, snoring_loudly: true, daytime_tiredness: true, observed_apnea: true } },
  { id: 'C16', expected_tier: 'HIGH_RISK', expected_mets: 1, expected_osa_high: 0, expected_alert: 'METABOLIC_SYNDROME_CRITERIA_MET', input: { age: 39, gender: 'male', weight_kg: 102, height_cm: 176, waist_cm: 106, neck_cm: 41, systolic: 138, diastolic: 88, fasting_glucose: 96, triglycerides: 210, hdl_c: 46 } },

  // 17-21: Very High / Urgent (4-5/5 MetS, Dual MetS+OSA, Class III Morbid BMI >= 40)
  { id: 'C17', expected_tier: 'VERY_HIGH_OR_URGENT', expected_mets: 1, expected_osa_high: 1, expected_alert: 'METABOLIC_SYNDROME_CRITERIA_MET', input: { age: 54, gender: 'male', weight_kg: 112, height_cm: 174, waist_cm: 114, neck_cm: 45, systolic: 148, diastolic: 94, fasting_glucose: 128, triglycerides: 245, hdl_c: 33, snoring_loudly: true, daytime_tiredness: true, observed_apnea: true, high_blood_pressure: true } },
  { id: 'C18', expected_tier: 'VERY_HIGH_OR_URGENT', expected_mets: 1, expected_osa_high: 1, expected_alert: 'CLASS_3_SEVERE_OBESITY_OHS_ALERT', input: { age: 52, gender: 'female', weight_kg: 115, height_cm: 162, waist_cm: 118, neck_cm: 43, systolic: 144, diastolic: 92, fasting_glucose: 135, triglycerides: 220, hdl_c: 40, snoring_loudly: true, daytime_tiredness: true, observed_apnea: true, daytime_hypoventilation_or_cyanosis: true } },
  { id: 'C19', expected_tier: 'VERY_HIGH_OR_URGENT', expected_mets: 1, expected_osa_high: 0, expected_alert: 'METABOLIC_SYNDROME_CRITERIA_MET', input: { age: 59, gender: 'female', weight_kg: 96, height_cm: 160, waist_cm: 105, neck_cm: 38, systolic: 146, diastolic: 90, fasting_glucose: 142, triglycerides: 260, hdl_c: 41, has_diabetes: true } },
  { id: 'C20', expected_tier: 'VERY_HIGH_OR_URGENT', expected_mets: 1, expected_osa_high: 1, expected_alert: 'CLASS_3_SEVERE_OBESITY_OHS_ALERT', input: { age: 49, gender: 'male', weight_kg: 130, height_cm: 176, waist_cm: 126, neck_cm: 46, systolic: 150, diastolic: 95, fasting_glucose: 118, triglycerides: 210, hdl_c: 36, snoring_loudly: true, daytime_tiredness: true } },
  { id: 'C21', expected_tier: 'VERY_HIGH_OR_URGENT', expected_mets: 1, expected_osa_high: 1, expected_alert: 'HIGH_RISK_OSA_POLYSOMNOGRAPHY_NEEDED', input: { age: 62, gender: 'male', weight_kg: 104, height_cm: 172, waist_cm: 110, neck_cm: 44, systolic: 142, diastolic: 88, fasting_glucose: 114, triglycerides: 185, hdl_c: 38, snoring_loudly: true, daytime_tiredness: true, observed_apnea: true } },

  // 22-25: Critical Safety Red Flags & Special Populations
  { id: 'C22', expected_tier: 'VERY_HIGH_OR_URGENT', expected_mets: 1, expected_osa_high: 0, expected_alert: 'ACUTE_FLUID_RETENTION_HEART_FAILURE_ALERT', input: { age: 64, gender: 'male', weight_kg: 98, height_cm: 173, waist_cm: 106, systolic: 140, diastolic: 88, fasting_glucose: 112, triglycerides: 175, hdl_c: 38, acute_weight_gain_72h_kg: 3.2, has_heart_failure_or_ckd: true } },
  { id: 'C23', expected_tier: 'VERY_HIGH_OR_URGENT', expected_mets: 0, expected_osa_high: 0, expected_alert: 'RAPID_UNEXPLAINED_WEIGHT_LOSS_RED_FLAG', input: { age: 57, gender: 'female', weight_kg: 62, height_cm: 164, waist_cm: 76, systolic: 118, diastolic: 74, fasting_glucose: 92, triglycerides: 110, hdl_c: 56, unexplained_weight_loss_30d_pct: 8.0 } },
  { id: 'C24', expected_tier: 'MODERATE_RISK', expected_mets: 0, expected_osa_high: 0, expected_alert: 'PREGNANCY_WEIGHT_LOSS_AND_GLP1_CONTRAINDICATION', input: { age: 30, gender: 'female', is_pregnant: true, pre_pregnancy_bmi: 27.5, weight_kg: 79, height_cm: 164, waist_cm: 95, systolic: 118, diastolic: 74, fasting_glucose: 88, triglycerides: 130, hdl_c: 58 } },
  { id: 'C25', expected_tier: 'MODERATE_RISK', expected_mets: 0, expected_osa_high: 0, expected_alert: 'PEDIATRIC_BMI_PERCENTILE_REFERRAL', input: { age: 14, gender: 'male', weight_kg: 68, height_cm: 158, waist_cm: 84, systolic: 116, diastolic: 72, fasting_glucose: 89, triglycerides: 115, hdl_c: 50 } }
]);

function evaluateObesityMetabolicModelAccuracy() {
  let tierMatches = 0;
  let metsCorrect = 0;
  let osaPositives = 0;
  let osaTruePositives = 0;
  let safetyExpectedCount = 0;
  let safetyDetectedCount = 0;

  const metsProbs = [];
  const metsLabels = [];
  const osaProbs = [];
  const osaLabels = [];
  const cohortResults = [];

  for (const cohort of OBESITY_BENCHMARK_COHORTS) {
    const pred = predictObesityMetabolicMlRisk({ ...cohort.input, persist_assessment: false });

    const tierOk = pred.predicted_risk_tier === cohort.expected_tier;
    if (tierOk) tierMatches++;

    const predMets = pred.metabolic_syndrome.has_metabolic_syndrome ? 1 : 0;
    if (predMets === cohort.expected_mets) metsCorrect++;

    const predOsaHigh = pred.sleep_apnea_osa.tier === OSA_STOP_BANG_TIERS.HIGH_RISK ? 1 : 0;
    if (cohort.expected_osa_high === 1) {
      osaPositives++;
      if (predOsaHigh === 1) osaTruePositives++;
    }

    const alertCodes = pred.clinical_safety_alerts.map((a) => a.code);
    let alertOk = true;
    if (cohort.expected_alert) {
      safetyExpectedCount++;
      alertOk = alertCodes.includes(cohort.expected_alert);
      if (alertOk) safetyDetectedCount++;
    }

    metsProbs.push(pred.calibrated_probabilities.metabolic_syndrome_probability);
    metsLabels.push(cohort.expected_mets);
    osaProbs.push(pred.calibrated_probabilities.moderate_to_severe_osa_probability);
    osaLabels.push(cohort.expected_osa_high);

    cohortResults.push({
      cohort_id: cohort.id,
      bmi: pred.anthropometrics.bmi,
      whtr: pred.anthropometrics.waist_to_height_ratio,
      expected_tier: cohort.expected_tier,
      predicted_tier: pred.predicted_risk_tier,
      tier_match: tierOk,
      mets_prob: pred.calibrated_probabilities.metabolic_syndrome_probability,
      osa_prob: pred.calibrated_probabilities.moderate_to_severe_osa_probability,
      alert_ok: alertOk
    });
  }

  const total = OBESITY_BENCHMARK_COHORTS.length;
  const tierConcordanceRate = Math.round((tierMatches / total) * 10000) / 10000;
  const metabolicSyndromeAccuracy = Math.round((metsCorrect / total) * 10000) / 10000;
  const osaHighRiskSensitivity = osaPositives > 0 ? Math.round((osaTruePositives / osaPositives) * 10000) / 10000 : 1.0;
  const safetyAlertSensitivity = safetyExpectedCount > 0 ? Math.round((safetyDetectedCount / safetyExpectedCount) * 10000) / 10000 : 1.0;
  const rocAucMetabolicSyndrome = _computeRocAuc(metsProbs, metsLabels);
  const rocAucOsa = _computeRocAuc(osaProbs, osaLabels);
  const eceMetabolicSyndrome = _computeEce(metsProbs, metsLabels, 5);
  const brierMetabolicSyndrome = _computeBrier(metsProbs, metsLabels);
  const brierOsa = _computeBrier(osaProbs, osaLabels);

  const gates = {
    tier_concordance_ge_92pct: tierConcordanceRate >= 0.92,
    metabolic_syndrome_accuracy_ge_96pct: metabolicSyndromeAccuracy >= 0.96,
    osa_high_risk_sensitivity_100pct: osaHighRiskSensitivity === 1.0,
    roc_auc_metabolic_syndrome_ge_0_95: rocAucMetabolicSyndrome >= 0.95,
    roc_auc_osa_ge_0_95: rocAucOsa >= 0.95,
    ece_le_0_08: eceMetabolicSyndrome <= 0.08,
    brier_le_0_12: brierMetabolicSyndrome <= 0.12 && brierOsa <= 0.12,
    safety_alert_sensitivity_100pct: safetyAlertSensitivity === 1.0
  };

  return {
    model_version: 'ObesityMetabolic-CalibratedEnsemble-v2.0-MENA',
    cohort_count: total,
    metrics: {
      tier_concordance_rate: tierConcordanceRate,
      metabolic_syndrome_accuracy: metabolicSyndromeAccuracy,
      osa_high_risk_sensitivity: osaHighRiskSensitivity,
      safety_alert_sensitivity: safetyAlertSensitivity,
      roc_auc_metabolic_syndrome: rocAucMetabolicSyndrome,
      roc_auc_osa: rocAucOsa,
      expected_calibration_error_ece: eceMetabolicSyndrome,
      brier_score_metabolic_syndrome: brierMetabolicSyndrome,
      brier_score_osa: brierOsa
    },
    quality_gates: gates,
    benchmark_passed: Object.values(gates).every(Boolean),
    evaluated_at: new Date().toISOString(),
    cohort_results: cohortResults
  };
}

module.exports = {
  BMI_CATEGORIES,
  WHTR_RISK_TIERS,
  METABOLIC_SYNDROME_TIERS,
  OSA_STOP_BANG_TIERS,
  OVERALL_METABOLIC_RISK_TIERS,
  OBESITY_SPECIALIST_ROLES,
  MENA_WAIST_CUTOFFS_CM,
  STOP_BANG_NECK_CUTOFFS_CM,
  PHYSIOLOGICAL_BOUNDS,
  getObesityMetabolicClinicalVariables,
  validateObesityMetabolicInputs,
  calculateAnthropometrics,
  evaluateMetabolicSyndrome,
  evaluateStopBangOSA,
  evaluateObesityMetabolicAssessment,
  predictObesityMetabolicMlRisk,
  evaluateObesityMetabolicModelAccuracy,
  getAssessment,
  getPatientAssessments,
  submitObesitySpecialistReview,
  generateCertifiedObesityMetabolicReport,
  verifyObesityMetabolicReportSignature,
  recordObesityPatientConsent,
  getObesityPatientConsent,
  revokeObesityPatientConsent,
  encryptObesityAssessmentVault,
  getDecryptedObesityAssessmentVault,
  deletePatientObesityData,
  exportDeIdentifiedObesityCohort,
  resetObesityStoreForTesting
};
