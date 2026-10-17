# دليل توثيق الإعدادات ومراقبة مؤشرات أداء السيو التقني في السحابة
**Technical SEO Cloud Monitoring, Core Web Vitals & Operations Guide — Health Vibe AI Egypt**

---

## 1. الملخص التنفيذي والأهداف السحابية (Executive Summary)

يوثق هذا الدليل منظومة المراقبة السحابية (Cloud Observability)، وتتبع مؤشرات تجربة المستخدم الأساسية (Google Core Web Vitals)، وإدارة ميزانية الزحف (Crawl Budget Management)، وحراسة الخصوصية الطبية الصارمة (Zero-PHI Invariance Surveillance) لمنظومة Health Vibe AI في مصر عبر الصفحات العامة (`index.html`, `clinics.html`, `app/index.html`) والواجهات البرمجية المساندة.

### الأهداف التشغيلية (SLOs / SLAs):
- **Core Web Vitals على الشبكات المصرية (3G/4G/VDSL):**
  - **LCP (Largest Contentful Paint):** الشريحة المئوية 75th percentile أقل من 2500 مللي ثانية.
  - **INP (Interaction to Next Paint):** أقل من 200 مللي ثانية لجميع التفاعلات.
  - **CLS (Cumulative Layout Shift):** أقل من 0.1 عبر جميع الأجهزة والمتصفحات.
  - **TTFB (Time to First Byte):** أقل من 600 مللي ثانية على الأصول المخبأة على الحافة.
- **معدل الإصابة في ذاكرة الحافة (Edge Cache Hit Ratio):** أعلى من 90% لملفات `sitemap.xml` و `robots.txt` واستعلامات الميتاداتا.
- **حراسة البيانات الطبية المعزولة (Zero-PHI Invariance):** انعدام تام لأي تسريب لبيانات الهوية الوطنية (14 رقماً) أو أرقام الهواتف الشخصية أو السجلات السريرية في وسوم الميتاداتا العامة أو الرسوم البيانية المنظمة Schema.org.

---

## 2. معمارية المراقبة السحابية (Cloud Monitoring Architecture)

```mermaid
flowchart TD
    subgraph ClientBrowsers [زوار ومتصفحات مصر: Chrome, Safari, Samsung Internet]
        UI[واجهات المستخدم: clinics.html / index.html]
        CWV[مراقب Core Web Vitals: LCP, INP, CLS]
        UI -->|SendBeacon / Keepalive Fetch| CWV
    end

    subgraph SearchCrawlers [زواحف محركات البحث الدولية]
        GBot[Googlebot / Googlebot-Mobile]
        BBot[Bingbot]
        ABot[Applebot]
    end

    subgraph EdgeCDN [شبكة الحافة والتخزين المؤقت CDN / Cloudflare]
        EdgeCache[Edge Cache: max-age=3600, s-maxage=7200]
        RateLimiter[publicSeoLimiter: 120 req/min]
    end

    subgraph OriginBackend [خادم المنظومة: Express / Node.js]
        ServerJS[backend/server.js]
        SeoMonSvc[backend/seo-monitoring-service.js]
        Persist[Storage: .deployments/seo-telemetry.json]
    end

    subgraph CloudObservability [منصة المراقبة وتنبيهات SRE]
        Prometheus[Prometheus / OpenMetrics Exporter]
        AlertMgr[Alertmanager: technical-seo-alert-rules.yaml]
        Grafana[لوحة قيادة السيو ومؤشرات الويب الحيوية]
    end

    GBot & BBot & ABot --> EdgeCDN
    CWV -->|POST /api/public/seo-telemetry/vitals| RateLimiter
    EdgeCDN --> ServerJS
    ServerJS --> SeoMonSvc
    SeoMonSvc --> Persist
    SeoMonSvc -->|GET /api/public/seo-metrics| Prometheus
    Prometheus --> AlertMgr
    Prometheus --> Grafana
```

---

## 3. نقاط نهاية المراقبة واستقبال القياسات (Monitoring Endpoints)

### 3.1. استعراض مؤشرات السيو ومقاييس بروميثيوس `GET /api/public/seo-metrics`
- **الاستجابة الافتراضية (JSON):**
  تعيد ملخصاً شاملاً يشتمل على حالة مؤشرات SLO، وتوزيع الزواحف، ونسبة الإصابة في الكاش، وقيم Core Web Vitals المئوية (p75/p95)، والتنبيهات النشطة.
- **استجابة OpenMetrics / Prometheus (`Accept: text/plain`):**
  تصدير المقاييس النصية القياسية لدمجها مع Prometheus و Google Cloud Monitoring:
  ```text
  # HELP healthvibe_seo_crawler_requests_total Total crawl requests by bot type
  # TYPE healthvibe_seo_crawler_requests_total counter
  healthvibe_seo_crawler_requests_total{crawler="Googlebot"} 142
  healthvibe_seo_crawler_requests_total{crawler="Bingbot"} 38
  healthvibe_seo_web_vitals_p75{metric="LCP"} 1650
  healthvibe_seo_web_vitals_p75{metric="CLS"} 0.04
  healthvibe_seo_zero_phi_violations_total 0
  ```

### 3.2. استقبال قياسات مؤشرات الأداء الحيوية `POST /api/public/seo-telemetry/vitals`
- **طريقة الإرسال:** `navigator.sendBeacon` أو `fetch(..., { keepalive: true })`.
- **هيكل الحمولة (Payload Schema):**
  ```json
  {
    "metric": "LCP",
    "value": 1620,
    "rating": "good",
    "page": "clinics.html",
    "country": "EG",
    "connectionType": "4g",
    "timestamp": "2026-10-17T20:20:00.000Z"
  }
  ```
- **كود الاستجابة:** `202 Accepted`.

---

## 4. كتالوج قواعد التنبيهات السحابية (Alert Rules Catalog)

الملف المرجعي: [deployments/technical-seo-alert-rules.yaml](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/deployments/technical-seo-alert-rules.yaml)

| اسم التنبيه | درجة الخطورة | الشرط والعتبة (Threshold) | الأثر الإجرائي وخطة التدخل (Runbook) |
|---|---|---|---|
| `SeoZeroPhiViolationBreach` | **P1_CRITICAL** | `healthvibe_seo_zero_phi_violations_total > 0` | استدعاء فوري لفريق الأمان SRE، تشغيل محرك التنقيح التلقائي وتطهير الكاش على الحافة. |
| `SeoSitemapCrawlErrorSpike` | **P1_CRITICAL** | `rate(healthvibe_seo_sitemap_errors_total[5m]) > 0` | فحص مسار `sitemap.xml` وصلاحية فضاء أسماء XML لمنع انخفاض الفهرسة. |
| `SeoCoreWebVitalsLcpDegradation` | **P1_CRITICAL** | `healthvibe_seo_web_vitals_p75{metric="LCP"} > 2500` | مراجعة ضغط صور WebP، وتفعيل التحميل الكسول وتخفيف وطأة خطوط الويب. |
| `SeoCoreWebVitalsClsShiftSurge` | **P2_HIGH** | `healthvibe_seo_web_vitals_p75{metric="CLS"} > 0.1` | تثبيت أبعاد الصور وعناصر البانر العلوية لمنع القفزات البصرية أثناء التحميل. |
| `SeoSchemaOrgSyntaxAnomaly` | **P2_HIGH** | `rate(healthvibe_seo_schema_errors_total[10m]) > 0` | إصلاح صياغة JSON-LD والتحقق عبر Google Rich Results Test. |
| `SeoEdgeCacheMissRatioHigh` | **P2_HIGH** | نسبة تفويت الكاش تتجاوز 15% (`hit ratio < 85%`) | مراجعة ترويسات `Cache-Control` و `s-maxage` لتقليل الحمل على الخادم الأصلي. |
| `SeoAggressiveScrapingDetected` | **P2_HIGH** | أحداث تجاوز معدل الطلب (HTTP 429) > 5 في 5 دقائق | تفعيل حظر الـ IP المؤقت في الجدار الناري WAF لحماية بيانات الأطباء. |
| `SeoGooglebotCrawlDropAnomaly` | **P3_WARNING** | انخفاض وتيرة زحف Googlebot بنسبة > 50% خلال ساعتين | فحص سجلات Google Search Console والتحقق من عدم وجود حجب في robots.txt. |

---

## 5. مصفوفة تشغيل الاختبارات السحابية (Test Execution Runbook)

تم تسجيل الأمر المباشر في `package.json`:
```bash
npm run test:seo-monitoring
```

### نتائج التحقق الكاملة (7/7 بنجاح 100%):
```text
=================================================================================
📊 HEALTH VIBE AI: TECHNICAL SEO CLOUD TELEMETRY & OPERATIONS TEST SUITE
   Core Web Vitals, Search Crawler Analytics, Zero-PHI Tripwire & Prometheus Export
=================================================================================

▶ TEST 1: Alert Rules YAML Configuration Parsing
  ✓ Alert rules YAML verified: 8 Production SRE alerting rules mapped with runbooks.

▶ TEST 2: Backend SeoMonitoringService Core Web Vitals & Crawler Logic
  ✓ Core Web Vitals (LCP, INP, CLS, TTFB) ingested and 75th percentiles computed accurately.

▶ TEST 3: Live Express Server Telemetry Endpoints
  ✓ Telemetry endpoints operational: HTTP 202 ingestion and dual JSON/Prometheus exposition.

▶ TEST 4: Crawler Tracking on /robots.txt, /sitemap.xml & Metadata
  ✓ Crawler visits correctly recorded for Googlebot, Bingbot, and Applebot with cache hits.

▶ TEST 5: Zero-PHI Surveillance Tripwire & SRE Alert Trigger
  ✓ Zero-PHI surveillance tripwire triggers P1_CRITICAL alert immediately on identifier detection.

▶ TEST 6: Client-Side SeoOptimizer Telemetry Helpers
  ✓ Client-side SeoOptimizer reportWebVital and sendAuditTelemetry operational with Beacon & Fetch.

▶ TEST 7: Persistence & Recovery via .deployments/seo-telemetry.json
  ✓ Persistence and recovery confirmed across service restarts.

=================================================================================
🎉 ALL TECHNICAL SEO CLOUD TELEMETRY & OPERATIONS TESTS PASSED (100%)
=================================================================================
```

---

## 6. مراجع الملفات وروابط الأكواد (Code References)

- خدمة مراقبة السيو السحابية: [seo-monitoring-service.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/seo-monitoring-service.js)
- ملف تكوين تنبيهات بروميثيوس: [technical-seo-alert-rules.yaml](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/deployments/technical-seo-alert-rules.yaml)
- خادم المنظومة ونقاط واجهات البرمجة: [server.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/server.js)
- عميل السيو ومولد التقارير: [seo-optimizer.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/seo-optimizer.js)
- جناح اختبارات المراقبة السحابية: [technical_seo_cloud_telemetry_and_monitoring.test.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/technical_seo_cloud_telemetry_and_monitoring.test.js)
- حزمة الإعدادات وأوامر التشغيل: [package.json](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/package.json)
