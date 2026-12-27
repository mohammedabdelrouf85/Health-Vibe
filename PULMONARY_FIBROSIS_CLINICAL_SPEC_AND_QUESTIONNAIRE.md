# المواصفة السريرية واستبيان توسعة وحدة الصدر لتشمل التليف الرئوي (IPF / ILD & FVC)
# Pulmonary Fibrosis Expansion — Clinical Specification & Co-Designed Questionnaire

> **النسخة (Version):** `1.0.0` | **نسخة الإقرار التخصصي:** `HealthVibe-Pulmonary-Fibrosis-ILD-Consent-v1.0`
> **الوحدة:** `pulmonary_fibrosis_ipf_ild_expansion`
> **هيئة التصميم السريري المشترك:** استشاريو الأمراض الصدرية والتليف الرئوي، الأشعة الصدرية، الروماتيزم والمناعة (CTD-ILD)، والرعاية المركزة والطوارئ (Consultant Pulmonologists, ILD/IPF Specialists, Thoracic Radiologists, Rheumatologists & Critical Care Physicians).

---

## 1. المرجعيات الإرشادية والضوابط القانونية
- **ATS/ERS/JRS/ALAT 2022–2024:** الدليل الإرشادي الرسمي للتليف الرئوي مجهول السبب (`IPF`) والتليف الرئوي المتصاعد (`PPF`).
- **GAP Index & Staging System (Ley et al., Ann Intern Med):** تصنيف الخطورة عبر النوع، السن، `FVC % predicted`، و`DLCO % predicted` (المراحل I–III).
- **ERS/ATS Spirometry Standard:** متابعة التراجع المطلق والنسبي لـ `FVC` وحساب الميل السنوي بالملليلتر/سنة (`mL/year`).
- **ACR/CHEST CTD-ILD & Antifibrotic Safety:** فرز أمراض المناعة الذاتية والتعرضات المهنية/البيئية (غبار السيليكا، الأسبستوس، الطيور والحمام، العفن) ومتابعة سلامة `Nintedanib / Pirfenidone`.
- **القانون المصري لحماية البيانات الشخصية رقم 151 لسنة 2020 وقانون المسؤولية الطبية:** التقييم أداة مساعدة؛ بدء أو تعديل مضادات التليف أو الأكسجين المنزلي يتطلب مراجعة استشاري الأمراض الصدرية المرخص، مع تفعيل طوارئ **الإسعاف 123** عند `SpO2 < 88%` أو النوبة الحادة `AE-IPF`.

---

## 2. المتغيرات الحيوية والسريرية الـ 14 (`biomarkers`) ونطاقاتها الفسيولوجية

| المتغير (`id`) | الاسم بالعربية | الوحدة | النطاق الفسيولوجي | الأهمية السريرية |
| :--- | :--- | :---: | :---: | :--- |
| `age` | السن | years | `12 – 110` | مؤشر `GAP` (`<=60: 0` \| `61–65: +1` \| `>65: +2`) |
| `fvc_percent_predicted` | السعة الحيوية القسرية `FVC` | `%` | `15 – 150` | شدة التليف ومؤشر `GAP` (`>75%: 0` \| `50–75%: +1` \| `<50%: +2`) |
| `baseline_fvc_percent_predicted` | قراءة `FVC` المرجعية السابقة | `%` | `15 – 150` | هبوط مطلق `>=5%` خلال 12 شهراً = معيار `PPF` |
| `fvc_liters` | السعة الحيوية `FVC` باللتر | `L` | `0.4 – 8.0` | حساب معدل التراجع السنوي (`mL/year`) |
| `baseline_fvc_liters` | قراءة `FVC` المرجعية باللتر | `L` | `0.4 – 8.0` | هبوط `>=200 mL/year` يؤكد التراجع الملحوظ |
| `months_since_baseline_fvc` | الفترة منذ القراءة المرجعية | months | `0.5 – 60` | تطبيع معدل التراجع السنوي |
| `dlco_percent_predicted` | سعة انتشار الغاز `DLCO` | `%` | `5 – 150` | مؤشر `GAP` (`>55%: 0` \| `36–55%: +1` \| `<=35%: +2` \| تعذّر الاختبار: `+3`) |
| `baseline_dlco_percent_predicted` | قراءة `DLCO` المرجعية | `%` | `5 – 150` | هبوط مطلق `>=10%` يحقق المعيار الفسيولوجي لـ `PPF` |
| `spo2_rest_percent` | تشبع الأكسجين بالراحة | `%` | `50 – 100` | `<88%` إنذار طوارئ **123** / أكسجين منزلي `LTOT` |
| `spo2_exertional_nadir_percent` | أدنى تشبع أكسجين بالمجهود | `%` | `45 – 100` | `<88%` أثناء `6MWT` = نقص أكسجة حركي |
| `six_mwt_distance_meters` | مسافة المشي 6 دقائق `6MWD` | `m` | `0 – 900` | مؤشر القدرة الوظيفية ومتابعة الاستجابة |
| `mmrc_dyspnea_grade` | مقياس ضيق التنفس `mMRC` | `0–4` | `0 – 4` | `>=2` يُحتسب مع تفاقم الأعراض في `PPF` |
| `alt_u_l` | إنزيم الكبد `ALT` | `U/L` | `5 – 1500` | `>=120 U/L` (~3x ULN) = تنبيه تعليق مضاد التليف |
| `echo_rvsp_mmhg` | ضغط الشريان الرئوي `RVSP` | `mmHg` | `10 – 140` | `>=40 mmHg` اشتباه `PH-ILD` |

---

## 3. محاور الاستبيان السريري الستة (6 Co-Designed Questionnaire Pillars)

1. **`ae_ipf_and_hypoxia_red_flags` (إنذارات النوبة الحادة AE-IPF ونقص الأكسجة الحرج — طوارئ 123):**
   - `acute_worsening_dyspnea_lt_30d`, `new_fever_or_hypoxemic_distress`, `spo2_rest_percent`, `spo2_exertional_nadir_percent`.
2. **`chronic_ild_symptoms_and_exam` (الأعراض المزمنة للتليف الرئوي ومقياس mMRC):**
   - `chronic_dry_cough`, `progressive_exertional_dyspnea`, `mmrc_dyspnea_grade`, `velcro_bibasilar_crackles`, `digital_clubbing`, `symptom_duration_months`.
3. **`spirometry_fvc_dlco_longitudinal_tracking` (متابعة السعة الحيوية FVC وانتشار الغاز DLCO):**
   - `fvc_percent_predicted`, `baseline_fvc_percent_predicted`, `fvc_liters`, `baseline_fvc_liters`, `months_since_baseline_fvc`, `dlco_percent_predicted`, `baseline_dlco_percent_predicted`, `dlco_unable_to_perform_severe`.
4. **`hrct_pattern_and_ppf_radiology` (نمط الأشعة المقطعية HRCT وتطور التليف الإشعاعي):**
   - `hrct_pattern` (`uip_definite`, `uip_probable`, `indeterminate_for_uip`, `alternative_nsip_or_hp`, `not_performed`), `radiological_progression_hrct`, `echo_rvsp_mmhg`.
5. **`etiology_exposures_and_ctd_screen` (الأسباب الثانوية والتعرضات المهنية والمناعية CTD-ILD):**
   - `autoimmune_ctd_symptoms`, `occupational_or_antigen_exposure`, `smoking_history`, `fibrogenic_drug_exposure`.
6. **`antifibrotic_therapy_and_liver_safety` (علاج مضادات التليف وسلامة الكبد والحمل):**
   - `current_antifibrotic` (`none`, `nintedanib`, `pirfenidone`, `immunosuppressant_ctd_ild`), `alt_u_l`, `ast_u_l`, `severe_gi_diarrhea_or_rash`, `is_pregnant_or_breastfeeding`.

---

## 4. جداول التصنيف المرجعية

### أ. مراحل مؤشر GAP (`gap_staging_table`)
| المرحلة | مجموع النقاط | التفسير السريري |
| :--- | :---: | :--- |
| `STAGE_I` | `0 – 3` | خطورة منخفضة — متابعة دورية كل 3–6 أشهر |
| `STAGE_II` | `4 – 5` | خطورة متوسطة — متابعة لصيقة وتقييم مضادات التليف والتأهيل الرئوي |
| `STAGE_III` | `6 – 8` | خطورة عالية — لجنة `ILD MDT` وتقييم مبكر لزراعة الرئة |

### ب. معايير التليف الرئوي المتصاعد (`PPF Criteria — ATS/ERS 2022–2024`)
يتحقق معيار `PPF` بتوافر **محورين من 3 محاور خلال 12 شهراً** (أو هبوط مطلق في `FVC >= 10%` منفرداً):
1. تفاقم الأعراض التنفسية (`progressive_exertional_dyspnea` مع `mMRC >= 2`).
2. تراجع فسيولوجي (هبوط `FVC` المطلق `>= 5%` أو النسبي `>= 10%` أو `DLCO >= 10%` أو ميل `<= -200 mL/year`).
3. تطور إشعاعي واضح على أشعة `HRCT`.

### ج. المرفقات التشخيصية المدعومة (`diagnostic_attachments_supported`)
- `SPIROMETRY_FVC_DLCO_PFT` (تقرير وظائف التنفس الكامل)
- `HRCT_CHEST_REPORT` (تقرير الأشعة المقطعية عالية الدقة على الصدر)
- `SIX_MINUTE_WALK_TEST_6MWT` (تقرير اختبار المشي 6 دقائق وتشبع الأكسجين)
- `ECHO_RVSP_AND_AUTOIMMUNE_PANEL` (إيكو القلب وتحاليل المناعة الذاتية وإنزيمات الكبد)

---

## 5. صلاحيات المراجعة والتوقيع الطبي (`RBAC & HMAC-SHA256`)
- التخصصات السبعة المصرح لها (`PF_SPECIALIST_ROLES`):
  `pulmonologist`, `ild_specialist`, `thoracic_radiologist`, `rheumatologist`, `internal_medicine_physician`, `critical_care_physician`, `emergency_medicine_physician`.
- يشترط قيد نقابة الأطباء المصرية (`>= 5` خانات) ويُختم القرار بتوقيع إلكتروني `HMAC-SHA256`.

---

## 6. نقاط الربط البرمجي (REST API Endpoints)
مثبتة تحت المسار `/api/chronic`:
- `GET  /api/chronic/pulmonary-fibrosis/clinical-variables`
- `POST /api/chronic/pulmonary-fibrosis/assess`
- `GET  /api/chronic/pulmonary-fibrosis/assessment/:id`
- `GET  /api/chronic/pulmonary-fibrosis/patient/:patientId/dashboard`
- `POST /api/chronic/pulmonary-fibrosis/predict-ml`
- `GET  /api/chronic/pulmonary-fibrosis/model-benchmark`
- `POST /api/chronic/pulmonary-fibrosis/review`
