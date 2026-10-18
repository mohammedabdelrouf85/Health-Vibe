# دليل ضوابط الحماية والتشفير والعزل لبوابة التحقق من التقارير الطبية
## Public Medical Report Verification: Security, Cryptography & Tenant Isolation Guide

---

### الفهرس والمحتويات
1. [نموذج التهديدات والبيئة غير الموثوقة (Threat Modeling & Zero-Trust Posture)](#1-نموذج-التهديدات-والبيئة-غير-الموثوقة-threat-modeling--zero-trust-posture)
2. [عزل المستأجرين وحدود العيادات (Multi-Tenant Clinic Boundary Isolation)](#2-عزل-المستأجرين-وحدود-العيادات-multi-tenant-clinic-boundary-isolation)
3. [اشتقاق المفاتيح وبروتوكول التدوير السحابي (Tenant Key Derivation & Rotation Protocol)](#3-اشتقاق-المفاتيح-وبروتوكول-التدوير-السحابي-tenant-key-derivation--rotation-protocol)
4. [مكافحة الهجمات التوقيتية والقنوات الجانبية (Timing-Safe Side-Channel Defense)](#4-مكافحة-الهجمات-التوقيتية-والقنوات-الجانبية-timing-safe-side-channel-defense)
5. [تطهير المدخلات والتصدي لمحاولات الحقن (OWASP CWE-22, CWE-79, CWE-117 Defense)](#5-تطهير-المدخلات-والتصدي-لمحاولات-الحقن-owasp-cwe-22-cwe-79-cwe-117-defense)
6. [التحصين ضد تقنيات التعمية المعادية للبيانات السريرية (Adversarial PHI Obfuscation Defense)](#6-التحصين-ضد-تقنيات-التعمية-المعادية-للبيانات-السريرية-adversarial-phi-obfuscation-defense)
7. [أدلة التحقق واختبارات الأمان (Security Verification & Test Evidence)](#7-أدلة-التحقق-واختبارات-الأمان-security-verification--test-evidence)

---

### 1. نموذج التهديدات والبيئة غير الموثوقة (Threat Modeling & Zero-Trust Posture)

تتعامل بوابة التحقق العامة (`/verify` و `/api/reports/verify`) مع مدخلات غير موثوقة تماماً واردة من:
- كاميرات الهواتف الذكية لمختلف المستخدمين.
- أنظمة الصيدليات والمستشفيات الخارجية.
- أطراف خارجية أو مهاجمين يحاولون التخمين، أو فحص وجود تقارير لمرضى بعينهم، أو استغلال ثغرات الحقن وتجاوز المسارات.

#### محاور التهديد الرئيسية وآليات التصدي:
```mermaid
flowchart TD
    Attack1[محاولة تخمين الأرقام المرجعية واستطلاع أسماء المرضى] --> Defense1[حظر تام لأي PHI + Rate Limiting 20 req/min]
    Attack2[محاولة حقن مسارات الدليل ../../etc/passwd] --> Defense2[تطهير صارم وقصر المدخلات على الأنماط الآمنة]
    Attack3[محاولة تزوير توقيع عيادة أخرى بنفس كود الطبيب] --> Defense3[اشتقاق مفاتيح HMAC مشروطة بكل عيادة عبر HKDF]
    Attack4[قياس الفروق الزمنية لمعرفة وجود التقرير Timing Attack] --> Defense4[مقارنة ثابتة التوقيت + Dummy Compare للحالات غير المسجلة]
    Attack5[تمرير أرقام قومية أو هواتف مفصولة بمسافات لتهريبها] --> Defense5[إزالة الفواصل والمسافات والتحقق البات قبل الاستجابة]
```

---

### 2. عزل المستأجرين وحدود العيادات (Multi-Tenant Clinic Boundary Isolation)

في الأنظمة الطبية متعددة العيادات (Multi-Tenant EHR Architecture):
- **مبدأ العزل المطلق:** لا يجوز أن تسرب عملية فحص تقرير صادر عن "عيادة النيل" أي معلومات داخلية عن "مستشفى السلام" أو الأطباء غير المعنيين بالحالة.
- **تأمين الاستعلامات المقيدة بالمستأجر (`restrictTenantId`):**
  عندما يتم استعلام البوابة في سياق مركز طبي معين، إذا كان التقرير يتبع مركزاً آخر، يتم إرجاع استجابة `not_found` فورية دون الكشف عما إذا كان الرقم المرجعي موجوداً في مركز طبي منافس، مما يحمي خصوصية المراكز الطبية الشريكة ويمنع التجسس التجاري أو السريري.
- **حجب المعرفات الداخلية لقواعد البيانات:**
  يتم حصر الحقول المعادة في الاسم العام للعيادة (`clinic`) وكود العيادة المعتمد (`clinicId`) دون كشف معرفات قواعد البيانات التراكمية أو بنية التخزين السحابي.

---

### 3. اشتقاق المفاتيح وبروتوكول التدوير السحابي (Tenant Key Derivation & Rotation Protocol)

لمنع تزوير البصمات المشفرة حتى في حال تسريب توقيع أحد المراكز الطبية، تعتمد المنظومة على **اشتقاق مفاتيح توقيع فريدة لكل عيادة**:

$$K_{\text{tenant}} = \text{HMAC-SHA256}(K_{\text{base}}, \text{"healthvibe\_report\_tenant\_key:"} \parallel \text{ClinicId} \parallel \text{KeyVersion})$$

ثم يتم حساب البصمة الرقمية للتقرير باستخدام هذا المفتاح الفريد:
$$\text{Signature} = \text{HMAC-SHA256}(K_{\text{tenant}}, \text{CanonicalEnvelope})$$

```javascript
// اشتقاق مفتاح العيادة المعزول والمشروط بإصدار المفتاح
const tenantSigningKey = crypto.createHmac('sha256', baseKey)
  .update(`healthvibe_report_tenant_key:${cleanClinic}:${keyVersion}`)
  .digest();
```

#### بروتوكول تدوير المفاتيح السحابي (Key Rotation Protocol):
- تتيح الدالة `rotateSigningSecret(newSecret, newVersion)` تدوير المفتاح الرئيسي سنوياً (مثلاً من `v1` إلى `v2`).
- **التوافق العكسي التام (Zero-Breakage Backward Compatibility):**
  تحتفظ المنظومة بسجل المفاتيح `keyRegistry`، حيث تظل التقارير القديمة المعتمدة بـ `v1` قابلة للتحقق ومطابقة البصمة بنسبة 100%، بينما تُوقع أي تقارير جديدة بـ `v2`.

---

### 4. مكافحة الهجمات التوقيتية والقنوات الجانبية (Timing-Safe Side-Channel Defense)

1. **المقارنة ذات التوقيت الثابت (`safeStringCompare`):**
   تعتمد البوابة على `crypto.timingSafeEqual` لفحص البصمة الرقمية القادمة من الـ QR:
   ```javascript
   function safeStringCompare(a, b) {
     if (typeof a !== 'string' || typeof b !== 'string') return false;
     const bufA = Buffer.from(a, 'utf8');
     const bufB = Buffer.from(b, 'utf8');
     if (bufA.length !== bufB.length) return false;
     return crypto.timingSafeEqual(bufA, bufB);
   }
   ```
2. **معادلة زمن استجابة السجلات غير الموجودة (Equalized Dummy Timing):**
   عندما يمرر المهاجم رقم تقرير عشوائي مع قيمة تجزئة تجريبية، إذا كان التقرير غير موجود في السجل، تقوم البوابة بإجراء مقارنة وهمية بتوقيت ثابت مع تجزئة افتراضية (`dummyHash`)، مما يمنع المهاجم من استغلال الفارق الزمني (عادة عدة ميكروثانية) لاستنتاج ما إذا كان الرقم المرجعي موجوداً في النظام أم لا.

---

### 5. تطهير المدخلات والتصدي لمحاولات الحقن (OWASP CWE-22, CWE-79, CWE-117 Defense)

تخضع كافة معلمات التحقق (`refOrId` و `hash`) لفلترة وتطهير صارم قبل معالجتها:

```javascript
sanitizeReferenceInput(rawRef) {
  if (typeof rawRef !== 'string' || !rawRef) return null;
  // إزالة محارف التعمية ذات العرض الصفري
  let clean = rawRef.replace(/[\u200B-\u200D\uFEFF]/g, '');
  // حظر محارف التحكم والأسطر الجديدة
  clean = clean.replace(/[\x00-\x1F\x7F]/g, '').trim();
  // حظر محاولات تجاوز المسارات
  if (clean.includes('..') || clean.includes('/') || clean.includes('\\')) {
    return null;
  }
  // اقتصار النمط على المحارف الآمنة فقط
  if (!/^[A-Za-z0-9_-]{3,64}$/.test(clean)) {
    return null;
  }
  return clean.toUpperCase();
}
```

- **تحييد CWE-22 (Path Traversal):** الحظر الصارم لأي تسلسلات مثل `../../etc/passwd` أو `..\windows\win.ini`.
- **تحييد CWE-79 (XSS):** حظر وتطهير أي وسوم برمجية مثل `<script>` قبل تضمينها في الاستجابة.
- **تحييد CWE-117 (CRLF Injection):** إزالة رموز `\r` و `\n` لمنع تزوير سجلات الخادم.

---

### 6. التحصين ضد تقنيات التعمية المعادية للبيانات السريرية (Adversarial PHI Obfuscation Defense)

وفقاً للمادة 12 من القانون رقم 151 لسنة 2020، تعتبر البيانات الصحية بيانات حساسة محظور معالجتها دون مسوغ، ولذلك تم تزويد محرك الفحص `assertZeroPhiInVerificationResponse` بآليات تكشف محاولات التعمية الالتفافية:
1. **الأرقام القومية المفصولة بمسافات أو فواصل:**
   - كشف الصيغ مثل `2 9 5 0 1 0 1 1 2 3 4 5 6 7` أو `2-95-01-01...`.
   - يتم تجريد السلسلة من المسافات والفواصل `[\s\-_.]` وإجراء الفحص البات.
2. **أرقام الهواتف المفصولة بمسافات:**
   - كشف الصيغ مثل `0 1 0 1 2 3 4 5 6 7 8`.
3. **حقن الكائنات المتداخلة:**
   - فحص متداخل لكافة المفاتيح السريرية المحظورة (`diagnosis`, `symptom`, `vitals`, `medications`, `prescription`, `bloodpressure`).

---

### 7. أدلة التحقق واختبارات الأمان (Security Verification & Test Evidence)

تم تطوير حزمة اختبارات الأمان والعزل في [`tests/report_verification_security_and_isolation.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/report_verification_security_and_isolation.test.js) وحققت نسبة نجاح **100%**:

```powershell
node --test tests/report_verification_security_and_isolation.test.js
```
```text
✔ Security & Isolation: Multi-Tenant Clinic Boundary Isolation (2.2ms)
✔ Security: OWASP CWE-22 Path Traversal, CWE-79 XSS & Malicious Injection Defense (2.3ms)
✔ Security: Cryptographic Key Rotation Protocol maintains seamless backward compatibility (0.8ms)
✔ Security: Per-Clinic Isolated Key Derivation prevents cross-clinic signature forgery (0.2ms)
✔ Security: Constant-Time Timing-Safe Comparison guards against side-channel leaks (0.2ms)
✔ Security & Privacy: Adversarial PHI Obfuscation Defense (Egyptian Law 151/2020) (0.8ms)
✔ Security: Anti-Enumeration & Equalized Dummy Execution Timing on missing reports (0.5ms)

Tests: 7 passed, 7 total (100% Success)
Time:  107ms
```

وإجمالي الاختبارات المشتركة لبوابة التحقق (15/15 Pass عبر المسارين الأول والثاني):
- [`tests/report_verification_engineering.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/report_verification_engineering.test.js) (8/8 pass)
- [`tests/report_verification_security_and_isolation.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/report_verification_security_and_isolation.test.js) (7/7 pass)
