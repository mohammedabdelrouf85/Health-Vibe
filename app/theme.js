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
  var COPIES = new Set(["All", "App", "AI Differential Classifier", "AI Triage", "AI Triage & Classification", "Account & Data Deletion", "Account Recovery", "Accuracy", "Active", "Active Co-Branded", "Active Sessions & Security", "Actor", "Acute Bronchitis", "Acute Hypoxemia Guard", "Add to Calendar", "Add to Home Screen", "Admin", "Admin Report", "Admin Verification Queue", "Afternoon", "All Categories", "All Clinics", "All Conditions", "All Events", "All Modalities", "All Priorities", "All Scopes", "All Specialties", "All Status", "All Statuses", "All Tiers", "All Time", "All Verified & Regular Users", "Anaphylaxis Risk", "Anonymization", "Append-Only", "Application", "Appointment Calendar Analytics", "Appointment Pass", "Appointments", "Approval", "Approve", "Approved", "Archived", "Ask assistant", "Assessments", "Assigned Patients Directory", "Asthma", "Attending Physician & Clinic", "Auscultation", "Automated Restore Drill", "Available Clinical Modules", "B2B Subscription Management", "Back to sign in", "Backup & Disaster Recovery", "Biologic", "Biological Sex", "Biometrics & BMI", "Black Box Warning", "Bluetooth Cuff", "Bradypnea", "Bronchial Asthma", "Bronchial Hyperresponsiveness", "Bronchodilators & Inhalers", "Bug Report", "CT Plain", "CT Thorax Plain", "CT with Contrast", "CXR PA & Lateral", "Cache", "Cancel", "Canceled", "Candidate", "Cardiovascular Disease", "Category", "Certified Approved Reports History", "Certified Report & Rx", "Checkpoint", "Chest CT & X-Ray", "Chest CT Scan", "Chest Pain", "Chest Ultrasound", "Chest X-Ray", "Chest X-Ray / CT Studio", "Chest X-Ray PA/Lat", "Choose scan files", "Chronic Conditions", "Clinic", "Clinic / Hospital Director Operations", "Clinic Admin", "Clinic Basic", "Clinic Branches", "Clinic Center", "Clinic On-Call Pool", "Clinic Pro", "Clinic Reading", "Clinical Assessment", "Clinical CMS", "Clinical Calibration Drift", "Clinical Confusion Matrix", "Clinical Decision Support", "Clinical Decision Support - CDSS", "Clinical Governance", "Clinical Justification", "Clinical KPIs", "Clinical Metric", "Clinical Operator Notes", "Clinical Physical Examination", "Clinical QA", "Clinical Reason for Rollback", "Clinical SLA", "Clinical Safety Officer", "Clinical Triage Support", "Clinical Turnaround Waterfall", "Clinical Walkthrough", "Clinical Worklist", "Close modal", "Co-Branded Active", "Co-Branded Medical Reports", "Co-Branded Reports", "Completed", "Concordance Rate", "Condition Scope", "Conditions", "Confirmation Step Before Submission", "Confirmed", "Contact Allergy", "Contact Support", "Controller", "Crackles / Rales", "Crashes", "Cryptographic Receipt", "Current active smoker", "Current smoker", "Currently Pregnant", "Customer Support", "Cyanosis", "Data Deletion Queue", "Data Portability", "Data Saver", "Date of Birth", "Daughter", "Deferred Bundles", "Delta", "Demo", "Demo Data", "Demo Sandbox", "Demographic Subgroup Fairness", "Development", "Diastolic", "Diff", "Digital Reports", "Directions", "Discharge", "Doctor", "Doctor Analytics", "Doctor Clinical KPIs", "Doctor Concordance", "Doctor Review", "Doctor Review Workflow", "Doctor Starter", "Doctor Verification & Approval", "Doctor name", "Draft", "Drug Allergies", "Drug Allergy", "Dry / Non-productive Cough", "Dyspnea", "Dyspnea on Exertion", "Edit", "Egypt Data Saver", "Eligible Enterprise", "Email", "Email Alert", "Emergency", "Emergency Escalation", "End-to-End Encryption", "English LTR PDF", "Enterprise", "Error Monitoring & Telemetry", "Eupnea", "Evening", "Event type", "Evidence Level", "Experimental", "Fallback Plan", "False Positive Alert Spike", "False Positives", "Family Profiles", "Father", "Feature Request", "Female", "Files", "Film Invert", "Film Lightbox Studio", "Filter by clinic", "Filter by condition", "Filter by date", "Follow-up", "Follow-up Scheduled", "Food Allergy", "Former smoker", "Full Assessment Validation", "Full Medical History Export", "Full Name", "General Suggestion", "Gestational", "Get Directions", "Glass Health Enhanced Expert", "Glass Health Safe Hot-Swap Rollback", "Google Calendar Analytics", "Grandparent", "Guardrail Escalations", "HRCT Chest", "Header", "Health Vibe AI Bot", "Health Vibe Bot", "HealthVibe Arabic RTL PDF", "HealthVibe Care Journey", "HealthVibe Clinical Governance", "HealthVibe Emergency Medical ID", "HealthVibe English LTR PDF", "HealthVibe Fast Check-in QR", "HealthVibe Immutable Cloud Vault", "HealthVibe Longitudinal Comparison", "HealthVibe Longitudinal Timeline", "HealthVibe Model", "HealthVibe Patient Feedback", "HealthVibe Speed", "HealthVibe Standard", "HealthVibe Sync", "HealthVibe TTS", "HealthVibe Triage", "HealthVibe Voice", "Height & BMI", "Hemoptysis", "High Risk", "High-Fowler's / Tripod Position", "High-Risk", "High-Risk Alert", "Home Care", "Hospital Directives", "Hypertension", "Hypoxia / Hypoxemia", "Immutability", "In Progress", "In Review", "In-Clinic", "In-Clinic Consultation", "Inaccurate Information Report", "Inbox", "Indications", "Infant", "Inference Latency", "Infermedica Retraining Loop", "Infermedica Validation Summary", "Internal Medicine", "Invert Film", "Isabel Clinical Guideline", "KPI Dashboard", "Left Arm", "Legal Retention Policy", "Lightbox", "Lite Mode", "Live Clinical Deployment", "Live Clinical Triage Distribution", "Live Co-Branded Header Preview", "Live Demo", "Locked", "Log Blood Pressure", "Male", "Manual Log", "Mean Latency", "Medical Audit Trail", "Medical OCR", "Medical Profile Setup", "Medical Viewer & Radiology Analytics", "Medication & Rx Photo Analytics", "Medication Capture", "Medication Photos", "Medications", "Mild Sensitivity", "Modality", "Model Audit & Rollback Log", "Model Governance & Rollback", "Model Registry & Safe Rollback", "Model Registry Service", "Model Retraining", "Model Rollback", "Model Version Benchmark", "Model Version Benchmark Comparison", "Models Comparison Matrix", "Moderate Adverse Reaction", "Moderate Priority", "Moderate Reaction", "Modify & Approve", "Monthly", "Morning", "Mother", "Nebulizer", "Needs Retry", "Never smoked", "Newest First", "Next of Kin", "Night", "No-Show", "No-Show Drop", "Not Pregnant", "Not Specified", "Notes", "Nurses", "Object Key", "Offline", "Oldest First", "Operations Admin", "Optional", "Oral Tablet", "Other", "Other Imaging / MRI", "Overrides", "Oxygen saturation", "PRD Primary Success Metric", "Parity", "Passive smoking", "Past Due", "Patient", "Patient & Family", "Patient Report", "Peak Flow - L/min", "Pediatric Care", "Pediatric Chest", "Pediatrics", "Pending Doctor Review", "Pending Review", "Pending Verification", "Period", "Photograph the lab result", "Photograph the scan", "Physician Consensus & Overrides", "Physician Feedback & Discrepancies", "Physician Performance", "Physicians", "Pilot Package", "Plan", "Pleth Wave", "Pocket ID", "Polyclinic", "Pop-ups", "Postpartum", "Pre-Visit Dossier", "Pre-Visit Triage", "Pre-diabetes", "Precision", "Precision / PPV", "Prediction Latency or Model Instability", "Privacy & Data Rights", "Private Cloud / On-Premise", "Production", "Production Active", "Productive Cough", "Professional", "Proning", "Publish Live", "Published", "Pulmonology", "Pulse", "Pulse / Heart Rate", "Pulse Oximeter", "Pursed-Lip Breathing", "Pyrexia", "Quarterly", "Quota", "REST APIs / Webhooks", "Radiology", "Rate Limits", "Red Flags", "Red-Flag Exclusion", "Red-Flag Triage", "Referral", "Regular", "Reject", "Rejected", "Relationship", "Reminders", "Reports", "Request Follow-up", "Request status", "Rescue / PRN", "Reset", "Respiratory Module", "Restore Test", "Retention Policy", "Review & Approve", "Review Notes & Clinical Rationale", "Reviewed Cases History", "Revision Summary", "Right Arm", "Right to Erasure", "Right to Erasure / GDPR Art. 17", "Role-Based Access", "Rollback Target", "Rolled Back", "Routine", "Routine Clinical Verification Maintenance", "Rule Engine Version", "SLA Benchmarks", "SaMD Class I/II", "Safety Guardrails", "Sales", "Sandbox", "Save", "Search FAQs", "Search clinics", "Search deletion requests", "Search doctor applications", "Search doctors", "Search patients", "Search reports", "Search the security log", "Search the table", "Search timeline", "Secondary", "Security Audit Log Viewer", "Security Token", "Senior Pulmonology Consultant", "Sensitivity", "Sensitivity / Recall", "Separation of Duties", "SessionStorage", "Severe / Anaphylaxis Risk", "Severe COPD Flare", "Severe Chest Indrawing", "Severe Risk", "Share", "Signed URLs", "Silent Chest", "Silent Hypoxia", "Smoking History", "Smoking History & Details", "Smoking details", "Snapshot ID", "Solo", "Solo Practice", "Source", "SpO2 Guard", "Spacer", "Specialty", "Specificity", "Specificity / TNR", "Spirometry", "Spouse", "Starter", "Status", "Step-by-Step Action Plan", "Subfebrile", "Submit Application", "Subscription status", "Super Admin", "Support", "Support Reference", "Systolic", "Tachypnea", "Target Audience", "Teleconsultation", "Teleconsultation Video", "Temp", "Today", "Toggle menu", "Toggle theme", "Tombstone", "Tombstones", "Trace ID", "Tracking Reference", "Triage", "Triage Officers", "Trial", "Trialing", "Unique ID", "Unknown", "Usage & Conversion Analytics", "Users & Roles Governance", "Verification", "Verified", "Verified Baseline Production", "Version", "Version Diff & Lineage", "Viral URI", "Weekly", "Weight", "WhatsApp Bot", "Wheezing", "Zero FOIT", "Zero Loss", "Zero-Downtime Failover", "Zero-Downtime Hot-Swap Rollback", "Zero-PHI", "Zero-PHI In-Transit", "Zero-Trust", "Zero-Trust Data Isolation", "mMRC Dyspnea"]);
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
    "Skip to main content": "انتقل إلى المحتوى الرئيسي",
    "Instant Confirmed": "تأكيد فوري"
  };

  var LABELS = /^(BUTTON|H[1-6]|LABEL|OPTION|SUMMARY|TH|LEGEND)$/;
  var CLINICAL = "#screen-report, #screen-result, .report-page, [contenteditable], textarea, script, style, noscript, code";
  var hasArabic = /[\u0600-\u06FF]/;
  var PAIR = /^([\s\S]*?[\u0600-\u06FF][^A-Za-z(]*?)\s*(?:\(([A-Za-z][^()]*)\)|[\/•]\s*([A-Za-z][^()]*?))(\s*[:*]*\s*(?:🚀)?\s*)$/;
  var seen = new WeakMap(); // text node -> { from, to }

  function pick(text, lang) {
    var m = PAIR.exec(text);
    var copy = m && (m[2] || m[3]).trim();
    if (copy && COPIES.has(copy)) return lang === "ar" ? m[1] + m[4] : /^[^\u0600-\u06FF]*/.exec(m[1])[0] + copy + m[4];
    if (lang !== "ar" || hasArabic.test(text)) return text;
    var key = text.replace(/\s+/g, " ").trim();
    var lead = /^(?:[^A-Za-z0-9©,]+\s)?/.exec(key)[0];
    var ar = ARABIC[key] || ARABIC[key.slice(lead.length)];
    return ar !== undefined ? text.replace(text.trim(), (ARABIC[key] ? "" : lead) + ar) : text;
  }

  function apply(node, shipped) {
    var el = node.parentElement;
    if (!el || !/[A-Za-z]{3}/.test((seen.get(node) || {}).from || node.data)) return;
    if (!shipped && !seen.has(node) && !LABELS.test(el.tagName) && !el.hasAttribute("data-i18n") && !el.closest("button") && el.id !== "accountLabel") return;
    if (el.closest(CLINICAL) || (el.tagName === "OPTION" && !el.hasAttribute("value"))) return;
    var was = seen.get(node);
    var from = was && was.to === node.data ? was.from : node.data;
    var to = pick(from, document.documentElement.lang === "ar" ? "ar" : "en");
    if (to === from && !was) return;
    seen.set(node, { from: from, to: to });
    if (node.data !== to) node.data = to;
  }

  function walk(root, shipped) {
    if (root.nodeType === 3) return apply(root, shipped);
    if (root.nodeType !== 1) return;
    var w = document.createTreeWalker(root, 4), n;
    while ((n = w.nextNode())) apply(n, shipped);
  }

  function start() {
    walk(document.body, true);
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === "characterData") apply(m.target, false);
        else m.addedNodes.forEach(function (n) { walk(n, false); });
      });
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    new MutationObserver(function () { walk(document.body, false); })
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
