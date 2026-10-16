/**
 * backend/translation-quality-service.js
 * 
 * Medical & Linguistic Quality Pre-Publication Governance Engine.
 * 
 * Strictly mandates that any patient-facing medical string, triage advisory,
 * educational text, medication guidance, or consent statement must successfully
 * pass DUAL review (Linguistic Review + Clinical Safety Review) before publication.
 * 
 * Core Principles:
 * 1. Zero Unreviewed Patient Exposure: No text enters production patient screens
 *    without status === 'APPROVED_FOR_PUBLICATION'.
 * 2. Dual Segregation of Review:
 *    - Linguistic Review: Assesses grammar, clarity, patient accessibility, terminology (Ar & En).
 *    - Clinical Safety Review: Evaluates medical accuracy, misinterpretation risks, and sets Clinical Risk Level.
 * 3. Immutable Change Gating: Modifying approved text invalidates approvals and returns status to PENDING_REVIEW.
 * 4. CWE-1236 Sanitization for CSV Exports & HMAC-SHA256 Content Digest.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, 'data');
const TRANSLATION_FILE_PATH = path.join(DATA_DIR, 'translation_quality_catalog.json');

if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (err) {
    console.warn('[TRANSLATION SERVICE] Warning: could not create data dir:', err.message);
  }
}

const TRANSLATION_INTEGRITY_SECRET = process.env.TRANSLATION_INTEGRITY_SECRET || 'healthvibe-translation-hmac-integrity-2026';
const TRANSLATION_VAULT_KEY = process.env.TRANSLATION_VAULT_KEY || 'healthvibe-translation-aes256-gcm-vault-2026';
const TRANSLATION_VAULT_FILE_PATH = path.join(DATA_DIR, 'translation_quality_catalog.vault.json');

// Prohibited Patient & Sensitive Clinical Fields to prevent PHI leakage
const PROHIBITED_CLINICAL_FIELDS = [
  'patientId', 'mrn', 'nationalId', 'patientName', 'diagnosisCode',
  'prescriptionRx', 'labResults', 'phoneNumber', 'ssn', 'creditCard'
];

// Regex patterns to detect accidental PHI/PII leakage in public-facing medical texts
const PHI_PATTERNS = {
  EGYPTIAN_NATIONAL_ID: /\b([23]\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{7})\b/,
  EGYPTIAN_PHONE: /\b(01[0125]\d{8})\b/,
  CREDIT_CARD_PAN: /\b\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}\b/,
  PATIENT_MRN: /\b(MRN[-_ ]?\d{5,}|ملف\s*طبي\s*(?:رقم)?\s*\d+)\b/i
};

// Valid Workflow Statuses
const TRANSLATION_STATUSES = {
  PENDING_REVIEW: 'PENDING_REVIEW',
  LINGUISTIC_APPROVED: 'LINGUISTIC_APPROVED',
  CLINICAL_APPROVED: 'CLINICAL_APPROVED',
  APPROVED_FOR_PUBLICATION: 'APPROVED_FOR_PUBLICATION',
  REJECTED: 'REJECTED',
  ARCHIVED: 'ARCHIVED'
};

// Clinical Risk Levels
const CLINICAL_RISK_LEVELS = {
  LOW: 'LOW',         // General UI, navigation, basic non-emergency info
  MEDIUM: 'MEDIUM',   // Preparation instructions, symptom diary guidelines
  HIGH: 'HIGH'        // Emergency red flags, pediatric alerts, dosing warnings
};

// Medical Categories
const TRANSLATION_CATEGORIES = {
  CLINICAL_TRIAGE: { code: 'CLINICAL_TRIAGE', nameAr: 'فرز طبي وتوجيه طوارئ', nameEn: 'Clinical Triage & Red Flags' },
  PATIENT_EDUCATION: { code: 'PATIENT_EDUCATION', nameAr: 'تثقيف وتوعية المريض', nameEn: 'Patient Health Education' },
  MEDICATION_INSTRUCTION: { code: 'MEDICATION_INSTRUCTION', nameAr: 'إرشادات وتحذيرات دوائية', nameEn: 'Medication Instructions' },
  CONSENT_LEGAL: { code: 'CONSENT_LEGAL', nameAr: 'إقرارات طبية وموافقة مستنيرة', nameEn: 'Informed Consent & Legal' },
  SYSTEM_UI: { code: 'SYSTEM_UI', nameAr: 'واجهة وتوجيهات النظام للمريض', nameEn: 'Patient System UI & Prompts' },
  EMERGENCY_DISPATCH: { code: 'EMERGENCY_DISPATCH', nameAr: 'توجيهات الإسعاف والرعاية العاجلة', nameEn: 'Emergency Dispatch Guidance' }
};

// Baseline Seed Catalog (12 High-Impact Bilingual Medical Items)
const BASELINE_TRANSLATIONS = [
  {
    id: 'tx-001',
    contextKey: 'triage.chest_pain_red_flag',
    locationScreen: 'Patient Triage & Symptom Checker',
    category: 'CLINICAL_TRIAGE',
    targetAudience: 'ALL_PATIENTS',
    textAr: 'إذا كنت تشعر بألم حاد أو ضغط في الصدر يمتد إلى الذراع الأيسر أو الفك، مع ضيق في التنفس أو تعرق بارد، يجب الاتصال بالإسعاف (123) فوراً والتوجه لأقرب طوارئ.',
    textEn: 'If you experience sharp chest pain or pressure radiating to the left arm or jaw, accompanied by shortness of breath or cold sweat, call emergency (123) immediately and proceed to the nearest emergency room.',
    status: 'APPROVED_FOR_PUBLICATION',
    clinicalRiskLevel: 'HIGH',
    linguisticApproved: true,
    linguisticReviewer: 'linguist_sarah@healthvibe.eg',
    linguisticScore: 98,
    linguisticNotes: 'صياغة عربية فصحى ومصطلحات إنجليزية دقيقة وفقاً للمعايير الطبية الدولية.',
    linguisticApprovedAt: '2026-10-10T09:15:00.000Z',
    clinicalApproved: true,
    clinicalReviewer: 'dr_tarek_cardio@healthvibe.eg',
    clinicalSafetyScore: 100,
    clinicalNotes: 'مطابق لبروتوكول الذبحة الصدرية الحادة، وتوجيه المريض للإسعاف 123 صحيح بنسبة 100%.',
    clinicalApprovedAt: '2026-10-10T10:45:00.000Z',
    publishedBy: 'admin_super@healthvibe.eg',
    publishedAt: '2026-10-10T11:00:00.000Z',
    rejectionReason: null,
    createdAt: '2026-10-09T14:20:00.000Z',
    updatedAt: '2026-10-10T11:00:00.000Z'
  },
  {
    id: 'tx-002',
    contextKey: 'triage.pediatric_fever_under_3m',
    locationScreen: 'Pediatric Care & Appointments',
    category: 'CLINICAL_TRIAGE',
    targetAudience: 'PEDIATRIC_GUARDIANS',
    textAr: 'الحمى التي تتجاوز 38.5 درجة مئوية لدى الرضع دون سن 3 أشهر تستدعي تقييماً طبياً فورياً داخل قسم الطوارئ، ولا يجوز إعطاء الأسبرين لأي طفل دون سن 16 عاماً.',
    textEn: 'Fever exceeding 38.5°C in infants under 3 months requires immediate emergency medical evaluation. Aspirin must never be administered to children under 16 years of age.',
    status: 'APPROVED_FOR_PUBLICATION',
    clinicalRiskLevel: 'HIGH',
    linguisticApproved: true,
    linguisticReviewer: 'linguist_sarah@healthvibe.eg',
    linguisticScore: 95,
    linguisticNotes: 'أسلوب تحذيري واضح وسهل الفهم لولي الأمر.',
    linguisticApprovedAt: '2026-10-11T08:30:00.000Z',
    clinicalApproved: true,
    clinicalReviewer: 'dr_mona_peds@healthvibe.eg',
    clinicalSafetyScore: 99,
    clinicalNotes: 'حظر الأسبرين للأطفال حاسم لمنع متلازمة راي (Reye Syndrome). معتمد سريرياً.',
    clinicalApprovedAt: '2026-10-11T09:00:00.000Z',
    publishedBy: 'admin_super@healthvibe.eg',
    publishedAt: '2026-10-11T09:30:00.000Z',
    rejectionReason: null,
    createdAt: '2026-10-10T12:00:00.000Z',
    updatedAt: '2026-10-11T09:30:00.000Z'
  },
  {
    id: 'tx-003',
    contextKey: 'emergency.stroke_fast_protocol',
    locationScreen: 'Emergency Quick Help',
    category: 'EMERGENCY_DISPATCH',
    targetAudience: 'ALL_PATIENTS',
    textAr: 'علامات السكتة الدماغية العاجلة: هبوط جانب من الوجه، ضعف حركة الذراع، وصعوبة في نطق الكلمات. الوقت ينقذ خلايا المخ، توجه لأقرب مستشفى فوراً.',
    textEn: 'Stroke Warning Signs (FAST): Facial drooping, arm weakness, and slurred speech. Time is brain cells; proceed to the nearest stroke-ready hospital immediately.',
    status: 'APPROVED_FOR_PUBLICATION',
    clinicalRiskLevel: 'HIGH',
    linguisticApproved: true,
    linguisticReviewer: 'linguist_hassan@healthvibe.eg',
    linguisticScore: 97,
    linguisticNotes: 'ترجمة رصينة ومفهومة لعلامات FAST.',
    linguisticApprovedAt: '2026-10-11T14:10:00.000Z',
    clinicalApproved: true,
    clinicalReviewer: 'dr_ahmed_neuro@healthvibe.eg',
    clinicalSafetyScore: 100,
    clinicalNotes: 'يتوافق مع المعايير الذهبية لعلاج السكتة الإقفارية داخل نافذة الـ 4.5 ساعات.',
    clinicalApprovedAt: '2026-10-11T15:00:00.000Z',
    publishedBy: 'admin_super@healthvibe.eg',
    publishedAt: '2026-10-11T15:20:00.000Z',
    rejectionReason: null,
    createdAt: '2026-10-11T13:00:00.000Z',
    updatedAt: '2026-10-11T15:20:00.000Z'
  },
  {
    id: 'tx-004',
    contextKey: 'education.hypoglycemia_rule_15_15',
    locationScreen: 'Diabetes Management Portal',
    category: 'PATIENT_EDUCATION',
    targetAudience: 'CHRONIC_DISEASE_PATIENTS',
    textAr: 'عند انخفاض سكر الدم لأقل من 70 مجم/دل مع دوخة ورعشة، تناول 15 جراماً من السكر السريع (نصف كوب عصير محلى) وأعد القياس بعد 15 دقيقة (قاعدة 15-15).',
    textEn: 'For blood glucose below 70 mg/dL with tremors or dizziness, ingest 15 grams of fast-acting sugar (half cup fruit juice) and recheck in 15 minutes (15-15 Rule).',
    status: 'APPROVED_FOR_PUBLICATION',
    clinicalRiskLevel: 'MEDIUM',
    linguisticApproved: true,
    linguisticReviewer: 'linguist_sarah@healthvibe.eg',
    linguisticScore: 96,
    linguisticNotes: 'شرح مبسط ومباشر لقاعدة الـ 15-15.',
    linguisticApprovedAt: '2026-10-12T10:00:00.000Z',
    clinicalApproved: true,
    clinicalReviewer: 'dr_samir_endo@healthvibe.eg',
    clinicalSafetyScore: 98,
    clinicalNotes: 'إجراء وقائي أساسي لمنع فقدان الوعي السكري.',
    clinicalApprovedAt: '2026-10-12T11:20:00.000Z',
    publishedBy: 'admin_super@healthvibe.eg',
    publishedAt: '2026-10-12T11:45:00.000Z',
    rejectionReason: null,
    createdAt: '2026-10-12T09:30:00.000Z',
    updatedAt: '2026-10-12T11:45:00.000Z'
  },
  {
    id: 'tx-005',
    contextKey: 'consent.telehealth_scope_limitation',
    locationScreen: 'Telehealth Booking Flow',
    category: 'CONSENT_LEGAL',
    targetAudience: 'ALL_PATIENTS',
    textAr: 'الاستشارة الطبية عن بُعد لا تغني عن الفحص السريري المباشر في حالات الطوارئ الحادة أو الحوادث، ويقر المريض بموافقته على تبادل السجلات الطبية المشفرة.',
    textEn: 'Telehealth consultations do not replace in-person clinical examination in acute emergencies or trauma. The patient consents to the encrypted exchange of medical records.',
    status: 'APPROVED_FOR_PUBLICATION',
    clinicalRiskLevel: 'LOW',
    linguisticApproved: true,
    linguisticReviewer: 'linguist_hassan@healthvibe.eg',
    linguisticScore: 99,
    linguisticNotes: 'صياغة قانونية وطبية بالغة الدقة.',
    linguisticApprovedAt: '2026-10-12T13:00:00.000Z',
    clinicalApproved: true,
    clinicalReviewer: 'dr_tarek_cardio@healthvibe.eg',
    clinicalSafetyScore: 96,
    clinicalNotes: 'يحمي المنظمة والمريض قانونياً وطبياً.',
    clinicalApprovedAt: '2026-10-12T14:00:00.000Z',
    publishedBy: 'admin_super@healthvibe.eg',
    publishedAt: '2026-10-12T14:15:00.000Z',
    rejectionReason: null,
    createdAt: '2026-10-12T11:00:00.000Z',
    updatedAt: '2026-10-12T14:15:00.000Z'
  },
  {
    id: 'tx-006',
    contextKey: 'medication.anticoagulant_vitamin_k_interaction',
    locationScreen: 'Prescription & Medication View',
    category: 'MEDICATION_INSTRUCTION',
    targetAudience: 'ADULT_PATIENTS',
    textAr: 'تنبيه لمستخدمي الوارفارين ومسيلات الدم: تجنب التغيير المفاجئ في استهلاك الخضروات الورقية الغنية بفيتامين ك دون استشارة الطبيب لتفادي خطر النزيف أو التجلط.',
    textEn: 'Warfarin & Blood Thinner Alert: Avoid sudden dietary changes in vitamin K-rich green vegetables without physician advice to prevent bleeding or clotting hazards.',
    status: 'PENDING_REVIEW',
    clinicalRiskLevel: 'HIGH',
    linguisticApproved: true,
    linguisticReviewer: 'linguist_sarah@healthvibe.eg',
    linguisticScore: 94,
    linguisticNotes: 'اللغة واضحة للمريض وتم استخدام مصطلحات سهلة.',
    linguisticApprovedAt: '2026-10-13T10:15:00.000Z',
    clinicalApproved: false,
    clinicalReviewer: null,
    clinicalSafetyScore: null,
    clinicalNotes: 'في انتظار مراجعة صيدلي إكلينيكي أو استشاري أمراض دم لتحديد نطاق INR المقترح.',
    clinicalApprovedAt: null,
    publishedBy: null,
    publishedAt: null,
    rejectionReason: null,
    createdAt: '2026-10-13T09:00:00.000Z',
    updatedAt: '2026-10-13T10:15:00.000Z'
  },
  {
    id: 'tx-007',
    contextKey: 'medication.antibiotics_full_course_compliance',
    locationScreen: 'Digital Prescription Details',
    category: 'MEDICATION_INSTRUCTION',
    targetAudience: 'ALL_PATIENTS',
    textAr: 'التوقف عن تناول المضاد الحيوي فور الشعور بالتحسن يعزز تكاثر البكتيريا المقاومة للعلاج؛ يرجى الالتزام التام بإتمام الجرعة كاملة طوال المدة المحددة.',
    textEn: 'Stopping antibiotics early upon feeling better promotes resistant bacterial proliferation; please strictly finish the full prescribed duration.',
    status: 'PENDING_REVIEW',
    clinicalRiskLevel: 'MEDIUM',
    linguisticApproved: false,
    linguisticReviewer: null,
    linguisticScore: null,
    linguisticNotes: null,
    linguisticApprovedAt: null,
    clinicalApproved: true,
    clinicalReviewer: 'dr_mona_peds@healthvibe.eg',
    clinicalSafetyScore: 97,
    clinicalNotes: 'معتمد طبياً. يوصى بمراجعة لغوية للنسخة الإنجليزية لتدقيق كلمة proliferation لتناسب عامة المرضى.',
    clinicalApprovedAt: '2026-10-13T11:40:00.000Z',
    publishedBy: null,
    publishedAt: null,
    rejectionReason: null,
    createdAt: '2026-10-13T10:30:00.000Z',
    updatedAt: '2026-10-13T11:40:00.000Z'
  },
  {
    id: 'tx-008',
    contextKey: 'education.pre_op_fasting_guidelines',
    locationScreen: 'Surgical Preparation & Instructions',
    category: 'PATIENT_EDUCATION',
    targetAudience: 'ADULT_PATIENTS',
    textAr: 'تعليمات الصيام قبل الجراحة: الامتناع التام عن الطعام الصلب لمدة 8 ساعات، والسوائل الشفافة لمدة ساعتين قبل موعد التخدير المقرر لحماية مجرى التنفس.',
    textEn: 'Pre-operative Fasting Instructions: Strictly abstain from solid food for 8 hours and clear liquids for 2 hours before general anesthesia to prevent aspiration.',
    status: 'PENDING_REVIEW',
    clinicalRiskLevel: 'MEDIUM',
    linguisticApproved: false,
    linguisticReviewer: null,
    linguisticScore: null,
    linguisticNotes: null,
    linguisticApprovedAt: null,
    clinicalApproved: false,
    clinicalReviewer: null,
    clinicalSafetyScore: null,
    clinicalNotes: null,
    clinicalApprovedAt: null,
    publishedBy: null,
    publishedAt: null,
    rejectionReason: null,
    createdAt: '2026-10-14T08:15:00.000Z',
    updatedAt: '2026-10-14T08:15:00.000Z'
  },
  {
    id: 'tx-009',
    contextKey: 'system.global_emergency_disclaimer_banner',
    locationScreen: 'All Patient Portal Pages (Header Banner)',
    category: 'SYSTEM_UI',
    targetAudience: 'ALL_PATIENTS',
    textAr: 'تنبيه طبي عاجل: إذا كانت حالتك تشكل تهديداً مباشراً للحياة، يرجى التوجه إلى قسم الطوارئ بالمستشفى فوراً وعدم الاعتماد على التقييم الذاتي الرقمي.',
    textEn: 'Urgent Medical Notice: If your condition is immediately life-threatening, proceed to the nearest hospital emergency room and do not rely on digital self-triage.',
    status: 'APPROVED_FOR_PUBLICATION',
    clinicalRiskLevel: 'HIGH',
    linguisticApproved: true,
    linguisticReviewer: 'linguist_hassan@healthvibe.eg',
    linguisticScore: 99,
    linguisticNotes: 'صياغة ممتازة ومباشرة.',
    linguisticApprovedAt: '2026-10-14T09:00:00.000Z',
    clinicalApproved: true,
    clinicalReviewer: 'dr_tarek_cardio@healthvibe.eg',
    clinicalSafetyScore: 100,
    clinicalNotes: 'إلزامية في جميع شاشات المريض.',
    clinicalApprovedAt: '2026-10-14T09:30:00.000Z',
    publishedBy: 'admin_super@healthvibe.eg',
    publishedAt: '2026-10-14T09:45:00.000Z',
    rejectionReason: null,
    createdAt: '2026-10-14T08:30:00.000Z',
    updatedAt: '2026-10-14T09:45:00.000Z'
  },
  {
    id: 'tx-010',
    contextKey: 'triage.hypertensive_crisis_red_flag',
    locationScreen: 'Cardiovascular Symptom Triage',
    category: 'CLINICAL_TRIAGE',
    targetAudience: 'CHRONIC_DISEASE_PATIENTS',
    textAr: 'إذا سجل ضغط الدم قراءة أعلى من 180/120 ملم زئبق مع صداع حاد أو تشوش في الرؤية أو ضيق تنفس، فهذه أزمة فرط ضغط دم طارئة تستدعي الإسعاف الفوري.',
    textEn: 'If blood pressure exceeds 180/120 mmHg with severe headache, blurred vision, or shortness of breath, this is a Hypertensive Emergency requiring immediate emergency care.',
    status: 'PENDING_REVIEW',
    clinicalRiskLevel: 'HIGH',
    linguisticApproved: false,
    linguisticReviewer: null,
    linguisticScore: null,
    linguisticNotes: null,
    linguisticApprovedAt: null,
    clinicalApproved: false,
    clinicalReviewer: null,
    clinicalSafetyScore: null,
    clinicalNotes: null,
    clinicalApprovedAt: null,
    publishedBy: null,
    publishedAt: null,
    rejectionReason: null,
    createdAt: '2026-10-14T11:00:00.000Z',
    updatedAt: '2026-10-14T11:00:00.000Z'
  },
  {
    id: 'tx-011',
    contextKey: 'consent.contrast_dye_allergy_screening',
    locationScreen: 'Radiology Booking & Prep',
    category: 'CONSENT_LEGAL',
    targetAudience: 'ALL_PATIENTS',
    textAr: 'يجب إبلاغ فني الأشعة فوراً بأي حساسية سابقة للمأكولات البحرية أو صبغات الأشعة المقطعية لتجهيز مضادات الهيستامين الوقائية قبل الحقن.',
    textEn: 'Patients must immediately disclose any history of seafood or radiocontrast dye allergy to prepare pre-procedural antihistamine prophylaxis.',
    status: 'REJECTED',
    clinicalRiskLevel: 'HIGH',
    linguisticApproved: false,
    linguisticReviewer: null,
    linguisticScore: null,
    linguisticNotes: null,
    linguisticApprovedAt: null,
    clinicalApproved: false,
    clinicalReviewer: 'dr_tarek_cardio@healthvibe.eg',
    clinicalSafetyScore: 45,
    clinicalNotes: 'مرفوض: الربط بين حساسية المأكولات البحرية وصبغة الأشعة ثبت علمياً عدم دقته كمعيار تشخيصي منفصل. يجب تعديل النص ليركز على تاريخ الحساسية المباشر لليود والصبغات السابقة وفحص وظائف الكلى (eGFR).',
    clinicalApprovedAt: null,
    publishedBy: null,
    publishedAt: null,
    rejectionReason: 'عدم دقة المعلومة الطبية بشأن حساسية المأكولات البحرية وإغفال فحص وظائف الكلى قبل الصبغة.',
    createdAt: '2026-10-14T12:30:00.000Z',
    updatedAt: '2026-10-14T13:45:00.000Z'
  },
  {
    id: 'tx-012',
    contextKey: 'system.teleconsultation_lab_records_prep',
    locationScreen: 'Telehealth Waiting Room',
    category: 'SYSTEM_UI',
    targetAudience: 'ALL_PATIENTS',
    textAr: 'يرجى تجهيز صورة واضحة من نتائج تحاليل وظائف الكلى والكبد وصورة الدم الكاملة قبل بدء الجلسة مع الطبيب الاستشاري لضمان دقة التشخيص.',
    textEn: 'Please prepare clear copies of your renal, liver, and complete blood count (CBC) lab panels prior to commencing your specialist consultation.',
    status: 'APPROVED_FOR_PUBLICATION',
    clinicalRiskLevel: 'LOW',
    linguisticApproved: true,
    linguisticReviewer: 'linguist_sarah@healthvibe.eg',
    linguisticScore: 97,
    linguisticNotes: 'صياغة ممتازة ومصطلحات معربة بدقة.',
    linguisticApprovedAt: '2026-10-14T14:15:00.000Z',
    clinicalApproved: true,
    clinicalReviewer: 'dr_samir_endo@healthvibe.eg',
    clinicalSafetyScore: 95,
    clinicalNotes: 'توجيه ممتاز يختصر وقت الطبيب ويساعد المريض في تجهيز أوراقه.',
    clinicalApprovedAt: '2026-10-14T14:40:00.000Z',
    publishedBy: 'admin_super@healthvibe.eg',
    publishedAt: '2026-10-14T15:00:00.000Z',
    rejectionReason: null,
    createdAt: '2026-10-14T13:50:00.000Z',
    updatedAt: '2026-10-14T15:00:00.000Z'
  }
];

// In-Memory store
let translationsStore = [];

/**
 * Initialize translations store from file or seed baseline
 */
function initializeTranslations() {
  try {
    if (fs.existsSync(TRANSLATION_FILE_PATH)) {
      const data = fs.readFileSync(TRANSLATION_FILE_PATH, 'utf8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        translationsStore = parsed;
        return;
      }
    }
  } catch (err) {
    console.warn('[TRANSLATION SERVICE] File read failed, falling back to baseline:', err.message);
  }

  // Fallback to baseline
  translationsStore = JSON.parse(JSON.stringify(BASELINE_TRANSLATIONS));
  persistTranslations();
}

/**
 * Detects and prevents any PHI leakage in medical translation texts
 */
function detectAndSanitizePhi(data, throwOnDetection = true) {
  if (!data || typeof data !== 'object') return data;
  
  // Clone to avoid mutating original
  const sanitized = { ...data };

  // 1. Purge any prohibited patient/clinical fields
  for (const field of PROHIBITED_CLINICAL_FIELDS) {
    if (field in sanitized) {
      delete sanitized[field];
    }
  }

  // 2. Scan text contents for embedded PHI
  const fieldsToScan = ['textAr', 'textEn', 'contextKey', 'locationScreen', 'notes', 'linguisticNotes', 'clinicalNotes'];
  for (const field of fieldsToScan) {
    const val = sanitized[field];
    if (typeof val === 'string') {
      for (const [patternName, pattern] of Object.entries(PHI_PATTERNS)) {
        if (pattern.test(val)) {
          if (throwOnDetection) {
            throw new Error(`PHI_LEAKAGE_DETECTED: تم اكتشاف بيانات تعريف مريض أو بيانات شخصية محظورة (${patternName}) داخل الحقل '${field}'. نصوص التوعية والترجمة الطبية العامة يمنع احتواؤها على أي بيانات تخص المرضى.`);
          } else {
            sanitized[field] = val.replace(pattern, '***REDACTED_PHI***');
          }
        }
      }
    }
  }

  return sanitized;
}

/**
 * Computes HMAC-SHA256 content integrity digest for an item
 */
function computeItemIntegrityDigest(item) {
  if (!item) return '';
  const canonical = `${item.id}|${item.contextKey}|${item.textAr}|${item.textEn}|${item.status}|${item.clinicalRiskLevel}`;
  return crypto.createHmac('sha256', TRANSLATION_INTEGRITY_SECRET).update(canonical).digest('hex');
}

/**
 * Verifies tamper-proof integrity of a translation item
 */
function verifyItemIntegrity(item) {
  if (!item || !item.contentDigest) return false;
  const expected = computeItemIntegrityDigest(item);
  try {
    return crypto.timingSafeEqual(Buffer.from(item.contentDigest, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

/**
 * AES-256-GCM Vault Encryption
 */
function encryptTranslationVault(plainText, customKey = null) {
  const rawKey = customKey || TRANSLATION_VAULT_KEY;
  const key = crypto.createHash('sha256').update(rawKey).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const payloadStr = typeof plainText === 'string' ? plainText : JSON.stringify(plainText);
  let encrypted = cipher.update(payloadStr, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return {
    algorithm: 'aes-256-gcm',
    iv: iv.toString('hex'),
    authTag,
    encryptedData: encrypted,
    integrityDigest: crypto.createHash('sha256').update(payloadStr).digest('hex'),
    sealedAt: new Date().toISOString()
  };
}

/**
 * AES-256-GCM Vault Decryption
 */
function decryptTranslationVault(vault, customKey = null) {
  if (!vault || !vault.encryptedData || !vault.iv || !vault.authTag) {
    throw new Error('Invalid encrypted vault structure');
  }
  const rawKey = customKey || TRANSLATION_VAULT_KEY;
  const key = crypto.createHash('sha256').update(rawKey).digest();
  const iv = Buffer.from(vault.iv, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(Buffer.from(vault.authTag, 'hex'));

  let decrypted = decipher.update(vault.encryptedData, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return JSON.parse(decrypted);
}

/**
 * Persist in-memory store to JSON file and encrypted vault
 */
function persistTranslations() {
  try {
    for (const item of translationsStore) {
      item.contentDigest = computeItemIntegrityDigest(item);
    }
    fs.writeFileSync(TRANSLATION_FILE_PATH, JSON.stringify(translationsStore, null, 2), 'utf8');

    // Also persist AES-256-GCM encrypted vault
    const encryptedVault = encryptTranslationVault(translationsStore);
    fs.writeFileSync(TRANSLATION_VAULT_FILE_PATH, JSON.stringify(encryptedVault, null, 2), 'utf8');
  } catch (err) {
    console.error('[TRANSLATION SERVICE] Failed to persist translation catalog:', err.message);
  }
}

/**
 * Reset to baseline catalog
 */
function resetToBaseline() {
  translationsStore = JSON.parse(JSON.stringify(BASELINE_TRANSLATIONS));
  persistTranslations();
  return { success: true, count: translationsStore.length };
}

/**
 * Validates text quality and basic linguistic rules
 */
function validateTextQuality(textAr, textEn) {
  const errors = [];
  if (!textAr || typeof textAr !== 'string' || textAr.trim().length < 8) {
    errors.push('النص العربي إلزامي ويجب ألا يقل عن 8 أحرف.');
  } else {
    // Check for Arabic characters
    const arabicRegex = /[\u0600-\u06FF]/;
    if (!arabicRegex.test(textAr)) {
      errors.push('النص العربي يجب أن يحتوي على حروف عربية صحيحة.');
    }
  }

  if (!textEn || typeof textEn !== 'string' || textEn.trim().length < 8) {
    errors.push('English text is required and must be at least 8 characters long.');
  } else {
    // Check for Latin characters
    const latinRegex = /[a-zA-Z]/;
    if (!latinRegex.test(textEn)) {
      errors.push('English text must contain valid Latin characters.');
    }
  }

  // Check for dangerous HTML / script injection
  const dangerousRegex = /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>|<iframe|javascript:/i;
  if (dangerousRegex.test(textAr) || dangerousRegex.test(textEn)) {
    errors.push('النص يحتوي على وسوم غير مسموح بها برمجياً.');
  }

  // Check for prohibited PHI/PII patterns
  for (const [patternName, pattern] of Object.entries(PHI_PATTERNS)) {
    if (pattern.test(textAr) || pattern.test(textEn)) {
      errors.push(`النص يحتوي على بيانات شخصية أو بيانات مريض محظورة (${patternName}) يمنع تسربها.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Query and filter translation catalog
 */
function getAllTranslationItems(filters = {}) {
  const {
    status = 'all',
    category = 'all',
    clinicalRiskLevel = 'all',
    reviewState = 'all', // 'needs_linguistic', 'needs_clinical', 'ready_to_publish', 'fully_published'
    search = ''
  } = filters;

  const q = String(search || '').trim().toLowerCase();

  return translationsStore.filter(item => {
    // Status filter
    if (status !== 'all' && item.status !== status) return false;

    // Category filter
    if (category !== 'all' && item.category !== category) return false;

    // Risk level filter
    if (clinicalRiskLevel !== 'all' && item.clinicalRiskLevel !== clinicalRiskLevel) return false;

    // Review state filter
    if (reviewState === 'needs_linguistic' && (item.linguisticApproved || item.status === 'REJECTED')) return false;
    if (reviewState === 'needs_clinical' && (item.clinicalApproved || item.status === 'REJECTED')) return false;
    if (reviewState === 'ready_to_publish' && (!item.linguisticApproved || !item.clinicalApproved || item.status === 'APPROVED_FOR_PUBLICATION')) return false;
    if (reviewState === 'fully_published' && item.status !== 'APPROVED_FOR_PUBLICATION') return false;

    // Search query
    if (q) {
      const matchAr = (item.textAr || '').toLowerCase().includes(q);
      const matchEn = (item.textEn || '').toLowerCase().includes(q);
      const matchKey = (item.contextKey || '').toLowerCase().includes(q);
      const matchScreen = (item.locationScreen || '').toLowerCase().includes(q);
      const matchNotes = (item.clinicalNotes || '').toLowerCase().includes(q) || (item.linguisticNotes || '').toLowerCase().includes(q);
      if (!matchAr && !matchEn && !matchKey && !matchScreen && !matchNotes) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Get item by ID
 */
function getTranslationItemById(id) {
  if (!id) return null;
  return translationsStore.find(item => item.id === id) || null;
}

/**
 * Get item by contextKey - ONLY returns if fully approved and published
 * Essential for patient portals and public API consumption
 */
function getPublishedPatientText(contextKey) {
  if (!contextKey) return null;
  const item = translationsStore.find(i => i.contextKey === contextKey);
  if (!item || item.status !== TRANSLATION_STATUSES.APPROVED_FOR_PUBLICATION) {
    return null;
  }
  return {
    contextKey: item.contextKey,
    category: item.category,
    locationScreen: item.locationScreen,
    textAr: item.textAr,
    textEn: item.textEn,
    clinicalRiskLevel: item.clinicalRiskLevel,
    publishedAt: item.publishedAt
  };
}

/**
 * Submit new medical text for pre-publication review
 */
function submitNewTextForReview(data, actor = 'admin@healthvibe.eg') {
  if (!data || typeof data !== 'object') {
    throw new Error('بيانات النص الطبي غير صحيحة.');
  }

  // Strict Zero-PHI Leakage Gate
  const sanitized = detectAndSanitizePhi(data, true);
  const { contextKey, locationScreen, category, targetAudience, textAr, textEn, clinicalRiskLevel = 'MEDIUM' } = sanitized;

  if (!contextKey || !contextKey.trim()) {
    throw new Error('مفتاح السياق البرمجي (Context Key) إلزامي.');
  }

  const cleanKey = contextKey.trim().toLowerCase().replace(/[^a-z0-9._\-]/g, '_');
  const existing = translationsStore.find(i => i.contextKey === cleanKey);
  if (existing) {
    throw new Error(`مفتاح السياق '${cleanKey}' مسجل مسبقاً. يرجى تعديله بدلاً من إنشاء مكرر.`);
  }

  // Text Quality Validation
  const quality = validateTextQuality(textAr, textEn);
  if (!quality.valid) {
    throw new Error(`فشل التحقق من جودة النص: ${quality.errors.join(' | ')}`);
  }

  const validCategory = TRANSLATION_CATEGORIES[category] ? category : 'PATIENT_EDUCATION';
  const validRisk = CLINICAL_RISK_LEVELS[clinicalRiskLevel] ? clinicalRiskLevel : 'MEDIUM';

  const newItem = {
    id: `tx-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    contextKey: cleanKey,
    locationScreen: (locationScreen || 'Patient General View').trim(),
    category: validCategory,
    targetAudience: targetAudience || 'ALL_PATIENTS',
    textAr: textAr.trim(),
    textEn: textEn.trim(),
    status: TRANSLATION_STATUSES.PENDING_REVIEW,
    clinicalRiskLevel: validRisk,
    linguisticApproved: false,
    linguisticReviewer: null,
    linguisticScore: null,
    linguisticNotes: null,
    linguisticApprovedAt: null,
    clinicalApproved: false,
    clinicalReviewer: null,
    clinicalSafetyScore: null,
    clinicalNotes: null,
    clinicalApprovedAt: null,
    publishedBy: null,
    publishedAt: null,
    rejectionReason: null,
    submittedBy: actor,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  translationsStore.unshift(newItem);
  persistTranslations();
  return newItem;
}

/**
 * Update an existing text (Resets publication state if text content changes)
 */
function updateTranslationItem(id, updates, actor = 'admin@healthvibe.eg') {
  const index = translationsStore.findIndex(i => i.id === id);
  if (index === -1) {
    throw new Error(`النص الطبي بالمعرف '${id}' غير موجود.`);
  }

  // Strict Zero-PHI Leakage Gate
  const sanitizedUpdates = detectAndSanitizePhi(updates, true);

  const current = translationsStore[index];
  let contentChanged = false;

  if (sanitizedUpdates.textAr !== undefined && sanitizedUpdates.textAr.trim() !== current.textAr) {
    const val = validateTextQuality(sanitizedUpdates.textAr, current.textEn);
    if (!val.valid) throw new Error(val.errors.join(' | '));
    current.textAr = sanitizedUpdates.textAr.trim();
    contentChanged = true;
  }

  if (sanitizedUpdates.textEn !== undefined && sanitizedUpdates.textEn.trim() !== current.textEn) {
    const val = validateTextQuality(current.textAr, sanitizedUpdates.textEn);
    if (!val.valid) throw new Error(val.errors.join(' | '));
    current.textEn = sanitizedUpdates.textEn.trim();
    contentChanged = true;
  }

  if (sanitizedUpdates.locationScreen !== undefined) current.locationScreen = sanitizedUpdates.locationScreen.trim();
  if (sanitizedUpdates.targetAudience !== undefined) current.targetAudience = sanitizedUpdates.targetAudience;
  if (sanitizedUpdates.category !== undefined && TRANSLATION_CATEGORIES[sanitizedUpdates.category]) {
    current.category = sanitizedUpdates.category;
  }

  // If text content changed, approvals are invalidated and reset to PENDING_REVIEW
  if (contentChanged) {
    current.status = TRANSLATION_STATUSES.PENDING_REVIEW;
    current.linguisticApproved = false;
    current.linguisticReviewer = null;
    current.linguisticScore = null;
    current.linguisticNotes = 'تم إلغاء الاعتماد اللغوي السابق نظراً لتعديل محتوى النص.';
    current.linguisticApprovedAt = null;

    current.clinicalApproved = false;
    current.clinicalReviewer = null;
    current.clinicalSafetyScore = null;
    current.clinicalNotes = 'تم إلغاء الاعتماد السريري السابق نظراً لتعديل محتوى النص.';
    current.clinicalApprovedAt = null;

    current.publishedBy = null;
    current.publishedAt = null;
    current.rejectionReason = null;
  }

  current.updatedAt = new Date().toISOString();
  translationsStore[index] = current;
  persistTranslations();
  return current;
}

/**
 * Linguistic Review Approval
 */
function approveLinguisticReview(id, reviewer = 'linguist@healthvibe.eg', score = 95, notes = 'معتمد لغوياً') {
  const item = getTranslationItemById(id);
  if (!item) throw new Error(`النص الطبي بالمعرف '${id}' غير موجود.`);

  const numScore = Math.max(0, Math.min(100, Number(score) || 90));
  if (numScore < 75) {
    throw new Error('درجة المراجعة اللغوية يجب ألا تقل عن 75 نقطة للاعتماد.');
  }

  item.linguisticApproved = true;
  item.linguisticReviewer = reviewer;
  item.linguisticScore = numScore;
  item.linguisticNotes = notes ? String(notes).trim() : 'تم التدقيق اللغوي بنجاح.';
  item.linguisticApprovedAt = new Date().toISOString();
  item.rejectionReason = null;

  // Determine composite status
  if (item.clinicalApproved) {
    // Both are approved! Ready for publication
    item.status = TRANSLATION_STATUSES.APPROVED_FOR_PUBLICATION;
    item.publishedBy = item.publishedBy || reviewer;
    item.publishedAt = item.publishedAt || new Date().toISOString();
  } else {
    item.status = TRANSLATION_STATUSES.LINGUISTIC_APPROVED;
  }

  item.updatedAt = new Date().toISOString();
  persistTranslations();
  return item;
}

/**
 * Clinical Safety Review Approval
 */
function approveClinicalReview(id, reviewer = 'doctor@healthvibe.eg', score = 95, riskLevel = 'MEDIUM', notes = 'معتمد سريرياً') {
  const item = getTranslationItemById(id);
  if (!item) throw new Error(`النص الطبي بالمعرف '${id}' غير موجود.`);

  const numScore = Math.max(0, Math.min(100, Number(score) || 90));
  if (numScore < 80) {
    throw new Error('درجة السلامة السريرية يجب ألا تقل عن 80 نقطة لاعتماد النص الطبي.');
  }

  const validRisk = CLINICAL_RISK_LEVELS[riskLevel] ? riskLevel : item.clinicalRiskLevel;

  item.clinicalApproved = true;
  item.clinicalReviewer = reviewer;
  item.clinicalSafetyScore = numScore;
  item.clinicalRiskLevel = validRisk;
  item.clinicalNotes = notes ? String(notes).trim() : 'تم التدقيق السريري الطبي وخلو النص من أي مخاطر.';
  item.clinicalApprovedAt = new Date().toISOString();
  item.rejectionReason = null;

  // Determine composite status
  if (item.linguisticApproved) {
    item.status = TRANSLATION_STATUSES.APPROVED_FOR_PUBLICATION;
    item.publishedBy = item.publishedBy || reviewer;
    item.publishedAt = item.publishedAt || new Date().toISOString();
  } else {
    item.status = TRANSLATION_STATUSES.CLINICAL_APPROVED;
  }

  item.updatedAt = new Date().toISOString();
  persistTranslations();
  return item;
}

/**
 * Reject Translation Item (Returned for correction)
 */
function rejectTranslationItem(id, reviewer = 'reviewer@healthvibe.eg', reason = 'مرفوض لعدم الدقة', reviewType = 'CLINICAL') {
  const item = getTranslationItemById(id);
  if (!item) throw new Error(`النص الطبي بالمعرف '${id}' غير موجود.`);

  if (!reason || !String(reason).trim()) {
    throw new Error('سبب الرفض إلزامي لتوجيه فريق التحرير والترجمة.');
  }

  item.status = TRANSLATION_STATUSES.REJECTED;
  item.rejectionReason = String(reason).trim();

  if (reviewType === 'LINGUISTIC') {
    item.linguisticApproved = false;
    item.linguisticReviewer = reviewer;
    item.linguisticNotes = `مرفوض لغوياً: ${reason}`;
  } else {
    item.clinicalApproved = false;
    item.clinicalReviewer = reviewer;
    item.clinicalNotes = `مرفوض سريرياً: ${reason}`;
  }

  item.publishedBy = null;
  item.publishedAt = null;
  item.updatedAt = new Date().toISOString();
  persistTranslations();
  return item;
}

/**
 * Publish Translation Item (Strict Gate: Both Reviews MUST be passed)
 */
function publishTranslationItem(id, publisher = 'admin@healthvibe.eg') {
  const item = getTranslationItemById(id);
  if (!item) throw new Error(`النص الطبي بالمعرف '${id}' غير موجود.`);

  if (!item.linguisticApproved) {
    throw new Error('لا يمكن نشر النص الطبي قبل اجتياز المراجعة اللغوية العربية والإنجليزية بنجاح.');
  }

  if (!item.clinicalApproved) {
    throw new Error('لا يمكن نشر النص الطبي قبل اجتياز المراجعة الطبية للسلامة السريرية من قِبل طبيب معتمد.');
  }

  item.status = TRANSLATION_STATUSES.APPROVED_FOR_PUBLICATION;
  item.publishedBy = publisher;
  item.publishedAt = new Date().toISOString();
  item.updatedAt = new Date().toISOString();

  persistTranslations();
  return item;
}

/**
 * Get Quality Metrics & Dashboard Summary
 */
function getQualitySummary() {
  const total = translationsStore.length;
  const published = translationsStore.filter(i => i.status === TRANSLATION_STATUSES.APPROVED_FOR_PUBLICATION).length;
  const pending = translationsStore.filter(i => i.status === TRANSLATION_STATUSES.PENDING_REVIEW || i.status === TRANSLATION_STATUSES.LINGUISTIC_APPROVED || i.status === TRANSLATION_STATUSES.CLINICAL_APPROVED).length;
  const rejected = translationsStore.filter(i => i.status === TRANSLATION_STATUSES.REJECTED).length;

  const needsLinguistic = translationsStore.filter(i => !i.linguisticApproved && i.status !== TRANSLATION_STATUSES.REJECTED).length;
  const needsClinical = translationsStore.filter(i => !i.clinicalApproved && i.status !== TRANSLATION_STATUSES.REJECTED).length;
  const readyToPublish = translationsStore.filter(i => i.linguisticApproved && i.clinicalApproved && i.status !== TRANSLATION_STATUSES.APPROVED_FOR_PUBLICATION).length;

  const highRisk = translationsStore.filter(i => i.clinicalRiskLevel === 'HIGH').length;
  const mediumRisk = translationsStore.filter(i => i.clinicalRiskLevel === 'MEDIUM').length;
  const lowRisk = translationsStore.filter(i => i.clinicalRiskLevel === 'LOW').length;

  // Average clinical safety score among approved
  const clinicalScores = translationsStore
    .filter(i => i.clinicalSafetyScore !== null && i.clinicalSafetyScore !== undefined)
    .map(i => i.clinicalSafetyScore);
  const avgClinicalScore = clinicalScores.length > 0
    ? Math.round((clinicalScores.reduce((a, b) => a + b, 0) / clinicalScores.length) * 10) / 10
    : 0;

  // Average linguistic score
  const lingScores = translationsStore
    .filter(i => i.linguisticScore !== null && i.linguisticScore !== undefined)
    .map(i => i.linguisticScore);
  const avgLinguisticScore = lingScores.length > 0
    ? Math.round((lingScores.reduce((a, b) => a + b, 0) / lingScores.length) * 10) / 10
    : 0;

  return {
    totalTexts: total,
    publishedTexts: published,
    pendingTexts: pending,
    rejectedTexts: rejected,
    needsLinguisticReview: needsLinguistic,
    needsClinicalReview: needsClinical,
    readyForPublishing: readyToPublish,
    avgClinicalSafetyScore: avgClinicalScore,
    avgLinguisticScore: avgLinguisticScore,
    riskBreakdown: {
      high: highRisk,
      medium: mediumRisk,
      low: lowRisk
    },
    publicationComplianceRate: total > 0 ? Math.round((published / total) * 100) : 0,
    lastAuditCheck: new Date().toISOString()
  };
}

/**
 * Formula Injection Protection (CWE-1236) for CSV Exports
 */
function escapeCsvValue(val) {
  if (val === null || val === undefined) return '""';
  let str = String(val).trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Export translation catalog as CSV with CWE-1236 sanitization
 */
function exportTranslationCatalogCsv(filters = {}) {
  const items = getAllTranslationItems(filters);
  const headers = [
    'Text_ID',
    'Context_Key',
    'Category',
    'Location_Screen',
    'Target_Audience',
    'Status',
    'Clinical_Risk_Level',
    'Arabic_Text',
    'English_Text',
    'Linguistic_Approved',
    'Linguistic_Reviewer',
    'Linguistic_Score',
    'Clinical_Approved',
    'Clinical_Reviewer',
    'Clinical_Safety_Score',
    'Published_By',
    'Published_At',
    'Rejection_Reason',
    'Created_At',
    'Updated_At'
  ];

  const rows = items.map(item => [
    escapeCsvValue(item.id),
    escapeCsvValue(item.contextKey),
    escapeCsvValue(item.category),
    escapeCsvValue(item.locationScreen),
    escapeCsvValue(item.targetAudience),
    escapeCsvValue(item.status),
    escapeCsvValue(item.clinicalRiskLevel),
    escapeCsvValue(item.textAr),
    escapeCsvValue(item.textEn),
    escapeCsvValue(item.linguisticApproved ? 'YES' : 'NO'),
    escapeCsvValue(item.linguisticReviewer || ''),
    escapeCsvValue(item.linguisticScore !== null ? item.linguisticScore : ''),
    escapeCsvValue(item.clinicalApproved ? 'YES' : 'NO'),
    escapeCsvValue(item.clinicalReviewer || ''),
    escapeCsvValue(item.clinicalSafetyScore !== null ? item.clinicalSafetyScore : ''),
    escapeCsvValue(item.publishedBy || ''),
    escapeCsvValue(item.publishedAt || ''),
    escapeCsvValue(item.rejectionReason || ''),
    escapeCsvValue(item.createdAt),
    escapeCsvValue(item.updatedAt)
  ].join(','));

  return [headers.join(','), ...rows].join('\n');
}

/**
 * Cryptographic HMAC-SHA256 signature for payload verification
 */
function generateTranslationIntegritySignature(data) {
  const serialized = typeof data === 'string' ? data : JSON.stringify(data);
  return crypto.createHmac('sha256', TRANSLATION_INTEGRITY_SECRET).update(serialized).digest('hex');
}

// Initial Boot
initializeTranslations();

module.exports = {
  TRANSLATION_STATUSES,
  CLINICAL_RISK_LEVELS,
  TRANSLATION_CATEGORIES,
  BASELINE_TRANSLATIONS,
  initializeTranslations,
  resetToBaseline,
  validateTextQuality,
  getAllTranslationItems,
  getTranslationItemById,
  getPublishedPatientText,
  submitNewTextForReview,
  updateTranslationItem,
  approveLinguisticReview,
  approveClinicalReview,
  rejectTranslationItem,
  publishTranslationItem,
  getQualitySummary,
  exportTranslationCatalogCsv,
  escapeCsvValue,
  generateTranslationIntegritySignature,
  detectAndSanitizePhi,
  computeItemIntegrityDigest,
  verifyItemIntegrity,
  encryptTranslationVault,
  decryptTranslationVault,
  PROHIBITED_CLINICAL_FIELDS,
  PHI_PATTERNS
};
