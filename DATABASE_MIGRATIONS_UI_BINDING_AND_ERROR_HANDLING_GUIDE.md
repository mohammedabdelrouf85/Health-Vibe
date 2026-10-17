# دليل ربط واجهة المستخدم بـ API ترحيل قواعد البيانات ومعالجة حالات الخطأ والتحميل (Database Migrations UI Binding & Error Handling Guide)

> **النظام:** منصة Health Vibe AI — الفحص السريري الذكي للأمراض الصدرية  
> **المعيار الهندسي:** FastAPI REST Layer / Alembic Schema Engine / Universal Client SDK  
> **الامتثال التشريعي:**  
> - قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 (المادة 12 - النزاهة وحظر المساس بالبيانات وسلسلة التدقيق الجنائي).  
> - المعيار الأمني الأمريكي HIPAA Security Rule § 164.312(c)(1) (سلامة البيانات السريرية، التحكم في الوصول، وتنقية الـ PHI).

---

## 1. النظرة العامة والقيمة التشغيلية (Executive Summary)

تمثل لوحة تحكم ترحيل قواعد البيانات (**Database Migrations Management UI**) واجهة الإدارة السحابية الموثوقة لمهندسي المنصة ومسؤولي العيادات المعتمدين لمتابعة، ومعاينة، وتطبيق تحديثات مخطط البيانات دون الحاجة إلى تشغيل أوامر يدوية طرفية (CLI) في بيئات الإنتاج، مما يقضي تماماً على الأخطاء البشرية المحتملة ويحقق:
1. **الرؤية اللحظية لحالة التطابق (Live Schema Parity):** إظهار المراجعة النشطة حالياً (`current_revision`) ومقارنتها مع الهدف المعتمد في الأكواد (`head_revision`).
2. **المعاينة الآمنة المسبقة لأوامر SQL (Safe Dry-Run Preview):** توليد نص أوامر الـ DDL ومراجعتها بصرياً مع فحص آلي لحظر العمليات التخريبية (DROP / TRUNCATE) وتنقية أي معلومات تعريفية للمرضى (Zero-PHI).
3. **التطبيق الآمن مع صمام حظر فقدان البيانات (Zero-Patient-Data-Loss Execution):** مراقبة آلية لأعداد سجلات الجداول السريرية قبل وبعد التعديل، ودحرجة العملية فورياً (Rollback) في حال نقص أي سجل.
4. **سجل التدقيق الجنائي غير القابلة للتلاعب (Law 151/2020 Audit Ledger):** ربط كل عملية ترحيل بسلسلة تجزئة SHA-256 متصلة وتوثيق هوية المشغل وتوقيت التنفيذ.
5. **معالجة الأخطاء السريرية والترجمة العربية الدقيقة (Actionable Arabic Error Normalization):** رسائل واضحة وإجراءات استرداد بدلاً من رسائل الأخطاء التقنية المعقدة.

---

## 2. البنية البرمجية ونقاط نهاية الـ REST API

تم تدشين مسار متكامل لـ Alembic ضمن مسارات FastAPI في الملف:  
[`backend/fastapi_service/routers/migrations.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/routers/migrations.py)

| المسار | الطريقة | الصلاحية | الوظيفة والهدف |
|---|---|---|---|
| `/api/v1/migrations/status` | `GET` | `super_admin`, `clinic_admin` | استرجاع حالة المخطط اللحظية، مؤشر التطابق (`synced` / `pending_upgrades` / `divergent`)، ومحرك قاعدة البيانات. |
| `/api/v1/migrations/history` | `GET` | `super_admin`, `clinic_admin` | استعراض شجرة المراجعات الكاملة (Linear DAG) مرتبة زمنياً مع التوصيف التفصيلي ومؤشرات التطبيق. |
| `/api/v1/migrations/dry-run` | `POST` | `super_admin`, `clinic_admin` | توليد ومعاينة أوامر SQL دون المساس بقاعدة البيانات مع فحص استباقي للأوامر التخريبية وتنقية الـ PHI. |
| `/api/v1/migrations/execute` | `POST` | `super_admin`, `clinic_admin` | تنفيذ الترحيل مع فحص أعداد السجلات (`verify_data_loss=True`) وتوثيق السلسلة التشفيرية. |
| `/api/v1/migrations/audit-logs` | `GET` | `super_admin`, `clinic_admin` | استرجاع سجل التدقيق الجنائي المشفر لعمليات الترحيل والتحقق من عدم انقطاع سلسلة التجزئة (Law 151/2020). |
| `/api/v1/migrations/verify-integrity` | `POST` | `super_admin`, `clinic_admin` | فحص النزاهة الجنائية وكشف أي انحراف (Schema Drift) بين قاعدة البيانات الفعلية ونماذج SQLAlchemy 2.0 ORM. |

---

## 3. مكتبة العميل لإدارة دورة الحياة (Client SDK Architecture)

تم بناء مكتبة العميل في الملف:  
[`app/modules/core/database-migrations-client.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/database-migrations-client.js)

### 3.1. آلة الحالة الموجهة بالأحداث (State Machine & Events)
تدعم المكتبة الحالات التشغيلية التالية مع بث إشعارات لحظية لربط الواجهة:
```text
[IDLE] ──► [FETCHING_STATUS] ──► [IDLE]
   │
   ├──► [GENERATING_DRY_RUN] ──► [IDLE] (dryRunReady)
   │
   ├──► [EXECUTING_MIGRATION] ──► [SUCCESS] (migrationSuccess)
   │                     └──► [ERROR] (error)
   │
   └──► [VERIFYING_INTEGRITY] ──► [IDLE]
```

### 3.2. معالجة وتطبيع الأخطاء بالعربية (Arabic Error Normalization)
يتم تحويل كافة الاستجابات البرمجية وأكواد الـ HTTP إلى توجيهات مفهومة:
- **`ZERO_DATA_LOSS_VIOLATION` (HTTP 409):**  
  *"تنبيه حرج لحماية بيانات المرضى: تم رصد انخفاض في عدد السجلات الطبية أثناء محاولة الترحيل. تم إلغاء العملية فوراً ودحرجة التعديل دون فقدان أي بيانات."*
- **`DESTRUCTIVE_DDL_BLOCKED` (HTTP 400):**  
  *"محظور أمنياً: تم حظر عملية حذف أو تفريغ جداول سريرية (DROP / TRUNCATE). يتطلب تشغيل هذا الإجراء رمز تجاوز طوارئ مصدق تشفيرياً."*
- **`MIGRATIONS_ACCESS_FORBIDDEN` (HTTP 403):**  
  *"صلاحيات غير كافية: عمليات ترحيل وتعديل قواعد البيانات مقتصرة حصرياً على مدراء المنظومة المعتمدين بموجب القانون 151 لسنة 2020."*
- **`DRY_RUN_GENERATION_FAILED` (HTTP 400):**  
  *"فشل توليد أوامر محاكاة SQL. يرجى مراجعة إعدادات الاتصال وشجرة مراجعات Alembic."*

---

## 4. مكون الواجهة التفاعلي والتصميم الجمالي (UI Component & Aesthetics)

تم بناء مكون الواجهة التفاعلي في الملف:  
[`app/modules/core/database-migrations-ui.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/database-migrations-ui.js)  
مع أنماط التصميم المنسقة في:  
[`app/styles.css`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/styles.css)

### 4.1. تشريح مكونات اللوحة (Panel Anatomy)
1. **الترويسة ومؤشر النبض:**
   - عنوان بارز مع شارة الحالة الديناميكية: `متطابق بالكامل (Synced)` (أخضر)، `تحديثات معلقة` (أصفر مع نبض متحرك)، أو `انحراف في المخطط` (أحمر).
2. **بطاقات المقاييس الأربعة:**
   - **المراجعة النشطة حالياً:** الرمز الفريد للمراجعة المطبقة.
   - **مراجعة الهدف المعتمدة:** أحدث مراجعة في شجرة الأكواد (Head).
   - **صمام حظر فقدان البيانات:** مؤشر 100% النشط لسلامة السجلات.
   - **محرك قاعدة البيانات والأمان:** التشفير بـ AES-256-GCM وسلسلة Law 151.
3. **المخطط الزمني لشجرة المراجعات (Visual DAG Timeline):**
   - تمثيل رسومي للمراجعات المتسلسلة من `0001_initial_schema` مروراً بـ `0002_security_rls` حتى `0003_patient_preservation` مع أيقونات توضح المراجعات المطبقة والنشطة.
4. **أدوات التحكم والنوافذ المنبثقة (Modals & Drawers):**
   - **نافذة محاكاة SQL (Dry-Run Modal):** صندوق أكواد داكن ذو تمرير داخلي يعرض أوامر DDL المنقاة تماماً مع شارة أمان تؤكد خلوها من الأوامر التخريبية.
   - **نافذة تأكيد الترحيل (Execution Modal):** إقرار صريح من مسؤول النظام وفحص إجباري لموافقة صمام الأمان لمنع الضغط غير المقصود.
   - **نافذة سجل التدقيق الجنائي (Audit Ledger Modal):** جدول منظم يعرض تسلسل الهاش المتصل (SHA-256 Previous & Current Hash) لكل عملية ترحيل.
   - **نافذة فحص الانحراف (Schema Drift Modal):** تقرير يقارن جداول وأعمدة قاعدة البيانات الحية مع نماذج SQLAlchemy 2.0 ORM.

### 4.2. معايير سهولة الوصول والتحميل (Accessibility & WCAG 2.1 AA)
- استخدام `role="region"` و `aria-label` و `dir="rtl"` لضمان القراءة السليمة لقارئات الشاشة.
- وجود منطقة إعلانات صوتية حية `aria-live="polite"` للإعلان الفوري عن بدء وانتهاء عمليات الترحيل أو رصد الأخطاء.
- استخدام طبقة التحميل الشفافة (Loading Overlay) مع دوران أيقونة التحميل المخصصة وعلامة `aria-busy="true"`.

---

## 5. مصفوفة التحقق ونتائج الاختبارات المؤتمتة (13/13 بنسبة نجاح 100%)

تم تغطية كافة السيناريوهات من خلال حزمتي اختبارات متكاملتين:

### 5.1. حزمة اختبارات FastAPI REST Layer & Error Handling
الملف: [`tests/test_database_migrations_ui_binding_and_error_handling.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_database_migrations_ui_binding_and_error_handling.py)

| # | الاختبار | النطاق المختبر | النتيجة |
|---|---|---|:---:|
| 1 | `test_01_get_migration_status_endpoint` | فحص استجابة الـ Status ومطابقة Head مع المراجعة الحالية. | **PASS** |
| 2 | `test_02_get_migration_history_endpoint` | فحص استرجاع شجرة المراجعات بالترتيب الخطي للـ DAG. | **PASS** |
| 3 | `test_03_generate_dry_run_endpoint_and_zero_phi` | توليد أوامر محاكاة SQL والتأكد من خلوها من الـ PHI. | **PASS** |
| 4 | `test_04_execute_migration_endpoint_success` | تنفيذ ترحيل آمن وتوثيق أعداد السجلات قبل وبعد التحديث. | **PASS** |
| 5 | `test_05_rbac_unauthorized_roles_blocked` | حظر وصول المرضى والأطباء غير المصرح لهم وإرجاع 403 Forbidden. | **PASS** |
| 6 | `test_06_destructive_ddl_blocked_without_override_token` | حظر الأوامر التخريبية وإرجاع 400 Bad Request مع رسالة تحذيرية. | **PASS** |
| 7 | `test_07_zero_data_loss_violation_triggers_409_conflict` | محاكاة انخفاض عدد السجلات واختبار استجابة 409 Conflict. | **PASS** |
| 8 | `test_08_audit_logs_and_integrity_verification` | فحص سجلات التدقيق الجنائي المشفرة وتطابق الـ ORM بدون Drift. | **PASS** |

### 5.2. حزمة اختبارات Client SDK & UI Component (Node.js)
الملف: [`tests/database_migrations_ui_binding_and_error_handling.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/database_migrations_ui_binding_and_error_handling.test.js)

| # | الاختبار | النطاق المختبر | النتيجة |
|---|---|---|:---:|
| 1 | `CLIENT SDK 1: Initial state & event listeners` | اختبار دورة الحالة IDLE والاشتراك وإلغاء الاشتراك في الأحداث. | **PASS** |
| 2 | `CLIENT SDK 2: Zero-PHI scrubber redacts NID & phones` | تنقية الأرقام القومية (14 رقم) وأرقام المحمول وكلمات المرور في العميل. | **PASS** |
| 3 | `CLIENT SDK 3: Error messages normalize to Arabic` | ترجمة الأكواد التقنية إلى تحذيرات سريرية باللغة العربية. | **PASS** |
| 4 | `CLIENT SDK 4: End-to-End API with Mock HTTP Server` | تكامل حقيقي عبر خادم محاكاة HTTP لاختبار كافة الاستجابات والأخطاء. | **PASS** |
| 5 | `UI COMPONENT 5: Renders panel & ARIA accessibility` | التحقق من بناء عناصر الـ DOM والـ DAG timeline ووسوم الـ ARIA. | **PASS** |

---

## 6. أوامر التشغيل والتحقق (Operational Commands)

```bash
# 1. تشغيل حزمة اختبارات الـ API ومعالجة الأخطاء (Python)
python tests/test_database_migrations_ui_binding_and_error_handling.py

# 2. تشغيل حزمة اختبارات الـ Client SDK ومكون الـ UI (Node.js)
& "C:\Users\VICTUS\.gemini\antigravity-ide\bin\node.cmd" tests/database_migrations_ui_binding_and_error_handling.test.js

# 3. تشغيل كافة حزم ترحيل قواعد البيانات للتأكد من عدم وجود أي انحدار
python tests/test_database_migrations_alembic_engineering.py
python tests/test_database_migrations_security_and_isolation.py
python tests/test_database_migrations_regression_and_integration.py
```
