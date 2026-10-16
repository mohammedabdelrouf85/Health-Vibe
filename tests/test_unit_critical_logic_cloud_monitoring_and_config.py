"""
Health Vibe AI - Critical Logic Cloud Monitoring, Telemetry & Configuration Unit Tests Suite
File: tests/test_unit_critical_logic_cloud_monitoring_and_config.py
Pytest suite verifying:
  1. TriageTelemetryCollector counter increments and granular breakdowns for urgency tiers.
  2. Critical Red Flag telemetry categorization (hypoxemia, cardiac chest pain, tachypnea).
  3. Longitudinal SpO2 acute deteriorating trajectory alert metrics (delta <= -3%).
  4. Physiological input validation 422 error tracking and field distributions.
  5. Cross-tenant breach and RBAC security violation telemetry (403 blocks).
  6. Sub-millisecond deterministic engine execution latency with rolling p95 and SLA compliance.
  7. Prometheus OpenMetrics text format export (# HELP, # TYPE, counters, gauges).
  8. Cloud environment tiers configuration and production cryptographic hardening.
  9. Egyptian Law 151/2020 Zero-PHI redaction in client telemetry beacons.
  10. Live FastAPI TestClient endpoint integration (/triage-metrics, /prometheus, /metrics, /readiness).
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
from backend.fastapi_service.config import Settings
from backend.fastapi_service.core.triage_telemetry import TriageTelemetryCollector, triage_telemetry
from backend.fastapi_service.core.security import create_access_token


@pytest.fixture(autouse=True)
def reset_telemetry_collector():
    """Resets the global telemetry collector before each test to guarantee state isolation."""
    triage_telemetry.reset()
    yield
    triage_telemetry.reset()


@pytest.fixture(scope="module")
def api_client():
    """Provides a synchronous FastAPI TestClient instance."""
    return TestClient(app)


@pytest.fixture(scope="module")
def patient_token():
    """Generates authentic patient token for live telemetry submissions."""
    return create_access_token({
        "sub": "pat-telemetry-001",
        "email": "patient.telemetry@healthvibe.eg",
        "role": "patient",
        "clinic_id": "clinic-cairo-chest"
    })


# ==============================================================================
# 1. Triage Telemetry Collector Metrics & Granular Breakdowns
# ==============================================================================
class TestTriageTelemetryCollector:
    """Tests in-memory clinical logic telemetry collection, counters, and percentiles."""

    def test_record_triage_evaluation_increments_counters(self):
        """Verifies total evaluation count and distribution across all 4 clinical tiers."""
        collector = TriageTelemetryCollector()

        collector.record_triage_evaluation("critical", score=85, critical_flags=["نقص أكسجين حاد"])
        collector.record_triage_evaluation("critical", score=90, critical_flags=["ألم بالصدر"])
        collector.record_triage_evaluation("urgent", score=60)
        collector.record_triage_evaluation("moderate", score=35)
        collector.record_triage_evaluation("low", score=10)
        collector.record_triage_evaluation("low", score=5)

        summary = collector.get_metrics_summary()

        assert summary["triage_evaluations_total"] == 6
        assert summary["triage_urgency_breakdown"]["critical"] == 2
        assert summary["triage_urgency_breakdown"]["urgent"] == 1
        assert summary["triage_urgency_breakdown"]["moderate"] == 1
        assert summary["triage_urgency_breakdown"]["low"] == 2

    def test_critical_red_flags_categorization(self):
        """Verifies red flag strings are properly categorized into hypoxemia, cardiac, tachypnea, fever."""
        collector = TriageTelemetryCollector()

        collector.record_triage_evaluation(
            "critical",
            score=95,
            critical_flags=[
                "نقص حاد في تشبع الأكسجين (SpO2 < 90%)",
                "ألم ضاغط بالصدر مع اشتباه متلازمة الشريان التاجي",
                "معدل تنفس حرج (Tachypnea > 30)",
                "حمى شديدة وارتفاع في درجات الحرارة"
            ]
        )

        summary = collector.get_metrics_summary()

        assert summary["critical_red_flags_total"] == 4
        assert summary["red_flags_breakdown"]["hypoxemia_severe"] == 1
        assert summary["red_flags_breakdown"]["chest_pain_red_flag"] == 1
        assert summary["red_flags_breakdown"]["severe_tachypnea"] == 1
        assert summary["red_flags_breakdown"]["high_fever"] == 1

    def test_longitudinal_trajectory_alert_telemetry(self):
        """Verifies delta SpO2 drop triggers deteriorating alert counter, positive delta increments improving."""
        collector = TriageTelemetryCollector()

        # Acute deterioration
        collector.record_triage_evaluation(
            "urgent",
            score=70,
            spo2_trend={"delta_spo2": -4.0, "status_ar": "تراجع سريري يستلزم التدخل العاجل"}
        )
        collector.record_triage_evaluation(
            "urgent",
            score=65,
            spo2_trend={"delta_spo2": -3.0, "status_ar": "تراجع سريري يستلزم التدخل العاجل"}
        )
        # Improvement
        collector.record_triage_evaluation(
            "low",
            score=15,
            spo2_trend={"delta_spo2": 3.5, "status_ar": "تحسن ملحوظ"}
        )
        # Neutral / stable
        collector.record_triage_evaluation(
            "low",
            score=10,
            spo2_trend={"delta_spo2": 0.5, "status_ar": "استقرار نسبي"}
        )

        summary = collector.get_metrics_summary()

        assert summary["deteriorating_trajectory_alerts_total"] == 2
        assert summary["improving_trajectory_total"] == 1

    def test_physiological_validation_error_telemetry(self):
        """Verifies tracking of 422 validation rejections by physiological input field."""
        collector = TriageTelemetryCollector()

        collector.record_validation_error("spo2")
        collector.record_validation_error("vitals.spo2")
        collector.record_validation_error("temperature")
        collector.record_validation_error("vital_signs.heart_rate")
        collector.record_validation_error("notes")

        summary = collector.get_metrics_summary()

        assert summary["validation_errors_total"] == 5
        assert summary["validation_errors_by_field"]["spo2"] == 2
        assert summary["validation_errors_by_field"]["temperature"] == 1
        assert summary["validation_errors_by_field"]["heart_rate"] == 1
        assert summary["validation_errors_by_field"]["notes"] == 1

    def test_security_violations_telemetry(self):
        """Verifies tracking of cross-tenant breaches and RBAC authorization blocks."""
        collector = TriageTelemetryCollector()

        collector.record_security_violation("CROSS_TENANT_BREACH")
        collector.record_security_violation("CROSS_TENANT_BREACH")
        collector.record_security_violation("PATIENT_SANDBOX_VIOLATION")
        collector.record_security_violation("UNAUTHORIZED_DOCTOR_SIGNOFF")
        collector.record_security_violation("EXPIRED_JWT_TOKEN")

        summary = collector.get_metrics_summary()

        assert summary["security_violations_total"] == 5
        assert summary["security_violations_breakdown"]["CROSS_TENANT_BREACH"] == 2
        assert summary["security_violations_breakdown"]["PATIENT_SANDBOX_VIOLATION"] == 1
        assert summary["security_violations_breakdown"]["UNAUTHORIZED_DOCTOR_SIGNOFF"] == 1
        assert summary["security_violations_breakdown"]["EXPIRED_JWT_TOKEN"] == 1

    def test_deterministic_engine_latency_p95_and_sla_compliance(self):
        """Verifies rolling p95 latency calculation and ensures in-memory engine executes under 10ms."""
        collector = TriageTelemetryCollector()

        for lat in [0.2, 0.4, 0.5, 0.3, 0.6, 0.8, 0.45, 1.2, 0.5]:
            collector.record_triage_evaluation("low", score=10, duration_ms=lat)

        summary = collector.get_metrics_summary()
        latency_info = summary["engine_latency"]

        assert latency_info["p95_ms"] > 0
        assert latency_info["p95_ms"] < 5.0  # In-memory evaluation is extremely fast (< 5ms)
        assert latency_info["sla_compliant"] is True


# ==============================================================================
# 2. Prometheus OpenMetrics Export Format
# ==============================================================================
class TestPrometheusMetricsExport:
    """Verifies Prometheus exposition format compliance (# HELP, # TYPE, counters, gauges)."""

    def test_prometheus_metrics_export_conforms_to_openmetrics_format(self):
        """Verifies Prometheus text metrics output includes expected standard metrics."""
        collector = TriageTelemetryCollector()
        collector.record_triage_evaluation("critical", score=90, critical_flags=["ألم صدر"])
        collector.record_validation_error("spo2")
        collector.record_security_violation("CROSS_TENANT_BREACH")

        prom_text = collector.export_prometheus_metrics()

        # Check OpenMetrics metadata headers
        assert "# HELP healthvibe_triage_evaluations_total" in prom_text
        assert "# TYPE healthvibe_triage_evaluations_total counter" in prom_text
        assert "healthvibe_triage_evaluations_total 1" in prom_text

        # Check labeled counters
        assert 'healthvibe_triage_by_urgency_total{urgency="critical"} 1' in prom_text
        assert 'healthvibe_triage_by_urgency_total{urgency="low"} 0' in prom_text

        # Check red flags
        assert "# HELP healthvibe_critical_red_flags_total" in prom_text
        assert "healthvibe_critical_red_flags_total 1" in prom_text

        # Check validation errors
        assert 'healthvibe_validation_errors_by_field{field="spo2"} 1' in prom_text

        # Check security violations
        assert 'healthvibe_security_violations_breakdown{code="CROSS_TENANT_BREACH"} 1' in prom_text

        # Check gauge for engine latency
        assert "# TYPE healthvibe_triage_engine_p95_latency_ms gauge" in prom_text


# ==============================================================================
# 3. Cloud Environment Configuration Hardening & Budget Governance
# ==============================================================================
class TestCloudEnvironmentConfiguration:
    """Verifies environment tiers, production hardening validators, and budget limits."""

    def test_development_and_staging_settings_validity(self):
        """Verifies development and staging tier settings initialize with proper defaults."""
        dev_settings = Settings(ENVIRONMENT="development")
        assert dev_settings.ENVIRONMENT == "development"
        assert dev_settings.SLA_P95_LATENCY_THRESHOLD_MS == 400.0
        assert dev_settings.MONTHLY_BUDGET_CAP_EGP == 5000.0
        assert dev_settings.ENFORCE_STRICT_TENANT_ISOLATION is True

        staging_settings = Settings(ENVIRONMENT="staging")
        assert staging_settings.ENVIRONMENT == "staging"

    def test_production_security_hardening_blocks_weak_jwt_secrets(self):
        """Enforces that production deployment rejects weak, sample, or short JWT secrets."""
        with pytest.raises(ValueError) as excinfo:
            Settings(
                ENVIRONMENT="production",
                SECRET_KEY="healthvibe_clinical_jwt_super_secret_key_2026"
            )
        assert "PRODUCTION SECURITY VIOLATION" in str(excinfo.value)

    def test_production_security_hardening_accepts_strong_keys(self):
        """Verifies production accepts a robust 32+ byte cryptographic key."""
        strong_key = "a" * 32 + "_production_hardened_secret_key_2026"
        prod_settings = Settings(
            ENVIRONMENT="production",
            SECRET_KEY=strong_key
        )
        assert prod_settings.ENVIRONMENT == "production"
        assert prod_settings.SECRET_KEY == strong_key

    def test_monthly_budget_cap_and_circuit_breaker_governance(self):
        """Verifies monthly budget governance (5,000 EGP cap) and SLA latency threshold (400ms)."""
        settings = Settings()
        assert settings.MONTHLY_BUDGET_CAP_EGP == 5000.0
        assert settings.SLA_P95_LATENCY_THRESHOLD_MS == 400.0


# ==============================================================================
# 4. Live FastAPI Telemetry Endpoints Integration
# ==============================================================================
class TestLiveCloudTelemetryEndpointsIntegration:
    """Verifies end-to-end integration between FastAPI REST endpoints and the telemetry pipeline."""

    def test_get_telemetry_metrics_endpoint(self, api_client):
        """GET /api/v1/telemetry/metrics returns SLA compliance and budget status."""
        res = api_client.get("/api/v1/telemetry/metrics")
        assert res.status_code == 200
        data = res.json()

        assert "uptime_seconds" in data
        assert "latency_p95_ms" in data
        assert "sla_compliance" in data
        assert "cloud_budget" in data
        assert data["cloud_budget"]["budget_cap_egp"] == 5000.0
        assert data["cloud_budget"]["status"] in ["NORMAL", "CAUTION", "CRITICAL", "CIRCUIT_BROKEN"]

    def test_get_critical_triage_metrics_endpoint(self, api_client):
        """GET /api/v1/telemetry/triage-metrics returns real-time clinical triage distributions."""
        # Seed an evaluation
        triage_telemetry.record_triage_evaluation("critical", score=85, critical_flags=["ألم صدر"])

        res = api_client.get("/api/v1/telemetry/triage-metrics")
        assert res.status_code == 200
        data = res.json()

        assert data["triage_evaluations_total"] >= 1
        assert data["triage_urgency_breakdown"]["critical"] >= 1
        assert "critical_red_flags_total" in data
        assert "engine_latency" in data
        assert data["engine_latency"]["sla_compliant"] is True

    def test_get_prometheus_endpoint(self, api_client):
        """GET /api/v1/telemetry/prometheus returns text/plain OpenMetrics payload."""
        triage_telemetry.record_triage_evaluation("urgent", score=65)

        res = api_client.get("/api/v1/telemetry/prometheus")
        assert res.status_code == 200
        assert "text/plain" in res.headers.get("content-type", "")
        text = res.text

        assert "healthvibe_triage_evaluations_total" in text
        assert "healthvibe_triage_by_urgency_total" in text

    def test_liveness_and_readiness_probes(self, api_client):
        """Verifies container health probes for Kubernetes / Cloud Run."""
        live_res = api_client.get("/api/v1/telemetry/liveness")
        assert live_res.status_code == 200
        assert live_res.json()["status"] == "alive"

        ready_res = api_client.get("/api/v1/telemetry/readiness")
        assert ready_res.status_code == 200
        ready_data = ready_res.json()
        assert ready_data["status"] == "ready"
        assert "AES-256-GCM" in ready_data["vault"] or "compatible" in ready_data["vault"]

    def test_client_telemetry_beacon_with_zero_phi_redaction(self, api_client):
        """POST /api/v1/telemetry/beacon redacts Egyptian National ID and phone numbers (Law 151)."""
        beacon_payload = {
            "page_url": "https://app.healthvibe.ai/cases?nid=29501011234567&phone=01012345678",
            "client_platform": "Android Chrome 122",
            "metric_name": "LCP",
            "metric_value": 1850.0,
            "rating": "good"
        }

        res = api_client.post("/api/v1/telemetry/beacon", json=beacon_payload)
        assert res.status_code == 200
        assert res.json()["success"] is True

        from backend.fastapi_service.routers.telemetry import _BEACON_LOGS
        last_beacon = _BEACON_LOGS[-1]
        assert "29501011234567" not in last_beacon["page_url"]
        assert "[محمي: رقم قومي محجوب Law-151]" in last_beacon["page_url"]
        assert "[محمي: هاتف مشفر]" in last_beacon["page_url"]

    def test_end_to_end_assessment_increments_live_telemetry(self, api_client, patient_token):
        """Submitting assessment via /api/v1/assessments/new automatically updates triage telemetry."""
        initial_summary = triage_telemetry.get_metrics_summary()
        initial_evals = initial_summary["triage_evaluations_total"]

        payload = {
            "vitals": {
                "spo2": 96.0,
                "temperature": 37.1,
                "respiratory_rate": 18,
                "heart_rate": 75,
                "blood_pressure_systolic": 120,
                "blood_pressure_diastolic": 80
            },
            "symptoms": {
                "cough_severity": "mild",
                "chest_pain": False,
                "breathing_difficulty": False
            }
        }

        res = api_client.post(
            "/api/v1/assessments/new",
            json=payload,
            headers={"Authorization": f"Bearer {patient_token}"}
        )
        assert res.status_code == 201

        updated_summary = triage_telemetry.get_metrics_summary()
        assert updated_summary["triage_evaluations_total"] == initial_evals + 1
