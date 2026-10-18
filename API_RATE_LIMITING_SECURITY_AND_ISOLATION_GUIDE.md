# دليل الأمان والتشفير والعزل لتحديد معدل الطلبات (Security, Encryption & Isolation Guide)
## Cryptographic Hardening, Threat Defense & Egyptian Law 151/2020 Compliance
### Health Vibe AI Platform — Enterprise Medical Grade

---

## 1. ملخص ضوابط الأمان والتشفير والعزل (Executive Security Summary)

صُممت طبقة **تحديد معدل الطلبات والتحكم بالتدفق (API Rate Limiting & Throttling)** بمنصة **Health Vibe AI** لتعمل كصمام أمان ودفاع استباقي في العمق (Defense-in-Depth).
تم تضمين الضوابط الأمنية والتشفيرية والعزل الإكلينيكي الصارم وفق متطلبات:
1. **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** (المادتين 3 و 4 - حظر تخزين الهويات والبيانات الشخصية الصريحة).
2. **المعايير الدولية لأمان المعلومات الصحية HIPAA (§ 164.312 Technical Safeguards)**.
3. **أفضل الممارسات المتبعة في منصات الذكاء الاصطناعي الطبي العالمية (Docus AI Benchmark)**.

---

## 2. مصفوفة التهديدات الأمنية وضوابط الحماية والتشفير (Threat & Mitigation Matrix)

| التهديد الأمني (Threat Vector) | آلية الهجوم المحتملة | الضابط البرمجي والتشفيري المطبق (Control & Mitigation) | المعيار / القانون | مستوى الخطورة |
| :--- | :--- | :--- | :---: | :---: |
| **هجمات استنزاف الذكاء الطبي (`LLM Denial-of-Wallet`)** | استنزاف رموز الاستدلال وحصص Gemini/OpenAI بطلبات متلاحقة | سقف 20 طلب/دقيقة مع طفرة 5 ومراقبة الـ UID المشفر | معيار Docus AI | `CRITICAL` |
| **هجمات التخمين والاختراق الغاشم (`Credential Stuffing / OTP Brute Force`)** | محاولات متكررة لتخمين كلمات المرور أو رموز OTP | سقف 10 طلبات/دقيقة + **قفل أمني تصاعدي (15 دقيقة)** عند تكرار 3 مخالفات | NIST SP 800-63B | `CRITICAL` |
| **ظاهرة الجار المزعج وتداخل العيادات (`Noisy-Neighbor Starvation`)** | استهلاك عيادة واحدة لكافة الموارد فتعطل باقي المراكز الطبية | **عزل ممرات التزامن (`Multi-Tenant Concurrency Lanes`)** بسقف 50 طلباً نشطاً لكل عيادة | قانون 151/2020 | `HIGH` |
| **تخزين عناوين الـ IP الصريحة في الذاكرة (`Plaintext PII Storage`)** | كشف عناوين الـ IP الخاصة بالمرضى في تفريغات الذاكرة | **تشفير التعمية أحادية الاتجاه (`HMAC-SHA256 Pseudonymization`)** | المادة 3 - قانون 151 | `HIGH` |
| **هجمات التوقيت الجانبية (`Side-Channel Timing Attacks`)** | قياس الفروق الزمنية بالنانو ثانية لاستنتاج الرموز السرية | **التحقق بالزمن الثابت (`crypto.timingSafeEqual`)** | RFC 2104 | `HIGH` |
| **حقن الكائنات وتلويث النماذج (`Prototype Pollution / Tenant Injection`)** | تمرير معرفات مستأجرين خبيثة مثل `__proto__` أو مسارات `../` | **التعقيم الصارم للمستأجر (`sanitizeTenantId`)** وتحديد الطول الأقصى | OWASP Top 10 | `HIGH` |
| **تسريب البيانات الصحية والتشخيصات (`PHI Leakage in Rate Limit Keys`)** | تضمين تشخيص أو رقم قومي أو قياسات حيوية في مفتاح التتبع | **صمام التحقق الصارم (`assertZeroPhi`)** الذي يحظر أي مصطلح إكلينيكي | HIPAA § 164.312 | `CRITICAL` |

---

## 3. تفاصيل آليات التشفير والعزل البرمجية (Cryptographic & Isolation Implementation)

### 1. تعمية وتشفير عناوين الـ IP (HMAC-SHA256 IP Pseudonymization)
امتثالاً للمادة (3) من قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020، يُحظر تخزين عناوين الـ IP الصريحة في ذاكرة التتبع العامة:
- يتم تشفير كل معرف بواسطة مفتاح ملحي عشوائي محمي (`Salt`) باستخدام دالة `HMAC-SHA256`:
  ```javascript
  const hash = crypto.createHmac('sha256', this.salt).update(cleanId).digest('hex');
  const bucketKey = `${tier.name}:h_${hash.substring(0, 32)}`;
  ```
- لا يمكن لأي مهاجم أو فاحص لذاكرة الخادم (RAM Dump) استعادة عنوان الـ IP الحقيقي للمريض أو الطبيب، مما يوفر خصوصية كاملة وسرية مطلقة.

### 2. مقاومة هجمات التوقيت الجانبية (Constant-Time Verification)
عند التحقق من الرموز المميزة أو التوقيعات الأمنية الخاصة بالعيادات والشركاء:
- يتم استخدام دالة `crypto.timingSafeEqual`:
  ```javascript
  timingSafeVerify(knownToken, providedToken) {
    const bufA = Buffer.from(knownToken, 'utf8');
    const bufB = Buffer.from(providedToken, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }
  ```
- يضمن هذا عدم قدرة أي طرف خارجي على قياس زمن المقارنة واستنتاج الرمز السري حرفاً بحرف.

### 3. التعقيم الصارم لمعرفات المستأجرين (Tenant ID Sanitization)
لحماية البنية التحتية من هجمات الحقن وتلويث النماذج الأولية في JavaScript:
- تقوم دالة `sanitizeTenantId` بفحص المعرف وحظر الكلمات المحجوزة (`__proto__`, `constructor`, `prototype`):
  ```javascript
  sanitizeTenantId(clinicId) {
    if (!clinicId) return 'global_tenant';
    const str = String(clinicId).trim();
    const clean = str.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 64);
    if (!clean || clean === '__proto__' || clean === 'constructor' || clean === 'prototype') {
      return 'sanitized_tenant';
    }
    return clean;
  }
  ```

### 4. القفل الأمني التصاعدي ضد الهجوم الغاشم (Progressive Anti-Brute-Force Lockout)
على مسارات المصادقة `AUTH_SECURITY` (تسجيل الدخول، التحقق بخطوتين OTP، استعادة الحساب):
- عند تكرار مخالفة السقف 3 مرات متتالية من نفس المعرف المشفر:
  - تفعيل القفل الأمني التلقائي لمدة **15 دقيقة (900 ثانية)**.
  - إرجاع رد فوري `HTTP 429` مع ترويسة `Retry-After: 900` وعلامة `isLockedOut: true`.
  - توثيق محاولة الاختراق في المؤشرات السحابية (`authLockoutsTriggered`).

### 5. صمام الأمان لمنع تسريب البيانات الصحية (Zero-PHI Runtime Guardrail)
يحتوي المكون البرمجي على فاحص إجباري `assertZeroPhi`:
- يفحص أي مفتاح تتبع أو معرف قبل المعالجة للتأكد من خلوه تماماً من الكلمات المحظورة:
  - `nationalId`, `patientName`, `diagnosis`, `prescription`, `vitalSigns`, `bloodPressure`, `medicalHistory`.
- في حال محاولة تمرير أي قيمة تحتوي على بيانات صحية، يتم رفض العملية فوراً واستدعاء استثناء أمني `SECURITY_ZERO_PHI_VIOLATION`.

---

## 4. التحقق واختبارات الأمان والعزل (Security Test Suite)

يتم التحقق المستمر من كافة ضوابط الأمان والتشفير عبر حزمة الاختبارات الشاملة في:
[`tests/api_rate_limiting_security_and_isolation.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/api_rate_limiting_security_and_isolation.test.js)

```powershell
node --test tests/api_rate_limiting_security_and_isolation.test.js
```
**نتائج الاختبارات (9 من 9 اختبارات ناجحة بنسبة 100%):**
1. ✅ عزل الجار المزعج: حظر هجوم الإغراق على عيادة أ دون أي تأثير على عيادة ب.
2. ✅ صد هجمات التخمين والهجوم الغاشم على مسارات المصادقة `AUTH_SECURITY`.
3. ✅ استخلاص وتعقيم عنوان الـ IP الحقيقي ومنع التلاعب عبر `X-Forwarded-For`.
4. ✅ انعدام تسريب البيانات الصحية (Zero-PHI) في الترويسات ومقاييس بروميثيوس.
5. ✅ تشفير وتعفية الـ IP عبر `HMAC-SHA256` ومنع التخزين الصريح بالذاكرة.
6. ✅ التحقق بالزمن الثابت ومقاومة هجمات التوقيت الجانبية (`timingSafeVerify`).
7. ✅ التعقيم الصارم للمستأجر وحظر ثغرات `__proto__` و `constructor`.
8. ✅ القفل الأمني التصاعدي لمدة 15 دقيقة عند تكرار محاولات الهجوم الغاشم.
9. ✅ صمام الـ Zero-PHI الصارم الذي يرفض المفاتيح الطبية تلقائياً.
