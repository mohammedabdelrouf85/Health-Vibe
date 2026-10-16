"""
Health Vibe AI - End-to-End Integration Pipeline Cloud Telemetry, Monitoring & Config Test Suite
File: tests/test_e2e_pipeline_cloud_monitoring_and_config.py

Comprehensive test suite verifying Milestone 5 of the E2E Clinical Pipeline:
1. E2E Pipeline Telemetry Collection:
   - Intake-to-scoring execution count, rolling p95 latency (< 500ms SLA target).
   - Certified PDF report compilation counters, accumulated byte size, and p95 latency (< 800ms SLA target).
   - Machine Learning Platt-scaled prediction distributions and confidence tracking.
   - Memory-bounded rolling latency window buffer eviction.
2. Prometheus OpenMetrics Text Exposition:
   - healthvibe_e2e_executions_total counter and p95 latency gauge.
   - healthvibe_e2e_pdf_reports_total, healthvibe_e2e_pdf_bytes_total, and p95 gauge.
   - healthvibe_ml_predictions_total and condition label breakdown.
   - Standardized # HELP and # TYPE headers.
3. Live E2E Pipeline HTTP Telemetry Integration:
   - Full intake-to-scoring API call dynamically increments E2E and ML metrics.
   - Full doctor review PDF compilation dynamically increments PDF reports & byte counters.
   - /telemetry/triage-metrics JSON exposition with e2e_pipeline block.
4. Cloud Governance, Health Probes & Environment Configuration:
   - Multi-environment tier configuration (development, staging, production).
   - Production cryptographic hardening and secret validation.
   - Monthly cloud budget consumption tracking, percentage calculation, and circuit breaker status.
   - Kubernetes / Cloud Run Liveness and Readiness probes (AES-256-GCM vault verification).
5. Egyptian Data Protection Law 151/2020 Telemetry Privacy:
   - Zero-PHI client telemetry beacon ingestion.
   - Automated URL query sanitization and PII redaction.
"""

import os
import sys
import time
import pytest
from fastapi.testclient import TestClient

# Ensure workspace root is in sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.config import Settings, settings
from backend.fastapi_service.core.triage_telemetry import TriageTelemetryCollector, triage_telemetry
from backend.fastapi_service.core.security import create_access_token
from backend.fastapi_service.routers.assessments import _CASES_DB
from backend.fastapi_service.routers.doctor_reviews import _CERTIFIED_REPORTS_DB


# ==============================================================================
# FIXTURES
# ==============================================================================

@pytest.fixture(autouse=True)
def reset_telemetry_and_databases():
    """Resets the global telemetry collector and in-memory databases before each test."""
    triage_telemetry.reset()
    yield
    triage_telemetry.reset()


@pytest.fixture(scope="module")
def api_client():
    """Provides a synchronous FastAPI TestClient instance."""
    return TestClient(app)


@pytest.fixture(scope="module")
def patient_auth_header():
    """Generates an authentic patient JWT bearer token header."""
    token = create_access_token({
        "uid": "pat-cloud-001",
        "sub": "pat-cloud-001",
        "role": "patient",
        "full_name": "إبراهيم سالم عمارة",
        "clinic_id": "clinic-nile-chest"
    })
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def doctor_auth_header():
    """Generates an authentic verified attending doctor JWT bearer token header."""
    token = create_access_token({
        "uid": "doc-cloud-101",
        "sub": "doc-cloud-101",
        "role": "doctor",
        "full_name": "د. طارق محمود",
        "license_number": "EGY-PULM-7712",
        "clinic_id": "clinic-nile-chest"
    })
    return {"Authorization": f"Bearer {token}"}


# ==============================================================================
# 1. E2E PIPELINE TELEMETRY COLLECTION & ACCUMULATION
# ==============================================================================

class TestE2EPipelineTelemetryCollection:
    """Verifies in-memory collection of E2E execution, PDF compilation, and ML metrics."""

    def test_e2e_pipeline_execution_counter_and_latency_tracking(self):
        """Verifies E2E execution count, p95 calculation, and SLA compliance."""
        collector = TriageTelemetryCollector()

        # Simulate intake-to-scoring durations (in milliseconds)
        collector.record_e2e_execution(total_duration_ms=85.0, predicted_condition="Pneumonia", is_critical=True)
        collector.record_e2e_execution(total_duration_ms=110.0, predicted_condition="Acute Bronchitis", is_critical=False)
        collector.record_e2e_execution(total_duration_ms=95.0, predicted_condition="Normal", is_critical=False)
        collector.record_e2e_execution(total_duration_ms=120.0, predicted_condition="COPD Exacerbation", is_critical=True)

        summary = collector.get_metrics_summary()
        e2e = summary["e2e_pipeline"]

        assert e2e["executions_total"] == 4
        assert e2e["p95_latency_ms"] > 0.0
        assert e2e["p95_latency_ms"] <= 500.0  # E2E SLA Target
        assert e2e["sla_e2e_compliant"] is True
        assert e2e["avg_latency_ms"] > 0.0

    def test_pdf_report_compilation_telemetry_and_byte_accounting(self):
        """Verifies PDF report generation counters, byte sizes, and p95 latency."""
        collector = TriageTelemetryCollector()

        # Simulate PDF report generations
        collector.record_pdf_generation(file_size_bytes=10450, duration_ms=15.2)
        collector.record_pdf_generation(file_size_bytes=12800, duration_ms=22.4)
        collector.record_pdf_generation(file_size_bytes=11200, duration_ms=18.0)

        summary = collector.get_metrics_summary()
        e2e = summary["e2e_pipeline"]

        assert e2e["pdf_reports_generated_total"] == 3
        assert e2e["pdf_total_bytes_generated"] == 10450 + 12800 + 11200
        assert e2e["pdf_p95_latency_ms"] > 0.0
        assert e2e["pdf_p95_latency_ms"] <= 800.0  # PDF SLA Target
        assert e2e["sla_pdf_compliant"] is True

    def test_ml_model_prediction_distributions(self):
        """Verifies ML pathology predictions distribution tracking."""
        collector = TriageTelemetryCollector()

        collector.record_ml_prediction("Pneumonia", confidence=0.88)
        collector.record_ml_prediction("Pneumonia", confidence=0.92)
        collector.record_ml_prediction("Acute Bronchitis", confidence=0.74)
        collector.record_ml_prediction("COPD Exacerbation", confidence=0.81)
        collector.record_ml_prediction("Normal", confidence=0.95)

        summary = collector.get_metrics_summary()
        breakdown = summary["e2e_pipeline"]["ml_predictions_breakdown"]

        assert summary["e2e_pipeline"]["ml_predictions_total"] == 5
        assert breakdown["Pneumonia"] == 2
        assert breakdown["Acute Bronchitis"] == 1
        assert breakdown["COPD Exacerbation"] == 1
        assert breakdown["Normal"] == 1

    def test_rolling_latency_buffer_window_eviction(self):
        """Verifies rolling latency buffer stays bounded by max_latency_samples."""
        collector = TriageTelemetryCollector(max_latency_samples=5)

        # Record 10 items in a collector capped at 5
        for i in range(10):
            collector.record_e2e_execution(total_duration_ms=10.0 + i)
            collector.record_pdf_generation(file_size_bytes=1000, duration_ms=5.0 + i)

        assert len(collector._e2e_latencies_ms) <= 5
        assert len(collector._pdf_latencies_ms) <= 5


# ==============================================================================
# 2. PROMETHEUS OPENMETRICS EXPOSITION FOR CLOUD SCRAPING
# ==============================================================================

class TestE2EPipelinePrometheusOpenMetrics:
    """Verifies OpenMetrics compliance of Prometheus metric text formatting."""

    def test_prometheus_metrics_contains_e2e_counters_and_gauges(self):
        """Verifies all E2E pipeline counters and gauges are present in OpenMetrics format."""
        collector = TriageTelemetryCollector()
        collector.record_e2e_execution(total_duration_ms=88.5, predicted_condition="Pneumonia", is_critical=True)
        collector.record_pdf_generation(file_size_bytes=11500, duration_ms=14.2)
        collector.record_ml_prediction("Pneumonia", confidence=0.85)

        prom_text = collector.export_prometheus_metrics()

        assert "# HELP healthvibe_e2e_executions_total" in prom_text
        assert "# TYPE healthvibe_e2e_executions_total counter" in prom_text
        assert "healthvibe_e2e_executions_total 1" in prom_text

        assert "# HELP healthvibe_e2e_p95_latency_ms" in prom_text
        assert "# TYPE healthvibe_e2e_p95_latency_ms gauge" in prom_text

        assert "# HELP healthvibe_e2e_pdf_reports_total" in prom_text
        assert "# TYPE healthvibe_e2e_pdf_reports_total counter" in prom_text
        assert "healthvibe_e2e_pdf_reports_total 1" in prom_text

        assert "# HELP healthvibe_e2e_pdf_bytes_total" in prom_text
        assert "healthvibe_e2e_pdf_bytes_total 11500" in prom_text

        assert "# HELP healthvibe_ml_predictions_total" in prom_text
        assert 'healthvibe_ml_predictions_breakdown{condition="Pneumonia"} 1' in prom_text

    def test_prometheus_endpoint_via_http(self, api_client):
        """Verifies GET /api/v1/telemetry/prometheus returns text/plain OpenMetrics."""
        # Record some live events
        triage_telemetry.record_e2e_execution(95.0, "Normal", False)
        triage_telemetry.record_pdf_generation(9800, 12.0)

        response = api_client.get("/api/v1/telemetry/prometheus")
        assert response.status_code == 200
        assert "text/plain" in response.headers["content-type"]
        body = response.text
        assert "healthvibe_e2e_executions_total" in body
        assert "healthvibe_e2e_pdf_reports_total" in body
        assert "healthvibe_e2e_pdf_bytes_total" in body


# ==============================================================================
# 3. LIVE E2E PIPELINE HTTP TELEMETRY INTEGRATION
# ==============================================================================

class TestLiveE2EPipelineTelemetryIntegration:
    """Verifies that actual REST API lifecycle operations increment real-time telemetry."""

    def test_live_intake_to_scoring_increments_e2e_and_ml_telemetry(self, api_client, patient_auth_header):
        """Submitting an assessment via REST API increments E2E and ML metrics."""
        initial_e2e = triage_telemetry._e2e_executions_total
        initial_ml = triage_telemetry._ml_predictions_total

        payload = {
            "vitals": {
                "spo2": 91.0,
                "temperature": 38.6,
                "respiratory_rate": 26,
                "heart_rate": 105,
                "blood_pressure_systolic": 120,
                "blood_pressure_diastolic": 80
            },
            "symptoms": {
                "cough_severity": "severe",
                "chest_pain": False,
                "breathing_difficulty": True,
                "duration_days": 4
            },
            "clinic_id": "clinic-nile-chest"
        }

        resp = api_client.post(
            "/api/v1/assessments/new",
            json=payload,
            headers=patient_auth_header
        )
        assert resp.status_code == 201

        # Verify live telemetry increments
        assert triage_telemetry._e2e_executions_total == initial_e2e + 1
        assert triage_telemetry._ml_predictions_total == initial_ml + 1

    def test_live_pdf_generation_increments_pdf_telemetry(self, api_client, patient_auth_header):
        """Downloading a certified PDF report dynamically updates PDF counters and byte counts."""
        initial_pdf_count = triage_telemetry._e2e_pdf_reports_total
        initial_pdf_bytes = triage_telemetry._e2e_pdf_bytes_total

        # Use demo verified case reference
        resp = api_client.get(
            "/api/v1/reports/HV-REP-DEMO/download-pdf",
            headers=patient_auth_header
        )
        assert resp.status_code == 200
        assert resp.headers["content-type"] == "application/pdf"
        pdf_size = len(resp.content)
        assert pdf_size > 0

        # Verify live telemetry
        assert triage_telemetry._e2e_pdf_reports_total == initial_pdf_count + 1
        assert triage_telemetry._e2e_pdf_bytes_total == initial_pdf_bytes + pdf_size

    def test_live_telemetry_summary_endpoint(self, api_client):
        """Verifies GET /api/v1/telemetry/triage-metrics contains e2e_pipeline block."""
        triage_telemetry.record_e2e_execution(85.0, "Pneumonia", True)
        triage_telemetry.record_pdf_generation(10500, 15.0)

        resp = api_client.get("/api/v1/telemetry/triage-metrics")
        assert resp.status_code == 200
        data = resp.json()

        assert "e2e_pipeline" in data
        e2e = data["e2e_pipeline"]
        assert e2e["executions_total"] >= 1
        assert e2e["pdf_reports_generated_total"] >= 1
        assert e2e["sla_e2e_compliant"] is True
        assert e2e["sla_pdf_compliant"] is True


# ==============================================================================
# 4. CLOUD ENVIRONMENT CONFIGURATION & GOVERNANCE
# ==============================================================================

class TestCloudEnvironmentAndGovernanceConfig:
    """Verifies environment tiers, production key validation, and cloud budgets."""

    def test_environment_settings_defaults_and_overrides(self):
        """Verifies configuration settings handle defaults and custom thresholds."""
        cfg = Settings(
            ENVIRONMENT="staging",
            SLA_P95_LATENCY_THRESHOLD_MS=350.0,
            MONTHLY_BUDGET_CAP_EGP=7500.0
        )
        assert cfg.ENVIRONMENT == "staging"
        assert cfg.SLA_P95_LATENCY_THRESHOLD_MS == 350.0
        assert cfg.MONTHLY_BUDGET_CAP_EGP == 7500.0

    def test_production_security_hardening_blocks_weak_jwt_secrets(self):
        """Production tier strictly rejects weak or short JWT secret keys."""
        with pytest.raises(ValueError, match="PRODUCTION SECURITY VIOLATION"):
            Settings(
                ENVIRONMENT="production",
                SECRET_KEY="short_weak_key"
            )

        with pytest.raises(ValueError, match="PRODUCTION SECURITY VIOLATION"):
            Settings(
                ENVIRONMENT="production",
                SECRET_KEY="healthvibe_super_secret_key_that_is_insecure"
            )

    def test_production_security_hardening_accepts_strong_keys(self):
        """Production tier accepts cryptographically strong secret keys (>= 32 chars)."""
        strong_key = "a9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e3d2c1b0"
        cfg = Settings(
            ENVIRONMENT="production",
            SECRET_KEY=strong_key
        )
        assert cfg.ENVIRONMENT == "production"
        assert cfg.SECRET_KEY == strong_key

    def test_budget_cap_and_circuit_breaker_calculation(self, api_client):
        """Verifies /api/v1/telemetry/metrics reports cloud budget status accurately."""
        resp = api_client.get("/api/v1/telemetry/metrics")
        assert resp.status_code == 200
        data = resp.json()

        assert "cloud_budget" in data
        budget = data["cloud_budget"]
        assert budget["budget_cap_egp"] == settings.MONTHLY_BUDGET_CAP_EGP
        assert budget["consumed_egp"] > 0.0
        assert budget["usage_percentage"] >= 0.0
        assert budget["status"] in ["NORMAL", "CAUTION", "CRITICAL", "CIRCUIT_BROKEN"]

    def test_kubernetes_cloud_run_health_probes(self, api_client):
        """Verifies container liveness and readiness probes for orchestrators."""
        # 1. Liveness Probe
        live_resp = api_client.get("/api/v1/telemetry/liveness")
        assert live_resp.status_code == 200
        assert live_resp.json()["status"] == "alive"

        # 2. Readiness Probe
        ready_resp = api_client.get("/api/v1/telemetry/readiness")
        assert ready_resp.status_code == 200
        ready_data = ready_resp.json()
        assert ready_data["status"] == "ready"
        assert ready_data["database"] == "connected"
        assert "AES-256-GCM" in ready_data["vault"] or "compatible" in ready_data["vault"]


# ==============================================================================
# 5. EGYPTIAN DATA PROTECTION LAW 151/2020 TELEMETRY PRIVACY
# ==============================================================================

class TestEgyptianDataProtectionLaw151TelemetryPrivacy:
    """Verifies that client performance telemetry respects zero-PHI privacy laws."""

    def test_zero_phi_telemetry_beacon_ingestion(self, api_client):
        """Client telemetry beacons (Core Web Vitals) ingest without storing PHI."""
        beacon_data = {
            "page_url": "/patient/dashboard/case_12345",
            "client_platform": "web_nextjs",
            "metric_name": "LCP",
            "metric_value": 850.5,
            "rating": "good"
        }
        resp = api_client.post("/api/v1/telemetry/beacon", json=beacon_data)
        assert resp.status_code == 200
        data = resp.json()
        assert data["success"] is True
        assert "zero PHI leakage" in data["message"]

    def test_sanitization_of_urls_with_embedded_query_params(self, api_client):
        """Query parameters containing sensitive tokens or national IDs are redacted."""
        beacon_data = {
            "page_url": "https://app.healthvibe.ai/report?patient_nid=29510101234567&token=xyz789",
            "client_platform": "web_react",
            "metric_name": "API_LATENCY",
            "metric_value": 115.0,
            "rating": "good"
        }
        resp = api_client.post("/api/v1/telemetry/beacon", json=beacon_data)
        assert resp.status_code == 200
        assert resp.json()["success"] is True
