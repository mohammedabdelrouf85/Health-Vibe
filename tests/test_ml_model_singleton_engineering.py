"""
Health Vibe AI - Machine Learning Model Singleton & Preloaded Memory Architecture Test Suite
Track 1: Architectural Component Construction & Core Engineering Standards
Verifies:
  1. Thread-safe Double-Checked Locking Singleton Pattern for RespiratoryModelManager.
  2. Single shared memory instance across all threads (id invariance).
  3. Preloading and synthetic warmup eliminating cold starts.
  4. Memory footprint tracking and telemetry observability metrics.
  5. Strict Zero-PHI isolation: stateless inference without data retention.
  6. Concurrent multi-threaded stress resilience and atomic counters.
  7. 100% backward compatibility with ClinicalMlPredictor façade.
  8. Integration with FastAPI REST health and assessment endpoints.
"""

import sys
import time
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import List, Set
import pytest
from fastapi.testclient import TestClient

from backend.fastapi_service.core.ml_model import (
    RespiratoryModelManager,
    get_model_manager,
    ClinicalMlPredictor,
    MlPredictionResult
)
from backend.fastapi_service.main import app


class TestSingletonIdentityAndDoubleCheckedLocking:
    """Verifies strict Singleton identity and thread safety under initialization contention."""

    def test_singleton_identity_and_shared_memory(self):
        """Verifies that multiple accessor calls return the exact same instance in memory."""
        manager1 = RespiratoryModelManager.get_instance()
        manager2 = RespiratoryModelManager.get_instance()
        manager3 = get_model_manager()
        manager4 = ClinicalMlPredictor.get_manager()

        assert manager1 is manager2, "RespiratoryModelManager must return the exact same singleton instance"
        assert manager2 is manager3, "get_model_manager() must return the singleton instance"
        assert manager3 is manager4, "ClinicalMlPredictor.get_manager() must return the singleton instance"
        assert id(manager1) == id(manager2) == id(manager3) == id(manager4)

    def test_concurrent_initialization_double_checked_locking(self):
        """
        Simulates extreme race conditions during startup: 50 concurrent threads
        accessing get_instance() simultaneously on a clean state.
        All threads MUST obtain the identical instance object.
        """
        # Reset instance to simulate cold startup
        RespiratoryModelManager.reset_instance()

        instances: List[RespiratoryModelManager] = []
        instance_ids: Set[int] = set()
        barrier = threading.Barrier(50)

        def worker():
            barrier.wait()  # Synchronize all threads to fire simultaneously
            inst = RespiratoryModelManager.get_instance()
            return inst

        with ThreadPoolExecutor(max_workers=50) as executor:
            futures = [executor.submit(worker) for _ in range(50)]
            for f in as_completed(futures):
                inst = f.result()
                instances.append(inst)
                instance_ids.add(id(inst))

        assert len(instance_ids) == 1, f"Expected exactly 1 singleton instance across all threads, got {len(instance_ids)}"
        assert len(instances) == 50
        first_id = instance_ids.pop()
        assert id(RespiratoryModelManager.get_instance()) == first_id


class TestPreloadAndWarmupLifecycle:
    """Verifies preloading weights, memory footprint, and synthetic warm-up."""

    def test_preload_idempotency(self):
        """Calling preload() multiple times must be idempotent without mutating timestamp or memory leak."""
        manager = RespiratoryModelManager.get_instance()
        assert manager.is_preloaded() is True

        timestamp_before = manager.get_memory_metrics()["load_timestamp"]
        mem_before = manager.get_memory_metrics()["memory_footprint_bytes"]

        # Call preload repeatedly
        manager.preload()
        manager.preload()

        metrics_after = manager.get_memory_metrics()
        assert metrics_after["load_timestamp"] == timestamp_before, "Preload must be idempotent and preserve load timestamp"
        assert metrics_after["memory_footprint_bytes"] == mem_before, "Memory footprint must remain constant across preload calls"

    def test_warmup_execution_and_cold_start_elimination(self):
        """Verifies synthetic warmup runs across clinical scenarios and eliminates cold start latency."""
        manager = RespiratoryModelManager.get_instance()
        warmup_report = manager.warmup(synthetic_samples=6)

        assert warmup_report["status"] == "ready"
        assert warmup_report["samples_executed"] == 6
        assert warmup_report["warmup_duration_ms"] >= 0.0
        assert manager.is_warmed_up() is True

        # First real request must execute with sub-millisecond or low latency (< 10ms)
        t0 = time.perf_counter()
        result = manager.predict(spo2=96.0, temperature=37.0, respiratory_rate=18, heart_rate=78)
        lat_ms = (time.perf_counter() - t0) * 1000.0

        assert isinstance(result, MlPredictionResult)
        assert lat_ms < 10.0, f"Cold start latency exceeded threshold: {lat_ms:.2f}ms"


class TestZeroPhiAndStatelessInference:
    """Verifies strict Zero-PHI isolation: the model container maintains pure stateless inference."""

    def test_no_patient_state_retention_in_singleton(self):
        """
        Assures that sensitive clinical parameters (SpO2, symptoms, patient context)
        are NOT persisted as attributes on the singleton instance.
        """
        manager = RespiratoryModelManager.get_instance()

        # Execute high-risk assessment
        res_critical = manager.predict(
            spo2=86.0,
            temperature=39.5,
            respiratory_rate=32,
            heart_rate=125,
            chest_pain=True,
            breathing_difficulty=True,
            cough_severity="severe",
            duration_days=7
        )
        assert res_critical.is_critical_alert is True

        # Inspect singleton attributes
        instance_dict = vars(manager)
        forbidden_keys = {"spo2", "temperature", "respiratory_rate", "heart_rate", "chest_pain", "patient_id", "case_id"}
        for key in forbidden_keys:
            assert key not in instance_dict, f"PHI or clinical parameter '{key}' found leaked on singleton instance!"

        # Execute second mild assessment
        res_mild = manager.predict(
            spo2=98.0,
            temperature=36.8,
            respiratory_rate=16,
            heart_rate=72,
            chest_pain=False,
            breathing_difficulty=False
        )
        assert res_mild.is_critical_alert is False
        assert "Upper Respiratory" in res_mild.predicted_pathology_en


class TestMemoryMetricsAndObservability:
    """Verifies memory metrics calculation and cloud telemetry payload generation."""

    def test_memory_metrics_structure_and_bounds(self):
        manager = RespiratoryModelManager.get_instance()
        metrics = manager.get_memory_metrics()

        assert metrics["architecture"] == "Singleton Shared Memory Preloaded Container"
        assert metrics["is_preloaded"] is True
        assert metrics["memory_footprint_bytes"] > 0
        assert metrics["memory_footprint_kb"] == round(metrics["memory_footprint_bytes"] / 1024.0, 2)
        assert metrics["memory_footprint_mb"] == round(metrics["memory_footprint_bytes"] / (1024.0 * 1024.0), 4)
        assert metrics["shared_memory_singleton"] is True
        assert metrics["zero_phi_enforced"] is True
        assert metrics["feature_weights_count"] == 7
        assert metrics["calibration_temperature"] == 1.25

    def test_telemetry_metrics_summary(self):
        manager = RespiratoryModelManager.get_instance()
        telemetry = manager.get_telemetry_metrics()

        assert telemetry["status"] == "ready"
        assert telemetry["preloaded"] is True
        assert telemetry["warmed_up"] is True
        assert telemetry["memory_mb"] > 0
        assert "inference_count" in telemetry
        assert "avg_latency_ms" in telemetry


class TestConcurrentInferenceAndThreadSafety:
    """Verifies atomic inference counter and concurrent thread-safety under heavy parallel load."""

    def test_concurrent_inferences_atomic_counter(self):
        manager = RespiratoryModelManager.get_instance()
        initial_count = manager.get_memory_metrics()["inference_count"]
        iterations = 100

        def run_inference(idx: int):
            return manager.predict(
                spo2=90.0 + (idx % 10),
                temperature=37.0 + (idx % 3) * 0.5,
                respiratory_rate=18 + (idx % 12),
                heart_rate=75 + (idx % 30)
            )

        with ThreadPoolExecutor(max_workers=20) as executor:
            futures = [executor.submit(run_inference, i) for i in range(iterations)]
            results = [f.result() for f in as_completed(futures)]

        assert len(results) == iterations
        final_count = manager.get_memory_metrics()["inference_count"]
        assert final_count == initial_count + iterations, f"Expected {initial_count + iterations}, got {final_count}"


class TestBackwardCompatibilityFacade:
    """Verifies that ClinicalMlPredictor continues to function identically as a façade."""

    def test_facade_delegates_to_singleton_with_identical_output(self):
        sample = {
            "spo2": 91.5,
            "temperature": 38.6,
            "respiratory_rate": 26,
            "heart_rate": 105,
            "chest_pain": False,
            "breathing_difficulty": True,
            "cough_severity": "moderate",
            "duration_days": 3
        }

        manager_res = get_model_manager().predict(**sample)
        facade_res = ClinicalMlPredictor.predict(**sample)

        assert manager_res.predicted_pathology_en == facade_res.predicted_pathology_en
        assert manager_res.predicted_pathology_ar == facade_res.predicted_pathology_ar
        assert manager_res.risk_probability == facade_res.risk_probability
        assert manager_res.confidence_score == facade_res.confidence_score
        assert manager_res.is_critical_alert == facade_res.is_critical_alert
        assert manager_res.feature_attributions == facade_res.feature_attributions


class TestFastApiRestEndpointsIntegration:
    """Verifies FastAPI health check endpoints exposing ML model singleton metrics."""

    @pytest.fixture
    def client(self):
        return TestClient(app)

    def test_health_endpoint_includes_ml_model_telemetry(self, client):
        resp = client.get("/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "healthy"
        assert "ml_model" in data
        assert data["ml_model"]["status"] == "ready"
        assert data["ml_model"]["preloaded"] is True

    def test_ml_model_dedicated_health_endpoint(self, client):
        resp = client.get("/health/ml-model")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "ready"
        assert "metrics" in data
        metrics = data["metrics"]
        assert metrics["architecture"] == "Singleton Shared Memory Preloaded Container"
        assert metrics["is_preloaded"] is True
        assert metrics["memory_footprint_bytes"] > 0
        assert metrics["shared_memory_singleton"] is True

    def test_v1_ml_model_dedicated_health_endpoint(self, client):
        resp = client.get("/api/v1/health/ml-model")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "ready"
        assert data["metrics"]["zero_phi_enforced"] is True
