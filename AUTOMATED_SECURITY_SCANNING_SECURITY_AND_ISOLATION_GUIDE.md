# دليل ضوابط الحماية والتشفير والعزل لمنظومة الفحص الأمني الآلي
## Automated Security Scanning Security, Encryption & Isolation Guide
### Health Vibe AI Platform — Version 1.0 (Enterprise Medical Grade)

---

## 1. الملخص التنفيذي والأهداف الأمنية (Executive Summary & Security Objectives)

صُممت ضوابط الحماية والتشفير والعزل لمنظومة الفحص الأمني الآلي (`Automated Security Scanning Pipeline`) لضمان ألا تتحول أدوات وتقارير فحص الثغرات (Bandit SAST, Dependabot SCA, OWASP ZAP DAST, Secret Scanner) إلى ناقل للتهديدات أو أداة لتسريب البيانات السريرية الحساسة:

1. **انعدام تسريب البيانات الصحية والسريرية (Zero-PHI Telemetry & Report Redaction):** حظر ظهور أو تسريب أي أرقام هوية قومية مصرية، أرقام هواتف، أو بيانات سريرية داخل ملفات **SARIF**، سجلات الـ CI، أو تقارير ZAP وفقاً لـ **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** وضوابط **HIPAA § 164.312**.
2. **النزاهة والتوقيع المشفر لتقارير الفحص (Cryptographic Report Integrity):** توقيع كافة تقارير الفحص الناتجة ببصمة **HMAC-SHA256** والتحقق الآمن زمنياً (`crypto.timingSafeEqual`) لمنع تلاعب المهاجمين بنتائج الفحص أو تزوير شهادات النجاح.
3. **عزل النطاق الشبكي وحظر هجمات الـ SSRF (DAST Sandbox Isolation):** حظر توجيه فاحص OWASP ZAP خارج بيئة الـ Localhost / Container Sandbox المخصصة، وإحباط أي محاولات لاستكشاف عناوين الـ Metadata السحابية (`169.254.169.254`).
4. **تطبيق مبدأ الحد الأدنى من الصلاحيات (Least-Privilege CI Scoping):** تقييد صلاحيات خط أنابيب GitHub Actions بالحد الأدنى الإلزامي (`contents: read`, `security-events: write`) وحظر صلاحيات التعديل في المستودع أو بيئات النشر.

---

## 2. مصفوفة ضوابط الحماية والعزل السبعة (The 7 Core Security & Isolation Controls)

```mermaid
flowchart TD
    subgraph Scanning_Engines["محركات الفحص الأمني الآلي"]
        Bandit["Bandit SAST (فحص بايثون الساكن)"]
        Dependabot["Dependabot SCA (فحص التبعيات)"]
        OWASPZAP["OWASP ZAP DAST (الفحص النشط)"]
        SecretScan["Secret Scanner (فحص الاعتمادات)"]
    end

    subgraph Security_Shield["درع الحماية والتشفير والعزل"]
        Sanitizer["1. محرك حجب البيانات الحساسة (Zero-PHI Redactor)"]
        Signer["2. محرك التوقيع والنزاهة المشفرة (HMAC-SHA256 Signer)"]
        BoundaryGate["3. حاجز العزل الشبكي ومنع SSRF (Sandbox Validator)"]
        RBACHardening["4. الحد الأدنى من الصلاحيات (Least-Privilege Scoping)"]
    end

    subgraph Secure_Outputs["المخرجات الآمنة المعتمدة"]
        CleanSARIF["تقرير SARIF معتمد ومحمي من التلاعب"]
        GitHubSecurityTab["لوحة ثغرات GitHub Security Tab (Zero-PHI)"]
        AuditLog["سجل التدقيق الأمني الممتثل للقانون 151"]
    end

    Bandit -->|مخرجات خام| Sanitizer
    OWASPZAP -->|نتائج الفحص| Sanitizer
    SecretScan -->|سجلات الرصد| Sanitizer
    OWASPZAP -->|فحص الوجهات| BoundaryGate
    Sanitizer --> Signer --> CleanSARIF --> GitHubSecurityTab
    RBACHardening -.->|عزل بيئة الـ CI| Scanning_Engines
    Signer --> AuditLog
```

| رقم الضابط | الضابط الأمني والعزل | المعيار السريري والقانوني | آلية التنفيذ البرمجية والتحقق |
| :--- | :--- | :---: | :--- |
| **SECURITY 1** | **حجب البيانات الشخصية في تقارير الفحص (Zero-PHI)** | القانون 151/2020 & HIPAA § 164.312 | دالة `sanitizeSecurityReport` تحجب الأرقام القومية (14 رقماً)، الهواتف، والرموز بـ `[REDACTED_NID]` و `[REDACTED_PHONE]`. |
| **SECURITY 2** | **النزاهة والتوقيع المشفر للتقارير (Anti-Tamper)** | NIST SP 800-38D & FIPS 198-1 | توقيع التقارير بـ **HMAC-SHA256** والتحقق الآمن زمنياً `crypto.timingSafeEqual` لكشف أي تلاعب بمقدار بايت واحد. |
| **SECURITY 3** | **عزل نطاق الفحص الديناميكي (Anti-SSRF)** | OWASP Top 10 A10:2021 (SSRF) | دالة `validateDastTargetBoundary` تحصر فحص ZAP بـ `localhost` / `127.0.0.1` وتحظر استكشاف الـ Metadata السحابية (`169.254.169.254`). |
| **SECURITY 4** | **حظر الخوارزميات الضعيفة في Bandit SAST** | NIST SP 800-131A Cryptographic Standards | تفعيل قواعد `B303` (منع MD5/SHA-1) و `B304` (منع DES/RC4) و `B311` (منع PRNG غير المشفر) في [`bandit.yaml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/bandit.yaml). |
| **SECURITY 5** | **تقييد صلاحيات GitHub Actions (Least Privilege)** | CIS GitHub Actions Benchmark v1.0 | قصر الصلاحيات في [`.github/workflows/security-scan.yml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/.github/workflows/security-scan.yml) على `contents: read` و `security-events: write` فقط. |
| **SECURITY 6** | **كشف تسريب الأسرار (Zero False Negatives)** | OWASP Secrets Management Guidelines | محرك فحص الأسرار يكشف مفاتيح AWS، مفاتيح RSA/EC الخاصة، وتوكينات Firebase مع حظر تسريبها تماماً. |
| **SECURITY 7** | **صمود العزل متعدد المستأجرين أثناء الفحص** | المادة 3 & 4 من القانون 151 لسنة 2020 | دوال `verify_clinic_tenant_access` و `verify_patient_sandbox` تصمد وتمنع تجاوز حدود العيادات حتى أثناء حقن هجمات ZAP. |

---

## 3. محرك التنقيح وحجب البيانات السريرية (Zero-PHI Sanitizer Engine)

يقوم المحرك المركزي المدمج في [`scripts/security-scan-runner.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/security-scan-runner.js) بفحص وتنقية كافة مخرجات الأدوات الأمنية تلقائياً:

1. **الرقم القومي المصري (14 رقماً يبدأ بـ 2 أو 3):**
   - الكود الأصلي في التقرير: `Patient NID: 29810150101234`
   - بعد التنقيح والتطهير: `Patient NID: [REDACTED_NID]`
2. **أرقام الهواتف المحمولة المصرية:**
   - الكود الأصلي في التقرير: `Phone: +201012345678` أو `01098765432`
   - بعد التنقيح والتطهير: `Phone: [REDACTED_PHONE]`
3. **رموز التخويل والجلسات (JWT Tokens):**
   - الكود الأصلي في التقرير: `Authorization: Bearer eyJhbGciOiJIUzI1Ni...`
   - بعد التنقيح والتطهير: `Authorization: Bearer [REDACTED_JWT_TOKEN]`
4. **مفاتيح الحوسبة السحابية (AWS / GCP Keys):**
   - الكود الأصلي في التقرير: `AKIAIOSFODNN7EXAMPLE`
   - بعد التنقيح والتطهير: `[REDACTED_AWS_KEY]`
5. **كتل المفاتيح المشفرة الخاصة (Private Key Blocks):**
   - الكود الأصلي في التقرير: `-----BEGIN RSA PRIVATE KEY----- ... -----END RSA PRIVATE KEY-----`
   - بعد التنقيح والتطهير: `[REDACTED_PRIVATE_KEY]`

---

## 4. نتائج اختبارات التحقق من الحماية والعزل (Security Acceptance Tests)

تم تصميم وتشغيل حزمة اختبارات الحماية والتشفير والعزل:  
[`tests/automated_security_scanning_security_and_isolation.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/automated_security_scanning_security_and_isolation.test.js)

### نتائج التشغيل الرسمي (100% Pass):
```bash
node tests/automated_security_scanning_security_and_isolation.test.js
```
```text
▶ [3/5] Executing Bandit Python Static Application Security Testing (SAST)...
  ✓ Bandit SAST clean: 0 High/Medium issues across 3169 Python LOC.
▶ [1/5] Executing Static Secret Leak Detection...
  ✓ Secret scan clean: 0 credentials or private keys leaked.

✔ SECURITY 1: Zero-PHI & PII Sanitization in Security Reports (Law 151 / HIPAA) (1.338ms)
✔ SECURITY 2: Cryptographic Tamper-Proofing & Constant-Time HMAC-SHA256 Verification (0.5995ms)
✔ SECURITY 3: DAST Target Network Boundary Isolation & Anti-SSRF Enforcement (0.6421ms)
✔ SECURITY 4: Bandit Cryptographic Rule Hardening (No Weak Ciphers or Randomness) (601.9372ms)
✔ SECURITY 5: Least-Privilege GitHub Actions Workflow Permissions Scoping (0.6718ms)
✔ SECURITY 6: Secret Leak Scanner Zero-False-Negative Detection Contract (312.4869ms)
✔ SECURITY 7: Multi-Tenant Clinic Isolation Integrity during Security Scans (0.8603ms)

ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 926.7105
```

---

## 5. مصفوفة الأوامر التشغيلية اليومية للأمان

| الوظيفة الأمنية | الأمر البرمجي المعتمد | الغرض السريري والتشغيلي |
| :--- | :--- | :--- |
| **تشغيل اختبارات الحماية والعزل والتشفير** | `npm run test:security-scanning-security` | التحقق من صمود التشفير وحجب الـ PHI والعزل |
| **تشغيل اختبارات القبول الهندسي للأمان** | `npm run test:security-scanning` | التحقق من سلامة تكامل Bandit و ZAP و Dependabot |
| **الفحص الأمني الاستباقي الشامل محلياً** | `npm run scan:security` | الفحص الخماسي الكامل قبل الدمج أو الـ Push |
| **فحص خلو المستودع من المفاتيح والأسرار** | `npm run scan:secrets` | التدقيق السريع لمنع تسريب الاعتمادات والمفاتيح |
