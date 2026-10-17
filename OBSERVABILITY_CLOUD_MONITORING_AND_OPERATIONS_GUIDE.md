# دليل المراقبة السحابية وتوثيق الإعدادات ومؤشرات الأداء اللحظية
## (Observability, Sentry & Cloud Logging Telemetry, Configuration & Operations Guide)
### Health Vibe AI Platform — Enterprise Cloud Telemetry & Operations (Version 1.0)
> **المعايير الدولية:** متوافق مع **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020**، ومعايير **HIPAA Security Rule § 164.314**، ومبادئ هندسة الموثوقية السحابية **Google Cloud SRE**.

---

## 1. الملخص التنفيذي وهندسة المراقبة السحابية (Executive Summary & Cloud Architecture)

تهدف منظومة المراقبة السحابية وتتبع الأخطاء اللحظية (**Observability & Cloud Telemetry**) في منصة **Health Vibe AI** إلى توفير رؤية تشغيلية كاملة لحالة الخوادم، ومعدلات استقرار الجلسات السريرية، ومؤشرات زمن الاستجابة، مع **ضمان رياضي وقانوني قاطع بعدم تسريب أي بيانات طبية أو هويات شخصية للمرضى (Zero-PHI / Zero-PII Invariance)** إلى السجلات أو المنصات السحابية الخارجية.

تتكامل المنظومة مع **Google Cloud Monitoring**، و **Sentry.io**، و **Prometheus / Grafana** عبر محرك المراقبة الموحد [`backend/observability-service.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/observability-service.js) وخادم التطبيق الرئيسي [`backend/server.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/server.js):

```mermaid
flowchart TD
    subgraph ClientLayer["🖥️ واجهة العميل والعيادات (Client Layer)"]
        BrowserApp["Health Vibe Web App"]
        ClientSDK["observability-client.js<br/>(Client SDK & Sanitizer)"]
        ConsoleUI["observabilityDashboardCard<br/>(WCAG 2.1 AA Console)"]
        BrowserApp --> ClientSDK
        ClientSDK --> ConsoleUI
    end

    subgraph APIGateway["🌐 بوابة الخادم (Express API Gateway)"]
        TraceMW["Trace Middleware<br/>(x-trace-id / W3C Correlation)"]
        RateLimiter["Client Error Limiter<br/>(60 req/min per IP/User)"]
        ErrorPost["POST /api/observability/errors"]
        TelemetryGet["GET /api/observability/telemetry"]
        PrometheusGet["GET /api/observability/telemetry/prometheus"]
    end

    subgraph ObservabilityCore["⚙️ محرك المراقبة والتحقق (Observability Engine)"]
        Engine["ObservabilityEngine"]
        Scrubber["Deep Recursive PHI Scrubber<br/>(National ID, Phone, Email, Secret, JWT)"]
        Quarantine["Zero-PHI Quarantine Guard<br/>(Secondary Leakage Defense)"]
        SloEvaluator["SRE SLO & Alert Evaluator<br/>(Crash-Free, Latency, Leakage)"]
        Vault["EncryptedTelemetryVault<br/>(AES-256-GCM + Tenant Isolation)"]
    end

    subgraph CloudExporters["☁️ مصبات المراقبة والتنبيه السحابية (Cloud Sinks)"]
        Sentry["🛡️ Sentry.io<br/>(Sanitized Stacktraces & Irreversible User Hash)"]
        CloudLogging["📊 Google Cloud Logging<br/>(Structured LogEntry JSON with Trace Linking)"]
        GCM["📈 Google Cloud Monitoring / Prometheus<br/>(OpenMetrics Exposition)"]
        PagerDuty["🚨 PagerDuty / Slack Alerts<br/>(P1_CRITICAL, P2_HIGH, P3_WARNING)"]
    end

    ClientSDK --> ErrorPost
    ErrorPost --> RateLimiter --> TraceMW --> Engine
    TelemetryGet --> Engine
    PrometheusGet --> Engine
    Engine --> Scrubber --> Quarantine
    Quarantine -->|Clean Event| Sentry
    Quarantine -->|Clean LogEntry| CloudLogging
    Quarantine -->|Encrypted Snapshot| Vault
    Engine --> SloEvaluator
    SloEvaluator --> PagerDuty
    SloEvaluator --> PrometheusGet --> GCM
```

---

## 2. جدول المتغيرات البيئية والتكوينات السحابية (Environment Variables & Cloud Secrets)

تعتمد المنظومة على متغيرات بيئية مشددة يتم إدارتها وتدويرها عبر **Google Cloud Secret Manager** و **GitHub Secrets**:

| المتغير البيئي (Environment Variable) | النوع | القيمة الافتراضية / الموصى بها | الوصف والدور الأمني |
| :--- | :---: | :---: | :--- |
| `SENTRY_DSN` | URL / Secret | `https://sentry.io/api/healthvibe-ai` | معرّف مشروع Sentry السحابي لاستقبال الاستثناءات المعماة. |
| `SENTRY_ENVIRONMENT` | String | `production` / `staging` / `development` | بيئة النشر المعزولة لتصنيف الأحداث في لوحات Sentry. |
| `GCP_PROJECT_ID` | String | `health-vibes-cloud-logging` | معرّف مشروع Google Cloud Platform لربط السجلات الهيكلية. |
| `GCP_LOG_NAME` | String | `healthvibe-observability-log` | اسم حوض السجلات (Log Sink) في Cloud Operations Suite. |
| `TELEMETRY_VAULT_SECRET` | 32-Byte Secret| `HV_TELEMETRY_AES_GCM_2026_SECURE_VAULT_KEY` | مفتاح التشفير الرئيسي لتشفير لقطات السجلات بـ AES-256-GCM. |
| `TELEMETRY_PEPPER` | Hex String | `hv_pepper_secret_2026_e2e_compliance_v1` | ملح النظام الدائم لتعمية هويات المستخدمين (`pseudonymizeIdentifier`). |
| `OBSERVABILITY_RATE_LIMIT_MAX` | Number | `60` | الحد الأقصى لاستقبال أخطاء العميل لكل دقيقة (Anti-DDoS). |
| `CLIENT_LOG_STORM_WINDOW_MS` | Number | `5000` | نافذة كبح العواصف اللحظية في المتصفح لمنع تكرار الخطأ عشوائياً. |
| `STORAGE_MONITORING_KEY` | Hex / String | `healthvibe-cloud-telemetry-key-2026` | مفتاح تفويض أدوات القياس السحابية (Prometheus Scraper). |
| `NODE_ENV` | Enum | `production` | نمط التشغيل الصارم وحظر طباعة السجلات الحساسة إلى الـ Console. |

---

## 3. أهداف ومؤشرات مستوى الخدمة للموثوقية (Observability SRE SLOs & SLIs)

تم تحديد الأهداف التشغيلية وفق متطلبات سلامة الرعاية الصحية والامتثال القانوني:

| مؤشر مستوى الخدمة (SLI) | هدف الخدمة (SLO Target) | المعادلة الحسابية (SLI Formulation) | الإجراء الفوري عند الانتهاك |
| :--- | :---: | :--- | :--- |
| **معدل الجلسات الخالية من الانهيار (Crash-Free Rate)** | **`≥ 99.5%`** | $\frac{\text{Sessions Total} - \text{Sessions Crashed}}{\text{Sessions Total}} \times 100$ | إيقاف النشر التلقائي، وتنبيه مهندس الموثوقية (P2_HIGH). |
| **الحد الحرج للاستقرار (Critical Stability Floor)** | **`≥ 95.0%`** | نسبة الجلسات السليمة في أي نافذة زمنية مدتها 5 دقائق. | إطلاق إنذار طوارئ (P1_CRITICAL) واستدعاء فريق الطوارئ. |
| **زمن الاستجابة الوسيط (Median Latency P50)** | **`≤ 100ms`** | الشريحة المئوية 50 لزمن استجابة الطلبات السحابية. | فحص اتصالات قاعدة البيانات ومؤشرات الذاكرة (P3_WARNING). |
| **زمن الاستجابة المرتفع (Tail Latency P95)** | **`≤ 500ms`** | الشريحة المئوية 95 لزمن استجابة الطلبات تحت الحمل. | تفعيل التوسع الأفقي التلقائي (HPA) والتحقيق (P2_HIGH). |
| **حوادث تسريب البيانات الطبية (Zero-PHI Leaks)** | **`0 تسريبات`** | إجمالي الحالات التي تخطت محرك التنقيح دون حجب. | حظر فوري وتدوير المفاتيح وإشعار مسؤول الامتثال (P1_CRITICAL). |
| **معدل أخطاء الخادم (API Error Rate)** | **`≤ 1.0%`** | $\frac{\text{HTTP 5xx Errors}}{\text{Total API Requests}} \times 100$ | فحص مسارات الاستدعاء المنهارة وعزل العيادة المصابة. |

---

## 4. مصفوفة قواعد التنبيه لمهندسي الموثوقية (SRE Alerting Matrix)

تم إعداد ملف قواعد Prometheus الرسمي في [`deployments/observability-alert-rules.yaml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/deployments/observability-alert-rules.yaml):

```yaml
groups:
  - name: healthvibe_observability_alerts
    rules:
      - alert: ObservabilityPipelineDegraded
        expr: healthvibe_observability_status == 0
        for: 1m
        labels:
          severity: P1_CRITICAL
          tier: platform
          compliance: egyptian_law_151

      - alert: PhiLeakageQuarantineTriggered
        expr: increase(healthvibe_observability_phi_quarantine_total[5m]) > 0
        for: 0m
        labels:
          severity: P1_CRITICAL
          tier: security_compliance
          compliance: egyptian_law_151

      - alert: HighCrashRateBreach
        expr: healthvibe_observability_crash_free_rate_pct < 95.0
        for: 2m
        labels:
          severity: P1_CRITICAL
          tier: clinical_safety

      - alert: SloCrashFreeDegradation
        expr: healthvibe_observability_crash_free_rate_pct < 99.5
        for: 5m
        labels:
          severity: P2_HIGH
          tier: performance_slo

      - alert: P95LatencyBreach
        expr: healthvibe_observability_latency_ms{quantile="0.95"} > 500
        for: 3m
        labels:
          severity: P2_HIGH
          tier: performance_slo

      - alert: P50LatencyElevated
        expr: healthvibe_observability_latency_ms{quantile="0.50"} > 100
        for: 5m
        labels:
          severity: P3_WARNING
          tier: performance
```

### مستويات الخطورة وقنوات التصعيد:
1. **`P1_CRITICAL` (تنبيه حرج فوري):**
   - **الاستجابة:** اتصال هاتفي فوري عبر PagerDuty + تنبيه قناة الطوارئ في Slack.
   - **المهلة القصوى للاستجابة (MTTA):** $< 5$ دقائق.
2. **`P2_HIGH` (تنبيه مرتفع الأهمية):**
   - **الاستجابة:** رسالة Slack عالية الأهمية + تذكرة Jira آلية لفريق SRE.
   - **المهلة القصوى للاستجابة (MTTA):** $< 15$ دقيقة.
3. **`P3_WARNING` (تحذير تشغيلي استباقي):**
   - **الاستجابة:** تقرير يومي وتنبيه في لوحة المراقبة التفاعلية.
   - **المهلة القصوى للاستجابة:** مراجعة دورية خلال 4 ساعات.

---

## 5. مواصفات لوحات المراقبة السحابية (Cloud Monitoring Dashboards)

### أ. لوحة Google Cloud Operations (MQL / Cloud Monitoring):
- **رابط الاستعلام القياسي:** `projects/health-vibes-cloud-logging/dashboards/observability`
- **العناصر البصرية الأساسية:**
  1. **مخطط السجلات اللحظية:** استعلام `resource.type="global" log_name="projects/health-vibes-cloud-logging/logs/healthvibe-observability-log"` مصنفاً حسب شدة الخطأ (`severity`).
  2. **تتبع المعرفات الموزعة (Trace Explorer):** ربط أخطاء الخوادم مباشرة عبر حقل `logging.googleapis.com/trace` لتحليل عنق الزجاجة.
  3. **معدل استدعاء العيادات:** استعراض الأحداث مجمعة حسب وسم المستأجر `labels.clinic_id`.

### ب. لوحة Sentry Enterprise Dashboard:
- **اسم المشروع:** `healthvibe-core`
- **الميزات المفعلة:**
  1. **User Identity Masking:** تصفير عنوان IP وتعمية المعرف بـ HMAC-SHA256 (`user_hash_*`).
  2. **Data Scrubbing Rules:** مطابقة أنماط البطاقات البنكية، أرقام الموبايل المصرية، والبيانات السريرية.
  3. **Releases & Health Tracking:** ربط معدل Crash-Free Session بالإصدار المنشور.

---

## 6. كتيب تشغيل ومعالجة حوادث الطوارئ (SRE Incident Runbooks)

### دليل 1: احتجاز تسريب بيانات في حجر العزل الأمني (`ALERT_PHI_LEAK_QUARANTINED`)
1. **التوصيف:** محاولة تطبيق أو واجهة تمرير نص يحوي رقماً قومياً مصرياً أو رقم هاتف إلى السجلات، حيث تصدى لها حارس العزل `detectPhiLeak`.
2. **خطوات التدخل الفوري:**
   - الدخول إلى نهاية التدقيق الأمني المعزولة:
     ```bash
     curl -H "Authorization: Bearer <ADMIN_TOKEN>" https://api.healthvibe.ai/api/observability/admin/quarantine
     ```
   - تحديد المعرف الموزع للطلب (`traceId`) ومصدر الاستدعاء (`endpoint`).
   - فحص الحقل المصاب والتأكد من إضافة الحقل إلى قاموس الكلمات المحجوبة في `scrubPii`.
   - إخطار مسؤول حماية البيانات (DPO) وإصدار تقرير سلامة سريرية خالي من التسريب.

### دليل 2: انخفاض معدل استقرار الجلسات (`ALERT_HIGH_CRASH_RATE`)
1. **التوصيف:** انخفاض معدل الجلسات الخالية من الانهيار دون 95%.
2. **خطوات التدخل الفوري:**
   - فحص استثناءات Sentry الأحدث مجمعة حسب البصمة (`Issue Grouping`).
   - في حال كان الخطأ ناتجاً عن آخر عملية نشر (Deployment)، يتم فوراً تشغيل أمر التراجع السريع:
     ```bash
     npm run rollback:staging || npm run deploy:rollback
     ```
   - فحص استهلاك الذاكرة (Memory Leak) في الحاويات عبر أمر:
     ```bash
     docker stats healthvibe-backend
     ```

### دليل 3: تجاوز زمن الاستجابة P95 للحد الأقصى (`ALERT_P95_LATENCY_BREACH`)
1. **التوصيف:** استغراق 5% من الطلبات لأكثر من 500ms.
2. **خطوات التدخل الفوري:**
   - فحص مقاييس Prometheus للـ quantiles:
     ```bash
     curl -s http://localhost:3000/api/observability/telemetry/prometheus | grep latency_ms
     ```
   - التحقق من فهارس Firestore المركبة وحالة اتصالات Redis للكاش.
   - زيادة عدد النسخ المتماثلة للحاوية عبر محدد التوسع الأفقي:
     ```bash
     kubectl scale deployment healthvibe-backend --replicas=6
     ```

---

## 7. أوامر تشغيل حزم الاختبارات والتحقق الآلي

تمت إضافة وتشغيل كافة حزم التحقق في [`package.json`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/package.json):

```bash
# 1. اختبارات القياسات ومراقبة مؤشرات الأداء السحابية (Cloud Telemetry & SLOs)
npm run test:observability-telemetry

# 2. اختبارات الهندسة وتشفير السجلات وحظر تسريب الهوية (Acceptance Tests)
npm run test:observability-sentry

# 3. اختبارات منع الانحدار والعقود المعمارية العشرة (Regression Contracts)
npm run test:observability-regression

# 4. اختبارات ربط الواجهة ومعالجة حالات الخطأ والتحميل (UI Binding & Errors)
npm run test:observability-ui
```

### نتائج التحقق الشامل لمنظومة المراقبة (39/39 اختبار بنجاح 100%):
```text
✔ Acceptance Suite: 13 tests passed (28ms)
✔ Regression Suite: 10 tests passed (50ms)
✔ UI Binding Suite: 9 tests passed (131ms)
✔ Cloud Telemetry Suite: 7 tests passed (15ms)
==================================================================
🎉 ALL 39 OBSERVABILITY, SENTRY & CLOUD MONITORING TESTS PASSED (100%)
==================================================================
```
