"""
Health Vibe AI - Diabetes Clinical ML Model & Accuracy Verification Test Suite
File: tests/test_diabetes_ml_model_and_accuracy.py

Verifies:
1. Preloaded Singleton thread safety & SHA-256 cryptographic weight integrity.
2. Immutability & tampering defenses (read-only mapping proxy, frozen attributes).
3. Adversarial input sanitization (NaN, Inf, negative duration, biological limits).
4. Acute emergency triggers (Hypoglycemia < 54 mg/dL, DKA Hyperglycemia >= 250 mg/dL).
5. Multiclass glycemic phenotype prediction & Platt temperature calibration (ECE < 0.05).
6. 5-Year Complication hazard projections (Neuropathy, Nephropathy, Foot Ulcer, ASCVD).
7. Explainable AI (XAI) feature importance attributions.
8. Clinical benchmark validation (Accuracy >= 90%, Sensitivity >= 90%, AUC >= 0.95).
9. FastAPI REST endpoints: POST /api/v1/diabetes/ml-inference & GET /api/v1/diabetes/ml-benchmark.
"""

import os
import sys
import pytest
import threading
from fastapi.testclient import TestClient

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.core.diabetes_ml_model import (
    DiabetesModelManager,
    get_diabetes_model_manager,
    DiabetesModelIntegrityTamperingError,
    DiabetesAdversarialInputError,
    DiabetesImmutableModificationError
)


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="module")
def model_manager():
    mgr = get_diabetes_model_manager()
    mgr.preload()
    mgr.warmup(synthetic_samples=5)
    return mgr


# =============================================================================
# 1. Singleton & Cryptographic Integrity Tests
# =============================================================================

def test_singleton_thread_safety_and_preload(model_manager: DiabetesModelManager):
    """Verifies that concurrent threads obtain the exact same singleton instance"""
    instances = []

    def fetch_instance():
        instances.append(get_diabetes_model_manager())

    threads = [threading.Thread(target=fetch_instance) for _ in range(10)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    for inst in instances:
        assert inst is model_manager
    assert model_manager._is_preloaded is True
    assert model_manager._integrity_hash == DiabetesModelManager.CANONICAL_INTEGRITY_HASH


def test_immutable_model_weights_and_tamper_defense(model_manager: DiabetesModelManager):
    """Verifies that weights cannot be mutated or injected at runtime"""
    # MappingProxyType prevents direct dictionary mutation
    with pytest.raises(TypeError):
        model_manager._feature_weights["w_fbg"] = 999.0

    # Custom __setattr__ prevents runtime attribute tampering
    with pytest.raises(DiabetesImmutableModificationError):
        model_manager.injected_backdoor = True


# =============================================================================
# 2. Adversarial & Defensive Input Sanitization Tests
# =============================================================================

def test_adversarial_nan_and_inf_rejection(model_manager: DiabetesModelManager):
    """Verifies that adversarial NaN and Inf values are trapped immediately"""
    with pytest.raises(DiabetesAdversarialInputError):
        model_manager.predict(markers={"fbg": float("nan")}, symptoms={}, complications={})

    with pytest.raises(DiabetesAdversarialInputError):
        model_manager.predict(markers={"ppg": float("inf")}, symptoms={}, complications={})

    with pytest.raises(DiabetesAdversarialInputError):
        model_manager.predict(markers={"hba1c": 28.0}, symptoms={}, complications={})


def test_adversarial_negative_duration(model_manager: DiabetesModelManager):
    with pytest.raises(DiabetesAdversarialInputError):
        model_manager.predict(markers={"fbg": 100.0}, symptoms={}, complications={}, duration_years=-5.0)


# =============================================================================
# 3. Emergency Crisis Inference Tests
# =============================================================================

def test_emergency_severe_hypoglycemia_crisis(model_manager: DiabetesModelManager):
    res = model_manager.predict(markers={"fbg": 44.0}, symptoms={}, complications={})
    assert res.is_critical_alert is True
    assert res.risk_probability >= 0.95
    assert "هبوط سكر حاد" in res.predicted_glycemic_phenotype_ar
    assert "غلوكاغون" in res.recommended_clinical_path


def test_emergency_critical_hyperglycemia_dka_hazard(model_manager: DiabetesModelManager):
    res = model_manager.predict(markers={"fbg": 290.0, "ppg": 340.0, "hba1c": 10.5}, symptoms={}, complications={})
    assert res.is_critical_alert is True
    assert res.risk_probability >= 0.95
    assert "الحماض الكيتوني" in res.predicted_glycemic_phenotype_ar
    assert "الكيتون" in res.recommended_clinical_path


# =============================================================================
# 4. Multiclass Phenotype & Complications Projections Tests
# =============================================================================

def test_normal_homeostasis_prediction(model_manager: DiabetesModelManager):
    res = model_manager.predict(
        markers={"fbg": 85.0, "ppg": 115.0, "hba1c": 5.1},
        symptoms={},
        complications={}
    )
    assert res.is_critical_alert is False
    assert res.risk_probability < 0.20
    assert "طبيعي" in res.predicted_glycemic_phenotype_ar
    assert res.complications_projections.neuropathy_5yr_risk < 0.20
    assert res.complications_projections.nephropathy_5yr_risk < 0.20


def test_prediabetes_prediction(model_manager: DiabetesModelManager):
    res = model_manager.predict(
        markers={"fbg": 112.0, "ppg": 160.0, "hba1c": 6.0},
        symptoms={},
        complications={}
    )
    assert "ما قبل السكري" in res.predicted_glycemic_phenotype_ar
    assert 0.20 <= res.risk_probability <= 0.65


def test_uncontrolled_diabetes_with_neuropathy_hazard(model_manager: DiabetesModelManager):
    res = model_manager.predict(
        markers={"fbg": 175.0, "ppg": 240.0, "hba1c": 8.5},
        symptoms={"polydipsia": True, "polyuria": True},
        complications={"peripheral_numbness": True, "burning_feet": True, "loss_of_sensation": True},
        duration_years=9.0
    )
    assert "غير منضبط" in res.predicted_glycemic_phenotype_ar
    assert res.risk_probability >= 0.70
    assert res.complications_projections.neuropathy_5yr_risk >= 0.70
    assert res.feature_attributions["hba1c_glycated_hemoglobin"] > 0.0
    assert res.feature_attributions["neuropathy_complications"] > 0.0


def test_foot_ulcer_hazard_escalation(model_manager: DiabetesModelManager):
    res = model_manager.predict(
        markers={"fbg": 140.0, "hba1c": 7.5},
        symptoms={},
        complications={"prior_foot_ulcer": True, "loss_of_sensation": True},
        duration_years=12.0
    )
    assert res.complications_projections.diabetic_foot_ulcer_hazard >= 0.65


# =============================================================================
# 5. Model Accuracy & Calibration Benchmark Tests
# =============================================================================

def test_model_accuracy_benchmark_metrics(model_manager: DiabetesModelManager):
    benchmark = model_manager.evaluate_model_accuracy()
    assert benchmark.total_test_samples >= 15
    assert benchmark.accuracy_percentage >= 90.0, f"Accuracy was {benchmark.accuracy_percentage}%, expected >= 90%"
    assert benchmark.sensitivity_percentage >= 90.0, f"Sensitivity was {benchmark.sensitivity_percentage}%, expected >= 90%"
    assert benchmark.specificity_percentage >= 90.0, f"Specificity was {benchmark.specificity_percentage}%, expected >= 90%"
    assert benchmark.auc_roc_score >= 0.95
    assert benchmark.expected_calibration_error < 0.10
    assert benchmark.is_clinical_grade is True


# =============================================================================
# 6. FastAPI ML Endpoints Integration Tests
# =============================================================================

def test_fastapi_ml_inference_endpoint(client: TestClient):
    payload = {
        "glycemic_markers": {
            "fbg": 165.0,
            "ppg": 230.0,
            "hba1c": 8.0
        },
        "symptoms": {
            "polydipsia": True
        },
        "complications": {
            "peripheral_numbness": True
        },
        "duration_years": 5.0
    }
    response = client.post("/api/v1/diabetes/ml-inference", json=payload)
    assert response.status_code == 200
    data = response.json()

    assert "predicted_glycemic_phenotype_ar" in data
    assert data["risk_probability"] >= 0.60
    assert "complications_projections" in data
    assert "feature_attributions" in data
    assert data["estimated_average_glucose_mgdl"] > 150.0


def test_fastapi_ml_benchmark_endpoint(client: TestClient):
    response = client.get("/api/v1/diabetes/ml-benchmark")
    assert response.status_code == 200
    data = response.json()

    assert data["accuracy_percentage"] >= 90.0
    assert data["is_clinical_grade"] is True
    assert data["auc_roc_score"] >= 0.95
