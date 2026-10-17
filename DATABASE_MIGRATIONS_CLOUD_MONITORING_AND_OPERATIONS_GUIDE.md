# دليل التشغيل والمراقبة السحابية لترحيل قواعد البيانات (Alembic Database Migrations)
## Health Vibe AI - Cloud Telemetry, Safety Governance & SRE Operations Guide

> **الامتثال التشريعي والتنظيمي**:
> - **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** (المادتان 12 و 14 - سلامة البيانات الجنائية، وسجلات التدقيق المشفرة، وضمان عدم فقدان بيانات المرضى).
> - **معيار أمان البيانات الصحية الأمريكي HIPAA Security Rule § 164.312** (ضوابط النزاهة التقنية، تشفير النقل الصارم TLS/SSL، والحماية الصفرية للبيانات الصحية الحساسة Zero-PHI).

---

## 1. نظرة عامة على البنية الهندسية ودورة حياة الترحيل (Architecture & Safe Lifecycle)

يوفر محرك ترحيل قواعد البيانات في **Health Vibe AI** بيئة مؤتمتة، محكمة أمنياً، وموجهة بالكامل نحو **انعدام فقدان بيانات المرضى (Zero-Patient-Data-Loss)**. يعتمد المحرك على تكامل تقني متقدم بين **Alembic**، و**SQLAlchemy 2.0**، وواجهات **FastAPI REST API**، ونظام قياس متوافق مع **Prometheus & Cloud Observability**.

```mermaid
flowchart TD
    subgraph CI_CD [بوابة النشر السحابية CI/CD]
        CodePush[دفع الكود الجديد / Git Push] --> DryRunStep[توليد أوامر الترحيل الجافة Dry-Run]
        DryRunStep --> SecurityGuard[درع الأمان MigrationSecurityGuard]
        SecurityGuard -->|اكتشاف أوامر تخريبية| BlockDDL[حظر الترحيل 400 Bad Request]
        SecurityGuard -->|سليم وغير تخريبي| PreSnapshot[أخذ لقطة سريعة لعدد سجلات المرضى Pre-Snapshot]
    end

    subgraph Execution [تنفيذ الترحيل المحمي]
        PreSnapshot --> AlembicExec[تنفيذ Alembic Migration داخل معاملة آمنة]
        AlembicExec --> PostSnapshot[أخذ لقطة لاحقة لعدد السجلات Post-Snapshot]
        PostSnapshot --> LossCheck{هل نقص أي سجل سريري؟}
        LossCheck -->|نعم: نقص سجلات| Rollback[دحرجة فورية Rollback + إشعار P1_CRITICAL]
        LossCheck -->|لا: تطابق كامل| AuditEntry[تدوين سجل جنائي مشفر SHA-256 Law 151]
    end

    subgraph Observability [المراقبة والرصد السحابي]
        AuditEntry --> TelemetryService[محرك القياس MigrationTelemetryService]
        TelemetryService --> PromMetrics["تصدير مقاييس Prometheus (GET /metrics)"]
        TelemetryService --> CloudHealth["مسبار الجاهزية السحابي (GET /cloud-health)"]
        PromMetrics --> AlertManager[نظام الإنذار المبكر Prometheus Alertmanager]
    end
```

---

## 2. مصفوفة الإعدادات والمتغيرات البيئية (Environment Configuration Matrix)

يتم تحميل وضبط المحرك ديناميكياً عبر الصنف البرمجي [`MigrationConfig`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/migration_config.py):

| المتغير البيئي (Environment Variable) | القيمة الافتراضية | البيئة المستهدفة | الوصف والهدف التشغيلي |
| :--- | :--- | :--- | :--- |
| `MIGRATION_ENV` | `development` | جميع البيئات | تحديد نمط التشغيل (`production`, `staging`, `development`). |
| `DATABASE_URL` | *محلي* | جميع البيئات | مسار الاتصال بقاعدة البيانات مع حجب تلقائي لكلمات المرور في السجلات (`:****@`). |
| `MIGRATION_ZERO_DATA_LOSS_ENFORCED` | `true` | الإنتاج والتطوير | فرض الحظر الفوري لأي عملية ترحيل ينتج عنها نقصان عدد السجلات السريرية. |
| `MIGRATION_LOCK_TIMEOUT_SECONDS` | `10` ثوانٍ | الإنتاج والمسارح | الحد الأقصى المسموح لانتظار أقفال الجداول الحصرية (`exclusive lock`) منعاً لتعطيل استجابة العيادات. |
| `MIGRATION_STATEMENT_TIMEOUT_SECONDS` | `30` ثانية | الإنتاج والمسارح | مهلة إلغاء أوامر DDL تلقائياً في حال استغرقت وقتاً طويلاً. |
| `MIGRATION_SSL_REQUIRE_PRODUCTION` | `true` | بيئات الإنتاج | إلزام استخدام تشفير النقل `sslmode=require` أو `verify-full` لحماية بيانات المرضى. |
| `MIGRATION_TELEMETRY_ENABLED` | `true` | جميع البيئات | تفعيل جامع المقاييس في الذاكرة وتوليد تنسيق Prometheus v0.0.4. |
| `MIGRATION_AUDIT_LOGS_ENABLED` | `true` | جميع البيئات | تفعيل سلسلة التجزئة المشفرة لسجلات التدقيق وفقاً للقانون 151/2020. |
| `MIGRATION_EMERGENCY_OVERRIDE_ENABLED` | `false` | بيئات الإنتاج | حظر التجاوز الطارئ للأوامر التخريبية إلا بتمرير رمز توثيق زمني مشفر. |

---

## 3. نقاط نهاية المراقبة والرصد السحابي (REST & Telemetry Endpoints)

تتيح خدمة FastAPI الموثقة في [`migrations.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/routers/migrations.py) النقاط التالية:

### 3.1. مقاييس Prometheus السحابية (`GET /api/v1/migrations/metrics`)
* **التنسيق الافتراضي**: `text/plain; version=0.0.4; charset=utf-8` (Prometheus Exposition Format).
* **التنسيق البديل**: `GET /api/v1/migrations/metrics?format=json` لاسترجاع كائن JSON منظم للوحة تحكم Grafana أو الواجهات الإدارية.
* **المؤشرات المصدرة**:
  * `alembic_migration_execution_total{environment="...", status="success|failure"}`: عداد الترحيلات المنفذة مصنفة بالحالة.
  * `alembic_migration_zero_data_loss_violations_total{table="..."}`: عداد محاولات خرق مبدأ عدم فقدان البيانات مفصلاً باسم الجدول.
  * `alembic_destructive_ddl_attempts_total{operation="..."}`: عداد محاولات الأوامر التخريبية المحظورة (`DROP TABLE`, `TRUNCATE`).
  * `alembic_migration_lock_timeouts_total`: عداد تجاوز مهلة انتظار الأقفال.
  * `alembic_audit_chain_intact`: مؤشر سلامة سلسلة سجلات التدقيق الجنائية (1 = سليمة، 0 = منكسرة أو معدلة).
  * `alembic_schema_drift_detected`: مؤشر انحراف الهيكل بين نماذج ORM وقاعدة البيانات الفعلية (1 = انحراف، 0 = متطابق).
  * `alembic_clinical_records_count{table="..."}`: عدد السجلات المحفوظة في كل جدول سريري (مثل `patients`, `clinics`, `assessments`).
  * `alembic_migration_last_duration_seconds{revision="..."}`: مدة تنفيذ أحدث ترحيل بالثواني.

### 3.2. مسبار الجاهزية والحياة السحابي (`GET /api/v1/migrations/cloud-health`)
* **الهدف**: مسبار فحص دوري (Kubernetes Liveness & Readiness Probe) ومراقبي Google Cloud Monitoring و AWS Route53.
* **نموذج الاستجابة (Status 200 OK)**:
```json
{
  "status": "UP",
  "health_timestamp": "2026-10-18T00:15:00.000000+00:00",
  "environment": "production",
  "current_revision": "0003_patient_preservation",
  "is_head_synchronized": true,
  "checks": {
    "audit_ledger_integrity": "PASS",
    "patient_data_preservation": "PASS",
    "schema_synchronization": "PASS",
    "database_connectivity": "CONNECTED"
  },
  "metrics": {
    "total_executions": 3,
    "failed_executions": 0,
    "destructive_ddl_attempts": 0
  }
}
```

### 3.3. استعراض الإعدادات المقنعة (`GET /api/v1/migrations/config`)
* مخصص لمهندسي الموثوقية (SRE) ومدراء النظام لفحص المعايير النشطة، مع حجب كامل لكلمات المرور والرموز السرية.

---

## 4. قواعد الإنذار المبكر في السحابة (Prometheus Alertmanager Rules)

الملف المسجل في [`deployments/database-migrations-alert-rules.yaml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/deployments/database-migrations-alert-rules.yaml) يتضمن القواعد الحرجة التالية:

| اسم الإنذار (Alert Name) | درجة الخطورة | شرط التفعيل (PromQL Expression) | الوصف والإجراء التشغيلي الفوري |
| :--- | :--- | :--- | :--- |
| **`AlembicMigrationDataLossViolation`** | `P1_CRITICAL` | `increase(alembic_migration_zero_data_loss_violations_total[5m]) > 0` | **خرق أمان حرج**: نقصان بيانات المرضى أثناء الترحيل. يتم إيقاف الترحيل ودحرجته فوراً وإرسال إشعار فوري لمدير قواعد البيانات. |
| **`AlembicAuditChainBroken`** | `P1_CRITICAL` | `alembic_audit_chain_intact == 0` | **خرق قانوني للقانون 151**: انكسار سلسلة الهاش المشفرة لسجلات التدقيق، مما يشير إلى تلاعب يدوي خارج السجل. |
| **`AlembicDestructiveDDLBlocked`** | `P1_CRITICAL` | `increase(alembic_destructive_ddl_attempts_total[5m]) > 0` | اعتراض أمر تخريبي محظور (`DROP`, `TRUNCATE`) تم إيقافه بواسطة `MigrationSecurityGuard`. |
| **`AlembicMigrationExecutionFailed`** | `P1_CRITICAL` | `increase(alembic_migration_execution_total{status="failure"}[10m]) > 0` | فشل تنفيذ الترحيل في السحابة وإرجاع المعاملة إلى الحالة المستقرة السابقة. |
| **`AlembicMigrationLockTimeoutExceeded`** | `P2_HIGH` | `increase(alembic_migration_lock_timeouts_total[10m]) > 0` | تجاوز مهلة حيازة القفل الحصري للجدول (10 ثوانٍ)، وتفادي حجب استعلامات الأطباء والمرضى. |
| **`AlembicSchemaDriftDetected`** | `P2_HIGH` | `alembic_schema_drift_detected == 1` لمدة 5 دقائق | وجود اختلاف بين نماذج SQLAlchemy وقاعدة البيانات الحية يتطلب تدخلاً لمزامنة الترحيل. |
| **`AlembicMigrationDurationSpike`** | `P2_HIGH` | `alembic_migration_last_duration_seconds > 60` | استغراق الترحيل أكثر من دقيقة مما يهدد اتفاقيات مستوى الخدمة (SLA). |
| **`AlembicDatabaseUnsyncedPendingMigrations`** | `P3_WARNING` | `alembic_migration_current_revision{is_head="0"} == 1` لمدة 15 دقيقة | تأخر قاعدة بيانات الإنتاج عن أحدث مراجعة في الكود (Head). |

---

## 5. دليل التعامل مع الحوادث واستعادة البيانات (Incident Response & Disaster Recovery)

### سيناريو 1: خرق حماية البيانات الصفرية (Data Loss Violation)
1. **الاستجابة التلقائية**: يقوم المحرك تلقائياً بدحرجة المعاملة (`ROLLBACK`) وإعادة حالة الجداول إلى ما قبل بدء الترحيل، مع إطلاق استثناء `ZeroDataLossViolation` والرمز `409 Conflict`.
2. **التحقق الجنائي**:
   ```bash
   # فحص سجلات التدقيق الجنائية ومقارنة سلاسل التجزئة
   curl -X GET "https://api.healthvibe.internal/api/v1/migrations/audit-logs?limit=10" \
     -H "Authorization: Bearer <ADMIN_TOKEN>"
   ```
3. **فحص النزاهة الفورية**:
   ```bash
   curl -X POST "https://api.healthvibe.internal/api/v1/migrations/verify-integrity" \
     -H "Authorization: Bearer <ADMIN_TOKEN>"
   ```

### سيناريو 2: الأوامر التخريبية والحالات الاستثنائية الطارئة
* إذا دعت ضرورة قصوى ومعتمدة من اللجنة الطبية والتقنية لإجراء تعديل جذري على بنية جدول، لا يتم التعديل إلا عبر:
  1. إنشاء رمز تفويض طارئ صالح لمدة محدودة موقع بـ `HMAC-SHA256` باستخدام `MIGRATION_OVERRIDE_SECRET`.
  2. تضمين الرمز في طلب الترحيل:
     ```json
     {
       "target_revision": "0004_approved_rebuild",
       "direction": "upgrade",
       "verify_data_loss": true,
       "emergency_override_token": "HEALTHVIBE_EMERGENCY_OVERRIDE_TIMESTAMP_SIG"
     }
     ```

---

## 6. أوامر الاختبار والتحقق الشامل (Test Verification Commands)

تم دمج كافة اختبارات المراقبة السحابية والأمان ضمن نصوص `npm` المعتمدة:

```bash
# تشغيل اختبارات المراقبة والمقاييس السحابية وقواعد الإنذار
npm run test:db-migrations-cloud

# تشغيل اختبارات واجهة المستخدم التفاعلية والـ REST API
npm run test:db-migrations-ui

# تشغيل اختبارات التكامل ومنع الانحدار (Zero-Regression)
npm run test:db-migrations-regression

# تشغيل الفحص الأمني وعزل المستأجرين (RLS & Law 151)
npm run test:db-migrations-security

# تشغيل الفحص الهندسي للترقية والدحرجة (Alembic Engineering)
npm run test:db-migrations

# تشغيل كافة اختبارات منظومة الترحيل مجتمعة (100% Pass)
npm run test:db-migrations-all
```

---

## 7. الخاتمة والجاهزية التشغيلية

بإتمام هذه المرحلة، أصبحت منظومة الترحيل في **Health Vibe AI** مجهزة بأعلى معايير هندسة الموثوقية (SRE)، وحصانة كاملة تمنع فقدان بيانات المرضى، مع شفافية جنائية مطلقة متوافقة مع متطلبات **القانون 151 لسنة 2020** ومعايير السحابة الطبية الحديثة.
