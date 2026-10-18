# توثيق إعدادات البيئة السحابية ومراقبة مؤشرات الأداء لتحديد معدل الطلبات
## (API Rate Limiting & Throttling: Cloud Environment & Telemetry Configuration)
### منصة Health Vibe AI — المعيار الطبي السحابي المرجعي (Docus AI Benchmark)

---

## 1. نظرة عامة والمعمارية السحابية (Cloud Architecture Overview)

تعتمد منصة **Health Vibe AI** على حارس بوابة معدل الطلبات وحماية السعة (**API Rate Limiting & Throttling Governor**) كخط دفاع سحابي أول مستقل (Zero-Trust Edge & Ingress Barrier) يحمي نقاط النهاية السريرية والذكاء الاصطناعي (Docus AI Assistant) وقواعد البيانات من هجمات الحرمان من الخدمة (DDoS)، والمسح الآلي العنيف (Credential Stuffing)، والاستهلاك غير الرشيد لموارد الحوسبة السحابية.

المكون مصمم للعمل بمرونة عبر بيئات سحابية متعددة (Google Cloud Run, AWS ECS Fargate, Kubernetes Cluster) مع مراعاة تشريعات حماية البيانات الصحية الصارمة:
- **القانون المصري لحماية البيانات الشخصية رقم 151 لسنة 2020** (سيادة البيانات والتشفير الحقلي وعدم تسريب المعرفات أو الأرقام القومية).
- **قانون التأمين والمساءلة الصحية الأمريكي HIPAA § 164.312** (الحماية من الاختراق وحظر تسريب المعلومات الصحية المحمية PHI).
- **معيار الطوارئ والإنقاذ الطبي (Zero-Drop Life-Safety Protocol)** المتصل بخط إسعاف مصر 123 والرايات الحمراء للجلطات والأزمات القلبية.

```mermaid
graph TD
    CLIENT["العملاء والواجهات السريرية (Web / Mobile / Clinician App)"]
    INGRESS["وسيط الحماية وتحديد المعدل (Sliding Window & Token Bucket Governor)"]
    REDIS[("مخزن الحالة السحابي المشفر (Distributed Redis Cluster / Local LRU)")]
    DOCUS["خدمات الذكاء الاصطناعي Docus AI Assistant (/api/assistant/chat)"]
    CLINIC_LANES["ممرات العيادات المتزامنة (Clinic Multi-Tenant Lanes)"]
    EMERGENCY{"فحص الطوارئ الحيوية (Life-Safety Check)"}
    BYPASS["تجاوز فوري للإنقاذ (Zero-Drop Bypass 123)"]
    PROMETHEUS["محرك التيليمتري السحابي (Prometheus / Cloud Monitoring)"]

    CLIENT -->|HTTPS / TLS 1.3| INGRESS
    INGRESS --> EMERGENCY
    EMERGENCY -->|طوارئ حرجة| BYPASS
    EMERGENCY -->|طلب قياسي| REDIS
    REDIS -->|استيفاء الحصة| CLINIC_LANES
    CLINIC_LANES --> DOCUS
    INGRESS -->|OpenMetrics / JSON| PROMETHEUS
```

---

## 2. مصفوفة البيئات السحابية (Multi-Tier Deployment Matrix)

| البيئة السحابية | النطاق والمحيط (Domain & Scope) | محرك التخزين (Store Backend) | سياسة الأمان والملح التشفيري (Salt) | سياسة الأعطال (Failure Strategy) |
| :--- | :--- | :--- | :--- | :--- |
| **التطوير المحلي (Local Dev)** | `http://localhost:3000` & `8000` | `MEMORY` (ذاكرة LRU محلية في المعالج) | ملح محلي تجريبي (`local_dev_salt`) | تنبيه في سطر الأوامر والسماح بالمرور للتسهيل. |
| **المعاينة والتدقيق (Staging)** | `https://staging-api.healthvibe.ai` | `REDIS` أو `MEMORY` معزول | ملح عشوائي 32 بايت مجدد دورياً | اختبار الـ Circuit Breakers ومراقبة تجاوزات الـ 429. |
| **الإنتاج السحابي الحي (Production)** | `https://api.healthvibe.ai` | `REDIS` Cluster مشفر بتشفير TLS 1.3 | **إلزامي:** مفتاح HMAC-SHA256 معقد مسحوب من Cloud Secret Manager | **Fail-Open إلزامي** لضمان عدم توقف العمليات السريرية إطلاقاً عند انقطاع خادم الحالة. |

---

## 3. دليل متغيرات البيئة السحابية الكامل (Environment Variables Reference)

يتم ضبط سلوك نظام تحديد معدل الطلبات بالكامل عبر المتغيرات التالية دون الحاجة لتعديل الكود البرمجي:

| اسم المتغير (Variable Name) | النوع | القيمة الافتراضية | متطلب الإنتاج (Production Mandate) | الوصف السريري والتقني |
| :--- | :---: | :---: | :---: | :--- |
| `ENABLE_API_RATE_LIMITER` | Boolean | `true` | **إلزامي (`true`)** | تفعيل أو تعطيل محرك تحديد معدل الطلبات كلياً. |
| `RATE_LIMIT_STORE_BACKEND` | String | `MEMORY` | **`REDIS`** (للأنظمة الموزعة) | آلية التخزين المؤقت لعدادات النوافذ المنزلقة (`MEMORY` أو `REDIS`). |
| `RATE_LIMIT_REDIS_URL` | String | `""` | `rediss://...` مشفر بـ TLS | رابط الاتصال بمجموعة Redis الموزعة في السحابة. |
| `RATE_LIMIT_HASH_SALT` | String | `healthvibe_default_rate_limit_salt_2026` | **إلزامي (32+ حرف عشوائي)** | ملح تشفير HMAC-SHA256 لتمويه عناوين الـ IP قبل التخزين للامتثال للقانون 151. |
| `RATE_LIMIT_CLINICAL_STAFF` | Integer | `120` | `120` طلب / دقيقة | سقف طلبات الطواقم الطبية والأطباء المعتمدين بالعيادات. |
| `RATE_LIMIT_PATIENT_AUTHENTICATED` | Integer | `60` | `60` طلب / دقيقة | سقف طلبات المرضى الموثقين عبر البوابة السريرية. |
| `RATE_LIMIT_DOCUS_AI_ASSISTANT` | Integer | `20` | `20` طلب / دقيقة | سقف الاستشارات لمساعد Docus AI لمنع إرهاق نماذج LLM وضبط التكلفة. |
| `RATE_LIMIT_CRITICAL_MUTATION` | Integer | `20` | `20` طلب / دقيقة | سقف العمليات السريرية الحرجة (مثل وصفات الأدوية وتعديل السجلات). |
| `RATE_LIMIT_AUTH_SECURITY` | Integer | `10` | `10` طلب / دقيقة | سقف محاولات تسجيل الدخول واستعادة كلمات المرور لحظر هجمات Brute-Force. |
| `RATE_LIMIT_ANONYMOUS_PUBLIC` | Integer | `20` | `20` طلب / دقيقة | سقف الزوار غير المسجلين لنقاط الاستعلام العامة. |
| `RATE_LIMIT_PARTNER_INTEGRATION` | Integer | `100` | `100` طلب / دقيقة | سقف الربط مع المختبرات وشركات التأمين عبر Webhooks المعتمدة. |
| `MAX_CONCURRENT_REQUESTS_PER_CLINIC` | Integer | `50` | `50` طلب متزامن | السعة القصوى المتزامنة للعيادة الواحدة لمنع استئثار فرع بكامل موارد السحابة. |
| `SLA_RATE_LIMIT_EVALUATION_LATENCY_MS` | Float | `1.5` | `1.5` مللي ثانية (P99) | الحد الأقصى لزمن فحص الميدلوير المسموح به لمنع إضافة عبء على الاستجابة. |

---

## 4. مقاييس بروميثيوس والسحابة المفتوحة (Prometheus & Cloud OpenMetrics Catalog)

تُصدر نقطة النهاية السحابية `GET /api/monitoring/rate-limits/metrics` قياسات متوافقة مع **OpenMetrics** لربطها بلوحات Grafana و Google Cloud Monitoring:

| اسم المقياس (Metric Name) | النوع | التسميات (Labels) | الوصف السريري والتشغيلي |
| :--- | :---: | :--- | :--- |
| `healthvibe_ratelimit_requests_total` | Counter | `status="total\|allowed\|throttled\|rejected_429\|emergency_bypass"` | العداد التراكمي لجميع الطلبات المفحوصة مصنفة حسب الحالة. |
| `healthvibe_ratelimit_active_tenants` | Gauge | — | عدد العيادات والمنشآت الصحية النشطة حالياً في ممرات التزامن. |
| `healthvibe_ratelimit_active_buckets` | Gauge | — | عدد النوافذ المنزلقة الفعالة في الذاكرة حالياً. |
| `healthvibe_ratelimit_violations_by_tier_total` | Counter | `tier="DOCUS_AI_ASSISTANT\|AUTH_SECURITY\|..."` | عدد انتهاكات السقف متجاوزة الحد مصنفة حسب الفئة. |

---

## 5. قواعد التنبيه الفوري لفرق الـ SRE والعمليات السريرية (SRE Alert Rules)

```yaml
groups:
  - name: healthvibe_rate_limit_alerts
    rules:
      - alert: DocusAiAbuseSpike
        expr: rate(healthvibe_ratelimit_violations_by_tier_total{tier="DOCUS_AI_ASSISTANT"}[2m]) > 5
        for: 1m
        labels:
          severity: warning
          component: docus-ai-gateway
        annotations:
          summary: "ارتفاع غير معتاد في استهلاك مساعد Docus AI"
          description: "تجاوزت انتهاكات الحصة للذكاء الاصطناعي 5 طلبات/ثانية مما يشير إلى محاولة استنزاف أو هجوم آلي."

      - alert: BruteForceAuthAttackDetected
        expr: rate(healthvibe_ratelimit_violations_by_tier_total{tier="AUTH_SECURITY"}[1m]) > 3
        for: 30s
        labels:
          severity: critical
          component: auth-security
        annotations:
          summary: "محاولة اختراق كلمات المرور (Brute-Force Detected)"
          description: "تم رصد تكرار رفض طلبات المصادقة (429) بمعدل مرتفع؛ يلزم مراجعة السجلات وعزل مصدر الهجوم."

      - alert: EmergencyBypassFailure
        expr: healthvibe_ratelimit_requests_total{status="emergency_bypass_failed"} > 0
        labels:
          severity: page_p1_critical
          component: life-safety
        annotations:
          summary: "خطر سريري حرج: فشل تمرير طلب طوارئ (Zero-Drop Violation)"
          description: "تم حجب أو تعثر طلب طوارئ حياة المريض. يتطلب تدخلاً فورياً وإشعار خط إسعاف مصر 123."
```

---

## 6. إجراءات الاستجابة للأعطال والتعافي السحابي (Disaster Recovery & Fail-Open)

1. **مبدأ الفشل المفتوح (Fail-Open Invariant):**
   - في حال تعثر الاتصال بمخزن Redis السحابي أو حدوث خطأ غير متوقع في فحص الحصة، يقوم الميدلوير تلقائياً بالسماح بمرور الطلب (`allow: true`) وتسجيل خطأ تشغيلي في السجلات.
   - **العلة الطبية:** حظر الطبيب من كتابة وصفة طبية أو مراجعة تحاليل حرجة بسبب عطل في خادم الكاش يمثل خطراً على حياة المريض يفوق خطر زيادة الحمل على السيرفر.
2. **بروتوكول تجاوز الطوارئ الصارم (Zero-Drop Life-Safety):**
   - كافة الطلبات الموسومة بـ `isEmergency: true` أو المحتوية على رايات حمراء سريعة (مثل أعراض الذبحة الصدرية أو السكتة الدماغية) تتجاوز كلياً أي حساب للحصص، وتمر فوراً مع إرفاق التوجيه الاتصالي المباشر بخط إسعاف جمهورية مصر العربية (123).
3. **حماية الخصوصية المطلقة (Zero-PHI / Statutory Redaction):**
   - يُحظر تضمين أي بيانات تعريف سريرية (اسم المريض، الرقم القومي، التشخيص الطبي، القراءات الحيوية) داخل مفاتيح معدل الطلبات.
   - عناوين الـ IP تخضع حصراً للتشفير المُمَوَّه الأحادي (One-Way Salted HMAC-SHA256) مع الاحتفاظ بأول 16 حرفاً من البصمة فقط.

---

### اعتماد الوثيقة
- **المطور والمشرف:** فريق الهندسة السحابية والجودة السريرية — منصة Health Vibe AI.
- **التاريخ:** أكتوبر 2026 (تحديث الإصدار السحابي القياسي 2.0).
