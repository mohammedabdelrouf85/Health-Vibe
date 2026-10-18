# دليل إعدادات البيئة السحابية ومراقبة مؤشرات الأداء لنموذج تعلم الآلة المشترك
## Health Vibe AI — ML Model Singleton Cloud Configuration & Prometheus Telemetry Guide

---

### 1. الملخص التنفيذي والجاهزية السحابية (Executive Summary)

تم تصميم وتثبيت بنية **حاوية نموذج تعلم الآلة المشترك المحمّل مسبقاً في الذاكرة المشتركة (`RespiratoryModelManager Singleton Container`)** لتحقيق أقصى درجات الكفاءة السريرية والاستقرار الهندسي:
- **تحميل لمرة واحدة فقط (`Preloaded Singleton`)**: استهلاك الذاكرة $O(1)$ لا يتجاوز 0.05 ميجابايت بغض النظر عن حجم الطلبات المتزامنة.
- **إلغاء أزمنة التشغيل البارد (`Zero Cold-Start Latency`)**: تنفيذ عمليات إحماء اصطناعية (`Synthetic Warmup Passes`) تضمن زمن استجابة دون 1.5 ميلي ثانية.
- **حماية متقدمة وعزل متعدد المستأجرين (`Zero-PHI Multi-Tenant Isolation`)**: عدم الاحتفاظ بأي سجلات أو معرّفات للمرضى في الذاكرة المشتركة.
- **تكامل سحابي متوافق مع معايير OpenMetrics / Prometheus**: مراقبة حية لاستهلاك الذاكرة، معدلات التنبؤ، وزمن المعالجة، مع إطلاق تنبيهات استباقية عند رصد أي تلاعب أو انتهاك للنزاهة الرقمية.

---

### 2. جدول متغيرات البيئة وضوابط التهيئة (Cloud Environment Configuration)

تتم إدارة إعدادات النموذج عبر متغيرات البيئة المشتركة في ملف [`.env.example`](backend/.env.example) و [Settings Class](backend/fastapi_service/config.py):

| اسم المتغير البيئي | النوع | القيمة الافتراضية | البيئة المستهدفة | الوصف الفني والسريري |
| :--- | :---: | :---: | :---: | :--- |
| `ML_MODEL_PRELOAD_ON_BOOT` | `bool` | `true` | All Tiers | تحميل الأوزان والمعاملات الحسابية فور إقلاع الحاوية دون انتظار أول طلب سريري. |
| `ML_MODEL_SYNTHETIC_WARMUP_PASSES` | `int` | `3` | Staging / Prod | عدد دورات الإحماء الاصطناعية لتهيئة مسارات معالج الـ CPU و JIT Branches. |
| `ML_MODEL_CALIBRATION_TEMPERATURE` | `float` | `1.25` | All Tiers | معامل حرارة المعايرة الاحتمالية (Platt Scaling) لضبط احتمالات الخطورة السريرية. |
| `ML_MODEL_INTEGRITY_CHECK_ENABLED` | `bool` | `true` | All Tiers | التحقق التشفيري الصارم من بصمة SHA-256 لأوزان النموذج لمنع التسميم والاختراق. |
| `ML_MODEL_MAX_LATENCY_THRESHOLD_MS` | `float` | `15.0` | Production | الحد الأقصى المسموح لزمن استجابة النموذج قبل إطلاق تحذير خرق الـ SLA السحابي. |
| `ML_MODEL_MEMORY_ALERT_THRESHOLD_MB` | `float` | `50.0` | Production | حد التنبيه من تسريب الذاكرة (Memory Leak Alert) لتجنب أخطاء OOM Killer. |
| `ML_MODEL_DIAGNOSTIC_AUTH_REQUIRED` | `bool` | `true` | Production | حجب التواقيع التشفيرية العميقة عن الفحوصات غير المصادق عليها لمنع استطلاع البنية. |
| `ML_MODEL_PROMETHEUS_METRICS_ENABLED` | `bool` | `true` | All Tiers | تفعيل تصدير مؤشرات الأداء الحيوية بصيغة OpenMetrics لبروميثيوس وجرافانا. |
| `ML_MODEL_TAMPER_ALERT_WEBHOOK_URL` | `string` | `None` | Production | رابط الـ Webhook لإشعار فريق العمليات والأمن السيبراني (SOC) فور رصد محاولة تلاعب. |

---

### 3. نقاط الفحص السحابية (Cloud Health Probes & Deep Observability)

يوفر الخادم ثلاث نقاط فحص رئيسية متكاملة مع منصات النشر السحابي (Kubernetes, AWS ECS, Google Cloud Run):

#### أ. فحص الحيوية السحابية (`Liveness Probe`)
- **الرابط**: `GET /api/v1/telemetry/liveness`
- **الغرض**: التأكد من استجابة خادم الويب ومعالجة الطلبات.
```json
{
  "status": "alive",
  "timestamp": 1773854120.45
}
```

#### ب. فحص الجاهزية الكاملة (`Readiness Probe`)
- **الرابط**: `GET /api/v1/telemetry/readiness`
- **الغرض**: التحقق من اتصال قاعدة البيانات، خزان التشفير AES-256، وجاهزية الخدمات.
```json
{
  "status": "ready",
  "database": "connected",
  "cache": "ready",
  "vault": "operational (AES-256-GCM)",
  "timestamp": 1773854120.45
}
```

#### ج. الفحص التشخيصي المتخصص للنموذج (`ML Model Deep Diagnostic Health`)
- **الرابط العام**: `GET /health/ml-model` و `GET /api/v1/health/ml-model`
- **سلوك الاستدعاء العام (Unauthenticated)**: يتم إخفاء أجزاء التوقيع التشفيري لحماية البنية:
```json
{
  "status": "ready",
  "timestamp": 1773854120.5,
  "cryptographic_integrity": "verified",
  "metrics": {
    "model_version": "HealthVibe-ML-v2.2-ClinicalGradientEnsemble",
    "architecture": "Singleton Shared Memory Preloaded Container",
    "is_preloaded": true,
    "is_warmed_up": true,
    "memory_footprint_bytes": 48920,
    "memory_footprint_mb": 0.0467,
    "inference_count": 1420,
    "avg_inference_latency_ms": 0.452,
    "last_inference_latency_ms": 0.385,
    "zero_phi_enforced": true,
    "cryptographic_integrity": "verified",
    "integrity_hash": "e2bf3867...[MASKED]",
    "immutable_frozen_state": true
  }
}
```
- **سلوك الاستدعاء المصادق عليه (Authenticated Bearer / X-Admin-Key)**: يتم الكشف الكامل عن هاش الـ 64-Hex SHA-256 للتحقق والتدقيق الجنائي الدوري.

---

### 4. مرجع مقاييس بروميثيوس المعيارية (Prometheus OpenMetrics Reference)

يتم تصدير كافة المقاييس عبر نقطة النهاية القياسية:
`GET /api/v1/telemetry/prometheus`

```openmetrics
# HELP healthvibe_ml_model_memory_bytes Total memory allocated for preloaded ML model weights in shared memory.
# TYPE healthvibe_ml_model_memory_bytes gauge
healthvibe_ml_model_memory_bytes 48920

# HELP healthvibe_ml_model_is_preloaded Boolean indicator if model is preloaded into shared memory (1=preloaded, 0=not preloaded).
# TYPE healthvibe_ml_model_is_preloaded gauge
healthvibe_ml_model_is_preloaded 1

# HELP healthvibe_ml_model_is_warmed_up Boolean indicator if model has completed synthetic warm-up passes (1=warmed, 0=cold).
# TYPE healthvibe_ml_model_is_warmed_up gauge
healthvibe_ml_model_is_warmed_up 1

# HELP healthvibe_ml_model_integrity_verified Boolean indicator if cryptographic SHA-256 weight integrity passed (1=verified, 0=compromised).
# TYPE healthvibe_ml_model_integrity_verified gauge
healthvibe_ml_model_integrity_verified 1

# HELP healthvibe_ml_model_inferences_total Total count of inferences executed by the shared singleton model.
# TYPE healthvibe_ml_model_inferences_total counter
healthvibe_ml_model_inferences_total 1420

# HELP healthvibe_ml_model_avg_latency_ms Moving average inference latency in milliseconds.
# TYPE healthvibe_ml_model_avg_latency_ms gauge
healthvibe_ml_model_avg_latency_ms 0.452
```

---

### 5. قواعد التنبيه في بروميثيوس (Prometheus & Alertmanager Rules)

يتم تضمين القواعد التالية في إعدادات Prometheus Alertmanager لرصد أي سلوك غير طبيعي للنموذج:

```yaml
groups:
  - name: healthvibe_ml_model_alerts
    rules:
      # 1. تنبيه اختراق نزاهة النموذج وأوزانه
      - alert: MLModelIntegrityCompromised
        expr: healthvibe_ml_model_integrity_verified == 0
        for: 0m
        labels:
          severity: critical
          tier: ml-security
        annotations:
          summary: "انذار حرج: رصد تلاعب أو عدم تطابق في توقيع أوزان نموذج الذكاء الاصطناعي"
          description: "فشل التحقق التشفيري من بصمة SHA-256 لأوزان النموذج المشترك. قد يشير هذا لهجوم تسميم أو عطب بالذاكرة."

      # 2. تنبيه عدم تحميل النموذج مسبقاً
      - alert: MLModelNotPreloaded
        expr: healthvibe_ml_model_is_preloaded == 0
        for: 1m
        labels:
          severity: critical
          tier: core-engine
        annotations:
          summary: "نموذج الذكاء الاصطناعي غير محمل مسبقاً في الذاكرة المشتركة"
          description: "الحاوية قيد العمل لكن كائن RespiratoryModelManager لم يكتمل تحميله مسبقاً."

      # 3. تنبيه ارتفاع زمن المعالجة وتجاوز الـ SLA
      - alert: MLModelInferenceLatencyHigh
        expr: healthvibe_ml_model_avg_latency_ms > 15.0
        for: 3m
        labels:
          severity: warning
          tier: performance
        annotations:
          summary: "ارتفاع زمن استجابة نموذج التنبؤ التنفسي"
          description: "تجاوز متوسط زمن المعالجة حاجز الـ 15ms لمدة 3 دقائق متواصلة (القيمة الحالية: {{ $value }}ms)."

      # 4. تنبيه تجاوز حد الذاكرة المسموح
      - alert: MLModelMemoryExceeded
        expr: healthvibe_ml_model_memory_bytes > 52428800 # 50MB
        for: 2m
        labels:
          severity: warning
          tier: resource-management
        annotations:
          summary: "استهلاك غير طبيعي للذاكرة في نموذج الذكاء الاصطناعي"
          description: "تجاوزت الذاكرة المخصصة للنموذج المشترك حاجز الـ 50MB، تحقق من وجود تسريب في المراجع."
```

---

### 6. إعدادات لوحة التحكم السحابية في Grafana (Dashboard Specification)

```json
{
  "title": "Health Vibe AI - ML Singleton Observability",
  "panels": [
    {
      "title": "حالة تحميل ونزاهة النموذج (Model Preload & Integrity)",
      "type": "stat",
      "targets": [
        { "expr": "healthvibe_ml_model_is_preloaded", "legendFormat": "محمّل مسبقاً" },
        { "expr": "healthvibe_ml_model_integrity_verified", "legendFormat": "النزاهة التشفيرية موثقة" }
      ]
    },
    {
      "title": "معدل استهلاك الذاكرة المشتركة (Memory Footprint)",
      "type": "gauge",
      "targets": [
        { "expr": "healthvibe_ml_model_memory_bytes / 1024", "legendFormat": "KB" }
      ],
      "fieldConfig": {
        "defaults": {
          "max": 1024,
          "thresholds": {
            "steps": [
              { "value": 0, "color": "green" },
              { "value": 256, "color": "yellow" },
              { "value": 1024, "color": "red" }
            ]
          }
        }
      }
    },
    {
      "title": "متوسط زمن الاستجابة (Inference Latency ms)",
      "type": "timeseries",
      "targets": [
        { "expr": "healthvibe_ml_model_avg_latency_ms", "legendFormat": "متوسط التأخير (ms)" }
      ]
    },
    {
      "title": "إجمالي الاستدلالات التراكمية (Total Inferences)",
      "type": "timeseries",
      "targets": [
        { "expr": "rate(healthvibe_ml_model_inferences_total[5m])", "legendFormat": "استدلال / ثانية" }
      ]
    }
  ]
}
```

---

### 7. دليل الاستجابة التشغيلية للطوارئ (SRE Incident Response Runbook)

#### أ. عند انطلاق تنبيه `MLModelIntegrityCompromised`
1. عزل الحاوية فوراً لمنع إصدار تنبؤات غير موثوقة سريرياً.
2. مراجعة سجلات التدقيق الجنائي وتاريخ تشغيل الحاوية.
3. التأكد من تطابق ملف معاملات النموذج مع البصمة المعتمدة `e2bf3867522cd140f75ffa480a1d00a9e23a8e54e80b987543e48b9f0c38a01c`.
4. إعادة بناء الحاوية من صورة الإنتاج المعتمدة الموقعة رقمياً.

#### ب. عند انطلاق تنبيه `MLModelInferenceLatencyHigh`
1. فحص استهلاك المعالج CPU على العقدة المضيفة (Node/Pod).
2. التحقق من حجم الطلبات المتزامنة عبر `healthvibe_ml_model_inferences_total`.
3. التحقق من تشغيل دورات الإحماء الاصطناعية (`Synthetic Warmup`).
4. التوسع الأفقي التلقائي (Horizontal Pod Autoscaling) عند تجاوز معدل 500 طلب/ثانية للحاوية الواحدة.
