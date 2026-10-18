# دليل الانحدار والعقود البرمجية لتحديد معدل الطلبات (Regression & Contracts Guide)
## API Rate Limiting, Throttling & Integration Invariants
### Health Vibe AI Platform — Enterprise Medical Grade

---

## 1. مواصفات عقد الاستجابة القياسي (API Response Contract Specifications)

### 1. الاستجابة الطبيعية الناجحة (HTTP 200/201 Success)
تتضمن كافة الاستجابات المعتمدة الترويسات القياسية التالية وفق مواصفة **RFC 6585**:
```http
HTTP/1.1 200 OK
Content-Type: application/json
X-RateLimit-Limit: 25
X-RateLimit-Remaining: 24
X-RateLimit-Reset: 58
X-RateLimit-Policy: 25;w=60
```

### 2. استجابة تجاوز السقف المسموح (HTTP 429 Too Many Requests)
```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json; charset=utf-8
Retry-After: 42
X-RateLimit-Limit: 25
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 42
X-RateLimit-Policy: 25;w=60

{
  "success": false,
  "error": "RATE_LIMIT_EXCEEDED",
  "message": "تم تجاوز الحد الأقصى للطلبات المسموحة في الدقيقة الواحدة. يرجى الانتظار والمحاولة لاحقاً.",
  "messageEn": "Rate limit exceeded. Too many requests per minute. Please retry shortly.",
  "tier": "DOCUS_AI_ASSISTANT",
  "retryAfterSeconds": 42,
  "emergencyNotice": "في حالات الطوارئ الطبية الحرجة، يرجى الاتصال الفوري بالإسعاف المصري على الرقم 123."
}
```

### 3. استجابة تشبع ممر العيادة المتزامن (HTTP 503 Tenant Capacity)
```http
HTTP/1.1 503 Service Unavailable
Content-Type: application/json; charset=utf-8

{
  "success": false,
  "error": "TENANT_CONCURRENCY_EXCEEDED",
  "message": "تم الوصول للحد الأقصى للطلبات المتزامنة المسموحة لعيادتك (50 طلب متزامن). جاري تخفيف الضغط، يرجى المحاولة بعد قليل.",
  "messageEn": "Tenant concurrency lane saturated (50 in-flight requests). Please retry in a few seconds."
}
```

---

## 2. العقود والثوابت البرمجية لمنع الانحدار (7 Core Regression Invariants)

| المعرف (Invariant ID) | اسم العقد الثابت (Invariant Name) | الشرط الرياضي الصارم (Mathematical Condition) | آلية التحقق البرمجي |
| :--- | :--- | :--- | :--- |
| **REGRESSION 1** | **ثابت عدم إسقاط الطوارئ (Zero-Drop Emergency Invariant)** | $P(\text{Drop} \mid \text{Emergency}) = 0.00\%$ | فحص 50 اتصال طوارئ متزامن والتأكد من قبولها جميعاً فورياً |
| **REGRESSION 2** | **ثبات حدود النافذة المنزلقة (Sliding Window Invariant)** | $\sum_{t - W}^{t} R_i \le \text{Limit}$ | منع ثغرة الاندفاع ومضاعفة الحصة عند الدقيقة :59 و :00 |
| **REGRESSION 3** | **عقد استدلال Docus AI Assistant** | $\text{Max Allowed} = 20 + 5 = 25 \text{ req/min}$ | التأكد من رفض الطلب رقم 26 برمز 429 وإشعار التراجع |
| **REGRESSION 4** | **ثبات ترويسات RFC 6585 و IETF** | ترويسات إجبارية في كل استجابة API | التحقق من وجود Limit و Remaining و Reset و Policy |
| **REGRESSION 5** | **استمرارية الرعاية والفتح الآمن (Fail-Open)** | $\text{Limiter Exception} \implies \text{HTTP 200/Forward}$ | عدم إرجاع 500 للمريض عند تعطل مخزن الذاكرة المؤقت |
| **REGRESSION 6** | **تحرير ممرات التزامن عند إغلاق الاتصال** | $\text{ActiveSlots}_{\text{after}} = \text{ActiveSlots}_{\text{before}} - 1$ | تحرير الحصة فور انبعاث حدث `finish` أو `close` للمقبس |
| **REGRESSION 7** | **القفل التدريجي وحظر الـ PHI** | $3 \text{ Breaches} \implies \text{Lockout}(900s) \land \text{Zero PHI}$ | حظر تكرار محاولات الهجوم الغاشم ورفض المفاتيح الطبية |

---

## 3. مصفوفة اختبارات الانحدار والتحقق التلقائي (Regression Test Matrix)

| ملف الاختبار (Test Suite File) | مجال التحقق (Verification Scope) | عدد الاختبارات | النتيجة |
| :--- | :--- | :---: | :---: |
| [`tests/api_rate_limiting_engineering.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/api_rate_limiting_engineering.test.js) | خوارزمية النافذة المنزلقة، فئات الحصص، واستثناءات الطوارئ | 5 | ✅ 100% ناجح |
| [`tests/api_rate_limiting_cloud_telemetry_and_monitoring.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/api_rate_limiting_cloud_telemetry_and_monitoring.test.js) | عدادات المؤشرات، ممرات العيادات، وتنسيق بروميثيوس | 4 | ✅ 100% ناجح |
| [`tests/api_rate_limiting_regression_and_integration.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/api_rate_limiting_regression_and_integration.test.js) | **العقود السبعة الصارمة (REGRESSION 1 - 7)** | 7 | ✅ 100% ناجح |
| [`tests/api_rate_limiting_security_and_isolation.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/api_rate_limiting_security_and_isolation.test.js) | عزل الجار المزعج، منع التخمين، وحظر تسريب الـ PHI | 9 | ✅ 100% ناجح |
| [`tests/api_rate_limiting_ui_binding_and_error_handling.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/api_rate_limiting_ui_binding_and_error_handling.test.js) | واجهات المستخدم، العد التنازلي، وتراجع الاتصال الأسي | 3 | ✅ 100% ناجح |
| **الإجمالي** | **تغطية شاملة لكافة مسارات النظام وموثوقية العقود** | **28** | **✅ 100% نجاح تام** |

---

## 4. أمر تشغيل الاختبارات السريعة (Fast Test Execution Command)

لتشغيل كامل حزمة اختبارات تحديد معدل الطلبات والتأكد من عدم حدوث أي انحدار:
```powershell
node --test tests/api_rate_limiting_*.test.js
```
