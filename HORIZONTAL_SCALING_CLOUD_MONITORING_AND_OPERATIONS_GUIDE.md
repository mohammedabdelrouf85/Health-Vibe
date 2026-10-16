# دليل توثيق وضبط الخوادم السحابية ومراقبة مؤشرات الأداء والتوسع الأفقي
## Cloud Horizontal Scaling, Load Balancer & High-Concurrency Telemetry Operations Guide
### Health Vibe AI Platform — Version 1.0 (Enterprise Medical Grade)

---

## 1. نظرة عامة والأهداف التشغيلية (Executive Summary & SRE Objectives)

صُممت بنية التوسع الأفقي (Horizontal Scaling) وموازنة الأحمال السحابية لمنصة **Health Vibe AI** لتمكين النظام من استيعاب مئات الاستشارات الطبية والفرز السريري الذكي المتزامن بين المرضى والأطباء دون أي بطء أو تراجع في الأداء (Zero Latency Degradation)، مع الالتزام التام بالقوانين والمعايير السريرية:
- **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** (عزل المستأجرين، تشفير البيانات أثناء النقل والتخزين، وحماية الخصوصية).
- **معايير HIPAA الأمنية (§ 164.312)** (التحكم في الوصول، التشفير التام، وسجلات التدقيق التزامنية).

### اتفاقيات مستوى الخدمة السحابية (SLO / SLA Targets)

| مؤشر الأداء السحابي (SLI) | المستهدف المعياري (SLO Target) | الإجراء عند التجاوز (Automated Action) |
| :--- | :---: | :--- |
| **معدل التوافر العام (Cluster Availability)** | `>= 99.99%` | تدوير فوري للحاويات المعطوبة عبر `proxy_next_upstream` |
| **زمن استجابة الـ API المعياري (P95 Latency)** | `<= 80 ms` | التوسيع التلقائي لنسخ `backend-node` (+1 Replica) |
| **زمن استدلال الذكاء الاصطناعي (ML P95 Latency)** | `<= 150 ms` | التوسيع التلقائي لنسخ `ml-service` (+1 Replica) |
| **متوسط زمن انتظار أقفال Redlock** | `<= 15 ms` | توسيع خوادم Redis وزيادة مسارات التزامن |
| **نسبة خطأ موازن الأحمال (HTTP 5xx)** | `<= 0.01%` | إعادة المحاولة الآلية 3 مرات على الخوادم البديلة |
| **حصة التزامن للعيادة (Tenant Concurrency Lane)** | `50 طلب نشط` | عزل طوابير العيادة لمنع تجويع باقي العيادات (Noisy Neighbor Defense) |

---

## 2. معمارية موازن الأحمال والشبكة السحابية (Load Balancer Architecture)

يستخدم موازن الأحمال خوارزمية **أقل عدد من الاتصالات النشطة (`least_conn`)** لضمان توزيع الطلبات الثقيلة (مثل استدلال الفرز الطبي الذكي) على الخوادم الأكثر فراغاً.

```
                              [ Cloud Ingress / TLS 1.3 Termination ]
                                                 │
                                                 ▼
                                     ┌───────────────────────┐
                                     │   Nginx Load Balancer │
                                     │      (least_conn)     │
                                     │   keepalive 64 sockets│
                                     └───────────┬───────────┘
                                                 │
                        ┌────────────────────────┴────────────────────────┐
                        ▼                                                 ▼
             [ backend_cluster upstream ]                      [ ml_cluster upstream ]
             ├── backend-node-1 (:4000)                        ├── ml-service-1 (:8000)
             ├── backend-node-2 (:4000)                        └── ml-service-2 (:8000)
             └── backend-node-3 (:4000)                                   │
                        │                                                 │
                        └────────────────────────┬────────────────────────┘
                                                 ▼
                                    ┌────────────────────────┐
                                    │   Distributed State    │
                                    │   Redis Redlock Mutex  │
                                    │  PostgreSQL (Internal) │
                                    └────────────────────────┘
```

### إعدادات Nginx المعتمدة لتفادي التأخير وإعادة المحاولة الفورية:
```nginx
upstream backend_cluster {
    least_conn;
    server backend-node-1:4000 max_fails=3 fail_timeout=10s;
    server backend-node-2:4000 max_fails=3 fail_timeout=10s;
    server backend-node-3:4000 max_fails=3 fail_timeout=10s;
    keepalive 64;
}

upstream ml_cluster {
    least_conn;
    server ml-service-1:8000 max_fails=3 fail_timeout=10s;
    server ml-service-2:8000 max_fails=3 fail_timeout=10s;
    keepalive 32;
}

# سياسة إعادة التوجيه الفوري عند تعثر أي حاوية (Zero 502 Errors)
proxy_next_upstream error timeout invalid_header http_502 http_503 http_504;
proxy_next_upstream_tries 3;
proxy_next_upstream_timeout 5s;
```

---

## 3. التوافق مع مزودي السحابة الكبرى (Cloud Provider Deployment)

| المزود السحابي | خدمة موازن الأحمال | خدمة إدارة الحاويات والتوسع (Orchestrator) | تخزين الحالة التزامنية |
| :--- | :--- | :--- | :--- |
| **Google Cloud (GCP)** | Cloud Load Balancing (HTTPS) | Google Kubernetes Engine (GKE) / Cloud Run | Memorystore for Redis + Cloud SQL |
| **Amazon Web Services (AWS)** | Application Load Balancer (ALB) | Amazon Elastic Container Service (ECS / EKS) | ElastiCache Redis + Amazon RDS |
| **Microsoft Azure** | Azure Application Gateway | Azure Kubernetes Service (AKS) / Container Apps | Azure Cache for Redis + Azure Database |

### سياسات التوسع الأفقي التلقائي (Horizontal Pod Autoscaler - HPA):
- **Node.js Core API:**
  - الحد الأدنى للنسخ: `2`، الحد الأقصى: `10`
  - مؤشر التوسع: استهلاك المعالج `>= 70%` أو تجاوز معدل الطلبات `150 req/sec`.
- **FastAPI ML Inference:**
  - الحد الأدنى للنسخ: `2`، الحد الأقصى: `8`
  - مؤشر التوسع: استهلاك المعالج `>= 75%` أو زمن استجابة P95 `>= 150ms`.

---

## 4. مراقبة مؤشرات الأداء وواجهات قياس Prometheus / OpenMetrics

توفر المنصة نقاط نهاية برمجية معيارية لجمع المقاييس التشغيلية بصيغة JSON للأدمن وصيغة OpenMetrics لأدوات المراقبة المركزية مثل Grafana و Datadog و Google Cloud Monitoring:

1. **نقطة نهاية المقاييس المعيارية (JSON Telemetry):**
   - المسار: `GET /api/scaling/telemetry`
   - الصلاحية: `x-monitoring-key` أو `Bearer Token` لمشرفي المنظومة.
   - المخرجات: إحصائيات التوافر، النسخ النشطة، زمن الاستجابة P95، أقفال Redlock، والتنبيهات النشطة.

2. **نقطة نهاية المقاييس المفتوحة (OpenMetrics Exposition):**
   - المسار: `GET /api/scaling/telemetry/prometheus`
   - المحتوى:
     - `lb_requests_total{algorithm="least_conn",status="success|failure"}`
     - `lb_active_connections{algorithm="least_conn"}`
     - `lb_keepalive_pool_connections`
     - `scaling_replicas_count{cluster="backend-node|ml-service"}`
     - `scaling_concurrent_users_active`
     - `scaling_concurrent_users_peak`
     - `scaling_latency_p95_milliseconds{cluster="backend-node|ml-service"}`
     - `scaling_redlock_timeouts_total`
     - `scaling_cluster_availability_ratio`

---

## 5. قواعد التنبيهات الآلية وسيناريوهات الاستجابة (Alert Rules & SRE Runbooks)

### جدول تصنيف التنبيهات:
| مستوى الخطورة | اسم التنبيه | الشرط المحفز | الإجراء الفوري المطلوب |
| :---: | :--- | :--- | :--- |
| **`P1_CRITICAL`** | `ALERT_LB_AVAILABILITY_BREACH` | معدل التوافر `< 99.99%` | فحص سجلات Nginx والتأكد من سلامة جميع الحاويات السحابية |
| **`P1_CRITICAL`** | `ALERT_REDLOCK_DEADLOCK_CONTENTION` | انتهاء مهلة قفل Redlock `> 0` | فحص اتصالات Redis وإعادة تشغيل مسار المعاملات العالق |
| **`P2_HIGH`** | `ALERT_BACKEND_P95_LATENCY_BREACH` | زمن P95 للـ API `> 80ms` | زيادة عدد نسخ `backend-node` بمقدار 2 فوراً |
| **`P2_HIGH`** | `ALERT_ML_P95_LATENCY_BREACH` | زمن P95 للـ ML `> 150ms` | زيادة عدد نسخ `ml-service` والتحقق من حجم الطوابير السريرية |
| **`P3_WARNING`** | `ALERT_TENANT_LANE_SATURATION` | وصول عيادة إلى `> 40` طلب متزامن | تنبيه إدارة العيادة بمراقبة الحمل وإمكانية ترقية الخطة |

---

## 6. إجراء التدوير الدوار بدون انقطاع الخدمة (Zero-Downtime Rolling Swap Runbook)

عند تحديث إصدارات النظام البرمجية تحت أقصى أحمال تشغيلية، يجب اتباع الخطوات الهندسية التالية:
1. إطلاق حاويات النسخة الجديدة تدريجياً وإخضاعها لفحص الجاهزية اللحظي (`healthcheck`).
2. إضافة النسخ الجديدة تدريجياً إلى مجمع موازن الأحمال `upstream`.
3. إيقاف توجيه اتصالات جديدة إلى الحاوية القديمة (`graceful drain`) والانتظار حتى انتهاء الطلبات الحالية (المهلة: 15 ثانية).
4. إيقاف الحاوية القديمة بأمان تام دون سقوط أي طلب استشاري لمريض أو طبيب.
