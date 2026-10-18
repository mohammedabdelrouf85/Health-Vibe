"""
Health Vibe AI - Machine Learning Model Singleton Regression & Contract Invariance Test Suite
Track 3: Verification Tests & Comprehensive Regression Prevention

Verifies the 7 Core Regression & Contract Invariants:
  1. CONTRACT 1: Deterministic Output & Zero-Drift Invariance (Identical inputs -> identical outputs).
  2. CONTRACT 2: Façade Invariance & Multiclass Pathology Coverage (100% equivalence across all 5 classes).
  3. CONTRACT 3: Schema Evolution & Serialization Invariance (Pydantic model_dump, dict, and JSON contracts).
  4. CONTRACT 4: Optional Features & Boundary Edge-Case Invariance (Missing vitals, duration bounds, fallbacks).
  5. CONTRACT 5: High-Throughput Concurrency & Race-Condition Invariance (Atomic metrics under 100+ threads).
  6. CONTRACT 6: Memory Footprint Stability & Zero Leakage Invariance (O(1) memory across 1,000 inferences).
  7. CONTRACT 7: FastAPI End-to-End Clinical Intake & Observability Contract Invariance.
"""

import sys
import time
import math
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Dict, Any, List
import pytest
from fastapi.testclient import TestClient

from backend.fastapi_service.core.ml_model import (
    RespiratoryModelManager,
    get_model_manager,
    ClinicalMlPredictor,
    MlPredictionResult
)
from backend.fastapi_service.core.security import create_access_token
from backend.fastapi_service.routers.assessments import _CASES_DB
from backend.fastapi_service.main import app


@pytest.fixture(scope="module")
def api_client():
    return TestClient(app)


@pytest.fixture(scope="module")
def patient_auth_token():
    return create_access_token({
        "uid": "pat-reg-701",
        "sub": "pat-reg-701",
        "role": "patient",
        "full_name": "سامي عبد الله",
        "clinic_id": "clinic-nile-chest"
    })


class TestContract1DeterministicZeroDriftInvariance:
    """CONTRACT 1: Verifies zero mathematical drift across repeated inferences with identical clinical inputs."""

    def test_repeated_inference_exact_mathematical_determinism(self):
        """Executing 300 repeated inferences must yield identical probabilities and attributions."""
        manager = get_model_manager()
        sample_case = {
            "spo2": 92.5,
            "temperature": 38.4,
            "respiratory_rate": 24,
            "heart_rate": 98,
            "chest_pain": False,
            "breathing_difficulty": True,
            "cough_severity": "moderate",
            "duration_days": 3
        }

        baseline = manager.predict(**sample_case)

        for i in range(300):
            repeated = manager.predict(**sample_case)

            assert repeated.predicted_pathology_en == baseline.predicted_pathology_en
            assert repeated.predicted_pathology_ar == baseline.predicted_pathology_ar
            assert repeated.risk_probability == baseline.risk_probability
            assert repeated.confidence_score == baseline.confidence_score
            assert repeated.is_critical_alert == baseline.is_critical_alert
            assert repeated.feature_attributions == baseline.feature_attributions
            assert repeated.model_version == baseline.model_version


class TestContract2FacadeAndMulticlassPathologyInvariance:
    """CONTRACT 2: Verifies ClinicalMlPredictor façade equivalence across all 5 multiclass pathologies."""

    @pytest.mark.parametrize("scenario_name,inputs,expected_en_keyword,expected_critical", [
        (
            "Acute Coronary Syndrome with Respiratory Compromise",
            {"spo2": 91.0, "temperature": 37.2, "respiratory_rate": 22, "heart_rate": 110, "chest_pain": True, "breathing_difficulty": True},
            "Coronary",
            True
        ),
        (
            "Acute Severe Hypoxemic Respiratory Failure",
            {"spo2": 88.0, "temperature": 39.0, "respiratory_rate": 30, "heart_rate": 120, "chest_pain": False, "breathing_difficulty": True},
            "Hypoxemic Respiratory Failure",
            True
        ),
        (
            "Community-Acquired Bronchopneumonia",
            {"spo2": 93.0, "temperature": 38.7, "respiratory_rate": 25, "heart_rate": 96, "chest_pain": False, "breathing_difficulty": False},
            "Bronchopneumonia",
            False
        ),
        (
            "Bronchial Asthma / COPD Exacerbation",
            {"spo2": 96.0, "temperature": 37.0, "respiratory_rate": 20, "heart_rate": 84, "chest_pain": False, "breathing_difficulty": True, "cough_severity": "severe"},
            "Asthma / COPD",
            False
        ),
        (
            "Acute Viral Upper Respiratory Infection",
            {"spo2": 98.0, "temperature": 36.8, "respiratory_rate": 16, "heart_rate": 72, "chest_pain": False, "breathing_difficulty": False, "cough_severity": "mild"},
            "Upper Respiratory",
            False
        )
    ])
    def test_multiclass_pathology_facade_contract_equivalence(
        self,
        scenario_name: str,
        inputs: Dict[str, Any],
        expected_en_keyword: str,
        expected_critical: bool
    ):
        manager = get_model_manager()
        manager_res = manager.predict(**inputs)
        facade_res = ClinicalMlPredictor.predict(**inputs)

        # 1. Output equivalence between Singleton and Façade
        assert manager_res.predicted_pathology_en == facade_res.predicted_pathology_en
        assert manager_res.predicted_pathology_ar == facade_res.predicted_pathology_ar
        assert manager_res.risk_probability == facade_res.risk_probability
        assert manager_res.is_critical_alert == facade_res.is_critical_alert
        assert manager_res.feature_attributions == facade_res.feature_attributions

        # 2. Clinical classification accuracy
        assert expected_en_keyword in manager_res.predicted_pathology_en
        assert manager_res.is_critical_alert is expected_critical


class TestContract3SchemaEvolutionAndSerializationInvariance:
    """CONTRACT 3: Verifies Pydantic schema serialization contracts expected by downstream database & UI."""

    def test_schema_model_dump_contract(self):
        manager = get_model_manager()
        result = manager.predict(spo2=94.0, temperature=38.1, respiratory_rate=21, heart_rate=88)

        dumped = result.model_dump()
        required_keys = [
            "predicted_pathology_ar",
            "predicted_pathology_en",
            "risk_probability",
            "confidence_score",
            "model_version",
            "feature_attributions",
            "recommended_clinical_path",
            "is_critical_alert"
        ]

        for k in required_keys:
            assert k in dumped, f"Required schema key '{k}' missing from serialized model dump"

        assert isinstance(dumped["feature_attributions"], dict)
        assert isinstance(dumped["risk_probability"], float)
        assert isinstance(dumped["is_critical_alert"], bool)
        assert 0.0 <= dumped["risk_probability"] <= 1.0


class TestContract4OptionalFeaturesAndBoundaryInvariance:
    """CONTRACT 4: Verifies handling of missing optional vitals, bounds clamping, and confidence scaling."""

    def test_missing_optional_vitals_confidence_contract(self):
        """When optional vitals (temp, rr, hr) are omitted, confidence score scales down gracefully."""
        manager = get_model_manager()

        full_vitals_res = manager.predict(
            spo2=96.0,
            temperature=37.0,
            respiratory_rate=18,
            heart_rate=78,
            duration_days=5
        )

        minimal_vitals_res = manager.predict(
            spo2=96.0,
            temperature=None,
            respiratory_rate=None,
            heart_rate=None,
            duration_days=5
        )

        assert full_vitals_res.confidence_score > minimal_vitals_res.confidence_score
        assert minimal_vitals_res.confidence_score >= 0.50, "Base confidence with SpO2 alone must be >= 0.50"

    def test_duration_days_boundary_invariance(self):
        manager = get_model_manager()

        res_day_1 = manager.predict(spo2=96.0, duration_days=1)
        res_day_90 = manager.predict(spo2=96.0, duration_days=90)
        res_clamped = manager.predict(spo2=96.0, duration_days=500)  # Clamped to 90

        assert res_day_1.confidence_score <= res_day_90.confidence_score
        assert res_clamped.confidence_score == res_day_90.confidence_score


class TestContract5HighThroughputConcurrencyInvariance:
    """CONTRACT 5: Verifies atomic telemetry counters and absence of race conditions under 100 parallel workers."""

    def test_parallel_inferences_atomic_consistency(self):
        manager = get_model_manager()
        initial_count = manager.get_memory_metrics()["inference_count"]
        concurrency_runs = 100

        def worker_task(idx: int):
            return manager.predict(
                spo2=88.0 + (idx % 12),
                temperature=36.5 + (idx % 4) * 0.5,
                respiratory_rate=16 + (idx % 10),
                heart_rate=70 + (idx % 30),
                chest_pain=(idx % 7 == 0),
                breathing_difficulty=(idx % 3 == 0)
            )

        with ThreadPoolExecutor(max_workers=25) as executor:
            futures = [executor.submit(worker_task, i) for i in range(concurrency_runs)]
            results = [f.result() for f in as_completed(futures)]

        assert len(results) == concurrency_runs
        final_count = manager.get_memory_metrics()["inference_count"]
        assert final_count == initial_count + concurrency_runs, f"Expected {initial_count + concurrency_runs}, got {final_count}"


class TestContract6MemoryFootprintStabilityInvariance:
    """CONTRACT 6: Verifies O(1) memory footprint without growth across 1,000 continuous inferences."""

    def test_memory_footprint_stability_across_large_batch(self):
        manager = get_model_manager()
        initial_bytes = manager.get_memory_metrics()["memory_footprint_bytes"]

        for i in range(1000):
            manager.predict(
                spo2=94.0,
                temperature=37.5,
                respiratory_rate=20,
                heart_rate=80,
                chest_pain=False,
                breathing_difficulty=False
            )

        final_bytes = manager.get_memory_metrics()["memory_footprint_bytes"]
        assert final_bytes == initial_bytes, f"Memory footprint leaked! Initial: {initial_bytes}, Final: {final_bytes}"


class TestContract7FastApiE2EPipelineAndHealthInvariance:
    """CONTRACT 7: Verifies end-to-end integration with FastAPI intake endpoint and health monitoring."""

    def test_e2e_assessment_submission_executes_singleton_ml(self, api_client, patient_auth_token):
        """Submitting an assessment via REST API must execute singleton ML and populate _CASES_DB."""
        payload = {
            "vitals": {
                "spo2": 89.0,
                "temperature": 39.2,
                "respiratory_rate": 28,
                "heart_rate": 115
            },
            "symptoms": {
                "cough_severity": "severe",
                "chest_pain": True,
                "breathing_difficulty": True,
                "duration_days": 4
            },
            "clinic_id": "clinic-nile-chest"
        }

        resp = api_client.post(
            "/api/v1/assessments/new",
            json=payload,
            headers={"Authorization": f"Bearer {patient_auth_token}"}
        )
        assert resp.status_code == 201, f"Expected 201 Created, got {resp.status_code}: {resp.text}"
        data = resp.json()
        assert "case_id" in data
        assert data["is_emergency"] is True
        case_id = data["case_id"]

        # Inspect persisted case record in repository
        assert case_id in _CASES_DB
        case_record = _CASES_DB[case_id]
        assert "ml_inference" in case_record
        ml_data = case_record["ml_inference"]
        assert ml_data["is_critical_alert"] is True
        assert "feature_attributions" in ml_data
        assert ml_data["feature_attributions"]["spo2_impact"] > 0

    def test_health_check_endpoint_contract_invariance(self, api_client):
        """Verifies backward compatibility of /health and /api/v1/health schemas."""
        resp = api_client.get("/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "healthy"
        assert "version" in data
        assert "service" in data
        assert "ml_model" in data
        assert data["ml_model"]["status"] == "ready"
        assert data["ml_model"]["preloaded"] is True
        assert data["ml_model"]["warmed_up"] is True
