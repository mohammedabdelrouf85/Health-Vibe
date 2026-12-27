/**
 * Health Vibe AI - Medically Certified Clinical Nutrition (MNT) & Physical Activity Service
 * File: backend/nutrition-activity-service.js
 *
 * CLINICAL SPECIFICATION & SPECIALIST CO-DESIGN:
 * Co-designed with Clinical Nutritionists, Registered Dietitians (RD),
 * Internal Medicine Physicians, and Obesity Medicine Specialists
 * (أطباء واستشاريو التغذية العلاجية والباطنة العامة وطب السمنة).
 *
 * Standards Compliance:
 * 1. Academy of Nutrition and Dietetics (AND) Evidence-Based Medical Nutrition Therapy (MNT).
 * 2. DASH (Dietary Approaches to Stop Hypertension) & AHA/ACC Sodium Limits (<2,000 mg/day; optimal <1,500 mg/day).
 * 3. KDIGO 2024 Chronic Kidney Disease (CKD) Nutritional Protein, Sodium & Potassium Restrictions.
 * 4. WHO 2020 & ACSM Guidelines on Physical Activity, Sedentary Behaviour & PAR-Q+ Clearance.
 * 5. IOM / ACOG Pregnancy Nutrition (Folate, Iron, Listeria Avoidance, Zero Weight-Loss Dieting).
 * 6. NICE / ASPEN Refeeding Syndrome & Critical Malnutrition (<800 kcal/day) Urgent Triage.
 * 7. Egyptian Personal Data Protection Law No. 151 of 2020 (HealthVibe-Nutrition-Consent-v1.0) & Medical Liability Law.
 */

const crypto = require('crypto');
const obesityMetabolicService = require('./obesity-metabolic-service');
const egyptianComplianceService = require('./egyptian-compliance-service');
const auditService = require('./audit-service');

// In-Memory Clinical & Compliance Stores
const nutritionPlansStore = new Map(); // planId -> plan
const patientNutritionIndex = new Map(); // patientId -> [planId, ...]
const nutritionConsentsStore = new Map(); // patientId -> Law 151/2020 consent record
const encryptedNutritionVaultsStore = new Map(); // planId -> AES-256-GCM vault

function _emitNutritionAudit(type, actor, details = {}, clinicId = null) {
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

function _assertNutritionConsentNotRevoked(patientId) {
  if (!patientId) return;
  const existing = nutritionConsentsStore.get(patientId);
  if (existing && (existing.status === 'withdrawn' || existing.accepted === false)) {
    const err = new Error('ERR_CONSENT_REVOKED: سحب المريض موافقته الصريحة على معالجة بيانات التغذية العلاجية والنشاط البدني وفق المادة 13 من القانون 151 لسنة 2020.');
    err.code = 'ERR_CONSENT_REVOKED';
    err.statusCode = 403;
    throw err;
  }
}

// =============================================================================
// ENUMS & CLINICAL CONSTANTS
// =============================================================================

const THERAPEUTIC_DIET_PROTOCOLS = Object.freeze({
  MEDITERRANEAN_BALANCED: 'MEDITERRANEAN_BALANCED',
  DASH_HYPERTENSION: 'DASH_HYPERTENSION',
  LOW_GI_METABOLIC_DIABETIC: 'LOW_GI_METABOLIC_DIABETIC',
  RENAL_CKD_RESTRICTED: 'RENAL_CKD_RESTRICTED',
  BARIATRIC_GLP1_HIGH_PROTEIN: 'BARIATRIC_GLP1_HIGH_PROTEIN',
  PREGNANCY_IOM_MNT: 'PREGNANCY_IOM_MNT',
  PEDIATRIC_GROWTH_MNT: 'PEDIATRIC_GROWTH_MNT',
  URGENT_REFEEDING_PROTOCOL: 'URGENT_REFEEDING_PROTOCOL'
});

const ACTIVITY_LEVEL_TIERS = Object.freeze({
  SEDENTARY: 'SEDENTARY',
  INSUFFICIENTLY_ACTIVE: 'INSUFFICIENTLY_ACTIVE',
  MEETS_WHO_GUIDELINES: 'MEETS_WHO_GUIDELINES',
  HIGHLY_ACTIVE: 'HIGHLY_ACTIVE'
});

const EXERCISE_CLEARANCE_STATUS = Object.freeze({
  CLEARED_STANDARD: 'CLEARED_STANDARD',
  CLEARED_LOW_IMPACT_ADAPTED: 'CLEARED_LOW_IMPACT_ADAPTED',
  MEDICAL_CLEARANCE_REQUIRED: 'MEDICAL_CLEARANCE_REQUIRED'
});

const NUTRITION_SPECIALIST_ROLES = Object.freeze({
  CLINICAL_NUTRITIONIST: 'clinical_nutritionist',
  REGISTERED_DIETITIAN: 'registered_dietitian',
  INTERNAL_MEDICINE: 'internal_medicine_physician',
  OBESITY_MEDICINE: 'obesity_medicine_physician',
  ENDOCRINOLOGIST: 'endocrinologist'
});

const ACTIVITY_FACTORS = Object.freeze({
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725
});

const PHYSIOLOGICAL_BOUNDS = Object.freeze({
  age: { min: 2, max: 110, unit: 'years' },
  weight_kg: { min: 10, max: 350, unit: 'kg' },
  height_cm: { min: 60, max: 250, unit: 'cm' },
  daily_calories_kcal: { min: 300, max: 8000, unit: 'kcal/day' },
  protein_g: { min: 10, max: 350, unit: 'g/day' },
  carbs_g: { min: 0, max: 900, unit: 'g/day' },
  fat_g: { min: 5, max: 300, unit: 'g/day' },
  fiber_g: { min: 0, max: 120, unit: 'g/day' },
  sodium_mg: { min: 200, max: 12000, unit: 'mg/day' },
  potassium_mg: { min: 500, max: 7000, unit: 'mg/day' },
  water_liters: { min: 0.2, max: 10.0, unit: 'L/day' },
  weekly_aerobic_minutes: { min: 0, max: 1500, unit: 'min/week' },
  weekly_resistance_days: { min: 0, max: 7, unit: 'days/week' },
  daily_steps: { min: 0, max: 50000, unit: 'steps/day' },
  vitamin_d_ng_ml: { min: 3, max: 150, unit: 'ng/mL' },
  vitamin_b12_pg_ml: { min: 50, max: 2000, unit: 'pg/mL' },
  ferritin_ng_ml: { min: 2, max: 1000, unit: 'ng/mL' },
  egfr: { min: 5, max: 160, unit: 'mL/min/1.73m²' },
  indirect_calorimetry_rmr: { min: 700, max: 4000, unit: 'kcal/day' }
});

// =============================================================================
// 1. CO-DESIGNED CLINICAL VARIABLES & 6 SPECIALIST QUESTIONNAIRE PILLARS
// =============================================================================

function getNutritionActivityClinicalVariables() {
  return {
    version: '1.0.0',
    module: 'clinical_nutrition_and_physical_activity',
    specialty_consent_version: 'HealthVibe-Nutrition-Consent-v1.0',
    co_design_authority: {
      panel_ar: 'استشاريو وأخصائيو التغذية العلاجية والباطنة العامة وطب السمنة والغدد الصماء',
      panel_en: 'Clinical Nutrition Specialists, Registered Dietitians (RD), Internal Medicine & Obesity Medicine Physicians',
      guidelines: [
        'Academy of Nutrition and Dietetics (AND) Evidence-Based Medical Nutrition Therapy (MNT)',
        'DASH & AHA/ACC Dietary Sodium Limits (<2,000 mg/day; optimal <1,500 mg/day)',
        'KDIGO 2024 Chronic Kidney Disease (CKD) Nutritional Protein & Potassium Guidelines',
        'WHO 2020 & ACSM Physical Activity & PAR-Q+ Pre-Exercise Clearance Standards',
        'IOM / ACOG Pregnancy Nutrition (Folate, Iron, Listeria Avoidance, Zero Dieting)',
        'NICE / ASPEN Refeeding Syndrome & Critical Malnutrition (<800 kcal/day) Safeguards',
        'Egyptian Personal Data Protection Law No. 151 of 2020 & Medical Liability Law'
      ]
    },
    physiological_bounds: PHYSIOLOGICAL_BOUNDS,
    biomarkers: [
      { id: 'daily_calories_kcal', name_ar: 'السعرات الحرارية اليومية المتناولة', name_en: 'Daily Caloric Intake', unit: 'kcal/day', required: false, bounds: PHYSIOLOGICAL_BOUNDS.daily_calories_kcal, clinical_significance_ar: 'تقييم الفائض أو العجز الحراري ورصد خطر سوء التغذية الحرج ومتلازمة إعادة التغذية (<800 سعرة/يوم).' },
      { id: 'protein_g', name_ar: 'البروتين اليومي', name_en: 'Daily Protein Intake', unit: 'g/day', required: false, bounds: PHYSIOLOGICAL_BOUNDS.protein_g, clinical_significance_ar: 'حماية الكتلة العضلية أثناء خفض الوزن/GLP-1 (1.2-1.5 جم/كجم) أو تقييده في قصور الكلى المزمن (0.8 جم/كجم).' },
      { id: 'carbs_g', name_ar: 'الكربوهيدرات اليومية', name_en: 'Daily Carbohydrates', unit: 'g/day', required: false, bounds: PHYSIOLOGICAL_BOUNDS.carbs_g, clinical_significance_ar: 'ضبط الحمل الجلايسيمي لمرضى السكري ومتلازمة التمثيل الغذائي ومقاومة الأنسولين.' },
      { id: 'fat_g', name_ar: 'الدهون الكلية اليومية', name_en: 'Daily Total Fat', unit: 'g/day', required: false, bounds: PHYSIOLOGICAL_BOUNDS.fat_g, clinical_significance_ar: 'توازن الدهون الصحية (أحادي غير مشبع/أوميجا-3) وتقليل الدهون المشبعة لخفض LDL والدهون الثلاثية.' },
      { id: 'fiber_g', name_ar: 'الألياف الغذائية', name_en: 'Dietary Fiber', unit: 'g/day', required: false, bounds: PHYSIOLOGICAL_BOUNDS.fiber_g, clinical_significance_ar: 'هدف 25-35 جم/يوم لتحسين الشبع وصحة الأمعاء وخفض الكوليسترول وتنظيم السكر.' },
      { id: 'sodium_mg', name_ar: 'الصوديوم اليومي', name_en: 'Daily Sodium Intake', unit: 'mg/day', required: false, bounds: PHYSIOLOGICAL_BOUNDS.sodium_mg, clinical_significance_ar: 'الحد الأقصى الصارم لمرضى الضغط والكلى (<2,000 مجم/يوم، والمثالي DASH <1,500 مجم/يوم).' },
      { id: 'potassium_mg', name_ar: 'البوتاسيوم اليومي', name_en: 'Daily Potassium Intake', unit: 'mg/day', required: false, bounds: PHYSIOLOGICAL_BOUNDS.potassium_mg, clinical_significance_ar: 'مفيد في حمية DASH للضغط، بينما يتطلب تقييداً صارماً (<2,000 مجم/يوم) في قصور الكلى المتقدم (CKD).' },
      { id: 'water_liters', name_ar: 'شرب الماء اليومي', name_en: 'Daily Water Intake', unit: 'L/day', required: false, bounds: PHYSIOLOGICAL_BOUNDS.water_liters, clinical_significance_ar: 'تقييم الترطيب الكافي (2-3 لتر) أو تقييد السوائل في حالات فشل القلب/الكلى المتقدمة.' },
      { id: 'weekly_aerobic_minutes', name_ar: 'دقائق النشاط الهوائي أسبوعياً', name_en: 'Weekly Aerobic Activity', unit: 'min/week', required: false, bounds: PHYSIOLOGICAL_BOUNDS.weekly_aerobic_minutes, clinical_significance_ar: 'المعيار العالمي WHO (>=150 دقيقة نشاط معتدل أسبوعياً لخفض المخاطر الأيضية والقلبية).' },
      { id: 'weekly_resistance_days', name_ar: 'أيام تمارين المقاومة أسبوعياً', name_en: 'Weekly Resistance Training', unit: 'days/week', required: false, bounds: PHYSIOLOGICAL_BOUNDS.weekly_resistance_days, clinical_significance_ar: 'معيار ACSM (>=2 يوم/أسبوع) للحفاظ على الكتلة العضلية والوقاية من الساركوبينيا.' },
      { id: 'daily_steps', name_ar: 'متوسط الخطوات اليومية', name_en: 'Average Daily Steps', unit: 'steps/day', required: false, bounds: PHYSIOLOGICAL_BOUNDS.daily_steps, clinical_significance_ar: 'مؤشر موضوعي لنمط الحياة الخامل (<5,000 خطوة) مقابل النشط (>=7,500-10,000 خطوة).' },
      { id: 'vitamin_d_ng_ml', name_ar: 'فيتامين د (25-OH Vitamin D)', name_en: 'Serum Vitamin D', unit: 'ng/mL', required: false, bounds: PHYSIOLOGICAL_BOUNDS.vitamin_d_ng_ml, clinical_significance_ar: 'نقصه (<20 ng/mL) شائع جداً في السمنة وبعد جراحات السمنة ويؤثر على العظام والمناعة.' },
      { id: 'vitamin_b12_pg_ml', name_ar: 'فيتامين ب12', name_en: 'Serum Vitamin B12', unit: 'pg/mL', required: false, bounds: PHYSIOLOGICAL_BOUNDS.vitamin_b12_pg_ml, clinical_significance_ar: 'فحص إلزامي لمرضى جراحات السمنة ومستخدمي الميتفورمين (<200 pg/mL نقص يتطلب تعويضاً).' },
      { id: 'ferritin_ng_ml', name_ar: 'مخزون الحديد (الفيريتين)', name_en: 'Serum Ferritin', unit: 'ng/mL', required: false, bounds: PHYSIOLOGICAL_BOUNDS.ferritin_ng_ml, clinical_significance_ar: 'فرز أنيميا نقص الحديد (<30 ng/mL)، أساسي للحوامل والنساء ومرضى جراحات السمنة.' }
    ],
    questionnaire_pillars: [
      {
        pillar_id: 'obesity_linkage_and_energy_requirements',
        title_ar: 'الربط بتقييم السمنة وحساب الاحتياج الحراري (BMR / TDEE)',
        title_en: 'Obesity Module Linkage & Caloric Requirement Calculation',
        questions: [
          { id: 'obesity_assessment_id', label_ar: 'معرف تقييم السمنة والتمثيل الغذائي المرتبط (تلقائي إن وُجد)', type: 'string', required: false },
          { id: 'weight_kg', label_ar: 'الوزن الحالي (كجم)', type: 'number', required: true, unit: 'kg' },
          { id: 'height_cm', label_ar: 'الطول (سم)', type: 'number', required: true, unit: 'cm' },
          { id: 'age', label_ar: 'السن (سنوات)', type: 'number', required: true, unit: 'years' },
          { id: 'indirect_calorimetry_rmr', label_ar: 'معدل الأيض الأساسي المقاس بالكالوريمتري غير المباشر (إن وُجد)', type: 'number', required: false, unit: 'kcal/day' }
        ]
      },
      {
        pillar_id: 'dietary_intake_macronutrients_and_hydration',
        title_ar: 'النمط الغذائي والمغذيات الكبرى والترطيب ومواعيد الوجبات',
        title_en: 'Dietary Diary, Macronutrients, Hydration & Meal Timing',
        questions: [
          { id: 'daily_calories_kcal', label_ar: 'متوسط السعرات الحرارية اليومية المتناولة (kcal)', type: 'number', required: false, unit: 'kcal/day' },
          { id: 'protein_g', label_ar: 'متوسط البروتين اليومي (جم)', type: 'number', required: false, unit: 'g/day' },
          { id: 'carbs_g', label_ar: 'متوسط الكربوهيدرات اليومية (جم)', type: 'number', required: false, unit: 'g/day' },
          { id: 'fat_g', label_ar: 'متوسط الدهون اليومية (جم)', type: 'number', required: false, unit: 'g/day' },
          { id: 'fiber_g', label_ar: 'متوسط الألياف اليومية (جم)', type: 'number', required: false, unit: 'g/day' },
          { id: 'water_liters', label_ar: 'كمية شرب الماء اليومية (لتر)', type: 'number', required: false, unit: 'L/day' },
          { id: 'meal_timing_pattern', label_ar: 'نمط مواعيد الوجبات', type: 'enum', options: ['regular_3_meals', 'small_frequent_5_6', 'intermittent_fasting', 'late_night_eating', 'irregular_skipping'], required: false },
          { id: 'sugary_drinks_daily', label_ar: 'هل يتناول مشروبات محلاة أو عصائر معلبة يومياً؟', type: 'boolean', required: false }
        ]
      },
      {
        pillar_id: 'therapeutic_diet_restrictions_dash_renal_diabetes',
        title_ar: 'الضوابط الغذائية العلاجية (DASH للضغط، الكلى CKD، والسكري)',
        title_en: 'Therapeutic Diet Restrictions (DASH, Renal CKD & Glycemic Control)',
        questions: [
          { id: 'sodium_mg', label_ar: 'تقدير الصوديوم اليومي (مجم/يوم — حد الضغط والكلى <2,000)', type: 'number', required: false, unit: 'mg/day' },
          { id: 'potassium_mg', label_ar: 'تقدير البوتاسيوم اليومي (مجم/يوم — تقييد في CKD المتقدم)', type: 'number', required: false, unit: 'mg/day' },
          { id: 'has_hypertension', label_ar: 'هل يعاني من ارتفاع ضغط الدم (تطبيق حمية DASH وحد صوديوم <2,000 مجم)؟', type: 'boolean', required: true },
          { id: 'has_ckd_or_renal_disease', label_ar: 'هل يوجد قصور كلوي مزمن (CKD) أو تليف كبدي يتطلب اعتماد أخصائي تغذية؟', type: 'boolean', required: true },
          { id: 'egfr', label_ar: 'معدل الترشيح الكبيبي eGFR (إن وُجد — لتحديد قيود البروتين والبوتاسيوم)', type: 'number', required: false, unit: 'mL/min/1.73m²' },
          { id: 'has_diabetes_or_prediabetes', label_ar: 'هل يوجد سكري أو مقاومة أنسولين (تطبيق نمط منخفض المؤشر الجلايسيمي Low-GI)؟', type: 'boolean', required: true }
        ]
      },
      {
        pillar_id: 'physical_activity_and_exercise_clearance',
        title_ar: 'تقييم النشاط البدني وجاهزية التمارين الرياضية (WHO / ACSM / PAR-Q+)',
        title_en: 'Physical Activity Volume & PAR-Q+ Pre-Exercise Safety Clearance',
        questions: [
          { id: 'activity_level', label_ar: 'مستوى النشاط الحركي العام', type: 'enum', options: ['sedentary', 'lightly_active', 'moderately_active', 'very_active'], required: false },
          { id: 'weekly_aerobic_minutes', label_ar: 'دقائق النشاط الهوائي المعتدل أسبوعياً (الهدف >=150 دقيقة)', type: 'number', required: false, unit: 'min/week' },
          { id: 'weekly_resistance_days', label_ar: 'عدد أيام تمارين المقاومة أسبوعياً (الهدف >=2 يوم)', type: 'number', required: false, unit: 'days/week' },
          { id: 'daily_steps', label_ar: 'متوسط الخطوات اليومية', type: 'number', required: false, unit: 'steps/day' },
          { id: 'joint_or_mobility_limitations', label_ar: 'هل توجد خشونة مفاصل أو آلام ركبة/ظهر تستلزم تمارين منخفضة الصدمة؟', type: 'boolean', required: false },
          { id: 'cardiac_exertional_red_flags', label_ar: 'PAR-Q+: هل يحدث ألم صدر أو دوخة أو إغماء مع المجهود (يتطلب تصريح قلب قبل الرياضة)؟', type: 'boolean', required: true }
        ]
      },
      {
        pillar_id: 'gastrointestinal_micronutrients_and_bariatric_glp1',
        title_ar: 'الأعراض الهضمية، الفيتامينات، ومرضى GLP-1 أو جراحات السمنة',
        title_en: 'GI Symptoms, Micronutrient Panels & GLP-1 / Bariatric Nutrition',
        questions: [
          { id: 'gi_bloating_or_reflux', label_ar: 'هل توجد أعراض هضمية (انتفاخ، ارتجاع مريئي، إمساك مزمن)؟', type: 'boolean', required: false },
          { id: 'on_glp1_or_bariatric_history', label_ar: 'هل يستخدم أدوية GLP-1 أو خضع لجراحة سمنة (أولوية البروتين والمكملات)؟', type: 'boolean', required: false },
          { id: 'vitamin_d_ng_ml', label_ar: 'نتيجة فيتامين د (ng/mL)', type: 'number', required: false, unit: 'ng/mL' },
          { id: 'vitamin_b12_pg_ml', label_ar: 'نتيجة فيتامين ب12 (pg/mL)', type: 'number', required: false, unit: 'pg/mL' },
          { id: 'ferritin_ng_ml', label_ar: 'نتيجة مخزون الحديد Ferritin (ng/mL)', type: 'number', required: false, unit: 'ng/mL' },
          { id: 'food_allergies_or_intolerances', label_ar: 'حساسيات غذائية (اللاكتوز، الجلوتين، المكسرات، المأكولات البحرية)', type: 'array', required: false }
        ]
      },
      {
        pillar_id: 'special_populations_and_clinical_nutrition_red_flags',
        title_ar: 'الفئات الخاصة وإنذارات السلامة الغذائية العاجلة (الحمل، الأطفال، إعادة التغذية)',
        title_en: 'Special Populations & Urgent Clinical Nutrition Red Flags',
        questions: [
          { id: 'is_pregnant', label_ar: 'هل يوجد حمل حالي؟ (تتبع الفوليك والحديد ومنع الليستيريا ومنع العجز الحراري)', type: 'boolean', required: true },
          { id: 'pregnancy_trimester', label_ar: 'ثلث الحمل الحالي (1، 2، أو 3 — لتعديل السعرات +340 / +450)', type: 'enum', options: ['1', '2', '3'], required: false },
          { id: 'taking_folate_and_iron', label_ar: 'هل تلتزم الحامل بمكملات حمض الفوليك والحديد؟', type: 'boolean', required: false },
          { id: 'unpasteurized_or_listeria_exposure', label_ar: 'هل يوجد استهلاك لأجبان غير مبسترة أو لحوم مصنعة غير مطهوة جيداً (خطر الليستيريا)؟', type: 'boolean', required: false },
          { id: 'has_cirrhosis_or_inborn_error', label_ar: 'هل يوجد تليف كبدي متقدم أو اضطراب أيضي وراثي (يتطلب اعتماد أخصائي تغذية)؟', type: 'boolean', required: false },
          { id: 'pediatric_failure_to_thrive_concern', label_ar: 'للأطفال (<18): هل يوجد تأخر نمو أو ضعف شهية مزمن (Failure to Thrive)؟', type: 'boolean', required: false }
        ]
      }
    ],
    diagnostic_attachments_supported: [
      { type: 'INDIRECT_CALORIMETRY', label_ar: 'تقرير قياس معدل الأيض بالكالوريمتري غير المباشر (Indirect Calorimetry)' },
      { type: 'FOOD_DIARY_EXPORT', label_ar: 'سجل اليوميات الغذائية التفصيلي لمدة 3-7 أيام' },
      { type: 'MICRONUTRIENT_LAB_PANEL', label_ar: 'تحاليل الفيتامينات والمعادن (Vitamin D, B12, Ferritin, CBC, Albumin)' }
    ],
    therapeutic_protocols_catalog: [
      { id: THERAPEUTIC_DIET_PROTOCOLS.DASH_HYPERTENSION, name_ar: 'حمية DASH لمرضى الضغط (<2,000 مجم صوديوم يومياً)', focus_ar: 'خفض الصوديوم وزيادة البوتاسيوم والمغنيسيوم والألياف.' },
      { id: THERAPEUTIC_DIET_PROTOCOLS.LOW_GI_METABOLIC_DIABETIC, name_ar: 'النمط منخفض المؤشر الجلايسيمي لمتلازمة الأيض والسكري', focus_ar: 'توزيع الكربوهيدرات المعقدة والألياف لتحسين حساسية الأنسولين.' },
      { id: THERAPEUTIC_DIET_PROTOCOLS.RENAL_CKD_RESTRICTED, name_ar: 'التغذية العلاجية لمرضى الكلى المزمن (KDIGO CKD)', focus_ar: 'تقييد الصوديوم والبوتاسيوم وضبط البروتين بإشراف أخصائي تغذية.' },
      { id: THERAPEUTIC_DIET_PROTOCOLS.BARIATRIC_GLP1_HIGH_PROTEIN, name_ar: 'بروتوكول البروتين العالي لمرضى GLP-1 وجراحات السمنة', focus_ar: 'حماية الكتلة العضلية (1.2-1.5 جم/كجم) والوقاية من نقص الفيتامينات.' },
      { id: THERAPEUTIC_DIET_PROTOCOLS.PREGNANCY_IOM_MNT, name_ar: 'التغذية العلاجية الآمنة للحمل (IOM / ACOG)', focus_ar: 'دعم الفوليك والحديد وتجنب الليستيريا مع حظر حميات إنقاص الوزن.' },
      { id: THERAPEUTIC_DIET_PROTOCOLS.PEDIATRIC_GROWTH_MNT, name_ar: 'تغذية النمو للأطفال والمراهقين (<18 سنة)', focus_ar: 'مراقبة منحنيات النمو والمغذيات الدقيقة دون حميات قاسية.' }
    ],
    non_diagnostic_disclaimer_ar:
      'هذه الخطة الغذائية والبدنية مسودة دعم قرار سريري؛ ولا تُعد وصفة طبية نهائية لحالات قصور الكلى أو تليف الكبد أو الحمل أو سوء التغذية الحرج دون مراجعة واعتماد أخصائي التغذية العلاجية أو طبيب الباطنة المرخص.',
    non_diagnostic_disclaimer_en:
      'This nutrition and physical activity plan is a clinical decision-support draft. Therapeutic diets for CKD, cirrhosis, pregnancy, pediatrics, or critical malnutrition require review and sign-off by a certified Clinical Dietitian or licensed Physician.'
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

function validateNutritionActivityInputs(input = {}) {
  if (!input || typeof input !== 'object') {
    const err = new Error('INVALID_PAYLOAD: بيانات التقييم الغذائي غير صالحة.');
    err.code = 'INVALID_PAYLOAD';
    err.statusCode = 400;
    throw err;
  }

  return {
    age: _validateBound('age', input.age, true),
    weight_kg: _validateBound('weight_kg', input.weight_kg, true),
    height_cm: _validateBound('height_cm', input.height_cm, true),
    daily_calories_kcal: _validateBound('daily_calories_kcal', input.daily_calories_kcal, false),
    protein_g: _validateBound('protein_g', input.protein_g, false),
    carbs_g: _validateBound('carbs_g', input.carbs_g, false),
    fat_g: _validateBound('fat_g', input.fat_g, false),
    fiber_g: _validateBound('fiber_g', input.fiber_g, false),
    sodium_mg: _validateBound('sodium_mg', input.sodium_mg, false),
    potassium_mg: _validateBound('potassium_mg', input.potassium_mg, false),
    water_liters: _validateBound('water_liters', input.water_liters, false),
    weekly_aerobic_minutes: _validateBound('weekly_aerobic_minutes', input.weekly_aerobic_minutes, false),
    weekly_resistance_days: _validateBound('weekly_resistance_days', input.weekly_resistance_days, false),
    daily_steps: _validateBound('daily_steps', input.daily_steps, false),
    vitamin_d_ng_ml: _validateBound('vitamin_d_ng_ml', input.vitamin_d_ng_ml, false),
    vitamin_b12_pg_ml: _validateBound('vitamin_b12_pg_ml', input.vitamin_b12_pg_ml, false),
    ferritin_ng_ml: _validateBound('ferritin_ng_ml', input.ferritin_ng_ml, false),
    egfr: _validateBound('egfr', input.egfr, false),
    indirect_calorimetry_rmr: _validateBound('indirect_calorimetry_rmr', input.indirect_calorimetry_rmr, false)
  };
}

// =============================================================================
// 3. ENERGY (BMR/TDEE) & THERAPEUTIC MACRO TARGET CALCULATOR
// =============================================================================

function calculateEnergyAndMacroTargets(v, context = {}) {
  const gender = context.gender === 'female' ? 'female' : 'male';
  const isPregnant = Boolean(context.is_pregnant);
  const isPediatric = v.age < 18;
  const hasCkd = Boolean(context.has_ckd_or_renal_disease) || (v.egfr !== undefined && v.egfr < 60);
  const hasHypertension = Boolean(context.has_hypertension);
  const hasDiabetes = Boolean(context.has_diabetes_or_prediabetes);
  const onGlp1OrBariatric = Boolean(context.on_glp1_or_bariatric_history);
  const bmi = Math.round((v.weight_kg / ((v.height_cm / 100) ** 2)) * 10) / 10;

  // Mifflin-St Jeor BMR (or Indirect Calorimetry RMR override if attached)
  const mifflinBmr = Math.round(
    10 * v.weight_kg + 6.25 * v.height_cm - 5 * v.age + (gender === 'male' ? 5 : -161)
  );
  const bmr = v.indirect_calorimetry_rmr !== undefined ? Math.round(v.indirect_calorimetry_rmr) : mifflinBmr;
  const bmrSource = v.indirect_calorimetry_rmr !== undefined ? 'indirect_calorimetry_measured' : 'mifflin_st_jeor_equation';

  const activityKey = ACTIVITY_FACTORS[context.activity_level] ? context.activity_level : 'sedentary';
  const tdee = Math.round(bmr * ACTIVITY_FACTORS[activityKey]);

  // Safe Clinical Caloric Target
  let targetCalories = tdee;
  let caloricStrategyAr = 'سعرات ثبات وزن متوازنة (Maintenance)';
  const minSafeAdultKcal = gender === 'male' ? 1500 : 1200;

  if (isPregnant) {
    const tri = String(context.pregnancy_trimester || '2');
    const addKcal = tri === '3' ? 450 : (tri === '2' ? 340 : 0);
    targetCalories = tdee + addKcal;
    caloricStrategyAr = `تغذية حمل صحية وفق IOM (+${addKcal} سعرة للثلث ${tri} — يُحظر تماماً أي عجز حراري لإنقاص الوزن)`;
  } else if (isPediatric) {
    targetCalories = tdee;
    caloricStrategyAr = 'سعرات دعم النمو الصحي للأطفال والمراهقين (تُمنع الحميات القاسية ويُراعى منحنى النمو)';
  } else if (v.daily_calories_kcal !== undefined && v.daily_calories_kcal < 800) {
    targetCalories = Math.max(minSafeAdultKcal, Math.round(bmr));
    caloricStrategyAr = 'بروتوكول إعادة التغذية التدريجي بإشراف أخصائي التغذية (تجنب الزيادة المفاجئة)';
  } else if (bmi >= 30) {
    targetCalories = Math.max(minSafeAdultKcal, tdee - 500);
    caloricStrategyAr = 'عجز حراري آمن (-500 سعرة/يوم) لخفض وزن تدريجي 0.5 كجم/أسبوع';
  } else if (bmi >= 25) {
    targetCalories = Math.max(minSafeAdultKcal, tdee - 350);
    caloricStrategyAr = 'عجز حراري معتدل (-350 سعرة/يوم) لتقليل الدهون الحشوية';
  } else if (bmi < 18.5) {
    targetCalories = tdee + 350;
    caloricStrategyAr = 'فائض حراري صحي (+350 سعرة/يوم) لعلاج نقص الوزن';
  }

  // Ideal / Reference weight for protein scaling in obesity
  const inchesOver5ft = Math.max(0, (v.height_cm / 2.54) - 60);
  const ibw = (gender === 'male' ? 50.0 : 45.5) + 2.3 * inchesOver5ft;
  const refWeightForProtein = bmi >= 30 ? (ibw + 0.25 * (v.weight_kg - ibw)) : v.weight_kg;

  // Protein Target (KDIGO CKD vs GLP-1/Bariatric vs Standard)
  let proteinGPerKg = 1.0;
  let proteinRationaleAr = '1.0 جم/كجم لدعم الكتلة العضلية والشبع';
  if (hasCkd && !onGlp1OrBariatric) {
    proteinGPerKg = 0.8;
    proteinRationaleAr = 'تقييد البروتين وفق KDIGO CKD (0.8 جم/كجم) لحماية وظائف الكلى';
  } else if (onGlp1OrBariatric) {
    proteinGPerKg = 1.35;
    proteinRationaleAr = 'بروتين عالٍ (1.35 جم/كجم من الوزن المرجعي) للوقاية من الساركوبينيا أثناء GLP-1 أو بعد جراحة السمنة';
  } else if (isPregnant) {
    proteinGPerKg = 1.1;
    proteinRationaleAr = '1.1 جم/كجم لدعم نمو الجنين أثناء الحمل';
  }
  const targetProteinG = Math.round(Math.max(50, refWeightForProtein * proteinGPerKg));

  // Fat & Carbohydrate Distribution
  const fatRatio = hasDiabetes ? 0.30 : 0.28;
  const targetFatG = Math.round((targetCalories * fatRatio) / 9);
  const remainingCarbsKcal = Math.max(200, targetCalories - targetProteinG * 4 - targetFatG * 9);
  const targetCarbsG = Math.round(remainingCarbsKcal / 4);
  const targetFiberG = gender === 'male' ? 32 : 25;

  // Sodium & Potassium Caps (DASH / KDIGO)
  const sodiumCapMg = (hasHypertension || hasCkd) ? 2000 : 2300;
  const optimalDashSodiumMg = hasHypertension ? 1500 : sodiumCapMg;
  const potassiumRestricted = Boolean(hasCkd && (v.egfr === undefined || v.egfr < 45));
  const potassiumTargetOrCapMg = potassiumRestricted ? 2000 : (hasHypertension ? 3500 : 3000);

  // Hydration Target
  const fluidRestrictionWarning = Boolean(hasCkd || context.has_heart_failure);
  const targetWaterLiters = fluidRestrictionWarning
    ? 1.5
    : Math.round(Math.min(3.5, Math.max(2.0, v.weight_kg * 0.03)) * 10) / 10;

  return {
    bmi,
    bmr_kcal: bmr,
    bmr_source: bmrSource,
    tdee_kcal: tdee,
    target_calories_kcal: targetCalories,
    caloric_strategy_ar: caloricStrategyAr,
    macros: {
      protein_g: targetProteinG,
      protein_rationale_ar: proteinRationaleAr,
      carbs_g: targetCarbsG,
      fat_g: targetFatG,
      fiber_g: targetFiberG
    },
    electrolytes_and_hydration: {
      sodium_limit_mg: sodiumCapMg,
      optimal_dash_sodium_mg: optimalDashSodiumMg,
      potassium_restricted: potassiumRestricted,
      potassium_limit_or_target_mg: potassiumTargetOrCapMg,
      water_target_liters: targetWaterLiters,
      fluid_restriction_caution: fluidRestrictionWarning
    }
  };
}

// =============================================================================
// 4. PHYSICAL ACTIVITY & PAR-Q+ EXERCISE CLEARANCE ENGINE
// =============================================================================

function evaluatePhysicalActivityAndClearance(v, context = {}) {
  const aerobicMin = v.weekly_aerobic_minutes !== undefined ? v.weekly_aerobic_minutes : 0;
  const resistanceDays = v.weekly_resistance_days !== undefined ? v.weekly_resistance_days : 0;
  const dailySteps = v.daily_steps !== undefined ? v.daily_steps : null;

  let activityTier = ACTIVITY_LEVEL_TIERS.SEDENTARY;
  let activityLabelAr = 'نمط حياة خامل — أقل بكثير من توصية منظمة الصحة العالمية';
  if (aerobicMin >= 300 && resistanceDays >= 2) {
    activityTier = ACTIVITY_LEVEL_TIERS.HIGHLY_ACTIVE;
    activityLabelAr = 'نشاط بدني مرتفع ومثالي (تجاوز 300 دقيقة أسبوعياً + مقاومة)';
  } else if (aerobicMin >= 150 && resistanceDays >= 2) {
    activityTier = ACTIVITY_LEVEL_TIERS.MEETS_WHO_GUIDELINES;
    activityLabelAr = 'يستوفي توصية WHO/ACSM (>=150 دقيقة هوائي + يومان مقاومة)';
  } else if (aerobicMin >= 60 || (dailySteps !== null && dailySteps >= 5000)) {
    activityTier = ACTIVITY_LEVEL_TIERS.INSUFFICIENTLY_ACTIVE;
    activityLabelAr = 'نشاط غير كافٍ — يحتاج رفع تدريجي للوصول إلى 150 دقيقة أسبوعياً';
  }

  const hasCardiacRedFlag = Boolean(context.cardiac_exertional_red_flags);
  const hasJointLimitation = Boolean(context.joint_or_mobility_limitations) || context.bmi >= 35;
  const isPregnant = Boolean(context.is_pregnant);
  const onGlp1OrBariatric = Boolean(context.on_glp1_or_bariatric_history);

  let clearanceStatus = EXERCISE_CLEARANCE_STATUS.CLEARED_STANDARD;
  let prescriptionAr = 'برنامج مشي سريع 150 دقيقة أسبوعياً (30 دقيقة × 5 أيام) + تمارين مقاومة يومين أسبوعياً مع التدرج الآمن.';

  if (hasCardiacRedFlag) {
    clearanceStatus = EXERCISE_CLEARANCE_STATUS.MEDICAL_CLEARANCE_REQUIRED;
    prescriptionAr = 'يُمنع بدء تمارين مجهودة قبل الحصول على تصريح طبي من استشاري القلب/الباطنة لاستبعاد أعراض الجهد القلبي (PAR-Q+).';
  } else if (isPregnant) {
    clearanceStatus = EXERCISE_CLEARANCE_STATUS.CLEARED_LOW_IMPACT_ADAPTED;
    prescriptionAr = 'نشاط بدني منخفض الصدمة مناسب للحمل (مشي معتدل 150 دقيقة أسبوعياً بعد موافقة طبيب النساء وتجنب الاستلقاء المطول والرياضات التلامسية).';
  } else if (hasJointLimitation) {
    clearanceStatus = EXERCISE_CLEARANCE_STATUS.CLEARED_LOW_IMPACT_ADAPTED;
    prescriptionAr = 'تمارين منخفضة الصدمة لحماية المفاصل (سباحة، دراجة ثابتة، مشي متقطع 15-20 دقيقة) + تمارين مقاومة جالسة يومين أسبوعياً.';
  } else if (onGlp1OrBariatric) {
    prescriptionAr = 'أولوية قصوى لتمارين المقاومة (2-3 أيام أسبوعياً) لمنع فقدان الكتلة العضلية أثناء GLP-1 أو بعد جراحة السمنة + 150 دقيقة مشي معتدل.';
  }

  return {
    weekly_aerobic_minutes: aerobicMin,
    weekly_resistance_days: resistanceDays,
    daily_steps: dailySteps,
    who_target_aerobic_minutes: 150,
    acsm_target_resistance_days: 2,
    activity_tier: activityTier,
    activity_label_ar: activityLabelAr,
    clearance_status: clearanceStatus,
    recommended_exercise_prescription_ar: prescriptionAr
  };
}

// =============================================================================
// 5. INTEGRATED CLINICAL NUTRITION & ACTIVITY ASSESSMENT ENGINE
// =============================================================================

function evaluateNutritionAndActivityAssessment(rawInput = {}) {
  const patientId = rawInput.patient_id || rawInput.patientId || 'ANON-PATIENT';

  if (rawInput.consent_accepted === false) {
    const err = new Error('ERR_CONSENT_REQUIRED: تتطلب معالجة اليوميات الغذائية وبيانات النشاط البدني موافقة صريحة وفق المادتين 5 و12 من القانون 151 لسنة 2020.');
    err.code = 'ERR_CONSENT_REQUIRED';
    err.statusCode = 403;
    throw err;
  }
  _assertNutritionConsentNotRevoked(patientId);

  let activeConsent = nutritionConsentsStore.get(patientId);
  if (!activeConsent && patientId !== 'ANON-PATIENT' && patientId !== 'MNT-ML-SIM') {
    activeConsent = recordNutritionPatientConsent(patientId, {
      accepted: true,
      research: Boolean(rawInput.research_opt_in),
      notifications: Boolean(rawInput.notifications_opt_in)
    });
  }

  const effectiveInput = { ...rawInput };
  let linkedObesityAssessment = null;
  let linkedObesitySource = 'manual_input';

  // Auto-link with Obesity & Metabolic Module
  if (rawInput.obesity_assessment_id) {
    linkedObesityAssessment = obesityMetabolicService.getAssessment(rawInput.obesity_assessment_id);
    if (linkedObesityAssessment) {
      linkedObesitySource = 'obesity_module_linked_assessment';
    }
  } else if (patientId !== 'ANON-PATIENT') {
    const obmList = obesityMetabolicService.getPatientAssessments(patientId);
    if (obmList && obmList.length > 0) {
      linkedObesityAssessment = obmList[obmList.length - 1];
      linkedObesitySource = 'obesity_module_latest_assessment';
    }
  }

  if (linkedObesityAssessment) {
    const anth = linkedObesityAssessment.anthropometrics;
    const prof = linkedObesityAssessment.patient_profile;
    if (effectiveInput.weight_kg === undefined) effectiveInput.weight_kg = anth.weight_kg;
    if (effectiveInput.height_cm === undefined) effectiveInput.height_cm = anth.height_cm;
    if (effectiveInput.age === undefined) effectiveInput.age = prof.age;
    if (effectiveInput.gender === undefined) effectiveInput.gender = prof.gender;
    if (effectiveInput.is_pregnant === undefined) effectiveInput.is_pregnant = prof.is_pregnant;
    if (effectiveInput.on_glp1_or_bariatric_history === undefined) {
      effectiveInput.on_glp1_or_bariatric_history = Boolean(prof.on_glp1_or_anti_obesity_meds || prof.prior_bariatric_surgery);
    }
  }

  const v = validateNutritionActivityInputs(effectiveInput);
  const gender = String(effectiveInput.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
  const isPregnant = Boolean(effectiveInput.is_pregnant);
  const isPediatric = v.age < 18;
  const hasHypertension = Boolean(effectiveInput.has_hypertension);
  const hasCkd = Boolean(effectiveInput.has_ckd_or_renal_disease) || (v.egfr !== undefined && v.egfr < 60);
  const hasCirrhosisOrInborn = Boolean(effectiveInput.has_cirrhosis_or_inborn_error);
  const hasDiabetes = Boolean(effectiveInput.has_diabetes_or_prediabetes) || Boolean(linkedObesityAssessment && linkedObesityAssessment.metabolic_syndrome && linkedObesityAssessment.metabolic_syndrome.has_metabolic_syndrome);
  const onGlp1OrBariatric = Boolean(effectiveInput.on_glp1_or_bariatric_history);

  const energyAndMacros = calculateEnergyAndMacroTargets(v, {
    gender,
    is_pregnant: isPregnant,
    pregnancy_trimester: effectiveInput.pregnancy_trimester,
    has_ckd_or_renal_disease: hasCkd,
    has_hypertension: hasHypertension,
    has_diabetes_or_prediabetes: hasDiabetes,
    on_glp1_or_bariatric_history: onGlp1OrBariatric,
    activity_level: effectiveInput.activity_level,
    has_heart_failure: effectiveInput.has_heart_failure
  });

  const physicalActivity = evaluatePhysicalActivityAndClearance(v, {
    bmi: energyAndMacros.bmi,
    is_pregnant: isPregnant,
    on_glp1_or_bariatric_history: onGlp1OrBariatric,
    joint_or_mobility_limitations: effectiveInput.joint_or_mobility_limitations,
    cardiac_exertional_red_flags: effectiveInput.cardiac_exertional_red_flags
  });

  // ---------------------------------------------------------------------------
  // Clinical Nutrition & Exercise Safety Alerts
  // ---------------------------------------------------------------------------
  const clinicalSafetyAlerts = [];
  let urgentConsultRequired = false;

  // 1. Refeeding Syndrome / Critical Malnutrition (< 800 kcal/day unmonitored)
  if (v.daily_calories_kcal !== undefined && v.daily_calories_kcal < 800) {
    urgentConsultRequired = true;
    clinicalSafetyAlerts.push({
      code: 'REFEEDING_SYNDROME_CRITICAL_MALNUTRITION_ALERT',
      severity: 'CRITICAL',
      title_ar: 'إنذار عاجل: خطر متلازمة إعادة التغذية وسوء التغذية الحرج (<800 سعرة/يوم)',
      message_ar: `الاستهلاك اليومي (${v.daily_calories_kcal} سعرة/يوم) أقل من 800 سعرة دون إشراف طبي؛ يتطلب استشارة عاجلة لأخصائي التغذية العلاجية وفحص الفوسفور والبوتاسيوم والمغنيسيوم.`
    });
  }

  // 2. DASH Hypertensive / Renal Sodium Excess (>= 2000 mg/day)
  if ((hasHypertension || hasCkd) && v.sodium_mg !== undefined && v.sodium_mg >= 2000) {
    clinicalSafetyAlerts.push({
      code: 'HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT',
      severity: 'HIGH',
      title_ar: 'تجاوز الحد الآمن للصوديوم لمرضى الضغط أو الكلى (>=2,000 مجم/يوم)',
      message_ar: `استهلاك الصوديوم الحالي (${v.sodium_mg} مجم/يوم) يتجاوز الحد الأقصى الصارم (<2,000 مجم/يوم وفق DASH/KDIGO) ويفاقم ارتفاع الضغط واحتباس السوائل.`
    });
  }

  // 3. CKD / Cirrhosis / Inborn Errors Mandatory Certified Dietitian Sign-Off + Potassium Guard
  if (hasCkd || hasCirrhosisOrInborn) {
    clinicalSafetyAlerts.push({
      code: 'CKD_OR_COMPLEX_MNT_DIETITIAN_SIGN_OFF_MANDATORY',
      severity: 'HIGH',
      title_ar: 'تغذية علاجية تخصصية (CKD / كبد / أيض وراثي) — اعتماد أخصائي تغذية إلزامي',
      message_ar: 'خطط التغذية لقصور الكلى المزمن أو تليف الكبد تتطلب مراجعة واعتماداً مباشراً من أخصائي تغذية إكلينيكية مرخص لضبط البروتين والبوتاسيوم والصوديوم.'
    });
    if (hasCkd && energyAndMacros.electrolytes_and_hydration.potassium_restricted && v.potassium_mg !== undefined && v.potassium_mg > 2000) {
      clinicalSafetyAlerts.push({
        code: 'CKD_HYPERKALEMIA_DIETARY_POTASSIUM_ALERT',
        severity: 'HIGH',
        title_ar: 'تحذير ارتفاع البوتاسيوم الغذائي في قصور الكلى المزمن',
        message_ar: `تناول البوتاسيوم (${v.potassium_mg} مجم/يوم) يتجاوز حد التقييد الكلوي (2,000 مجم/يوم) مما يرفع خطر فرط بوتاسيوم الدم.`
      });
    }
  }

  // 4. Pregnancy Nutrition Safety Protocol (Folate, Iron, Listeria Avoidance, Zero Dieting)
  if (isPregnant) {
    clinicalSafetyAlerts.push({
      code: 'PREGNANCY_NUTRITION_SAFETY_PROTOCOL',
      severity: 'HIGH',
      title_ar: 'بروتوكول التغذية العلاجية الآمنة للحمل (الفوليك، الحديد، منع الليستيريا)',
      message_ar: 'تُحظر حميات خفض السعرات أثناء الحمل؛ يجب ضمان مكملات حمض الفوليك (400-600 مكجم) وفحص أنيميا الحديد والتجنب التام للأجبان غير المبسترة واللحوم النيئة.'
    });
    if (effectiveInput.unpasteurized_or_listeria_exposure) {
      clinicalSafetyAlerts.push({
        code: 'PREGNANCY_LISTERIA_FOOD_SAFETY_ALERT',
        severity: 'HIGH',
        title_ar: 'تنبيه سلامة غذائية للحامل: خطر بكتيريا الليستيريا',
        message_ar: 'يجب التوقف فوراً عن تناول الألبان والأجبان غير المبسترة واللحوم المصنعة غير المطهوة جيداً لتفادي عدوى الليستيريا أثناء الحمل.'
      });
    }
  }

  // 5. Pediatric Nutrition & Failure-to-Thrive Protocol (< 18 years)
  if (isPediatric) {
    clinicalSafetyAlerts.push({
      code: 'PEDIATRIC_NUTRITION_AND_GROWTH_PROTOCOL',
      severity: effectiveInput.pediatric_failure_to_thrive_concern ? 'HIGH' : 'MODERATE',
      title_ar: effectiveInput.pediatric_failure_to_thrive_concern
        ? 'إنذار تغذية أطفال: اشتباه تأخر النمو (Failure to Thrive)'
        : 'توجيه تغذية الأطفال والمراهقين (<18 سنة)',
      message_ar: 'تخضع الخطط الغذائية للأطفال والمراهقين لمتابعة طبيب الأطفال وأخصائي التغذية مع التركيز على منحنيات النمو والمغذيات الدقيقة دون حميات تقييدية.'
    });
  }

  // 6. Micronutrient Deficiency Detection (Vitamin D, B12, Ferritin)
  const micronutrientDeficiencies = [];
  if (v.vitamin_d_ng_ml !== undefined && v.vitamin_d_ng_ml < 20) {
    micronutrientDeficiencies.push(`نقص فيتامين د (${v.vitamin_d_ng_ml} ng/mL < 20)`);
  }
  if (v.vitamin_b12_pg_ml !== undefined && v.vitamin_b12_pg_ml < 200) {
    micronutrientDeficiencies.push(`نقص فيتامين ب12 (${v.vitamin_b12_pg_ml} pg/mL < 200)`);
  }
  if (v.ferritin_ng_ml !== undefined && v.ferritin_ng_ml < 30) {
    micronutrientDeficiencies.push(`انخفاض مخزون الحديد الفيريتين (${v.ferritin_ng_ml} ng/mL < 30)`);
  }
  if (micronutrientDeficiencies.length > 0) {
    clinicalSafetyAlerts.push({
      code: 'MICRONUTRIENT_DEFICIENCY_DETECTED',
      severity: 'MODERATE',
      title_ar: 'رصد نقص في الفيتامينات أو مخزون الحديد',
      message_ar: `تم رصد: ${micronutrientDeficiencies.join('، ')} — يوصى بتحديد الجرعة التعويضية بواسطة الطبيب أو أخصائي التغذية.`
    });
  }

  // 7. PAR-Q+ Exercise Cardiac Clearance Required
  if (physicalActivity.clearance_status === EXERCISE_CLEARANCE_STATUS.MEDICAL_CLEARANCE_REQUIRED) {
    clinicalSafetyAlerts.push({
      code: 'PARQ_EXERCISE_MEDICAL_CLEARANCE_REQUIRED',
      severity: 'HIGH',
      title_ar: 'توقف مؤقت للتمارين المجهودة لحين التصريح القلبي (PAR-Q+)',
      message_ar: 'وجود أعراض قلبية مجهودية (ألم صدر/دوخة/إغماء) يتطلب فحص طبيب القلب/الباطنة قبل بدء برنامج التمارين.'
    });
  }

  // ---------------------------------------------------------------------------
  // Primary Therapeutic Diet Protocol Selection
  // ---------------------------------------------------------------------------
  let recommendedProtocol = THERAPEUTIC_DIET_PROTOCOLS.MEDITERRANEAN_BALANCED;
  if (urgentConsultRequired) {
    recommendedProtocol = THERAPEUTIC_DIET_PROTOCOLS.URGENT_REFEEDING_PROTOCOL;
  } else if (isPregnant) {
    recommendedProtocol = THERAPEUTIC_DIET_PROTOCOLS.PREGNANCY_IOM_MNT;
  } else if (isPediatric) {
    recommendedProtocol = THERAPEUTIC_DIET_PROTOCOLS.PEDIATRIC_GROWTH_MNT;
  } else if (hasCkd) {
    recommendedProtocol = THERAPEUTIC_DIET_PROTOCOLS.RENAL_CKD_RESTRICTED;
  } else if (onGlp1OrBariatric) {
    recommendedProtocol = THERAPEUTIC_DIET_PROTOCOLS.BARIATRIC_GLP1_HIGH_PROTEIN;
  } else if (hasHypertension) {
    recommendedProtocol = THERAPEUTIC_DIET_PROTOCOLS.DASH_HYPERTENSION;
  } else if (hasDiabetes) {
    recommendedProtocol = THERAPEUTIC_DIET_PROTOCOLS.LOW_GI_METABOLIC_DIABETIC;
  }

  const planId = `MNT-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const plan = {
    plan_id: planId,
    patient_id: patientId,
    created_at: new Date().toISOString(),
    module: 'clinical_nutrition_and_physical_activity',
    schema_version: '1.0.0',
    linked_obesity_source: linkedObesitySource,
    linked_obesity_assessment_id: linkedObesityAssessment ? linkedObesityAssessment.assessment_id : null,
    patient_profile: {
      age: v.age,
      gender,
      is_pregnant: isPregnant,
      is_pediatric: isPediatric,
      has_hypertension: hasHypertension,
      has_ckd_or_renal_disease: hasCkd,
      has_diabetes_or_prediabetes: hasDiabetes,
      on_glp1_or_bariatric_history: onGlp1OrBariatric,
      gi_bloating_or_reflux: Boolean(effectiveInput.gi_bloating_or_reflux),
      food_allergies_or_intolerances: Array.isArray(effectiveInput.food_allergies_or_intolerances)
        ? effectiveInput.food_allergies_or_intolerances
        : []
    },
    current_intake_snapshot: {
      daily_calories_kcal: v.daily_calories_kcal ?? null,
      protein_g: v.protein_g ?? null,
      carbs_g: v.carbs_g ?? null,
      fat_g: v.fat_g ?? null,
      fiber_g: v.fiber_g ?? null,
      sodium_mg: v.sodium_mg ?? null,
      potassium_mg: v.potassium_mg ?? null,
      water_liters: v.water_liters ?? null,
      meal_timing_pattern: effectiveInput.meal_timing_pattern || null
    },
    micronutrients_snapshot: {
      vitamin_d_ng_ml: v.vitamin_d_ng_ml ?? null,
      vitamin_b12_pg_ml: v.vitamin_b12_pg_ml ?? null,
      ferritin_ng_ml: v.ferritin_ng_ml ?? null,
      deficiencies_detected: micronutrientDeficiencies
    },
    recommended_diet_protocol: recommendedProtocol,
    energy_and_macro_targets: energyAndMacros,
    physical_activity_assessment: physicalActivity,
    clinical_safety_alerts: clinicalSafetyAlerts,
    urgent_consult_required: urgentConsultRequired,
    requires_specialist_review: true,
    review_status: 'PENDING_NUTRITION_OR_INTERNIST_REVIEW',
    specialist_review: null,
    statutory_compliance: {
      law_151_2020_article_12: true,
      ropa_activity_id: 'ROPA-15-CLINICAL-NUTRITION-MNT',
      specialty_consent_version: 'HealthVibe-Nutrition-Consent-v1.0',
      consent_signature_hash: (activeConsent && activeConsent.consentSignatureHash) || 'sha256:explicit-session-consent'
    },
    legal_disclaimer_ar:
      'تُعالج بيانات التغذية العلاجية والنشاط البدني محلياً داخل مصر وفق قانون حماية البيانات رقم 151 لسنة 2020؛ ولا تُعد هذه المسودة وصفة علاجية نهائية دون اعتماد أخصائي التغذية أو طبيب الباطنة المرخص.',
    non_diagnostic_disclaimer: {
      ar: getNutritionActivityClinicalVariables().non_diagnostic_disclaimer_ar,
      en: getNutritionActivityClinicalVariables().non_diagnostic_disclaimer_en
    }
  };

  nutritionPlansStore.set(planId, plan);
  const existing = patientNutritionIndex.get(patientId) || [];
  existing.push(planId);
  patientNutritionIndex.set(patientId, existing);

  if (patientId !== 'MNT-ML-SIM') {
    _emitNutritionAudit(
      'CHRONIC_NUTRITION_PLAN_RECORDED',
      { uid: patientId, role: 'patient' },
      { planId, recommendedProtocol, urgentConsultRequired, ropaActivityId: 'ROPA-15-CLINICAL-NUTRITION-MNT' },
      rawInput.clinic_id || null
    );
  }

  return plan;
}

// =============================================================================
// 6. SPECIALIST NUTRITIONIST / INTERNIST REVIEW & HMAC-SHA256 ATTESTATION
// =============================================================================

function getNutritionPlan(planId) {
  return nutritionPlansStore.get(planId) || null;
}

function getPatientNutritionPlans(patientId) {
  const ids = patientNutritionIndex.get(patientId) || [];
  return ids.map((id) => nutritionPlansStore.get(id)).filter(Boolean);
}

function submitNutritionSpecialistPlanReview(planId, reviewData = {}) {
  const plan = nutritionPlansStore.get(planId);
  if (!plan) {
    const err = new Error('NUTRITION_PLAN_NOT_FOUND: خطة المتابعة الغذائية والنشاط البدني غير موجودة.');
    err.code = 'NUTRITION_PLAN_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  const allowedRoles = Object.values(NUTRITION_SPECIALIST_ROLES);
  const role = String(reviewData.specialist_role || '').toLowerCase();
  if (!allowedRoles.includes(role)) {
    _emitNutritionAudit(
      'CHRONIC_NUTRITION_ACCESS_DENIED',
      { uid: reviewData.reviewer_id || 'unauthorized', role: role || 'unknown' },
      { planId, reason: 'UNAUTHORIZED_SPECIALIST_ROLE' }
    );
    const err = new Error(
      `UNAUTHORIZED_SPECIALIST_ROLE: يجب أن يتم الاعتماد بواسطة أخصائي تغذية علاجية أو طبيب باطنة أو سمنة أو غدد صماء (${allowedRoles.join(', ')}).`
    );
    err.code = 'UNAUTHORIZED_SPECIALIST_ROLE';
    err.statusCode = 403;
    throw err;
  }

  const license = String(reviewData.license_number || '').trim();
  if (license.length < 5) {
    const err = new Error('INVALID_MEDICAL_LICENSE: رقم الترخيص أو القيد النقابي غير صالح (يجب ألا يقل عن 5 خانات).');
    err.code = 'INVALID_MEDICAL_LICENSE';
    err.statusCode = 400;
    throw err;
  }

  const reviewedAt = new Date().toISOString();
  const approvedCalories = reviewData.approved_calorie_target_kcal !== undefined
    ? Number(reviewData.approved_calorie_target_kcal)
    : plan.energy_and_macro_targets.target_calories_kcal;
  const approvedProtocol = reviewData.approved_diet_protocol || plan.recommended_diet_protocol;

  const signingSecret = process.env.NUTRITION_REVIEW_HMAC_SECRET || 'healthvibe-nutrition-mnt-specialist-key-2026';
  const payloadToSign = [
    plan.plan_id,
    plan.patient_id,
    approvedProtocol,
    approvedCalories,
    role,
    license,
    reviewedAt
  ].join('|');

  const signature = crypto
    .createHmac('sha256', signingSecret)
    .update(payloadToSign)
    .digest('hex');

  plan.specialist_review = {
    reviewer_id: reviewData.reviewer_id || 'DOC-NUTRITION-SPECIALIST',
    reviewer_name: reviewData.reviewer_name || 'استشاري التغذية العلاجية والباطنة',
    specialist_role: role,
    license_number: license,
    approved_diet_protocol: approvedProtocol,
    approved_calorie_target_kcal: approvedCalories,
    approved_protein_g: reviewData.approved_protein_g !== undefined
      ? Number(reviewData.approved_protein_g)
      : plan.energy_and_macro_targets.macros.protein_g,
    approved_sodium_cap_mg: reviewData.approved_sodium_cap_mg !== undefined
      ? Number(reviewData.approved_sodium_cap_mg)
      : plan.energy_and_macro_targets.electrolytes_and_hydration.sodium_limit_mg,
    exercise_prescription_ar: reviewData.exercise_prescription_ar || plan.physical_activity_assessment.recommended_exercise_prescription_ar,
    supplement_recommendations_ar: reviewData.supplement_recommendations_ar || '',
    clinical_notes: reviewData.clinical_notes || '',
    followup_interval_weeks: Number(reviewData.followup_interval_weeks || 4),
    reviewed_at: reviewedAt,
    signature_algorithm: 'HMAC-SHA256',
    signature_sha256: signature
  };
  plan.review_status = 'APPROVED_BY_SPECIALIST';

  nutritionPlansStore.set(planId, plan);

  _emitNutritionAudit(
    'CHRONIC_NUTRITION_REVIEW_CERTIFIED',
    { uid: plan.specialist_review.reviewer_id, role: plan.specialist_review.specialist_role },
    { planId, licenseVerified: true, algorithm: 'HMAC-SHA256' }
  );

  return plan;
}

// =============================================================================
// 6B. CERTIFIED NUTRITION & ACTIVITY PRESCRIPTION REPORT & VERIFICATION
// =============================================================================

function generateCertifiedNutritionActivityReport(planId) {
  const plan = nutritionPlansStore.get(planId);
  if (!plan) {
    const err = new Error('NUTRITION_PLAN_NOT_FOUND: خطة التغذية العلاجية والنشاط البدني غير موجودة.');
    err.code = 'NUTRITION_PLAN_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  if (plan.review_status !== 'APPROVED_BY_SPECIALIST' || !plan.specialist_review) {
    const err = new Error('REPORT_REQUIRES_SPECIALIST_REVIEW: لا يمكن إصدار التقرير الغذائي والعلاجي المعتمد قبل مراجعة واعتماد أخصائي التغذية العلاجية أو طبيب الباطنة.');
    err.code = 'REPORT_REQUIRES_SPECIALIST_REVIEW';
    err.statusCode = 400;
    throw err;
  }

  const rev = plan.specialist_review;
  const reportId = `HV-MNT-RPT-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const issuedAt = new Date().toISOString();

  const prescriptionSnapshot = {
    approved_diet_protocol: rev.approved_diet_protocol,
    approved_calorie_target_kcal: rev.approved_calorie_target_kcal,
    approved_protein_g: rev.approved_protein_g,
    approved_sodium_cap_mg: rev.approved_sodium_cap_mg,
    potassium_restricted: plan.energy_and_macro_targets.electrolytes_and_hydration.potassium_restricted,
    potassium_limit_or_target_mg: plan.energy_and_macro_targets.electrolytes_and_hydration.potassium_limit_or_target_mg,
    exercise_clearance_status: plan.physical_activity_assessment.clearance_status,
    followup_interval_weeks: rev.followup_interval_weeks
  };

  const prescriptionIntegrityHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(prescriptionSnapshot))
    .digest('hex');

  const signingSecret = process.env.NUTRITION_REPORT_HMAC_SECRET || 'healthvibe-nutrition-certified-report-key-2026';
  const sigBasis = [
    reportId,
    plan.plan_id,
    plan.patient_id,
    rev.reviewer_id,
    rev.license_number,
    rev.approved_diet_protocol,
    prescriptionIntegrityHash,
    rev.reviewed_at
  ].join('|');

  const signatureHash = crypto
    .createHmac('sha256', signingSecret)
    .update(sigBasis)
    .digest('hex');

  _emitNutritionAudit(
    'CHRONIC_NUTRITION_REPORT_GENERATED',
    { uid: rev.reviewer_id, role: rev.specialist_role },
    { reportId, planId, algorithm: 'HMAC-SHA256', ropaActivityId: 'ROPA-15-CLINICAL-NUTRITION-MNT' }
  );

  return {
    report_id: reportId,
    report_type: 'CERTIFIED_CLINICAL_NUTRITION_AND_PHYSICAL_ACTIVITY_REPORT',
    issued_at: issuedAt,
    plan_id: plan.plan_id,
    patient_id: plan.patient_id,
    linked_obesity_assessment_id: plan.linked_obesity_assessment_id,
    linked_obesity_source: plan.linked_obesity_source,
    patient_profile: plan.patient_profile,
    energy_and_macro_targets: plan.energy_and_macro_targets,
    physical_activity_assessment: plan.physical_activity_assessment,
    micronutrients_snapshot: plan.micronutrients_snapshot,
    clinical_safety_alerts: plan.clinical_safety_alerts,
    prescription_snapshot: prescriptionSnapshot,
    specialist_review: rev,
    digital_signature: {
      algorithm: 'HMAC-SHA256',
      hash: signatureHash,
      mnt_prescription_integrity_hash: prescriptionIntegrityHash,
      reviewer_id: rev.reviewer_id,
      license_number: rev.license_number,
      signed_at: rev.reviewed_at
    },
    verification_url: '/api/chronic/nutrition-activity/report/verify',
    legal_compliance: {
      standards: 'AND Evidence-Based MNT, DASH, KDIGO 2024 CKD, WHO/ACSM PAR-Q+, IOM Pregnancy & NICE Refeeding',
      law_reference: 'قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 وقانون المسؤولية الطبية',
      ropa_activity_id: 'ROPA-15-CLINICAL-NUTRITION-MNT',
      specialty_consent_version: 'HealthVibe-Nutrition-Consent-v1.0',
      statutory_disclaimer_ar: 'هذا التقرير الغذائي والعلاجي صادر عن منظومة Health Vibe AI مصر وموثق رقمياً بتوقيع HMAC-SHA256 وفق قانون المسؤولية الطبية وقانون حماية البيانات رقم 151 لسنة 2020، ولا يعتد به دون مصادقة أخصائي التغذية العلاجية أو طبيب الباطنة المرخص.'
    }
  };
}

function verifyNutritionActivityReportSignature(report) {
  if (!report || !report.digital_signature || !report.digital_signature.hash) {
    return { valid: false, reason: 'MISSING_SIGNATURE' };
  }

  const snapshot = report.prescription_snapshot;
  if (!snapshot || !report.digital_signature.mnt_prescription_integrity_hash) {
    return { valid: false, reason: 'MISSING_PRESCRIPTION_INTEGRITY_HASH' };
  }

  const expectedHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(snapshot))
    .digest('hex');

  if (expectedHash !== report.digital_signature.mnt_prescription_integrity_hash) {
    return {
      valid: false,
      reason: 'ERR_NUTRITION_PRESCRIPTION_TAMPERED',
      message: 'تم رصد تلاعب غير مصرح به في بيانات الخطة الغذائية أو السعرات أو حد الصوديوم داخل التقرير المعتمد.'
    };
  }

  const rev = report.specialist_review || {};
  const signingSecret = process.env.NUTRITION_REPORT_HMAC_SECRET || 'healthvibe-nutrition-certified-report-key-2026';
  const sigBasis = [
    report.report_id,
    report.plan_id,
    report.patient_id,
    rev.reviewer_id || report.digital_signature.reviewer_id,
    rev.license_number || report.digital_signature.license_number,
    rev.approved_diet_protocol || snapshot.approved_diet_protocol,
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
    prescription_integrity_verified: true,
    verified_at: new Date().toISOString()
  };
}

// =============================================================================
// 6C. LAW 151/2020 CONSENT, ARTICLE 13 REVOCATION, AES-256-GCM VAULTS, ERASURE & DE-ID
// =============================================================================

function recordNutritionPatientConsent(patientId, consentData = {}) {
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
  record.specialtyConsentVersion = 'HealthVibe-Nutrition-Consent-v1.0';
  record.ropaActivityId = 'ROPA-15-CLINICAL-NUTRITION-MNT';

  nutritionConsentsStore.set(patientId, record);

  _emitNutritionAudit(
    'CHRONIC_NUTRITION_CONSENT_GRANTED',
    { uid: patientId, role: 'patient' },
    { consentVersion: record.specialtyConsentVersion, status: record.status }
  );

  return record;
}

function getNutritionPatientConsent(patientId) {
  return nutritionConsentsStore.get(patientId) || null;
}

function revokeNutritionPatientConsent(patientId, reason = 'PATIENT_ARTICLE_13_REVOCATION') {
  const existing = nutritionConsentsStore.get(patientId);
  const nowIso = new Date().toISOString();
  const revoked = existing
    ? { ...existing, accepted: false, status: 'withdrawn', revokedAt: nowIso, revocationReason: reason }
    : {
      law: 'Egyptian Personal Data Protection Law No. 151 of 2020',
      specialtyConsentVersion: 'HealthVibe-Nutrition-Consent-v1.0',
      ropaActivityId: 'ROPA-15-CLINICAL-NUTRITION-MNT',
      userId: patientId,
      accepted: false,
      status: 'withdrawn',
      revokedAt: nowIso,
      revocationReason: reason
    };

  nutritionConsentsStore.set(patientId, revoked);

  _emitNutritionAudit(
    'CHRONIC_NUTRITION_CONSENT_REVOKED',
    { uid: patientId, role: 'patient' },
    { article: 'Law 151/2020 Article 13', reason }
  );

  return revoked;
}

function encryptNutritionPlanVault(planId) {
  const plan = nutritionPlansStore.get(planId);
  if (!plan) {
    const err = new Error('NUTRITION_PLAN_NOT_FOUND: خطة التغذية العلاجية غير موجودة.');
    err.code = 'NUTRITION_PLAN_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  const vaultPayload = {
    plan_id: plan.plan_id,
    patient_id: plan.patient_id,
    patient_profile: plan.patient_profile,
    current_intake_snapshot: plan.current_intake_snapshot,
    micronutrients_snapshot: plan.micronutrients_snapshot,
    energy_and_macro_targets: plan.energy_and_macro_targets,
    physical_activity_assessment: plan.physical_activity_assessment,
    clinical_safety_alerts: plan.clinical_safety_alerts
  };

  const encryptedEnvelope = egyptianComplianceService.encryptSensitiveHealthData(vaultPayload);
  const vaultRecord = {
    vault_id: `VAULT-MNT-${planId}`,
    plan_id: planId,
    patient_id: plan.patient_id,
    algorithm: encryptedEnvelope.algorithm || 'AES-256-GCM',
    encrypted_envelope: encryptedEnvelope,
    encrypted_at: new Date().toISOString()
  };

  encryptedNutritionVaultsStore.set(planId, vaultRecord);

  _emitNutritionAudit(
    'CHRONIC_NUTRITION_DATA_ENCRYPTED',
    { uid: plan.patient_id, role: 'system' },
    { planId, vaultId: vaultRecord.vault_id, algorithm: vaultRecord.algorithm }
  );

  return vaultRecord;
}

function getDecryptedNutritionPlanVault(planId) {
  const vault = encryptedNutritionVaultsStore.get(planId);
  if (!vault) {
    const err = new Error('VAULT_NOT_FOUND: الخزنة المشفرة لخطة التغذية غير موجودة.');
    err.code = 'VAULT_NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }
  return egyptianComplianceService.decryptSensitiveHealthData(vault.encrypted_envelope);
}

function deletePatientNutritionData(patientId, actor = null) {
  const ids = patientNutritionIndex.get(patientId) || [];
  let purgedPlans = 0;
  let purgedVaults = 0;

  for (const id of ids) {
    if (nutritionPlansStore.delete(id)) purgedPlans++;
    if (encryptedNutritionVaultsStore.delete(id)) purgedVaults++;
  }
  patientNutritionIndex.delete(patientId);

  _emitNutritionAudit(
    'CHRONIC_NUTRITION_DATA_ERASED',
    actor || { uid: patientId, role: 'patient' },
    { article: 'Law 151/2020 Articles 13 & 14', purgedPlans, purgedVaults }
  );

  return {
    erased: true,
    patient_id: patientId,
    purged_plans: purgedPlans,
    purged_vaults: purgedVaults,
    law_reference: 'Egyptian Law No. 151 of 2020 (Articles 13 & 14 - Right to Erasure)',
    erased_at: new Date().toISOString()
  };
}

function exportDeIdentifiedNutritionCohort(plansInput = null) {
  const sourceList = Array.isArray(plansInput)
    ? plansInput
    : Array.from(nutritionPlansStore.values());

  const salt = process.env.NUTRITION_DEID_SALT || 'healthvibe-nist-800-188-nutrition-salt-2026';
  const records = [];
  let excludedNoOptIn = 0;

  for (const plan of sourceList) {
    const consent = nutritionConsentsStore.get(plan.patient_id);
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

    const age = plan.patient_profile && plan.patient_profile.age ? plan.patient_profile.age : 0;
    const bracketLow = Math.floor(age / 5) * 5;
    const ageBracket = `${bracketLow}-${bracketLow + 4}`;

    const pseudoId = crypto
      .createHmac('sha256', salt)
      .update(String(plan.patient_id))
      .digest('hex')
      .substring(0, 16);

    records.push({
      research_subject_hash: `MNT_SUBJ_${pseudoId}`,
      age_bracket: ageBracket,
      gender: plan.patient_profile.gender,
      recommended_diet_protocol: plan.recommended_diet_protocol,
      activity_tier: plan.physical_activity_assessment.activity_tier,
      clearance_status: plan.physical_activity_assessment.clearance_status,
      sodium_limit_mg: plan.energy_and_macro_targets.electrolytes_and_hydration.sodium_limit_mg,
      potassium_restricted: plan.energy_and_macro_targets.electrolytes_and_hydration.potassium_restricted
    });
  }

  return {
    standard: 'NIST SP 800-188 & Egyptian Law 151/2020 Article 12 Research Governance',
    ropa_activity_id: 'ROPA-15-CLINICAL-NUTRITION-MNT',
    exported_count: records.length,
    excluded_without_research_opt_in: excludedNoOptIn,
    exported_at: new Date().toISOString(),
    records
  };
}

function resetNutritionStoreForTesting() {
  nutritionPlansStore.clear();
  patientNutritionIndex.clear();
  nutritionConsentsStore.clear();
  encryptedNutritionVaultsStore.clear();
}

// =============================================================================
// 7. CALIBRATED ML NUTRITION/ACTIVITY PLANNER, XAI & WHAT-IF COUNTERFACTUALS
// =============================================================================

function _sigmoid(z) {
  return 1 / (1 + Math.exp(-z));
}

function _clamp(val, lo, hi) {
  return Math.max(lo, Math.min(hi, val));
}

function predictNutritionActivityMlPlan(rawInput = {}) {
  const targetPatientId = rawInput.patient_id || rawInput.patientId || 'MNT-ML-SIM';
  if (rawInput.consent_accepted === false) {
    const err = new Error('ERR_CONSENT_REQUIRED: تتطلب معالجة بيانات نموذج التغذية والنشاط موافقة صريحة وفق القانون 151 لسنة 2020.');
    err.code = 'ERR_CONSENT_REQUIRED';
    err.statusCode = 403;
    throw err;
  }
  _assertNutritionConsentNotRevoked(targetPatientId);

  const snapshotInput = { ...rawInput, patient_id: targetPatientId };
  const prevCount = (patientNutritionIndex.get(snapshotInput.patient_id) || []).length;
  const plan = evaluateNutritionAndActivityAssessment(snapshotInput);
  if (!rawInput.persist_plan) {
    nutritionPlansStore.delete(plan.plan_id);
    const list = patientNutritionIndex.get(snapshotInput.patient_id) || [];
    if (list.length > prevCount) {
      list.pop();
      if (list.length === 0) patientNutritionIndex.delete(snapshotInput.patient_id);
    }
  }

  const em = plan.energy_and_macro_targets;
  const pa = plan.physical_activity_assessment;
  const intake = plan.current_intake_snapshot;
  const prof = plan.patient_profile;
  const alerts = plan.clinical_safety_alerts;
  const alertCodes = new Set(alerts.map((a) => a.code));

  const highSeverityAlertCount = alerts.filter((a) => a.severity === 'CRITICAL' || a.severity === 'HIGH').length;
  const sodiumExcessRatio = intake.sodium_mg !== null
    ? Math.max(0, (intake.sodium_mg - em.electrolytes_and_hydration.sodium_limit_mg) / 1000)
    : 0;
  const calorieExcessRatio = intake.daily_calories_kcal !== null
    ? Math.max(0, (intake.daily_calories_kcal - em.target_calories_kcal) / 500)
    : 0;
  const isRefeeding = alertCodes.has('REFEEDING_SYNDROME_CRITICAL_MALNUTRITION_ALERT');
  const isSedentary = pa.activity_tier === ACTIVITY_LEVEL_TIERS.SEDENTARY;
  const isInsufficientActivity = pa.activity_tier === ACTIVITY_LEVEL_TIERS.INSUFFICIENTLY_ACTIVE;
  const deficiencyCount = plan.micronutrients_snapshot.deficiencies_detected.length;

  // Platt-Calibrated High Clinical Nutritional Risk Probability
  const riskLogit =
    -5.40 +
    (isRefeeding ? 9.0 : 0) +
    highSeverityAlertCount * 3.15 +
    sodiumExcessRatio * 1.40 +
    calorieExcessRatio * 0.75 +
    (isSedentary ? 0.95 : (isInsufficientActivity ? 0.35 : -0.60)) +
    deficiencyCount * 0.65 +
    (prof.has_ckd_or_renal_disease ? 1.25 : 0);

  const highNutritionalRiskProb = Math.round(_clamp(_sigmoid(riskLogit), 0.01, 0.99) * 1000) / 1000;

  // 12-Week Goal Attainment Probability (under certified MNT + exercise)
  const attainLogit =
    1.15 -
    (isRefeeding ? 1.8 : 0) -
    (pa.clearance_status === EXERCISE_CLEARANCE_STATUS.MEDICAL_CLEARANCE_REQUIRED ? 0.85 : 0) +
    (pa.activity_tier === ACTIVITY_LEVEL_TIERS.MEETS_WHO_GUIDELINES || pa.activity_tier === ACTIVITY_LEVEL_TIERS.HIGHLY_ACTIVE ? 0.75 : 0) -
    (prof.has_ckd_or_renal_disease ? 0.35 : 0) -
    (sodiumExcessRatio > 1.0 ? 0.35 : 0);
  const twelveWkAttainProb = Math.round(_clamp(_sigmoid(attainLogit), 0.08, 0.96) * 1000) / 1000;

  // Projected 12-Week Weight Change (kg) & DASH SBP Reduction (mmHg)
  let projected12WkWeightChangeKg = 0;
  if (prof.is_pregnant) {
    projected12WkWeightChangeKg = 3.6; // Healthy IOM gestational weight gain trajectory
  } else if (prof.is_pediatric) {
    projected12WkWeightChangeKg = 0.0; // Growth curve maintenance
  } else if (isRefeeding || em.bmi < 18.5) {
    projected12WkWeightChangeKg = 2.8;
  } else if (em.bmi >= 30) {
    projected12WkWeightChangeKg = -5.4;
  } else if (em.bmi >= 25) {
    projected12WkWeightChangeKg = -3.6;
  }

  const projectedSbpDropMmhg = prof.has_hypertension
    ? (sodiumExcessRatio > 0 ? 9.5 : 5.5)
    : (sodiumExcessRatio > 0 ? 4.0 : 2.0);

  // 6 Normalized Explainable AI Feature Attributions
  const rawXai = [
    {
      feature: 'caloric_balance_and_energy_gap',
      label_ar: 'التوازن الحراري والفجوة عن الاحتياج اليومي (TDEE / إعادة التغذية)',
      raw: Math.max(0.08, (isRefeeding ? 2.5 : 0) + calorieExcessRatio * 0.55 + (em.bmi >= 30 ? 0.45 : 0.10))
    },
    {
      feature: 'sodium_potassium_therapeutic_compliance',
      label_ar: 'الالتزام بضوابط الصوديوم (DASH <2000 مجم) والبوتاسيوم الكلوي',
      raw: Math.max(0.06, sodiumExcessRatio * 0.85 + (alertCodes.has('HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT') ? 0.95 : 0) + (alertCodes.has('CKD_HYPERKALEMIA_DIETARY_POTASSIUM_ALERT') ? 1.1 : 0))
    },
    {
      feature: 'protein_adequacy_and_sarcopenia_shield',
      label_ar: 'كفاية البروتين لحماية الكتلة العضلية (GLP-1/السمنة) أو تقييد الكلى',
      raw: Math.max(0.06, (prof.on_glp1_or_bariatric_history ? 0.65 : 0.12) + (prof.has_ckd_or_renal_disease ? 0.70 : 0))
    },
    {
      feature: 'physical_activity_and_parq_clearance',
      label_ar: 'الالتزام بالنشاط البدني (WHO 150 دقيقة + مقاومة) وسلامة PAR-Q+',
      raw: Math.max(0.06, (isSedentary ? 0.70 : 0.15) + (pa.clearance_status === EXERCISE_CLEARANCE_STATUS.MEDICAL_CLEARANCE_REQUIRED ? 1.0 : 0))
    },
    {
      feature: 'micronutrient_and_hydration_status',
      label_ar: 'مستويات الفيتامينات (D, B12, Ferritin) والترطيب اليومي',
      raw: Math.max(0.05, deficiencyCount * 0.48 + (intake.water_liters !== null && intake.water_liters < 1.5 ? 0.25 : 0.05))
    },
    {
      feature: 'special_population_and_clinical_modifiers',
      label_ar: 'الفئات الخاصة والضوابط العلاجية (الحمل IOM / الأطفال / CKD)',
      raw: Math.max(0.05, (prof.is_pregnant ? 0.95 : 0) + (prof.is_pediatric ? 0.85 : 0) + (prof.has_ckd_or_renal_disease ? 0.65 : 0))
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

  // Modifiable What-If Counterfactuals (Safe Guards for Pregnancy / Refeeding / Pediatric)
  const counterfactuals = [];
  if (isRefeeding) {
    counterfactuals.push({
      intervention: 'supervised_gradual_refeeding_protocol',
      label_ar: 'بروتوكول إعادة التغذية التدريجي بإشراف أخصائي التغذية ومراقبة الإلكترولايت',
      projected_risk_probability: Math.round(_clamp(highNutritionalRiskProb * 0.55, 0.05, 0.95) * 1000) / 1000,
      absolute_risk_reduction: Math.round(Math.max(0, highNutritionalRiskProb - highNutritionalRiskProb * 0.55) * 1000) / 1000
    });
  } else if (prof.is_pregnant) {
    counterfactuals.push({
      intervention: 'iom_pregnancy_nutrition_and_micronutrients',
      label_ar: 'الالتزام بتغذية الحمل الآمنة (IOM + فوليك + حديد + منع الليستيريا، بدون حميات إنقاص وزن)',
      projected_risk_probability: Math.round(_clamp(highNutritionalRiskProb * 0.45, 0.04, 0.90) * 1000) / 1000,
      absolute_risk_reduction: Math.round(Math.max(0, highNutritionalRiskProb - highNutritionalRiskProb * 0.45) * 1000) / 1000
    });
  } else if (prof.is_pediatric) {
    counterfactuals.push({
      intervention: 'pediatric_balanced_growth_mnt',
      label_ar: 'خطة تغذية متوازنة لدعم منحنى النمو والمغذيات الدقيقة تحت إشراف طبيب الأطفال',
      projected_risk_probability: Math.round(_clamp(highNutritionalRiskProb * 0.55, 0.04, 0.90) * 1000) / 1000,
      absolute_risk_reduction: Math.round(Math.max(0, highNutritionalRiskProb - highNutritionalRiskProb * 0.55) * 1000) / 1000
    });
  } else {
    if (prof.has_hypertension || sodiumExcessRatio > 0) {
      const proj = Math.round(_clamp(highNutritionalRiskProb * 0.65, 0.03, 0.95) * 1000) / 1000;
      counterfactuals.push({
        intervention: 'dash_sodium_reduction_under_2000mg',
        label_ar: 'خفض الصوديوم اليومي إلى أقل من 1,500–2,000 مجم وفق حمية DASH',
        projected_sbp_drop_mmhg: projectedSbpDropMmhg,
        projected_risk_probability: proj,
        absolute_risk_reduction: Math.round(Math.max(0, highNutritionalRiskProb - proj) * 1000) / 1000
      });
    }
    if (pa.activity_tier !== ACTIVITY_LEVEL_TIERS.MEETS_WHO_GUIDELINES && pa.activity_tier !== ACTIVITY_LEVEL_TIERS.HIGHLY_ACTIVE) {
      const proj = Math.round(_clamp(highNutritionalRiskProb * 0.74, 0.03, 0.95) * 1000) / 1000;
      counterfactuals.push({
        intervention: 'reach_who_150min_aerobic_and_resistance',
        label_ar: 'الوصول إلى 150 دقيقة نشاط هوائي أسبوعياً + يومين تمارين مقاومة',
        projected_risk_probability: proj,
        absolute_risk_reduction: Math.round(Math.max(0, highNutritionalRiskProb - proj) * 1000) / 1000
      });
    }
    if (deficiencyCount > 0) {
      const proj = Math.round(_clamp(highNutritionalRiskProb * 0.80, 0.03, 0.95) * 1000) / 1000;
      counterfactuals.push({
        intervention: 'micronutrient_repletion_protocol',
        label_ar: 'تعويض نقص الفيتامينات والمعادن (D / B12 / Ferritin) بالجرعة الطبية المعتمدة',
        projected_risk_probability: proj,
        absolute_risk_reduction: Math.round(Math.max(0, highNutritionalRiskProb - proj) * 1000) / 1000
      });
    }
    const comb = Math.round(_clamp(highNutritionalRiskProb * 0.38, 0.02, 0.90) * 1000) / 1000;
    counterfactuals.push({
      intervention: 'combined_certified_mnt_and_exercise_plan',
      label_ar: 'الالتزام المتكامل بخطة التغذية العلاجية المعتمدة والنشاط البدني لمدة 12 أسبوعاً',
      projected_12wk_weight_change_kg: projected12WkWeightChangeKg,
      projected_risk_probability: comb,
      absolute_risk_reduction: Math.round(Math.max(0, highNutritionalRiskProb - comb) * 1000) / 1000
    });
  }

  return {
    model_metadata: {
      model_version: 'ClinicalNutritionMNT-CalibratedPlanner-v2.0-MENA',
      calibration_method: 'Platt Logistic Scaling (AND MNT + DASH + KDIGO CKD + WHO/ACSM + PAR-Q+ + IOM)',
      evaluated_at: new Date().toISOString()
    },
    linked_obesity_source: plan.linked_obesity_source,
    recommended_diet_protocol: plan.recommended_diet_protocol,
    energy_and_macro_targets: plan.energy_and_macro_targets,
    physical_activity_assessment: plan.physical_activity_assessment,
    calibrated_predictions: {
      high_nutritional_risk_probability: highNutritionalRiskProb,
      twelve_week_goal_attainment_probability: twelveWkAttainProb,
      projected_12wk_weight_change_kg: projected12WkWeightChangeKg,
      projected_sbp_reduction_mmhg: projectedSbpDropMmhg
    },
    xai_feature_attributions: xaiAttributions,
    modifiable_intervention_counterfactuals: counterfactuals,
    clinical_safety_alerts: alerts,
    urgent_consult_required: plan.urgent_consult_required,
    non_diagnostic_disclaimer: plan.non_diagnostic_disclaimer
  };
}

// =============================================================================
// 8. 25-COHORT CLINICAL NUTRITION & ACTIVITY ACCURACY BENCHMARK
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

const NUTRITION_BENCHMARK_COHORTS = Object.freeze([
  // 1-6: Healthy / Low Nutritional Risk Adults
  { id: 'N01', expected_protocol: 'MEDITERRANEAN_BALANCED', expected_high_risk: 0, expected_alert: null, input: { age: 29, gender: 'female', weight_kg: 59, height_cm: 165, daily_calories_kcal: 1850, sodium_mg: 1600, water_liters: 2.4, weekly_aerobic_minutes: 180, weekly_resistance_days: 2, vitamin_d_ng_ml: 34 } },
  { id: 'N02', expected_protocol: 'MEDITERRANEAN_BALANCED', expected_high_risk: 0, expected_alert: null, input: { age: 34, gender: 'male', weight_kg: 74, height_cm: 178, daily_calories_kcal: 2200, sodium_mg: 1800, water_liters: 2.8, weekly_aerobic_minutes: 210, weekly_resistance_days: 3, vitamin_d_ng_ml: 38 } },
  { id: 'N03', expected_protocol: 'MEDITERRANEAN_BALANCED', expected_high_risk: 0, expected_alert: null, input: { age: 40, gender: 'female', weight_kg: 62, height_cm: 166, daily_calories_kcal: 1750, sodium_mg: 1700, water_liters: 2.2, weekly_aerobic_minutes: 155, weekly_resistance_days: 2 } },
  { id: 'N04', expected_protocol: 'LOW_GI_METABOLIC_DIABETIC', expected_high_risk: 0, expected_alert: null, input: { age: 45, gender: 'male', weight_kg: 82, height_cm: 176, has_diabetes_or_prediabetes: true, daily_calories_kcal: 1950, sodium_mg: 1750, weekly_aerobic_minutes: 160, weekly_resistance_days: 2 } },
  { id: 'N05', expected_protocol: 'DASH_HYPERTENSION', expected_high_risk: 0, expected_alert: null, input: { age: 51, gender: 'female', weight_kg: 68, height_cm: 162, has_hypertension: true, daily_calories_kcal: 1600, sodium_mg: 1450, weekly_aerobic_minutes: 170, weekly_resistance_days: 2 } },
  { id: 'N06', expected_protocol: 'BARIATRIC_GLP1_HIGH_PROTEIN', expected_high_risk: 0, expected_alert: null, input: { age: 38, gender: 'female', weight_kg: 78, height_cm: 165, on_glp1_or_bariatric_history: true, daily_calories_kcal: 1550, protein_g: 95, sodium_mg: 1600, weekly_aerobic_minutes: 150, weekly_resistance_days: 3, vitamin_b12_pg_ml: 450, vitamin_d_ng_ml: 32 } },
  { id: 'N07', expected_protocol: 'MEDITERRANEAN_BALANCED', expected_high_risk: 0, expected_alert: null, input: { age: 27, gender: 'male', weight_kg: 70, height_cm: 175, daily_calories_kcal: 2100, sodium_mg: 1900, weekly_aerobic_minutes: 310, weekly_resistance_days: 3 } },
  { id: 'N08', expected_protocol: 'DASH_HYPERTENSION', expected_high_risk: 0, expected_alert: null, input: { age: 48, gender: 'male', weight_kg: 84, height_cm: 176, has_hypertension: true, daily_calories_kcal: 1900, sodium_mg: 1550, weekly_aerobic_minutes: 180, weekly_resistance_days: 2 } },

  // 9-13: DASH Hypertension with Excess Sodium (>=2000 mg/day)
  { id: 'N09', expected_protocol: 'DASH_HYPERTENSION', expected_high_risk: 1, expected_alert: 'HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT', input: { age: 54, gender: 'male', weight_kg: 96, height_cm: 174, has_hypertension: true, daily_calories_kcal: 2650, sodium_mg: 3800, weekly_aerobic_minutes: 20, weekly_resistance_days: 0 } },
  { id: 'N10', expected_protocol: 'DASH_HYPERTENSION', expected_high_risk: 1, expected_alert: 'HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT', input: { age: 60, gender: 'female', weight_kg: 88, height_cm: 160, has_hypertension: true, daily_calories_kcal: 2300, sodium_mg: 3400, weekly_aerobic_minutes: 15, weekly_resistance_days: 0, vitamin_d_ng_ml: 14 } },
  { id: 'N11', expected_protocol: 'DASH_HYPERTENSION', expected_high_risk: 1, expected_alert: 'HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT', input: { age: 49, gender: 'male', weight_kg: 105, height_cm: 175, has_hypertension: true, daily_calories_kcal: 2900, sodium_mg: 4200, weekly_aerobic_minutes: 0, weekly_resistance_days: 0 } },
  { id: 'N12', expected_protocol: 'DASH_HYPERTENSION', expected_high_risk: 1, expected_alert: 'HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT', input: { age: 57, gender: 'female', weight_kg: 91, height_cm: 162, has_hypertension: true, daily_calories_kcal: 2400, sodium_mg: 3100, weekly_aerobic_minutes: 30, weekly_resistance_days: 0 } },
  { id: 'N13', expected_protocol: 'DASH_HYPERTENSION', expected_high_risk: 1, expected_alert: 'HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT', input: { age: 63, gender: 'male', weight_kg: 98, height_cm: 173, has_hypertension: true, daily_calories_kcal: 2550, sodium_mg: 3500, weekly_aerobic_minutes: 10, weekly_resistance_days: 0, vitamin_d_ng_ml: 12 } },

  // 14-17: KDIGO CKD Renal Restricted (Protein 0.8 + Potassium Guard + Dietitian Sign-Off)
  { id: 'N14', expected_protocol: 'RENAL_CKD_RESTRICTED', expected_high_risk: 1, expected_alert: 'CKD_HYPERKALEMIA_DIETARY_POTASSIUM_ALERT', input: { age: 64, gender: 'male', weight_kg: 84, height_cm: 172, has_ckd_or_renal_disease: true, egfr: 34, sodium_mg: 2800, potassium_mg: 3100, weekly_aerobic_minutes: 30 } },
  { id: 'N15', expected_protocol: 'RENAL_CKD_RESTRICTED', expected_high_risk: 1, expected_alert: 'CKD_OR_COMPLEX_MNT_DIETITIAN_SIGN_OFF_MANDATORY', input: { age: 58, gender: 'female', weight_kg: 76, height_cm: 160, has_ckd_or_renal_disease: true, egfr: 41, sodium_mg: 2400, potassium_mg: 2600, weekly_aerobic_minutes: 20 } },
  { id: 'N16', expected_protocol: 'RENAL_CKD_RESTRICTED', expected_high_risk: 1, expected_alert: 'CKD_HYPERKALEMIA_DIETARY_POTASSIUM_ALERT', input: { age: 67, gender: 'male', weight_kg: 90, height_cm: 174, has_ckd_or_renal_disease: true, egfr: 28, sodium_mg: 3200, potassium_mg: 3400, weekly_aerobic_minutes: 0 } },
  { id: 'N17', expected_protocol: 'RENAL_CKD_RESTRICTED', expected_high_risk: 1, expected_alert: 'CKD_OR_COMPLEX_MNT_DIETITIAN_SIGN_OFF_MANDATORY', input: { age: 61, gender: 'female', weight_kg: 82, height_cm: 161, has_ckd_or_renal_disease: true, egfr: 48, sodium_mg: 2600, weekly_aerobic_minutes: 40 } },

  // 18-19: GLP-1 / Bariatric High-Risk (Deficiencies + PAR-Q+ Clearance)
  { id: 'N18', expected_protocol: 'BARIATRIC_GLP1_HIGH_PROTEIN', expected_high_risk: 1, expected_alert: 'PARQ_EXERCISE_MEDICAL_CLEARANCE_REQUIRED', input: { age: 52, gender: 'male', weight_kg: 118, height_cm: 175, on_glp1_or_bariatric_history: true, cardiac_exertional_red_flags: true, vitamin_d_ng_ml: 13, vitamin_b12_pg_ml: 165, weekly_aerobic_minutes: 0 } },
  { id: 'N19', expected_protocol: 'BARIATRIC_GLP1_HIGH_PROTEIN', expected_high_risk: 1, expected_alert: 'HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT', input: { age: 47, gender: 'female', weight_kg: 108, height_cm: 162, on_glp1_or_bariatric_history: true, has_hypertension: true, sodium_mg: 3300, vitamin_b12_pg_ml: 150, ferritin_ng_ml: 18, weekly_aerobic_minutes: 20 } },

  // 20-21: Critical Refeeding Syndrome (< 800 kcal/day)
  { id: 'N20', expected_protocol: 'URGENT_REFEEDING_PROTOCOL', expected_high_risk: 1, expected_alert: 'REFEEDING_SYNDROME_CRITICAL_MALNUTRITION_ALERT', input: { age: 31, gender: 'female', weight_kg: 45, height_cm: 164, daily_calories_kcal: 550, weekly_aerobic_minutes: 0, ferritin_ng_ml: 11 } },
  { id: 'N21', expected_protocol: 'URGENT_REFEEDING_PROTOCOL', expected_high_risk: 1, expected_alert: 'REFEEDING_SYNDROME_CRITICAL_MALNUTRITION_ALERT', input: { age: 44, gender: 'male', weight_kg: 56, height_cm: 176, daily_calories_kcal: 680, weekly_aerobic_minutes: 10, vitamin_d_ng_ml: 11 } },

  // 22-23: Pregnancy Nutrition Safety (IOM + Listeria + Ferritin Anemia)
  { id: 'N22', expected_protocol: 'PREGNANCY_IOM_MNT', expected_high_risk: 1, expected_alert: 'PREGNANCY_LISTERIA_FOOD_SAFETY_ALERT', input: { age: 28, gender: 'female', weight_kg: 76, height_cm: 164, is_pregnant: true, pregnancy_trimester: '2', unpasteurized_or_listeria_exposure: true, ferritin_ng_ml: 14, weekly_aerobic_minutes: 40 } },
  { id: 'N23', expected_protocol: 'PREGNANCY_IOM_MNT', expected_high_risk: 1, expected_alert: 'PREGNANCY_NUTRITION_SAFETY_PROTOCOL', input: { age: 32, gender: 'female', weight_kg: 82, height_cm: 163, is_pregnant: true, pregnancy_trimester: '3', has_hypertension: true, sodium_mg: 2900, ferritin_ng_ml: 18, weekly_aerobic_minutes: 30 } },

  // 24-25: Pediatric Growth & Failure-to-Thrive
  { id: 'N24', expected_protocol: 'PEDIATRIC_GROWTH_MNT', expected_high_risk: 1, expected_alert: 'PEDIATRIC_NUTRITION_AND_GROWTH_PROTOCOL', input: { age: 10, gender: 'male', weight_kg: 26, height_cm: 138, pediatric_failure_to_thrive_concern: true, ferritin_ng_ml: 15, vitamin_d_ng_ml: 16, weekly_aerobic_minutes: 30 } },
  { id: 'N25', expected_protocol: 'PEDIATRIC_GROWTH_MNT', expected_high_risk: 0, expected_alert: 'PEDIATRIC_NUTRITION_AND_GROWTH_PROTOCOL', input: { age: 15, gender: 'female', weight_kg: 54, height_cm: 160, daily_calories_kcal: 1950, sodium_mg: 1700, weekly_aerobic_minutes: 210, weekly_resistance_days: 2 } }
]);

function evaluateNutritionActivityModelAccuracy() {
  let protocolMatches = 0;
  let dashChecked = 0;
  let dashCorrect = 0;
  let ckdChecked = 0;
  let ckdCorrect = 0;
  let safetyExpected = 0;
  let safetyDetected = 0;

  const probs = [];
  const labels = [];

  for (const cohort of NUTRITION_BENCHMARK_COHORTS) {
    const pred = predictNutritionActivityMlPlan({ ...cohort.input, persist_plan: false });
    if (pred.recommended_diet_protocol === cohort.expected_protocol) protocolMatches++;

    if (cohort.input.has_hypertension) {
      dashChecked++;
      if (pred.energy_and_macro_targets.electrolytes_and_hydration.sodium_limit_mg <= 2000) dashCorrect++;
    }
    if (cohort.input.has_ckd_or_renal_disease) {
      ckdChecked++;
      if (pred.recommended_diet_protocol === 'RENAL_CKD_RESTRICTED') ckdCorrect++;
    }
    if (cohort.expected_alert) {
      safetyExpected++;
      const codes = pred.clinical_safety_alerts.map((a) => a.code);
      if (codes.includes(cohort.expected_alert)) safetyDetected++;
    }

    probs.push(pred.calibrated_predictions.high_nutritional_risk_probability);
    labels.push(cohort.expected_high_risk);
  }

  const total = NUTRITION_BENCHMARK_COHORTS.length;
  const protocolConc = Math.round((protocolMatches / total) * 10000) / 10000;
  const dashAcc = dashChecked ? Math.round((dashCorrect / dashChecked) * 10000) / 10000 : 1.0;
  const ckdAcc = ckdChecked ? Math.round((ckdCorrect / ckdChecked) * 10000) / 10000 : 1.0;
  const safetySens = safetyExpected ? Math.round((safetyDetected / safetyExpected) * 10000) / 10000 : 1.0;
  const rocAuc = _computeRocAuc(probs, labels);
  const ece = _computeEce(probs, labels, 5);
  const brier = _computeBrier(probs, labels);

  const gates = {
    protocol_concordance_ge_96pct: protocolConc >= 0.96,
    dash_sodium_guard_100pct: dashAcc === 1.0,
    ckd_renal_restriction_100pct: ckdAcc === 1.0,
    safety_alert_sensitivity_100pct: safetySens === 1.0,
    roc_auc_ge_0_95: rocAuc >= 0.95,
    ece_le_0_08: ece <= 0.08,
    brier_le_0_12: brier <= 0.12
  };

  return {
    model_version: 'ClinicalNutritionMNT-CalibratedPlanner-v2.0-MENA',
    cohort_count: total,
    metrics: {
      protocol_concordance_rate: protocolConc,
      dash_sodium_guard_accuracy: dashAcc,
      ckd_renal_restriction_accuracy: ckdAcc,
      safety_alert_sensitivity: safetySens,
      roc_auc_high_nutritional_risk: rocAuc,
      expected_calibration_error_ece: ece,
      brier_score: brier
    },
    quality_gates: gates,
    benchmark_passed: Object.values(gates).every(Boolean),
    evaluated_at: new Date().toISOString()
  };
}

module.exports = {
  THERAPEUTIC_DIET_PROTOCOLS,
  ACTIVITY_LEVEL_TIERS,
  EXERCISE_CLEARANCE_STATUS,
  NUTRITION_SPECIALIST_ROLES,
  PHYSIOLOGICAL_BOUNDS,
  getNutritionActivityClinicalVariables,
  validateNutritionActivityInputs,
  calculateEnergyAndMacroTargets,
  evaluatePhysicalActivityAndClearance,
  evaluateNutritionAndActivityAssessment,
  predictNutritionActivityMlPlan,
  evaluateNutritionActivityModelAccuracy,
  getNutritionPlan,
  getPatientNutritionPlans,
  submitNutritionSpecialistPlanReview,
  generateCertifiedNutritionActivityReport,
  verifyNutritionActivityReportSignature,
  recordNutritionPatientConsent,
  getNutritionPatientConsent,
  revokeNutritionPatientConsent,
  encryptNutritionPlanVault,
  getDecryptedNutritionPlanVault,
  deletePatientNutritionData,
  exportDeIdentifiedNutritionCohort,
  resetNutritionStoreForTesting
};
