# Health Vibe AI — End-to-End Pipeline Security, Encryption & Isolation Guide
# دليل الحماية الشامل، التشفير المتقدم، والعزل الأمني متعدد المستأجرين لمسار التكامل السريري (E2E)

---

## 1. Executive Summary & Security Governance Overview
يعتمد نظام **Health Vibe AI** في مسار التكامل الشامل (**End-to-End Integration Pipeline**) على نموذج أمان دفاعي متعدد الطبقات (**Defense-in-Depth**) مصمم لتأمين تدفق البيانات السريرية الحساسة عبر كافة المكونات:
1. **الواجهة الأمامية والمدخلات السريرية (UI / Patient & Doctor Portals)**
2. **طبقة خادم الـ API السريع (FastAPI REST Service)**
3. **نموذج الذكاء الاصطناعي السريري (Calibrated Clinical ML Predictor)**
4. **خزنة التشفير وقاعدة البيانات المدارة (AES-256-GCM Vault & PostgreSQL Storage)**
5. **محرك توليد الوثائق السريرية المؤمنة (Hardened Vectorized PDF Engine)**

يضمن النظام الامتثال الصارم للتشريعات الطبية والمعايير القياسية:
- **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** (Egyptian Data Protection Law 151/2020).
- **معيار المعهد القومي للمعايير والتكنولوجيا NIST SP 800-38D** الخاص بخوارزمية التشفير المتماثل الموثق `AES-256-GCM`.
- **مواصفة ISO 32000-1 / RFC-compliant PDF-1.4** للحماية من حقن أوامر لغة البرمجة والأكواد التنفيذية.

---

## 2. Multi-Tenant Clinic Isolation Architecture (عزل العيادات والمستأجرين)

### 2.1 Boundary Enforcement Matrix
في البيئات الطبية الموزعة (مثل عيادات القاهرة والإسكندرية)، يُطبق النظام فصلاً صارماً على مستوى المسار السريري:

| العملية السريرية | عيادة المريض (Tenant A) | مستخدم من عيادة أخرى (Tenant B) | النتيجة الأمنية |
| :--- | :--- | :--- | :--- |
| **تقييم الحالة ومراجعتها** (`POST /doctor/cases/{id}/review`) | طبيب معتمد من عيادة القاهرة (`clinic-cairo-chest`) | طبيب من عيادة الإسكندرية (`clinic-alex-cardio`) | **403 Forbidden** (`CROSS_TENANT_BREACH`) |
| **تحميل التقرير المعتمد PDF** (`GET /reports/{ref}/download-pdf`) | الكادر الطبي للعيادة المالكة للحالة | كادر طبي من عيادة خارجية | **403 Forbidden** (`CROSS_TENANT_BREACH`) |
| **استعراض طابور الحالات** (`GET /doctor/cases/queue`) | استعلام مفلتر خادمياً وفق `token.clinic_id` | استعلام بعيادة أخرى | **عزل تام**: عدم ظهور أي حالة تخص عيادة أخرى |

```mermaid
sequenceDiagram
    autonumber
    actor AlexDoctor as طبيب عيادة الإسكندرية
    participant API as خادم FastAPI الأمني
    participant DB as قاعدة البيانات المعزولة
    
    AlexDoctor->>API: POST /doctor/cases/case_cairo_101/review (Bearer Token)
    API->>API: فك توقيع JWT واستخراج clinic_id ("clinic-alex-cardio")
    API->>DB: فحص ملكية الحالة case_cairo_101
    DB-->>API: عيادة الحالة: "clinic-cairo-chest"
    Note over API: عدم تطابق معرف العيادة (Tenant Mismatch)
    API-->>AlexDoctor: 403 Forbidden (CROSS_TENANT_BREACH)
```

---

## 3. Patient Sandbox Boundary Isolation (حماية صندوق عزل المرضى ومنع ثغرات IDOR)

### 3.1 Patient Isolation Rules
- لا يُسمح للمريض (Patient A) بالاطلاع على أو تنزيل أي تقرير طبي أو ملف PDF يعود لمريض آخر (Patient B)، حتى وإن كان كلاهما يتبعان لنفس العيادة.
- يُجرى التحقق على مستوى الـ Payload المشفر للتأكد من تطابق `current_user.uid == case.patient_id`.
- في حال وجود أي محاولة تلاعب بالمعرف (`Insecure Direct Object Reference - IDOR`):
  - يتم رفض الطلب فوراً برمز الاستجابة **403 Forbidden**.
  - إرجاع كود الخطأ الصريح `PATIENT_SANDBOX_VIOLATION`.
  - تسجيل محاولة الاختراق في سجل التدقيق الأمني المعتمد `SECURITY_AUDIT_TRAIL`.

---

## 4. Hardened PDF Engine & Stream Injection Defense (تحصين محرك الـ PDF)

### 4.1 Threat Vectors Neutralized
محركات قراءة الـ PDF الشائعة (Adobe Acrobat, Chromium PDF Viewer, Foxit) عرضة لثغرات تشغيل البرمجيات الخبيثة المضمنة داخل تدفقات المستندات. يقوم محرك `ClinicalPdfEngine` بتحييد كافة هذه المخاطر عبر الفلترة المسبقة:

1. **تحييد استدعاءات الجافاسكريبت والأوامر التنفيذية:**
   - الحظر التام والحذف الصارم للكلمات المفتاحية: `/JavaScript`, `/JS`, `/Launch`, `/Action`, `/EmbeddedFiles`, `/URI`.
2. **منع حقن نهايات الكائنات والتدفقات (Object Escape):**
   - استبدال أي محاولات لحقن `endobj` بـ `_obj_blocked_`.
   - استبدال أي محاولات لحقن `endstream` بـ `_stream_blocked_`.
3. **تطهير الأقواس الهيكلية (Structural Parentheses Sanitization):**
   - استبدال الأقواس غير المعقمة `(` و `)` بأقواس معقوفة `[` و `]` لمنع كسر سياق النصوص التنفيذية داخل أوامر `Tj` و `TJ`.
4. **حظر أحرف التحكم الخفية:**
   - إزالة أي محارف غير صالحة (`\x00-\x1f` ما عدا `\n`, `\r`, `\t`).

---

## 5. Egyptian Data Protection Law 151/2020 Compliance (قانون 151 لسنة 2020)

### 5.1 Redaction Engine for Primary Identifiers
يحتوي محرك توليد التقارير ومسار الـ E2E على مصفاة ذكية لتعقيم البيانات السريرية قبل تضمينها في المستندات النهائية أو نقاط الفحص العامة:

| المعرف الحساس (PHI) | النمط البرمجي (Regex) | المعالجة والتعمية في التقرير (Redaction) |
| :--- | :--- | :--- |
| **الرقم القومي المصري (14 خانة)** | `\b\d{14}\b` | يُستبدل بـ `[REDACTED-EGY-NID-151/2020]` |
| **رقم الهاتف المحمول المصري (11 خانة)** | `\b(01[0125]\d{8})\b` | يُستبدل بـ `[REDACTED-TEL-151/2020]` |

### 5.2 Public Verification Endpoint Hardening (`/reports/verify/{ref}`)
عند فحص التقرير بواسطة رمز الاستجابة السريعة (QR Code) أو الرابط العام:
- تقتصر البيانات المرجعة على:
  - صلاحية المستند وسلامته التشفيرية (`is_valid: true`).
  - اسم الطبيب المعتمد ورقم ترخيصه النقابي.
  - المعرف المرجعي وتاريخ الاعتماد وخاتم التشفير الرقمي.
- **منع تسريب البيانات السريرية**:
  - حجب الملاحظات السريرية بالكامل (`clinical_notes: null`).
  - حجب قائمة الأدوية والجرعات (`prescriptions: []`).
  - حجب تفاصيل الأعراض والفحوصات الأولية.

---

## 6. NIST SP 800-38D AES-256-GCM Vault Context Binding (التشفير المربوط بالسياق)

### 6.1 Anti-Hijacking via Associated Authenticated Data (AAD)
لمنع هجمات اختطاف البيانات المشفرة وإعادة زرعها في حالات أخرى (**Ciphertext Transposition Attacks**):
- يُربط تشفير بيانات الأعراض الحساسة (`symptoms`) بمعرف الحالة الفريد (`case_id`) كبيانات إضافية موثقة (`associated_data`).
- عند فك التشفير، يتأكد النظام من تطابق الـ AAD. وفي حال تلاعب المهاجم بربط الحاوية المشفرة بحالة أخرى، تفشل العملية فوراً وترمي استثناء `ValueError("Associated data mismatch: context tampering detected.")`.

```mermaid
graph TD
    Plaintext[بيانات الأعراض السريرية PHI] --> GCM[AES-256-GCM Vault Engine]
    Key[مفتاح التشفير المشتق 256-bit] --> GCM
    IV[متجه التهيئة الفريد 96-bit IV] --> GCM
    AAD[سياق الحالة الأصلي Associated Data: case_id] --> GCM
    GCM --> Envelope[حاوية مشفرة: Ciphertext + Auth Tag + IV + AD]
    
    Envelope --> TamperCheck{محاولة فك التشفير بسياق حالة أخرى؟}
    TamperCheck -- نعم (tampered_case_id) --> Reject[فشل التشفير وسقوط مفتاح التحقق Tag Mismatch]
    TamperCheck -- لا (authentic_case_id) --> Success[استعادة النص السريري الأصلي بنجاح]
```

---

## 7. Server-Authoritative RBAC & Privilege Escalation Defense

### 7.1 Role Separation in the Pipeline
- **دور المريض (`patient`)**:
  - مصرح له بتقديم التقييم الأولي وتنزيل تقريره المعتمد الخاص به فقط.
  - **محظور حظراً تاماً** من استعراض طابور الحالات (`/doctor/cases/queue` -> 403 Forbidden).
  - **محظور حظراً تاماً** من مراجعة الحالات أو اعتماد التقارير (`/doctor/cases/{id}/review` -> 403 Forbidden).
- **دور مدير العيادة الإداري (`clinic_admin`)**:
  - مصرح له بإدارة جداول الأطباء والمستخدمين ومراقبة المؤشرات التشغيلية.
  - **محظور حظراً تاماً** من التوقيع السريري الطبي على الحالات الطبية (`/doctor/cases/{id}/review` -> 403 Forbidden).
- **دور الطبيب غير المعتمد نقابياً (`is_verified = False`)**:
  - يمنعه الخادم من اعتماد أي تقرير طبي أو توقيعه تشفيرياً إلى حين التحقق النقابي الرسمي.

---

## 8. Verification & Test Suite Summary

### 8.1 Automated Test Suites Execution
تم تشغيل والتحقق التام من كافة حزم الاختبارات الآلية:

1. **حزمة اختبارات الأمان والعزل الشاملة:**
   ```bash
   python -m pytest tests/test_e2e_pipeline_security_and_isolation.py -v
   # 9 passed in 0.93s (100% pass rate)
   ```
2. **حزمة اختبارات الهندسة والمسار الكامل:**
   ```bash
   python -m pytest tests/test_e2e_pipeline_engineering.py -v
   # 8 passed in 0.88s (100% pass rate)
   ```
3. **حزمة الاختبارات الشاملة لكافة مكونات الـ Backend:**
   ```bash
   python -m pytest tests/test_unit_critical_logic.py \
                    tests/test_unit_security_encryption_and_isolation.py \
                    tests/test_unit_regression_and_integration.py \
                    tests/test_unit_critical_logic_ui_binding.py \
                    tests/test_unit_critical_logic_cloud_monitoring_and_config.py \
                    tests/test_e2e_pipeline_engineering.py \
                    tests/test_e2e_pipeline_security_and_isolation.py \
                    --cov=backend/fastapi_service/core \
                    --cov=backend/fastapi_service/schemas -v
   # 236 passed in 3.67s (Coverage: 95% across 899 statements)
   ```

### 8.2 Code Coverage Breakdown
- `ClinicalPdfEngine` (`pdf_engine.py`): **98%**
- `TriageDecisionEngine` (`triage_engine.py`): **98%**
- `ClinicalUiPresenter` (`ui_presenter.py`): **96%**
- `CloudTelemetryEngine` (`triage_telemetry.py`): **96%**
- `ClinicalMlPredictor` (`ml_model.py`): **94%**
- `Security & JWT Guard` (`security.py`): **93%**
- `RateLimit & Correlation Middleware` (`middleware.py`): **94%**
- `Pydantic Schemas` (`schemas/*`): **100%**
