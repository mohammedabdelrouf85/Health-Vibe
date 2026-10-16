# دليل ربط الواجهة ومعالجة الأخطاء وحالات التحميل لمنطق الفرز الحرج
## (Critical Logic UI Binding, Error Handling & Accessible Loading States)

---

### 1. نظرة عامة ومعمارية الربط (Architecture Overview)

يربط هذا المكون بين مخرجات **محرك الفرز والتقييم السريري الذكي (FastAPI Triage Engine)** وواجهات المستخدم (Web / Mobile)، مع ضمان مطابقة معايير إمكانية الوصول العالمية **WCAG 2.1 AA** وتوفير تجربة مستخدم سريرية عالية الدقة للمرضى والأطباء في مصر والوطن العربي.

```
   [المريض / الطبيب في المتصفح]
                │
                ▼
   [FastApiUiConnector (JavaScript)]  <─────>  [TriageUiPresenter (Python / Core)]
                │                                             │
      ┌─────────┴─────────┐                         ┌─────────┴─────────┐
      ▼                   ▼                         ▼                   ▼
حالات التحميل      معالجة أخطاء 422             بطاقات الفرز        حواجز الأمان 403
(Accessible      (Physiological Bounds        (Clinical Triage     (Tenant Breach &
 Skeletons)       Arabic Normalization)         Result Cards)         Sandbox RBAC)
```

---

### 2. بطاقات الفرز السريري ومستويات الخطورة الأربعة (Triage Presentation Tiers)

يقوم المكون [`backend/fastapi_service/core/ui_presenter.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/core/ui_presenter.py) والمكتبة [`app/modules/core/fastapi-ui-connector.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/fastapi-ui-connector.js) بعرض نتائج التقييم وفق 4 مستويات:

| مستوى الخطورة | الرمز | لون الخلفية والحدود | السلوك التفاعلي في الواجهة | معيار إمكانية الوصول ARIA |
| :--- | :---: | :---: | :--- | :--- |
| **حرج (Critical)** | 🚨 | `#fef2f2` / `#f87171` | زر اتصال مباشر بهيئة الإسعاف المصرية `tel:123` مع وميض تحذيري | `role="region"`<br>`aria-label="تصنيف الخطورة: حرج للغاية..."` |
| **عاجل (Urgent)** | ⚠️ | `#fff7ed` / `#fb923c` | توجيه بالمراجعة الطبية خلال ساعتين مع زر حجز فوري | `role="region"`<br>`aria-label="تصنيف الخطورة: عاجل..."` |
| **متوسط (Moderate)**| 🟡 | `#fefce8` / `#facc15` | توجيه بالاستشارة السريرية أو المرئية خلال 24 ساعة | `role="region"`<br>`aria-label="تصنيف الخطورة: متوسط..."` |
| **مستقر (Low)** | 🟢 | `#f0fdf4` / `#4ade80` | نصائح رعاية منزلية ذاتية مطمئنة ومراقبة دورية | `role="region"`<br>`aria-label="تصنيف الخطورة: مستقر..."` |

---

### 3. معالجة وتطبيع أخطاء التحقق الفسيولوجي (Pydantic 422 Error Normalization)

عند إدخال قيم حيوية خارج الحدود الفسيولوجية المسموحة، يتم اعتراض مصفوفة `detail` من استجابة FastAPI وتحويلها إلى رسائل عربية شارحة مصحوبة بإرشادات القياس الصحيح:

```python
# مثال على تطبيع خطأ تشبع الأكسجين المنخفض
{
    "spo2": {
        "label_ar": "تشبع الأكسجين بالدم (SpO2)",
        "valid_bounds": "50% - 100%",
        "message_ar": "القيمة المدخلة لـ تشبع الأكسجين بالدم (SpO2) منخفضة جداً وغير مقبولة سريرياً.",
        "guidance_ar": "تأكد من تثبيت مستشعر مقياس التأكسج النبضي بشكل محكم ونظيف على طرف الإصبع دون وجود طلاء أظافر."
    }
}
```

الحقول المدعومة:
- **تشبع الأكسجين (SpO2):** النطاق الفسيولوجي `[50%, 100%]`.
- **درجة حرارة الجسم (Temperature):** النطاق الفسيولوجي `[34.0°C, 43.0°C]`.
- **معدل التنفس (Respiratory Rate):** النطاق الفسيولوجي `[8, 60 نفس/دقيقة]`.
- **معدل ضربات القلب (Heart Rate):** النطاق الفسيولوجي `[30, 220 نبضة/دقيقة]`.
- **ضغط الدم الانقباضي والانبساطي:** `[60-260]` و `[40-160]` مم زئبق.
- **الملاحظات السريرية (Notes / Patient Notes):** حد أقصى 1000 محرف للحماية من DoS.

---

### 4. حالات التحميل الميسرة (Accessible Loading Pipeline)

لتجنب تجميد الواجهة أثناء الفرز أو انتظار الخادم:
1. يُعرض حاوي تحميل يحمل السمة `role="status"` و `aria-busy="true"` مع `aria-live="polite"`.
2. تتبع حي لمراحل معالجة الحالة (Pipeline Steps):
   - `vitals_check`: فحص وتدقيق المؤشرات الحيوية.
   - `hypoxemia_eval`: تقييم نقص التأكسج ومعدل الأكسجين.
   - `red_flags_scan`: مسح علامات الخطورة السريرية وألم الصدر.
   - `trajectory_analysis`: تحليل المسار الطولي لتشبع الأكسجين.
   - `recommendation_ready`: إعداد التوصيات والإجراءات السريرية.

---

### 5. حواجز الأمان والعزل متعدد المستأجرين (Security & Tenant Barriers - 403)

عند محاولة اختراق حدود عزل العيادات أو محاولة مريض الوصول لبيانات مريض آخر:
- **`CROSS_TENANT_BREACH`:** تظهر لافتة تحذيرية حمراء واضحة تُعلم المستخدم بأن البيانات تتبع منشأة طبية أخرى لمنع التسريب وتوضيح الإجراء المطلوب.
- **`PATIENT_SANDBOX_VIOLATION`:** تظهر لافتة حماية صندوق المرضى لتوضيح سياسات الخصوصية بموجب القانون المصري 151/2020.
- **`INSUFFICIENT_PERMISSIONS`:** توضح الأدوار المطلوبة للوصول (مثل: `doctor` أو `super_admin`).

---

### 6. تشغيل الاختبارات والتحقق من التغطية

```powershell
# تشغيل حزمة اختبارات ربط الواجهة وحالات الخطأ والتحميل (18 اختباراً)
pytest tests/test_unit_critical_logic_ui_binding.py -v

# تشغيل كافة حزم الاختبارات الأربعة مع تقرير التغطية الشامل (202 اختباراً، تغطية 93%)
pytest tests/test_unit_critical_logic.py tests/test_unit_security_encryption_and_isolation.py tests/test_unit_regression_and_integration.py tests/test_unit_critical_logic_ui_binding.py --cov=backend/fastapi_service/core --cov=backend/fastapi_service/schemas -v
```
