/**
 * One language at a time. Many labels in the app carry both languages, such as "الجنس (Biological Sex)".
 * In Arabic this removes the English copy, and in English the Arabic one.
 *
 * It changes only wording that is listed here, and only on labels, headings, buttons and other text that ships
 * with the page. Names, medicines, abbreviations (SpO2, BMI, COPD) and anything written by a patient or a
 * doctor are left exactly as they are.
 */
(function () {
  "use strict";
  // English copies that may be removed next to their Arabic label.
  var COPIES = new Set(["ACCOUNT_DELETED", "AI Differential Classifier", "AI Triage", "AI Triage & Classification", "AR / EN", "AUDIT_EXPORTED", "Account & Data Deletion", "Account Recovery", "Accuracy", "Active", "Active Co-Branded", "Active Sessions & Security", "Actor", "Acute Bronchitis", "Acute Hypoxemia Guard", "Add to Calendar", "Add to Home Screen", "Admin", "Admin Report", "Admin Verification Queue", "Afternoon", "Age & DOB", "All", "All Categories", "All Clinics", "All Conditions", "All Events", "All Modalities", "All Priorities", "All Scopes", "All Specialties", "All Status", "All Statuses", "All Tiers", "All Time", "All Verified & Regular Users", "Anaphylaxis Risk", "Anonymization", "App", "Append-Only", "Application", "Appointment Calendar Analytics", "Appointment Pass", "Appointments", "Approval", "Approve", "Approved", "Archived", "Arm", "Ask assistant", "Assessments", "Assigned Patients Directory", "Asthma", "Attending Physician & Clinic", "Auscultation", "Automated Restore Drill", "Available Clinical Modules", "B2B Subscription Management", "Back to sign in", "Backup & Disaster Recovery", "Biologic", "Biological Sex", "Biometrics & BMI", "Black Box Warning", "Bluetooth Cuff", "Bradypnea", "Bronchial Asthma", "Bronchial Hyperresponsiveness", "Bronchodilators & Inhalers", "Bug Report", "CASE_APPROVED", "CASE_REJECTED", "CONSENT_GRANTED", "CONSENT_WITHDRAWN", "CT Plain", "CT Thorax Plain", "CT with Contrast", "CXR PA & Lateral", "Cache", "Cancel", "Canceled", "Candidate", "Cardiovascular Disease", "Category", "Certified Approved Reports History", "Certified Report & Rx", "Checkpoint", "Chest CT & X-Ray", "Chest CT Scan", "Chest Pain", "Chest Ultrasound", "Chest X-Ray", "Chest X-Ray / CT Studio", "Chest X-Ray PA/Lat", "Choose scan files", "Chronic Conditions", "Clinic", "Clinic / Hospital Director Operations", "Clinic Admin", "Clinic Basic", "Clinic Branches", "Clinic Center", "Clinic On-Call Pool", "Clinic Pro", "Clinic Reading", "Clinical Assessment", "Clinical CMS", "Clinical Calibration Drift", "Clinical Confusion Matrix", "Clinical Decision Support", "Clinical Decision Support - CDSS", "Clinical Governance", "Clinical Justification", "Clinical KPIs", "Clinical Metric", "Clinical Operator Notes", "Clinical Physical Examination", "Clinical QA", "Clinical Reason for Rollback", "Clinical SLA", "Clinical Safety Officer", "Clinical Triage Support", "Clinical Turnaround Waterfall", "Clinical Walkthrough", "Clinical Worklist", "Close modal", "Co-Branded Active", "Co-Branded Medical Reports", "Co-Branded Reports", "Completed", "Concordance Rate", "Condition Scope", "Conditions", "Confirmation Step Before Submission", "Confirmed", "Contact Allergy", "Contact Support", "Controller", "Crackles / Rales", "Crashes", "Cryptographic Receipt", "Current active smoker", "Current smoker", "Currently Pregnant", "Customer Support", "Cyanosis", "Data Deletion Queue", "Data Portability", "Data Saver", "Date of Birth", "Daughter", "Deferred Bundles", "Delta", "Demo", "Demo Data", "Demo Sandbox", "Demographic Subgroup Fairness", "Development", "Diastolic", "Diff", "Digital Reports", "Directions", "Discharge", "Doctor", "Doctor Analytics", "Doctor Clinical KPIs", "Doctor Concordance", "Doctor Review", "Doctor Review Workflow", "Doctor Starter", "Doctor Verification & Approval", "Doctor name", "Draft", "Drug Allergies", "Drug Allergy", "Dry / Non-productive Cough", "Dyspnea", "Dyspnea on Exertion", "Edit", "Egypt Data Saver", "Eligible Enterprise", "Email", "Email Alert", "Emergency", "Emergency Escalation", "End-to-End Encryption", "English LTR PDF", "Enterprise", "Error Monitoring & Telemetry", "Eupnea", "Evening", "Event type", "Evidence Level", "Experimental", "F1-Score", "FILE_ACCESSED", "Fallback Plan", "False Positive Alert Spike", "False Positives", "Family Profiles", "Father", "Feature Request", "Female", "Files", "Film Invert", "Film Lightbox Studio", "Filter by clinic", "Filter by condition", "Filter by date", "Follow-up", "Follow-up Scheduled", "Food Allergy", "Former smoker", "Full Assessment Validation", "Full Medical History Export", "Full Name", "General Suggestion", "Gestational", "Get Directions", "Glass Health Enhanced Expert", "Glass Health Safe Hot-Swap Rollback", "Google Calendar Analytics", "Grandparent", "Guardrail Escalations", "HRCT Chest", "Header", "Health Vibe AI Bot", "Health Vibe Bot", "HealthVibe Arabic RTL PDF", "HealthVibe Care Journey", "HealthVibe Clinical Governance", "HealthVibe Emergency Medical ID", "HealthVibe English LTR PDF", "HealthVibe Fast Check-in QR", "HealthVibe Immutable Cloud Vault", "HealthVibe Longitudinal Comparison", "HealthVibe Longitudinal Timeline", "HealthVibe Model", "HealthVibe Patient Feedback", "HealthVibe Speed", "HealthVibe Standard", "HealthVibe Sync", "HealthVibe TTS", "HealthVibe Triage", "HealthVibe Voice", "Height & BMI", "Hemoptysis", "High Risk", "High-Fowler's / Tripod Position", "High-Risk", "High-Risk Alert", "Home Care", "Hospital Directives", "Hypertension", "Hypoxia / Hypoxemia", "Immutability", "In Progress", "In Review", "In-Clinic", "In-Clinic Consultation", "Inaccurate Information Report", "Inbox", "Indications", "Infant", "Inference Latency", "Infermedica Retraining Loop", "Infermedica Validation Summary", "Internal Medicine", "Invert Film", "Isabel Clinical Guideline", "KPI Dashboard", "Left Arm", "Legal Retention Policy", "Lightbox", "Lite Mode", "Live Clinical Deployment", "Live Clinical Triage Distribution", "Live Co-Branded Header Preview", "Live Demo", "Locked", "Log Blood Pressure", "Male", "Manual Log", "Mean Latency", "Medical Audit Trail", "Medical OCR", "Medical Profile Setup", "Medical Viewer & Radiology Analytics", "Medication & Rx Photo Analytics", "Medication Capture", "Medication Photos", "Medications", "Mild Sensitivity", "Modality", "Model A", "Model Audit & Rollback Log", "Model B", "Model Governance & Rollback", "Model Registry & Safe Rollback", "Model Registry Service", "Model Retraining", "Model Rollback", "Model Version Benchmark", "Model Version Benchmark Comparison", "Models Comparison Matrix", "Moderate Adverse Reaction", "Moderate Priority", "Moderate Reaction", "Modify & Approve", "Monthly", "Morning", "Mother", "Nebulizer", "Needs Retry", "Never smoked", "New", "Newest First", "Next of Kin", "Night", "No-Show", "No-Show Drop", "Not Pregnant", "Not Specified", "Notes", "Nurses", "Object Key", "Offline", "Oldest First", "Operations Admin", "Optional", "Oral Tablet", "Other", "Other Imaging / MRI", "Overrides", "Oxygen saturation", "PRD Primary Success Metric", "Parity", "Passive smoking", "Past Due", "Patient", "Patient & Family", "Patient Report", "Peak Flow - L/min", "Pediatric Care", "Pediatric Chest", "Pediatrics", "Pending Doctor Review", "Pending Review", "Pending Verification", "Period", "Photograph the lab result", "Photograph the scan", "Physician Consensus & Overrides", "Physician Feedback & Discrepancies", "Physician Performance", "Physicians", "Pilot Package", "Plan", "Pleth Wave", "Pocket ID", "Polyclinic", "Pop-ups", "Postpartum", "Pre-Visit Dossier", "Pre-Visit Triage", "Pre-diabetes", "Precision", "Precision / PPV", "Prediction Latency or Model Instability", "Privacy & Data Rights", "Private Cloud / On-Premise", "Production", "Production Active", "Productive Cough", "Professional", "Proning", "Publish Live", "Published", "Pulmonology", "Pulse", "Pulse / Heart Rate", "Pulse Oximeter", "Pursed-Lip Breathing", "Pyrexia", "Quarterly", "Quota", "RECORD_UPDATED", "RECORD_VIEWED", "REST APIs / Webhooks", "ROLE_CHANGED", "Radiology", "Rate Limits", "Red Flags", "Red-Flag Exclusion", "Red-Flag Triage", "Referral", "Regular", "Reject", "Rejected", "Relationship", "Reminders", "Reports", "Request Follow-up", "Request status", "Rescue / PRN", "Reset", "Respiratory Module", "Restore Test", "Retention Policy", "Review & Approve", "Review Notes & Clinical Rationale", "Reviewed Cases History", "Revision Summary", "Right Arm", "Right to Erasure", "Right to Erasure / GDPR Art. 17", "Role-Based Access", "Rollback Target", "Rolled Back", "Routine", "Routine Clinical Verification Maintenance", "Rule Engine Version", "SLA Benchmarks", "SaMD Class I/II", "Safety Guardrails", "Sales", "Sandbox", "Save", "Search FAQs", "Search clinics", "Search deletion requests", "Search doctor applications", "Search doctors", "Search patients", "Search reports", "Search the security log", "Search the table", "Search timeline", "Secondary", "Security Audit Log Viewer", "Security Token", "Senior Pulmonology Consultant", "Sensitivity", "Sensitivity / Recall", "Separation of Duties", "SessionStorage", "Severe / Anaphylaxis Risk", "Severe COPD Flare", "Severe Chest Indrawing", "Severe Risk", "Share", "Signed URLs", "Silent Chest", "Silent Hypoxia", "Smoking History", "Smoking History & Details", "Smoking details", "Snapshot ID", "Solo", "Solo Practice", "Son", "Source", "SpO2 Guard", "Spacer", "Specialty", "Specificity", "Specificity / TNR", "Spirometry", "Spouse", "Starter", "Status", "Step-by-Step Action Plan", "Subfebrile", "Submit Application", "Subscription status", "Super Admin", "Support", "Support Reference", "Systolic", "Tachypnea", "Target Audience", "Teleconsultation", "Teleconsultation Video", "Temp", "Today", "Toggle menu", "Toggle theme", "Tombstone", "Tombstones", "Trace ID", "Tracking Reference", "Triage", "Triage Officers", "Trial", "Trialing", "USER_SIGNED_IN", "USER_SIGNED_OUT", "Unique ID", "Unknown", "Usage & Conversion Analytics", "Users & Roles Governance", "Verification", "Verified", "Verified Baseline Production", "Version", "Version Diff & Lineage", "Viral URI", "Weekly", "Weight", "WhatsApp Bot", "Wheezing", "Zero FOIT", "Zero Loss", "Zero-Downtime Failover", "Zero-Downtime Hot-Swap Rollback", "Zero-PHI", "Zero-PHI In-Transit", "Zero-Trust", "Zero-Trust Data Isolation", "mMRC Dyspnea"]);
  // Labels that ship in English only.
  var ARABIC = {
    "Create Account": "إنشاء حساب",
    "Get Started": "ابدأ الآن",
    "Get started": "ابدأ الآن",
    "Medical Disclaimer": "إخلاء المسؤولية الطبية",
    "Preview Experience": "معاينة التجربة",
    "Privacy Policy": "سياسة الخصوصية",
    "Sign in": "تسجيل الدخول",
    "Terms of Use": "شروط الاستخدام",
    "Terms of Service": "شروط الخدمة",
    ", and": " و",
    "By continuing, you acknowledge and agree to our": "بالمتابعة فأنت توافق على",
    "Co-Branded AI Health System": "نظام صحي بشعار العيادة",
    "Gold Standard Baseline": "خط الأساس المرجعي",
    "Random Forest Pre-Triage": "فرز مبدئي بنموذج تعلم آلي",
    "Unavailable": "غير متاح",
    "User": "مستخدم",
    "© 2026. Clinical AI-assisted respiratory healthcare platform.": "© 2026. منصة رعاية تنفسية بمساعدة الذكاء الاصطناعي.",
    "Digital healthcare connecting patients with doctors before any final result": "رعاية صحية رقمية تربط المريض بالطبيب قبل أي نتيجة نهائية",
    "Dedicated Portals for Patients, Doctors, and Admins": "بوابات مخصصة للمرضى والأطباء والإدارة",
    "From breathing data to doctor-approved guidance": "من بيانات التنفس إلى إرشاد يعتمده الطبيب",
    "Set New Password": "تعيين كلمة مرور جديدة",
    "Zero Final Results Without Physician Verification": "لا نتيجة نهائية بدون اعتماد الطبيب",
    "Case Completion Rate": "",
    "Physician Response Time": "",
    "Report Turnaround (TAT)": "",
    "Respiratory Assessment": "تقييم التنفس",
    "Confirm New Password": "تأكيد كلمة المرور الجديدة",
    "New Password": "كلمة المرور الجديدة",
    "Enter your new password below.": "اكتب كلمة المرور الجديدة.",
    "A unified interface featuring email and Google authentication, automated role routing, and zero overlap between patient, physician, and administrative workflows.": "واجهة واحدة بالدخول بالبريد أو جوجل، توجّه كل حساب لمساحته دون تداخل بين المريض والطبيب والإدارة.",
    "Health Vibe AI unites clinical evaluation, physician review, verified reports, scheduling, and medical records into one seamless platform built for individuals and clinics.": "تجمع Health Vibe AI التقييم ومراجعة الطبيب والتقارير الموثقة والمواعيد والسجلات في منصة واحدة للأفراد والعيادات.",
    "Our platform clearly differentiates between pending, certified, and urgent cases, displaying clinical advisories prominently rather than burying them in terms.": "تفرّق المنصة بوضوح بين الحالات المعلقة والمعتمدة والعاجلة، وتعرض التنبيهات الطبية في مكان ظاهر.",
    "Submit symptoms and vitals, let the system prioritize the case, then wait for a licensed physician to review and release the final report.": "أدخل الأعراض والقياسات، ويرتب النظام أولوية الحالة، ثم يراجعها طبيب مرخص ويصدر التقرير النهائي.",
    "Loading Blood Disorders Module...": "جارٍ تحميل أمراض الدم…",
    "Loading Diabetes & Glycemic Management Module...": "جارٍ تحميل متابعة السكري…",
    "Loading Obesity & Metabolic Health Module...": "جارٍ تحميل متابعة الوزن…",
    "Loading persisted blood-pressure history...": "جارٍ تحميل سجل ضغط الدم…",
    "Oxygen 95% (Demo Data) - Moderate cough - 3 days": "أكسجين 95% (بيانات توضيحية) - سعال متوسط - 3 أيام",
    "Clinical Risk Rules Registry & Versioning Matrix": "سجل قواعد الخطورة السريرية وإصداراتها",
    "10 MB Max": "بحد أقصى 10 ميجابايت",
    "A doctor approves, asks follow-up, or escalates.": "يعتمد الطبيب أو يطلب متابعة أو يصعّد الحالة.",
    "AI does not make independent diagnoses": "الذكاء الاصطناعي لا يشخّص بمفرده",
    "AI-supported healthcare reviewed by doctors": "رعاية مدعومة بالذكاء الاصطناعي ويراجعها الأطباء",
    "Account Recovery & Contact": "استعادة الحساب والتواصل",
    "Accounts": "الحسابات",
    "Anthropometric & Medically Reviewable": "قياسات يراجعها الطبيب",
    "Assessments, certified reports, and appointment management": "التقييمات والتقارير المعتمدة وإدارة المواعيد",
    "Clinical review queue, approval controls, and patient notes": "قائمة المراجعة والاعتماد وملاحظات المرضى",
    "Concordance": "التطابق",
    "Configurable & Medically Reviewable": "قابلة للضبط ويراجعها الطبيب",
    "Doctor Review": "مراجعة الطبيب",
    "Enter oxygen, symptoms, history, and consent.": "أدخل الأكسجين والأعراض والتاريخ المرضي والموافقة.",
    "Enterprise clinical security": "أمان على مستوى المؤسسات الطبية",
    "First Respiratory Assessment Unit": "وحدة تقييم التنفس الأولى",
    "Guardrails": "حدود الأمان",
    "Healthcare provider? Doctor access is activated after credential verification.": "هل أنت طبيب؟ يُفعّل دخول الأطباء بعد التحقق من المستندات.",
    "Help Center & FAQs": "مركز المساعدة والأسئلة الشائعة",
    "How Health Vibe AI Works": "كيف تعمل Health Vibe AI",
    "In Review": "قيد المراجعة",
    "Latency": "زمن الاستجابة",
    "Lite": "الوضع الخفيف",
    "Mandatory physician review": "مراجعة الطبيب إلزامية",
    "New patient account": "حساب مريض جديد",
    "Non-validated rule indicator": "مؤشر قواعد غير معتمد",
    "Owner": "المالك",
    "Patient": "مريض",
    "Doctor": "طبيب",
    "Support": "الدعم",
    "Admin": "الإدارة",
    "Persisted Data Only": "بيانات محفوظة فقط",
    "Physician Approval": "اعتماد الطبيب",
    "Report": "التقرير",
    "Risk Assessment": "تقييم الخطورة",
    "Rule-based checks and an assistive model help order the cases for physician review (PRD 7.1).": "قواعد فحص ونموذج مساعد يرتبان الحالات لمراجعة الطبيب.",
    "SLA Compliant": "ضمن الوقت المستهدف",
    "SLA:": "الوقت المستهدف:",
    "Safety First": "السلامة أولًا",
    "Save New Password": "حفظ كلمة المرور الجديدة",
    "Secure account login": "دخول آمن للحساب",
    "Snap Med or Inhaler Photo": "صوّر الدواء أو البخاخة",
    "Specialist Review Required": "تلزم مراجعة أخصائي",
    "True Neg": "سلبي صحيح",
    "User verification, physician credentialing, branches, and AI metrics": "توثيق المستخدمين واعتماد الأطباء والفروع ومؤشرات النموذج",
    "Your certified report appears only after approval.": "يظهر تقريرك المعتمد بعد الاعتماد فقط.",
    "Human Radiologist Review": "مراجعة طبيب الأشعة",
    "PRIVATE": "خاص",
    "1. Share": "1. شارك",
    "2. Triage": "2. فرز",
    "3. Review": "3. مراجعة",
    "4. Receive": "4. استلم",
    "Film Inspection Canvas": "لوحة فحص الأشعة",
    "Locked until approval": "مغلق حتى الاعتماد",
    "Moderate (Demo)": "متوسط (توضيحي)",
    "Pending": "قيد الانتظار",
    "Using chest inhalers or current medications?": "هل تستخدم بخاخات أو أدوية حاليًا؟",
    "Verified": "موثّق",
    "Verified Account": "حساب موثّق",
    "Verified Doctor": "طبيب موثّق",
    "Verified Doctor ✓": "طبيب موثّق ✓",
    "System Owner": "مالك النظام",
    "Support Role (Restricted)": "حساب دعم (صلاحيات محدودة)",
    "Back to sign in": "العودة لتسجيل الدخول",
    "< 1s SLA": "المستهدف: أقل من ثانية",
    "Recall": "الاستدعاء",
    "GDPR Art. 20": "المادة 20 من GDPR",
    "GDPR Art. 17(3)(b)": "المادة 17 من GDPR",
    "RPO < 15m (PITR)": "الهدف: أقل من 15 دقيقة",
    "Rule": "قاعدة",
    "CTPA Ready": "متاح",
    "MRI / US": "رنين / موجات",
    "Skip to main content": "انتقل إلى المحتوى الرئيسي",
    "Instant Confirmed": "تأكيد فوري"
  };

  // English words inside Arabic sentences. Abbreviations that doctors read as they are (SpO2, BMI, PDF) stay.
  var PHRASES = [
    [/CSV\/PDF/g, "CSV أو PDF"],
    [/\s*\((?:Anonymization|SessionStorage|PITR|Clinical Safety Officer|Pulse Oximeter|Crashes|Append-Only|Tombstones?|Inbox|Spam\/Junk|Clinical Decision Support|CDSS|Chest CT Scan|Zero-Trust|Signed URLs|SLA|PRD|PRD القسم 7\.1|PRD Section 7\.1|معيار HealthVibe|معايير Ada Health|KPIs?|OTP|DPO|QR Code|RPO|RTO|EDD|7d|30d|7 Days|30 Days|MFA \/ OTP|Sulfa|EGP|24h)\)/g, ""],
    [/\(Right to Erasure \/ GDPR Art\. 17\)/g, "(المادة 17 من GDPR)"],
    [/GDPR Art\. (\d+)/g, "المادة $1 من GDPR"],
    [/\(Art\. (\d+)\)/g, "(المادة $1)"],
    [/\(Red Flags تستدعي/g, "(تستدعي"],
    [/ في SessionStorage/g, " في ذاكرة الجلسة"],
    [/قاعدة بيانات Firestore/g, "قاعدة البيانات"],
    [/من Firestore/g, "من قاعدة البيانات"],
    [/Firebase Auth/g, "نظام الدخول"],
    [/فيديو Telehealth/g, "فيديو"],
    [/الـ No-Show/g, "التخلف عن المواعيد"],
    [/WhatsApp/g, "واتساب"],
    [/Private Cloud Bucket/g, "تخزين سحابي خاص"],
    [/مرحلة الـ MVP/g, "مرحلة الإطلاق الأولى"],
    [/الـ API والـ Promises/g, "واجهات الخدمة"],
    [/كلمة DELETE/g, "كلمة حذف"],
    [/DELETE أو حذف/g, "كلمة حذف"],
    [/مع شواهد Tombstone$/, "مع شواهد حذف"],
    [/جنيه مصري EGP/g, "جنيه مصري"],
    [/لـ Co-Branding/g, "بالشعار المزدوج"],
    [/\(v1\.2 Production\)/g, "(v1.2)"],
    [/\(v2\.0 Staged\)/g, "(v2.0)"],
    [/\(Egyptian Law 151\)/g, "(القانون المصري 151)"],
    [/^(🧪 )?Demo(?: Data)? \/ /, "$1"],
    [/ \/ (?:Experience Rating|Log Blood Pressure)$/, ""],
    [/ \/ Excellent\)/, ")"],
    [/SLA: /g, "الوقت المستهدف: "],
    [/أدلة SLA/g, "بيانات زمن استجابة"],
    [/^(?:lbs|kg|cm|in|m|g) \((.+)\)$/, "$1"]
  ];

  var LABELS = /^(BUTTON|H[1-6]|LABEL|OPTION|SUMMARY|TH|LEGEND)$/;
  var CLINICAL = "#screen-report, #screen-result, .report-page, [contenteditable], textarea, script, style, noscript, code";
  var BADGE = ".pill, .badge, .owner-badge, [id$=Badge], [id$=Badge] span, [id$=Rate]";
  var hasArabic = /[\u0600-\u06FF]/;
  var PAIR = /^([\s\S]*?[\u0600-\u06FF][^A-Za-z(]*?)\s*(?:\(([A-Za-z][^()]*)\)|[\/•]\s*([A-Za-z][^()]*?))(\s*[:*]*\s*(?:🚀)?\s*)$/;
  var seen = new WeakMap(); // text node -> { from, to }

  var one = function (s) { return s.replace(/\s+/g, " ").trim(); };
  var NUM = /\d[\d,.]*|--/g;
  var patterns = null;
  var templates = null; // English entries that contain numbers, keyed with the numbers taken out

  // People's names typed in Arabic, shown in Latin letters on English pages. The stored name does not change.
  var PEOPLE = "#userName, .family-chip-name, .family-member-name, .patient-name, .identity-name, .appt-patient-name, .doc-name-heading, [data-person-name]";
  var KNOWN = {
    "محمد": "Mohamed", "أحمد": "Ahmed", "احمد": "Ahmed", "محمود": "Mahmoud", "مصطفى": "Mostafa", "مصطفي": "Mostafa", "علي": "Ali", "على": "Ali", "عمر": "Omar", "عمرو": "Amr", "حسن": "Hassan", "حسين": "Hussein",
    "إبراهيم": "Ibrahim", "ابراهيم": "Ibrahim", "يوسف": "Youssef", "خالد": "Khaled", "طارق": "Tarek", "كريم": "Karim", "سعيد": "Saeed", "سامي": "Samy", "سمير": "Samir", "رؤوف": "Raouf", "رءوف": "Raouf", "عبدالرؤوف": "Abdelraouf", "عبدالرءوف": "Abdelraouf",
    "الرؤوف": "El-Raouf", "عبدالله": "Abdullah", "الله": "Allah", "عبدالرحمن": "Abdelrahman", "عبد": "Abdel", "أبو": "Abu", "ابو": "Abu", "أم": "Umm", "بن": "Bin", "إسلام": "Islam", "اسلام": "Islam", "إيمان": "Iman", "ايمان": "Iman", "فاطمة": "Fatma", "فاطمه": "Fatma",
    "عائشة": "Aisha", "مريم": "Mariam", "منى": "Mona", "مني": "Mona", "نور": "Nour", "سارة": "Sara", "ساره": "Sara", "هدى": "Hoda", "ياسمين": "Yasmin", "آية": "Aya", "اية": "Aya", "هبة": "Heba", "دينا": "Dina", "رانيا": "Rania", "شيماء": "Shaimaa", "زينب": "Zeinab", "نورهان": "Nourhan",
    "سيد": "Sayed", "السيد": "El-Sayed", "صلاح": "Salah", "عادل": "Adel", "جمال": "Gamal", "هشام": "Hesham", "وليد": "Walid", "ياسر": "Yasser", "أشرف": "Ashraf", "اشرف": "Ashraf", "شريف": "Sherif", "حمدي": "Hamdy", "فتحي": "Fathy", "مجدي": "Magdy", "أيمن": "Ayman", "ايمن": "Ayman", "زياد": "Ziad", "مازن": "Mazen", "آدم": "Adam", "ادم": "Adam", "د.": "Dr.", "دكتور": "Dr.", "دكتورة": "Dr."
  };
  var LETTERS = { "ا": "a", "أ": "a", "إ": "e", "آ": "a", "ب": "b", "ت": "t", "ث": "th", "ج": "g", "ح": "h", "خ": "kh", "د": "d", "ذ": "z", "ر": "r", "ز": "z", "س": "s", "ش": "sh", "ص": "s", "ض": "d", "ط": "t", "ظ": "z", "ع": "a", "غ": "gh", "ف": "f", "ق": "k", "ك": "k", "ل": "l", "م": "m", "ن": "n", "ه": "h", "ة": "a", "و": "o", "ؤ": "o", "ي": "y", "ى": "a", "ئ": "e", "ء": "" };
  function latinName(name) {
    return name.replace(/[\u0600-\u06FF.]+/g, function (word) {
      var plain = word.replace(/[\u064B-\u0652\u0640]/g, "");
      if (KNOWN[plain]) return KNOWN[plain];
      var el = /^ال(?=..)/.test(plain);
      var out = (el ? plain.slice(2) : plain).split("").map(function (c) { return LETTERS[c] !== undefined ? LETTERS[c] : /[\u0600-\u06FF]/.test(c) ? "" : c; }).join("");
      return (el ? "El-" : "") + out.charAt(0).toUpperCase() + out.slice(1);
    });
  }
  var people = {}; // Arabic names met on this page -> Latin letters
  function meet(name) {
    var full = one(name);
    if (!hasArabic.test(full) || people[full]) return;
    people[full] = latinName(full);
    var first = full.split(" ")[0];
    if (first.length > 2 && !people[first]) people[first] = latinName(first);
  }
  function withPeople(text) {
    Object.keys(people).sort(function (a, b) { return b.length - a.length; }).forEach(function (name) {
      text = text.split(/([\u0600-\u06FF]+(?: [\u0600-\u06FF]+)*)/).map(function (part) { return part === name ? people[name] : part; }).join("");
    });
    return text;
  }

  /** English for a whole Arabic label: exact, without its icon, with other numbers, or "label: value". */
  function toEnglish(key) {
    var en = window.HV_EN;
    if (!en) return undefined;
    if (en[key] !== undefined) return en[key];
    var lead = /^[^\u0600-\u06FF\w(+<~]+/.exec(key);
    if (lead && en[key.slice(lead[0].length)] !== undefined) return lead[0] + en[key.slice(lead[0].length)];
    if (/\d|--/.test(key)) {
      if (!templates) {
        templates = {};
        Object.keys(en).forEach(function (k) {
          if (/\d|--/.test(k) && (k.match(NUM) || []).length === (en[k].match(NUM) || []).length) templates[k.replace(NUM, "#")] = en[k];
        });
      }
      var hit = templates[key.replace(NUM, "#")];
      if (hit !== undefined) {
        var nums = key.match(NUM), i = 0;
        return hit.replace(NUM, function () { return nums[i++]; });
      }
    }
    if (!patterns) {
      patterns = (window.HV_EN_PATTERNS || []).map(function (p) {
        var source = p[0].split("{}").map(function (x) { return x.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&"); }).join("(.+?)");
        return [new RegExp("^" + source + "$"), p[1]];
      });
    }
    for (var n = 0; n < patterns.length; n++) {
      var found = patterns[n][0].exec(key);
      if (found) {
        var v = 1;
        return patterns[n][1].replace(/\{\}/g, function () { var x = found[v++]; return toEnglish(x) || x; });
      }
    }
    var at = key.indexOf(": ");
    if (at > 0) {
      var label = en[key.slice(0, at + 1)] || en[key.slice(0, at)];
      if (label) {
        var value = key.slice(at + 2);
        return label.replace(/:$/, "") + ": " + (toEnglish(value) || value);
      }
    }
    return undefined;
  }

  function pick(text, lang) {
    var key = one(text), body = text.trim();
    if (lang === "en" && hasArabic.test(text)) {
      var en = toEnglish(key);
      if (en !== undefined) return text.replace(body, function () { return en; });
      text = withPeople(text);
    }
    var m = PAIR.exec(text);
    var copy = m && one(m[2] || m[3]);
    if (copy && COPIES.has(copy)) return lang === "ar" ? m[1] + m[4] : /^[^\u0600-\u06FF]*/.exec(m[1])[0] + copy + m[4];
    if (lang !== "ar") return text;
    if (hasArabic.test(text)) {
      var clean = PHRASES.reduce(function (t, p) { return t.replace(p[0], p[1]); }, key);
      return clean === key ? text : text.replace(body, function () { return clean; });
    }
    var lead = /^(?:[^A-Za-z0-9©,]+\s)?/.exec(key)[0];
    var ar = ARABIC[key] || ARABIC[key.slice(lead.length)];
    return ar !== undefined ? text.replace(body, function () { return (ARABIC[key] ? "" : lead) + ar; }) : text;
  }

  var pageLang = function () { return document.documentElement.lang === "ar" ? "ar" : "en"; };

  function apply(node, shipped) {
    var el = node.parentElement;
    var raw = (seen.get(node) || {}).from || node.data;
    var lang = pageLang();
    var arabicOnly = lang === "en" && hasArabic.test(raw);
    if (!el || !(arabicOnly || /[A-Za-z]{3}/.test(raw))) return;
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|CODE)$/.test(el.tagName)) return;
    if (!arabicOnly && !shipped && !seen.has(node) && !LABELS.test(el.tagName) && !el.hasAttribute("data-i18n") && !el.closest("button") && el.id !== "accountLabel" && !el.matches(BADGE)) return;
    if (el.closest(CLINICAL) && !(arabicOnly && (shipped || seen.has(node)))) return;
    if (el.tagName === "OPTION" && !el.hasAttribute("value")) {
      if (!arabicOnly) return;
      el.setAttribute("value", one(raw)); // the form keeps sending the same answer
    }
    var was = seen.get(node);
    var from = was && was.to === node.data ? was.from : node.data;
    if (arabicOnly && el.closest(PEOPLE)) meet(from);
    var to = arabicOnly && /Avatar$/.test(el.id) ? latinName(from) : pick(from, lang);
    if (to === from && !was) return;
    var choice = el.closest(".choice");
    if (choice) choice.dataset.hvSource = one(from); // app.js stores this answer, not the translated label
    seen.set(node, { from: from, to: to });
    if (node.data !== to) node.data = to;
  }

  var ATTRS = ["placeholder", "title", "aria-label"];
  var seenAttrs = new WeakMap(); // element -> { placeholder: { from, to }, ... }
  function applyAttrs(el) {
    var lang = pageLang();
    // A few admin panels are written right-to-left in every language.
    if (lang === "en" && el.dir === "rtl" && el !== document.documentElement && !el.hasAttribute("data-keep-dir")) { el.dir = "ltr"; el.setAttribute("data-hv-rtl", ""); }
    else if (lang === "ar" && el.hasAttribute("data-hv-rtl")) { el.dir = "rtl"; el.removeAttribute("data-hv-rtl"); }
    ATTRS.forEach(function (name) {
      var now = el.getAttribute(name);
      if (!now || el.id === "languageToggle") return;
      var all = seenAttrs.get(el) || {}, was = all[name];
      var from = was && was.to === now ? was.from : now;
      var to = pick(from, lang);
      if (to === from && !was) return;
      all[name] = { from: from, to: to };
      seenAttrs.set(el, all);
      if (to !== now) el.setAttribute(name, to);
    });
  }

  function walkAttrs(root) {
    if (root.nodeType !== 1) return;
    applyAttrs(root);
    root.querySelectorAll("[placeholder],[title],[aria-label],[dir=rtl],[data-hv-rtl]").forEach(applyAttrs);
  }

  function walk(root, shipped) {
    if (root.nodeType === 3) return apply(root, shipped);
    if (root.nodeType !== 1) return;
    walkAttrs(root);
    var w = document.createTreeWalker(root, 4), n;
    while ((n = w.nextNode())) apply(n, shipped);
  }

  var loading = false;
  function needEnglish() {
    if (window.HV_EN || loading || pageLang() !== "en") return;
    loading = true;
    var s = document.createElement("script");
    s.src = "./theme-en.js?v=1.2";
    s.onload = function () { walk(document.body, true); };
    s.onerror = function () { loading = false; };
    document.head.appendChild(s);
  }

  function start() {
    needEnglish();
    walk(document.body, true);
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === "characterData") apply(m.target, false);
        else if (m.type === "attributes") applyAttrs(m.target);
        else m.addedNodes.forEach(function (n) { walk(n, false); });
      });
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    new MutationObserver(function () { needEnglish(); walk(document.body, false); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

    // Connection state on the right, as on the front page.
    var net = document.createElement("div");
    net.id = "hvNet";
    net.setAttribute("role", "status");
    var show = function () {
      net.className = navigator.onLine ? "on" : "";
      net.innerHTML = "<i></i>" + (document.documentElement.lang === "ar" ? (navigator.onLine ? "متصل" : "غير متصل") : (navigator.onLine ? "Online" : "Offline"));
    };
    show();
    document.body.appendChild(net);
    addEventListener("online", show);
    addEventListener("offline", show);
    new MutationObserver(show).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
