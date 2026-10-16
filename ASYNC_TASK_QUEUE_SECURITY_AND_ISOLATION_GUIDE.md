# دليل ضوابط الحماية والتشفير والعزل لنظام الطوابير غير المتزامنة
## Async Task Queue Security, Encryption & Isolation Guide
### Health Vibe AI Platform — Version 1.0 (Enterprise Medical Grade)

---

## 1. الأهداف الأمنية والامتثال السريري (Security Objectives & Compliance)

صُممت ضوابط الحماية لطابور المهام غير المتزامنة (`AsyncTaskQueue`) لضمان عدم تعرض بيانات المرضى الحساسة (PHI/PII) لأي تسريب أو تلاعب أثناء انتقالها أو تخزينها المؤقت في الطابور:

| الضابط الأمني | المعيار السريري والقانوني | آلية التنفيذ البرمجية |
| :--- | :---: | :--- |
| **تشفير حمولات المهام (At-Rest & In-Flight)** | HIPAA § 164.312(a)(2)(iv) | تشفير تام عبر **AES-256-GCM** مع شعاع تهيئة فريد (IV 96-bit) ووسم مصادقة (Auth Tag). |
| **نزاهة المهام ومنع الحقن والتسميم** | HIPAA § 164.312(c)(1) | توقيع مغلف المهمة بـ **HMAC-SHA256** والتحقق الآمن زمنياً `crypto.timingSafeEqual`. |
| **انعدام تسريب الهويات والسجلات (Zero-PHI)** | القانون المصري رقم 151 لسنة 2020 | فلترة وتنقيح آلي يحجب أرقام الهوية القومية المصرية، أرقام الهواتف، والتشخيص السريري. |
| **عزل العيادات والمستأجرين (Multi-Tenancy)** | المادة 3 & 4 من القانون 151/2020 | فرض حدود صارمة على مستوى النطاق (`enforceTenantBoundary`) تمنع استطلاع مهام عيادة أخرى. |
| **الحماية من هجمات الحرمان من الخدمة (Anti-DoS)** | معايير OWASP API Security | خوارزمية النافذة المنزلقة (Sliding Window) لتقييد معدل المهام وحماية عمال الـ PDF. |
| **التحكم في الصلاحيات وإعادة التشغيل (RBAC)** | Principle of Least Privilege | حظر استعادة مهام الـ DLQ أو تفريغ الطابور لغير المشرفين ومديري العيادات. |

---

## 2. معمارية التشفير والمصادقة المزدوجة (Cryptographic Architecture)

```mermaid
flowchart TD
    subgraph Client_Request [طلب إنشاء المهمة]
        Payload[الحمولة الطبية الأصلية: تشخيص، روشتة، هوية المريض]
    end

    subgraph Security_Shield [درع الحماية والتشفير - TaskSecurityService]
        Payload -->|1. AES-256-GCM| Encrypted[Ciphertext + 12-byte IV + 16-byte AuthTag]
        Encrypted --> Envelope[بناء مغلف المهمة: id, taskType, priority, clinicId, encryptedPayload]
        Envelope -->|2. HMAC-SHA256| SignedEnvelope[توقيع المغلف بالبصمة المشفرة Signature]
    end

    subgraph Queue_State [طابور المهام في الذاكرة / Redis]
        SignedEnvelope --> Memory[(تخزين آمن ومحمي من الاختراق في الذاكرة)]
    end

    subgraph Worker_Execution [تنفيذ المهمة عبر العامل الخلفي]
        Memory --> Fetch[التقاط المهمة بواسطة العامل]
        Fetch -->|3. التحقق من التوقيع| SigCheck{crypto.timingSafeEqual}
        SigCheck -->|فشل التوقيع| AlertTamper[إحباط فوري + إنذار اختراق أمني P1 + DLQ]
        SigCheck -->|نجاح التوقيع| Decrypt[فك التشفير AES-256-GCM والتحقق من AuthTag]
        Decrypt --> ExecHandler[توليد الـ PDF / إرسال البريد / إرسال SMS بأمان]
    end
```

---

## 3. محرك حجب البيانات الحساسة (Zero-PHI Redaction Engine)

لحماية سجلات الخادم ومؤشرات التتبع من الاحتفاظ ببيانات سريرية تخالف القانون 151 لسنة 2020:
- يقوم محرك `sanitizeForAudit` بفحص وتطهير كافة كائنات الأخطاء ورسائل التتبع قبل عرضها في واجهة المراقبة:

1. **الرقم القومي المصري (14 رقماً):**
   - الأصل: `29508120101234`
   - بعد التنقيح: `295**********`
2. **أرقام الهواتف المحمولة المصرية:**
   - الأصل: `+201012345678`
   - بعد التنقيح: `+2010****78`
3. **أرقام البطاقات المصرفية (16 رقماً):**
   - الأصل: `4111 2222 3333 4444`
   - بعد التنقيح: `****-****-****-****`
4. **عناوين البريد الإلكتروني:**
   - الأصل: `dr.mohammed@cairo-clinic.eg`
   - بعد التنقيح: `dr***@cairo-clinic.eg`
5. **الملاحظات والتشخيصات السريرية:**
   - يتم حجب الحقول الحساسة (`diagnosis`, `clinicalNotes`, `prescriptions`) بالرمز الموحد:
     `[REDACTED_CLINICAL_PHI]`

---

## 4. حواجز العزل متعددة المستأجرين (Multi-Tenant Clinic Boundary)

- تُعزل كل عيادة بنطاق مستقل تماماً عبر معرف العيادة `clinicId`.
- **سيناريو محاولة الاختراق العرضي أو الخبيث:**
  - إذا حاول طبيب أو إداري تابع لـ `alexandria_pulmonary_clinic` استعلام مهمة تابعة لـ `cairo_respiratory_center`:
    ```bash
    curl -H "x-clinic-id: alexandria_pulmonary_clinic" https://api.healthvibe.ai/api/tasks/job_cairo_99812
    ```
  - **رد النظام التلقائي:**
    ```json
    HTTP/1.1 403 Forbidden
    {
      "error": "CROSS_TENANT_ACCESS_FORBIDDEN",
      "message": "محاولة وصول محظورة عبر حدود العيادات: لا يحق لك الاطلاع على مهام عيادة أخرى وفق القانون 151 لسنة 2020."
    }
    ```
  - يتم تسجيل المحاولة فوراً ورفع عداد `crossTenantAttemptsBlocked` في لوحة القيادة الأمنية.

---

## 5. ضوابط كبح المعدل والحد من الهجمات (Rate Limiting & Anti-DoS)

- يُعد توليد ملفات الـ PDF معالجة حسابية مستهلكة للذاكرة والمعالج. لمنع هجمات الإغراق (Resource Exhaustion Attacks):
  - **سقف المعدل:** `100 مهمة لكل دقيقة` لكل عيادة عبر خوارزمية النافذة المنزلقة (Sliding Window).
  - عند تجاوز السقف:
    ```json
    HTTP/1.1 429 Too Many Requests
    {
      "error": "RATE_LIMIT_EXCEEDED",
      "message": "Tenant 'cairo_clinic' has exceeded maximum allowed tasks (100 per minute).",
      "retryAfterSeconds": 24
    }
    ```

---

## 6. مصفوفة الصلاحيات السريرية (RBAC Permissions Matrix)

| العملية البرمجية (Operation) | مسار الـ API | الطبيب (Doctor) | مدير العيادة (Clinic Admin) | المشرف العام (Super Admin) |
| :--- | :--- | :---: | :---: | :---: |
| **جدولة مهمة جديدة** | `POST /api/tasks/enqueue` | ✅ (ضمن عيادته) | ✅ (ضمن عيادته) | ✅ (كافة العيادات) |
| **استطلاع حالة المهمة** | `GET /api/tasks/:jobId` | ✅ (مهام عيادته) | ✅ (مهام عيادته) | ✅ (شامل) |
| **إلغاء مهمة قبل البدء** | `DELETE /api/tasks/:jobId` | ✅ (مهامه الخاصة) | ✅ (مهام عيادته) | ✅ (شامل) |
| **إعادة تشغيل مهمة معطلة** | `POST /api/tasks/dlq/:id/retry` | ❌ (محظور) | ✅ (مهام عيادته) | ✅ (شامل) |
| **مؤشرات وإحصائيات الطابور** | `GET /api/tasks/stats` | ❌ (محظور) | ✅ (مؤشرات عيادته) | ✅ (مؤشرات شاملة) |

---

## 7. دليل استجابة الطوارئ الأمنية (Security Incident Response Runbook)

### الحالة 1: رصد تلاعب في توقيع المهمة (`ALERT_TASK_TAMPER_DETECTED`)
1. **التشخيص:** فشل التحقق في `crypto.timingSafeEqual`، مما يعني تعديل حمولة المهمة أثناء وجودها في الطابور.
2. **الإجراء الآلي:** رفض المهمة فوراً دون تشغيل أي عامل، وتحويلها إلى حالة `DEAD_LETTER` مع وسم أمني.
3. **إجراء مهندس التشغيل:** تدوير المفتاح السري `TASK_QUEUE_SIGNING_SECRET` وفحص سجلات الخادم.

### الحالة 2: محاولة اختراق عزل العيادات (`ALERT_CROSS_TENANT_BREACH_ATTEMPT`)
1. **التشخيص:** طلب قراءة أو إلغاء مهمة يحمل ترويسة عيادة مخالفة لصاحب المهمة.
2. **الإجراء الآلي:** حجب الطلب برمز `403 Forbidden` وتسجيل رقم الـ IP ومعرف المستخدم.
3. **إجراء مهندس التشغيل:** إبلاغ مسؤول الامتثال والخصوصية للتحقق من الحساب المخترق وفق القانون 151 لسنة 2020.
