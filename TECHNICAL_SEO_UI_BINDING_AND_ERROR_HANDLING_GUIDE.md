# دليل ربط الواجهة بالـ API ومعالجة حالات الخطأ والتحميل للسيو التقني
**Technical SEO UI-to-API Binding, Error Handling & Loading States Guide — Health Vibe AI Egypt**

---

## 1. النطاق والأهداف الهندسية (Scope & Objectives)

يوثق هذا الدليل المعمارية التفاعلية لربط واجهات المستخدم العامة بالواجهات البرمجية (API)، وإدارة حالات التحميل (Loading States)، والمعالجة المتقدمة لحالات الخطأ (Error Handling)، والتدهور الرشيق في حالة انقطاع الاتصال (Graceful Offline Degradation).

### المبادئ الهندسية الأساسية:
1. **المزامنة غير المحجوبة لوسوم الميتاداتا (Non-Blocking SEO Sync):** جلب الميتاداتا المحدثة والبيانات المنظمة من الخادم دون تأخير عرض الصفحة للمستخدم أو لزواحف البحث.
2. **إدارة واضحة لحالات التحميل (Deterministic Loading States):** تفعيل وسوم التحميل (`data-seo-loading="true"`, `aria-busy="true"`) ومؤشرات التقدم المرئية.
3. **معالجة الأخطاء القوية والمرونة عند انقطاع الإنترنت (Fault-Tolerant Offline Fallback):** عند حدوث أخطاء شبكية أو استجابات 5xx، يتم التراجع فوراً وبسلاسة إلى التكوين المحلي الثابت لضمان بقاء السيو متوافقاً بنسبة 100%.
4. **حماية نماذج التقاط العملاء من السبام وتأكيد الهواتف المصرية:** التحقق الصارم من صحة أرقام الهواتف المصرية (010/011/012/015 أو خطوط أرضية بكود المحافظة) ومكافحة البوتات عبر مصائد العسل (Honeypot) ومحددات معدل الطلبات (Rate Limiting).

---

## 2. معمارية تدفق البيانات (Data Flow Architecture)

```mermaid
sequenceDiagram
    autonumber
    actor User as زائر / طبيب مصري
    participant UI as الواجهة (clinics.html / app)
    participant SEO as محرك السيو (seo-optimizer.js)
    participant Edge as خادم Express / Edge Cache
    participant DB as Firestore (clinic_leads)

    Note over UI,SEO: مرحلة مزامنة السيو عند تحميل الصفحة
    SEO->>Edge: GET /api/public/seo-metadata?page=clinics&lang=ar
    activate Edge
    Edge-->>SEO: 200 OK (Metadata + Edge Cache-Control)
    deactivate Edge
    SEO->>UI: تحديث <title>, OpenGraph, و Schema.org في DOM

    Note over User,UI: مرحلة إرسال طلب العرض التجريبي للعيادة
    User->>UI: إدخال بيانات العيادة والنقر على "إرسال الطلب"
    UI->>UI: التحقق المحلي من الهاتف المصري + تفعيل aria-busy="true"
    UI->>Edge: POST /api/clinics/demo-request
    activate Edge
    alt بيانات صحيحة وغير محظورة
        Edge->>DB: حفظ الطلب برقم LEAD-EG-XXXX
        Edge-->>UI: 201 Created (leadId, message)
        UI->>UI: إخفاء النموذج وعرض #leadSuccessAlert
    else هاتف خاطئ أو حقول مفقودة
        Edge-->>UI: 400 Bad Request (INVALID_PHONE)
        UI->>UI: عرض #leadErrorAlert مع رسالة توضيحية بالعربية
    else انقطاع الاتصال بالإنترنت
        UI->>UI: حفظ الطلب محلياً في localStorage (offline queue)
        UI->>UI: إشعار المستخدم بنجاح الحفظ المحلي والمزامنة لاحقاً
    end
    deactivate Edge
```

---

## 3. الواجهات البرمجية المنفذة في خادم Express

### 3.1. نقطة استعلام الميتاداتا العامة `GET /api/public/seo-metadata`
- **المسار:** `/api/public/seo-metadata?page=home|app|clinics&lang=ar|en`
- **الترويسات:**
  - `Cache-Control: public, max-age=300, stale-while-revalidate=600`
  - `X-Content-Type-Options: nosniff`
- **حماية المعدل:** خاضع لـ `publicSeoLimiter` (120 req/min).
- **نموذج الاستجابة الناجحة (200 OK):**
```json
{
  "success": true,
  "pageKey": "clinics",
  "lang": "ar",
  "metadata": {
    "title": "Health Vibe AI للعيادات والمراكز الطبية في مصر | نظام إدارة الفرز التنفسي والمواعيد الذكي",
    "description": "المنظومة الأولى للعيادات ومراكز الصدرية في مصر: فرز استباقي مدعوم بالذكاء الاصطناعي...",
    "canonical": "https://healthvibe.ai/app/clinics.html",
    "locale": "ar_EG",
    "geo": {
      "region": "EG-C",
      "placename": "Cairo, Egypt",
      "position": "30.0444;31.2357",
      "icbm": "30.0444, 31.2357"
    }
  }
}
```

### 3.2. نقطة تسجيل العيادات وطلب العروض `POST /api/clinics/demo-request`
- **المسار الأساسي:** `/api/clinics/demo-request` (الاسم البديل: `/api/public/clinic-leads`).
- **حماية المعدل:** خاضع لـ `publicFormLimiter` (5 طلبات لكل 15 دقيقة لكل IP) لمنع الإغراق.
- **التحقق من صحة المدخلات:**
  - مصيدة البوتات: حقول `website` و `hp_field`.
  - اسم العيادة والمسؤول: سلاسل نصية بطول 2..100 حرف.
  - البريد الإلكتروني: صيغة بريد مهني صحيحة.
  - الهاتف: فحص التعبير النمطي المصري `^(?:\+?20|0)?1[0125]\d{8}$` أو الخطوط الأرضية.
- **نموذج الاستجابة الناجحة (201 Created):**
```json
{
  "success": true,
  "leadId": "LEAD-EG-MVCU8SO1-KTGJ",
  "packageType": "pilot",
  "isPilot": true,
  "leadDetails": {
    "clinicName": "مركز القاهرة التخصصي لأمراض الصدر والحساسية",
    "contactName": "د. عاصم الجندي",
    "packageType": "pilot",
    "city": "القاهرة"
  },
  "message": "تم استلام طلبك بنجاح! سيتم التواصل معك لتفعيل باقة التجربة السريرية المجانية."
}
```
- **استجابة الخطأ في التحقق (400 Bad Request):**
```json
{
  "success": false,
  "error": "INVALID_PHONE",
  "message": "A valid Egyptian WhatsApp/phone number is required (010/011/012/015 or landline)."
}
```

---

## 4. المكونات البرمجية العميلة وتجربة المستخدم

### 4.1. محرك المزامنة في [seo-optimizer.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/seo-optimizer.js)
توفر الدالة `fetchServerSeoMetadata(pageKey, lang, options)` مرونة متكاملة:
- تفعيل مؤشر `data-seo-loading="true"` في وسم `<html>`.
- دعم مهلة قصوى (Timeout) عبر `AbortController` (الافتراضي: 3500 مللي ثانية).
- عند نجاح الاتصال: تطبيق وسوم السيو والبيانات المنظمة المعتمدة من الخادم.
- عند فشل الاتصال (Timeout أو 500 أو انقطاع النت): تطبيق السيو المحلي الثابت تلقائياً دون رفع استثناءات أو كسر الصفحة للمستخدم (`source: 'offline_fallback'`).
- إزالة مؤشر التحميل فور الانتهاء.

### 4.2. نموذج العيادات في [app/clinics.html](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/clinics.html)
- **مؤشر التحميل:** تعطيل زر الإرسال وتفعيل `aria-busy="true"` وتغيير النص إلى `جارٍ إرسال الطلب...`.
- **صندوق الخطأ `#leadErrorAlert`:** يظهر عند رفض الطلب مع توضيح السبب بالعربية، ويوفر زر `إعادة المحاولة` عبر دالة `retryClinicLeadSubmit()`.
- **طابور عدم الاتصال (Offline Queue):** عند انقطاع الإنترنت (`!navigator.onLine`)، يتم تخزين الطلب في `localStorage` تحت المفتاح `hv_offline_clinic_leads` مع إنشاء مرجع `OFFLINE-XXXX` وطمأنة المستخدم بأنه ستتم المزامنة فور عودة الاتصال.

---

## 5. نتائج تشغيل اختبارات الربط ومعالجة الأخطاء

تم إنشاء وتشغيل جناح الاختبارات المخصص [tests/technical_seo_ui_binding_and_error_handling.test.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/technical_seo_ui_binding_and_error_handling.test.js):

```bash
npm run test:seo-ui-binding
```
```text
=================================================================================
⚡ HEALTH VIBE AI: TECHNICAL SEO UI-TO-API BINDING & ERROR HANDLING TEST SUITE
   Server Metadata Sync, Lead Capture Validation, Loading States & Offline Fallback
=================================================================================

▶ TEST 1: Server API GET /api/public/seo-metadata Endpoint
  ✓ GET /api/public/seo-metadata returns verified Egyptian metadata with Edge Caching headers.

▶ TEST 2: Server API POST /api/clinics/demo-request Validation
  ✓ POST /api/clinics/demo-request enforces strict validation on Egyptian phone numbers and emails.

▶ TEST 3: Client fetchServerSeoMetadata() Loading States & DOM Updates
  ✓ Client fetchServerSeoMetadata toggles loading states and updates DOM correctly.

▶ TEST 4: Client fetchServerSeoMetadata() Offline / 500 Error Fallback
  ✓ Graceful degradation confirmed: Network errors trigger transparent fallback without breaking page.

▶ TEST 5: app/clinics.html UI Binding, Error Alert & Retry Mechanism
  ✓ app/clinics.html verified: Error alert, retry helper, aria-busy state, and offline queuing ready.

▶ TEST 6: Rate Limiter on Public Clinic Lead Submissions
  ✓ Anti-abuse rate limiter successfully triggers HTTP 429 on spam attempts.

=================================================================================
🎉 ALL TECHNICAL SEO UI-TO-API BINDING & ERROR HANDLING TESTS PASSED (100%)
=================================================================================
```

---

## 6. مراجع الملفات وروابط الأكواد (Code References)

- وحدة السيو والمزامنة: [seo-optimizer.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/seo-optimizer.js)
- خادم المنظومة ونقاط واجهات البرمجة: [server.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/server.js)
- واجهة العيادات ونموذج التسجيل التفاعلي: [app/clinics.html](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/clinics.html)
- جناح اختبارات الربط ومعالجة الأخطاء: [technical_seo_ui_binding_and_error_handling.test.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/technical_seo_ui_binding_and_error_handling.test.js)
- جناح الاختبارات التراجعية والتكاملية: [technical_seo_regression_and_integration.test.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/technical_seo_regression_and_integration.test.js)
- جناح اختبارات الأمان والعزل: [technical_seo_security_and_isolation.test.js](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/technical_seo_security_and_isolation.test.js)
- ملف الحزم والأوامر البرمجية: [package.json](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/package.json)
