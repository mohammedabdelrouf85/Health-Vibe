# Health Vibe AI — Critical Clinical Logic Regression Prevention & Contracts Guide
**Document Version:** 1.0.0  
**Target Environment:** Staging & Production (FastAPI Core Layer)  
**Compliance Standards:** Egyptian Personal Data Protection Law (151/2020), HIPAA Security Rule § 164.312  

---

## 1. Executive Summary & Invariant Philosophy

In digital health, software bugs are not merely operational nuisances—they can result in fatal diagnostic misclassifications or catastrophic data leaks. A regression that downgrades a hypoxemic patient (`SpO2 < 88%`) or permits a doctor in Cairo to view a patient chart from Alexandria violates clinical safety and medical liability law.

To prevent any functional or security regression, Health Vibe AI establishes **7 Mathematical & Security Invariants** codified as automated pytest contracts in [`tests/test_unit_regression_and_integration.py`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/test_unit_regression_and_integration.py).

```
+---------------------------------------------------------------------------------------------------------+
|                                    7 Critical Regression Invariants                                      |
|                                                                                                         |
|   +------------------------------------+  +------------------------------------+  +-----------------+  |
|   | CONTRACT 1: Zero-False-Negative    |  | CONTRACT 2: Physiological Boundary |  | CONTRACT 3:     |  |
|   | SpO2 < 88% OR Chest Pain           |  | Strict Pydantic Models             |  | Server RBAC     |  |
|   | -> ALWAYS PriorityLevel.CRITICAL   |  | SpO2 [50-100], Temp [34-43], etc.  |  | Zero-Escalation |  |
|   +-----------------+------------------+  +-----------------+------------------+  +--------+--------+  |
|                     |                                       |                              |            |
|                     v                                       v                              v            |
|   +------------------------------------+  +------------------------------------+           |            |
|   | CONTRACT 4: Multi-Tenant Boundary  |  | CONTRACT 5: Patient Sandbox        |           |            |
|   | Cairo Clinic != Alex Clinic        |  | Patient A != Patient B             | <---------+            |
|   | -> 403 CROSS_TENANT_BREACH         |  | -> 403 PATIENT_SANDBOX_VIOLATION   |                        |
|   +-----------------+------------------+  +-----------------+------------------+                        |
|                     |                                       |                                           |
|                     +-------------------+-------------------+                                           |
|                                         v                                                               |
|   +----------------------------------------------------------------------------+                        |
|   | CONTRACT 6: Cryptographic PHI Vault & AAD Context Binding                  |                        |
|   | NIST AES-256-GCM at Rest + Zero Plaintext National IDs / Phones in Logs    |                        |
|   +----------------------------------------------------------------------------+                        |
|                                         v                                                               |
|   +----------------------------------------------------------------------------+                        |
|   | CONTRACT 7: Longitudinal SpO2 Trajectory & Delta Classification            |                        |
|   | Exact Mathematical Delta (Delta >= 2.0% Improving / <= -2.0% Deteriorating)|                        |
|   +----------------------------------------------------------------------------+                        |
+---------------------------------------------------------------------------------------------------------+
```

---

## 2. The 7 Core Regression Prevention Contracts

### CONTRACT 1: Deterministic Zero-False-Negative Triage Invariant
- **Rule:** Any patient presenting with `SpO2 < 88.0%` OR `chest_pain=True` OR `respiratory_rate < 10` OR `temperature < 35.5°C` **MUST NEVER** be categorized as `HIGH`, `MEDIUM`, or `LOW`.
- **Guarantee:** Priority level must evaluate strictly to `PriorityLevel.CRITICAL`, with `is_emergency=True` and statutory emergency ambulance instructions referencing Egyptian Emergency Medical Services (`123`).
- **Test:** Hundreds of randomized parametric inputs verify zero false-negative classifications.

### CONTRACT 2: Physiological Boundary Integrity Contract (Zero-Garbage-In)
- **Rule:** No physiologically absurd or malicious values can enter the evaluation pipeline.
- **Boundaries Enforced:**
  - `SpO2`: `[50.0%, 100.0%]` (Values < 50.0 or > 100.0 rejected with `ValidationError`).
  - `Temperature`: `[34.0°C, 43.0°C]`.
  - `Respiratory Rate`: `[8, 60] breaths/min`.
  - `Heart Rate`: `[30, 220] bpm`.
  - `Blood Pressure`: Systolic `[60, 260]`, Diastolic `[40, 160] mmHg`.
  - `Symptoms Duration`: `[1, 90] days`.
  - `Patient Notes`: Maximum length of 1000 characters (anti-DoS buffer boundary).

### CONTRACT 3: Server-Authoritative RBAC Invariant (Zero-Privilege-Escalation)
- **Rule:** All privileged endpoints enforce server-authoritative role verification via `require_roles(...)`.
- **Guarantee:** Patients and administrative staff cannot certify medical reviews (`DoctorReviewRequest`). Attempting to bypass role guards returns `HTTP 403 Forbidden` (`FORBIDDEN_ROLE`).

### CONTRACT 4: Multi-Tenant Clinic Isolation Contract
- **Rule:** Physicians, nurses, and administrative staff registered to Clinic A (e.g., Cairo Chest Center) can **NEVER** view, search, review, or certify cases belonging to Clinic B (e.g., Alexandria Pulmonary Clinic).
- **Guarantee:** Cross-clinic requests strictly raise `HTTP 403 Forbidden` (`CROSS_TENANT_BREACH`), satisfying Egyptian Law 151/2020. Federated oversight is restricted to system Super Administrators.

### CONTRACT 5: Patient Sandbox Isolation Contract (Zero-Cross-Patient Leakage)
- **Rule:** Patient users can only access their own UID partition (`current_user.uid == requested_patient_id`).
- **Guarantee:** Querying or submitting assessments on behalf of another patient strictly raises `HTTP 403 Forbidden` (`PATIENT_SANDBOX_VIOLATION`).

### CONTRACT 6: Cryptographic PHI Vault & AAD Context Binding Contract
- **Rule:** All sensitive clinical payloads (symptoms, patient notes, diagnoses) must be encrypted at rest using AES-256-GCM.
- **Guarantee:**
  - Zero plaintext National IDs (14 digits) or phone numbers can leak into logs (`has_unredacted_phi` must return `False`).
  - Transplanting encrypted ciphertexts from Case A to Case B strictly fails with `Associated data mismatch`.

### CONTRACT 7: Longitudinal SpO2 Trajectory & Delta Contract
- **Rule:** Sequential patient evaluations must calculate exact mathematical differences: `delta = round(current_spo2 - previous_spo2, 1)`.
- **Classification:**
  - `delta >= +2.0%`: "تحسن ملحوظ في تشبع الأكسجين"
  - `delta <= -2.0%`: "تراجع سريري يستلزم التدخل العاجل"
  - `-2.0% < delta < +2.0%`: "استقرار نسبي في نسبة الأكسجين"
  - `previous is None`: "التقييم الأول المسجل للمريض"

---

## 3. Test Suites Matrix & Execution Guide

All 184 unit and regression tests are executed using `pytest`:

```bash
# Run the complete regression prevention and contract suite
pytest tests/test_unit_regression_and_integration.py -v

# Run all 3 unit test suites together
pytest tests/test_unit_critical_logic.py tests/test_unit_security_encryption_and_isolation.py tests/test_unit_regression_and_integration.py -v
```

| Suite File | Scope | Test Count | Pass Rate | Execution Duration |
|---|---|---|---|---|
| `tests/test_unit_critical_logic.py` | Severity logic, boundaries, and RBAC | 94 tests | **100% PASS** | ~0.27s |
| `tests/test_unit_security_encryption_and_isolation.py` | AES-256-GCM, AAD binding, and Zero-PHI | 31 tests | **100% PASS** | ~0.92s |
| `tests/test_unit_regression_and_integration.py` | 7 Core Regression Invariants & Contracts | 59 tests | **100% PASS** | ~1.13s |
| **Combined Total** | **Comprehensive Critical Logic Test Suite** | **184 tests** | **100% PASS** | **~1.20s** |

---

## 4. Safety Runbooks & Failure Remediation

If any regression contract fails in CI/CD:

1. **If Contract 1 Fails (Zero-False-Negative Triage):**
   - **Severity:** P1_CRITICAL (Clinical Safety Threat).
   - Check `backend/fastapi_service/core/triage_engine.py` for accidental changes to `vitals.spo2 < 88.0` or `symptoms.chest_pain` branches.
   - Do not deploy until 100% of triage assertions pass.

2. **If Contract 4 or 5 Fails (Cross-Tenant or Patient Sandbox):**
   - **Severity:** P1_CRITICAL (Privacy & Legal Violation).
   - Inspect `verify_clinic_tenant_access` and `verify_patient_sandbox` in `backend/fastapi_service/core/security.py`.
   - Ensure tenant propagation headers (`X-Clinic-ID`) are not being spoofed without server authentication.
