# دليل ضوابط الحماية والتشفير والعزل للحاويات السحابية (Docker Security & Isolation)
### Health Vibe AI — CIS Docker Benchmark, Zero-Trust Multi-Tier Isolation & Regulatory Compliance

---

## 1. نموذج التهديدات وأهداف الحماية (Threat Model & Security Objectives)

في البيئات السحابية التي تعالج بيانات الرعاية الصحية الحساسة (Protected Health Information - PHI)، تتطلب معايير الأمان حماية الحاويات من التهديدات المتقدمة:
1. **الهروب من الحاوية وتصعيد الصلاحيات (Container Breakout & Privilege Escalation)**: محاولة استغلال ثغرات النواة للوصول إلى نظام التشغيل المضيف.
   - **الحل**: تفعيل `cap_drop: [ALL]`، ومنع تصعيد الصلاحيات `security_opt: [no-new-privileges:true]`، واستخدام مستخدمين غير جذريين (`USER node`, `USER appuser`, `USER nginx`).
2. **التعديل الخبيث على ملفات النظام (Tampering & Malware Injection)**:
   - **الحل**: جعل نظام الملفات للقراءة فقط بنسبة 100% (`read_only: true`) مع حصر الكتابة في مجلدات الذاكرة المؤقتة السريعة المعزولة (`tmpfs`).
3. **هجمات استنزاف الموارد والقنابل التفرعية (Fork-Bomb & DoS Attacks)**:
   - **الحل**: تقييد عدد العمليات المتزامنة (`pids_limit: 50` و `pids_limit: 100`) ووضع حدود صارمة لاستهلاك المعالج والذاكرة (*CPU & Memory Quotas*).
4. **تسريب بيانات المرضى عبر الشبكة (Inter-Service Data Sniffing & Exfiltration)**:
   - **الحل**: تقسيم الشبكات إلى 3 طبقات معزولة تماماً (*Zero-Trust Network Segregation*)، مع حجب قواعد البيانات عن شبكة الإنترنت المباشرة وشبكة الواجهة.

---

## 2. مصفوفة ضوابط معيار CIS Docker Benchmark (المستويان 1 و 2)

| معرف الضابط (CIS Control) | المتطلب الفني | التطبيق في Health Vibe AI | حالة الامتثال |
| :--- | :--- | :--- | :--- |
| **CIS 4.1** | عدم تشغيل الحاويات بصلاحية المستخدم الجذري (Non-Root User) | `USER nginx` (UID 101), `USER node` (UID 1000), `USER appuser` (UID 10001) | ✅ مُفعل 100% |
| **CIS 5.1** | تجنب الحاويات ذات الصلاحيات المطلقة (No Privileged Containers) | منع `privileged: true` في كافة الخدمات | ✅ مُفعل 100% |
| **CIS 5.3** | إسقاط كافة قدرات لينكس غير الضرورية (Drop Capabilities) | `cap_drop: [ALL]` عبر كافة الخدمات مع إضافة `NET_BIND_SERVICE` فقط للواجهة | ✅ مُفعل 100% |
| **CIS 5.4** | نظام ملفات جذري للقراءة فقط (Read-Only Root Filesystem) | `read_only: true` على كافة حاويات التطبيقات مع `tmpfs` للمجلدات المؤقتة | ✅ مُفعل 100% |
| **CIS 5.5** | منع تصعيد الصلاحيات (Prevent Privilege Escalation) | `security_opt: [no-new-privileges:true]` على كافة الحاويات | ✅ مُفعل 100% |
| **CIS 5.6** | تقييد عدد العمليات للحماية من القنابل التفرعية (PIDs Limit) | `pids_limit: 50` للبوابة والكاش، و `pids_limit: 100` لخوادم التطبيقات وقواعد البيانات | ✅ مُفعل 100% |
| **CIS 5.10** | حصر وصول الحاويات للذاكرة والمعالج (Resource Quotas) | تحديد `resources.limits` و `reservations` للمعالج والذاكرة في `docker-compose.yml` | ✅ مُفعل 100% |

---

## 3. العزل الشبكي ثلاثي الطبقات (Zero-Trust 3-Tier Network Segregation)

```mermaid
flowchart TD
    subgraph Tier1 [الطبقة 1: شبكة الدخول الخارجي frontend_tier]
        Ingress[حركة المرور الخارجية HTTPS / HTTP] --> FrontendGW[بوابة Nginx Gateway\n(healthvibe/frontend:1.0.0)]
    end

    subgraph Tier2 [الطبقة 2: شبكة التطبيقات الداخلية app_internal_tier]
        FrontendGW -->|توجيه البروكسي العكسي| NodeAPI[خادم Node.js API\n(healthvibe/backend-node:1.0.0)]
        FrontendGW -->|توجيه البروكسي العكسي| FastAPI[خادم FastAPI ML\n(healthvibe/ml-service:1.0.0)]
    end

    subgraph Tier3 [الطبقة 3: شبكة البيانات المعزولة داخلياً data_isolated_tier\ninternal: true (معزولة عن الإنترنت وبوابة الويب)]
        NodeAPI --> Postgres[(قاعدة بيانات PostgreSQL 16)]
        NodeAPI --> Redis[(مخزن الذاكرة المؤقتة Redis 7)]
        FastAPI --> Postgres
        FastAPI --> Redis
    end
```

### القواعد الصارمة للعزل الشبكي:
1. **شبكة البيانات معزولة ذاتياً (`internal: true`)**: تمنع شبكة `data_isolated_tier` أي توجيه أو حركة مرور من أو إلى خارج الحاويات المرتبطة بها.
2. **عزل بوابة الويب عن قواعد البيانات**: بوابة `frontend` **غير مرتبطة إطلاقاً** بشبكة `data_isolated_tier`، مما يمنع أي محاولة اختراق مباشر لقواعد البيانات من خلال الواجهة.
3. **حظر كشف المنافذ للمضيف (Zero Host Ports Exposure)**:
   - لا يحتوي تكوين الإنتاج على أي ارتباطات بمنافذ المضيف (`ports:`) لخوادم PostgreSQL (`5432`) أو Redis (`6379`).
   - الاتصال يتم حصرياً عبر أسماء الخدمات الداخلية على شبكة `data_isolated_tier`.

---

## 4. ضوابط التشفير وحماية البيانات أثناء النقل والتخزين

### أ. التشفير أثناء النقل (In-Transit Encryption):
- **البروتوكولات المدعومة**: TLSv1.2 و TLSv1.3 فقط، وحظر الإصدارات القديمة (SSLv3, TLSv1.0, TLSv1.1).
- **أجنحة التشفير الحديثة (PFS - Perfect Forward Secrecy)**:
  `ECDHE-ECDSA-AES256-GCM-SHA384`, `ECDHE-RSA-AES256-GCM-SHA384`, `ECDHE-ECDSA-CHACHA20-POLY1305`.
- **ترويسة الأمان HSTS**:
  `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` لفرض الاتصال المشفر دائماً لمدة عامين.
- **ترويسات الحماية المتقدمة**:
  - `X-Content-Type-Options: nosniff` لمنع هجمات انتحال أنواع الملفات.
  - `X-Frame-Options: SAMEORIGIN` لمنع هجمات النقر الخبيث (Clickjacking).
  - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()` لتعطيل الوصول لأجهزة الاستشعار الحساسة بدون إذن صريح.

### ب. التشفير أثناء التخزين وحماية وحدات التخزين (At-Rest Encryption):
- **وحدات التخزين المستقلة**:
  - `postgres_data`: تخزين ملفات الجداول والفهارس في وحدة تخزين محلية محمية.
  - `redis_data`: تخزين لقطات الذاكرة الدورية (AOF/RDB).
  - `audit_logs`: تخزين سجلات التدقيق الصادرة عن الـ CI/CD والعمليات السريرية.
- **صلاحيات الوصول**: ضبط ملكية المجلدات بصيغة `chmod 700` محصورة للمعرفات البرمجية (`UID 1000` و `UID 10001` و `postgres`).

---

## 5. الامتثال للتشريعات والقوانين الصحية

1. **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020**:
   - **المادة 3 و 4**: الالتزام بعدم تخزين أو نقل البيانات الصحية إلا داخل بيئة معزولة تقنياً ومشفرة بالكامل.
   - **المادة 12**: تخصيص سجلات تدقيق غير قابلة للتلاعب (`audit_logs`) لكل عملية وصول لقواعد البيانات.
2. **المعيار الأمني لقانون التأمين الصحي الأمريكي (HIPAA Security Rule)**:
   - **المادة § 164.312(a)(1) ضوابط الوصول**: عزل الحاويات بمستخدمين غير جذريين ونظام ملفات غير قابل للكتابة (*Read-Only Immutable Image*).
   - **المادة § 164.312(e)(1) أمن النقل**: تشفير كافة الاتصالات الخارجية بـ TLS 1.2/1.3 مع عزل حركة المرور البينية على شبكات داخلية مشفرة.

---

## 6. سكربت التحقق الأمني الآلي (Automated Security Audit)

يوفر السكربت [`scripts/container-security-audit.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/scripts/container-security-audit.js) فحصاً استباقياً لـ 13 ضابطاً أمنياً، ويمكن تشغيله دورياً عبر:
```bash
node scripts/container-security-audit.js
```
أو عبر حزمة الاختبارات الشاملة:
```bash
node tests/docker_security_and_isolation.test.js
```
