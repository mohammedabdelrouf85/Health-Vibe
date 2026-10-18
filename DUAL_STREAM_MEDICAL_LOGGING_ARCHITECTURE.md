# التصميم المعماري لنظام السجلات الطبية المزدوج وعزل البيانات السريرية
## (Dual-Stream Medical Logging Engine: Zero-PHI Server Logs & Encrypted Clinical Audit Vault)
### منصة Health Vibe AI — المعيار الطبي السحابي (Docus AI & Epic Systems Benchmark)

---

## 1. الخلفية التشريعية والمشكلة الهندسية (Problem Statement & Statutory Mandate)

في المعماريات السحابية التقليدية، يتم إرسال سجلات الخوادم النصية (`stdout`, `stderr`, Application Logs) مباشرة إلى أدوات الرصد والتحليل مثل (Google Cloud Logging, AWS CloudWatch, Datadog, ELK Stack). تكمن الكارثة الهندسية والقانونية في حال قيام المطورين أو المكتبات البرمجية بطباعة نصوص الطلبات (`req.body`) أو نصوص الأخطاء (`Error.message`) المحتوية على:
- **أعراض المرضى (Patient Symptoms)** مثل: سعال، ضيق تنفس حاد، ألم صدري.
- **التشخيصات والنتائج المخبرية (Diagnoses & Labs)** مثل: سكري، جلطة، ارتفاع ضغط الدم `160/100`، ونسبة تشبع الأكسجين `SpO2 88%`.
- **الهويات الشخصية الحساسة (Statutory Identifiers)** مثل: **الرقم القومي المصري (14 رقماً)**، وأرقام الهواتف، والوصفات الطبية.

تسريب هذه البيانات داخل سجلات السيرفر النصية العادية يمثل:
1. **مخالفة صريحة وجريمة جنائية** بموجب **القانون المصري لحماية البيانات الشخصية رقم 151 لسنة 2020** (المواد 3، 5، 12، 13) التي تفرض عقوبات سالبة للحرية وغرامات مالية مشددة على معالجة أو إفشاء البيانات الصحية الحساسة دون تشفير وعزل معتمد وموافقة صريحة.
2. **انتهاكاً مباشراً لقانون الامتثال الصحي الأمريكي HIPAA § 164.312(b)** (Audit Controls) الذي يحظر تخزين الـ ePHI في سجلات البنية التحتية المفتوحة لمهندسي الـ DevOps.
3. **تعريض سرية المرضى للخطر** في حال اختراق حسابات أدوات المراقبة الخارجية.

---

## 2. المعمارية الهندسية: الفصل الثنائي للسجلات (Dual-Stream Separation)

قامت منصة **Health Vibe AI** ببناء محرك السجلات المزدوج المستقل [`backend/logging/dual-stream-logger.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/logging/dual-stream-logger.js) وفق أفضل الممارسات المعتمدة في منصتي **Docus AI** و **Epic Systems**:

```mermaid
graph TD
    APP["الخدمات والعمليات السريرية (AI Triage / Diagnosis / Prescriptions)"]
    ROUTER{"حارس السجلات المزدوج (Dual-Stream Filter)"}
    
    subgraph StreamA["المسار الأول: سجلات التشغيل التقنية (Technical Ops Stream)"]
        SCRUB["محرك التطهير والحجب الجذري (Zero-PHI Deep Scrubber)"]
        OPS_LOG["سجلات السيرفر النصية (CloudWatch / Cloud Logging / stdout)"]
        SCRUB -->|بيانات تقنية مطهرة 100%| OPS_LOG
    end

    subgraph StreamB["المسار الثاني: خزانة التدقيق الطبي المشفرة (Clinical Audit Vault)"]
        AES["تشفير حقلي معتمد AES-256-GCM (NIST SP 800-38D)"]
        MERKLE["سلسلة الكتل الرياضية (Append-Only SHA-256 Merkle Chain)"]
        VAULT_FILE[("خزانة التدقيق السريرية المعزولة (clinical_audit_vault.enc)")]
        AES --> MERKLE
        MERKLE --> VAULT_FILE
    end

    APP --> ROUTER
    ROUTER -->|بيانات النظام والأداء| SCRUB
    ROUTER -->|أحداث الرعاية السريرية| AES
```

---

## 3. مواصفات المسارين (Dual-Stream Specifications)

### أ. المسار الأول: سجلات التشغيل التقنية (Technical Operations Stream)
- **الهدف:** مراقبة الأداء السحابي، زمن الاستجابة (Latency)، وتتبع مسارات الأخطاء الهندسية.
- **الجمهور المصرح له:** مهندسو الـ SRE، فرق الـ DevOps، وأنظمة الإنذار الآلي.
- **القاعدة الحاكمة (Strict Invariant):** **ضمان الخلو التام من البيانات الصحية (Strict Zero-PHI Guarantee)**.
- **آلية العمل:**
  - تطهير فوري (Deep Scrubbing) لأي نص أو كائن أو رسالة خطأ تمر عبر السيرفر.
  - حجب وتعمية أوتوماتيكية للأرقام القومية المصرية `[REDACTED_NATIONAL_ID]`.
  - حجب وتعمية أرقام الهواتف والبريد الإلكتروني `[REDACTED_PHONE]`.
  - حجب الأعراض الطبية باللغتين العربية والإنجليزية `[REDACTED_SYMPTOM]`.
  - حجب القراءات الحيوية والتحاليل المخبرية `[REDACTED_BP]`, `[REDACTED_SPO2]`, `[REDACTED_GLUCOSE]`.
  - تمويه المعرفات (Pseudonymization) بواسطة ملح مشفر HMAC-SHA256 (`pat_xxxx`, `clinic_xxxx`).
  - حظر تسجيل جسم الطلب `req.body` كلياً في سجلات الـ HTTP Access Logs.

### ب. المسار الثاني: خزانة التدقيق الطبي السريري المشفرة (Encrypted Clinical Audit Vault)
- **الهدف:** الوفاء بمتطلبات المساءلة القانونية والطبية لمسؤول حماية البيانات (DPO) والجهات الرقابية المصرية (وزارة الصحة ومركز حماية البيانات الشخصية EDPA).
- **الجمهور المصرح له:** حصرياً لمسؤول حماية البيانات (DPO) والمدير الطبي عبر مفتاح تشفير عالي الصلاحية.
- **التشفير الحقلي (Field-Level Encryption):**
  - تشفير معتمد **AES-256-GCM** وفق معيار **NIST SP 800-38D**.
  - توليد متجه تهيئة فريد (Unique 96-bit IV) لكل سجل سريري لمنع هجمات التحليل الإحصائي.
  - وسم التوثيق المدمج (128-bit Auth Tag) لمنع أي تلاعب أو تعديل للبتات (Bit-Flipping Defense).
  - ربط بيانات الترويسة غير المشفرة عبر **Additional Authenticated Data (AAD)**.
- **سلسلة الكتل غير القابلة للتلاعب (SHA-256 Merkle Hash Chain):**
  - كل سجل يحمل الهاش التشفيري للسجل السابق `prevRecordHash`.
  - يتم حساب بصمة السجل:
    $$\text{recordHash} = \text{SHA256}(\text{prevRecordHash} \parallel \text{recordId} \parallel \text{seq} \parallel \text{timestamp} \parallel \text{action} \parallel \text{actor} \parallel \text{ciphertext} \parallel \text{authTag})$$
  - أي محاولة لحذف أو تعديل أو استبدال أي حرف داخل ملف الخزانة يكسر السلسلة الرياضية فوراً ويكشف التلاعب عبر دالة `verifyChainIntegrity()`.

---

## 4. محرك تعقيم الأخطاء (Sanitized Error Engine)

عند حدوث أخطاء برمجية أثناء العمليات السريرية، كثيراً ما تتضمن رسالة الخطأ قيماً مثل:
> `Error: Database mutation failed: Patient 29801011234567 with severe أزمة قلبية cannot be prescribed insulin 500mg`

يقوم المكون عبر دالة `sanitizeErrorForOps(err, { clinicalVault })` بالآتي:
1. إنشاء معرف مرجعي أمني مشفر للحادثة (Incident Reference Code) مثل `err_sec_b8f2a1`.
2. تدوين تفاصيل الخطأ السريري الحقيقي بالكامل داخل خزانة التدقيق الطبي المشفرة (Stream B) مقترناً بالمعرف.
3. إنتاج رسالة آمنة مطهرة 100% لسجلات التشغيل التقنية (Stream A):
> `[ErrorRef: err_sec_b8f2a1] Operation encountered an issue: Database mutation failed: Patient [REDACTED_NATIONAL_ID] with severe [REDACTED_DIAGNOSIS] cannot be prescribed [REDACTED_MEDICATION] [REDACTED_DOSAGE]`

بهذا الأسلوب، يستطيع مهندس الـ DevOps مراجعة وتتبع الخطأ ومعرفة مرجعه دون الاطلاع على هوية المريض أو مرضه، بينما يمتلك الطبيب ومسؤول الامتثال القدرة على استرجاع تفاصيل الخطأ الطبية من الخزانة المشفرة.

---

## 5. واجهة فحص الامتثال والتحقق الحي (Compliance Status Endpoint)

يوفر السيرفر نقطة نهاية مركزية للتحقق من سلامة الفصل وحالة الخزانة المشفرة:
- **المسار:** `GET /api/compliance/logging/status`
- **نموذج الاستجابة:**
```json
{
  "success": true,
  "timestamp": "2026-10-18T17:15:00.000Z",
  "dualStreamActive": true,
  "technicalOpsStream": {
    "status": "ACTIVE_ZERO_PHI",
    "logsEmitted": 1420,
    "scrubbedFieldsCount": 38,
    "destination": "stdout / Cloud Monitoring (Zero-PHI)"
  },
  "clinicalAuditVault": {
    "status": "CHAIN_INTACT",
    "isValid": true,
    "recordCount": 512,
    "headHash": "8f39b6e2...",
    "encryptionAlgorithm": "AES-256-GCM (NIST SP 800-38D)",
    "ledgerFile": "clinical_audit_vault.enc"
  },
  "statutoryFramework": [
    "Egyptian Personal Data Protection Law No. 151 of 2020 (Articles 3, 5, 12, 13)",
    "HIPAA § 164.312(b) Audit Controls & Security Rule",
    "Docus AI Medical Platform Benchmark"
  ]
}
```

---

## 6. حزمة اختبارات التحقق الهندسي (Engineering Verification Suite)

تم توثيق واختبار كافة المتطلبات الهندسية عبر حزمة الاختبارات:
📄 [`tests/dual_stream_medical_logging_engineering.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/dual_stream_medical_logging_engineering.test.js)

تشمل التحقق الصارم من:
1. حجب الأرقام القومية المصرية (14 رقماً) وأرقام الهواتف.
2. حجب الأعراض والتشخيصات والقراءات المخبرية والأدوية باللغتين العربية والإنجليزية.
3. التمشيط العودي للكائنات العميقة وحجب الحقول الحساسة دون تعديل الكائن الأصلي.
4. تأكيد شرط الخلو التام `assertZeroPhi` وقذف استثناءات فورية عند أي تسريب غير مقصود.
5. وسيط الـ HTTP الميدلوير وتأكيد عدم تسجيل `req.body` في سجلات الوصول.
6. التشفير الحقلي AES-256-GCM واختبار سلامة سلسلة الكتل (Merkle Chain).
7. كشف التلاعب (Tamper Evidence) عند تعديل أي بايت في ملف الخزانة المشفرة.
8. عزل وتعقيم رسائل الأخطاء السريرية وإحالتها للخزانة.

---

### اعتماد الوثيقة
- **المطور والمشرف:** فريق الهندسة السحابية وأمن البيانات السريرية — منصة Health Vibe AI.
- **التاريخ:** أكتوبر 2026 (تحديث الإصدار السحابي القياسي 2.0).
