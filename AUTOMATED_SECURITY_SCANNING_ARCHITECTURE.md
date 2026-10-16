# المعمارية الهندسية لمنظومة الفحص الأمني الآلي (Automated Security Scanning Architecture)
## Bandit SAST, Dependabot SCA & OWASP ZAP DAST Pipeline
### Health Vibe AI Platform — Version 1.0 (Enterprise Medical DevSecOps)

---

## 1. الملخص التنفيذي واستراتيجية الأمان المبكر (Shift-Left DevSecOps)

صُممت منظومة الفحص الأمني الآلي (`Automated Security Scanning Pipeline`) لمنصة **Health Vibe AI** وفق أعلى المعايير الهندسية العالمية لمطابقة متطلبات **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020**، ومعايير **OWASP Top 10 API Security**، وضوابط **HIPAA Security Rule § 164.312**.

تعتمد المنظومة استراتيجية الأمان المبكر (**Shift-Left Security**) التي تنقل اكتشاف الثغرات من مراحل ما بعد الإنتاج إلى لحظة كتابة الكود داخل أجهزة المطورين وبوابات الدمج في خط أنابيب **GitHub Actions**:

```mermaid
flowchart LR
    subgraph Developer_Local["محطة عمل المطور (Local Dev)"]
        PreCommit["فحص ما قبل الرفع (Pre-Commit Gate)"]
        LocalRunner["مشغل الفحص الأمني الموحد (security-scan-runner.js)"]
    end

    subgraph CI_Pipeline["خط أنابيب GitHub Actions (CI Security Pipeline)"]
        SecretScan["1. فحص كشف الأسرار (Secret Leak Scan)"]
        SCA["2. تحليل سلسلة التوريد (NPM Audit & Dependabot)"]
        BanditSAST["3. الفحص البرمجي الساكن (Bandit Python SAST)"]
        OWASPZAP["4. الفحص الديناميكي النشط (OWASP ZAP DAST)"]
        SecurityGate["5. بوابة الأمان الموحدة (Zero-Vulnerability Gate)"]
    end

    subgraph GitHub_Security["مركز إدارة الأمان السحابي (Security Center)"]
        SARIF["تصدير تقارير SARIF (CodeQL Scanning)"]
        SecurityTab["لوحة ثغرات GitHub Security Tab"]
        DependabotPRs["تحديثات الترقية التلقائية للتبعيات"]
    end

    Developer_Local -->|git push| CI_Pipeline
    SecretScan --> SecurityGate
    SCA --> SecurityGate
    BanditSAST -->|رفع تقرير SARIF| SARIF --> SecurityTab
    BanditSAST --> SecurityGate
    OWASPZAP --> SecurityGate
    SecurityGate -->|اعتماد النشر| Deploy["النشر إلى بيئة الاستضافة الآمنة"]
    DependabotPRs -->|PR آلي| CI_Pipeline
```

---

## 2. مصفوفة أدوات الفحص الأمني الثلاثية (Tri-Layer Security Scanning Matrix)

| طبقة الفحص الأمني (Security Layer) | الأداة البرمجية المدمجة | النطاق المستهدف في المنظومة | معايير النجاح الإلزامية (Gate Threshold) |
| :--- | :--- | :--- | :--- |
| **فحص الأكواد الساكن (SAST)** | **Bandit (Python AST Analyzer)** | محرك FastAPI السريري، نموذج الذكاء الاصطناعي (`backend/fastapi_service`) | **0 ثغرات من مستوى High أو Medium** مع استبعاد الأنماط الحميدة عبر [`bandit.yaml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/bandit.yaml). |
| **تحليل أمان التبعيات (SCA)** | **Dependabot & NPM Audit** | مكتبات JavaScript للمتصفح، خادم Node.js، ومكتبات Python السريرية | **تغطية 100% لكافة البيئات** (npm root, npm backend, pip, github-actions) وتحديث أسبوعي آلي. |
| **الفحص الديناميكي النشط (DAST)** | **OWASP ZAP (Baseline Scanner)** | البوابة البرمجية الحية (`http://localhost:8000`) ومسارات API الحساسة | **FAIL إلزامي** عند اكتشاف حقن SQL، أو XSS، أو غياب ترويسات CSP/X-Frame-Options عبر [`zap-baseline.conf`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/zap-baseline.conf). |
| **منع تسريب البيانات والأسرار** | **Zero-Leak Secret Scanner** | كافة ملفات المستودع، التكوينات، والبيئات السحابية | **0 مفاتيح أو اعتمادات مسربة** (AWS Keys, Private Keys, Service Accounts). |

---

## 3. تفاصيل المكونات البرمجية المهندسة

### 1. تكوين محرك Bandit SAST السريري ([`bandit.yaml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/bandit.yaml))
تم ضبط محرك شجرة الصياغة المجردة (AST Analyzer) لاستهداف المخاطر السريرية عالية التأثير:
- **`B301` / `B302`:** حظر استخدام `pickle` و `marshal` لمنع هجمات التنفيذ البرمجي عن بعد (RCE) عبر إلغاء التسلسل غير الآمن للحمولات الطبية.
- **`B303` / `B304`:** حظر خوارزميات التشفير الضعيفة والمهجورة (MD5, SHA-1, DES, RC4) وإلزامية **AES-256-GCM** مع **HMAC-SHA256**.
- **`B307` / `B602`:** منع استخدام `eval()` واستدعاءات `subprocess` مع `shell=True` لحماية حاويات الخادم السحابية من حقن الأوامر.
- **`B501`:** منع إيقاف التحقق من شهادات SSL (`verify=False`) في استدعاءات الشبكة الخارجية.
- **`B608`:** اكتشاف أي حقن لاستعلامات SQL عبر دمج النصوص المباشر.

### 2. تكوين Dependabot متعدد البيئات ([`.github/dependabot.yml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/.github/dependabot.yml))
يوفر التكوين حماية استباقية لسلسلة التوريد (Supply Chain Defense) عبر أربعة نظم حزم متكاملة:
1. **Frontend NPM (`/`):** فحص مكتبات العرض وأدوات التدقيق الأمني أسبوعياً كل يوم اثنين بتوقيت القاهرة.
2. **Backend Node.js (`/backend`):** فحص مكتبات خادم Express وطابور المهام مع تطبيق تجاوزات الإصلاح التلقائي (Overrides).
3. **Python FastAPI & ML (`/`):** فحص مكتبات Pydantic و ReportLab و Cryptography و Scikit-Learn.
4. **GitHub Actions Workflows (`/`):** فحص وتحديث إصدارات Actions الرسمية شهرياً لضمان عدم استغلال ثغرات سلاسل التوريد في الـ CI.

### 3. قواعد وقواطع OWASP ZAP DAST ([`zap-baseline.conf`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/zap-baseline.conf))
تحديد سلوك حاسم يمنع دمج أي كود غير ممتثل للقواعد السريرية:
- **قواعد الإخفاق الفوري (`FAIL`):**
  - `40012` & `40014`: ثغرات Cross-Site Scripting (Reflected & Persistent).
  - `40018`: حقن قواعد البيانات SQL Injection.
  - `90020`: حقن أوامر نظام التشغيل Remote OS Command Injection.
  - `10020` & `10021`: حماية المتصفح من هجمات Clickjacking وتزييف نوع المحتوى (MIME Sniffing).
  - `10038` & `10055`: سياسة أمان المحتوى الصارمة (Content Security Policy) ومنع النطاقات العامة (*).
  - `10054`: تأمين ملفات تعريف الارتباط عبر خاصية `SameSite=Strict`.
- **قواعد التحذير والتنبيه (`WARN`):**
  - `90022`: كشف تفاصيل الأخطاء الداخلية ومسارات الخادم (Stacktrace Leak).
  - `10024`: الحقول الحساسة في النماذج دون تشفير.

### 4. مشغل الفحص الأمني الموحد للمطورين ([`scripts/security-scan-runner.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/security-scan-runner.js))
سكريبت قيادي فائق السرعة يتيح للمهندس إجراء الفحص الكامل محلياً بضغطة واحدة:
```bash
node scripts/security-scan-runner.js
# أو عبر NPM
npm run scan:security
```
يقوم بتنفيذ المراحل الخمس وإرجاع رمز الخروج القياسي `0` عند الامتثال التام أو `1` مع تفاصيل المخالفات لحظر الـ Commit المعطوب.

### 5. خط أنابيب الأمان المتكامل ([`.github/workflows/security-scan.yml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/.github/workflows/security-scan.yml))
يتألف سير العمل السحابي من 5 وظائف مترابطة:
1. `secrets-and-sca`: فحص التسريبات وتدقيق التبعيات لـ Node.
2. `bandit-sast`: تشغيل فحص Python وتصدير ملف `bandit-results.sarif` ورفعه إلى تبويب **GitHub Code Scanning** عبر `github/codeql-action/upload-sarif@v3`.
3. `dependabot-validation`: التحقق الصارم من صحة تكوين Dependabot لكافة البيئات.
4. `owasp-zap-dast`: تشغيل خادم FastAPI في الخلفية وإجراء فحص ديناميكي شامل باستخدام `zaproxy/action-baseline@v0.14.0`.
5. `security-gate`: بوابة القرار النهائي التي تعتمد الدمج عند نظافة كافة المراحل.

---

## 4. نتائج اختبارات التحقق الهندسي (Engineering Acceptance Tests)

تم تصميم حزمة اختبارات تحقق هندسية شاملة:  
[`tests/automated_security_scanning_engineering.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/automated_security_scanning_engineering.test.js)

### نتائج التشغيل الآلي:
```bash
node tests/automated_security_scanning_engineering.test.js
```
```text
==================================================================
🛡️  HEALTH VIBE AI: AUTOMATED SECURITY SCANNING PIPELINE
   Bandit SAST, Dependabot, OWASP ZAP DAST, Secrets & SCA
==================================================================

▶ [1/5] Executing Static Secret Leak Detection...
  ✓ Secret scan clean: 0 credentials or private keys leaked.

▶ [2/5] Executing Supply-Chain Dependency Audit (SCA)...
  ✓ Backend overrides active: CVE/GHSA patches enforced.
  ✓ Supply chain dependency manifest verified.

▶ [3/5] Executing Bandit Python Static Application Security Testing (SAST)...
  ✓ Bandit SAST clean: 0 High/Medium issues across 3169 Python LOC.

▶ [4/5] Auditing Dependabot Multi-Ecosystem Configuration...
  ✓ Dependabot config validated: npm, pip, github-actions ecosystems covered.

▶ [5/5] Auditing OWASP ZAP DAST Rules & Policy Configuration...
  ✓ OWASP ZAP rules validated: 5 critical rules configured as FAIL gates.

==================================================================
🎉 ALL 5 SECURITY SCANNING MODULES COMPLIANT (100% PASS)
==================================================================

✔ ENGINEERING 1: Bandit Python SAST Configuration & Target Rules (585.9011ms)
✔ ENGINEERING 2: Dependabot Multi-Ecosystem Automated Security Configuration (1.0296ms)
✔ ENGINEERING 3: OWASP ZAP DAST Rules, Alerts Thresholds & Target Endpoints (1.0781ms)
✔ ENGINEERING 4: Static Secret Scanning Engine & Zero-Leak Invariant (269.6987ms)
✔ ENGINEERING 5: Unified Security Scan Runner CLI Automation Contract (782.4122ms)
✔ ENGINEERING 6: GitHub Actions Workflow Architecture & Security Gating (0.4334ms)
✔ ENGINEERING 7: Egyptian Law 151 / HIPAA Zero-PHI Compliance in Security Artifacts (0.7189ms)

ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1647.5421
```

---

## 5. مصفوفة الأوامر التشغيلية اليومية للمطورين

| المهمة المطلوبة | الأمر في بيئة التطوير المحلية | البيئة المستهدفة |
| :--- | :--- | :--- |
| **تشغيل الفحص الأمني الموحد الشامل** | `npm run scan:security` | محلياً قبل كل Git Push |
| **تشغيل فحص Bandit SAST المباشر** | `npm run scan:bandit` | مسار كود الـ Python و FastAPI |
| **فحص تسريبات الأسرار والاعتمادات** | `npm run scan:secrets` | فحص ملفات المشروع بالكامل |
| **تشغيل حزمة اختبارات هندسة الأمان** | `npm run test:security-scanning` | التحقق الآلي في بيئات الـ CI/CD |
| **توليد قائمة مكونات البرمجيات (SBOM)** | `npm run sbom:generate` | تدقيق الامتثال الأمني وإصدارات الحزم |
