# المواصفة السريرية واستبيان التفسير المبسط لتحاليل الدهون وتوصيات العلاج
# Simplified Visual Lipid Interpreter & Treatment Guidance — Clinical Specification & Co-Designed Questionnaire

> **النسخة (Version):** `1.0.0` | **نسخة الإقرار التخصصي:** `HealthVibe-Lipid-Visual-Consent-v1.0`
> **الوحدة:** `lipid_visual_interpretation_and_treatment_guidance`
> **هيئة التصميم السريري المشترك:** استشاريو أمراض القلب والدهون والباطنة العامة وطب الأسرة وأخصائيو التثقيف الصحي (Consultant Cardiologists, Lipidologists, Internists, Family Physicians & Health Literacy Specialists).

---

## 1. المرجعيات الإرشادية والضوابط القانونية
- **ACC/AHA 2018–2024:** إرشادات اتخاذ القرار المشترك (Shared Decision-Making) وعتبات العلاج الدوائي للدهون.
- **ESC/EAS 2019–2023:** الأهداف الفردية للكوليسترول الضار `LDL-C` و `Non-HDL-C` المصنفة حسب درجة الخطر القلبي.
- **AHA Health Literacy Standard:** صياغة التفسير المبسط بلغة عربية واضحة ومطمئنة (مستوى قراءة عام Grade 6–8) خالية من التهويل أو الوصف الدوائي المباشر.
- **Endocrine Society:** فحص سلامة الدهون الثلاثية الحرجة (`TG >= 500 mg/dL`) والتفاعلات الدوائية للستاتين (`CYP3A4`).
- **القانون المصري لحماية البيانات الشخصية رقم 151 لسنة 2020 وقانون المسؤولية الطبية:** التقرير البصري الملوّن أداة توعوية ومساعدة لمراجعة الطبيب؛ يُحظر بدء أو إيقاف أي دواء للدهون دون اعتماد وتوقيع طبيب مرخص.

---

## 2. نظام المناطق اللونية الخمس (Traffic-Light Color Zones)

| الرمز (`code`) | اللون (`hex`) | الخلفية (`bg`) | الدلالة بالعربية | المعنى السريري |
| :--- | :---: | :---: | :--- | :--- |
| `GREEN` | `#10b981` | `#ecfdf5` | مثالي / آمن | ضمن النطاق الصحي أو الهدف الشخصي الموصى به. |
| `YELLOW` | `#f59e0b` | `#fffbeb` | حدي / يتطلب تعديل نمط الحياة | ارتفاع طفيف أو انخفاض حدي يتحسن بتعديل التغذية والرياضة. |
| `ORANGE` | `#f97316` | `#fff7ed` | مرتفع / يستوجب مراجعة الطبيب | ارتفاع ملحوظ يتطلب خطة نمط حياة منظمة ومراجعة طبيب. |
| `RED` | `#dc2626` | `#fef2f2` | مرتفع جداً / أولوية علاج دوائي | تجاوز واضح للهدف الشخصي أو انخفاض حاد في `HDL` (خطر معكوس). |
| `CRITICAL_CRIMSON` | `#7f1d1d` | `#fee2e2` | حرج / تدخل طبي عاجل | `LDL >= 190 mg/dL` (فرز FH) أو `TG >= 500 mg/dL` (خطر التهاب البنكرياس). |

---

## 3. المتغيرات السريرية والبطاقات البصرية (12 متغيراً و7 بطاقات ملوّنة)

### أ. المتغيرات الحيوية الـ 12 (`biomarkers`)
1. `total_cholesterol` (mg/dL): أخضر `<200` | أصفر `200–239` | أحمر `>=240`.
2. `ldl_c` (mg/dL): يُقيّم **بصورة شخصية** مقابل هدف `ESC/EAS` الفردي (`<55 / <70 / <100 / <116`) مع تصنيف `CRITICAL_CRIMSON` عند `>=190`.
3. `hdl_c` (mg/dL): **مؤشر معكوس** (الأعلى أفضل): أخضر وقائي `>=60` | أصفر `40–59` ذكور أو `50–59` إناث | أحمر `<40` ذكور أو `<50` إناث.
4. `triglycerides` (mg/dL): أخضر `<150` | أصفر `150–199` | برتقالي `200–499` | حرج `>=500` (خطر التهاب البنكرياس).
5. `non_hdl_c` (mg/dL): أخضر `<130` | أصفر `130–159` | برتقالي `160–189` | أحمر `>=190`.
6. `tc_to_hdl_ratio`: أخضر `<3.5` | أصفر `3.5–4.9` | أحمر `>=5.0`.
7. `tg_to_hdl_ratio`: أخضر `<2.0` | أصفر `2.0–3.4` | أحمر `>=3.5` (مؤشر مقاومة الأنسولين وجسيمات LDL الصغيرة الكثيفة).
8. `fasting_hours`: ساعات الصيام قبل السحب (فحص جودة العينة عند `<9` ساعات مع `TG >= 200`).
9. `age`: السن (عتبة الستاتين `40–75` وفرز الأطفال `<18`).
10. `systolic`: ضغط الدم الانقباضي (مدخل لحساب خطر ASCVD المصاحب).
11. `hba1c`: السكر التراكمي (سياق السكري والوقاية بالستاتين).
12. `cac_score`: درجة كالسيوم الشرايين التاجية (معيار فاصل للقرار المشترك).

### ب. البطاقات البصرية السبع (`colored_marker_cards`)
يولّد المحرك 7 بطاقات ملوّنة لكل من: `total_cholesterol`, `ldl_c`, `hdl_c`, `triglycerides`, `non_hdl_c`, `tc_to_hdl_ratio`, `tg_to_hdl_ratio`؛ وتشمل كل بطاقة:
- `color_zone`, `hex_color`, `bg_color`, `status_badge_ar`
- `gauge_position_pct` (`5–98%`) لرسم شريط المؤشر البصري بدقة
- `plain_arabic_meaning` (شرح عربي مبسط غير مخيف)
- `actionable_tip_ar` (نصيحة عملية قابلة للتطبيق)

---

## 4. محاور الاستبيان السريري الستة (6 Co-Designed Questionnaire Pillars)

1. **`lab_report_context_and_fasting_quality` (سياق التحليل وجودة الصيام والربط بوحدة الدهون):**
   - `lipid_assessment_id` (ربط تلقائي بسجل وحدة الدهون والكوليسترول دون إعادة إدخال)، `total_cholesterol`, `ldl_c`, `hdl_c`, `triglycerides`, `fasting_hours`, `recent_acute_illness_or_infection`.
2. **`lifestyle_baseline_and_dietary_triggers` (عادات نمط الحياة والمحفزات الغذائية):**
   - `saturated_fat_or_fried_foods_freq`, `refined_carbs_and_sugars_high`, `weekly_exercise_minutes`, `smoking_or_shisha_active`, `abdominal_obesity_present`.
3. **`patient_understanding_and_statin_readiness` (تفضيلات المريض والاستعداد للقرار المشترك):**
   - `preferred_communication_level` (`simple_patient_ar` / `detailed_clinical`), `tried_lifestyle_3_months_before`, `prior_statin_intolerance_or_fear`, `willingness_for_daily_medication`.
4. **`cardiovascular_context_for_treatment_threshold` (السياق القلبي لتحديد عتبة العلاج الدوائي):**
   - `age`, `gender`, `systolic`, `has_diabetes`, `established_ascvd`, `family_history_premature_cad`, `cac_score`.
5. **`pharmacotherapy_safety_and_drug_interactions` (سلامة العلاج الدوائي والتفاعلات):**
   - `is_pregnant_or_breastfeeding` (Category X)، `active_liver_disease_or_high_alt`, `unexplained_muscle_pain_or_high_ck`, `takes_interacting_meds_cyclosporine_macrolides`.
6. **`critical_red_flags_and_urgent_triage` (علامات الإنذار الحرجة):**
   - `acute_epigastric_pain_radiating_back` (اشتباه التهاب البنكرياس الحاد مع `TG >= 500`).

---

## 5. مصفوفة قرار الطبيب (Treatment Decision Matrix) ورايات السلامة الـ 8

### مسارات القرار الستة (`TREATMENT_DECISION_PATHWAYS`)
1. `LIFESTYLE_MODIFICATION_ONLY`: جميع المؤشرات خضراء ومنخفضة الخطورة.
2. `LIFESTYLE_FIRST_WITH_RECHECK_12W`: ارتفاع حدي/طفيف؛ تعديل نمط الحياة المكثف 8–12 أسبوعاً ثم إعادة التحليل.
3. `PHARMACOTHERAPY_SHARED_DECISION`: خطر متوسط (`INTERMEDIATE_RISK`) أو فشل محاولة تعديل نمط الحياة لمدة 3 أشهر؛ جلسة قرار مشترك بين الطبيب والمريض (أو فحص CAC).
4. `PHARMACOTHERAPY_STRONGLY_INDICATED`: خطر مرتفع (`HIGH_RISK`) أو `established_ascvd` أو `LDL >= 190` أو سكري (سن `>=40`).
5. `NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY`: حمل أو رضاعة (حظر الستاتين Category X) أو أطفال (`<18` عاماً).
6. `URGENT_PHYSICIAN_SAFETY_INTERVENTION`: `TG >= 500 mg/dL` (خطر التهاب البنكرياس) أو وجود مانع سلامة كبدي/عضلي (`ALT`/`CK`).

### رايات جودة العينة والسلامة الدوائية (`lab_quality_and_safety_flags`)
- `NON_FASTING_HIGH_TG_REPEAT_FASTING`: صيام `<9` ساعات مع `TG >= 200`.
- `ACUTE_ILLNESS_TRANSIENT_LIPID_SHIFT`: عدوى/التهاب حاد خلال 4 أسابيع.
- `STATIN_DRUG_INTERACTION_CHECK`: تداخل دوائي (`CYP3A4` / سيكلوسبورين / ماكروليد).
- `PREGNANCY_CATEGORY_X_NO_STATIN`: حمل أو رضاعة.
- `URGENT_PANCREATITIS_TG_ALERT`: `TG >= 500` (تصعيد `CRITICAL` عند `>=1000` أو ألم بطن علوي).
- `SEVERE_LDL_FH_ALERT`: `LDL >= 190 mg/dL`.
- `ORGAN_SAFETY_HOLD_CHECK_ALT_CK`: مرض كبد نشط أو آلام عضلية غير مبررة.
- `PEDIATRIC_SPECIALIST_ONLY`: السن أقل من 18 عاماً.

---

## 6. صلاحيات المراجعة والتوقيع الطبي (RBAC & HMAC-SHA256)
- التخصصات المصرح لها فقط (`INTERPRETER_SPECIALIST_ROLES`):
  `cardiologist`, `lipidologist`, `preventive_cardiologist`, `endocrinologist`, `internal_medicine_physician`, `family_medicine_physician`.
- يشترط إدخال رقم قيد سارٍ بنقابة الأطباء (`>= 5` خانات)، ويُختم القرار الطبي بتوقيع إلكتروني `HMAC-SHA256` قبل إتاحة التقرير النهائي للمريض.

---

## 7. نقاط الربط البرمجي (REST API Endpoints)
مثبتة تحت المسار `/api/chronic`:
- `GET  /api/chronic/lipid-interpreter/clinical-variables` — استرجاع المتغيرات السريرية والـ 6 محاور ودليل الألوان الـ 5.
- `POST /api/chronic/lipid-interpreter/interpret` — توليد التقرير البصري الملوّن (يدعم الربط التلقائي عبر `lipid_assessment_id` أو أحدث تقييم في وحدة الدهون).
- `GET  /api/chronic/lipid-interpreter/interpretation/:id` — استرجاع تقرير تفسير بصري محدد.
- `GET  /api/chronic/lipid-interpreter/patient/:patientId` — استرجاع سجل التقارير البصرية للمريض.
- `POST /api/chronic/lipid-interpreter/review` — اعتماد قرار الطبيب (علاج دوائي مقابل نمط حياة) وتوقيعه بـ `HMAC-SHA256`.
