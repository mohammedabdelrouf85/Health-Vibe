# دليل اختبارات التحقق الشاملة وضمان عدم حدوث أعطال تراجعية للسيو التقني
**Technical SEO Regression & Integration Guide — Health Vibe AI Egypt**

---

## 1. الأهداف الهندسية وضمانات عدم التراجع (Objectives & Regression Invariance)

يقدم هذا الدليل المنهجية الهندسية الشاملة للتحقق من عدم حدوث أي أعطال تراجعية (Regression Invariance) عبر جميع مكونات السيو التقني (Technical SEO)، بما يضمن تصدر نتائج البحث في جمهورية مصر العربية وفقاً لإرشادات **Google Search Central** ومعايير **Schema.org** الطبية الصارمة.

### ضمانات عدم التراجع الأساسية:
1. **تطابق الروابط المعيارية وخريطة الموقع (Canonical & Sitemap Parity):** ارتباط كل صفحة عامة برابطها المعياري المعتمد ومطابقته التامة مع عناوين `<loc>` ووسوم اللغات البديلة `xhtml:link` في `sitemap.xml`.
2. **سلامة البيانات الهيكلية (Structured Data Graph Integrity):** خلو بيانات Schema.org المنظمة من أي أخطاء تفسيرية أو حقول مفقودة، وتأكيد اعتماد الجراف الطبي المزدوج (`MedicalOrganization` + `MedicalWebPage` / `MedicalBusiness` + `SoftwareApplication`).
3. **سلامة النماذج والواجهات التفاعلية (UI & Lead Form Preservation):** حماية نماذج تسجيل العيادات في [app/clinics.html](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/clinics.html) وواجهات الفرز السريري في [app/index.html](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/index.html) من أي تضارب ناتج عن حقن وسوم الميتا أو السكربتات الديناميكية.
4. **حظر تسريب المسارات السريرية والخاصة (Private Route Shields):** منع زواحف البحث تماماً من الوصول إلى سجلات المرضى أو واجهات البرمجة الخلفية عبر `robots.txt` وترويسات `X-Robots-Tag`.
5. **التبديل الديناميكي للغة دون تسريب ذاكرة (i18n Dynamic Re-hydration):** تحديث عناوين وأوصاف الصفحات ديناميكياً عند تبديل اللغة بين العربية (`ar-EG`) والإنجليزية (`en-EG`).

---

## 2. مصفوفة اختبارات التحقق والتكامل التراجعي (Regression Test Matrix)

تم تنفيذ وتوثيق حزمة الاختبارات في [tests/technical_seo_regression_and_integration.test.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/technical_seo_regression_and_integration.test.js):

| رقم الاختبار | نطاق التحقق (Test Scope) | الملفات المستهدفة | معايير النجاح والتحقق التراجعي | الحالة |
| :---: | :--- | :--- | :--- | :---: |
| **TEST 1** | استهداف مصر الجغرافي ووسوم الميتا | `index.html`, `app/index.html`, `app/clinics.html` | تحقق `geo.region=EG-C`, `Cairo, Egypt`, إحداثيات القاهرة، ووسوم OpenGraph 1200x630 | ✅ نجح 100% |
| **TEST 2** | سلامة الرسوم الهيكلية Schema.org | `index.html`, `app/index.html`, `app/clinics.html` | اكتمال كائنات `MedicalOrganization` و `MedicalWebPage` و `MedicalBusiness` مع عملة `EGP` | ✅ نجح 100% |
| **TEST 3** | تطابق Canonical و Hreflang مع Sitemap | الصفحات العامة + `sitemap.xml` | مطابقة كل رابط معياري في HTML مع `<loc>` في خريطة الموقع بدون أي انحراف | ✅ نجح 100% |
| **TEST 4** | صحة بنية XML وهرمية الأولويات | `sitemap.xml`, `app/sitemap.xml` | إعلان XML، نطاقات sitemap/xhtml، وتوزيع الأولويات (`1.0` للرئيسية، `0.9` للمحاور) | ✅ نجح 100% |
| **TEST 5** | توجيهات الزواحف ودروع الحظر السريري | `robots.txt`, `app/robots.txt` | تحديد Googlebot/Bingbot، إتاحة الوسائط، وحظر `/api/` و `/records/` و `?view=patient` | ✅ نجح 100% |
| **TEST 6** | سلامة عناصر النموذج التفاعلي للعيادات | `app/clinics.html` | بقاء نموذج `clinicLeadForm` وحقوله التسعة وباقات الأسعار وقسم الأسئلة الشائعة | ✅ نجح 100% |
| **TEST 7** | التبديل الديناميكي للغات وتحديث DOM | `seo-optimizer.js` | تطبيق السيو العربي والإنجليزي ديناميكياً وتحديث عناصر الميتا بدون تكرار | ✅ نجح 100% |
| **TEST 8** | تدقيق السيو الآلي وحصد الدرجة الكاملة | الصفحات العامة الثلاث | تحقيق **100/100** في التدقيق الآلي الشامل مع صفر أخطاء (`issuesCount: 0`) | ✅ نجح 100% |
| **TEST 9** | تكامل خادم Express تحت ضغط الزواحف | `backend/server.js` | تقديم `/robots.txt` و `/sitemap.xml` بتخزين الحافة، وتفعيل خنق الطلبات الزائدة (HTTP 429) | ✅ نجح 100% |

---

## 3. التحقق المعماري التفصيلي (Detailed Architectural Verification)

### 3.1. الاستهداف الجغرافي لجمهورية مصر العربية (Local SEO Pack Egypt)
تم ضبط وتأكيد الوسوم في كافة ملفات المدخل العام لتثبيت الحضور المحلي في القاهرة والجيزة وعموم محافظات مصر:
```html
<meta name="geo.region" content="EG-C">
<meta name="geo.placename" content="Cairo, Egypt">
<meta name="geo.position" content="30.0444;31.2357">
<meta name="ICBM" content="30.0444, 31.2357">
<meta property="og:locale" content="ar_EG">
<meta property="og:locale:alternate" content="en_US">
```

### 3.2. تطابق الروابط المعيارية مع خريطة الموقع
يمنع الاختبار أي تضارب بين الرابط المذكور في `<link rel="canonical">` والرابط المفهرس في `sitemap.xml`:
- الصفحة الرئيسية: `https://healthvibe.ai/` (أولوية `1.0` - تحديث دوري)
- بوابة المرضى: `https://healthvibe.ai/app/` (أولوية `0.9`)
- بوابة العيادات: `https://healthvibe.ai/app/clinics.html` (أولوية `0.9`)

### 3.3. تحصين المسارات وحظر فهرسة البيانات الحساسة
تضمن منظومة الاختبارات بقاء دروع الحماية نشطة على مستوى خادم Express وملفات التوجيه:
- حظر أرشفة كشوف المرضى وقوائم الفرز والتقارير:
  ```txt
  Disallow: /api/
  Disallow: /records/
  Disallow: /private/
  Disallow: /app/?view=patient
  Disallow: /app/?view=doctor
  Disallow: /app/?view=admin
  ```
- ترويسة استجابة الخادم المشددة على كافة نقاط واجهات البرمجة:
  ```http
  X-Robots-Tag: noindex, nofollow, noarchive, nosnippet
  ```

### 3.4. حماية الخوادم من هجمات كشط البيانات (Anti-Scraping Throttling)
- تخصيص محدد معدل الزواحف `publicSeoLimiter` بمعدل 120 طلباً في الدقيقة.
- التحقق الآلي من توليد رمز الخطأ `HTTP 429 Too Many Requests` مع ترويسة `Retry-After` عند إرسال دفقات زحف تفوق 120 طلباً/دقيقة.

---

## 4. دليل تشغيل حزم الاختبارات التراجعية (CI/CD Verification Runbook)

تم تسجيل أوامر التشغيل رسمياً في [package.json](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/package.json):

```bash
# 1. اختبارات الهندسة التقنية للسيو والبيانات المنظمة
npm run test:seo-technical

# 2. اختبارات الأمان والتشفير وعزل البيانات السريرية (Zero-PHI)
npm run test:seo-security

# 3. اختبارات التحقق التراجعي الشاملة والتكامل الحي
npm run test:seo-regression

# 4. اختبارات حوكمة المحتوى الطبي ومسح الادعاءات غير المعتمدة
npm run test:seo
```

### ملخص نتائج تشغيل الاختبارات الأربعة:
- `test:seo-technical`: **9/9 اجتياز بنسبة 100%** (27.8 مللي ثانية)
- `test:seo-security`: **7/7 اجتياز بنسبة 100%** (خلو تام من أي بيانات PII/PHI)
- `test:seo-regression`: **9/9 اجتياز بنسبة 100%** (صفر أعطال تراجعية، تدقيق 100/100)
- `test:seo`: **7/7 اجتياز بنسبة 100%** (صفر ادعاءات طبية مضللة، بروتوكول مراجعة معتمد)

---

## 5. مراجع الملفات وروابط المكونات (Component References)

- جناح الاختبارات التراجعية والتكاملية: [technical_seo_regression_and_integration.test.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/technical_seo_regression_and_integration.test.js)
- جناح اختبارات الأمان والعزل: [technical_seo_security_and_isolation.test.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/technical_seo_security_and_isolation.test.js)
- جناح الاختبارات الهندسية الأساسية: [technical_seo_engineering.test.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/technical_seo_engineering.test.js)
- جناح حوكمة المحتوى والميتاداتا: [seo_metadata_and_content_governance.test.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/seo_metadata_and_content_governance.test.js)
- وحدة السيو والبيانات الهيكلية: [seo-optimizer.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/seo-optimizer.js)
- خادم المنظومة وترويسات الاستجابة: [server.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/server.js)
- ملف تعريف الحزم البرمجية: [package.json](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/package.json)
- الصفحة العامة الرئيسية: [index.html](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/index.html)
- بوابة المرضى العامة: [app/index.html](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/index.html)
- بوابة العيادات والمراكز الطبية: [app/clinics.html](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/clinics.html)
- خريطة الموقع المحدثة: [sitemap.xml](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/sitemap.xml)
- توجيهات زواحف البحث: [robots.txt](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/robots.txt)
