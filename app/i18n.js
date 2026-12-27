/**
 * Health Vibe AI - Structured Internationalization (i18n) Engine
 * 
 * Features:
 * - Declarative DOM translation via data-i18n attributes
 * - 100% Arabic and English catalog parity across 17 clinical & administrative namespaces
 * - Simple Arabic for patient interactions, and formal Arabic for certified medical reports
 * - Fallbacks with graceful degradation (no raw 'undefined' or missing strings)
 * - Dynamic parameter interpolation ({name}, {count}, {date}, etc.)
 * - Locale-aware Date, Time, Number, and Percentage formatters (ar-EG & en-US)
 * - Dynamic language switching without signing out or clearing form inputs
 * - RTL and LTR direction synchronization
 */

(function (global) {
  "use strict";

  const DEFAULT_LANGUAGE = "en";
  const SUPPORTED_LANGUAGES = ["ar", "en"];
  const STORAGE_KEY = "hv_lang";

  const translations = {
    ar: {
      common: {
        appName: "Health Vibe AI",
        tagline: "رعاية صحية مدعومة بالذكاء الاصطناعي وتحت مراجعة الطبيب",
        save: "حفظ",
        saved: "تم الحفظ",
        close: "إغلاق",
        cancel: "إلغاء",
        confirm: "تأكيد",
        delete: "حذف",
        edit: "تعديل",
        loading: "جارٍ التحميل...",
        retry: "إعادة المحاولة",
        understood: "حسناً، فهمت",
        systemSecurity: "أمان النظام",
        viewHistory: "عرض السجل",
        complete: "مكتمل",
        incomplete: "غير مكتمل",
        pending: "قيد الانتظار",
        approved: "معتمد",
        verified: "موثق",
        lightMode: "الوضع الفاتح",
        darkMode: "الوضع الداكن",
        menu: "القائمة",
        more: "المزيد",
        success: "تم بنجاح",
        error: "حدث خطأ",
        signOut: "تسجيل الخروج",
        search: "بحث...",
        back: "رجوع",
        next: "التالي",
        submit: "إرسال",
        status: "الحالة",
        date: "التاريخ",
        time: "الوقت",
        action: "الإجراء",
        details: "التفاصيل",
        download: "تنزيل",
        print: "طباعة",
        copy: "نسخ",
        copied: "تم النسخ",
        yes: "نعم",
        no: "لا",
        pts: "نقطة",
        yrs: "سنة",
        celsius: "°م",
        breathsPerMin: "نفس/دقيقة",
        percent: "%",
        selected: "تم الاختيار",
        notAvailable: "غير متوفر"
      },
      nav: {
        home: "الرئيسية",
        patient: "الرئيسية",
        consent: "الموافقة والخصوصية",
        profile: "الملف الطبي",
        assessment: "تقييم التنفس",
        pending: "حالة المراجعة",
        result: "النتيجة",
        history: "السجل الطبي",
        appointments: "المواعيد",
        feedback: "التقييم والآراء",
      faq: "الأسئلة الشائعة",
        assistant: "المساعد الطبي",
        verification: "توثيق الطبيب",
        doctor: "لوحة الطبيب",
        report: "التقرير",
        admin: "لوحة الإدارة",
        audit: "سجل التدقيق",
        compliance: "الامتثال وقانون 151",
        telehealthGov: "المسؤولية الطبية والتطبيب عن بُعد",
        backupDR: "النسخ الاحتياطي والتعافي (DR Plan)",
        cloudCost: "مراقبة التكلفة والـ APIs (5,000 EGP)",
        dynamicCatalogs: "المحافظات والتخصصات الطبية",
        translationQuality: "فحص جودة الترجمات والنصوص الطبية",
        pilotFeedback: "متابعة شهر التجربة والجاهزية",
        kpi: "لوحة المؤشرات",
        clinicsSales: "حلول العيادات (Sales)",
        publicLanding: "الموقع التعريفي الرئيسي",
        signOut: "تسجيل الخروج",
        switchAccount: "تبديل الحساب",
        deleteAccount: "حذف الحساب",
        menu: "المزيد"
      },
      roles: {
        patient: "حساب مريض",
        doctor: "حساب طبيب موثق",
        doctor_pending: "طبيب بانتظار الاعتماد",
        clinic_admin: "مدير عيادة",
        support: "دعم فني",
        super_admin: "Owner"
      },
      auth: {
        signIn: "تسجيل الدخول",
        createAccount: "إنشاء حساب",
        fullName: "الاسم بالكامل",
        fullNamePlaceholder: "أدخل اسمك بالكامل",
        email: "البريد الإلكتروني",
        emailPlaceholder: "name@example.com",
        password: "كلمة المرور",
        passwordPlaceholder: "أدخل كلمة المرور",
        rememberMe: "تذكرني",
        rememberMeTip: "تنبيه أمني: ألغِ التحديد إذا كنت تستخدم حاسوباً مشتركاً في العيادة أو المستشفى.",
        sessionLockedTitle: "الجلسة مؤمنة تلقائياً",
        sessionLockedDesc: "تم تأمين الشاشة لحماية خصوصية بيانات المرضى وسجلاتهم الطبية وفقاً لمعايير الأمان السريري.",
        resumeSession: "استئناف الجلسة",
        lockedUserLabel: "الحساب المفتوح",
        lockScreenHipaaBadge: "أمان سريري • HIPAA",
        workstationPersonal: "حاسوب موثوق (دائم)",
        workstationShared: "محطة مشتركة (مؤقت)",
        forgotPassword: "نسيت كلمة المرور؟",
        continueWithGoogle: "المتابعة بحساب جوجل",
        accountRole: "دور الحساب",
        emailVerificationNeeded: "تأكيد البريد الإلكتروني مطلوب",
        emailVerificationDesc: "يرجى تأكيد بريدك الإلكتروني لحماية حسابك والوصول إلى كافة الميزات السريرية.",
        resendVerification: "إعادة إرسال الرابط",
        checkStatus: "تحقق الآن",
        whatsappVerify: "تفعيل عبر بوت الواتساب",
        resetPassword: "استعادة كلمة المرور",
        sendResetLink: "إرسال رابط الاستعادة",
        backToSignIn: "العودة لتسجيل الدخول",
        authRequired: "يجب تسجيل الدخول أولاً.",
        welcomeUser: "مرحباً، {name}!",
        signOutConfirm: "هل أنت متأكد من تسجيل الخروج؟",
        deleteAccountTitle: "حذف الحساب والبيانات السريرية",
        deleteAccountPermanent: "تنبيه هام: هذا الإجراء نهائي ولا يمكن التراجع عنه!",
        switchAccount: "تبديل الحساب",
        switchAccountDesc: "يرجى تسجيل الدخول بالحساب الآخر",
        exportData: "تصدير بياناتي (Data Portability)",
        exportDataDesc: "تنزيل نسخة إلكترونية آمنة من كافة سجلاتك وبياناتك الطبية بصيغة JSON قابلة للنقل.",
        accessRequest: "طلب تقرير وصول للبيانات (GDPR Art. 15)",
        accessRequestDesc: "عرض تفصيلي لجميع البيانات الشخصية والسريرية المحفوظة وأغراض معالجتها وفترات الاحتفاظ بها.",
        recentAuthRequired: "فحص أمني: يتطلب هذا الإجراء الحساس إعادة التحقق الحديث من هويتك.",
        partialFailureRetry: "حدث فشل جزئي في بعض الخطوات، يمكنك إعادة المحاولة بأمان لاستكمال الحذف.",
        dataRetentionPolicy: "سياسة الاحتفاظ بالبيانات والنسخ الاحتياطية"
      },
      patient: {
        welcome: "أهلاً بك",
        heroTitle: "تابع تنفسك مع طبيبك في مسار سريري واضح وآمن",
        heroSubtitle: "أدخل الأعراض والقياسات، وسيتلقى طبيبك تقديراً أولياً لقواعد الخطورة قبل اعتماد التقرير الطبي النهائي.",
        startBreathingAssessment: "بدء تقييم التنفس",
        viewHistory: "عرض السجل",
        latestStatus: "آخر حالة",
        noRecentAssessment: "لا يوجد فحص حديث",
        oxygenLevel: "نسبة الأكسجين",
        ruleScore: "تقدير مبدئي (قبل مراجعة الطبيب)",
        doctor: "الطبيب",
        nextAppointment: "الموعد القادم",
        followUpConsultation: "استشارة متابعة",
        latestReport: "آخر تقرير",
        resultStatus: "حالة النتيجة",
        waitingForDoctor: "بانتظار الطبيب",
        medicalProfile: "الملف الطبي",
        welcomePersonalized: "أهلاً بك يا {name}، صحتك وسلامتك أولويتنا",
        safeNotice: "لا تقلق، طبيبك المعتمد سيراجع فحصك السريري ويصدر التقرير المناسب لحالتك.",
        recentAlerts: "تنبيهات المتابعة الطبية"
      },
      consent: {
        title: "الموافقة الطبية وسياسة الخصوصية",
        badgeRequired: "مطلوبة قبل الفحص",
        badgeAccepted: "تمت الموافقة بنجاح",
        desc: "Health Vibe يجمع بياناتك الصحية لتقييم خطورة إرشادي ثم يرسلها لطبيب معتمد قبل ظهور أي نتيجة نهائية. لحماية بياناتك والامتثال للمعايير الطبية، نرجو مراجعة وتأكيد بنود الموافقة أدناه:",
        dataProcessing: "معالجة البيانات السريرية (إلزامي): أوافق على استخدام بيانات الأعراض والقياسات الحيوية داخل مسار التقييم ومشاركتها مع الطبيب المعالج المعتمد.",
        aiAdvisory: "الطبيعة الإرشادية للذكاء الاصطناعي (إلزامي): أفهم أن مؤشر الذكاء الاصطناعي أداة فرز إرشادية غير مدققة سريرياً ولا تُعد تشخيصاً طبياً مستقلاً ولا تغني عن فحص الطبيب.",
        telemedicine: "التطبيب عن بعد والاستشارات السريرية: أوافق على تلقي التوجيهات الطبية والاستشارات الرقمية من الأطباء المرخصين عبر المنصة.",
        gdprRights: "حقوق الخصوصية وحذف البيانات: أعلم أن بإمكاني تصدير بياناتي أو سحب الموافقة أو طلب حذف الحساب نهائياً في أي وقت.",
        emergencyDisclaimer: "إقرار الطوارئ: أقر بأنه في حال الطوارئ الحادة أو ضيق التنفس الشديد يجب الاتصال بالإسعاف (123) فوراً دون انتظار التطبيق.",
        confirmBtn: "تأكيد الموافقة ومتابعة الفحص",
        withdrawBtn: "سحب الموافقة الطبية",
        notifications: "تنبيهات المتابعة والتقارير (اختياري): أوافق على استقبال إشعارات تحديث الحالة وتقارير الفحص الصادرة من الطبيب.",
        privacyNote: "🔒 خصوصيتك أولويتنا: يتم تشفير البيانات ولا يتم مشاركتها مع أي طرف ثالث لأغراض إعلانية. يمكنك مراجعة أو سحب الموافقة في أي وقت.",
        agreeBtn: "✓ أوافق والمتابعة لبدء فحص التنفس",
        profileBtn: "الملف الطبي",
        accessScope: "نطاق الوصول",
        rolePermissions: "صلاحيات الأدوار",
        patientAccess: "المريض: يرى بياناته ونتائجه المعتمدة فقط.",
        doctorAccess: "الطبيب: يرى الحالات المرتبطة به فقط مع سجل المراجعة.",
        adminAccess: "الإدارة: صلاحيات تشغيلية مقيدة حسب الدور مع سجل تدقيق.",
        legalStandards: "المعايير والوثائق القانونية والطبية:",
        legalDesc: "يمكنك قراءة الوثائق المعتمدة كاملة في أي وقت:",
        privacyPolicyBtn: "🔒 سياسة الخصوصية",
        termsBtn: "📜 شروط الاستخدام",
        disclaimerBtn: "🚨 إخلاء المسؤولية"
      },
      profile: {
        title: "الملف الطبي والتاريخ الصحي",
        subtitle: "السجل الطبي المعتمد مع حساب العمر وتوثيق المنشأ والتصحيحات المعتمدة",
        provenanceVersionDefault: "الإصدار v1",
        completionBadgeDefault: "--",
        personalInfo: "البيانات الشخصية وتاريخ الميلاد",
        fullName: "الاسم بالكامل",
        fullNamePlaceholder: "اسم المريض بالكامل",
        dob: "تاريخ الميلاد",
        calculatedAgeDefault: "العمر: --",
        phone: "رقم الهاتف للتواصل",
        phonePlaceholder: "01XXXXXXXXX",
        age: "العمر",
        gender: "النوع",
        male: "ذكر",
        female: "أنثى",
        emergencyContact: "بيانات الاتصال في حالات الطوارئ",
        emergencyName: "اسم جهة الطوارئ",
        emergencyNamePlaceholder: "الاسم ثلاثي",
        emergencyRelation: "صلة القرابة",
        emergencyRelationPlaceholder: "أب / أم / زوج / أخ...",
        emergencyPhone: "هاتف الطوارئ",
        emergencyPhonePlaceholder: "رقم هاتف الطوارئ",
        biometrics: "القياسات الحيوية والبدنية",
        bmiDefault: "مؤشر الكتلة (BMI): --",
        bloodType: "فصيلة الدم",
        bloodUnknown: "غير محدد",
        height: "الطول (سم)",
        weight: "الوزن (كجم)",
        clinicalSexTitle: "البيانات السريرية للجنس والوظائف الحيوية",
        clinicalSexNote: "تُجمع هذه البيانات حصرياً لأغراض الفرز السريري، ومعادلات وظائف الرئة المرجعية (FEV1/FVC)، وحسابات الجرعات الدوائية.",
        biologicalSex: "الجنس البيولوجي السريري",
        sexNotSpecified: "غير محدد",
        sexMale: "ذكر",
        sexFemale: "أنثى",
        pregnancyTitle: "🤰 حالة الحمل والولادة (مطلوبة سريرياً لفئة المريضة)",
        pregnancyBadge: "سريرياً ملائم",
        pregnancyStatus: "حالة الحمل الحالية",
        notPregnant: "غير حامل",
        pregnant: "حامل حالياً",
        postpartum: "فترة النفاس",
        pregnancyUnknown: "غير متأكدة",
        pregnancyTrimester: "الثلث الحالي للحمل",
        trimesterNA: "لا ينطبق",
        trimester1: "الثلث الأول (الأشهر 1 - 3)",
        trimester2: "الثلث الثاني (الأشهر 4 - 6)",
        trimester3: "الثلث الثالث (الأشهر 7 - 9)",
        pregnancyDueDate: "تاريخ الولادة المتوقع (EDD)",
        medicalHistoryTitle: "التاريخ الطبي المنظم والأدوية والحساسية",
        allergies: "الحساسية (أدوية، أطعمة، عوامل بيئية)",
        allergiesPlaceholder: "مثال: بنسلين، حساسية حبوب اللقاح...",
        chronic: "الأمراض المزمنة",
        chronicConditions: "التشخيصات والأمراض المزمنة",
        chronicPlaceholder: "مثال: ربو شعبي، ضغط الدم، سكري...",
        medications: "الأدوية المستخدمة حالياً والجرعات",
        currentMedications: "الأدوية والعلاجات الحالية",
        medicationsPlaceholder: "مثال: بخاخ فنتولين، دواء ضغط...",
        surgeries: "العمليات الجراحية السابقة وسنواتها",
        surgeriesPlaceholder: "مثال: استئصال الزائدة الدودية 2021...",
        familyHistory: "التاريخ العائلي للأمراض",
        familyHistoryPlaceholder: "مثال: أمراض صدرية وراثية، ربو عائلي...",
        hospitalAdmissions: "حالات التنويم ودخول المستشفى السابقة",
        hospitalAdmissionsPlaceholder: "سبب التنويم، التاريخ، المدة...",
        smokingStatus: "حالة التدخين",
        smokingNever: "غير مدخن تماماً",
        smokingFormer: "مدخن سابق وأقلع",
        smokingCurrent: "مدخن حالي",
        smokingPassive: "تدخين سلبي / مخالط",
        smokingDetails: "تفاصيل التدخين (النوع، المدة، عدد السجائر)",
        smokingDetailsPlaceholder: "مثال: علبة يومياً لمدة 5 سنوات، شيشة إلكترونية...",
        insuranceTitle: "التأمين الصحي",
        insuranceOptional: "اختياري تماماً",
        insuranceNote: "لا يشترط وجود تأمين صحي للاستفادة من تقييم الحالة أو المراجعة الطبية.",
        insuranceProvider: "شركة التأمين",
        insuranceProviderPlaceholder: "مثال: بوبا، التعاونية، ميدغلف...",
        insurancePolicy: "رقم البوليصة / العضوية",
        insurancePolicyPlaceholder: "رقم العضوية أو البوليصة",
        insuranceGroup: "رقم المجموعة",
        insuranceGroupPlaceholder: "رقم المجموعة (إن وجد)",
        insuranceExpiry: "تاريخ انتهاء الوثيقة",
        trustedLinkageTitle: "الربط المعتمد بالعيادة والطبيب المعالج",
        trustedLinkageNote: "يتم ربط الحالة بالعيادة والطبيب من خلال معرفات موثوقة ومثبتة خادمياً لمنع انتحال الهويات.",
        clinicLabel: "العيادة المعتمدة",
        clinicNone: "لا توجد عيادة محددة (مستقل)",
        clinicCentral: "مركز الحياة الطبي العام (معتمد)",
        clinicPulmo: "مركز رعاية الجهاز التنفسي التخصصي (معتمد)",
        clinicWellness: "عيادات ويلنس الصحية الشاملة (معتمد)",
        doctorLabel: "الطبيب المعتمد",
        doctorPlaceholder: "اسم أو معرّف الطبيب المعتمد",
        provenanceTitle: "توثيق المنشأ والتصحيح السريري المعتمد",
        provenanceDetailDefault: "آخر تحديث: الآن | المصدر: بوابة المريض",
        provenanceNote: "لتعديل بيانات طبية حرجة سابقة (مثل فصيلة الدم أو الحساسية أو تاريخ الميلاد)، أدخل سبب التصحيح السريري لحفظه في سجل التدقيق الموثق.",
        correctionReasonLabel: "سبب التصحيح الطبي (مطلوب عند طلب إجراء تصحيح رسمي)",
        correctionReasonPlaceholder: "مثال: تصحيح قياس الطول بعد الفحص السريري، أو تحديث قائمة الحساسية بعد مراجعة الاستشاري...",
        correctionReasonError: "يرجى كتابة سبب التصحيح السريري بالتفصيل (5 أحرف على الأقل).",
        saveAndStartBtn: "💾 حفظ وتحديث الملف الطبي وبدء التقييم",
        correctBtn: "✍️ حفظ كإجراء تصحيحي موثق",
        filesTitle: "ملفات طبية",
        filesOptional: "اختياري",
        bucketDiag: "🔬 صور التحاليل والأشعة (50MB)",
        bucketReports: "📄 تقارير وملخصات طبية PDF (15MB)",
        uploadTitle: "رفع تحليل أو أشعة أو صورة دواء",
        uploadDesc: "يتم رفع الملفات بأمان وربطها بالحالة، وتبقى في الحجر حتى اكتمال الفحص الأمني.",
        doctorApplyTitle: "هل أنت ممارس صحي أو طبيب مرخص؟",
        doctorApplyDesc: "يمكن للأطباء المرخصين تقديم طلب رسمي لتوثيق الحساب ومراجعة حالات المرضى بعد اعتماد الإدارة.",
        doctorApplyBtn: "تقديم طلب توثيق طبيب 📄",
        privacyRightsTitle: "إدارة وتصدير البيانات وحذف الحساب",
        privacyRightsDesc: "بموجب معايير حماية الخصوصية وميثاق الحق في محو البيانات، يمكنك تنزيل نسخة من سجلاتك أو حذف حسابك نهائياً.",
        exportDataBtn: "📥 تصدير بياناتي (JSON)",
        accessReportBtn: "📋 تقرير الوصول (Art. 15)",
        deleteAccountBtn: "⚠️ حذف الحساب والبيانات",
        completeProfileBanner: "استكمال الملف الطبي",
        nationalId: "الرقم القومي (14 رقماً)",
        nationalIdPlaceholder: "أدخل الرقم القومي المكون من 14 رقماً",
        saveProfileBtn: "حفظ وتحديث الملف الطبي",
        saveSuccess: "تم تحديث الملف الطبي بنجاح",
        correctionSuccess: "تم تسجيل وتوثيق التصحيح الطبي السريري بنجاح!",
        correctionFailed: "تعذر تسجيل التصحيح.",
        correctionError: "حدث خطأ أثناء حفظ التصحيح."
      },
      assessment: {
        title: "تقييم التنفس",
        subtitle: "أدخل قياسات الأكسجين والأعراض الحالية لمشاركتها مع طبيبك المعالج",
        o2Label: "نسبة تشبع الأكسجين في الدم (SpO2 %)",
        o2Placeholder: "مثال: 98",
        symptomsLabel: "الأعراض الحالية",
        coughLabel: "شدة الكحة",
        coughNone: "لا توجد كحة",
        coughMild: "كحة خفيفة",
        coughModerate: "كحة متوسطة",
        coughSevere: "كحة شديدة ومستمرة",
        durationLabel: "مدة استمرار الأعراض",
        durationDays: "{count} أيام",
        confirmDisclaimer: "أقر بصحة هذه القياسات والأعراض ومشاركتها مع الطبيب المعالج",
        submitAssessment: "تأكيد وإرسال التقييم للطبيب",
        editInfo: "تعديل البيانات",
        emergencyNotice: "🚨 تنبيه طوارئ فوري",
        acuteHypoxia: "نقص أكسجين حاد — لا تنتظر مراجعة التطبيق",
        emergencyCallBtn: "الاتصال بالإسعاف فوراً (123)",
        firstAidTitle: "🫁 إرشادات الإسعافات الأولية لتسهيل التنفس",
        firstAidStep1: "اجلس في وضع مستقيم مائلاً قليلاً للأمام.",
        firstAidStep2: "تنفس ببطء عبر الأنف وازفر عبر الشفاه المضمومة.",
        firstAidStep3: "فك الملابس الضيقة حول الرقبة والصدر وتواجد في مكان جيد التهوية.",
        stepLabel: "الخطوة {step} من {total}",
        draftStatusEmpty: "لم يتم حفظ مسودة بعد",
        draftBannerText: "توجد مسودة محفوظة لهذا الحساب. يمكنك المتابعة أو البدء من جديد.",
        resumeDraft: "متابعة المسودة",
        discardDraft: "بدء جديد",
        shortnessOfBreath: "هل يوجد ضيق تنفس؟",
        tempLabel: "درجة الحرارة (اختياري)",
        respiratoryRateLabel: "معدل التنفس (اختياري)",
        chestPainLabel: "ألم بالصدر",
        symptomDurationLabel: "مدة الأعراض",
        symptomProgressionLabel: "تطور الأعراض",
        recentInfectionLabel: "عدوى حديثة",
        asthmaCopdLabel: "ربو أو COPD",
        riskFactorsLabel: "عوامل خطورة",
        improving: "تتحسن",
        stable: "ثابتة",
        worsening: "تسوء",
        unknown: "غير معروف"
      },
      pending: {
        title: "حالة مراجعة الفحص",
        heading: "فحصك بانتظار مراجعة واعتماد الطبيب",
        desc: "تم استلام الفحص بنجاح ونقله إلى ملف الطبيب المعالج المعتمد. حفاظاً على سلامتك، لن يصدر التقرير النهائي إلا بعد المراجعة السريرية.",
        step1: "إرسال الفحص السريري",
        step2: "الفرز الإرشادي بنموذج القواعد",
        step3: "المراجعة السريرية للطبيب",
        step4: "إصدار التقرير الطبي المعتمد",
        assignedDoctor: "الطبيب المسند إليه الفحص",
        submittedAt: "وقت الإرسال",
        statusBadge: "بانتظار مراجعة الطبيب",
        successTitle: "تم إرسال التقييم بنجاح",
        reviewNote: "يراجع الطبيب الأعراض والقياسات ونتيجة الذكاء الاصطناعي قبل إصدار التقرير النهائي.",
        caseId: "رقم الحالة",
        patientName: "المريض",
        oxygen: "نسبة الأكسجين",
        priority: "الأولوية",
        timelineReceive: "استلام البيانات",
        timelineAi: "تشغيل الذكاء الاصطناعي",
        timelineReview: "مراجعة الطبيب",
        timelineReport: "إصدار التقرير",
        returnHome: "العودة للرئيسية ومتابعة الحالة",
        viewHistory: "عرض سجل الفحوصات"
      },
      report: {
        centerName: "مركز هيلث فايب الطبي التخصصي",
        certifiedReport: "التقرير الطبي السريري المعتمد",
        physicianApproved: "معتمد سريرياً ورسمياً",
        caseRef: "رقم الحالة",
        patientName: "اسم المريض",
        age: "العمر",
        years: "سنة",
        phone: "هاتف المريض",
        attendingPhysician: "الطبيب المعتمد",
        specialtyAndClinic: "التخصص والعيادة",
        medicalLicense: "رقم ترخيص النقابة",
        approvalTime: "تاريخ ووقت الاعتماد",
        submittedTime: "تاريخ الفحص",
        vitalsTitle: "العلامات الحيوية والمؤشرات الفسيولوجية",
        oxygenSaturation: "نسبة تشبع الأكسجين (SpO2)",
        respiratoryRate: "معدل التنفس",
        temperature: "درجة الحرارة",
        clinicalDiagnosis: "التشخيص الإكلينيكي المعتمد",
        recommendations: "التوصيات والتعليمات السريرية",
        prescribedMedications: "الوصفة الدوائية المعتمدة",
        noMedications: "لم يقم الطبيب بتحديد وصفة دوائية في هذه الزيارة.",
        clinicalDisclaimer: "إخلاء مسؤولية سريري معتمد: هذا التقرير صادر عن طبيب مرخص ومعتمد، ويعكس تقييماً سريرياً مبنياً على الأعراض والقياسات المقدمة.",
        digitalVerification: "تقرير إلكتروني موثق ومشفر ضد التلاعب برمجياً وفق معايير الأمان الطبي.",
        printReport: "طباعة التقرير",
        downloadPdf: "تحميل PDF",
        withdrawnNotice: "⚠️ تم سحب هذا التقرير رسمياً من قِبل الطبيب المعالج لإعادة التقييم.",
        moreInfoTitle: "طلب إيضاحات أو قياسات إضافية",
        rejectionTitle: "تم فحص التقرير ورفضه من قِبل الطبيب",
        lockedTitle: "التقرير الطبي قيد المراجعة والاعتماد السريري",
        lockedDesc: "حفاظاً على سلامتك، لن يظهر التشخيص النهائي إلا بعد مراجعة واعتماد الطبيب المعالج.",
        emptyReportTitle: "لا يوجد تقرير طبي متاح حتى الآن",
        emptyReportDesc: "للحصول على تقرير طبي معتمد، يرجى إتمام تقييم التنفس أولاً ليتم إرساله ومراجعته واعتماده من قبل الطبيب المعالج."
      },
      doctor: {
        dashboardTitle: "مراجعة الحالات والفرز السريري",
        reviewQueue: "قائمة الفرز والمراجعة",
        approveReport: "اعتماد وإصدار التقرير الطبي",
        requestFollowUp: "طلب متابعة إضافية",
        clinicalNotes: "الملاحظات السريرية",
        patientName: "اسم المريض",
        o2Level: "نسبة الأكسجين",
        urgency: "مستوى الاستعجال",
        signOffWarning: "⚠️ هذه البيانات ستصل مباشرة إلى ملف المراجعة السريرية للطبيب المعتمد ولن يصدر تقرير للمريض قبل اعتماده.",
        allCases: "جميع الحالات",
        pendingOnly: "الحالات المعلقة",
        urgentOnly: "الحالات الحرجة",
        moreInfoRequested: "طلب إيضاحات إضافية"
      },
      prescriptions: {
        certifiedRxTitle: "الروشتة الإلكترونية المعتمدة",
        homeDeliveryTitle: "طلب الأدوية والتوصيل للمنزل",
        issueRx: "إصدار روشتة إلكترونية معتمدة",
        viewRxSlip: "عرض الروشتة المعتمدة (طباعة)",
        orderDelivery: "طلب صرف الدواء وتوصيله للمنزل",
        rxStudio: "محرر الروشتة المعتمدة",
        partnerPharmacies: "الصيدليات المعتمدة الشريكة",
        consentNotice: "الموافقة الصريحة لمشاركة بيانات الروشتة مع الصيدلية",
        trackingStatus: "متابعة حالة التوصيل المباشر"
      },
      history: {
        title: "السجل الطبي الموحد",
        subtitle: "جميع التقييمات، التقارير، المواعيد، والملفات في مسار زمني واحد",
        searchPlaceholder: "ابحث في السجل الطبي (أعراض، تشخيص، أدوية، أطباء)...",
        allTypes: "جميع السجلات",
        filterType: "نوع السجل",
        assessments: "الفحوصات السريرية",
        reports: "التقارير المعتمدة",
        appointments: "المواعيد والاستشارات",
        attachments: "الملفات والفحوصات المرفقة",
        medications: "الأدوية والعلاجات",
        chronicConditions: "التشخيصات المزمنة",
        doctorNotes: "ملاحظات وتوجيهات الطبيب",
        startDate: "من تاريخ",
        endDate: "إلى تاريخ",
        reset: "إعادة ضبط",
        pillAll: "🌐 الكل",
        pillAssessments: "🫁 التقييمات",
        pillReports: "📄 التقارير",
        pillAppointments: "📅 المواعيد",
        pillFiles: "📎 المرفقات",
        pillMedications: "💊 الأدوية",
        pillConditions: "🩺 الحالات",
        pillNotes: "📝 ملاحظات الطبيب",
        emptyHistory: "لا توجد سجلات طبية مطابقة لخيارات البحث الحالية.",
        internalDoctorNote: "🔒 ملاحظة سريرية داخلية (محجوبة عن المريض)"
      },
      appointments: {
        title: "حجز ومتابعة المواعيد",
        bookHeader: "حجز موعد سريري جديد",
        instantBooking: "حجز فوري",
        upcoming: "المواعيد القادمة",
        noUpcoming: "لا توجد مواعيد مجدولة حالياً.",
        bookNew: "حجز موعد استشارة جديد",
        doctorSelect: "اختر الطبيب المعالج والعيادة:",
        noDoctorAvailable: "لا يوجد طبيب متاح للحجز حالياً",
        modeLabel: "نوع الاستشارة:",
        modeVideo: "📹 فيديو عن بُعد",
        modeVideoSub: "استشارة مرئية",
        modeClinic: "🏥 حضور العيادة",
        modeClinicSub: "زيارة حضورية",
        modeFollowup: "📋 متابعة نتائج",
        modeFollowupSub: "مراجعة متابعة",
        dateSelect: "اختر اليوم المناسب:",
        notesLabel: "سبب الزيارة أو ملاحظات سريرية (اختياري):",
        notesPlaceholder: "مثال: متابعة بعد تقييم التنفس، كحة مستمرة، مراجعة الخطة العلاجية...",
        timeSelect: "المواعيد المتاحة",
        slotsAvailable: "فترات متاحة",
        summaryDoctor: "الطبيب:",
        summaryDateTime: "الموعد:",
        summaryMode: "نوع الاستشارة:",
        confirmBookingBtn: "✓ تأكيد حجز الموعد",
        myBookedTitle: "حجوزاتي القادمة والسابقة",
        appointmentWith: "موعد مع: د. {doctor}",
        appointmentAt: "التاريخ: {date} الساعة {time}",
        cancelAppointment: "إلغاء الموعد",
        rescheduleAppointment: "تعديل الموعد"
      },
      feedback: {
        title: "التقييم والآراء السريرية",
        centerTitle: "نظام التذاكر والدعم الفني للمرضى والأطباء",
        centerSubtitle: "منظومة معزولة لتقديم الاستفسارات التقنية وتتبع المعالجة مع حماية كاملة للسجلات الطبية والتشخيصات.",
        phiProtectedBadge: "السرية الطبية محمية",
        tabSubmit: "إرسال استفسار / تذكرة",
        tabManagement: "جدول وسجل التذاكر وإدارتها",
        tabFaq: "مركز المساعدة والأسئلة الشائعة",
        tabRecovery: "استعادة الحساب والدعم المباشر",
        formTitle: "نموذج الدعم الفني والملاحظات السريرية",
        perspectivePatientBadge: "تقييم المريض",
        submitterRoleLabel: "صفة مقدم التذكرة:",
        rolePatientBtn: "مريض / مستفيد",
        roleDoctorBtn: "طبيب / ممارس صحي",
        ticketTypeLabel: "نوع التذكرة / البلاغ:",
        typeTechSupport: "🛠️ استفسار ودعم فني للمنظومة",
        typeBugReport: "🐞 بلاغ عن خطأ برمجي أو تقني",
        typeInaccurateInfo: "⚠️ بلاغ عن عدم دقة معلومات طبية",
        typeFeatureRequest: "💡 اقتراح ميزة جديدة",
        typeExperienceRating: "⭐ تقييم التجربة (1-5 نجوم)",
        privacyTitle: "حماية الخصوصية والسرية الطبية الصارمة",
        privacyBody: "يُرسل هذا الاستفسار التقني إلى موظفي الدعم الفني بشكل معزول تماماً، دون منح موظف الدعم أي وصول إلى سجلاتك الطبية، أو قياساتك الحيوية (SpO2)، أو تشخيصات وتقارير الأطباء والروشتات.",
        inaccurateAlert: "🚨 تنبيه السلامة السريرية: يتم تصعيد بلاغات عدم دقة التقييمات أو تقارير الفحص فوراً كأولوية قصوى إلى ضابط السلامة السريرية وتخضع للسرية والتدقيق الصارم.",
        subjectLabel: "عنوان الاستفسار أو المشكلة:",
        subjectPlaceholder: "اكتب عنواناً مختصراً للمشكلة أو الاستفسار...",
        ratingLabel: "التقييم العام (من 1 إلى 5 نجوم):",
        ratingExcellent: "5 / 5 (ممتاز)",
        categoryLabel: "تصنيف الموضوع أو القسم المعني:",
        refLabel: "رقم الحالة أو الموعد المرتبط (اختياري):",
        refPlaceholder: "مثال: case_123 أو appt_456",
        commentLabel: "تفاصيل الاستفسار الفني أو المشكلة:",
        commentPlaceholder: "اشرح الاستفسار أو الخطأ التقني بدقة مع ذكر نوع جهازك ومتصفحك لمساعدتنا على حلها سريعاً...",
        publicCheckboxLabel: "السماح بتضمين التقييم غير السريري في حائط آراء المنظومة",
        submitBtn: "إرسال التذكرة إلى الدعم الفني",
        recentTitle: "آخر التذاكر والمتابعة السريعة",
        mgmtTitle: "لوحة إدارة تذاكر الدعم الفني والجداول",
        mgmtSubtitle: "متابعة فورية للحالات، تحديث الأولويات، وإجراءات الرد والتصعيد السريري مع حجب السجلات الطبية.",
        refreshBtn: "تحديث الجدول",
        newTicketBtn: "تذكرة جديدة",
        kpiTotal: "إجمالي التذاكر",
        kpiOpen: "⏳ مفتوحة",
        kpiInProgress: "⚙️ قيد المعالجة",
        kpiEscalated: "🚨 مصعّدة للسلامة",
        kpiResolved: "✅ مكتملة / مغلقة",
        filterSearchPlaceholder: "🔍 بحث فوري برقم التذكرة أو الموضوع أو المستخدم...",
        filterAllStatuses: "كل الحالات",
        statusOpen: "⏳ مفتوحة",
        statusInProgress: "⚙️ قيد المعالجة",
        statusEscalated: "🚨 مصعّدة",
        statusResolved: "✅ مكتملة",
        statusClosed: "🔒 مغلقة",
        filterAllPriorities: "كل الأولويات",
        priorityCritical: "🔴 حرجة",
        priorityHigh: "🟠 عالية",
        priorityMedium: "🟡 متوسطة",
        priorityLow: "🟢 منخفضة",
        filterAllRoles: "كل الأطراف",
        roleMine: "تذاكري الخاصة",
        rolePatients: "👤 تذاكر المرضى",
        roleDoctors: "🩺 تذاكر الأطباء",
        filterAllTypes: "كل أنواع التذاكر",
        faqTitle: "مركز المساعدة والأسئلة الشائعة المعتمدة",
        recoveryTitle: "استعادة الحساب وأمان الدخول",
        issueLostMfa: "فقدان الهاتف / تعذر استقبال رمز التحقق (MFA / OTP)",
        contactTitle: "اتصل بفريق الدعم العام",
        successMsg: "شكراً لمشاركتنا رأيك القيّم!"
      },
      kpi: {
        dashboardTitle: "لوحة مؤشرات الأداء والعمليات السريرية",
        completionRate: "معدل إكمال التقييمات",
        responseTime: "متوسط زمن استجابة الطبيب",
        reportTurnaround: "متوسط وقت صدور التقرير المعتمد",
        crashFreeRate: "معدل خلو الأعطال",
        uptime: "نسبة الجاهزية التشغيلية (SLA)"
      },
      audit: {
        title: "سجل التدقيق والأمان السريري",
        subtitle: "تتبع كامل لجميع العمليات والوصول للسجلات الطبية",
        eventType: "نوع العملية",
        actor: "المستخدم المنفذ",
        timestamp: "التوقيت",
        ipAddress: "عنوان IP",
        status: "الحالة",
        details: "تفاصيل العملية"
      },
      errors: {
        centralErrorTitle: "أمان النظام",
        centralErrorDefault: "نعتذر، تعذر إتمام العملية المطلوبة حالياً.",
        centralErrorHint: "💡 يرجى المحاولة مرة أخرى، أو مراجعة الاتصال بالإنترنت.",
        supportRef: "ℹ️ مرجع الدعم الفني (Support Reference)",
        permissionDenied: "عفواً، ليس لديك صلاحية لإجراء هذه العملية.",
        networkError: "تعذر الاتصال بالخادم. يرجى التحقق من اتصالك بالإنترنت.",
        invalidCredentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
        rateLimited: "تم تجاوز الحد المسموح من الطلبات. يرجى الانتظار قليلاً.",
        nationalIdInvalid: "الرقم القومي المصري يجب أن يتكون من 14 رقماً صالحاً.",
        unauthorized: "عفواً، هذه العملية تتطلب تسجيل الدخول أولاً.",
        notFound: "السجل المطلوب غير موجود أو تم حذفه.",
        serverError: "حدث خطأ غير متوقع في الخادم. تم تسجيل الخطأ للفحص."
      },
      time: {
        now: "الآن",
        minutesAgo: "منذ {count} دقيقة",
        hoursAgo: "منذ {count} ساعة",
        daysAgo: "منذ {count} يوم"
      },
      caseProgress: {
        title: "مسار تقدم الحالة والمتابعة السريرية",
        stagesTitle: "مراحل سير الحالة السريرية",
        careTeam: "فريق الرعاية الطبية المعالج",
        nextAction: "الإجراء المطلوب من المريض",
        eventsTitle: "سجل أحداث سير العمل الموثقة (Audit Trail)",
        delayTransparency: "توضيح أوقات الفحص وقوائم الانتظار الطبية",
        unassigned: "في قائمة الفرز (غير مسند بعد)",
        awaitingReview: "قيد الفحص السريري من الطبيب",
        infoRequested: "مطلوب إجراء / بيانات إضافية",
        handedOver: "تم تسليم / نقل الرعاية",
        approved: "معتمد سريرياً وجاهز",
        closed: "مكتمل ومغلق",
        escalated: "تصعيد سريري عاجل"
      },
      about: {
        navTitle: "عن المنظومة",
        footerLink: "عن المنظومة والرؤية",
        tabBtn: "🎯 الرؤية والرسالة والقيم",
        modalBtn: "🎯 الرؤية والرسالة والقيم",
        eyebrow: "المنظومة والهدف السريري",
        heading: "رؤيتنا ورسالتنا للرعاية التنفسية الذكية",
        overview: "منظومة Health Vibe AI هي منصة برمجية متطورة لدعم القرار السريري والفرز التنفسي الاستباقي قبل الزيارة. صُممت المنظومة لربط المرضى بالأطباء الاستشاريين المرخصين تحت نموذج إشراف طبي بشري صارم، بما يختصر فترات الانتظار، وينظم تدفق الحالات، ويصدر تقارير طبية موثقة برمز QR دون إصدار تشخيصات آلية منفردة أو تهاون في خصوصية المرضى.",
        visionEyebrow: "رؤيتنا السريرية والمستقبلية",
        visionTitle: "الرؤية",
        visionText: "تمكين منظومة رعاية تنفسية رقمية ذكية واستباقية تُحدث تحولاً نوعياً في سرعة وجودة الفرز السريري، وتضمن وصول كل مريض إلى تقييم طبي دقيق وموثق بإشراف أطباء متخصصين دون إهدار للوقت أو تهاون في معايير السلامة.",
        missionEyebrow: "رسالتنا التكنولوجية والطبية",
        missionTitle: "الرسالة",
        missionText: "تزويد المرضى والعيادات الطبية بحلول تكنولوجية سريرية متقدمة لجمع المؤشرات التنفسية، ودعم اتخاذ القرار الطبي عبر خوارزميات الفرز المبكر، وتسهيل التدقيق والاعتماد المباشر من الأطباء المرخصين، مع الحفاظ الصارم على خصوصية البيانات الطبية والامتثال لأعلى معايير الأمان السريري.",
        usersTitle: "الفئات المستهدفة في المنظومة",
        usersSubtitle: "بنية رقمية موحدة تلبي متطلبات كافة أطراف الرعاية الصحية التنفسية:",
        userPatientsTitle: "المرضى والمراجعون",
        userPatientsDesc: "تقييم منظم للأعراض التنفسية ونسبة تشبع الأكسجين (SpO2)، استشارات استرشادية، حفظ السجل الطبي الموحد، وتنبيهات فورية عند مؤشرات الخطر الحادة.",
        userDoctorsTitle: "الأطباء وأخصائيو الصدر والباطنة",
        userDoctorsDesc: "قائمة فرز سريري ذكية مرتّبة حسب الأولوية، مراجعة واعتماد بنقرة واحدة، تدوين التوصيات السريرية، ومتابعة تطور الحالات السريرية بدقة.",
        userClinicsTitle: "العيادات والمراكز والمجمعات الطبية",
        userClinicsDesc: "إدارة العيادات والفروع، التحقق من التراخيص الطبية، جدولة المواعيد وحضور المرضى، مراقبة مؤشرات الأداء السريرية، وسجل تدقيق شامل للعمليات.",
        valuesTitle: "القيم الجوهرية لمنظومة Health Vibe AI",
        valuesSubtitle: "المبادئ والأسس الأخلاقية والمهنية التي تحكم كافة أنظمة وخوارزميات المنظومة:",
        val1Title: "الإشراف الطبي البشري الإلزامي",
        val1Desc: "لا تصدر قرارات تشخيصية أو وصفات علاجية نهائية بصورة آلية مستقلة. الذكاء الاصطناعي أداة فرز استرشادية، والطبيب البشري المرخص هو المرجع والمسؤول السريري الحصري.",
        val2Title: "السلامة السريرية وأسبقية الطوارئ",
        val2Desc: "الرصد الفوري لمؤشرات نقص الأكسجين الحاد (<90% SpO2) وعلامات الخطورة الداهمة، مع التوجيه الفوري لطلب الإسعاف (123) والتوجه لأقسام الطوارئ دون أي تأخير إلكتروني.",
        val3Title: "النزاهة والخصوصية الصارمة",
        val3Desc: "التزام كامل بمعايير حماية السجلات الصحية (HIPAA/GDPR)، وتشفير شامل للبيانات، وسجل تدقيق غير قابل للتلاعب، ومبدأ تقليل البيانات إلى أدنى حد لازم.",
        val4Title: "الشفافية والتوثيق المعتمد",
        val4Desc: "وضوح سريري تام للمريض والطبيب، وفصل دقيق بين مؤشرات القواعد الاسترشادية والاعتماد الطبي البشري، مع تقارير رقمية مشفرة وموثقة برمز QR للتحقق المباشر.",
        val5Title: "كفاءة التشغيل ومكافحة الإرهاق الوظيفي",
        val5Desc: "اختصار زمن التوثيق الروتيني، وخفض معدلات التخلف عن المواعيد، وتمكين الأطباء ومقدمي الرعاية من تكريس وقتهم وجهدهم لفحص المريض والتفاعل الإنساني معه."
      },
      landing: {
        brandTagline: "رعاية صحية مدعومة بالذكاء الاصطناعي وتحت مراجعة الطبيب",
        navWorkflow: "رحلة العمل",
        navAccounts: "الحسابات",
        navSafety: "الأمان",
        navClinics: "🏥 للعيادات والمراكز",
        navPitch: "📽️ العرض التعريفي",
        backToApp: "لوحة التحكم",
        signIn: "تسجيل الدخول",
        getStarted: "ابدأ الآن",
        heroEyebrow: "أول وحدة تقييم تنفسي ذكية",
        heroTitle: "رعاية صحية رقمية تربط المريض بالطبيب قبل صدور أي نتيجة نهائية",
        heroDesc: "تجمع منظومة Health Vibe AI بين التقييم السريري، ومراجعة الطبيب، والتقارير الموثقة، وحجز المواعيد، والسجل الطبي في منصة واحدة مصممة للأفراد والعيادات.",
        heroStartBtn: "ابدأ الآن",
        heroPreviewBtn: "معاينة التجربة",
        trustNoAutoDx: "الذكاء الاصطناعي لا يُصدر تشخيصاً مستقلاً",
        trustDoctorReview: "مراجعة الطبيب إلزامية قبل أي نتيجة",
        trustSecurity: "أمان سريري على مستوى المؤسسات",
        previewBadge: "🧪 معاينة تجريبية",
        previewAccount: "حساب مريض جديد",
        previewStatus: "قيد المراجعة",
        previewTitle: "تقييم التنفس",
        previewSummary: "الأكسجين 95% (بيانات تجريبية) - سعال متوسط - 3 أيام",
        previewRiskLabel: "تقدير الخطورة",
        previewRiskVal: "متوسط (تجريبي)",
        previewDoctorLabel: "مراجعة الطبيب",
        previewDoctorVal: "بانتظار الاعتماد",
        previewReportLabel: "التقرير",
        previewReportVal: "مقفول حتى اعتماد الطبيب",
        floatRuleTitle: "تقدير مبدئي",
        floatRuleDesc: "لإرشاد الطبيب فقط، وليس تشخيصاً نهائياً",
        floatVerifiedTitle: "موثق",
        floatVerifiedDesc: "اعتماد الطبيب المرخص",
        workflowEyebrow: "رحلة العمل",
        workflowTitle: "مسار واضح من إدخال البيانات حتى التقرير المعتمد",
        wf1Title: "بيانات المريض",
        wf1Desc: "الأعراض، العلامات الحيوية، التاريخ المرضي، وموافقة خصوصية واضحة.",
        wf2Title: "تحليل استرشادي",
        wf2Desc: "ترتيب أولوية مبدئي لمساعدة الطبيب قبل المراجعة السريرية.",
        wf3Title: "مراجعة الطبيب",
        wf3Desc: "طبيب مرخص يعتمد الحالة أو يرفضها أو يطلب متابعة وإيضاحات إضافية.",
        wf4Title: "تقرير معتمد",
        wf4Desc: "نتائج موثقة وتوصيات طبية وتنبيهات سلامة محفوظة بشكل آمن.",
        rolesEyebrow: "الحسابات",
        rolesTitle: "بوابات مخصصة للمرضى والأطباء والإدارة",
        rolesDesc: "واجهة موحدة تدعم الدخول بالبريد الإلكتروني وحساب جوجل، مع توجيه تلقائي حسب الدور دون أي تداخل بين مسارات المريض والطبيب والإدارة.",
        rolePatientTitle: "المريض",
        rolePatientDesc: "التقييمات، التقارير المعتمدة، وإدارة المواعيد الطبية",
        roleDoctorTitle: "الطبيب",
        roleDoctorDesc: "قائمة المراجعة السريرية، أدوات الاعتماد، وملاحظات المرضى",
        roleAdminTitle: "الإدارة",
        roleAdminDesc: "توثيق المستخدمين، اعتماد الأطباء، إدارة الفروع، ومؤشرات الأداء",
        safetyEyebrow: "الأمان أولاً",
        safetyTitle: "لا توجد أي نتيجة نهائية دون تحقق ومراجعة الطبيب",
        safetyDesc: "تفصل المنصة بوضوح بين الحالات المعلقة والمعتمدة والحرجة، وتعرض التنبيهات الطبية بوضوح بدلاً من إخفائها في الشروط والأحكام.",
        safetyCta: "إنشاء حساب",
        clinicsPill: "🏥 للأطباء والمراكز الطبية",
        clinicsTitle: "هل تدير عيادة أو مركزاً متخصصاً للأمراض الصدرية؟",
        clinicsDesc: "اكتشف منظومة Health Vibe AI المتكاملة للعيادات والمراكز: فرز سريري استباقي للمرضى، تقارير طبية معتمدة برمز QR، بوت واتساب للمواعيد، ومضاعفة القدرة الاستيعابية.",
        clinicsExploreBtn: "استكشف حلول العيادات والمراكز الطبية",
        clinicsCalcBtn: "احسب العائد والإنتاجية لعيادتك",
        footerCopyright: "© 2026 منظومة Health Vibe AI. منصة رعاية تنفسية مساعدة للطبيب.",
        footerClinics: "🏥 بوابة العيادات والمراكز",
        footerPitch: "📽️ العرض التعريفي",
        footerPrivacy: "🔒 سياسة الخصوصية",
        footerTerms: "📜 شروط الاستخدام",
        footerDisclaimer: "🚨 إخلاء المسؤولية الطبية"
      },
      hints: {
        sidebarAria: "التنقل داخل التطبيق",
        closeAlertAria: "إغلاق التنبيه",
        closeModalAria: "إغلاق النافذة",
        closeFeedbackAria: "إغلاق نافذة التقييم",
        closeVerifyAria: "إغلاق نافذة توثيق الحساب",
        copyIdTitle: "انقر لنسخ المعرف",
        backendReplicasActive: "3 Replicas نشطة",
        mlReplicasActive: "2 Replicas نشطة",
        govsActive27: "27 نشطة",
        activeConsent: "موافقة نشطة",
        sessionsTitle: "أمان الحساب وإدارة الجلسات والأجهزة",
        sessionsDesc: "متابعة الأجهزة النشطة، تغيير بيانات الاعتماد مع إعادة التحقق، وتسجيل الخروج من كافة الأجهزة بإبطال خادمي موثوق.",
        sessionsRefresh: "🔄 تحديث الجلسات",
        sessionsRevokeAll: "🛑 خروج من كل الأجهزة",
        sessionsEmpty: "انقر \"تحديث الجلسات\" لعرض الأجهزة المتصلة بحسابك.",
        oxygenAria: "نسبة الأكسجين",
        tempAria: "درجة الحرارة",
        tempPlaceholder: "37.0 °C أو غير معروف",
        respRateAria: "معدل التنفس في الدقيقة",
        respRatePlaceholder: "مثال: 18",
        durationAria: "مدة الأعراض",
        medsLabel: "الأدوية الحالية (اختياري)",
        medsAria: "الأدوية الحالية",
        medsPlaceholder: "اكتب الأدوية أو اتركها فارغة إذا لم يتم تقديمها",
        notesLabel: "ملاحظات إضافية (اختياري)",
        notesAria: "ملاحظات إضافية",
        notesPlaceholder: "أي تفاصيل يريد المريض إضافتها",
        safetyNote: "لن تظهر نتيجة نهائية للمريض قبل مراجعة الطبيب للحالة.",
        consentDocumented: "تم توثيق الموافقة الطبية وسياسة الخصوصية",
        reviewTermsBtn: "مراجعة البنود الكاملة",
        faqCertifiedBadge: "معتمد سريرياً",
        faqSearchPlaceholder: "ابحث في الأسئلة الشائعة أو اكتب كلمة دلالية (مثل: أكسجين، موعد، تقرير، سرية)...",
        faqAll: "الكل",
        faqClinical: "الفحص الذكي",
        faqPrivacy: "الخصوصية والأمان",
        faqAppointments: "المواعيد والمراجعة",
        faqSafety: "السلامة السريرية",
        recoveryBadge: "مكتب أمان الهوية",
        recoveryIdLabel: "البريد الإلكتروني أو الهاتف المسجل",
        recoveryIdPlaceholder: "name@example.com أو 01XXXXXXXXX",
        recoveryIssueLabel: "نوع المشكلة",
        recoveryLocked: "الحساب مقفل بسبب محاولات دخول خاطئة",
        recoveryLostEmail: "فقدان الوصول إلى البريد الإلكتروني المسجل",
        recoveryOther: "مشكلة أخرى في صلاحيات الحساب",
        recoveryContactLabel: "وسيلة تواصل بديلة (هاتف أو بريد مؤكد)",
        recoveryExplainLabel: "توضيح إضافي لإثبات الملكية",
        recoveryExplainPlaceholder: "اذكر أي تفاصيل تساعد في التحقق من هويتك بأمان...",
        recoverySubmit: "🔑 إرسال طلب استعادة الحساب",
        contactBadge: "دعم 24/7",
        contactNameLabel: "الاسم الكامل",
        contactNamePlaceholder: "الاسم الكامل",
        contactEmailLabel: "البريد الإلكتروني للرد",
        contactSubjectLabel: "موضوع الاستفسار",
        contactSubjectPlaceholder: "عنوان الاستفسار...",
        contactMsgLabel: "نص الرسالة أو الاستفسار",
        contactMsgPlaceholder: "اكتب استفسارك بالتفصيل...",
        contactSubmit: "✉️ إرسال الاستفسار للدعم",
        assistantTitle: "مساعد طبي إرشادي",
        assistantNotDxBadge: "ليس تشخيصاً",
        assistantClearTitle: "مسح سجل المحادثة",
        assistantClearBtn: "🗑️ مسح السجل",
        assistantRetention: "🕒 سياسة الاحتفاظ: تُحفظ المحادثة لمدة 30 يوماً وفق قواعد حوكمة البيانات الطبية.",
        assistantWelcome: "أقدر أشرح لك معنى الحالة وتوضيح المصطلحات أو أساعدك تجهز أسئلة للطبيب. في الطوارئ اطلب رعاية عاجلة فوراً.",
        assistantInputPlaceholder: "اكتب استفسارك هنا حول تقريرك المعتمد...",
        assistantSendBtn: "إرسال",
        assistantGuardrailsTitle: "حواجز أمان المساعد",
        feedbackModalPlaceholder: "اكتب ملاحظاتك وتجربتك هنا...",
        ticketResponsePlaceholder: "اكتب رد الدعم الفني أو التعليمات للمستخدم...",
        deleteConfirmPlaceholder: "اكتب DELETE أو حذف هنا",
        deletePasswordPlaceholder: "كلمة المرور الحالية"
      }
    },


    en: {
      common: {
        appName: "Health Vibe AI",
        tagline: "AI-supported healthcare reviewed by doctors",
        save: "Save",
        saved: "Saved",
        close: "Close",
        cancel: "Cancel",
        confirm: "Confirm",
        delete: "Delete",
        edit: "Edit",
        loading: "Loading...",
        retry: "Try Again",
        understood: "Understood",
        systemSecurity: "System Security",
        viewHistory: "View History",
        complete: "Complete",
        incomplete: "Incomplete",
        pending: "Pending",
        approved: "Approved",
        verified: "Verified",
        lightMode: "Light",
        darkMode: "Dark",
        menu: "Menu",
        more: "More",
        success: "Success",
        error: "An error occurred",
        signOut: "Sign out",
        search: "Search...",
        back: "Back",
        next: "Next",
        submit: "Submit",
        status: "Status",
        date: "Date",
        time: "Time",
        action: "Action",
        details: "Details",
        download: "Download",
        print: "Print",
        copy: "Copy",
        copied: "Copied",
        yes: "Yes",
        no: "No",
        pts: "pts",
        yrs: "yrs",
        celsius: "°C",
        breathsPerMin: "breaths/min",
        percent: "%",
        selected: "Selected",
        notAvailable: "N/A"
      },
      nav: {
        home: "Home",
        patient: "Home",
        consent: "Consent & Privacy",
        profile: "Medical Profile",
        assessment: "Breathing Assessment",
        pending: "Review Status",
        result: "Result",
        history: "History",
        appointments: "Appointments",
        feedback: "Feedback & Rating",
      faq: "Help & FAQs",
        assistant: "Medical Assistant",
        verification: "Doctor Verification",
        doctor: "Doctor Dashboard",
        report: "Report",
        admin: "Admin Dashboard",
        audit: "Audit Log",
        compliance: "Compliance & Law 151",
        telehealthGov: "Telehealth & Medical Liability",
        backupDR: "Backups & Disaster Recovery (DR)",
        cloudCost: "Cost & Cloud APIs (5,000 EGP)",
        dynamicCatalogs: "Egyptian Catalogs & Specialties",
        translationQuality: "Medical Texts & Translation QA",
        pilotFeedback: "Pilot Feedback & Readiness Tracker",
        kpi: "KPI Dashboard",
        clinicsSales: "Clinic Solutions (Sales)",
        publicLanding: "Public Website / Landing",
        signOut: "Sign out",
        switchAccount: "Switch account",
        deleteAccount: "Delete account",
        menu: "Menu"
      },
      roles: {
        patient: "Patient account",
        doctor: "Verified doctor account",
        doctor_pending: "Pending doctor account",
        clinic_admin: "Clinic admin account",
        support: "Support account",
        super_admin: "Owner"
      },
      auth: {
        signIn: "Sign In",
        createAccount: "Create Account",
        fullName: "Full Name",
        fullNamePlaceholder: "Enter your full name",
        email: "Email Address",
        emailPlaceholder: "name@example.com",
        password: "Password",
        passwordPlaceholder: "Enter password",
        rememberMe: "Remember me",
        rememberMeTip: "Security tip: Uncheck if using a shared clinic or hospital computer.",
        sessionLockedTitle: "Session Auto-Locked",
        sessionLockedDesc: "Screen locked due to clinical inactivity to safeguard patient medical records and Protected Health Information (PHI).",
        resumeSession: "Resume Session",
        lockedUserLabel: "Active Account",
        lockScreenHipaaBadge: "Clinical Security • HIPAA",
        workstationPersonal: "Trusted Device (Persistent)",
        workstationShared: "Shared Station (Session-only)",
        forgotPassword: "Forgot password?",
        continueWithGoogle: "Continue with Google",
        accountRole: "Account role",
        emailVerificationNeeded: "Email verification needed",
        emailVerificationDesc: "Please verify your email address to secure your account and access all clinical features.",
        resendVerification: "Resend Verification",
        checkStatus: "Check Status",
        whatsappVerify: "Verify via WhatsApp Bot",
        resetPassword: "Reset Password",
        sendResetLink: "Send Reset Link",
        backToSignIn: "Back to Sign In",
        authRequired: "Authentication required.",
        welcomeUser: "Welcome, {name}!",
        signOutConfirm: "Are you sure you want to sign out?",
        deleteAccountTitle: "Delete Account & Clinical Data",
        deleteAccountPermanent: "Important Notice: This action is permanent and irreversible!",
        switchAccount: "Switch Account",
        switchAccountDesc: "Please sign in with another account",
        exportData: "Export My Data (Data Portability)",
        exportDataDesc: "Download a secure electronic archive of all your medical records and profile in portable JSON format.",
        accessRequest: "Data Access Request (GDPR Art. 15)",
        accessRequestDesc: "Detailed overview of all personal and clinical data processed, retention periods, and purposes.",
        recentAuthRequired: "Security check: This sensitive action requires recent identity re-authentication.",
        partialFailureRetry: "Partial failure occurred on some steps. You can retry safely to finish deletion.",
        dataRetentionPolicy: "Data & Backup Retention Policy"
      },
      patient: {
        welcome: "Welcome",
        heroTitle: "Track breathing with your doctor in one clear path",
        heroSubtitle: "Enter symptoms and measurements. The doctor receives a rule-based risk preview before approving any report shown to you.",
        startBreathingAssessment: "Start breathing assessment",
        viewHistory: "View history",
        latestStatus: "Latest status",
        noRecentAssessment: "No recent assessment",
        oxygenLevel: "Oxygen level",
        ruleScore: "Preliminary estimate (pending doctor review)",
        doctor: "Doctor",
        nextAppointment: "Next appointment",
        followUpConsultation: "Follow-up consultation",
        latestReport: "Latest report",
        resultStatus: "Result status",
        waitingForDoctor: "Waiting for doctor",
        medicalProfile: "Medical Profile",
        welcomePersonalized: "Welcome, {name}! Your health and safety are our priority.",
        safeNotice: "Rest assured, your certified physician will review your clinical assessment and issue the appropriate care plan.",
        recentAlerts: "Clinical Follow-up Alerts"
      },
      consent: {
        title: "Medical Consent & Privacy Policy",
        badgeRequired: "Required before assessment",
        badgeAccepted: "Consent Accepted",
        desc: "Health Vibe collects your health data for indicative risk triage and forwards it to a certified physician before any final report is issued. To safeguard your privacy and comply with medical standards, please review and confirm the consent terms below:",
        dataProcessing: "Clinical Data Processing (Mandatory): I agree to the processing of symptom data and vitals within the assessment workflow and sharing them with the attending certified physician.",
        aiAdvisory: "Advisory AI Nature (Mandatory): I understand that the AI score is an unvalidated indicative triage tool, does not constitute an independent diagnosis, and never replaces a physician examination.",
        telemedicine: "Telehealth & Clinical Consultations: I consent to receiving digital medical guidance and telehealth consults from licensed physicians via the platform.",
        gdprRights: "Privacy Rights & Data Deletion: I know I can export my data, withdraw consent, or request complete account erasure at any time.",
        emergencyDisclaimer: "Emergency Disclaimer: I acknowledge that in acute emergencies or severe hypoxia, I must contact emergency services (123) immediately without waiting for the app.",
        confirmBtn: "Confirm Consent & Proceed",
        withdrawBtn: "Withdraw Consent",
        notifications: "Follow-up Alerts & Reports (Optional): I agree to receive case updates and doctor-approved clinical reports.",
        privacyNote: "🔒 Your privacy is our priority: Data is encrypted and never shared with third parties for marketing. You can review or withdraw consent at any time.",
        agreeBtn: "✓ Agree & Proceed to Breathing Assessment",
        profileBtn: "Medical Profile",
        accessScope: "Access Scope",
        rolePermissions: "Role Permissions",
        patientAccess: "Patient: Views only their personal data and certified results.",
        doctorAccess: "Doctor: Views assigned cases with full audit history.",
        adminAccess: "Admin: Restricted operational permissions with audit log.",
        legalStandards: "Legal & Clinical Regulatory Standards:",
        legalDesc: "You can review the approved compliance documents at any time:",
        privacyPolicyBtn: "🔒 Privacy Policy",
        termsBtn: "📜 Terms of Use",
        disclaimerBtn: "🚨 Clinical Disclaimer"
      },
      profile: {
        title: "Medical Profile & Clinical Baseline",
        subtitle: "Verified medical record with calculated age, data provenance, and audited corrections",
        provenanceVersionDefault: "Version v1",
        completionBadgeDefault: "--",
        personalInfo: "Personal Details & Date of Birth",
        fullName: "Full Name",
        fullNamePlaceholder: "Enter full patient name",
        dob: "Date of Birth",
        calculatedAgeDefault: "Age: --",
        phone: "Contact Phone Number",
        phonePlaceholder: "01XXXXXXXXX",
        age: "Age",
        gender: "Gender",
        male: "Male",
        female: "Female",
        emergencyContact: "Emergency Contact Information",
        emergencyName: "Emergency Contact Name",
        emergencyNamePlaceholder: "Full name of emergency contact",
        emergencyRelation: "Relationship",
        emergencyRelationPlaceholder: "Parent / Spouse / Sibling...",
        emergencyPhone: "Emergency Phone",
        emergencyPhonePlaceholder: "Emergency phone number",
        biometrics: "Biometrics & Baseline Measurements",
        bmiDefault: "BMI: --",
        bloodType: "Blood Type",
        bloodUnknown: "Unknown",
        height: "Height (cm)",
        weight: "Weight (kg)",
        clinicalSexTitle: "Biological Sex & Clinical Baselines",
        clinicalSexNote: "Collected solely for clinical triage, reference pulmonary function equations (FEV1/FVC), and medication dosing safety.",
        biologicalSex: "Biological Sex",
        sexNotSpecified: "Not Specified",
        sexMale: "Male",
        sexFemale: "Female",
        pregnancyTitle: "🤰 Pregnancy & Postpartum Status (Clinically Relevant)",
        pregnancyBadge: "Clinically Relevant",
        pregnancyStatus: "Current Pregnancy Status",
        notPregnant: "Not Pregnant",
        pregnant: "Currently Pregnant",
        postpartum: "Postpartum",
        pregnancyUnknown: "Unknown",
        pregnancyTrimester: "Current Trimester",
        trimesterNA: "Not Applicable",
        trimester1: "First Trimester (Months 1 - 3)",
        trimester2: "Second Trimester (Months 4 - 6)",
        trimester3: "Third Trimester (Months 7 - 9)",
        pregnancyDueDate: "Expected Due Date (EDD)",
        medicalHistoryTitle: "Structured Medical History, Medications & Allergies",
        allergies: "Allergies (Drugs, Food, Environmental)",
        allergiesPlaceholder: "e.g., Penicillin, pollen allergy...",
        chronic: "Chronic Conditions",
        chronicConditions: "Chronic Conditions & Diagnoses",
        chronicPlaceholder: "e.g., Asthma, hypertension, diabetes...",
        medications: "Current Medications & Dosages",
        currentMedications: "Current Medications",
        medicationsPlaceholder: "e.g., Ventolin inhaler, blood pressure medication...",
        surgeries: "Previous Surgeries & Years",
        surgeriesPlaceholder: "e.g., Appendectomy 2021...",
        familyHistory: "Family Medical History",
        familyHistoryPlaceholder: "e.g., Hereditary respiratory disease, family asthma...",
        hospitalAdmissions: "Previous Hospital Admissions",
        hospitalAdmissionsPlaceholder: "Reason, date, and duration...",
        smokingStatus: "Smoking Status",
        smokingNever: "Never smoked",
        smokingFormer: "Former smoker",
        smokingCurrent: "Current smoker",
        smokingPassive: "Passive smoking / exposed",
        smokingDetails: "Smoking Details (Type, Duration, Amount)",
        smokingDetailsPlaceholder: "e.g., 1 pack/day for 5 years, vaping...",
        insuranceTitle: "Health Insurance",
        insuranceOptional: "Optional",
        insuranceNote: "Health insurance is not required to access clinical assessment or physician review.",
        insuranceProvider: "Insurance Provider",
        insuranceProviderPlaceholder: "e.g., Bupa, AXA, MetLife...",
        insurancePolicy: "Policy / Membership Number",
        insurancePolicyPlaceholder: "Membership or policy number",
        insuranceGroup: "Group Number",
        insuranceGroupPlaceholder: "Group number (if applicable)",
        insuranceExpiry: "Policy Expiry Date",
        trustedLinkageTitle: "Trusted Clinic & Attending Physician Linkage",
        trustedLinkageNote: "Linked using server-verified identifiers to prevent identity spoofing.",
        clinicLabel: "Verified Clinic",
        clinicNone: "No clinic selected (Independent)",
        clinicCentral: "Al-Hayah General Medical Center (Verified)",
        clinicPulmo: "Respiratory Care Specialty Center (Verified)",
        clinicWellness: "Wellness Comprehensive Clinics (Verified)",
        doctorLabel: "Attending Physician",
        doctorPlaceholder: "Verified physician name or ID",
        provenanceTitle: "Data Provenance & Audited Clinical Corrections",
        provenanceDetailDefault: "Last updated: Now | Source: Patient Portal",
        provenanceNote: "To modify critical medical data (such as blood type, allergies, or date of birth), enter a clinical correction reason for the audit log.",
        correctionReasonLabel: "Correction Reason (Required for formal correction)",
        correctionReasonPlaceholder: "e.g., Corrected height after clinic measurement, or updated allergy list after specialist review...",
        correctionReasonError: "Please enter a clinical correction reason (min 5 characters).",
        saveAndStartBtn: "💾 Save Profile & Start Assessment",
        correctBtn: "✍️ Save as Audited Correction",
        filesTitle: "Medical Files",
        filesOptional: "Optional",
        bucketDiag: "🔬 Lab & Imaging Files (50MB)",
        bucketReports: "📄 Medical Reports PDF (15MB)",
        uploadTitle: "Upload Lab, Imaging, or Medication Photo",
        uploadDesc: "Files are uploaded securely, linked to your case, and quarantined until security scanning completes.",
        doctorApplyTitle: "Are you a licensed physician or healthcare practitioner?",
        doctorApplyDesc: "Licensed doctors can apply to verify their account and review patient cases after admin approval.",
        doctorApplyBtn: "Apply for Doctor Verification 📄",
        privacyRightsTitle: "Data Export, Privacy Rights & Account Deletion",
        privacyRightsDesc: "Under privacy and right-to-erasure standards, you can download your records or permanently delete your account.",
        exportDataBtn: "📥 Export My Data (JSON)",
        accessReportBtn: "📋 Access Report (Art. 15)",
        deleteAccountBtn: "⚠️ Delete Account & Data",
        completeProfileBanner: "Complete Medical Profile",
        nationalId: "National ID (14 digits)",
        nationalIdPlaceholder: "Enter 14-digit National ID",
        saveProfileBtn: "Save & Update Profile",
        saveSuccess: "Medical profile updated successfully",
        correctionSuccess: "Clinical correction recorded and audited successfully!",
        correctionFailed: "Correction failed.",
        correctionError: "Correction error. Please try again."
      },
      assessment: {
        title: "Breathing Assessment",
        subtitle: "Enter your oxygen measurement and symptoms to share with your attending physician",
        o2Label: "Oxygen Saturation (SpO2 %)",
        o2Placeholder: "e.g., 98",
        symptomsLabel: "Current Symptoms",
        coughLabel: "Cough Severity",
        coughNone: "No cough",
        coughMild: "Mild cough",
        coughModerate: "Moderate cough",
        coughSevere: "Severe & persistent cough",
        durationLabel: "Symptom Duration",
        durationDays: "{count} days",
        confirmDisclaimer: "I confirm these measurements are accurate and agree to share them with the physician",
        submitAssessment: "Confirm and Submit Assessment to Doctor",
        editInfo: "Edit Information",
        emergencyNotice: "🚨 Immediate Emergency Warning",
        acuteHypoxia: "Acute Hypoxia — Do not wait for digital review",
        emergencyCallBtn: "Call Ambulance Immediately (123)",
        firstAidTitle: "🫁 First-Aid Guidelines to Ease Breathing",
        firstAidStep1: "Sit upright and lean slightly forward.",
        firstAidStep2: "Breathe in slowly through the nose and exhale through pursed lips.",
        firstAidStep3: "Loosen tight clothing around neck and chest; ensure adequate room ventilation.",
        stepLabel: "Step {step} of {total}",
        draftStatusEmpty: "No draft saved yet",
        draftBannerText: "A saved draft was found for this account. You may resume or start anew.",
        resumeDraft: "Resume Draft",
        discardDraft: "Start New",
        shortnessOfBreath: "Is there shortness of breath?",
        tempLabel: "Body Temperature (Optional)",
        respiratoryRateLabel: "Respiratory Rate (Optional)",
        chestPainLabel: "Chest Pain",
        symptomDurationLabel: "Symptom Duration",
        symptomProgressionLabel: "Symptom Progression",
        recentInfectionLabel: "Recent Infection",
        asthmaCopdLabel: "Asthma or COPD",
        riskFactorsLabel: "Risk Factors",
        improving: "Improving",
        stable: "Stable",
        worsening: "Worsening",
        unknown: "Unknown"
      },
      pending: {
        title: "Review Status",
        heading: "Your assessment is awaiting doctor review",
        desc: "Your assessment has been received and routed to your attending physician. For clinical safety, the certified report will only be released following physician review.",
        step1: "Assessment Submitted",
        step2: "AI Indicative Triage",
        step3: "Physician Clinical Review",
        step4: "Certified Report Issued",
        assignedDoctor: "Assigned Physician",
        submittedAt: "Submitted At",
        statusBadge: "Pending Doctor Review",
        successTitle: "Assessment Submitted Successfully",
        reviewNote: "The physician reviews symptoms, vital signs, and AI suggestions prior to final report approval.",
        caseId: "Case Number",
        patientName: "Patient",
        oxygen: "Oxygen Level",
        priority: "Priority",
        timelineReceive: "Data Received",
        timelineAi: "AI Processing",
        timelineReview: "Doctor Review",
        timelineReport: "Report Issuance",
        returnHome: "Return Home & Track Case",
        viewHistory: "View Assessment History"
      },
      report: {
        centerName: "Health Vibe Specialized Medical Center",
        certifiedReport: "Certified Clinical Assessment Report",
        physicianApproved: "Approved by Attending Physician",
        caseRef: "Case Reference",
        patientName: "Patient Name",
        age: "Age",
        years: "yrs",
        phone: "Patient Phone / Contact",
        attendingPhysician: "Attending Physician",
        specialtyAndClinic: "Specialty & Clinic",
        medicalLicense: "Medical License #",
        approvalTime: "Approval Time",
        submittedTime: "Submitted",
        vitalsTitle: "Recorded Vital Signs & Physiological Metrics",
        oxygenSaturation: "Oxygen Saturation (SpO2)",
        respiratoryRate: "Respiratory Rate",
        temperature: "Temperature",
        clinicalDiagnosis: "Certified Clinical Diagnosis",
        recommendations: "Physician Recommendations & Care Plan",
        prescribedMedications: "Prescribed Medications",
        noMedications: "No medications prescribed during this visit.",
        clinicalDisclaimer: "Certified Clinical Disclaimer: This report is certified by a licensed physician and reflects a clinical evaluation based on the recorded symptoms and vitals.",
        digitalVerification: "Digitally certified and tamper-evident medical record complying with healthcare data security standards.",
        printReport: "Print Report",
        downloadPdf: "Download PDF",
        withdrawnNotice: "⚠️ This report was formally withdrawn by the attending physician for re-evaluation.",
        moreInfoTitle: "Physician Requested Additional Information",
        rejectionTitle: "Assessment Not Approved / Rejected",
        lockedTitle: "Clinical Report Awaiting Doctor Approval",
        lockedDesc: "For your safety, the final diagnosis will not be displayed until reviewed and approved by your attending physician.",
        emptyReportTitle: "No Clinical Reports Available",
        emptyReportDesc: "To generate a certified medical report, please complete a breathing assessment first. Your evaluation will be reviewed and approved by a physician."
      },
      doctor: {
        dashboardTitle: "Doctor Review & Clinical Triage",
        reviewQueue: "Review Queue",
        approveReport: "Certify & Approve Report",
        requestFollowUp: "Request Follow-up Consultation",
        clinicalNotes: "Clinical Notes",
        patientName: "Patient Name",
        o2Level: "Oxygen Level",
        urgency: "Urgency",
        signOffWarning: "⚠️ This data is transmitted directly to the verified doctor's clinical review file, and no patient report is issued prior to physician sign-off.",
        allCases: "All Cases",
        pendingOnly: "Pending Only",
        urgentOnly: "Urgent Only",
        moreInfoRequested: "More Info Requested"
      },
      prescriptions: {
        certifiedRxTitle: "Certified Electronic Prescription",
        homeDeliveryTitle: "Pharmacy Dispense & Home Delivery",
        issueRx: "Issue Certified E-Prescription",
        viewRxSlip: "View Certified Rx Slip (Print)",
        orderDelivery: "Order Home Delivery from Pharmacy",
        rxStudio: "E-Prescription Studio",
        partnerPharmacies: "Accredited Partner Pharmacies",
        consentNotice: "Explicit consent for sharing prescription with partner pharmacy",
        trackingStatus: "Real-time Delivery Tracking"
      },
      history: {
        title: "Unified Clinical Timeline & Medical History",
        subtitle: "Comprehensive record combining assessments, reports, appointments, files, medications, and conditions",
        searchPlaceholder: "Search medical records (symptoms, diagnosis, medications, doctors)...",
        allTypes: "All Records",
        filterType: "Record Type",
        assessments: "Clinical Assessments",
        reports: "Certified Reports",
        appointments: "Appointments & Consultations",
        attachments: "Attachments & Lab Files",
        medications: "Prescribed Medications",
        chronicConditions: "Chronic Conditions",
        doctorNotes: "Doctor Recommendations & Notes",
        startDate: "From:",
        endDate: "To:",
        reset: "Reset",
        pillAll: "🌐 All",
        pillAssessments: "🫁 Assessments",
        pillReports: "📄 Reports",
        pillAppointments: "📅 Appointments",
        pillFiles: "📎 Files",
        pillMedications: "💊 Medications",
        pillConditions: "🩺 Conditions",
        pillNotes: "📝 Doctor Notes",
        emptyHistory: "No medical records match your current search criteria.",
        internalDoctorNote: "🔒 Internal Doctor Note (Confidential)"
      },
      appointments: {
        title: "Appointments & Consultations",
        bookHeader: "Book a New Clinical Appointment",
        instantBooking: "Instant Booking",
        upcoming: "Upcoming Appointments",
        noUpcoming: "No scheduled appointments at this time.",
        bookNew: "Book New Consultation",
        doctorSelect: "Select Doctor & Clinic:",
        noDoctorAvailable: "No doctors currently available for booking",
        modeLabel: "Consultation Mode:",
        modeVideo: "📹 Video Call",
        modeVideoSub: "Telehealth",
        modeClinic: "🏥 In-Clinic",
        modeClinicSub: "In-person visit",
        modeFollowup: "📋 Follow-up",
        modeFollowupSub: "Results review",
        dateSelect: "Select Date:",
        notesLabel: "Reason for Visit / Clinical Notes (Optional):",
        notesPlaceholder: "e.g., Post-assessment follow-up, persistent cough, treatment plan review...",
        timeSelect: "Available Time Slots",
        slotsAvailable: "available slots",
        summaryDoctor: "Doctor:",
        summaryDateTime: "Appointment:",
        summaryMode: "Consultation Mode:",
        confirmBookingBtn: "✓ Confirm Appointment Booking",
        myBookedTitle: "My Booked Appointments",
        appointmentWith: "Appointment with: Dr. {doctor}",
        appointmentAt: "Date: {date} at {time}",
        cancelAppointment: "Cancel Appointment",
        rescheduleAppointment: "Reschedule Appointment"
      },
      feedback: {
        title: "Clinical Feedback & Rating",
        centerTitle: "Support Ticketing & Clinical Feedback Center",
        centerSubtitle: "Isolated technical support & ticketing system with strict medical confidentiality and zero PHI leakage.",
        phiProtectedBadge: "PHI Protected",
        tabSubmit: "Submit Ticket",
        tabManagement: "Ticket Management & Table",
        tabFaq: "Help Center & FAQs",
        tabRecovery: "Account Recovery",
        formTitle: "Support Ticket & Feedback Form",
        perspectivePatientBadge: "Patient Feedback",
        submitterRoleLabel: "Ticket Submitter Role:",
        rolePatientBtn: "Patient",
        roleDoctorBtn: "Doctor / Clinician",
        ticketTypeLabel: "Ticket / Inquiry Type:",
        typeTechSupport: "🛠️ Technical Support",
        typeBugReport: "🐞 Bug Report",
        typeInaccurateInfo: "⚠️ Inaccurate Information Report",
        typeFeatureRequest: "💡 Feature Request",
        typeExperienceRating: "⭐ Experience Rating (1-5 Stars)",
        privacyTitle: "Strict Medical Confidentiality Guarantee",
        privacyBody: "Technical support inquiries are processed in complete isolation. Support personnel cannot view your clinical records, SpO2 measurements, or verified prescriptions.",
        inaccurateAlert: "🚨 Clinical Safety Alert: Reports of inaccurate clinical assessments or reports are immediately escalated with top priority to the Clinical Safety Officer for strict review.",
        subjectLabel: "Subject / Inquiry Title:",
        subjectPlaceholder: "Write a brief title for your issue or inquiry...",
        ratingLabel: "Overall Rating (1 to 5 Stars):",
        ratingExcellent: "5 / 5 (Excellent)",
        categoryLabel: "Inquiry / Feedback Category:",
        refLabel: "Related Case or Appointment ID (Optional):",
        refPlaceholder: "e.g., case_123 or appt_456",
        commentLabel: "Technical Query Details:",
        commentPlaceholder: "Describe the issue or technical error clearly along with your device and browser...",
        publicCheckboxLabel: "Share non-clinical rating on the platform feedback wall",
        submitBtn: "Submit Technical Support Ticket",
        recentTitle: "Recent Submissions & Quick Activity",
        mgmtTitle: "Support Tickets Management & Data Table",
        mgmtSubtitle: "Live tracking, fast filters, status updates, and responses with protected medical records.",
        refreshBtn: "Refresh",
        newTicketBtn: "New Ticket",
        kpiTotal: "Total Tickets",
        kpiOpen: "⏳ Open",
        kpiInProgress: "⚙️ In Progress",
        kpiEscalated: "🚨 Escalated",
        kpiResolved: "✅ Resolved / Closed",
        filterSearchPlaceholder: "🔍 Search by ticket ID, subject, or user...",
        filterAllStatuses: "All Statuses",
        statusOpen: "⏳ Open",
        statusInProgress: "⚙️ In Progress",
        statusEscalated: "🚨 Escalated",
        statusResolved: "✅ Resolved",
        statusClosed: "🔒 Closed",
        filterAllPriorities: "All Priorities",
        priorityCritical: "🔴 Critical",
        priorityHigh: "🟠 High",
        priorityMedium: "🟡 Medium",
        priorityLow: "🟢 Low",
        filterAllRoles: "All Roles",
        roleMine: "My Tickets",
        rolePatients: "👤 Patients",
        roleDoctors: "🩺 Doctors",
        filterAllTypes: "All Ticket Types",
        faqTitle: "Help Center & Verified FAQs",
        recoveryTitle: "Account Recovery & MFA Support",
        issueLostMfa: "Lost phone / Unable to receive verification code (MFA / OTP)",
        contactTitle: "Direct Support Contact",
        successMsg: "Thank you for your valuable feedback!"
      },
      kpi: {
        dashboardTitle: "Clinical Operations & KPI Dashboard",
        completionRate: "Completion Rate",
        responseTime: "Doctor Response Time",
        reportTurnaround: "Report Turnaround Time",
        crashFreeRate: "Crash-Free Rate",
        uptime: "SLA Uptime"
      },
      audit: {
        title: "Clinical Audit & Security Log",
        subtitle: "Complete trace of all operational events and access to clinical records",
        eventType: "Event Type",
        actor: "Actor",
        timestamp: "Timestamp",
        ipAddress: "IP Address",
        status: "Status",
        details: "Event Details"
      },
      errors: {
        centralErrorTitle: "System Security",
        centralErrorDefault: "We apologize, the requested operation could not be completed.",
        centralErrorHint: "💡 Please try again or check your internet connection.",
        supportRef: "ℹ️ Support Reference",
        permissionDenied: "Permission denied for this operation.",
        networkError: "Unable to connect to the server. Please check your internet connection.",
        invalidCredentials: "Invalid email address or password.",
        rateLimited: "Rate limit exceeded. Please wait a moment before trying again.",
        nationalIdInvalid: "Egyptian National ID must be a valid 14-digit number.",
        unauthorized: "Authentication required for this operation.",
        notFound: "The requested record was not found or has been deleted.",
        serverError: "An unexpected server error occurred. The incident has been logged for review."
      },
      time: {
        now: "Just now",
        minutesAgo: "{count}m ago",
        hoursAgo: "{count}h ago",
        daysAgo: "{count}d ago"
      },
      caseProgress: {
        title: "Clinical Case Progress & Care Trajectory",
        stagesTitle: "Case Progression Stages",
        careTeam: "Responsible Care Team",
        nextAction: "Patient Next Required Action",
        eventsTitle: "Persisted Workflow Events Audit Trail",
        delayTransparency: "Clinical Triage & Review Time Transparency",
        unassigned: "In Triage Queue (Unassigned)",
        awaitingReview: "Under Physician Review",
        infoRequested: "Action Required / Info Requested",
        handedOver: "Handed Over / Transferred",
        approved: "Approved & Certified",
        closed: "Consultation Closed",
        escalated: "Urgent Escalation"
      },
      about: {
        navTitle: "About Us",
        footerLink: "About & Vision",
        tabBtn: "🎯 Vision & Mission",
        modalBtn: "🎯 Vision, Mission & Values",
        eyebrow: "Platform & Purpose",
        heading: "Our Vision, Mission & Core Healthcare Values",
        overview: "Health Vibe AI is a specialized clinical decision-support and proactive respiratory pre-triage platform. Designed around a rigorous Doctor-in-the-Loop model, the system bridges the gap between patients and licensed physicians—streamlining outpatient queues, surfacing objective respiratory vitals, and producing tamper-evident QR-verified reports without autonomous diagnostic claims or compromises on patient confidentiality.",
        visionEyebrow: "Our Future-Proof Clinical Outlook",
        visionTitle: "Our Vision",
        visionText: "To establish an intelligent, proactive digital respiratory care ecosystem that elevates clinical triage speed and diagnostic accuracy, ensuring every patient receives certified physician-reviewed care without administrative delay or safety compromises.",
        missionEyebrow: "Our Technological & Medical Mandate",
        missionTitle: "Our Mission",
        missionText: "To empower patients and medical clinics with advanced clinical decision-support software for respiratory symptom intake, automated risk triage, and seamless verification by licensed physicians—while strictly safeguarding patient privacy, data integrity, and evidence-based safety guardrails.",
        usersTitle: "Who Health Vibe AI Serves",
        usersSubtitle: "A unified, role-segregated healthcare platform tailored for each stakeholder in respiratory health:",
        userPatientsTitle: "Patients & Individuals",
        userPatientsDesc: "Structured symptom intake, verified oxygen saturation (SpO2) logging, longitudinal clinical records, transparent consent, and real-time alerts upon critical hypoxemia.",
        userDoctorsTitle: "Pulmonologists & Physicians",
        userDoctorsDesc: "Prioritized clinical triage queue, one-click review and certification, longitudinal case comparisons, clinical notes, and seamless patient follow-up.",
        userClinicsTitle: "Clinics & Medical Centers",
        userClinicsDesc: "Multi-branch operational coordination, physician credentialing governance, appointment scheduling, SLA compliance dashboards, and enterprise-grade audit logging.",
        valuesTitle: "Our Core Clinical Values",
        valuesSubtitle: "The foundational principles guiding every algorithm, interface, and workflow in the platform:",
        val1Title: "Doctor-in-the-Loop Oversight",
        val1Desc: "No clinical diagnosis or prescription is ever issued autonomously. The AI acts strictly as an assistive triage aid; certified human physicians remain the sole clinical authority.",
        val2Title: "Clinical Safety & Emergency First",
        val2Desc: "Instant detection of severe hypoxemia (<90% SpO2) and acute red-flag symptoms, providing unmissable emergency guidance to call ambulance (123 / ER) immediately.",
        val3Title: "Zero-Trust Privacy & Compliance",
        val3Desc: "Strict adherence to HIPAA and GDPR healthcare data standards, end-to-end data encryption, immutable audit trails, and data minimization across all operations.",
        val4Title: "Transparency & QR Verification",
        val4Desc: "Clear distinction between preliminary triage rules and licensed doctor certification, backed by tamper-evident QR verification for every approved report.",
        val5Title: "Clinical Workflow Efficiency",
        val5Desc: "Eliminating documentation burnout, reducing outpatient no-show rates, and allowing physicians to dedicate their focus to direct, empathetic patient examination."
      },
      landing: {
        brandTagline: "AI-supported healthcare reviewed by doctors",
        navWorkflow: "Workflow",
        navAccounts: "Accounts",
        navSafety: "Safety",
        navClinics: "🏥 For Clinics",
        navPitch: "📽️ Pitch Deck",
        backToApp: "App Dashboard",
        signIn: "Sign in",
        getStarted: "Get started",
        heroEyebrow: "First Respiratory Assessment Unit",
        heroTitle: "Digital healthcare connecting patients with doctors before any final result",
        heroDesc: "Health Vibe AI unites clinical evaluation, physician review, verified reports, scheduling, and medical records into one seamless platform built for individuals and clinics.",
        heroStartBtn: "Get Started",
        heroPreviewBtn: "Preview Experience",
        trustNoAutoDx: "AI does not make independent diagnoses",
        trustDoctorReview: "Mandatory physician review",
        trustSecurity: "Enterprise clinical security",
        previewBadge: "🧪 Demo Data",
        previewAccount: "New patient account",
        previewStatus: "In Review",
        previewTitle: "Respiratory Assessment",
        previewSummary: "Oxygen 95% (Demo Data) - Moderate cough - 3 days",
        previewRiskLabel: "Risk Assessment",
        previewRiskVal: "Moderate (Demo)",
        previewDoctorLabel: "Doctor Review",
        previewDoctorVal: "Pending",
        previewReportLabel: "Report",
        previewReportVal: "Locked until approval",
        floatRuleTitle: "Guidance",
        floatRuleDesc: "Initial estimate for doctor review only",
        floatVerifiedTitle: "Verified",
        floatVerifiedDesc: "Physician Approval",
        workflowEyebrow: "Workflow",
        workflowTitle: "A Clear Pathway From Data to Certified Report",
        wf1Title: "Patient Data",
        wf1Desc: "Symptoms, vitals, medical history, and transparent privacy consent.",
        wf2Title: "AI Analysis",
        wf2Desc: "Initial priority sorting to help your doctor review cases faster.",
        wf3Title: "Doctor Review",
        wf3Desc: "Licensed physician approves, rejects, or requests supplementary follow-up.",
        wf4Title: "Certified Report",
        wf4Desc: "Validated results, medical recommendations, and safety alerts recorded securely.",
        rolesEyebrow: "Accounts",
        rolesTitle: "Dedicated Portals for Patients, Doctors, and Admins",
        rolesDesc: "A unified interface featuring email and Google authentication, automated role routing, and zero overlap between patient, physician, and administrative workflows.",
        rolePatientTitle: "Patient",
        rolePatientDesc: "Assessments, certified reports, and appointment management",
        roleDoctorTitle: "Doctor",
        roleDoctorDesc: "Clinical review queue, approval controls, and patient notes",
        roleAdminTitle: "Admin",
        roleAdminDesc: "User verification, physician credentialing, branches, and AI metrics",
        safetyEyebrow: "Safety First",
        safetyTitle: "Zero Final Results Without Physician Verification",
        safetyDesc: "Our platform clearly differentiates between pending, certified, and urgent cases, displaying clinical advisories prominently rather than burying them in terms.",
        safetyCta: "Create Account",
        clinicsPill: "🏥 For Doctors & Medical Centers",
        clinicsTitle: "Running a clinic or specialized pulmonology center?",
        clinicsDesc: "Discover Health Vibe AI for clinics: proactive clinical triage, QR-verified medical reports, automated WhatsApp scheduling, and expanded clinic capacity.",
        clinicsExploreBtn: "Explore Clinic Solutions",
        clinicsCalcBtn: "Calculate Clinic ROI",
        footerCopyright: "Health Vibe AI © 2026. Clinical AI-assisted respiratory healthcare platform.",
        footerClinics: "🏥 Clinics Portal",
        footerPitch: "📽️ Pitch Deck",
        footerPrivacy: "🔒 Privacy Policy",
        footerTerms: "📜 Terms of Service",
        footerDisclaimer: "🚨 Medical Disclaimer"
      },
      hints: {
        sidebarAria: "Application navigation",
        closeAlertAria: "Close alert",
        closeModalAria: "Close dialog",
        closeFeedbackAria: "Close feedback dialog",
        closeVerifyAria: "Close verification dialog",
        copyIdTitle: "Click to copy ID",
        backendReplicasActive: "3 Active Replicas",
        mlReplicasActive: "2 Active Replicas",
        govsActive27: "27 Active",
        activeConsent: "Active Consent",
        sessionsTitle: "Account Security & Active Sessions",
        sessionsDesc: "Monitor active devices, update credentials with re-authentication, and sign out from all devices reliably.",
        sessionsRefresh: "🔄 Refresh Sessions",
        sessionsRevokeAll: "🛑 Sign Out All Devices",
        sessionsEmpty: "Click \"Refresh Sessions\" to view devices connected to your account.",
        oxygenAria: "Oxygen saturation percentage",
        tempAria: "Temperature",
        tempPlaceholder: "37.0 °C or unknown",
        respRateAria: "Respiratory rate per minute",
        respRatePlaceholder: "e.g., 18",
        durationAria: "Symptom duration",
        medsLabel: "Current Medications (Optional)",
        medsAria: "Current medications",
        medsPlaceholder: "Enter current medications or leave blank if none",
        notesLabel: "Additional Notes (Optional)",
        notesAria: "Additional notes",
        notesPlaceholder: "Any extra details you would like to share",
        safetyNote: "No final result will be shown before a physician reviews your case.",
        consentDocumented: "Medical consent and privacy policy documented",
        reviewTermsBtn: "Review Full Terms",
        faqCertifiedBadge: "Clinically Verified",
        faqSearchPlaceholder: "Search FAQs or enter a keyword (e.g., oxygen, appointment, report, privacy)...",
        faqAll: "All",
        faqClinical: "Smart Assessment",
        faqPrivacy: "Privacy & Security",
        faqAppointments: "Appointments & Review",
        faqSafety: "Clinical Safety",
        recoveryBadge: "Identity Security Desk",
        recoveryIdLabel: "Registered Email or Phone",
        recoveryIdPlaceholder: "name@example.com or 01XXXXXXXXX",
        recoveryIssueLabel: "Issue Type",
        recoveryLocked: "Account locked after failed login attempts",
        recoveryLostEmail: "Lost access to registered email",
        recoveryOther: "Other account access issue",
        recoveryContactLabel: "Alternative Contact (Verified Phone or Email)",
        recoveryExplainLabel: "Additional Details to Verify Ownership",
        recoveryExplainPlaceholder: "Share any details that help us verify your identity safely...",
        recoverySubmit: "🔑 Submit Account Recovery Request",
        contactBadge: "24/7 Support",
        contactNameLabel: "Full Name",
        contactNamePlaceholder: "Full name",
        contactEmailLabel: "Reply Email",
        contactSubjectLabel: "Subject",
        contactSubjectPlaceholder: "Inquiry subject...",
        contactMsgLabel: "Message Details",
        contactMsgPlaceholder: "Describe your inquiry in detail...",
        contactSubmit: "✉️ Send Inquiry to Support",
        assistantTitle: "Guided Medical Assistant",
        assistantNotDxBadge: "Not a Diagnosis",
        assistantClearTitle: "Clear chat history",
        assistantClearBtn: "🗑️ Clear History",
        assistantRetention: "🕒 Retention policy: Conversations are retained for 30 days under medical data governance rules.",
        assistantWelcome: "I can explain your report, clarify medical terms, or help you prepare questions for your doctor. For emergencies, seek urgent care immediately.",
        assistantInputPlaceholder: "Ask about your certified report here...",
        assistantSendBtn: "Send",
        assistantGuardrailsTitle: "Assistant Safety Guardrails",
        feedbackModalPlaceholder: "Write your feedback and experience here...",
        ticketResponsePlaceholder: "Write the support response or instructions for the user...",
        deleteConfirmPlaceholder: "Type DELETE here to confirm",
        deletePasswordPlaceholder: "Current password"
      }
    }
  };


  /**
   * Safe getter for nested objects by dot-notation path
   */
  function getNestedValue(obj, path) {
    if (!obj || typeof obj !== "object" || !path) return undefined;
    const parts = path.split(".");
    let current = obj;
    for (let i = 0; i < parts.length; i++) {
      if (current === null || current === undefined) return undefined;
      current = current[parts[i]];
    }
    return current;
  }

  /**
   * Interpolate parameters into string: "Hello, {name}!" -> "Hello, Ahmed!"
   */
  function interpolate(text, params) {
    if (!text || typeof text !== "string" || !params || typeof params !== "object") {
      return text;
    }
    return text.replace(/\{(\w+)\}/g, (match, key) => {
      return Object.prototype.hasOwnProperty.call(params, key) ? params[key] : match;
    });
  }

  /**
   * Core I18n Engine Class
   */
  class I18nEngine {
    constructor(options = {}) {
      this.defaultLanguage = options.defaultLanguage || DEFAULT_LANGUAGE;
      this.supportedLanguages = options.supportedLanguages || SUPPORTED_LANGUAGES;
      this.catalog = translations;
      this.listeners = [];

      // Determine initial language
      let initialLang = this.defaultLanguage;
      try {
        if (typeof localStorage !== "undefined") {
          const stored = localStorage.getItem(STORAGE_KEY);
          if (stored && this.supportedLanguages.includes(stored)) {
            initialLang = stored;
          }
        }
      } catch (e) { }

      this.currentLanguage = initialLang;
    }

    getLanguage() {
      return this.currentLanguage;
    }

    getDirection(lang = this.currentLanguage) {
      return lang === "ar" ? "rtl" : "ltr";
    }

    /**
     * Translates a structured key with optional interpolation params and fallback.
     * Also checks flat legacy mappings for complete backward compatibility.
     */
    t(key, params = null, fallback = "") {
      if (!key) return "";

      const lang = this.currentLanguage;

      // 1. Try structured catalog lookup in current language
      let result = getNestedValue(this.catalog[lang], key);

      // 2. Try structured catalog lookup in fallback language (en or ar)
      if (result === undefined && lang !== this.defaultLanguage) {
        result = getNestedValue(this.catalog[this.defaultLanguage], key);
      }

      // 3. Fallback to legacy window.uiText or window.enToAr if available
      if (result === undefined && typeof window !== "undefined") {
        const trimmed = typeof key === "string" ? key.trim() : key;
        if (lang === "en" && window.uiText && window.uiText[trimmed]) {
          result = window.uiText[trimmed];
        } else if (lang === "ar" && window.enToAr && window.enToAr[trimmed]) {
          result = window.enToAr[trimmed];
        }
      }

      // 4. Fallback value or original key
      if (result === undefined) {
        result = (fallback !== "" && fallback !== undefined) ? fallback : key;
      }

      // 5. Parameter interpolation
      return interpolate(String(result), params);
    }

    /**
     * Formats a date object or ISO string in the active locale.
     */
    formatDate(date, options = { dateStyle: "medium" }) {
      if (!date) return "";
      const d = date instanceof Date ? date : (date.toDate ? date.toDate() : new Date(date));
      if (isNaN(d.getTime())) return String(date);
      const locale = this.currentLanguage === "ar" ? "ar-EG" : "en-US";
      try {
        return new Intl.DateTimeFormat(locale, options).format(d);
      } catch (e) {
        return d.toLocaleDateString();
      }
    }

    /**
     * Formats a time in the active locale.
     */
    formatTime(date, options = { timeStyle: "short" }) {
      if (!date) return "";
      const d = date instanceof Date ? date : (date.toDate ? date.toDate() : new Date(date));
      if (isNaN(d.getTime())) return String(date);
      const locale = this.currentLanguage === "ar" ? "ar-EG" : "en-US";
      try {
        return new Intl.DateTimeFormat(locale, options).format(d);
      } catch (e) {
        return d.toLocaleTimeString();
      }
    }

    /**
     * Formats full date and time in the active locale.
     */
    formatDateTime(date, options = { dateStyle: "medium", timeStyle: "short" }) {
      if (!date) return "";
      const d = date instanceof Date ? date : (date.toDate ? date.toDate() : new Date(date));
      if (isNaN(d.getTime())) return String(date);
      const locale = this.currentLanguage === "ar" ? "ar-EG" : "en-US";
      try {
        return new Intl.DateTimeFormat(locale, options).format(d);
      } catch (e) {
        return `${d.toLocaleDateString()} ${d.toLocaleTimeString()}`;
      }
    }

    /**
     * Formats a number with commas and standard locale-aware numerals.
     */
    formatNumber(num, options = {}) {
      if (num === null || num === undefined || num === "" || isNaN(Number(num))) return String(num ?? "");
      const locale = this.currentLanguage === "ar" ? "ar-EG" : "en-US";
      try {
        return new Intl.NumberFormat(locale, options).format(Number(num));
      } catch (e) {
        return String(num);
      }
    }

    /**
     * Formats a percentage value (e.g., 95 -> "95%" or "%95" / "٩٥٪")
     */
    formatPercent(num) {
      if (num === null || num === undefined || num === "" || isNaN(Number(num))) return String(num ?? "");
      const formatted = this.formatNumber(num);
      return this.currentLanguage === "ar" ? `%${formatted}` : `${formatted}%`;
    }

    /**
     * Sets the active language, updates document attributes (single source of truth for lang/dir),
     * optionally persists to storage, triggers declarative DOM updates, and notifies listeners.
     */
    setLanguage(lang, updateDOM = true, options = {}) {
      if (!this.supportedLanguages.includes(lang)) {
        console.warn(`[i18n] Language '${lang}' not supported. Using '${this.defaultLanguage}'.`);
        lang = this.defaultLanguage;
      }

      const persist = !options || options.persist !== false;
      const prevLang = this.currentLanguage;
      this.currentLanguage = lang;

      if (persist) {
        try {
          if (typeof localStorage !== "undefined") {
            localStorage.setItem(STORAGE_KEY, lang);
          }
        } catch (e) { }
      }

      // Single source of truth for HTML root lang and dir attributes
      if (typeof document !== "undefined" && document.documentElement) {
        document.documentElement.lang = lang;
        document.documentElement.dir = this.getDirection(lang);
      }

      // Translate DOM declaratively if requested
      if (updateDOM && typeof document !== "undefined") {
        this.translateDOM(document);
      }

      // Dispatch custom DOM event
      if (typeof document !== "undefined" && typeof document.dispatchEvent === "function") {
        try {
          const event = new CustomEvent("hv:languageChanged", {
            detail: {
              language: lang,
              direction: this.getDirection(lang),
              previousLanguage: prevLang
            }
          });
          document.dispatchEvent(event);
        } catch (e) { }
      }

      // Notify registered subscribers
      this.listeners.forEach((fn) => {
        try {
          fn(lang, prevLang);
        } catch (err) {
          console.error("[i18n] Listener error:", err);
        }
      });

      return lang;
    }

    /**
     * Subscribe to language change events.
     */
    onLanguageChange(callback) {
      if (typeof callback === "function") {
        this.listeners.push(callback);
      }
      return () => {
        this.listeners = this.listeners.filter((fn) => fn !== callback);
      };
    }

    /**
     * Register additional translations dynamically into a namespace.
     */
    registerTranslations(lang, namespace, strings) {
      if (!this.catalog[lang]) {
        this.catalog[lang] = {};
      }
      if (namespace) {
        this.catalog[lang][namespace] = {
          ...(this.catalog[lang][namespace] || {}),
          ...strings
        };
      } else {
        this.catalog[lang] = {
          ...this.catalog[lang],
          ...strings
        };
      }
    }

    /**
     * Declarative DOM Translator:
     * Fast, targeted scan of elements bearing data-i18n attributes.
     * Strictly preserves user-typed input field values.
     */
    translateDOM(root = document) {
      if (!root || typeof root.querySelectorAll !== "function") return;

      const parseParams = (el) => {
        const raw = el.getAttribute("data-i18n-params");
        if (!raw) return null;
        try {
          return JSON.parse(raw);
        } catch (e) {
          return null;
        }
      };

      // 1. Text content
      const textEls = root.querySelectorAll("[data-i18n]");
      for (let i = 0; i < textEls.length; i++) {
        const el = textEls[i];
        const key = el.getAttribute("data-i18n");
        if (key) {
          const params = parseParams(el);
          el.textContent = this.t(key, params);
        }
      }

      // 2. Safe HTML markup
      const htmlEls = root.querySelectorAll("[data-i18n-html]");
      for (let i = 0; i < htmlEls.length; i++) {
        const el = htmlEls[i];
        const key = el.getAttribute("data-i18n-html");
        if (key) {
          const params = parseParams(el);
          el.innerHTML = this.t(key, params);
        }
      }

      // 3. Placeholders (Preserves input value!)
      const placeholderEls = root.querySelectorAll("[data-i18n-placeholder]");
      for (let i = 0; i < placeholderEls.length; i++) {
        const el = placeholderEls[i];
        const key = el.getAttribute("data-i18n-placeholder");
        if (key) {
          const params = parseParams(el);
          el.placeholder = this.t(key, params);
        }
      }

      // 4. Tooltip / Titles
      const titleEls = root.querySelectorAll("[data-i18n-title]");
      for (let i = 0; i < titleEls.length; i++) {
        const el = titleEls[i];
        const key = el.getAttribute("data-i18n-title");
        if (key) {
          const params = parseParams(el);
          el.title = this.t(key, params);
        }
      }

      // 5. Accessibility Aria Labels
      const ariaEls = root.querySelectorAll("[data-i18n-aria]");
      for (let i = 0; i < ariaEls.length; i++) {
        const el = ariaEls[i];
        const key = el.getAttribute("data-i18n-aria");
        if (key) {
          const params = parseParams(el);
          el.setAttribute("aria-label", this.t(key, params));
        }
      }

      // 6. Values (explicitly tagged with [data-i18n-value])
      const valueEls = root.querySelectorAll("[data-i18n-value]");
      for (let i = 0; i < valueEls.length; i++) {
        const el = valueEls[i];
        const key = el.getAttribute("data-i18n-value");
        if (key) {
          const params = parseParams(el);
          el.value = this.t(key, params);
        }
      }
    }
  }

  // Singleton instance
  const defaultI18n = new I18nEngine();

  // Export to browser window
  if (typeof window !== "undefined") {
    window.I18nEngine = I18nEngine;
    window.i18n = defaultI18n;
    window.t = function (key, params, fallback) {
      return defaultI18n.t(key, params, fallback);
    };
  }

  // Export to CommonJS / Node.js for automated testing
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      I18nEngine,
      translations,
      defaultI18n
    };
  }

})(typeof window !== "undefined" ? window : globalThis);
