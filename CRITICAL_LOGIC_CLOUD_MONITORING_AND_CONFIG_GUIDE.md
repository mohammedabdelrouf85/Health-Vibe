# دليل مراقبة الأداء السحابي وتوثيق الإعدادات لمنظومة المنطق الحرج
## (Critical Logic Cloud Monitoring, OpenMetrics & Production Configuration Guide)

---

### 1. نظرة عامة ومعمارية الرصد السحابي (Telemetry & Observability Architecture)

تم تصميم منظومة الرصد السحابي للمنطق الحرج ومحرك الفرز الطبي الذكي في **Health Vibe AI** لتوفير رؤية فورية دقيقة على مدار الساعة (24/7) دون التضحية بالخصوصية الطبية أو إضافة أي تأخير زمني:

```
                  ┌─────────────────────────────────────────────────────────┐
                  │                 FastAPI REST Gateway                    │
                  └────────────────────────────┬────────────────────────────┘
                                               │
                                               ▼
     ┌───────────────────────────────────────────────────────────────────────────────────┐
     │                      TriageTelemetryCollector (Thread-Safe RLock)                  │
     ├─────────────────────────────────┬─────────────────────────────────────────────────┤
     │  📊 عدادات الفرز والإنذارات    │  🛡️ مراقبة الانتهاكات الأمنية وأخطاء الإدخال   │
     │  - Critical / Urgent / Low      │  - Cross-Tenant Breaches (403)                  │
     │  - Cardiac Chest Pain (123)     │  - Patient Sandbox Violations (403)             │
     │  - Acute SpO2 Drops (<= -3%)    │  - Physiological 422 Out-of-Bounds              │
     │  - Engine Latency (p95 < 10ms)  │  - Zero-PHI Redaction (Egyptian Law 151)        │
     └─────────────────────────────────┴─────────────────────────────────────────────────┘
                                               │
                      ┌────────────────────────┴────────────────────────┐
                      ▼                                                 ▼
          [GET /api/v1/telemetry/triage-metrics]            [GET /api/v1/telemetry/prometheus]
              (Structured JSON Summary)                        (Prometheus OpenMetrics Format)
                      │                                                 │
                      ▼                                                 ▼
             لوحات المتابعة السريرية                             Grafana / CloudWatch / Datadog
```

---

### 2. مواصفة مقاييس Prometheus (Prometheus OpenMetrics Exposition)

يُصدر المسار [`/api/v1/telemetry/prometheus`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/routers/telemetry.py) المقاييس القياسية بصيغة نصية معتمدة وفق المعايير العالمية:

| اسم المقياس (Metric Name) | النوع | التسميات (Labels) | الوصف السريري والتشغيلي |
| :--- | :---: | :--- | :--- |
| `healthvibe_triage_evaluations_total` | Counter | - | إجمالي عمليات الفرز السريري المنجزة |
| `healthvibe_triage_by_urgency_total` | Counter | `urgency="critical\|urgent\|moderate\|low"` | توزيع الحالات السريرية حسب مستوى الخطورة |
| `healthvibe_critical_red_flags_total` | Counter | - | إجمالي مؤشرات الإنذار الأحمر المرصودة |
| `healthvibe_critical_red_flags_breakdown` | Counter | `flag="hypoxemia_severe\|chest_pain_red_flag..."` | تفصيل أسباب الإنذار (نقص أكسجين حاد، ألم صدر قلبي) |
| `healthvibe_deteriorating_trajectory_alerts_total`| Counter | - | عدد تنبيهات التدهور الحاد ($\Delta\text{SpO}_2 \le -3\%$) |
| `healthvibe_validation_errors_by_field` | Counter | `field="spo2\|temperature\|heart_rate..."` | أخطاء التحقق الفسيولوجي (422) لكل مؤشر حيوي |
| `healthvibe_security_violations_breakdown` | Counter | `code="CROSS_TENANT_BREACH\|PATIENT_SANDBOX..."` | محاولات اختراق الصلاحيات وعزل العيادات (403) |
| `healthvibe_triage_engine_p95_latency_ms` | Gauge | - | الشريحة المئوية p95 لزمن معالجة المحرك (مستهدفة: < 10ms) |

---

### 3. تدقيق إعدادات البيئة السحابية والتحصين الأمني (Cloud Configuration Hardening)

تتولى فئة الإعدادات [`backend/fastapi_service/config.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/config.py) فرض ضوابط صارمة:

1. **التحصين ضد المفاتيح الافتراضية في بيئة الإنتاج:**
   - منع تشغيل النظام في بيئة `production` في حال وجود مفاتيح تجريبية (مثل `super_secret_key`) أو مفتاح يقل طوله عن 32 بايتاً مع رمي استثناء:
     `PRODUCTION SECURITY VIOLATION: JWT_SECRET_KEY must be a cryptographically strong key`.
2. **سقف الميزانية وقاطع الدائرة السحابي (Budget Circuit Breaker):**
   - تحديد سقف شهري حاسم قدره **5,000 جنيه مصري (`MONTHLY_BUDGET_CAP_EGP = 5000.0`)**.
   - تصنيف حالات الاستهلاك:
     - `NORMAL`: استهلاك أقل من 70%.
     - `CAUTION`: استهلاك بين 70% و 84%.
     - `CRITICAL`: استهلاك بين 85% و 99%.
     - `CIRCUIT_BROKEN`: استهلاك 100% فأكثر (تفعيل حظر العمليات غير الحرجة).
3. **معدلات اتفاقية مستوى الخدمة (SLA Compliance):**
   - الحد الأقصى لزمن استجابة الخادم p95 هو **400 ميلي ثانية (`SLA_P95_LATENCY_THRESHOLD_MS = 400.0`)**.

---

### 4. فحوصات الجاهزية للحاويات (Kubernetes / Cloud Run Health Probes)

| المسار | النوع | الاستجابة والتحقق |
| :--- | :--- | :--- |
| `GET /api/v1/telemetry/liveness` | **Liveness Probe** | يُرجع `{"status": "alive"}` للتحقق من عدم تجميد العملية |
| `GET /api/v1/telemetry/readiness` | **Readiness Probe** | يتحقق من اتصال قاعدة البيانات ومجمع التشفير `AES-256-GCM` |

---

### 5. حجب الهوية الإلزامي وفق القانون المصري 151/2020

يقوم مسار استقبال مؤشرات الأداء من المتصفح [`POST /api/v1/telemetry/beacon`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/routers/telemetry.py) بتنقية الروابط ومقاييس Core Web Vitals عبر دالة `redact_sensitive_identifiers`:
- استبدال أي رقم قومي مصري (14 رقماً) بالرمز `[محمي: رقم قومي محجوب Law-151]`.
- استبدال أي رقم هاتف مصري محمول بالرمز `[محمي: هاتف مشفر]`.

---

### 6. أوامر التشغيل والتحقق

```powershell
# 1. تشغيل حزمة اختبارات الرصد السحابي وتوثيق الإعدادات (17 اختباراً)
pytest tests/test_unit_critical_logic_cloud_monitoring_and_config.py -v

# 2. تشغيل كافة حزم الاختبارات الخمس مع قياس التغطية البرمجية الشاملة (219 اختباراً، تغطية 93%)
pytest tests/test_unit_critical_logic.py tests/test_unit_security_encryption_and_isolation.py tests/test_unit_regression_and_integration.py tests/test_unit_critical_logic_ui_binding.py tests/test_unit_critical_logic_cloud_monitoring_and_config.py --cov=backend/fastapi_service/core --cov=backend/fastapi_service/schemas -v
```
