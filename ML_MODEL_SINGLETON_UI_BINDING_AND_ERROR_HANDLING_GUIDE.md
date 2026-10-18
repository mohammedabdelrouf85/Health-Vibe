# Health Vibe AI — UI Binding, Loading States & Error Handling Guide: Machine Learning Model Singleton
**Version:** 2.3.0 | **Track:** 4 (UI Binding, Loading States, and Defensive Error Handling)  
**Components:** `app/modules/core/ml-model-client.js`, `app/index.html` (`mlModelObservabilityCard`), `app/app.js`

---

## 1. Executive Summary & UX Design Principles

The frontend observability layer provides real-time transparency into the machine learning inference engine and shared-memory container lifecycle. Rather than treating AI models as an opaque black box, the UI displays real-time performance indicators:
1. **Live Container Readiness & Health:** Displays whether the model is preloaded in shared memory (`PRELOADED_READY`), undergoing warmup, or operating in fallback mode.
2. **Defensive Loading & Progress Feedback:** High-visibility progress banners with subtle animations inform attending clinicians during health checks and synthetic warmup tests.
3. **Graceful Degradation & Emergency Notice:** In the event of backend unavailability, the UI automatically falls back to deterministic clinical rule-based triage without freezing or crashing, displaying a clear Arabic notice and direct emergency contact instructions (إسعاف مصر 123).
4. **Sanitized Incident Reporting:** Errors generate unique, sanitized tracking references (`err_ml_...`) without leaking server paths, stack traces, or Patient Health Information (PHI).

---

## 2. Frontend Client Architecture (`app/modules/core/ml-model-client.js`)

### 2.1. Client Lifecycle Stages (`ML_MODEL_STAGES`)
```javascript
const ML_MODEL_STAGES = Object.freeze({
  IDLE: 'IDLE',
  CHECKING: 'CHECKING',
  PRELOADED: 'PRELOADED',
  WARMED_UP: 'WARMED_UP',
  WARMING_UP: 'WARMING_UP',
  READY: 'READY',
  DEGRADED: 'DEGRADED',
  ERROR: 'ERROR'
});
```

### 2.2. Arabic Clinical Error Mapping (`ML_ERROR_MESSAGES_AR`)
| Error Condition | Normalized Key | User-Facing Arabic Message |
| :--- | :--- | :--- |
| **Backend Unreachable** | `NETWORK_UNAVAILABLE` | تعذر الاتصال بخادم النماذج التنبؤية المشترك. تم تفعيل محرك القواعد السريرية كإجراء احتياطي. |
| **Signature Mismatch** | `TAMPER_DETECTED` | تحذير أمني عالي: اكتشاف تلاعب في البصمة التشفيرية لأوزان النموذج (SHA-256 Signature Mismatch). |
| **First-Request Latency** | `COLD_START_SPIKE` | تم رصد إقلاع بارد أولي، يرجى تشغيل الإحماء الصناعي لتثبيت زمن الاستجابة. |
| **Service Degraded** | `SERVICE_DEGRADED` | خادم النماذج التنبؤية يعمل في وضع الاستجابة المقيدة (Degraded Mode). |
| **Authentication Required** | `AUTHENTICATION_REQUIRED` | استعراض القياسات الجنائية العميقة للنموذج يتطلب مصادقة الكادر الطبي المصرح له. |

---

## 3. DOM Component Layout (`app/index.html`)

The operational card `mlModelObservabilityCard` is mounted directly in the system health section:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ 🧠 تحسين استهلاك الذاكرة ونموذج تعلم الآلة المشترك (Preloaded ML Model Singleton)      │
│ تحميل النموذج التنفسي مرة واحدة في الذاكرة المشتركة مع عزل تشفيري كامل (Zero-PHI)        │
│                                                                                        │
│ [الحالة: PRELOADED_READY] [الذاكرة: 14.25 KB (O(1))] [التشفير: SHA-256] [v2.3]        │
│ [🔄 فحص صحة الحاوية]   [⚡ تجربة الإحماء الصناعي]                                        │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ (i) Loading Banner: جاري فحص حالة حاوية النموذج التنبؤي في الذاكرة المشتركة...          │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ ⚠️ Error / Fallback Banner: تعذر الاتصال بخادم النماذج التنبؤية [Ref: err_ml_...]       │
│    🚨 وضع الطوارئ والفرز الاحتياطي السريري نشط تلقائياً                                 │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 📊 قياسات الذاكرة المشتركة وزمن الاستجابة (Shared Memory & Telemetry):                 │
│  ┌───────────────────────┐ ┌───────────────────────┐ ┌───────────────────────┐         │
│  │ حجم الذاكرة المشتركة  │ │ متوسط زمن الاستنتاج   │ │ إجمالي الاستنتاجات    │         │
│  │ 14.25 KB              │ │ < 0.1 ms              │ │ 1,420 استنتاج         │         │
│  └───────────────────────┘ └───────────────────────┘ └───────────────────────┘         │
│  ✓ تحميل مسبق في الذاكرة المشتركة (Double-Checked Locking Singleton)                   │
│  ✓ ثبات الذاكرة واستقرار Heap Memory بحجم O(1) دون تسريب                                │
│  ✓ حماية تامة ضد التسميم وتغيير الأوزان (SHA-256 Anti-Poisoning Checksum)               │
│  ✓ عزل سريري تام ومسح للبيانات الحساسة بعد كل تقييم (Strict Zero-PHI Invariant)         │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Controller Integration (`app/app.js`)

Controller methods are exposed globally on `window`:
- `window.getMlModelClient()`: Instantiates and caches the singleton client.
- `window.refreshMlModelHealth()`: Queries `/api/v1/health/ml-model`, updates badges, memory indicators, and latency telemetry.
- `window.runSyntheticWarmupTest()`: Executes simulated synthetic warmup passes, verifies zero cold-start delay, and updates metrics.

---

## 5. Verification Test Matrix (`tests/ml_model_singleton_ui_binding_and_error_handling.test.js`)

| Test Case | Target Invariant | Status |
| :--- | :--- | :---: |
| **DOM Completeness** | 21 required elements present in `app/index.html` | **PASSED** |
| **Script Tag Inclusion** | `<script defer src="./modules/core/ml-model-client.js">` | **PASSED** |
| **Lifecycle Transitions** | Correct stage transitions (`IDLE` -> `CHECKING` -> `READY`) | **PASSED** |
| **Arabic Error Mapping** | Clinical and localization accuracy across all error types | **PASSED** |
| **Sanitized Error Refs** | Format `err_ml_...` without leaking internal paths or PHI | **PASSED** |
| **Memory Formatting** | Formats raw bytes to human-readable KB/MB strings | **PASSED** |
| **Mock Server 200 OK** | Live HTTP server returns ready status and updates client | **PASSED** |
| **Mock Server 503** | Live HTTP server returns degraded state without crash | **PASSED** |
| **Network Failure** | Handles network disconnection with graceful offline fallback | **PASSED** |
| **Window Controller** | Exports `refreshMlModelHealth` and `runSyntheticWarmupTest` | **PASSED** |

**Test Results:** 10/10 passed in `ml_model_singleton_ui_binding_and_error_handling.test.js` (245ms).
