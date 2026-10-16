# 🗄️ Managed PostgreSQL Schema, Cloud Configuration & Monitoring SOP
## دليل التشغيل السحابي، قياس مؤشرات الأداء، والحوكمة الأمنية لقاعدة البيانات المدارة

---

## 1. المعمارية السحابية العامة (High-Level Cloud Architecture)

تعتمد منصة **Health Vibe AI** على محرك قاعدة البيانات العلائقية المدارة **PostgreSQL 15+** المستضاف عبر المنصات السحابية العالمية (مثل **AWS RDS Aurora Serverless v2**, **GCP Cloud SQL**, أو **Azure Database for PostgreSQL**) مع الالتزام التام بمتطلبات:
- **القانون المصري لحماية البيانات الشخصية رقم 151 لسنة 2020** (المادة 12 المنظمة لسجلات التدقيق والتتبع الجنائي).
- **معايير HIPAA Safe Harbor** ومواصفات المعهد القومي للمعايير والتكنولوجيا **NIST SP 800-38D**.
- **العزل التام متعدد المستأجرين (Tenant Isolation)** عبر سياسات أمان مستوى الصف (**Row-Level Security - RLS**).

```
   ┌─────────────────────────────────────────────────────────────┐
   │                    FastAPI REST Layer                       │
   │           (Stateless Containerized App Instances)           │
   └──────────────────────────────┬──────────────────────────────┘
                                  │ (TLS 1.3 / sslmode=verify-full)
                                  ▼
   ┌─────────────────────────────────────────────────────────────┐
   │             PgBouncer / Managed Connection Pool             │
   │            (Max 100 Clients / 10 Pool Size / Overflow 20)   │
   └──────────────────────────────┬──────────────────────────────┘
                                  ▼
   ┌─────────────────────────────────────────────────────────────┐
   │             Primary Managed PostgreSQL 15+ DB               │
   │  - 9 Relational Entities (clinics, users, doctors, ...)     │
   │  - Row-Level Security (RLS) Active Policies                 │
   │  - AES-256-GCM Vault Fields (national_id, phi_vault)        │
   │  - Immutable Cryptographic Hash Chain Audit Ledger          │
   └──────────────────────────────┬──────────────────────────────┘
                                  │ (Synchronous / Streaming Replication)
                                  ▼
   ┌─────────────────────────────────────────────────────────────┐
   │                Read Replica / Multi-AZ Standby              │
   │      (Read-Only Analytics, Disaster Recovery RPO < 5m)      │
   └─────────────────────────────────────────────────────────────┘
```

---

## 2. جدول متغيرات البيئة وإعدادات الأمان (Environment Variables Matrix)

| المتغير السحابي | الوصف الفني والمعياري | القيمة الافتراضية / المثال الإنتاجي | الحساسية |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | عنوان الاتصال المشفر بـ PostgreSQL مع إجبار التحقق من الشهادة. | `postgresql+psycopg2://hv_app:secret@postgres.cloud:5432/healthvibe_prod?sslmode=verify-full` | **حرج للغاية (KMS)** |
| `DATABASE_POOL_SIZE` | سعة مجمّع الاتصالات الثابت لكل حاوية خادم. | `10` (حتى 20 في أوقات الذروة) | منخفض |
| `DATABASE_MAX_OVERFLOW`| أقصى عدد اتصالات إضافية طارئة مسموح بها قبل الرفض 503. | `20` | منخفض |
| `DATABASE_POOL_TIMEOUT`| مهلة انتظار الاتصال قبل تفجير استثناء التشبع (ثواني). | `30` | منخفض |
| `DATABASE_POOL_RECYCLE`| مهلة تدوير الاتصالات الخاملة لمنع انقطاع الاتصالات الجدارية (ثواني).| `1800` (30 دقيقة) | منخفض |
| `HEALTHVIBE_VAULT_MASTER_KEY`| المفتاح الرئيسي لتشفير خزائن المرضى (AES-256-GCM HKDF-SHA256). | `k-vault-prod-2026-master-key-wrapped-hsm` | **سري للغاية (HSM/KMS)**|
| `STATEMENT_TIMEOUT_MS` | المهلة القصوى لإلغاء أي استعلام يستهلك موارد الخادم. | `3000` (3 ثوانٍ) | متوسط |
| `IDLE_IN_TRANSACTION_SESSION_TIMEOUT_MS` | مهلة إنهاء المعاملات المعلقة لتفادي احتجاز الأقفال. | `5000` (5 ثوانٍ) | متوسط |
| `POSTGRES_SSL_MODE` | نمط تشفير قنوات نقل البيانات السحابية. | `verify-full` (إلزامي في الإنتاج) | مرتفع |

---

## 3. معايير قياس مؤشرات الأداء السحابية (SLAs & Cloud KPI Targets)

| مؤشر الأداء (KPI) | اتفاقية مستوى الخدمة (SLA) | الإجراء التلقائي عند التجاوز |
| :--- | :--- | :--- |
| **استعلام طابور الأطباء (Queue Query p95)** | **أقل من 15ms** | التحقق من فهارس `idx_assessments_queue` وتحديث الإحصائيات عبر `ANALYZE`. |
| **إدخال تقييم الفرز الطارئ (Triage Write p95)**| **أقل من 50ms** | فحص أداء الخزينة المشفرة ومعدل كتابة WAL على القرص التخزيني. |
| **استعلامات التحقق والتقارير (Read p95)** | **أقل من 20ms** | الاعتماد على فهرس `idx_reports_reference_id` وفحص كفاءة الذاكرة. |
| **فحص نبض الحيوية (DB Ping Latency)** | **أقل من 10ms** | إطلاق إنذار فوري وتفعيل قاطع الدائرة في حال تجاوز 50ms. |
| **نسبة إصابة ذاكرة التخزين المؤقت (Cache Hit)** | **أعلى من 99.0%** | التحقق من `pg_statio_user_tables` وزيادة حجم `shared_buffers`. |
| **تشبع مجمّع الاتصالات (Pool Saturation)** | **أقل من 80%** | تفعيل حاويات إضافية أو تشغيل نمط التدرج التلقائي (PgBouncer Auto-scale). |
| **تأخر النسخ المتماثل (Replication Lag)** | **أقل من 100ms** | إرسال إشعار لمنظومة المراقبة السحابية (CloudWatch / Stackdriver). |

---

## 4. إعدادات ضبط الأداء والتنظيف التلقائي (PostgreSQL Engine Tuning)

```ini
# postgresql.conf (Production Recommendations for 4 vCPU, 16GB RAM instance)
shared_buffers = 4GB                     # 25% of total RAM
effective_cache_size = 12GB               # 75% of total RAM
maintenance_work_mem = 1GB
work_mem = 32MB
min_wal_size = 1GB
max_wal_size = 8GB
checkpoint_completion_target = 0.9
default_statistics_target = 100
random_page_cost = 1.1                   # For SSD / NVMe cloud storage

# Aggressive Autovacuum for High-Throughput Clinical Tables
autovacuum = on
autovacuum_vacuum_scale_factor = 0.05    # Trigger vacuum when 5% rows change
autovacuum_analyze_scale_factor = 0.02   # Trigger analyze when 2% rows change
autovacuum_vacuum_cost_limit = 2000

# Query Deadlock & Timeout Protection
statement_timeout = 3000                 # 3 seconds max
idle_in_transaction_session_timeout = 5000 # 5 seconds max
lock_timeout = 2000                      # 2 seconds max
```

---

## 5. خطة التعافي من الكوارث والنسخ الاحتياطي (DR & Backup Runbook)

### أ. أهداف استمرارية الأعمال (RPO & RTO):
- **الهدف الزمني لنقطة الاستعادة (RPO)**: أقل من **5 دقائق** عبر أرشفة سجلات الكتابة المسبقة المتواصلة (Continuous WAL Archiving).
- **الهدف الزمني لاستعادة الخدمة (RTO)**: أقل من **15 دقيقة** عبر التبديل التلقائي في بيئة التوفر المتعدد (Multi-AZ Failover).

### ب. سياسة إدارة النسخ الاحتياطي:
1. **النسخ المتواصل بنظام النقطة الزمنية (Point-in-Time Recovery - PITR)**:
   - الاحتفاظ بالأرشيف لمدة **35 يوماً** لتمكين الاستعادة إلى أي ثانية في حال حدوث خطأ تشغيلي أو تلاعب بيانات.
2. **النسخ الاحتياطي اليومي الكامل (Automated Snapshot)**:
   - يؤخذ في تمام الساعة **02:00 صباحاً بتوقيت القاهرة (UTC+2)** خلال فترات انخفاض النشاط السريري.
3. **تشفير النسخ الاحتياطية**:
   - تشفير متوافق مع معيار FIPS 140-2 باستخدام مفاتيح KMS التابعة للمؤسسة مع حظر الوصول العام.

### ج. إجراءات التحقق من سلامة النسخ (Monthly DR Drill SOP):
1. استعادة النسخة الاحتياطية في خادم معزول (Staging / Sandbox).
2. تنفيذ اختبار النزاهة العلائقية: `python tests/test_postgresql_regression_and_e2e_contracts.py`.
3. تنفيذ الفحص الجنائي لسلسلة التدقيق: `AuditLogChainService.verify_chain_integrity`.
4. قياس زمن الاستعادة وتوثيق النتيجة في السجل الرقابي.

---

## 6. إجراءات الحوكمة القانونية لسجلات التدقيق (Law 151/2020 Forensic Audit SOP)

استيفاءً للمادة 12 من القانون المصري رقم 151 لسنة 2020:
1. **منع التعديل نهائياً (Immutability)**:
   - الزناد `trg_audit_logs_immutable` يمنع بصورة غير قابلة للتجاوز أي أمر `UPDATE` أو `DELETE` حتى من قبل مسؤولي النظام (Super Admins).
2. **الفحص الدوري الآلي لسلسلة التجزئة المشفرة**:
   - جدولة وظيفة سحابية (Cloud Function / Cron Job) تعمل كل 6 ساعات لتنفيذ:
     ```python
     from backend.database.monitoring import DatabaseMonitoringService
     # Runs automated scan across all clinics
     report = DatabaseMonitoringService.verify_statutory_audit_integrity(session)
     if not report["chain_intact"]:
         trigger_urgent_security_alert(report["forensic_error"])
     ```
3. **فترة الاحتفاظ القانونية (Retention Period)**:
   - حفظ سجلات التدقيق لمدة لا تقل عن **5 سنوات ميلادية** مع نقل السجلات القديمة تلقائياً إلى خزانة الأرشيف البارد (Cold Vault Storage) المشفرة دون كسر سلسلة التجزئة.

---

## 7. فئات التسعير والحجم السحابي (Cloud Sizing & Cost Governance)

| المرحلة التشغيلية | مواصفات الخادم السحابي المقترح | التكلفة التقديرية شهرياً | سعة التخزين والاتصالات |
| :--- | :--- | :--- | :--- |
| **التجربة السريرية الأولية (Pilot / Staging)** | `db.t4g.small` (2 vCPU, 2GB RAM) | $30 - $55 / شهر | 50GB SSD (gp3), 50 Client Connections |
| **الإنتاج الإقليمي (Production Scale)** | `db.r6g.large` Multi-AZ (2 vCPU, 16GB RAM) | $180 - $260 / شهر | 250GB SSD (Provisioned IOPS 3000), 200 Connections |
| **التوسع القومي (National Enterprise)** | Aurora Serverless v2 (Auto-scaling 2-16 ACU) | $350 - $700 / شهر | Multi-AZ + Read Replicas, 1000+ Connections |
