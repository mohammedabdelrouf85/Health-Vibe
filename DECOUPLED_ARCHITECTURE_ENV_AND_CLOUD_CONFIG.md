# توثيق الإعدادات ومراقبة مؤشرات الأداء في السحابة
## معايير البيئات السحابية، ضبط الـ CORS، ومراقبة مؤشرات الأداء لمنظومة Health Vibe AI المنفصلة
*إصدار الوثيقة: 2.0.0 | التاريخ: أكتوبر 2026 | المعيار الهندسي المعتمد للإنتاج السحابي*

---

## 1. الملخص التنفيذي وهيكلية البيئات السحابية (Cloud Environments Matrix)

تعتمد منصة **Health Vibe AI** بعد فصل الواجهة الأمامية عن الخدمة الخلفية (**Frontend/Backend Decoupling**) نموذج تشغيل سحابي مستقل ثلاثي المستويات:

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                        DECOUPLED CLOUD ECOSYSTEM ARCHITECTURE                   │
├─────────────────────────┬─────────────────────────┬─────────────────────────────┤
│   Next.js 14+ Web App   │   Flutter Mobile App    │     Cloud Ingress / WAF     │
│  (Vercel / Cloud Run)   │    (Android / iOS)      │   (Cloudflare / CDN Edge)   │
└────────────┬────────────┴────────────┬────────────┴──────────────┬──────────────┘
             │                         │                           │
             └─────────────────────────┼───────────────────────────┘
                                       ▼
             ┌─────────────────────────────────────────────────────┐
             │       Headless Express REST API & Microservices     │
             │       (Google Cloud Run / Cloud Functions v2)       │
             └─────────────────────────┬───────────────────────────┘
                                       ▼
             ┌─────────────────────────────────────────────────────┐
             │    Firebase Firestore / Storage / Secret Manager    │
             │           (Server-Authoritative Zero-Trust)         │
             └─────────────────────────────────────────────────────┘
```

### مستويات البيئات السحابية الثلاث:

| المقياس | بيئة التطوير المحلي (`development`) | بيئة المعاينة والتأهيل (`staging`) | بيئة الإنتاج السحابي (`production`) |
| :--- | :--- | :--- | :--- |
| **واجهة الويب (Next.js)** | `http://localhost:3000` | `https://staging.healthvibe.ai` | `https://healthvibe.ai` و `https://app.healthvibe.ai` |
| **الخدمة الخلفية (API)** | `http://127.0.0.1:4000` | `https://api-staging.healthvibe.ai` | `https://api.healthvibe.ai` |
| **مشروع Firebase** | `health-vibes-dev` (Emulators) | `health-vibes-staging` | `health-vibes-prod` |
| **جدار الحماية والـ WAF** | معطل (أدوات التطوير المحلية) | Edge WAF + تجربة قواعد الحظر | Cloudflare WAF + In-Process Probe Defense |
| **شهادات App Check** | معطلة (`ENFORCE_APP_CHECK=false`) | وضع الاختبار (Debug Provider) | مشددة (Play Integrity / DeviceCheck / reCAPTCHA v3) |

---

## 2. جدول متغيرات البيئة للواجهات الأمامية المنفصلة (Frontend Environment Configuration)

### أ. واجهة الويب الحديثة (Next.js 14+ / React): ملف `.env.production`

```env
# عنوان الخدمة الخلفية المستقلة (REST API Base URL)
NEXT_PUBLIC_API_URL=https://api.healthvibe.ai

# مفتاح الموقع لشهادة التحقق السحابية (Firebase App Check)
NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY=6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI

# تفعيل التشفير المحلي للتوكنات (AES-256-GCM) في المتصفح
NEXT_PUBLIC_ENABLE_LOCAL_STORAGE_ENCRYPTION=true

# مهلة الاتصال بالشبكة بالمللي ثانية (Network Timeout)
NEXT_PUBLIC_CLIENT_TIMEOUT_MS=12000

# أقصى عدد لمحاولات إعادة الاتصال التلقائية عند الخطأ العابر
NEXT_PUBLIC_MAX_RETRIES=2

# معرف إصدار العميل البرمجي
NEXT_PUBLIC_CLIENT_PLATFORM=HealthVibe_NextJS_Web/2.0.0

# نقطة استقبال مؤشرات أداء الويب وتيليمتري الأداء السحابي
NEXT_PUBLIC_TELEMETRY_INGEST_URL=https://api.healthvibe.ai/api/telemetry/vitals
```

### ب. تطبيق الموبايل (Flutter Companion App): ملف `mobile/.env.production`

```env
HV_API_BASE_URL=https://api.healthvibe.ai
HV_APP_CHECK_PROVIDER=play_integrity
HV_SECURE_STORAGE_KEY_ALIAS=healthvibe_mobile_vault_key
HV_ENABLE_BIOMETRIC_LOCK=true
HV_TELEMETRY_ENABLED=true
```

---

## 3. إعدادات الخادم وجدار حماية الـ CORS (Cross-Origin Resource Sharing)

في البنية المنفصلة، لا يتم إرسال طلبات الواجهة الأمامية من نفس نطاق الخادم (Cross-Origin). لذلك، تفرض الخدمة الخلفية سياسة CORS صارمة تمنع ثغرات انتحال النطاقات (**Domain Spoofing**):

```javascript
// backend/server.js CORS Policy Implementation
const ALLOWED_PRODUCTION_ORIGINS = Object.freeze([
  'https://healthvibe.ai',
  'https://app.healthvibe.ai',
  'https://admin.healthvibe.ai',
  'https://staging.healthvibe.ai'
]);

const corsOptions = {
  origin: function (origin, callback) {
    // السماح للطلبات الخالية من ترويسة Origin (مثل تطبيقات الموبايل ومهام Cron الداخلية)
    if (!origin) return callback(null, true);
    
    if (ALLOWED_PRODUCTION_ORIGINS.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS_BLOCKED: Origin '${origin}' is not authorized.`));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Authorization',
    'Content-Type',
    'Accept',
    'X-Client-Platform',
    'X-Client-Timestamp',
    'X-Request-Nonce',
    'X-Clinic-Tenant-Id',
    'X-Payload-Checksum',
    'X-Firebase-AppCheck'
  ],
  exposedHeaders: ['X-Trace-Id', 'X-Response-Time-Ms'],
  credentials: true,
  maxAge: 86400 // التخزين المؤقت لنتائج Pre-flight لمدة 24 ساعة
};
```

---

## 4. مراقبة مؤشرات الأداء في السحابة (Cloud Performance & Telemetry SLAs)

لضمان جودة الرعاية والامتثال لميثاق الخدمة مع العيادات الشريكة، تم ربط العميل البرمجي [`sdk/cloud-telemetry.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/sdk/cloud-telemetry.js) بمنظومة المراقبة السحابية عبر 4 مستويات دقيقة:

### المستويات الأربعة لمؤشرات الأداء:

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                      HEALTH VIBE AI 4-TIER OBSERVABILITY                        │
├─────────────────────┬─────────────────────┬─────────────────────┬───────────────┤
│    المستوى 1        │      المستوى 2      │      المستوى 3      │   المستوى 4   │
│  تجربة المستخدم     │    استجابة السحابة  │    السلامة السريرية │ التكلفة والميزانية│
│  Core Web Vitals    │    Backend Latency  │    Clinical Safety  │ Cloud Budget  │
├─────────────────────┼─────────────────────┼─────────────────────┼───────────────┤
│ • LCP < 1.2s        │ • p95 < 400ms       │ • 0 أخطاء فرز حرجة  │ • حد أقصى شهري│
│ • FID/INP < 100ms   │ • p99 < 800ms       │ • زمن إشعار الطوارئ │   5,000 EGP   │
│ • CLS < 0.05        │ • خطأ (5xx) < 0.05% │   < 1.5 ثانية       │ • قاطع تلقائي │
│ • FCP < 0.8s        │ • Uptime >= 99.9%   │ • توافق الأطباء >95%│   عند 100%    │
└─────────────────────┴─────────────────────┴─────────────────────┴───────────────┘
```

### تفاصيل المستويات والمعايير المعتمدة:

1. **المستوى 1: مؤشرات أداء تجربة المستخدم (Core Web Vitals):**
   - **LCP (Largest Contentful Paint):** يجب ألا يتجاوز **1.2 ثانية** لعرض شاشة الفرز السريري.
   - **INP (Interaction to Next Paint):** استجابة فورية لأزرار الإدخال والتقييم في أقل من **100 مللي ثانية**.
   - **CLS (Cumulative Layout Shift):** ثبات بصري تام **< 0.05** لمنع أي نقرات خاطئة أثناء إدخال العلامات الحيوية.

2. **المستوى 2: مؤشرات استجابة الخدمة الخلفية (Cloud SLA & Latency):**
   - **الاستجابة المئوية 95 (p95 API Latency):** أقل من **400 مللي ثانية** تحت ضغط استدعاءات العيادات المتزامنة.
   - **الاستجابة المئوية 99 (p99 API Latency):** أقل من **800 مللي ثانية**.
   - **معدل أخطاء الخادم (5xx Error Rate):** أقل من **0.05%**، مع إطلاق تنبيه فوري عند تجاوز 3 أخطاء متتالية.
   - **جاهزية الخدمة (Uptime SLA):** 99.9% مع مراقبة حية عبر نقطة الفحص الطبي `GET /api/health`.

3. **المستوى 3: مقاييس السلامة السريرية الحتمية:**
   - **زمن بث الإنذار الأحمر (Urgent Red-Flag Dispatch):** أقل من **1.5 ثانية** لإشعار الطبيب واستدعاء الإسعاف عند هبوط الأكسجين تحت 88%.
   - **نسبة التوافق السريري (Physician Concordance):** أعلى من **95.0%** بين الفرز الذكي واعتماد الطبيب البشري.
   - **حظر التشخيص التلقائي:** نسبة 100% لضرورة المرور عبر بوابة اعتماد الطبيب المرخص قبل اعتماد التقرير النهائي.

4. **المستوى 4: المراقبة المالية وتتبع تكلفة السحابة والـ APIs الخارجية:**
   - تتبع لحظي عبر [`backend/cost-monitoring-service.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/cost-monitoring-service.js) باستهداف سقف مالي **5,000 جنيه مصري/شهرياً**.
   - مستويات الإنذار التلقائي:
     - عند 70% (3,500 ج.م): إنذار مبكر ومتابعة معدل الاستهلاك.
     - عند 85% (4,250 ج.م): تنبيه للإدارة التقنية.
     - عند 95% (4,750 ج.م): تقليص الاستعلامات غير الحرجة.
     - عند 100% (5,000 ج.م): **تفعيل القاطع المالي التلقائي (Circuit Breaker)** لحظر العمليات التكلفية غير السريرية.

---

## 5. حوكمة المفاتيح السرية وحماية بيانات المرضى (Secrets & PHI Governance)

- **حظر تضمين المفاتيح في الشيفرة:** يُمنع منعاً باتاً كتابة أي مفاتيح خاصة لـ Firebase أو Gemini أو Twilio أو بريد الإشعارات داخل مستودع Git.
- **إدارة الأسرار السحابية:** الاعتماد على **Google Secret Manager** لحقن المفاتيح أثناء تشغيل الحاوية في Cloud Run.
- **عزل التيليميتري عن البيانات السريرية:** تقوم دالة [`sanitizeMetadata`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/sdk/cloud-telemetry.js) بحذف وتجريد أي علامات حيوية (SpO2, درجة حرارة، ضغط الدم) أو بيانات تعريفية شخصية (اسم، بريد، هاتف) قبل إرسال مصفوفات الأداء السحابية.
