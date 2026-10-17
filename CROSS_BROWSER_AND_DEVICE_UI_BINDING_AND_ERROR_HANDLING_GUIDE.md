# دليل ربط الواجهة بالـ API ومعالجة حالات الخطأ والتحميل لتوافق المتصفحات والهواتف
## Cross-Browser & Device QA: UI-to-API Binding, Loading States, Offline Support & Error Handling Guide

يتوافق هذا الدليل مع المعايير الهندسية لمنصة **Health Vibe AI** ومتطلبات **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** وضوابط **HIPAA Security & Privacy Rules**، لتوفير ربط متكامل وموثوق بين الواجهة الأمامية وواجهات برمجة التطبيقات (APIs) مع معالجة استباقية لحالات بطء أو انقطاع شبكات الهاتف المحمول في مصر.

---

## 1. المعمارية العامة ومسار البيانات (Data Flow Architecture)

```mermaid
sequenceDiagram
    autonumber
    actor Patient as المستخدم (Chrome / Safari / Samsung / Firefox)
    participant DOM as متصفح الهاتف (DOM)
    participant Engine as محرك التوافقية (device-compatibility.js)
    participant UI as واجهة التنبيهات والتشخيص (Toast & Modal)
    participant API as خادم التوافقية (backend/server.js)
    participant Service as خدمة القياس عن بعد (device-compatibility-service.js)

    Patient->>DOM: فتح المنصة أو تغيير اتجاه الشاشة
    DOM->>Engine: getDeviceProfile() & auditTouchTargets()
    Engine->>UI: showToast("جارٍ فحص ومزامنة توافقية المتصفح...", "loading")
    alt الجهاز متصل بالإنترنت (navigator.onLine === true)
        Engine->>API: POST /api/device/telemetry (Zero-PHI Payload)
        API->>Service: scrubPayload() & evaluateRecommendations()
        Service-->>API: { optimizations, recommendations }
        API-->>Engine: HTTP 201 Created + Optimizations
        Engine->>DOM: applyServerOptimizations() (Forced-dark fix / 16px font / 60fps)
        Engine->>UI: showToast("تم تكييف المتصفح بنجاح", "success")
    else انقطاع الإنترنت أو بطء الشبكة (Offline / Timeout / 500)
        Engine->>Engine: إضافة التقرير إلى _offlineQueue
        Engine->>DOM: applyCompatibilityClasses() (تطبيق التوافقية المحلية فوراً)
        Engine->>UI: showToast("وضع عدم الاتصال — تم تفعيل التوافقية محلياً", "offline")
        Note over Engine,API: عند عودة الاتصال (online event) يتم استدعاء flushOfflineQueue()
    end
```

---

## 2. واجهات برمجة التطبيقات المنفذة (Backend Endpoints)

تم تسجيل مسارات التوافقية الموثوقة في [`backend/server.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/server.js) بدعم من [`backend/device-compatibility-service.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/device-compatibility-service.js):

### 1. إرسال قياسات التوافقية اللحظية:
* **المسار:** `POST /api/device/telemetry`
* **الحماية:** فحص وتطهير أوتوماتيكي لأي بيانات شخصية (Zero-PHI Scrubbing) لمنع تسريب الأرقام القومية أو الهواتف أو الإيميلات.
* **الاستجابة:** كود `201 Created` مع توصيات مخصصة للمتصفح.
* **مثال الحزمة الصادرة من العميل:**
```json
{
  "engine": "samsung_internet",
  "browserName": "Samsung Internet 24.0",
  "deviceTier": "MIDRANGE_PHONE",
  "isLowPowerMode": false,
  "connectionType": "4g",
  "rtt": 45,
  "screenWidth": 384,
  "screenHeight": 854,
  "devicePixelRatio": 2.25,
  "isIOS": false,
  "isSamsungDevice": true
}
```

* **مثال الاستجابة:**
```json
{
  "success": true,
  "telemetryId": "dtel_m12abc_xyz89",
  "optimizations": {
    "disableBackdropFilter": false,
    "applyForcedColorAdjustNone": true,
    "enforceMinFontSize16px": false,
    "enableScrollbarGutter": false,
    "lowPowerModeActive": false
  },
  "recommendations": [
    {
      "code": "SAMSUNG_DARK_MODE_FIX",
      "action": "Applied forced-color-adjust: none and light dark meta scheme to protect clinical charts."
    }
  ],
  "timestamp": "2026-10-17T22:30:00.000Z"
}
```

### 2. الاستعلام عن الإحصائيات التراكمية للتوافقية في مصر:
* **المسار:** `GET /api/device/telemetry`
* **الهدف:** توفير مؤشرات استخدام المتصفحات المصرية (Chrome, Samsung Internet, Safari, Firefox) وفئات الهواتف (اقتصادي، متوسط، رائد).

### 3. استعلام توصيات متصفح محدد:
* **المسار:** `GET /api/device/recommendations?engine=samsung_internet&tier=BUDGET_PHONE&lowPower=true`

---

## 3. حالات التحميل والواجهات التفاعلية (Loading States & Feedback UI)

تم تضمين نظام إشعارات ذكي وخفيف الوزن في [`app/styles.css`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/styles.css) و [`app/modules/core/device-compatibility.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/device-compatibility.js):

### 1. شريط التنبيهات المدمج (`.hv-device-toast`):
* يرتكز أسفل الشاشة بمراعاة مساحة الأمان (`var(--sab, env(safe-area-inset-bottom))`) وفوق شريط التنقل السفلي.
* يدعم 5 حالات رئيسية:
  1. **حالة الفحص والتحميل (`toast-loading`):** عرض مؤشر دوران سلس (`.hv-device-spinner`) مع رسالة *"جارٍ فحص وتكييف توافقية المتصفح والهاتف..."*.
  2. **حالة النجاح (`toast-success`):** أيقونة خضراء مع رسالة التكييف الناجح وتلاشي تلقائي بعد 3 ثوانٍ.
  3. **حالة عدم الاتصال (`toast-offline`):** وميض بلون عنبري *"أنت في وضع عدم الاتصال — تم تفعيل التوافقية المحلية بنجاح"*.
  4. **حالة الخطأ والاحتياط (`toast-warning` / `toast-error`):** تنبيه المستخدم بتطبيق الخيارات الاحتياطية محلياً.

### 2. نافذة فحص التوافقية التفاعلية (`renderDeviceDiagnosticsModal`):
* نافذة مشروحة باللغة العربية متوافقة مع معايير الوصولية (`role="dialog"`, `aria-modal="true"`).
* تتحول تلقائياً على شاشات الهواتف المحمولة إلى ورقة سفلية (Bottom Sheet) مع هوامش أمان كاملة.
* تعرض:
  - اسم المتصفح ومحرك التصيير (`Blink`, `WebKit`, `Gecko`).
  - فئة الجهاز وعدد أنوية المعالجة.
  - أبعاد الشاشة الحقيقية ونسبة البكسل (DPR).
  - نوع الشبكة وكمون الاتصال (Latency RTT).
  - وضع توفير الطاقة وتخفيف الأداء.
  - أزرار تفاعلية: *"إعادة الفحص والمزامنة"* مع معالجة حالة التحميل، وزر *"إغلاق"*.

---

## 4. إدارة وضع عدم الاتصال وحالات الفشل (Offline & Fault Resilience)

1. **كشف عدم الاتصال الفوري (`navigator.onLine === false`):**
   - لا يتم إرسال طلبات فاشلة للشبكة تستهلك بطارية الجهاز.
   - يتم تخزين التقرير فوراً في الذاكرة المؤقتة `_offlineQueue`.
   - يتم تفعيل كافة التوافقات المحلية (`hv-samsung-browser`, `hv-device-ios`, `hv-low-power-mode`) محلياً.
2. **المزامنة التلقائية عند عودة الإنترنت (`online` Event Listener):**
   - تسجيل مستمع لأحداث عودة الاتصال `window.addEventListener('online', ...)`.
   - استدعاء `flushOfflineQueue()` لمزامنة التقارير العالقة تلقائياً.
3. **مقاومة أخطاء الخادم (HTTP 500 / Timeouts):**
   - استخدام `AbortController` مع مهلة زمنية صارمة (4000ms) لمنع تعليق واجهة المستخدم.
   - التحول الفوري لحالة `FALLBACK` الهادئة دون حدوث استثناءات غير معالجة أو توقف التطبيق.

---

## 5. تكامل دوال التحكم العامة (Window Global Bindings)

تم تصدير دوال التحكم في [`app/app.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/app.js) لتمكين كافة أجزاء التطبيق من استدعائها:

```javascript
// تزامن القياسات مع الخادم مع معالجة التحميل والأخطاء
await window.syncDeviceCompatibilityTelemetry('/api', { timeoutMs: 4000 });

// فتح النافذة التفاعلية للتشخيص
window.showDeviceDiagnosticsModal();

// إغلاق نافذة التشخيص
window.closeDeviceDiagnosticsModal();

// تطهير بيانات الجلسة للأجهزة المشتركة في العيادات
window.purgeDeviceSession();
```

---

## 6. نتائج التحقق واختبارات الربط البرمجي (Test Results)

تم تشغيل حزمة الاختبارات الشاملة [`tests/cross_browser_device_ui_binding_and_error_handling.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/cross_browser_device_ui_binding_and_error_handling.test.js):

```bash
node tests/cross_browser_device_ui_binding_and_error_handling.test.js
```

```text
✔ DEVICE UI 1: Backend service processes telemetry and returns browser-specific optimizations (2.4ms)
✔ DEVICE UI 2: Zero-PHI scrubbing protects telemetry payloads from accidental PII leaks (0.3ms)
✔ DEVICE UI 3: showToast() and hideToast() control compatibility feedback banner (0.5ms)
✔ DEVICE UI 4: Offline detection queues telemetry and shows offline fallback banner (1.0ms)
✔ DEVICE UI 5: flushOfflineQueue() synchronizes queued telemetry upon reconnecting (0.3ms)
✔ DEVICE UI 6: Network error/timeout triggers FALLBACK state without crashing (0.5ms)
✔ DEVICE UI 7: renderDeviceDiagnosticsModal() creates accessible dialog with device metrics (0.6ms)
✔ DEVICE UI 8: app/app.js binds UI and telemetry controller methods to window (9.4ms)
✔ DEVICE UI 9: app/styles.css provides styling for toast, modal and loading spinner (2.6ms)

ℹ tests 9 | pass 9 | fail 0 | duration_ms 4023.1ms
```
