# توثيق الإعدادات السحابية ومراقبة مؤشرات الأداء لسجلات البيانات الطبية والتشغيلية
## Dual-Stream Medical Logging: Cloud Configuration, Environment Variables & SRE Telemetry Guide

---

### الفهرس والمحتويات
1. [نظرة عامة والطوبولوجيا السحابية (Cloud Architecture & Topology)](#1-نظرة-عامة-والطوبولوجيا-السحابية-cloud-architecture--topology)
2. [دليل متغيرات البيئة السحابية (Environment Variables Reference)](#2-دليل-متغيرات-البيئة-السحابية-environment-variables-reference)
3. [مؤشرات الأداء القياسية ومُصدّر بروميثيوس (Prometheus / OpenMetrics Exporter)](#3-مؤشرات-الأداء-القياسية-ومصدر-بروميثيوس-prometheus--openmetrics-exporter)
4. [مؤشرات SRE الذهبية ومحددات اتفاقية مستوى الخدمة (SLOs & SLIs)](#4-مؤشرات-sre-الذهبية-ومحددات-اتفاقية-مستوى-الخدمة-slos--slis)
5. [قواعد الإنذار التلقائي في السحابة (PromQL Alerting Rules)](#5-قواعد-الإنذار-التلقائي-في-السحابة-promql-alerting-rules)
6. [دليل الاستجابة للحوادث التشغيلية (SRE & DPO Incident Runbook)](#6-دليل-الاستجابة-للحوادث-التشغيلية-sre--dpo-incident-runbook)
7. [سياسات الحفظ القانوني وتدوير المفاتيح (Statutory Retention & Key Rotation)](#7-سياسات-الحفظ-القانوني-وتدوير-المفاتيح-statutory-retention--key-rotation)

---

### 1. نظرة عامة والطوبولوجيا السحابية (Cloud Architecture & Topology)

تقوم منظومة السجلات الطبية ثنائية المسار في HealthVibe AI على مبدأ الفصل الفيزيائي والتشفيري التام بين:
- **المسار (أ) - سجلات التشغيل التقنية (Technical Operations Stream):**
  - **الوجهة السحابية:** `stdout` مجمعة عبر AWS CloudWatch Logs أو Google Cloud Logging أو Datadog Agent أو ELK Stack.
  - **الضمانة الحتمية (Invariant):** حظر تام وخلو بنسبة 100% من أي بيانات صحية أو أعراض أو نتائج تحاليل أو أرقام قومية (Strict Zero-PHI).
- **المسار (ب) - خزينة التدقيق الإكلينيكي المشفرة (Encrypted Clinical Audit Vault):**
  - **الوجهة السحابية:** حاوية تخزين مشفرة ومحمية من الحذف والتعديل (WORM Storage / Tamper-Evident Ledger).
  - **الضمانة الحتمية (Invariant):** تشفير AES-256-GCM على مستوى الحقل مع مفاتيح عزل لكل عيادة عبر HKDF وسلسلة ميركل المستمرة SHA-256 Merkle Hash Chain، محصنة بموجب قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 وموجهة حصرياً لمسؤول حماية البيانات (DPO).

```mermaid
flowchart LR
    subgraph AppServer[خادم التطبيق HealthVibe API Server]
        Logger[Dual-Stream Engine]
        Scrubber[Clinical Scrubber Engine]
        Vault[Clinical Audit Vault]
    end

    subgraph StreamA[المسار أ: سجلات التشغيل التقنية]
        Stdout[stdout / JSON Formatter]
        CloudWatch[AWS CloudWatch / GCP Cloud Logging]
        Datadog[Datadog / OpenSearch]
    end

    subgraph StreamB[المسار ب: الخزينة المشفرة المستمرة]
        Ledger[clinical_audit_vault.enc]
        S3Worm[Immutable Cloud Storage / S3 Object Lock]
        DPO[بوابة مسؤول حماية البيانات DPO]
    end

    Logger -->|تطهير كامل Zero-PHI| Scrubber
    Scrubber -->|سجلات JSON نظيفة| Stdout --> CloudWatch --> Datadog
    Logger -->|تشفير AES-256-GCM + سلسلة ميركل| Vault
    Vault -->|سجلات غير قابلة للتلاعب| Ledger --> S3Worm --> DPO
```

---

### 2. دليل متغيرات البيئة السحابية (Environment Variables Reference)

يتم ضبط سلوك منظومة السجلات عبر ملف البيئة السحابي `.env` وإدارة الأسرار (AWS Secrets Manager / GCP Secret Manager):

| اسم المتغير | الوصف والوظيفة | القيمة الافتراضية | البيئة المستهدفة | مستوى السرية |
| :--- | :--- | :--- | :--- | :--- |
| `ENABLE_DUAL_STREAM_LOGGING` | تفعيل محرك السجلات ثنائية المسار | `true` | All | عادي |
| `TECHNICAL_OPS_LOG_LEVEL` | أدنى مستوى لتسجيل أحداث التشغيل (`debug`, `info`, `warn`, `error`) | `info` | Production | عادي |
| `TECHNICAL_OPS_LOG_TARGET` | وجهة كتابة سجلات التشغيل (`stdout`, `cloudwatch`, `datadog`) | `stdout` | Production | عادي |
| `LOG_PSEUDONYMIZATION_SALT` | الملح التشفيري المستخدم في تجريد هويات المرضى والأطباء والعيادات عبر HMAC-SHA256 | `healthvibe-audit-pseudonym-salt-2026` | Production | **سرّي وحرج جداً (High)** |
| `ZERO_PHI_ENFORCEMENT_MODE` | نمط التحقق الصارم من خلو السجلات من PHI (`strict`, `audit`) | `strict` | Production | عادي |
| `CLINICAL_AUDIT_VAULT_PATH` | المسار الفيزيائي لملف الخزينة المشفرة | `./data/clinical_audit_vault.enc` | All | عادي |
| `CLINICAL_AUDIT_ENCRYPTION_KEY` | المفتاح الرئيسي لتشفير الخزينة الطبية (AES-256-GCM) | مشتق من KMS السحابي | Production | **سرّي مشفر (Critical/KMS)** |
| `CLINICAL_AUDIT_KEY_VERSION` | الإصدار النشط لمفتاح التشفير الحالي (`v1`, `v2`, ...) | `v1` | Production | عادي |
| `CLINICAL_AUDIT_RETENTION_DAYS` | مدة حفظ السجلات الإكلينيكية (5 سنوات = 1825 يوماً وفقاً للمادة 12 من القانون 151) | `1825` | Production | تنظيمي إلزامي |
| `TECHNICAL_OPS_RETENTION_DAYS` | مدة حفظ سجلات التشغيل التقنية العامة في السحابة | `30` | Production | تنظيمي |
| `CLINICAL_LOGGING_MONITORING_KEY` | مفتاح الاستعلام المصرح له لسحب مقاييس بروميثيوس والمطابقة | `healthvibe-audit-telemetry-key-2026` | Production | **سرّي تشغيلي** |
| `DPO_SECURITY_ALERT_WEBHOOK_URL` | رابط Webhook الفوري لإخطار فريق أمن البيانات و DPO عند رصد محاولة تلاعب | `https://hooks.healthvibe.ai/services/dpo-alerts` | Production | سرّي |

---

### 3. مؤشرات الأداء القياسية ومُصدّر بروميثيوس (Prometheus / OpenMetrics Exporter)

يقوم الخادم بتصدير مؤشرات الأداء عبر نقطة النهاية المعيارية:
`GET /api/compliance/logging/metrics` بتنسيق `OpenMetrics / Prometheus 0.0.4`:

#### كتالوج المقاييس المُصدرة (Metrics Catalog):
1. `healthvibe_logging_ops_emitted_total`:
   - **النوع:** Counter
   - **الوصف:** إجمالي عدد سجلات التشغيل التقنية الصادرة من الخادم.
2. `healthvibe_logging_ops_by_level_total{level="info|warn|error|debug"}`:
   - **النوع:** Counter
   - **الوصف:** تصنيف سجلات التشغيل بحسب مستوى الخطورة التشغيلية.
3. `healthvibe_logging_scrubbed_fields_total`:
   - **النوع:** Counter
   - **الوصف:** إجمالي عدد الحقول والمعرّفات الطبية والوطنية التي تم اعتراضها وتطهيرها تلقائياً.
4. `healthvibe_logging_zero_phi_violations_total`:
   - **النوع:** Counter
   - **الوصف:** عدد محاولات تسريب بيانات طبية غير مطهرة إلى مسار التشغيل (يجب أن يكون دائماً صفر).
5. `healthvibe_logging_vault_records_total`:
   - **النوع:** Counter
   - **الوصف:** إجمالي السجلات والقيود الإكلينيكية المشفرة والمحفوظة في الخزينة المستمرة.
6. `healthvibe_logging_chain_integrity_status`:
   - **النوع:** Gauge
   - **الوصف:** الحالة اللحظية لسلامة سلسلة التجزئة التشفيرية (`1` = سليمة 100%، `0` = تم رصد تلاعب).

#### مثال لمخرجات التصدير المباشر:
```text
# HELP healthvibe_logging_ops_emitted_total Total technical operational logs emitted
# TYPE healthvibe_logging_ops_emitted_total counter
healthvibe_logging_ops_emitted_total 12840

# HELP healthvibe_logging_ops_by_level_total Total technical operational logs by level
# TYPE healthvibe_logging_ops_by_level_total counter
healthvibe_logging_ops_by_level_total{level="debug"} 0
healthvibe_logging_ops_by_level_total{level="info"} 12650
healthvibe_logging_ops_by_level_total{level="warn"} 180
healthvibe_logging_ops_by_level_total{level="error"} 10

# HELP healthvibe_logging_scrubbed_fields_total Total PHI and sensitive fields detected and scrubbed
# TYPE healthvibe_logging_scrubbed_fields_total counter
healthvibe_logging_scrubbed_fields_total 1420

# HELP healthvibe_logging_zero_phi_violations_total Total unhandled PHI leakage attempts blocked
# TYPE healthvibe_logging_zero_phi_violations_total counter
healthvibe_logging_zero_phi_violations_total 0

# HELP healthvibe_logging_vault_records_total Total encrypted clinical audit records stored in vault
# TYPE healthvibe_logging_vault_records_total counter
healthvibe_logging_vault_records_total 3150

# HELP healthvibe_logging_chain_integrity_status Cryptographic Merkle chain validity (1=valid, 0=tampered)
# TYPE healthvibe_logging_chain_integrity_status gauge
healthvibe_logging_chain_integrity_status 1
```

---

### 4. مؤشرات SRE الذهبية ومحددات اتفاقية مستوى الخدمة (SLOs & SLIs)

| المؤشر المستهدف (SLI) | هدف مستوى الخدمة (SLO) | طريقة القياس | الحد الحرج للتدخل (Critical Alert) |
| :--- | :--- | :--- | :--- |
| **خلو السجلات من الـ PHI** | **100% Zero-PHI** | معدل `zero_phi_violations_total` | أي قيمة $> 0$ تطلق إنذار P1 فوري |
| **نزاهة سلسلة ميركل** | **100% Chain Integrity** | قيمة `chain_integrity_status` | نزول القيمة إلى `0` يطلق إنذار P1 |
| **زمن استجابة التشفير والتسجيل** | **P99 < 5ms** | زمن كتابة القيد المشفر في الخزينة | ارتفاع P99 فوق `15ms` |
| **جاهزية نقطة نهاية الامتثال** | **99.99% Availability** | نسبة نجاح `/api/compliance/logging/status` | انخفاض الجاهزية دون `99.9%` |

---

### 5. قواعد الإنذار التلقائي في السحابة (PromQL Alerting Rules)

```yaml
groups:
  - name: HealthVibeDualStreamLoggingAlerts
    rules:
      # الإنذار الأول: رصد تلاعب في سلسلة التجزئة التشفيرية للخزينة الطبية
      - alert: ClinicalAuditChainTamperingDetected
        expr: healthvibe_logging_chain_integrity_status == 0
        for: 0m
        labels:
          severity: critical
          tier: compliance-dpo
        annotations:
          summary: "Cryptographic Merkle chain integrity compromised in Clinical Audit Vault"
          description: "One or more records in the encrypted ledger failed SHA-256 hash or AES-256-GCM verification. Immediate DPO investigation required."
          runbook_url: "https://ops.healthvibe.ai/runbooks/audit-chain-tamper"

      # الإنذار الثاني: محاولة تسريب بيانات طبية حساسة في مسار التشغيل
      - alert: ZeroPhiLeakageAttemptBlocked
        expr: increase(healthvibe_logging_zero_phi_violations_total[5m]) > 0
        for: 0m
        labels:
          severity: critical
          tier: security
        annotations:
          summary: "Unhandled PHI leakage attempt blocked by Zero-PHI assertion engine"
          description: "An unredacted patient identifier or clinical symptom was attempted to be logged to technical ops logs. Scrubber prevented write."
          runbook_url: "https://ops.healthvibe.ai/runbooks/zero-phi-violation"

      # الإنذار الثالث: فشل استعلام نقطة نهاية التدقيق والمطابقة
      - alert: ComplianceLoggingEndpointDown
        expr: probe_success{instance="healthvibe_compliance_logging"} == 0
        for: 2m
        labels:
          severity: warning
          tier: sre
        annotations:
          summary: "Compliance logging status endpoint unreachable"
          description: "GET /api/compliance/logging/status failed for more than 2 minutes."
```

---

### 6. دليل الاستجابة للحوادث التشغيلية (SRE & DPO Incident Runbook)

#### السيناريو الأول: إنذار `ClinicalAuditChainTamperingDetected` (حادث أمني حرج P1)
1. **الاستجابة الفورية:** إيقاف أي صلاحيات تعديل على حاوية التخزين وتفعيل نمط القراءة فقط (Read-Only).
2. **عزل السجل:** تحديد رقم التسلسل `sequence` ورقم المعرف `recordId` الذي تسبب في كسر سلسلة التجزئة عبر:
   ```bash
   node -e "const { defaultClinicalAuditVault } = require('./backend/logging/dual-stream-logger'); console.log(defaultClinicalAuditVault.verifyChainIntegrity());"
   ```
3. **مقارنة النسخ الاحتياطية غير القابلة للتعديل (WORM Snapshot):** استدعاء اللقطة المتزامنة في AWS S3 Object Lock ومقارنة الهاش لتحديد ما إذا كان الخلل ناتجاً عن تلف أقراص التخزين أو محاولة اختراق متعمدة.
4. **إبلاغ DPO:** إرسال تقرير فوري لمسؤول حماية البيانات للإفصاح القانوني وفقاً للمادة 13 من القانون 151 لسنة 2020.

#### السيناريو الثاني: إنذار `ZeroPhiLeakageAttemptBlocked`
1. فحص مسار الكود أو الخدمة المصغرة التي أنتجت الاستثناء عبر رمز التتبع `[ErrorRef: err_sec_...]`.
2. التأكد من أن التطهير الآلي منع خروج البيانات إلى CloudWatch.
3. إضافة المفاتيح الطبية الجديدة إلى قاموس الرموز الحساسة `SENSITIVE_PHI_KEYS` إذا لزم الأمر.

---

### 7. سياسات الحفظ القانوني وتدوير المفاتيح (Statutory Retention & Key Rotation)

1. **الاحتفاظ الإلزامي بالسجلات الطبية:**
   - السجلات الإكلينيكية المشفرة في الخزينة: **5 سنوات كاملة (1825 يوماً)** التزاماً بالمادة 12 من القانون المصري رقم 151 لسنة 2020 ومعايير HIPAA.
   - سجلات العمليات التقنية: **30 يوماً** تُحذف بعدها تلقائياً عبر CloudWatch Lifecycle Policies لتقليل تكلفة التخزين السحابي وحماية الخصوصية.
2. **بروتوكول تدوير المفاتيح الرئيسي (Master Key Rotation):**
   - يتم تدوير مفتاح التشفير الرئيسي سنوياً عبر استدعاء دالة التدوير دون الحاجة لإعادة تشفير السجلات التاريخية القديمة:
   ```javascript
   defaultClinicalAuditVault.rotateMasterKey(NEW_KMS_DERIVED_KEY, 'v2');
   ```
   - تحتفظ الخزينة بسجل المفاتيح التاريخية `keyRegistry` لفك تشفير السجلات القديمة تلقائياً بالاعتماد على حقل `keyVersion` الموجود في كل سجل.
