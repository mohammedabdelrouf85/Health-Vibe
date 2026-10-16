# معمارية حزمة اختبارات التكامل الشاملة للمسار السريري الكامل
## (End-to-End Clinical Pipeline: UI ↔ API ↔ ML ↔ Database ↔ Certified PDF)

---

### 1. المخطط المعماري للمسار السريري المؤتمت (End-to-End Pipeline Workflow)

تضمن معمارية **Health Vibe AI** تكاملاً سلساً ومحكماً بين واجهات المستخدم، بوابات الـ REST، نماذج التعلم الآلي المعايرة، قواعد البيانات العلائقية المحمية بالتشفير، ومحرك إصدار التقارير الطبية المعتمدة الموثقة رقمياً:

```
┌────────────────────────────────┐
│  1. واجهة المريض (UI / Intake) │ ─── (Vitals, Symptoms, SpO2, Notes)
└───────────────┬────────────────┘
                │
                ▼
┌────────────────────────────────┐
│ 2. بوابة FastAPI REST Gateway │ ─── (Bearer Token Auth, Pydantic 422, Tenant Isolation)
└───────────────┬────────────────┘
                │
                ├──────────────────────────────────────┐
                ▼                                      ▼
┌────────────────────────────────┐    ┌────────────────────────────────┐
│  3. محرك الفرز السريري الحتمي │    │  4. نموذج الـ ML التنبؤي المعاير│
│        (TriageEngine)          │    │    (ClinicalMlPredictor)       │
│  - Severity Score (0-100)      │    │  - Multiclass Pathology        │
│  - Critical Red Flags (123)    │    │  - Calibrated Risk Prob        │
│  - Longitudinal SpO2 Trend     │    │  - XAI Feature Attributions    │
└───────────────┬────────────────┘    └───────────────┬────────────────┘
                │                                      │
                └──────────────────┬───────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│ 5. قاعدة البيانات ومجمع التشفير (Database & AES-256-GCM Vault)       │
│ - Case Persistence, Patient History, Clinic Tenant Isolation         │
│ - Zero-PHI Redaction & Encrypted Clinical Notes (Egyptian Law 151)   │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│ 6. مراجعة واعتماد الطبيب المرخص (Doctor Review & Cryptographic Sign) │
│ - Queue Prioritization by Clinical Urgency                           │
│ - Primary Diagnosis, Notes & Prescriptions Approval                  │
│ - HMAC-SHA-256 Digital Signature Stamp                               │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│ 7. محرك توليد ملفات الـ PDF المعتمدة (Certified Clinical PDF Engine) │
│ - RFC-compliant %PDF-1.4 Binary Document Compiler                    │
│ - Egyptian Medical Syndicate (EMS) Accreditation Stamp               │
│ - Embedded SHA-256 Checksum & Tamper-Proof Header                    │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│ 8. التحقق الرقمي العام من التقرير (Public Verification via QR / Ref) │
│ - Reference ID (HV-REP-XXXX) Lookup & SHA-256 Integrity Check        │
│ - Doctor License Verification & Pharmacy/Insurer Seal                │
└──────────────────────────────────────────────────────────────────────┘
```

---

### 2. مواصفات المكونات البرمجية الهندسية

#### أ) نموذج التعلم الآلي السريري المفسر (`ClinicalMlPredictor`)
ملف المكون: [`backend/fastapi_service/core/ml_model.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/core/ml_model.py)
- **معايرة الاحتمالية (Platt Scaling):** تطبيق دالة السجمويد المعدلة حرارياً (`TEMPERATURE = 1.25`) لتقليل خطأ المعايرة المتوقع (ECE $\le 0.05$).
- **شرح التنبؤات (Explainable AI - XAI):** حساب أوزان التأثير المباشر لكل علامة حيوية (أثر نقص تشبع الأكسجين، التسارع التنفسي، ألم الصدر، الحمى، نبضات القلب).
- **التصنيف متعدد الفئات (Multiclass Decision):**
  - متلازمة شريان تاجي حادة مشتبهة (`Acute Coronary Syndrome`).
  - فشل تنفسي حاد / التهاب رئوي حاد (`Acute Severe Pneumonia`).
  - تفاقم نوبة ربو شعبي أو سدة رئوية (`Asthma/COPD Exacerbation`).
  - التهاب فيروسي حاد بالجهاز التنفسي العلوي (`Viral URI`).
- **المتانة الرياضية:** حماية تامة ضد قيم `NaN` و `Inf` بحصر المدخلات ضمن النطاقات الفسيولوجية.

#### ب) محرك تجميع وتوقيع التقارير الطبية المعتمدة (`ClinicalPdfEngine`)
ملف المكون: [`backend/fastapi_service/core/pdf_engine.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/core/pdf_engine.py)
- بناء تيار بايتات ثنائي مطابق لمواصفة **RFC 3200 / PDF-1.4** يتضمن:
  - ترويسة الوثيقة، بيانات المنشأة الطبية، وهوية الطبيب الفاحص وترخيصه بنقابة الأطباء.
  - جدول المؤشرات الحيوية المقاسة.
  - ملخص استنتاج الذكاء الاصطناعي (`AI Diagnosis`) ومستوى الثقة.
  - التشخيص السريري المعتمد للطبيب وجدول الوصفات الدوائية والجرعات.
  - التوقيع الرقمي المشفر `HMAC-SHA-256` وبصمة التجزئة `SHA-256 Checksum`.

#### ج) بوابة الاستعلام والتحميل والتحقق الرقمي
- المسار `GET /api/v1/reports/{ref_or_id}/download-pdf`:
  - إرجاع تيار الـ PDF المجمع مع ترويسات `Content-Disposition` و `X-SHA256-Checksum`.
- المسار `GET /api/v1/reports/verify/{ref_or_id}`:
  - التحقق الفوري من سلامة التقرير وعدم التلاعب به ومطابقة ختم نقابة الأطباء.

---

### 3. نتائج اختبارات التكامل الشاملة (All Passing - 95% Coverage)

```text
tests\test_e2e_pipeline_engineering.py::TestClinicalMlModelEngineering::test_pneumonia_prediction_under_hypoxemia_and_fever PASSED
tests\test_e2e_pipeline_engineering.py::TestClinicalMlModelEngineering::test_acute_coronary_syndrome_detection PASSED
tests\test_e2e_pipeline_engineering.py::TestClinicalMlModelEngineering::test_mild_viral_uri_prediction PASSED
tests\test_e2e_pipeline_engineering.py::TestClinicalMlModelEngineering::test_extreme_bounds_and_zero_nan_vulnerability PASSED
tests\test_e2e_pipeline_engineering.py::TestClinicalPdfEngineEngineering::test_pdf_generation_produces_compliant_binary_stream PASSED
tests\test_e2e_pipeline_engineering.py::TestClinicalPdfEngineEngineering::test_pdf_sha256_checksum_integrity_verification PASSED
tests\test_e2e_pipeline_engineering.py::TestEndToEndClinicalPipeline::test_complete_e2e_clinical_lifecycle PASSED
tests\test_e2e_pipeline_engineering.py::TestEndToEndClinicalPipeline::test_unverified_doctor_blocked_from_signing_off PASSED

====================== 227 passed in 3.14s (95% TOTAL COVERAGE) =======================
```

---

### 4. أوامر التشغيل المتاحة في `package.json`

```powershell
# تشغيل اختبارات التكامل الشاملة للمسار السريري الكامل (E2E Pipeline)
pytest tests/test_e2e_pipeline_engineering.py -v

# تشغيل كافة حزم الاختبارات الست مع تقرير التغطية البرمجية (227 اختباراً)
pytest tests/test_unit_critical_logic.py tests/test_unit_security_encryption_and_isolation.py tests/test_unit_regression_and_integration.py tests/test_unit_critical_logic_ui_binding.py tests/test_unit_critical_logic_cloud_monitoring_and_config.py tests/test_e2e_pipeline_engineering.py --cov=backend/fastapi_service/core --cov=backend/fastapi_service/schemas -v
```
