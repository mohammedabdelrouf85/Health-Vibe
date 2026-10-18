# Public Clinical Report Verification UI Binding & Error Handling Guide

> **Document ID:** `HV-DOC-VERIFY-UI-004`  
> **Status:** Production Ready  
> **Target Endpoint:** `GET /verify/:refOrId`, `GET /api/reports/verify/:refOrId`  
> **Regulatory Benchmarks:** Egyptian Personal Data Protection Law 151/2020 (Articles 3, 5, 12, 13), Egyptian Medical Practice Law 51/1981, HIPAA § 164.312(b), and Docus AI Public Medical Verification Benchmark  
> **Module Source:** [`app/modules/reports/reports-ui.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/app/modules/reports/reports-ui.js)  
> **Test Suite:** [`tests/report_verification_ui_binding_and_error_handling.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/report_verification_ui_binding_and_error_handling.test.js) (10/10 Passing)

---

## 1. Overview & Engineering Objectives

The Public Clinical Report Verification Portal enables any third-party hospital, clinic, pharmacy, or insurer in Egypt to scan the cryptographic QR code on a Health Vibe AI medical report and immediately confirm its **authenticity**, **issuing physician credentials**, **issuing medical center**, and **exact timestamp of certification**.

### Core Engineering Invariants:
1. **Strict Zero-PHI Guarantee (Law 151/2020 & HIPAA § 164.312(b)):**  
   Under no circumstances does the verification screen render patient diagnoses, medications, symptoms, vital signs (e.g. SpO₂, respiratory rates), or national IDs. Public verification only displays administrative and cryptographic proof of issuance.
2. **Deterministic 5-Status Lifecycle:**  
   Every verification response resolves into one of five distinct, auditable visual cards: `valid`, `tampered`, `superseded`, `withdrawn`, or `not_found`, plus an interactive `network_error` recovery state.
3. **Dual-Mode Content Negotiation:**  
   Smartphones scanning QR codes request `Accept: text/html` and receive a `302 Redirect` to `/app/index.html?screen=verify&ref=...&hash=...`, while automated hospital systems receive direct JSON payloads.
4. **Accessible Micro-Interactions & Resilience:**  
   Complete with accessible ARIA live regions (`role="status"`, `aria-busy="true"`), offline retry mechanisms (`#btnRetryReportVerification`), and seamless revision pivoting (`#btnViewNewerRevision`).

---

## 2. Interactive Verification State Machine

```mermaid
stateDiagram-v2
    [*] --> IdleSearch: No Ref in URL
    [*] --> LoadingState: QR Code Scanned / Ref Provided
    IdleSearch --> LoadingState: User Enters Reference & Submits

    state LoadingState {
        direction LR
        Spinner --> CryptographicCheck
        CryptographicCheck --> SchemaValidation
    }

    LoadingState --> ValidCard: Cryptographic Match & Approved
    LoadingState --> TamperedCard: Hash Mismatch / Forged (Law 51/1981)
    LoadingState --> SupersededCard: Newer Approved Revision Exists
    LoadingState --> WithdrawnCard: Retracted by Attending Physician
    LoadingState --> NotFoundCard: Reference Absent from Registry
    LoadingState --> NetworkErrorCard: Connection Interrupted / Server Down

    NetworkErrorCard --> LoadingState: Click #btnRetryReportVerification
    NotFoundCard --> IdleSearch: Click #btnSearchAnotherReport
    SupersededCard --> LoadingState: Click #btnViewNewerRevision
    TamperedCard --> [*]: Click #btnReportFraudAlert
    ValidCard --> [*]: Verification Confirmed
    WithdrawnCard --> [*]: Report Voided
```

---

## 3. Comprehensive UI State Breakdown

### 3.1. Idle / Search Fallback (`#verifySearchCard`)
*Rendered when a user opens `https://healthvibe.ai/app/index.html?screen=verify` without URL parameters.*
- **DOM Container:** `<div id="verifySearchCard" class="panel">`
- **Interactive Form:** `<form id="verifySearchForm">`
  - Reference Input: `<input id="verifyReportRefInput" placeholder="e.g. HV-REP-9921" />` (uppercase monospace)
  - Optional Hash Input: `<input id="verifyReportHashInput" placeholder="e.g. e3b0c44..." />`
  - Action Button: `<button id="btnSubmitVerificationRef">🔍 التحقق من صحة التقرير الآن</button>`
- **Regulatory Citation:** Displays bilingual Egyptian Law 151/2020 privacy protection notice.

### 3.2. Loading Progress State (`#verifyLoadingContainer`)
*Rendered synchronously when verification begins.*
- **DOM Container:** `<div id="verifyLoadingContainer" role="status" aria-busy="true">`
- **Visual Indicator:** `<div id="verifyScreenSpinner" class="spinner verify-spinner">`
- **Accessible Messaging:**
  - **Arabic:** "جاري التحقق من التوقيع الرقمي والاعتماد الرسمي..."
  - **English:** "Verifying Official Digital Authenticity..."
  - **Subtext:** "يتم فحص سجلات الاعتماد الطبي والتحقق من صحة التوقيع المشفر..."

### 3.3. Certified & Valid Report Card (`#verifyValidCard`)
*Rendered when the report is authentic, verified, and certified.*
- **Theme:** Emerald Green (`#16a34a` / `rgba(22, 163, 74, 0.03)`).
- **Badge:** `<div id="verifyValidBadge">تقرير طبي معتمد رسمياً</div>`
- **Metadata Grid (`#verifyDetailsGrid`):**
  - **Report Reference (`#verifyReportRefVal`):** e.g. `HV-REP-7731`
  - **Attending Physician (`#verifyDoctorNameVal`):** e.g. `د. تامر حسني شحاتة`
  - **Specialty & Syndicate License (`#verifyDoctorLicenseVal`):** e.g. `أمراض الصدر والحساسية • EMS-74198`
  - **Issuing Center (`#verifyClinicNameVal`):** e.g. `مركز النيل التخصصي للأمراض الصدرية`
  - **Approval Timestamp (`#verifyIssueDateVal`):** Localized Egyptian Arabic date/time
  - **Digital Signature (`#verifySignatureHashVal`):** Full 64-char HMAC-SHA256 hash
  - **Cryptographic Seal (`#verifyCryptoVerifiedBadge`):** "🔒 بصمة التوقيع الرقمي مطابقة ومعتمدة في السجل المشفر"
- **Strict Zero-PHI Disclaimer (`#verifyPrivacyNotice`):**
  > "🛡️ التزاماً بقانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020، يتم حجب التشخيص السريري والأعراض وقيم العلامات الحيوية من العرض العام حفاظاً على الخصوصية والسرية الطبية للمريض."

### 3.4. Tampered / Cryptographic Hash Mismatch Alert (`#verifyTamperedCard`)
*Rendered when document data has been altered after physician certification.*
- **Theme:** Crimson Red (`#dc2626` / `border: 2.5px solid #dc2626` / `background: rgba(220, 38, 38, 0.05)`).
- **Badge:** `<div id="verifyTamperedBadge">⚠️ تحذير أمني: فشل التحقق من سلامة التقرير (احتمال تلاعب)</div>`
- **Fraud Warning:** Informs pharmacist/hospital that cryptographic signature verification failed and document cannot be trusted.
- **Legal Notice:**
  > "تنبيه قانوني: تعديل أو تزوير التقارير والشهادات الطبية يُعد جريمة جنائية يعاقب عليها القانون بموجب قانون تنظيم مهنة الطب رقم 51 لسنة 1981 وقانون العقوبات المصري."
- **Action Button (`#btnReportFraudAlert`):** Direct trigger to contact the clinic or report suspected forgery.

### 3.5. Superseded Revision Card (`#verifySupersededCard`)
*Rendered when the attending physician issued an updated revision of the report.*
- **Theme:** Clinical Blue (`#2563eb` / `border: 2px solid #3b82f6` / `background: rgba(59, 130, 246, 0.04)`).
- **Badge:** `<div id="verifySupersededBadge">نسخة مستبدلة بإصدار طبي أحدث</div>`
- **Newer Revision Ref:** `<strong id="verifyNewerRevisionRefVal">HV-REP-4401-REV2</strong>`
- **Interactive Pivot Button:** `<button id="btnViewNewerRevision">📑 عرض الإصدار الطبي الأحدث المعتمد</button>`  
  *Clicking dynamically transitions the viewer to verify the newer revision without page reload.*

### 3.6. Withdrawn / Revoked Report Card (`#verifyWithdrawnCard`)
*Rendered when the physician revoked or retracted the report.*
- **Theme:** Muted Warning Red (`#ef4444`).
- **Badge:** `<div id="verifyWithdrawnBadge">🚫 تقرير مسحوب وملغى رسمياً</div>`
- **Retraction Reason (`#verifyWithdrawalReasonVal`):** e.g. "تحديث سريري بناءً على نتائج أشعة مقطعية جديدة"
- **Withdrawn Timestamp (`#verifyWithdrawnAtVal`):** Localized retraction timestamp
- **Clinical Void Warning:** Explicitly notes that this document is medically void and non-actionable.

### 3.7. Not Found (404) Card (`#verifyNotFoundCard`)
*Rendered when the reference does not exist in the official Health Vibe registry.*
- **Theme:** Slate Grey & Red (`#6b7280`).
- **Badge:** `<div id="verifyNotFoundBadge">غير مسجل في السجل المعتمد</div>`
- **Message (`#verifyNotFoundMsg`):** Explains that reference was not located in the official registry.
- **Action Button (`#btnSearchAnotherReport`):** Returns to the manual reference/hash entry card.

### 3.8. Network Connection Error Card (`#verifyNetworkErrorCard`)
*Rendered upon network timeout, offline status, or server downtime.*
- **Theme:** Amber / Orange (`#f59e0b` / `#d97706`).
- **Badge:** `<div id="verifyNetworkErrorBadge">تعذر الاتصال بالخادم</div>`
- **Interactive Retry Trigger (`#btnRetryReportVerification`):**  
  Clicking re-invokes `renderVerificationView` with exponential retry awareness.

---

## 4. DOM Elements & Contract Specification

| Element ID | Element Type | Role / Purpose | Applicable States |
|:---|:---|:---|:---|
| `#screen-verify-report` | `<section>` | Top-level routing container for public report verification | All |
| `#verifyReportContainer` | `<div>` | Dynamic view container populated by `ReportsUI.renderVerificationView` | All |
| `#verifySearchCard` | `<div>` | Input form for manual reference or QR entry | Idle / Empty Ref |
| `#verifyReportRefInput` | `<input>` | Reference entry input field | Idle / Empty Ref |
| `#verifyReportHashInput` | `<input>` | Digital signature hash optional input | Idle / Empty Ref |
| `#btnSubmitVerificationRef` | `<button>` | Submits manual verification query | Idle / Empty Ref |
| `#verifyLoadingContainer` | `<div>` | Skeleton loading container (`role="status"`, `aria-busy="true"`) | Loading |
| `#verifyScreenSpinner` | `<div>` | Animated CSS spinner | Loading |
| `#verifyValidCard` | `<div>` | Certified official report card | Valid |
| `#verifyValidBadge` | `<div>` | "تقرير طبي معتمد رسمياً" badge | Valid |
| `#verifyReportRefVal` | `<strong>` | Monospace reference ID display | Valid, Tampered, Superseded, Withdrawn |
| `#verifyDoctorNameVal` | `<strong>` | Verified physician full name | Valid |
| `#verifyDoctorLicenseVal` | `<strong>` | Egyptian Medical Syndicate license number | Valid |
| `#verifyClinicNameVal` | `<strong>` | Issuing medical center or hospital branch | Valid, Superseded, Withdrawn |
| `#verifyIssueDateVal` | `<strong>` | Certification timestamp | Valid |
| `#verifySignatureHashVal` | `<div>` | HMAC-SHA256 digital signature hash | Valid |
| `#verifyCryptoVerifiedBadge`| `<div>` | Cryptographic match certification badge | Valid |
| `#verifyPrivacyNotice` | `<div>` | Egyptian Law 151/2020 Zero-PHI disclaimer | Valid, Withdrawn, Idle |
| `#verifyTamperedCard` | `<div>` | Tamper and fraud alert container | Tampered |
| `#verifyTamperedBadge` | `<div>` | High-urgency security alert badge | Tampered |
| `#btnReportFraudAlert` | `<button>` | Fraud reporting & clinic contact CTA | Tampered |
| `#verifySupersededCard` | `<div>` | Notice of newer approved revision | Superseded |
| `#verifySupersededBadge` | `<div>` | "نسخة مستبدلة بإصدار طبي أحدث" badge | Superseded |
| `#verifyNewerRevisionRefVal`| `<strong>` | Monospace newer revision reference ID | Superseded |
| `#btnViewNewerRevision` | `<button>` | Directly opens verification for newer revision | Superseded |
| `#verifyWithdrawnCard` | `<div>` | Retracted report notification card | Withdrawn |
| `#verifyWithdrawnBadge` | `<div>` | "تقرير مسحوب وملغى رسمياً" badge | Withdrawn |
| `#verifyWithdrawalReasonVal`| `<strong>` | Retraction clinical reason | Withdrawn |
| `#verifyNotFoundCard` | `<div>` | 404 report not found container | Not Found |
| `#verifyNotFoundBadge` | `<div>` | "غير مسجل في السجل المعتمد" badge | Not Found |
| `#btnSearchAnotherReport` | `<button>` | Reset button returning to search card | Not Found |
| `#verifyNetworkErrorCard` | `<div>` | Network error and offline recovery card | Network Error |
| `#verifyNetworkErrorBadge`| `<div>` | "تعذر الاتصال بالخادم" badge | Network Error |
| `#btnRetryReportVerification`| `<button>` | Interactive retry trigger | Network Error |

---

## 5. Client Integration Code Examples

### 5.1. Invoking Public Verification from JavaScript
```javascript
// Programmatic invocation anywhere in the client
const container = document.getElementById("verifyReportContainer");

await window.HealthVibes.ReportsUI.renderVerificationView(container, "HV-REP-9921", {
  hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  lang: "ar",
  onStateChange: (state, payload) => {
    console.log(`[Verification UI] Transitioned to state '${state}':`, payload);
  },
  onRetry: () => {
    console.warn("[Verification UI] User requested verification retry.");
  }
});
```

### 5.2. Initial Deep-Link Initialization in `app/app.js`
```javascript
const urlParams = new URLSearchParams(window.location.search);
const initialScreen = urlParams.get("screen");

if (initialScreen === "verify-report" || initialScreen === "verify") {
  // Ensure public landing page is unmounted and app container is mounted
  if (typeof publicSite !== "undefined" && publicSite) {
    publicSite.hidden = true;
    publicSite.style.display = "none";
  }
  if (typeof app !== "undefined" && app) {
    app.hidden = false;
    app.style.display = "grid";
  }
  // Navigate directly to the public verification screen
  showScreen("verify-report", {
    ref: urlParams.get("ref") || "",
    hash: urlParams.get("hash") || ""
  });
}
```

---

## 6. Bilingual Copy & Error Normalization Table

| Verification State | Arabic Copy (Default) | English Copy | Visual Color Token |
|:---|:---|:---|:---|
| **Loading** | "جاري التحقق من التوقيع الرقمي والاعتماد الرسمي..." | "Verifying Official Digital Authenticity..." | `var(--teal)` (`#09b8b6`) |
| **Valid** | "تم التحقق من صحة التقرير وتوثيق الاعتماد" | "Authenticity Verified & Valid" | `var(--success)` (`#16a34a`) |
| **Tampered** | "⚠️ تحذير أمني: فشل التحقق من سلامة التقرير (احتمال تلاعب)" | "Security Alert: Tampered / Integrity Mismatch" | `var(--danger)` (`#dc2626`) |
| **Superseded** | "يوجد إصدار طبي أحدث ومعتمد لهذا التقرير" | "A Newer Certified Revision Exists" | `var(--info)` (`#2563eb`) |
| **Withdrawn** | "تم سحب هذا التقرير الطبي رسمياً" | "Official Report Has Been Withdrawn" | `var(--danger)` (`#ef4444`) |
| **Not Found** | "لم يتم العثور على التقرير في سجل الاعتماد" | "Report Reference Not Found in Registry" | `var(--muted)` (`#6b7280`) |
| **Network Error** | "تعذر الاتصال بخادم التحقق من التقارير" | "Verification Server Connection Error" | `var(--warning)` (`#f59e0b`) |

---

## 7. Verification Test Suite Results

```bash
node --test tests/report_verification_ui_binding_and_error_handling.test.js
```

```
✔ UI BINDING 1: app/index.html contains verify-report screen and script declarations (4.4ms)
✔ UI BINDING 2: Empty reference renders Search & QR Entry Card with Zero-PHI notice (0.8ms)
✔ UI BINDING 3: Loading Progress State renders accessible skeleton and spinner (0.3ms)
✔ UI BINDING 4: Valid Certified Report Card renders doctor credentials, HMAC signature, and strict ZERO-PHI (13.1ms)
✔ UI BINDING 5: Tampered Report Card renders high-visibility alert, Law 51/1981 warning, and fraud report CTA (0.4ms)
✔ UI BINDING 6: Superseded Revision Card provides reactive CTA to view newer approved revision (29.3ms)
✔ UI BINDING 7: Withdrawn Report Card renders withdrawal date, reason, and physician signature (0.6ms)
✔ UI BINDING 8: Not-Found (404) card renders reference highlight and search reset (30.3ms)
✔ UI BINDING 9: Network Error Resilience renders retry button and re-triggers verification (31.0ms)
✔ UI BINDING 10: Bilingual Parity - English interface rendering (1.4ms)

ℹ tests 10 | suites 0 | pass 10 | fail 0 | cancelled 0 | duration_ms 202.7
```

**Combined Report Verification Suites:** 32 tests passing across 4 tracks with 100% assertions satisfied.
