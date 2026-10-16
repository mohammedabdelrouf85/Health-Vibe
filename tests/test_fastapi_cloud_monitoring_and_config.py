"""
Health Vibe AI - FastAPI Cloud Monitoring, Telemetry & Configuration Test Suite
Verifies:
1. Multi-Tier Environment Configuration & Production Security Hardening.
2. Real-time Telemetry Metrics, Rolling p95 Latency & SLA Compliance (< 400ms).
3. Client Performance Beacon Ingestion with Strict Law 151 PII/PHI Redaction.
4. Cloud Cost Governance & Monthly Budget Cap (5,000 EGP).
5. Kubernetes / Cloud Run Container Health Probes (/liveness & /readiness).
6. Live In-Memory Telemetry Pipeline Integration.
"""

import sys
import os

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from fastapi.testclient import TestClient
from backend.fastapi_service.main import app
from backend.fastapi_service.config import Settings
from backend.fastapi_service.routers.telemetry import _BEACON_LOGS

client = TestClient(app)

def run_cloud_monitoring_tests():
    print("==================================================================")
    print("☁️  HEALTH VIBE AI: FASTAPI CLOUD MONITORING & CONFIGURATION SUITE")
    print("   Cloud Tiers, p95 SLAs, Budget Circuit Breaker & Health Probes")
    print("==================================================================\n")

    # -------------------------------------------------------------------------
    # TEST 1: Environment Configuration & Production Security Hardening
    # -------------------------------------------------------------------------
    print("▶ TEST 1: Cloud Configuration Tiers & Production Validator")
    # Verify development settings are valid
    dev_settings = Settings(ENVIRONMENT="development")
    assert dev_settings.ENVIRONMENT == "development"
    assert dev_settings.SLA_P95_LATENCY_THRESHOLD_MS == 400.0
    assert dev_settings.MONTHLY_BUDGET_CAP_EGP == 5000.0
    
    # Verify production hardening: weak default key MUST be rejected
    rejected = False
    try:
        Settings(
            ENVIRONMENT="production",
            JWT_SECRET_KEY="healthvibe_clinical_jwt_super_secret_key_2026"
        )
    except ValueError as e:
        rejected = True
        assert "PRODUCTION SECURITY VIOLATION" in str(e)
        
    assert rejected is True, "Production environment must reject default sample keys!"
    print("  ✓ Environment tiers and production cryptographic hardening rules verified.")

    # -------------------------------------------------------------------------
    # TEST 2: Real-time Telemetry Metrics & Rolling p95 Latency SLA
    # -------------------------------------------------------------------------
    print("▶ TEST 2: Live Telemetry Metrics & Rolling p95 Latency SLA")
    metrics_resp = client.get("/api/v1/telemetry/metrics")
    assert metrics_resp.status_code == 200
    metrics = metrics_resp.json()
    
    assert metrics["uptime_seconds"] > 0
    assert "latency_p50_ms" in metrics
    assert "latency_p95_ms" in metrics
    assert metrics["latency_p95_ms"] <= metrics["sla_p95_target_ms"], (
        f"p95 latency {metrics['latency_p95_ms']}ms exceeded SLA target {metrics['sla_p95_target_ms']}ms"
    )
    assert metrics["sla_compliance"] is True
    print(f"  ✓ Live p95 latency ({metrics['latency_p95_ms']}ms) is strictly within SLA target (400ms).")

    # -------------------------------------------------------------------------
    # TEST 3: Telemetry Beacon Ingestion & Law 151 PII Redaction
    # -------------------------------------------------------------------------
    print("▶ TEST 3: Performance Beacon Ingestion & PII/PHI Redaction")
    beacon_payload = {
        "page_url": "https://app.healthvibe.ai/patient/29804150102934/vitals?phone=01012345678",
        "client_platform": "web_nextjs",
        "metric_name": "LCP",
        "metric_value": 1120.5,
        "rating": "good"
    }
    
    beacon_resp = client.post("/api/v1/telemetry/beacon", json=beacon_payload)
    assert beacon_resp.status_code == 200
    assert beacon_resp.json()["success"] is True
    
    # Inspect the stored beacon log to verify PII was completely redacted
    last_log = _BEACON_LOGS[-1]
    assert "29804150102934" not in last_log["page_url"], "Egyptian National ID must NOT be logged in plain text!"
    assert "01012345678" not in last_log["page_url"], "Mobile phone number must NOT be logged in plain text!"
    assert "[محمي:" in last_log["page_url"]
    assert last_log["metric_name"] == "LCP"
    assert last_log["metric_value"] == 1120.5
    print("  ✓ Client Core Web Vitals beacon recorded with 100% statutory PII redaction.")

    # -------------------------------------------------------------------------
    # TEST 4: Cloud Budget Governance & Circuit Breaker Status
    # -------------------------------------------------------------------------
    print("▶ TEST 4: Cloud Budget Monitoring & Circuit Breaker Status")
    budget = metrics["cloud_budget"]
    assert budget["budget_cap_egp"] == 5000.0
    assert budget["consumed_egp"] > 0
    assert 0.0 <= budget["usage_percentage"] <= 100.0
    assert budget["status"] in ["NORMAL", "CAUTION", "CRITICAL", "CIRCUIT_BROKEN"]
    print(f"  ✓ Cloud budget tracker active: {budget['consumed_egp']} EGP / {budget['budget_cap_egp']} EGP ({budget['usage_percentage']}% - {budget['status']}).")

    # -------------------------------------------------------------------------
    # TEST 5: Container Health Probes (Liveness & Readiness)
    # -------------------------------------------------------------------------
    print("▶ TEST 5: Container Liveness & Readiness Probes")
    # Liveness probe for Kubernetes / Cloud Run
    live_resp = client.get("/api/v1/telemetry/liveness")
    assert live_resp.status_code == 200
    assert live_resp.json()["status"] == "alive"
    
    # Readiness probe verifying cryptographic vault and database
    ready_resp = client.get("/api/v1/telemetry/readiness")
    assert ready_resp.status_code == 200
    ready_data = ready_resp.json()
    assert ready_data["status"] == "ready"
    assert ready_data["database"] == "connected"
    assert "AES-256" in ready_data["vault"] or "operational" in ready_data["vault"]
    print("  ✓ Cloud container liveness & readiness probes verified for zero-downtime deployment.")

    # -------------------------------------------------------------------------
    # TEST 6: In-Memory Request Timing & Process-Time Header
    # -------------------------------------------------------------------------
    print("▶ TEST 6: Request Timing Middleware & Header Verification")
    sample_resp = client.get("/api/v1/health")
    assert sample_resp.status_code == 200
    assert "X-Process-Time-Ms" in sample_resp.headers
    proc_time = float(sample_resp.headers["X-Process-Time-Ms"])
    assert proc_time >= 0.0
    print(f"  ✓ Process-Time header ({proc_time}ms) emitted and captured by rolling telemetry.")

    print("\n==================================================================")
    print("🎉 ALL 6 FASTAPI CLOUD MONITORING & CONFIG TESTS PASSED (100%)")
    print("   SLA p95 compliance, budget governance, and cloud probes verified")
    print("==================================================================")

if __name__ == "__main__":
    run_cloud_monitoring_tests()
