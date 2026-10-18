# دليل ربط الواجهة ومعالجة حالات الخطأ والتحميل لسجلات البيانات الطبية والتشغيلية
## Dual-Stream Medical Logging: UI Binding, Progress States & Error Handling Guide

---

### الفهرس والمحتويات
1. [نظرة عامة والهدف الهندسي](#1-نظرة-عامة-والهدف-الهندسي)
2. [هيكلية مكتبة العميل (Client SDK Architecture)](#2-هيكلية-مكتبة-العميل-client-sdk-architecture)
3. [مراحل وحالات التحميل (Progress & Loading States)](#3-مراحل-وحالات-التحميل-progress--loading-states)
4. [معالجة الأخطاء وحماية الخصوصية (Zero-PHI Error Handling)](#4-معالجة-الأخطاء-وحماية-الخصوصية-zero-phi-error-handling)
5. [عناصر وتفاعل واجهة المستخدم (UI Console & Components)](#5-عناصر-وتفاعل-واجهة-المستخدم-ui-console--components)
6. [فحص سلسلة ميركل المشفرة (Live Merkle Hash Chain Verification)](#6-فحص-سلسلة-ميركل-المشفرة-live-merkle-hash-chain-verification)
7. [أدلة التحقق والاختبارات (Test Evidence & Verification)](#7-أدلة-التحقق-والاختبارات-test-evidence--verification)

---

### 1. نظرة عامة والهدف الهندسي

في الأنظمة الطبية المتوافقة مع قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 ومعايير HIPAA § 164.312(b)، لا يجوز لواجهة المستخدم عرض أي تفاصيل لأعراض أو تشخيصات أو أرقام قومية داخل رسائل الأخطاء أو واجهات المراقبة التشغيلية العادية، وفي ذات الوقت يجب تمكين مسؤولي حماية البيانات (DPO) والأطباء المصرح لهم من التحقق من سلامة سجل التدقيق الطبي المشفر دون انقطاع.

يقدم هذا المسار (Track 4) تكاملاً هندسياً شاملاً يربط واجهة المستخدم بـ API السجلات ثنائية المسار عبر:
- **SDK عميل متقدم** ([`app/modules/core/clinical-logging-client.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/clinical-logging-client.js)) يدير حالات الطلب، التحقق الرياضي المباشر لسلسلة ميركل، وتعريب رسائل الأخطاء.
- **لوحة تحكم تفاعلية متكاملة** ([`app/index.html`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/index.html) - `#dualStreamLoggingConsoleCard`) توفر مؤشرات حية لعزل المسارات، نسب خلو السجلات من الـ PHI بنسبة 100%، وسلامة سلسلة الكتل.
- **آلية استجابة آمنة للأخطاء الطبية** تستبدل التفاصيل الإكلينيكية الحساسة برموز تتبع مشفرة (`err_sec_...`) مع توفير إحالة فورية لطوارئ الإسعاف المصرية (123) عند الضرورة.

```mermaid
flowchart TD
    UI[لوحة التحكم في واجهة المستخدم] -->|طلب تحديث / فحص| SDK[ClinicalLoggingClient SDK]
    SDK -->|GET /api/compliance/logging/status| API[نقطة نهاية التدقيق والمطابقة]
    API -->|بيانات قياسية مشفرة وخالية من PHI| SDK
    SDK -->|فحص التسلسل الرياضي| Merkle[خوارزمية التحقق من Merkle Chain]
    SDK -->|تحديث الحالة| StateManager[مراحل التحميل: IDLE / FETCHING / VERIFYING]
    StateManager -->|عرض مؤشرات الأمان والقياسات| UI
    
    subgraph ErrorHandling[معالجة الأخطاء وحظر التسريب]
        Err[حدوث خطأ سريري أو شبكي] --> Sanitizer[مُعقم الأخطاء ومولد الرمز المرجعي]
        Sanitizer --> RedactedErr[رمز مرجعي مشفر: err_sec_...]
        RedactedErr --> Localizer[التعريب ورسائل السلامة + طوارئ 123]
        Localizer --> Banner[شريط التنبيه الآمن بالواجهة]
    end
```

---

### 2. هيكلية مكتبة العميل (Client SDK Architecture)

تتمركز وظائف العميل داخل الفئة البرمجية `ClinicalLoggingClient` في الملف [`app/modules/core/clinical-logging-client.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/clinical-logging-client.js)، وتتميز بالخصائص التالية:

#### 1. النمط الفردي وإدارة الحالة الموحدة (Singleton Instance)
يتم توفير نسخة عامة عبر `window.clinicalLoggingClient` وتتيح إمكانية الاشتراك في أحداث تبدل الحالات عبر `onStageChange(listener)`:
```javascript
const client = window.getClinicalLoggingClient();
client.onStageChange((stage, meta) => {
    console.log(`[ClinicalLogging] المرحلة الحالية: ${stage}`, meta);
});
```

#### 2. المراحل التشغيلية الرسمية (`LOGGING_CLIENT_STAGES`)
- `IDLE`: وضع السكون والاستعداد.
- `FETCHING_STATUS`: جلب حالة السجلات ومؤشرات الأداء من الخادم.
- `VERIFYING_CHAIN`: إجراء التحقق الرياضي التشفيري لسلسلة التجزئة للتحقق من عدم حدوث أي تلاعب.
- `ERROR_SIMULATED`: استعراض محاكاة اعتراض وتطهير الأخطاء الطبية لاختبار خط دفاع الواجهة.

---

### 3. مراحل وحالات التحميل (Progress & Loading States)

تم تزويد الواجهة ببانر تفاعلي ذكي لمعالجة حالات التحميل والعمليات غير المتزامنة:
- **العنصر:** `#dualStreamLoggingProgressBanner`
- **نص التقدم:** `#loggingProgressText`
- **مؤشر الدوران البصري:** `#loggingProgressSpinner`

#### سلوك التفاعل أثناء العمليات:
1. عند النقر على **تحديث سجل الامتثال** (`#btnRefreshComplianceLogs`):
   - يتم تفعيل زر التحميل وحجب إعادة النقر المتكرر.
   - يظهر شريط التقدم بنص: *"جارٍ فحص حالة سجلات التشغيل والخزينة الإكلينيكية المشفرة..."*.
   - يتم تحديث بطاقات القياسات فور ورود الاستجابة:
     - إجمالي أحداث التشغيل التقنية (`#metricTotalOpsLogged`).
     - مخالفات الـ PHI المرصودة (صفر دائمًا) (`#metricZeroPhiViolations`).
     - عدد القيود الطبية المشفرة (`#metricEncryptedVaultRecords`).
     - نسبة سلامة سلسلة التجزئة التشفيرية (`#metricLedgerIntegrityPct`).
2. عند النقر على **فحص سلامة السلسلة التشفيرية** (`#btnVerifyLedgerIntegrity`):
   - ينتقل النظام لمرحلة `VERIFYING_CHAIN`.
   - يظهر نص: *"جارٍ التحقق الرياضي من سلسلة ميركل للقيود المشفرة..."*.
   - يتم إبراز شارة النزاهة (`#dualStreamLedgerIntegrityBadge`) باللون الأخضر وتأكيد سلامة 100% من السلسلة.

---

### 4. معالجة الأخطاء وحماية الخصوصية (Zero-PHI Error Handling)

وفقاً لمحددات الأمان الطبية، تم منع خروج أي تفاصيل للأخطاء الداخلية قد تحوي:
- أرقام بطاقات قومية (14 رقماً).
- أرقام هواتف أو وسائل اتصال.
- مؤشرات حيوية (ضغط دم، نبض، سكر، حرارة).
- أعراض أو تشخيصات أو أسماء أدوية وجرعات.

#### جدول تعريب وتطبيع الأخطاء الطبية (`LOGGING_ERROR_MESSAGES_AR`):

| كود الخطأ الداخلي | الرسالة المعربة الآمنة | التوجيه الإكلينيكي وحماية الحياة |
| :--- | :--- | :--- |
| `CHAIN_TAMPER_DETECTED` | تم رصد عدم تطابق في التجزئة التشفيرية لسجل التدقيق الطبي. تم إبلاغ مسؤول حماية البيانات فوراً. | مراجعة فورية من DPO |
| `UNAUTHORIZED_VAULT_ACCESS` | غير مصرح بالوصول إلى خزينة السجلات الطبية المشفرة. تقتصر الصلاحية على مسؤول حماية البيانات. | حظر ومنع وصول غير المصرح لهم |
| `ZERO_PHI_VIOLATION` | تم حظر تسريب بيانات طبية حساسة في سجلات التشغيل العامة وتطهير الحمولة فوراً. | تفعيل الحظر الآلي |
| `VAULT_DECRYPTION_FAILED` | تعذر فك تشفير السجل الطبي لعدم تطابق مفتاح العيادة أو عدم اكتمال البيانات التشفيرية. | عزل المفتاح والتحقق |
| `NETWORK_ERROR` | تعذر الاتصال بخادم التدقيق الطبي. يرجى التحقق من اتصال الشبكة وإعادة المحاولة. | إتاحة إعادة المحاولة |
| `CLINICAL_SIMULATED_EXCEPTION` | تم رصد استثناء سريري تجريبي وتم عزله في الخزينة المشفرة بنجاح مع استبدال تفاصيله برمز تتبع آمن. | اختبار خط الدفاع |

#### عناصر شريط الأخطاء الآمن بالواجهة:
- `#dualStreamLoggingErrorBanner`: الحاوية الرئيسية للتنبيه مع فئة اللون الأحمر التحذيري.
- `#dualStreamLoggingErrorCode`: عرض كود الخطأ المعياري دون تفاصيل داخلية.
- `#dualStreamLoggingErrorMessage`: الرسالة المعربة للمستخدم.
- `#dualStreamLoggingIncidentRef`: الرمز المرجعي الآمن للمتابعة مع الدعم الفني (مثال: `err_sec_1a2b3c4d5e`).
- `#dualStreamLoggingErrorHotline`: رابط الاتصال السريع المباشر بـ **طوارئ الإسعاف المصرية (123)** إذا كانت الحالة حرجة.
- `#btnDismissLoggingError`: زر إغلاق التنبيه والعودة للوضع الطبيعي.

---

### 5. عناصر وتفاعل واجهة المستخدم (UI Console & Components)

تم تثبيت كافة العناصر التشغيلية داخل ملف [`app/index.html`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/index.html) وضمان مطابقتها لأعلى معايير الوصولية والتصميم الطبي:

#### 1. شارات الامتثال والتحصين (Compliance Badges)
- `#zeroPhiEnforcementBadge`: تأكيد الحظر الصارم لأي PHI في السجلات النصية.
- `#dualStreamLedgerIntegrityBadge`: شارة النزاهة التشفيرية لسلسلة ميركل (Cryptographic Merkle Chain Integrity).
- `#cryptoVaultKeyBadge`: حالة مفاتيح التشفير ومستوى العزل لكل عيادة عبر HKDF ومفتاح Master v1/v2.
- `#streamIsolationBadge`: شارة العزل التام بين تيار التشغيل التقني وتيار الخزينة الطبية.

#### 2. لوحة التحكم والأزرار التفاعلية (Action Triggers)
- `#btnRefreshComplianceLogs`: استعلام فوري عن مؤشرات الخادم وتحديث شاشات المراقبة.
- `#btnSimulateSanitizedError`: تشغيل سيناريو محاكاة لخطأ سريري حرج والتحقق من تجريده فوراً من الأعراض والأرقام القومية.
- `#btnInspectAuditVaultLedger`: فتح نافذة استعراض قيود الخزينة الطبية المشفرة للمسؤولين.
- `#btnVerifyLedgerIntegrity`: فحص رياضي فوري لكافة السجلات المشفرة وإثبات عدم التلاعب.

---

### 6. فحص سلسلة ميركل المشفرة (Live Merkle Hash Chain Verification)

تتيح مكتبة العميل فحص سلامة السلسلة مباشرة في المتصفح أو عبر استدعاء الخادم:

```javascript
// استدعاء فحص السلامة المباشر من خلال الواجهة
window.inspectClinicalAuditVault();
```

يتم التأكد من تحقيق المعادلة التشفيرية لكل سجل $R_i$:
$$H(R_i) = \text{SHA-256}(H(R_{i-1}) \parallel \text{AES-256-GCM}(\text{Data}) \parallel \text{IV} \parallel \text{Tag} \parallel \text{Timestamp} \parallel \text{ActorSignature})$$

إذا حاول أي طرف تعديل حرف واحد داخل السجل المشفر أو تزوير التوقيع الرقمي للممارس الصحي، تفشل المعادلة فوراً، ويتم إطلاق إنذار `CHAIN_TAMPER_DETECTED` مع إبلاغ مسؤول حماية البيانات في المركز الطبي.

---

### 7. أدلة التحقق والاختبارات (Test Evidence & Verification)

تم إعداد مجموعة اختبارات شاملة في [`tests/dual_stream_medical_logging_ui_binding_and_error_handling.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/dual_stream_medical_logging_ui_binding_and_error_handling.test.js) حققت نسبة نجاح **100%** عبر 7 اختبارات تفصيلية:

```text
✔ UI Binding: HTML structure contains all required dual-stream logging console elements (3.6ms)
✔ Client SDK: Stage transitions and stage listener notifications (0.2ms)
✔ Client SDK: Error normalization and Arabic localized error mapping (0.1ms)
✔ Client SDK: Error simulation produces secure incident ref and strips clinical PHI (0.4ms)
✔ Client SDK: formatAuditEntryArabic localizes action types properly (9.0ms)
✔ UI Integration: Mock HTTP Server verifies fetchComplianceStatus and live verification (53.6ms)
✔ UI Controller: app/app.js exposes required clinical logging operations on window (6.2ms)

Tests: 7 passed, 7 total
Time:  180ms
```

كما تؤكد نتائج تشغيل جميع حزم الاختبارات الطبية والتقنية (30 اختباراً خاصاً بالسجلات ثنائية المسار + 36 اختباراً لمنظومة المنصة) خلو النظام التام من أي أعطال تراجعية.
