# Health Vibe AI — End-to-End Pipeline UI Binding, Loading States & Error Handling Guide
# دليل ربط الواجهة التفاعلية بالمسار السريري الشامل، إدارة حالات التحميل، والمعالجة الحركية للأخطاء

---

## 1. Executive Summary & Clinical UI Ergonomics
يمثل جسر الواجهة السريرية (**Frontend-to-Backend E2E UI Binding**) واجهة التفاعل المباشرة بين المريض، الطبيب الفاحص، ونواة النظام الذكي في منصة **Health Vibe AI**.
يربط موصل الواجهة المعتمد [`app/modules/core/fastapi-ui-connector.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/fastapi-ui-connector.js) وطبقة العرض السريري [`backend/fastapi_service/core/ui_presenter.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/core/ui_presenter.py) دورة حياة الحالة الطبية كاملة:
1. **استمارة التقييم السريري الذكي للمريض**
2. **محرك الفرز ومؤشر الخطورة الفوري مع بطاقة الذكاء الاصطناعي القابلة للتفسير (XAI Card)**
3. **مساحة مراجعة الطبيب واعتماد التشخيص والوصفات الطبية**
4. **مستعرض وثيقة الـ PDF المعتمدة والتنزيل الآلي المباشر مع فحص التوقيع الرقمي**

---

## 2. Full-Lifecycle UI Pipeline Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Patient as المريض (UI)
    participant Connector as موصل الواجهة (FastApiUiConnector)
    participant API as خادم FastAPI السحابي
    participant ML as نموذج الذكاء الاصطناعي (Platt Scaling)
    actor Doctor as الطبيب المعتمد (Doctor Workspace)
    participant PDFEngine as محرك الـ PDF المشفر

    Patient->>Connector: إدخال المؤشرات الحيوية والأعراض (SpO2, نبض, حرارة)
    Note over Connector: تفعيل حالة التحميل التفاعلية (aria-busy="true")
    Connector->>API: POST /api/v1/assessments/new
    API->>ML: استدعاء التنبؤ السريري واستخراج الأوزان (XAI)
    API-->>Connector: إرجاع بطاقة الفرز (Priority, Score, Triggered Rules)
    Connector->>Patient: عرض بطاقة الفرز السريري وبطاقة الـ ML التفسيرية
    
    Doctor->>Connector: استعراض طابور الحالات واعتماد التشخيص والوصفة
    Connector->>API: POST /api/v1/doctor/cases/{id}/review
    API-->>Connector: توليد الرقم المرجعي الموحد والتوقيع التشفيري
    
    Doctor->>Connector: النقر على زر "تحميل وثيقة الـ PDF الموثقة"
    Connector->>API: GET /api/v1/reports/{ref}/download-pdf
    API->>PDFEngine: تجميع ملف PDF-1.4 وخاتم نقابة الأطباء
    PDFEngine-->>Connector: تدفق ثنائي Application/PDF مع ترويسة X-Report-SHA256
    Connector->>Doctor: تنزيل الملف وحفظه محلياً مع التحقق من البصمة الرقمية
```

---

## 3. UI Component Architecture & Visual Presentation

### 3.1 Explainable AI (XAI) Prediction Card (`renderMlPredictionCard`)
يتم عرض نتائج نموذج الذكاء الاصطناعي عبر بطاقة تفاعلية توضح للمريض والطبيب:
- **التشخيص التنبؤي المترجم**: (مثال: "اشتباه التهاب رئوي حاد غير معقد").
- **شريط احتمالية الخطر المعاير (Platt-Scaled Risk Bar)**: شريط ملون تفاعلي يتدرج من الأزرق إلى الأحمر بحسب درجة الخطورة.
- **نسبة الثقة الإحصائية (Confidence Score)**: (مثال: "ثقة 91%").
- **العوامل الأكثر تأثيراً في التنبؤ (Feature Attribution Chips)**:
  - `spo2_impact: +35%`
  - `fever_impact: +20%`
  - `tachypnea_impact: +15%`
- **المسار الطبي المقترح**: توجيه واضح للمريض حول الخطوة الطبية القادمة.

### 3.2 Certified PDF Document Viewer Card (`renderPdfViewerCard`)
بطاقة موثقة تعرض بيانات التقرير الطبي قبل وبعد التنزيل:
- الرقم المرجعي الموحد (مثال: `HV-REP-CAIRO-101`).
- اسم الطبيب المعتمد ورقم قيد نقابة الأطباء.
- تاريخ وساعة التوقيع الرقمي.
- بصمة التجزئة المشفرة SHA-256 (عرض أول 16 خانة مع خيار التحقق الكامل).
- زر تنزيل تفاعلي يتعامل مع حالة التحميل (`btn.disabled = true` مع أيقونة دوارة ⏳).

---

## 4. Multi-Stage Progress Stepper & Accessibility (WCAG 2.1 AA)

### 4.1 Loading Lifecycle & Stepper Metadata
لضمان عدم شعور المستخدم بتجمد الواجهة أثناء الحسابات السريرية المعقدة، يوفر محرك العرض هيكلاً متحركاً يتضمن مؤشر خطوات حي:

| المرحلة (Step ID) | العنوان باللغة العربية (Title AR) | السلوك التفاعلي |
| :--- | :--- | :--- |
| `vitals_check` | فحص وتدقيق المؤشرات الحيوية | التحقق من صحة المدخلات وخلوها من الأخطاء الفيزيولوجية |
| `hypoxemia_eval` | تقييم نقص التأكسج ومعدل الأكسجين | مطابقة نسبة SpO2 مع جداول تصنيف الفشل التنفسي |
| `red_flags_scan` | مسح علامات الخطورة السريرية وألم الصدر | الكشف عن مؤشرات متلازمة الشريان التاجي والجلطات |
| `trajectory_analysis` | تحليل المسار الطولي لتشبع الأكسجين | مقارنة القراءة الحالية مع الفحوصات التراكمية السابقة |
| `recommendation_ready` | إعداد التوصيات والإجراءات السريرية | صياغة خطة الطوارئ وتوليد بطاقة الفرز النهائية |

### 4.2 Accessibility Compliance Elements
- استخدام السمة الإلزامية `role="status"` للإعلان للمعينات البصرية وقارئات الشاشة.
- تضمين `aria-busy="true"` أثناء المعالجة الشبكية والحسابية.
- استخدام `aria-live="polite"` لضمان نطق التحديثات بهدوء دون مقاطعة المستخدم.

---

## 5. Actionable Error Handling & Localization Framework

### 5.1 Pydantic 422 Physiological Validation Normalization
عند إدخال قيم خارج الحدود الفيزيولوجية، يقوم النظام بتحويل الخطأ البرمجي الجاف إلى إرشاد طبي واضح:

```javascript
// مثال على الإرشاد الطبي المترجم عند خطأ في SpO2
{
  field: "spo2",
  labelAr: "تشبع الأكسجين (SpO2)",
  valid_bounds: "50% - 100%",
  guidance_ar: "تأكد من نظافة الإصبع وتثبيت مقياس النبض جيداً في بيئة دافئة."
}
```

### 5.2 Security Barrier & Isolation Banners (HTTP 403)
- **خرق عزل العيادات (`CROSS_TENANT_BREACH`)**:
  - عرض تنبيه أمني واضح: `🏢🔒 حظر أمني — عزل منشآت العيادات`.
  - توجيه المستخدم لتسجيل الدخول بحساب مصرح له داخل نفس العيادة.
- **خرق صندوق عزل المرضى (`PATIENT_SANDBOX_VIOLATION`)**:
  - عرض تنبيه الخصوصية: `👤🔒 حظر أمني — عزل صندوق المرضى`.
  - منع تنزيل التقارير التي لا تخص حساب المريض النشط.
- **ترخيص الطبيب غير المعتمد (`DOCTOR_LICENSE_UNVERIFIED`)**:
  - عرض تنبيه: `🩺⚠️ ترخيص مزاولة المهنة قيد المراجعة النقابية`.
  - إيقاف أزرار الاعتماد والتوقيع إلى حين اكتمال المراجعة الإدارية.

### 5.3 Transient Failure Recovery & Rate Limiting
- **معدل الاستدعاء الزائد (HTTP 429)**: تشغيل عداد ثواني تفاعلي (`handleRateLimitCountdown`) يوضح للمستخدم الوقت المتبقي لفك الحظر تلقائياً.
- **انتهاء الجلسة (HTTP 401)**: إبطال التوكن تلقائياً (`clearToken`) وإطلاق حدث `sessionExpired` لتوجيه المستخدم لشاشة تسجيل الدخول.
- **انقطاع الشبكة والمهلة (408 / Timeout)**: إظهار لافتة خطأ تفاعلية مزودة بزر `🔄 إعادة المحاولة` يعيد تنفيذ الطلب مباشرة.

---

## 6. Test Suite & Verification Results

### 6.1 Pytest UI Binding Suite Execution
```bash
python -m pytest tests/test_e2e_pipeline_ui_binding_and_error_handling.py -v
# 13 passed in 1.88s (100% pass rate)
```

### 6.2 Node.js UI Connector Suite Execution
```bash
node tests/e2e_pipeline_ui_binding_and_error_handling.test.js
# 7 passed in 0.08s (100% pass rate)
```

### 6.3 Comprehensive E2E Pipeline Verification
```bash
python -m pytest tests/test_e2e_pipeline_engineering.py \
                 tests/test_e2e_pipeline_security_and_isolation.py \
                 tests/test_e2e_pipeline_regression_and_contracts.py \
                 tests/test_e2e_pipeline_ui_binding_and_error_handling.py -v
# 48 passed in 1.64s (100% pass rate)
```

### 6.4 Total Backend Coverage Across All Suites
```bash
python -m pytest tests/test_unit_critical_logic.py \
                 tests/test_unit_security_encryption_and_isolation.py \
                 tests/test_unit_regression_and_integration.py \
                 tests/test_unit_critical_logic_ui_binding.py \
                 tests/test_unit_critical_logic_cloud_monitoring_and_config.py \
                 tests/test_e2e_pipeline_engineering.py \
                 tests/test_e2e_pipeline_security_and_isolation.py \
                 tests/test_e2e_pipeline_regression_and_contracts.py \
                 tests/test_e2e_pipeline_ui_binding_and_error_handling.py \
                 --cov=backend/fastapi_service/core \
                 --cov=backend/fastapi_service/schemas -v
# 267 passed in 5.35s (94% coverage across 905 statements)
```
