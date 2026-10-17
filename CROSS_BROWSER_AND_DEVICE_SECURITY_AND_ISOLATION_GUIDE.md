# دليل ضوابط الحماية والتشفير والعزل لتوافق المتصفحات والهواتف
## Cross-Browser & Mobile Device Security, Encryption & Isolation Guide
### Health Vibe AI Platform — Enterprise Mobile Security Specification (Version 1.0)
> **المعايير القانونية والأمنية:** متوافق بالكامل مع **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020**، ومعايير أمن وسرية المعلومات الصحية **HIPAA Security Rule § 164.312 (Device & Media Controls)** و **OWASP Mobile Application Security (MASVS)**.

---

## 1. الملخص التنفيذي ونموذج التهديدات للهواتف في مصر (Executive Summary & Threat Model)

يتميز استخدام الهواتف الذكية في القطاع الصحي والعيادات في مصر بنمطين رئيسيين:
1. **أجهزة مشتركة في العيادات والمراكز الطبية (Shared Clinic Tablets/Phones):** يستخدمها التمريض والأطباء لفرز المرضى وإدخال القياسات السريرية، مما يتطلب عزلاً صارماً بين جلسات المستخدمين ومنع بقاء أي بيانات في الذاكرة المؤقتة أو الحقول.
2. **أجهزة المرضى الشخصية والعائلية (Shared Family Phones):** حيث يشترك أفراد الأسرة في هاتف واحد لتلقي الرعاية، مما يفرض منع لوحات المفاتيح الذكية (Gboard, Samsung Keyboard, iOS QuickType) من تسجيل أو تخزين الأرقام القومية والتشخيصات في قواميس الاقتراحات التلقائية (Dictionary Learning Leakage).

```mermaid
flowchart TD
    subgraph MobileThreats["⚠️ مصادر التهديد على الهواتف والمتصفحات"]
        Keylogger["تسريب قواميس لوحات المفاتيح الذكية<br/>(Gboard / Samsung / QuickType)"]
        Screenshot["لقطات الشاشة في مبدل التطبيقات<br/>(iOS & Android App-Switcher)"]
        StorageLeak["تسريب التخزين المحلي غير المشفر<br/>(Plaintext LocalStorage / SessionStorage)"]
        Tracking["حظر ملفات تعريف الارتباط بالطرف الثالث<br/>(Safari ITP & Samsung Anti-Tracking)"]
        Clickjacking["هجمات التضمين داخل إطارات خبيثة<br/>(Mobile Clickjacking & Framing)"]
    end

    subgraph SecurityControls["🛡️ ضوابط الحماية والعزل المنفذة في Health Vibe"]
        InputHardener["تحصين حقول الإدخال<br/>protectSensitiveInputs()"]
        PrivacyCurtain["ستار حجب مبدل التطبيقات<br/>initMultitaskingPrivacyScreen()"]
        StorageAuditor["فاحص وحاجز التخزين المؤقت<br/>auditStorageIsolation()"]
        SessionPurge["تطهير الجلسات عند التبديل<br/>purgeDeviceSession()"]
        CspHeaders["سياسات CSP و X-Frame-Options<br/>frame-ancestors 'self'"]
    end

    subgraph ComplianceOutcomes["✅ مخرجات الامتثال والأمان"]
        ZeroPhi["Zero-PHI Guarantees (القانون 151)"]
        HipaaDevice["HIPAA § 164.312 Device Controls"]
        CrossBrowser["توافق تام مع Chrome, Safari, Samsung, Firefox"]
    end

    Keylogger --> InputHardener --> ZeroPhi
    Screenshot --> PrivacyCurtain --> HipaaDevice
    StorageLeak --> StorageAuditor --> ZeroPhi
    Tracking --> SessionPurge --> CrossBrowser
    Clickjacking --> CspHeaders --> CrossBrowser
```

---

## 2. تحصين حقول الإدخال ومنع تلصص لوحات المفاتيح (Mobile Input Hardening)

تفرض الدالة [`protectSensitiveInputs()`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/device-compatibility.js#L393) حزمة من الخصائص الصارمة على كافة الحقول الطبية والشخصية (الرقم القومي المصري، رقم الموبايل، كلمات المرور، رموز التحقق OTP، التشخيصات السريرية):

| الخاصية الأمنية (Attribute) | القيمة المقفلة | الغرض والهدف الوقائي |
| :--- | :---: | :--- |
| `autocomplete` | `"off"` أو توكنات محددة | منع المتصفح من اقتراح أسماء أو أرقام قومية لمرضى آخرين على نفس الجهاز. |
| `autocorrect` | `"off"` | منع محرك التصحيح التلقائي من تعديل الرموز الطبية والجرعات الدوائية. |
| `autocapitalize` | `"off"` | منع تكبير الأحرف تلقائياً في حقول التوكنات ومعرفات المرضى. |
| `spellcheck` | `"false"` | منع إرسال الكلمات الطبية الحساسة إلى خوادم التدقيق الإملائي السحابية لجهات خارجية. |
| `data-lpignore` | `"true"` | حظر تراكبات مديري كلمات المرور غير الموثوقة على أجهزة أندرويد من قراءة الحقول. |
| `data-form-type` | `"other"` | منع المتصفحات من تصنيف الاستمارة كبيانات شخصية قابلة للمشاركة. |

---

## 3. حماية مبدل التطبيقات ولقطات الشاشة (Multitasking Privacy Screen)

عند قيام الطبيب أو المريض بالتبديل بين التطبيقات على نظامي iOS أو Android، يقوم نظام التشغيل بالتقاط صورة مصغرة (Snapshot) لواجهة التطبيق لحفظها في مبدل التطبيقات (App Switcher / Recents). في حال كانت الشاشة تحوي تقريراً طبياً أو نتيجة فرز سريري، فإن هذه الصورة قد تظل مكشوفة لأي شخص يمسك بالهاتف.

### آلية الحماية المنفذة:
تقوم دالة `initMultitaskingPrivacyScreen()` بالاستماع اللحظي لحدث `document.visibilitychange` و `window.pagehide`:
1. بمجرد تحول `document.visibilityState` إلى `'hidden'`، يتم فوراً تفعيل ستار الحجب الطبي `#hvMobilePrivacyCurtain`:
   ```css
   #hvMobilePrivacyCurtain {
     position: fixed;
     inset: 0;
     z-index: 9999999;
     background: rgba(7, 25, 27, 0.95);
     backdrop-filter: blur(25px);
     -webkit-backdrop-filter: blur(25px);
   }
   ```
2. تظهر رسالة عربية رسمية: **«🔒 حماية الخصوصية الطبية: تم حجب الشاشة مؤقتاً لمنع التقاط السجلات الطبية وفق القانون 151 لسنة 2020»**.
3. بمجرد عودة المستخدم إلى التطبيق (`visibilityState === 'visible'`)، يتم إخفاء الستار فوراً وسلاسة.

---

## 4. تدقيق التخزين المحلي وحظر تسريب الهوية (Storage Isolation & Zero-PHI)

تمنع سياسة الأمان الصارمة في المنصة حفظ أي بيانات طبية غير مشفرة في `localStorage` أو `sessionStorage`.
تقوم دالة `auditStorageIsolation()` بمسح دوري لكافة المفاتيح المخزنة في المتصفح:
- **أنماط الكشف المحظورة:**
  - الأرقام القومية المصرية: `\b[23]\d{13}\b` (14 رقماً).
  - أرقام الموبايل المصرية: `(?:\+?20|0)?1[0125]\d{8}\b`.
  - عناوين البريد الإلكتروني: `\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b`.
- **الإجراء التلقائي:**
  في حال رصد أي قيمة تطابق هذه الأنماط، يتم حجرها وحذفها فوراً (`store.removeItem(key)`) مع إطلاق تقرير تدقيق أمني.

---

## 5. تطهير الجلسات على الأجهزة المشتركة (Shared Workstation Session Purge)

عند قيام المستخدم بتسجيل الخروج أو تبديل الحساب السريري في العيادة، تضمن دالة `purgeDeviceSession()`:
1. تصفير ومسح كافة حقول الإدخال الحساسة في الـ DOM فوراً (كلمات السر، رموز OTP، الأرقام القومية).
2. استدعاء `auditStorageIsolation()` لمسح أي مخلفات مؤقتة في الذاكرة.
3. تفريغ الذاكرة المؤقتة للفرز السريري لضمان عدم اطلاع الطبيب أو المريض التالي على سجلات سابقة.

---

## 6. توافقية سياسات التتبع والملفات عبر المتصفحات (Safari ITP & Samsung Anti-Tracking)

تطبق متصفحات Safari (عبر محرك **Intelligent Tracking Prevention - ITP**) ومتصفح Samsung Internet (عبر **Smart Anti-Tracking**) قيوداً مشددة على ملفات تعريف الارتباط بالطرف الثالث (3rd-Party Cookies) وتفرض عزل التخزين (Storage Partitioning):
- **المعالجة الهندسية في المنصة:**
  - تم تجريد المنصة بالكامل من أي سكريبتات تتبع خارجية (مثل Facebook Pixel أو Google Analytics Legacy).
  - الاعتماد التام على مصادقة Firebase Token عبر ترويسات `Authorization: Bearer <TOKEN>` المباشرة دون الاعتماد على كوكيز خارجية معرضة للحظر أو التقييد.

---

## 7. حماية الإطارات وهجمات الاختطاف (Clickjacking & Frame Defense)

لمنع تضمين واجهات الفرز السريري داخل إطارات مجهولة أو خداع المستخدمين للنقر على أزرار طبية حساسة عبر الهاتف، تم تعزيز ترويسات الأمان في [`backend/server.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/server.js) و [`firebase.json`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/firebase.json):
- `X-Frame-Options: SAMEORIGIN`
- `Content-Security-Policy: frame-ancestors 'self' https://health-vibes-a4b3b.firebaseapp.com;`

---

## 8. نتائج اختبارات الحماية والعزل والتشفير (8/8 بنجاح 100%)

تم إنشاء وتشغيل حزمة الاختبارات الشاملة [`tests/cross_browser_device_security_and_isolation.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/cross_browser_device_security_and_isolation.test.js):

```bash
npm run test:cross-browser-security
```

```text
✔ MOBILE SECURITY 1: protectSensitiveInputs() hardens mobile inputs against keyboard keylogging and auto-suggestions (1.9ms)
✔ MOBILE SECURITY 2: initMultitaskingPrivacyScreen() creates and controls privacy blur during app switching (0.5ms)
✔ MOBILE SECURITY 3: auditStorageIsolation() detects and auto-purges plaintext PHI from Web Storage (0.7ms)
✔ MOBILE SECURITY 4: purgeDeviceSession() purges storage and sensitive inputs for shared clinic devices (0.6ms)
✔ MOBILE SECURITY 5: App avoids third-party tracking cookies under Safari ITP and Samsung Anti-Tracking (4.1ms)
✔ MOBILE SECURITY 6: Validates framing defense headers across mobile browsers (3.3ms)
✔ MOBILE SECURITY 7: app/app.js exposes security helpers on window (7.2ms)
✔ MOBILE SECURITY 8: Zero-PHI invariance across mobile privacy screen curtain and overlays (0.6ms)

ℹ tests 8 | pass 8 | fail 0 | duration_ms 26.2ms
```
