# دليل المطورين والتوثيق التقني الشامل (Health Vibe AI - Developer Documentation)
## Comprehensive Developer, ML Training & Clinical Module Expansion Guide

---

### 1. نظرة عامة والمعمارية التقنية (System Architecture)

يعتمد نظام **Health Vibe AI** على معمارية معيارية مفصولة ومنسقة تضمن الأداء الفائق والامتثال السريري الصارم:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           HEALTH VIBE AI ARCHITECTURE                       │
├─────────────────────────────────────────────────────────────────────────────┤
│  1. Frontend Client (SPA)      : Vanilla JS / Modern CSS / HTML5            │
│     - Port: 3000               : Portals: Patient, Doctor, KPI, Sandbox     │
│                                                                             │
│  2. Core API Gateway (Node.js) : Express REST Engine                        │
│     - Port: 4000               : Rules Engine, Governance, Auth, SRE Telemetry│
│                                                                             │
│  3. ML Inference Microservice  : Python FastAPI + Scikit-Learn / PyTorch   │
│     - Port: 8000               : Platt-Calibrated Singleton Model Service   │
│                                                                             │
│  4. Local Datastores (Emulators): Firebase Local Suite                      │
│     - Firestore: 8080          : Document DB (Patients, Cases, Audits)      │
│     - Auth Emulator: 9099      : RBAC & ID Token Verification               │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

### 2. التشغيل المحلي للمشروع (Local Development Setup)

#### 2.1. المتطلبات الأساسية (Prerequisites)
- **Node.js**: الإصدار `v20.x` أو أعلى (موصى به `LTS`).
- **Python**: الإصدار `3.11` أو `3.12` أو `3.13`.
- **Firebase CLI**: لتشغيل محاكيات قواعد البيانات محلياً (`npm install -g firebase-tools`).

#### 2.2. إعداد متغيرات البيئة (Environment Configuration)
قم بنسخ ملف الإعدادات المرجعي وتعديل القيم حسب الحاجة:
```bash
# إنشاء ملف البيئة المحلي
cp backend/.env.example backend/.env
```

#### 2.3. فحص الجاهزية المحلية آلياً (Automated Environment Healthcheck)
يوفر المشروع أداة فحص آلية لفحص المتطلبات والمنافذ:
```bash
npm run dev:check
```
يقوم هذا الأمر بفحص إصدار Node.js، ملف `.env`، أوزان نموذج الذكاء الاصطناعي، وجاهزية سجل الحوكمة السريرية.

#### 2.4. تشغيل الخدمات محلياً (Starting Services)
```bash
# 1. تشغيل محاكيات Firebase (في نافذة طرفية أولى):
firebase emulators:start --only firestore,auth

# 2. تشغيل خادم الـ Express الخلفي (في نافذة طرفية ثانية):
node backend/server.js
# الخادم يعمل افتراضياً على: http://localhost:4000

# 3. تشغيل خدمة الـ FastAPI لفرز تعلم الآلة (في نافذة طرفية ثالثة - اختياري):
uvicorn backend.fastapi_service.main:app --host 0.0.0.0 --port 8000 --reload

# 4. فتح واجهة الويب في المتصفح:
# افتح الملف app/index.html أو استخدم أي خادم ويب ثابت على المنفذ 3000.
```

#### 2.5. تشغيل حزم الاختبارات البرمجية (Running Test Suites)
```bash
# تشغيل كافة اختبارات النظام الشاملة:
npm test

# تشغيل اختبارات بيئة الاختبار المعزولة للمراجع الطبي:
node --test tests/clinical_staging_sandbox_*.test.js

# تشغيل اختبارات أدوات المطورين:
npm run test:dev-docs
```

---

### 3. مسار تدريب النموذج ومعايرته (ML Model Training & Calibration Pipeline)

يعتمد فرز الحالات في Health Vibe AI على مزيج من القواعد السريرية الصارمة ونموذج إحصائي معاير احتمالياً (**Platt-Scaled Calibration**):

```mermaid
graph TD
    A["dataset/generate_datasets.js"] -->|"Zero-PHI Generation"| B["dataset/development_dataset.json"]
    B --> C["Feature Extraction & Standardization"]
    C --> D["Model Training & Optimization"]
    D --> E["Platt Scaling Calibration (Temperature T)"]
    E --> F["Evaluation on Held-Out dataset/evaluation_dataset.json"]
    F --> G["Compute Cryptographic SHA-256 Weight Hash"]
    G --> H["Register in Shared Memory Singleton (ML_MODEL_SINGLETON)"]
```

#### 3.1. توليد البيانات الاصطناعية منزوعة الهوية (Zero-PHI Dataset Generation)
لضمان الامتثال التام لقانون حماية البيانات الشخصية المصري **151 لسنة 2020**:
```bash
node dataset/generate_datasets.js
```
ينتج عن هذا الأمر:
- `dataset/development_dataset.json`: بيانات التدريب والتطوير المعيارية ($N=80$).
- `dataset/evaluation_dataset.json`: بيانات التقييم المحجوبة بالكامل ($N=80$) لضمان عدم حدوث أي تسريب بيانات (Zero Leakage).

#### 3.2. تشغيل مسار التدريب والمعايرة الاحتمالية (Training Simulation)
يوفر المشروع أمراً برمجياً مباشراً لمحاكاة تدريب وضبط النموذج واستخراج بصمة التشفير:
```bash
npm run dev:train-model -- --specialty respiratory --epochs 10
```
**المخرجات الناتجة تشمل:**
- معامل درجة حرارة المعايرة الاحتمالية (Calibration Temperature $T$): لحساب الاحتمالات الموثوقة وتقليل خطأ المعايرة المتوقع ($ECE < 0.03$).
- بصمة التشفير التوافقية `SHA-256 Weight Hash` لتسجيلها في متغير البيئة `ML_MODEL_SINGLETON_WEIGHT_HASH`.

#### 3.3. تحميل النموذج في الذاكرة المشتركة (Preloaded Shared Singleton)
يتم تحميل أوزان النموذج مرة واحدة فقط عند بدء تشغيل الخادم في ذاكرة مشتركة (`MLModelSingletonService`)، مما يقلل زمن استجابة التقييم ($p95 < 15\text{ms}$) ويمنع تكرار حجز الذاكرة مع كل طلب فحص.

---

### 4. دليل إضافة وحدة مرضية / تخصص سريري جديد (Adding a New Specialty Module)

يتبع إضافة أي تخصص سريري جديد (مثل: داء السكري `diabetes_mellitus`، أو أمراض القلب والأوعية الدموية `cardiac_ascvd`) خطة هندسية موحدة تضمن الأمان وعدم حدوث أعطال تراجعية.

#### 4.1. المتطلبات السريرية الإلزامية (Clinical Prerequisites)
1. **طبيب استشاري معتمد**: تحديد التخصص السريري المسؤول (مثل: Consultant Endocrinologist).
2. **المؤشرات الحيوية والأعراض التحذيرية الحرجة (Red Flags)**:
   - تحديد الأعراض التي تفرض تصنيفاً طارئاً فورياً (`emergency`) وتفعيل صمام الأمان لمنع تخفيضها.
3. **حالات افتراضية معيارية (Canonical Zero-PHI Archetypes)**:
   - إنشاء 4 حالات على الأقل تمثل (طوارئ حرجة، حالة غير مستقرة، حالة خفيفة، وحالة سليمة).

#### 4.2. التوليد الآلي للوحدة المرضية عبر الـ Scaffolder CLI
يوفر النظام أداة توليد برمجية متكاملة تنشئ هيكل الخدمة، الأسئلة، القواعد، والاختبارات بضغطة زر:
```bash
npm run dev:scaffold -- --id diabetes_mellitus --name-en "Diabetes Mellitus" --name-ar "داء السكري" --specialist "Endocrinologist"
```

ينتج عن هذا الأمر ملفات متكاملة مبنية وفق أفضل الممارسات:
- `backend/diabetes_mellitus-service.js`: كود خدمة الفرز مع معالجة النطاقات الفسيولوجية.
- `backend/data/diabetes_mellitus_questions.json`: مخطط الأسئلة السريرية ثنائي اللغة وأوزانها.
- `backend/data/diabetes_mellitus_ruleset.json`: مصفوفة القواعد السريرية الموقعة تشفيرياً بـ SHA-256.
- `tests/diabetes_mellitus_clinical_module.test.js`: قالب اختبارات التحقق من عدم الانحدار.

#### 4.3. ربط الوحدة بسجل الحوكمة السريرية ([`backend/clinical-rules-governance.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/clinical-rules-governance.js))
قم بتسجيل معرف الوحدة الجديدة ضمن السجل المعتمد:
```javascript
registerRuleset({
  rulesetId: 'diabetes_mellitus-triage',
  specialty: 'diabetes_mellitus',
  activeVersion: '1.0.0',
  versions: {
    '1.0.0': diabetesRuleset
  }
});
```

#### 4.4. اختبار الوحدة الجديدة في بيئة الاختبار المعزولة (Clinical Staging Sandbox)
قبل إطلاق أي تعديل للإنتاج، يستخدم الطبيب المراجع رابط بيئة الفحص:
```
/staging/clinical-sandbox?sid=...&token=...
```
حيث يمكنه تجربة القواعد والأسئلة الجديدة ومقارنتها بنسبة التطابق ($Concordance \ge 95\%$) دون أي مساس ببيانات المرضى الحقيقية.

---

### 5. ضوابط الأمان وحماية البيانات (Security & Statutory Compliance)
- **قانون حماية البيانات الشخصية المصري 151 لسنة 2020**: يمنع منعاً باتاً إدراج أرقام قومية أو هواتف أو إيميلات في أي ملفات تجريبية أو اختبارات.
- **صمام الأمان السريري (Safety Guardrail)**: ترفض أنظمة الحوكمة أي مسودة تحاول تخفيض أولوية الحالات الحرجة المشخصة بأعراض الخط الأحمر.
- **عدم الاعتماد التشخيصي النهائي (Human-in-the-Loop)**: يصنف النظام كأداة دعم فرز ذكية (Triage Decision Support)، ويتطلب إصدار التقارير الطبية المعتمدة ومراجعة الوصفات توقيعاً رسمياً من طبيب مرخص.

---

### 6. إعدادات السحابة والمراقبة الحية (Cloud Configuration & SRE Observability)

#### 6.1. مواصفات بيئات التشغيل وفق مبادئ التطبيقات الحديثة (12-Factor App)
يدعم النظام التهيئة عبر البيئات الثلاث المتطابقة:

| البيئة (Environment) | ملف الإعدادات | مشروع Firebase | عزل الذاكرة المشتركة | وضع الـ Emulator |
|---|---|---|---|---|
| **Development** | `.env.development.local` | `health-vibes-dev` | Tier 1 (RAM Local) | نشط (Firestore: 8080, Auth: 9099) |
| **Staging** | `.env.staging` | `health-vibes-staging` | Tier 2 (Redis Cluster) | معطل (سحابة معزولة بالكامل) |
| **Production** | Secret Manager / `.env` | `health-vibes-a4b3b` | Tier 3 (Encrypted Sharded) | معطل (أعلى معايير الحماية والتشفير) |

#### 6.2. مؤشرات الأداء الحيوية في السحابة (Prometheus & OpenMetrics)
تتيح نقطة النهاية `GET /metrics/dev-tools` بث المؤشرات بصيغة Prometheus القياسية لتغذية Grafana و Datadog:

- `healthvibe_dev_scaffold_runs_total{status="success|failure"}`: معدل عمليات توليد الوحدات السريرية ومؤشرات النجاح والفشل.
- `healthvibe_dev_training_runs_total`: إجمالي دورات تدريب النماذج الحتمية.
- `healthvibe_dev_training_duration_seconds`: متوسط وقت تدريب ومعايرة النموذج الرياضي.
- `healthvibe_dev_zero_phi_violations_blocked_total`: عدد محاولات تسريب الهويات المحظورة طبقاً للقانون 151/2020.
- `healthvibe_dev_slo_availability_pct`: النسبة المئوية لتحقيق اتفاقية مستوى الخدمة (SLO $\ge 99.9\%$).

#### 6.3. واجهة ملخص الـ SRE وميزانية الأخطاء (Error Budget)
يمكن الاستعلام عن الحالة التشغيلية وميزانية الأخطاء اللحظية عبر:
```bash
curl -s http://localhost:4000/api/monitoring/dev-tools | jq .slo
```
الاستجابة النموذجية:
```json
{
  "availabilityPct": 100.0,
  "targetAvailabilityPct": 99.9,
  "errorBudgetRemainingPct": 100.0,
  "status": "HEALTHY"
}
```

---

### 7. خط أنابيب التكامل والنشر المستمر (CI/CD Pipeline Automation)

يتم تشغيل خط الأنابيب الآلي الموثق في [`.github/workflows/developer-tooling-ci.yml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/.github/workflows/developer-tooling-ci.yml) عند كل Push أو Pull Request:
1. **فحص البيئة المحلية (Check-Env):** فحص توافقية Node.js (18.x, 20.x, 22.x).
2. **التدقيق الأمني الخماسي (5-Pillar Security Audit):** فحص تسريب المفاتيح والهويات.
3. **تدريب النموذج الحتمي (Deterministic ML Training):** التحقق من معايرة بلات وبصمات الأوزان.
4. **تنفيذ حزم الاختبارات التعاقدية الكاملة (All Test Suites):**
   ```bash
   node --test tests/developer_documentation_*.test.js
   ```
5. **منع النشر في حالة الانحدار (Zero Regression Guarantee):** يتم إيقاف خط النشر تلقائياً إذا فشل أي عقد من العقود الثمانية.
