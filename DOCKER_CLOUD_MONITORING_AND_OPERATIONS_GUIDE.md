# Health Vibe AI — دليل توثيق إعدادات الحاويات والمراقبة السحابية
## Docker & Containerization Cloud Monitoring, Configuration & Operations Guide

---

### الفهرس التنفيذي
1. [نظرة عامة على معمارية الحاويات وعزل الشبكات](#1-نظرة-عامة-على-معمارية-الحاويات-وعزل-الشبكات)
2. [مصفوفة المتغيرات البيئية والتكوين السحابي](#2-مصفوفة-المتغيرات-البيئية-والتكوين-السحابي)
3. [معايير الحماية والأمان وفق CIS Docker Benchmark](#3-معايير-الحماية-والأمان-وفق-cis-docker-benchmark)
4. [مؤشرات الأداء السحابية (SLIs / SLOs) ومقاييس Prometheus](#4-مؤشرات-الأداء-السحابية-slis--slos-ومقاييس-prometheus)
5. [قواعد التنبيه والإنذار الآلي (Automated Alerting Rules)](#5-قواعد-التنبيه-والإنذار-الآلي-automated-alerting-rules)
6. [دليل التشغيل والصيانة وإجراءات الطوارئ (Runbooks & SOPs)](#6-دليل-التشغيل-والصيانة-وإجراءات-الطوارئ-runbooks--sops)

---

### 1. نظرة عامة على معمارية الحاويات وعزل الشبكات

تم تصميم وتغليف النظام إلى 5 حاويات تشغيل مصغرة (Microservices) تتواصل عبر نموذج **Zero-Trust Network Segregation** مقسم إلى ثلاث طبقات شبكية معزولة:

```mermaid
graph TD
    Client["🌐 External User / HTTPS (443)"] --> Ingress["Frontend Gateway (Nginx:1.27-alpine)<br/>Network: frontend_tier + app_internal_tier<br/>Non-Root: nginx (UID 101)"]
    
    subgraph frontend_tier ["Frontend Tier (Edge Network)"]
        Ingress
    end

    subgraph app_internal_tier ["App Internal Tier (Isolated Bridge)"]
        NodeAPI["Backend Node.js API Service (node:20-alpine)<br/>Non-Root: node (UID 1000)<br/>Limits: 512MB RAM, 1.0 CPU"]
        MLEngine["FastAPI ML Inference Engine (python:3.11-slim)<br/>Non-Root: appuser (UID 10001)<br/>Limits: 1024MB RAM, 1.5 CPU"]
    end

    subgraph data_isolated_tier ["Data Isolated Tier (internal: true)"]
        PostgresDB["PostgreSQL 16 DB (postgres:16-alpine)<br/>Persistent Volume: postgres_data<br/>Ports: None Exposed to Host"]
        RedisCache["Redis 7 In-Memory Cache (redis:7-alpine)<br/>Persistent Volume: redis_data<br/>Ports: None Exposed to Host"]
    end

    Ingress -->|"/api/v1/ml/*"| MLEngine
    Ingress -->|"/api/*"| NodeAPI
    NodeAPI -->|TCP 5432| PostgresDB
    NodeAPI -->|TCP 6379| RedisCache
    MLEngine -->|TCP 6379| RedisCache
```

#### خصائص شبكات العزل:
1. **`frontend_tier`**: تستقبل طلبات الإنترنت المشفرة بـ TLS 1.2/1.3، ولا تمتلك أي وصول مباشر لطبقة البيانات.
2. **`app_internal_tier`**: مخصصة للاتصال الداخلي بين واجهة Nginx وتطبيقات Node.js و Fast-API.
3. **`data_isolated_tier` (`internal: true`)**: شبكة بيانات محصنة بالكامل؛ يُمنع توجيه حركة المرور منها إلى الإنترنت أو كشف منافذها (Port 5432 / 6379) على المضيف.

---

### 2. مصفوفة المتغيرات البيئية والتكوين السحابي

تلتزم المنصة بمبادئ **12-Factor App** عبر عزل التكوين عن الكود البرمجي:

| المتغير البيئي | الوصف | البيئة الموصى بها | القيمة الافتراضية / الملاحظات |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | وضع تشغيل خادم Node.js | All | `production` أو `staging` |
| `PORT` | منفذ تشغيل الـ Backend | Node API | `5000` |
| `ML_SERVICE_URL` | رابط محرك الفرز السريري ML | Node API | `http://ml-service:8000` |
| `DATABASE_URL` | سلسلة اتصال قاعدة البيانات PostgreSQL | Node API | `postgresql://user:pass@postgres:5432/healthvibe` |
| `REDIS_URL` | رابط وسيط الذاكرة المؤقتة Redis | Node / ML | `redis://:pass@redis:6379/0` |
| `STORAGE_MONITORING_KEY` | مفتاح مراقبة مؤشرات الأداء السحابية | Telemetry | سري مشفر (يُدار عبر Google Secret Manager) |
| `FIREBASE_PROJECT_ID` | معرّف مشروع Firebase السحابي | Auth / Storage | `healthvibe-prod-2026` |
| `LOG_LEVEL` | مستوى تفصيل سجلات التدقيق والتشغيل | All Services | `info` (Production) / `debug` (Staging) |

---

### 3. معايير الحماية والأمان وفق CIS Docker Benchmark

تم تطبيق ضوابط الأمان الصارمة المستوى الأول والثاني (Level 1 & Level 2):

1. **Least-Privilege Non-Root Execution**:
   - `frontend`: يعمل تحت المستخدم `nginx` (UID 101).
   - `backend-node`: يعمل تحت المستخدم `node` (UID 1000).
   - `ml-service`: يعمل تحت المستخدم `appuser` (UID 10001).
2. **Capability Dropping (`cap_drop: [ALL]`)**:
   - تجريد الحاويات من كافة امتيازات نواة Linux (Root Capabilities).
3. **منع تصعيد الصلاحيات (`security_opt: [no-new-privileges:true]`)**:
   - منع تنفيذ أي binary يمتلك SUID/SGID لاكتساب صلاحيات أعلى.
4. **نظام ملفات للقراءة فقط (`read_only: true`)**:
   - يتم قفل نظام الملفات الجذري كـ Read-Only وتوفير وسائط مؤقتة آمنة `tmpfs` لـ `/tmp` و `/var/run`.
5. **مقاومة هجمات إنكار الخدمة (`pids_limit`)**:
   - وضع سقف لعدد العمليات المتزامنة لكل حاوية لمنع هجمات Fork-bomb.

---

### 4. مؤشرات الأداء السحابية (SLIs / SLOs) ومقاييس Prometheus

توفر المنصة نقطتي نهاية مخصصتين للرصد السحابي المباشر:
- `GET /api/containers/telemetry`: تقرير شامل بصيغة JSON لمؤشرات الأداء والـ SLOs.
- `GET /api/containers/telemetry/prometheus`: صيغة OpenMetrics القياسية لـ Google Cloud Monitoring و Prometheus و Datadog.

#### أهداف مستوى الخدمة المعتمدة (SLOs):

| المؤشر (SLI) | هدف الخدمة (SLO) | طريقة القياس |
| :--- | :--- | :--- |
| **جاهزية العنقود (Cluster Availability)** | **≥ 99.9%** | نسبة الفحوصات الناجحة للحاويات الخمس |
| **زمن استجابة الفرز السريري (ML Latency P95)** | **< 200 ms** | 95th Percentile لاستجابة `POST /api/v1/triage` |
| **زمن استجابة واجهة الـ API (Node P95)** | **< 100 ms** | 95th Percentile لاستجابة `/api/health` والمسارات السريرية |
| **زمن استجابة قاعدة البيانات (DB Latency P95)** | **< 20 ms** | 95th Percentile لفحص `pg_isready` والاستعلامات |
| **زمن استجابة الذاكرة المؤقتة (Cache P95)** | **< 5 ms** | 95th Percentile لعمليات `PING` والقراءة السريعة |
| **معدل إعادة التشغيل (Restart Frequency)** | **≤ 3 مرات/ساعة** | تتبع أحداث إعادة تشغيل الحاوية التلقائية أو اليدوية |

#### عينة من مقاييس Prometheus المعروضة:

```openmetrics
# HELP container_up 1 if container service is registered and running, 0 otherwise
# TYPE container_up gauge
container_up{container="frontend",name="Frontend Gateway (Nginx)"} 1
container_up{container="backend-node",name="Backend Node.js API Service"} 1
container_up{container="ml-service",name="FastAPI ML Inference Engine"} 1
container_up{container="postgres",name="PostgreSQL Relational DB"} 1
container_up{container="redis",name="Redis In-Memory Cache"} 1

# HELP container_health_status 1 if self-healthcheck passes, 0 otherwise
# TYPE container_health_status gauge
container_health_status{container="frontend"} 1
container_health_status{container="ml-service"} 1

# HELP container_probe_duration_p95_milliseconds 95th percentile health probe latency
# TYPE container_probe_duration_p95_milliseconds gauge
container_probe_duration_p95_milliseconds{container="ml-service"} 22
container_probe_duration_p95_milliseconds{container="backend-node"} 14

# HELP container_availability_ratio Service availability ratio over measurement window
# TYPE container_availability_ratio gauge
container_availability_ratio{container="frontend"} 1.0000
container_availability_ratio{container="ml-service"} 0.9995

# HELP container_alerts_active Current active alerts for container cluster
# TYPE container_alerts_active gauge
container_alerts_active 0
```

---

### 5. قواعد التنبيه والإنذار الآلي (Automated Alerting Rules)

| معرّف التنبيه | درجة الخطورة | شرط التفعيل | الإجراء الآلي المقترح |
| :--- | :--- | :--- | :--- |
| `ALERT_CONTAINER_UNHEALTHY` | **P1_CRITICAL** | فشل الفحص الذاتي لأي حاوية لأكثر من مرتين متتاليتين | إرسال تنبيه فوري لمهندس التشغيل وإعادة تدوير الحاوية تلقائياً |
| `ALERT_RESTARTS_SPIKE` | **P2_HIGH** | تجاوز إعادة التشغيل 3 مرات خلال 60 دقيقة | تفعيل وضع الحماية ووقف النشر السحابي مؤقتاً |
| `ALERT_ML_LATENCY_BREACH` | **P2_HIGH** | استجابة محرك ML P95 > 200ms لمدة 5 دقائق | توسيع الموارد التلقائي (Horizontal Pod Autoscaling) |
| `ALERT_MEMORY_PRESSURE` | **P3_WARNING** | استهلاك الذاكرة يتجاوز 85% من السقف المحدد | تنبيه تفريغ الكاش المؤقت وجمع سجلات الذاكرة |

---

### 6. دليل التشغيل والصيانة وإجراءات الطوارئ (Runbooks & SOPs)

#### أ. تشغيل بيئة الإنتاج السحابية (Production Deployment):
```bash
# 1. التحقق من صحة بناء الحاويات والأمان
npm run docker:validate
npm run docker:audit

# 2. بناء وتشغيل الحاويات في الخلفية
docker compose -f docker-compose.yml up -d --build

# 3. التأكد من فحص الجاهزية اللحظي
curl -s -H "x-monitoring-key: healthvibe-cloud-telemetry-key-2026" http://localhost/api/containers/telemetry | jq .
```

#### ب. تشغيل بيئة التطوير السريع (Development Mode with Hot-Reload):
```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up
```

#### ج. استبدال حاوية متضررة بدون توقف الخدمة (Zero-Downtime Rolling Swap):
```bash
# إعادة تشغيل خدمة الـ ML المعزولة بعد تحديث النموذج
docker compose restart ml-service

# التحقق من عودة الفحص للون الأخضر عبر الـ API
curl -s -X POST http://localhost/api/containers/probe -H "x-monitoring-key: healthvibe-cloud-telemetry-key-2026"
```

#### د. استعادة النسخة الاحتياطية لقاعدة البيانات المعزولة:
```bash
# تنفيذ الاسترجاع داخل شبكة data_isolated_tier المحصنة
docker compose exec -T postgres psql -U healthvibe healthvibe < backup_snapshot.sql
```

---
*تم إعداد هذا الدليل وتوثيقه وفق أحدث المعايير الهندسية لضمان استقرار وتطابق بيئة التطوير السريع مع السحابة الإنتاجية.*
