# دليل المراقبة السحابية وتوثيق الإعدادات لمنظومة الفحص الأمني الآلي
## (Automated Security Scanning Cloud Telemetry, Configuration & Operations Guide)
### Bandit SAST, Dependabot SCA & OWASP ZAP DAST Monitoring
### Health Vibe AI Platform — Version 1.0 (Enterprise DevSecOps & SRE)

---

## 1. الملخص التنفيذي وهندسة المراقبة السحابية (Executive Summary & Telemetry Pipeline)

تهدف منظومة المراقبة السحابية لعمليات الأمان (**DevSecOps Cloud Observability**) في منصة **Health Vibe AI** إلى تحويل مخرجات بوابات الفحص الأمني الساكن والديناميكي وتحليل التبعيات إلى مؤشرات أداء لحظية (**SLIs/SLOs**) قابلة للقياس والتنبيه الفوري.

تتكامل المنظومة مع **Google Cloud Monitoring**، و **Grafana**، و **Datadog** عبر خدمة القياس عن بعد [`backend/security-telemetry-service.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/security-telemetry-service.js) وخادم التطبيق [`backend/server.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/server.js):

```mermaid
flowchart TD
    subgraph CI_Pipelines["خطوط أنابيب الفحص الأمني (Security Pipelines)"]
        Bandit["Bandit SAST (FastAPI & ML)"]
        Dependabot["Dependabot SCA (NPM, Pip, Actions)"]
        ZAP["OWASP ZAP DAST (API Gateway)"]
        Secrets["Zero-Leak Secret Scanner"]
    end

    subgraph Telemetry_Service["محرك القياس السحابي (SecurityTelemetryService)"]
        Collector["مجمع المؤشرات والمقاييس اللحظية"]
        SloEngine["محرك مطابقة أهداف الخدمة (SLO Engine)"]
        AlertEngine["محرك توليد تنبيهات SRE الآلية"]
    end

    subgraph Exposition["بوابات التصدير السحابي (Cloud Exporters)"]
        JsonAPI["JSON Telemetry: GET /api/security/telemetry"]
        Prometheus["OpenMetrics: GET /api/security/telemetry/prometheus"]
    end

    subgraph Monitoring_Tools["منصات المراقبة السحابية (Monitoring & Alerting)"]
        GCM["Google Cloud Monitoring (MQL Dashboards)"]
        Grafana["Grafana Security Dashboard"]
        PagerDuty["PagerDuty / Slack SRE Alerts"]
    end

    CI_Pipelines --> Collector
    Collector --> SloEngine --> Exposition
    Collector --> AlertEngine --> PagerDuty
    JsonAPI --> GCM
    Prometheus --> Grafana
```

---

## 2. جدول المتغيرات البيئية والتكوينات السحابية (Environment Variables & Cloud Config)

تعتمد المنظومة على متغيرات بيئية مشددة يتم إدارتها عبر **GitHub Secrets** و **Google Cloud Secret Manager**:

| المتغير البيئي (Environment Variable) | النوع | القيمة الافتراضية / الموصى بها | الوصف والدور الأمني |
| :--- | :---: | :---: | :--- |
| `STORAGE_MONITORING_KEY` | Hex / String | `healthvibe-cloud-telemetry-key-2026` | مفتاح تشفيري لمصادقة أدوات المراقبة واستدعاء واجهات القياس. |
| `BANDIT_CONFIG_FILE` | Path | `bandit.yaml` | مسار ملف قواعد Bandit AST واستثناء الأنماط السريرية الحميدة. |
| `BANDIT_TARGET_DIR` | Path | `backend/fastapi_service` | الدليل المستهدف بالفحص البرمجي الساكن (3169 سطر بايثون). |
| `ZAP_RULES_FILE` | Path | `zap-baseline.conf` | مسار سياسة قواطع ZAP الخمسة وإلزامية الإخفاق (FAIL). |
| `ZAP_TARGET_URL` | URL | `http://localhost:8000` | الرابط المستهدف بالفحص الديناميكي النشط لـ REST API. |
| `SECURITY_GATE_STRICT_MODE` | Boolean | `true` | التفعيل الإلزامي لبوابة الأمان الموحدة (**Zero-Vulnerability Gate**) لحظر أي Commit أو PR عند اكتشاف ثغرات High/Med. |
| `SECURITY_TELEMETRY_STORAGE_PATH`| Path | `.deployments/security-telemetry.json`| مسار حفظ لقطات المقاييس ومؤشرات الأداء التاريخية. |
| `SARIF_UPLOAD_ENABLED` | Boolean | `true` | التصدير الآلي لتقارير SARIF لتبويب GitHub Security Tab. |
| `NODE_ENV` | Enum | `development` / `staging` / `production` | بيئة التشغيل وتحديد نطاق التدقيق الأمني وعزل المستأجرين. |

---

## 3. أهداف ومؤشرات مستوى الخدمة للأمان (Security SLOs & SLIs)

| مؤشر مستوى الخدمة (SLI) | الهدف التشغيلي (SLO) | طريقة الحساب والقياس | الأثر الفوري عند الانتهاك |
| :--- | :---: | :--- | :--- |
| **معدل اجتياز بوابة الأمان (Gate Pass Rate)** | **`≥ 99.0%`** | نسبة الفحوصات الخالية من الثغرات مقسومة على إجمالي الفحوصات. | تعطيل خطوط النشر، ومراجعة فورية لكود المطورين. |
| **الثغرات الحرجة والمتوسطة (Zero High/Med)** | **`0 ثغرات`** | إجمالي الثغرات من فئة High و Medium المرصودة في الأكواد. | حظر فوري للدمج بموجب القانون المصري رقم 151 لسنة 2020. |
| **تسريب الأسرار والاعتمادات (Zero Secret Leaks)**| **`0 تسريبات`** | إجمالي المفاتيح السحابية المشفرة أو الشهادات المكشوفة. | تدوير فوري لكافة المفاتيح السحابية وشهادات الـ SSL. |
| **زمن إنجاز الفحص الأمني (P95 Scan Duration)** | **`≤ 3000ms`** | الشريحة المئوية 95 لزمن إتمام الفحص الشامل في الـ CI. | تأخر زمن دمج الأكواد (Developer Lead Time). |
| **تغطية بيئات Dependabot الحزمية** | **`100% (4 بيئات)`**| تغطية `npm-root`، `npm-backend`، `pip`، و `github-actions`. | تراكم الثغرات غير المكتشفة في سلاسل التوريد. |

---

## 4. مصفوفة تنبيهات مهندسي الموثوقية (SRE Alerting Rules & Severity Tiers)

```
+----------------------------------------------------------------------------------------------------------+
| مصفوفة تنبيهات الأمان الآلية (SRE Alert Rules Matrix)                                                   |
+------------------------------+--------------+------------------------------------------------------------+
| معرّف التنبيه (Alert ID)      | درجة الخطورة | شرط التفعيل (Trigger Condition)                            |
+------------------------------+--------------+------------------------------------------------------------+
| SEC_VULNERABILITY_GATE_BREACH| P1_CRITICAL  | highIssues > 0 or mediumIssues > 0                         |
| SEC_ZERO_LEAK_SECRET_BREACH  | P1_CRITICAL  | leaksFound > 0 (AWS keys, Private keys, JWT)               |
| SEC_SCAN_LATENCY_BREACH      | P2_HIGH      | P95 scan duration > 3000ms                                 |
| SEC_LOW_SEVERITY_FINDINGS    | P3_WARNING   | lowIssues > 0 (Code quality & informational alerts)         |
+------------------------------+--------------+------------------------------------------------------------+
```

### إجراءات الاستجابة للحوادث الأمنية (SOP Incident Response):
1. **عند حدوث تنبيه `SEC_VULNERABILITY_GATE_BREACH` (P1_CRITICAL):**
   - يتم حظر دمج الفرع فوراً في GitHub Actions مع تعليق النشر لبيئتي Staging و Production.
   - يتلقى قائد فريق الأمان تنبيهاً فورياً عبر PagerDuty و Slack مع رابط تقرير SARIF الموثق.
   - يتم استدعاء المطور المسؤول لإصلاح الخلل ورفع Commit تصحيحي وإعادة تشغيل الفحص.
2. **عند حدوث تنبيه `SEC_ZERO_LEAK_SECRET_BREACH` (P1_CRITICAL):**
   - إلغاء فوري لصلاحية المفتاح المسرب عبر Google Cloud IAM أو AWS IAM.
   - تدوير الرمز السري واستبداله عبر Secret Manager، وإعادة بناء الحاويات وتطهير سجل الـ Git عبر `git-filter-repo`.

---

## 5. مواصفات OpenMetrics / Prometheus ومقاييس السحابة

يوفر الخادم السحابي نقطة نهاية OpenMetrics قياسية متوافقة مع وكلاء جمع البيانات السحابية:
```http
GET /api/security/telemetry/prometheus
x-monitoring-key: healthvibe-cloud-telemetry-key-2026
```

### نموذج المخرجات المعيارية:
```text
# HELP healthvibe_security_scan_gate_status Automated security gate compliance status (1=pass, 0=fail)
# TYPE healthvibe_security_scan_gate_status gauge
healthvibe_security_scan_gate_status{environment="production"} 1

# HELP healthvibe_security_scans_total Total number of security scans executed
# TYPE healthvibe_security_scans_total counter
healthvibe_security_scans_total{environment="production",status="passed"} 142
healthvibe_security_scans_total{environment="production",status="failed"} 0

# HELP healthvibe_security_vulnerabilities_total Total vulnerabilities detected by severity
# TYPE healthvibe_security_vulnerabilities_total gauge
healthvibe_security_vulnerabilities_total{severity="high"} 0
healthvibe_security_vulnerabilities_total{severity="medium"} 0
healthvibe_security_vulnerabilities_total{severity="leaks"} 0

# HELP healthvibe_security_scan_duration_ms Security scan duration percentiles in milliseconds
# TYPE healthvibe_security_scan_duration_ms gauge
healthvibe_security_scan_duration_ms{quantile="0.50"} 520
healthvibe_security_scan_duration_ms{quantile="0.95"} 1450

# HELP healthvibe_security_sast_loc_analyzed Total lines of Python code analyzed by Bandit SAST
# TYPE healthvibe_security_sast_loc_analyzed gauge
healthvibe_security_sast_loc_analyzed 3169

# HELP healthvibe_security_sre_alerts_active Current active SRE security alerts count
# TYPE healthvibe_security_sre_alerts_active gauge
healthvibe_security_sre_alerts_active 0
```

---

## 6. استعلامات Google Cloud Monitoring (MQL) و PromQL للوحة التحكم

### استعلام نسبة الامتثال الأمني اللحظية (PromQL):
```promql
healthvibe_security_scan_gate_status{environment="production"} == 1
```

### استعلام كشف أي ثغرة حرجة (PromQL Alert Rule):
```promql
sum(healthvibe_security_vulnerabilities_total{severity=~"high|medium|leaks"}) > 0
```

### استعلام زمن الفحص P95 في Google Cloud Monitoring (MQL):
```mql
fetch prometheus_target::custom.googleapis.com/healthvibe_security_scan_duration_ms
| filter quantile == '0.95'
| group_by [environment], 1m, [value: mean(value)]
| threshold 3000ms
```

---

## 7. التحقق الهندسي وتشغيل الاختبارات

تم التحقق من دقة المؤشرات والتنبيهات وصيغة التصدير عبر حزمة اختبارات شاملة:  
[`tests/automated_security_scanning_cloud_telemetry_and_monitoring.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/automated_security_scanning_cloud_telemetry_and_monitoring.test.js)

### أمر التشغيل:
```bash
npm run test:security-scanning-telemetry

# أو عبر Node مباشرة
node tests/automated_security_scanning_cloud_telemetry_and_monitoring.test.js
```
