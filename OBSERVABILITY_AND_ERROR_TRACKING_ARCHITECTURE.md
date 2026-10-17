# نظام مراقبة أداء الخوادم والأخطاء اللحظية وحماية البيانات الطبية
# Observability, Sentry & Cloud Logging Architecture with Zero-PHI Scrubbing

> **المعيار الهندسي:** متوافق بالكامل مع **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020**، ومعايير أمن وسرية المعلومات الصحية الدولية (**HIPAA Security Rule § 164.314**)، ومبادئ هندسة الموثوقية السحابية (**Google Cloud SRE**).

---

## 1. نظرة عامة والهدف الهندسي (Overview & Objectives)

تم تصميم وبناء هذه المنظومة لتمكين منصة **Health Vibe AI** من رصد وتحليل كافة أخطاء النظام، مؤشرات الأداء الحيوية، واختناقات الخوادم لحظياً وبدقة متناهية، مع **ضمان رياضي وقانوني بعدم تسريب أي معلومة طبية أو هوية شخصية للمرضى (Zero-PHI / Zero-PII Leakage)** إلى منصات المراقبة الخارجية سواء كانت سحابية (Google Cloud Logging) أو تتبع الأخطاء (Sentry.io).

### الركائز الأساسية للمنظومة:
1. **التنقيح والحجب التلقائي الصارم (PII / PHI Scrubbing Engine):** حجب كافة المعرفات الوطنية المصرية، أرقام الهواتف، البريد الإلكتروني، التوكنات، وسجلات المرضى قبل وصولها إلى السجلات.
2. **محول Sentry المتقدم (Sentry Observability Adapter):** تفعيل خطافات `beforeSend` و `beforeBreadcrumb` لغسل الحمولات وتشفير هويات المستخدمين بشكل غير قابل للعكس (`user_hash_sha256`).
3. **محول Google Cloud Logging الهيكلي:** بناء سجلات بصيغة JSON القياسية (`LogEntry`) متوافقة مع Google Cloud Operations ومترابطة عبر المعرف الموزع للطلب (`traceId`).
4. **تتبع معدل الجلسات الخالية من الانهيار (Crash-Free Sessions) وزمن الاستجابة (Latency Percentiles):** حساب دقيق لمؤشرات P50 و P95 و P99.
5. **مكتبة متصفح العميل (Client SDK):** اعتراض أخطاء الواجهة الأمامية، فلترتها محلياً لمنع تسريب البيانات، وكبح العواصف اللحظية (Temporal De-duplication).

---

## 2. المخطط المعماري للمنظومة (Architecture Diagram)

```mermaid
flowchart TD
    subgraph ClientLayer["🖥️ Frontend Web App"]
        ClientApp["Health Vibe Web App"]
        ClientSDK["sentry-cloud-observability.js<br/>(Client SDK & Error Interceptor)"]
        ClientScrubber["Client PII Scrubber<br/>& De-duplication Guard (5s)"]
        ClientApp -->|Uncaught / Promise Error| ClientSDK
        ClientSDK --> ClientScrubber
    end

    subgraph Transport["🌐 HTTPS REST & API Gateway"]
        TraceMw["Trace Middleware<br/>(x-trace-id / W3C Traceparent)"]
        ApiEndpoint["POST /api/observability/errors"]
        MetricsEndpoint["GET /api/observability/telemetry<br/>& /prometheus"]
    end

    subgraph BackendCore["⚙️ Backend Observability Engine"]
        Engine["ObservabilityEngine<br/>(backend/observability-service.js)"]
        DeepScrubber["Deep Recursive PII/PHI Scrubber<br/>(Regex + Schema Key Filters)"]
        SentryAdapter["Sentry Observability Adapter<br/>beforeSend() & beforeBreadcrumb()"]
        CloudLogAdapter["Cloud Logging Adapter<br/>(Google Cloud LogEntry JSON)"]
        MetricsAggregator["Latency Percentile &<br/>Crash-Free Rate Calculator"]
        
        TraceMw --> Engine
        ApiEndpoint --> Engine
        Engine --> DeepScrubber
        DeepScrubber --> SentryAdapter
        DeepScrubber --> CloudLogAdapter
        Engine --> MetricsAggregator
    end

    subgraph CloudSinks["☁️ External Monitoring & Observability Sinks"]
        Sentry["🛡️ Sentry.io<br/>(Anonymized User Hash & Scrubbed Stacktraces)"]
        CloudLogging["📊 Google Cloud Logging<br/>(Structured LogEntry with Trace Correlation)"]
        Prometheus["📈 Prometheus / OpenMetrics<br/>(healthvibe_observability_*)"]
    end

    ClientScrubber -->|Sanitized Error Event| ApiEndpoint
    SentryAdapter -->|Zero-PHI Events| Sentry
    CloudLogAdapter -->|projects/*/traces/*| CloudLogging
    MetricsEndpoint --> Prometheus
```

---

## 3. محرك إخفاء وتطهير البيانات الحساسة (PII / PHI Scrubbing Engine)

يحتوي محرك التنقيح على خوارزمية فحص تكرارية عميقة (`Deep Recursive Sanitizer`) تتعامل مع النصوص البسيطة، الكائنات المتداخلة (`Nested Objects`)، المصفوفات، ورموز الأخطاء (`Error Instances`).

### أنماط الكشف المنتظمة (Regex Patterns) وقواعد الاستبدال:

| نوع البيان الحساس | التعبير النمطي (RegEx Pattern) | الرمز البديل (Replacement Token) | السند القانوني |
| :--- | :--- | :--- | :--- |
| **الرقم القومي المصري** | `\b[23]\d{13}\b` (14 رقماً تبدأ بـ 2 أو 3) | `[REDACTED_NATIONAL_ID]` | م 12 قانون 151/2020 |
| **أرقام الموبايل المصرية** | `(?:\+?20\|0020\|0)?1[0125]\d{8}\b` | `[REDACTED_PHONE]` | م 12 قانون 151/2020 |
| **البريد الإلكتروني** | `\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b` | `[REDACTED_EMAIL]` | قانون 151/2020 & GDPR |
| **رموز المصادقة JWT** | `\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b` | `[REDACTED_JWT]` | معايير OWASP ASVS |
| **البطاقات البنكية** | `\b(?:\d{4}[-\s]?){3}\d{4}\b` | `[REDACTED_CARD]` | معايير PCI-DSS v4.0 |
| **كلمات السر والمفاتيح** | `(?:password\|secret\|token\|apiKey)[\s:=]+([^\s]+)` | `[REDACTED_SECRET]` | HIPAA § 164.312 |
| **تاريخ الميلاد (DOB)** | `(?:dob\|birthdate)[\s:=]+(\d{4}[-/]\d{2}[-/]\d{2})` | `[REDACTED_DOB]` | HIPAA § 164.514 |
| **اسم المريض ورقم الملف (MRN)** | `(?:patientName\|mrn)=([^&]+)` | `[REDACTED_PATIENT_PHI]` | قانون 151/2020 & HIPAA |

### معالجة المفاتيح الحساسة في الكائنات (Object Key Inspection):
يقوم الفاحص بالتحقق من مسميات الحقول الحساسة:
`['password', 'secret', 'token', 'authorization', 'national_id', 'nid', 'phone', 'mobile', 'email', 'patient_name', 'mrn', 'dob']`
وفي حال وجود أي حقل متداخل يطابق هذه الأسماء يتم تعقيم قيمته فوراً، مع الحفاظ الكامل على البنية الهندسية للكائن دون تلف البيانات التشغيلية.

---

## 4. تكامل نظام Sentry مع حظر تسريب الهوية (Sentry Adapter Specification)

تم تنفيذ المحول البرمجي [`SentryObservabilityAdapter`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/observability-service.js) وفق أعلى متطلبات الخصوصية:

1. **خطاف الحمولات (`beforeSend`):**
   - استدعاء محرك التنقيح `scrubPii()` على كامل محتوى الحدث ورسالة الخطأ ومسارات الاستدعاء (`stacktrace`).
   - تشفير رقم المستخدم إلى هاش أحادي الاتجاه غير قابل للفك:
     $$\text{user\_id} = \text{"user\_hash\_"} + \text{SHA256}(\text{raw\_id})[0:16]$$
   - حذف حقول `email` و `username` نهائياً من سياق المستخدم (`user`).
   - تصفير عنوان الآي بي بالكامل (`ip_address: null`) لمنع التتبع الجغرافي.
   - حذف ترويسات المصادقة الحساسة (`Authorization` و `Cookie`) من سجلات الطلب (`request.headers`).
2. **خطاف مسار التنقل (`beforeBreadcrumb`):**
   - فحص وتطهير كافة الروابط وبارامترات الاستعلام (`query parameters`) التي قد تحتوي على أسماء مرضى أو أرقام هواتف.
   - تنقيح نصوص الكونسول وسجلات التفاعل.

---

## 5. محول Google Cloud Logging الهيكلي (Structured LogEntry Schema)

يتوافق [`CloudLoggingAdapter`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/observability-service.js) بدقة مع معيار **Google Cloud Operations Suite**:

### نموذج السجل الهيكلي (JSON Payload Format):
```json
{
  "severity": "ERROR",
  "time": "2026-10-17T18:55:00.000Z",
  "logName": "projects/healthvibe-cloud-prod/logs/app-service-log",
  "logging.googleapis.com/trace": "projects/healthvibe-cloud-prod/traces/4bf92f3577b34da6a3ce929d0e0e4736",
  "logging.googleapis.com/spanId": "00f067aa0ba902b7",
  "message": "Medical report generation failed for patient phone [REDACTED_PHONE]",
  "jsonPayload": {
    "errorCode": "PDF_RENDER_ERROR",
    "doctorNotes": "Prescribed medication for NID [REDACTED_NATIONAL_ID]",
    "authKey": "[REDACTED_SECRET]",
    "compliance": "EGYPTIAN_LAW_151_COMPLIANT"
  },
  "httpRequest": {
    "requestMethod": "POST",
    "requestUrl": "/api/v1/reports?patientName=[REDACTED_PATIENT_PHI]",
    "status": 500,
    "latency": "0.420s"
  },
  "labels": {
    "service": "health-vibe-core",
    "environment": "production",
    "supportEmail": "[REDACTED_EMAIL]"
  }
}
```

### درجات الخطورة القياسية (Canonical Severities):
* `DEBUG`: تفاصيل دقيقة لتشخيص التطوير.
* `INFO`: أحداث تشغيلية عادية وسير العمل الروتيني.
* `NOTICE`: أحداث غير معتادة لكنها طبيعية ومستقرة.
* `WARNING`: تحذيرات لا تعطل الخدمة ولكن تتطلب مراجعة.
* `ERROR`: أعطال في العمليات تتطلب تدخلاً فورياً.
* `CRITICAL`: فشل شامل في قواعد البيانات أو بوابات الدفع أو العزل الأمني.

---

## 6. واجهات برمجة التطبيقات للمراقبة والقياسات (Observability REST Endpoints)

تم تفعيل ثلاث نهايات طرفية مركزية في خادم النظام [`backend/server.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/server.js):

### 1. استقبال أخطاء الواجهة الأمامية (`POST /api/observability/errors`)
* **الهدف:** استقبال تقارير الأخطاء من المتصفح وتمريرها لمحرك التنقيح وSentry وCloud Logging.
* **الاستجابة:**
  ```json
  {
    "status": "ACCEPTED",
    "traceId": "trc_4a8f9b1c",
    "sentryEventId": "evt_7d9e110a",
    "cloudLogged": true
  }
  ```

### 2. ملخص القياسات اللحظية (`GET /api/observability/telemetry`)
* **الهدف:** تقديم مؤشرات الأداء الحيوية ودرجة استقرار الخدمة:
  ```json
  {
    "status": "HEALTHY",
    "sentry": {
      "configured": true,
      "environment": "production",
      "capturedEventsCount": 142,
      "zeroPhiEnforced": true
    },
    "performance": {
      "crashFreeRate": "99.85%",
      "p50LatencyMs": 142,
      "p95LatencyMs": 380,
      "totalRequestsMeasured": 15420
    }
  }
  ```

### 3. واجهة تصدير Prometheus (`GET /api/observability/telemetry/prometheus`)
* **الهدف:** التوافق الكامل مع أدوات المراقبة السحابية مثل Grafana وPrometheus عبر بروتوكول OpenMetrics:
  ```text
  # HELP healthvibe_observability_status Overall observability pipeline status
  # TYPE healthvibe_observability_status gauge
  healthvibe_observability_status{environment="production"} 1
  # HELP healthvibe_observability_crash_free_rate_pct Measured session crash-free rate percentage
  # TYPE healthvibe_observability_crash_free_rate_pct gauge
  healthvibe_observability_crash_free_rate_pct{environment="production"} 99.85
  # HELP healthvibe_observability_latency_ms Server latency percentiles in milliseconds
  # TYPE healthvibe_observability_latency_ms gauge
  healthvibe_observability_latency_ms{quantile="0.50"} 142
  healthvibe_observability_latency_ms{quantile="0.95"} 380
  ```

---

## 7. مكتبة العميل وحماية المتصفح (`sentry-cloud-observability.js`)

تم بناء المكون البرمجي [`app/modules/core/sentry-cloud-observability.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/sentry-cloud-observability.js) ليعمل في بيئة المتصفح:
1. **الاعتراض الشامل للأخطاء:**
   - الاستماع لحدث `window.onerror` و `window.onunhandledrejection`.
2. **التنقيح عند المنبع (Defense-in-Depth):**
   - حجب الإيميل ورقم الهاتف والرقم القومي مباشرة داخل المتصفح قبل إرسال الطلب عبر الشبكة، حتى لا تغادر أي بيانات حساسة جهاز المستخدم في نص صريح.
3. **كبح العواصف اللحظية (Temporal De-duplication):**
   - استخدام جدول بصمات زمني يمنع تكرار نفس الخطأ خلال نافذة **5 ثوانٍ** لتقليل استهلاك الشبكة ومنع حظر الخادم.

---

---

## 8. ضوابط الحماية والتشفير والعزل الصارم (Security, Encryption & Multi-Tenant Isolation Controls)

تم تطبيق منظومة دفاعية متعددة الطبقات (Defense-in-Depth) وفق المعايير الدولية **NIST SP 800-88** و **HIPAA Security Rule § 164.312**:

### 1. مستودع السجلات المشفر بـ AES-256-GCM (`EncryptedTelemetryVault`):
* يتم تشفير كافة تفاصيل الأخطاء والـ Stacktraces والبيانات التشخيصية المخزنة محلياً في الذاكرة أو الدفق السحابي باستخدام خوارزمية **AES-256-GCM** مع مفتاح سري 256-بت دوّار (`vaultKey`).
* يتضمن كل سجل مشفر:
  * **متجه التهيئة (IV):** 12 بايت عشوائي يُولد لكل حدث مستقل لمنع هجمات إعادة التشغيل.
  * **رمز التوثيق (AuthTag):** 16 بايت يضمن سلامة البيانات من أي تلاعب فيزيائي أو رقمي (`Tamper Resistance`).

### 2. التوقيع الرقمي ومقاومة التزوير (HMAC-SHA256 Digital Signatures):
* توليد توقيع رقمي `x-telemetry-signature` لحمولات تتبع الأخطاء قبل إرسالها عبر الدالة `generateTelemetrySignature()`.
* التحقق من التوقيع بالخادم عبر المقارنة ذات التوقيت الآمن (`crypto.timingSafeEqual`) لإحباط أي هجمات توقيت (`Timing Attacks`) أو محاولات حقن سجلات مزيفة أو انتحال صفة عيادة أخرى.

### 3. التعمية الملحية المقاومة لهجمات القواميس (Salted & Peppered HMAC Pseudonymization):
* بدلاً من استخدام الهاش البسيط، تُستخدم خوارزمية `pseudonymizeIdentifier(id, 'user_hash_', pepper)` عبر **HMAC-SHA256** مع مفتاح ملحي خاص بالمستأجر والمنظومة، مما يجعل من المستحيل رياضياً استخدام جداول قوس قزح (Rainbow Tables) لعكس الأرقام القومية المصرية المكونة من 14 رقماً أو أرقام الهواتف.

### 4. حزام الأمان الأخير والحجر الأمني (Post-Scrubbing Zero-PHI Invariant & Quarantine Guard):
* بعد مرور الحمولة بمحرك `scrubPii()`، يتم إخضاعها لفاحص أمني ثانوي صارم `detectPhiLeak()`.
* في حال رصد أي قيمة رقم قومي أو هاتف أو إيميل غير مشفر، **يتم إيقاف الإرسال فوراً وعزل الحدث في حجر العزل الأمني (`Quarantine`)** مع تعتيم كامل الحقول وتوليد تنبيه طارئ لفرق أمن المعلومات.

### 5. العزل متعدد المستأجرين (Multi-Tenant Clinical Data Isolation & RBAC):
* **عزل استعلامات السجلات:** نهاية الخدمة `GET /api/observability/admin/errors` تفرض عزلاً صارماً:
  * مدراء وأطباء العيادات (`clinic_admin` / `doctor`) مقيدون بمشاهدة سجلات عيادتهم فقط (`req.user.clinicId`). أي محاولة للاستعلام عن عيادة أخرى تُقابل برفض فوري `403 Forbidden` وتسجيل انتهاك عزل أمني (`CROSS_TENANT_ACCESS_DENIED`).
  * المشرف العام ومسؤول السلامة السريرية (`super_admin` / `clinical_safety_officer`) فقط هم المخولون بالاستعلام الشامل مع استمرار تعمية هوية المرضى.
* **عزل سجلات Cloud Logging و Sentry:** تضمين وسم المستأجر `clinic_id` في كافة السجلات لتمكين توجيه وفلترة السجلات سحابياً لكل مركز طبي بشكل منعزل.

### 6. حماية نهايات الخدمة من هجمات الإغراق (Anti-Storm & DoS Protection):
* تطبيق محدد معدل صارم (`clientErrorLimiter`) على نهاية `POST /api/observability/errors` بواقع 60 طلباً بالدقيقة لمنع استنزاف ذاكرة الخادم أو تحميل تكاليف باهظة في منصة Sentry السحابية.

---

## 9. مؤشرات جودة الخدمة وكتيب إجراءات التشغيل القياسية (SLIs/SLOs & Incident SOP)

### أهداف مستوى الخدمة (SLOs):
* **معدل الجلسات الخالية من الأعطال (Crash-Free Session Rate):** $\ge 99.5\%$
* **زمن استجابة واجهات البرمجة (API Latency P95):** $\le 500\text{ ms}$
* **معدل الخطأ في معالجة طلبات الأطباء (HTTP 5xx Errors):** $\le 0.1\%$
* **زمن الإبلاغ عن اختراق البيانات الحساسة المحظورة:** فوري ($0\text{ ms}$) مع حجب تلقائي.

### إجراءات معالجة الحوادث الطارئة (Incident Response SOP):
1. **في حال تراجع معدل الجلسات الخالية من الانهيار لأقل من 99.0%:**
   - يطلق نظام التنبيهات إشعاراً عالي الأولوية لفرق الدعم والـ SRE.
   - يتم تتبع `traceId` في Google Cloud Logging لتحديد مسار الاستدعاء ومصدر الاستثناء البرمجي.
2. **في حال محاولة تمرير حقل يحتوي على هوية طبية صريحة:**
   - يحجب محرك `scrubPii()` الحقل تلقائياً ويسجل رمز `[REDACTED_PATIENT_PHI]`.
   - يتم تسجيل حدث تدقيق أمني في سجل الرقابة (`audit trail`).

---

## 10. التحقق الهندسي واختبارات القبول (Engineering Verification)

تم تنفيذ وتشغيل حزمة اختبارات القبول الهندسية [`tests/observability_sentry_cloud_logging_engineering.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/observability_sentry_cloud_logging_engineering.test.js):

```bash
node tests/observability_sentry_cloud_logging_engineering.test.js
```

### نتائج الاختبارات (13/13 بنجاح كامل 100%):
```text
==================================================================
🛡️  HEALTH VIBE AI: OBSERVABILITY, ENCRYPTION & ISOLATION SUITE
    Sentry, Cloud Logging, AES-256-GCM, HMAC & Multi-Tenant RBAC
==================================================================

✔ OBSERVABILITY 1: Medical PII/PHI Scrubbing Engine scrubs sensitive Egyptian & clinical identifiers (2ms)
✔ OBSERVABILITY 2: Sentry Adapter beforeSend & beforeBreadcrumb hooks sanitize all events and user contexts (1ms)
✔ OBSERVABILITY 3: Google Cloud Logging Adapter formats compliant JSON LogEntries with trace correlation (1ms)
✔ OBSERVABILITY 4: ObservabilityEngine middleware attaches traceId, records latencies, and catches errors (2ms)
✔ OBSERVABILITY 5: ObservabilityEngine accurately computes crash-free session rates and latency percentiles (0ms)
✔ OBSERVABILITY 6: Client-Side connector sanitizes PII and enforces temporal de-duplication (20ms)
✔ OBSERVABILITY 7: Backend server.js implements Observability endpoints and OpenMetrics exposition (3ms)
✔ OBSERVABILITY 8: Zero-PHI Invariant across Sentry payloads, Cloud Logging entries, and OpenMetrics (0ms)
✔ OBSERVABILITY 9: AES-256-GCM Encrypted Telemetry Vault ensures confidentiality and detects tampering (1ms)
✔ OBSERVABILITY 10: Multi-Tenant Clinical Data Isolation prevents cross-tenant error inspection (1ms)
✔ OBSERVABILITY 11: HMAC-SHA256 Digital Signature validates telemetry integrity and detects spoofing (1ms)
✔ OBSERVABILITY 12: Post-Scrubbing Zero-PHI Invariant & Quarantine Guard halts residual PHI egress (0ms)
✔ OBSERVABILITY 13: Salted & Peppered HMAC Pseudonymizer guarantees irreversible user hashing (0ms)

==================================================================
🎉 ALL 13 OBSERVABILITY, ENCRYPTION & ISOLATION ACCEPTANCE TESTS PASSED (100%)
==================================================================
```

كما يمكن تشغيل الاختبار عبر أمر `package.json`:
```bash
npm run test:observability-sentry
```

---

## 11. عقود منع الانحدار والتحقق التعاقدي (Regression Prevention & 10 Core Invariants)

لضمان عدم حدوث أي أعطال تراجعية (Zero Regression) واستقرار المنظومة تحت الأحمال العالية ومع الخدمات السابقة، تم تصميم وتثبيت حزمة التحقق التعاقدي [`tests/observability_sentry_regression_and_integration.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/observability_sentry_regression_and_integration.test.js):

| رقم العقد | اسم العقد البرمجي (Contract Name) | شرط التحقق الإلزامي (Invariant Guarantee) |
| :--- | :--- | :--- |
| **CONTRACT 1** | **مطابقة هيكل حدث Sentry** | تطابق بنية الحدث مع مواصفات Sentry Protocol مع تصفير الـ IP والتعمية الملحية للـ ID. |
| **CONTRACT 2** | **مطابقة هيكل Google Cloud LogEntry** | الالتزام الصارم بنموذج JSON الرسمي للـ Cloud Logging والترابط عبر W3C Traceparent. |
| **CONTRACT 3** | **التعايش مع نظام المراقبة القديم** | تشغيل متزامن لـ `monitoring-service.js` و `observability-service.js` دون تعارض الذاكرة أو المعرفات. |
| **CONTRACT 4** | **إعادة التنقيح التكراري (Idempotency)** | ضمان أن $f(f(x)) = f(x)$ والحفاظ على القيم الخالية (`null`/`0`/`false`) دون تشويه الأنواع. |
| **CONTRACT 5** | **منع تسريب الذاكرة وتحمل الأحمال (FIFO)** | ثبات سعة الـ Ring Buffer عند 500 سجل وحساب استقرار 5000 جلسة في أقل من 50 مللي ثانية. |
| **CONTRACT 6** | **العزل الصارم بين العيادات** | منع مدراء العيادات من استعراض سجلات مراكز أخرى والتصدي لمحاولات التسلل عبر المستأجرين. |
| **CONTRACT 7** | **كشف التلاعب بتشفير AES-256-GCM** | الفشل الفوري لفك التشفير عند تغيير بت واحد في الـ Ciphertext أو الـ AuthTag. |
| **CONTRACT 8** | **حجر العزل الأمني لحالات الاختراق** | الاحتجاز التلقائي الفوري لأي حمولة تحوي أرقاماً قومية غير مشفرة وتوليد استجابة آمنة. |
| **CONTRACT 9** | **صيغة تصدير OpenMetrics / Prometheus** | الالتزام بقواعد Prometheus للـ `# HELP` و `# TYPE` والـ labels دون أي قيم شاذة (`NaN`/`null`). |
| **CONTRACT 10** | **مرونة مكتبة العميل وكبح العواصف** | حماية المتصفح من استثناءات السكربتات المبتورة وكبح التكرار خلال 5 ثوانٍ (`Deduplication`). |

### نتائج اختبارات الانحدار (10/10 بنجاح كامل 100%):
```bash
node tests/observability_sentry_regression_and_integration.test.js
```

```text
==================================================================
🛡️  HEALTH VIBE AI: OBSERVABILITY & ERROR TRACKING REGRESSION SUITE
    10 Core Architectural Contracts & Invariance Guarantees
==================================================================

✔ CONTRACT 1: Sentry Event Schema & Protocol Invariance Contract (4ms)
✔ CONTRACT 2: Google Cloud Logging LogEntry Schema Invariance Contract (1ms)
✔ CONTRACT 3: Legacy Monitoring Service & Enterprise Observability Coexistence Contract (2ms)
✔ CONTRACT 4: Deep Sanitization Idempotency, Boundary Types & Non-Destructive Invariance (1ms)
✔ CONTRACT 5: Memory Leak Prevention & High-Load Bounded Ring Buffer Invariance (FIFO eviction) (45ms)
✔ CONTRACT 6: Multi-Tenant Isolation & Role Authorization Invariance Contract (1ms)
✔ CONTRACT 7: AES-256-GCM Cryptographic Avalanche & Tamper Rejection Invariance Contract (2ms)
✔ CONTRACT 8: Post-Scrubbing Zero-PHI Quarantine Guard & Bypass Prevention Contract (0ms)
✔ CONTRACT 9: OpenMetrics / Prometheus Exposition Syntax & Scraping Invariance Contract (0ms)
✔ CONTRACT 10: Client-Side SDK Fault Tolerance, Edge Cases & Deduplication Invariance (17ms)

==================================================================
🎉 ALL 10 OBSERVABILITY REGRESSION CONTRACTS PASSED (100%)
==================================================================
```

يمكن تشغيل حزمة اختبارات الانحدار في خط أنابيب CI/CD عبر:
```bash
npm run test:observability-regression
```

---

## 12. ربط الواجهة بالـ API ومعالجة حالات الخطأ والتحميل (UI Binding, Accessible Loading & Error Handling)

تم ربط واجهة منصة Health Vibe بمحرك المراقبة السحابي لحظياً عبر طبقة متكاملة من المكونات البرمجية المهيأة لسهولة الوصول (Accessibility WCAG 2.1 AA) ومعالجة حالات الشبكة والتحميل:

### 12.1. بطاقة التحكم التفاعلية في الواجهة (`app/index.html`):
- **معرف المكون:** `observabilityDashboardCard` (ضمن عنصر `<article role="region" aria-label="مراقبة أداء الخوادم والأخطاء اللحظية (Observability & Sentry)">`).
- **مؤشرات الأداء اللحظية (KPIs):**
  - معدل الجلسات الخالية من الانهيار (`obsCrashFreeRateValue` - المستهدف $\ge 99.5\%$).
  - زمن الاستجابة الوسيط P50 (`obsP50LatencyValue`).
  - زمن الاستجابة P95 (`obsP95LatencyValue` - المستهدف $< 500\text{ms}$).
  - عدد أحداث Sentry المسجلة والمطهرة (`obsSentryEventsCount`).
  - عدد سجلات Google Cloud Logging الهيكلية المترابطة (`obsCloudLogsCount`).
- **شارات الحالة والأمان:**
  - شارة الصحة التشغيلية العامة (`obsOverallHealthBadge`).
  - شارة اتصال Sentry المشفر (`obsSentryStatusBadge`).
  - شارة Cloud Logging المترابط بالـ Trace (`obsCloudLoggingStatusBadge`).
  - شارة الامتثال لقانون 151 و Zero-PHI (`obsZeroPhiBadge`).
  - شارة عداد حجر العزل الأمني (`obsQuarantinedCountBadge`).
- **مؤشر التحميل السحابي التفاعلي (`obsLoadingContainer`):**
  - وسوم ARIA الدقيقة: `role="status"` و `aria-busy="true"` و `aria-live="polite"`.
  - أيقونة دوران ناعمة (`obsLoadingSpinner`) مع نص وصفي بالعربية (`obsLoadingLabel`).
  - تعطيل أزرار التحديث أثناء وجود طلب شبكة قيد التنفيذ لمنع التكرار العشوائي (Debounce).
- **شريط التنبيه عند الخطأ (`obsErrorBanner`):**
  - وسوم ARIA التحذيرية: `role="alert"` و `aria-live="assertive"`.
  - رسالة خطأ عربية واضحة (`obsErrorMessage`) دون أي مصطلحات تقنية معقدة للمستخدم.
  - زر إعادة المحاولة الفوري (`btnRetryObservability`).
  - زر إغلاق التنبيه (`btnDismissObservabilityError`).
- **عزل المستأجرين وتجربة الرصد:**
  - قائمة تبديل المركز الطبي متعدد المستأجرين (`obsClinicTenantFilter`).
  - زر محاكاة خطأ سريري تجريبي للتأكد من حجب البيانات اللحظي (`btnTriggerTestClientError`).
  - بطاقة عرض نتائج الفحص اللحظية (`obsTestResultCard` و `obsTestResultBadge`).

### 12.2. موصل العميل (`app/modules/core/observability-client.js`):
- يطبق آلة الحالات المنتهية (Finite State Machine): `IDLE` $\rightarrow$ `LOADING` $\rightarrow$ `SUCCESS` / `ERROR`.
- تطبيع الأخطاء بلغة عربية رسمية وواضحة (`ERROR_MESSAGES_AR`):
  - **429 Too Many Requests:** "تم تجاوز معدل استعلامات المراقبة السحابية (429). يرجى الانتظار لحظة قبل التحديث."
  - **401 Unauthorized:** "غير مصرح (401): يجب تسجيل الدخول للوصول إلى لوحة المراقبة."
  - **403 Forbidden:** "تم رفض الوصول (403): يتطلب تصريح المشرف العام أو مسؤول السلامة السريرية وفق القانون 151."
  - **500 Server Error:** "فشل الخادم السحابي في تقديم مؤشرات الأداء (500). تم تسجيل الحادثة للمتابعة."
  - **Network Error:** "تعذر الاتصال بالخادم السحابي. يرجى التحقق من اتصال الشبكة."

### 12.3. دوال التحكم والربط في `app/app.js`:
تم تصدير دوال التحكم إلى الكائن العام `window`:
- `window.getObservabilityClient()`: إنشاء وإدارة كائن العميل بنمط الـ Singleton مع حقن عنوان الـ API.
- `window.refreshObservabilityStatus()`: جلب مؤشرات الأداء وتحديث واجهة المستخدم بالكامل.
- `window.retryObservabilityStatus()`: تصفير حالة الخطأ وإعادة استدعاء الخادم السحابي.
- `window.dismissObservabilityError()`: إخفاء شريط الخطأ.
- `window.changeObservabilityClinicFilter(clinicId)`: فلترة مؤشرات الأداء والسجلات حسب العيادة المختارة مع تطبيق العزل.
- `window.triggerTestObservabilityError()`: إرسال خطأ سريري تجريبي وفحص الاستجابة وحجب الـ PII.

### 12.4. نتائج اختبارات ربط الواجهة ومعالجة الأخطاء (9/9 بنجاح 100%):
```bash
npm run test:observability-ui
```

```text
✔ UI BINDING 1: HTML structure contains all required Observability console elements and ARIA attributes (4.9ms)
✔ UI BINDING 2: script tag includes observability-client.js (3.6ms)
✔ UI BINDING 3: ObservabilityClient SDK state transitions, listeners and localized errors (0.5ms)
✔ UI BINDING 4: Mock HTTP Server - Telemetry fetch (200 OK) and KPI data processing (81.8ms)
✔ UI BINDING 5: Mock HTTP Server - Rate Limiting (429) & Error State Handling (31.5ms)
✔ UI BINDING 6: Mock HTTP Server - Authorization Denial (403 Forbidden) & Egyptian Law 151 compliance (6.7ms)
✔ UI BINDING 7: Mock HTTP Server - Test Synthetic Error Simulation & PII Scrubbing (15.9ms)
✔ UI BINDING 8: Controller methods correctly exposed on window in app/app.js (14.6ms)
✔ UI BINDING 9: Zero-PHI invariance across Observability console markup and Arabic templates (6.2ms)

ℹ tests 9 | pass 9 | fail 0 | duration_ms 174.5
```

---

## 13. توثيق الإعدادات ومراقبة مؤشرات الأداء في السحابة (Cloud Telemetry, Configuration & Operations)

تم توثيق إعدادات المنظومة السحابية ومؤشرات الأداء اللحظية وكتيبات التشغيل بالكامل في الدليل المستقل:
[`OBSERVABILITY_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/OBSERVABILITY_CLOUD_MONITORING_AND_OPERATIONS_GUIDE.md).

### 13.1. مخرجات مرحلة المراقبة السحابية:
1. **أهداف الخدمة (SLOs):**
   - معدل الجلسات الخالية من الانهيار: $\ge 99.5\%$.
   - زمن الاستجابة الوسيط P50: $\le 100\text{ms}$.
   - زمن الاستجابة المرتفع P95: $\le 500\text{ms}$.
   - حوادث تسريب البيانات الطبية: $0$ تسريبات (عدم تسامح مطلق).
2. **ملف قواعد التنبيه السحابي:**
   - [`deployments/observability-alert-rules.yaml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/deployments/observability-alert-rules.yaml) يحدد 6 قواعد تنبيه وفق مستويات `P1_CRITICAL` و `P2_HIGH` و `P3_WARNING`.
3. **واجهات القياس السحابية:**
   - `GET /api/observability/telemetry`: تقرير JSON يحوي فحص الامتثال لأهداف الخدمة `isSloCompliant` وقائمة التنبيهات النشطة `activeAlerts`.
   - `GET /api/observability/telemetry/prometheus`: واجهة OpenMetrics القياسية لبرنامج Prometheus و Google Cloud Monitoring.
4. **حزمة اختبارات القياسات ومؤشرات الأداء السحابية:**
   - [`tests/observability_sentry_cloud_telemetry_and_monitoring.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/observability_sentry_cloud_telemetry_and_monitoring.test.js) (7 اختبارات اجتازت بنجاح 100%).

```bash
npm run test:observability-telemetry
```

```text
✔ CLOUD TELEMETRY 1: ObservabilityEngine records latencies and calculates SLO compliance (1.5ms)
✔ CLOUD TELEMETRY 2: SRE Alert Evaluator triggers P1_CRITICAL on PHI quarantine leak or severe crash spike (0.6ms)
✔ CLOUD TELEMETRY 3: SRE Alert Evaluator triggers P2_HIGH on P95 latency breach (>500ms) or SLO degradation (0.2ms)
✔ CLOUD TELEMETRY 4: toPrometheusMetrics() exports valid OpenMetrics format with all required gauges and counters (0.4ms)
✔ CLOUD TELEMETRY 5: backend/server.js defines telemetry and Prometheus exposition endpoints (3.5ms)
✔ CLOUD TELEMETRY 6: deployments/observability-alert-rules.yaml defines production SRE alert rules (0.6ms)
✔ CLOUD TELEMETRY 7: Zero-PHI invariance across telemetry exports, metrics, and alert texts (0.6ms)

ℹ tests 7 | pass 7 | fail 0 | duration_ms 15.1ms
```




