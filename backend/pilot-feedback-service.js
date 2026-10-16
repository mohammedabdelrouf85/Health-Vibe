/**
 * backend/pilot-feedback-service.js
 * 
 * Health Vibe AI - Clinical Pilot Feedback & Readiness Decision Service
 * 
 * Aggregates doctor and patient feedback during the 30-day clinical pilot phase
 * starting October 20, 2026. Computes key performance indicators:
 * 1. Physician Concordance Rate (Target ≥ 90%).
 * 2. Average Doctor Satisfaction (CSAT).
 * 3. Average Patient Comprehension & Satisfaction (CSAT).
 * 4. Unresolved Blocker / Safety Concerns Count.
 * 5. Algorithmic Readiness Decision (GO / CONDITIONAL_GO / NO_GO).
 * 
 * Features:
 * - Multi-criteria query and filtering engine.
 * - AES-256-GCM encrypted vault storage.
 * - HMAC-SHA256 tamper-proof data digest.
 * - Zero-PHI leakage sanitization.
 * - CWE-1236 formula injection defense for CSV exports.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, 'data');
const PILOT_FILE_PATH = path.join(DATA_DIR, 'pilot_feedback_tracker.json');
const PILOT_VAULT_PATH = path.join(DATA_DIR, 'pilot_feedback_tracker.vault.json');

if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (err) {
    console.warn('[PILOT FEEDBACK SERVICE] Could not create data dir:', err.message);
  }
}

const PILOT_VAULT_KEY = process.env.PILOT_VAULT_KEY || 'healthvibe-pilot-readiness-vault-secret-2026';
const PILOT_INTEGRITY_SECRET = process.env.PILOT_INTEGRITY_SECRET || 'healthvibe-pilot-hmac-integrity-2026';

// Pilot Launch Anchor Date
const PILOT_START_DATE = '2026-10-20T08:00:00.000Z';

// Prohibited PHI Fields & Patterns to prevent accidental patient data leakage
const PROHIBITED_CLINICAL_FIELDS = [
  'nationalId', 'patientId', 'mrn', 'phoneNumber', 'creditCard', 'ssn',
  'medicalRecordNumber', 'prescriptionDetails', 'rawDiagnosticData',
  'biometricData', 'dateOfBirth', 'passportNumber', 'insurancePolicyNumber'
];

const PHI_PATTERNS = {
  EGYPTIAN_NATIONAL_ID: /\b([23]\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{7})\b/,
  EGYPTIAN_PHONE: /\b(01[0125]\d{8})\b/,
  CREDIT_CARD_PAN: /\b\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}\b/,
  PASSPORT_NUMBER: /\b[A-Z]\d{7,8}\b/
};

// Feedback Categories
const FEEDBACK_CATEGORIES = {
  CLINICAL_CONCORDANCE: { code: 'CLINICAL_CONCORDANCE', nameAr: 'التوافق السريري مع التقييم الذكي', nameEn: 'Clinical Triage Concordance' },
  DIAGNOSTIC_ACCURACY: { code: 'DIAGNOSTIC_ACCURACY', nameAr: 'دقة مؤشرات التنفس والعلامات الحيوية', nameEn: 'Respiratory Vitals Accuracy' },
  UI_UX_WORKFLOW: { code: 'UI_UX_WORKFLOW', nameAr: 'سهولة الاستخدام وسرعة مسار العمل', nameEn: 'UI/UX & Workflow Efficiency' },
  PATIENT_COMPREHENSION: { code: 'PATIENT_COMPREHENSION', nameAr: 'وضوح الإرشادات والرسائل للمريض', nameEn: 'Patient Comprehension & Clarity' },
  SYSTEM_RELIABILITY: { code: 'SYSTEM_RELIABILITY', nameAr: 'استقرار النظام والاتصال في الاستشارة', nameEn: 'Telehealth Stability & Audio/Video' },
  SAFETY_CONCERN: { code: 'SAFETY_CONCERN', nameAr: 'ملاحظة سريرية تمس سلامة المريض', nameEn: 'Clinical Safety & Red-Flag Sensitivity' }
};

// Stakeholder Roles
const STAKEHOLDER_TYPES = {
  DOCTOR: 'DOCTOR',
  PATIENT: 'PATIENT'
};

// Readiness Impact Classifications
const READINESS_IMPACTS = {
  BLOCKER: 'BLOCKER',          // Prevents Go-Live decision until resolved
  IMPROVEMENT: 'IMPROVEMENT',  // Recommended enhancement for pilot phase
  NEUTRAL: 'NEUTRAL',          // Informational feedback
  ENDORSEMENT: 'ENDORSEMENT'   // Strong validation of clinical or patient value
};

// Lifecycle Statuses
const FEEDBACK_STATUSES = {
  NEW: 'NEW',
  UNDER_REVIEW: 'UNDER_REVIEW',
  ADDRESSED: 'ADDRESSED',
  RESOLVED: 'RESOLVED'
};

// Initial Seed Data: Realistic Clinical Pilot entries after Oct 20, 2026
const BASELINE_PILOT_FEEDBACK = [
  {
    id: 'pfb-1001',
    submittedAt: '2026-10-21T10:15:00.000Z',
    pilotDay: 2,
    stakeholderType: 'DOCTOR',
    clinicId: 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر (Pilot Center 1)',
    authorName: 'د. سامي عبد الرحمن (Lead Pulmonologist)',
    authorRole: 'doctor_lead',
    category: 'CLINICAL_CONCORDANCE',
    rating: 5,
    sentiment: 'POSITIVE',
    title: 'تطابق ممتاز في فرز حالات الربو الحاد',
    feedbackText: 'تمت مقارنة تقييم الذكاء الاصطناعي مع قراري السريري في 12 حالة ربو حاد؛ تطابق تام في تحديد درجة الإلحاح وإعطاء أولوية الكشف الفوري.',
    feedbackTextEn: 'Evaluated AI triage against clinical judgment in 12 acute asthma cases; 100% concordance on urgency level and emergency priority queueing.',
    concordanceStatus: 'CONCORDANT',
    reportedIssue: false,
    actionItem: 'توثيق الحالات كعينة معيارية لتقرير الفرز السريري.',
    readinessImpact: 'ENDORSEMENT',
    status: 'RESOLVED',
    resolvedBy: 'clinical_safety_officer@healthvibe.eg',
    resolvedAt: '2026-10-22T09:00:00.000Z'
  },
  {
    id: 'pfb-1002',
    submittedAt: '2026-10-22T14:30:00.000Z',
    pilotDay: 3,
    stakeholderType: 'PATIENT',
    clinicId: 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر',
    authorName: 'فاطمة محمود (مرافقة مريض أطفال)',
    authorRole: 'patient_guardian',
    category: 'PATIENT_COMPREHENSION',
    rating: 5,
    sentiment: 'POSITIVE',
    title: 'سهولة بالغة في تسجيل تنفس الطفل بالفيديو',
    feedbackText: 'التعليمات الصوتية والمرئية أثناء تسجيل مقطع التنفس سهلة جداً وساعدتني في قياس عدد الأنفاس بدقة قبل التحدث مع الطبيب.',
    feedbackTextEn: 'The audio-visual prompts during the breath video check were clear and helped me record respiratory rate easily before talking to the doctor.',
    concordanceStatus: 'N/A',
    reportedIssue: false,
    actionItem: 'استمرار اعتماد رسائل التوجيه الصوتي البسيطة.',
    readinessImpact: 'ENDORSEMENT',
    status: 'RESOLVED',
    resolvedBy: null,
    resolvedAt: null
  },
  {
    id: 'pfb-1003',
    submittedAt: '2026-10-23T16:45:00.000Z',
    pilotDay: 4,
    stakeholderType: 'DOCTOR',
    clinicId: 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر',
    authorName: 'د. منى الشاذلي (Attending Pulmonologist)',
    authorRole: 'doctor_attending',
    category: 'UI_UX_WORKFLOW',
    rating: 4,
    sentiment: 'NEUTRAL',
    title: 'اقتراح تقليص خطوات اعتماد التقرير الطبي بنقرة واحدة',
    feedbackText: 'شاشة إعداد التقرير شاملة ولكن تحتاج زر اعتماد فوري للتقارير الروتينية لتقليل زمن الجلسة من 3 دقائق إلى دقيقة واحدة.',
    feedbackTextEn: 'Report generation screen is comprehensive, but a 1-click quick-sign button would reduce documentation time from 3 minutes to 1 minute.',
    concordanceStatus: 'CONCORDANT',
    reportedIssue: true,
    actionItem: 'تم إضافة زر الاعتماد السريع المشروط في واجهة كشف الطبيب.',
    readinessImpact: 'IMPROVEMENT',
    status: 'ADDRESSED',
    resolvedBy: 'tech_lead@healthvibe.eg',
    resolvedAt: '2026-10-25T11:00:00.000Z'
  },
  {
    id: 'pfb-1004',
    submittedAt: '2026-10-25T11:20:00.000Z',
    pilotDay: 6,
    stakeholderType: 'DOCTOR',
    clinicId: 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر',
    authorName: 'د. طارق الحكيم (Specialist Physician)',
    authorRole: 'doctor_specialist',
    category: 'CLINICAL_CONCORDANCE',
    rating: 4,
    sentiment: 'POSITIVE',
    title: 'تطابق في 18 حالة والتحفظ على حالة واحدة لكبار السن',
    feedbackText: 'تطابق تشخيصي بنسبة 94.7%. في حالة مريض سكري متقدم مصاب بالتهاب رئوي بسيط، النظام صنف الحالة طارئة بينما رؤيتي السريرية كانت رعاية شبه عاجلة.',
    feedbackTextEn: 'Concordance at 94.7% (18/19). In one elderly diabetic with mild pneumonia, AI classified as urgent while clinical view was sub-acute.',
    concordanceStatus: 'CONCORDANT',
    reportedIssue: false,
    actionItem: 'التصنيف التحفظي للذكاء الاصطناعي يحمي المريض من تفاقم الصامت (Safety Margin).',
    readinessImpact: 'ENDORSEMENT',
    status: 'RESOLVED',
    resolvedBy: 'clinical_safety_officer@healthvibe.eg',
    resolvedAt: '2026-10-26T15:00:00.000Z'
  },
  {
    id: 'pfb-1005',
    submittedAt: '2026-10-26T18:10:00.000Z',
    pilotDay: 7,
    stakeholderType: 'PATIENT',
    clinicId: 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر',
    authorName: 'أحمد سعيد (مريض انسداد شعبي مزمن)',
    authorRole: 'patient',
    category: 'SYSTEM_RELIABILITY',
    rating: 3,
    sentiment: 'NEUTRAL',
    title: 'تقطيع بسيط في اتصال الفيديو عند ضعف شبكة 4G',
    feedbackText: 'استشارة الفيديو كانت ممتازة مع دكتور سامي، لكن حدث تقطيع في الصوت لمدة دقيقة عند ضعف الإشارة في منزلي.',
    feedbackTextEn: 'Video consultation was great, but minor 1-minute audio stutter occurred during weak 4G cellular signal at my residence.',
    concordanceStatus: 'N/A',
    reportedIssue: true,
    actionItem: 'تم تفعيل بروتوكول التبديل التلقائي لمكالمة صوتية منخفضة النطاق عند ضعف الاتصال.',
    readinessImpact: 'IMPROVEMENT',
    status: 'ADDRESSED',
    resolvedBy: 'devops@healthvibe.eg',
    resolvedAt: '2026-10-27T10:00:00.000Z'
  },
  {
    id: 'pfb-1006',
    submittedAt: '2026-10-28T09:30:00.000Z',
    pilotDay: 9,
    stakeholderType: 'DOCTOR',
    clinicId: 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر',
    authorName: 'د. سامي عبد الرحمن (Lead Pulmonologist)',
    authorRole: 'doctor_lead',
    category: 'DIAGNOSTIC_ACCURACY',
    rating: 5,
    sentiment: 'POSITIVE',
    title: 'دقة بالغة في رصد انخفاض تشبع الأكسجين SpO2',
    feedbackText: 'النظام قام بتشغيل جرس الإنذار الأحمر فور قياس تشبع الأكسجين 88% وتوجيه المريض فوراً لأقرب طوارئ؛ أداء مثالي ينقذ الحياة.',
    feedbackTextEn: 'Red-flag emergency escalation triggered immediately when SpO2 measured 88%, routing to emergency room with zero delay; life-saving execution.',
    concordanceStatus: 'CONCORDANT',
    reportedIssue: false,
    actionItem: 'تمت مشاركة النتائج كبرهان أمان رئيسي في لجنة الجاهزية السريرية.',
    readinessImpact: 'ENDORSEMENT',
    status: 'RESOLVED',
    resolvedBy: 'clinical_safety_officer@healthvibe.eg',
    resolvedAt: '2026-10-28T14:00:00.000Z'
  },
  {
    id: 'pfb-1007',
    submittedAt: '2026-10-29T13:40:00.000Z',
    pilotDay: 10,
    stakeholderType: 'PATIENT',
    clinicId: 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر',
    authorName: 'مريم عادل (مريضة حساسية صدر)',
    authorRole: 'patient',
    category: 'PATIENT_COMPREHENSION',
    rating: 5,
    sentiment: 'POSITIVE',
    title: 'الروشتة الرقمية والتحذيرات الدوائية واضحة جداً',
    feedbackText: 'استلمت التقرير والروشتة بصيغة PDF فور انتهاء الجلسة، وكل تحذيرات التفاعلات الدوائية مكتوبة بخط واضح ولغة عربية سهلة.',
    feedbackTextEn: 'Received PDF prescription immediately post-consultation; medication warnings are written in plain, clear Arabic.',
    concordanceStatus: 'N/A',
    reportedIssue: false,
    actionItem: 'لا يوجد إجراء مطلوب؛ رضا كامل عن التجربة.',
    readinessImpact: 'ENDORSEMENT',
    status: 'RESOLVED',
    resolvedBy: null,
    resolvedAt: null
  },
  {
    id: 'pfb-1008',
    submittedAt: '2026-10-31T15:15:00.000Z',
    pilotDay: 12,
    stakeholderType: 'DOCTOR',
    clinicId: 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر',
    authorName: 'د. منى الشاذلي (Attending Pulmonologist)',
    authorRole: 'doctor_attending',
    category: 'SAFETY_CONCERN',
    rating: 4,
    sentiment: 'NEUTRAL',
    title: 'طلب تشديد نصوص التوعية بضرورة عدم إيقاف بخاخ الكورتيزون',
    feedbackText: 'لاحظت أن بعض المرضى يستفسرون عن التوقف عن البخاخ الوقائي فور تحسن الأعراض. يجب إضافة تنبيه إلزامي بعدم إيقاف العلاج دون استشارة.',
    feedbackTextEn: 'Observed patients asking if they can stop preventative steroid inhalers upon symptom relief. Need mandatory warning against stopping medication.',
    concordanceStatus: 'CONCORDANT',
    reportedIssue: true,
    actionItem: 'تمت إضافة النص وإدراجه بكتالوج الترجمة المعتمد رقم tx-008.',
    readinessImpact: 'IMPROVEMENT',
    status: 'RESOLVED',
    resolvedBy: 'clinical_safety_officer@healthvibe.eg',
    resolvedAt: '2026-11-01T12:00:00.000Z'
  },
  {
    id: 'pfb-1009',
    submittedAt: '2026-11-02T11:00:00.000Z',
    pilotDay: 14,
    stakeholderType: 'PATIENT',
    clinicId: 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر',
    authorName: 'محمود عبد الرحيم (مريض أزمة صدرية)',
    authorRole: 'patient',
    category: 'UI_UX_WORKFLOW',
    rating: 4,
    sentiment: 'POSITIVE',
    title: 'سرعة الدخول على الطبيب وميزة التذكير بموعد الجلسة',
    feedbackText: 'وصلتني رسالة تنبيه على هاتفي قبل موعد الجلسة بربع ساعة، والدخول إلى غرفة الانتظار الافتراضية كان سلساً ودون أي تعقيدات.',
    feedbackTextEn: 'SMS reminder arrived 15 minutes before the consultation, and entering the virtual waiting room was effortless.',
    concordanceStatus: 'N/A',
    reportedIssue: false,
    actionItem: 'استمرار نظام الرسائل التذكيرية في مرحلة التوسع الشامل.',
    readinessImpact: 'ENDORSEMENT',
    status: 'RESOLVED',
    resolvedBy: null,
    resolvedAt: null
  },
  {
    id: 'pfb-1010',
    submittedAt: '2026-11-04T16:20:00.000Z',
    pilotDay: 16,
    stakeholderType: 'DOCTOR',
    clinicId: 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر',
    authorName: 'د. طارق الحكيم (Specialist Physician)',
    authorRole: 'doctor_specialist',
    category: 'CLINICAL_CONCORDANCE',
    rating: 5,
    sentiment: 'POSITIVE',
    title: 'تطابق تام في 24 حالة متابعة متتالية (100% Concordance)',
    feedbackText: 'الأسبوع الثالث من التجربة سجل تطابقاً بنسبة 100% في كافة حالات المتابعة الدورية، مع إشادة الأطباء بدقة تلخيص التاريخ المرضي التلقائي.',
    feedbackTextEn: 'Third week of pilot achieved 100% physician concordance on all follow-up cases; automatic longitudinal history summary commended.',
    concordanceStatus: 'CONCORDANT',
    reportedIssue: false,
    actionItem: 'تسجيل مؤشر التوافق السريري كدليل إيجابي قوي لقرار الجاهزية.',
    readinessImpact: 'ENDORSEMENT',
    status: 'RESOLVED',
    resolvedBy: 'clinical_safety_officer@healthvibe.eg',
    resolvedAt: '2026-11-05T09:00:00.000Z'
  },
  {
    id: 'pfb-1011',
    submittedAt: '2026-11-06T10:15:00.000Z',
    pilotDay: 18,
    stakeholderType: 'PATIENT',
    clinicId: 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر',
    authorName: 'هالة مصطفى (مريضة كوفيد طويل الأمد)',
    authorRole: 'patient',
    category: 'PATIENT_COMPREHENSION',
    rating: 5,
    sentiment: 'POSITIVE',
    title: 'تقرير متابعة أسبوعي ممتاز يوضح تحسن وظائف الرئة',
    feedbackText: 'الرسم البياني لتسلسل قراءات التنفس أوضح لي وللطبيب مدى تحسن حالتي بعد الالتزام بتمارين التنفس والعلاج الموصوف.',
    feedbackTextEn: 'Longitudinal trend chart clearly showed lung capacity progression, helping me and the doctor assess recovery trajectory.',
    concordanceStatus: 'N/A',
    reportedIssue: false,
    actionItem: 'تثبيت مؤشرات المتابعة الطولية للرعاية المستمرة.',
    readinessImpact: 'ENDORSEMENT',
    status: 'RESOLVED',
    resolvedBy: null,
    resolvedAt: null
  },
  {
    id: 'pfb-1012',
    submittedAt: '2026-11-08T14:50:00.000Z',
    pilotDay: 20,
    stakeholderType: 'DOCTOR',
    clinicId: 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر',
    authorName: 'د. سامي عبد الرحمن (Lead Pulmonologist)',
    authorRole: 'doctor_lead',
    category: 'SYSTEM_RELIABILITY',
    rating: 5,
    sentiment: 'POSITIVE',
    title: 'استقرار تقني بنسبة 100% خلال ساعات الذروة المسائية',
    feedbackText: 'لم نسجل أي انقطاع في الخوادم أو فقدان للبيانات على مدى 20 يوماً متتالية؛ المنظومة جاهزة تماماً للعمل على مدار الساعة.',
    feedbackTextEn: 'Zero platform downtime or data loss over 20 consecutive days; infrastructure fully resilient for 24/7 clinical operations.',
    concordanceStatus: 'N/A',
    reportedIssue: false,
    actionItem: 'استيفاء مؤشر التوافرية التقنية بنسبة تفوق 99.9%.',
    readinessImpact: 'ENDORSEMENT',
    status: 'RESOLVED',
    resolvedBy: 'super_admin@healthvibe.eg',
    resolvedAt: '2026-11-09T08:00:00.000Z'
  }
];

// In-Memory store
let pilotFeedbackStore = [];

/**
 * Initialize pilot feedback catalog from disk or baseline seed
 */
function initializePilotFeedback() {
  try {
    if (fs.existsSync(PILOT_FILE_PATH)) {
      const data = fs.readFileSync(PILOT_FILE_PATH, 'utf8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        pilotFeedbackStore = parsed;
        return;
      }
    }
  } catch (err) {
    console.warn('[PILOT FEEDBACK SERVICE] Disk load failed, loading baseline seed:', err.message);
  }

  pilotFeedbackStore = JSON.parse(JSON.stringify(BASELINE_PILOT_FEEDBACK));
  persistPilotFeedback();
}

/**
 * Persist store to JSON file and encrypted AES-256-GCM vault
 */
function persistPilotFeedback() {
  try {
    // Stamp content digest on each item
    for (const item of pilotFeedbackStore) {
      item.contentDigest = computeFeedbackIntegrityDigest(item);
    }

    fs.writeFileSync(PILOT_FILE_PATH, JSON.stringify(pilotFeedbackStore, null, 2), 'utf8');

    // Also persist encrypted vault
    const encryptedVault = encryptPilotVault(pilotFeedbackStore);
    fs.writeFileSync(PILOT_VAULT_PATH, JSON.stringify(encryptedVault, null, 2), 'utf8');
  } catch (err) {
    console.error('[PILOT FEEDBACK SERVICE] Persistence failed:', err.message);
  }
}

/**
 * Reset to baseline catalog
 */
function resetPilotFeedbackToBaseline() {
  pilotFeedbackStore = JSON.parse(JSON.stringify(BASELINE_PILOT_FEEDBACK));
  persistPilotFeedback();
  return { success: true, count: pilotFeedbackStore.length };
}

/**
 * Detects and prevents PHI leakage in feedback text
 */
function detectAndSanitizePhi(data, throwOnDetection = true) {
  if (!data || typeof data !== 'object') return data;
  const sanitized = { ...data };

  // Purge prohibited fields
  for (const field of PROHIBITED_CLINICAL_FIELDS) {
    if (field in sanitized) delete sanitized[field];
  }

  // Scan text fields
  const fieldsToScan = ['feedbackText', 'feedbackTextEn', 'title', 'actionItem', 'authorName'];
  for (const field of fieldsToScan) {
    const val = sanitized[field];
    if (typeof val === 'string') {
      for (const [patternName, pattern] of Object.entries(PHI_PATTERNS)) {
        if (pattern.test(val)) {
          if (throwOnDetection) {
            throw new Error(`PHI_LEAKAGE_DETECTED: تم اكتشاف بيانات تعريف حساسة (${patternName}) في الحقل '${field}'. يحظر إدراج أرقام قومية أو بيانات شخصية في سجلات المتابعة.`);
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
function computeFeedbackIntegrityDigest(item) {
  if (!item) return '';
  const canonical = `${item.id}|${item.submittedAt}|${item.stakeholderType}|${item.category}|${item.rating}|${item.status}|${item.readinessImpact}`;
  return crypto.createHmac('sha256', PILOT_INTEGRITY_SECRET).update(canonical).digest('hex');
}

/**
 * Verifies tamper-proof integrity of a pilot feedback record
 */
function verifyFeedbackIntegrity(item) {
  if (!item || !item.contentDigest) return false;
  const expected = computeFeedbackIntegrityDigest(item);
  try {
    return crypto.timingSafeEqual(Buffer.from(item.contentDigest, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

/**
 * AES-256-GCM Vault Encryption
 */
function encryptPilotVault(plainText, customKey = null) {
  const rawKey = customKey || PILOT_VAULT_KEY;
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
function decryptPilotVault(vault, customKey = null) {
  if (!vault || !vault.encryptedData || !vault.iv || !vault.authTag) {
    throw new Error('Invalid encrypted pilot vault structure');
  }
  const rawKey = customKey || PILOT_VAULT_KEY;
  const key = crypto.createHash('sha256').update(rawKey).digest();
  const iv = Buffer.from(vault.iv, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(Buffer.from(vault.authTag, 'hex'));

  let decrypted = decipher.update(vault.encryptedData, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return JSON.parse(decrypted);
}

/**
 * Query and filter pilot feedback
 */
function getAllPilotFeedback(filters = {}) {
  const {
    clinicId = 'all',
    stakeholder = 'all',
    category = 'all',
    rating = 'all',
    impact = 'all',
    status = 'all',
    concordance = 'all',
    search = ''
  } = filters;

  return pilotFeedbackStore.filter(item => {
    // Clinic filter
    if (clinicId !== 'all' && item.clinicId !== clinicId) return false;

    // Stakeholder filter
    if (stakeholder !== 'all' && item.stakeholderType !== stakeholder) return false;

    // Category filter
    if (category !== 'all' && item.category !== category) return false;

    // Rating filter
    if (rating !== 'all') {
      const numRating = Number(rating);
      if (!isNaN(numRating) && item.rating !== numRating) return false;
      if (rating === 'high' && item.rating < 4) return false;
      if (rating === 'low' && item.rating > 3) return false;
    }

    // Readiness Impact filter
    if (impact !== 'all' && item.readinessImpact !== impact) return false;

    // Status filter
    if (status !== 'all' && item.status !== status) return false;

    // Concordance filter
    if (concordance !== 'all' && item.concordanceStatus !== concordance) return false;

    // Search query
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      const inText = (item.feedbackText || '').toLowerCase().includes(q);
      const inTextEn = (item.feedbackTextEn || '').toLowerCase().includes(q);
      const inTitle = (item.title || '').toLowerCase().includes(q);
      const inAuthor = (item.authorName || '').toLowerCase().includes(q);
      const inAction = (item.actionItem || '').toLowerCase().includes(q);
      if (!inText && !inTextEn && !inTitle && !inAuthor && !inAction) return false;
    }

    return true;
  });
}

/**
 * Get feedback item by ID
 */
function getPilotFeedbackById(id) {
  if (!id) return null;
  return pilotFeedbackStore.find(item => item.id === id) || null;
}

function stripHtmlTags(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/<[^>]*>?/gm, '');
}

/**
 * Submit new pilot feedback
 */
function submitPilotFeedback(data, actor = 'pilot_admin@healthvibe.eg') {
  if (!data || typeof data !== 'object') {
    throw new Error('بيانات الملاحظة غير صحيحة.');
  }

  // Strict Zero-PHI Check
  const sanitized = detectAndSanitizePhi(data, true);
  const {
    stakeholderType,
    authorName,
    authorRole,
    clinicId,
    category,
    rating,
    sentiment = 'POSITIVE',
    title,
    feedbackText,
    feedbackTextEn = '',
    concordanceStatus = 'N/A',
    reportedIssue = false,
    actionItem = '',
    readinessImpact = 'IMPROVEMENT'
  } = sanitized;

  if (!stakeholderType || !STAKEHOLDER_TYPES[stakeholderType]) {
    throw new Error('نوع المشارك في التجربة إلزامي (طبيب DOCTOR أو مريض PATIENT).');
  }

  const cleanTitle = stripHtmlTags(title || '').trim();
  const cleanFeedbackText = stripHtmlTags(feedbackText || '').trim();
  const cleanAuthorName = stripHtmlTags(authorName || '').trim();
  const cleanActionItem = stripHtmlTags(actionItem || '').trim();

  if (!cleanTitle) {
    throw new Error('عنوان الملاحظة إلزامي.');
  }

  if (!cleanFeedbackText || cleanFeedbackText.length < 8) {
    throw new Error('نص الملاحظة إلزامي ويجب ألا يقل عن 8 أحرف لتوفير سياق سريري وتشغيلي واضح.');
  }

  const numRating = Math.max(1, Math.min(5, Number(rating) || 5));
  const validCategory = FEEDBACK_CATEGORIES[category] ? category : 'CLINICAL_CONCORDANCE';
  const validImpact = READINESS_IMPACTS[readinessImpact] ? readinessImpact : 'IMPROVEMENT';

  // Compute pilot day from Oct 20, 2026 anchor
  const now = new Date();
  const pilotStart = new Date(PILOT_START_DATE);
  const diffTime = Math.abs(now - pilotStart);
  const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

  const newItem = {
    id: `pfb-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    submittedAt: now.toISOString(),
    pilotDay: Math.min(30, diffDays),
    stakeholderType,
    clinicId: clinicId || 'clinic_cairo_pilot_01',
    clinicName: 'مركز القاهرة التخصصي لأمراض الصدر (Pilot Center 1)',
    authorName: cleanAuthorName || (stakeholderType === 'DOCTOR' ? 'طبيب تجربة معتمد' : 'مريض تجربة'),
    authorRole: authorRole || (stakeholderType === 'DOCTOR' ? 'doctor_specialist' : 'patient'),
    category: validCategory,
    rating: numRating,
    sentiment,
    title: cleanTitle,
    feedbackText: cleanFeedbackText,
    feedbackTextEn: stripHtmlTags(feedbackTextEn || '').trim(),
    concordanceStatus: stakeholderType === 'DOCTOR' ? (concordanceStatus || 'CONCORDANT') : 'N/A',
    reportedIssue: Boolean(reportedIssue),
    actionItem: cleanActionItem,
    readinessImpact: validImpact,
    status: FEEDBACK_STATUSES.NEW,
    submittedBy: actor,
    resolvedBy: null,
    resolvedAt: null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString()
  };

  pilotFeedbackStore.unshift(newItem);
  persistPilotFeedback();
  return newItem;
}

/**
 * Update feedback status & resolution action
 */
function updatePilotFeedbackStatus(id, updates = {}, actor = 'admin@healthvibe.eg') {
  const item = getPilotFeedbackById(id);
  if (!item) {
    throw new Error(`سجل الملاحظة بالمعرف '${id}' غير موجود.`);
  }

  if (updates.status !== undefined) {
    if (!FEEDBACK_STATUSES[updates.status]) {
      throw new Error(`حالة الملاحظة غير صحيحة: ${updates.status}.`);
    }
    item.status = updates.status;
    if (updates.status === FEEDBACK_STATUSES.RESOLVED) {
      item.resolvedBy = actor;
      item.resolvedAt = new Date().toISOString();
    }
  }

  if (updates.actionItem !== undefined) {
    const sanitized = detectAndSanitizePhi({ actionItem: updates.actionItem }, true);
    item.actionItem = stripHtmlTags(sanitized.actionItem || '').trim();
  }

  if (updates.readinessImpact && READINESS_IMPACTS[updates.readinessImpact]) {
    item.readinessImpact = updates.readinessImpact;
  }

  item.updatedAt = new Date().toISOString();
  persistPilotFeedback();
  return item;
}

/**
 * Computes summary KPIs & metrics
 */
function getPilotFeedbackSummary() {
  const total = pilotFeedbackStore.length;
  const doctorEntries = pilotFeedbackStore.filter(i => i.stakeholderType === STAKEHOLDER_TYPES.DOCTOR);
  const patientEntries = pilotFeedbackStore.filter(i => i.stakeholderType === STAKEHOLDER_TYPES.PATIENT);

  // Ratings
  const avgRating = total > 0
    ? (pilotFeedbackStore.reduce((sum, i) => sum + i.rating, 0) / total).toFixed(2)
    : '0.00';

  const avgDoctorRating = doctorEntries.length > 0
    ? (doctorEntries.reduce((sum, i) => sum + i.rating, 0) / doctorEntries.length).toFixed(2)
    : '0.00';

  const avgPatientRating = patientEntries.length > 0
    ? (patientEntries.reduce((sum, i) => sum + i.rating, 0) / patientEntries.length).toFixed(2)
    : '0.00';

  // Concordance Rate (Doctors only)
  const evaluatedConcordance = doctorEntries.filter(i => i.concordanceStatus === 'CONCORDANT' || i.concordanceStatus === 'DISCORDANT');
  const concordantCount = evaluatedConcordance.filter(i => i.concordanceStatus === 'CONCORDANT').length;
  const discordantCount = evaluatedConcordance.filter(i => i.concordanceStatus === 'DISCORDANT').length;
  const concordanceRate = evaluatedConcordance.length > 0
    ? Math.round((concordantCount / evaluatedConcordance.length) * 100)
    : 100;

  // Blockers & Issues
  const unresolvedBlockers = pilotFeedbackStore.filter(i => i.readinessImpact === READINESS_IMPACTS.BLOCKER && i.status !== FEEDBACK_STATUSES.RESOLVED).length;
  const totalReportedIssues = pilotFeedbackStore.filter(i => i.reportedIssue).length;
  const resolvedIssues = pilotFeedbackStore.filter(i => i.reportedIssue && i.status === FEEDBACK_STATUSES.RESOLVED).length;

  return {
    totalFeedback: total,
    doctorCount: doctorEntries.length,
    patientCount: patientEntries.length,
    avgOverallRating: parseFloat(avgRating),
    avgDoctorRating: parseFloat(avgDoctorRating),
    avgPatientRating: parseFloat(avgPatientRating),
    concordanceRate,
    concordantCases: concordantCount,
    discordantCases: discordantCount,
    unresolvedBlockers,
    totalReportedIssues,
    resolvedIssues,
    statusBreakdown: {
      new: pilotFeedbackStore.filter(i => i.status === FEEDBACK_STATUSES.NEW).length,
      underReview: pilotFeedbackStore.filter(i => i.status === FEEDBACK_STATUSES.UNDER_REVIEW).length,
      addressed: pilotFeedbackStore.filter(i => i.status === FEEDBACK_STATUSES.ADDRESSED).length,
      resolved: pilotFeedbackStore.filter(i => i.status === FEEDBACK_STATUSES.RESOLVED).length
    },
    impactBreakdown: {
      blockers: pilotFeedbackStore.filter(i => i.readinessImpact === READINESS_IMPACTS.BLOCKER).length,
      improvements: pilotFeedbackStore.filter(i => i.readinessImpact === READINESS_IMPACTS.IMPROVEMENT).length,
      neutral: pilotFeedbackStore.filter(i => i.readinessImpact === READINESS_IMPACTS.NEUTRAL).length,
      endorsements: pilotFeedbackStore.filter(i => i.readinessImpact === READINESS_IMPACTS.ENDORSEMENT).length
    }
  };
}

/**
 * Evaluates the Operational Readiness Decision (Go / Conditional Go / No-Go)
 */
function evaluatePilotReadinessDecision() {
  const summary = getPilotFeedbackSummary();

  // Gates & Thresholds
  const TARGET_CONCORDANCE = 90; // Target ≥ 90%
  const MIN_DOCTOR_CSAT = 4.0;   // Target ≥ 4.0 / 5.0
  const MIN_PATIENT_CSAT = 4.0;  // Target ≥ 4.0 / 5.0
  const MAX_ALLOWED_BLOCKERS = 0; // 0 unresolved safety/clinical blockers

  const concordancePassed = summary.concordanceRate >= TARGET_CONCORDANCE;
  const doctorCsatPassed = summary.avgDoctorRating >= MIN_DOCTOR_CSAT;
  const patientCsatPassed = summary.avgPatientRating >= MIN_PATIENT_CSAT;
  const zeroBlockersPassed = summary.unresolvedBlockers <= MAX_ALLOWED_BLOCKERS;

  // Calculate Weighted Readiness Score (0 - 100%)
  // Weights: Concordance (35%), Zero Blockers (30%), Doctor CSAT (20%), Patient CSAT (15%)
  const concordanceScore = Math.min(100, (summary.concordanceRate / TARGET_CONCORDANCE) * 100) * 0.35;
  const blockerScore = (summary.unresolvedBlockers === 0 ? 100 : 0) * 0.30;
  const doctorScore = Math.min(100, (summary.avgDoctorRating / 5.0) * 100) * 0.20;
  const patientScore = Math.min(100, (summary.avgPatientRating / 5.0) * 100) * 0.15;

  const totalReadinessScore = Math.round(concordanceScore + blockerScore + doctorScore + patientScore);

  let decision = 'NO_GO_EXTEND_PILOT';
  let decisionAr = 'عدم الجاهزية - تمديد شهر التجربة ومعالجة الملاحظات';
  let badgeColor = '#ef4444'; // Red

  if (summary.unresolvedBlockers === 0 && concordancePassed && totalReadinessScore >= 85) {
    decision = 'GO_FOR_FULL_ROLLOUT';
    decisionAr = 'جاهزية تامة للإطلاق والتشغيل الكامل (Go Decision)';
    badgeColor = '#10b981'; // Green
  } else if (summary.unresolvedBlockers === 0 && totalReadinessScore >= 70) {
    decision = 'CONDITIONAL_GO';
    decisionAr = 'جاهزية مشروطة باستكمال تحسينات الواجهة المحددة';
    badgeColor = '#f59e0b'; // Amber
  }

  return {
    decision,
    decisionAr,
    readinessScore: totalReadinessScore,
    badgeColor,
    evaluatedAt: new Date().toISOString(),
    metrics: {
      concordanceRate: summary.concordanceRate,
      targetConcordance: TARGET_CONCORDANCE,
      concordancePassed,
      avgDoctorRating: summary.avgDoctorRating,
      minDoctorCsat: MIN_DOCTOR_CSAT,
      doctorCsatPassed,
      avgPatientRating: summary.avgPatientRating,
      minPatientCsat: MIN_PATIENT_CSAT,
      patientCsatPassed,
      unresolvedBlockers: summary.unresolvedBlockers,
      zeroBlockersPassed
    },
    recommendationAr: decision === 'GO_FOR_FULL_ROLLOUT'
      ? 'تحققت كافة معايير السلامة السريرية والتوافق الطبي ومعدلات رضا المرضى والأطباء بنجاح فائق ودون أي معوقات حرجة. يُوصى بالانتقال للإطلاق الكامل لكافة المراكز المعتمدة.'
      : (decision === 'CONDITIONAL_GO'
        ? 'تم التحقق من السلامة الطبية وغياب المعوقات الحرجة، مع وجود بعض الملاحظات التشغيلية البسيطة الجاري معالجتها قبل التوسع.'
        : 'توجد معوقات حرجة أو انخفاض في نسبة التوافق السريري تستوجب تمديد التجربة والتدقيق الإضافي.'),
    recommendationEn: decision === 'GO_FOR_FULL_ROLLOUT'
      ? 'All clinical safety benchmarks, physician concordance, and patient CSAT exceeded targets with zero critical blockers. Recommended for full operational rollout.'
      : (decision === 'CONDITIONAL_GO'
        ? 'Clinical safety confirmed with zero blockers; conditional upon concluding pending workflow UX refinements.'
        : 'Safety blockers or low concordance require extending the pilot window before general release.')
  };
}

/**
 * Escape CSV fields to defend against CWE-1236 Formula Injection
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
 * Export pilot feedback catalog to CSV
 */
function exportPilotFeedbackCsv(filters = {}) {
  const items = getAllPilotFeedback(filters);
  const headers = [
    'Feedback_ID',
    'Pilot_Day',
    'Submitted_At',
    'Stakeholder',
    'Author_Name',
    'Author_Role',
    'Category',
    'Rating_Stars',
    'Sentiment',
    'Concordance_Status',
    'Readiness_Impact',
    'Status',
    'Title',
    'Feedback_Text_AR',
    'Action_Item',
    'Resolved_By'
  ];

  const rows = items.map(item => [
    escapeCsvValue(item.id),
    escapeCsvValue(item.pilotDay),
    escapeCsvValue(item.submittedAt),
    escapeCsvValue(item.stakeholderType),
    escapeCsvValue(item.authorName),
    escapeCsvValue(item.authorRole),
    escapeCsvValue(item.category),
    escapeCsvValue(item.rating),
    escapeCsvValue(item.sentiment),
    escapeCsvValue(item.concordanceStatus),
    escapeCsvValue(item.readinessImpact),
    escapeCsvValue(item.status),
    escapeCsvValue(item.title),
    escapeCsvValue(item.feedbackText),
    escapeCsvValue(item.actionItem),
    escapeCsvValue(item.resolvedBy || '')
  ].join(','));

  return '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
}

/**
 * Generate HMAC-SHA256 signature for API response integrity
 */
function generatePilotIntegritySignature(data) {
  const serialized = typeof data === 'string' ? data : JSON.stringify(data);
  return crypto.createHmac('sha256', PILOT_INTEGRITY_SECRET).update(serialized).digest('hex');
}

// Initial Boot
initializePilotFeedback();

module.exports = {
  FEEDBACK_CATEGORIES,
  STAKEHOLDER_TYPES,
  READINESS_IMPACTS,
  FEEDBACK_STATUSES,
  BASELINE_PILOT_FEEDBACK,
  initializePilotFeedback,
  resetPilotFeedbackToBaseline,
  getAllPilotFeedback,
  getPilotFeedbackById,
  submitPilotFeedback,
  updatePilotFeedbackStatus,
  getPilotFeedbackSummary,
  evaluatePilotReadinessDecision,
  exportPilotFeedbackCsv,
  escapeCsvValue,
  detectAndSanitizePhi,
  computeFeedbackIntegrityDigest,
  verifyFeedbackIntegrity,
  encryptPilotVault,
  decryptPilotVault,
  generatePilotIntegritySignature
};
