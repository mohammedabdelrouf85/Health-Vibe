# المواصفة السريرية واستبيان وحدة مخاطر التجلط والسيولة (Wells Criteria / Caprini Score)
# Thrombosis & Coagulation Risk Module — Clinical Specification & Co-Designed Questionnaire

> **النسخة (Version):** `1.0.0` | **نسخة الإقرار التخصصي:** `HealthVibe-Thrombosis-Coagulation-Consent-v1.0`
> **الوحدة:** `thrombosis_and_coagulation_risk_management`
> **هيئة التصميم السريري المشترك:** استشاريو أمراض الدم والتجلط، جراحة الأوعية الدموية، القلب، الصدر، الطوارئ، والنساء والتوليد (Consultant Hematologists, Vascular Surgeons, Cardiologists, Pulmonologists, Emergency Physicians & OB/GYN).

---

## 1. المرجعيات الإرشادية والضوابط القانونية
- **Wells Criteria for DVT (2003) & NICE NG158:** التقييم السريري للجلطة الوريدية العميقة (`DVT_LIKELY >= 2` / `DVT_UNLIKELY <= 1`).
- **Wells Criteria for Pulmonary Embolism (ESC 2019 Acute PE Guidelines) + PERC Rule:** التقييم السريري للانصمام الرئوي (`PE_LIKELY > 4.0` / `PE_UNLIKELY <= 4.0`) وقاعدة الاستبعاد السريع `PERC` للفئة المنخفضة (`Wells PE < 2`).
- **Caprini VTE Risk Assessment Model (2005 / ACCP 9th–10th Ed.):** تقييم خطر الجلطات الجراحية والباطنية عبر 5 فئات (`VERY_LOW 0`، `LOW 1–2`، `MODERATE 3–4`، `HIGH 5–8`، `VERY_HIGH_EXTREME >= 9`).
- **ESC 2019 Age-Adjusted D-Dimer Cutoff:** ضبط الحد المرجعي لـ `D-Dimer` لمن تجاوزوا 50 عاماً ليصبح `العمر × 10 ng/mL FEU` بدلاً من `500` ثابتة.
- **ASH 2020–2024 Anticoagulation Safety:** سلامة الـ `INR`، فرز نقص الصفائح المحدث بالهيبارين (`HIT`)، أمان `DOACs` مع القصور الكلوي (`eGFR < 30`)، وحظر الوارفارين و`DOACs` أثناء الحمل.
- **القانون المصري رقم 151 لسنة 2020 وقانون المسؤولية الطبية:** الفرز أداة مساعدة؛ يُحظر بدء أو تعديل أو إيقاف مسيلات الدم دون مراجعة واعتماد طبيب مرخص، مع تفعيل إنذار الإسعاف **123** في حالات الطوارئ الحادة.

---

## 2. المتغيرات الحيوية والسريرية الـ 14 (`biomarkers`) ونطاقاتها الفسيولوجية

| المتغير (`id`) | الاسم بالعربية | الوحدة | النطاق الفسيولوجي | الأهمية السريرية |
| :--- | :--- | :---: | :---: | :--- |
| `age` | السن | years | `1 – 110` | مقياس Caprini + ضبط D-Dimer (>50) + PERC |
| `heart_rate_bpm` | نبض القلب | bpm | `30 – 240` | `>100` يضيف `+1.5` في Wells PE |
| `spo2_percent` | تشبع الأكسجين SpO2 | `%` | `50 – 100` | `<90%` إنذار طوارئ 123 (PE جسيم) |
| `systolic_bp` | الضغط الانقباضي | mmHg | `50 – 260` | `<90` علامة صدمة انسدادية حرجة |
| `calf_circumference_diff_cm` | فرق محيط السمانة | cm | `0 – 25` | `>= 3 cm` يضيف `+1` في Wells DVT |
| `d_dimer_ng_ml` | تحليل D-Dimer FEU | ng/mL | `10 – 50000` | المقارنة مع الحد المعدل بالعمر |
| `inr` | مؤشر السيولة INR | ratio | `0.5 – 20.0` | `>4.5` خطر نزيف؛ `>=9.0` طوارئ |
| `pt_seconds` | زمن البروثرومبين PT | sec | `6 – 150` | متابعة المسار الخارجي للتجلط |
| `aptt_seconds` | زمن aPTT | sec | `15 – 250` | متابعة الهيبارين ومضادات التخثر الذئبية |
| `platelets_k_ul` | الصفائح الدموية | `x10^3/uL` | `2 – 2000` | `<50` مانع سيولة؛ `<150` مع هيبارين = اشتباه HIT |
| `hemoglobin_g_dl` | الهيموجلوبين Hb | g/dL | `3 – 24` | فحص الأنيميا والنزيف الخفي |
| `egfr` | وظائف الكلى eGFR | mL/min | `3 – 160` | `<30` تنبيه أمان DOACs |
| `bmi` | مؤشر كتلة الجسم | kg/m2 | `10 – 85` | `>25` يضيف `+1` في Caprini |
| `bleeding_history_score` | مؤشر خطر النزيف | points | — | الموازنة السريرية بين التجلط والنزيف |

---

## 3. محاور الاستبيان السريري الستة (6 Co-Designed Questionnaire Pillars)
1. **`acute_vte_and_pe_red_flags`:** ضيق التنفس المفاجئ/ألم الصدر، الإغماء، السعال الدموي، النزيف النشط الحاد، النبض، الأكسجين، الضغط.
2. **`wells_dvt_clinical_criteria`:** المعايير الـ 10 لـ Wells DVT شاملة خصم `-2` للتشخيص البديل المرجح.
3. **`wells_pe_clinical_criteria`:** المعايير الـ 7 لـ Wells PE وقاعدة الاستبعاد `PERC`.
4. **`caprini_thrombosis_risk_factors`:** عوامل 1 و2 و3 و5 نقاط (الجراحة، الرقود، القسطرة المركزية، القابلية الوراثية للتجلط، السكتة، كسور الحوض/الفخذ، إصابة الحبل الشوكي).
5. **`coagulation_labs_and_anticoagulation_profile`:** `D-Dimer`, `INR`, `PT`, `aPTT`, `Platelets`, `Hb`, ونوع مسيل الدم الحالي (`warfarin`, `doac_apixaban_rivaroxaban`, `lmwh_enoxaparin`, `unfractionated_heparin`, `antiplatelet`).
6. **`bleeding_risk_and_special_populations`:** الحمل/النفاس (`<= 6` أسابيع)، الإجهاض المتكرر (`APS`)، `eGFR`، تاريخ النزيف المعدي/الدماغي، والتعرض للهيبارين خلال 14 يوماً (`HIT`).

---

## 4. درجات الإلحاح والإنذارات السريرية (Urgency Tiers & Safety Alerts)
- `EMERGENCY_123_IMMEDIATE_ER`: صدمة انسدادية/PE جسيم (`SBP < 90` أو `SpO2 < 90%` أو إغماء)، أو نزيف نشط حاد، أو `INR >= 9.0` -> **اتصال فوري بالإسعاف 123**.
- `URGENT_SPECIALIST_REVIEW_HOURS`: `Wells PE > 4`، `HIT`، صفائح `<50`، أو اشتباه PE حاد.
- `HIGH_PRIORITY_SAME_DAY_WORKUP`: `Wells DVT >= 2`، `Caprini >= 5`، `INR > 4.5`، `D-Dimer` مرتفع، حمل مع وارفارين/DOAC، أو `eGFR < 30` مع DOAC.
- `MODERATE_PROPHYLAXIS_REVIEW`: `Caprini 3–4` أو `INR < 2.0` مع وارفارين.
- `ROUTINE_LOW_RISK`: خطر منخفض و`PERC` سلبي.

---

## 5. صلاحيات المراجعة العاجلة والتوقيع الطبي (`RBAC & HMAC-SHA256`)
- التخصصات المصرح لها (`THROMBOSIS_SPECIALIST_ROLES`):
  `hematologist`, `vascular_surgeon`, `cardiologist`, `pulmonologist`, `emergency_medicine_physician`, `internal_medicine_physician`, `obstetrician_gynecologist`.
- يشترط قيد نقابة الأطباء المصرية (`>= 5` خانات) ويُختم القرار بتوقيع `HMAC-SHA256`.

---

## 6. نقاط الربط البرمجي (REST API Endpoints)
مثبتة تحت `/api/chronic`:
- `GET  /api/chronic/thrombosis-coagulation/clinical-variables`
- `POST /api/chronic/thrombosis-coagulation/assess`
- `GET  /api/chronic/thrombosis-coagulation/assessment/:id`
- `GET  /api/chronic/thrombosis-coagulation/patient/:patientId`
- `POST /api/chronic/thrombosis-coagulation/review`
