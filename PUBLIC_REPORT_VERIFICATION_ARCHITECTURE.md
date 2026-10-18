# المعمارية الهندسية لبوابة التحقق العام من التقارير الطبية
## Public Medical Report Verification Gateway: Architecture & Zero-PHI Trust Anchor

---

### الفهرس والمحتويات
1. [الملخص التنفيذي والهدف المعماري](#1-الملخص-التنفيذي-والهدف-المعماري)
2. [المعمارية العامة ومسار مسح الـ QR (System Architecture & Verification Flow)](#2-المعمارية-العامة-ومسار-مسح-الـ-qr-system-architecture--verification-flow)
3. [محددات الأمان وحظر التسريب (Strict Zero-PHI Invariant)](#3-محددات-الأمان-وحظر-التسريب-strict-zero-phi-invariant)
4. [محرك التوقيع الرقمي ومكافحة التزوير (Cryptographic Tamper-Proof Engine)](#4-محرك-التوقيع-الرقمي-ومكافحة-التزوير-cryptographic-tamper-proof-engine)
5. [مصفوفة حالات صلاحية التقرير (Report Lifecycle & Status Matrix)](#5-مصفوفة-حالات-صلاحية-التقرير-report-lifecycle--status-matrix)
6. [مواصفات نقاط النهاية (API & Routing Contracts)](#6-مواصفات-نقاط-النهاية-api--routing-contracts)
7. [أدلة التحقق والاختبارات الهندسية (Engineering Verification & Test Evidence)](#7-أدلة-التحقق-والاختبارات-الهندسية-engineering-verification--test-evidence)

---

### 1. الملخص التنفيذي والهدف المعماري

عندما يتلقى مستشفى أو صيدلية أو معمل تحاليل أو شركة تأمين تقريراً طبياً صادراً عن منصة **Health Vibe AI** (سواء كان مطبوعاً ورRowقياً أو ملف PDF رقمياً)، يحتاج متلقي التقرير للتحقق الفوري من:
1. **أصالة التقرير وصحة صدوره:** هل صدر هذا التقرير بالفعل من ممارس صحي مرخص رسميًا عبر المنصة؟
2. **تاريخ وتوقيت الاعتماد السريري:** متى تم توقيع التقرير وما هو رقم الإصدار الدقيق؟
3. **هوية الطبيب والمنشأة الطبية:** اسم الطبيب، تخصصه، رقم قيده بنقابة أطباء مصر، واسم العيادة أو المركز الطبي المعتمد.
4. **حالة الصلاحية اللحظية:** هل التقرير سارٍ، أم تم سحبه وإلغاؤه لاحقاً (Withdrawn)، أم تم استبداله بإصدار أحدث (Superseded)؟
5. **منع التزوير والتلاعب:** إثبات عدم تعديل أي حرف في بيانات التقرير عبر بصمة مشفرة `HMAC-SHA256`.

**التحدي الهندسي والقانوني الحاسم:**
بموجب قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 (المادتان 5 و 12) ومعايير الخصوصية الصحية الدولية (HIPAA § 164.312):
> **لا يجوز لبوابة التحقق العامة كشف أي تفاصيل للتشخيص الطبي، أو الأعراض، أو القياسات الحيوية، أو الأدوية، أو الأرقام القومية للمرضى لأي طرف يمسح كود الـ QR.**

يقدم هذا المكون الهندسي (`ReportVerificationService`) حلاً معمارياً يعتمد على **مرسى الثقة الخالي تماماً من البيانات السريرية (Zero-PHI Trust Anchor)**: التحقق التام من النزاهة والهوية الطبية دون تسريب أي بيانات مرضية حساسة.

---

### 2. المعمارية العامة ومسار مسح الـ QR (System Architecture & Verification Flow)

```mermaid
sequenceDiagram
    autonumber
    actor Scanner as صيدلية / مستشفى (ماسح الـ QR)
    participant QR as رمز الاستجابة السريعة بالتقرير
    participant Gateway as بوابة التحقق السحابية (/verify)
    participant Engine as محرك التحقق ReportVerificationService
    participant Scrubber as فاحص الخلو من البيانات السريرية (Zero-PHI Scrubber)
    participant Ledger as سجل الاعتماد الرسمي (Certified Registry / DB)

    Scanner->>QR: مسح كود الـ QR بكاميرا الهاتف أو ماسح الباركود
    QR->>Gateway: استدعاء الرابط المشفر (GET /verify?ref=HV-REP-9921&hash=...)
    alt طلب متصفح ويب مباشر (Accept: text/html)
        Gateway-->>Scanner: توجيه 302 إلى عارض الواجهة التفاعلي (/app/index.html?screen=verify...)
    else طلب واجهة برمجية JSON (Accept: application/json)
        Gateway->>Engine: فحص الرقم المرجعي والتوقيع المشفر verifyReport(ref, hash)
        Engine->>Ledger: استرجاع قيد الاعتماد الرسمي ومطابقة المفتاح
        Engine->>Engine: فحص البصمة الرقمية HMAC-SHA256 بتوقيت آمن (Timing-Safe)
        Engine->>Scrubber: التأكيد الصارم على خلو الرد من أي بيانات سريرية assertZeroPhi
        Scrubber-->>Engine: اعتماد خلو الرد 100% من PHI
        Engine-->>Gateway: تجهيز الحمولة الرسمية الآمنة
        Gateway-->>Scanner: استجابة 200 OK متضمنة حالة التوقيع وهوية الطبيب والمركز الطبي
    end
```

---

### 3. محددات الأمان وحظر التسريب (Strict Zero-PHI Invariant)

تم وضع جدار حماية صارم يفصل البيانات المصرح بعرضها علناً عن البيانات المحظورة حظراً باتاً:

| تصنيف البيانات | الحقول المتاحة عبر بوابة التحقق العامة (`/verify`) | الحقول المحظورة تماماً والمشفرة بالخزينة الداخلية |
| :--- | :--- | :--- |
| **هوية الطبيب** | اسم الطبيب، التخصص السريري، رقم ترخيص النقابة | البريد الإلكتروني الشخصي، بيانات الاعتماد السري |
| **المركز الطبي** | اسم العيادة / المركز الطبي المعتمد | بيانات الفواتير والحسابات البنكية للمنشأة |
| **التقرير والتوثيق** | الرقم المرجعي (`reportRef`)، تاريخ ووقت الاعتماد، رقم الإصدار | التاريخ المرضي، الملاحظات الشخصية للطبيب |
| **الأمان التشفيري** | خوارزمية التوقيع (`HMAC-SHA256`)، حالة مطابقة البصمة | المفاتيح السرية الخاصة بالخادم (Signing Secrets) |
| **بيانات المريض** | **محظورة تماماً** (لا يتم إرجاع الاسم أو الرقم القومي أو الهاتف) | **الاسم الكامل، الرقم القومي (14 رقماً)، رقم الهاتف، العنوان** |
| **المحتوى السريري** | **محظور تماماً** (تظهر رسالة الحماية القانونية العامة فقط) | **التشخيص، الأعراض، العلامات الحيوية، الأدوية والجرعات** |

---

### 4. محرك التوقيع الرقمي ومكافحة التزوير (Cryptographic Tamper-Proof Engine)

يقوم المحرك بحساب بصمة رقمية قياسية للتقرير لحظة اعتماده عبر دالة HMAC-SHA256:

$$\text{Signature} = \text{HMAC-SHA256}(K_{\text{secret}}, \text{CanonicalBasis})$$

حيث يتكون الأساس المعياري من:
```text
CanonicalBasis = REPORT_REF | DOCTOR_LICENSE | CLINIC_ID | ISSUED_AT | REVISION_NUMBER
```

#### مزايا التحصين التشفيري:
1. **المقارنة ذات التوقيت الثابت (Constant-Time Comparison):**
   تتم مقارنة التجزئة القادمة من الـ QR مع التجزئة المحسوبة باستخدام `crypto.timingSafeEqual` لمنع هجمات القنوات الجانبية (Side-Channel Timing Attacks).
2. **كشف التلاعب والتزوير اللحظي:**
   إذا حاول أي طرف تعديل تاريخ التقرير أو استبدال اسم الطبيب أو تزوير الرقم المرجعي، تفشل المعادلة فوراً، ويتم وسم التقرير بالحالة `status: 'tampered'` مع إطلاق تحذير تزوير صريح.

---

### 5. مصفوفة حالات صلاحية التقرير (Report Lifecycle & Status Matrix)

تتعامل بوابة التحقق مع خمس حالات رسمية:

```mermaid
stateDiagram-v2
    [*] --> VALID: الطبيب يعتمد التقرير رسمياً
    VALID --> WITHDRAWN: الطبيب يسحب التقرير لخطأ أو تعديل
    VALID --> SUPERSEDED: صدور إصدار أحدث (Revision 2)
    VALID --> TAMPERED: رصد عدم تطابق في الهاش التشفيري
    [*] --> NOT_FOUND: مسح كود غير موجود بالسجل
```

1. **معتمد وسارٍ (`valid`):**
   - التقرير سليم ومطابق، تظهر شارة الاعتماد الخضراء، واسم الطبيب وترخيصه.
2. **مسحوب وملغى (`withdrawn`):**
   - ألغى الطبيب التقرير رسمياً (يظهر تاريخ السحب وسببه العام، مثل: *"تحديث إكلينيكي مطلوب"*، دون كشف أسرار المريض).
3. **مستبدل بإصدار أحدث (`superseded`):**
   - تم تعديل التقرير بإصدار أحدث، مع توفير الرقم المرجعي للإصدار الجديد لتفادي الاعتماد على بيانات قديمة.
4. **تالف أو تم التلاعب به (`tampered`):**
   - عدم تطابق الهاش المشفر مع الأصل، مما يشير إلى محاولة تزوير التقرير الورقي أو الرقمي.
5. **غير مسجل بالمنظومة (`not_found`):**
   - الرقم المرجعي لا يطابق أي سجل طبي رسمي صادر عن المنصة.

---

### 6. مواصفات نقاط النهاية (API & Routing Contracts)

#### 1. مسار التحقق البرمجي: `GET /api/reports/verify/:refOrId`
- **الحماية:** محمي بـ `API_RATE_LIMIT_TIERS.ANONYMOUS_PUBLIC` (20 طلب/دقيقة مع إمكانية اندفاعية 5 طلبات) لمنع محاولات التعداد والتخمين (Anti-Enumeration).
- **المعلمات:**
  - `refOrId`: الرقم المرجعي (مثال: `HV-REP-9921`).
  - `hash` (اختياري): البصمة الرقمية الممررة عبر الـ QR code.
  - `lang` (اختياري): لغة الاستجابة (`ar` أو `en`).

#### مثال لاستجابة تقرير معتمد (200 OK):
```json
{
  "ok": true,
  "is_valid": true,
  "status": "valid",
  "status_ar": "معتمد وموثق سريرياً بنظام Health Vibe AI",
  "status_en": "Certified and Clinically Verified by Health Vibe AI",
  "reportRef": "HV-REP-9921",
  "issuedAt": "2026-10-15T14:30:00Z",
  "doctor": {
    "name": "د. طارق محمود",
    "specialty": "أمراض الصدر والجهاز التنفسي",
    "licenseNumber": "EGY-PULM-7712"
  },
  "clinic": "مركز النيل للرعاية التنفسية",
  "clinicId": "clinic-nile-chest",
  "revisionNumber": 1,
  "digitalSignature": {
    "hash": "4a7f9b8c2d1e0f3a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a",
    "algorithm": "HMAC-SHA256",
    "workflow": "doctor_electronic_approval_v1",
    "verified": true
  },
  "tamper_check_passed": true,
  "authenticityStatement": "تم التحقق من صحة هذا التقرير الطبي ومطابقة البصمة الرقمية لاعتماد الطبيب المرخص رسمياً بنقابة أطباء مصر عبر منظومة Health Vibe AI.",
  "medicalPrivacyNotice": "حماية الخصوصية السريرية: التزاماً بأحكام قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 والمعايير الدولية للخصوصية الصحية، لا تتضمن بوابة التحقق العامة أي تفاصيل للأعراض أو التشخيص الطبي أو نتائج الفحوصات أو الأرقام القومية للمرضى."
}
```

#### 2. مسار مسح كاميرا الهاتف المباشر: `GET /verify/:refOrId`
- عند فتح الرابط عبر كاميرا الهاتف العادية (حيث تطلب الكاميرا أو المتصفح `Accept: text/html`):
  - يعيد الخادم توجيهاً فورياً `302 Found` إلى:
    `/app/index.html?screen=verify&ref=HV-REP-9921&hash=...`
  - يتم عرض شاشة التحقق الرسمية للمستخدم مع مؤشر التحميل والشارة الأمنية.

---

### 7. أدلة التحقق والاختبارات الهندسية (Engineering Verification & Test Evidence)

تم تطوير حزمة اختبارات هندسية متكاملة في [`tests/report_verification_engineering.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/report_verification_engineering.test.js) حققت نسبة نجاح **100%**:

```powershell
node --test tests/report_verification_engineering.test.js
```
```text
✔ Engineering: Successfully verifies an official certified clinical report (HV-REP-9921) (1.8ms)
✔ Engineering & Privacy: Strict Zero-PHI Invariant on Public Verification Response (1.5ms)
✔ Engineering: Verification of formally withdrawn / revoked medical report (0.4ms)
✔ Engineering: Verification of superseded medical report with revision reference (0.2ms)
✔ Engineering: Cryptographic Tamper Detection - Forged hash fails verification (0.4ms)
✔ Engineering: Non-existent reference returns clean not_found (404) response (0.3ms)
✔ Engineering: QR Code URL generator conforms to public deep-link standards (0.2ms)
✔ Engineering: Express HTTP routing contract: JSON API response vs HTML redirect for camera scans (86.0ms)

Tests: 8 passed, 8 total (100% Success)
Time:  191ms
```
