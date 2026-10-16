# بنية خط أنابيب التكامل والنشر المستمر (GitHub Actions CI/CD Architecture)
# Health Vibe AI - Enterprise DevOps & Automated Delivery Pipeline

---

## 1. نظرة عامة والمعايير الهندسية (Architectural Overview & Engineering Principles)

تم تصميم وبناء خط أنابيب التكامل والنشر المستمر (**GitHub Actions CI/CD Pipeline**) لمنصة **Health Vibe AI** وفق أرقى المعايير الهندسية لأنظمة الرعاية الصحية الرقمية، مع التركيز على:
1. **أتمتة الفحص والاختبار (Automated Verification):** تشغيل مصفوفة اختبارات متوازية على إصدارات Node.js المتعددة (Node 20.x و Node 22.x) لضمان التوافق وعدم حدوث أعطال تراجعية.
2. **بوابات الفحص المسبق المشددة (Staging Verification Gate):** حظر النشر للإنتاج (Production) برمجياً ما لم يكن قد تم نشر واختبار الإصدار بنجاح في بيئة العرض والمحاكاة (Staging) أولاً.
3. **بيئات المعاينة الفورية لطلبات السحب (Ephemeral PR Preview Channels):** توليد قنوات استضافة مستقلة مؤقتة لكل Pull Request عبر Firebase Hosting تنتهي صلاحيتها تلقائياً بعد 7 أيام.
4. **فحوصات الدخان بعد النشر (Post-Deployment Smoke Probes):** التحقق الفوري بعد النشر من 5 محاور حيوية (الصفحة الرئيسية، ترويسات CSP، واجهة `/api/health`، جاهزية التخزين الطبي السحابي، والملفات الثابتة).
5. **الاسترجاع السريع الذاتي عند الأعطال (Automated Fast Rollback):** عند فشل أي اختبار دخان أو خلل بعد النشر، يتم تفعيل الاسترجاع التلقائي الفوري للإصدار السابق المستقر دون أي تدخل يدوي.
6. **سجل التدقيق التاريخي للعمليات (.deployments/ Audit Trails):** تسجيل كافة عمليات النشر والاسترجاع متضمنة تجزئة الـ Git Commit ورقم الإصدار وهوية البيئة ومؤشرات النجاح.
7. **التوافق القانوني والسيبراني:** الامتثال التام لمتطلبات **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** والمعايير الدولية **HIPAA** و **ISO 27001**.

---

## 2. مخطط تدفق خط الأنابيب (CI/CD Pipeline Flowchart)

```text
[ Developer Branch: feature/* ]
           │
           ▼
[ Pull Request to 'staging' or 'main' ] ──────► [ .github/workflows/preview.yml ]
           │                                             │
           ├────────────────────────┐                    ▼
           ▼                        ▼           [ Deploy PR Preview Channel ]
[ .github/workflows/ci.yml ]   [ security-scan.yml ]   [ URL: pr-123.web.app ]
  (Lint, Matrix Test, Build)     (npm audit, SAST)
           │
           ▼  (Merged to 'staging')
[ .github/workflows/staging-deploy-rollback.yml ]
           │
           ├─► Run Staging Tests & Build
           ├─► Deploy to Staging (health-vibes-staging)
           ├─► Execute Post-Deploy Smoke Probes (scripts/smoke-test.js)
           │     ├── PASS ──► Record Success in .deployments/staging-history.json
           │     └── FAIL ──► Trigger Automated Fast Rollback (scripts/rollback.js)
           │
           ▼  (Staging Verified & Approved ──► Merged to 'main' or Tagged v*.*.*)
[ .github/workflows/production-deploy.yml ]
           │
           ├─► Pre-Flight Gate: checkStagingGate()
           │     ├── Staging Unverified? ──► ❌ BLOCK PRODUCTION DEPLOYMENT
           │     └── Staging Verified?   ──► ✅ PROCEED
           ├─► Production Build & Validate Indexes (npm run build:prod)
           ├─► Deploy to Production (health-vibes-a4b3b)
           ├─► Execute Production Smoke Probes (scripts/smoke-test.js --env=production)
           │     ├── PASS ──► Release Finalized & Logged in .deployments/production-history.json
           │     └── FAIL ──► 🚨 Emergency Automatic Rollback (scripts/rollback.js --env=production)
           ▼
[ .github/workflows/release.yml ]
  (Automated Semantic Versioning Tag & Release Notes with Commit Changelog)
```

---

## 3. تفاصيل مسارات العمل السحابية (Workflow Specifications)

### 1) خط أنابيب التكامل المستمر ([`ci.yml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/.github/workflows/ci.yml))
- **المحفزات (Triggers):** أي `push` إلى فروع `main`, `staging`, `feature/**`, `release/**`، وأي `pull_request` إلى `main` و `staging`.
- **التحكم بالتزامن (Concurrency):** `group: ci-${{ github.ref }}`, `cancel-in-progress: true` (إلغاء التشغيلات القديمة عند دفع تحديثات جديدة لنفس الفرع لتوفير الموارد).
- **المهام والخطوات:**
  1. سحب الكود (`actions/checkout@v4`).
  2. إعداد مصفوفة Node.js (`20.x` و `22.x`) مع تفعيل التخزين المؤقت للحزم (`cache: 'npm'`).
  3. تثبيت الاعتماديات الجذرية واعتماديات الواجهة الخلفية (`npm ci`).
  4. التحقق من جاهزية بناء بيئتي Staging و Production (`npm run build:staging`, `npm run build:prod`).
  5. تشغيل حزمة الاختبارات الشاملة وقواعد Firebase (`npm test`).
  6. اختبار بوابات وإجراءات النشر والاسترجاع (`npm run test:staging`).
  7. التحقق من تكامل خط الأنابيب واختبارات الدخان الجافة (`npm run test:cicd`, `npm run smoke:staging -- --dry-run`, `npm run smoke:prod -- --dry-run`).

---

### 2) بيئة المعاينة الفورية لطلبات السحب ([`preview.yml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/.github/workflows/preview.yml))
- **المحفزات (Triggers):** فتح أو تحديث `pull_request` يستهدف `main` أو `staging`.
- **المهام والخطوات:**
  1. بناء أصول المعاينة عبر إعدادات بيئة المحاكاة (`npm run build:staging`).
  2. نشر قناة معاينة مخصصة عبر `FirebaseExtended/action-hosting-deploy@v0`.
  3. ربط القناة بالمعرف `pr-${{ github.event.number }}` مع فترة استبقاء أسبوع واحد (`expires: 7d`).
  4. نشر رابط المعاينة كتعليق تلقائي في الـ PR لتمكين الأطباء ومراجعي الجودة من فحص التعديلات برمجياً وسريرياً قبل الدمج.

---

### 3) خط نشر واسترجاع بيئة العرض ([`staging-deploy-rollback.yml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/.github/workflows/staging-deploy-rollback.yml))
- **المحفزات (Triggers):**
  - دفع تلقائي (`push`) إلى فرع `staging`.
  - تشغيل يدوي (`workflow_dispatch`) مع خيارات: `action` (`deploy` أو `rollback`)، `dryRun` (محاكاة بدون نشر حي)، و `targetRelease` (للرجوع لإصدار محدد).
- **التحكم بالتزامن (Concurrency):** `group: staging-operations`, `cancel-in-progress: false` (منع مقاطعة عمليات النشر لتفادي تلف الحالة).
- **المهام والخطوات:**
  1. تشغيل اختبارات Staging وتثبيت الحزم.
  2. تنفيذ النشر الفعلي عبر [`scripts/deploy.js --env=staging`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/deploy.js).
  3. تشغيل اختبار الدخان الآلي بعد النشر عبر [`scripts/smoke-test.js --env=staging`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/smoke-test.js).
  4. في حال حدوث أي خطأ في النشر أو فشل اختبارات الدخان: تفعيل خطوة الاسترجاع التلقائي الفوري (`scripts/rollback.js --env=staging`) للعودة لآخر إصدار مستقر.

---

### 4) خط النشر والإنتاج المتقدم ([`production-deploy.yml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/.github/workflows/production-deploy.yml))
- **المحفزات (Triggers):**
  - دفع إلى فرع `main` أو استصدار وسم إصدار جديد `v*.*.*`.
  - تشغيل يدوي (`workflow_dispatch`) يتضمن:
    - `action`: `deploy` أو `rollback`.
    - `dryRun`: تفعيل المحاكاة الآمنة.
    - `force`: تجاوز بوابة الـ Staging للحالات الطارئة جداً (Emergency Hotfixes).
- **بوابة التحقق الصارمة (`production-preflight`):**
  - التحقق من ملف `.deployments/staging-history.json` عبر دالة `checkStagingGate()`.
  - رفض أي نشر إنتاجي إذا لم يكن هناك إصدار ناجح ومفحوص في بيئة Staging.
  - تنفيذ بناء الأصول الإنتاجية والتأكد من الفهارس الـ 25 وقواعد الأمان.
- **النشر وفحوصات الدخان والاسترجاع الذاتي (`production-deploy`):**
  - نشر الحزم إلى مشروع الإنتاج (`health-vibes-a4b3b`).
  - تشغيل اختبارات الدخان الحية ضد النطاق الإنتاجي.
  - تفعيل **الاسترجاع التلقائي الطارئ (Emergency Automatic Rollback)** فوراً إذا فشل أي اختبار دخان، لحماية بيانات المرضى واستقرار الخدمة السريرية.

---

### 5) خط إنشاء الإصدارات وسجل التغييرات ([`release.yml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/.github/workflows/release.yml))
- **المحفزات (Triggers):** اكتمال النشر الناجح على فرع `main`.
- **المهام والخطوات:**
  1. استخراج رقم الإصدار من `package.json` وتوليد وسم زمني دلالي (`v1.0.0-YYYYMMDDHHMM`).
  2. إنشاء وثيقة `RELEASE_NOTES.md` تتضمن ملخص المكونات المعتمدة وقائمة بالـ 10 التغييرات الأخيرة (`git log`).
  3. إنشاء GitHub Release رسمي موثق عبر `softprops/action-gh-release@v2`.

---

### 6) الفحص الدوري والأمان السيبراني ([`security-scan.yml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/.github/workflows/security-scan.yml))
- **المحفزات (Triggers):** مجدول أسبوعياً (كل اثنين الساعة 02:00 UTC) وعند كل دفع أو طلب سحب لفروع `main` و `staging`.
- **المهام والخطوات:**
  1. تدقيق الثغرات البرمجية في الاعتماديات الجذرية والخلفية عبر `npm audit --audit-level=high --omit=dev`.
  2. تشغيل حزمة اختبارات الأمان والتحقق من كشف الأسرار (`npm run test:security`).
  3. التحقق من ترويسات CSP الصارمة وقواعد `storage.rules` و `firestore.rules`.

---

## 4. محرك اختبارات الدخان الميدانية ([`scripts/smoke-test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/smoke-test.js))

يقوم المحرك بتنفيذ 5 فحوصات حيوية فور اكتمال النشر:

| رقم الفحص | اسم المجس (Probe) | الهدف والتحقق | معيار النجاح |
|:---:|---|---|---|
| **1** | `index_page` | فحص الصفحة الرئيسية للواجهة | استجابة HTTP 200 واحتواء الوثيقة على وسم العنوان والوسوم الأساسية. |
| **2** | `security_headers` | فحص ترويسات الحماية وسياسة CSP | وجود `Content-Security-Policy`، `X-Content-Type-Options: nosniff`، و `X-Frame-Options: DENY`. |
| **3** | `api_health` | فحص جهوزية الخادم الخلفي (`/api/health`) | استجابة فورية بحالة `healthy`، إصدار الخدمة، واسم البيئة الفعّالة. |
| **4** | `storage_readiness` | فحص محركات التخزين الطبي والمؤشرات | التحقق من تفعيل سواقات S3/GCS/Vault وواجهة مقاييس Prometheus (`/api/storage/telemetry/prometheus`). |
| **5** | `static_assets` | فحص ملفات التكوين والواجهة الثابتة | توفر `app/config.js` وأصول PWA وملفات تعريف المنظومة. |

---

## 5. إدارة الأسرار والمتغيرات في GitHub Actions (Secrets Matrix)

| اسم السر (Secret Name) | الغرض | البيئة المستهدفة |
|---|---|---|
| `FIREBASE_TOKEN` | رمز تفويض سطر أوامر Firebase CLI للـ CI | Staging & Production |
| `FIREBASE_SERVICE_ACCOUNT_HEALTH_VIBES_STAGING` | حساب خدمة Google Cloud لنشر بيئات المعاينة PR Preview | Staging |
| `STORAGE_MONITORING_KEY` | رمز استخراج مقاييس واختبارات الدخان لمراقبة السحابة | Staging & Production |
| `STORAGE_SCANNER_WEBHOOK_KEY` | رمز خطاف فحص البرمجيات الخبيثة السحابي | Staging & Production |

---

## 6. ضوابط الحماية والتشفير والعزل (Security, Encryption & Isolation Controls)

| ضابط الحماية | المكون المنفذ | الوظيفة والمعيار المتبع |
|---|---|---|
| **مبدأ الامتيازات الأدنى (Least Privilege)** | `permissions: {}` في كافة مسارات العمل | إلغاء الصلاحيات الافتراضية الواسعة، وقصر كل مهمة على `contents: read` أو `deployments: write` منعاً لتصعيد الصلاحيات. |
| **عزل البيئات السحابية (Environment Isolation)** | `environment: staging` و `environment: production` | الفصل الصارم لمفاتيح وأسرار الاستضافة بحيث تعجز وظائف Staging عن الوصول لمشروع الإنتاج `health-vibes-a4b3b`. |
| **بوابة منع تسريب الأسرار (Zero-Leak Secret Scan)** | [`scripts/secret-scan.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/secret-scan.js) | فحص آلي استباقي في الـ CI يمنع دمج أي كود يحتوي على مفاتيح AWS، مفاتيح RSA خاصة، رموز Firebase، أو كلمات مرور. |
| **التوقيع والتصديق الرقمي للمخرجات (Artifact Attestation)** | [`scripts/artifact-integrity.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/artifact-integrity.js) | احتساب بصمة SHA-256 لكافة ملفات الكود والقواعد والفهارس، وحساب Root Digest مشفر؛ لمنع أي تلاعب (Tampering) بين البناء والنشر. |
| **قائمة مكونات البرمجيات (CycloneDX SBOM)** | [`scripts/generate-sbom.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/generate-sbom.js) | توليد وثيقة SBOM قياسية تسجل كافة الحزم والاعتماديات ومطابقتها لمتطلبات ISO 27001 وحوكمة سلاسل الإمداد البرمجية. |

---

## 7. أوامر التحقق والتشغيل المحلي (Operations Runbook)

```powershell
# 1. تشغيل اختبارات خط الأنابيب والأتمتة بالكامل:
npm run test:cicd

# 2. تشغيل اختبارات الأمان والتشفير والعزل لخط الأنابيب:
npm run test:cicd-security

# 3. تشغيل الفحص الآلي للأسرار والاعتماديات:
npm run scan:secrets

# 4. توليد وثيقة الـ SBOM وفحص سلامة المخرجات:
npm run sbom:generate
npm run integrity:verify

# 5. تشغيل اختبارات الدخان في وضع المحاكاة الجافة (Dry-Run):
npm run smoke:staging -- --dry-run
npm run smoke:prod -- --dry-run

# 6. اختبار النشر المحلي مع الاسترجاع في وضع المحاكاة:
node scripts/deploy.js --env=staging --dry-run
node scripts/rollback.js --env=staging --dry-run

# 7. تشغيل حزمة التحقق المتكاملة لبيئة Staging:
npm run test:staging
```
