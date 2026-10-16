# بنية نظام الطوابير غير المتزامنة لتوليد التقارير والإشعارات
## Asynchronous Task Queue Architecture & Engineering Design
### Health Vibe AI Platform — Version 1.0 (Enterprise Clinical Grade)

---

## 1. نظرة عامة وتحديات تجربة الطبيب (The Clinician UX Problem)

أثناء الجلسات الطبية وجولات الاستشارة السريرية، يقوم الطبيب باعتماد التقييم أو كتابة الروشتة وإصدار التقرير النهائي. يتطلب ذلك:
1. بناء وتصيير ملف **PDF** عالي الجودة يحتوي على الرسوم البيانية، الجداول السريرية، التوقيع الرقمي، ورمز التحقق (SHA-256).
2. إرسال بريد إلكتروني يحتوي على تفاصيل الاستشارة والملفات المرفقة عبر خادم **SMTP**.
3. إرسال رسالة **SMS** فورية للمريض لتأكيد الجلسة أو إرسال الروشتة ورابط التحميل.

في الأنظمة التقليدية التي تعتمد المعالجة المتزامنة (Synchronous Request-Response):
- تستغرق هذه العمليات مجتمعة ما بين **1500 إلى 5000 مللي ثانية**.
- تتجمد واجهة الطبيب وتبقى في حالة تحميل (Spinning/Freezing)، مما يقطع تدفق العمل السريري.
- عند حدوث أي تأخير أو انقطاع في بوابة الاتصالات (SMS Gateway) أو خادم البريد، يفشل الطلب بأكمله لدى الطبيب وتحدث أخطاء تراجعية (HTTP 504 Gateway Timeout).

**الحل الهندسي المعتمد:**
فصل كامل بين دورة حياة طلب الطبيب (Clinician Request Lifecycle) والمعالجة الخلفية الثقيلة عبر **نظام طوابير مهام غير متزامن فائق الكفاءة (`AsyncTaskQueue`)**. يستجيب الخادم للطبيب خلال **أقل من 5 مللي ثانية** برمز `202 Accepted` مع معرف المهمة `jobId`، بينما تتولى خيوط العمل الخلفية إتمام المهام وتقديم تقرير تدريجي بنسبة الإنجاز (Progress 0% -> 100%).

---

## 2. المخطط المعماري للنظام (System Architecture)

```mermaid
flowchart TD
    subgraph Doctor_UI [واجهة الطبيب والعيادة]
        DocReq[اعتماد التقرير / إرسال الروشتة] -->|POST /api/tasks/enqueue| API
        API -->|202 Accepted + jobId + waitMs| DocReq
        DocReq -.->|GET /api/tasks/:jobId| Poll[متابعة نسبة الإنجاز 0..100%]
    end

    subgraph Core_Queue_Engine [محرك الطوابير المتقدم - AsyncTaskQueue]
        API -->|enqueue| Dedup{فحص مفتاح منع التكرار\nIdempotency Guard}
        Dedup -->|مكرر| ReturnExisting[إرجاع نفس الـ JobId مباشرة]
        Dedup -->|جديد| PriorityBuckets[تصنيف الأولويات\nPriority Buckets 1..4]
        
        PriorityBuckets -->|1. CRITICAL| P1[طوارئ وفرز سريري حرج]
        PriorityBuckets -->|2. HIGH| P2[اعتماد الطبيب والروشتات]
        PriorityBuckets -->|3. NORMAL| P3[تقارير الجلسات المعتادة والبريد]
        PriorityBuckets -->|4. LOW| P4[استبيانات وتصدير دوري]
    end

    subgraph Worker_Pools [مجمعات الخيوط المتزامنة - Concurrency Limits]
        P1 & P2 & P3 & P4 --> Dispatcher[الموزع التلقائي - Dispatcher]
        Dispatcher -->|Concurrency: 2| PDF_Pool[مولد تقارير الـ PDF السريرية]
        Dispatcher -->|Concurrency: 5| Email_Pool[مرسل البريد الإلكتروني SMTP]
        Dispatcher -->|Concurrency: 5| SMS_Pool[بوابة الرسائل القصيرة NTRA / Telecom]
    end

    subgraph Resilience [إدارة الأعطال والاعتمادية]
        PDF_Pool & Email_Pool & SMS_Pool -->|فشل مؤقت| Backoff[Exponential Backoff + Jitter]
        Backoff -->|إعادة المحاولة| Dispatcher
        Backoff -->|استنزاف المحاولات| DLQ[طابور المهام الميتة - Dead Letter Queue]
        DLQ -->|إعادة تشغيل| Replay[POST /api/tasks/dlq/:id/retry]
    end
```

---

## 3. محركات معالجة المهام المتخصصة (Specialized Task Handlers)

### أ. محرك توليد ملفات الـ PDF الطبية (`pdf_report`)
- **المعايير المطبقة:** مطابقة مواصفات ملفات PDF السريرية المعتمدة لدى نقابة الأطباء المصرية (EMS) مع بصمة SHA-256 مشفرة لمنع التزييف.
- **التحكم في الموارد (Resource Throttling):** ضبط سقف التزامن عند `maxConcurrent = 2` لحماية معالج السيرفر والذاكرة من الاستنزاف.
- **مراحل الإنجاز المعلنة (Progress Steps):**
  1. `25%`: التحقق من سلامة المؤشرات والبيانات السريرية.
  2. `55%`: تصيير التنسيق البصري وجداول القياسات وخاتم الطبيب.
  3. `80%`: بناء الملف الثنائي وحساب بصمة التشفير الرقمية.
  4. `100%`: حفظ الملف في الخزينة الطبية المشفرة وإتاحة رابط التحميل.

### ب. محرك الإرسال البريدي السريري (`email_notification`)
- **المعايير المطبقة:** فحص صحة العناوين وتطبيق قوالب البريد السريرية المتجاوبة مع كافة الشاشات مع دعم المرفقات.
- **سقف التزامن:** `maxConcurrent = 5` كعملية تعتمد على اتصالات المقابس الخارجية (I/O Bound).
- **مراحل الإنجاز المعلنة:**
  1. `35%`: تجهيز وتصيير قالب البريد المعتمد للمريض أو العيادة.
  2. `70%`: التحقق من موثوقية الاتصال بخادم الـ SMTP وتشفير الرسالة.
  3. `100%`: قبول الخادم للرسالة وإصدار المعرف الفريد `messageId`.

### ج. محرك الرسائل النصية القصيرة (`sms_notification`)
- **المعايير المطبقة:** الامتثال التام لصيغ أرقام المحمول الصادرة عن الجهاز القومي لتنظيم الاتصالات (NTRA) بمصر (`010, 011, 012, 015`) والصيغة الدولية (`E.164`).
- **حساب الأجزاء:** تمييز تلقائي بين محارف GSM 7-bit (160 حرف) ومحارف اللغة العربية واليونيكود (70 حرف للرسالة الأولى، و 67 حرف للأجزاء المتعددة).
- **سقف التزامن:** `maxConcurrent = 5`.
- **مراحل الإنجاز المعلنة:**
  1. `40%`: التحقق من تنسيق الرقم ومسار التوجيه وعدد أجزاء الرسالة.
  2. `80%`: الإرسال الآمن لبوابة مشغل الاتصالات المعتمد.
  3. `100%`: تأكيد بوابة الاتصالات لاستلام الرسالة وتعيين `smsId`.

---

## 4. مستويات الأولوية وضبط التزامن (Prioritization & Concurrency Matrix)

| مستوى الأولوية (Priority) | القيمة الرقمية | أمثلة الاستخدام السريري | سياسة الجدولة |
| :--- | :---: | :--- | :--- |
| **CRITICAL** | `1` | تنبيهات الفرز الحرج، تدهور العلامات الحيوية، بلاغات التسمم الدوائي | تُقدم فوراً على رأس الطابور قبل كافة المهام الأخرى |
| **HIGH** | `2` | اعتماد الطبيب للجلسة، توليد روشتات الـ PDF، رسائل OTP التحقق | تُنفذ بمجرد توفر منفذ شاغر، مع منحها الأسبقية على الروتين |
| **NORMAL** | `3` | التقارير الدورية للمريض، إشعارات تذكير المواعيد، البريد الروتيني | توزيع قياسي وفق الترتيب الزمني FIFO داخل الفئة |
| **LOW** | `4` | تصدير سجلات التدقيق، استبيانات الرضا، تحليلات الأداء الشاملة | تُنفذ فقط عند خلو الطوابير الأعلى لتوفير موارد السحابة |

---

## 5. منع تكرار العمليات والتراجع المرن (Idempotency & Resilient Retries)

### أ. صمام منع التكرار (Idempotency Guard)
لمنع توليد نفس الروشتة مرتين أو خصم رصيد رسائل SMS عند نقر الطبيب المتكرر على زر الحفظ:
- يدعم النظام تمرير `idempotencyKey` فريد (مثل `pdf_pat123_consult456`).
- إذا تم استلام نفس المفتاح خلال نافذة التماسك (TTL = 10 دقائق)، يقوم النظام فوراً بإرجاع حالة المهمة الجارية أو المكتملة دون إعادة المعالجة، مع رفع مؤشر `deduplicatedTotal`.

### ب. إعادة المحاولة التلقائية (Exponential Backoff + Random Jitter)
عند حدوث خطأ عابر في الشبكة:
$$\text{Delay}(ms) = \text{baseBackoffMs} \times (\text{multiplier})^{\text{attempt}-1} + \text{jitter}(0..20ms)$$
- يمنع التشويش العشوائي (Jitter) حدوث ظاهرة قطيع الخوادم (Thundering Herd Problem).
- الحد الافتراضي للمحاولات: `3 محاولات`.

### ج. طابور المهام الميتة (Dead Letter Queue - DLQ)
- عند استنفاد كافة المحاولات المصرح بها، تنتقل المهمة تلقائياً إلى `dead_letter` مع حفظ تفاصيل الخطأ وتوقيت الفشل.
- لا تضيع أي مهمة طبية إطلاقاً؛ حيث تتيح الواجهة للمشرفين فحص الـ DLQ وإعادة تشغيل أي مهمة بنقرة زر عبر نقطة النهاية:
  `POST /api/tasks/dlq/:jobId/retry`

---

## 6. مرجع واجهات برمجة التطبيقات (Task Queue REST API Reference)

### 1. جدولة مهمة جديدة (Enqueue Task)
- **المسار:** `POST /api/tasks/enqueue`
- **رمز الاستجابة:** `202 Accepted` (استجابة فورية غير معطلة للواجهة)
- **جسم الطلب (Request Body):**
```json
{
  "taskType": "pdf_report",
  "priority": 2,
  "idempotencyKey": "pdf_patient_9821_visit_401",
  "payload": {
    "patientId": "pat_9821",
    "doctorId": "doc_dr_ahmed",
    "clinicId": "cairo_pulmonology_center",
    "reportType": "clinical_summary",
    "diagnosis": "Asthma Exacerbation Moderate"
  }
}
```
- **جسم الاستجابة (Response Body):**
```json
{
  "success": true,
  "message": "تم جدولة المهمة بنجاح للتنفيذ غير المتزامن في الخلفية.",
  "jobId": "job_1776369720000_a1b2c3d4",
  "status": "queued",
  "taskType": "pdf_report",
  "priority": 2,
  "createdAt": "2026-10-16T22:05:00.000Z",
  "estimatedWaitMs": 80
}
```

### 2. استطلاع حالة المهمة ونسبة الإنجاز (Poll Task Status)
- **المسار:** `GET /api/tasks/:jobId`
- **جسم الاستجابة:**
```json
{
  "success": true,
  "job": {
    "id": "job_1776369720000_a1b2c3d4",
    "taskType": "pdf_report",
    "priority": 2,
    "status": "completed",
    "progress": 100,
    "stepName": "Report generated & sealed in secure medical vault",
    "attempts": 1,
    "maxRetries": 3,
    "createdAt": "2026-10-16T22:05:00.000Z",
    "completedAt": "2026-10-16T22:05:00.090Z",
    "durationMs": 85,
    "result": {
      "fileName": "clinical_summary_pat_9821_1776369720080.pdf",
      "downloadUrl": "https://storage.healthvibe.ai/medical-vault/cairo_pulmonology_center/pat_9821/...?sig=...",
      "sha256Checksum": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "mimeType": "application/pdf"
    }
  }
}
```

### 3. إحصائيات الطابور ومؤشرات التزامن (Queue Telemetry & Stats)
- **المسار:** `GET /api/tasks/stats`
- **جسم الاستجابة:**
```json
{
  "success": true,
  "stats": {
    "status": "running",
    "queuedCount": 0,
    "activeCount": 1,
    "completedTotal": 1420,
    "failedTotal": 2,
    "dlqCount": 0,
    "deduplicatedTotal": 38,
    "avgDurationMs": 74,
    "activeByType": {
      "pdf_report": 1,
      "email_notification": 0,
      "sms_notification": 0
    }
  }
}
```

---

## 7. الامتثال والمعايير الطبية والحكومية (Compliance & Regulations)

- [x] **عدم تعطيل العمل السريري:** زمن استجابة API لا يتجاوز 5 مللي ثانية، مما يضمن تدفقاً سلساً لعمل الطبيب أثناء ذروة العيادة.
- [x] **قانون حماية البيانات الشخصية رقم 151 لسنة 2020:** تشفير كافة روابط التخزين المؤقت وحظر تدوين السجلات الطبية الكاملة في عناوين المهام العامة.
- [x] **معايير NTRA للرسائل النصية:** التحقق الصارم من صحة صيغ شبكات المحمول المصرية مع إدارة معدلات الإرسال لتفادي حظر البوابة.
- [x] **نزاهة المستندات الطبية (HIPAA § 164.312):** حساب وتوثيق بصمة SHA-256 للملفات الناتجة لضمان عدم تعرضها للتعديل بعد التوقيع السريري.
