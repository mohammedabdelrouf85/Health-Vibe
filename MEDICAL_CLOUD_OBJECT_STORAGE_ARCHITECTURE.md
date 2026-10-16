# الدليل المعماري والهندسي للتخزين السحابي للملفات الطبية (Medical Cloud Object Storage Architecture)
## تخصيص حاويات تخزين سحابية مشفرة ومعزولة (AWS S3 / Google Cloud Storage / Local Vault)
*إصدار الوثيقة: 1.0.0 | التاريخ: أكتوبر 2026 | معيار الإنتاج الطبي السحابي لمنظومة Health Vibe AI*

---

## 1. الملخص التنفيذي والامتثال التنظيمي (Executive Summary & Governance)

تمثل البيانات الطبية غير المهيكلة (Unstructured Clinical Data) — مثل تقارير الـ PDF الصادرة عن الأطباء، ومسوغات القيد وترخيص مزاولة المهنة للأطباء، وصور التحاليل المخبرية والأشعة السينية وفحوصات الـ DICOM — الركيزة الأكثر حساسية في منظومة **Health Vibe AI**.

ولضمان أقصى درجات العزل والتشفير، تم تصميم وبناء مكون التخزين السحابي (`backend/medical-storage-service.js`) وفق نموذج **Zero-Trust Cloud Storage Architecture**، متوافقاً مع:
1. **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** (المواد 8، 12، 14 الخاصة بالبيانات الحساسة، والحق في المحو المشفر، وسجل المعالجة).
2. **قانون تنظيم المنشآت الطبية المصري رقم 51 لسنة 1981 ولائحته التنفيذية** (الاحتفاظ بالسجلات الطبية لمدة لا تقل عن 15 سنة).
3. **معايير الأمان الصحية الدولية (HIPAA & ISO 27001)** المتعلقة بنقل وتخزين البيانات الصحية المحمية (ePHI).

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                   HEALTH VIBE AI - SECURE MEDICAL OBJECT STORAGE ECOSYSTEM            │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│  [Web App / Mobile App]                                                                │
│        │  1. Request Presigned Upload URL (JWT Authenticated + Policy Check)           │
│        ▼                                                                               │
│  [Health Vibe API Gatekeeper]  ─── Enforces RBAC, Size, MIME, Magic Bytes              │
│        │                                                                               │
│        │  2. Returns short-lived Presigned PUT URL + Enforced KMS Header               │
│        ▼                                                                               │
│  [Direct Client-to-Bucket Stream] ─── Zero API Bottleneck, Zero Memory Spike           │
│        │                                                                               │
│        ▼                                                                               │
│  ┌──────────────────────────────────────────────────────────────────────────────────┐  │
│  │                    THREE ISOLATED ENCRYPTED CLOUD BUCKETS                        │  │
│  ├────────────────────────────┬─────────────────────────────┬───────────────────────┤  │
│  │   1. medical-reports       │   2. doctor-credentials     │ 3. diagnostic-images  │  │
│  │   - Clinical Summaries     │   - Syndicate Cards         │ - Chest X-Rays        │  │
│  │   - Doctor Prescriptions   │   - Medical Licenses        │ - Lab Panel Scans     │  │
│  │   - Longitudinal Progress  │   - Masked National IDs     │ - Spirometry / DICOM  │  │
│  │   - AES-256-GCM / KMS      │   - AES-256-GCM / KMS       │ - AES-256-GCM / KMS   │  │
│  │   - Max: 15 MB             │   - Max: 20 MB              │ - Max: 50 MB          │  │
│  └────────────────────────────┴─────────────────────────────┴───────────────────────┘  │
│                                │                                                       │
│                                ▼                                                       │
│  [Quarantine Gatekeeper] ─── scanStatus: quarantined / availability: quarantined       │
│        │                                                                               │
│        ▼  3. Async Antivirus / Malware Scan Hook (ClamAV / Cloud Armor / GuardDuty)    │
│  [Scan Webhook Verification]                                                           │
│        ├── If Clean   ──> scanStatus: clean & availability: available                  │
│        └── If Infected ──> scanStatus: infected & immediate isolation + security alert │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. مواصفات الحاويات السحابية المعزولة (Isolated Storage Buckets Specification)

تم تقسيم التخزين إلى ثلاث حاويات/دلاء سحابية منفصلة تماماً (Cryptographically & Administratively Isolated):

| معيار الحاوية | 1. حاوية التقارير الطبية (`medical-reports`) | 2. حاوية وثائق واعتمادات الأطباء (`doctor-credentials`) | 3. حاوية صور الفحوصات والتحاليل (`diagnostic-images`) |
| :--- | :--- | :--- | :--- |
| **اسم الحاوية الافتراضي** | `healthvibe-prod-medical-reports-vault` | `healthvibe-prod-doctor-credentials-vault` | `healthvibe-prod-diagnostic-images-vault` |
| **طبيعة المحتوى** | تقارير الفحص السريري، الروشتات المعتمدة، ملخصات الخروج | بطاقات نقابة الأطباء، تراخيص مزاولة المهنة، شهادات التخصص | أشعة الصدر السينية، فحوصات وظائف التنفس، صور التحاليل المخبرية |
| **الحد الأقصى للملف** | 15 ميجابايت (15 MB) | 20 ميجابايت (20 MB) | 50 ميجابايت (50 MB) |
| **صيغ الملفات المعتمدة** | `application/pdf` | PDF, JPEG, PNG, WEBP | PDF, JPEG, PNG, WEBP, DICOM (`.dcm`) |
| **صلاحيات الوصول (RBAC)** | المريض صاحب الحالة + الطبيب المعالج للحالة + إدارة المنصة | الطبيب صاحب الطلب + لجنة التحقق والاعتماد الطبية فقط | المريض صاحب الفحص + الطبيب المعالج المصرح له |
| **مدة صلاحية رابط التحميل** | 10 دقائق (600 ثانية) | 5 دقائق (300 ثانية - تقليل زمن التعرض) | 15 دقيقة (900 ثانية - للملفات كبيرة الحجم) |
| **خوارزمية التشفير** | AES-256-GCM / AWS KMS / GCP CMEK | AES-256-GCM / Dedicated Credentials CMK | AES-256-GCM / Dedicated Diagnostics CMK |
| **مدة الحفظ الإلزامية** | 15 سنة (وفقاً للقانون الطبي المصري) | مدة سريان الحساب + 5 سنوات بعد الإلغاء | 15 سنة (للمتابعة السريرية التراكمية) |
| **هيكلية المسار المعزول** | `{tenantId}/patients/{patientId}/cases/{caseId}/reports/` | `credentials/doctors/{doctorId}/applications/{appId}/` | `{tenantId}/patients/{patientId}/cases/{caseId}/diagnostics/` |

---

## 3. محرك التجريد متعدد السحب (Multi-Cloud Storage Driver Pattern)

يوفر المكون البرمجي فئات مشغلين (`Storage Drivers`) مرنة وقابلة للتبديل السلس دون تعديل كود الأعمال:

### أ. مشغل Amazon Web Services (`S3StorageDriver`)
- يدعم توقيع **AWS SigV4** لروابط الرفع والتحميل المؤقتة.
- يفرض ترويسات التشفير من جانب الخادم باستعمال مفاتيح **AWS KMS Customer Master Keys (CMK)**:
  `x-amz-server-side-encryption: aws:kms` مع تحديد `x-amz-server-side-encryption-aws-kms-key-id`.
- يدعم عزل الحاويات عبر سياسات Bucket Policies صارمة ترفض أي اتصال غير مشفر عبر TLS 1.3 (`aws:SecureTransport: true`).

### ب. مشغل Google Cloud Platform (`GCSStorageDriver`)
- يدعم توقيع **Google V4 Signed URLs**.
- يدمج التشفير باستعمال مفاتيح التشفير المدارة بواسطة العميل **(Cloud KMS CMEK)**:
  `x-goog-encryption-kms-key-name`.
- يعتمد تجزئة كتل البيانات وتعيين تواريخ انتهاء صلاحية دقيقة بالثواني.

### ج. مشغل الخزنة المحلية المشفرة (`LocalVaultDriver`)
- محرك عالي الأداء مخصص للتشغيل في بيئات التطوير المحلية، وبيئات الاختبار التلقائي، والمنشآت الطبية المعزولة عن الإنترنت (Air-Gapped Clinics).
- يشفر كافة الملفات المخزنة على القرص الصلب فورياً باستخدام **AES-256-GCM** مع مفتاح اشتقاق عالي الحماية (**Scrypt**)، وموجه تهيئة فريد 12-Byte IV، وعلامة تحقق مصادقة 16-Byte AuthTag.
- يولد توكنات وصول موقعة مشفرة بهوية موحدة تحاكي تماماً روابط S3/GCS.

---

## 4. نموذج الرفع المباشر المعزول (Zero-Trust Pre-Signed Direct Uploads)

### لماذا الرفع المباشر؟
1. **منع اختناق خادم التطبيقات (Preventing Application Server Bottlenecks):** رفع صور الأشعة ومجلدات التحاليل ذات الأحجام الكبيرة (حتى 50MB) مباشرة إلى حاوية التخزين السحابي يمنع استهلاك ذاكرة الـ RAM أو حجب خيوط المعالجة في Node.js.
2. **الحماية ضد هجمات حرمان الخدمة (Anti-DoS):** لا يمكن إغراق الخادم ببيانات خام دون أن يمر الطلب أولاً عبر بوابة التدقيق الإلزامية لاستصدار رابط التوقيع.
3. **انعدام تسريب بيانات الاعتماد (Zero Credential Leakage):** لا يمتلك المتصفح أو تطبيق الموبايل أي مفاتيح رئيسية لحساب السحابة، بل يتلقى رابطاً مخصصاً لرفع ملف وحيد باسم محدد وحجم مقيد ووقت انتهاء لا يتجاوز 15 دقيقة.

---

## 5. دورة حياة الأمان والحجر الصحي (Quarantine & Antivirus Gate)

تتبع كل عملية رفع دورة حياة أمنية صارمة غير قابلة للتجاوز:

1. **الطلب والتوليد (`Presigned URL Generation`):**
   - التحقق من الامتداد وحظر كافة الملفات التنفيذية والبرمجية (`.exe`, `.dll`, `.bat`, `.ps1`, إلخ).
   - التحقق من نوع المحتوى (MIME Type) ومطابقته لسياسة الحاوية المطلوبة.
   - التحقق من حجم الملف.
   - تسجيل السجل بحالة مبدئية:
     `scanStatus: 'upload_pending'`, `availability: 'quarantined'`.
2. **التأكيد وربط البصمة المشفرة (`Upload Confirmation`):**
   - العميل يرسل تأكيد اكتمال الرفع مع بصمة **SHA-256** المحسوبة على جهازه.
   - يتحول الملف إلى:
     `scanStatus: 'quarantined'`, `availability: 'quarantined'`.
3. **فحص مكافحة الفيروسات (`Security Scanning Webhook`):**
   - يتم تمرير الملف لمحرك الفحص الأمني (ClamAV / Google Cloud Web Risk / AWS GuardDuty).
   - في حال كان الملف سليماً:
     `scanStatus: 'clean'`, `availability: 'available'`.
   - في حال رصد أي حمولة خبيثة:
     `scanStatus: 'infected'`, `availability: 'blocked'` مع إطلاق تنبيه أمني فوري وحجب تام.
4. **بوابة التحميل (`Zero-Trust Download Gate`):**
   - يُحظر استصدار رابط قراءة أو تحميل أو معاينة لأي ملف ما لم تكن حالته **`clean`** و **`available`**.
   - أي محاولة لتحميل ملف خاضع للحجر تعيد رمز الحالة `HTTP 423 Locked`.

---

## 6. واجهات برمجة التطبيقات (API Reference)

### 1. استصدار رابط رفع مؤقت
- **المسار:** `POST /api/storage/presigned-upload`
- **المصادقة:** إجبارية (`requireAuth`)
- **جسم الطلب (JSON):**
```json
{
  "bucketType": "medical-reports",
  "fileName": "clinical_assessment_2026.pdf",
  "contentType": "application/pdf",
  "fileSize": 1048576,
  "caseId": "case_12345",
  "patientId": "patient_67890"
}
```
- **الاستجابة الناجحة (HTTP 201):**
```json
{
  "success": true,
  "fileId": "file_d5a7...",
  "bucketType": "medical-reports",
  "uploadUrl": "https://healthvibe-prod-medical-reports-vault.s3.eu-central-1.amazonaws.com/...",
  "method": "PUT",
  "headers": {
    "Content-Type": "application/pdf",
    "x-amz-server-side-encryption": "aws:kms"
  },
  "expiresInSeconds": 900,
  "scanStatus": "upload_pending",
  "availability": "quarantined"
}
```

### 2. تأكيد اكتمال الرفع
- **المسار:** `POST /api/storage/confirm-upload`
- **المصادقة:** إجبارية (`requireAuth`)
- **جسم الطلب (JSON):**
```json
{
  "fileId": "file_d5a7...",
  "clientChecksum": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
}
```

### 3. استصدار رابط تحميل ومعاينة مؤقت
- **المسار:** `POST /api/storage/presigned-download`
- **المصادقة:** إجبارية (`requireAuth` + التحقق من ملكية الحالة أو تعيين الطبيب)
- **جسم الطلب (JSON):**
```json
{
  "fileId": "file_d5a7...",
  "purpose": "doctor_consultation_review"
}
```

### 4. إشعار نتيجة الفحص الأمني (Scanner Webhook)
- **المسار:** `POST /api/storage/scan-webhook`
- **المصادقة:** توثيق مفتاح الماسح عبر الترويسة `x-scanner-api-key`
- **جسم الطلب (JSON):**
```json
{
  "fileId": "file_d5a7...",
  "scanResult": "clean",
  "scannerId": "ClamAV-Daemon-Node1",
  "signatureReport": "No threats detected. File entropy normal."
}
```

### 5. محو الملف طبياً ومشفراً (Cryptographic Erasure)
- **المسار:** `DELETE /api/storage/file`
- **المصادقة:** إجبارية (`requireAuth` - للمريض صاحب الشأن أو الإدارة العليا)
- **جسم الطلب (JSON):**
```json
{
  "fileId": "file_d5a7...",
  "reason": "patient_revoked_consent"
}
```

---

## 7. القياسات ومؤشرات الأداء السحابية (Storage Metrics)

يوفر المسار `GET /api/storage/metrics` للمسؤولين تقارير دورية فورية تشمل:
- المزود السحابي النشط (`activeProvider`).
- إجمالي حجم التخزين الفعلي والمشفر لكل حاوية.
- عدد الملفات في الحجر الصحي (`quarantinedCount`).
- عدد الملفات المصرح بها (`cleanCount`).
- عدد الملفات المحظورة والمصابة الممنوعة من التداول (`infectedCount`).
