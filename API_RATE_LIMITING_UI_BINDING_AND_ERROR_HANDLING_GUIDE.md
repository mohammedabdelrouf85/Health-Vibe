# دليل ربط واجهة المستخدم ومعالجة حالات الخطأ والتحميل (UI Binding & Error Handling Guide)
## API Rate Limiting, Client SDK, Progress State & Countdown Integration
### Health Vibe AI Platform — Enterprise Medical Grade

---

## 1. عناصر واجهة المستخدم في المنصة (DOM Elements in `app/index.html`)

تم تضمين لوحة تحكم ومراقبة محدد المعدلات في واجهة النظام (`app/index.html`) بالعناصر التفاعلية التالية:

| معرف العنصر (`ID`) | نوع العنصر | الوظيفة ودور الواجهة (UI Role) |
| :--- | :---: | :--- |
| `rateLimitingConsoleCard` | `article.panel` | الحاوية الرئيسية للوحة تحكم محدد معدل الطلبات وحماية نقاط النهاية. |
| `rateLimitQuotaBadge` | `span.pill` | شارة عرض الحصة المتبقية للمستخدم في الدقيقة الواحدة. |
| `rateLimitTierBadge` | `span.pill` | شارة توضح الفئة النشطة (`DOCUS_AI_ASSISTANT`, `CLINICAL_STAFF`, إلخ). |
| `rateLimitCountdownBadge` | `span.pill` | شارة العد التنازلي التفاعلي المباشر (تظهر تلقائياً عند تجاوز الحد `429`). |
| `btnRefreshRateLimits` | `button` | زر تحديث مؤشرات واستهلاك الحصص السحابية فورياً. |
| `btnSimulateDocusAiQuery` | `button` | زر فحص وتجربة استدلال مساعد الذكاء الاصطناعي (Docus AI). |
| `rateLimitProgressBanner` | `div` | شريط حالة التحميل ومؤشر التقدم الدوار أثناء إرسال الطلبات. |
| `rateLimitProgressStage` | `strong` | عنوان مرحلة الطلب الحالية (`جاري فحص الحصة`, `جاري إرسال الطلب`, إلخ). |
| `rateLimitProgressDetail` | `div` | تفاصيل مطابقة سقف المساعد الذكي وترويسات `X-RateLimit`. |
| `rateLimitErrorBanner` | `div` | لافتة التنبيه المنبثقة عند استلام رمز `HTTP 429` أو خطأ بالاتصال. |
| `rateLimitErrorMessage` | `span` | النص المترجم للخطأ مع رسالة طمأنة المريض. |
| `rateLimitRetryCountdown` | `strong` | عداد الثواني المتبقية حتى السماح بإعادة المحاولة (`Retry-After`). |
| `rateLimitEmergencyNotice` | `div` | لافتة الإسعاف المصرية الدائمة مع رابط اتصال فوري مباشر `tel:123`. |
| `rateLimitResultsCard` | `div` | بطاقة تفاصيل الترويسات ومخرجات الفحص التجريبي. |
| `rateLimitBenchmarkList` | `ul` | قائمة التحقق من قيم `X-RateLimit-Limit`, `Remaining`, و `Reset`. |

---

## 2. آلة الحالات ومراحل الطلب في عميل الواجهة (`RateLimitClient SDK`)

تدير مكتبة [`app/modules/core/rate-limit-client.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/core/rate-limit-client.js) دورة حياة الطلبات وفق آلة حالات منضبطة:

```
[ IDLE ] ──(fetchWithRateLimit)──> [ REQUESTING ]
                                           │
                    ┌──────────────────────┴──────────────────────┐
                    ▼                                             ▼
           (HTTP 200 OK)                                   (HTTP 429 Error)
                    │                                             │
             [ COMPLETED ]                                 [ RATE_LIMITED ]
                    │                                             │
                    ▼                                             ▼
            [ Return Body ]                              [ COUNTDOWN_ACTIVE ]
                                                                  │
                                                        (Countdown Finishes)
                                                                  │
                                                                  ▼
                                                          [ Auto-Return IDLE ]
```

### المراحل البرمجية المعتمدة (`RATE_LIMIT_STAGES`):
1. `IDLE`: المنظومة جاهزة والحصة كاملة وغير مستنفدة.
2. `REQUESTING`: جاري إرسال الطلب عبر الشبكة وفحص الترويسات.
3. `THROTTLED`: تم تجاوز الحد الأساسي والدخول في نطاق الطفرة المسموحة (`Burst Allowance`).
4. `RATE_LIMITED`: تم استلام استجابة `HTTP 429`، وتم استخلاص `Retry-After`.
5. `COUNTDOWN_ACTIVE`: مؤقت تنازلي حي ينبض كل ثانية ويحدث الواجهة بدون إعادة تحميل الصفحة.
6. `COMPLETED`: اكتمال المعالجة والتحقق من الترويسات.
7. `FAILED`: حدوث خطأ شبكة غير متوقع.

---

## 3. قاموس تعريب رسائل الأخطاء السريرية (Localized Arabic Error Catalog)

| الرمز البرمجي (`Code`) | نص الرسالة المعربة في الواجهة | إجراء الواجهة التلقائي |
| :--- | :--- | :--- |
| `RATE_LIMIT_EXCEEDED` | *"تم تجاوز الحد الأقصى للطلبات المسموحة في الدقيقة الواحدة. يرجى الانتظار والمحاولة لاحقاً."* | تشغيل مؤقت العد التنازلي وإظهار لافتة الإسعاف 123. |
| `DOCUS_AI_COMPUTE_THROTTLED` | *"المساعد الطبي الذكي يراجع البيانات السريرية، يمكنك إرسال سؤالك التالي بعد ثوانٍ قليلة لضمان جودة التحليل."* | تعطيل زر إرسال المحادثة مؤقتاً ثم إعادة تفعيله ذاتياً. |
| `AUTH_LOCKOUT` | *"تم تفعيل القفل الأمني المؤقت بسبب تكرار محاولات تسجيل الدخول. يرجى الانتظار 15 دقيقة."* | قفل حقول تسجيل الدخول لمدة 900 ثانية. |
| `TENANT_CONCURRENCY_EXCEEDED` | *"تم الوصول للحد الأقصى للطلبات المتزامنة المسموحة لعيادتك. جاري موازنة الحمل، يرجى المحاولة بعد لحظات."* | إظهار مؤقت انتظار 5 ثوانٍ وإعادة المحاولة التلقائية. |
| `EMERGENCY_NOTICE` | *"في حالات الطوارئ الطبية الحرجة أو الاشتباه في أزمة قلبية، يرجى الاتصال الفوري بالإسعاف المصري على الرقم 123."* | زر اتصال أحمر مباشر بالطوارئ. |

---

## 4. التكامل مع وحدة تحكم الواجهة (`app/app.js`)

ترتبط عناصر الواجهة في [`app/app.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/app.js) بالدوال المربوطة بكائن `window`:
- `window.refreshRateLimitStatus()`: استعلام حالة الخادم السحابية وعرض الحصة اللحظية.
- `window.simulateDocusAiRateLimitTest()`: محاكاة إرسال استفسار سريري وعرض ترويسات `X-RateLimit`.
- `window.showRateLimitError(err)`: إظهار رسالة الخطأ والعد التنازلي.
- `window.dismissRateLimitError()`: إخفاء لافتة الخطأ.

---

## 5. التحقق البرمجي وحزمة الاختبارات

يتم اختبار ربط الواجهة والتحكم بالأخطاء عبر:
[`tests/api_rate_limiting_ui_binding_and_error_handling.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/api_rate_limiting_ui_binding_and_error_handling.test.js)

```powershell
node --test tests/api_rate_limiting_ui_binding_and_error_handling.test.js
```
- ✅ التأكد من وجود كافة معرّفات الـ DOM الـ 15 في `app/index.html`.
- ✅ التأكد من إدراج وسم السكريبت لـ `rate-limit-client.js`.
- ✅ اختبار تحول الحالات وتنبيه المستمعين (`Stage Transitions`).
- ✅ اختبار تعريب الأخطاء وعرض إشعار إسعاف مصر (123).
- ✅ اختبار العد التنازلي اللحظي والتراجع الأسي مع التأرجح (`Jitter`).
- ✅ تكامل حقيقي مع خادم HTTP افتراضي لاعتراض `429` وتشغيل المؤقت.
- ✅ التأكد من ربط دوال التحكم بكائن `window` في `app/app.js`.
