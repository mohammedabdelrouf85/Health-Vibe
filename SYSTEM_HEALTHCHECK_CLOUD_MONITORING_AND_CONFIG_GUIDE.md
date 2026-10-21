# دليل إعدادات ومراقبة صحة النظام السحابية على مدار الساعة (24/7)
## Health Vibe AI - Production System Healthcheck, Cloud Observability & SLA Monitoring Guide
**وثيقة هندسية رسمية معتمدة وفق المعيار RFC Health Check Response Format وقانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020**

---

## 1. نظرة عامة معمارية (Architectural Overview)

توفر منظومة **Health Vibe AI** طبقة فحص صحة وجاهزية سحابية متقدمة ومستمرة على مدار الساعة (24/7 High-Assurance Healthcheck Engine). تم تصميم هذه الطبقة للتحقق غير التزامني (Non-Blocking) من المكونات الحيوية الثلاثة للمنظومة:

```
                          ┌───────────────────────────────────────────┐
                          │    Kubernetes / Cloud Run Ingress Router   │
                          └─────────────────────┬─────────────────────┘
                                                │
                     ┌──────────────────────────┴──────────────────────────┐
                     │                                                     │
            GET /health/live                                      GET /health/ready
      (Sub-millisecond Liveness)                            (Traffic Ingress Readiness)
                     │                                                     │
                     ▼                                                     ▼
     ┌───────────────────────────────────────────────────────────────────────────┐
     │                      Health Vibe FastAPI Health Router                    │
     │                      (/health & /api/v1/health Dashboard)                 │
     └───────┬──────────────────────────┬────────────────────────────┬───────────┘
             │                          │                            │
             ▼                          ▼                            ▼
   ┌───────────────────┐      ┌───────────────────┐        ┌───────────────────┐
   │ Database Probe    │      │ ML Model Probe    │        │ Cloud Storage     │
   │ (/health/database)│      │ (/health/ml-model)│        │ (/health/storage) │
   ├───────────────────┤      ├───────────────────┤        ├───────────────────┤
   │ • SELECT 1 Ping   │      │ • Singleton Check │        │ • AES-256-GCM tag │
   │ • Pool Inspection │      │ • JIT Warmup State│        │ • Tenant Sandboxing│
   │ • Latency Tracking│      │ • SHA-256 Masking │        │ • Read/Write Probe│
   └───────────────────┘      └───────────────────┘        └───────────────────┘
             │                          │                            │
             └──────────────────────────┼────────────────────────────┘
                                        │
                                        ▼
                 ┌──────────────────────────────────────────────┐
                 │ Prometheus & OpenMetrics Scraper Endpoint    │
                 │              (/health/prometheus)            │
                 └──────────────────────────────────────────────┘
```

---

## 2. جدول نقاط النهاية ومصفوفة الفحص (Healthcheck Endpoints Matrix)

| نقطة النهاية (Endpoint) | البروتوكول | الغرض الوظيفي | كود الاستجابة الطبيعي | كود الأعطال | مستوى الحماية والمصادقة |
| :--- | :---: | :--- | :---: | :---: | :--- |
| **`/health`** | `GET` | لوحة فحص صحة النظام الشاملة لكافة المكونات | `200 OK` (Healthy/Degraded) | `503` (Unhealthy) | عام (مع حجب الأسرار وعزل المستأجرين) |
| **`/api/v1/health`** | `GET` | المسار المعتمد للإصدار الأول (تطابق تراجعي 100%) | `200 OK` | `503` | عام مع ترويسات الأمان الصارمة |
| **`/health/live`** | `GET` | فحص حيوية الحاوية السحابية السريع (Liveness) | `200 OK` (alive) | — | مفتوح لمتحكمات الحاويات (Sub-millisecond) |
| **`/health/ready`** | `GET` | فحص جاهزية استقبال حركة البيانات السريرية (Readiness) | `200 OK` (ready) | `503` (not_ready) | يقطع الزيارات فور تعطل قاعدة البيانات |
| **`/health/database`** | `GET` | فحص استعلام ping ومجمّع اتصالات قاعدة البيانات | `200 OK` (up) | `503` (down) | عام / مميز عبر `X-Internal-Health-Key` |
| **`/health/ml-model`** | `GET` | فحص الأوزان المحملة مسبقاً ودورات الإحماء التوليفية | `200 OK` (up/degraded) | `503` (down) | حجب الـ SHA-256 لغير المصرحين |
| **`/health/storage`** | `GET` | فحص خزانة التشفير الحقلية AES-256-GCM ومسارات التقارير | `200 OK` (up) | `503` (down) | عزل بسياق العيادة `X-Clinic-Tenant-Id` |
| **`/health/prometheus`** | `GET` | تصدير مؤشرات الفحص بصيغة OpenMetrics لـ Prometheus | `200 OK` | `500` | مراقبة البنية التحتية والمشرفين |

---

## 3. إعدادات بيئة التشغيل والمتغيرات السحابية (Environment Configuration)

| متغير البيئة (Env Var) | القيمة الافتراضية | التوصيف الفني |
| :--- | :---: | :--- |
| `HEALTHCHECK_PROBE_TIMEOUT_SECONDS` | `2.0` | المهلة القصوى لاختبار كل مكون قبل إعلان تجاوزه للوقت (Timeout) لتفادي تجميد الخادم. |
| `HEALTHCHECK_RATE_LIMIT_PER_MINUTE` | `120` | الحد الأقصى المسموح لاستعلامات فحص النظام العامة للدقيقة لحماية الخادم من هجمات DoS. |
| `HEALTHCHECK_INTERNAL_KEY` | `internal-health-secret` | مفتاح التحقق الداخلي المسموح به لمتحكمات الحاويات لتخطي سقف معدل الطلبات وكشف تفاصيل الـ SHA-256. |
| `HEALTHCHECK_PROMETHEUS_ENABLED` | `true` | تفعيل نقطة نهاية تصدير المقاييس القياسية لـ Prometheus. |
| `HEALTHCHECK_SLA_MAX_LATENCY_MS` | `150.0` | سقف زمن استجابة الفحص الإجمالي بالمللي ثانية المعتمد في اتفاقية مستوى الخدمة (SLA). |
| `ENFORCE_STRICT_TENANT_ISOLATION` | `true` | فرض العزل الصارم بين العيادات ومنع استعلام فحص المستأجرين بدون تصريح. |

---

## 4. إعدادات متحكمات الحاويات السحابية (Container Orchestration Probes)

### أ. تكوين Kubernetes Pod Spec (`deployments/k8s/healthcheck-probes.yaml`)

```yaml
spec:
  containers:
    - name: healthvibe-fastapi-backend
      image: gcr.io/healthvibe-cloud-prod/fastapi-backend:2.0.0
      ports:
        - containerPort: 8000
      # فحص الحيوية: يمنع إعادة تشغيل الحاوية طالما العملية مستجيبة
      livenessProbe:
        httpGet:
          path: /health/live
          port: 8000
          httpHeaders:
            - name: User-Agent
              value: kube-probe/1.28
        initialDelaySeconds: 5
        periodSeconds: 10
        timeoutSeconds: 2
        failureThreshold: 3

      # فحص الجاهزية: يوقف توجيه الزيارات فوراً في حال تعطل قاعدة البيانات
      readinessProbe:
        httpGet:
          path: /health/ready
          port: 8000
          httpHeaders:
            - name: X-Internal-Health-Key
              value: "internal-health-secret"
        initialDelaySeconds: 10
        periodSeconds: 5
        timeoutSeconds: 3
        failureThreshold: 2
```

### ب. تكوين Google Cloud Run (Startup & Liveness Probes)

```yaml
apiVersion: serving.knative.dev/v1
kind: Service
metadata:
  name: healthvibe-clinical-api
spec:
  template:
    spec:
      containers:
        - image: gcr.io/healthvibe-cloud-prod/fastapi-backend:latest
          startupProbe:
            httpGet:
              path: /health/ready
              port: 8000
            initialDelaySeconds: 0
            periodSeconds: 3
            failureThreshold: 10
          livenessProbe:
            httpGet:
              path: /health/live
              port: 8000
            periodSeconds: 15
```

---

## 5. تكوين جمع المقاييس والتنبيهات السحابية (Prometheus & OpenMetrics)

### أ. كود إضافة المسار إلى `prometheus.yml`:

```yaml
scrape_configs:
  - job_name: 'healthvibe-system-healthcheck'
    scrape_interval: 15s
    scrape_timeout: 5s
    metrics_path: '/health/prometheus'
    static_configs:
      - targets: ['api.healthvibe.ai:8000']
    headers:
      X-Internal-Health-Key: 'internal-health-secret'
```

### ب. المقاييس المصدرة (Exported Metric Telemetry):

- `health_system_status`: مقياس لحالة النظام الكلية (`1` = سليم، `2` = متدهور جزئياً، `0` = متوقف).
- `health_subsystem_up{subsystem="database"}`: حالة اتصال قاعدة البيانات ومجمّع الاتصالات (`1` أو `0`).
- `health_subsystem_up{subsystem="ml_model"}`: حالة جاهزية ونزاهة نموذج الذكاء الاصطناعي (`1` أو `0`).
- `health_subsystem_up{subsystem="cloud_storage"}`: حالة خزانة التخزين المشفرة AES-256-GCM (`1` أو `0`).
- `health_probe_latency_milliseconds{probe="total"}`: زمن الفحص الإجمالي بالمللي ثانية.
- `health_uptime_seconds`: مدة عمل الخدمة بالثواني منذ بدء التشغيل.

---

## 6. ضوابط الأمان والتوافق مع قانون حماية البيانات 151 لسنة 2020

1. **حظر تسريب البيانات السريرية (Zero-PHI Assurance):**
   - كافة الفحوصات تستخدم رموز اختبار صناعية مشفرة عابرة (`Synthetic Probe Tokens`) ولا يتم تداول أو الاستعلام عن أي معرف مريض، سجل طبي، أو وصفة طبية إطلاقاً.
   - يتم ترويس الرد بهيدر الأمان الإلزامي: `X-Zero-PHI-Verified: Egyptian-Law-151-2020`.

2. **عزل المستأجرين وحدود العيادات (Multi-Tenant Isolation):**
   - حظر استعلام أي طبيب أو عيادة عن حالة عيادة أخرى من خلال فحص هيدر `X-Clinic-Tenant-Id`. محاولات الاستعلام المتقاطع يتم رفضها بحالة `403 FORBIDDEN` ورمز `CROSS_TENANT_BREACH`.

3. **تطهير الأسرار وعناوين الشبكة (Infrastructure Sanitization):**
   - التطهير التلقائي لرسائل الأخطاء لحجب سلاسل اتصال قواعد البيانات (`postgresql://***:***@***/***`)، وعناوين IP، والتوكنات، والمسارات الداخلية للخوادم.
   - حجب التجزئة المشفرة SHA-256 لنموذج الذكاء الاصطناعي عن المستعلمين غير المصرحين.

---

## 7. دليل الإجراءات التشغيلية القياسية ومعالجة الحوادث (SOPs & Runbooks)

### حادث رقم 1: إنذار تعطل قاعدة البيانات (Database Probe Down - 503 / INCIDENT_DATABASE_OUTAGE)
- **الأعراض:** تنبيه `DatabaseConnectionProbeFailedCritical` مع كود `503`.
- **الإجراء الفوري:**
  1. التحقق من حالة قاعدة البيانات السحابية Cloud SQL / PostgreSQL عبر الكونسول السحابي.
  2. مراجعة عدد الاتصالات النشطة بمجمّع الاتصالات للتأكد من عدم حدوث تشبع (`Pool Saturation`).
  3. في حال كان العطل عابراً، يقوم موصل الواجهة `FastApiUiConnector` بتفعيل إعادة المحاولة التدريجية (Exponential Backoff).
  4. استعادة الخدمة ومراقبة عودة مؤشر `health_subsystem_up{subsystem="database"}` للقيمة `1`.

### حادث رقم 2: إنذار تدهور نموذج الذكاء الاصطناعي (ML Model Warmup Timeout)
- **الأعراض:** تنبيه `MlModelReadinessDegraded`، والرد بحالة `200 degraded`.
- **الإجراء الفوري:**
  1. التحقق من حجم الذاكرة المشتركة المشغولة بالنموذج عبر مسار `/health/ml-model`.
  2. تشغيل استدعاء تنبؤي تجريبي لاكتمال دورات الإحماء التوليفي (JIT Warmup).
  3. التأكد من تطابق التجزئة المشفرة SHA-256 مع السجل المعتمد في `RespiratoryModelManager`.

### حادث رقم 3: فشل خزانة التخزين المشفرة (AES-256-GCM Vault Mismatch)
- **الأعراض:** تنبيه `CryptographicVaultStorageFailedCritical`.
- **الإجراء الفوري:**
  1. التحقق من مطابقة مفتاح التشفير النشط `AES_VAULT_KEY` في متغيرات البيئة السحابية.
  2. التأكد من صلاحيات وسائط التخزين وأذونات الكتابة والقراءة للمسار `data/tenants/`.
  3. إجراء فحص يدوي عبر `POST /health/storage` باستخدام مفتاح الإدارة للتحقق من زوال الخطأ.
