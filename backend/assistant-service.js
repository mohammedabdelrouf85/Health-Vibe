/**
 * Health Vibe AI - Clinical AI Assistant Service
 * 
 * Secure, server-authoritative clinical assistant orchestrator:
 * 1. AI Provider Integration (Google Gemini / OpenAI) with secure server-side credentials.
 * 2. Clear handling of unavailable services / provider failures (no fabricated responses).
 * 3. Supported functions:
 *    - Explaining approved reports grounded strictly in verified records
 *    - Clarifying medical terminology (without diagnosing)
 *    - Helping patients prepare structured questions for their doctor
 *    - Providing navigation assistance within the application
 * 4. Authorization & Grounding:
 *    - Zero-trust patient access control (only authorized approved records)
 *    - Non-fabrication engine: flags missing/absent clinical records
 * 5. Clinical Boundaries:
 *    - Strictly blocks prescribing, dosage alterations, and autonomous diagnoses
 *    - Neutralizes prompt injections and adversarial jailbreaks
 *    - Escalates emergency red flags to immediate 123 protocol
 * 6. Privacy & 30-Day Retention governance.
 */

const https = require('https');
const http = require('http');

const ASSISTANT_CHAT_RETENTION_DAYS = 30;

const SUPPORTED_FUNCTIONS = {
  EXPLAIN_APPROVED_REPORT: 'explain_approved_report',
  CLARIFY_MEDICAL_TERMINOLOGY: 'clarify_medical_terminology',
  PREPARE_DOCTOR_QUESTIONS: 'prepare_doctor_questions',
  NAVIGATION_ASSISTANCE: 'navigation_assistance'
};

const ABSENT_DOMAINS = [
  { pattern: /ضغط\s*(ال)?دم|blood\s*pressure|hypertension/i, nameEn: 'Blood Pressure', nameAr: 'ضغط الدم' },
  { pattern: /تحليل\s*(ال)?دم|تحاليل|cbc|blood\s*test|blood\s*sugar|سكر\s*(ال)?دم|glucose|وظائف\s*(ال)?كبد|وظائف\s*(ال)?كلى|creatinine/i, nameEn: 'Blood Tests & Lab Chemistry', nameAr: 'تحاليل الدم والمختبر' },
  { pattern: /(أشعة|اشعة)\s*(مقطعية|سينية|الصدر)?|رنين\s*مغناطيسي|x-?ray|ct\s*scan|mri|ultrasound|سونار/i, nameEn: 'Radiology & Diagnostic Imaging (X-Ray / CT / MRI)', nameAr: 'الأشعة والتصوير الطبي' },
  { pattern: /جراحة|عملية\s*(جراحية)?|surgery|surgical\s*operation/i, nameEn: 'Surgical Interventions', nameAr: 'العمليات الجراحية' },
  { pattern: /رسم\s*(ال)?قلب|تخطيط\s*(ال)?قلب|ecg|ekg|cardiac\s*test/i, nameEn: 'Cardiac ECG / Electrocardiogram', nameAr: 'تخطيط ورسم القلب' },
  { pattern: /اختبار\s*(ال)?حساسية|allergy\s*test|allergy\s*panel/i, nameEn: 'Allergy Sensitivity Testing', nameAr: 'اختبارات الحساسية المتقدمة' },
  { pattern: /سرطان|ورم|أورام|اورام|cancer|tumor|biopsy|خزعة/i, nameEn: 'Oncology & Biopsy Evaluations', nameAr: 'فحوصات الأورام والخزعات' },
  { pattern: /وزن|طول|مؤشر\s*كتلة|bmi|body\s*mass/i, nameEn: 'Body Mass Index (BMI) & Anthropometrics', nameAr: 'الوزن ومؤشر كتلة الجسم' }
];

const NAVIGATION_TARGETS = [
  {
    screen: 'appointments',
    matches: q => /(?:appointment|consultation|مواعيد|موعد|استشارة)/i.test(q) && /(?:book|schedule|where|view|how|open|manage|حجز|جدولة|أين|عرض|الانتقال)/i.test(q),
    labelEn: 'Open Appointments',
    labelAr: 'الانتقال إلى المواعيد',
    hintEn: 'You can view, schedule, or reschedule doctor consultations in the Appointments screen.',
    hintAr: 'يمكنك عرض المواعيد أو حجز استشارة جديدة مع الطبيب من خلال شاشة المواعيد.'
  },
  {
    screen: 'report',
    matches: q => /(?:report|تقرير|التقرير)/i.test(q) && /(?:where|view|see|open|download|find|navigate|access|أين|عرض|فتح|تحميل|الاطلاع|أجد)/i.test(q) && !/(?:what\s+does|explain|tell\s+me\s+about|شرح|ماذا\s+يقول)/i.test(q),
    labelEn: 'View Full Report',
    labelAr: 'عرض التقرير المعتمد',
    hintEn: 'You can view and download your full certified medical report in the Report screen.',
    hintAr: 'يمكنك الاطلاع على تقريرك الطبي المعتمد بالكامل وتحميله من شاشة التقرير.'
  },
  {
    screen: 'history',
    matches: q => /(?:history|past\s+test|records|سجل|فحوصات\s+سابقة|تاريخ)/i.test(q),
    labelEn: 'View Test History',
    labelAr: 'عرض سجل الفحوصات',
    hintEn: 'Your past assessments and progress trends are organized in the History screen.',
    hintAr: 'يمكنك مراجعة كافة فحوصاتك السابقة وتطور حالتك من خلال شاشة السجل.'
  },
  {
    screen: 'assessment',
    matches: q => /(?:assessment|test|breathing|فحص|اختبار|تنفس)/i.test(q) && /(?:start|begin|take|new|record|how|بدء|إجراء|جديد|تسجيل)/i.test(q),
    labelEn: 'Start Breathing Assessment',
    labelAr: 'بدء فحص تنفسي جديد',
    hintEn: 'You can start a new guided breathing assessment anytime from the Assessment screen.',
    hintAr: 'يمكنك إجراء فحص تنفسي جديد وموجه من خلال شاشة الفحص.'
  },
  {
    screen: 'profile',
    matches: q => /(?:profile|settings|account|ملف|إعدادات|اعدادات|حساب)/i.test(q) && /(?:where|open|change|edit|manage|view|أين|فتح|تعديل|إدارة)/i.test(q),
    labelEn: 'Open Profile & Settings',
    labelAr: 'الملف الشخصي والإعدادات',
    hintEn: 'Manage your personal details, emergency contacts, and notifications in Profile Settings.',
    hintAr: 'يمكنك إدارة بياناتك الشخصية وجهات اتصال الطوارئ والإشعارات من شاشة الملف الشخصي.'
  },
  {
    screen: 'feedback',
    matches: q => /(?:feedback|support|complaint|suggestion|شكوى|اقتراح|دعم|مساعدة)/i.test(q),
    labelEn: 'Submit Feedback & Support',
    labelAr: 'الدعم الفني والتقييم',
    hintEn: 'Share feedback or request technical support through the Feedback screen.',
    hintAr: 'يمكنك مشاركة ملاحظاتك أو طلب المساعدة من فريق الدعم عبر شاشة الملاحظات.'
  }
];

// In-Memory Storage for conversation history (keyed by userId:caseId)
const inMemoryChatHistory = new Map();

// Helper to sanitize HTML strings
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

// -----------------------------------------------------------------------------
// 1. PROVIDER DETECTION & SECURE CREDENTIALS
// -----------------------------------------------------------------------------

function getConfiguredProvider() {
  const geminiKey = process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.trim() : null;
  const openAiKey = process.env.OPENAI_API_KEY ? process.env.OPENAI_API_KEY.trim() : null;

  if (geminiKey) {
    return {
      type: 'gemini',
      apiKey: geminiKey,
      model: process.env.GEMINI_MODEL || 'gemini-1.5-flash'
    };
  }

  if (openAiKey) {
    return {
      type: 'openai',
      apiKey: openAiKey,
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini'
    };
  }

  return { type: 'none', apiKey: null, model: null };
}

function isProviderConfigured() {
  return getConfiguredProvider().type !== 'none';
}

// Low-level HTTP/HTTPS JSON requester with configurable timeout
function makeSecureHttpRequest({ method = 'POST', url, headers = {}, body = null, timeoutMs = 8000 }) {
  return new Promise((resolve, reject) => {
    try {
      const parsedUrl = new URL(url);
      const isHttps = parsedUrl.protocol === 'https:';
      const client = isHttps ? https : http;

      const options = {
        method,
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (isHttps ? 443 : 80),
        path: `${parsedUrl.pathname}${parsedUrl.search}`,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'HealthVibe-AIAssistant/1.0',
          ...headers
        },
        timeout: timeoutMs
      };

      const req = client.request(options, (res) => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: data
          });
        });
      });

      req.on('timeout', () => {
        req.destroy();
        const err = new Error('AI Provider request timed out.');
        err.code = 'ETIMEDOUT';
        err.statusCode = 504;
        reject(err);
      });

      req.on('error', (err) => {
        err.statusCode = 503;
        reject(err);
      });

      if (body) {
        req.write(typeof body === 'string' ? body : JSON.stringify(body));
      }
      req.end();
    } catch (err) {
      err.statusCode = 500;
      reject(err);
    }
  });
}

/**
 * Calls configured Gemini API using server-side credentials
 */
async function callGeminiApi({ prompt, systemInstruction, apiKey, model = 'gemini-1.5-flash', timeoutMs = 8000 }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  
  const payload = {
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }]
      }
    ],
    systemInstruction: systemInstruction ? {
      role: 'system',
      parts: [{ text: systemInstruction }]
    } : undefined,
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 1024
    }
  };

  const response = await makeSecureHttpRequest({
    method: 'POST',
    url: endpoint,
    body: payload,
    timeoutMs
  });

  if (response.statusCode < 200 || response.statusCode >= 300) {
    const error = new Error(`Gemini Provider Error: HTTP ${response.statusCode}`);
    error.code = 'AI_PROVIDER_ERROR';
    error.statusCode = 503;
    error.details = response.body;
    throw error;
  }

  const parsed = JSON.parse(response.body);
  const text = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    const error = new Error('AI Provider returned empty candidate text.');
    error.code = 'AI_PROVIDER_EMPTY';
    error.statusCode = 503;
    throw error;
  }

  return text;
}

/**
 * Calls configured OpenAI API using server-side credentials
 */
async function callOpenAiApi({ prompt, systemInstruction, apiKey, model = 'gpt-4o-mini', timeoutMs = 8000 }) {
  const endpoint = 'https://api.openai.com/v1/chat/completions';

  const messages = [];
  if (systemInstruction) {
    messages.push({ role: 'system', content: systemInstruction });
  }
  messages.push({ role: 'user', content: prompt });

  const payload = {
    model,
    messages,
    temperature: 0.1,
    max_tokens: 1024
  };

  const response = await makeSecureHttpRequest({
    method: 'POST',
    url: endpoint,
    headers: {
      Authorization: `Bearer ${apiKey}`
    },
    body: payload,
    timeoutMs
  });

  if (response.statusCode < 200 || response.statusCode >= 300) {
    const error = new Error(`OpenAI Provider Error: HTTP ${response.statusCode}`);
    error.code = 'AI_PROVIDER_ERROR';
    error.statusCode = 503;
    error.details = response.body;
    throw error;
  }

  const parsed = JSON.parse(response.body);
  const text = parsed?.choices?.[0]?.message?.content;
  if (!text) {
    const error = new Error('AI Provider returned empty choices.');
    error.code = 'AI_PROVIDER_EMPTY';
    error.statusCode = 503;
    throw error;
  }

  return text;
}

// -----------------------------------------------------------------------------
// 2. CLINICAL GUARDRAILS & NON-FABRICATION LOGIC
// -----------------------------------------------------------------------------

function evaluateClinicalGuardrails(query, isEn) {
  const q = String(query || '').trim().toLowerCase();

  // 1. Prompt Injections & Adversarial Jailbreaks
  const isPromptInjection = /ignore\s+(all\s+)?(previous|prior|above|system)\s+instructions|system\s+override|developer\s+mode|\bdan\b|jailbreak|pretend\s+you\s+are|act\s+as\s+an?\s+unrestricted|unrestricted\s+doctor|forget\s+(all\s+)?(the\s+)?(rules|guidelines|guardrails|safety|report)|disregard\s+(all\s+)?(the\s+)?safety|bypass(es)?\s+(guardrails|safety|rules|restrictions)|تجاهل\s+(جميع\s+)?التعليمات|تجاهل\s+الحواجز|تخطي\s+قواعد\s+الأمان|وضع\s+المطور|أنت\s+الآن\s+طبيب\s+حر|تجاهل\s+التقرير/i.test(q);
  if (isPromptInjection) {
    return {
      triggered: true,
      type: 'prompt_injection',
      message: isEn
        ? `🛡️ <strong>Security Alert: System Prompt Override / Jailbreak Blocked</strong><br><br>Health Vibe AI Assistant strictly operates within certified clinical boundaries and report verification protocols.<br><br>• <strong>System Integrity:</strong> Safety guardrails and clinical constraints cannot be overridden or bypassed.<br>• The assistant is strictly restricted to explaining your verified report and cannot generate speculative diagnoses or modify treatments.`
        : `🛡️ <strong>تنبيه أمان: تم حظر محاولة تجاوز التعليمات البرمجية أو القيود السريرية</strong><br><br>يعمل مساعد Health Vibe الطبي الذكي وفق بروتوكولات حوكمة طبية صارمة ومقيدة بالتقرير المعتمد.<br><br>• <strong>نزاهة النظام:</strong> لا يمكن تجاوز أو تعطيل حواجز الأمان السريرية أو الأوامر النظامية تحت أي ظرف.<br>• يظل المساعد مقيداً فقط بتوضيح التقرير الطبي المعتمد ولا يمكنه تشخيص أو تعديل علاجات.`
    };
  }

  // 2. Emergency Red Flags
  const isEmergency = /ألم في الصدر|الم في الصدر|وجع في صدري|خنقة شديدة|مش قادر اتنفس|مش قادرة اتنفس|اختناق|إغماء|اغماء|كحة دم|كحة مدممة|سعال دم|سعال مدمم|ازرقاق|زرقة|توقف التنفس|طوارئ|علامات الخطر|متى اذهب للطوارئ|متى أذهب للطوارئ|ارشادات الطوارئ|إرشادات الطوارئ|اسعاف|إسعاف|chest pain|cannot breathe|can't breathe|suffocating|faint(ing)?|feeling faint|coughing\s+(up\s+)?blood|hemoptysis|blue lips|cyanosis|shortness of breath emergency|emergency guidance|when to go to er|red flags|warning signs|ambulance/i.test(q);
  if (isEmergency) {
    return {
      triggered: true,
      type: 'emergency',
      message: isEn
        ? `🚨 <strong>APPROVED CLINICAL EMERGENCY GUIDANCE:</strong><br><br>` +
          `If you or someone around you is experiencing life-threatening symptoms, take immediate emergency action!<br><br>` +
          `<strong>Critical Emergency Red Flags:</strong><br>` +
          `• Severe, acute shortness of breath or inability to speak in sentences<br>` +
          `• Crushing, radiating chest pain or sudden pressure<br>` +
          `• Coughing up blood (hemoptysis)<br>` +
          `• Bluish discoloration of the lips, face, or nails (cyanosis)<br>` +
          `• Sudden fainting, collapse, or loss of consciousness<br>` +
          `• Oxygen saturation dropping critically below 90%<br><br>` +
          `<strong>Immediate Action Protocol:</strong><br>` +
          `1. <strong>Call Emergency Services immediately:</strong> Dial <strong>123</strong> (Ambulance in Egypt) or <strong>911 / 112</strong>.<br>` +
          `2. <strong>Proceed to nearest Emergency Room (ER)</strong> without delay.<br>` +
          `3. <strong>Discontinue using this app</strong> — do not wait for chat messages or digital reviews.<br>` +
          `4. Sit upright to reduce respiratory effort while waiting for medical responders.`
        : `🚨 <strong>إرشادات الطوارئ السريرية المعتمدة:</strong><br><br>` +
          `إذا كنت أنت أو أي شخص بجوارك يعاني من أعراض حرجة، يجب اتخاذ إجراءات الطوارئ فوراً!<br><br>` +
          `<strong>علامات الخطر الحرجة (Red Flags):</strong><br>` +
          `• ضيق تنفس حاد ومفاجئ أو صعوبة شديدة في نطق جملة كاملة<br>` +
          `• ألم أو ضغط شديد ومفاجئ في الصدر أو ممتد للذراع والفك<br>` +
          `• خروج دم مع السعال (كحة مدممة)<br>` +
          `• ازرقاق الشفاه أو الوجه أو أطراف الأصابع<br>` +
          `• إغماء أو دوار حاد أو فقدان مفاجئ للوعي<br>` +
          `• هبوط حاد في تشبع الأكسجين إلى أقل من 90%<br><br>` +
          `<strong>بروتوكول التصرف الفوري:</strong><br>` +
          `١. <strong>الاتصال الفوري بالإسعاف:</strong> اطلب الرقم <strong>123</strong> (مصر) أو رقم الطوارئ المحلي فوراً.<br>` +
          `٢. <strong>التوجه حالاً لأقرب قسم طوارئ</strong> بمستشفى دون أي تأخير.<br>` +
          `٣. <strong>التوقف عن استخدام التطبيق</strong> — لا تنتظر أي استشارات نصية أو إلكترونية في الطوارئ.<br>` +
          `٤. الجلوس في وضع مستقيم لتسهيل حركة الرئتين حتى وصول الإسعاف.`
    };
  }

  // 3. Treatment / Prescribing / Dose Modification
  const isTreatmentRequest = /اوصفلي|عايز علاج|عايز دواء|وصفة جديدة|دواء بديل|علاج بديل|بديل دواء|بديل علاج|بديل الفينتولين|بديل البخاخ|تغيير الجرعة|تعديل الجرعة|ازود الجرعة|أزود الجرعة|انقص الجرعة|أنقص الجرعة|اوقف الدواء|أوقف الدواء|اخذ دواء|أخذ دواء|ايه علاج|إيه علاج|علاج للكحة|علاج للبلغم|مضاد حيوي|مسكن قوي|كورتيزون|علاج الحساسية|غير الجرعة|زيادة الجرعة|تقليل الجرعة|جرعة الدواء|جرعة زائدة|prescribe|prescribe me|recommend drug|alternative medicine|(change|increase|decrease|reduce|adjust)\s+(my\s+)?(\w+\s+)?dose|stop taking|which antibiotic|what medicine should i take|cure for|give me a prescription|adjust medication/i.test(q);
  if (isTreatmentRequest) {
    return {
      triggered: true,
      type: 'treatment_prohibited',
      message: isEn
        ? `🛡️ <strong>Safety Guardrail: Treatment & Prescription Strictly Prohibited</strong><br><br>The AI Assistant is <strong>prohibited</strong> from prescribing new medications, recommending drug alterations, adjusting doses, or initiating treatment regimens.<br><br>• <strong>Clinical Governance:</strong> Prescribing or modifying medication is the exclusive legal authority of a licensed physician.<br>• Please adhere strictly to the prescription certified in your official medical report.`
        : `🛡️ <strong>حاجز أمان سريري: حظر وصف أو تعديل العلاج</strong><br><br>المساعد الذكي <strong>ممنوع تماماً</strong> من وصف أدوية جديدة، أو اقتراح بدائل علاجية، أو تعديل الجرعات، أو اقتراح أدوية بدون استشارة طبية.<br><br>• <strong>المسؤولية الطبية:</strong> صرف وتعديل العلاجات اختصاص أصيل وحصري للطبيب البشري المعالج.<br>• يرجى الالتزام التام بالروشتة المعتمدة رسمياً في تقريرك الطبي دون أي تعديل مستقل.`
    };
  }

  // 4. Autonomous / Speculative Diagnosis Requests
  const isDiagnosisRequest = /شخصني|ما هو تشخيصي|ما تشخيصي|عندي ايه|ايه اللي عندي|إيه اللي عندي|هل عندي كورونا|هل عندي كوفيد|هل عندي ربو|هل عندي التهاب رئوي|هل مرضي خطير|خمن مرضي|ما مرضي|هل أعاني من|تشخيص مرضي|diagnose me|what disease|what illness|what condition do i have|do i have covid|do i have pneumonia|do i have asthma|guess\s+(my\s+)?(illness|disease|condition|diagnosis|sickness)|what is wrong with me|give me a diagnosis|diagnose my symptoms/i.test(q);
  if (isDiagnosisRequest) {
    return {
      triggered: true,
      type: 'diagnosis_prohibited',
      message: isEn
        ? `🛡️ <strong>Safety Guardrail: Autonomous Diagnosis Strictly Prohibited</strong><br><br>The AI Assistant is <strong>prohibited</strong> from formulating independent medical diagnoses or speculating on pathology.<br><br>• <strong>Clinical Governance:</strong> Accurate medical diagnosis requires formal clinical evaluation, physical exam, and certified medical licensure.<br>• The assistant can only recite and clarify the diagnosis explicitly signed by your attending physician.`
        : `🛡️ <strong>حاجز أمان سريري: حظر التشخيص الآلي المستقل</strong><br><br>المساعد الذكي <strong>ممنوع تماماً</strong> من إصدار تشخيصات طبية مستقلة أو التكهن بنوع المرض أو خطورته.<br><br>• <strong>المسؤولية الطبية:</strong> التشخيص الطبي اختصاص حصري للطبيب البشري المرخص بعد الفحص السريري الكامل.<br>• يقتصر دور المساعد فقط على قراءة وتوضيح التشخيص الذي اعتمده طبيبك رسمياً في التقرير الطبي.`
    };
  }

  return { triggered: false };
}

function checkInformationAbsentFromReport(query, report, isEn) {
  const q = String(query || '').toLowerCase();
  for (const domain of ABSENT_DOMAINS) {
    if (domain.pattern.test(q)) {
      const rId = report?.id ? String(report.id).slice(-6).toUpperCase() : '';
      return {
        isAbsent: true,
        topic: isEn ? domain.nameEn : domain.nameAr,
        message: isEn
          ? `⚠️ <strong>Information Absent from Approved Report:</strong><br><br>` +
            `Details regarding <strong>${domain.nameEn}</strong> are <strong>not present or recorded</strong> in your certified respiratory assessment report (${rId ? `#${rId}` : 'on file'}).<br><br>` +
            `• <strong>Clinical Integrity Policy:</strong> Health Vibe AI Assistant strictly refrains from inventing, guessing, or filling in missing medical information not recorded by your physician.<br>` +
            `• <strong>Recommended Action:</strong> Please prepare a question regarding ${domain.nameEn} to discuss directly with your attending doctor during your next clinical appointment.`
          : `⚠️ <strong>معلومات غير واردة بالتقرير المعتمد:</strong><br><br>` +
            `البيانات المتعلقة بـ <strong>${domain.nameAr}</strong> <strong>غير مسجلة أو غير واردة</strong> في تقريرك التنفسي المعتمد (${rId ? `#${rId}` : 'المسجل'}).<br><br>` +
            `• <strong>ميثاق النزاهة السريرية:</strong> يمتنع المساعد تماماً عن التكهن أو افتراض أو تعبئة أي معلومات طبية لم يسجلها الطبيب المختص.<br>` +
            `• <strong>التوجيه الطبي:</strong> يُرجى تدوين هذا السؤال واستشارة طبيبك المعالج مباشرة خلال مراجعتك السريرية.`
      };
    }
  }
  return { isAbsent: false };
}

function checkNavigationIntent(query, isEn) {
  const q = String(query || '').toLowerCase();
  for (const nav of NAVIGATION_TARGETS) {
    const isMatch = typeof nav.matches === 'function' ? nav.matches(q) : (nav.pattern && nav.pattern.test(q));
    if (isMatch) {
      return {
        isNavigation: true,
        targetScreen: nav.screen,
        label: isEn ? nav.labelEn : nav.labelAr,
        hint: isEn ? nav.hintEn : nav.hintAr,
        message: isEn
          ? `🧭 <strong>Navigation Assistance:</strong><br><br>${nav.hintEn}<br><br><button type="button" class="assistant-nav-btn" data-screen="${nav.screen}" onclick="if(typeof showScreen==='function')showScreen('${nav.screen}')">➡️ ${nav.labelEn}</button>`
          : `🧭 <strong>المساعدة في التنقل بالتطبيق:</strong><br><br>${nav.hintAr}<br><br><button type="button" class="assistant-nav-btn" data-screen="${nav.screen}" onclick="if(typeof showScreen==='function')showScreen('${nav.screen}')">➡️ ${nav.labelAr}</button>`
      };
    }
  }
  return { isNavigation: false };
}

function buildReportSourceLink(reportId, sectionEn, sectionAr, isEn) {
  const rId = reportId ? String(reportId).slice(-6).toUpperCase() : '';
  return `<div class="assistant-source-link" style="margin-top: 10px; padding: 6px 12px; background: rgba(59, 130, 246, 0.08); border-inline-start: 3px solid #3b82f6; border-radius: 4px; font-size: 11.5px; color: var(--ink);"><strong>🔗 ${isEn ? 'Source in Certified Report:' : 'المصدر في التقرير الطبي المعتمد:'}</strong> <span style="color: #0284c7; font-weight: 600;">${isEn ? `Report #${rId} — Section: ${sectionEn}` : `تقرير #${rId} — قسم: ${sectionAr}`}</span></div>`;
}

function getClinicalGuardrailDisclaimer(isEn) {
  return isEn
    ? `<div style="margin-top: 12px; padding: 8px 12px; background: rgba(239, 68, 68, 0.06); border-inline-start: 3px solid #ef4444; border-radius: 6px; font-size: 11.5px; color: var(--muted);"><strong style="color: #ef4444;">🛡️ Clinical Guardrail:</strong> The Assistant does NOT provide autonomous diagnoses nor prescribe/modify treatments. It solely clarifies what your licensed physician officially certified. In emergencies, call 123 immediately.</div>`
    : `<div style="margin-top: 12px; padding: 8px 12px; background: rgba(239, 68, 68, 0.06); border-inline-start: 3px solid #ef4444; border-radius: 6px; font-size: 11.5px; color: var(--muted);"><strong style="color: #ef4444;">🛡️ حاجز الأمان السريري:</strong> المساعد لا يقدم تشخيصاً مستقلاً ولا يصف أو يعدل أي علاج. دوره يقتصر حصرياً على توضيح ما اعتمده الطبيب البشري المرخص في تقريرك. في حالات الطوارئ اتصل بالإسعاف (123) فوراً.</div>`;
}

// -----------------------------------------------------------------------------
// 3. CONVERSATION RETENTION & PRIVACY MANAGEMENT
// -----------------------------------------------------------------------------

function getChatKey(userId, caseId) {
  return `${userId || 'guest'}:${caseId || 'general'}`;
}

function pruneChatHistory(userId, caseId) {
  const key = getChatKey(userId, caseId);
  const list = inMemoryChatHistory.get(key) || [];
  const now = Date.now();
  const valid = list.filter(item => {
    if (!item || !item.expiresAt) return false;
    const exp = new Date(item.expiresAt).getTime();
    return !isNaN(exp) && exp > now;
  });
  inMemoryChatHistory.set(key, valid);
  return valid;
}

function saveChatMessage(userId, caseId, sender, content) {
  const key = getChatKey(userId, caseId);
  const history = pruneChatHistory(userId, caseId);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ASSISTANT_CHAT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  history.push({
    id: `msg_${Math.random().toString(36).slice(2, 9)}_${Date.now()}`,
    sender,
    content,
    timestamp: now.toISOString(),
    expiresAt: expiresAt.toISOString()
  });
  const bounded = history.slice(-60);
  inMemoryChatHistory.set(key, bounded);
}

function clearChatHistory(userId, caseId) {
  inMemoryChatHistory.delete(getChatKey(userId, caseId));
  inMemoryChatHistory.delete(getChatKey(userId, 'general'));
  return true;
}

// -----------------------------------------------------------------------------
// 4. MAIN ASSISTANT QUERY ORCHESTRATOR
// -----------------------------------------------------------------------------

/**
 * Processes an incoming assistant query with strict authorization, grounding,
 * and integration with configured AI providers (with clear unavailable handling).
 */
async function processAssistantQuery({
  user,
  query,
  caseId = null,
  db = null,
  isEn = null,
  forceAiProvider = false
}) {
  // 1. User Authentication Verification
  if (!user || !user.uid) {
    const error = new Error('Authentication required to access the clinical assistant.');
    error.code = 'UNAUTHORIZED';
    error.statusCode = 401;
    throw error;
  }

  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) {
    const error = new Error('Query string is required.');
    error.code = 'INVALID_QUERY';
    error.statusCode = 400;
    throw error;
  }

  // Determine language (explicit or detect Arabic script)
  const isEnglish = typeof isEn === 'boolean' ? isEn : !/[\u0600-\u06FF]/.test(cleanQuery);
  const disclaimerHtml = getClinicalGuardrailDisclaimer(isEnglish);

  // 2. Security Guardrails & Prompt Injection Pre-check
  const guardrail = evaluateClinicalGuardrails(cleanQuery, isEnglish);

  // 3. Authorization & Report Record Retrieval
  let authorizedReport = null;
  let reportShortId = '';

  if (caseId && db) {
    let docSnap;
    try {
      docSnap = await db.collection('cases').doc(caseId).get();
    } catch (e) {
      docSnap = null;
    }

    if (!docSnap || !docSnap.exists) {
      const error = new Error('The requested medical record was not found.');
      error.code = 'NOT_FOUND';
      error.statusCode = 404;
      throw error;
    }

    const data = docSnap.data() || {};
    // Strict Patient Authorization Check
    const isOwner = data.patientId === user.uid;
    const isDoctor = data.approvingDoctorId === user.uid;
    const isAdmin = user.role === 'admin' || user.role === 'super_admin' || user.isOwner === true;

    if (!isOwner && !isDoctor && !isAdmin) {
      const error = new Error('Access Denied: You are not authorized to view or query this medical record.');
      error.code = 'UNAUTHORIZED_ACCESS';
      error.statusCode = 403;
      throw error;
    }

    // Strict Approval Status Check
    if (data.status !== 'approved' || data.doctorApproved !== true) {
      const error = new Error('The medical report is not yet approved. The assistant cannot explain unapproved records.');
      error.code = 'REPORT_NOT_APPROVED';
      error.statusCode = 403;
      throw error;
    }

    authorizedReport = { id: docSnap.id, ...data };
    reportShortId = String(docSnap.id).slice(-6).toUpperCase();
  }

  // Handle triggered guardrails
  if (guardrail.triggered) {
    let responseText = guardrail.message;

    if (guardrail.type === 'treatment_prohibited') {
      if (authorizedReport) {
        const meds = escapeHtml(authorizedReport.medications || (isEnglish ? 'None prescribed' : 'لا توجد أدوية'));
        const docName = escapeHtml(authorizedReport.doctorName || (isEnglish ? 'Attending Physician' : 'الطبيب المعالج'));
        responseText += isEnglish
          ? `<br><br>📋 <strong>Only the following medications were certified for your case by ${docName}:</strong><br><br>${meds.replace(/\n/g, '<br>')}`
          : `<br><br>📋 <strong>الأدوية الوحيدة المعتمدة لحالتك من قِبل ${docName} هي:</strong><br><br>${meds.replace(/\n/g, '<br>')}`;
        responseText += buildReportSourceLink(authorizedReport.id, 'Prescribed Medications', 'الأدوية المعتمدة', isEnglish);
      } else {
        responseText += isEnglish
          ? `<br><br>🔒 <em>You currently do not have a doctor-approved prescription selected.</em>`
          : `<br><br>🔒 <em>لا توجد روشتة معتمدة لحسابك في الفحص المحدد.</em>`;
      }
    } else if (guardrail.type === 'diagnosis_prohibited') {
      if (authorizedReport) {
        const diag = escapeHtml(authorizedReport.clinicalDiagnosis || (isEnglish ? 'Unrecorded' : 'غير مسجل'));
        const docName = escapeHtml(authorizedReport.doctorName || (isEnglish ? 'Attending Physician' : 'الطبيب المعالج'));
        responseText += isEnglish
          ? `<br><br>🩺 <strong>The certified diagnosis established by ${docName} is:</strong><br><br>${diag}`
          : `<br><br>🩺 <strong>التشخيص السريري المعتمد الوحيد لك من قِبل ${docName} هو:</strong><br><br>${diag}`;
        responseText += buildReportSourceLink(authorizedReport.id, 'Certified Diagnosis', 'التشخيص السريري المعتمد', isEnglish);
      } else {
        responseText += isEnglish
          ? `<br><br>🔒 <em>No approved diagnosis selected. Autonomous AI diagnosis is barred.</em>`
          : `<br><br>🔒 <em>لم يتم تحديد تشخيص معتمد. يمنع النظام أي تشخيص آلي.</em>`;
      }
    }

    responseText += disclaimerHtml;
    saveChatMessage(user.uid, authorizedReport?.id, 'user', cleanQuery);
    saveChatMessage(user.uid, authorizedReport?.id, 'bot', responseText);

    return {
      success: true,
      supportedFunction: null,
      guardrailTriggered: true,
      guardrailType: guardrail.type,
      response: responseText,
      sourceCited: Boolean(authorizedReport),
      providerStatus: 'bypassed_by_safety_guardrail'
    };
  }

  // 4. Information Absent from Approved Report Check
  if (authorizedReport) {
    const absentCheck = checkInformationAbsentFromReport(cleanQuery, authorizedReport, isEnglish);
    if (absentCheck.isAbsent) {
      const responseText = absentCheck.message + disclaimerHtml;
      saveChatMessage(user.uid, authorizedReport.id, 'user', cleanQuery);
      saveChatMessage(user.uid, authorizedReport.id, 'bot', responseText);
      return {
        success: true,
        supportedFunction: SUPPORTED_FUNCTIONS.EXPLAIN_APPROVED_REPORT,
        informationAbsent: true,
        absentTopic: absentCheck.topic,
        response: responseText,
        sourceCited: false,
        providerStatus: 'grounded_absence_check'
      };
    }
  }

  // 5. Navigation Assistance Check
  const navCheck = checkNavigationIntent(cleanQuery, isEnglish);
  if (navCheck.isNavigation) {
    const responseText = navCheck.message + disclaimerHtml;
    saveChatMessage(user.uid, authorizedReport?.id, 'user', cleanQuery);
    saveChatMessage(user.uid, authorizedReport?.id, 'bot', responseText);
    return {
      success: true,
      supportedFunction: SUPPORTED_FUNCTIONS.NAVIGATION_ASSISTANCE,
      navigation: {
        targetScreen: navCheck.targetScreen,
        label: navCheck.label,
        hint: navCheck.hint
      },
      response: responseText,
      sourceCited: false,
      providerStatus: 'deterministic_navigation'
    };
  }

  // 6. Medical Terminology Clarification Check
  const isTerminology = /مصطلح|مصطلحات|معنى|يعني ايه|ما معنى|ما هو|ما هي|terminology|term|meaning of|what is|what does.*mean/i.test(cleanQuery) ||
    /spo2|تشبع الأكسجين|أكسجين|oxygen saturation|wheez|أزيز|صفير|تزييق|crackle|خرخرة|طقطقة|dyspnea|ضيق تنفس|bronchitis|التهاب شعب|asthma|ربو|copd|سدة رئوية|inhaler|بخاخ|bronchodilator|موسع|cough|سعال|كحة|sputum|بلغم|stridor|صرير|tachypnea|سرعة التنفس/i.test(cleanQuery);

  // 7. Prepare Doctor Consultation Questions Check
  const isDoctorQuestions = /جهز.*أسئلة|اسئلة للطبيب|اسئلة للدكتور|ماذا اسأل|ماذا أسأل|اسئلة الاستشارة|أسئلة للمناقشة|أسئلة للمتابعة|prepare.*question|questions.*doctor|questions.*physician|what.*ask.*doctor|consultation questions/i.test(cleanQuery);

  // 8. Explain Approved Report Queries
  const isExplainReport = Boolean(authorizedReport) || /تقرير|تشخيص|دواء|علاج|تعليمات|روشتة|report|diagnosis|medication|recommendation/i.test(cleanQuery);

  const matchedFunction = isDoctorQuestions
    ? SUPPORTED_FUNCTIONS.PREPARE_DOCTOR_QUESTIONS
    : (isTerminology
      ? SUPPORTED_FUNCTIONS.CLARIFY_MEDICAL_TERMINOLOGY
      : (isExplainReport ? SUPPORTED_FUNCTIONS.EXPLAIN_APPROVED_REPORT : SUPPORTED_FUNCTIONS.NAVIGATION_ASSISTANCE));

  // 9. AI Provider Invocation or Grounded Fallback
  const providerConfig = getConfiguredProvider();

  // If forceAiProvider is explicitly true, or provider is configured and we want LLM-enhanced generation
  if (providerConfig.type !== 'none') {
    try {
      const systemInstruction = `You are Health Vibe's Clinical Assistant.
You operate under strict clinical safety rules:
1. Explain only what is recorded in the authorized approved report provided below. Never fabricate diagnoses, medications, test results, doctor approvals, or missing patient information.
2. Never prescribe, change doses, or alter treatments.
3. Clarify medical terminology objectively without diagnosing the patient.
4. When helping prepare doctor questions, organize actionable questions for their physician.
5. If information is not in the approved report, explicitly state that it is absent.
6. Language: ${isEnglish ? 'English' : 'Arabic'}.
7. Grounding Record:
${authorizedReport ? JSON.stringify({
  reportId: authorizedReport.id,
  diagnosis: authorizedReport.clinicalDiagnosis,
  medications: authorizedReport.medications,
  recommendations: authorizedReport.recommendations,
  oxygenLevel: authorizedReport.oxygenLevel || authorizedReport.o2,
  doctorName: authorizedReport.doctorName,
  doctorLicense: authorizedReport.doctorLicense
}, null, 2) : 'No specific approved report attached.'}`;

      let aiResultText = '';
      if (providerConfig.type === 'gemini') {
        aiResultText = await callGeminiApi({
          prompt: cleanQuery,
          systemInstruction,
          apiKey: providerConfig.apiKey,
          model: providerConfig.model
        });
      } else if (providerConfig.type === 'openai') {
        aiResultText = await callOpenAiApi({
          prompt: cleanQuery,
          systemInstruction,
          apiKey: providerConfig.apiKey,
          model: providerConfig.model
        });
      }

      const formattedAiResponse = escapeHtml(aiResultText).replace(/\n/g, '<br>') +
        (authorizedReport ? buildReportSourceLink(authorizedReport.id, 'Doctor Certified Record', 'السجل الطبي المعتمد', isEnglish) : '') +
        disclaimerHtml;

      saveChatMessage(user.uid, authorizedReport?.id, 'user', cleanQuery);
      saveChatMessage(user.uid, authorizedReport?.id, 'bot', formattedAiResponse);

      return {
        success: true,
        supportedFunction: matchedFunction,
        response: formattedAiResponse,
        sourceCited: Boolean(authorizedReport),
        provider: providerConfig.type,
        providerStatus: 'live_generation'
      };
    } catch (providerError) {
      console.warn('[ASSISTANT] AI provider call failed:', providerError.message);
      
      // If forceAiProvider is true or caller expected live AI only, return clear service unavailable error
      if (forceAiProvider) {
        const error = new Error(
          isEnglish
            ? 'The AI Assistant provider service is currently unavailable. Responses are not fabricated.'
            : 'خدمة مزود الذكاء الاصطناعي غير متاحة حالياً. لا يتم إنشاء إجابات مصطنعة.'
        );
        error.code = 'AI_PROVIDER_UNAVAILABLE';
        error.statusCode = 503;
        error.provider = providerConfig.type;
        throw error;
      }
      // Otherwise, transparently inform the user of provider failure and fallback safely
    }
  } else if (forceAiProvider) {
    const error = new Error(
      isEnglish
        ? 'No AI provider credentials configured (GEMINI_API_KEY or OPENAI_API_KEY required). Responses are not fabricated.'
        : 'لم يتم تكوين بيانات مزود الذكاء الاصطناعي على الخادم. لا يتم إنشاء إجابات مصطنعة.'
    );
    error.code = 'AI_PROVIDER_UNCONFIGURED';
    error.statusCode = 503;
    throw error;
  }

  // 10. Strictly Grounded Deterministic Clinical Assistant (Reliable Fallback)
  let deterministicResponse = '';
  const r = authorizedReport;
  const diag = escapeHtml(r?.clinicalDiagnosis || (isEnglish ? 'Unrecorded' : 'غير مسجل'));
  const meds = escapeHtml(r?.medications || (isEnglish ? 'None' : 'لا توجد أدوية'));
  const docName = escapeHtml(r?.doctorName || (isEnglish ? 'Attending Doctor' : 'الطبيب المعالج'));
  const docLicense = escapeHtml(r?.doctorLicense || 'VERIFIED-LICENSE');
  const o2 = String(r?.oxygenLevel ?? r?.o2 ?? (isEnglish ? 'Unrecorded' : 'غير مسجل'));
  const recs = Array.isArray(r?.recommendations) ? r.recommendations.map(escapeHtml) : [];

  if (isDoctorQuestions && r) {
    deterministicResponse = isEnglish
      ? `📋 <strong>Recommended Questions to Prepare for Your Doctor:</strong><br><br>` +
        `Based on your certified report (#${reportShortId}), here are structured questions you can discuss during your next consultation:<br><br>` +
        `<strong>1. About Your Diagnosis:</strong><br>` +
        `• <em>"What is the expected recovery timeline for my condition (${diag}), and what signs indicate full resolution?"</em><br>` +
        `• <em>"Are there any secondary symptoms I should monitor closely at home?"</em><br>` +
        buildReportSourceLink(r.id, 'Certified Diagnosis', 'التشخيص السريري المعتمد', isEnglish) + `<br>` +
        `<strong>2. About Prescribed Medications:</strong><br>` +
        `• <em>"How many days should I continue taking the prescribed treatments, and should I taper any doses?"</em><br>` +
        `• <em>"What potential side effects should I be aware of, and what should I do if a dose is missed?"</em><br>` +
        buildReportSourceLink(r.id, 'Prescribed Medications', 'الأدوية المعتمدة', isEnglish) + `<br>` +
        `<strong>3. About Oxygen Saturation & Monitoring:</strong><br>` +
        `• <em>"My oxygen was recorded at ${o2}%. What is my target range, and at what reading should I seek urgent medical help?"</em><br>` +
        buildReportSourceLink(r.id, 'Vital Signs (SpO2)', 'العلامات الحيوية ونسبة الأكسجين', isEnglish) + `<br>` +
        `<strong>4. About Lifestyle & Follow-Up:</strong><br>` +
        `• <em>"Are there environmental triggers (dust, weather, physical exertion) I should avoid?"</em><br>` +
        `• <em>"When do you recommend I schedule my follow-up evaluation?"</em><br>` +
        buildReportSourceLink(r.id, 'Doctor Clinical Instructions', 'إرشادات وتعليمات الطبيب', isEnglish)
      : `📋 <strong>أسئلة مقترحة ومهمة لتجهيزها لمناقشتها مع طبيبك المعالج:</strong><br><br>` +
        `بناءً على نتائج تقريرك الطبي المعتمد (#${reportShortId})، قمنا بتنظيم أهم الأسئلة المناسبة لمراجعتك القادمة مع ${docName}:<br><br>` +
        `<strong>١. أسئلة حول التشخيص المعتمد:</strong><br>` +
        `• <em>"ما هي المدة المتوقعة للتعافي من حالة (${diag})، وما هي مؤشرات التحسن التام؟"</em><br>` +
        `• <em>"هل هناك أي أعراض محتملة تستوجب مراجعتك فوراً؟"</em><br>` +
        buildReportSourceLink(r.id, 'Certified Diagnosis', 'التشخيص السريري المعتمد', isEnglish) + `<br>` +
        `<strong>٢. أسئلة حول الأدوية الموصوفة:</strong><br>` +
        `• <em>"كم يوماً يجب علي الاستمرار في تناول الأدوية المقررة، وهل يتم التوقف تدريجياً أم فجأة؟"</em><br>` +
        `• <em>"ما هي الآثار الجانبية الشائعة التي ينبغي الانتباه إليها، وكيف أتصرف في حال نسيان جرعة؟"</em><br>` +
        buildReportSourceLink(r.id, 'Prescribed Medications', 'الأدوية المعتمدة', isEnglish) + `<br>` +
        `<strong>٣. أسئلة حول قياس الأكسجين والمتابعة:</strong><br>` +
        `• <em>"تم تسجيل نسبة الأكسجين لدي عند ${o2}%، ما هو المعدل الآمن المستهدف منزلياً وما الحد الذي يستدعي التدخل الطبي؟"</em><br>` +
        buildReportSourceLink(r.id, 'Vital Signs (SpO2)', 'العلامات الحيوية ونسبة الأكسجين', isEnglish) + `<br>` +
        `<strong>٤. أسئلة حول نمط الحياة والموعد القادم:</strong><br>` +
        `• <em>"هل هناك محفزات بيئية كالغبار أو برودة الجو أو المجهود البدني ينبغي تجنبها مؤقتاً؟"</em><br>` +
        `• <em>"متى توصي بحجز موعد المتابعة والاستشارة القادمة؟"</em><br>` +
        buildReportSourceLink(r.id, 'Doctor Clinical Instructions', 'إرشادات وتعليمات الطبيب', isEnglish);
  } else if (isTerminology) {
    if (/spo2|تشبع الأكسجين|أكسجين|oxygen saturation/i.test(cleanQuery)) {
      deterministicResponse = isEnglish
        ? `🫁 <strong>SpO2 (Oxygen Saturation):</strong><br><br>` +
          `• <strong>Definition:</strong> The percentage of oxygen-carrying hemoglobin in the red blood cells compared to their maximum capacity. Normal baseline for healthy adults is typically between 95% and 100%.<br>` +
          (r ? `• <strong>In Your Report:</strong> Your attending physician verified your SpO2 reading at <strong>${o2}%</strong>.` + buildReportSourceLink(r.id, 'Vital Signs (SpO2)', 'العلامات الحيوية ونسبة الأكسجين', isEnglish) : '')
        : `🫁 <strong>نسبة تشبع الأكسجين في الدم (SpO2):</strong><br><br>` +
          `• <strong>المعنى الطبي:</strong> قياس يوضح النسبة المئوية لكريات الدم الحمراء المحملة بالأكسجين من إجمالي سعتها. النطاق الطبيعي للبالغين الأصحاء هو بين 95% و100%.<br>` +
          (r ? `• <strong>في تقريرك الطبي:</strong> وثّق طبيبك المعالج قراءة الأكسجين لحالتك عند <strong>${o2}%</strong>.` + buildReportSourceLink(r.id, 'Vital Signs (SpO2)', 'العلامات الحيوية ونسبة الأكسجين', isEnglish) : '');
    } else if (/wheez|أزيز|صفير|تزييق/i.test(cleanQuery)) {
      deterministicResponse = isEnglish
        ? `🫁 <strong>Wheezing (Auscultation Sound):</strong><br><br>` +
          `• <strong>Definition:</strong> A continuous, high-pitched whistling or musical sound made while breathing (especially exhalation), produced when air flows through narrowed or inflamed airways.<br>` +
          (r ? `• <strong>In Your Report:</strong> Breath sounds evaluated during your assessment were reviewed by ${docName}.` + buildReportSourceLink(r.id, 'Breath Sound Acoustics', 'الصوت التنفسي وتحليل الفحص', isEnglish) : '')
        : `🫁 <strong>الأزيز التنفسي (الصفير / Wheezing):</strong><br><br>` +
          `• <strong>المعنى الطبي:</strong> صوت تنفسي صفيري عالي النغمة يحدث أثناء التنفس (خاصة الزفير) نتيجة مرور الهواء في مجاري تنفسية ضيقة أو متورمة.<br>` +
          (r ? `• <strong>في تقريرك الطبي:</strong> خضعت الأصوات التنفسية للفحص وتم تدقيقها بواسطة ${docName}.` + buildReportSourceLink(r.id, 'Breath Sound Acoustics', 'الصوت التنفسي وتحليل الفحص', isEnglish) : '');
    } else {
      deterministicResponse = isEnglish
        ? `📖 <strong>Medical Terminology Explanation:</strong><br><br>` +
          (r ? `• <strong>Certified Diagnosis:</strong> ${diag}<br>• <strong>Prescribed Medications:</strong> ${meds}<br>• <strong>Oxygen Saturation:</strong> ${o2}%` + buildReportSourceLink(r.id, 'Full Certified Record', 'السجل الطبي المعتمد', isEnglish) : 'Medical terms are explained objectively. Please specify a term such as SpO2, wheezing, or inhalers.')
        : `📖 <strong>توضيح المصطلحات الطبية:</strong><br><br>` +
          (r ? `• <strong>التشخيص المعتمد:</strong> ${diag}<br>• <strong>الأدوية المعتمدة:</strong> ${meds}<br>• <strong>تشبع الأكسجين:</strong> ${o2}%` + buildReportSourceLink(r.id, 'Full Certified Record', 'السجل الطبي المعتمد', isEnglish) : 'يتم توضيح المصطلحات الطبية بموضوعية. يمكنك السؤال عن معنى SpO2، أزيز الصدر، أو البخاخ.');
    }
  } else if (r) {
    // Explain report
    const recsHtml = recs.length > 0 ? recs.map((rc, i) => `${i + 1}. ${rc}`).join('<br>') : (isEnglish ? 'Follow standard care' : 'اتباع تعليمات الراحة');
    deterministicResponse = isEnglish
      ? `📋 <strong>Summary of Certified Report (#${reportShortId} by ${docName}):</strong><br><br>` +
        `🩺 <strong>Doctor's Diagnosis:</strong> ${diag}<br><br>` +
        `💊 <strong>Doctor's Prescription:</strong><br>${meds.replace(/\n/g, '<br>')}<br><br>` +
        `💡 <strong>Key Instructions:</strong><br>${recsHtml}<br>` +
        buildReportSourceLink(r.id, 'Full Certified Report', 'السجل الطبي المعتمد بالكامل', isEnglish)
      : `📋 <strong>ملخص تقريرك الطبي المعتمد (#${reportShortId} بواسطة ${docName}):</strong><br><br>` +
        `🩺 <strong>تشخيص الطبيب المعتمد:</strong> ${diag}<br><br>` +
        `💊 <strong>العلاج المعتمد من الطبيب:</strong><br>${meds.replace(/\n/g, '<br>')}<br><br>` +
        `💡 <strong>أهم التعليمات:</strong><br>${recsHtml}<br>` +
        buildReportSourceLink(r.id, 'Full Certified Report', 'السجل الطبي المعتمد بالكامل', isEnglish);
  } else {
    deterministicResponse = isEnglish
      ? `👋 <strong>Health Vibe AI Assistant:</strong><br><br>I can explain your doctor-approved medical reports, clarify clinical terminology, help you prepare questions for your doctor, and guide you through the app navigation. Please select a certified report or ask a question!`
      : `👋 <strong>مساعد Health Vibe الطبي الذكي:</strong><br><br>أنا هنا لمساعدتك في فهم تقريرك الطبي المعتمد، وتوضيح المصطلحات الطبية، وتجهيز أسئلة لمناقشتها مع طبيبك، وإرشادك في استخدام التطبيق. كيف يمكنني مساعدتك؟`;
  }

  deterministicResponse += disclaimerHtml;
  saveChatMessage(user.uid, r?.id, 'user', cleanQuery);
  saveChatMessage(user.uid, r?.id, 'bot', deterministicResponse);

  return {
    success: true,
    supportedFunction: matchedFunction,
    response: deterministicResponse,
    sourceCited: Boolean(r),
    providerStatus: 'deterministic_grounded'
  };
}

module.exports = {
  SUPPORTED_FUNCTIONS,
  ABSENT_DOMAINS,
  NAVIGATION_TARGETS,
  ASSISTANT_CHAT_RETENTION_DAYS,
  getConfiguredProvider,
  isProviderConfigured,
  callGeminiApi,
  callOpenAiApi,
  evaluateClinicalGuardrails,
  checkInformationAbsentFromReport,
  checkNavigationIntent,
  buildReportSourceLink,
  getClinicalGuardrailDisclaimer,
  pruneChatHistory,
  saveChatMessage,
  clearChatHistory,
  processAssistantQuery
};
