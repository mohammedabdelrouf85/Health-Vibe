    let currentSlide = 1;
    const totalSlides = 11;
    let isEnglish = false;

    // Comprehensive Bilingual Deck Content for all 11 Slides
    const deckTranslations = {
      ar: {
        deckSubtitle: "Pitch Deck • العرض التقديمي",
        langToggleBtn: "English",
        fullscreenBtn: "⛶ ملء الشاشة",
        clinicPortalBtn: "🏥 بوابة العيادات",
        slideLabel: "الشريحة",
        ofLabel: "من",
        slides: {
          1: {
            badge: "01 • THE VISION & HOOK",
            title: "Health Vibe AI",
            subtitle: "نظام الفرز والتشغيل السريري الذكي لعيادات ومراكز الصدر والباطنة",
            highlightBox: "<strong>رسالة القيمة:</strong> نساعد العيادات على استيعاب حالات أكثر ونختصر وقت التوثيق السريري عبر الفرز الاستباقي قبل الزيارة، واعتماد الطبيب بنقرة واحدة (Doctor-in-the-Loop)، وإصدار تقارير طبية مشفرة برمز QR.",
            cards: [
              { title: "🎯 التخصص المستهدف", desc: "عيادات الصدر والحساسية، الباطنة العامة، ومجمعات المراكز الطبية." },
              { title: "⚡ القيمة الفورية", desc: "تقليل التوثيق اليدوي والتذكير بالمواعيد عبر الواتساب." },
              { title: "🚀 النموذج", desc: "اشتراك شهري B2B SaaS مع باقة تجريبية مجانية لمدة 30 يوماً." }
            ]
          },
          2: {
            badge: "02 • THE CLINICAL PROBLEM",
            title: "4 اختناقات قاتلة في عيادات الصدر والباطنة اليوم",
            subtitle: "إهدار وقت الأطباء في الورقيات يضر بجودة الرعاية وأرباح العيادة",
            cards: [
              { title: "⏱️ 40% من وقت الكشف يضيع في التوثيق", desc: "الطبيب الاستشاري يقضي نصف وقته يسأل: 'بتكح من كام يوم؟' ويدون قياسات الأكسجين والأعراض يدوياً بدلاً من فحص المريض والتفاعل معه." },
              { title: "⏳ 45+ دقيقة انتظار للمريض", desc: "تكدس مرهق في صالة الانتظار وغياب أي فرز للأولويات والخطورة قبل دخول المريض إلى غرفة الكشف." },
              { title: "📉 18% نسبة تخلف عن المواعيد (No-Show)", desc: "غياب التذكير والمتابعة الاستباقية عبر الواتساب يهدر فترات كشف ثمينة ويكلف العيادة آلاف الجنيهات شهرياً." },
              { title: "📄 تقارير ورقية مفقودة وقابلة للتزوير", desc: "تقارير روشتات ورقية تتلف وتضيع بعد أسبوع، ولا توجد طريقة رقمية للتحقق الفوري من صحة ومصداقية التقرير." }
            ]
          },
          3: {
            badge: "03 • THE SOLUTION",
            title: "منظومة Health Vibe AI المتكاملة",
            subtitle: "دائرة رقمية مغلقة تجمع المريض، الطبيب، وإدارة المركز في منصة واحدة",
            cards: [
              { title: "🫁 1. الفرز الذكي قبل الزيارة (Pre-Visit Triage)", desc: "رابط فوري عبر الواتساب أو كود QR بالاستقبال يملأ فيه المريض أعراضه وقياس الأكسجين SpO2 في 60 ثانية قبل دخول الطبيب." },
              { title: "🩺 2. استقلالية تامة (Doctor-in-the-Loop)", desc: "شاشة مراجعة سريرية تقدم للطبيب اقتراحاً تشخيصياً استرشادياً، مع حرية التعديل والاعتماد الرسمي بنقرة واحدة (Approve & Certify)." },
              { title: "🔒 3. تقارير طبية مشفرة بـ QR Code", desc: "تقرير إلكتروني فوري معتمد برمز تحقق مشفر ضد التزوير يحمل شعار العيادة وتوقيع الطبيب المعتمد." },
              { title: "🤖 4. مساعد واتساب ولوحة مؤشرات (KPIs)", desc: "تأكيد وتعديل المواعيد آلياً + لوحة تحكم حية لقياس سرعة إنجاز الحالات ومعدلات التشغيل ونمو دخل المركز." }
            ]
          },
          4: {
            badge: "04 • PRODUCT & ZERO-TRUST SECURITY",
            title: "بنية برمجية وسريرية بمعايير عالمية",
            subtitle: "عزل بيانات المرضى وصلاحيات وصول محددة لكل دور",
            cards: [
              { title: "🛡️ عزل تام للبيانات", desc: "فصل صارم بين حسابات المرضى والأطباء والإدارة، وعزل بيانات الاختبار في Sandbox مستقل لمنع أي اختلاط." },
              { title: "⚡ تحقق فسيولوجي صارم", desc: "محرك تحقق سريري يمنع تسجيل أي قراءات أكسجين SpO2 أو أعراض شاذة خارج الحدود الحيوية البشرية (50%-100%)." },
              { title: "💾 استعادة الكوارث (DR)", desc: "نسخ احتياطي دوري بشهادات تجزئة SHA-256 وزمن استعادة RPO < 15 دقيقة مع تشفير متكامل في الإرسال والتخزين." }
            ],
            bottomNote: "<strong>نموذج الفرز v2.0.0: نتائج على بيانات صناعية فقط، ولم يُعتمد سريرياً على مرضى حقيقيين.</strong><table style='width:100%;margin-top:8px;text-align:center;font-size:13px'><tr><th>الاختبار</th><th>الحساسية</th><th>النوعية</th><th>AUC</th><th>العدد</th></tr><tr><td>بالقياسات الحيوية</td><td>1.000</td><td>1.000</td><td>1.000</td><td>23</td></tr><tr><td>بدون قياسات</td><td>0.909</td><td>0.833</td><td>0.985</td><td>23</td></tr></table>"
          },
          5: {
            badge: "05 • CLINICAL IMPACT & NUMBERS",
            title: "أثر سريري وتشغيلي نستهدف قياسه",
            subtitle: "أهداف للتشغيل التجريبي، وليست نتائج مقاسة على مرضى حقيقيين",
            metrics: [
              { val: "70%", title: "تسريع الفرز السريري", desc: "هدف: اختصار وقت أخذ التاريخ المرضي قبل الكشف." },
              { val: "< 4%", title: "تخلف المرضى (No-Show)", desc: "هدف: خفض التخلف عن المواعيد عبر تنبيهات الواتساب." },
              { val: "12 min", title: "سرعة اعتماد التقرير", desc: "هدف: متوسط الوقت حتى تسليم تقرير الـ QR." },
              { val: "100+", title: "ساعة موفرة شهرياً", desc: "هدف: ساعات توثيق يدوي يستعيدها طاقم العيادة شهرياً." }
            ]
          },
          6: {
            badge: "06 • MARKET OPPORTUNITY",
            title: "سوق إقليمي ضخم ومتنامٍ بسرعة",
            subtitle: "التحول الرقمي للعيادات التخصصية في مصر والشرق الأوسط",
            cards: [
              { val: "$4.2B", title: "TAM (السوق الكلي المتاح)", desc: "حجم سوق برمجيات الرعاية الصحية والعيادات الخارجية في منطقة الشرق الأوسط وشمال أفريقيا بحلول 2028." },
              { val: "25,000+", title: "SAM (السوق القابل للخدمة)", desc: "عيادة ومراكز أمراض صدرية وباطنة وطوارئ خاصة في مصر والمملكة العربية السعودية والإمارات." },
              { val: "1,500", title: "SOM (المستهدف 3 سنوات)", desc: "عيادة ومركز طبي نشط نستهدف خدمتها خلال 3 سنوات." }
            ]
          },
          7: {
            badge: "07 • BUSINESS MODEL & PRICING",
            title: "نموذج اشتراكات SaaS وباقة الـ Pilot",
            subtitle: "حواجز دخول صفرية تضمن التحويل السريع إلى الاشتراكات السنوية المتكررة",
            plans: [
              { badge: "🎯 الخطاف المجاني (HOOK)", title: "باقة الـ Pilot التجريبية", val: "0 ج.م", desc: "<strong>عيادة واحدة • 3 أطباء • 30 يوماً</strong><br />تجربة كاملة مجاناً بدون بطاقة بنكية." },
              { title: "العيادة الفردية (Solo)", val: "1,250", period: "ج.م/شهر", desc: "طبيب استشاري واحد + مساعد، حتى 200 تقرير شهرياً، تقارير QR." },
              { badge: "⭐ الأكثر طلباً", title: "المركز الطبي (Center)", val: "2,950", period: "ج.م/شهر", desc: "حتى 5 أطباء، واتساب بوت، تقييمات غير محدودة، لوحة تحليلات KPIs كاملة." }
            ]
          },
          8: {
            badge: "08 • COMPETITIVE ADVANTAGE",
            title: "لماذا نفوز؟ (Our Competitive Moat)",
            subtitle: "تصميم سريري يحل مشاكل الواقع الطبي العربي بدون تعقيد",
            cards: [
              { title: "🤝 Doctor-in-the-Loop وليس استبدال الطبيب", desc: "البرامج العامة تحاول تشخيص المريض آلياً فتفشل طبياً وقانونياً. نحن نساعد الطبيب ونترك له السيادة والاعتماد السريري الكامل." },
              { title: "📲 بدون تحميل تطبيقات للمريض", desc: "المرضى يرفضون تحميل تطبيقات جديدة. نظامنا يعمل عبر متصفح الهاتف الخفيف ومحادثات الواتساب التي يستخدمها 100% من الناس." },
              { title: "🔒 تشفير QR يحمي العيادة من التزوير", desc: "كل تقرير يحمل كود تحقق رقمي مشفر يمنح الثقة الكاملة لجهات التأمين والمستشفيات مع شعار العيادة الرسمي." },
              { title: "⚡ سرعة وسهولة تشغيل خلال 24 ساعة", desc: "العيادة تبدأ العمل فورياً دون الحاجة لسيرفرات معقدة أو تدريب لأسابيع." }
            ]
          },
          9: {
            badge: "09 • GO-TO-MARKET STRATEGY",
            title: "استراتيجية الانتشار واكتساب العيادات",
            subtitle: "نمو يعتمد على التجربة المباشرة وأثر الشبكة الطبية",
            cards: [
              { title: "1. انتشار قائم على المنتج (PLG)", desc: "باقة الـ Pilot المجانية (عيادة، 3 أطباء، 30 يوم) تكسر حاجز التردد وتجعل الطبيب يعتمد على النظام يومياً." },
              { title: "2. شراكات الجمعيات الطبية", desc: "التعاون مع جمعيات أمراض الصدر ومؤتمرات الحساسية لتقديم ورش عمل واعتماد المنظومة في بروتوكولات العيادات." },
              { title: "3. أثر الشبكة (Network Effects)", desc: "كل تقرير طبي يستلمه المريض يحمل شعار Health Vibe AI، مما يولد وعياً وانتشاراً عضوياً بين المرضى والأطباء الآخرين." }
            ]
          },
          10: {
            badge: "10 • TRACTION & LIVE DEMO",
            title: "المنظومة حية وتعمل بكفاءة الآن",
            subtitle: "ليست مجرد فكرة على ورق — منتج يعمل ومختبَر برمجياً، ولم يُعتمد سريرياً بعد",
            cards: [
              { title: "💻 المنظومة حية على السحابة", desc: "بوابة المرضى، لوحة الطبيب، لوحة الإدارة العامة، حاسبة الـ ROI، وصفحة المبيعات تعمل بالكامل على Firebase و Node.js." },
              { title: "🧪 16 جناح اختبار آلي بنسبة 100%", desc: "تغطية كاملة لاختبارات الأمان الصارم، العزل البيئي، حجز المواعيد، استعادة الكوارث، وقواعد Firestore Rules." },
              { title: "🌐 دعم ثنائي اللغة متكامل", desc: "نظام ترجمة منظّم i18n باللغتين العربية (RTL) والإنجليزية (LTR) متوافق مع كافة الأجهزة والهواتف الذكية." },
              { title: "📱 تجربة حية جاهزة للعرض", desc: "يمكن اختبار مسار المريض، كشف الطبيب، وتوليد التقرير برمز QR في أقل من دقيقتين أمام أي لجنة تحكيم أو مستثمر." }
            ]
          },
          11: {
            badge: "11 • THE ASK & CONTACT",
            title: "الرؤية والطلب الاستثماري (The Ask)",
            subtitle: "نبني البنية التحتية الذكية لعيادات المستقبل في الشرق الأوسط",
            boxes: [
              { title: "🎯 الهدف التشغيلي لـ 12 شهراً", desc: "الوصول إلى <strong>250 عيادة ومركز طبي نشط</strong> في مصر والخليج." },
              { title: "💼 الشراكات والاستثمار المستهدف", desc: "شراكات توزيع مع سلاسل المراكز الطبية الكبرى لتوسيع التكامل مع أنظمة المستشفيات (EMR/FHIR) وتحليل السعال الصوتي بالذكاء الاصطناعي." }
            ],
            contact: {
              title: "تواصل معنا لتجربة المنظومة أو مناقشة الشراكة",
              emailText: "🌐 <a href=\"./clinics.html\" style=\"color: inherit; text-decoration: underline;\">healthvibe.ai/clinics</a>"
            }
          }
        }
      },
      en: {
        deckSubtitle: "Pitch Deck • Executive Presentation",
        langToggleBtn: "العربية",
        fullscreenBtn: "⛶ Fullscreen",
        clinicPortalBtn: "🏥 Clinic Portal",
        slideLabel: "Slide",
        ofLabel: "of",
        slides: {
          1: {
            badge: "01 • THE VISION & HOOK",
            title: "Health Vibe AI",
            subtitle: "Smart Clinical Pre-Triage & Workflow Operating System for Respiratory Clinics",
            highlightBox: "<strong>Value Proposition:</strong> We help outpatient clinics see more patients with less paperwork through pre-visit AI triage, single-click Doctor-in-the-Loop certification, and tamper-evident QR clinical reports.",
            cards: [
              { title: "🎯 Target Specialty", desc: "Pulmonary, Allergy, Internal Medicine, and Ambulatory Polyclinic Centers." },
              { title: "⚡ Immediate Value", desc: "Less manual documentation, plus WhatsApp appointment reminders." },
              { title: "🚀 Business Model", desc: "B2B SaaS subscription with an unrestricted 30-day clinical pilot package." }
            ]
          },
          2: {
            badge: "02 • THE CLINICAL PROBLEM",
            title: "4 Critical Bottlenecks in Outpatient Respiratory Care Today",
            subtitle: "Wasting physician time on paperwork harms clinical care quality and clinic profitability",
            cards: [
              { title: "⏱️ 40% of Consultation Time Lost to Paperwork", desc: "Consultants spend half their time asking basic history questions and logging vitals manually instead of examining and interacting with the patient." },
              { title: "⏳ 45+ Minute Waiting Room Gridlock", desc: "Crowded waiting areas with zero clinical acuity stratification before patients step into the exam room." },
              { title: "📉 18% Average No-Show Rate", desc: "Lack of automated WhatsApp reminders leaves expensive consultation slots vacant, costing clinics thousands every month." },
              { title: "📄 Paper Records Lost and Vulnerable to Fraud", desc: "Prescription papers tear and vanish within a week with no cryptographic mechanism to verify authenticity." }
            ]
          },
          3: {
            badge: "03 • THE SOLUTION",
            title: "The Complete Health Vibe AI Clinical Ecosystem",
            subtitle: "A unified closed-loop digital ecosystem connecting patients, doctors, and clinic management",
            cards: [
              { title: "🫁 1. Pre-Visit Smart Triage", desc: "Instant mobile link via WhatsApp or reception QR code where patients log symptoms and SpO2 in 60 seconds before seeing the doctor." },
              { title: "🩺 2. Doctor-in-the-Loop Autonomy", desc: "Clinical review cockpit offering suggestive decision support, with full physician autonomy to edit and certify with one click." },
              { title: "🔒 3. Tamper-Evident QR Reports", desc: "Instant certified digital medical reports secured with encrypted verification codes, clinic seal, and physician signature." },
              { title: "🤖 4. WhatsApp Bot & KPI Dashboard", desc: "Automated booking confirmations and follow-ups + live executive dashboard tracking turnaround time and clinic revenue growth." }
            ]
          },
          4: {
            badge: "04 • PRODUCT & ZERO-TRUST SECURITY",
            title: "World-Class Clinical & Software Architecture",
            subtitle: "Patient data isolation with access limited by role",
            cards: [
              { title: "🛡️ Zero-Trust Data Isolation", desc: "Strict cryptographic separation between patient, physician, and admin roles, with isolated testing sandboxes." },
              { title: "⚡ Strict Physiological Validation", desc: "Clinical engine preventing invalid entries outside human physiological bounds (SpO2 50%-100%)." },
              { title: "💾 Disaster Recovery (DR)", desc: "Automated SHA-256 state backups with RPO < 15 minutes and end-to-end TLS 1.3 / AES-256 encryption." }
            ],
            bottomNote: "<strong>Triage model v2.0.0: results on synthetic data only. Not clinically validated on real patients.</strong><table style='width:100%;margin-top:8px;text-align:center;font-size:13px'><tr><th>Test</th><th>Sensitivity</th><th>Specificity</th><th>AUC</th><th>n</th></tr><tr><td>With vital signs</td><td>1.000</td><td>1.000</td><td>1.000</td><td>23</td></tr><tr><td>Symptoms only</td><td>0.909</td><td>0.833</td><td>0.985</td><td>23</td></tr></table>"
          },
          5: {
            badge: "05 • CLINICAL IMPACT & NUMBERS",
            title: "Measurable Clinical and Operational Impact: Our Targets",
            subtitle: "Goals for the pilot, not results measured on real patients",
            metrics: [
              { val: "70%", title: "Faster Clinical Triage", desc: "Target: shorter history-taking before the visit." },
              { val: "< 4%", title: "Patient No-Show Rate", desc: "Target: fewer missed appointments through WhatsApp reminders." },
              { val: "12 min", title: "Report Turnaround Time", desc: "Target: average time until the QR report is delivered." },
              { val: "100+", title: "Hours Saved Monthly", desc: "Target: paperwork hours recovered by clinic staff each month." }
            ]
          },
          6: {
            badge: "06 • MARKET OPPORTUNITY",
            title: "A Massive and Rapidly Growing Regional Market",
            subtitle: "Digital transformation of specialized clinics across Egypt and the MENA region",
            cards: [
              { val: "$4.2B", title: "TAM (Total Addressable Market)", desc: "Projected MENA healthcare software and outpatient management market size by 2028." },
              { val: "25,000+", title: "SAM (Serviceable Addressable Market)", desc: "Private pulmonary, internal medicine, and urgent care clinics across Egypt, KSA, and UAE." },
              { val: "1,500", title: "SOM (3-Year Serviceable Target)", desc: "Active clinics and medical centers we aim to serve within three years." }
            ]
          },
          7: {
            badge: "07 • BUSINESS MODEL & PRICING",
            title: "SaaS Subscription Model & The Free Clinical Pilot",
            subtitle: "Zero friction entry ensuring high conversion into recurring annual contracts",
            plans: [
              { badge: "🎯 FREE ADOPTION HOOK", title: "Clinical Pilot Package", val: "0 EGP", desc: "<strong>1 Clinic • 3 Doctors • 30 Days Free</strong><br />Full clinical capability with zero credit card commitment." },
              { title: "Solo Practice", val: "1,250", period: "EGP/Mo", desc: "1 Consultant + assistant, up to 200 reports/month, certified QR reports." },
              { badge: "⭐ MOST POPULAR", title: "Medical Center", val: "2,950", period: "EGP/Mo", desc: "Up to 5 Doctors, WhatsApp Bot, unlimited triages, full KPI dashboard." }
            ]
          },
          8: {
            badge: "08 • COMPETITIVE ADVANTAGE",
            title: "Why We Win (Our Competitive Moat)",
            subtitle: "A clinical design crafted to solve Arab healthcare realities without friction",
            cards: [
              { title: "🤝 Doctor-in-the-Loop, Not Doctor Replacement", desc: "Generic AI tools attempt autonomous diagnosis and fail legally and clinically. We empower the physician with definitive sign-off authority." },
              { title: "📲 Zero App Downloads for Patients", desc: "Patients resist downloading new apps. Our platform works seamlessly on mobile web and WhatsApp used by 100% of patients." },
              { title: "🔒 QR Cryptographic Verification", desc: "Every report carries a secure digital verification hash, establishing trust with insurers, hospitals, and employers." },
              { title: "⚡ Live in 24 Hours with Zero Friction", desc: "Clinics onboard instantly without complex server infrastructure or weeks of disruptive training." }
            ]
          },
          9: {
            badge: "09 • GO-TO-MARKET STRATEGY",
            title: "Go-to-Market & Clinic Acquisition Engine",
            subtitle: "Growth fueled by product adoption and medical network effects",
            cards: [
              { title: "1. Product-Led Growth (PLG)", desc: "Our 30-day free pilot package (1 Clinic, 3 Doctors) breaks hesitation and integrates the platform into daily workflows." },
              { title: "2. Medical Society Partnerships", desc: "Collaborations with pulmonary associations and allergy conferences for clinical workshops and protocol adoption." },
              { title: "3. Viral Network Effects", desc: "Every patient report branded with Health Vibe AI generates organic referral loops across patients and referring clinicians." }
            ]
          },
          10: {
            badge: "10 • TRACTION & LIVE DEMO",
            title: "The Platform is Live and Fully Operational Today",
            subtitle: "Not just slides on paper — a working, software-tested product that is not clinically validated yet",
            cards: [
              { title: "💻 Production-Ready on the Cloud", desc: "Patient portal, Doctor queue, Admin console, ROI calculator, and Sales landing live on Firebase & Node.js." },
              { title: "🧪 16 Automated Test Suites (100% Pass)", desc: "Comprehensive testing covering clinical workflows, zero-trust RBAC, disaster recovery, and Firestore Rules." },
              { title: "🌐 Complete Bilingual Architecture", desc: "Structured i18n supporting Arabic (RTL) and English (LTR) seamlessly across all responsive devices." },
              { title: "📱 Live Demo Ready in Under 2 Minutes", desc: "Patient intake, physician review, and QR report generation can be demonstrated live before any investor panel." }
            ]
          },
          11: {
            badge: "11 • THE ASK & CONTACT",
            title: "Vision & Strategic Investment (The Ask)",
            subtitle: "Building the intelligent infrastructure for modern clinics across MENA",
            boxes: [
              { title: "🎯 12-Month Operational Milestone", desc: "Reach <strong>250 active clinics and medical centers</strong> across Egypt and the GCC." },
              { title: "💼 Strategic Partnerships & Funding", desc: "Distribution partnerships with medical chains to accelerate hospital EMR/FHIR integrations and AI acoustic cough analysis." }
            ],
            contact: {
              title: "Contact us to schedule a live pilot or discuss partnerships",
              emailText: "🌐 <a href=\"./clinics.html\" style=\"color: inherit; text-decoration: underline;\">healthvibe.ai/clinics</a>"
            }
          }
        }
      }
    };

    function renderSlideContent(slideNum, lang) {
      const slideEl = document.querySelector(`.slide[data-slide="${slideNum}"]`);
      if (!slideEl) return;

      const data = deckTranslations[lang].slides[slideNum];
      if (!data) return;

      // Slide 1
      if (slideNum === 1) {
        slideEl.innerHTML = `
          <div class="slide-badge">${data.badge}</div>
          <h1 class="slide-title">${data.title}</h1>
          <p class="slide-subtitle" style="font-size: 18px; color: var(--primary-light); font-weight: 700;">${data.subtitle}</p>
          <div class="info-card" style="margin-bottom: 24px; border-color: rgba(9, 189, 142, 0.4); background: rgba(9, 189, 142, 0.08);">
            <p style="font-size: 15px; color: #e7e6ef; line-height: 1.7;">${data.highlightBox}</p>
          </div>
          <div class="grid-3">
            ${data.cards.map(c => `
              <div class="info-card">
                <h4>${c.title}</h4>
                <p>${c.desc}</p>
              </div>
            `).join("")}
          </div>
        `;
      }
      // Slides 2, 3, 8, 9, 10 (Grid of 2 or 3)
      else if ([2, 3, 8, 9, 10].includes(slideNum)) {
        const gridClass = [2, 3, 8, 10].includes(slideNum) ? "grid-2" : "grid-3";
        slideEl.innerHTML = `
          <div class="slide-badge">${data.badge}</div>
          <h2 class="slide-title">${data.title}</h2>
          <p class="slide-subtitle">${data.subtitle}</p>
          <div class="${gridClass}">
            ${data.cards.map(c => `
              <div class="info-card">
                <h4>${c.title}</h4>
                <p>${c.desc}</p>
              </div>
            `).join("")}
          </div>
        `;
      }
      // Slide 4
      else if (slideNum === 4) {
        slideEl.innerHTML = `
          <div class="slide-badge">${data.badge}</div>
          <h2 class="slide-title">${data.title}</h2>
          <p class="slide-subtitle">${data.subtitle}</p>
          <div class="grid-3">
            ${data.cards.map(c => `
              <div class="info-card">
                <h4>${c.title}</h4>
                <p>${c.desc}</p>
              </div>
            `).join("")}
          </div>
          <div class="info-card" style="margin-top: 16px; background: rgba(9, 189, 142, 0.08); border-color: rgba(9, 189, 142, 0.4);">
            <div style="font-size: 14px; color: #e7e6ef;">${data.bottomNote}</div>
          </div>
        `;
      }
      // Slide 5
      else if (slideNum === 5) {
        slideEl.innerHTML = `
          <div class="slide-badge">${data.badge}</div>
          <h2 class="slide-title">${data.title}</h2>
          <p class="slide-subtitle">${data.subtitle}</p>
          <div class="grid-4">
            ${data.metrics.map(m => `
              <div class="info-card" style="text-align: center;">
                <div class="stat-number">${m.val}</div>
                <h4 style="justify-content: center;">${m.title}</h4>
                <p>${m.desc}</p>
              </div>
            `).join("")}
          </div>
        `;
      }
      // Slide 6
      else if (slideNum === 6) {
        slideEl.innerHTML = `
          <div class="slide-badge">${data.badge}</div>
          <h2 class="slide-title">${data.title}</h2>
          <p class="slide-subtitle">${data.subtitle}</p>
          <div class="grid-3">
            <div class="info-card" style="border-color: rgba(9, 189, 142, 0.4);">
              <div class="stat-number" style="font-size: 30px;">${data.cards[0].val}</div>
              <h4>${data.cards[0].title}</h4>
              <p>${data.cards[0].desc}</p>
            </div>
            <div class="info-card" style="border-color: rgba(180, 158, 250, 0.4);">
              <div class="stat-number" style="font-size: 30px;">${data.cards[1].val}</div>
              <h4>${data.cards[1].title}</h4>
              <p>${data.cards[1].desc}</p>
            </div>
            <div class="info-card" style="border-color: rgba(49, 215, 164, 0.6);">
              <div class="stat-number" style="font-size: 30px;">${data.cards[2].val}</div>
              <h4>${data.cards[2].title}</h4>
              <p>${data.cards[2].desc}</p>
            </div>
          </div>
        `;
      }
      // Slide 7
      else if (slideNum === 7) {
        slideEl.innerHTML = `
          <div class="slide-badge">${data.badge}</div>
          <h2 class="slide-title">${data.title}</h2>
          <p class="slide-subtitle">${data.subtitle}</p>
          <div class="grid-3">
            <div class="info-card" style="border: 1.5px solid var(--primary); background: rgba(9, 189, 142, 0.1);">
              <span style="font-size: 11px; font-weight: 800; color: var(--primary-light); background: rgba(9, 189, 142, 0.2); padding: 2px 8px; border-radius: 4px;">${data.plans[0].badge}</span>
              <h4 style="margin-top: 8px;">${data.plans[0].title}</h4>
              <div class="stat-number" style="font-size: 26px;">${data.plans[0].val}</div>
              <p>${data.plans[0].desc}</p>
            </div>
            <div class="info-card">
              <h4>${data.plans[1].title}</h4>
              <div class="stat-number" style="font-size: 26px;">${data.plans[1].val} <span style="font-size: 13px; color: #a09ebc;">${data.plans[1].period}</span></div>
              <p>${data.plans[1].desc}</p>
            </div>
            <div class="info-card" style="border-color: rgba(180, 158, 250, 0.5);">
              <span style="font-size: 11px; font-weight: 800; color: #b49efa;">${data.plans[2].badge}</span>
              <h4 style="margin-top: 8px;">${data.plans[2].title}</h4>
              <div class="stat-number" style="font-size: 26px;">${data.plans[2].val} <span style="font-size: 13px; color: #a09ebc;">${data.plans[2].period}</span></div>
              <p>${data.plans[2].desc}</p>
            </div>
          </div>
        `;
      }
      // Slide 11
      else if (slideNum === 11) {
        slideEl.innerHTML = `
          <div class="slide-badge">${data.badge}</div>
          <h2 class="slide-title">${data.title}</h2>
          <p class="slide-subtitle">${data.subtitle}</p>
          <div class="grid-2" style="margin-bottom: 24px;">
            <div class="info-card" style="border-color: var(--primary); background: rgba(9, 189, 142, 0.08);">
              <h4>${data.boxes[0].title}</h4>
              <p style="font-size: 15px; color: #ffffff;">${data.boxes[0].desc}</p>
            </div>
            <div class="info-card" style="border-color: var(--accent); background: rgba(180, 158, 250, 0.08);">
              <h4>${data.boxes[1].title}</h4>
              <p style="font-size: 15px; color: #ffffff;">${data.boxes[1].desc}</p>
            </div>
          </div>
          <div class="info-card" style="text-align: center; border-color: rgba(9, 189, 142, 0.5);">
            <h4 style="justify-content: center; font-size: 18px;">${data.contact.title}</h4>
            <p style="font-size: 15px; color: var(--primary-light); margin-top: 6px;">${data.contact.emailText}</p>
          </div>
        `;
      }
    }

    function renderAllSlides(lang) {
      for (let i = 1; i <= totalSlides; i++) {
        renderSlideContent(i, lang);
      }
      const t = deckTranslations[lang];

      document.title = lang === "en"
        ? "Health Vibe AI — Pitch Deck (Executive Presentation)"
        : "Health Vibe AI — Pitch Deck (العرض التقديمي)";
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) {
        metaDesc.setAttribute("content", lang === "en"
          ? "Executive clinical pitch deck for Health Vibe AI smart triage and respiratory clinical operating system."
          : "العرض التقديمي التنفيذي لمنظومة هيلث فايب للذكاء الاصطناعي السريري لعيادات الصدر والباطنة");
      }

      const headerSubtitle = document.getElementById("headerDeckSubtitle");
      if (headerSubtitle) headerSubtitle.textContent = t.deckSubtitle;

      const langBtn = document.getElementById("btnLangToggle");
      if (langBtn) {
        langBtn.textContent = t.langToggleBtn;
        langBtn.title = lang === "ar" ? "Switch to English presentation" : "التبديل إلى العرض باللغة العربية";
        langBtn.setAttribute("aria-label", lang === "ar" ? "Switch to English presentation" : "التبديل إلى العرض باللغة العربية");
      }

      const portalBtn = document.getElementById("headerClinicPortal");
      if (portalBtn) {
        portalBtn.textContent = t.clinicPortalBtn;
        portalBtn.title = lang === "en" ? "Go to B2B Clinic Portal" : "الانتقال إلى بوابة العيادات";
      }

      const fsBtn = document.getElementById("headerFullscreenBtn");
      if (fsBtn) {
        fsBtn.textContent = t.fullscreenBtn;
        fsBtn.title = lang === "en" ? "Toggle fullscreen" : "ملء الشاشة";
      }

      const indicator = document.querySelector(".slide-indicator");
      if (indicator) {
        indicator.innerHTML = `${t.slideLabel} <span id="currentSlideNum">${currentSlide}</span> ${t.ofLabel} <span id="totalSlidesNum">${totalSlides}</span>`;
      }

      const prevBtn = document.getElementById("btnPrevSlide");
      const nextBtn = document.getElementById("btnNextSlide");
      if (prevBtn) {
        document.getElementById("btnPrevSlide").textContent = lang === "en" ? "←" : "→";
        prevBtn.title = lang === "en" ? "Previous slide (Left Arrow)" : "الشريحة السابقة (السهم الأيمن)";
        prevBtn.setAttribute("aria-label", lang === "en" ? "Previous slide" : "الشريحة السابقة");
      }
      if (nextBtn) {
        document.getElementById("btnNextSlide").textContent = lang === "en" ? "→" : "←";
        nextBtn.title = lang === "en" ? "Next slide (Right Arrow)" : "الشريحة التالية (السهم الأيسر)";
        nextBtn.setAttribute("aria-label", lang === "en" ? "Next slide" : "الشريحة التالية");
      }

      const slideDotsNav = document.getElementById("slideDotsContainer");
      if (slideDotsNav) {
        slideDotsNav.setAttribute("aria-label", lang === "en" ? "Presentation slides navigation" : "شرائح العرض التقديمي");
        document.querySelectorAll(".slide-dot").forEach((dot) => {
          const num = parseInt(dot.getAttribute("data-goto"), 10);
          const sTitle = (deckTranslations[lang] && deckTranslations[lang].slides[num]) ? deckTranslations[lang].slides[num].title : "";
          dot.title = lang === "en" ? `Slide ${num}: ${sTitle}` : `الشريحة ${num}: ${sTitle}`;
          dot.setAttribute("aria-label", lang === "en" ? `Slide ${num}` : `الشريحة ${num}`);
        });
      }
    }

    function applyDeckLang(lang) {
      isEnglish = lang === "en";
      document.documentElement.lang = lang;
      document.documentElement.dir = isEnglish ? "ltr" : "rtl";
      if (document.body) {
        document.body.dir = isEnglish ? "ltr" : "rtl";
      }

      try {
        localStorage.setItem("hv_lang", lang);
        localStorage.setItem("hv_deck_lang", lang);
      } catch (e) {}

      // Preserve active slide index consistently
      const preservedSlide = (currentSlide >= 1 && currentSlide <= totalSlides) ? currentSlide : 1;
      renderAllSlides(lang);
      showSlide(preservedSlide);
    }

    function toggleDeckLang() {
      const nextLang = isEnglish ? "ar" : "en";
      applyDeckLang(nextLang);
    }

    function initDeckLanguage() {
      let lang = "ar";
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const urlLang = (urlParams.get("lang") || "").toLowerCase().trim();
        if (urlLang === "en" || urlLang === "ar") {
          lang = urlLang;
        } else {
          const stored = localStorage.getItem("hv_deck_lang") || localStorage.getItem("hv_lang");
          if (stored === "en" || stored === "ar") {
            lang = stored;
          } else {
            // First visit device auto-detection per PRD 5.1
            const navLang = (typeof navigator !== "undefined" && (navigator.language || (navigator.languages && navigator.languages[0])) || "").toLowerCase().trim();
            lang = navLang.startsWith("ar") ? "ar" : "en";
          }
        }

        // Support direct slide deep link e.g. ?slide=4 or #4
        const urlSlide = parseInt(urlParams.get("slide") || window.location.hash.replace("#", "").replace("slide-", ""), 10);
        if (!isNaN(urlSlide) && urlSlide >= 1 && urlSlide <= totalSlides) {
          currentSlide = urlSlide;
        }
      } catch (e) {
        lang = "ar";
      }
      applyDeckLang(lang);
    }

    function showSlide(n) {
      if (n < 1) n = 1;
      if (n > totalSlides) n = totalSlides;
      currentSlide = n;

      document.querySelectorAll(".slide").forEach((s) => s.classList.remove("active"));
      const activeEl = document.querySelector(`.slide[data-slide="${currentSlide}"]`);
      if (activeEl) activeEl.classList.add("active");

      const currentNumEl = document.getElementById("currentSlideNum");
      if (currentNumEl) currentNumEl.textContent = currentSlide;

      const prevBtn = document.getElementById("btnPrevSlide");
      const nextBtn = document.getElementById("btnNextSlide");
      if (prevBtn) prevBtn.disabled = currentSlide === 1;
      if (nextBtn) nextBtn.disabled = currentSlide === totalSlides;

      const pct = (currentSlide / totalSlides) * 100;
      const progressEl = document.getElementById("deckProgressBar");
      if (progressEl) progressEl.style.width = `${pct}%`;

      // Update slide dots active state
      document.querySelectorAll(".slide-dot").forEach((dot) => {
        const target = parseInt(dot.getAttribute("data-goto"), 10);
        if (target === currentSlide) {
          dot.classList.add("active");
          dot.setAttribute("aria-current", "step");
        } else {
          dot.classList.remove("active");
          dot.removeAttribute("aria-current");
        }
      });
    }

    function nextSlide() {
      if (currentSlide < totalSlides) {
        showSlide(currentSlide + 1);
      }
    }

    function prevSlide() {
      if (currentSlide > 1) {
        showSlide(currentSlide - 1);
      }
    }

    // Export navigation functions to window for onclick and external controllers
    window.nextSlide = nextSlide;
    window.prevSlide = prevSlide;
    window.showSlide = showSlide;
    window.toggleDeckLang = toggleDeckLang;

    // Attach click listeners to all slide dots for direct jump (1..11)
    document.querySelectorAll(".slide-dot").forEach((dot) => {
      dot.addEventListener("click", (e) => {
        e.preventDefault();
        const target = parseInt(dot.getAttribute("data-goto"), 10);
        if (!isNaN(target)) {
          showSlide(target);
        }
      });
    });

    // Attach direct DOM event listeners to guarantee execution regardless of inline handlers
    const prevBtnEl = document.getElementById("btnPrevSlide");
    if (prevBtnEl) {
      prevBtnEl.addEventListener("click", (e) => {
        e.preventDefault();
        prevSlide();
      });
    }

    const nextBtnEl = document.getElementById("btnNextSlide");
    if (nextBtnEl) {
      nextBtnEl.addEventListener("click", (e) => {
        e.preventDefault();
        nextSlide();
      });
    }

    // Keyboard navigation (Arrow keys, Space, PageUp, PageDown)
    document.addEventListener("keydown", (e) => {
      // Ignore if user is inside an input or textarea
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;

      const isRtl = document.documentElement.dir === "rtl" || (document.body && document.body.dir === "rtl");

      if (e.key === "ArrowRight" || e.keyCode === 39) {
        e.preventDefault();
        isRtl ? prevSlide() : nextSlide();
      } else if (e.key === "ArrowLeft" || e.keyCode === 37) {
        e.preventDefault();
        isRtl ? nextSlide() : prevSlide();
      } else if (e.key === " " || e.key === "PageDown" || e.keyCode === 32 || e.keyCode === 34) {
        e.preventDefault();
        nextSlide();
      } else if (e.key === "PageUp" || e.keyCode === 33) {
        e.preventDefault();
        prevSlide();
      } else if (e.key === "Home" || e.keyCode === 36) {
        e.preventDefault();
        showSlide(1);
      } else if (e.key === "End" || e.keyCode === 35) {
        e.preventDefault();
        showSlide(totalSlides);
      }
    });

    function toggleFullscreen() {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        if (document.exitFullscreen) document.exitFullscreen();
      }
    }
    window.toggleFullscreen = toggleFullscreen;

    // Initialize Deck with language and initial slide
    initDeckLanguage();
  
