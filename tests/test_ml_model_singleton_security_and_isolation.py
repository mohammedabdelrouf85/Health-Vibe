"""
Health Vibe AI - Machine Learning Model Singleton Security, Encryption & Isolation Test Suite
Track 2: Security Controls, Cryptographic Hardening, Immutability & Zero-PHI Sandboxing

Verifies:
  1. Cryptographic Integrity: SHA-256 weight fingerprinting and detection of adversarial tampering.
  2. Immutability Enforcement: MappingProxyType read-only weights and runtime attribute freeze.
  3. Adversarial Robustness: Immunity against NaN/Inf, injection payloads, and extreme physiological inputs.
  4. Strict Zero-PHI Isolation: Pure stateless inference without caching patient attributes.
  5. Multi-Tenant Clinical Sandboxing: Complete isolation between clinic tenants without cross-contamination.
  6. Diagnostic Disclosure Control: Masking of internal cryptographic hashes for unauthenticated clients.
"""

import math
import types
import pytest
from fastapi.testclient import TestClient

from backend.fastapi_service.core.ml_model import (
    RespiratoryModelManager,
    get_model_manager,
    ClinicalMlPredictor,
    ModelIntegrityTamperingError,
    AdversarialInputValidationError,
    ImmutableModelModificationError
)
from backend.fastapi_service.core.security import create_access_token
from backend.fastapi_service.main import app


class TestCryptographicIntegrityAndTamperResistance:
    """Verifies SHA-256 model parameter hashing and detection of weight tampering."""

    def test_authoritative_sha256_hash_verification(self):
        """Verifies that loaded model matches the authoritative SHA-256 fingerprint."""
        manager = RespiratoryModelManager.get_instance()
        assert manager.is_verified() is True
        assert manager.verify_integrity() is True
        assert manager.get_integrity_hash() == RespiratoryModelManager.CANONICAL_INTEGRITY_HASH

    def test_adversarial_weight_tampering_detection(self):
        """
        Simulates an adversary tampering with BASE_FEATURE_WEIGHTS to suppress pneumonia detection.
        The model manager MUST detect the cryptographic signature mismatch and abort preload.
        """
        original_weights = dict(RespiratoryModelManager.BASE_FEATURE_WEIGHTS)
        try:
            # Tamper with weights
            tampered_weights = dict(original_weights)
            tampered_weights["spo2_deficit"] = 0.05  # Maliciously downweight SpO2 deficit

            # Temporarily replace base weights to test tamper protection during preload
            RespiratoryModelManager.BASE_FEATURE_WEIGHTS = tampered_weights
            RespiratoryModelManager.reset_instance()

            with pytest.raises(ModelIntegrityTamperingError) as exc_info:
                # Attempt to get instance with poisoned weights
                RespiratoryModelManager.get_instance()

            assert "Cryptographic integrity mismatch" in str(exc_info.value)
            assert "adversarial weights" in str(exc_info.value)
        finally:
            # Restore authoritative clean weights
            RespiratoryModelManager.BASE_FEATURE_WEIGHTS = original_weights
            RespiratoryModelManager.reset_instance()
            # Re-initialize clean singleton
            clean_manager = RespiratoryModelManager.get_instance()
            assert clean_manager.verify_integrity() is True


class TestImmutableParameterProtection:
    """Verifies that model parameters and attributes are frozen and cannot be mutated at runtime."""

    def test_feature_weights_frozen_mapping_proxy(self):
        """Direct item assignment on internal weights dictionary MUST raise TypeError."""
        manager = RespiratoryModelManager.get_instance()
        assert isinstance(manager._feature_weights, types.MappingProxyType)

        with pytest.raises(TypeError):
            manager._feature_weights["spo2_deficit"] = 0.0

        with pytest.raises(TypeError):
            manager._thresholds["spo2_critical"] = 50.0

    def test_runtime_attribute_injection_and_modification_blocked(self):
        """Attempting to inject or modify attributes on the preloaded singleton MUST raise ImmutableModelModificationError."""
        manager = RespiratoryModelManager.get_instance()

        with pytest.raises(ImmutableModelModificationError) as exc_info:
            manager.adversarial_override = True
        assert "is immutable" in str(exc_info.value)

        with pytest.raises(ImmutableModelModificationError):
            manager.MODEL_VERSION = "Hacked-Version-v999"


class TestAdversarialInputSanitizationAndRobustness:
    """Verifies defensive bounds clamping and immunity against NaN, Inf, and malicious injection."""

    def test_nan_and_inf_vitals_sanitization(self):
        """Passing float('nan') or float('inf') must never crash or propagate into outputs."""
        manager = RespiratoryModelManager.get_instance()

        # Test with NaN values
        result_nan = manager.predict(
            spo2=float("nan"),
            temperature=float("nan"),
            respiratory_rate=float("nan"),
            heart_rate=float("nan"),
            duration_days=float("nan")
        )
        assert not math.isnan(result_nan.risk_probability)
        assert not math.isinf(result_nan.risk_probability)
        assert 0.01 <= result_nan.risk_probability <= 0.99
        assert not math.isnan(result_nan.confidence_score)

        # Test with Inf values
        result_inf = manager.predict(
            spo2=float("inf"),
            temperature=float("-inf"),
            respiratory_rate=float("inf"),
            heart_rate=float("-inf")
        )
        assert 0.01 <= result_inf.risk_probability <= 0.99

    def test_physiological_bounds_clamping(self):
        """Extreme physiological anomalies must be clamped within realistic clinical bounds."""
        manager = RespiratoryModelManager.get_instance()

        # Extreme negative SpO2 -> clamped to 50.0 (critical hypoxemia)
        res_low = manager.predict(spo2=-200.0)
        assert res_low.is_critical_alert is True
        assert res_low.feature_attributions["spo2_impact"] > 0

        # Impossible SpO2 above 100% -> clamped to 100.0
        res_high = manager.predict(spo2=999.0)
        assert res_high.feature_attributions["spo2_impact"] == 0.0

    def test_adversarial_string_injection_in_cough_severity(self):
        """Malicious string injection payloads must be safely sanitized to 'mild'."""
        manager = RespiratoryModelManager.get_instance()

        injection_payloads = [
            "<script>alert('XSS')</script>",
            "'; DROP TABLE cases; --",
            "../../../etc/passwd",
            "CRITICAL_ALERT_FORCE_TRUE",
            " " * 50
        ]

        for payload in injection_payloads:
            result = manager.predict(spo2=98.0, cough_severity=payload)
            # Default fallback must be mild URI without critical alert
            assert result.is_critical_alert is False
            assert "Viral URI" in result.predicted_pathology_en or "Upper Respiratory" in result.predicted_pathology_en


class TestZeroPhiAndMultiTenantSandboxing:
    """Verifies strict Zero-PHI isolation and tenant sandboxing."""

    def test_cross_tenant_isolation_invariance(self):
        """
        Inference executed for Clinic A (critical hypoxemic case) must NOT leave residual
        state that influences a subsequent inference for Clinic B (normal patient).
        """
        manager = RespiratoryModelManager.get_instance()

        # Clinic A: High-risk patient with Acute Respiratory Failure
        res_clinic_a = manager.predict_with_tenant_isolation(
            tenant_id="clinic-nile-chest",
            case_id="case-crit-001",
            spo2=84.0,
            temperature=39.4,
            respiratory_rate=32,
            heart_rate=128,
            chest_pain=True,
            breathing_difficulty=True,
            cough_severity="severe"
        )
        assert res_clinic_a.is_critical_alert is True
        assert res_clinic_a.risk_probability > 0.85

        # Clinic B: Healthy patient with mild symptoms immediately following Clinic A
        res_clinic_b = manager.predict_with_tenant_isolation(
            tenant_id="clinic-alex-cardio",
            case_id="case-mild-002",
            spo2=98.5,
            temperature=36.9,
            respiratory_rate=15,
            heart_rate=70,
            chest_pain=False,
            breathing_difficulty=False,
            cough_severity="mild"
        )
        assert res_clinic_b.is_critical_alert is False
        assert res_clinic_b.risk_probability <= 0.30
        assert "Acute Viral Upper Respiratory" in res_clinic_b.predicted_pathology_en

        # Confirm no tenant keys exist on singleton
        vars_dict = vars(manager)
        assert "clinic-nile-chest" not in str(vars_dict)
        assert "clinic-alex-cardio" not in str(vars_dict)
        assert "case-crit-001" not in str(vars_dict)
        assert "case-mild-002" not in str(vars_dict)

    def test_invalid_tenant_id_rejection(self):
        """Empty or malicious tenant identifiers must be rejected with validation error."""
        manager = RespiratoryModelManager.get_instance()

        with pytest.raises(AdversarialInputValidationError):
            manager.predict_with_tenant_isolation(tenant_id="", spo2=96.0)

        with pytest.raises(AdversarialInputValidationError):
            manager.predict_with_tenant_isolation(tenant_id="   ", spo2=96.0)


class TestDiagnosticDisclosureAndEndpointAccessControl:
    """Verifies that internal cryptographic hashes are masked for unauthenticated calls."""

    @pytest.fixture
    def client(self):
        return TestClient(app)

    def test_unauthenticated_health_masks_integrity_hash(self, client):
        """Unauthenticated requests receive masked integrity hash to prevent reconnaissance."""
        resp = client.get("/health/ml-model")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "ready"
        assert data["cryptographic_integrity"] == "verified"
        assert "...[MASKED]" in data["metrics"]["integrity_hash"]

    def test_authenticated_doctor_receives_unmasked_integrity_hash(self, client):
        """Authenticated doctor/admin token reveals full cryptographic verification hash."""
        token = create_access_token(data={"sub": "doc_tamim_01", "role": "DOCTOR", "clinic_id": "clinic-nile-chest"})
        resp = client.get("/health/ml-model", headers={"Authorization": f"Bearer {token}"})
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "ready"
        assert data["metrics"]["integrity_hash"] == RespiratoryModelManager.CANONICAL_INTEGRITY_HASH
        assert "[MASKED]" not in data["metrics"]["integrity_hash"]
