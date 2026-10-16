# المعمارية القياسية لحاويات التشغيل ونموذج تعلم الآلة (Docker & Containerization)
### Health Vibe AI — Multi-Stage Production Containers & Microservices Topology

---

## 1. الرؤية الهندسية ومبدأ تطابق البيئات (Development-to-Cloud Parity)

تم تصميم معمارية حاويات التشغيل القياسية (**Docker Containers**) لمنصة Health Vibe AI لضمان التطابق التام بنسبة 100% بين بيئة التطوير المحلية وبيئات السحابة (Staging و Production)، وفقاً لمنهجية **The Twelve-Factor App**:
1. **عزل المكونات (Decoupled Microservices)**: فصل واجهة المستخدم وتوجيه الـ Gateway، عن خادم الـ API السريري (Node.js Express)، عن محرك الذكاء الاصطناعي والفرز الطبي (Python FastAPI & ML).
2. **أمان الحد الأدنى من الصلاحيات (Least-Privilege Non-Root Execution)**: لا تعمل أي حاوية بصلاحية المستخدم الجذري `root` على الإطلاق، مع استخدام مستخدمين معزولين (`nginx`, `node`, `appuser`).
3. **البناء متعدد المراحل (Multi-Stage Builds)**: فصل بيئات التجميع والترجمة وتثبيت الحزم عن بيئة التشغيل النهائية لتقليص حجم الصور الرقمية وتقليل مساحة الهجوم (*Attack Surface*).
4. **فحوصات الجاهزية اللحظية (Strict Healthchecks)**: تزويد كل حاوية بمجس فحص ذاتي (`HEALTHCHECK`) يراقب الجاهزية ويتيح الشفاء الذاتي الفوري (*Self-Healing*).
5. **الامتثال لقانون حماية البيانات المصري 151/2020 و HIPAA**: عزل شبكي صارم (*Bridge Network Isolation*)، ومنع كتابة أي بيانات سريرية داخل طبقات الصور (*Immutable Read-Only Layers*).

---

## 2. مخطط طوبولوجيا الحاويات والشبكات المعزولة (Container Topology)

```mermaid
flowchart TD
    subgraph Public Ingress [بوابة الدخول الخارجية]
        Client[المتصفح / تطبيق الطبيب والمريض] -->|HTTP:80 / HTTPS:443| NginxGateway[بوابة Nginx Gateway\n(healthvibe/frontend:1.0.0)]
    end

    subgraph Internal Bridge Network [شبكة الحاويات الداخلية المعزولة healthvibe_internal]
        NginxGateway -->|SPA Static Routing| NginxStatic[ملفات الواجهة الثابتة]
        NginxGateway -->|/api/* (Node API Routing)| NodeBackend[خادم Node.js Express API\n(healthvibe/backend-node:1.0.0)\nUSER: node (UID 1000)]
        NginxGateway -->|/api/v1/* (ML & Triage Routing)| FastApiML[محرك الذكاء الاصطناعي FastAPI ML\n(healthvibe/ml-service:1.0.0)\nUSER: appuser (UID 10001)]

        NodeBackend --> Postgres[(قاعدة بيانات PostgreSQL 16\nhealthvibe_db)]
        NodeBackend --> RedisCache[(مخزن الذاكرة السريعة Redis 7\nجلسات ومعدلات الطلب)]

        FastApiML --> Postgres
        FastApiML --> RedisCache
    end

    subgraph Volumes [وحدات التخزين الدائمة]
        Postgres --- VolPG[(postgres_data)]
        RedisCache --- VolRD[(redis_data)]
        NodeBackend --- VolAudit[(audit_logs)]
    end
```

---

## 3. تفاصيل الحاويات الهندسية والمستخدمين غير الجذريين

### أ. حاوية بوابة الواجهة وتوجيه المسارات (`Dockerfile.frontend`)
- **الصورة الأساسية**: مرحلة البناء `alpine:3.20` ومرحلة التشغيل `nginx:1.27-alpine`.
- **المستخدم**: `USER nginx` (UID 101).
- **المنفذ المكشوف**: `80`.
- **الميزات**:
  - ضغط Gzip لكافة الأصول النصية والبرمجية لتقليل استهلاك النطاق الترددي.
  - ترويسات الأمان المشددة: `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`.
  - توجيه عكسي لحظي للـ API (`/api/` إلى خادم Node، و `/api/v1/` إلى خادم FastAPI).
- **فحص الجاهزية**:
  ```dockerfile
  HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD wget -qO- http://127.0.0.1:80/health || exit 1
  ```

### ب. حاوية خادم الـ API وسير العمل السريري (`Dockerfile.backend`)
- **الصورة الأساسية**: مرحلة البناء `node:20-alpine` ومرحلة التشغيل `node:20-alpine`.
- **المستخدم**: `USER node` (UID 1000).
- **المنفذ المكشوف**: `4000`.
- **الميزات**:
  - تثبيت التبعيات الإنتاجية حصراً عبر `npm ci --omit=dev --ignore-scripts`.
  - معالجة طلبات المصادقة، والفرز السريري، ونظام الـ RBAC الصارم، وسجلات التدقيق.
- **فحص الجاهزية**:
  ```dockerfile
  HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1:4000/api/health || exit 1
  ```

### ج. حاوية نموذج تعلم الآلة والفرز الذكي (`Dockerfile.ml`)
- **الصورة الأساسية**: مرحلة البناء `python:3.11-slim` ومرحلة التشغيل `python:3.11-slim`.
- **المستخدم**: `USER appuser` (UID 10001، بدون صلاحيات sudo أو شل تسجيل دخول).
- **المنفذ المكشوف**: `8000`.
- **الميزات**:
  - بيئة افتراضية مستقلة `/opt/venv` تُنسخ نظيفة من مرحلة البناء.
  - خادم ASGI عالي السرعة (Uvicorn) متعدد العمليات (`--workers 2`).
  - تشغيل نماذج الفرز السريري (Clinical Triage)، ومعادلات رصد المؤشرات الحيوية الشاذة، والتحقق المشفر من سلامة التقارير.
- **فحص الجاهزية**:
  ```dockerfile
  HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://127.0.0.1:8000/health || exit 1
  ```

---

## 4. سياسة استبعاد الملفات والأسرار (`.dockerignore`)

تمنع سياسة الاستبعاد [`/.dockerignore`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/.dockerignore) بشكل قاطع إدراج أي أسرار أو ملفات مؤقتة داخل طبقات الحاويات:
- **أسرار البيئة**: `.env*`، والمفاتيح الخاصة `*.key` و `*.pem`، وملفات الخدمة `serviceAccountKey.json`.
- **مجلدات التبعيات المحلية**: `node_modules` و `__pycache__` و `.venv`.
- **ملفات الاختبار والتطوير**: `tests/` و `coverage/` و `scratch/` و `.git/`.

---

## 5. إدارة التكوين والتشغيل (Docker Compose)

### تشغيل بيئة الإنتاج:
```bash
docker compose up -d
```
الميزات المفعلة:
- **عزل الشبكة**: شبكة الجسر الداخلية `healthvibe_internal` بدون كشف منافذ قواعد البيانات أو خوادم الـ Backend للخارج مباشرة.
- **قيود الموارد (Resource Limits)**:
  - `frontend`: 0.5 CPU، 256MB RAM.
  - `backend-node`: 1.0 CPU، 512MB RAM.
  - `ml-service`: 1.5 CPU، 1024MB RAM.
  - `postgres`: 1.0 CPU، 512MB RAM.
  - `redis`: 0.5 CPU، 256MB RAM.
- **الحماية الأمنية**: خيار `no-new-privileges: true` لمنع تصعيد الصلاحيات.

### تشغيل بيئة التطوير (Hot-Reloading):
```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up
```
يتيح ربط المجلدات المباشرة (*Live Bind Mounts*) لتحديث الكود فورياً، وفتح المنافذ للمطورين (4000, 8000, 5432).

---

## 6. التحقق الآلي والامتثال لمعايير CIS Docker Benchmark

يوفر السكربت [`scripts/docker-build-validate.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/docker-build-validate.js) فحصاً ثابتاً تلقائياً لجميع ملفات الحاويات لضمان:
- وجود جميع الحاويات الثلاث (`frontend`, `backend`, `ml`).
- الالتزام بالبناء متعدد المراحل.
- العمل بمستخدمين غير جذريين.
- وجود مجسات الفحص الذاتي.
- تقييد موارد الذاكرة والمعالجة.
