# Health Vibe AI — Security, Encryption & Isolation Guide: Machine Learning Model Singleton
**Version:** 2.3.0 | **Track:** 2 (Security Controls, Cryptographic Hardening, Immutability & Zero-PHI Sandboxing)  
**Component:** `backend/fastapi_service/core/ml_model.py` (`RespiratoryModelManager`, `get_model_manager`, `ClinicalMlPredictor`)

---

## 1. Threat Modeling & Security Objectives

In a shared-memory ML serving environment where a single singleton container resides in the ASGI process to serve multiple clinic tenants and thousands of patient assessments, specific high-impact attack vectors must be mitigated:

```
[Attacker / Adversary]
        │
        ├── 1. Model Poisoning / Weight Tampering ────────► [SHA-256 Cryptographic Checksum Guard]
        │                                                    (Aborts boot on signature mismatch)
        │
        ├── 2. Runtime Attribute Injection / Mutation ────► [MappingProxyType & __setattr__ Freeze]
        │                                                    (Read-only memory structures)
        │
        ├── 3. Adversarial Payloads (NaN / Inf / XSS) ───► [Defensive Sanitization & Bounds Clamping]
        │                                                    (Clamps SpO2, Temp, RR, Whitelists text)
        │
        ├── 4. Cross-Tenant PHI Leakage ─────────────────► [Strict Zero-PHI Ephemeral Stack Frames]
        │                                                    (No patient state stored on Singleton)
        │
        └── 5. Diagnostic Reconnaissance / Timing Attacks ► [Sanitized / Masked Observability Views]
                                                             (Masks raw hashes for unauthenticated calls)
```

---

## 2. Security Controls & Architectural Defenses

### 2.1. Cryptographic Integrity Checksum & Tamper Detection (SHA-256)
To prevent internal or external tampering with clinical model weights (e.g., an adversary attempting to downweight hypoxemia symptoms to suppress critical alerts):
- Every release of the model calculates an authoritative cryptographic fingerprint over a sorted canonical JSON representation of:
  - `model_version`
  - `calibration_temperature`
  - `feature_weights`
  - `decision_thresholds`
- **Canonical Fingerprint:**  
  `e2bf3867522cd140f75ffa480a1d00a9e23a8e54e80b987543e48b9f0c38a01c`
- **Tamper Detection Invariant:**  
  During `preload()`, the model container recalculates the SHA-256 fingerprint. If any weight is altered (even by 0.001), the container immediately raises `ModelIntegrityTamperingError` and refuses to serve inference.

```python
computed_hash = self.compute_canonical_hash(...)
if computed_hash != self.CANONICAL_INTEGRITY_HASH:
    raise ModelIntegrityTamperingError(
        f"Cryptographic integrity mismatch! Expected {self.CANONICAL_INTEGRITY_HASH}, got {computed_hash}."
    )
```

### 2.2. Immutable Model Parameters & Runtime Memory Freezing
To prevent malicious middleware, rogue dependencies, or accidental bugs from mutating weights in memory at runtime:
1. **MappingProxyType:** Feature weights and decision thresholds are converted into `types.MappingProxyType` instances. Attempting to assign or delete keys (e.g. `manager._feature_weights["spo2_deficit"] = 0.0`) immediately raises a native Python `TypeError`.
2. **Attribute Freeze (`__setattr__`):** Once `_is_preloaded` is True, arbitrary attribute modifications or additions (e.g. `manager.injected_attr = True`) are blocked with `ImmutableModelModificationError`. Only internal atomic telemetry counters (`_inference_count`, `_total_inference_time_ms`, `_last_inference_time_ms`) are mutable.

### 2.3. Adversarial Input Sanitization & Mathematical Clamping
To prevent adversarial inputs from producing unhandled exceptions, division by zero, or NaN propagation:
- **NaN / Inf Immunity:** Floats containing `float('nan')`, `float('inf')`, or `-float('inf')` are caught and mapped to safe clinical baseline defaults ($SpO_2=95.0\%$, $Temp=37.0^\circ C$, $RR=16$, $HR=75$).
- **Physiological Clamping:**
  - $SpO_2$: Clamped strictly to $[50.0\%, 100.0\%]$.
  - Temperature: Clamped strictly to $[30.0^\circ C, 45.0^\circ C]$.
  - Respiratory Rate: Clamped strictly to $[6, 60\text{ bpm}]$.
  - Heart Rate: Clamped strictly to $[30, 250\text{ bpm}]$.
  - Duration: Clamped strictly to $[1, 90\text{ days}]$.
- **Categorical Whitelisting:** `cough_severity` is sanitized and verified against `{"mild", "moderate", "severe"}`. Malicious script tags (`<script>`) or SQL injection strings are safely discarded to default `"mild"`.
- **Sigmoid Output Bounding:** Calibrated risk probabilities are bounded to $[0.01, 0.99]$ to prevent mathematical singularity ($0.0$ or $1.0$) in downstream telemetry and logs.

### 2.4. Zero-PHI Memory Isolation & Multi-Tenant Sandboxing
In high-security healthcare compliance (Egyptian Law 151/2020, HIPAA):
- **Stateless Singleton:** The model container accepts features as arguments and computes attributions purely within the local stack frame.
- **Memory Scrubbing:** Intermediate calculations (`attributions`) are discarded (`del attributions`) before exiting `_execute_inference()`.
- **No Residual PHI:** The singleton object dictionary `vars(model_manager)` contains only invariant weights, thresholds, metadata, and aggregate telemetry counts. It holds zero patient records, names, IDs, or vitals.
- **Tenant Sandboxing (`predict_with_tenant_isolation`):** Enforces tenant ID validation (alphanumeric/dashes) and ensures that an assessment performed for Clinic A leaves zero residual state that could alter or leak into Clinic B's subsequent evaluation.

### 2.5. Diagnostic Disclosure & Observability Access Control
To prevent malicious reconnaissance or timing-based side-channel analysis:
- **Unauthenticated Calls (`GET /health/ml-model`):** Return HTTP 200 with sanitized health indicators, but masks the raw cryptographic hash:
  ```json
  "integrity_hash": "e2bf3867...[MASKED]"
  ```
- **Authenticated Staff Calls (`Authorization: Bearer <token>` or `X-Admin-Key`):** Disclose the unmasked authoritative SHA-256 hash and full memory diagnostics for authorized administrative audits.

---

## 3. Verification Test Matrix (`tests/test_ml_model_singleton_security_and_isolation.py`)

| Test Suite / Class | Test Case | Target Security Invariant | Status |
| :--- | :--- | :--- | :---: |
| **Cryptographic Integrity** | `test_authoritative_sha256_hash_verification` | Matches canonical SHA-256 fingerprint | **PASSED** |
| **Cryptographic Integrity** | `test_adversarial_weight_tampering_detection` | Detects weight poisoning and aborts boot | **PASSED** |
| **Immutability Protection** | `test_feature_weights_frozen_mapping_proxy` | Rejects dict item mutations (`TypeError`) | **PASSED** |
| **Immutability Protection** | `test_runtime_attribute_injection_blocked` | Rejects attribute tampering (`ImmutableModelError`) | **PASSED** |
| **Adversarial Robustness** | `test_nan_and_inf_vitals_sanitization` | Immune to NaN/Inf values (no crash, bounds safe) | **PASSED** |
| **Adversarial Robustness** | `test_physiological_bounds_clamping` | Clamps SpO2 (-200 -> 50, 999 -> 100) safely | **PASSED** |
| **Adversarial Robustness** | `test_adversarial_string_injection` | Strips XSS and SQL injection payloads | **PASSED** |
| **Zero-PHI & Isolation** | `test_cross_tenant_isolation_invariance` | Cross-tenant test (Clinic A vs Clinic B) isolated | **PASSED** |
| **Zero-PHI & Isolation** | `test_invalid_tenant_id_rejection` | Rejects empty or malicious tenant tokens | **PASSED** |
| **Diagnostic Disclosure** | `test_unauthenticated_health_masks_hash` | Masks integrity hash for public callers | **PASSED** |
| **Diagnostic Disclosure** | `test_authenticated_doctor_unmasks_hash` | Reveals full forensic hash for authorized JWT | **PASSED** |

**Summary:** 11/11 security tests passed (100%). Total combined test suite: 87/87 tests passed (100%).
