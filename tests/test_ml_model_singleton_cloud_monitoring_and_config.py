"""
Health Vibe AI - Machine Learning Model Singleton & Cloud Observability Test Suite
Track 5: Environment Configuration & Cloud Telemetry / Prometheus KPI Monitoring
Verifies:
  1. Complete environment variable parsing and configuration fallback mechanisms.
  2. OpenMetrics / Prometheus exporter exposition for ML model container metrics.
  3. Structured cloud telemetry integration (/telemetry/triage-metrics, /health).
  4. SLA latency and memory boundary alert checks against cloud thresholds.
  5. Privacy-preserving metric masking on unauthenticated health probes.
  6. Real-time counter incrementation across live inference requests.
  7. Cryptographic integrity status and tamper telemetry alerting.
"""

import os
import re
import pytest
from fastapi.testclient import TestClient

from backend.fastapi_service.config import Settings, settings
from backend.fastapi_service.core.ml_model import (
    RespiratoryModelManager,
    get_model_manager,
    ClinicalMlPredictor
)
from backend.fastapi_service.core.triage_telemetry import triage_telemetry
from backend.fastapi_service.main import app


@pytest.fixture(scope="module")
def api_client():
    """Module-level TestClient for FastAPI endpoints."""
    with TestClient(app) as client:
        yield client


class TestMlModelEnvironmentConfiguration:
    """Verifies environment variables parsing and fallback safety for ML model container."""

    def test_default_settings_fallbacks(self):
        """Verifies default values are loaded when environment variables are not explicitly set."""
        test_settings = Settings()
        assert test_settings.ML_MODEL_PRELOAD_ON_BOOT is True
        assert test_settings.ML_MODEL_SYNTHETIC_WARMUP_PASSES == 3
        assert test_settings.ML_MODEL_CALIBRATION_TEMPERATURE == 1.25
        assert test_settings.ML_MODEL_INTEGRITY_CHECK_ENABLED is True
        assert test_settings.ML_MODEL_MAX_LATENCY_THRESHOLD_MS == 15.0
        assert test_settings.ML_MODEL_MEMORY_ALERT_THRESHOLD_MB == 50.0
        assert test_settings.ML_MODEL_PROMETHEUS_METRICS_ENABLED is True
        assert test_settings.ML_MODEL_DIAGNOSTIC_AUTH_REQUIRED is True

    def test_custom_environment_variable_overrides(self, monkeypatch):
        """Verifies settings correctly ingest customized cloud environment variables."""
        monkeypatch.setenv("ML_MODEL_PRELOAD_ON_BOOT", "false")
        monkeypatch.setenv("ML_MODEL_SYNTHETIC_WARMUP_PASSES", "7")
        monkeypatch.setenv("ML_MODEL_CALIBRATION_TEMPERATURE", "1.40")
        monkeypatch.setenv("ML_MODEL_INTEGRITY_CHECK_ENABLED", "false")
        monkeypatch.setenv("ML_MODEL_MAX_LATENCY_THRESHOLD_MS", "25.5")
        monkeypatch.setenv("ML_MODEL_MEMORY_ALERT_THRESHOLD_MB", "100.0")
        monkeypatch.setenv("ML_MODEL_PROMETHEUS_METRICS_ENABLED", "false")
        monkeypatch.setenv("ML_MODEL_DIAGNOSTIC_AUTH_REQUIRED", "false")
        monkeypatch.setenv("ML_MODEL_TAMPER_ALERT_WEBHOOK_URL", "https://alert.healthvibe.internal/ml-tamper")

        custom_settings = Settings()
        assert custom_settings.ML_MODEL_PRELOAD_ON_BOOT is False
        assert custom_settings.ML_MODEL_SYNTHETIC_WARMUP_PASSES == 7
        assert custom_settings.ML_MODEL_CALIBRATION_TEMPERATURE == 1.40
        assert custom_settings.ML_MODEL_INTEGRITY_CHECK_ENABLED is False
        assert custom_settings.ML_MODEL_MAX_LATENCY_THRESHOLD_MS == 25.5
        assert custom_settings.ML_MODEL_MEMORY_ALERT_THRESHOLD_MB == 100.0
        assert custom_settings.ML_MODEL_PROMETHEUS_METRICS_ENABLED is False
        assert custom_settings.ML_MODEL_DIAGNOSTIC_AUTH_REQUIRED is False
        assert custom_settings.ML_MODEL_TAMPER_ALERT_WEBHOOK_URL == "https://alert.healthvibe.internal/ml-tamper"


class TestPrometheusOpenMetricsExposition:
    """Verifies Prometheus exposition format for ML model container KPIs."""

    def test_prometheus_endpoint_ml_metrics_structure(self, api_client):
        """GET /api/v1/telemetry/prometheus must return valid OpenMetrics format for ML model."""
        res = api_client.get("/api/v1/telemetry/prometheus")
        assert res.status_code == 200
        assert "text/plain" in res.headers.get("content-type", "")
        text = res.text

        # Verify Help and Type headers
        expected_metrics = [
            ("healthvibe_ml_model_memory_bytes", "gauge"),
            ("healthvibe_ml_model_is_preloaded", "gauge"),
            ("healthvibe_ml_model_is_warmed_up", "gauge"),
            ("healthvibe_ml_model_integrity_verified", "gauge"),
            ("healthvibe_ml_model_inferences_total", "counter"),
            ("healthvibe_ml_model_avg_latency_ms", "gauge")
        ]

        for metric_name, metric_type in expected_metrics:
            assert f"# HELP {metric_name}" in text, f"Missing HELP for {metric_name}"
            assert f"# TYPE {metric_name} {metric_type}" in text, f"Missing TYPE for {metric_name}"

    def test_prometheus_ml_metric_values_conformity(self, api_client):
        """Validates that ML model Prometheus values are syntactically and semantically valid numbers."""
        res = api_client.get("/api/v1/telemetry/prometheus")
        text = res.text

        # Test preloaded flag is 1
        match_preloaded = re.search(r"^healthvibe_ml_model_is_preloaded (\d+)", text, re.MULTILINE)
        assert match_preloaded is not None
        assert match_preloaded.group(1) == "1"

        # Test integrity verified is 1
        match_integrity = re.search(r"^healthvibe_ml_model_integrity_verified (\d+)", text, re.MULTILINE)
        assert match_integrity is not None
        assert match_integrity.group(1) == "1"

        # Test memory bytes is a positive integer
        match_mem = re.search(r"^healthvibe_ml_model_memory_bytes (\d+)", text, re.MULTILINE)
        assert match_mem is not None
        assert int(match_mem.group(1)) > 0

        # Test inference count is non-negative
        match_count = re.search(r"^healthvibe_ml_model_inferences_total (\d+)", text, re.MULTILINE)
        assert match_count is not None
        assert int(match_count.group(1)) >= 0

        # Test avg latency is non-negative float
        match_lat = re.search(r"^healthvibe_ml_model_avg_latency_ms ([\d\.]+)", text, re.MULTILINE)
        assert match_lat is not None
        assert float(match_lat.group(1)) >= 0.0

    def test_live_inference_increments_prometheus_counter(self, api_client):
        """Executes a live inference and checks that Prometheus counter increments."""
        # Query current counter
        res_before = api_client.get("/api/v1/telemetry/prometheus")
        match_before = re.search(r"^healthvibe_ml_model_inferences_total (\d+)", res_before.text, re.MULTILINE)
        count_before = int(match_before.group(1)) if match_before else 0

        # Run direct prediction
        mgr = get_model_manager()
        mgr.predict_with_tenant_isolation(
            spo2=96.0,
            temperature=37.0,
            respiratory_rate=18,
            heart_rate=76,
            tenant_id="telemetry_test_org"
        )

        res_after = api_client.get("/api/v1/telemetry/prometheus")
        match_after = re.search(r"^healthvibe_ml_model_inferences_total (\d+)", res_after.text, re.MULTILINE)
        count_after = int(match_after.group(1)) if match_after else 0

        assert count_after >= count_before + 1


class TestStructuredCloudTelemetryAndHealthProbes:
    """Verifies structured telemetry endpoints and privacy-preserving masking."""

    def test_triage_metrics_endpoint_includes_ml_model_block(self, api_client):
        """GET /api/v1/telemetry/triage-metrics includes ml_model telemetry block."""
        res = api_client.get("/api/v1/telemetry/triage-metrics")
        assert res.status_code == 200
        data = res.json()

        assert "ml_model" in data
        ml_data = data["ml_model"]
        assert ml_data["status"] == "ready"
        assert ml_data["preloaded"] is True
        assert "memory_mb" in ml_data
        assert "inference_count" in ml_data

    def test_root_health_endpoint_includes_ml_telemetry(self, api_client):
        """GET /health and GET /api/v1/health return ML model telemetry status."""
        for endpoint in ["/health", "/api/v1/health"]:
            res = api_client.get(endpoint)
            assert res.status_code == 200
            data = res.json()
            assert data["status"] == "healthy"
            assert "ml_model" in data
            assert data["ml_model"]["preloaded"] is True

    def test_unauthenticated_ml_health_endpoint_masks_integrity_hash(self, api_client):
        """GET /health/ml-model masks deep SHA-256 weight hash for unauthenticated callers."""
        res = api_client.get("/health/ml-model")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "ready"
        assert data["cryptographic_integrity"] == "verified"
        assert "metrics" in data
        assert "[MASKED]" in data["metrics"]["integrity_hash"]

    def test_authenticated_ml_health_endpoint_reveals_integrity_hash(self, api_client):
        """GET /health/ml-model with Bearer token reveals full cryptographic hash for SOC audits."""
        headers = {"Authorization": "Bearer admin_soc_audit_token_2026"}
        res = api_client.get("/health/ml-model", headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert "[MASKED]" not in data["metrics"]["integrity_hash"]
        assert len(data["metrics"]["integrity_hash"]) == 64


class TestCloudSLABoundariesAndAlerting:
    """Verifies cloud threshold compliance for latency SLAs and memory caps."""

    def test_ml_model_memory_well_below_cloud_alert_threshold(self):
        """Preloaded ML model must consume substantially less than ML_MODEL_MEMORY_ALERT_THRESHOLD_MB (50MB)."""
        mgr = get_model_manager()
        metrics = mgr.get_memory_metrics()
        mem_mb = metrics["memory_footprint_mb"]

        # Expected to be well under 1MB (in fact under 0.1MB)
        assert mem_mb < settings.ML_MODEL_MEMORY_ALERT_THRESHOLD_MB
        assert mem_mb < 2.0, f"ML model footprint unexpectedly large: {mem_mb} MB"

    def test_ml_model_latency_well_below_cloud_sla_threshold(self):
        """Single inference latency must be substantially lower than ML_MODEL_MAX_LATENCY_THRESHOLD_MS (15ms)."""
        mgr = get_model_manager()
        res = mgr.predict_with_tenant_isolation(
            spo2=94.0,
            temperature=38.5,
            respiratory_rate=24,
            heart_rate=105,
            tenant_id="sla_verification_test"
        )
        assert res.risk_probability > 0.0

        metrics = mgr.get_memory_metrics()
        last_latency = metrics["last_inference_latency_ms"]
        assert last_latency < settings.ML_MODEL_MAX_LATENCY_THRESHOLD_MS, (
            f"Latency {last_latency}ms breached cloud threshold {settings.ML_MODEL_MAX_LATENCY_THRESHOLD_MS}ms"
        )
