# Health Vibe AI — دليل ضوابط الحماية والتشفير والعزل للتوسع الأفقي
## Horizontal Scaling Security, Encryption & Multi-Tenant Isolation Guide

---

### الفهرس التنفيذي
1. [أطر الامتثال والمعايير الدولية القياسية](#1-أطر-الامتثال-والمعايير-الدولية-القياسية)
2. [التشفير أثناء النقل وحماية المدخل (In-Transit Encryption & Edge TLS)](#2-التشفير-أثناء-النقل-وحماية-المدخل-in-transit-encryption--edge-tls)
3. [تطهير الترويسات وحماية انتحال العناوين (Header Sanitization & Spoofing Defense)](#3-تطهير-الترويسات-وحماية-انتحال-العناوين-header-sanitization--spoofing-defense)
4. [محددات المعدل الموزعة ومكافحة هجمات حجب الخدمة (DDoS Mitigation & Rate Limiting)](#4-محددات-المعدل-الموزعة-ومكافحة-هجمات-حجب-الخدمة-ddos-mitigation--rate-limiting)
5. [عزل التزامن متعدد المستأجرين (Multi-Tenant Concurrency Isolation)](#5-عزل-التزامن-متعدد-المستأجرين-multi-tenant-concurrency-isolation)
6. [الأقفال المشفرة ومقاومة هجمات التوقيت (Timing-Attack Resistant Redlock)](#6-الأقفال-المشفرة-ومقاومة-هجمات-التوقيت-timing-attack-resistant-redlock)
7. [عزل الشبكات والأنوية على مستوى الحاويات المتعددة (Container Kernel Hardening)](#7-عزل-الشبكات-والأنوية-على-مستوى-الحاويات-المتعددة-container-kernel-hardening)
8. [أوامر التدقيق الأمني الآلي (Automated Security Audit Commands)](#8-أوامر-التدقيق-الأمني-الآلي-automated-security-audit-commands)

---

### 1. أطر الامتثال والمعايير الدولية القياسية

تم بناء ضوابط الأمان لمنظومة التوسع الأفقي وموازن الأحمال لتتوافق بصرامة مع:
- **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020**:
  - المواد (3، 12، 14): التزام كامل بالتشفير أثناء النقل (In-Transit Encryption)، وعزل بيانات المرضى والعيادات جغرافياً ومنطقياً لمنع أي تسريب بين المستأجرين.
- **المعايير الفيدرالية الأمريكية لنظم المعلومات الصحية (HIPAA § 164.312)**:
  - معيار حماية النقل (Transmission Security) وضمان عدم التلاعب (Integrity Controls).
  - التحكم بالوصول وعزل الجلسات المتزامنة للممارسين الصحيين والمرضى.
- **معيار أمان الحاويات العالمي (CIS Docker Benchmark Level 1 & Level 2)**:
  - تجريد كافة النسخ المتعددة من الصلاحيات الجذرية وحظر اكتساب امتيازات النواة.

---

### 2. التشفير أثناء النقل وحماية المدخل (In-Transit Encryption & Edge TLS)

تطبق بوابة موازن الأحمال [`nginx-lb.conf`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/deployments/docker/nginx-lb.conf) التشفير الصارم:

1. **بروتوكولات TLS الحديثة فقط**:
   - حظر TLS 1.0 و TLS 1.1 و SSLv3 نهائياً، واقتصار الاتصال على `TLSv1.2` و `TLSv1.3` (RFC 8446).
2. **سلاسل التشفير المتقدمة ذات السرية التامة للأمام (Perfect Forward Secrecy - PFS)**:
   ```nginx
   ssl_ciphers 'ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305:ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256';
   ssl_prefer_server_ciphers on;
   ```
3. **سياسة HSTS المشددة لمدة سنتين**:
   ```nginx
   add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
   ```

---

### 3. تطهير الترويسات وحماية انتحال العناوين (Header Sanitization & Spoofing Defense)

لمنع هجمات تجاوز المصادقة (Proxy Header Injection & Spoofing)، يقوم موازن الأحمال بتطهير الترويسات قبل تمريرها للحاويات الداخلية:

```nginx
# تجريد الترويسات التي قد تستغل لتجاوز مسارات الـ API
proxy_set_header X-Original-URL "";
proxy_set_header X-Rewrite-URL "";

# حجب بصمة الخادم والتقنيات البرمجية المستخدمة لمنع الاستكشاف الأمني
proxy_hide_header X-Powered-By;
proxy_hide_header Server;
```

---

### 4. محددات المعدل الموزعة ومكافحة هجمات حجب الخدمة (DDoS Mitigation & Rate Limiting)

تعتمد المنصة على نظام حماية مزدوج (Double-Layered Defense):

#### أ. حماية المدخل في Nginx (Layer 7 Ingress Rate Limiting):
- `limit_req_zone $binary_remote_addr zone=api_rate_limit:10m rate=100r/s;`
- `limit_req_zone $binary_remote_addr zone=ml_rate_limit:10m rate=30r/s;`
- `limit_conn_zone $binary_remote_addr zone=addr_conn_limit:10m;`

#### ب. محدد المعدل الموزع على مستوى التطبيق ([`distributed-rate-limiter.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/scaling/distributed-rate-limiter.js)):
تصنيف حركة المرور وفق أدوار المستخدمين عبر خوارزمية النافذة المنزلقة (Sliding-Window):

| فئة المستخدم | الحد الأقصى للطلبات | نافذة القياس | سعة التدفق السريع (Burst) | الهدف الأمني |
| :--- | :--- | :--- | :--- | :--- |
| **الكادر الطبي (Doctors, CSO, Admins)** | **120 طلب/دقيقة** | 60 ثانية | +30 طلب | تمكين الأطباء من متابعة التقييمات الحرجة دون أي إعاقة |
| **المرضى الموثقين (Authenticated Patients)** | **60 طلب/دقيقة** | 60 ثانية | +15 طلب | تجربة سلسة مع منع الاستخدام الآلي المفرط |
| **الجمهور العام (Anonymous / Public IP)** | **20 طلب/دقيقة** | 60 ثانية | +5 طلبات | إحباط هجمات التخمين والاستنزاف والتنقيب غير المصرح |

---

### 5. عزل التزامن متعدد المستأجرين (Multi-Tenant Concurrency Isolation)

لمنع مشكلة الجار المزعج (**Noisy-Neighbor Problem**) حيث يمكن لعيادة واحدة تستهلك موارد مفرطة أن تعطل باقي العيادات:

1. **مسارات التزامن المعزولة (Concurrency Lanes)**:
   - سقف أقصى **50 طلباً نشطاً متزامناً** لكل عيادة (`clinicId`).
   - في حال تجاوز العيادة لهذا السقف، يتم رفض طلباتها الإضافية برمز `HTTP 503 TENANT_CAPACITY_EXCEEDED` مع إشعار عربي بالانتظار، دون أن تتأثر العيادات الأخرى مطلقاً.
2. **عزل النطاقات المنطقية للأقفال السحابية**:
   - يتم عزل مفاتيح الأقفال تلقائياً ببادئة العيادة: `tenant:<clinicId>:<resourceKey>`.

---

### 6. الأقفال المشفرة ومقاومة هجمات التوقيت (Timing-Attack Resistant Redlock)

تطبيق أعلى معايير التشفير في [`DistributedStateService`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/scaling/distributed-state-service.js):

- **رموز أمان تشفيرية بطول 32 بايتاً (256-bit Entropy)**:
  `const token = crypto.randomBytes(32).toString('hex');`
- **مقارنة آمنة ضد هجمات القنوات الجانبية (Timing Attacks)**:
  استخدام `crypto.timingSafeEqual` للتحقق من هوية رمز القفل عند التحرير، مما يحظر على المهاجمين معرفة محتوى الرمز عبر قياس زمن الاستجابة النانوي:
  ```javascript
  const bufA = Buffer.from(existing.token);
  const bufB = Buffer.from(token);
  if (bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)) {
    // Lock successfully released
  }
  ```

---

### 7. عزل الشبكات والأنوية على مستوى الحاويات المتعددة (Container Kernel Hardening)

تطبق تركيبة التوسع السحابية [`docker-compose.scaling.yml`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/docker-compose.scaling.yml) نفس ضوابط الأمان العسكرية على كافة النسخ الموسعة:

1. **تجريد كافة الصلاحيات الجذرية (`cap_drop: [ALL]`)** في كافة النسخ (Frontend, Node.js Replicas, ML Replicas).
2. **حظر اكتساب امتيازات جديدة (`security_opt: [no-new-privileges:true]`)**.
3. **نظام ملفات جذري للقراءة فقط (`read_only: true`)** مع قصر الكتابة على مجلدات الذاكرة المؤقتة المؤقتة `tmpfs` المشروطة بـ `noexec,nosuid`.
4. **حظر وصول محرك الذكاء الاصطناعي وبوابة Nginx لطبقة البيانات المعزولة (`data_isolated_tier`)**.
5. **انعدام تام لكشف منافذ قواعد البيانات (Zero Host Port Exposure)** لخادمي PostgreSQL و Redis.

---

### 8. أوامر التدقيق الأمني الآلي (Automated Security Audit Commands)

```bash
# 1. تشغيل الفحص الأمني الشامل لضوابط التوسع الأفقي (10 ضوابط أمنية)
npm run scaling:audit

# 2. تشغيل حزمة اختبارات الأمان والتشفير والعزل
npm run test:scaling-security
```

---
*تم اعتماد هذه الوثيقة والضوابط الأمنية لضمان الامتثال التام لأعلى معايير حماية البيانات الصحية في البيئات السحابية عالية التزامن.*
