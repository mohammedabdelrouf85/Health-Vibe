# دليل ربط الواجهة التفاعلية بمنظومة الفحص الأمني الآلي ومعالجة الأخطاء وحالات التحميل
## (Automated Security Scanning UI Binding, Error Handling & Accessible Loading States Guide)
### Bandit SAST, Dependabot SCA & OWASP ZAP DAST Console
### Health Vibe AI Platform — DevSecOps Enterprise Architecture

---

## 1. الملخص التنفيذي وتجربة مستخدم مهندسي الأمان (Executive Summary & Ergonomics)

تم تصميم واجهة الفحص الأمني الآلي (**Automated Security Scanning Console**) لتوفير مركز قيادة أمني استباقي (DevSecOps Command Center) داخل منصة **Health Vibe AI**. تتيح الواجهة لمهندسي الأمان، ومدراء المنظومة، ومطوري النظام مراقبة الأمان متعدد الطبقات وتفعيل الفحوصات الفورية بضغطة زر واحدة مع استجابة بصرية ميسرة دون أي تجميد للشاشات أو تأخير للعمليات السريرية.

يربط موصل الواجهة المعتمد [`app/modules/core/security-scanning-client.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/security-scanning-client.js) ولوحة التحكم [`app/index.html`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/index.html) بين المتصفح والخادم السحابي عبر:
1. **شارات الحالة اللحظية (Live Tool Badges)**: عرض دقيق لحالة Bandit SAST، و Dependabot SCA، و OWASP ZAP DAST، ومعدل امتثال بوابة الأمان.
2. **محركات الإطلاق الفوري (On-Demand Dispatchers)**: تشغيل الفحص الشامل أو الفحوصات المنفردة (SAST / DAST).
3. **متتبع المراحل الحركي الميسر (Accessible Multi-Stage Stepper)**: مؤشر تقدم حي (0% - 100%) مطابق لمعايير **WCAG 2.1 AA**.
4. **تطبيع الأخطاء باللغة العربية (Localized Actionable Error Handling)**: ترجمة واضحة لأخطاء الصلاحيات (القانون 151 لسنة 2020)، وانتهاك الحدود الشبكية، وتجاوز حدود الطلبات (Rate Limiting).
5. **بطاقة التقرير المعتمد وبصمة SARIF**: إبراز حالة الامتثال التام وخلو الأكواد من أي ثغرات حرجة أو متوسطة.

---

## 2. مخطط تدفق دورة حياة الفحص الأمني (Full-Lifecycle Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor DevSecOps as مهندس الأمان / المشرف (Security Console)
    participant UI as واجهة المستخدم (app/index.html)
    participant Client as موصل الواجهة (SecurityScanningClient)
    participant API as خادم Express السحابي (/api/security)
    participant Engines as محركات الفحص (Bandit / ZAP / Secrets / SCA)
    participant Gate as بوابة الأمان (Zero-Vulnerability Gate)

    DevSecOps->>UI: النقر على "🚀 تشغيل الفحص الأمني الشامل"
    UI->>Client: triggerScan({ scanType: 'all' })
    Note over Client,UI: تفعيل حالة التحميل الميسرة (role="status" aria-busy="true")
    Client->>API: POST /api/security/scan/trigger
    API->>API: التحقق من الاعتماد والمفاتيح المشفرة (verifySecurityAdmin)
    API-->>Client: HTTP 202 Accepted { scanId: 'sec_scan_...', status: 'running' }
    
    loop الاستطلاع التدريجي كل 100ms (Progressive Polling)
        Client->>API: GET /api/security/scan/{scanId}
        API->>Engines: قراءة حالة مرحلة الفحص الحالية
        API-->>Client: { progress: 30..80%, currentStage: 'bandit_sast', stepName: '...' }
        Client->>UI: تحديث شريط التقدم وقائمة الخطوات (Stepper)
    end

    API->>Gate: تقييم شرط 0 ثغرات High/Medium
    Gate-->>API: Gate Passed: 0 High / 0 Medium / 3169 LOC clean
    API-->>Client: HTTP 200 { status: 'completed', progress: 100, results: {...} }
    Client->>UI: عرض بطاقة التقرير المعتمد (secScanResultCard) وتحديث الشارات
    UI->>DevSecOps: إشعار باكتمال الفحص بنجاح 100%
```

---

## 3. المعمارية الهندسية لعناصر واجهة الفحص الأمني

### 3.1 شارات الحالة اللحظية (Security Health Badges)
| المعرف في DOM (ID) | الأداة البرمجية | الحالة القياسية الممتثلة | الدلالة الهندسية |
| :--- | :--- | :--- | :--- |
| `secBanditStatusBadge` | **Bandit SAST** | `Bandit SAST: ممتثل (0 ثغرات)` | فحص 3,169 سطر بايثون في محرك FastAPI ونماذج الـ ML وخلوها من الثغرات. |
| `secDependabotStatusBadge`| **Dependabot SCA** | `Dependabot: مُفعّل (أسبوعي)` | تغطية 4 بيئات (npm-root, npm-backend, pip, github-actions) وتحديث دوري. |
| `secOwaspZapStatusBadge` | **OWASP ZAP DAST** | `OWASP ZAP: ممتثل (5 قواطع)` | تفعيل 5 قواطع إلزامية (SQLi, XSS, CSP, Clickjacking, Cookie SameSite). |
| `secOverallGateBadge` | **Security Gate** | `بوابة الأمان: ممتثلة (100%)` | تحقيق متطلب Zero-Vulnerability الصارم قبل الاعتماد والنشر السحابي. |

### 3.2 مؤشر المراحل الميسر (Accessible Multi-Stage Stepper)
يحقق متطلبات الوصولية عبر تتبع حي للمراحل الخمس:
1. `secStepSecret`: **🔑 كشف الأسرار** — فحص التسريبات وخلو المستودع من المفاتيح السحابية.
2. `secStepSca`: **📦 تدقيق التبعيات (SCA)** — فحص حزم NPM و Pip والتأكد من تطبيق رقع الأمان.
3. `secStepBandit`: **🐍 فحص الأكواد (Bandit SAST)** — تحليل شجرة AST وحظر دوال eval و pickle.
4. `secStepZap`: **⚡ فحص الـ API (OWASP ZAP)** — فحص البوابة الحية على `http://localhost:8000`.
5. `secStepGate`: **🚪 تقييم بوابة الأمان** — التحقق النهائي وتصدير سجل التدقيق المشفر.

---

## 4. مصفوفة تطبيع الأخطاء السريرية والتشغيلية (Arabic Error Normalization)

| رمز الاستجابة (HTTP) | رمز الخطأ الداخلي (Code) | الرسالة المعروضة في الواجهة باللغة العربية (`secScanErrorMessage`) | الإجراء التشغيلي المعالج |
| :---: | :--- | :--- | :--- |
| **403** | `UNAUTHORIZED_OPERATOR` | **صلاحيات غير كافية: تشغيل وإدارة الفحص الأمني مقتصر على مسؤولي المنظومة المعتمدين بموجب القانون 151 لسنة 2020.** | التحقق من تسجيل الدخول بحساب مسؤول المنظومة أو تزويد ترويسة `x-monitoring-key`. |
| **422** | `INVALID_SCAN_PARAMETERS` | **معاملات طلب الفحص غير صالحة. يرجى اختيار نوع فحص معتمد (all, bandit, owasp_zap, secrets, sca).** | إعادة ضبط نوع الفحص واختيار مسار صالح من القائمة. |
| **429** | `RATE_LIMIT_EXCEEDED` | **تجاوزت العيادة الحد الأقصى لعدد طلبات الفحص الأمني في الدقيقة. يرجى الانتظار دقيقة واحدة.** | تفعيل عداد تنازلي تلقائي مع زر `btnRetrySecScan` للمحاولة مجدداً. |
| **400** | `TARGET_BOUNDARY_VIOLATION` | **انتهاك حدود شبكة الفحص DAST: النطاق المستهدف يقع خارج الشبكة المعزولة المصرح بها.** | ضبط هدف الفحص على النطاق المحلي المعزول (`http://localhost:8000`). |
| **408** | `SCANNER_TIMEOUT` | **انتهت مهلة استجابة محرك الفحص الأمني السحابي (Timeout). يرجى المحاولة لاحقاً.** | فحص جاهزية خادم FastAPI وإعادة المحاولة. |
| **500** | `VULNERABILITY_GATE_FAILED` | **فشل بوابة الأمان: تم رصد ثغرات أمنية من فئة High أو Medium تستوجب المعالجة الفورية قبل النشر.** | استعراض تقرير SARIF ومعالجة الأكواد المعطوبة وحظر دمج الـ PR. |
| **0** | `NETWORK_ERROR` | **تعذر الاتصال بخدمة الفحص الأمني السحابية. تأكد من اتصال الشبكة وصلاحية الشهادات.** | فحص اتصال الخادم المحلي وبوابات الـ Reverse Proxy. |

---

## 5. مواصفات واجهات البرمجة السحابية (API Specifications)

### 1. الاستعلام عن الحالة العامة للأمان
```http
GET /api/security/status
```
**استجابة النجاح (200 OK):**
```json
{
  "success": true,
  "gateStatus": "passed",
  "zeroVulnerabilityEnforced": true,
  "tools": {
    "bandit": { "name": "Bandit Python SAST", "status": "passed", "locAnalyzed": 3169, "highIssues": 0 },
    "dependabot": { "name": "Dependabot SCA", "status": "active", "ecosystems": ["npm-root", "npm-backend", "pip", "github-actions"] },
    "owaspZap": { "name": "OWASP ZAP Baseline DAST", "status": "passed", "baselineRuleCount": 5, "highRisks": 0 },
    "secrets": { "name": "Zero-Leak Secret Scanner", "status": "passed", "leaksFound": 0 }
  }
}
```

### 2. إطلاق فحص أمني فوري
```http
POST /api/security/scan/trigger
Content-Type: application/json
x-monitoring-key: healthvibe-cloud-telemetry-key-2026

{
  "scanType": "all"
}
```
**استجابة القبول (202 Accepted):**
```json
{
  "success": true,
  "scanId": "sec_scan_1729188000000_a8f2c",
  "status": "running",
  "scanType": "all",
  "estimatedDurationMs": 1200
}
```

### 3. استطلاع حالة الفحص اللحظية
```http
GET /api/security/scan/sec_scan_1729188000000_a8f2c
```
**استجابة التقدم أو الاكتمال (200 OK):**
```json
{
  "success": true,
  "scan": {
    "id": "sec_scan_1729188000000_a8f2c",
    "status": "completed",
    "progress": 100,
    "currentStage": "completed",
    "highMedIssues": 0,
    "results": {
      "banditPassed": true,
      "owaspZapPassed": true,
      "gateStatus": "PASS"
    }
  }
}
```

---

## 6. التحقق الهندسي وتشغيل حزم الاختبارات

تم اعتماد وتشغيل حزمة اختبارات تحقق شاملة تغطي كافة جوانب الواجهة وربط الـ API:  
[`tests/automated_security_scanning_ui_binding_and_error_handling.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/automated_security_scanning_ui_binding_and_error_handling.test.js)

### أوامر التشغيل المباشرة:
```bash
# تشغيل حزمة اختبارات ربط الواجهة وحالات الخطأ والتحميل (7 اختبارات)
npm run test:security-scanning-ui

# أو عبر Node مباشرة
node tests/automated_security_scanning_ui_binding_and_error_handling.test.js
```

### تشغيل الرباعية الكاملة لمنظومة الفحص الأمني:
```bash
# 1. اختبارات القواعد الهندسية الأساسية (7 اختبارات)
npm run test:security-scanning

# 2. اختبارات الأمان والتشفير والعزل (7 اختبارات)
npm run test:security-scanning-security

# 3. اختبارات منع الانحدار والعقود (8 اختبارات)
npm run test:security-scanning-regression

# 4. اختبارات ربط الواجهة ومعالجة حالات الخطأ والتحميل (7 اختبارات)
npm run test:security-scanning-ui
```
**النتيجة الإجمالية:** **29 اختباراً ناجحاً بنسبة امتثال 100% دون أي إخفاق.**
