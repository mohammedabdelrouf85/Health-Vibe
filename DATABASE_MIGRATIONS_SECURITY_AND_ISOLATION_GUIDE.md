# دليل ضوابط الحماية والتشفير والعزل لترحيل قواعد البيانات (Alembic)
**Database Migrations Security, Encryption & Isolation Guide — Health Vibe AI Egypt**

---

## 1. النطاق الهندسي والامتثال المعياري (Scope & Regulatory Compliance)

يوثق هذا الدليل منظومة الضوابط الأمنية الشاملة، والتشفير السحابي المعتمد، وحراسة العزل متعدد المستأجرين (Multi-Tenant Isolation)، ومنع تسريب البيانات الطبية (Zero-PHI Invariance) أثناء تنفيذ عمليات ترحيل وتعديل هياكل جداول قاعدة البيانات المدارة (PostgreSQL 15+) بواسطة **Alembic** في منصة **Health Vibe AI**.

### الأطر القانونية والمعيارية الملزمة:
1. **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020:**
   - **المادة 12:** إلزامية الاحتفاظ بسجلات تدقيق إلكترونية غير قابلة للتلاعب أو التعديل الرجعي توثق كافة العمليات والتعديلات الهيكلية.
   - **المادة 13 و 14:** حظر تداول أو معالجة أو نقل البيانات الصحية والحساسة دون تشفير معتمد وعزل تام بين جهات المعالجة والمراكز الطبية.
2. **معايير HIPAA Security Rule (§ 164.312):**
   - تشفير البيانات أثناء السكون (At-Rest) وأثناء النقل (In-Transit).
   - منع استخدام البيانات السريرية في سجلات التتبع ومحطات التطوير.
   - التحكم الصارم في سلامة البيانات (Data Integrity Controls) ومنع الحذف غير المصرح به.

---

## 2. مصفوفة التهديدات وضوابط الحماية المقابلة (Threat Model & Mitigations)

```
┌─────────────────────────────────┬─────────────────────────────────┬────────────────────────────────────────┐
│ ناقل التهديد (Threat Vector)    │ الأثر السريري والقانوني        │ آلية الحماية الهندسية المنفذة         │
├─────────────────────────────────┼─────────────────────────────────┼────────────────────────────────────────┤
│ 1. الأوامر المدمرة العرضية      │ فقدان بيانات وسجلات المرضى     │ درع حظر الأوامر المدمرة                │
│    (DROP / TRUNCATE TABLE)      │ وتوقف الخدمات السريرية الطارئة  │ (Destructive DDL Blocker)              │
├─────────────────────────────────┼─────────────────────────────────┼────────────────────────────────────────┤
│ 2. تسريب البيانات الحساسة       │ انتهاك الخصوصية والمسؤولية     │ منظف السجلات الآلي                     │
│    في سجلات الترحيل (PHI Leak)  │ الجنائية (قانون 151/2020)       │ (Zero-PHI Migration Log Scrubber)      │
├─────────────────────────────────┼─────────────────────────────────┼────────────────────────────────────────┤
│ 3. التداخل بين العيادات         │ تسريب بيانات مريض لعيادة أخرى    │ حاجز عزل المستأجر وتوثيق AAD           │
│    (Cross-Tenant Leakage)       │ وكسر خصوصية الأطباء والفرز      │ (Cryptographic Tenant Binding)         │
├─────────────────────────────────┼─────────────────────────────────┼────────────────────────────────────────┤
│ 4. التلاعب بسجلات الهجرة        │ عدم القدرة على التدقيق الجنائي  │ سلاسل تجزئة سجلات التدقيق المشفرة      │
│    (Tampering with Migrations)  │ وفقدان الموثوقية القضائية       │ (Tamper-Evident SHA-256 Audit Chain)   │
├─────────────────────────────────┼─────────────────────────────────┼────────────────────────────────────────┤
│ 5. التنصت على اتصالات النقل     │ هجمات الوسيط (MITM) وسرقة      │ فرض التشفير الصارم للقنوات             │
│    (Insecure Transit Attacks)   │ أوراق الاعتماد والبيانات        │ (Enforced TLS / sslmode=verify-full)   │
└─────────────────────────────────┴─────────────────────────────────┴────────────────────────────────────────┘
```

---

## 3. المعمارية التفصيلية لضوابط الحماية المنفذة

### 3.1. درع حظر الأوامر التدميرية (Destructive DDL Blocker)
- **المكون البرمجي:** `MigrationSecurityGuard.validate_ddl_statement(statement, override_token)` في [migration_security.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/migration_security.py).
- **الجداول السريرية المحمية:** `patients`, `assessments`, `reviews`, `reports`, `appointments`, `users`, `clinics`, `audit_logs`.
- **الآلية:**
  - اعتراض أي أمر `DROP TABLE`, `TRUNCATE TABLE`, أو `ALTER TABLE ... DROP COLUMN` على الجداول المحمية ورفع استثناء فوري `DestructiveDDLBlockedError`.
  - **استثناء الطوارئ المشفر:** لا يُسمح بتجاوز الدرع إلا بتوفير رمز طوارئ تشغيلي مشفر ومعتمد (`HEALTHVIBE_EMERGENCY_SCHEMA_OVERRIDE_TOKEN`) بطول لا يقل عن 32 حرفاً ومطابق لقيمة البيئة المؤمنة.

### 3.2. منظف السجلات الآلي (Zero-PHI Migration Log Scrubber)
- **المكون البرمجي:** `MigrationSecurityGuard.scrub_sql_log(text)`
- **التغطية:**
  - الأرقام القومية المصرية المكونة من 14 رقماً تبدأ بـ 2 أو 3: `/\b[23]\d{13}\b/` ➔ `[NID_REDACTED]`.
  - أرقام الهواتف المحمولة المصرية: `/\b(?:\+?20|0)?1[0125]\d{8}\b/` ➔ `[PHONE_REDACTED]`.
  - عناوين البريد الإلكتروني: `[EMAIL_REDACTED]`.
  - رموز JWT المميزة وكلمات المرور والمفاتيح السرية: `[JWT_REDACTED]` و `credential=[REDACTED]`.

### 3.3. ترحيل خزائن المرضى المشفرة (AES-256-GCM AEAD & Tenant Binding)
- **المكون البرمجي:** `MigrationSecurityGuard.migrate_plaintext_to_vault()`
- **الآلية:**
  - تحويل البيانات الطبية غير المشفرة تدريجياً على دفعات (Batches).
  - اشتقاق مفاتيح التشفير عبر خوارزمية **HKDF-SHA256** بطول 256 بت من المفتاح الرئيسي السحابي.
  - **الربط المشفر بالمستأجر (Cryptographic Tenant Binding):** يتم إدخال معرف العيادة `clinic_id` كبيانات توثيق مصاحبة (**Associated Authenticated Data - AAD**). وبذلك، فإن محاولة فك تشفير بيانات أي مريض بمعرف عيادة مختلف يفشل حتماً بتفجير استثناء `TamperDetectedException` حتى لو كان مفتاح التشفير متطابقاً!
  - محو وتصفير البيانات النصية الخام فور التشفير مباشرة لمنع بقائها في الذاكرة أو قواعد البيانات.

### 3.4. التوثيق المشفر لسجلات التدقيق الجنائي (Tamper-Evident Audit Chaining)
- **المكون البرمجي:** `MigrationSecurityGuard.record_migration_audit_entry()`
- **الآلية:**
  - عند تنفيذ أي ترقية (`upgrade`) أو تراجع (`downgrade`)، يتم استخراج تجزئة السجل السابق `previous_hash` من جدول `audit_logs`.
  - احتساب التجزئة الحالية عبر دالة التشفير القياسية:
    $$\text{current\_hash} = \text{SHA-256}(\text{prev\_hash} + \text{clinic\_id} + \text{action} + \text{entity\_id} + \text{operator} + \text{timestamp} + \text{diff})$$
  - إدراج السجل لضمان عدم إمكانية تعديل تاريخ الهجرات دون كسر السلسلة الجنائية.

### 3.5. التحقق من أمان الاتصال السحابي (TLS / SSL Enforcer)
- **المكون البرمجي:** `MigrationSecurityGuard.validate_connection_security()`
- **الآلية:**
  - فحص سلسلة اتصال قاعدة البيانات `DATABASE_URL` في بيئات الإنتاج والتشغيل التجريبي (`production`, `staging`).
  - رفض أي اتصال لا يحتوي صراحة على خيار التشفير الكامل `sslmode=verify-full` أو `sslmode=require` عبر تفجير استثناء `InsecureConnectionError`.

---

## 4. مصفوفة تشغيل الاختبارات الأمنية (Security Test Matrix)

تم تسجيل الأمر المباشر في `package.json`:
```bash
npm run test:db-migrations-security
# أو
python tests/test_database_migrations_security_and_isolation.py
```

### نتائج التحقق الكاملة (7/7 بنجاح 100%):
```text
==================================================================
🔒 HEALTH VIBE AI: DATABASE MIGRATIONS SECURITY & ISOLATION SUITE
   Zero-PHI Scrubber, Destructive DDL Shield, Vault AEAD & Audit Chain
==================================================================

▶ TEST 1: Zero-PHI Invariance in Migration Logs & DDL Text
  ✓ Zero-PHI scrubber successfully sanitized National IDs, phones, emails, and credentials.

▶ TEST 2: Destructive DDL Blocker (Drop & Truncate Shield)
  ✓ Destructive DDL Blocker successfully shielded clinical tables from DROP and TRUNCATE.

▶ TEST 3: Emergency Override Token Authorization
  ✓ Emergency override token verification enforces cryptographic authorization.

▶ TEST 4: Patient Vault Migration with AES-256-GCM AEAD & Tenant Binding
  ✓ Patient vault field migration verified: AES-256-GCM AEAD with strict tenant binding.

▶ TEST 5: Cryptographic Migration Audit Chaining (Law 151/2020)
  ✓ Cryptographic migration audit chain confirmed: Tamper-evident Law 151/2020 ledger.

▶ TEST 6: Multi-Tenant Isolation Barrier during Data Transformations
  ✓ Multi-tenant isolation barrier strictly blocks unscoped cross-tenant updates.

▶ TEST 7: TLS / SSL Connection Security Enforcement
  ✓ Cloud database connection security verified: Mandates sslmode=verify-full for production.

==================================================================
🎉 ALL 7 MIGRATIONS SECURITY & ISOLATION TESTS PASSED (100%)
==================================================================
```

---

## 5. مراجع الملفات والأكواد المنفذة (Code References)

- حارس أمان وعزل الترحيل: [backend/database/migration_security.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/migration_security.py)
- محرك إدارة الترحيل البرمجي: [backend/database/migration_manager.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/migration_manager.py)
- خدمات التشفير وسلاسل التدقيق: [backend/database/security.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/security.py)
- جناح اختبارات الأمان والعزل: [tests/test_database_migrations_security_and_isolation.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_database_migrations_security_and_isolation.py)
- جناح الاختبارات الهندسية لـ Alembic: [tests/test_database_migrations_alembic_engineering.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_database_migrations_alembic_engineering.py)
- مراجعة أمان مستوى الصف RLS: [migrations/alembic/versions/0002_security_rls_and_isolation.py](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/migrations/alembic/versions/0002_security_rls_and_isolation.py)
- ملف تكوين المشروع: [package.json](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/package.json)
