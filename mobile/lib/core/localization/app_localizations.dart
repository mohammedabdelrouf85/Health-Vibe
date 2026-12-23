import 'package:flutter/material.dart';

class AppLocalizations {
  final Locale locale;

  AppLocalizations(this.locale);

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations) ??
        AppLocalizations(const Locale('ar'));
  }

  static const LocalizationsDelegate<AppLocalizations> delegate = _AppLocalizationsDelegate();

  bool get isRtl => locale.languageCode == 'ar';

  static final Map<String, Map<String, String>> _localizedValues = {
    'ar': {
      // General & Nav
      'app_name': 'Health Vibe AI',
      'app_tagline': 'منصة التقييم السريري والتنفسي الذكي',
      'home': 'الرئيسية',
      'assessments': 'التقييمات',
      'review_status': 'حالة المراجعة',
      'reports': 'التقارير الطبية',
      'profile': 'الملف الشخصي',
      'language': 'اللغة',
      'arabic': 'العربية',
      'english': 'English',
      'logout': 'تسجيل الخروج',
      'cancel': 'إلغاء',
      'confirm': 'تأكيد',
      'back': 'رجوع',
      'submit': 'إرسال',
      'loading': 'جاري التحميل...',
      'error': 'حدث خطأ',
      'retry': 'إعادة المحاولة',
      'save': 'حفظ',

      // Auth / Sign In
      'sign_in_title': 'تسجيل الدخول',
      'sign_in_subtitle': 'قم بتسجيل الدخول للوصول إلى استشاراتك الطبية وتقاريرك المعتمدة',
      'email_label': 'البريد الإلكتروني',
      'email_hint': 'name@example.com',
      'password_label': 'كلمة المرور',
      'password_hint': '••••••••',
      'sign_in_button': 'دخول إلى المنظومة',
      'quick_demo_patient': 'دخول تجريبي (مريض)',
      'quick_demo_doctor': 'دخول تجريبي (طبيب معتمد)',
      'invalid_credentials': 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
      'email_required': 'يرجى إدخال البريد الإلكتروني',
      'password_required': 'يرجى إدخال كلمة المرور',
      'server_auth_note': 'يتم التحقق من الصلاحيات والوصول بصورة مشفرة عبر خادم Health Vibe',

      // Assessment Flow
      'assessment_title': 'التقييم التنفسي السريري',
      'assessment_subtitle': 'إدخال العلامات الحيوية والأعراض السريرية',
      'step_vitals': 'العلامات الحيوية',
      'step_symptoms': 'الأعراض التنفسية',
      'step_history': 'التاريخ المرضي',
      'step_review': 'مراجعة وإرسال',

      // Vitals
      'oxygen_level': 'نسبة تشبع الأكسجين (SpO2)',
      'oxygen_hint': 'مثال: 97',
      'temperature': 'درجة حرارة الجسم (°C)',
      'temperature_hint': 'مثال: 37.2',
      'respiratory_rate': 'معدل التنفس (نَفَس/دقيقة)',
      'respiratory_rate_hint': 'مثال: 18',
      'vital_normal': 'ضمن المعدل الطبيعي',
      'vital_low_oxygen': 'تحذير: نقص أكسجين متوسط (أقل من 92%)',
      'vital_critical_oxygen': 'طوارئ: نقص أكسجين حاد (أقل من 88%)',

      // Symptoms
      'breathing_difficulty': 'صعوبة أو ضيق في التنفس',
      'cough_severity': 'شدة السعال (الكحة)',
      'chest_pain': 'ألم أو ضغط في الصدر',
      'symptom_progression': 'تطور الأعراض السريرية',
      'symptom_duration': 'مدة استمرار الأعراض (بالأيام)',
      'none': 'لا يوجد',
      'mild': 'خفيفة',
      'moderate': 'متوسطة',
      'severe': 'شديدة',
      'improving': 'في تحسن',
      'stable': 'مستقرة',
      'worsening': 'في تدهور',
      'yes': 'نعم',
      'no': 'لا',
      'unknown': 'غير متأكد',

      // Risk Factors & History
      'asthma_copd': 'تاريخ ربو أو مرض رئوي مزمن (COPD)',
      'recent_infection': 'إصابة أو عدوى تنفسية حديثة خلال 14 يوماً',
      'current_medications': 'الأدوية الحالية (إن وجدت)',
      'patient_notes': 'ملاحظات إضافية يود المريض توضيحها',

      // Consent
      'privacy_consent_title': 'الموافقة على المعالجة الطبية وسياسة الخصوصية',
      'privacy_consent_desc': 'أوافق على معالجة البيانات الصحية لأغراض الفرز السريري والمراجعة من قبل أطباء معتمدين.',

      // Emergency Safeguard
      'emergency_warning_title': 'تنبيه سريري طارئ',
      'emergency_warning_desc': 'تشير القياسات المدخلة إلى نقص حاد في الأكسجين أو أعراض تنفسية حرجة تتطلب التدخل الطبي العاجل أو التوجه لأقرب قسم طوارئ فوراً.',
      'emergency_hotline': 'الخط الساخن للطوارئ: 123 (مصر) / 997 (السعودية)',
      'emergency_proceed': 'المتابعة مع إرسال بلاغ أولوية قصوى',

      // Review Status
      'status_pending': 'بانتظار المراجعة السريرية',
      'status_under_review': 'قيد الفحص السريري من قبل الطبيب',
      'status_approved': 'تم الاعتماد الطبي بنجاح',
      'status_needs_followup': 'مطلوب استكمال بيانات طبية',
      'status_closed': 'مكتمل ومغلق',
      'assigned_doctor': 'الطبيب المشرف المسند',
      'assigned_clinic': 'العيادة الطبية',
      'case_id': 'رقم الحالة',
      'submitted_at': 'وقت التقديم',
      'no_active_cases': 'لا توجد تقييمات حالية قيد المراجعة',
      'start_new_assessment': 'بدء تقييم تنفسي جديد',

      // Clinical Reports
      'report_title': 'التقرير الطبي السريري المعتمد',
      'report_reference': 'المرجع الرقمي للتقرير',
      'doctor_credentials': 'بيانات وترخيص الطبيب المعتمد',
      'doctor_license': 'رقم الترخيص الطبي',
      'doctor_name': 'اسم الطبيب',
      'clinical_findings': 'النتائج والملاحظات السريرية',
      'official_diagnosis': 'التشخيص الطبي المعتمد',
      'prescribed_rx': 'الوصفة الطبية والتوصيات العلاجية',
      'triage_summary': 'ملخص الفرز الذكي',
      'verify_report_online': 'التحقق من صحة التقرير عبر بوابة Health Vibe',
      'report_disclaimer': 'إخلاء مسؤولية طبي وقانوني إلزامي (HealthVibe Clinical Governance): هذا التقرير الطبي وسجل التقييم السريري مُعد ومُعتمد لأغراض التقييم والمتابعة الصحية والاسترشاد الطبي بناءً على المؤشرات الحيوية والأعراض المدخلة. لا يُعد هذا التقرير بديلاً عن الفحص السريري المباشر أو الطوارئ الطبية الحرجة. في حال شعرت بضيق تنفس حاد، ألم شديد بالصدر، أو أي أعراض طارئة تهدد الحياة، يرجى التوجه فوراً لأقرب قسم طوارئ أو الاتصال بالإسعاف (997 / 123 / 911).',
      'buoy_disclaimer_title': 'إخلاء مسؤولية طبي وقانوني إلزامي (HealthVibe)',
      'buoy_emergency_callout': 'في حال الطوارئ الحادة اتصل بالإسعاف (997 / 123 / 911)',
      'rology_footer_title': 'تذييل التحقق ونموذج الذكاء الاصطناعي (HealthVibe)',
      'rology_governance_badge': 'إصدارات التقرير والتحقق - هيلث فايب',
      'rology_model_version': 'إصدار النموذج الذكي:',
      'rology_scan_prompt': 'امسح رمز QR للتحقق الإلكتروني من صحة التقرير',
      'altibbi_rtl_pdf_badge': 'تقرير باللغة العربية (HealthVibe)',
      'altibbi_rtl_watermark': 'نسخة إلكترونية باللغة العربية',
      'docus_english_pdf_badge': 'تقرير هيلث فايب بالإنجليزية',
      'docus_english_watermark': 'نسخة إنجليزية من التقرير (HealthVibe)',
      'onemedical_timeline_badge': 'الخط الزمني للتقييمات السابقة (HealthVibe Longitudinal Timeline)',
      'onemedical_timeline_watermark': 'سجل تاريخي تراكمي يوضح تاريخ التقييم، الوحدة الطبية، درجة الخطورة، والطبيب المراجع',
      'propeller_vitals_trend_badge': 'رسوم بيانية لتطور المؤشرات الحيوية (HealthVibe Vitals Trajectory)',
      'propeller_vitals_trend_watermark': 'منحنى بياني لتغير نسبة الأكسجين SpO2 وشدة ضيق التنفس عبر التقييمات المتتالية لمتابعة استجابة المريض للعلاج',
      'practo_medications_badge': 'سجل الأدوية المزمنة والبخاخات (HealthVibe Medications Ledger)',
      'practo_medications_watermark': 'سجل الأدوية الحالية والجرعات ومواعيد البخاخات التنفسية لمطابقة وتوفيق العلاج أمام الطبيب المراجع',
      'healthtag_allergies_badge': 'سجل الحساسية (HealthVibe Allergies)',
      'healthtag_allergies_watermark': 'تنبيه سريري فوري وإبراز الحساسيات الدوائية والغذائية المحظورة وموانع الاستخدام لتفادي الأخطاء الطبية',
      'teladoc_history_badge': 'سجل الأمراض المزمنة والعمليات (HealthVibe)',
      'teladoc_history_watermark': 'التوثيق الطبي الدائم للأمراض المزمنة (الربو، السكري، الضغط، أمراض القلب) والعمليات الجراحية السابقة',
      'doctolib_email_share_badge': 'مشاركة التقرير عبر البريد المشفر (HealthVibe)',
      'doctolib_email_share_watermark': 'المشاركة بالبريد غير متاحة بعد',
      'doctolib_appointments_badge': 'سجل زيارات العيادات والمواعيد المرتبطة (HealthVibe Care Journey)',
      'doctolib_appointments_watermark': 'ربط كل تقرير تقييم بالموعد الطبي المحجوز في العيادة لتتبع مسار العلاج بالكامل',
      'vezeeta_whatsapp_share_badge': 'مشاركة التقرير عبر واتساب (HealthVibe)',
      'vezeeta_whatsapp_share_watermark': 'المشاركة بواتساب غير متاحة بعد',
      'kry_sms_share_badge': 'إشعار الرسائل النصية الآمنة (HealthVibe)',
      'kry_sms_share_watermark': 'الإشعار برسالة نصية غير متاح بعد',
      'onemedical_full_history_export_badge': 'تصدير ملخص السجل الطبي الكامل للمستشفيات الخارجية (HealthVibe)',
      'onemedical_full_history_export_watermark': 'ملف سريري موحد وشامل لكافة التقييمات السابقة والمؤشرات الحيوية لتقديمه عند زيارة مستشفى خارجي',
      'amwell_archival_badge': 'أرشيف التقارير (HealthVibe)',
      'amwell_archival_watermark': 'حفظ نسخ من التقارير المعتمدة',
      'healthtag_emergency_badge': 'بطاقة الطوارئ الطبية السريعة (HealthVibe Emergency Health ID)',
      'healthtag_emergency_watermark': 'بيانات الإسعاف والإنقاذ الطبي الفوري: فصيلة الدم، الحساسية، والأمراض المزمنة للطوارئ السريرية',
      'vezeeta_feedback_badge': 'تقييم وضوح التقرير والخدمة الطبية (HealthVibe 5-Star Feedback)',
      'vezeeta_feedback_watermark': 'مؤشر رضا المريض ووضوح التقرير السريري بالنجوم لقياس تجربة المريض وجودة الرعاية',
      'nuvoair_comparison_badge': 'مقارنة تقريرين جنباً إلى جنب (HealthVibe Longitudinal Comparison)',
      'nuvoair_comparison_watermark': 'مقارنة تقرير اليوم بتقرير الشهر الماضي لقياس التحسن السريري والاستجابة العلاجية بدقة',
      'kry_large_touch_targets_badge': 'عناصر التحكم والأزرار اللمسية الكبيرة (HealthVibe Large Touch Controls)',
      'kry_large_touch_targets_watermark': 'تصميم واجهة متوافقة مع كبار السن ومرضى ضيق التنفس بأزرار لا تقل عن 48x48 بكسل لمنع الأخطاء اللمسية',
      'altibbi_pwa_install_badge': 'تطبيق الويب التقدمي (HealthVibe PWA Support)',
      'altibbi_pwa_install_watermark': 'تثبيت منصة HealthVibe AI كأيقونة على الهاتف والعمل دون اتصال في مصر والشرق الأوسط',
      'vezeeta_optimizer_badge': 'مُحسّن سرعة الموبايل في مصر (HealthVibe 3G/4G Speed Optimizer)',
      'vezeeta_optimizer_watermark': 'فتح الشاشات الأساسية في أقل من ثانيتين على شبكات المحمول المصرية مع ضغط WebP وتأجيل الحزم',
                  'nuvoair_oximeter_guide_badge': 'دليل قياس الأكسجين البصري (HealthVibe Oximeter Guide)',
      'nuvoair_oximeter_guide_watermark': 'إرشادات بصرية لوضع الإصبع في جهاز قياس الأكسجين',
      'doctolib_autosave_badge': 'الحفظ التلقائي للمسودات (HealthVibe SafeSync)',
      'doctolib_autosave_watermark': 'حفظ تلقائي لحظي لمدخلات استمارة الأعراض وحمايتها من الضياع عند إغلاق المتصفح',
      'buoy_step_progress_badge': 'شريط تقدم التقييم السريري (HealthVibe Step Progress)',
      'buoy_step_progress_watermark': 'مؤشر إنجاز مرحلي واضح يوضح الخطوة الحالية ونسبة الإكمال لتقليل معدل ترك استمارة الأعراض',

      // Push Notifications
      'notification_permission_title': 'الإشعارات الفورية والتحديثات الطبية',
      'notification_permission_desc': 'استلم تنبيهات فورية عند قيام الطبيب باعتماد تقريرك أو طلب متابعة لحالتك، مع مراعاة سرية البيانات الصحية التامة.',
      'enable_notifications': 'تفعيل التنبيهات',
      'notifications_enabled_toast': 'تم تفعيل التنبيهات الفورية بنجاح',
      'push_phi_protection_note': 'لا تحتوي الإشعارات على أي بيانات تشخيصية حفاظاً على خصوصيتك.',
    },
    'en': {
      // General & Nav
      'app_name': 'Health Vibe AI',
      'app_tagline': 'Smart Respiratory Clinical Assessment Platform',
      'home': 'Home',
      'assessments': 'Assessments',
      'review_status': 'Review Status',
      'reports': 'Medical Reports',
      'profile': 'Profile',
      'language': 'Language',
      'arabic': 'العربية',
      'english': 'English',
      'logout': 'Sign Out',
      'cancel': 'Cancel',
      'confirm': 'Confirm',
      'back': 'Back',
      'submit': 'Submit',
      'loading': 'Loading...',
      'error': 'Error occurred',
      'retry': 'Retry',
      'save': 'Save',

      // Auth / Sign In
      'sign_in_title': 'Sign In',
      'sign_in_subtitle': 'Sign in to access your clinical assessments and certified reports',
      'email_label': 'Email Address',
      'email_hint': 'name@example.com',
      'password_label': 'Password',
      'password_hint': '••••••••',
      'sign_in_button': 'Sign In to Health Vibe',
      'quick_demo_patient': 'Demo Login (Patient)',
      'quick_demo_doctor': 'Demo Login (Doctor)',
      'invalid_credentials': 'Invalid email address or password',
      'email_required': 'Please enter an email address',
      'password_required': 'Please enter your password',
      'server_auth_note': 'Permissions and access are encrypted & enforced by Health Vibe Server',

      // Assessment Flow
      'assessment_title': 'Respiratory Clinical Assessment',
      'assessment_subtitle': 'Enter vital measurements and clinical symptoms',
      'step_vitals': 'Vital Signs',
      'step_symptoms': 'Symptoms',
      'step_history': 'Medical History',
      'step_review': 'Review & Submit',

      // Vitals
      'oxygen_level': 'Oxygen Saturation (SpO2 %)',
      'oxygen_hint': 'e.g. 97',
      'temperature': 'Body Temperature (°C)',
      'temperature_hint': 'e.g. 37.2',
      'respiratory_rate': 'Respiratory Rate (breaths/min)',
      'respiratory_rate_hint': 'e.g. 18',
      'vital_normal': 'Within Normal Range',
      'vital_low_oxygen': 'Warning: Moderate Hypoxia (< 92%)',
      'vital_critical_oxygen': 'Emergency: Critical Hypoxia (< 88%)',

      // Symptoms
      'breathing_difficulty': 'Shortness of Breath',
      'cough_severity': 'Cough Severity',
      'chest_pain': 'Chest Pain / Pressure',
      'symptom_progression': 'Symptom Progression',
      'symptom_duration': 'Symptom Duration (Days)',
      'none': 'None',
      'mild': 'Mild',
      'moderate': 'Moderate',
      'severe': 'Severe',
      'improving': 'Improving',
      'stable': 'Stable',
      'worsening': 'Worsening',
      'yes': 'Yes',
      'no': 'No',
      'unknown': 'Uncertain',

      // Risk Factors & History
      'asthma_copd': 'History of Asthma or COPD',
      'recent_infection': 'Recent Respiratory Infection (past 14 days)',
      'current_medications': 'Current Medications (if any)',
      'patient_notes': 'Additional Patient Notes',

      // Consent
      'privacy_consent_title': 'Consent to Clinical Processing & Privacy Policy',
      'privacy_consent_desc': 'I consent to data processing for AI-assisted clinical triage and physician review.',

      // Emergency Safeguard
      'emergency_warning_title': 'Clinical Emergency Alert',
      'emergency_warning_desc': 'Entered vitals indicate critical hypoxia or severe respiratory symptoms requiring immediate emergency medical care.',
      'emergency_hotline': 'Emergency Hotlines: 123 (EG) / 997 (SA) / 911 (US)',
      'emergency_proceed': 'Proceed with Critical Priority Alert',

      // Review Status
      'status_pending': 'Pending Clinical Review',
      'status_under_review': 'Under Review by Attending Physician',
      'status_approved': 'Clinically Approved & Certified',
      'status_needs_followup': 'Additional Information Requested',
      'status_closed': 'Case Completed & Closed',
      'assigned_doctor': 'Assigned Doctor',
      'assigned_clinic': 'Clinical Center',
      'case_id': 'Case Reference',
      'submitted_at': 'Submitted',
      'no_active_cases': 'No active assessments in review queue',
      'start_new_assessment': 'Start New Assessment',

      // Clinical Reports
      'report_title': 'Certified Clinical Report',
      'report_reference': 'Report Reference',
      'doctor_credentials': 'Attending Physician Credentials',
      'doctor_license': 'Medical License No.',
      'doctor_name': 'Doctor Name',
      'clinical_findings': 'Clinical Findings & Analysis',
      'official_diagnosis': 'Official Diagnosis',
      'prescribed_rx': 'Prescriptions & Treatment Plan',
      'triage_summary': 'AI Triage Summary',
      'verify_report_online': 'Verify Report on Health Vibe Portal',
      'report_disclaimer': 'This certified clinical report was reviewed and signed by a licensed physician via Health Vibe AI.',
      'buoy_disclaimer_title': 'Mandatory Medical & Legal Disclaimer (HealthVibe)',
      'buoy_emergency_callout': 'In acute medical emergencies call ambulance (911 / 997 / 123)',
      'rology_footer_title': 'Report Verification & AI Model (HealthVibe)',
      'rology_governance_badge': 'HealthVibe report versions and verification',
      'rology_model_version': 'AI Model Version:',
      'rology_scan_prompt': 'Scan QR Code to verify clinical authenticity',
      'altibbi_rtl_pdf_badge': 'HealthVibe Arabic report',
      'altibbi_rtl_watermark': 'Arabic electronic copy',
      'docus_english_pdf_badge': 'HealthVibe English report',
      'docus_english_watermark': 'English copy of the report (HealthVibe)',
      'onemedical_timeline_badge': 'HealthVibe Longitudinal Clinical History & Patient Health Timeline',
      'onemedical_timeline_watermark': 'Longitudinal Encounter Tracking — Assessment Date, Medical Unit, Severity, and Attending Doctor',
      'propeller_vitals_trend_badge': 'HealthVibe Longitudinal Biomarkers & Vitals Trajectory',
      'propeller_vitals_trend_watermark': 'Continuous SpO2 & Dyspnea trajectory curves tracking therapeutic response across consecutive clinical encounters',
      'practo_medications_badge': 'HealthVibe Chronic Medications & Inhalers Ledger',
      'practo_medications_watermark': 'Active chronic medications, inhaler regimens, dosages, and adherence schedule for clinical reconciliation',
      'healthtag_allergies_badge': 'HealthVibe Allergies',
      'healthtag_allergies_watermark': 'Critical clinical hypersensitivities, contraindications, and allergen avoidance rules for patient safety',
      'teladoc_history_badge': 'HealthVibe Chronic & Surgical History',
      'teladoc_history_watermark': 'Permanent clinical documentation of chronic conditions (Asthma, Diabetes, Hypertension, CVD) and prior surgical procedures',
      'doctolib_email_share_badge': 'HealthVibe Encrypted Email Dispatch',
      'doctolib_email_share_watermark': 'Email sharing is not available yet',
      'doctolib_appointments_badge': 'HealthVibe Care Journey & Linked Clinic Visits',
      'doctolib_appointments_watermark': 'Connecting clinical assessment reports with booked clinic appointments for complete care journey tracking',
      'vezeeta_whatsapp_share_badge': 'HealthVibe WhatsApp sharing',
      'vezeeta_whatsapp_share_watermark': 'WhatsApp sharing is not available yet',
      'kry_sms_share_badge': 'HealthVibe Secure SMS Notification',
      'kry_sms_share_watermark': 'SMS notices are not available yet',
      'onemedical_full_history_export_badge': 'HealthVibe Comprehensive Patient Health Summary & Dossier',
      'onemedical_full_history_export_watermark': 'Unified longitudinal clinical export of prior assessments, medications, and vitals for hospital intake',
      'amwell_archival_badge': 'HealthVibe report archive',
      'amwell_archival_watermark': 'Copies of approved reports are kept',
      'healthtag_emergency_badge': 'HealthVibe Emergency Health ID & Fast Triage Pass',
      'healthtag_emergency_watermark': 'Immediate First-Responder & Paramedic Resuscitation Profile: Blood Type, Allergies & Critical Contacts',
      'vezeeta_feedback_badge': 'HealthVibe 5-Star Report Clarity & Service Feedback',
      'vezeeta_feedback_watermark': 'Patient satisfaction index and 5-star report clarity metric measuring clinical comprehension and care experience',
      'nuvoair_comparison_badge': 'HealthVibe Side-by-Side Dual Clinical Report Comparison',
      'nuvoair_comparison_watermark': 'Longitudinal respiratory comparison evaluating therapeutic delta between baseline and current clinical reports',
      'kry_large_touch_targets_badge': 'HealthVibe Large Touch Controls & Accessibility',
      'kry_large_touch_targets_watermark': 'Accessible mobile interface with >= 48x48px touch targets designed for seniors and acute dyspnea patients',
      'altibbi_pwa_install_badge': 'HealthVibe Mobile Progressive Web App (PWA)',
      'altibbi_pwa_install_watermark': 'Direct mobile home screen PWA installation with offline clinical triage support across MENA',
      'vezeeta_optimizer_badge': 'HealthVibe 3G/4G Mobile Speed & Asset Optimizer',
      'vezeeta_optimizer_watermark': 'Sub-2-second load times on Egyptian mobile networks via modern WebP/AVIF compression and deferred JS',
                  'nuvoair_oximeter_guide_badge': 'HealthVibe Visual Oximeter Guidance',
      'nuvoair_oximeter_guide_watermark': 'Visual guidance for placing the finger in the oximeter',
      'doctolib_autosave_badge': 'HealthVibe Real-Time Draft SafeSync & Autosave',
      'doctolib_autosave_watermark': 'Real-time debounced draft autosave preserving symptom intake against accidental browser closures',
      'buoy_step_progress_badge': 'HealthVibe Step Progress Bar & Clinical Intake',
      'buoy_step_progress_watermark': 'Visual multi-step progress indicator reducing symptom assessment abandonment with real-time completion status',

      // Push Notifications
      'notification_permission_title': 'Push Notifications & Clinical Updates',
      'notification_permission_desc': 'Receive immediate alerts when your attending doctor certifies your report or requests follow-up, with zero PHI leakage.',
      'enable_notifications': 'Enable Notifications',
      'notifications_enabled_toast': 'Push notifications successfully activated',
      'push_phi_protection_note': 'Notifications contain no protected health information for your privacy.',
    },
  };

  String translate(String key) {
    return _localizedValues[locale.languageCode]?[key] ??
        _localizedValues['en']?[key] ??
        key;
  }
}

class _AppLocalizationsDelegate extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  bool isSupported(Locale locale) => ['ar', 'en'].contains(locale.languageCode);

  @override
  Future<AppLocalizations> load(Locale locale) async {
    return AppLocalizations(locale);
  }

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}
