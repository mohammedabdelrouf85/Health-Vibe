# دليل إعداد التخزين السحابي للملفات الطبية ومراقبة الأداء في السحابة
# Health Vibe AI - Enterprise Medical Cloud Object Storage Configuration & Telemetry Guide

---

## 1. نظرة عامة والمعايير الهندسية (Overview & Architectural Principles)

تم تصميم وبناء بنية التخزين السحابي للملفات الطبية في منصة **Health Vibe AI** وفق مبدأ **انعدام الثقة (Zero-Trust Cloud Storage)** وعزل البيانات التام **Multi-Tenant & Category Isolation**.

تتضمن هذه المنظومة ثلاثة حاويات تخزين سحابية معزولة ومشفرة بالمفاتيح المدارة بواسطة العميل (KMS CMK / CMEK):
1. **حاوية تقارير الـ PDF الطبية (`medical-reports`):** مخصصة لتقارير الفحوصات والتشخيصات المعتمدة وتقارير الخروج (بحد أقصى 15 ميجابايت).
2. **حاوية وثائق وتراخيص الأطباء (`doctor-credentials`):** مخصصة لكارنيهات النقابة وتراخيص مزاولة المهنة والشهادات العلمية والبطاقات الشخصية (بحد أقصى 20 ميجابايت).
3. **حاوية صور الأشعة والتحاليل الطبية (`diagnostic-images`):** مخصصة لصور الأشعة السينية وأشعة الرنين والموجات الصوتية وصور الدم مع دعم صيغ DICOM الطبية (بحد أقصى 50 ميجابايت).

تتوافق هذه البنية كلياً مع:
- **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** (المواد 8، 12، 14 الخاصة بالبيانات الطبية الحساسة والتشفير والاحتفاظ).
- **قانون المنشآت الطبية المصري رقم 51 لسنة 1981** (الاحتفاظ القانوني الإلزامي بالسجلات الطبية لمدة 15 عاماً).
- **المعايير الدولية HIPAA و ISO 27001**.

---

## 2. جدول متغيرات البيئة السحابية (Environment Variables Matrix)

| المتغير السحابي | الوصف والغرض | البيئة التطويرية (Dev) | بيئة الاختبار (Staging) | بيئة الإنتاج (Production) |
|---|---|---|---|---|
| `MEDICAL_STORAGE_PROVIDER` | محرك التخزين السحابي الفعّال | `local_encrypted_vault` | `aws_s3` أو `google_cloud_storage` | `aws_s3` أو `google_cloud_storage` |
| `STORAGE_BUCKET_MEDICAL_REPORTS` | اسم حاوية تقارير الـ PDF | `local-medical-reports` | `healthvibe-stg-medical-reports-vault` | `healthvibe-prod-medical-reports-vault` |
| `STORAGE_BUCKET_DOCTOR_CREDENTIALS` | اسم حاوية وثائق الأطباء | `local-doctor-credentials` | `healthvibe-stg-doctor-credentials-vault` | `healthvibe-prod-doctor-credentials-vault` |
| `STORAGE_BUCKET_DIAGNOSTIC_IMAGES` | اسم حاوية الأشعة والتحاليل | `local-diagnostic-images` | `healthvibe-stg-diagnostic-images-vault` | `healthvibe-prod-diagnostic-images-vault` |
| `MEDICAL_STORAGE_ENCRYPTION_SECRET` | مفتاح التشفير المتماثل المحلي (AES-256) | 32-byte secure key | 32-byte secure key | مدار عبر AWS Secrets Manager |
| `STORAGE_SIGNING_KEY` | مفتاح توقيع روابط التحميل المسبقة (HMAC) | 32-byte HMAC secret | 32-byte HMAC secret | مدار عبر GCP Secret Manager |
| `KMS_KEY_REPORTS_ALIAS` | معرّف مفتاح التشفير KMS للتقارير | `alias/local-dev-key` | `alias/healthvibe-stg-reports-cmk` | `arn:aws:kms:eu-central-1:123456789012:key/...` |
| `KMS_KEY_CREDENTIALS_ALIAS` | معرّف مفتاح التشفير KMS لوثائق الأطباء | `alias/local-dev-key` | `alias/healthvibe-stg-credentials-cmk` | `arn:aws:kms:eu-central-1:123456789012:key/...` |
| `KMS_KEY_DIAGNOSTICS_ALIAS` | معرّف مفتاح التشفير KMS لصور الأشعة | `alias/local-dev-key` | `alias/healthvibe-stg-diagnostics-cmk` | `arn:aws:kms:eu-central-1:123456789012:key/...` |
| `AWS_REGION` | إقليم AWS السحابي | `eu-central-1` | `eu-central-1` (Frankfurt) | `eu-central-1` (Frankfurt) |
| `STORAGE_SCANNER_WEBHOOK_KEY` | رمز مصادقة خطاف الفحص الأمني السحابي | `healthvibe-dev-armor-key` | `stg-cloud-armor-secret` | High-Entropy 64-char Secret |
| `STORAGE_MONITORING_KEY` | رمز تفويض جرد المؤشرات ومكشطة Prometheus | `healthvibe-dev-telemetry-key` | `stg-prometheus-scraper-token` | High-Entropy 64-char Secret |

---

## 3. إعدادات الحاويات والتشفير في السحابة (Cloud Buckets & Encryption Config)

### أ) إعدادات AWS S3 المشددة:
1. **فرض التشفير عبر KMS CMK:**
   - رفض رفع أي كائن بدون ترويسة التشفير `x-amz-server-side-encryption: aws:kms`.
   - استخدام مفاتيح مشفرة مستقلة لكل حاوية لضمان الفصل التام لمجالات التشفير (Blast Radius Containment).
2. **منع الاتصالات غير المشفرة (Enforce TLS 1.3):**
   - سياسة Bucket Deny صريحة لأي طلب لا يحمل الترويسة `aws:SecureTransport: true`.
3. **حظر الوصول العام (Block All Public Access):**
   - تفعيل الخيارات الأربعة:
     - `BlockPublicAcls: true`
     - `IgnorePublicAcls: true`
     - `BlockPublicPolicy: true`
     - `RestrictPublicBuckets: true`
4. **سياسة الاستبقاء القانوني (15-Year Retention Lifecycle):**
   - حفظ الملفات الطبية في فئة التخزين النشط `STANDARD` لمدة سنة، ثم النقل التلقائي إلى `GLACIER` حتى انتهاء 15 سنة (5,475 يوماً).

### ب) إعدادات Google Cloud Storage (GCS) المشددة:
1. **Uniform Bucket-Level Access (UBLA):**
   - تفعيل `uniformBucketLevelAccess: true` لإلغاء أي تحكم عبر قوائم ACL الفردية وتوحيد الصلاحيات عبر IAM.
2. **المنع الصارم للوصول العام (Public Access Prevention):**
   - تعيين `publicAccessPrevention: enforced`.
3. **مفاتيح التشفير المدارة من العميل (CMEK):**
   - ربط كل Bucket بمفتاح `kmsKeyName` مخصص ضمن Cloud KMS Keyring.
4. **سياسة استبقاء السجلات الطبية (Retention Policy):**
   - تثبيت مدة الاحتفاظ غير القابلة للحذف لمدة 15 عاماً (`retentionPeriod: 473040000s`).

---

## 4. مؤشرات الأداء السحابية ومستويات الخدمة (SLOs / SLIs / KPIs)

تم تضمين محرك قياس ومراقبة الأداء في ملف [`backend/storage-telemetry-service.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/storage-telemetry-service.js) لتتبع المؤشرات الحيوية بشكل فوري:

| مؤشر الأداء (SLI) | الهدف السحابي (SLO) | الحد الأقصى المقبول | آلية التتبع |
|---|---|---|---|
| **زمن استصدار رابط الرفع المسبق (Presigned Upload URL)** | p95 < 25 ms | < 50 ms | نافذة انزلاقية عبر 500 عملية |
| **زمن استصدار رابط التحميل المسبق (Presigned Download URL)** | p95 < 20 ms | < 40 ms | نافذة انزلاقية عبر 500 عملية |
| **تأكيد الرفع والتحقق من الـ Checksum** | p95 < 50 ms | < 100 ms | تتبع زمني فوري عند التأكيد |
| **زمن التشفير المتماثل المحلي (AES-256-GCM Overhead)** | p95 < 5 ms | < 10 ms | قياس زمن التشفير الداخلي |
| **زمن حسم الفحص الأمني للملف (Scan Resolution)** | p95 < 120 s | < 300 s | من لحظة الرفع حتى اكتمال الفحص |
| **جاهزية التخزين السحابي (Cloud Storage Availability)** | 99.99% | 99.95% | تتبع حالات الخطأ 5xx مقابل إجمالي الطلبات |
| **عدد الملفات المعلقة في الحجر الصحي (Quarantine Backlog)** | < 10 ملفات | < 50 ملفاً | Gauge فوري للملفات غير المفحوصة |

---

## 5. واجهات المراقبة وتكامل Prometheus / Grafana

توفر المنصة نقطتي نهاية للمراقبة الفورية:

### 1) جرد المؤشرات الشاملة (JSON Summary):
- **المسار:** `GET /api/storage/telemetry/metrics`
- **التفويض:** `Bearer Token` لمشرف النظام (`super_admin` / `clinic_admin`) أو الترويسة `x-monitoring-key`.
- **الاستجابة النموذجية:**
```json
{
  "success": true,
  "slos": {
    "PRESIGNED_UPLOAD_P95_MS": 25,
    "PRESIGNED_DOWNLOAD_P95_MS": 20,
    "SCAN_RESOLUTION_P95_SEC": 120,
    "TARGET_AVAILABILITY_PERCENT": 99.99
  },
  "slis": {
    "presignedUploadP95Ms": 14.2,
    "presignedUploadP95Pass": true,
    "presignedDownloadP95Ms": 11.8,
    "presignedDownloadP95Pass": true,
    "vaultCryptoP95Ms": 2.1,
    "scanResolutionP95Sec": 15.0,
    "availabilitySlaTarget": "99.99%"
  },
  "counters": {
    "upload_requests_total": 420,
    "download_requests_total": 1350,
    "upload_confirmations_total": 418,
    "clean_scans_total": 415,
    "infected_scans_total": 0,
    "integrity_failures_total": 0,
    "bytes_uploaded_total": 184549376,
    "bytes_downloaded_total": 524288000
  },
  "quarantineGauge": 3,
  "bucketStats": {
    "medical-reports": { "uploads": 120, "downloads": 450, "quarantined": 1 },
    "doctor-credentials": { "uploads": 30, "downloads": 90, "quarantined": 0 },
    "diagnostic-images": { "uploads": 270, "downloads": 810, "quarantined": 2 }
  },
  "activeAlertsCount": 0
}
```

### 2) كاشطة المقاييس بصيغة OpenMetrics / Prometheus:
- **المسار:** `GET /api/storage/telemetry/prometheus`
- **التفويض:** ترويسة `x-monitoring-key: <STORAGE_MONITORING_KEY>` أو معيار استعلام `?apiKey=<KEY>`.
- **الترويسة المرتجعة:** `Content-Type: text/plain; version=0.0.4; charset=utf-8`
- **المقاييس المصدرة:**
```text
# HELP healthvibe_storage_requests_total Total number of medical cloud storage requests.
# TYPE healthvibe_storage_requests_total counter
healthvibe_storage_requests_total{action="upload"} 420
healthvibe_storage_requests_total{action="download"} 1350
healthvibe_storage_requests_total{action="confirm"} 418

# HELP healthvibe_storage_latency_p95_milliseconds 95th percentile latency in milliseconds.
# TYPE healthvibe_storage_latency_p95_milliseconds gauge
healthvibe_storage_latency_p95_milliseconds{action="presigned_upload"} 14.2
healthvibe_storage_latency_p95_milliseconds{action="presigned_download"} 11.8
healthvibe_storage_latency_p95_milliseconds{action="vault_crypto"} 2.1

# HELP healthvibe_storage_quarantine_active Active number of files in quarantine.
# TYPE healthvibe_storage_quarantine_active gauge
healthvibe_storage_quarantine_active 3

# HELP healthvibe_storage_infected_files_total Total infected/malicious files detected.
# TYPE healthvibe_storage_infected_files_total counter
healthvibe_storage_infected_files_total 0

# HELP healthvibe_storage_bytes_transferred_total Total bytes transferred to/from cloud storage.
# TYPE healthvibe_storage_bytes_transferred_total counter
healthvibe_storage_bytes_transferred_total{direction="inbound"} 184549376
healthvibe_storage_bytes_transferred_total{direction="outbound"} 524288000
```

---

## 6. مصفوفة التنبيهات وإجراءات الاستجابة للحوادث (Incident Response Runbooks)

| مستوى الخطورة | نوع التنبيه | الشرط المحفز | الإجراء الفوري المطلوب (Runbook) |
|---|---|---|---|
| **P1 - CRITICAL** | `MALWARE_SIGNATURE_DETECTED` | اكتشاف برمجية خبيثة أو حصان طروادة في ملف مرفوع | 1. عزل فوري تلقائي في الحاوية.<br>2. حظر مفتاح الكائن وحظر حساب المستخدم الرافع مؤقتاً.<br>3. إرسال بلاغ فوري لفريق أمن المعلومات وعزل الـ Hash عالمياً. |
| **P1 - CRITICAL** | `STORAGE_INTEGRITY_CHECKSUM_MISMATCH` | عدم تطابق بصمة SHA-256 بين العميل والسحابة | 1. إلغاء العملية فوراً وحذف الكائن التالف.<br>2. فتح تحقيق حول احتمالية التلاعب أو انقطاع الشبكة.<br>3. إبلاغ العميل بإعادة المحاولة. |
| **P2 - HIGH** | `UPLOAD_LATENCY_DEGRADATION` | ارتفاع كمون استصدار روابط الرفع p95 > 100ms | 1. التحقق من حالة مزود السحابة (AWS S3 / Cloud Storage Status).<br>2. التحقق من اتصالات شبكة الخادم ومعدل استهلاك المعالج.<br>3. تفعيل التخزين المؤقت المحلي للشهادات إن لزم. |
| **P3 - WARNING** | `QUARANTINE_BACKLOG_OVERFLOW` | تراكم أكثر من 50 ملف في قائمة انتظار الفحص | 1. التحقق من خدمة الماسح الأمني الفيروسي (ClamAV Worker).<br>2. زيادة عدد وحدات فحص الفيروسات السحابية (Horizontal Autoscaling). |

---

## 7. التحقق والاختبار الدوري (Verification & Operations Run)

للتأكد المستمر من كفاءة وسلامة المنظومة، يمكن تشغيل حزمة الفحوصات الآلية في أي وقت:
```powershell
# 1. اختبار محركات التخزين السحابي والعزل التام:
node tests/medical_cloud_object_storage.test.js

# 2. اختبار سياسات الحماية والتشفير وقواعد التخزين:
node tests/medical_storage_security_and_isolation.test.js

# 3. اختبار التكامل الحي ومقاومة التراجع تحت الأحمال المتزامنة:
node tests/medical_storage_regression_and_integration.test.js

# 4. اختبار واجهات المستخدم وحالات التحميل والأخطاء:
node tests/medical_storage_ui_binding_and_error_handling.test.js

# 5. اختبار مراقبة مؤشرات الأداء والـ Prometheus Telemetry:
node tests/medical_storage_cloud_monitoring_and_config.test.js
```
