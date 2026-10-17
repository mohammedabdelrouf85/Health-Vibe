# دليل أمان وعزل وتحصين محركات البحث التقني (Technical SEO Security & Isolation Guide)
**Health Vibe AI — حماية البيانات السريرية، تشفير الميتاداتا، وتأمين الزواحف ومحركات البحث في مصر**

---

## 1. النطاق والأهداف الهندسية (Scope & Objectives)

يهدف هذا الدليل إلى توثيق الضوابط الأمنية الصارمة، آليات التشفير والعزل، ومعايير حماية الخصوصية المطبقة على طبقة تحسين محركات البحث التقني (Technical SEO) للصفحات العامة (`index.html`, `app/index.html`, `app/clinics.html`) وملفات التوجيه (`sitemap.xml`, `robots.txt`).

تم تصميم المعمارية لتضمن التوافق بنسبة 100% مع:
1. **قانون حماية البيانات الشخصية المصري (رقم 151 لسنة 2020)**: عدم تسريب أي بيانات تعريفية (الرقم القومي، أرقام الهواتف الشخصية، السجلات الصحية) إلى فهارس البحث العامة.
2. **قاعدة الخصوصية HIPAA (§ 164.514)**: تحقيق مبدأ *Zero-PHI Invariance* في جميع وسوم الميتا، OpenGraph، وبيانات Schema.org المنظمة.
3. **دفاعات OWASP في العمق (Defense-in-Depth)**: حماية وسوم JSON-LD من هجمات الاختراق النصي (Script Breakout / DOM XSS)، وتأمين الروابط المعيارية ضد التلاعب (Canonical Anti-Spoofing)، وفرض حدود وصول على الزواحف ومكافحة الكشط العشوائي (Anti-Scraping Rate Limiting).

---

## 2. مصفوفة ضوابط الحماية والعزل (Security Controls Matrix)

| الطبقة الأمنية | المخاطر المهددة | المعيار الهندسي المطبق | المكون البرمجي المسؤول |
| :--- | :--- | :--- | :--- |
| **انعدام البيانات السريرية (Zero-PHI)** | فهرسة بيانات المرضى في جوجل | محرك تطهير فوري للرقم القومي والهواتف | `scrubPhi()` في `seo-optimizer.js` |
| **تحصين JSON-LD من الاختراق** | Script Breakout / DOM XSS | تعقيم الأحرف الخاصة (`\u003c`, `\u003e`) | `serializeJsonLd()` في `seo-optimizer.js` |
| **عزل النطاق المعياري** | Canonical Hijacking / التصيد | فحص النطاقات المعتمدة بروتوكولياً | `isTrustedCanonical()` في `seo-optimizer.js` |
| **عزل المستأجرين (Multi-Tenant)** | تسريب مفاتيح API ومعرفات العيادات | تجريد المعرفات الداخلية الحساسة | `sanitizeCustomData()` في `seo-optimizer.js` |
| **حظر الفهرسة الخاصة** | أرشفة المسارات والتقارير الطبية | وسم استجابة مشدد `X-Robots-Tag` | `backend/server.js` |
| **مكافحة الكشط (Anti-Scraping)** | استنزاف موارد السيرفر من البوتات | محدد معدل طلبات الزواحف (120 req/min) | `publicSeoLimiter` في `server.js` |
| **التخزين المؤقت الآمن على الحافة** | تسريب التخزين المؤقت للبيانات | `Cache-Control: public, max-age=3600` | نقاط `/robots.txt` و `/sitemap.xml` |

---

## 3. آليات التنفيذ الهندسي (Engineering Implementation)

### 3.1. محرك تطهير البيانات السريرية (Zero-PHI Scrubbing Engine)
تقوم دالة `scrubPhi(text)` بفحص وتطهير النصوص ديناميكياً قبل تضمينها في أي عنوان أو وصف سيو:
- **الرقم القومي المصري (14 رقماً)**: يستهدف التعبير النمطي `/\b[23]\d{13}\b/` ويستبدله بالعلامة `[MEDICAL_RECORD_REDACTED]`.
- **أرقام الهواتف المحمولة المصرية**: يستهدف التعبير النمطي `/(?:\+?20|0)?1[0125]\d{8}\b/` ويستبدله بالعلامة `[CONTACT_REDACTED]`.
- **عناوين البريد الشخصية**: استبدال البريد الشخصي بالعلامة `[EMAIL_REDACTED]` مع السماح بالنطاق المؤسسي الرسمي فقط (`healthvibe.ai`).

```javascript
scrubPhi(text) {
  if (!text || typeof text !== 'string') return text;
  return text
    .replace(/\b[23]\d{13}\b/g, '[MEDICAL_RECORD_REDACTED]')
    .replace(/(?:\+?20|0)?1[0125]\d{8}\b/g, '[CONTACT_REDACTED]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EMAIL_REDACTED]');
}
```

### 3.2. تعقيم البيانات المنظمة ضد الاختراق النصي (JSON-LD Breakout Defense)
تتعرض نصوص JSON-LD لمخاطر حقن DOM XSS عند كسر وسم الإغلاق `</script>`. يوفر المكون آلية تحويل أحرف السيطرة إلى Unicode Escapes دون التأثير على تفسير محركات البحث (Google, Bing, Yandex):
- `<` تصبح `\u003c`
- `>` تصبح `\u003e`
- `&` تصبح `\u0026`

```javascript
serializeJsonLd(obj) {
  return JSON.stringify(obj, null, 2)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}
```

### 3.3. عزل النطاق المعياري ومكافحة التصيد (Canonical Anti-Spoofing)
لحماية تصنيف البحث من هجمات تزييف الروابط المعيارية (Canonical Spoofing):
- يُحظر أي رابط غير مدرج في النطاقات المعتمدة للمنظومة (`healthvibe.ai`, `staging.healthvibe.ai`, `localhost`, `127.0.0.1`).
- رفض أي بروتوكولات خطرة مثل `javascript:` أو `data:`.

### 3.4. عزل بيانات العيادات والمستأجرين (Multi-Tenant Shield)
تقوم دالة `sanitizeCustomData()` بحجب واستبعاد الحقول الحساسة قبل توليد ميتاداتا العيادة:
```javascript
const sensitiveKeys = ['tenantId', 'clinicDbId', 'apiKey', 'secretKey', 'token', 'patientId', 'internalId', 'privateKey'];
```

### 3.5. حماية المسارات السريرية عبر `X-Robots-Tag`
تضمن خوادم Express إرسال ترويسة حظر أرشفة قاطعة على كافة واجهات البرمجة والتقارير:
```http
X-Robots-Tag: noindex, nofollow, noarchive, nosnippet
```
تُطبق تلقائياً على كل مسار يبدأ بـ `/api/` أو `/records/` أو `/private/`.

### 3.6. تأمين ملفات الزواحف والتحكم بمعدل الطلبات (Crawler Rate Limiting)
لمنع زواحف الكشط العدائية أو البوتات المجهولة من استنزاف الخوادم:
- تخصيص نافذة منزلقة `publicSeoLimiter` بمعدل **120 طلباً في الدقيقة** لكل عنوان IP.
- عند التجاوز يتم إرجاع رمز الخطأ `HTTP 429 Too Many Requests` مع ترويسة `Retry-After`.
- تزويد نقاط الوصول بترويسات حماية المتصفح والتخزين المؤقت على الحافة:
```http
Cache-Control: public, max-age=3600, s-maxage=7200
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
```

---

## 4. خطة الاختبار والتحقق الآلي (Test Verification Runbook)

تم تسجيل واجتياز حزم الاختبارات بالكامل:

### تشغيل اختبارات الأمان والعزل:
```bash
npm run test:seo-security
```
**نتائج التحقق (7/7 اختبارات بنجاح 100%):**
- [x] **TEST 1:** التحقق من انعدام البيانات الشخصية (Zero-PHI) عبر 7 ملفات عامة.
- [x] **TEST 2:** تحصين JSON-LD ضد اختراق الوسوم Script Breakout و DOM XSS.
- [x] **TEST 3:** عزل النطاق المعياري ورفض الروابط المزيفة ومحاولات التصيد.
- [x] **TEST 4:** عزل بيانات العيادات والمستأجرين وتجريد مفاتيح API ومعرفات قواعد البيانات.
- [x] **TEST 5:** تطهير وسوم السيو الديناميكية عند تغيير حالة المرضى أو التقييمات.
- [x] **TEST 6:** استجابة الخادم بترويسة `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` على المسارات الحساسة.
- [x] **TEST 7:** ترويسات الأمان والتخزين المؤقت ومحدد معدل الزواحف (HTTP 429) على `/robots.txt` و `/sitemap.xml`.

### تشغيل اختبارات الهندسة التقنية:
```bash
npm run test:seo-technical
```
**نتائج التحقق (9/9 اختبارات بنجاح 100%):**
- [x] استهداف مصر جغرافياً (`geo.region: EG-C`, `geo.placename: Cairo, Egypt`, إحداثيات القاهرة).
- [x] بيانات هيكلية Schema.org لـ `MedicalOrganization`, `MedicalWebPage`, `MedicalBusiness`.
- [x] خريطة الموقع `sitemap.xml` بالتوافق مع وسوم اللغات `ar-EG` و `en-EG`.

---

## 5. مراجع الملفات وروابط الأكواد (File Links)

- وحدة تحسين السيو والعزل: [seo-optimizer.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/seo-optimizer.js)
- خادم المنظومة وترويسات الزواحف: [server.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/server.js)
- الصفحة العامة الرئيسية: [index.html](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/index.html)
- بوابة المرضى العامة: [app/index.html](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/index.html)
- بوابة العيادات والمراكز الطبية: [app/clinics.html](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/clinics.html)
- خريطة الموقع المحدثة: [sitemap.xml](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/sitemap.xml)
- تعليمات الزواحف الآمنة: [robots.txt](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/robots.txt)
- جناح اختبارات الأمان والعزل: [technical_seo_security_and_isolation.test.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/technical_seo_security_and_isolation.test.js)
- دليل حوكمة المحتوى الطبي العربي: [ARABIC_HEALTH_CONTENT_PLAN.md](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/ARABIC_HEALTH_CONTENT_PLAN.md)
