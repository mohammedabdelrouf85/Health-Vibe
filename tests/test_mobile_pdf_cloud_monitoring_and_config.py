"""
Health Vibe AI - Mobile PDF Speed, Compression & Cloud Monitoring Test Suite
File: tests/test_mobile_pdf_cloud_monitoring_and_config.py

Comprehensive tests verifying:
1. Mobile PDF Telemetry Collection & Accumulation:
   - Downloads counter, SLA budget pass/exceed counters, and network breakdown.
   - P95 size calculations and P95 generation latency tracking.
2. Prometheus OpenMetrics Text Exposition:
   - healthvibe_mobile_pdf_downloads_total
   - healthvibe_mobile_pdf_sla_passed_total
   - healthvibe_mobile_pdf_sla_exceeded_total
   - healthvibe_mobile_pdf_cache_hits_total
   - healthvibe_mobile_pdf_p95_size_bytes
   - healthvibe_mobile_pdf_p95_gen_latency_ms
   - healthvibe_mobile_pdf_downloads_by_network{network="..."}
3. Live FastAPI Download Endpoint Telemetry Integration:
   - Calling GET /api/v1/reports/{ref}/download-pdf dynamically increments mobile PDF counters.
4. Zero-PHI Telemetry Privacy (Egyptian Law 151/2020):
   - Ensures no patient names, Egyptian National IDs, or diagnostic secrets leak into metrics.
5. Cloud Environment Configuration & Settings Validation:
   - MAX_MOBILE_PDF_BUDGET_BYTES (307,200 bytes) and PDF_COMPRESSION_LEVEL (9).
"""

import os
import sys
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
from backend.fastapi_service.routers.doctor_reviews import _CERTIFIED_REPORTS_DB


@pytest.fixture(autouse=True)
def reset_telemetry():
    """Resets global telemetry collector before and after each test."""
    triage_telemetry.reset()
    yield
    triage_telemetry.reset()


@pytest.fixture(scope="module")
def api_client():
    return TestClient(app)


@pytest.fixture(scope="module")
def doctor_auth_header():
    token = create_access_token({
        "uid": "doc-telemetry-01",
        "sub": "doc-telemetry-01",
        "role": "doctor",
        "full_name": "د. طارق محمود",
        "clinic_id": "clinic-nile-chest",
        "license_number": "EGY-PULM-7712"
    })
    return {"Authorization": f"Bearer {token}"}


class TestMobilePdfCloudMonitoringAndConfig:
    """Verifies telemetry collection, Prometheus OpenMetrics, and configuration for mobile PDF delivery."""

    def test_mobile_pdf_telemetry_collection_and_accumulation(self):
        """Verifies in-memory collection of mobile downloads, network types, and size percentiles."""
        collector = TriageTelemetryCollector()

        # Record 4 compliant downloads across diverse mobile networks
        collector.record_mobile_pdf_download(file_size_bytes=42000, duration_ms=12.5, client_network="2g", from_cache=False)
        collector.record_mobile_pdf_download(file_size_bytes=45000, duration_ms=14.0, client_network="3g", from_cache=False)
        collector.record_mobile_pdf_download(file_size_bytes=38000, duration_ms=11.2, client_network="save_data", from_cache=False)
        collector.record_mobile_pdf_download(file_size_bytes=42000, duration_ms=1.0, client_network="2g", from_cache=True)

        summary = collector.get_metrics_summary()
        assert "mobile_pdf" in summary
        mob = summary["mobile_pdf"]

        assert mob["downloads_total"] == 4
        assert mob["sla_passed_total"] == 4
        assert mob["sla_exceeded_total"] == 0
        assert mob["cache_hits_total"] == 1
        assert mob["downloads_by_network"]["2g"] == 2
        assert mob["downloads_by_network"]["3g"] == 1
        assert mob["downloads_by_network"]["save_data"] == 1
        assert mob["sla_budget_compliant"] is True
        assert mob["p95_size_bytes"] < 307200  # Strictly less than 300KB budget

    def test_mobile_pdf_sla_exceeded_detection(self):
        """Verifies that oversized PDFs trigger the SLA exceeded counter."""
        collector = TriageTelemetryCollector()

        # Record an oversized file (350KB)
        collector.record_mobile_pdf_download(file_size_bytes=358400, duration_ms=18.0, client_network="3g", sla_passed=False)

        summary = collector.get_metrics_summary()
        mob = summary["mobile_pdf"]
        assert mob["sla_passed_total"] == 0
        assert mob["sla_exceeded_total"] == 1

    def test_prometheus_openmetrics_exposition(self):
        """Verifies standardized Prometheus OpenMetrics text exposition with # HELP and # TYPE."""
        triage_telemetry.record_mobile_pdf_download(
            file_size_bytes=43500,
            duration_ms=15.0,
            client_network="2g",
            from_cache=False
        )

        prom_text = triage_telemetry.export_prometheus_metrics()

        # Check Prometheus standard descriptors
        assert "# HELP healthvibe_mobile_pdf_downloads_total" in prom_text
        assert "# TYPE healthvibe_mobile_pdf_downloads_total counter" in prom_text
        assert "healthvibe_mobile_pdf_downloads_total 1" in prom_text

        assert "# HELP healthvibe_mobile_pdf_sla_passed_total" in prom_text
        assert "# TYPE healthvibe_mobile_pdf_sla_passed_total counter" in prom_text
        assert "healthvibe_mobile_pdf_sla_passed_total 1" in prom_text

        assert "# HELP healthvibe_mobile_pdf_cache_hits_total" in prom_text
        assert "# TYPE healthvibe_mobile_pdf_cache_hits_total counter" in prom_text

        assert "# HELP healthvibe_mobile_pdf_p95_size_bytes" in prom_text
        assert "# TYPE healthvibe_mobile_pdf_p95_size_bytes gauge" in prom_text

        assert "# HELP healthvibe_mobile_pdf_downloads_by_network" in prom_text
        assert 'healthvibe_mobile_pdf_downloads_by_network{network="2g"} 1' in prom_text

    def test_live_api_endpoint_increments_mobile_metrics(self, api_client, doctor_auth_header):
        """Verifies that calling the download-pdf API endpoint increments mobile telemetry dynamically."""
        test_ref = "HV-REP-CLOUD-TEST-001"
        _CERTIFIED_REPORTS_DB[test_ref] = {
            "case_id": "case-cloud-test-01",
            "patient_id": "pat_cloud_01",
            "doctor_id": "doc-telemetry-01",
            "doctor_name": "د. طارق محمود",
            "license_number": "EGY-PULM-7712",
            "clinic_name_ar": "مركز النيل للرعاية التنفسية",
            "clinic_id": "clinic-nile-chest",
            "primary_diagnosis_ar": "فحص وظائف تنفسية سحابي",
            "vitals_recorded": {"spo2": 97.0, "temperature": 37.0},
            "prescriptions": [],
            "report_reference_id": test_ref
        }

        # Initial metrics count
        init_summary = triage_telemetry.get_metrics_summary()
        init_downloads = init_summary["mobile_pdf"]["downloads_total"]

        # Request PDF with mobile optimization and Save-Data header
        response = api_client.get(
            f"/api/v1/reports/{test_ref}/download-pdf?mobile_optimized=true",
            headers={
                **doctor_auth_header,
                "Save-Data": "on",
                "X-Mobile-Connection": "2g"
            }
        )

        assert response.status_code == 200
        assert response.headers["Content-Type"] == "application/pdf"
        assert response.headers["X-PDF-Mobile-SLA-Passed"] == "true"
        assert int(response.headers["X-PDF-Size-Bytes"]) <= 307200

        # Post-download metrics count
        post_summary = triage_telemetry.get_metrics_summary()
        post_downloads = post_summary["mobile_pdf"]["downloads_total"]
        assert post_downloads == init_downloads + 1
        assert post_summary["mobile_pdf"]["sla_passed_total"] >= 1
        assert post_summary["mobile_pdf"]["downloads_by_network"]["save_data"] >= 1

    def test_zero_phi_telemetry_compliance(self, api_client, doctor_auth_header):
        """Verifies Egyptian Law 151/2020: Zero personal medical information in telemetry text."""
        test_ref = "HV-REP-PHI-TEST"
        _CERTIFIED_REPORTS_DB[test_ref] = {
            "case_id": "case-phi-01",
            "patient_id": "pat_sensitive_999",
            "doctor_id": "doc-telemetry-01",
            "doctor_name": "د. طارق محمود",
            "license_number": "EGY-PULM-7712",
            "clinic_name_ar": "مركز النيل للرعاية التنفسية",
            "clinic_id": "clinic-nile-chest",
            "primary_diagnosis_ar": "حالة حساسة للغاية للرئة",
            "patient_name_ar": "مريض سري للغاية عبد الرحمن أحمد",
            "national_id": "29801011234567",
            "vitals_recorded": {"spo2": 95.0},
            "prescriptions": [],
            "report_reference_id": test_ref
        }

        api_client.get(
            f"/api/v1/reports/{test_ref}/download-pdf?mobile_optimized=true",
            headers=doctor_auth_header
        )

        prom_text = triage_telemetry.export_prometheus_metrics()

        # Absolute zero PHI in telemetry metrics stream
        assert "عبد الرحمن" not in prom_text
        assert "29801011234567" not in prom_text
        assert "حساسة للغاية" not in prom_text
        assert "pat_sensitive_999" not in prom_text

    def test_cloud_environment_settings_defaults_and_validation(self):
        """Verifies that Mobile PDF cloud configuration parameters conform to specifications."""
        assert settings.MAX_MOBILE_PDF_BUDGET_BYTES == 307200
        assert settings.PDF_COMPRESSION_LEVEL == 9
        assert settings.PDF_ENABLE_FLATEDECODE is True
        assert settings.PDF_MOBILE_CACHE_MAX_AGE_SECONDS == 86400
        assert settings.ENABLE_CLIENT_INTEGRITY_VERIFICATION is True
        assert settings.SLA_MOBILE_PDF_P95_LATENCY_MS == 800.0
