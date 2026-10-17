# دليل توثيق الإعدادات ومراقبة مؤشرات الأداء في السحابة لتوافق المتصفحات والهواتف
## Cross-Browser & Device QA: Cloud Monitoring, Prometheus Telemetry, SLOs & Operational Runbooks

يتوافق هذا الدليل التشغيلي مع استراتيجية الحوسبة السحابية لمنصة **Health Vibe AI** ومعايير **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** وضوابط **HIPAA Security & Privacy Rules**، لتوفير مراقبة لحظية لأداء الموقع عبر الهواتف والمتصفحات المنتشرة في مصر من خلال منصات **Google Cloud Monitoring**، و **Prometheus / OpenMetrics**، و **Grafana**.

---

## 1. المعمارية السحابية لمنظومة المراقبة (Cloud Telemetry Architecture)

```mermaid
graph TD
    subgraph ClientDevices ["أجهزة وهواتف المستخدمين في مصر"]
        A1["Samsung Galaxy A03/A12<br/>(Samsung Internet)"]
        A2["Apple iPhone 11..15<br/>(Safari WebKit)"]
        A3["Xiaomi Redmi / Poco<br/>(Chrome Blink)"]
        A4["Infinix / Realme<br/>(Firefox Gecko)"]
    end

    subgraph EdgeInvariance ["طبقة التكييف اللحظي والتطهير"]
        DC["device-compatibility.js<br/>(Dynamic VH, Safe Area, Forced-Dark Fix)"]
        Scrub["Zero-PHI Sanitizer<br/>(حظر الأرقام القومية والهواتف)"]
    end

    subgraph BackendAPI ["الخادم السحابي (backend/server.js)"]
        API["POST /api/device/telemetry<br/>GET /api/device/telemetry/prometheus"]
        Service["device-compatibility-service.js<br/>(Fleet Score, Counters, OpenMetrics)"]
    end

    subgraph CloudMonitoring ["منظومة المراقبة السحابية (SRE / Cloud Ops)"]
        GCM["Google Cloud Monitoring<br/>(Operations Suite)"]
        Prom["Prometheus Server<br/>(Scrape Target :8080)"]
        Grafana["Grafana Dashboards<br/>(Cross-Browser Health)"]
        Alerts["Alertmanager / Cloud Alerts<br/>(P1/P2 Incident Notifications)"]
    end

    A1 & A2 & A3 & A4 --> DC
    DC --> Scrub
    Scrub -->|HTTPS / REST| API
    API --> Service
    Service --> Prom
    Prom --> GCM & Grafana & Alerts
```

---

## 2. معجم مقاييس الأداء المفتوحة (OpenMetrics / Prometheus Dictionary)

يتم تصدير المقاييس عبر نقطة النهاية المعتمدة:
```http
GET /api/device/telemetry/prometheus
Content-Type: text/plain; version=0.0.4; charset=utf-8
```

| اسم المقياس (Metric Name) | النوع | التسميات (Labels) | الوصف الهندسي والهدف التشغيلي |
| :--- | :---: | :--- | :--- |
| `healthvibe_device_fleet_compatibility_score` | `gauge` | `environment` | مؤشر التوافقية الإجمالي للأسطول (0..100) يقيس استقرار الواجهة وخلوها من التشوهات. |
| `healthvibe_device_telemetry_total` | `counter` | `environment`, `engine` | إجمالي تقارير التوافقية المستلمة مصنفة حسب محرك التصفح (`samsung_internet`, `safari_webkit`, `chrome_blink`, `firefox_gecko`, `edge_blink`). |
| `healthvibe_device_tier_total` | `counter` | `environment`, `tier` | توزيع فئات الهواتف في مصر (`BUDGET_PHONE`, `MIDRANGE_PHONE`, `FLAGSHIP_PHONE`). |
| `healthvibe_device_low_power_devices_total` | `counter` | `environment` | عدد الأجهزة التي تم تفعيل وضع الأداء الاقتصادي وتخفيف الرسوم لها (60 FPS Guarantee). |
| `healthvibe_device_mitigations_total` | `counter` | `environment`, `mitigation` | إجمالي التحسينات الاستباقية المطبقة (`samsung_forced_dark_fix`, `safari_ios_zoom_fix`, `firefox_scrollbar_gutter`, `budget_hardware_adaptation`). |
| `healthvibe_device_slow_network_total` | `counter` | `environment` | إجمالي الجلسات على شبكات خلوية بطيئة (2G/3G أو كمون RTT > 500ms) في صعيد مصر والدلتا. |
| `healthvibe_device_telemetry_submissions_total` | `counter` | `environment` | إجمالي الحزم البرمجية المستلمة على خادم التوافقية. |

---

## 3. أهداف مستوى الخدمة وميزانيات الخطأ (SLOs & Error Budgets)

| الهدف (Service Level Objective) | المستهدف (Target) | نافذة القياس | مؤشر مستوى الخدمة (SLI) |
| :--- | :---: | :---: | :--- |
| **Fleet Compatibility Health** | **$\ge 98.0\%$** | 30 يوماً | نسبة الجلسات التي تعمل دون أي خلل في التصيير أو تراجع في التوافقية. |
| **Samsung Forced Dark Fix Rate** | **$100\%$** | 7 أيام | نسبة مستخدمي متصفح سامسونج الذين طُبق عليهم `forced-color-adjust: none` بنجاح. |
| **iOS Input Zoom Prevention** | **$100\%$** | 7 أيام | نسبة حقول الإدخال المحمية بحجم خط لا يقل عن 16px على هواتف iPhone. |
| **Budget Hardware 60 FPS Fluidity** | **$\ge 99.5\%$** | 30 يوماً | نسبة الأجهزة الاقتصادية التي تعمل بإلغاء البلور الثقيل لمنع سقوط الإطارات. |
| **Zero-PHI Telemetry Scrubbing** | **$100.0\%$** | دائم | خلو كافة الحزم والقياسات من أي أرقام قومية أو هواتف أو إيميلات. |

---

## 4. كتالوج قواعد التنبيهات السحابية (Cloud Alert Rules Catalog)

الملف المعتمد: [`deployments/cross-browser-device-alert-rules.yaml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/deployments/cross-browser-device-alert-rules.yaml)

```yaml
groups:
  - name: healthvibe_device_compatibility_alerts
    rules:
      # P1_CRITICAL: انخفاض مؤشر توافقية أسطول الهواتف عن 90%
      - alert: LowFleetCompatibilityScoreBreach
        expr: healthvibe_device_fleet_compatibility_score < 90.0
        for: 3m
        labels:
          severity: P1_CRITICAL
          tier: user_experience
        annotations:
          summary: "CRITICAL: Mobile Fleet Compatibility Score below 90%"
          description: "Fleet compatibility score degraded to {{ $value }}%, indicating layout shifts or severe rendering regressions."

      # P1_CRITICAL: تعطل حماية الوضع الليلي القسري لمتصفح سامسونج
      - alert: SamsungInternetForcedDarkBreakageSpike
        expr: rate(healthvibe_device_mitigations_total{mitigation="samsung_forced_dark_fix"}[5m]) == 0 and healthvibe_device_telemetry_total{engine="samsung_internet"} > 20
        for: 5m
        labels:
          severity: P1_CRITICAL
          tier: visual_ergonomics

      # P2_HIGH: خلل في منع التكبير التلقائي على Safari iOS
      - alert: SafariViewportZoomDriftSpike
        expr: rate(healthvibe_device_mitigations_total{mitigation="safari_ios_zoom_fix"}[5m]) == 0 and healthvibe_device_telemetry_total{engine="safari_webkit"} > 20
        for: 5m
        labels:
          severity: P2_HIGH
          tier: mobile_ergonomics

      # P2_HIGH: زيادة حادة في الأجهزة الاقتصادية الضعيفة
      - alert: BudgetHardwarePerformanceDegradation
        expr: (healthvibe_device_low_power_devices_total / healthvibe_device_telemetry_submissions_total) > 0.65
        for: 10m
        labels:
          severity: P2_HIGH

      # P2_HIGH: بطء الشبكات الخلوية 2G/3G في مصر
      - alert: SlowCellularNetworkLagSurge
        expr: rate(healthvibe_device_slow_network_total[10m]) > 10
        for: 5m
        labels:
          severity: P2_HIGH
```

---

## 5. كتيبات التشغيل وإجراءات الطوارئ (Operational Runbooks)

### 📘 كتيب تشغيل 1: انخفاض مؤشر توافقية الأسطول (`LowFleetCompatibilityScoreBreach`)
1. **التشخيص الفوري:**
   * افحص مؤشر الأجهزة المجهولة `healthvibe_device_telemetry_total{engine="unknown_engine"}` لمعرفة ما إذا كان هناك متصفح جديد أو Webview لتطبيق محلي (مثل متصفح فيسبوك أو تيك توك).
   * استعلم عن عينات التقارير الحديثة عبر `GET /api/device/telemetry`.
2. **الإجراء التصحيحي:**
   * تحديث سلاسل التعرف في `getDeviceProfile()` داخل [`app/modules/core/device-compatibility.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/device-compatibility.js).
   * نشر الإصلاح السريع والتأكد من عودة المؤشر فوق 98%.

---

### 📘 كتيب تشغيل 2: تشوه ألوان متصفح سامسونج إنترنت (`SamsungInternetForcedDarkBreakageSpike`)
1. **التشخيص الفوري:**
   * تحقق من وجود وسم `<meta name="color-scheme" content="light dark">` داخل كود الواجهة.
   * تأكد من عدم قيام أي سكريبت بتجاوز خاصية `forced-color-adjust: none` في كلاس `.hv-samsung-browser`.
2. **الإجراء التصحيحي:**
   * فحص قواعد القسم 25 في [`app/styles.css`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/styles.css).
   * التحقق من تفعيل التكييف الخادمي عبر `POST /api/device/telemetry`.

---

### 📘 كتيب تشغيل 3: بطء الشبكات الخلوية في المحافظات المصرية (`SlowCellularNetworkLagSurge`)
1. **التشخيص الفوري:**
   * راقب مقياس `healthvibe_device_slow_network_total` لمعرفة نسبة مستخدمي 2G/3G.
   * تحقق من عمل طابور الانتظار المحلي `_offlineQueue` وعدم فقدان أي قياسات طبية.
2. **الإجراء التصحيحي:**
   * تفعيل الضغط الأقصى للصور والأصول الثابتة عبر CDN.
   * ضمان تفعيل `body.hv-low-power-mode` لإلغاء الرسوم الثقيلة وتقليل استهلاك البيانات بنسبة 70%.

---

## 6. نتائج التحقق واختبارات المراقبة السحابية (Test Verification)

تم التحقق من تشغيل حزمة اختبارات القياسات السحابية [`tests/cross_browser_device_cloud_telemetry_and_monitoring.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/cross_browser_device_cloud_telemetry_and_monitoring.test.js):

```bash
node tests/cross_browser_device_cloud_telemetry_and_monitoring.test.js
```

```text
✔ CLOUD TELEMETRY 1: toPrometheusMetrics() exports valid OpenMetrics format with all required metrics (1.7ms)
✔ CLOUD TELEMETRY 2: Fleet Compatibility Health Score calculates accurately based on fleet health (0.3ms)
✔ CLOUD TELEMETRY 3: Zero-PHI invariance across Prometheus metric output and labels (0.2ms)
✔ CLOUD TELEMETRY 4: server.js exposes GET /api/device/telemetry/prometheus with OpenMetrics header (3.1ms)
✔ CLOUD TELEMETRY 5: deployments/cross-browser-device-alert-rules.yaml defines critical SRE rules (0.6ms)
✔ CLOUD TELEMETRY 6: reset() clears all counters and stored telemetry records (0.4ms)

ℹ tests 6 | pass 6 | fail 0 | duration_ms 11.8ms
```
