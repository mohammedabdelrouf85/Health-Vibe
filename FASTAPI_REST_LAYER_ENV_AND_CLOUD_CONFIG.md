# توثيق إعدادات البيئة السحابية ومراقبة مؤشرات الأداء (FastAPI Cloud Configuration & Telemetry SLA)
### منصة Health Vibe AI — الإصدار القياسي 2.0.0 (Production-Ready)

---

## 1. نظرة عامة والمعمارية السحابية (Architecture Overview)

تعمل طبقة **FastAPI REST Layer** كبوابة سريرية مركزية مستقلة (Server-Authoritative Gateway) تفصل الواجهات الأمامية (React, Next.js, Flutter) كلياً عن الخدمات الخلفية السحابية، وتقدم عقود **OpenAPI 3.1.0** و **Swagger UI** متوافقة مع المتطلبات التنظيمية الصارمة (HIPAA Safe Harbor، والقانون المصري لحماية البيانات الشخصية رقم 151 لسنة 2020).

```mermaid
graph TD
    UI["الواجهات الأمامية المنفصلة (React / Next.js / Flutter)"]
    SEC["وسيط الحماية وترويسات الأمان (CSP / HSTS / Rate Limit)"]
    API["طبقة FastAPI REST Layer القياسية (/api/v1)"]
    VAULT["خزانة التشفير الحقلي AES-256-GCM (NIST SP 800-38D)"]
    TEL["محرك التيليمتري ومراقبة مؤشرات الأداء (Rolling p95 < 400ms)"]
    BUDGET["قاطع الميزانية السحابية (Cloud Budget Breaker - 5,000 EGP)"]

    UI -->|HTTPS / TLS 1.3| SEC
    SEC --> API
    API --> VAULT
    API --> TEL
    TEL --> BUDGET
```

---

## 2. مصفوفة البيئات السحابية (Deployment Tiers)

| البيئة السحابية | النطاق المعتمد (Domain) | الغرض الهندسي | سياسة المفاتيح والـ CORS |
| :--- | :--- | :--- | :--- |
| **التطوير المحلي (Local Dev)** | `http://localhost:8000` | تطوير الميزات واختبارات الوحدة السريعة. | `localhost:3000`, `127.0.0.1:4000`، مفاتيح تطوير مرنة. |
| **المعاينة والتدقيق (Staging)** | `https://staging-api.healthvibe.ai` | المحاكاة السريرية، فحوصات الأمان، وتجارب العيادات التجريبية. | تدقيق صارم لشهادات SSL، تشفير AES، وقواعد بيانات منفصلة. |
| **الإنتاج الفعلي (Production)** | `https://api.healthvibe.ai` | العمليات السريرية الحية واعتماد الأطباء الفعلي. | تشفير إلزامي بمفاتيح سرية معقدة (32+ بايت)، حظر الرموز الافتراضية، وسيادة البيانات داخل مصر. |

---

## 3. جدول متغيرات البيئة السحابية (Environment Variables Reference)

| متغير البيئة | النوع | القيمة الافتراضية | متطلب الإنتاج (Production Mandate) | الوصف السريري والتقني |
| :--- | :---: | :---: | :---: | :--- |
| `ENVIRONMENT` | String | `development` | إلزامي (`production`) | تحديد بيئة التشغيل وتفعيل القيود الدفاعية المشددة. |
| `HOST` | String | `0.0.0.0` | `0.0.0.0` | واجهة الاستماع الشبكية داخل الحاوية السحابية. |
| `PORT` | Integer | `8000` | `8000` أو منفذ السحابة | منفذ خدمة FastAPI القياسي. |
| `JWT_SECRET_KEY` | String | *(مفتاح تطوير محلي)* | **إلزامي وشديد التعقيد** | مفتاح التوقيع الرقمي HS256 لرموز JWT (يُحظر استخدام الافتراضي في الإنتاج). |
| `AES_VAULT_KEY` | String | *(مفتاح خزانة تجريبي)* | **إلزامي (32 بايت / 256 بت)** | المفتاح الرئيسي لتشفير البيانات الصحية الحساسة (PHI/PII) وفق القانون 151. |
| `SLA_P95_LATENCY_THRESHOLD_MS` | Float | `400.0` | `400.0` | الحد الأقصى لزمن استجابة p95 المسموح به في اتفاقية مستوى الخدمة السريرية. |
| `MONTHLY_BUDGET_CAP_EGP` | Float | `5000.0` | `5000.0` | السقف المالي الشهري لاستهلاك الخدمات السحابية بالجنيه المصري. |
| `BACKEND_CORS_ORIGINS` | JSON Array | `["https://healthvibe.ai"]` | قائمة بيضاء مشددة | النطاقات المصرح لها بالاتصال بالـ API عبر المتصفح. |
| `DATABASE_URL` | String | `sqlite:///./healthvibe.db` | PostgreSQL / Cloud SQL | مسار قاعدة البيانات الأساسية مع تفعيل التشفير أثناء السكون. |
| `REDIS_URL` | String | `redis://localhost:6379/0` | Redis Cluster مشفر | وسيط التخزين المؤقت وإدارة القائمة السوداء للرموز الملغاة. |

---

## 4. مؤشرات الأداء الحية والـ SLAs (Observability & Telemetry)

توفر طبقة FastAPI نقاط نهاية برمجية مخصصة للتيليمتري ومراقبة مؤشرات الأداء:

### أ. استعلام المؤشرات السحابية (`GET /api/v1/telemetry/metrics`):
- **معدل الاستجابة التراكمي (Rolling p95 & p50):** احتساب زمن المعالجة الفعلي عبر نافذة منزلقة لآخر 1,000 طلب للتأكد من بقاء `p95 <= 400ms`.
- **معدل الأخطاء التشغيلية (Error Rate %):** نسبة استجابات `4xx` و `5xx` مقارنة بإجمالي الطلبات مع إطلاق تنبيه عند تجاوز 1.5%.
- **استهلاك الميزانية السحابية (Budget Status):**
  - **`NORMAL`**: الاستهلاك أقل من 70% من الميزانية.
  - **`CAUTION`**: الاستهلاك بين 70% و 84% (تنبيه إداري).
  - **`CRITICAL`**: الاستهلاك بين 85% و 99% (تحذير طوارئ).
  - **`CIRCUIT_BROKEN`**: وصول الاستهلاك إلى 100% (تفعيل قاطع الدائرة وحظر العمليات غير الحرجة).

### ب. استقبال نبضات الواجهة الأمامية (`POST /api/v1/telemetry/beacon`):
- استقبال مقاييس **Core Web Vitals** من واجهات React/Next.js/Flutter (مثل `LCP`, `FID`, `CLS`, `TTFB`).
- **الحجب القانوني التلقائي (Statutory Redaction):** حجب أي أرقام قومية مصرية (14 رقماً) أو أرقام هواتف من مسارات الروابط قبل التخزين لضمان الامتثال للقانون 151 لسنة 2020.

### ج. فحص الجاهزية والحيوية (Cloud Container Probes):
- **`/api/v1/telemetry/liveness`**: فحص فوري لحيوية الحاوية (Liveness Probe) لخدمات Kubernetes و Google Cloud Run.
- **`/api/v1/telemetry/readiness`**: التحقق من جاهزية الاتصال بقاعدة البيانات، عمل خزانة AES-256، واستقرار الميزانية السحابية.

---

## 5. مواصفات الحاوية السحابية ونشر Docker (Containerization)

```dockerfile
# Production Dockerfile for Health Vibe AI FastAPI REST Layer
FROM python:3.13-slim

WORKDIR /app

# Install security certificates & build dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY backend/fastapi_service/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/fastapi_service/ ./backend/fastapi_service/

ENV PYTHONUNBUFFERED=1
ENV ENVIRONMENT=production
ENV PORT=8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:8000/api/v1/telemetry/liveness || exit 1

EXPOSE 8000

CMD ["uvicorn", "backend.fastapi_service.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4"]
```

---

## 6. مصفوفة التحقق والاختبارات المؤتمتة (Acceptance Test Matrix)

| الاختبار المؤتمت | الملف المرجعي | النتيجة |
| :--- | :--- | :---: |
| **FastAPI REST Layer & OpenAPI Suite** | [`tests/test_fastapi_rest_layer.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_fastapi_rest_layer.py) | ✅ 6/6 (100%) |
| **FastAPI Security, Encryption & Isolation Suite** | [`tests/test_fastapi_security_encryption_isolation.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_fastapi_security_encryption_isolation.py) | ✅ 7/7 (100%) |
| **FastAPI E2E Lifecycle & Regression Suite** | [`tests/test_fastapi_regression_and_e2e_contracts.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_fastapi_regression_and_e2e_contracts.py) | ✅ 6/6 (100%) |
| **FastAPI UI Binding & Error Handling Suite** | [`tests/fastapi_ui_binding_and_error_handling.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/fastapi_ui_binding_and_error_handling.test.js) | ✅ 8/8 (100%) |
| **FastAPI Cloud Monitoring & Config Suite** | [`tests/test_fastapi_cloud_monitoring_and_config.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_fastapi_cloud_monitoring_and_config.py) | ✅ 6/6 (100%) |
