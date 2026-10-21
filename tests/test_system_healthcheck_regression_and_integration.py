"""
Health Vibe AI - System Healthcheck Regression, Integration & Fault Injection Suite
File: tests/test_system_healthcheck_regression_and_integration.py

Comprehensive Verification & Non-Regression Guarantees:
1. Backward Compatibility & OpenAPI Contracts (/health, /api/v1/health, /docs, /redoc, openapi.json).
2. Database Outage Chaos Injection: 503 HTTP status, status="unhealthy", sanitized error containment.
3. ML Model JIT Cold-Start / Warming Simulation: 200 HTTP status, status="degraded", non-fatal degradation.
4. Encrypted Cloud Storage & Vault Failure Simulation: graceful degradation, Zero-PHI retention.
5. Orchestrator Contract Disentanglement: Liveness (/health/live) vs. Readiness (/health/ready).
6. Multi-Threaded Concurrent Load: 20 simultaneous requests without deadlock or pool exhaustion.
7. Timeout Containment: probe threshold enforcement preventing server hanging.
8. Cross-Route Coexistence: Auth, Triage, and Reports continue operating normally alongside /health.
"""

import sys
import os
import time
import asyncio
from unittest.mock import patch
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.fastapi_service.main import app
from backend.fastapi_service.core.health_service import SystemHealthService, get_health_service
from backend.fastapi_service.schemas.health import (
    HealthStatusEnum,
    SubsystemStatusEnum,
    SystemHealthResponse
)


@pytest.fixture
def client():
    """Provides FastAPI test client."""
    return TestClient(app)


class TestSystemHealthcheckRegressionAndIntegration:
    """Rigorous non-regression and fault injection testing for /health subsystem."""

    def test_backward_compatibility_and_openapi_contracts(self, client):
        """
        REGRESSION 1: Backward Compatibility & OpenAPI Contracts
        Ensures both root /health and versioned /api/v1/health endpoints return
        conforming responses with all required legacy keys.
        """
        for route in ["/health", "/api/v1/health"]:
            response = client.get(route)
            assert response.status_code == 200
            data = response.json()

            # Required top-level legacy keys
            assert "status" in data
            assert data["status"] in ["healthy", "degraded", "unhealthy"]
            assert data["version"] == "2.0.0"
            assert "service" in data
            assert "timestamp_iso" in data
            assert "timestamp_epoch" in data
            assert "uptime_seconds" in data
            assert "total_latency_ms" in data

            # Legacy documentation URLs
            assert "documentation_urls" in data
            assert data["documentation_urls"]["swagger_ui"] == "/docs"
            assert data["documentation_urls"]["redoc"] == "/redoc"
            assert "/openapi.json" in data["documentation_urls"]["openapi_json"]

            # Legacy ml_model payload
            assert "ml_model" in data
            assert data["ml_model"]["is_preloaded"] is True
            assert data["ml_model"]["status"] == "up"

            # Subsystem checks dictionary
            assert "checks" in data
            assert "database" in data["checks"]
            assert "ml_model" in data["checks"]
            assert "cloud_storage" in data["checks"]

        # Verify OpenAPI spec lists /health and /api/v1/health
        spec_resp = client.get("/api/v1/openapi.json")
        assert spec_resp.status_code == 200
        spec = spec_resp.json()
        assert "/health" in spec["paths"]
        assert "/api/v1/health" in spec["paths"]
        assert "/health/live" in spec["paths"]
        assert "/health/ready" in spec["paths"]

    def test_database_outage_fault_injection(self, client):
        """
        REGRESSION 2: Critical Database Failure Injection
        When the database connection fails, the system must return 503 Service Unavailable,
        overall status must be 'unhealthy', and no internal credentials should leak.
        """
        service = get_health_service()

        with patch("sqlalchemy.engine.base.Engine.connect") as mock_connect:
            mock_connect.side_effect = OperationalError(
                "connection to server at '10.0.0.99', port 5432 failed: FATAL: password authentication failed for user 'prod_admin'",
                params=None,
                orig=Exception("DB connection refused")
            )

            response = client.get("/health")
            assert response.status_code == 503, f"Expected 503 during DB outage, got {response.status_code}"
            data = response.json()

            assert data["status"] == HealthStatusEnum.UNHEALTHY.value
            db_check = data["checks"]["database"]
            assert db_check["status"] == SubsystemStatusEnum.DOWN.value
            assert "تعذر الاتصال بقاعدة البيانات" in db_check["message_ar"]

            # Verify credential sanitization in error message
            if db_check.get("error"):
                assert "prod_admin" not in db_check["error"]
                assert "10.0.0.99" not in db_check["error"]

    def test_ml_model_warming_degradation_simulation(self, client):
        """
        REGRESSION 3: ML Model JIT Cold-Start / Warming Simulation
        If ML model is preloaded but still warming up, overall status must gracefully degrade
        to 'degraded', returning 200 OK so container orchestrators do not restart the instance.
        """
        with patch("backend.fastapi_service.core.ml_model.RespiratoryModelManager.is_warmed_up", return_value=False):
            with patch("backend.fastapi_service.core.ml_model.RespiratoryModelManager.is_preloaded", return_value=True):
                response = client.get("/health")
                assert response.status_code == 200, "Degraded ML state must return 200 OK"
                data = response.json()

                assert data["status"] == HealthStatusEnum.DEGRADED.value
                ml_check = data["checks"]["ml_model"]
                assert ml_check["status"] == SubsystemStatusEnum.DEGRADED.value
                assert ml_check["is_preloaded"] is True
                assert ml_check["is_warmed_up"] is False
                assert "قيد الإحماء" in ml_check["message_ar"]

    def test_encrypted_storage_fault_injection(self, client):
        """
        REGRESSION 4: Encrypted Cloud Storage / Vault Probe Fault Injection
        Simulates cryptographic verification failure; ensures overall status is degraded and
        error message is captured cleanly in Arabic.
        """
        with patch("backend.fastapi_service.core.health_service.decrypt_phi") as mock_decrypt:
            mock_decrypt.side_effect = ValueError("AES-256-GCM authentication tag verification failed: MAC mismatch")

            response = client.get("/health")
            assert response.status_code == 200  # Non-critical storage degradation returns 200 with degraded state
            data = response.json()

            assert data["status"] == HealthStatusEnum.DEGRADED.value
            storage_check = data["checks"]["cloud_storage"]
            assert storage_check["status"] == SubsystemStatusEnum.DOWN.value
            assert storage_check["vault_accessible"] is False
            assert "تعذر التحقق من خزانة التخزين" in storage_check["message_ar"]

    def test_orchestrator_liveness_vs_readiness_disentanglement(self, client):
        """
        REGRESSION 5: Liveness (/health/live) vs. Readiness (/health/ready) Disentanglement
        Liveness must remain 200 alive even during database disruption,
        whereas Readiness must immediately return 503 to stop incoming traffic.
        """
        # Normal state: both liveness and readiness succeed
        live_resp = client.get("/health/live")
        assert live_resp.status_code == 200
        assert live_resp.json()["status"] == "alive"

        ready_resp = client.get("/health/ready")
        assert ready_resp.status_code == 200
        assert ready_resp.json()["status"] == "ready"

        # Disrupted state: simulate database outage
        with patch("sqlalchemy.engine.base.Engine.connect") as mock_connect:
            mock_connect.side_effect = OperationalError("Connection refused", None, None)

            # Liveness remains alive (prevents container crash loops)
            live_outage = client.get("/health/live")
            assert live_outage.status_code == 200
            assert live_outage.json()["status"] == "alive"

            # Readiness marks not_ready (signals ingress router to stop routing traffic)
            ready_outage = client.get("/health/ready")
            assert ready_outage.status_code == 503
            assert ready_outage.json()["status"] == "not_ready"

    def test_multi_threaded_concurrent_probing(self, client):
        """
        REGRESSION 6: Multi-Threaded Concurrent Probing Under Load
        Executes 20 concurrent requests to /health verifying thread-safety and connection reuse.
        """
        import concurrent.futures

        def _fetch_health():
            resp = client.get("/health")
            return resp.status_code, resp.json()["status"]

        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
            futures = [executor.submit(_fetch_health) for _ in range(20)]
            results = [f.result() for f in concurrent.futures.as_completed(futures)]

        for status_code, health_status in results:
            assert status_code == 200
            assert health_status == "healthy"

    @pytest.mark.anyio
    async def test_subsystem_probe_timeout_containment(self):
        """
        REGRESSION 7: Probe Timeout Threshold Containment
        Verifies that a hanging subsystem probe times out cleanly within the configured threshold
        without blocking the event loop or other subsystem probes.
        """
        service = SystemHealthService()

        async def _slow_coroutine(fn, *args, **kwargs):
            await asyncio.sleep(0.15)
            return {"dialect": "sqlite", "pool_size": 5, "pool_checked_in": 5, "pool_checked_out": 0}

        with patch("asyncio.to_thread", side_effect=_slow_coroutine):
            result = await service.check_database(timeout_seconds=0.02)
            assert result.status == SubsystemStatusEnum.DOWN
            assert "Timeout" in result.message_ar or "انتهت مهلة" in result.message_ar
            assert result.latency_ms >= 0.0

    def test_cross_route_coexistence_and_non_interference(self, client):
        """
        REGRESSION 8: Cross-Route Coexistence & Non-Interference
        Ensures existing authentication, clinical triage, and public report verification
        endpoints continue operating without interference alongside /health.
        """
        # 1. Verify Auth login is reachable
        login_resp = client.post(
            "/api/v1/auth/login",
            json={"email": "nonexistent@healthvibe.ai", "password": "WrongPassword123"}
        )
        assert login_resp.status_code in [401, 404]

        # 2. Verify Health check remains 200 OK
        health_resp = client.get("/health")
        assert health_resp.status_code == 200
        assert health_resp.json()["status"] == "healthy"

        # 3. Verify Dedicated ML Model health check is intact
        ml_resp = client.get("/health/ml-model")
        assert ml_resp.status_code == 200
        assert ml_resp.json()["status"] == "up"

        # 4. Verify Dedicated Database health check is intact
        db_resp = client.get("/health/database")
        assert db_resp.status_code == 200
        assert db_resp.json()["status"] == "up"

        # 5. Verify Dedicated Storage health check is intact
        storage_resp = client.get("/health/storage")
        assert storage_resp.status_code == 200
        assert storage_resp.json()["status"] == "up"
