# دليل اختبارات التحقق وضمان عدم حدوث أعطال تراجعية لترحيل قواعد البيانات (Alembic Migrations Regression & Integration Guide)

> **النظام:** منصة Health Vibe AI — الفحص السريري الذكي للأمراض الصدرية  
> **المعيار الهندسي:** SQLAlchemy 2.0 / Alembic Migration Engine / Zero-Patient-Data-Loss  
> **الامتثال التشريعي والتنظيمي:**  
> - قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 (المادتان 12 و14 - عدم فقدان السجلات وسلسلة تدقيق التدخلات).  
> - المعيار الأمني الفيدرالي الأمريكي HIPAA Security Rule § 164.312(c)(1) (سلامة البيانات السريرية وسجلات المتابعة).

---

## 1. النظرة العامة والأهداف الهندسية (Executive Summary)

تعتبر عمليات تعديل وترحيل هياكل قواعد البيانات (Database Migrations) في المنظومات الطبية الفائقة الحساسية من أخطر العمليات الهندسية، حيث إن أي خطأ غير محسوب في تعديل الأعمدة أو المفاتيح الخارجية قد يؤدي إلى فقدان بيانات المرضى، أو توقف الخدمة (Downtime)، أو كسر العقود السريرية (Relational Contracts).

تم بناء حزمة اختبارات التحقق وضمان عدم حدوث أعطال تراجعية (**Regression & Integration Verification Suite**) وفق استراتيجية تضمن:
1. **الضمان الحتمي لعدم فقدان أي سجل مريض (Zero Patient Data Loss Guarantee):** عبر التحقق الآلي من تطابق أعداد السجلات ومحتويات الحقول قبل وبعد كل ترحيل.
2. **اختبار دورة الحياة الكاملة (Bidirectional Lifecycle & Rollback):** التحقق من قدرة النظام على الترقية والرجوع وإعادة الترقية (Head -> Base -> Head) دون أدنى تلف هيكلي.
3. **استمرارية عقود التكامل والقيود الفسيولوجية (Physiological Constraints & FK Contracts):** بقاء قيود النطاقات الطبية للمؤشرات الحيوية (SpO2, Heart Rate, Respiration) وقيود الحذف والتقييد (`ON DELETE RESTRICT` و`CASCADE`).
4. **التوافقية الأمامية والخلفية بدون توقف (Zero-Downtime Blue/Green Compatibility):** تمكين الخدمات القديمة (Legacy Services) من قراءة وكتابة البيانات في الهيكل الجديد دون أخطاء `NOT NULL` أو انهيار للعمليات.
5. **كشف انحراف الهيكل والتطابق الكامل مع نماذج ORM (Schema Drift Detection & 100% ORM Parity):** مطابقة جميع نماذج SQLAlchemy 2.0 التسعة مع الجداول المنفذة في قاعدة البيانات.
6. **سلسلة التدقيق الجنائي غير القابلة للتلاعب (Law 151/2020 Cryptographic Audit Chain):** تسجيل كل عملية ترحيل ضمن سلسلة SHA-256 متصلة تبدأ من جذر الابتداء (`GENESIS_HASH`).

---

## 2. مصفوفة اختبارات التحقق الشاملة (8/8 Test Matrix)

تم تنفيذ وتمرير كافة الاختبارات بنسبة **100%** ضمن الملف:  
[`tests/test_database_migrations_regression_and_integration.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_database_migrations_regression_and_integration.py)

| رقم الاختبار | اسم الاختبار | الهدف والتحقق | النتيجة |
|---|---|---|:---:|
| **01** | `test_01_full_lifecycle_upgrade_downgrade_reupgrade` | اختبار دورة الترحيل الكاملة من الأساس حتى Head ثم الرجوع التام إلى Base ثم إعادة الترقية إلى Head. | **PASS (100%)** |
| **02** | `test_02_zero_patient_data_loss_under_heavy_workload` | حقن 20 مريضاً و60 تقييماً سريرياً والتحقق من بقاء السجلات سليمة دون فقدان ذرة بيانات واحدة أثناء ترحيل 0003. | **PASS (100%)** |
| **03** | `test_03_foreign_key_and_cascade_constraints_under_migrated_schema` | اختبار قيود التكامل العلائقي: منع حذف العيادة إذا كان بها مرضى (`RESTRICT`)، وحذف التقييمات تلقائياً عند حذف المريض (`CASCADE`). | **PASS (100%)** |
| **04** | `test_04_physiological_check_constraints_persistence_after_migrations` | رفض قاعدة البيانات إدخال قياسات حيوية غير طبيعية (مثل SpO2 > 100% أو حرارة < 34°C أو تنفس > 60). | **PASS (100%)** |
| **05** | `test_05_forward_and_backward_compatibility_simulation_zero_downtime` | محاكاة كتابة خدمات v1 القديمة على مخطط v3 الجديد والتأكد من القيم الافتراضية وعدم حدوث انهيار. | **PASS (100%)** |
| **06** | `test_06_idempotency_of_migration_execution` | استدعاء أمر الترقية `upgrade('head')` عدة مرات متتالية والتأكد من أمان وثبات العملية (Idempotency). | **PASS (100%)** |
| **07** | `test_07_schema_drift_detection_and_orm_parity` | فحص آلي لجميع أعمدة وجداول نماذج SQLAlchemy التسعة ومطابقتها التامة مع قاعدة البيانات. | **PASS (100%)** |
| **08** | `test_08_tamper_evident_audit_chain_continuity` | تدقيق السلسلة التشفيرية لسجلات الترحيل والتأكد من تطابق الهاش المتصل وفق القانون المصري 151/2020. | **PASS (100%)** |

---

## 3. تفاصيل آليات الحماية ومنع الانحدار (Architecture & Guards)

### 3.1. صمام الأمان لمنع فقدان البيانات (`ZeroDataLossViolation`)
يقوم المكون [`backend/database/migration_manager.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/migration_manager.py) قبل تنفيذ أي ترحيل بالتقاط لقطة فورية (Pre-migration Snapshot) لعدد السجلات في كافة الجداول، ويعيد حسابها فور الانتهاء:
```python
if verify_data_loss:
    pre_counts = self.snapshot_table_row_counts(connection)
    # تنفيذ خطوات الترحيل الهيكلي
    post_counts = self.snapshot_table_row_counts(connection)
    for table, pre_val in pre_counts.items():
        post_val = post_counts.get(table, 0)
        if post_val < pre_val:
            raise ZeroDataLossViolation(
                f"Data loss detected in table '{table}': {pre_val} -> {post_val}"
            )
```

### 3.2. درع العمليات التخريبية (`DestructiveDDLBlockedError`)
يمنع المكون [`backend/database/migration_security.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/migration_security.py) تنفيذ أي استعلام يحتوي على:
- `DROP TABLE`
- `TRUNCATE TABLE`
- `DROP COLUMN` على الجداول السريرية الأساسية (`patients`, `assessments`, `reviews`, `reports`, `audit_logs`).
ولا يمكن تجاوز هذا الدرع إلا بواسطة رمز طوارئ تشفيري صالح زمني وموقع عبر HMAC-SHA256 (`Emergency Override Token`).

### 3.3. التوافق العكسي والأمامي للنشر بدون توقف (Zero-Downtime Rollouts)
عند إضافة أي أعمدة جديدة (كما حدث في مراجعة `0003_patient_preservation`):
- الأعمدة الإلزامية الجديدة تُزود بقيم افتراضية على مستوى الخادم (`server_default='0'`, `server_default='v2.4-egypt'`).
- الأعمدة غير الإلزامية تُعرّف كـ `nullable=True`.
- هذا يسمح لنسخ التطبيق القديمة (Blue) بالعمل جنباً إلى جنب مع النسخ المحدثة (Green) خلال مرحلة التبديل التدريجي (Canary Deployment).

---

## 4. مطابقة نماذج ORM مع الهيكل المُرَحَّل (100% Parity)

تم توحيد نماذج SQLAlchemy 2.0 في [`backend/database/models.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/models.py) مع مراجعات Alembic لتشمل كافة الجداول التسعة:
1. **`clinics`**: مفتاح المستأجر، الاسم بالعربية والإنجليزية، المحافظة، وحالة التفعيل.
2. **`users`**: الهوية الطبية، البريد، الرمز السري المشفر، الدور السريري، والتحقق الثنائي (MFA).
3. **`doctors`**: رقم قيد النقابة (`syndicate_license_number`)، التخصص، والرسوم بالجنيه المصري.
4. **`patients`**: خزنة الرقم القومي المشفرة (`encrypted_national_id_vault`)، هاش البحث، والحالات المزمنة المشفرة.
5. **`assessments`**: مؤشرات التنفس الحيوية (SpO2, Respiratory Rate, Heart Rate)، الخزنة السريرية المشفرة، والقواعد المفعلة.
6. **`reviews`**: التشخيص المعتمد، الخطة العلاجية، والوصفات الطبية.
7. **`reports`**: كود التحقق QR، التوقيع الرقمي المعتمد، ورقم المرجع الطبي الفريد.
8. **`appointments`**: المواعيد الطبية، نوع الكشف، ورابط عيادة الطب الاتصالي المشفر (E2EE WebRTC).
9. **`audit_logs`**: السجل غير القابل للتلاعب المشفر بنظام الهاش التراكمي (Law 151/2020 Hash Chaining).

---

## 5. دليل التشغيل وأوامر التحقق في بيئات العمل (Operational Commands)

### 5.1. تشغيل حزمة اختبارات عدم الانحدار
```bash
python tests/test_database_migrations_regression_and_integration.py
```
*مخرجات متوقعة:*
```text
Ran 8 tests in 0.563s
OK
🎉 ALL 8 DATABASE MIGRATIONS REGRESSION & INTEGRATION TESTS PASSED (100%)
```

### 5.2. تشغيل حزمة المعايير الهندسية لـ Alembic
```bash
python tests/test_database_migrations_alembic_engineering.py
```

### 5.3. تشغيل حزمة الأمان والتشفير والعزل
```bash
python tests/test_database_migrations_security_and_isolation.py
```

### 5.4. تطبيق الترحيل الآمن عبر سكريبت الصيانة
```bash
python scripts/migrate.py --dry-run
python scripts/migrate.py --direction upgrade --revision head --verify-loss
```

---

## 6. خطة الاستجابة لحالات الطوارئ والتراجع السريع (Rollback Protocol)

في حال حدوث أي خلل أثناء الترقية في بيئة الإنتاج:
1. **التراجع التلقائي:** يتم تفعيل التراجع الفوري بمجرد التقاط خطأ في مطابقة عدد السجلات:
   ```bash
   python scripts/migrate.py --direction downgrade --revision 0002_security_rls
   ```
2. **فحص سلامة سلسلة التدقيق:** التحقق من عدم انقطاع السلسلة التشفيرية بواسطة دالة `AuditLogChainService.verify_chain_integrity`.
3. **التوثيق السحابي:** تُسجل كل محاولة تراجع كحدث أمني مصنف مع الهاش ورقم المراجعة المنفذة.
