# دليل إعدادات خطوط الأنابيب ومراقبة مؤشرات الأداء السحابية (GitHub Actions CI/CD)
### Health Vibe AI — CI/CD Cloud Telemetry, DORA Metrics & Production Environment Architecture

---

## 1. نظرة عامة والمعايير الهندسية

تم تصميم منظومة التكامل والنشر المستمر (**GitHub Actions CI/CD Pipeline**) لمنصة Health Vibe AI لضمان نشر البرمجيات الطبية بأعلى درجات الأمان والموثوقية، استناداً إلى:
1. **معايير DORA (DevOps Research and Assessment)** لتحقيق وتيرة نشر سريعة ومعدل أعطال منخفض واسترجاع آلي فوري.
2. **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** ومعايير **HIPAA**: عزل صارم بين بيئات الاختبار والإنتاج، وتأكيد عدم تسريب أو استخدام أي بيانات مرضية حقيقية في بيئات العرض، وتوثيق سجل تدقيق غير قابل للتلاعب (*Immutable Audit Trail*).
3. **مستوى أمان SLSA (Supply-chain Levels for Software Artifacts) Level 2/3**: توقيع رقمي للمخرجات وتوليد شهادة تكامل التشفير (*Cryptographic Attestation*).
4. **فحوصات الدخان ذاتية الشفاء (Self-Healing Smoke Probes & Automated Rollback)**: فحص واجهة المستخدم ونقاط الـ API والتخزين السحابي فور النشر مع تراجع تلقائي خلال أقل من 5 ثوان عند رصد أي خلل.

---

## 2. مصفوفة أسرار المستودع والبيئة (GitHub Repository Secrets)

| اسم السر (Secret Name) | الغرض والوصف | النطاق والبيئة (Scope) | متطلبات الصلاحية (Least-Privilege IAM) | دورية التدوير (Rotation) |
| :--- | :--- | :--- | :--- | :--- |
| `FIREBASE_SERVICE_ACCOUNT_STAGING` | حساب خدمة Google Cloud لنشر بيئة التجربة والعرض Staging | بيئة `staging` فقط | `Firebase Hosting Admin`, `Cloud Functions Developer` | كل 90 يوماً |
| `FIREBASE_SERVICE_ACCOUNT_PROD` | حساب خدمة Google Cloud لنشر بيئة الإنتاج المعتمدة | بيئة `production` فقط (محمي بموافقة إدارية) | `Firebase Hosting Admin`, `Cloud Functions Developer` | كل 90 يوماً |
| `FIREBASE_TOKEN` | رمز تفويض بديل لأداة Firebase CLI | المستودع (اختياري) | صلاحيات CLI للنشر فقط | عند الحاجة |
| `STORAGE_MONITORING_KEY` | مفتاح التحقق لمكشطة القياسات السحابية ومراقبة الـ CI/CD | المستودع وبيئات التشغيل | تشفير عالي القوة (AES/HMAC) | كل 180 يوماً |
| `CI_CD_ALERT_WEBHOOK_URL` | رابط الـ Webhook لإرسال التنبيهات الفورية (Slack / PagerDuty) | المستودع | إرسال تنبيهات الأخطاء ومؤشرات DORA | عند التحديث |

### خطوات إضافة الأسرار في GitHub:
1. التوجه إلى مستودع المشروع على GitHub: `Settings` ➡️ `Secrets and variables` ➡️ `Actions`.
2. إضافة الأسرار المشتركة في قسم **Repository secrets**.
3. التوجه إلى `Settings` ➡️ `Environments` ➡️ إنشاء بيئتي `staging` و `production`، ثم إضافة أسرار الحساب الخاصة بكل بيئة لضمان العزل التام.

---

## 3. حوكمة البيئات وقواعد حماية الفروع (GitHub Environments & Branch Protection)

```mermaid
flowchart TD
    FeatureBranch[فرع الميزة Feature Branch] -->|Pull Request| CIWorkflow[فحص CI: اختبارات + فحص أمان + فحص تسريب أسرار]
    CIWorkflow -->|Merge إلى main| StagingDeploy[نشر تلقائي لبيئة Staging]
    StagingDeploy --> SmokeStaging[فحوصات الدخان الحية 5 مجسات]
    SmokeStaging -->|نجاح وتوليد شهادة البناء| StagingGate[بوابة التحقق Staging Verification Gate]
    StagingGate -->|طلب نشر للإنتاج| ApprovalGate[موافقة المدير المسؤول Platform Admin Approval]
    ApprovalGate --> ProdDeploy[نشر بيئة الإنتاج Production]
    ProdDeploy --> SmokeProd[فحوصات الدخان الحية للإنتاج]
    SmokeProd -->|فشل أي فحص| AutoRollback[تراجع آلي فوري Self-Healing Rollback]
    SmokeProd -->|نجاح كافة الفحوصات| StableProd[إصدار إنتاج مستقر ومؤرشف]
```

### إعداد بيئة Staging:
- **المشغل**: نشر تلقائي مستمر عند كل دمج على فرع `main`.
- **المراجعة**: لا تتطلب موافقة يدوية لضمان سرعة التطوير والتجربة (*Continuous Delivery*).
- **مجموعة التزامن (Concurrency)**: `staging_deploy` مع إلغاء المهام السابقة قيد الانتظار (*cancel-in-progress: true*).

### إعداد بيئة Production:
- **المشغل**: يدوي أو مجدول أو عند إنشاء وسم إصدار جديد (*Release Tag*).
- **المراجعة المطلوبة (Required Reviewers)**: تتطلب اعتماد مسؤولين معتمدين (Platform Lead و Security Lead).
- **بوابة بيئة العرض (Staging Verification Gate)**: يتم التحقق برمجياً من نجاح واكتمال فحص إصدار Staging الأخير في تاريخ النشر، ويتم حظر النشر للإنتاج فوراً مع رمز HTTP 422 في حال عدم اجتياز البوابة.
- **مجموعة التزامن**: `production_deploy` متسلسلة غير قابلة للمقاطعة (*cancel-in-progress: false*).

---

## 4. مراقبة مؤشرات الأداء السحابية ومقاييس DORA

يقوم محرك القياسات [`backend/cicd-telemetry-service.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/cicd-telemetry-service.js) باحتساب وتتبع المقاييس الحيوية الأربعة من DORA بدقة:

### المقاييس الأربعة ومستوياتها المستهدفة:

| المقياس (DORA Metric) | طريقة الحساب الرياضية | المستهدف في Health Vibe AI | التصنيف المستهدف |
| :--- | :--- | :--- | :--- |
| **وتيرة النشر (Deployment Frequency)** | عدد عمليات النشر الناجحة أسبوعياً مقسوماً على 7 | يومياً عند الطلب (Daily on-demand) | **Elite** |
| **مهلة التغيير (Lead Time for Changes)** | الفارق الزمني بين وقت كتابة الالتزام (Commit) ووقت اكتمال نشره | أقل من 60 دقيقة | **Elite** |
| **معدل فشل التغيير (Change Failure Rate - CFR)** | نسبة عمليات النشر التي تطلبت استرجاعاً أو تصحيحاً طارئاً | **أقل من 15%** (مستهدف < 5%) | **Elite / High** |
| **زمن استعادة الخدمة (Mean Time to Restore - MTTR)** | متوسط الزمن المستغرق من لحظة اكتشاف الفشل حتى إتمام الاسترجاع | **أقل من 5 دقائق** (استرجاع آلي) | **Elite** |

---

## 5. أهداف مستوى الخدمة (SLOs) وموازنة الأخطاء (Error Budgets)

1. **جاهزية خط الأنابيب (Pipeline Availability SLO)**:
   - **الهدف**: $\ge 99.9\%$ لعمليات النشر والاسترجاع.
   - **موازنة الخطأ المسموحة**: 0.1% شهرياً.
2. **زمن فحوصات الدخان (Smoke Test Latency SLO)**:
   - **الهدف**: إتمام جميع الفحوصات الخمسة خلال أقل من 45 ثانية في المجمل، وأقل من 1500ms للمجس الواحد.
3. **أمان عدم التسريب (Zero Secret Leak SLO)**:
   - **الهدف**: 100% خلو من تسريب أي مفاتيح خاصة أو رموز سرية في الكود عبر ماسح الأمان [`scripts/secret-scan.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/secret-scan.js).

---

## 6. قاموس قياسات Prometheus و OpenMetrics

تتيح المنصة واجهة تجميع القياسات المفتوحة عبر:
`GET /api/deployments/telemetry/prometheus`

```promql
# 1. إجمالي عمليات النشر حسب البيئة والنتيجة
healthvibe_cicd_deployment_total{environment="production",status="success"} 42
healthvibe_cicd_deployment_total{environment="production",status="failed"} 1

# 2. معدل فشل التغيير اللحظي (DORA CFR)
healthvibe_dora_change_failure_rate_percent{environment="production"} 2.38

# 3. متوسط زمن مهلة التغيير بالدقائق
healthvibe_dora_lead_time_minutes{environment="production"} 18

# 4. متوسط زمن استعادة الخدمة بالثواني
healthvibe_dora_mttr_seconds{environment="production"} 45

# 5. عدد التنبيهات النشطة الحالية
healthvibe_cicd_alerts_active 0
```

### نماذج استعلامات PromQL وقواعد التنبيه:
- **تنبيه ارتفاع معدل فشل النشر عن 15%**:
  ```promql
  healthvibe_dora_change_failure_rate_percent{environment="production"} > 15
  ```
- **تنبيه تجاوز زمن استرجاع الخدمة 5 دقائق**:
  ```promql
  healthvibe_dora_mttr_seconds{environment="production"} > 300
  ```

---

## 7. الامتثال لقانون حماية البيانات المصري 151/2020 ومعايير HIPAA

1. **عزل البيانات الصارم**: بيئة Staging تستخدم مصادر بيانات افتراضية ومصطنعة بالكامل (*Synthetic Data*) وخالية تماماً من أرقام الهواتف أو الأسماء أو التقارير الطبية للمرضى الفعليين.
2. **سجل التدقيق الرقمي غير القابل للتلاعب**: يتم تسجيل كل حركة نشر واسترجاع في ملفات تدقيق مخصصة (`.deployments/staging-history.json` و `.deployments/production-history.json`) متضمنة معرف الإصدار، ورقم الالتزام، والتوقيع الرقمي للمخرجات (*SLSA rootDigest*)، والتوقيت الزمني الصارم بصيغة ISO 8601.
3. **استرجاع آلي فوري بدون فقدان بيانات**: تقتصر عمليات النشر على تحديث الكود البرمجي والاستضافة، بينما تُحفظ قواعد البيانات بشكل منفصل ومحمي بنسخ احتياطية نقطية (*Point-in-time Recovery*).
