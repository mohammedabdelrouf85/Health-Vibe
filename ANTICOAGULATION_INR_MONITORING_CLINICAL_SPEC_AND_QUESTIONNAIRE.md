# المواصفة السريرية واستبيان متابعة مرضى السيولة وتحليل INR / D-Dimer
# Longitudinal Anticoagulation & INR / D-Dimer Monitoring — Clinical Specification & Co-Designed Questionnaire

> **النسخة (Version):** `1.0.0` | **نسخة الإقرار التخصصي:** `HealthVibe-INR-DDimer-Monitoring-Consent-v1.0`
> **الوحدة:** `anticoagulation_inr_and_d_dimer_monitoring`
> **هيئة التصميم السريري المشترك:** استشاريو أمراض الدم والقلب (عيادات متابعة السيولة) وجراحة الأوعية والباطنة والطوارئ.

---

## 1. المرجعيات الإرشادية والضوابط القانونية
- **ACCP / ASH Anticoagulation Stewardship:** النطاقات الآمنة الشخصية للـ `INR` حسب الداعي السريري (`2.0–3.0` للرجفان الأذيني والجلطات الوريدية وصمام الأورطي؛ `2.5–3.5` للصمام الميترالي الميكانيكي).
- **ESC / NICE Time-in-Therapeutic-Range (TTR):** معيار جودة ضبط السيولة الطولي (`TTR >= 70%` ممتاز؛ `< 60%` يتطلب مراجعة خطة السيولة).
- **ESC 2019 Age-Adjusted D-Dimer Surveillance:** الحد المرجعي لـ `D-Dimer` لمن فوق 50 عاماً = `السن × 10 ng/mL FEU` لرصد نشاط التجلط المتكرر.
- **MENA Vitamin K & Drug-Drug Interaction Safety:** فحص تقلبات الأطعمة الغنية بفيتامين ك (الملوخية، السبانخ، الجرجير، البروكلي)، والمضادات الحيوية الرافعة لـ INR (ميترونيدازول/سيبروفلوكساسين/سبترين)، والمسكنات (`NSAIDs`)، والحمل (`Category X`)، وجسر العمليات (`Bridging`).
- **القانون المصري رقم 151 لسنة 2020 وقانون المسؤولية الطبية:** يُحظر تماماً تعديل جرعة الوارفارين أو إيقاف مسيل الدم ذاتياً دون توجيه واعتماد الطبيب المرخص، مع تفعيل إنذار **الإسعاف 123** عند `INR >= 9.0` أو النزيف النشط/الدماغي.

---

## 2. النطاقات الآمنة لـ INR وحالات التنبيه الفوري (`INR_ZONE_STATUSES`)

| الحالة (`status`) | المعيار السريري | الإجراء الفوري الموصى به |
| :--- | :--- | :--- |
| `CRITICAL_SUBTHERAPEUTIC` | `INR < 1.5` | تنبيه عالي الخطورة: خطر جلطة متكررة/صمام — تواصل عاجل مع الطبيب اليوم. |
| `SUBTHERAPEUTIC_BELOW_TARGET` | `INR < target_min` | أقل من النطاق الآمن — مراجعة الجرعة الأسبوعية والجرعات المنسية مع الطبيب. |
| `IN_THERAPEUTIC_RANGE` | `target_min <= INR <= target_max` | النطاق الآمن — استمرار الجرعة والمتابعة الدورية. |
| `SUPRATHERAPEUTIC_MILD` | `target_max < INR <= 4.5` | أعلى قليلاً من الآمن — إبلاغ الطبيب قبل الجرعة القادمة ومراقبة الكدمات. |
| `SUPRATHERAPEUTIC_HIGH_BLEED_RISK` | `4.5 < INR < 9.0` | خطر نزيف مرتفع — مراجعة عاجلة للطبيب لإيقاف جرعة/فيتامين ك فموي. |
| `CRITICAL_PANIC_INR_EMERGENCY_123` | `INR >= 9.0` أو نزيف شديد/دماغي | **طوارئ فورية 123** — التوجه لأقرب مستشفى لعكس السيولة. |

---

## 3. المتغيرات السريرية الـ 12 ومحاور الاستبيان الستة

### أ. المتغيرات الحيوية الـ 12 (`biomarkers`)
`inr`, `d_dimer_ng_ml`, `target_inr_min`, `target_inr_max`, `warfarin_weekly_dose_mg`, `pt_seconds`, `platelets_k_ul`, `hemoglobin_g_dl`, `egfr`, `age`, `days_since_last_test`, `ttr_percent`.

### ب. محاور الاستبيان الستة (`questionnaire_pillars`)
1. `anticoagulation_indication_and_target_inr`: الداعي السريري، الدواء، النطاق الآمن الشخصي، والربط التلقائي بمعرف تقييم وحدة التجلط (`thrombosis_assessment_id`).
2. `current_lab_entry_inr_and_d_dimer`: نتائج `INR`, `D-Dimer`, `PT`, `Platelets`, `Hb`, وعدد الأيام منذ آخر تحليل (`>42` يوماً يطلق تذكيراً).
3. `bleeding_red_flags_and_emergency_123`: النزيف الشديد النشط، علامات النزيف الدماغي/السقوط على الرأس، والنزيف البسيط (اللثة/الأنف/الكدمات).
4. `breakthrough_clot_symptoms_screen`: تورم/ألم ساق مفاجئ أو ضيق تنفس مفاجئ رغم العلاج.
5. `adherence_diet_vitamin_k_and_drug_interactions`: الجرعات المنسية/المضاعفة، تقلبات الخضروات الورقية (الملوخية والسبانخ والجرجير)، المضادات الحيوية، والمسكنات (`NSAIDs`).
6. `special_safety_and_procedure_bridging`: الحمل (`Category X`)، وظائف الكلى `eGFR`، وجدولة العمليات أو خلع الأسنان خلال 14 يوماً (`Bridging`).

---

## 4. نقاط الربط البرمجي (REST API Endpoints)
مثبتة تحت `/api/chronic`:
- `GET  /api/chronic/inr-monitoring/clinical-variables`
- `POST /api/chronic/inr-monitoring/log`
- `GET  /api/chronic/inr-monitoring/log/:id`
- `GET  /api/chronic/inr-monitoring/patient/:patientId/dashboard`
- `POST /api/chronic/inr-monitoring/review` (تعديل الجرعة الأسبوعية بتوقيع `HMAC-SHA256` وقيد النقابة)
