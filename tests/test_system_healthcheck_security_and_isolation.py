"""
Health Vibe AI - System Healthcheck Security, Encryption & Isolation Test Suite
File: tests/test_system_healthcheck_security_and_isolation.py

Validates 24/7 Production Health Probing Security Controls:
1. Anti-Caching & Defensive Security Headers (no-store, no-cache, nosniff, DENY, HSTS).
2. Zero-PHI Guarantee & Law 151/2020 Compliance (Zero patient data leakage).
3. Secrets & Infrastructure Masking (Connection string credentials, IPs, internal paths).
4. Privileged vs. Unprivileged Cryptographic Hash Masking.
5. Multi-Tenant Clinic Isolation (CROSS_TENANT_BREACH 403 on tenant boundary violation).
6. AES-256-GCM Cryptographic Vault Roundtrip Probing.
7. Anti-DoS Rate Limiting & Cluster Probe Bypass.
"""

import sys
import os
import pytest
from fastapi.testclient import TestClient

# Ensure workspace root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.fastapi_service.main import app
from backend.fastapi_service.core.security import create_access_token, UserRole
from backend.fastapi_service.core.health_service import sanitize_error_message, SystemHealthService
from backend.fastapi_service.schemas.health import SubsystemStatusEnum


@pytest.fixture
def client():
    """Provides FastAPI test client."""
    return TestClient(app)


@pytest.fixture
def doctor_token_nile():
    """Generates valid JWT bearer token for doctor in clinic-nile-chest."""
    return create_access_token({
        "sub": "doctor_nile@healthvibe.ai",
        "email": "doctor_nile@healthvibe.ai",
        "role": UserRole.DOCTOR.value,
        "clinic_id": "clinic-nile-chest",
        "full_name": "د. أحمد النيل"
    })


@pytest.fixture
def doctor_token_alex():
    """Generates valid JWT bearer token for doctor in clinic-alexandria."""
    return create_access_token({
        "sub": "doctor_alex@healthvibe.ai",
        "email": "doctor_alex@healthvibe.ai",
        "role": UserRole.DOCTOR.value,
        "clinic_id": "clinic-alexandria",
        "full_name": "د. محمود الإسكندراني"
    })


@pytest.fixture
def superadmin_token():
    """Generates valid JWT bearer token for super admin."""
    return create_access_token({
        "sub": "admin@healthvibe.ai",
        "email": "admin@healthvibe.ai",
        "role": UserRole.SUPER_ADMIN.value,
        "clinic_id": None,
        "full_name": "مدير النظام العام"
    })


class TestSystemHealthcheckSecurityAndIsolation:
    """Rigorous security and multi-tenant isolation validation suite."""

    def test_security_headers_and_anticaching(self, client):
        """Verifies strict anti-caching and defensive HTTP security headers on all health routes."""
        endpoints = [
            "/health",
            "/api/v1/health",
            "/health/live",
            "/health/ready",
            "/health/database",
            "/health/ml-model",
            "/health/storage"
        ]

        for ep in endpoints:
            response = client.get(ep)
            assert response.status_code == 200, f"Endpoint {ep} failed with {response.status_code}"

            headers = response.headers
            # Anti-caching headers
            assert "no-store" in headers.get("Cache-Control", ""), f"Missing no-store in {ep}"
            assert "no-cache" in headers.get("Cache-Control", ""), f"Missing no-cache in {ep}"
            assert headers.get("Pragma") == "no-cache", f"Missing Pragma in {ep}"
            assert headers.get("Expires") == "0", f"Missing Expires in {ep}"

            # Defensive security headers
            assert headers.get("X-Content-Type-Options") == "nosniff"
            assert headers.get("X-Frame-Options") == "DENY"
            assert "max-age=" in headers.get("Strict-Transport-Security", "")
            assert headers.get("X-Zero-PHI-Verified") == "Egyptian-Law-151-2020"

    def test_zero_phi_guarantee(self, client):
        """Verifies zero patient personal health information (PHI) is present in health responses."""
        response = client.get("/health")
        assert response.status_code == 200
        text_content = response.text.lower()

        # Disallowed PHI tokens
        forbidden_phi_keys = [
            "patient_name", "patient_id", "national_id", "phone_number",
            "social_security", "mrn", "medical_record_number", "ssn",
            "date_of_birth", "prescription_history"
        ]

        for phi in forbidden_phi_keys:
            assert f'"{phi}"' not in text_content, f"PHI key '{phi}' leaked in health check response!"

    def test_secrets_and_credential_sanitization(self):
        """Validates error sanitization redacting database passwords, IPs, paths, and tokens."""
        # 1. DB connection string with credentials
        raw_db_err = (
            "OperationalError: connection to server at '10.0.4.15', port 5432 failed: "
            "postgresql://postgres_user:SuperSecretPass123!@10.0.4.15:5432/healthvibe_prod"
        )
        sanitized_db = sanitize_error_message(raw_db_err)
        assert "SuperSecretPass123!" not in sanitized_db
        assert "postgresql://***:***@***/***" in sanitized_db
        assert "10.0.4.15" not in sanitized_db

        # 2. Key-value secrets and tokens
        raw_token_err = "Auth failed for token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9 and api_key=ak_live_998877"
        sanitized_tok = sanitize_error_message(raw_token_err)
        assert "eyJhbGci" not in sanitized_tok
        assert "ak_live_998877" not in sanitized_tok
        assert "token=***REDACTED***" in sanitized_tok
        assert "api_key=***REDACTED***" in sanitized_tok

        # 3. Server filesystem internal paths
        raw_path_err = "Failed to access C:\\Users\\Administrator\\Health-Vibe\\data\\keys\\vault.key"
        sanitized_path = sanitize_error_message(raw_path_err)
        assert "Administrator" not in sanitized_path
        assert "[INTERNAL_PATH]" in sanitized_path

    def test_privileged_vs_unprivileged_ml_hash_masking(self, client, doctor_token_nile):
        """
        Validates that unprivileged callers receive clean 'verified' status,
        while authenticated doctors/admins receive full cryptographic SHA-256 provenance.
        """
        # Unprivileged public request
        resp_public = client.get("/health/ml-model")
        assert resp_public.status_code == 200
        pub_integrity = resp_public.json()["cryptographic_integrity"]
        assert pub_integrity == "verified"
        assert "SHA-256:" not in pub_integrity

        # Privileged doctor request via Bearer token
        resp_doctor = client.get(
            "/health/ml-model",
            headers={"Authorization": f"Bearer {doctor_token_nile}"}
        )
        assert resp_doctor.status_code == 200
        doc_integrity = resp_doctor.json()["cryptographic_integrity"]
        assert "verified (SHA-256:" in doc_integrity

        # Privileged cluster request via X-Internal-Health-Key
        resp_internal = client.get(
            "/health/ml-model",
            headers={"X-Internal-Health-Key": "internal-health-secret"}
        )
        assert resp_internal.status_code == 200
        internal_integrity = resp_internal.json()["cryptographic_integrity"]
        assert "verified (SHA-256:" in internal_integrity

    def test_multi_tenant_isolation_boundary_enforcement(self, client, doctor_token_nile, doctor_token_alex, superadmin_token):
        """
        Validates clinic tenant boundary isolation:
        Doctor from clinic A requesting health for clinic B is rejected with CROSS_TENANT_BREACH (403).
        """
        # 1. Doctor from Nile Chest accessing Nile Chest -> 200 OK
        resp_allowed = client.get(
            "/health",
            headers={
                "Authorization": f"Bearer {doctor_token_nile}",
                "X-Clinic-Tenant-Id": "clinic-nile-chest"
            }
        )
        assert resp_allowed.status_code == 200
        assert resp_allowed.json()["status"] == "healthy"

        # 2. Doctor from Nile Chest attempting to probe Alexandria clinic -> 403 Forbidden
        resp_breach = client.get(
            "/health",
            headers={
                "Authorization": f"Bearer {doctor_token_nile}",
                "X-Clinic-Tenant-Id": "clinic-alexandria"
            }
        )
        assert resp_breach.status_code == 403
        breach_detail = resp_breach.json()["detail"]
        assert breach_detail["code"] == "CROSS_TENANT_BREACH"
        assert "خرق عزل المستأجرين" in breach_detail["messageAr"]

        # 3. Doctor from Alexandria attempting to probe Nile Chest -> 403 Forbidden
        resp_breach2 = client.get(
            "/health/storage",
            headers={
                "Authorization": f"Bearer {doctor_token_alex}",
                "X-Clinic-Tenant-Id": "clinic-nile-chest"
            }
        )
        assert resp_breach2.status_code == 403
        assert resp_breach2.json()["detail"]["code"] == "CROSS_TENANT_BREACH"

        # 4. Superadmin has global tenant visibility -> 200 OK for any clinic
        resp_admin = client.get(
            "/health",
            headers={
                "Authorization": f"Bearer {superadmin_token}",
                "X-Clinic-Tenant-Id": "clinic-alexandria"
            }
        )
        assert resp_admin.status_code == 200

    @pytest.mark.anyio
    async def test_cloud_storage_tenant_vault_aes256_probe(self):
        """Directly verifies tenant-scoped AES-256-GCM cryptographic vault roundtrip probe."""
        service = SystemHealthService()
        result = await service.check_cloud_storage(tenant_clinic_id="clinic-nile-chest")

        assert result.status == SubsystemStatusEnum.UP
        assert result.provider == "cloud_vault_aes256"
        assert result.vault_accessible is True
        assert result.read_write_verified is True
        assert result.encryption_standard == "NIST SP 800-38D AES-256-GCM"
        assert "Article 12" in result.compliance

    def test_internal_cluster_probe_rate_limit_bypass(self, client):
        """Verifies that internal cluster health probes with X-Internal-Health-Key or kube-probe bypass rate limits."""
        # Probe with internal key
        resp = client.get(
            "/health/live",
            headers={"X-Internal-Health-Key": "internal-health-secret"}
        )
        assert resp.status_code == 200
        assert resp.json()["status"] == "alive"

        # Probe with Kubernetes User-Agent
        resp_kube = client.get(
            "/health/live",
            headers={"User-Agent": "kube-probe/1.28"}
        )
        assert resp_kube.status_code == 200
        assert resp_kube.json()["status"] == "alive"
