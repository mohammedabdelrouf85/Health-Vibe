# إدارة ترحيل قواعد البيانات بأمان — معمارية Alembic وحوكمة التعديلات السلسة
**Safe Database Migrations Architecture (Alembic) — Zero-Patient-Data-Loss Invariant & Schema Evolution**

---

## 1. الملخص التنفيذي والأهداف الهندسية (Executive Summary)

تمثل إدارة ترحيل قواعد البيانات (Database Migrations) الركيزة الأساسية لاستمرارية الخدمات السريرية وتحديث الأنظمة الموزعة دون توقف (Zero-Downtime Schema Evolution). يوثق هذا الدليل المعمارية الهندسية المتكاملة لمنظومة **Alembic** المدمجة مع **SQLAlchemy 2.0** في منصة **Health Vibe AI** في مصر، مع ضمان الحفاظ المطلق على بيانات المرضى والسجلات الطبية التاريخية.

### المبادئ الهندسية الصارمة:
1. **ثبات بيانات المرضى وعدم الفقدان (Zero-Patient-Data-Loss Invariant):** يُحظر حظراً باتاً تنفيذ أي تعديل يؤدي إلى حذف أعمدة تحتوي على بيانات أو تقليص عدد صفوف الجداول السريرية (`patients`, `assessments`, `reviews`, `reports`, `appointments`).
2. **التعديلات غير المعطلة والتوافقية الثنائية (Non-Destructive & Backward-Compatible Alterations):** إضافة الأعمدة الجديدة دائماً بقيم افتراضية آمنة (Server Defaults) أو قبول القيم الفارغة المؤقتة (Nullable) لدعم استراتيجيات النشر التدريجي (Blue/Green Deployments).
3. **الامتثال للقانون المصري رقم 151 لسنة 2020 ومعايير HIPAA:**
   - الحفاظ على سلاسل سجلات التدقيق الجنائي غير القابلة للتلاعب (`audit_logs`).
   - تشفير خزائن البيانات الطبية الحساسة وعدم تسريب أي استعلامات أو بيانات شخصية (Zero-PHI) في سجلات الترحيل.
4. **إمكانية التراجع الكامل والإلغاء الآمن (Full Rollback Reversibility):** كل ملف هجرة برمجي (`upgrade`) يقابله إجراء تراجع دقيق ومعكوس هندسياً (`downgrade`).

---

## 2. معمارية تدفق الترحيل والتحقق التلقائي (Migration Lifecycle Architecture)

```mermaid
sequenceDiagram
    autonumber
    actor DevOps as مهندس النظم / خط CI/CD
    participant CLI as scripts/migrate.py
    participant Mgr as MigrationManager (Python)
    participant Alembic as محرك Alembic (env.py)
    participant DB as قاعدة البيانات PostgreSQL 15+

    DevOps->>CLI: python scripts/migrate.py upgrade --rev head
    CLI->>Mgr: upgrade(revision="head", verify_data_loss=True)
    activate Mgr
    Mgr->>DB: التقاط لقطة لعدد صفوف الجداول السريرية (Pre-migration Counts)
    Mgr->>Alembic: تنفيذ الترحيلات التراكمية داخل Transaction
    activate Alembic
    Alembic->>DB: تطبيق DDL (إنشاء جداول / إضافة أعمدة / تحديث الفهارس)
    Alembic->>DB: تحديث جدول alembic_version
    Alembic-->>Mgr: اكتمال أوامر الترحيل بنجاح
    deactivate Alembic
    Mgr->>DB: استعلام عدد صفوف الجداول بعد الترحيل (Post-migration Counts)
    alt تم الحفاظ على كافة صفوف المرضى (Post >= Pre)
        Mgr-->>CLI: نجاح الترحيل مع اعتماد التحديث
        CLI-->>DevOps: 200 OK: Current Revision: 0003_patient_preservation
    else حدث انخفاض في عدد الصفوف (Data Loss Detected)
        Mgr-->>Mgr: إطلاق استثناء ZeroDataLossViolation وتفعيل التراجع الفوري
        Mgr-->>CLI: خطأ حرج: تم إلغاء الترحيل لحماية بيانات المرضى
        CLI-->>DevOps: 500 Failure: Pre-migration data loss tripwire triggered
    end
    deactivate Mgr
```

---

## 3. شجرة مراجعات الترحيل (Migration Revisions Tree)

تتبع منظومة الترحيل تسلسلاً خطياً صارماً (Linear DAG) يضمن عدم وجود أي تشعبات غير متزامنة (No Branch Divergence):

```
[Base: Empty DB]
       │
       ▼
[0001_initial_schema] ➔ إنشاء الجداول التسعة الرئيسية، فهارس العزل، وقيود الفحص الفسيولوجية
       │
       ▼
[0002_security_rls]   ➔ تفعيل أمان مستوى الصف (RLS) وسياسات عزل المستأجر وسجل الأمان
       │
       ▼
[0003_patient_preservation] (HEAD) ➔ التوسعة غير المعطلة لحقول المرضى والفرز بدون فقدان بيانات
```

### 3.1. مراجعة الأساس [0001_initial_managed_schema.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/migrations/alembic/versions/0001_initial_managed_schema.py)
- **معرف المراجعة:** `0001_initial_schema`
- **المحتوى:**
  - إنشاء الكيانات التسعة: `clinics`, `users`, `doctors`, `patients`, `assessments`, `reviews`, `reports`, `appointments`, `audit_logs`.
  - قيود الفحص الفسيولوجية لحماية سلامة المرضى:
    - تشبع الأكسجين: `chk_assessments_spo2` (50% إلى 100%).
    - درجة الحرارة: `chk_assessments_temp` (34.0°C إلى 43.0°C).
    - معدل التنفس: `chk_assessments_respiratory_rate` (6 إلى 60 نفس/دقيقة).
    - النبض: `chk_assessments_heart_rate` (30 إلى 250 نبضة/دقيقة).
  - الفهارس المركبة لتسريع طابور الفرز: `idx_assessments_queue` على الأعمدة `(clinic_id, status, created_at)`.

### 3.2. مراجعة أمان مستوى الصف [0002_security_rls_and_isolation.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/migrations/alembic/versions/0002_security_rls_and_isolation.py)
- **معرف المراجعة:** `0002_security_rls`
- **المحتوى:**
  - إنشاء جدول `security_migration_ledger` لتوثيق تفعيل سياسات الأمان.
  - إجبار تفعيل RLS على جداول المرضى والتقييمات والمواعيد والتقارير.
  - توثيق سياسة `tenant_clinic_isolation_policy` لضمان عدم تسريب البيانات بين العيادات.

### 3.3. مراجعة التوسعة الآمنة [0003_patient_data_preservation_and_alterations.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/migrations/alembic/versions/0003_patient_data_preservation_and_alterations.py)
- **معرف المراجعة:** `0003_patient_preservation`
- **المحتوى:**
  - استخدام تقنية `batch_alter_table` للتوافق مع المحركات المختلفة وضمان عدم قفل الجداول طويلاً.
  - إضافة `patients.blood_group_verified` (Boolean بقيمة افتراضية `0`).
  - إضافة `patients.national_id_hash` (String(64) لدعم البحث المشفر دون الكشف عن الرقم القومي).
  - إضافة `assessments.triage_protocol_version` (String(32) بقيمة افتراضية `'v2.4-egypt'`).
  - إضافة `audit_logs.client_ip_hash` لتتبع أمان الشبكات.

---

## 4. محرك إدارة الترحيل البرمجي [backend/database/migration_manager.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/migration_manager.py)

يوفر كلاس `MigrationManager` واجهة برمجية متكاملة للتحكم في عمليات الترحيل:
- `get_current_revision(connection)`: استعلام الإصدار المطبق حالياً في قاعدة البيانات.
- `get_head_revision()`: استعلام أحدث إصدار متاح في مستودع الكود.
- `get_history()`: استرجاع شجرة الترحيل الكاملة بتسلسلها الزمني.
- `upgrade(revision, connection, verify_data_loss)`: ترقية المخطط مع أخذ لقطة إحصائية ومقارنة أعداد المرضى قبل وبعد التحديث.
- `downgrade(revision, connection)`: الرجوع الآمن لإصدار سابق أو لقاعدة خالية (`base`).
- `generate_dry_run_sql(start_rev, target_rev)`: توليد كود SQL DDL الثابت قبل التنفيذ للمراجعة بواسطة مسؤولي قواعد البيانات (DBA Review).

---

## 5. أداة سطر الأوامر التشغيلية [scripts/migrate.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/migrate.py)

أداة CLI مصممة للاستخدام في خطوط النشر الآلي وتدعم الأوامر التالية:

```bash
# استعراض شجرة المراجعات التاريخية
python scripts/migrate.py history

# التحقق من مطابقة قاعدة البيانات للإصدار الأخير (Head)
python scripts/migrate.py check

# توليد نص SQL DDL للمعاينة الجافة دون تعديل قاعدة البيانات
python scripts/migrate.py dry-run --start base --target head

# تطبيق الترحيلات إلى أحدث إصدار
python scripts/migrate.py upgrade --rev head

# الرجوع إلى مراجعة سابقة
python scripts/migrate.py downgrade --rev 0002_security_rls
```

---

## 6. مصفوفة تشغيل الاختبارات الهندسية (Test Runbook)

تم تسجيل الأمر المباشر في `package.json`:
```bash
npm run test:db-migrations
```

أو تشغيله مباشرة عبر بايثون:
```bash
python tests/test_database_migrations_alembic_engineering.py
```

### نتائج التحقق الكاملة (7/7 بنجاح 100%):
```text
==================================================================
🔄 HEALTH VIBE AI: DATABASE MIGRATIONS (ALEMBIC) ENGINEERING SUITE
   Automated Schema Evolution, Zero-Patient-Data-Loss & Rollbacks
==================================================================

▶ TEST 1: Alembic Configuration & Environment File Integrity
  ✓ alembic.ini, env.py, and Base.metadata correctly bound.

▶ TEST 2: Migration Revision DAG & Version Hierarchy
  ✓ Clean linear migration DAG verified: 0001 -> 0002 -> 0003 (Head).

▶ TEST 3: Baseline Schema Upgrade (0001_initial_schema)
  ✓ Revision 0001 executed: All 9 tables and clinical indexes created.

▶ TEST 4: Security RLS & Tenant Ledger Upgrade (0002_security_rls)
  ✓ Revision 0002 executed: Security migration ledger and RLS recorded.

▶ TEST 5: Zero-Patient-Data-Loss Non-Destructive Alteration (0003)
  ✓ Non-destructive evolution verified: Pre-existing patient rows 100% intact.

▶ TEST 6: Rollback & Reversibility Verification (Downgrade)
  ✓ Full bidirectional rollback lifecycle verified: head -> base -> head.

▶ TEST 7: MigrationManager API, Dry-Run SQL & Safeguards
  ✓ Dry-run SQL and Zero-Data-Loss tripwire exception confirmed.

==================================================================
🎉 ALL 7 DATABASE MIGRATIONS (ALEMBIC) TESTS PASSED (100%)
==================================================================
```

---

## 7. مراجع الملفات والأكواد المنفذة (Code References)

- إعدادات Alembic الرئيسية: [alembic.ini](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/alembic.ini)
- بيئة تنفيذ الترحيل وقواعد الاتصال: [migrations/alembic/env.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/migrations/alembic/env.py)
- قالب إنشاء المراجعات: [migrations/alembic/script.py.mako](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/migrations/alembic/script.py.mako)
- مراجعة الأساس 0001: [0001_initial_managed_schema.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/migrations/alembic/versions/0001_initial_managed_schema.py)
- مراجعة الأمان وعزل المستأجر 0002: [0002_security_rls_and_isolation.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/migrations/alembic/versions/0002_security_rls_and_isolation.py)
- مراجعة الحفاظ على البيانات والتعديل الآمن 0003: [0003_patient_data_preservation_and_alterations.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/migrations/alembic/versions/0003_patient_data_preservation_and_alterations.py)
- محرك إدارة الترحيل البرمجي: [backend/database/migration_manager.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/migration_manager.py)
- أداة سطر الأوامر: [scripts/migrate.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/migrate.py)
- جناح الاختبارات الهندسية: [test_database_migrations_alembic_engineering.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_database_migrations_alembic_engineering.py)
- نماذج SQLAlchemy 2.0 ORM: [backend/database/models.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/models.py)
- متطلبات الحزم: [backend/fastapi_service/requirements.txt](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/requirements.txt)
- ملف تكوين المشروع: [package.json](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/package.json)
