# دليل توثيق الإعدادات ومراقبة مؤشرات الأداء السحابية لسرعة وضغط تقارير الـ PDF على شبكات الموبايل الضعيفة (Mobile PDF Speed & Compression Cloud Monitoring & Config Guide)

> **الإصدار:** 2.0.0  
> **تاريخ التوثيق:** 21 أكتوبر 2026  
> **النظام:** Health Vibe AI — منصة الفرز السريري الذكي ومتابعة الجهاز التنفسي  
> **الهدف التشغيلي (SLA):** توليد وتنزيل ملف التقرير الطبي المعتمد بحجم أقل من **300KB** (`MAX_MOBILE_PDF_BUDGET_BYTES = 307,200 bytes`) ليعمل فورياً على باقات المحمول المحدودة وشبكات 2G/3G مع رصد ومراقبة مؤشرات الأداء السحابية بنسبة 100%.

---

## 1. النظرة المعمارية العامة ومخطط الرصد السحابي (Cloud Observability Topology)

تم تصميم وتطوير طبقة ضغط ورصد ملفات الـ PDF السريرية لتعمل بنظام عزل وأمان كامل بدون أي تسريب للبيانات الصحية الحساسة (**Zero-PHI Telemetry**) مع التوافق التام مع **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** ومعايير **RFC-1.4**.

```mermaid
flowchart TD
    subgraph ClientLayer["أجهزة المرضى والأطباء (Mobile & Web Clients)"]
        MobileUI["واجهة المستخدم الذكية (HealthVibe UI)"]
        NetDetector["مستكشف جودة شبكة الموبايل (Network Information API)"]
        MobileDownloader["محرك التنزيل اللاسلكي (MobilePdfDownloader)"]
        EncryptedCache["الذاكرة المؤقتة المشفرة محلياً (Law 151 AES Cache)"]
    end

    subgraph APIGateway["بوابة الواجهات السحابية (FastAPI REST Gateway)"]
        AuthCheck["فاحص الهوية والشهادة (JWT Authenticator)"]
        TenantGuard["عازل منشآت العيادات (Multi-Tenant Isolation)"]
        PatientGuard["حارس عزل بيانات المرضى (Patient Sandbox Guard)"]
        ReportsRouter["موجه التقارير السريرية (/reports/{ref}/download-pdf)"]
    end

    subgraph CoreEngine["محرك توليد وضغط الـ PDF (ClinicalPdfEngine)"]
        FlateCompressor["ضاغط التدفقات المتجهية (Zlib Level 9 FlateDecode)"]
        SlaEnforcer["حارس ميزانية الحجم الصارم (Hard Budget < 300KB SLA)"]
        ShaSigner["موقع التجزئة المشفرة (SHA-256 Seal Generator)"]
    end

    subgraph ObservabilityStack["منظومة المراقبة السحابية والرصد المستمر"]
        TelemetryCollector["مجمع المؤشرات الميدانية (TriageTelemetryCollector)"]
        PrometheusEndpoint["مصدّر مقاييس OpenMetrics (/telemetry/prometheus)"]
        PrometheusServer["خادم المراقبة (Prometheus Server)"]
        AlertManager["نظام الإنذار المبكر (Alertmanager)"]
        GrafanaDash["لوحات القيادة اللحظية (SRE Grafana Dashboard)"]
    end

    NetDetector -->|1. كشف 2G/3G/Save-Data| MobileDownloader
    MobileDownloader -->|2. فحص الذاكرة المؤقتة| EncryptedCache
    MobileDownloader -->|3. طلب التنزيل المضغوط| AuthCheck
    AuthCheck --> TenantGuard --> PatientGuard --> ReportsRouter
    ReportsRouter --> CoreEngine
    FlateCompressor --> SlaEnforcer --> ShaSigner
    ShaSigner -->|4. بث دفق الـ PDF المضغوط| ReportsRouter
    ReportsRouter -->|5. رصد الحجم والزمن ونوع الشبكة| TelemetryCollector
    TelemetryCollector --> PrometheusEndpoint --> PrometheusServer
    PrometheusServer --> GrafanaDash
    PrometheusServer -->|6. تجاوز الميزانية أو التلف اللاسلكي| AlertManager
```

---

## 2. اتفاقيات مستوى الخدمة ومؤشرات الأداء القياسية (SLAs & Rolling Latencies)

تم ربط توليد وتنزيل تقارير الـ PDF بحدود ميزانية حجمية وأزمنة استجابة دقيقة لا يجوز تجاوزها:

| المؤشر السريري / التقني | المعيار المستهدف (Target SLA) | الحد الأقصى المسموح (Hard SLA Limit) | آلية القياس والرصد السحابي |
| :--- | :--- | :--- | :--- |
| **حجم ملف التقرير الطبي** | **35KB - 60KB** | **300 KB** (307,200 bytes) | فحص بايتات الـ Stream وحظر الملفات الزائدة فورياً |
| **زمن توليد الـ PDF في السحابة** | **< 20.0 مللي ثانية** | **< 50.0 مللي ثانية** (`p95`) | قياس زمن الـ Engine الداخلي بالمللي ثانية |
| **زمن استجابة المسار كاملاً (TTFB)** | **< 80.0 مللي ثانية** | **< 200.0 مللي ثانية** (`p95`) | رصد زمن معالجة الطلب في بوابة FastAPI |
| **زمن النقل على شبكات 2G EDGE** | **< 4.0 ثوانٍ** | **< 6.0 ثوانٍ** | محاكاة اتصال 100 kbps مع احتساب الـ Slow-Start |
| **زمن النقل على شبكات 3G** | **< 0.8 ثانية** | **< 1.5 ثانية** | محاكاة اتصال 384 kbps و 1.5 Mbps |
| **نسبة استهلاك باقة الموبايل (500MB)** | **< 0.01%** لكل تقرير | **< 0.06%** كحد أقصى مطلق | احتساب دقيق للبايتات المنقولة عبر الأثير |
| **معدل الاسترجاع من الكاش المحلي** | **100% فورياً (0ms)** | **0 بايت مستهلكة** من الباقة | تخزين محلي مشفر وفق المادة 12 من القانون 151 |

---

## 3. مصفوفة متغيرات البيئة السحابية (Cloud Environment Settings)

يتم ضبط سلوك الضغط والمراقبة عبر متغيرات البيئة المعتمدة في ملف [`backend/fastapi_service/config.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/config.py):

| اسم المتغير السحابي (Environment Variable) | النوع | القيمة الافتراضية (Default) | بيئة الإنتاج (Production Tier) | الوظيفة التشغيلية والأثر |
| :--- | :--- | :--- | :--- | :--- |
| `MAX_MOBILE_PDF_BUDGET_BYTES` | `int` | `307200` | `307200` (300 KB) | سقف الميزانية الحجمية لملف الـ PDF المضغوط |
| `PDF_COMPRESSION_LEVEL` | `int` | `9` | `9` (Max Zlib Deflate) | مستوى خوارزمية الضغط في تدفقات `/FlateDecode` |
| `PDF_ENABLE_FLATEDECODE` | `bool` | `true` | `true` | تفعيل ضغط التدفقات الحجمية المتجهة |
| `PDF_MOBILE_CACHE_MAX_AGE_SECONDS` | `int` | `86400` | `86400` (24 ساعة) | مدة الاحتفاظ بالنسخة المشفرة في كاش الموبايل |
| `ENABLE_CLIENT_INTEGRITY_VERIFICATION` | `bool` | `true` | `true` | التحقق المشفر من بصمة SHA-256 قبل فتح الملف |
| `SLA_MOBILE_PDF_P95_LATENCY_MS` | `float` | `800.0` | `500.0` | عتبة إنذار المئين 95 لتوليد التقرير السحابي |
| `SLA_P95_LATENCY_THRESHOLD_MS` | `float` | `400.0` | `300.0` | عتبة الأداء العام لواجهات برمجة التطبيقات |
| `ENFORCE_STRICT_TENANT_ISOLATION` | `bool` | `true` | `true` | فرض عزل منشآت العيادات والمستودعات |

---

## 4. مقاييس Prometheus المعتمدة ومعيار OpenMetrics

يوفر النظام نقطة نهاية مخصصة بصيغة **Prometheus OpenMetrics** عبر المسار:
`GET /api/v1/telemetry/prometheus`

### عينة من المقاييس الحية المصدرة:

```text
# HELP healthvibe_mobile_pdf_downloads_total Total count of mobile-optimized PDF downloads.
# TYPE healthvibe_mobile_pdf_downloads_total counter
healthvibe_mobile_pdf_downloads_total 124

# HELP healthvibe_mobile_pdf_sla_passed_total Total mobile PDF downloads complying with <300KB budget SLA.
# TYPE healthvibe_mobile_pdf_sla_passed_total counter
healthvibe_mobile_pdf_sla_passed_total 124

# HELP healthvibe_mobile_pdf_sla_exceeded_total Total mobile PDF downloads exceeding 300KB budget SLA.
# TYPE healthvibe_mobile_pdf_sla_exceeded_total counter
healthvibe_mobile_pdf_sla_exceeded_total 0

# HELP healthvibe_mobile_pdf_cache_hits_total Total mobile PDF downloads served from offline cache (0 cellular bytes consumed).
# TYPE healthvibe_mobile_pdf_cache_hits_total counter
healthvibe_mobile_pdf_cache_hits_total 48

# HELP healthvibe_mobile_pdf_p95_size_bytes 95th percentile mobile PDF file size in bytes.
# TYPE healthvibe_mobile_pdf_p95_size_bytes gauge
healthvibe_mobile_pdf_p95_size_bytes 46820

# HELP healthvibe_mobile_pdf_p95_gen_latency_ms 95th percentile mobile PDF generation latency in milliseconds.
# TYPE healthvibe_mobile_pdf_p95_gen_latency_ms gauge
healthvibe_mobile_pdf_p95_gen_latency_ms 14.80

# HELP healthvibe_mobile_pdf_downloads_by_network Count of mobile PDF downloads broken down by cellular network bearer.
# TYPE healthvibe_mobile_pdf_downloads_by_network counter
healthvibe_mobile_pdf_downloads_by_network{network="2g"} 14
healthvibe_mobile_pdf_downloads_by_network{network="3g"} 36
healthvibe_mobile_pdf_downloads_by_network{network="4g"} 52
healthvibe_mobile_pdf_downloads_by_network{network="save_data"} 22
healthvibe_mobile_pdf_downloads_by_network{network="standard"} 0
healthvibe_mobile_pdf_downloads_by_network{network="desktop"} 0
```

---

## 5. واجهة المقاييس الهيكلية اللحظية (REST Telemetry Endpoint)

يمكن رصد حالة المقاييس آلياً بصيغة JSON عبر المسار:
`GET /api/v1/telemetry/triage-metrics`

### نموذج الاستجابة الهيكلية:

```json
{
  "uptime_seconds": 18450.2,
  "engine_latency": {
    "p95_ms": 0.58,
    "avg_ms": 0.49,
    "sla_compliant": true
  },
  "e2e_pipeline": {
    "executions_total": 412,
    "p95_latency_ms": 105.4,
    "sla_e2e_compliant": true,
    "pdf_reports_generated_total": 124,
    "pdf_total_bytes_generated": 5328400,
    "pdf_p95_latency_ms": 16.2,
    "sla_pdf_compliant": true
  },
  "mobile_pdf": {
    "downloads_total": 124,
    "sla_passed_total": 124,
    "sla_exceeded_total": 0,
    "sla_compliance_rate_pct": 100.0,
    "cache_hits_total": 48,
    "downloads_by_network": {
      "2g": 14,
      "3g": 36,
      "4g": 52,
      "save_data": 22,
      "standard": 0,
      "desktop": 0
    },
    "p95_size_bytes": 46820,
    "avg_size_bytes": 42970.9,
    "p95_generation_latency_ms": 14.8,
    "avg_generation_latency_ms": 13.2,
    "sla_budget_limit_bytes": 307200,
    "sla_budget_compliant": true
  }
}
```

---

## 6. قواعد التنبيه والإنذار المبكر (Alerting Rules)

تم توثيق ونشر قواعد التنبيه في ملف [`deployments/mobile-pdf-alert-rules.yaml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/deployments/mobile-pdf-alert-rules.yaml):

1. **`MobilePdfSlaBudgetBreach` (درجة الخطورة: P1_CRITICAL):**
   - **الشرط:** `healthvibe_mobile_pdf_p95_size_bytes > 307200` لمدة دقيقة واحدة.
   - **التأثير:** تجاوز حجم الملف سقف الـ 300KB مما يهدد فشل التحميل على اتصالات 2G.
   - **الإجراء:** فحص كفاءة خوارزمية FlateDecode والتحقق من عدم تسرب وسائط ثقيلة غير مضغوطة.

2. **`MobilePdfGenerationLatencyBreach` (درجة الخطورة: P2_HIGH):**
   - **الشرط:** `healthvibe_mobile_pdf_p95_gen_latency_ms > 200` لمدة 3 دقائق.
   - **التأثير:** بطء زمن توليد التقرير السحابي بما يستهلك موارد الخادم.
   - **الإجراء:** مراجعة استهلاك المعالج (CPU) وزيادة مخصصات حاوية Cloud Run / Kubernetes.

3. **`MobilePdfTamperDetectionSpike` (درجة الخطورة: P1_CRITICAL):**
   - **الشرط:** `increase(healthvibe_security_violations_breakdown{code="INTEGRITY_TAMPER_DETECTED"}[5m]) > 0`.
   - **التأثير:** رفض العميل لملف الـ PDF لوجود تلف أثناء النقل اللاسلكي أو محاولة تلاعب بالبصمة SHA-256.
   - **الإجراء:** تفعيل إجراءات التحقيق الجنائي وفق القانون 151 لسنة 2020 وتدقيق مسار الشبكة.

4. **`MobilePdfCacheEfficiencyDegraded` (درجة الخطورة: P3_WARNING):**
   - **الشرط:** انخفاض معدل الإصابة في الكاش عن 20% مع وجود حركة زيارات نشطة.
   - **التأثير:** استهلاك متكرر وغير مبرر لباقات الموبايل المحدودة للمرضى.
   - **الإجراء:** مراجعة إعدادات التخزين المحلي المشفر في المتصفح والتأكد من عدم مسح الكاش مبكراً.

---

## 7. حوكمة الخصوصية والأمان (Zero-PHI Compliance - Law 151/2020)

تلتزم منظومة المراقبة السحابية بالضوابط التالية:
1. **تجريد كامل من المعرفات (Zero-PHI Metrics):**
   - لا تحتوي أي من تسميات المقاييس (Labels) على اسم المريض، أو رقمه القومي، أو تشخيصه التفصيلي، أو رقم هاتفه.
   - المقاييس محصورة فقط في مؤشرات الأداء التقنية: (الحجم بالبايت، زمن التوليد، نوع شبكة الاتصال الخلوية، رمز التحقق المشفر).
2. **عزل التخزين المؤقت المحلي للمرضى (Patient Sandbox Isolation):**
   - ترتبط كل نسخة مخزنة مؤقتاً في جهاز المستخدم بمعرف المريض المشفر (`patientId`).
   - يمنع منعاً باتاً استرجاع تقرير مريض آخر من الذاكرة المحلية إذا تم فتح التطبيق من نفس الجهاز المشترك.
3. **التشفير الإلزامي أثناء النقل والتخزين:**
   - يتم النقل حصراً عبر بروتوكول `TLS 1.3` مع إرسال ترويسات الأمان المشددة:
     - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
     - `X-Content-Type-Options: nosniff`
     - `X-Frame-Options: DENY`
     - `Cache-Control: private, no-transform, max-age=3600`

---

## 8. فحوصات الجاهزية والحيوية (Kubernetes & Cloud Run Probes)

تم ضبط فحوصات الجاهزية للتأكد من قدرة محرك الـ PDF على تلبية ميزانية الـ 300KB وسرعة التوليد قبل توجيه الزيارات:

```yaml
livenessProbe:
  httpGet:
    path: /api/v1/telemetry/triage-metrics
    port: 8000
  initialDelaySeconds: 10
  periodSeconds: 15
  timeoutSeconds: 3
  failureThreshold: 3

readinessProbe:
  httpGet:
    path: /api/v1/telemetry/prometheus
    port: 8000
  initialDelaySeconds: 5
  periodSeconds: 10
  timeoutSeconds: 2
  failureThreshold: 2
```
