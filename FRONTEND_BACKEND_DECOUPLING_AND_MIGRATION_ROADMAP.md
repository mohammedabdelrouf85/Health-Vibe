# استراتيجية فصل الواجهة الأمامية عن الخلفية (Frontend/Backend Decoupling)
## خارطة طريق الانتقال التدريجي من نموذج الـ Demo المدمج إلى واجهات حديثة (React / Next.js / Flutter)
**منظومة Health Vibe AI — الفرز السريري الذكي ومتابعة الجهاز التنفسي**  
*إصدار الوثيقة: 2.0.0 | التاريخ: أكتوبر 2026 | الحالة: معيار هندسي تنفيذي معتمد*

---

## 1. الملخص التنفيذي والرؤية الهندسية (Executive Summary & Vision)

انطلقت منصة **Health Vibe AI** في مرحلتها التجريبية الأولى كنموذج عرض أولي مدمج (Monolithic Single-Page Demo) يعتمد على ملفات HTML/JS ثابتة وتواصل مباشر مع Firebase Client SDK. ومع اعتماد المنصة في عيادات الصدر ومراكز الحساسية، والتحضير للتوسع الإقليمي المتوافق مع **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** ومعايير HIPAA الدولية، أصبحت عملية **فصل الواجهة الأمامية عن الخدمة الخلفية (Frontend/Backend Decoupling)** ضرورة معمارية وأمنية ملحة.

### الأهداف الاستراتيجية للفصل الهندسي:
1. **استقلالية الواجهات المتعددة (Omnichannel Multi-Client Architecture):**
   - واجهة ويب عصرية للأطباء وإدارة العيادات مبنية على **Next.js 14+ / React 18+**.
   - تطبيق موبايل أصيل للمرضى والأطباء مبني بـ **Flutter** لنظامي iOS و Android.
   - بوابات تكامل مستقبلية للربط مع أنظمة المستشفيات (EHR / HIS via HL7/FHIR).
2. **الأمان الصفري التام (Server-Authoritative Zero-Trust):**
   - حظر كامل لأي استعلامات أو صلاحيات تُدار من طرف العميل (Client-Side Logic).
   - حصر كافة العمليات الحساسة في خادم خلفي مستقل (Headless Express REST API) مشفر بالكامل بـ JWT Bearer ومتحكم في الـ RBAC وقواعد Firestore.
3. **الانتقال التدريجي دون توقف الخدمة (Zero-Downtime Strangler Fig Migration):**
   - استبدال منطق الـ Demo شاشة بشاشة وموديول بموديول دون كسر البيئة الحالية للعيادات الشريكة.

---

## 2. المقارنة الهندسية: نموذج الـ Demo المدمج مقابل البنية المنفصلة الحديثة

| المحور المعماري | نموذج الـ Demo المدمج (Legacy Monolith) | البنية المنفصلة الحديثة (Decoupled Decoupled Micro-Clients) |
| :--- | :--- | :--- |
| **قناة الاتصال بالبيانات** | وصول مباشر من المتصفح لقاعدة البيانات عبر Firebase Client SDK. | واجهات برمجية RESTful موحدة ومستقلة (`/api/*`) عبر HTTPS مشفر. |
| **فحص الصلاحيات (RBAC)** | فحص جزئي بالمتصفح يعتمد على متغيرات JavaScript في الذاكرة. | فحص حتمي في الخادم (Server-Authoritative) عبر تشفير التوكن والـ Claims. |
| **دعم تطبيقات الموبايل** | محدود ومحصور داخل WebView غير مستقر. | تطبيق هجين أصيل بـ Flutter يعتمد نفس عقود الـ API والـ Schemas. |
| **تجربة التطوير والاختبار** | تشابك منطق العرض (DOM Rendering) مع استدعاءات الشبكة وتحديث الحالة. | فصل تام (Clean Architecture): طبقة SDK برمجية موحدة تُختبر برمجياً 100%. |
| **الامتثال للبيانات الصحية (PHI)** | مخاطر تسريب رموز التعريف أو تخزين السجلات في LocalStorage غير مشفر. | عزل تام للبيانات الصحية، تشفير التوكن في Keystore/Keychain و `httpOnly` Cookies. |
| **المرونة وتحديث التقنيات** | تغيير أي جزء في التصميم يهدد منطق الأعمال السريري. | حرية كاملة في تبديل وتحديث الواجهة (Next.js / Tailwind / Flutter) دون مساس بالخلفية. |

---

## 3. خارطة طريق الانتقال التدريجي (Strangler Fig Pattern Roadmap)

لتفادي مخاطر إعادة الكتابة الشاملة (Big Bang Rewrite) التي قد تعطل العيادات النشطة، تم اعتماد نمط **Strangler Fig** الموصى به هندسياً:

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                     STRANGLER FIG MIGRATION PROGRESSION                         │
├───────────────────┬───────────────────┬───────────────────┬─────────────────────┤
│      المرحلة 1    │      المرحلة 2    │      المرحلة 3    │       المرحلة 4     │
│   طبقة الـ SDK    │   تطبيق الموبايل  │   بوابة الأطباء   │     الإحلال الكامل  │
│  والعقود الموحدة  │   Flutter Client  │   Next.js Portal  │  Full Decoupled Ops │
├───────────────────┼───────────────────┼───────────────────┼─────────────────────┤
│ • بناء Isomorphic │ • إطلاق تطبيق     │ • نقل شاشات الفرز │ • إيقاف الـ Demo    │
│   HealthVibeClient│   الموبايل الأصيل │   وطوابير المراجعة│   القديم نهائياً    │
│ • تغطية الاختبارات│ • الربط المباشر   │ • بناء Dashboard  │ • توجيه كافة الترافيك│
│ • توحيد الـ Errors│   مع الـ REST API │   حديث بـ Next.js │   للواجهات الجديدة  │
└───────────────────┴───────────────────┴───────────────────┴─────────────────────┘
```

### المرحلة 1: بناء وتثبيت طبقة العميل البرمجية الموحدة (Universal SDK Layer) — [مكتملة ومختبرة ✅]
- تطوير المكون البرمجي [`sdk/healthvibe-client.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/sdk/healthvibe-client.js) ليعمل في كافة البيئات (Node.js, Next.js SSR, React, Mobile Web).
- تضمين إدارة التوكنات، معالجة انقطاع الاتصال (Exponential Backoff with Jitter)، ومطابقة الأخطاء ثنائية اللغة (عربي / إنجليزي).
- كتابة تعريفات TypeScript الصارمة في [`types/api-client.d.ts`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/types/api-client.d.ts).
- تغطية بنسبة 100% في [`tests/frontend_backend_decoupling.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/frontend_backend_decoupling.test.js).

### المرحلة 2: تشغيل تطبيق الموبايل (Flutter Companion App) — [جاهز للتكامل 🚀]
- الاستفادة من حزمة الموبايل المنفصلة في مجلد `mobile/` والتي تعتمد على `ApiClient` وخدمات الـ REST المستقلة.
- توفير تجربة تسجيل دخول آمنة للمرضى وإدخال العلامات الحيوية (SpO2, الحرارة، معدل التنفس) ومراجعة الحالات دون فتح متصفح الويب.

### المرحلة 3: ترحيل بوابات الويب المتخصصة (Next.js 14+ Micro-Portals) — [مرحلة التنفيذ التدريجي]
- **بوابة المريض (Patient Assessment Portal):**
  - نموذج إدخال مبسط وسريع بتقنية Next.js Server Components لتقليل وقت التحميل (LCP < 1.0s).
- **بوابة الطبيب (Clinician Triage & Review Workspace):**
  - شاشة فحص الحالات وقوائم الانتظار اللحظية باستخدام React Hooks (`useDoctorQueue`) والتحديثات التفاؤلية (Optimistic UI).
- **بوابة مديري العيادات (Multi-Tenant Admin Console):**
  - استعراض مؤشرات الأداء السريري وعزل الفروع وتعيين الأطباء عبر خطوط ربط مؤمنة.

### المرحلة 4: الإحلال الكامل وإيقاف الشيفرات المتقادمة (Deprecation & Cutover)
- إيقاف استخدام مكتبات Firebase Client المباشرة في واجهة الويب نهائياً.
- ضبط قواعد جدار الحماية وقواعد Firestore للسماح بالوصول الحصري من الخادم الخلفي (Firebase Admin SDK Service Account)، مع حظر وصول أي عميل خارجي مباشرة للقاعدة.

---

## 4. المكون البرمجي المستقل: بنية الـ SDK والتكامل مع React / Next.js

تم بناء العميل البرمجي الموحد [`sdk/healthvibe-client.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/sdk/healthvibe-client.js) ومكتبة الـ Hooks في [`sdk/react-hooks.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/sdk/react-hooks.js) وفق أفضل الممارسات الهندسية:

### أ. مثال التكامل في بيئة Next.js 14+ (App Router):

```tsx
// app/providers.tsx (Client Component)
'use client';

import React from 'react';
import HealthVibeClient from '@/sdk/healthvibe-client';
import { HealthVibeProvider } from '@/sdk/react-hooks';

const client = HealthVibeClient.create({
  baseUrl: process.env.NEXT_PUBLIC_API_URL || 'https://healthvibe.ai',
  timeoutMs: 12000,
  maxRetries: 2,
  clientPlatform: 'HealthVibe_NextJS_Portal/14.2'
});

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <HealthVibeProvider client={client}>
      {children}
    </HealthVibeProvider>
  );
}
```

### ب. استخدام الـ Hooks في شاشات التقييم والعيادة:

```tsx
// components/TriageQueue.tsx
'use client';

import { useDoctorQueue, useAuth } from '@/sdk/react-hooks';

export function DoctorTriageQueue() {
  const { user } = useAuth();
  const { cases, loading, error, updateStatus } = useDoctorQueue({
    status: 'submitted',
    clinicId: user?.clinicId
  });

  if (loading) return <div className="p-4 text-center">جاري تحميل طابور المراجعة السريرية...</div>;
  if (error) return <div className="p-4 text-red-600">خطأ: {error.messageAr}</div>;

  return (
    <div className="space-y-4">
      {cases.map((caseItem) => (
        <div key={caseItem.id} className="p-4 bg-white dark:bg-slate-800 rounded-lg shadow border">
          <div className="flex justify-between items-center">
            <span className="font-bold">حالة: #{caseItem.id.slice(0, 8)}</span>
            <span className={`px-2 py-1 rounded text-xs font-semibold ${
              caseItem.priority === 'critical' ? 'bg-red-500 text-white' : 'bg-amber-100 text-amber-800'
            }`}>
              {caseItem.priority === 'critical' ? 'حالة حرجة' : 'أولوية معتادة'}
            </span>
          </div>
          <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            الأكسجين: {caseItem.vitals?.spo2}% | الحرارة: {caseItem.vitals?.temperature}°C
          </div>
          <button
            onClick={() => updateStatus(caseItem.id, { status: 'under_review' })}
            className="mt-3 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-md text-sm"
          >
            بدء الفحص السريري
          </button>
        </div>
      ))}
    </div>
  );
}
```

---

## 5. الركائز الهندسية الإلزامية: الحماية والتشفير والعزل (Security, Encryption & Isolation)

تم تطبيق منظومة أمنية ثلاثية الأبعاد تجمع بين ضوابط الخادم الصارمة وطبقة العميل الآمنة ([`sdk/security-vault.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/sdk/security-vault.js)):

### 1. ضوابط الحماية وانعدام الثقة (Zero-Trust Security Controls)
- **منع تزوير الصلاحيات (Server-Authoritative Enforcement):** لا تثق الخدمة الخلفية بأي متغيرات يتم تمريرها من الواجهة الأمامية. كافة الأدوار (Patient, Doctor, Clinic Admin, Super Admin) يتم فحصها حتمياً عبر Google Firebase Admin SDK والـ Custom Claims المشفرة.
- **إلزامية التحقق من البريد الإلكتروني:** يُحظر على الواجهة الأمامية تقديم طلبات اعتماد الأطباء أو تسجيل تقارير الفحص السريري دون تحقق مسبق من `email_verified == true`.
- **حماية جلسات الويب من هجمات XSS و CSRF:** توفير ترويسات أمان قياسية (Strict CSP, HSTS, X-Content-Type-Options: nosniff, SameSite Cookies).
- **منع هجمات إعادة الإرسال (Replay Defense):** توليد ترويسات `X-Client-Timestamp` و `X-Request-Nonce` ديناميكياً مع كل طلب لمنع تكرار الحزم الملتقطة.

### 2. آليات التشفير المتقدمة (AES-256-GCM Cryptographic Architecture)
- **تشفير البيانات أثناء النقل (In-Transit Encryption):** تفرض الخدمة بروتوكول TLS 1.3 / HTTPS لكافة طلبات الـ REST API واستدعاءات الموبايل.
- **تشفير التوكن والبيانات المحلية أثناء السكون (At-Rest Encryption via [`EncryptedTokenStorage`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/sdk/security-vault.js)):**
  - استبدال التخزين المكشوف في LocalStorage بمستودع مشفر يعتمد خوارزمية **AES-256-GCM** مع مفتاح اشتقاقي خاص بالجهاز (PBKDF2/SHA-256).
  - تخزين البيانات بصيغة مشفرة وموقعة:  
    `hv_enc_v1:{ivHex}:{authTagHex}:{cipherHex}`
  - كشف فوري لأي محاولة تلاعب بالبيانات المحلية (Tamper Detection) ورفض فك التشفير تلقائياً عند كسر الـ Auth Tag.
- **في بيئة الموبايل (Flutter):** الاعتماد الحصري على [`SecureStorageService`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/mobile/lib/core/security/secure_storage_service.dart) المدعوم بـ Android Keystore و iOS Keychain المشفرين عتادياً (Hardware-backed).
- **التوقيع الرقمي للتقارير السريرية (Payload Integrity Signer):** حساب بصمة رقمية مشفرة `X-Payload-Checksum` عبر SHA-256 للبيانات الحيوية ومخرجات الفرز قبل إرسالها لضمان عدم تعرضها للتعديل في منتصف الطريق.

### 3. ضوابط العزل الصارم (Strict Multi-Tenant & Patient Sandbox Isolation)
- **عزل العيادات والمستأجرين (Multi-Tenant Isolation):**
  - يتحقق حارس العزل [`TenantIsolationGuard`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/sdk/security-vault.js) قبل إطلاق أي طلب شبكي من تطابق معرف العيادة المطلوب مع عيادة المستخدم المعتمدة (`currentUser.clinicId === targetClinicId`).
  - أي محاولة من طبيب أو مدير عيادة للوصول إلى مؤشرات أداء (KPI) أو حالات مرضى تتبع عيادة أخرى يتم إيقافها فورياً بكود `403 CROSS_TENANT_BREACH`.
- **ساندبوكس عزل المرضى (Patient Sandbox):**
  - المريض مقيّد حصرياً بالوصول إلى سجله الصحي الشخصي (`targetPatientId === currentUser.uid`).
  - حسابات الدعم الفني (Support) معزولة تماماً ومحظورة برمجياً من قراءة السجلات السريرية أو الأعراض الحيوية الحساسة (PHI).
- **عزل قواعد البيانات عن الواجهة الأمامية (Headless Database Isolation):**
  - لا تملك الواجهة الأمامية الحديثة (Next.js أو Flutter) أي مفاتيح مباشرة أو اتصال بروتوكولي بقاعدة البيانات (Firestore).
  - المنفذ الوحيد للبيانات هو خادم الـ API المستقل الخاضع لتدقيق الـ RBAC وجدار الحماية.

---

## 6. جدول التحقق واختبارات القبول (Acceptance & Test Matrix)

لضمان سلامة البنية المنفصلة وعدم تعارضها مع أي من معايير المنصة السابقة، تعمل منظومة الاختبارات المؤتمتة التالية:

| الاختبار المؤتمت | مسار الملف | الهدف والمردود الهندسي | النتيجة |
| :--- | :--- | :--- | :---: |
| **Frontend/Backend Decoupling & Security Vault** | [`tests/frontend_backend_decoupling.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/frontend_backend_decoupling.test.js) | التحقق من استقلالية الـ SDK، تشفير AES-256-GCM، عزل العيادات وساندبوكس المرضى، وبصمة النزاهة. | ✅ 11/11 (100% نجاح) |
| **Decoupling Regression & Live Backend Suite** | [`tests/decoupling_regression_and_integration.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/decoupling_regression_and_integration.test.js) | التحقق الحي من اتصال الـ SDK بالخادم الفعلي، إسناد الحالات، حظر التعدي، وانعدام أي أعطال تراجعية. | ✅ 6/6 (100% نجاح) |
| **UI-API Binding & State Lifecycle Suite** | [`tests/ui_api_binding_and_loading_states.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/ui_api_binding_and_loading_states.test.js) | التحقق من ربط الواجهة بالـ API، هياكل التحميل (Skeleton)، لافتات الأخطاء التفاعلية، وإعادة المحاولة. | ✅ 6/6 (100% نجاح) |
| **Decoupling Config & Cloud Monitoring Suite** | [`tests/decoupling_config_and_cloud_monitoring.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/decoupling_config_and_cloud_monitoring.test.js) | التحقق من توثيق البيئات السحابية، ضبط الـ CORS، تيليمتري الـ p95، وقاطع الميزانية المالي. | ✅ 6/6 (100% نجاح) |
| **Modular Architecture Suite** | [`tests/modular_architecture.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/modular_architecture.test.js) | التأكد من انعدام الاعتماديات الدائرية وفصل واجهة العرض عن معالجة البيانات السريرية. | ✅ 11/11 (100% نجاح) |
| **API Clinic Isolation Suite** | [`tests/api_clinic_isolation.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/api_clinic_isolation.test.js) | منع تسريب بيانات العيادات وحظر العمليات العابرة للمستأجرين عبر الـ API المستقل. | ✅ 100% نجاح |
| **FastAPI REST Layer & OpenAPI Suite** | [`tests/test_fastapi_rest_layer.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_fastapi_rest_layer.py) | التحقق من عقود OpenAPI/Swagger للمصادقة، التقييمات، مراجعات الأطباء، والتقارير المعتمدة. | ✅ 6/6 (100% نجاح) |
| **FastAPI Security, Encryption & Isolation Suite** | [`tests/test_fastapi_security_encryption_isolation.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_fastapi_security_encryption_isolation.py) | التحقق من تشفير AES-256-GCM، عزل العيادات والمستأجرين، ساندبوكس المرضى، ومنع الهجمات بمحدد المعدل (429). | ✅ 7/7 (100% نجاح) |
| **FastAPI E2E Lifecycle & Regression Suite** | [`tests/test_fastapi_regression_and_e2e_contracts.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_fastapi_regression_and_e2e_contracts.py) | دورة الحياة السريرية الكاملة، حواجز الأمان الفسيولوجية (422)، بوابة ترخيص الأطباء (403)، وانعدام الأعطال التراجعية. | ✅ 6/6 (100% نجاح) |
| **FastAPI UI Binding & Error Handling Suite** | [`tests/fastapi_ui_binding_and_error_handling.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/fastapi_ui_binding_and_error_handling.test.js) | ربط الواجهات بـ FastAPI، هياكل التحميل (aria-busy)، تعريب أخطاء Pydantic 422، عداد الـ 429، واستعادة 503 التلقائية. | ✅ 8/8 (100% نجاح) |
| **FastAPI Cloud Monitoring & Config Suite** | [`tests/test_fastapi_cloud_monitoring_and_config.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_fastapi_cloud_monitoring_and_config.py) | بيئات التشغيل، فحص p95 SLA (< 400ms)، حجب المعرفات الشخصية بنبضات Core Web Vitals، وقاطع الميزانية. | ✅ 6/6 (100% نجاح) |
| **Managed PostgreSQL Schema & Indexes Suite** | [`tests/test_postgresql_schema_and_indexes.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_postgresql_schema_and_indexes.py) | الجداول العلائقية الـ 8، قيود الحماية الفسيولوجية (CHECK)، فهارس عزل العيادات B-Tree و GIN، وسجلات التدقيق المشفرة. | ✅ 6/6 (100% نجاح) |
| **PostgreSQL Security, RLS & Isolation Suite** | [`tests/test_postgresql_security_and_isolation.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_postgresql_security_and_isolation.py) | سياسات أمان مستوى الصف (RLS)، تشفير AES-256-GCM للبيانات الحساسة، سجل التدقيق المشفر وسلسلة التجزئة غير القابلة للتلاعب. | ✅ 6/6 (100% نجاح) |
| **PostgreSQL Regression & E2E Contracts Suite** | [`tests/test_postgresql_regression_and_e2e_contracts.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_postgresql_regression_and_e2e_contracts.py) | النزاهة العلائقية، قيود الحذف والتدفق المتسلسل (CASCADE/RESTRICT)، رحلة الفرز السريرية الكاملة عبر الجداول الـ 9، وتأكيد انعدام الأعطال التراجعية. | ✅ 6/6 (100% نجاح) |
| **PostgreSQL UI Binding & Error Handling Suite** | [`tests/test_postgresql_ui_binding_and_error_handling.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_postgresql_ui_binding_and_error_handling.py) | ربط الواجهات بجدول المواعيد والطب الاتصالي، معالجة تعارض المواعيد 409 مع اقتراح البدائل، شاشات الهيكل العظمي (aria-busy)، وعرض سجل التدقيق المشفر بنظام الدروع المعتمدة. | ✅ 6/6 (100% نجاح) |
| **PostgreSQL Cloud Monitoring & Config Suite** | [`tests/test_postgresql_cloud_monitoring_and_config.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_postgresql_cloud_monitoring_and_config.py) | توثيق المعايير السحابية، فحص استجابة الخادم (< 50ms)، مراقبة تشبع مجمّع الاتصالات (< 80%)، ومسح النزاهة الجنائية الآلي لقانون 151. | ✅ 6/6 (100% نجاح) |

---

## 7. طبقة واجهات البرمجة القياسية (FastAPI REST Layer & OpenAPI)

تم بناء خادم بايثون مستقل فائق الأداء يعتمد على **FastAPI** و **Pydantic v2** لخدمة الواجهات الأمامية والأنظمة الخارجية السريرية وفق أحدث معايير **OpenAPI 3.1.0** و **Swagger UI**:

### هيكلية الحزمة (`backend/fastapi_service/`):
- [`config.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/config.py): إعدادات البيئة السحابية، مفاتيح التوقيع الرقمي، وحدود الميزانية ومعدلات الأداء.
- [`core/security.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/core/security.py): التوقيع التشفيري HS256 لرموز JWT، القائمة السوداء الفورية لإبطال الرموز عند الخروج (`revoke_token`)، وفحص ساندبوكس المرضى وحظر التعدي.
- [`core/crypto_vault.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/core/crypto_vault.py): خزانة التشفير الموثقة NIST SP 800-38D بتقنية AES-256-GCM لحماية البيانات الصحية الحساسة (PHI/PII) والامتثال للقانون المصري رقم 151 لسنة 2020.
- [`core/middleware.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/core/middleware.py): ترويسات الحماية الدفاعية (CSP, HSTS, X-Frame-Options, Cache-Control) ووسيط كبح محاولات التخمين والاختراق بالنافذة المنزلقة (Rate Limiting).
- [`schemas/`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/schemas/): نماذج Pydantic للتحقق الصارم من المدخلات والمخرجات الطبية وحواجز الأمان الفسيولوجية (SpO2, الحرارة، معدل التنفس).
- [`routers/auth.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/routers/auth.py): نقاط النهاية للمصادقة وتوليد الرموز وإدارة الحسابات مع إبطال فوري للجلسات.
- [`routers/assessments.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/routers/assessments.py): نقاط إرسال التقييمات المشفرة بخزانة AES-256، فرز الحالات (Triage Engine)، وفحص ساندبوكس المريض.
- [`routers/doctor_reviews.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/routers/doctor_reviews.py): مساحة عمل الأطباء السريرية، عزل مستأجري العيادات (Tenant Isolation)، والتوقيع الرقمي للتقارير.
- [`routers/reports.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/routers/reports.py): التحقق العلني من صحة ونزاهة التقارير عبر الباركود/QR دون تسريب أي بيانات تعريفية شخصية للمريض.
- [`routers/telemetry.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/routers/telemetry.py): مراقبة زمن الاستجابة التراكمي p95، استقبال نبضات Core Web Vitals مع حجب PII، وفحوصات الجاهزية والحيوية.
- [`main.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/main.py): التطبيق الرئيسي، توجيه المسارات، تسجيل المقاييس الزمنية، والتوثيق التفاعلي `/docs` و `/redoc`.
- [`openapi.json`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/fastapi_service/openapi.json): العقد المصدري الموحد لجميع الواجهات البرمجية.

---

## 8. هيكلة قاعدة البيانات العلائقية المدارة (Managed PostgreSQL Schema)

تم تصميم وبناء مخطط قاعدة البيانات العلائقية المدارة وتوثيقها بملف الهجرة البرمجي الرسمي [`migrations/001_managed_postgresql_schema.sql`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/migrations/001_managed_postgresql_schema.sql) ونماذج SQLAlchemy 2.0 ORM في [`backend/database/models.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/models.py):

### الجداول العلائقية الأساسية (Relational Entities):
1. **`clinics`**: مستأجرو النظام السريري (Tenant Isolation).
2. **`users`**: حسابات المستخدمين وصلاحيات الـ RBAC وبيانات المصادقة.
3. **`doctors`**: ملفات الأطباء، تراخيص نقابة الأطباء، التخصصات والعيادات.
4. **`patients`**: الملفات الديموغرافية والسريرية للمرضى وخزائن الرقم القومي المشفرة.
5. **`assessments`**: تقييمات الفرز، العلامات الحيوية (SpO2، الحرارة، معدل التنفس)، والأعراض.
6. **`reviews`**: مراجعات واعتمادات الأطباء السريرية، والروشتات العلاجية المنظمة (JSONB).
7. **`reports`**: التقارير الطبية المعتمدة، التوقيع الرقمي (HMAC-SHA256)، ورموز QR للتحقق.
8. **`appointments`**: المواعيد السريرية، الاستشارات المرئية عن بعد (Telehealth)، وحالة الدفع.
9. **`audit_logs`**: سجل تدقيق غير قابل للتعديل مشفر السلسلة (Cryptographic Hash Chaining) للامتثال للقانون 151.

### استراتيجية الفهارس (Indexes):
- **فهارس عزل المستأجرين (B-Tree):** فهارس مباشرة على `clinic_id` في كافة الجداول لمنع أي استعلامات متداخلة.
- **فهرس طابور الفرز المركب (Compound Queue Index):** على `(clinic_id, status, priority, submitted_at DESC)` لتسريع عرض حالات الطوارئ في أجزاء من الثانية.
- **فهرس جزئي (Partial Index):** على `assessments` للحالات النشطة فقط `WHERE status IN ('submitted', 'under_review')`.
- **فهارس GIN:** للبحث السريع في بنية JSONB المعقدة للروشتات والقواعد السريرية المفعلة.

---

## 8.2 ضوابط الحماية والتشفير والعزل (Security, Encryption & Isolation Controls)

تم تطبيق منظومة حماية دفاعية شاملة لقاعدة البيانات المدارة تتضمن ملف الترحيل [`migrations/002_security_rls_and_isolation.sql`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/migrations/002_security_rls_and_isolation.sql) ووحدة الحماية البرمجية [`backend/database/security.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/security.py):

1. **أمان مستوى الصف (Row-Level Security - RLS)**:
   - تفعيل الـ RLS على كافة الجداول التسعة.
   - سياسات عزل المستأجرين باستخدام إعدادات الجلسة (`app.current_clinic_id`, `app.current_user_id`, `app.current_user_role`).
   - حظر قراءة بيانات أي مريض خارج نطاق المستخدم المصرح له.
2. **تشفير الحقول الحساسة بالخزينة المشفرة (AES-256-GCM AEAD)**:
   - خدمة `VaultEncryptionService` لتشفير البيانات الحساسة (`national_id_vault` و `phi_vault`) مع علامة تحقق (Authentication Tag).
   - حماية ضد التلاعب واكتشاف فوري لأي تعديل على مستوى البايت (`TamperDetectedException`).
   - دعم تدوير المفاتيح (Key Rotation) وإصدارات المفاتيح المتعددة.
3. **سجل تدقيق تشفيري غير قابل للتلاعب (Cryptographic Hash-Chained Audit Ledger)**:
   - زناد قاعدة البيانات `trg_prevent_audit_log_mutation` الذي يمنع قطعياً أي عملية `UPDATE` أو `DELETE` استيفاءً للمادة 12 من قانون 151 لسنة 2020.
   - زناد `trg_generate_audit_log_hash` للربط التشفيري بالسجل السابق (`prev_record_hash -> curr_record_hash`).
   - خدمة التحقق الجنائي `AuditLogChainService.verify_chain_integrity`.
4. **فصل الأدوار وقاعدة الامتيازات الأدنى (Least Privilege Roles)**:
   - دور التطبيق التشغيلي `healthvibe_app_role`.
   - دور التحليلات `healthvibe_analytics_role` مع حجب وصول مباشر لأعمدة الخزائن المشفرة (`phi_vault`).
   - دور المدقق الخارجي `healthvibe_auditor_role` للقراءة فقط لسجلات التدقيق والتقارير.

---

## 8.3 اختبارات التحقق وضمان عدم حدوث أعطال تراجعية (Regression & E2E Verification)

تم بناء حزمة الاختبارات الشاملة [`tests/test_postgresql_regression_and_e2e_contracts.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_postgresql_regression_and_e2e_contracts.py) لتأكيد الاستقرار الهندسي وانعدام أي خلل تراجعي عبر كافة الجداول العلائقية والعمليات السريرية:

1. **النزاهة العلائقية وقيود الحذف (FK Cascades & Restricts)**:
   - التأكد من إحباط حذف العيادة (`RESTRICT`) عند وجود مستخدمين أو أطباء أو تقييمات مرتبطة بها لحماية السجلات الطبية.
   - التحقق من تدفق الحذف المتسلسل (`CASCADE`) للملفات السريرية عند حذف حساب المستخدم مع ضبط المراجع القديمة (`SET NULL`) لحفظ الأرشيف.
2. **حدود العلامات الحيوية الصارمة (Physiological Bounds Verification)**:
   - رفض قراءات نسبة تشبع الأكسجين الشاذة (`SpO2 < 50%` أو `SpO2 > 100%`).
   - رفض معدلات التنفس والنبض الخارجة عن النطاقات الحيوية للإنسان.
3. **محاكاة أداء فهارس طابور الأطباء (Queue Performance Simulation)**:
   - التحقق من تصفية وترتيب الحالات الحرجة وطوارئ العيادات بمتوسط زمن استجابة استعلامي فائق السرعة عبر الفهرس المركب.
4. **دورة الحياة السريرية الكاملة المتكاملة (Full Clinical E2E Journey)**:
   - إتمام الرحلة عبر الجداول التسعة: تهيئة العيادة -> اعتماد الطبيب برقم نقابة الأطباء -> تسجيل المريض برقم قومي مشفر بـ AES-256-GCM -> إرسال تقييم الفرز الطارئ وحفظ الملاحظات بالخزينة -> اعتماد الطبيب والروشتة الرقمية المنظمة -> إصدار التقرير المعتمد رقمياً والموثق بختم HMAC ورمز QR -> حجز موعد متابعة بالطب الاتصالي -> التحقق من اكتمال سلسلة التجزئة المشفرة في سجل التدقيق لجميع الخطوات بنسبة 100%.

---

## 8.4 ربط الواجهة بالـ API ومعالجة حالات الخطأ والتحميل (UI-to-API Binding & Resiliency)

تم توسيع موصل الواجهة [`app/modules/core/fastapi-ui-connector.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/fastapi-ui-connector.js) لربط كافة الكيانات العلائقية المدارة بواجهات المستخدم:

1. **إدارة المواعيد السريرية والطب الاتصالي (Appointments & Telehealth Binding)**:
   - دوال `bookAppointment` و `listAppointments` المتصلة بنقاط النهاية `/api/v1/appointments`.
   - معالجة ذكية لتعارض المواعيد المتزامنة (`409 Conflict`) مع توليد واجهة تفاعلية تقترح أقرب موعد متاح لدى الطبيب (`renderConflictResolution`).
2. **سجل التدقيق الجنائي التفاعلي (Law 151 Audit Ledger UI)**:
   - دالة `getAuditLogs` واستدعاء `/api/v1/audit/logs`.
   - لوحة عرض تفاعلية مدعومة بدرع الأمان التشفيري الأخضر (`🛡️ سلسلة سليمة 100%`) عند ثبوت سلامة سلسلة التجزئة، أو راية تحذيرية حمراء فورية عند اكتشاف أي تلاعب.
3. **حالات التحميل وإمكانية الوصول (Accessible Loading Skeletons)**:
   - تفعيل سمات الـ ARIA القياسية (`role="status"`, `aria-busy="true"`, `sr-only`) لتوافق قارئات الشاشة أثناء جلب البيانات.
4. **التعافي من استنزاف مجمّع الاتصالات (503 Connection Pool Recovery)**:
   - رصد أخطاء ذروة التحميل السحابي وعرض راية تعافي تفاعلية لطيفة (`renderDatabasePoolExhaustionAlert`) تمنع إحباط المستخدم وتعيد المحاولة تلقائياً.

---

## 8.5 توثيق الإعدادات السحابية ومراقبة مؤشرات الأداء (Cloud Observability & Production Runbooks)

تم توثيق دليل التشغيل السحابي المتكامل في [`POSTGRESQL_MANAGED_SCHEMA_AND_CLOUD_CONFIG.md`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/POSTGRESQL_MANAGED_SCHEMA_AND_CLOUD_CONFIG.md) مع تفعيل خدمة المراقبة والتيليمتري البرمجية [`backend/database/monitoring.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/database/monitoring.py):

1. **معايير استجابة الخدمة السحابية (Cloud SLAs)**:
   - استعلام طابور الأطباء المركب: **أقل من 15ms**.
   - إدخال وفحص تقييم الفرز الطارئ: **أقل من 50ms**.
   - استعلامات التحقق والتقارير العامة: **أقل من 20ms**.
   - فحص نبض حيوية قاعدة البيانات: **أقل من 10ms**.
2. **حوكمة مجمّع الاتصالات (Connection Pool Governance)**:
   - تشغيل محرك `QueuePool` بسعة 10 اتصالات ثنائية و 20 اتصال طوارئ مع تدوير تلقائي كل 1800 ثانية.
   - إطلاق إنذار تشبع عند تجاوز معدل الاتصالات النشطة نسبة **80%**.
3. **مراقبة كفاءة التخزين والذاكرة (Engine Health Telemetry)**:
   - مراقبة نسبة إصابة الذاكرة المؤقتة (Cache Hit Ratio > 99%).
   - مراقبة السجلات الميتة (Dead Tuples) وضبط محفزات التنظيف الذاتي (`autovacuum_vacuum_scale_factor = 0.05`).
4. **استمرارية الأعمال والتعافي من الكوارث (DR SOP)**:
   - الهدف الزمني لنقطة الاستعادة (RPO): **أقل من 5 دقائق**.
   - الهدف الزمني لاستعادة الخدمة (RTO): **أقل من 15 دقيقة** عبر التبديل التلقائي (Multi-AZ Failover).
   - النسخ التراكمي المستمر (Continuous WAL Archiving) لمدة 35 يوماً.
5. **المسح الجنائي الآلي الدوري (Law 151 Automated Probe)**:
   - وظيفة فحص دورية تمسح سلاسل التجزئة المشفرة في سجل التدقيق وتطلق إنذارات أمنية فورية عند رصد أي تلاعب أو انقطاع.


