# دليل اختبارات الفحص الأمني الآلي والتحقق من عدم حدوث أعطال تراجعية
# Automated Security Scanning — Regression Prevention & Architectural Contracts Guide

> **النظام الأساسي:** منصة هيلث فايب للذكاء الاصطناعي السريري (Health Vibe AI Platform)  
> **المرحلة:** حزمة اختبارات التحقق الشاملة وضمان عدم حدوث أعطال تراجعية (Milestone 3 — Regression Prevention & Invariant Contracts)  
> **حالة الاعتماد:** معتمد وموثق بنسبة نجاح 100% (8/8 عقود قياسية ناجحة)  
> **تاريخ التحديث:** أكتوبر 2026

---

## 1. الملخص التنفيذي والأهداف الهندسية (Executive Summary)

تم تصميم وتطبيق خط أنابيب الفحص الأمني الآلي المتكامل (*Automated Security Scanning Pipeline*) لمنصة **Health Vibe AI** بهدف اكتشاف الثغرات الأمنية في أسرع وقت ممكن (*Shift-Left Security*) داخل سير عمل GitHub Actions والتطوير المحلي.

تُرسخ هذه المرحلة (المرحلة الثالثة) **حزمة اختبارات التحقق من عدم حدوث أعطال تراجعية (Regression Prevention & Architectural Contracts)** عبر ملف الاختبار:
[`tests/automated_security_scanning_regression_and_integration.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/automated_security_scanning_regression_and_integration.test.js)

يضمن هذا الجناح أن أية تعديلات مستقبلية على كود الباك إند أو تكوينات أدوات الفحص أو قواعد البيانات أو سير عمل الـ CI/CD لن تؤدي إلى إضعاف البوابات الأمنية أو تسريب بيانات المرضى الحساسة (PHI/PII) أو تعطيل الفحص الآلي.

---

## 2. مصفوفة عقود عدم التراجع الثمانية (The 8 Invariant Contracts Matrix)

| المعرف | اسم العقد القياسي | أداة الفحص المستهدفة | الخاصية غير المتغيرة (Invariant Property) | نتيجة التحقق |
| :--- | :--- | :--- | :--- | :---: |
| **CONTRACT 1** | Bandit SAST Deterministic Analysis Invariance | Bandit SAST | استقرار كامل لحساب الأسطر (LOC) وعدم وجود أي انحراف (0 تراجع في الثغرات) | **ناجح (100%)** |
| **CONTRACT 2** | High/Med Security Gate Rejection Invariance | Synthetic Exploit Gating | الرفض الحتمي الفوري لأي كود يحوي ثغرات حرجة أو متوسطة (مثل `eval`) | **ناجح (100%)** |
| **CONTRACT 3** | Dependabot Multi-Ecosystem Schema Evolution | Dependabot (`.github/dependabot.yml`) | ثبات تغطية الأنظمة البيئية الأربعة (`npm`, `backend npm`, `pip`, `github-actions`) | **ناجح (100%)** |
| **CONTRACT 4** | OWASP ZAP Critical Rule Anti-Drift Invariance | OWASP ZAP (`zap-baseline.conf`) | فرض قواعد الإخفاق الصارم (FAIL) لخمس ثغرات ويب رئيسية | **ناجح (100%)** |
| **CONTRACT 5** | Static Secret Scanner Pattern Integrity | Secret Scanning Engine | منع الإيجابيات الكاذبة والسلبيات الكاذبة لمفاتيح AWS وFirebase والرموز السرية | **ناجح (100%)** |
| **CONTRACT 6** | Security Report Sanitization Idempotency | Sanitizer (`Law 151 / HIPAA`) | التطبيق المتكرر للتطهير يعطي نفس النتيجة مع انعدام تام لأي بيانات هوية أو صحية | **ناجح (100%)** |
| **CONTRACT 7** | HMAC-SHA256 Signature Avalanche & Anti-Tamper | Cryptographic Verifier | كشف فوري لأي تلاعب حتى لو بتغيير بايت واحد بزمن ثابت لمنع Timing Attacks | **ناجح (100%)** |
| **CONTRACT 8** | DAST Sandbox Isolation & Anti-SSRF Boundary | Target Boundary Validator | منع فحص أي خوادم خارجية أو نطاقات سحابية وتثبيت النطاق على بيئات الاختبار المعزولة | **ناجح (100%)** |

---

## 3. تفاصيل العقود الهندسية وتطبيقاتها البرمجية

### العقد الأول (CONTRACT 1): حتمية التحليل الساكن لـ Bandit (Bandit SAST Deterministic Analysis)
- **الهدف:** التأكد من أن تشغيل Bandit على طبقة الـ FastAPI (`backend/fastapi_service`) يعطي نتائج متطابقة تماماً عند تكرار الفحص، دون تذبذب في عدد الأسطر المفحوصة (LOC) أو تصنيف الثغرات.
- **شرط النجاح:**
  - عدد الثغرات الحرجة والمتوسطة = `0`.
  - تطابق النتائج بين الدورة الأولى والثانية بنسبة 100%.

### العقد الثاني (CONTRACT 2): حظر الثغرات التخليقية المصطنعة (Synthetic Exploit Rejection Gating)
- **الهدف:** ضمان أن بوابة الـ CI/CD لن تقبل أبداً إدخال ثغرة متوسطة أو عالية، حتى لو كان الكود وظيفياً.
- **آلية الاختبار:** يقوم الاختبار بإنشاء مجلد مؤقت آمن وإدراج ملف Python يحوي دالة خطيرة تعتمد على التنفيذ الديناميكي `eval(user_code)`.
- **شرط النجاح:** يرفض محرك الفحص الكود فوراً ويلقي خطأ أمنياً صريحاً:
  ```
  Bandit SAST failed: Found 1 High/Medium severity vulnerabilities!
  ```
  ويقوم الاختبار بتنظيف المجلد المؤقت فور الانتهاء دون ترك أي مخلفات.

### العقد الثالث (CONTRACT 3): ثبات مخطط Dependabot متعدد الأنظمة (Multi-Ecosystem Dependabot Invariance)
- **الهدف:** التحقق الدائم من وجود ملف `.github/dependabot.yml` وامتثاله للإصدار الثاني (`version: 2`) وتغطيته لجميع الأنظمة البرمجية المستعملة في المشروع:
  1. كود الواجهة الأمامية الأساسي (`npm` في `/`).
  2. خدمات Node.js الخلفية (`npm` في `/backend`).
  3. محرك الـ Python والذكاء الاصطناعي السريري (`pip` في `/`).
  4. إجراءات الـ CI/CD الآلية (`github-actions` في `/`).

### العقد الرابع (CONTRACT 4): منع انحراف قواعد فحص الويب الديناميكي (OWASP ZAP Anti-Drift Contract)
- **الهدف:** فحص ملف `zap-baseline.conf` والتأكد من عدم تحويل قواعد الأمان الحرجة إلى قواعد مهملة (IGNORE).
- **القواعد المحمية برتبة FAIL:**
  - `10038` (Content Security Policy (CSP) Header Not Set)
  - `40012` (Cross Site Scripting - Reflected)
  - `90022` (Application Error Disclosure)
  - `10020` (X-Frame-Options Header Scanning)
  - `10021` (X-Content-Type-Options Header Missing)

### العقد الخامس (CONTRACT 5): تكامل أنماط كشف المفاتيح والرموز المسربة (Secret Scanner Pattern Integrity)
- **الهدف:** منع تسريب المفاتيح الحساسة في المستودع البرمجي.
- **التغطية:** يختبر المحرك تعابير نمطية محكمة (Regex Invariants) لكشف:
  - مفاتيح وصول AWS (`AKIA...`).
  - المفاتيح الخاصة لشهادات RSA/EC (`BEGIN PRIVATE KEY`).
  - مفاتيح منصة Firebase / Google API (`AIzaSy...`).
  - رموز JWT المميزة للعيادات والأطباء.

### العقد السادس (CONTRACT 6): تطهير التقارير الأمنية وانعدام بيانات المرضى (Zero-PHI Invariance)
- **الهدف:** الامتثال الصارم لقانون حماية البيانات الشخصية المصري (رقم 151 لسنة 2020) وقواعد HIPAA السريرية.
- **المبدأ الهندسي:** التطهير الإيدمبوتنتي (Idempotent Sanitization)، حيث تطبيق دالة التطهير مرة واحدة أو عشر مرات يعطي نفس النتيجة المطهرة، مع استبدال أي أرقام قومية أو أسماء أو ملفات طبية سريرية بـ `[REDACTED_PHI]`.

### العقد السابع (CONTRACT 7): التوقيع التشفيري ومقاومة التلاعب (HMAC-SHA256 Anti-Tamper Invariance)
- **الهدف:** ضمان أن التقارير الأمنية الناتجة عن الفحص لا يمكن التلاعب بها أو تزوير نتائجها قبل أرشفتها.
- **الآلية:**
  - استخدام مفتاح تشفيري لتوقيع التقرير بواسطة `HMAC-SHA256`.
  - تأثير الانهيار الجليدي التشفيري (*Avalanche Effect*): أي تعديل ولو لبايت واحد يغير البصمة بالكامل.
  - التحقق بزمن ثابت (*Constant-Time Comparison*) عبر `crypto.timingSafeEqual` لمنع هجمات التحليل الزمني (Timing Attacks).

### العقد الثامن (CONTRACT 8): عزل بيئة فحص الـ DAST ومكافحة SSRF (DAST Sandbox Isolation)
- **الهدف:** منع توجيه أداة OWASP ZAP لأي خوادم خارجية أو شبكات إنترنت حية قد تسبب هجمات حجب خدمة أو SSRF غير مقصود.
- **القيود المفروضة:**
  - النطاقات المسموحة حصراً: `localhost`, `127.0.0.1`, `testserver`, `staging.healthvibe.internal`.
  - رفض أي بروتوكول غير `http` أو `https`.
  - حظر النطاقات العامة والروابط السحابية الخارجية.

---

## 4. إرشادات التشغيل والتحقق المحلي والآلي (Execution Guide)

### أ. تشغيل اختبارات التحقق من عدم التراجع
```powershell
node tests/automated_security_scanning_regression_and_integration.test.js
```

### ب. تشغيل الفحص الأمني السريع المحلي
```powershell
node scripts/security-scan-runner.js --audit-only
```

### ج. تشغيل جناح الفحص الهندسي والتحصين
```powershell
node tests/automated_security_scanning_engineering.test.js
node tests/automated_security_scanning_security_and_isolation.test.js
```

### د. تشغيل فحص Bandit المباشر للباك إند
```powershell
python -m bandit -c bandit.yaml -r backend/fastapi_service
```

---

## 5. بروتوكول التحديث والتطوير المستقبلي الآمن (Safe Evolution Protocol)

عند الرغبة في إضافة أداة فحص جديدة أو تعديل قواعد الأمان:
1. **تحديث ملف التكوين المطابق** (`bandit.yaml` أو `zap-baseline.conf` أو `.github/dependabot.yml`).
2. **عدم تخفيض درجات الخطورة:** يُحظر نقل أي فحص ذي خطورة عالية أو متوسطة إلى قائمة التجاهل دون موافقة معمارية صريحة.
3. **تشغيل جناح الاختبارات الثلاثي:** التأكد من اجتياز ملفات `engineering`, `security_and_isolation`, و `regression_and_integration` بنسبة 100%.
4. **التأكد من التطهير:** فحص مخرجات SARIF الناتجة لضمان خلوها من أي أسماء أطباء أو مرضى أو مسارات تحتوي على أسرار نظام التشغيل المحلي.
