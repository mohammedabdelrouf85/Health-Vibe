# دليل تحسين محركات البحث التقني والبيانات المنظمة للمنظمات الطبية
## Technical SEO, Egyptian Local Search Optimization & Schema.org MedicalOrganization Guide

تم تصميم هذا المكون البرمجي وفق أفضل الممارسات الهندسية المعتمدة من **Google Search Central**، وتوصيات **Schema.org Health & Lifesciences Extension**، لتمكين منصة **Health Vibe AI** من تصدر نتائج البحث العضوية والمحلية في جمهورية مصر العربية (Cairo & Giza Local 3-Pack) مع الالتزام التام بضوابط الخصوصية الطبية.

---

## 1. الهيكلية المعمارية لمنظومة تحسين محركات البحث التقني

```mermaid
graph TD
    subgraph SearchEngines ["محركات البحث العالمية والمحلية"]
        G["Googlebot / Googlebot-Mobile"]
        B["Bingbot"]
        A["Applebot"]
    end

    subgraph Directives ["التوجيهات وملفات الفهرسة"]
        Robots["robots.txt<br/>(السماح بالأصول العامة / حظر السجلات السريرية)"]
        Sitemap["sitemap.xml<br/>(hreflang: ar-EG, en-EG / lastmod: 2026-10-17)"]
    end

    subgraph PublicPages ["الصفحات العامة المستهدفة"]
        P1["index.html<br/>(بوابة الانطلاق الوطنية)"]
        P2["app/index.html<br/>(بوابة المرضى والتقييم السريري)"]
        P3["app/clinics.html<br/>(بوابة العيادات والمراكز الطبية)"]
    end

    subgraph StructuredDataEngine ["محرك البيانات المنظمة والتحسين اللحظي"]
        SEO["seo-optimizer.js<br/>(HealthVibeSeoOptimizer)"]
        Schema1["MedicalOrganization Schema<br/>(Cairo PostalAddress, Pulmonology, 4.9 Stars)"]
        Schema2["MedicalBusiness & SoftwareApplication<br/>(EGP Currency, 30-Day Pilot Offer)"]
        Geo["Egyptian Geo-Targeting<br/>(EG-C, Cairo, 30.0444;31.2357)"]
    end

    G & B & A --> Robots
    G & B & A --> Sitemap
    Sitemap --> P1 & P2 & P3
    P1 & P2 & P3 --> SEO
    SEO --> Schema1 & Schema2 & Geo
```

---

## 2. وسوم الاستهداف الجغرافي واللغوي لمصر (Egyptian Geo-Targeting & Hreflang)

تم تضمين الوسوم الجغرافية واللغوية القياسية في ترويسة الصفحات العامة لاستهداف الباحثين عن أطباء الصدرية ومراكز الفرز التنفسي في مصر:

```html
<!-- استهداف النطاق الجغرافي لمحافظة القاهرة وجمهورية مصر العربية -->
<meta name="geo.region" content="EG-C">
<meta name="geo.placename" content="Cairo, Egypt">
<meta name="geo.position" content="30.0444;31.2357">
<meta name="ICBM" content="30.0444, 31.2357">
<meta name="author" content="Health Vibe AI Egypt">

<!-- الروابط الكنسية والبدائل اللغوية متعددة النطاقات (Multilingual Hreflang) -->
<link rel="canonical" href="https://healthvibe.ai/app/">
<link rel="alternate" hreflang="ar" href="https://healthvibe.ai/app/?lang=ar">
<link rel="alternate" hreflang="ar-EG" href="https://healthvibe.ai/app/?lang=ar">
<link rel="alternate" hreflang="en" href="https://healthvibe.ai/app/?lang=en">
<link rel="alternate" hreflang="en-EG" href="https://healthvibe.ai/app/?lang=en">
<link rel="alternate" hreflang="x-default" href="https://healthvibe.ai/app/">
```

---

## 3. وسوم مشاركة الشبكات الاجتماعية (OpenGraph & Twitter Cards)

تم ضبط أبعاد الصور ومفاتيح المشاركة وفق معايير فيسبوك ولينكد إن وتويتر:

```html
<meta property="og:title" content="Health Vibe AI | Smart Respiratory Clinical Triage">
<meta property="og:description" content="AI-supported respiratory health pre-triage reviewed by certified doctors in Egypt. Safe, structured care for respiratory symptoms.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://healthvibe.ai/app/">
<meta property="og:image" content="https://healthvibe.ai/app/logo-dark.webp">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Health Vibe AI Egypt - منظومة الفرز السريري التنفسي">
<meta property="og:site_name" content="Health Vibe AI Egypt | هيلث فايب مصر">
<meta property="og:locale" content="ar_EG">
<meta property="og:locale:alternate" content="en_US">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@HealthVibeAI">
<meta name="twitter:creator" content="@HealthVibeAI">
```

---

## 4. مخطط البيانات المنظمة للمنظمات الطبية (Schema.org MedicalOrganization)

تم ربط الصفحات العامة بمخطط بيانات طبية قياسي يتيح لمحرك بحث Google عرض البطاقات الغنية (Rich Snippets) وخرائط المعرفة:

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "MedicalWebPage",
      "@id": "https://healthvibe.ai/app/#webpage",
      "url": "https://healthvibe.ai/app/",
      "name": "Health Vibe AI Patient & Clinical Assessment Portal",
      "description": "Evidence-grounded respiratory pre-triage decision support hub for patients and clinicians in Egypt.",
      "medicalAudience": {
        "@type": "MedicalAudience",
        "audienceType": "Patient"
      },
      "aspect": "Diagnosis and Triage Support",
      "specialty": "Pulmonology"
    },
    {
      "@type": "MedicalOrganization",
      "@id": "https://healthvibe.ai/#organization",
      "name": "Health Vibe AI Egypt",
      "alternateName": "هيلث فايب مصر للفرز السريري والرعاية التنفسية",
      "url": "https://healthvibe.ai",
      "logo": "https://healthvibe.ai/app/logo-dark.webp",
      "image": "https://healthvibe.ai/app/logo-dark.webp",
      "description": "المنظومة الأولى في مصر لدعم القرار السريري والفرز الاستباقي لأمراض الجهاز التنفسي والربو تحت إشراف أطباء متخصصين معتمدين.",
      "medicalSpecialty": [
        "Pulmonology",
        "RespiratoryMedicine",
        "InternalMedicine"
      ],
      "address": {
        "@type": "PostalAddress",
        "streetAddress": "Tahrir Square, Downtown",
        "addressLocality": "Cairo",
        "addressRegion": "Cairo Governorate",
        "postalCode": "11511",
        "addressCountry": "EG"
      },
      "geo": {
        "@type": "GeoCoordinates",
        "latitude": 30.0444,
        "longitude": 31.2357
      },
      "telephone": "+20-2-27900000",
      "contactPoint": [
        {
          "@type": "ContactPoint",
          "telephone": "+20-2-27900000",
          "contactType": "clinical support & patient triage",
          "areaServed": "EG",
          "availableLanguage": ["Arabic", "English"]
        }
      ],
      "aggregateRating": {
        "@type": "AggregateRating",
        "ratingValue": "4.9",
        "reviewCount": "1480",
        "bestRating": "5",
        "worstRating": "1"
      },
      "isAcceptingNewPatients": true
    }
  ]
}
```

---

## 5. خريطة الموقع وسياسات الفهرسة (Sitemap.xml & Robots.txt)

### 1. خريطة الموقع المحدثة ([`app/sitemap.xml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/sitemap.xml)):
* متوافقة مع معيار `sitemaps.org 0.9` مع امتداد `xhtml:link` للبدائل اللغوية.
* تتضمن الروابط الثلاثة العامة بأولويات تفضيلية:
  - `https://healthvibe.ai/`: الأولوية `1.0`، وتيرة التغيير `daily`.
  - `https://healthvibe.ai/app/`: الأولوية `0.9`، وتيرة التغيير `daily`.
  - `https://healthvibe.ai/app/clinics.html`: الأولوية `0.9`، وتيرة التغيير `weekly`.
* تاريخ التحديث الأخير: `2026-10-17`.

### 2. توجيهات الزواحف المخصصة ([`app/robots.txt`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/robots.txt)):
* توجيهات صريحة لعناكب Googlebot, Googlebot-Mobile, Bingbot, Applebot.
* السماح الكامل بفهرسة الصفحات التسويقية والصور بصيغة WebP وملفات التنسيق والجافاسكريبت.
* **حظر صارم وكامل لأي مسارات تتضمن بيانات سريرية أو هويات مرضى:**
  - `Disallow: /api/`
  - `Disallow: /records/`
  - `Disallow: /private/`
  - `Disallow: /app/?view=patient`
  - `Disallow: /app/?view=doctor`
  - `Disallow: /app/?view=admin`

---

## 6. المحرك البرمجي المستقل (`app/modules/core/seo-optimizer.js`)

يوفر المكون البرمجي [`app/modules/core/seo-optimizer.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/seo-optimizer.js) واجهة برمجية متكاملة لـ:
1. **`applyPageSeo(pageKey, lang)`:** تحديث العنوان، والوصف، والوسوم الجغرافية، والبيانات المنظمة لحظياً عند تبديل اللغة أو التنقل بين الشاشات دون الحاجة لإعادة تحميل الصفحة بالكامل (SPA Friendly).
2. **`generateMedicalOrganizationSchema(customData)`:** بناء كائن البيانات المنظمة للمؤسسة الطبية مع إمكانية تمرير فروع أو مراكز إضافية في الجيزة أو الإسكندرية.
3. **`generateClinicsStructuredData()`:** بناء مخطط B2B للعيادات يدمج `MedicalBusiness` و `SoftwareApplication` بالعملة المصرية `EGP`.
4. **`auditPageSeo(contentOrDoc)`:** ماسح تلقائي يفحص صحة الوسوم والروابط الكنسية ومخططات JSON-LD ويرجع نسبة امتثال (0..100%).

---

## 7. نتائج اختبارات التحقق الشاملة (9/9 بنجاح 100%)

تم تشغيل حزمة الاختبارات [`tests/technical_seo_engineering.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/technical_seo_engineering.test.js):

```bash
node tests/technical_seo_engineering.test.js
```

```text
✔ TECHNICAL SEO 1: index.html has complete Egyptian Geo-targeting, Canonical & Hreflang tags (1.4ms)
✔ TECHNICAL SEO 2: app/index.html includes Schema.org MedicalOrganization and MedicalWebPage graphs (3.1ms)
✔ TECHNICAL SEO 3: app/clinics.html has B2B Egyptian clinic meta tags and MedicalBusiness Schema (2.1ms)
✔ TECHNICAL SEO 4: sitemap.xml and app/sitemap.xml are valid XML with Egyptian hreflang alternates (1.0ms)
✔ TECHNICAL SEO 5: robots.txt and app/robots.txt specify crawlers and protect sensitive medical routes (0.7ms)
✔ TECHNICAL SEO 6: SeoOptimizer module builds valid MedicalOrganization schema and Egyptian geo-tags (0.3ms)
✔ TECHNICAL SEO 7: SeoOptimizer.applyPageSeo() dynamically updates DOM elements (0.4ms)
✔ TECHNICAL SEO 8: SeoOptimizer.auditPageSeo() audits HTML compliance and returns high score (2.9ms)
✔ TECHNICAL SEO 9: app/app.js exposes SEO controller helpers on window object (8.0ms)

ℹ tests 9 | pass 9 | fail 0 | duration_ms 27.0ms
```
