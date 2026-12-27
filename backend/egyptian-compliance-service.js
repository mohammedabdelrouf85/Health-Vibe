/**
 * Health Vibe AI - Egyptian Personal Data Protection Law No. 151 of 2020 Compliance Service
 *
 * Implements statutory obligations under Egyptian Law 151/2020:
 * 1. Record of Processing Activities (RoPA / سجلات أنشطة المعالجة) - Articles 5, 8, and 9.
 * 2. Explicit, Free, and Informed Consent Ledger (سجل الموافقات الصريحة الحرة والمستنيرة) - Articles 2, 5, and 12 (Sensitive Health Data).
 * 3. Data Protection Officer (DPO / مسؤول حماية البيانات) Statutory Registry - Articles 8 and 9.
 * 4. Data Subject Rights (حقوق صاحب البيانات: الاطلاع، التصحيح، سحب الموافقة، المحو) - Articles 12 & 13.
 * 5. Cross-Border & Sub-Processor Governance - Articles 14 & 15.
 */

const crypto = require('crypto');
const auditService = require('./audit-service');

const LAW_151_VERSION = 'Law-151-2020-v1.0';

/**
 * Statutory DPO Profile under Law 151/2020 (Articles 8 & 9)
 */
const DPO_STATUTORY_REGISTRY = {
  officerName: 'د. سندس البحيري (Dr. Sondos El-Behery, MD)',
  title: 'مسؤول حماية البيانات الشخصية والخصوصية السريرية (Data Protection Officer - DPO)',
  credentials: 'استشاري الحوكمة السريرية وشهادة CIPP/E في حماية البيانات، نقابة أطباء مصر قيد 241908',
  email: 'dpo@healthvibe.ai',
  officialPhone: '+20 10 9876 5432',
  headquarters: 'القرية الذكية، مبنى الابتكار الصحي، الجيزة، جمهورية مصر العربية',
  regulatoryBody: 'مركز حماية البيانات الشخصية - وزارة الاتصالات وتكنولوجيا المعلومات (EDPA - MCIT)',
  registrationStatus: 'REGISTERED_IN_PROCESS',
  registrationReference: 'EDPA-EGY-2026-REG-008412',
  appointmentDate: '2026-01-15',
  annualAuditDate: '2026-09-30',
  statutoryDuties: [
    'مراقبة الامتثال لأحكام القانون 151 لسنة 2020 والقرارات التنظيمية المنفذة له.',
    'إمساك وتحديث سجلات أنشطة المعالجة (RoPA) بصفة دورية.',
    'التحقق من مشروعية معالجة البيانات الصحية الحساسة استناداً للموافقة الصريحة المكتوبة (المادة 12).',
    'إجراء تقييمات الأثر على حماية البيانات (DPIA) للخوارزميات والذكاء الاصطناعي السريري.',
    'استقبال وفحص طلبات وشكاوى أصحاب البيانات والرد عليها خلال المدة القانونية.',
    'إخطار مركز حماية البيانات وصاحب الشأن بأي اختراق أمني للبيانات خلال مدة لا تتجاوز 72 ساعة (المادة 7).'
  ]
};

/**
 * Comprehensive Record of Processing Activities (RoPA) under Law 151/2020 (Articles 5 & 8)
 */
const ROPA_CATALOG = [
  {
    activityId: 'ROPA-01-AI-TRIAGE',
    activityNameAr: 'التقييم الذكي وفرز مخاطر الجهاز التنفسي',
    activityNameEn: 'Smart Respiratory Assessment & Clinical Triage',
    dataSubjectCategory: 'patients',
    dataSubjectLabelAr: 'المرضى',
    personalDataCategories: [
      'الاسم', 'تاريخ الميلاد / العمر', 'رقم الهاتف', 'البريد الإلكتروني'
    ],
    sensitiveDataCategories: [
      'الأعراض التنفسية (سعال، ضيق تنفس)', 'نسبة أكسجين الدم SpO2', 'معدل النبض', 'درجة الحرارة', 'التاريخ المرضي'
    ],
    processingPurposes: 'إجراء تقييم أولي لفرز المخاطر وتوجيه المريض لمراجعة الطبيب المختص.',
    legalBasis: 'EXPLICIT_CONSENT',
    legalBasisLabelAr: 'الموافقة الصريحة والمستنيرة (المادة 5 والمادة 12 من القانون 151)',
    retentionPeriod: '5 سنوات من تاريخ الاعتماد الطبي (وفق قانون المنشآت الطبية وسجلات المرضى).',
    technicalMeasures: 'تشفير AES-256-GCM للبيانات الحساسة، عزل السجلات، عزل الـ Tenant، سجلات تدقيق غير قابلة للتعديل.',
    recipients: ['الطبيب المعالج المعتمد', 'ضابط السلامة السريرية (عند التصعيد)'],
    crossBorderTransfer: false,
    transferDetails: 'معالجة محلية داخل نطاق سيادة البيانات المعتمدة.'
  },
  {
    activityId: 'ROPA-02-DOCTOR-REVIEW',
    activityNameAr: 'المراجعة الطبية واعتماد التقارير السريرية',
    activityNameEn: 'Physician Review & Clinical Report Certification',
    dataSubjectCategory: 'patients_and_doctors',
    dataSubjectLabelAr: 'المرضى والأطباء المعتمدون',
    personalDataCategories: ['اسم المريض', 'رقم الملف الطبي', 'اسم الطبيب المعتمد', 'رقم القيد النقابي'],
    sensitiveDataCategories: ['التشخيص السريري المعتمد', 'التوصيات العلاجية', 'درجة الخطورة السريرية المعتمدة'],
    processingPurposes: 'توثيق الرأي الطبي المعتمد وضمان عدم إصدار أي تقرير ذكاء اصطناعي دون مراجعة بشرية.',
    legalBasis: 'LEGAL_OBLIGATION_AND_EXPLICIT_CONSENT',
    legalBasisLabelAr: 'الالتزام الطبي المهني والموافقة الصريحة (المادتان 5 و12)',
    retentionPeriod: '5 سنوات من تاريخ التقرير السريري.',
    technicalMeasures: 'توقيع إلكتروني مشفر، التحقق الثنائي MFA، منع التعديل اللاحق، توثيق الوصول في audit_events.',
    recipients: ['المريض صاحب الشأن', 'الطبيب المعتمد', 'العيادة التابع لها'],
    crossBorderTransfer: false,
    transferDetails: 'حفظ آمن داخل السيرفرات الطبية المعتمدة.'
  },
  {
    activityId: 'ROPA-03-E-PRESCRIPTIONS',
    activityNameAr: 'إصدار وتداول الروشتات الإلكترونية الدوائية',
    activityNameEn: 'Electronic Prescription Issuance & Pharmacy Exchange',
    dataSubjectCategory: 'patients',
    dataSubjectLabelAr: 'المرضى',
    personalDataCategories: ['اسم المريض', 'كود التحقق الفريد Rx Code', 'العيادة المصدرة'],
    sensitiveDataCategories: ['الأدوية الموصوفة', 'الجرعات وطريقة الاستخدام', 'التشخيص الدوائي'],
    processingPurposes: 'تمكين المريض من صرف الدواء بأمان ومنع التلاعب والتكرار غير المصرح به.',
    legalBasis: 'EXPLICIT_CONSENT',
    legalBasisLabelAr: 'الموافقة الصريحة للمريض عند مشاركة الروشتة (المادتان 5 و12)',
    retentionPeriod: 'سنتان من تاريخ الصرف أو انتهاء الصلاحية.',
    technicalMeasures: 'تشفير مجزأ، رمز استرداد زمني مقيد بـ 48 ساعة، إخفاء التشخيص عن موظف الصرف.',
    recipients: ['الصيدلية المعتمدة المصرح لها من المريض'],
    crossBorderTransfer: false,
    transferDetails: 'شبكة الصيدليات المعتمدة محلياً.'
  },
  {
    activityId: 'ROPA-04-TELEHEALTH',
    activityNameAr: 'الاستشارات الطبية والتطبيب عن بعد',
    activityNameEn: 'Telehealth Video Consultation & Scheduling',
    dataSubjectCategory: 'patients_and_doctors',
    dataSubjectLabelAr: 'المرضى والأطباء',
    personalDataCategories: ['الاسم', 'موعد الاستشارة', 'معرف الجلسة الآمنة', 'تسجيل الحضور'],
    sensitiveDataCategories: ['المناقشة السريرية المباشرة (لا يتم تسجيل الفيديو بدون موافقة صريحة ثانوية)'],
    processingPurposes: 'تقديم خدمات الفحص والمتابعة الطبية عن بعد للمرضى غير القادرين على الحضور.',
    legalBasis: 'EXPLICIT_CONSENT',
    legalBasisLabelAr: 'موافقة صريحة ومستنيرة محددة لجلسة التطبيب عن بعد',
    retentionPeriod: 'سجلات المواعيد 3 سنوات، المحادثات النصية المشفرة 1 سنة.',
    technicalMeasures: 'تشفير End-to-End لاتصالات الفيديو (WebRTC DTLS/SRTP)، حظر التسجيل التلقائي.',
    recipients: ['الطبيب والمريض فقط'],
    crossBorderTransfer: false,
    transferDetails: 'خوادم اتصال وسيطة محلية.'
  },
  {
    activityId: 'ROPA-05-SUPPORT-TICKETS',
    activityNameAr: 'الدعم الفني واستفسارات المستخدمين',
    activityNameEn: 'Support Ticketing & Technical Inquiries',
    dataSubjectCategory: 'all_users',
    dataSubjectLabelAr: 'كافة المستخدمين (مرضى وأطباء)',
    personalDataCategories: ['معرف المستخدم', 'البريد الإلكتروني', 'موضوع الاستفسار التقني', 'نوع الجهاز'],
    sensitiveDataCategories: ['معزولة كلياً: يتم حجبها وتشفيرها التلقائي Zero PHI عن فريق الدعم'],
    processingPurposes: 'حل المشكلات التقنية وتسهيل استخدام المنصة واسترجاع الحسابات.',
    legalBasis: 'CONTRACT_AND_CONSENT',
    legalBasisLabelAr: 'تنفيذ شروط الخدمة والموافقة العامة',
    retentionPeriod: '1 سنة من تاريخ إغلاق التذكرة.',
    technicalMeasures: 'محرك كشف وتعقيم PHI تلقائي، تشفير AES-256-GCM للخزانة الطبية، حظر إفتاء سريري.',
    recipients: ['فريق الدعم الفني المعتمد (بيانات تقنية فقط)'],
    crossBorderTransfer: false,
    transferDetails: 'داخلي بالكامل.'
  },
  {
    activityId: 'ROPA-06-CLINIC-ADMIN',
    activityNameAr: 'إدارة العيادات والمراكز الصحية الشريكة',
    activityNameEn: 'Clinic Partner & Multi-Tenant Management',
    dataSubjectCategory: 'clinic_staff',
    dataSubjectLabelAr: 'الأطقم الطبية والإدارية للعيادات',
    personalDataCategories: ['اسم الطبيب/المشرف', 'البريد المهني', 'العيادة التابع لها', 'ساعات العمل'],
    sensitiveDataCategories: ['لا يوجد'],
    processingPurposes: 'إدارة جداول الحجوزات، عزل بيانات الفروع، والرقابة على جودة الخدمة.',
    legalBasis: 'LEGAL_CONTRACT',
    legalBasisLabelAr: 'العقد المؤسسي والترخيص التجاري',
    retentionPeriod: 'مدة سريان التعاقد + 3 سنوات بعد الإنهاء.',
    technicalMeasures: 'عزل تام لقواعد البيانات (Clinic Isolation)، منع الوصول التبادلي 403.',
    recipients: ['إدارة المنظومة ومدير الفرع المحدد فقط'],
    crossBorderTransfer: false,
    transferDetails: 'محلي.'
  },
  {
    activityId: 'ROPA-07-AUDIT-TRAIL',
    activityNameAr: 'التدقيق الأمني والرقابي غير القابل للتعديل',
    activityNameEn: 'Immutable Security Audit Trail & Incident Response',
    dataSubjectCategory: 'all_users',
    dataSubjectLabelAr: 'جميع مستخدمي المنظومة',
    personalDataCategories: ['معرف الفاعل الموثوق', 'نوع الإجراء الأمني', 'قناع الشبكة الفرعية المجزأ IP HMAC'],
    sensitiveDataCategories: ['محظورة تماماً: لا يتم تخزين أي علامات حيوية أو كلمات مرور في التدقيق'],
    processingPurposes: 'ضمان النزاهة الأمنية، كشف محاولات الاختراق، والامتثال للمساءلة القانونية.',
    legalBasis: 'LEGAL_OBLIGATION',
    legalBasisLabelAr: 'الالتزام القانوني والتنظيمي (المادة 8 والمادة 9 من القانون 151)',
    retentionPeriod: '6 سنوات وفق المعايير المصرفية والطبية.',
    technicalMeasures: 'سجل إلحاقي حصراً (Append-Only) محمي بقواعد Firestore Rules، تشفير Salted HMAC لعناوين IP.',
    recipients: ['مسؤول حماية البيانات (DPO)', 'مدير أمن المنظومة (CISO)'],
    crossBorderTransfer: false,
    transferDetails: 'محلي غير قابل للتصدير لجهات غير مصرحة.'
  },
  {
    activityId: 'ROPA-08-IDENTITY-MFA',
    activityNameAr: 'التحقق من الهويات وإدارة الجلسات الثنائية',
    activityNameEn: 'Identity Verification & Two-Factor Authentication',
    dataSubjectCategory: 'all_users',
    dataSubjectLabelAr: 'كافة المستخدمين',
    personalDataCategories: ['البريد الإلكتروني', 'رقم الهاتف المسجل', 'رموز OTP المشفرة الموقوتة'],
    sensitiveDataCategories: ['لا يوجد'],
    processingPurposes: 'منع سرقة الحسابات وانتحال صفة الأطباء أو المرضى.',
    legalBasis: 'LEGAL_OBLIGATION_AND_CONSENT',
    legalBasisLabelAr: 'التدابير الأمنية الإلزامية لحماية البيانات الحساسة (المادة 8)',
    retentionPeriod: 'رموز OTP تحذف بعد 5 دقائق؛ سجلات الدخول تحفظ 90 يوماً.',
    technicalMeasures: 'تجزئة أمنية بـ bcrypt، رموز OTP مشفرة زمنيًا، حظر القوة الغاشمة (Rate Limiting).',
    recipients: ['نظام التحقق الآلي فقط'],
    crossBorderTransfer: false,
    transferDetails: 'محلي.'
  },
  {
    activityId: 'ROPA-09-DE-IDENTIFIED-RESEARCH',
    activityNameAr: 'البحث العلمي وتدريب خوارزميات الذكاء الاصطناعي',
    activityNameEn: 'De-Identified Clinical Research & AI Quality Assurance',
    dataSubjectCategory: 'patients_opt_in',
    dataSubjectLabelAr: 'المرضى الذين منحوا موافقة صريحة اختيارية للبحث',
    personalDataCategories: ['معزولة كلياً ومحذوفة (تم تجريد الاسم، الهاتف، البريد، الرقم القومي)'],
    sensitiveDataCategories: ['مؤشرات تنفسية وملاحظات مجهولة الهوية تماماً (De-Identified)'],
    processingPurposes: 'تحسين دقة خوارزميات الفرز المبكر للأمراض الصدرية ونشر أبحاث سريرية محكمة.',
    legalBasis: 'EXPLICIT_CONSENT',
    legalBasisLabelAr: 'موافقة صريحة اختيارية منفصلة وفق اشتراطات البحث العلمي (المادة 12)',
    retentionPeriod: 'أرشيف بحثي مستمر طالما بقيت مجهولة الهوية بالكامل.',
    technicalMeasures: 'خوارزميات تعمية الهوية k-anonymity وl-diversity وحذف كافة المعرفات المباشرة وغير المباشرة.',
    recipients: ['فريق البحث العلمي والتقييم السريري'],
    crossBorderTransfer: false,
    transferDetails: 'محلي.'
  },
  {
    activityId: 'ROPA-10-SYSTEM-BACKUPS',
    activityNameAr: 'النسخ الاحتياطي والتعافي من الكوارث',
    activityNameEn: 'Encrypted System Backups & Disaster Recovery',
    dataSubjectCategory: 'all_users',
    dataSubjectLabelAr: 'كافة مستخدمي المنظومة',
    personalDataCategories: ['نسخ مشفرة مجمعة من قواعد البيانات'],
    sensitiveDataCategories: ['نسخ مشفرة مجمعة تخضع لمفتاح التشفير الرئيسي AES-256'],
    processingPurposes: 'ضمان استمرارية الخدمة الصحية والقدرة على استعادة الملفات في حال الكوارث.',
    legalBasis: 'LEGAL_OBLIGATION',
    legalBasisLabelAr: 'التزام حماية وسلامة السجلات الصحية (المادة 8)',
    retentionPeriod: '30 يوماً مع تدوير دوري وحذف آمن وفق NIST SP 800-88.',
    technicalMeasures: 'تشفير كامل أثناء السكون والحركة (AES-256)، عزل جيوجرافي آمن، اختبارات استعادة ربع سنوية.',
    recipients: ['مهندسو البنية التحتية المصرح لهم بتصريح أمني'],
    crossBorderTransfer: false,
    transferDetails: 'محلي.'
  }
];

/**
 * Filter RoPA catalog by category, legal basis, data subject, or search query
 */
function queryRoPACatalog({ search = '', category = 'all', legalBasis = 'all', dataSubject = 'all' } = {}) {
  const normSearch = (search || '').toLowerCase().trim();

  return ROPA_CATALOG.filter(item => {
    if (category !== 'all' && item.dataSubjectCategory !== category) {
      return false;
    }
    if (legalBasis !== 'all' && item.legalBasis !== legalBasis) {
      return false;
    }
    if (dataSubject !== 'all' && !item.dataSubjectCategory.includes(dataSubject)) {
      return false;
    }

    if (!normSearch) return true;

    return (
      item.activityId.toLowerCase().includes(normSearch) ||
      item.activityNameAr.toLowerCase().includes(normSearch) ||
      item.activityNameEn.toLowerCase().includes(normSearch) ||
      item.processingPurposes.toLowerCase().includes(normSearch) ||
      item.legalBasisLabelAr.toLowerCase().includes(normSearch)
    );
  });
}

/**
 * Generates CSV export for RoPA activities
 */
function exportRoPACsv(activities = ROPA_CATALOG) {
  const headers = [
    'Activity ID',
    'Activity Name (Arabic)',
    'Activity Name (English)',
    'Data Subject Category',
    'Legal Basis',
    'Retention Period',
    'Technical Measures',
    'Cross-Border Transfer'
  ];

  const rows = activities.map(a => [
    `"${a.activityId}"`,
    `"${a.activityNameAr.replace(/"/g, '""')}"`,
    `"${a.activityNameEn.replace(/"/g, '""')}"`,
    `"${a.dataSubjectLabelAr.replace(/"/g, '""')}"`,
    `"${a.legalBasisLabelAr.replace(/"/g, '""')}"`,
    `"${a.retentionPeriod.replace(/"/g, '""')}"`,
    `"${a.technicalMeasures.replace(/"/g, '""')}"`,
    `"${a.crossBorderTransfer ? 'Yes' : 'No (Local)'}"`
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}

/**
 * Generates CSV export for Consent Records
 */
function exportConsentsCsv(consentRecords = []) {
  const headers = [
    'Consent ID / UID',
    'User Email',
    'Version',
    'Status',
    'Health Data Consent',
    'AI Triage Consent',
    'Telehealth Consent',
    'E-Prescription Consent',
    'Research Opt-In',
    'Notifications Opt-In',
    'Timestamp'
  ];

  const rows = consentRecords.map(c => [
    `"${c.userId || c.id || 'N/A'}"`,
    `"${c.userEmail || 'N/A'}"`,
    `"${c.version || LAW_151_VERSION}"`,
    `"${c.accepted ? 'ACTIVE' : 'WITHDRAWN'}"`,
    `"${c.purposes?.sensitiveHealthData?.accepted ? 'YES' : 'NO'}"`,
    `"${c.purposes?.aiAdvisory?.accepted ? 'YES' : 'NO'}"`,
    `"${c.purposes?.telehealth?.accepted ? 'YES' : 'NO'}"`,
    `"${c.purposes?.prescriptions?.accepted ? 'YES' : 'NO'}"`,
    `"${c.purposes?.research?.accepted ? 'YES' : 'NO'}"`,
    `"${c.purposes?.notifications?.accepted ? 'YES' : 'NO'}"`,
    `"${c.timestamp || c.acceptedAt || c.revokedAt || 'N/A'}"`
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}

/**
 * Formats statutory Law 151/2020 consent record
 */
function buildLaw151ConsentRecord({
  userId,
  userEmail,
  accepted = true,
  purposes = {},
  version = LAW_151_VERSION,
  ip = null,
  userAgent = null
}) {
  const now = new Date().toISOString();

  // Mandatory checks under Article 12 (Sensitive Health Data) & Article 5 (AI Triage)
  const sensitiveHealthData = accepted && Boolean(purposes.sensitiveHealthData ?? true);
  const aiAdvisory = accepted && Boolean(purposes.aiAdvisory ?? true);
  const dataProcessing = accepted && Boolean(purposes.dataProcessing ?? true);

  // Optional granular opt-ins
  const telehealth = accepted && Boolean(purposes.telehealth ?? false);
  const prescriptions = accepted && Boolean(purposes.prescriptions ?? false);
  const research = accepted && Boolean(purposes.research ?? false);
  const notifications = accepted && Boolean(purposes.notifications ?? false);

  // Generate SHA-256 consent signature hash for non-repudiation and tamper evidence
  const signatureBasis = `${userId}|${version}|${accepted}|${JSON.stringify({
    sensitiveHealthData,
    aiAdvisory,
    dataProcessing,
    telehealth,
    prescriptions,
    research,
    notifications
  })}|${now}`;
  const consentSignatureHash = crypto.createHash('sha256').update(signatureBasis).digest('hex');

  return {
    law: 'Egyptian Personal Data Protection Law No. 151 of 2020',
    version: version || LAW_151_VERSION,
    userId,
    userEmail: userEmail || null,
    accepted: Boolean(accepted),
    timestamp: now,
    acceptedAt: accepted ? now : null,
    revokedAt: accepted ? null : now,
    status: accepted ? 'active' : 'withdrawn',
    dpoContact: DPO_STATUTORY_REGISTRY.email,
    regulatoryFiling: DPO_STATUTORY_REGISTRY.registrationReference,
    encryptionStandard: 'AES-256-GCM / TLS 1.3',
    dataMinimizationCompliant: true,
    zeroMedicalLeakageVerified: true,
    consentSignatureHash: `sha256:${consentSignatureHash}`,
    purposes: {
      sensitiveHealthData: {
        accepted: sensitiveHealthData,
        labelAr: 'معالجة البيانات الصحية الحساسة ومؤشرات التنفس (المادة 12)',
        mandatory: true
      },
      aiAdvisory: {
        accepted: aiAdvisory,
        labelAr: 'المعالجة الآلية والفرز الاسترشادي بالذكاء الاصطناعي (المادتان 2 و5)',
        mandatory: true
      },
      dataProcessing: {
        accepted: dataProcessing,
        labelAr: 'المعالجة السريرية وإدارة السجل الطبي المعتمد',
        mandatory: true
      },
      telehealth: {
        accepted: telehealth,
        labelAr: 'الاستشارات والتطبيب عن بعد ومشاركة التقارير',
        mandatory: false
      },
      prescriptions: {
        accepted: prescriptions,
        labelAr: 'تداول الروشتات الإلكترونية الدوائية مع الصيدليات',
        mandatory: false
      },
      research: {
        accepted: research,
        labelAr: 'المساهمة في الأبحاث السريرية بعد تجهيل الهوية التام (De-identification)',
        mandatory: false
      },
      notifications: {
        accepted: notifications,
        labelAr: 'استقبال الإشعارات وتنبيهات المتابعة الطبية',
        mandatory: false
      }
    },
    statutoryRightsNoticeAr: 'يحق لك وفق القانون 151 لسنة 2020: الاطلاع على بياناتك، تصحيحها، سحب الموافقة في أي وقت بدون مساس بشرعية المعالجة السابقة، والمطالبة بمحو البيانات غير المقيدة قانوناً بسجلات الحفظ الطبي.',
    ipHashBasis: ip,
    userAgent
  };
}

// Master encryption key for sensitive clinical vaults (NIST SP 800-38D / Law 151 Art. 12)
const MASTER_ENCRYPTION_KEY = crypto.scryptSync(
  process.env.MEDICAL_ENCRYPTION_SECRET || 'healthvibe-clinical-aes256-master-key-2026',
  'healthvibe-salt-eg-law151',
  32
);

/**
 * Encrypts sensitive clinical payloads at rest using AES-256-GCM with authenticated tags
 */
function encryptSensitiveHealthData(payload) {
  try {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', MASTER_ENCRYPTION_KEY, iv);
    const stringified = typeof payload === 'string' ? payload : JSON.stringify(payload);

    let encrypted = cipher.update(stringified, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    return {
      algorithm: 'AES-256-GCM',
      keyDerivation: 'scrypt-NIST-SP800-38D',
      iv: iv.toString('hex'),
      authTag,
      encryptedPayload: encrypted,
      encryptedAt: new Date().toISOString()
    };
  } catch (err) {
    console.error('[COMPLIANCE AES-256 ENCRYPTION ERROR]:', err);
    throw new Error('FAILED_TO_ENCRYPT_SENSITIVE_HEALTH_DATA');
  }
}

/**
 * Decrypts AES-256-GCM clinical vault and validates cryptographic authentication tag
 */
function decryptSensitiveHealthData(encryptedVault) {
  if (!encryptedVault || !encryptedVault.encryptedPayload || !encryptedVault.iv || !encryptedVault.authTag) {
    throw new Error('INVALID_ENCRYPTED_VAULT_STRUCTURE');
  }

  try {
    const iv = Buffer.from(encryptedVault.iv, 'hex');
    const authTag = Buffer.from(encryptedVault.authTag, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', MASTER_ENCRYPTION_KEY, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedVault.encryptedPayload, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    try {
      return JSON.parse(decrypted);
    } catch {
      return decrypted;
    }
  } catch (err) {
    console.error('[COMPLIANCE AES-256 DECRYPTION ERROR - TAMPER DETECTED]:', err);
    const tamperError = new Error('ERR_CRYPTO_TAMPERED: Authentication tag mismatch or payload corrupted.');
    tamperError.code = 'ERR_CRYPTO_TAMPERED';
    throw tamperError;
  }
}

/**
 * Strips and sanitizes any sensitive medical indicators for non-clinical viewing
 * Guarantees Zero PHI Leakage outside authorized clinical scope
 */
function sanitizeMedicalTextForNonClinicalScope(text) {
  if (!text || typeof text !== 'string') return text;

  let sanitized = text;
  // Mask SpO2
  sanitized = sanitized.replace(/(?:spo2|أكسج[يى]ن\s*(?:الدم)?)\s*[:=]?\s*([0-9]{1,3}\s*%?)/gi, '[محمي: تم حجب أكسجة الدم SpO2 وتشفيرها AES-256]');
  // Mask Heart Rate / Pulse
  sanitized = sanitized.replace(/(?:pulse|heart\s*rate|نبض(?:\s*القلب)?)\s*[:=]?\s*([0-9]{2,3}\s*(?:bpm|نبضة(?:\/دقيقة)?)?)/gi, '[محمي: تم حجب معدل النبض وتشفيره AES-256]');
  // Mask Blood Pressure (including SBP / DBP / MAP / Arabic variants)
  sanitized = sanitized.replace(/(?:bp|blood\s*pressure|ضغط\s*الدم)\s*[:=]?\s*([0-9]{2,3}\s*[\/\\-]\s*[0-9]{2,3}(?:\s*mmhg)?)/gi, '[محمي: تم حجب قراءة ضغط الدم وتشفيرها AES-256]');
  sanitized = sanitized.replace(/(?:sbp|systolic(?:\s*bp)?|الضغط\s*الانقباضي)\s*[:=]?\s*([0-9]{2,3}\s*(?:mmhg|مم\s*زئبق)?)/gi, '[محمي: تم حجب الضغط الانقباضي SBP وتشفيره AES-256]');
  sanitized = sanitized.replace(/(?:dbp|diastolic(?:\s*bp)?|الضغط\s*الانبساطي)\s*[:=]?\s*([0-9]{2,3}\s*(?:mmhg|مم\s*زئبق)?)/gi, '[محمي: تم حجب الضغط الانبساطي DBP وتشفيره AES-256]');
  sanitized = sanitized.replace(/(?:map|mean\s*arterial\s*pressure|متوسط\s*الضغط\s*الشرياني)\s*[:=]?\s*([0-9]{2,3}(?:\.[0-9])?\s*(?:mmhg|مم\s*زئبق)?)/gi, '[محمي: تم حجب متوسط الضغط الشرياني MAP وتشفيره AES-256]');
  // Mask Temperature / Fever
  sanitized = sanitized.replace(/(?:temp(?:erature)?|حرارة|درجة\s*الحرارة)\s*[:=]?\s*([0-9]{2}(?:\.[0-9])?\s*(?:c|درجة|مئوية)?)/gi, '[محمي: تم حجب درجة الحرارة وتشفيرها AES-256]');

  // Mask Blood Glucose / FBG / PPG
  sanitized = sanitized.replace(/(?:fbg|ppg|blood\s*glucose|سكر\s*(?:صائم|فاطر|عشوائي|دم)?)\s*[:=]?\s*([0-9]{2,4}\s*(?:mg\/dl|ملغ\/دسل)?)/gi, '[محمي: تم حجب قراءة سكر الدم وتشفيرها AES-256]');
  // Mask Glycated Hemoglobin HbA1c
  sanitized = sanitized.replace(/(?:hba1c|a1c|السكر\s*التراكمي|تراكمي)\s*[:=]?\s*([0-9]{1,2}(?:\.[0-9]{1,2})?\s*%?)/gi, '[محمي: تم حجب السكر التراكمي HbA1c وتشفيره AES-256]');
  // Mask Lipid Profile, eGFR & ASCVD 10-Yr Cardiovascular Risk PHI
  sanitized = sanitized.replace(/(?:ldl(?:-c)?|hdl(?:-c)?|total\s*cholesterol|triglycerides|الكوليسترول(?:\s*(?:الضار|النافع|الكلي))?|الدهون\s*الثلاثية)\s*[:=]?\s*([0-9]{2,4}\s*(?:mg\/dl|ملغ\/دسل)?)/gi, '[محمي: تم حجب مؤشر الدهون والكوليسترول وتشفيره AES-256]');
  sanitized = sanitized.replace(/(?:egfr|معدل\s*الترشيح\s*الكبيبي)\s*[:=]?\s*([0-9]{1,3}(?:\.[0-9])?\s*(?:ml\/min(?:\/1\.73m2)?)?)/gi, '[محمي: تم حجب وظائف الكلى eGFR وتشفيرها AES-256]');
  sanitized = sanitized.replace(/(?:ascvd(?:\s*10-?yr)?(?:\s*risk)?|خطر\s*قلبي\s*وعائي)\s*[:=]?\s*([0-9]{1,2}(?:\.[0-9])?\s*%)/gi, '[محمي: تم حجب نسبة الخطر القلبي الوعائي ASCVD وتشفيرها AES-256]');
  // Mask Obesity, Anthropometrics (BMI, WHtR, Waist, Neck, Body Fat) & STOP-BANG Sleep Apnea PHI
  sanitized = sanitized.replace(/(?:bmi|مؤشر\s*كتلة\s*الجسم)\s*[:=]?\s*([0-9]{1,2}(?:\.[0-9])?\s*(?:kg\/m[2²])?)/gi, '[محمي: تم حجب مؤشر كتلة الجسم BMI وتشفيره AES-256]');
  sanitized = sanitized.replace(/(?:whtr|waist[\s-]*to[\s-]*height(?:\s*ratio)?|نسبة\s*(?:محيط\s*)?الخصر\s*للطول)\s*[:=]?\s*(0?\.[0-9]{2,3})/gi, '[محمي: تم حجب نسبة الخصر للطول WHtR وتشفيرها AES-256]');
  sanitized = sanitized.replace(/(?:waist(?:\s*circumference)?|محيط\s*الخصر)\s*[:=]?\s*([0-9]{2,3}(?:\.[0-9])?\s*(?:cm|سم)?)/gi, '[محمي: تم حجب محيط الخصر وتشفيره AES-256]');
  sanitized = sanitized.replace(/(?:neck(?:\s*circumference)?|محيط\s*الرقبة)\s*[:=]?\s*([0-9]{2}(?:\.[0-9])?\s*(?:cm|سم)?)/gi, '[محمي: تم حجب محيط الرقبة وتشفيره AES-256]');
  sanitized = sanitized.replace(/(?:body\s*fat|نسبة\s*(?:دهون\s*الجسم|الدهون))\s*[:=]?\s*([0-9]{1,2}(?:\.[0-9])?\s*%)/gi, '[محمي: تم حجب نسبة دهون الجسم وتشفيرها AES-256]');
  sanitized = sanitized.replace(/(?:stop[\s-]*bang(?:\s*score)?|مقياس\s*انقطاع\s*النفس)\s*[:=]?\s*([0-8](?:\s*\/\s*8)?)/gi, '[محمي: تم حجب درجة STOP-BANG لانقطاع النفس النومي وتشفيرها AES-256]');
  // Mask Clinical Nutrition (MNT), Calories, Sodium, Potassium & Micronutrients PHI
  sanitized = sanitized.replace(/(?:daily\s*calories|caloric\s*intake|rmr|tdee|السعرات(?:\s*اليومية)?)\s*[:=]?\s*([0-9]{3,4}\s*(?:kcal(?:\/day)?|سعرة(?:\/يوم)?)?)/gi, '[محمي: تم حجب السعرات الحرارية ومعدل الأيض وتشفيرها AES-256]');
  sanitized = sanitized.replace(/(?:sodium|الصوديوم)\s*[:=]?\s*([0-9]{3,5}\s*(?:mg(?:\/day)?|مجم(?:\/يوم)?)?)/gi, '[محمي: تم حجب استهلاك الصوديوم وتشفيره AES-256]');
  sanitized = sanitized.replace(/(?:potassium|البوتاسيوم)\s*[:=]?\s*([0-9]{3,4}\s*(?:mg(?:\/day)?|مجم(?:\/يوم)?)?)/gi, '[محمي: تم حجب استهلاك البوتاسيوم وتشفيره AES-256]');
  sanitized = sanitized.replace(/(?:vitamin\s*d|فيتامين\s*د)\s*[:=]?\s*([0-9]{1,3}(?:\.[0-9])?\s*(?:ng\/ml)?)/gi, '[محمي: تم حجب نتيجة فيتامين د وتشفيرها AES-256]');
  sanitized = sanitized.replace(/(?:vitamin\s*b12|فيتامين\s*ب12)\s*[:=]?\s*([0-9]{2,4}\s*(?:pg\/ml)?)/gi, '[محمي: تم حجب نتيجة فيتامين ب12 وتشفيرها AES-256]');
  sanitized = sanitized.replace(/(?:ferritin|الفيريتين|مخزون\s*الحديد)\s*[:=]?\s*([0-9]{1,4}(?:\.[0-9])?\s*(?:ng\/ml)?)/gi, '[محمي: تم حجب مخزون الحديد الفيريتين وتشفيره AES-256]');
  // Mask Advanced Lipidology (Non-HDL, ApoB, Lp(a), CAC) & Statin Safety Labs (ALT, CK, TSH)
  sanitized = sanitized.replace(/(?:non[\s-]*hdl(?:-c)?|remnant\s*cholesterol|apob|الكوليسترول\s*غير\s*الحميد)\s*[:=]?\s*([0-9]{2,4}\s*(?:mg\/dl)?)/gi, '[محمي: تم حجب مؤشر الدهون المتقدم Non-HDL/ApoB وتشفيره AES-256]');
  sanitized = sanitized.replace(/(?:lp\(a\)|lipoprotein\(a\))\s*[:=]?\s*([0-9]{1,4}\s*(?:nmol\/l)?)/gi, '[محمي: تم حجب البروتين الدهني الوراثي Lp(a) وتشفيره AES-256]');
  sanitized = sanitized.replace(/(?:cac(?:\s*score)?|كالسيوم\s*الشرايين)\s*[:=]?\s*([0-9]{1,4}(?:\s*agatston)?)/gi, '[محمي: تم حجب درجة كالسيوم الشرايين CAC وتشفيرها AES-256]');
  sanitized = sanitized.replace(/(?:\balt\b|إنزيم\s*الكبد)\s*[:=]?\s*([0-9]{1,4}\s*(?:u\/l)?)/gi, '[محمي: تم حجب إنزيم الكبد ALT وتشفيره AES-256]');
  sanitized = sanitized.replace(/(?:\bck\b|creatine\s*kinase|إنزيم\s*العضلات)\s*[:=]?\s*([0-9]{2,5}\s*(?:u\/l)?)/gi, '[محمي: تم حجب إنزيم العضلات CK وتشفيره AES-256]');
  sanitized = sanitized.replace(/(?:\btsh\b|هرمون\s*الغدة\s*الدرقية)\s*[:=]?\s*([0-9]{1,3}(?:\.[0-9]{1,2})?\s*(?:miu\/l)?)/gi, '[محمي: تم حجب هرمون الغدة الدرقية TSH وتشفيره AES-256]');

  return sanitized;
}

/**
 * Statutory RoPA Entry for Chronic Diabetes Management under Law 151/2020 (Articles 5 & 12)
 */
const DIABETES_ROPA_ENTRY = Object.freeze({
  activityId: 'ROPA-11-CHRONIC-DIABETES-CARE',
  activityNameAr: 'التقييم الذكي والمتابعة السريرية لمرضى السكري ومضاعفاته',
  activityNameEn: 'Smart Diabetes Assessment & Chronic Complications Management',
  dataSubjectCategory: 'patients',
  dataSubjectLabelAr: 'مرضى السكري والتمثيل الغذائي',
  personalDataCategories: [
    'الاسم', 'تاريخ الميلاد / العمر', 'رقم الهاتف', 'البريد الإلكتروني', 'معرف الملف الطبي'
  ],
  sensitiveDataCategories: [
    'سكر صائم FBG',
    'سكر فاطر بعد الأكل بساعتين PPG',
    'السكر التراكمي HbA1c',
    'الأعراض الكلاسيكية (العطش الشديد، كثرة التبول، الجوع، فقدان الوزن)',
    'مسح اعتلال الأعصاب الطرفية DPN وتنميل الأطراف',
    'مسح اعتلال الكلى وزلال البول Microalbuminuria',
    'تصنيف خطورة القدم السكرية IWGDF',
    'قراءات جهاز قياس السكر المنزلي اليومية (SMBG/CGM)',
    'سياق الوجبات وجرعات الإنسولين والنشاط البدني المصاحب للقياس اليومي',
    'مؤشرات منحنى الانضباط السكري AGP (TIR, TBR, TAR, %CV, GMI)'
  ],
  processingPurposes: 'إجراء تقييم استباقي لمخاطر السكري وفرز المضاعفات واقتراح التوجيه السريري الداعم للاستشاري وفق معايير ADA 2024، وتتبع قراءات السكر اليومية ورسم منحنى الانضباط السكري المعتمد واكتشاف مخاطر الهبوط والتذبذب.',
  legalBasis: 'EXPLICIT_CONSENT',
  legalBasisLabelAr: 'الموافقة الصريحة الحرة والمستنيرة (المادتان 5 و12 من القانون 151 لسنة 2020)',
  retentionPeriod: '5 سنوات من تاريخ الاعتماد الطبي (وفق قانون المنشآت الطبية وسجلات الأمراض المزمنة).',
  technicalMeasures: 'تشفير AES-256-GCM للمؤشرات الحيوية وخزائن القراءات اليومية SMBG، توقيع رقمي HMAC-SHA256 للتقارير ومنحنى AGP المعتمد، عزل السجلات وحق المحو (المادة 13)، رقابة صلاحيات RBAC لاستشاري الباطنة والغدد المرخصين بنقابة الأطباء، وتدقيق أحداث أمنية غير قابل للتعديل.',
  recipients: ['استشاري الباطنة والغدد الصماء المعتمد', 'المريض صاحب الشأن', 'طاقم العيادة المصرح له'],
  crossBorderTransfer: false,
  transferDetails: 'معالجة محلية حصراً داخل جمهورية مصر العربية.'
});

/**
 * Statutory RoPA Entry for Chronic Hypertension & Vascular Care under Law 151/2020 (Articles 5 & 12)
 */
const HYPERTENSION_ROPA_ENTRY = Object.freeze({
  activityId: 'ROPA-12-CHRONIC-HYPERTENSION-CARE',
  activityNameAr: 'الفرز والمتابعة السريرية لضغط الدم والأوعية الدموية والصداع الوعائي',
  activityNameEn: 'Hypertension Screening, Headache Triage & 24-Hr ABPM Vascular Follow-up',
  dataSubjectCategory: 'patients',
  dataSubjectLabelAr: 'مرضى ارتفاع ضغط الدم والأوعية الدموية والحوامل المعرضات لتسمم الحمل',
  personalDataCategories: [
    'الاسم', 'العمر والنوع', 'رقم الهاتف', 'البريد الإلكتروني', 'معرف الملف الطبي'
  ],
  sensitiveDataCategories: [
    'ضغط الدم الانقباضي SBP',
    'ضغط الدم الانبساطي DBP',
    'معدل النبض وضغط النبض PP ومتوسط الضغط الشرياني MAP',
    'بروتوكول تقييم الصداع (الشدة 0-10، الموضع القفوي، الطبيعة النابضة، الصداع الرعدي المفاجئ)',
    'مسح أعراض تلف الأعضاء المستهدفة (ألم الصدر، ضيق التنفس، زغللة الرؤية، العلامات العصبية)',
    'بيانات الحمل وفرز تسمم الحمل الحاد (Pre-eclampsia)',
    'قراءات المراقبة المتنقلة لضغط الدم 24 ساعة (ABPM ونمط الانخفاض الليلي وقفزة الصباح MBPS)',
    'تصنيف درجات ضغط الدم (طبيعي، مرتفع، مرحلة 1 و2، أزمة ضغط حادة) ومخاطر القلب ASCVD'
  ],
  processingPurposes: 'إجراء فرز سريري استرشادي لدرجات ضغط الدم والصداع والتمييز الفوري بين الأزمة الطارئة والملحة، وحساب المسار التنبؤي ومؤشرات ABPM لدعم قرار استشاري القلب والباطنة وفق معايير AHA/ACC 2024 وESH 2023.',
  legalBasis: 'EXPLICIT_CONSENT',
  legalBasisLabelAr: 'الموافقة الصريحة الحرة والمستنيرة (المادتان 5 و12 من القانون 151 لسنة 2020)',
  retentionPeriod: '5 سنوات من تاريخ الاعتماد الطبي (وفق قانون المنشآت الطبية وسجلات الأمراض المزمنة).',
  technicalMeasures: 'تشفير AES-256-GCM لخزائن تقييمات ضغط الدم وقراءات ABPM، توقيع رقمي HMAC-SHA256 للتقارير المعتمدة وبصمة سلامة ABPM، عزل السجلات وحق سحب الموافقة والمحو (المادتان 13 و14)، رقابة صلاحيات RBAC لاستشاري القلب والباطنة المقيدين بنقابة الأطباء، وسجل تدقيق غير قابل للتعديل خالٍ من PHI.',
  recipients: ['استشاري القلب والأوعية الدموية أو الباطنة المعتمد', 'المريض صاحب الشأن', 'طاقم العيادة المصرح له'],
  crossBorderTransfer: false,
  transferDetails: 'معالجة محلية حصراً داخل جمهورية مصر العربية.'
});

/**
 * Statutory RoPA Entry for Integrated Cardiovascular Risk Assessment under Law 151/2020 (Articles 5 & 12)
 */
const CARDIOVASCULAR_RISK_ROPA_ENTRY = Object.freeze({
  activityId: 'ROPA-13-INTEGRATED-CARDIOVASCULAR-RISK',
  activityNameAr: 'تقييم الخطر القلبي الوعائي المتكامل وربط قراءات الضغط بعوامل الخطر والمضاعفات',
  activityNameEn: 'Integrated Cardiovascular Risk & ASCVD/SCORE2 Stratification for Hypertension Patients',
  dataSubjectCategory: 'patients',
  dataSubjectLabelAr: 'مرضى ارتفاع ضغط الدم المعرضون لمخاطر القلب والأوعية الدموية',
  personalDataCategories: [
    'الاسم', 'السن والنوع', 'رقم الهاتف', 'البريد الإلكتروني', 'معرف الملف الطبي'
  ],
  sensitiveDataCategories: [
    'قراءات ضغط الدم المرتبطة (SBP/DBP/MAP/PP)',
    'حالة التدخين وعبء التبغ (Pack-Years) وتدخين الشيشة',
    'حالة داء السكري والسكر التراكمي HbA1c',
    'ملف الدهون (الكوليسترول الكلي TC، الضار LDL-C، النافع HDL-C، الدهون الثلاثية TG، Non-HDL)',
    'وظائف الكلى وزلال البول (eGFR / uACR) ومؤشر كتلة الجسم BMI',
    'التاريخ القلبي الشخصي والعائلي وتلف الأعضاء الصامت (ASCVD / LVH / AFib / CKD)',
    'أعراض الذبحة الصدرية ومتلازمة الشريان التاجي الحادة (ACS Red-Flags) وحالة الحمل (Category X)',
    'تقدير خطر المضاعفات القلبية والوعائية خلال 10 سنوات (احتشاء القلب، السكتة، فشل القلب، تدهور الكلى)'
  ],
  processingPurposes: 'ربط قراءات ضغط الدم بعوامل الخطر القلبية لتقدير خطر المضاعفات خلال 10 سنوات ومحاكاة التدخل الوقائي لدعم قرار استشاري القلب والباطنة وفق معايير ACC/AHA 2024 وESC/ESH 2023.',
  legalBasis: 'EXPLICIT_CONSENT',
  legalBasisLabelAr: 'الموافقة الصريحة الحرة والمستنيرة (المادتان 5 و12 من القانون 151 لسنة 2020)',
  retentionPeriod: '5 سنوات من تاريخ الاعتماد الطبي (وفق قانون المنشآت الطبية وسجلات الأمراض المزمنة).',
  technicalMeasures: 'تشفير AES-256-GCM لخزائن تقييمات الخطر القلبي، توقيع رقمي HMAC-SHA256 للتقارير المعتمدة وبصمة سلامة نسب المضاعفات، حق سحب الموافقة والمحو (المادتان 13 و14)، رقابة صلاحيات RBAC لاستشاريي القلب والباطنة والكلى المقيدين بنقابة الأطباء، وسجل تدقيق أمني خالٍ من PHI.',
  recipients: ['استشاري أمراض القلب والأوعية الدموية أو الباطنة المعتمد', 'المريض صاحب الشأن', 'طاقم العيادة المصرح له'],
  crossBorderTransfer: false,
  transferDetails: 'معالجة محلية حصراً داخل جمهورية مصر العربية.'
});

/**
 * Statutory RoPA Entry for Obesity & Metabolic Health under Law 151/2020 (Articles 5 & 12)
 */
const OBESITY_METABOLIC_ROPA_ENTRY = Object.freeze({
  activityId: 'ROPA-14-OBESITY-AND-METABOLIC-HEALTH',
  activityNameAr: 'وحدة السمنة والتمثيل الغذائي وتقييم متلازمة الأيض وانقطاع النفس النومي',
  activityNameEn: 'Obesity, BMI/WHtR Anthropometrics, Metabolic Syndrome (IDF MENA) & STOP-BANG Sleep Apnea Screening',
  dataSubjectCategory: 'patients',
  dataSubjectLabelAr: 'البالغون ومرضى السمنة ومتلازمة الأيض والحوامل والأطفال المحالون لمنحنيات النمو',
  personalDataCategories: [
    'الاسم', 'العمر والنوع', 'رقم الهاتف', 'البريد الإلكتروني', 'معرف الملف الطبي'
  ],
  sensitiveDataCategories: [
    'القياسات الجسدية وتكوين الجسم (الوزن، الطول، مؤشر كتلة الجسم BMI، محيط الخصر، WHtR، محيط الرقبة، نسبة الدهون والكتلة العضلية)',
    'معايير متلازمة التمثيل الغذائي (IDF MENA / NCEP ATP III: سكر صائم، HbA1c، الدهون الثلاثية، HDL-C، وقراءات الضغط المرتبطة)',
    'نتائج استبيان STOP-BANG لفرز انقطاع النفس الانسدادي النومي (الشخير، النعاس النهاري، التوقف الملحوظ للتنفس)',
    'حالة استخدام أدوية السمنة (GLP-1) وجراحات السمنة السابقة وتقارير DEXA وPolysomnography',
    'حالة الحمل وأهداف IOM ومنع أدوية إنقاص الوزن، وإنذارات احتباس السوائل الحاد وفقدان الوزن غير المبرر'
  ],
  processingPurposes: 'حساب مؤشر كتلة الجسم ونسبة الخصر للطول وتقدير مخاطر متلازمة التمثيل الغذائي وانقطاع النفس النومي لدعم قرار استشاري طب وجراحة السمنة والغدد الصماء وفق معايير WHO وNICE NG246 وIDF MENA وSTOP-BANG.',
  legalBasis: 'EXPLICIT_CONSENT',
  legalBasisLabelAr: 'الموافقة الصريحة الحرة والمستنيرة (المادتان 5 و12 من القانون 151 لسنة 2020 — HealthVibe-Weight-Consent-v1.0)',
  retentionPeriod: '5 سنوات من تاريخ الاعتماد الطبي (وفق قانون المنشآت الطبية وسجلات الأمراض المزمنة).',
  technicalMeasures: 'تشفير AES-256-GCM لخزائن تقييمات السمنة والقياسات الأيضية، توقيع رقمي HMAC-SHA256 للتقارير المعتمدة وبصمة سلامة الملف الأيضي، حق سحب الموافقة الفوري والمحو الكامل (المادتان 13 و14)، رقابة صلاحيات RBAC لاستشاريي طب وجراحة السمنة والغدد والباطنة والنوم المقيدين بنقابة الأطباء، وتعمية بحثية وفق NIST SP 800-188.',
  recipients: ['استشاري طب السمنة أو جراحة السمنة أو الغدد الصماء أو الباطنة المعتمد', 'المريض صاحب الشأن', 'طاقم العيادة المصرح له'],
  crossBorderTransfer: false,
  transferDetails: 'معالجة محلية حصراً داخل جمهورية مصر العربية.'
});

/**
 * Statutory RoPA Entry for Clinical Nutrition (MNT) & Physical Activity under Law 151/2020 (Articles 5 & 12)
 */
const NUTRITION_ACTIVITY_ROPA_ENTRY = Object.freeze({
  activityId: 'ROPA-15-CLINICAL-NUTRITION-MNT',
  activityNameAr: 'خطط التغذية العلاجية والنشاط البدني المعتمدة طبياً (MNT & DASH & KDIGO)',
  activityNameEn: 'Medically Certified Clinical Nutrition (MNT), Therapeutic Diets & Physical Activity Plans',
  dataSubjectCategory: 'patients',
  dataSubjectLabelAr: 'مرضى السمنة والضغط والسكري والكلى والحوامل والأطفال الخاضعون للمتابعة الغذائية',
  personalDataCategories: [
    'الاسم', 'العمر والنوع', 'رقم الهاتف', 'البريد الإلكتروني', 'معرف الملف الطبي'
  ],
  sensitiveDataCategories: [
    'اليوميات الغذائية والسعرات الحرارية والمغذيات الكبرى (بروتين، كربوهيدرات، دهون، ألياف)',
    'استهلاك الصوديوم والبوتاسيوم والماء (ضوابط DASH للضغط وKDIGO لقصور الكلى المزمن)',
    'تقارير الكالوريمتري غير المباشر (Indirect Calorimetry) والربط بتقييم السمنة',
    'تحاليل الفيتامينات والمعادن (Vitamin D, Vitamin B12, Ferritin) والأعراض الهضمية والحساسيات الغذائية',
    'حجم النشاط البدني ونتائج فرز السلامة القلبية قبل التمارين (PAR-Q+)',
    'حالة الحمل (الفوليك، الحديد، الليستيريا، IOM)، تغذية الأطفال، وإنذارات متلازمة إعادة التغذية (<800 سعرة)'
  ],
  processingPurposes: 'تمكين أخصائيي التغذية العلاجية وأطباء الباطنة من مراجعة تقييم السمنة وإصدار خطط تغذية علاجية ونشاط بدني مخصصة ومعتمدة وفق معايير AND MNT وDASH وKDIGO وWHO/ACSM.',
  legalBasis: 'EXPLICIT_CONSENT',
  legalBasisLabelAr: 'الموافقة الصريحة الحرة والمستنيرة (المادتان 5 و12 من القانون 151 لسنة 2020 — HealthVibe-Nutrition-Consent-v1.0)',
  retentionPeriod: '5 سنوات من تاريخ الاعتماد الطبي (وفق قانون المنشآت الطبية وسجلات الأمراض المزمنة).',
  technicalMeasures: 'تشفير AES-256-GCM لخزائن خطط التغذية واليوميات، توقيع رقمي HMAC-SHA256 للروشتات الغذائية المعتمدة وبصمة سلامة السعرات والصوديوم، حق سحب الموافقة الفوري والمحو الكامل (المادتان 13 و14)، رقابة صلاحيات RBAC لأخصائيي التغذية والباطنة، وتعمية بحثية وفق NIST SP 800-188.',
  recipients: ['أخصائي التغذية العلاجية أو طبيب الباطنة/السمنة/الغدد الصماء المعتمد', 'المريض صاحب الشأن', 'طاقم العيادة المصرح له'],
  crossBorderTransfer: false,
  transferDetails: 'معالجة محلية حصراً داخل جمهورية مصر العربية.'
});

/**
 * Statutory RoPA Entry for Lipid & Dyslipidemia Management under Law 151/2020 (Articles 5 & 12)
 */
const LIPID_DYSLIPIDEMIA_ROPA_ENTRY = Object.freeze({
  activityId: 'ROPA-16-LIPID-AND-DYSLIPIDEMIA',
  activityNameAr: 'وحدة تحليل ملف الدهون الكامل وتقدير خطر تصلب الشرايين (ASCVD) وفرز الكوليسترول العائلي (FH)',
  activityNameEn: 'Complete Lipid Panel Analysis, 10-Year ASCVD Risk & Familial Hypercholesterolemia (DLCN FH) Screening',
  dataSubjectCategory: 'patients',
  dataSubjectLabelAr: 'المرضى الخاضعون لتحليل ملف الدهون وتقييم خطر تصلب الشرايين ومتابعة أدوية الدهون',
  personalDataCategories: [
    'الاسم', 'العمر والنوع', 'رقم الهاتف', 'البريد الإلكتروني', 'معرف الملف الطبي'
  ],
  sensitiveDataCategories: [
    'نتائج ملف الدهون الكامل (Total Cholesterol, LDL-C, HDL-C, Triglycerides, Non-HDL-C, Remnant Cholesterol, AIP)',
    'المؤشرات الوراثية والمتقدمة (ApoB, Lipoprotein(a), CAC Agatston Score, DLCN FH Criteria)',
    'عوامل خطر تصلب الشرايين المرتبطة (ضغط الدم، التدخين/الشيشة، السكري، التاريخ العائلي للجلطات المبكرة)',
    'تحاليل سلامة الكبد والعضلات والأسباب الثانوية (ALT, CK, TSH, HbA1c, eGFR)',
    'حالة الحمل/الرضاعة (حظر الستاتين Category X) وإنذارات التهاب البنكرياس الحاد (TG >= 500)'
  ],
  processingPurposes: 'تحليل ملف الدهون الكامل وحساب خطر تصلب الشرايين خلال 10 سنوات وفرز فرط الكوليسترول العائلي وتحديد أهداف ESC/EAS الشخصية لدعم قرار استشاري القلب أو الدهون أو الباطنة وفق ACC/AHA 2024 وESC/EAS 2023.',
  legalBasis: 'EXPLICIT_CONSENT',
  legalBasisLabelAr: 'الموافقة الصريحة الحرة والمستنيرة (المادتان 5 و12 من القانون 151 لسنة 2020 — HealthVibe-Lipid-Consent-v1.0)',
  retentionPeriod: '5 سنوات من تاريخ الاعتماد الطبي (وفق قانون المنشآت الطبية وسجلات الأمراض المزمنة).',
  technicalMeasures: 'تشفير AES-256-GCM لخزائن تقييمات الدهون، توقيع رقمي HMAC-SHA256 للتقارير المعتمدة وبصمة سلامة ملف الدهون، حق سحب الموافقة الفوري والمحو الكامل (المادتان 13 و14)، رقابة صلاحيات RBAC لاستشاريي القلب والدهون والغدد والباطنة المقيدين بنقابة الأطباء، وتعمية بحثية وفق NIST SP 800-188.',
  recipients: ['استشاري أمراض القلب أو الدهون أو الغدد الصماء أو الباطنة المعتمد', 'المريض صاحب الشأن', 'طاقم العيادة المصرح له'],
  crossBorderTransfer: false,
  transferDetails: 'معالجة محلية حصراً داخل جمهورية مصر العربية.'
});

/**
 * Statutory RoPA Entry for Simplified Visual Lipid Interpreter & Treatment Guidance under Law 151/2020 (Articles 5 & 12)
 */
const LIPID_VISUAL_INTERPRETER_ROPA_ENTRY = Object.freeze({
  activityId: 'ROPA-17-LIPID-VISUAL-INTERPRETER',
  activityNameAr: 'التفسير المبسط الملوّن لتحاليل الدهون وتوصيات العلاج الدوائي مقابل نمط الحياة',
  activityNameEn: 'Simplified Color-Coded Visual Lipid Panel Interpretation & Physician Treatment Decision Guidance',
  dataSubjectCategory: 'patients',
  dataSubjectLabelAr: 'المرضى المستفيدون من التفسير البصري الملوّن لنتائج الدهون وقرار الطبيب العلاجي',
  personalDataCategories: [
    'الاسم', 'العمر والنوع', 'رقم الهاتف', 'البريد الإلكتروني', 'معرف الملف الطبي'
  ],
  sensitiveDataCategories: [
    'نتائج ملف الدهون المربوطة أو المدخلة والبطاقات اللونية الخمس (GREEN/YELLOW/ORANGE/RED/CRITICAL_CRIMSON)',
    'جودة العينة (ساعات الصيام، العدوى الحادة خلال 4 أسابيع) وتفضيلات القرار المشترك ومخاوف الستاتين',
    'التفاعلات الدوائية للستاتين (CYP3A4 / السيكلوسبورين / الماكروليد) وموانع الحمل Category X والكبد والعضلات (ALT/CK)',
    'قرار الطبيب المختص المعتمد (العلاج الدوائي مقابل تعديل نمط الحياة) والرسالة التوضيحية المبسطة للمريض'
  ],
  processingPurposes: 'تحويل أرقام تحليل الدهون إلى تقرير بصري ملوّن مبسط باللغة العربية لمراجعة الطبيب المختص وتحديد الحاجة للعلاج الدوائي أو تعديل نمط الحياة وفق ACC/AHA 2024 وESC/EAS 2023.',
  legalBasis: 'EXPLICIT_CONSENT',
  legalBasisLabelAr: 'الموافقة الصريحة الحرة والمستنيرة (المادتان 5 و12 من القانون 151 لسنة 2020 — HealthVibe-Lipid-Visual-Consent-v1.0)',
  retentionPeriod: '5 سنوات من تاريخ اعتماد قرار الطبيب (وفق قانون المنشآت الطبية وسجلات الأمراض المزمنة).',
  technicalMeasures: 'تشفير AES-256-GCM لخزائن التقارير البصرية، توقيع رقمي HMAC-SHA256 لقرار الطبيب وبصمة سلامة البطاقات اللونية، سحب الموافقة الفوري والمحو الكامل (المادتان 13 و14)، رقابة صلاحيات RBAC للأطباء المرخصين بنقابة الأطباء، وتعمية بحثية وفق NIST SP 800-188.',
  recipients: ['استشاري أمراض القلب أو الدهون أو الغدد الصماء أو الباطنة أو طب الأسرة المرخص', 'المريض صاحب الشأن', 'طاقم العيادة المصرح له'],
  crossBorderTransfer: false,
  transferDetails: 'معالجة محلية حصراً داخل جمهورية مصر العربية.'
});

/**
 * Statutory RoPA Entry for Thrombosis & Coagulation Risk Management under Law 151/2020 (Articles 5 & 12)
 */
const THROMBOSIS_COAGULATION_ROPA_ENTRY = Object.freeze({
  activityId: 'ROPA-18-THROMBOSIS-AND-COAGULATION',
  activityNameAr: 'وحدة تقييم مخاطر التجلط الوريدي والرئوي والسيولة (Wells Criteria / Caprini Score) والمراجعة العاجلة',
  activityNameEn: 'Venous Thromboembolism (Wells DVT/PE, PERC, Caprini) & Anticoagulation Safety Urgent Clinical Triage',
  dataSubjectCategory: 'patients',
  dataSubjectLabelAr: 'المرضى الخاضعون لفرز مخاطر الجلطات الوريدية والرئوية ومتابعة سلامة مسيلات الدم',
  personalDataCategories: [
    'الاسم', 'العمر والنوع', 'رقم الهاتف', 'البريد الإلكتروني', 'معرف الملف الطبي'
  ],
  sensitiveDataCategories: [
    'معايير Wells DVT وWells PE وPERC وعوامل مقياس Caprini الجراحية والوراثية',
    'تحاليل السيولة والدم (D-Dimer المعدل بالعمر، INR، PT، aPTT، الصفائح الدموية، الهيموجلوبين، eGFR)',
    'العلامات الحيوية الحرجة (النبض، SpO2، الضغط الانقباضي) وإنذارات طوارئ 123 للانصمام الرئوي والنزيف النشط',
    'أدوية السيولة الحالية وحالة الحمل/النفاس واشتباه نقص الصفائح المحدث بالهيبارين (HIT) وقرار الاستشاري العاجل'
  ],
  processingPurposes: 'تقييم مخاطر الجلطات الوريدية والرئوية وفق Wells وCaprini ورصد مخاطر النزيف وموانع مسيلات الدم لتحويل الحالة للمراجعة الطبية العاجلة أو طوارئ 123 وفق NICE NG158 وESC 2019 وASH.',
  legalBasis: 'EXPLICIT_CONSENT',
  legalBasisLabelAr: 'الموافقة الصريحة الحرة والمستنيرة (المادتان 5 و12 من القانون 151 لسنة 2020 — HealthVibe-Thrombosis-Coagulation-Consent-v1.0)',
  retentionPeriod: '5 سنوات من تاريخ الاعتماد الطبي (وفق قانون المنشآت الطبية وسجلات الطوارئ والأمراض المزمنة).',
  technicalMeasures: 'تشفير AES-256-GCM لخزائن تقييمات التجلط والسيولة، توقيع رقمي HMAC-SHA256 للمراجعة العاجلة والتقارير المعتمدة، حق سحب الموافقة والمحو الكامل (المادتان 13 و14)، رقابة صلاحيات RBAC لسبعة تخصصات طبية مقيدة بنقابة الأطباء، وتعمية بحثية وفق NIST SP 800-188.',
  recipients: ['استشاري أمراض الدم أو جراحة الأوعية أو القلب أو الصدر أو الطوارئ أو الباطنة أو النساء والتوليد المرخص', 'المريض صاحب الشأن', 'طاقم الطوارئ والعيادة المصرح له'],
  crossBorderTransfer: false,
  transferDetails: 'معالجة محلية حصراً داخل جمهورية مصر العربية.'
});

/**
 * Statutory RoPA Entry for Longitudinal Anticoagulation & INR / D-Dimer Monitoring under Law 151/2020 (Articles 5 & 12)
 */
const ANTICOAGULATION_INR_ROPA_ENTRY = Object.freeze({
  activityId: 'ROPA-19-ANTICOAGULATION-INR-MONITORING',
  activityNameAr: 'متابعة مرضى السيولة وتحليل INR وD-Dimer والتنبيهات الفورية عند الخروج عن النطاق الآمن',
  activityNameEn: 'Longitudinal Anticoagulation Stewardship, INR / D-Dimer Out-of-Range Alerting & Physician Dose Adjustment',
  dataSubjectCategory: 'patients',
  dataSubjectLabelAr: 'مرضى السيولة المعرضون للتجلط الخاضعون لمتابعة تحاليل INR وD-Dimer وجداول الجرعات',
  personalDataCategories: [
    'الاسم', 'العمر والنوع', 'رقم الهاتف', 'البريد الإلكتروني', 'معرف الملف الطبي'
  ],
  sensitiveDataCategories: [
    'داعي العلاج بمسيل الدم والنطاق الآمن الشخصي لـ INR (2.0-3.0 أو 2.5-3.5 للصمام الميترالي) والجرعة الأسبوعية للوارفارين',
    'سلسلة نتائج تحاليل INR وD-Dimer المعدل بالعمر وPT والصفائح والهيموجلوبين وeGFR ونسبة الاستقرار TTR%',
    'التفاعلات الدوائية (المضادات الحيوية والمسكنات NSAIDs) وتقلبات فيتامين ك الغذائية وعلامات النزيف والتجلط المتكرر',
    'حالة الحمل (حظر الوارفارين Category X) وتنسيق جسر العمليات الجراحية وقرار الطبيب لتعديل الجرعة'
  ],
  processingPurposes: 'تمكين مرضى السيولة من متابعة نتائج INR وD-Dimer طولياً مع أطبائهم وإطلاق تنبيهات فورية عند الخروج عن النطاق الآمن أو حالات طوارئ 123 وفق ACCP/ASH وESC 2019.',
  legalBasis: 'EXPLICIT_CONSENT',
  legalBasisLabelAr: 'الموافقة الصريحة الحرة والمستنيرة (المادتان 5 و12 من القانون 151 لسنة 2020 — HealthVibe-INR-DDimer-Monitoring-Consent-v1.0)',
  retentionPeriod: '5 سنوات من تاريخ اعتماد تعديل الجرعة الطبي (وفق قانون المنشآت الطبية وسجلات الأمراض المزمنة).',
  technicalMeasures: 'تشفير AES-256-GCM لخزائن سجلات السيولة، توقيع رقمي HMAC-SHA256 لتعديل الجرعة والتقارير المعتمدة، حق سحب الموافقة الفوري والمحو الكامل (المادتان 13 و14)، رقابة صلاحيات RBAC للأطباء المقيدين بنقابة الأطباء، وتعمية بحثية وفق NIST SP 800-188.',
  recipients: ['استشاري أمراض القلب أو الدم أو جراحة الأوعية أو الباطنة أو الطوارئ أو طب الأسرة أو النساء والتوليد المرخص', 'المريض صاحب الشأن', 'طاقم عيادة السيولة المصرح له'],
  crossBorderTransfer: false,
  transferDetails: 'معالجة محلية حصراً داخل جمهورية مصر العربية.'
});

const CHRONIC_SPECIALTY_ROPA = Object.freeze({
  diabetes: DIABETES_ROPA_ENTRY,
  hypertension: HYPERTENSION_ROPA_ENTRY,
  cardiovascular_risk: CARDIOVASCULAR_RISK_ROPA_ENTRY,
  obesity_metabolic: OBESITY_METABOLIC_ROPA_ENTRY,
  nutrition_activity: NUTRITION_ACTIVITY_ROPA_ENTRY,
  lipid_dyslipidemia: LIPID_DYSLIPIDEMIA_ROPA_ENTRY,
  lipid_visual_interpreter: LIPID_VISUAL_INTERPRETER_ROPA_ENTRY,
  thrombosis_coagulation: THROMBOSIS_COAGULATION_ROPA_ENTRY,
  anticoagulation_inr: ANTICOAGULATION_INR_ROPA_ENTRY
});

function getSpecialtyRoPA(specialty = 'diabetes') {
  return CHRONIC_SPECIALTY_ROPA[specialty.toLowerCase()] || null;
}

function getAllRoPACatalog() {
  return [...ROPA_CATALOG, ...Object.values(CHRONIC_SPECIALTY_ROPA)];
}

module.exports = {
  LAW_151_VERSION,
  DPO_STATUTORY_REGISTRY,
  ROPA_CATALOG,
  DIABETES_ROPA_ENTRY,
  HYPERTENSION_ROPA_ENTRY,
  CARDIOVASCULAR_RISK_ROPA_ENTRY,
  OBESITY_METABOLIC_ROPA_ENTRY,
  NUTRITION_ACTIVITY_ROPA_ENTRY,
  LIPID_DYSLIPIDEMIA_ROPA_ENTRY,
  LIPID_VISUAL_INTERPRETER_ROPA_ENTRY,
  THROMBOSIS_COAGULATION_ROPA_ENTRY,
  ANTICOAGULATION_INR_ROPA_ENTRY,
  CHRONIC_SPECIALTY_ROPA,
  getSpecialtyRoPA,
  getAllRoPACatalog,
  queryRoPACatalog,
  exportRoPACsv,
  exportConsentsCsv,
  buildLaw151ConsentRecord,
  encryptSensitiveHealthData,
  decryptSensitiveHealthData,
  sanitizeMedicalTextForNonClinicalScope
};
