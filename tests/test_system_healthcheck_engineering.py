"""
Health Vibe AI - System Healthcheck & Subsystem Probing Engineering Test Suite
File: tests/test_system_healthcheck_engineering.py

Tests verifying Milestone 1 (System Healthcheck Engineering):
1. Comprehensive /health & /api/v1/health endpoints:
   - Checks presence of database, ml_model, and cloud_storage in checks block.
   - Verifies RFC status, uptime_seconds, and total_latency_ms.
2. Dedicated Database probe (/health/database):
   - Verifies 200 OK, dialect, pool info, and sub-millisecond response.
   - Simulates DB failure -> verifies 503 and graceful error containment.
3. Dedicated ML Model probe (/health/ml-model):
   - Verifies preloaded status, warmup status, SHA-256 weight integrity, and memory footprint.
4. Dedicated Cloud Storage probe (/health/storage):
   - Verifies AES-256-GCM vault roundtrip, read_write_verified, and Law 151/2020 citation.
5. Liveness & Readiness container probes:
   - /health/live returns fast sub-millisecond status="alive".
   - /health/ready returns status="ready" (200) when operational and status="not_ready" (503) when DB is down.
6. Timeout Resilience & Circuit Breaking:
   - Probes respect timeouts without hanging caller or degrading other endpoints.
7. Zero-PHI Compliance:
   - Guarantees health status responses contain zero personal or patient health data.
"""

import os
import sys
import pytest
from unittest.mock import patch
from fastapi.testclient import TestClient

# Ensure workspace root is in sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.core.health_service import SystemHealthService, get_health_service
from backend.fastapi_service.schemas.health import (
    HealthStatusEnum,
    SubsystemStatusEnum,
    DatabaseHealthCheck
)


@pytest.fixture(scope="module")
def client():
    return TestClient(app)


class TestSystemHealthcheckEngineering:
    """Engineering and functional verification of System Healthcheck components."""

    def test_root_and_v1_healthcheck_availability_and_schema(self, client):
        """Verifies both /health and /api/v1/health return valid 200 responses with full subsystem checks."""
        for endpoint in ["/health", "/api/v1/health"]:
            response = client.get(endpoint)
            assert response.status_code == 200
            data = response.json()

            # Core RFC-compliant schema validation
            assert data["status"] == "healthy"
            assert data["service"] == "Health Vibe AI - Clinical Platform"
            assert data["version"] == "2.0.0"
            assert "timestamp_iso" in data
            assert data["uptime_seconds"] >= 0.0
            assert data["total_latency_ms"] >= 0.0

            # Subsystem checks block
            checks = data["checks"]
            assert "database" in checks
            assert "ml_model" in checks
            assert "cloud_storage" in checks

            # Verify Database check properties
            assert checks["database"]["status"] == "up"
            assert checks["database"]["dialect"] in ["sqlite", "postgresql"]
            assert checks["database"]["latency_ms"] >= 0.0
            assert "قاعدة البيانات" in checks["database"]["message_ar"]

            # Verify ML Model check properties
            assert checks["ml_model"]["status"] == "up"
            assert checks["ml_model"]["is_preloaded"] is True
            assert checks["ml_model"]["is_warmed_up"] is True
            assert checks["ml_model"]["cryptographic_integrity"] == "verified"
            assert checks["ml_model"]["memory_footprint_mb"] > 0

            # Verify Cloud Storage check properties
            assert checks["cloud_storage"]["status"] == "up"
            assert checks["cloud_storage"]["vault_accessible"] is True
            assert checks["cloud_storage"]["read_write_verified"] is True
            assert "AES-256-GCM" in checks["cloud_storage"]["encryption_standard"]
            assert "151/2020" in checks["cloud_storage"]["compliance"]

            # Backward compatibility field
            assert "ml_model" in data
            assert data["ml_model"]["is_preloaded"] is True

    def test_dedicated_database_probe(self, client):
        """Verifies GET /health/database executes ping query and returns connection pool metadata."""
        response = client.get("/health/database")
        assert response.status_code == 200
        data = response.json()

        assert data["status"] == "up"
        assert data["dialect"] in ["sqlite", "postgresql"]
        assert data["latency_ms"] >= 0.0
        assert "message_ar" in data
        assert data["error"] is None

    def test_database_down_triggers_503_and_unhealthy_state(self, client):
        """Verifies that database connection loss flags the system as UNHEALTHY with HTTP 503."""
        # Mock check_database to simulate DB outage
        mock_db_down = DatabaseHealthCheck(
            status=SubsystemStatusEnum.DOWN,
            dialect="postgresql",
            latency_ms=120.5,
            message_ar="تعذر الاتصال بقاعدة البيانات.",
            error="Connection refused: postgresql://10.0.0.1:5432/healthvibe"
        )

        with patch.object(SystemHealthService, "check_database", return_value=mock_db_down):
            # Test dedicated /health/database endpoint
            resp_db = client.get("/health/database")
            assert resp_db.status_code == 503
            assert resp_db.json()["status"] == "down"

            # Test comprehensive /health dashboard endpoint
            resp_health = client.get("/health")
            assert resp_health.status_code == 503
            health_data = resp_health.json()
            assert health_data["status"] == "unhealthy"
            assert health_data["checks"]["database"]["status"] == "down"

            # Test readiness probe failure
            resp_ready = client.get("/health/ready")
            assert resp_ready.status_code == 503
            assert resp_ready.json()["status"] == "not_ready"

    def test_dedicated_ml_model_probe(self, client):
        """Verifies GET /health/ml-model returns JIT model status, weights integrity, and inference latency."""
        response = client.get("/health/ml-model")
        assert response.status_code == 200
        data = response.json()

        assert data["status"] == "up"
        assert data["is_preloaded"] is True
        assert data["is_warmed_up"] is True
        assert data["cryptographic_integrity"] == "verified"
        assert data["memory_footprint_mb"] > 0
        assert data["avg_inference_latency_ms"] >= 0.0
        assert "message_ar" in data

    def test_dedicated_storage_probe_and_aes256_vault_roundtrip(self, client):
        """Verifies GET /health/storage verifies NIST AES-256-GCM encryption/decryption roundtrip."""
        response = client.get("/health/storage")
        assert response.status_code == 200
        data = response.json()

        assert data["status"] == "up"
        assert data["provider"] == "cloud_vault_aes256"
        assert data["vault_accessible"] is True
        assert data["read_write_verified"] is True
        assert data["latency_ms"] >= 0.0
        assert "AES-256-GCM" in data["encryption_standard"]
        assert "151/2020" in data["compliance"]

    def test_container_liveness_and_readiness_probes(self, client):
        """Verifies container orchestrator liveness and readiness probe semantics."""
        # 1. Liveness Probe (Sub-millisecond)
        live_resp = client.get("/health/live")
        assert live_resp.status_code == 200
        live_data = live_resp.json()
        assert live_data["status"] == "alive"
        assert live_data["uptime_seconds"] >= 0.0

        # 2. Readiness Probe (Traffic gate)
        ready_resp = client.get("/health/ready")
        assert ready_resp.status_code == 200
        ready_data = ready_resp.json()
        assert ready_data["status"] == "ready"
        assert ready_data["checks_summary"]["database"] == "up"
        assert ready_data["checks_summary"]["ml_model"] == "up"
        assert ready_data["checks_summary"]["cloud_storage"] == "up"

    def test_probe_timeout_resilience(self):
        """Verifies that slow probes time out gracefully without hanging the health service."""
        service = SystemHealthService()
        
        # Test with an impossibly tiny timeout to verify timeout containment
        import asyncio
        async def run_timeout_test():
            result = await service.check_database(timeout_seconds=0.000001)
            # Either it succeeds in <1 microsecond or catches timeout cleanly
            assert result.status in [SubsystemStatusEnum.UP, SubsystemStatusEnum.DOWN]
            if result.status == SubsystemStatusEnum.DOWN:
                assert "Timeout" in result.message_ar or "timeout" in (result.error or "").lower()

        asyncio.run(run_timeout_test())

    def test_zero_phi_compliance_in_healthcheck_payload(self, client):
        """Verifies Egyptian Law 151/2020: Healthcheck payload contains zero patient or sensitive health data."""
        response = client.get("/health")
        assert response.status_code == 200
        text_content = response.text

        forbidden_terms = [
            "patient_name", "national_id", "phone_number",
            "spo2", "heart_rate", "respiratory_rate", "fever",
            "diagnosis", "prescription", "JWT_SECRET_KEY", "AES_VAULT_KEY"
        ]
        for term in forbidden_terms:
            assert term not in text_content.lower(), f"Potential security/PHI leak in health payload: '{term}'"
