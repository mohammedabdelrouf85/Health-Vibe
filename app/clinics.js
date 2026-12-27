    // Current clinic page language state (ar / en)
    let currentClinicLang = "ar";

    const clinicTranslations = {
      ar: {
        announcementBadge: "✨ إطلاق حصري لعام 2026",
        announcementText: "ابدأ مع Health Vibe AI في عيادتك — احصل على باقة التشغيل التجريبي الرسمية (عيادة واحدة • 3 أطباء • 30 يوماً مجاناً).",
        navRoleBadge: "بوابة العيادات والمراكز",
        navFeatures: "المميزات السريرية",
        navWorkflow: "مسار العمل",
        navCalculator: "حاسبة الإنتاجية",
        navPricing: "الباقات والاشتراكات",
        navFaq: "الأسئلة الشائعة",
        navPatientApp: "← تطبيق المريض",
        navIndependentDoctors: "🩺 بوابة الطبيب المستقل",
        independentDoctorEyebrow: "🩺 للأطباء أصحاب الممارسة الفردية",
        independentDoctorTitle: "تعمل بشكل مستقل؟ راجع حالات مرضاك من مساحة الطبيب",
        independentDoctorCopy: "قدّم طلب توثيق حسابك الطبي. بعد مراجعة بياناتك واعتمادها، يمكنك مراجعة الحالات المسندة إليك وإصدار تقاريرك الطبية.",
        independentDoctorCta: "اكتشف بوابة الطبيب ←",
        navBookDemoText: "طلب ديمو تجريبي",
        heroEyebrow: "نظام الفرز والتشغيل السريري الذكي للأطباء والعيادات",
        heroHeadline: 'حوّل عيادتك إلى مركز رعاية تنفسية ذكي متصل <span class="highlight-text">على مدار الساعة</span>',
        heroSubtitle: "منظومة سحابية متقدمة لعيادات الأمراض الصدرية والباطنة والمراكز التخصصية: فرز سريري بالذكاء الاصطناعي لحالات ضيق التنفس، إصدار تقارير طبية يعتمدها الطبيب، بوت تذكير ومتابعة عبر الواتساب، ومضاعفة قدرتك الاستيعابية دون زيادة الأعباء الورقية.",
        heroPrimaryCtaText: "احجز عرضاً تقديمياً مخصصاً (Live Demo)",
        heroSecondaryCtaText: "احسب العائد لعيادتك",
        metric1Val: "3",
        metric1Label: "مستويات أولوية: حرج، مستعجل، روتيني",
        metric2Val: "100%",
        metric2Label: "من التقارير النهائية تمر على اعتماد الطبيب",
        metric3Val: "2",
        metric3Label: "لغتان: العربية والإنجليزية",
        metric4Val: "30",
        metric4Label: "يوماً تجربة مجانية للعيادة",
        simLiveQueueTitle: "قائمة الفرز والمراجعة السريرية المباشرة",
        simClinicBadge: "مثال توضيحي — بيانات غير حقيقية",
        simCase1Name: "محمود سعيد (58 سنة)",
        simCase1Badge: "🚨 حرج (SpO2 84% • هبوط حاد)",
        simCase1Desc: "نقص أكسجين حاد مع تفاقم سدّة رئوية (Severe COPD Flare) — تم تفعيل بروتوكول الإسعاف وتنبيه الطوارئ",
        simCase1Action: "مراجعة فورية",
        simCase2Name: "سارة فهمي (34 سنة)",
        simCase2Badge: "⚠️ مستعجل (SpO2 92% • أزمة ربو)",
        simCase2Desc: "أزمة ربو شعبي حادة متوسطة وسعال مستمر منذ 3 أيام — بانتظار توقيع د. منى القاضي (استشاري الصدر)",
        simCase2Action: "اعتماد التقرير",
        simCase3Name: "أحمد عبد الرحمن (42 سنة)",
        simCase3Badge: "✓ استقرار (SpO2 98% • كشف دوري)",
        simCase3Desc: "متابعة دورية لالتهاب شعبي متعافٍ، وظائف الرئة مستقرة — تم إرسال التقرير برمز QR عبر الواتساب",
        simCase3Status: "معتمد ✓",
        simAuditBadge: "🔒 تقارير يمكن التحقق منها برمز QR",
        simComplianceBadge: "اعتماد الطبيب إلزامي",
        evidenceStatusNote: "نموذج الفرز في Health Vibe AI أداة مساعدة للطبيب. نتائجه الحالية على بيانات صناعية فقط، ولم يُعتمد سريرياً على مرضى حقيقيين بعد.",
        compEyebrow: "المقارنة السريرية والتشغيلية",
        compTitle: "لماذا تحتاج عيادتك إلى الانتقال لمنظومة الفرز الرقمي؟",
        compDesc: "تتعامل العيادات التقليدية مع ضغط الحالات اليومية بأساليب ورقية ويدوية تستهلك وقت الطبيب وتؤخر اكتشاف الحالات الحرجة. إليك كيف يُحدث Health Vibe AI الفارق.",
        legacyCardTitle: "الروتين التقليدي في العيادات",
        compLegacy1Title: "تكدس المرضى في صالة الانتظار:",
        compLegacy1Desc: "اختلاط الحالات التنفسية المعدية وارتفاع خطر نقل العدوى دون فرز أولي لقياس الأكسجين.",
        compLegacy2Title: "تأخر اكتشاف نقص الأكسجين الحاد الصامت:",
        compLegacy2Desc: "لا يُكتشف تدني تشبع الأكسجين (Silent Hypoxia) إلا لحظة دخول المريض غرفة الكشف بعد فوات الأوان.",
        compLegacy3Title: "ضياع جزء من وقت الطبيب في التوثيق:",
        compLegacy3Desc: "تفريغ بيانات الأعراض وتكرار الأسئلة الورقية يدوياً بدلاً من التفرغ للتشخيص الدقيق والاستماع للمريض.",
        compLegacy4Title: "التخلف عن المواعيد (No-Show):",
        compLegacy4Desc: "غياب نظام تذكير تفاعلي يترك فترات فارغة في جدول مواعيد العيادة.",
        modernCardTitle: "عيادة Health Vibe AI الذكية",
        compModern1Title: "فرز سريري استباقي قبل دخول المريض:",
        compModern1Desc: "يُدخل المريض قياساته وأعراضه من هاتفه مسبقاً، فتصل للطبيب مرتبة حسب الخطورة السريرية قبل دخوله.",
        compModern2Title: "تنبيه عند نقص الأكسجين وتوجيه للإسعاف:",
        compModern2Desc: "الحالات الحرجة تستقبل إرشادات إسعاف فوري وأرقام الطوارئ (123) لحظياً مع تنبيه فوري لطاقم العيادة.",
        compModern3Title: "اعتماد وتوثيق التقارير الطبية بضغطة زر:",
        compModern3Desc: "قوالب ذكية تملأ التشخيص والتوصيات المعتمدة وتصدر تقريراً يمكن التحقق منه برمز QR.",
        compModern4Title: "بوت واتساب لتأكيد المواعيد والتذكير بها:",
        compModern4Desc: "رسائل تفاعلية ذكية لتأكيد الحجز وتذكير المريض قبل الموعد بـ 24 ساعة لضمان استغلال كامل لطاقة العيادة.",
        pillarsEyebrow: "قدرات المنظومة",
        pillarsTitle: "ستة محاور صُممت خصيصاً لتعزيز أداء عيادتك",
        pillarsDesc: "كل أداة في Health Vibe AI مصممة لتلائم بيئة العمل الحقيقية للأطباء ومراكز الرعاية الصحية التخصصية.",
        p1Title: "فرز تنفسي استباقي (Pre-Visit Triage)",
        p1Desc: "قواعد فرز استرشادية تصنف شدة الحالة (حرج، مستعجل، روتيني) اعتماداً على نسبة SpO2 والأعراض وعوامل الخطورة قبل معاينة الطبيب.",
        p2Title: "تقارير رقمية معتمدة (Digital Reports)",
        p2Desc: "إصدار تقارير طبية باسم العيادة والطبيب الذي اعتمدها ورمز QR للتحقق، مع إمكانية التصدير كـ PDF ومشاركتها مع المريض.",
        p3Title: "بوت الواتساب للمواعيد (WhatsApp Bot)",
        p3Desc: "مساعد ذكي يتيح للمرضى حجز وتأكيد مواعيد الكشف، وتلقي أكواد التفعيل وتذكيرات المتابعة دون إشغال موظفي الاستقبال.",
        p4Title: "إدارة متعددة الصلاحيات (Role-Based Access)",
        p4Desc: "بوابات مستقلة للاستشاريين، الأطباء المقيمين، موظفي الاستقبال، والإدارة، مع عزل مشدد لبيانات كل طبيب وعيادة (Zero-Trust Data Isolation).",
        p5Title: "لوحة مؤشرات الأداء السريري (KPI Dashboard)",
        p5Desc: "رصد فوري لمتوسط زمن الاستجابة، معدل اكتمال الحالات، نسب رضا المرضى، وتحليلات الطاقة الاستيعابية اليومية للعيادة.",
        p6Title: "التوافق مع أنظمة EMR / EHR",
        p6Desc: "واجهات برمجية آمنة (REST APIs) تمكّنك من ربط منظومة الفرز مع برنامج إدارة العيادات أو نظام المستشفى الحالي بسلاسة تامة.",
        calcEyebrow: "حاسبة الإنتاجية والعائد",
        calcTitle: "احسب العائد التشغيلي والمالي المباشر لعيادتك",
        calcDesc: "حرّك المؤشرات لتطابق حجم عيادتك الحقيقي واكتشف حجم الساعات والعوائد الإضافية التي يمكنك تحقيقها شهرياً.",
        sliderDoctorsLabel: "عدد الأطباء والاستشاريين في العيادة",
        sliderPatientsLabel: "متوسط حالات الفحص اليومية لكل طبيب",
        sliderFeeLabel: "متوسط سعر الكشف أو الاستشارة (جنيه مصري - EGP)",
        calcHoursSavedLabel: "ساعات توثيق وفرز يتم توفيرها شهرياً للعيادة",
        calcRevenueGainLabel: "عائد شهري إضافي متوقع بالجنيه المصري (من استرداد المواعيد المهدرة)",
        calcTriageSpeed: "3x أسرع",
        calcTriageSpeedLabel: "سرعة إصدار وتوثيق التقارير الطبية المعتمدة",
        calcCtaBtn: "ابدأ بتطبيق المنظومة في عيادتك الآن",
        calcNote: "💡 أرقام تقديرية للتوضيح وليست نتائج مقاسة: تفترض توفير 10 دقائق لكل حالة، واسترداد جزء من المواعيد المهدرة.",
        calcHoursSaved: "455 ساعة",
        calcRevenueGain: "+54,800 ج.م",
        calcBreakdownDetails: "مبني على 2,730 كشف شهرياً واسترداد ~137 موعد كان سيتخلف عنه المريض بقيمة 54,800 ج.م شهرياً.",
        pricingEyebrow: "باقات العيادات",
        pricingTitle: "خطط اشتراك مرنة تناسب العيادات الفردية والمراكز الكبرى",
        pricingDesc: "جميع الباقات تتضمن فترة تجريبية مجانية لمدة 30 يوماً بدون أي التزام مسبق.",
        pilotBadge: "باقة التشغيل التجريبي المعتمدة (Pilot Package)",
        pilotTitle: 'باقة الانطلاق للعيادات: <span style="color: #2dd4bf;">عيادة واحدة • 3 أطباء • 30 يوماً مجاناً</span>',
        pilotDesc: "ابدأ بتطبيق منظومة الذكاء الاصطناعي السريري في عيادتك دون أي مخاطرة مالية. تمنحك هذه الباقة وصولاً كاملاً لـ 3 أطباء واستشاريين لمدة 30 يوماً مع تدريب كامل لفريقك ودعم فني مخصص.",
        pilotSpec1: "عيادة واحدة / فرع رئيسي (1 Clinic)",
        pilotSpec2: "حتى 3 أطباء واستشاريين (3 Doctors)",
        pilotSpec3: "30 يوماً تشغيل سريري كامل (30 Days)",
        pilotSpec4: "فرز ذكي + تقارير QR + واتساب بوت",
        pilotSpec5: "بدون بطاقة بنكية وبدون التزام مسبق",
        pilotCurrency: "جنيه",
        pilotCostNote: "فترة تجريبية مجانية 100%",
        btnSelectPilotText: "تفعيل باقة الـ Pilot لعيادتي",
        tier1Name: "العيادة الفردية (Solo)",
        tier1Desc: "مثالية لعيادات الاستشاري الفردية لترتيب الحالات وحفظ السجلات السريرية.",
        tier1Period: "جنيه / شهرياً",
        tier1F1: "حساب طبيب معتمد واحد (1 Doctor Seat)",
        tier1F2: "حتى 200 فحص وتقييم تنفسي شهرياً",
        tier1F3: "تقارير طبية رقمية معتمدة برمز QR",
        tier1F4: "دعم فني وتدريب على النظام",
        tier1Btn: "اختيار باقة العيادة",
        tier2PopularBadge: "الأكثر طلباً للعيادات التخصصية",
        tier2Name: "المركز الطبي التخصصي (Clinic Center)",
        tier2Desc: "للمراكز والعيادات المجمعة ذات الحجم المتوسط والعيادات الاستشارية.",
        tier2Period: "جنيه / شهرياً",
        tier2F1: "حتى 5 أطباء واستشاريين + طاقم استقبال غير محدود",
        tier2F2: "فحوصات وتقييمات تنفسية غير محدودة",
        tier2F3: "تكامل بوت الواتساب الآلي لتأكيد المواعيد والأكواد",
        tier2F4: "وضع شعار وبيانات العيادة الرسمية على كافة التقارير",
        tier2F5: "لوحة مؤشرات الأداء السريري والتشغيلي (KPIs)",
        tier2Btn: "ابدأ تجربة الـ 30 يوماً مجاناً",
        tier3Name: "مجمع العيادات والمستشفيات (Enterprise)",
        tier3Desc: "لشبكات العيادات الكبرى والمستشفيات الخاصة الراغبة في تكامل كامل.",
        tier3Period: "حسب الفروع",
        tier3F1: "عدد أطباء وفروع غير محدود",
        tier3F2: "ربط وتكامل مخصص مع أنظمة HIS / EHR للعيادات",
        tier3F3: "نشر سحابي خاص أو محلي (Private Cloud / On-Premise)",
        tier3F4: "مدير حساب ودعم فني بشروط خدمة تُحدد في العقد",
        tier3Btn: "تواصل مع قسم المبيعات السريرية",
        formEyebrow: "ابدأ التحول الرقمي",
        formTitle: "اطلب عرضاً تقديمياً وتجربة مجانية لعيادتك",
        formDesc: "املأ البيانات وسيقوم أخصائي التحول السريري بالتواصل معك هاتفياً أو عبر الواتساب لتجهيز حساب تجريبي كامل لعيادتك.",
        labelPackage: 'الباقة المرغوبة لتشغيل العيادة <span class="req-star" aria-label="مطلوب" title="حقل إلزامي">*</span>',
        labelClinicName: 'اسم العيادة أو المركز الطبي <span class="req-star" aria-label="مطلوب" title="حقل إلزامي">*</span>',
        labelContactName: 'اسم الطبيب أو المدير المسؤول <span class="req-star" aria-label="مطلوب" title="حقل إلزامي">*</span>',
        labelEmail: 'البريد الإلكتروني المهني <span class="req-star" aria-label="مطلوب" title="حقل إلزامي">*</span>',
        labelPhone: 'رقم الهاتف / الواتساب للتواصل <span class="req-star" aria-label="مطلوب" title="حقل إلزامي">*</span>',
        labelSpecialty: "التخصص الطبي الرئيسي",
        labelDoctorCount: "عدد الأطباء في العيادة / المركز",
        labelCity: "المدينة / المحافظة",
        labelLicenseDoc: "أوراق ومستند ترخيص العيادة / السجل التجاري الطبي (اختياري للتحقق السريع)",
        btnUploadLicenseText: "اختر ملف الترخيص (PDF, PNG, JPG)",
        licenseUploadHelp: "الحد الأقصى 10 ميجابايت",
        labelTime: "الوقت المفضل للمكالمة التوضيحية",
        labelNotes: "أي متطلبات أو أنظمة برمجية ترغب في ربطها؟ (اختياري)",
        btnSubmitLeadText: "إرسال طلب العرض التجريبي وبدء الـ 30 يوماً مجاناً",
        leadSuccessTitle: "تم تسجيل طلب انضمام المركز الطبي بنجاح! 🎉",
        leadSuccessMsg: "تم استلام بيانات عيادتك بنجاح وحفظها في قاعدة البيانات المركزية مع إخطار الإدارة الطبية فورياً عبر البريد الإلكتروني. يُرجى الاحتفاظ برقم مرجع الطلب التالي للمتابعة:",
        leadRefLabel: "رقم مرجع الطلب الخاص بمركزك (Tracking Reference):",
        btnCopyLeadRefText: "نسخ رقم الطلب",
        leadSummaryHeader: "ملخص تفاصيل الطلب المسجل:",
        summaryLabelClinic: "المركز / العيادة:",
        summaryLabelContact: "المسؤول:",
        summaryLabelPhone: "الهاتف / واتساب:",
        summaryLabelPackage: "الباقة المختارة:",
        summaryLabelLicense: "وثيقة الترخيص:",
        leadNextSteps: "سيتواصل معك مستشار التحول السريري هاتفياً أو عبر الواتساب خلال أقل من 24 ساعة لتفعيل الباقة التجريبية (1 عيادة • 3 أطباء • 30 يوماً مجاناً) وتجهيز المنظومة السحابية.",
        leadWhatsAppBtnText: "متابعة فورية مع الإدارة عبر الواتساب",
        btnResetLeadForm: "← تقديم طلب لفرع آخر أو عيادة إضافية",
        faqEyebrow: "الأسئلة الشائعة",
        faqTitle: "إجابات عن أكثر الاستفسارات تكراراً من أصحاب العيادات",
        faq1Q: "هل يستبدل نظام الذكاء الاصطناعي قرار وتشخيص الطبيب؟",
        faq1A: "قطعاً لا. محرك القواعد في Health Vibe AI هو أداة فرز سريري استرشادية (Clinical Triage Support) لترتيب أولوية الحالات والتنبيه المبكر فقط. ولا يصدر أي تقرير طبي للمريض دون مراجعة واعتماد صريح من الطبيب البشري المرخص.",
        faq2Q: "كيف يتم تدريب طاقم العيادة والأطباء على استخدام النظام؟",
        faq2A: "فور الاشتراك، يتولى مهندس تدريب سريري معتمد تقديم جلسة تدريبية عملية (عن بُعد أو زيارة مباشرة لمقر المركز) للأطباء وموظفي الاستقبال، مع تزويد العيادة بدليل استخدام مصور ودعم فني مباشر عبر الواتساب.",
        faq3Q: "هل يمكن ربط النظام مع برنامج إدارة العيادة (HIS / EMR) الحالي؟",
        faq3A: "نعم، توفر المنظومة واجهات برمجية قياسية (REST APIs / Webhooks) تتيح المزامنة اللحظية لبيانات المرضى والمواعيد وتقارير الفحص مع أي نظام إداري أو مالي تعتمد عليه عيادتك.",
        faq4Q: "ما مدى أمان وسرية بيانات وملفات مرضى العيادة؟",
        faq4A: "تُنقل البيانات مشفرة عبر HTTPS وتُخزن مشفرة على خوادم Google Cloud خارج مصر، وتحدد صلاحيات الوصول ما يراه كل مريض وطبيب وعيادة. لا تحمل المنصة حالياً شهادة ISO 27001 ولا اعتماد امتثال HIPAA أو GDPR من جهة مستقلة.",
        footerBrand: "Health Vibe AI للعيادات والمراكز",
        footerDesc: "حلول الذكاء الاصطناعي للرعاية السريرية والمراكز الطبية.",
        footerPatientPortal: "بوابة المريض",
        footerFeatures: "المميزات",
        footerPricing: "الباقات",
        footerSafety: "الأمان والخصوصية",
        footerBookDemo: "طلب ديمو تجريبي"
      },
      en: {
        announcementBadge: "✨ 2026 Exclusive Release",
        announcementText: "Start with Health Vibe AI in your clinic — get our Official Clinical Pilot Package (1 Clinic • 3 Doctors • 30 Days Free).",
        navRoleBadge: "Clinics & Medical Centers",
        navFeatures: "Clinical Features",
        navWorkflow: "Workflow",
        navCalculator: "ROI Calculator",
        navPricing: "Plans & Pricing",
        navFaq: "FAQ",
        navPatientApp: "← Patient App",
        navIndependentDoctors: "🩺 Independent doctors",
        independentDoctorEyebrow: "🩺 For independent physicians",
        independentDoctorTitle: "Practicing independently? Review your patients’ cases in your own workspace.",
        independentDoctorCopy: "Apply to verify your physician account. After your credentials are reviewed and approved, you can review cases assigned to you and issue medical reports.",
        independentDoctorCta: "Explore the doctor portal →",
        navBookDemoText: "Book Live Demo",
        heroEyebrow: "Smart Clinical Operating System for Physicians & Clinics",
        heroHeadline: 'Transform your clinic into an AI-augmented <span class="highlight-text">24/7 Clinical Center</span>',
        heroSubtitle: "Advanced clinical operating system for pulmonary, internal medicine, and specialized clinics: pre-visit AI triage, doctor-approved reports, automated WhatsApp patient follow-ups, and amplified capacity without documentation burnout.",
        heroPrimaryCtaText: "Schedule a Live Demo",
        heroSecondaryCtaText: "Calculate Clinic ROI",
        metric1Val: "3",
        metric1Label: "Priority levels: critical, urgent, routine",
        metric2Val: "100%",
        metric2Label: "Of final reports go through physician approval",
        metric3Val: "2",
        metric3Label: "Languages: Arabic and English",
        metric4Val: "30",
        metric4Label: "Days of free clinic trial",
        simLiveQueueTitle: "Live Clinical Triage & Review Queue",
        simClinicBadge: "Illustration only — not real patients",
        simCase1Name: "Mahmoud Saeed (58 yrs)",
        simCase1Badge: "🚨 Critical (SpO2 84% • Hypoxia)",
        simCase1Desc: "Severe hypoxia with acute COPD exacerbation — Emergency respiratory stabilization triggered",
        simCase1Action: "Immediate Review",
        simCase2Name: "Sara Fahmy (34 yrs)",
        simCase2Badge: "⚠️ Urgent (SpO2 92% • Acute Asthma)",
        simCase2Desc: "Moderate acute asthma flare for 3 days, nocturnal wheeze — Awaiting Dr. Mona sign-off",
        simCase2Action: "Approve Report",
        simCase3Name: "Ahmed Abdelrahman (42 yrs)",
        simCase3Badge: "✓ Stable (SpO2 98% • Post-Infection)",
        simCase3Desc: "Routine post-bronchitis follow-up, stable spirometry — Report signed & dispatched via WhatsApp with QR",
        simCase3Status: "Approved ✓",
        simAuditBadge: "🔒 Reports can be verified by QR code",
        simComplianceBadge: "Doctor approval required",
        evidenceStatusNote: "The Health Vibe AI triage model is an aid for doctors. Its results so far are on synthetic data only; it has not yet been clinically validated on real patients.",
        compEyebrow: "Clinical & Operational Comparison",
        compTitle: "Why does your clinic need to transition to Digital Pre-Triage?",
        compDesc: "Traditional clinics handle patient rushes with paper-based methods that consume physician time and delay detecting critical emergencies. Here is how Health Vibe AI makes the difference.",
        legacyCardTitle: "Legacy Outpatient Clinic Routine",
        compLegacy1Title: "Patient Overcrowding in Waiting Areas:",
        compLegacy1Desc: "Mixing contagious respiratory cases and increasing cross-infection risks without pre-triage.",
        compLegacy2Title: "Delayed Detection in Acute Silent Hypoxia:",
        compLegacy2Desc: "Low blood oxygen saturation (<90%) goes unnoticed until patient enters the exam room.",
        compLegacy3Title: "Doctor Time Lost to Routine Paperwork:",
        compLegacy3Desc: "Manual symptom entry and paperwork transcription takes time away from clinical diagnostics.",
        compLegacy4Title: "Appointment No-Shows:",
        compLegacy4Desc: "Absence of automated interactive reminders creates unutilized gaps in daily consultation schedules.",
        modernCardTitle: "Smart Health Vibe AI Clinic",
        compModern1Title: "Proactive Pre-Visit Clinical Triage:",
        compModern1Desc: "Patients submit readings & symptoms from mobile, organized for doctors by clinical urgency.",
        compModern2Title: "Low-Oxygen Alert & Emergency Referral:",
        compModern2Desc: "Critical cases receive instant first-aid guidance and the emergency number (123).",
        compModern3Title: "One-Click Clinical Report Sign-Off:",
        compModern3Desc: "Smart templates populate validated findings & recommendations into official QR-certified reports.",
        compModern4Title: "WhatsApp Bot for Confirmations and Reminders:",
        compModern4Desc: "Automated interactive messaging for booking confirmations and follow-ups.",
        pillarsEyebrow: "Clinical Capabilities",
        pillarsTitle: "Six Core Pillars Built Specifically for Modern Clinics",
        pillarsDesc: "Every capability in Health Vibe AI is designed to fit the real-world workflow of physicians and specialized healthcare centers.",
        p1Title: "Pre-Visit Respiratory Triage",
        p1Desc: "Decision-support rules stratify case acuity (Critical, Urgent, Routine) based on SpO2, symptoms, and risk factors before physician examination.",
        p2Title: "Doctor-Approved Reports",
        p2Desc: "Issue reports with the clinic name, the approving doctor and a QR code for verification, exportable as PDF.",
        p3Title: "Automated WhatsApp Bot",
        p3Desc: "Intelligent assistant enabling patients to book, verify appointments, and receive automated follow-ups without burdening front desk staff.",
        p4Title: "Role-Based Access Control",
        p4Desc: "Dedicated portals for consultants, residents, receptionists, and administrators with strict Zero-Trust patient and clinic data isolation.",
        p5Title: "Clinical KPI Dashboard",
        p5Desc: "Real-time analytics tracking physician turnaround time, case completion rate, patient satisfaction, and daily clinic throughput.",
        p6Title: "EMR / EHR System Interoperability",
        p6Desc: "Secure REST APIs and webhooks allowing effortless two-way synchronization with existing hospital or outpatient management systems.",
        calcEyebrow: "Capacity & ROI Calculator",
        calcTitle: "Calculate Direct Operational and Financial Gains for Your Clinic",
        calcDesc: "Adjust the sliders to match your clinic size and discover hours saved and additional revenue you can generate monthly.",
        sliderDoctorsLabel: "Number of Doctors & Consultants in Clinic",
        sliderPatientsLabel: "Average Daily Patients per Doctor",
        sliderFeeLabel: "Average Consultation Fee (EGP)",
        calcHoursSavedLabel: "Documentation hours saved per month",
        calcRevenueGainLabel: "Projected monthly revenue boost in EGP (recovered no-shows)",
        calcTriageSpeed: "3x Faster",
        calcTriageSpeedLabel: "Faster certified report generation",
        calcCtaBtn: "Deploy Health Vibe AI in Your Clinic Today",
        calcNote: "💡 Illustrative estimates, not measured results: they assume 10 minutes saved per case and some missed appointments recovered.",
        calcHoursSaved: "455 hrs",
        calcRevenueGain: "+54,800 EGP",
        calcBreakdownDetails: "Based on 2,730 monthly visits and ~137 recovered slots worth 54,800 EGP/mo.",
        pricingEyebrow: "Clinic Packages",
        pricingTitle: "Flexible Subscription Plans for Solo Practices and Large Medical Centers",
        pricingDesc: "All packages include a 30-day complimentary pilot evaluation with zero financial commitment.",
        pilotBadge: "Official Clinical Pilot Package",
        pilotTitle: 'Clinic Onboarding Pilot: <span style="color: #2dd4bf;">1 Clinic • 3 Doctors • 30 Days Free</span>',
        pilotDesc: "Deploy clinical AI in your clinic with zero financial risk. Get full, unrestricted access for up to 3 physicians for 30 days, complete with clinical team training and dedicated support.",
        pilotSpec1: "1 Single Clinic / Main Branch",
        pilotSpec2: "Up to 3 Licensed Doctors",
        pilotSpec3: "30 Days Full Clinical Operation",
        pilotSpec4: "AI Triage + QR Reports + WhatsApp Bot",
        pilotSpec5: "No credit card or commitment required",
        pilotCurrency: "EGP",
        pilotCostNote: "100% Free Pilot Evaluation",
        btnSelectPilotText: "Claim 30-Day Pilot Package",
        tier1Name: "Solo Practice",
        tier1Desc: "Ideal for individual consultant clinics organizing appointments and digital case documentation.",
        tier1Period: "EGP / Month",
        tier1F1: "1 Certified Doctor Account (1 Seat)",
        tier1F2: "Up to 200 respiratory assessments monthly",
        tier1F3: "QR-verified certified digital reports",
        tier1F4: "Technical support and system onboarding",
        tier1Btn: "Select Solo Package",
        tier2PopularBadge: "Most Popular for Specialty Clinics",
        tier2Name: "Specialized Medical Center",
        tier2Desc: "For multi-doctor clinics, outpatient group practices, and specialized respiratory centers.",
        tier2Period: "EGP / Month",
        tier2F1: "Up to 5 Physicians + Unlimited Reception Staff",
        tier2F2: "Unlimited monthly assessments and triages",
        tier2F3: "Automated WhatsApp Bot for confirmations",
        tier2F4: "Custom clinic branding and official seal on reports",
        tier2F5: "Real-time clinical KPI & capacity analytics",
        tier2Btn: "Start 30-Day Free Trial",
        tier3Name: "Enterprise / Hospital Network",
        tier3Desc: "For large clinic chains and private medical hospitals requiring full enterprise integration.",
        tier3Period: "Custom by Branches",
        tier3F1: "Unlimited physician seats and branches",
        tier3F2: "Custom bi-directional HIS / EMR integration",
        tier3F3: "Dedicated Private Cloud or On-Premise deployment",
        tier3F4: "Dedicated account manager, with service terms set in the contract",
        tier3Btn: "Contact Clinical Sales",
        formEyebrow: "Begin Digital Transformation",
        formTitle: "Request a Custom Live Demo & Free Trial",
        formDesc: "Submit your details and a clinical transformation specialist will reach out by phone or WhatsApp to configure your customized pilot.",
        labelPackage: 'Desired Clinic Package <span class="req-star" aria-label="Required" title="Required Field">*</span>',
        labelClinicName: 'Clinic or Medical Center Name <span class="req-star" aria-label="Required" title="Required Field">*</span>',
        labelContactName: 'Attending Doctor / Director Name <span class="req-star" aria-label="Required" title="Required Field">*</span>',
        labelEmail: 'Professional Email <span class="req-star" aria-label="Required" title="Required Field">*</span>',
        labelPhone: 'Phone / WhatsApp Contact <span class="req-star" aria-label="Required" title="Required Field">*</span>',
        labelSpecialty: "Primary Clinical Specialty",
        labelDoctorCount: "Number of Physicians in Clinic",
        labelCity: "City / Governorate",
        labelLicenseDoc: "Clinic Medical License / Commercial Registration (Optional for fast verification)",
        btnUploadLicenseText: "Choose License Document (PDF, PNG, JPG)",
        licenseUploadHelp: "Max 10MB",
        labelTime: "Preferred Consultation Call Window",
        labelNotes: "Software integrations or specific clinical requirements? (Optional)",
        btnSubmitLeadText: "Submit Demo Request & Start 30 Days Free",
        leadSuccessTitle: "Clinic Onboarding Request Registered Successfully! 🎉",
        leadSuccessMsg: "Your clinic details have been recorded in the central database, and an instant notification has been dispatched to the medical administration. Please retain your tracking reference below:",
        leadRefLabel: "Your Clinic Tracking Reference ID:",
        btnCopyLeadRefText: "Copy Reference ID",
        leadSummaryHeader: "Registered Request Summary:",
        summaryLabelClinic: "Clinic / Center:",
        summaryLabelContact: "Contact Person:",
        summaryLabelPhone: "Phone / WhatsApp:",
        summaryLabelPackage: "Selected Package:",
        summaryLabelLicense: "License Document:",
        leadNextSteps: "A clinical transformation specialist will contact you via phone or WhatsApp within 24 hours to activate your trial package (1 Clinic • 3 Doctors • 30 Days Free) and configure your cloud instance.",
        leadWhatsAppBtnText: "Instant WhatsApp Follow-up with Admin",
        btnResetLeadForm: "← Submit request for another branch",
        faqEyebrow: "Frequently Asked Questions",
        faqTitle: "Answers to Common Questions from Clinic Directors",
        faq1Q: "Does the AI system replace physician diagnoses and judgment?",
        faq1A: "Absolutely not. The AI rule engine in Health Vibe AI serves strictly as indicative clinical decision support (Clinical Triage Support) to prioritize queues. No final medical report is delivered without explicit human sign-off from a licensed doctor.",
        faq2Q: "How is clinic staff trained on the system?",
        faq2A: "Upon registration, a certified clinical workflow specialist conducts a hands-on training session (remote or in-person) for doctors and reception staff, backed by step-by-step visual documentation and priority WhatsApp support.",
        faq3Q: "Can the system integrate with our existing clinic management (HIS / EMR) software?",
        faq3A: "Yes, the platform offers standard REST APIs and Webhooks to synchronize patient demographics, queue entries, and verified clinical reports with any existing administrative or billing system.",
        faq4Q: "How secure is patient clinical data?",
        faq4A: "Data is sent over HTTPS and stored encrypted on Google Cloud servers outside Egypt, and access rules limit what each patient, doctor and clinic can see. The platform does not currently hold ISO 27001 certification or an independent HIPAA or GDPR attestation.",
        footerBrand: "Health Vibe AI for Clinics",
        footerDesc: "Clinical AI solutions for modern outpatient practices and healthcare centers.",
        footerPatientPortal: "Patient App",
        footerFeatures: "Features",
        footerPricing: "Plans",
        footerSafety: "Security & Privacy",
        footerBookDemo: "Book Live Demo"
      }
    };

    function toggleClinicLang() {
      const nextLang = currentClinicLang === "ar" ? "en" : "ar";
      applyClinicLang(nextLang);
    }

    function applyClinicLang(lang) {
      currentClinicLang = lang;
      
      // Save preference to localStorage
      try {
        localStorage.setItem("hv_lang", lang);
        localStorage.setItem("hv_clinic_lang", lang);
      } catch (e) {
        console.warn("Could not save language to localStorage:", e);
      }

      const targetDir = lang === "ar" ? "rtl" : "ltr";
      document.documentElement.lang = lang;
      document.documentElement.dir = targetDir;
      if (document.body) {
        document.body.dir = targetDir;
      }
      
      const isAr = lang === "ar";
      
      // Update Document Title and Meta Description for SEO and Locale Synchronization
      document.title = isAr
        ? "Health Vibe AI للعيادات والمراكز الطبية | نظام الفرز والتشغيل السريري الذكي"
        : "Health Vibe AI for Clinics & Medical Centers | Smart Clinical Triage & Operating System";
      
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) {
        metaDesc.setAttribute("content", isAr
          ? "منظومة Health Vibe AI المتطورة للعيادات والمراكز التنفسية: فرز سريري استباقي، تقارير طبية يعتمدها الطبيب، تذكير آلي عبر الواتساب، ومضاعفة كفاءة الأطباء."
          : "Health Vibe AI smart clinical operating system for pulmonary and outpatient clinics: proactive pre-triage, doctor-approved reports, and automated WhatsApp follow-ups.");
      }

      const toggleBtn = document.getElementById("clinicLangToggle");
      if (toggleBtn) {
        toggleBtn.textContent = isAr ? "EN" : "عربي";
        toggleBtn.title = isAr ? "Switch to English" : "التبديل إلى اللغة العربية";
        toggleBtn.setAttribute("aria-label", isAr ? "Switch language to English" : "تبديل اللغة إلى العربية");
      }

      const dict = clinicTranslations[lang];
      if (!dict) return;

      Object.entries(dict).forEach(([id, text]) => {
        const el = document.getElementById(id);
        if (el) {
          if (text.includes("<")) {
            el.innerHTML = text;
          } else {
            el.textContent = text;
          }
        }
      });

      // Synchronize with global window.i18n engine if available
      if (typeof window !== "undefined" && window.i18n && typeof window.i18n.setLanguage === "function") {
        try {
          window.i18n.setLanguage(lang, false);
          if (typeof window.i18n.translateDOM === "function") {
            window.i18n.translateDOM(document);
          }
        } catch (i18nErr) {
          console.warn("[CLINIC i18n SYNC WARNING]:", i18nErr.message);
        }
      }

      // Update placeholders and form elements according to language
      const clinicNameInput = document.getElementById("leadClinicName");
      if (clinicNameInput) clinicNameInput.placeholder = isAr ? "مثال: مركز النيل التخصصي لأمراض الصدر والحساسية" : "e.g. Nile Specialized Pulmonary & Allergy Center";
      
      const contactNameInput = document.getElementById("leadContactName");
      if (contactNameInput) contactNameInput.placeholder = isAr ? "مثال: أ.د. كريم عبد العزيز (استشاري الصدر)" : "e.g. Dr. Karim Abdel-Aziz (Senior Consultant Pulmonologist)";

      const emailInput = document.getElementById("leadEmail");
      if (emailInput) emailInput.placeholder = isAr ? "doctor@clinic.com" : "doctor@clinic.com";

      const phoneInput = document.getElementById("leadPhone");
      if (phoneInput) phoneInput.placeholder = isAr ? "+20 102 345 6789" : "+20 102 345 6789";

      const cityInput = document.getElementById("leadCity");
      if (cityInput) cityInput.placeholder = isAr ? "مثال: القاهرة (التجمع الخامس / المهندسين)" : "e.g. Cairo (New Cairo / Mohandessin)";

      const notesInput = document.getElementById("leadNotes");
      if (notesInput) notesInput.placeholder = isAr ? "مثال: مركز بـ 4 أطباء صدر، نرغب في ربط أجهزة قياس الأكسجين وتفعيل حجز الواتساب ونظام EMR..." : "e.g. 4-physician chest clinic looking to automate SpO2 pre-triage, WhatsApp bookings, and EMR integration...";

      // Update select option labels
      const selectOptionsData = {
        leadPackage: {
          pilot: isAr ? "🎯 باقة الإطلاق التجريبية المعتمدة (1 عيادة • 3 أطباء • 30 يوماً مجاناً)" : "🎯 Clinical Pilot Package (1 Clinic • 3 Doctors • 30 Days Free)",
          solo: isAr ? "العيادة الفردية (طبيب واحد - 1,250 ج.م/شهرياً)" : "Solo Practice (1 Doctor - 1,250 EGP/mo)",
          center: isAr ? "المركز الطبي التخصصي (حتى 5 أطباء - 2,950 ج.م/شهرياً)" : "Specialized Medical Center (Up to 5 Doctors - 2,950 EGP/mo)",
          enterprise: isAr ? "مجمع عيادات ومستشفيات (باقة مخصصة)" : "Enterprise / Hospital Network (Custom Quote)"
        },
        leadSpecialty: {
          pulmonology: isAr ? "أمراض الصدر والحساسية (Pulmonology)" : "Pulmonology & Respiratory Medicine",
          internal_medicine: isAr ? "الباطنة العامة والرعاية الحرجة (Internal Medicine)" : "Internal Medicine & Critical Care",
          pediatric_chest: isAr ? "صدر وأطفال (Pediatric Chest)" : "Pediatric Pulmonology",
          ent: isAr ? "أنف وأذن وحنجرة (ENT)" : "Ear, Nose & Throat (ENT)",
          polyclinic: isAr ? "مجمع عيادات متعدد التخصصات (Polyclinic)" : "Multi-Specialty Medical Center (Polyclinic)"
        },
        leadDoctorCount: {
          "1": isAr ? "طبيب واحد (Solo Practice)" : "1 Doctor (Solo Practice)",
          "2-5": isAr ? "2 إلى 5 أطباء" : "2 to 5 Doctors",
          "6-15": isAr ? "6 إلى 15 طبيباً" : "6 to 15 Doctors",
          "15+": isAr ? "أكثر من 15 طبيباً (مستشفى / شبكة فروع)" : "15+ Doctors (Hospital / Chain)"
        },
        leadPreferredTime: {
          morning: isAr ? "صباحاً (10 ص - 2 ظ)" : "Morning (10 AM - 2 PM)",
          evening: isAr ? "مساءً (4 م - 8 م)" : "Evening (4 PM - 8 PM)",
          whatsapp_anytime: isAr ? "مراسلة واتساب في أي وقت" : "WhatsApp message anytime"
        }
      };

      Object.entries(selectOptionsData).forEach(([selectId, optionsMap]) => {
        const selectEl = document.getElementById(selectId);
        if (selectEl && selectEl.options) {
          Array.from(selectEl.options).forEach(opt => {
            if (optionsMap[opt.value]) {
              opt.textContent = optionsMap[opt.value];
            }
          });
        }
      });

      updateClinicCalculator();
    }

    // Determine initial language from URL (?lang=), localStorage, or device language (navigator.language) per PRD 5.1
    function initClinicLanguage() {
      let initialLang = "ar";
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const urlLang = (urlParams.get("lang") || "").toLowerCase().trim();
        if (urlLang === "en" || urlLang === "ar") {
          initialLang = urlLang;
        } else {
          const storedLang = localStorage.getItem("hv_lang") || localStorage.getItem("hv_clinic_lang");
          if (storedLang === "en" || storedLang === "ar") {
            initialLang = storedLang;
          } else {
            // First visit device auto-detection
            const navLang = (typeof navigator !== "undefined" && (navigator.language || (navigator.languages && navigator.languages[0])) || "").toLowerCase().trim();
            initialLang = navLang.startsWith("ar") ? "ar" : "en";
          }
        }
      } catch (e) {
        initialLang = "ar";
      }
      applyClinicLang(initialLang);
    }

    function updateClinicCalculator() {
      const docInput = document.getElementById("inputDoctors");
      const patInput = document.getElementById("inputPatients");
      const feeInput = document.getElementById("inputFee");
      if (!docInput || !patInput || !feeInput) return;

      const doctors = parseInt(docInput.value, 10) || 1;
      const patientsPerDay = parseInt(patInput.value, 10) || 10;
      const fee = parseInt(feeInput.value, 10) || 100;
      const isAr = currentClinicLang === "ar";

      // 1. Pluralized Doctors Label in Arabic / English
      const valDocEl = document.getElementById("valDoctors");
      if (valDocEl) {
        if (isAr) {
          if (doctors === 1) valDocEl.textContent = "طبيب واحد (Solo)";
          else if (doctors === 2) valDocEl.textContent = "طبيبان (2)";
          else if (doctors >= 3 && doctors <= 10) valDocEl.textContent = `${doctors} أطباء`;
          else valDocEl.textContent = `${doctors} طبيباً`;
        } else {
          valDocEl.textContent = doctors === 1 ? "1 Doctor" : `${doctors} Doctors`;
        }
      }

      // 2. Patients per Day per Doctor + Total Clinic Daily Capacity
      const totalDailyPatients = doctors * patientsPerDay;
      const valPatEl = document.getElementById("valPatients");
      if (valPatEl) {
        if (isAr) {
          valPatEl.textContent = `${patientsPerDay} كشف/طبيب يومياً (${totalDailyPatients} إجمالي المركز)`;
        } else {
          valPatEl.textContent = `${patientsPerDay} pts/doc/day (${totalDailyPatients} total/day)`;
        }
      }

      // 3. Consultation Fee in Egyptian Pounds (EGP / ج.م)
      const valFeeEl = document.getElementById("valFee");
      if (valFeeEl) {
        valFeeEl.textContent = isAr ? `${fee.toLocaleString()} ج.م` : `${fee.toLocaleString()} EGP`;
      }

      // 4. Mathematical Model for Monthly Consultations & Time Saved:
      // Working days = 26 clinic operating days per month
      // Pre-triage questionnaire & automated digital certified reports save ~10 minutes per consultation
      const monthlyPatients = totalDailyPatients * 26;
      const hoursSavedPerMonth = Math.round((monthlyPatients * 10) / 60);

      // 5. Mathematical Model for Financial Gain in Egyptian Pounds (EGP):
      // Automated WhatsApp reminders & follow-ups cut no-shows from ~18% to <4%, recovering ~5% of scheduled appointment volume
      const recoveryRate = 0.05; // 5% conservative recovery of previously lost slots
      const recoveredVisitsPerMonth = Math.round(monthlyPatients * recoveryRate);
      const extraRevenueEGP = recoveredVisitsPerMonth * fee;

      // 6. Update Primary Metric Outputs
      const calcHoursEl = document.getElementById("calcHoursSaved");
      if (calcHoursEl) {
        calcHoursEl.textContent = isAr ? `${hoursSavedPerMonth.toLocaleString()} ساعة` : `${hoursSavedPerMonth.toLocaleString()} hrs`;
      }

      const calcRevEl = document.getElementById("calcRevenueGain");
      if (calcRevEl) {
        calcRevEl.textContent = isAr ? `+${extraRevenueEGP.toLocaleString()} ج.م` : `+${extraRevenueEGP.toLocaleString()} EGP`;
      }

      // 7. Dynamic Transparent Breakdown Badge
      const breakdownEl = document.getElementById("calcBreakdownDetails");
      if (breakdownEl) {
        if (isAr) {
          breakdownEl.textContent = `مبني على ${monthlyPatients.toLocaleString()} كشف شهرياً واسترداد ~${recoveredVisitsPerMonth.toLocaleString()} موعد كان سيتخلف عنه المريض بقيمة ${extraRevenueEGP.toLocaleString()} ج.م شهرياً.`;
        } else {
          breakdownEl.textContent = `Based on ${monthlyPatients.toLocaleString()} monthly visits and ~${recoveredVisitsPerMonth.toLocaleString()} recovered slots worth ${extraRevenueEGP.toLocaleString()} EGP/mo.`;
        }
      }
    }

    // Attach real-time slider listener for both input and change events
    if (typeof document !== "undefined") {
      ["inputDoctors", "inputPatients", "inputFee"].forEach(function(id) {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener("input", updateClinicCalculator);
          el.addEventListener("change", updateClinicCalculator);
        }
      });
    }

    function selectPilotPackage() {
      const pkgSelect = document.getElementById("leadPackage");
      if (pkgSelect) {
        pkgSelect.value = "pilot";
      }
      const docSelect = document.getElementById("leadDoctorCount");
      if (docSelect) {
        docSelect.value = "2-5";
      }
      const formElem = document.getElementById("demoForm");
      if (formElem) {
        formElem.scrollIntoView({ behavior: "smooth" });
      }
    }

    function handlePackageSelectChange(val) {
      const docSelect = document.getElementById("leadDoctorCount");
      if (!docSelect) return;
      if (val === "pilot") {
        docSelect.value = "2-5";
      } else if (val === "solo") {
        docSelect.value = "1";
      } else if (val === "center") {
        docSelect.value = "2-5";
      } else if (val === "enterprise") {
        docSelect.value = "15+";
      }
    }

    // Firebase Firestore Helper for Clinic Leads
    let clinicFirestoreDb = null;
    function getClinicFirestore() {
      if (clinicFirestoreDb) return clinicFirestoreDb;
      try {
        if (typeof firebase !== "undefined" && firebase.apps) {
          if (!firebase.apps.length) {
            const DEFAULT_CONFIG = {
              apiKey: "AIzaSyANyIglmiKcdM0I2EKkjPhzMjKR58o8BRM",
              authDomain: "health-vibes-a4b3b.firebaseapp.com",
              projectId: "health-vibes-a4b3b",
              storageBucket: "health-vibes-a4b3b.firebasestorage.app",
              messagingSenderId: "21682568356",
              appId: "1:21682568356:web:d38947f11647fdfef13a31"
            };
            firebase.initializeApp(DEFAULT_CONFIG);
          }
          clinicFirestoreDb = firebase.firestore();
          return clinicFirestoreDb;
        }
      } catch (err) {
        console.warn("[CLINIC FIRESTORE INIT]", err);
      }
      return null;
    }

    function copyLeadRef() {
      const refEl = document.getElementById("leadSuccessRef");
      if (!refEl) return;
      const refText = refEl.textContent.trim();
      if (!refText) return;

      const copyBtnText = document.getElementById("btnCopyLeadRefText");
      const copyBtnIcon = document.getElementById("btnCopyLeadRefIcon");
      const originalText = copyBtnText ? copyBtnText.textContent : "";

      const markCopied = () => {
        if (copyBtnText) copyBtnText.textContent = currentClinicLang === "ar" ? "تم النسخ بنجاح! ✓" : "Copied! ✓";
        if (copyBtnIcon) copyBtnIcon.textContent = "✅";
        setTimeout(() => {
          if (copyBtnText) copyBtnText.textContent = originalText;
          if (copyBtnIcon) copyBtnIcon.textContent = "📋";
        }, 3000);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(refText).then(markCopied).catch(() => {
          fallbackCopyText(refText, markCopied);
        });
      } else {
        fallbackCopyText(refText, markCopied);
      }
    }

    function fallbackCopyText(text, cb) {
      try {
        const temp = document.createElement("textarea");
        temp.value = text;
        temp.style.position = "fixed";
        temp.style.opacity = "0";
        document.body.appendChild(temp);
        temp.select();
        document.execCommand("copy");
        document.body.removeChild(temp);
        if (cb) cb();
      } catch (e) {
        console.warn("Fallback copy failed:", e);
      }
    }

    let currentLicenseFileBase64 = null;
    let currentLicenseFileName = null;

    function handleLicenseFileChange(input) {
      const file = input && input.files && input.files[0];
      const nameEl = document.getElementById("licenseFileName");
      if (!file) {
        currentLicenseFileBase64 = null;
        currentLicenseFileName = null;
        if (nameEl) nameEl.style.display = "none";
        return;
      }

      // Check max 10MB
      if (file.size > 10 * 1024 * 1024) {
        alert(currentClinicLang === "ar" ? "حجم الملف يتجاوز الحد الأقصى المسموح (10 ميجابايت)." : "File size exceeds 10MB limit.");
        input.value = "";
        currentLicenseFileBase64 = null;
        currentLicenseFileName = null;
        if (nameEl) nameEl.style.display = "none";
        return;
      }

      currentLicenseFileName = file.name;
      if (nameEl) {
        nameEl.textContent = `✓ ${file.name} (${Math.round(file.size / 1024)} KB)`;
        nameEl.style.display = "block";
      }

      const reader = new FileReader();
      reader.onload = function(e) {
        currentLicenseFileBase64 = e.target.result;
      };
      reader.readAsDataURL(file);
    }

    function resetClinicLeadForm() {
      const form = document.getElementById("clinicLeadForm");
      const alertBox = document.getElementById("leadSuccessAlert");
      currentLicenseFileBase64 = null;
      currentLicenseFileName = null;
      const nameEl = document.getElementById("licenseFileName");
      if (nameEl) {
        nameEl.textContent = "";
        nameEl.style.display = "none";
      }
      if (form) {
        form.reset();
        form.style.display = "block";
      }
      if (alertBox) {
        alertBox.style.display = "none";
      }
      const submitBtn = document.getElementById("btnSubmitClinicLead");
      if (submitBtn) submitBtn.disabled = false;
      const submitText = document.getElementById("btnSubmitLeadText");
      if (submitText && clinicTranslations[currentClinicLang]) {
        submitText.textContent = clinicTranslations[currentClinicLang].btnSubmitLeadText;
      }
    }

    async function handleClinicLeadSubmit(event) {
      event.preventDefault();
      const submitBtn = document.getElementById("btnSubmitClinicLead");
      const submitText = document.getElementById("btnSubmitLeadText");
      const prevText = submitText.textContent;

      submitBtn.disabled = true;
      submitText.textContent = currentClinicLang === "ar" ? "جارٍ تسجيل الطلب وإخطار الإدارة..." : "Registering & Notifying Admin...";

      const packageSelect = document.getElementById("leadPackage");
      const packageType = packageSelect ? packageSelect.value : "pilot";
      const packageLabel = packageSelect && packageSelect.selectedOptions && packageSelect.selectedOptions[0]
        ? packageSelect.selectedOptions[0].textContent.trim()
        : packageType;

      const clinicName = (document.getElementById("leadClinicName").value || "").trim();
      const contactName = (document.getElementById("leadContactName").value || "").trim();
      const email = (document.getElementById("leadEmail").value || "").trim();
      const phone = (document.getElementById("leadPhone").value || "").trim();
      const specialty = (document.getElementById("leadSpecialty") ? document.getElementById("leadSpecialty").value : "pulmonology");
      const doctorCount = (document.getElementById("leadDoctorCount") ? document.getElementById("leadDoctorCount").value : "1-5");
      const city = (document.getElementById("leadCity") ? document.getElementById("leadCity").value : "").trim();
      const notes = (document.getElementById("leadNotes") ? document.getElementById("leadNotes").value : "").trim();

      // Pre-generate unique LEAD tracking reference
      const refId = `LEAD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

      const payload = {
        leadId: refId,
        clinicName,
        contactName,
        email,
        phone,
        packageType,
        specialty,
        doctorCount,
        city,
        licenseFileName: currentLicenseFileName,
        licenseFileBase64: currentLicenseFileBase64,
        notes
      };

      // The licence scan goes only to the server. It is never put in Firestore or kept on this device.
      const { licenseFileBase64, ...leadSummary } = payload;

      // 1. Direct client-side Firestore record creation if SDK available
      try {
        const firestore = getClinicFirestore();
        if (firestore) {
          firestore.collection("clinic_leads").doc(refId).set({
            ...leadSummary,
            licenseFileName: String(currentLicenseFileName || "").slice(0, 200),
            notes: notes.slice(0, 1000),
            status: "pending_contact",
            source: "clinic_landing_client",
            createdAt: new Date().toISOString()
          }).catch(function(fsErr) {
            console.warn("[FIRESTORE CLIENT WRITE WARNING]:", fsErr.message);
          });
        }
      } catch (fsInitErr) {
        console.warn("[FIRESTORE LEAD SAVE ATTEMPT]:", fsInitErr.message);
      }

      // 2. Persist lead summary locally in localStorage
      try {
        localStorage.setItem("hv_last_clinic_lead", JSON.stringify({
          ...leadSummary,
          timestamp: Date.now()
        }));
      } catch (lsErr) {
        console.warn("[LOCALSTORAGE LEAD PERSISTENCE WARNING]:", lsErr);
      }

      // 3. Dispatch to backend API for instant onboarding into clinics collection & email notification
      let serverLeadId = refId;
      try {
        const onboardPayload = {
          nameAr: clinicName,
          nameEn: clinicName,
          phone: phone,
          email: email,
          address: city,
          governorate: city,
          specialty: specialty,
          doctorCount: doctorCount,
          packageType: packageType,
          licenseFileName: currentLicenseFileName,
          licenseFileBase64: currentLicenseFileBase64
        };

        // Dual dispatch: onboard endpoint and demo-request notification
        fetch("/api/clinics/onboard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(onboardPayload)
        }).catch(e => console.warn("[API CLINIC ONBOARDING CALL]:", e.message));

        const response = await fetch("/api/clinics/demo-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        if (response.ok) {
          const data = await response.json();
          if (data && (data.leadId || data.clinicId)) {
            serverLeadId = data.leadId || data.clinicId;
          }
        }
      } catch (apiErr) {
        console.warn("[API CLINIC LEAD DEMO REQUEST OFFLINE/FALLBACK]:", apiErr.message);
      }

      // 4. Populate confirmation card details & tracking number
      const refEl = document.getElementById("leadSuccessRef");
      if (refEl) refEl.textContent = serverLeadId;
      if (document.getElementById("summaryClinicName")) document.getElementById("summaryClinicName").textContent = clinicName;
      if (document.getElementById("summaryContactName")) document.getElementById("summaryContactName").textContent = contactName;
      if (document.getElementById("summaryPhone")) document.getElementById("summaryPhone").textContent = phone;
      if (document.getElementById("summaryPackage")) document.getElementById("summaryPackage").textContent = packageLabel;

      const licBox = document.getElementById("summaryLicenseContainer");
      const licText = document.getElementById("summaryLicense");
      if (licBox && licText) {
        if (currentLicenseFileName) {
          licText.textContent = `✓ ${currentLicenseFileName}`;
          licBox.style.display = "block";
        } else {
          licBox.style.display = "none";
        }
      }

      const waBtn = document.getElementById("leadWhatsAppBtn");
      if (waBtn) {
        const waMsg = currentClinicLang === "ar"
          ? `السلام عليكم، بخصوص طلب انضمام مركز ${clinicName} لمنظومة Health Vibe AI (رقم المرجع: ${serverLeadId}) - مسؤول التواصل: د. ${contactName}`
          : `Hello, regarding clinic onboarding request for ${clinicName} (Reference: ${serverLeadId}) - Contact: ${contactName}`;
        waBtn.href = `https://wa.me/201009876543?text=${encodeURIComponent(waMsg)}`;
      }

      // 5. Hide form and display rich confirmation alert
      document.getElementById("clinicLeadForm").style.display = "none";
      const alertBox = document.getElementById("leadSuccessAlert");
      alertBox.style.display = "block";
      alertBox.scrollIntoView({ behavior: "smooth", block: "center" });

      submitBtn.disabled = false;
      submitText.textContent = prevText;
    }

    // Universal anchor handler: Prevents any href="#" from jumping to page top, and ensures smooth scroll to valid sections
    document.addEventListener("click", function (e) {
      const anchor = e.target.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href === "#" || href.trim() === "") {
        e.preventDefault();
        console.warn("[CLINICS NAV] Intercepted empty href='#' link to prevent scrolling to top:", anchor);
        return;
      }
      if (href.startsWith("#")) {
        const targetEl = document.getElementById(href.substring(1));
        if (targetEl) {
          e.preventDefault();
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
          if (history.pushState) {
            history.pushState(null, null, href);
          }
        }
      }
    }, true);

    // Theme Engine for Clinics Portal
    function applyClinicTheme(theme) {
      const isLight = theme === "light";
      const targetTheme = isLight ? "light" : "dark";
      if (isLight) {
        document.body.classList.remove("dark");
        document.body.classList.add("light");
        document.documentElement.classList.remove("hv-theme-dark");
        document.documentElement.classList.add("hv-theme-light");
        document.documentElement.setAttribute("data-theme", "light");
      } else {
        document.body.classList.remove("light");
        document.body.classList.add("dark");
        document.documentElement.classList.remove("hv-theme-light");
        document.documentElement.classList.add("hv-theme-dark");
        document.documentElement.setAttribute("data-theme", "dark");
      }
      try {
        localStorage.setItem("hv_theme", targetTheme);
      } catch(e) {}
      const themeToggle = document.getElementById("clinicThemeToggle");
      if (themeToggle) {
        themeToggle.textContent = isLight ? "🌙" : "☀️";
        themeToggle.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
        themeToggle.setAttribute("title", isLight ? "Switch to dark mode" : "Switch to light mode");
      }
    }

    function toggleClinicTheme() {
      const isLight = document.body.classList.contains("light") || document.documentElement.classList.contains("hv-theme-light");
      applyClinicTheme(isLight ? "dark" : "light");
    }

    function initClinicTheme() {
      const saved = localStorage.getItem("hv_theme") || "dark";
      applyClinicTheme(saved);
    }

    // Initialize theme and language from preferences and update calculator
    initClinicTheme();
    initClinicLanguage();

// Ensure clinic controls and clinicLeadForm work via JS even under strict CSP without inline event handlers.
(function bindClinicControls() {
  function attach() {
    var langBtn = document.getElementById('clinicLangToggle');
    if (langBtn && !langBtn._hvLangBound && typeof toggleClinicLang === 'function') {
      langBtn._hvLangBound = true;
      langBtn.addEventListener('click', toggleClinicLang);
    }
    var themeBtn = document.getElementById('clinicThemeToggle');
    if (themeBtn && !themeBtn._hvThemeBound && typeof toggleClinicTheme === 'function') {
      themeBtn._hvThemeBound = true;
      themeBtn.addEventListener('click', toggleClinicTheme);
    }
    var form = document.getElementById('clinicLeadForm');
    if (form && !form._hvSubmitBound && typeof handleClinicLeadSubmit === 'function') {
      form._hvSubmitBound = true;
      form.addEventListener('submit', handleClinicLeadSubmit);
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attach);
  } else {
    attach();
  }
})();
